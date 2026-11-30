/* Ficha central: dibujar, ordenar, duplicar y eliminar actividades. */
const tiposRetirados = new Set(JSON.parse(editor.dataset.tiposRetirados || "[]"));

function crearTextoMarcado(texto, marcas, accion) {
  const contenedor = document.createElement("div");
  contenedor.className = "texto-lectura";

  if (!soluciones.checked) {
    contenedor.textContent = texto;
    return contenedor;
  }

  const caracteres = Array.from(texto);
  const partes = [];
  let cursor = 0;

  for (const marca of marcas) {
    partes.push({ texto: caracteres.slice(cursor, marca.inicio).join("") });
    partes.push({ texto: caracteres.slice(marca.inicio, marca.fin).join(""), marcada: true });
    cursor = marca.fin;
  }

  partes.push({ texto: caracteres.slice(cursor).join("") });
  const A = window.ActividadesNuevas;
  A.dibujarPartesDeLectura(contenedor, partes, (parte, textoParte) =>
    parte.marcada ? A.elemento("span", `marca-${accion}`, textoParte) : document.createTextNode(textoParte));

  return contenedor;
}

function vistaContenido(actividad) {
  const A = window.ActividadesNuevas;
  if (A.tipos.includes(actividad.tipo)) {
    return A.vista(actividad, {
      interactivo: modoInteractivo.checked,
      soluciones: soluciones.checked,
    });
  }
  const vista = vistaContenidoAnterior(actividad);
  if (!actividad.contenido.imagen) return vista;
  const contenedor = A.elemento("div", "new-activity-content");
  A.agregarImagenPrincipal(contenedor, actividad);
  contenedor.append(vista);
  return contenedor;
}

function vistaContenidoAnterior(actividad) {
  const contenedor = document.createElement("div");
  if (modoInteractivo.checked && actividad.tipo === "lectura_identificacion") {
    return window.vistaLecturaInteractiva(actividad);
  }

  if (actividad.tipo === "asociacion") {
    const parejas = actividad.contenido.parejas || [];

    if (!parejas.length) {
      contenedor.textContent = "Escribe las parejas en el formulario.";
      return contenedor;
    }

    contenedor.className = "columnas-asociacion";

    const izquierda = document.createElement("div");
    const derecha = document.createElement("div");
    const porId = new Map(parejas.map((p) => [p.id, p]));

    const orden = soluciones.checked
      ? parejas.map((p) => p.id)
      : actividad.contenido.orden_derecha;

    for (const pareja of parejas) {
      const elemento = document.createElement("p");
      elemento.textContent = pareja.izquierda;
      izquierda.append(elemento);
    }

    for (const id of orden) {
      const pareja = porId.get(id);

      if (pareja) {
        const elemento = document.createElement("p");
        elemento.textContent = pareja.derecha;
        derecha.append(elemento);
      }
    }

    contenedor.append(izquierda, derecha);
  } else if (actividad.tipo === "lectura_identificacion") {
    const objetivos = document.createElement("p");
    objetivos.textContent =
      "Sílabas: " + (actividad.configuracion.silabas_objetivo || []).join(", ");

    if ((actividad.configuracion.silabas_objetivo || []).length) contenedor.append(objetivos);
    contenedor.append(
      crearTextoMarcado(
        actividad.contenido.texto || "",
        actividad.respuestas.marcas || [],
        actividad.configuracion.accion || "subrayar",
      ),
    );
  } else {
    contenedor.textContent = "Bloque antiguo conservado.";
  }

  return contenedor;
}

