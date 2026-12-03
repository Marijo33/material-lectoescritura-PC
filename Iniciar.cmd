@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0programa\iniciar.ps1"
set "resultado=%ERRORLEVEL%"
if not "%resultado%"=="0" pause
exit /b %resultado%
