// Límites del cuerpo JSON y de las peticiones compartidos por todas las ejecuciones.
const MAX_BYTES_ENVIO = 20 * 1024;
const MAX_CLAVES_EXTRA = 5;
const MAX_ENVIOS_PERSONA = 5;
const SEGUNDOS_POR_PERSONA = 600;
const MAX_POST_MINUTO = 60;
const MAX_GET_MINUTO = 120;
const MAX_CODIGOS_INVALIDOS_MINUTO = 20;
// El material publicado se guarda en la caché del script: abrir la página no relee todo el Sheet.
// Editar el Sheet lo invalida al instante (onEdit y onChange en Hoja.gs); un cambio que no pase
// por esos disparadores aparece a más tardar en SEGUNDOS_CACHE_MATERIAL.
const SEGUNDOS_CACHE_MATERIAL = 300;
// CacheService acepta hasta 100 KB por valor: el JSON se parte en trozos con margen para UTF-8.
const CARACTERES_POR_TROZO = 25000;
// Errores del servidor que se anotan en la pestaña Errores, como máximo por minuto.
const MAX_ERRORES_MINUTO = 20;
const MAX_ERRORES_PENDIENTES = 50;
// Identificador que crea el navegador por examen; se repite en cada "Try again".
const PATRON_ID_INTENTO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// ---------- Nombres del Sheet en inglés ----------
// El código usa nombres internos (en español); el Sheet que ven y editan las personas usa estos
// nombres en inglés. Leer acepta los dos, así una hoja vieja sigue funcionando hasta que
// prepararHoja (o setup) la pase al inglés sin tocar los datos.
const PESTANAS = {
  Contenido: 'Content', Preguntas: 'Questions', Planes: 'Plans', Precios: 'Prices',
  PromosEquipos: 'PhoneDeals', Descuentos: 'Discounts', Config: 'Config', Resultados: 'Results',
  Detalle: 'Answers', Resumen: 'Summary', Errores: 'Errors',
};
// Encabezados de columna. Los que no están aquí se llaman igual en los dos idiomas.
const COLUMNAS_EN = {
  clave: 'key', valor: 'value', orden: 'order', seccion: 'section', titulo: 'title', tipo: 'type',
  texto: 'text', desde: 'from', hasta: 'until', icono: 'icon', producto: 'product', incluye: 'includes',
  notas: 'notes', lineas: 'lines', precio: 'price', categoria: 'category', equipo: 'device',
  descuento: 'discount', mensual: 'monthly', condicion: 'condition', nombre: 'name', aplica_a: 'applies_to',
  activa: 'active', tema: 'topic', pregunta: 'question', correcta: 'correct_option', explicacion: 'explanation',
  fecha: 'date', codigo: 'code', intento: 'attempt', nota: 'score', correctas: 'correct_count',
  aprobado: 'passed', duracion_seg: 'duration_sec', falladas: 'missed', id_intento: 'attempt_id',
  huella: 'fingerprint', recibo: 'receipt', persona: 'person', id_pregunta: 'question_id',
  respuesta: 'answer', acierto: 'is_correct', pregunta_texto: 'question_text',
  respuesta_texto: 'answer_text', correcta_texto: 'correct_text', donde: 'where',
};
// Claves de Config (columna key).
const CLAVES_CONFIG_EN = {
  titulo: 'title', codigo_semana: 'weekly_code', nota_minima: 'passing_score',
  mostrar_respuestas: 'show_answers', moneda: 'currency', max_intentos: 'max_attempts',
  mezclar_opciones: 'shuffle_options',
};
// Tipos de bloque de Content (columna type). El sitio sigue recibiendo el nombre interno.
const TIPOS_EN = {
  texto: 'text', pasos: 'steps', acronimo: 'acronym', dialogo: 'dialogue', guion: 'script',
  positivo: 'do', negativo: 'avoid', cifras: 'numbers', ciclo: 'cycle', nota: 'note', tabla: 'table',
  calculadora: 'calculator', tarjetas: 'cards', clasificar: 'categorize', ordenar: 'sequence',
  escenario: 'scenario', revelar: 'reveal', buscador: 'finder', embudo: 'funnel', impulso: 'yes_train',
  semana: 'week',
};
const invertir_ = mapa => Object.fromEntries(Object.entries(mapa).map(([es, en]) => [en, es]));
const PESTANA_INTERNA = invertir_(PESTANAS);
const COLUMNA_INTERNA = invertir_(COLUMNAS_EN);
const CLAVE_INTERNA = invertir_(CLAVES_CONFIG_EN);
const TIPO_INTERNO = invertir_(TIPOS_EN);

const columnaInterna_ = texto => COLUMNA_INTERNA[texto] || texto;
const claveInterna_ = texto => CLAVE_INTERNA[texto] || texto;
const tipoInterno_ = texto => TIPO_INTERNO[String(texto).trim().toLowerCase()] || texto;

// La pestaña por su nombre interno, se llame en inglés (lo normal) o todavía en español.
function hoja_(libro, interno) {
  return libro.getSheetByName(PESTANAS[interno] || interno) || libro.getSheetByName(interno);
}

// Una hoja sin pasar al inglés sigue recibiendo columnas en español, para no mezclar idiomas.
function enEspanol_(hoja) {
  const actuales = hoja.getLastColumn() ? hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0].map(limpiarTexto_) : [];
  return actuales.some(nombre => COLUMNAS_EN[nombre] && COLUMNAS_EN[nombre] !== nombre);
}

// Pasa una tabla inicial (nombres internos) a como se escribe en el Sheet.
function filasEnIngles_(interno, filas) {
  const [encabezado, ...resto] = filas;
  const enc = encabezado.map(nombre => COLUMNAS_EN[nombre] || nombre);
  const iTipo = encabezado.indexOf('tipo');
  return [enc, ...resto.map(fila => fila.map((valor, i) => {
    if (interno === 'Config' && i === 0) return CLAVES_CONFIG_EN[valor] || valor;
    if (i === iTipo) return TIPOS_EN[valor] || valor;
    return valor;
  }))];
}

