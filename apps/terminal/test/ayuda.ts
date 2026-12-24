// Ayudas de las pruebas de punta a punta del modo terminal:
//   - el servidor REAL del WMS escuchando en un puerto, con la base de pruebas
//     (mismo patrón que apps/server/test/equipos-cable.test.ts);
//   - el servidor de terminal (SSH y, si se pide, telnet) apuntando a él;
//   - una "pistola" simulada: un cliente SSH de verdad (ssh2) que pide una
//     pantalla de cierto tamaño y lleva lo que le llega a una terminal virtual.
import type { AddressInfo } from 'node:net';
import { serve, type ServerType } from '@hono/node-server';
import ssh2 from 'ssh2';
import { createApp } from '../../server/src/http/app.js';
import { basicWarehouse, createTestEnv, makeUser, run, type TestEnv } from '../../server/test/helpers.js';
import { leerConfig, type ConfigTerminal } from '../src/config.js';
import { TerminalVirtual } from '../src/pantalla.js';

const { Client, utils } = ssh2;
import { iniciarServidorTerminal, type ServidorTerminal } from '../src/servidor.js';

/** Comandos que llegaron al servidor del WMS desde la terminal (nombre, entrada y llave). */
export interface ComandoVisto { nombre: string; input: Record<string, unknown>; idempotencyKey: string; ruleData?: Record<string, unknown> }

export interface Banco {
  env: TestEnv;
  apiUrl: string;
  term: ServidorTerminal;
  cfg: ConfigTerminal;
  vistos: ComandoVisto[];
  /** Si devuelve true para un comando, la respuesta "se pierde" (el servidor sí lo aplicó). */
  perderRespuesta: ((nombre: string) => boolean) | null;
  /** Lo que el servidor de terminal escribió en su registro al arrancar. */
  logs: string[];
  cerrar(): Promise<void>;
}

export const CLAVE = 'password-1234';

/** Levanta base de pruebas, servidor del WMS y servidor de terminal. */
export async function levantar(over: Partial<ConfigTerminal> = {}): Promise<Banco> {
  const env = await createTestEnv();
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  await basicWarehouse(env, 'WH1');
  const app = createApp(env.services);
  let http: ServerType | undefined;
  const port = await new Promise<number>((resolve) => {
    http = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' }, (info: AddressInfo) => resolve(info.port));
  });
  const apiUrl = `http://127.0.0.1:${port}`;
  const banco = { vistos: [] as ComandoVisto[], perderRespuesta: null as Banco['perderRespuesta'] };
  // fetch que anota cada comando que la terminal manda al servidor.
  const hacerFetch: typeof fetch = async (url, init) => {
    const ruta = String(url);
    const m = /\/api\/commands\/([^/?]+)/.exec(ruta);
    const res = await fetch(url, init);
    if (m) {
      const body = JSON.parse(String(init?.body ?? '{}')) as { input: Record<string, unknown>; idempotencyKey: string; ruleData?: Record<string, unknown> };
      const nombre = decodeURIComponent(m[1]!);
      banco.vistos.push({ nombre, input: body.input, idempotencyKey: body.idempotencyKey, ruleData: body.ruleData });
      if (banco.perderRespuesta?.(nombre)) {
        banco.perderRespuesta = null;
        throw new TypeError('fetch failed'); // se cortó la red después de que el servidor lo aplicó
      }
    }
    return res;
  };
  const cfg: ConfigTerminal = {
    ...leerConfig({
      TERMINAL_API_URL: apiUrl, TERMINAL_HOST: '127.0.0.1', TERMINAL_SSH_PUERTO: '0', TERMINAL_TELNET_PUERTO: '0',
      TERMINAL_SSH_LLAVE: utils.generateKeyPairSync('ed25519').private, TERMINAL_INACTIVIDAD_MIN: '0',
    }),
    ...over,
  };
  const logs: string[] = [];
  const term = await iniciarServidorTerminal(cfg, { hacerFetch, log: (s) => logs.push(s) });
  return Object.assign(banco, {
    env, apiUrl, term, cfg, logs,
    cerrar: async () => {
      await term.cerrar();
      await new Promise((r) => http?.close(r));
      await env.close();
    },
  });
}

/** Operador de piso con su contraseña. */
export const operador = (env: TestEnv, username: string) => makeUser(env, username, ['operator']);

