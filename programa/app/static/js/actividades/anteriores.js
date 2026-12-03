/* Formularios de los tipos del primer prototipo. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, boton, campo, selector, listaCampos, mezclar, idElemento, reconstruir, cambio, fragmentos } = A;
  function asociacionFormulario(contenedor, actividad) {
    const parejas = actividad.contenido.parejas;
    contenedor.append(elemento("p", "field-help", "Escribe juntos los elementos que forman una pareja. Puedes mezclar la columna derecha al terminar."));
    parejas.forEach((pareja, i) => {
      const grupo = elemento("section", "item-editor");
      grupo.append(elemento("h3", "", `Pareja ${i + 1}`));
      campo(grupo, "Elemento de la izquierda", pareja.izquierda, v => { pareja.izquierda = v; }, { maxLength: 100 });
      campo(grupo, "Elemento relacionado de la derecha", pareja.derecha, v => { pareja.derecha = v; }, { maxLength: 100 });
      grupo.append(boton("Eliminar pareja", () => {
        parejas.splice(i, 1);
        actividad.contenido.orden_derecha = actividad.contenido.orden_derecha.filter(id => id !== pareja.id);
        reconstruir();
      }, "small-secondary"));
      contenedor.append(grupo);
    });
    if (parejas.length < 30) contenedor.append(boton("+ Agregar pareja", () => {
      const id = idElemento("p");
      parejas.push({ id, izquierda: "", derecha: "" }); actividad.contenido.orden_derecha.push(id); reconstruir();
    }));
    contenedor.append(boton("Mezclar columna derecha", () => { mezclar(actividad.contenido.orden_derecha); cambio(); }));
  }
  function lecturaFormulario(contenedor, actividad) {
    const contenido = actividad.contenido;
    const objetivos = actividad.configuracion.silabas_objetivo ||= [];
    actividad.respuestas ||= { marcas: [] };
    actividad.respuestas.marcas ||= [];
    const vista = elemento("div", "teacher-reading-preview");
    vista.setAttribute("aria-label", "Elegir respuestas en la lectura");
    const candidatas = () => fragmentos(contenido.texto || "", objetivos, "silaba").filter(p => p.objetivo);
    const marcarTodas = () => { actividad.respuestas.marcas = candidatas().map(p => ({ inicio: p.inicio, fin: p.inicio + Array.from(p.texto).length })); pintar(); };
    const pintar = () => {
      vista.replaceChildren();
      const seleccionadas = new Set(actividad.respuestas.marcas.map(m => `${m.inicio}:${m.fin}`));
      fragmentos(contenido.texto || "", objetivos, "silaba").forEach(parte => {
        if (!parte.objetivo) { vista.append(document.createTextNode(parte.texto)); return; }
        const fin = parte.inicio + Array.from(parte.texto).length;
        const clave = `${parte.inicio}:${fin}`;
        const token = boton(parte.texto, () => {
          const indice = actividad.respuestas.marcas.findIndex(m => m.inicio === parte.inicio && m.fin === fin);
          if (indice < 0) actividad.respuestas.marcas.push({ inicio: parte.inicio, fin });
          else actividad.respuestas.marcas.splice(indice, 1);
          actividad.respuestas.marcas.sort((a,b) => a.inicio - b.inicio);
          pintar(); cambio();
        }, "teacher-answer-token");
        token.classList.toggle("chosen", seleccionadas.has(clave));
        token.setAttribute("aria-pressed", String(seleccionadas.has(clave)));
        vista.append(token);
      });
    };
    campo(contenedor, "Texto de la lectura", contenido.texto || "", v => { contenido.texto = v; marcarTodas(); }, { textarea: true, rows: 5 });
    listaCampos(contenedor, "Sílabas que deben buscar", objetivos, { alEditar: marcarTodas });
    selector(contenedor, "Cómo deben marcarlas", actividad.configuracion.accion || "subrayar", [["subrayar", "Subrayar"], ["encerrar", "Encerrar"], ["pintar", "Colorear"]], v => { actividad.configuracion.accion = v; });
    contenedor.append(elemento("h3", "", "Respuestas de la lectura"), elemento("p", "field-help", "Las sílabas se detectan automáticamente. Haz clic para incluir o quitar una respuesta."), vista);
    contenedor.append(boton("Seleccionar todas las coincidencias", () => { marcarTodas(); cambio(); }, "small-secondary"));
    pintar();
  }
  A.registrar("asociacion", {
    nombre: ["Asociación de textos", "Escribe los dos elementos de cada pareja.", "match"],
    antiguo: true,
    formulario: asociacionFormulario,
  });
  A.registrar("lectura_identificacion", {
    nombre: ["Identificación en lectura", "Escribe el texto y selecciona sus respuestas.", "blank"],
    antiguo: true,
    formulario: lecturaFormulario,
  });
})();
