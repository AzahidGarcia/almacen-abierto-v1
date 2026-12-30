// Equipos externos: registro, tokens, eventos y órdenes.
//
// Dos caras:
//  1. Administración (personas): registrar un equipo, cambiarlo, archivarlo,
//     rotar su token, probarlo y ver su actividad. Permisos device.manage y
//     device.view (y device.resolve para atender excepciones).
//  2. El equipo mismo (su "usuario técnico", actor de tipo device): manda
//     eventos, recoge órdenes y las confirma. Eso entra por las rutas de
//     http/devices.ts y llega aquí como los comandos internos device.event,
//     device.commands_take y device.command_ack (permiso device.io).
//
// Cada evento se une con el negocio llamando a los comandos que ya existen
// (pick.confirm, pick.short, replenish.confirm, putaway.confirm) con ctx.call,
// dentro de la misma transacción: misma validación, mismos permisos, misma
// auditoría. Nada de lógica duplicada. Y todo queda en wms.device_journal.
import { z } from 'zod';
import { DEVICE_KINDS, DEVICE_PROTOCOLS, DeviceEvent } from '@almacen/device-contract';
import type { Registry } from '../core/registry.js';
import { afterCommit } from '../core/after-commit.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import type { CommandContext } from '../core/types.js';
import { randomToken, sha256 } from '../security/crypto.js';
import { notify } from '../devices/senales.js';
import { decodeSgtin96, isSgtin96, normalizeEpc } from '../devices/sgtin.js';
import { parseVoice } from '../devices/voz.js';
import { registerPeriodic } from '../worker.js';
import { systemActor } from '../core/authz.js';
import { resolveSetting } from '../core/config.js';
import { loadTask } from './tasks.js';
import { locationByCode, warehouseByCode } from './lookup.js';
import {
  DEVICE_ROBOT_FLEET, type DeviceRow, deviceByCode, enqueueCommand, forgetDeviceKinds, journal, openException, queueDivert,
} from './devices-core.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, m('Usa letras, números, punto, guion o guion bajo'));

/**
 * Comandos que una orden puede pedir correr cuando el equipo confirma el
 * trabajo (onConfirm). Lista cerrada: una referencia guardada nunca puede
 * pedir otra cosa, aunque alguien la manipule.
 */
const CONFIRM_COMMANDS = new Set(['pick.confirm']);

// La configuración de un equipo NO lleva secretos (contraseñas, tokens,
// llaves). Esas van en variables de entorno del gateway.
const SECRET_KEY = /(pass|secret|token|api_?key|private|credential|pwd)/i;
function assertNoSecrets(value: unknown, path = 'config'): void {
  if (Array.isArray(value)) value.forEach((v, i) => assertNoSecrets(v, `${path}.${i}`));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY.test(k)) throw invalid(t('La configuración no puede llevar secretos ("{path}.{k}"). Ponlos en variables de entorno del gateway.', { path, k }));
      assertNoSecrets(v, `${path}.${k}`);
    }
  }
}
const configInput = z.record(z.string(), z.unknown()).refine((c) => JSON.stringify(c).length <= 8192, m('La configuración es demasiado grande (máximo 8 KB).'));

/** Token nuevo de equipo: "aad_" + 32 bytes aleatorios. Solo se guarda su hash. */
const newToken = () => `aad_${randomToken(32)}`;

/** Fila completa del equipo que ejecuta (actor de tipo device). */
async function actorDevice(ctx: CommandContext): Promise<DeviceRow> {
  if (ctx.actor.kind !== 'device' || !ctx.actor.id) throw forbidden(t('Solo un equipo autenticado con su token puede hacer esto.'));
  const [d] = await ctx.tx<DeviceRow[]>`
    SELECT id, org_id, warehouse_id, code, name, kind, protocol, config, status, assigned_user_id, station_location_id, gateway_id
    FROM wms.device WHERE id = ${ctx.actor.id} AND archived_at IS NULL AND status = 'active'`;
  if (!d) throw forbidden(t('El equipo ya no está activo.'));
  return d;
}

/** Ids de equipo que maneja un token: el propio y los que conecta como gateway. */
async function handledDeviceIds(ctx: CommandContext, deviceId: string): Promise<string[]> {
  const rows = await ctx.tx<{ id: string }[]>`
    SELECT id FROM wms.device WHERE org_id = ${ctx.orgId} AND archived_at IS NULL AND (id = ${deviceId} OR gateway_id = ${deviceId})`;
  return rows.map((r) => r.id);
}

