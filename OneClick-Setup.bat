@echo off
chcp 65001 >nul
title Patreon Gate R2 - One-Click Cloudflare Configurator
powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -Command "Unblock-File -LiteralPath '%~dp0scripts\cf-deploy-gui.ps1' -ErrorAction SilentlyContinue; & '%~dp0scripts\cf-deploy-gui.ps1'"
if errorlevel 1 (
  echo.
  echo [!] Launch failed. Please make sure all files from the ZIP were extracted to a folder before running OneClick-Setup.bat.
  pause
)
