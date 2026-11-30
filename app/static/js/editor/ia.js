/* Ayuda de IA: generar, aplicar o descartar una propuesta. */
//
const generarIABoton = $("generar-ia");
const aplicarIABoton = $("aplicar-ia");
const descartarIABoton = $("descartar-ia");
const indicacionesIA = $("ia-indicaciones");
const estadoIA = $("ia-estado");
const panelPropuestaIA = $("ia-propuesta");
const vistaIA = $("ia-vista");
const panelIA = $("panel-ia");
const interfazIACompleta = Boolean(panelIA && generarIABoton && aplicarIABoton &&
  descartarIABoton && indicacionesIA && estadoIA && panelPropuestaIA && vistaIA);
const enfoqueIA = $("ia-enfoque");
const dificultadIA = $("ia-dificultad");
const cantidadIA = $("ia-cantidad");
const cantidadEtiquetaIA = $("ia-cantidad-etiqueta");
const adicionalesIA = $("ia-adicionales");

// Tipos con generación asistida y qué cuenta el parámetro de cantidad.
const cantidadPorTipoIA = {
  lectura_breve: "Cantidad de oraciones",
  seleccion_multiple: "Cantidad de preguntas",
  identificacion_texto: "Cantidad de oraciones",
  ordenar_silabas: "Cantidad de palabras",
  palabra_imagen: "Cantidad de palabras",
};

const tiposIAPorTema = new Set(JSON.parse(panelIA?.dataset?.tiposTema || "[]"));

const cantidadesPorTema = JSON.parse(panelIA?.dataset?.cantidades || "{}");
let propuestaIA = null;

function limpiarPropuestaIA() {
  propuestaIA = null;
  // La sección opcional de IA no debe bloquear la edición de actividades.
  if (panelPropuestaIA) panelPropuestaIA.hidden = true;
  if (vistaIA) vistaIA.textContent = "";
  if (estadoIA) estadoIA.textContent = "";
}

function parametrosIA() {
  if (tiposIAPorTema.has(borrador.tipo)) {
    const parametros = { tema: indicacionesIA.value.trim(), dificultad: dificultadIA?.value || "inicial" };
    if (cantidadesPorTema[borrador.tipo]) parametros.cantidad = Number(cantidadIA?.value);
    return parametros;
  }
  return {
    tema: indicacionesIA.value.trim(),
    enfoque: enfoqueIA?.value.trim() || "",
    dificultad: dificultadIA?.value || "inicial",
    cantidad: Number(cantidadIA?.value || 3),
    indicaciones: adicionalesIA?.value.trim() || "",
    unidad: borrador.configuracion?.unidad || "letra",
  };
}

function mostrarPropuestaIA(propuesta) {
  // Se muestra como quedará en la ficha, con las respuestas visibles para revisarlas.
  const actividad = { ...propuesta, id: "propuesta-ia", respuestas: {} };
  const titulo = document.createElement("strong");
  titulo.textContent = propuesta.titulo;
  const consigna = document.createElement("p");
  consigna.textContent = propuesta.consigna;
  const partes = [titulo, consigna, window.ActividadesNuevas.vista(actividad, { interactivo: false, soluciones: true })];
  if (propuesta.tipo === "palabra_imagen") {
    const nota = document.createElement("p");
    nota.className = "ia-note";
    nota.textContent = "La IA propone las palabras. Agrega una imagen o una pista de texto a cada par.";
    partes.push(nota);
  }
  vistaIA.replaceChildren(...partes);
}

