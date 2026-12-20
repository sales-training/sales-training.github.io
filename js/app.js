import { elemento, tabla, bloquesContenido, formatoMoneda } from "./bloques.js";
import { icono, colocarIconos, ICONOS_SECCION } from "./iconos.js";
import { lamina } from "./laminas.js";
import { enviarExamen, getContenido } from "./api.js";

const entrada = document.querySelector("#entrada");
const nombre = document.querySelector("#nombre");
const codigo = document.querySelector("#codigo");
const error = document.querySelector("#error");
const boton = entrada.querySelector("button");
const principal = document.querySelector("#app");
const portada = [...principal.children];
const cabecera = document.querySelector(".cabecera");
const identidad = cabecera.querySelector(".identidad");
const inicialesVendedor = identidad.querySelector(".iniciales");
const nombreVendedor = identidad.querySelector("#vendedor");
const volverEntrada = elemento("button", "Not you?", "volver-entrada");
volverEntrada.type = "button";
volverEntrada.hidden = true;
identidad.append(volverEntrada);
// AT&T: en celular, "Contents" y el avance van dentro de la cabecera, en una sola franja fija.
const navegacionGuiada = document.documentElement.dataset.marca === "att";
const ranuraIndice = elemento("div", "", "ranura-indice");
const avanceCabecera = elemento("div", "", "avance-cabecera");
if (navegacionGuiada) {
  identidad.before(ranuraIndice);
  cabecera.append(avanceCabecera);
}
const avisoCarga = elemento("p", "", "aviso-carga");
avisoCarga.setAttribute("role", "status");
boton.after(avisoCarga);
let estado = {};
const progresoAnterior = new Map();
const codigoURL = new URLSearchParams(location.search).get("codigo") || "";
// El código del enlace se usa para rellenar el campo y se quita de la barra de direcciones,
// así no queda en el historial ni en una captura. Queda solo en memoria.
if (codigoURL) {
  const sinCodigo = new URL(location.href);
  sinCodigo.searchParams.delete("codigo");
  history.replaceState(null, "", sinCodigo.pathname + sinCodigo.search + sinCodigo.hash);
}
// Firefox actualiza el relleno nativo sin interpolar su ancho.
const animaProgreso = CSS.supports("selector(::-webkit-progress-value)");
const movimientoReducido = matchMedia("(prefers-reduced-motion: reduce)");
colocarIconos(document);
// El logo de la empresa es opcional: si el archivo no está, la página sigue sin hueco.
for (const logo of document.querySelectorAll("img.logo-empresa")) {
  const ocultar = () => { logo.hidden = true; };
  if (logo.complete && !logo.naturalWidth) ocultar();
  else logo.addEventListener("error", ocultar);
}

// Cada marca recuerda su propio nombre: AT&T y Verizon comparten dominio y almacenamiento.
const claveNombre = "nombre:" + (document.documentElement.dataset.marca || "base");
try {
  localStorage.removeItem("nombre"); // Clave común de versiones anteriores.
  nombre.value = localStorage.getItem(claveNombre) || "";
} catch { /* El almacenamiento es opcional. */ }
codigo.value = codigoURL;

volverEntrada.addEventListener("click", () => {
  cerrarIndice();
  estado = {};
  progresoAnterior.clear();
  try {
    localStorage.removeItem(claveNombre);
    localStorage.removeItem(claveProgreso());
  } catch { /* El almacenamiento es opcional. */ }
  borrarExamen();
  volverEntrada.hidden = cabecera.hidden = true;
  // En un teléfono compartido no queda nada de la sesión anterior en la cabecera.
  ranuraIndice.replaceChildren();
  avanceCabecera.replaceChildren();
  inicialesVendedor.textContent = nombreVendedor.textContent = "";
  nombre.value = "";
  codigo.value = codigoURL;
  principal.className = "portada";
  principal.replaceChildren(...portada);
  window.scrollTo(0, 0);
  nombre.focus();
});

function marcarError(campo, mensaje) {
  mostrarError(error, mensaje);
  campo.setAttribute("aria-invalid", "true");
  campo.setAttribute("aria-describedby", "error");
  campo.focus();
}

function mostrarError(nodo, mensaje) {
  nodo.replaceChildren(icono("alert-circle"), elemento("span", mensaje));
}

function agrupar(filas, campo) {
  const grupos = new Map();
  for (const fila of filas) {
    if (!grupos.has(fila[campo])) grupos.set(fila[campo], []);
    grupos.get(fila[campo]).push(fila);
  }
  return grupos;
}

function conNotas(texto, notas) {
  const contenido = elemento("div");
  if (texto instanceof Node) contenido.append(texto);
  else contenido.textContent = texto;
  if (notas) contenido.append(elemento("span", notas, "rotulo"));
  return contenido;
}

function compararPrecios(producto, precios, moneda) {
  const planes = [...agrupar(precios, "plan").keys()];
  const porLineas = agrupar(precios, "lineas");
  const filas = [];
  for (const lineas of [...porLineas.keys()].sort((a, b) => a - b)) {
    const porPlan = agrupar(porLineas.get(lineas), "plan");
    const fila = [lineas];
    for (const plan of planes) {
      const valores = document.createDocumentFragment();
      for (const tarifa of porPlan.get(plan) || []) {
        valores.append(conNotas(elemento("span", moneda(tarifa.precio), "importe"), tarifa.notas));
      }
      fila.push(valores.childElementCount ? valores : "—");
    }
    filas.push(fila);
  }
  const titulo = producto + " monthly prices";
  const contenedor = elemento("div", "", "comparativa");
  contenedor.tabIndex = 0;
  contenedor.setAttribute("role", "region");
  contenedor.setAttribute("aria-label", titulo);
  contenedor.append(tabla(titulo, ["Lines", ...planes], filas));
  return contenedor;
}

function tablasPlanes(material, moneda) {
  const tablas = document.createDocumentFragment();
  for (const [producto, filas] of agrupar(material.planes, "producto")) {
    tablas.append(tabla(producto, ["Plan", "Includes"],
      filas.map(fila => [fila.plan, conNotas(fila.incluye, fila.notas)])));
  }
  for (const [producto, precios] of agrupar(material.precios, "producto")) {
    tablas.append(compararPrecios(producto, precios, moneda));
  }
  return tablas;
}

function tablaDescuentos(filas) {
  const columnas = ["Offer", "Applies to", "Lines", "Discount"];
  const descuentos = tabla("", columnas,
    filas.map(fila => [fila.nombre, fila.aplica_a, fila.lineas, conNotas(fila.descuento, fila.notas)]));
  descuentos.className = "descuentos";
  for (const fila of descuentos.tBodies[0].rows) {
    for (const celda of Array.from(fila.cells).slice(1)) {
      const etiqueta = elemento("span", columnas[celda.cellIndex], "campo-descuento rotulo");
      etiqueta.setAttribute("aria-hidden", "true");
      celda.prepend(etiqueta);
    }
  }
  return descuentos;
}

function etiquetaEquipo(equipo, ofertas, moneda) {
  ofertas.sort((a, b) => a.mensual - b.mensual || b.descuento - a.descuento);
  const mejor = ofertas[0];
  const tarjeta = elemento("article", "", "etiqueta");
  const precio = elemento("p", moneda(mejor.mensual), "precio");
  precio.append(elemento("small", " /mo"));
  tarjeta.append(elemento("h3", equipo, "equipo"), precio, elemento("p", "with " + mejor.plan, "rotulo"));
  const planes = elemento("dl", "", "planes");
  for (const oferta of ofertas) {
    const fila = elemento("div", "", "fila-plan");
    const nombre = elemento("dt", oferta.plan);
    for (const texto of [oferta.condicion, oferta.notas]) {
      if (texto) nombre.append(elemento("span", texto, "rotulo"));
    }
    const detalle = elemento("dd");
    detalle.append(elemento("strong", moneda(oferta.mensual) + "/mo", "importe"),
      elemento("span", moneda(oferta.descuento) + " off", "rotulo"));
    fila.append(nombre, detalle);
    planes.append(fila);
  }
  tarjeta.append(planes);
  return tarjeta;
}

