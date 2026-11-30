/* Matemática: operaciones básicas y conteo y lectura de números. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, boton, campo, selector, quitarBoton, reconstruir, azar, entero, retroalimentacion,
    comparable, respuestaEscrita, controlImagen, fuenteImagen, enmarcarDibujo } = A;
  const SIGNOS = { "+": "+", "-": "−", x: "×", "÷": "÷" };
  const MAXIMO_OPERANDO = 9999;
  const limitesDeConteo = modo => modo === "contar" ? [1, 20] : [0, 999];
  const dentroDelRango = (valor, minimo, maximo) => Number.isInteger(valor) && valor >= minimo && valor <= maximo;
  const CONSIGNAS_NUMERO = { contar: "Cuenta las figuras y escribe el número.", a_letras: "Escribe cada número con letras.", a_numero: "Lee el número y escríbelo con cifras." };
  const FIGURAS = [["estrella", "Estrellas"], ["manzana", "Manzanas"], ["pelota", "Pelotas"], ["flor", "Flores"]];
  const figuraIncluida = figura => `/static/img/figuras/${figura || "estrella"}.svg`;
  const UNIDADES = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez",
    "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte",
    "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
  const DECENAS = { 3: "treinta", 4: "cuarenta", 5: "cincuenta", 6: "sesenta", 7: "setenta", 8: "ochenta", 9: "noventa" };
  const CENTENAS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];
  function numeroALetras(n) {
    if (n < 30) return UNIDADES[n];
    if (n < 100) return DECENAS[Math.floor(n / 10)] + (n % 10 ? ` y ${UNIDADES[n % 10]}` : "");
    if (n === 100) return "cien";
    return CENTENAS[Math.floor(n / 100)] + (n % 100 ? ` ${numeroALetras(n % 100)}` : "");
  }
  function resultado({ a, operador, b }) {
    if (!dentroDelRango(a, 0, MAXIMO_OPERANDO) || !dentroDelRango(b, 0, MAXIMO_OPERANDO)
        || (operador === "-" && b > a) || (operador === "÷" && (!b || a % b))) return null;
    return ({ "+": a + b, "-": a - b, x: a * b, "÷": a / b })[operador];
  }
  function respuestaConCifras(estado, i, interactivo, solucion, soluciones) {
    const respuesta = respuestaEscrita(estado, i, interactivo, solucion, soluciones);
    if (interactivo) {
      respuesta.inputMode = "numeric";
      respuesta.pattern = "\\s*[0-9]+\\s*";
      respuesta.title = "Escribe el número solo con cifras.";
    }
    return respuesta;
  }
  A.numeroALetras = numeroALetras;
  A.registrar("operaciones", {
    nombre: ["Operaciones", "Suma, resta, multiplicación y división.", "plus"],
    pasos: ["Elige la operación y hasta qué número.", "Pulsa Generar al azar o escribe cada operación.", "Elige si se muestran en fila o en columna."],
    formulario(contenedor, actividad) {
      const ejercicios = actividad.contenido.ejercicios;
      const configuracion = actividad.configuracion;
      selector(contenedor, "Cómo se muestran", configuracion.disposicion || "horizontal", [["horizontal", "En fila (3 + 2 = __)"], ["vertical", "En columna"]], v => { configuracion.disposicion = v; });
      const generador = elemento("section", "item-editor");
      generador.append(elemento("h3", "", "Generar al azar"));
      const opciones = { operador: "+", hasta: 10, cantidad: 6 };
      selector(generador, "Operación", opciones.operador, [["+", "Suma"], ["-", "Resta"], ["x", "Multiplicación"], ["÷", "División"], ["mixto", "Mezcladas"]], v => { opciones.operador = v; }, false);
      selector(generador, "Números hasta", opciones.hasta, [[10, "10"], [20, "20"], [50, "50"], [100, "100"]], v => { opciones.hasta = Number(v); }, false);
      selector(generador, "Cantidad", opciones.cantidad, [4, 6, 8, 10, 12].map(n => [n, String(n)]), v => { opciones.cantidad = Number(v); }, false);
      generador.append(boton("Generar al azar", () => {
        ejercicios.splice(0, ejercicios.length, ...Array.from({ length: opciones.cantidad }, () => {
          const operador = opciones.operador === "mixto" ? ["+", "-", "x", "÷"][azar(0, 3)] : opciones.operador;
          const tope = ["x", "÷"].includes(operador) ? Math.min(10, opciones.hasta) : opciones.hasta;
          let a = azar(0, tope), b = azar(0, tope);
          if (operador === "-" && b > a) [a, b] = [b, a];
          if (operador === "÷") { b = azar(1, tope); a = b * azar(0, tope); }
          return { a, operador, b };
        }));
        reconstruir();
      }, "small-secondary"));
      contenedor.append(generador, elemento("p", "field-help", "En una resta, el primer número debe ser mayor o igual al segundo. La división debe ser exacta y con un divisor distinto de cero."));
      ejercicios.forEach((ejercicio, i) => {
        const fila = elemento("div", "operation-edit-row");
        campo(fila, `Número ${i + 1}a`, ejercicio.a, v => { ejercicio.a = entero(v); }, { type: "number", min: 0, max: MAXIMO_OPERANDO });
        selector(fila, "Signo", ejercicio.operador, Object.entries(SIGNOS).map(([valor, signo]) => [valor, signo]), v => { ejercicio.operador = v; });
        campo(fila, `Número ${i + 1}b`, ejercicio.b, v => { ejercicio.b = entero(v); }, { type: "number", min: 0, max: MAXIMO_OPERANDO });
        const quitar = quitarBoton("×", ejercicios, i);
        quitar.setAttribute("aria-label", `Eliminar operación ${i + 1}`);
        fila.append(quitar);
        fila.querySelectorAll("label").forEach(label => { label.firstChild.textContent = ""; });
        contenedor.append(fila);
      });
      if (ejercicios.length < 30) contenedor.append(boton("+ Agregar operación", () => { ejercicios.push({ a: 1, operador: "+", b: 1 }); reconstruir(); }));
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const ejercicios = actividad.contenido.ejercicios;
      const vertical = actividad.configuracion.disposicion === "vertical";
      const grilla = elemento("div", `operations ${vertical ? "operations-vertical" : ""}`);
      ejercicios.forEach((ejercicio, i) => {
        const caja = elemento("div", "operation");
        const respuesta = respuestaConCifras(estado, i, interactivo, resultado(ejercicio) ?? "", soluciones);
        const [a, b] = [ejercicio.a, ejercicio.b].map(n => dentroDelRango(n, 0, MAXIMO_OPERANDO) ? n : "___");
        if (vertical) {
          caja.append(elemento("span", "operation-number", String(a)), elemento("span", "operation-number", `${SIGNOS[ejercicio.operador]} ${b}`), respuesta);
        } else caja.append(elemento("span", "", `${a} ${SIGNOS[ejercicio.operador]} ${b} =`), respuesta);
        grilla.append(caja);
      });
      contenedor.append(grilla);
      if (interactivo) retroalimentacion(contenedor, () => ejercicios.every((e, i) => {
        const valor = estado.escritas[i]?.trim() || "";
        return /^[0-9]+$/.test(valor) && Number(valor) === resultado(e);
      }), () => { estado.escritas = {}; redibujar(); });
    },
  });
  A.registrar("conteo_numeros", {
    nombre: ["Contar y leer números", "Contar figuras o escribir números en letras.", "abacus"],
    pasos: ["Elige qué deben hacer con cada número.", "Escribe los números o pulsa Generar al azar.", "En conteo, elige la figura que contarán."],
    formulario(contenedor, actividad) {
      const ejercicios = actividad.contenido.ejercicios;
      const configuracion = actividad.configuracion;
      selector(contenedor, "Qué deben hacer", configuracion.modo || "contar", [["contar", "Contar figuras y escribir el número"], ["a_letras", "Leer el número y escribirlo en letras"], ["a_numero", "Leer el número en letras y escribirlo con cifras"]], v => {
        // Si la consigna no fue cambiada por el docente, se ajusta al nuevo modo.
        const consigna = document.getElementById("actividad-consigna");
        if (consigna && Object.values(CONSIGNAS_NUMERO).includes(consigna.value.trim())) consigna.value = CONSIGNAS_NUMERO[v];
        configuracion.modo = v;
        if (v !== "contar") ejercicios.forEach(e => { if (typeof e.numero !== "number") e.numero = 1; });
        else ejercicios.forEach(e => { if (typeof e.numero === "number" && (e.numero < 1 || e.numero > 20)) e.numero = Math.min(20, Math.max(1, e.numero % 20 || 1)); });
        reconstruir();
      });
      if ((configuracion.modo || "contar") === "contar") {
        const dibujo = actividad.contenido.dibujo_conteo ||= {};
        selector(contenedor, "Figura incluida", configuracion.figura || "estrella", FIGURAS, v => {
          configuracion.figura = v;
          delete dibujo.imagen;
          reconstruir();
        }, false);
        controlImagen(contenedor, dibujo, "Añadir figura de conteo", {
          predeterminada: figuraIncluida(configuracion.figura), etiquetaCambio: "Cambiar figura de conteo",
        });
      }
      const [minimo, maximo] = limitesDeConteo(configuracion.modo || "contar");
      contenedor.append(elemento("p", "field-help", maximo === 20 ? "Para contar, usa números del 1 al 20." : "Usa números del 0 al 999."));
      ejercicios.forEach((ejercicio, i) => {
        const fila = elemento("div", "list-field");
        campo(fila, `Número ${i + 1}`, ejercicio.numero, v => { ejercicio.numero = entero(v); }, { type: "number", min: minimo, max: maximo });
        const quitar = quitarBoton("×", ejercicios, i);
        quitar.setAttribute("aria-label", `Eliminar número ${i + 1}`);
        fila.append(quitar); contenedor.append(fila);
      });
      const acciones = elemento("div", "list-actions");
      if (ejercicios.length < 20) acciones.append(boton("+ Agregar número", () => { ejercicios.push({ numero: azar(1, maximo === 20 ? 10 : 99) }); reconstruir(); }, "small-secondary"));
      acciones.append(boton("Generar al azar", () => {
        ejercicios.forEach(ejercicio => { ejercicio.numero = azar(1, maximo === 20 ? 10 : 99); }); reconstruir();
      }, "small-secondary"));
      contenedor.append(acciones);
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const ejercicios = actividad.contenido.ejercicios;
      const { modo = "contar", figura = "estrella" } = actividad.configuracion;
      const [minimo, maximo] = limitesDeConteo(modo);
      const dibujo = actividad.contenido.dibujo_conteo || {};
      const lista = elemento("div", `counting counting-${modo}`);
      const solucionesConteo = ejercicios.map((ejercicio, i) => {
        const fila = elemento("div", "counting-row");
        fila.append(elemento("span", "counting-index", `${i + 1}.`));
        const n = ejercicio.numero;
        const valido = dentroDelRango(n, minimo, maximo);
        if (modo === "contar" && valido) {
          const grupo = elemento("span", `counting-figures tamano-${dibujo.imagen_tamano || "mediana"}`);
          const incluida = figuraIncluida(figura);
          for (let k = 0; k < n; k++) {
            const img = elemento("img");
            const aplicarIncluida = () => fuenteImagen(img, incluida, dibujo.imagen_colorear);
            if (dibujo.imagen && fuenteImagen(img, dibujo.imagen, dibujo.imagen_colorear)) {
              img.addEventListener("error", aplicarIncluida, { once: true });
            } else aplicarIncluida();
            img.alt = "";
            const marco = elemento("span", "figura-conteo");
            marco.append(img);
            grupo.append(enmarcarDibujo(marco, ejercicio.ajustes_figuras?.[k] ?? {}, ajuste => {
              (ejercicio.ajustes_figuras ||= {})[k] = ajuste;
            }));
          }
          grupo.setAttribute("aria-label", `${n} figuras`);
          fila.append(grupo);
        } else {
          const enunciado = valido ? (modo === "a_letras" ? String(n) : numeroALetras(n)) : "___";
          fila.append(elemento("span", "counting-prompt", enunciado));
        }
        const solucion = valido ? (modo === "a_letras" ? numeroALetras(n) : String(n)) : "";
        const respuesta = modo === "a_letras"
          ? respuestaEscrita(estado, i, interactivo, solucion, soluciones, "answer-line")
          : respuestaConCifras(estado, i, interactivo, solucion, soluciones);
        fila.append(respuesta);
        lista.append(fila);
        return solucion;
      });
      contenedor.append(lista);
      if (interactivo) retroalimentacion(contenedor, () => solucionesConteo.every((solucion, i) => solucion && (modo === "a_letras"
        ? comparable(estado.escritas[i]) === comparable(solucion)
        : estado.escritas[i]?.trim() === solucion)), () => { estado.escritas = {}; redibujar(); });
    },
  });
})();
