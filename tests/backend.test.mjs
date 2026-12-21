import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const codigoFuente = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');
const hoy = '2032-02-29';
const config = {
  titulo: '  Sales practice  ',
  nota_minima: ' 80 ',
  moneda: ' USD ',
  codigo_semana: ' F8M3-Q2Z7 ',
  mostrar_respuestas: 'SI',
};

const ejemplos = {
  Contenido: { seccion: ' Welcome ', titulo: ' First call ', texto: ' Review:\n- Budget\n- Data ' },
  Planes: { producto: ' Moonfern Mobile ', plan: ' Moonfern Reed ', incluye: ' 9 GB ', notas: ' ' },
  Precios: { producto: 'Moonfern Mobile', plan: 'Moonfern Reed', lineas: ' 2 ', precio: ' 43.50 ' },
  PromosEquipos: {
    categoria: ' Phones ', equipo: ' Sundrift K5 ', plan: ' Moonfern Reed ', trade_in: ' None ',
    descuento: ' 25 ', mensual: ' 0 ',
  },
  Descuentos: {
    nombre: ' Welcome credit ', aplica_a: ' Moonfern Mobile ', lineas: 3, descuento: ' $7 off ',
  },
  Preguntas: {
    id: ' X01 ', activa: ' SI ', tema: ' Plans ', pregunta: ' How much data is included? ',
    a: ' 9 GB ', b: ' 13 GB ', c: ' ', correcta: 'A', explicacion: 'Private answer note.',
  },
};

const clavesPublicas = {
  Contenido: 'contenido',
  Planes: 'planes',
  Precios: 'precios',
  PromosEquipos: 'promos',
  Descuentos: 'descuentos',
  Preguntas: 'preguntas',
};

function simularCache(ahora = Date.now) {
  const datos = new Map();
  const cache = {
    get(clave) {
      const entrada = datos.get(clave);
      return entrada && entrada.vence > ahora() ? entrada.valor : null;
    },
    put(clave, valor, segundos) {
      datos.set(clave, { valor, vence: ahora() + segundos * 1000 });
    },
  };
  return { getScriptCache: () => cache };
}

// Propiedades del script y firma HMAC como en Apps Script, para la versión del examen.
function simularPropiedades() {
  const datos = new Map();
  return { getScriptProperties: () => ({ getProperty: clave => datos.get(clave) ?? null, setProperty: (clave, valor) => datos.set(clave, valor) }) };
}
const firmaHmac = (texto, secreto) => createHmac('sha256', secreto).update(texto, 'utf8').digest();

function crearTablas() {
  return Object.fromEntries(Object.entries(ejemplos).map(([nombre, fila]) => [nombre, [{ ...fila }]]));
}

const { codigoValido_, construirContenidoPublico_ } = runInNewContext(
  codigoFuente + '\n({ codigoValido_, construirContenidoPublico_ });'
);

function publicar(tablas = crearTablas()) {
  return JSON.parse(JSON.stringify(construirContenidoPublico_(tablas, config, hoy)));
}

test('el código ignora mayúsculas y espacios externos, y rechaza códigos vacíos o distintos', () => {
  assert.equal(codigoValido_('  f8m3-q2z7  ', config.codigo_semana), true);
  assert.equal(codigoValido_('F8M3 -Q2Z7', config.codigo_semana), false);
  assert.equal(codigoValido_('Z9P5-B3X7', config.codigo_semana), false);
  assert.equal(codigoValido_('', config.codigo_semana), false);
  assert.equal(codigoValido_(undefined, undefined), false);
});

test('el JSON respeta el esquema público y excluye fechas, configuración privada y respuestas', () => {
  const tablas = crearTablas();
  for (const filas of Object.values(tablas)) {
    Object.assign(filas[0], {
      desde: hoy, hasta: hoy, orden: 1,
      correcta: 'CLAVE_PRIVADA', explicacion: 'COMENTARIO_PRIVADO',
    });
  }
  // La pregunta necesita una clave válida para que el examen esté disponible.
  tablas.Preguntas[0].correcta = 'A';
  const respuesta = publicar(tablas);
  assert.deepEqual(respuesta, {
    ok: true, titulo: 'Sales practice', nota_minima: 80, examen_disponible: true, moneda: 'USD',
    contenido: [{ tipo: 'texto', seccion: 'Welcome', titulo: 'First call', texto: 'Review:\n- Budget\n- Data', icono: '' }],
    planes: [{ producto: 'Moonfern Mobile', plan: 'Moonfern Reed', incluye: '9 GB', notas: '' }],
    precios: [{ producto: 'Moonfern Mobile', plan: 'Moonfern Reed', lineas: 2, precio: 43.5, notas: '' }],
    promos: [{
      categoria: 'Phones', equipo: 'Sundrift K5', plan: 'Moonfern Reed', trade_in: 'None',
      descuento: 25, mensual: 0, condicion: '', notas: '',
    }],
    descuentos: [{
      nombre: 'Welcome credit', aplica_a: 'Moonfern Mobile', lineas: '3', descuento: '$7 off', notas: '',
    }],
    preguntas: [{
      id: 'X01', tema: 'Plans', pregunta: 'How much data is included?', opciones: { A: '9 GB', B: '13 GB' },
    }],
  });
  assert.doesNotMatch(JSON.stringify(respuesta),
    /correcta|explicacion|CLAVE_PRIVADA|COMENTARIO_PRIVADO|F8M3-Q2Z7/);
});

for (const [pestana, clave] of Object.entries(clavesPublicas)) {
  test(`${pestana}: excluye filas vencidas, futuras o con fechas inválidas y admite límites inclusivos`, () => {
    const tablas = crearTablas();
    tablas[pestana] = [
      ejemplos[pestana],
      ...[
        { desde: ' 2032-02-29 ', hasta: '2032-02-29' },
        { hasta: '2032-02-28' },
        { desde: '2032-03-01' },
        { desde: '2032-02-30' },
        { hasta: '29/02/2032' },
        { hasta: 0 },
      ].map((fechas, i) => ({ ...ejemplos[pestana], ...fechas, ...(pestana === 'Preguntas' ? { id: `X1${i}` } : {}) })),
    ];
    const esperado = publicar()[clave][0];
    // Las preguntas llevan ids distintos: con ids repetidos solo se publica la primera.
    const segunda = pestana === 'Preguntas' ? { ...esperado, id: 'X10' } : esperado;
    assert.deepEqual(publicar(tablas)[clave], [esperado, segunda]);
  });
}