// Pasa una hoja vieja al inglés: nombres de pestañas, encabezados, claves de Config y tipos de
// bloque. No toca datos ni fórmulas. Repetirla no cambia nada. El llamador tiene el bloqueo.
function pasarAIngles_(libro) {
  for (const [interno, ingles] of Object.entries(PESTANAS)) {
    const vieja = libro.getSheetByName(interno);
    if (vieja && interno !== ingles && !libro.getSheetByName(ingles)) vieja.setName(ingles);
  }
  for (const interno of Object.keys(PESTANAS)) {
    // Resumen tiene fórmulas en la fila 1: las rehace actualizarResumen_.
    const hoja = interno === 'Resumen' ? null : hoja_(libro, interno);
    if (!hoja || !hoja.getLastColumn()) continue;
    const rango = hoja.getRange(1, 1, 1, hoja.getLastColumn());
    const formulas = rango.getFormulas()[0];
    const actuales = rango.getValues()[0];
    const nuevos = actuales.map((valor, i) => formulas[i] ? formulas[i] : (COLUMNAS_EN[limpiarTexto_(valor)] || valor));
    if (nuevos.some((valor, i) => !formulas[i] && valor !== actuales[i])) {
      nuevos.forEach((valor, i) => {
        if (!formulas[i] && valor !== actuales[i]) hoja.getRange(1, i + 1).setValue(valor);
      });
    }
    const traducirColumna = (columna, mapa) => {
      const indice = encabezados_(hoja).indexOf(columna);
      if (indice < 0 || hoja.getLastRow() < 2) return;
      const celdas = hoja.getRange(2, indice + 1, hoja.getLastRow() - 1, 1);
      const formulasColumna = celdas.getFormulas();
      celdas.getValues().forEach(([valor], i) => {
        const nuevo = mapa[limpiarTexto_(valor)];
        if (nuevo && !formulasColumna[i][0]) hoja.getRange(i + 2, indice + 1).setValue(nuevo);
      });
    };
    if (interno === 'Config') traducirColumna('clave', CLAVES_CONFIG_EN);
    if (interno === 'Contenido') traducirColumna('tipo', TIPOS_EN);
  }
}

// Columnas añadidas después de la v1. Se agregan al final para no mover las existentes.
// Columnas que se agregan al final si faltan (hojas creadas con versiones anteriores).
// persona: el nombre normalizado con que el servidor cuenta intentos; los informes agrupan por él.
// version: la del banco de preguntas con que se calificó. Detalle guarda además los textos que vio
// el vendedor, para que editar el banco después no cambie la historia.
const COLUMNAS_INTENTO = {
  Resultados: ['id_intento', 'huella', 'recibo', 'persona', 'version'],
  Detalle: ['id_intento', 'persona', 'pregunta_texto', 'respuesta_texto', 'correcta_texto', 'seccion', 'version'],
};

// Todos los nombres, precios y condiciones de ejemplo son ficticios.
function tablasIniciales_() {
  const zona = Session.getScriptTimeZone();
  const hoy = Utilities.formatDate(new Date(), zona, 'yyyy-MM-dd');
  const ayer = fechaEjemplo_(hoy, -1);
  const manana = fechaEjemplo_(hoy, 1);
  const planes = [
    ['Aster Finch', '8 GB of data', 'Hotspot unavailable', [31, 57, 79, 99]],
    ['Aster Lark', '18 GB of data', 'Includes hotspot', [47, 86, 119, 149]],
    ['Aster Heron', '32 GB of data', 'Includes hotspot and roaming', [63, 115, 159, 199]],
  ];
  const equipos = ['Pebblearc N1', 'Mossbeam Q2', 'Cloudreed V3'];

  return {
    Config: [
      ['clave', 'valor'],
      ['titulo', 'Sales training'],
      ['codigo_semana', Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase()],
      ['nota_minima', 80],
      ['mostrar_respuestas', 'SI'],
      ['moneda', 'USD'],
      ['max_intentos', ''],
      ['mezclar_opciones', 'YES'],
    ],
    Errores: [['fecha', 'donde', 'error']],
    Contenido: [
      ['orden', 'seccion', 'titulo', 'tipo', 'texto', 'desde', 'hasta'],
      [1, 'Understand the customer', 'First contact', 'texto', 'Ask which service the customer uses today.', '', ''],
      [2, 'Understand the customer', 'Data needs', 'texto', 'Ask how much data the customer uses and whether they need a hotspot.', '', ''],
      [3, 'Understand the customer', 'Budget', 'texto', 'Confirm the monthly budget and the number of lines needed.', '', ''],
      [4, 'Explain the offer', 'Compare plans', 'texto', 'Use the price for the number of lines the customer needs.', '', ''],
      [5, 'Explain the offer', 'Check trade-in eligibility', 'texto', 'Tier 1 requires a working device with an intact screen.', '', ''],
      [6, 'Explain the offer', 'Review the terms', 'texto', 'Before closing, confirm:\n- The monthly price\n- The trade-in requirements\n- Which discounts apply', '', ''],
    ],
    Planes: [
      ['orden', 'producto', 'plan', 'incluye', 'notas', 'desde', 'hasta'],
      ...planes.map(([plan, incluye, notas], indice) => [
        indice + 1, 'Aster Mobile', plan, incluye, notas, '', '',
      ]),
    ],
    Precios: [
      ['orden', 'producto', 'plan', 'lineas', 'precio', 'notas', 'desde', 'hasta'],
      ...planes.flatMap(([plan, , , precios], indicePlan) => precios.map((precio, indicePrecio) => [
        indicePlan * precios.length + indicePrecio + 1, 'Aster Mobile', plan,
        indicePrecio + 1, precio, '', '', '',
      ])),
    ],
    PromosEquipos: [
      ['orden', 'categoria', 'equipo', 'plan', 'trade_in', 'descuento', 'mensual', 'condicion', 'notas', 'desde', 'hasta'],
      ...equipos.flatMap((equipo, indiceEquipo) => planes.flatMap(([plan], indicePlan) => {
        const orden = (indiceEquipo * planes.length + indicePlan) * 2 + 1;
        const descuento = 24 + indicePlan * 12;
        const mensual = 15 + indiceEquipo * 4 - indicePlan;
        return [
          [orden, 'Phones', equipo, plan, 'None', descuento, mensual, '', '', '', orden === 1 ? ayer : ''],
          [orden + 1, 'Phones', equipo, plan, 'Tier 1', descuento + 96, mensual - 8,
            'Working device with an intact screen', '', orden === 1 ? manana : '', ''],
        ];
      })),
    ],
    Descuentos: [
      ['orden', 'nombre', 'aplica_a', 'lineas', 'descuento', 'notas', 'desde', 'hasta'],
      [1, 'Three-line credit', 'Aster Mobile', 3, '$7 off per month', 'New accounts only', '', ''],
      [2, 'Paperless credit', 'Aster Mobile', '', '$3 off per month', 'Paperless billing required', '', ''],
      [3, 'Referral credit', 'Aster Mobile', '', '$17 one-time credit', 'Applied after the referred line activates', '', ''],
    ],
    Preguntas: [
      ['id', 'activa', 'tema', 'pregunta', 'a', 'b', 'c', 'd', 'correcta', 'explicacion', 'desde', 'hasta', 'seccion'],
      ['P01', 'SI', 'Customer needs', 'What should you confirm before recommending a plan?', 'The monthly budget', 'The color of the phone', '', '', 'A', 'The budget helps you find a suitable plan.', '', '', ''],
      ['P02', 'SI', 'Plans and prices', 'How much data comes with Aster Finch?', '18 GB', '8 GB', '32 GB', '', 'B', 'Aster Finch includes 8 GB of data.', '', '', 'Plans and prices'],
      ['P03', 'SI', 'Plans and prices', 'Which plan includes hotspot and roaming?', 'Aster Lark', 'Aster Finch', 'Aster Heron', '', 'C', 'Aster Heron includes both features.', '', '', 'Plans and prices'],
      ['P04', 'SI', 'Plans and prices', 'What is the monthly price of Aster Lark for two lines?', '$47', '$119', '$149', '$86', 'D', 'Two lines on Aster Lark cost $86 per month.', '', '', 'Plans and prices'],
      ['P05', 'SI', 'Phone deals', 'What qualifies a trade-in for Tier 1?', 'A working device with an intact screen', 'Any device with a cracked screen', '', '', 'A', 'Tier 1 requires a working device with an intact screen.', '', '', 'Phone deals'],
      ['P06', 'SI', 'Phone deals', 'What is the monthly payment for Mossbeam Q2 on Aster Lark with no trade-in?', '$10', '$18', '$19', '', 'B', 'Mossbeam Q2 costs $18 per month with Aster Lark and no trade-in.', '', '', 'Phone deals'],
      ['P07', 'SI', 'Discounts', 'What does the paperless credit require?', 'A trade-in', 'Three lines', 'Paperless billing', '', 'C', 'The paperless credit requires paperless billing.', '', '', 'Discounts'],
      ['P08', 'SI', 'Discounts', 'When is the referral credit applied?', 'Before the referred line activates', 'After the referred line activates', '', '', 'B', 'The referral credit applies after the referred line activates.', '', '', 'Discounts'],
    ],
    Resultados: [
      ['fecha', 'codigo', 'nombre', 'intento', 'nota', 'correctas', 'total', 'aprobado', 'duracion_seg', 'falladas',
        ...COLUMNAS_INTENTO.Resultados],
    ],
    Detalle: [
      ['fecha', 'codigo', 'nombre', 'intento', 'id_pregunta', 'tema', 'respuesta', 'correcta', 'acierto',
        ...COLUMNAS_INTENTO.Detalle],
    ],
  };
}

