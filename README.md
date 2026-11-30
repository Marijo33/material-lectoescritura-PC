# Materiales de lectoescritura · instalación de respaldo

La aplicación se abre en el navegador de la computadora docente. En la pantalla de bienvenida, pulsa **Comenzar** para entrar a **Mis materiales** sin cuenta ni contraseña.

## Instalar y abrir en Windows de 64 bits

1. Copia la carpeta `pg_instalable` completa, incluida `dependencias`.
2. Si el equipo necesita Python 3.14 de 64 bits, abre el instalador incluido `dependencias\python-3.14.10-amd64.exe` y marca **Add python.exe to PATH**. [Publicación oficial de Python](https://www.python.org/downloads/release/python-31410/).
3. Haz doble clic en `Instalar.cmd` una vez. La instalación se completa sin conexión y sin pedir datos.
4. Para abrir la aplicación, haz clic derecho en `iniciar.ps1` y elige **Ejecutar con PowerShell**, o ejecuta este comando desde la carpeta del proyecto:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\iniciar.ps1
   ```

   El navegador abre `http://127.0.0.1:8000`. Cierra la ventana de inicio para detener la aplicación.

La creación manual, las imágenes del equipo y de la biblioteca, la pizarra y los PDF funcionan sin internet.

## Actualizar desde el repositorio

Si entregas la aplicación en un CD o una memoria USB, incluye la carpeta oculta `.git` junto con el código y `dependencias`. En el equipo docente, copia la carpeta completa a una ubicación donde se pueda escribir antes de abrir `Instalar.cmd`. Para distribuir una copia nueva, usa una versión publicada del repositorio y evita incluir `instance`, `.venv` o respaldos de tu equipo.

Para actualizar, cierra la aplicación, conecta el equipo a internet y haz doble clic en `Actualizar.cmd`. El equipo necesita **Git para Windows** y acceso por **SSH** al repositorio configurado. Las credenciales de acceso se configuran en cada equipo. El actualizador consulta la rama vinculada, aplica cambios compatibles y actualiza las librerías de una instalación existente cuando hace falta. La base SQLite, las imágenes y la configuración de Groq se guardan en `instance`.

## Configurar Groq en esta instalación

La ayuda de IA es opcional y requiere internet al solicitar una propuesta. Si quieres habilitarla, abre `instance/config.py` y escribe tu clave de Groq entre las comillas de `GROQ_API_KEY = ""`. Si la línea falta en una instalación anterior, agrégala al final del archivo. Reinicia la aplicación para aplicar el cambio.

Si el campo está vacío, la aplicación puede usar una variable de entorno `GROQ_API_KEY` ya configurada. Para comprobar la conexión, ejecuta `.\.venv\Scripts\python.exe -m flask --app run verificar-ia` desde la carpeta del proyecto. Mantén privado `instance/config.py` si contiene una clave.

## Dónde se guardan los datos

SQLite guarda los materiales y las actividades en `instance/lectoescritura.sqlite`. La tabla `materiales` contiene los datos de la ficha y su estado, incluida la papelera. La tabla `actividades` vincula cada actividad con su material y guarda la configuración, el contenido y las respuestas. Los archivos de imagen se guardan en `instance/uploads/` y la base guarda la referencia usada en cada actividad.

Detén la aplicación y copia la carpeta `instance` completa a tu respaldo. Así guardas la base de datos, las imágenes subidas y la configuración local juntas.

## Créditos

- Iconos y pictogramas de Material Design Icons, de Pictogrammers. [Aviso de licencia](app/static/vendor/licencias/Material-Design-Icons-7.4.47.txt) · [Apache 2.0](app/static/vendor/licencias/Apache-2.0.txt).
- Fotografía *Hands Writing on Book*, de cottonbro studio. [Fotografía original](https://www.pexels.com/photo/hands-writing-on-book-6986428/) · [Licencia de Pexels](https://www.pexels.com/license/).
- Decoración geométrica de las fichas PDF creada para el proyecto. [Imagen de fondo](app/static/img/decoracion_hoja.png).
- SweetAlert2 11.26.25, © 2014 Tristan Edwards y Limon Monte. [Licencia MIT](app/static/vendor/licencias/SweetAlert2-11.26.25.txt).