async function userIdByName(ctx: CommandContext, username: string | null | undefined): Promise<string | null> {
  if (!username) return null;
  const [u] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.app_user WHERE org_id = ${ctx.orgId} AND username = ${username.toLowerCase()} AND archived_at IS NULL`;
  if (!u) throw missing(t('No encontré el usuario "{username}".', { username }));
  return u.id;
}

/** Pone algo en la cola de la pistola de un operador y lo despierta. */
async function sendToOperator(ctx: CommandContext, userId: string, deviceId: string, kind: 'scan' | 'weight' | 'rfid', data: Record<string, unknown>) {
  const [row] = await ctx.tx<{ id: number }[]>`
    INSERT INTO wms.device_input (org_id, user_id, device_id, kind, data)
    VALUES (${ctx.orgId}, ${userId}, ${deviceId}, ${kind}, ${ctx.tx.json(data as never)}) RETURNING id`;
  afterCommit(ctx.tx, async () => notify(`user:${userId}`));
  return Number(row!.id);
}

/**
 * Confirma (ack) o rechaza una orden. Repetir el mismo ack no hace nada; un
 * ack después de vencida la orden se rechaza (ya se avisó que venció).
 */
async function ackCommand(ctx: CommandContext, allowedDeviceIds: string[], commandId: string, ok: boolean, reason: string | undefined) {
  const [cmd] = await ctx.tx<{ id: string; device_id: string; type: string; status: string; reference: Record<string, unknown>; warehouse_id: string; device_code: string }[]>`
    SELECT c.id, c.device_id, c.type, c.status, c.reference, d.warehouse_id, d.code AS device_code
    FROM wms.device_command c JOIN wms.device d ON d.id = c.device_id
    WHERE c.id = ${commandId} AND c.org_id = ${ctx.orgId} FOR UPDATE OF c`;
  if (!cmd || !allowedDeviceIds.includes(cmd.device_id)) throw missing(t('No encontré la orden para este equipo.'));
  if (cmd.status === 'acked' || cmd.status === 'failed') return { commandId, status: cmd.status, repeated: true };
  if (cmd.status === 'expired' || cmd.status === 'cancelled') {
    await journal(ctx.tx, ctx.orgId, { deviceId: cmd.device_id, direction: 'in', kind: 'ack', messageId: commandId, status: 'rejected',
      detail: { ok, reason: reason ?? null, why: cmd.status === 'expired' ? t('la orden ya estaba vencida') : t('la orden ya estaba cancelada') }, commandLogId: ctx.commandLogId });
    throw conflict(cmd.status === 'expired' ? t('La orden ya venció; se avisó como excepción.') : t('La orden ya se canceló.'), { status: cmd.status });
  }
  const status = ok ? 'acked' : 'failed';
  await ctx.tx`UPDATE wms.device_command SET status = ${status}, done_at = now(), result_ok = ${ok}, result_reason = ${reason ?? null}
               WHERE id = ${commandId}`;
  await journal(ctx.tx, ctx.orgId, { deviceId: cmd.device_id, direction: 'in', kind: 'ack', messageId: commandId, status,
    detail: { type: cmd.type, ok, reason: reason ?? null }, commandLogId: ctx.commandLogId });
  if (!ok) {
    await openException(ctx, { warehouseId: cmd.warehouse_id, deviceId: cmd.device_id, kind: 'command_failed',
      message: t('El equipo {device_code} no pudo hacer la orden {type}: {reason}.', { device_code: cmd.device_code, type: cmd.type, reason: reason ?? t('sin motivo') }), detail: { commandId, type: cmd.type, reason: reason ?? null } });
  }
  // Quien espera el resultado (por ejemplo la prueba del asistente) se entera de inmediato.
  afterCommit(ctx.tx, async () => notify(`command:${commandId}`));
  return { commandId, status, repeated: false };
}

// ---------------------------------------------------------------------
// Eventos: uno por tipo del contrato
// ---------------------------------------------------------------------

type Ev<T extends DeviceEvent['type']> = Extract<DeviceEvent, { type: T }>;

/** Escaneo: a la pistola del operador (escáner fijo o de anillo) o, en túnel de banda, al contenedor. */
async function onScan(ctx: CommandContext, d: DeviceRow, ev: Ev<'scan'>) {
  const tunnel = d.config.mode === 'tunnel' || d.kind === 'conveyor';
  if (tunnel) {
    // El túnel lee la etiqueta de una caja de salida o de un LPN que pasa por la banda.
    const [c] = await ctx.tx<{ id: string; code: string; status: string }[]>`
      SELECT id, code, status FROM wms.container WHERE warehouse_id = ${d.warehouse_id} AND code = ${ev.data}`;
    if (c) {
      const divert = c.status === 'closed' ? await queueDivert(ctx, c.id) : null;
      return { routed: 'container', containerCode: c.code, containerStatus: c.status, divert };
    }
    const [l] = await ctx.tx<{ id: string; code: string }[]>`SELECT id, code FROM wms.lpn WHERE warehouse_id = ${d.warehouse_id} AND code = ${ev.data}`;
    if (l) return { routed: 'lpn', lpnCode: l.code };
    // Sin coincidencia: el sorter manda la caja a su carril de excepciones por sí solo.
    return { routed: 'none', message: t('El código {data} no es una caja ni un LPN de este almacén.', { data: ev.data }) };
  }
  if (!d.assigned_user_id) throw invalid(t('El escáner {code} no tiene operador asignado. Asígnalo en Equipos o ponlo en modo túnel.', { code: d.code }));
  const inputId = await sendToOperator(ctx, d.assigned_user_id, d.id, 'scan', { data: ev.data, symbology: ev.symbology ?? null, at: ev.at });
  return { routed: 'operator', inputId };
}

/** Peso: queda como el último peso del equipo y, si la báscula es de un operador, va a su pistola. */
async function onWeight(ctx: CommandContext, d: DeviceRow, ev: Ev<'weight'>) {
  await ctx.tx`
    INSERT INTO wms.device_presence (device_id, org_id, weight_grams, weight_stable, weight_at)
    VALUES (${d.id}, ${ctx.orgId}, ${ev.grams}, ${ev.stable}, ${ev.at})
    ON CONFLICT (device_id) DO UPDATE SET weight_grams = EXCLUDED.weight_grams, weight_stable = EXCLUDED.weight_stable, weight_at = EXCLUDED.weight_at`;
  const kg = Math.round(ev.grams) / 1000;
  // Un peso inestable (la báscula todavía se mueve) no se manda a la pistola.
  const inputId = d.assigned_user_id && ev.stable ? await sendToOperator(ctx, d.assigned_user_id, d.id, 'weight', { kg, grams: ev.grams, at: ev.at }) : null;
  return { kg, stable: ev.stable, inputId };
}

/**
 * Lectura RFID masiva: cada EPC se reconoce como artículo (SGTIN-96 -> GTIN
 * -> item_barcode) o como LPN (lpn.epc). El resumen va a la pistola del
 * operador para su recepción o conteo.
 */
async function onRfid(ctx: CommandContext, d: DeviceRow, ev: Ev<'rfid_read'>) {
  const epcs = [...new Set(ev.epcs.map(normalizeEpc))];
  const sgtins = new Map<string, NonNullable<ReturnType<typeof decodeSgtin96>>>();
  for (const e of epcs) {
    const s = isSgtin96(e) ? decodeSgtin96(e) : null;
    if (s) sgtins.set(e, s);
  }
  // El código de barras del artículo puede estar guardado como GTIN-14, -13 o -12.
  const gtinVariants = [...new Set([...sgtins.values()].flatMap((s) => [s.gtin14, s.gtin14.slice(1), s.gtin14.slice(2)]))];
  const items = gtinVariants.length
    ? await ctx.tx<{ barcode: string; sku: string }[]>`
        SELECT b.barcode, it.sku FROM wms.item_barcode b JOIN wms.item it ON it.id = b.item_id
        WHERE b.org_id = ${ctx.orgId} AND b.barcode = ANY(${gtinVariants}) AND it.archived_at IS NULL`
    : [];
  const skuByGtin = new Map(items.map((r) => [r.barcode, r.sku]));
  const lpns = await ctx.tx<{ epc: string; code: string }[]>`
    SELECT epc, code FROM wms.lpn WHERE org_id = ${ctx.orgId} AND warehouse_id = ${d.warehouse_id} AND epc = ANY(${epcs})`;
  const lpnByEpc = new Map(lpns.map((l) => [l.epc, l.code]));
  const bySku = new Map<string, { sku: string; qty: number; serials: string[] }>();
  const unknown: string[] = [];
  for (const e of epcs) {
    const lpn = lpnByEpc.get(e);
    if (lpn) continue;
    const s = sgtins.get(e);
    const sku = s && (skuByGtin.get(s.gtin14) ?? skuByGtin.get(s.gtin14.slice(1)) ?? skuByGtin.get(s.gtin14.slice(2)));
    if (!s || !sku) {
      unknown.push(e);
      continue;
    }
    const agg = bySku.get(sku) ?? { sku, qty: 0, serials: [] };
    agg.qty++;
    agg.serials.push(s.serial);
    bySku.set(sku, agg);
  }
  const summary = {
    reads: epcs.length, antenna: ev.antenna ?? null,
    items: [...bySku.values()], lpns: [...lpnByEpc.values()],
    // Para revisar a mano; se corta en 200 para no mandar miles a la pistola.
    unknown: unknown.slice(0, 200), unknownCount: unknown.length,
  };
  const inputId = d.assigned_user_id ? await sendToOperator(ctx, d.assigned_user_id, d.id, 'rfid', summary) : null;
  return { ...summary, inputId };
}

/** El sorter confirma en qué carril quedó una caja; si no pudo, se abre una excepción. */
async function onDivertConfirm(ctx: CommandContext, d: DeviceRow, ev: Ev<'divert_confirm'>) {
  const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.container WHERE warehouse_id = ${d.warehouse_id} AND code = ${ev.containerCode}`;
  if (!ev.ok || !c) {
    const message = c
      ? t('El sorter {code} no pudo desviar la caja {containerCode} al carril {lane}: {reason}.', { code: d.code, containerCode: ev.containerCode, lane: ev.lane, reason: ev.reason ?? t('sin motivo') })
      : t('El sorter {code} reporta la caja {containerCode}, que no existe en este almacén.', { code: d.code, containerCode: ev.containerCode });
    const exceptionId = await openException(ctx, { warehouseId: d.warehouse_id, deviceId: d.id, kind: 'divert_failed', message,
      detail: { containerCode: ev.containerCode, lane: ev.lane, reason: ev.reason ?? null } });
    return { sorted: false, exceptionId };
  }
  await ctx.tx`UPDATE wms.container SET sorter_lane = ${ev.lane}, sorted_at = ${ev.at} WHERE id = ${c.id}`;
  await ctx.audit('device.divert_confirm', 'container', c.id, null, { lane: ev.lane, device: d.code });
  return { sorted: true, containerCode: ev.containerCode, lane: ev.lane };
}

