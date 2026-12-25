// Equipos externos registrados en el WMS: nombres en español, estado y las
// llamadas al servidor. Todas las llamadas de equipos están aquí, en un solo
// lugar, para ajustarlas fácil si cambia el servidor.
//
// Tipos y protocolos vienen del contrato común (@almacen/device-contract).
// Solo se importan los TIPOS (no el código): así la app no carga zod y, si el
// contrato agrega un tipo nuevo, TypeScript avisa aquí que le falta su nombre.
import type { DeviceKind, DeviceProtocol } from '@almacen/device-contract';
import { command, query, sendRaw, type CommandResult } from './api';
import { m, t, tn } from './i18n';

export type { DeviceKind, DeviceProtocol };

/** Nombre y descripción de cada tipo, en palabras de piso. */
export const KIND_INFO: Record<DeviceKind, { label: string; hint: string; prefix: string }> = {
  scanner: { label: m('Escáner o pistola'), hint: m('Lee códigos de barras.'), prefix: 'ESC' },
  printer: { label: m('Impresora de etiquetas'), hint: m('Imprime etiquetas de cajas, tarimas y ubicaciones.'), prefix: 'IMP' },
  scale: { label: m('Báscula'), hint: m('Pesa cajas o producto.'), prefix: 'BASC' },
  rfid_reader: { label: m('Lector RFID'), hint: m('Lee muchas etiquetas a la vez, sin verlas.'), prefix: 'RFID' },
  conveyor: { label: m('Banda transportadora'), hint: m('Lleva cajas de un punto a otro.'), prefix: 'BANDA' },
  sorter: { label: m('Sorter'), hint: m('Desvía cada caja a su carril.'), prefix: 'SORT' },
  voice: { label: m('Surtido por voz'), hint: m('Una diadema dice qué hacer y escucha la respuesta.'), prefix: 'VOZ' },
  light_module: { label: m('Luces (pick o put to light)'), hint: m('Una luz marca dónde tomar o dejar y cuántas piezas.'), prefix: 'LUZ' },
  robot_fleet: { label: m('Robots de almacén'), hint: m('Robots móviles (AMR o AGV) que llevan mercancía.'), prefix: 'ROBOT' },
  other: { label: m('Otro equipo'), hint: m('Algo que no está en la lista.'), prefix: 'EQ' },
};

/** Cómo se conecta, en palabras sencillas. */
export const PROTOCOL_INFO: Record<DeviceProtocol, { label: string; gateway: boolean }> = {
  keyboard_wedge: { label: m('Como teclado (sin instalar nada)'), gateway: false },
  webhid: { label: m('USB directo al navegador'), gateway: false },
  webserial: { label: m('USB o serie directo al navegador'), gateway: false },
  web_bluetooth: { label: m('Bluetooth directo al navegador'), gateway: false },
  serial: { label: m('Cable serie o USB a una computadora con gateway'), gateway: true },
  tcp: { label: m('Red (dirección IP)'), gateway: true },
  mqtt: { label: m('Red, por MQTT'), gateway: true },
  opcua: { label: m('PLC por OPC UA'), gateway: true },
  modbus_tcp: { label: m('PLC por Modbus TCP'), gateway: true },
  http: { label: m('Sistema externo por API (REST o webhooks)'), gateway: false },
  vda5050: { label: m('Robots por VDA 5050'), gateway: true },
};

/** Protocolos que se conectan en el navegador de esta computadora o pistola. */
export const BROWSER_PROTOCOLS: DeviceProtocol[] = ['keyboard_wedge', 'webhid', 'webserial', 'web_bluetooth'];

/** Fila de view.devices (modules/devices.ts del servidor). Nunca trae el token. */
export interface DeviceRow {
  id?: string;
  code: string;
  name: string;
  kind: DeviceKind;
  protocol: DeviceProtocol;
  /** 'active' o 'disabled'. Archivado se sabe por archived_at. */
  status: string;
  archived_at?: string | null;
  last_seen_at: string | null;
  warehouse_code: string | null;
  [k: string]: unknown;
}

