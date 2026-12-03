"""Catálogo de actividades organizado por materia y familia."""

TIPOS_RETIRADOS = frozenset({"caligrafia"})

CATALOGO_ACTIVIDADES = (
    {"materia": "lenguaje", "familia": "lectura", "nombre": "Lectura", "actividad": "Lectura breve",
     "icono": "book", "tipo": "lectura_breve"},
    {"materia": "lenguaje", "familia": "comprension", "nombre": "Comprensión", "actividad": "Selección múltiple",
     "icono": "file", "tipo": "seleccion_multiple"},
    {"materia": "lenguaje", "familia": "comprension", "nombre": "Comprensión", "actividad": "Verdadero o falso",
     "icono": "check", "tipo": "verdadero_falso"},
    {"materia": "lenguaje", "familia": "comprension", "nombre": "Comprensión", "actividad": "Respuesta corta",
     "icono": "lines", "tipo": "respuesta_corta"},
    {"materia": "lenguaje", "familia": "identificacion", "nombre": "Identificación", "actividad": "Identificación en texto",
     "icono": "blank", "tipo": "identificacion_texto", "descripcion": "Marcar, encerrar, subrayar o colorear."},
    {"materia": "lenguaje", "familia": "formacion_ordenamiento", "nombre": "Formación y ordenamiento",
     "actividad": "Ordenar sílabas", "icono": "syllables", "tipo": "ordenar_silabas"},
    {"materia": "lenguaje", "familia": "formacion_ordenamiento", "nombre": "Formación y ordenamiento",
     "actividad": "Ordenar palabras", "icono": "sort", "tipo": "ordenar_palabras"},
    {"materia": "lenguaje", "familia": "asociacion", "nombre": "Asociación", "actividad": "Relacionar palabras",
     "icono": "match", "tipo": "palabra_imagen"},
    {"materia": "lenguaje", "familia": "completar", "nombre": "Completado", "actividad": "Completar palabras",
     "icono": "puzzle", "tipo": "completar_palabras"},
    {"materia": "lenguaje", "familia": "juegos", "nombre": "Juegos", "actividad": "Sopa de letras",
     "icono": "grid", "tipo": "sopa_letras"},
    {"materia": "lenguaje", "familia": "juegos", "nombre": "Juegos", "actividad": "Crucigrama",
     "icono": "crossword", "tipo": "crucigrama", "descripcion": "Resuelve pistas escritas o ilustradas."},
    {"materia": "matematica", "familia": "operaciones", "nombre": "Operaciones",
     "actividad": "Suma, resta, multiplicación y división", "icono": "plus", "tipo": "operaciones"},
    {"materia": "matematica", "familia": "numeros", "nombre": "Números", "actividad": "Contar y leer números",
     "icono": "abacus", "tipo": "conteo_numeros", "descripcion": "Cuenta figuras o escribe números en letras."},
)

MATERIAS_CATALOGO = (("lenguaje", "Lenguaje"), ("matematica", "Matemática"))
