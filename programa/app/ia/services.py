"""Propuestas de contenido generadas con el modelo de lenguaje."""

import random
import time

from app.actividades.repository import buscar_actividad
from app.actividades.services import texto_requerido
from app.actividades.tipos import lista, preparar, texto
from app.actividades.tipos.comunes import texto_opcional
from app.ia.sugerencias import SUGERENCIAS, cantidad_solicitada, mensajes_por_tema, sugerir_contenido
from app.ia.client import ErrorIA, consultar_groq


DIFICULTADES = {
    "inicial": (
        "Nivel inicial: palabras de dos sílabas directas (consonante + vocal), "
        "oraciones de 3 a 5 palabras."
    ),
    "intermedio": (
        "Nivel intermedio: palabras de dos o tres sílabas, oraciones de "
        "hasta 8 palabras."
    ),
    "avanzado": (
        "Nivel avanzado: puede incluir sílabas trabadas (bra, pla, tre) e "
        "inversas (al, es, in), oraciones de hasta 10 palabras."
    ),
}

UNIDADES = {"letra", "silaba", "palabra"}

TEXTO = {"type": "string"}
LISTA_TEXTOS = {"type": "array", "items": TEXTO}

ESQUEMAS = {
    "lectura_breve": {"texto": TEXTO},
    "seleccion_multiple": {
        "texto": TEXTO,
        "preguntas": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "pregunta": TEXTO,
                    "opciones": LISTA_TEXTOS,
                    "respuesta_correcta": {"type": "integer"},
                },
                "required": ["pregunta", "opciones", "respuesta_correcta"],
            },
        },
    },
    "identificacion_texto": {"texto": TEXTO, "objetivos": LISTA_TEXTOS},
    "ordenar_silabas": {
        "ejercicios": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"respuesta": TEXTO, "silabas": LISTA_TEXTOS},
                "required": ["respuesta", "silabas"],
            },
        },
    },
    "palabra_imagen": {"palabras": LISTA_TEXTOS},
}

REGLAS = {
    "lectura_breve": (
        "Escribe en 'texto' una lectura breve de {cantidad} oraciones "
        "sencillas, una situación cotidiana con sentido completo. Separa las "
        "oraciones con saltos de línea."
    ),
    "seleccion_multiple": (
        "Escribe en 'texto' una lectura breve de 2 a 4 oraciones y crea "
        "exactamente {cantidad} preguntas de comprensión cuya respuesta esté "
        "en el texto. Cada pregunta tiene 3 opciones cortas y solo una es "
        "correcta; 'respuesta_correcta' es el índice (desde 0) de la opción "
        "correcta."
    ),
    "identificacion_texto": (
        "Escribe en 'texto' una lectura de {cantidad} oraciones sencillas. "
        "En 'objetivos' pon las {unidad_plural} que el estudiante debe "
        "encontrar; cada una debe aparecer escrita en el texto al menos una "
        "vez. {detalle_unidad}"
    ),
    "ordenar_silabas": (
        "Propón exactamente {cantidad} palabras diferentes. Para cada una, "
        "'respuesta' es la palabra y 'silabas' su división silábica correcta "
        "en orden, en minúsculas. Unidas, las sílabas deben formar "
        "exactamente la palabra. Ejemplo: respuesta='mesa', silabas=['me','sa']."
    ),
    "palabra_imagen": (
        "Propón exactamente {cantidad} sustantivos concretos y diferentes, "
        "fáciles de representar con un dibujo, en minúsculas y sin artículos."
    ),
}

DETALLE_UNIDAD = {
    "letra": "Cada objetivo es una sola letra.",
    "silaba": "Cada objetivo es una sílaba (por ejemplo: ma, pe).",
    "palabra": "Cada objetivo es una palabra completa del texto.",
}

PLURAL_UNIDAD = {"letra": "letras", "silaba": "sílabas", "palabra": "palabras"}


