// Adaptador Modbus TCP para bandas y sorters con PLC.
//
// Modbus TCP es el protocolo industrial más viejo y más soportado: casi
// cualquier PLC lo habla, aunque no tenga OPC UA. Solo maneja "registros" de
// 16 bits, así que aquí:
//   - los textos (código de la caja, lectura del túnel) van en ASCII, 2 letras
//     por registro (la primera en el byte alto; "byteSwap" lo invierte);
//   - el carril es un número (el mapa "lanes" traduce nombres del WMS a números);
//   - el motivo de rechazo es un código numérico ("reasonCodes" lo traduce).
//
// El intercambio es el mismo de buzones con secuencia que el adaptador OPC UA
// (ver PlcHandshake en opcua-plc.ts). Mapa de registros por defecto
// (holding registers, dirección base 0, todo configurable):
//
//   Petición  (base 0):   0-9 contenedor · 10 carril · 11 Seq · 12 AckSeq (lo escribe el PLC)
//   Confirma  (base 20):  0-9 contenedor · 10 carril · 11 Ok (1/0) · 12 código de motivo · 13 Seq · 14 AckSeq (lo escribe el WMS)
//   Escáner   (base 40):  0 Seq · 1 AckSeq (lo escribe el WMS) · 2 largo en letras · 3.. datos
//
// El cliente Modbus TCP está aquí mismo (unas 100 líneas, sin dependencias):
// funciones 03 (leer registros), 06 (escribir uno) y 16 (escribir varios),
// según la especificación pública de modbus.org.
import net from 'node:net';
import { z } from 'zod';
import type { DeviceAdapter, DeviceCommand, DeviceEvent, DeviceKind } from '@almacen/device-contract';
import { PlcHandshake, type PlcStatus, type PlcTags } from './opcua-plc.js';
import { m, t } from '../textos.js';

// ---------------------------------------------------------------------------
// Cliente Modbus TCP mínimo
// ---------------------------------------------------------------------------

/** Nombres de las excepciones Modbus (sección 7 de la especificación). */
const MODBUS_EXCEPTIONS: Record<number, string> = {
  1: 'función no permitida', 2: 'dirección de registro no permitida', 3: 'valor no permitido',
  4: 'falla del equipo', 6: 'equipo ocupado', 10: 'ruta de gateway no disponible', 11: 'el equipo destino no respondió',
};

export class ModbusTcpClient {
  private socket?: net.Socket;
  private buffer = Buffer.alloc(0);
  private transactionId = 0;
  private pending = new Map<number, { resolve: (pdu: Buffer) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>();

  constructor(private host: string, private port: number, private unitId = 1, private timeoutMs = 1000) {}

  /** Conecta si hace falta (si se cayó la red, el siguiente pedido reconecta). */
  private async ensureConnected(): Promise<net.Socket> {
    if (this.socket && !this.socket.destroyed) return this.socket;
    const socket = net.createConnection({ host: this.host, port: this.port });
    socket.setNoDelay(true);
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => { socket.destroy(); reject(new Error(`sin respuesta de ${this.host}:${this.port}`)); }, this.timeoutMs);
      socket.once('connect', () => { clearTimeout(t); resolve(); });
      socket.once('error', (e) => { clearTimeout(t); reject(e); });
    });
    socket.on('data', (d) => this.onData(d));
    socket.on('error', () => {}); // el cierre se maneja en 'close'
    socket.on('close', () => {
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error('se cerró la conexión Modbus')); }
      this.pending.clear();
      this.buffer = Buffer.alloc(0);
    });
    this.socket = socket;
    return socket;
  }

  /** Arma cada respuesta completa a partir del flujo TCP (una respuesta puede llegar en pedazos). */
  private onData(chunk: Buffer) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 7) {
      const length = this.buffer.readUInt16BE(4); // bytes que siguen: unidad + PDU
      if (this.buffer.length < 6 + length) return;
      const tid = this.buffer.readUInt16BE(0);
      const pdu = this.buffer.subarray(7, 6 + length);
      this.buffer = this.buffer.subarray(6 + length);
      const p = this.pending.get(tid);
      if (!p) continue;
      this.pending.delete(tid);
      clearTimeout(p.timer);
      if (pdu[0]! & 0x80) p.reject(new Error(`excepción Modbus: ${MODBUS_EXCEPTIONS[pdu[1]!] ?? `código ${pdu[1]}`}`));
      else p.resolve(Buffer.from(pdu));
    }
  }

  /** Manda un PDU con su encabezado MBAP y espera la respuesta. */
  private async request(pdu: Buffer): Promise<Buffer> {
    const socket = await this.ensureConnected();
    this.transactionId = (this.transactionId + 1) & 0xffff;
    const tid = this.transactionId;
    const header = Buffer.alloc(7);
    header.writeUInt16BE(tid, 0);         // id de transacción
    header.writeUInt16BE(0, 2);           // protocolo: 0 = Modbus
    header.writeUInt16BE(pdu.length + 1, 4); // largo: unidad + PDU
    header.writeUInt8(this.unitId, 6);    // unidad (esclavo)
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(tid);
        reject(new Error('el PLC no respondió a tiempo'));
      }, this.timeoutMs);
      this.pending.set(tid, { resolve, reject, timer });
      socket.write(Buffer.concat([header, pdu]));
    });
  }

  /** Función 03: leer holding registers. */
  async readHolding(address: number, count: number): Promise<number[]> {
    const pdu = Buffer.alloc(5);
    pdu.writeUInt8(0x03, 0); pdu.writeUInt16BE(address, 1); pdu.writeUInt16BE(count, 3);
    const res = await this.request(pdu);
    const out: number[] = [];
    for (let i = 0; i < count; i++) out.push(res.readUInt16BE(2 + i * 2));
    return out;
  }

  /** Función 06: escribir un registro. */
  async writeSingle(address: number, value: number): Promise<void> {
    const pdu = Buffer.alloc(5);
    pdu.writeUInt8(0x06, 0); pdu.writeUInt16BE(address, 1); pdu.writeUInt16BE(value & 0xffff, 3);
    await this.request(pdu);
  }

  /** Función 16: escribir varios registros seguidos. */
  async writeMultiple(address: number, values: number[]): Promise<void> {
    const pdu = Buffer.alloc(6 + values.length * 2);
    pdu.writeUInt8(0x10, 0); pdu.writeUInt16BE(address, 1); pdu.writeUInt16BE(values.length, 3); pdu.writeUInt8(values.length * 2, 5);
    values.forEach((v, i) => pdu.writeUInt16BE(v & 0xffff, 6 + i * 2));
    await this.request(pdu);
  }

  close() {
    this.socket?.destroy();
    this.socket = undefined;
  }
}

