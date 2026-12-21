# Spec v2: entrenamiento de ventas

## Cambios respecto a v1

- La interfaz y el contenido van **en inglés**. Esta spec y el código van en español.
- Los datos ya no son "planes con precio" y "equipos con precio de contado". Ahora son: planes, precios por número de líneas, **ofertas por equipo según el plan y la condición de trade-in**, y descuentos.
- Cada fila puede tener fechas `desde` y `hasta`. Lo vencido o futuro no se muestra.
- El código de la semana debe ser aleatorio y largo.

## Objetivo

Que un vendedor nuevo aprenda los planes, ofertas de equipos y descuentos que va a vender, y que el líder (JLez) sepa quién presentó el examen, con qué nota y en qué preguntas se equivoca la gente.

## Usuarios

- **Vendedor nuevo.** Entra desde el celular con un link. Hasta unas 30 personas por semana.
- **Admin (JLez).** No es técnico. Edita contenido, ofertas y preguntas en el Google Sheet y ve los resultados ahí mismo.
- **Mantenimiento (Mateo).**

## Fuera de alcance en v1

Cuentas con contraseña, app de tienda, panfletos, panel de admin web, certificados, varios idiomas, varias compañías a la vez.

## Confidencialidad

El material del cliente es confidencial. Vive solo en el Sheet de JLez. Nunca se escribe en el repo, en issues, en PRs ni en capturas. Todos los datos de ejemplo son inventados y no usan nombres reales de planes ni de equipos.

## Flujo

1. **Entrada.** Nombre y código de la semana. Botón "Enter", que llama al GET. Si el código es inválido, se muestra el error y no se avanza.
2. **Información.** Una sección por pantalla, en el orden de abajo. Botones "Next section" y "Previous section". En la última sección el botón principal dice "Start exam".
3. **Examen.** Una pregunta por pantalla, en orden aleatorio. Las opciones también se barajan para cada vendedor (salvo `mezclar_opciones = NO`): la letra que se ve es la posición en pantalla y la que se envía es la del Sheet, así que el servidor califica igual. Por eso las opciones no deben depender del orden (nada de "All of the above" o "Both A and B"). Barra de progreso y texto "Question 4 of 15". "Next question" se habilita al elegir una opción. Se puede volver a la anterior y cambiar la respuesta. En la última pregunta el botón dice "Submit exam".
4. **Resultado.** Nota, si aprobó, cuántas correctas y la lista de preguntas falladas. Si `mostrar_respuestas = SI`, cada fallada muestra la respuesta correcta y la explicación. Si la pregunta tiene una `seccion` que existe en el material, la fallada lleva un botón que abre esa sección. En móvil, un botón debajo de la nota baja directo a las falladas. Botón "Back to the material" (abre la primera sección). En AT&T, si no aprobó y le quedan intentos, también "Retake exam", que empieza un examen nuevo (otro `id_intento` y otro orden). Si `max_intentos` está puesto, debajo dice cuántos intentos le quedan esa semana o que ya no le quedan.

El examen en curso se guarda en `sessionStorage` (solo esa pestaña, hasta 6 horas): nombre, código, versión del banco, `id_intento`, orden de preguntas y opciones, respuestas y pregunta actual. Si la página se recarga, entra sola con esos datos y retoma la misma pregunta con el aviso "We kept your answers. Pick up where you left off.". Reenviar tras una recarga usa el mismo `id_intento`, así que nunca cuenta doble. Solo se retoma si coinciden persona, código y versión; si el banco cambió, se borra y se abre la última sección. Se borra al recibir el resultado, al pulsar "Not you?" o ante un error que no se arregla reenviando. Si el navegador no deja guardar, el examen vive solo en memoria y la antesala de AT&T avisa que recargar lo reinicia. El resto del estado vive en variables de JS. El nombre se recuerda en `localStorage` solo como comodidad, envuelto en try/catch. Si falla, no pasa nada.

En el material y en el resultado, "Not you?" borra la sesión y el nombre recordado, oculta la cabecera y vuelve a la portada con el foco en el campo del nombre vacío. El código se rellena si llegó en el parámetro `?codigo=` de la URL. El botón se oculta durante el examen.

### Orden de las secciones de información

1. Las secciones de la pestaña Contenido, según la columna `orden`.
2. "Plans and prices", si Planes o Precios tienen filas vigentes.
3. "Phone deals", si PromosEquipos tiene filas vigentes. Lleva el selector de condición (ver `docs/DISENO.md`).
4. "Discounts", si Descuentos tiene filas vigentes.

## Google Sheet

El Sheet de producción vive en la cuenta de Google de JLez. Mateo tiene acceso de editor y despliega el script. Para desarrollar se usa un Sheet de prueba en la cuenta de Mateo.

La fila 1 de cada pestaña es el encabezado. El script busca las columnas **por nombre, no por posición**, así JLez puede moverlas sin romper nada.

#### Nombres en el Sheet (inglés) y en el código (español)

Todo lo que ve o edita una persona en el Sheet va en inglés. El código y esta especificación usan los nombres internos en español; `Code.gs` traduce al leer y al escribir (`PESTANAS`, `COLUMNAS_EN`, `CLAVES_CONFIG_EN`, `TIPOS_EN`) y acepta los dos, así una hoja vieja sigue funcionando hasta que `prepararHoja` la pasa al inglés.