function ofertasEquipos(promos, moneda) {
  const seccion = document.createDocumentFragment();
  const rotulo = elemento("span", "Trade-in condition", "rotulo");
  rotulo.id = "rotulo-condicion";
  const grupo = elemento("div", "", "condiciones");
  grupo.setAttribute("role", "radiogroup");
  grupo.setAttribute("aria-labelledby", rotulo.id);
  let etiquetas = elemento("div");
  seccion.append(rotulo, grupo, etiquetas);
  const porCondicion = agrupar(promos, "trade_in");
  const condiciones = ["None", "Tier 1", "Tier 2"].filter(valor => porCondicion.has(valor));
  const desconocidas = [...porCondicion.keys()].filter(valor => !condiciones.includes(valor));
  if (desconocidas.length) console.warn("Ofertas omitidas: trade_in debe ser None, Tier 1 o Tier 2.", desconocidas);
  if (!condiciones.length) {
    seccion.replaceChildren(elemento("p", "No phone deals to show right now. Let your team lead know.", "error"));
    return seccion;
  }

  function elegir(condicion, animar = false) {
    for (const boton of grupo.children) {
      const elegido = boton.value === condicion;
      boton.setAttribute("aria-checked", String(elegido));
      boton.tabIndex = elegido ? 0 : -1;
    }
    const nuevas = elemento("div", "", animar ? "cambio-condicion" : "");
    etiquetas.replaceWith(nuevas);
    etiquetas = nuevas;
    for (const [categoria, filas] of agrupar(porCondicion.get(condicion), "categoria")) {
      const cuadricula = elemento("div", "", "cuadricula-equipos");
      const equipos = agrupar(filas, "equipo");
      const cabecera = elemento("div", "", "categoria");
      cabecera.append(elemento("h2", categoria),
        elemento("span", equipos.size + (equipos.size === 1 ? " phone" : " phones"), "rotulo"));
      etiquetas.append(cabecera, cuadricula);
      for (const [equipo, ofertas] of equipos) {
        cuadricula.append(etiquetaEquipo(equipo, ofertas, moneda));
      }
    }
  }

  for (const condicion of condiciones) {
    const boton = elemento("button", "No trade-in", "condicion");
    boton.value = condicion;
    boton.setAttribute("role", "radio");
    if (condicion !== "None") {
      boton.replaceChildren(elemento("span", "Trade-in ", "prefijo-condicion"), elemento("span", condicion));
      boton.setAttribute("aria-label", "Trade-in " + condicion);
    }
    boton.addEventListener("click", () => elegir(condicion, boton.getAttribute("aria-checked") !== "true"));
    grupo.append(boton);
  }
  habilitarFlechas(grupo);
  if (condiciones.length) elegir(condiciones[0]);
  return seccion;
}

function habilitarFlechas(grupo, elegirAlMover = true) {
  grupo.addEventListener("keydown", evento => {
    const pasos = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const paso = pasos[evento.key];
    if (!paso || (!elegirAlMover && escritorio.matches)) return;
    evento.preventDefault();
    const botones = Array.from(grupo.children);
    const indice = botones.indexOf(evento.target);
    const siguiente = botones[(indice + paso + botones.length) % botones.length];
    siguiente.focus();
    if (elegirAlMover) siguiente.click();
  });
}

function crearProgreso(tipo, actual, total) {
  const progreso = document.createDocumentFragment();
  const rotulo = elemento("label", `${tipo} ${actual} of ${total}`, "rotulo");
  rotulo.htmlFor = "avance";
  const avance = elemento("progress", "", "progreso");
  avance.id = "avance";
  avance.max = total;
  const anterior = progresoAnterior.get(tipo) ?? actual;
  progresoAnterior.set(tipo, actual);
  avance.value = actual;
  if (animaProgreso && anterior !== actual && !movimientoReducido.matches) {
    avance.setAttribute("aria-valuenow", String(actual));
    avance.value = anterior;
    requestAnimationFrame(() => {
      if (!avance.isConnected) return;
      avance.getBoundingClientRect(); // Establece el ancho inicial del relleno nativo.
      avance.value = actual;
    });
  }
  progreso.append(rotulo, avance);
  return progreso;
}

function cerrarIndice() {
  document.querySelector(".panel-indice[open]")?.close();
}

const escritorio = matchMedia("(min-width: 1024px)");
escritorio.addEventListener("change", () => {
  if (escritorio.matches) cerrarIndice();
});

// `contenedor` recibe el botón y el panel; `lateral` es donde vive el índice cuando el panel está cerrado.
function prepararIndiceMovil(contenedor, navegacion, lateral = contenedor) {
  const panel = elemento("dialog", "", "panel-indice");
  panel.id = "panel-indice";
  const titulo = elemento("h2", "Contents");
  titulo.id = "titulo-indice";
  panel.setAttribute("aria-labelledby", titulo.id);
  const abrir = elemento("button", "Contents", "abrir-indice");
  abrir.prepend(icono("list"));
  abrir.setAttribute("aria-controls", panel.id);
  abrir.setAttribute("aria-haspopup", "dialog");
  abrir.setAttribute("aria-expanded", "false");
  const cerrar = elemento("button", "", "cerrar-indice");
  cerrar.setAttribute("aria-label", "Close");
  cerrar.append(icono("x"));
  const encabezado = elemento("div", "", "cabecera-indice");
  encabezado.append(titulo, cerrar);
  panel.append(encabezado);
  if (contenedor === lateral) lateral.append(abrir, panel);
  else contenedor.replaceChildren(abrir, panel);
  abrir.addEventListener("click", () => {
    abrir.focus({ preventScroll: true });
    panel.append(navegacion);
    panel.showModal();
    abrir.setAttribute("aria-expanded", "true");
    const actual = navegacion.querySelector("[aria-current]");
    actual.focus({ preventScroll: true });
    actual.scrollIntoView({ block: "nearest" });
  });
  cerrar.addEventListener("click", () => panel.close());
  panel.addEventListener("click", evento => {
    if (evento.target === panel && evento.clientY < panel.getBoundingClientRect().top) panel.close();
  });
  panel.addEventListener("close", () => {
    if (panel.open) return;
    abrir.setAttribute("aria-expanded", "false");
    if (lateral.isConnected) lateral.append(navegacion);
    if (escritorio.matches && lateral.isConnected) navegacion.querySelector("[aria-current]").focus();
  });
  return panel;
}

// Lo que implica el examen, justo antes de "Start exam": cuántas preguntas y qué nota aprueba.
function antesDelExamen(material) {
  const caja = elemento("section", "", "antes-examen");
  caja.setAttribute("aria-labelledby", "antes-examen");
  const titulo = elemento("h2", "Ready for the exam?");
  titulo.id = "antes-examen";
  const total = material.preguntas.length;
  if (!total) {
    caja.append(titulo, elemento("p", "The exam isn't available yet. Ask your team lead."));
    return caja;
  }
  const datos = elemento("ul", "", "datos-examen");
  const dato = (valor, rotulo) => {
    const item = elemento("li");
    item.append(elemento("strong", valor), elemento("span", rotulo));
    datos.append(item);
  };
  dato(String(total), total === 1 ? "question" : "questions");
  const minima = Number(material.nota_minima);
  if (Number.isFinite(minima) && minima > 0) dato(`${minima}%`, "to pass");
  // Solo si el Sheet limita los intentos (max_intentos); si no, el recuadro queda como siempre.
  const maximo = Number(material.max_intentos);
  if (Number.isInteger(maximo) && maximo > 0) dato(String(maximo), maximo === 1 ? "attempt" : "attempts");
  if (estado.sinIntentos) {
    caja.append(titulo, datos, elemento("p", SIN_INTENTOS));
    return caja;
  }
  caja.append(titulo, datos, elemento("p", "You can go back and change your answers before you submit."));
  // AT&T: si el navegador guarda el examen, recargar lo retoma; si no, lo reinicia.
  if (document.documentElement.dataset.marca === "att") {
    caja.append(elemento("p", puedeGuardarExamen
      ? "If the page reloads, you'll pick up where you left off."
      : "Keep this page open until you see your result. Reloading starts the exam over."));
  }
  return caja;
}

const conLaminas = document.documentElement.dataset.marca === "att";
// Examen con banda y mapa de preguntas: solo AT&T.
const examenGuiado = document.documentElement.dataset.marca === "att";

