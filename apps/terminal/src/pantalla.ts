// Pantalla de texto para pistolas con emulador de terminal (VT100/VT220).
//
// Tres piezas, todas puras (sin red ni estado global):
//   1. aTexto: deja el texto en ASCII seguro (sin acentos) salvo que se pidan.
//   2. acomodar: reparte una Vista (título, líneas, mensaje, entrada y pie)
//      en una cuadrícula de ancho × alto caracteres.
//   3. Pantalla.dibujar: compara la cuadrícula nueva con la anterior y solo
//      manda lo que cambió (en enlaces lentos cada byte cuenta).
//
// Solo se usan secuencias VT100 básicas: mover el cursor (ESC[f;cH) y borrar
// la pantalla (ESC[2J). Nada de colores ni de ocultar el cursor: las
// terminales viejas no los entienden.

/** Tamaños de pantalla comunes en pistolas (columnas × renglones). */
export const PERFILES = {
  '20x16': { ancho: 20, alto: 16 },
  '16x8': { ancho: 16, alto: 8 },
  '40x8': { ancho: 40, alto: 8 },
  '80x24': { ancho: 80, alto: 24 },
} as const;
export type PerfilPantalla = keyof typeof PERFILES;

/** Límites para el tamaño que reporta el cliente (si manda algo raro). */
export const ANCHO_MIN = 16;
export const ALTO_MIN = 8;
export const ANCHO_MAX = 132;
export const ALTO_MAX = 60;

/**
 * Tamaño a usar. Con un perfil fijo se usa ese. Con "auto" se usa lo que
 * reporta el cliente (SSH pty o telnet NAWS); si no reporta, 80×24.
 */
export function tamanoPantalla(perfil: 'auto' | PerfilPantalla, cliente?: { ancho?: number; alto?: number }): { ancho: number; alto: number } {
  if (perfil !== 'auto') return { ...PERFILES[perfil] };
  const ancho = cliente?.ancho && cliente.ancho > 0 ? cliente.ancho : 80;
  const alto = cliente?.alto && cliente.alto > 0 ? cliente.alto : 24;
  return {
    ancho: Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, ancho)),
    alto: Math.min(ALTO_MAX, Math.max(ALTO_MIN, alto)),
  };
}

/** Lo que se quiere mostrar; acomodar() decide dónde va cada cosa. */
export interface Vista {
  titulo: string;
  /** Texto corto a la derecha del título (por ejemplo el avance "2/5"); siempre se ve. */
  tituloDerecha?: string;
  /** Cuerpo: instrucción, datos de la tarea, opciones. Se parten al ancho. */
  lineas: string[];
  /** Mensaje de resultado o de error (se muestra arriba de la entrada). */
  mensaje?: { tipo: 'ok' | 'aviso' | 'error'; texto: string } | null;
  /** Lo que la persona va tecleando (o escaneando). Sin entrada, no hay renglón de captura. */
  entrada?: { valor: string; oculta?: boolean } | null;
  /** Teclas disponibles ("F1 Ayuda F3 Atras"). */
  pie: string;
}

// Letras que no son ASCII y su reemplazo (lo demás sin acento se resuelve con normalize).
const REEMPLAZOS: Record<string, string> = {
  'ñ': 'n', 'Ñ': 'N', '¿': '', '¡': '', '→': '->', '←': '<-', '↑': '^', '↓': 'v', '·': '-', '•': '-', '×': 'x',
  '°': 'o', 'ß': 'ss', 'ẞ': 'SS', 'æ': 'ae', 'ø': 'o', '…': '...', '–': '-', '—': '-', '“': '"', '”': '"', '‘': "'", '’': "'", '«': '"', '»': '"', '€': 'EUR',
};

/**
 * Deja el texto listo para la terminal: sin caracteres de control y, salvo
 * que se pidan acentos, solo ASCII imprimible (los acentos se quitan y lo que
 * no tiene equivalente se cambia por "?").
 */
