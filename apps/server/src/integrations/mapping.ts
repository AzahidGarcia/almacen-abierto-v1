// Motor de mapeo declarativo: traduce el JSON de otro sistema a la entrada
// de un comando del WMS, sin código y sin eval. Ejemplo:
//
//   {
//     "fields": {
//       "orderNumber": "$.id",
//       "warehouseCode": { "const": "CDMX" },
//       "shipTo.name": "$.shipping.name",
//       "priority": { "path": "$.rush", "map": { "true": 10 }, "default": 50 }
//     },
//     "arrays": {
//       "lines": { "from": "$.items", "fields": { "sku": "$.sku", "qty": { "path": "$.quantity", "type": "number" } } }
//     }
//   }
import { z } from 'zod';
import { invalid } from '../core/errors.js';
import { m, t } from '../idiomas/index.js';

const valueSpec = z.union([
  z.string().regex(/^\$/, m('Las rutas empiezan con $')),
  z.object({
    path: z.string().regex(/^\$/).optional(),
    const: z.union([z.string(), z.number(), z.boolean()]).optional(),
    type: z.enum(['string', 'number', 'boolean', 'date']).optional(),
    map: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    default: z.union([z.string(), z.number(), z.boolean()]).optional(),
    trim: z.boolean().optional(),
    upper: z.boolean().optional(),
    required: z.boolean().optional(),
  }).refine((v) => v.path !== undefined || v.const !== undefined, m('Cada campo necesita "path" o "const"')),
]);

const fieldsSpec = z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9_.]*$/), valueSpec);

export const mappingSchema = z.object({
  fields: fieldsSpec.default({}),
  arrays: z.record(z.string(), z.object({ from: z.string().regex(/^\$/), fields: fieldsSpec })).default({}),
});
export type Mapping = z.infer<typeof mappingSchema>;

/** Lee una ruta tipo $.a.b[0].c sobre un objeto. Nunca ejecuta código. */
export function readPath(root: unknown, path: string): unknown {
  if (path === '$') return root;
  const parts = path.slice(1).match(/\.([^.[\]]+)|\[(\d+)\]/g) ?? [];
  let cur: unknown = root;
  for (const p of parts) {
    if (cur === null || cur === undefined) return undefined;
    const key = p.startsWith('[') ? Number(p.slice(1, -1)) : p.slice(1);
    // Evita rutas que toquen el prototipo.
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined;
    cur = (cur as Record<string | number, unknown>)[key];
  }
  return cur;
}

function setPath(target: Record<string, unknown>, dotted: string, value: unknown) {
  const keys = dotted.split('.');
  if (keys.some((k) => k === '__proto__' || k === 'constructor' || k === 'prototype')) throw invalid(t('Campo destino no permitido: {dotted}', { dotted }));
  let cur = target;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value;
    else cur = (cur[k] ??= {}) as Record<string, unknown>;
  });
}

function evalValue(spec: z.infer<typeof valueSpec>, source: unknown, field: string): unknown {
  const s = typeof spec === 'string' ? { path: spec } : spec;
  let v: unknown = s.const !== undefined ? s.const : readPath(source, s.path!);
  if (s.map && v !== undefined && v !== null) v = s.map[String(v)] ?? v;
  if ((v === undefined || v === null || v === '') && s.default !== undefined) v = s.default;
  if (v === undefined || v === null || v === '') {
    if (s.required) throw invalid(t('El mensaje no trae el dato para "{field}" ({path}).', { field, path: s.path }));
    return undefined;
  }
  if (typeof v === 'string' && s.trim !== false) v = v.trim();
  if (typeof v === 'string' && s.upper) v = v.toUpperCase();
  switch (s.type) {
    case 'number': {
      const n = Number(v);
      if (!Number.isFinite(n)) throw invalid(t('"{field}" debe ser número y llegó "{v}".', { field, v: String(v) }));
      return n;
    }
    case 'boolean':
      return v === true || v === 'true' || v === '1' || v === 1;
    case 'string':
      return String(v);
    case 'date': {
      const str = String(v);
      const m = str.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
      if (!m) throw invalid(t('"{field}" no parece fecha: "{str}".', { field, str }));
      return `${m[1]}-${m[2]}-${m[3]}`;
    }
    default:
      return v;
  }
}

/** Aplica un mapeo y devuelve la entrada para el comando. */
export function applyMapping(mapping: Mapping, source: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [field, spec] of Object.entries(mapping.fields)) {
    const v = evalValue(spec, source, field);
    if (v !== undefined) setPath(out, field, v);
  }
  for (const [field, arr] of Object.entries(mapping.arrays)) {
    const list = readPath(source, arr.from);
    if (!Array.isArray(list)) throw invalid(t('El mensaje no trae una lista en {from}.', { from: arr.from }));
    if (list.length > 5000) throw invalid(t('La lista es demasiado grande (máximo 5000 elementos).'));
    setPath(out, field, list.map((item, i) => {
      const row: Record<string, unknown> = {};
      for (const [f, spec] of Object.entries(arr.fields)) {
        const v = evalValue(spec, item, `${field}[${i}].${f}`);
        if (v !== undefined) setPath(row, f, v);
      }
      return row;
    }));
  }
  return out;
}
