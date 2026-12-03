# Materiales de lectoescritura · instalación de respaldo

La aplicación se abre en el navegador de la computadora docente. En la pantalla de bienvenida, pulsa **Comenzar** para entrar a **Mis materiales** sin cuenta ni contraseña.

La creación manual, las imágenes del equipo y de la biblioteca, la pizarra y los PDF funcionan sin internet.

## Configurar Groq en esta instalación

La ayuda de IA es opcional y requiere internet al solicitar una propuesta. Si todavía no hay una clave configurada, `Iniciar.cmd` te permite ingresarla con la entrada oculta para esa sesión. Pulsa **Enter** para abrir el editor sin IA.

Para conservar la clave entre sesiones, abre `programa/instance/config.py` y escríbela entre las comillas de `GROQ_API_KEY = ""`. Si la línea falta en una instalación anterior, agrégala al final del archivo. Reinicia la aplicación para aplicar el cambio.

Si el campo está vacío, la aplicación puede usar una variable de entorno `GROQ_API_KEY` ya configurada. Para comprobar la conexión, ejecuta `.\.venv\Scripts\python.exe -m flask --app run verificar-ia` desde la carpeta `programa`. Mantén privado `programa/instance/config.py` si contiene una clave.

## Dónde se guardan los datos

SQLite guarda los materiales y las actividades en `programa/instance/lectoescritura.sqlite`. La tabla `materiales` contiene los datos de la ficha y la fecha de envío a la papelera. La tabla `actividades` vincula cada actividad con su material y guarda la configuración, el contenido y las respuestas. Los archivos de imagen se guardan en `programa/instance/uploads/` y la base guarda la referencia usada en cada actividad.

Detén la aplicación y copia la carpeta `programa/instance` completa a tu respaldo. Así guardas la base de datos, las imágenes subidas y la configuración local juntas.

## Créditos

- Iconos y pictogramas de Material Design Icons, de Pictogrammers. [Aviso de licencia](app/static/vendor/licencias/Material-Design-Icons-7.4.47.txt) · [Apache 2.0](app/static/vendor/licencias/Apache-2.0.txt).
- Fotografía *Hands Writing on Book*, de cottonbro studio. [Fotografía original](https://www.pexels.com/photo/hands-writing-on-book-6986428/) · [Licencia de Pexels](https://www.pexels.com/license/).
- Decoración geométrica de las fichas PDF creada para el proyecto. [Imagen de fondo](app/static/img/decoracion_hoja.png).
- SweetAlert2 11.26.25, © 2014 Tristan Edwards y Limon Monte. [Licencia MIT](app/static/vendor/licencias/SweetAlert2-11.26.25.txt).

## Versión en CD para Windows de 64 bits

### Instalar por primera vez

1. Abre el CD desde el Explorador de archivos y copia la carpeta completa `pg_instalable` a **Documentos** o a otra ubicación de tu equipo donde puedas guardar archivos. Conserva `programa` con su contenido y la carpeta oculta `.git`, que permite recibir actualizaciones.
2. Si el equipo aún necesita Python 3.14 de 64 bits, abre `programa\dependencias\python-3.14.10-amd64.exe` desde la copia que hiciste y marca **Add python.exe to PATH** durante la instalación. [Publicación oficial de Python](https://www.python.org/downloads/release/python-31410/).
3. Desde la carpeta copiada, haz doble clic en `Instalar.cmd`. Este paso se hace una sola vez y funciona sin internet.

### Iniciar la aplicación

1. En la carpeta copiada, haz doble clic en `Iniciar.cmd`.
2. En el navegador, pulsa **Comenzar** para abrir **Mis materiales**. Si el navegador no se abre solo, escribe `http://127.0.0.1:8000` en la barra de direcciones.
3. Cuando termines, cierra la ventana de inicio para detener la aplicación.

### Buscar e instalar actualizaciones

1. Cierra la aplicación y conéctate a internet. El equipo necesita **Git para Windows**. Las actualizaciones se descargan por HTTPS del repositorio público, sin iniciar sesión en GitHub. [Repositorio de actualizaciones](https://github.com/Marijo33/material-lectoescritura-PC).
2. Haz doble clic en `Actualizar.cmd` desde la carpeta copiada. Si hay una versión nueva que se puede aplicar, el actualizador descarga los cambios y vuelve a ejecutar la instalación de dependencias cuando ya existe una instalación.
3. Vuelve a abrir la aplicación con `Iniciar.cmd`. Tus materiales, imágenes y configuración local están en `programa/instance`. Al instalar sobre una versión anterior, el instalador mueve la carpeta `instance` de la raíz a `programa`. Si el actualizador avisa de un problema de acceso o de cambios locales, informa a la persona responsable de mantener la aplicación.

Para preparar el CD, usa una versión publicada del repositorio e incluye `.git`, los tres archivos `.cmd` y la carpeta `programa` con sus dependencias. Deja fuera `programa/instance`, `programa/.venv` y tus respaldos.