function dibujarBloques({ actualizadas = null } = {}) {
  mostrarEstadoGuardado();
  actualizarControlesPresentacion();

  if (!actividades.length) {
    bloques.textContent = "Agrega una actividad desde el catálogo.";
    return;
  }

  // Al guardar y reordenar, conserva las tarjetas que ya tienen sus imágenes cargadas.
  const anteriores = actualizadas && new Map([...bloques.children].map(tarjeta => [tarjeta.dataset.actividadId, tarjeta]));
  const tarjetas = document.createDocumentFragment();
  const presentando = document.body.classList.contains("modo-presentacion");
  const visibles = presentando ? actividades.slice(indicePresentacion, indicePresentacion + 1) : actividades;
  for (const [i, guardada] of visibles.entries()) {
    const indice = presentando ? indicePresentacion : i;
    const anterior = anteriores?.get(guardada.id);
    if (anterior && !actualizadas.has(guardada.id)) {
      anterior.querySelector(".numero-actividad").textContent = guardada.posicion;
      anterior.classList.toggle("en-pantalla", indice === indicePresentacion);
      const acciones = anterior.querySelector(".block-actions");
      for (const [texto, limite] of [["Subir actividad", indice === 0], ["Bajar actividad", indice === actividades.length - 1]]) {
        const boton = acciones.querySelector(`button[aria-label="${texto}"]`);
        boton.classList.toggle("unavailable", limite);
        boton.disabled = ocupado || limite;
      }
      tarjetas.append(anterior);
      continue;
    }
    const actividad =
      guardada.id === seleccionada && borrador ? borrador : guardada;

    const tarjeta = document.createElement("article");
    tarjeta.className = "actividad";
    tarjeta.dataset.tipo = actividad.tipo;
    tarjeta.dataset.actividadId = actividad.id;
    tarjeta.dataset.ancho = actividad.configuracion.ancho || "completo";
    tarjeta.dataset.alto = actividad.configuracion.alto || "automatico";

    if (actividad.id === seleccionada) {
      tarjeta.classList.add("seleccionada");
    }

    const titulo = document.createElement("h3");
    const numero = document.createElement("span");
    numero.className = "numero-actividad";
    numero.textContent = actividad.posicion;
    const etiquetaTitulo = document.createElement("span");
    etiquetaTitulo.className = "activity-heading-label";
    etiquetaTitulo.textContent = actividad.titulo;
    titulo.append(numero, etiquetaTitulo);

    const consigna = document.createElement("p");
    consigna.className = "actividad-consigna";
    consigna.textContent = actividad.consigna;

    const encabezado = document.createElement("header");
    encabezado.className = "actividad-cabecera";
    encabezado.append(titulo, consigna);

    const falta = document.createElement("p");
    falta.className = "aviso-incompleta no-imprimir";
    falta.hidden = !guardada.incompleta;
    falta.textContent = `Incompleta: ${guardada.incompleta}`;

    const estado = document.createElement("p");
    estado.className = "solo-editor";
    estado.textContent =
      actividad.id === seleccionada && modificado
        ? "Cambios sin guardar."
        : "Guardado.";

    const boton = document.createElement("button");
    boton.type = "button";
    boton.append(icono("eye"));
    boton.title = "Seleccionar actividad";
    boton.setAttribute("aria-label", "Seleccionar actividad");
    boton.disabled = ocupado;
    boton.addEventListener("click", () => seleccionarActividad(actividad.id));

    const eliminarBoton = document.createElement("button");
    eliminarBoton.type = "button";
    eliminarBoton.append(icono("trash"));
    eliminarBoton.title = "Eliminar actividad";
    eliminarBoton.setAttribute("aria-label", "Eliminar actividad");
    eliminarBoton.className = "boton-eliminar";
    eliminarBoton.disabled = ocupado;

    eliminarBoton.addEventListener("click", () => {
      eliminarActividad(actividad.id);
    });

    const subirBoton = botonBloque("up", "Subir actividad",
      () => moverActividad(actividad.id, -1), indice === 0);
    const bajarBoton = botonBloque("down", "Bajar actividad",
      () => moverActividad(actividad.id, 1), indice === actividades.length - 1);
    tarjeta.classList.toggle("en-pantalla", indice === indicePresentacion);

    const acciones = document.createElement("div");
    acciones.className = "block-actions no-imprimir";
    acciones.append(boton, subirBoton, bajarBoton);
    if (!tiposRetirados.has(actividad.tipo)) {
      acciones.append(botonBloque("copy", "Duplicar actividad", () => duplicarActividad(actividad.id)));
    }
    acciones.append(eliminarBoton);
    tarjeta.addEventListener("click", evento => {
      if (!document.body.classList.contains("modo-presentacion") && !evento.target.closest("button, input, select, textarea")) seleccionarActividad(actividad.id);
    });
    const contenido = vistaContenido(actividad);
    if (actividad.id === seleccionada && borrador && !modoInteractivo.checked) {
      habilitarImagenesDeActividad(contenido, borrador);
    }

    tarjeta.append(
      encabezado,
      falta,
      contenido,
      estado,
      acciones,
    );

    tarjetas.append(tarjeta);
  }
  bloques.replaceChildren(tarjetas);
}

function botonBloque(nombreIcono, texto, accion, limite = false) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.append(icono(nombreIcono));
  boton.title = texto;
  boton.setAttribute("aria-label", texto);
  // "unavailable" lo mantiene deshabilitado aunque bloquear(false) reactive los botones.
  if (limite) boton.classList.add("unavailable");
  boton.disabled = ocupado || limite;
  boton.addEventListener("click", accion);
  return boton;
}

