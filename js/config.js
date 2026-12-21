// Una URL de Apps Script por marca. index.html (raíz, AT&T) marca la página con data-marca="att"; verizon/index.html no lleva marca.
// Deja una URL vacía para usar el modo demo con esa marca.
const URLS = {
  verizon: "https://script.google.com/macros/s/AKfycbw0Czr-eqPpfMw1folaCIZrGcUwnBfXZ8b1TTeuoA2BEaC74SUyZxAGuH_jyZsZ6-YkKg/exec",
  att: "https://script.google.com/macros/s/AKfycbwDFzmVjcPwrpfqGPEczlaBryNV4nrzbRLZbctFhELKz1FZy3UlEAaO7sBM9GVeuglK/exec",
};

// La raíz no lleva data-marca y es Verizon. Una marca desconocida no cae en la URL de otra marca:
// queda sin URL (null) y el sitio muestra un error de configuración en vez de enviar a otro equipo.
const marca = document.documentElement.dataset.marca || "verizon";
export const API_URL = Object.hasOwn(URLS, marca) ? URLS[marca] : null;
