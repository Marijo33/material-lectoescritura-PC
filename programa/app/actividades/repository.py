from copy import deepcopy

from app.actividades.catalog import TIPOS_RETIRADOS
from app.actividades.models import Actividad
from app.extensions import db
from app.materiales.models import Material


def comprobar_material(material_id, usuario_id):
    consulta = db.select(Material).filter_by(id=material_id, usuario_id=usuario_id, eliminado_en=None)
    material = db.session.scalar(consulta)

    if material is None:
        raise LookupError("Material no encontrado.")

    return material


def obtener_actividad(material_id, actividad_id):
    actividad = db.session.scalar(
        db.select(Actividad).filter_by(id=actividad_id, material_id=material_id)
    )

    if actividad is None:
        raise LookupError("Actividad no encontrada.")

    return actividad


def listar_por_material(material_id, usuario_id):
    material = comprobar_material(material_id, usuario_id)
    return [actividad.a_dict() for actividad in material.actividades]


def insertar_actividad(material_id, usuario_id, tipo, plantilla):
    material = comprobar_material(material_id, usuario_id)

    # La posición se calcula dentro del mismo INSERT para no repetirla
    # si se crean dos actividades a la vez.
    siguiente = (
        db.select(db.func.coalesce(db.func.max(Actividad.posicion), 0) + 1)
        .where(Actividad.material_id == material_id)
        .scalar_subquery()
    )

    actividad = Actividad(
        material_id=material_id,
        tipo=tipo,
        posicion=siguiente,
        titulo=plantilla["titulo"],
        consigna=plantilla["consigna"],
        configuracion=plantilla["configuracion"],
        contenido=plantilla["contenido"],
        respuestas=plantilla["respuestas"],
    )
    db.session.add(actividad)
    material.registrar_modificacion()
    db.session.commit()

    return actividad.a_dict()


def actualizar_asociacion(
    material_id,
    actividad_id,
    usuario_id,
    titulo,
    consigna,
    contenido,
    diseno=None,
):
    material = comprobar_material(material_id, usuario_id)
    actividad = obtener_actividad(material_id, actividad_id)

    if actividad.tipo != "asociacion":
        raise ValueError("Esta operación corresponde a una asociación.")

    actividad.titulo = titulo
    actividad.consigna = consigna
    actividad.contenido = contenido
    if diseno is not None:
        actividad.configuracion = {**actividad.configuracion, **diseno}
    actividad.requiere_revision = 1
    actividad.actualizado_en = db.func.current_timestamp()
    material.registrar_modificacion()
    db.session.commit()

    return actividad.a_dict()


def buscar_actividad(material_id, actividad_id, usuario_id):
    comprobar_material(material_id, usuario_id)
    return obtener_actividad(material_id, actividad_id).a_dict()


def actualizar_contenido(
    material_id,
    actividad_id,
    usuario_id,
    tipo,
    titulo,
    consigna,
    configuracion,
    contenido,
    respuestas,
    incompleta="",
):
    material = comprobar_material(material_id, usuario_id)
    actividad = obtener_actividad(material_id, actividad_id)

    if actividad.tipo != tipo:
        raise LookupError("Actividad no encontrada.")

    actividad.titulo = titulo
    actividad.consigna = consigna
    actividad.configuracion = configuracion
    actividad.contenido = contenido
    actividad.respuestas = respuestas
    actividad.incompleta = incompleta
    actividad.requiere_revision = 1
    actividad.actualizado_en = db.func.current_timestamp()
    material.registrar_modificacion()
    db.session.commit()

    return actividad.a_dict()


def reordenar(actividades):
    # Primero se mueven todas por encima de las posiciones actuales y luego
    # se asignan las definitivas; así nunca se repite (material_id, posicion).
    desplazamiento = len(actividades) + max(a.posicion for a in actividades)

    for indice, actividad in enumerate(actividades, start=1):
        actividad.posicion = desplazamiento + indice
    db.session.flush()

    for indice, actividad in enumerate(actividades, start=1):
        actividad.posicion = indice
        actividad.actualizado_en = db.func.current_timestamp()
    db.session.flush()


def eliminar_actividad(material_id, actividad_id, usuario_id):
    material = comprobar_material(material_id, usuario_id)
    actividad = obtener_actividad(material_id, actividad_id)

    material.actividades.remove(actividad)
    db.session.flush()

    if material.actividades:
        reordenar(list(material.actividades))

    material.registrar_modificacion()
    db.session.commit()

    return [restante.a_dict() for restante in material.actividades]


def ordenar_actividades(material_id, usuario_id, orden):
    material = comprobar_material(material_id, usuario_id)
    actuales = {actividad.id: actividad for actividad in material.actividades}

    if sorted(orden) != sorted(actuales):
        raise ValueError("El orden debe incluir cada actividad del material una sola vez.")

    reordenar([actuales[actividad_id] for actividad_id in orden])
    material.registrar_modificacion()
    db.session.commit()

    return [actividad.a_dict() for actividad in material.actividades]


def duplicar_actividad(material_id, actividad_id, usuario_id):
    material = comprobar_material(material_id, usuario_id)
    original = obtener_actividad(material_id, actividad_id)
    if original.tipo in TIPOS_RETIRADOS:
        raise ValueError("Este tipo de actividad ya no se puede duplicar.")
    actividades = list(material.actividades)

    copia = Actividad(
        material_id=material_id,
        tipo=original.tipo,
        posicion=max(a.posicion for a in actividades) + 1,
        titulo=original.titulo,
        consigna=original.consigna,
        configuracion=deepcopy(original.configuracion),
        contenido=deepcopy(original.contenido),
        respuestas=deepcopy(original.respuestas),
        incompleta=original.incompleta,
    )
    db.session.add(copia)
    db.session.flush()

    # La copia queda justo después de la original.
    actividades.insert(actividades.index(original) + 1, copia)
    reordenar(actividades)
    material.registrar_modificacion()
    db.session.commit()

    return copia.a_dict(), [actividad.a_dict() for actividad in material.actividades]
