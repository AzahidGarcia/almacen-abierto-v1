// Pantalla de Ubicaciones para administración y supervisión:
//   * Jerarquía: zonas y pasillos con ocupación y bloqueos; al elegir una
//     ubicación se ven sus atributos, ocupación (unidades, peso, volumen),
//     contenido, bloqueos y slots, y se pueden editar o bloquear.
//   * Generar: alta masiva por rangos con vista previa antes de guardar.
//   * Bloqueos: los bloqueos activos del almacén y bloquear varias a la vez.
// Todo pasa por comandos (location.update, location.generate, location.lock,
// location.unlock), así que queda en bitácora y auditoría.
import { useState } from 'react';
import { command, query, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';
import { checkDigits } from '../lib/voice';
import { m, t, tn } from '../lib/i18n';

type Row = Record<string, unknown>;

const KINDS: [string, string][] = [
  ['pallet_single', m('Tarima simple')], ['pallet_double', m('Tarima doble profundidad')], ['case', m('Caja')], ['shelf', m('Anaquel')],
  ['floor', m('Piso / bulk')], ['flow_rack', m('Flow rack')], ['staging', m('Preparación')], ['dock', m('Andén')],
  ['quarantine', m('Cuarentena')], ['returns', m('Devoluciones')], ['virtual', m('Virtual')],
];
const TEMPS: [string, string][] = [['ambient', m('Ambiente')], ['refrigerated', m('Refrigerado')], ['frozen', m('Congelado')]];
const DIRECTIONS: [string, string][] = [['inbound', m('Entradas')], ['outbound', m('Salidas')], ['both', m('Entradas y salidas')], ['frozen', m('Congelar (nada se mueve)')]];
const REASONS: [string, string][] = [['damaged', m('Dañada')], ['count', m('Conteo')], ['maintenance', m('Mantenimiento')], ['quality', m('Calidad')], ['security', m('Seguridad')], ['other', m('Otro')]];

/** Número opcional desde un campo de texto: vacío = sin valor. */
const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

function useRunner(after?: () => unknown) {
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const run = async (name: string, input: unknown, opts: { dryRun?: boolean } = {}) => {
    try {
      const r = await command(name, input, opts);
      setResult(r);
      const res = (r as { result?: { warnings?: string[] } }).result;
      setWarnings(res?.warnings ?? []);
      await after?.();
      return r;
    } catch (e) {
      setResult(e as Error);
      setWarnings([]);
      return null;
    }
  };
  return { result, warnings, run };
}

export function Ubicaciones() {
  const { warehouse, can } = useSession();
  const [tab, setTab] = useState<'tree' | 'generate' | 'locks'>('tree');
  return (
    <div>
      <PageHead icon="warehouse" title={t('Ubicaciones')}>
        {t('Jerarquía del almacén (zona, pasillo, rack, nivel, posición), atributos físicos y capacidades, generación por rangos y bloqueos.')}
      </PageHead>
      {/* Pestañas: role="tab" y aria-selected dicen al lector de pantalla cuál está abierta (WCAG 1.3.1 y 4.1.2). */}
      <div className="row" role="tablist" aria-label={t('Secciones de ubicaciones')}>
        <button role="tab" aria-selected={tab === 'tree'} className={tab === 'tree' ? '' : 'secondary'} onClick={() => setTab('tree')}>{t('Jerarquía')}</button>
        {can('location.generate') && <button role="tab" aria-selected={tab === 'generate'} className={tab === 'generate' ? '' : 'secondary'} onClick={() => setTab('generate')}>{t('Generar por rangos')}</button>}
        <button role="tab" aria-selected={tab === 'locks'} className={tab === 'locks' ? '' : 'secondary'} onClick={() => setTab('locks')}>{t('Bloqueos')}</button>
      </div>
      {!warehouse && <Notice kind="warn">{t('Elige un almacén arriba.')}</Notice>}
      {warehouse && tab === 'tree' && <Tree warehouse={warehouse} />}
      {warehouse && tab === 'generate' && <Generate warehouse={warehouse} />}
      {warehouse && tab === 'locks' && <Locks warehouse={warehouse} />}
    </div>
  );
}

// ---------------------------------------------------------------------
// Jerarquía y detalle
// ---------------------------------------------------------------------

function Tree({ warehouse }: { warehouse: string }) {
  const tree = useQuery<Row[]>('view.location_tree', { warehouseCode: warehouse });
  const [sel, setSel] = useState<{ zone: string; aisle: string } | null>(null);
  const list = useQuery<Row[]>('view.locations', { warehouseCode: warehouse, zoneCode: sel?.zone, aisle: sel?.aisle || undefined, limit: 1000 }, !!sel);
  const [code, setCode] = useState<string | null>(null);
  return (
    <div>
      <h2>{t('Zonas y pasillos')}</h2>
      {tree.data && (
        <DataTable
          rows={tree.data} name="jerarquia" columns={['zone_code', 'zone_name', 'zone_kind', 'aisle', 'locations', 'occupied', 'locked']}
          actions={(r) => <button className="secondary" onClick={() => { setSel({ zone: String(r.zone_code), aisle: String(r.aisle ?? '') }); setCode(null); }}>{t('Ver')}</button>}
        />
      )}
      {sel && list.data && (
        <>
          <h2>{t('Ubicaciones de {zone}', { zone: sel.zone })}{sel.aisle ? ` · ${t('pasillo {aisle}', { aisle: sel.aisle })}` : ''}</h2>
          {/* control_voz: dígito de control para imprimir en la etiqueta del rack (surtido por voz, lib/voice.ts). */}
          <DataTable
            rows={list.data.map((r) => ({ ...r, control_voz: checkDigits(String(r.code)) }))} name="ubicaciones"
            columns={['code', 'control_voz', 'role', 'kind', 'bay', 'level', 'position', 'pick_sequence', 'temperature_class', 'units', 'max_units', 'max_weight_kg', 'locks']}
            actions={(r) => <button className="secondary" onClick={() => setCode(String(r.code))}>{t('Abrir')}</button>}
          />
        </>
      )}
      {code && <Detail warehouse={warehouse} code={code} onChange={() => { void tree.reload(); void list.reload(); }} />}
      {[tree, list].map((q, i) => q.error && <Notice key={i} kind="err">{q.error.message}</Notice>)}
    </div>
  );
}

function Detail({ warehouse, code, onChange }: { warehouse: string; code: string; onChange: () => void }) {
  const { can } = useSession();
  const d = useQuery<{ location: Row; content: Row[]; locks: Row[]; slots: Row[]; occupancy: Row }>('view.location_detail', { warehouseCode: warehouse, code });
  const { result, warnings, run } = useRunner(async () => { await d.reload(); onChange(); });
  const [lock, setLock] = useState({ direction: 'inbound', reason: 'damaged', note: '' });
  const [unlockNote, setUnlockNote] = useState('');
  if (d.error) return <Notice kind="err">{d.error.message}</Notice>;
  if (!d.data) return null;
  const l = d.data.location;
  const o = d.data.occupancy;
  const pct = (a: unknown, b: unknown) => (b ? `${Math.round((Number(a) / Number(b)) * 100)}%` : '—');
  return (
    <section className="card" style={{ marginTop: 16 }}>
      <h2>{code}</h2>
      <div className="tiles">
        <Kpi label={t('Unidades')} value={String(o.units)} hint={t('de {max} · {pct}', { max: String(o.maxUnits ?? t('sin límite')), pct: pct(o.units, o.maxUnits) })} />
        <Kpi label={t('Peso (kg)')} value={String(o.weightKg)} hint={t('de {max} · {pct}', { max: String(o.maxWeightKg ?? t('sin límite')), pct: pct(o.weightKg, o.maxWeightKg) })} />
        <Kpi label={t('Volumen (m³)')} value={String(o.volumeM3)} hint={t('de {max} · {pct}', { max: String(o.maxVolumeM3 ?? t('sin límite')), pct: pct(o.volumeM3, o.maxVolumeM3) })} />
        <Kpi label={t('Bloqueos')} value={String(d.data.locks.length)} />
      </div>
      {can('location.update') && <EditForm key={String(l.row_version)} warehouse={warehouse} code={code} loc={l} run={run} />}
      <ResultNotice result={result} />
      {warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
      <h3>{t('Contenido')}</h3>
      <DataTable rows={d.data.content} name={`contenido-${code}`} />
      <h3>{t('Slots fijos')}</h3>
      <DataTable rows={d.data.slots} name={`slots-${code}`} />
      <h3>{t('Bloqueos activos')}</h3>
      <DataTable rows={d.data.locks} name={`bloqueos-${code}`} />
      {can('inventory.location_lock') && (
        <div className="row">
          <select aria-label={t('Bloquear', undefined, 'ubicación')} value={lock.direction} onChange={(e) => setLock({ ...lock, direction: e.target.value })}>
            {DIRECTIONS.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>)}
          </select>
          <select aria-label={t('Motivo')} value={lock.reason} onChange={(e) => setLock({ ...lock, reason: e.target.value })}>
            {REASONS.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>)}
          </select>
          <input aria-label={t('Nota del bloqueo')} placeholder={t('Nota (opcional)')} value={lock.note} onChange={(e) => setLock({ ...lock, note: e.target.value })} />
          <button onClick={() => run('location.lock', { warehouseCode: warehouse, codes: [code], ...lock, note: lock.note || undefined })}>{t('Bloquear', undefined, 'ubicación')}</button>
        </div>
      )}
      {can('inventory.location_unlock') && d.data.locks.length > 0 && (
        <div className="row">
          <input aria-label={t('Motivo del desbloqueo')} placeholder={t('Por qué se desbloquea (mínimo 5 letras)')} value={unlockNote} onChange={(e) => setUnlockNote(e.target.value)} />
          <button className="secondary" onClick={() => run('location.unlock', { warehouseCode: warehouse, codes: [code], note: unlockNote })}>{t('Desbloquear')}</button>
        </div>
      )}
    </section>
  );
}

