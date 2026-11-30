import json
import sqlite3
from contextlib import closing

from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import event
from sqlalchemy.engine import Engine

db = SQLAlchemy(
    engine_options={
        "json_serializer": lambda valor: json.dumps(valor, ensure_ascii=False),
    }
)


@event.listens_for(Engine, "connect")
def activar_claves_foraneas(conexion, registro):
    # SQLite las desactiva por defecto en cada conexión nueva.
    if isinstance(conexion, sqlite3.Connection):
        with closing(conexion.cursor()) as cursor:
            cursor.execute("PRAGMA foreign_keys = ON")
