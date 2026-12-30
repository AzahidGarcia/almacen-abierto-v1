// Referencia de la base de datos (docs/referencia/base-de-datos.md).
//
// Se arma leyendo el catálogo de Postgres de una base recién migrada (la crea
// y la borra docs.ts), así que siempre coincide con las migraciones. La
// descripción de cada tabla sale de su COMMENT ON TABLE (ver la migración
// 210_comentarios_tablas.sql); la de cada columna, de COMMENT ON COLUMN si lo
// tiene. Las tablas se agrupan por área según la migración que las creó, y
// cada área lleva su diagrama entidad-relación en Mermaid (GitHub lo dibuja).
//
// Los textos fijos pasan por t() (también se arma en cada idioma, ver
// cli/docs.ts). Las descripciones de tablas y columnas son comentarios de la
// base, en español: esas no se traducen.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Sql } from '../db/client.js';
import { aviso, cell } from './referencia.js';
import { IDIOMA_BASE, idiomaActual, m, t } from '../idiomas/index.js';

export interface Column {
  name: string; type: string; notNull: boolean; def: string | null; comment: string | null;
  /** Identidad (automático) o columna calculada: se explican en vez de mostrar su expresión interna. */
  defKind?: 'identity' | 'generated';
}
export interface ForeignKey { columns: string[]; refTable: string; refColumns: string[] }
export interface Table { name: string; comment: string | null; columns: Column[]; pk: string[]; fks: ForeignKey[] }

/** Lee tablas, columnas, llaves primarias y foráneas del esquema wms. */
export async function readCatalog(sql: Sql): Promise<Table[]> {
  const tables = await sql<{ name: string; comment: string | null }[]>`
    SELECT c.relname AS name, obj_description(c.oid, 'pg_class') AS comment
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'wms' AND c.relkind IN ('r', 'p') AND NOT c.relispartition
    ORDER BY c.relname`;
  const columns = await sql<{ table: string; name: string; type: string; not_null: boolean; def: string | null; identity: string; generated: string; comment: string | null }[]>`
    SELECT c.relname AS table, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, a.attnotnull AS not_null,
           pg_get_expr(d.adbin, d.adrelid) AS def, a.attidentity AS identity, a.attgenerated AS generated,
           col_description(c.oid, a.attnum) AS comment
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE n.nspname = 'wms' AND c.relkind IN ('r', 'p') AND NOT c.relispartition AND a.attnum > 0 AND NOT a.attisdropped
    ORDER BY c.relname, a.attnum`;
  const keys = await sql<{ table: string; kind: string; name: string; ref: string | null; cols: string[]; refcols: string[] | null }[]>`
    SELECT c.relname AS table, con.contype AS kind, con.conname AS name, f.relname AS ref,
           array_agg(a.attname ORDER BY k.ord) AS cols,
           array_agg(af.attname ORDER BY k.ord) FILTER (WHERE af.attname IS NOT NULL) AS refcols
    FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_class f ON f.oid = con.confrelid
    CROSS JOIN LATERAL unnest(con.conkey, coalesce(con.confkey, con.conkey)) WITH ORDINALITY AS k(attnum, refnum, ord)
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k.attnum
    LEFT JOIN pg_attribute af ON af.attrelid = f.oid AND af.attnum = k.refnum
    WHERE n.nspname = 'wms' AND con.contype IN ('p', 'f') AND NOT c.relispartition
    GROUP BY c.relname, con.contype, con.conname, f.relname
    ORDER BY c.relname, con.conname`;
  return tables.map((t) => ({
    name: t.name,
    comment: t.comment,
    columns: columns.filter((c) => c.table === t.name).map((c) => ({
      name: c.name,
      type: c.type,
      notNull: c.not_null,
      def: c.identity ? null : c.def,
      defKind: c.identity ? 'identity' as const : c.generated ? 'generated' as const : undefined,
      comment: c.comment,
    })),
    pk: keys.find((k) => k.table === t.name && k.kind === 'p')?.cols ?? [],
    fks: keys.filter((k) => k.table === t.name && k.kind === 'f').map((k) => ({ columns: k.cols, refTable: k.ref!, refColumns: k.refcols ?? [] })),
  }));
}

/**
 * Área de cada tabla: la migración que la creó (leída de los .sql). La
 * 001 (núcleo) se parte en dos para que su diagrama se pueda leer.
 */
const CORE_SECURITY = new Set(['app_user', 'role', 'user_role', 'user_scope', 'session', 'api_key', 'approval_request', 'security_alert',
  'command_log', 'command_failure', 'audit_log', 'audit_chain_head', 'outbox_event', 'job']);

