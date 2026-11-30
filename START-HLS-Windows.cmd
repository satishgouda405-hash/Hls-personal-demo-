@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.12 or newer, then open this file again.
  echo See README.md for step-by-step instructions.
  pause
  exit /b 1
)
node scripts\launch.mjs
pause
