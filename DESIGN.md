# DESIGN.md

Fuente de verdad del frontend. Todo agente lo lee antes de tocar `index.html`, `css/` o la parte visual de `js/app.js`. Reemplaza a `docs/DISENO.md`.

Los textos visibles van en inglés. Este documento y el código, en español.

## 1. Identidad

New Employee Training Packet es una herramienta interna de capacitación para vendedores de telefonía.

El producto no es oficial de ninguna marca ni se presenta como tal. Una versión con los colores, el nombre o el logo de una empresa solo existe a pedido del cliente y lo dice en la portada (ver «Marcas», al final).

El lenguaje visual se basa en estos elementos.

- Fondo blanco y negro como base funcional; el rojo como señal de marca, no como relleno de todo.
- Un amarillo neón muy saturado reservado para precios y ofertas.
- Tipografía grotesca, negra, apretada y grande en titulares.
- Botones en píldora: negro sobre blanco, y amarillo solo sobre campos rojos.
- Bordes finos en vez de sombras.

**Qué no tomamos**

- Logotipos, iniciales, formas ni tipografías propietarias de terceros.
- Fotografías o ilustraciones de terceros que identifiquen una marca.

La tipografía del producto usa Inter Tight e Inter, ambas con licencia OFL.

El logo de una empresa solo se usa con un archivo que entregue el cliente. En AT&T, `img/logo-att.svg` va junto al nombre «New Employee Training Packet» en la cabecera y arriba del formulario de entrada.

## 2. Tokens

Todo color, radio, espacio y tiempo sale de estas variables. Nada de valores sueltos en el CSS.

```css
:root {
  /* Color */
  --rojo: #EE001E;          /* marca: campo de la portada, indicador activo, chips activos */
  --rojo-hover: #C8001A;
  --neon: #F8FF3C;          /* solo precios y ofertas, siempre con texto negro */
  --tinta: #000000;         /* texto principal, botón principal, bordes de controles */
  --tinta-2: #6F7171;       /* texto secundario y letra pequeña (4,9:1 sobre blanco) */
  --papel: #FFFFFF;         /* fondo de página y tarjetas */
  --niebla: #F4F4F4;        /* bandas de fondo alternas, filas de tabla */
  --filete: #D8DADA;        /* separadores y bordes de tarjeta */
  --filete-fuerte: #A7A7A7; /* bordes deshabilitados */
  --exito: #008331;         /* aprobado y respuesta correcta */
  --error: #D0001B;         /* errores; siempre con icono y texto */

  /* Tipografía */
  --fuente-titulo: "Inter Tight", "Helvetica Neue", Arial, sans-serif;
  --fuente-texto: "Inter", "Helvetica Neue", Arial, sans-serif;

  /* Espacio (base 8) */
  --e-1: 4px; --e-2: 8px; --e-3: 12px; --e-4: 16px;
  --e-5: 24px; --e-6: 32px; --e-7: 48px; --e-8: 64px; --e-9: 96px;

  /* Radios */
  --r-control: 4px;     /* inputs */
  --r-tarjeta: 6px;    /* tarjetas, opciones de respuesta */
  --r-pildora: 999px;   /* botones, chips */

  /* Movimiento */
  --t-instante: 100ms;
  --t-rapido: 150ms;
  --t-normal: 200ms;
  --t-lento: 280ms;
  --curva: cubic-bezier(.2, 0, 0, 1);

  --riel-fondo: #080808;
  --riel-activo: #262626;
  --riel-hover: #1A1A1A;
  --riel-texto: #FFFFFF;
  --riel-texto-2: #C4C4C4;
  --riel-numero: #A0A0A0;
  --riel-pista: #3A3A3A;

  /* Layout */
  --escala-material: 1;
  --ancho-riel: 18rem;
  --ancho-comp: 68.75rem;    /* en .material desde 1024 px (82.5rem desde 2200 px); base de 82.5rem */
  --ancho-max: 1232px;
  --ancho-lectura: 720px;
  --alto-cabecera: 64px;
}
```

## 3. Color y roles

| Rol | Token | Dónde |
|---|---|---|
| Base | `--papel`, `--tinta` | Todo el fondo y el texto. |
| Marca | `--rojo` | Color de marca: rojo en la versión base, azul en AT&T. Campo de la portada; barra de progreso; indicador de sección activa; chip activo del selector de condición. Nunca en texto de párrafo. |
| Oferta | `--neon` | Bloque del precio en la etiqueta de equipo; nota del resultado cuando aprueba. Siempre con texto negro. Nunca sobre blanco sin borde negro de 1 px. |
| Acción | `--tinta` | Botón principal (negro). Sobre el campo rojo, el botón principal es `--neon` con texto negro. |
| Estado | `--exito`, `--error` | Siempre con icono y palabra, nunca solo color. |

