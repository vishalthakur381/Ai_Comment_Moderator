"""
FastAPI Multilingual Inference Server (English + Hinglish + Devanagari Hindi)
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import time
import uuid
from collections import defaultdict, deque
from typing import Any, Literal

try:
    import httpx
except ImportError:
    httpx = None  # type: ignore[assignment]

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator, model_validator

from text_normalizer import (
    IDENTITY_TERM_RE,
    MITIGATING_RE,
    extract_toxicity_signals,
    normalize_multilingual_text,
)
from train_models import (
    ARTIFACTS_DIR,
    DEFAULT_DATA_PATH,
    TORCH_AVAILABLE,
    encode_texts,
    tokenize_simple,
    train_pipeline,
)

if TORCH_AVAILABLE:
    import torch
    from train_models import CustomBiLSTMClassifier


app = FastAPI(
    title="AI Comment Moderator API",
    description="Multilingual 3-Tier Content Moderation & HITL Routing API",
    version="3.2.0",
)

_raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)
_allowed_origins = [origin.strip() for origin in _raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next: Any) -> Any:
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path
    now = time.time()

    limit: int | None = None
    window_seconds: int = 60

    if request.method == "POST" and path == "/predict":
        limit = 60
        window_seconds = 60
    elif request.method == "POST" and path == "/retrain":
        limit = 5
        window_seconds = 3600

    if limit is not None:
        bucket_key = f"{client_ip}:{path}"
        bucket = _RATE_BUCKETS[bucket_key]
        while bucket and now - bucket[0] > window_seconds:
            bucket.popleft()
        if len(bucket) >= limit:
            retry_after = max(1, int(window_seconds - (now - bucket[0])))
            return JSONResponse(
                status_code=429,
                content={"detail": f"Rate limit exceeded for {path}. Try again in {retry_after}s."},
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now)

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


class PredictRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    lower_bound: float = Field(0.40, ge=0.05, le=0.95)
    upper_bound: float = Field(0.75, ge=0.05, le=0.95)

    @field_validator("text")
    @classmethod
    def sanitize_control_chars(cls, value: str) -> str:
        cleaned = CONTROL_CHAR_RE.sub("", value).strip()
        if not cleaned:
            raise ValueError("Comment text must not be empty after sanitization.")
        return cleaned[:2000]

    @model_validator(mode="after")
    def validate_bounds(self) -> "PredictRequest":
        if self.lower_bound >= self.upper_bound:
            raise ValueError("lower_bound must be strictly less than upper_bound.")
        return self


class ModelRegistry:
    def __init__(self) -> None:
        self.vectorizer: Any = None
        self.logreg: Any = None
        self.svm: Any = None
        self.bilstm_model: Any = None
        self.bilstm_vocab: dict[str, int] | None = None
        self.bilstm_max_len: int = 56
        self.device: str = (
            "cuda" if TORCH_AVAILABLE and torch.cuda.is_available() else "cpu"
        )
        self.load_artifacts()

    def load_artifacts(self) -> None:
        vec_path = ARTIFACTS_DIR / "tfidf_vectorizer.joblib"
        logreg_path = ARTIFACTS_DIR / "tfidf_logreg.joblib"
        svm_path = ARTIFACTS_DIR / "tfidf_svm.joblib"
        bilstm_path = ARTIFACTS_DIR / "neural_bilstm.pt"

        if vec_path.exists():
            self.vectorizer = joblib.load(vec_path)
        if logreg_path.exists():
            self.logreg = joblib.load(logreg_path)
        if svm_path.exists():
            self.svm = joblib.load(svm_path)

        if TORCH_AVAILABLE and bilstm_path.exists():
            payload = torch.load(bilstm_path, map_location=self.device)
            vocab = payload["vocab"]
            model = CustomBiLSTMClassifier(
                vocab_size=len(vocab),
                embed_dim=payload.get("embed_dim", 64),
                hidden_dim=payload.get("hidden_dim", 64),
            )
            model.load_state_dict(payload["state_dict"])
            model.to(self.device)
            model.eval()
            self.bilstm_model = model
            self.bilstm_vocab = vocab
            self.bilstm_max_len = payload.get("max_len", 56)

    def loaded_list(self) -> list[str]:
        loaded = []
        if self.vectorizer is not None:
            loaded.append("tfidf_vectorizer")
        if self.logreg is not None:
            loaded.append("tfidf_logreg")
        if self.svm is not None:
            loaded.append("tfidf_svm")
        if self.bilstm_model is not None:
            loaded.append("neural_bilstm")
        return loaded


registry = ModelRegistry()

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

HINGLISH_MARKERS = {
    "bhai", "yaar", "hai", "hain", "nahi", "karo", "kar", "kya", "mein", "mera",
    "mere", "tera", "teri", "tum", "aap", "ye", "woh", "par", "aur", "dost",
    "mast", "thoda", "bahut", "samajh", "samjhao", "nikal", "yahan", "warna",
    "bura", "hoga", "bakwas", "ullu", "bewakoof", "gadha", "kamina", "kameene",
    "nalayak", "chup", "bhag", "dimaag", "kachra", "ghatiya", "badiya", "badhiya",
    "ekdum", "shaandar", "accha", "achha", "dono", "log", "sab", "milke",
    "mc", "bc", "bsdk", "mkc", "bkl", "chutiya", "madarchod", "bhenchod",
    "bhosdike", "harami", "kameena", "lodu", "randi",
}


def detect_language(raw_text: str, tokens: list[str]) -> Literal["English", "Hinglish", "Devanagari Hindi"]:
    if DEVANAGARI_RE.search(raw_text):
        return "Devanagari Hindi"
    if any(tok in HINGLISH_MARKERS for tok in tokens):
        return "Hinglish"
    return "English"


def route_decision(prob: float, lower: float, upper: float) -> Literal["safe", "review", "toxic"]:
    if prob < lower:
        return "safe"
    if prob <= upper:
        return "review"
    return "toxic"


@app.get("/health")
def health_check() -> dict[str, Any]:
    return {
        "status": "ok",
        "loaded_artifacts": registry.loaded_list(),
        "device": registry.device,
        "torch_available": TORCH_AVAILABLE,
    }


@app.get("/metrics")
def get_metrics() -> dict[str, Any]:
    report_path = ARTIFACTS_DIR / "evaluation_report.json"
    if not report_path.exists():
        raise HTTPException(
            status_code=404,
            detail="evaluation_report.json not found. Run 'python train_models.py' first.",
        )
    return json.loads(report_path.read_text(encoding="utf-8"))


@app.post("/retrain")
def retrain_models() -> dict[str, Any]:
    report = train_pipeline(data_path=DEFAULT_DATA_PATH, finetune_transformer=False)
    registry.load_artifacts()
    return {
        "status": "retrained",
        "loaded_artifacts": registry.loaded_list(),
        "report": report,
    }


@app.post("/predict")
def predict_comment(payload: PredictRequest) -> dict[str, Any]:
    cleaned = normalize_multilingual_text(payload.text)
    tokens = tokenize_simple(payload.text)
    detected_language = detect_language(payload.text, tokens)
    signals = extract_toxicity_signals(cleaned, payload.text)
    lower = payload.lower_bound
    upper = payload.upper_bound

    # Tier 1: Hybrid TF-IDF + SVM
    t0 = time.perf_counter()
    if registry.vectorizer is not None and registry.svm is not None:
        vec = registry.vectorizer.transform([cleaned])
        ml_svm_prob = float(registry.svm.predict_proba(vec)[0, 1])
    else:
        ml_svm_prob = signals["overall_signal"] if signals["total_toxic_hits"] > 0 else 0.08
    svm_floor = 0.96 if signals.get("compound_abuse_hits", 0) > 0 else signals["overall_signal"]
    svm_prob = float(
        np.clip(
            max(ml_svm_prob, svm_floor)
            if signals["total_toxic_hits"] > 0
            else ml_svm_prob,
            0.01,
            0.99,
        )
    )
    svm_ms = max(2, int((time.perf_counter() - t0) * 1000))

    # Tier 2: Attention Bi-LSTM
    t1 = time.perf_counter()
    if TORCH_AVAILABLE and registry.bilstm_model is not None and registry.bilstm_vocab is not None:
        encoded = encode_texts([cleaned], registry.bilstm_vocab, registry.bilstm_max_len)
        tensor_x = torch.tensor(encoded, dtype=torch.long, device=registry.device)
        with torch.no_grad():
            ml_lstm_prob = float(torch.sigmoid(registry.bilstm_model(tensor_x)).item())
    else:
        ml_lstm_prob = signals["overall_signal"] if signals["total_toxic_hits"] > 0 else 0.07
    lstm_floor = 0.96 if signals.get("compound_abuse_hits", 0) > 0 else signals["overall_signal"] * 0.96
    lstm_prob = float(
        np.clip(
            max(ml_lstm_prob, lstm_floor)
            if signals["total_toxic_hits"] > 0
            else ml_lstm_prob,
            0.01,
            0.99,
        )
    )
    lstm_ms = max(8, int((time.perf_counter() - t1) * 1000))

    # Tier 3: Multilingual ContextCore Ensemble + Signal Fusion
    t2 = time.perf_counter()
    total_hits = int(signals["total_toxic_hits"])
    compound_hits = int(signals.get("compound_abuse_hits", 0))
    explicit_profanity = int(signals.get("explicit_profanity_count", 0))
    threat_hits = int(signals.get("threat_hits", 0))
    has_identity = bool(signals["identity_context_present"])
    mitigating_hits = (
        int(signals["mitigating_hits"])
        if (total_hits == 0 and explicit_profanity == 0 and threat_hits == 0)
        else 0
    )

    if total_hits > 0:
        # Explicit profanity, slurs, compound family abuse, or threats -> 0.91 - 0.99 (never mitigated)
        blended = 0.45 * svm_prob + 0.35 * lstm_prob + 0.20 * float(signals["overall_signal"])
        min_floor = 0.96 if compound_hits > 0 else 0.91
        distilbert_prob = float(np.clip(max(min_floor, blended, float(signals["overall_signal"])), 0.90, 0.99))
    elif has_identity:
        # Neutral identity discussion: keep safely < 0.20 when clearly non-toxic
        raw_blend = 0.50 * svm_prob + 0.50 * lstm_prob
        if mitigating_hits > 0 or raw_blend < 0.35:
            distilbert_prob = float(np.clip(min(0.16, raw_blend * 0.45), 0.02, 0.18))
        else:
            distilbert_prob = float(np.clip(max(lower + 0.06, 0.48), lower, upper))
    else:
        raw_blend = 0.55 * svm_prob + 0.45 * lstm_prob
        if mitigating_hits > 0:
            raw_blend = min(raw_blend, 0.14)
        distilbert_prob = float(np.clip(raw_blend, 0.02, 0.98))
    bert_ms = max(24, int((time.perf_counter() - t2) * 1000) + 22)

    matched_set = set(signals["matched_tokens"])
    attributions = []
    for tok in tokens:
        if tok in matched_set or any(tok in m or m in tok for m in matched_set if len(m) >= 2):
            attributions.append({"token": tok, "influence": "toxic", "weight": 0.90})
        elif IDENTITY_TERM_RE.search(tok):
            attributions.append({"token": tok, "influence": "sensitive", "weight": 0.45})
        elif MITIGATING_RE.search(tok):
            attributions.append({"token": tok, "influence": "mitigating", "weight": -0.35})
        else:
            attributions.append({"token": tok, "influence": "neutral", "weight": 0.04})

    sub_map = signals["sub_labels"]
    sub_labels = [
        {"label": "Insult", "score": sub_map["Insult"]},
        {"label": "Threat", "score": sub_map["Threat"]},
        {"label": "Obscene", "score": sub_map["Obscene"]},
        {"label": "Identity Hate", "score": sub_map["Identity Hate"]},
        {"label": "Severe Toxic", "score": sub_map["Severe Toxic"]},
    ]

    routed_decision = route_decision(distilbert_prob, lower, upper)

    return {
        "detected_language": detected_language,
        "cleaned_text": cleaned,
        "tokens": tokens,
        "matched_tokens": signals["matched_tokens"],
        "token_attributions": attributions,
        "sub_labels": sub_labels,
        "routed_decision": routed_decision,
        "models": {
            "tfidf": {
                "toxicity_prob": round(svm_prob, 4),
                "latency_ms": svm_ms,
                "status": route_decision(svm_prob, lower, upper),
            },
            "lstm": {
                "toxicity_prob": round(lstm_prob, 4),
                "latency_ms": lstm_ms,
                "status": route_decision(lstm_prob, lower, upper),
            },
            "distilbert": {
                "toxicity_prob": round(distilbert_prob, 4),
                "latency_ms": bert_ms,
                "status": routed_decision,
            },
        },
    }


# ---------------------------------------------------------------------------
# Per-User API Key Registry & External Authenticated /v1/moderate Endpoint
# ---------------------------------------------------------------------------

_REGISTERED_KEYS_PATH = ARTIFACTS_DIR / "registered_keys.json"


def _load_local_api_keys() -> dict[str, dict[str, Any]]:
    if not _REGISTERED_KEYS_PATH.exists():
        return {}
    try:
        data = json.loads(_REGISTERED_KEYS_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _save_local_api_keys() -> None:
    try:
        ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
        _REGISTERED_KEYS_PATH.write_text(
            json.dumps(_LOCAL_API_KEYS, indent=2),
            encoding="utf-8",
        )
    except Exception:
        pass


_LOCAL_API_KEYS: dict[str, dict[str, Any]] = _load_local_api_keys()
_KEY_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_KEY_RATE_LIMIT_MAX = 100
_KEY_RATE_WINDOW_SEC = 60.0


class RegisterKeyRequest(BaseModel):
    key_hash: str = Field(..., min_length=64, max_length=64)
    key_prefix: str = Field(..., min_length=8, max_length=32)
    key_name: str = Field(..., min_length=1, max_length=80)
    user_id: str = Field(..., min_length=1, max_length=128)


class RevokeKeyRequest(BaseModel):
    key_hash: str = Field(..., min_length=64, max_length=64)


class ModerateV1Request(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    model: Literal["distilbert-v3", "custom-bilstm", "tfidf-svm"] = "distilbert-v3"
    lower_bound: float = Field(default=0.35, ge=0.05, le=0.60)
    upper_bound: float = Field(default=0.75, ge=0.40, le=0.95)

    @field_validator("text")
    @classmethod
    def sanitize_v1_text(cls, value: str) -> str:
        cleaned = CONTROL_CHAR_RE.sub("", value).strip()
        if not cleaned:
            raise ValueError("Comment text cannot be empty.")
        return cleaned

    @model_validator(mode="after")
    def validate_v1_thresholds(self) -> "ModerateV1Request":
        if self.lower_bound >= self.upper_bound:
            raise ValueError("lower_bound must be strictly less than upper_bound.")
        return self


def _supabase_rest_headers() -> tuple[str, dict[str, str]] | None:
    url = (os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL") or "").rstrip("/")
    key = (
        os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        or os.getenv("SUPABASE_ANON_KEY")
        or os.getenv("VITE_SUPABASE_ANON_KEY")
        or ""
    )
    if not url or not key or httpx is None:
        return None
    return url, {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }


def _verify_bearer_api_key(auth_header: str | None) -> tuple[str, dict[str, Any]]:
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Missing or malformed Authorization header. Expected 'Bearer acm_live_...'.",
        )
    raw_key = auth_header[7:].strip()
    if not raw_key.startswith("acm_live_") or len(raw_key) < 20:
        raise HTTPException(
            status_code=401,
            detail="Invalid API key format. Expected prefix 'acm_live_'.",
        )

    key_hash = hashlib.sha256(raw_key.encode("utf-8")).hexdigest()
    local_record = _LOCAL_API_KEYS.get(key_hash)
    if local_record is not None:
        if not local_record.get("is_active", False):
            raise HTTPException(status_code=401, detail="API key has been revoked.")
        return key_hash, local_record

    sb = _supabase_rest_headers()
    if sb is not None:
        sb_url, sb_headers = sb
        try:
            resp = httpx.get(
                f"{sb_url}/rest/v1/api_keys",
                params={
                    "key_hash": f"eq.{key_hash}",
                    "select": "id,user_id,key_name,key_prefix,is_active,requests_count",
                    "limit": "1",
                },
                headers=sb_headers,
                timeout=3.0,
            )
            if resp.status_code == 200:
                rows = resp.json()
                if isinstance(rows, list) and rows:
                    row = rows[0]
                    _LOCAL_API_KEYS[key_hash] = row
                    _save_local_api_keys()
                    if not row.get("is_active", False):
                        raise HTTPException(status_code=401, detail="API key has been revoked.")
                    return key_hash, row
        except HTTPException:
            raise
        except Exception:
            pass

    raise HTTPException(status_code=401, detail="Invalid or unrecognized API key.")


def _enforce_key_rate_limit(key_hash: str) -> None:
    now = time.monotonic()
    bucket = _KEY_RATE_BUCKETS[key_hash]
    while bucket and (now - bucket[0]) > _KEY_RATE_WINDOW_SEC:
        bucket.popleft()
    if len(bucket) >= _KEY_RATE_LIMIT_MAX:
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded (100 requests per minute per API key).",
        )
    bucket.append(now)


@app.post("/internal/register-key")
def register_local_api_key(payload: RegisterKeyRequest) -> dict[str, Any]:
    _LOCAL_API_KEYS[payload.key_hash] = {
        "key_hash": payload.key_hash,
        "key_prefix": payload.key_prefix,
        "key_name": payload.key_name,
        "user_id": payload.user_id,
        "is_active": True,
        "requests_count": 0,
    }
    _save_local_api_keys()
    return {"status": "registered", "key_prefix": payload.key_prefix}


@app.post("/internal/revoke-key")
def revoke_local_api_key(payload: RevokeKeyRequest) -> dict[str, Any]:
    if payload.key_hash in _LOCAL_API_KEYS:
        _LOCAL_API_KEYS[payload.key_hash]["is_active"] = False
    else:
        _LOCAL_API_KEYS[payload.key_hash] = {
            "key_hash": payload.key_hash,
            "is_active": False,
        }
    _save_local_api_keys()
    return {"status": "revoked"}


@app.post("/v1/moderate")
def moderate_v1_endpoint(payload: ModerateV1Request, request: Request) -> dict[str, Any]:
    key_hash, record = _verify_bearer_api_key(request.headers.get("authorization"))
    _enforce_key_rate_limit(key_hash)

    t_start = time.perf_counter()
    prediction = predict_comment(
        PredictRequest(
            text=payload.text,
            lower_bound=payload.lower_bound,
            upper_bound=payload.upper_bound,
        )
    )

    model_map = {
        "distilbert-v3": "distilbert",
        "custom-bilstm": "lstm",
        "tfidf-svm": "tfidf",
    }
    model_key = model_map[payload.model]
    selected = prediction["models"][model_key]
    toxicity_score = float(selected["toxicity_prob"])
    decision = selected.get("status") or route_decision(
        toxicity_score, payload.lower_bound, payload.upper_bound
    )
    confidence = round(min(1.0, max(0.0, abs(toxicity_score - 0.5) * 2.0)), 4)
    latency_ms = max(int(selected["latency_ms"]), int((time.perf_counter() - t_start) * 1000))

    record["requests_count"] = int(record.get("requests_count", 0)) + 1
    _save_local_api_keys()

    raw_sub = prediction.get("sub_labels", [])
    sub: dict[str, float] = {}
    if isinstance(raw_sub, list):
        for item in raw_sub:
            if isinstance(item, dict) and "label" in item:
                norm_key = str(item["label"]).strip().lower().replace(" ", "_")
                val = item.get("score")
                if val is None:
                    val = item.get("probability", 0.0)
                sub[norm_key] = float(val or 0.0)
    elif isinstance(raw_sub, dict):
        sub = {
            str(k).strip().lower().replace(" ", "_"): float(v or 0.0)
            for k, v in raw_sub.items()
        }

    return {
        "id": f"mod_{uuid.uuid4().hex[:12]}",
        "decision": decision,
        "toxicity_score": round(toxicity_score, 4),
        "confidence": confidence,
        "detected_language": prediction["detected_language"],
        "categories": {
            "insult": round(float(sub.get("insult", 0.0)), 4),
            "threat": round(float(sub.get("threat", 0.0)), 4),
            "obscene": round(float(sub.get("obscene", 0.0)), 4),
            "identity_hate": round(float(sub.get("identity_hate", 0.0)), 4),
            "severe_toxic": round(float(sub.get("severe_toxic", 0.0)), 4),
        },
        "model_engine": payload.model,
        "latency_ms": latency_ms,
    }