function fechaEjemplo_(hoy, dias) {
  // Desplaza la fecha del proyecto por días de calendario, incluso al cambiar el horario de verano.
  const fecha = new Date(hoy + 'T00:00:00Z');
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function setup() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(10000);
  try {
    instalar_(libro, { primeraVez: true });
  } finally {
    bloqueo.releaseLock();
  }
}

// Crea lo que falte sin tocar lo que ya existe. Con `primeraVez`, además fija la región y la zona
// horaria de la especificación; al reparar (prepararHoja) la zona horaria elegida se respeta y la
// región solo se cambia si no es en_US, porque las fórmulas usan comas. El llamador tiene el bloqueo.
function instalar_(libro, { primeraVez = false } = {}) {
  {
    if (primeraVez || libro.getSpreadsheetLocale() !== 'en_US') libro.setSpreadsheetLocale('en_US');
    if (primeraVez) libro.setSpreadsheetTimeZone('America/New_York');

    pasarAIngles_(libro);
    const tablas = tablasIniciales_();
    const nombres = [...Object.keys(tablas), 'Resumen'].flatMap(nombre => [nombre, PESTANAS[nombre]]);
    const hojasAdicionales = libro.getSheets().filter(hoja => !nombres.includes(hoja.getName()));
    const [hojaInicial] = hojasAdicionales;

    for (const [nombre, filas] of Object.entries(tablas)) {
      if (hoja_(libro, nombre)) continue;
      const enIngles = filasEnIngles_(nombre, filas);
      crearSiFalta_(libro, PESTANAS[nombre], hoja => {
        hoja.getRange(1, 1, enIngles.length, enIngles[0].length).setValues(enIngles);
      });
    }
    asegurarTipoContenido_(hoja_(libro, 'Contenido'));
    // `icono` es opcional: nombra el ícono de la sección (ver docs/SPEC.md).
    asegurarColumnas_(hoja_(libro, 'Contenido'), ['icono']);
    for (const [nombre, columnas] of Object.entries(COLUMNAS_INTENTO)) {
      asegurarColumnas_(hoja_(libro, nombre), columnas);
    }
    SpreadsheetApp.flush();
    if (!hoja_(libro, 'Resumen')) crearSiFalta_(libro, PESTANAS.Resumen, escribirResumen_);
    if (hojasAdicionales.length === 1 &&
        /^(Sheet1|Hoja 1)$/.test(hojaInicial.getName()) &&
        hojaInicial.getLastRow() === 0) {
      libro.deleteSheet(hojaInicial);
      SpreadsheetApp.flush();
    }
  }
}

function asegurarTipoContenido_(hoja) {
  const columnas = encabezados_(hoja);
  if (columnas.includes('tipo')) return;
  const titulo = columnas.indexOf('titulo') + 1;
  if (!titulo) throw new Error('Content needs the column title');
  hoja.insertColumnAfter(titulo);
  hoja.getRange(1, titulo + 1).setValue(enEspanol_(hoja) ? 'tipo' : COLUMNAS_EN.tipo);
}

// Añade al final los encabezados que falten. Repetirla no cambia nada.
// Añade al final los encabezados que falten (nombres internos; se escriben en el idioma de la hoja).
// Repetirla no cambia nada.
function asegurarColumnas_(hoja, nombres) {
  const ancho = hoja.getLastColumn();
  const actuales = encabezados_(hoja);
  const faltan = nombres.filter(nombre => !actuales.includes(nombre));
  if (!faltan.length) return;
  const espanol = enEspanol_(hoja);
  const extra = ancho + faltan.length - hoja.getMaxColumns();
  if (extra > 0) hoja.insertColumnsAfter(hoja.getMaxColumns(), extra);
  hoja.getRange(1, ancho + 1, 1, faltan.length)
    .setValues([faltan.map(nombre => espanol ? nombre : COLUMNAS_EN[nombre] || nombre)]);
}

// Encabezados con su nombre interno, estén en inglés o en español.
function encabezados_(hoja) {
  return hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0].map(nombre => columnaInterna_(limpiarTexto_(nombre)));
}

// Números de fila (desde 2) cuya columna tiene exactamente ese valor. En la columna `clave` de
// Config compara el nombre interno, así "weekly_code" y "codigo_semana" son la misma fila.
function filasConValor_(hoja, columna, valor) {
  const indice = encabezados_(hoja).indexOf(columna);
  const ultima = hoja.getLastRow();
  if (indice < 0 || ultima < 2) return [];
  const leer = columna === 'clave' ? texto => claveInterna_(limpiarTexto_(texto)) : limpiarTexto_;
  return hoja.getRange(2, indice + 1, ultima - 1, 1).getValues()
    .flatMap((fila, i) => leer(fila[0]) === valor ? [i + 2] : []);
}