test('ordena numéricamente por orden y omite filas sin contenido público', () => {
  const camposDistintivos = {
    Contenido: 'titulo', Planes: 'plan', Precios: 'notas',
    PromosEquipos: 'equipo', Descuentos: 'nombre',
  };
  const tablas = crearTablas();
  for (const [pestana, campo] of Object.entries(camposDistintivos)) {
    tablas[pestana] = [
      { ...ejemplos[pestana], orden: '10', [campo]: 'Second' },
      { orden: 1, [campo]: '   ' },
      { ...ejemplos[pestana], orden: ' 2 ', [campo]: 'First' },
    ];
  }
  tablas.Preguntas.push({ activa: ' ' });
  const respuesta = publicar(tablas);
  for (const [pestana, campo] of Object.entries(camposDistintivos)) {
    assert.deepEqual(respuesta[clavesPublicas[pestana]].map(fila => fila[campo]), ['First', 'Second']);
  }
  assert.equal(respuesta.preguntas.length, 1);
});

test('acepta SI en distintas formas y conserva las letras de las opciones no vacías', () => {
  const tablas = crearTablas();
  tablas.Preguntas = ['si', ' Si ', 'SI', 'no', ' NO ', ''].map((activa, indice) => ({
    ...ejemplos.Preguntas, id: `X0${indice + 1}`, activa, d: ' 22 GB ',
  }));
  const { preguntas } = publicar(tablas);
  assert.deepEqual(preguntas.map(fila => fila.id), ['X01', 'X02', 'X03']);
  assert.deepEqual(preguntas[0].opciones, { A: '9 GB', B: '13 GB', D: '22 GB' });
});

test('omite precios y promociones con campos numéricos inválidos', () => {
  const tablas = crearTablas();
  tablas.Precios.push(
    { ...ejemplos.Precios, lineas: ' ' },
    { ...ejemplos.Precios, lineas: '2.5' },
    { ...ejemplos.Precios, precio: '$43.50' },
    { ...ejemplos.Precios, precio: true },
  );
  tablas.PromosEquipos.push(
    { ...ejemplos.PromosEquipos, descuento: '25 off' },
    { ...ejemplos.PromosEquipos, mensual: 'Infinity' },
    { ...ejemplos.PromosEquipos, mensual: '' },
  );
  const respuesta = publicar(tablas);
  assert.deepEqual(respuesta.precios.map(({ lineas, precio }) => [lineas, precio]), [[2, 43.5]]);
  assert.deepEqual(respuesta.promos.map(({ descuento, mensual }) => [descuento, mensual]), [[25, 0]]);
});

test('doGet aplica la vigencia con la zona horaria del Sheet', () => {
  const tablas = crearTablas();
  const lecturas = [];
  const zonas = [];
  const libro = {
    getSpreadsheetTimeZone: () => 'Europe/Madrid',
    getSheetByName(nombre) {
      if (nombre !== 'Config' && !tablas[nombre]) return null;
      lecturas.push(nombre);
      const filas = nombre === 'Config'
        ? Object.entries(config).map(([clave, valor]) => ({ clave, valor }))
        : tablas[nombre];
      const columnas = Object.keys(filas[0]).reverse();
      const valores = [columnas, ...filas.map(fila => columnas.map(columna => fila[columna]))];
      return { getDataRange: () => ({ getValues: () => valores }) };
    },
  };
  class FechaFija extends Date {
    static now() { return new FechaFija().getTime(); }
    constructor(valor = '2032-03-01T02:00:00Z') {
      super(valor);
    }
  }
  const limite = new FechaFija('2032-02-29T23:00:00Z');
  tablas.Contenido[0].desde = limite;
  tablas.Contenido[0].hasta = limite;
  const doGet = runInNewContext(codigoFuente + '\ndoGet;', {
    Date: FechaFija,
    PropertiesService: simularPropiedades(),
    CacheService: simularCache(),
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => libro },
    Session: { getScriptTimeZone: () => 'America/New_York' },
    Utilities: {
      formatDate(fecha, zona, formato) {
        assert.ok(fecha instanceof Date);
        assert.equal(formato, 'yyyy-MM-dd');
        zonas.push(zona);
        const partes = new Intl.DateTimeFormat('en', {
          timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit',
        }).formatToParts(fecha);
        const valores = Object.fromEntries(partes.map(({ type, value }) => [type, value]));
        return `${valores.year}-${valores.month}-${valores.day}`;
      },
      computeHmacSha256Signature: firmaHmac, getUuid: () => 'uuid-de-prueba',
      base64EncodeWebSafe: bytes => bytes.toString('base64url'), Charset: { UTF_8: 'utf8' },
    },
    ContentService: {
      createTextOutput: texto => ({ setMimeType: mime => ({ texto, mime }) }),
      MimeType: { JSON: 'application/json' },
    },
  });
  const error = doGet({ parameter: { codigo: 'incorrecto' } });
  assert.equal(error.mime, 'application/json');
  assert.deepEqual(JSON.parse(error.texto), { ok: false, error: 'codigo_invalido' });
  assert.deepEqual(lecturas, ['Config']);

  const exito = doGet({ parameter: { codigo: ' f8m3-q2z7 ' } });
  assert.equal(exito.mime, 'application/json');
  // Igual a lo público más la versión: una firma opaca que no lleva las claves.
  const { version, ...sinVersion } = JSON.parse(exito.texto);
  assert.deepEqual(sinVersion, publicar());
  assert.match(version, /^[\w-]{22}$/);
  assert.doesNotMatch(version, /CLAVE|[ABCD]{4}/);
  assert.deepEqual(zonas, ['Europe/Madrid', 'Europe/Madrid', 'Europe/Madrid']);
  const consultar = codigo => JSON.parse(doGet({ parameter: { codigo } }).texto);
  for (let i = 1; i < 20; i++) assert.equal(consultar('incorrecto').error, 'codigo_invalido');
  assert.equal(consultar('incorrecto').error, 'demasiados_intentos');
  for (let i = 22; i < 120; i++) assert.equal(consultar(config.codigo_semana).ok, true);
  assert.equal(consultar(config.codigo_semana).error, 'demasiados_intentos');
});

const { gradeExam, sanitizeForSheet, normalizeName } = runInNewContext(
  codigoFuente + '\n({ gradeExam, sanitizeForSheet, normalizeName });'
);
const preguntasExamen = ['X01', 'X02', 'X03'].map(id => ({ ...ejemplos.Preguntas, id }));
const respuestasExamen = { X01: 'A', X02: 'B', X03: 'A' };

