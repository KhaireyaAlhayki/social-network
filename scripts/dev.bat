@echo off
echo Starting Social Network development environment...

REM Check if Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo Error: Docker is not running. Please start Docker and try again.
    pause
    exit /b 1
)

echo Starting backend and frontend services...
docker-compose up --build

echo Services stopped.
pause 