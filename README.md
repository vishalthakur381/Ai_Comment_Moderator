# AI Comment Moderator

Multilingual content moderation platform with three-tier ML inference (TF-IDF + Linear SVM, Attention Bi-LSTM, and Multilingual ContextCore Transformer), Human-in-the-Loop (HITL) confidence routing, bulk batch reporting, custom workspace rules, and an authenticated REST API (`POST /v1/moderate`).

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router
- **Backend:** Python, FastAPI, Scikit-Learn, PyTorch, Hugging Face Transformers
- **Auth & Persistence:** Supabase Auth & PostgreSQL (with local sandbox fallback)

## Local Setup

### 1. Frontend

```bash
npm install
cp .env.example .env.local
npm run dev
```

### 2. Python ML Backend (Optional)

```bash
cd backend
python -m venv venv
# Windows PowerShell: .\venv\Scripts\Activate.ps1
# macOS / Linux: source venv/bin/activate
pip install -r requirements.txt
python train_models.py
uvicorn api_server:app --reload --port 8000
```

If the Python backend is offline, the frontend automatically uses its built-in client-side multilingual scoring engine.

## Environment Variables

Configure `.env.local` for the frontend:

- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase anonymous public key
- `VITE_API_BASE_URL` — FastAPI backend URL (defaults to `http://localhost:8000` in local dev)

Configure backend environment variables when deploying:

- `ALLOWED_ORIGINS` — Comma-separated CORS origins (e.g. `https://your-app.vercel.app`)
- `SUPABASE_URL` / `SUPABASE_ANON_KEY` — Optional remote API key verification for `/v1/moderate`

## Deployment

### Frontend (Vercel)

`vercel.json` is configured with SPA rewrites so all routes (`/login`, `/signup`, `/dashboard/*`, `/admin`, `/status`, `/privacy`, `/terms`) resolve cleanly.

1. Import the repository into Vercel.
2. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_BASE_URL` in Project Settings.
3. Deploy with default Vite build settings (`npm run build`, output `dist`).

### Backend (Docker / Render / Railway)

Build and run using `backend/Dockerfile`:

```bash
docker build -t comment-ai-backend ./backend
docker run -p 8000:8000 -e ALLOWED_ORIGINS="https://your-app.vercel.app" comment-ai-backend
```
