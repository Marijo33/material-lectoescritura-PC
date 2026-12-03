/* Lectura breve. */
(() => {
  const A = window.ActividadesNuevas;
  A.registrar("lectura_breve", {
    nombre: ["Lectura breve", "Texto e ilustración opcional.", "book"],
    pasos: ["Escribe el texto que leerán los niños.", "Si quieres, agrega una imagen y elige si va arriba o junto al texto.", "Revisa la ficha y pulsa Guardar cambios."],
    conImagen: true,
    textoObligatorio: true,
  });
})();
