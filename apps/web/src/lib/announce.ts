// Anuncios para lectores de pantalla (VoiceOver, TalkBack, NVDA, JAWS).
//
// Hay dos regiones "vivas" fijas en la página, invisibles en pantalla:
// - cortés (polite): se lee cuando el lector termina lo que estaba diciendo
//   (resultado de un escaneo, "Paso 2 de 4").
// - urgente (assertive): interrumpe (errores, "la sesión está por expirar").
// Las regiones existen desde que abre la app; si se crearan junto con el
// mensaje, varios lectores no lo leerían.

let polite: HTMLElement | null = null;
let assertive: HTMLElement | null = null;

function region(kind: 'polite' | 'assertive'): HTMLElement {
  const id = `aa-live-${kind}`;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.className = 'sr-only';
    el.setAttribute('aria-live', kind);
    el.setAttribute('aria-atomic', 'true');
    // Sin role=alert/status a propósito: aria-live basta en los lectores
    // actuales y así estas regiones ocultas no se confunden con los avisos
    // visibles de cada pantalla (las pruebas buscan getByRole('alert')).
    document.body.appendChild(el);
  }
  return el;
}

/** Crea las regiones al arrancar. */
export function ensureLiveRegions() {
  polite = region('polite');
  assertive = region('assertive');
}

/**
 * Lee un mensaje. Se vacía la región y se llena un instante después para
 * que el mismo texto dos veces seguidas ("Hecho.") también se anuncie.
 */
export function announce(text: string, kind: 'polite' | 'assertive' = 'polite') {
  if (!text || typeof document === 'undefined') return;
  const el = kind === 'assertive' ? (assertive ??= region('assertive')) : (polite ??= region('polite'));
  el.textContent = '';
  window.setTimeout(() => {
    el.textContent = text;
  }, 60);
}