// Columna derecha de la sección (solo AT&T, desde 1440 px): la lámina, "In this section" con los
// subtítulos de la sección y "Up next". En pantallas menores las tarjetas se ocultan y queda la lámina.
const columnaGuia = document.documentElement.dataset.marca === "att";
function columnaDeSeccion(contenido, ilustracion, destino) {
  const columna = elemento("aside", "", "riel-seccion");
  columna.setAttribute("aria-label", "Section guide");
  ilustracion.replaceWith(columna);
  columna.append(ilustracion);

  const temas = [...contenido.querySelectorAll("h2")]
    .filter(titulo => !titulo.closest(".riel-seccion, .antes-examen, .practica") && titulo.textContent.trim());
  if (temas.length >= 2) {
    const tarjeta = elemento("nav", "", "tarjeta-riel temas-riel");
    tarjeta.setAttribute("aria-label", "In this section");
    const lista = elemento("ol", "", "lista-riel");
    const botones = temas.map((tema, posicion) => {
      tema.id ||= "tema-" + (posicion + 1);
      tema.tabIndex = -1;
      const ir = elemento("button", tema.textContent.trim());
      ir.type = "button";
      ir.addEventListener("click", () => {
        // El tema elegido queda marcado aunque la página no alcance a subirlo hasta arriba.
        elegidoHasta = performance.now() + 1200;
        marcar(posicion);
        tema.scrollIntoView({ behavior: movimientoReducido.matches ? "auto" : "smooth", block: "start" });
        tema.focus({ preventScroll: true });
      });
      const item = elemento("li");
      item.append(ir);
      lista.append(item);
      return ir;
    });
    tarjeta.append(elemento("p", "In this section", "titulo-riel"), lista);
    columna.append(tarjeta);
    // Marca el tema que está a la vista mientras se baja por la sección.
    let elegidoHasta = 0;
    const marcar = actual => botones.forEach((boton, i) => {
      if (i !== actual) {
        boton.removeAttribute("aria-current");
        return;
      }
      boton.setAttribute("aria-current", "true");
      // Si la lista se desplaza por dentro, el tema marcado queda a la vista sin mover la página.
      const arriba = boton.offsetTop - lista.offsetTop;
      if (arriba < lista.scrollTop) lista.scrollTop = arriba;
      else if (arriba + boton.offsetHeight > lista.scrollTop + lista.clientHeight) {
        lista.scrollTop = arriba + boton.offsetHeight - lista.clientHeight;
      }
    });
    marcar(0);
    if ("IntersectionObserver" in window) {
      const observador = new IntersectionObserver(entradas => {
        if (!columna.isConnected) {
          observador.disconnect();
          return;
        }
        if (performance.now() < elegidoHasta) return;
        const visibles = entradas.filter(entrada => entrada.isIntersecting).map(entrada => temas.indexOf(entrada.target));
        if (visibles.length) marcar(Math.min(...visibles));
      }, { rootMargin: "-20% 0px -60% 0px" });
      temas.forEach(tema => observador.observe(tema));
    }
  }

  const proxima = elemento("div", "", "tarjeta-riel siguiente-riel");
  const ir = elemento("button", destino.texto, "boton principal");
  ir.append(icono("arrow-right"));
  ir.disabled = !destino.activo;
  ir.addEventListener("click", destino.ir);
  proxima.append(elemento("p", "Up next", "titulo-riel"), elemento("p", destino.nombre, "nombre-riel"), ir);
  columna.append(proxima);
  requestAnimationFrame(() => ajustarColumna(columna));
  if (!escuchaAjuste) {
    escuchaAjuste = true;
    let pendiente = 0;
    window.addEventListener("resize", () => {
      cancelAnimationFrame(pendiente);
      pendiente = requestAnimationFrame(() => {
        const actual = document.querySelector(".riel-seccion");
        if (actual) ajustarColumna(actual);
      });
    });
  }
}

// La guía fija debe caber en la ventana con su botón "Go to next section" a la vista: si no cabe,
// primero se achica la escena (o, si la lámina es una tabla, se reduce entera) y después la lista.
let escuchaAjuste = false;
const guiaVisible = window.matchMedia("(min-width: 1440px)");
function ajustarColumna(columna) {
  if (!columna.isConnected) return;
  const dibujo = columna.querySelector(".escena > svg");
  const escena = columna.querySelector(".escena");
  const lista = columna.querySelector(".lista-riel");
  if (dibujo) dibujo.style.maxHeight = "";
  if (escena) escena.style.zoom = "";
  if (lista) lista.style.maxHeight = "";
  if (!guiaVisible.matches) return;
  const estilos = getComputedStyle(document.documentElement);
  const cabecera = parseFloat(estilos.getPropertyValue("--alto-cabecera")) || 64;
  const margen = 32;
  const objetivo = window.innerHeight - cabecera - 2 * margen;
  let exceso = columna.scrollHeight - objetivo;
  const minimo = 96;
  if (exceso > 0 && dibujo) {
    const alto = dibujo.getBoundingClientRect().height;
    const nuevo = Math.max(minimo, alto - exceso);
    dibujo.style.maxHeight = `${nuevo}px`;
    exceso -= alto - nuevo;
  } else if (exceso > 0 && escena) {
    const alto = escena.getBoundingClientRect().height;
    const factor = Math.max(.6, (alto - exceso) / alto);
    escena.style.zoom = String(factor);
    exceso -= alto * (1 - factor);
  }
  if (exceso > 0 && lista) {
    const alto = lista.getBoundingClientRect().height;
    lista.style.maxHeight = `${Math.max(minimo, alto - exceso)}px`;
  }
}

// Ícono de carga dentro de un span: así la rotación la hace el compositor y no el hilo principal.
function girando() {
  const giro = elemento("span", "", "giro");
  giro.append(icono("loader-circle"));
  return giro;
}

// Secciones del material en el orden del índice. El resultado las usa para enlazar los fallos.
function seccionesMaterial(material) {
  const enteros = formatoMoneda(material.moneda, 0);
  const fracciones = formatoMoneda(material.moneda, 2);
  const moneda = valor => (Number.isInteger(valor) ? enteros : fracciones)(valor);
  const secciones = [];
  for (const [titulo, filas] of agrupar(material.contenido, "seccion")) {
    // La primera fila con un ícono conocido le da su ícono a la sección.
    const simbolo = filas.map(fila => fila.icono).find(nombre => ICONOS_SECCION.has(nombre));
    secciones.push({ titulo, simbolo, filas, mostrar: () => bloquesContenido(filas, { moneda: material.moneda }) });
  }
  if (material.planes.length || material.precios.length) {
    secciones.push({ titulo: "Plans and prices", mostrar: () => tablasPlanes(material, moneda) });
  }
  if (material.promos.length) {
    secciones.push({ titulo: "Phone deals", mostrar: () => ofertasEquipos(material.promos, moneda) });
  }
  if (material.descuentos.length) {
    secciones.push({ titulo: "Discounts", mostrar: () => tablaDescuentos(material.descuentos) });
  }
  return secciones;
}

// Progreso del material en este dispositivo: secciones vistas y la última abierta, de una sola
// persona. Cada sección se guarda como una huella corta de su título: sobrevive a cambios de orden
// en el Sheet sin dejar los títulos del material en el navegador.
const claveProgreso = () => "progreso:" + (document.documentElement.dataset.marca || "base");
function huella(texto) {
  let valor = 5381;
  for (const caracter of String(texto)) valor = (Math.imul(valor, 33) ^ caracter.codePointAt(0)) >>> 0;
  return valor.toString(36);
}
const personaActual = () => huella(String(estado.nombre || "").trim().toLowerCase().replace(/\s+/g, " "));
function leerProgreso() {
  const vacio = { vistas: new Set(), ultima: "" };
  try {
    const guardado = JSON.parse(localStorage.getItem(claveProgreso()) || "{}");
    // Otra persona en el mismo navegador empieza de cero.
    if (guardado.persona !== personaActual()) return vacio;
    return { vistas: new Set(guardado.vistas || []), ultima: guardado.ultima || "" };
  } catch {
    return vacio;
  }
}
function guardarProgreso(progreso) {
  try {
    localStorage.setItem(claveProgreso(), JSON.stringify({
      persona: personaActual(), vistas: [...progreso.vistas], ultima: progreso.ultima,
    }));
  } catch { /* El progreso queda solo en memoria. */ }
}

