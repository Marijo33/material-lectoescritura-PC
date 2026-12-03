"""Plantillas y validación de las actividades del editor; cada familia tiene su módulo."""

from app.actividades.catalog import TIPOS_RETIRADOS
from app.actividades.tipos import (
    asociacion, comprension, escritura, identificacion, juegos, lectura, matematica, ordenamiento,
)
from app.actividades.tipos.comunes import imagen_principal, incompleta, lista, texto, validar_ubicacion_imagen
from app.actividades.tipos.matematica import numero_a_letras, resultado_operacion

# Orden en que se listan los tipos.
ORDEN = (
    "lectura_breve", "seleccion_multiple", "identificacion_texto", "ordenar_silabas", "palabra_imagen",
    "verdadero_falso", "respuesta_corta", "ordenar_palabras", "sopa_letras", "caligrafia",
    "operaciones", "conteo_numeros", "crucigrama",
)

FAMILIAS = {
    tipo: modulo
    for modulo in (lectura, comprension, identificacion, ordenamiento, asociacion, juegos, escritura, matematica)
    for tipo in modulo.PLANTILLAS
}
PLANTILLAS = {tipo: FAMILIAS[tipo].PLANTILLAS[tipo] for tipo in ORDEN if tipo not in TIPOS_RETIRADOS}
# La validación sigue disponible para las actividades retiradas que ya se guardaron.
TIPOS_NUEVOS = set(ORDEN)
# Tipos con varias imágenes iguales que se agrandan o achican juntas con el mouse.
CON_GRUPO_DE_IMAGENES = {"palabra_imagen", "ordenar_silabas", "crucigrama"}
CON_IMAGEN_LATERAL = {"lectura_breve", "seleccion_multiple", "verdadero_falso", "respuesta_corta", "identificacion_texto"}


def preparar(tipo, datos):
    contenido = datos.get("contenido")
    configuracion = datos.get("configuracion", {})
    if not isinstance(contenido, dict) or not isinstance(configuracion, dict):
        raise ValueError("El contenido y la configuración deben ser objetos.")
    lectura_apoyo = contenido.get("texto")
    lateral = (tipo in CON_IMAGEN_LATERAL and isinstance(lectura_apoyo, str) and bool(lectura_apoyo.strip())
               and contenido.get("imagen_posicion") in ("izquierda", "derecha"))
    salida = imagen_principal(contenido, lateral=lateral)
    opciones = FAMILIAS[tipo].validar(tipo, contenido, configuracion, salida)
    if tipo in CON_IMAGEN_LATERAL:
        validar_ubicacion_imagen(contenido, salida)
    escala = configuracion.get("escala_imagenes")
    if escala is not None:
        if tipo not in CON_GRUPO_DE_IMAGENES or type(escala) is not int or not 50 <= escala <= 200:
            raise ValueError("Vuelve a ajustar el tamaño de las imágenes.")
        opciones["escala_imagenes"] = escala
    return opciones, salida, {}


def preparar_borrador(tipo, datos):
    """Como preparar, pero guarda aunque falten datos; devuelve también lo que falta."""
    try:
        return (*preparar(tipo, datos), "")
    except ValueError as error:
        falta = str(error)
    marca = incompleta.set(True)
    try:
        return (*preparar(tipo, datos), falta)
    finally:
        incompleta.reset(marca)
