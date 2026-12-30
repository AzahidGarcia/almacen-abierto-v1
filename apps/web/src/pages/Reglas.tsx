// Pantalla de Reglas de almacenaje (administración):
//   * Familias: departamento > familia > subfamilia y asignación de artículos.
//   * Grupos: grupos de almacenamiento (seco, húmedo, alérgeno, químico...),
//     sus zonas preferidas y a qué artículos, clases o familias se asignan.
//   * Matriz: compatibilidad entre grupos (misma ubicación, contiguas,
//     pasillo, zona, siempre abajo) y restricciones de zona o ubicación;
//     muestra lo que hoy viola las reglas.
//   * Medidas: nave, pasillos, racks y ocupación por posición y volumen.
//   * Artículo: por qué un artículo se guarda donde se guarda (grupos
//     heredados, preferencias de acomodo y rotación).
//   * Seguridad: "¿entra aquí?" (normas de seguridad por ubicación), placa
//     del fabricante del rack y excepciones autorizadas por un supervisor.
// Todo pasa por comandos, así que queda en bitácora y auditoría.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';
import { m, t } from '../lib/i18n';
import { nombreValor } from '../lib/palabras';

type Row = Record<string, unknown>;

const LEVELS: [string, string][] = [['department', m('Departamento')], ['family', m('Familia')], ['subfamily', m('Subfamilia')]];
const CATEGORIES: [string, string][] = [
  ['temperature', m('Temperatura')], ['moisture', m('Humedad (seco / húmedo)')], ['food_safety', m('Inocuidad (crudo / listo)')], ['allergen', m('Alérgeno')],
  ['chemical', m('Químico')], ['hazard', m('Peligroso')], ['odor', m('Olor')], ['value', m('Alto valor')], ['fragile', m('Frágil')], ['size', m('Tamaño / peso')],
  ['pharma', m('Farmacia')], ['status', m('Estado (cuarentena, caduco)')], ['other', m('Otro')],
];
const SEPARATIONS: [string, string][] = [
  ['none', m('Permitido (anula una regla general)')], ['location', m('No en la misma ubicación')], ['adjacent', m('Ni en ubicaciones contiguas')],
  ['aisle', m('No en el mismo pasillo')], ['zone', m('No en la misma zona')], ['below', m('A siempre abajo de B')],
];
const EQUIPMENT: [string, string][] = [
  ['manual', m('A pie / carrito')], ['pallet_jack', m('Patín hidráulico')], ['walkie_stacker', m('Apilador')], ['counterbalance', m('Montacargas de contrapeso')],
  ['reach_truck', m('Montacargas retráctil (reach)')], ['order_picker', m('Order picker')], ['vna_turret', m('Pasillo muy angosto (VNA)')], ['other', m('Otro')],
];
const RACK_TYPES: [string, string][] = [
  ['selective', m('Selectivo')], ['double_deep', m('Doble profundidad')], ['drive_in', 'Drive-in'], ['push_back', 'Push-back'], ['pallet_flow', m('Dinámico de tarimas')],
  ['carton_flow', m('Dinámico de cajas')], ['cantilever', m('Cantiléver')], ['shelving', m('Anaquel')], ['mezzanine', m('Mezzanine')], ['mobile', m('Móvil')], ['floor_block', m('Estiba en piso')],
];

function useRunner(after?: () => unknown) {
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [extra, setExtra] = useState<string[]>([]);
  const run = async (name: string, input: unknown) => {
    try {
      const r = await command(name, input);
      setResult(r);
      const res = (r as { result?: { warnings?: string[]; currentConflicts?: { message: string }[] } }).result;
      setExtra([...(res?.warnings ?? []), ...(res?.currentConflicts ?? []).map((c) => t('Ya guardado y fuera de regla: {message}', { message: c.message }))]);
      await after?.();
    } catch (e) {
      setResult(e as Error);
      setExtra([]);
    }
  };
  const view = (
    <>
      <ResultNotice result={result} />
      {extra.slice(0, 20).map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
    </>
  );
  return { run, view };
}

const opts = (list: [string, string][]) => list.map(([v, titulo]) => <option key={v} value={v}>{t(titulo)}</option>);
const num = (v: string) => (v.trim() === '' ? undefined : Number(v));
const codes = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);

