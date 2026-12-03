/* Asociación: palabras que se enlazan con dibujos o pistas de texto. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, boton, campo, selector, imagenDeEjercicio, controlImagen, reconstruir, retroalimentacion, TAMANOS } = A;

  function trazarPares(contenedor, orden, pares) {
    const ns = "http://www.w3.org/2000/svg";
    const trazos = document.createElementNS(ns, "svg");
    trazos.setAttribute("class", "association-lines");
    trazos.setAttribute("aria-hidden", "true");
    trazos.setAttribute("viewBox", `0 0 100 ${orden.length * 100}`);
    trazos.setAttribute("preserveAspectRatio", "none");
    for (const [origen, indice] of Object.entries(pares)) {
      const destino = orden.indexOf(indice);
      if (destino < 0) continue;
      const linea = document.createElementNS(ns, "line");
      linea.setAttribute("x1", "0");
      linea.setAttribute("y1", String(Number(origen) * 100 + 50));
      linea.setAttribute("x2", "100");
      linea.setAttribute("y2", String(destino * 100 + 50));
      linea.setAttribute("vector-effect", "non-scaling-stroke");
      trazos.append(linea);
    }
    if (trazos.childElementCount) contenedor.append(trazos);
  }

  A.registrar("palabra_imagen", {
    nombre: ["Relacionar palabras", "Une palabras con dibujos o pistas de texto.", "match"],
    pasos: ["Escribe cada palabra.", "Agrega un dibujo o una pista de texto.", "Pulsa Mezclar opciones para cambiar el orden."],
    formulario(contenedor, actual) {
      const contenido = actual.contenido;
      // Orden guardado de las imágenes; si falta o no corresponde, el mismo que usa la vista.
      const ordenActual = () => {
        const orden = actual.configuracion.orden_imagenes;
        const valido = Array.isArray(orden) && [...orden].sort((a, b) => a - b).join() === contenido.pares.map((_, j) => j).join();
        return valido ? [...orden] : contenido.pares.map((_, j) => j).reverse();
      };
      selector(contenedor, "Tamaño de las imágenes", actual.configuracion.tamano_imagenes || "mediana", TAMANOS, v => {
        if (v === "mediana") delete actual.configuracion.tamano_imagenes; else actual.configuracion.tamano_imagenes = v;
        delete actual.configuracion.escala_imagenes;
      });
      const etiquetaMezcla = () => contenido.pares.some(par => par.pista?.trim() && !par.imagen) ? "Mezclar opciones" : "Mezclar imágenes";
      contenido.pares.forEach((par, i) => {
        const grupo = elemento("section", "item-editor");
        grupo.append(elemento("h3", "", `Par ${i + 1}`));
        campo(grupo, "Palabra", par.palabra, v => { par.palabra = v; }, { maxLength: 100 });
        campo(grupo, "Pista de texto", par.pista, v => { par.pista = v; }, { maxLength: 120, placeholder: "Ej.: Mueble para comer" });
        controlImagen(grupo, par, "Añadir dibujo de la palabra", { tamano: false });
        const quitar = boton("Eliminar par", () => {
          // Las demás imágenes conservan su lugar; el orden se lee antes de quitar el par.
          const orden = ordenActual().filter(j => j !== i).map(j => j > i ? j - 1 : j);
          contenido.pares.splice(i, 1);
          actual.configuracion.orden_imagenes = orden;
          reconstruir();
        }, "small-secondary");
        quitar.disabled = contenido.pares.length <= 1;
        grupo.append(quitar); contenedor.append(grupo);
      });
      // Una opción frente a su propia palabra facilita adivinar la relación.
      const alineadas = ordenActual().map((indice, fila) => indice === fila ? fila + 1 : 0).filter(Boolean);
      if (alineadas.length && contenido.pares.length > 1) {
        contenedor.append(elemento("p", "field-help field-warning", alineadas.length === 1
          ? `La opción del par ${alineadas[0]} está frente a su palabra. Pulsa ${etiquetaMezcla()}.`
          : `Las opciones de los pares ${alineadas.join(", ")} están frente a su palabra. Pulsa ${etiquetaMezcla()}.`));
      }
      if (contenido.pares.length < 20) contenedor.append(boton("+ Agregar par", () => {
        // La imagen nueva va al final, sin mover las que ya estaban.
        actual.configuracion.orden_imagenes = [...ordenActual(), contenido.pares.length];
        contenido.pares.push({ palabra: "Nueva palabra", imagen: "" });
        reconstruir();
      }));
      contenedor.append(boton(etiquetaMezcla(), () => {
        // Se busca un orden distinto al actual donde ninguna opción quede frente a su palabra.
        const anterior = JSON.stringify(ordenActual());
        let orden = contenido.pares.map((_, i) => i);
        for (let intento = 0; intento < 100; intento++) {
          orden = contenido.pares.map((_, i) => i);
          for (let i = orden.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [orden[i], orden[j]] = [orden[j], orden[i]]; }
          if (orden.every((indice, fila) => indice !== fila) && (orden.length < 3 || JSON.stringify(orden) !== anterior)) break;
        }
        actual.configuracion.orden_imagenes = orden; reconstruir();
      }));
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const contenido = actividad.contenido;
      const columnas = elemento("div", "picture-association");
      const orden = soluciones ? contenido.pares.map((_, i) => i) : actividad.configuracion.orden_imagenes || contenido.pares.map((_, i) => i).reverse();
      contenido.pares.forEach((par, i) => {
        const activa = interactivo && estado.palabra === i;
        const asociada = interactivo && estado.pares[i] !== undefined;
        const palabra = interactivo ? boton("", () => {
          estado.palabra = activa ? null : i;
          const destino = activa ? `[data-pareja="${i}"]` : ".association-picture";
          redibujar().querySelector(destino)?.focus({ preventScroll: true });
        }, "association-word")
          : elemento("div", "association-word");
        palabra.style.gridRow = String(i + 1);
        palabra.append(elemento("span", "association-caption", par.palabra));
        if (interactivo) {
          palabra.setAttribute("aria-pressed", String(activa));
          palabra.dataset.pareja = String(i);
          palabra.classList.toggle("chosen", estado.palabra === i);
          if (asociada) {
            palabra.classList.add("association-linked");
            palabra.append(elemento("span", "association-tag", String.fromCharCode(65 + orden.indexOf(estado.pares[i]))));
          }
        }
        columnas.append(palabra);
      });
      orden.forEach((indice, j) => {
        const par = contenido.pares[indice];
        if (!par) return;
        const label = String.fromCharCode(65 + j);
        const card = interactivo ? boton("", () => {
          if (estado.palabra === null) return;
          Object.keys(estado.pares).forEach(k => { if (estado.pares[k] === indice) delete estado.pares[k]; });
          estado.pares[estado.palabra] = indice;
          estado.palabra = null;
          redibujar().querySelector(`[data-opcion="${indice}"]`)?.focus({ preventScroll: true });
        }, "association-picture") : elemento("div", "association-picture");
        card.style.gridRow = String(j + 1);
        if (par.imagen) card.append(imagenDeEjercicio(par, par.pista || `Opción ${label}`,
          "pair-image", actividad.configuracion.tamano_imagenes ?? "mediana"));
        else if (par.pista) card.append(elemento("span", "association-caption", par.pista));
        else card.append(elemento("span", "association-caption image-placeholder", "Añade una pista"));
        if (interactivo) {
          card.dataset.opcion = String(indice);
          card.prepend(elemento("span", "association-tag", label));
          card.classList.toggle("association-linked", Object.values(estado.pares).includes(indice));
        }
        columnas.append(card);
      });
      const unidos = soluciones ? Object.fromEntries(contenido.pares.map((_, i) => [i, i])) : interactivo ? estado.pares : {};
      if (Object.keys(unidos).length) trazarPares(columnas, orden, unidos);
      contenedor.append(columnas);
      if (interactivo) {
        contenedor.append(elemento("p", "field-help", "Selecciona una palabra y después su dibujo o pista."));
        retroalimentacion(contenedor, () => contenido.pares.every((_, i) => estado.pares[i] === i), () => { estado.pares = {}; estado.palabra = null; redibujar(); });
      }
    },
  });
})();