/** Formulario de atributos de una ubicación. Solo envía lo que cambió. */
function EditForm({ warehouse, code, loc, run }: { warehouse: string; code: string; loc: Row; run: (n: string, i: unknown) => Promise<unknown> }) {
  const text = (k: string) => (loc[k] == null ? '' : String(loc[k]));
  const [f, setF] = useState({
    kind: text('kind'), temperatureClass: text('temperature_class'), pickSequence: text('pick_sequence'), putawaySequence: text('putaway_sequence'),
    maxUnits: text('max_units'), maxWeightKg: text('max_weight_kg'), maxVolumeM3: text('max_volume_m3'),
    heightCm: text('height_cm'), widthCm: text('width_cm'), depthCm: text('depth_cm'),
    capacityUom: text('capacity_uom'), capacityUomQty: text('capacity_uom_qty'),
    controlled: !!loc.controlled, hazmatApproved: !!loc.hazmat_approved,
    allowMixedItems: !!loc.allow_mixed_items, allowMixedLots: !!loc.allow_mixed_lots,
    allowMixedOwners: !!loc.allow_mixed_owners, allowMixedExpiry: !!loc.allow_mixed_expiry,
  });
  const save = () => {
    // Números: vacío = quitar el límite (null).
    const n = (v: string) => (v.trim() === '' ? null : Number(v));
    void run('location.update', {
      warehouseCode: warehouse, code, kind: f.kind, temperatureClass: f.temperatureClass,
      pickSequence: Number(f.pickSequence || 0), putawaySequence: Number(f.putawaySequence || 0),
      maxUnits: n(f.maxUnits), maxWeightKg: n(f.maxWeightKg), maxVolumeM3: n(f.maxVolumeM3),
      heightCm: n(f.heightCm), widthCm: n(f.widthCm), depthCm: n(f.depthCm),
      capacityUom: f.capacityUom.trim() || null, capacityUomQty: n(f.capacityUomQty),
      controlled: f.controlled, hazmatApproved: f.hazmatApproved,
      allowMixedItems: f.allowMixedItems, allowMixedLots: f.allowMixedLots, allowMixedOwners: f.allowMixedOwners, allowMixedExpiry: f.allowMixedExpiry,
    });
  };
  const field = (k: keyof typeof f, label: string) => (
    <div><label htmlFor={`f-${k}`}>{label}</label><input id={`f-${k}`} value={String(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
  );
  const check = (k: keyof typeof f, label: string) => (
    <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <input type="checkbox" checked={!!f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} /> {label}
    </label>
  );
  return (
    <details style={{ marginTop: 12 }}>
      <summary>{t('Editar atributos')}</summary>
      <div className="row">
        <div><label htmlFor="f-kind">{t('Tipo físico')}</label>
          <select id="f-kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{KINDS.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>)}</select></div>
        <div><label htmlFor="f-temp">{t('Temperatura')}</label>
          <select id="f-temp" value={f.temperatureClass} onChange={(e) => setF({ ...f, temperatureClass: e.target.value })}>{TEMPS.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>)}</select></div>
        {field('pickSequence', t('Secuencia de surtido'))}
        {field('putawaySequence', t('Secuencia de acomodo'))}
      </div>
      <div className="row">
        {field('maxUnits', t('Máx. unidades'))}
        {field('maxWeightKg', t('Máx. peso (kg)'))}
        {field('maxVolumeM3', t('Máx. volumen (m³)'))}
        {field('capacityUom', t('Unidad de capacidad (p. ej. TAR)'))}
        {field('capacityUomQty', t('Cuántas caben'))}
      </div>
      <div className="row">
        {field('heightCm', t('Alto (cm)'))}
        {field('widthCm', t('Ancho (cm)'))}
        {field('depthCm', t('Fondo (cm)'))}
      </div>
      <div className="row">
        {check('controlled', t('Controlada'))}
        {check('hazmatApproved', t('Apta para peligrosos'))}
        {check('allowMixedItems', t('Mezcla artículos'))}
        {check('allowMixedLots', t('Mezcla lotes'))}
        {check('allowMixedOwners', t('Mezcla dueños'))}
        {check('allowMixedExpiry', t('Mezcla caducidades'))}
      </div>
      <button onClick={save}>{t('Guardar cambios')}</button>
    </details>
  );
}

// ---------------------------------------------------------------------
// Generación por rangos con vista previa
// ---------------------------------------------------------------------

function Generate({ warehouse }: { warehouse: string }) {
  const zones = useQuery<Row[]>('view.zones', { warehouseCode: warehouse });
  const [f, setF] = useState({
    zoneCode: '', role: 'storage', aisles: 'A,B', racks: '10', levels: '4', positions: '2', mask: '', pickPath: 'serpentine',
    sequenceStart: '1', kind: 'pallet_single', temperatureClass: 'ambient', maxWeightKg: '', maxUnits: '', capacityUom: '', capacityUomQty: '',
  });
  const [preview, setPreview] = useState<Row | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const { result, run } = useRunner();
  const input = () => ({
    warehouseCode: warehouse, zoneCode: f.zoneCode, role: f.role,
    aisles: f.aisles.split(',').map((a) => a.trim()).filter(Boolean),
    racks: Number(f.racks), levels: Number(f.levels), positions: Number(f.positions),
    mask: f.mask.trim() || undefined, pickPath: f.pickPath, sequenceStart: Number(f.sequenceStart || 1),
    kind: f.kind, temperatureClass: f.temperatureClass, maxWeightKg: num(f.maxWeightKg), maxUnits: num(f.maxUnits),
    capacityUom: f.capacityUom.trim() || undefined, capacityUomQty: num(f.capacityUomQty),
  });
  const doPreview = async () => {
    try {
      setError(null);
      setPreview(await query('view.location_generate_preview', input()));
    } catch (e) {
      setPreview(null);
      setError(e as Error);
    }
  };
  const field = (k: keyof typeof f, label: string, hint?: string) => (
    <div><label htmlFor={`g-${k}`}>{label}</label><input id={`g-${k}`} placeholder={hint} value={f[k]} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setPreview(null); }} /></div>
  );
  return (
    <div className="card">
      <p className="muted">
        {t('La máscara arma el código: {aisle} pasillo, {bay} rack o bahía, {level} nivel, {position} posición. Agrega :2 para rellenar con ceros (01) o :L para usar letras (A, B…). Vacía = {aisle}-{bay:2}-{level:2}-{position:2}. Serpentina: un pasillo se recorre de ida y el siguiente de regreso.')}
      </p>
      <div className="row">
        <div><label htmlFor="g-zone">{t('Zona')}</label>
          <select id="g-zone" value={f.zoneCode} onChange={(e) => { setF({ ...f, zoneCode: e.target.value }); setPreview(null); }}>
            <option value="">{t('Elige…')}</option>
            {(zones.data ?? []).map((z) => <option key={String(z.code)} value={String(z.code)}>{String(z.code)} · {String(z.name)}</option>)}
          </select></div>
        <div><label htmlFor="g-role">{t('Uso')}</label>
          <select id="g-role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {['storage', 'pick', 'receiving', 'staging', 'shipping', 'returns', 'quarantine', 'virtual'].map((r) => <option key={r} value={r}>{r}</option>)}
          </select></div>
        {field('aisles', t('Pasillos (separados por coma)'))}
        {field('racks', t('Racks por pasillo'))}
        {field('levels', t('Niveles'))}
        {field('positions', t('Posiciones por nivel'))}
      </div>
      <div className="row">
        {field('mask', t('Máscara del código'), '{aisle}-{bay:3}-{level:L}')}
        <div><label htmlFor="g-path">{t('Recorrido')}</label>
          <select id="g-path" value={f.pickPath} onChange={(e) => { setF({ ...f, pickPath: e.target.value }); setPreview(null); }}>
            <option value="serpentine">{t('Serpentina')}</option><option value="same_direction">{t('Mismo sentido')}</option>
          </select></div>
        {field('sequenceStart', t('Secuencia inicial'))}
        <div><label htmlFor="g-kind">{t('Tipo físico')}</label>
          <select id="g-kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{KINDS.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>)}</select></div>
        <div><label htmlFor="g-temp">{t('Temperatura')}</label>
          <select id="g-temp" value={f.temperatureClass} onChange={(e) => setF({ ...f, temperatureClass: e.target.value })}>{TEMPS.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>)}</select></div>
      </div>
      <div className="row">
        {field('maxUnits', t('Máx. unidades'))}
        {field('maxWeightKg', t('Máx. peso (kg)'))}
        {field('capacityUom', t('Unidad de capacidad'), 'TAR')}
        {field('capacityUomQty', t('Cuántas caben'), '1')}
      </div>
      <div className="row">
        <button className="secondary" onClick={doPreview} disabled={!f.zoneCode}>{t('Vista previa')}</button>
        <button onClick={() => run('location.generate', input())} disabled={!preview}>{preview ? tn(Number(preview.toCreate), 'Generar {n} ubicaciones', 'Generar {n} ubicaciones') : t('Generar ubicaciones')}</button>
      </div>
      {error && <Notice kind="err">{error.message}</Notice>}
      {preview && (
        <>
          <Notice kind={Number(preview.existingCount) ? 'warn' : 'ok'}>
            {t('Se generarían {total} ubicaciones; {toCreate} nuevas y {existingCount} que ya existen (se omiten).', { total: String(preview.total), toCreate: String(preview.toCreate), existingCount: String(preview.existingCount) })}
          </Notice>
          <DataTable rows={preview.sample as Row[]} name="vista-previa" columns={['code', 'aisle', 'bay', 'level', 'position', 'sequence']} />
        </>
      )}
      <ResultNotice result={result} />
    </div>
  );
}

