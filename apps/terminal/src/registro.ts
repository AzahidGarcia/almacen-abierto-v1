// Registro de sesiones: una persona, una sesión de terminal.
//
// Si la pistola pierde la señal (o se apaga) a media tarea, la sesión NO se
// borra: se guarda TERMINAL_RETOMA_MIN minutos. Cuando la persona vuelve a
// entrar con su usuario y contraseña, retoma la misma pantalla, con lo que ya
// había capturado. Si un comando se quedó sin respuesta, se reintenta con la
// MISMA llave de idempotencia: el servidor no lo aplica dos veces.
//
// Si la misma persona entra desde otra pistola mientras la primera sigue
// conectada, la primera se cierra con un aviso y la sesión pasa a la nueva.
import type { Conexion } from './conexion.js';
import { LimiteEntradas } from './limite.js';
import type { SesionRf } from './sesion.js';
import type { Idioma } from './textos.js';

interface Entrada {
  sesion: SesionRf;
  conexion: Conexion | null;
  vence: NodeJS.Timeout | null;
}

export class RegistroSesiones {
  private porUsuario = new Map<string, Entrada>();
  /** Intentos fallidos de entrada por pistola. */
  readonly limite: LimiteEntradas;
  /** Último idioma que usó cada persona (se olvida al reiniciar el servidor de terminal). */
  readonly idiomas = new Map<string, Idioma>();

  constructor(private retomaMs: number, intentosMax = 10) {
    this.limite = new LimiteEntradas(intentosMax);
  }

  /**
   * Una persona acaba de entrar en `nueva`. Si ya tenía una sesión, regresa
   * esa (para retomarla); si no, registra la nueva y regresa null.
   */
  alEntrar(usuario: string, nueva: SesionRf, conexion: Conexion): SesionRf | null {
    // Esta sesión pudo ser de otra persona antes (entró alguien más en la misma pistola).
    for (const [u, e] of this.porUsuario) if (u !== usuario && e.sesion === nueva) this.porUsuario.delete(u);
    const prev = this.porUsuario.get(usuario);
    if (prev && prev.sesion !== nueva && prev.sesion.modo !== 'adios') {
      if (prev.vence) clearTimeout(prev.vence);
      if (prev.conexion && prev.conexion !== conexion) prev.conexion.expulsar(prev.sesion.t('Entraste desde otra terminal. Esta se cerró.'));
      this.porUsuario.set(usuario, { sesion: prev.sesion, conexion, vence: null });
      return prev.sesion;
    }
    this.porUsuario.set(usuario, { sesion: nueva, conexion, vence: null });
    return null;
  }

  /** La conexión se cortó o se cerró: la sesión se guarda un rato, salvo que la persona haya salido. */
  desconectada(sesion: SesionRf, conexion: Conexion) {
    const usuario = sesion.usuario;
    const e = this.porUsuario.get(usuario);
    if (!e || e.sesion !== sesion || e.conexion !== conexion) return;
    if (sesion.modo === 'adios' || !this.retomaMs) {
      this.porUsuario.delete(usuario);
      if (sesion.modo !== 'adios') void sesion.cerrar().catch(() => undefined);
      return;
    }
    e.conexion = null;
    e.vence = setTimeout(() => {
      // Nadie volvió: se suelta la tarea y se cierra la sesión en el servidor.
      if (this.porUsuario.get(usuario) === e) this.porUsuario.delete(usuario);
      void sesion.cerrar().catch(() => undefined);
    }, this.retomaMs);
    e.vence.unref?.();
  }

  /** Sesiones guardadas (para pruebas y para el aviso al apagar). */
  get cuantas() {
    return this.porUsuario.size;
  }

  /** Al apagar el servidor de terminal: suelta tareas y cierra sesiones en el servidor. */
  async cerrarTodas() {
    const todas = [...this.porUsuario.values()];
    this.porUsuario.clear();
    await Promise.all(todas.map(async (e) => {
      if (e.vence) clearTimeout(e.vence);
      await e.sesion.cerrar().catch(() => undefined);
    }));
  }
}