// Examen en curso: vive en sessionStorage (solo esta pestaña) para que recargar no lo borre.
// Guarda lo mínimo para retomarlo: el código, el orden que vio, sus respuestas y el mismo id_intento,
// así reenviarlo tras una recarga nunca cuenta como otro intento.
const claveExamen = "examen:" + (document.documentElement.dataset.marca || "base");
const HORAS_EXAMEN_GUARDADO = 6;
const normalizarPersona = texto => String(texto || "").trim().toLowerCase().replace(/\s+/g, " ");
const normalizarCodigo = texto => String(texto || "").trim().toUpperCase();
const puedeGuardarExamen = (() => {
  try {
    sessionStorage.setItem(claveExamen + ":prueba", "1");
    sessionStorage.removeItem(claveExamen + ":prueba");
    return true;
  } catch {
    return false;
  }
})();
function guardarExamen(datos) {
  try {
    sessionStorage.setItem(claveExamen, JSON.stringify(datos));
  } catch { /* Sin almacenamiento, el examen queda solo en memoria. */ }
}
function leerExamen() {
  try {
    const guardado = JSON.parse(sessionStorage.getItem(claveExamen) || "null");
    if (!guardado || guardado.v !== 1) return null;
    if (!(Date.now() - guardado.guardado < HORAS_EXAMEN_GUARDADO * 3600000)) return null;
    return guardado;
  } catch {
    return null;
  }
}
function borrarExamen() {
  try {
    sessionStorage.removeItem(claveExamen);
  } catch { /* Nada que borrar. */ }
}
// Solo se retoma el mismo examen: misma persona, mismo código, mismo banco y datos coherentes.
function examenRetomable(guardado, material, vendedor, clave) {
  if (!guardado || guardado.persona !== normalizarPersona(vendedor)) return false;
  if (normalizarCodigo(guardado.codigo) !== normalizarCodigo(clave)) return false;
  if ((guardado.version ?? null) !== (material.version ?? null)) return false;
  const preguntas = new Map(material.preguntas.map(pregunta => [pregunta.id, pregunta]));
  const { orden, mezcla, respuestas, indice } = guardado;
  if (!Array.isArray(orden) || orden.length !== preguntas.size || new Set(orden).size !== orden.length) return false;
  if (!Number.isInteger(indice) || indice < 0 || indice >= orden.length) return false;
  if (typeof guardado.id !== "string" || !mezcla || !respuestas || typeof respuestas !== "object") return false;
  return orden.every(id => {
    const pregunta = preguntas.get(id);
    if (!pregunta || !Array.isArray(mezcla[id])) return false;
    const letras = Object.keys(pregunta.opciones);
    const mismas = mezcla[id].length === letras.length && letras.every(letra => mezcla[id].includes(letra));
    return mismas && (respuestas[id] === undefined || letras.includes(respuestas[id]));
  }) && Object.keys(respuestas).every(id => preguntas.has(id));
}
const mezclar = lista => {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
};
const SIN_INTENTOS = "You've used all your attempts for this week. Talk to your team lead.";

// AT&T: cuántas secciones vigentes se abrieron (no la posición). `titulo` agrega "Your training".
function avanceVisitas(visitadas, total, { titulo = false, porcentaje = false } = {}) {
  const caja = elemento("div", "", "avance-visitas");
  const texto = `${visitadas} of ${total} ${total === 1 ? "section" : "sections"} visited`;
  if (titulo) caja.append(elemento("p", "Your training", "titulo-avance"));
  const fila = elemento("p", "", "fila-avance");
  fila.append(elemento("span", texto));
  if (porcentaje) {
    const cifra = elemento("span", `${Math.round(100 * visitadas / Math.max(total, 1))}%`, "porcentaje-avance");
    cifra.setAttribute("aria-hidden", "true");
    fila.append(cifra);
  }
  const barra = elemento("progress", "", "progreso");
  barra.max = Math.max(total, 1);
  barra.value = visitadas;
  barra.setAttribute("aria-label", texto);
  caja.append(fila, barra);
  return caja;
}

// `repaso`: se llegó desde el resultado; cada sección ofrece volver a él.
function mostrarMaterial(material, inicial = null, { repaso = null } = {}) {
  progresoAnterior.delete("Section");
  const secciones = seccionesMaterial(material);
  const progreso = leerProgreso();
  if (inicial === null) {
    const ultima = secciones.findIndex(seccion => huella(seccion.titulo) === progreso.ultima);
    inicial = ultima >= 0 ? ultima : 0;
  }
  principal.className = "material";
  const lateral = elemento("div", "", "lateral");
  const navegacion = elemento("nav", "", "indice-material");
  navegacion.setAttribute("aria-label", "Sections");
  for (const [posicion, destino] of secciones.entries()) {
    const enlace = elemento("button", destino.titulo);
    enlace.prepend(elemento("span", String(posicion + 1).padStart(2, "0")));
    const visto = elemento("span", "", "visto");
    visto.append(icono("check"), elemento("span", ", visited", "solo-lector"));
    visto.hidden = !progreso.vistas.has(huella(destino.titulo));
    enlace.classList.toggle("visitada", !visto.hidden);
    enlace.append(visto);
    enlace.addEventListener("click", () => {
      if (panel?.open) {
        panel.close();
        if (enlace.hasAttribute("aria-current")) return;
      }
      mostrar(posicion);
    });
    navegacion.append(enlace);
  }
  habilitarFlechas(navegacion, false);
  const zonaProgreso = elemento("div");
  if (secciones.length) lateral.append(zonaProgreso, navegacion);
  ranuraIndice.replaceChildren();
  avanceCabecera.replaceChildren();
  const panel = !secciones.length ? null
    : navegacionGuiada ? prepararIndiceMovil(ranuraIndice, navegacion, lateral) : prepararIndiceMovil(lateral, navegacion);
  const conteoPanel = elemento("p", "", "conteo-indice");
  if (navegacionGuiada && panel) panel.querySelector(".cabecera-indice h2").after(conteoPanel);
  principal.replaceChildren(lateral);
  function mostrar(indice) {
    const contenido = elemento("div", "", "contenido-material");
    lateral.nextElementSibling?.remove();
    principal.append(contenido);
    const seccion = secciones[indice];
    const titulo = elemento("h1", seccion?.titulo || material.titulo);
    titulo.tabIndex = -1;
    if (seccion) {
      navegacion.querySelector("[aria-current]")?.removeAttribute("aria-current");
      navegacion.children[indice].setAttribute("aria-current", "step");
      progreso.vistas.add(huella(seccion.titulo));
      progreso.ultima = huella(seccion.titulo);
      navegacion.children[indice].querySelector(".visto").hidden = false;
      navegacion.children[indice].classList.add("visitada");
      guardarProgreso(progreso);
      if (navegacionGuiada) {
        // Solo cuentan las secciones vigentes: una que salió del Sheet ya no suma.
        const visitadas = secciones.filter(item => progreso.vistas.has(huella(item.titulo))).length;
        zonaProgreso.replaceChildren(avanceVisitas(visitadas, secciones.length, { titulo: true, porcentaje: true }));
        avanceCabecera.replaceChildren(avanceVisitas(visitadas, secciones.length));
        conteoPanel.textContent = `${visitadas} of ${secciones.length} visited`;
      } else {
        zonaProgreso.replaceChildren(crearProgreso("Section", indice + 1, secciones.length));
      }
      const encabezado = elemento("div", "", "encabezado-seccion");
      encabezado.append(elemento("div", "Section " + String(indice + 1).padStart(2, "0"), "numero-seccion"), titulo);
      if (seccion.simbolo) {
        encabezado.classList.add("con-simbolo");
        const marco = elemento("span", "", "simbolo-seccion");
        marco.append(icono(seccion.simbolo));
        encabezado.append(marco);
      }
      contenido.append(encabezado);
      if (repaso && estado.ultimoResultado) {
        const regresar = elemento("button", "Back to your results", "boton secundario volver-resultado");
        regresar.prepend(icono("arrow-left"));
        regresar.addEventListener("click", () => mostrarResultado(estado.ultimoResultado, { volverA: repaso }));
        contenido.append(regresar);
      }
      // La lámina ocupa la columna derecha en escritorio y va bajo el título en móvil.
      // Por ahora las láminas son solo de AT&T: Verizon no cambia aunque su Sheet tenga las mismas filas.
      const ilustracion = seccion.filas && conLaminas ? lamina(seccion.simbolo, seccion.filas) : null;
      if (ilustracion) {
        contenido.classList.add("con-lamina");
        contenido.append(ilustracion);
      }
      try {
        contenido.append(seccion.mostrar());
      } catch (fallo) {
        // Una fila mal escrita en el Sheet no deja la pantalla vacía: el resto sigue navegable.
        console.warn("Sección con contenido inválido:", seccion.titulo, fallo);
        const aviso = elemento("p", "", "error");
        mostrarError(aviso, "Part of this section couldn't be shown. Let your team lead know.");
        contenido.append(aviso);
      }
    } else {
      contenido.append(titulo);
    }
    const ultima = indice + 1 >= secciones.length;
    if (ultima) contenido.append(antesDelExamen(material));
    // AT&T: la columna derecha lleva la lámina, los temas de la sección y la siguiente sección.
    const ilustracionActual = contenido.querySelector(":scope > .lamina");
    if (columnaGuia && ilustracionActual) {
      const siguienteDestino = ultima
        ? { nombre: "Exam", texto: "Start exam", ir: () => iniciarExamen(material.preguntas), activo: material.preguntas.length > 0 && !estado.sinIntentos }
        : { nombre: secciones[indice + 1].titulo, texto: "Go to next section", ir: () => mostrar(indice + 1), activo: true };
      columnaDeSeccion(contenido, ilustracionActual, siguienteDestino);
    }
    const siguiente = elemento("button", ultima ? "Start exam" : "Next section", "boton principal");
    if (ultima) {
      siguiente.disabled = !material.preguntas.length || Boolean(estado.sinIntentos);
      siguiente.addEventListener("click", () => iniciarExamen(material.preguntas));
    } else siguiente.addEventListener("click", () => mostrar(indice + 1));
    const acciones = elemento("div", "", "navegacion");
    siguiente.append(icono("arrow-right"));
    if (indice > 0) {
      const anterior = elemento("button", "Previous section", "boton secundario");
      anterior.addEventListener("click", () => mostrar(indice - 1));
      anterior.prepend(icono("arrow-left"));
      acciones.append(anterior);
    }
    acciones.append(siguiente);
    contenido.append(acciones);
    titulo.focus();
    window.scrollTo(0, 0);
  }
  mostrar(inicial >= 0 && inicial < secciones.length ? inicial : 0);
  volverEntrada.hidden = false;
}

