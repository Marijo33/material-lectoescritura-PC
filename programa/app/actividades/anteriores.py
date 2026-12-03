"""Validación de los tipos de actividad del primer prototipo."""

import re

from app.actividades.tipos.comunes import apoyo_item
from app.textos import revisar_texto


def texto_requerido(datos, campo, maximo, *, revisar=False):
    valor = datos.get(campo)

    if not isinstance(valor, str):
        raise ValueError(f"El campo {campo} debe ser texto.")

    valor = valor.strip()

    if not valor or len(valor) > maximo:
        raise ValueError(
            f"El campo {campo} debe tener entre 1 y {maximo} caracteres."
        )

    if revisar:
        return revisar_texto(valor, campo, maximo, exigir_letras=True, maximo_palabra=32)
    return valor


def extraer_marcas(texto):
    """Quita los corchetes y calcula posiciones por caracteres Unicode."""
    patron = r"\[([^\[\]]+)\]"
    resto = re.sub(patron, "", texto)

    if "[" in resto or "]" in resto:
        raise ValueError(
            "Revisa los corchetes: cada apertura debe tener "
            "un cierre y contenido."
        )

    partes = []
    marcas = []
    cursor = 0
    posicion = 0

    for coincidencia in re.finditer(patron, texto):
        previo = texto[cursor:coincidencia.start()]
        fragmento = coincidencia.group(1)

        partes.extend([previo, fragmento])
        posicion += len(previo)

        marcas.append({
            "inicio": posicion,
            "fin": posicion + len(fragmento),
        })

        posicion += len(fragmento)
        cursor = coincidencia.end()

    partes.append(texto[cursor:])

    return "".join(partes), marcas


def validar_banco(silabas):
    if not isinstance(silabas, list) or any(not isinstance(s, str) for s in silabas):
        raise ValueError("Revisa las sílabas de apoyo.")
    silabas = list(dict.fromkeys(s.strip().casefold() for s in silabas if s.strip()))
    if len(", ".join(silabas)) > 200:
        raise ValueError("Las sílabas de apoyo admiten hasta 200 caracteres en total.")
    if len(silabas) > 30 or any(not silaba.isalpha() or len(silaba) > 10 for silaba in silabas):
        raise ValueError("Utiliza hasta 30 sílabas de hasta 10 letras, sin números.")
    for silaba in silabas:
        revisar_texto(silaba, "sílaba de apoyo", 10)
    return silabas


def palabra_completar(palabra, numero, borrador=False):
    if borrador and (palabra is None or isinstance(palabra, str) and not palabra.strip()):
        return ""
    if not isinstance(palabra, str) or not palabra.strip().isalpha() or len(palabra.strip()) > 50:
        raise ValueError(f"Palabra {numero}: escribe una palabra de hasta 50 letras, sin espacios ni números.")
    return revisar_texto(palabra.strip(), f"palabra {numero}", 50, maximo_palabra=50)


def preparar_completar(datos):
    if isinstance(datos.get("contenido"), dict):
        contenido = datos["contenido"]
        ejercicios = contenido.get("ejercicios")
        if not isinstance(ejercicios, list) or not 1 <= len(ejercicios) <= 30:
            raise ValueError("Agrega entre 1 y 30 palabras.")
        salida = []
        for numero, ejercicio in enumerate(ejercicios, 1):
            if not isinstance(ejercicio, dict):
                raise ValueError(f"Revisa la palabra {numero}.")
            palabra = palabra_completar(ejercicio.get("palabra"), numero)
            inicio, fin = ejercicio.get("inicio"), ejercicio.get("fin")
            if type(inicio) is not int or type(fin) is not int or not 0 <= inicio < fin <= len(palabra):
                raise ValueError(f"Palabra {numero}: elige la parte que debe faltar.")
            if fin - inicio == len(palabra):
                raise ValueError(f"Palabra {numero}: deja al menos una letra visible.")
            salida.append({"id": f"e{numero}", "palabra": palabra, "inicio": inicio, "fin": fin,
                           **apoyo_item(ejercicio, f"pista de la palabra {numero}")})
        configuracion = datos.get("configuracion", {})
        if not isinstance(configuracion, dict):
            raise ValueError("Revisa las sílabas de apoyo.")
        silabas = validar_banco(configuracion.get("silabas_objetivo", []))
        return {"silabas_objetivo": silabas}, {"ejercicios": salida}, {}
    texto = texto_requerido(datos, "texto_ejercicios", 5000)

    lineas = [
        linea.strip()
        for linea in texto.splitlines()
        if linea.strip()
    ]

    if not 1 <= len(lineas) <= 30:
        raise ValueError("Escribe entre 1 y 30 palabras.")

    ejercicios = []

    for numero, linea in enumerate(lineas, start=1):
        palabra, marcas = extraer_marcas(linea)

        if len(marcas) != 1:
            raise ValueError(
                f"Palabra {numero}: marca exactamente un fragmento."
            )

        palabra = palabra_completar(palabra, numero)

        marca = marcas[0]

        if marca["fin"] - marca["inicio"] == len(palabra):
            raise ValueError(
                f"Palabra {numero}: deja al menos una letra visible."
            )

        ejercicios.append({
            "id": f"e{numero}",
            "palabra": palabra,
            "inicio": marca["inicio"],
            "fin": marca["fin"],
        })

    # La palabra completa y sus posiciones ya contienen la solución.
    silabas_texto = datos.get("silabas", "")
    if not isinstance(silabas_texto, str) or len(silabas_texto) > 200:
        raise ValueError("Escribe las sílabas separadas por comas, hasta 200 caracteres.")
    silabas = validar_banco(silabas_texto.split(","))
    return {"silabas_objetivo": silabas}, {"ejercicios": ejercicios}, {}


