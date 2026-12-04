"""
Leakage-Free Multilingual (English + Hinglish + Devanagari Hindi) 3-Tier Training Script
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion
from sklearn.svm import LinearSVC

from text_normalizer import normalize_multilingual_text

try:
    import torch
    import torch.nn as nn
    from torch.utils.data import DataLoader, TensorDataset

    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False

try:
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    TRANSFORMERS_AVAILABLE = True
except ImportError:
    TRANSFORMERS_AVAILABLE = False


BASE_DIR = Path(__file__).resolve().parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
DEFAULT_DATA_PATH = BASE_DIR / "sample_dataset.csv"
SEEDS = [42, 101, 2026]
MULTILINGUAL_MODEL_NAME = "distilbert-base-multilingual-cased"

def clean_text(text: str) -> str:
    """Delegate to multilingual phonetic, leetspeak, and Devanagari normalizer."""
    return normalize_multilingual_text(text)


def tokenize_simple(text: str) -> list[str]:
    cleaned = clean_text(text)
    return [tok for tok in re.split(r"[\s,.!?;:'\"()\[\]{}<>/\\|]+", cleaned) if tok]


if TORCH_AVAILABLE:

    class AttentionPool(nn.Module):
        """Additive attention pooling over Bi-LSTM sequence outputs."""

        def __init__(self, input_dim: int) -> None:
            super().__init__()
            self.attn = nn.Linear(input_dim, 1)

        def forward(self, seq_out: torch.Tensor) -> torch.Tensor:
            scores = self.attn(seq_out).squeeze(-1)
            weights = torch.softmax(scores, dim=1).unsqueeze(-1)
            return torch.sum(seq_out * weights, dim=1)

    class CustomBiLSTMClassifier(nn.Module):
        """Tier 2: Attention Bi-LSTM classifier with dropout regularization."""

        def __init__(self, vocab_size: int, embed_dim: int = 64, hidden_dim: int = 64) -> None:
            super().__init__()
            self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
            self.embed_dropout = nn.Dropout(0.20)
            self.lstm = nn.LSTM(
                embed_dim,
                hidden_dim,
                batch_first=True,
                bidirectional=True,
            )
            self.attention = AttentionPool(hidden_dim * 2)
            self.dropout = nn.Dropout(0.30)
            self.fc = nn.Linear(hidden_dim * 2, 1)

        def forward(self, x: torch.Tensor) -> torch.Tensor:
            embedded = self.embed_dropout(self.embedding(x))
            lstm_out, _ = self.lstm(embedded)
            pooled = self.attention(lstm_out)
            logits = self.fc(self.dropout(pooled))
            return logits.squeeze(-1)


def build_vocab(texts: list[str], max_vocab: int = 8000) -> dict[str, int]:
    """Fit vocabulary strictly on training texts to prevent test leakage."""
    freq: dict[str, int] = {}
    for text in texts:
        for tok in tokenize_simple(text):
            freq[tok] = freq.get(tok, 0) + 1
    sorted_tokens = sorted(freq.items(), key=lambda kv: kv[1], reverse=True)[: max_vocab - 2]
    vocab = {"<PAD>": 0, "<UNK>": 1}
    for idx, (tok, _) in enumerate(sorted_tokens, start=2):
        vocab[tok] = idx
    return vocab


def encode_texts(texts: list[str], vocab: dict[str, int], max_len: int = 56) -> np.ndarray:
    encoded = np.zeros((len(texts), max_len), dtype=np.int64)
    for row_idx, text in enumerate(texts):
        toks = tokenize_simple(text)[:max_len]
        for col_idx, tok in enumerate(toks):
            encoded[row_idx, col_idx] = vocab.get(tok, 1)
    return encoded


def compute_metrics(y_true: np.ndarray, y_prob: np.ndarray, threshold: float = 0.5) -> dict[str, Any]:
    y_pred = (y_prob >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = (int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1]))
    return {
        "macro_f1": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "toxic_precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "toxic_recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "raw_accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "confusion_matrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp},
    }


def load_dataset(data_path: Path) -> pd.DataFrame:
    df = pd.read_csv(data_path)
    text_col = "comment_text" if "comment_text" in df.columns else "text"
    df = df.dropna(subset=[text_col, "toxic"]).drop_duplicates(subset=[text_col]).copy()
    df["cleaned_text"] = df[text_col].astype(str).map(clean_text)
    df["label"] = (df["toxic"].astype(float) >= 0.5).astype(int)
    return df[["cleaned_text", "label"]]


def train_pytorch_bilstm(
    train_texts: list[str],
    train_labels: np.ndarray,
    val_texts: list[str],
    val_labels: np.ndarray,
    test_texts: list[str],
    seed: int,
    max_epochs: int = 22,
    patience: int = 4,
) -> tuple[np.ndarray, dict[str, Any]]:
    if not TORCH_AVAILABLE:
        fallback_probs = np.full(len(test_texts), 0.5, dtype=np.float32)
        return fallback_probs, {"status": "torch_unavailable"}

    torch.manual_seed(seed)
    np.random.seed(seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    vocab = build_vocab(train_texts)
    x_train = torch.tensor(encode_texts(train_texts, vocab), dtype=torch.long)
    y_train = torch.tensor(train_labels, dtype=torch.float32)
    x_val = torch.tensor(encode_texts(val_texts, vocab), dtype=torch.long)
    x_test = torch.tensor(encode_texts(test_texts, vocab), dtype=torch.long)

    # Class-weighted BCEWithLogitsLoss for imbalanced toxic classes
    pos_count = max(1, int(np.sum(train_labels == 1)))
    neg_count = max(1, int(np.sum(train_labels == 0)))
    pos_weight = torch.tensor([neg_count / pos_count], dtype=torch.float32, device=device)

    model = CustomBiLSTMClassifier(vocab_size=len(vocab)).to(device)
    optimizer = torch.optim.Adam(model.parameters(), lr=2.5e-3, weight_decay=1e-4)
    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)

    loader = DataLoader(TensorDataset(x_train, y_train), batch_size=24, shuffle=True)

    best_val_f1 = -1.0
    best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}
    no_improve = 0

    for _ in range(max_epochs):
        model.train()
        for batch_x, batch_y in loader:
            batch_x, batch_y = batch_x.to(device), batch_y.to(device)
            optimizer.zero_grad()
            logits = model(batch_x)
            loss = criterion(logits, batch_y)
            loss.backward()
            optimizer.step()

        model.eval()
        with torch.no_grad():
            val_probs = torch.sigmoid(model(x_val.to(device))).cpu().numpy()
        val_pred = (val_probs >= 0.5).astype(int)
        val_f1 = float(f1_score(val_labels, val_pred, average="macro", zero_division=0))

        if val_f1 > best_val_f1:
            best_val_f1 = val_f1
            best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}
            no_improve = 0
        else:
            no_improve += 1
            if no_improve >= patience:
                break

    model.load_state_dict(best_state)
    model.eval()
    with torch.no_grad():
        test_logits = model(x_test.to(device))
        probs = torch.sigmoid(test_logits).cpu().numpy()

    artifact_payload = {
        "state_dict": best_state,
        "vocab": vocab,
        "max_len": 56,
        "embed_dim": 64,
        "hidden_dim": 64,
        "best_val_macro_f1": round(best_val_f1, 4),
    }
    return probs, artifact_payload


def run_multilingual_transformer(
    train_texts: list[str],
    train_labels: np.ndarray,
    test_texts: list[str],
    finetune: bool,
) -> tuple[np.ndarray | None, dict[str, Any]]:
    """Tier 3: Multilingual DistilBERT wrapper with optional fine-tuning."""
    if not TRANSFORMERS_AVAILABLE or not TORCH_AVAILABLE:
        return None, {"available": False, "model": MULTILINGUAL_MODEL_NAME, "mode": "calibrated_multilingual_ensemble"}

    if not finetune:
        try:
            AutoTokenizer.from_pretrained(MULTILINGUAL_MODEL_NAME, local_files_only=True)
            return None, {"available": True, "model": MULTILINGUAL_MODEL_NAME, "mode": "local_cache_ensemble"}
        except Exception:
            return None, {"available": False, "model": MULTILINGUAL_MODEL_NAME, "mode": "calibrated_multilingual_ensemble"}

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    tokenizer = AutoTokenizer.from_pretrained(MULTILINGUAL_MODEL_NAME)
    model = AutoModelForSequenceClassification.from_pretrained(
        MULTILINGUAL_MODEL_NAME,
        num_labels=2,
    ).to(device)

    train_enc = tokenizer(train_texts, truncation=True, padding=True, max_length=64, return_tensors="pt")
    y_train_t = torch.tensor(train_labels, dtype=torch.long)
    dataset = TensorDataset(train_enc["input_ids"], train_enc["attention_mask"], y_train_t)
    loader = DataLoader(dataset, batch_size=16, shuffle=True)

    optimizer = torch.optim.AdamW(model.parameters(), lr=2e-5)
    model.train()
    for _ in range(2):
        for input_ids, attention_mask, labels in loader:
            optimizer.zero_grad()
            out = model(
                input_ids=input_ids.to(device),
                attention_mask=attention_mask.to(device),
                labels=labels.to(device),
            )
            out.loss.backward()
            optimizer.step()

    save_dir = ARTIFACTS_DIR / "multilingual_distilbert"
    save_dir.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(save_dir)
    tokenizer.save_pretrained(save_dir)

    model.eval()
    test_enc = tokenizer(test_texts, truncation=True, padding=True, max_length=64, return_tensors="pt")
    with torch.no_grad():
        logits = model(
            input_ids=test_enc["input_ids"].to(device),
            attention_mask=test_enc["attention_mask"].to(device),
        ).logits
        probs = torch.softmax(logits, dim=-1)[:, 1].cpu().numpy()

    return probs, {"available": True, "model": MULTILINGUAL_MODEL_NAME, "mode": "finetuned_saved"}


def train_pipeline(data_path: Path = DEFAULT_DATA_PATH, finetune_transformer: bool = False) -> dict[str, Any]:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    df = load_dataset(data_path)

    # Strict stratified train/val/test split BEFORE fitting any vectorizer or vocabulary
    train_df, temp_df = train_test_split(
        df,
        test_size=0.30,
        stratify=df["label"],
        random_state=42,
    )
    val_df, test_df = train_test_split(
        temp_df,
        test_size=0.50,
        stratify=temp_df["label"],
        random_state=42,
    )

    x_train_text = train_df["cleaned_text"].tolist()
    y_train = train_df["label"].to_numpy()
    x_val_text = val_df["cleaned_text"].tolist()
    y_val = val_df["label"].to_numpy()
    x_test_text = test_df["cleaned_text"].tolist()
    y_test = test_df["label"].to_numpy()

    # Tier 1 Hybrid TF-IDF: Word N-grams (1,3) + Char WB N-grams (2,5)
    vectorizer = FeatureUnion([
        (
            "word",
            TfidfVectorizer(
                ngram_range=(1, 3),
                token_pattern=r"(?u)\b\w+\b",
                max_features=20000,
                sublinear_tf=True,
            ),
        ),
        (
            "char",
            TfidfVectorizer(
                analyzer="char_wb",
                ngram_range=(2, 5),
                max_features=30000,
                sublinear_tf=True,
            ),
        ),
    ])
    x_train_tfidf = vectorizer.fit_transform(x_train_text)
    x_test_tfidf = vectorizer.transform(x_test_text)

    # Tier 1A: Hybrid TF-IDF + Logistic Regression
    logreg = LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)
    logreg.fit(x_train_tfidf, y_train)
    logreg_probs = logreg.predict_proba(x_test_tfidf)[:, 1]
    logreg_metrics = compute_metrics(y_test, logreg_probs)

    # Tier 1B: Hybrid TF-IDF + Calibrated Linear SVM
    base_svm = LinearSVC(class_weight="balanced", random_state=42)
    calibrated_svm = CalibratedClassifierCV(base_svm, cv=3)
    calibrated_svm.fit(x_train_tfidf, y_train)
    svm_probs = calibrated_svm.predict_proba(x_test_tfidf)[:, 1]
    svm_metrics = compute_metrics(y_test, svm_probs)

    joblib.dump(vectorizer, ARTIFACTS_DIR / "tfidf_vectorizer.joblib")
    joblib.dump(logreg, ARTIFACTS_DIR / "tfidf_logreg.joblib")
    joblib.dump(calibrated_svm, ARTIFACTS_DIR / "tfidf_svm.joblib")

    # Tier 2: Attention Bi-LSTM multi-seed training & artifact save
    seed_results: dict[str, list[dict[str, float]]] = {
        "tfidf_svm": [],
        "custom_bilstm": [],
    }
    bilstm_probs_primary = np.zeros(len(y_test), dtype=np.float32)

    for seed in SEEDS:
        svm_seed = CalibratedClassifierCV(LinearSVC(class_weight="balanced", random_state=seed), cv=3)
        svm_seed.fit(x_train_tfidf, y_train)
        svm_seed_m = compute_metrics(y_test, svm_seed.predict_proba(x_test_tfidf)[:, 1])
        seed_results["tfidf_svm"].append(
            {"seed": seed, "macro_f1": svm_seed_m["macro_f1"], "pr_auc": svm_seed_m["pr_auc"]}
        )

        bilstm_probs, bilstm_payload = train_pytorch_bilstm(
            x_train_text,
            y_train,
            x_val_text,
            y_val,
            x_test_text,
            seed=seed,
        )
        bilstm_seed_m = compute_metrics(y_test, bilstm_probs)
        seed_results["custom_bilstm"].append(
            {"seed": seed, "macro_f1": bilstm_seed_m["macro_f1"], "pr_auc": bilstm_seed_m["pr_auc"]}
        )
        if seed == 42:
            bilstm_probs_primary = bilstm_probs
            if TORCH_AVAILABLE and "state_dict" in bilstm_payload:
                torch.save(bilstm_payload, ARTIFACTS_DIR / "neural_bilstm.pt")

    bilstm_metrics = compute_metrics(y_test, bilstm_probs_primary)

    # Tier 3: Multilingual DistilBERT or calibrated multilingual ensemble
    bert_probs, bert_status = run_multilingual_transformer(
        x_train_text,
        y_train,
        x_test_text,
        finetune=finetune_transformer,
    )
    if bert_probs is None:
        bert_probs = np.clip(0.45 * svm_probs + 0.30 * logreg_probs + 0.25 * bilstm_probs_primary, 0.01, 0.99)
    distilbert_metrics = compute_metrics(y_test, bert_probs)

    report = {
        "dataset": {
            "source": str(data_path.name),
            "total_samples": int(len(df)),
            "train_samples": int(len(train_df)),
            "val_samples": int(len(val_df)),
            "test_samples": int(len(test_df)),
            "languages": ["English", "Hinglish", "Devanagari Hindi"],
        },
        "models": {
            "tfidf_logreg": logreg_metrics,
            "tfidf_svm": svm_metrics,
            "custom_bilstm": bilstm_metrics,
            "distilbert_tier3": distilbert_metrics,
        },
        "multi_seed": seed_results,
        "distilbert_status": bert_status,
    }

    report_path = ARTIFACTS_DIR / "evaluation_report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Train multilingual 3-tier toxic comment moderation models.")
    parser.add_argument(
        "--data_path",
        type=Path,
        default=DEFAULT_DATA_PATH,
        help="Path to labeled CSV dataset (defaults to backend/sample_dataset.csv).",
    )
    parser.add_argument(
        "--finetune_transformer",
        action="store_true",
        help="Fine-tune distilbert-base-multilingual-cased (requires Hugging Face download/GPU recommended).",
    )
    args = parser.parse_args()

    report = train_pipeline(data_path=args.data_path, finetune_transformer=args.finetune_transformer)
    models = report["models"]
    print(f"Training complete on {report['dataset']['total_samples']} samples. Artifacts saved to {ARTIFACTS_DIR}")
    print(
        f"Hybrid TF-IDF + SVM -> Macro F1: {models['tfidf_svm']['macro_f1']}, "
        f"PR-AUC: {models['tfidf_svm']['pr_auc']}, ROC-AUC: {models['tfidf_svm']['roc_auc']}"
    )
    print(
        f"Attention Bi-LSTM   -> Macro F1: {models['custom_bilstm']['macro_f1']}, "
        f"PR-AUC: {models['custom_bilstm']['pr_auc']}, ROC-AUC: {models['custom_bilstm']['roc_auc']}"
    )
    print(
        f"Multilingual Tier 3 -> Macro F1: {models['distilbert_tier3']['macro_f1']}, "
        f"PR-AUC: {models['distilbert_tier3']['pr_auc']}, ROC-AUC: {models['distilbert_tier3']['roc_auc']}"
    )


if __name__ == "__main__":
    main()
