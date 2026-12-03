(() => {
  const control = id => document.getElementById(id);
  const lienzo = control("lienzo");
  const ctx = lienzo.getContext("2d");
  const cursorGoma = control("cursor-goma");
  const historial = [];
  let trazo = null;
  let pendiente = null;
  let seleccion = 0;
  let herramienta = "lapiz";
  let origenTexto = null;
  let posicionCursor = null;
  const editor = control("texto");
  const fuente = control("fuente");
  const indicaciones = {
    lapiz: "Dibuja con el ratón, el dedo o el lápiz digital.",
    goma: "Arrastra la goma para borrar. Ajusta su tamaño con Grosor.",
    "insertar-texto": "Toca el lugar donde quieres escribir o pulsa Intro para escribir en el centro."
  };

  function actualizarCursorGoma(e) {
    if (e) posicionCursor = { x: e.clientX, y: e.clientY };
    if (herramienta !== "goma" || !posicionCursor) {
      cursorGoma.hidden = true;
      return;
    }
    const rect = lienzo.getBoundingClientRect();
    const { x, y } = posicionCursor;
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      cursorGoma.hidden = true;
      return;
    }
    const diametro = Number(control("grosor").value) * rect.width / lienzo.width;
    cursorGoma.style.left = `${x - rect.left}px`;
    cursorGoma.style.top = `${y - rect.top}px`;
    cursorGoma.style.width = `${diametro}px`;
    cursorGoma.style.height = `${diametro}px`;
    cursorGoma.hidden = false;
  }

  control("fondo-pizarra").addEventListener("change", e => {
    lienzo.dataset.fondo = e.target.value;
  });
  const alternar = control("alternar-herramientas");
  const herramientas = control("herramientas-pizarra");
  alternar.addEventListener("click", () => {
    herramientas.hidden = !herramientas.hidden;
    const expandido = !herramientas.hidden;
    const etiqueta = expandido ? "Ocultar herramientas" : "Mostrar herramientas";
    alternar.setAttribute("aria-expanded", String(expandido));
    alternar.setAttribute("aria-label", etiqueta);
    alternar.title = etiqueta;
  });

  function dibujarTrazo(objeto) {
    const [inicio, ...resto] = objeto.puntos;
    ctx.save();
    if (objeto.borrar) ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = ctx.fillStyle = objeto.color;
    ctx.lineWidth = objeto.grosor;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    if (!resto.length) {
      ctx.arc(inicio.x, inicio.y, objeto.grosor / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.moveTo(inicio.x, inicio.y);
    for (const punto of resto) ctx.lineTo(punto.x, punto.y);
    ctx.stroke();
    ctx.restore();
  }

  function pintar(objeto) {
    if (objeto.tipo === "trazo") return dibujarTrazo(objeto);
    if (objeto.tipo === "imagen") {
      ctx.drawImage(objeto.imagen, objeto.x, objeto.y, objeto.ancho, objeto.alto);
      return;
    }
    ctx.fillStyle = objeto.color;
    ctx.font = objeto.fuente;
    ctx.textBaseline = "top";
    const lineas = [""];
    for (const letra of objeto.texto) {
      const i = lineas.length - 1;
      if (ctx.measureText(lineas[i] + letra).width > lienzo.width - objeto.x) lineas.push(letra);
      else lineas[i] += letra;
    }
    const y = Math.max(0, Math.min(objeto.y, lienzo.height - lineas.length * 54));
    lineas.forEach((linea, i) => ctx.fillText(linea, objeto.x, y + i * 54));
  }

  function repintar() {
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    historial.forEach(pintar);
    if (trazo) pintar(trazo);
  }

  function activar(modo) {
    seleccion++;
    pendiente = null;
    herramienta = modo;
    lienzo.dataset.herramienta = modo;
    actualizarCursorGoma();
    control("imagen").value = "";
    for (const id of Object.keys(indicaciones)) {
      control(id).setAttribute("aria-pressed", String(id === modo));
    }
    control("opciones-fuente").hidden = modo !== "insertar-texto";
    control("aviso-pizarra").textContent = indicaciones[modo];
  }

  function preparar(objeto) {
    pendiente = objeto;
    control("lapiz").setAttribute("aria-pressed", "false");
    control("aviso-pizarra").textContent = "Toca la pizarra para colocarlo o pulsa Intro para centrarlo. Esc cancela.";
    lienzo.focus();
  }

  function colocar(x, y) {
    const objeto = pendiente;
    objeto.x = Math.max(0, Math.min(x, lienzo.width - objeto.ancho));
    objeto.y = Math.max(0, Math.min(y, lienzo.height - objeto.alto));
    pintar(objeto);
    historial.push(objeto);
    control("deshacer").disabled = false;
    activar("lapiz");
  }

  for (const id of Object.keys(indicaciones)) {
    control(id).addEventListener("click", () => {
      activar(id);
      if (id === "insertar-texto") lienzo.focus();
    });
  }
  control("grosor").addEventListener("input", e => {
    control("medida").value = e.target.value;
    actualizarCursorGoma();
  });
  control("abrir-imagen").addEventListener("click", () => control("imagen").click());

  function escribir(x, y) {
    const ancho = Math.min(600, Math.max(300, lienzo.width - x));
    x = Math.min(x, lienzo.width - 300);
    y = Math.min(y, lienzo.height - 70);
    origenTexto = { x, y };
    editor.style.left = (100 * x / lienzo.width) + "%";
    editor.style.top = (100 * y / lienzo.height) + "%";
    editor.style.width = (100 * ancho / lienzo.width) + "%";
    editor.style.fontFamily = '"' + fuente.value + '"';
    editor.style.color = control("color").value;
    editor.hidden = false;
    editor.focus();
    control("aviso-pizarra").textContent = "Escribe aquí. Intro coloca el texto y Esc lo cancela.";
  }

  function cerrarTexto(guardar) {
    if (!origenTexto) return;
    const texto = editor.value.trim();
    if (guardar && texto) {
      const objeto = { tipo: "texto", ...origenTexto, texto, color: editor.style.color,
        fuente: "36px " + editor.style.fontFamily };
      historial.push(objeto);
      pintar(objeto);
      if (!document.fonts.check(objeto.fuente)) {
        document.fonts.load(objeto.fuente).then(repintar).catch(() => {});
      }
      control("deshacer").disabled = false;
    }
    origenTexto = null;
    editor.hidden = true;
    editor.value = "";
    control("aviso-pizarra").textContent = indicaciones[herramienta];
  }

  editor.addEventListener("blur", () => cerrarTexto(true));
  editor.addEventListener("keydown", e => {
    if (!e.isComposing && (e.key === "Enter" || e.key === "Escape")) {
      e.preventDefault();
      cerrarTexto(e.key === "Enter");
      lienzo.focus();
    }
  });
  control("imagen").addEventListener("change", async e => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    activar("lapiz");
    const actual = seleccion;
    try {
      const imagen = new Image();
      imagen.src = await new Promise((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(lector.result);
        lector.onerror = () => reject(lector.error);
        lector.readAsDataURL(archivo);
      });
      await imagen.decode();
      if (actual !== seleccion) return;
      const escala = Math.min(1, 650 / imagen.naturalWidth, 450 / imagen.naturalHeight);
      preparar({ tipo: "imagen", imagen, ancho: imagen.naturalWidth * escala, alto: imagen.naturalHeight * escala });
    } catch {
      if (actual === seleccion) control("aviso-pizarra").textContent = "No se pudo abrir la imagen. Prueba con un archivo PNG o JPG.";

    }
  });

  function punto(e) {
    const rect = lienzo.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * lienzo.width / rect.width,
      y: (e.clientY - rect.top) * lienzo.height / rect.height };
  }

  lienzo.addEventListener("pointerdown", e => {
    if (e.button !== 0 || trazo) return;
    cerrarTexto(true);
    const p = punto(e);
    if (pendiente) return colocar(p.x, p.y);
    if (herramienta === "insertar-texto") {
      e.preventDefault();
      escribir(p.x, p.y);
      return;
    }
    trazo = { tipo: "trazo", borrar: herramienta === "goma", puntero: e.pointerId, puntos: [p], color: control("color").value, grosor: Number(control("grosor").value) };
    lienzo.setPointerCapture(e.pointerId);
    dibujarTrazo(trazo);
  });
  lienzo.addEventListener("pointermove", e => {
    actualizarCursorGoma(e);
    if (!trazo || trazo.puntero !== e.pointerId) return;
    const puntos = trazo.puntos;
    const siguiente = punto(e);
    dibujarTrazo({ ...trazo, puntos: [puntos[puntos.length - 1], siguiente] });
    puntos.push(siguiente);
  });
  lienzo.addEventListener("pointerenter", actualizarCursorGoma);
  lienzo.addEventListener("pointerleave", () => {
    posicionCursor = null;
    cursorGoma.hidden = true;
  });
  function terminar(e) {
    if (!trazo || trazo.puntero !== e.pointerId) return;
    historial.push(trazo);
    trazo = null;
    control("deshacer").disabled = false;
  }
  lienzo.addEventListener("lostpointercapture", terminar);
  lienzo.addEventListener("pointerup", terminar);
  lienzo.addEventListener("pointercancel", terminar);
  lienzo.addEventListener("keydown", e => {
    if (e.key === "Escape") activar("lapiz");
    if (herramienta === "insertar-texto" && e.key === "Enter") {
      e.preventDefault();
      escribir(lienzo.width / 2, lienzo.height / 2);
    }
    if (pendiente && e.key === "Enter") {
      e.preventDefault();
      colocar((lienzo.width - pendiente.ancho) / 2, (lienzo.height - pendiente.alto) / 2);
    }
  });
  control("deshacer").addEventListener("click", () => {
    if (trazo) return;
    historial.pop();
    repintar();
    control("deshacer").disabled = !historial.length;
  });
})();
