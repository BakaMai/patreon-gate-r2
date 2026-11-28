@echo off
chcp 65001 >nul
title Build Patreon Gate R2 Author Pack
node "%~dp0scripts\build-release-pack.mjs" %*
if errorlevel 1 (
  echo.
  echo [X] Release build failed!
  pause
  exit /b 1
)
echo.
echo [OK] Offline Author Beta Pack is ready in the dist\ folder!
pause
