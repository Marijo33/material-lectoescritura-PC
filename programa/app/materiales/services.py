import re
import unicodedata

from app.materiales import repository
from app.materiales.models import FUENTE_POR_DEFECTO, FUENTES, LETRAS, MATERIAS, TAMANOS_LETRA
from app.textos import revisar_texto


def validar_texto(datos, campo, maximo, obligatorio=False):
    valor = datos.get(campo, "")

    if not isinstance(valor, str):
        raise ValueError(f"El campo {campo} debe ser texto.")

    valor = valor.strip()

    if obligatorio and not valor:
        raise ValueError(f"El campo {campo} es obligatorio.")
    if campo == "grado" and not any(caracter.isalnum() for caracter in valor):
        raise ValueError("El grado debe incluir letras o números.")

    return revisar_texto(valor, campo, maximo, exigir_letras=campo != "grado", maximo_palabra=32)


def validar_titulo(datos):
    valor = datos.get("titulo", "")
    if not isinstance(valor, str):
        raise ValueError("El título debe ser texto.")
    valor = " ".join(unicodedata.normalize("NFC", valor).split())
    if not valor:
        raise ValueError("Escribe el título del material.")
    if len(valor) > 80:
        raise ValueError("El título admite hasta 80 caracteres.")
    palabras = re.findall(r"[^\W_]+", valor)
    if not any(palabra.isalpha() for palabra in palabras):
        raise ValueError("El título debe incluir palabras; no puede contener solo números o códigos.")
    if sum(caracter.isalpha() for caracter in valor) < 2:
        raise ValueError("El título debe incluir al menos 2 letras.")
    if len(palabras) > 15:
        raise ValueError("Escribe un título breve, de hasta 15 palabras.")
    for palabra in palabras:
        if len(palabra) > 20:
            raise ValueError("Cada palabra del título admite hasta 20 caracteres.")
        if any(letra.isalpha() for letra in palabra) and any(letra.isdigit() for letra in palabra):
            raise ValueError("Revisa el título: separa las palabras de los números, por ejemplo «Números del 1 al 10».")
    return revisar_texto(valor, "título", 80)


def leer_datos(datos, *, fuente_por_defecto):
    materia = datos.get("materia", "lenguaje")

    if not isinstance(materia, str) or materia not in MATERIAS:
        raise ValueError("Selecciona la materia: lenguaje o matemática.")

    if "fuente" in datos:
        fuente = datos["fuente"]
        if fuente not in FUENTES:
            raise ValueError("Elige una tipografía disponible.")
    elif "letra" in datos:
        letra_anterior = datos["letra"]
        if letra_anterior not in LETRAS:
            raise ValueError("Elige la letra: imprenta o carta.")
        fuente = "carta" if letra_anterior == "carta" else "andika"
    else:
        fuente = fuente_por_defecto
    tamano_letra = datos.get("tamano_letra", "normal")

    # La columna antigua se conserva para materiales y vistas que aún la consultan.
    letra = None if fuente is None else ("carta" if fuente == "carta" else "imprenta")

    if tamano_letra not in TAMANOS_LETRA:
        raise ValueError("Elige el tamaño de letra: pequeño, normal o grande.")

    return {
        "titulo": validar_titulo(datos),
        "grado": validar_texto(datos, "grado", 50, obligatorio=True),
        "materia": materia,
        "tema": validar_texto(datos, "tema", 100),
        "contexto": validar_texto(datos, "contexto", 2000),
        "letra": letra,
        "fuente": fuente,
        "tamano_letra": tamano_letra,
    }


def crear_material(usuario_id, datos):
    material_id = repository.insertar_material(
        usuario_id, **leer_datos(datos, fuente_por_defecto=FUENTE_POR_DEFECTO),
    )
    return repository.buscar_material(material_id, usuario_id)


def actualizar_material(material_id, usuario_id, datos):
    material = repository.actualizar_material(
        material_id,
        usuario_id,
        **leer_datos(datos, fuente_por_defecto=None),
    )

    if material is None:
        raise LookupError("Material no encontrado.")

    return material


def mover_a_papelera(material_id, usuario_id):
    if not repository.mover_a_papelera(material_id, usuario_id):
        raise LookupError("Material no encontrado.")


def restaurar_material(material_id, usuario_id):
    if not repository.restaurar_material(material_id, usuario_id):
        raise LookupError("El material no está en la papelera.")


def eliminar_material(material_id, usuario_id):
    if not repository.eliminar_material(material_id, usuario_id):
        raise LookupError("El material no está en la papelera.")


def listar_materiales(usuario_id, papelera=False):
    return repository.listar_por_usuario(usuario_id, papelera)


def obtener_material(material_id, usuario_id):
    return repository.buscar_material(material_id, usuario_id)