// Un id por examen. Se repite en cada "Try again" para que el servidor no lo cuente dos veces.
function nuevoIdIntento() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // randomUUID solo existe en contextos seguros (https o localhost).
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// `retomado`: un examen guardado en esta pestaña (ya validado con examenRetomable).
function iniciarExamen(preguntas, retomado = null) {
  cerrarIndice();
  volverEntrada.hidden = true;
  progresoAnterior.delete("Question");
  const porId = new Map(preguntas.map(pregunta => [pregunta.id, pregunta]));
  const orden = retomado ? retomado.orden.map(id => porId.get(id)) : mezclar(preguntas);
  // Orden de las opciones por pregunta. La letra que se ve es la posición; la que se envía es la del
  // Sheet, así el servidor califica igual. Con mezclar_opciones = NO quedan en el orden del Sheet.
  const mezcla = retomado ? retomado.mezcla : Object.fromEntries(orden.map(pregunta => {
    const letras = Object.keys(pregunta.opciones);
    return [pregunta.id, estado.material?.mezclar_opciones === false ? letras : mezclar(letras)];
  }));
  // El repaso numera cada fallada con la posición en que la vio el vendedor.
  estado.ordenExamen = orden.map(pregunta => pregunta.id);
  const inicio = performance.now() - (retomado ? Math.max(0, Number(retomado.segundos) || 0) * 1000 : 0);
  const idIntento = retomado ? retomado.id : nuevoIdIntento();
  const respuestas = Object.assign(Object.create(null), retomado?.respuestas);
  let avisoRetomado = Boolean(retomado);
  function recordar(indice) {
    guardarExamen({
      v: 1, nombre: estado.nombre, persona: normalizarPersona(estado.nombre), codigo: estado.codigo,
      version: estado.material?.version ?? null, id: idIntento, orden: estado.ordenExamen, mezcla,
      respuestas: { ...respuestas }, indice, segundos: Math.round((performance.now() - inicio) / 1000),
      guardado: Date.now(),
    });
  }
  principal.className = "evaluacion examen";
  let duracion;
  let enviando = false;

  // Mapa de preguntas (AT&T, escritorio): se puede volver a cualquier respondida o ir a la
  // primera sin responder. Nunca más allá, para no llegar a "Submit exam" con preguntas en blanco.
  let actualizarMapa = null;
  const mapaVisible = window.matchMedia("(min-width: 1280px)");
  function mapaExamen(actual) {
    // En celular el mapa no se muestra: no se construye.
    if (!mapaVisible.matches) {
      actualizarMapa = null;
      return "";
    }
    const panel = elemento("aside", "", "panel-examen");
    panel.setAttribute("aria-label", "Your exam");
    const lista = elemento("ol", "", "mapa-examen");
    const botones = orden.map((item, i) => {
      const boton = elemento("button", String(i + 1));
      boton.type = "button";
      boton.addEventListener("click", () => {
        if (!enviando && i !== actual) mostrarPregunta(i);
      });
      const fila = elemento("li");
      fila.append(boton);
      lista.append(fila);
      return boton;
    });
    const cuenta = elemento("p", "", "meta-examen");
    actualizarMapa = () => {
      const frontera = orden.findIndex(item => !respuestas[item.id]);
      const alcance = frontera === -1 ? orden.length - 1 : frontera;
      botones.forEach((boton, i) => {
        const respondida = Boolean(respuestas[orden[i].id]);
        boton.className = i === actual ? "actual" : respondida ? "hecho" : "";
        boton.disabled = enviando || i > alcance;
        boton.setAttribute("aria-label", `Question ${i + 1}${respondida ? ", answered" : ""}${i === actual ? ", current" : ""}`);
        if (i === actual) boton.setAttribute("aria-current", "step");
      });
      const hechas = orden.filter(item => respuestas[item.id]).length;
      cuenta.replaceChildren(elemento("strong", `${hechas} of ${orden.length}`), document.createTextNode(" answered"));
    };
    actualizarMapa();
    const leyenda = elemento("div", "", "leyenda-examen");
    leyenda.setAttribute("aria-hidden", "true");
    leyenda.append(elemento("span", "Answered", "hecho"), elemento("span", "Current", "actual"));
    panel.append(elemento("p", "Your exam", "titulo-riel"), lista, leyenda, cuenta);
    const minima = Number(estado.material?.nota_minima);
    if (Number.isFinite(minima) && minima > 0) {
      const meta = elemento("p", "You need ", "meta-examen");
      meta.append(elemento("strong", `${minima}%`), document.createTextNode(" to pass."));
      panel.append(meta);
    }
    return panel;
  }

  function mostrarPregunta(indice) {
    const { id, pregunta, opciones } = orden[indice];
    const ultima = indice === orden.length - 1;
    const progreso = crearProgreso("Question", indice + 1, orden.length);
    const titulo = elemento("h1", pregunta, "pregunta");
    titulo.id = "pregunta";
    const grupo = elemento("div", "", "opciones");
    grupo.setAttribute("role", "radiogroup");
    grupo.setAttribute("aria-labelledby", titulo.id);
    const siguiente = elemento("button", ultima ? "Submit exam" : "Next question", "boton principal");
    siguiente.disabled = !respuestas[id];
    const anterior = elemento("button", "Previous question", "boton secundario");
    anterior.addEventListener("click", () => mostrarPregunta(indice - 1));
    const aviso = elemento("p", "", "error");
    aviso.setAttribute("role", "alert");
    const estadoEnvio = elemento("p", "", "aviso-carga");
    estadoEnvio.setAttribute("role", "status");

    const letras = mezcla[id] || Object.keys(opciones);
    const primeraLetra = letras[0];
    letras.forEach((letra, posicion) => {
      const texto = opciones[letra];
      const opcion = elemento("button", "", "opcion");
      opcion.value = letra;
      opcion.append(elemento("span", "ABCD"[posicion], "letra"), elemento("span", texto));
      opcion.setAttribute("role", "radio");
      opcion.setAttribute("aria-checked", String(respuestas[id] === letra));
      opcion.tabIndex = letra === (respuestas[id] || primeraLetra) ? 0 : -1;
      opcion.addEventListener("click", () => {
        if (respuestas[id] !== letra) duracion = undefined;
        respuestas[id] = letra;
        for (const boton of grupo.children) {
          boton.setAttribute("aria-checked", String(boton === opcion));
          boton.tabIndex = boton === opcion ? 0 : -1;
        }
        siguiente.disabled = false;
        actualizarMapa?.();
        recordar(indice);
      });
      grupo.append(opcion);
    });
    habilitarFlechas(grupo);

    async function enviar() {
      if (enviando) return;
      enviando = true;
      siguiente.disabled = anterior.disabled = true;
      for (const opcion of grupo.children) opcion.disabled = true;
      actualizarMapa?.();
      aviso.textContent = "";
      // Mientras se guarda, el botón lo dice y, si tarda, se pide no cerrar la página.
      siguiente.setAttribute("aria-busy", "true");
      siguiente.replaceChildren(elemento("span", "Saving your exam…"), girando());
      const demora = setTimeout(() => {
        estadoEnvio.textContent = "Still saving. Keep this page open.";
      }, 4000);
      duracion ??= Math.round((performance.now() - inicio) / 1000);
      try {
        const resultado = await enviarExamen({
          nombre: estado.nombre, codigo: estado.codigo, respuestas, duracion_seg: duracion,
          id_intento: idIntento,
          // La versión del banco que vio: si cambió mientras presentaba, el servidor no califica.
          ...(estado.material?.version ? { version: estado.material.version } : {})
        });
        // Con estas respuestas el examen terminó (o no puede seguir): ya no hay nada que retomar.
        if (resultado.ok || resultado.error !== "demasiados_intentos" && resultado.error !== "error_interno") {
          borrarExamen();
        }
        if (resultado.ok) {
          mostrarResultado(resultado);
          return;
        }
        if (resultado.error === "conflicto_intento") {
          mostrarConflicto();
          return;
        }
        if (resultado.error === "sin_intentos") {
          estado.sinIntentos = true;
          salida(SIN_INTENTOS, "Back to the material", () => mostrarMaterial(estado.material, 0));
          return;
        }
        // Errores que no se arreglan reenviando lo mismo: se ofrece la salida que sí sirve.
        if (resultado.error === "codigo_invalido" || resultado.error === "nombre_invalido") {
          salida("That code isn't valid anymore. Go back to the start and enter this week's code.",
            "Back to the start", () => volverEntrada.click());
          return;
        }
        if (resultado.error === "examen_no_disponible") {
          salida("The exam isn't ready right now. Ask your team lead, then reload the training.",
            "Reload the training", recargarMaterial);
          return;
        }
        if (resultado.error === "respuestas_invalidas" || resultado.error === "examen_cambiado") {
          salida("The exam changed while you were taking it. Reload the training to get the latest version.",
            "Reload the training", recargarMaterial);
          return;
        }
        const mensajes = { demasiados_intentos: "Too many attempts. Wait a few minutes and try again." };
        mostrarError(aviso, mensajes[resultado.error] || "Couldn't save your exam. Try again in a moment.");
      } catch {
        mostrarError(aviso, "Couldn't connect. Check your internet and try again. Your answers are still here.");
      } finally {
        clearTimeout(demora);
        estadoEnvio.textContent = "";
        siguiente.removeAttribute("aria-busy");
      }
      enviando = false;
      actualizarMapa?.();
      siguiente.textContent = "Try again";
      siguiente.disabled = anterior.disabled = false;
      for (const opcion of grupo.children) opcion.disabled = false;
      siguiente.focus();
    }
    function salida(mensaje, texto, accion) {
      mostrarError(aviso, mensaje);
      const ir = elemento("button", texto, "boton principal");
      ir.addEventListener("click", accion);
      acciones.replaceChildren(ir);
      ir.focus();
    }
    // Vuelve a pedir el material con el mismo código y abre la última sección, antes del examen.
    async function recargarMaterial() {
      const ir = acciones.querySelector("button");
      ir.disabled = true;
      ir.setAttribute("aria-busy", "true");
      try {
        const material = await getContenido(estado.codigo);
        if (material.ok) {
          estado.material = material;
          mostrarMaterial(material, seccionesMaterial(material).length - 1);
          return;
        }
        if (material.error === "codigo_invalido") {
          salida("That code isn't valid anymore. Go back to the start and enter this week's code.",
            "Back to the start", () => volverEntrada.click());
          return;
        }
        mostrarError(aviso, "Couldn't load the training. Try again in a moment.");
      } catch {
        mostrarError(aviso, "Couldn't connect. Check your internet and try again.");
      }
      ir.disabled = false;
      ir.removeAttribute("aria-busy");
    }
    // El examen ya se guardó con otras respuestas: este intento no puede reenviarse.
    function mostrarConflicto() {
      mostrarError(aviso, "This exam was already submitted with different answers. " +
        "Go back to the material to start a new exam.");
      const volver = elemento("button", "Back to the material", "boton principal");
      volver.prepend(icono("arrow-left"));
      volver.addEventListener("click", () => mostrarMaterial(estado.material, 0));
      acciones.replaceChildren(volver);
      volver.focus();
    }
    siguiente.addEventListener("click", ultima ? enviar : () => mostrarPregunta(indice + 1));
    const acciones = elemento("div", "", "navegacion");
    siguiente.append(icono("arrow-right"));
    if (indice > 0) {
      anterior.prepend(icono("arrow-left"));
      acciones.append(anterior);
    }
    acciones.append(siguiente);
    if (examenGuiado) {
      // AT&T: banda con el número y el tema arriba, y el mapa de preguntas al lado en escritorio.
      const banda = elemento("div", "", "banda-examen");
      const fila = elemento("div", "", "fila-banda");
      const numero = elemento("p", "", "numero-pregunta");
      numero.setAttribute("aria-hidden", "true");
      numero.append(elemento("strong", String(indice + 1)), elemento("span", `of ${orden.length}`));
      fila.append(numero);
      if (orden[indice].tema) fila.append(elemento("p", orden[indice].tema, "tema-pregunta"));
      const segmentos = elemento("ol", "", "segmentos");
      segmentos.setAttribute("aria-hidden", "true");
      if (orden.length <= 24) {
        orden.forEach((item, i) => segmentos.append(elemento("li", "", i === indice ? "actual" : respuestas[item.id] ? "hecho" : "")));
      } else {
        // Exámenes largos: una barra continua, porque los segmentos ya no caben.
        segmentos.classList.add("continua");
        const lleno = elemento("li", "", "hecho");
        lleno.style.width = `${Math.round(100 * (indice + 1) / orden.length)}%`;
        segmentos.append(lleno);
      }
      banda.append(progreso, fila, segmentos);
      principal.replaceChildren(banda, titulo, grupo, aviso, acciones, estadoEnvio, mapaExamen(indice));
    } else {
      principal.replaceChildren(progreso, titulo, grupo, aviso, acciones, estadoEnvio);
    }
    recordar(indice);
    if (avisoRetomado) {
      avisoRetomado = false;
      estadoEnvio.textContent = "We kept your answers. Pick up where you left off.";
    }
    const rotulo = principal.querySelector("label");
    if (examenGuiado) {
      // AT&T: el foco va a la pregunta visible; el lector oye también "Question N of M".
      rotulo.id = "rotulo-pregunta";
      titulo.setAttribute("aria-describedby", rotulo.id);
      titulo.tabIndex = -1;
      titulo.focus();
    } else {
      rotulo.tabIndex = -1;
      rotulo.focus();
    }
    window.scrollTo(0, 0);
  }
  mostrarPregunta(retomado ? retomado.indice : 0);
}