test('califica con redondeo, ignora ids ajenos y aplica la visibilidad del Sheet', () => {
  const preguntas = [...preguntasExamen, { ...ejemplos.Preguntas, id: 'X04', activa: 'NO' },
    { ...ejemplos.Preguntas, id: 'X05', hasta: '2032-02-28' }];
  for (const mostrar of [' Si ', 'NO']) {
    const resultado = gradeExam(preguntas, { ...respuestasExamen, X04: 'Z', otro: 'D' },
      { nota_minima: 67, mostrar_respuestas: mostrar, hoy });
    assert.equal(resultado.total, 3);
    assert.equal(resultado.correctas, 2);
    assert.equal(resultado.nota, 67);
    assert.equal(resultado.aprobado, true);
    const [fallada] = resultado.falladas;
    assert.equal(fallada.id, 'X02');
    assert.equal(fallada.tu_respuesta, '13 GB');
    assert.equal(fallada.correcta, mostrar === 'NO' ? null : '9 GB');
    assert.equal(fallada.explicacion, mostrar === 'NO' ? null : 'Private answer note.');
  }
});

test('rechaza respuestas faltantes, letras inexistentes y valores de otro tipo', () => {
  for (const valor of [undefined, 'C', 'Z', ['A'], '=1', {}]) {
    assert.equal(gradeExam(preguntasExamen, { ...respuestasExamen, X01: valor },
      { ...config, hoy }).error, 'respuestas_invalidas');
  }
});

test('cada fallada indica su sección sin revelar la respuesta cuando está oculta', () => {
  const preguntas = [
    { ...ejemplos.Preguntas, id: 'X01', seccion: ' Plans and prices ' },
    { ...ejemplos.Preguntas, id: 'X02' },
  ];
  const resultado = gradeExam(preguntas, { X01: 'B', X02: 'B' },
    { nota_minima: 80, mostrar_respuestas: 'NO', hoy });
  // JSON quita el prototipo del contexto de Apps Script simulado.
  assert.deepEqual(JSON.parse(JSON.stringify(resultado.falladas.map(({ id, seccion, correcta, explicacion }) =>
    ({ id, seccion, correcta, explicacion })))), [
    { id: 'X01', seccion: 'Plans and prices', correcta: null, explicacion: null },
    { id: 'X02', seccion: '', correcta: null, explicacion: null },
  ]);
  // Detalle (privado) guarda los textos que vio el vendedor y la sección, aunque se oculten al vendedor.
  assert.deepEqual(JSON.parse(JSON.stringify(resultado.detalle.map(({ id_pregunta, seccion, respuesta_texto, correcta_texto }) =>
    ({ id_pregunta, seccion, respuesta_texto, correcta_texto })))), [
    { id_pregunta: 'X01', seccion: 'Plans and prices', respuesta_texto: '13 GB', correcta_texto: '9 GB' },
    { id_pregunta: 'X02', seccion: '', respuesta_texto: '13 GB', correcta_texto: '9 GB' },
  ]);
});

test('neutraliza prefijos de fórmula y normaliza nombres para contar intentos', () => {
  for (const texto of ['=HYPERLINK(...)', '+1', '-1', '@name', '\tName', '\rName']) {
    assert.equal(sanitizeForSheet(texto), "'" + texto);
  }
  assert.equal(sanitizeForSheet('Normal'), 'Normal');
  assert.equal(normalizeName('  ÁNA   gómez '), 'ana gomez');
});

// Hoja en memoria con la misma interfaz que usa Code.gs (filas y columnas desde 1).
function simularHoja(nombre, encabezados, entorno) {
  const celdas = [[...encabezados]];
  const vacia = fila => !fila || fila.every(valor => valor === '' || valor == null);
  const hoja = {
    celdas,
    getLastRow() {
      let ultima = celdas.length;
      while (ultima > 0 && vacia(celdas[ultima - 1])) ultima--;
      return ultima;
    },
    getLastColumn: () => Math.max(...celdas.map(fila => fila.length)),
    getMaxRows: () => 1000,
    getMaxColumns: () => 30,
    insertRowsAfter() {},
    insertColumnsAfter() {},
    getDataRange: () => hoja.getRange(1, 1, hoja.getLastRow(), hoja.getLastColumn()),
    getRange(fila, columna = 1, alto = 1, ancho = 1) {
      const recorrer = accion => {
        for (let i = 0; i < alto; i++) {
          celdas[fila - 1 + i] ??= [];
          for (let j = 0; j < ancho; j++) accion(celdas[fila - 1 + i], columna - 1 + j, i, j);
        }
      };
      return {
        getValues() {
          const valores = Array.from({ length: alto }, () => Array(ancho).fill(''));
          recorrer((filaCeldas, c, i, j) => { valores[i][j] = filaCeldas[c] ?? ''; });
          return valores;
        },
        setValues(valores) {
          entorno.antesDeEscribir(nombre, fila);
          recorrer((filaCeldas, c, i, j) => { filaCeldas[c] = valores[i][j]; });
        },
        clearContent() {
          entorno.antesDeLimpiar(nombre);
          recorrer((filaCeldas, c) => { filaCeldas[c] = ''; });
        },
      };
    },
    // Filas no vacías como objetos, igual que las vería una persona en el Sheet.
    objetos() {
      const [cabecera, ...resto] = celdas;
      return resto.filter(fila => !vacia(fila))
        .map(fila => Object.fromEntries(cabecera.map((c, i) => [c, fila[i] ?? ''])));
    },
  };
  return hoja;
}