export function Reglas() {
  const { warehouse } = useSession();
  const [tab, setTab] = useState<'families' | 'groups' | 'matrix' | 'physical' | 'item' | 'safety'>('families');
  const tabs: [typeof tab, string][] = [['families', t('Familias')], ['groups', t('Grupos')], ['matrix', t('Compatibilidad')], ['physical', t('Medidas y ocupación')], ['item', t('Por artículo')], ['safety', t('Seguridad por ubicación')]];
  return (
    <div>
      <PageHead icon="sliders" title={t('Reglas de almacenaje')}>
        {t('Familias de artículos, grupos de almacenamiento, qué no se puede guardar junto y a qué distancia, medidas de la nave y racks, y por qué cada artículo va donde va.')}
      </PageHead>
      <div className="row" role="tablist">
        {tabs.map(([k, titulo]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? '' : 'secondary'} onClick={() => setTab(k)}>{titulo}</button>)}
      </div>
      {tab === 'families' && <Families />}
      {tab === 'groups' && <Groups />}
      {!warehouse && tab !== 'families' && tab !== 'groups' && <Notice kind="warn">{t('Elige un almacén arriba.')}</Notice>}
      {warehouse && tab === 'matrix' && <Matrix warehouse={warehouse} />}
      {warehouse && tab === 'physical' && <Physical warehouse={warehouse} />}
      {warehouse && tab === 'item' && <ItemProfile warehouse={warehouse} />}
      {warehouse && tab === 'safety' && <Safety warehouse={warehouse} />}
    </div>
  );
}

