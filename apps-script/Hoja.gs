// Organización de la hoja para los team leads. Todo lo que ellos leen va en inglés.
// prepararHoja() se puede repetir: rehace las pestañas de lectura, las listas, las notas y las
// protecciones sin tocar el contenido ni los resultados. Usa funciones de Code.gs
// (setup, encabezados_, letraColumna_, revisarExamen, leerConfig_, notaMinima_).

const PANEL = { inicio: 'Home', personas: 'People', vendedor: 'Rep review', reporte: 'Question report', guia: 'Block guide' };
const DESCRIPCION_PROTECCION = 'Training:';
const SEMANA_ACTUAL = 'This week';
const TODAS_LAS_SEMANAS = 'All weeks';
// Títulos de sección dentro de las tablas; el formato condicional los reconoce por este texto.
const TITULOS = {
  temas: 'By topic: what the group knows least',
  preguntas: 'By question: lowest first',
  fallos: 'What they missed on their latest attempt',
  temasVendedor: 'By topic: all their attempts',
};
const ENCABEZADOS_TABLA = ['Topic', 'Question'];

// Tipos de bloque como se escriben en Content (en inglés; Code.gs los pasa al nombre interno).
const TIPOS_BLOQUE = Object.values(TIPOS_EN);
const ICONOS = ['hand', 'clock', 'smile', 'smartphone', 'message-circle', 'wind', 'repeat', 'eye',
  'trophy', 'door-open', 'zap', 'trending-up', 'target', 'calculator', 'users', 'party-popper'];

// Notas de cada encabezado: qué va en la columna, en palabras de un team lead.
const NOTAS = {
  Config: {
    clave: 'Setting name. Do not change it.',
    valor: 'Setting value. You can change it.',
  },
  Contenido: {
    orden: 'Order of the block. Lower numbers go first.',
    seccion: 'Section name. Rows with the same name show on the same screen, in order.',
    titulo: 'Optional heading above the block.',
    tipo: 'Kind of block. Pick one from the list. See the "Block guide" tab for how to write each one.',
    texto: 'The content. Its format depends on the type: see the "Block guide" tab.',
    desde: 'Optional. First day this row shows (a date).',
    hasta: 'Optional. Last day this row shows (a date).',
    icono: 'Optional. Icon and illustration for the section. Only on the first row of a section.',
  },
  Preguntas: {
    id: 'Unique code for the question, like A13. Never reuse an old code for a different question.',
    activa: 'YES to use it in the exam, NO to leave it out.',
    tema: 'Topic. Groups the results in "Question report".',
    pregunta: 'The question reps see.',
    a: 'Option A (required).',
    b: 'Option B (required).',
    c: 'Option C (optional).',
    d: 'Option D (optional).',
    correcta: 'Letter of the right answer. That option must have text.',
    explicacion: 'Why it is right. Reps see it after the exam if "show_answers" is YES in Config.',
    desde: 'Optional. First day the question is used.',
    hasta: 'Optional. Last day the question is used.',
    seccion: 'Optional. Section that reviews this topic. Reps get a button to go back to it.',
  },
  Errores: {
    fecha: 'When the error happened.',
    donde: 'get: a rep was loading the training. post: a rep was saving an exam.',
    error: 'Type of error, for the developer. Rep names, codes and answers are never saved here.',
  },
  Resultados: {
    fecha: 'When the exam was sent.', codigo: 'Weekly code used.', nombre: 'Name the rep typed.',
    intento: 'How many times this rep has sent the exam with this code.', nota: 'Score (%).',
    correctas: 'Right answers.', total: 'Questions in the exam.', aprobado: 'TRUE if they passed.',
    duracion_seg: 'Seconds the exam took.', falladas: 'Codes of the questions they missed.',
    persona: 'The name the reports use to group attempts: lowercase, no accents, single spaces.',
  },
  Detalle: {
    persona: 'The name the reports use to group attempts: lowercase, no accents, single spaces.',
    pregunta_texto: 'The question exactly as the rep saw it.',
    respuesta_texto: 'The option the rep picked, as they saw it.',
    correcta_texto: 'The right option at the time of the exam.',
    seccion: 'Section to review for this question, at the time of the exam.',
  },
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Training')
    .addItem('Copy the link for reps', 'mostrarLink')
    .addItem('New weekly code…', 'nuevoCodigoSemana')
    .addItem('Check the exam', 'revisarExamenMenu')
    .addSeparator()
    .addItem('How to write content', 'abrirGuia')
    .addItem('Set up or repair this sheet', 'prepararHoja')
    .addToUi();
}

// ---------- Menú ----------

function valorConfig_(clave) {
  return leerConfig_()[clave];
}

function linkVendedores_() {
  const base = limpiarTexto_(valorConfig_('link'));
  const codigo = limpiarTexto_(valorConfig_('codigo_semana'));
  if (!base || !codigo) return null;
  return base.replace(/[?#].*$/, '') + '?codigo=' + encodeURIComponent(codigo);
}

function mostrarLink() {
  const ui = SpreadsheetApp.getUi();
  const link = linkVendedores_();
  if (!link) {
    ui.alert('Link for reps', 'Add the site link in the Config tab, in the row "link" (without the code).', ui.ButtonSet.OK);
    return;
  }
  const plantilla = HtmlService.createTemplate(
    '<div style="font:14px Arial,sans-serif">' +
    '<p>Send this link to your reps. It already includes this week\'s code.</p>' +
    '<input id="l" readonly value="<?= link ?>" style="width:100%;padding:8px;font-size:14px" onclick="this.select()">' +
    '<p><button onclick="navigator.clipboard.writeText(document.getElementById(\'l\').value).then(function(){document.getElementById(\'m\').textContent=\'Copied.\'})" ' +
    'style="padding:8px 14px;font-size:14px">Copy link</button> <span id="m"></span></p></div>');
  plantilla.link = link;
  ui.showModalDialog(plantilla.evaluate().setWidth(460).setHeight(170), 'Link for reps');
}

// Código de 8 caracteres sin letras que se confunden (O/0, I/1), como "K7Q2-M9XB".
function generarCodigo_() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + Utilities.getUuid(), Utilities.Charset.UTF_8);
  const texto = bytes.slice(0, 8).map(b => letras[(b + 256) % 32]).join('');
  return texto.slice(0, 4) + '-' + texto.slice(4);
}