/**
 * El operador apretó el botón de la luz: se corre el mismo comando que usa la
 * pistola (pick.confirm), o pick.short si el módulo reporta faltante.
 */
async function onLightAck(ctx: CommandContext, d: DeviceRow, ev: Ev<'light_ack'>) {
  // La luz más antigua sin confirmar en esa ranura (primero en entrar, primero en salir).
  const [cmd] = await ctx.tx<{ id: string; reference: { id?: string; onConfirm?: { command: string; input: Record<string, unknown> } } }[]>`
    SELECT id, reference FROM wms.device_command
    WHERE device_id = ${d.id} AND type = 'light_on' AND body->>'slot' = ${ev.slot}
      AND status IN ('queued','sent','acked') AND reference ? 'onConfirm' AND NOT (reference ? 'confirmedAt')
    ORDER BY created_at LIMIT 1 FOR UPDATE`;
  if (!cmd?.reference.onConfirm) throw invalid(t('No hay una luz encendida esperando confirmación en {slot}.', { slot: ev.slot }));
  const onConfirm = cmd.reference.onConfirm;
  if (!CONFIRM_COMMANDS.has(onConfirm.command)) throw forbidden(t('La luz pide un comando no permitido ({command}).', { command: onConfirm.command }));
  const taskRow = await loadTask(ctx, String(onConfirm.input.taskId), false);
  const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
  // La luz muestra la cantidad en la unidad de surtido (por ejemplo cajas): se pasa a piezas.
  const factor = Number(taskRow.payload.uomFactor ?? 1) || 1;
  const units = ev.qty !== undefined ? ev.qty * factor : pending;
  let result: unknown;
  if (ev.short || units < pending) {
    result = await ctx.call('pick.short', { ...onConfirm.input, foundQty: Math.min(units, pending), reason: t('Faltante en el módulo de luces {code}', { code: d.code }) });
  } else {
    result = await ctx.call(onConfirm.command, { ...onConfirm.input, qty: units });
  }
  await ctx.tx`UPDATE wms.device_command SET reference = reference || ${ctx.tx.json({ confirmedAt: ev.at, confirmEventId: ev.id })} WHERE id = ${cmd.id}`;
  return { taskId: taskRow.id, units, short: !!ev.short || units < pending, result };
}

