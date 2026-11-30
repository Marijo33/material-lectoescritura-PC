from app.actividades import repository
from app.actividades.anteriores import completar_borrador, preparar_completar, preparar_lectura, texto_requerido
from app.actividades.tipos import PLANTILLAS, TIPOS_NUEVOS, preparar_borrador
from app.actividades.tipos.comunes import imagen_principal
from app.textos import revisar_texto

CONSIGNAS_SOLO_IMAGEN = {
    "palabra_imagen": ("pares", "Une cada palabra con su imagen."),
    "crucigrama": ("palabras", "Mira cada dibujo y escribe su nombre en el crucigrama."),
}

def crear_actividad(material_id, usuario_id, datos):
    tipo = datos.get("tipo")

    if not isinstance(tipo, str):
        raise ValueError("Selecciona un tipo de actividad.")

    plantillas = {
        "completar_palabras": {
            "titulo": "Completamos palabras",
            "consigna": "Escribe la parte que falta en cada palabra.",
            "configuracion": {"silabas_objetivo": ["ma", "me", "mi", "sa"]},
            "contenido": {
                "ejercicios": [
                    {"id": "e1", "palabra": "mesa", "inicio": 0, "fin": 2, "imagen": "/static/img/mesa.svg"},
                    {"id": "e2", "palabra": "casa", "inicio": 2, "fin": 4, "imagen": "/static/img/casa.svg"},
                ],
            },
            "respuestas": {},
        },
        "asociacion": {
            "titulo": "Relacionamos",
            "consigna": "Une cada elemento con su pareja.",
            "configuracion": {
                "modalidad": "texto_texto",
            },
            "contenido": {
                "parejas": [],
                "orden_derecha": [],
            },
            "respuestas": {},
        },
        "lectura_identificacion": {
            "titulo": "Leemos juntos",
            "consigna": "Lee y subraya las sílabas indicadas.",
            "configuracion": {
                "accion": "subrayar",
                "silabas_objetivo": [],
            },
            "contenido": {
                "texto": "",
            },
            "respuestas": {
                "marcas": [],
            },
        },
    }

    plantillas.update(PLANTILLAS)
    if tipo not in plantillas:
        raise ValueError("Ese tipo de actividad no está disponible.")

    return repository.insertar_actividad(
        material_id,
        usuario_id,
        tipo,
        plantillas[tipo],
    )


def listar_actividades(material_id, usuario_id):
    return repository.listar_por_material(material_id, usuario_id)


def guardar_asociacion(material_id, actividad_id, usuario_id, datos, diseno=None):
    titulo = texto_requerido(datos, "titulo", 150, revisar=True)
    consigna = texto_requerido(datos, "consigna", 500, revisar=True)

    contenido = datos.get("contenido")

    if not isinstance(contenido, dict):
        raise ValueError("El contenido de la actividad es inválido.")

    parejas = contenido.get("parejas")
    orden = contenido.get("orden_derecha")

    if not isinstance(parejas, list) or not 2 <= len(parejas) <= 30:
        raise ValueError("Agrega entre 2 y 30 parejas.")

    parejas_validas = []
    identificadores = set()
    izquierdas = set()
    derechas = set()

    for pareja in parejas:
        if not isinstance(pareja, dict):
            raise ValueError("Cada pareja debe contener dos elementos.")

        identificador = texto_requerido(pareja, "id", 80)
        izquierda = texto_requerido(pareja, "izquierda", 100)
        derecha = texto_requerido(pareja, "derecha", 100)
        revisar_texto(izquierda, "columna izquierda", 100, maximo_palabra=32)
        revisar_texto(derecha, "columna derecha", 100, maximo_palabra=32)

        if identificador in identificadores:
            raise ValueError("Hay identificadores de pareja repetidos.")

        # Primera versión: asociaciones uno a uno sin textos repetidos.
        if izquierda.casefold() in izquierdas:
            raise ValueError("Hay elementos repetidos en la columna izquierda.")

        if derecha.casefold() in derechas:
            raise ValueError("Hay elementos repetidos en la columna derecha.")

        identificadores.add(identificador)
        izquierdas.add(izquierda.casefold())
        derechas.add(derecha.casefold())

        parejas_validas.append({
            "id": identificador,
            "izquierda": izquierda,
            "derecha": derecha,
        })

    if (
        not isinstance(orden, list)
        or not all(isinstance(elemento, str) for elemento in orden)
        or len(orden) != len(parejas_validas)
        or set(orden) != identificadores
    ):
        raise ValueError(
            "La columna derecha debe contener cada elemento una sola vez."
        )

    return repository.actualizar_asociacion(
        material_id,
        actividad_id,
        usuario_id,
        titulo,
        consigna,
        {
            "parejas": parejas_validas,
            "orden_derecha": orden,
            **imagen_principal(contenido),
        },
        diseno,
    )