| En el código | En el Sheet |
|---|---|
| Pestañas Contenido, Preguntas, Planes, Precios, PromosEquipos, Descuentos, Config, Resultados, Detalle, Resumen, Errores | Content, Questions, Plans, Prices, PhoneDeals, Discounts, Config, Results, Answers, Summary, Errors |
| Config: clave, valor; titulo, codigo_semana, nota_minima, mostrar_respuestas, moneda, link, max_intentos, mezclar_opciones | key, value; title, weekly_code, passing_score, show_answers, currency, link, max_attempts, shuffle_options |
| orden, seccion, titulo, tipo, texto, desde, hasta, icono | order, section, title, type, text, from, until, icon |
| producto, incluye, notas, lineas, precio, categoria, equipo, descuento, mensual, condicion, nombre, aplica_a | product, includes, notes, lines, price, category, device, discount, monthly, condition, name, applies_to |
| activa, tema, pregunta, correcta, explicacion | active, topic, question, correct_option, explanation |
| fecha, codigo, intento, nota, correctas, aprobado, duracion_seg, falladas, id_intento, huella, recibo, persona | date, code, attempt, score, correct_count, passed, duration_sec, missed, attempt_id, fingerprint, receipt, person |
| id_pregunta, respuesta, acierto, pregunta_texto, respuesta_texto, correcta_texto, donde | question_id, answer, is_correct, question_text, answer_text, correct_text, where |
| Tipos: texto, pasos, acronimo, dialogo, guion, positivo, negativo, cifras, ciclo, nota, tabla, calculadora, tarjetas, clasificar, ordenar, escenario, revelar, buscador, embudo, impulso, semana | text, steps, acronym, dialogue, script, do, avoid, numbers, cycle, note, table, calculator, cards, categorize, sequence, scenario, reveal, finder, funnel, yes_train, week |

`id`, `a`–`d`, `plan`, `trade_in`, `total`, `version` y `error` se llaman igual. El sitio recibe siempre los nombres internos.

### Vigencia (`desde` y `hasta`)

Estas dos columnas existen en Contenido, Planes, Precios, PromosEquipos, Descuentos y Preguntas.

- Vacías: la fila siempre se muestra.
- `desde`: se muestra a partir de esa fecha, inclusive.
- `hasta`: se muestra hasta esa fecha, inclusive.
- Deben ser fechas reales (en Sheets: Formato > Número > Fecha) o texto `AAAA-MM-DD`. Si el valor no se puede leer, la fila **se oculta**: es mejor no mostrar una oferta que mostrar una vencida.
- "Hoy" es la fecha en la zona horaria del Sheet, que `setup()` fija en `America/New_York`.

### Config

Dos columnas: `clave` y `valor`.

| clave | ejemplo | para qué |
|---|---|---|
| titulo | New Employee Training Packet | Título del material si la sección no trae uno propio |
| codigo_semana | K7Q2-M9XB | Código para entrar. JLez lo cambia cada semana. Mínimo 8 caracteres aleatorios, no una palabra |
| nota_minima | 80 | Porcentaje para aprobar, de 1 a 100. Vale `80`, `80%`, `0.8` o `0,8` (lo que guarda Sheets con formato de porcentaje). `1%` es 1, no 100. Cualquier otro valor deja el examen no disponible |
| mostrar_respuestas | SI | Si el vendedor ve las correctas al final |
| moneda | USD | Código ISO para formatear precios |
| max_intentos | 3 | Opcional. Cuántas veces puede presentar cada persona con el código de la semana. Vacío: sin límite. Solo cuenta un número entero de 1 a 99 |
| mezclar_opciones | YES | Opcional. NO deja las opciones en el orden de Preguntas. Vacío o YES: se barajan |

### Contenido

| columna | ejemplo |
|---|---|
| orden | 1 |
| seccion | How to sell |
| titulo | First contact |
| tipo | pasos |
| texto | Greet the customer and ask what plan they have today. |
| desde, hasta | |
| icono | clock |

`icono` es opcional. La primera fila de una sección con un nombre de la lista le pone ese ícono junto al título y una lámina ilustrada (ver `DESIGN.md`). Nueve nombres dibujan a partir de los bloques de su sección: clock (reloj con el turno de hoy, desde `semana`), smile (cara que se enciende con `tarjetas`), repeat (ciclo, desde `ciclo` y la primera `nota`), eye (lo que dicen y lo que hacen, desde `positivo` y `negativo`), trophy (escalera, desde `pasos`), door-open (100 puertas, desde `embudo`), zap (tablero 2×2, desde `acronimo` y `clasificar`), trending-up (curva, desde `impulso`) y calculator (semana de trabajo, desde `cifras`). Los demás muestran el ícono grande y la primera `nota` o `guion`. Lista: hand, clock, smile, smartphone, message-circle, wind, repeat, eye, trophy, door-open, zap, trending-up, target, calculator, users, party-popper. Un nombre fuera de la lista se ignora. `setup()` agrega la columna al final si falta.

Cada fila es un bloque. Las filas con la misma `seccion` se muestran en orden en la misma pantalla. Un `titulo` opcional aparece como h2 encima del bloque. Al ejecutar `setup()` sobre una pestaña existente se inserta `tipo` después de `titulo` si falta. Un tipo vacío o desconocido se publica como `texto`.

En la celda `texto`, separa los campos de una línea con un espacio, una barra vertical y otro espacio. En los ejemplos, ↵ representa un salto de línea dentro de la celda.

