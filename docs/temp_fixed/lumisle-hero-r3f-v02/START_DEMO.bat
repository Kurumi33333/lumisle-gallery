@echo off
setlocal
cd /d "%~dp0"
title Lumisle Gallery R3F Demo

echo ========================================
echo   Lumisle Gallery - R3F Hero Demo v0.2
echo ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found.
  echo Install Node.js 20+ first, then run this file again.
  echo https://nodejs.org/
  echo.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found.
  pause
  exit /b 1
)

if not exist node_modules (
  echo [1/2] First run: installing dependencies...
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERROR] npm install failed. Check your network/proxy and retry.
    pause
    exit /b 1
  )
) else (
  echo [1/2] Dependencies already installed.
)

echo [2/2] Starting local preview at http://127.0.0.1:5173
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:5173"
call npm run dev -- --host 127.0.0.1 --port 5173 --strictPort

endlocal
