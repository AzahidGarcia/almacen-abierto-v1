// Adaptador VDA 5050 (versión 2.x) para flotas de robots AMR/AGV.
//
// VDA 5050 es el estándar abierto alemán para que un sistema maestro (aquí, el
// gateway en nombre del WMS) mande trabajo a robots de cualquier marca por MQTT.
// Temas (sección 6.3 del estándar): uagv/v2/<fabricante>/<serie>/<tema>
//   - order          (nosotros publicamos): la ruta en nodos y aristas, con acciones.
//   - instantActions (nosotros publicamos): acciones inmediatas, p. ej. cancelOrder.
//   - state          (el robot publica): dónde va, qué hace, errores, batería.
//   - connection     (robot o broker publican, retenido): ONLINE, OFFLINE, CONNECTIONBROKEN.
//   - visualization  (el robot publica, opcional): solo posición; aquí no se usa.
//
// Traducción con el contrato:
//   robot_order (pick/drop/move/charge) -> "order" con un nodo por cada ubicación
//                                          y la acción en el último nodo.
//   robot_order (cancel)                -> "instantActions" con cancelOrder.
//   mensajes "state" y "connection"     -> evento robot_state (solo cuando cambia algo).
//
// El robot se escoge solo: el primero de la lista que esté en línea y libre.
// Si se configura un solo robot, siempre es ese.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DeviceAdapter, DeviceCommand, DeviceEvent, DeviceKind } from '@almacen/device-contract';
import { t } from '../textos.js';

// ---------------------------------------------------------------------------
// Conexión MQTT mínima. La real usa el paquete "mqtt"; las pruebas y el
// simulador usan un broker en memoria (simulators/vda5050.ts).
// ---------------------------------------------------------------------------

export interface MqttLike {
  publish(topic: string, payload: string, opts: { qos: 0 | 1; retain?: boolean }): Promise<void>;
  subscribe(topic: string): Promise<void>;
  /** Recibe cada mensaje de los temas suscritos. */
  onMessage(handler: (topic: string, payload: string) => void): void;
  /** Avisa si se pierde o se recupera la conexión con el broker. */
  onConnectionChange(handler: (connected: boolean) => void): void;
  end(): Promise<void>;
}

/** Abre una conexión real con el paquete "mqtt" (MQTT.js). */
export async function connectRealMqtt(url: string, opts: { username?: string; password?: string; clientId: string }): Promise<MqttLike> {
  const mqtt = await import('mqtt');
  const client = mqtt.connect(url, {
    clientId: opts.clientId,
    username: opts.username,
    password: opts.password,
    reconnectPeriod: 2000, // reintenta cada 2 s si se cae la red
    connectTimeout: 10_000,
  });
  // Esperamos la primera conexión para que un error de configuración se vea al arrancar.
  await new Promise<void>((resolve, reject) => {
    client.once('connect', () => resolve());
    client.once('error', (err) => reject(err));
  });
  return {
    async publish(topic, payload, o) { await client.publishAsync(topic, payload, { qos: o.qos, retain: o.retain ?? false }); },
    async subscribe(topic) { await client.subscribeAsync(topic, { qos: 1 }); },
    onMessage(handler) { client.on('message', (topic, buf) => handler(topic, buf.toString('utf8'))); },
    onConnectionChange(handler) {
      client.on('connect', () => handler(true));
      client.on('offline', () => handler(false));
    },
    async end() { await client.endAsync(); },
  };
}

// ---------------------------------------------------------------------------
// Mensajes VDA 5050 (solo los campos que usamos; nombres exactos del estándar 2.x).
// ---------------------------------------------------------------------------

export interface Vda5050Action {
  actionId: string;
  actionType: string; // pick, drop, startCharging, cancelOrder, ...
  blockingType: 'NONE' | 'SOFT' | 'HARD';
  actionParameters?: { key: string; value: string | number | boolean }[];
}

export interface Vda5050Order {
  headerId: number;
  timestamp: string;
  version: string;
  manufacturer: string;
  serialNumber: string;
  orderId: string;
  orderUpdateId: number;
  nodes: {
    nodeId: string;
    sequenceId: number;
    released: boolean;
    nodePosition?: { x: number; y: number; theta?: number; mapId: string };
    actions: Vda5050Action[];
  }[];
  edges: {
    edgeId: string;
    sequenceId: number;
    released: boolean;
    startNodeId: string;
    endNodeId: string;
    actions: Vda5050Action[];
  }[];
}

