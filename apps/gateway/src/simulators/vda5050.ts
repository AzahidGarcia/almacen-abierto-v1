// Simulador de robots VDA 5050 (sin hardware).
//
// Incluye:
//   - MemoryBroker: un broker MQTT en memoria para pruebas (no abre puertos).
//   - SimulatedRobot: un robot que recibe "order", recorre los nodos con un
//     tiempo fijo por tramo, hace la acción del último nodo y publica "state"
//     y "connection" como lo haría un robot real.
//
// Uso con un broker real (por ejemplo Mosquitto en la red de prueba):
//   MQTT_URL=mqtt://localhost:1883 ROBOTS=2 pnpm exec tsx src/simulators/vda5050.ts
import { pathToFileURL } from 'node:url';
import { connectRealMqtt, type MqttLike, type Vda5050Order } from '../adapters/vda5050.js';

// ---------------------------------------------------------------------------
// Broker en memoria
// ---------------------------------------------------------------------------

/** ¿El tema coincide con el filtro? Soporta los comodines MQTT "+" y "#". */
export function topicMatches(filter: string, topic: string): boolean {
  const f = filter.split('/');
  const t = topic.split('/');
  for (let i = 0; i < f.length; i++) {
    if (f[i] === '#') return true;
    if (i >= t.length) return false;
    if (f[i] !== '+' && f[i] !== t[i]) return false;
  }
  return f.length === t.length;
}

interface MemClient {
  filters: string[];
  onMessage: ((topic: string, payload: string) => void)[];
  onConn: ((c: boolean) => void)[];
}

export class MemoryBroker {
  private clients = new Set<MemClient>();
  private retained = new Map<string, string>();

  /** Crea un cliente conectado a este broker. */
  client(): MqttLike {
    const c: MemClient = { filters: [], onMessage: [], onConn: [] };
    this.clients.add(c);
    return {
      publish: async (topic, payload, opts) => {
        if (opts.retain) this.retained.set(topic, payload);
        // Entrega asíncrona, como un broker real.
        for (const other of this.clients) {
          if (other.filters.some((f) => topicMatches(f, topic))) {
            queueMicrotask(() => other.onMessage.forEach((h) => h(topic, payload)));
          }
        }
      },
      subscribe: async (filter) => {
        c.filters.push(filter);
        // Los mensajes retenidos llegan al suscribirse.
        for (const [topic, payload] of this.retained) {
          if (topicMatches(filter, topic)) queueMicrotask(() => c.onMessage.forEach((h) => h(topic, payload)));
        }
      },
      onMessage: (h) => { c.onMessage.push(h); },
      onConnectionChange: (h) => { c.onConn.push(h); },
      end: async () => { this.clients.delete(c); },
    };
  }
}

// ---------------------------------------------------------------------------
// Robot simulado
// ---------------------------------------------------------------------------

export interface SimulatedRobotOptions {
  manufacturer: string;
  serialNumber: string;
  interfaceName?: string;
  majorVersion?: string;
  /** Milisegundos por tramo entre dos nodos. */
  msPerEdge?: number;
  /** Milisegundos que tarda una acción (pick, drop). */
  msPerAction?: number;
  /** Nodo donde arranca. */
  startNode?: string;
  /** Batería inicial (0-100). */
  battery?: number;
}

type ActionState = { actionId: string; actionType: string; actionStatus: 'WAITING' | 'RUNNING' | 'FINISHED' | 'FAILED'; resultDescription?: string };

export class SimulatedRobot {
  private mqtt!: MqttLike;
  private headerId = 0;
  private orderId = '';
  private lastNodeId: string;
  private driving = false;
  private charging = false;
  private nodeStates: { nodeId: string; sequenceId: number; released: boolean }[] = [];
  private edgeStates: { edgeId: string; sequenceId: number; released: boolean }[] = [];
  private actionStates: ActionState[] = [];
  private errors: { errorType: string; errorLevel: 'WARNING' | 'FATAL'; errorDescription?: string }[] = [];
  private timers: NodeJS.Timeout[] = [];
  /** Si se activa, la siguiente acción falla (para probar errores). */
  failNextAction = '';
  /** Nodos por los que pasó, en orden (para las pruebas). */
  readonly visited: string[] = [];

  constructor(private o: SimulatedRobotOptions) {
    this.lastNodeId = o.startNode ?? 'CARGADOR';
  }

  private topic(name: string) {
    return `${this.o.interfaceName ?? 'uagv'}/${this.o.majorVersion ?? 'v2'}/${this.o.manufacturer}/${this.o.serialNumber}/${name}`;
  }

  async connect(mqtt: MqttLike): Promise<void> {
    this.mqtt = mqtt;
    mqtt.onMessage((topic, payload) => {
      try {
        const msg = JSON.parse(payload);
        if (topic === this.topic('order')) this.onOrder(msg);
        if (topic === this.topic('instantActions')) this.onInstant(msg);
      } catch { /* mensaje roto: se ignora */ }
    });
    await mqtt.subscribe(this.topic('order'));
    await mqtt.subscribe(this.topic('instantActions'));
    await this.publishConnection('ONLINE');
    await this.publishState();
  }

  /** Simula que el robot se queda sin red: el broker publica su "última voluntad". */
  async loseConnection(): Promise<void> {
    this.clearTimers();
    await this.publishConnection('CONNECTIONBROKEN');
  }

