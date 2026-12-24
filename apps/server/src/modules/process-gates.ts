// Efecto real de los procesos publicados (diseñador de procesos del sistema).
//
// Este archivo es chico a propósito: lo importan los módulos de operación
// (inbound-core.ts, counts.ts, returns.ts, loads.ts, devices-core.ts) y no
// debe arrastrar al diseñador completo (processes.ts) para no crear ciclos
// de importación.
//
// Regla: sin versión publicada vale lo de fábrica (todo activo) y el código se
// comporta como siempre. Con versión publicada, una etapa o disparador
// apagado NO se hace aunque un ajuste lo pida; encendido, el ajuste sigue
// decidiendo los detalles. La validación (process-design.ts) no deja publicar
// un apagado que choque con un ajuste guardado.
import type { CommandContext } from '../core/types.js';
import type { Tx } from '../db/client.js';
import { publishedFor, type DesignRow } from './design-store.js';
import { processById, type ProcessDefinition } from './process-design.js';

// ---------------------------------------------------------------------
// Efecto real: ¿está activa esta etapa o este disparador?
// ---------------------------------------------------------------------

/** Procesos publicados que valen en un almacén, recordados por transacción (no cambian dentro de un comando). */
const publishedByTx = new WeakMap<object, Map<string, Promise<Map<string, DesignRow>>>>();

function publishedProcesses(tx: Tx, orgId: string, warehouseId: string | null): Promise<Map<string, DesignRow>> {
  let byWh = publishedByTx.get(tx);
  if (!byWh) publishedByTx.set(tx, (byWh = new Map()));
  const key = `${orgId}|${warehouseId ?? ''}`;
  let found = byWh.get(key);
  if (!found) {
    found = publishedFor(tx, orgId, 'process', warehouseId);
    byWh.set(key, found);
    found.catch(() => byWh!.delete(key));
  }
  return found;
}

/** Versión publicada de un proceso en un almacén (o de la organización); null = de fábrica. */
export async function publishedProcess(tx: Tx, orgId: string, warehouseId: string | null, id: string): Promise<ProcessDefinition | null> {
  const row = (await publishedProcesses(tx, orgId, warehouseId)).get(id);
  return row ? (row.definition as ProcessDefinition) : null;
}

/** Lo que se sabe de lo que se está trabajando, para evaluar condiciones. */
export interface Subject { itemId?: string | null; ownerId?: string | null }

/**
 * ¿La etapa está activa para esto? Sin versión publicada = de fábrica (sí).
 * Si la etapa no está en el proceso publicado o está apagada, no. Si tiene
 * condición (clase o propietario), solo cuando se cumple.
 */
export async function stageOn(ctx: CommandContext, warehouseId: string | null, process: string, stage: string, subject: Subject = {}): Promise<boolean> {
  const def = await publishedProcess(ctx.tx, ctx.orgId, warehouseId, process);
  if (!def) return true;
  const s = def.etapas.find((x) => x.id === stage);
  if (!s || s.activa === false) return false;
  const c = s.condiciones;
  if (!c || (!c.clases && !c.propietarios)) return true;
  // Códigos del artículo (su clase y las clases de arriba) y de su propietario.
  const [row] = await ctx.tx<{ owner_code: string | null; class_codes: string[] }[]>`
    SELECT
      (SELECT code FROM wms.owner WHERE id = coalesce(${subject.ownerId ?? null}::uuid, (SELECT owner_id FROM wms.item WHERE id = ${subject.itemId ?? null}::uuid))) AS owner_code,
      ARRAY(
        WITH RECURSIVE chain AS (
          SELECT ic.id, ic.parent_id, ic.code, 0 AS depth FROM wms.item i JOIN wms.item_class ic ON ic.id = i.item_class_id WHERE i.id = ${subject.itemId ?? null}::uuid
          UNION ALL
          SELECT p.id, p.parent_id, p.code, chain.depth + 1 FROM wms.item_class p JOIN chain ON p.id = chain.parent_id WHERE chain.depth < 20
        ) SELECT code FROM chain) AS class_codes`;
  if (c.clases && !c.clases.some((k) => row?.class_codes.includes(k))) return false;
  if (c.propietarios && !(row?.owner_code && c.propietarios.includes(row.owner_code))) return false;
  return true;
}

/** ¿El disparador está encendido? Sin versión publicada = de fábrica (sí). También necesita su etapa activa. */
export async function triggerOn(ctx: CommandContext, warehouseId: string | null, process: string, trigger: string): Promise<boolean> {
  const def = await publishedProcess(ctx.tx, ctx.orgId, warehouseId, process);
  if (!def) return true;
  const t = def.disparadores.find((x) => x.id === trigger);
  if (!t || !t.activo) return false;
  const etapa = processById(process)?.disparadores.find((x) => x.id === trigger)?.etapa ?? t.etapa;
  const s = def.etapas.find((x) => x.id === etapa);
  return !!s && s.activa !== false;
}
