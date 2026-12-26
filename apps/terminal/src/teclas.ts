// Teclado de la terminal: convierte los bytes que manda la pistola en
// teclas (letras, Enter, Borrar, teclas de función y Ctrl+letra) y las
// teclas en acciones del modo terminal (Ayuda, Atrás, Salir…).
//
// El escáner de la pistola "teclea" el código y manda Enter: para el modo
// terminal un escaneo es igual que escribir el código a mano y presionar
// Enter. El carácter GS (0x1D) de las etiquetas GS1-128 se conserva como
// parte del código.
//
// Cada pistola manda las teclas de función distinto (VT100: ESC O P; VT220:
// ESC [ 11 ~; consola Linux: ESC [ [ A). Aquí se aceptan las tres. Para
// pistolas sin teclas de función hay atajos con Ctrl. Todo se puede cambiar
// con TERMINAL_TECLAS.
import { m } from './textos.js';

/** Acciones que se pueden asignar a una tecla. */
export const ACCIONES = ['ayuda', 'saltar', 'atras', 'salir', 'mas', 'acciones', 'terminar', 'cancelar', 'idioma', 'redibujar'] as const;
export type Accion = (typeof ACCIONES)[number];

/** Qué hace cada acción (para la pantalla de ayuda). Se traduce al pintar. */
export const NOMBRE_ACCION: Record<Accion, string> = {
  ayuda: m('Ayuda'), saltar: m('Saltar paso'), atras: m('Atras'), salir: m('Salir'), mas: m('Mas datos'),
  acciones: m('Excepciones'), terminar: m('Terminar/Cerrar'), cancelar: m('Cancelar'), idioma: m('Idioma'), redibujar: m('Redibujar'),
};

export type MapaTeclas = Record<Accion, string[]>;

/** Teclas de fábrica: teclas de función y, para pistolas sin ellas, Ctrl+letra. */
export const TECLAS_DE_FABRICA: MapaTeclas = {
  ayuda: ['F1', 'Ctrl-A'],
  saltar: ['F2', 'Ctrl-N'],
  atras: ['F3', 'Ctrl-B'],
  salir: ['F4', 'Ctrl-E'],
  mas: ['F5', 'Ctrl-D'],
  acciones: ['F6', 'Ctrl-O'],
  terminar: ['F9', 'Ctrl-T'],
  cancelar: ['Ctrl-X'],
  idioma: ['F7', 'Ctrl-G'],
  redibujar: ['Ctrl-L'],
};

/** Teclas que no se pueden asignar: las usa la propia terminal (control de flujo, Enter, Tab, Borrar). */
const RESERVADAS = new Set(['Ctrl-H', 'Ctrl-I', 'Ctrl-J', 'Ctrl-M', 'Ctrl-Q', 'Ctrl-S', 'Ctrl-[']);

/**
 * Lee TERMINAL_TECLAS: "accion=Tecla,Tecla;accion=Tecla". Lo que no se
 * menciona queda como de fábrica. Un error se avisa al arrancar (mejor que
 * una pistola que no puede salir de una pantalla).
 */
export function mapaDeTeclas(texto?: string): MapaTeclas {
  const mapa: MapaTeclas = { ...TECLAS_DE_FABRICA };
  if (!texto?.trim()) return mapa;
  for (const parte of texto.split(';')) {
    if (!parte.trim()) continue;
    const [accion, teclas] = parte.split('=').map((s) => s.trim());
    if (!accion || !(ACCIONES as readonly string[]).includes(accion)) throw new Error(`TERMINAL_TECLAS: "${accion}" no es una acción. Usa ${ACCIONES.join(', ')}.`);
    const lista = (teclas ?? '').split(',').map((s) => normalizarTecla(s)).filter(Boolean);
    for (const t of lista) {
      if (!/^(F([1-9]|1[0-2])|Ctrl-[A-Z\]\\^_])$/.test(t)) throw new Error(`TERMINAL_TECLAS: "${t}" no es una tecla válida (F1 a F12 o Ctrl-A a Ctrl-Z).`);
      if (RESERVADAS.has(t)) throw new Error(`TERMINAL_TECLAS: ${t} la usa la terminal (Enter, Tab, Borrar o pausa) y no se puede asignar.`);
    }
    mapa[accion as Accion] = lista;
  }
  // Idioma se agregó después: si una instalación ya usaba F7 o Ctrl-G para otra cosa, gana lo suyo.
  if (!/(^|;)\s*idioma\s*=/.test(texto)) {
    mapa.idioma = mapa.idioma.filter((t) => !ACCIONES.some((a) => a !== 'idioma' && mapa[a].includes(t)));
  }
  // Una tecla solo puede hacer una cosa.
  const vistas = new Map<string, Accion>();
  for (const a of ACCIONES) {
    for (const t of mapa[a]) {
      const otra = vistas.get(t);
      if (otra) throw new Error(`TERMINAL_TECLAS: ${t} está en "${otra}" y en "${a}".`);
      vistas.set(t, a);
    }
  }
  if (!mapa.salir.length) throw new Error('TERMINAL_TECLAS: "salir" necesita al menos una tecla.');
  return mapa;
}