def leer_parametros(datos, tipo):
    tema = texto_requerido(datos, "tema", 300, revisar=True)
    enfoque = texto_opcional(datos.get("enfoque", ""), "Letras o sílabas", 100, sin_numeros=True)
    adicionales = texto_opcional(datos.get("indicaciones", ""), "Indicaciones adicionales", 500)

    dificultad = datos.get("dificultad", "inicial")
    if not isinstance(dificultad, str) or dificultad not in DIFICULTADES:
        raise ValueError("Selecciona una dificultad válida.")

    cantidad = datos.get("cantidad", 3)
    if type(cantidad) is not int or not 1 <= cantidad <= 8:
        raise ValueError("La cantidad debe estar entre 1 y 8.")

    unidad = datos.get("unidad", "letra")
    if not isinstance(unidad, str) or unidad not in UNIDADES:
        raise ValueError("Selecciona letra, sílaba o palabra.")

    return {
        "tema": tema,
        "enfoque": enfoque,
        "indicaciones": adicionales,
        "dificultad": dificultad,
        "cantidad": cantidad,
        "unidad": unidad,
    }


def construir_mensajes(tipo, parametros):
    propiedades = {"titulo": TEXTO, "consigna": TEXTO, **ESQUEMAS[tipo]}
    esquema = {
        "type": "object",
        "properties": propiedades,
        "required": list(propiedades),
    }

    regla = REGLAS[tipo].format(
        cantidad=parametros["cantidad"],
        unidad_plural=PLURAL_UNIDAD[parametros["unidad"]],
        detalle_unidad=DETALLE_UNIDAD[parametros["unidad"]],
    )

    sistema = (
        "Eres un asistente para docentes de primer grado de primaria de "
        "Bolivia que preparan material de lectoescritura. Escribe en español "
        "con vocabulario cotidiano y situaciones cercanas a niños de 6 años "
        "de El Alto y La Paz. 'titulo' es un título corto y 'consigna' una "
        "instrucción breve dirigida al estudiante. No incluyas nombres ni "
        "datos de estudiantes reales. El docente revisará tu propuesta antes "
        "de usarla. Devuelve solo el objeto JSON solicitado.\n"
        + regla
    )

    solicitud = [
        f"Tema o contexto: {parametros['tema']}",
        DIFICULTADES[parametros["dificultad"]],
    ]
    if parametros["enfoque"]:
        solicitud.append(
            f"Letras o sílabas a trabajar: {parametros['enfoque']}. "
            "Úsalas con frecuencia en el contenido."
        )
    if parametros["indicaciones"]:
        solicitud.append(f"Indicaciones del docente: {parametros['indicaciones']}")

    mensajes = [
        {"role": "system", "content": sistema},
        {"role": "user", "content": "\n".join(solicitud)},
    ]
    return mensajes, esquema


def generar_propuesta(material_id, actividad_id, usuario_id, datos):
    actividad = buscar_actividad(material_id, actividad_id, usuario_id)
    tipo = actividad["tipo"]

    if tipo in SUGERENCIAS:
        tema = texto_requerido(datos, "tema", 300, revisar=True)
        cantidad = cantidad_solicitada(tipo, datos)
        dificultad = datos.get("dificultad", "inicial")
        if not isinstance(dificultad, str) or dificultad not in DIFICULTADES:
            raise ValueError("Selecciona una dificultad válida.")
        if tipo == "operaciones":
            niveles = {"inicial": "Sumas hasta 10.", "intermedio": "Sumas y restas hasta 20.",
                       "avanzado": "Incluye multiplicaciones sencillas o divisiones exactas."}
        elif tipo == "conteo_numeros":
            niveles = {"inicial": "Usa números del 1 al 5.", "intermedio": "Usa números del 1 al 10.",
                       "avanzado": "Usa números del 1 al 20, incluyendo números de dos cifras."}
        else:
            niveles = DIFICULTADES
        mensajes, esquema = mensajes_por_tema(tipo, tema, cantidad, niveles[dificultad])
    elif tipo in ESQUEMAS:
        parametros = leer_parametros(datos, tipo)
        mensajes, esquema = construir_mensajes(tipo, parametros)
    else:
        raise ValueError("La generación no está disponible para este tipo.")

    inicio = time.perf_counter()
    respuesta = consultar_groq(mensajes, esquema)
    duracion_ms = round((time.perf_counter() - inicio) * 1000)

    try:
        if tipo in SUGERENCIAS:
            propuesta = sugerir_contenido(tipo, respuesta, actividad, cantidad)
        else:
            propuesta = validar_propuesta(tipo, respuesta, parametros)
    except ValueError as error:
        raise ErrorIA(
            "La propuesta no pasó la comprobación de estructura: "
            f"{error} Puedes generar nuevamente o ajustar los parámetros."
        ) from error

    propuesta["duracion_ms"] = duracion_ms
    return propuesta