// ---------------------------------------------------------------------
// Bloqueos del almacén
// ---------------------------------------------------------------------

function Locks({ warehouse }: { warehouse: string }) {
  const { can } = useSession();
  const locks = useQuery<Row[]>('view.location_locks', { warehouseCode: warehouse });
  const { result, run } = useRunner(() => locks.reload());
  const [f, setF] = useState({ codes: '', direction: 'inbound', reason: 'count', note: '', unlockNote: '' });
  const codes = () => f.codes.split(/[\s,]+/).map((c) => c.trim()).filter(Boolean);
  return (
    <div>
      {can('inventory.location_lock') && (
        <div className="card">
          <div className="row">
            <div style={{ flex: '2 1 240px' }}><label htmlFor="k-codes">{t('Ubicaciones (separadas por coma o espacio)')}</label>
              <input id="k-codes" value={f.codes} onChange={(e) => setF({ ...f, codes: e.target.value })} /></div>
            <div><label htmlFor="k-dir">{t('Bloquear', undefined, 'ubicación')}</label>
              <select id="k-dir" value={f.direction} onChange={(e) => setF({ ...f, direction: e.target.value })}>{DIRECTIONS.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>)}</select></div>
            <div><label htmlFor="k-reason">{t('Motivo')}</label>
              <select id="k-reason" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>{REASONS.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>)}</select></div>
            <div><label htmlFor="k-note">{t('Nota')}</label><input id="k-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
          </div>
          <div className="row">
            <button onClick={() => run('location.lock', { warehouseCode: warehouse, codes: codes(), direction: f.direction, reason: f.reason, note: f.note || undefined })} disabled={!codes().length}>{t('Bloquear', undefined, 'ubicación')}</button>
            {can('inventory.location_unlock') && (
              <>
                <input aria-label={t('Motivo del desbloqueo')} placeholder={t('Por qué se desbloquea')} value={f.unlockNote} onChange={(e) => setF({ ...f, unlockNote: e.target.value })} />
                <button className="secondary" onClick={() => run('location.unlock', { warehouseCode: warehouse, codes: codes(), note: f.unlockNote })} disabled={!codes().length}>{t('Desbloquear')}</button>
              </>
            )}
          </div>
          <ResultNotice result={result} />
        </div>
      )}
      <h2>{t('Bloqueos activos')}</h2>
      {locks.data && <DataTable rows={locks.data} name="bloqueos" />}
      {locks.error && <Notice kind="err">{locks.error.message}</Notice>}
    </div>
  );
}