###########


def guardar_actividad(material_id, actividad_id, usuario_id, datos):
    # El tipo se obtiene de la BD, no se confía en un tipo enviado por el cliente.
    actividad = repository.buscar_actividad(
        material_id,
        actividad_id,
        usuario_id,
    )

    tipo = actividad["tipo"]
    opciones = datos.get("configuracion", {})
    if not isinstance(opciones, dict):
        raise ValueError("La configuración debe ser un objeto.")
    diseno = {}
    for campo, permitidos in (("ancho", ("completo", "mitad")), ("alto", ("automatico", "cuarto", "media"))):
        valor = opciones.get(campo, actividad["configuracion"].get(campo, permitidos[0]))
        if valor not in permitidos:
            raise ValueError("Selecciona un tamaño de actividad válido.")
        diseno[campo] = valor

    if tipo == "asociacion":
        return guardar_asociacion(
            material_id,
            actividad_id,
            usuario_id,
            datos,
            diseno,
        )

    incompleta = ""

    if tipo in TIPOS_NUEVOS:
        # Las actividades nuevas se pueden guardar a medias; se anota lo que falta.
        titulo, falta_titulo = texto_opcional(datos, "titulo", 150, "Escribe el título de la actividad.")
        consigna, falta_consigna = texto_opcional(datos, "consigna", 500, "Escribe la consigna de la actividad.")
        configuracion, contenido, respuestas, incompleta = preparar_borrador(tipo, datos)
        incompleta = falta_titulo or falta_consigna or incompleta
        if tipo in CONSIGNAS_SOLO_IMAGEN:
            campo, consigna_anterior = CONSIGNAS_SOLO_IMAGEN[tipo]
            if consigna == consigna_anterior and any(item.get("pista") and not item.get("imagen") for item in contenido[campo]):
                consigna = PLANTILLAS[tipo]["consigna"]
    elif tipo == "completar_palabras":
        titulo, falta_titulo = texto_opcional(datos, "titulo", 150, "Escribe el título de la actividad.")
        consigna, falta_consigna = texto_opcional(datos, "consigna", 500, "Escribe la consigna de la actividad.")
        try:
            configuracion, contenido, respuestas = preparar_completar(datos)
        except ValueError as error:
            # El formato de texto con corchetes del primer prototipo sigue siendo estricto.
            if not isinstance(datos.get("contenido"), dict):
                raise
            incompleta = str(error)
            configuracion, contenido, respuestas = completar_borrador(datos)
        incompleta = falta_titulo or falta_consigna or incompleta
    elif tipo == "lectura_identificacion":
        titulo = texto_requerido(datos, "titulo", 150, revisar=True)
        consigna = texto_requerido(datos, "consigna", 500, revisar=True)
        configuracion, contenido, respuestas = preparar_lectura(datos)
    else:
        raise ValueError("La edición de este tipo todavía no está disponible.")

    if tipo not in TIPOS_NUEVOS and isinstance(datos.get("contenido"), dict):
        contenido.update(imagen_principal(datos["contenido"]))
    configuracion.update(diseno)
    return repository.actualizar_contenido(
        material_id,
        actividad_id,
        usuario_id,
        tipo,
        titulo,
        consigna,
        configuracion,
        contenido,
        respuestas,
        incompleta,
    )


def texto_opcional(datos, campo, maximo, mensaje):
    """Devuelve el texto y, si está vacío, el aviso de lo que falta."""
    valor = datos.get(campo, "")

    if not isinstance(valor, str):
        raise ValueError(f"El campo {campo} debe ser texto.")

    valor = valor.strip()

    return revisar_texto(valor, campo, maximo, exigir_letras=True, maximo_palabra=32), "" if valor else mensaje


def eliminar_actividad(material_id, actividad_id, usuario_id):
    return repository.eliminar_actividad(
        material_id,
        actividad_id,
        usuario_id,
    )


def ordenar_actividades(material_id, usuario_id, datos):
    orden = datos.get("orden")

    if not isinstance(orden, list) or any(
        not isinstance(valor, str) or not valor.strip()
        for valor in orden
    ):
        raise ValueError(
            "Envía el orden como una lista de identificadores de actividades."
        )

    if len(orden) != len(set(orden)):
        raise ValueError(
            "La lista de actividades contiene identificadores repetidos."
        )

    return repository.ordenar_actividades(
        material_id,
        usuario_id,
        orden,
    )


def duplicar_actividad(material_id, actividad_id, usuario_id):
    return repository.duplicar_actividad(material_id, actividad_id, usuario_id)

