"""Representación imprimible del material y su conversión a PDF."""

from base64 import b64encode
from io import BytesIO
import os
from pathlib import Path
import re

from flask import current_app, render_template
from PIL import Image, UnidentifiedImageError
from reportlab.lib.styles import ParagraphStyle

# Con uharfbuzz instalado, las letras de la cursiva se unen como en pantalla.
# Va antes de importar xhtml2pdf, que copia los estilos base al cargarse.
ParagraphStyle.defaults["shaping"] = 1

from xhtml2pdf import pisa  # noqa: E402

try:
    from xhtml2pdf.config.resources import ResourceAccessPolicy
except ImportError:  # versiones anteriores de xhtml2pdf no tienen esta opción
    ResourceAccessPolicy = None

from app.actividades.almacen_imagenes import carpeta_local
from app.actividades.ilustraciones import para_colorear
from app.actividades.tipos import CON_IMAGEN_LATERAL
from app.actividades.tipos.matematica import dibujo_conteo, numero_a_letras


# Acento y fondo de las tarjetas de la ficha (tema.css en las vistas web).
COLORES = {
    "lectura_breve": ("#c2255c", "#fdeef3"),
    "seleccion_multiple": ("#d9480f", "#fff0e6"),
    "verdadero_falso": ("#d9480f", "#fff0e6"),
    "respuesta_corta": ("#d9480f", "#fff0e6"),
    "identificacion_texto": ("#2b8a3e", "#e8f5eb"),
    "ordenar_silabas": ("#1971c2", "#e6f1fb"),
    "ordenar_palabras": ("#1971c2", "#e6f1fb"),
    "palabra_imagen": ("#6741d9", "#f0ebfd"),
    "completar_palabras": ("#0b7285", "#e3f4f7"),
    "caligrafia": ("#8a5a00", "#fbf1de"),
    "sopa_letras": ("#ae3ec9", "#f8ebfb"),
    "crucigrama": ("#ae3ec9", "#f8ebfb"),
    "operaciones": ("#364fc7", "#eaedfb"),
    "conteo_numeros": ("#364fc7", "#eaedfb"),
}


# Tamaño de letra elegido para el material.
ESCALAS_LETRA = {"pequena": 0.9, "normal": 1, "grande": 1.25}
FAMILIAS_FUENTE = {
    "andika": "AndikaEscolar",
    "comic_neue": "ComicNeueEscolar",
    "patrick_hand": "PatrickHandEscolar",
    "delius": "DeliusEscolar",
    "carta": "Carta",
    "trebuchet_ms": "TrebuchetMS",
    "calibri": "CalibriEscolar",
}


ARCHIVOS_FUENTE_SISTEMA = {
    "trebuchet_ms": {
        "normal": ("trebuc.ttf", "Trebuchet MS.ttf"),
        "negrita": ("trebucbd.ttf", "Trebuchet MS Bold.ttf"),
    },
    "calibri": {
        "normal": ("calibri.ttf", "Calibri.ttf"),
        "negrita": ("calibrib.ttf", "Calibri Bold.ttf"),
    },
}


def _fuente_sistema_incrustable(ruta):
    """Comprueba que una TTF instalada permita incrustación editable en PDF."""
    try:
        datos = ruta.read_bytes()
        cantidad_tablas = int.from_bytes(datos[4:6], "big")
        for indice in range(cantidad_tablas):
            inicio = 12 + indice * 16
            if inicio + 16 > len(datos) or datos[inicio:inicio + 4] != b"OS/2":
                continue
            offset = int.from_bytes(datos[inicio + 8:inicio + 12], "big")
            if offset + 10 > len(datos):
                return False
            tipo_incrustacion = int.from_bytes(datos[offset + 8:offset + 10], "big")
            # xhtml2pdf incrusta la fuente directamente; no aplica las restricciones
            # de edición, impresión ni subsetting indicadas en los bits de OS/2.
            return (tipo_incrustacion & 0x000E) in (0, 0x0008) and not (
                tipo_incrustacion & (0x0100 | 0x0200)
            )
    except (OSError, IndexError, ValueError):
        return False
    return False


