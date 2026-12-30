// Versiones de lo que se diseña desde pantalla: flujos de la pistola,
// comandos compuestos (macros), textos de comandos y procesos del sistema
// (kind = 'process', migración 270, modules/processes.ts).
//
// Todo vive en una tabla, wms.design_version (migración 260): cada guardado
// es una versión nueva e inmutable; publicar marca una como vigente y retira
// la anterior; volver atrás publica otra vez una versión vieja (como versión
// nueva, para que la historia se lea en orden). Nada se borra.
//
// Niveles: una versión es de toda la organización (warehouse_id vacío) o de
// un almacén. En la pistola manda la del almacén y, si no hay, la de la
// organización (la misma idea de la configuración multinivel).
import type { Tx } from '../db/client.js';
import type { CommandContext } from '../core/types.js';
import { assertScope } from '../core/authz.js';
import { forbidden, missing } from '../core/errors.js';
import { warehouseByCode } from './lookup.js';
import { t } from '../idiomas/index.js';

export type DesignKind = 'flow' | 'macro' | 'command_text' | 'process';
export type DesignStatus = 'draft' | 'published' | 'retired';

export interface DesignRow {
  id: string;
  kind: DesignKind;
  key: string;
  warehouse_id: string | null;
  warehouse_code: string | null;
  version: number;
  status: DesignStatus;
  definition: Record<string, unknown>;
  problems: unknown[];
  doc_md: string | null;
  note: string | null;
  based_on: number | null;
  created_by: string | null;
  created_at: Date;
  published_by: string | null;
  published_at: Date | null;
  retired_at: Date | null;
}

const COLUMNS = (tx: Tx) => tx`
  d.id, d.kind, d.key, d.warehouse_id, w.code AS warehouse_code, d.version, d.status, d.definition, d.problems,
  d.doc_md, d.note, d.based_on, d.created_by, d.created_at, d.published_by, d.published_at, d.retired_at`;

/**
 * Nivel de un diseño: el almacén indicado o toda la organización. Revisa que
 * quien lo cambia pueda tocar ese nivel (toda la organización solo quien ve
 * todos los almacenes, como en las reglas propias).
 */
export async function designScope(ctx: CommandContext, warehouseCode: string | undefined | null): Promise<{ warehouseId: string | null; warehouseCode: string | null }> {
  if (!warehouseCode) {
    if (!ctx.actor.scope.allWarehouses) throw forbidden(t('Solo quien ve todos los almacenes puede cambiar un diseño de toda la organización. Elige tu almacén.'));
    return { warehouseId: null, warehouseCode: null };
  }
  const w = await warehouseByCode(ctx.tx, ctx.orgId, warehouseCode);
  assertScope(ctx.actor, { warehouseId: w.id });
  return { warehouseId: w.id, warehouseCode };
}

/** Todas las versiones de un diseño en un nivel, de la más nueva a la más vieja. */
export async function listVersions(db: Tx, orgId: string, kind: DesignKind, key: string, warehouseId: string | null): Promise<DesignRow[]> {
  return db<DesignRow[]>`
    SELECT ${COLUMNS(db)} FROM wms.design_version d LEFT JOIN wms.warehouse w ON w.id = d.warehouse_id
    WHERE d.org_id = ${orgId} AND d.kind = ${kind} AND d.key = ${key} AND d.warehouse_id IS NOT DISTINCT FROM ${warehouseId}
    ORDER BY d.version DESC`;
}

/** Una versión concreta (o null). */
export async function versionRow(db: Tx, orgId: string, kind: DesignKind, key: string, warehouseId: string | null, version: number): Promise<DesignRow | null> {
  const [row] = await db<DesignRow[]>`
    SELECT ${COLUMNS(db)} FROM wms.design_version d LEFT JOIN wms.warehouse w ON w.id = d.warehouse_id
    WHERE d.org_id = ${orgId} AND d.kind = ${kind} AND d.key = ${key}
      AND d.warehouse_id IS NOT DISTINCT FROM ${warehouseId} AND d.version = ${version}`;
  return row ?? null;
}

/** Número de la última versión de un diseño en un nivel (0 si no hay). */
export async function latestVersion(db: Tx, orgId: string, kind: DesignKind, key: string, warehouseId: string | null): Promise<number> {
  const [r] = await db<{ v: number | null }[]>`
    SELECT max(version) AS v FROM wms.design_version
    WHERE org_id = ${orgId} AND kind = ${kind} AND key = ${key} AND warehouse_id IS NOT DISTINCT FROM ${warehouseId}`;
  return r?.v ?? 0;
}

