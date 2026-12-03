from app.extensions import db
from app.identificadores import generar_id

GRADO_POR_DEFECTO = "1.º de primaria"
FUENTE_POR_DEFECTO = "trebuchet_ms"
MATERIAS = ("lenguaje", "matematica")
LETRAS = ("imprenta", "carta")
FUENTES = (
    "andika", "comic_neue", "patrick_hand", "delius", "carta",
    "trebuchet_ms", "calibri",
)
TAMANOS_LETRA = ("pequena", "normal", "grande")


class Material(db.Model):
    __tablename__ = "materiales"
    __table_args__ = (
        db.CheckConstraint("length(trim(titulo)) BETWEEN 1 AND 150"),
        db.CheckConstraint("estado IN ('borrador', 'revisado')"),
        db.CheckConstraint("materia IN ('lenguaje', 'matematica')"),
        db.CheckConstraint("letra IN ('imprenta', 'carta')"),
        db.CheckConstraint("tamano_letra IN ('pequena', 'normal', 'grande')"),
        db.Index("idx_materiales_usuario", "usuario_id"),
    )

    #id = db.Column(db.Integer, primary_key=True)
    id = db.Column(
        db.String(36),
        primary_key=True,
        default=generar_id,
    )
    #usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id"), nullable=False)
    usuario_id = db.Column(db.String(36), db.ForeignKey("usuarios.id"), nullable=False)
    titulo = db.Column(db.Text, nullable=False)
    grado = db.Column(db.Text, nullable=False, default=GRADO_POR_DEFECTO, server_default=GRADO_POR_DEFECTO)
    materia = db.Column(db.Text, nullable=False, default="lenguaje", server_default="lenguaje")
    tema = db.Column(db.Text, nullable=False, default="", server_default=db.text("''"))
    contexto = db.Column(db.Text, nullable=False, default="", server_default=db.text("''"))
    letra = db.Column(db.Text, nullable=False, default="imprenta", server_default="imprenta")
    fuente = db.Column(db.Text, nullable=False, default=FUENTE_POR_DEFECTO, server_default=FUENTE_POR_DEFECTO)
    tamano_letra = db.Column(db.Text, nullable=False, default="normal", server_default="normal")
    # Columna histórica, conservada para compatibilidad con las bases instaladas.
    estado = db.Column(db.Text, nullable=False, server_default="borrador")
    creado_en = db.Column(db.Text, nullable=False, server_default=db.func.current_timestamp())
    actualizado_en = db.Column(db.Text, nullable=False, server_default=db.func.current_timestamp())
    eliminado_en = db.Column(db.Text)

    usuario = db.relationship("Usuario", back_populates="materiales")
    
    actividades = db.relationship(
        "Actividad",
        back_populates="material",
        order_by="(Actividad.posicion, Actividad.id)",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def a_dict(self):
        return {
            "id": self.id,
            "usuario_id": self.usuario_id,
            "titulo": self.titulo,
            "grado": self.grado,
            "materia": self.materia,
            "tema": self.tema,
            "contexto": self.contexto,
            "letra": self.letra,
            "fuente": self.fuente,
            "tamano_letra": self.tamano_letra,
            "creado_en": self.creado_en,
            "actualizado_en": self.actualizado_en,
            "eliminado_en": self.eliminado_en,
        }

    def registrar_modificacion(self):
        self.actualizado_en = db.func.current_timestamp()
