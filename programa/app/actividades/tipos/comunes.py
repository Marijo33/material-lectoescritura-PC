"""Validaciones que comparten todos los tipos de actividad."""

from contextvars import ContextVar
from urllib.parse import urlsplit

from app.docente import DOCENTE_LOCAL_ID
from app.actividades.almacen_imagenes import NOMBRE_IMAGEN, existe_imagen
from app.textos import revisar_texto

# Al guardar una actividad incompleta se aceptan campos vacíos y se omiten las reglas entre campos.
incompleta = ContextVar("incompleta", default=False)


def texto(valor, nombre, limite=5000, *, exigir_letras=True, sin_numeros=False, permitir_repeticiones=False):
    if incompleta.get() and (valor is None or isinstance(valor, str) and not valor.strip()):
        return ""
    if not isinstance(valor, str) or not valor.strip() or len(valor) > limite:
        raise ValueError(f"{nombre}: escribe entre 1 y {limite} caracteres.")
    return revisar_texto(valor.strip(), nombre, limite, exigir_letras=exigir_letras, sin_numeros=sin_numeros,
                         maximo_palabra=32, permitir_repeticiones=permitir_repeticiones)


def letras(valor, nombre, limite):
    valor = texto(valor, nombre, limite, sin_numeros=True)
    if valor and not valor.isalpha():
        raise ValueError(f"{nombre}: usa solo letras.")
    return valor


def texto_opcional(valor, nombre, limite=5000, **opciones):
    if isinstance(valor, str) and not valor.strip():
        return ""
    return texto(valor, nombre, limite, **opciones)


def lista(valor, nombre, minimo=1, maximo=30):
    if incompleta.get():
        if valor is None:
            return []
        minimo = 0
    if not isinstance(valor, list) or not minimo <= len(valor) <= maximo:
        raise ValueError(f"{nombre}: agrega entre {minimo} y {maximo} elementos.")
    return valor


def exigir(condicion, mensaje):
    if not condicion and not incompleta.get():
        raise ValueError(mensaje)


def numero(valor, minimo, maximo, mensaje):
    """Valida un entero. En un borrador, deja vacíos los números ausentes o fuera de rango."""
    if type(valor) is int and minimo <= valor <= maximo:
        return valor
    if incompleta.get() and (type(valor) is int or valor in (None, "")):
        return None
    raise ValueError(mensaje)


def lectura_opcional(contenido):
    return texto_opcional(contenido.get("texto", ""), "Lectura")


TAMANOS_IMAGEN = ("pequena", "mediana", "grande")

# Dibujos que vienen con el sistema y cualquier docente puede usar.
BIBLIOTECA = (
    ("mesa", "/static/img/mesa.svg"), ("casa", "/static/img/casa.svg"),
    ("manzana", "/static/img/figuras/manzana.svg"), ("pelota", "/static/img/figuras/pelota.svg"),
    ("flor", "/static/img/figuras/flor.svg"), ("estrella", "/static/img/figuras/estrella.svg"),
    *((nombre, f"/static/img/biblioteca/{archivo}.svg") for nombre, archivo in (
        ("sol", "sol"), ("luna", "luna"), ("nube", "nube"), ("árbol", "arbol"), ("gato", "gato"),
        ("pato", "pato"), ("pez", "pez"), ("taza", "taza"), ("uvas", "uvas"), ("cama", "cama"),
    )),
)
URLS_BIBLIOTECA = {url for _, url in BIBLIOTECA}


def tamano_imagen(valor):
    """Tamaño elegido para una imagen; None si no se indicó (se usa el mediano)."""
    if valor is None:
        return None
    if valor not in TAMANOS_IMAGEN:
        raise ValueError("Elige un tamaño de imagen: pequeña, mediana o grande.")
    return valor


def validar_imagen(valor):
    if valor is None or valor == "":
        return ""
    if not isinstance(valor, str) or not valor.strip() or len(valor) > 2048:
        raise ValueError("Imagen: usa una dirección de hasta 2048 caracteres.")
    referencia = valor.strip()
    if referencia in URLS_BIBLIOTECA:
        return referencia
    nombre = referencia.removeprefix(f"/imagenes/{DOCENTE_LOCAL_ID}/")
    if nombre != referencia and NOMBRE_IMAGEN.fullmatch(nombre):
        if existe_imagen(DOCENTE_LOCAL_ID, nombre):
            return referencia
        exigir(False, "La imagen subida ya no está disponible.")
        return ""

    # Conserva referencias antiguas. La interfaz y el PDF solo cargan imágenes locales.
    try:
        url = urlsplit(referencia)
        if url.scheme in ("http", "https") and url.hostname and not url.username and not url.password:
            if any(ord(c) < 32 or c.isspace() for c in referencia):
                raise ValueError()
            return referencia
    except ValueError:
        pass
    exigir(False, "Elige un dibujo incluido o sube una imagen del equipo.")
    return ""