/** Una pistola con emulador de terminal, conectada por SSH. */
export class Pistola {
  readonly t: TerminalVirtual;
  private stream: import('ssh2').ClientChannel | null = null;
  private client = new Client();
  cerrada = false;

  private constructor(public ancho: number, public alto: number) {
    this.t = new TerminalVirtual(ancho, alto);
  }

  /** Conecta por SSH pidiendo una pantalla (pty) de ancho × alto. `usuarioSsh` puede ser un perfil (20x16). */
  static conectar(puerto: number, opts: { ancho?: number; alto?: number; usuarioSsh?: string; claveSsh?: string } = {}): Promise<Pistola> {
    const ancho = opts.ancho ?? 20;
    const alto = opts.alto ?? 16;
    const p = new Pistola(ancho, alto);
    return new Promise((resolve, reject) => {
      p.client.on('ready', () => {
        // Como un cliente SSH interactivo real (OpenSSH lo hace): sin esperar a juntar paquetes.
        p.client.setNoDelay(true);
        p.client.shell({ term: 'vt100', cols: ancho, rows: alto }, (err, stream) => {
          if (err) return reject(err);
          p.stream = stream;
          stream.on('data', (d: Buffer) => {
            p.t.escribir(d.toString('utf8'));
            p.revisar();
          });
          stream.on('close', () => { p.cerrada = true; });
          resolve(p);
        });
      });
      p.client.on('error', reject);
      p.client.on('close', () => { p.cerrada = true; });
      p.client.connect({
        host: '127.0.0.1', port: puerto, username: opts.usuarioSsh ?? 'pistola', password: opts.claveSsh,
        tryKeyboard: false, readyTimeout: 5000, hostVerifier: () => true,
      });
    });
  }

  /** Lo que se ve en la pantalla. */
  get pantalla() {
    return this.t.texto();
  }

  /** Escáner: manda el código y Enter de un jalón (llega en un solo paquete). */
  escanear(codigo: string) {
    this.stream!.write(`${codigo}\r`);
  }

  /** Manda bytes tal cual (teclas de función, Ctrl…). */
  escribir(bytes: string) {
    this.stream!.write(bytes);
  }

  /** Persona: tecla por tecla con pausas (más de 35 ms entre teclas: no parece escáner). */
  async teclear(texto: string, enter = true) {
    for (const ch of texto) {
      this.stream!.write(ch);
      await new Promise((r) => setTimeout(r, 45));
    }
    if (enter) this.stream!.write('\r');
  }

  private esperando: { re: RegExp; ok: (txt: string) => void }[] = [];

  /** Revisa, cada vez que llegan bytes, si ya se ve lo que se espera. */
  private revisar() {
    if (!this.esperando.length) return;
    const txt = this.pantalla;
    const plano = txt.replace(/ *\n */g, ' ');
    this.esperando = this.esperando.filter((w) => {
      if (!w.re.test(plano)) return true;
      w.ok(txt);
      return false;
    });
  }

  /**
   * Espera a que la pantalla muestre algo (o falla mostrando lo que había).
   * Los renglones se juntan con un espacio: en 20 columnas un mensaje se parte en varios.
   * Se revisa en cuanto llegan bytes (sin sondeo): sirve también para medir tiempos.
   */
  esperar(re: RegExp, ms = 10_000): Promise<string> {
    const txt = this.pantalla;
    if (re.test(txt.replace(/ *\n */g, ' '))) return Promise.resolve(txt);
    return new Promise((resolve, reject) => {
      const w = { re, ok: (t: string) => { clearTimeout(timer); resolve(t); } };
      const timer = setTimeout(() => {
        this.esperando = this.esperando.filter((x) => x !== w);
        reject(new Error(`La pantalla no mostró ${re}. Se veía:\n${this.pantalla}`));
      }, ms);
      this.esperando.push(w);
    });
  }

  /** Corta la conexión de golpe (la pistola perdió la señal). */
  cortar() {
    this.client.end();
  }
}

/** F-teclas como las manda un VT220. */
export const F = { F1: '\x1b[11~', F2: '\x1b[12~', F3: '\x1b[13~', F4: '\x1b[14~', F5: '\x1b[15~', F6: '\x1b[17~', F9: '\x1b[20~' };
