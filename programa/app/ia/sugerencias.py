"""Sugerencias por tema para completar una actividad del catálogo."""
import random
import re

from app.actividades.anteriores import preparar_completar
from app.actividades.tipos import lista, preparar, texto
from app.actividades.tipos.comunes import BIBLIOTECA


CADENA = {"type": "string"}
ENTERO = {"type": "integer"}
DIBUJOS = dict(BIBLIOTECA)


def arreglo(elemento, minimo, maximo):
    return {"type": "array", "items": elemento, "minItems": minimo, "maxItems": maximo}


def fichas(**campos):
    return arreglo({"type": "object", "properties": campos, "required": list(campos)}, 1, 5)


# El motor se encarga de los cálculos y cuadrículas. El modelo propone contenido.
SUGERENCIAS = {
    "verdadero_falso": (
        {"texto": CADENA, "afirmaciones": fichas(texto=CADENA, verdadero={"type": "boolean"})},
        "Escribe una lectura breve y afirmaciones comprobables con ella. Indica si cada una es verdadera.",
    ),
    "respuesta_corta": (
        {"texto": CADENA, "preguntas": fichas(pregunta=CADENA, respuesta=CADENA)},
        "Escribe una lectura breve y preguntas que se respondan con ella. Incluye una respuesta orientativa por pregunta.",
    ),
    "ordenar_palabras": (
        {"oraciones": arreglo(CADENA, 1, 5)},
        "Propón oraciones sencillas de 3 a 7 palabras en orden correcto.",
    ),
    "completar_palabras": (
        {"palabras": arreglo(CADENA, 1, 5)},
        "Propón palabras del tema. Marca exactamente una letra o sílaba interior con corchetes, por ejemplo ca[mi]sa.",
    ),
    "caligrafia": (
        {"modelo": {"type": "string", "maxLength": 40}},
        "Propón una palabra o una frase breve del tema para repasar a mano, de hasta 40 caracteres.",
    ),
    "sopa_letras": (
        {"palabras": arreglo(CADENA, 1, 8)},
        "Propón palabras diferentes del tema, de 2 a 12 letras, sin espacios.",
    ),
    "crucigrama": (
        {"palabras": arreglo({"type": "string", "enum": list(DIBUJOS)}, 0, 5)},
        "Elige de dos a cinco palabras relacionadas con el tema entre los dibujos disponibles: "
        + ", ".join(DIBUJOS) + ". Deben ser distintas y compartir letras para cruzarse. "
        "Si no hay dos dibujos pertinentes, devuelve una lista vacía.",
    ),
    "operaciones": (
        {"ejercicios": fichas(a=ENTERO, operador={"type": "string", "enum": ["+", "-", "x", "÷"]}, b=ENTERO)},
        "Propón operaciones para primero de primaria según el tema. Usa enteros pequeños, restas no negativas y divisiones exactas.",
    ),
    "conteo_numeros": (
        {"numeros": arreglo(ENTERO, 1, 5)},
        "Propón cantidades distintas entre 1 y 20 para practicar con el tema.",
    ),
}


# Campo de la respuesta, etiqueta del formulario, mínimo, máximo y valor inicial.
CANTIDADES = {
    "verdadero_falso": ("afirmaciones", "Número de afirmaciones", 1, 5, 3),
    "respuesta_corta": ("preguntas", "Número de preguntas", 1, 5, 3),
    "ordenar_palabras": ("oraciones", "Número de oraciones", 1, 5, 3),
    "completar_palabras": ("palabras", "Número de palabras", 1, 5, 5),
    "sopa_letras": ("palabras", "Número de palabras", 1, 8, 5),
    "crucigrama": ("palabras", "Número de palabras", 2, 5, 3),
    "operaciones": ("ejercicios", "Número de operaciones", 1, 5, 3),
    "conteo_numeros": ("numeros", "Número de ejercicios", 1, 5, 3),
}


def cantidad_solicitada(tipo, datos):
    if "cantidad" not in datos:
        return None
    if tipo not in CANTIDADES:
        raise ValueError("La caligrafía utiliza un solo modelo de escritura.")
    _, _, minimo, maximo, _ = CANTIDADES[tipo]
    valor = datos["cantidad"]
    if type(valor) is not int or not minimo <= valor <= maximo:
        raise ValueError(f"La cantidad debe estar entre {minimo} y {maximo}.")
    return valor


