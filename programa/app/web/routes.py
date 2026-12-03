from flask import Blueprint, abort, render_template
from app.docente import DOCENTE_LOCAL_ID
from app.ia.sugerencias import CANTIDADES, SUGERENCIAS
from app.materiales.models import FUENTE_POR_DEFECTO
from app.materiales.services import obtener_material
from app.actividades.catalog import CATALOGO_ACTIVIDADES, MATERIAS_CATALOGO, TIPOS_RETIRADOS
from app.actividades.tipos.comunes import BIBLIOTECA

web_bp = Blueprint("web", __name__)


@web_bp.get("/")
def inicio():
    return render_template("inicio.html", catalogo=CATALOGO_ACTIVIDADES, materias=MATERIAS_CATALOGO)


@web_bp.get("/materiales", strict_slashes=False)
def mis_materiales():
    return render_template("materiales/lista.html", fuente_por_defecto=FUENTE_POR_DEFECTO)


@web_bp.get("/materiales/<string:material_id>/editor")
def editor_material(material_id):
    material = obtener_material(
        material_id,
        DOCENTE_LOCAL_ID,
    )

    if material is None:
        abort(404)

    return render_template(
        "materiales/editor.html",
        material=material,
        catalogo_actividades=CATALOGO_ACTIVIDADES,
        tipos_retirados=sorted(TIPOS_RETIRADOS),
        dibujos_palabras=dict(BIBLIOTECA),
        materias_catalogo=MATERIAS_CATALOGO,
        tipos_ia_por_tema=list(SUGERENCIAS),
        cantidades_ia={tipo: opciones[1:] for tipo, opciones in CANTIDADES.items()},
    )