/** Surtido por voz: igual que la pistola (pick.confirm / pick.short), con respuesta hablada. */
async function onVoiceConfirm(ctx: CommandContext, d: DeviceRow, ev: Ev<'voice_confirm'>) {
  if (!ev.taskId) throw invalid(t('El sistema de voz debe mandar la tarea (taskId).'));
  const operatorId = await userIdByName(ctx, ev.operator);
  const taskRow = await loadTask(ctx, ev.taskId, false);
  if (taskRow.kind !== 'pick') throw invalid(t('Por voz solo se confirma surtido.'));
  // La tarea debe ser de ese operador (o de nadie todavía).
  if (taskRow.assigned_to && taskRow.assigned_to !== operatorId && taskRow.assigned_to !== d.id) throw forbidden(t('Esa tarea la tiene asignada otra persona.'));
  const intent = parseVoice(ev.words);
  const say = (text: string) => enqueueCommand(ctx, d, { type: 'speak', operator: ev.operator, text });
  if (intent.action === 'unknown') {
    await say(t('No entendí. Di "listo" y la cantidad, o "corto" y lo que encontraste.'));
    return { understood: false };
  }
  const [loc] = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.location WHERE id = ${taskRow.from_location_id}`;
  const [item] = await ctx.tx<{ sku: string }[]>`SELECT sku FROM wms.item WHERE id = ${taskRow.item_id}`;
  const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
  const base = { taskId: taskRow.id, locationCode: loc!.code, sku: item!.sku };
  if (intent.action === 'short') {
    const out = await ctx.call('pick.short', { ...base, foundQty: Math.min(intent.found, pending), reason: t('Faltante por voz ({operator})', { operator: ev.operator }) });
    await say(t('Faltante registrado. Tomaste {found}.', { found: Math.min(intent.found, pending) }));
    return { understood: true, action: 'short', result: out };
  }
  const qty = intent.qty ?? pending;
  const out = await ctx.call<{ done: boolean; remaining: number }>('pick.confirm', { ...base, qty });
  await say(out.done ? t('Listo. Tarea terminada.') : t('Listo. Faltan {remaining}.', { remaining: out.remaining }));
  await ctx.audit('device.voice_confirm', 'task', taskRow.id, null, { operator: ev.operator, words: ev.words, qty });
  return { understood: true, action: 'confirm', qty, done: out.done, remaining: out.remaining };
}

/** Estado del robot: se anota en su tarea; al llegar al destino se confirma la tarea; si falla, excepción. */
async function onRobotState(ctx: CommandContext, d: DeviceRow, ev: Ev<'robot_state'>) {
  // La orden del robot lleva el id de la tarea (ver dispatchRobots).
  const taskId = ev.orderId ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(taskId)) return { taskId: null, note: t('Estado sin orden del WMS (robot libre o cargando).') };
  const [taskRow] = await ctx.tx<{ id: string; kind: string; status: string; warehouse_id: string; to_code: string | null; robot: string | null }[]>`
    SELECT t.id, t.kind, t.status, t.warehouse_id, tl.code AS to_code, t.payload->>'robotDevice' AS robot
    FROM wms.task t LEFT JOIN wms.location tl ON tl.id = t.to_location_id
    WHERE t.id = ${taskId} AND t.org_id = ${ctx.orgId}`;
  if (!taskRow || taskRow.robot !== d.id) throw missing(t('No encontré la tarea de esta flota de robots.'));
  const robot = { robotId: ev.robotId, state: ev.state, node: ev.at_node ?? null, error: ev.error ?? null, at: ev.at };
  await ctx.tx`UPDATE wms.task SET payload = payload || ${ctx.tx.json({ robot })} WHERE id = ${taskRow.id}`;
  if (ev.state === 'error') {
    const exceptionId = await openException(ctx, { warehouseId: taskRow.warehouse_id, deviceId: d.id, kind: 'robot_error',
      message: t('El robot {robotId} reporta un error en la tarea: {error}.', { robotId: ev.robotId, error: ev.error ?? t('sin detalle') }), detail: { taskId: taskRow.id, ...robot } });
    return { taskId: taskRow.id, state: ev.state, exceptionId };
  }
  // Llegó al destino de la tarea: se confirma con el mismo comando que usaría una persona.
  if (ev.state === 'arrived' && taskRow.to_code && ev.at_node === taskRow.to_code && taskRow.status !== 'done') {
    const command = taskRow.kind === 'putaway' ? 'putaway.confirm' : 'replenish.confirm';
    const result = await ctx.call(command, { taskId: taskRow.id, toLocationCode: taskRow.to_code });
    return { taskId: taskRow.id, state: ev.state, confirmed: command, result };
  }
  return { taskId: taskRow.id, state: ev.state };
}

// ---------------------------------------------------------------------
// Registro de comandos y consultas
// ---------------------------------------------------------------------

export function registerDevices(r: Registry) {
  r.command({
    name: 'device.register',
    description: m('Registra un equipo externo (escáner, impresora, báscula, RFID, banda, sorter, voz, luces, robots). Devuelve su token UNA sola vez.'),
    permission: 'device.manage',
    secretResultFields: ['token'],
    input: z.object({
      warehouseCode: code, code, name: z.string().trim().min(1).max(120),
      kind: z.enum(DEVICE_KINDS), protocol: z.enum(DEVICE_PROTOCOLS),
      config: configInput.default({}),
      assignedUsername: z.string().trim().max(80).optional(),
      stationLocationCode: code.optional(),
      gatewayCode: code.optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      assertNoSecrets(i.config);
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const userId = await userIdByName(ctx, i.assignedUsername);
      const station = i.stationLocationCode ? await locationByCode(ctx.tx, w.id, i.stationLocationCode) : null;
      const gateway = i.gatewayCode ? await deviceByCode(ctx.tx, ctx.orgId, i.gatewayCode) : null;
      const [dup] = await ctx.tx`SELECT 1 FROM wms.device WHERE org_id = ${ctx.orgId} AND code = ${i.code} AND archived_at IS NULL`;
      if (dup) throw conflict(t('Ya hay un equipo con el código {code}.', { code: i.code }));
      const token = newToken();
      const [d] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.device (org_id, warehouse_id, code, name, kind, protocol, config, token_hash, assigned_user_id, station_location_id, gateway_id, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${i.kind}, ${i.protocol}, ${ctx.tx.json(i.config as never)}, ${sha256(token)},
                ${userId}, ${station?.id ?? null}, ${gateway?.id ?? null}, ${ctx.actor.id})
        RETURNING id`;
      forgetDeviceKinds(ctx.orgId);
      // En la auditoría va todo menos el token.
      await ctx.audit('device.register', 'device', d!.id, null, { ...i });
      return {
        id: d!.id, code: i.code, token: ctx.dryRun ? '[ensayo]' : token,
        note: t('Guarda este token ahora en el gateway o el equipo: no se vuelve a mostrar. Si se pierde, rótalo.'),
      };
    },
  });

  r.command({
    name: 'device.update',
    description: m('Cambia nombre, configuración, operador asignado, estación, gateway o estado (activo / desactivado) de un equipo.'),
    permission: 'device.manage',
    input: z.object({
      code, name: z.string().trim().min(1).max(120).optional(), config: configInput.optional(),
      status: z.enum(['active', 'disabled']).optional(),
      // null = quitar el operador, la estación o el gateway.
      assignedUsername: z.string().trim().max(80).nullable().optional(),
      stationLocationCode: code.nullable().optional(),
      gatewayCode: code.nullable().optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await deviceByCode(ctx.tx, ctx.orgId, i.code)).warehouse_id };
    },
    async handler(ctx, i) {
      const before = await deviceByCode(ctx.tx, ctx.orgId, i.code);
      if (i.config) assertNoSecrets(i.config);
      const userId = i.assignedUsername === undefined ? before.assigned_user_id : await userIdByName(ctx, i.assignedUsername);
      const stationId = i.stationLocationCode === undefined ? before.station_location_id
        : i.stationLocationCode === null ? null : (await locationByCode(ctx.tx, before.warehouse_id, i.stationLocationCode)).id;
      let gatewayId = before.gateway_id;
      if (i.gatewayCode !== undefined) {
        gatewayId = i.gatewayCode === null ? null : (await deviceByCode(ctx.tx, ctx.orgId, i.gatewayCode)).id;
        if (gatewayId === before.id) throw invalid(t('Un equipo no puede ser su propio gateway.'));
      }
      await ctx.tx`
        UPDATE wms.device SET name = ${i.name ?? before.name}, config = ${ctx.tx.json((i.config ?? before.config) as never)},
               status = ${i.status ?? before.status}, assigned_user_id = ${userId}, station_location_id = ${stationId},
               gateway_id = ${gatewayId}, updated_by = ${ctx.actor.id}
        WHERE id = ${before.id}`;
      forgetDeviceKinds(ctx.orgId);
      await ctx.audit('device.update', 'device', before.id, before, i);
      return { id: before.id, code: before.code };
    },
  });

  r.command({
    name: 'device.archive',
    description: m('Archiva un equipo: su token deja de servir al instante y sus órdenes pendientes se cancelan. No se borra nada.'),
    permission: 'device.manage',
    destructive: true,
    input: z.object({ code, reason: z.string().trim().min(3).max(300) }),
    async scope(i, ctx) {
      return { warehouseId: (await deviceByCode(ctx.tx, ctx.orgId, i.code)).warehouse_id };
    },
    async handler(ctx, i) {
      const d = await deviceByCode(ctx.tx, ctx.orgId, i.code);
      await ctx.tx`UPDATE wms.device SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${d.id}`;
      const cancelled = await ctx.tx<{ id: string; type: string }[]>`
        UPDATE wms.device_command SET status = 'cancelled', done_at = now(), result_reason = ${t('Equipo archivado')}
        WHERE device_id = ${d.id} AND status IN ('queued','sent') RETURNING id, type`;
      for (const c of cancelled) {
        await journal(ctx.tx, ctx.orgId, { deviceId: d.id, direction: 'out', kind: c.type, messageId: c.id, status: 'cancelled', detail: { why: t('equipo archivado') }, commandLogId: ctx.commandLogId });
      }
      forgetDeviceKinds(ctx.orgId);
      await ctx.audit('device.archive', 'device', d.id, null, i);
      return { id: d.id, cancelledCommands: cancelled.length };
    },
  });

  r.command({
    name: 'device.rotate_token',
    description: m('Da un token nuevo al equipo (se muestra una sola vez). El anterior deja de servir al instante o después de los minutos de gracia que indiques.'),
    permission: 'device.manage',
    secretResultFields: ['token'],
    input: z.object({ code, graceMinutes: z.number().int().min(0).max(1440).default(0) }),
    async scope(i, ctx) {
      return { warehouseId: (await deviceByCode(ctx.tx, ctx.orgId, i.code)).warehouse_id };
    },
    async handler(ctx, i) {
      const d = await deviceByCode(ctx.tx, ctx.orgId, i.code);
      const token = newToken();
      await ctx.tx`
        UPDATE wms.device SET prev_token_hash = CASE WHEN ${i.graceMinutes} > 0 THEN token_hash END,
               prev_token_valid_until = CASE WHEN ${i.graceMinutes} > 0 THEN now() + make_interval(mins => ${i.graceMinutes}) END,
               token_hash = ${sha256(token)}, updated_by = ${ctx.actor.id}
        WHERE id = ${d.id}`;
      await ctx.audit('device.rotate_token', 'device', d.id, null, { graceMinutes: i.graceMinutes });
      return { id: d.id, code: d.code, token: ctx.dryRun ? '[ensayo]' : token, previousValidMinutes: i.graceMinutes,
        note: t('Guarda este token ahora: no se vuelve a mostrar.') };
    },
  });

  r.command({
    name: 'device.test',
    description: m('Manda una orden de prueba al equipo. El resultado llega cuando el equipo la confirma (ver la consulta view.device_command o la ruta /api/device-tools/test).'),
    permission: 'device.manage',
    input: z.object({ code }),
    async scope(i, ctx) {
      return { warehouseId: (await deviceByCode(ctx.tx, ctx.orgId, i.code)).warehouse_id };
    },
    async handler(ctx, i) {
      const d = await deviceByCode(ctx.tx, ctx.orgId, i.code);
      if (d.status !== 'active') throw invalid(t('El equipo {code} está desactivado.', { code: d.code }));
      const commandId = await enqueueCommand(ctx, d, { type: 'test' }, { kind: 'test' });
      return { commandId, code: d.code };
    },
  });

  r.command({
    name: 'device.exception_resolve',
    description: m('Cierra una excepción de equipo (desvío fallido, orden vencida, robot con error) con lo que se hizo.'),
    permission: 'device.resolve',
    input: z.object({ id: z.string().uuid(), resolution: z.string().trim().min(3).max(500) }),
    async scope(i, ctx) {
      const [e] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.device_exception WHERE id = ${i.id} AND org_id = ${ctx.orgId}`;
      if (!e) throw missing(t('No encontré la excepción.'));
      return { warehouseId: e.warehouse_id };
    },
    async handler(ctx, i) {
      const res = await ctx.tx`
        UPDATE wms.device_exception SET status = 'resolved', resolution = ${i.resolution}, resolved_at = now(), resolved_by = ${ctx.actor.id}
        WHERE id = ${i.id} AND org_id = ${ctx.orgId} AND status = 'open' RETURNING id`;
      if (!res.length) throw conflict(t('La excepción ya estaba cerrada.'));
      await ctx.audit('device.exception_resolve', 'device_exception', i.id, null, i);
      return { id: i.id };
    },
  });

  r.command({
    name: 'device.expire_commands',
    description: m('Marca vencidas las órdenes que ningún equipo confirmó a tiempo y abre una excepción por cada una. Lo corre el worker cada pocos segundos.'),
    permission: 'device.manage',
    input: z.object({}),
    async handler(ctx) {
      const expired = await ctx.tx<{ id: string; device_id: string; type: string; status: string; warehouse_id: string; device_code: string }[]>`
        UPDATE wms.device_command c SET status = 'expired', done_at = now()
        FROM wms.device d
        WHERE d.id = c.device_id AND c.org_id = ${ctx.orgId} AND c.status IN ('queued','sent') AND c.expires_at < now()
        RETURNING c.id, c.device_id, c.type, d.warehouse_id, d.code AS device_code,
                  CASE WHEN c.sent_at IS NULL THEN 'queued' ELSE 'sent' END AS status`;
      for (const c of expired) {
        await journal(ctx.tx, ctx.orgId, { deviceId: c.device_id, direction: 'out', kind: c.type, messageId: c.id, status: 'expired',
          detail: { was: c.status }, commandLogId: ctx.commandLogId });
        await openException(ctx, { warehouseId: c.warehouse_id, deviceId: c.device_id, kind: 'command_expired',
          message: c.status === 'queued'
            ? t('El equipo {device_code} no recogió la orden {type} a tiempo: revisa que esté conectado.', { device_code: c.device_code, type: c.type })
            : t('El equipo {device_code} recibió la orden {type} pero no la confirmó a tiempo.', { device_code: c.device_code, type: c.type }),
          detail: { commandId: c.id, type: c.type } });
      }
      return { expired: expired.length };
    },
  });

  r.command({
    name: 'device.dispatch_robots',
    description: m('Manda a la flota de robots las tareas de acomodo, reabasto y movimiento que salen de una zona con robots (ajuste devices.robot_fleet). Lo corre el worker.'),
    permission: 'device.manage',
    input: z.object({ limit: z.number().int().min(1).max(500).default(100) }),
    async handler(ctx, i) {
      const tasks = await ctx.tx<{ id: string; warehouse_id: string; zone_id: string; from_code: string; to_code: string | null }[]>`
        SELECT t.id, t.warehouse_id, fl.zone_id, fl.code AS from_code, tl.code AS to_code
        FROM wms.task t JOIN wms.location fl ON fl.id = t.from_location_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
        WHERE t.org_id = ${ctx.orgId} AND t.status = 'open' AND t.assigned_to IS NULL AND t.kind IN ('putaway','replenish','move')
          AND NOT (t.payload ? 'robotChecked')
        ORDER BY t.priority, t.created_at LIMIT ${i.limit} FOR UPDATE OF t SKIP LOCKED`;
      let sent = 0;
      for (const t of tasks) {
        const fleetCode = (await resolveSetting<string>(ctx.tx, ctx.orgId, DEVICE_ROBOT_FLEET.key, { warehouseId: t.warehouse_id, zoneId: t.zone_id })).value;
        const [fleet] = fleetCode
          ? await ctx.tx<DeviceRow[]>`SELECT id, code, warehouse_id, gateway_id FROM wms.device
              WHERE org_id = ${ctx.orgId} AND code = ${fleetCode} AND kind = 'robot_fleet' AND status = 'active' AND archived_at IS NULL
                AND warehouse_id = ${t.warehouse_id}`
          : [];
        // Sin flota o sin destino: la tarea sigue siendo de personas. Se marca revisada para no evaluarla cada vez.
        if (!fleet || !t.to_code) {
          await ctx.tx`UPDATE wms.task SET payload = payload || '{"robotChecked": true}'::jsonb WHERE id = ${t.id}`;
          continue;
        }
        const commandId = await enqueueCommand(ctx, fleet,
          { type: 'robot_order', orderId: t.id, nodes: [t.from_code, t.to_code], action: 'move', taskId: t.id }, { kind: 'task', id: t.id });
        // La tarea queda asignada a la flota: task.next ya no se la da a una persona.
        await ctx.tx`UPDATE wms.task SET assigned_to = ${fleet.id}, status = 'assigned',
                     payload = payload || ${ctx.tx.json({ robotChecked: true, robotDevice: fleet.id, robotCommandId: commandId })} WHERE id = ${t.id}`;
        sent++;
      }
      return { checked: tasks.length, sent };
    },
  });

  r.command({
    name: 'lpn.epc_set',
    description: m('Graba el EPC (etiqueta RFID) de un LPN, para reconocer tarimas y cajas completas en una lectura RFID. EPC vacío = quitarlo.'),
    input: z.object({ warehouseCode: code, lpnCode: z.string().trim().min(1).max(64), epc: z.string().max(80) }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const epc = normalizeEpc(i.epc) || null;
      if (epc && !/^[0-9A-F]{8,64}$/.test(epc)) throw invalid(t('El EPC debe ser hexadecimal (de 8 a 64 caracteres).'));
      const [l] = await ctx.tx<{ id: string; epc: string | null }[]>`SELECT id, epc FROM wms.lpn WHERE warehouse_id = ${w.id} AND code = ${i.lpnCode} FOR UPDATE`;
      if (!l) throw missing(t('No encontré el LPN "{lpnCode}".', { lpnCode: i.lpnCode }));
      await ctx.tx`UPDATE wms.lpn SET epc = ${epc} WHERE id = ${l.id}`;
      await ctx.audit('lpn.epc_set', 'lpn', l.id, { epc: l.epc }, { epc });
      return { lpnCode: i.lpnCode, epc };
    },
  });

  // ---------------- Comandos internos del equipo (permiso device.io) ----------------

  r.command({
    name: 'device.event',
    description: m('Un equipo reporta un evento del contrato (escaneo, peso, RFID, desvío, luz, voz, robot…). Solo lo usa la ruta POST /api/devices/events.'),
    permission: 'device.io',
    input: DeviceEvent,
    async handler(ctx, ev) {
      const d = await actorDevice(ctx);
      if (ev.deviceCode !== d.code) throw forbidden(t('El evento es de otro equipo.'));
      let result: unknown;
      switch (ev.type) {
        case 'heartbeat':
          await ctx.tx`INSERT INTO wms.device_presence (device_id, org_id, info) VALUES (${d.id}, ${ctx.orgId}, ${ctx.tx.json((ev.info ?? {}) as never)})
                       ON CONFLICT (device_id) DO UPDATE SET info = EXCLUDED.info, last_seen_at = now()`;
          result = { ok: true };
          break;
        case 'scan': result = await onScan(ctx, d, ev); break;
        case 'weight': result = await onWeight(ctx, d, ev); break;
        case 'rfid_read': result = await onRfid(ctx, d, ev); break;
        case 'divert_confirm': result = await onDivertConfirm(ctx, d, ev); break;
        case 'light_ack': result = await onLightAck(ctx, d, ev); break;
        case 'voice_confirm': result = await onVoiceConfirm(ctx, d, ev); break;
        case 'robot_state': result = await onRobotState(ctx, d, ev); break;
        case 'command_result':
          result = await ackCommand(ctx, await handledDeviceIds(ctx, d.gateway_id ?? d.id), ev.commandId, ev.ok, ev.reason);
          break;
      }
      // La bitácora guarda el resultado resumido (sin la lista completa de EPCs).
      const detail = ev.type === 'rfid_read' ? { reads: ev.epcs.length } : { ...ev, id: undefined, deviceCode: undefined };
      await journal(ctx.tx, ctx.orgId, { deviceId: d.id, direction: 'in', kind: ev.type, messageId: ev.id, status: 'ok',
        detail: { event: detail, result: summarize(result) }, commandLogId: ctx.commandLogId });
      return result;
    },
  });

  r.command({
    name: 'device.commands_take',
    description: m('El equipo (o su gateway) recoge sus órdenes pendientes; quedan como enviadas. Solo lo usa la ruta GET /api/devices/commands.'),
    permission: 'device.io',
    input: z.object({ limit: z.number().int().min(1).max(100).default(50) }),
    async handler(ctx, i) {
      const d = await actorDevice(ctx);
      const ids = await handledDeviceIds(ctx, d.id);
      // Se reenvía una orden enviada que nadie confirmó en 20 s (el gateway pudo reiniciarse);
      // el equipo reconoce el mismo id y no la hace dos veces.
      const rows = await ctx.tx<{ id: string; device_id: string; type: string; body: Record<string, unknown>; attempts: number }[]>`
        UPDATE wms.device_command SET status = 'sent', sent_at = now(), attempts = attempts + 1
        WHERE id IN (
          SELECT id FROM wms.device_command
          WHERE device_id = ANY(${ids}) AND expires_at > now()
            AND (status = 'queued' OR (status = 'sent' AND sent_at < now() - interval '20 seconds'))
          ORDER BY created_at LIMIT ${i.limit} FOR UPDATE SKIP LOCKED)
        RETURNING id, device_id, type, body, attempts`;
      rows.sort((a, b) => String(a.body.at).localeCompare(String(b.body.at)));
      for (const c of rows) {
        await journal(ctx.tx, ctx.orgId, { deviceId: c.device_id, direction: 'out', kind: c.type, messageId: c.id, status: 'sent',
          detail: { attempt: c.attempts }, commandLogId: ctx.commandLogId });
      }
      return { commands: rows.map((c) => c.body) };
    },
  });

  r.command({
    name: 'device.command_ack',
    description: m('El equipo confirma (ok) o rechaza (con motivo) una orden. Solo lo usa la ruta POST /api/devices/commands/:id/ack.'),
    permission: 'device.io',
    input: z.object({ commandId: z.string().uuid(), ok: z.boolean(), reason: z.string().max(200).optional() }),
    async handler(ctx, i) {
      const d = await actorDevice(ctx);
      return ackCommand(ctx, await handledDeviceIds(ctx, d.id), i.commandId, i.ok, i.reason);
    },
  });

  r.command({
    name: 'device.say',
    description: m('Manda un mensaje hablado al operador por el sistema de voz (por ejemplo el motivo de un error). Solo lo usa la ruta de eventos.'),
    permission: 'device.io',
    input: z.object({ operator: z.string().max(64), text: z.string().min(1).max(500) }),
    async handler(ctx, i) {
      const d = await actorDevice(ctx);
      if (d.kind !== 'voice') throw invalid(t('Solo un equipo de voz habla.'));
      return { commandId: await enqueueCommand(ctx, d, { type: 'speak', operator: i.operator, text: i.text }) };
    },
  });

  // ---------------- Consultas ----------------

  r.query({
    name: 'view.devices',
    description: m('Equipos registrados con su estado, última señal, último peso, órdenes pendientes y excepciones abiertas. Nunca muestra tokens.'),
    permission: 'device.view',
    input: z.object({ warehouseCode: z.string().optional(), includeArchived: z.boolean().default(false) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT d.id, d.code, d.name, d.kind, d.protocol, d.config, d.status, d.archived_at, d.created_at, d.updated_at,
               w.code AS warehouse_code, u.username AS assigned_username, st.code AS station_code, g.code AS gateway_code,
               p.last_seen_at, p.info, p.weight_grams::float, p.weight_stable, p.weight_at,
               (d.prev_token_valid_until > now()) AS previous_token_active,
               (SELECT count(*)::int FROM wms.device_command c WHERE c.device_id = d.id AND c.status IN ('queued','sent')) AS pending_commands,
               (SELECT count(*)::int FROM wms.device_exception e WHERE e.device_id = d.id AND e.status = 'open') AS open_exceptions
        FROM wms.device d JOIN wms.warehouse w ON w.id = d.warehouse_id
        LEFT JOIN wms.app_user u ON u.id = d.assigned_user_id LEFT JOIN wms.location st ON st.id = d.station_location_id
        LEFT JOIN wms.device g ON g.id = d.gateway_id LEFT JOIN wms.device_presence p ON p.device_id = d.id
        WHERE d.org_id = ${ctx.orgId}
          AND (${i.warehouseCode ?? null}::text IS NULL OR w.code = ${i.warehouseCode ?? null})
          AND (${ctx.actor.scope.allWarehouses} OR d.warehouse_id = ANY(${ctx.actor.scope.warehouseIds}))
          AND (${i.includeArchived} OR d.archived_at IS NULL)
        ORDER BY w.code, d.code`;
    },
  });

  r.query({
    name: 'view.device_activity',
    description: m('Bitácora de equipos: cada evento recibido y cada orden (en cola, enviada, confirmada, vencida), con su resultado. La más reciente primero.'),
    permission: 'device.view',
    input: z.object({
      code: z.string().optional(), warehouseCode: z.string().optional(),
      beforeId: z.number().int().positive().optional(), limit: z.number().int().min(1).max(1000).default(200),
    }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT j.id, j.created_at, d.code AS device_code, d.kind AS device_kind, j.direction, j.kind, j.message_id, j.status, j.detail
        FROM wms.device_journal j LEFT JOIN wms.device d ON d.id = j.device_id LEFT JOIN wms.warehouse w ON w.id = d.warehouse_id
        WHERE j.org_id = ${ctx.orgId}
          AND (${i.code ?? null}::text IS NULL OR d.code = ${i.code ?? null})
          AND (${i.warehouseCode ?? null}::text IS NULL OR w.code = ${i.warehouseCode ?? null})
          AND (${ctx.actor.scope.allWarehouses} OR d.warehouse_id = ANY(${ctx.actor.scope.warehouseIds}))
          AND (${i.beforeId ?? null}::bigint IS NULL OR j.id < ${i.beforeId ?? null})
        ORDER BY j.id DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.device_command',
    description: m('Estado de una orden a un equipo (en cola, enviada, confirmada, fallida, vencida) y su motivo.'),
    permission: 'device.view',
    input: z.object({ id: z.string().uuid() }),
    async handler(ctx, i) {
      const [c] = await ctx.db`
        SELECT c.id, c.type, c.status, c.attempts, c.result_ok, c.result_reason, c.created_at, c.sent_at, c.done_at, c.expires_at,
               d.code AS device_code, c.reference
        FROM wms.device_command c JOIN wms.device d ON d.id = c.device_id WHERE c.id = ${i.id} AND c.org_id = ${ctx.orgId}`;
      if (!c) throw missing(t('No encontré la orden.'));
      return c;
    },
  });

  r.query({
    name: 'view.device_exceptions',
    description: m('Excepciones de equipos para atender: desvíos fallidos en el sorter, órdenes sin confirmar, robots con error.'),
    permission: 'device.view',
    input: z.object({ warehouseCode: z.string(), status: z.enum(['open', 'resolved', 'all']).default('open'), limit: z.number().int().max(1000).default(200) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT e.id, e.kind, e.message, e.detail, e.status, e.resolution, e.resolved_at, e.created_at, d.code AS device_code
        FROM wms.device_exception e JOIN wms.warehouse w ON w.id = e.warehouse_id LEFT JOIN wms.device d ON d.id = e.device_id
        WHERE e.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} AND (${i.status} = 'all' OR e.status = ${i.status})
        ORDER BY e.created_at DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.station_weight',
    description: m('Último peso de una báscula (por ejemplo la de la mesa de empaque o de la recepción por peso), en kg, y si estaba estable.'),
    input: z.object({ warehouseCode: z.string(), deviceCode: z.string(), maxAgeSeconds: z.number().int().min(1).max(3600).default(30) }),
    async handler(ctx, i) {
      const [row] = await ctx.db<{ kg: number | null; stable: boolean | null; at: Date | null; fresh: boolean }[]>`
        SELECT p.weight_grams::float / 1000 AS kg, p.weight_stable AS stable, p.weight_at AS at,
               coalesce(p.weight_at > now() - make_interval(secs => ${i.maxAgeSeconds}), false) AS fresh
        FROM wms.device d JOIN wms.warehouse w ON w.id = d.warehouse_id LEFT JOIN wms.device_presence p ON p.device_id = d.id
        WHERE d.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} AND d.code = ${i.deviceCode} AND d.kind = 'scale' AND d.archived_at IS NULL`;
      if (!row) throw missing(t('No encontré la báscula "{deviceCode}".', { deviceCode: i.deviceCode }));
      return row;
    },
  });

  r.query({
    name: 'me.device_input',
    description: m('Lo que tus equipos (escáner de anillo, báscula, lector RFID) le mandaron a tu pistola en los últimos minutos, después del último id que ya viste.'),
    input: z.object({ afterId: z.number().int().min(0).default(0), limit: z.number().int().min(1).max(200).default(50) }),
    async handler(ctx, i) {
      if (ctx.actor.kind !== 'user' || !ctx.actor.id) return [];
      return readOperatorInput(ctx.db, ctx.actor.id, i.afterId, i.limit);
    },
  });

  // ---------------- Trabajo en segundo plano ----------------
  // Cada pocos segundos: vencer órdenes sin confirmar y mandar tareas a los robots.
  // Solo se ejecuta el comando en las organizaciones que tienen algo que hacer.
  registerPeriodic('device-expire', 5_000, async ({ sql, bus }) => {
    const orgs = await sql<{ org_id: string }[]>`
      SELECT DISTINCT org_id FROM wms.device_command WHERE status IN ('queued','sent') AND expires_at < now() LIMIT 100`;
    for (const o of orgs) await bus.execute(systemActor(o.org_id), 'device.expire_commands', {});
  });
  registerPeriodic('device-robots', 3_000, async ({ sql, bus }) => {
    const orgs = await sql<{ org_id: string }[]>`
      SELECT DISTINCT t.org_id FROM wms.task t
      WHERE t.status = 'open' AND t.assigned_to IS NULL AND t.kind IN ('putaway','replenish','move') AND NOT (t.payload ? 'robotChecked')
        AND EXISTS (SELECT 1 FROM wms.device d WHERE d.org_id = t.org_id AND d.warehouse_id = t.warehouse_id
                    AND d.kind = 'robot_fleet' AND d.status = 'active' AND d.archived_at IS NULL)
      LIMIT 100`;
    for (const o of orgs) await bus.execute(systemActor(o.org_id), 'device.dispatch_robots', {});
  });
}

/** Lo que le llegó a la pistola de un operador (últimos 10 minutos, después de afterId). */
export function readOperatorInput(db: import('../db/client.js').Db, userId: string, afterId: number, limit = 50) {
  return db<{ id: number; kind: string; data: Record<string, unknown>; created_at: Date; device_code: string }[]>`
    SELECT i.id::int AS id, i.kind, i.data, i.created_at, d.code AS device_code
    FROM wms.device_input i JOIN wms.device d ON d.id = i.device_id
    WHERE i.user_id = ${userId} AND i.id > ${afterId} AND i.created_at > now() - interval '10 minutes'
    ORDER BY i.id LIMIT ${limit}`;
}

/** Resumen corto de un resultado para la bitácora (sin listas enormes). */
function summarize(result: unknown): unknown {
  const s = JSON.stringify(result ?? null);
  return s.length <= 4000 ? result ?? null : { truncated: true, preview: s.slice(0, 1000) };
}
