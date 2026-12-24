// Contrato de equipos externos de almacen-abierto.
//
// Un "equipo" es cualquier cosa fuera de la app que habla con el WMS:
// escáneres, impresoras de etiquetas, básculas, lectores RFID, bandas y
// sorters (vía PLC), sistemas de voz, módulos de luces (put/pick-to-light)
// y flotas de robots (AMR/AGV).
//
// El WMS nunca habla el protocolo de cada equipo. Habla este contrato:
//   - EVENTOS: lo que el equipo le dice al WMS (un escaneo, un peso, ...).
//   - ÓRDENES: lo que el WMS le pide al equipo (imprimir, desviar, prender luz, ...).
// El gateway (apps/gateway) traduce entre este contrato y cada protocolo
// (HID, serial, TCP, MQTT, OPC UA, REST/webhooks, VDA 5050).
//
// Reglas del contrato:
//   - Cada evento y cada orden lleva un id único (uuid) para no procesarse dos veces.
//   - Todo viaja autenticado con el token del equipo (ver docs de equipos).
//   - Las órdenes se confirman (ack) o se rechazan con motivo; nada queda "en el aire".
import { z } from 'zod';

/** Tipos de equipo que el WMS conoce. "other" sirve para lo que aún no tiene tipo propio. */
export const DEVICE_KINDS = [
  'scanner', 'printer', 'scale', 'rfid_reader', 'conveyor', 'sorter',
  'voice', 'light_module', 'robot_fleet', 'other',
] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

/** Cómo se conecta físicamente (lo resuelve el gateway o el navegador). */
export const DEVICE_PROTOCOLS = [
  'keyboard_wedge', // escáner que escribe como teclado (no necesita gateway)
  'webhid', 'webserial', 'web_bluetooth', // conectados al navegador de la pistola o PC
  'serial', 'tcp', 'mqtt', 'opcua', 'modbus_tcp', 'http', 'vda5050',
] as const;
export type DeviceProtocol = (typeof DEVICE_PROTOCOLS)[number];

const base = {
  /** Id único del mensaje (uuid). Repetirlo no duplica nada. */
  id: z.string().uuid(),
  /** Código del equipo tal como se registró en el WMS (por ejemplo "BASC-01"). */
  deviceCode: z.string().min(1).max(64),
  /** Cuándo pasó, según el equipo o el gateway (ISO 8601). */
  at: z.string().datetime({ offset: true }),
};

/** Eventos: del equipo hacia el WMS. */
export const DeviceEvent = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('heartbeat'), info: z.record(z.string(), z.unknown()).optional() }),
  z.object({ ...base, type: z.literal('scan'), data: z.string().min(1).max(512), symbology: z.string().max(32).optional() }),
  z.object({ ...base, type: z.literal('weight'), grams: z.number().nonnegative(), stable: z.boolean() }),
  z.object({ ...base, type: z.literal('rfid_read'), epcs: z.array(z.string().min(1).max(128)).min(1).max(5000), antenna: z.string().max(32).optional() }),
  z.object({ ...base, type: z.literal('divert_confirm'), containerCode: z.string().max(64), lane: z.string().max(32), ok: z.boolean(), reason: z.string().max(200).optional() }),
  z.object({ ...base, type: z.literal('light_ack'), slot: z.string().max(64), qty: z.number().int().nonnegative().optional(), short: z.boolean().optional() }),
  z.object({ ...base, type: z.literal('voice_confirm'), operator: z.string().max(64), words: z.string().max(200), taskId: z.string().uuid().optional() }),
  z.object({ ...base, type: z.literal('robot_state'), robotId: z.string().max(64), state: z.enum(['idle', 'moving', 'arrived', 'error', 'charging']), orderId: z.string().max(64).optional(), at_node: z.string().max(64).optional(), error: z.string().max(200).optional() }),
  z.object({ ...base, type: z.literal('command_result'), commandId: z.string().uuid(), ok: z.boolean(), reason: z.string().max(200).optional() }),
]);
export type DeviceEvent = z.infer<typeof DeviceEvent>;

/**
 * Órdenes: del WMS hacia el equipo.
 * robot_order con action "cancel" cancela la orden orderId que el robot esté
 * haciendo (en VDA 5050 es la acción instantánea cancelOrder); sus nodes se ignoran.
 */
export const DeviceCommand = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('print'), language: z.enum(['zpl', 'pdf', 'text']), payload: z.string().max(200_000), copies: z.number().int().min(1).max(100).default(1) }),
  z.object({ ...base, type: z.literal('tare') }),
  z.object({ ...base, type: z.literal('divert'), containerCode: z.string().max(64), lane: z.string().max(32) }),
  z.object({ ...base, type: z.literal('light_on'), slot: z.string().max(64), qty: z.number().int().nonnegative(), color: z.string().max(16).optional(), text: z.string().max(32).optional() }),
  z.object({ ...base, type: z.literal('light_off'), slot: z.string().max(64) }),
  z.object({ ...base, type: z.literal('speak'), operator: z.string().max(64), text: z.string().max(500), expect: z.string().max(64).optional() }),
  z.object({ ...base, type: z.literal('robot_order'), orderId: z.string().max(64), nodes: z.array(z.string().max(64)).min(1).max(100), action: z.enum(['pick', 'drop', 'move', 'charge', 'cancel']), taskId: z.string().uuid().optional() }),
  z.object({ ...base, type: z.literal('test') }),
]);
export type DeviceCommand = z.infer<typeof DeviceCommand>;

/**
 * Lo que implementa cada adaptador del gateway (uno por protocolo o marca).
 * El gateway llama start() con la configuración del equipo, le pasa las órdenes
 * con send() y recibe los eventos por emit().
 */
export interface DeviceAdapter {
  /** Nombre corto, por ejemplo "zpl-tcp" o "vda5050". */
  readonly name: string;
  /** Tipos de equipo que sabe manejar. */
  readonly kinds: readonly DeviceKind[];
  start(config: Record<string, unknown>, emit: (e: DeviceEvent) => void): Promise<void>;
  send(cmd: DeviceCommand): Promise<{ ok: boolean; reason?: string }>;
  stop(): Promise<void>;
}

/** Rutas HTTP del servidor para equipos y gateways (autenticadas con el token del equipo). */
export const DEVICE_API = {
  /** POST: lista de eventos (máximo 500 por llamada). */
  events: '/api/devices/events',
  /** GET: órdenes pendientes del equipo (?wait=25 espera hasta 25 s si no hay). */
  commands: '/api/devices/commands',
  /** POST /api/devices/commands/:id/ack con { ok, reason }. */
  ack: (id: string) => `/api/devices/commands/${id}/ack`,
  /** POST: un error del gateway o del equipo para el rastreo de errores ({ message, where, code }). */
  errors: '/api/devices/errors',
} as const;