// Solo las columnas pedidas, en ese orden, para no cargar toda la pestaña en cada envío.
function leerColumnas_(hoja, nombres) {
  const columnas = encabezados_(hoja);
  const ultima = hoja.getLastRow();
  if (ultima < 2) return [];
  const valores = nombres.map(nombre => {
    const indice = columnas.indexOf(nombre);
    return indice < 0 ? [] : hoja.getRange(2, indice + 1, ultima - 1, 1).getValues().map(fila => fila[0]);
  });
  return Array.from({ length: ultima - 1 }, (_, i) => valores.map(columna => columna[i] ?? ''));
}

function leerFila_(hoja, numero) {
  const columnas = encabezados_(hoja);
  const valores = hoja.getRange(numero, 1, 1, columnas.length).getValues()[0];
  return Object.fromEntries(columnas.map((nombre, i) => [nombre, valores[i]]));
}

// Identifica la entrega: mismo código, mismo nombre normalizado y mismas respuestas.
function huellaIntento_(codigo, nombre, respuestas) {
  const ordenadas = Object.keys(respuestas).sort().map(id => [id, respuestas[id]]);
  const texto = JSON.stringify([limpiarTexto_(codigo).toUpperCase(), normalizeName(nombre), ordenadas]);
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8));
}

function crearSiFalta_(libro, nombre, inicializar) {
  if (libro.getSheetByName(nombre)) return;
  const hoja = libro.insertSheet(nombre);
  try {
    inicializar(hoja);
    hoja.setFrozenRows(1);
    SpreadsheetApp.flush();
  } catch (error) {
    // Permite reintentar si falla la escritura de esta pestaña recién creada.
    libro.deleteSheet(hoja);
    SpreadsheetApp.flush();
    throw error;
  }
}

function letraColumna_(numero) {
  let letra = '';
  for (; numero > 0; numero = Math.floor((numero - 1) / 26)) letra = String.fromCharCode(65 + (numero - 1) % 26) + letra;
  return letra;
}

// Fórmulas de Resumen según dónde estén hoy id_pregunta, tema y acierto en Detalle.
// Si alguien reordena las columnas de Detalle, el Resumen sigue agrupando por la columna correcta.
function formulasResumen_(columnasDetalle, pestana = PESTANAS.Detalle) {
  const [id, tema, acierto] = ['id_pregunta', 'tema', 'acierto']
    .map(nombre => letraColumna_(columnasDetalle.indexOf(nombre) + 1));
  const ultima = letraColumna_(columnasDetalle.length);
  const formula = (consulta, encabezados) => {
    const titulos = encabezados.map(nombre => '"' + nombre + '"').join(',');
    // Sin respuestas, avg() aún no tiene una columna numérica. Muestra solo los encabezados.
    return `=IF(COUNT('${pestana}'!${acierto}2:${acierto}),QUERY('${pestana}'!A:${ultima},"${consulta}",1),HSTACK(${titulos}))`;
  };
  return {
    A1: formula(`select ${id}, ${tema}, count(${acierto}), avg(${acierto}) where ${id} <> '' group by ${id}, ${tema} order by avg(${acierto}) label count(${acierto}) 'Answers', avg(${acierto}) 'Correct'`,
      ['question_id', 'topic', 'Answers', 'Correct']),
    F1: formula(`select ${tema}, count(${acierto}), avg(${acierto}) where ${tema} <> '' group by ${tema} order by avg(${acierto}) label count(${acierto}) 'Answers', avg(${acierto}) 'Correct'`,
      ['topic', 'Answers', 'Correct']),
  };
}

function escribirResumen_(hoja) {
  hoja.getRange('D2:D').setNumberFormat('0%');
  hoja.getRange('H2:H').setNumberFormat('0%');
  actualizarResumen_(hoja, encabezados_(hoja_(SpreadsheetApp.getActiveSpreadsheet(), 'Detalle')));
}

// Reescribe las fórmulas solo si cambiaron. El llamador mantiene el bloqueo.
function actualizarResumen_(hoja, columnasDetalle) {
  if (!hoja || !['id_pregunta', 'tema', 'acierto'].every(nombre => columnasDetalle.includes(nombre))) return;
  const detalle = hoja_(SpreadsheetApp.getActiveSpreadsheet(), 'Detalle');
  for (const [celda, formula] of Object.entries(formulasResumen_(columnasDetalle, detalle ? detalle.getName() : PESTANAS.Detalle))) {
    const rango = hoja.getRange(celda);
    if (rango.getFormula() !== formula) rango.setFormula(formula);
  }
}

// Cada fila lleva `__fila` (no enumerable): su número en el Sheet, aunque haya filas vacías antes.
// Las filas usan los nombres internos de columna, y en Content el tipo interno del bloque.
function readTable(nombrePestana) {
  const hoja = hoja_(SpreadsheetApp.getActiveSpreadsheet(), nombrePestana);
  if (!hoja) throw new Error('Missing tab ' + (PESTANAS[nombrePestana] || nombrePestana));

  const [encabezados, ...filas] = hoja.getDataRange().getValues();
  const columnas = encabezados.map(nombre => columnaInterna_(String(nombre).trim()));
  const tipo = nombrePestana === 'Contenido' ? columnas.indexOf('tipo') : -1;
  if (tipo >= 0) filas.forEach(fila => { if (fila[tipo] !== '') fila[tipo] = tipoInterno_(fila[tipo]); });
  return filas
    .map((fila, i) => [fila, i + 2])
    .filter(([fila]) => fila.some((valor, i) => columnas[i] && valor !== ''))
    .map(([fila, numero]) => Object.defineProperty(Object.fromEntries(
      columnas.flatMap((nombre, i) => nombre ? [[nombre, fila[i]]] : [])
    ), '__fila', { value: numero, enumerable: false }));
}

// "SI" (como se escribió siempre) o "YES" (la lista desplegable de la hoja en inglés).
function esSi_(valor) {
  return ['SI', 'SÍ', 'YES'].includes(limpiarTexto_(valor).toUpperCase());
}

// El llamador mantiene el bloqueo del script durante la lectura y actualización del contador.
function admitirPorMinuto_(grupo, maximo, minuto) {
  const cache = CacheService.getScriptCache();
  const clave = grupo + ':' + minuto;
  const cantidad = Number(cache.get(clave));
  if (cantidad >= maximo) return false;
  cache.put(clave, String(cantidad + 1), 60);
  return true;
}

function admitirPersona_(codigo, nombre) {
  const cache = CacheService.getScriptCache();
  const identidad = JSON.stringify([codigo, normalizeName(nombre)]);
  const resumen = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, identidad, Utilities.Charset.UTF_8);
  const clave = 'persona:' + Utilities.base64EncodeWebSafe(resumen);
  const ahora = Date.now();
  const recientes = JSON.parse(cache.get(clave) || '[]')
    .filter(fecha => fecha > ahora - SEGUNDOS_POR_PERSONA * 1000);
  if (recientes.length >= MAX_ENVIOS_PERSONA) return false;
  recientes.push(ahora);
  cache.put(clave, JSON.stringify(recientes), SEGUNDOS_POR_PERSONA);
  return true;
}