/** Nombre del área según la migración; si no está aquí se usa el nombre del archivo. */
const AREA_LABELS: Record<string, string> = {
  '001_core': m('Núcleo: organización, almacén, artículos e inventario'),
  '001_core_seguridad': m('Núcleo: usuarios, seguridad y bitácoras'),
  '002_inbound': m('Entradas'), '003_counts_replenish': m('Conteos y reabasto'), '004_outbound': m('Salidas y empaque'),
  '005_integrations': m('Integraciones y carga masiva'), '006_operations_plus': m('Andenes y cobro 3PL'),
  '011_import_column_maps': m('Integraciones y carga masiva'), '020_inbound_exceptions': m('Entradas'),
  '030_locations_items': m('Ubicaciones y artículos'), '040_surtido': m('Salidas y empaque'), '050_loads': m('Carga de camión'),
  '060_yard': m('Patio'), '061_labor': m('Labor'), '070_control_inventario': m('Control de inventario'),
  '081_devoluciones_rtv': m('Devoluciones y RTV'), '082_kits_vas': m('Kits y VAS'), '100_contenedores': m('Contenedores'),
  '110_reglas_almacenaje': m('Reglas de almacenaje'), '120_reglas_propias': m('Reglas propias'), '130_administracion': m('Administración'),
  '170_seguridad_ataques': m('Núcleo: usuarios, seguridad y bitácoras'), '180_vistas_personalizadas': m('Administración'), '190_equipos': m('Equipos externos'),
};

export function tableAreas(migrationsDir: string): Map<string, string> {
  const areas = new Map<string, string>();
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    const stem = file.replace(/\.sql$/, '');
    const text = readFileSync(path.join(migrationsDir, file), 'utf8');
    for (const m of text.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?wms\.([a-z_0-9]+)/gi)) {
      const table = m[1]!;
      if (areas.has(table)) continue;
      const key = stem === '001_core' && CORE_SECURITY.has(table) ? '001_core_seguridad' : stem;
      // El nombre del área se traduce al armar la página (buildDatabase).
      areas.set(table, AREA_LABELS[key] ?? stem.replace(/^\d+_/, '').replace(/_/g, ' '));
    }
  }
  return areas;
}

/** Relación que no se dibuja: org_id (todas la tienen) y quién creó o cambió algo (*_by). */
function hiddenEdge(fk: ForeignKey): boolean {
  if (fk.refTable === 'organization' && fk.columns.join() === 'org_id') return true;
  return fk.refTable === 'app_user' && fk.columns.every((c) => c.endsWith('_by'));
}

/** Tipo de Postgres como palabra que Mermaid acepta ("timestamp with time zone" → timestamptz). */
function mermaidType(type: string): string {
  const short = type
    .replace('timestamp with time zone', 'timestamptz').replace('timestamp without time zone', 'timestamp')
    .replace('character varying', 'varchar').replace('double precision', 'float8').replace(/\(.*\)/, '');
  return short.replace(/\[\]/g, '_lista').replace(/[^A-Za-z0-9_]/g, '_');
}

/** Diagrama entidad-relación de un área: tablas del área con sus llaves y las tablas a las que apuntan. */
function erDiagram(tables: Table[], byName: Map<string, Table>): string[] {
  const out = ['```mermaid', 'erDiagram'];
  const edges = new Set<string>();
  for (const t of tables) {
    for (const fk of t.fks) {
      if (hiddenEdge(fk) || !byName.has(fk.refTable)) continue;
      const nullable = fk.columns.some((c) => !t.columns.find((x) => x.name === c)?.notNull);
      const oneToOne = t.pk.length > 0 && t.pk.join() === fk.columns.join();
      const left = oneToOne ? '|o' : '}o';
      const right = nullable ? 'o|' : '||';
      edges.add(`  ${t.name} ${left}--${right} ${fk.refTable} : "${fk.columns.join(', ')}"`);
    }
  }
  out.push(...[...edges].sort());
  for (const t of tables) {
    const fkCols = new Set(t.fks.filter((fk) => !hiddenEdge(fk)).flatMap((fk) => fk.columns));
    const cols = t.columns.filter((c) => t.pk.includes(c.name) || fkCols.has(c.name));
    if (!cols.length) { out.push(`  ${t.name} {`, '  }'); continue; }
    out.push(`  ${t.name} {`);
    for (const c of cols) {
      const tag = [t.pk.includes(c.name) ? 'PK' : '', fkCols.has(c.name) ? 'FK' : ''].filter(Boolean).join(', ');
      out.push(`    ${mermaidType(c.type)} ${c.name}${tag ? ` ${tag}` : ''}`);
    }
    out.push('  }');
  }
  // Las tablas de otras áreas solo aparecen por nombre (ya están en las relaciones).
  out.push('```');
  return out;
}