function simularPost({ preguntas = preguntasExamen, cabeceras, configExtra = {} } = {}) {
  let ahora = 1000000;
  let ocupado = false;
  let negarBloqueo = false;
  const fallos = { escritura: null, limpieza: false };
  const propiedades = simularPropiedades();
  const control = {
    antesDeEscribir(nombre, fila) {
      if (nombre === 'Resultados' || nombre === 'Detalle') assert.equal(ocupado, true);
      // Solo fallan filas de datos; la fila 1 son los encabezados.
      if (fallos.escritura === nombre && fila > 1) {
        fallos.escritura = null;
        throw Error(nombre + ' privado');
      }
    },
    antesDeLimpiar() {
      assert.equal(ocupado, true);
      if (fallos.limpieza) throw Error('limpieza privada');
    },
  };
  const hojas = {
    Config: simularHoja('Config', ['clave', 'valor'], control),
    Preguntas: simularHoja('Preguntas', Object.keys(ejemplos.Preguntas), control),
    Resultados: simularHoja('Resultados', cabeceras?.Resultados ??
      'intento nombre fecha codigo nota correctas total aprobado duracion_seg falladas'.split(' '), control),
    Detalle: simularHoja('Detalle', cabeceras?.Detalle ??
      'intento nombre fecha codigo tema id_pregunta acierto respuesta correcta'.split(' '), control),
    Errores: simularHoja('Errores', ['fecha', 'donde', 'error'], control),
  };
  hojas.Config.celdas.push(...Object.entries({ ...config, mostrar_respuestas: 'NO', ...configExtra }));
  const columnasPregunta = hojas.Preguntas.celdas[0];
  hojas.Preguntas.celdas.push(...preguntas.map(fila => columnasPregunta.map(c => fila[c] ?? '')));
  const libro = {
    getSpreadsheetTimeZone: () => 'America/New_York',
    getSheetByName: nombre => hojas[nombre],
  };
  const entorno = {
    Date: class extends Date { static now() { return ahora; } },
    CacheService: simularCache(() => ahora),
    LockService: { getScriptLock: () => ({
      waitLock(ms) {
        assert.equal(ms, 10000);
        if (negarBloqueo) throw Error('bloqueo privado');
        ocupado = true;
      },
      tryLock() {
        if (negarBloqueo) return false;
        ocupado = true;
        return true;
      },
      releaseLock() { ocupado = false; },
    }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => libro, flush: () => assert.equal(ocupado, true) },
    Utilities: {
      formatDate: () => hoy,
      newBlob: texto => ({ getBytes: () => Buffer.from(texto) }),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (algoritmo, texto, formato) => createHash(algoritmo).update(texto, formato).digest(),
      base64EncodeWebSafe: bytes => bytes.toString('base64url'),
      computeHmacSha256Signature: firmaHmac, getUuid: () => 'uuid-de-prueba',
    }, Session: { getScriptTimeZone: () => 'America/New_York' },
    PropertiesService: propiedades,
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: texto => ({ setMimeType: () => texto }) },
  };
  const enviar = runInNewContext(codigoFuente + '\ndoPost;', entorno);
  const cuerpo = { nombre: '=Lúma   Vale', codigo: 'f8m3-q2z7', respuestas: respuestasExamen,
    duracion_seg: 19, nota: 100, correcta: 'B', mostrar_respuestas: 'SI' };
  const post = cambios => JSON.parse(enviar({ postData: {
    type: 'text/plain', contents: JSON.stringify({ ...cuerpo, ...cambios }),
  } }));
  const tablas = {
    get Resultados() { return hojas.Resultados.objetos(); },
    get Detalle() { return hojas.Detalle.objetos(); },
  };
  return { post, tablas, hojas, avanzar: ms => { ahora += ms; }, ocupado: () => ocupado,
    fallarDetalle: () => { fallos.escritura = 'Detalle'; },
    fallarResultados: () => { fallos.escritura = 'Resultados'; },
    fallarLimpieza: activo => { fallos.limpieza = activo; },
    negar: () => { negarBloqueo = true; }, permitir: () => { negarBloqueo = false; },
    errores: () => hojas.Errores.objetos(),
    generacion: () => propiedades.getScriptProperties().getProperty('generacion_material') };
}

test('el POST guarda por encabezados bajo bloqueo y devuelve solo datos públicos o códigos de error', () => {
  const { post, tablas, ocupado, fallarDetalle, negar } = simularPost();
  assert.equal(post({}).intento, 1);
  const segundo = post({ nombre: '=luma vale' });
  assert.equal(segundo.intento, 2);
  assert.equal(segundo.nota, 67);
  assert.equal(segundo.aprobado, false);
  assert.equal(segundo.falladas[0].correcta, null);
  assert.equal(segundo.falladas[0].explicacion, null);
  assert.equal('detalle' in segundo, false);
  assert.equal(tablas.Resultados[0].nombre, "'=Lúma   Vale");
  assert.equal(tablas.Resultados[0].falladas, 'X02');
  assert.deepEqual(tablas.Detalle.map(fila => fila.acierto), [1, 0, 1, 1, 0, 1]);
  for (const [cambios, error] of [
    [{ codigo: ['F8M3-Q2Z7'] }, 'codigo_invalido'],
    [{ nombre: ' Q ' }, 'nombre_invalido'], [{ nombre: 'x'.repeat(41) }, 'nombre_invalido'],
    [{ respuestas: {} }, 'respuestas_invalidas'],
  ]) assert.deepEqual(post(cambios), { ok: false, error });
  fallarDetalle();
  assert.deepEqual(post({}), { ok: false, error: 'error_interno' });
  negar();
  assert.deepEqual(post({}), { ok: false, error: 'error_interno' });
  assert.equal(ocupado(), false);
  assert.equal(tablas.Resultados.length, 2);
  assert.equal(tablas.Detalle.length, 6);
});

test('publica todos los tipos y usa texto para tipos ausentes o desconocidos', () => {
  const tipos = ['texto', 'pasos', 'acronimo', 'dialogo', 'guion', 'positivo', 'negativo',
    'cifras', 'ciclo', 'nota', 'tabla'];
  const tablas = crearTablas();
  tablas.Contenido = [...tipos, undefined, '', 'otro'].map(tipo => ({ tipo, texto: 'Sample' }));
  tablas.Contenido.push({ tipo: 'tabla' });
  assert.deepEqual(publicar(tablas).contenido.map(fila => fila.tipo), [...tipos, 'texto', 'texto', 'texto']);
});

test('migra Contenido una sola vez aunque las columnas estén reordenadas', () => {
  const filas = [['texto', 'titulo', 'seccion'], ['First line', 'Opening', 'Welcome']];
  const hoja = {
    getLastColumn: () => filas[0].length,
    getRange: (fila, columna) => ({
      getValues: () => [filas[0]],
      setValue: valor => { filas[fila - 1][columna - 1] = valor; },
    }),
    insertColumnAfter: columna => filas.forEach(fila => fila.splice(columna, 0, '')),
  };
  const migrar = runInNewContext(codigoFuente + '\nasegurarTipoContenido_');
  migrar(hoja);
  migrar(hoja);
  assert.deepEqual(filas, [['texto', 'titulo', 'tipo', 'seccion'], ['First line', 'Opening', '', 'Welcome']]);
});

test('mide el cuerpo del POST en bytes UTF-8', () => {
  const { post, tablas } = simularPost();
  assert.deepEqual(post({ extra: 'á'.repeat(10240) }), { ok: false, error: 'respuestas_invalidas' });
  assert.equal(tablas.Resultados.length, 0);
});