generarIABoton?.addEventListener("click", async () => {
  if (!interfazIACompleta || ocupado) {
    return;
  }

  if (!borrador || !(cantidadPorTipoIA[borrador.tipo] || tiposIAPorTema.has(borrador.tipo))) {
    estadoIA.textContent = "Selecciona una actividad que admita ayuda de IA.";
    return;
  }

  const parametros = parametrosIA();

  if (!parametros.tema) {
    estadoIA.textContent = "Escribe el tema o contexto de la actividad.";
    indicacionesIA.focus();
    return;
  }

  const minimo = Number(cantidadIA?.min || 1);
  const maximo = Number(cantidadIA?.max || 8);
  if ("cantidad" in parametros && (!Number.isInteger(parametros.cantidad) || parametros.cantidad < minimo || parametros.cantidad > maximo)) {
    estadoIA.textContent = `La cantidad debe estar entre ${minimo} y ${maximo}.`;
    cantidadIA?.focus();
    return;
  }

  const actividadId = seleccionada;

  limpiarPropuestaIA();
  bloquear(true);

  generarIABoton.disabled = true;
  indicacionesIA.disabled = true;
  imprimirBoton.disabled = true;
  modoInteractivo.disabled = true;

  estadoIA.textContent =
    "Generando la propuesta. La primera solicitud puede tardar " +
    "mientras se carga el modelo...";

  try {
    const datos = await consultarApi(
      `${editor.dataset.api}/${actividadId}/propuesta-ia`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": token,
        },
        body: JSON.stringify(parametros),
      },
    );

    if (seleccionada !== actividadId) {
      return;
    }

    const propuesta = datos.propuesta;
    if (tiposIAPorTema.has(borrador.tipo)) {
      propuesta.titulo = borrador.titulo;
      propuesta.consigna = borrador.consigna;
      propuesta.configuracion = copiar(borrador.configuracion);
      if (propuesta.tipo === "sopa_letras") {
        window.ActividadesNuevas.generarSopa(propuesta.contenido);
        if (propuesta.contenido.ubicaciones?.length !== propuesta.contenido.palabras.length) {
          throw new Error("No se pudo colocar cada palabra en la sopa. Vuelve a generar la sugerencia.");
        }
      } else if (propuesta.tipo === "crucigrama") {
        window.ActividadesNuevas.armarCrucigrama(propuesta.contenido);
        if (propuesta.contenido.sinUbicar.length || !propuesta.contenido.ubicaciones.length) {
          throw new Error("Las palabras sugeridas no se cruzan todas. Prueba otra sugerencia o ajusta el tema.");
        }
      }
    }
    mostrarPropuestaIA(propuesta);
    propuestaIA = { actividadId, datos: propuesta };
    panelPropuestaIA.hidden = false;

    const segundos = (datos.propuesta.duracion_ms / 1000).toFixed(1);
    estadoIA.textContent =
      `Propuesta generada en ${segundos} s. El formulario sigue intacto hasta que la uses.`;
  } catch (error) {
    estadoIA.textContent = error.message;
  } finally {
    bloquear(false);
    generarIABoton.disabled = false;
    indicacionesIA.disabled = false;
    imprimirBoton.disabled = false;
    modoInteractivo.disabled = false;
  }
});

aplicarIABoton?.addEventListener("click", async () => {
  if (
    !interfazIACompleta ||
    ocupado ||
    !propuestaIA ||
    propuestaIA.actividadId !== seleccionada ||
    propuestaIA.datos.tipo !== borrador.tipo
  ) {
    return;
  }

  if (
    !(await confirmar(
      "La propuesta reemplazará el contenido de esta actividad. " +
        "No se guarda hasta que pulses Guardar cambios.",
      "Usar propuesta",
    ))
  ) {
    return;
  }

  const propuesta = copiar(propuestaIA.datos);
  const anterior = borrador.contenido || {};

  // La ilustración elegida por el docente se conserva.
  if (anterior.imagen) {
    for (const campo of ["imagen", "imagen_alt", "imagen_ancho", "imagen_x", "imagen_y", "imagen_tamano",
      "imagen_colorear", "imagen_posicion", "imagen_lado_escala", "imagen_lado_x", "imagen_lado_y"]) {
      if (campo in anterior) propuesta.contenido[campo] = anterior[campo]; else delete propuesta.contenido[campo];
    }
  }

  if (!tiposIAPorTema.has(borrador.tipo)) {
    borrador.titulo = propuesta.titulo;
    borrador.consigna = propuesta.consigna;
  }
  borrador.contenido = propuesta.contenido;
  borrador.configuracion = {
    ...(tiposIAPorTema.has(borrador.tipo) ? borrador.configuracion : propuesta.configuracion),
    ancho: borrador.configuracion.ancho || "completo",
    alto: borrador.configuracion.alto || "automatico",
  };
  borrador.respuestas = {};
  llenarFormulario();

  modificado = true;

  try {
    sincronizarBorrador();
    dibujarBloques();
    limpiarPropuestaIA();

    avisar("Propuesta aplicada. Revísala y guarda los cambios.");
  } catch (error) {
    avisar(error.message, "error");
  }
});

descartarIABoton?.addEventListener("click", limpiarPropuestaIA);
