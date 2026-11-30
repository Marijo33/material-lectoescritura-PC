from flask import Blueprint


api_bp = Blueprint(
    "api",
    __name__,
    url_prefix="/api/v1",
)


@api_bp.get("/estado")
def estado():
    return {
        "estado": "ok",
        "mensaje": "La API de lectoescritura está funcionando",
        "version": "1",
    }