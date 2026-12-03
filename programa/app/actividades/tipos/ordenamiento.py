"""Familia de formación y ordenamiento: sílabas y palabras."""

from functools import lru_cache

from app.actividades.tipos.comunes import apoyo_item, exigir, letras, lista, texto

PLANTILLAS = {
    "ordenar_silabas": {
        "titulo": "Ordenamos sílabas", "consigna": "Ordena las sílabas y forma la palabra.",
        "contenido": {"ejercicios": [
            {"silabas": ["sa", "me"], "respuesta": "mesa", "imagen": "/static/img/mesa.svg"},
            {"silabas": ["sa", "ca"], "respuesta": "casa", "imagen": "/static/img/casa.svg"},
        ]},
        "configuracion": {}, "respuestas": {},
    },
    "ordenar_palabras": {
        "titulo": "Ordenamos palabras", "consigna": "Ordena las palabras y escribe la oración.",
        "contenido": {"ejercicios": [
            {"palabras": ["mima.", "Mi", "me", "mamá"], "respuesta": "Mi mamá me mima."},
        ]}, "configuracion": {}, "respuestas": {},
    },
}


def se_forma_con(respuesta, silabas):
    """Indica si la respuesta se construye usando todas las sílabas."""
    @lru_cache(maxsize=None)
    def construir(resto, pendientes):
        if not pendientes:
            return not resto
        return any(resto.startswith(s.casefold()) and construir(resto[len(s):], pendientes[:i] + pendientes[i+1:]) for i, s in enumerate(pendientes))
    return sum(map(len, silabas)) == len(respuesta) and construir(respuesta.casefold(), tuple(silabas))


def validar(tipo, contenido, configuracion, salida):
    salida["ejercicios"] = []
    if tipo == "ordenar_silabas":
        for ejercicio in lista(contenido.get("ejercicios"), "Ejercicios"):
            if not isinstance(ejercicio, dict):
                raise ValueError("Revisa los ejercicios de sílabas.")
            silabas = [letras(v, "Sílaba", 10) for v in lista(ejercicio.get("silabas"), "Sílabas", 2, 10)]
            respuesta = letras(ejercicio.get("respuesta"), "Respuesta", 100)
            exigir(se_forma_con(respuesta, silabas), "La respuesta debe formarse utilizando todas las sílabas.")
            salida["ejercicios"].append({"silabas": silabas, "respuesta": respuesta, **apoyo_item(ejercicio, "pista del ejercicio")})
        return {}
    for ejercicio in lista(contenido.get("ejercicios"), "Ejercicios", 1, 20):
        if not isinstance(ejercicio, dict):
            raise ValueError("Revisa los ejercicios de palabras.")
        respuesta = " ".join(texto(ejercicio.get("respuesta"), "Oración", 300).split())
        palabras = [texto(v, "Palabra", 50, exigir_letras=False) for v in lista(ejercicio.get("palabras"), "Palabras", 2, 15)]
        exigir(sorted(palabras) == sorted(respuesta.split(" ")), "Las palabras deben ser las mismas de la oración.")
        salida["ejercicios"].append({"palabras": palabras, "respuesta": respuesta})
    return {}
