@echo off
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0programa\actualizar.ps1"
set "resultado=%ERRORLEVEL%"
if not "%resultado%"=="0" pause
exit /b %resultado%