Contrastes medidos: blanco sobre `--rojo` 4,5:1 (justo en el límite: úsalo solo en texto de 18 px o más, o en negrita de 14 px o más); negro sobre `--neon` 19,4:1; `--tinta-2` sobre blanco 4,9:1, pero sobre `--niebla` solo 4,5:1, así que en las bandas `--niebla` la letra pequeña va en `--tinta`; `--error` sobre blanco 5,7:1; `--exito` sobre blanco 4,9:1.

Regla de proporción por pantalla: blanco y negro ocupan casi todo; el rojo aparece como un campo grande (solo en la portada) o como líneas y chips; el neón aparece como máximo en un elemento por bloque de contenido.

## 4. Tipografía

No contamos con licencia para usar la tipografía propietaria de referencia. Usamos **Inter Tight** (titulares) e **Inter** (texto), ambas con licencia OFL y servidas desde Google Fonts. Se cargan solo los pesos 400, 500, 600, 700 y 800.

| Token | Uso | Tamaño móvil / PC | Peso | Interlineado | Tracking |
|---|---|---|---|---|---|
| display | Título de la portada | `clamp(40px, 7vw, 136px)` | 800 | 0,9 | -0,035 em |
| h1 | Título de cada pantalla | 36 / 56 px | 800 | 1,0 | -0,025 em |
| h2 | Subtítulos | 24 / 32 px | 700 | 1,1 | -0,015 em |
| h3 | Nombre de equipo | 18 / 20 px | 700 | 1,25 | -0,01 em |
| precio | Precio grande de la etiqueta | 56 / 64 px | 800 | 0,9 | -0,03 em |
| cuerpo | Párrafos | 16 / 17 px | 400 | 1,5 | 0 |
| etiqueta | Labels, botones, chips | 15 px | 700 | 1,2 | 0,01 em |
| fino | Letra pequeña y notas | 13 px | 400 | 1,4 | 0 |

Reglas: los titulares van en sentence case, sin mayúsculas sostenidas. Las cifras de precio usan `font-variant-numeric: tabular-nums`. Largo de línea máximo de 70 caracteres en párrafos.

## 5. Espaciado, grid y composición

- Base 8 px. Solo los tokens `--e-*`.
- Contenedor general: `--ancho-max` (1232 px) centrado, con márgenes laterales de 24 px (móvil) y 48 px (PC).
- Grid de 12 columnas en PC con medianil de 24 px.
- Desde 1024 px, la portada reparte el ancho entre el panel rojo (55 %) y el blanco (45 %). El titular conserva su escala fluida y queda centrado con su texto en el espacio sobre los tres pasos, anclados abajo.
- El formulario se centra en ambos ejes del panel blanco y mide hasta 30 rem (480 px). «Start your training» usa Inter Tight 800 de 34 px y Enter ocupa el ancho del formulario.
- En móvil y tablet el panel rojo queda arriba y el formulario debajo. Las filas siguen la altura del contenido para evitar huecos verticales.
- Desde 1024 px el riel negro ocupa 18 rem y queda fijo con posición sticky bajo la cabecera blanca. La marca de cabecera mide 26 px con espaciado de letras de -.035em. El rótulo usa `--riel-texto-2` y la pista de progreso usa `--riel-pista` con valor rojo. Cada fila del índice mide al menos 48 px, con texto blanco y número en `--riel-numero`.
- En escritorio la composición se ancla a la izquierda. El material usa `--ancho-comp: 68.75rem` (1100 px) y un margen interior de 4,25 rem (68 px con raíz de 16 px). Es la única medida ancha: el h1 y su regla negra de 2 px, las tablas, las cifras, las tarjetas de Phone deals y la navegación terminan en el mismo borde, y lo que sobra queda como margen a la derecha de la columna. Desde 2200 px la medida pasa a 82,5 rem. La lectura llega a 45 rem. Desde 1500 px comparte fila con un margen de hasta 34 rem separado por 3,5 rem. Desde 2200 px la raíz del material escala al 120 % sobre la base de 16 px y el margen interior alcanza 81,6 px. Los espacios editoriales definidos en píxeles usan el multiplicador `--escala-material`, que pasa de 1 a 1,2 en ese mismo umbral.
- En material, h1 de 36/56 px, h2 de 28 px, h3 de 20 px y cuerpo de 17 px con interlineado 1,6. Sobre el título aparece el número de sección en sentence case, 15 px y tinta secundaria.
- Previous section y Next section usan botones secundario y principal. Desde 600 px, Previous queda a la izquierda y la acción principal a la derecha, incluso cuando aparece sola. La misma alineación se aplica al examen. Por debajo de 600 px se apilan a ancho completo con la acción principal primero.
- Desde 1024 px el examen ocupa una columna flexible de hasta 840 px centrada sobre blanco. El progreso abre la columna con una barra de 4 px. La columna empieza 96 px bajo la cabecera. La pregunta usa Inter Tight 700 a 34 px con interlineado 1,15. Las opciones usan texto de 18 px, un mínimo de 68 px de alto, relleno de 16 × 24 px y 12 px de separación. El bloque de opciones reserva el alto de cuatro, así Next question no cambia de sitio entre preguntas.
- El resultado abre con el título «Your results» (40 px en móvil, 56 px desde 1024 px) y un filete de 2 px `--tinta`; desde 1024 px ocupa las dos columnas. El resumen va sobre `--niebla` con radio `--r-tarjeta` y agrupa la nota, sin rótulo encima porque el título ya nombra la pantalla, el estado con icono (20 px), el recuento en dos cifras de 32 px (Correct e Incorrect) y Back to the material. Por debajo de 440 px el resumen llega a los bordes. En la revisión, la respuesta dada va tachada en `--tinta-2` y la correcta en negrita.
- La nota mide 96 px en móvil y 128 px desde 600 px. Al aprobar lleva fondo neón. Al suspender aparece en negro sobre el gris del resumen, sin marco, y el estado y su icono usan `--error`.
- En móvil y tablet la revisión sigue al resumen. Desde 1024 px el contenedor centrado mide hasta 76 rem, con 17,5–22 rem para el resumen, hasta 50 rem para la revisión y un espacio de `--e-8` entre ambos. Desde 1366 px el resumen permanece visible a `--alto-cabecera` más `--e-6` del borde superior. Cuando todas las respuestas son correctas, el resumen ocupa una sola columna centrada.
- El h2 de revisión lleva una regla negra de 2 px. Cada pregunta usa 18 px y peso 700, con 24 px de espacio vertical a cada lado y un filete de 1 px entre preguntas. Las etiquetas de respuesta y explicación usan tinta a 14 px y peso 600.

