@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Download Node.js 18+ from: https://nodejs.org/
    pause
    exit /b 1
)

set "PYTHON_CMD="
if exist "%LocalAppData%\Programs\Python\Python312\python.exe" set "PYTHON_CMD=%LocalAppData%\Programs\Python\Python312\python.exe"
if not defined PYTHON_CMD where py >nul 2>nul
if not defined PYTHON_CMD if not errorlevel 1 set "PYTHON_CMD=py -3.12"
if not defined PYTHON_CMD where python >nul 2>nul
if not defined PYTHON_CMD if not errorlevel 1 set "PYTHON_CMD=python"
if not defined PYTHON_CMD (
    echo [ERROR] Python 3.10+ is not installed or not in PATH.
    echo Download Python 3.10+ from: https://www.python.org/downloads/
    pause
    exit /b 1
)

if not exist ".env.local" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env.local" >nul
        echo [INFO] Created .env.local from .env.example.
        echo [INFO] Add your Supabase URL and Anon Key in .env.local if using Cloud Auth.
    )
)

if not exist "node_modules" (
    echo [INFO] Installing frontend dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

pushd backend

if not exist "venv" (
    echo [INFO] Creating Python virtual environment...
    %PYTHON_CMD% -m venv venv
    if errorlevel 1 (
        echo [ERROR] Failed to create Python virtual environment.
        popd
        pause
        exit /b 1
    )
    echo [INFO] Installing backend dependencies...
    venv\Scripts\pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] pip install failed.
        popd
        pause
        exit /b 1
    )
)

if not exist "artifacts\tfidf_vectorizer.joblib" (
    echo [INFO] Building dataset and training local ML models...
    venv\Scripts\python build_dataset.py
    if errorlevel 1 (
        echo [ERROR] build_dataset.py failed.
        popd
        pause
        exit /b 1
    )
    venv\Scripts\python train_models.py
    if errorlevel 1 (
        echo [ERROR] train_models.py failed.
        popd
        pause
        exit /b 1
    )
)

popd

echo [INFO] Starting FastAPI Backend on http://localhost:8000 ...
start "AI Comment Moderator - Backend" cmd /k "cd /d "%~dp0backend" && venv\Scripts\uvicorn api_server:app --reload --port 8000"

echo [INFO] Starting Vite Frontend on http://localhost:5173 ...
start "AI Comment Moderator - Frontend" cmd /k "cd /d "%~dp0" && npm run dev"

timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"

echo [INFO] Both servers are running in separate windows.
endlocal

