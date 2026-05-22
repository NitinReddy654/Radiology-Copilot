@echo off
REM =============================================================================
REM Radiology Copilot - Windows Setup and Run Script
REM =============================================================================

setlocal enabledelayedexpansion

echo.
echo ========================================================================
echo                      RADIOLOGY COPILOT SETUP
echo ========================================================================
echo.

REM Check for Docker
docker --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not installed.
    echo Please install Docker Desktop from https://docs.docker.com/desktop/install/windows-install/
    exit /b 1
)

echo [OK] Docker is available

REM Check Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker daemon is not running.
    echo Please start Docker Desktop.
    exit /b 1
)

REM Check for NVIDIA GPU
nvidia-smi --query-gpu=name,memory.total --format=csv,noheader >nul 2>&1
if errorlevel 1 (
    echo [WARNING] No NVIDIA GPU detected - ML service will run in CPU mode
    set GPU_AVAILABLE=0
) else (
    echo [OK] NVIDIA GPU detected
    nvidia-smi --query-gpu=name,memory.total --format=csv,noheader
    set GPU_AVAILABLE=1
)

REM Check for Docker Compose
docker compose version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker Compose is not available.
    exit /b 1
)
echo [OK] Docker Compose is available

REM Setup environment
if not exist "deploy\.env" (
    echo Creating .env file from template...
    copy deploy\.env.example deploy\.env
    echo [OK] Environment file created
    echo [WARNING] Please review deploy\.env and update secrets before production use
) else (
    echo [OK] Environment file exists
)

REM Handle commands
if "%1"=="" goto :start
if "%1"=="up" goto :start
if "%1"=="start" goto :start
if "%1"=="down" goto :stop
if "%1"=="stop" goto :stop
if "%1"=="logs" goto :logs
if "%1"=="build" goto :build
if "%1"=="status" goto :status
if "%1"=="ps" goto :status

echo Usage: run.bat [command]
echo.
echo Commands:
echo   up/start    Build and start all services (default)
echo   down/stop   Stop all services
echo   logs        View logs
echo   build       Build images without starting
echo   status/ps   Show service status
exit /b 0

:start
echo.
echo Building and starting services...
cd deploy

if "%GPU_AVAILABLE%"=="1" (
    docker compose up --build -d
) else (
    docker compose -f docker-compose.yml up --build -d postgres backend frontend
)

cd ..
goto :show_status

:stop
cd deploy
docker compose down
echo [OK] Services stopped
cd ..
exit /b 0

:logs
cd deploy
if "%2"=="" (
    docker compose logs -f
) else (
    docker compose logs -f %2
)
cd ..
exit /b 0

:build
cd deploy
docker compose build
cd ..
exit /b 0

:status
cd deploy
docker compose ps
cd ..
exit /b 0

:show_status
echo.
echo ========================================================================
echo                   RADIOLOGY COPILOT IS RUNNING
echo ========================================================================
echo.
echo   Frontend:    http://localhost:3000
echo   Backend API: http://localhost:3001
echo   ML Service:  http://localhost:8000
echo.
echo   To view logs:  cd deploy ^&^& docker compose logs -f
echo   To stop:       run.bat stop
echo.
exit /b 0