function doGet(e) {
  try {
    const bloqueo = LockService.getScriptLock();
    bloqueo.waitLock(10000);
    let config;
    try {
      const minuto = Math.floor(Date.now() / 60000);
      if (!admitirPorMinuto_('get', MAX_GET_MINUTO, minuto)) {
        return responderJson_({ ok: false, error: 'demasiados_intentos' });
      }
      config = leerConfig_();
      if (!codigoValido_(e?.parameter?.codigo, config.codigo_semana)) {
        const permitido = admitirPorMinuto_('codigo_invalido', MAX_CODIGOS_INVALIDOS_MINUTO, minuto);
        return responderJson_({ ok: false, error: permitido ? 'codigo_invalido' : 'demasiados_intentos' });
      }
    } finally {
      bloqueo.releaseLock();
    }

    const zonaLibro = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
    const hoy = Utilities.formatDate(new Date(), zonaLibro, 'yyyy-MM-dd');
    // La fecha va en la clave: a medianoche cambian las vigencias y el material se arma de nuevo.
    const clave = claveMaterial_(hoy);
    const guardado = leerCacheMaterial_(clave);
    if (guardado) return responderTexto_(guardado);
    const pestanas = ['Contenido', 'Planes', 'Precios', 'PromosEquipos', 'Descuentos', 'Preguntas'];
    const tablas = Object.fromEntries(pestanas.map(nombre => [nombre, leerConFechas_(nombre, zonaLibro)]));
    const publico = construirContenidoPublico_(tablas, config, hoy);
    if (publico.examen_disponible) publico.version = versionExamen_(tablas.Preguntas, config, hoy);
    const texto = JSON.stringify(publico);
    guardarCacheMaterial_(clave, texto);
    return responderTexto_(texto);
  } catch (error) {
    registrarError_('get', error);
    return responderJson_({ ok: false, error: 'error_interno' });
  }
}

// ---------- Caché del material ----------

// Cada edición cambia la generación, así que las claves viejas dejan de leerse (vencen solas).
function claveMaterial_(hoy) {
  const generacion = PropertiesService.getScriptProperties().getProperty('generacion_material') || '0';
  return 'material:' + generacion + ':' + hoy;
}

function invalidarMaterial_() {
  PropertiesService.getScriptProperties().setProperty('generacion_material', String(Date.now()));
}

// La caché es una ayuda: si falla o falta un trozo, se lee el Sheet como siempre.
function leerCacheMaterial_(clave) {
  try {
    const cache = CacheService.getScriptCache();
    const trozos = Number(cache.get(clave));
    if (!Number.isInteger(trozos) || trozos < 1) return null;
    let texto = '';
    for (let i = 0; i < trozos; i++) {
      const trozo = cache.get(clave + ':' + i);
      if (trozo === null || trozo === undefined) return null;
      texto += trozo;
    }
    return texto;
  } catch {
    return null;
  }
}

function guardarCacheMaterial_(clave, texto) {
  try {
    const cache = CacheService.getScriptCache();
    const trozos = Math.ceil(texto.length / CARACTERES_POR_TROZO);
    for (let i = 0; i < trozos; i++) {
      cache.put(clave + ':' + i, texto.slice(i * CARACTERES_POR_TROZO, (i + 1) * CARACTERES_POR_TROZO),
        SEGUNDOS_CACHE_MATERIAL);
    }
    // El índice va al final: nunca se lee un material a medio guardar.
    cache.put(clave, String(trozos), SEGUNDOS_CACHE_MATERIAL);
  } catch { /* Sin caché, la siguiente visita lee el Sheet. */ }
}

// ---------- Registro de errores ----------

// Solo se anota dónde pasó y el tipo de error, nunca el envío: ni nombres, ni códigos, ni respuestas.
function descripcionError_(error) {
  const tipo = limpiarTexto_(error && error.name) || 'Error';
  const mensaje = limpiarTexto_(error && error.message).replace(/\s+/g, ' ').slice(0, 200);
  return mensaje ? tipo + ': ' + mensaje : tipo;
}

// Los errores esperan en la caché y se escriben cuando hay bloqueo: si el error fue justamente
// no conseguir el bloqueo, queda anotado en la siguiente ejecución que sí lo consiga.
function registrarError_(donde, error) {
  try {
    const cache = CacheService.getScriptCache();
    const clave = 'errores:' + Math.floor(Date.now() / 60000);
    const cantidad = Number(cache.get(clave));
    if (cantidad >= MAX_ERRORES_MINUTO) return;
    cache.put(clave, String(cantidad + 1), 60);
    const pendientes = JSON.parse(cache.get('errores_pendientes') || '[]');
    pendientes.push([new Date().toISOString(), donde, descripcionError_(error)]);
    cache.put('errores_pendientes', JSON.stringify(pendientes.slice(-MAX_ERRORES_PENDIENTES)), 21600);
    const bloqueo = LockService.getScriptLock();
    if (!bloqueo.tryLock(3000)) return;
    try {
      escribirErroresPendientes_();
    } finally {
      bloqueo.releaseLock();
    }
  } catch { /* Registrar un error nunca debe causar otro. */ }
}

// El llamador tiene el bloqueo del script.
function escribirErroresPendientes_() {
  const cache = CacheService.getScriptCache();
  const pendientes = JSON.parse(cache.get('errores_pendientes') || '[]');
  if (!pendientes.length) return;
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = hoja_(libro, 'Errores');
  if (!hoja) {
    hoja = libro.insertSheet(PESTANAS.Errores);
    hoja.getRange(1, 1, 1, 3).setValues([['date', 'where', 'error']]);
  }
  const filas = pendientes.map(([fecha, donde, texto]) => [new Date(fecha), donde, sanitizeForSheet(texto)]);
  hoja.getRange(hoja.getLastRow() + 1, 1, filas.length, 3).setValues(filas);
  cache.put('errores_pendientes', '[]', 21600);
}

function leerConfig_() {
  return Object.fromEntries(readTable('Config').map(fila => [
    claveInterna_(limpiarTexto_(fila.clave)), fila.valor,
  ]));
}

function leerConFechas_(nombre, zonaLibro) {
  return readTable(nombre).map(fila => {
    // Conserva el día que se ve en el Sheet aunque el proyecto use otra zona horaria.
    for (const campo of ['desde', 'hasta']) {
      if (fila[campo] instanceof Date) {
        fila[campo] = Utilities.formatDate(fila[campo], zonaLibro, 'yyyy-MM-dd');
      }
    }
    return fila;
  });
}

function responderJson_(datos) {
  return responderTexto_(JSON.stringify(datos));
}

function responderTexto_(texto) {
  return ContentService.createTextOutput(texto).setMimeType(ContentService.MimeType.JSON);
}

function limpiarTexto_(valor) {
  return valor == null ? '' : String(valor).trim();
}

