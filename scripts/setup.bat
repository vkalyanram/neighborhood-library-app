@echo off
REM =============================================================================
REM  setup.bat - First-time setup for Neighborhood Library App (Windows)
REM  Run once: scripts\setup.bat  (from project root)
REM =============================================================================

setlocal EnableDelayedExpansion
title Neighborhood Library - Setup
chcp 65001 >nul 2>&1

echo.
echo ========================================================
echo   Neighborhood Library App - First-time Setup
echo   Detected: Windows
echo ========================================================
echo.

REM -- Move to project root (one level up from scripts\)
cd /d "%~dp0.."
set "PROJECT_ROOT=%CD%"
echo [INFO]  Project root: %PROJECT_ROOT%

REM ============================================================
echo.
echo -- Step 1. Checking prerequisites -----------------------
echo.

REM Check Python
where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found.
    echo         Install from: https://www.python.org/downloads/
    echo         Check "Add Python to PATH" during install.
    goto :fail
)
for /f "tokens=*" %%i in ('python --version 2^>^&1') do echo [OK]    %%i

REM Check Node
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found.
    echo         Install from: https://nodejs.org/en/download/
    goto :fail
)
for /f "tokens=*" %%i in ('node --version 2^>^&1') do echo [OK]    Node.js %%i

REM Check npm
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm not found. Reinstall Node.js.
    goto :fail
)
echo [OK]    npm found

REM Check psql
set "PSQL_OK=0"
where psql >nul 2>&1
if errorlevel 1 (
    echo [WARN]  psql not found in PATH.
    echo.
    echo         PostgreSQL might still be installed but not in PATH.
    echo         Common locations to add to PATH:
    echo           C:\Program Files\PostgreSQL\16\bin
    echo           C:\Program Files\PostgreSQL\15\bin
    echo.
    echo         Or install PostgreSQL from:
    echo           https://www.postgresql.org/download/windows/
    echo.
    set "PSQL_OK=0"
) else (
    echo [OK]    psql found
    set "PSQL_OK=1"
)

REM ============================================================
echo.
echo -- Step 2. Setting up backend ---------------------------
echo.

cd /d "%PROJECT_ROOT%\backend"

if not exist "venv\" (
    echo [INFO]  Creating virtual environment...
    python -m venv venv
    if errorlevel 1 ( echo [ERROR] Failed to create venv & goto :fail )
    echo [OK]    Virtual environment created
) else (
    echo [WARN]  venv already exists - skipping
)

echo [INFO]  Installing Python dependencies...
call venv\Scripts\activate.bat
python -m pip install --quiet --upgrade pip
pip install --quiet -r requirements.txt
if errorlevel 1 ( echo [ERROR] pip install failed & goto :fail )
echo [OK]    Python dependencies installed

REM ============================================================
echo.
echo -- Step 3. Configure PostgreSQL connection --------------
echo.

