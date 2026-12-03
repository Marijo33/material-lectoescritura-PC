"""Escritura: caligrafía para repasar y escribir."""

from app.actividades.tipos.comunes import texto

PLANTILLAS = {
    "caligrafia": {
        "titulo": "Practicamos la letra", "consigna": "Repasa las letras y luego escríbelas solo.",
        "contenido": {"modelo": "mamá"}, "configuracion": {"repasar": 2, "libres": 2}, "respuestas": {},
    },
}


def validar(tipo, contenido, configuracion, salida):
    salida["modelo"] = texto(contenido.get("modelo"), "Letra, palabra u oración", 40, sin_numeros=True,
                            permitir_repeticiones=True)
    repasar, libres = configuracion.get("repasar", 2), configuracion.get("libres", 2)
    if type(repasar) is not int or type(libres) is not int or not 0 <= repasar <= 6 or not 0 <= libres <= 6 or repasar + libres == 0:
        raise ValueError("Elige entre 1 y 12 renglones para practicar.")
    return {"repasar": repasar, "libres": libres}