/** "ctrl+x", "^X", "f1" → "Ctrl-X", "F1". */
function normalizarTecla(s: string): string {
  const t = s.trim();
  if (!t) return '';
  const ctrl = /^(?:ctrl[-+]|\^)(.)$/i.exec(t);
  if (ctrl) return `Ctrl-${ctrl[1]!.toUpperCase()}`;
  return t.toUpperCase();
}

/** Lo que se tecleó. */
export type Tecla =
  /** en: cuándo llegó (ms). Sirve para saber si lo mandó el escáner (llega todo junto) o una persona. */
  | { tipo: 'caracter'; ch: string; en?: number }
  | { tipo: 'enter' }
  | { tipo: 'borrar' }
  | { tipo: 'especial'; nombre: string }; // F1…F12, Ctrl-A…, Arriba, Abajo…

// Secuencias de escape de teclas de función (VT100, VT220/xterm y consola Linux).
const SECUENCIAS: Record<string, string> = {
  '\x1bOP': 'F1', '\x1bOQ': 'F2', '\x1bOR': 'F3', '\x1bOS': 'F4',
  '\x1b[11~': 'F1', '\x1b[12~': 'F2', '\x1b[13~': 'F3', '\x1b[14~': 'F4', '\x1b[15~': 'F5',
  '\x1b[17~': 'F6', '\x1b[18~': 'F7', '\x1b[19~': 'F8', '\x1b[20~': 'F9', '\x1b[21~': 'F10', '\x1b[23~': 'F11', '\x1b[24~': 'F12',
  '\x1b[[A': 'F1', '\x1b[[B': 'F2', '\x1b[[C': 'F3', '\x1b[[D': 'F4', '\x1b[[E': 'F5',
  '\x1b[A': 'Arriba', '\x1b[B': 'Abajo', '\x1b[C': 'Derecha', '\x1b[D': 'Izquierda',
  '\x1bOA': 'Arriba', '\x1bOB': 'Abajo', '\x1bOC': 'Derecha', '\x1bOD': 'Izquierda',
  '\x1b[3~': 'Suprimir',
};

/**
 * Lector de teclas. Guarda lo que llega a medias (una secuencia de escape
 * partida en dos paquetes) hasta que se completa.
 */
export class LectorTeclas {
  private pendiente = '';
  private ultimoFueCR = false;

  /** Agrega bytes y regresa las teclas completas. `ahora`: cuándo llegaron. */
  leer(datos: string, ahora = Date.now()): Tecla[] {
    const out: Tecla[] = [];
    let s = this.pendiente + datos;
    this.pendiente = '';
    let i = 0;
    while (i < s.length) {
      const ch = s[i]!;
      // Enter: \r, \n, \r\n o \r\0 cuentan como uno solo.
      if (ch === '\n' || ch === '\0') {
        if (!this.ultimoFueCR) out.push({ tipo: 'enter' });
        this.ultimoFueCR = false;
        i++;
        continue;
      }
      this.ultimoFueCR = false;
      if (ch === '\r') {
        out.push({ tipo: 'enter' });
        this.ultimoFueCR = true;
        i++;
        continue;
      }
      if (ch === '\x1b') {
        const resto = s.slice(i);
        const sec = Object.keys(SECUENCIAS).find((k) => resto.startsWith(k));
        if (sec) {
          out.push({ tipo: 'especial', nombre: SECUENCIAS[sec]! });
          i += sec.length;
          continue;
        }
        // ¿Es el principio de una secuencia que llegará completa en el siguiente paquete?
        // (resto empieza con ESC; las expresiones revisan lo que sigue después de él)
        const trasEsc = resto.slice(1);
        if (Object.keys(SECUENCIAS).some((k) => k.startsWith(resto)) || /^\[[0-9;]*$/.test(trasEsc)) {
          this.pendiente = resto;
          break;
        }
        // Secuencia que no conocemos: se descarta completa (ESC [ números letra) o solo el ESC.
        const desconocida = /^(\[[0-9;]*[~A-Za-z]|O.)/.exec(trasEsc);
        i += 1 + (desconocida ? desconocida[0].length : 0);
        continue;
      }
      if (ch === '\x7f' || ch === '\b') {
        out.push({ tipo: 'borrar' });
        i++;
        continue;
      }
      if (ch === '\x1d') {
        // GS de las etiquetas GS1-128: es parte del código escaneado.
        out.push({ tipo: 'caracter', ch, en: ahora });
        i++;
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code >= 1 && code <= 26) {
        out.push({ tipo: 'especial', nombre: `Ctrl-${String.fromCharCode(64 + code)}` });
        i++;
        continue;
      }
      if (code < 32) {
        i++; // otro control: se ignora
        continue;
      }
      out.push({ tipo: 'caracter', ch, en: ahora });
      i++;
    }
    s = '';
    return out;
  }

  /** Lo que quedó a medias (un ESC suelto) después de un rato: se descarta. */
  vaciar() {
    this.pendiente = '';
  }

  get esperando() {
    return this.pendiente.length > 0;
  }
}

/** Qué acción hace una tecla especial con este mapa (o null). */
export function accionDe(mapa: MapaTeclas, nombre: string): Accion | null {
  for (const a of ACCIONES) if (mapa[a].includes(nombre)) return a;
  return null;
}

/** Primera tecla de una acción, para el pie de la pantalla ("F3"). */
export function teclaDe(mapa: MapaTeclas, a: Accion): string {
  return mapa[a][0] ?? '';
}