function nuevoCodigoSemana() {
  const ui = SpreadsheetApp.getUi();
  const respuesta = ui.alert('New weekly code',
    'This replaces this week\'s code. Reps with the old link or code will not be able to enter. ' +
    'Results already sent stay saved. Continue?', ui.ButtonSet.YES_NO);
  if (respuesta !== ui.Button.YES) return;
  const bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(10000);
  try {
    const hoja = hoja_(SpreadsheetApp.getActiveSpreadsheet(), 'Config');
    const [fila] = filasConValor_(hoja, 'clave', 'codigo_semana');
    if (!fila) throw new Error('Config needs a row "weekly_code".');
    hoja.getRange(fila, encabezados_(hoja).indexOf('valor') + 1).setValue(generarCodigo_());
    SpreadsheetApp.flush();
  } finally {
    bloqueo.releaseLock();
  }
  mostrarLink();
}

function revisarExamenMenu() {
  const ui = SpreadsheetApp.getUi();
  const problemas = revisarExamen();
  escribirEstadoExamen_(SpreadsheetApp.getActiveSpreadsheet());
  ui.alert('Check the exam', problemas.length
    ? 'Fix these before reps take the exam:\n\n' + problemas.join('\n')
    : 'The exam is ready.', ui.ButtonSet.OK);
}

function abrirGuia() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PANEL.guia);
  if (hoja) hoja.activate();
  else prepararHoja();
}

// ---------- Fórmulas (texto puro, se prueban sin Sheets) ----------

// Rango de una columna por su nombre interno, desde la fila 2: "'Results'!C2:C".
function columna_(pestana, columnas, nombre) {
  const indice = columnas.indexOf(nombre);
  if (indice < 0) throw new Error(pestana + ' needs a column "' + (COLUMNAS_EN[nombre] || nombre) + '".');
  const letra = letraColumna_(indice + 1);
  return "'" + pestana + "'!" + letra + '2:' + letra;
}

const CODIGO_ACTUAL = 'INDEX(Config!B:B,MATCH("weekly_code",Config!A:A,0))';
const LINK_SITIO = 'IFERROR(INDEX(Config!B:B,MATCH("link",Config!A:A,0)),"")';
// Rep review guarda en H1 la clave del vendedor elegido y en H2:H la lista para elegir.
const CELDA_CLAVE_VENDEDOR = '$H$1';

