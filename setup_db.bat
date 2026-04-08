@echo off
echo.
echo ==========================================
echo   ICICI Lombard Helpdesk - DB Setup
echo ==========================================
echo.

REM Check if psql exists
where psql >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] psql not found in PATH.
    echo         Please install PostgreSQL first:
    echo         https://www.postgresql.org/download/windows/
    pause
    exit /b 1
)

echo [1/3] Creating database 'helpdesk'...
psql -U postgres -c "CREATE DATABASE helpdesk;" 2>nul
if %errorlevel% neq 0 (
    echo       Database may already exist - continuing...
)

echo [2/3] Running schema (pgvector + documents table)...
psql -U postgres -d helpdesk -f "%~dp0database\init.sql"
if %errorlevel% neq 0 (
    echo [ERROR] Schema failed. Check that pgvector is installed.
    pause
    exit /b 1
)

echo [3/3] Verifying setup...
psql -U postgres -d helpdesk -c "SELECT COUNT(*) AS documents_count FROM documents;"

echo.
echo ==========================================
echo   Database setup complete!
echo   Next: run 'node scripts/ingest.js'
echo ==========================================
echo.
pause
