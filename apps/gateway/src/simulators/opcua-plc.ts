// Simulador de un PLC de sorter (banda con desviadores) para probar sin hardware.
//
// SorterSimCore es la "lógica del PLC": acepta peticiones de desvío, "mueve" la
// caja por la banda (un tiempo fijo) y publica la confirmación en su buzón.
// También simula el escáner del túnel. La usan dos frentes:
//   - este archivo: variables OPC UA (en memoria para pruebas, o un servidor
//     OPC UA real si node-opcua está instalado);
//   - simulators/modbus-plc.ts: registros Modbus TCP.
//
// Uso con un servidor OPC UA real (requiere `pnpm --filter @almacen/gateway add node-opcua`):
//   PORT=4840 pnpm exec tsx src/simulators/opcua-plc.ts
import { pathToFileURL } from 'node:url';
import { defaultNodes, type OpcUaSessionLike, type OpcUaType } from '../adapters/opcua-plc.js';

/** Motivos de rechazo con su código numérico (para PLCs que solo manejan números). */
export const SIM_REASONS: Record<number, string> = {
  1: 'carril inexistente',
  2: 'carril lleno',
  3: 'sin lectura',
};

export interface SorterSimOptions {
  /** Carriles que existen, por ejemplo ['1','2','3']. */
  lanes: string[];
  /** Tiempo para aceptar la petición (ms). */
  acceptMs?: number;
  /** Tiempo que tarda la caja en llegar al desviador (ms). */
  travelMs?: number;
}

export class SorterSimCore {
  request = { container: '', lane: '', seq: 0, ackSeq: 0 };
  confirm = { container: '', lane: '', ok: false, reason: '', reasonCode: 0, seq: 0, ackSeq: 0 };
  scan = { data: '', seq: 0, ackSeq: 0 };
  /** Carriles llenos: las cajas que van ahí se rechazan. */
  readonly fullLanes = new Set<string>();
  /** Si está congelado, el PLC no acepta nada (para probar tiempos de espera). */
  frozen = false;
  /** Cajas que el PLC ya desvió, en orden (para las pruebas). */
  readonly diverted: { container: string; lane: string; ok: boolean }[] = [];

  private lastSeenSeq = 0;
  private pendingConfirms: (typeof this.confirm)[] = [];
  private pendingScans: string[] = [];
  private timers: NodeJS.Timeout[] = [];
  private loop: NodeJS.Timeout;

  constructor(private o: SorterSimOptions) {
    // El "ciclo de scan" del PLC: cada 5 ms revisa sus buzones.
    this.loop = setInterval(() => this.cycle(), 5);
  }

  /** Simula que una caja pasa por el túnel de lectura. */
  scanBox(data: string) {
    this.pendingScans.push(data);
  }

  stop() {
    clearInterval(this.loop);
    this.timers.forEach(clearTimeout);
  }

  private cycle() {
    // ¿Llegó una petición nueva?
    if (!this.frozen && this.request.seq !== 0 && this.request.seq !== this.lastSeenSeq) {
      this.lastSeenSeq = this.request.seq;
      const { container, lane, seq } = { ...this.request };
      this.timers.push(setTimeout(() => {
        this.request.ackSeq = seq; // aceptada
        this.timers.push(setTimeout(() => this.finish(container, lane), this.o.travelMs ?? 50));
      }, this.o.acceptMs ?? 10));
    }
    // ¿Buzón de confirmación libre y algo pendiente?
    if (this.confirm.seq === this.confirm.ackSeq && this.pendingConfirms.length > 0) {
      const c = this.pendingConfirms.shift()!;
      Object.assign(this.confirm, c, { seq: nextSimSeq(this.confirm.seq), ackSeq: this.confirm.ackSeq });
    }
    // ¿Buzón del escáner libre y una lectura pendiente?
    if (this.scan.seq === this.scan.ackSeq && this.pendingScans.length > 0) {
      this.scan.data = this.pendingScans.shift()!;
      this.scan.seq = nextSimSeq(this.scan.seq);
    }
  }

  private finish(container: string, lane: string) {
    let reasonCode = 0;
    if (!this.o.lanes.includes(lane)) reasonCode = 1;
    else if (this.fullLanes.has(lane)) reasonCode = 2;
    const ok = reasonCode === 0;
    this.diverted.push({ container, lane, ok });
    this.pendingConfirms.push({ container, lane, ok, reason: SIM_REASONS[reasonCode] ?? '', reasonCode, seq: 0, ackSeq: 0 });
  }
}

function nextSimSeq(seq: number) {
  return seq >= 32_000 ? 1 : seq + 1;
}

// ---------------------------------------------------------------------------
// Frente OPC UA en memoria (para pruebas)
// ---------------------------------------------------------------------------

