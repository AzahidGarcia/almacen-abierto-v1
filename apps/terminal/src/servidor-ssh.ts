// Transporte SSH (recomendado): todo viaja cifrado entre la pistola y el
// servidor de terminal. Usa la librería ssh2 (npm, solo JavaScript).
//
// Quién eres se decide en la pantalla de entrada del WMS (usuario y
// contraseña de siempre, con su límite de intentos). La capa SSH solo cifra
// y, si se define TERMINAL_SSH_CLAVE, pide además una contraseña compartida
// de los equipos (una barrera extra para que nadie ajeno llegue a la
// pantalla de entrada).
//
// El usuario SSH puede elegir el perfil de pantalla: conectarse como
// "20x16", "16x8", "40x8" u "80x24" fija ese tamaño; cualquier otro usuario
// usa TERMINAL_PERFIL (por defecto "auto": lo que reporte la pistola).
//
// No se permite nada más que la pantalla: ni ejecutar comandos, ni copiar
// archivos (sftp), ni redirigir puertos.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { AddressInfo } from 'node:net';
// ssh2 es CommonJS: en Node con ESM se importa completo (los nombres sueltos no se ven).
import ssh2, { type Connection, type PseudoTtyInfo } from 'ssh2';

const { Server } = ssh2;
import type { ConfigTerminal } from './config.js';
import { Conexion } from './conexion.js';
import { PERFILES, type PerfilPantalla } from './pantalla.js';
import type { RegistroSesiones } from './registro.js';

const igual = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export interface ServidorSsh {
  puerto: number;
  cerrar(): Promise<void>;
  /** Conexiones abiertas (para pruebas). */
  conexiones: Set<Conexion>;
}

export function iniciarSsh(cfg: ConfigTerminal, registro: RegistroSesiones, llave: string, opts: { hacerFetch?: typeof fetch } = {}): Promise<ServidorSsh> {
  const conexiones = new Set<Conexion>();
  const clientes = new Set<Connection>();
  const server = new Server({ hostKeys: [llave], ident: 'almacen-terminal' }, (client, info) => {
    clientes.add(client);
    // Sin esto, TCP junta paquetes chicos y cada pantalla espera ~40 ms de más (Nagle).
    (client as unknown as { setNoDelay?: (v: boolean) => void }).setNoDelay?.(true); // existe en ssh2, falta en sus tipos
    let perfil: 'auto' | PerfilPantalla | undefined;
    client.on('authentication', (ctx) => {
      if (ctx.username in PERFILES) perfil = ctx.username as PerfilPantalla;
      if (!cfg.sshClave) {
        // Sin contraseña SSH: se pasa directo a la pantalla de entrada del WMS.
        return ctx.accept();
      }
      if (ctx.method === 'password' && igual(ctx.password, cfg.sshClave)) return ctx.accept();
      return ctx.reject(['password']);
    });
    client.on('ready', () => {
      client.on('session', (acceptSession) => {
        const session = acceptSession();
        let tam: { ancho?: number; alto?: number } = {};
        let conexion: Conexion | null = null;
        session.on('pty', (accept, _reject, pty: PseudoTtyInfo) => {
          tam = { ancho: pty.cols, alto: pty.rows };
          accept?.();
        });
        session.on('window-change', (accept, _reject, w) => {
          accept?.();
          conexion?.redimensionar(w.cols, w.rows);
        });
        session.on('shell', (accept) => {
          const stream = accept();
          conexion = new Conexion({
            escribir: (d) => { if (stream.writable) stream.write(d); },
            cerrar: () => {
              try {
                stream.exit(0);
                stream.end();
              } catch {}
              client.end();
            },
          }, cfg, registro, { origen: info.ip, ...tam, perfil, hacerFetch: opts.hacerFetch });
          conexiones.add(conexion);
          const c = conexion;
          stream.on('data', (d: Buffer) => void c.recibir(d));
          stream.on('close', () => {
            c.cortada();
            conexiones.delete(c);
          });
          c.iniciar();
        });
        // Solo la pantalla: nada de comandos, archivos ni subsistemas.
        session.on('exec', (_accept, reject) => reject?.());
        session.on('subsystem', (_accept, reject) => reject?.());
        session.on('sftp', (_accept, reject) => reject?.());
        session.on('env', (accept) => accept?.());
      });
    });
    client.on('error', () => undefined); // una pistola que corta a medias no debe tumbar el servidor
    client.on('close', () => clientes.delete(client));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(cfg.sshPuerto, cfg.host, () => {
      const puerto = (server.address() as AddressInfo).port;
      resolve({
        puerto,
        conexiones,
        cerrar: () => new Promise<void>((ok) => {
          for (const c of clientes) c.end();
          server.close(() => ok());
        }),
      });
    });
  });
}
