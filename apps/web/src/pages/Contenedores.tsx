// Contenedores: el árbol de un LPN (tarima > cajas > detalle), su historia,
// acciones de supervisor (mover completo, cerrar, reabrir, desarmar,
// etiqueta) y la calculadora de armado de tarima con su vista de altura y
// peso contra los límites. Los cálculos viven en el servidor
// (modules/containers.ts, core/pallet.ts); aquí solo se muestran.
import { useState } from 'react';
import { command, query, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice, StatusBadge } from '../components/ui';
import { m, t } from '../lib/i18n';
import { Trans } from '../components/Trans';

type Line = { sku: string; description: string; lot_code: string | null; expiry_date: string | null; serial: string | null; owner: string; status: string;
  qty: number; allocated: number; base_uom: string; case_uom: string | null; cases: number | null; loose: number | null };
type Node = { code: string; kind: string; status: string; depth: number; parent: string | null; lines: Line[] };
type LpnView = {
  lpn: { code: string; kind: string; status: string; location: string | null; type_code: string | null; type_name: string | null; is_sscc: boolean };
  path: string[]; nodes: Node[];
  measures: { weightKg: number | null; heightCm: number | null; units: number; notes: string[]; stackProblem: string | null };
  events: Record<string, unknown>[]; movements: Record<string, unknown>[];
};
type Pattern = { sku: string; caseUom: string; piecesPerCase: number; palletType: string; ti: number; hi: number; cases: number; piecesPerPallet: number;
  heightCm: number; weightKg: number; source: string; notes: string[]; limits: { maxHeightCm: number | null; maxWeightKg: number | null; sources: string[] } };

const KIND: Record<string, string> = { pallet: m('Tarima'), box: m('Caja'), tote: m('Tote'), cage: m('Jaula'), container: m('Contenedor') };

/** Barra horizontal: cuánto se usa de un límite (altura o peso). Roja si se pasa. */
function LimitBar({ label, value, max, unit }: { label: string; value: number | null; max: number | null; unit: string }) {
  if (value == null) return <p className="muted small">{t('{label}: sin dato (faltan medidas o pesos en el maestro).', { label })}</p>;
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  const over = max != null && value > max;
  return (
    <div style={{ marginBottom: 8 }}>
      <div className="small">{label}: <b>{value} {unit}</b>{max ? ` ${t('de {max} {unit}', { max, unit })}` : ` ${t('(sin límite)')}`}{over ? ` — ${t('se pasa')}` : ''}</div>
      {/* Colores en styles.css (.meter): verde si cabe, rojo si se pasa; solo el ancho va aquí. */}
      <div className={`meter${over ? ' over' : ''}`} role="meter" aria-valuenow={value} aria-valuemax={max ?? undefined} aria-label={label}>
        <span style={{ width: `${max ? pct : 100}%` }} />
      </div>
    </div>
  );
}

/** Dibujo de perfil de la tarima: tarima vacía, camas y la línea de altura máxima. */
function PalletSide({ hi, heightCm, maxHeightCm, deckCm = 14 }: { hi: number; heightCm: number; maxHeightCm: number | null; deckCm?: number }) {
  const top = Math.max(heightCm, maxHeightCm ?? 0, 1);
  const scale = 180 / top;
  const layerH = hi ? ((heightCm - deckCm) / hi) * scale : 0;
  return (
    // Colores del dibujo en styles.css (.pallet-art), como variables del tema.
    <svg className="pallet-art" viewBox="0 0 160 200" width="160" height="200" role="img" aria-label={t('Tarima de {hi} camas, {heightCm} cm', { hi, heightCm })}>
      <rect className="deck" x="20" y={190 - deckCm * scale} width="120" height={deckCm * scale} />
      {Array.from({ length: hi }, (_, k) => (
        <rect key={k} x="24" y={190 - deckCm * scale - (k + 1) * layerH} width="112" height={Math.max(layerH - 1, 1)} className="layer" />
      ))}
      {maxHeightCm && <line x1="5" x2="155" y1={190 - maxHeightCm * scale} y2={190 - maxHeightCm * scale} className="limit" strokeDasharray="4 3" />}
    </svg>
  );
}