| Tipo | Sintaxis | Ejemplo de celda |
|---|---|---|
| texto | Texto libre con saltos de línea. Cada línea que empieza por `- ` es una viñeta. | Prepare together. ↵ - Pick a partner ↵ - Choose roles |
| pasos | Un título por línea con detalle opcional | Listen \| Ask one question ↵ Pause |
| acronimo | Letra, palabra y explicación por línea | A \| Ask \| Ask permission ↵ S \| Study \| Listen for a priority |
| dialogo | Un turno por línea con el formato `Nombre: texto`. Una línea sin hablante es una acotación. | Rep: Is now a good time? ↵ Wait for a reply. ↵ Customer: Yes. |
| guion | Frase para decir textual | Would a short trial help? |
| positivo | Una práctica recomendada por línea | Ask permission ↵ Listen first |
| negativo | Una práctica a evitar por línea | Interrupt ↵ Assume agreement |
| cifras | Valor y etiqueta por línea | 6 \| Greetings ↵ 3 \| Conversations |
| ciclo | Un paso por línea en orden de repetición | Role-play ↵ Share feedback ↵ Swap roles |
| nota | Un recordatorio | Confirm a time together. |
| tabla | Una fila por línea con los encabezados en la primera | Signal \| Next step ↵ Ready \| Agree on a trial |
| calculadora | Un gasto mensual por línea. Una línea `~ factor \| rótulo` agrega una cifra: activaciones × factor. Si hay líneas `# rango \| pago` (por ejemplo `# 1-3 \| 100` y `# 6+ \| 140`), el pago por línea depende de cuántos clientes se cierran en la semana: la calculadora muestra esa tabla en lugar del campo de pago y calcula los clientes semanales necesarios (una línea por cliente, todas las líneas cobran la tarifa de su escalón) y cuántos faltan para el siguiente escalón. Una línea `= texto` es la condición del pago y se muestra bajo la tabla. El vendedor escribe montos y ve el total mensual, lo que necesita a la semana (mensual × 12 ÷ 52) y las activaciones semanales según lo que gana por activación. Los números no se guardan ni se envían | Rent ↵ Food ↵ Car note |
| tarjetas | Frente, título y detalle por línea. Cada tarjeta se voltea al tocarla | S \| Smile \| It's contagious. |
| clasificar | Primera línea: las categorías. Después, `frase \| categoría`. Una frase a la vez, con respuesta inmediata y total al final | Buying sign \| Not interested ↵ Comes outside the door \| Buying sign |
| ordenar | Los pasos en el orden correcto (`título \| detalle`). Se muestran mezclados y el vendedor los toca en orden | 3 yes's ↵ Build impulse ↵ Ask for the business |
| escenario | Primera línea: la situación (puede ser `Nombre: texto`). Después, opciones `+ correcta \| por qué` o `- incorrecta \| por qué` | Prospect: I can't talk now. ↵ + Offer to come back \| They're busy. ↵ - Pitch anyway \| Burns the bridge. |
| revelar | Una línea por paso; se muestran de a una para ensayar en voz alta. `Nombre: texto` se ve como diálogo | Rep: Hey, how's it going? ↵ Rep: How many lines? |
| buscador | Como `tabla`. La primera columna se elige con botones y muestra sus filas; la última columna se destaca | Customer has \| New phone \| Price ↵ Sundrift K2 \| Sundrift K5 \| $4.50 |
| embudo | `valor \| etapa` por línea. Un control mueve la primera etapa y las demás siguen la misma proporción | 100 \| Doors knocked ↵ 2 \| Sales |
| impulso | Una pregunta de "sí" por línea; `= texto` es el mensaje final | Do you have your ID on you? ↵ = Now ask for the business. |
| semana | `Día \| entrada \| salida \| nota`, un día por línea (nombres en inglés). Marca hoy y la hora de llegada (15 minutos antes) | Monday \| 10:00 AM \| 8:00 PM ↵ Sunday \| Off |

Los bloques de práctica no califican ni guardan nada en el servidor: las respuestas correctas de práctica viajan en el GET, así que nunca se reutilizan preguntas del examen. El progreso del material (secciones vistas y la última abierta) se guarda solo en el navegador del vendedor y se borra con "Not you?". Al entrar, el material abre en la última sección vista; "Back to the material" sigue abriendo la primera.

### Planes

Qué incluye cada plan.

| columna | ejemplo |
|---|---|
| orden | 1 |
| producto | Line A |
| plan | Basic |
| incluye | 5G data, no hotspot |
| notas | |
| desde, hasta | |

### Precios

Precio mensual por número de líneas.

| columna | ejemplo | nota |
|---|---|---|
| orden | 1 | |
| producto | Line A | |
| plan | Basic | |
| lineas | 2 | Número entero |
| precio | 110 | Solo el número, en la moneda de Config |
| notas | With port-in | |
| desde, hasta | | |

### PromosEquipos

Una fila por equipo, plan y condición de trade-in.

| columna | ejemplo | nota |
|---|---|---|
| orden | 1 | |
| categoria | Phones A | Agrupa los equipos |
| equipo | Orbit One | |
| plan | Max | Debe coincidir con un `plan` de Planes |
| trade_in | None | `None`, `Tier 1` o `Tier 2` |
| descuento | 930 | Solo el número |
| mensual | 0 | Pago mensual, solo el número |
| condicion | With port-in | Opcional |
| notas | | Opcional |
| desde, hasta | | |