def mensajes_por_tema(tipo, tema, cantidad, nivel):
    campos, regla = SUGERENCIAS[tipo]
    if tipo in CANTIDADES:
        campo, etiqueta, _, _, defecto = CANTIDADES[tipo]
        objetivo = defecto if cantidad is None else cantidad
        regla += f" {etiqueta}: {objetivo}."
        if cantidad is not None:
            exacto = {**campos[campo], "minItems": cantidad, "maxItems": cantidad}
            if tipo == "crucigrama":
                regla += " Si faltan dibujos pertinentes para la cantidad pedida, devuelve una lista vacía."
                vacio = {**exacto, "minItems": 0, "maxItems": 0}
                exacto = {"anyOf": [exacto, vacio]}
            campos = {**campos, campo: exacto}
    mensajes = [
        {"role": "system", "content": "Ayudas a docentes de primero de primaria de Bolivia. "
         "Escribe en español con vocabulario cotidiano, sin datos de estudiantes reales. "
         "Devuelve solo el JSON solicitado. " + regla + " " + nivel},
        {"role": "user", "content": f"Tema o contexto: {tema}"},
    ]
    return mensajes, {"type": "object", "properties": campos, "required": list(campos)}


def sugerir_contenido(tipo, respuesta, actividad, cantidad=None):
    campos, _ = SUGERENCIAS[tipo]
    contenido = {campo: respuesta.get(campo) for campo in campos}
    if tipo == "crucigrama" and contenido["palabras"] == []:
        raise ValueError("No hay suficientes dibujos relacionados. Reduce la cantidad o prueba un tema más amplio.")
    if cantidad is not None:
        campo, etiqueta, *_ = CANTIDADES[tipo]
        elementos = contenido[campo]
        if not isinstance(elementos, list) or len(elementos) != cantidad:
            raise ValueError(f"{etiqueta}: se solicitaron {cantidad}. Genera otra propuesta.")
    configuracion = actividad["configuracion"]
    if tipo in ("sopa_letras", "crucigrama"):
        minimo, maximo = (cantidad or 5, cantidad or 5) if tipo == "sopa_letras" else (2, 5)
        palabras = [texto(p, "Palabra", 12).lower() for p in lista(contenido["palabras"], "Palabras", minimo, maximo)]
        # El editor utiliza casillas sin tilde y conserva la Ñ.
        casillas = [p.upper().translate(str.maketrans("ÁÉÍÓÚÜ", "AEIOUU")) for p in palabras]
        if len(set(casillas)) != len(casillas) or any(not re.fullmatch("[A-ZÑ]{2,12}", p) for p in casillas):
            raise ValueError("Se necesitan palabras distintas de 2 a 12 letras.")
        contenido = {"palabras": casillas}
        if tipo == "crucigrama":
            if any(p not in DIBUJOS for p in palabras):
                raise ValueError("Falta un dibujo de la biblioteca para una de las palabras.")
            contenido["palabras"] = [{"palabra": casilla, "imagen": DIBUJOS[p]} for p, casilla in zip(palabras, casillas)]
        # La cuadrícula se arma con el generador del editor antes de mostrar la propuesta.
    elif tipo == "completar_palabras":
        palabras = [texto(p, "Palabra con fragmento", 52) for p in lista(contenido["palabras"], "Palabras", 1, 5)]
        _, contenido, _ = preparar_completar({"texto_ejercicios": "\n".join(palabras)})
    else:
        if tipo == "ordenar_palabras":
            ejercicios = []
            for frase in lista(contenido["oraciones"], "Oraciones", 1, 5):
                oracion = texto(frase, "Oración", 300)
                palabras = oracion.split()
                mezcladas = random.sample(palabras, len(palabras))
                if mezcladas == palabras:
                    mezcladas = palabras[1:] + palabras[:1]
                ejercicios.append({"respuesta": oracion, "palabras": mezcladas})
            contenido = {"ejercicios": ejercicios}
        elif tipo == "conteo_numeros":
            numeros = lista(contenido["numeros"], "Cantidades", 1, 5)
            if any(type(n) is not int or not 1 <= n <= 20 for n in numeros):
                raise ValueError("Se necesitan cantidades entre 1 y 20.")
            contenido = {"ejercicios": [{"numero": n} for n in numeros]}
        elif tipo in ("verdadero_falso", "respuesta_corta"):
            texto(contenido["texto"], "Lectura")
            if tipo == "respuesta_corta":
                for item in lista(contenido["preguntas"], "Preguntas", 1, 5):
                    if not isinstance(item, dict):
                        raise ValueError("Revisa la pregunta propuesta.")
                    texto(item.get("respuesta"), "Respuesta orientativa", 200, exigir_letras=False)
        elif tipo == "operaciones":
            for item in lista(contenido["ejercicios"], "Operaciones", 1, 5):
                if not isinstance(item, dict) or not isinstance(item.get("operador"), str):
                    raise ValueError("Revisa el operador propuesto.")
        _, contenido, _ = preparar(tipo, {"contenido": contenido, "configuracion": configuracion})
    return {"tipo": tipo, "titulo": actividad["titulo"], "consigna": actividad["consigna"],
            "contenido": contenido, "configuracion": configuracion}