function codigoValido_(codigo, esperado) {
  const recibido = limpiarTexto_(codigo).toUpperCase();
  return recibido !== '' && recibido === limpiarTexto_(esperado).toUpperCase();
}

function leerNumero_(valor) {
  if (typeof valor !== 'number' && typeof valor !== 'string') return null;
  const texto = limpiarTexto_(valor);
  const numero = Number(texto);
  return texto !== '' && Number.isFinite(numero) ? numero : null;
}

function fechaValida_(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const fecha = new Date(texto + 'T00:00:00Z');
  return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}

function filaVigente_(fila, hoy) {
  const desde = limpiarTexto_(fila.desde);
  const hasta = limpiarTexto_(fila.hasta);
  return (desde === '' || (fechaValida_(desde) && desde <= hoy)) &&
    (hasta === '' || (fechaValida_(hasta) && hasta >= hoy));
}

function publicarFilas_(filas, hoy, camposTexto, camposNumericos = []) {
  return filas
    .filter(fila => filaVigente_(fila, hoy))
    .sort((primera, segunda) =>
      (leerNumero_(primera.orden) ?? Infinity) - (leerNumero_(segunda.orden) ?? Infinity))
    .map(fila => Object.fromEntries([
      ...camposTexto.map(campo => [campo, limpiarTexto_(fila[campo])]),
      ...camposNumericos.map(campo => [campo, leerNumero_(fila[campo])]),
    ]))
    .filter(fila => camposNumericos.every(campo => fila[campo] !== null) &&
      Object.values(fila).some(valor => valor !== ''));
}

// Nota mínima en una escala de 0 a 100. Acepta 80, "80", "80%" y 0,8 (lo que guarda Sheets cuando
// la celda tiene formato de porcentaje). Cualquier otro valor deja el examen no disponible.
function notaMinima_(valor) {
  let numero = null;
  if (typeof valor === 'number' && Number.isFinite(valor)) {
    numero = valor;
  } else if (typeof valor === 'string') {
    const texto = valor.trim();
    const porcentaje = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(texto);
    const decimal = /^\d+(?:[.,]\d+)?$/.test(texto);
    // "80%" ya es porcentaje: no se vuelve a multiplicar. "0,8" y "0.8" son fracciones.
    if (porcentaje) {
      const exacto = Number(porcentaje[1].replace(',', '.'));
      return exacto >= 1 && exacto <= 100 ? exacto : null;
    }
    if (decimal) numero = Number(texto.replace(',', '.'));
  }
  if (numero === null) return null;
  if (numero > 0 && numero <= 1) numero = Math.round(numero * 1000) / 10;
  return numero >= 1 && numero <= 100 ? numero : null;
}

// Problemas que impiden calificar el examen. El GET y el POST usan esta misma revisión para que
// nadie empiece un examen que luego no se puede guardar. Los mensajes son solo para el editor.
// Intentos por persona y código semanal. Vacío o inválido: sin límite (como antes de esta opción).
function maxIntentos_(valor) {
  const texto = limpiarTexto_(valor);
  if (!/^\d{1,2}$/.test(texto)) return null;
  const numero = Number(texto);
  return numero >= 1 ? numero : null;
}

function problemasExamen_(filas, config, hoy) {
  const problemas = [];
  if (notaMinima_(config.nota_minima) === null) {
    problemas.push('Config: passing_score must be a number from 1 to 100 (for example 80 or 80%).');
  }
  // Una fila activa y vigente sin id, pregunta, a o b no se publica: si se omitiera en silencio,
  // el examen tendría menos preguntas y la nota cambiaría. Se reporta antes de filtrar.
  // Los mensajes son para los team leads: en inglés y con el número de fila del Sheet.
  const fila_ = (fila, i) => fila.__fila || i + 2;
  for (const [i, fila] of filas.entries()) {
    if (!esSi_(fila.activa) || !filaVigente_(fila, hoy)) continue;
    const faltan = ['id', 'pregunta', 'a', 'b'].filter(campo => !limpiarTexto_(fila[campo]));
    if (faltan.length) {
      problemas.push('Questions row ' + fila_(fila, i) + (limpiarTexto_(fila.id) ? ' (' + limpiarTexto_(fila.id) + ')' : '') +
        ': it is active but ' + faltan.map(campo => COLUMNAS_EN[campo] || campo).join(', ') + (faltan.length === 1 ? ' is' : ' are') + ' empty.');
    }
  }
  const activas = preguntasActivas_(filas, hoy);
  if (!activas.length) problemas.push('Questions: there are no active questions for today.');
  for (const fila of activas) {
    const correcta = limpiarTexto_(fila.correcta).toUpperCase();
    if (!/^[A-D]$/.test(correcta) || !limpiarTexto_(fila[correcta.toLowerCase()])) {
      problemas.push('Questions row ' + fila_(fila, filas.indexOf(fila)) + ' (' + limpiarTexto_(fila.id) +
        '): "correct_option" must be A, B, C or D, and that option needs text.');
    }
  }
  return problemas;
}

// Para el editor: en Apps Script, elige revisarExamen y dale Ejecutar. El registro dice qué arreglar.
function revisarExamen() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const zonaLibro = libro.getSpreadsheetTimeZone();
  const hoy = Utilities.formatDate(new Date(), zonaLibro, 'yyyy-MM-dd');
  const problemas = problemasExamen_(leerConFechas_('Preguntas', zonaLibro), leerConfig_(), hoy);
  Logger.log(problemas.length ? problemas.join('\n') : 'The exam is ready.');
  return problemas;
}

function preguntaDisponible_(fila, hoy) {
  return esSi_(fila.activa) && filaVigente_(fila, hoy) &&
    limpiarTexto_(fila.id) && limpiarTexto_(fila.pregunta) && limpiarTexto_(fila.a) && limpiarTexto_(fila.b);
}

// Preguntas activas y vigentes, sin ids repetidos: si dos filas comparten id, vale solo la primera.
// El GET y la calificación usan esta misma lista, así cada respuesta corresponde a una sola pregunta.
function preguntasActivas_(filas, hoy) {
  const vistos = new Set();
  return filas.filter(fila => {
    if (!preguntaDisponible_(fila, hoy)) return false;
    const id = limpiarTexto_(fila.id);
    if (vistos.has(id)) return false;
    vistos.add(id);
    return true;
  });
}

function publicarPreguntas_(filas, hoy) {
  return preguntasActivas_(filas, hoy)
    .map(fila => ({
      id: limpiarTexto_(fila.id),
      tema: limpiarTexto_(fila.tema),
      pregunta: limpiarTexto_(fila.pregunta),
      opciones: Object.fromEntries(
        ['a', 'b', 'c', 'd']
          .map(letra => [letra.toUpperCase(), limpiarTexto_(fila[letra])])
          .filter(([, texto]) => texto !== '')
      ),
    }));
}