test('valida el objeto, todas sus letras y el número de claves antes de escribir', () => {
  const extras = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [i, 'A']));
  for (const respuestas of [null, [], 'A', { ...respuestasExamen, otro: 'a' },
    { ...respuestasExamen, ...extras, otro: 'D' }]) {
    const { post, tablas } = simularPost();
    assert.deepEqual(post({ respuestas }), { ok: false, error: 'respuestas_invalidas' });
    assert.equal(tablas.Resultados.length, 0);
  }
  assert.equal(simularPost().post({ respuestas: { ...respuestasExamen, ...extras } }).ok, true);
});

test('el sexto envío de la persona espera hasta que venza el primero', () => {
  const { post, tablas, avanzar } = simularPost();
  assert.equal(post({}).ok, true);
  avanzar(1000);
  for (let i = 0; i < 4; i++) assert.equal(post({}).ok, true);
  avanzar(598999);
  assert.deepEqual(post({ nombre: '=luma vale', codigo: ' F8M3-Q2Z7 ' }),
    { ok: false, error: 'demasiados_intentos' });
  assert.equal(tablas.Resultados.length, 5);
  assert.equal(tablas.Detalle.length, 15);
  avanzar(1);
  assert.equal(post({}).intento, 6);
  assert.equal(post({}).error, 'demasiados_intentos');
});

test('guarda el nombre que empieza con = como texto en ambas pestañas', () => {
  const { post, tablas } = simularPost();
  assert.equal(post({ nombre: '=1+1' }).ok, true);
  for (const fila of [...tablas.Resultados, ...tablas.Detalle]) assert.equal(fila.nombre, "'=1+1");
});

test('el límite global de POST cuenta también los códigos inválidos y cambia cada minuto', () => {
  const { post, avanzar, tablas } = simularPost();
  for (let i = 0; i < 60; i++) assert.equal(post({ codigo: '?' }).error, 'codigo_invalido');
  assert.deepEqual(post({}), { ok: false, error: 'demasiados_intentos' });
  assert.equal(tablas.Resultados.length, 0);
  avanzar(60000);
  assert.equal(post({}).ok, true);
});

// Intento idempotente: el navegador repite el mismo id_intento en cada "Try again".
const preguntasCuatro = ['X01', 'X02', 'X03', 'X04'].map(id => ({ ...ejemplos.Preguntas, id }));
const respuestasCuatro = { X01: 'A', X02: 'B', X03: 'A', X04: 'A' };
const idA = '3f2b8c1e-5d4a-4b7e-9c2f-1a6d8e0b7c41';
const idB = '9a1c4e7f-2b3d-4c5e-8f6a-0b1c2d3e4f5a';

// Lo que cuenta Resumen: filas de Detalle con id_pregunta (QUERY ... where E <> '').
const respuestasEnResumen = tablas => tablas.Detalle.filter(fila => fila.id_pregunta !== '').length;

function simularCuatro() {
  const simulacion = simularPost({ preguntas: preguntasCuatro });
  const enviarCuatro = cambios => simulacion.post({ respuestas: respuestasCuatro, ...cambios });
  return { ...simulacion, enviarCuatro };
}

test('reenviar el mismo intento devuelve el mismo resultado y no duplica filas', () => {
  const { enviarCuatro, tablas } = simularCuatro();
  const primero = enviarCuatro({ id_intento: idA });
  assert.equal(primero.ok, true);
  assert.equal(primero.intento, 1);
  // El navegador perdió la respuesta y pulsa "Try again" varias veces: no gasta el cupo de 5.
  for (let i = 0; i < 6; i++) assert.deepEqual(enviarCuatro({ id_intento: idA }), primero);
  assert.equal(tablas.Resultados.length, 1);
  assert.equal(tablas.Detalle.length, 4);
  assert.equal(respuestasEnResumen(tablas), 4);
  assert.ok(tablas.Detalle.every(fila => fila.id_intento === idA));
});

test('un fallo a mitad de la escritura y su reintento dejan 1 resultado y 4 respuestas', () => {
  const { enviarCuatro, tablas, fallarResultados, fallarLimpieza } = simularCuatro();
  // Detalle se escribe, Resultados falla y la limpieza compensatoria también falla.
  fallarResultados();
  fallarLimpieza(true);
  assert.deepEqual(enviarCuatro({ id_intento: idA }), { ok: false, error: 'error_interno' });
  assert.equal(tablas.Resultados.length, 0);
  assert.equal(tablas.Detalle.length, 4);
  fallarLimpieza(false);
  const reintento = enviarCuatro({ id_intento: idA });
  assert.equal(reintento.ok, true);
  assert.equal(reintento.intento, 1);
  assert.equal(tablas.Resultados.length, 1);
  assert.equal(tablas.Detalle.length, 4);
  assert.equal(respuestasEnResumen(tablas), 4);
  assert.deepEqual(enviarCuatro({ id_intento: idA }), reintento);
});

test('borra el Detalle huérfano aunque otras personas hayan escrito después', () => {
  const { enviarCuatro, tablas, fallarResultados, fallarLimpieza } = simularCuatro();
  fallarResultados();
  fallarLimpieza(true);
  assert.equal(enviarCuatro({ id_intento: idA }).error, 'error_interno');
  assert.equal(tablas.Detalle.length, 4);
  fallarLimpieza(false);
  assert.equal(enviarCuatro({ id_intento: idB, nombre: 'Orin Pell' }).ok, true);
  assert.equal(enviarCuatro({ id_intento: idA }).ok, true);
  assert.equal(tablas.Resultados.length, 2);
  assert.equal(tablas.Detalle.filter(fila => fila.id_intento === idA).length, 4);
  assert.equal(respuestasEnResumen(tablas), 8);
});

test('el mismo id con otras respuestas o de otra persona es un conflicto sin datos guardados', () => {
  const { enviarCuatro, tablas } = simularCuatro();
  assert.equal(enviarCuatro({ id_intento: idA }).ok, true);
  for (const cambios of [
    { respuestas: { ...respuestasCuatro, X04: 'B' } },
    { nombre: 'Orin Pell' },
    { codigo: 'otro-codigo' },
  ]) {
    assert.deepEqual(enviarCuatro({ id_intento: idA, ...cambios }), { ok: false, error: 'conflicto_intento' });
  }
  assert.equal(tablas.Resultados.length, 1);
  assert.equal(tablas.Detalle.length, 4);
  const nuevo = enviarCuatro({ id_intento: idB, respuestas: { ...respuestasCuatro, X02: 'A' } });
  assert.equal(nuevo.intento, 2);
  assert.equal(nuevo.nota, 100);
  assert.equal(tablas.Resultados.length, 2);
  assert.equal(respuestasEnResumen(tablas), 8);
});

