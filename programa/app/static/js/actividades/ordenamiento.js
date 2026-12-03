/* Formación y ordenamiento: sílabas y palabras. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, boton, campo, listaCampos, mezclar, imagenDeEjercicio, controlImagen, quitarBoton, reconstruir, cambio, retroalimentacion } = A;
  A.registrar("ordenar_silabas", {
    nombre: ["Ordenar sílabas", "Forma palabras usando todas las sílabas.", "syllables"],
    pasos: ["Escribe la palabra que deben formar.", "Escribe una sílaba en cada casilla.", "Pulsa Mezclar sílabas para desordenarlas."],
    formulario(contenedor, actual) {
      const contenido = actual.contenido;
      contenido.ejercicios.forEach((ejercicio, i) => {
        const grupo = elemento("section", "item-editor");
        grupo.append(elemento("h3", "", `Ejercicio ${i + 1}`));
        campo(grupo, "Palabra que deben formar", ejercicio.respuesta, v => { ejercicio.respuesta = v; }, { maxLength: 100 });
        listaCampos(grupo, "Sílabas de la palabra", ejercicio.silabas, {
          limite: 10,
          ayuda: "Escribe una sílaba por casilla y usa Mezclar para desordenarlas.",
          extras: [boton("Mezclar sílabas", () => { mezclar(ejercicio.silabas); reconstruir(); }, "small-secondary")],
        });
        campo(grupo, "Pista de texto (opcional)", ejercicio.pista, v => { ejercicio.pista = v; }, { maxLength: 120, placeholder: "Ej.: Mueble para comer" });
        controlImagen(grupo, ejercicio, "Añadir dibujo junto a las sílabas (opcional)");
        const quitar = boton("Eliminar ejercicio", () => { contenido.ejercicios.splice(i, 1); reconstruir(); }, "small-secondary");
        quitar.disabled = contenido.ejercicios.length <= 1;
        grupo.append(quitar); contenedor.append(grupo);
      });
      if (contenido.ejercicios.length < 30) contenedor.append(boton("+ Agregar ejercicio", () => { contenido.ejercicios.push({ silabas: ["sa", "ca"], respuesta: "casa" }); reconstruir(); }));
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const contenido = actividad.contenido;
      contenido.ejercicios.forEach((ejercicio, i) => {
        const grupo = elemento("section", "syllable-exercise");
        const fila = elemento("div", "syllable-exercise-row");
        const trabajo = elemento("div", "syllable-work");
        const silabas = elemento("div", "syllable-choices");
        const orden = estado.orden[i] || [];
        ejercicio.silabas.forEach((silaba, j) => {
          if (interactivo) {
            const ficha = boton(silaba, () => { (estado.orden[i] ||= []).push(j); redibujar(); }, "syllable-chip");
            ficha.disabled = orden.includes(j);
            silabas.append(ficha);
          } else silabas.append(elemento("span", "syllable-chip", silaba));
        });
        const palabra = elemento("p", "formed-word", soluciones ? ejercicio.respuesta : orden.map(j => ejercicio.silabas[j]).join(""));
        if (interactivo) palabra.setAttribute("role", "status");
        trabajo.append(silabas, palabra);
        fila.append(trabajo);
        if (ejercicio.imagen) fila.append(imagenDeEjercicio(ejercicio, ejercicio.pista || "Imagen de apoyo para formar la palabra", "exercise-image"));
        else if (ejercicio.pista) fila.append(elemento("p", "exercise-clue", ejercicio.pista));
        grupo.append(fila);
        if (interactivo && orden.length) grupo.append(boton("Deshacer", () => { orden.pop(); redibujar(); }, "small-secondary"));
        contenedor.append(grupo);
      });
      if (interactivo) retroalimentacion(contenedor, () => contenido.ejercicios.every((e,i) => (estado.orden[i] || []).length === e.silabas.length && (estado.orden[i] || []).map(j => e.silabas[j]).join("").toLocaleLowerCase("es") === e.respuesta.toLocaleLowerCase("es")), () => { estado.orden = {}; redibujar(); });
    },
  });
  A.registrar("ordenar_palabras", {
    nombre: ["Ordenar palabras", "Forma oraciones con palabras desordenadas.", "sort"],
    pasos: ["Escribe la oración correcta.", "Las palabras se desordenan solas.", "Pulsa Mezclar para cambiar el orden."],
    formulario(contenedor, actividad) {
      const ejercicios = actividad.contenido.ejercicios;
      ejercicios.forEach((ejercicio, i) => {
        const grupo = elemento("section", "item-editor");
        grupo.append(elemento("h3", "", `Oración ${i + 1}`));
        const ejemplo = elemento("p", "word-example");
        const pintar = () => { ejemplo.textContent = `Así lo verá el estudiante: ${ejercicio.palabras.join(" / ")}`; };
        campo(grupo, "Oración correcta", ejercicio.respuesta, v => {
          ejercicio.respuesta = v;
          ejercicio.palabras = v.trim().split(/\s+/).filter(Boolean);
          mezclar(ejercicio.palabras); pintar();
        }, { maxLength: 300 });
        grupo.append(ejemplo, boton("Mezclar palabras", () => { mezclar(ejercicio.palabras); pintar(); cambio(); }, "small-secondary"), quitarBoton("Eliminar oración", ejercicios, i));
        pintar(); contenedor.append(grupo);
      });
      if (ejercicios.length < 20) contenedor.append(boton("+ Agregar oración", () => { ejercicios.push({ palabras: ["brilla.", "El", "sol"], respuesta: "El sol brilla." }); reconstruir(); }));
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const ejercicios = actividad.contenido.ejercicios;
      ejercicios.forEach((ejercicio, i) => {
        const grupo = elemento("section", "syllable-exercise");
        const fichas = elemento("div", "syllable-choices word-choices");
        const orden = estado.orden[i] || [];
        ejercicio.palabras.forEach((palabra, j) => {
          if (interactivo) {
            const ficha = boton(palabra, () => { (estado.orden[i] ||= []).push(j); redibujar(); }, "syllable-chip");
            ficha.disabled = orden.includes(j);
            fichas.append(ficha);
          } else fichas.append(elemento("span", "syllable-chip", palabra));
        });
        grupo.append(fichas);
        grupo.append(elemento("p", "formed-word formed-sentence", soluciones ? ejercicio.respuesta : interactivo ? orden.map(j => ejercicio.palabras[j]).join(" ") : ""));
        if (interactivo && orden.length) grupo.append(boton("Deshacer", () => { orden.pop(); redibujar(); }, "small-secondary"));
        contenedor.append(grupo);
      });
      if (interactivo) retroalimentacion(contenedor, () => ejercicios.every((e, i) => (estado.orden[i] || []).map(j => e.palabras[j]).join(" ") === e.respuesta), () => { estado.orden = {}; redibujar(); });
    },
  });
})();
