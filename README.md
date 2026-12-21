# Entrenamiento de ventas

La página está conectada a una hoja de cálculo de prueba. El código semanal para entrar está en la pestaña **Config**, junto a `weekly_code`.

## Cómo desplegar

### Actualizar Apps Script y mantener el enlace de la página

1. Abre la hoja de cálculo que usa la página. En **Extensiones > Apps Script**, abre **Code.gs**.
2. Copia el contenido de [Code.gs](apps-script/Code.gs) del repositorio, pégalo en el archivo del mismo nombre en Apps Script y guarda los cambios. Haz lo mismo con [Hoja.gs](apps-script/Hoja.gs) (la primera vez, créalo con **+ > Secuencia de comandos** y llámalo `Hoja`).
3. Abre **Implementar > Administrar implementaciones**. Selecciona la aplicación web que usa la página y pulsa el lápiz para editarla.
4. En **Versión**, elige **Nueva versión** y pulsa **Implementar**. Así se publica el cambio con el mismo enlace. Si solo cambiaste precios, preguntas o el código semanal en la hoja, basta con recargar la página: lo que se edita a mano en la hoja se ve al instante. Lo que se cambia por otra vía (otro programa o la API de Google) puede tardar hasta 5 minutos, porque el material se guarda en caché.

### Conectar otra hoja, por ejemplo la de producción

1. En la nueva hoja, sigue los pasos 1 y 2 anteriores. En Apps Script, selecciona la función `setup`, pulsa **Ejecutar** una vez y acepta los permisos. Esto prepara las pestañas de la hoja. En **Configuración del proyecto**, comprueba la zona horaria.
2. Abre **Implementar > Nueva implementación** y selecciona **Aplicación web**. En **Ejecutar como**, elige **Yo**. En **Quién tiene acceso**, elige **Cualquier usuario**.
3. Pulsa **Implementar** y copia la **URL de la aplicación web**, que termina en `/exec`.
4. Abre [js/config.js](js/config.js). Hay una URL por marca dentro de `URLS`: `att` para la página principal (raíz del sitio) y `verizon` para `/verizon/`. Sustituye el enlace de la marca que corresponda por el que copiaste. Para otra marca, agrega su entrada en `URLS`, una carpeta con su `index.html` con `data-marca` y sus colores en `css/estilos.css`. Guarda el archivo y publica ese cambio en GitHub Pages mediante el procedimiento habitual del repositorio.
5. Abre la página publicada, entra con el código de **Config** y completa un examen de prueba. Busca el intento en **Results**, sus respuestas en **Answers** y el resumen por pregunta y tema en **Summary**.

### Preparar la hoja para los team leads

En Apps Script, selecciona `prepararHoja` y pulsa **Ejecutar** (o, en la hoja, **Training > Set up or repair this sheet**). Se puede repetir sin perder contenido ni resultados. Si la hoja todavía tiene los nombres viejos en español (Contenido, Preguntas, codigo_semana…), los pasa al inglés sin tocar los datos. Crea las pestañas **Home**, **People**, **Rep review**, **Question report** y **Block guide**, las listas desplegables, las notas de cada encabezado, las protecciones y el menú **Training**. Results, Answers y Summary quedan bloqueadas para todos menos para ti, porque las escribe el script; si otra persona debe poder editarlas, quítale la protección en **Datos > Hojas y rangos protegidos**. Después, escribe en **Config**, fila `link`, el enlace de la página sin el código (por ejemplo, `https://sales-training.github.io/`). La primera vez que alguien use el menú, Google le pide permiso para el script. `prepararHoja` también instala dos disparadores (la revisión diaria del examen y el aviso cuando se insertan o borran filas) y crea la pestaña **Errors**, donde queda anotado cada fallo del servidor sin datos de los vendedores. Si los vendedores reportan "Couldn't load" o "Couldn't save", revisa esa pestaña primero.

### Al publicar cambios de diseño o código

`index.html` (AT&T) y `verizon/index.html` cargan `estilos.css?v=N` y `app.js?v=N`. Sube ese número en los dos archivos cada vez que publiques cambios en `css/` o `js/`, para que los navegadores no mezclen la versión vieja con la nueva.

## Cómo probar el modo demo

1. En una copia local del proyecto, abre [js/config.js](js/config.js). Guarda el enlace de la marca que vas a probar y deja su entrada vacía, por ejemplo `att: "",`. Así esa página usa los datos inventados.
2. En una terminal abierta en la carpeta del proyecto, ejecuta `python3 -m http.server 8000`. Deja la terminal abierta mientras pruebas la página.
3. Abre [la página local](http://localhost:8000) en el navegador. Escribe un nombre de prueba y usa el código **DEMO**. El examen usa datos inventados y se califica en el navegador.
   - `?falla=1` corta la conexión en el primer envío del examen, antes de guardarlo.
   - `?falla=respuesta` guarda el primer envío y pierde la respuesta. "Try again" debe mostrar el mismo resultado. Si antes cambias una respuesta, debe aparecer el aviso de examen ya enviado.
4. Al terminar, restaura el enlace en `js/config.js` y recarga la página para volver a usar la hoja. Puedes cerrar el servidor local pulsando **Ctrl+C** en la terminal.
