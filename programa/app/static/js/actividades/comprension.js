/* Comprensión: selección múltiple, verdadero o falso y respuesta corta. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, boton, campo, selector, quitarBoton, reconstruir, cambio, retroalimentacion, comparable, respuestaEscrita } = A;
  A.registrar("seleccion_multiple", {
    nombre: ["Selección múltiple", "Preguntas y respuestas sobre una lectura.", "file"],
    pasos: ["Escribe la lectura de apoyo, si la hay.", "Escribe cada pregunta con sus opciones.", "Marca el círculo de la respuesta correcta."],
    conImagen: true,
    formulario(contenedor, actual) {
      const contenido = actual.contenido;
      contenido.preguntas.forEach((pregunta, i) => {
        const grupo = elemento("section", "item-editor");
        grupo.append(elemento("h3", "", `Pregunta ${i + 1}`));
        campo(grupo, "Pregunta", pregunta.pregunta, v => { pregunta.pregunta = v; }, { maxLength: 500 });
        grupo.append(elemento("p", "field-help", "Selecciona el círculo de la respuesta correcta."));
        pregunta.opciones.forEach((opcion, j) => {
          const fila = elemento("div", "option-edit-row");
          const correcta = elemento("input");
          correcta.type = "radio";
          correcta.name = `correcta-${actual.id}-${i}`;
          correcta.checked = pregunta.respuesta_correcta === j;
          correcta.setAttribute("aria-label", `Opción ${j + 1} correcta para pregunta ${i + 1}`);
          correcta.addEventListener("change", () => { pregunta.respuesta_correcta = j; cambio(); });
          fila.append(correcta);
          campo(fila, `Opción ${j + 1}`, opcion, v => { pregunta.opciones[j] = v; }, { maxLength: 300 });
          const quitar = boton("×", () => {
            pregunta.opciones.splice(j, 1);
            if (pregunta.respuesta_correcta === j) pregunta.respuesta_correcta = 0;
            else if (pregunta.respuesta_correcta > j) pregunta.respuesta_correcta--;
            reconstruir();
          }, "small-secondary");
          quitar.setAttribute("aria-label", `Eliminar opción ${j + 1}`);
          quitar.disabled = pregunta.opciones.length <= 2;
          fila.append(quitar); grupo.append(fila);
        });
        if (pregunta.opciones.length < 6) grupo.append(boton("+ Agregar opción", () => { pregunta.opciones.push("Nueva opción"); reconstruir(); }));
        const quitar = boton("Eliminar pregunta", () => { contenido.preguntas.splice(i, 1); reconstruir(); }, "small-secondary");
        quitar.disabled = contenido.preguntas.length <= 1;
        grupo.append(quitar); contenedor.append(grupo);
      });
      if (contenido.preguntas.length < 30) contenedor.append(boton("+ Agregar pregunta", () => {
        contenido.preguntas.push({ pregunta: "Nueva pregunta", opciones: ["Opción 1", "Opción 2"], respuesta_correcta: 0 }); reconstruir();
      }));
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const contenido = actividad.contenido;
      contenido.preguntas.forEach((pregunta, i) => {
        const grupo = elemento("section", "quiz-question");
        grupo.append(elemento("p", "", `${i + 1}. ${pregunta.pregunta}`));
        const opciones = elemento("div", "quiz-options");
        pregunta.opciones.forEach((opcion, j) => {
          if (interactivo) {
            const elegida = estado.quiz[i] === j;
            const correcta = pregunta.respuesta_correcta === j;
            const opcionBoton = boton("", () => { estado.quiz[i] = j; redibujar(); }, "answer-choice");
            opcionBoton.append(elemento("span", "answer-label", opcion));
            opcionBoton.classList.toggle("chosen", elegida);
            opcionBoton.classList.toggle("answer-correct", elegida && correcta);
            opcionBoton.classList.toggle("answer-incorrect", elegida && !correcta);
            if (elegida) {
              const resultado = icono(correcta ? "notice-success" : "notice-error");
              resultado.classList.add("choice-result", correcta ? "correct" : "incorrect");
              opcionBoton.append(resultado);
              opcionBoton.setAttribute("aria-label", `${opcion}. ${correcta ? "Respuesta correcta" : "Respuesta incorrecta"}`);
            }
            opcionBoton.setAttribute("aria-pressed", String(elegida)); opciones.append(opcionBoton);
          } else {
            const correcta = soluciones && pregunta.respuesta_correcta === j;
            const parrafo = elemento("p", correcta ? "solution-answer" : "");
            const marca = icono(correcta ? "choice-checked" : "choice-empty");
            marca.classList.add("choice-marker");
            parrafo.append(marca);
            if (correcta) parrafo.append(elemento("span", "solo-lectores", "Respuesta correcta: "));
            parrafo.append(` ${opcion}`);
            opciones.append(parrafo);
          }
        });
        grupo.append(opciones); contenedor.append(grupo);
      });
      if (interactivo) retroalimentacion(contenedor, () => contenido.preguntas.every((p,i) => estado.quiz[i] === p.respuesta_correcta), () => { estado.quiz = {}; redibujar(); });
    },
  });
  A.registrar("verdadero_falso", {
    nombre: ["Verdadero o falso", "Afirmaciones sobre una lectura.", "check"],
    pasos: ["Escribe la lectura de apoyo, si la hay.", "Escribe cada afirmación.", "Indica si es verdadera o falsa."],
    conImagen: true,
    formulario(contenedor, actividad) {
      const afirmaciones = actividad.contenido.afirmaciones;
      afirmaciones.forEach((afirmacion, i) => {
        const grupo = elemento("section", "item-editor");
        grupo.append(elemento("h3", "", `Afirmación ${i + 1}`));
        campo(grupo, "Afirmación", afirmacion.texto, v => { afirmacion.texto = v; }, { maxLength: 300 });
        selector(grupo, "Respuesta correcta", String(afirmacion.verdadero), [["true", "Verdadero"], ["false", "Falso"]], v => { afirmacion.verdadero = v === "true"; });
        grupo.append(quitarBoton("Eliminar afirmación", afirmaciones, i));
        contenedor.append(grupo);
      });
      if (afirmaciones.length < 30) contenedor.append(boton("+ Agregar afirmación", () => { afirmaciones.push({ texto: "Nueva afirmación", verdadero: true }); reconstruir(); }));
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const lista = elemento("ol", "true-false-list");
      actividad.contenido.afirmaciones.forEach((afirmacion, i) => {
        const fila = elemento("li", "true-false-row");
        fila.append(elemento("span", "true-false-text", afirmacion.texto));
        const casillas = elemento("span", "true-false-boxes");
        [[true, "V"], [false, "F"]].forEach(([valor, letra]) => {
          const correcta = afirmacion.verdadero === valor;
          if (interactivo) {
            const elegida = estado.quiz[i] === valor;
            const opcion = boton(letra, () => { estado.quiz[i] = valor; redibujar(); }, "tf-box");
            opcion.classList.toggle("chosen", elegida);
            opcion.setAttribute("aria-pressed", String(elegida));
            opcion.setAttribute("aria-label", valor ? "Verdadero" : "Falso");
            casillas.append(opcion);
          } else casillas.append(elemento("span", `tf-box${soluciones && correcta ? " solution-answer" : ""}`, letra));
        });
        fila.append(casillas); lista.append(fila);
      });
      contenedor.append(lista);
      if (interactivo) retroalimentacion(contenedor, () => actividad.contenido.afirmaciones.every((a, i) => estado.quiz[i] === a.verdadero), () => { estado.quiz = {}; redibujar(); });
    },
  });
  A.registrar("respuesta_corta", {
    nombre: ["Respuesta corta", "Preguntas para responder con sus palabras.", "lines"],
    pasos: ["Escribe la lectura de apoyo, si la hay.", "Escribe cada pregunta.", "Si quieres, escribe la respuesta esperada para poder comprobarla."],
    conImagen: true,
    formulario(contenedor, actividad) {
      const preguntas = actividad.contenido.preguntas;
      selector(contenedor, "Líneas para responder", actividad.configuracion.lineas || 1, [[1, "1 línea"], [2, "2 líneas"], [3, "3 líneas"], [4, "4 líneas"]], v => { actividad.configuracion.lineas = Number(v); });
      contenedor.append(elemento("p", "field-help", "Si todas las preguntas tienen respuesta esperada, en la presentación se puede comprobar."));
      preguntas.forEach((pregunta, i) => {
        const grupo = elemento("section", "item-editor");
        grupo.append(elemento("h3", "", `Pregunta ${i + 1}`));
        campo(grupo, "Pregunta", pregunta.pregunta, v => { pregunta.pregunta = v; }, { maxLength: 500 });
        campo(grupo, "Respuesta esperada (opcional)", pregunta.respuesta || "", v => { pregunta.respuesta = v; }, { maxLength: 200 });
        grupo.append(quitarBoton("Eliminar pregunta", preguntas, i));
        contenedor.append(grupo);
      });
      if (preguntas.length < 30) contenedor.append(boton("+ Agregar pregunta", () => { preguntas.push({ pregunta: "Nueva pregunta", respuesta: "" }); reconstruir(); }));
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const preguntas = actividad.contenido.preguntas;
      const lineas = actividad.configuracion.lineas || 1;
      preguntas.forEach((pregunta, i) => {
        const grupo = elemento("section", "quiz-question short-answer");
        grupo.append(elemento("p", "", `${i + 1}. ${pregunta.pregunta}`));
        if (interactivo) grupo.append(respuestaEscrita(estado, i, true, "", false, "answer-line"));
        else for (let l = 0; l < lineas; l++) grupo.append(elemento("p", `answer-line${soluciones && !l && pregunta.respuesta ? " solution-answer" : ""}`, soluciones && !l ? pregunta.respuesta || "" : ""));
        contenedor.append(grupo);
      });
      if (interactivo && preguntas.every(p => p.respuesta)) {
        retroalimentacion(contenedor, () => preguntas.every((p, i) => comparable(estado.escritas[i]) === comparable(p.respuesta)), () => { estado.escritas = {}; redibujar(); });
      }
    },
  });
})();
