# Prepara el proyecto en un equipo nuevo. Se ejecuta una sola vez.
# Uso: doble clic en Instalar.cmd, o bien
#   powershell -ExecutionPolicy Bypass -File programa\instalar.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "== Python ==" -ForegroundColor Cyan
$verificarPython = "import sys, sysconfig; sys.exit(0 if sys.version_info[:2] == (3, 14) and sysconfig.get_platform() == 'win-amd64' and not sysconfig.get_config_var('Py_GIL_DISABLED') else 1)"
$python = Get-Command python -ErrorAction SilentlyContinue
if (-not (Test-Path ".venv\Scripts\python.exe")) {
    if ($python) {
        & python -c $verificarPython
    }
    if (-not $python -or $LASTEXITCODE -ne 0) {
        Write-Host "Se necesita Python 3.14 de 64 bits (x64)." -ForegroundColor Red
        Write-Host "Desde la carpeta principal, ejecuta programa\dependencias\python-3.14.10-amd64.exe, marca 'Add python.exe to PATH' y abre PowerShell de nuevo."
        exit 1
    }
    & python -m venv .venv
    if ($LASTEXITCODE -ne 0) { exit 1 }
}

Write-Host ""
Write-Host "== Entorno y librerías ==" -ForegroundColor Cyan
$py = ".venv\Scripts\python.exe"
& $py -c $verificarPython
if ($LASTEXITCODE -ne 0) {
    Write-Host "La carpeta programa\.venv se creó con otra versión de Python. Renómbrala y vuelve a ejecutar Instalar.cmd." -ForegroundColor Red
    exit 1
}
& $py -m pip --isolated --disable-pip-version-check install --no-index --only-binary=:all: --find-links dependencias -r requirements.txt --quiet
if ($LASTEXITCODE -ne 0) {
    Write-Host "No se pudieron instalar las librerías. Comprueba que copiaste la carpeta dependencias completa." -ForegroundColor Red
    exit 1
}
Write-Host "Librerías instaladas."

Write-Host ""
Write-Host "== Configuración ==" -ForegroundColor Cyan
$raiz = Split-Path -Parent $PSScriptRoot
$instanceAnterior = Join-Path $raiz "instance"
$instanceActual = Join-Path $PSScriptRoot "instance"
if ((Test-Path -LiteralPath (Join-Path $raiz "Instalar.cmd") -PathType Leaf) -and
    (Test-Path -LiteralPath $instanceAnterior -PathType Container)) {
    if (Test-Path -LiteralPath $instanceActual) {
        throw "Se encontraron dos carpetas de datos: instance y programa\instance. Revisa ambas antes de continuar."
    }
    [System.IO.Directory]::Move($instanceAnterior, $instanceActual)
}
New-Item -ItemType Directory -Force instance | Out-Null
if (Test-Path "instance\config.py") {
    Write-Host "Ya existe instance\config.py; se deja como está."
} else {
    $clave = & $py -c "import secrets; print(secrets.token_hex(32))"
    $config = @"
SECRET_KEY = "$clave"
GROQ_API_KEY = ""
"@
    [System.IO.File]::WriteAllText("$PSScriptRoot\instance\config.py", $config)
    Write-Host "Se creó instance\config.py con una clave nueva."
}

& $py -m flask --app run init-db
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host ""
Write-Host "Instalación terminada. Para abrir el sistema, haz doble clic en Iniciar.cmd." -ForegroundColor Green
exit 0