/** Sin señal si el último latido tiene más de 2 minutos. */
export const SIGNAL_WINDOW_MS = 2 * 60_000;

/** Estado que ve la persona: conectado, sin señal, archivado o "en el navegador". */
export function deviceState(d: Pick<DeviceRow, 'status' | 'last_seen_at' | 'protocol' | 'archived_at'>, now = Date.now()): 'conectado' | 'sin_señal' | 'archivado' | 'en_navegador' {
  // El servidor no borra equipos: los archiva (archived_at) y su historial queda.
  if (d.archived_at || d.status === 'archived') return 'archivado';
  // Lo que se conecta al navegador no manda latidos al servidor: vive en cada pistola.
  if (BROWSER_PROTOCOLS.includes(d.protocol)) return 'en_navegador';
  const seen = d.last_seen_at ? Date.parse(d.last_seen_at) : NaN;
  return Number.isFinite(seen) && now - seen <= SIGNAL_WINDOW_MS ? 'conectado' : 'sin_señal';
}

/** "hace 3 min", "hace 2 h", "nunca". */
export function sinceText(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return t('nunca');
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (!Number.isFinite(s)) return t('nunca');
  if (s < 60) return t('hace {s} s', { s });
  if (s < 3600) return t('hace {s} min', { s: Math.round(s / 60) });
  if (s < 86400) return t('hace {s} h', { s: Math.round(s / 3600) });
  return tn(Math.round(s / 86400), 'hace {n} días', 'hace {n} días');
}

// ---------- Llamadas al servidor ----------
// Nombres y formas tal como los define el servidor (apps/server/src/modules/devices.ts
// y http/devices.ts). Si el servidor cambia un campo, se cambia aquí y en ningún otro lado.

export interface RegisterInput {
  warehouseCode: string;
  code: string;
  name: string;
  kind: DeviceKind;
  protocol: DeviceProtocol;
  /** Datos de conexión (IP, puerto, velocidad...). Nunca secretos: el servidor los rechaza. */
  config: Record<string, unknown>;
  assignedUsername?: string;
  stationLocationCode?: string;
  gatewayCode?: string;
}
/** Respuesta de device.register: el token se muestra UNA sola vez. */
export interface Registered { id: string; code: string; token: string; note?: string }
/** Respuesta de POST /api/device-tools/test/:code (manda "test" y espera la respuesta del equipo). */
export interface TestResult {
  ok: boolean;
  /** acked, failed, sent (lo recogió pero no contesta), queued (nadie lo recogió) o pending_approval. */
  status: string;
  /** Milisegundos hasta que el equipo contestó; null si no contestó. */
  latencyMs: number | null;
  /** Explicación en español del servidor. */
  message: string;
  /** Motivo que dio el equipo al rechazar la prueba. */
  reason?: string | null;
  commandId?: string;
}
/** Una fila de la bitácora (view.device_activity). */
export interface ActivityRow {
  id: number;
  created_at: string;
  device_code: string | null;
  /** in = lo que mandó el equipo; out = lo que se le pidió. */
  direction: 'in' | 'out';
  /** Tipo de evento (scan, weight...) u orden (print, test...); "ack" es su confirmación. */
  kind: string;
  message_id: string | null;
  status: string;
  detail: Record<string, unknown>;
}
export interface Activity {
  /** Eventos que mandó el equipo (sin las confirmaciones de órdenes). */
  events: ActivityRow[];
  /** Órdenes que se le mandaron y sus confirmaciones. */
  commands: ActivityRow[];
}

/** Separa la bitácora en eventos del equipo y órdenes (con sus confirmaciones). */
export function splitActivity(rows: ActivityRow[]): Activity {
  const isCommand = (r: ActivityRow) => r.direction === 'out' || r.kind === 'ack';
  return { events: rows.filter((r) => !isCommand(r)), commands: rows.filter(isCommand) };
}

/** Datos del evento guardados en la bitácora (detail.event), o {} si no hay. */
export function eventData(r: ActivityRow): Record<string, unknown> {
  const ev = (r.detail as { event?: unknown } | null)?.event;
  return ev && typeof ev === 'object' ? (ev as Record<string, unknown>) : {};
}

