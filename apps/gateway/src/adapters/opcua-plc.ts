// Adaptador OPC UA para bandas y sorters controlados por un PLC.
//
// OPC UA (IEC 62541) es el estándar abierto más común para hablar con PLCs
// modernos. El WMS no controla motores ni sensores: solo le dice al PLC a qué
// carril mandar cada caja y el PLC le confirma lo que pasó.
//
// El intercambio usa "buzones" con número de secuencia, un patrón que cualquier
// programador de PLC conoce (no depende de la marca):
//
//   Petición (WMS -> PLC)                 Confirmación (PLC -> WMS)
//   1. WMS escribe Contenedor y Carril    1. PLC escribe Contenedor, Carril, Ok y Motivo
//   2. WMS escribe Seq = n                2. PLC escribe Seq = m
//   3. PLC copia n en AckSeq (aceptada)   3. WMS lee, avisa al WMS y escribe AckSeq = m
//
//   Escáner del túnel (PLC -> WMS), igual que la confirmación: Datos, Seq, AckSeq.
//
// Mientras Seq y AckSeq sean distintos, el buzón tiene algo pendiente. Así no se
// pierde una confirmación aunque el gateway se reinicie.
//
// Este archivo también exporta PlcHandshake, la lógica de buzones que comparte
// el adaptador Modbus (modbus-plc.ts): lo único que cambia es cómo se leen y
// escriben las variables.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DeviceAdapter, DeviceCommand, DeviceEvent, DeviceKind } from '@almacen/device-contract';
import { t } from '../textos.js';

// ---------------------------------------------------------------------------
// Lógica de buzones (común a OPC UA y Modbus)
// ---------------------------------------------------------------------------

/** Foto de los buzones del PLC en una lectura. */
export interface PlcStatus {
  /** Última petición que el PLC aceptó. */
  requestAckSeq: number;
  confirm: { seq: number; ackSeq: number; container: string; lane: string; ok: boolean; reason: string };
  /** null si el PLC no expone escáner. */
  scan: { seq: number; ackSeq: number; data: string } | null;
}

/** Cómo leer y escribir los buzones; cada protocolo lo implementa a su manera. */
export interface PlcTags {
  writeRequest(container: string, lane: string, seq: number): Promise<void>;
  readStatus(): Promise<PlcStatus>;
  ackConfirm(seq: number): Promise<void>;
  ackScan(seq: number): Promise<void>;
  close(): Promise<void>;
}

/** Los números de secuencia dan la vuelta antes del límite de un entero de 16 bits. */
const SEQ_MAX = 32_000;
export function nextSeq(seq: number): number {
  return seq >= SEQ_MAX ? 1 : seq + 1;
}

export interface PlcHandshakeOptions {
  deviceCode: string;
  /** Cada cuánto leer los buzones (ms). */
  pollMs: number;
  /** Cuánto esperar a que el PLC acepte una petición (ms). */
  acceptTimeoutMs: number;
}