def validar_propuesta(tipo, respuesta, parametros):
    """Comprueba la propuesta con las mismas reglas del guardado manual."""
    titulo = texto(respuesta.get("titulo"), "Título", 150)
    consigna = texto(respuesta.get("consigna"), "Consigna", 500)
    configuracion = {}

    if tipo == "lectura_breve":
        contenido = {"texto": respuesta.get("texto")}

    elif tipo == "seleccion_multiple":
        preguntas = []
        for pregunta in lista(respuesta.get("preguntas"), "Preguntas", 1, 8):
            if not isinstance(pregunta, dict):
                raise ValueError("Una pregunta no tiene la forma esperada.")
            opciones = pregunta.get("opciones")
            correcta = pregunta.get("respuesta_correcta")
            if (
                not isinstance(opciones, list)
                or type(correcta) is not int
                or not 0 <= correcta < len(opciones)
            ):
                raise ValueError("Una pregunta no indica una respuesta correcta válida.")
            # Evita que la respuesta correcta quede siempre en la misma posición.
            orden = list(range(len(opciones)))
            random.shuffle(orden)
            preguntas.append({
                "pregunta": pregunta.get("pregunta"),
                "opciones": [opciones[i] for i in orden],
                "respuesta_correcta": orden.index(correcta),
            })
        contenido = {"texto": respuesta.get("texto"), "preguntas": preguntas}

    elif tipo == "identificacion_texto":
        objetivos = respuesta.get("objetivos")
        if isinstance(objetivos, list):
            objetivos = [v.strip() if isinstance(v, str) else v for v in objetivos]
        contenido = {"texto": respuesta.get("texto"), "objetivos": objetivos}
        configuracion = {"unidad": parametros["unidad"]}

    elif tipo == "ordenar_silabas":
        ejercicios = []
        for ejercicio in lista(respuesta.get("ejercicios"), "Ejercicios", 1, 8):
            if not isinstance(ejercicio, dict) or not isinstance(ejercicio.get("silabas"), list):
                raise ValueError("Un ejercicio no tiene la forma esperada.")
            silabas = [
                s.strip().casefold() if isinstance(s, str) else s
                for s in ejercicio["silabas"]
            ]
            respuesta_palabra = ejercicio.get("respuesta")
            if isinstance(respuesta_palabra, str):
                respuesta_palabra = respuesta_palabra.strip().casefold()
            ejercicios.append({"silabas": silabas, "respuesta": respuesta_palabra})
        contenido = {"ejercicios": ejercicios}

    elif tipo == "palabra_imagen":
        palabras = [
            texto(p, "Palabra", 100).casefold()
            for p in lista(respuesta.get("palabras"), "Palabras", 1, 8)
        ]
        if len(set(palabras)) != len(palabras):
            raise ValueError("El modelo repitió palabras.")
        # El modelo no genera imágenes: el docente las agrega antes de guardar.
        pares = [{"palabra": p, "imagen": ""} for p in palabras]
        orden = list(range(len(pares)))
        mezclar(orden)
        return {
            "tipo": tipo,
            "titulo": titulo,
            "consigna": consigna,
            "contenido": {"pares": pares},
            "configuracion": {"orden_imagenes": orden},
        }

    configuracion, contenido, _ = preparar(
        tipo, {"contenido": contenido, "configuracion": configuracion}
    )

    if tipo == "ordenar_silabas":
        # Las sílabas se validaron en orden; se presentan desordenadas.
        for ejercicio in contenido["ejercicios"]:
            mezclar(ejercicio["silabas"])

    return {
        "tipo": tipo,
        "titulo": titulo,
        "consigna": consigna,
        "contenido": contenido,
        "configuracion": configuracion,
    }


def mezclar(valores):
    anterior = list(valores)
    random.shuffle(valores)
    if len(valores) > 1 and valores == anterior:
        valores.append(valores.pop(0))
