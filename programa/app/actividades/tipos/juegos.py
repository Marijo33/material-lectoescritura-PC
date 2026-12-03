"""Juegos: sopa de letras y crucigrama con pistas de imagen o texto."""

from app.actividades.tipos.comunes import apoyo_item, exigir, incompleta, letras, lista

MAXIMO_CRUCIGRAMA = 15

PLANTILLAS = {
    "sopa_letras": {
        "titulo": "Sopa de letras", "consigna": "Busca y encierra las palabras.",
        "contenido": {"palabras": ["MESA", "CASA", "LUNA"], "cuadricula": [
            "MESAPL", "ROCASA", "TAPILU", "LUNAOS", "PIRAFE", "SOLERA",
        ], "ubicaciones": [
            {"palabra": "MESA", "fila": 0, "columna": 0, "direccion": "horizontal"},
            {"palabra": "CASA", "fila": 1, "columna": 2, "direccion": "horizontal"},
            {"palabra": "LUNA", "fila": 3, "columna": 0, "direccion": "horizontal"},
        ]}, "configuracion": {}, "respuestas": {},
    },
    "crucigrama": {
        "titulo": "Crucigrama", "consigna": "Observa los dibujos o lee las pistas y escribe las palabras en el crucigrama.",
        "contenido": {"palabras": [
            {"palabra": "GATO", "imagen": "/static/img/biblioteca/gato.svg"},
            {"palabra": "PATO", "imagen": "/static/img/biblioteca/pato.svg"},
            {"palabra": "SOL", "imagen": "/static/img/biblioteca/sol.svg"},
        ], "filas": 4, "columnas": 4, "ubicaciones": [
            {"indice": 1, "fila": 0, "columna": 1, "direccion": "vertical", "numero": 1},
            {"indice": 2, "fila": 0, "columna": 3, "direccion": "vertical", "numero": 2},
            {"indice": 0, "fila": 1, "columna": 0, "direccion": "horizontal", "numero": 3},
        ]}, "configuracion": {}, "respuestas": {},
    },
}


def validar(tipo, contenido, configuracion, salida):
    if tipo == "crucigrama":
        return validar_crucigrama(contenido, salida)
    palabras = [letras(v, "Palabra", 12).upper() for v in lista(contenido.get("palabras"), "Palabras", 1, 12)]
    exigir(all(p.isalpha() for p in palabras) and len(set(palabras)) == len(palabras), "Usa palabras distintas, solo con letras.")
    try:
        filas, encontradas = cuadricula(contenido, [p for p in palabras if p])
    except ValueError:
        # Si la sopa todavía no se puede armar, se guarda sin cuadrícula.
        if not incompleta.get():
            raise
        filas, encontradas = [], []
    salida.update({"palabras": palabras, "cuadricula": filas, "ubicaciones": encontradas})
    return {}


def cuadricula(contenido, palabras):
    filas = lista(contenido.get("cuadricula"), "Cuadrícula", 5, 14)
    if any(not isinstance(f, str) or len(f) != len(filas) or not f.isalpha() or f != f.upper() for f in filas):
        raise ValueError("Vuelve a generar la sopa de letras.")
    ubicaciones = lista(contenido.get("ubicaciones"), "Ubicaciones", len(palabras), len(palabras))
    encontradas = []
    for ubicacion in ubicaciones:
        if not isinstance(ubicacion, dict):
            raise ValueError("Vuelve a generar la sopa de letras.")
        palabra, fila, columna = ubicacion.get("palabra"), ubicacion.get("fila"), ubicacion.get("columna")
        direccion = ubicacion.get("direccion")
        if (palabra not in palabras or type(fila) is not int or type(columna) is not int
                or direccion not in ("horizontal", "vertical")):
            raise ValueError("Vuelve a generar la sopa de letras.")
        df, dc = (0, 1) if direccion == "horizontal" else (1, 0)
        fin_fila, fin_columna = fila + df * (len(palabra) - 1), columna + dc * (len(palabra) - 1)
        if min(fila, columna) < 0 or max(fin_fila, fin_columna) >= len(filas):
            raise ValueError("Vuelve a generar la sopa de letras: una palabra no cabe.")
        if "".join(filas[fila + i * df][columna + i * dc] for i in range(len(palabra))) != palabra:
            raise ValueError("Vuelve a generar la sopa de letras: una palabra ya no coincide.")
        encontradas.append({"palabra": palabra, "fila": fila, "columna": columna, "direccion": direccion})
    if sorted(u["palabra"] for u in encontradas) != sorted(palabras):
        raise ValueError("Vuelve a generar la sopa de letras.")
    return filas, encontradas