export function buildDatabase(tables: Table[], areas: Map<string, string>): string {
  const byName = new Map(tables.map((t) => [t.name, t]));
  const groups = new Map<string, Table[]>();
  for (const tb of tables) {
    const area = areas.get(tb.name) ?? m('Otras', 'área de la base');
    groups.set(area, [...(groups.get(area) ?? []), tb]);
  }
  // Orden de las áreas: el de la primera migración que creó una de sus tablas.
  const areaOrder = [...new Set(areas.values())];
  const sortedAreas = [...groups.keys()].sort((a, b) => {
    const ia = areaOrder.indexOf(a);
    const ib = areaOrder.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib) || a.localeCompare(b);
  });
  const missing = tables.filter((tb) => !tb.comment).map((tb) => `\`${tb.name}\``);
  // Nombre visible del área (Otras lleva contexto) y su ancla con la regla de GitHub (letras de cualquier idioma).
  const nombre = (area: string) => (area === 'Otras' ? t('Otras', undefined, 'área de la base') : t(area));
  const anchor = (area: string) => nombre(area).toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').trim().replace(/ +/g, '-');

  const def = (c: Column) => (c.defKind === 'identity' ? t('identidad (automático)') : c.defKind === 'generated' ? t('calculada: {expr}', { expr: c.def ?? '' }) : c.def);
  const lines: string[] = [
    `# ${t('Base de datos')}`,
    '',
    aviso(t('las migraciones de {path}, leídas del catálogo de una base recién migrada', { path: '`apps/server/src/db/migrations`' })),
    t('Esquema `wms`: {n} tablas. Todas llevan `org_id` (organización) y la seguridad por filas (RLS) separa una organización de otra; las que tienen `owner_id` además se separan por dueño. La app no puede borrar ni vaciar tablas (su rol no tiene DELETE ni TRUNCATE): nada se borra, se archiva (`archived_at`). El inventario solo cambia con movimientos inmutables (`inventory_movement`) que actualizan el saldo (`inventory_balance`). Más en el [manual técnico, 6](../manuales/tecnico/estandar.md#6-datos-aislamiento-sin-borrados-movimientos-y-saldo).', { n: tables.length }),
    '',
    t('La descripción de cada tabla viene de su `COMMENT ON TABLE`. Para una tabla nueva, agrégalo en la misma migración. En los diagramas no se dibujan `org_id` ni las columnas `*_by` (quién creó o cambió algo) para que se lean.'),
    ...(idiomaActual() === IDIOMA_BASE ? [] : ['', t('Las descripciones de tablas y columnas son comentarios de la base y están en español.')]),
    '',
  ];
  if (missing.length) lines.push(t('Tablas sin descripción todavía: {tables}.', { tables: missing.join(', ') }), '');
  lines.push(`## ${t('Áreas')}`, '', ...sortedAreas.map((a) => `- [${nombre(a)}](#${anchor(a)}) (${groups.get(a)!.length})`), '');
  const si = t('sí', undefined, 'respuesta');
  const no = t('no', undefined, 'respuesta');
  for (const area of sortedAreas) {
    const list = groups.get(area)!;
    lines.push(`## ${nombre(area)}`, '', ...erDiagram(list, byName), '');
    for (const tb of list) {
      lines.push(`### \`${tb.name}\``, '', tb.comment ?? `_${t('Sin descripción.')}_`, '');
      lines.push(`| ${[t('Columna'), t('Tipo'), t('Nulo'), t('Por defecto'), t('Descripción')].join(' | ')} |`, '|---|---|---|---|---|');
      for (const c of tb.columns) {
        const notes: string[] = [];
        if (tb.pk.includes(c.name)) notes.push(t('llave primaria'));
        for (const fk of tb.fks) {
          const i = fk.columns.indexOf(c.name);
          if (i !== -1) notes.push(`→ \`${fk.refTable}.${fk.refColumns[i] ?? 'id'}\``);
        }
        if (c.comment) notes.push(c.comment);
        const d = def(c);
        lines.push(`| \`${c.name}\` | ${cell(c.type)} | ${c.notNull ? no : si} | ${d ? `\`${cell(d).replace(/`/g, "'")}\`` : ''} | ${cell(notes.join('; '))} |`);
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}