// ---------------------------------------------------------------------------
// Texto <-> registros
// ---------------------------------------------------------------------------

/** "AB12" -> [0x4142, 0x3132]; rellena con ceros hasta "regs" registros. */
export function textToRegisters(text: string, regs: number, byteSwap = false): number[] {
  const bytes = Buffer.alloc(regs * 2);
  bytes.write(text.slice(0, regs * 2), 'latin1');
  const out: number[] = [];
  for (let i = 0; i < regs; i++) {
    const hi = bytes[i * 2]!, lo = bytes[i * 2 + 1]!;
    out.push(byteSwap ? (lo << 8) | hi : (hi << 8) | lo);
  }
  return out;
}

/** Lo contrario: se corta en el primer byte 0 (o en "length" letras si se da). */
export function registersToText(regs: number[], byteSwap = false, length?: number): string {
  const bytes: number[] = [];
  for (const r of regs) {
    const hi = (r >> 8) & 0xff, lo = r & 0xff;
    if (byteSwap) bytes.push(lo, hi); else bytes.push(hi, lo);
  }
  let end = bytes.indexOf(0);
  if (end < 0) end = bytes.length;
  if (length !== undefined) end = Math.min(end, length);
  return Buffer.from(bytes.slice(0, end)).toString('latin1');
}

// ---------------------------------------------------------------------------
// Configuración y adaptador
// ---------------------------------------------------------------------------

const ConfigSchema = z.object({
  deviceCode: z.string().min(1).max(64),
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535).default(502),
  unitId: z.number().int().min(0).max(255).default(1),
  /** Dónde empieza cada buzón. scanBase null = el PLC no tiene escáner. */
  requestBase: z.number().int().min(0).default(0),
  confirmBase: z.number().int().min(0).default(20),
  scanBase: z.number().int().min(0).nullable().default(40),
  /** Registros para el código de la caja (2 letras por registro). */
  containerRegs: z.number().int().min(1).max(32).default(10),
  /** Registros para una lectura del túnel. */
  scanRegs: z.number().int().min(1).max(120).default(32),
  byteSwap: z.boolean().default(false),
  /** Nombre del carril en el WMS -> número en el PLC (si no está, se usa el número tal cual). */
  lanes: z.record(z.string(), z.number().int().min(0).max(65535)).default({}),
  /** Código de motivo del PLC -> texto para el WMS. */
  reasonCodes: z.record(z.string(), z.string()).default({
    1: m('carril inexistente'), 2: m('carril lleno'), 3: m('sin lectura'), 4: m('caja fuera de medida'), 5: m('no llegó al desviador'),
  }),
  pollMs: z.number().int().min(10).default(100),
  acceptTimeoutMs: z.number().int().min(50).default(2000),
  /** Tiempo máximo de respuesta del PLC a cada pedido. */
  timeoutMs: z.number().int().min(50).default(1000),
});
export type ModbusPlcConfig = z.infer<typeof ConfigSchema>;

