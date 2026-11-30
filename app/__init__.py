import os
from pathlib import Path

from flask import Flask, abort, render_template, request
from flask_wtf.csrf import CSRFError, CSRFProtect

from app.db import registrar_db

from app.extensions import db


csrf = CSRFProtect()


def create_app(test_config=None):
    carpeta_proyecto = Path(__file__).resolve().parent.parent
    carpeta_instance = carpeta_proyecto / "instance"
    carpeta_instance.mkdir(parents=True, exist_ok=True)

    app = Flask(
        __name__,
        instance_relative_config=True,
        instance_path=str(carpeta_instance),
    )

    app.config.from_mapping(
        DATABASE=str(carpeta_instance / "lectoescritura.sqlite"),
        SESSION_COOKIE_NAME="pg_instalable",
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        TRUSTED_HOSTS=["127.0.0.1", "localhost"],
        MAX_CONTENT_LENGTH=6 * 1024 * 1024,
        UPLOAD_FOLDER=str(carpeta_instance / "uploads"),
        GROQ_API_KEY="",
        GROQ_MODEL=os.environ.get("GROQ_MODEL", "").strip() or "openai/gpt-oss-20b",
        GROQ_TIMEOUT=45,
    )

    # Configuración privada de esta instalación, incluido Groq si se usa.
    app.config.from_pyfile("config.py", silent=True)
    app.config["GROQ_API_KEY"] = (
        app.config["GROQ_API_KEY"].strip() or os.environ.get("GROQ_API_KEY", "").strip()
    )
    if test_config:
        app.config.update(test_config)

    if not app.config.get("SECRET_KEY"):
        raise RuntimeError("Falta la clave local. Ejecuta instalar.ps1.")

    @app.before_request
    def limitar_acceso_local():
        if request.remote_addr != "127.0.0.1":
            abort(403)

    registrar_db(app)
    csrf.init_app(app)

    # Compatibilidad con bases SQLite de instalaciones anteriores.
    from app.materiales.migration import migrar_fuente
    migrar_fuente(app.config["DATABASE"])

    from app.ia.client import registrar_comandos_ia
    registrar_comandos_ia(app)

    """ Migraciones manuales
    from app.actividades.migration import migrar_grado, migrar_incompleta, migrar_letra, migrar_materia, migrar_papelera, migrar_tipos
    migrar_tipos(app.config["DATABASE"])
    migrar_grado(app.config["DATABASE"])
    migrar_materia(app.config["DATABASE"])
    migrar_papelera(app.config["DATABASE"])
    migrar_incompleta(app.config["DATABASE"])
    migrar_letra(app.config["DATABASE"])
    """

    from app.web.routes import web_bp
    from app.api.routes import api_bp

    from app.materiales.routes import materiales_bp

    from app.actividades.routes import actividades_bp

    app.register_blueprint(web_bp)
    app.register_blueprint(api_bp)

    app.register_blueprint(materiales_bp)

    app.register_blueprint(actividades_bp)
    from app.actividades.images import imagenes_bp
    app.register_blueprint(imagenes_bp)
    from app.salidas import routes, salidas_bp
    app.register_blueprint(salidas_bp)

    @app.errorhandler(404)
    def no_encontrado(error):
        if request.path.startswith("/api/"):
            return {"error": "No encontrado."}, 404
        return render_template("error.html"), 404

    @app.errorhandler(413)
    def archivo_demasiado_grande(error):
        return {"error": "El archivo es demasiado grande. Usa una imagen de hasta 5 MB."}, 413

    @app.errorhandler(CSRFError)
    def error_csrf(error):
        return {
            "error": "La validación del formulario caducó o es inválida. "
                     "Recarga la página e inténtalo de nuevo."
        }, 400

    @app.errorhandler(500)
    def error_interno(error):
        # Lo que no llegó a confirmarse se descarta; lo guardado antes no cambia.
        db.session.rollback()
        texto = (
            "No se pudo completar la operación. Lo que ya estaba guardado "
            "no cambió; inténtalo de nuevo."
        )
        if request.path.startswith("/api/"):
            return {"error": texto}, 500
        return texto, 500

    @app.after_request
    def cabeceras_de_seguridad(respuesta):
        respuesta.headers.setdefault("X-Content-Type-Options", "nosniff")
        respuesta.headers.setdefault("Referrer-Policy", "same-origin")
        respuesta.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
            "object-src 'none'; base-uri 'self'; form-action 'self'; "
            "frame-ancestors 'none'",
        )
        return respuesta

    @app.after_request
    def evitar_cache_privada(respuesta):
        if (
            request.path.startswith("/api/v1/")
            or request.blueprint == "salidas"
            or request.endpoint in {
                "web.mis_materiales",
                "web.editor_material",
            }
        ):
            respuesta.headers["Cache-Control"] = "no-store"

        return respuesta

    return app