export class PlcHandshake {
  private seq = 0;
  private last?: PlcStatus;
  /** null = aún no sabemos (así el primer estado siempre se avisa). */
  private connected: boolean | null = null;
  private timer?: NodeJS.Timeout;
  private polling = false;
  /** Las peticiones van de una en una (el buzón de petición es uno solo). */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private tags: PlcTags, private emit: (e: DeviceEvent) => void, private o: PlcHandshakeOptions) {}

  async start(): Promise<void> {
    // Primera lectura: arrancamos la secuencia después de la última aceptada,
    // para no repetir números si el gateway se reinició.
    await this.poll();
    this.seq = this.last?.requestAckSeq ?? 0;
    this.timer = setInterval(() => void this.poll(), this.o.pollMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.queue.catch(() => {});
    await this.tags.close();
  }

  /** Pide desviar una caja; responde cuando el PLC la acepta (no cuando pasa). */
  divert(container: string, lane: string): Promise<{ ok: boolean; reason?: string }> {
    const run = async () => {
      if (!this.connected) return { ok: false, reason: t('sin conexión con el PLC') };
      const seq = nextSeq(this.seq);
      this.seq = seq;
      await this.tags.writeRequest(container, lane, seq);
      const end = Date.now() + this.o.acceptTimeoutMs;
      while (Date.now() < end) {
        await sleep(Math.max(5, Math.floor(this.o.pollMs / 2)));
        if (this.last?.requestAckSeq === seq) return { ok: true };
      }
      return { ok: false, reason: t('el PLC no aceptó la petición a tiempo') };
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p.catch((err) => ({ ok: false, reason: t('error al escribir en el PLC: {error}', { error: String(err?.message ?? err) }).slice(0, 200) }));
  }

  /** Una vuelta de lectura: guarda la foto y vacía los buzones pendientes. */
  private async poll(): Promise<void> {
    if (this.polling) return; // si una lectura tarda, no se enciman
    this.polling = true;
    try {
      const st = await this.tags.readStatus();
      this.last = st;
      this.setConnected(true);

      if (st.confirm.seq !== 0 && st.confirm.seq !== st.confirm.ackSeq) {
        this.emit({
          id: randomUUID(), type: 'divert_confirm', deviceCode: this.o.deviceCode, at: new Date().toISOString(),
          containerCode: st.confirm.container.slice(0, 64), lane: st.confirm.lane.slice(0, 32), ok: st.confirm.ok,
          reason: st.confirm.ok ? undefined : (st.confirm.reason || t('el PLC no dio motivo')).slice(0, 200),
        });
        await this.tags.ackConfirm(st.confirm.seq);
      }
      if (st.scan && st.scan.seq !== 0 && st.scan.seq !== st.scan.ackSeq && st.scan.data) {
        this.emit({ id: randomUUID(), type: 'scan', deviceCode: this.o.deviceCode, at: new Date().toISOString(), data: st.scan.data.slice(0, 512) });
        await this.tags.ackScan(st.scan.seq);
      }
    } catch (err: any) {
      this.setConnected(false, String(err?.message ?? err));
    } finally {
      this.polling = false;
    }
  }

  /** Avisa al WMS (con un heartbeat) solo cuando cambia la conexión. */
  private setConnected(c: boolean, error?: string) {
    if (c === this.connected) return;
    this.connected = c;
    this.emit({
      id: randomUUID(), type: 'heartbeat', deviceCode: this.o.deviceCode, at: new Date().toISOString(),
      info: c ? { plc: 'conectado' } : { plc: 'sin conexión', error: error?.slice(0, 200) },
    });
  }
}

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ---------------------------------------------------------------------------
// Cliente OPC UA mínimo (lo que usamos de una sesión)
// ---------------------------------------------------------------------------

export type OpcUaType = 'Boolean' | 'Int16' | 'UInt16' | 'Int32' | 'UInt32' | 'String';

export interface OpcUaSessionLike {
  /** Lee el valor de varias variables en una sola petición. */
  read(nodeIds: string[]): Promise<unknown[]>;
  write(nodeId: string, value: unknown, type: OpcUaType): Promise<void>;
  close(): Promise<void>;
}

const ConfigSchema = z.object({
  deviceCode: z.string().min(1).max(64),
  /** Dirección del servidor OPC UA del PLC, por ejemplo opc.tcp://192.168.10.5:4840 */
  endpointUrl: z.string().startsWith('opc.tcp://'),
  /** Seguridad del canal. "None" solo para pruebas en una red aislada. */
  securityMode: z.enum(['None', 'Sign', 'SignAndEncrypt']).default('SignAndEncrypt'),
  securityPolicy: z.enum(['None', 'Basic256Sha256', 'Aes128_Sha256_RsaOaep', 'Aes256_Sha256_RsaPss']).default('Basic256Sha256'),
  username: z.string().optional(),
  /** Variable de entorno con la contraseña (nunca la contraseña en la configuración). */
  passwordEnv: z.string().optional(),
  /** Prefijo de las variables; cada una se puede cambiar en "nodes". */
  nodePrefix: z.string().default('ns=2;s=WMS'),
  nodes: z.object({
    requestContainer: z.string(), requestLane: z.string(), requestSeq: z.string(), requestAckSeq: z.string(),
    confirmContainer: z.string(), confirmLane: z.string(), confirmOk: z.string(), confirmReason: z.string(),
    confirmSeq: z.string(), confirmAckSeq: z.string(),
    scanData: z.string(), scanSeq: z.string(), scanAckSeq: z.string(),
  }).partial().default({}),
  /** false si el PLC no tiene escáner en el túnel. */
  scanner: z.boolean().default(true),
  /** Tipo de las secuencias y del carril en el PLC. */
  seqType: z.enum(['Int16', 'UInt16', 'Int32', 'UInt32']).default('Int32'),
  laneType: z.enum(['String', 'Int16', 'UInt16', 'Int32', 'UInt32']).default('String'),
  pollMs: z.number().int().min(10).default(100),
  acceptTimeoutMs: z.number().int().min(50).default(2000),
});
export type OpcUaPlcConfig = z.infer<typeof ConfigSchema>;
type NodeMap = Required<z.infer<typeof ConfigSchema>['nodes']>;

/** Nombres por defecto: <prefijo>.Request.Container, <prefijo>.Confirm.Seq, etc. */
export function defaultNodes(prefix: string): NodeMap {
  return {
    requestContainer: `${prefix}.Request.Container`, requestLane: `${prefix}.Request.Lane`,
    requestSeq: `${prefix}.Request.Seq`, requestAckSeq: `${prefix}.Request.AckSeq`,
    confirmContainer: `${prefix}.Confirm.Container`, confirmLane: `${prefix}.Confirm.Lane`,
    confirmOk: `${prefix}.Confirm.Ok`, confirmReason: `${prefix}.Confirm.Reason`,
    confirmSeq: `${prefix}.Confirm.Seq`, confirmAckSeq: `${prefix}.Confirm.AckSeq`,
    scanData: `${prefix}.Scan.Data`, scanSeq: `${prefix}.Scan.Seq`, scanAckSeq: `${prefix}.Scan.AckSeq`,
  };
}

/** Los buzones sobre variables OPC UA. */
class OpcUaTags implements PlcTags {
  constructor(private s: OpcUaSessionLike, private n: NodeMap, private cfg: OpcUaPlcConfig) {}

  private lane(v: string): string | number {
    if (this.cfg.laneType === 'String') return v;
    const num = Number(v);
    if (!Number.isInteger(num)) throw new Error(`el carril "${v}" debe ser un número para este PLC`);
    return num;
  }

  async writeRequest(container: string, lane: string, seq: number) {
    // Primero los datos y al final la secuencia: el PLC solo actúa cuando cambia Seq.
    await this.s.write(this.n.requestContainer, container, 'String');
    await this.s.write(this.n.requestLane, this.lane(lane), this.cfg.laneType);
    await this.s.write(this.n.requestSeq, seq, this.cfg.seqType);
  }

  async readStatus(): Promise<PlcStatus> {
    const ids = [
      this.n.requestAckSeq,
      this.n.confirmSeq, this.n.confirmAckSeq, this.n.confirmContainer, this.n.confirmLane, this.n.confirmOk, this.n.confirmReason,
    ];
    if (this.cfg.scanner) ids.push(this.n.scanSeq, this.n.scanAckSeq, this.n.scanData);
    const v = await this.s.read(ids);
    return {
      requestAckSeq: Number(v[0] ?? 0),
      confirm: {
        seq: Number(v[1] ?? 0), ackSeq: Number(v[2] ?? 0), container: String(v[3] ?? ''),
        lane: String(v[4] ?? ''), ok: Boolean(v[5]), reason: String(v[6] ?? ''),
      },
      scan: this.cfg.scanner ? { seq: Number(v[7] ?? 0), ackSeq: Number(v[8] ?? 0), data: String(v[9] ?? '') } : null,
    };
  }

  async ackConfirm(seq: number) { await this.s.write(this.n.confirmAckSeq, seq, this.cfg.seqType); }
  async ackScan(seq: number) { await this.s.write(this.n.scanAckSeq, seq, this.cfg.seqType); }
  async close() { await this.s.close(); }
}

/**
 * Sesión real con node-opcua-client. El paquete es grande, así que se carga solo
 * si se usa este adaptador: instálalo en el gateway con
 *   pnpm --filter @almacen/gateway add node-opcua-client
 */
export async function connectRealOpcUa(cfg: OpcUaPlcConfig): Promise<OpcUaSessionLike> {
  const pkg = 'node-opcua-client'; // nombre en variable: no es dependencia obligatoria
  let ua: any;
  try { ua = await import(pkg); } catch {
    throw new Error('Falta el paquete node-opcua-client. Instálalo con: pnpm --filter @almacen/gateway add node-opcua-client');
  }
  const client = ua.OPCUAClient.create({
    applicationName: 'almacen-abierto-gateway',
    endpointMustExist: false,
    securityMode: ua.MessageSecurityMode[cfg.securityMode],
    securityPolicy: ua.SecurityPolicy[cfg.securityPolicy],
    connectionStrategy: { initialDelay: 1000, maxDelay: 10_000, maxRetry: 3 },
  });
  await client.connect(cfg.endpointUrl);
  const password = cfg.passwordEnv ? process.env[cfg.passwordEnv] : undefined;
  const session = cfg.username
    ? await client.createSession({ type: ua.UserTokenType.UserName, userName: cfg.username, password })
    : await client.createSession();
  return {
    async read(nodeIds) {
      const values = await session.read(nodeIds.map((nodeId: string) => ({ nodeId, attributeId: ua.AttributeIds.Value })));
      return values.map((dv: any, i: number) => {
        if (!dv.statusCode.isGood()) throw new Error(`no se pudo leer ${nodeIds[i]}: ${dv.statusCode.name}`);
        return dv.value.value;
      });
    },
    async write(nodeId, value, type) {
      const status = await session.write({ nodeId, attributeId: ua.AttributeIds.Value, value: { value: { dataType: ua.DataType[type], value } } });
      if (!status.isGood()) throw new Error(`no se pudo escribir ${nodeId}: ${status.name}`);
    },
    async close() {
      await session.close();
      await client.disconnect();
    },
  };
}

export interface OpcUaPlcDeps {
  /** Para pruebas: otra forma de abrir la sesión. */
  connect?: (cfg: OpcUaPlcConfig) => Promise<OpcUaSessionLike>;
}

export class OpcUaPlcAdapter implements DeviceAdapter {
  readonly name = 'opcua-plc';
  readonly kinds: readonly DeviceKind[] = ['conveyor', 'sorter'];
  private hs?: PlcHandshake;

  constructor(private deps: OpcUaPlcDeps = {}) {}

  async start(config: Record<string, unknown>, emit: (e: DeviceEvent) => void): Promise<void> {
    const cfg = ConfigSchema.parse(config);
    const nodes = { ...defaultNodes(cfg.nodePrefix), ...cfg.nodes } as NodeMap;
    const session = await (this.deps.connect ?? connectRealOpcUa)(cfg);
    this.hs = new PlcHandshake(new OpcUaTags(session, nodes, cfg), emit, {
      deviceCode: cfg.deviceCode, pollMs: cfg.pollMs, acceptTimeoutMs: cfg.acceptTimeoutMs,
    });
    await this.hs.start();
  }

  async send(cmd: DeviceCommand): Promise<{ ok: boolean; reason?: string }> {
    if (!this.hs) return { ok: false, reason: t('el adaptador no ha arrancado') };
    if (cmd.type === 'divert') return this.hs.divert(cmd.containerCode, cmd.lane);
    if (cmd.type === 'test') return { ok: true };
    return { ok: false, reason: t('el adaptador opcua-plc no maneja órdenes "{type}"', { type: cmd.type }) };
  }

  async stop(): Promise<void> {
    await this.hs?.stop();
    this.hs = undefined;
  }
}

/** Para el índice de adaptadores del gateway. */
export function createOpcUaPlcAdapter(deps?: OpcUaPlcDeps): DeviceAdapter {
  return new OpcUaPlcAdapter(deps);
}
