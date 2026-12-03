from app.extensions import db
# Los modelos deben estar importados antes de create_all().
from app.docente import DOCENTE_LOCAL_ID, Usuario
from app.materiales.models import Material
from app.actividades.models import Actividad

import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path

import click
from flask import current_app
from sqlalchemy.dialects.sqlite import insert


def inicializar_db():
    """Crea las tablas que todavía no existen."""
    db.create_all()
    docente_local = insert(Usuario).values(
        id=DOCENTE_LOCAL_ID, nombre="Docente local", correo="docente@instalacion.invalid",
        password_hash="!", estado="aprobado",
    ).on_conflict_do_nothing(index_elements=[Usuario.id])
    db.session.execute(docente_local)
    db.session.commit()


def registrar_db(app):
    app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///" + app.config["DATABASE"]
    db.init_app(app)

    @app.cli.command("init-db")
    def comando_inicializar_db():
        inicializar_db()
        print("Base de datos inicializada correctamente.")

    @app.cli.command("verificar-db")
    def comando_verificar_db():
        total = db.session.scalar(db.select(db.func.count(Material.id)).where(Material.usuario_id == DOCENTE_LOCAL_ID))
        print(f"Conexión correcta. Materiales locales: {total}")


    @app.cli.command("respaldar-db")
    def comando_respaldar_db():
        ruta = Path(current_app.config["DATABASE"]).resolve()

        if not ruta.is_file():
            raise click.ClickException(
                f"No existe la base de datos: {ruta}"
            )

        carpeta = Path(current_app.root_path).parent / "respaldos"
        carpeta.mkdir(parents=True, exist_ok=True)

        fecha = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
        destino = carpeta / f"{ruta.stem}_{fecha}.sqlite"

        with closing(
            sqlite3.connect(ruta.as_uri() + "?mode=ro", uri=True)
        ) as origen:
            with closing(sqlite3.connect(destino)) as copia:
                origen.backup(copia)

                integridad = [
                    fila[0]
                    for fila in copia.execute("PRAGMA integrity_check")
                ]
                relaciones = copia.execute(
                    "PRAGMA foreign_key_check"
                ).fetchall()

                if integridad != ["ok"] or relaciones:
                    raise click.ClickException(
                        "La copia se creó, pero no superó la revisión. "
                        f"Consérvala para examinarla: {destino}"
                    )

        click.echo(f"Respaldo creado: {destino}")
        click.echo("Integridad y relaciones: correctas.")