## 6. Encabezado

- En material, examen y resultado la franja ocupa todo el ancho, con 24 px de padding lateral (28,8 px desde 2200 px). Alto `--alto-cabecera`, fondo blanco, filete inferior `--filete`.
- A la izquierda, `.marca-logo` muestra «New Employee Training Packet» en `--fuente-titulo` 800. Mide 20 px y puede ocupar dos líneas en móvil dentro del alto de cabecera. Desde 1024 px mide 26 px con espaciado de -.035em.
- Derecha, después de entrar: las iniciales del vendedor en un círculo negro de 32 px con texto blanco, y su nombre al lado (solo en PC).
- Junto a la identidad, «Not you?» aparece en el material y en el resultado. Es un botón de texto subrayado con zona táctil de 48 px de alto y foco visible. En móvil queda junto a las iniciales. Durante el examen se oculta.
- En la portada, el nombre del producto aparece solo en el h1 del panel rojo.

## 7. Botones

| Tipo | Estilo | Estados |
|---|---|---|
| Principal | Fondo `--tinta`, texto blanco, `--r-pildora`, alto 48 px, padding 0 28 px, `etiqueta` | Hover: fondo `#333`. Activo: escala .98. Deshabilitado: fondo `--filete`, texto `--tinta-2`. |
| Principal sobre rojo | Fondo `--neon`, texto negro | Hover: subrayado del texto. |
| Secundario | Transparente, borde 1 px `--tinta`, texto negro | Hover: fondo `--niebla`. |
| Enlace | Texto negro subrayado 1 px, separación 3 px | Hover: subrayado 2 px. |

En el móvil los botones principales ocupan el ancho completo. En PC tienen ancho automático (mínimo 200 px) y siguen la alineación de su grupo de acciones.

Durante la carga, el botón de acceso conserva el fondo deshabilitado `--filete` y usa texto `--tinta`, con contraste de 14,96:1.

| Medida | Valor |
|---|---|
| Botones principales y secundarios | Mínimo 48 px, padding lateral 28 px |
| Enter en escritorio | 50 px |
| Progreso y rótulos | 13–15 px |
| Rótulos del recuento de aciertos | 15 px |
| Separadores entre filas y bloques | 1 px |
| Filetes bajo títulos de sección | 2 px |

## 8. Formularios

- Label arriba, `etiqueta` 15 px 700.
- Input: alto 52 px (54 px desde 1024 px), fondo blanco, borde 1 px `--tinta`, `--r-control`, padding 0 16 px, texto 17 px.
- Foco visible: el borde de 1 px y un trazo interior de 1 px en `--tinta` forman un solo trazo, sin anillo externo ni cambios de tamaño. El trazo interior usa `box-shadow` con una transición de 150 ms y `--curva`. El contraste sobre blanco es 21:1.
- Error: borde 2 px `--error`, icono de alerta de 16 px y el mensaje debajo en `--error` 14 px. El mensaje se anuncia con `role="alert"`.
- El código semanal se muestra en mayúsculas con `letter-spacing: .08em` y `font-variant-numeric: tabular-nums`.

