const formulario = document.getElementById("crear-material");
const selectorFuenteCrear = document.getElementById("fuente");
const muestraFuenteCrear = document.getElementById("muestra-fuente-crear");
const mensaje = document.getElementById("mensaje");
const lista = document.getElementById("lista-materiales");
const estadoLista = document.getElementById("estado-lista");
const token = document.querySelector('meta[name="csrf-token"]').content;
const buscador = document.getElementById("buscar-material");
const filtroMateria = document.getElementById("filtro-materia");
const pestanaGuardados = document.getElementById("ver-guardados");
const pestanaPapelera = document.getElementById("ver-papelera");
const notaPapelera = document.getElementById("nota-papelera");
const MATERIAS = { lenguaje: "Lenguaje", matematica: "Matemática" };
let materiales = [];
let papelera = [];
let enPapelera = false;
let filtroEstado = "";
const filtrosEstado = document.querySelectorAll("[data-estado]");

selectorFuenteCrear.addEventListener("change", () => {
    muestraFuenteCrear.dataset.fuente = selectorFuenteCrear.value;
});


// Si SweetAlert no cargó, se usa el diálogo del navegador.
function confirmar(texto, botonConfirmar, peligro = true) {
    if (!window.Swal) {
        return Promise.resolve(window.confirm(texto));
    }

    return window.Swal.fire({
        text: texto,
        icon: "warning",
        iconHtml: iconoAviso("warning"),
        showCancelButton: true,
        confirmButtonText: botonConfirmar,
        cancelButtonText: "Cancelar",
        reverseButtons: true,
        focusCancel: true,
        customClass: { confirmButton: peligro ? "peligro" : "" },
    }).then((resultado) => resultado.isConfirmed);
}


function avisar(texto, icono = "success") {
    mensaje.textContent = window.Swal ? "" : texto;

    if (window.Swal) {
        window.Swal.fire({
            toast: true,
            position: "top-end",
            icon: icono,
            iconHtml: iconoAviso(icono),
            title: texto,
            showConfirmButton: false,
            timer: icono === "error" ? 6000 : 2500,
            timerProgressBar: true,
        });
    }
}


function normalizar(texto) {
    return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es");
}


// SQLite guarda la hora en UTC con el formato "AAAA-MM-DD HH:MM:SS".
function fecha(texto) {
    const valor = new Date(texto.replace(" ", "T") + "Z");
    return Number.isNaN(valor.getTime()) ? texto : valor.toLocaleDateString("es-BO");
}


function boton(texto, clase, etiqueta, accion) {
    const elemento = document.createElement("button");
    elemento.type = "button";
    elemento.className = `${clase === "recuperar-material" ? "secondary" : "danger"} ${clase}`;
    elemento.textContent = texto;
    elemento.setAttribute("aria-label", etiqueta);
    elemento.addEventListener("click", () => accion(elemento));
    return elemento;
}


