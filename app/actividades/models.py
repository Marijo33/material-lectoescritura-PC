from app.extensions import db

from app.identificadores import generar_id

TIPOS = (
    "completar_palabras",
    "asociacion",
    "ordenar_silabas",
    "lectura_identificacion",
    "lectura_breve",
    "seleccion_multiple",
    "identificacion_texto",
    "palabra_imagen",
    "verdadero_falso",
    "respuesta_corta",
    "ordenar_palabras",
    "sopa_letras",
    "caligrafia",
    "operaciones",
    "conteo_numeros",
    "crucigrama",
)


class Actividad(db.Model):
    __tablename__ = "actividades"
    __table_args__ = (
        db.CheckConstraint("tipo IN (" + ", ".join(f"'{tipo}'" for tipo in TIPOS) + ")"),
        db.CheckConstraint("posicion >= 1"),
        db.CheckConstraint("requiere_revision IN (0, 1)"),
        db.UniqueConstraint("material_id", "posicion"),
    )

    id = db.Column(
        db.String(36),
        primary_key=True,
        default=generar_id,
    )
    material_id = db.Column(
        db.String(36),
        db.ForeignKey("materiales.id", ondelete="CASCADE"),
        nullable=False,
    )
    tipo = db.Column(db.Text, nullable=False)
    posicion = db.Column(db.Integer, nullable=False)
    titulo = db.Column(db.Text, nullable=False)
    consigna = db.Column(db.Text, nullable=False, default="", server_default=db.text("''"))
    configuracion = db.Column("configuracion_json", db.JSON, nullable=False, default=dict, server_default="{}")
    contenido = db.Column("contenido_json", db.JSON, nullable=False, default=dict, server_default="{}")
    respuestas = db.Column("respuestas_json", db.JSON, nullable=False, default=dict, server_default="{}")
    requiere_revision = db.Column(db.Integer, nullable=False, default=1, server_default="1")
   
    incompleta = db.Column(db.Text, nullable=False, default="", server_default=db.text("''"))
    creado_en = db.Column(db.Text, nullable=False, server_default=db.func.current_timestamp())
    actualizado_en = db.Column(db.Text, nullable=False, server_default=db.func.current_timestamp())

    material = db.relationship("Material", back_populates="actividades")

    def a_dict(self):
        return {
            "id": self.id,
            "material_id": self.material_id,
            "tipo": self.tipo,
            "posicion": self.posicion,
            "titulo": self.titulo,
            "consigna": self.consigna,
            "configuracion": self.configuracion,
            "contenido": self.contenido,
            "respuestas": self.respuestas,
            "requiere_revision": bool(self.requiere_revision),
            "incompleta": self.incompleta,
            "creado_en": self.creado_en,
            "actualizado_en": self.actualizado_en,
        }
