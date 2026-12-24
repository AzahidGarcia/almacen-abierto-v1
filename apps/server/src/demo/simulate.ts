// Simulador de operación: corre días de trabajo en los almacenes de la demo
// con errores humanos realistas (cantidades mal capturadas, acomodos en otro
// lugar, faltantes en surtido, diferencias en conteos) para ver que el sistema
// los atrapa, los corrige sin borrar nada y los reporta aparte de las mermas.
//
// Se corre con: pnpm simulate -- --rounds 5
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSql } from '../db/client.js';
import { createServices, type Services } from '../modules/index.js';
import { loadUserActor } from '../security/actors.js';
import { toAppError } from '../core/bus.js';
import type { Actor } from '../core/types.js';
import { NICHES, type Niche } from './niches.js';
import { drain } from './seed.js';

/** Números pseudoaleatorios con semilla: la misma semilla da la misma simulación. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export interface SimStats { ok: number; errorsCaught: Record<string, number>; humanErrors: Record<string, number>; approvals: number }

export async function simulate(services: Services, opts: { rounds?: number; seed?: number; niches?: string[] } = {}): Promise<SimStats> {
  const rand = rng(opts.seed ?? 42);
  const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)]!;
  const chance = (p: number) => rand() < p;
  const stats: SimStats = { ok: 0, errorsCaught: {}, humanErrors: {}, approvals: 0 };
  const { sql, bus } = services;
  const actorOf = async (username: string) => {
    const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = ${username}`;
    if (!u) throw new Error(`Falta el usuario ${username}: corre primero pnpm db:seed`);
    return (await loadUserActor(sql, u.id))!;
  };
  const sup = await actorOf('supervisor');

  /** Ejecuta un comando; si queda en aprobación, la aprueba el supervisor (o el admin si lo pidió el supervisor). */
  const run = async (actor: Actor, name: string, input: unknown): Promise<any> => {  
    try {
      const out = await bus.execute(actor, name, input);
      if (out.status === 'pending_approval') {
        const approver = actor.id === sup.id ? await actorOf('admin') : sup;
        const decided = await bus.execute(approver, 'approval.decide', { approvalId: out.approvalId, decision: 'approve', note: 'Simulación' });
        stats.approvals += 1;
        return decided.status === 'done' ? (decided.result as { result?: unknown }).result ?? decided.result : null;
      }
      stats.ok += 1;
      return out.status === 'done' ? out.result : null;
    } catch (err) {
      const e = toAppError(err);
      stats.errorsCaught[e.code] = (stats.errorsCaught[e.code] ?? 0) + 1;
      if (process.env.SIM_DEBUG) console.log('[sim]', name, e.code, e.message);
      return null;
    }
  };
  const human = (kind: string) => (stats.humanErrors[kind] = (stats.humanErrors[kind] ?? 0) + 1);

  const niches = NICHES.filter((n) => !opts.niches || opts.niches.includes(n.code));
  for (let round = 1; round <= (opts.rounds ?? 3); round += 1) {
    for (const n of niches) await simulateNiche(n, round);
  }
  return stats;

  async function simulateNiche(n: Niche, round: number) {
    const op = await actorOf(`op_${n.code.toLowerCase()}`);
    const tag = `${n.code}-${round}-${Math.floor(rand() * 1e6)}`;

    // ---------- Entradas ----------
    const lines = [pick(n.items), pick(n.items)].filter((v, i, a) => a.indexOf(v) === i && !v.serial).map((it, i) => ({
      // Lo pesado (sacos, tambores) llega por pocas piezas; lo demás por cajas.
      sku: it.sku, qty: (it.receiveQty ?? it.caseQty ?? 10) * (1 + Math.floor(rand() * 3)),
      ...(it.lot ? { lotCode: `R${tag}-${i}`, expiryDate: new Date(Date.now() + (it.shelfDays ?? 365) * 86400000).toISOString().slice(0, 10) } : {}),
    }));
    if (lines.length) {
      const ownerCode = lines[0]!.sku.startsWith('ECO-GORRA') ? 'MARCA2' : n.ownerCode;
      const sameOwner = lines.filter((l) => (l.sku.startsWith('ECO-GORRA') ? 'MARCA2' : n.ownerCode) === ownerCode);
      await run(sup, 'asn.create', { warehouseCode: n.code, asnNumber: `ASN-${tag}`, ownerCode, lines: sameOwner });
      const rec = await run(op, 'receipt.open', { warehouseCode: n.code, dockLocationCode: 'DOCK-01', asnNumber: `ASN-${tag}` });
      if (rec) {
        for (const l of sameOwner) {
          const it = n.items.find((x) => x.sku === l.sku)!;
          const temp = it.cls === 'REFRIG' ? { temperatureC: 4 } : {};
          // Error humano: a veces se capturan piezas de más; el ASN y la tolerancia lo detectan.
          const qty = chance(0.15) ? (human('recibo_con_cantidad_de_mas'), l.qty * 2) : l.qty;
          await run(op, 'receipt.receive_line', { receiptId: rec.receiptId, sku: l.sku, qty, lotCode: l.lotCode, expiryDate: l.expiryDate, ...temp });
        }
        await run(op, 'receipt.close', { receiptId: rec.receiptId });
      }
    }
    for (const t of await sql<{ id: string; to_location: string | null; qty: number }[]>`
      SELECT t.id, tl.code AS to_location, (t.qty - t.done_qty)::float AS qty FROM wms.task t
      JOIN wms.warehouse w ON w.id = t.warehouse_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
      WHERE w.code = ${n.code} AND t.kind = 'putaway' AND t.status IN ('open','assigned')`) {
      if (!t.to_location) continue;
      await run(op, 'task.claim', { taskId: t.id });
      // Error humano: dejarlo en otra ubicación. Se permite con motivo y queda registrado.
      if (chance(0.1)) {
        human('acomodo_en_otra_ubicacion');
        const [other] = await sql<{ code: string }[]>`SELECT l.code FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id
          WHERE w.code = ${n.code} AND l.role = 'storage' AND l.code <> ${t.to_location} ORDER BY l.code OFFSET ${Math.floor(rand() * 5)} LIMIT 1`;
        await run(op, 'putaway.confirm', { taskId: t.id, toLocationCode: other!.code, overrideReason: 'Ubicación sugerida llena' });
      } else await run(op, 'putaway.confirm', { taskId: t.id, toLocationCode: t.to_location });
    }
    // Farmacia: calidad libera lo que entró a cuarentena.
    for (const q of await sql<{ location: string; sku: string; lot_code: string | null; qty: number }[]>`
      SELECT l.code AS location, it.sku, lot.lot_code, b.qty::float FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
      JOIN wms.item it ON it.id = b.item_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id JOIN wms.warehouse w ON w.id = b.warehouse_id
      WHERE w.code = ${n.code} AND b.status = 'quarantine' AND b.qty > 0 AND l.role <> 'receiving'`) {
      await run(sup, 'inventory.change_status', { warehouseCode: n.code, locationCode: q.location, sku: q.sku, lotCode: q.lot_code ?? undefined, qty: q.qty, from: 'quarantine', to: 'available', reason: 'Liberado por calidad' });
    }

    // ---------- Error de captura y su corrección ----------
    if (chance(0.5)) {
      const [b] = await sql<{ location: string; sku: string; lot_code: string | null; qty: number }[]>`
        SELECT l.code AS location, it.sku, lot.lot_code, (b.qty - b.allocated_qty)::float AS qty FROM wms.inventory_balance b
        JOIN wms.location l ON l.id = b.location_id JOIN wms.item it ON it.id = b.item_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
        JOIN wms.warehouse w ON w.id = b.warehouse_id
        WHERE w.code = ${n.code} AND b.status = 'available' AND l.role = 'storage' AND b.serial IS NULL AND b.qty - b.allocated_qty >= 4 LIMIT 1`;
      const [to] = b ? await sql<{ code: string }[]>`SELECT l.code FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id
        WHERE w.code = ${n.code} AND l.role = 'storage' AND l.code <> ${b.location} ORDER BY l.code DESC LIMIT 1` : [];
      if (b && to) {
        // Movió 4 cuando eran 2: el operador lo corrige él mismo dentro de la ventana; queda como error humano, no como faltante.
        const moved = await run(op, 'inventory.move', { warehouseCode: n.code, fromLocationCode: b.location, toLocationCode: to.code, sku: b.sku, lotCode: b.lot_code ?? undefined, qty: 4 });
        if (moved?.movementId) {
          human('cantidad_mal_capturada_corregida');
          await run(op, 'movement.correct', { movementId: moved.movementId, reason: 'Capturé 4 y eran 2', replacement: { qty: 2 } });
        }
      }
    }

    // ---------- Salidas ----------
    const customers = await sql<{ code: string }[]>`SELECT code FROM wms.partner WHERE kind = 'customer' AND code LIKE ${n.code + '-%'}`;
    const orderIds: string[] = [];
    for (let k = 0; k < 3; k += 1) {
      const it = pick(n.items);
      const ownerCode = it.sku.startsWith('ECO-GORRA') ? 'MARCA2' : n.ownerCode;
      const o = await run(sup, 'order.create', {
        warehouseCode: n.code, orderNumber: `PED-${tag}-${k}`, ownerCode, customerCode: pick(customers)?.code,
        shipTo: { name: 'Cliente demo', city: 'CDMX' }, lines: [{ sku: it.sku, qty: Math.max(1, Math.round(it.demand * (0.5 + rand()))) }],
      });
      if (o) orderIds.push(o.id);
    }
    const wave = await run(sup, 'wave.plan', { warehouseCode: n.code, stagingLocationCode: 'SHIP-01', pickMethod: n.code === 'ECO' ? 'batch' : 'discrete', orderNumbers: orderIds.length ? undefined : ['-'] });
    if (wave) await run(sup, 'wave.release', { waveId: wave.waveId });
    for (const t of await sql<{ id: string; from_location: string; sku: string; lot_code: string | null; qty: number; serial: string | null }[]>`
      SELECT t.id, fl.code AS from_location, it.sku, lot.lot_code, (t.qty - t.done_qty)::float AS qty,
             (SELECT b.serial FROM wms.allocation a JOIN wms.inventory_balance b ON b.id = a.balance_id WHERE a.pick_task_id = t.id LIMIT 1) AS serial
      FROM wms.task t JOIN wms.warehouse w ON w.id = t.warehouse_id JOIN wms.location fl ON fl.id = t.from_location_id
      JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
      WHERE w.code = ${n.code} AND t.kind = 'pick' AND t.status IN ('open','assigned')`) {
      await run(op, 'task.claim', { taskId: t.id });
      // Error típico: escanear la ubicación de al lado. El sistema lo rechaza.
      if (chance(0.1)) {
        human('escaneo_de_ubicacion_equivocada');
        await run(op, 'pick.confirm', { taskId: t.id, locationCode: 'SHIP-01', sku: t.sku, qty: t.qty });
      }
      if (chance(0.08) && t.qty > 1) {
        human('faltante_en_surtido');
        await run(op, 'pick.short', { taskId: t.id, locationCode: t.from_location, sku: t.sku, foundQty: Math.floor(t.qty / 2), lotCode: t.lot_code ?? undefined, reason: 'No estaba completo' });
      } else {
        await run(op, 'pick.confirm', { taskId: t.id, locationCode: t.from_location, sku: t.sku, qty: t.qty, lotCode: t.lot_code ?? undefined, serial: t.serial ?? undefined });
      }
    }
    for (const id of orderIds) {
      const [o] = await sql<{ status: string }[]>`SELECT status FROM wms.outbound_order WHERE id = ${id}`;
      if (!o || !['picked', 'picking'].includes(o.status)) continue;
      if (n.code === 'ECO') {
        const box = await run(op, 'pack.open', { orderId: id });
        if (box) {
          let expectedKg = 0;
          for (const l of await sql<{ sku: string; qty: number; kg: number | null }[]>`SELECT it.sku, (ol.picked_qty - ol.packed_qty)::float AS qty, it.weight_kg::float AS kg FROM wms.order_line ol JOIN wms.item it ON it.id = ol.item_id WHERE ol.order_id = ${id} AND ol.picked_qty > ol.packed_qty`) {
            await run(op, 'pack.add', { containerId: box.containerId, sku: l.sku, qty: l.qty });
            expectedKg += l.qty * (l.kg ?? 0);
          }
          // La báscula marca el peso esperado ±2% (dentro de la tolerancia de 5%). Si los artículos no tienen peso, un peso al azar.
          const weightKg = expectedKg > 0 ? Math.round(expectedKg * (0.98 + rand() * 0.04) * 1000) / 1000 : Math.round(rand() * 50) / 10 + 0.3;
          await run(op, 'pack.close', { containerId: box.containerId, weightKg });
        }
      }
      await run(sup, 'shipment.ship', { orderIds: [id], allowPartial: true, trackingNumber: `TRK${Math.floor(rand() * 1e9)}` });
    }

    // ---------- Conteo cíclico ----------
    const zone = n.zones[0]!.code;
    const plan = await run(sup, 'count.plan_create', { warehouseCode: n.code, name: `Conteo ${tag}`, by: 'zone', zoneCode: zone });
    if (plan) {
      for (const t of await sql<{ id: string; location_id: string }[]>`SELECT id, from_location_id AS location_id FROM wms.task WHERE group_id = ${plan.planId} AND status = 'open'`) {
        const stock = await sql<{ sku: string; lot_code: string | null; qty: number }[]>`
          SELECT it.sku, lot.lot_code, sum(b.qty)::float AS qty FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id
          LEFT JOIN wms.lot lot ON lot.id = b.lot_id WHERE b.location_id = ${t.location_id} AND b.qty > 0 AND b.serial IS NULL GROUP BY it.sku, lot.lot_code`;
        if (!stock.length) continue;
        await run(op, 'task.claim', { taskId: t.id });
        await run(op, 'count.submit', { taskId: t.id, lines: stock.map((s) => {
          const off = chance(0.1) ? (human('diferencia_en_conteo'), -1) : 0;
          return { sku: s.sku, lotCode: s.lot_code ?? undefined, qty: Math.max(0, s.qty + off) };
        }) });
      }
      await run(sup, 'count.apply_variances', { planId: plan.planId, note: 'Conteo de la simulación' });
    }
    await drain(services);
  }
}

// pnpm simulate -- --rounds 5 --seed 7
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (name: string) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? process.argv[i + 1] : undefined;
  };
  const sql = createSql(process.env.DATABASE_URL);
  simulate(createServices(sql), { rounds: Number(arg('rounds') ?? 3), seed: Number(arg('seed') ?? 42) })
    .then((s) => console.log(JSON.stringify(s, null, 2)))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => sql.end());
}
