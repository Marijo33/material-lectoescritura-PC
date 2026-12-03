/* Caligrafía: repasar y escribir. */
(() => {
  const A = window.ActividadesNuevas;
  const { elemento, campo, selector } = A;
  A.registrar("caligrafia", {
    nombre: ["Caligrafía", "Repasar y escribir letras, palabras u oraciones.", "pencil"],
    pasos: ["Escribe la letra, palabra u oración modelo.", "Elige cuántos renglones serán para repasar.", "Elige cuántos renglones quedarán para escribir solos."],
    formulario(contenedor, actividad) {
      const configuracion = actividad.configuracion;
      campo(contenedor, "Letra, palabra u oración modelo", actividad.contenido.modelo, v => { actividad.contenido.modelo = v; }, { maxLength: 40, placeholder: "Ej.: m  ·  mamá  ·  Mi mamá me mima." });
      const renglones = [0, 1, 2, 3, 4, 5, 6].map(n => [n, String(n)]);
      selector(contenedor, "Renglones para repasar", configuracion.repasar ?? 2, renglones, v => { configuracion.repasar = Number(v); });
      selector(contenedor, "Renglones para escribir solos", configuracion.libres ?? 2, renglones, v => { configuracion.libres = Number(v); });
    },
    vista(contenedor, actividad) {
      const modelo = actividad.contenido.modelo || "";
      const { repasar = 2, libres = 2 } = actividad.configuracion;
      contenedor.append(elemento("p", "writing-line writing-model", modelo));
      for (let i = 0; i < repasar; i++) contenedor.append(elemento("p", "writing-line writing-trace", modelo));
      for (let i = 0; i < libres; i++) contenedor.append(elemento("p", "writing-line", ""));
    },
  });
})();