// ---------------------------------------------------------------------
function Families() {
  const { can } = useSession();
  const list = useQuery<Row[]>('view.item_families', {});
  const { run, view } = useRunner(() => list.reload());
  const [f, setF] = useState({ code: '', name: '', level: 'department', parentCode: '' });
  const [a, setA] = useState({ familyCode: '', skus: '' });
  return (
    <div>
      <h2>{t('Departamentos, familias y subfamilias')}</h2>
      <p className="muted">{t('Lo que se configura en una familia (ajustes, grupos de almacenamiento) lo heredan sus artículos, salvo que el artículo diga otra cosa.')}</p>
      {list.data && <DataTable rows={list.data} name="familias" columns={['code', 'name', 'level', 'parent_code', 'items', 'groups']} />}
      {list.error && <Notice kind="err">{list.error.message}</Notice>}
      {can('item_family.create') && (
        <>
          <h3>{t('Nueva')}</h3>
          <div className="row">
            <input aria-label={t('Código')} placeholder={t('Código')} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
            <input aria-label={t('Nombre')} placeholder={t('Nombre')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <select aria-label={t('Nivel')} value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>{opts(LEVELS)}</select>
            {f.level !== 'department' && <input aria-label={t('Padre')} placeholder={t('Código del padre')} value={f.parentCode} onChange={(e) => setF({ ...f, parentCode: e.target.value })} />}
            <button onClick={() => run('item_family.create', { ...f, parentCode: f.level === 'department' ? undefined : f.parentCode })}>{t('Crear')}</button>
          </div>
        </>
      )}
      {can('item.family_assign') && (
        <>
          <h3>{t('Asignar artículos')}</h3>
          <div className="row">
            <input aria-label={t('Familia')} placeholder={t('Familia')} value={a.familyCode} onChange={(e) => setA({ ...a, familyCode: e.target.value })} />
            <input aria-label={t('SKUs')} placeholder={t('SKUs separados por coma')} value={a.skus} onChange={(e) => setA({ ...a, skus: e.target.value })} />
            <button onClick={() => run('item.family_assign', { familyCode: a.familyCode, skus: codes(a.skus) })}>{t('Asignar')}</button>
          </div>
        </>
      )}
      {view}
    </div>
  );
}

// ---------------------------------------------------------------------
function Groups() {
  const { can } = useSession();
  const list = useQuery<Row[]>('view.storage_groups', {});
  const { run, view } = useRunner(() => list.reload());
  const [g, setG] = useState({ code: '', name: '', category: 'moisture', zones: '' });
  const [m, setM] = useState({ groupCode: '', targetKind: 'item_family', targetCode: '', mode: 'include' });
  const [sel, setSel] = useState<string | null>(null);
  const members = useQuery<Row[]>('view.storage_group_members', { groupCode: sel }, !!sel);
  return (
    <div>
      <h2>{t('Grupos de almacenamiento')}</h2>
      <p className="muted">
        {t('Un grupo dice qué tipo de cosa es para efectos de dónde se guarda. Un artículo puede tener varios y los hereda de su familia y de su clase; con "Quitar" un artículo deja de tener un grupo heredado.')}
      </p>
      {list.data && (
        <DataTable rows={list.data} name="grupos" columns={['code', 'name', 'category', 'preferred_zone_codes', 'items', 'classes', 'families', 'exclusions']}
          actions={(r) => <button className="secondary" onClick={() => setSel(String(r.code))}>{t('Ver')}</button>} />
      )}
      {sel && members.data && (<><h3>{t('Asignaciones de {sel}', { sel })}</h3><DataTable rows={members.data} name={`miembros-${sel}`} /></>)}
      {can('storage_group.create') && (
        <>
          <h3>{t('Nuevo grupo')}</h3>
          <div className="row">
            <input aria-label={t('Código del grupo')} placeholder={t('Código (SECO, HUMEDO...)')} value={g.code} onChange={(e) => setG({ ...g, code: e.target.value })} />
            <input aria-label={t('Nombre del grupo')} placeholder={t('Nombre')} value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
            <select aria-label={t('Categoría')} value={g.category} onChange={(e) => setG({ ...g, category: e.target.value })}>{opts(CATEGORIES)}</select>
            <input aria-label={t('Zonas preferidas')} placeholder={t('Zonas preferidas (coma)')} value={g.zones} onChange={(e) => setG({ ...g, zones: e.target.value })} />
            <button onClick={() => run('storage_group.create', { code: g.code, name: g.name, category: g.category, preferredZoneCodes: codes(g.zones) })}>{t('Crear')}</button>
          </div>
        </>
      )}
      {can('storage_group.assign') && (
        <>
          <h3>{t('Asignar o quitar un grupo')}</h3>
          <div className="row">
            <input aria-label={t('Grupo')} placeholder={t('Grupo')} value={m.groupCode} onChange={(e) => setM({ ...m, groupCode: e.target.value })} />
            <select aria-label={t('A qué')} value={m.targetKind} onChange={(e) => setM({ ...m, targetKind: e.target.value })}>
              {opts([['item_family', t('Familia')], ['item_class', t('Clase')], ['item', t('Artículo')]])}
            </select>
            <input aria-label={t('Código destino')} placeholder={t('Código o SKU')} value={m.targetCode} onChange={(e) => setM({ ...m, targetCode: e.target.value })} />
            <select aria-label={t('Modo')} value={m.mode} onChange={(e) => setM({ ...m, mode: e.target.value })}>{opts([['include', t('Asignar')], ['exclude', t('Quitar (no heredar)')]])}</select>
            <button onClick={() => run('storage_group.assign', m)}>{t('Guardar')}</button>
          </div>
        </>
      )}
      {view}
    </div>
  );
}

// ---------------------------------------------------------------------
function Matrix({ warehouse }: { warehouse: string }) {
  const { can } = useSession();
  const [zone, setZone] = useState('');
  const matrix = useQuery<{ groups: Row[]; rules: Row[]; labels: Record<string, string> }>('view.storage_group_matrix', { warehouseCode: warehouse, zoneCode: zone || undefined });
  const restrictions = useQuery<Row[]>('view.storage_group_restrictions', { warehouseCode: warehouse });
  const conflicts = useQuery<Row[]>('view.storage_conflicts', { warehouseCode: warehouse });
  const reload = async () => { await matrix.reload(); await restrictions.reload(); await conflicts.reload(); };
  const { run, view } = useRunner(reload);
  const [r, setR] = useState({ groupA: '', groupB: '', separation: 'location', scope: 'org', zoneCode: '', note: '' });
  const [x, setX] = useState({ target: 'zone', code: '', groupCode: '', mode: 'deny' });
  const [sub, setSub] = useState({ locationCode: '', parts: 'S:SECO, H:HUMEDO' });
  // Cuadrícula grupo x grupo con la regla efectiva de cada par.
  const groups = matrix.data?.groups ?? [];
  const cell = (a: string, b: string) => {
    const hit = matrix.data?.rules.find((x) => (x.group_a === a && x.group_b === b) || (x.group_a === b && x.group_b === a));
    if (!hit) return '';
    if (hit.separation === 'below') return hit.group_a === a ? t('↓ abajo de {b}', { b }) : t('↑ arriba de {b}', { b });
    return String(matrix.data!.labels[String(hit.separation)] ?? hit.separation);
  };
  return (
    <div>
      <h2>{t('Matriz de compatibilidad')}</h2>
      <div className="row">
        <label htmlFor="mz">{t('Ver la regla efectiva en la zona')}</label>
        <input id="mz" placeholder={t('(todo el almacén)')} value={zone} onChange={(e) => setZone(e.target.value)} />
      </div>
      {groups.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>{t('Grupo')}</th>{groups.map((g) => <th key={String(g.code)}>{String(g.code)}</th>)}</tr></thead>
            <tbody>
              {groups.map((ga) => (
                <tr key={String(ga.code)}>
                  <th>{String(ga.code)}</th>
                  {groups.map((gb) => <td key={String(gb.code)}>{ga.code === gb.code ? '—' : cell(String(ga.code), String(gb.code))}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {matrix.data && <DataTable rows={matrix.data.rules} name="reglas" />}
      {can('storage_group.rule_set') && (
        <>
          <h3>{t('Fijar una regla')}</h3>
          <div className="row">
            <input aria-label={t('Grupo A')} placeholder={t('Grupo A')} value={r.groupA} onChange={(e) => setR({ ...r, groupA: e.target.value })} />
            <select aria-label={t('Separación')} value={r.separation} onChange={(e) => setR({ ...r, separation: e.target.value })}>{opts(SEPARATIONS)}</select>
            <input aria-label={t('Grupo B')} placeholder={t('Grupo B')} value={r.groupB} onChange={(e) => setR({ ...r, groupB: e.target.value })} />
            <select aria-label={t('Ámbito')} value={r.scope} onChange={(e) => setR({ ...r, scope: e.target.value })}>
              {opts([['org', t('Toda la organización')], ['warehouse', t('Almacén {warehouse}', { warehouse })], ['zone', t('Una zona')]])}
            </select>
            {r.scope === 'zone' && <input aria-label={t('Zona de la regla')} placeholder={t('Zona')} value={r.zoneCode} onChange={(e) => setR({ ...r, zoneCode: e.target.value })} />}
            <input aria-label={t('Nota')} placeholder={t('Por qué (fuente, norma)')} value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} />
            <button onClick={() => run('storage_group.rule_set', {
              groupA: r.groupA, groupB: r.groupB, separation: r.separation, note: r.note || undefined,
              warehouseCode: r.scope === 'org' ? undefined : warehouse, zoneCode: r.scope === 'zone' ? r.zoneCode : undefined,
            })}>{t('Guardar regla')}</button>
          </div>
        </>
      )}
      <h2>{t('Restricciones por zona y ubicación')}</h2>
      {restrictions.data && <DataTable rows={restrictions.data} name="restricciones" />}
      {can('storage_group.restrict') && (
        <div className="row">
          <select aria-label={t('Zona o ubicación')} value={x.target} onChange={(e) => setX({ ...x, target: e.target.value })}>{opts([['zone', t('Zona')], ['location', t('Ubicación')]])}</select>
          <input aria-label={t('Código de zona o ubicación')} placeholder={t('Código')} value={x.code} onChange={(e) => setX({ ...x, code: e.target.value })} />
          <select aria-label={t('Modo de restricción')} value={x.mode} onChange={(e) => setX({ ...x, mode: e.target.value })}>{opts([['only', t('Solo acepta')], ['deny', t('No acepta')]])}</select>
          <input aria-label={t('Grupo restringido')} placeholder={t('Grupo')} value={x.groupCode} onChange={(e) => setX({ ...x, groupCode: e.target.value })} />
          <button onClick={() => run('storage_group.restrict', {
            warehouseCode: warehouse, groupCode: x.groupCode, mode: x.mode,
            zoneCode: x.target === 'zone' ? x.code : undefined, locationCode: x.target === 'location' ? x.code : undefined,
          })}>{t('Guardar')}</button>
        </div>
      )}
      {can('location.update') && (
        <>
          <h3>{t('Dividir una ubicación en compartimentos')}</h3>
          <p className="muted">{t('Por ejemplo una repisa con lado seco y lado húmedo: sufijo y grupo que acepta, separados por coma (S:SECO, H:HUMEDO).')}</p>
          <div className="row">
            <input aria-label={t('Ubicación a dividir')} placeholder={t('Ubicación')} value={sub.locationCode} onChange={(e) => setSub({ ...sub, locationCode: e.target.value })} />
            <input aria-label={t('Compartimentos')} value={sub.parts} onChange={(e) => setSub({ ...sub, parts: e.target.value })} />
            <button onClick={() => run('location.subdivide', {
              warehouseCode: warehouse, locationCode: sub.locationCode,
              compartments: codes(sub.parts).map((p) => { const [suffix, grp] = p.split(':'); return { suffix: suffix!.trim(), onlyGroups: grp ? [grp.trim()] : [] }; }),
            })}>{t('Dividir')}</button>
          </div>
        </>
      )}
      {view}
      <h2>{t('Inventario fuera de regla')}</h2>
      {conflicts.data && conflicts.data.length === 0 && <Notice kind="ok">{t('Todo lo guardado cumple las reglas de grupos.')}</Notice>}
      {conflicts.data && conflicts.data.length > 0 && <DataTable rows={conflicts.data} name="conflictos" columns={['location', 'sku', 'rule', 'message']} />}
      {[matrix, restrictions, conflicts].map((q, i) => q.error && <Notice key={i} kind="err">{q.error.message}</Notice>)}
    </div>
  );
}

// ---------------------------------------------------------------------
function Physical({ warehouse }: { warehouse: string }) {
  const { can } = useSession();
  const [by, setBy] = useState<'zone' | 'aisle' | 'rack'>('zone');
  const layout = useQuery<{ building: Row; aisles: Row[]; racks: Row[] }>('view.warehouse_layout', { warehouseCode: warehouse });
  const occ = useQuery<{ rows: Row[]; total: Row }>('view.warehouse_occupancy', { warehouseCode: warehouse, by });
  const { run, view } = useRunner(async () => { await layout.reload(); await occ.reload(); });
  const b = layout.data?.building;
  const [d, setD] = useState({ lengthM: '', widthM: '', clearHeightM: '', usableAreaM2: '', floorLoadKgM2: '' });
  const [a, setA] = useState({ code: '', widthM: '', lengthM: '', equipment: 'reach_truck' });
  const [r, setR] = useState({ zoneCode: '', aisleCode: '', code: '', rackType: 'selective', heightCm: '450', widthCm: '270', depthCm: '100', levels: '3', positionsPerLevel: '2', levelLoadKg: '2000' });
  const total = occ.data?.total;
  return (
    <div>
      <h2>{t('Nave')}</h2>
      {b && (
        <div className="tiles">
          <Kpi label={t('Largo × ancho (m)')} value={b.length_m ? `${b.length_m} × ${b.width_m}` : '—'} hint={b.gross_area_m2 ? `${b.gross_area_m2} m²` : t('sin medidas')} />
          <Kpi label={t('Altura libre (m)')} value={String(b.clear_height_m ?? '—')} />
          <Kpi label={t('Superficie útil (m²)')} value={String(b.usable_area_m2 ?? '—')} hint={b.usable_volume_m3 ? t('{usable_volume_m3} m³ útiles', { usable_volume_m3: String(b.usable_volume_m3) }) : undefined} />
          <Kpi label={t('Piso (kg/m²)')} value={String(b.floor_load_kg_m2 ?? '—')} />
        </div>
      )}
      {can('warehouse.update') && (
        <div className="row">
          {(['lengthM', 'widthM', 'clearHeightM', 'usableAreaM2', 'floorLoadKgM2'] as const).map((k) => (
            <input key={k} aria-label={k} placeholder={{ lengthM: t('Largo m'), widthM: t('Ancho m'), clearHeightM: t('Altura libre m'), usableAreaM2: t('Útil m²'), floorLoadKgM2: t('Piso kg/m²') }[k]}
              value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
          ))}
          <button onClick={() => run('warehouse.dimensions_set', {
            warehouseCode: warehouse, lengthM: num(d.lengthM), widthM: num(d.widthM), clearHeightM: num(d.clearHeightM),
            usableAreaM2: num(d.usableAreaM2), floorLoadKgM2: num(d.floorLoadKgM2),
          })}>{t('Guardar medidas')}</button>
        </div>
      )}
      <h2>{t('Ocupación')}</h2>
      <div className="row" role="tablist" aria-label={t('Agrupar ocupación')}>
        {(['zone', 'aisle', 'rack'] as const).map((k) => <button key={k} role="tab" aria-selected={by === k} className={by === k ? '' : 'secondary'} onClick={() => setBy(k)}>{{ zone: t('Por zona'), aisle: t('Por pasillo'), rack: t('Por rack') }[k]}</button>)}
      </div>
      {total && (
        <div className="tiles">
          <Kpi label={t('Posiciones ocupadas')} value={t('{occupied} de {positions}', { occupied: String(total.occupied), positions: String(total.positions) })} hint={total.positions_pct != null ? `${total.positions_pct}%` : undefined} />
          <Kpi label={t('Volumen usado (m³)')} value={String(Math.round(Number(total.used_m3) * 100) / 100)} hint={total.volume_pct != null ? t('{volume_pct}% de {capacity} m³', { volume_pct: String(total.volume_pct), capacity: Math.round(Number(total.capacity_m3) * 100) / 100 }) : t('sin medidas de ubicación')} />
        </div>
      )}
      {occ.data && <DataTable rows={occ.data.rows} name={`ocupacion-${by}`} columns={['grp', 'positions', 'occupied', 'positions_pct', 'capacity_m3', 'used_m3', 'volume_pct', 'weight_pct']} />}
      <h2>{t('Pasillos')}</h2>
      {layout.data && <DataTable rows={layout.data.aisles} name="pasillos" />}
      {can('location.update') && (
        <div className="row">
          <input aria-label={t('Pasillo')} placeholder={t('Pasillo')} value={a.code} onChange={(e) => setA({ ...a, code: e.target.value })} />
          <input aria-label={t('Ancho del pasillo')} placeholder={t('Ancho m')} value={a.widthM} onChange={(e) => setA({ ...a, widthM: e.target.value })} />
          <input aria-label={t('Largo del pasillo')} placeholder={t('Largo m')} value={a.lengthM} onChange={(e) => setA({ ...a, lengthM: e.target.value })} />
          <select aria-label={t('Equipo')} value={a.equipment} onChange={(e) => setA({ ...a, equipment: e.target.value })}>{opts(EQUIPMENT)}</select>
          <button onClick={() => run('aisle.set', { warehouseCode: warehouse, code: a.code, widthM: num(a.widthM), lengthM: num(a.lengthM), equipment: a.equipment })}>{t('Guardar pasillo')}</button>
        </div>
      )}
      <h2>{t('Racks')}</h2>
      {layout.data && <DataTable rows={layout.data.racks} name="racks" />}
      {can('location.generate') && (
        <>
          <p className="muted">{t('Ejemplo: rack selectivo para tarima de 1.20 × 1.00 m, larguero de 270 cm (dos tarimas), fondo de 100 cm, tres niveles de 2,000 kg.')}</p>
          <div className="row">
            {(['zoneCode', 'aisleCode', 'code'] as const).map((k) => (
              <input key={k} aria-label={k} placeholder={{ zoneCode: t('Zona'), aisleCode: t('Pasillo'), code: t('Bahía') }[k]} value={r[k]} onChange={(e) => setR({ ...r, [k]: e.target.value })} />
            ))}
            <select aria-label={t('Tipo de rack')} value={r.rackType} onChange={(e) => setR({ ...r, rackType: e.target.value })}>{opts(RACK_TYPES)}</select>
          </div>
          <div className="row">
            {(['heightCm', 'widthCm', 'depthCm', 'levels', 'positionsPerLevel', 'levelLoadKg'] as const).map((k) => (
              <div key={k}><label htmlFor={`rk-${k}`}>{{ heightCm: t('Alto cm'), widthCm: t('Frente cm'), depthCm: t('Fondo cm'), levels: t('Niveles'), positionsPerLevel: t('Posiciones por nivel'), levelLoadKg: t('Kg por nivel') }[k]}</label>
                <input id={`rk-${k}`} value={r[k]} onChange={(e) => setR({ ...r, [k]: e.target.value })} /></div>
            ))}
            <button onClick={() => run('rack.create', {
              warehouseCode: warehouse, zoneCode: r.zoneCode, aisleCode: r.aisleCode, code: r.code, rackType: r.rackType,
              heightCm: Number(r.heightCm), widthCm: Number(r.widthCm), depthCm: Number(r.depthCm), levels: Number(r.levels),
              positionsPerLevel: Number(r.positionsPerLevel), levelLoadKg: num(r.levelLoadKg),
            })}>{t('Crear rack y ubicaciones')}</button>
          </div>
        </>
      )}
      {view}
      {[layout, occ].map((q, i) => q.error && <Notice key={i} kind="err">{q.error.message}</Notice>)}
    </div>
  );
}

// ---------------------------------------------------------------------
function ItemProfile({ warehouse }: { warehouse: string }) {
  const [sku, setSku] = useState('');
  const [asked, setAsked] = useState('');
  const p = useQuery<{ family: string | null; itemClass: string | null; groups: Row[]; sources: Row[]; putaway: Row; rotation: { value: unknown; source: Row } }>(
    'view.item_storage_profile', { warehouseCode: warehouse, sku: asked }, !!asked);
  return (
    <div>
      <h2>{t('¿Por qué este artículo va donde va?')}</h2>
      <div className="row">
        <input aria-label={t('SKU')} placeholder={t('SKU o código de barras')} value={sku} onChange={(e) => setSku(e.target.value)} />
        <button onClick={() => setAsked(sku.trim())}>{t('Consultar')}</button>
      </div>
      {p.error && <Notice kind="err">{p.error.message}</Notice>}
      {p.data && (
        <>
          <div className="tiles">
            <Kpi label={t('Familia')} value={p.data.family ?? '—'} />
            <Kpi label={t('Clase')} value={p.data.itemClass ?? '—'} />
            <Kpi label={t('Grupos')} value={p.data.groups.map((g) => g.code).join(', ') || '—'} />
            <Kpi label={t('Rotación')} value={String(p.data.rotation.value)} hint={t('de {nivel}', { nivel: nombreValor(String(p.data.rotation.source.scopeKind)) }, 'nivel de donde sale el valor')} />
          </div>
          <h3>{t('De dónde salen sus grupos')}</h3>
          <DataTable rows={p.data.sources} name="origen-grupos" />
          <h3>{t('Preferencias de acomodo')}</h3>
          <DataTable rows={[p.data.putaway]} name="preferencias" />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Normas de seguridad por ubicación (core/location-safety.ts en el servidor).
const SAFETY_RULES: [string, string][] = [
  ['heavy_level', m('Pesados por nivel')], ['heavy_height', m('Pesados por altura')], ['load_height', m('Alto máximo de estiba')], ['safety_data_missing', m('Datos faltantes')],
];

function Safety({ warehouse }: { warehouse: string }) {
  const { can } = useSession();
  const exceptions = useQuery<Row[]>('view.safety_exceptions', { warehouseCode: warehouse }, can('view.safety_exceptions'));
  const { run, view } = useRunner(() => exceptions.reload());
  const [q, setQ] = useState({ locationCode: '', sku: '', qty: '1' });
  const [asked, setAsked] = useState<typeof q | null>(null);
  const check = useQuery<{ ok: boolean; message: string | null; ruleLabel: string | null; overridable: boolean; physicalLimit: boolean; warnings: string[];
    unit: Row | null; baseHeightCm: number | null; level: number | null; rack: string | null }>(
    'view.location_safety', { warehouseCode: warehouse, locationCode: asked?.locationCode, sku: asked?.sku, qty: Number(asked?.qty) }, !!asked);
  const [p, setP] = useState({ aisleCode: '', code: '', levelLoadsKg: '', bayLoadKg: '', frameLoadKg: '', manufacturer: '', plateReference: '' });
  const [g, setG] = useState({ locationCode: '', rule: 'heavy_level', sku: '', reason: '', hours: '8', maxUses: '1' });
  const [rv, setRv] = useState({ id: '', reason: '' });
  const c = check.data;
  const unit = c?.unit;
  return (
    <div>
      <h2>{t('¿Entra aquí?')}</h2>
      <p className="muted">
        {t('Revisa sin mover nada si una cantidad de un artículo puede entrar a una ubicación: capacidad, carga del rack y normas de seguridad (que quepa, pesados abajo, alto de estiba, peso por altura del equipo y datos faltantes).')}
      </p>
      <div className="row">
        <input aria-label={t('Ubicación a revisar')} placeholder={t('Ubicación')} value={q.locationCode} onChange={(e) => setQ({ ...q, locationCode: e.target.value })} />
        <input aria-label={t('SKU a revisar')} placeholder={t('SKU')} value={q.sku} onChange={(e) => setQ({ ...q, sku: e.target.value })} />
        <input aria-label={t('Cantidad a revisar')} placeholder={t('Cantidad')} value={q.qty} onChange={(e) => setQ({ ...q, qty: e.target.value })} />
        <button onClick={() => setAsked({ locationCode: q.locationCode.trim(), sku: q.sku.trim(), qty: q.qty })}>{t('Revisar')}</button>
      </div>
      {check.error && <Notice kind="err">{check.error.message}</Notice>}
      {c && (
        <>
          <div className="tiles">
            <Kpi label={t('Unidad que entra')} value={unit ? String(unit.label) : t('sin medidas')}
              hint={unit ? [unit.lengthCm, unit.widthCm, unit.heightCm].map((x) => (x == null ? '?' : String(x))).join(' × ') + ' cm' : undefined} />
            <Kpi label={t('Altura de la base')} value={c.baseHeightCm != null ? `${c.baseHeightCm} cm` : '—'} hint={c.level != null ? t('nivel {level}', { level: c.level }) : undefined} />
            <Kpi label={t('Rack')} value={c.rack ?? '—'} />
          </div>
          {c.ok
            ? <Notice kind="ok">{t('Sí entra.')}</Notice>
            : <Notice kind="err">{c.ruleLabel ? `${c.ruleLabel}: ` : ''}{c.message} {c.physicalLimit ? t('Es un límite físico: no tiene excepción.') : c.overridable ? t('Un supervisor puede autorizar una excepción con motivo.') : ''}</Notice>}
          {c.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
        </>
      )}

      {can('rack.set_load_data') && (
        <>
          <h2>{t('Placa del fabricante del rack')}</h2>
          <p className="muted">{t('Carga por par de largueros de cada nivel (de abajo hacia arriba, separadas por coma), de la bahía y de un marco. La carga del rack nunca se excede.')}</p>
          <div className="row">
            <input aria-label={t('Pasillo del rack')} placeholder={t('Pasillo')} value={p.aisleCode} onChange={(e) => setP({ ...p, aisleCode: e.target.value })} />
            <input aria-label={t('Bahía del rack')} placeholder={t('Bahía')} value={p.code} onChange={(e) => setP({ ...p, code: e.target.value })} />
            <input aria-label={t('Kg por nivel')} placeholder={t('Kg por nivel: 2000, 2000, 1500')} value={p.levelLoadsKg} onChange={(e) => setP({ ...p, levelLoadsKg: e.target.value })} />
            <input aria-label={t('Kg por bahía')} placeholder={t('Kg bahía')} value={p.bayLoadKg} onChange={(e) => setP({ ...p, bayLoadKg: e.target.value })} />
            <input aria-label={t('Kg por marco')} placeholder={t('Kg marco')} value={p.frameLoadKg} onChange={(e) => setP({ ...p, frameLoadKg: e.target.value })} />
            <input aria-label={t('Marca del rack')} placeholder={t('Marca')} value={p.manufacturer} onChange={(e) => setP({ ...p, manufacturer: e.target.value })} />
            <input aria-label={t('Folio de la placa')} placeholder={t('Folio de la placa')} value={p.plateReference} onChange={(e) => setP({ ...p, plateReference: e.target.value })} />
            <button onClick={() => run('rack.set_load_data', {
              warehouseCode: warehouse, aisleCode: p.aisleCode, code: p.code,
              levelLoadsKg: p.levelLoadsKg.trim() ? codes(p.levelLoadsKg).map(Number) : undefined,
              bayLoadKg: num(p.bayLoadKg), frameLoadKg: num(p.frameLoadKg),
              manufacturer: p.manufacturer.trim() || undefined, plateReference: p.plateReference.trim() || undefined,
            })}>{t('Guardar placa')}</button>
          </div>
        </>
      )}

      <h2>{t('Excepciones de seguridad')}</h2>
      <p className="muted">
        {t('Un supervisor autoriza, con motivo, que una norma de política no detenga movimientos a una ubicación (por unas horas y un número de usos). Los límites físicos (carga del rack, peso de la ubicación, que no quepa, peso por altura del equipo) no tienen excepción.')}
      </p>
      {exceptions.data && <DataTable rows={exceptions.data} name="excepciones-seguridad"
        columns={['location', 'rule', 'sku', 'reason', 'used_count', 'max_uses', 'expires_at', 'granted_by', 'live', 'revoked_at', 'id']} />}
      {exceptions.error && <Notice kind="err">{exceptions.error.message}</Notice>}
      {can('safety_exception.grant') && (
        <div className="row">
          <input aria-label={t('Ubicación de la excepción')} placeholder={t('Ubicación')} value={g.locationCode} onChange={(e) => setG({ ...g, locationCode: e.target.value })} />
          <select aria-label={t('Norma')} value={g.rule} onChange={(e) => setG({ ...g, rule: e.target.value })}>{opts(SAFETY_RULES)}</select>
          <input aria-label={t('SKU de la excepción')} placeholder={t('SKU (vacío = cualquiera)')} value={g.sku} onChange={(e) => setG({ ...g, sku: e.target.value })} />
          <input aria-label={t('Motivo de la excepción')} placeholder={t('Motivo')} value={g.reason} onChange={(e) => setG({ ...g, reason: e.target.value })} />
          <input aria-label={t('Horas')} placeholder={t('Horas')} value={g.hours} onChange={(e) => setG({ ...g, hours: e.target.value })} />
          <input aria-label={t('Usos')} placeholder={t('Usos')} value={g.maxUses} onChange={(e) => setG({ ...g, maxUses: e.target.value })} />
          <button onClick={() => run('safety_exception.grant', {
            warehouseCode: warehouse, locationCode: g.locationCode, rule: g.rule, sku: g.sku.trim() || undefined,
            reason: g.reason, hours: Number(g.hours), maxUses: Number(g.maxUses),
          })}>{t('Autorizar')}</button>
        </div>
      )}
      {can('safety_exception.revoke') && (
        <div className="row">
          <input aria-label={t('Id de la excepción')} placeholder={t('Id de la excepción')} value={rv.id} onChange={(e) => setRv({ ...rv, id: e.target.value })} />
          <input aria-label={t('Motivo para retirar')} placeholder={t('Motivo')} value={rv.reason} onChange={(e) => setRv({ ...rv, reason: e.target.value })} />
          <button className="secondary" onClick={() => run('safety_exception.revoke', { id: rv.id.trim(), reason: rv.reason })}>{t('Retirar')}</button>
        </div>
      )}
      {view}
    </div>
  );
}
