$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $raiz

try {
    if (-not (Test-Path -LiteralPath ".git" -PathType Container)) {
        throw "Falta la carpeta .git. Copia el paquete completo a una carpeta de tu equipo."
    }
    if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) {
        throw "Instala Git para Windows y vuelve a ejecutar Actualizar.cmd."
    }

    $cambios = & git status --porcelain --untracked-files=no
    if ($LASTEXITCODE -ne 0) { throw "Git no pudo leer el estado de esta carpeta." }
    if ($cambios) {
        throw "Hay cambios locales en archivos del programa. Consérvalos antes de actualizar."
    }

    $rama = & git rev-parse --abbrev-ref --symbolic-full-name '@{upstream}'
    if ($LASTEXITCODE -ne 0) { throw "Esta copia necesita una rama vinculada a un repositorio remoto." }

    Write-Host "Buscando actualizaciones en $rama..." -ForegroundColor Cyan
    $env:GIT_TERMINAL_PROMPT = "0"
    & git -c credential.helper= -c credential.interactive=never fetch
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo consultar el repositorio. Revisa la conexión y que el repositorio público siga disponible."
    }

    $diferencia = & git rev-list --left-right --count 'HEAD...@{upstream}'
    if ($LASTEXITCODE -ne 0) { throw "Git no pudo comparar esta versión con la rama remota." }
    $locales, $remotos = $diferencia -split '\s+'
    if ([int]$remotos -eq 0) {
        if ([int]$locales -gt 0) {
            Write-Host "Esta copia tiene cambios confirmados que aún no se publicaron."
        } else {
            Write-Host "Ya tienes la última versión publicada." -ForegroundColor Green
        }
        exit 0
    }
    if ([int]$locales -gt 0) {
        throw "Esta copia y el repositorio tienen cambios distintos. Pide al responsable que revise las dos versiones."
    }

    & git merge --ff-only --no-autostash --no-overwrite-ignore '@{upstream}'
    if ($LASTEXITCODE -ne 0) { throw "Git no pudo aplicar la actualización. Revisa el mensaje anterior." }

    if (Test-Path -LiteralPath (Join-Path $PSScriptRoot ".venv\Scripts\python.exe") -PathType Leaf) {
        & (Join-Path $raiz "Instalar.cmd")
        if ($LASTEXITCODE -ne 0) {
            throw "Se actualizó el programa. Ejecuta Instalar.cmd para completar la instalación de las dependencias."
        }
    }
    Write-Host "Actualización completada." -ForegroundColor Green
    exit 0
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
