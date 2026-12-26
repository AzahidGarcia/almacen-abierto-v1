// Pantalla de conexión de la app de escritorio.
// Guarda la dirección del servidor en esta computadora y abre la PWA desde ahí.
// Si ya hay una guardada, conecta solo después de 2 segundos (con opción de cambiarla).
const CLAVE = 'almacen.servidor';
const formulario = document.getElementById('formulario');
const campo = document.getElementById('servidor');
const arranque = document.getElementById('arranque');
const estado = document.getElementById('estado');

// ---------- Idioma ----------
// Mismas reglas que la app web (scripts/idiomas/README.md): la clave es el texto
// en español y, si falta la traducción, sale el español. Los textos fijos del
// HTML llevan data-t. Esta pantalla no usa módulos ni compilación, por eso su
// traductor es esta versión mínima.
const IDIOMAS = {
  'es-MX': 'Español (México)', 'es-419': 'Español (Latinoamérica)', en: 'English', 'en-GB': 'English (UK)', 'zh-CN': '简体中文',
  ja: '日本語', 'pt-BR': 'Português (Brasil)', 'pt-PT': 'Português (Portugal)', de: 'Deutsch',
};
const CADENA = { 'es-MX': [], 'en-GB': ['en-GB', 'en'], 'pt-PT': ['pt-PT', 'pt-BR'] };
const CLAVE_IDIOMA = 'almacen.idioma';
const selector = document.getElementById('idioma');
let catalogos = [];
/** Lo último que se dijo en el renglón de estado, para volver a decirlo al cambiar de idioma. */
let ultimoEstado = null;

function t(texto, vars = {}) {
  const hallado = catalogos.find((c) => c[texto]);
  return (hallado ? hallado[texto] : texto).replace(/\{(\w+)\}/g, (todo, n) => (n in vars ? vars[n] : todo));
}
/** Escribe en el renglón de estado (recibe el texto en español). */
function decir(texto, vars) {
  ultimoEstado = texto ? [texto, vars] : null;
  estado.textContent = texto ? t(texto, vars) : '';
}
/** Marca un texto para el extractor; se traduce en decir(). */
const m = (texto) => texto;

async function ponerIdioma(idioma) {
  const lista = CADENA[idioma] || [idioma];
  catalogos = await Promise.all(lista.map((c) => fetch(`idiomas/${c}.json`).then((r) => r.json()).catch(() => ({}))));
  document.documentElement.lang = idioma;
  for (const el of document.querySelectorAll('[data-t]')) {
    // El original en español se guarda una vez: es la clave.
    el.dataset.t = el.dataset.t || el.textContent.replace(/\s+/g, ' ').trim();
    el.textContent = t(el.dataset.t);
  }
  if (ultimoEstado) estado.textContent = t(...ultimoEstado);
}
for (const [codigo, nombre] of Object.entries(IDIOMAS)) selector.add(new Option(nombre, codigo));
const idiomaGuardado = localStorage.getItem(CLAVE_IDIOMA);
selector.value = idiomaGuardado in IDIOMAS ? idiomaGuardado : 'es-MX';
selector.addEventListener('change', () => {
  localStorage.setItem(CLAVE_IDIOMA, selector.value);
  void ponerIdioma(selector.value);
});
if (selector.value !== 'es-MX') void ponerIdioma(selector.value);

// Funciones nativas de Tauri (solo existen dentro de la app de escritorio).
const invoke = window.__TAURI__ ? window.__TAURI__.core.invoke : null;

/** Solo https, salvo localhost para pruebas: la sesión no debe viajar sin cifrar. */
function direccionValida(texto) {
  try {
    const u = new URL(texto);
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    return u.protocol === 'https:' || (u.protocol === 'http:' && local) ? u.origin : null;
  } catch {
    return null;
  }
}

async function leerArranque() {
  if (!invoke) { arranque.disabled = true; return; }
  try { arranque.checked = await invoke('plugin:autostart|is_enabled'); } catch { arranque.disabled = true; }
}

arranque.addEventListener('change', async () => {
  if (!invoke) return;
  try {
    await invoke(arranque.checked ? 'plugin:autostart|enable' : 'plugin:autostart|disable');
    decir(arranque.checked ? m('Se abrirá al iniciar sesión.') : m('Ya no se abrirá al iniciar sesión.'));
  } catch {
    decir(m('No se pudo cambiar el arranque con el sistema.'));
  }
});

formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  const origen = direccionValida(campo.value.trim());
  if (!origen) {
    decir(m('Revisa la dirección: debe empezar con https://'));
    campo.focus();
    return;
  }
  localStorage.setItem(CLAVE, origen);
  decir(m('Conectando con {servidor}…'), { servidor: origen });
  window.location.href = `${origen}/`;
});

const guardada = localStorage.getItem(CLAVE);
leerArranque();
if (guardada) {
  campo.value = guardada;
  decir(m('Conectando con {servidor} en 2 segundos. Para cambiarla, escribe otra dirección.'), { servidor: guardada });
  const espera = setTimeout(() => { window.location.href = `${guardada}/`; }, 2000);
  // Si la persona empieza a escribir o cambia de idioma, no se conecta sola.
  selector.addEventListener('change', () => clearTimeout(espera), { once: true });
  campo.addEventListener('input', () => { clearTimeout(espera); decir(''); }, { once: true });
}
