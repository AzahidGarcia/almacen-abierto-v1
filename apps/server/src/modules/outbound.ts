// Salidas: pedidos, asignación (FIFO/FEFO/LIFO), olas, surtido discreto,
// por lote o por zona, faltantes, empaque, embarque, devoluciones y etiquetas.
//
// registerOutbound lo llama modules/index.ts. La asignación y las tareas de
// surtido compartidas viven en modules/outbound-core.ts; el surtido en
// piso, en modules/picking.ts.
import { connect } from 'node:net';
import { z } from 'zod';
import { motivoBloqueo, salidaPermitida } from '../core/ambiente.js';
import { renderZplSvg, validateZpl } from '../labels/zpl.js';
import type { Registry } from '../core/registry.js';
import { REQUIRE_PACKING, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { assertScope } from '../core/authz.js';
import { applyMovement } from '../core/inventory.js';
import { settle } from '../core/settle.js';
import type { CommandContext } from '../core/types.js';
import { customFieldsInput, saveCustomFields } from '../core/custom-fields.js';
import { defaultOwner, ensureLot, itemByCode, locationByCode, ownerByCode, warehouseByCode } from './lookup.js';
import { assertVasDoneForContainer } from './vas.js';
import { assertCanWork, loadTask } from './tasks.js';
import {
  OVER_PICK_TOLERANCE_PCT, PICK_METHODS, type PickMethod, type PickResult, allocateOrder, assertZoneTurn, createPickTasks, distributePicked,
  PACK_SCAN_EACH, PACK_WEIGHT_CHECK, expectedWeight, PACK_WEIGHT_TOLERANCE_PCT, keepOverPick, loadOrder, maybeCompleteWave, packIntoTote, packUnits,
  replenishForWave, shortTask, swapLot, unwindOrder, waveSummary, yesNo,
} from './outbound-core.js';
import { checkContainerOnClose, placeOnPallet, registerPacking } from './packing.js';
import { printOnPackClose, queueDivert, queueLabelPrint } from './devices-core.js';
import { registerPicking } from './picking.js';
import { m, t, textoEtiqueta } from '../idiomas/index.js';

// Se reexportan para los módulos que ya los importaban desde aquí.
export { allocateOrder, refreshOrderStatus } from './outbound-core.js';

const code = z.string().trim().min(1).max(64);
const text = z.string().trim().max(200).optional();
// Dirección de entrega con campos conocidos: así la plantilla de Excel trae una columna por dato.
const shipToSchema = z.object({
  name: text, contact: text, phone: text, street: text, city: text, state: text, postalCode: text, country: text, reference: text,
});


/** ZPL básico para una caja: pedido, destino y código de barras del contenedor. */
export function containerZpl(p: { containerCode: string; orderNumber: string; shipTo: Record<string, unknown>; warehouse: string; boxNo?: string }) {
  // Quitamos caracteres de control de ZPL para que un dato no pueda inyectar comandos.
  const clean = (v: unknown) => String(v ?? '').replace(/[\^~\\]/g, ' ').slice(0, 60);
  return [
    '^XA', '^CI28', '^PW812', '^LL1218',
    `^FO40,40^A0N,40,40^FD${clean(p.warehouse)}^FS`,
    `^FO40,100^A0N,30,30^FD${clean(textoEtiqueta(() => t('Pedido: {number}', { number: p.orderNumber })))}^FS`,
    `^FO40,160^A0N,34,34^FD${clean(p.shipTo.name)}^FS`,
    `^FO40,205^A0N,28,28^FD${clean(p.shipTo.street)}^FS`,
    `^FO40,240^A0N,28,28^FD${clean(p.shipTo.city)} ${clean(p.shipTo.state)} ${clean(p.shipTo.postalCode)}^FS`,
    `^FO40,320^BY3^BCN,180,Y,N,N^FD${clean(p.containerCode)}^FS`,
    p.boxNo ? `^FO40,560^A0N,40,40^FD${clean(textoEtiqueta(() => t('Caja {number}', { number: p.boxNo })))}^FS` : '',
    '^XZ',
  ].filter(Boolean).join('\n');
}

export function registerOutbound(r: Registry) {
  const orderLine = z.object({
    lineNo: z.coerce.number().int().positive().optional(), sku: code, qty: z.coerce.number().positive(), lotCode: code.optional(),
    customFields: customFieldsInput('order_line'),
  });

  r.command({
    name: 'order.create',
    description: m('Registra un pedido de salida.'),
    input: z.object({
      warehouseCode: code, orderNumber: code, ownerCode: code.optional(), customerCode: code.optional(), carrierCode: code.optional(),
      shipTo: shipToSchema.default({}), priority: z.coerce.number().int().min(1).max(99).default(50),
      requestedShipDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), lines: z.array(orderLine).min(1).max(5000),
      customFields: customFieldsInput('order'),
    }),
    importable: { entity: 'order', order: 70, label: m('Pedidos de salida') },
    async scope(i, ctx) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id, ownerId: owner.id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      const partner = async (kind: string, c?: string) => {
        if (!c) return null;
        const [p] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = ${kind} AND code = ${c}`;
        if (!p) throw missing(kind === 'customer' ? t('No encontré el cliente "{code}".', { code: c }) : t('No encontré el transportista "{code}".', { code: c }));
        return p.id;
      };
      const [o] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.outbound_order (org_id, warehouse_id, owner_id, order_number, customer_id, carrier_id, ship_to, priority,
                                        requested_ship_date, source_message_id, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${owner.id}, ${i.orderNumber}, ${await partner('customer', i.customerCode)},
                ${await partner('carrier', i.carrierCode)}, ${ctx.tx.json(i.shipTo as never)}, ${i.priority},
                ${i.requestedShipDate ?? null}, ${ctx.sourceMessageId ?? null}, ${ctx.actor.id})
        RETURNING id`;
      let n = 0;
      for (const line of i.lines) {
        n += 1;
        const item = await itemByCode(ctx.tx, ctx.orgId, line.sku, owner.id);
        const [ol] = await ctx.tx<{ id: string }[]>`INSERT INTO wms.order_line (org_id, order_id, line_no, item_id, qty, lot_code)
                     VALUES (${ctx.orgId}, ${o!.id}, ${line.lineNo ?? n}, ${item.id}, ${line.qty * item.factor}, ${line.lotCode ?? null}) RETURNING id`;
        await saveCustomFields(ctx, 'order_line', ol!.id, line.customFields, { creating: true });
      }
      await saveCustomFields(ctx, 'order', o!.id, i.customFields, { creating: true });
      await ctx.audit('order.create', 'outbound_order', o!.id, null, { orderNumber: i.orderNumber, lines: i.lines.length });
      await ctx.emit('order.created', { orderId: o!.id, orderNumber: i.orderNumber });
      return { id: o!.id, orderNumber: i.orderNumber };
    },
  });

  r.command({
    name: 'order.allocate',
    description: m('Reserva inventario para un pedido según la estrategia configurada.'),
    input: z.object({ orderId: z.string().uuid() }),
    async scope(i, ctx) {
      const o = await loadOrder(ctx, i.orderId, false);
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      return allocateOrder(ctx, i.orderId);
    },
  });

  r.command({
    name: 'order.cancel',
    description: m('Cancela un pedido no embarcado: libera reservas y tareas; lo ya surtido regresa a su ubicación con tareas de reacomodo.'),
    input: z.object({ orderId: z.string().uuid(), reason: z.string().trim().min(3) }),
    async scope(i, ctx) {
      const o = await loadOrder(ctx, i.orderId, false);
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      const o = await loadOrder(ctx, i.orderId);
      if (o.status === 'shipped' || o.status === 'cancelled') throw conflict(t('El pedido ya está {status}.', { status: o.status }));
      // Desarma todo: reservas, su parte de las tareas abiertas, lo surtido (con tarea de reacomodo) y sus cajas.
      const out = await unwindOrder(ctx, o.id, t('Pedido cancelado: {reason}', { reason: i.reason }));
      await ctx.tx`UPDATE wms.outbound_order SET status = 'cancelled', updated_by = ${ctx.actor.id} WHERE id = ${o.id}`;
      await ctx.audit('order.cancel', 'outbound_order', o.id, null, { ...i, ...out });
      await ctx.emit('order.cancelled', { orderId: o.id, orderNumber: o.order_number });
      await maybeCompleteWave(ctx, o.wave_id);
      return { orderId: o.id, ...out };
    },
  });

  r.command({
    name: 'wave.plan',
    description: m('Agrupa pedidos abiertos en una ola según criterios o una plantilla de ola. Para ver antes qué saldría, usa wave.preview.'),
    input: z.object({
      warehouseCode: code, templateCode: code.optional(), stagingLocationCode: code.optional(),
      pickMethod: z.enum(PICK_METHODS).optional(),
      orderNumbers: z.array(code).optional(), ownerCode: code.optional(), customerCode: code.optional(), carrierCode: code.optional(),
      shipBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), maxOrders: z.number().int().min(1).max(5000).optional(),
      maxPriority: z.number().int().min(1).max(99).optional(),
      cutoffTime: z.string().regex(/^\d{2}:\d{2}$/, m('Usa la hora como HH:MM')).optional(),
      clusterSize: z.number().int().min(1).max(50).optional(), replenishFirst: z.boolean().optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      // La plantilla da los valores; lo que venga en la entrada los sustituye.
      type Tpl = { id: string; pick_method: PickMethod; staging_code: string; owner_code: string | null; customer_code: string | null; carrier_code: string | null;
        max_orders: number; max_priority: number | null; ship_within_days: number | null; cutoff: string | null; cluster_size: number; replenish_first: boolean };
      let tpl: Tpl | undefined;
      if (i.templateCode) {
        [tpl] = await ctx.tx<Tpl[]>`
          SELECT t.id, t.pick_method, l.code AS staging_code, ow.code AS owner_code, cu.code AS customer_code, ca.code AS carrier_code,
                 t.max_orders, t.max_priority, t.ship_within_days, to_char(t.cutoff_time, 'HH24:MI') AS cutoff, t.cluster_size, t.replenish_first
          FROM wms.wave_template t JOIN wms.location l ON l.id = t.staging_location_id LEFT JOIN wms.owner ow ON ow.id = t.owner_id
          LEFT JOIN wms.partner cu ON cu.id = t.customer_id LEFT JOIN wms.partner ca ON ca.id = t.carrier_id
          WHERE t.warehouse_id = ${w.id} AND t.code = ${i.templateCode} AND t.archived_at IS NULL`;
        if (!tpl) throw missing(t('No encontré la plantilla de ola "{templateCode}".', { templateCode: i.templateCode }));
      }
      const stagingCode = i.stagingLocationCode ?? tpl?.staging_code;
      if (!stagingCode) throw invalid(t('Indica la ubicación de preparación o una plantilla de ola.'));
      const staging = await locationByCode(ctx.tx, w.id, stagingCode);
      if (!['staging', 'shipping'].includes(staging.role)) throw invalid(t('{code} no es una ubicación de preparación o embarque.', { code: staging.code }));
      const c = {
        method: i.pickMethod ?? tpl?.pick_method ?? 'discrete',
        ownerCode: i.ownerCode ?? tpl?.owner_code ?? null, customerCode: i.customerCode ?? tpl?.customer_code ?? null,
        carrierCode: i.carrierCode ?? tpl?.carrier_code ?? null, maxOrders: i.maxOrders ?? tpl?.max_orders ?? 100,
        maxPriority: i.maxPriority ?? tpl?.max_priority ?? null, shipWithinDays: tpl?.ship_within_days ?? null,
        cutoff: i.cutoffTime ?? tpl?.cutoff ?? null, clusterSize: i.clusterSize ?? tpl?.cluster_size ?? 6,
        replenishFirst: i.replenishFirst ?? tpl?.replenish_first ?? false,
      };
      const orders = await ctx.tx<{ id: string; order_number: string; lines: number; units: number }[]>`
        SELECT o.id, o.order_number, count(l.id)::int AS lines, sum(l.qty)::float AS units
        FROM wms.outbound_order o JOIN wms.order_line l ON l.order_id = o.id
        LEFT JOIN wms.owner ow ON ow.id = o.owner_id LEFT JOIN wms.partner c ON c.id = o.carrier_id LEFT JOIN wms.partner cu ON cu.id = o.customer_id
        WHERE o.warehouse_id = ${w.id} AND o.status IN ('open','partially_allocated','allocated') AND o.wave_id IS NULL
          AND o.released_at IS NULL -- los liberados sin ola ya tienen sus tareas
          AND (${i.orderNumbers ?? null}::text[] IS NULL OR o.order_number = ANY(${i.orderNumbers ?? null}::text[]))
          AND (${c.ownerCode}::text IS NULL OR ow.code = ${c.ownerCode})
          AND (${c.customerCode}::text IS NULL OR cu.code = ${c.customerCode})
          AND (${c.carrierCode}::text IS NULL OR c.code = ${c.carrierCode})
          AND (${ctx.actor.scope.allOwners} OR o.owner_id = ANY(${ctx.actor.scope.ownerIds})) -- solo pedidos de sus dueños
          AND (${i.shipBy ?? null}::date IS NULL OR o.requested_ship_date <= ${i.shipBy ?? null}::date)
          AND (${c.maxPriority}::int IS NULL OR o.priority <= ${c.maxPriority}::int)
          AND (${c.shipWithinDays}::int IS NULL OR o.requested_ship_date IS NULL OR o.requested_ship_date <= current_date + ${c.shipWithinDays}::int)
          -- Corte: lo que llegó después de la hora de corte de hoy (hora del almacén) va a la siguiente ola.
          AND (${c.cutoff}::time IS NULL OR o.created_at <= ((now() AT TIME ZONE ${w.timezone})::date + ${c.cutoff}::time) AT TIME ZONE ${w.timezone})
        GROUP BY o.id ORDER BY o.priority, o.requested_ship_date NULLS LAST, o.created_at LIMIT ${c.maxOrders}`;
      if (!orders.length) throw invalid(t('No hay pedidos que cumplan esos criterios.'));
      const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.wave_number_seq')::int AS n`;
      const number = `OLA-${String(seq!.n).padStart(5, '0')}`;
      const [wave] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.wave (org_id, warehouse_id, wave_number, pick_method, staging_location_id, criteria, template_id, cluster_size, replenish_first, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${number}, ${c.method}, ${staging.id}, ${ctx.tx.json({ ...i, ...c } as never)}, ${tpl?.id ?? null},
                ${c.clusterSize}, ${c.replenishFirst}, ${ctx.actor.id}) RETURNING id`;
      await ctx.tx`UPDATE wms.outbound_order SET wave_id = ${wave!.id} WHERE id = ANY(${orders.map((o) => o.id)})`;
      await ctx.audit('wave.plan', 'wave', wave!.id, null, { number, orders: orders.length, template: i.templateCode ?? null });
      return {
        waveId: wave!.id, waveNumber: number, pickMethod: c.method, orders: orders.length, lines: orders.reduce((s, o) => s + o.lines, 0),
        units: orders.reduce((s, o) => s + o.units, 0), orderNumbers: orders.map((o) => o.order_number),
      };
    },
  });

  r.command({
    name: 'wave.release',
    description: m('Libera una ola: asigna inventario y crea las tareas de surtido en orden de recorrido. Si la ola pide reabasto previo, primero crea las tareas de reabasto y espera a que se terminen.'),
    input: z.object({ waveId: z.string().uuid(), ignoreReplenishment: z.boolean().default(false) }),
    async scope(i, ctx) {
      const [w] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.wave WHERE id = ${i.waveId} AND org_id = ${ctx.orgId}`;
      if (!w) throw missing(t('No encontré la ola.'));
      return { warehouseId: w.warehouse_id };
    },
    async handler(ctx, i) {
      const [wave] = await ctx.tx<{ id: string; warehouse_id: string; status: string; pick_method: PickMethod; staging_location_id: string; wave_number: string;
        cluster_size: number; replenish_first: boolean }[]>`
        SELECT * FROM wms.wave WHERE id = ${i.waveId} FOR UPDATE`;
      if (!['planned', 'replenishing'].includes(wave!.status)) throw conflict(t('La ola está {status}.', { status: wave!.status }));
      const orders = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.outbound_order WHERE wave_id = ${wave!.id} AND status <> 'cancelled' ORDER BY priority, created_at`;
      // Reabasto previo: si el slot de surtido no alcanza para la ola, primero se reabastece.
      if (wave!.replenish_first && !i.ignoreReplenishment) {
        if (wave!.status === 'planned') {
          const rep = await replenishForWave(ctx, wave!, orders.map((o) => o.id));
          if (rep.waveTasks > 0) {
            await ctx.tx`UPDATE wms.wave SET status = 'replenishing' WHERE id = ${wave!.id}`;
            await ctx.audit('wave.release', 'wave', wave!.id, null, { replenishing: rep });
            return { waveId: wave!.id, status: 'replenishing', replenishTasks: rep.waveTasks, belowMinTasks: rep.belowMinTasks, orders: orders.length, tasks: 0, ordersWithShortage: [] };
          }
        } else {
          const [open] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.task WHERE group_id = ${wave!.id} AND kind = 'replenish' AND status IN ('open','assigned','in_progress')`;
          if ((open?.n ?? 0) > 0) throw conflict(t('La ola espera {n} tareas de reabasto. Termínalas, o libera sin esperar el reabasto.', { n: open!.n }));
        }
      }
      const short: { orderId: string; lines: number }[] = [];
      for (const o of orders) {
        const res = await allocateOrder(ctx, o.id);
        if (res.shortLines.length) short.push({ orderId: o.id, lines: res.shortLines.length });
      }
      const tasks = await createPickTasks(ctx, {
        warehouseId: wave!.warehouse_id, waveId: wave!.id, method: wave!.pick_method, stagingLocationId: wave!.staging_location_id,
        orderIds: orders.map((o) => o.id), clusterSize: wave!.cluster_size,
      });
      await ctx.tx`UPDATE wms.wave SET status = 'released', released_at = now() WHERE id = ${wave!.id}`;
      const summary = await waveSummary(ctx.tx, wave!.id);
      await ctx.audit('wave.release', 'wave', wave!.id, null, { orders: orders.length, tasks, short });
      await ctx.emit('wave.released', { waveId: wave!.id, waveNumber: wave!.wave_number, tasks });
      return { waveId: wave!.id, status: 'released', orders: orders.length, tasks, ordersWithShortage: short, ...summary };
    },
  });

  const pickInput = z.object({
    taskId: z.string().uuid(), locationCode: code, sku: code, qty: z.coerce.number().positive(),
    lotCode: code.optional(), serial: code.optional(),
    // Surtir un lote fuera de rotación (FEFO/FIFO/FMFO): motivo obligatorio y permiso pick.rotation_override.
    rotationOverrideReason: z.string().trim().min(5).max(300).optional(),
    // Peso real en kg de lo surtido (artículos de peso variable); lo valida applyMovement.
    actualWeightKg: z.coerce.number().positive().optional(),
    // Cluster y relevo: contenedor donde se pone la pieza (si se escanea, se valida).
    containerCode: code.optional(),
    // Para surtir de más dentro de la tolerancia hay que confirmarlo (evita dedazos).
    confirmOverPick: yesNo.default(false),
  });

  /** Lógica compartida de surtido: valida lo escaneado y mueve a preparación. */
  async function doPick(ctx: CommandContext, i: z.infer<typeof pickInput>): Promise<PickResult> {
    const taskRow = await loadTask(ctx, i.taskId);
    if (taskRow.kind !== 'pick') throw invalid(t('Esa tarea no es de surtido.'));
    assertCanWork(ctx, taskRow);
    await assertZoneTurn(ctx, taskRow);
    // Ubicación, artículo y asignación de la tarea se piden juntos (una ida y
    // vuelta); se revisan en el mismo orden de siempre, así que el mensaje de
    // error es el mismo.
    // (settle: un error del artículo se avisa hasta después de revisar la ubicación.)
    const [locR, itemR, allocR] = await Promise.all([
      settle(locationByCode(ctx.tx, taskRow.warehouse_id, i.locationCode)),
      settle(itemByCode(ctx.tx, ctx.orgId, i.sku)),
      // La asignación abierta de la tarea y, de su saldo, la serie y el LPN.
      settle(ctx.tx<{ balance_id: string; bal_id: string | null; serial: string | null; lpn_id: string | null }[]>`
        SELECT a.balance_id, b.id AS bal_id, b.serial, b.lpn_id FROM wms.allocation a LEFT JOIN wms.inventory_balance b ON b.id = a.balance_id
        WHERE a.pick_task_id = ${taskRow.id} AND a.status = 'open' LIMIT 1`.execute()),
    ]);
    if ('error' in locR) throw locR.error;
    const loc = locR.value;
    if (loc.id !== taskRow.from_location_id) {
      const [expected] = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.location WHERE id = ${taskRow.from_location_id}`;
      throw invalid(t('Escaneaste otra ubicación ({code}): ve a {code2}, que es la que indica la tarea.', { code: loc.code, code2: expected?.code }));
    }
    if ('error' in itemR) throw itemR.error;
    const item = itemR.value;
    if (item.id !== taskRow.item_id) {
      const [expected] = await ctx.tx<{ sku: string }[]>`SELECT sku FROM wms.item WHERE id = ${taskRow.item_id}`;
      throw invalid(t('Ese no es el artículo de la tarea: escaneaste {sku} y la tarea pide {sku2}.', { sku: item.sku, sku2: expected?.sku }));
    }
    const units = i.qty * item.factor;
    const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
    // Contenedor del pedido (cluster / relevo): la pieza va ahí y queda empacada.
    const tote = taskRow.payload.containerId ? { id: String(taskRow.payload.containerId), code: String(taskRow.payload.containerCode), cart: taskRow.payload.cart, position: taskRow.payload.position } : null;
    if (tote) {
      if (i.containerCode && i.containerCode !== tote.code) {
        throw invalid(tote.position ? t('Esa pieza va en el contenedor {code} (posición {position} del carrito {cart}).', { code: tote.code, position: tote.position, cart: tote.cart }) : t('Esa pieza va en el contenedor {code}.', { code: tote.code }));
      }
      const [c] = await ctx.tx<{ status: string }[]>`SELECT status FROM wms.container WHERE id = ${tote.id}`;
      if (c?.status !== 'open') throw conflict(t('El contenedor {code} ya no está abierto.', { code: tote.code }));
    }
    // Lote distinto al asignado: se acepta si cumple la estrategia y la vida útil; se pasa a una tarea nueva.
    if (taskRow.lot_id && i.lotCode) {
      const [lot] = await ctx.tx<{ lot_code: string }[]>`SELECT lot_code FROM wms.lot WHERE id = ${taskRow.lot_id}`;
      if (i.lotCode !== lot!.lot_code) {
        const newTaskId = await swapLot(ctx, taskRow, loc, lot!.lot_code, i.lotCode, Math.min(units, pending), i.rotationOverrideReason);
        const out = await doPick(ctx, { ...i, taskId: newTaskId });
        return { ...out, swappedToTaskId: newTaskId };
      }
    }
    // Sobre-surtido: solo dentro de la tolerancia y confirmado.
    let excess = 0;
    if (units > pending) {
      excess = units - pending;
      const sctx = { warehouseId: taskRow.warehouse_id, itemId: taskRow.item_id, ownerId: taskRow.owner_id };
      const pct = (await resolveSetting<number>(ctx.tx, ctx.orgId, OVER_PICK_TOLERANCE_PCT.key, sctx)).value;
      const allowed = ((taskRow.qty ?? 0) * pct) / 100;
      if (pct === 0) throw invalid(t('Solo faltan {pending} por surtir en esta tarea.', { pending }));
      if (excess > allowed + 1e-9) throw invalid(t('Solo faltan {pending} por surtir y la tolerancia de sobre-surtido es {allowed}: regresa el excedente a la ubicación.', { pending, allowed }));
      if (!i.confirmOverPick) throw invalid(t('Capturaste {units} y solo faltan {pending}. Si de verdad tomaste de más, confirma el sobre-surtido.', { units, pending }));
    }
    if ('error' in allocR) throw allocR.error;
    const [alloc] = allocR.value;
    const bal = alloc?.bal_id ? { serial: alloc.serial, lpn_id: alloc.lpn_id } : undefined;
    if (item.serial_controlled && i.serial !== bal?.serial) throw invalid(t('Escanea la serie {serial} indicada en la tarea.', { serial: bal?.serial ?? '' }));
    const pickNow = units - excess;
    const movementId = await applyMovement(ctx, {
      type: 'pick', itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: taskRow.lot_id, serial: bal?.serial ?? null,
      from: { locationId: loc.id, lpnId: bal?.lpn_id ?? null }, to: { locationId: taskRow.to_location_id! },
      qty: pickNow, consumeAllocated: true, reference: { kind: 'task', id: taskRow.id }, actualWeightKg: i.actualWeightKg ?? null,
    });
    const { orders, shares } = await distributePicked(ctx, taskRow.id, pickNow, taskRow.to_location_id!);
    if (tote) for (const s of shares) await packIntoTote(ctx, tote.id, s, taskRow.item_id!, taskRow.lot_id, bal?.serial ?? null);
    const done = taskRow.done_qty + pickNow >= (taskRow.qty ?? 0);
    await ctx.tx`UPDATE wms.task SET done_qty = done_qty + ${pickNow}, status = ${done ? 'done' : 'in_progress'}, started_at = coalesce(started_at, now()),
                 finished_at = ${done ? ctx.tx`now()` : null}, assigned_to = coalesce(assigned_to, ${ctx.actor.id}) WHERE id = ${taskRow.id}`;
    let overPick: PickResult['overPick'] = null;
    if (excess > 0) {
      const kept = await keepOverPick(ctx, taskRow, { locationId: loc.id, lpnId: bal?.lpn_id ?? null, balanceId: alloc?.balance_id ?? null }, excess, tote?.id ?? null);
      overPick = kept
        ? { excess, action: 'kept_in_order', message: t('El cliente acepta {excess} de más: van en el pedido.', { excess }) }
        : { excess, action: 'return_to_location', message: t('Regresa {excess} a {code}: el pedido no los lleva.', { excess, code: loc.code }) };
      await ctx.tx`UPDATE wms.task SET payload = payload || ${ctx.tx.json({ overPick })} WHERE id = ${taskRow.id}`;
      await ctx.audit('pick.over', 'task', taskRow.id, null, overPick);
    }
    // Relevo: al terminar la parte de esta zona, ¿a dónde pasa el contenedor?
    let passTo: string | null = null;
    if (done && taskRow.payload.method === 'zone_pass') {
      const [next] = await ctx.tx<{ zone: string }[]>`
        SELECT payload->>'zone' AS zone FROM wms.task WHERE kind = 'pick' AND status IN ('open','assigned','in_progress')
          AND payload->>'orderId' = ${String(taskRow.payload.orderId)} AND id <> ${taskRow.id}
        ORDER BY (payload->>'zoneSeq')::int LIMIT 1`;
      passTo = next?.zone ?? 'empaque';
    }
    return {
      movementId, done, remaining: Math.max(pending - pickNow, 0), orders, task: taskRow, overPick, passTo,
      putTo: tote ? { containerCode: tote.code, cart: (tote.cart as string | null) ?? null, position: (tote.position as number | null) ?? null } : null,
    };
  }

  r.command({
    name: 'pick.confirm',
    description: m('Confirma lo surtido escaneando ubicación y artículo; lo mueve a la zona de preparación. Acepta otro lote si cumple la estrategia y sobre-surtido dentro de la tolerancia.'),
    input: pickInput,
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const out = await doPick(ctx, i);
      await maybeCompleteWave(ctx, out.task.group_id);
      return {
        movementId: out.movementId, done: out.done, remaining: out.remaining, overPick: out.overPick, putTo: out.putTo,
        passTo: out.passTo, swappedToTaskId: out.swappedToTaskId ?? null,
      };
    },
  });

  r.command({
    name: 'pick.short',
    description: m('Reporta faltante en surtido: toma lo que hay, libera lo demás, pide conteo de la ubicación, busca otra ubicación y, si ya no hay, aplica la decisión ante faltante.'),
    input: z.object({ taskId: z.string().uuid(), locationCode: code, sku: code, foundQty: z.coerce.number().min(0), lotCode: code.optional(), reason: z.string().trim().min(3), actualWeightKg: z.coerce.number().positive().optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      let taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.kind !== 'pick') throw invalid(t('Esa tarea no es de surtido.'));
      assertCanWork(ctx, taskRow);
      const loc = await locationByCode(ctx.tx, taskRow.warehouse_id, i.locationCode);
      if (loc.id !== taskRow.from_location_id) throw invalid(t('Escaneaste otra ubicación: reporta el faltante en la ubicación que indica la tarea.'));
      if (i.foundQty > 0) await doPick(ctx, { taskId: i.taskId, locationCode: i.locationCode, sku: i.sku, qty: i.foundQty, lotCode: i.lotCode, confirmOverPick: false, actualWeightKg: i.actualWeightKg });
      taskRow = await loadTask(ctx, i.taskId);
      const missing = (taskRow.qty ?? 0) - taskRow.done_qty;
      if (missing <= 0) return { missing: 0 };
      const out = await shortTask(ctx, taskRow, missing, i.reason, { count: true });
      await ctx.audit('pick.short', 'task', taskRow.id, null, { ...i, ...out });
      await ctx.emit('pick.short', { taskId: taskRow.id, missing });
      return out;
    },
  });

  // Comandos de excepción de surtido, olas avanzadas y empaque (en sus propios archivos).
  registerPicking(r, doPick);
  registerPacking(r);

  // ---------------- Empaque ----------------
  r.command({
    name: 'pack.open',
    description: m('Abre una caja o tarima para empacar un pedido. Una caja puede ir encima de una tarima del mismo pedido.'),
    input: z.object({
      orderId: z.string().uuid(), containerCode: code.optional(), kind: z.enum(['box', 'pallet']).default('box'),
      cartonTypeCode: code.optional(), parentContainerCode: code.optional(),
    }),
    async scope(i, ctx) {
      const o = await loadOrder(ctx, i.orderId, false);
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      const o = await loadOrder(ctx, i.orderId);
      if (!['picking', 'picked', 'packed'].includes(o.status)) throw conflict(t('Primero hay que surtir el pedido.'));
      let codeValue = i.containerCode;
      if (!codeValue) {
        const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.container_number_seq')::int AS n`;
        codeValue = `${i.kind === 'pallet' ? 'TAR' : 'CTN'}-${String(seq!.n).padStart(7, '0')}`;
      }
      let cartonTypeId: string | null = null;
      if (i.cartonTypeCode) {
        const [ct] = await ctx.tx<{ id: string; kind: string }[]>`SELECT id, kind FROM wms.carton_type WHERE org_id = ${ctx.orgId} AND code = ${i.cartonTypeCode} AND archived_at IS NULL`;
        if (!ct) throw missing(t('No encontré el tipo de caja "{cartonTypeCode}".', { cartonTypeCode: i.cartonTypeCode }));
        cartonTypeId = ct.id;
      }
      if (i.parentContainerCode && i.kind === 'pallet') throw invalid(t('Una tarima no va encima de otra.'));
      const [c] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.container (org_id, warehouse_id, order_id, code, kind, carton_type_id, created_by)
        VALUES (${ctx.orgId}, ${o.warehouse_id}, ${o.id}, ${codeValue}, ${i.kind}, ${cartonTypeId}, ${ctx.actor.id}) RETURNING id`;
      // Encima de una tarima: mezcla de pedidos/clientes, cama y estiba (modules/packing.ts).
      const placed = i.parentContainerCode ? await placeOnPallet(ctx, c!.id, i.parentContainerCode) : null;
      return { containerId: c!.id, containerCode: codeValue, layer: placed?.layer ?? null, warnings: placed?.warnings ?? [] };
    },
  });

  r.command({
    name: 'pack.add',
    description: m('Mete a la caja lo escaneado; valida que sea del pedido y que ya esté surtido. Con empaque pieza por pieza, cada escaneo es una pieza.'),
    input: z.object({ containerId: z.string().uuid(), sku: code, qty: z.coerce.number().positive().default(1), lotCode: code.optional(), serial: code.optional() }),
    async scope(i, ctx) {
      const [c] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.container WHERE id = ${i.containerId} AND org_id = ${ctx.orgId}`;
      if (!c) throw missing(t('No encontré la caja.'));
      return { warehouseId: c.warehouse_id };
    },
    async handler(ctx, i) {
      const [c] = await ctx.tx<{ id: string; order_id: string; status: string; warehouse_id: string }[]>`
        SELECT id, order_id, status, warehouse_id FROM wms.container WHERE id = ${i.containerId} FOR UPDATE`;
      if (c!.status !== 'open') throw conflict(t('La caja ya está cerrada.'));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      // Empaque ciego pieza por pieza: no se teclean cantidades, se escanea cada pieza (o un empaque completo).
      const scanEach = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, PACK_SCAN_EACH.key, { warehouseId: c!.warehouse_id, itemId: item.id })).value;
      if (scanEach && i.qty !== 1) throw invalid(t('Empaque pieza por pieza: escanea cada pieza, sin capturar cantidad.'));
      let lotId: string | null = null;
      if (i.lotCode) lotId = (await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode)).id;
      const units = i.qty * item.factor;
      await packUnits(ctx, { containerId: c!.id, orderId: c!.order_id, item, units, lotId, serial: i.serial ?? null });
      return { packed: units };
    },
  });

  r.command({
    name: 'pack.close',
    description: m('Cierra la caja. Si se captura el peso, se compara contra el esperado (artículos + caja) con la tolerancia configurada.'),
    input: z.object({ containerId: z.string().uuid(), weightKg: z.coerce.number().positive().optional(), heightCm: z.coerce.number().positive().optional() }),
    async scope(i, ctx) {
      const [c] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.container WHERE id = ${i.containerId} AND org_id = ${ctx.orgId}`;
      if (!c) throw missing(t('No encontré la caja.'));
      return { warehouseId: c.warehouse_id };
    },
    async handler(ctx, i) {
      const [c] = await ctx.tx<{ id: string; code: string; status: string; warehouse_id: string; owner_id: string }[]>`
        SELECT c.id, c.code, c.status, c.warehouse_id, o.owner_id FROM wms.container c JOIN wms.outbound_order o ON o.id = c.order_id
        WHERE c.id = ${i.containerId} FOR UPDATE OF c`;
      if (c!.status !== 'open') throw conflict(t('La caja {code} no está abierta.', { code: c!.code }));
      // Servicios de valor agregado (etiquetado, regalo…): la caja no se cierra mientras falte alguno del pedido.
      // Esa revisión, el contenido y el peso esperado se piden juntos (una ida y vuelta);
      // los errores salen en el mismo orden de siempre: primero VAS, luego caja vacía.
      const [, [n], [kids], expected] = await Promise.all([
        assertVasDoneForContainer(ctx, c!.id),
        ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.container_line WHERE container_id = ${i.containerId} AND voided_at IS NULL`,
        ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.container WHERE parent_container_id = ${i.containerId} AND status <> 'cancelled'`,
        expectedWeight(ctx, c!.id),
      ]);
      if (!n?.n && !kids?.n) throw invalid(t('La caja está vacía.'));
      let warning: string | null = null;
      if (i.weightKg && expected != null) {
        const sctx = { warehouseId: c!.warehouse_id, ownerId: c!.owner_id };
        const check = (await resolveSetting<string>(ctx.tx, ctx.orgId, PACK_WEIGHT_CHECK.key, sctx)).value;
        const tol = (await resolveSetting<number>(ctx.tx, ctx.orgId, PACK_WEIGHT_TOLERANCE_PCT.key, sctx)).value;
        const diffPct = (Math.abs(i.weightKg - expected) / expected) * 100;
        if (check !== 'off' && diffPct > tol) {
          const msg = t('El peso de la caja ({weightKg} kg) no cuadra con el esperado ({expected} kg, tolerancia {tol}%). Revisa el contenido.', { weightKg: i.weightKg, expected, tol });
          if (check === 'block') throw conflict(msg, { expectedKg: expected, weighedKg: i.weightKg });
          warning = msg;
        }
      }
      // Peso y volumen contra la caja, artículos incompatibles; en tarimas, altura y peso contra sus límites (modules/packing.ts).
      const fit = await checkContainerOnClose(ctx, c!.id, { weightKg: i.weightKg ?? null, heightCm: i.heightCm ?? null });
      await ctx.tx`UPDATE wms.container SET status = 'closed', weight_kg = ${i.weightKg ?? null}, expected_weight_kg = ${expected},
                   height_cm = ${fit.heightCm} WHERE id = ${i.containerId}`;
      // Equipos externos (si la organización los tiene): etiqueta a la impresora y desvío en el sorter.
      const devices = await packCloseDevices(ctx, c!);
      return { containerId: i.containerId, expectedWeightKg: expected, heightCm: fit.heightCm, warning, warnings: fit.warnings, ...devices };
    },
  });

  // ---------------- Embarque ----------------
  r.command({
    name: 'shipment.ship',
    description: m('Embarca pedidos surtidos: saca el inventario del almacén y avisa por evento (por ejemplo EDI 945).'),
    input: z.object({
      orderIds: z.array(z.string().uuid()).min(1).max(500), carrierCode: code.optional(), trackingNumber: z.string().max(100).optional(),
      allowPartial: z.boolean().default(false),
    }),
    async scope(i, ctx) {
      const o = await loadOrder(ctx, i.orderIds[0]!, false);
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      const first = await loadOrder(ctx, i.orderIds[0]!, false);
      let carrierId: string | null = null;
      if (i.carrierCode) {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'carrier' AND code = ${i.carrierCode}`;
        if (!c) throw missing(t('No encontré el transportista "{carrierCode}".', { carrierCode: i.carrierCode }));
        carrierId = c.id;
      }
      const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.shipment_number_seq')::int AS n`;
      const number = `EMB-${String(seq!.n).padStart(6, '0')}`;
      const [ship] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.shipment (org_id, warehouse_id, shipment_number, carrier_id, tracking_number, status, shipped_at, created_by)
        VALUES (${ctx.orgId}, ${first.warehouse_id}, ${number}, ${carrierId}, ${i.trackingNumber ?? null}, 'shipped', now(), ${ctx.actor.id}) RETURNING id`;
      const shipped: unknown[] = [];
      for (const orderId of i.orderIds) {
        const o = await loadOrder(ctx, orderId);
        assertScope(ctx.actor, { warehouseId: o.warehouse_id, ownerId: o.owner_id }); // cada pedido, no solo el primero
        if (o.warehouse_id !== first.warehouse_id) throw invalid(t('Todos los pedidos de un embarque deben ser del mismo almacén.'));
        if (!['picked', 'packed', 'picking'].includes(o.status)) throw conflict(t('El pedido {order_number} está {status}: no hay nada surtido para embarcar.', { order_number: o.order_number, status: o.status }));
        if (o.status === 'picking' && !i.allowPartial) throw conflict(t('El pedido {order_number} no está completo. Usa "embarque parcial" si así lo acordaron.', { order_number: o.order_number }));
        const needsPacking = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, REQUIRE_PACKING.key, { warehouseId: o.warehouse_id, ownerId: o.owner_id })).value;
        if (needsPacking) {
          const [p] = await ctx.tx<{ unpacked: number; open_boxes: number }[]>`
            SELECT (SELECT coalesce(sum(picked_qty - packed_qty),0)::float FROM wms.order_line WHERE order_id = ${o.id}) AS unpacked,
                   (SELECT count(*)::int FROM wms.container WHERE order_id = ${o.id} AND status = 'open') AS open_boxes`;
          if (p!.unpacked > 0 || p!.open_boxes > 0) throw conflict(t('El pedido {order_number} tiene producto sin empacar o cajas abiertas.', { order_number: o.order_number }));
        }
        const allocs = await ctx.tx<{ id: string; item_id: string; owner_id: string; lot_id: string | null; staged_location_id: string; picked_qty: number; shipped_qty: number; order_line_id: string; serial: string | null }[]>`
          SELECT a.id, ol.item_id, o.owner_id, a.lot_id, a.staged_location_id, a.picked_qty::float, a.shipped_qty::float, a.order_line_id, b.serial
          FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id JOIN wms.outbound_order o ON o.id = ol.order_id
          JOIN wms.inventory_balance b ON b.id = a.balance_id
          WHERE ol.order_id = ${o.id} AND a.picked_qty > a.shipped_qty AND a.status <> 'cancelled' FOR UPDATE OF a`;
        for (const a of allocs) {
          const qty = a.picked_qty - a.shipped_qty;
          await applyMovement(ctx, {
            type: 'ship', itemId: a.item_id, ownerId: a.owner_id, lotId: a.lot_id, serial: a.serial,
            from: { locationId: a.staged_location_id }, to: null, qty, reference: { kind: 'order', id: o.id },
          });
          await ctx.tx`UPDATE wms.allocation SET shipped_qty = picked_qty, status = 'shipped' WHERE id = ${a.id}`;
          await ctx.tx`UPDATE wms.order_line SET shipped_qty = shipped_qty + ${qty} WHERE id = ${a.order_line_id}`;
        }
        await ctx.tx`UPDATE wms.container SET status = 'shipped', shipment_id = ${ship!.id} WHERE order_id = ${o.id} AND status NOT IN ('shipped','cancelled')`;
        await ctx.tx`UPDATE wms.outbound_order SET status = 'shipped', shipped_at = now(), carrier_id = coalesce(${carrierId}, carrier_id) WHERE id = ${o.id}`;
        const lines = await ctx.tx`
          SELECT ol.line_no, it.sku, ol.qty::float AS ordered, ol.shipped_qty::float AS shipped,
                 (SELECT array_agg(DISTINCT lot.lot_code) FROM wms.allocation a2 JOIN wms.lot lot ON lot.id = a2.lot_id WHERE a2.order_line_id = ol.id) AS lots
          FROM wms.order_line ol JOIN wms.item it ON it.id = ol.item_id WHERE ol.order_id = ${o.id} ORDER BY ol.line_no`;
        shipped.push({ orderId: o.id, orderNumber: o.order_number, lines });
        await ctx.emit('order.shipped', { orderId: o.id, orderNumber: o.order_number, shipmentNumber: number, trackingNumber: i.trackingNumber ?? null, shipTo: o.ship_to, lines });
      }
      await ctx.audit('shipment.ship', 'shipment', ship!.id, null, { number, orders: i.orderIds.length });
      return { shipmentId: ship!.id, shipmentNumber: number, orders: shipped };
    },
  });

  // ---------------- Devoluciones ----------------
  r.command({
    name: 'return.receive',
    description: m('Recibe una devolución de cliente y decide su destino: reacomodar, cuarentena o dañado.'),
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, qty: z.coerce.number().positive(),
      disposition: z.enum(['restock', 'quarantine', 'damaged']), reason: z.string().trim().min(3),
      orderNumber: code.optional(), lotCode: code.optional(), expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), serial: code.optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      const lot = i.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode, i.expiryDate) : null;
      let orderId: string | null = null;
      if (i.orderNumber) {
        const [o] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.outbound_order WHERE org_id = ${ctx.orgId} AND order_number = ${i.orderNumber}`;
        orderId = o?.id ?? null;
      }
      const status = i.disposition === 'restock' ? 'available' : i.disposition === 'quarantine' ? 'quarantine' : 'damaged';
      const units = i.qty * item.factor;
      const movementId = await applyMovement(ctx, {
        type: 'return', itemId: item.id, ownerId: item.owner_id, lotId: lot?.id ?? null, serial: i.serial ?? null,
        to: { locationId: loc.id, status }, qty: units, reasonCode: i.disposition, note: i.reason,
        reference: orderId ? { kind: 'order', id: orderId } : null,
      });
      let putawayTaskId: string | null = null;
      if (i.disposition === 'restock' && loc.role === 'returns') {
        const [nueva] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.task (org_id, warehouse_id, kind, item_id, owner_id, lot_id, from_location_id, qty, payload, reference_kind, reference_id, created_by)
          VALUES (${ctx.orgId}, ${w.id}, 'putaway', ${item.id}, ${item.owner_id}, ${lot?.id ?? null}, ${loc.id}, ${units},
                  ${ctx.tx.json({ status: 'available', serial: i.serial ?? null, reason: t('Devolución para reacomodo') })}, 'return', ${orderId}, ${ctx.actor.id})
          RETURNING id`;
        putawayTaskId = nueva!.id;
      }
      await ctx.emit('return.received', { movementId, sku: item.sku, qty: units, disposition: i.disposition, orderNumber: i.orderNumber ?? null });
      return { movementId, putawayTaskId };
    },
  });

  // ---------------- Etiquetas ----------------
  r.command({
    name: 'printer.register',
    description: m('Registra una impresora de etiquetas en red (ZPL, puerto 9100).'),
    input: z.object({ warehouseCode: code, code, name: z.string().min(1), host: z.string().regex(/^[A-Za-z0-9.-]+$/), port: z.number().int().min(1).max(65535).default(9100) }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [p] = await ctx.tx<{ id: string }[]>`INSERT INTO wms.printer (org_id, warehouse_id, code, name, host, port)
        VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${i.host}, ${i.port}) RETURNING id`;
      await ctx.audit('printer.register', 'printer', p!.id, null, i);
      return { id: p!.id };
    },
  });

  r.command({
    name: 'label.print',
    description: m('Imprime la etiqueta de una caja en una impresora registrada.'),
    input: z.object({ containerId: z.string().uuid(), printerCode: code }),
    async scope(i, ctx) {
      const [c] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.container WHERE id = ${i.containerId} AND org_id = ${ctx.orgId}`;
      if (!c) throw missing(t('No encontré la caja.'));
      return { warehouseId: c.warehouse_id };
    },
    async handler(ctx, i) {
      const [c] = await ctx.tx<{ code: string; warehouse_id: string; order_number: string; ship_to: Record<string, unknown>; wh: string }[]>`
        SELECT c.code, c.warehouse_id, o.order_number, o.ship_to, w.name AS wh FROM wms.container c
        JOIN wms.outbound_order o ON o.id = c.order_id JOIN wms.warehouse w ON w.id = c.warehouse_id WHERE c.id = ${i.containerId}`;
      const zpl = containerZpl({ containerCode: c!.code, orderNumber: c!.order_number, shipTo: c!.ship_to, warehouse: c!.wh });
      // Nunca se manda a la impresora una etiqueta inválida (se saldría del papel o traería comandos de dispositivo).
      const check = validateZpl(zpl);
      if (!check.ok) throw invalid(t('La etiqueta no es válida: {errors}', { errors: check.errors.join(' ') }));
      // Si la impresora está registrada como equipo (por su gateway), la etiqueta va como orden "print".
      const queued = await queueLabelPrint(ctx, { warehouseId: c!.warehouse_id, printerCode: i.printerCode, zpl, reference: { kind: 'container', id: i.containerId } });
      if (queued) return { printed: false, queued: true, commandId: queued.commandId, bytes: zpl.length };
      const [p] = await ctx.tx<{ host: string; port: number }[]>`SELECT host, port FROM wms.printer WHERE warehouse_id = ${c!.warehouse_id} AND code = ${i.printerCode} AND archived_at IS NULL`;
      if (!p) throw missing(t('No encontré la impresora "{printerCode}".', { printerCode: i.printerCode }));
      // Fuera de producción no se imprime en la planta (core/ambiente.ts), salvo que se habilite.
      if (!salidaPermitida('impresoras')) throw conflict(motivoBloqueo('impresoras'));
      if (!ctx.dryRun) await sendToPrinter(p.host, p.port, zpl);
      return { printed: !ctx.dryRun, bytes: zpl.length };
    },
  });

  // ---------------- Consultas ----------------
  r.query({
    name: 'view.orders',
    description: m('Pedidos de salida con su avance.'),
    input: z.object({ warehouseCode: code, status: z.string().optional(), search: z.string().optional(), limit: z.number().int().max(2000).default(300) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT o.id, o.order_number, o.status, o.priority, o.requested_ship_date, o.created_at, o.shipped_at, ow.code AS owner_code,
               cu.name AS customer_name, ca.name AS carrier_name, wv.wave_number,
               count(l.id)::int AS lines, sum(l.qty)::float AS units, sum(l.allocated_qty)::float AS allocated,
               sum(l.picked_qty)::float AS picked, sum(l.packed_qty)::float AS packed, sum(l.shipped_qty)::float AS shipped, sum(l.short_qty)::float AS short
        FROM wms.outbound_order o JOIN wms.warehouse w ON w.id = o.warehouse_id JOIN wms.owner ow ON ow.id = o.owner_id
        JOIN wms.order_line l ON l.order_id = o.id LEFT JOIN wms.partner cu ON cu.id = o.customer_id LEFT JOIN wms.partner ca ON ca.id = o.carrier_id
        LEFT JOIN wms.wave wv ON wv.id = o.wave_id
        WHERE o.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode}
          AND (${ctx.actor.scope.allOwners} OR o.owner_id = ANY(${ctx.actor.scope.ownerIds}))
          AND (${i.status ?? null}::text IS NULL OR o.status = ${i.status ?? null})
          AND (${i.search ?? null}::text IS NULL OR o.order_number ILIKE ${'%' + (i.search ?? '') + '%'})
        GROUP BY o.id, ow.code, cu.name, ca.name, wv.wave_number ORDER BY o.created_at DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.order',
    description: m('Detalle de un pedido con líneas, asignaciones y cajas.'),
    input: z.object({ orderId: z.string().uuid() }),
    async handler(ctx, i) {
      const [o] = await ctx.db`SELECT o.*, w.code AS warehouse_code FROM wms.outbound_order o JOIN wms.warehouse w ON w.id = o.warehouse_id WHERE o.id = ${i.orderId} AND o.org_id = ${ctx.orgId}`;
      if (!o) throw missing(t('No encontré el pedido.'));
      const lines = await ctx.db`SELECT l.id, l.line_no, it.sku, it.description, l.qty::float, l.allocated_qty::float, l.picked_qty::float, l.packed_qty::float,
                                   l.shipped_qty::float, l.short_qty::float, l.substituted_qty::float, l.over_qty::float, l.shortage_action, l.lot_code FROM wms.order_line l JOIN wms.item it ON it.id = l.item_id
                                 WHERE l.order_id = ${i.orderId} ORDER BY l.line_no`;
      const allocations = await ctx.db`SELECT a.id, it.sku, loc.code AS location, lot.lot_code, lot.expiry_date, a.qty::float, a.picked_qty::float, a.status
                                       FROM wms.allocation a JOIN wms.order_line l ON l.id = a.order_line_id JOIN wms.item it ON it.id = l.item_id
                                       JOIN wms.location loc ON loc.id = a.location_id LEFT JOIN wms.lot lot ON lot.id = a.lot_id
                                       WHERE l.order_id = ${i.orderId} ORDER BY loc.code`;
      const containers = await ctx.db`SELECT c.id, c.code, c.status, c.weight_kg::float, (SELECT sum(qty)::float FROM wms.container_line cl WHERE cl.container_id = c.id AND cl.voided_at IS NULL) AS units,
                                             c.kind, c.cart_code, c.cart_position, pc.code AS on_pallet
                                      FROM wms.container c LEFT JOIN wms.container pc ON pc.id = c.parent_container_id WHERE c.order_id = ${i.orderId} ORDER BY c.created_at`;
      return { ...o, lines, allocations, containers };
    },
  });

  r.query({
    name: 'view.waves',
    description: m('Olas de surtido con avance.'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT wv.id, wv.wave_number, wv.status, wv.pick_method, wv.replenish_first, (SELECT code FROM wms.wave_template t WHERE t.id = wv.template_id) AS template, wv.created_at, wv.released_at, l.code AS staging,
          (SELECT count(*)::int FROM wms.outbound_order o WHERE o.wave_id = wv.id) AS orders,
          (SELECT count(*)::int FROM wms.task t WHERE t.group_id = wv.id AND t.kind = 'pick') AS tasks,
          (SELECT count(*)::int FROM wms.task t WHERE t.group_id = wv.id AND t.kind = 'pick' AND t.status = 'done') AS tasks_done
        FROM wms.wave wv JOIN wms.warehouse w ON w.id = wv.warehouse_id JOIN wms.location l ON l.id = wv.staging_location_id
        WHERE wv.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} ORDER BY wv.created_at DESC LIMIT 200`;
    },
  });

  r.query({
    name: 'view.label',
    description: m('Etiqueta de una caja en ZPL (impresoras Zebra) o datos para imprimir en PDF desde el navegador.'),
    input: z.object({ containerId: z.string().uuid() }),
    async handler(ctx, i) {
      const [c] = await ctx.db<{ code: string; order_number: string; ship_to: Record<string, unknown>; wh: string }[]>`
        SELECT c.code, o.order_number, o.ship_to, w.name AS wh FROM wms.container c
        JOIN wms.outbound_order o ON o.id = c.order_id JOIN wms.warehouse w ON w.id = c.warehouse_id
        WHERE c.id = ${i.containerId} AND c.org_id = ${ctx.orgId}`;
      if (!c) throw missing(t('No encontré la caja.'));
      const zpl = containerZpl({ containerCode: c.code, orderNumber: c.order_number, shipTo: c.ship_to, warehouse: c.wh });
      // svg: vista previa en pantalla y para imprimir como PDF desde el navegador.
      return { zpl, svg: renderZplSvg(zpl), data: c };
    },
  });
}

/** Manda ZPL por TCP a una impresora registrada, con tiempo límite. */
function sendToPrinter(host: string, port: number, zpl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port, timeout: 5000 }, () => socket.end(zpl, () => resolve()));
    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error(t('La impresora no respondió.')));
    });
    socket.on('error', (e) => reject(new Error(t('No se pudo imprimir: {message}', { message: e.message }))));
  });
}

/**
 * Al cerrar una caja: si está configurado, manda su etiqueta a la impresora
 * (devices.print_on_pack_close + devices.label_printer) y pide al sorter
 * desviarla a su carril (devices.sorter). Sin equipos no hace nada.
 */
async function packCloseDevices(ctx: CommandContext, c: { id: string; code: string; warehouse_id: string; owner_id: string }) {
  const out: { labelCommandId?: string; divert?: { commandId: string; lane: string; deviceCode: string } } = {};
  if (await printOnPackClose(ctx, c.warehouse_id, c.owner_id)) {
    const [o] = await ctx.tx<{ order_number: string; ship_to: Record<string, unknown>; wh: string }[]>`
      SELECT o.order_number, o.ship_to, w.name AS wh FROM wms.container ct JOIN wms.outbound_order o ON o.id = ct.order_id
      JOIN wms.warehouse w ON w.id = ct.warehouse_id WHERE ct.id = ${c.id}`;
    const zpl = containerZpl({ containerCode: c.code, orderNumber: o!.order_number, shipTo: o!.ship_to, warehouse: o!.wh });
    if (validateZpl(zpl).ok) {
      const q = await queueLabelPrint(ctx, { warehouseId: c.warehouse_id, ownerId: c.owner_id, zpl, reference: { kind: 'container', id: c.id } });
      if (q) out.labelCommandId = q.commandId;
    }
  }
  const divert = await queueDivert(ctx, c.id);
  if (divert) out.divert = divert;
  return out;
}