def _fuentes_sistema_para_pdf():
    """Devuelve solo fuentes del sistema instaladas que permiten incrustación editable."""
    directorios = [
        Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts",
        Path("/usr/share/fonts/truetype/msttcorefonts"),
        Path("/usr/share/fonts/truetype/microsoft"),
        Path("/usr/local/share/fonts"),
        Path("/Library/Fonts"),
    ]
    resultado = {}
    for clave, estilos in ARCHIVOS_FUENTE_SISTEMA.items():
        resultado[clave] = {}
        for estilo, nombres in estilos.items():
            resultado[clave][estilo] = next(
                (
                    ruta
                    for carpeta in directorios
                    for nombre in nombres
                    if (ruta := carpeta / nombre).is_file()
                    and _fuente_sistema_incrustable(ruta)
                ),
                None,
            )
    return resultado

SIGNOS = {"+": "+", "-": "−", "x": "×", "÷": "÷"}

LARGO_MAXIMO_PALABRA = 28

# Ancho útil dentro de una actividad en la hoja A4 y alto máximo de una imagen.
ANCHO_ACTIVIDAD = 436
ALTO_MAXIMO_IMAGEN = 420
ANCHO_FIGURAS_CONTEO = ANCHO_ACTIVIDAD * .77 - 8

# Recuadro (ancho, alto) en el que debe caber cada imagen según su tamaño.
RECUADROS = {
    "principal": {"pequena": (340, 100), "mediana": (436, 155), "grande": (436, 235)},
    "lectura_lado": {"pequena": (104, 135), "mediana": (148, 190), "grande": (180, 230)},
    "ejercicio": {"pequena": (82, 52), "mediana": (114, 76), "grande": (132, 104)},
    "par": {"pequena": (104, 56), "mediana": (125, 82), "grande": (132, 102)},
    "completar": {"pequena": (69, 50), "mediana": (89, 65), "grande": (112, 85)},
    "pista": {"mediana": (94, 72)},
    "conteo": {"pequena": (28, 28), "mediana": (38, 38), "grande": (48, 48)},
}
# Ancho máximo de cada lugar para que una imagen agrandada no se salga de su casilla.
ANCHO_MAXIMO = {"par": 132, "ejercicio": 132, "pista": 100, "lectura_lado": 210}


def cortar_palabras(texto):
    # xhtml2pdf no parte las palabras largas y se salen de la hoja.
    return re.sub(
        r"\S{%d,}" % (LARGO_MAXIMO_PALABRA + 1),
        lambda m: " ".join(
            m[0][i:i + LARGO_MAXIMO_PALABRA]
            for i in range(0, len(m[0]), LARGO_MAXIMO_PALABRA)
        ),
        texto or "",
    )


def parrafos_pdf(texto, limite=300):
    """Bloques legibles que pueden pasar de página sin encoger un párrafo largo.

    Se respetan los saltos originales y se divide solamente entre palabras.
    xhtml2pdf puede reducir en exceso el resto de un párrafo mayor que una hoja.
    """
    bloques = []
    for linea in (texto or "").splitlines():
        palabras = cortar_palabras(linea).split()
        actual = []
        longitud = 0
        for palabra in palabras:
            if actual and longitud + len(palabra) + 1 > limite:
                bloques.append(" ".join(actual))
                actual, longitud = [], 0
            actual.append(palabra)
            longitud += len(palabra) + 1
        if actual:
            bloques.append(" ".join(actual))
    return bloques


def ruta_imagen(referencia, usuario_id):
    """Devuelve el archivo local de una imagen o None si no se puede incluir."""
    if not referencia:
        return None

    if referencia.startswith("/static/img/"):
        carpeta = Path(current_app.static_folder, "img").resolve()
        ruta = (carpeta / referencia.removeprefix("/static/img/")).resolve()
        if not ruta.is_relative_to(carpeta):
            return None
    else:
        #coincidencia = re.fullmatch(r"/imagenes/(\d+)/([a-f0-9]{32}\.(?:png|jpg|webp|gif))", referencia)
        coincidencia = re.fullmatch(
            r"/imagenes/"
            r"([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-"
            r"[a-f0-9]{4}-[a-f0-9]{12})/"
            r"([a-f0-9]{32}\.(?:png|jpg|webp|gif))",
            referencia,
        )
        # Las imágenes de internet no se descargan desde el servidor.
        if not coincidencia or coincidencia[1] != str(usuario_id):
            return None
        propietario, nombre = coincidencia.groups()
        ruta = carpeta_local(propietario) / nombre

    return ruta.as_posix() if ruta.is_file() else None