function construirContenidoPublico_(tablas, config, hoy) {
  const examenListo = problemasExamen_(tablas.Preguntas, config, hoy).length === 0;
  const tipos = ['texto', 'pasos', 'acronimo', 'dialogo', 'guion', 'positivo', 'negativo',
    'cifras', 'ciclo', 'nota', 'tabla', 'calculadora', 'tarjetas', 'clasificar', 'ordenar',
    'escenario', 'revelar', 'buscador', 'embudo', 'impulso', 'semana'];
  return {
    ok: true,
    titulo: limpiarTexto_(config.titulo),
    nota_minima: notaMinima_(config.nota_minima),
    examen_disponible: examenListo,
    moneda: limpiarTexto_(config.moneda),
    contenido: publicarFilas_(tablas.Contenido, hoy, ['seccion', 'titulo', 'tipo', 'texto', 'icono'])
      .filter(fila => fila.seccion || fila.titulo || fila.texto)
      .map(fila => ({ ...fila, tipo: tipos.includes(fila.tipo) ? fila.tipo : 'texto' })),
    planes: publicarFilas_(tablas.Planes, hoy, ['producto', 'plan', 'incluye', 'notas']),
    precios: publicarFilas_(tablas.Precios, hoy, ['producto', 'plan', 'notas'], ['lineas', 'precio'])
      .filter(fila => Number.isInteger(fila.lineas)),
    promos: publicarFilas_(tablas.PromosEquipos, hoy,
      ['categoria', 'equipo', 'plan', 'trade_in', 'condicion', 'notas'], ['descuento', 'mensual']),
    descuentos: publicarFilas_(tablas.Descuentos, hoy, ['nombre', 'aplica_a', 'lineas', 'descuento', 'notas']),
    preguntas: examenListo ? publicarPreguntas_(tablas.Preguntas, hoy) : [],
    // Opcionales: solo aparecen cuando cambian lo de siempre (opciones mezcladas, sin límite).
    ...(limpiarTexto_(config.mezclar_opciones).toUpperCase() === 'NO' ? { mezclar_opciones: false } : {}),
    ...(maxIntentos_(config.max_intentos) ? { max_intentos: maxIntentos_(config.max_intentos) } : {}),
  };
}

function sanitizeForSheet(texto) {
  return typeof texto === 'string' && /^[=+@\-\t\r]/.test(texto) ? "'" + texto : texto;
}

function normalizeName(texto) {
  return limpiarTexto_(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/\s+/g, ' ');
}

