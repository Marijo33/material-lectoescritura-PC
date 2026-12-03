/* Panel de configuración: seleccionar, editar y guardar una actividad. */
function bloquear(valor) {
  ocupado = valor;
  campos.disabled = valor;
  actualizarBotonesGuardar();

  document
    .querySelectorAll("#catalogo button, #bloques button")
    .forEach((boton) => {
      boton.disabled = valor || boton.classList.contains("unavailable");
    });
}

// Guardar solo está disponible cuando hay algo nuevo que guardar.
function actualizarBotonesGuardar() {
  const desactivado = ocupado || !borrador || !modificado;
  $("guardar-material").disabled = desactivado;
  const botonFormulario = formulario.querySelector?.('button[type="submit"]');
  if (botonFormulario) botonFormulario.disabled = desactivado;
}

function mostrarEstadoGuardado(texto = "", error = false) {
  const estado = $("estado-guardado");
  if (!estado) return;

  if (!texto) {
    texto = modificado ? "Cambios sin guardar" : "Todo guardado";
  }

  estado.textContent = texto;
  actualizarBotonesGuardar();
  estado.classList.toggle("pendiente", modificado && !error);
  estado.classList.toggle("con-error", error);
}

function sincronizarBorrador() {
  borrador.titulo = tituloInput.value;
  borrador.consigna = consignaInput.value;
  window.ActividadesNuevas.validar(borrador);
  borrador.configuracion.ancho = $("actividad-ancho").value || "completo";
  borrador.configuracion.alto = $("actividad-alto").value || "automatico";
}

function llenarFormulario() {
  $("actividad-ancho").value = borrador.configuracion.ancho || "completo";
  $("actividad-alto").value = borrador.configuracion.alto || "automatico";
  const tipo = window.ActividadesNuevas.nombres[borrador.tipo];
  if (tipo) {
    $("tipo-actividad").textContent = tipo[0];
    $("ayuda-configuracion").textContent = tipo[1];
    $("icono-actividad").replaceChildren(icono(tipo[2]));
  }
  document.querySelector(".settings-panel").dataset.tipo = borrador.tipo;
  const pasos = window.ActividadesNuevas.pasos?.[borrador.tipo];
  const listaPasos = $("pasos-actividad");
  if (listaPasos && pasos) {
    listaPasos.replaceChildren(...pasos.map((paso) => {
      const elemento = document.createElement("li");
      elemento.textContent = paso;
      return elemento;
    }));
  }
  if (listaPasos) listaPasos.hidden = !pasos;
  tituloInput.value = borrador.titulo;
  consignaInput.value = borrador.consigna;
  $("opciones-nuevas").hidden = false;
  const etiquetaCantidad = cantidadPorTipoIA[borrador.tipo];
  const porTema = tiposIAPorTema.has(borrador.tipo);
  const disponible = porTema || Boolean(etiquetaCantidad);
  if (generarIABoton) generarIABoton.disabled = !disponible;
  if (panelIA) panelIA.hidden = !disponible;
  for (const id of ["ia-label-enfoque", "ia-label-adicionales"]) {
    const control = $(id);
    if (control) control.hidden = porTema;
  }
  const [etiqueta, minimo, maximo, defecto] = cantidadesPorTema[borrador.tipo] || [etiquetaCantidad, 1, 8, 3];
  const campoCantidad = $("ia-label-cantidad");
  if (campoCantidad) campoCantidad.hidden = !etiqueta;
  if (cantidadEtiquetaIA && etiqueta) cantidadEtiquetaIA.textContent = etiqueta;
  if (cantidadIA && cantidadIA.dataset.tipo !== borrador.tipo) {
    cantidadIA.dataset.tipo = borrador.tipo;
    cantidadIA.min = minimo;
    cantidadIA.max = maximo;
    cantidadIA.value = defecto;
  }
  window.ActividadesNuevas.llenar(borrador,
    () => formulario.dispatchEvent(new Event("input")), bloquear);
}

async function seleccionarActividad(id) {
  if (ocupado || id === seleccionada) {
    return;
  }

  const actividad = actividades.find((a) => a.id === id);

  if (!actividad) {
    return;
  }

  if (modificado && !(await guardarActividad({ automatico: true }))) {
    return;
  }

  seleccionada = id;
  borrador = copiar(actividad);
  modificado = false;

  limpiarPropuestaIA();

  formulario.hidden = !tiposEditables.includes(actividad.tipo);

  if (!formulario.hidden) {
    llenarFormulario();

  } else {
    ayuda.textContent = "La edición de este bloque antiguo está deshabilitada.";
  }

  mensaje.textContent = "";
  $("guardar-material").disabled = formulario.hidden;
  dibujarBloques();
  bloques.querySelector(".seleccionada")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  document.querySelector(".settings-panel").scrollTop = 0;
}