function formulasPanel_(columnas) {
  const R = nombre => columna_(PESTANAS.Resultados, columnas.Resultados, nombre);
  const D = nombre => columna_(PESTANAS.Detalle, columnas.Detalle, nombre);
  const P = nombre => columna_(PESTANAS.Preguntas, columnas.Preguntas, nombre);
  // Una persona = la columna `persona` que escribe el servidor (sin tildes ni espacios de más).
  // Filas anteriores a esa columna caen al nombre en minúsculas. Siempre dentro de ARRAYFORMULA.
  const clave = H => `IF(${H('persona')}<>"",${H('persona')},LOWER(TRIM(${H('nombre')})))`;
  const KR = clave(R);
  const KD = clave(D);
  const aprobo = `(${R('aprobado')}&""="TRUE")`;
  // Filtro de la semana: con "This week" solo el código actual; con "All weeks", todo.
  // Fuera de FILTER, comparar un rango da un solo valor: por eso estas fórmulas van en ARRAYFORMULA.
  const semana = (columna, selector) => `((${selector}="${TODAS_LAS_SEMANAS}")+(${columna}=${CODIGO_ACTUAL}))*(${columna}<>"")>0`;
  // Textos para leer los informes sin códigos. Primero lo que vio el vendedor (guardado en Detalle);
  // si la fila es anterior a esas columnas, el banco actual.
  const pregunta = i => `IFERROR(INDEX(${P('pregunta')},MATCH(${i},${P('id')},0)),"(question no longer in Questions)")`;
  const opcion = (i, letra) => `IFERROR(INDEX(HSTACK(${P('a')},${P('b')},${P('c')},${P('d')}),MATCH(${i},${P('id')},0),MATCH(${letra},{"A","B","C","D"},0)),${letra})`;
  const seccion = i => `IFERROR(INDEX(${P('seccion')},MATCH(${i},${P('id')},0))&"","")`;
  // El texto más reciente guardado de una pregunta, entre las filas que cumplen `filtro`.
  const textoGuardado = (i, filtro) => `IFERROR(CHOOSEROWS(FILTER(ptx,id=${i},${filtro},ptx<>""),-1),${pregunta(i)})`;
  const esVendedor = K => `(${K}=${CELDA_CLAVE_VENDEDOR})`;
  return {
    codigo: `=${CODIGO_ACTUAL}`,
    link: `=IF(${LINK_SITIO}="","Add the site link in Config (row ""link"")",HYPERLINK(${LINK_SITIO}&"?codigo="&${CODIGO_ACTUAL},${LINK_SITIO}&"?codigo="&${CODIGO_ACTUAL}))`,
    // Si FILTER no encuentra nada da error: IFERROR lo vuelve 0 (COUNTUNIQUE contaría el error como 1).
    presentaron: `=ARRAYFORMULA(IFERROR(ROWS(UNIQUE(FILTER(${KR},${R('codigo')}=${CODIGO_ACTUAL}))),0))`,
    aprobaron: `=ARRAYFORMULA(IFERROR(ROWS(UNIQUE(FILTER(${KR},${R('codigo')}=${CODIGO_ACTUAL},${aprobo}))),0))`,
    faltan: '=B8-B9',
    intentos: `=COUNTIF(${R('codigo')},${CODIGO_ACTUAL})`,
    // Sin datos, cada fórmula devuelve una sola celda con el aviso. Un IFERROR sobre una tabla no
    // sirve para eso: reemplaza celda por celda y repite el aviso o deja huecos. Por eso se cuenta
    // primero (SUMPRODUCT da un solo número) y un IF elige entre el aviso y la tabla.
    dificiles: `=IFERROR(LET(id,${D('id_pregunta')},cod,${D('codigo')},ok,${D('acierto')},ptx,${D('pregunta_texto')},` +
      `n,SUMPRODUCT((cod=${CODIGO_ACTUAL})*(id<>"")),` +
      `u,UNIQUE(FILTER(id,cod=${CODIGO_ACTUAL},id<>"")),` +
      `tasa,MAP(u,LAMBDA(i,AVERAGE(FILTER(ok,id=i,cod=${CODIGO_ACTUAL})))),` +
      `texto,MAP(u,LAMBDA(i,${textoGuardado('i', `cod=${CODIGO_ACTUAL}`)})),` +
      `tema,MAP(u,LAMBDA(i,IFERROR(INDEX(${P('tema')},MATCH(i,${P('id')},0)),""))),` +
      `IF(n=0,"No exams yet this week.",SORTN(HSTACK(texto,tema,tasa),3,0,3,TRUE))),"No exams yet this week.")`,
    personas: `=ARRAYFORMULA(IFERROR(LET(nom,${R('nombre')},cod,${R('codigo')},nota,${R('nota')},ok,${R('aprobado')}&"",f,${R('fecha')},` +
      `sel,${semana(R('codigo'), '$B$2')},` +
      `n,SUMPRODUCT(sel*(nom<>"")),` +
      // Una fila por persona y semana; con "This week" todas comparten el mismo código.
      `clave,${KR}&"|"&cod,` +
      `k,UNIQUE(FILTER(clave,sel,nom<>"")),` +
      `nombre,MAP(k,LAMBDA(x,INDEX(FILTER(nom,clave=x,sel),1))),` +
      `veces,MAP(k,LAMBDA(x,ROWS(FILTER(nom,clave=x,sel)))),` +
      `mejor,MAP(k,LAMBDA(x,MAX(FILTER(nota,clave=x,sel)))),` +
      `paso,MAP(k,LAMBDA(x,IF(OR(FILTER(ok,clave=x,sel)="TRUE"),"Yes","Not yet"))),` +
      `ultima,MAP(k,LAMBDA(x,MAX(FILTER(f,clave=x,sel)))),` +
      `semana,MAP(k,LAMBDA(x,INDEX(FILTER(cod,clave=x,sel),1))),` +
      `IF(n=0,"No one has taken the exam yet.",SORT(HSTACK(nombre,veces,mejor,paso,ultima,semana),5,FALSE))),"No one has taken the exam yet."))`,
    // Una sola tabla por pestaña, de arriba abajo, para que las columnas no se crucen: primero el
    // acierto por tema y debajo cada pregunta (de menor a mayor acierto) con la respuesta
    // equivocada más elegida. Las filas de título y encabezado las colorea un formato condicional.
    reporte: `=ARRAYFORMULA(LET(id,${D('id_pregunta')},cod,${D('codigo')},ok,${D('acierto')},resp,${D('respuesta')},t,${D('tema')},` +
      `ptx,${D('pregunta_texto')},rtx,${D('respuesta_texto')},` +
      `sel,${semana(D('codigo'), '$B$2')},` +
      `n,SUMPRODUCT(sel*(id<>"")),` +
      `elegida,IF(rtx<>"",rtx,resp),` +
      `vacio,{"No answers yet.","","","",""},` +
      `ut,UNIQUE(FILTER(t,sel,t<>"")),` +
      `temas,IF(n=0,vacio,IFERROR(SORT(HSTACK(ut,MAP(ut,LAMBDA(x,ROWS(FILTER(ok,t=x,sel)))),MAP(ut,LAMBDA(x,AVERAGE(FILTER(ok,t=x,sel)))),` +
      `MAKEARRAY(ROWS(ut),2,LAMBDA(r,c,""))),3,TRUE),vacio)),` +
      `u,UNIQUE(FILTER(id,sel,id<>"")),` +
      `preguntas,IF(n=0,vacio,IFERROR(SORT(HSTACK(MAP(u,LAMBDA(i,${textoGuardado('i', 'sel')})),` +
      `MAP(u,LAMBDA(i,ROWS(FILTER(ok,id=i,sel)))),MAP(u,LAMBDA(i,AVERAGE(FILTER(ok,id=i,sel)))),` +
      // Filas viejas guardan solo la letra: se pasa a texto antes de contar, para no partir la cuenta.
      `MAP(u,LAMBDA(i,IFERROR(LET(crudas,FILTER(elegida,id=i,sel,ok=0),` +
      `w,MAP(crudas,LAMBDA(x,IF(REGEXMATCH(x&"","^[A-D]$"),${opcion('i', 'x')},x))),` +
      `l,UNIQUE(w),c,MAP(l,LAMBDA(x,SUM(--(w=x)))),` +
      `INDEX(SORTN(HSTACK(l,c),1,0,2,FALSE),1,1)&" ("&MAX(c)&")"),"None"))),` +
      `MAP(u,LAMBDA(i,IFERROR(INDEX(${P('tema')},MATCH(i,${P('id')},0))&"","")))),3,TRUE),vacio)),` +
      `VSTACK({"${TITULOS.temas}","","","",""},{"Topic","Answers","Correct","",""},temas,{"","","","",""},` +
      `{"${TITULOS.preguntas}","","","",""},{"Question","Answers","Correct","Most picked wrong answer","Topic"},preguntas)))`,
    // Lista para elegir vendedor: los que presentaron en la semana elegida en Rep review (B3).
    vendedorLista: `=ARRAYFORMULA(IFERROR(SORT(UNIQUE(FILTER(TRIM(${R('nombre')}),${semana(R('codigo'), '$B$3')},${R('nombre')}<>""))),""))`,
    // Clave del vendedor elegido: la de su fila en Resultados; si lo escribieron a mano, su nombre en minúsculas.
    vendedorClave: `=IF($B$2="","",ARRAYFORMULA(IFERROR(INDEX(${KR},MATCH(LOWER(TRIM($B$2)),LOWER(TRIM(${R('nombre')})),0)),LOWER(TRIM($B$2)))))`,
    vendedorIntentos: `=IF($B$2="","Pick a rep in B2",ARRAYFORMULA(SUM(${esVendedor(KR)}*(${semana(R('codigo'), '$B$3')}))))`,
    vendedorMejor: `=IF($B$2="","",ARRAYFORMULA(IFERROR(MAX(FILTER(${R('nota')},${esVendedor(KR)},${semana(R('codigo'), '$B$3')}))/100,"-")))`,
    vendedorUltima: `=IF($B$2="","",ARRAYFORMULA(IFERROR(INDEX(SORT(FILTER(HSTACK(${R('fecha')},${R('nota')}),${esVendedor(KR)},${semana(R('codigo'), '$B$3')}),1,FALSE),1,2)/100,"-")))`,
    vendedorPaso: `=IF($B$2="","",ARRAYFORMULA(IFERROR(IF(OR(FILTER(${R('aprobado')}&"",${esVendedor(KR)},${semana(R('codigo'), '$B$3')})="TRUE"),"Yes","Not yet"),"-")))`,
    vendedorDetalle: `=IF($B$2="","",ARRAYFORMULA(LET(` +
      `vacio,{"","","",""},` +
      `ult,SORT(FILTER(HSTACK(${R('fecha')},${R('codigo')},${R('intento')}),${esVendedor(KR)},${semana(R('codigo'), '$B$3')}),1,FALSE),` +
      `c,INDEX(ult,1,2),n,INDEX(ult,1,3),` +
      `m,${esVendedor(KD)}*(${D('codigo')}=c)*(${D('intento')}=n)*(${D('acierto')}=0)>0,` +
      `ids,FILTER(${D('id_pregunta')},m),resp,FILTER(${D('respuesta')},m),cor,FILTER(${D('correcta')},m),` +
      `nf,IFERROR(SUMPRODUCT(m*1),0),` +
      `ptx,FILTER(${D('pregunta_texto')},m),rtx,FILTER(${D('respuesta_texto')},m),` +
      `ctx,FILTER(${D('correcta_texto')},m),stx,FILTER(${D('seccion')},m),` +
      // Sin fallas, FILTER da error: ese error debe llegar al IFERROR y mostrar el mensaje.
      `fallos,IF(nf=0,{"Nothing missed on the latest attempt.","","",""},IFERROR(HSTACK(MAP(ids,ptx,LAMBDA(i,x,IF(ISERROR(i),NA(),IF(x<>"",x,${pregunta('i')})))),` +
      `MAP(ids,resp,rtx,LAMBDA(i,l,x,IF(x<>"",x,${opcion('i', 'l')}))),` +
      `MAP(ids,cor,ctx,LAMBDA(i,l,x,IF(x<>"",x,${opcion('i', 'l')}))),` +
      `MAP(ids,stx,LAMBDA(i,x,IF(x<>"",x,${seccion('i')})))),{"Nothing missed on the latest attempt.","","",""})),` +
      `t,${D('tema')},ok,${D('acierto')},mt,${esVendedor(KD)}*(${semana(D('codigo'), '$B$3')})>0,` +
      `nt,IFERROR(SUMPRODUCT(mt*(t<>"")),0),` +
      `ut,UNIQUE(FILTER(t,mt,t<>"")),` +
      `temas,IF(nt=0,{"No answers yet.","","",""},IFERROR(SORT(HSTACK(ut,MAP(ut,LAMBDA(x,AVERAGE(FILTER(ok,t=x,mt)))),MAP(ut,LAMBDA(x,ROWS(FILTER(ok,t=x,mt)))),` +
      `MAKEARRAY(ROWS(ut),1,LAMBDA(r,k,""))),2,TRUE),{"No answers yet.","","",""})),` +
      `VSTACK({"${TITULOS.fallos}","","",""},{"Question","Their answer","Right answer","Section to review"},fallos,vacio,` +
      `{"${TITULOS.temasVendedor}","","",""},{"Topic","Correct","Answers",""},temas))))`,
  };
}

