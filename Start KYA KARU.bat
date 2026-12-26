@echo off
title KYA KARU
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  KYA KARU needs Node.js, a free program. The download page opens now.
  echo  Install the LTS version, then double-click this file again.
  echo.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
node scripts\start.mjs
if errorlevel 1 pause
