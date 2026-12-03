/* Vista previa, modo interactivo, impresión y presentación. */
soluciones.addEventListener("change", dibujarBloques);

modoInteractivo.addEventListener("change", () => {
  if (modoInteractivo.checked && modificado) {
    modoInteractivo.checked = false;
    avisar("Guarda los cambios antes de iniciar la prueba interactiva.", "warning");
    return;
  }

  if (modoInteractivo.checked) {
    soluciones.checked = false;
  }

  soluciones.disabled = modoInteractivo.checked;

  document.body.classList.toggle("modo-prueba", modoInteractivo.checked);

  dibujarBloques();
});

let estadoAntesDeImprimir = null;

window.addEventListener("beforeprint", () => {
  if (estadoAntesDeImprimir !== null) {
    return;
  }

  estadoAntesDeImprimir = {
    interactivo: modoInteractivo.checked,
    soluciones: soluciones.checked,
  };

  // La ficha impresa contiene los ejercicios sin resolver.
  modoInteractivo.checked = false;
  soluciones.checked = false;
  document.body.classList.remove("modo-prueba");

  dibujarBloques();
});

window.addEventListener("afterprint", () => {
  if (estadoAntesDeImprimir === null) {
    return;
  }

  modoInteractivo.checked = estadoAntesDeImprimir.interactivo;
  soluciones.checked = estadoAntesDeImprimir.soluciones;
  soluciones.disabled = modoInteractivo.checked;

  document.body.classList.toggle("modo-prueba", modoInteractivo.checked);

  estadoAntesDeImprimir = null;
  dibujarBloques();
});

// Pregunta antes de seguir si alguna actividad quedó incompleta.
function seguirConIncompletas(accion) {
  const incompletas = actividades.filter((a) => a.incompleta).map((a) => a.posicion);
  if (!incompletas.length) return Promise.resolve(true);
  const cuales = incompletas.length === 1
    ? `La actividad ${incompletas[0]} está incompleta`
    : `Las actividades ${incompletas.join(", ")} están incompletas`;
  return confirmar(`${cuales}; lo que falta saldrá en blanco. ¿Quieres ${accion} igual?`, "Sí, continuar");
}

imprimirBoton.addEventListener("click", async () => {
  if (ocupado) {
    return;
  }

  if (modificado) {
    avisar("Guarda los cambios antes de exportar el PDF.", "warning");
    return;
  }

  if (!await seguirConIncompletas("descargar el PDF")) return;
  window.open(editor.dataset.pdf, "_blank");
});

$("vista-previa").addEventListener("click", () => {
  document.body.classList.toggle("modo-vista");
  $("opciones-vista").hidden = !document.body.classList.contains("modo-vista");
});

$("cerrar-vista").addEventListener("click", () => {
  document.body.classList.remove("modo-vista");
  $("opciones-vista").hidden = true;
  modoInteractivo.checked = false;
  modoInteractivo.dispatchEvent(new Event("change"));
});

const documentoCentral = $("documento-central");
let estadoAntesDePresentar = null;

function actualizarControlesPresentacion() {
  const posicion = $("presentacion-posicion");
  if (!posicion) return;
  posicion.textContent = actividades.length
    ? `Actividad ${indicePresentacion + 1} de ${actividades.length}`
    : "No hay actividades";
  $("presentacion-anterior").disabled = indicePresentacion <= 0;
  $("presentacion-siguiente").disabled = indicePresentacion >= actividades.length - 1;
}

function mostrarDiapositiva(indice) {
  if (indice < 0 || indice >= actividades.length) return;
  indicePresentacion = indice;
  dibujarBloques();
  documentoCentral.scrollTop = 0;
}

$("presentacion-anterior").addEventListener("click", () => mostrarDiapositiva(indicePresentacion - 1));
$("presentacion-siguiente").addEventListener("click", () => mostrarDiapositiva(indicePresentacion + 1));
$("presentacion-salir").addEventListener("click", () => document.exitFullscreen?.());

document.addEventListener("keydown", (evento) => {
  if (!document.body.classList.contains("modo-presentacion")) return;
  if (evento.target.closest?.("input, textarea, select")) return;

  if (["ArrowRight", "PageDown"].includes(evento.key)) {
    evento.preventDefault();
    mostrarDiapositiva(indicePresentacion + 1);
  } else if (["ArrowLeft", "PageUp"].includes(evento.key)) {
    evento.preventDefault();
    mostrarDiapositiva(indicePresentacion - 1);
  }
});

function restaurarPresentacion() {
  if (!estadoAntesDePresentar) return;
  const anterior = estadoAntesDePresentar;
  estadoAntesDePresentar = null;
  document.body.classList.remove("modo-presentacion");
  document.body.classList.toggle("modo-vista", anterior.vista);
  document.body.classList.toggle("modo-prueba", anterior.interactivo);
  $("opciones-vista").hidden = anterior.opcionesOcultas;
  modoInteractivo.checked = anterior.interactivo;
  soluciones.checked = anterior.soluciones;
  soluciones.disabled = anterior.solucionesDeshabilitadas;
  $("presentar-material").disabled = false;
  dibujarBloques();
  restaurarPosicionDelEditor(anterior.posicion);
  anterior.foco?.focus({ preventScroll: true });
}

document.addEventListener("fullscreenchange", () => {
  if (estadoAntesDePresentar && document.fullscreenElement !== documentoCentral) {
    restaurarPresentacion();
  }
});

$("presentar-material").addEventListener("click", async () => {
  if (ocupado || modificado) {
    avisar("Guarda los cambios antes de presentar.", "warning");
    return;
  }
  if (estadoAntesDePresentar) return;
  if (!await seguirConIncompletas("presentar")) return;
  if (!documentoCentral.requestFullscreen) {
    avisar("Este navegador no permite abrir la presentación en pantalla completa.", "error");
    return;
  }
  estadoAntesDePresentar = {
    vista: document.body.classList.contains("modo-vista"),
    opcionesOcultas: $("opciones-vista").hidden,
    interactivo: modoInteractivo.checked,
    soluciones: soluciones.checked,
    solucionesDeshabilitadas: soluciones.disabled,
    posicion: posicionDelEditor(),
    foco: document.activeElement,
  };
  $("presentar-material").disabled = true;
  try {
    // Se solicita desde el clic del docente para conservar la activación del navegador.
    const pantallaCompleta = documentoCentral.requestFullscreen({ navigationUI: "hide" });
    indicePresentacion = 0;
    document.body.classList.add("modo-presentacion", "modo-vista");
    $("opciones-vista").hidden = true;
    mensaje.textContent = "";
    modoInteractivo.checked = true;
    modoInteractivo.dispatchEvent(new Event("change"));
    documentoCentral.scrollTop = 0;
    await pantallaCompleta;
    documentoCentral.focus({ preventScroll: true });
  } catch (error) {
    restaurarPresentacion();
    avisar("No se pudo abrir la pantalla completa. Vuelve a pulsar Presentar.", "error");
  }
});