  /** Simula una falla grave (por ejemplo, obstáculo o paro de emergencia). */
  async fatalError(description: string): Promise<void> {
    this.clearTimers();
    this.driving = false;
    this.errors = [{ errorType: 'emergencyStop', errorLevel: 'FATAL', errorDescription: description }];
    await this.publishState();
  }

  async stop(): Promise<void> {
    this.clearTimers();
    await this.publishConnection('OFFLINE');
    await this.mqtt.end();
  }

  private clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  private header() {
    return {
      headerId: ++this.headerId,
      timestamp: new Date().toISOString(),
      version: '2.1.0',
      manufacturer: this.o.manufacturer,
      serialNumber: this.o.serialNumber,
    };
  }

  private async publishConnection(connectionState: 'ONLINE' | 'OFFLINE' | 'CONNECTIONBROKEN') {
    await this.mqtt.publish(this.topic('connection'), JSON.stringify({ ...this.header(), connectionState }), { qos: 1, retain: true });
  }

  async publishState(): Promise<void> {
    const state = {
      ...this.header(),
      orderId: this.orderId,
      orderUpdateId: 0,
      lastNodeId: this.lastNodeId,
      lastNodeSequenceId: 0,
      driving: this.driving,
      operatingMode: 'AUTOMATIC',
      nodeStates: this.nodeStates,
      edgeStates: this.edgeStates,
      actionStates: this.actionStates,
      batteryState: { batteryCharge: this.o.battery ?? 80, charging: this.charging },
      errors: this.errors,
      safetyState: { eStop: 'NONE', fieldViolation: false },
    };
    await this.mqtt.publish(this.topic('state'), JSON.stringify(state), { qos: 0 });
  }

  private later(ms: number, fn: () => void) {
    this.timers.push(setTimeout(fn, ms));
  }

  private onOrder(order: Vda5050Order) {
    this.clearTimers();
    this.orderId = order.orderId;
    this.errors = [];
    this.charging = false;
    this.nodeStates = order.nodes.map((n) => ({ nodeId: n.nodeId, sequenceId: n.sequenceId, released: n.released }));
    this.edgeStates = order.edges.map((e) => ({ edgeId: e.edgeId, sequenceId: e.sequenceId, released: e.released }));
    this.actionStates = order.nodes.flatMap((n) => n.actions.map((a) => ({ actionId: a.actionId, actionType: a.actionType, actionStatus: 'WAITING' as const })));
    void this.publishState();

    // Recorremos los nodos: el primero es donde ya está (o cerca); cada tramo tarda msPerEdge.
    const msEdge = this.o.msPerEdge ?? 1000;
    let t = 0;
    order.nodes.forEach((node, i) => {
      if (i > 0) {
        this.later(t, () => { this.driving = true; this.edgeStates.shift(); void this.publishState(); });
        t += msEdge;
      }
      this.later(t, () => {
        this.driving = false;
        this.lastNodeId = node.nodeId;
        this.visited.push(node.nodeId);
        this.nodeStates.shift();
        void this.publishState();
        // Acciones del nodo, una tras otra.
        for (const a of node.actions) this.runAction(a.actionId, a.actionType);
      });
    });
  }

  private runAction(actionId: string, actionType: string) {
    const st = this.actionStates.find((a) => a.actionId === actionId);
    if (!st) return;
    st.actionStatus = 'RUNNING';
    if (actionType === 'startCharging') this.charging = true;
    void this.publishState();
    this.later(this.o.msPerAction ?? 500, () => {
      if (this.failNextAction === actionType) {
        this.failNextAction = '';
        st.actionStatus = 'FAILED';
        st.resultDescription = `no se pudo hacer ${actionType}`;
      } else {
        st.actionStatus = 'FINISHED';
      }
      void this.publishState();
    });
  }

  private onInstant(msg: { actions?: { actionId: string; actionType: string }[] }) {
    for (const a of msg.actions ?? []) {
      if (a.actionType !== 'cancelOrder') continue;
      // Se detiene, borra la ruta pendiente y marca como fallidas las acciones que faltaban.
      this.clearTimers();
      this.driving = false;
      this.nodeStates = [];
      this.edgeStates = [];
      for (const s of this.actionStates) if (s.actionStatus === 'WAITING' || s.actionStatus === 'RUNNING') s.actionStatus = 'FAILED';
      this.actionStates.push({ actionId: a.actionId, actionType: 'cancelOrder', actionStatus: 'FINISHED' });
      void this.publishState();
    }
  }
}

// ---------------------------------------------------------------------------
// Uso desde la terminal con un broker real
// ---------------------------------------------------------------------------

async function main() {
  const url = process.env.MQTT_URL ?? 'mqtt://localhost:1883';
  const count = Number(process.env.ROBOTS ?? 1);
  for (let i = 1; i <= count; i++) {
    const serial = `SIM-${String(i).padStart(3, '0')}`;
    const robot = new SimulatedRobot({ manufacturer: 'almacen-sim', serialNumber: serial, msPerEdge: 2000, msPerAction: 1000 });
    const mqtt = await connectRealMqtt(url, { clientId: `robot-sim-${serial}`, username: process.env.MQTT_USER, password: process.env.MQTT_PASSWORD });
    await robot.connect(mqtt);
    // El estándar pide reportar al menos cada 30 s aunque no pase nada.
    setInterval(() => void robot.publishState(), 10_000);
    console.log(`Robot simulado ${serial} en línea (temas uagv/v2/almacen-sim/${serial}/...)`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
