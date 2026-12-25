// Formulario automático a partir del JSON Schema de un comando.
//
// Así cualquier comando (del núcleo, de un plugin o local) tiene pantalla
// sin programarla. Los campos complejos (listas de objetos) se capturan como
// JSON, con su ejemplo.
import { useState } from 'react';
import type { JsonSchema } from '../lib/api';
import { CustomFieldsEditor } from './CustomFields';
import { t } from '../lib/i18n';

function typeOf(s: JsonSchema): string {
  if (s.enum) return 'enum';
  const tipo = Array.isArray(s.type) ? s.type.find((x) => x !== 'null') : s.type;
  if (!tipo && s.anyOf) return typeOf(s.anyOf.find((a) => a.type !== 'null') ?? {});
  return tipo ?? 'string';
}

function initialValue(s: JsonSchema): unknown {
  if (s['x-custom-fields']) return {};
  if (s.default !== undefined) return s.default;
  const tipo = typeOf(s);
  if (tipo === 'array' || tipo === 'object') return '';
  if (tipo === 'boolean') return false;
  return '';
}

/** Convierte lo capturado al tipo que espera el comando; quita campos vacíos. */
export function coerce(schema: JsonSchema, values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, s] of Object.entries(schema.properties ?? {})) {
    const v = values[k];
    if (v === '' || v === undefined) continue;
    // Campos personalizados: se mandan solo los capturados.
    if (s['x-custom-fields']) {
      const filled = Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== '' && x !== undefined));
      if (Object.keys(filled).length) out[k] = filled;
      continue;
    }
    const tipo = typeOf(s);
    if ((tipo === 'array' || tipo === 'object') && typeof v === 'string') out[k] = JSON.parse(v);
    else if ((tipo === 'number' || tipo === 'integer') && typeof v === 'string') out[k] = Number(v);
    else out[k] = v;
  }
  return out;
}

export function SchemaForm({ schema, onSubmit, busy, submitLabel = t('Ejecutar'), extra }: {
  schema: JsonSchema;
  onSubmit: (input: Record<string, unknown>, dryRun: boolean) => void;
  busy?: boolean;
  submitLabel?: string;
  extra?: boolean;
}) {
  const props = schema.properties ?? {};
  const [values, setValues] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(Object.entries(props).map(([k, s]) => [k, initialValue(s)])),
  );
  const [error, setError] = useState<string | null>(null);
  const required = new Set(schema.required ?? []);

  const submit = (dryRun: boolean) => {
    try {
      setError(null);
      onSubmit(coerce(schema, values), dryRun);
    } catch {
      setError(t('Revisa los campos en formato JSON.'));
    }
  };

  return (
    <form onSubmit={(e) => (e.preventDefault(), submit(false))}>
      {Object.entries(props).map(([k, s]) => {
        const tipo = typeOf(s);
        const id = `f-${k}`;
        const label = `${k}${required.has(k) && s.default === undefined ? ' *' : ''}`;
        let input;
        if (s['x-custom-fields']) {
          // Un campo por cada definición de la organización, en vez de pedir JSON.
          return (
            <CustomFieldsEditor key={k} entity={s['x-custom-fields']} value={values[k] as Record<string, unknown>}
              onChange={(cf) => setValues({ ...values, [k]: cf })} />
          );
        }
        if (tipo === 'enum') {
          input = (
            <select id={id} value={String(values[k] ?? '')} onChange={(e) => setValues({ ...values, [k]: e.target.value })}>
              <option value="" />
              {s.enum!.map((o) => <option key={String(o)} value={String(o)}>{String(o)}</option>)}
            </select>
          );
        } else if (tipo === 'boolean') {
          input = <input id={id} type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={!!values[k]} onChange={(e) => setValues({ ...values, [k]: e.target.checked })} />;
        } else if (tipo === 'array' || tipo === 'object') {
          const example = tipo === 'array' && s.items?.properties
            ? JSON.stringify([Object.fromEntries(Object.keys(s.items.properties).map((p) => [p, '…']))])
            : tipo === 'array' ? '["…"]' : '{}';
          input = <textarea id={id} rows={4} placeholder={example} value={String(values[k] ?? '')} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />;
        } else {
          input = (
            <input id={id} type={tipo === 'number' || tipo === 'integer' ? 'number' : s.pattern?.includes('\\d{4}-') ? 'date' : 'text'}
              step="any" value={String(values[k] ?? '')} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />
          );
        }
        return (
          <div key={k}>
            <label htmlFor={id}>{label}</label>
            {input}
            {s.description && <small className="muted">{s.description}</small>}
          </div>
        );
      })}
      {error && <p className="notice err">{error}</p>}
      <div className="row" style={{ marginTop: 12 }}>
        {extra !== false && <button type="button" className="secondary" disabled={busy} onClick={() => submit(true)}>{t('Ensayar (no guarda)')}</button>}
        <button type="submit" disabled={busy}>{submitLabel}</button>
      </div>
    </form>
  );
}