function lineaRevision(rotulo, respuesta, simbolo, clase = "") {
  const fila = elemento("div", "", clase);
  const termino = elemento("dt", rotulo);
  if (simbolo) termino.prepend(icono(simbolo));
  fila.append(termino, elemento("dd", respuesta));
  return fila;
}

// Resultado detallado: medidor circular, cifras y tarjetas de repaso.
// Solo lo usa la marca AT&T (pedido del cliente); Verizon conserva el resultado clásico.
const resultadoDetallado = document.documentElement.dataset.marca === "att";

function medidorNota(nota, minima) {
  const NS = "http://www.w3.org/2000/svg";
  const nodo = (tipo, atributos, padre) => {
    const hijo = document.createElementNS(NS, tipo);
    for (const [nombre, valor] of Object.entries(atributos)) hijo.setAttribute(nombre, String(valor));
    padre?.append(hijo);
    return hijo;
  };
  const radio = 84;
  const vuelta = 2 * Math.PI * radio;
  const dibujo = nodo("svg", { viewBox: "0 0 200 200", class: "anillo-nota", "aria-hidden": "true" });
  nodo("circle", { cx: 100, cy: 100, r: radio, class: "pista-anillo" }, dibujo);
  const avance = nodo("circle", { cx: 100, cy: 100, r: radio, class: "avance-anillo", "stroke-dasharray": vuelta, "stroke-dashoffset": vuelta * (1 - nota / 100), transform: "rotate(-90 100 100)" }, dibujo);
  if (Number.isFinite(minima) && minima > 0 && minima < 100) {
    const angulo = (minima * 3.6 - 90) * Math.PI / 180;
    const punta = r => [100 + r * Math.cos(angulo), 100 + r * Math.sin(angulo)];
    const [x1, y1] = punta(radio - 11);
    const [x2, y2] = punta(radio + 11);
    nodo("line", { x1, y1, x2, y2, class: "marca-minima-fondo" }, dibujo);
    nodo("line", { x1, y1, x2, y2, class: "marca-minima" }, dibujo);
  }
  return { dibujo, avance, vuelta };
}