## 9. Iconografía

- Un solo set: **Lucide** (licencia ISC), copiado como SVG en línea dentro de `js/iconos.js`. Nada de CDN ni de fuentes de iconos.
- Trazo 2 px, 20 o 24 px, `currentColor`, `aria-hidden="true"` (el texto al lado da el significado).
- El material usa check y x en las listas de recomendaciones y flechas y repeat para secuencias. El índice usa números.
- Ningún emoji, en ninguna parte.
- El favicon propio de ambas páginas es `img/favicon.svg`, un cuadrado negro con una barra roja horizontal inspirada en el progreso.

## 10. Contenedores

- La regla es **pocos contenedores**: el contenido vive sobre el blanco de la página, separado por espacio y filetes.
- Tarjeta solo para: etiqueta de equipo y opción de respuesta. Fondo blanco, borde 1 px `--filete`, `--r-tarjeta`, sin sombra.
- Etiqueta de equipo: nombre del equipo (h3), bloque del precio en `--neon` con borde 1 px negro, la línea "with {plan}" en `fino`, y las filas de planes separadas por filetes.
- Tablas: sin bordes verticales, encabezado con filete inferior de 2 px `--tinta`, filas con filete `--filete`, cifras alineadas a la derecha en `tabular-nums`.

### Bloques del entrenamiento

Los bloques conservan el orden del Sheet y su h2 opcional. Texto, pasos y diálogo ocupan la lectura. Una nota o un guion inmediatamente posterior a cualquiera de ellos o a una tabla comparte su fila en el margen desde 1500 px, sticky a 6 rem. Una segunda anotación sigue debajo. La pareja positivo/negativo tras un diálogo se apila en ese margen con check y x. Las demás parejas ocupan el ancho disponible con dos columnas desde 600 px.

El acrónimo abre con regla de 2 px y distribuye letras de 88 px en Inter Tight 800 en tantas columnas como letras desde 1024 px, hasta cinco por fila. Los filetes verticales separan las letras dentro de cada fila. Desde 600 hasta 1023 px usa dos columnas. En móvil cada fila tiene una letra de 64 px a la izquierda, palabra en negrita y explicación.

El guion lleva fondo niebla, filete rojo de 4 px, padding de 24/32 px e Inter Tight 700 de 22/24 px. La nota usa niebla, filete negro de 4 px y texto de peso 400. Los pasos llevan números de 36 px y un filete superior por paso. Desde 1024 px, las listas de tres o cuatro pasos se muestran en una fila. Las demás se apilan. El diálogo alinea los nombres en 96 px junto al texto con filetes por turno. Rep usa tinta, los demás tinta secundaria y las acotaciones cursiva.

Por debajo de 600 px, las separaciones de 48 px entre bloques y debajo del título se reducen a 32 px.

Acrónimo, cifras, ciclo y tabla pueden usar todo el ancho. Las cifras miden 56 px y forman dos columnas en móvil, sin flechas. Desde 600 px ocupan todo el ancho del contenido en columnas iguales, cada una bajo un filete de 2 px `--tinta`, con la flecha al final de cada columna. Las tablas ocupan la medida ancha del material, con desplazamiento horizontal interno. Phone deals usa columnas auto-fill de al menos 280 px, y de 240 px desde 1024 px para que cuatro tarjetas quepan en la medida ancha. Solo el precio lleva neón.

## 11. Estados interactivos

| Elemento | Hover | Foco (teclado) | Elegido / activo |
|---|---|---|---|
| Botón | Ver tabla de botones | Anillo global | — |
| Input | — | Trazo interior de 1 px `--tinta` junto al borde, sin anillo externo. Si el campo es inválido, solo se ve el borde de 2 px `--error`. | Borde de 2 px `--error` si el campo es inválido |
| Chip de condición | Borde 2 px | Anillo global | Fondo `--rojo`, texto blanco |
| Opción de respuesta | Borde `--tinta` | Anillo global | Borde 2 px `--tinta`, círculo de la letra relleno en negro con letra blanca |
| Sección del índice | Subrayado sobre `--riel-hover` | Anillo blanco | Fondo `--riel-activo`, barra izquierda de 3 px `--rojo`, número blanco y texto blanco 700 |

Anillo de foco global: `outline: 2px solid var(--tinta); outline-offset: 3px`. Sobre fondo rojo: `outline-color: var(--papel)`. Los títulos enfocados por código no muestran anillo (`:focus:not(:focus-visible)`).

## 12. Movimiento

La animación nunca retrasa la acción. El contenido, la selección y el foco cambian al activar el control. La curva principal es `--curva` (`cubic-bezier(.2, 0, 0, 1)`).

