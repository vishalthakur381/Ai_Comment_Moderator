# AI Comment Moderator — ML Inference API

FastAPI inference service providing multilingual toxicity scoring across English, Romanized Hinglish, and Devanagari Hindi.

## Overview

The server exposes three complementary scoring tiers:

1. **Tier 1:** TF-IDF + Calibrated Linear SVM (`backend/artifacts/tfidf_svm.joblib`)
2. **Tier 2:** Attention Bi-LSTM (`backend/artifacts/neural_bilstm.pt`)
3. **Tier 3:** Multilingual ContextCore Ensemble + Signal Fusion

## Local Setup

```bash
python -m venv venv
# Windows PowerShell: .\venv\Scripts\Activate.ps1
# macOS / Linux: source venv/bin/activate
pip install -r requirements.txt
python build_dataset.py
python train_models.py
uvicorn api_server:app --reload --port 8000
```

## Endpoints

- `GET /health` — Service health and loaded model artifacts
- `GET /metrics` — Evaluation metrics report (`evaluation_report.json`)
- `POST /predict` — Internal 3-tier prediction endpoint
- `POST /v1/moderate` — Authenticated external REST API (`Authorization: Bearer acm_live_...`, 100 req/min per key)

## Environment Variables

- `ALLOWED_ORIGINS` — Comma-separated allowed CORS origins (default: `http://localhost:5173,http://127.0.0.1:5173`)
- `PORT` — Server port when running via Docker (default: `8000`)

## Docker Deployment

```bash
docker build -t comment-ai-backend .
docker run -p 8000:8000 -e ALLOWED_ORIGINS="https://your-app.vercel.app" comment-ai-backend
```
