// Normas de seguridad por ubicación: comandos y consultas.
//
// Las reglas viven en src/core/location-safety.ts y se aplican solas en cada
// movimiento (applyMovement) y en el sugeridor de acomodo. Aquí está lo que
// se hace desde pantalla o por API:
//   - rack.set_load_data       capturar la placa del fabricante de un rack
//   - safety_exception.grant   un supervisor autoriza saltar una norma de
//                              política en una ubicación, con motivo
//   - safety_exception.revoke  retirar una excepción antes de que venza
//   - view.safety_exceptions   excepciones vigentes y usadas
//   - view.location_safety     "¿por qué no entra aquí?": revisa un artículo
//                              y una cantidad contra una ubicación sin moverlo
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { invalid, missing } from '../core/errors.js';
import { destinationViolation, LOCATION_COLUMNS, STORAGE_ROLES, type ItemFull, type LocationFull } from '../core/location-rules.js';
import {
  baseHeightCm, handlingUnit, isOverridable, levelNumber, OVERRIDABLE_RULES, PALLET_BASE_HEIGHT_CM, PHYSICAL_RULES, PIECE_THIS_SIDE_UP, readRack,
  SAFETY_RULE_LABEL, itemPacks,
} from '../core/location-safety.js';
import { resolveSetting } from '../core/config.js';
import { getItem } from '../core/inventory.js';
import { itemByCode, locationByCode, ownerByCode, warehouseByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._/-]+$/, m('Usa letras, números, punto, guion o diagonal'));
const kg = z.coerce.number().positive().max(1_000_000);

