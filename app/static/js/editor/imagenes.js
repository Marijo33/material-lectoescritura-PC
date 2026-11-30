/* Ajustes de las ilustraciones de la ficha con el mouse o el teclado. */
const acotarImagen = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

function variacionDeTamano(dx, dy, ancho, alto) {
  const horizontal = dx / Math.max(ancho, 1);
  const vertical = dy / Math.max(alto, 1);
  return Math.abs(horizontal) >= Math.abs(vertical) ? horizontal : vertical;
}

function guardarMedidasImagen(datos, medidas) {
  const cambio = Object.keys(medidas).some(campo => datos[campo] !== medidas[campo]);
  if (cambio) Object.assign(datos, medidas);
  return cambio;
}

function ajustarImagenPrincipal(figura, dibujo, datos, redimensionar) {
  const A = window.ActividadesNuevas;
  const contenedor = figura.parentElement;
  const escalaVista = contenedor.currentCSSZoom || 1;
  const marco = contenedor.getBoundingClientRect();
  const estilo = getComputedStyle(contenedor);
  const rellenoIzquierdo = parseFloat(estilo.paddingLeft) * escalaVista;
  const anchoTotal = contenedor.clientWidth * escalaVista - rellenoIzquierdo - parseFloat(estilo.paddingRight) * escalaVista;
  const caja = dibujo.getBoundingClientRect();
  const izquierda = acotarImagen(caja.left - marco.left - rellenoIzquierdo, 0, Math.max(0, anchoTotal - caja.width));
  const arriba = datos.imagen_y ?? 0;
  const estiloOriginal = figura.getAttribute("style") || "";
  const libre = figura.classList.contains("imagen-libre");
  let medidas;
  return {
    mover(dx, dy) {
      const ancho = redimensionar
        ? acotarImagen(caja.width * (1 + variacionDeTamano(dx, dy, caja.width, caja.height)), anchoTotal * .1, anchoTotal - izquierda)
        : caja.width;
      const disponible = Math.max(0, anchoTotal - ancho);
      const posicion = acotarImagen(izquierda + (redimensionar ? 0 : dx), 0, disponible);
      medidas = {
        imagen_ancho: Math.round(acotarImagen(ancho / Math.max(anchoTotal, 1) * 100, 10, 100)),
        imagen_x: disponible > .5 ? Math.round(posicion / disponible * 100) : datos.imagen_x ?? 50,
        imagen_y: Math.round(acotarImagen(arriba + (redimensionar ? 0 : dy / escalaVista), 0, 240)),
      };
      A.ubicarImagen(figura, medidas.imagen_ancho, medidas.imagen_x, medidas.imagen_y);
    },
    guardar: () => guardarMedidasImagen(datos, medidas),
    cancelar() {
      figura.setAttribute("style", estiloOriginal);
      figura.classList.toggle("imagen-libre", libre);
    },
  };
}

function ajustarLecturaLateral(figura, dibujo, datos, redimensionar) {
  const A = window.ActividadesNuevas;
  const contenedor = figura.parentElement;
  const caja = dibujo.getBoundingClientRect();
  const zoom = contenedor.currentCSSZoom || 1;
  const columnas = getComputedStyle(contenedor).gridTemplateColumns.split(/\s+/);
  const indice = contenedor.dataset.imagenPosicion === "derecha" ? 1 : 0;
  const anchoColumna = parseFloat(columnas[indice]) || contenedor.clientWidth;
  const margen = Math.max(0, (anchoColumna - caja.width / zoom) / 2);
  const escala = datos.imagen_lado_escala ?? 100;
  const x = acotarImagen(datos.imagen_lado_x ?? 0, -margen, margen);
  const y = datos.imagen_lado_y ?? 0;
  const escalaMaxima = datos.imagen_tamano === "grande" ? 120 : 150;
  let medidas;
  function aplicar(ajuste) {
    A.escalarImagenLateral(figura, ajuste.imagen_lado_escala);
    figura.style.setProperty("--imagen-lado-x", `${ajuste.imagen_lado_x}px`);
    figura.style.setProperty("--imagen-lado-y", `${ajuste.imagen_lado_y}px`);
  }
  return {
    mover(dx, dy) {
      medidas = {
        imagen_lado_escala: redimensionar
          ? Math.round(acotarImagen(escala * (1 + variacionDeTamano(dx, dy, caja.width, caja.height)), 50, escalaMaxima))
          : escala,
        imagen_lado_x: Math.round(acotarImagen(x + (redimensionar ? 0 : dx / zoom), -margen, margen)),
        imagen_lado_y: redimensionar ? y : Math.round(acotarImagen(y + dy / zoom, 0, 300)),
      };
      aplicar(medidas);
    },
    guardar: () => guardarMedidasImagen(datos, medidas),
    cancelar: () => aplicar({
      imagen_lado_escala: escala, imagen_lado_x: datos.imagen_lado_x ?? 0, imagen_lado_y: y,
    }),
  };
}

