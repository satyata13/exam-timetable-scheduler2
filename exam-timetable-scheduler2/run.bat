@echo off
cd /d "%~dp0"

if not exist .venv\Scripts\python.exe (
    echo Setting up for the first run...
    python -m venv .venv
    if errorlevel 1 goto failed
)

.venv\Scripts\python -m pip install --quiet --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto failed

echo Open http://127.0.0.1:5050 in your browser. Press Ctrl+C to stop.
.venv\Scripts\python app.py
pause
exit /b

:failed
echo Setup failed. Check that Python 3.9 or newer is installed and that you are online.
pause