formulario.addEventListener("input", () => {
  if (ocupado || !borrador) {
    return;
  }

  modificado = true;

  try {
    sincronizarBorrador();
    mensaje.textContent = "Cambios sin guardar.";
    mostrarEstadoGuardado();
  } catch (error) {
    mensaje.textContent = error.message;
    mostrarEstadoGuardado(error.message, true);
  }

  dibujarBloques();
});

function prepararSolicitud() {
  return {
    titulo: tituloInput.value,
    consigna: consignaInput.value,
    contenido: borrador.contenido,
    configuracion: borrador.configuracion,
    respuestas: borrador.respuestas,
  };
}

async function guardarActividad({ automatico = false } = {}) {
  if (ocupado || !borrador) {
    return false;
  }

  if (automatico && !formulario.reportValidity()) {
    return false;
  }

  const posicion = posicionDelEditor();
  const detalles = [...document.querySelectorAll("#formulario-actividad details")].map(seccion => seccion.open);
  const actualizadas = new Set();
  try {
    sincronizarBorrador();
    const solicitud = prepararSolicitud();
    const guardada = actividades.find((a) => a.id === seleccionada);

    if (guardada && JSON.stringify(solicitud) === JSON.stringify({
      titulo: guardada.titulo,
      consigna: guardada.consigna,
      contenido: guardada.contenido,
      configuracion: guardada.configuracion,
      respuestas: guardada.respuestas,
    })) {
      modificado = false;
      mostrarEstadoGuardado();
      if (!automatico) avisar("No hay cambios por guardar.", "info");
      return true;
    }

    bloquear(true);
    if (automatico) {
      mostrarEstadoGuardado("Guardando actividad...");
    } else {
      mostrarCarga("Guardando...");
    }

    const datos = await consultarApi(`${editor.dataset.api}/${seleccionada}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": token,
      },
      body: JSON.stringify(solicitud),
    });

    actividades = actividades.map((a) =>
      a.id === seleccionada ? datos.actividad : a,
    );
    actualizadas.add(seleccionada);

    borrador = copiar(datos.actividad);
    modificado = false;
    llenarFormulario();
    document.querySelectorAll("#formulario-actividad details").forEach((seccion, indice) => {
      if (detalles[indice] !== undefined) seccion.open = detalles[indice];
    });

    $("estado-material").textContent = "Borrador";
    if (datos.actividad.incompleta) {
      avisar(`Actividad guardada, pero está incompleta. ${datos.actividad.incompleta}`, "warning");
    } else if (!automatico) {
      avisar("Actividad guardada.");
    }
    return true;
  } catch (error) {
    avisar(error.message, "error");
    return false;
  } finally {
    cerrarCarga();
    bloquear(false);
    dibujarBloques({ actualizadas });
    restaurarPosicionDelEditor(posicion);
  }
}

formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  return guardarActividad();
});

catalogo.addEventListener("click", async (evento) => {
  const pestana = evento.target.closest("button[role=tab]");
  if (pestana) {
    for (const otra of catalogo.querySelectorAll("button[role=tab]")) {
      otra.setAttribute("aria-selected", String(otra === pestana));
      $(otra.getAttribute("aria-controls")).hidden = otra !== pestana;
    }
    return;
  }

  const boton = evento.target.closest("button[data-tipo]");

  if (!boton || ocupado) {
    return;
  }

  if (modificado && !(await guardarActividad({ automatico: true }))) {
    return;
  }

  bloquear(true);
  mostrarCarga("Agregando actividad...");
  let actividadCreada = false;

  try {
    const datos = await consultarApi(editor.dataset.api, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": token,
      },
      body: JSON.stringify({ tipo: boton.dataset.tipo }),
    });

    actividades.push(datos.actividad);
    actividadCreada = true;
    modificado = false;
    bloquear(false);
    await seleccionarActividad(datos.actividad.id);

    $("estado-material").textContent = "Borrador";
    avisar("Actividad agregada.");
  } catch (error) {
    console.error("No se pudo completar la incorporación de la actividad.", error);
    avisar(actividadCreada
      ? "La actividad se guardó, pero no se pudo mostrar. Recarga la página para verla."
      : error.message + " Comprueba la lista antes de repetir la creación.", "error");
  } finally {
    cerrarCarga();
    bloquear(false);
  }
});

window.addEventListener("beforeunload", (evento) => {
  if (modificado) {
    evento.preventDefault();
    evento.returnValue = "";
  }
});