// Versión del examen: firma secreta (HMAC) de lo que define la calificación. Cambia si cambia una
// pregunta activa, una opción, una clave, la vigencia de hoy o la nota mínima. No deja deducir las
// claves, porque la firma usa un secreto que nunca sale de Apps Script.
function versionExamen_(preguntas, config, hoy) {
  const propiedades = PropertiesService.getScriptProperties();
  let secreto = propiedades.getProperty('secreto_version');
  if (!secreto) {
    secreto = Utilities.getUuid() + Utilities.getUuid();
    propiedades.setProperty('secreto_version', secreto);
  }
  const banco = preguntasActivas_(preguntas, hoy).map(fila =>
    ['id', 'pregunta', 'a', 'b', 'c', 'd', 'correcta'].map(campo => limpiarTexto_(fila[campo])));
  const texto = JSON.stringify([notaMinima_(config.nota_minima), banco]);
  const firma = Utilities.computeHmacSha256Signature(texto, secreto, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(firma).replace(/=+$/, '').slice(0, 22);
}

function gradeExam(preguntas, respuestas, config) {
  if (!respuestas || typeof respuestas !== 'object' || Array.isArray(respuestas)) {
    return { ok: false, error: 'respuestas_invalidas' };
  }
  if (problemasExamen_(preguntas, config, config.hoy).length) {
    return { ok: false, error: 'examen_no_disponible' };
  }
  const detalle = [];
  const falladas = [];
  const mostrar = esSi_(config.mostrar_respuestas);
  for (const fila of preguntasActivas_(preguntas, config.hoy)) {
    const id = limpiarTexto_(fila.id);
    const respuesta = respuestas[id];
    const correcta = limpiarTexto_(fila.correcta).toUpperCase();
    if (typeof respuesta !== 'string' || !/^[A-D]$/.test(respuesta) ||
        !limpiarTexto_(fila[respuesta.toLowerCase()])) {
      return { ok: false, error: 'respuestas_invalidas' };
    }
    const acierto = Number(respuesta === correcta);
    // Los textos van solo a Detalle (privado): el recibo público no cambia.
    detalle.push({
      id_pregunta: id, tema: limpiarTexto_(fila.tema), respuesta, correcta, acierto,
      pregunta_texto: limpiarTexto_(fila.pregunta),
      respuesta_texto: limpiarTexto_(fila[respuesta.toLowerCase()]),
      correcta_texto: limpiarTexto_(fila[correcta.toLowerCase()]),
      seccion: limpiarTexto_(fila.seccion),
    });
    if (!acierto) {
      falladas.push({
        id, pregunta: limpiarTexto_(fila.pregunta),
        tu_respuesta: limpiarTexto_(fila[respuesta.toLowerCase()]),
        correcta: mostrar ? limpiarTexto_(fila[correcta.toLowerCase()]) : null,
        explicacion: mostrar ? limpiarTexto_(fila.explicacion) : null,
        // Nombre de la sección del material que repasa este tema. Vacío si no se indicó.
        seccion: limpiarTexto_(fila.seccion),
      });
    }
  }
  const total = detalle.length;
  const minima = notaMinima_(config.nota_minima);
  const correctas = total - falladas.length;
  const nota = Math.round(100 * correctas / total);
  // El recibo lleva la mínima aplicada: el resultado muestra la misma con que se calificó.
  return { ok: true, detalle, nota, correctas, total, nota_minima: minima, aprobado: nota >= minima, falladas };
}

function doPost(e) {
  try {
    const bloqueo = LockService.getScriptLock();
    bloqueo.waitLock(10000);
    try {
      if (!admitirPorMinuto_('post', MAX_POST_MINUTO, Math.floor(Date.now() / 60000))) {
        return responderJson_({ ok: false, error: 'demasiados_intentos' });
      }
      const cuerpo = e?.postData?.contents;
      if (typeof cuerpo !== 'string' || cuerpo.length > MAX_BYTES_ENVIO ||
          Utilities.newBlob(cuerpo).getBytes().length > MAX_BYTES_ENVIO) {
        return responderJson_({ ok: false, error: 'respuestas_invalidas' });
      }
      let envio;
      try {
        envio = JSON.parse(cuerpo);
      } catch {
        return responderJson_({ ok: false, error: 'respuestas_invalidas' });
      }
      const respuesta = procesarEnvio_(envio);
      try {
        escribirErroresPendientes_();
      } catch { /* El resultado del vendedor no depende del registro. */ }
      return responderJson_(respuesta);
    } finally {
      bloqueo.releaseLock();
    }
  } catch (error) {
    registrarError_('post', error);
    return responderJson_({ ok: false, error: 'error_interno' });
  }
}

function procesarEnvio_(envio) {
  const config = leerConfig_();
  const nombre = typeof envio?.nombre === 'string' ? envio.nombre.trim() : '';
  const respuestas = envio?.respuestas;
  const idIntento = envio?.id_intento;
  const respuestasValidas = respuestas && Object.getPrototypeOf(respuestas) === Object.prototype &&
    Object.values(respuestas).every(valor => ['A', 'B', 'C', 'D'].includes(valor));
  if (idIntento !== undefined && (typeof idIntento !== 'string' || !PATRON_ID_INTENTO.test(idIntento))) {
    return { ok: false, error: 'respuestas_invalidas' };
  }

  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const hojaResultados = hoja_(libro, 'Resultados');
  const hojaDetalle = hoja_(libro, 'Detalle');
  asegurarColumnas_(hojaResultados, COLUMNAS_INTENTO.Resultados);
  asegurarColumnas_(hojaDetalle, COLUMNAS_INTENTO.Detalle);
  actualizarResumen_(hoja_(libro, 'Resumen'), encabezados_(hojaDetalle));

  // Un reintento del mismo examen devuelve su recibo sin escribir ni gastar el cupo de la persona.
  let huella = '';
  if (idIntento && respuestasValidas && typeof envio.codigo === 'string') {
    huella = huellaIntento_(envio.codigo, nombre, respuestas);
    const [guardada] = filasConValor_(hojaResultados, 'id_intento', idIntento);
    if (guardada) {
      const previo = leerFila_(hojaResultados, guardada);
      if (limpiarTexto_(previo.huella) !== huella) return { ok: false, error: 'conflicto_intento' };
      return JSON.parse(previo.recibo);
    }
  }

  if (typeof envio?.codigo !== 'string' || !codigoValido_(envio.codigo, config.codigo_semana)) {
    return { ok: false, error: 'codigo_invalido' };
  }
  if (Array.from(nombre).length < 2 || Array.from(nombre).length > 40) {
    return { ok: false, error: 'nombre_invalido' };
  }
  const codigo = limpiarTexto_(config.codigo_semana);
  const fecha = new Date();
  const zonaLibro = libro.getSpreadsheetTimeZone();
  const hoy = Utilities.formatDate(fecha, zonaLibro, 'yyyy-MM-dd');
  const preguntas = leerConFechas_('Preguntas', zonaLibro);
  // Si el banco cambió mientras la persona presentaba, no se califica con otro banco. Un envío sin
  // versión (página de antes de este cambio) se sigue aceptando mientras haya páginas viejas abiertas.
  const version = versionExamen_(preguntas, config, hoy);
  if (typeof envio.version === 'string' && envio.version !== version) {
    // La página tenía un material viejo: el siguiente GET lo arma de nuevo desde el Sheet.
    invalidarMaterial_();
    return { ok: false, error: 'examen_cambiado' };
  }
  if (!admitirPersona_(codigo.toUpperCase(), nombre)) {
    return { ok: false, error: 'demasiados_intentos' };
  }
  if (!respuestasValidas) {
    return { ok: false, error: 'respuestas_invalidas' };
  }
  const activas = preguntasActivas_(preguntas, hoy).length;
  if (Object.keys(respuestas).length > activas + MAX_CLAVES_EXTRA) {
    return { ok: false, error: 'respuestas_invalidas' };
  }
  const { detalle, ...resultado } = gradeExam(preguntas, respuestas, { ...config, hoy });
  if (!resultado.ok) {
    if (resultado.error === 'examen_no_disponible') invalidarMaterial_();
    return resultado;
  }

  const nombreGuardado = /^[\t\r]/.test(envio.nombre) ? envio.nombre : nombre;
  const nombres = [nombre, sanitizeForSheet(nombreGuardado)].map(normalizeName);
  const intento = 1 + leerColumnas_(hojaResultados, ['codigo', 'nombre']).filter(([codigoFila, nombreFila]) =>
    codigoValido_(codigoFila, codigo) && nombres.includes(normalizeName(nombreFila))).length;
  const maximo = maxIntentos_(config.max_intentos);
  if (maximo && intento > maximo) return { ok: false, error: 'sin_intentos', max_intentos: maximo };
  const recibo = { ...resultado, intento, ...(maximo ? { max_intentos: maximo } : {}) };
  const comunes = {
    fecha, codigo, nombre: nombreGuardado, intento, id_intento: idIntento || '',
    persona: normalizeName(nombreGuardado), version,
  };
  const resumen = {
    ...comunes, nota: resultado.nota, correctas: resultado.correctas, total: resultado.total,
    aprobado: resultado.aprobado, duracion_seg: leerNumero_(envio.duracion_seg),
    falladas: resultado.falladas.map(fila => fila.id).join(','),
    huella, recibo: idIntento ? JSON.stringify(recibo) : '',
  };

  // Un intento solo existe cuando su fila de Resultados está escrita. Si una ejecución anterior
  // dejó filas de Detalle de este intento sin confirmar, se borran antes de escribir las nuevas.
  if (idIntento) {
    const ancho = hojaDetalle.getLastColumn();
    for (const fila of filasConValor_(hojaDetalle, 'id_intento', idIntento).reverse()) {
      hojaDetalle.getRange(fila, 1, 1, ancho).clearContent();
    }
  }
  // Detalle primero y Resultados al final: la fila de Resultados confirma el intento.
  const escrituras = [
    prepararEscritura_(hojaDetalle, detalle.map(fila => ({ ...comunes, ...fila }))),
    prepararEscritura_(hojaResultados, [resumen]),
  ];
  try {
    for (const { rango, valores } of escrituras) rango.setValues(valores);
    SpreadsheetApp.flush();
  } catch (error) {
    // Ambos rangos estaban vacíos al adquirir el bloqueo. Si esta limpieza también falla, el
    // siguiente reintento con el mismo id_intento borra el Detalle huérfano.
    for (const { rango } of escrituras) rango.clearContent();
    SpreadsheetApp.flush();
    throw error;
  }
  return recibo;
}

function prepararEscritura_(hoja, filas) {
  const ancho = hoja.getLastColumn();
  const columnas = encabezados_(hoja);
  if (!Object.keys(filas[0]).every(campo => columnas.includes(campo))) {
    throw new Error('Faltan encabezados de destino');
  }
  const valores = filas.map(fila => columnas.map(campo =>
    Object.prototype.hasOwnProperty.call(fila, campo) ? sanitizeForSheet(fila[campo]) ?? '' : ''));
  const inicio = hoja.getLastRow() + 1;
  const capacidad = hoja.getMaxRows();
  const faltantes = inicio + filas.length - 1 - capacidad;
  if (faltantes > 0) hoja.insertRowsAfter(capacidad, faltantes);
  const rango = hoja.getRange(inicio, 1, filas.length, ancho);
  return { rango, valores };
}