// Ejemplos de la guía: inventados, uno por tipo de bloque.
const GUIA_BLOQUES = [
  [TIPOS_EN.texto, 'Plain text. A line that starts with "- " is a bullet.', 'Prepare together.\n- Pick a partner\n- Choose roles'],
  [TIPOS_EN.pasos, 'One step per line: title | detail (detail is optional).', 'Listen | Ask one question\nPause'],
  [TIPOS_EN.acronimo, 'One letter per line: letter | word | explanation.', 'A | Ask | Ask permission\nS | Study | Listen for a priority'],
  [TIPOS_EN.dialogo, 'One turn per line: Name: what they say. A line without a name is a stage note.', 'Rep: Is now a good time?\nWait for a reply.\nCustomer: Yes.'],
  [TIPOS_EN.guion, 'A line to say word for word.', 'Would a short trial help?'],
  [TIPOS_EN.positivo, 'Things to do, one per line.', 'Ask permission\nListen first'],
  [TIPOS_EN.negativo, 'Things to avoid, one per line.', 'Interrupt\nAssume agreement'],
  [TIPOS_EN.cifras, 'One number per line: value | label.', '6 | Greetings\n3 | Conversations'],
  [TIPOS_EN.ciclo, 'Steps that repeat, one per line, in order.', 'Role-play\nShare feedback\nSwap roles'],
  [TIPOS_EN.nota, 'A short reminder.', 'Confirm a time together.'],
  [TIPOS_EN.tabla, 'A table: one row per line, headers on the first line, cells separated by " | ".', 'Signal | Next step\nReady | Agree on a trial'],
  [TIPOS_EN.calculadora, 'Break-even calculator. One monthly expense per line. "# 1-4 | 150" is a pay level by customers per week, "# 9+ | 200" the top level, "= text" the condition shown under the table.', 'Rent\nFood\nCar note\n# 1-4 | 150\n# 5+ | 165\n= Only with autopay'],
  [TIPOS_EN.tarjetas, 'Flip cards, one per line: front | title | detail.', "S | Smile | It's contagious."],
  [TIPOS_EN.clasificar, 'Sorting game. First line: the categories. Then one phrase per line: phrase | category.', 'Buying sign | Not interested\nComes outside the door | Buying sign'],
  [TIPOS_EN.ordenar, 'Put in order. The steps in the right order, one per line (title | detail).', "3 yes's\nBuild impulse\nAsk for the business"],
  [TIPOS_EN.escenario, 'Scenario. First line: the situation. Then options: "+ right answer | why" or "- wrong answer | why".', "Prospect: I can't talk now.\n+ Offer to come back | They're busy.\n- Pitch anyway | Burns the bridge."],
  [TIPOS_EN.revelar, 'Practice out loud: lines show one at a time. "Name: text" shows as a chat.', "Rep: Hey, how's it going?\nRep: How many lines do you have?"],
  [TIPOS_EN.buscador, 'Like a table. Reps pick a value of the first column and see its rows; the last column stands out.', 'Customer has | New phone | Price\nPhone K2 | Phone K5 | $4.50'],
  [TIPOS_EN.embudo, 'Funnel: value | stage, one per line. A slider moves the first stage and the rest follow.', '100 | Doors knocked\n2 | Sales'],
  [TIPOS_EN.impulso, 'Yes train: one yes question per line. "= text" is the final message.', 'Do you have your ID on you?\n= Now ask for the business.'],
  [TIPOS_EN.semana, 'Weekly schedule: Day | start | end | note, one day per line, day names in English. "Off" for a day off.', 'Monday | 10:00 AM | 8:00 PM\nSaturday | 10:00 AM | 7:00 PM | Optional\nSunday | Off'],
];

// ---------- Armado ----------

