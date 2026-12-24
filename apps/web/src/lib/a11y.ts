// Preferencias de accesibilidad de cada persona.
//
// Se guardan en el dispositivo (para que apliquen desde el primer segundo y
// sin red) y en el servidor con el comando me.set_accessibility (para que la
// sigan a cualquier pistola o computadora). Al entrar, manda lo del servidor.
//
// Qué hace cada una y cómo se activa: docs/manuales/accesibilidad.md.
import { useSyncExternalStore } from 'react';
import { command, query } from './api';

export type Contrast = 'normal' | 'alto' | 'alto-oscuro';

export interface A11yPrefs {
  contrast?: Contrast;
  /** Letra propia encima de la del tema: 1 = igual, 2 = el doble. */
  textScale?: number;
  reduceMotion?: boolean;
  sound?: boolean;
  soundVolume?: number;
  vibration?: boolean;
  /** Leer en voz alta la instrucción de cada paso de la pistola. */
  voice?: boolean;
  /** Confirmar diciendo el dígito de control o "listo". */
  voiceConfirm?: boolean;
  voiceRate?: number;
  /** Minutos de aviso antes de que expire la sesión (vacío = el de la organización). */
  sessionWarningMinutes?: number;
}

/** Valores por defecto: igual que antes de existir estas preferencias (sonido y vibración prendidos, voz apagada). */
export const A11Y_DEFAULTS = {
  contrast: 'normal' as Contrast, textScale: 1, reduceMotion: false, sound: true, soundVolume: 0.6,
  vibration: true, voice: false, voiceConfirm: false, voiceRate: 1,
};
export type ResolvedA11y = typeof A11Y_DEFAULTS & { sessionWarningMinutes?: number };

const KEY = 'a11y';

/** Lee lo guardado en el dispositivo. Respeta el ajuste anterior de alto contraste ("hc"). */
function loadLocal(): A11yPrefs {
  let saved: A11yPrefs = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as A11yPrefs;
  } catch {
    saved = {};
  }
  if (saved.contrast === undefined && localStorage.getItem('hc') === '1') saved.contrast = 'alto';
  return saved;
}

let prefs: A11yPrefs = loadLocal();
const subs = new Set<() => void>();
/** Quien necesita reaccionar a un cambio (por ejemplo el tema de colores). */
const listeners = new Set<(p: ResolvedA11y) => void>();

/** Preferencias con sus valores por defecto. Si la persona nunca eligió contraste, se sigue al sistema operativo. */
export function getA11y(): ResolvedA11y {
  const systemContrast = typeof matchMedia === 'function' && matchMedia('(prefers-contrast: more)').matches;
  const systemMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    ...A11Y_DEFAULTS,
    contrast: prefs.contrast ?? (systemContrast ? 'alto' : 'normal'),
    reduceMotion: prefs.reduceMotion ?? systemMotion,
    ...Object.fromEntries(Object.entries(prefs).filter(([k, v]) => v !== undefined && k !== 'contrast' && k !== 'reduceMotion')),
  } as ResolvedA11y;
}

/** Lo que la persona eligió (sin valores por defecto), para la pantalla de preferencias. */
export function getSavedA11y(): A11yPrefs {
  return { ...prefs };
}

/** Registra una función que se llama cada vez que cambian las preferencias. */
export function onA11yChange(fn: (p: ResolvedA11y) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Pone en la página las marcas que usan los estilos (styles.css). */
export function applyA11y() {
  const p = getA11y();
  const root = document.documentElement;
  root.dataset.contrast = p.contrast;
  root.dataset.reduceMotion = String(p.reduceMotion);
  root.style.setProperty('--user-scale', String(p.textScale));
}

function changed() {
  localStorage.setItem(KEY, JSON.stringify(prefs));
  // Se conserva la marca anterior para quien todavía la lea.
  localStorage.setItem('hc', prefs.contrast && prefs.contrast !== 'normal' ? '1' : '0');
  applyA11y();
  const resolved = getA11y();
  listeners.forEach((fn) => fn(resolved));
  subs.forEach((s) => s());
}

/**
 * Cambia una o varias preferencias. Se aplica al instante y se manda al
 * servidor; si no hay red o no hay sesión, queda guardada en el dispositivo.
 */
export function setA11y(patch: A11yPrefs, { sync = true } = {}) {
  prefs = { ...prefs, ...patch };
  // Las llaves en undefined se quitan (por ejemplo "usar el aviso de la organización").
  for (const k of Object.keys(prefs) as (keyof A11yPrefs)[]) if (prefs[k] === undefined) delete prefs[k];
  changed();
  if (!sync) return;
  // Se espera un momento: al arrastrar una barra (tamaño de letra, volumen)
  // llegan muchos cambios seguidos y basta con guardar el último.
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    void command('me.set_accessibility', { prefs, replace: true }).catch(() => undefined);
  }, 700);
}
let saveTimer: number | undefined;

/** Al entrar: trae las preferencias guardadas en el servidor (mandan sobre las del dispositivo). */
export async function loadA11yFromServer(): Promise<void> {
  try {
    const out = await query<{ prefs: A11yPrefs }>('view.my_accessibility');
    // Si la persona nunca guardó nada, se queda lo del dispositivo. No se sube
    // solo: en una pistola compartida podría ser de otra persona.
    if (!Object.keys(out.prefs ?? {}).length) return;
    prefs = { ...(out.prefs ?? {}) };
    changed();
  } catch {
    // Sin red o sin permiso: se queda lo del dispositivo.
  }
}

/** Hook para que un componente se redibuje cuando cambian las preferencias. */
export function useA11y(): ResolvedA11y {
  useSyncExternalStore((cb) => {
    subs.add(cb);
    return () => {
      subs.delete(cb);
    };
  }, () => prefs);
  return getA11y();
}

// Se aplica en cuanto carga la app (antes de pedir nada al servidor).
if (typeof document !== 'undefined') applyA11y();