/** Une el nombre de cada variable con el campo de la lógica del PLC. */
function bindings(core: SorterSimCore, prefix: string) {
  const n = defaultNodes(prefix);
  const map: Record<string, { get: () => unknown; set?: (v: any) => void }> = {
    [n.requestContainer]: { get: () => core.request.container, set: (v) => { core.request.container = String(v); } },
    [n.requestLane]: { get: () => core.request.lane, set: (v) => { core.request.lane = String(v); } },
    [n.requestSeq]: { get: () => core.request.seq, set: (v) => { core.request.seq = Number(v); } },
    [n.requestAckSeq]: { get: () => core.request.ackSeq },
    [n.confirmContainer]: { get: () => core.confirm.container },
    [n.confirmLane]: { get: () => core.confirm.lane },
    [n.confirmOk]: { get: () => core.confirm.ok },
    [n.confirmReason]: { get: () => core.confirm.reason },
    [n.confirmSeq]: { get: () => core.confirm.seq },
    [n.confirmAckSeq]: { get: () => core.confirm.ackSeq, set: (v) => { core.confirm.ackSeq = Number(v); } },
    [n.scanData]: { get: () => core.scan.data },
    [n.scanSeq]: { get: () => core.scan.seq },
    [n.scanAckSeq]: { get: () => core.scan.ackSeq, set: (v) => { core.scan.ackSeq = Number(v); } },
  };
  return map;
}

/** Sesión OPC UA falsa que lee y escribe directo en la lógica del PLC simulado. */
export function memoryOpcUaSession(core: SorterSimCore, prefix = 'ns=2;s=WMS'): OpcUaSessionLike & { broken: boolean } {
  const map = bindings(core, prefix);
  const session = {
    /** Si se pone en true, todas las llamadas fallan (cable desconectado). */
    broken: false,
    async read(nodeIds: string[]) {
      if (session.broken) throw new Error('BadConnectionClosed');
      return nodeIds.map((id) => {
        const b = map[id];
        if (!b) throw new Error(`BadNodeIdUnknown ${id}`);
        return b.get();
      });
    },
    async write(nodeId: string, value: unknown, _type: OpcUaType) {
      if (session.broken) throw new Error('BadConnectionClosed');
      const b = map[nodeId];
      if (!b?.set) throw new Error(`BadNotWritable ${nodeId}`);
      b.set(value);
    },
    async close() {},
  };
  return session;
}

// ---------------------------------------------------------------------------
// Servidor OPC UA real (opcional, con node-opcua)
// ---------------------------------------------------------------------------

/**
 * Levanta un servidor OPC UA con las mismas variables, para probar el gateway
 * por la red como si fuera un PLC. Seguridad "None" y acceso anónimo: SOLO
 * para pruebas en la computadora del técnico, nunca en la red de planta.
 */
export async function startOpcUaServer(core: SorterSimCore, port: number, prefix = 'ns=1;s=WMS') {
  const pkg = 'node-opcua'; // opcional: se carga solo aquí
  const ua: any = await import(pkg);
  const server = new ua.OPCUAServer({ port, resourcePath: '/', buildInfo: { productName: 'almacen-abierto PLC simulado' } });
  await server.initialize();
  const addressSpace = server.engine.addressSpace;
  const ns = addressSpace.getOwnNamespace();
  const folder = ns.addObject({ organizedBy: addressSpace.rootFolder.objects, browseName: 'WMS' });
  const types: Record<string, string> = { Container: 'String', Lane: 'String', Reason: 'String', Data: 'String', Ok: 'Boolean' };
  for (const [nodeId, b] of Object.entries(bindings(core, prefix))) {
    const leaf = nodeId.split('.').pop()!;
    const dataType = types[leaf] ?? 'Int32';
    ns.addVariable({
      componentOf: folder,
      nodeId,
      browseName: nodeId.replace(`${prefix}.`, ''),
      dataType,
      minimumSamplingInterval: 50,
      value: {
        get: () => new ua.Variant({ dataType: ua.DataType[dataType], value: b.get() }),
        set: b.set ? (v: any) => { b.set!(v.value); return ua.StatusCodes.Good; } : undefined,
      },
    });
  }
  await server.start();
  return server;
}

async function main() {
  const core = new SorterSimCore({ lanes: ['1', '2', '3', '4'], acceptMs: 20, travelMs: 1500 });
  const port = Number(process.env.PORT ?? 4840);
  await startOpcUaServer(core, port);
  console.log(`PLC simulado (OPC UA) en opc.tcp://localhost:${port} con variables ns=1;s=WMS.*`);
  console.log('Escribe un código y Enter para simular una lectura del túnel.');
  process.stdin.on('data', (d) => { const code = d.toString().trim(); if (code) core.scanBox(code); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