export function registerLocationSafety(r: Registry) {
  // ------------------------------------------------------------------
  // Placa del fabricante del rack
  // ------------------------------------------------------------------
  r.command({
    name: 'rack.set_load_data',
    description:
      m('Captura los datos de la placa del fabricante de un rack: carga por par de largueros (la misma o una por nivel), carga de la bahía, carga por marco, marca y folio de la placa. Las ubicaciones del rack sin peso máximo toman el de su nivel entre sus posiciones.'),
    input: z.object({
      warehouseCode: code, aisleCode: code, code,
      levelLoadKg: kg.nullable().optional(),
      // De abajo hacia arriba; uno por nivel (puede ser más corta: los demás niveles usan levelLoadKg).
      levelLoadsKg: z.array(kg).max(30).nullable().optional(),
      bayLoadKg: kg.nullable().optional(),
      frameLoadKg: kg.nullable().optional(),
      manufacturer: z.string().trim().max(120).nullable().optional(),
      plateReference: z.string().trim().max(120).nullable().optional(),
    }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [before] = await ctx.tx<{ id: string; levels: number; positions_per_level: number; level_load_kg: number | null; level_loads_kg: number[] | null;
        bay_load_kg: number | null; frame_load_kg: number | null; manufacturer: string | null; plate_reference: string | null }[]>`
        SELECT id, levels, positions_per_level, level_load_kg::float, level_loads_kg::float[], bay_load_kg::float, frame_load_kg::float,
               manufacturer, plate_reference
        FROM wms.rack WHERE warehouse_id = ${w.id} AND aisle_code = ${i.aisleCode} AND code = ${i.code} AND archived_at IS NULL FOR UPDATE`;
      if (!before) throw missing(t('No encontré el rack {aisleCode}-{code}.', { aisleCode: i.aisleCode, code: i.code }));
      // Lo que no se manda se queda como estaba; null lo borra.
      const next = {
        level_load_kg: i.levelLoadKg === undefined ? before.level_load_kg : i.levelLoadKg,
        level_loads_kg: i.levelLoadsKg === undefined ? before.level_loads_kg : i.levelLoadsKg,
        bay_load_kg: i.bayLoadKg === undefined ? before.bay_load_kg : i.bayLoadKg,
        frame_load_kg: i.frameLoadKg === undefined ? before.frame_load_kg : i.frameLoadKg,
        manufacturer: i.manufacturer === undefined ? before.manufacturer : i.manufacturer,
        plate_reference: i.plateReference === undefined ? before.plate_reference : i.plateReference,
      };
      if (next.level_loads_kg && next.level_loads_kg.length > before.levels) {
        throw invalid(t('Diste la carga de {n} niveles y el rack tiene {levels}.', { n: next.level_loads_kg.length, levels: before.levels }));
      }
      const warnings: string[] = [];
      // Avisos de congruencia de la placa (no bloquean: la placa manda).
      const perLevel = Array.from({ length: before.levels }, (_, k) => next.level_loads_kg?.[k] ?? next.level_load_kg);
      const sum = perLevel.every((x) => x != null) ? perLevel.reduce((s, x) => s + Number(x), 0) : null;
      const bayLimit = [next.bay_load_kg, next.frame_load_kg].filter((x): x is number => x != null);
      if (sum != null && bayLimit.length && sum > Math.min(...bayLimit)) {
        warnings.push(t('Los niveles suman {sum} kg y la bahía o el marco aguantan {min} kg: no se podrán llenar todos los niveles al máximo.', { sum, min: Math.min(...bayLimit) }));
      }
      if (perLevel.every((x) => x == null) && next.bay_load_kg == null && next.frame_load_kg == null) {
        warnings.push(t('El rack sigue sin datos de carga: las normas avisarán (o bloquearán, según location.safety_missing_data) en sus ubicaciones.'));
      }
      await ctx.tx`
        UPDATE wms.rack SET level_load_kg = ${next.level_load_kg}, level_loads_kg = ${next.level_loads_kg}, bay_load_kg = ${next.bay_load_kg},
               frame_load_kg = ${next.frame_load_kg}, manufacturer = ${next.manufacturer}, plate_reference = ${next.plate_reference},
               updated_by = ${ctx.actor.id}
        WHERE id = ${before.id}`;
      // Peso máximo por posición donde falta: la carga del nivel entre sus posiciones.
      let filled = 0;
      for (let k = 0; k < before.levels; k++) {
        const levelKg = perLevel[k];
        if (levelKg == null) continue;
        const each = Math.round((Number(levelKg) / before.positions_per_level) * 10) / 10;
        const res = await ctx.tx`
          UPDATE wms.location SET max_weight_kg = ${each}, updated_by = ${ctx.actor.id}
          WHERE rack_id = ${before.id} AND archived_at IS NULL AND max_weight_kg IS NULL
            AND level IS NOT NULL AND level ~ '^[0-9A-Za-z]+$' AND ${k + 1} = (CASE WHEN level ~ '^[0-9]+$' THEN level::int
                                                     WHEN level ~ '^[A-Za-z]$' THEN ascii(upper(level)) - 64 END)
          RETURNING id`;
        filled += res.length;
      }
      const { id: _id, levels: _l, positions_per_level: _p, ...was } = before;
      await ctx.audit('rack.set_load_data', 'rack', before.id, was, { ...next, locationsWithMaxWeight: filled });
      return { rack: `${i.aisleCode}-${i.code}`, ...next, locationsWithMaxWeight: filled, warnings };
    },
  });

  // ------------------------------------------------------------------
  // Excepciones de seguridad
  // ------------------------------------------------------------------
  r.command({
    name: 'safety_exception.grant',
    description:
      m('Un supervisor autoriza, con motivo, que una norma de seguridad de política (pesados arriba por altura o por nivel, alto de estiba, datos faltantes) no detenga movimientos a una ubicación: para un artículo o cualquiera, por unas horas y un número de usos. Los límites físicos (carga del rack, peso o volumen de la ubicación, que no quepa, peso por altura del equipo) no tienen excepción.'),
    input: z.object({
      warehouseCode: code, locationCode: code,
      rule: z.string().trim().min(1).max(40),
      sku: z.string().trim().min(1).max(64).optional(),
      ownerCode: code.optional(),
      reason: z.string().trim().min(10, m('Explica el motivo (al menos 10 letras).')).max(500),
      hours: z.coerce.number().int().min(1).max(72).default(8),
      maxUses: z.coerce.number().int().min(1).max(100).default(1),
    }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      if (PHYSICAL_RULES.includes(i.rule)) {
        throw invalid(t('"{rule}" es un límite físico: nunca se excede y no tiene excepción. Usa otra ubicación o, si un dato está mal, corrige el maestro.', { rule: t(SAFETY_RULE_LABEL[i.rule] ?? i.rule) }));
      }
      if (!isOverridable(i.rule)) {
        throw invalid(t('La norma "{rule}" no admite excepción. Las que sí: {list}.', { rule: i.rule, list: OVERRIDABLE_RULES.join(', ') }));
      }
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const ownerId = i.ownerCode ? (await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode)).id : null;
      const item = i.sku ? await itemByCode(ctx.tx, ctx.orgId, i.sku, ownerId) : null;
      const [row] = await ctx.tx<{ id: string; expires_at: Date }[]>`
        INSERT INTO wms.location_safety_exception (org_id, warehouse_id, location_id, rule, item_id, reason, max_uses, expires_at, created_by, updated_by)
        VALUES (${ctx.orgId}, ${w.id}, ${loc.id}, ${i.rule}, ${item?.id ?? null}, ${i.reason}, ${i.maxUses},
                now() + make_interval(hours => ${i.hours}), ${ctx.actor.id}, ${ctx.actor.id})
        RETURNING id, expires_at`;
      await ctx.audit('safety_exception.grant', 'location_safety_exception', row!.id, null,
        { location: loc.code, rule: i.rule, sku: item?.sku ?? null, reason: i.reason, hours: i.hours, maxUses: i.maxUses });
      await ctx.emit('safety_exception.granted', { exceptionId: row!.id, warehouseId: w.id, location: loc.code, rule: i.rule, sku: item?.sku ?? null });
      return { id: row!.id, location: loc.code, rule: i.rule, sku: item?.sku ?? null, expiresAt: row!.expires_at, maxUses: i.maxUses };
    },
  });

  r.command({
    name: 'safety_exception.revoke',
    description: m('Retira una excepción de seguridad antes de que venza o se use. Queda en la auditoría con su motivo.'),
    input: z.object({ id: z.string().uuid(), reason: z.string().trim().min(5).max(300) }),
    async scope(i, ctx) {
      const [row] = await ctx.tx<{ warehouse_id: string }[]>`
        SELECT warehouse_id FROM wms.location_safety_exception WHERE id = ${i.id} AND org_id = ${ctx.orgId}`;
      if (!row) throw missing(t('No encontré la excepción.'));
      return { warehouseId: row.warehouse_id };
    },
    async handler(ctx, i) {
      const [row] = await ctx.tx<{ id: string; revoked_at: Date | null; used_count: number }[]>`
        UPDATE wms.location_safety_exception
        SET revoked_at = coalesce(revoked_at, now()), revoked_by = coalesce(revoked_by, ${ctx.actor.id}),
            revoke_reason = coalesce(revoke_reason, ${i.reason}), updated_at = now(), updated_by = ${ctx.actor.id}
        WHERE id = ${i.id} AND org_id = ${ctx.orgId}
        RETURNING id, revoked_at, used_count`;
      if (!row) throw missing(t('No encontré la excepción.'));
      await ctx.audit('safety_exception.revoke', 'location_safety_exception', row.id, null, { reason: i.reason, usedCount: row.used_count });
      return { id: row.id, revokedAt: row.revoked_at, usedCount: row.used_count };
    },
  });

  r.query({
    name: 'view.safety_exceptions',
    description: m('Excepciones de seguridad de un almacén: quién las autorizó, por qué, cuántas veces se usaron y si siguen vigentes.'),
    input: z.object({ warehouseCode: code, onlyLive: z.boolean().default(false) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT e.id, l.code AS location, e.rule, it.sku, e.reason, e.used_count, e.max_uses, e.expires_at, e.created_at,
               u.username AS granted_by, e.revoked_at, e.revoke_reason,
               (e.revoked_at IS NULL AND e.expires_at > now() AND e.used_count < e.max_uses) AS live
        FROM wms.location_safety_exception e
        JOIN wms.location l ON l.id = e.location_id
        LEFT JOIN wms.item it ON it.id = e.item_id
        LEFT JOIN wms.app_user u ON u.id = e.created_by
        WHERE e.org_id = ${ctx.orgId} AND e.warehouse_id = ${w.id}
          AND (NOT ${i.onlyLive} OR (e.revoked_at IS NULL AND e.expires_at > now() AND e.used_count < e.max_uses))
        ORDER BY e.created_at DESC LIMIT 500`;
    },
  });

  // ------------------------------------------------------------------
  // "¿Por qué no entra aquí?"
  // ------------------------------------------------------------------
  r.query({
    name: 'view.location_safety',
    description:
      m('Revisa, sin mover nada, si una cantidad de un artículo puede entrar a una ubicación con todas las reglas (capacidad, carga del rack y normas de seguridad). Dice qué unidad física entra (pieza, caja o tarima y sus medidas), la altura y el nivel de la ubicación, la regla que la rechaza (si hay), si admite excepción y los avisos de datos faltantes.'),
    input: z.object({ warehouseCode: code, locationCode: code, sku: z.string().trim().min(1).max(64), ownerCode: code.optional(), qty: z.coerce.number().positive() }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const ref = await locationByCode(ctx.db, w.id, i.locationCode);
      const ownerId = i.ownerCode ? (await ownerByCode(ctx.db, ctx.orgId, i.ownerCode)).id : null;
      const it = await itemByCode(ctx.db, ctx.orgId, i.sku, ownerId);
      const qty = i.qty * it.factor;
      const [loc] = await ctx.db<LocationFull[]>`SELECT ${ctx.db(LOCATION_COLUMNS)} FROM wms.location WHERE id = ${ref.id}`;
      const item: ItemFull = await getItem(ctx.db, ctx.orgId, it.id);
      const warnings: string[] = [];
      const v = await destinationViolation(ctx.db, ctx.orgId, {
        loc: loc!, item, ownerId: item.owner_id, lotId: null, qty, onWarning: (m) => { if (!warnings.includes(m)) warnings.push(m); },
      });
      const packs = await itemPacks(ctx.db, item.id);
      const rack = loc!.rack_id ? await readRack(ctx.db, loc!.rack_id) : null;
      const sctx = { location: loc!, locationId: loc!.id, itemId: item.id };
      const unit = handlingUnit(item, packs, qty, {
        palletPosition: loc!.kind === 'pallet_single' || loc!.kind === 'pallet_double',
        palletBaseCm: (await resolveSetting<number>(ctx.db, ctx.orgId, PALLET_BASE_HEIGHT_CM.key, sctx)).value,
        pieceUpright: (await resolveSetting<boolean>(ctx.db, ctx.orgId, PIECE_THIS_SIDE_UP.key, sctx)).value,
      });
      return {
        location: loc!.code, sku: item.sku, qty,
        storage: STORAGE_ROLES.includes(loc!.role),
        baseHeightCm: baseHeightCm(loc!, rack), level: levelNumber(loc!.level),
        rack: rack ? `${rack.aisle_code}-${rack.code}` : null,
        unit,
        ok: !v,
        rule: v?.rule ?? null,
        ruleLabel: v ? t(SAFETY_RULE_LABEL[v.rule] ?? v.rule) : null,
        message: v?.message ?? null,
        overridable: v ? isOverridable(v.rule) : false,
        physicalLimit: v ? PHYSICAL_RULES.includes(v.rule) : false,
        warnings,
      };
    },
  });
}
