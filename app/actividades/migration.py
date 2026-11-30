"""Migraciones de la base de datos que conservan las filas existentes."""
from datetime import datetime
from contextlib import closing
from pathlib import Path
import re
import sqlite3

NUEVOS = ("lectura_breve", "seleccion_multiple", "identificacion_texto", "ordenar_silabas", "palabra_imagen",
          "verdadero_falso", "respuesta_corta", "ordenar_palabras", "sopa_letras", "caligrafia",
          "operaciones", "conteo_numeros", "crucigrama")


def migrar_tipos(ruta):
    archivo = Path(ruta)
    if not archivo.is_file():
        return None
    conexion = sqlite3.connect(archivo)
    try:
        fila = conexion.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='actividades'").fetchone()
        if not fila or all(f"'{tipo}'" in fila[0] for tipo in NUEVOS):
            return None
        original = fila[0]
        patron = r"tipo\s+IN\s*\(([^)]*)\)"
        coincidencia = re.search(patron, original, re.I)
        if not coincidencia:
            raise RuntimeError("No se encontró la restricción de tipos de actividades; no se modificó la base.")
        tipos = list(dict.fromkeys(re.findall(r"'([^']+)'", coincidencia[1]) + list(NUEVOS)))
        nuevo = re.sub(patron, "tipo IN (" + ", ".join(f"'{t}'" for t in tipos) + ")", original, flags=re.I)
        nuevo = re.sub(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`\[]?actividades["`\]]?', 'CREATE TABLE actividades_ampliadas', nuevo, count=1, flags=re.I)
        if nuevo == original:
            raise RuntimeError("No se pudo preparar la migración de actividades.")
        respaldo = archivo.with_name(f"{archivo.stem}_antes_tipos_{datetime.now():%Y%m%d_%H%M%S_%f}.sqlite")
        with closing(sqlite3.connect(respaldo)) as copia:
            conexion.backup(copia)
        columnas = [fila[1] for fila in conexion.execute("PRAGMA table_info(actividades)")]
        nombres = ", ".join('"' + nombre.replace('"', '""') + '"' for nombre in columnas)
        objetos = [fila[0] for fila in conexion.execute("SELECT sql FROM sqlite_master WHERE tbl_name='actividades' AND type IN ('index','trigger') AND sql IS NOT NULL")]
        conexion.execute("PRAGMA foreign_keys=OFF")
        with conexion:
            conexion.execute("BEGIN IMMEDIATE")
            conexion.execute(nuevo)
            conexion.execute(f"INSERT INTO actividades_ampliadas ({nombres}) SELECT {nombres} FROM actividades")
            conexion.execute("DROP TABLE actividades")
            conexion.execute("ALTER TABLE actividades_ampliadas RENAME TO actividades")
            for sql in objetos:
                conexion.execute(sql)
            if conexion.execute("PRAGMA foreign_key_check").fetchall():
                raise RuntimeError("La migración detectó relaciones inválidas y se canceló.")
        return respaldo
    finally:
        conexion.close()


def migrar_grado(ruta):
    archivo = Path(ruta)
    if not archivo.is_file():
        return None
    conexion = sqlite3.connect(archivo)
    try:
        if not conexion.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='materiales'").fetchone():
            return None
        columnas = [fila[1] for fila in conexion.execute("PRAGMA table_info(materiales)")]
        if "grado" in columnas:
            return None
        respaldo = archivo.with_name(f"{archivo.stem}_antes_grado_{datetime.now():%Y%m%d_%H%M%S_%f}.sqlite")
        with closing(sqlite3.connect(respaldo)) as copia:
            conexion.backup(copia)
        with conexion:
            conexion.execute("ALTER TABLE materiales ADD COLUMN grado TEXT NOT NULL DEFAULT '1.º de primaria'")
        return respaldo
    finally:
        conexion.close()


def migrar_materia(ruta):
    archivo = Path(ruta)
    if not archivo.is_file():
        return None
    conexion = sqlite3.connect(archivo)
    try:
        if not conexion.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='materiales'").fetchone():
            return None
        columnas = [fila[1] for fila in conexion.execute("PRAGMA table_info(materiales)")]
        if "materia" in columnas:
            return None
        respaldo = archivo.with_name(f"{archivo.stem}_antes_materia_{datetime.now():%Y%m%d_%H%M%S_%f}.sqlite")
        with closing(sqlite3.connect(respaldo)) as copia:
            conexion.backup(copia)
        with conexion:
            conexion.execute(
                "ALTER TABLE materiales ADD COLUMN materia TEXT NOT NULL DEFAULT 'lenguaje' "
                "CHECK (materia IN ('lenguaje', 'matematica'))"
            )
        return respaldo
    finally:
        conexion.close()


def migrar_papelera(ruta):
    archivo = Path(ruta)
    if not archivo.is_file():
        return None
    conexion = sqlite3.connect(archivo)
    try:
        if not conexion.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='materiales'").fetchone():
            return None
        columnas = [fila[1] for fila in conexion.execute("PRAGMA table_info(materiales)")]
        if "eliminado_en" in columnas:
            return None
        respaldo = archivo.with_name(f"{archivo.stem}_antes_papelera_{datetime.now():%Y%m%d_%H%M%S_%f}.sqlite")
        with closing(sqlite3.connect(respaldo)) as copia:
            conexion.backup(copia)
        with conexion:
            conexion.execute("ALTER TABLE materiales ADD COLUMN eliminado_en TEXT")
        return respaldo
    finally:
        conexion.close()


def migrar_incompleta(ruta):
    archivo = Path(ruta)
    if not archivo.is_file():
        return None
    conexion = sqlite3.connect(archivo)
    try:
        if not conexion.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='actividades'").fetchone():
            return None
        columnas = [fila[1] for fila in conexion.execute("PRAGMA table_info(actividades)")]
        if "incompleta" in columnas:
            return None
        respaldo = archivo.with_name(f"{archivo.stem}_antes_incompleta_{datetime.now():%Y%m%d_%H%M%S_%f}.sqlite")
        with closing(sqlite3.connect(respaldo)) as copia:
            conexion.backup(copia)
        with conexion:
            conexion.execute("ALTER TABLE actividades ADD COLUMN incompleta TEXT NOT NULL DEFAULT ''")
        return respaldo
    finally:
        conexion.close()


def migrar_letra(ruta):
    archivo = Path(ruta)
    if not archivo.is_file():
        return None
    conexion = sqlite3.connect(archivo)
    try:
        if not conexion.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='materiales'").fetchone():
            return None
        columnas = [fila[1] for fila in conexion.execute("PRAGMA table_info(materiales)")]
        if "letra" in columnas:
            return None
        respaldo = archivo.with_name(f"{archivo.stem}_antes_letra_{datetime.now():%Y%m%d_%H%M%S_%f}.sqlite")
        with closing(sqlite3.connect(respaldo)) as copia:
            conexion.backup(copia)
        with conexion:
            conexion.execute(
                "ALTER TABLE materiales ADD COLUMN letra TEXT NOT NULL DEFAULT 'imprenta' "
                "CHECK (letra IN ('imprenta', 'carta'))"
            )
            conexion.execute(
                "ALTER TABLE materiales ADD COLUMN tamano_letra TEXT NOT NULL DEFAULT 'normal' "
                "CHECK (tamano_letra IN ('pequena', 'normal', 'grande'))"
            )
        return respaldo
    finally:
        conexion.close()
