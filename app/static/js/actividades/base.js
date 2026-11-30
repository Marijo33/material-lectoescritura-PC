/* Núcleo del editor de actividades: ayudas comunes y registro de cada tipo. */
(() => {
  // Cada familia registra aquí su nombre, pasos, formulario y vista (ver la carpeta actividades/).
  const registro = {};
  const tipos = [];
  const tiposFormulario = [];
  const nombres = {};
  const pasos = {};
  function registrar(tipo, definicion) {
    registro[tipo] = definicion;
    if (!definicion.antiguo) tipos.push(tipo);
    tiposFormulario.push(tipo);
    nombres[tipo] = definicion.nombre;
    if (definicion.pasos) pasos[tipo] = definicion.pasos;
  }
  let actual, cambio, bloquear;
  const sesiones = new Map();
  const dibujosEditables = new WeakMap();
  const idElemento = prefijo => prefijo + (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);
  const panel = () => document.getElementById("opciones-nuevas");
  function elemento(tag, clase, texto) {
    const nodo = document.createElement(tag);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
  }
  function boton(texto, accion, clase = "") {
    const agregar = typeof texto === "string" && texto.startsWith("+ ");
    const nodo = elemento("button", clase, agregar ? texto.slice(2) : texto);
    if (agregar) nodo.prepend(icono("add"));
    if (texto === "×") nodo.replaceChildren(icono("notice-error"));
    nodo.type = "button";
    nodo.addEventListener("click", accion);
    return nodo;
  }
  function campo(contenedor, etiqueta, valor, editar, opciones = {}) {
    const grupo = elemento("div", "new-field");
    const label = elemento("label", "", etiqueta);
    const input = elemento(opciones.textarea ? "textarea" : "input");
    if (!opciones.textarea) input.type = opciones.type || "text";
    else input.rows = opciones.rows || 3;
    input.value = valor ?? "";
    if (input.type === "number") {
      input.min = opciones.min ?? "";
      input.max = opciones.max ?? "";
      input.step = "1";
      input.addEventListener("input", () => {
        input.setCustomValidity(input.value && !/^[0-9]+$/.test(input.value) ? "Escribe un número entero con cifras." : "");
      });
    } else {
      input.maxLength = opciones.maxLength || 5000;
    }
    input.setAttribute("aria-label", etiqueta);
    if (opciones.placeholder) input.placeholder = opciones.placeholder;
    input.addEventListener("input", () => editar(input.value));
    label.append(input);
    grupo.append(label);
    contenedor.append(grupo);
    return input;
  }
  function selector(contenedor, etiqueta, valor, opciones, editar, notificar = true) {
    const label = elemento("label", "new-field", etiqueta);
    const select = elemento("select");
    select.setAttribute("aria-label", etiqueta);
    opciones.forEach(([value, texto]) => {
      const option = elemento("option", "", texto);
      option.value = value;
      select.append(option);
    });
    select.value = String(valor);
    if (!notificar) select.addEventListener("input", evento => evento.stopPropagation());
    select.addEventListener("change", () => { editar(select.value); if (notificar) cambio(); });
    label.append(select);
    contenedor.append(label);
  }
  function listaCampos(contenedor, etiqueta, valores, {
    limite = 30, alEditar = () => {}, extras = [], ayuda = "",
  } = {}) {
    const grupo = elemento("div", "list-editor");
    grupo.append(elemento("h3", "", etiqueta));
    const guia = ayuda ? elemento("p", "field-help", ayuda) : null;
    if (guia) {
      guia.id = idElemento("ayuda-lista-");
      grupo.append(guia);
    }
    valores.forEach((valor, i) => {
      const fila = elemento("div", "list-field");
      const input = campo(fila, `${etiqueta}: ${i + 1}`, valor, v => { valores[i] = v.trim(); alEditar(); }, { maxLength: 100 });
      if (guia) input.setAttribute("aria-describedby", guia.id);
      input.parentElement.firstChild.textContent = `${etiqueta.includes("Sílabas") ? "Sílaba" : etiqueta.includes("Palabras") ? "Palabra" : "Objetivo"} ${i + 1}`;
      const quitar = boton("×", () => { valores.splice(i, 1); alEditar(); reconstruir(); }, "small-secondary");
      quitar.setAttribute("aria-label", `Quitar ${etiqueta.toLowerCase()} ${i + 1}`);
      fila.append(quitar); grupo.append(fila);
    });
    const acciones = elemento("div", "list-actions");
    if (valores.length < limite) acciones.append(boton("+ Agregar", () => {
      valores.push(""); alEditar(); reconstruir();
      const entradas = panel().querySelectorAll(".list-field input");
      entradas[entradas.length - 1]?.focus();
    }, "small-secondary"));
    acciones.append(...extras);
    if (acciones.children.length) grupo.append(acciones);
    contenedor.append(grupo);
  }
  function mezclar(valores) {
    const anterior = JSON.stringify(valores);
    for (let i = valores.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [valores[i], valores[j]] = [valores[j], valores[i]];
    }
    if (valores.length > 1 && JSON.stringify(valores) === anterior) valores.push(valores.shift());
  }
  function urlSegura(valor) {
    if (/^\/imagenes\/(?:\d+|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/[a-f0-9]{32}\.(png|jpg|gif|webp)$/.test(valor) || /^\/static\/img\/((casa|mesa)|(figuras|biblioteca)\/[a-z]+)\.svg$/.test(valor)) return valor;
    return "";
  }
  const TAMANOS = [["pequena", "Pequeña"], ["mediana", "Mediana"], ["grande", "Grande"]];
  function fuenteImagen(img, valor, colorear = false) {
    const segura = urlSegura(valor);
    if (!segura) return false;
    if (colorear && segura.startsWith("/static/img/")) {
      img.src = segura.replace("/static/img/", "/ilustraciones/colorear/");
    } else if (colorear && segura.startsWith("/imagenes/")) {
      img.src = `${segura}?colorear=1`;
    } else {
      img.src = segura;
    }
    img.referrerPolicy = "no-referrer";
    return true;
  }
  function imagen(valor, descripcion, clase = "activity-image", tamano = "", colorear = false) {
    const contenedor = elemento("figure", clase);
    if (tamano) contenedor.classList.add(`tamano-${tamano}`);
    const img = elemento("img");
    if (!fuenteImagen(img, valor, colorear)) {
      const mensaje = valor ? "Elige un dibujo incluido o sube una imagen del equipo." : "Agrega una imagen";
      contenedor.append(elemento("span", "image-placeholder", mensaje));
      return contenedor;
    }
    img.alt = descripcion || "Ilustración de la actividad";
    if (clase === "activity-image") {
      img.addEventListener("load", () => {
        if (img.naturalHeight) img.style.setProperty("--proporcion-imagen", img.naturalWidth / img.naturalHeight);
      }, { once: true });
    }
    img.addEventListener("error", () => {
      img.hidden = true;
      contenedor.append(elemento("span", "image-placeholder", "No se pudo cargar la imagen. Elige otra o sube un archivo."));
    }, { once: true });
    contenedor.append(img);
    return contenedor;
  }
  function aplicarAjusteDibujo(marco, ajuste) {
    marco.style.setProperty("--escala-local", (ajuste.escala ?? 100) / 100);
    marco.style.setProperty("--posicion-y", `${ajuste.y ?? 0}px`);
    if (ajuste.x === undefined) marco.style.removeProperty("--posicion-x");
    else marco.style.setProperty("--posicion-x", ajuste.x / 100);
    marco.toggleAttribute("data-movida", ajuste.x !== undefined);
  }
  function enmarcarDibujo(marco, ajuste, guardar) {
    const img = marco.querySelector("img");
    if (!img) return marco;
    const dibujo = elemento("span", "dibujo-en-marco");
    dibujo.append(img);
    marco.append(dibujo);
    marco.classList.add("marco-ilustracion");
    aplicarAjusteDibujo(marco, ajuste);
    dibujosEditables.set(dibujo, { marco, ajuste, guardar });
    return marco;
  }
  function imagenDeEjercicio(datos, alt, clase, tamano = datos.imagen_tamano) {
    const figura = imagen(datos.imagen, alt, clase, tamano, datos.imagen_colorear);
    return enmarcarDibujo(figura, datos.ajuste_imagen ?? {}, ajuste => { datos.ajuste_imagen = ajuste; });
  }
  // La galería se pide una vez por página y se vuelve a pedir cuando se agrega una imagen.
  let galeria = null;
  function imagenesSubidas(recargar = false) {
    if (!galeria || recargar) {
      galeria = fetch(document.getElementById("editor").dataset.galeria)
        .then(respuesta => respuesta.ok ? respuesta.json() : {})
        .then(datos => ({ imagenes: datos.imagenes || [], biblioteca: datos.biblioteca || [] }))
        .catch(() => ({ imagenes: [], biblioteca: [] }));
    }
    return galeria;
  }
  async function enviarImagen(url, opciones) {
    const respuesta = await fetch(url, {
      method: "POST", ...opciones,
      headers: { ...opciones.headers, "X-CSRFToken": document.querySelector('meta[name="csrf-token"]').content },
    });
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(datos.error || "No se pudo guardar la imagen.");
    return datos.url;
  }
  function controlImagen(contenedor, objeto, descripcion = "Imagen opcional", {
    tamano = true, predeterminada = "", etiquetaCambio = "Cambiar imagen", ubicacion = false, ajustable = false,
  } = {}) {
    const editor = document.getElementById("editor");
    const grupo = elemento("div", "image-editor");
    const detalles = elemento("details", "image-options");
    const resumen = elemento("summary");
    detalles.append(resumen);
    const preview = elemento("div", "image-preview");
    const estado = elemento("p", "image-status");
    estado.setAttribute("role", "status");
    const opciones = elemento("div", "image-size");
    const posicion = ubicacion ? elemento("div", "image-position") : null;
    const ayudaAjuste = ajustable ? elemento("p", "field-help", "También puedes moverla y cambiar su tamaño con el mouse, directamente en la ficha.") : null;
    let quitar;
    const actualizarUbicacion = () => {
      if (posicion) posicion.hidden = !(objeto.imagen && objeto.texto?.trim());
    };
    const actualizar = () => {
      const ruta = objeto.imagen || predeterminada;
      preview.replaceChildren();
      if (ruta) preview.append(imagen(ruta, objeto.imagen_alt || descripcion, undefined, undefined, objeto.imagen_colorear));
      if (quitar) quitar.hidden = !objeto.imagen;
      opciones.hidden = !ruta;
      actualizarUbicacion();
      if (ayudaAjuste) ayudaAjuste.hidden = !ruta;
      resumen.textContent = ruta ? etiquetaCambio : descripcion;
    };
    const elegir = valor => { objeto.imagen = valor; actualizar(); cambio(); };

    // Galería: las imágenes del equipo y los dibujos que trae el sistema.
    const panelGaleria = elemento("div", "image-gallery-panel");
    const opcionGaleria = (url, etiqueta, nombre = "") => {
      const opcion = boton("", () => {
        elegir(url);
        panelGaleria.querySelectorAll(".chosen").forEach(otra => otra.classList.remove("chosen"));
        opcion.classList.add("chosen");
        estado.textContent = "Imagen elegida. Guarda la actividad para conservarla.";
      }, "image-gallery-item");
      const miniatura = elemento("img");
      miniatura.src = url; miniatura.alt = ""; miniatura.loading = "lazy";
      opcion.append(miniatura);
      if (nombre) opcion.append(elemento("span", "image-gallery-name", nombre));
      opcion.setAttribute("aria-label", etiqueta);
      opcion.classList.toggle("chosen", url === objeto.imagen);
      return opcion;
    };
    const mostrarGaleria = async () => {
      panelGaleria.replaceChildren(elemento("p", "field-help", "Cargando la galería…"));
      const { imagenes, biblioteca } = await imagenesSubidas();
      const propias = elemento("div", "image-gallery");
      if (imagenes.length) imagenes.forEach((url, i) => propias.append(opcionGaleria(url, `Usar la imagen ${i + 1} que subiste`)));
      else propias.append(elemento("p", "field-help", "Todavía no subiste imágenes. Usa «Desde mi equipo»."));
      const dibujos = elemento("div", "image-gallery");
      biblioteca.forEach(({ nombre, url }) => dibujos.append(opcionGaleria(url, `Usar el dibujo: ${nombre}`, nombre)));
      panelGaleria.replaceChildren(elemento("h4", "image-gallery-title", "Tus imágenes"), propias);
      if (biblioteca.length) panelGaleria.append(elemento("h4", "image-gallery-title", "Dibujos incluidos"), dibujos);
    };

    // Desde mi equipo.
    const fileLabel = elemento("label", "", "Elegir imagen del equipo (máx. 5 MB)");
    const file = elemento("input");
    file.type = "file";
    file.accept = "image/png,image/jpeg,image/gif,image/webp";
    file.setAttribute("aria-label", `Subir ${descripcion.toLowerCase()}`);
    file.addEventListener("input", evento => evento.stopPropagation());
    file.addEventListener("change", async () => {
      const archivo = file.files[0];
      if (!archivo) return;
      if (archivo.size > 5 * 1024 * 1024) { estado.textContent = "La imagen no puede superar 5 MB."; file.value = ""; return; }
      bloquear(true);
      estado.textContent = "Subiendo imagen…";
      try {
        const body = new FormData(); body.append("imagen", archivo);
        const url = await enviarImagen(editor.dataset.upload, { body });
        imagenesSubidas(true);
        bloquear(false);
        elegir(url);
        estado.textContent = "Imagen subida. Guarda la actividad para conservarla.";
      } catch (error) { estado.textContent = error.message; }
      finally { bloquear(false); file.value = ""; }
    });
    fileLabel.append(file);

    selector(detalles, "Cómo agregarla", "archivo", [["archivo", "Desde mi equipo"], ["galeria", "Mis imágenes y dibujos"]], v => {
      fileLabel.hidden = v !== "archivo";
      panelGaleria.hidden = v !== "galeria";
      if (v === "galeria") mostrarGaleria();
    }, false);
    panelGaleria.hidden = true;
    detalles.append(fileLabel, panelGaleria, estado);

    if (tamano) {
      selector(opciones, "Tamaño de la imagen", objeto.imagen_tamano || "mediana", TAMANOS, v => {
        if (v === "mediana") delete objeto.imagen_tamano; else objeto.imagen_tamano = v;
        delete objeto.imagen_ancho; delete objeto.imagen_x;
        delete objeto.imagen_lado_escala;
        if (objeto.ajuste_imagen) delete objeto.ajuste_imagen.escala;
      });
    }
    selector(opciones, "Estilo de imagen", objeto.imagen_colorear ? "colorear" : "color",
      [["color", "A color"], ["colorear", "Blanco y negro para colorear"]], v => {
        if (v === "colorear") objeto.imagen_colorear = true; else delete objeto.imagen_colorear;
        actualizar();
      });
    grupo.append(preview);
    if (ayudaAjuste) grupo.append(ayudaAjuste);
    grupo.append(detalles);
    if (posicion) {
      selector(posicion, "Ubicación de la imagen", objeto.imagen_posicion || "arriba", [
        ["arriba", "Encima del texto"],
        ["izquierda", "A la izquierda del texto"],
        ["derecha", "A la derecha del texto"],
      ], valor => {
        if (valor === "arriba") delete objeto.imagen_posicion;
        else {
          objeto.imagen_posicion = valor;
          delete objeto.imagen_ancho;
          delete objeto.imagen_x;
          delete objeto.imagen_y;
        }
      });
      grupo.append(posicion);
    }
    grupo.append(opciones);
    quitar = boton(predeterminada ? "Restaurar figura incluida" : "Quitar imagen", () => {
      objeto.imagen = "";
      delete objeto.imagen_ancho; delete objeto.imagen_x;
      delete objeto.imagen_y;
      delete objeto.ajuste_imagen;
      delete objeto.imagen_lado_escala;
      delete objeto.imagen_lado_x; delete objeto.imagen_lado_y;
      actualizar(); cambio();
    }, "small-secondary");
    grupo.append(quitar);
    actualizar();
    contenedor.append(grupo);
    return actualizarUbicacion;
  }
  function reconstruir() { llenar(actual, cambio, bloquear); cambio(); }
  const azar = (minimo, maximo) => minimo + Math.floor(Math.random() * (maximo - minimo + 1));
  const entero = valor => /^\d+$/.test(String(valor).trim()) ? Number(valor) : valor;
  function quitarBoton(texto, lista, i, minimo = 1) {
    const quitar = boton(texto, () => { lista.splice(i, 1); reconstruir(); }, "small-secondary");
    quitar.disabled = lista.length <= minimo;
    return quitar;
  }
  function llenar(actividad, onChange, onBusy) {
    actual = actividad; cambio = onChange; bloquear = onBusy;
    const contenedor = panel();
    contenedor.replaceChildren();
    const contenido = actual.contenido;
    const definicion = registro[actual.tipo];
    let actualizarUbicacion;
    if (definicion?.conImagen) {
      const etiqueta = definicion.textoObligatorio ? "Texto" : "Lectura de apoyo (opcional)";
      campo(contenedor, etiqueta, contenido.texto || "", v => {
        contenido.texto = v;
        actualizarUbicacion();
      }, { textarea: true, rows: 5 });
    }
    definicion?.formulario?.(contenedor, actual);
    actualizarUbicacion = controlImagen(contenedor, contenido, "Añadir imagen a la actividad (opcional)", {
      ubicacion: definicion?.conImagen, ajustable: true,
    });
  }
  function validar(actividad) {
    registro[actividad.tipo]?.validar?.(actividad);
  }
  function fragmentos(texto, objetivos, unidad) {
    objetivos = objetivos.filter(o => typeof o === "string" && o.trim()).map(o => o.trim());
    const caracteres = Array.from(texto);
    const lista = objetivos.map(x => Array.from(x.toLocaleLowerCase("es"))).sort((a,b) => b.length - a.length);
    const partes = [];
    if (unidad === "palabra") {
      let inicio = 0;
      for (const token of texto.split(/(\p{L}+)/u).filter(Boolean)) {
        partes.push({ texto: token, inicio, objetivo: objetivos.some(o => o.toLocaleLowerCase("es") === token.toLocaleLowerCase("es")), seleccionable: /^\p{L}+$/u.test(token) });
        inicio += Array.from(token).length;
      }
      return partes;
    }
    for (let i = 0; i < caracteres.length;) {
      const match = lista.find(o => caracteres.slice(i, i + o.length).join("").toLocaleLowerCase("es") === o.join(""));
      const longitud = match ? match.length : 1;
      const token = caracteres.slice(i, i + longitud).join("");
      partes.push({ texto: token, inicio: i, objetivo: Boolean(match), seleccionable: /^\p{L}+$/u.test(token) });
      i += longitud;
    }
    return partes;
  }
  function dibujarPartesDeLectura(contenedor, partes, crearParte) {
    let palabra;
    for (const parte of partes) {
      for (const texto of parte.texto.match(/\s+|\S+/gu) || []) {
        if (/^\s/u.test(texto)) {
          contenedor.append(document.createTextNode(texto));
          palabra = null;
        } else {
          if (!palabra) {
            palabra = elemento("span", "palabra-lectura");
            contenedor.append(palabra);
          }
          palabra.append(crearParte(parte, texto));
        }
      }
    }
  }
  function sesion(actividad) {
    const firma = JSON.stringify([actividad.tipo, actividad.contenido, actividad.configuracion]);
    if (sesiones.get(actividad.id)?.firma !== firma) sesiones.set(actividad.id, { firma, quiz: {}, marcas: new Set(), orden: {}, pares: {}, palabra: null, escritas: {}, inicio: null, encontradas: new Set() });
    return sesiones.get(actividad.id);
  }
  function retroalimentacion(contenedor, verificar, limpiar) {
    const acciones = elemento("div", "practice-actions no-imprimir");
    const estado = elemento("p", "practice-feedback"); estado.setAttribute("role", "status");
    acciones.append(boton("Comprobar", () => { estado.textContent = verificar() ? "¡Muy bien! Todas las respuestas son correctas." : "Revisa tus respuestas e inténtalo otra vez."; }), boton("Reiniciar", () => { limpiar(); }, "small-secondary"));
    contenedor.append(acciones, estado);
  }
  // Ancho y lugar en porcentaje del ancho de la actividad; 0 es a la izquierda y 100 a la derecha.
  function ubicarImagen(figura, ancho, lugar, arriba = 0) {
    figura.classList.add("imagen-libre");
    figura.style.width = `${ancho}%`;
    figura.style.marginLeft = `${(100 - ancho) * lugar / 100}%`;
    figura.style.setProperty("--desplazamiento-imagen-y", `${arriba}px`);
  }
  // Imágenes que se agrandan o achican todas juntas (pares, sílabas y pistas del crucigrama).
  const GRUPO_IMAGENES = ".pair-image, .exercise-image, .crossword-clue-image";
  function escalarGrupo(contenedor, escala) {
    contenedor.querySelectorAll(GRUPO_IMAGENES).forEach(figura => figura.style.setProperty("--escala", escala / 100));
  }
  function escalarImagenLateral(figura, escala) {
    const ancho = Math.min(48, Math.max(24, 38 * escala / 100));
    figura.parentElement.style.setProperty("--ancho-imagen-lateral", `${ancho}%`);
    figura.style.setProperty("--escala-imagen", escala / 100);
  }
  function agregarImagenPrincipal(contenedor, actividad) {
    const contenido = actividad.contenido;
    if (!contenido.imagen) return;
    const figura = imagen(contenido.imagen, contenido.imagen_alt, undefined, contenido.imagen_tamano, contenido.imagen_colorear);
    figura.dataset.principal = "";
    const img = figura.querySelector("img");
    if (img) {
      const dibujo = elemento("span", "imagen-principal-dibujo");
      dibujo.append(img);
      figura.append(dibujo);
    }
    contenedor.append(figura);
    const posicion = contenido.imagen_posicion;
    if (registro[actividad.tipo]?.conImagen && contenido.texto?.trim() && ["izquierda", "derecha"].includes(posicion)) {
      contenedor.dataset.imagenPosicion = posicion;
      escalarImagenLateral(figura, contenido.imagen_lado_escala ?? 100);
      figura.style.setProperty("--imagen-lado-x", `${contenido.imagen_lado_x ?? 0}px`);
      figura.style.setProperty("--imagen-lado-y", `${contenido.imagen_lado_y ?? 0}px`);
    } else if (Number.isInteger(contenido.imagen_ancho)) {
      ubicarImagen(figura, contenido.imagen_ancho, contenido.imagen_x, contenido.imagen_y);
    } else if (contenido.imagen_y) {
      figura.style.setProperty("--desplazamiento-imagen-y", `${contenido.imagen_y}px`);
    }
  }
  function vista(actividad, { interactivo, soluciones }) {
    const contenedor = elemento("div", `new-activity-content type-${actividad.tipo}`);
    const contenido = actividad.contenido;
    const estado = sesion(actividad);
    const redibujar = () => {
      const hoja = contenedor.closest("#documento-central");
      const arriba = hoja?.scrollTop;
      const pagina = document.scrollingElement;
      const arribaPagina = pagina.scrollTop;
      const nueva = vista(actividad, { interactivo, soluciones });
      contenedor.replaceWith(nueva);
      if (hoja) hoja.scrollTop = arriba;
      pagina.scrollTop = arribaPagina;
      return nueva;
    };
    agregarImagenPrincipal(contenedor, actividad);
    if (contenido.texto && actividad.tipo !== "identificacion_texto") contenedor.append(elemento("div", "texto-lectura", contenido.texto));
    registro[actividad.tipo]?.vista?.(contenedor, actividad, { interactivo, soluciones, estado, redibujar });
    const escala = actividad.configuracion?.escala_imagenes;
    if (Number.isInteger(escala)) escalarGrupo(contenedor, escala);
    return contenedor;
  }
  const comparable = texto => String(texto ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim().toLocaleLowerCase("es");
  function respuestaEscrita(estado, clave, interactivo, solucion, mostrarSolucion, clase = "answer-box") {
    if (interactivo) {
      const input = elemento("input", `${clase} answer-input`);
      input.value = estado.escritas[clave] ?? "";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("aria-label", "Tu respuesta");
      input.addEventListener("input", () => { estado.escritas[clave] = input.value; });
      return input;
    }
    return elemento("span", clase + (mostrarSolucion ? " solution-answer" : ""), mostrarSolucion ? String(solucion) : "");
  }
  window.ActividadesNuevas = {
    tipos, tiposFormulario, nombres, pasos, llenar, vista, fragmentos, dibujarPartesDeLectura, validar, registrar,
    elemento, boton, campo, selector, listaCampos, mezclar, imagen, controlImagen, fuenteImagen, idElemento,
    aplicarAjusteDibujo, dibujosEditables, enmarcarDibujo, imagenDeEjercicio,
    TAMANOS, ubicarImagen, agregarImagenPrincipal, escalarImagenLateral,
    GRUPO_IMAGENES, escalarGrupo,
    reconstruir, cambio: () => cambio(), azar, entero, quitarBoton, retroalimentacion, comparable, respuestaEscrita,
  };
})();
