# Inicia la aplicación y la muestra en el navegador.
# Uso: doble clic en Iniciar.cmd, o bien
#   powershell -ExecutionPolicy Bypass -File programa\iniciar.ps1

$py = ".venv\Scripts\python.exe"
$direccion = "http://127.0.0.1:8000"
$claveAnterior = $env:GROQ_API_KEY

Push-Location -LiteralPath $PSScriptRoot
try {
    if (-not (Test-Path $py) -or -not (Test-Path "instance\config.py")) {
        Write-Host "Primero ejecuta Instalar.cmd." -ForegroundColor Red
        exit 1
    }

    if ([string]::IsNullOrWhiteSpace($env:GROQ_API_KEY)) {
        $env:GROQ_API_KEY = [Environment]::GetEnvironmentVariable("GROQ_API_KEY", "User")
    }

    if (-not [Console]::IsInputRedirected -and [string]::IsNullOrWhiteSpace($env:GROQ_API_KEY)) {
        $verificarClave = @'
from flask.config import Config

config = Config('instance')
config.from_pyfile('config.py')
print(bool(config.get('GROQ_API_KEY', '').strip()))
'@
        $claveConfigurada = & $py -c $verificarClave
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        if ($claveConfigurada -eq "False") {
            $clave = Read-Host "Pega tu clave de Groq o pulsa Enter para seguir sin IA" -AsSecureString
            $env:GROQ_API_KEY = [System.Net.NetworkCredential]::new("", $clave).Password.Trim()
            $clave.Dispose()
        }
    }

    Write-Host ""
    Write-Host "Aplicación en $direccion (cierra esta ventana para detenerla)."
    Start-Job { Start-Sleep -Seconds 3; Start-Process $using:direccion } | Out-Null
    & $py -m flask --app run run --no-debugger --no-reload --host 127.0.0.1 --port 8000
    exit $LASTEXITCODE
} finally {
    $env:GROQ_API_KEY = $claveAnterior
    Pop-Location
}
