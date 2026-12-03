"""Convierte ilustraciones locales en dibujos para colorear."""
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree

from PIL import Image, ImageChops, ImageFilter, ImageOps


SVG = "http://www.w3.org/2000/svg"
ElementTree.register_namespace("", SVG)
FORMAS = {"circle", "ellipse", "line", "path", "polygon", "polyline", "rect"}


def _contorno_svg(ruta):
    raiz = ElementTree.parse(ruta).getroot()

    def dibujar(elemento, relleno, trazo):
        relleno = elemento.get("fill", relleno)
        trazo = elemento.get("stroke", trazo)
        if elemento.tag.removeprefix(f"{{{SVG}}}") in FORMAS:
            # Conserva detalles oscuros sin trazo, como las pupilas de los dibujos.
            detalle = trazo == "none" and relleno.startswith("#") and len(relleno) == 7 and all(
                int(relleno[i:i + 2], 16) < 96 for i in (1, 3, 5)
            )
            if detalle:
                elemento.set("fill", "#000")
            else:
                elemento.set("fill", "none" if relleno == "none" else "#fff")
                elemento.set("stroke", "#000" if trazo != "none" or relleno != "none" else "none")
                if trazo == "none" and relleno != "none":
                    elemento.set("stroke-width", "1.6")
        for hijo in elemento:
            dibujar(hijo, relleno, trazo)

    dibujar(raiz, "none", "none")
    return ElementTree.tostring(raiz, encoding="utf-8"), "image/svg+xml"


def _contorno_raster(ruta):
    with Image.open(ruta) as imagen:
        if imagen.width * imagen.height > 40_000_000:
            raise ValueError("La imagen es demasiado grande.")
        imagen.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
        capa = ImageOps.exif_transpose(imagen).convert("RGBA")

    fondo = Image.new("RGB", capa.size, "white")
    fondo.paste(capa, mask=capa.getchannel("A"))
    suave = ImageOps.expand(fondo, border=3, fill="white").filter(ImageFilter.GaussianBlur(1))
    rojo, verde, azul = (canal.filter(ImageFilter.FIND_EDGES) for canal in suave.split())
    bordes = ImageChops.lighter(ImageChops.lighter(rojo, verde), azul)
    lineas = ImageOps.crop(bordes, 3).point([255] * 28 + [0] * 228)
    lineas = lineas.filter(ImageFilter.MinFilter(3)).convert("1", dither=Image.Dither.NONE)
    salida = BytesIO()
    lineas.save(salida, format="PNG")
    return salida.getvalue(), "image/png"


@lru_cache(maxsize=64)
def _convertir(ruta, modificacion):
    return _contorno_svg(ruta) if ruta.suffix == ".svg" else _contorno_raster(ruta)


def para_colorear(ruta):
    """Devuelve los bytes y el tipo MIME, si la ilustración se puede leer."""
    ruta = Path(ruta)
    try:
        return _convertir(ruta, ruta.stat().st_mtime_ns)
    except (OSError, ValueError, ElementTree.ParseError, Image.DecompressionBombError):
        return None


