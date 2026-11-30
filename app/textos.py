import re
import unicodedata


VOCALES = set("aeiouáéíóúüy")
FILAS_TECLADO = ("qwertyuiop", "asdfghjklñ", "zxcvbnm")
TRIOS_TECLADO = {
    frozenset(fila[indice:indice + 3])
    for fila in FILAS_TECLADO
    for indice in range(len(fila) - 2)
}
LETRAS_CON_SEPARADORES = r"[^\W\d_]+(?:[ .’'-]+[^\W\d_]+)*\.?"
PALABRA = re.compile(r"[^\W\d_]+")
# Una palabra repetida sigue siendo reconocible si tiene unas pocas letras extra.
BLOQUES_REPETIDOS = re.compile(r".{0,1}(.{2,4})\1{2,}.{0,2}")


def parece_tecleo(palabra):
    if len(palabra) >= 4 and any(palabra in fila or palabra[::-1] in fila for fila in FILAS_TECLADO):
        return True

    # Tres bloques seguidos con las mismas teclas vecinas, incluso si cambia su orden.
    for indice in range(len(palabra) - 8):
        trio = frozenset(palabra[indice:indice + 3])
        if trio in TRIOS_TECLADO and (
            trio == frozenset(palabra[indice + 3:indice + 6])
            == frozenset(palabra[indice + 6:indice + 9])
        ):
            return True
    return False


def revisar_texto(valor, campo, maximo, *, exigir_letras=False, sin_numeros=False, maximo_palabra=20,
                  permitir_repeticiones=False):
    """Rechaza textos demasiado largos o que parecen escritos al azar."""
    if len(valor) > maximo:
        raise ValueError(f"El campo {campo} admite hasta {maximo} caracteres.")
    if any(unicodedata.category(caracter) in {"Cc", "Cs"} and caracter not in "\n\r\t" for caracter in valor):
        raise ValueError(f"El campo {campo} contiene caracteres no válidos.")
    if sin_numeros and any(caracter.isnumeric() for caracter in valor):
        raise ValueError(f"El campo {campo} no admite números.")
    if exigir_letras and valor and not any(caracter.isalpha() for caracter in valor):
        raise ValueError(f"El campo {campo} debe incluir letras.")

    for palabra in PALABRA.findall(unicodedata.normalize("NFC", valor).lower()):
        if len(palabra) > maximo_palabra:
            raise ValueError(f"Revisa el campo {campo}: tiene una palabra demasiado larga.")

        if not re.fullmatch(r"[a-záéíóúüñ]+", palabra):
            continue
        sin_vocales = len(palabra) >= 4 and not VOCALES & set(palabra)
        consonantes = re.search(r"[^aeiouáéíóúüy]{5}", palabra)
        repetida = (
            re.search(r"(.)\1\1", palabra)
            or re.fullmatch(r"(.+)\1{2,}", palabra)
            or BLOQUES_REPETIDOS.fullmatch(palabra)
        )

        if parece_tecleo(palabra) or ((sin_vocales or consonantes or repetida) and not (permitir_repeticiones and repetida)):
            raise ValueError(f"Revisa el campo {campo}: «{palabra}» no parece una palabra.")

    return valor


def validar_nombre(valor, maximo=60):
    nombre = " ".join(unicodedata.normalize("NFC", valor).split())
    if not nombre:
        raise ValueError("Escribe tu nombre.")
    if not re.fullmatch(LETRAS_CON_SEPARADORES, nombre):
        raise ValueError("Escribe el nombre con letras y espacios, sin números.")
    palabras = PALABRA.findall(nombre)
    if not any(sum(caracter.isalpha() for caracter in palabra) >= 2 for palabra in palabras):
        raise ValueError("Escribe un nombre de al menos 2 letras seguidas.")
    revisar_texto(nombre, "nombre", maximo, exigir_letras=True, sin_numeros=True)

    palabras = [palabra.casefold() for palabra in palabras]
    for longitud in range(1, len(palabras) // 3 + 1):
        for inicio in range(len(palabras) - 3 * longitud + 1):
            bloque = palabras[inicio:inicio + longitud]
            if palabras[inicio:inicio + 3 * longitud] == bloque * 3:
                raise ValueError("Escribe tu nombre sin repetir palabras o frases varias veces.")
    return nombre