### Descuentos

Se muestran tal cual, como texto, para no forzar un formato.

| columna | ejemplo |
|---|---|
| orden | 1 |
| nombre | Group discount |
| aplica_a | Line A |
| lineas | 3 |
| descuento | $10 off per month |
| notas | New accounts only |
| desde, hasta | |

### Preguntas

| columna | ejemplo | nota |
|---|---|---|
| id | P01 | Único. Nunca reutilizar un id para otra pregunta |
| activa | YES | NO = no sale en el examen. También vale SI |
| tema | Phone deals | Para el resumen de errores |
| pregunta | Which plan gives the lowest monthly payment on Orbit One? | |
| a | Basic | Obligatoria |
| b | Plus | Obligatoria |
| c | Max | Opcional |
| d | | Opcional |
| correcta | C | Letra de la opción correcta |
| explicacion | Max has the biggest discount on Orbit One. | Solo se muestra si `mostrar_respuestas = SI` |
| desde, hasta | | |
| seccion | Phone deals | Opcional. Nombre exacto de la sección del material que repasa la pregunta (una `seccion` de Contenido, o "Plans and prices", "Phone deals" o "Discounts"). Si no coincide con ninguna sección vigente, el resultado no muestra el enlace |

#### Examen no disponible

El GET y el POST revisan lo mismo antes de usar el examen: que `nota_minima` sea válida, que haya al menos una pregunta activa, que ninguna fila activa y vigente le falte `id`, `pregunta`, `a` o `b` (si no, el examen tendría menos preguntas y la nota cambiaría) y que la `correcta` de cada pregunta activa sea una letra con texto. Si algo falla, el GET publica `examen_disponible: false` y `preguntas: []` (el material sigue disponible y el vendedor ve "The exam isn't available yet. Ask your team lead."), y el POST responde `examen_no_disponible` sin escribir. Para saber qué arreglar, en el editor de Apps Script se ejecuta la función `revisarExamen`: el registro dice qué fila o celda falla.

### Resultados (la escribe el script)

Columnas: `fecha`, `codigo`, `nombre`, `intento`, `nota`, `correctas`, `total`, `aprobado`, `duracion_seg`, `falladas` (ids separados por coma), `id_intento`, `huella`, `recibo`, `persona`, `version`.

`persona` es el nombre normalizado (minúsculas, sin tildes, un solo espacio). La hoja de los team leads agrupa por esa columna, así que "José Pérez" y "jose  perez" son la misma persona. `version` es la versión del examen con la que se calificó. `prepararHoja` rellena `persona` en las filas viejas que no la tengan.

`intento` es cuántas veces esa persona ha enviado el examen con ese código, contando este. El nombre se compara sin mayúsculas, sin tildes y sin espacios de más.

`id_intento` es el identificador que manda el navegador para ese examen. `huella` es un SHA-256 de código, nombre normalizado y respuestas. `recibo` es el JSON de la respuesta que recibió el vendedor. Las tres columnas quedan vacías en envíos sin `id_intento` y en las filas anteriores a este cambio. Un intento existe cuando su fila de Resultados está escrita.

### Detalle (la escribe el script)

Una fila por pregunta respondida. El script escribe por encabezado, así que el orden no es obligatorio; el de una hoja nueva es este:

| col | nombre |
|---|---|
| A | fecha |
| B | codigo |
| C | nombre |
| D | intento |
| E | id_pregunta |
| F | tema |
| G | respuesta (letra) |
| H | correcta (letra) |
| I | acierto (1 o 0) |
| J | id_intento |
| K | persona |
| L | pregunta_texto |
| M | respuesta_texto |
| N | correcta_texto |
| O | seccion |
| P | version |

Los textos se guardan tal como estaban al calificar. Así, si alguien edita o borra una pregunta después, Rep review y Question report siguen mostrando lo que vio el vendedor. En las filas viejas, sin textos, la hoja los busca en Preguntas.

### Resumen (fórmulas)

Tasa de acierto por pregunta y por tema, con las peores arriba. La columna de acierto va con formato de porcentaje.

Las fórmulas se arman con las letras donde estén hoy `id_pregunta`, `tema` y `acierto` en Detalle. En cada envío, si alguien reordenó esas columnas, el script reescribe las dos fórmulas (A1 y F1) con las letras nuevas. Con el orden de una hoja nueva quedan así:

Por pregunta:

```
=QUERY(Detalle!A:I, "select E, F, count(I), avg(I) where E <> '' group by E, F order by avg(I) label count(I) 'Respuestas', avg(I) 'Acierto'", 1)
```

Por tema:

```
=QUERY(Detalle!A:I, "select F, count(I), avg(I) where F <> '' group by F order by avg(I) label count(I) 'Respuestas', avg(I) 'Acierto'", 1)
```

`setFormula` en Apps Script usa siempre comas como separador, sin importar la configuración regional del Sheet.

## API

Una sola URL de aplicación web de Apps Script. Apps Script siempre responde 200, así que el éxito o el error van en el campo `ok` del JSON.

### GET `?codigo=K7Q2-M9XB`

Respuesta OK:

```json
{
  "ok": true,
  "titulo": "New Employee Training Packet",
  "nota_minima": 80,
  "max_intentos": 3,
  "mezclar_opciones": false,
  "version": "Vb3kQ1x9yR2mT0aZcWd4fA",
  "moneda": "USD",
  "contenido": [{ "seccion": "How to sell", "titulo": "First contact", "tipo": "texto", "texto": "...", "icono": "" }],
  "planes": [{ "producto": "Line A", "plan": "Basic", "incluye": "5G data, no hotspot", "notas": "" }],
  "precios": [{ "producto": "Line A", "plan": "Basic", "lineas": 1, "precio": 65, "notas": "" }],
  "promos": [
    {
      "categoria": "Phones A", "equipo": "Orbit One", "plan": "Max", "trade_in": "None",
      "descuento": 930, "mensual": 0, "condicion": "", "notas": ""
    }
  ],
  "descuentos": [
    { "nombre": "Group discount", "aplica_a": "Line A", "lineas": "3", "descuento": "$10 off per month", "notas": "" }
  ],
  "preguntas": [
    { "id": "P01", "tema": "Phone deals", "pregunta": "...", "opciones": { "A": "...", "B": "...", "C": "...", "D": "..." } }
  ]
}
```

Error: `{ "ok": false, "error": "codigo_invalido" }`

Reglas:

- Cada minuto se admiten hasta 120 peticiones GET en total. Desde el código inválido número 21 del minuto, los GET con código inválido responden `demasiados_intentos`. Los códigos válidos siguen sujetos al límite global.
- El código se compara sin espacios a los lados y sin importar mayúsculas.
- Ignora filas vacías, preguntas con `activa = NO` y filas fuera de su vigencia (ver arriba). Las fechas no se envían.
- Ordena por `orden`.
- SI/NO sin importar mayúsculas. Quita espacios sobrantes de todo.
- `lineas`, `precio`, `descuento` (en promos) y `mensual` salen como números. Si no se pueden convertir, la fila se omite.
- Nunca incluye `correcta` ni `explicacion`.
- Las opciones vacías (c, d) no se envían.

### POST

Se envía con `Content-Type: text/plain` para evitar el preflight de CORS, que Apps Script no responde:

```js
fetch(API_URL, {
  method: "POST",
  headers: { "Content-Type": "text/plain;charset=utf-8" },
  body: JSON.stringify({ nombre, codigo, respuestas, duracion_seg, id_intento })
});
```

En el script se lee con `JSON.parse(e.postData.contents)`.

Cuerpo:

```json
{ "nombre": "Ana Gómez", "codigo": "K7Q2-M9XB", "respuestas": { "P01": "B", "P02": "A" }, "duracion_seg": 412, "id_intento": "3f2b8c1e-5d4a-4b7e-9c2f-1a6d8e0b7c41" }
```

Respuesta OK:

```json
{
  "ok": true,
  "nota": 87,
  "correctas": 13,
  "total": 15,
  "aprobado": true,
  "intento": 1,
  "falladas": [
    { "id": "P07", "pregunta": "...", "tu_respuesta": "...", "correcta": "...", "explicacion": "...", "seccion": "Phone deals" }
  ]
}
```

`tu_respuesta` y `correcta` van como texto de la opción, no como letra. `correcta` y `explicacion` son `null` si `mostrar_respuestas = NO`. `seccion` se envía siempre (vacía si la pregunta no la indica): nombra dónde repasar, no revela la respuesta.

Errores: `codigo_invalido`, `nombre_invalido`, `respuestas_invalidas`, `examen_cambiado`, `examen_no_disponible`, `demasiados_intentos`, `sin_intentos`, `conflicto_intento`, `error_interno`.

#### Límite de intentos

Si `max_intentos` está puesto, el recibo incluye `max_intentos` y el GET lo publica. Cuando la persona ya tiene ese número de intentos con el código de la semana, el POST responde `{ "ok": false, "error": "sin_intentos", "max_intentos": 3 }` sin escribir. La recuperación por `id_intento` va antes: un examen ya guardado siempre devuelve su recibo.

#### Caché del material

El GET guarda el JSON publicado en la caché del script (`CacheService`, 5 minutos, en trozos de 25 000 caracteres porque cada valor admite 100 KB). La clave lleva la fecha del Sheet y una generación guardada en las propiedades del script. Editar Contenido, Planes, Precios, PromosEquipos, Descuentos, Preguntas o Config cambia la generación (`onEdit`), igual que insertar o borrar filas (disparador `onChange` que instala `prepararHoja`), así que el siguiente GET lee el Sheet. Un cambio que no pase por esos disparadores (otro programa, la API) aparece a más tardar en 5 minutos. Un POST que responde `examen_cambiado` o `examen_no_disponible` también la invalida. El código semanal y los límites por minuto se revisan siempre antes de la caché.

#### Registro de errores

Cuando el GET o el POST terminan en `error_interno`, se agrega una fila a la pestaña **Errores**: `fecha`, `donde` (`get` o `post`) y `error` (tipo y mensaje, máximo 200 caracteres). Nunca se guarda el envío: ni nombre, ni código, ni respuestas. Como máximo 20 por minuto. El error espera en la caché y se escribe bajo el bloqueo; si el fallo fue justamente no conseguir el bloqueo, se escribe con el siguiente POST que sí lo consiga. Errores queda protegida como Resultados.

#### Versión del examen

Si el examen está disponible, el GET incluye `version`: 22 caracteres (HMAC-SHA256 en base64 web-safe) calculados sobre la nota mínima y, de cada pregunta activa y vigente, `id`, `pregunta`, `a`–`d` y `correcta`. La clave es un secreto que el script crea la primera vez y guarda en las propiedades del script (`secreto_version`), así que la versión no deja adivinar la respuesta correcta.