/** Lo que leemos del mensaje "state" del robot. */
export interface Vda5050State {
  orderId: string;
  lastNodeId: string;
  driving: boolean;
  nodeStates: { nodeId: string; sequenceId: number }[];
  edgeStates?: { edgeId: string; sequenceId: number }[];
  actionStates: { actionId: string; actionType?: string; actionStatus: string; resultDescription?: string }[];
  batteryState?: { batteryCharge: number; charging: boolean };
  errors: { errorType: string; errorLevel: 'WARNING' | 'FATAL'; errorDescription?: string }[];
}

// ---------------------------------------------------------------------------
// Configuración del equipo (la llena el asistente o el técnico).
// ---------------------------------------------------------------------------

const ConfigSchema = z.object({
  /** Código del equipo en el WMS (la flota completa es un solo equipo). */
  deviceCode: z.string().min(1).max(64),
  /** Dirección del broker MQTT, por ejemplo mqtts://broker.planta:8883. */
  brokerUrl: z.string().min(1),
  username: z.string().optional(),
  /** Nombre de la variable de entorno que guarda la contraseña (nunca la contraseña). */
  passwordEnv: z.string().optional(),
  interfaceName: z.string().default('uagv'),
  majorVersion: z.string().default('v2'),
  /** Versión completa que va en cada mensaje. */
  version: z.string().default('2.1.0'),
  robots: z.array(z.object({
    /** Nombre corto que verá la gente en el WMS. */
    robotId: z.string().min(1).max(64),
    manufacturer: z.string().min(1),
    serialNumber: z.string().min(1),
  })).min(1),
  /** Coordenadas opcionales de cada nodo, si los robots no conocen el mapa por nombre. */
  nodePositions: z.record(z.string(), z.object({ x: z.number(), y: z.number(), theta: z.number().optional(), mapId: z.string() })).optional(),
  /** Parámetros que piden pick y drop en el estándar. */
  stationType: z.string().default('rack'),
  loadType: z.string().default('tote'),
  /** Si un robot no manda "state" en este tiempo, lo damos por perdido (el estándar pide al menos cada 30 s). */
  stateTimeoutMs: z.number().int().positive().default(65_000),
});
export type Vda5050Config = z.infer<typeof ConfigSchema>;

/** Lo que recordamos de cada robot. */
interface RobotInfo {
  robotId: string;
  manufacturer: string;
  serialNumber: string;
  online: boolean;
  lastStateAt: number;
  /** Orden activa que mandamos nosotros (vacía si está libre). */
  activeOrderId: string;
  /** Acción del último nodo, para saber cuándo terminó la orden. */
  finalActionId: string;
  /** Último robot_state que emitimos, para no repetir. */
  lastEmitted: string;
}

export interface Vda5050Deps {
  /** Para pruebas: otra forma de conectarse al broker. */
  connect?: (cfg: Vda5050Config) => Promise<MqttLike>;
  /** Cada cuánto revisar si un robot dejó de reportar. */
  watchdogMs?: number;
}

export class Vda5050Adapter implements DeviceAdapter {
  readonly name = 'vda5050';
  readonly kinds: readonly DeviceKind[] = ['robot_fleet'];

  private cfg!: Vda5050Config;
  private mqtt?: MqttLike;
  private emit: (e: DeviceEvent) => void = () => {};
  private robots: RobotInfo[] = [];
  private headerIds = new Map<string, number>(); // contador por tema, como pide el estándar
  private watchdog?: NodeJS.Timeout;

  constructor(private deps: Vda5050Deps = {}) {}

  async start(config: Record<string, unknown>, emit: (e: DeviceEvent) => void): Promise<void> {
    this.cfg = ConfigSchema.parse(config);
    this.emit = emit;
    this.robots = this.cfg.robots.map((r) => ({
      ...r, online: false, lastStateAt: 0, activeOrderId: '', finalActionId: '', lastEmitted: '',
    }));

    const connect = this.deps.connect ?? ((c: Vda5050Config) => connectRealMqtt(c.brokerUrl, {
      clientId: `almacen-${c.deviceCode}-${randomUUID().slice(0, 8)}`,
      username: c.username,
      password: c.passwordEnv ? process.env[c.passwordEnv] : undefined,
    }));
    this.mqtt = await connect(this.cfg);
    this.mqtt.onMessage((topic, payload) => this.onMessage(topic, payload));
    this.mqtt.onConnectionChange((connected) => {
      // Si el gateway pierde el broker, no sabemos nada de los robots: lo avisamos.
      if (!connected) for (const r of this.robots) this.report(r, 'error', { error: 'el gateway perdió la conexión con el broker MQTT' });
    });

    // Nos suscribimos a state y connection de cada robot configurado.
    for (const r of this.robots) {
      await this.mqtt.subscribe(this.topic(r, 'state'));
      await this.mqtt.subscribe(this.topic(r, 'connection'));
    }

    // Vigilante: robot que no reporta a tiempo = robot perdido.
    this.watchdog = setInterval(() => this.checkSilentRobots(), this.deps.watchdogMs ?? 5_000);
    this.watchdog.unref();
  }