// Reparar no cambia datos: crea lo que falte (sin tocar la zona horaria), escribe solo las celdas
// que de verdad cambian y nunca reemplaza una fórmula por su resultado.
function prepararHoja() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(10000);
  try {
    instalar_(libro);
    asegurarConfig_(hoja_(libro, 'Config'));
    pasarSiAYes_(libro);
    completarPersona_(libro);
    const columnas = Object.fromEntries(['Resultados', 'Detalle', 'Preguntas', 'Contenido']
      .map(nombre => [nombre, encabezados_(hoja_(libro, nombre))]));
    const formulas = formulasPanel_(columnas);
    armarInicio_(libro, formulas);
    armarPersonas_(libro, formulas);
    armarVendedor_(libro, formulas);
    armarReporte_(libro, formulas);
    armarGuia_(libro);
    listasYNotas_(libro);
    ordenarPestanas_(libro);
    proteger_(libro);
    escribirEstadoExamen_(libro);
    programarRevisionDiaria_();
    invalidarMaterial_();
    SpreadsheetApp.flush();
  } finally {
    bloqueo.releaseLock();
  }
  libro.getSheetByName(PANEL.inicio).activate();
}

// ---------- Estado del examen en Home ----------

// Home muestra el mismo diagnóstico que usa el sitio (problemasExamen_), no una cuenta aparte.
// Se actualiza al editar Preguntas o Config, cada madrugada (las vigencias cambian con la fecha)
// y con Training > Check the exam.
function escribirEstadoExamen_(libro) {
  const hoja = libro.getSheetByName(PANEL.inicio);
  if (!hoja) return;
  const zona = libro.getSpreadsheetTimeZone();
  const ahora = new Date();
  const hoy = Utilities.formatDate(ahora, zona, 'yyyy-MM-dd');
  const preguntas = leerConFechas_('Preguntas', zona);
  const config = leerConfig_();
  const problemas = problemasExamen_(preguntas, config, hoy);
  const listas = preguntasActivas_(preguntas, hoy).length;
  const texto = problemas.length
    ? 'Not ready: ' + problemas.length + (problemas.length === 1 ? ' problem' : ' problems') + '. Use Training > Check the exam.'
    : 'Ready: ' + listas + (listas === 1 ? ' question' : ' questions') + ' \u00b7 ' + notaMinima_(config.nota_minima) + '% to pass';
  hoja.getRange('B5').setValue(texto).setFontColor(problemas.length ? '#9B1C2C' : '#0B6B2E');
  hoja.getRange('B6').setValue('Checked ' + Utilities.formatDate(ahora, zona, 'MMM d, h:mm a')).setFontColor('#5B6B7F').setFontWeight('normal');
}

function actualizarEstadoExamen() {
  escribirEstadoExamen_(SpreadsheetApp.getActiveSpreadsheet());
}

// Pestañas que forman el material del sitio: editarlas invalida la caché del GET (Code.gs).
const PESTANAS_MATERIAL = ['Contenido', 'Planes', 'Precios', 'PromosEquipos', 'Descuentos', 'Preguntas', 'Config'];

// Disparador simple: corre solo con cada edición.
function onEdit(e) {
  const pestana = e?.range?.getSheet().getName();
  const nombre = PESTANA_INTERNA[pestana] || pestana;
  if (!PESTANAS_MATERIAL.includes(nombre)) return;
  invalidarMaterial_();
  if (nombre === 'Preguntas' || nombre === 'Config') escribirEstadoExamen_(e.source);
}

// Disparador instalable: insertar o borrar filas no pasa por onEdit, pero sí por onChange.
function alCambiarHoja() {
  invalidarMaterial_();
  escribirEstadoExamen_(SpreadsheetApp.getActiveSpreadsheet());
}

function programarRevisionDiaria_() {
  const funciones = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction());
  if (!funciones.includes('actualizarEstadoExamen')) {
    ScriptApp.newTrigger('actualizarEstadoExamen').timeBased().everyDays(1).atHour(1).create();
  }
  if (!funciones.includes('alCambiarHoja')) {
    ScriptApp.newTrigger('alCambiarHoja').forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onChange().create();
  }
}

// Filas guardadas antes de la columna `persona`: se completa con el mismo cálculo del servidor.
// Solo se escriben celdas vacías; nunca se inventan los textos que no se guardaron.
function completarPersona_(libro) {
  for (const nombre of ['Resultados', 'Detalle']) {
    const hoja = hoja_(libro, nombre);
    const enc = encabezados_(hoja);
    const iNombre = enc.indexOf('nombre');
    const iPersona = enc.indexOf('persona');
    const ultima = hoja.getLastRow();
    if (iNombre < 0 || iPersona < 0 || ultima < 2) continue;
    const nombres = hoja.getRange(2, iNombre + 1, ultima - 1, 1).getValues();
    const rango = hoja.getRange(2, iPersona + 1, ultima - 1, 1);
    const actuales = rango.getValues();
    let cambia = false;
    const nuevos = actuales.map((fila, i) => {
      if (limpiarTexto_(fila[0]) || !limpiarTexto_(nombres[i][0])) return fila;
      cambia = true;
      return [normalizeName(nombres[i][0])];
    });
    if (cambia) rango.setValues(nuevos);
  }
}

function hojaLimpia_(libro, nombre) {
  const hoja = libro.getSheetByName(nombre) || libro.insertSheet(nombre);
  hoja.clear();
  hoja.clearConditionalFormatRules();
  hoja.getRange(1, 1, hoja.getMaxRows(), hoja.getMaxColumns()).clearDataValidations();
  hoja.setHiddenGridlines(true);
  return hoja;
}

function titulo_(hoja, texto, ayuda) {
  hoja.getRange('A1').setValue(texto).setFontSize(20).setFontWeight('bold').setFontColor('#001E42');
  if (ayuda) hoja.getRange('A2').setValue(ayuda).setFontColor('#5B6B7F');
}

function encabezadoTabla_(rango, valores) {
  rango.setValues([valores]).setFontWeight('bold').setBackground('#001E42').setFontColor('#FFFFFF');
}