function mostrarMateriales() {
    lista.replaceChildren();
    pestanaGuardados.setAttribute("aria-pressed", !enPapelera);
    pestanaPapelera.setAttribute("aria-pressed", enPapelera);
    pestanaPapelera.textContent = papelera.length ? `Papelera (${papelera.length})` : "Papelera";
    notaPapelera.hidden = !enPapelera;

    document.querySelector(".library-filters").hidden = enPapelera;
    const todos = enPapelera ? papelera : materiales;

    if (todos.length === 0) {
        estadoLista.textContent = enPapelera
            ? "La papelera está vacía."
            : "Todavía no tienes materiales. Crea el primero con el formulario.";
        return;
    }

    const busqueda = normalizar(buscador.value.trim());
    const visibles = todos.filter((material) =>
        (!filtroMateria.value || material.materia === filtroMateria.value)
        && (enPapelera || !filtroEstado || material.estado === filtroEstado)
        && (!busqueda || normalizar(`${material.titulo} ${material.tema}`).includes(busqueda))
    );

    estadoLista.textContent = visibles.length === todos.length
        ? `${enPapelera ? "En la papelera" : "Materiales guardados"}: ${todos.length}`
        : `Se muestran ${visibles.length} de ${todos.length} materiales.`;

    for (const material of visibles) {
        const elemento = document.createElement("li");
        elemento.dataset.materia = material.materia;
        elemento.dataset.estado = enPapelera ? "papelera" : material.estado;
        elemento.className = "library-card";
        let titulo;

        if (enPapelera) {
            titulo = document.createElement("span");
            titulo.className = "titulo-material";
        } else {
            titulo = document.createElement("a");
            titulo.href = lista.dataset.editor.replace(
                "/0/editor",
                `/${material.id}/editor`
            );
        }

        titulo.textContent = material.titulo;

        const datos = document.createElement("div");
        datos.className = "datos-material";

        for (const [clase, texto] of [
            ["materia", MATERIAS[material.materia]],
            ["grado", material.grado],
            ["estado", enPapelera ? "" : material.estado === "borrador" ? "Borrador" : "Revisado"],
            ["tema", material.tema ? `Tema: ${material.tema}` : ""],
            ["eliminado", enPapelera ? `Eliminado el ${fecha(material.eliminado_en)}` : ""],
        ]) {
            if (!texto) continue;
            const dato = document.createElement("span");
            dato.className = clase;
            dato.textContent = texto;
            datos.append(dato);
        }

        const acciones = document.createElement("div");
        acciones.className = "acciones-material";

        if (enPapelera) {
            acciones.append(
                boton("Recuperar", "recuperar-material", `Recuperar ${material.titulo}`,
                    (elemento) => recuperarMaterial(material, elemento)),
                boton("Eliminar para siempre", "eliminar-definitivo", `Eliminar para siempre ${material.titulo}`,
                    (elemento) => eliminarDefinitivo(material, elemento)),
            );
        } else {
            acciones.append(
                boton("Eliminar", "eliminar-material", `Eliminar ${material.titulo}`,
                    (elemento) => eliminarMaterial(material, elemento)),
            );
        }

        const portada = document.createElement(enPapelera ? "div" : "a");
        portada.className = "library-preview";
        if (!enPapelera) {
            portada.href = titulo.href;
            portada.setAttribute("aria-label", `Editar ${material.titulo}`);
        }
        const hoja = document.createElement("div");
        hoja.className = "preview-sheet";
        const marca = document.createElement("span");
        marca.className = "preview-mark";
        marca.textContent = material.materia === "matematica" ? "123" : "Aa";
        const nombre = document.createElement("strong");
        nombre.textContent = material.vista_previa?.titulo || material.titulo;
        const tema = document.createElement("span");
        tema.className = "preview-topic";
        const extracto = material.vista_previa?.texto || material.vista_previa?.consigna;
        tema.textContent = typeof extracto === "string" && extracto.trim()
            ? extracto.slice(0, 180)
            : material.tema || "";
        hoja.append(marca, nombre);
        if (tema.textContent) hoja.append(tema);
        portada.append(hoja);
        const cuerpo = document.createElement("div");
        cuerpo.className = "library-card-body";
        const encabezado = document.createElement("h3");
        encabezado.append(titulo);
        const modificado = document.createElement("p");
        modificado.className = "modified-date";
        modificado.textContent = `Modificado el ${fecha(material.actualizado_en)}`;
        if (!enPapelera) {
            const editar = document.createElement("a");
            editar.href = titulo.href;
            editar.className = "button-link";
            editar.textContent = "Editar material";
            editar.setAttribute("aria-label", `Editar ${material.titulo}`);
            acciones.prepend(editar);
        }
        cuerpo.append(encabezado, datos, modificado, acciones);
        elemento.append(portada, cuerpo);
        lista.append(elemento);
    }
}


// Envía la petición y devuelve true si el servidor la aceptó.
async function enviar(ruta, metodo, textoError) {
    const respuesta = await fetch(ruta, {
        method: metodo,
        headers: { "X-CSRFToken": token },
    });

    const resultado = await respuesta.json();

    if (!respuesta.ok) {
        avisar(resultado.error || textoError, "error");
        return false;
    }

    return true;
}


