# Portable Setup & Launch Guide

Follow these steps to transfer the project as a ZIP archive and launch both the React frontend and Python ML backend on a new machine.

## 1. Prerequisites

Install the following before running the setup script:

- **Node.js 18+** ([https://nodejs.org/](https://nodejs.org/))
- **Python 3.10+** ([https://www.python.org/downloads/](https://www.python.org/downloads/)) — on Windows, check **Add Python to PATH** during installation.

## 2. Creating a Clean ZIP Archive

Before zipping the project folder to share or move to another machine, exclude generated dependency folders so the archive stays under 5 MB:

- Exclude `node_modules/`
- Exclude `backend/venv/`
- Exclude `dist/` (optional)
- Exclude `.env.local` if you do not want to share personal Supabase keys

## 3. One-Click Setup & Launch

Extract the ZIP archive, open the project folder, and run the script for your OS.

### Windows

Double-click `setup-and-run.bat` (or run `setup-and-run.bat` from Command Prompt / PowerShell).

### macOS / Linux

```bash
chmod +x setup-and-run.sh
./setup-and-run.sh
```

On first run, the script will:

1. Verify `node` and `python` are available in `PATH`.
2. Copy `.env.example` to `.env.local` if `.env.local` does not exist.
3. Install frontend packages (`npm install`).
4. Create `backend/venv` and install `backend/requirements.txt`.
5. Build the dataset and train the local ML artifacts if `backend/artifacts/tfidf_vectorizer.joblib` is missing.
6. Start the FastAPI backend (`http://localhost:8000`) and Vite frontend (`http://localhost:5173`), then open the browser automatically.

## 4. Optional Supabase Configuration

The workspace works immediately in local Sandbox Mode without any external keys. To enable Cloud Auth, user profiles, and remote API key storage, edit `.env.local`:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_BASE_URL=http://localhost:8000
```