function asegurarConfig_(hoja) {
  // Claves agregadas después: se crean con el valor que deja todo como antes.
  for (const [clave, valor] of [['link', ''], ['max_intentos', ''], ['mezclar_opciones', 'YES']]) {
    if (!filasConValor_(hoja, 'clave', clave).length) hoja.appendRow([CLAVES_CONFIG_EN[clave] || clave, valor]);
  }
  const ayudas = {
    titulo: 'Title of the training.',
    codigo_semana: 'Code reps type to enter. Change it every week from the menu Training > New weekly code.',
    nota_minima: 'Score to pass, from 1 to 100. Example: 80.',
    mostrar_respuestas: 'YES: after the exam, reps see the right answer to what they missed. NO: they only see what they missed.',
    moneda: 'Currency code for prices, like USD.',
    link: 'Site link without the code, like https://example.github.io/. Used by "Copy the link for reps".',
    max_intentos: 'How many times each rep can take the exam with this week\'s code. Empty: no limit.',
    mezclar_opciones: 'YES: the answer options show in a different order for each rep. NO: always in the order of Questions.',
  };
  const columnas = encabezados_(hoja);
  let ayuda = columnas.indexOf('about') + 1;
  if (!ayuda) {
    ayuda = columnas.length + 1;
    hoja.getRange(1, ayuda).setValue('about');
  }
  const claves = hoja.getRange(2, 1, Math.max(hoja.getLastRow() - 1, 1), 1).getValues().map(fila => claveInterna_(limpiarTexto_(fila[0])));
  claves.forEach((clave, i) => {
    if (ayudas[clave]) hoja.getRange(i + 2, ayuda).setValue(ayudas[clave]).setFontColor('#5B6B7F').setWrap(true);
  });
  hoja.setColumnWidth(ayuda, 420);
  hoja.setColumnWidth(2, 260);
}

// Las listas desplegables muestran YES/NO; el código acepta los dos.
// Solo se reescriben las celdas con el texto SI; las fórmulas y lo demás no se tocan.
function pasarSiAYes_(libro) {
  const cambiar = (hoja, nombreColumna, filas) => {
    const indice = encabezados_(hoja).indexOf(nombreColumna);
    if (indice < 0 || hoja.getLastRow() < 2) return;
    const rango = hoja.getRange(2, indice + 1, hoja.getLastRow() - 1, 1);
    const formulas = rango.getFormulas();
    rango.getValues().forEach((fila, i) => {
      if ((filas && !filas.includes(i + 2)) || formulas[i][0]) return;
      const v = limpiarTexto_(fila[0]).toUpperCase();
      if (v === 'SI' || v === 'SÍ') hoja.getRange(i + 2, indice + 1).setValue('YES');
    });
  };
  cambiar(hoja_(libro, 'Preguntas'), 'activa');
  const config = hoja_(libro, 'Config');
  for (const clave of ['mostrar_respuestas', 'mezclar_opciones']) {
    cambiar(config, 'valor', filasConValor_(config, 'clave', clave));
  }
}

function armarInicio_(libro, f) {
  const hoja = hojaLimpia_(libro, PANEL.inicio);
  titulo_(hoja, 'Training dashboard', 'Updates on its own. Use the Training menu above to change the weekly code or copy the link.');
  const filas = [
    [3, "This week's code", f.codigo],
    [4, 'Link for reps', f.link],
    [8, 'Took the exam', f.presentaron],
    [9, 'Passed', f.aprobaron],
    [10, 'Took it, not passed yet', f.faltan],
    [11, 'Exam attempts', f.intentos],
  ];
  for (const [fila, rotulo, formula] of filas) {
    hoja.getRange(fila, 1).setValue(rotulo).setFontColor('#5B6B7F');
    hoja.getRange(fila, 2).setFormula(formula).setFontWeight('bold');
  }
  // B5 y B6 los escribe escribirEstadoExamen_ con el diagnóstico del servidor.
  hoja.getRange('A5').setValue('Exam').setFontColor('#5B6B7F');
  hoja.getRange('B5').setFontWeight('bold');
  hoja.getRange('B3').setFontSize(16);
  hoja.getRange('B8:B11').setFontSize(16).setHorizontalAlignment('left');
  hoja.getRange('A7').setValue('This week').setFontWeight('bold').setFontSize(13).setFontColor('#001E42');
  hoja.getRange('A13').setValue('Hardest questions this week').setFontWeight('bold').setFontSize(13).setFontColor('#001E42');
  encabezadoTabla_(hoja.getRange('A14:C14'), ['Question', 'Topic', 'Correct']);
  hoja.getRange('A15').setFormula(f.dificiles);
  hoja.getRange('C15:C17').setNumberFormat('0%');
  hoja.getRange('A15:B17').setWrap(true);
  hoja.getRange('A19').setValue('Who passed: "People". What one rep missed: "Rep review". What the group misses, by question and topic: "Question report".').setFontColor('#5B6B7F');
  hoja.setColumnWidth(1, 300);
  hoja.setColumnWidth(2, 360);
  hoja.setColumnWidth(3, 90);
}

function selectorSemana_(hoja, celda = 'B2', rotulo = 'A2') {
  hoja.getRange(rotulo).setValue('Show').setFontColor('#5B6B7F');
  hoja.getRange(celda).setValue(SEMANA_ACTUAL).setFontWeight('bold').setBackground('#EDF3FA')
    .setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList([SEMANA_ACTUAL, TODAS_LAS_SEMANAS], true).setAllowInvalid(false).build());
}

function armarPersonas_(libro, f) {
  const hoja = hojaLimpia_(libro, PANEL.personas);
  titulo_(hoja, 'People');
  selectorSemana_(hoja);
  encabezadoTabla_(hoja.getRange('A4:F4'), ['Name', 'Attempts', 'Best score', 'Passed', 'Last attempt', 'Week code']);
  hoja.getRange('A5').setFormula(f.personas);
  hoja.getRange('C5:C').setNumberFormat('0"%"');
  hoja.getRange('E5:E').setNumberFormat('mmm d, yyyy');
  const rango = hoja.getRange('D5:D');
  hoja.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Yes').setBackground('#E5F3EA').setFontColor('#0B6B2E').setRanges([rango]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Not yet').setBackground('#FFF4D6').setFontColor('#7A4B00').setRanges([rango]).build(),
  ]);
  hoja.setFrozenRows(4);
  [240, 90, 100, 90, 130, 120].forEach((ancho, i) => hoja.setColumnWidth(i + 1, ancho));
}

function rojoBajo_(hoja, rangos) {
  return SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(0.6).setBackground('#FDEBED').setFontColor('#9B1C2C')
    .setRanges(rangos.map(rango => hoja.getRange(rango))).build();
}

