/* Juegos: sopa de letras y crucigrama. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, boton, campo, listaCampos, controlImagen, imagenDeEjercicio, reconstruir, azar, cambio, retroalimentacion } = A;
  // Letras sin tildes (se conserva la Ñ) para la sopa de letras.
  const letrasSopa = texto => texto.toLocaleUpperCase("es").replace(/Ñ/g, "\u0000").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\u0000/g, "Ñ").replace(/[^A-ZÑ]/g, "");
  function generarSopa(contenido) {
    contenido.palabras.forEach((p, i) => { contenido.palabras[i] = letrasSopa(p); });
    const palabras = [...new Set(contenido.palabras.filter(Boolean))].sort((a, b) => b.length - a.length);
    const letras = palabras.join("").length;
    let tamano = Math.min(14, Math.max(6, palabras[0]?.length || 0, Math.ceil(Math.sqrt(letras * 2.2))));
    for (let intento = 0; intento < 60; intento++) {
      if (intento && intento % 15 === 0 && tamano < 14) tamano++;
      const cuadro = Array.from({ length: tamano }, () => Array(tamano).fill(""));
      const ubicaciones = [];
      const cabe = palabras.every(palabra => {
        for (let prueba = 0; prueba < 150; prueba++) {
          const direccion = Math.random() < 0.5 ? "horizontal" : "vertical";
          const [df, dc] = direccion === "horizontal" ? [0, 1] : [1, 0];
          const fila = azar(0, tamano - 1 - df * (palabra.length - 1));
          const columna = azar(0, tamano - 1 - dc * (palabra.length - 1));
          if ([...palabra].every((letra, i) => [letra, ""].includes(cuadro[fila + i * df][columna + i * dc]))) {
            [...palabra].forEach((letra, i) => { cuadro[fila + i * df][columna + i * dc] = letra; });
            ubicaciones.push({ palabra, fila, columna, direccion });
            return true;
          }
        }
        return false;
      });
      if (cabe) {
        const relleno = "ABCDEFGHIJLMNOPRSTUV";
        contenido.cuadricula = cuadro.map(fila => fila.map(letra => letra || relleno[azar(0, relleno.length - 1)]).join(""));
        contenido.ubicaciones = ubicaciones;
        return;
      }
    }
  }
  A.generarSopa = generarSopa;
  A.registrar("sopa_letras", {
    nombre: ["Sopa de letras", "Palabras escondidas en una cuadrícula.", "grid"],
    pasos: ["Escribe las palabras que deben buscar.", "La sopa se arma sola al escribir.", "Pulsa Generar otra sopa si quieres otra distribución."],
    formulario(contenedor, actividad) {
      const contenido = actividad.contenido;
      listaCampos(contenedor, "Palabras para buscar", contenido.palabras, {
        limite: 12,
        ayuda: "Las palabras se ubican en horizontal o vertical. Las tildes se quitan para que sea más fácil buscarlas.",
        alEditar: () => generarSopa(contenido),
        extras: [boton("Generar otra sopa", () => { generarSopa(contenido); cambio(); }, "small-secondary")],
      });
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const { palabras = [], cuadricula = [], ubicaciones = [] } = actividad.contenido;
      const celdas = ubicacion => [...ubicacion.palabra].map((_, k) => ubicacion.direccion === "horizontal" ? `${ubicacion.fila}:${ubicacion.columna + k}` : `${ubicacion.fila + k}:${ubicacion.columna}`);
      const resaltadas = new Set(ubicaciones.filter(u => soluciones || estado.encontradas.has(u.palabra)).flatMap(celdas));
      const banco = elemento("div", "word-bank");
      palabras.forEach(palabra => banco.append(elemento("span", `word-bank-item${estado.encontradas.has(palabra) ? " found" : ""}`, palabra)));
      const tabla = elemento("div", "word-search");
      tabla.style.setProperty("--columnas", cuadricula.length || 6);
      cuadricula.forEach((fila, f) => [...fila].forEach((letra, c) => {
        const clave = `${f}:${c}`;
        const celda = interactivo ? boton(letra, () => {
          if (!estado.inicio) { estado.inicio = clave; redibujar(); return; }
          const encontrada = ubicaciones.find(u => { const lista = celdas(u); return [lista[0], lista.at(-1)].sort().join() === [estado.inicio, clave].sort().join(); });
          if (encontrada) estado.encontradas.add(encontrada.palabra);
          estado.inicio = null; redibujar();
        }, "word-search-cell") : elemento("span", "word-search-cell", letra);
        celda.classList.toggle("found", resaltadas.has(clave));
        celda.classList.toggle("chosen", estado.inicio === clave);
        tabla.append(celda);
      }));
      contenedor.append(banco, tabla);
      if (interactivo) {
        contenedor.append(elemento("p", "field-help", "Toca la primera y la última letra de cada palabra."));
        retroalimentacion(contenedor, () => palabras.every(p => estado.encontradas.has(p)), () => { estado.encontradas.clear(); estado.inicio = null; redibujar(); });
      }
    },
  });

  // Crucigrama: las palabras se cruzan en una letra común.
  const MAXIMO_CRUCIGRAMA = 15;
  function ubicar(palabras, orden, elegir) {
    const casillas = new Map();
    const clave = (f, c) => `${f}:${c}`;
    const ubicaciones = [];
    const poner = (indice, fila, columna, direccion) => {
      const [df, dc] = direccion === "horizontal" ? [0, 1] : [1, 0];
      [...palabras[indice]].forEach((letra, i) => casillas.set(clave(fila + i * df, columna + i * dc), letra));
      ubicaciones.push({ indice, fila, columna, direccion });
    };
    // Cuántas letras compartiría la palabra en ese lugar; -1 si no se puede poner.
    const cruces = (palabra, fila, columna, direccion) => {
      const [df, dc] = direccion === "horizontal" ? [0, 1] : [1, 0];
      if (casillas.has(clave(fila - df, columna - dc)) || casillas.has(clave(fila + df * palabra.length, columna + dc * palabra.length))) return -1;
      let comunes = 0;
      for (let i = 0; i < palabra.length; i++) {
        const f = fila + i * df, c = columna + i * dc;
        const actual = casillas.get(clave(f, c));
        if (actual) {
          if (actual !== palabra[i]) return -1;
          comunes++;
        } else if (casillas.has(clave(f + dc, c + df)) || casillas.has(clave(f - dc, c - df))) return -1;
      }
      return comunes === palabra.length ? -1 : comunes;
    };
    const sinUbicar = [];
    orden.forEach((indice, posicion) => {
      const palabra = palabras[indice];
      if (posicion === 0) { poner(indice, 0, 0, "horizontal"); return; }
      const opciones = [];
      for (const [lugar, letra] of casillas) {
        const [f, c] = lugar.split(":").map(Number);
        [...palabra].forEach((propia, i) => {
          if (propia !== letra) return;
          for (const direccion of ["horizontal", "vertical"]) {
            const fila = direccion === "vertical" ? f - i : f;
            const columna = direccion === "horizontal" ? c - i : c;
            const comunes = cruces(palabra, fila, columna, direccion);
            if (comunes > 0) opciones.push({ fila, columna, direccion, comunes });
          }
        });
      }
      if (!opciones.length) { sinUbicar.push(palabra); return; }
      opciones.sort((a, b) => b.comunes - a.comunes);
      const elegida = opciones[elegir(opciones.length)];
      poner(indice, elegida.fila, elegida.columna, elegida.direccion);
    });
    const filas = ubicaciones.flatMap(u => [u.fila, u.direccion === "vertical" ? u.fila + palabras[u.indice].length - 1 : u.fila]);
    const columnas = ubicaciones.flatMap(u => [u.columna, u.direccion === "horizontal" ? u.columna + palabras[u.indice].length - 1 : u.columna]);
    const [f0, c0] = [Math.min(...filas), Math.min(...columnas)];
    ubicaciones.forEach(u => { u.fila -= f0; u.columna -= c0; });
    return { ubicaciones, sinUbicar, filas: Math.max(...filas) - f0 + 1, columnas: Math.max(...columnas) - c0 + 1 };
  }
  function armarCrucigrama(contenido, alAzar = false) {
    const palabras = contenido.palabras.map(p => letrasSopa(p.palabra || ""));
    const orden = palabras.map((p, i) => i).filter(i => palabras[i]).sort((a, b) => palabras[b].length - palabras[a].length);
    contenido.sinUbicar = [];
    if (orden.length < 2) { Object.assign(contenido, { ubicaciones: [], filas: 0, columnas: 0 }); return; }
    // Se prueban muchos órdenes y cruces, y se queda el que ubica más palabras en menos espacio.
    // Sin "al azar" la semilla es fija: el crucigrama no cambia de forma mientras se escribe.
    const inicial = alAzar ? Math.floor(Math.random() * 1e9) : 1;
    let mejor = null;
    for (let intento = 0; intento < 80; intento++) {
      let semilla = inicial + intento * 2654435761;
      const aleatorio = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
      const prueba = intento === 0 && !alAzar ? orden : [...orden].sort(() => aleatorio() - 0.5);
      const elegir = cantidad => (intento === 0 && !alAzar ? 0 : Math.floor(aleatorio() * cantidad));
      const resultado = ubicar(palabras, prueba, elegir);
      if (resultado.filas > MAXIMO_CRUCIGRAMA || resultado.columnas > MAXIMO_CRUCIGRAMA) continue;
      const puntaje = [resultado.sinUbicar.length, resultado.filas * resultado.columnas];
      if (!mejor || puntaje[0] < mejor.puntaje[0] || (puntaje[0] === mejor.puntaje[0] && puntaje[1] < mejor.puntaje[1])) mejor = { ...resultado, puntaje };
    }
    if (!mejor) { Object.assign(contenido, { ubicaciones: [], filas: 0, columnas: 0 }); contenido.sinUbicar = palabras.filter(Boolean); return; }
    const inicios = [...new Set(mejor.ubicaciones.map(u => `${u.fila}:${u.columna}`))]
      .sort((a, b) => { const [fa, ca] = a.split(":").map(Number), [fb, cb] = b.split(":").map(Number); return fa - fb || ca - cb; });
    mejor.ubicaciones.forEach(u => { u.numero = inicios.indexOf(`${u.fila}:${u.columna}`) + 1; });
    mejor.ubicaciones.sort((a, b) => a.numero - b.numero || a.direccion.localeCompare(b.direccion));
    Object.assign(contenido, { ubicaciones: mejor.ubicaciones, filas: mejor.filas, columnas: mejor.columnas });
    contenido.sinUbicar = mejor.sinUbicar;
  }
  A.armarCrucigrama = armarCrucigrama;
  A.registrar("crucigrama", {
    nombre: ["Crucigrama", "Resuelve el crucigrama con dibujos o pistas de texto.", "crossword"],
    pasos: ["Escribe cada palabra y añade un dibujo o una pista de texto.", "El crucigrama se arma solo al escribir.", "Pulsa Armar otro crucigrama si quieres otra forma."],
    formulario(contenedor, actividad) {
      const contenido = actividad.contenido;
      const aviso = elemento("p", "field-help field-warning");
      const avisar = () => {
        const sueltas = contenido.sinUbicar || [];
        aviso.textContent = sueltas.length
          ? `${sueltas.join(", ")} no comparte letras con las demás palabras; cámbiala o agrega otra que se cruce.`
          : "";
        aviso.hidden = !sueltas.length;
      };
      contenedor.append(elemento("p", "field-help", "Las palabras deben compartir alguna letra para cruzarse. Las tildes se quitan para escribir en las casillas."));
      contenido.palabras.forEach((item, i) => {
        const grupo = elemento("section", "item-editor");
        grupo.append(elemento("h3", "", `Palabra ${i + 1}`));
        campo(grupo, "Palabra", item.palabra, v => { item.palabra = letrasSopa(v); armarCrucigrama(contenido); avisar(); }, { maxLength: 12 });
        campo(grupo, "Pista de texto", item.pista, v => { item.pista = v; }, { maxLength: 120, placeholder: "Ej.: Animal que maúlla" });
        controlImagen(grupo, item, "Añadir dibujo como pista", { tamano: false });
        const quitar = boton("Quitar palabra", () => { contenido.palabras.splice(i, 1); armarCrucigrama(contenido); reconstruir(); }, "small-secondary");
        quitar.disabled = contenido.palabras.length <= 2;
        grupo.append(quitar);
        contenedor.append(grupo);
      });
      contenedor.append(aviso);
      const acciones = elemento("div", "list-actions");
      if (contenido.palabras.length < 10) acciones.append(boton("+ Agregar palabra", () => { contenido.palabras.push({ palabra: "", imagen: "" }); reconstruir(); }, "small-secondary"));
      acciones.append(boton("Armar otro crucigrama", () => { armarCrucigrama(contenido, true); avisar(); cambio(); }, "small-secondary"));
      contenedor.append(acciones);
      armarCrucigrama(contenido);
      avisar();
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado }) {
      const { palabras = [], ubicaciones = [], filas = 0, columnas = 0 } = actividad.contenido;
      if (!ubicaciones.length) {
        contenedor.append(elemento("p", "image-placeholder", "Escribe al menos dos palabras que compartan una letra para armar el crucigrama."));
        return;
      }
      const letras = new Map(), numeros = new Map();
      ubicaciones.forEach(u => {
        const palabra = letrasSopa(palabras[u.indice]?.palabra || "");
        const [df, dc] = u.direccion === "horizontal" ? [0, 1] : [1, 0];
        [...palabra].forEach((letra, i) => letras.set(`${u.fila + i * df}:${u.columna + i * dc}`, letra));
        numeros.set(`${u.fila}:${u.columna}`, u.numero);
      });
      const cuadro = elemento("div", "crossword");
      cuadro.style.setProperty("--columnas", columnas);
      const entradas = [];
      for (let f = 0; f < filas; f++) for (let c = 0; c < columnas; c++) {
        const clave = `${f}:${c}`;
        if (!letras.has(clave)) { cuadro.append(elemento("span", "crossword-empty")); continue; }
        const celda = elemento("span", "crossword-cell");
        if (numeros.has(clave)) celda.append(elemento("span", "crossword-number", String(numeros.get(clave))));
        if (interactivo) {
          const input = elemento("input", "crossword-input");
          input.maxLength = 1;
          input.pattern = "\\p{L}";
          input.autocomplete = "off";
          input.spellcheck = false;
          input.value = estado.escritas[clave] ?? "";
          input.setAttribute("aria-label", `Casilla fila ${f + 1}, columna ${c + 1}`);
          const indice = entradas.length;
          entradas.push(input);
          input.addEventListener("input", evento => {
            estado.escritas[clave] = input.value;
            const siguiente = entradas[indice + 1];
            if (input.value && input.validity.valid && !evento.isComposing && siguiente) {
              // Pasa a la casilla siguiente para escribir seguido.
              siguiente.focus({ preventScroll: true });
              siguiente.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
            }
          });
          celda.append(input);
        } else if (soluciones) celda.append(elemento("span", "crossword-letter solution-answer", letras.get(clave)));
        cuadro.append(celda);
      }
      const pistas = elemento("div", "crossword-clues");
      for (const [direccion, titulo] of [["horizontal", "Horizontales →"], ["vertical", "Verticales ↓"]]) {
        const grupo = ubicaciones.filter(u => u.direccion === direccion);
        if (!grupo.length) continue;
        const columna = elemento("div", "crossword-clue-group");
        columna.append(elemento("h4", "", titulo));
        const lista = elemento("ol", "crossword-clue-list");
        grupo.forEach(u => {
          const pista = elemento("li", "crossword-clue");
          const palabra = palabras[u.indice] || {};
          pista.append(elemento("span", "crossword-clue-number", String(u.numero)));
          if (palabra.imagen) pista.append(imagenDeEjercicio(palabra, palabra.pista || `Pista ${u.numero}`, "crossword-clue-image"));
          else if (palabra.pista) pista.append(elemento("span", "crossword-clue-text", palabra.pista));
          pista.append(elemento("span", "crossword-clue-length", `${letrasSopa(palabra.palabra || "").length} letras`));
          lista.append(pista);
        });
        columna.append(lista);
        pistas.append(columna);
      }
      contenedor.append(cuadro, pistas);
      if (interactivo) {
        retroalimentacion(contenedor,
          () => [...letras].every(([clave, letra]) => letrasSopa(estado.escritas[clave] || "") === letra),
          () => { estado.escritas = {}; contenedor.querySelectorAll(".crossword-input").forEach(i => { i.value = ""; }); });
      }
    },
  });
})();
