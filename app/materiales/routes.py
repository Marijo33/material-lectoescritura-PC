from flask import Blueprint, request, url_for
from app.docente import DOCENTE_LOCAL_ID

from app.materiales import services


materiales_bp = Blueprint(
    "materiales",
    __name__,
    url_prefix="/api/v1/materiales",
)



@materiales_bp.get("")
def listar():
    materiales = services.listar_materiales(
        DOCENTE_LOCAL_ID,
        papelera=request.args.get("papelera") == "1",
    )

    return {"materiales": materiales}


@materiales_bp.post("")
def crear():
    datos = request.get_json(silent=True)

    if not isinstance(datos, dict):
        return {"error": "Se esperaba un objeto JSON."}, 400

    try:
        material = services.crear_material(
            DOCENTE_LOCAL_ID,
            datos,
        )
    except ValueError as error:
        return {"error": str(error)}, 400

    return {
        "mensaje": "Material creado.",
        "material": material,
        "editor_url": url_for(
            "web.editor_material",
            material_id=material["id"],
        ),
    }, 201


@materiales_bp.get("/<string:material_id>")
def detalle(material_id):
    material = services.obtener_material(
        material_id,
        DOCENTE_LOCAL_ID,
    )

    if material is None:
        return {"error": "Material no encontrado."}, 404

    return {"material": material}


@materiales_bp.put("/<string:material_id>")
def actualizar(material_id):
    datos = request.get_json(silent=True)

    if not isinstance(datos, dict):
        return {"error": "Se esperaba un objeto JSON."}, 400

    try:
        material = services.actualizar_material(
            material_id,
            DOCENTE_LOCAL_ID,
            datos,
        )
    except LookupError as error:
        return {"error": str(error)}, 404
    except ValueError as error:
        return {"error": str(error)}, 400

    return {
        "mensaje": "Datos del material guardados.",
        "material": material,
    }


@materiales_bp.delete("/<string:material_id>")
def eliminar(material_id):
    try:
        services.mover_a_papelera(material_id, DOCENTE_LOCAL_ID)
    except LookupError as error:
        return {"error": str(error)}, 404

    return {"mensaje": "Material enviado a la papelera."}


@materiales_bp.post("/<string:material_id>/restaurar")
def restaurar(material_id):
    try:
        services.restaurar_material(material_id, DOCENTE_LOCAL_ID)
    except LookupError as error:
        return {"error": str(error)}, 404

    return {"mensaje": "Material recuperado."}


@materiales_bp.delete("/<string:material_id>/definitivo")
def eliminar_definitivo(material_id):
    try:
        services.eliminar_material(material_id, DOCENTE_LOCAL_ID)
    except LookupError as error:
        return {"error": str(error)}, 404

    return {"mensaje": "Material eliminado para siempre."}
