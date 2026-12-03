/* Completar palabras. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, boton, campo, selector, listaCampos, idElemento, reconstruir,
    imagenDeEjercicio, controlImagen, respuestaEscrita, retroalimentacion } = A;
  const normalizar = texto => String(texto ?? "").normalize("NFC").trim().toLocaleLowerCase("es");
  const partesCompletar = new WeakMap();
  function completarFormulario(contenedor, actividad) {
    const ejercicios = actividad.contenido.ejercicios;
    listaCampos(contenedor, "Sílabas de apoyo (opcional)", actividad.configuracion.silabas_objetivo ||= []);
    contenedor.append(elemento("p", "field-help", "Escribe la palabra completa y la letra o sílaba que el estudiante debe completar."));
    ejercicios.forEach((ejercicio, i) => {
      const grupo = elemento("section", "item-editor");
      grupo.append(elemento("h3", "", `Palabra ${i + 1}`));
      if (!partesCompletar.has(ejercicio)) partesCompletar.set(ejercicio, Array.from(ejercicio.palabra).slice(ejercicio.inicio, ejercicio.fin).join(""));
      const vista = elemento("p", "word-example");
      const ubicacion = elemento("div", "missing-position");
      const pintar = () => {
        const letras = Array.from(ejercicio.palabra);
        const parte = partesCompletar.get(ejercicio);
        const largo = Array.from(parte).length;
        const posiciones = [];
        if (parte) letras.forEach((_, j) => {
          if (letras.slice(j, j + largo).join("").toLocaleLowerCase("es") === parte.toLocaleLowerCase("es")) posiciones.push(j);
        });
        if (!posiciones.includes(ejercicio.inicio)) ejercicio.inicio = posiciones[0] ?? -1;
        ejercicio.fin = ejercicio.inicio < 0 ? -1 : ejercicio.inicio + largo;
        const ejemplo = inicio => letras.slice(0, inicio).join("") + "____" + letras.slice(inicio + largo).join("");
        vista.textContent = ejercicio.inicio < 0 ? "La parte que falta debe aparecer dentro de la palabra." : `Así lo verá el estudiante: ${ejemplo(ejercicio.inicio)}`;
        vista.classList.toggle("field-error", ejercicio.inicio < 0);
        ubicacion.replaceChildren();
        if (posiciones.length > 1) selector(ubicacion, "Dónde debe faltar", ejercicio.inicio, posiciones.map(p => [String(p), ejemplo(p)]), valor => {
          ejercicio.inicio = Number(valor); ejercicio.fin = ejercicio.inicio + largo; pintar();
        });
      };
      campo(grupo, "Palabra completa", ejercicio.palabra, v => { ejercicio.palabra = v.trim(); pintar(); }, { maxLength: 50, placeholder: "Ej.: mesa" });
      campo(grupo, "Parte que falta", partesCompletar.get(ejercicio), v => { partesCompletar.set(ejercicio, v.trim()); pintar(); }, { maxLength: 50, placeholder: "Ej.: me" });
      grupo.append(ubicacion, vista);
      campo(grupo, "Pista de texto (opcional)", ejercicio.pista, v => { ejercicio.pista = v; }, { maxLength: 120, placeholder: "Ej.: Mueble para comer" });
      controlImagen(grupo, ejercicio, "Añadir dibujo junto a la palabra (opcional)");
      grupo.append(boton("Eliminar palabra", () => { ejercicios.splice(i, 1); reconstruir(); }, "small-secondary"));
      contenedor.append(grupo); pintar();
    });
    if (ejercicios.length < 30) contenedor.append(boton("+ Agregar palabra", () => {
      ejercicios.push({ id: idElemento("e"), palabra: "mesa", inicio: 0, fin: 2 }); reconstruir();
    }));
  }
  A.registrar("completar_palabras", {
    nombre: ["Completar palabras", "Escribe la palabra y elige qué parte falta.", "blank"],
    pasos: ["Escribe la palabra completa.", "Escribe la letra o sílaba que debe faltar.", "Si aparece varias veces, elige dónde debe faltar."],
    formulario: completarFormulario,
    vista(contenedor, actividad, { interactivo, soluciones, estado, redibujar }) {
      const ejercicios = actividad.contenido.ejercicios || [];
      const silabas = (actividad.configuracion.silabas_objetivo || []).filter(Boolean);
      if (silabas.length) {
        const banco = elemento("div", "syllable-choices complete-bank");
        banco.setAttribute("role", "group");
        banco.setAttribute("aria-label", "Sílabas de apoyo");
        silabas.forEach(silaba => banco.append(elemento("span", "syllable-chip", silaba)));
        contenedor.append(banco);
      }
      if (!ejercicios.length) {
        contenedor.append(elemento("p", "image-placeholder", "Escribe las palabras en el formulario."));
        return;
      }

      const grupos = elemento("div", "complete-words");
      const solucionesPalabras = ejercicios.map((ejercicio, i) => {
        const fila = elemento("div", "complete-exercise");
        if (ejercicio.imagen) fila.append(imagenDeEjercicio(ejercicio, ejercicio.pista, "complete-image"));
        else if (ejercicio.pista) fila.append(elemento("p", "exercise-clue", ejercicio.pista));

        const letras = Array.from(ejercicio.palabra || "");
        const { inicio, fin } = ejercicio;
        const valido = Number.isInteger(inicio) && Number.isInteger(fin) && 0 <= inicio && inicio < fin && fin <= letras.length;
        const faltante = valido ? letras.slice(inicio, fin).join("") : "";
        const palabra = elemento("div", "complete-word");
        const respuesta = respuestaEscrita(estado, i, interactivo && valido, faltante, soluciones && valido, "word-gap");
        if (interactivo && valido) {
          respuesta.maxLength = 50;
          respuesta.spellcheck = false;
          respuesta.autocomplete = "off";
          respuesta.setAttribute("aria-label", `Parte que falta en la palabra ${i + 1}`);
        }
        if (valido && inicio) palabra.append(elemento("span", "", letras.slice(0, inicio).join("")));
        palabra.append(respuesta);
        if (valido && fin < letras.length) palabra.append(elemento("span", "", letras.slice(fin).join("")));
        fila.append(palabra);
        grupos.append(fila);
        return faltante;
      });
      contenedor.append(grupos);
      if (interactivo && solucionesPalabras.some(Boolean)) {
        retroalimentacion(contenedor,
          () => solucionesPalabras.every((parte, i) => !parte || normalizar(estado.escritas[i]) === normalizar(parte)),
          () => { estado.escritas = {}; redibujar(); });
      }
    },
  });
})();
