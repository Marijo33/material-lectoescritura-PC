/* Arranque del editor; las demás partes están en la carpeta editor/. */
async function cargarActividades() {
  bloquear(true);
  mensaje.textContent = "Cargando actividades...";

  try {
    const datos = await consultarApi(editor.dataset.api);
    actividades = datos.actividades;

    bloquear(false);
    dibujarBloques();

    if (actividades.length) {
      await seleccionarActividad((actividades.find(a => a.tipo === "completar_palabras") || actividades[0]).id);
    }

    mensaje.textContent = "";
  } catch (error) {
    avisar(error.message, "error");
  }
}

cargarActividades();
