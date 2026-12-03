from flask import Blueprint, request
from app.docente import DOCENTE_LOCAL_ID

from app.actividades import services

from app.ia.client import ErrorIA
from app.ia.services import generar_propuesta


actividades_bp = Blueprint(
    "actividades",
    __name__,
    url_prefix="/api/v1/materiales",
)



@actividades_bp.get("/<string:material_id>/actividades")
def listar(material_id):
    try:
        actividades = services.listar_actividades(
            material_id,
            DOCENTE_LOCAL_ID,
        )
    except LookupError as error:
        return {"error": str(error)}, 404

    return {"actividades": actividades}


@actividades_bp.post("/<string:material_id>/actividades")
def crear(material_id):
    datos = request.get_json(silent=True)

    if not isinstance(datos, dict):
        return {"error": "Se esperaba un objeto JSON."}, 400

    try:
        actividad = services.crear_actividad(
            material_id,
            DOCENTE_LOCAL_ID,
            datos,
        )
    except LookupError as error:
        return {"error": str(error)}, 404
    except ValueError as error:
        return {"error": str(error)}, 400

    return {
        "mensaje": "Actividad agregada.",
        "actividad": actividad,
    }, 201

###############
@actividades_bp.put(
    "/<string:material_id>/actividades/<string:actividad_id>"
)
def actualizar(material_id, actividad_id):
    datos = request.get_json(silent=True)

    if not isinstance(datos, dict):
        return {"error": "Se esperaba un objeto JSON."}, 400

    try:
        actividad = services.guardar_actividad(
            material_id,
            actividad_id,
            DOCENTE_LOCAL_ID,
            datos,
        )
    except LookupError as error:
        return {"error": str(error)}, 404
    except ValueError as error:
        return {"error": str(error)}, 400

    return {
        "mensaje": "Actividad guardada.",
        "actividad": actividad,
    }


#########################
@actividades_bp.post(
    "/<string:material_id>/actividades/<string:actividad_id>/propuesta-ia"
)
def propuesta_ia(material_id, actividad_id):
    datos = request.get_json(silent=True)

    if not isinstance(datos, dict):
        return {"error": "Se esperaba un objeto JSON."}, 400

    try:
        propuesta = generar_propuesta(
            material_id,
            actividad_id,
            DOCENTE_LOCAL_ID,
            datos,
        )
    except LookupError as error:
        return {"error": str(error)}, 404
    except ValueError as error:
        return {"error": str(error)}, 400
    except ErrorIA as error:
        return {"error": str(error)}, 502

    return {"propuesta": propuesta}

@actividades_bp.delete(
    "/<string:material_id>/actividades/<string:actividad_id>"
)
def eliminar(material_id, actividad_id):
    try:
        actividades = services.eliminar_actividad(
            material_id,
            actividad_id,
            DOCENTE_LOCAL_ID,
        )
    except LookupError as error:
        return {"error": str(error)}, 404

    return {
        "mensaje": "Actividad eliminada.",
        "actividades": actividades,
    }

@actividades_bp.put("/<string:material_id>/actividades/orden")
def ordenar(material_id):
    datos = request.get_json(silent=True)

    if not isinstance(datos, dict):
        return {"error": "Se esperaba un objeto JSON."}, 400

    try:
        actividades = services.ordenar_actividades(
            material_id,
            DOCENTE_LOCAL_ID,
            datos,
        )
    except LookupError as error:
        return {"error": str(error)}, 404
    except ValueError as error:
        return {"error": str(error)}, 400

    return {
        "mensaje": "Orden actualizado.",
        "actividades": actividades,
    }


@actividades_bp.post(
    "/<string:material_id>/actividades/<string:actividad_id>/duplicar"
)
def duplicar(material_id, actividad_id):
    try:
        actividad, actividades = services.duplicar_actividad(
            material_id,
            actividad_id,
            DOCENTE_LOCAL_ID,
        )
    except LookupError as error:
        return {"error": str(error)}, 404
    except ValueError as error:
        return {"error": str(error)}, 400

    return {
        "mensaje": "Actividad duplicada.",
        "actividad": actividad,
        "actividades": actividades,
    }, 201
