"""Matemática: operaciones básicas y conteo y lectura de números."""

from app.actividades.tipos.comunes import ajuste_imagen, campos_imagen, exigir, lista, numero as entero

OPERADORES = {"+", "-", "x", "÷"}
FIGURAS = {"estrella", "manzana", "pelota", "flor"}
MODOS_NUMERO = {"contar", "a_letras", "a_numero"}

PLANTILLAS = {
    "operaciones": {
        "titulo": "Resolvemos operaciones", "consigna": "Resuelve cada operación.",
        "contenido": {"ejercicios": [
            {"a": 3, "operador": "+", "b": 2}, {"a": 7, "operador": "-", "b": 4},
            {"a": 2, "operador": "x", "b": 5}, {"a": 8, "operador": "÷", "b": 2},
        ]}, "configuracion": {"disposicion": "horizontal"}, "respuestas": {},
    },
    "conteo_numeros": {
        "titulo": "Contamos", "consigna": "Cuenta las figuras y escribe el número.",
        "contenido": {"ejercicios": [{"numero": 3}, {"numero": 5}, {"numero": 7}]},
        "configuracion": {"modo": "contar", "figura": "estrella"}, "respuestas": {},
    },
}

UNIDADES_LETRAS = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez",
                   "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho",
                   "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro",
                   "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"]
DECENAS_LETRAS = {3: "treinta", 4: "cuarenta", 5: "cincuenta", 6: "sesenta", 7: "setenta", 8: "ochenta", 9: "noventa"}
CENTENAS_LETRAS = {1: "ciento", 2: "doscientos", 3: "trescientos", 4: "cuatrocientos", 5: "quinientos",
                   6: "seiscientos", 7: "setecientos", 8: "ochocientos", 9: "novecientos"}


def numero_a_letras(numero):
    """Escribe en letras un número entre 0 y 999."""
    if numero < 30:
        return UNIDADES_LETRAS[numero]
    if numero < 100:
        decena, unidad = divmod(numero, 10)
        return DECENAS_LETRAS[decena] + (f" y {UNIDADES_LETRAS[unidad]}" if unidad else "")
    if numero == 100:
        return "cien"
    centena, resto = divmod(numero, 100)
    return CENTENAS_LETRAS[centena] + (f" {numero_a_letras(resto)}" if resto else "")


def resultado_operacion(a, operador, b):
    return {"+": a + b, "-": a - b, "x": a * b, "÷": a // b if b else 0}[operador]


def dibujo_conteo(contenido, configuracion):
    dibujo = contenido.get("dibujo_conteo", {})
    return {"imagen": f"/static/img/figuras/{configuracion.get('figura', 'estrella')}.svg", **dibujo}


def validar(tipo, contenido, configuracion, salida):
    if tipo == "operaciones":
        salida["ejercicios"] = []
        for ejercicio in lista(contenido.get("ejercicios"), "Operaciones", 1, 30):
            if not isinstance(ejercicio, dict):
                raise ValueError("Revisa cada operación.")
            operador = ejercicio.get("operador")
            a = entero(ejercicio.get("a"), 0, 9999, "Usa números enteros entre 0 y 9999.")
            b = entero(ejercicio.get("b"), 0, 9999, "Usa números enteros entre 0 y 9999.")
            if not isinstance(operador, str) or operador not in OPERADORES:
                raise ValueError("Elige suma, resta, multiplicación o división.")
            if a is not None and b is not None:
                exigir(operador != "-" or b <= a, "En la resta, el primer número debe ser mayor o igual que el segundo.")
                exigir(operador != "÷" or b and not a % b, "La división debe ser exacta y sin dividir entre cero.")
            salida["ejercicios"].append({"a": a, "operador": operador, "b": b})
        disposicion = configuracion.get("disposicion", "horizontal")
        if disposicion not in ("horizontal", "vertical"):
            raise ValueError("Elige operaciones en fila o en columna.")
        return {"disposicion": disposicion}
    modo = configuracion.get("modo", "contar")
    figura = configuracion.get("figura", "estrella")
    if not isinstance(modo, str) or not isinstance(figura, str) or modo not in MODOS_NUMERO or figura not in FIGURAS:
        raise ValueError("Elige cómo se presentan los números.")
    minimo, maximo = (1, 20) if modo == "contar" else (0, 999)
    salida["ejercicios"] = []
    for ejercicio in lista(contenido.get("ejercicios"), "Números", 1, 20):
        if not isinstance(ejercicio, dict):
            raise ValueError("Revisa cada ejercicio de números.")
        numero = entero(ejercicio.get("numero"), minimo, maximo, f"Usa números entre {minimo} y {maximo}.")
        resultado = {"numero": numero}
        ajustes = ejercicio.get("ajustes_figuras", {})
        if not isinstance(ajustes, dict) or ajustes.keys() - {str(i) for i in range(20)}:
            raise ValueError("Vuelve a ajustar las figuras de conteo.")
        ajustes = {indice: ajuste for indice, datos in ajustes.items() if (ajuste := ajuste_imagen(datos))}
        if ajustes:
            resultado["ajustes_figuras"] = ajustes
        salida["ejercicios"].append(resultado)
    dibujo = contenido.get("dibujo_conteo", {})
    if not isinstance(dibujo, dict):
        raise ValueError("Revisa la figura de conteo.")
    ilustracion = campos_imagen(dibujo, tiene_predeterminada=True)
    if ilustracion:
        salida["dibujo_conteo"] = ilustracion
    return {"modo": modo, "figura": figura}