/** Entrada de view.devices (la usan devices.list y la pantalla Equipos con useQuery). */
export const listInput = (warehouseCode: string | null, includeArchived = false) => ({ warehouseCode: warehouseCode ?? undefined, includeArchived });

/** Segundos que la prueba espera a que el equipo conteste. */
export const TEST_WAIT_SECONDS = 10;

export const devices = {
  list: (warehouseCode: string | null, includeArchived = false) => query<DeviceRow[]>('view.devices', listInput(warehouseCode, includeArchived)),
  register: (i: RegisterInput) => command<Registered>('device.register', i),
  update: (code: string, patch: { name?: string; config?: Record<string, unknown> }) => command('device.update', { code, ...patch }),
  archive: (code: string, reason: string) => command('device.archive', { code, reason }),
  rotateToken: (code: string) => command<{ id: string; code: string; token: string }>('device.rotate_token', { code }),
  /**
   * Prueba de punta a punta: el servidor encola la orden "test" (comando
   * device.test) y espera hasta TEST_WAIT_SECONDS a que el equipo la confirme.
   * Si el comando queda pendiente de aprobación, contesta 202 con status pending_approval.
   */
  test: async (code: string, waitSeconds = TEST_WAIT_SECONDS): Promise<TestResult> => {
    const out = await sendRaw<TestResult | { status: 'pending_approval'; approvalId: string }>(
      `/api/device-tools/test/${encodeURIComponent(code)}?wait=${waitSeconds}`, {});
    if (out.status === 'pending_approval') {
      return { ok: false, status: 'pending_approval', latencyMs: null, message: t('La prueba quedó pendiente de aprobación.') };
    }
    return out as TestResult;
  },
  activity: async (code: string, limit = 50): Promise<Activity> => splitActivity(await query<ActivityRow[]>('view.device_activity', { code, limit })),
};

/** Saca el resultado de un comando o null si quedó pendiente de aprobación o en cola. */
export function doneResult<T>(r: CommandResult<T>): T | null {
  return r.status === 'done' ? r.result : null;
}

/**
 * Explica en palabras simples por qué falló una prueba y qué revisar.
 * El motivo exacto del servidor se muestra aparte, para el técnico.
 */
export function whatToCheck(protocol: DeviceProtocol, reason?: string | null): string[] {
  const r = (reason ?? '').toLowerCase();
  const out: string[] = [];
  if (PROTOCOL_INFO[protocol].gateway) {
    if (/gateway|signal|señal|offline|no_heartbeat|sin conexi/.test(r) || !r) {
      out.push(t('Que la computadora con el gateway esté prendida y el gateway abierto.'));
      out.push(t('Que el gateway tenga el código y el token de este equipo (si perdiste el token, usa "Rotar token" en Equipos).'));
    }
    if (protocol === 'tcp' || protocol === 'modbus_tcp' || protocol === 'opcua' || protocol === 'mqtt' || protocol === 'vda5050') {
      out.push(t('Que el equipo esté prendido y conectado a la misma red, y que la dirección IP sea la correcta.'));
    }
    if (protocol === 'serial') out.push(t('Que el cable esté bien conectado y que el puerto (COM3, /dev/ttyUSB0) sea el correcto.'));
  }
  if (/timeout|tiempo/.test(r)) out.push(t('El equipo tardó demasiado en contestar: revisa que no esté apagado o en pausa.'));
  // Lo que contesta la impresora por el gateway: "sin etiquetas", "cabezal abierto", "sin cinta", "en pausa".
  if (/paper|papel|etiquetas|ribbon|cinta|cabezal|pausa/.test(r)) out.push(t('Que la impresora tenga etiquetas y cinta, la tapa (cabezal) bien cerrada y que no esté en pausa.'));
  if (!out.length) out.push(t('Que el equipo esté prendido y bien conectado. Si sigue igual, pide ayuda a sistemas con el motivo de abajo.'));
  return out;
}