- Los estados de controles y del índice cambian de color en `--t-rapido` (150 ms). Al pulsar, el botón escala a .98 en `--t-instante` (100 ms). Con un puntero que admite hover, la flecha avanza 3 px en su dirección en 150 ms.
- La portada entra una vez con opacidad y 8 px de desplazamiento en `--t-normal` (200 ms). El panel de acceso empieza 50 ms después. Las secciones y el examen usan la misma entrada.
- El relleno nativo de progreso pasa del valor anterior al actual en `--t-lento` (280 ms) cuando el navegador interpola su ancho. La pista conserva sus dimensiones.
- Cambiar de condición revela las etiquetas mediante opacidad en 160 ms. Los precios aparecen con su valor final. La nota del examen cuenta una vez durante 600 ms.
- Durante la carga, el botón deshabilitado indica `aria-busy="true"` y el loader gira cada 800 ms con velocidad lineal. A los cuatro segundos aparece el aviso de espera en la región de estado. Al finalizar se retira el aviso.
- Con `prefers-reduced-motion: reduce`, el loader permanece fijo, las transiciones y entradas se omiten y tanto progreso como nota muestran el valor final de inmediato. El desplazamiento de la página nunca dispara animaciones.

## 13. Accesibilidad

- WCAG 2.2 AA: contraste, foco visible, objetivos táctiles de al menos 44 × 44 px.
- Todo se puede usar con teclado; los grupos de opciones usan `role="radiogroup"` con flechas.
- Todo texto que viene del Sheet se pinta con `textContent`.
- El color nunca es el único indicador: los estados llevan icono y palabra.
- `lang="en"` y títulos en orden (un solo h1 por pantalla).

## 14. Responsive

| Ancho | Comportamiento |
|---|---|
| < 600 px | Una columna. Portada: banda roja arriba y formulario abajo. Barra compacta del material con progreso y Contents. Botones a ancho completo. Por debajo de 440 px, los chips de condición muestran "No trade-in", "Tier 1" y "Tier 2" en una sola línea. |
| 600–1023 px | Una columna más ancha (máx. 720 px). Equipos según el ancho disponible. |
| ≥ 1024 px | Portada en dos paneles. Material con índice lateral. Equipos en columnas flexibles. |

Por debajo de 1024 px, una barra blanca con filete inferior queda fija bajo la cabecera durante la lectura. A la izquierda conserva «Section X of N» y el progreso. A la derecha, «Contents» abre el índice. Se oculta «Section 0X» sobre el h1. La navegación final reserva el área segura inferior.

«Contents» anuncia un diálogo y su estado expandido. El panel modal sube desde el borde inferior con opacidad en 220 ms y `--curva`. Con movimiento reducido aparece de inmediato. Usa `--riel-fondo`, título blanco, fondo exterior negro al 50 %, altura máxima de 80 dvh y desplazamiento interno. Reutiliza las filas y los estados del riel. La fila actual recibe foco al abrir y lleva `aria-current="step"`. Tab y las flechas recorren las filas. Enter elige una sección y enfoca su h1. Close, Escape, el fondo exterior y la fila ya activa cierran de inmediato y devuelven el foco a Contents. Los controles miden al menos 48 px.

Se prueba el material en 360, 390, 768, 1024, 1366, 1920 y 2560 px, y a 683 y 960 px para representar el zoom del 200 %.

## 15. Patrones prohibidos

- Glassmorphism, desenfoques de fondo, degradados (incluido cualquier brillo que imite el del logo).
- Sombras decorativas. La profundidad sale de filetes y contraste.
- Bento grids, cuadrículas de tarjetas sin un motivo de contenido.
- Badges o etiquetas decorativas ("New", "Hot") que no vengan del Sheet.
- Emojis, ilustraciones genéricas, fotos de stock.
- Texto de marketing inventado. Toda copia es funcional y sale de la spec.
- Más de un elemento neón por bloque; rojo en texto de párrafo.
- Mayúsculas sostenidas con tracking amplio como etiqueta sobre cada título.
- Componentes de librerías sin adaptar a estos tokens.
- Logotipos ajenos o formas que los imiten.

## 16. Criterios de aceptación visual

Un PR visual se aprueba solo si:

1. Usa únicamente los tokens de este archivo.
2. Se ve bien a 360, 768 y 1280 px, sin desplazamiento horizontal de la página.
3. La portada en PC tiene dos paneles y el campo rojo es el elemento dominante; en móvil, la banda roja y el formulario caben sin scroll en 360 × 780.
4. En cada pantalla hay un solo foco visual claro (portada: el título; material: el contenido; Phone deals: los precios en neón; resultado: la nota).
5. El neón aparece solo en precios y en la nota aprobada.
6. Los íconos son del set Lucide definido y tienen el mismo trazo.
7. Pasa el checklist de accesibilidad (sección 13) y Lighthouse Accesibilidad ≥ 95 en móvil.
8. Ningún patrón de la sección 15.
9. La lógica, la API, las validaciones y los textos de la spec no cambiaron.
10. El índice admite títulos de 60 caracteres y una cantidad variable de secciones. Las capturas demo cubren los tres pilotos a 390, 1366, 1920 y 2560 px, con la página completa en móvil.
11. Mateo lo aprobó en su celular.

