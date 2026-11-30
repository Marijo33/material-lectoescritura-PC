@echo off
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0instalar.ps1"
exit /b %ERRORLEVEL%