El navegador manda esa `version` con el examen. Si no coincide con la de ese momento (alguien cambió una pregunta, una respuesta o la nota mínima mientras el vendedor presentaba), el POST responde `examen_cambiado` sin escribir. Un envío sin `version` se califica como antes, para no romper páginas abiertas con una versión anterior. La recuperación por `id_intento` va antes de esta comprobación: un examen ya guardado devuelve su recibo aunque el banco haya cambiado.

#### Un examen se guarda una sola vez

El navegador crea un `id_intento` (UUID) al pulsar "Start exam" y lo repite en cada "Try again" de ese examen. Un examen nuevo usa otro.

Dentro del bloqueo, antes de comprobar el código y el cupo por persona, el servidor busca `id_intento` en Resultados:

- **Existe y la huella coincide:** devuelve el `recibo` guardado. No escribe nada ni gasta el cupo de la persona. Funciona aunque el código de la semana haya cambiado.
- **Existe y la huella no coincide** (otras respuestas, otro nombre u otro código): `{ "ok": false, "error": "conflicto_intento" }`, sin datos del intento guardado.
- **No existe:** califica y escribe. Primero borra las filas de Detalle que tengan ese `id_intento` (restos de una escritura que no llegó a confirmarse), luego escribe Detalle y por último la fila de Resultados.
- **El envío no trae `id_intento`:** se comporta como antes (cada envío válido es un intento nuevo). Así siguen funcionando las páginas abiertas con una versión anterior.

Un `id_intento` que no sea un UUID devuelve `respuestas_invalidas`.

**Migración.** `setup()` y cada POST añaden al final de Resultados y Detalle las columnas que falten. No mueven ni borran columnas existentes, y las fórmulas de Resumen siguen leyendo `Detalle!A:I`. Si la migración falla a medias, la siguiente ejecución añade solo lo que falte. Volver a la versión anterior del script no requiere deshacerla: esa versión escribe celdas vacías en las columnas que no conoce.

Reglas:

- Se admiten hasta 60 POST por minuto en total y hasta 5 envíos por código y nombre normalizado en cualquier período de 10 minutos. Al superar un límite de frecuencia se devuelve `demasiados_intentos` sin guardar el envío.
- El cuerpo admite hasta 20 KB (20 480 bytes UTF-8). Se ignoran los campos desconocidos del envío. `respuestas` debe ser un objeto JSON con un máximo de cinco claves más que preguntas activas y vigentes. Todos sus valores deben ser exactamente `A`, `B`, `C` o `D`, incluso para ids desconocidos. Incumplir estas condiciones devuelve `respuestas_invalidas`.
- Se califican las preguntas activas y vigentes en el momento del envío. `total` es cuántas hay.
- Si falta la respuesta de una pregunta activa, o una letra no corresponde a una opción existente, responde `respuestas_invalidas`. Los ids que no existen o están inactivos se ignoran.
- `nota = Math.round(correctas / total * 100)` y `aprobado = nota >= nota_minima`. El recibo incluye `nota_minima`, la que se usó para calificar; el resultado muestra esa.
- Escribe 1 fila en Resultados y 1 fila por pregunta en Detalle, todo dentro de `LockService.getScriptLock()` con `waitLock(10000)`. Si no consigue el lock, responde `error_interno`.
- Sanitiza `nombre` antes de escribirlo (ver AGENTS.md).

### Hoja para los team leads (`apps-script/Hoja.gs`)

Los team leads ven todos los resultados y editan contenido y preguntas. Todo lo que leen va en inglés; los nombres de pestañas y columnas que usa el código no cambian. `prepararHoja()` se puede repetir y arma:

- **Home:** código de la semana, link para los vendedores (Config `link` + `?codigo=`), estado real del examen, cuántos presentaron, aprobaron y lo presentaron sin aprobar todavía ("Took it, not passed yet") esta semana, y las 3 preguntas con menos acierto de la semana, con su texto. El estado del examen usa la misma revisión que el servidor: "Ready: 12 questions · 80% to pass" o "Not ready: 2 problems. Use Training > Check the exam.", con la hora de la revisión debajo. Se actualiza al editar Preguntas o Config, al usar el menú y una vez al día.
- **People:** una fila por vendedor (agrupado por `persona`) y semana: intentos, mejor nota, si aprobó (`aprobado` del servidor) y último intento. Selector `This week` / `All weeks` en B2.
- **Rep review:** se elige un vendedor y la semana. La lista sale de Resultados (todas las personas que han presentado), no de People, para que no cambie al mover el selector de People. Muestra intentos, mejor nota, última nota y si aprobó; debajo, en una sola tabla de 4 columnas: qué falló en su último intento (pregunta, lo que respondió, la correcta y la sección para repasar, con los textos guardados en Detalle) y su acierto por tema en todos sus intentos.
- **Question report:** para la retroalimentación del grupo. Una sola tabla de 5 columnas, de arriba abajo: primero el acierto por tema y debajo cada pregunta (texto, respuestas, acierto, la respuesta equivocada más elegida con cuántos la eligieron, y tema), de menor a mayor acierto. Rojo por debajo de 60 %. Las tablas apiladas salen de una sola fórmula para que las columnas no se crucen; los títulos y encabezados se colorean con formato condicional. Reemplaza a Resumen, que queda oculta pero al día.
- **Block guide:** cómo escribir cada `tipo` de Contenido, con un ejemplo copiable.
- **Menú Training:** copiar el link para vendedores, nuevo código semanal (8 caracteres sin O/0 ni I/1, bajo el bloqueo del script), revisar el examen (`revisarExamen`, mensajes en inglés con la fila) y abrir la guía.
- Listas desplegables (`tipo`, `icono`, `activa` y `mostrar_respuestas` YES/NO, `correcta` A–D, `seccion` de Preguntas desde Contenido, fechas), notas en cada encabezado, columnas técnicas ocultas (`id_intento`, `huella`, `recibo`, `version`) y protecciones. Resultados, Detalle y Resumen quedan protegidas de verdad: solo las edita el dueño del script (que es quien escribe los resultados). Las pestañas de lectura, los encabezados y las claves de Config quedan con advertencia.
- `prepararHoja` no cambia la región ni la zona horaria de una hoja que ya está en uso (solo pasa la región a en_US si estaba en otra). `setup()` sí las fija la primera vez.

