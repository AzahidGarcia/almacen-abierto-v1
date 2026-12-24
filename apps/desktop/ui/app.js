// Pantalla de conexión de la app de escritorio.
// Guarda la dirección del servidor en esta computadora y abre la PWA desde ahí.
// Si ya hay una guardada, conecta solo después de 2 segundos (con opción de cambiarla).
const CLAVE = 'almacen.servidor';
const formulario = document.getElementById('formulario');
const campo = document.getElementById('servidor');
const arranque = document.getElementById('arranque');
const estado = document.getElementById('estado');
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
    estado.textContent = arranque.checked ? 'Se abrirá al iniciar sesión.' : 'Ya no se abrirá al iniciar sesión.';
  } catch {
    estado.textContent = 'No se pudo cambiar el arranque con el sistema.';
  }
});

formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  const origen = direccionValida(campo.value.trim());
  if (!origen) {
    estado.textContent = 'Revisa la dirección: debe empezar con https://';
    campo.focus();
    return;
  }
  localStorage.setItem(CLAVE, origen);
  estado.textContent = `Conectando con ${origen}…`;
  window.location.href = `${origen}/`;
});

const guardada = localStorage.getItem(CLAVE);
leerArranque();
if (guardada) {
  campo.value = guardada;
  estado.textContent = `Conectando con ${guardada} en 2 segundos. Para cambiarla, escribe otra dirección.`;
  const espera = setTimeout(() => { window.location.href = `${guardada}/`; }, 2000);
  // Si la persona empieza a escribir, no se conecta sola.
  campo.addEventListener('input', () => { clearTimeout(espera); estado.textContent = ''; }, { once: true });
}