  async send(cmd: DeviceCommand): Promise<{ ok: boolean; reason?: string }> {
    if (cmd.type === 'test') return { ok: !!this.mqtt, reason: this.mqtt ? undefined : t('sin conexión al broker') };
    if (cmd.type !== 'robot_order') return { ok: false, reason: t('el adaptador vda5050 no maneja órdenes "{type}"', { type: cmd.type }) };
    if (!this.mqtt) return { ok: false, reason: t('el adaptador no ha arrancado') };

    if (cmd.action === 'cancel') return this.cancel(cmd.orderId);

    // Escogemos el primer robot en línea y libre.
    const robot = this.robots.find((r) => r.online && !r.activeOrderId);
    if (!robot) return { ok: false, reason: t('no hay robots en línea y libres') };

    const order = this.buildOrder(robot, cmd);
    robot.activeOrderId = cmd.orderId;
    robot.finalActionId = order.nodes[order.nodes.length - 1]!.actions[0]?.actionId ?? '';
    await this.mqtt.publish(this.topic(robot, 'order'), JSON.stringify(order), { qos: 0 });
    return { ok: true };
  }

  /** Cancela una orden en curso con la acción instantánea cancelOrder. */
  async cancel(orderId: string): Promise<{ ok: boolean; reason?: string }> {
    const robot = this.robots.find((r) => r.activeOrderId === orderId);
    if (!robot) return { ok: false, reason: t('ningún robot está haciendo la orden {orderId}', { orderId }) };
    const msg = {
      ...this.header(robot, 'instantActions'),
      actions: [{ actionId: `cancel-${randomUUID()}`, actionType: 'cancelOrder', blockingType: 'HARD' }],
    };
    await this.mqtt!.publish(this.topic(robot, 'instantActions'), JSON.stringify(msg), { qos: 0 });
    return { ok: true };
  }

  async stop(): Promise<void> {
    if (this.watchdog) clearInterval(this.watchdog);
    await this.mqtt?.end();
    this.mqtt = undefined;
  }

  // -------------------------------------------------------------------------
  // Construcción de mensajes
  // -------------------------------------------------------------------------

  /** uagv/v2/<fabricante>/<serie>/<tema> */
  private topic(r: { manufacturer: string; serialNumber: string }, name: string): string {
    return `${this.cfg.interfaceName}/${this.cfg.majorVersion}/${r.manufacturer}/${r.serialNumber}/${name}`;
  }

  /** Encabezado común: headerId sube de uno en uno por tema. */
  private header(r: RobotInfo, topicName: string) {
    const key = this.topic(r, topicName);
    const headerId = (this.headerIds.get(key) ?? 0) + 1;
    this.headerIds.set(key, headerId);
    return {
      headerId,
      timestamp: new Date().toISOString(),
      version: this.cfg.version,
      manufacturer: r.manufacturer,
      serialNumber: r.serialNumber,
    };
  }

  /** Traduce robot_order a una orden VDA 5050: nodos con sequenceId par, aristas con impar. */
  buildOrder(r: RobotInfo, cmd: Extract<DeviceCommand, { type: 'robot_order' }>): Vda5050Order {
    const lastIndex = cmd.nodes.length - 1;
    const nodes: Vda5050Order['nodes'] = cmd.nodes.map((nodeId, i) => ({
      nodeId,
      sequenceId: i * 2,
      released: true, // todo liberado: el robot puede hacer la ruta completa
      nodePosition: this.cfg.nodePositions?.[nodeId],
      actions: i === lastIndex ? this.finalActions(cmd) : [],
    }));
    const edges: Vda5050Order['edges'] = [];
    for (let i = 0; i < lastIndex; i++) {
      const start = cmd.nodes[i]!;
      const end = cmd.nodes[i + 1]!;
      edges.push({ edgeId: `${start}->${end}`, sequenceId: i * 2 + 1, released: true, startNodeId: start, endNodeId: end, actions: [] });
    }
    return { ...this.header(r, 'order'), orderId: cmd.orderId, orderUpdateId: 0, nodes, edges };
  }

  /** La acción del último nodo según lo que pidió el WMS. */
  private finalActions(cmd: Extract<DeviceCommand, { type: 'robot_order' }>): Vda5050Action[] {
    const actionId = `${cmd.orderId}-${cmd.action}`;
    switch (cmd.action) {
      case 'pick':
      case 'drop':
        return [{
          actionId, actionType: cmd.action, blockingType: 'HARD',
          actionParameters: [
            { key: 'stationType', value: this.cfg.stationType },
            { key: 'loadType', value: this.cfg.loadType },
          ],
        }];
      case 'charge':
        return [{ actionId, actionType: 'startCharging', blockingType: 'HARD' }];
      default:
        return []; // "move": solo llegar
    }
  }

