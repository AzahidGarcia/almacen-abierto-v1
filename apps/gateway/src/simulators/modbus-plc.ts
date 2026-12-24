// Simulador de un PLC de sorter por Modbus TCP (sin hardware).
//
// Abre un servidor Modbus TCP de verdad (funciones 03, 06 y 16) con el mismo
// mapa de registros que usa el adaptador por defecto, y por dentro corre la
// misma lógica de PLC que el simulador OPC UA (SorterSimCore).
//
// Uso desde la terminal (el técnico puede probar también con cualquier
// herramienta Modbus, como un "Modbus poll"):
//   PORT=5020 pnpm exec tsx src/simulators/modbus-plc.ts
// Los carriles 1 a 4 existen. Escribe un código y Enter para simular una lectura del túnel.
import net from 'node:net';
import { pathToFileURL } from 'node:url';
import { registersToText, textToRegisters } from '../adapters/modbus-plc.js';
import { SorterSimCore, type SorterSimOptions } from './opcua-plc.js';

export interface ModbusSimLayout {
  requestBase: number;
  confirmBase: number;
  scanBase: number;
  containerRegs: number;
  scanRegs: number;
}

const DEFAULT_LAYOUT: ModbusSimLayout = { requestBase: 0, confirmBase: 20, scanBase: 40, containerRegs: 10, scanRegs: 32 };

export class ModbusPlcSimulator {
  readonly core: SorterSimCore;
  /** 200 holding registers, todos en 0 al arrancar. */
  readonly registers = new Uint16Array(200);
  private server?: net.Server;
  private sockets = new Set<net.Socket>();
  private l: ModbusSimLayout;

  constructor(opts: SorterSimOptions, layout: Partial<ModbusSimLayout> = {}) {
    this.core = new SorterSimCore(opts);
    this.l = { ...DEFAULT_LAYOUT, ...layout };
  }

  /** Arranca en el puerto dado (0 = uno libre) y regresa el puerto real. */
  async listen(port = 0, host = '127.0.0.1'): Promise<number> {
    this.server = net.createServer((socket) => {
      this.sockets.add(socket);
      let buffer = Buffer.alloc(0);
      socket.on('data', (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        // Puede llegar más de un pedido junto, o uno en pedazos.
        while (buffer.length >= 7) {
          const length = buffer.readUInt16BE(4);
          if (buffer.length < 6 + length) break;
          const frame = buffer.subarray(0, 6 + length);
          buffer = buffer.subarray(6 + length);
          socket.write(this.handle(frame));
        }
      });
      socket.on('error', () => {});
      socket.on('close', () => this.sockets.delete(socket));
    });
    await new Promise<void>((resolve) => this.server!.listen(port, host, resolve));
    return (this.server!.address() as net.AddressInfo).port;
  }

  /** Corta todas las conexiones (simula un cable desconectado). */
  dropConnections() {
    for (const s of this.sockets) s.destroy();
  }

  async close() {
    this.core.stop();
    this.dropConnections();
    await new Promise<void>((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }

  /** Atiende un pedido Modbus y arma la respuesta. */
  private handle(frame: Buffer): Buffer {
    const header = frame.subarray(0, 7);
    const pdu = frame.subarray(7);
    const fn = pdu[0]!;
    const reply = (body: Buffer) => {
      const h = Buffer.from(header);
      h.writeUInt16BE(body.length + 1, 4);
      return Buffer.concat([h, body]);
    };
    const exception = (code: number) => reply(Buffer.from([fn | 0x80, code]));
    const inRange = (addr: number, count: number) => addr + count <= this.registers.length && count > 0 && count <= 125;

    this.syncToRegisters();
    if (fn === 0x03) {
      const addr = pdu.readUInt16BE(1), count = pdu.readUInt16BE(3);
      if (!inRange(addr, count)) return exception(2);
      const body = Buffer.alloc(2 + count * 2);
      body.writeUInt8(0x03, 0); body.writeUInt8(count * 2, 1);
      for (let i = 0; i < count; i++) body.writeUInt16BE(this.registers[addr + i]!, 2 + i * 2);
      return reply(body);
    }
    if (fn === 0x06) {
      const addr = pdu.readUInt16BE(1);
      if (!inRange(addr, 1)) return exception(2);
      this.registers[addr] = pdu.readUInt16BE(3);
      this.syncFromRegisters();
      return reply(Buffer.from(pdu.subarray(0, 5))); // eco del pedido
    }
    if (fn === 0x10) {
      const addr = pdu.readUInt16BE(1), count = pdu.readUInt16BE(3);
      if (!inRange(addr, count)) return exception(2);
      for (let i = 0; i < count; i++) this.registers[addr + i] = pdu.readUInt16BE(6 + i * 2);
      this.syncFromRegisters();
      return reply(Buffer.from(pdu.subarray(0, 5)));
    }
    return exception(1); // función no soportada
  }

  /** Lo que escribe el WMS pasa a la lógica del PLC. */
  private syncFromRegisters() {
    const { requestBase: r, confirmBase: c, scanBase: s, containerRegs: n } = this.l;
    const regs = Array.from(this.registers);
    this.core.request.container = registersToText(regs.slice(r, r + n));
    this.core.request.lane = String(regs[r + n]);
    this.core.request.seq = regs[r + n + 1]!;
    this.core.confirm.ackSeq = regs[c + n + 4]!;
    this.core.scan.ackSeq = regs[s + 1]!;
  }

  /** Lo que escribe la lógica del PLC aparece en los registros. */
  private syncToRegisters() {
    const { requestBase: r, confirmBase: c, scanBase: s, containerRegs: n, scanRegs } = this.l;
    const k = this.core;
    this.registers[r + n + 2] = k.request.ackSeq;
    this.registers.set(textToRegisters(k.confirm.container, n), c);
    this.registers[c + n] = Number(k.confirm.lane) || 0;
    this.registers[c + n + 1] = k.confirm.ok ? 1 : 0;
    this.registers[c + n + 2] = k.confirm.reasonCode;
    this.registers[c + n + 3] = k.confirm.seq;
    this.registers[s] = k.scan.seq;
    this.registers[s + 2] = k.scan.data.length;
    this.registers.set(textToRegisters(k.scan.data, scanRegs), s + 3);
  }
}

async function main() {
  const sim = new ModbusPlcSimulator({ lanes: ['1', '2', '3', '4'], acceptMs: 20, travelMs: 1500 });
  const port = await sim.listen(Number(process.env.PORT ?? 5020), process.env.HOST ?? '127.0.0.1');
  console.log(`PLC simulado (Modbus TCP) en ${process.env.HOST ?? '127.0.0.1'}:${port}, unidad 1. Carriles 1 a 4.`);
  console.log('Escribe un código y Enter para simular una lectura del túnel.');
  process.stdin.on('data', (d) => { const code = d.toString().trim(); if (code) sim.core.scanBox(code); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