def tamano_svg(ruta):
    """Ancho y alto declarados en un dibujo SVG."""
    # Solo la etiqueta <svg>: dentro del dibujo hay atributos como stroke-width.
    etiqueta = re.search(r"<svg\s[^>]*>", Path(ruta).read_text(encoding="utf-8"))
    etiqueta = etiqueta[0] if etiqueta else ""
    ancho = re.search(r'\swidth="(\d+(?:\.\d+)?)"', etiqueta)
    alto = re.search(r'\sheight="(\d+(?:\.\d+)?)"', etiqueta)
    if ancho and alto:
        return float(ancho[1]), float(alto[1])
    # Sin ancho ni alto, la proporción la da el viewBox.
    caja = re.search(r'\sviewBox="[\d.\-]+ [\d.\-]+ (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"', etiqueta)
    if not caja:
        raise ValueError("El dibujo no indica su tamaño.")
    return float(caja[1]), float(caja[2])


def tamano_original(ruta, orientar=False):
    """Ancho y alto propios de la imagen; None si no se pueden leer."""
    try:
        if str(ruta).endswith(".svg"):
            return tamano_svg(ruta)
        with Image.open(ruta) as imagen:
            if orientar and imagen.getexif().get(274) in (5, 6, 7, 8):
                return imagen.size[::-1]
            return imagen.size
    except (OSError, ValueError, UnidentifiedImageError):
        return None


def medidas(ruta, lugar, tamano, escala=1, *, colorear=False):
    """Ancho y alto para que la imagen quepa en su recuadro sin deformarse."""
    recuadros = RECUADROS[lugar]
    ancho_max, alto_max = recuadros.get(tamano, recuadros["mediana"])
    if escala != 1:
        ancho_max = min(ancho_max * escala, ANCHO_MAXIMO.get(lugar, ancho_max * escala))
        alto_max = alto_max * escala
    original = tamano_original(ruta, orientar=colorear)
    if not original:
        return None, alto_max
    ancho, alto = original
    escala = min(ancho_max / ancho, alto_max / alto)
    return max(1, round(ancho * escala)), max(1, round(alto * escala))


def fuente_para_pdf(ruta, colorear):
    if not colorear:
        return ruta
    resultado = para_colorear(ruta)
    if resultado is None:
        return None
    datos, tipo = resultado
    return f"data:{tipo};base64,{b64encode(datos).decode('ascii')}"


def imagen_libre(referencia, usuario_id, ancho, lugar, *, colorear=False):
    """Imagen con el ancho y el lugar elegidos con el mouse en el editor."""
    ruta = ruta_imagen(referencia, usuario_id)
    original = ruta and tamano_original(ruta, orientar=colorear)
    if not original:
        return imagen_pdf(referencia, usuario_id, "principal", colorear=colorear)
    fuente = fuente_para_pdf(ruta, colorear)
    if fuente is None:
        return None
    ancho_pt = ANCHO_ACTIVIDAD * ancho / 100
    alto_pt = ancho_pt * original[1] / original[0]
    if alto_pt > ALTO_MAXIMO_IMAGEN:
        ancho_pt, alto_pt = ancho_pt * ALTO_MAXIMO_IMAGEN / alto_pt, ALTO_MAXIMO_IMAGEN
    izquierda = (ANCHO_ACTIVIDAD - ancho_pt) * lugar / 100
    return {"ruta": fuente, "ancho": round(ancho_pt), "alto": round(alto_pt), "izquierda": round(izquierda)}


def imagen_pdf(referencia, usuario_id, lugar, tamano=None, escala=1, *, colorear=False):
    ruta = ruta_imagen(referencia, usuario_id)
    if not ruta:
        return None
    fuente = fuente_para_pdf(ruta, colorear)
    if fuente is None:
        return None
    ancho, alto = medidas(ruta, lugar, tamano, escala, colorear=colorear)
    return {"ruta": fuente, "ancho": ancho, "alto": alto}


def dibujo_pdf(datos, usuario_id, lugar, tamano=None, escala=1):
    ajuste = datos.get("ajuste_imagen", {})
    escala = min(2, max(.5, escala * ajuste.get("escala", 100) / 100))
    dibujo = imagen_pdf(datos.get("imagen"), usuario_id, lugar, tamano or datos.get("imagen_tamano"),
                        escala, colorear=datos.get("imagen_colorear", False))
    return posicionar_dibujo(dibujo, ajuste) if dibujo else None


def posicionar_dibujo(dibujo, ajuste):
    if "x" in ajuste:
        dibujo["x"] = ajuste["x"]
    if ajuste.get("y"):
        dibujo["arriba"] = ajuste["y"] * .75
    return dibujo


