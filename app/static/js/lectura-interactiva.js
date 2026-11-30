(() => {
    const sesiones = new Map();

    const clave = (marca) => `${marca.inicio}:${marca.fin}`;

    function buscarFragmentos(texto, objetivos) {
        const letras = Array.from(texto);

        const silabas = [...new Set(
            objetivos.map((s) => s.toLocaleLowerCase("es"))
        )]
            .filter(Boolean)
            .sort((a, b) => Array.from(b).length - Array.from(a).length);

        const fragmentos = [];

        for (let inicio = 0; inicio < letras.length;) {
            let encontrado = null;

            for (const silaba of silabas) {
                const longitud = Array.from(silaba).length;

                const fragmento = letras
                    .slice(inicio, inicio + longitud)
                    .join("")
                    .toLocaleLowerCase("es");

                if (fragmento === silaba) {
                    encontrado = {
                        inicio,
                        fin: inicio + longitud,
                    };
                    break;
                }
            }

            if (encontrado) {
                fragmentos.push(encontrado);
                inicio = encontrado.fin;
            } else {
                inicio++;
            }
        }

        return fragmentos;
    }


    window.vistaLecturaInteractiva = function (actividad) {
        const contenedor = document.createElement("div");
        const texto = actividad.contenido.texto || "";
        const objetivos = actividad.configuracion.silabas_objetivo || [];
        const marcas = actividad.respuestas.marcas || [];
        const accion = actividad.configuracion.accion || "subrayar";

        if (!texto || !objetivos.length || !marcas.length) {
            contenedor.textContent =
                "Completa y guarda el texto, las sílabas y sus respuestas "
                + "antes de probar la lectura.";
            return contenedor;
        }

        const fragmentos = buscarFragmentos(texto, objetivos);
        const disponibles = new Set(fragmentos.map(clave));
        const correctas = new Set(marcas.map(clave));

        // Evita una prueba imposible si los objetivos se solapan.
        if ([...correctas].some((id) => !disponibles.has(id))) {
            contenedor.textContent =
                "Hay respuestas que no coinciden con los fragmentos pulsables. "
                + "Revisa las marcas y evita objetivos superpuestos en esta prueba.";
            return contenedor;
        }

        const firma = JSON.stringify({ texto, objetivos, marcas, accion });
        let sesion = sesiones.get(actividad.id);

        if (!sesion || sesion.firma !== firma) {
            sesion = {
                firma,
                seleccionadas: new Set(),
                comprobado: false,
            };
            sesiones.set(actividad.id, sesion);
        }

        const indicacion = document.createElement("p");
        indicacion.textContent =
            `Busca: ${objetivos.join(", ")}. `
            + "Pulsa un fragmento para marcarlo; vuelve a pulsar para desmarcarlo.";

        const lectura = document.createElement("div");
        lectura.className = "texto-lectura";

        const letras = Array.from(texto);
        const botones = new Map();
        const partes = [];
        let cursor = 0;

        for (const fragmento of fragmentos) {
            partes.push({ texto: letras.slice(cursor, fragmento.inicio).join("") });
            partes.push({ ...fragmento, texto: letras.slice(fragmento.inicio, fragmento.fin).join("") });
            cursor = fragmento.fin;
        }
        partes.push({ texto: letras.slice(cursor).join("") });

        window.ActividadesNuevas.dibujarPartesDeLectura(lectura, partes, (fragmento, textoParte) => {
            if (fragmento.inicio === undefined) return document.createTextNode(textoParte);
            const boton = document.createElement("button");
            const id = clave(fragmento);

            boton.type = "button";
            boton.className = "silaba";
            boton.textContent = textoParte;

            boton.setAttribute(
                "aria-label",
                `Marcar ${boton.textContent}, posición ${fragmento.inicio + 1}`
            );

            boton.addEventListener("click", () => {
                if (sesion.seleccionadas.has(id)) {
                    sesion.seleccionadas.delete(id);
                } else {
                    sesion.seleccionadas.add(id);
                }

                sesion.comprobado = false;
                actualizar();
            });

            botones.set(id, boton);
            return boton;
        });

        const controles = document.createElement("div");
        controles.className = "controles-lectura";

        const comprobar = document.createElement("button");
        comprobar.type = "button";
        comprobar.textContent = "Comprobar";
        comprobar.className = "boton-principal";

        const reiniciar = document.createElement("button");
        reiniciar.type = "button";
        reiniciar.textContent = "Reiniciar";

        const resultado = document.createElement("p");
        resultado.className = "resultado-lectura";
        resultado.setAttribute("role", "status");

        comprobar.addEventListener("click", () => {
            sesion.comprobado = true;
            actualizar();
        });

        reiniciar.addEventListener("click", () => {
            sesion.seleccionadas.clear();
            sesion.comprobado = false;
            actualizar();
        });

        function actualizar() {
            for (const [id, boton] of botones) {
                const seleccionada = sesion.seleccionadas.has(id);

                boton.className = "silaba";
                boton.setAttribute("aria-pressed", String(seleccionada));

                if (seleccionada) {
                    boton.classList.add(`marca-${accion}`);

                    if (sesion.comprobado) {
                        boton.classList.add(
                            correctas.has(id) ? "acierto" : "error"
                        );
                    }
                }
            }

            if (!sesion.comprobado) {
                resultado.textContent =
                    `Fragmentos marcados: ${sesion.seleccionadas.size}`;
                return;
            }

            const aciertos = [...sesion.seleccionadas]
                .filter((id) => correctas.has(id)).length;

            const errores = sesion.seleccionadas.size - aciertos;
            const pendientes = correctas.size - aciertos;

            resultado.textContent =
                errores === 0 && pendientes === 0
                    ? "¡Completaste la actividad correctamente!"
                    : `Aciertos: ${aciertos}. `
                      + `Marcas incorrectas: ${errores}. `
                      + `Respuestas pendientes: ${pendientes}.`;
        }

        controles.append(comprobar, reiniciar);
        contenedor.append(indicacion, lectura, controles, resultado);
        actualizar();

        return contenedor;
    };
})();