`activa` y `mostrar_respuestas` aceptan `YES` o `SI`; `prepararHoja` pasa los `SI` a `YES`. Las fórmulas toman las columnas por su nombre al armarse: si alguien mueve columnas, basta con repetir `prepararHoja`.

### Desplegar

1. En el Sheet: Extensiones > Apps Script. Pega `Code.gs` y `Hoja.gs`, corre `setup()` una vez y acepta los permisos. Después corre `prepararHoja()`: instala la revisión diaria y el disparador `onChange`, y Google pide permiso para ellos.
2. Configuración del proyecto > Zona horaria: `America/New_York` (o la que se acuerde).
3. Implementar > Nueva implementación > Aplicación web. Ejecutar como: yo. Quién tiene acceso: cualquier usuario.
4. Copia la URL que termina en `/exec` y pégala en `js/config.js`.
5. **Cada vez que cambies `Code.gs`:** Implementar > Administrar implementaciones > editar (lápiz) > Versión: nueva versión. Así la URL no cambia. Si creas una implementación nueva, la URL cambia y hay que actualizar `js/config.js`.

## Textos de la interfaz

Todo en inglés. Estos son los textos exactos.

| caso | texto en pantalla |
|---|---|
| Título de la pestaña, portada y marca del encabezado | New Employee Training Packet |
| Botones | Enter, Next section, Previous section, Start exam, Next question, Previous question, Submit exam, Back to the material, Try again, Back to your results, Back to the start, Reload the training |
| Resultado con falladas | See 1 missed question / See N missed questions (solo en móvil); Review “nombre de la sección” |
| Botón para volver a la entrada | Not you? |
| Etiquetas de la entrada | Your first and last name, This week's code |
| Código vacío en la entrada | Enter this week's code. |
| Examen (AT&T) | 4 of 12, Your exam, Answered, Current, 4 of 12 answered, You need 80% to pass., Question 3, answered (lector de pantalla) |
| Navegación (AT&T) | Your training, 2 of 11 sections visited, 2 of 11 visited (panel del índice) |
| Semana (AT&T) | Today · Tuesday, Day off, Arrive by 9:45 AM, Your week (lector de pantalla), Tuesday, today: 10:00 AM – 8:00 PM (lector de pantalla) |
| Entrada con demasiados intentos | Too many attempts. Wait a few minutes and try again. |
| Examen no disponible al enviar | The exam isn't ready right now. Ask your team lead, then reload the training. |
| Resultado (lector de pantalla) | Question 7: (antes de cada pregunta fallada) |
| Práctica | Best answer |
| Calculadora | Use a number like 1,200 or 80.50. |
| Sección con un bloque mal escrito | Part of this section couldn't be shown. Let your team lead know. |
| Ofertas sin condición reconocida | No phone deals to show right now. Let your team lead know. |
| Columna guía (AT&T, escritorio) | Section guide (lector de pantalla), In this section, Up next, Go to next section; en la última sección: Exam, Start exam |
| Antes del examen (última sección) | Ready for the exam? / 12 questions, 80% to pass / You can go back and change your answers before you submit. Con `max_intentos`, el recuadro suma "3 attempts". En AT&T se agrega: If the page reloads, you'll pick up where you left off. (si el navegador no deja guardar: Keep this page open until you see your result. Reloading starts the exam over.) Sin preguntas activas: The exam isn't available yet. Ask your team lead. |
| Guardando el examen | Saving your exam… y, a los 4 s, Still saving. Keep this page open. |
| Sección con una fila que no se puede mostrar | Part of this section couldn't be shown. Let your team lead know. |
| `codigo_invalido` | That code isn't valid. Ask your team lead for this week's code. |
| `codigo_invalido` o `nombre_invalido` al enviar el examen | That code isn't valid anymore. Go back to the start and enter this week's code. (+ botón "Back to the start") |
| `respuestas_invalidas` o `examen_cambiado` al enviar el examen | The exam changed while you were taking it. Reload the training to get the latest version. (+ botón "Reload the training", que vuelve a pedir el material y abre la última sección) |
| `demasiados_intentos` | Too many attempts. Wait a few minutes and try again. |
| `sin_intentos` al enviar, o en la antesala tras agotar los intentos | You've used all your attempts for this week. Talk to your team lead. (+ botón "Back to the material"; en la antesala, "Start exam" deshabilitado) |
| Resultado sin aprobar (AT&T) | Retake exam; con `max_intentos`: 1 attempt left this week. / 2 attempts left this week. |
| Examen retomado tras recargar | We kept your answers. Pick up where you left off. |
| `conflicto_intento` | This exam was already submitted with different answers. Go back to the material to start a new exam. (+ botón "Back to the material") |
| `nombre_invalido` | Enter your first and last name (2 to 40 characters). |
| Sin conexión o más de 15 s sin respuesta | Couldn't connect. Check your internet and try again. (+ botón "Try again"). Al enviar el examen se agrega: Your answers are still here. |
| `error_interno` al cargar el material | Couldn't load the training. Try again in a moment. (+ botón "Try again") |
| `error_interno` al enviar el examen | Couldn't save your exam. Try again in a moment. (+ botón "Try again") |
| Progreso | Section 2 of 5, Question 4 of 15 |
| Resultado | Your score is 87%. You passed. / You didn't pass this time. / Your results / 13 Correct, 2 Incorrect (el lector de pantalla oye «13 of 15 correct.») |
| Falladas | Review these questions. You answered / Correct answer / Why |
| Calculadora con escalones | Your payout, Customers per week, Per line, 1 to 4 / 9 or more, Resets every week. Counts one line per customer., Customers needed weekly, at $150 per line, Customers needed weekly. Add your expenses., Customers needed weekly. Your expenses are above the top level., 2 more customers and every line pays $165. |
| Calculadora | Your monthly expenses, What you earn per activation, Monthly total, Need to make weekly, Activations needed weekly, Activations needed weekly. Add what you earn per activation., Your numbers stay on this device. Nothing is saved or sent. |
| Portada AT&T | Everything you need to get started, from your schedule to closing the sale. Then take a short quiz. / Internal training for authorized sales representatives. Not an official AT&T website. |