function ajustarDibujoDeEjercicio(dibujo, { marco, ajuste, guardar }, redimensionar) {
  const A = window.ActividadesNuevas;
  const caja = dibujo.getBoundingClientRect();
  const zoom = marco.currentCSSZoom || 1;
  const margen = marco.getBoundingClientRect().width - caja.width;
  const baseX = Number(getComputedStyle(marco).getPropertyValue("--posicion-x")) * 100;
  const inicial = { ...ajuste };
  let medidas = inicial;
  return {
    mover(dx, dy) {
      medidas = { ...inicial };
      if (redimensionar) {
        medidas.escala = Math.round(acotarImagen((inicial.escala ?? 100) * (1 + variacionDeTamano(dx, dy, caja.width, caja.height)), 50, 200));
      } else {
        if (dx && margen > .5) medidas.x = Math.round(acotarImagen(baseX + dx / margen * 100, 0, 100));
        if (dy) medidas.y = Math.round(acotarImagen((inicial.y ?? 0) + dy / zoom, 0, 160));
      }
      A.aplicarAjusteDibujo(marco, medidas);
    },
    guardar() {
      if (JSON.stringify(inicial) === JSON.stringify(medidas)) return false;
      guardar(medidas);
      return true;
    },
    cancelar: () => A.aplicarAjusteDibujo(marco, inicial),
  };
}

function ajustarGrupoDeDibujos(dibujo, contenedor, configuracion) {
  const A = window.ActividadesNuevas;
  const caja = dibujo.getBoundingClientRect();
  const inicial = configuracion.escala_imagenes ?? 100;
  let escala = inicial;
  return {
    mover(dx, dy) {
      escala = Math.round(acotarImagen(inicial * (1 + variacionDeTamano(dx, dy, caja.width, caja.height)), 50, 200));
      A.escalarGrupo(contenedor, escala);
    },
    guardar() {
      if (escala === inicial) return false;
      if (escala === 100) delete configuracion.escala_imagenes;
      else configuracion.escala_imagenes = escala;
      return true;
    },
    cancelar: () => A.escalarGrupo(contenedor, inicial),
  };
}

