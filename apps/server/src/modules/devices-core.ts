// Equipos externos: lo que usan los demás módulos para mandarles órdenes.
//
// "El negocio pide, el equipo hace": cuando un comando del WMS necesita algo
// de un equipo (imprimir al cerrar una caja, prender la luz de una ubicación
// al liberar surtido, desviar una caja en el sorter, mandar un robot), llama
// una de estas funciones DENTRO de su transacción. La orden queda en
// wms.device_command y en la bitácora; el equipo (o su gateway) la recoge con
// GET /api/devices/commands. Si el comando falla, la orden tampoco queda.
//
// Qué equipo usa cada almacén, zona o estación (ubicación) se decide con la
// configuración multinivel (ajustes devices.* de abajo).
//
// Costo: si la organización no tiene equipos de un tipo, cada función sale
// con UNA consulta por transacción (activeKinds) y no toca nada más.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { DeviceCommand } from '@almacen/device-contract';
import { defineSetting, resolveSetting } from '../core/config.js';
import { afterCommit } from '../core/after-commit.js';
import { invalid, missing } from '../core/errors.js';
import type { CommandContext } from '../core/types.js';
import type { Db, Tx } from '../db/client.js';
import { notify } from '../devices/senales.js';
import { triggerOn } from './process-gates.js';
import { m, t } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Ajustes (configuración multinivel)
// ---------------------------------------------------------------------

const deviceCode = z.string().max(64).regex(/^$|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, m('Código de equipo inválido'));

export const DEVICE_ACK_TIMEOUT = defineSetting({
  key: 'devices.ack_timeout_seconds',
  label: m('Tiempo para que un equipo confirme una orden (segundos)'),
  description: m('Si el equipo no confirma (ack) una orden en este tiempo, la orden se marca vencida y se abre una excepción para revisarlo.'),
  default: 120,
  schema: z.number().int().min(5).max(86_400),
  scopes: ['org', 'warehouse'],
});

export const DEVICE_LABEL_PRINTER = defineSetting({
  key: 'devices.label_printer',
  label: m('Impresora de etiquetas (código del equipo)'),
  description: m('Equipo tipo impresora que imprime las etiquetas de caja. Vacío = ninguna. Se puede fijar por almacén, zona, estación (ubicación) o dueño.'),
  default: '',
  schema: deviceCode,
  scopes: ['org', 'warehouse', 'zone', 'location', 'owner'],
});

export const DEVICE_PRINT_ON_PACK_CLOSE = defineSetting({
  key: 'devices.print_on_pack_close',
  label: m('Imprimir la etiqueta al cerrar la caja'),
  description: m('Al cerrar una caja de empaque se manda su etiqueta a la impresora configurada en devices.label_printer.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner'],
});

export const DEVICE_LIGHT_MODULE = defineSetting({
  key: 'devices.light_module',
  label: m('Módulo de luces (pick-to-light)'),
  description: m('Equipo de luces que se prende en la ubicación al liberar el surtido. Se fija por zona o por ubicación (estación). Vacío = sin luces.'),
  default: '',
  schema: deviceCode,
  scopes: ['org', 'warehouse', 'zone', 'location'],
});

export const DEVICE_SORTER = defineSetting({
  key: 'devices.sorter',
  label: m('Sorter de salida (código del equipo)'),
  description: m('Al cerrar una caja o leerla en el túnel de la banda, se le pide a este sorter que la desvíe a su carril. Vacío = sin sorter.'),
  default: '',
  schema: deviceCode,
  scopes: ['org', 'warehouse', 'zone'],
});

export const DEVICE_SORTER_LANES = defineSetting({
  key: 'devices.sorter_lanes',
  label: m('Carriles del sorter por transportista'),
  description: m('Carril de cada transportista (su código) en el sorter, por ejemplo {"DHL": "3", "*": "9"}. "*" es el carril para los demás; sin carril la caja va al carril de excepciones "EXC".'),
  default: {} as Record<string, string>,
  schema: z.record(z.string().max(64), z.string().min(1).max(32)),
  scopes: ['org', 'warehouse'],
});

export const DEVICE_ROBOT_FLEET = defineSetting({
  key: 'devices.robot_fleet',
  label: m('Flota de robots (código del equipo)'),
  description: m('Las tareas de reabasto y de movimiento que salen de esta zona se mandan a la flota de robots en lugar de a una persona. Vacío = sin robots.'),
  default: '',
  schema: deviceCode,
  scopes: ['org', 'warehouse', 'zone'],
});

/** Carril cuando no hay uno configurado: la caja va a revisión. */
export const EXCEPTION_LANE = 'EXC';

// ---------------------------------------------------------------------
// Equipos
// ---------------------------------------------------------------------

