"""Migración idempotente para añadir la tipografía elegida al material."""
from contextlib import closing
from datetime import datetime
from pathlib import Path
import sqlite3


def migrar_fuente(ruta):
    archivo = Path(ruta)
    if not archivo.is_file():
        return None

    conexion = sqlite3.connect(archivo)
    try:
        tabla = conexion.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='materiales'"
        ).fetchone()
        if not tabla:
            return None

        columnas = [fila[1] for fila in conexion.execute("PRAGMA table_info(materiales)")]
        if "fuente" in columnas:
            return None

        respaldo = archivo.with_name(
            f"{archivo.stem}_antes_fuente_{datetime.now():%Y%m%d_%H%M%S_%f}.sqlite"
        )
        with closing(sqlite3.connect(respaldo)) as copia:
            conexion.backup(copia)

        with conexion:
            conexion.execute(
                "ALTER TABLE materiales ADD COLUMN fuente TEXT NOT NULL DEFAULT 'andika'"
            )
            if "letra" in columnas:
                conexion.execute(
                    "UPDATE materiales SET fuente='carta' WHERE letra='carta'"
                )

        return respaldo
    finally:
        conexion.close()
