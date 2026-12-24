// Campos personalizados: los datos propios de cada almacén que el sistema no
// trae (registro sanitario, temporada, número de parte del fabricante, centro
// de costos, sello del camión...). Se definen aquí, aparecen solos en las
// pantallas de alta y edición, se validan al guardar, salen en la plantilla
// de migración, en los reportes armables y las reglas los pueden leer.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Notice, PageHead, ResultNotice } from '../components/ui';
import { CustomFieldsEditor, type CustomFieldDef } from '../components/CustomFields';

const TYPE_LABEL: Record<string, string> = { text: 'Texto', number: 'Número', date: 'Fecha', list: 'Lista de valores', boolean: 'Sí / no' };

/** Qué datos identifican un registro de cada entidad (para capturar valores sueltos). */
const REF_FIELDS: Record<string, { key: string; label: string }[]> = {
  item: [{ key: 'sku', label: 'SKU' }, { key: 'ownerCode', label: 'Dueño (opcional)' }],
  location: [{ key: 'code', label: 'Ubicación' }],
  owner: [{ key: 'code', label: 'Código del dueño' }],
  partner: [{ key: 'kind', label: 'Tipo (supplier, customer, carrier)' }, { key: 'code', label: 'Código' }],
  order: [{ key: 'orderNumber', label: 'Pedido' }],
  order_line: [{ key: 'orderNumber', label: 'Pedido' }, { key: 'lineNo', label: 'Línea' }],
  asn: [{ key: 'asnNumber', label: 'ASN u orden de compra' }],
  receipt: [{ key: 'receiptNumber', label: 'Recibo' }],
  lpn: [{ key: 'code', label: 'LPN' }],
};