function conectarAjusteImagen(dibujo, preparar, prepararGrupo) {
  const A = window.ActividadesNuevas;
  const asa = A.elemento("span", "asa-imagen");
  asa.setAttribute("aria-hidden", "true");
  asa.title = prepararGrupo ? "Arrastra para cambiar el tamaño. Con Mayús se ajusta todo el grupo." : "Arrastra para cambiar el tamaño.";
  dibujo.classList.add("imagen-ajustable");
  dibujo.tabIndex = 0;
  dibujo.setAttribute("role", "group");
  dibujo.setAttribute("aria-label", "Ajustar imagen. Usa las flechas para moverla y las teclas más y menos para cambiar el tamaño.");
  dibujo.append(asa, A.elemento("span", "guia-imagen", "Arrastra para mover · esquina para cambiar el tamaño"));
  dibujo.querySelector("img").draggable = false;

  const habilitada = () => !ocupado && !document.body.matches(".modo-vista, .modo-presentacion");
  const elegirAjuste = (redimensionar, mayus) => redimensionar && mayus && prepararGrupo
    ? prepararGrupo()
    : preparar(redimensionar);
  dibujo.addEventListener("click", evento => evento.stopPropagation());
  dibujo.addEventListener("pointerdown", evento => {
    if (evento.button !== 0 || !evento.isPrimary || !habilitada()) return;
    evento.preventDefault();
    evento.stopPropagation();
    const redimensionar = evento.target === asa;
    const ajuste = elegirAjuste(redimensionar, evento.shiftKey);
    const { pointerId, clientX, clientY } = evento;
    const clase = redimensionar ? "cambiando-tamano" : "moviendo";
    const eventos = new AbortController();
    const opciones = { signal: eventos.signal };
    let seMovio = false;
    dibujo.setPointerCapture(pointerId);
    dibujo.classList.add(clase);
    dibujo.addEventListener("pointermove", movimiento => {
      if (movimiento.pointerId !== pointerId) return;
      const dx = movimiento.clientX - clientX;
      const dy = movimiento.clientY - clientY;
      if (seMovio || Math.abs(dx) + Math.abs(dy) >= 2) {
        seMovio = true;
        ajuste.mover(dx, dy);
      }
    }, opciones);
    const terminar = (fin, confirmar) => {
      if (fin.pointerId !== pointerId) return;
      eventos.abort();
      dibujo.classList.remove(clase);
      if (!seMovio) return;
      if (confirmar && ajuste.guardar()) formulario.dispatchEvent(new Event("input"));
      else ajuste.cancelar();
    };
    dibujo.addEventListener("pointerup", fin => terminar(fin, true), opciones);
    dibujo.addEventListener("pointercancel", fin => terminar(fin, false), opciones);
    dibujo.addEventListener("lostpointercapture", fin => terminar(fin, false), opciones);
  });
  dibujo.addEventListener("keydown", evento => {
    const paso = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12],
      "+": [12, 0, true], "=": [12, 0, true], "-": [-12, 0, true] }[evento.key];
    if (!paso || !habilitada()) return;
    evento.preventDefault();
    const [dx, dy, redimensionar] = paso;
    const ajuste = elegirAjuste(redimensionar, evento.shiftKey);
    ajuste.mover(dx, dy);
    if (!ajuste.guardar()) { ajuste.cancelar(); return; }
    const selector = ".actividad.seleccionada .imagen-ajustable";
    const indice = [...bloques.querySelectorAll(selector)].indexOf(dibujo);
    formulario.dispatchEvent(new Event("input"));
    bloques.querySelectorAll(selector)[indice]?.focus({ preventScroll: true });
  });
}

function habilitarImagenesDeActividad(contenedor, actividad) {
  const A = window.ActividadesNuevas;
  const principal = contenedor.querySelector(":scope > .activity-image[data-principal]");
  const dibujoPrincipal = principal?.querySelector(".imagen-principal-dibujo");
  if (dibujoPrincipal) {
    const lateral = Boolean(contenedor.dataset.imagenPosicion);
    const ajustar = lateral ? ajustarLecturaLateral : ajustarImagenPrincipal;
    conectarAjusteImagen(dibujoPrincipal, redimensionar => ajustar(principal, dibujoPrincipal, actividad.contenido, redimensionar));
  }
  for (const dibujo of contenedor.querySelectorAll(".dibujo-en-marco")) {
    const datos = A.dibujosEditables.get(dibujo);
    const grupal = datos.marco.matches(A.GRUPO_IMAGENES);
    conectarAjusteImagen(dibujo, redimensionar => ajustarDibujoDeEjercicio(dibujo, datos, redimensionar),
      grupal ? () => ajustarGrupoDeDibujos(dibujo, contenedor, actividad.configuracion) : null);
  }
}