async function eliminarMaterial(material, boton) {
    const confirmado = await confirmar(
        `¿Enviar "${material.titulo}" a la papelera? Podrás recuperarlo desde la pestaña Papelera.`,
        "Enviar a la papelera",
    );

    if (!confirmado) {
        return;
    }

    boton.disabled = true;

    try {
        if (await enviar(`${lista.dataset.api}/${material.id}`, "DELETE", "No se pudo eliminar el material.")) {
            avisar("Material enviado a la papelera.");
        }
    } catch (error) {
        avisar("No se pudo confirmar la eliminación. Recarga la lista.", "error");
        console.error(error);
    } finally {
        boton.disabled = false;
        await cargarMateriales();
    }
}


async function recuperarMaterial(material, boton) {
    boton.disabled = true;

    try {
        if (await enviar(`${lista.dataset.api}/${material.id}/restaurar`, "POST", "No se pudo recuperar el material.")) {
            avisar(`Se recuperó "${material.titulo}".`);
        }
    } catch (error) {
        avisar("No se pudo recuperar el material. Recarga la lista.", "error");
        console.error(error);
    } finally {
        boton.disabled = false;
        await cargarMateriales();
    }
}


async function eliminarDefinitivo(material, boton) {
    const confirmado = await confirmar(
        `¿Eliminar para siempre "${material.titulo}" y todas sus actividades? Esta acción no se puede deshacer.`,
        "Eliminar para siempre",
    );

    if (!confirmado) {
        return;
    }

    boton.disabled = true;

    try {
        if (await enviar(`${lista.dataset.api}/${material.id}/definitivo`, "DELETE", "No se pudo eliminar el material.")) {
            avisar("Material eliminado para siempre.");
        }
    } catch (error) {
        avisar("No se pudo confirmar la eliminación. Recarga la lista.", "error");
        console.error(error);
    } finally {
        boton.disabled = false;
        await cargarMateriales();
    }
}


async function pedirLista(enLaPapelera) {
    const respuesta = await fetch(enLaPapelera ? `${lista.dataset.api}?papelera=1` : lista.dataset.api);

    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo cargar la lista.");
    }

    return datos.materiales;
}


async function cargarMateriales() {
    try {
        const [guardados, eliminados] = await Promise.all([pedirLista(false), pedirLista(true)]);

        if (guardados === null || eliminados === null) {
            return;
        }

        materiales = guardados;
        papelera = eliminados;

        // Los grados ya usados se ofrecen como sugerencia al crear otro material.
        const sugerencias = document.getElementById("grados-sugeridos");
        const conocidos = new Set([...sugerencias.options].map((opcion) => opcion.value));
        for (const material of materiales) {
            if (!conocidos.has(material.grado)) {
                conocidos.add(material.grado);
                const opcion = document.createElement("option");
                opcion.value = material.grado;
                sugerencias.append(opcion);
            }
        }

        mostrarMateriales();
    } catch (error) {
        estadoLista.textContent =
            "No se pudo consultar la lista. Recarga la página.";

        console.error(error);
    }
}


formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const boton = formulario.querySelector('button[type="submit"]');
    const datos = Object.fromEntries(new FormData(formulario));

    boton.disabled = true;
    mensaje.textContent = "Creando material...";

    try {
        const respuesta = await fetch(formulario.action, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": token,
            },
            body: JSON.stringify(datos),
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            mensaje.textContent =
                resultado.error || "No se pudo crear el material.";
            return;
        }

        guardarAviso("Material creado.");
        window.location.assign(resultado.editor_url);
    } catch (error) {
        mensaje.textContent =
            "No se pudo confirmar la creación. Recarga la lista "
            + "para comprobar si el material se guardó antes de reintentar.";

        console.error(error);
    } finally {
        boton.disabled = false;
    }
});


pestanaGuardados.addEventListener("click", () => {
    enPapelera = false;
    mostrarMateriales();
});
pestanaPapelera.addEventListener("click", () => {
    enPapelera = true;
    mostrarMateriales();
});
buscador.addEventListener("input", mostrarMateriales);
filtroMateria.addEventListener("change", mostrarMateriales);
cargarMateriales();
filtrosEstado.forEach(boton => boton.addEventListener("click", () => {
    filtroEstado = boton.dataset.estado;
    filtrosEstado.forEach(item => item.setAttribute("aria-pressed", item === boton));
    mostrarMateriales();
}));