test('el recibo sigue disponible aunque luego cambie el código de la semana', () => {
  const { enviarCuatro, hojas } = simularCuatro();
  const primero = enviarCuatro({ id_intento: idA });
  const fila = hojas.Config.celdas.find(([clave]) => clave === 'codigo_semana');
  fila[1] = 'N3W1-C0D3';
  assert.deepEqual(enviarCuatro({ id_intento: idA }), primero);
  assert.equal(enviarCuatro({ id_intento: idB }).error, 'codigo_invalido');
});

test('rechaza un id_intento con formato inválido sin escribir', () => {
  const { enviarCuatro, tablas } = simularCuatro();
  for (const id_intento of ['', 'abc', 42, null, idA + 'x']) {
    assert.deepEqual(enviarCuatro({ id_intento }), { ok: false, error: 'respuestas_invalidas' });
  }
  assert.equal(tablas.Resultados.length, 0);
});

test('un libro existente gana las columnas nuevas al final y sigue aceptando envíos sin id', () => {
  const { enviarCuatro, hojas, tablas } = simularCuatro();
  hojas.Resultados.celdas.push(['1', 'Old Name', 'fecha', 'F8M3-Q2Z7', 50, 2, 4, false, 30, 'X02']);
  const antes = hojas.Detalle.celdas[0].slice();
  assert.equal(enviarCuatro({}).intento, 1);
  assert.equal(enviarCuatro({ id_intento: idA }).intento, 2);
  assert.deepEqual(hojas.Detalle.celdas[0], [...antes, 'id_intento', 'persona', 'pregunta_texto',
    'respuesta_texto', 'correcta_texto', 'seccion', 'version']);
  assert.deepEqual(hojas.Resultados.celdas[0].slice(-5), ['id_intento', 'huella', 'recibo', 'persona', 'version']);
  assert.equal(tablas.Resultados[1].persona, tablas.Resultados[2].persona);
  assert.match(tablas.Detalle.at(-1).version, /^[\w-]{22}$/);
  assert.equal(hojas.Resultados.celdas[0].filter(c => c === 'id_intento').length, 1);
  assert.equal(tablas.Resultados[0].nombre, 'Old Name');
  assert.equal(tablas.Resultados[1].id_intento, '');
  assert.equal(tablas.Resultados.length, 3);
});

test('Contenido publica el ícono de sección y acepta el bloque calculadora', () => {
  const tablas = crearTablas();
  Object.assign(tablas.Contenido[0], { icono: ' clock ', tipo: 'calculadora', texto: 'Rent\nFood' });
  const [fila] = publicar(tablas).contenido;
  assert.equal(fila.icono, 'clock');
  assert.equal(fila.tipo, 'calculadora');
});

test('Contenido acepta los bloques de práctica', () => {
  const tipos = ['tarjetas', 'clasificar', 'ordenar', 'escenario', 'revelar', 'buscador', 'embudo', 'impulso', 'semana'];
  for (const tipo of tipos) {
    const tablas = crearTablas();
    Object.assign(tablas.Contenido[0], { tipo, texto: 'A | B' });
    assert.equal(publicar(tablas).contenido[0].tipo, tipo);
  }
});

test('con ids repetidos vale solo la primera pregunta, en el GET y al calificar', () => {
  const repetidas = [
    { ...ejemplos.Preguntas, id: 'X01' },
    { ...ejemplos.Preguntas, id: ' X01 ', pregunta: 'Duplicate question?', a: 'Yes', b: 'No', correcta: 'B' },
    { ...ejemplos.Preguntas, id: 'X02' },
  ];
  const publicadas = publicar({ ...crearTablas(), Preguntas: repetidas }).preguntas;
  assert.deepEqual(publicadas.map(({ id, pregunta }) => [id, pregunta]),
    [['X01', 'How much data is included?'], ['X02', 'How much data is included?']]);
  const resultado = gradeExam(repetidas, { X01: 'A', X02: 'A' }, { nota_minima: 80, mostrar_respuestas: 'SI', hoy });
  assert.equal(resultado.total, 2);
  assert.equal(resultado.correctas, 2);
  assert.equal(resultado.nota, 100);
});

const { notaMinima_, problemasExamen_, formulasResumen_ } = runInNewContext(
  codigoFuente + '\n({ notaMinima_, problemasExamen_, formulasResumen_ });'
);

test('la nota mínima acepta 80, "80%" y 0,8, y rechaza valores fuera de 1 a 100', () => {
  for (const valor of [80, '80', ' 80 ', '80%', 0.8, '0.8', 80.0]) assert.equal(notaMinima_(valor), 80);
  assert.equal(notaMinima_(1), 100);
  assert.equal(notaMinima_(100), 100);
  for (const valor of [-1, 0, 101, 250, '', 'ochenta', null, undefined, '80 %%']) {
    assert.equal(notaMinima_(valor), null, String(valor));
  }
});

test('con una mínima inválida nadie aprueba por error: el examen no está disponible', () => {
  for (const nota_minima of [-1, 0, 150, '']) {
    const resultado = gradeExam(preguntasExamen, { X01: 'B', X02: 'B', X03: 'B' },
      { nota_minima, mostrar_respuestas: 'NO', hoy });
    assert.deepEqual(JSON.parse(JSON.stringify(resultado)), { ok: false, error: 'examen_no_disponible' });
  }
  // 0,8 (celda con formato de porcentaje) se lee como 80: 2 de 3 (67) no aprueba.
  const conPorcentaje = gradeExam(preguntasExamen, { X01: 'A', X02: 'A', X03: 'B' },
    { nota_minima: 0.8, mostrar_respuestas: 'NO', hoy });
  assert.equal(conPorcentaje.nota, 67);
  assert.equal(conPorcentaje.nota_minima, 80);
  assert.equal(conPorcentaje.aprobado, false);
});