function mostrarResultadoDetallado({ nota, aprobado, correctas, total, falladas, nota_minima, intento, max_intentos }, { volverA = null } = {}) {
  // La mínima con que el servidor calificó; si el recibo no la trae, la del material.
  const minima = Number(nota_minima ?? estado.material?.nota_minima);
  // Al volver de repasar, el resultado aparece quieto: ya se animó la primera vez.
  principal.className = "evaluacion resultado resultado-detallado" + (volverA !== null ? " sin-entrada" : "");
  const encabezadoPagina = elemento("h1", "Your results", "titulo-resultado");
  const resumen = elemento("section", "", "resumen-resultado " + (aprobado ? "aprobado" : "pendiente"));
  resumen.setAttribute("aria-labelledby", "titulo-nota");

  // Medidor: la nota en el centro, el avance en el anillo y la nota mínima como una marca.
  const zona = elemento("div", "", "zona-medidor");
  const { dibujo, avance, vuelta } = medidorNota(nota, minima);
  const titulo = elemento("h2", "", nota >= 100 ? "cifra-medidor tres-cifras" : "cifra-medidor");
  titulo.id = "titulo-nota";
  titulo.tabIndex = -1;
  titulo.setAttribute("aria-label", `Your score is ${nota}%.`);
  const cifra = elemento("span", `${nota}%`);
  cifra.setAttribute("aria-hidden", "true");
  titulo.append(cifra);
  const centro = elemento("div", "", "centro-medidor");
  centro.append(titulo, elemento("span", "Your score", "rotulo-medidor"));
  zona.append(dibujo, centro);

  const veredicto = elemento("p", aprobado ? "You passed!" : "Not there yet.", "estado-nota");
  veredicto.prepend(icono(aprobado ? "check" : "alert-circle"));
  const mensaje = aprobado
    ? "Great work. Your result is saved, and you're ready to hit the field."
    : `You need ${Number.isFinite(minima) ? minima + "%" : "a higher score"} to pass. Review what you missed, then try again.`;

  const cifras = elemento("ul", "", "cifras-resultado");
  const datos = [[String(correctas), "Correct"], [String(total - correctas), "Missed"]];
  if (Number.isFinite(minima)) datos.push([`${minima}%`, "To pass"]);
  for (const [valor, rotulo] of datos) {
    const item = elemento("li");
    item.append(elemento("strong", valor), elemento("span", rotulo));
    cifras.append(item);
  }
  cifras.setAttribute("aria-label", `${correctas} of ${total} correct.`);

  const acciones = elemento("div", "", "acciones-resultado");
  resumen.append(zona, veredicto, elemento("p", mensaje, "mensaje-resultado"), cifras, acciones);
  principal.replaceChildren(encabezadoPagina, resumen);

  const revision = elemento("section", "", "revision-resultado");
  const encabezado = elemento("h2", "");
  encabezado.id = "revision";
  encabezado.tabIndex = -1;
  revision.append(encabezado);
  if (falladas.length) {
    encabezado.textContent = falladas.length === 1 ? "Review 1 missed question" : `Review ${falladas.length} missed questions`;
    revision.append(elemento("p", "Go over each one before your next attempt.", "ayuda-revision"));
    const titulos = seccionesMaterial(estado.material).map(seccion => seccion.titulo);
    const lista = elemento("ol", "", "revision tarjetas-fallo");
    const posicion = id => {
      const i = estado.ordenExamen?.indexOf(id) ?? -1;
      return i < 0 ? Infinity : i;
    };
    const enOrden = [...falladas].sort((a, b) => posicion(a.id) - posicion(b.id));
    enOrden.forEach((fallo, i) => {
      const item = elemento("li", "", "tarjeta-fallo");
      item.dataset.id = fallo.id;
      const cabeza = elemento("div", "", "cabeza-fallo");
      const numero = Number.isFinite(posicion(fallo.id)) ? posicion(fallo.id) + 1 : i + 1;
      const marca = elemento("span", String(numero), "numero-fallo");
      marca.setAttribute("aria-hidden", "true");
      const pregunta = elemento("h3", "", "pregunta");
      pregunta.append(elemento("span", `Question ${numero}: `, "solo-lector"), document.createTextNode(fallo.pregunta));
      cabeza.append(marca, pregunta);
      const detalle = elemento("dl");
      detalle.append(lineaRevision("Your answer", fallo.tu_respuesta, "x", "respuesta-dada"));
      if (fallo.correcta != null) detalle.append(lineaRevision("Correct answer", fallo.correcta, "check", "respuesta-correcta"));
      if (fallo.explicacion) detalle.append(lineaRevision("Why", fallo.explicacion, "info", "explicacion-fallo"));
      item.append(cabeza, detalle);
      const indice = typeof fallo.seccion === "string" ? titulos.indexOf(fallo.seccion.trim()) : -1;
      if (fallo.seccion && indice >= 0) {
        const repasar = elemento("button", `Review “${titulos[indice]}”`, "boton secundario ir-seccion");
        repasar.prepend(icono("book-open"));
        repasar.addEventListener("click", () => mostrarMaterial(estado.material, indice, { repaso: fallo.id }));
        item.append(repasar);
      }
      lista.append(item);
    });
    revision.append(lista);
    const cantidad = falladas.length === 1 ? "1 missed question" : `${falladas.length} missed questions`;
    const saltar = elemento("button", `See ${cantidad}`, "boton secundario saltar-revision");
    saltar.append(icono("arrow-down"));
    saltar.addEventListener("click", () => {
      encabezado.focus({ preventScroll: true });
      encabezado.scrollIntoView({ block: "start" });
    });
    acciones.append(saltar);
  } else {
    encabezado.textContent = "Perfect score";
    const vacio = elemento("div", "", "sin-fallos");
    vacio.append(icono("trophy"), elemento("p", "You got every question right. Nothing to review."));
    revision.append(vacio);
  }
  principal.append(revision);

  // Repetir: solo sin aprobar y con intentos disponibles (max_intentos vacío = sin límite).
  const maximo = Number(max_intentos);
  const limitado = Number.isInteger(maximo) && maximo > 0;
  const restantes = limitado ? maximo - (Number(intento) || maximo) : Infinity;
  estado.sinIntentos = limitado && restantes <= 0 && !aprobado;
  if (!aprobado && restantes > 0) {
    const repetir = elemento("button", "Retake exam", "boton secundario");
    repetir.prepend(icono("repeat"));
    repetir.addEventListener("click", () => iniciarExamen(estado.material.preguntas));
    acciones.append(repetir);
  }
  const volver = elemento("button", "Back to the material", "boton principal");
  volver.prepend(icono("arrow-left"));
  volver.addEventListener("click", () => mostrarMaterial(estado.material, 0));
  acciones.append(volver);
  if (!aprobado && limitado) {
    acciones.append(elemento("p", estado.sinIntentos ? SIN_INTENTOS
      : `${restantes} ${restantes === 1 ? "attempt" : "attempts"} left this week.`, "intentos-restantes"));
  }
  volverEntrada.hidden = false;
  if (volverA !== null && regresarAFallo(volverA)) return;
  titulo.focus();
  window.scrollTo(0, 0);

  // El anillo se llena y la nota sube contando, una vez. El lector de pantalla oye el aria-label.
  if (!movimientoReducido.matches) {
    avance.setAttribute("stroke-dashoffset", vuelta);
    cifra.textContent = "0%";
    requestAnimationFrame(() => requestAnimationFrame(() => {
      avance.classList.add("animar");
      avance.setAttribute("stroke-dashoffset", vuelta * (1 - nota / 100));
      const inicio = performance.now();
      const paso = ahora => {
        if (!cifra.isConnected) return;
        const fraccion = Math.min(1, (ahora - inicio) / 900);
        cifra.textContent = `${Math.round(nota * (1 - (1 - fraccion) ** 3))}%`;
        if (fraccion < 1) requestAnimationFrame(paso);
        else if (aprobado) resumen.classList.add("celebrar");
      };
      requestAnimationFrame(paso);
    }));
  }
}

