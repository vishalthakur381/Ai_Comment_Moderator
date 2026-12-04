#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed or not in PATH."
  echo "Download Node.js 18+ from: https://nodejs.org/"
  exit 1
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "[ERROR] Python 3 is not installed or not in PATH."
  echo "Download Python 3.10+ from: https://www.python.org/downloads/"
  exit 1
fi

if [ ! -f ".env.local" ] && [ -f ".env.example" ]; then
  cp ".env.example" ".env.local"
  echo "[INFO] Created .env.local from .env.example."
  echo "[INFO] Add your Supabase URL and Anon Key in .env.local if using Cloud Auth."
fi

if [ ! -d "node_modules" ]; then
  echo "[INFO] Installing frontend dependencies..."
  npm install
fi

cd "$ROOT_DIR/backend"

if [ ! -d "venv" ]; then
  echo "[INFO] Creating Python virtual environment..."
  python3 -m venv venv
  echo "[INFO] Installing backend dependencies..."
  ./venv/bin/pip install -r requirements.txt
fi

if [ ! -f "artifacts/tfidf_vectorizer.joblib" ]; then
  echo "[INFO] Building dataset and training local ML models..."
  ./venv/bin/python build_dataset.py
  ./venv/bin/python train_models.py
fi

cd "$ROOT_DIR"

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "[INFO] Stopping servers..."
  if [ -n "$BACKEND_PID" ] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
  if [ -n "$FRONTEND_PID" ] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
}

trap cleanup INT TERM EXIT

echo "[INFO] Starting FastAPI Backend on http://localhost:8000 ..."
(
  cd "$ROOT_DIR/backend"
  ./venv/bin/uvicorn api_server:app --reload --port 8000
) &
BACKEND_PID=$!

echo "[INFO] Starting Vite Frontend on http://localhost:5173 ..."
npm run dev &
FRONTEND_PID=$!

sleep 3
if command -v open >/dev/null 2>&1; then
  open "http://localhost:5173" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:5173" >/dev/null 2>&1 || true
fi

echo "[INFO] Press Ctrl+C to stop both servers."
wait "$BACKEND_PID" "$FRONTEND_PID"