async function eliminarActividad(id) {
    if (ocupado) {
        return;
    }

    const actividad = actividades.find((elemento) => elemento.id === id);

    if (!actividad) {
        return;
    }

    const esSeleccionada = id === seleccionada;

    let confirmacion =
        `¿Eliminar la actividad "${actividad.titulo}"? `
        + "Se borrará del material.";

    if (esSeleccionada && modificado) {
        confirmacion +=
            " También se descartarán sus cambios sin guardar.";
    }

    if (!(await confirmar(confirmacion, "Eliminar", true))) {
        return;
    }

    bloquear(true);
    mostrarCarga("Eliminando actividad...");

    try {
        const datos = await consultarApi(
            `${editor.dataset.api}/${id}`,
            {
                method: "DELETE",
                headers: {
                    "X-CSRFToken": token,
                },
            }
        );

        actividades = datos.actividades;

        if (esSeleccionada) {
            seleccionada = null;
            borrador = null;
            modificado = false;

            formulario.hidden = true;
            ayuda.textContent = "Selecciona un bloque.";
            limpiarPropuestaIA();
        } else if (borrador) {
            // Conserva lo que se está editando en otro bloque.
            const actualizada = actividades.find(
                (elemento) => elemento.id === seleccionada
            );

            if (actualizada) {
                borrador.posicion = actualizada.posicion;
            }
        }

        $("estado-material").textContent = "Borrador";

        bloquear(false);

        if (esSeleccionada && actividades.length > 0) {
            await seleccionarActividad((actividades.find(a => a.tipo === "completar_palabras") || actividades[0]).id);
        } else {
            dibujarBloques();
        }

        avisar("Actividad eliminada.");
    } catch (error) {
        avisar(
            `${error.message} Si hubo un fallo de conexión, `
            + "comprueba el material antes de repetir la operación.",
            "error",
        );
    } finally {
        cerrarCarga();
        bloquear(false);
    }
}

/*
$("agregar-actividad").addEventListener("click", () => {
  document.body.classList.remove("modo-vista");
  catalogo.scrollIntoView({ behavior: "smooth", block: "start" });
  catalogo.querySelector(".catalog-list:not([hidden]) button[data-tipo]").focus();
});*/

async function moverActividad(id, cambio) {
  if (ocupado) {
    return;
  }

  const orden = actividades.map((a) => a.id);
  const indice = orden.indexOf(id);
  const destino = indice + cambio;

  if (indice < 0 || destino < 0 || destino >= orden.length) {
    return;
  }

  [orden[indice], orden[destino]] = [orden[destino], orden[indice]];
  const firma = ({ posicion, actualizado_en, ...actividad }) => JSON.stringify(actividad);
  const versiones = new Map(actividades.map(actividad => [actividad.id, firma(actividad)]));
  const actualizadas = new Set();
  const posicion = posicionDelEditor(id);
  const foco = document.activeElement;
  bloquear(true);
  mostrarCarga("Cambiando el orden...");

  try {
    const datos = await consultarApi(`${editor.dataset.api}/orden`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": token,
      },
      body: JSON.stringify({ orden }),
    });

    actividades = datos.actividades;
    for (const actividad of actividades) {
      if (versiones.get(actividad.id) !== firma(actividad)) actualizadas.add(actividad.id);
    }

    // El borrador conserva sus cambios; solo cambia su posición.
    const actual = actividades.find((a) => a.id === seleccionada);
    if (borrador && actual) {
      borrador.posicion = actual.posicion;
    }

    $("estado-material").textContent = "Borrador";
    avisar("Orden actualizado.");
  } catch (error) {
    avisar(error.message, "error");
  } finally {
    cerrarCarga();
    bloquear(false);
    dibujarBloques({ actualizadas });
    if (foco?.closest(".block-actions")) {
      const botones = [...(tarjetaActividad(id)?.querySelectorAll(".block-actions button:not(:disabled)") || [])];
      const destinoFoco = botones.find(boton => boton.title === foco.title) || botones[0];
      destinoFoco?.focus({ preventScroll: true });
    }
    restaurarPosicionDelEditor(posicion);
  }
}

async function duplicarActividad(id) {
  if (ocupado) {
    return;
  }

  if (id === seleccionada && modificado) {
    avisar("Guarda los cambios antes de duplicar la actividad.", "warning");
    return;
  }

  bloquear(true);
  mostrarCarga("Duplicando actividad...");

  try {
    const datos = await consultarApi(`${editor.dataset.api}/${id}/duplicar`, {
      method: "POST",
      headers: {
        "X-CSRFToken": token,
      },
    });

    actividades = datos.actividades;

    const actual = actividades.find((a) => a.id === seleccionada);
    if (borrador && actual) {
      borrador.posicion = actual.posicion;
    }

    $("estado-material").textContent = "Borrador";
    bloquear(false);

    if (!modificado) {
      await seleccionarActividad(datos.actividad.id);
    }

    avisar("Actividad duplicada. Puedes editar la copia sin cambiar la original.");
  } catch (error) {
    avisar(error.message, "error");
  } finally {
    cerrarCarga();
    bloquear(false);
    dibujarBloques();
  }
}

