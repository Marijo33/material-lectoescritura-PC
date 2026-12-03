@echo off
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0programa\instalar.ps1"
exit /b %ERRORLEVEL%
