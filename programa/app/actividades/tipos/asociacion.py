"""Asociación de palabras con una imagen o una pista escrita."""

from app.actividades.tipos.comunes import apoyo_item, exigir, lista, tamano_imagen, texto

PLANTILLAS = {
    "palabra_imagen": {
        "titulo": "Relacionamos palabras", "consigna": "Une cada palabra con el dibujo o la pista que le corresponde.",
        "contenido": {"pares": [{"palabra": "mesa", "imagen": "/static/img/mesa.svg"}, {"palabra": "casa", "imagen": "/static/img/casa.svg"}]},
        "configuracion": {"orden_imagenes": [1, 0]}, "respuestas": {},
    },
}


def validar(tipo, contenido, configuracion, salida):
    salida["pares"] = []
    for numero, par in enumerate(lista(contenido.get("pares"), "Pares", 1, 20), 1):
        if not isinstance(par, dict):
            raise ValueError("Cada par necesita una palabra y una imagen o pista.")
        palabra = texto(par.get("palabra"), f"Par {numero}, palabra", 100, sin_numeros=True)
        apoyo = apoyo_item(par, f"pista del par {numero}")
        exigir(apoyo, f"Par {numero}: agrega una imagen o escribe una pista para relacionar.")
        salida["pares"].append({"palabra": palabra, **apoyo})
    palabras = [p["palabra"].casefold() for p in salida["pares"]]
    exigir(len(set(palabras)) == len(palabras), "No repitas palabras en la asociación.")
    orden = configuracion.get("orden_imagenes", list(reversed(range(len(palabras)))))
    if not isinstance(orden, list) or any(type(v) is not int for v in orden) or sorted(orden) != list(range(len(palabras))):
        exigir(False, "El orden de la columna derecha debe incluir cada elemento una sola vez.")
        orden = list(reversed(range(len(palabras))))
    opciones = {"orden_imagenes": orden}
    # Un solo tamaño para todas las imágenes, para que la cuadrícula quede pareja.
    tamano = tamano_imagen(configuracion.get("tamano_imagenes"))
    if tamano:
        opciones["tamano_imagenes"] = tamano
    return opciones
