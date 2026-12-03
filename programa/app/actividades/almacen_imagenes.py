"""Ubicación de las imágenes guardadas en el equipo."""

from pathlib import Path
import re

from flask import current_app


NOMBRE_IMAGEN = re.compile(r"[a-f0-9]{32}\.(png|jpg|gif|webp)")


def carpeta_local(usuario_id):
    return Path(current_app.config["UPLOAD_FOLDER"]) / str(usuario_id)


def existe_imagen(usuario_id, nombre):
    return (carpeta_local(usuario_id) / nombre).is_file()