// Filas de título (texto azul, negrita) y de encabezado (fondo azul noche) dentro de una tabla
// que sale de una sola fórmula: se reconocen por el texto de la columna A.
function formatoSecciones_(hoja, rango, titulos) {
  const fila = rango.getRow();
  const celda = '$A' + fila;
  const reglaTexto = lista => '=OR(' + lista.map(texto => celda + '="' + texto + '"').join(',') + ')';
  return [
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(reglaTexto(titulos))
      .setFontColor('#001E42').setBold(true).setBackground('#FFFFFF').setRanges([rango]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(reglaTexto(ENCABEZADOS_TABLA))
      .setFontColor('#FFFFFF').setBold(true).setBackground('#001E42').setRanges([rango]).build(),
  ];
}

function armarReporte_(libro, f) {
  const hoja = hojaLimpia_(libro, PANEL.reporte);
  titulo_(hoja, 'Question report');
  selectorSemana_(hoja);
  hoja.getRange('D2').setValue('Red: under 60% right. Worth going over with the group.').setFontColor('#5B6B7F');
  hoja.getRange('A4').setFormula(f.reporte);
  hoja.getRange('A4:E').setWrap(true).setVerticalAlignment('top');
  hoja.getRange('C4:C').setNumberFormat('0%');
  hoja.getRange('B4:C').setHorizontalAlignment('center');
  hoja.setConditionalFormatRules([
    ...formatoSecciones_(hoja, hoja.getRange('A4:E'), [TITULOS.temas, TITULOS.preguntas]),
    rojoBajo_(hoja, ['C4:C']),
  ]);
  hoja.setFrozenRows(2);
  [380, 80, 80, 280, 200].forEach((ancho, i) => hoja.setColumnWidth(i + 1, ancho));
}

function armarVendedor_(libro, f) {
  const hoja = hojaLimpia_(libro, PANEL.vendedor);
  titulo_(hoja, 'Rep review');
  hoja.getRange('A2').setValue('Rep').setFontColor('#5B6B7F');
  // La lista sale de People: los que presentaron en la semana que se ve allí.
  // Columna H (oculta): H1 la clave del vendedor elegido; H2:H la lista según la semana de B3.
  hoja.getRange('H1').setFormula(f.vendedorClave);
  hoja.getRange('H2').setFormula(f.vendedorLista);
  hoja.hideColumns(8);
  hoja.getRange('B2').setBackground('#EDF3FA').setFontWeight('bold')
    .setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInRange(hoja.getRange('H2:H'), true).setAllowInvalid(true)
      .setHelpText('Pick a rep. The list shows who took the exam in the week chosen in B3.').build());
  selectorSemana_(hoja, 'B3', 'A3');
  hoja.getRange('C2').setValue('Pick a rep to see what to go over with them.').setFontColor('#5B6B7F');
  const filas = [[5, 'Attempts', f.vendedorIntentos], [6, 'Best score', f.vendedorMejor], [7, 'Latest score', f.vendedorUltima], [8, 'Passed', f.vendedorPaso]];
  for (const [fila, rotulo, formula] of filas) {
    hoja.getRange(fila, 1).setValue(rotulo).setFontColor('#5B6B7F');
    hoja.getRange(fila, 2).setFormula(formula).setFontWeight('bold').setHorizontalAlignment('left');
  }
  hoja.getRange('B6:B7').setNumberFormat('0%');
  hoja.getRange('A10').setFormula(f.vendedorDetalle);
  hoja.getRange('A10:D').setWrap(true).setVerticalAlignment('top');
  // En la parte por tema, la columna B es el acierto: los textos no cambian con el formato.
  hoja.getRange('B10:B').setNumberFormat('0%');
  const pasa = hoja.getRange('B8');
  hoja.setConditionalFormatRules([
    ...formatoSecciones_(hoja, hoja.getRange('A10:D'), [TITULOS.fallos, TITULOS.temasVendedor]),
    rojoBajo_(hoja, ['B10:B']),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Yes').setBackground('#E5F3EA').setFontColor('#0B6B2E').setRanges([pasa]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Not yet').setBackground('#FFF4D6').setFontColor('#7A4B00').setRanges([pasa]).build(),
  ]);
  hoja.setFrozenRows(3);
  [340, 240, 240, 200].forEach((ancho, i) => hoja.setColumnWidth(i + 1, ancho));
}

function armarGuia_(libro) {
  const hoja = hojaLimpia_(libro, PANEL.guia);
  titulo_(hoja, 'Block guide', 'How to write the "text" cell for each "type" in Content. In a cell, press Ctrl+Enter (Cmd+Enter on Mac) for a new line.');
  encabezadoTabla_(hoja.getRange('A4:C4'), ['type', 'What it shows and how to write it', 'Example (copy it)']);
  hoja.getRange(5, 1, GUIA_BLOQUES.length, 3).setValues(GUIA_BLOQUES).setWrap(true).setVerticalAlignment('top');
  hoja.getRange(5, 1, GUIA_BLOQUES.length, 1).setFontWeight('bold');
  hoja.getRange(5, 3, GUIA_BLOQUES.length, 1).setFontFamily('Roboto Mono').setBackground('#F5F7FA');
  hoja.setFrozenRows(4);
  [110, 420, 360].forEach((ancho, i) => hoja.setColumnWidth(i + 1, ancho));
}

function regla_(lista, ayuda, permitirOtros = false) {
  return SpreadsheetApp.newDataValidation().requireValueInList(lista, true)
    .setAllowInvalid(permitirOtros).setHelpText(ayuda).build();
}

function columnaDatos_(hoja, nombre) {
  const indice = encabezados_(hoja).indexOf(nombre);
  return indice < 0 ? null : hoja.getRange(2, indice + 1, hoja.getMaxRows() - 1, 1);
}

