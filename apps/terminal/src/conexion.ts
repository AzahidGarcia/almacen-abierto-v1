// Una conexión de una pistola (por SSH o telnet). Une tres cosas:
//   - el canal de bytes (lo que llega del teclado y lo que se manda a la pantalla),
//   - la sesión de la persona (sesion.ts),
//   - la pantalla de texto (pantalla.ts), que solo manda lo que cambió.
// También cuida el tiempo de inactividad y el pitido (BEL) en los errores.
import { StringDecoder } from 'node:string_decoder';
import { ClienteApi } from './api.js';
import type { ConfigTerminal } from './config.js';
import { Pantalla, aTexto, partir, tamanoPantalla, type PerfilPantalla } from './pantalla.js';
import { SesionRf } from './sesion.js';
import { LectorTeclas, accionDe } from './teclas.js';
import type { RegistroSesiones } from './registro.js';

/** Por dónde se mandan los bytes a la pistola (lo pone el transporte: SSH o telnet). */
export interface Canal {
  escribir(datos: string): void;
  cerrar(): void;
}

export interface DatosConexion {
  /** Dirección de la pistola (para la bitácora del servidor). */
  origen?: string;
  /** Tamaño que reportó el cliente (pty de SSH o NAWS de telnet). */
  ancho?: number;
  alto?: number;
  /** Perfil pedido por la conexión (por ejemplo el usuario SSH "20x16"); si no, el de la configuración. */
  perfil?: 'auto' | PerfilPantalla;
  /** fetch a usar (las pruebas lo cambian para ver qué se manda). */
  hacerFetch?: typeof fetch;
}

export class Conexion {
  sesion: SesionRf;
  readonly pantalla: Pantalla;
  private lector = new LectorTeclas();
  private decoder = new StringDecoder('utf8');
  private erroresVistos = 0;
  private inactividad: NodeJS.Timeout | null = null;
  private escTimer: NodeJS.Timeout | null = null;
  private cerrada = false;
  private perfil: 'auto' | PerfilPantalla;
  /** Bytes mandados a la pantalla (para medir cuánto pesa cada pantalla en enlaces lentos). */
  bytesEnviados = 0;
  /** Se llama cada vez que se terminó de dibujar (lo usan las pruebas y el bench). */
  alDibujar: (() => void) | null = null;
  /** Cola de lo que llega: los paquetes se atienden en orden. */
  private trabajo: Promise<void> = Promise.resolve();

  constructor(private canal: Canal, private cfg: ConfigTerminal, private registro: RegistroSesiones, datos: DatosConexion = {}) {
    this.perfil = datos.perfil ?? cfg.perfil;
    const { ancho, alto } = tamanoPantalla(this.perfil, { ancho: datos.ancho, alto: datos.alto });
    this.pantalla = new Pantalla(ancho, alto, cfg.acentos);
    const api = new ClienteApi(cfg.apiUrl, datos.origen, datos.hacerFetch);
    this.sesion = new SesionRf(api, {
      teclas: cfg.teclas,
      idioma: cfg.idioma,
      unicode: cfg.acentos,
      idiomaDe: {
        leer: (usuario) => this.registro.idiomas.get(usuario),
        guardar: (usuario, idioma) => void this.registro.idiomas.set(usuario, idioma),
      },
      alEntrar: (usuario, nueva) => this.registro.alEntrar(usuario, nueva, this),
      limite: {
        bloqueado: () => this.registro.limite.bloqueado(datos.origen ?? 'desconocido'),
        fallo: () => this.registro.limite.fallo(datos.origen ?? 'desconocido'),
      },
    });
    this.reiniciarInactividad();
  }

  /** Primer dibujo (al abrir la conexión). */
  iniciar() {
    this.dibujar();
  }

  /** Llegaron bytes de la pistola. */
  recibir(datos: Buffer | string) {
    if (this.cerrada) return;
    this.reiniciarInactividad();
    const texto = typeof datos === 'string' ? datos : this.decoder.write(datos);
    const teclas = this.lector.leer(texto);
    // Un ESC suelto (sin el resto de la secuencia) se descarta si no llega nada más.
    if (this.escTimer) clearTimeout(this.escTimer);
    if (this.lector.esperando) this.escTimer = setTimeout(() => this.lector.vaciar(), 300);
    this.trabajo = this.trabajo.then(async () => {
      for (const t of teclas) {
        if (this.cerrada) return;
        if (t.tipo === 'especial') {
          const a = accionDe(this.cfg.teclas, t.nombre);
          if (!a) continue;
          if (a === 'redibujar') this.pantalla.olvidar();
          await this.atender({ tipo: 'accion', accion: a });
        } else await this.atender(t);
      }
      this.dibujar();
    });
    return this.trabajo;
  }

