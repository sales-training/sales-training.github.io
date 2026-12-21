// prepararHoja() con un libro simulado: comprueba que corre de punta a punta y deja la hoja lista
// para los team leads. Las fórmulas se probaron en un Google Sheet real; aquí se prueba su armado.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const fuente = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8') + '\n' +
  readFileSync(new URL('../apps-script/Hoja.gs', import.meta.url), 'utf8');

// Cualquier método que no se simula devuelve el mismo objeto: así funcionan las cadenas de formato.
function encadenable(base = {}, registro = []) {
  const proxy = new Proxy(base, {
    get(objeto, nombre) {
      if (nombre in objeto) return objeto[nombre];
      if (typeof nombre === 'symbol') return undefined;
      return (...args) => { registro.push([nombre, ...args]); return proxy; };
    },
  });
  return proxy;
}

function crearLibro(datos) {
  const registro = [];
  const hojas = new Map();
  const protecciones = [];
  const crearHoja = (nombreInicial, filas = []) => {
    let nombre = nombreInicial;
    const celdas = filas.map(fila => [...fila]);
    const formulas = {};
    const notas = {};
    const ocultas = [];
    const hoja = encadenable({
      celdas, formulas, notas, ocultas,
      getName: () => nombre,
      setName: nuevo => { hojas.delete(nombre); nombre = nuevo; hojas.set(nuevo, hoja); return hoja; },
      getLastRow: () => celdas.filter(fila => fila.some(v => v !== '' && v != null)).length,
      getLastColumn: () => Math.max(0, ...celdas.map(fila => fila.length)),
      getMaxRows: () => 1000,
      getMaxColumns: () => 26,
      clear: () => { celdas.length = 0; return hoja; },
      appendRow: fila => { celdas.push([...fila]); return hoja; },
      hideColumns: indice => { ocultas.push(indice); return hoja; },
      getProtections: () => [],
      protect: () => {
        const proteccion = encadenable({ remove() {}, getEditors: () => [{ getEmail: () => 'otro@example.com' }], canDomainEdit: () => true });
        protecciones.push([nombre, proteccion]);
        return proteccion;
      },
      getDataRange: () => hoja.getRange(1, 1, Math.max(celdas.length, 1), Math.max(hoja.getLastColumn(), 1)),
      getRange(fila, columna = 1, alto = 1, ancho = 1) {
        if (typeof fila === 'string') {
          const [, letra, numero] = /^([A-Z]+)(\d*)/.exec(fila);
          columna = letra.charCodeAt(0) - 64;
          fila = Number(numero) || 1;
        }
        const rango = encadenable({
          getValues: () => Array.from({ length: alto }, (_, i) =>
            Array.from({ length: ancho }, (_, j) => celdas[fila - 1 + i]?.[columna - 1 + j] ?? '')),
          setValues: valores => {
            valores.forEach((filaValores, i) => filaValores.forEach((valor, j) => {
              celdas[fila - 1 + i] ??= [];
              celdas[fila - 1 + i][columna - 1 + j] = valor;
            }));
            return rango;
          },
          setValue: valor => rango.setValues([[valor]]),
          setFormula: formula => { formulas[String.fromCharCode(64 + columna) + fila] = formula; return rango; },
          setNote: nota => { notas[celdas[0]?.[columna - 1]] = nota; return rango; },
          getFormula: () => '',
          getFormulas: () => Array.from({ length: alto }, () => Array.from({ length: ancho }, () => '')),
          protect: () => {
            const proteccion = encadenable({ remove() {} });
            protecciones.push([nombre + '!rango', proteccion]);
            return proteccion;
          },
        }, registro);
        return rango;
      },
    }, registro);
    hojas.set(nombre, hoja);
    return hoja;
  };
  for (const [nombre, filas] of Object.entries(datos)) crearHoja(nombre, filas);
  const libro = encadenable({
    getSheetByName: nombre => hojas.get(nombre) ?? null,
    insertSheet: nombre => crearHoja(nombre),
    getSheets: () => [...hojas.values()],
    getSpreadsheetTimeZone: () => 'America/New_York',
    getSpreadsheetLocale: () => 'en_US',
  }, registro);
  const disparadores = [];
  const propiedades = new Map();
  const entorno = {
    SpreadsheetApp: encadenable({
      getActiveSpreadsheet: () => libro,
      flush() {},
      ProtectionType: { SHEET: 'SHEET', RANGE: 'RANGE' },
      newDataValidation: () => encadenable({}, registro),
      newConditionalFormatRule: () => encadenable({}, registro),
    }, registro),
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Session: { getScriptTimeZone: () => 'America/New_York', getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    ScriptApp: encadenable({
      getProjectTriggers: () => disparadores.map(funcion => ({ getHandlerFunction: () => funcion })),
      newTrigger: funcion => { disparadores.push(funcion); return encadenable({}, registro); },
    }, registro),
    PropertiesService: { getScriptProperties: () => ({
      getProperty: clave => propiedades.get(clave) ?? null, setProperty: (clave, valor) => propiedades.set(clave, valor),
    }) },
    Utilities: {
      formatDate: (fecha, zona, formato) => formato === 'yyyy-MM-dd' ? '2032-02-29' : 'Feb 29, 1:00 AM', getUuid: () => 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      DigestAlgorithm: { SHA_256: 'sha' }, Charset: { UTF_8: 'utf8' },
      computeDigest: () => Array.from({ length: 32 }, (_, i) => i * 37 - 128),
    },
  };
  const api = runInNewContext(fuente + '\n({ prepararHoja, generarCodigo_, formulasPanel_ });', entorno);
  return { api, hojas, protecciones, disparadores, propiedades };
}

const datos = () => ({
  Config: [['clave', 'valor'], ['titulo', 'Practice'], ['codigo_semana', 'K7Q2-M9XB'], ['nota_minima', 80], ['mostrar_respuestas', 'SI'], ['moneda', 'USD']],
  Contenido: [['orden', 'seccion', 'titulo', 'tipo', 'texto', 'desde', 'hasta', 'icono'], [1, 'Welcome', '', 'texto', 'Hi.', '', '', 'hand']],
  Planes: [['orden', 'producto', 'plan', 'incluye', 'notas', 'desde', 'hasta']],
  Precios: [['orden', 'producto', 'plan', 'lineas', 'precio', 'notas', 'desde', 'hasta']],
  PromosEquipos: [['orden', 'categoria', 'equipo', 'plan', 'trade_in', 'descuento', 'mensual', 'condicion', 'notas', 'desde', 'hasta']],
  Descuentos: [['orden', 'nombre', 'aplica_a', 'lineas', 'descuento', 'notas', 'desde', 'hasta']],
  Preguntas: [['id', 'activa', 'tema', 'pregunta', 'a', 'b', 'c', 'd', 'correcta', 'explicacion', 'desde', 'hasta', 'seccion'],
    ['Q1', 'SI', 'Plans', 'Which plan?', 'One', 'Two', '', '', 'A', '', '', '', '']],
  // Libro de antes: sin `persona` ni los textos; prepararHoja agrega las columnas y completa `persona`.
  Resultados: [['fecha', 'codigo', 'nombre', 'intento', 'nota', 'correctas', 'total', 'aprobado', 'duracion_seg', 'falladas', 'id_intento', 'huella', 'recibo'],
    ['2032-02-28', 'K7Q2-M9XB', '  José   Pérez ', 1, 50, 1, 2, false, 30, 'Q1', '', '', '']],
  Detalle: [['fecha', 'codigo', 'nombre', 'intento', 'id_pregunta', 'tema', 'respuesta', 'correcta', 'acierto', 'id_intento']],
  Resumen: [['id_pregunta']],
});

test('prepararHoja arma las pestañas en inglés, las notas, las listas y las protecciones', () => {
  const { api, hojas, protecciones, disparadores, propiedades } = crearLibro(datos());
  api.prepararHoja();
  // Revisión diaria y aviso de filas insertadas o borradas; el material en caché queda viejo.
  assert.deepEqual(disparadores, ['actualizarEstadoExamen', 'alCambiarHoja']);
  assert.ok(propiedades.get('generacion_material'));
  assert.deepEqual(hojas.get('Errors').celdas[0], ['date', 'where', 'error']);
  // Todo el Sheet queda en inglés: pestañas, encabezados, claves de Config y tipos de bloque.
  for (const vieja of ['Contenido', 'Preguntas', 'Planes', 'Precios', 'PromosEquipos', 'Descuentos', 'Resultados', 'Detalle', 'Resumen']) {
    assert.equal(hojas.has(vieja), false, vieja);
  }
  assert.deepEqual(hojas.get('Content').celdas[0], ['order', 'section', 'title', 'type', 'text', 'from', 'until', 'icon']);
  assert.equal(hojas.get('Content').celdas[1][3], 'text');
  assert.deepEqual(hojas.get('Questions').celdas[0].slice(0, 4), ['id', 'active', 'topic', 'question']);
  assert.deepEqual(hojas.get('Config').celdas.slice(1, 6).map(fila => fila[0]), ['title', 'weekly_code', 'passing_score', 'show_answers', 'currency']);
  for (const nombre of ['Home', 'People', 'Rep review', 'Question report', 'Block guide']) assert.ok(hojas.has(nombre), nombre);
  assert.match(hojas.get('Rep review').formulas.A10, /What they missed.*By topic: all their attempts/);
  assert.match(hojas.get('Question report').formulas.A4, /^=ARRAYFORMULA\(LET\(.*VSTACK\(\{"By topic/);
  const inicio = hojas.get('Home');
  assert.match(inicio.formulas.B3, /weekly_code/);
  assert.match(inicio.formulas.B9, /'Results'!H2:H/);
  assert.match(hojas.get('People').formulas.A5, /^=ARRAYFORMULA\(/);
  assert.equal(hojas.get('People').celdas[1][1], 'This week');
  // Config gana la fila "link" y la columna de ayuda; SI pasa a YES.
  const config = hojas.get('Config').celdas;
  assert.ok(config.some(fila => fila[0] === 'link'));
  assert.equal(config[0][2], 'about');
  assert.equal(config.find(fila => fila[0] === 'show_answers')[1], 'YES');
  assert.equal(hojas.get('Questions').celdas[1][1], 'YES');
  // Columnas técnicas ocultas y notas en los encabezados.
  assert.deepEqual(hojas.get('Results').ocultas, [11, 12, 13, 15]);
  const resultados = hojas.get('Results').celdas;
  assert.equal(resultados[1][resultados[0].indexOf('person')], 'jose perez');
  assert.ok(hojas.get('Answers').celdas[0].includes('answer_text'));
  // Home muestra el diagnóstico real del servidor.
  assert.match(hojas.get('Home').celdas[4][1], /^Ready: 1 question .* 80% to pass$/);
  assert.match(hojas.get('Rep review').formulas.H1, /'Results'!N2:N<>""/); // N = person
  assert.match(hojas.get('Questions').notas.correct_option, /right answer/);
  assert.equal(hojas.get('Block guide').celdas.filter(fila => fila?.[0] && fila[0] !== 'type').length >= 21, true);
  assert.ok(hojas.get('Block guide').celdas.some(fila => fila?.[0] === 'yes_train'));
  assert.ok(protecciones.length >= 12);
  // Las opciones nuevas llegan con el valor que deja todo como antes: sin límite y opciones mezcladas.
  assert.equal(config.find(fila => fila[0] === 'max_attempts')[1], '');
  assert.equal(config.find(fila => fila[0] === 'shuffle_options')[1], 'YES');
  // Repetirla no duplica filas de Config ni disparadores.
  api.prepararHoja();
  for (const clave of ['link', 'max_attempts', 'shuffle_options']) {
    assert.equal(hojas.get('Config').celdas.filter(fila => fila[0] === clave).length, 1, clave);
  }
  assert.equal(disparadores.length, 2);
});

test('el código semanal tiene 8 caracteres sin letras que se confunden', () => {
  const { api } = crearLibro(datos());
  const codigo = api.generarCodigo_();
  assert.match(codigo, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
});

test('las fórmulas siguen las columnas por su nombre aunque estén en otro orden', () => {
  const { api } = crearLibro(datos());
  const columnas = {
    Resultados: ['nombre', 'codigo', 'fecha', 'aprobado', 'nota', 'intento', 'persona'],
    Detalle: ['acierto', 'id_pregunta', 'codigo', 'respuesta', 'correcta', 'tema', 'nombre', 'intento',
      'persona', 'pregunta_texto', 'respuesta_texto', 'correcta_texto', 'seccion'],
    Preguntas: ['pregunta', 'id', 'tema', 'activa', 'a', 'b', 'c', 'd', 'seccion'],
    Contenido: [],
  };
  const f = api.formulasPanel_(columnas);
  assert.match(f.presentaron, /IF\('Results'!G2:G<>"",'Results'!G2:G,LOWER\(TRIM\('Results'!A2:A\)\)\),'Results'!B2:B=/);
  assert.match(f.dificiles, /id,'Answers'!B2:B,cod,'Answers'!C2:C,ok,'Answers'!A2:A/);
  assert.throws(() => api.formulasPanel_({ ...columnas, Resultados: ['nombre'] }), /Results needs a column "/);
});

test('cada fórmula del panel cierra todos sus paréntesis y comillas', () => {
  const { api } = crearLibro(datos());
  const columnas = Object.fromEntries(Object.entries(datos()).map(([nombre, filas]) => [nombre, filas[0]]));
  columnas.Resultados.push('persona', 'version');
  columnas.Detalle.push('persona', 'pregunta_texto', 'respuesta_texto', 'correcta_texto', 'seccion', 'version');
  for (const [nombre, formula] of Object.entries(api.formulasPanel_(columnas))) {
    const sinTextos = formula.replace(/"[^"]*"/g, '""');
    assert.equal((formula.match(/"/g) || []).length % 2, 0, nombre + ': comillas');
    let nivel = 0;
    for (const caracter of sinTextos) {
      if (caracter === '(') nivel++;
      if (caracter === ')') nivel--;
      assert.ok(nivel >= 0, nombre + ': cierra de más');
    }
    assert.equal(nivel, 0, nombre + ': paréntesis');
    // Sheets rechaza nombres de LET que parecen celdas (w0, ab12).
    for (const [, nombreLet] of formula.matchAll(/[(,]([a-z]+\d+),/g)) assert.fail(nombre + ': nombre de LET ' + nombreLet);
  }
});

test('sin datos, cada tabla del panel muestra un solo aviso en vez de repetirlo o dejar huecos', () => {
  const { api } = crearLibro(datos());
  const columnas = {
    Resultados: 'fecha codigo nombre intento nota correctas total aprobado duracion_seg falladas id_intento huella recibo persona version'.split(' '),
    Detalle: 'fecha codigo nombre intento id_pregunta tema respuesta correcta acierto id_intento persona pregunta_texto respuesta_texto correcta_texto seccion version'.split(' '),
    Preguntas: 'id activa tema pregunta a b c d correcta explicacion desde hasta seccion'.split(' '),
    Contenido: [],
  };
  const f = api.formulasPanel_(columnas);
  // Un IFERROR sobre una tabla reemplaza celda por celda: el aviso va en un IF con un conteo.
  assert.match(f.dificiles, /IF\(n=0,"No exams yet this week\."/);
  assert.match(f.personas, /IF\(n=0,"No one has taken the exam yet\."/);
  assert.match(f.reporte, /temas,IF\(n=0,vacio,/);
  assert.match(f.reporte, /preguntas,IF\(n=0,vacio,/);
  assert.match(f.vendedorDetalle, /fallos,IF\(nf=0,\{"Nothing missed/);
  assert.match(f.vendedorDetalle, /temas,IF\(nt=0,\{"No answers yet\."/);
});
