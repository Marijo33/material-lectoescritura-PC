"""Carga de imágenes raster con nombres generados para la instalación local."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import time

from flask import Blueprint, Response, current_app, request, send_from_directory, abort
from app.docente import DOCENTE_LOCAL_ID
from app.actividades.almacen_imagenes import NOMBRE_IMAGEN, carpeta_local
from app.actividades.ilustraciones import para_colorear
from app.actividades.repository import comprobar_material
from app.actividades.tipos.comunes import BIBLIOTECA, URLS_BIBLIOTECA

imagenes_bp = Blueprint("imagenes", __name__)
MAX_IMAGEN = 5 * 1024 * 1024


def formato_imagen(datos):
    # Nunca se sirven HTML o SVG subidos como contenido activo.
    if datos.startswith(b"\x89PNG\r\n\x1a\n") and len(datos) >= 33 and datos[12:16] == b"IHDR":
        ancho, alto = struct.unpack(">II", datos[16:24])
        if ancho and alto and ancho * alto <= 40_000_000 and b"IEND" in datos[-16:]:
            return "png"
    if datos.startswith(b"\xff\xd8\xff") and datos.endswith(b"\xff\xd9") and len(datos) > 20:
        return "jpg"
    if datos[:6] in (b"GIF87a", b"GIF89a") and len(datos) > 13 and datos.endswith(b";"):
        ancho, alto = struct.unpack("<HH", datos[6:10])
        if ancho and alto and ancho * alto <= 40_000_000:
            return "gif"
    if len(datos) > 20 and datos.startswith(b"RIFF") and datos[8:12] == b"WEBP" and struct.unpack("<I", datos[4:8])[0] + 8 == len(datos):
        return "webp"
    raise ValueError("Selecciona una imagen PNG, JPG, GIF o WebP válida.")


def guardar(datos):
    """Guarda la imagen y devuelve su dirección; la misma imagen no se duplica."""
    extension = formato_imagen(datos)
    usuario_id = DOCENTE_LOCAL_ID
    nombre = f"{sha256(datos).hexdigest()[:32]}.{extension}"
    carpeta = carpeta_local(usuario_id)
    carpeta.mkdir(parents=True, exist_ok=True)
    ruta = carpeta / nombre
    if not ruta.exists():
        ruta.write_bytes(datos)
    # Queda al inicio de la galería aunque otra imagen se haya guardado en el mismo instante.
    ultima = max((a.stat().st_mtime_ns for a in carpeta.iterdir() if a != ruta), default=0)
    momento = max(time.time_ns(), ultima + 1_000_000)
    os.utime(ruta, ns=(momento, momento))
    return f"/imagenes/{usuario_id}/{nombre}"


@imagenes_bp.post("/api/v1/materiales/<string:material_id>/imagenes")
def subir(material_id):
    try:
        comprobar_material(material_id, DOCENTE_LOCAL_ID)
        archivo = request.files.get("imagen")
        if archivo is None:
            raise ValueError("Selecciona un archivo de imagen.")
        datos = archivo.read(MAX_IMAGEN + 1)
        if len(datos) > MAX_IMAGEN:
            raise ValueError("La imagen no puede superar 5 MB.")
        return {"url": guardar(datos)}, 201
    except LookupError as error:
        return {"error": str(error)}, 404
    except ValueError as error:
        return {"error": str(error)}, 400


@imagenes_bp.get("/api/v1/imagenes")
def galeria():
    """Imágenes guardadas en el equipo (las más recientes primero) y dibujos incluidos."""
    usuario_id = DOCENTE_LOCAL_ID
    carpeta = carpeta_local(usuario_id)
    archivos = [archivo for archivo in carpeta.glob("*") if NOMBRE_IMAGEN.fullmatch(archivo.name)]
    archivos.sort(key=lambda archivo: archivo.stat().st_mtime_ns, reverse=True)
    nombres = [archivo.name for archivo in archivos[:200]]
    return {
        "imagenes": [f"/imagenes/{usuario_id}/{nombre}" for nombre in nombres],
        "biblioteca": [{"nombre": nombre, "url": url} for nombre, url in BIBLIOTECA],
    }


def responder_contorno(resultado):
    if resultado is None:
        abort(404)
    contenido, tipo = resultado
    return Response(contenido, mimetype=tipo)


def servir_imagen_subida(usuario_id, nombre):
    colorear = request.args.get("colorear") == "1"
    carpeta = carpeta_local(usuario_id)
    if colorear:
        respuesta = responder_contorno(para_colorear(carpeta / nombre))
    else:
        respuesta = send_from_directory(carpeta, nombre)
    respuesta.headers["X-Content-Type-Options"] = "nosniff"
    respuesta.headers["Cache-Control"] = "private, no-store"
    return respuesta


@imagenes_bp.get("/imagenes/<string:usuario_id>/<nombre>")
def obtener(usuario_id, nombre):
    if usuario_id != DOCENTE_LOCAL_ID:
        abort(404)
    if not NOMBRE_IMAGEN.fullmatch(nombre):
        abort(404)
    return servir_imagen_subida(usuario_id, nombre)


@imagenes_bp.get("/ilustraciones/colorear/<path:nombre>")
def dibujo_coloreable(nombre):
    if f"/static/img/{nombre}" not in URLS_BIBLIOTECA:
        abort(404)
    return responder_contorno(para_colorear(Path(current_app.static_folder, "img", nombre)))