  // -------------------------------------------------------------------------
  // Mensajes del robot
  // -------------------------------------------------------------------------

  private onMessage(topic: string, payload: string): void {
    const robot = this.robots.find((r) => topic === this.topic(r, 'state') || topic === this.topic(r, 'connection'));
    if (!robot) return;
    let msg: any;
    try { msg = JSON.parse(payload); } catch { return; } // mensaje roto: se ignora

    if (topic.endsWith('/connection')) {
      robot.online = msg.connectionState === 'ONLINE';
      if (robot.online) robot.lastStateAt = Date.now();
      else this.report(robot, 'error', { error: msg.connectionState === 'CONNECTIONBROKEN' ? t('el robot perdió la conexión') : t('el robot se desconectó') });
      return;
    }
    robot.online = true;
    robot.lastStateAt = Date.now();
    this.onState(robot, msg as Vda5050State);
  }

  /** Decide el estado del contrato a partir del "state" de VDA 5050. */
  private onState(robot: RobotInfo, s: Vda5050State): void {
    const atNode = s.lastNodeId || undefined;

    // 1. Un error FATAL detiene al robot.
    const fatal = s.errors?.find((e) => e.errorLevel === 'FATAL');
    if (fatal) {
      this.report(robot, 'error', { atNode, error: fatal.errorDescription ?? fatal.errorType });
      return;
    }

    // 2. ¿Cancelaron la orden? cancelOrder en FINISHED deja al robot libre.
    const cancel = s.actionStates?.find((a) => a.actionType === 'cancelOrder' && a.actionStatus === 'FINISHED');
    if (cancel && robot.activeOrderId && s.orderId === robot.activeOrderId) {
      this.report(robot, 'idle', { atNode, error: t('orden cancelada') });
      robot.activeOrderId = '';
      return;
    }

    // 3. ¿Terminó nuestra orden? Sin nodos pendientes y la acción final ya acabó.
    if (robot.activeOrderId && s.orderId === robot.activeOrderId && !s.driving && (s.nodeStates?.length ?? 0) === 0) {
      const final = s.actionStates?.find((a) => a.actionId === robot.finalActionId);
      const done = !robot.finalActionId || final?.actionStatus === 'FINISHED' || final?.actionStatus === 'FAILED';
      if (done) {
        if (final?.actionStatus === 'FAILED') this.report(robot, 'error', { atNode, error: final.resultDescription ?? t('falló la acción {action}', { action: final.actionType ?? '' }).trim() });
        else this.report(robot, 'arrived', { atNode });
        robot.activeOrderId = '';
        return;
      }
    }

    // 4. El robot aún reporta la orden anterior: todavía no toma la nuestra, esperamos.
    if (robot.activeOrderId && s.orderId !== robot.activeOrderId) return;

    // 5. Lo demás: cargando, trabajando en la orden (manejando o haciendo la
    //    acción del último nodo; el contrato lo llama "moving") o libre.
    if (s.batteryState?.charging) this.report(robot, 'charging', { atNode });
    else if (s.driving || robot.activeOrderId) this.report(robot, 'moving', { atNode });
    else this.report(robot, 'idle', { atNode });
  }

  /** Robots que dejaron de mandar "state" se reportan con error. */
  private checkSilentRobots(): void {
    const now = Date.now();
    for (const r of this.robots) {
      if (r.online && now - r.lastStateAt > this.cfg.stateTimeoutMs) {
        r.online = false;
        this.report(r, 'error', { error: t('el robot dejó de reportar su estado') });
      }
    }
  }

  /** Emite robot_state solo si cambió algo (estado, orden, nodo o error). */
  private report(r: RobotInfo, state: 'idle' | 'moving' | 'arrived' | 'error' | 'charging', extra: { atNode?: string; error?: string }): void {
    const orderId = r.activeOrderId || undefined;
    const key = `${state}|${orderId ?? ''}|${extra.atNode ?? ''}|${extra.error ?? ''}`;
    if (key === r.lastEmitted) return;
    r.lastEmitted = key;
    this.emit({
      id: randomUUID(),
      type: 'robot_state',
      deviceCode: this.cfg.deviceCode,
      at: new Date().toISOString(),
      robotId: r.robotId,
      state,
      orderId,
      at_node: extra.atNode,
      error: extra.error?.slice(0, 200),
    });
  }
}

/** Para el índice de adaptadores del gateway. */
export function createVda5050Adapter(deps?: Vda5050Deps): DeviceAdapter {
  return new Vda5050Adapter(deps);
}
