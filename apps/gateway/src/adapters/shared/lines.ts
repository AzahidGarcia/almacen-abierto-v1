// Partir un flujo de bytes en lecturas (líneas).
//
// Los escáneres y básculas mandan cada lectura terminada en un "sufijo"
// (normalmente CR, LF o CR+LF). Algunos no mandan sufijo: entonces una lectura
// termina cuando el equipo se queda callado un momento (idleMs).
import { z } from 'zod';

/** Cómo se escribe el sufijo en la configuración. "auto" = CR o LF, lo que llegue. */
export const SuffixOption = z.string().default('auto')
  .describe('auto, CR, LF, CRLF, TAB, ETX, ninguno o el texto exacto');

/** Convierte el nombre del sufijo en el texto real (null = auto, '' = ninguno). */
export function parseSuffix(name: string): string | null {
  const named: Record<string, string | null> = { auto: null, CR: '\r', LF: '\n', CRLF: '\r\n', TAB: '\t', ETX: '\x03', ninguno: '' };
  if (name in named) return named[name]!;
  // Permite escribir "\r\n" con barras en el YAML.
  return name.replace(/\\r/g, '\r').replace(/\\n/g, '\n').replace(/\\t/g, '\t');
}

export class LineSplitter {
  private buf = '';
  private timer: NodeJS.Timeout | null = null;

  /**
   * suffix: null = CR o LF (auto); '' = sin sufijo (se corta por silencio).
   * onLine recibe cada lectura sin el sufijo y sin espacios a los lados.
   */
  constructor(private readonly suffix: string | null, private readonly onLine: (line: string) => void, private readonly idleMs = 60) {}

  push(chunk: Buffer | string): void {
    this.buf += typeof chunk === 'string' ? chunk : chunk.toString('latin1');
    // Una lectura nunca es tan larga; si pasa, es basura del puerto.
    if (this.buf.length > 65_536) this.buf = this.buf.slice(-4096);
    if (this.suffix === '') {
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), this.idleMs);
      return;
    }
    const parts = this.suffix === null ? this.buf.split(/\r\n|\r|\n/) : this.buf.split(this.suffix);
    // Con "auto", un CR al final puede ser la mitad de un CRLF: esperamos al siguiente pedazo.
    this.buf = parts.pop() ?? '';
    for (const p of parts) this.emit(p);
  }

  /** Entrega lo que quede (al cerrar o por silencio). */
  flush(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    const rest = this.buf;
    this.buf = '';
    this.emit(rest);
  }

  private emit(line: string) {
    // eslint-disable-next-line no-control-regex -- los equipos sí mandan caracteres de control (STX/ETX)
    const clean = line.replace(/^[\x02\s]+|[\x03\s]+$/g, ''); // quita STX/ETX y espacios
    if (clean) this.onLine(clean);
  }
}