export interface DeviceRow {
  id: string;
  org_id: string;
  warehouse_id: string;
  code: string;
  name: string;
  kind: string;
  protocol: string;
  config: Record<string, unknown>;
  status: string;
  assigned_user_id: string | null;
  station_location_id: string | null;
  gateway_id: string | null;
}

/**
 * Tipos de equipo activos en la organización. Se recuerdan unos segundos en
 * memoria: así un comando de la pistola (cerrar caja, liberar surtido) no
 * paga ni una consulta extra cuando la organización no tiene equipos. Quien
 * registra, cambia o archiva un equipo lo olvida al momento (forgetDeviceKinds);
 * otra instancia del servidor se entera a más tardar en KINDS_TTL_MS.
 */
const KINDS_TTL_MS = 5_000;
const kindsByOrg = new Map<string, { at: number; kinds: Promise<Set<string>> }>();
export function activeKinds(tx: Tx, orgId: string): Promise<Set<string>> {
  const hit = kindsByOrg.get(orgId);
  if (hit && Date.now() - hit.at < KINDS_TTL_MS) return hit.kinds;
  const kinds = tx<{ kind: string }[]>`SELECT DISTINCT kind FROM wms.device WHERE org_id = ${orgId} AND archived_at IS NULL AND status = 'active'`
    .then((rows) => new Set(rows.map((r) => r.kind)));
  kindsByOrg.set(orgId, { at: Date.now(), kinds });
  // Si la lectura falla (por ejemplo la transacción se abortó), no se recuerda.
  kinds.catch(() => kindsByOrg.delete(orgId));
  return kinds;
}

/** Olvida los tipos recordados (después de registrar, cambiar o archivar un equipo). */
export function forgetDeviceKinds(orgId: string): void {
  kindsByOrg.delete(orgId);
}

/** Equipo vigente por código. */
export async function deviceByCode(db: Db, orgId: string, code: string): Promise<DeviceRow> {
  const [d] = await db<DeviceRow[]>`
    SELECT id, org_id, warehouse_id, code, name, kind, protocol, config, status, assigned_user_id, station_location_id, gateway_id
    FROM wms.device WHERE org_id = ${orgId} AND code = ${code} AND archived_at IS NULL`;
  if (!d) throw missing(t('No encontré el equipo "{code}".', { code }));
  return d;
}

/** Equipo configurado en un ajuste: debe existir, estar activo, ser del tipo esperado y del mismo almacén. */
async function configuredDevice(ctx: CommandContext, code: string, kinds: string[], warehouseId: string): Promise<DeviceRow | null> {
  if (!code) return null;
  const [d] = await ctx.tx<DeviceRow[]>`
    SELECT id, org_id, warehouse_id, code, name, kind, protocol, config, status, assigned_user_id, station_location_id, gateway_id
    FROM wms.device WHERE org_id = ${ctx.orgId} AND code = ${code} AND archived_at IS NULL`;
  // Un ajuste que apunta a un equipo que ya no está no debe detener la operación:
  // la orden simplemente no se manda (y queda dicho en el resultado de quien llama).
  if (!d || d.status !== 'active' || !kinds.includes(d.kind) || d.warehouse_id !== warehouseId) return null;
  return d;
}

// ---------------------------------------------------------------------
// Órdenes
// ---------------------------------------------------------------------

/** Lo que cambia de una orden a otra; id, deviceCode y at los pone enqueueCommand. */
export type CommandBody = DeviceCommand extends infer C ? (C extends unknown ? Omit<C, 'id' | 'deviceCode' | 'at'> : never) : never;

/**
 * Referencia de la orden en el WMS. onConfirm = comando que se corre cuando
 * el equipo confirma el trabajo físico (por ejemplo el botón de la luz).
 */
export interface CommandReference {
  kind?: 'task' | 'container' | 'test' | 'manual';
  id?: string;
  onConfirm?: { command: string; input: Record<string, unknown> };
  [k: string]: unknown;
}

/**
 * Encola una orden para un equipo, dentro de la transacción del comando.
 * Valida la orden con el contrato, le pone su vencimiento (ajuste
 * devices.ack_timeout_seconds) y la anota en la bitácora.
 */