if not exist "%PROJECT_ROOT%\backend\.env" (
    echo [INFO]  Enter your PostgreSQL connection details.
    echo         (Press Enter to accept the default shown in brackets)
    echo.

    set /p "DB_USER=   Username [postgres]: "
    if "!DB_USER!"=="" set "DB_USER=postgres"

    set /p "DB_PASS=   Password: "
    REM password can be empty for trust auth

    set /p "DB_HOST=   Host [localhost]: "
    if "!DB_HOST!"=="" set "DB_HOST=localhost"

    set /p "DB_PORT=   Port [5432]: "
    if "!DB_PORT!"=="" set "DB_PORT=5432"

    set /p "DB_NAME=   Database name [neighborhood_library]: "
    if "!DB_NAME!"=="" set "DB_NAME=neighborhood_library"

    REM Write .env file
    (echo DATABASE_URL=postgresql://!DB_USER!:!DB_PASS!@!DB_HOST!:!DB_PORT!/!DB_NAME!) > "%PROJECT_ROOT%\backend\.env"

    echo.
    echo [OK]    .env saved:
    echo         DATABASE_URL=postgresql://!DB_USER!:****@!DB_HOST!:!DB_PORT!/!DB_NAME!
) else (
    echo [WARN]  .env already exists - reading existing values...
    REM Parse existing .env to get credentials for DB creation
    for /f "tokens=1,* delims==" %%a in ('findstr /i "DATABASE_URL" "%PROJECT_ROOT%\backend\.env"') do (
        set "DB_URL=%%b"
    )
    REM Extract parts: postgresql://USER:PASS@HOST:PORT/NAME
    for /f "tokens=1,* delims=@" %%a in ("!DB_URL!") do (
        set "USERPASS=%%a"
        set "HOSTPART=%%b"
    )
    REM Remove "postgresql://" prefix
    set "USERPASS=!USERPASS:postgresql://=!"
    for /f "tokens=1,* delims=:" %%a in ("!USERPASS!") do (
        set "DB_USER=%%a"
        set "DB_PASS=%%b"
    )
    for /f "tokens=1,* delims=/" %%a in ("!HOSTPART!") do (
        set "DB_NAME=%%b"
        for /f "tokens=1,* delims=:" %%c in ("%%a") do (
            set "DB_HOST=%%c"
            set "DB_PORT=%%d"
        )
    )
    if "!DB_HOST!"=="" set "DB_HOST=localhost"
    if "!DB_PORT!"=="" set "DB_PORT=5432"
    if "!DB_NAME!"=="" set "DB_NAME=neighborhood_library"
    if "!DB_USER!"=="" set "DB_USER=postgres"
    echo [OK]    Using: !DB_USER!@!DB_HOST!:!DB_PORT!/!DB_NAME!
)

REM ============================================================
echo.
echo -- Step 4. Check PostgreSQL is running ------------------
echo.

REM Detect actual PostgreSQL service name
set "PG_SERVICE="
for /f "tokens=*" %%i in ('powershell -Command "Get-Service postgresql* | Where-Object {$_.Status -eq \"Running\"} | Select-Object -First 1 -ExpandProperty Name" 2^>nul') do (
    set "PG_SERVICE=%%i"
)

if "!PG_SERVICE!"=="" (
    REM Not running - try to find and start it
    for /f "tokens=*" %%i in ('powershell -Command "Get-Service postgresql* | Select-Object -First 1 -ExpandProperty Name" 2^>nul') do (
        set "PG_SERVICE=%%i"
    )
    if "!PG_SERVICE!"=="" (
        echo [ERROR] PostgreSQL service not found.
        echo         Install from: https://www.postgresql.org/download/windows/
        goto :fail
    )
    echo [INFO]  Starting PostgreSQL service: !PG_SERVICE!
    net start "!PG_SERVICE!" >nul 2>&1
    timeout /t 3 /nobreak >nul
    echo [OK]    PostgreSQL started
) else (
    echo [OK]    PostgreSQL is running (!PG_SERVICE!)
)

REM Find psql.exe - check all installed versions
set "PSQL_EXE="
for %%v in (18 17 16 15 14 13) do (
    if exist "C:\Program Files\PostgreSQL\%%v\bin\psql.exe" (
        if "!PSQL_EXE!"=="" set "PSQL_EXE=C:\Program Files\PostgreSQL\%%v\bin\psql.exe"
    )
)

REM Also check if psql is already in PATH
if "!PSQL_EXE!"=="" (
    where psql >nul 2>&1
    if not errorlevel 1 set "PSQL_EXE=psql"
)

if "!PSQL_EXE!"=="" (
    echo [WARN]  psql.exe not found - skipping automatic DB creation.
    echo         Manually create database "!DB_NAME!" in pgAdmin, then press any key...
    pause >nul
) else (
    echo [OK]    Found psql: !PSQL_EXE!
    echo [INFO]  Creating database "!DB_NAME!" if it does not exist...
    set "PGPASSWORD=!DB_PASS!"
    "!PSQL_EXE!" -U "!DB_USER!" -h "!DB_HOST!" -p "!DB_PORT!" -c "SELECT 1" -d postgres >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Cannot connect to PostgreSQL with username "!DB_USER!".
        echo.
        echo         Check your password is correct.
        echo         Delete backend\.env and run setup.bat again to re-enter credentials.
        goto :fail
    )
    "!PSQL_EXE!" -U "!DB_USER!" -h "!DB_HOST!" -p "!DB_PORT!" -c "CREATE DATABASE !DB_NAME!;" -d postgres >nul 2>&1
    echo [OK]    Database ready (ignore "already exists" if shown)
)

REM ============================================================
echo.
echo -- Step 5. Running database migrations ------------------
echo.

cd /d "%PROJECT_ROOT%\backend"
call venv\Scripts\activate.bat

echo [INFO]  Running Alembic migrations...
alembic upgrade head
if errorlevel 1 (
    echo.
    echo [ERROR] Migrations failed!
    echo.
    echo         Most likely causes:
    echo           1. PostgreSQL is not running
    echo              -> Start it via services.msc or pgAdmin
    echo.
    echo           2. Wrong credentials in backend\.env
    echo              -> Delete backend\.env and run setup.bat again
    echo              -> Current DATABASE_URL is in backend\.env
    echo.
    echo           3. Database does not exist
    echo              -> Open pgAdmin and create database: !DB_NAME!
    echo.
    goto :fail
)
echo [OK]    Database schema is up to date

REM ============================================================
echo.
echo -- Step 6. Setting up frontend --------------------------
echo.

cd /d "%PROJECT_ROOT%\frontend"
echo [INFO]  Installing npm packages (this may take a minute)...
call npm install
if errorlevel 1 ( echo [ERROR] npm install failed & goto :fail )
echo [OK]    Frontend dependencies installed

REM ============================================================
echo.
echo ========================================================
echo   Setup complete!
echo.
echo   Now start the app with:
echo     scripts\run.bat
echo ========================================================
echo.
pause
endlocal
exit /b 0

:fail
echo.
echo ========================================================
echo   Setup failed. See the error above.
echo   Fix it and run setup.bat again.
echo ========================================================
echo.
pause
endlocal
exit /b 1