  private async atender(t: Parameters<SesionRf['atender']>[0]) {
    // Si tarda (comando o consulta), se avisa en pantalla que se está trabajando.
    const aviso = setTimeout(() => {
      if (this.sesion.ocupado && !this.cerrada) this.dibujar({ tipo: 'aviso', texto: this.sesion.t('Enviando...') });
    }, 250);
    try {
      await this.sesion.atender(t);
    } finally {
      clearTimeout(aviso);
    }
    // ¿La persona tenía una sesión anterior (se cortó la señal)? Se retoma esa.
    if (this.sesion.reemplazo) {
      this.sesion = this.sesion.reemplazo;
      this.sesion.reemplazo = null;
      this.erroresVistos = this.sesion.errores;
      this.pantalla.olvidar();
    }
  }

  /** La pistola cambió de tamaño (pty de SSH o NAWS de telnet). */
  redimensionar(ancho: number, alto: number) {
    if (this.perfil !== 'auto') return; // con perfil fijo se ignora lo que diga el cliente
    const t = tamanoPantalla('auto', { ancho, alto });
    if (t.ancho === this.pantalla.ancho && t.alto === this.pantalla.alto) return;
    this.pantalla.redimensionar(t.ancho, t.alto);
    this.dibujar();
  }

  /** Dibuja la vista actual (solo lo que cambió) y suena si hubo un error nuevo. */
  dibujar(mensaje?: { tipo: 'ok' | 'aviso' | 'error'; texto: string }) {
    if (this.cerrada) return;
    const vista = this.sesion.vista(this.pantalla.ancho, this.pantalla.alto);
    if (mensaje) vista.mensaje = mensaje;
    this.pantalla.acentos = this.sesion.unicode;
    let out = this.pantalla.dibujar(vista);
    if (this.sesion.errores !== this.erroresVistos) {
      if (this.cfg.sonido) out = `\x07${out}`;
      this.erroresVistos = this.sesion.errores;
    }
    if (out) {
      this.bytesEnviados += Buffer.byteLength(out);
      this.canal.escribir(out);
    }
    this.alDibujar?.();
    if (this.sesion.modo === 'adios' && !mensaje) this.cerrar();
  }

  /**
   * Cierra avisando en pantalla. Si otra conexión de la misma persona tomó la
   * sesión, el registro ya lo sabe (avisarRegistro = false).
   */
  expulsar(texto: string, avisarRegistro = false) {
    if (this.cerrada) return;
    // El aviso se parte al ancho de la pantalla (algunas terminales no saltan de renglón solas).
    const renglones = partir(aTexto(texto, this.sesion.unicode), this.pantalla.ancho).slice(0, this.pantalla.alto);
    this.canal.escribir(`\x1b[H\x1b[2J${renglones.map((r, i) => `\x1b[${i + 1};1H${r}`).join('')}`);
    this.cerrar(avisarRegistro);
  }

  private reiniciarInactividad() {
    if (this.inactividad) clearTimeout(this.inactividad);
    if (!this.cfg.inactividadMs) return;
    this.inactividad = setTimeout(() => {
      // La tarea en curso queda guardada un rato (TERMINAL_RETOMA_MIN) para retomarla al volver a entrar.
      this.expulsar(this.sesion.t('Sesión cerrada por inactividad. Vuelve a conectar.'), true);
    }, this.cfg.inactividadMs);
    this.inactividad.unref?.();
  }

  /** Cierra la conexión. La sesión queda en el registro para retomarla (salvo que se haya cerrado). */
  cerrar(avisarRegistro = true) {
    if (this.cerrada) return;
    this.cerrada = true;
    if (this.inactividad) clearTimeout(this.inactividad);
    if (this.escTimer) clearTimeout(this.escTimer);
    if (avisarRegistro) this.registro.desconectada(this.sesion, this);
    // Un momento para que salga lo último que se dibujó.
    setTimeout(() => this.canal.cerrar(), 50).unref?.();
  }

  /** El transporte avisó que se cortó (la pistola perdió la señal o colgó). */
  cortada() {
    if (this.cerrada) return;
    this.cerrada = true;
    if (this.inactividad) clearTimeout(this.inactividad);
    if (this.escTimer) clearTimeout(this.escTimer);
    this.registro.desconectada(this.sesion, this);
  }

  get estaCerrada() {
    return this.cerrada;
  }

  /** Espera a que se atienda todo lo que llegó (para pruebas). */
  listo() {
    return this.trabajo;
  }
}