export async function enqueueCommand(ctx: CommandContext, device: Pick<DeviceRow, 'id' | 'code' | 'warehouse_id' | 'gateway_id'>,
  body: CommandBody, reference: CommandReference = {}): Promise<string> {
  const parsed = DeviceCommand.safeParse({ ...body, id: randomUUID(), deviceCode: device.code, at: new Date().toISOString() });
  if (!parsed.success) throw invalid(t('La orden para el equipo {code} no cumple el contrato: {message}', { code: device.code, message: parsed.error.issues[0]?.message ?? '' }));
  const cmd = parsed.data;
  const timeout = (await resolveSetting<number>(ctx.tx, ctx.orgId, DEVICE_ACK_TIMEOUT.key, { warehouseId: device.warehouse_id })).value;
  await ctx.tx`
    INSERT INTO wms.device_command (id, org_id, device_id, type, body, reference, command_log_id, expires_at)
    VALUES (${cmd.id}, ${ctx.orgId}, ${device.id}, ${cmd.type}, ${ctx.tx.json(cmd as never)}, ${ctx.tx.json(reference as never)},
            ${ctx.commandLogId}, now() + make_interval(secs => ${timeout}))`;
  await journal(ctx.tx, ctx.orgId, {
    deviceId: device.id, direction: 'out', kind: cmd.type, messageId: cmd.id, status: 'queued',
    detail: { by: ctx.commandName, reference: { kind: reference.kind ?? null, id: reference.id ?? null } }, commandLogId: ctx.commandLogId,
  });
  // Ya confirmada la transacción, despierta al equipo (o a su gateway) si está esperando.
  afterCommit(ctx.tx, async () => notify(`device:${device.id}`));
  return cmd.id;
}

/** Fila de la bitácora de equipos (solo se agrega). */
export async function journal(db: Db, orgId: string, j: {
  deviceId: string | null; direction: 'in' | 'out'; kind: string; messageId?: string | null; status: string;
  detail?: Record<string, unknown>; commandLogId?: string | null;
}): Promise<void> {
  await db`INSERT INTO wms.device_journal (org_id, device_id, direction, kind, message_id, status, detail, command_log_id)
           VALUES (${orgId}, ${j.deviceId}, ${j.direction}, ${j.kind}, ${j.messageId ?? null}, ${j.status},
                   ${db.json((j.detail ?? {}) as never)}, ${j.commandLogId ?? null})`;
}