/** Los buzones sobre registros Modbus. */
class ModbusTags implements PlcTags {
  constructor(private c: ModbusTcpClient, private cfg: ModbusPlcConfig) {}

  private laneNumber(lane: string): number {
    if (lane in this.cfg.lanes) return this.cfg.lanes[lane]!;
    const n = Number(lane);
    if (!Number.isInteger(n) || n < 0 || n > 65535) throw new Error(`el carril "${lane}" no está en el mapa de carriles y no es un número`);
    return n;
  }

  private laneName(n: number): string {
    const found = Object.entries(this.cfg.lanes).find(([, v]) => v === n);
    return found ? found[0] : String(n);
  }

  async writeRequest(container: string, lane: string, seq: number) {
    const b = this.cfg.requestBase;
    const data = [...textToRegisters(container, this.cfg.containerRegs, this.cfg.byteSwap), this.laneNumber(lane)];
    await this.c.writeMultiple(b, data);                       // primero los datos...
    await this.c.writeSingle(b + this.cfg.containerRegs + 1, seq); // ...y al final la secuencia
  }

  async readStatus(): Promise<PlcStatus> {
    const n = this.cfg.containerRegs;
    const [reqAck] = await this.c.readHolding(this.cfg.requestBase + n + 2, 1);
    const conf = await this.c.readHolding(this.cfg.confirmBase, n + 5);
    const reasonCode = conf[n + 2]!;
    const status: PlcStatus = {
      requestAckSeq: reqAck!,
      confirm: {
        container: registersToText(conf.slice(0, n), this.cfg.byteSwap),
        lane: this.laneName(conf[n]!),
        ok: conf[n + 1] === 1,
        reason: reasonCode ? (this.cfg.reasonCodes[String(reasonCode)] ?? t('código {code} del PLC', { code: reasonCode })) : '',
        seq: conf[n + 3]!,
        ackSeq: conf[n + 4]!,
      },
      scan: null,
    };
    if (this.cfg.scanBase !== null) {
      const s = await this.c.readHolding(this.cfg.scanBase, 3 + this.cfg.scanRegs);
      status.scan = { seq: s[0]!, ackSeq: s[1]!, data: registersToText(s.slice(3), this.cfg.byteSwap, s[2]) };
    }
    return status;
  }

  async ackConfirm(seq: number) { await this.c.writeSingle(this.cfg.confirmBase + this.cfg.containerRegs + 4, seq); }
  async ackScan(seq: number) { if (this.cfg.scanBase !== null) await this.c.writeSingle(this.cfg.scanBase + 1, seq); }
  async close() { this.c.close(); }
}

export class ModbusPlcAdapter implements DeviceAdapter {
  readonly name = 'modbus-plc';
  readonly kinds: readonly DeviceKind[] = ['conveyor', 'sorter'];
  private hs?: PlcHandshake;

  async start(config: Record<string, unknown>, emit: (e: DeviceEvent) => void): Promise<void> {
    const cfg = ConfigSchema.parse(config);
    const client = new ModbusTcpClient(cfg.host, cfg.port, cfg.unitId, cfg.timeoutMs);
    this.hs = new PlcHandshake(new ModbusTags(client, cfg), emit, {
      deviceCode: cfg.deviceCode, pollMs: cfg.pollMs, acceptTimeoutMs: cfg.acceptTimeoutMs,
    });
    await this.hs.start();
  }

  async send(cmd: DeviceCommand): Promise<{ ok: boolean; reason?: string }> {
    if (!this.hs) return { ok: false, reason: t('el adaptador no ha arrancado') };
    if (cmd.type === 'divert') return this.hs.divert(cmd.containerCode, cmd.lane);
    if (cmd.type === 'test') return { ok: true };
    return { ok: false, reason: t('el adaptador modbus-plc no maneja órdenes "{type}"', { type: cmd.type }) };
  }

  async stop(): Promise<void> {
    await this.hs?.stop();
    this.hs = undefined;
  }
}

/** Para el índice de adaptadores del gateway. */
export function createModbusPlcAdapter(): DeviceAdapter {
  return new ModbusPlcAdapter();
}