/**
 * Versiones publicadas que valen en un almacén: las del almacén y las de la
 * organización. Para cada llave manda la del almacén. Sin almacén, solo las
 * de la organización.
 */
export async function publishedFor(db: Tx, orgId: string, kind: DesignKind, warehouseId: string | null): Promise<Map<string, DesignRow>> {
  const rows = await db<DesignRow[]>`
    SELECT ${COLUMNS(db)} FROM wms.design_version d LEFT JOIN wms.warehouse w ON w.id = d.warehouse_id
    WHERE d.org_id = ${orgId} AND d.kind = ${kind} AND d.status = 'published'
      AND (d.warehouse_id IS NULL OR d.warehouse_id IS NOT DISTINCT FROM ${warehouseId})
    ORDER BY (d.warehouse_id IS NULL) DESC`;
  // Primero las de organización y luego las del almacén, que las reemplazan.
  const out = new Map<string, DesignRow>();
  for (const r of rows) out.set(r.key, r);
  return out;
}

/** Guarda una versión nueva (siempre nueva: lo guardado no se cambia). */
export async function insertVersion(ctx: CommandContext, v: {
  kind: DesignKind; key: string; warehouseId: string | null; definition: unknown; problems?: unknown[]; docMd?: string | null;
  note?: string | null; basedOn?: number | null;
}): Promise<DesignRow> {
  // Se bloquea la fila más reciente para que dos guardados a la vez no tomen el mismo número.
  await ctx.tx`
    SELECT 1 FROM wms.design_version WHERE org_id = ${ctx.orgId} AND kind = ${v.kind} AND key = ${v.key}
      AND warehouse_id IS NOT DISTINCT FROM ${v.warehouseId} ORDER BY version DESC LIMIT 1 FOR UPDATE`;
  const next = (await latestVersion(ctx.tx, ctx.orgId, v.kind, v.key, v.warehouseId)) + 1;
  const [row] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.design_version (org_id, warehouse_id, kind, key, version, status, definition, problems, doc_md, note, based_on, created_by)
    VALUES (${ctx.orgId}, ${v.warehouseId}, ${v.kind}, ${v.key}, ${next}, 'draft', ${ctx.tx.json(v.definition as never)},
            ${ctx.tx.json((v.problems ?? []) as never)}, ${v.docMd ?? null}, ${v.note ?? null}, ${v.basedOn ?? null}, ${ctx.actor.id})
    RETURNING id`;
  return (await versionRow(ctx.tx, ctx.orgId, v.kind, v.key, v.warehouseId, next)) ?? ({ id: row!.id, version: next } as DesignRow);
}

/** Publica una versión: retira la publicada antes en ese nivel. Regresa la que se retiró (o null). */
export async function publishVersion(ctx: CommandContext, row: DesignRow, docMd: string | null): Promise<number | null> {
  const [prev] = await ctx.tx<{ id: string; version: number }[]>`
    UPDATE wms.design_version SET status = 'retired', retired_at = now(), updated_by = ${ctx.actor.id}
    WHERE org_id = ${ctx.orgId} AND kind = ${row.kind} AND key = ${row.key}
      AND warehouse_id IS NOT DISTINCT FROM ${row.warehouse_id} AND status = 'published' AND id <> ${row.id}
    RETURNING id, version`;
  await ctx.tx`
    UPDATE wms.design_version SET status = 'published', published_at = now(), published_by = ${ctx.actor.id},
      retired_at = NULL, doc_md = coalesce(${docMd}, doc_md), updated_by = ${ctx.actor.id}
    WHERE id = ${row.id}`;
  return prev?.version ?? null;
}

/** Retira la versión publicada de un nivel (vuelve a lo de fábrica o al nivel de arriba). */
export async function retirePublished(ctx: CommandContext, kind: DesignKind, key: string, warehouseId: string | null): Promise<number> {
  const [prev] = await ctx.tx<{ version: number }[]>`
    UPDATE wms.design_version SET status = 'retired', retired_at = now(), updated_by = ${ctx.actor.id}
    WHERE org_id = ${ctx.orgId} AND kind = ${kind} AND key = ${key}
      AND warehouse_id IS NOT DISTINCT FROM ${warehouseId} AND status = 'published'
    RETURNING version`;
  if (!prev) throw missing(t('No encontré una versión publicada en ese nivel.'));
  return prev.version;
}
