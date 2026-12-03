"""Familia de identificación en texto."""

import re

from app.actividades.tipos.comunes import exigir, letras, lista, texto

ACCIONES = {"marcar", "encerrar", "subrayar", "colorear"}

PLANTILLAS = {
    "identificacion_texto": {
        "titulo": "Buscamos en el texto", "consigna": "Marca la letra m en el texto.",
        "contenido": {"texto": "Mi mamá me mima.", "objetivos": ["m"]},
        "configuracion": {"unidad": "letra", "accion": "marcar"}, "respuestas": {},
    },
}


def validar(tipo, contenido, configuracion, salida):
    salida["texto"] = texto(contenido.get("texto"), "Texto")
    unidad = configuracion.get("unidad", "letra")
    if not isinstance(unidad, str) or unidad not in ("letra", "silaba", "palabra"):
        raise ValueError("Selecciona letra, sílaba o palabra.")
    limite = {"letra": 1, "silaba": 10, "palabra": 50}[unidad]
    objetivos = list(dict.fromkeys(letras(v, "Objetivo", limite).casefold() for v in lista(contenido.get("objetivos"), "Objetivos")))
    fuente = salida["texto"].casefold()
    exigir(all(re.search(r"(?<!\w)" + re.escape(v) + r"(?!\w)", fuente) if unidad == "palabra" else v in fuente for v in objetivos),
           "Cada objetivo debe aparecer en el texto.")
    salida["objetivos"] = objetivos
    accion = configuracion.get("accion", "marcar")
    if not isinstance(accion, str) or accion not in ACCIONES:
        raise ValueError("Elige si deben marcar, encerrar, subrayar o colorear.")
    return {"unidad": unidad, "accion": accion}
