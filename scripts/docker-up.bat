@echo off
setlocal
REM Start containers in detached mode, rebuilding if necessary
cd /d "%~dp0.."
if %ERRORLEVEL% NEQ 0 (
  echo Failed to change directory to project root.
  exit /b 1
)

docker compose up -d --build
if %ERRORLEVEL% NEQ 0 (
  echo Docker compose failed.
  exit /b %ERRORLEVEL%
)

echo Containers are starting. Frontend: http://localhost:3000  Backend: http://localhost:8081
endlocal
