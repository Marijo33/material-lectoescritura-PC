/* Diálogo con los datos del material. */
const dialogoMaterial = $("dialogo-material");
const formularioMaterial = $("formulario-material");
const mensajeMaterial = $("mensaje-material");
const selectorFuente = $("selector-fuente");
const muestraFuente = $("muestra-fuente");
const muestraFuenteDialogo = $("muestra-fuente-dialogo");

function fuenteDe(material) {
  return material.fuente || (material.letra === "carta" ? "carta" : "andika");
}

function guardarSeleccion(campo, valor) {
  const control = formularioMaterial.elements[campo];
  if (!control?.options) return;
  for (const opcion of control.options) {
    opcion.defaultSelected = opcion.value === valor;
  }
}

$("editar-material").addEventListener("click", () => {
  mensajeMaterial.textContent = "";
  dialogoMaterial.showModal();
});

$("cancelar-material").addEventListener("click", () => {
  formularioMaterial.reset();
  muestraFuenteDialogo.dataset.fuente = formularioMaterial.elements.fuente.value;
  dialogoMaterial.close();
});

formularioMaterial.elements.fuente.addEventListener("change", () => {
  muestraFuenteDialogo.dataset.fuente = formularioMaterial.elements.fuente.value;
});

formularioMaterial.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const boton = formularioMaterial.querySelector('button[type="submit"]');
  boton.disabled = true;
  mensajeMaterial.textContent = "Guardando...";

  try {
    const datos = await consultarApi(formularioMaterial.dataset.api, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": token,
      },
      body: JSON.stringify(Object.fromEntries(new FormData(formularioMaterial))),
    });

    const material = datos.material;
    document.title = material.titulo;
    $("titulo-material").textContent = material.titulo;
    $("ficha-titulo").textContent = material.titulo;
    $("ficha-grado").textContent = material.grado;
    mostrarLetra(material);

    // reset() vuelve a estos valores si luego se cancela.
    for (const campo of ["titulo", "grado", "tema"]) {
      formularioMaterial.elements[campo].defaultValue = material[campo];
    }
    for (const [campo, valor] of [
      ["materia", material.materia],
      ["fuente", fuenteDe(material)],
      ["tamano_letra", material.tamano_letra],
    ]) {
      guardarSeleccion(campo, valor);
    }

    dialogoMaterial.close();
    avisar("Datos del material guardados.");
  } catch (error) {
    mensajeMaterial.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
});

/* Barra de tipografía y tamaño de la ficha. */
const barraLetra = document.querySelector(".barra-letra");
const NOMBRES_FUENTE = {
  andika: "Andika",
  comic_neue: "Comic Neue",
  patrick_hand: "Patrick Hand",
  delius: "Delius",
  carta: "Carta",
  trebuchet_ms: "Trebuchet MS",
  calibri: "Calibri",
};
const NOMBRES_TAMANO = { pequena: "pequeña", normal: "normal", grande: "grande" };

function mostrarLetra(material) {
  const ficha = $("ficha");
  const fuente = fuenteDe(material);
  if (ficha.dataset.fuente !== fuente || ficha.dataset.tamano !== material.tamano_letra) {
    // Se reinicia la animación para que se note el cambio.
    ficha.classList.remove("cambio-letra");
    void ficha.offsetWidth;
    ficha.classList.add("cambio-letra");
  }
  ficha.dataset.fuente = fuente;
  ficha.dataset.letra = fuente === "carta" ? "carta" : "imprenta";
  ficha.dataset.tamano = material.tamano_letra;
  selectorFuente.value = fuente;
  muestraFuente.dataset.fuente = fuente;
  muestraFuenteDialogo.dataset.fuente = fuente;
  formularioMaterial.elements.fuente.value = fuente;
  formularioMaterial.elements.tamano_letra.value = material.tamano_letra;

  for (const boton of barraLetra.querySelectorAll("button[data-tamano]")) {
    boton.setAttribute("aria-checked", String(boton.dataset.tamano === material.tamano_letra));
  }
}

async function guardarCambio(nuevo, mensajeGuardado) {
  const ficha = $("ficha");
  const anterior = { fuente: ficha.dataset.fuente, tamano_letra: ficha.dataset.tamano };
  mostrarLetra({ ...anterior, ...nuevo });
  selectorFuente.disabled = true;
  barraLetra.querySelectorAll("button[data-tamano]").forEach((boton) => { boton.disabled = true; });

  try {
    // Se envían los datos guardados, no lo que haya a medio escribir en el diálogo.
    const datos = Object.fromEntries(new FormData(formularioMaterial));
    for (const campo of ["titulo", "grado", "tema"]) {
      datos[campo] = formularioMaterial.elements[campo].defaultValue;
    }
    datos.materia = [...formularioMaterial.elements.materia.options]
      .find((opcion) => opcion.defaultSelected)?.value || datos.materia;
    const respuesta = await consultarApi(formularioMaterial.dataset.api, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-CSRFToken": token },
      body: JSON.stringify({ ...datos, ...nuevo }),
    });
    mostrarLetra(respuesta.material);
    guardarSeleccion("fuente", fuenteDe(respuesta.material));
    guardarSeleccion("tamano_letra", respuesta.material.tamano_letra);
    avisar(mensajeGuardado);
  } catch (error) {
    mostrarLetra(anterior);
    avisar(error.message, "error");
  } finally {
    selectorFuente.disabled = false;
    barraLetra.querySelectorAll("button[data-tamano]").forEach((boton) => { boton.disabled = false; });
  }
}

selectorFuente.addEventListener("change", () => {
  const fuente = selectorFuente.value;
  guardarCambio({ fuente }, `Ficha en tipografía ${NOMBRES_FUENTE[fuente]}.`);
});

barraLetra.addEventListener("click", (evento) => {
  const boton = evento.target.closest("button[data-tamano]");
  if (!boton || boton.getAttribute("aria-checked") === "true") return;

  const tamano = boton.dataset.tamano;
  guardarCambio({ tamano_letra: tamano }, `Letra ${NOMBRES_TAMANO[tamano]} en toda la ficha.`);
});