def validar_crucigrama(contenido, salida):
    palabras = []
    for numero, item in enumerate(lista(contenido.get("palabras"), "Palabras", 2, 10), 1):
        if not isinstance(item, dict):
            raise ValueError("Revisa las palabras del crucigrama.")
        palabra = letras(item.get("palabra"), f"Palabra {numero}", 12).upper()
        apoyo = apoyo_item(item, f"pista de la palabra {numero}")
        exigir(apoyo, f"Palabra {numero}: agrega un dibujo o una pista escrita.")
        palabras.append({"palabra": palabra, **apoyo})
    llenas = [p["palabra"] for p in palabras if p["palabra"]]
    exigir(len(set(llenas)) == len(llenas), "No repitas palabras en el crucigrama.")
    try:
        filas, columnas, ubicaciones = armar_crucigrama(contenido, palabras)
    except ValueError:
        # Si todavía no se puede armar, se guarda sin cuadrícula.
        if not incompleta.get():
            raise
        filas, columnas, ubicaciones = 0, 0, []
    salida.update({"palabras": palabras, "filas": filas, "columnas": columnas, "ubicaciones": ubicaciones})
    return {}


def armar_crucigrama(contenido, palabras):
    """Comprueba que cada palabra esté ubicada y se cruce bien; numera las pistas."""
    filas, columnas = contenido.get("filas"), contenido.get("columnas")
    ubicaciones = contenido.get("ubicaciones")
    if type(filas) is not int or type(columnas) is not int or not 1 <= filas <= MAXIMO_CRUCIGRAMA or not 1 <= columnas <= MAXIMO_CRUCIGRAMA:
        raise ValueError("Vuelve a armar el crucigrama.")
    if not isinstance(ubicaciones, list):
        raise ValueError("Vuelve a armar el crucigrama.")
    casillas = {}
    vistas = []
    for ubicacion in ubicaciones:
        if not isinstance(ubicacion, dict):
            raise ValueError("Vuelve a armar el crucigrama.")
        indice, fila, columna = ubicacion.get("indice"), ubicacion.get("fila"), ubicacion.get("columna")
        direccion = ubicacion.get("direccion")
        if (type(indice) is not int or not 0 <= indice < len(palabras) or type(fila) is not int
                or type(columna) is not int or direccion not in ("horizontal", "vertical")):
            raise ValueError("Vuelve a armar el crucigrama.")
        palabra = palabras[indice]["palabra"]
        df, dc = (0, 1) if direccion == "horizontal" else (1, 0)
        if not palabra or min(fila, columna) < 0 or fila + df * (len(palabra) - 1) >= filas or columna + dc * (len(palabra) - 1) >= columnas:
            raise ValueError("Vuelve a armar el crucigrama: una palabra no cabe.")
        for i, letra in enumerate(palabra):
            casilla = casillas.setdefault((fila + i * df, columna + i * dc), {"letra": letra, "palabras": set()})
            if casilla["letra"] != letra:
                raise ValueError("Vuelve a armar el crucigrama: dos palabras no coinciden en una casilla.")
            casilla["palabras"].add((direccion, indice))
        vistas.append({"indice": indice, "fila": fila, "columna": columna, "direccion": direccion})
    for indice, palabra in enumerate(palabras):
        veces = sum(u["indice"] == indice for u in vistas)
        if palabra["palabra"] and veces != 1:
            raise ValueError(f"No se pudo ubicar {palabra['palabra']} en el crucigrama; cambia la palabra o quítala.")
    # Dos letras juntas deben ser parte de la misma palabra; así no aparecen palabras de más.
    for (fila, columna), casilla in casillas.items():
        for vecina, direccion in (((fila, columna + 1), "horizontal"), ((fila + 1, columna), "vertical")):
            if vecina in casillas and not {p for p in casilla["palabras"] if p[0] == direccion} & casillas[vecina]["palabras"]:
                raise ValueError("Vuelve a armar el crucigrama.")
    if len(vistas) > 1:
        for ubicacion in vistas:
            propia = (ubicacion["direccion"], ubicacion["indice"])
            if not any(propia in c["palabras"] and len(c["palabras"]) > 1 for c in casillas.values()):
                nombre = palabras[ubicacion["indice"]]["palabra"]
                raise ValueError(f"{nombre} no se cruza con ninguna otra palabra; cambia la palabra o quítala.")
    # Los números siguen el orden de lectura: de arriba abajo y de izquierda a derecha.
    inicios = sorted({(u["fila"], u["columna"]) for u in vistas})
    numeros = {inicio: numero for numero, inicio in enumerate(inicios, 1)}
    for ubicacion in vistas:
        ubicacion["numero"] = numeros[(ubicacion["fila"], ubicacion["columna"])]
    vistas.sort(key=lambda u: (u["numero"], u["direccion"]))
    return filas, columnas, vistas