test('una clave sin texto deja el examen no disponible desde el GET, antes de empezar', () => {
  const tablas = crearTablas();
  tablas.Preguntas.push({ ...ejemplos.Preguntas, id: 'X02', correcta: 'C' });
  const respuesta = publicar(tablas);
  assert.equal(respuesta.examen_disponible, false);
  assert.deepEqual(respuesta.preguntas, []);
  assert.ok(respuesta.contenido.length > 0, 'el material sigue disponible');
  assert.doesNotMatch(JSON.stringify(respuesta), /X02|correcta/);
  const problemas = problemasExamen_(tablas.Preguntas, config, hoy);
  assert.equal(problemas.length, 1);
  assert.match(problemas[0], /X02/);
  assert.equal(gradeExam(tablas.Preguntas, { X01: 'A', X02: 'A' },
    { ...config, hoy }).error, 'examen_no_disponible');
});

test('el Resumen agrupa por encabezado aunque las columnas de Detalle estén reordenadas', () => {
  const normal = formulasResumen_('fecha codigo nombre intento id_pregunta tema respuesta correcta acierto id_intento'.split(' '));
  assert.match(normal.A1, /select E, F, count\(I\), avg\(I\)/);
  assert.match(normal.A1, /'Answers'!A:J/);
  const movidas = formulasResumen_('intento nombre fecha codigo tema id_pregunta acierto respuesta correcta'.split(' '));
  assert.match(movidas.A1, /select F, E, count\(G\), avg\(G\) where F <> '' group by F, E/);
  assert.match(movidas.F1, /select E, count\(G\)/);
  assert.match(movidas.A1, /COUNT\('Answers'!G2:G\)/);
});

test('una pregunta activa sin b, enunciado o id deja el examen no disponible, no lo achica', () => {
  for (const campo of ['b', 'pregunta', 'id']) {
    const tablas = crearTablas();
    tablas.Preguntas.push({ ...ejemplos.Preguntas, id: 'X02', [campo]: '' });
    const respuesta = publicar(tablas);
    assert.equal(respuesta.examen_disponible, false, campo);
    assert.deepEqual(respuesta.preguntas, [], campo);
    const problemas = problemasExamen_(tablas.Preguntas, config, hoy);
    assert.equal(problemas.length, 1, campo);
    assert.match(problemas[0], new RegExp('Questions row 3.*' + (campo === 'pregunta' ? 'question' : campo)), campo);
    assert.equal(gradeExam(tablas.Preguntas, { X01: 'A' }, { ...config, hoy }).error, 'examen_no_disponible', campo);
  }
  // Una fila inactiva o vencida incompleta no molesta.
  const tablas = crearTablas();
  tablas.Preguntas.push({ ...ejemplos.Preguntas, id: 'X03', b: '', activa: 'NO' });
  assert.equal(publicar(tablas).examen_disponible, true);
});

test('la nota mínima distingue porcentajes de fracciones y rechaza formatos raros', () => {
  assert.equal(notaMinima_('1%'), 1);
  assert.equal(notaMinima_('0,8'), 80);
  assert.equal(notaMinima_('80,5%'), 80.5);
  for (const valor of ['0x50', '1e2', '80 puntos', '%80', '0%']) assert.equal(notaMinima_(valor), null, valor);
});

test('acepta YES como SI y rechaza mínimas por debajo de 1 %', () => {
  const tablas = crearTablas();
  tablas.Preguntas[0].activa = ' Yes ';
  assert.equal(publicar(tablas).preguntas.length, 1);
  const resultado = gradeExam(preguntasExamen, { X01: 'B', X02: 'A', X03: 'A' }, { nota_minima: 80, mostrar_respuestas: 'YES', hoy });
  assert.equal(resultado.falladas[0].correcta, '9 GB');
  for (const valor of ['0.5%', 0.005, '0,5%']) assert.equal(notaMinima_(valor), null, String(valor));
  assert.equal(notaMinima_('1%'), 1);
});

test('un banco editado mientras alguien presenta no se califica: pide recargar', () => {
  const { post, tablas, hojas } = simularPost();
  const primero = post({ version: 'version-vieja-0000000' });
  assert.deepEqual(primero, { ok: false, error: 'examen_cambiado' });
  assert.equal(tablas.Resultados.length, 0);
  // Sin versión (página anterior a este cambio) se sigue aceptando; con la actual, también.
  const sinVersion = post({});
  assert.equal(sinVersion.ok, true);
  const actual = tablas.Resultados[0].version;
  assert.equal(post({ version: actual }).ok, true);
  // Cambiar una opción cambia la versión.
  hojas.Preguntas.celdas[1][hojas.Preguntas.celdas[0].indexOf('a')] = 'Another option';
  assert.equal(post({ version: actual }).error, 'examen_cambiado');
});

test('max_intentos corta en el intento siguiente sin escribir; vacío no tiene límite', () => {
  const { post, tablas } = simularPost({ configExtra: { max_intentos: ' 2 ' } });
  const primero = post({});
  assert.equal(primero.ok, true);
  assert.equal(primero.max_intentos, 2);
  assert.equal(post({}).intento, 2);
  assert.deepEqual(post({}), { ok: false, error: 'sin_intentos', max_intentos: 2 });
  assert.equal(tablas.Resultados.length, 2);
  // Sin la opción (o con un valor raro) todo sigue como antes: el recibo no trae max_intentos.
  for (const valor of [undefined, '', '0', 'two', '2.5']) {
    const otro = simularPost({ configExtra: valor === undefined ? {} : { max_intentos: valor } });
    const recibo = otro.post({});
    assert.equal(recibo.ok, true, String(valor));
    assert.equal('max_intentos' in recibo, false, String(valor));
  }
});

test('el GET publica mezclar_opciones y max_intentos solo cuando cambian lo de siempre', () => {
  const base = JSON.parse(JSON.stringify(construirContenidoPublico_(crearTablas(), config, hoy)));
  assert.equal('mezclar_opciones' in base, false);
  assert.equal('max_intentos' in base, false);
  const otro = JSON.parse(JSON.stringify(construirContenidoPublico_(crearTablas(),
    { ...config, mezclar_opciones: ' no ', max_intentos: '3' }, hoy)));
  assert.equal(otro.mezclar_opciones, false);
  assert.equal(otro.max_intentos, 3);
});

test('un error del servidor queda en Errores sin el nombre, el código ni las respuestas', () => {
  const { post, errores, fallarDetalle, fallarLimpieza } = simularPost();
  fallarDetalle();
  fallarLimpieza(true);
  assert.deepEqual(post({ id_intento: '3f2b8c1e-5d4a-4b7e-9c2f-1a6d8e0b7c41' }), { ok: false, error: 'error_interno' });
  const [fila] = errores();
  assert.equal(fila.donde, 'post');
  assert.match(fila.error, /^Error: /);
  assert.doesNotMatch(JSON.stringify(errores()), /Lúma|F8M3|X01|"A"/i);
});

