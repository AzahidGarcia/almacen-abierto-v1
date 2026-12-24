// Transporte telnet: OPCIONAL y APAGADO por defecto (TERMINAL_TELNET=true lo
// enciende). Telnet manda todo en texto claro, contraseñas incluidas: úsalo
// solo en una red aislada para pistolas viejas que no tienen SSH. Al
// arrancar se avisa en el registro.
//
// Telnet mezcla en el mismo canal los datos y "comandos" del protocolo
// (empiezan con el byte 255, IAC). Aquí se piden tres cosas a la pistola:
//   - que no repita lo que se teclea (el servidor dibuja la entrada): WILL ECHO;
//   - que mande tecla por tecla y no línea por línea: WILL SUPPRESS-GO-AHEAD;
//   - que diga el tamaño de su pantalla: DO NAWS.
// Lo demás que mande el cliente se ignora.
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import type { ConfigTerminal } from './config.js';
import { Conexion } from './conexion.js';
import type { RegistroSesiones } from './registro.js';

const IAC = 255, DONT = 254, DO = 253, WONT = 252, WILL = 251, SB = 250, SE = 240;
const ECHO = 1, SGA = 3, NAWS = 31;

/** Quita los comandos telnet del flujo de bytes y avisa el tamaño (NAWS). */
export class LectorTelnet {
  private estado: 'datos' | 'iac' | 'opcion' | 'sb' | 'sb_iac' = 'datos';
  private sb: number[] = [];

  constructor(private alTamano: (ancho: number, alto: number) => void) {}

  leer(datos: Buffer): Buffer {
    const out: number[] = [];
    for (const b of datos) {
      switch (this.estado) {
        case 'datos':
          if (b === IAC) this.estado = 'iac';
          else out.push(b);
          break;
        case 'iac':
          if (b === IAC) {
            out.push(IAC); // IAC IAC = el byte 255
            this.estado = 'datos';
          } else if (b === SB) {
            this.sb = [];
            this.estado = 'sb';
          } else if (b === DO || b === DONT || b === WILL || b === WONT) this.estado = 'opcion';
          else this.estado = 'datos';
          break;
        case 'opcion':
          this.estado = 'datos'; // la opción se ignora: ya pedimos lo que necesitamos
          break;
        case 'sb':
          if (b === IAC) this.estado = 'sb_iac';
          else if (this.sb.length < 64) this.sb.push(b);
          break;
        case 'sb_iac':
          if (b === SE) {
            // NAWS: opción 31, ancho (2 bytes) y alto (2 bytes).
            if (this.sb[0] === NAWS && this.sb.length >= 5) this.alTamano(this.sb[1]! * 256 + this.sb[2]!, this.sb[3]! * 256 + this.sb[4]!);
            this.estado = 'datos';
          } else {
            if (b === IAC && this.sb.length < 64) this.sb.push(IAC);
            this.estado = 'sb';
          }
          break;
      }
    }
    return Buffer.from(out);
  }
}

export interface ServidorTelnet {
  puerto: number;
  cerrar(): Promise<void>;
}

export function iniciarTelnet(cfg: ConfigTerminal, registro: RegistroSesiones, opts: { hacerFetch?: typeof fetch } = {}): Promise<ServidorTelnet> {
  if (!cfg.telnet) return Promise.reject(new Error('Telnet está apagado (TERMINAL_TELNET no es true).'));
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.setNoDelay(true);
    socket.write(Buffer.from([IAC, WILL, ECHO, IAC, WILL, SGA, IAC, DO, NAWS]));
    // El tamaño llega por NAWS un instante después; se espera un poco antes del primer dibujo.
    let conexion: Conexion | null = null;
    let tam: { ancho?: number; alto?: number } = {};
    const antes: Buffer[] = [];
    const lector = new LectorTelnet((ancho, alto) => {
      tam = { ancho, alto };
      conexion?.redimensionar(ancho, alto);
    });
    const empezar = () => {
      if (conexion) return;
      conexion = new Conexion({
        escribir: (d) => { if (!socket.destroyed) socket.write(d); },
        cerrar: () => socket.end(),
      }, cfg, registro, { origen: socket.remoteAddress, ...tam, hacerFetch: opts.hacerFetch });
      conexion.iniciar();
      // Lo que llegó antes de dibujar (una tecla muy rápida) no se pierde.
      for (const d of antes.splice(0)) void conexion.recibir(d);
    };
    const espera = setTimeout(empezar, 200);
    socket.on('data', (d) => {
      const datos = lector.leer(d);
      if (!conexion && tam.ancho) {
        clearTimeout(espera);
        empezar();
      }
      if (!datos.length) return;
      if (conexion) void conexion.recibir(datos);
      else antes.push(datos);
    });
    socket.on('error', () => undefined);
    socket.on('close', () => {
      clearTimeout(espera);
      sockets.delete(socket);
      conexion?.cortada();
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(cfg.telnetPuerto, cfg.host, () => {
      resolve({
        puerto: (server.address() as AddressInfo).port,
        cerrar: () => new Promise<void>((ok) => {
          for (const s of sockets) s.destroy();
          server.close(() => ok());
        }),
      });
    });
  });
}
