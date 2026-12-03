/* Referencias de la página, estado del editor y avisos comunes. */
const $ = (id) => document.getElementById(id);

const editor = $("editor");
const catalogo = $("catalogo");
const bloques = $("bloques");
const mensaje = $("mensaje-editor");
const formulario = $("formulario-actividad");
const campos = $("campos-actividad");
const ayuda = $("ayuda-configuracion");
const soluciones = $("mostrar-soluciones");
const token = document.querySelector('meta[name="csrf-token"]').content;

// Con SweetAlert los avisos se muestran como ventanas; el texto queda para lectores de pantalla.
if (window.Swal) mensaje.classList.add("solo-lectores");

const tituloInput = $("actividad-titulo");
const consignaInput = $("actividad-consigna");

const modoInteractivo = $("modo-interactivo");
const imprimirBoton = $("imprimir-material");

const tiposEditables = [
  ...window.ActividadesNuevas.tiposFormulario,
];

let actividades = [];
// En la presentación se muestra una actividad a la vez.
let indicePresentacion = 0;
let seleccionada = null;
let borrador = null;
let modificado = false;
let ocupado = true;

const copiar = (valor) => JSON.parse(JSON.stringify(valor));

function tarjetaActividad(id) {
  return [...bloques.children].find(tarjeta => tarjeta.dataset.actividadId === String(id));
}

function posicionDelEditor(actividad = null) {
  const hoja = $("documento-central");
  const pagina = document.scrollingElement;
  const regiones = [pagina, hoja, document.querySelector(".settings-panel"), catalogo]
    .filter(Boolean)
    .map(elemento => ({ elemento, arriba: elemento.scrollTop, izquierda: elemento.scrollLeft }));
  const tarjeta = actividad === null ? null : tarjetaActividad(actividad);
  const desplazable = hoja.scrollHeight > hoja.clientHeight + 1 ? hoja : pagina;
  return { regiones, actividad, arriba: tarjeta?.getBoundingClientRect().top, desplazable };
}

function restaurarPosicionDelEditor({ regiones, actividad, arriba, desplazable }) {
  for (const region of regiones) {
    region.elemento.scrollLeft = region.izquierda;
    region.elemento.scrollTop = region.arriba;
  }
  if (arriba !== undefined && desplazable) {
    const tarjeta = tarjetaActividad(actividad);
    if (tarjeta) desplazable.scrollTop += tarjeta.getBoundingClientRect().top - arriba;
  }
}

async function consultarApi(url, opciones = {}) {
  let respuesta;

  try {
    respuesta = await fetch(url, opciones);
  } catch (error) {
    throw new Error("No hay conexión con el servidor. Tus cambios siguen en el formulario; inténtalo de nuevo.");
  }

  let datos;
  try {
    datos = await respuesta.json();
  } catch (error) {
    throw new Error("El servidor no respondió como se esperaba. Tus cambios siguen en el formulario; inténtalo de nuevo.");
  }

  if (!respuesta.ok) {
    throw new Error(datos.error || "No se pudo completar la operación.");
  }

  return datos;
}

// Si SweetAlert no cargó, se usan los diálogos del navegador.
function confirmar(texto, botonConfirmar = "Sí, continuar", peligro = false) {
  if (!window.Swal) {
    return Promise.resolve(window.confirm(texto));
  }

  return window.Swal.fire({
    text: texto,
    icon: "warning",
    iconHtml: iconoAviso("warning"),
    showCancelButton: true,
    confirmButtonText: botonConfirmar,
    cancelButtonText: "Cancelar",
    reverseButtons: true,
    focusCancel: true,
    customClass: { confirmButton: peligro ? "peligro" : "" },
  }).then((resultado) => resultado.isConfirmed);
}

function avisar(texto, icono = "success") {
  mensaje.textContent = texto;

  if (window.Swal) {
    window.Swal.fire({
      toast: true,
      position: "top-end",
      icon: icono,
      iconHtml: iconoAviso(icono),
      title: texto,
      showConfirmButton: false,
      timer: icono === "error" ? 6000 : 2500,
      timerProgressBar: true,
      returnFocus: false,
    });
  }
}

// Ventana que bloquea la pantalla mientras se guarda en el servidor.
function mostrarCarga(texto) {
  mensaje.textContent = texto;

  if (window.Swal) {
    window.Swal.fire({
      title: texto,
      allowOutsideClick: false,
      allowEscapeKey: false,
      showConfirmButton: false,
      returnFocus: false,
      heightAuto: false,
      scrollbarPadding: false,
      loaderHtml: iconoAviso("loading"),
      didOpen: () => window.Swal.showLoading(),
    });
  }
}

function cerrarCarga() {
  if (window.Swal?.isLoading()) {
    window.Swal.close();
  }
}

function icono(nombre) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", `${editor.dataset.iconos}#${nombre}`);
  svg.append(use);
  return svg;
}