test('sin bloqueo, el error espera y se escribe con el siguiente envío que sí lo consigue', () => {
  const { post, errores, negar, permitir } = simularPost();
  negar();
  assert.equal(post({}).error, 'error_interno');
  assert.equal(errores().length, 0);
  permitir();
  assert.equal(post({}).ok, true);
  assert.deepEqual(errores().map(fila => fila.donde), ['post']);
  assert.match(errores()[0].error, /bloqueo privado/);
  // Ya escrito: el siguiente envío no lo repite.
  assert.equal(post({}).ok, true);
  assert.equal(errores().length, 1);
});

test('el GET guarda el material en caché y lo arma de nuevo tras una edición', () => {
  const tablas = crearTablas();
  let lecturas = 0;
  const libro = {
    getSpreadsheetTimeZone: () => 'America/New_York',
    getSheetByName(nombre) {
      if (nombre !== 'Config' && !tablas[nombre]) return null;
      if (nombre !== 'Config') lecturas++;
      const filas = nombre === 'Config'
        ? Object.entries(config).map(([clave, valor]) => ({ clave, valor }))
        : tablas[nombre];
      const columnas = Object.keys(filas[0]);
      const valores = [columnas, ...filas.map(fila => columnas.map(columna => fila[columna]))];
      return { getDataRange: () => ({ getValues: () => valores }) };
    },
  };
  const propiedades = simularPropiedades();
  const { doGet, invalidarMaterial_ } = runInNewContext(codigoFuente + '\n({ doGet, invalidarMaterial_ });', {
    PropertiesService: propiedades,
    CacheService: simularCache(),
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => libro },
    Session: { getScriptTimeZone: () => 'America/New_York' },
    Utilities: {
      formatDate: () => hoy, computeHmacSha256Signature: firmaHmac, getUuid: () => 'uuid-de-prueba',
      base64EncodeWebSafe: bytes => bytes.toString('base64url'), Charset: { UTF_8: 'utf8' },
    },
    ContentService: { createTextOutput: texto => ({ setMimeType: () => texto }), MimeType: { JSON: 'json' } },
  });
  // Un material grande se parte en trozos y vuelve idéntico.
  tablas.Contenido = Array.from({ length: 400 }, (_, i) => ({ ...ejemplos.Contenido, titulo: 'Línea ' + i + ' '.repeat(5) + 'ñ'.repeat(150) }));
  const primero = doGet({ parameter: { codigo: config.codigo_semana } });
  assert.ok(primero.length > 50000);
  const leidas = lecturas;
  assert.equal(doGet({ parameter: { codigo: config.codigo_semana } }), primero);
  assert.equal(lecturas, leidas);
  // El código se sigue revisando aunque el material esté en caché.
  assert.equal(JSON.parse(doGet({ parameter: { codigo: 'otro' } })).error, 'codigo_invalido');
  // Una edición cambia la generación: el siguiente GET lee el Sheet y ve el cambio.
  tablas.Contenido = [{ ...ejemplos.Contenido, titulo: 'Nuevo' }];
  invalidarMaterial_();
  const nuevo = JSON.parse(doGet({ parameter: { codigo: config.codigo_semana } }));
  assert.equal(nuevo.contenido[0].titulo, 'Nuevo');
  assert.ok(lecturas > leidas);
});

test('un examen_cambiado invalida el material en caché', () => {
  const { post, generacion } = simularPost();
  assert.equal(post({}).ok, true);
  assert.equal(generacion(), null);
  assert.equal(post({ version: 'version-vieja-0000000' }).error, 'examen_cambiado');
  assert.ok(generacion());
});

test('un Sheet en inglés (pestañas, columnas, claves y tipos) publica lo mismo que uno en español', () => {
  const contexto = runInNewContext(codigoFuente + '\n({ PESTANAS, COLUMNAS_EN, CLAVES_CONFIG_EN, TIPOS_EN });', {});
  const armar = ingles => {
    const tablas = crearTablas();
    tablas.Contenido[0] = { ...tablas.Contenido[0], tipo: 'tarjetas', texto: 'S | Smile | Contagious.' };
    const traducir = nombre => ingles ? contexto.COLUMNAS_EN[nombre] || nombre : nombre;
    const libro = {
      getSpreadsheetTimeZone: () => 'America/New_York',
      getSheetByName(pestana) {
        const nombre = ingles
          ? Object.keys(contexto.PESTANAS).find(interno => contexto.PESTANAS[interno] === pestana)
          : pestana;
        if (!nombre || (nombre !== 'Config' && !tablas[nombre])) return null;
        const filas = nombre === 'Config'
          ? Object.entries(config).map(([clave, valor]) => ({ clave: ingles ? contexto.CLAVES_CONFIG_EN[clave] || clave : clave, valor }))
          : tablas[nombre].map(fila => ingles && 'tipo' in fila ? { ...fila, tipo: contexto.TIPOS_EN[fila.tipo] || fila.tipo } : fila);
        const columnas = Object.keys(filas[0]);
        const valores = [columnas.map(traducir), ...filas.map(fila => columnas.map(columna => fila[columna]))];
        return { getDataRange: () => ({ getValues: () => valores }) };
      },
    };
    const { doGet } = runInNewContext(codigoFuente + '\n({ doGet });', {
      PropertiesService: simularPropiedades(),
      CacheService: simularCache(),
      LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
      SpreadsheetApp: { getActiveSpreadsheet: () => libro },
      Session: { getScriptTimeZone: () => 'America/New_York' },
      Utilities: {
        formatDate: () => hoy, computeHmacSha256Signature: firmaHmac, getUuid: () => 'uuid-de-prueba',
        base64EncodeWebSafe: bytes => bytes.toString('base64url'), Charset: { UTF_8: 'utf8' },
      },
      ContentService: { createTextOutput: texto => ({ setMimeType: () => texto }), MimeType: { JSON: 'json' } },
    });
    return JSON.parse(doGet({ parameter: { codigo: config.codigo_semana } }));
  };
  const espanol = armar(false);
  const ingles = armar(true);
  assert.equal(espanol.ok, true);
  assert.ok(espanol.contenido.some(bloque => bloque.tipo === 'tarjetas'));
  // La versión del examen usa una clave al azar por entorno: se compara todo lo demás.
  delete espanol.version;
  delete ingles.version;
  assert.deepEqual(ingles, espanol);
});