export function Contenedores() {
  const { warehouse, can } = useSession();
  const [code, setCode] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [location, setLocation] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [why, setWhy] = useState('');
  const [label, setLabel] = useState<string | null>(null);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [calc, setCalc] = useState({ sku: '', palletTypeCode: 'GMA-48X40' });
  const [calcOn, setCalcOn] = useState(false);
  const on = !!warehouse;
  const list = useQuery<Record<string, unknown>[]>('view.lpns', { warehouseCode: warehouse, locationCode: location || undefined }, on);
  const tree = useQuery<LpnView>('view.lpn', { warehouseCode: warehouse, lpnCode: selected }, on && !!selected);
  const types = useQuery<{ code: string; name: string; kind: string }[]>('view.carton_types', {}, on);
  const pattern = useQuery<Pattern>('view.pallet_pattern', { ...calc, warehouseCode: warehouse }, on && calcOn && !!calc.sku);

  const run = async (name: string, input: Record<string, unknown>) => {
    try {
      setResult(await command(name, { warehouseCode: warehouse, ...input }));
    } catch (e) {
      setResult(e as Error);
    }
    await Promise.all([list.reload(), tree.reload()]);
  };
  const showLabel = async () => {
    try {
      const out = await query<{ svg: string }>('view.lpn_label', { warehouseCode: warehouse, lpnCode: selected });
      setLabel(out.svg);
    } catch (e) {
      setResult(e as Error);
    }
  };

  const head = (
    <PageHead icon="boxes" title={t('Contenedores')}>
      {t('Tarimas, cajas y totes (LPN) con todo lo que traen adentro. Un escaneo mueve la tarima completa; al cerrar se revisan altura, peso y estiba.')}
    </PageHead>
  );
  if (!warehouse) return <div>{head}<Notice kind="warn">{t('Elige un almacén.')}</Notice></div>;
  const v = tree.data;

  return (
    <div>
      {head}
      <ResultNotice result={result} />

      <div className="card row">
        <div><label htmlFor="lpn-code">{t('LPN (tarima, caja o tote)')}</label>
          <input id="lpn-code" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setSelected(code.trim() || null)} /></div>
        <button onClick={() => setSelected(code.trim() || null)}>{t('Ver árbol')}</button>
        <div><label htmlFor="lpn-loc">{t('Filtrar por ubicación')}</label><input id="lpn-loc" value={location} onChange={(e) => setLocation(e.target.value.trim())} /></div>
      </div>

      {tree.error && <Notice kind="err">{tree.error.message}</Notice>}
      {v && (
        <section className="card" aria-label={t('Árbol del LPN')}>
          <h2>{t(KIND[v.lpn.kind] ?? v.lpn.kind)} {v.lpn.code} <StatusBadge value={v.lpn.status} /></h2>
          <p className="muted small">
            {v.path.length ? `${t('Va dentro de: {path}.', { path: v.path.join(' › ') })} ` : ''}
            {t('Ubicación: {location}. Tipo: {type_name}.', { location: v.lpn.location ?? '—', type_name: v.lpn.type_name ?? t('sin tipo') })}
            {v.lpn.is_sscc ? ` ${t('Etiqueta SSCC (GS1).')}` : ''}
          </p>
          <div className="kpis">
            <Kpi label={t('Piezas')} value={v.measures.units} />
            <Kpi label={t('LPN adentro')} value={v.nodes.length - 1} />
            <Kpi label={t('Peso calculado')} value={v.measures.weightKg != null ? `${v.measures.weightKg} kg` : '—'} />
            <Kpi label={t('Altura calculada')} value={v.measures.heightCm != null ? `${v.measures.heightCm} cm` : '—'} />
          </div>
          {v.measures.stackProblem && <Notice kind="warn">{v.measures.stackProblem}</Notice>}
          {v.measures.notes.map((n) => <p key={n} className="muted small">{n}</p>)}

          {v.nodes.map((n) => (
            <div key={n.code} className={n.depth ? 'lpn-tree-node child' : 'lpn-tree-node'} style={{ marginLeft: n.depth * 20 }}>
              <h3 className="small">{t(KIND[n.kind] ?? n.kind)} {n.code} <StatusBadge value={n.status} /></h3>
              {n.lines.length ? (
                <DataTable name={`lpn-${n.code}`} rows={n.lines.map((l) => ({ ...l, cajas: l.cases != null ? `${l.cases} ${l.case_uom} + ${l.loose} ${l.base_uom}` : '' }))}
                  columns={['sku', 'description', 'lot_code', 'expiry_date', 'serial', 'owner', 'status', 'qty', 'cajas', 'allocated']} />
              ) : <p className="muted small">{t('Sin mercancía suelta (solo lo que traen sus LPN).')}</p>}
            </div>
          ))}

          <div className="row" style={{ marginTop: 12 }}>
            {can('lpn.move') && (<>
              <div><label htmlFor="lpn-to">{t('Mover completo a')}</label><input id="lpn-to" value={toLocation} onChange={(e) => setToLocation(e.target.value.trim())} /></div>
              <button disabled={!toLocation} onClick={() => run('lpn.move', { lpnCode: v.lpn.code, toLocationCode: toLocation })}>{t('Mover')}</button>
            </>)}
            {can('lpn.close') && v.lpn.status === 'active' && <button onClick={() => run('lpn.close', { lpnCode: v.lpn.code })}>{t('Cerrar', undefined, 'terminar')}</button>}
            <div><label htmlFor="lpn-why">{t('Motivo')}</label><input id="lpn-why" value={why} onChange={(e) => setWhy(e.target.value)} /></div>
            {can('lpn.reopen') && v.lpn.status === 'closed' && <button className="secondary" disabled={why.length < 3} onClick={() => run('lpn.reopen', { lpnCode: v.lpn.code, reason: why })}>{t('Reabrir')}</button>}
            {can('lpn.dismantle') && v.lpn.status !== 'void' && (
              <button className="secondary" disabled={why.length < 3} onClick={() => run('lpn.dismantle', { lpnCode: v.lpn.code, reason: why })}>{t('Desarmar', undefined, 'tarima')}</button>
            )}
            <button className="secondary" onClick={() => void showLabel()}>{t('Etiqueta', undefined, 'impresa')}</button>
          </div>
          {label && <div className="card" style={{ maxWidth: 420 }} dangerouslySetInnerHTML={{ __html: label }} />}

          <h3>{t('Historia')}</h3>
          <DataTable name={`historia-${v.lpn.code}`} rows={v.events.map((e) => ({ ...e, detail: JSON.stringify(e.detail) }))}
            columns={['created_at', 'lpn', 'event', 'from_location', 'to_location', 'parent', 'by', 'detail']} />
          <h3>{t('Movimientos de inventario')}</h3>
          <DataTable name={`movimientos-${v.lpn.code}`} rows={v.movements} columns={['created_at', 'movement_type', 'sku', 'qty', 'from_location', 'from_lpn', 'to_location', 'to_lpn', 'note']} />
        </section>
      )}

      <h2>{t('LPN del almacén')}</h2>
      {list.data && (
        <DataTable name="lpns" rows={list.data} columns={['code', 'kind', 'status', 'location', 'type_code', 'units', 'children', 'is_sscc']}
          actions={(r) => <button className="secondary" onClick={() => { setCode(String(r.code)); setSelected(String(r.code)); }}>{t('Ver')}</button>} />
      )}

      <h2>{t('Armar tarima: patrón TI × HI')}</h2>
      <div className="card row">
        <div><label htmlFor="pp-sku">{t('Artículo')}</label><input id="pp-sku" value={calc.sku} onChange={(e) => { setCalc({ ...calc, sku: e.target.value.trim() }); setCalcOn(false); }} /></div>
        <div><label htmlFor="pp-type">{t('Tipo de tarima')}</label>
          <select id="pp-type" value={calc.palletTypeCode} onChange={(e) => { setCalc({ ...calc, palletTypeCode: e.target.value }); setCalcOn(false); }}>
            {(types.data ?? []).filter((tipo) => tipo.kind === 'pallet').map((tipo) => <option key={tipo.code} value={tipo.code}>{tipo.name}</option>)}
          </select></div>
        <button disabled={!calc.sku} onClick={() => { setCalcOn(true); void pattern.reload(); }}>{t('Calcular')}</button>
      </div>
      {calcOn && pattern.error && <Notice kind="err">{pattern.error.message}</Notice>}
      {calcOn && pattern.data && (
        <div className="card row" style={{ alignItems: 'flex-start' }}>
          <PalletSide hi={pattern.data.hi} heightCm={pattern.data.heightCm} maxHeightCm={pattern.data.limits.maxHeightCm} />
          <div style={{ flex: '1 1 260px' }}>
            <p><Trans t="<1/> cajas por cama × <2/> camas = <3/> cajas ({piecesPerPallet} piezas, {piecesPerCase} por {caseUom}). Patrón {source}." partes={[<b>{pattern.data.ti}</b>, <b>{pattern.data.hi}</b>, <b>{pattern.data.cases}</b>]} vars={{ piecesPerPallet: pattern.data.piecesPerPallet, piecesPerCase: pattern.data.piecesPerCase, caseUom: pattern.data.caseUom, source: pattern.data.source }} /></p>
            <LimitBar label={t('Altura')} value={pattern.data.heightCm} max={pattern.data.limits.maxHeightCm} unit="cm" />
            <LimitBar label={t('Peso')} value={pattern.data.weightKg} max={pattern.data.limits.maxWeightKg} unit="kg" />
            {pattern.data.limits.sources.length > 0 && <p className="muted small">{t('Límites de: {sources}.', { sources: pattern.data.limits.sources.join(', ') })}</p>}
            {pattern.data.notes.map((n) => <p key={n} className="small">{n}</p>)}
          </div>
        </div>
      )}
      <p className="muted small">
        {t('En piso, armar, subir cajas, mover, cerrar y desarmar tarimas se hace con la pistola (RF): flujos "Armar tarima", "Caja a tarima", "Mover tarima completa", "Cerrar tarima" y "Desarmar tarima".')}
      </p>
    </div>
  );
}