def filas_de_figuras(dibujo, cantidad, ajustes):
    filas, fila, ocupado = [], [], 0
    for indice in range(cantidad or 0):
        ajuste = ajustes.get(str(indice), {})
        escala = ajuste.get("escala", 100) / 100
        figura = posicionar_dibujo({
            **dibujo,
            "ancho": round((dibujo["ancho"] or dibujo["alto"]) * escala),
            "alto": round(dibujo["alto"] * escala),
        }, ajuste)
        figura["celda"] = round(figura["ancho"] * .75 + (20 if "x" in figura else 6), 1)
        if fila and ocupado + figura["celda"] > ANCHO_FIGURAS_CONTEO:
            filas.append(fila)
            fila, ocupado = [], 0
        fila.append(figura)
        ocupado += figura["celda"]
    if fila:
        filas.append(fila)
    return filas


def filas_fichas(textos, ancho, escala):
    """Agrupa fichas dentro del espacio útil para componer las filas del PDF."""
    fila, ocupado = [], 0
    for texto in textos:
        if not texto:
            continue
        # Las mayúsculas de Carta necesitan más espacio que las sílabas en minúscula.
        unidades = sum(15 if caracter.isupper() else 10.5 for caracter in texto)
        casilla = min(ancho - 4, max(29, round(18 + unidades * escala)))
        if fila and ocupado + casilla + 4 > ancho:
            yield fila
            fila, ocupado = [], 0
        fila.append((texto, casilla))
        ocupado += casilla + 4
    if fila:
        yield fila


