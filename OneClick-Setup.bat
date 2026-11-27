@echo off
chcp 65001 >nul
title Patreon Gate R2 - Cloudflare One-Click Configurator
powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File "%~dp0scripts\cf-deploy-gui.ps1"
if errorlevel 1 (
  echo.
  echo [!] PowerShell exited with an error. Press any key to close...
  pause >nul
)
