import json
import time
from http.client import HTTPException
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import click
from flask import current_app


GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MAX_BYTES_RESPUESTA = 1_000_000


class ErrorIA(Exception):
    pass


def esquema_estricto(esquema):
    """Cierra los objetos del esquema sin alterar las definiciones del catálogo."""
    if isinstance(esquema, list):
        return [esquema_estricto(elemento) for elemento in esquema]
    if not isinstance(esquema, dict):
        return esquema

    resultado = {campo: esquema_estricto(valor) for campo, valor in esquema.items()}
    if resultado.get("type") == "object":
        resultado["additionalProperties"] = False
    return resultado


def _mensaje_acceso_denegado(error):
    mensaje = "La solicitud a Groq recibió HTTP 403. Comprueba el acceso desde la red del servidor."
    try:
        contenido = error.read(4096)
    except (OSError, HTTPException):
        return mensaje

    if b"error code: 1010" in contenido.lower():
        return "Cloudflare bloqueó la solicitud a Groq (HTTP 403, código 1010)."

    try:
        codigo = json.loads(contenido)["error"]["code"]
    except (ValueError, KeyError, TypeError):
        return mensaje
    if codigo == "model_permission_blocked_project":
        return "Groq bloqueó el modelo en el proyecto de la clave. Revisa los permisos del modelo."
    if codigo == "model_permission_blocked_org":
        return "Groq bloqueó el modelo en la organización. Revisa los permisos del modelo."
    return mensaje


def consultar_groq(mensajes, esquema):
    config = current_app.config
    clave = config["GROQ_API_KEY"]
    if not clave:
        raise ErrorIA("Configura GROQ_API_KEY en instance/config.py para usar Groq. Puedes seguir editando a mano.")

    cuerpo = {
        "model": config["GROQ_MODEL"],
        "messages": mensajes,
        "stream": False,
        "temperature": 0.3,
        "max_completion_tokens": 4096,
        "response_format": {
            "type": "json_schema",
            "json_schema": {
                "name": "propuesta_actividad",
                "strict": True,
                "schema": esquema_estricto(esquema),
            },
        },
    }
    solicitud = Request(
        GROQ_URL,
        data=json.dumps(cuerpo).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {clave}",
            "User-Agent": "PG-V4/1.0",
        },
        method="POST",
    )

    try:
        with urlopen(solicitud, timeout=config["GROQ_TIMEOUT"]) as respuesta:
            contenido = respuesta.read(MAX_BYTES_RESPUESTA + 1)
    except HTTPError as error:
        with error:
            if error.code == 403:
                raise ErrorIA(_mensaje_acceso_denegado(error)) from error
        mensajes_http = {
            401: "Groq rechazó la clave de API. Revisa GROQ_API_KEY en el servidor.",
            404: "Groq no encontró el modelo configurado. Revisa GROQ_MODEL.",
            429: "Se alcanzó el límite de uso de Groq. Espera un momento o revisa la cuota.",
        }
        raise ErrorIA(mensajes_http.get(error.code, f"Groq respondió con un error HTTP {error.code}.")) from error
    except (TimeoutError, URLError) as error:
        if isinstance(error, TimeoutError) or isinstance(error.reason, TimeoutError):
            raise ErrorIA("Groq tardó demasiado en responder. Prueba una solicitud más breve.") from error
        raise ErrorIA("No se pudo conectar con Groq. Puedes seguir editando a mano.") from error

    if len(contenido) > MAX_BYTES_RESPUESTA:
        raise ErrorIA("La respuesta de Groq superó el tamaño permitido.")

    try:
        eleccion = json.loads(contenido)["choices"][0]
        motivo = eleccion["finish_reason"]
        if motivo == "length":
            raise ErrorIA("Groq agotó el límite de generación. Solicita menos ejercicios o un texto más breve.")
        if motivo != "stop":
            raise ErrorIA("Groq no completó la propuesta. Intenta generar nuevamente.")
        propuesta = json.loads(eleccion["message"]["content"])
        if not isinstance(propuesta, dict):
            raise ValueError()
        return propuesta
    except (ValueError, KeyError, TypeError, IndexError) as error:
        raise ErrorIA("Groq no devolvió una propuesta JSON válida. Intenta generar nuevamente.") from error


def registrar_comandos_ia(app):
    @app.cli.command("verificar-ia")
    def comando_verificar_ia():
        """Comprueba la conexión con Groq y el modelo configurado."""
        click.echo(f"Modelo configurado: {app.config['GROQ_MODEL']}")
        esquema = {
            "type": "object",
            "properties": {"saludo": {"type": "string"}},
            "required": ["saludo"],
        }
        inicio = time.perf_counter()
        try:
            propuesta = consultar_groq(
                [{"role": "user", "content": "Escribe un saludo corto en español para niños de primer grado."}],
                esquema,
            )
        except ErrorIA as error:
            raise click.ClickException(str(error)) from error

        saludo = propuesta.get("saludo")
        if not isinstance(saludo, str) or not saludo.strip():
            raise click.ClickException("Groq no devolvió el saludo esperado.")
        click.echo(f"Respuesta de prueba ({time.perf_counter() - inicio:.1f} s): {saludo}")
        click.echo("La IA está lista para usarse desde el editor.")