export function aTexto(s: string, acentos = false): string {
  // eslint-disable-next-line no-control-regex
  const sinControl = s.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  if (acentos) return sinControl;
  let out = '';
  for (const ch of sinControl) {
    if (ch >= ' ' && ch <= '~') out += ch;
    else if (ch in REEMPLAZOS) out += REEMPLAZOS[ch];
    else {
      const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      out += base.length === 1 && base >= ' ' && base <= '~' ? base : '?';
    }
  }
  return out;
}

// ---------------------------------------------------------------------
// Ancho en columnas. En una terminal, cada letra china o japonesa ocupa dos
// columnas; todo lo demás, una. Las cuentas van en columnas, no en letras.
// ---------------------------------------------------------------------

/** ¿La letra ocupa dos columnas? (rangos "Wide" y "Fullwidth" de Unicode UAX #11) */
const DOBLE = /[\u1100-\u115f\u2e80-\u303e\u3041-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u;

/** Columnas que ocupa un texto. */
export function anchoDe(s: string): number {
  let n = 0;
  for (const ch of s) n += DOBLE.test(ch) ? 2 : 1;
  return n;
}

/** Corta un texto para que quepa en `ancho` columnas, sin partir una letra doble a la mitad. */
export function recortar(s: string, ancho: number): string {
  let out = '';
  let n = 0;
  for (const ch of s) {
    n += DOBLE.test(ch) ? 2 : 1;
    if (n > ancho) break;
    out += ch;
  }
  return out;
}

/** Rellena con espacios hasta `ancho` columnas. */
const rellenar = (s: string, ancho: number) => s + ' '.repeat(Math.max(0, ancho - anchoDe(s)));

/** Una casilla por columna: la segunda mitad de una letra doble queda como ''. */
const casillas = (s: string) => [...s].flatMap((ch) => (DOBLE.test(ch) ? [ch, ''] : [ch]));

/** Signos que no deben quedar al principio de un renglón en chino y japonés. */
const NO_INICIA = /[。、，．！？：；）」』】〉》ー]/;

/** Parte una palabra larga; en chino y japonés no hay espacios y se puede cortar entre letras. */
function cortarLarga(palabra: string, ancho: number): string[] {
  const out: string[] = [];
  let linea = '';
  for (const ch of palabra) {
    if (linea && anchoDe(linea) + anchoDe(ch) > ancho) {
      const letras = [...linea];
      // La puntuación se baja junto con la letra anterior.
      const ultima = NO_INICIA.test(ch) && letras.length > 1 ? letras.pop()! : '';
      out.push(letras.join(''));
      linea = ultima;
    }
    linea += ch;
  }
  out.push(linea);
  return out;
}

/** Parte un texto en renglones de cierto ancho (por palabras; una palabra larga se corta). */
export function partir(texto: string, ancho: number): string[] {
  const out: string[] = [];
  for (const parrafo of texto.split('\n')) {
    let linea = '';
    for (const palabra of parrafo.split(/ +/)) {
      if (!palabra) continue;
      let p = palabra;
      if (linea && anchoDe(linea) + 1 + anchoDe(p) > ancho) {
        out.push(linea);
        linea = '';
      }
      if (anchoDe(p) > ancho) {
        // Palabra más larga que la pantalla (un código de 30 dígitos en 20 columnas, o una frase en japonés).
        const pedazos = cortarLarga(p, ancho);
        p = pedazos.pop()!;
        out.push(...pedazos);
      }
      linea = linea ? `${linea} ${p}` : p;
    }
    out.push(linea);
  }
  return out;
}

/** Cuadrícula ya acomodada: un texto por renglón, todos del mismo ancho, y dónde va el cursor. */
export interface Cuadricula {
  renglones: string[];
  cursor: { renglon: number; columna: number };
}

const ajustar = (s: string, ancho: number) => rellenar(recortar(s, ancho), ancho);

/**
 * Acomoda la vista en ancho × alto:
 *   renglón 0           título
 *   renglones 1 …       cuerpo (lo que no cabe se corta; el último visible termina en ">")
 *   arriba de la entrada mensaje (tiene prioridad sobre el cuerpo)
 *   penúltimo           entrada "> valor"
 *   último              pie con las teclas (una columna menos: escribir la última
 *                       columna del último renglón hace que algunas terminales
 *                       recorran la pantalla hacia arriba)
 */
export function acomodar(v: Vista, ancho: number, alto: number, acentos = false): Cuadricula {
  const limpio = (s: string) => aTexto(s, acentos);
  const filas: string[] = new Array(alto).fill('');
  const derecha = v.tituloDerecha ? limpio(v.tituloDerecha) : '';
  const titulo = limpio(v.titulo).toUpperCase();
  // El título se corta para que lo de la derecha (el avance) siempre quepa.
  filas[0] = derecha ? `${rellenar(recortar(titulo, Math.max(0, ancho - anchoDe(derecha) - 1)), ancho - anchoDe(derecha))}${derecha}` : titulo;
  const conEntrada = !!v.entrada;
  const renglonEntrada = alto - 2;
  // Espacio entre el título y la entrada (o el pie si no hay entrada).
  const libres = alto - 2 - (conEntrada ? 1 : 0);
  let mensaje: string[] = [];
  if (v.mensaje?.texto) {
    const marca = v.mensaje.tipo === 'error' ? '! ' : v.mensaje.tipo === 'aviso' ? '* ' : '';
    mensaje = partir(limpio(marca + v.mensaje.texto), ancho);
    // El mensaje deja al menos un renglón para la instrucción, si la hay.
    const max = Math.max(1, libres - (v.lineas.length ? 1 : 0));
    if (mensaje.length > max) {
      mensaje = mensaje.slice(0, max);
      mensaje[max - 1] = `${recortar(mensaje[max - 1]!, ancho - 1)}~`;
    }
  }
  let cuerpo = v.lineas.flatMap((l) => partir(limpio(l), ancho));
  const lugarCuerpo = libres - mensaje.length;
  if (cuerpo.length > lugarCuerpo) {
    cuerpo = cuerpo.slice(0, Math.max(0, lugarCuerpo));
    if (cuerpo.length) cuerpo[cuerpo.length - 1] = `${ajustar(cuerpo[cuerpo.length - 1]!, ancho - 1)}>`;
  }
  cuerpo.forEach((l, i) => { filas[1 + i] = l; });
  mensaje.forEach((l, i) => { filas[1 + libres - mensaje.length + i] = l; });
  let cursor = { renglon: alto - 1, columna: 0 };
  if (conEntrada) {
    const valor = v.entrada!.oculta ? '*'.repeat(v.entrada!.valor.length) : limpio(v.entrada!.valor);
    // Si lo tecleado no cabe, se ve el final (lo último que se escribió).
    let visible = valor;
    while (anchoDe(visible) > ancho - 3) visible = [...visible].slice(1).join('');
    filas[renglonEntrada] = `> ${visible}`;
    cursor = { renglon: renglonEntrada, columna: Math.min(ancho - 1, 2 + anchoDe(visible)) };
  }
  filas[alto - 1] = ajustar(limpio(v.pie), ancho - 1);
  return { renglones: filas.map((f, i) => (i === alto - 1 ? ajustar(f, ancho - 1) : ajustar(f, ancho))), cursor };
}

const ESC = '\x1b[';
const ir = (renglon: number, columna: number) => `${ESC}${renglon + 1};${columna + 1}H`;

/**
 * Pantalla de una conexión: recuerda lo que ya se mandó y en cada dibujo
 * solo manda los pedazos de renglón que cambiaron.
 */
export class Pantalla {
  private previa: Cuadricula | null = null;

  /** acentos: mandar UTF-8 tal cual (puede cambiar si la persona cambia de idioma). */
  constructor(public ancho: number, public alto: number, public acentos = false) {}

  /** Cambia el tamaño (la terminal se giró o se cambió de perfil): el siguiente dibujo es completo. */
  redimensionar(ancho: number, alto: number) {
    this.ancho = ancho;
    this.alto = alto;
    this.previa = null;
  }

  /** Olvida lo mandado: el siguiente dibujo borra y pinta todo (por ejemplo al reconectar). */
  olvidar() {
    this.previa = null;
  }

  /** Bytes a mandar para pasar de lo que hay a esta vista. */
  dibujar(v: Vista): string {
    const nueva = acomodar(v, this.ancho, this.alto, this.acentos);
    let out = '';
    if (!this.previa) {
      out += `${ESC}H${ESC}2J`;
      nueva.renglones.forEach((r, i) => {
        const texto = r.trimEnd();
        if (texto) out += ir(i, 0) + texto;
      });
    } else {
      for (let i = 0; i < nueva.renglones.length; i++) {
        if (this.previa.renglones[i] === nueva.renglones[i]) continue;
        // Se compara por columnas: una letra doble ocupa dos casillas.
        const antes = casillas(this.previa.renglones[i] ?? '');
        const ahora = casillas(nueva.renglones[i]!);
        // Solo el tramo que cambió: del primer carácter distinto al último distinto.
        let ini = 0;
        while (ini < ahora.length && ahora[ini] === antes[ini]) ini++;
        let fin = ahora.length - 1;
        while (fin > ini && ahora[fin] === antes[fin]) fin--;
        out += ir(i, ini) + ahora.slice(ini, fin + 1).join('');
      }
    }
    const c = nueva.cursor;
    if (out || !this.previa || this.previa.cursor.renglon !== c.renglon || this.previa.cursor.columna !== c.columna) out += ir(c.renglon, c.columna);
    this.previa = nueva;
    return out;
  }
}

/** Convierte lo mandado a la terminal de vuelta en una cuadrícula de texto (para pruebas y el simulador). */
export class TerminalVirtual {
  renglones: string[][];
  renglon = 0;
  columna = 0;
  pitidos = 0;

  constructor(public ancho: number, public alto: number) {
    this.renglones = Array.from({ length: alto }, () => new Array(ancho).fill(' '));
  }

  escribir(datos: string) {
    for (let i = 0; i < datos.length; i++) {
      const ch = String.fromCodePoint(datos.codePointAt(i)!);
      if (ch.length > 1) i++; // letra de dos unidades UTF-16
      if (ch === '\x07') {
        this.pitidos++;
        continue;
      }
      if (ch === '\x1b' && datos[i + 1] === '[') {
        // ESC [ números letra
        let j = i + 2;
        let params = '';
        while (j < datos.length && /[0-9;]/.test(datos[j]!)) params += datos[j++];
        const fin = datos[j];
        if (fin === 'H') {
          const [r, c] = params.split(';').map((n) => Number(n || 1));
          this.renglon = (r ?? 1) - 1;
          this.columna = (c ?? 1) - 1;
        } else if (fin === 'J' && params === '2') {
          for (const r of this.renglones) r.fill(' ');
        }
        i = j;
        continue;
      }
      if (ch === '\r') {
        this.columna = 0;
        continue;
      }
      if (ch === '\n') {
        this.renglon = Math.min(this.alto - 1, this.renglon + 1);
        continue;
      }
      if (this.renglon < this.alto && this.columna < this.ancho) {
        const fila = this.renglones[this.renglon]!;
        fila[this.columna] = ch;
        // La segunda mitad de una letra doble queda vacía, como en una terminal real.
        if (DOBLE.test(ch) && this.columna + 1 < this.ancho) fila[this.columna + 1] = '';
      }
      this.columna += anchoDe(ch);
    }
  }

  /** La pantalla como texto, un renglón por línea (sin espacios al final). */
  texto(): string {
    return this.renglones.map((r) => r.join('').trimEnd()).join('\n');
  }
}