// Al volver de repasar una sección: la pregunta de la que se salió queda a la vista y con el foco.
function regresarAFallo(id) {
  const tarjeta = [...principal.querySelectorAll(".revision li")].find(item => item.dataset.id === id);
  if (!tarjeta) return false;
  tarjeta.scrollIntoView({ block: "center" });
  (tarjeta.querySelector(".ir-seccion") || tarjeta).focus({ preventScroll: true });
  return true;
}

function mostrarResultado(datos, opciones = {}) {
  estado.ultimoResultado = datos;
  if (resultadoDetallado) return mostrarResultadoDetallado(datos, opciones);
  const { volverA = null } = opciones;
  const { nota, aprobado, correctas, total, falladas } = datos;
  principal.className = "evaluacion resultado";
  const resumen = elemento("div", "", "resumen-resultado");
  const encabezadoPagina = elemento("h1", "Your results", "titulo-resultado");
  const titulo = elemento("h2", "", aprobado ? "nota aprobada" : "nota no-aprobada");
  titulo.tabIndex = -1;
  titulo.setAttribute("aria-label", `Your score is ${nota}%.`);
  const cifra = elemento("span", `${nota}%`);
  cifra.setAttribute("aria-hidden", "true");
  titulo.append(cifra);
  const veredicto = elemento("p", aprobado ? "You passed." : "You didn't pass this time.", "estado-nota");
  veredicto.prepend(icono(aprobado ? "check" : "alert-circle"));
  // El conteo se lee como frase completa; las cifras grandes son solo visuales.
  const conteo = elemento("p", "", "conteo");
  conteo.append(elemento("span", `${correctas} of ${total} correct.`, "solo-lector"));
  for (const [cifraConteo, rotulo] of [[correctas, "Correct"], [total - correctas, "Incorrect"]]) {
    const parte = elemento("span", "", "parte-conteo");
    parte.setAttribute("aria-hidden", "true");
    parte.append(elemento("strong", String(cifraConteo)), elemento("span", rotulo));
    conteo.append(parte);
  }
  principal.replaceChildren(encabezadoPagina, resumen);
  // "Your results" ya titula la pantalla; la nota se anuncia con su aria-label.
  resumen.append(titulo, veredicto, conteo);

  if (falladas.length) {
    const titulos = seccionesMaterial(estado.material).map(seccion => seccion.titulo);
    const lista = elemento("ul", "", "revision");
    for (const fallo of falladas) {
      const item = elemento("li");
      item.dataset.id = fallo.id;
      item.append(elemento("h3", fallo.pregunta, "pregunta"));
      const detalle = elemento("dl");
      detalle.append(lineaRevision("You answered", fallo.tu_respuesta, "x", "respuesta-dada"));
      if (fallo.correcta != null) {
        detalle.append(lineaRevision("Correct answer", fallo.correcta, "check", "respuesta-correcta"));
      }
      if (fallo.explicacion) {
        detalle.append(lineaRevision("Why", fallo.explicacion));
      }
      item.append(detalle);
      // Solo se enlaza si la sección indicada existe en el material que tiene el vendedor.
      const indice = typeof fallo.seccion === "string" ? titulos.indexOf(fallo.seccion.trim()) : -1;
      if (fallo.seccion && indice >= 0) {
        const repasar = elemento("button", `Review \u201c${titulos[indice]}\u201d`, "boton secundario ir-seccion");
        repasar.prepend(icono("book-open"));
        repasar.addEventListener("click", () => mostrarMaterial(estado.material, indice, { repaso: fallo.id }));
        item.append(repasar);
      }
      lista.append(item);
    }
    const revision = elemento("section", "", "revision-resultado");
    const encabezado = elemento("h2", "Review these questions.");
    encabezado.id = "revision";
    encabezado.tabIndex = -1;
    revision.append(encabezado, lista);
    principal.append(revision);

    // En móvil la revisión queda debajo del resumen: un salto directo evita buscarla.
    const cantidad = falladas.length === 1 ? "1 missed question" : `${falladas.length} missed questions`;
    const saltar = elemento("button", `See ${cantidad}`, "boton secundario saltar-revision");
    saltar.append(icono("arrow-down"));
    saltar.addEventListener("click", () => {
      encabezado.focus({ preventScroll: true });
      encabezado.scrollIntoView({ block: "start" });
    });
    resumen.append(saltar);
  }

  const volver = elemento("button", "Back to the material", "boton principal");
  volver.prepend(icono("arrow-left"));
  volver.addEventListener("click", () => mostrarMaterial(estado.material, 0));
  resumen.append(volver);
  volverEntrada.hidden = false;
  if (volverA !== null && regresarAFallo(volverA)) return;
  titulo.focus();
  window.scrollTo(0, 0);
  // Al aprobar, la nota sube contando una vez. Es solo visual: el lector oye el aria-label.
  if (aprobado && !movimientoReducido.matches) {
    const inicio = performance.now();
    const paso = ahora => {
      const avance = Math.min(1, (ahora - inicio) / 700);
      cifra.textContent = `${Math.round(nota * (1 - (1 - avance) ** 3))}%`;
      if (avance < 1) requestAnimationFrame(paso);
      else titulo.classList.add("celebrar");
    };
    requestAnimationFrame(paso);
  }
}

entrada.addEventListener("submit", async evento => {
  evento.preventDefault();
  if (boton.disabled) return;
  for (const campo of [nombre, codigo]) {
    campo.removeAttribute("aria-invalid");
    campo.removeAttribute("aria-describedby");
  }
  error.textContent = "";
  boton.replaceChildren(elemento("span", "Enter"), icono("arrow-right"));
  const vendedor = nombre.value.trim();
  const clave = codigo.value.trim();
  const longitud = Array.from(vendedor).length;
  if (longitud < 2 || longitud > 40) {
    marcarError(nombre, "Enter your first and last name (2 to 40 characters).");
    return;
  }
  if (!clave) {
    marcarError(codigo, "Enter this week's code.");
    return;
  }
  boton.disabled = true;
  boton.setAttribute("aria-busy", "true");
  boton.replaceChildren(elemento("span", "Loading your training…"), girando());
  nombre.readOnly = codigo.readOnly = true;
  const temporizadorCarga = setTimeout(() => {
    avisoCarga.textContent = "Still loading. This can take a few seconds.";
  }, 4000);
  let reintentar = false;
  try {
    const material = await getContenido(clave);
    if (material.error === "codigo_invalido") {
      marcarError(codigo, "That code isn't valid. Ask your team lead for this week's code.");
      return;
    }
    if (material.error === "demasiados_intentos") {
      mostrarError(error, "Too many attempts. Wait a few minutes and try again.");
      return;
    }
    if (!material.ok) {
      mostrarError(error, "Couldn't load the training. Try again in a moment.");
      reintentar = true;
      return;
    }
    const partes = vendedor.split(/\s+/);
    const inicial = parte => Array.from(parte)[0];
    const iniciales = inicial(partes[0]) + (partes.length > 1 ? inicial(partes.at(-1)) : "");
    inicialesVendedor.textContent = iniciales.toLocaleUpperCase();
    nombreVendedor.textContent = vendedor;
    cabecera.hidden = false;
    Object.assign(estado, { nombre: vendedor, codigo: clave, material });
    try {
      localStorage.setItem(claveNombre, vendedor);
    } catch { /* La sesión sigue en memoria. */ }
    const pendiente = leerExamen();
    if (pendiente && examenRetomable(pendiente, material, vendedor, clave)) {
      iniciarExamen(material.preguntas, pendiente);
      return;
    }
    // Un examen guardado que ya no sirve (otro banco, otra persona): se empieza desde el examen.
    borrarExamen();
    mostrarMaterial(material, pendiente ? seccionesMaterial(material).length - 1 : null);
  } catch {
    mostrarError(error, "Couldn't connect. Check your internet and try again.");
    reintentar = true;
  } finally {
    clearTimeout(temporizadorCarga);
    avisoCarga.textContent = "";
    boton.removeAttribute("aria-busy");
    if (reintentar) boton.textContent = "Try again";
    else boton.replaceChildren(elemento("span", "Enter"), icono("arrow-right"));
    boton.disabled = false;
    nombre.readOnly = codigo.readOnly = false;
  }
});

// Al recargar a mitad del examen, se entra solo con los datos guardados y se retoma donde iba.
const examenPendiente = leerExamen();
if (examenPendiente?.nombre && examenPendiente.codigo) {
  nombre.value = examenPendiente.nombre;
  codigo.value = examenPendiente.codigo;
  boton.click();
}