function listasYNotas_(libro) {
  const contenido = hoja_(libro, 'Contenido');
  const preguntas = hoja_(libro, 'Preguntas');
  columnaDatos_(contenido, 'tipo')?.setDataValidation(regla_(TIPOS_BLOQUE, 'Pick a block type. See the "Block guide" tab.'));
  columnaDatos_(contenido, 'icono')?.setDataValidation(regla_(ICONOS, 'Optional. Pick an icon for the section.'));
  columnaDatos_(preguntas, 'activa')?.setDataValidation(regla_(['YES', 'NO'], 'YES to use it in the exam.'));
  columnaDatos_(preguntas, 'correcta')?.setDataValidation(regla_(['A', 'B', 'C', 'D'], 'Letter of the right answer.'));
  const secciones = columnaDatos_(contenido, 'seccion');
  if (secciones) {
    columnaDatos_(preguntas, 'seccion')?.setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInRange(secciones, true).setAllowInvalid(true)
      .setHelpText('Optional. A section name from Content, or Plans and prices, Phone deals, Discounts.').build());
  }
  for (const nombre of ['Contenido', 'Preguntas', 'Planes', 'Precios', 'PromosEquipos', 'Descuentos']) {
    const hoja = hoja_(libro, nombre);
    for (const fecha of ['desde', 'hasta']) {
      columnaDatos_(hoja, fecha)?.setDataValidation(SpreadsheetApp.newDataValidation().requireDate()
        .setAllowInvalid(true).setHelpText('Optional. A date, like 12/31/2026.').build());
    }
  }
  const config = hoja_(libro, 'Config');
  const [filaMostrar] = filasConValor_(config, 'clave', 'mostrar_respuestas');
  if (filaMostrar) config.getRange(filaMostrar, 2).setDataValidation(regla_(['YES', 'NO'], 'YES to show the right answers after the exam.'));
  const [filaMezclar] = filasConValor_(config, 'clave', 'mezclar_opciones');
  if (filaMezclar) config.getRange(filaMezclar, 2).setDataValidation(regla_(['YES', 'NO'], 'YES to show the options in a different order for each rep.'));
  const [filaIntentos] = filasConValor_(config, 'clave', 'max_intentos');
  if (filaIntentos) {
    config.getRange(filaIntentos, 2).setDataValidation(SpreadsheetApp.newDataValidation()
      .requireNumberBetween(1, 99).setAllowInvalid(false)
      .setHelpText('A whole number from 1 to 99, or leave it empty for no limit.').build());
  }

  for (const [nombre, notas] of Object.entries(NOTAS)) {
    const hoja = hoja_(libro, nombre);
    encabezados_(hoja).forEach((columna, i) => {
      if (notas[columna]) hoja.getRange(1, i + 1).setNote(notas[columna]);
    });
    hoja.getRange(1, 1, 1, hoja.getLastColumn()).setFontWeight('bold').setBackground('#EDF3FA');
  }
  // Lectura cómoda: textos largos con salto de línea y columnas más anchas.
  const anchos = { Contenido: { texto: 420, titulo: 200, seccion: 200 }, Preguntas: { pregunta: 320, explicacion: 280 } };
  for (const [nombre, columnas] of Object.entries(anchos)) {
    const hoja = hoja_(libro, nombre);
    const enc = encabezados_(hoja);
    for (const [columna, ancho] of Object.entries(columnas)) {
      const i = enc.indexOf(columna);
      if (i < 0) continue;
      hoja.setColumnWidth(i + 1, ancho);
      hoja.getRange(2, i + 1, hoja.getMaxRows() - 1, 1).setWrap(true);
    }
  }
  // Columnas técnicas: las usa el sitio, no las personas.
  const ocultar = { Resultados: ['id_intento', 'huella', 'recibo', 'version'], Detalle: ['id_intento', 'version'] };
  for (const [nombre, columnas] of Object.entries(ocultar)) {
    const hoja = hoja_(libro, nombre);
    const enc = encabezados_(hoja);
    for (const columna of columnas) if (enc.includes(columna)) hoja.hideColumns(enc.indexOf(columna) + 1);
  }
}

function ordenarPestanas_(libro) {
  const orden = [
    [PANEL.inicio, '#001E42'], [PANEL.personas, '#001E42'], [PANEL.vendedor, '#001E42'], [PANEL.reporte, '#001E42'],
    ['Contenido', '#0057B8'], ['Preguntas', '#0057B8'], ['Planes', '#0057B8'], ['Precios', '#0057B8'],
    ['PromosEquipos', '#0057B8'], ['Descuentos', '#0057B8'], [PANEL.guia, '#009FDB'],
    ['Config', '#5B6B7F'], ['Resultados', '#9AA7B6'], ['Detalle', '#9AA7B6'], ['Resumen', '#9AA7B6'],
    ['Errores', '#9AA7B6'],
  ];
  orden.forEach(([nombre, color], i) => {
    const hoja = hoja_(libro, nombre);
    if (!hoja) return;
    hoja.setTabColor(color);
    libro.setActiveSheet(hoja);
    libro.moveActiveSheet(i + 1);
  });
  // "Question report" reemplaza a Resumen para las personas; Resumen sigue al día por si se necesita.
  hoja_(libro, 'Resumen')?.hideSheet();
}

// Protección con advertencia: no bloquea a nadie, pero pregunta antes de cambiar algo delicado.
function proteger_(libro) {
  for (const hoja of libro.getSheets()) {
    for (const tipo of [SpreadsheetApp.ProtectionType.SHEET, SpreadsheetApp.ProtectionType.RANGE]) {
      for (const proteccion of hoja.getProtections(tipo)) {
        if (String(proteccion.getDescription()).startsWith(DESCRIPCION_PROTECCION)) proteccion.remove();
      }
    }
  }
  const avisar = (objetivo, motivo) => objetivo.protect().setWarningOnly(true).setDescription(DESCRIPCION_PROTECCION + ' ' + motivo);
  // Los datos que escribe el sitio quedan bloqueados de verdad: solo el dueño (y el script, que corre
  // como el dueño) puede cambiarlos. Los team leads los leen en Home, People, Rep review y Question report.
  const yo = Session.getEffectiveUser();
  for (const nombre of ['Resultados', 'Detalle', 'Resumen', 'Errores']) {
    if (!hoja_(libro, nombre)) continue;
    const proteccion = hoja_(libro, nombre).protect()
      .setDescription(DESCRIPCION_PROTECCION + ' the site writes here. Only the owner can edit it.');
    proteccion.addEditor(yo);
    proteccion.removeEditors(proteccion.getEditors().filter(editor => editor.getEmail() !== yo.getEmail()));
    if (proteccion.canDomainEdit()) proteccion.setDomainEdit(false);
  }
  const editables = { [PANEL.personas]: ['B2'], [PANEL.reporte]: ['B2'], [PANEL.vendedor]: ['B2', 'B3'] };
  for (const nombre of [PANEL.inicio, PANEL.personas, PANEL.vendedor, PANEL.reporte, PANEL.guia]) {
    const hoja = libro.getSheetByName(nombre);
    const proteccion = avisar(hoja, 'this tab updates on its own.');
    if (editables[nombre]) proteccion.setUnprotectedRanges(editables[nombre].map(celda => hoja.getRange(celda)));
  }
  for (const nombre of ['Contenido', 'Preguntas', 'Planes', 'Precios', 'PromosEquipos', 'Descuentos']) {
    const hoja = hoja_(libro, nombre);
    avisar(hoja.getRange(1, 1, 1, hoja.getMaxColumns()), 'the site reads these column names. Do not rename them.');
  }
  const config = hoja_(libro, 'Config');
  avisar(config.getRange('A:A'), 'the site reads these setting names. Change only the values in column B.');
}
