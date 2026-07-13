@echo off
setlocal
title Neighborhood Library - Launcher
chcp 65001 >nul 2>&1

cd /d "%~dp0.."
set "ROOT=%CD%"

echo.
echo ========================================================
echo   Neighborhood Library App - Starting
echo ========================================================
echo.

if not exist "%ROOT%\backend\venv\" (
    echo [ERROR] Run scripts\setup.bat first.
    pause & exit /b 1
)
if not exist "%ROOT%\backend\.env" (
    echo [ERROR] Run scripts\setup.bat first.
    pause & exit /b 1
)
if not exist "%ROOT%\frontend\node_modules\" (
    echo [ERROR] Run scripts\setup.bat first.
    pause & exit /b 1
)

REM ── Write backend launcher ───────────────────────────────────────────────────
set "BACK=%ROOT%\scripts\_backend.bat"
del "%BACK%" >nul 2>&1
>> "%BACK%" echo @echo off
>> "%BACK%" echo title BACKEND - localhost:8000
>> "%BACK%" echo color 07
>> "%BACK%" echo cd /d "%ROOT%\backend"
>> "%BACK%" echo call venv\Scripts\activate.bat
>> "%BACK%" echo echo.
>> "%BACK%" echo echo  =====================================
>> "%BACK%" echo echo   BACKEND  Running on port 8000
>> "%BACK%" echo echo   API Docs - localhost:8000/docs
>> "%BACK%" echo echo   Press Ctrl+C to stop
>> "%BACK%" echo echo  =====================================
>> "%BACK%" echo echo.
>> "%BACK%" echo uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
>> "%BACK%" echo pause

REM ── Write frontend launcher ──────────────────────────────────────────────────
set "FRONT=%ROOT%\scripts\_frontend.bat"
del "%FRONT%" >nul 2>&1
>> "%FRONT%" echo @echo off
>> "%FRONT%" echo title FRONTEND - localhost:3000
>> "%FRONT%" echo color 1F
>> "%FRONT%" echo cd /d "%ROOT%\frontend"
>> "%FRONT%" echo echo.
>> "%FRONT%" echo echo  =====================================
>> "%FRONT%" echo echo   FRONTEND Running on port 3000
>> "%FRONT%" echo echo   Press Ctrl+C to stop
>> "%FRONT%" echo echo  =====================================
>> "%FRONT%" echo echo.
>> "%FRONT%" echo npm run dev
>> "%FRONT%" echo pause

REM ── Launch both windows ──────────────────────────────────────────────────────
echo [INFO]  Opening BACKEND window...
start "BACKEND" cmd /k "%BACK%"

echo [INFO]  Waiting 6 seconds for backend to start...
timeout /t 6 /nobreak >nul

echo [INFO]  Opening FRONTEND window...
start "FRONTEND" cmd /k "%FRONT%"

echo [INFO]  Waiting 12 seconds for frontend to compile...
timeout /t 12 /nobreak >nul

echo [INFO]  Opening browser...
start http://localhost:3000/login

echo.
echo ========================================================
echo   Both services are running!
echo.
echo   Black window - BACKEND   port 8000
echo   Blue window  - FRONTEND  port 3000
echo   API Docs     - localhost:8000/docs
echo.
echo   Close each window to stop the servers.
echo ========================================================
echo.
pause
endlocal