def completar_borrador(datos):
    """Guarda lo que se pueda de un "completar palabras" a medias; lo que falta queda vacío."""
    contenido = datos.get("contenido")
    ejercicios = contenido.get("ejercicios") if isinstance(contenido, dict) else None
    if not isinstance(ejercicios, list) or len(ejercicios) > 30:
        raise ValueError("Agrega entre 1 y 30 palabras.")
    salida = []
    for numero, ejercicio in enumerate(ejercicios, 1):
        if not isinstance(ejercicio, dict):
            raise ValueError(f"Revisa la palabra {numero}.")
        palabra = palabra_completar(ejercicio.get("palabra"), numero, borrador=True)
        inicio, fin = ejercicio.get("inicio"), ejercicio.get("fin")
        # Sin una parte válida que falte, se marca con -1 como hace el editor.
        if not (type(inicio) is int and type(fin) is int and 0 <= inicio < fin <= len(palabra) and fin - inicio < len(palabra)):
            inicio = fin = -1
        salida.append({"id": f"e{numero}", "palabra": palabra, "inicio": inicio, "fin": fin,
                       **apoyo_item(ejercicio, f"pista de la palabra {numero}")})
    configuracion = datos.get("configuracion", {})
    if not isinstance(configuracion, dict):
        raise ValueError("Revisa las sílabas de apoyo.")
    silabas = validar_banco(configuracion.get("silabas_objetivo", []))
    return {"silabas_objetivo": silabas}, {"ejercicios": salida}, {}


def preparar_lectura(datos):
    if isinstance(datos.get("contenido"), dict):
        contenido = datos["contenido"]
        texto = contenido.get("texto")
        if not isinstance(texto, str) or not texto.strip() or len(texto) > 5000:
            raise ValueError("Escribe el texto de la lectura, hasta 5000 caracteres.")
        configuracion, respuestas = datos.get("configuracion", {}), datos.get("respuestas", {})
        if not isinstance(configuracion, dict) or not isinstance(respuestas, dict):
            raise ValueError("Revisa las respuestas de la lectura.")
        silabas = configuracion.get("silabas_objetivo", [])
        marcas = respuestas.get("marcas", [])
        if not isinstance(silabas, list) or any(not isinstance(s, str) for s in silabas):
            raise ValueError("Agrega las sílabas que deben buscarse.")
        if not isinstance(marcas, list) or not 1 <= len(marcas) <= 5000:
            raise ValueError("Selecciona al menos una respuesta en la lectura.")
        partes, cursor = [], 0
        for marca in marcas:
            if not isinstance(marca, dict):
                raise ValueError("Revisa las respuestas seleccionadas.")
            inicio, fin = marca.get("inicio"), marca.get("fin")
            if type(inicio) is not int or type(fin) is not int or not cursor <= inicio < fin <= len(texto):
                raise ValueError("Revisa las respuestas seleccionadas en la lectura.")
            partes.extend([texto[cursor:inicio], "[" + texto[inicio:fin] + "]"])
            cursor = fin
        partes.append(texto[cursor:])
        datos = {"texto_marcado": "".join(partes), "silabas": ", ".join(silabas), "accion": configuracion.get("accion")}
    texto_marcado = texto_requerido(datos, "texto_marcado", 5000)
    silabas_texto = texto_requerido(datos, "silabas", 200)
    accion = texto_requerido(datos, "accion", 20)

    if accion not in ("subrayar", "encerrar", "pintar"):
        raise ValueError("Selecciona una acción válida.")

    silabas = validar_banco(silabas_texto.split(","))
    if not silabas:
        raise ValueError("Escribe entre 1 y 30 sílabas separadas por comas.")

    texto, marcas = extraer_marcas(texto_marcado)
    revisar_texto(texto, "lectura", 5000, exigir_letras=True, maximo_palabra=32)

    if not marcas:
        raise ValueError(
            "Marca al menos una respuesta con corchetes, "
            "por ejemplo: [me]sa."
        )

    for marca in marcas:
        fragmento = texto[marca["inicio"]:marca["fin"]]

        if fragmento.casefold() not in silabas:
            raise ValueError(
                f"El fragmento «{fragmento}» no está "
                "entre las sílabas objetivo."
            )

    return (
        {
            "accion": accion,
            "silabas_objetivo": silabas,
        },
        {"texto": texto},
        {"marcas": marcas},
    )
