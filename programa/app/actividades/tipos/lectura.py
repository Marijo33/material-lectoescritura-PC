"""Familia de lectura."""

from app.actividades.tipos.comunes import texto

PLANTILLAS = {
    "lectura_breve": {
        "titulo": "Leemos juntos", "consigna": "Lee el texto con atención.",
        "contenido": {"texto": "Mimi mira una mariposa.\nLa mariposa se posa en la mesa.", "imagen_posicion": "derecha"},
        "configuracion": {}, "respuestas": {},
    },
}


def validar(tipo, contenido, configuracion, salida):
    salida["texto"] = texto(contenido.get("texto"), "Texto")
    return {}
