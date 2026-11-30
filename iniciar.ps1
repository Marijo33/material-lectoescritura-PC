# Inicia la aplicación y la muestra en el navegador.
# Uso: clic derecho > "Ejecutar con PowerShell", o bien
#   powershell -ExecutionPolicy Bypass -File iniciar.ps1

Set-Location $PSScriptRoot
$py = ".venv\Scripts\python.exe"
$direccion = "http://127.0.0.1:8000"

if (-not (Test-Path $py) -or -not (Test-Path "instance\config.py")) {
    Write-Host "Primero ejecuta Instalar.cmd." -ForegroundColor Red
    Read-Host "Pulsa Enter para cerrar"
    exit 1
}

if ([string]::IsNullOrWhiteSpace($env:GROQ_API_KEY)) {
    $env:GROQ_API_KEY = [Environment]::GetEnvironmentVariable("GROQ_API_KEY", "User")
}

Write-Host ""
Write-Host "Aplicación en $direccion (cierra esta ventana para detenerla)."
Start-Job { Start-Sleep -Seconds 3; Start-Process $using:direccion } | Out-Null
& $py -m flask --app run run --no-debugger --no-reload --host 127.0.0.1 --port 8000
