// Campos personalizados en las pantallas de alta y edición.
//
// Lee las definiciones de la entidad (view.custom_fields) y pinta un campo por
// cada una con su tipo: texto, número, fecha, lista o sí/no. La validación
// real la hace el servidor al ejecutar el comando; aquí solo se guía.
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { t } from '../lib/i18n';

export interface CustomFieldDef {
  id: string; entity: string; code: string; label: string; data_type: 'text' | 'number' | 'date' | 'list' | 'boolean';
  required: boolean; options: string[]; min_value: number | null; max_value: number | null; max_length: number | null; help: string | null;
  archived_at?: string | null; values_count?: number;
}

export function CustomFieldsEditor({ entity, value, onChange, creating = true }: {
  entity: string;
  value: Record<string, unknown> | undefined;
  onChange: (v: Record<string, unknown>) => void;
  /** En edición los obligatorios no se marcan: solo se manda lo que se cambie. */
  creating?: boolean;
}) {
  const { can } = useSession();
  const defs = useQuery<{ fields: CustomFieldDef[] }>('view.custom_fields', { entity }, can('view.custom_fields'));
  const fields = defs.data?.fields ?? [];
  if (!fields.length) return null;
  const v = value ?? {};
  const set = (code: string, x: unknown) => onChange({ ...v, [code]: x });
  return (
    <fieldset className="card" style={{ padding: 12 }}>
      <legend className="muted small">{t('Campos personalizados')}</legend>
      <div className="row">
        {fields.map((f) => {
          const id = `cf-${entity}-${f.code}`;
          const current = v[f.code];
          let input;
          if (f.data_type === 'list') {
            input = (
              <select id={id} value={String(current ?? '')} onChange={(e) => set(f.code, e.target.value)}>
                <option value="" />
                {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            );
          } else if (f.data_type === 'boolean') {
            input = (
              <select id={id} value={current === undefined || current === '' ? '' : current ? 'si' : 'no'}
                onChange={(e) => set(f.code, e.target.value === '' ? '' : e.target.value === 'si')}>
                <option value="" /><option value="si">{t('Sí')}</option><option value="no">{t('No')}</option>
              </select>
            );
          } else {
            input = (
              <input id={id} type={f.data_type === 'number' ? 'number' : f.data_type === 'date' ? 'date' : 'text'} step="any"
                min={f.min_value ?? undefined} max={f.max_value ?? undefined} maxLength={f.max_length ?? undefined}
                value={String(current ?? '')} onChange={(e) => set(f.code, f.data_type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value)} />
            );
          }
          return (
            <div key={f.code}>
              <label htmlFor={id}>{f.label}{f.required && creating ? ' *' : ''}</label>
              {input}
              {f.help && <small className="muted">{f.help}</small>}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
