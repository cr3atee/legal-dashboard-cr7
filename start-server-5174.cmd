@echo off
setlocal

cd /d "%~dp0"
set "APP_URL=http://127.0.0.1:5174/"

echo Legal Dashboard dev server
echo URL: %APP_URL%
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found.
  echo Install Node.js LTS, then run this file again.
  pause
  exit /b 1
)

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5174 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" >nul 2>nul
if errorlevel 1 (
  echo Starting server in a separate window...
  start "Legal Dashboard Dev Server" cmd /k "cd /d ""%~dp0"" && npm.cmd run dev -- --host 127.0.0.1 --port 5174"
  timeout /t 2 /nobreak >nul
) else (
  echo Server is already running.
)

echo Opening browser...
start "" "%APP_URL%"

endlocal
