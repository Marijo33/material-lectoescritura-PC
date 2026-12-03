"""Familia de comprensión: selección múltiple, verdadero o falso y respuesta corta."""

from app.actividades.tipos.comunes import exigir, lectura_opcional, lista, texto, texto_opcional

PLANTILLAS = {
    "seleccion_multiple": {
        "titulo": "Comprendemos la lectura", "consigna": "Marca la respuesta correcta.",
        "contenido": {"texto": "Mamá prepara una ensalada.", "preguntas": [
            {"pregunta": "¿Qué prepara mamá?", "opciones": ["Una ensalada", "Un juguete", "Una mesa"], "respuesta_correcta": 0}
        ]}, "configuracion": {}, "respuestas": {},
    },
    "verdadero_falso": {
        "titulo": "¿Verdadero o falso?", "consigna": "Lee y marca V si es verdadero o F si es falso.",
        "contenido": {"texto": "Mamá prepara una ensalada.", "afirmaciones": [
            {"texto": "Mamá prepara una ensalada.", "verdadero": True},
            {"texto": "Mamá prepara un pastel.", "verdadero": False},
        ]}, "configuracion": {}, "respuestas": {},
    },
    "respuesta_corta": {
        "titulo": "Respondemos", "consigna": "Lee y responde las preguntas.",
        "contenido": {"texto": "Mimi mira una mariposa.", "preguntas": [
            {"pregunta": "¿Qué mira Mimi?", "respuesta": "una mariposa"},
        ]}, "configuracion": {"lineas": 1}, "respuestas": {},
    },
}


def validar(tipo, contenido, configuracion, salida):
    salida["texto"] = lectura_opcional(contenido)
    if tipo == "seleccion_multiple":
        salida["preguntas"] = []
        for pregunta in lista(contenido.get("preguntas"), "Preguntas"):
            if not isinstance(pregunta, dict):
                raise ValueError("Revisa el contenido de cada pregunta.")
            respuestas = [texto(v, "Opción", 300, exigir_letras=False) for v in lista(pregunta.get("opciones"), "Opciones", 2, 6)]
            correcta = pregunta.get("respuesta_correcta")
            valida = type(correcta) is int and 0 <= correcta < len(respuestas)
            exigir(valida, "Selecciona una respuesta correcta existente.")
            correcta = correcta if valida else None
            salida["preguntas"].append({"pregunta": texto(pregunta.get("pregunta"), "Pregunta", 500), "opciones": respuestas, "respuesta_correcta": correcta})
        return {}
    if tipo == "verdadero_falso":
        salida["afirmaciones"] = []
        for afirmacion in lista(contenido.get("afirmaciones"), "Afirmaciones"):
            if not isinstance(afirmacion, dict) or type(afirmacion.get("verdadero")) is not bool:
                raise ValueError("Indica si cada afirmación es verdadera o falsa.")
            salida["afirmaciones"].append({"texto": texto(afirmacion.get("texto"), "Afirmación", 300),
                                           "verdadero": afirmacion["verdadero"]})
        return {}
    salida["preguntas"] = []
    for pregunta in lista(contenido.get("preguntas"), "Preguntas"):
        if not isinstance(pregunta, dict):
            raise ValueError("Revisa el contenido de cada pregunta.")
        respuesta = texto_opcional(pregunta.get("respuesta", ""), "Respuesta esperada", 200, exigir_letras=False)
        salida["preguntas"].append({"pregunta": texto(pregunta.get("pregunta"), "Pregunta", 500),
                                    "respuesta": respuesta})
    lineas = configuracion.get("lineas", 1)
    if type(lineas) is not int or not 1 <= lineas <= 4:
        raise ValueError("Elige entre 1 y 4 líneas para responder.")
    return {"lineas": lineas}