## Marcas

`index.html` (la raíz, AT&T) pone `data-marca="att"` en `<html>` y cambia solo los colores de marca. Todo lo demás sigue este documento.

| Token | Base | AT&T | Contraste |
|---|---|---|---|
| `--rojo` | #EE001E | #0057B8 | Blanco sobre azul 6,9:1 |
| `--rojo-hover` | #C8001A | #00468F | |
| `--neon` | #F8FF3C | #009FDB | Negro sobre azul claro 7,2:1; siempre con texto negro |
| `--tinta-2` | #6F7171 | #5F6161 | 5,4:1 sobre `--niebla`; en AT&T la letra pequeña gris va sobre fondos claros |

- La versión AT&T existe a pedido del cliente (14 de diciembre de 2026). La portada lleva el aviso «Internal training for authorized sales representatives. Not an official AT&T website.» en 13 px, `--tinta-2`.
- Logo: `img/logo-att.svg`, el archivo que entregó el cliente; se reemplaza por el oficial si llega el kit de marca. Mide 40 px de alto en la portada y 32 px en la cabecera, con un filete de 1 px que lo separa del nombre. Si el archivo falta, la imagen se oculta. Por debajo de 600 px la cabecera muestra solo el logo y el nombre queda para el lector de pantalla.

### Ícono de sección

Con la columna `icono` del Sheet, el título de la sección lleva a la derecha un recuadro de `--rojo` con el ícono en blanco: 52 px en móvil, 72 px desde 1024 px, radio `--r-tarjeta`. El filete de 2 px pasa del h1 al encabezado para abarcar los dos. Entra una vez al abrir la sección (escala y giro leve, 280 ms); sin animación con `prefers-reduced-motion`.

### Calculadora

Los montos se leen estrictos: «1,200», «$950», «80.50». Un valor que no es un monto («12,50», «-10») no se calcula: el campo se marca en rojo y dice «Use a number like 1,200 or 80.50.». El prefijo es el símbolo de la moneda de Config. En la tabla de escalones los pagos con centavos se muestran con centavos. Un escalón que se cruza con otro o va después de un «N+» se omite.

Bloque `calculadora`: gastos mensuales a la izquierda (fila de 48 px, rótulo y campo de 9,5 rem) y resultado a la derecha desde 1024 px, fijo al hacer scroll. El resultado son tres cifras de 40 px con filete superior de 2 px; solo la última (activaciones) lleva `--neon`. El campo de lo que se gana por activación va sobre `--niebla`.

### Bloques de práctica

Tarjetas, clasificar, ordenar, escenario, revelar, buscador, embudo, impulso y semana comparten un campo `--niebla` con radio `--r-tarjeta` y relleno de 24 px (32 px desde 1024 px). Como máximo uno por sección. Todo control mide 48 px o más y funciona con teclado.

- Acierto y error siempre con icono y palabra (`--exito`, `--error`) y un contorno de 1 px del mismo color; nunca solo color.
- Lo destacado usa `--neon`: el valor elegido en el buscador, la última etapa del embudo y la meta del impulso.
- Tarjetas, buscador, embudo y semana usan el ancho completo; clasificar, ordenar, escenario e impulso, la medida de lectura.
- Movimiento: la tarjeta gira al voltearse (280 ms), cada línea revelada aparece (200 ms) y la nota aprobada sube contando una vez (700 ms). Nada se anima con `prefers-reduced-motion`.
- En el índice, cada sección vista lleva un check en `--riel-numero`.

### Láminas

