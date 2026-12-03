/* Identificación en texto: marcar, encerrar, subrayar o colorear. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, boton, selector, listaCampos, reconstruir, retroalimentacion, fragmentos, dibujarPartesDeLectura } = A;
  const ACCIONES = [["marcar", "Marcar"], ["encerrar", "Encerrar en un círculo"], ["subrayar", "Subrayar"], ["colorear", "Colorear"]];
  A.registrar("identificacion_texto", {
    nombre: ["Identificación en texto", "Marca letras, sílabas o palabras.", "blank"],
    pasos: ["Escribe el texto.", "Elige si buscarán letras, sílabas o palabras.", "Escribe qué deben encontrar; tiene que aparecer en el texto."],
    conImagen: true,
    textoObligatorio: true,
    formulario(contenedor, actual) {
      const contenido = actual.contenido;
      selector(contenedor, "Qué deben buscar", actual.configuracion.unidad, [["letra", "Letras"], ["silaba", "Sílabas"], ["palabra", "Palabras"]], v => { actual.configuracion.unidad = v; reconstruir(); });
      selector(contenedor, "Cómo deben marcarlas", actual.configuracion.accion || "marcar", ACCIONES, v => { actual.configuracion.accion = v; });
      listaCampos(contenedor, "Qué deben encontrar", contenido.objetivos ||= [], {
        ayuda: "Agrega una letra, sílaba o palabra por casilla. Las respuestas se reconocen automáticamente.",
      });
    },
    vista(contenedor, actividad, { interactivo, soluciones, estado }) {
      contenedor.dataset.accion = actividad.configuracion.accion || "marcar";
      const contenido = actividad.contenido;
      const partes = fragmentos(contenido.texto || "", contenido.objetivos || [], actividad.configuracion.unidad);
      contenedor.append(elemento("p", "identification-goals", `Objetivos: ${(contenido.objetivos || []).join(", ")}`));
      const lectura = elemento("div", "texto-lectura identification-text");
      const marcar = (token, marcada) => {
        token.classList.toggle("chosen", marcada);
        token.setAttribute("aria-pressed", String(marcada));
      };
      dibujarPartesDeLectura(lectura, partes, (parte, texto) => {
        if (interactivo && parte.seleccionable) {
          const token = boton(texto, () => {
            if (estado.marcas.has(parte.inicio)) estado.marcas.delete(parte.inicio);
            else estado.marcas.add(parte.inicio);
            marcar(token, estado.marcas.has(parte.inicio));
          }, "text-token");
          marcar(token, estado.marcas.has(parte.inicio));
          return token;
        }
        return soluciones && parte.objetivo ? elemento("span", "marca-pintar", texto) : document.createTextNode(texto);
      });
      contenedor.append(lectura);
      if (interactivo) retroalimentacion(contenedor, () => partes.every(p => p.objetivo === estado.marcas.has(p.inicio)), () => {
        estado.marcas.clear();
        lectura.querySelectorAll(".text-token").forEach(token => marcar(token, false));
      });
    },
  });
})();
