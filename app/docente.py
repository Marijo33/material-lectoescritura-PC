from app.extensions import db
from app.identificadores import generar_id

DOCENTE_LOCAL_ID = "67b5c4a0-a95e-4c81-a20f-f136268a7f31"


class Usuario(db.Model):
    """Registro interno para conservar el esquema de materiales e imágenes."""
    __tablename__ = "usuarios"

    __table_args__ = (
        db.CheckConstraint("rol IN ('docente', 'administrador')"),

        #1: activo 0: inactico
        db.CheckConstraint("activo IN (0, 1)"),
        db.CheckConstraint("estado IN ('pendiente', 'aprobado', 'rechazado')")
    )

    #id = db.Column(db.Integer, primary_key=True)
    id = db.Column(
        db.String(36),
        primary_key=True,
        default=generar_id,
    )
    nombre = db.Column(db.Text, nullable=False)

    correo = db.Column(
        db.Text().with_variant(db.Text(collation="NOCASE"), "sqlite"),
        nullable=False, 
        unique=True
    )

    password_hash = db.Column(db.Text, nullable=False)
    rol = db.Column(
        db.Text, 
        nullable=False, 
        default="docente", 
        server_default="docente"
    )

    estado = db.Column(
        db.Text,
        nullable= False,
        default="pendiente",
        server_default="pendiente",
    )
    activo = db.Column(
        db.Integer, 
        nullable=False, 
        default=1, 
        server_default="1"
    )
    
    creado_en = db.Column(
        db.Text, 
        nullable=False, 
        server_default=db.func.current_timestamp()
    )

    materiales = db.relationship("Material", back_populates="usuario")
