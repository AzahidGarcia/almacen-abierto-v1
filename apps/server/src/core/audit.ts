// Sellado y verificación de la auditoría.
//
// Cada fila de audit_log se encadena con la anterior: hash = sha256(hash
// anterior + contenido de la fila). Si alguien altera o borra una fila
// sellada directamente en la base, la verificación lo detecta.
// El sellado corre en el worker cada pocos segundos (ver worker.ts).
import { createHash } from 'node:crypto';
import type { Sql } from '../db/client.js';
import { t } from '../idiomas/index.js';

/** JSON con llaves ordenadas: el mismo contenido siempre da el mismo texto. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

interface AuditRow {
  id: number;
  org_id: string;
  occurred_at: Date;
  actor_kind: string;
  actor_id: string | null;
  command_log_id: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  before: unknown;
  after: unknown;
  seal_seq?: number;
  prev_hash?: string;
  hash?: string;
}

function hashRow(prevHash: string, r: AuditRow): string {
  const content = stableStringify({
    id: r.id, org_id: r.org_id, occurred_at: new Date(r.occurred_at).toISOString(), actor_kind: r.actor_kind,
    actor_id: r.actor_id, command_log_id: r.command_log_id, action: r.action, entity: r.entity,
    entity_id: r.entity_id, before: r.before, after: r.after,
  });
  return createHash('sha256').update(prevHash).update(content).digest('hex');
}

/** Sella las filas pendientes. Devuelve cuántas selló. */
export async function sealAudit(sql: Sql, minAgeSeconds = 1): Promise<number> {
  return sql.begin(async (tx) => {
    const [head] = await tx<{ last_seq: number; last_hash: string }[]>`
      SELECT last_seq, last_hash FROM wms.audit_chain_head WHERE id = 1 FOR UPDATE`;
    const rows = await tx<AuditRow[]>`
      SELECT id, org_id, occurred_at, actor_kind, actor_id, command_log_id, action, entity, entity_id, before, after
      FROM wms.audit_log
      WHERE seal_seq IS NULL AND occurred_at < clock_timestamp() - make_interval(secs => ${minAgeSeconds})
      ORDER BY id LIMIT 5000`;
    let seq = head!.last_seq;
    let prev = head!.last_hash;
    for (const r of rows) {
      seq += 1;
      const hash = hashRow(prev, r);
      await tx`UPDATE wms.audit_log SET seal_seq = ${seq}, prev_hash = ${prev}, hash = ${hash} WHERE id = ${r.id}`;
      prev = hash;
    }
    if (rows.length) await tx`UPDATE wms.audit_chain_head SET last_seq = ${seq}, last_hash = ${prev} WHERE id = 1`;
    return rows.length;
  });
}

export interface VerifyResult {
  ok: boolean;
  checked: number;
  brokenAt?: { sealSeq: number; auditId: number; reason: string };
}

/** Recorre toda la cadena sellada y confirma que nada cambió. */
export async function verifyAudit(sql: Sql): Promise<VerifyResult> {
  let prev = '';
  let expectedSeq = 1;
  let checked = 0;
  const pageSize = 2000;
  for (;;) {
    const rows = await sql<AuditRow[]>`
      SELECT id, org_id, occurred_at, actor_kind, actor_id, command_log_id, action, entity, entity_id, before, after,
             seal_seq, prev_hash, hash
      FROM wms.audit_log WHERE seal_seq >= ${expectedSeq} ORDER BY seal_seq LIMIT ${pageSize}`;
    if (!rows.length) break;
    for (const r of rows) {
      if (r.seal_seq !== expectedSeq) {
        return { ok: false, checked, brokenAt: { sealSeq: expectedSeq, auditId: r.id, reason: t('Falta una fila sellada en la secuencia') } };
      }
      if (r.prev_hash !== prev || hashRow(prev, r) !== r.hash) {
        return { ok: false, checked, brokenAt: { sealSeq: r.seal_seq!, auditId: r.id, reason: t('El contenido no coincide con su hash') } };
      }
      prev = r.hash!;
      expectedSeq += 1;
      checked += 1;
    }
  }
  const [head] = await sql<{ last_seq: number; last_hash: string }[]>`SELECT last_seq, last_hash FROM wms.audit_chain_head WHERE id = 1`;
  if (head && (head.last_seq !== checked || head.last_hash !== prev)) {
    return { ok: false, checked, brokenAt: { sealSeq: checked + 1, auditId: -1, reason: t('Faltan filas al final de la cadena') } };
  }
  return { ok: true, checked };
}
