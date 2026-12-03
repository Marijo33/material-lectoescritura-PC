from flask import abort, make_response, render_template
from app.docente import DOCENTE_LOCAL_ID
from app.salidas import salidas_bp

from app.actividades.repository import listar_por_material
from app.materiales.services import obtener_material
from app.salidas.pdf import cortar_palabras, generar_pdf


salidas_bp.add_app_template_filter(cortar_palabras, "cortar_palabras")


@salidas_bp.get("/materiales/<string:material_id>/pdf")
def material_pdf(material_id):

    material = obtener_material(material_id, DOCENTE_LOCAL_ID)

    if material is None:
        abort(404)

    actividades = listar_por_material(material_id, DOCENTE_LOCAL_ID)
    respuesta = make_response(generar_pdf(material, actividades, DOCENTE_LOCAL_ID))
    respuesta.headers["Content-Type"] = "application/pdf"
    respuesta.headers["Content-Disposition"] = f'inline; filename="material-{material_id}.pdf"'
    respuesta.headers["Cache-Control"] = "no-store"
    return respuesta


@salidas_bp.get("/pizarra")
def pizarra():
    respuesta = make_response(render_template("salidas/pizarra.html"))
    respuesta.headers["Cache-Control"] = "no-store"
    return respuesta