def preparar_actividad(actividad, usuario_id):
    contenido = actividad["contenido"]
    configuracion = actividad["configuracion"]
    tipo = actividad["tipo"]
    color, fondo = COLORES.get(tipo, ("#526973", "#f1f3f8"))
    lectura = contenido.get("texto") or ""
    posicion_imagen = contenido.get("imagen_posicion", "arriba")
    imagen_al_costado = (tipo in CON_IMAGEN_LATERAL and lectura.strip()
                         and posicion_imagen in ("izquierda", "derecha"))
    escala_lateral = contenido.get("imagen_lado_escala", 100) / 100
    porcentaje_imagen_lateral = min(48, max(24, round(38 * escala_lateral)))
    # Los bloques cortos pasan completos a la siguiente página. Los extensos
    # fluyen por párrafos/ejercicios, sin forzarlos dentro de una sola hoja.
    filas = max((len(valor) for valor in contenido.values() if isinstance(valor, list)), default=0)
    corta = len(lectura) <= 600 and filas <= 6
    if tipo in ("sopa_letras", "crucigrama"):
        corta = filas <= 16
    if tipo == "caligrafia":
        corta = configuracion.get("repasar", 0) + configuracion.get("libres", 0) <= 8
    if imagen_al_costado:
        imagen = dibujo_pdf(contenido, usuario_id, "lectura_lado", escala=escala_lateral)
    elif "imagen_ancho" in contenido:
        imagen = imagen_libre(contenido.get("imagen"), usuario_id, contenido["imagen_ancho"],
                             contenido["imagen_x"], colorear=contenido.get("imagen_colorear", False))
    else:
        imagen = dibujo_pdf(contenido, usuario_id, "principal")
    vista = {
        **actividad,
        "mantener_junta": corta,
        "color": color,
        "fondo": fondo,
        "imagen": imagen,
        "imagen_posicion": posicion_imagen if imagen_al_costado and imagen else "arriba",
        "imagen_y": contenido.get("imagen_y", 0) * .75,
        "imagen_lado_porcentaje": porcentaje_imagen_lateral,
        "imagen_lado_x": contenido.get("imagen_lado_x", 0),
        "imagen_lado_y": contenido.get("imagen_lado_y", 0),
        "imagen_externa": bool(contenido.get("imagen")) and imagen is None,
    }
    if imagen_al_costado and imagen:
        ancho = ANCHO_ACTIVIDAD * porcentaje_imagen_lateral / 100
        disponible = ancho - 8
        if imagen["ancho"] and imagen["ancho"] > disponible:
            imagen["alto"] = max(1, round(imagen["alto"] * disponible / imagen["ancho"]))
            imagen["ancho"] = round(disponible)
        margen = max(0, ancho - (imagen["ancho"] or ancho) - 8)
        vista["imagen_lado_x"] = max(-margen, min(margen, vista["imagen_lado_x"] * .75))
        vista["imagen_lado_y"] = max(0, min(80, vista["imagen_lado_y"] * .75))

    escala = configuracion.get("escala_imagenes", 100) / 100

    if tipo == "palabra_imagen":
        pares = contenido.get("pares", [])
        orden = configuracion.get("orden_imagenes") or list(reversed(range(len(pares))))
        vista["opciones_enlace"] = [
            {
                "imagen": dibujo_pdf(par, usuario_id, "par", configuracion.get("tamano_imagenes", "mediana"), escala),
                "pista": par.get("pista", ""),
            }
            for par in (pares[indice] for indice in orden if 0 <= indice < len(pares))
        ]

    elif tipo == "ordenar_silabas":
        vista["ejercicios"] = [
            {**ejercicio, "dibujo": dibujo_pdf(ejercicio, usuario_id, "ejercicio", escala=escala)}
            for ejercicio in contenido.get("ejercicios", [])
        ]

    elif tipo == "operaciones":
        vista["operaciones"] = [
            {**ejercicio, "signo": SIGNOS[ejercicio["operador"]]}
            for ejercicio in contenido.get("ejercicios", [])
        ]

    elif tipo == "conteo_numeros":
        figura = dibujo_conteo(contenido, configuracion)
        dibujo = dibujo_pdf(figura, usuario_id, "conteo") or dibujo_pdf(
            {**figura, "imagen": dibujo_conteo({}, configuracion)["imagen"]}, usuario_id, "conteo"
        )
        vista["figura"] = dibujo
        if dibujo:
            # xhtml2pdf no parte una fila de dibujos SVG por sí solo.
            ancho_figura_pt = .75 * (dibujo["ancho"] or dibujo["alto"])
            vista["figuras_por_fila"] = max(1, int(ANCHO_FIGURAS_CONTEO / (ancho_figura_pt + 6)))
        vista["numeros"] = []
        for ejercicio in contenido.get("ejercicios", []):
            numero = ejercicio["numero"]
            item = {"numero": numero, "letras": "" if numero is None else numero_a_letras(numero)}
            if dibujo and configuracion.get("modo", "contar") == "contar" and ejercicio.get("ajustes_figuras"):
                item["figuras"] = filas_de_figuras(dibujo, numero, ejercicio["ajustes_figuras"])
            vista["numeros"].append(item)

    elif tipo == "crucigrama":
        palabras = contenido.get("palabras", [])
        casillas, numeros = set(), {}
        ubicaciones = [u for u in contenido.get("ubicaciones", []) if 0 <= u["indice"] < len(palabras)]
        for ubicacion in ubicaciones:
            palabra = palabras[ubicacion["indice"]]["palabra"]
            df, dc = (0, 1) if ubicacion["direccion"] == "horizontal" else (1, 0)
            casillas.update((ubicacion["fila"] + i * df, ubicacion["columna"] + i * dc) for i in range(len(palabra)))
            numeros[(ubicacion["fila"], ubicacion["columna"])] = ubicacion["numero"]
        vista["celdas"] = [
            [{"numero": numeros.get((f, c), "")} if (f, c) in casillas else None for c in range(contenido.get("columnas", 0))]
            for f in range(contenido.get("filas", 0))
        ]
        vista["pistas"] = [
            (titulo, flecha, [
                {
                    "numero": u["numero"], "letras": len(item["palabra"]),
                    "imagen": dibujo_pdf(item, usuario_id, "pista", escala=escala),
                    "pista": item.get("pista", ""),
                    "inicial": item["palabra"][:1] if len(item["palabra"]) > 1 else "",
                }
                for u in ubicaciones if u["direccion"] == direccion
                for item in (palabras[u["indice"]],)
            ])
            for direccion, titulo, flecha in (("horizontal", "Horizontales", "→"), ("vertical", "Verticales", "↓"))
        ]

    elif tipo == "completar_palabras":
        vista["palabras"] = []
        for ejercicio in contenido.get("ejercicios", []):
            palabra = ejercicio["palabra"]
            inicio, fin = ejercicio["inicio"], ejercicio["fin"]
            prefijo, sufijo = (palabra[:inicio], palabra[fin:]) if inicio >= 0 else ("", "")
            vista["palabras"].append({
                "prefijo": prefijo,
                "hueco": "_" * min(8, max(3, fin - inicio + 1)),
                "sufijo": sufijo,
                "pista": ejercicio.get("pista", ""),
                "imagen": dibujo_pdf(ejercicio, usuario_id, "completar"),
            })
        ancho_palabra = max((len(p["prefijo"] + p["hueco"] + p["sufijo"]) for p in vista["palabras"]), default=0)
        ancho_pista = max((len(p["pista"]) for p in vista["palabras"]), default=0)
        vista["columnas_completar"] = 3 if ancho_palabra <= 12 and ancho_pista <= 56 else 2 if ancho_palabra <= 21 else 1

    elif tipo == "asociacion":
        parejas = {pareja["id"]: pareja for pareja in contenido.get("parejas", [])}
        derecha = [parejas[i]["derecha"] for i in contenido.get("orden_derecha", []) if i in parejas]
        vista["filas"] = list(zip([p["izquierda"] for p in contenido.get("parejas", [])], derecha))

    return vista