export function Campos() {
  const { can, warehouse } = useSession();
  const [entity, setEntity] = useState('item');
  const list = useQuery<{ entities: { key: string; label: string }[]; fields: CustomFieldDef[] }>('view.custom_fields', { entity, includeArchived: true });
  const [form, setForm] = useState({ code: '', label: '', dataType: 'text', required: false, options: '', minValue: '', maxValue: '', maxLength: '', help: '' });
  const [ref, setRef] = useState<Record<string, string>>({});
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const canDefine = can('custom_field.define');

  const define = async (dryRun = false) => {
    try {
      setResult(await command('custom_field.define', {
        entity, code: form.code, label: form.label, dataType: form.dataType, required: form.required,
        options: form.dataType === 'list' ? form.options.split(/\n|\|/).map((o) => o.trim()).filter(Boolean) : [],
        minValue: form.minValue === '' ? undefined : Number(form.minValue), maxValue: form.maxValue === '' ? undefined : Number(form.maxValue),
        maxLength: form.maxLength === '' ? undefined : Number(form.maxLength), help: form.help || undefined,
      }, { dryRun }));
      if (!dryRun) await list.reload();
    } catch (e) {
      setResult(e as Error);
    }
  };

  const edit = (f: CustomFieldDef) => setForm({
    code: f.code, label: f.label, dataType: f.data_type, required: f.required, options: f.options.join('\n'),
    minValue: f.min_value?.toString() ?? '', maxValue: f.max_value?.toString() ?? '', maxLength: f.max_length?.toString() ?? '', help: f.help ?? '',
  });

  const setValuesFor = async () => {
    try {
      const r: Record<string, unknown> = { ...ref };
      if (entity === 'location' || entity === 'lpn') r.warehouseCode = warehouse;
      if (r.lineNo) r.lineNo = Number(r.lineNo);
      for (const k of Object.keys(r)) if (r[k] === '') delete r[k];
      setResult(await command('custom_field.set_values', { entity, ref: r, values }));
    } catch (e) {
      setResult(e as Error);
    }
  };

  return (
    <div>
      <PageHead icon="sliders" title="Campos personalizados">
        Agrega los datos que tu operación necesita y el sistema no trae. Aparecen en las altas, se validan, se cargan por plantilla y salen en reportes.
      </PageHead>
      <ResultNotice result={result} />
      <div className="row">
        <div>
          <label htmlFor="cent">Entidad</label>
          <select id="cent" value={entity} onChange={(e) => (setEntity(e.target.value), setRef({}), setValues({}))}>
            {(list.data?.entities ?? [{ key: 'item', label: 'Artículo' }]).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
          </select>
        </div>
      </div>

      {list.data && (
        <DataTable name="campos" rows={list.data.fields.map((f) => ({
          ...f, tipo: TYPE_LABEL[f.data_type], obligatorio: f.required ? 'sí' : 'no', valores: f.options.join(', '),
          estado: f.archived_at ? 'archivado' : 'activo', registros: f.values_count,
        }))} columns={['code', 'label', 'tipo', 'obligatorio', 'valores', 'registros', 'estado']}
          actions={(r) => canDefine ? (
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <button className="secondary" onClick={() => edit(r as unknown as CustomFieldDef)}>Editar</button>
              {!r.archived_at && <button className="secondary" onClick={async () => {
                const reason = window.prompt('¿Por qué se archiva? Los valores guardados se conservan.', 'Ya no se usa');
                if (!reason) return;
                try {
                  setResult(await command('custom_field.archive', { entity, code: r.code, reason }));
                  await list.reload();
                } catch (e) {
                  setResult(e as Error);
                }
              }}>Archivar</button>}
            </div>
          ) : null} />
      )}

      {canDefine && (
        <div className="card">
          <h2>Definir un campo</h2>
          <div className="row">
            <div><label htmlFor="fcode">Código</label><input id="fcode" value={form.code} placeholder="registro_sanitario" onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div><label htmlFor="flabel">Etiqueta</label><input id="flabel" value={form.label} placeholder="Registro sanitario" onChange={(e) => setForm({ ...form, label: e.target.value })} /></div>
            <div><label htmlFor="ftype">Tipo</label>
              <select id="ftype" value={form.dataType} onChange={(e) => setForm({ ...form, dataType: e.target.value })}>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select></div>
            <div><label htmlFor="freq"><input id="freq" type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={form.required} onChange={(e) => setForm({ ...form, required: e.target.checked })} /> Obligatorio</label></div>
          </div>
          {form.dataType === 'list' && (
            <>
              <label htmlFor="fopts">Valores permitidos (uno por renglón)</label>
              <textarea id="fopts" rows={4} value={form.options} placeholder={'Seca\nHúmeda\nRefrigerada'} onChange={(e) => setForm({ ...form, options: e.target.value })} />
            </>
          )}
          {form.dataType === 'number' && (
            <div className="row">
              <div><label htmlFor="fmin">Mínimo</label><input id="fmin" type="number" value={form.minValue} onChange={(e) => setForm({ ...form, minValue: e.target.value })} /></div>
              <div><label htmlFor="fmax">Máximo</label><input id="fmax" type="number" value={form.maxValue} onChange={(e) => setForm({ ...form, maxValue: e.target.value })} /></div>
            </div>
          )}
          {form.dataType === 'text' && (
            <div><label htmlFor="flen">Largo máximo</label><input id="flen" type="number" value={form.maxLength} placeholder="500" onChange={(e) => setForm({ ...form, maxLength: e.target.value })} /></div>
          )}
          <label htmlFor="fhelp">Ayuda para quien captura</label>
          <input id="fhelp" value={form.help} onChange={(e) => setForm({ ...form, help: e.target.value })} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="secondary" onClick={() => define(true)}>Ensayar</button>
            <button disabled={!form.code || !form.label} onClick={() => define(false)}>Guardar campo</button>
          </div>
          <p className="muted small">
            En la plantilla de migración cada campo es una columna <code>customFields.{form.code || 'codigo'}</code>; en los reportes aparece como columna propia;
            una regla lo lee como <code>wms.custom_values('{entity}', id)</code> o con <code>getCustomValues()</code> en el servidor.
          </p>
        </div>
      )}

      {can('custom_field.set_values') && (
        <div className="card">
          <h2>Capturar o corregir valores de un registro</h2>
          <p className="muted">Útil para lo que no tiene pantalla de edición propia, como un LPN o una línea de pedido.</p>
          {!warehouse && (entity === 'location' || entity === 'lpn') && <Notice kind="warn">Elige un almacén arriba.</Notice>}
          <div className="row">
            {REF_FIELDS[entity]?.map((f) => (
              <div key={f.key}><label htmlFor={`ref-${f.key}`}>{f.label}</label>
                <input id={`ref-${f.key}`} value={ref[f.key] ?? ''} onChange={(e) => setRef({ ...ref, [f.key]: e.target.value })} /></div>
            ))}
          </div>
          <CustomFieldsEditor entity={entity} value={values} onChange={setValues} creating={false} />
          <button disabled={!Object.keys(values).length} onClick={setValuesFor}>Guardar valores</button>
        </div>
      )}
    </div>
  );
}