def campos_imagen(item, *, tiene_predeterminada=False):
    imagen = validar_imagen(item.get("imagen"))
    if not imagen and not tiene_predeterminada:
        return {}
    salida = {}
    if imagen:
        salida["imagen"] = imagen
    tamano = tamano_imagen(item.get("imagen_tamano"))
    if tamano:
        salida["imagen_tamano"] = tamano
    colorear = item.get("imagen_colorear", False)
    if type(colorear) is not bool:
        raise ValueError("Elige un estilo de imagen válido.")
    if colorear:
        salida["imagen_colorear"] = True
    return salida


def ajuste_imagen(datos):
    """Escala y posición de un dibujo dentro de su ejercicio."""
    if datos is None:
        return {}
    limites = {"escala": (50, 200), "x": (0, 100), "y": (0, 160)}
    if not isinstance(datos, dict) or any(
        campo not in limites or type(valor) is not int or not limites[campo][0] <= valor <= limites[campo][1]
        for campo, valor in datos.items()
    ):
        raise ValueError("Vuelve a ajustar el tamaño o la posición de la imagen.")
    return datos


def imagen_principal(contenido, *, lateral=False):
    salida = campos_imagen(contenido)
    if not salida:
        return salida
    salida["imagen_alt"] = texto(contenido.get("imagen_alt") or "Ilustración de la actividad", "Descripción de imagen", 200)
    ancho, lugar = contenido.get("imagen_ancho"), contenido.get("imagen_x")
    if (ancho is not None or lugar is not None) and not lateral:
        if type(ancho) is not int or type(lugar) is not int or not 10 <= ancho <= 100 or not 0 <= lugar <= 100:
            raise ValueError("Vuelve a ubicar la imagen en la ficha.")
        salida["imagen_ancho"], salida["imagen_x"] = ancho, lugar
    if not lateral:
        arriba = contenido.get("imagen_y", 0)
        if type(arriba) is not int or not 0 <= arriba <= 240:
            raise ValueError("Vuelve a ubicar la imagen en la ficha.")
        if arriba:
            salida["imagen_y"] = arriba
    return salida


def validar_ubicacion_imagen(contenido, salida):
    posicion_imagen = contenido.get("imagen_posicion", "arriba")
    if posicion_imagen not in ("arriba", "izquierda", "derecha"):
        raise ValueError("Elige dónde colocar la imagen de la lectura.")
    if posicion_imagen != "arriba":
        salida["imagen_posicion"] = posicion_imagen
    escala_lateral = contenido.get("imagen_lado_escala")
    maximo = 120 if contenido.get("imagen_tamano") == "grande" else 150
    if escala_lateral is not None:
        if type(escala_lateral) is not int or not 50 <= escala_lateral <= maximo:
            raise ValueError("Vuelve a ajustar el tamaño de la imagen de la lectura.")
        if escala_lateral != 100:
            salida["imagen_lado_escala"] = escala_lateral
    desplazamiento_x = contenido.get("imagen_lado_x", 0)
    desplazamiento_y = contenido.get("imagen_lado_y", 0)
    if type(desplazamiento_x) is not int or not -300 <= desplazamiento_x <= 300:
        raise ValueError("Vuelve a ubicar la imagen de la lectura.")
    if type(desplazamiento_y) is not int or not 0 <= desplazamiento_y <= 300:
        raise ValueError("Vuelve a ubicar la imagen de la lectura.")
    if desplazamiento_x:
        salida["imagen_lado_x"] = desplazamiento_x
    if desplazamiento_y:
        salida["imagen_lado_y"] = desplazamiento_y


def apoyo_item(item, nombre):
    """Lee la ilustración y la pista escrita de un ejercicio individual."""
    salida = campos_imagen(item)
    if salida and (ajuste := ajuste_imagen(item.get("ajuste_imagen"))):
        salida["ajuste_imagen"] = ajuste
    pista = texto_opcional(item.get("pista", ""), nombre, 120)
    if pista:
        salida["pista"] = pista
    return salida