Cada sección con `icono` lleva una lámina: una escena propia en SVG (lienzo de 320 × 240) que dibuja el contenido de la sección, no un adorno. La escena es un panel de `--rojo` y debajo va un pie blanco con la frase clave. Paleta de las láminas: blanco, `--l-oscuro`, `--l-claro`, `--l-palido` y `--l-oro` (en AT&T: #002B5C, #009FDB, #B9DDF6 y #FFC52E). El oro se reserva para la meta: la hora de llegada, las ventas, el cierre o el ahorro. Sin fotos, clipart ni emojis.

- Hay una escena por ícono: bienvenida, reloj y semana, cara SEE, cambio de teléfono, conversación, AIR, ciclo, señales en la puerta, escalera, calle de 100 puertas, tablero FUGI, curva, diana, semana de dinero, red de contactos y medalla. Un ícono sin escena propia se muestra grande dentro de anillos.
- Móvil y hasta 1439 px: bajo el título, a todo el ancho. Desde 1440 px: la sección pasa a 82 rem y la lámina ocupa una columna de 22 rem a la derecha, fija al hacer scroll.
- Reaccionan a la práctica de su sección: la cara y sus pastillas se encienden con las tarjetas, el tablero marca cada letra clasificada y la curva se llena con cada "Yes".
- Movimiento: las puertas aparecen en secuencia y la mano saluda una vez. Nada se anima con `prefers-reduced-motion`.
- Cada dibujo lleva un `title` que dice lo que muestra, para el lector de pantalla.

### Excepción visual de AT&T

A pedido del cliente (14 de diciembre de 2026), la versión AT&T se permite profundidad que el resto del documento prohíbe: sombras suaves en las láminas, en el resultado y en las tarjetas de repaso, la trama de puntos y un brillo radial en los paneles de marca. Todo está acotado con `html[data-marca="att"]`; Verizon no cambia.

### Portada de AT&T

- **Panel:** azul noche (#001E42), con trama de puntos y un brillo celeste detrás de la ilustración.
- **Contenido del panel, en orden:**
  - Una pastilla «New hire onboarding».
  - El título en dos líneas.
  - El texto.
  - Tres pastillas de pasos (Read, Quiz, Score). La última va en oro.
  - Una vista previa de la app: un celular inclinado con la sección de horario, la tarjeta «92 % You passed!» y la pastilla «3 yes's» flotando encima.
- **Desde 1024 px:**
  - El panel ocupa el 60 % y el formulario el 40 %, sobre #EDF3FA.
  - El título va a todo el ancho del panel.
  - Debajo, el texto y las pastillas van a la izquierda y el celular a la derecha.
  - El celular crece con el alto de la pantalla.
- **Por debajo de 1024 px:** el celular va a la derecha del texto (9 rem de ancho; 15 rem desde 600 px; 7,5 rem por debajo de 360 px) y las pastillas pasan debajo, a todo el ancho. Así el formulario completo, con «Enter», cabe en la primera pantalla de un celular de 360 × 780. Entre las pastillas y la tarjeta quedan 32 px.
- **Formulario:** es una tarjeta blanca con sombra. En móvil se monta sobre el borde del panel. El botón es azul.
- **Ninguna palabra se parte.** El contenido corta solo entre palabras (`overflow-wrap: break-word`) y las pastillas no se cortan por dentro.

### Columna guía de AT&T

Desde 1440 px, la columna derecha de cada sección con lámina es una guía fija al hacer scroll, con tres cosas:
- **La lámina.**
- **«In this section»:** los subtítulos de la sección, como botones que llevan a cada uno. El tema a la vista va marcado con una línea de `--rojo`. Solo aparece si hay dos subtítulos o más.
- **«Up next»:** el nombre de la siguiente sección con su botón. En la última sección dice «Exam» y el botón «Start exam».

La guía fija cabe siempre en la ventana con «Go to next section» a la vista: `ajustarColumna` (js/app.js) achica primero la escena (hasta 96 px; si la lámina es una tabla, la reduce entera hasta el 60 %) y después la lista de temas, que se desplaza por dentro y deja el tema marcado a la vista. Al abrir la sección la guía empieza bajo el título y puede quedar cortada hasta que se baja un poco; abajo del contenido sigue «Next section». Los temas miden 48 px de alto.

En AT&T la sección se centra en el espacio disponible. Desde 2200 px todo crece: escala 1,3, sección de 100 rem, columna de 28 rem y bloques de lectura de 52 rem. Por debajo de 1440 px las tarjetas se ocultan y queda solo la lámina bajo el título. Verizon no cambia.

### Examen de AT&T

- **Banda:** arriba va una banda azul noche (#001E42, con trama y brillo celeste), con el número de pregunta en 56 px («4 of 12»), el tema de la pregunta en una pastilla y una barra de 12 segmentos: los respondidos en blanco y el actual en oro. El rótulo y el `progress` nativos siguen dentro de la banda, solo para el lector de pantalla.
- **Pregunta:** va en una tarjeta blanca que se monta 64 px sobre la banda.
- **Opciones:** tienen radio de 12 px, la letra en un círculo #EDF3FA y la opción elegida en azul. El botón principal es `--rojo`.
- **Foco:** al cambiar de pregunta, el foco va a la pregunta (h1), que anuncia también «Question N of M». Con teclado se ve un contorno azul.
- **Exámenes largos:** con más de 24 preguntas, la barra de segmentos pasa a ser una barra continua.
- **Mapa «Your exam» (desde 1280 px):** solo se construye en escritorio y se desactiva mientras se guarda el examen. Los cuadros miden 48 px. va en una columna de 18 rem fija al hacer scroll, con un cuadro por pregunta (las respondidas en azul, la actual con borde), las respondidas y la nota para aprobar. Se puede saltar a cualquier respondida o a la primera sin responder; las siguientes quedan desactivadas para no llegar a «Submit exam» con preguntas en blanco.
- **Desde 2200 px:** pregunta de 1080 px y todo más grande.

Verizon conserva el examen clásico.


#### Repetir el examen (AT&T)

Sin aprobar y con intentos disponibles, el resumen del resultado suma «Retake exam» como botón secundario con el icono `repeat`, encima de «Back to the material», que sigue siendo el principal. Si el Sheet limita los intentos, debajo va una línea de 14 px en `--tinta-2`: «1 attempt left this week.» o, al agotarlos, «You've used all your attempts for this week. Talk to your team lead.», sin botón para repetir. Las opciones del examen se barajan, pero la letra del círculo siempre va en orden (A, B, C) porque nombra la posición.
### Navegación de AT&T

- **Avance:** cuenta las secciones vigentes que se abrieron, no la posición: «2 of 11 sections visited». En escritorio va arriba del índice con «Your training» y el porcentaje; en celular, dentro de la cabecera. La posición («Section 02») sigue junto al título, también en celular.
- **Índice:** fondo azul noche (#001E42) y un círculo de 28 px por sección, unidos por una línea fina:
  - **Actual:** fila azul (#0057B8), texto blanco en negrita y su número en un círculo blanco.
  - **Visitada:** check en un círculo celeste (#009FDB) y texto blanco.
  - **Pendiente:** número en un círculo de contorno y texto #C9D5E3.
  - El foco con teclado es un anillo blanco separado de la fila.
- **Panel en celular:** mismo azul y mismos estados, esquinas superiores de 20 px y la cabecera del panel fija, con «N of M visited» bajo «Contents».
- **Cabecera en celular (material):** una sola franja de 86 px con «Contents» a la izquierda, la identidad a la derecha y el avance debajo. El título del producto queda solo para el lector de pantalla. En el examen no se muestra «Contents» ni «Not you?».
- **Cabecera en escritorio:** 72 px, título de 22 px, avatar azul de 38 px y el nombre en 600.

### Semana de AT&T

El bloque `semana` muestra arriba el turno de hoy en una tarjeta azul noche («Today · Tuesday», las horas en grande y «Arrive by» en una pastilla oro). Debajo va la semana en resumen: 7 columnas (4 por debajo de 600 px) con el día corto y las horas cortas («10a–8p»; si no caben, la salida baja a una segunda línea); hoy con borde azul y los días libres con contorno. Las notas de cada día van al pie con un asterisco. El lector de pantalla oye cada día completo. Verizon conserva la lista anterior.

### Movimiento de AT&T

Todo se anima una sola vez, al aparecer, y nada con `prefers-reduced-motion`:
- **Portada:** el celular entra flotando (700 ms), después llegan la tarjeta del 92 % con su anillo y la pastilla «3 yes's» (500 ms) y las pastillas de pasos en cascada.
- **Láminas:** la escena aparece 120 ms después del texto. Por dentro, el reloj gira hasta la hora de llegada, los trazos del ciclo y de la curva se dibujan, los peldaños y las barras suben, la flecha llega a la diana y la medalla rebota.
- **Práctica:** un acierto da un pequeño salto y un error se mueve corto de lado a lado.
- **Examen:** las opciones entran en cascada en cada pregunta.
- **Resultado:** las cifras y las tarjetas de repaso entran una tras otra.

El ícono de carga gira dentro de un `span` para que lo anime el compositor.

### Resultado detallado (AT&T)

- Resumen: medidor circular con la nota en el centro y la nota mínima como una marca sobre el anillo. Si aprueba, el panel es de `--rojo` con el texto blanco y la marca en oro. Si no aprueba, el panel es blanco con el anillo en `--rojo`.
- Debajo del veredicto van una frase de qué sigue y tres cifras: correctas, falladas y nota para aprobar.
- Repaso: una tarjeta por pregunta fallada, con su número, la respuesta dada (fondo rosado, ícono x), la correcta (fondo verde, check), el porqué y el botón a la sección. Con nota perfecta se muestra un aviso con trofeo.
- Cada tarjeta lleva el número que la pregunta tuvo en el examen (el examen se baraja), en el orden en que el vendedor las vio.
- Si aprueba, la marca de la mínima lleva debajo un trazo azul noche para que se distinga del arco blanco.
- Al volver de repasar una sección, el resultado aparece quieto, sin animaciones de entrada.
- Desde 2200 px el resumen, el medidor y las tarjetas crecen sin alargar las líneas de lectura.
- El anillo se llena y la nota sube contando en 900 ms, una vez. Nada se anima con `prefers-reduced-motion`.
