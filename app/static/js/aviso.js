const spriteAvisos = document.currentScript.dataset.iconos;

function iconoAviso(nombre) {
    return `<svg class="icono-aviso" aria-hidden="true"><use href="${spriteAvisos}#notice-${nombre}"></use></svg>`;
}

// Aviso que se deja antes de cambiar de página y se muestra al llegar a la siguiente.
function guardarAviso(texto) {
    try {
        sessionStorage.setItem("aviso", texto);
    } catch (error) {
        console.error(error);
    }
}

window.addEventListener("DOMContentLoaded", () => {
    let texto = null;

    try {
        texto = sessionStorage.getItem("aviso");
        sessionStorage.removeItem("aviso");
    } catch (error) {
        console.error(error);
    }

    if (texto && window.Swal) {
        window.Swal.fire({
            toast: true,
            position: "top-end",
            icon: "success",
            iconHtml: iconoAviso("success"),
            title: texto,
            showConfirmButton: false,
            timer: 2500,
            timerProgressBar: true,
        });
    }
});