Si falla el envío del examen, las respuestas se quedan en memoria y "Try again" reenvía sin repetir el examen. Los errores que no se arreglan reenviando lo mismo (código cambiado, examen cambiado) ofrecen su propia salida en lugar de "Try again".

"Review “sección”" abre esa sección con el botón "Back to your results" bajo el título, en esa y en las demás secciones que se abran desde ahí. Al volver, el resultado no se anima de nuevo y la pregunta de la que se salió queda a la vista y con el foco.

Un enlace con `?codigo=` rellena el campo del código y luego el parámetro se quita de la barra de direcciones (`history.replaceState`). El código queda solo en memoria y "Not you?" lo vuelve a poner.

Preguntas: si dos filas activas comparten `id`, solo cuenta la primera, tanto en el material publicado como al calificar. "Submit exam" se desactiva mientras se envía, para evitar el doble envío.

Los precios se formatean con `Intl.NumberFormat("en-US", { style: "currency", currency: moneda, minimumFractionDigits: decimales, maximumFractionDigits: decimales })`. Se usa `decimales = Number.isInteger(valor) ? 0 : 2` para mostrar importes como `$0`, `$2.50` y `$930`.

## Criterios de aceptación de v1

- Funciona en Chrome Android y Safari iOS recientes, desde 360 px de ancho.
- Lighthouse en móvil: accesibilidad 90 o más.
- JLez cambia un precio en el Sheet, recarga la página y ve el precio nuevo.
- JLez pone `hasta` con la fecha de ayer en una oferta y esa oferta desaparece de la página.
- JLez cambia `codigo_semana` y el código viejo deja de funcionar.
- Un examen enviado aparece en Resultados y Detalle, y el Resumen se actualiza solo.

## Decisiones pendientes con JLez

- Cuál es la versión vigente de una de las tablas de trade-in (llegaron dos con números distintos).
- Quién es la fuente única de lo vigente cada mes y quién actualiza el Sheet.
- Nota mínima y número de preguntas.
- Si los vendedores ven las respuestas correctas (`mostrar_respuestas`).
- Si pueden repetir el examen y cuántas veces. Hoy sí, sin límite (`max_intentos` vacío), y cada intento queda registrado. Basta con poner el número en Config.
- Zona horaria para las fechas de vigencia.
- Logo de AT&T: falta el archivo y la confirmación por escrito de que se puede publicar. Los colores y el nombre los pidió el cliente el 14 de diciembre de 2026.

## Marcas

El mismo código sirve dos sitios. `index.html`, en la raíz del sitio (`https://sales-training.github.io/`), es la de AT&T: pone `data-marca="att"` en `<html>` y cambia los dos colores de marca (`--rojo` pasa a azul #0057B8 y `--neon` a azul claro #009FDB). `verizon/index.html` es la versión de siempre, en `/verizon/`. `att/index.html` solo redirige a la raíz conservando `?codigo=`, para los links viejos. Cada marca tiene su propio Sheet y su propio despliegue de Apps Script; `js/config.js` elige la URL según `data-marca`. Si `data-marca` no está en la lista, no usa la URL de otra marca: la página muestra el error de carga. El contenido real no se guarda en este repositorio: vive en el Sheet de cada marca. El logo de AT&T (`img/logo-att.svg`, el archivo que entregó el cliente) va en la cabecera y arriba del formulario de entrada; si falta el archivo, la página se ve igual sin él. Si JLez consigue el archivo oficial del kit de marca, se reemplaza ese mismo archivo.