/** Excepción para que alguien la atienda (y aviso por evento para webhooks o notificaciones). */
export async function openException(ctx: CommandContext, e: {
  warehouseId: string; deviceId: string | null; kind: 'divert_failed' | 'command_expired' | 'command_failed' | 'robot_error' | 'event_failed';
  message: string; detail?: Record<string, unknown>;
}): Promise<string> {
  const [row] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.device_exception (org_id, warehouse_id, device_id, kind, message, detail)
    VALUES (${ctx.orgId}, ${e.warehouseId}, ${e.deviceId}, ${e.kind}, ${e.message}, ${ctx.tx.json((e.detail ?? {}) as never)})
    RETURNING id`;
  await ctx.emit('device.alert', { exceptionId: row!.id, kind: e.kind, message: e.message, deviceId: e.deviceId });
  return row!.id;
}

// ---------------------------------------------------------------------
// Ganchos que usan los demás módulos
// ---------------------------------------------------------------------

/**
 * Manda una etiqueta (ZPL) a la impresora configurada. Si se da printerCode
 * se usa ese equipo; si no, el ajuste devices.label_printer del almacén,
 * zona, estación o dueño. Devuelve el id de la orden o null si no hay
 * impresora de tipo equipo.
 */
export async function queueLabelPrint(ctx: CommandContext, p: {
  warehouseId: string; ownerId?: string | null; locationId?: string | null; printerCode?: string; zpl: string; reference?: CommandReference;
}): Promise<{ commandId: string; deviceCode: string } | null> {
  if (!(await activeKinds(ctx.tx, ctx.orgId)).has('printer')) return null;
  const code = p.printerCode
    ?? (await resolveSetting<string>(ctx.tx, ctx.orgId, DEVICE_LABEL_PRINTER.key, { warehouseId: p.warehouseId, ownerId: p.ownerId, locationId: p.locationId })).value;
  const printer = await configuredDevice(ctx, code, ['printer'], p.warehouseId);
  if (!printer) return null;
  const commandId = await enqueueCommand(ctx, printer, { type: 'print', language: 'zpl', payload: p.zpl, copies: 1 }, p.reference ?? {});
  return { commandId, deviceCode: printer.code };
}

/**
 * ¿Hay que imprimir la etiqueta al cerrar la caja? Lo pide el ajuste
 * devices.print_on_pack_close y el disparador "Etiqueta al cerrar la caja" del
 * proceso Surtido y embarque publicado no está apagado.
 */
export async function printOnPackClose(ctx: CommandContext, warehouseId: string, ownerId: string): Promise<boolean> {
  if (!(await activeKinds(ctx.tx, ctx.orgId)).has('printer')) return false;
  if (!(await resolveSetting<boolean>(ctx.tx, ctx.orgId, DEVICE_PRINT_ON_PACK_CLOSE.key, { warehouseId, ownerId })).value) return false;
  return triggerOn(ctx, warehouseId, 'surtido_embarque', 'etiqueta_al_cerrar_caja');
}

/**
 * Pide al sorter que desvíe una caja de salida a su carril. El carril sale
 * del transportista del pedido (ajuste devices.sorter_lanes). Si ya hay un
 * desvío pendiente para la caja, no se repite.
 */
export async function queueDivert(ctx: CommandContext, containerId: string): Promise<{ commandId: string; lane: string; deviceCode: string } | null> {
  if (!(await activeKinds(ctx.tx, ctx.orgId)).has('sorter')) return null;
  const [c] = await ctx.tx<{ id: string; code: string; warehouse_id: string; carrier_code: string | null }[]>`
    SELECT c.id, c.code, c.warehouse_id, ca.code AS carrier_code
    FROM wms.container c JOIN wms.outbound_order o ON o.id = c.order_id LEFT JOIN wms.partner ca ON ca.id = o.carrier_id
    WHERE c.id = ${containerId} AND c.org_id = ${ctx.orgId}`;
  if (!c) return null;
  const code = (await resolveSetting<string>(ctx.tx, ctx.orgId, DEVICE_SORTER.key, { warehouseId: c.warehouse_id })).value;
  const sorter = await configuredDevice(ctx, code, ['sorter', 'conveyor'], c.warehouse_id);
  if (!sorter) return null;
  const [pending] = await ctx.tx<{ id: string }[]>`
    SELECT id FROM wms.device_command WHERE device_id = ${sorter.id} AND type = 'divert' AND status IN ('queued','sent')
      AND reference->>'id' = ${c.id} LIMIT 1`;
  if (pending) return null;
  const lanes = (await resolveSetting<Record<string, string>>(ctx.tx, ctx.orgId, DEVICE_SORTER_LANES.key, { warehouseId: c.warehouse_id })).value;
  const lane = (c.carrier_code ? lanes[c.carrier_code] : undefined) ?? lanes['*'] ?? EXCEPTION_LANE;
  const commandId = await enqueueCommand(ctx, sorter, { type: 'divert', containerCode: c.code, lane }, { kind: 'container', id: c.id });
  return { commandId, lane, deviceCode: sorter.code };
}

/**
 * Prende las luces de las tareas de surtido que este comando acaba de crear
 * (pick-to-light). Cada luz lleva la tarea y el comando que se corre cuando
 * el operador aprieta el botón: pick.confirm, el mismo de la pistola.
 */
export async function queueLightsForNewPicks(ctx: CommandContext, warehouseId: string): Promise<number> {
  if (!(await activeKinds(ctx.tx, ctx.orgId)).has('light_module')) return 0;
  // now() es la hora de inicio de la transacción: son las tareas creadas por este comando.
  const tasks = await ctx.tx<{ id: string; location_id: string; zone_id: string; location_code: string; sku: string; qty: number; uom_qty: number | null }[]>`
    SELECT t.id, l.id AS location_id, l.zone_id, l.code AS location_code, it.sku, t.qty::float AS qty, (t.payload->>'uomQty')::float AS uom_qty
    FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id JOIN wms.item it ON it.id = t.item_id
    WHERE t.org_id = ${ctx.orgId} AND t.warehouse_id = ${warehouseId} AND t.kind = 'pick' AND t.status = 'open' AND t.created_at = now()
      AND NOT (t.payload ? 'lightCommandId')
    ORDER BY t.sequence LIMIT 5000`;
  let lit = 0;
  for (const t of tasks) {
    const code = (await resolveSetting<string>(ctx.tx, ctx.orgId, DEVICE_LIGHT_MODULE.key, { warehouseId, zoneId: t.zone_id, locationId: t.location_id })).value;
    const lights = await configuredDevice(ctx, code, ['light_module'], warehouseId);
    if (!lights) continue;
    // La luz muestra la cantidad en la unidad de surtido (cajas si la tarea es por caja).
    const qty = Math.round(t.uom_qty ?? t.qty);
    const commandId = await enqueueCommand(ctx, lights, { type: 'light_on', slot: t.location_code, qty, text: t.sku.slice(0, 32) }, {
      kind: 'task', id: t.id,
      onConfirm: { command: 'pick.confirm', input: { taskId: t.id, locationCode: t.location_code, sku: t.sku } },
    });
    // Marca en la tarea: si el mismo comando crea más tareas, esta luz no se repite.
    await ctx.tx`UPDATE wms.task SET payload = payload || ${ctx.tx.json({ lightCommandId: commandId, lightDevice: lights.code })} WHERE id = ${t.id}`;
    lit++;
  }
  return lit;
}