def generar_pdf(material, actividades, usuario_id):
    fuentes = Path(current_app.static_folder, "fonts").resolve()
    fuente_elegida = material.get("fuente") or ("carta" if material.get("letra") == "carta" else "andika")
    fuentes_sistema = (
        _fuentes_sistema_para_pdf().get(fuente_elegida, {})
        if fuente_elegida in ARCHIVOS_FUENTE_SISTEMA else {}
    )
    fuente_sistema_normal = fuentes_sistema.get("normal")
    fuente_sistema_negrita = fuentes_sistema.get("negrita")
    familia_fuente = FAMILIAS_FUENTE.get(fuente_elegida, "AndikaEscolar")
    if fuente_elegida in ARCHIVOS_FUENTE_SISTEMA:
        familia_fuente = familia_fuente if fuente_sistema_normal else "Helvetica"

    html = render_template(
        "salidas/ficha_pdf.html",
        material=material,
        parrafos_pdf=parrafos_pdf,
        filas_fichas=filas_fichas,
        ancho_actividad=ANCHO_ACTIVIDAD,
        actividades=[preparar_actividad(a, usuario_id) for a in actividades],
        fuente_normal=(fuentes / "Andika-Regular.ttf").as_posix(),
        fuente_negrita=(fuentes / "Andika-Bold.ttf").as_posix(),
        fuente_carta=(fuentes / "PlaywritePE-Regular.ttf").as_posix(),
        fuente_comic_neue=(fuentes / "ComicNeue-Regular.ttf").as_posix(),
        fuente_comic_neue_negrita=(fuentes / "ComicNeue-Bold.ttf").as_posix(),
        fuente_patrick_hand=(fuentes / "PatrickHand-Regular.ttf").as_posix(),
        fuente_delius=(fuentes / "Delius-Regular.ttf").as_posix(),
        fuente_trebuchet=(fuente_sistema_normal.as_posix()
                          if fuente_elegida == "trebuchet_ms" and fuente_sistema_normal else None),
        fuente_trebuchet_negrita=(fuente_sistema_negrita.as_posix()
                                  if fuente_elegida == "trebuchet_ms" and fuente_sistema_negrita else None),
        fuente_calibri=(fuente_sistema_normal.as_posix()
                        if fuente_elegida == "calibri" and fuente_sistema_normal else None),
        fuente_calibri_negrita=(fuente_sistema_negrita.as_posix()
                                if fuente_elegida == "calibri" and fuente_sistema_negrita else None),
        familia_fuente=familia_fuente,
        escala=ESCALAS_LETRA.get(material.get("tamano_letra"), 1),
        fondo=Path(current_app.static_folder, "img", "decoracion_hoja.png").resolve().as_posix(),
    )

    salida = BytesIO()
    opciones = {}
    if ResourceAccessPolicy:
        # Solo se leen recursos de la app, imágenes subidas y fuentes del sistema
        # cuya licencia permita incrustarlas en este PDF.
        raices_extra = {Path(current_app.config["UPLOAD_FOLDER"]).resolve()}
        for archivo_fuente in (fuente_sistema_normal, fuente_sistema_negrita):
            if archivo_fuente:
                raices_extra.add(archivo_fuente.parent.resolve())
        opciones["resource_policy"] = ResourceAccessPolicy(
            base_dir=Path(current_app.static_folder).resolve(),
            extra_roots=tuple(raices_extra),
            allow_remote=False,
        )
    resultado = pisa.CreatePDF(html, dest=salida, encoding="utf-8", **opciones)

    if resultado.err:
        raise RuntimeError("No se pudo generar el PDF del material.")

    return salida.getvalue()
