from app.extensions import db
from app.materiales.models import Material
from app.actividades.models import Actividad
from sqlalchemy.orm import selectinload


def listar_por_usuario(usuario_id, papelera=False):
    consulta = db.select(Material).filter_by(usuario_id=usuario_id).options(
        selectinload(Material.actividades).load_only(
            Actividad.titulo, Actividad.consigna, Actividad.contenido,
        )
    )

    if papelera:
        consulta = consulta.where(Material.eliminado_en.is_not(None)).order_by(
            Material.eliminado_en.desc(), Material.id.desc()
        )
    else:
        consulta = consulta.filter_by(eliminado_en=None).order_by(
            Material.actualizado_en.desc(), Material.id.desc()
        )

    return [
        {
            "id": material.id,
            "titulo": material.titulo,
            "grado": material.grado,
            "materia": material.materia,
            "tema": material.tema,
            "estado": material.estado,
            "creado_en": material.creado_en,
            "actualizado_en": material.actualizado_en,
            "eliminado_en": material.eliminado_en,
            "vista_previa": {
                "titulo": material.actividades[0].titulo,
                "consigna": material.actividades[0].consigna,
                "texto": (material.actividades[0].contenido or {}).get("texto", ""),
            } if material.actividades else None,
        }
        for material in db.session.scalars(consulta)
    ]


def buscar_activo(material_id, usuario_id):
    return db.session.scalar(
        db.select(Material).filter_by(id=material_id, usuario_id=usuario_id, eliminado_en=None)
    )


def buscar_en_papelera(material_id, usuario_id):
    return db.session.scalar(
        db.select(Material)
        .filter_by(id=material_id, usuario_id=usuario_id)
        .where(Material.eliminado_en.is_not(None))
    )


def buscar_material(material_id, usuario_id):
    material = buscar_activo(material_id, usuario_id)

    return material.a_dict() if material is not None else None


def insertar_material(usuario_id, titulo, grado, materia, tema, contexto, letra, fuente, tamano_letra):
    material = Material(
        usuario_id=usuario_id,
        titulo=titulo,
        grado=grado,
        materia=materia,
        tema=tema,
        contexto=contexto,
        letra=letra,
        fuente=fuente,
        tamano_letra=tamano_letra,
    )
    db.session.add(material)
    db.session.commit()

    return material.id


def actualizar_material(material_id, usuario_id, titulo, grado, materia, tema, contexto, letra, fuente, tamano_letra):
    material = buscar_activo(material_id, usuario_id)

    if material is None:
        return None

    material.titulo = titulo
    material.grado = grado
    material.materia = materia
    material.tema = tema
    material.contexto = contexto
    if fuente is not None:
        material.letra = letra
        material.fuente = fuente
    material.tamano_letra = tamano_letra
    material.actualizado_en = db.func.current_timestamp()
    db.session.commit()

    return material.a_dict()


def mover_a_papelera(material_id, usuario_id):
    material = buscar_activo(material_id, usuario_id)

    if material is None:
        return False

    material.eliminado_en = db.func.current_timestamp()
    db.session.commit()

    return True


def restaurar_material(material_id, usuario_id):
    material = buscar_en_papelera(material_id, usuario_id)

    if material is None:
        return False

    material.eliminado_en = None
    db.session.commit()

    return True


def eliminar_material(material_id, usuario_id):
    """Borra para siempre un material que ya está en la papelera."""
    material = buscar_en_papelera(material_id, usuario_id)

    if material is None:
        return False

    db.session.delete(material)
    db.session.commit()

    return True
