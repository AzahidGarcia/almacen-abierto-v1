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

type Row = Record<string, unknown>;

const LEVELS: [string, string][] = [['department', 'Departamento'], ['family', 'Familia'], ['subfamily', 'Subfamilia']];
const CATEGORIES: [string, string][] = [
  ['temperature', 'Temperatura'], ['moisture', 'Humedad (seco / húmedo)'], ['food_safety', 'Inocuidad (crudo / listo)'], ['allergen', 'Alérgeno'],
  ['chemical', 'Químico'], ['hazard', 'Peligroso'], ['odor', 'Olor'], ['value', 'Alto valor'], ['fragile', 'Frágil'], ['size', 'Tamaño / peso'],
  ['pharma', 'Farmacia'], ['status', 'Estado (cuarentena, caduco)'], ['other', 'Otro'],
];
const SEPARATIONS: [string, string][] = [
  ['none', 'Permitido (anula una regla general)'], ['location', 'No en la misma ubicación'], ['adjacent', 'Ni en ubicaciones contiguas'],
  ['aisle', 'No en el mismo pasillo'], ['zone', 'No en la misma zona'], ['below', 'A siempre abajo de B'],
];
const EQUIPMENT: [string, string][] = [
  ['manual', 'A pie / carrito'], ['pallet_jack', 'Patín hidráulico'], ['walkie_stacker', 'Apilador'], ['counterbalance', 'Montacargas de contrapeso'],
  ['reach_truck', 'Montacargas retráctil (reach)'], ['order_picker', 'Order picker'], ['vna_turret', 'Pasillo muy angosto (VNA)'], ['other', 'Otro'],
];
const RACK_TYPES: [string, string][] = [
  ['selective', 'Selectivo'], ['double_deep', 'Doble profundidad'], ['drive_in', 'Drive-in'], ['push_back', 'Push-back'], ['pallet_flow', 'Dinámico de tarimas'],
  ['carton_flow', 'Dinámico de cajas'], ['cantilever', 'Cantiléver'], ['shelving', 'Anaquel'], ['mezzanine', 'Mezzanine'], ['mobile', 'Móvil'], ['floor_block', 'Estiba en piso'],
];

function useRunner(after?: () => unknown) {
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [extra, setExtra] = useState<string[]>([]);
  const run = async (name: string, input: unknown) => {
    try {
      const r = await command(name, input);
      setResult(r);
      const res = (r as { result?: { warnings?: string[]; currentConflicts?: { message: string }[] } }).result;
      setExtra([...(res?.warnings ?? []), ...(res?.currentConflicts ?? []).map((c) => `Ya guardado y fuera de regla: ${c.message}`)]);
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

const opts = (list: [string, string][]) => list.map(([v, t]) => <option key={v} value={v}>{t}</option>);
const num = (v: string) => (v.trim() === '' ? undefined : Number(v));
const codes = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);

export function Reglas() {
  const { warehouse } = useSession();
  const [tab, setTab] = useState<'families' | 'groups' | 'matrix' | 'physical' | 'item' | 'safety'>('families');
  const tabs: [typeof tab, string][] = [['families', 'Familias'], ['groups', 'Grupos'], ['matrix', 'Compatibilidad'], ['physical', 'Medidas y ocupación'], ['item', 'Por artículo'], ['safety', 'Seguridad por ubicación']];
  return (
    <div>
      <PageHead icon="sliders" title="Reglas de almacenaje">
        Familias de artículos, grupos de almacenamiento, qué no se puede guardar junto y a qué distancia, medidas de la nave y racks, y por qué cada artículo va donde va.
      </PageHead>
      <div className="row" role="tablist">
        {tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? '' : 'secondary'} onClick={() => setTab(k)}>{t}</button>)}
      </div>
      {tab === 'families' && <Families />}
      {tab === 'groups' && <Groups />}
      {!warehouse && tab !== 'families' && tab !== 'groups' && <Notice kind="warn">Elige un almacén arriba.</Notice>}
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
      <h2>Departamentos, familias y subfamilias</h2>
      <p className="muted">Lo que se configura en una familia (ajustes, grupos de almacenamiento) lo heredan sus artículos, salvo que el artículo diga otra cosa.</p>
      {list.data && <DataTable rows={list.data} name="familias" columns={['code', 'name', 'level', 'parent_code', 'items', 'groups']} />}
      {list.error && <Notice kind="err">{list.error.message}</Notice>}
      {can('item_family.create') && (
        <>
          <h3>Nueva</h3>
          <div className="row">
            <input aria-label="Código" placeholder="Código" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
            <input aria-label="Nombre" placeholder="Nombre" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <select aria-label="Nivel" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>{opts(LEVELS)}</select>
            {f.level !== 'department' && <input aria-label="Padre" placeholder="Código del padre" value={f.parentCode} onChange={(e) => setF({ ...f, parentCode: e.target.value })} />}
            <button onClick={() => run('item_family.create', { ...f, parentCode: f.level === 'department' ? undefined : f.parentCode })}>Crear</button>
          </div>
        </>
      )}
      {can('item.family_assign') && (
        <>
          <h3>Asignar artículos</h3>
          <div className="row">
            <input aria-label="Familia" placeholder="Familia" value={a.familyCode} onChange={(e) => setA({ ...a, familyCode: e.target.value })} />
            <input aria-label="SKUs" placeholder="SKUs separados por coma" value={a.skus} onChange={(e) => setA({ ...a, skus: e.target.value })} />
            <button onClick={() => run('item.family_assign', { familyCode: a.familyCode, skus: codes(a.skus) })}>Asignar</button>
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
      <h2>Grupos de almacenamiento</h2>
      <p className="muted">
        Un grupo dice qué tipo de cosa es para efectos de dónde se guarda. Un artículo puede tener varios y los hereda de su familia y de su clase;
        con "Quitar" un artículo deja de tener un grupo heredado.
      </p>
      {list.data && (
        <DataTable rows={list.data} name="grupos" columns={['code', 'name', 'category', 'preferred_zone_codes', 'items', 'classes', 'families', 'exclusions']}
          actions={(r) => <button className="secondary" onClick={() => setSel(String(r.code))}>Ver</button>} />
      )}
      {sel && members.data && (<><h3>Asignaciones de {sel}</h3><DataTable rows={members.data} name={`miembros-${sel}`} /></>)}
      {can('storage_group.create') && (
        <>
          <h3>Nuevo grupo</h3>
          <div className="row">
            <input aria-label="Código del grupo" placeholder="Código (SECO, HUMEDO...)" value={g.code} onChange={(e) => setG({ ...g, code: e.target.value })} />
            <input aria-label="Nombre del grupo" placeholder="Nombre" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
            <select aria-label="Categoría" value={g.category} onChange={(e) => setG({ ...g, category: e.target.value })}>{opts(CATEGORIES)}</select>
            <input aria-label="Zonas preferidas" placeholder="Zonas preferidas (coma)" value={g.zones} onChange={(e) => setG({ ...g, zones: e.target.value })} />
            <button onClick={() => run('storage_group.create', { code: g.code, name: g.name, category: g.category, preferredZoneCodes: codes(g.zones) })}>Crear</button>
          </div>
        </>
      )}
      {can('storage_group.assign') && (
        <>
          <h3>Asignar o quitar un grupo</h3>
          <div className="row">
            <input aria-label="Grupo" placeholder="Grupo" value={m.groupCode} onChange={(e) => setM({ ...m, groupCode: e.target.value })} />
            <select aria-label="A qué" value={m.targetKind} onChange={(e) => setM({ ...m, targetKind: e.target.value })}>
              {opts([['item_family', 'Familia'], ['item_class', 'Clase'], ['item', 'Artículo']])}
            </select>
            <input aria-label="Código destino" placeholder="Código o SKU" value={m.targetCode} onChange={(e) => setM({ ...m, targetCode: e.target.value })} />
            <select aria-label="Modo" value={m.mode} onChange={(e) => setM({ ...m, mode: e.target.value })}>{opts([['include', 'Asignar'], ['exclude', 'Quitar (no heredar)']])}</select>
            <button onClick={() => run('storage_group.assign', m)}>Guardar</button>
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
    if (hit.separation === 'below') return hit.group_a === a ? `↓ abajo de ${b}` : `↑ arriba de ${b}`;
    return String(matrix.data!.labels[String(hit.separation)] ?? hit.separation);
  };
  return (
    <div>
      <h2>Matriz de compatibilidad</h2>
      <div className="row">
        <label htmlFor="mz">Ver la regla efectiva en la zona</label>
        <input id="mz" placeholder="(todo el almacén)" value={zone} onChange={(e) => setZone(e.target.value)} />
      </div>
      {groups.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Grupo</th>{groups.map((g) => <th key={String(g.code)}>{String(g.code)}</th>)}</tr></thead>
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
          <h3>Fijar una regla</h3>
          <div className="row">
            <input aria-label="Grupo A" placeholder="Grupo A" value={r.groupA} onChange={(e) => setR({ ...r, groupA: e.target.value })} />
            <select aria-label="Separación" value={r.separation} onChange={(e) => setR({ ...r, separation: e.target.value })}>{opts(SEPARATIONS)}</select>
            <input aria-label="Grupo B" placeholder="Grupo B" value={r.groupB} onChange={(e) => setR({ ...r, groupB: e.target.value })} />
            <select aria-label="Ámbito" value={r.scope} onChange={(e) => setR({ ...r, scope: e.target.value })}>
              {opts([['org', 'Toda la organización'], ['warehouse', `Almacén ${warehouse}`], ['zone', 'Una zona']])}
            </select>
            {r.scope === 'zone' && <input aria-label="Zona de la regla" placeholder="Zona" value={r.zoneCode} onChange={(e) => setR({ ...r, zoneCode: e.target.value })} />}
            <input aria-label="Nota" placeholder="Por qué (fuente, norma)" value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} />
            <button onClick={() => run('storage_group.rule_set', {
              groupA: r.groupA, groupB: r.groupB, separation: r.separation, note: r.note || undefined,
              warehouseCode: r.scope === 'org' ? undefined : warehouse, zoneCode: r.scope === 'zone' ? r.zoneCode : undefined,
            })}>Guardar regla</button>
          </div>
        </>
      )}
      <h2>Restricciones por zona y ubicación</h2>
      {restrictions.data && <DataTable rows={restrictions.data} name="restricciones" />}
      {can('storage_group.restrict') && (
        <div className="row">
          <select aria-label="Zona o ubicación" value={x.target} onChange={(e) => setX({ ...x, target: e.target.value })}>{opts([['zone', 'Zona'], ['location', 'Ubicación']])}</select>
          <input aria-label="Código de zona o ubicación" placeholder="Código" value={x.code} onChange={(e) => setX({ ...x, code: e.target.value })} />
          <select aria-label="Modo de restricción" value={x.mode} onChange={(e) => setX({ ...x, mode: e.target.value })}>{opts([['only', 'Solo acepta'], ['deny', 'No acepta']])}</select>
          <input aria-label="Grupo restringido" placeholder="Grupo" value={x.groupCode} onChange={(e) => setX({ ...x, groupCode: e.target.value })} />
          <button onClick={() => run('storage_group.restrict', {
            warehouseCode: warehouse, groupCode: x.groupCode, mode: x.mode,
            zoneCode: x.target === 'zone' ? x.code : undefined, locationCode: x.target === 'location' ? x.code : undefined,
          })}>Guardar</button>
        </div>
      )}
      {can('location.update') && (
        <>
          <h3>Dividir una ubicación en compartimentos</h3>
          <p className="muted">Por ejemplo una repisa con lado seco y lado húmedo: sufijo y grupo que acepta, separados por coma (S:SECO, H:HUMEDO).</p>
          <div className="row">
            <input aria-label="Ubicación a dividir" placeholder="Ubicación" value={sub.locationCode} onChange={(e) => setSub({ ...sub, locationCode: e.target.value })} />
            <input aria-label="Compartimentos" value={sub.parts} onChange={(e) => setSub({ ...sub, parts: e.target.value })} />
            <button onClick={() => run('location.subdivide', {
              warehouseCode: warehouse, locationCode: sub.locationCode,
              compartments: codes(sub.parts).map((p) => { const [suffix, grp] = p.split(':'); return { suffix: suffix!.trim(), onlyGroups: grp ? [grp.trim()] : [] }; }),
            })}>Dividir</button>
          </div>
        </>
      )}
      {view}
      <h2>Inventario fuera de regla</h2>
      {conflicts.data && conflicts.data.length === 0 && <Notice kind="ok">Todo lo guardado cumple las reglas de grupos.</Notice>}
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
  const t = occ.data?.total;
  return (
    <div>
      <h2>Nave</h2>
      {b && (
        <div className="tiles">
          <Kpi label="Largo × ancho (m)" value={b.length_m ? `${b.length_m} × ${b.width_m}` : '—'} hint={b.gross_area_m2 ? `${b.gross_area_m2} m²` : 'sin medidas'} />
          <Kpi label="Altura libre (m)" value={String(b.clear_height_m ?? '—')} />
          <Kpi label="Superficie útil (m²)" value={String(b.usable_area_m2 ?? '—')} hint={b.usable_volume_m3 ? `${b.usable_volume_m3} m³ útiles` : undefined} />
          <Kpi label="Piso (kg/m²)" value={String(b.floor_load_kg_m2 ?? '—')} />
        </div>
      )}
      {can('warehouse.update') && (
        <div className="row">
          {(['lengthM', 'widthM', 'clearHeightM', 'usableAreaM2', 'floorLoadKgM2'] as const).map((k) => (
            <input key={k} aria-label={k} placeholder={{ lengthM: 'Largo m', widthM: 'Ancho m', clearHeightM: 'Altura libre m', usableAreaM2: 'Útil m²', floorLoadKgM2: 'Piso kg/m²' }[k]}
              value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
          ))}
          <button onClick={() => run('warehouse.dimensions_set', {
            warehouseCode: warehouse, lengthM: num(d.lengthM), widthM: num(d.widthM), clearHeightM: num(d.clearHeightM),
            usableAreaM2: num(d.usableAreaM2), floorLoadKgM2: num(d.floorLoadKgM2),
          })}>Guardar medidas</button>
        </div>
      )}
      <h2>Ocupación</h2>
      <div className="row" role="tablist" aria-label="Agrupar ocupación">
        {(['zone', 'aisle', 'rack'] as const).map((k) => <button key={k} role="tab" aria-selected={by === k} className={by === k ? '' : 'secondary'} onClick={() => setBy(k)}>{{ zone: 'Por zona', aisle: 'Por pasillo', rack: 'Por rack' }[k]}</button>)}
      </div>
      {t && (
        <div className="tiles">
          <Kpi label="Posiciones ocupadas" value={`${t.occupied} de ${t.positions}`} hint={t.positions_pct != null ? `${t.positions_pct}%` : undefined} />
          <Kpi label="Volumen usado (m³)" value={String(Math.round(Number(t.used_m3) * 100) / 100)} hint={t.volume_pct != null ? `${t.volume_pct}% de ${Math.round(Number(t.capacity_m3) * 100) / 100} m³` : 'sin medidas de ubicación'} />
        </div>
      )}
      {occ.data && <DataTable rows={occ.data.rows} name={`ocupacion-${by}`} columns={['grp', 'positions', 'occupied', 'positions_pct', 'capacity_m3', 'used_m3', 'volume_pct', 'weight_pct']} />}
      <h2>Pasillos</h2>
      {layout.data && <DataTable rows={layout.data.aisles} name="pasillos" />}
      {can('location.update') && (
        <div className="row">
          <input aria-label="Pasillo" placeholder="Pasillo" value={a.code} onChange={(e) => setA({ ...a, code: e.target.value })} />
          <input aria-label="Ancho del pasillo" placeholder="Ancho m" value={a.widthM} onChange={(e) => setA({ ...a, widthM: e.target.value })} />
          <input aria-label="Largo del pasillo" placeholder="Largo m" value={a.lengthM} onChange={(e) => setA({ ...a, lengthM: e.target.value })} />
          <select aria-label="Equipo" value={a.equipment} onChange={(e) => setA({ ...a, equipment: e.target.value })}>{opts(EQUIPMENT)}</select>
          <button onClick={() => run('aisle.set', { warehouseCode: warehouse, code: a.code, widthM: num(a.widthM), lengthM: num(a.lengthM), equipment: a.equipment })}>Guardar pasillo</button>
        </div>
      )}
      <h2>Racks</h2>
      {layout.data && <DataTable rows={layout.data.racks} name="racks" />}
      {can('location.generate') && (
        <>
          <p className="muted">Ejemplo: rack selectivo para tarima de 1.20 × 1.00 m, larguero de 270 cm (dos tarimas), fondo de 100 cm, tres niveles de 2,000 kg.</p>
          <div className="row">
            {(['zoneCode', 'aisleCode', 'code'] as const).map((k) => (
              <input key={k} aria-label={k} placeholder={{ zoneCode: 'Zona', aisleCode: 'Pasillo', code: 'Bahía' }[k]} value={r[k]} onChange={(e) => setR({ ...r, [k]: e.target.value })} />
            ))}
            <select aria-label="Tipo de rack" value={r.rackType} onChange={(e) => setR({ ...r, rackType: e.target.value })}>{opts(RACK_TYPES)}</select>
          </div>
          <div className="row">
            {(['heightCm', 'widthCm', 'depthCm', 'levels', 'positionsPerLevel', 'levelLoadKg'] as const).map((k) => (
              <div key={k}><label htmlFor={`rk-${k}`}>{{ heightCm: 'Alto cm', widthCm: 'Frente cm', depthCm: 'Fondo cm', levels: 'Niveles', positionsPerLevel: 'Posiciones por nivel', levelLoadKg: 'Kg por nivel' }[k]}</label>
                <input id={`rk-${k}`} value={r[k]} onChange={(e) => setR({ ...r, [k]: e.target.value })} /></div>
            ))}
            <button onClick={() => run('rack.create', {
              warehouseCode: warehouse, zoneCode: r.zoneCode, aisleCode: r.aisleCode, code: r.code, rackType: r.rackType,
              heightCm: Number(r.heightCm), widthCm: Number(r.widthCm), depthCm: Number(r.depthCm), levels: Number(r.levels),
              positionsPerLevel: Number(r.positionsPerLevel), levelLoadKg: num(r.levelLoadKg),
            })}>Crear rack y ubicaciones</button>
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
      <h2>¿Por qué este artículo va donde va?</h2>
      <div className="row">
        <input aria-label="SKU" placeholder="SKU o código de barras" value={sku} onChange={(e) => setSku(e.target.value)} />
        <button onClick={() => setAsked(sku.trim())}>Consultar</button>
      </div>
      {p.error && <Notice kind="err">{p.error.message}</Notice>}
      {p.data && (
        <>
          <div className="tiles">
            <Kpi label="Familia" value={p.data.family ?? '—'} />
            <Kpi label="Clase" value={p.data.itemClass ?? '—'} />
            <Kpi label="Grupos" value={p.data.groups.map((g) => g.code).join(', ') || '—'} />
            <Kpi label="Rotación" value={String(p.data.rotation.value)} hint={`de ${String(p.data.rotation.source.scopeKind)}`} />
          </div>
          <h3>De dónde salen sus grupos</h3>
          <DataTable rows={p.data.sources} name="origen-grupos" />
          <h3>Preferencias de acomodo</h3>
          <DataTable rows={[p.data.putaway]} name="preferencias" />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Normas de seguridad por ubicación (core/location-safety.ts en el servidor).
const SAFETY_RULES: [string, string][] = [
  ['heavy_level', 'Pesados por nivel'], ['heavy_height', 'Pesados por altura'], ['load_height', 'Alto máximo de estiba'], ['safety_data_missing', 'Datos faltantes'],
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
      <h2>¿Entra aquí?</h2>
      <p className="muted">
        Revisa sin mover nada si una cantidad de un artículo puede entrar a una ubicación: capacidad, carga del rack y normas de seguridad
        (que quepa, pesados abajo, alto de estiba, peso por altura del equipo y datos faltantes).
      </p>
      <div className="row">
        <input aria-label="Ubicación a revisar" placeholder="Ubicación" value={q.locationCode} onChange={(e) => setQ({ ...q, locationCode: e.target.value })} />
        <input aria-label="SKU a revisar" placeholder="SKU" value={q.sku} onChange={(e) => setQ({ ...q, sku: e.target.value })} />
        <input aria-label="Cantidad a revisar" placeholder="Cantidad" value={q.qty} onChange={(e) => setQ({ ...q, qty: e.target.value })} />
        <button onClick={() => setAsked({ locationCode: q.locationCode.trim(), sku: q.sku.trim(), qty: q.qty })}>Revisar</button>
      </div>
      {check.error && <Notice kind="err">{check.error.message}</Notice>}
      {c && (
        <>
          <div className="tiles">
            <Kpi label="Unidad que entra" value={unit ? String(unit.label) : 'sin medidas'}
              hint={unit ? [unit.lengthCm, unit.widthCm, unit.heightCm].map((x) => (x == null ? '?' : String(x))).join(' × ') + ' cm' : undefined} />
            <Kpi label="Altura de la base" value={c.baseHeightCm != null ? `${c.baseHeightCm} cm` : '—'} hint={c.level != null ? `nivel ${c.level}` : undefined} />
            <Kpi label="Rack" value={c.rack ?? '—'} />
          </div>
          {c.ok
            ? <Notice kind="ok">Sí entra.</Notice>
            : <Notice kind="err">{c.ruleLabel ? `${c.ruleLabel}: ` : ''}{c.message} {c.physicalLimit ? 'Es un límite físico: no tiene excepción.' : c.overridable ? 'Un supervisor puede autorizar una excepción con motivo.' : ''}</Notice>}
          {c.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
        </>
      )}

      {can('rack.set_load_data') && (
        <>
          <h2>Placa del fabricante del rack</h2>
          <p className="muted">Carga por par de largueros de cada nivel (de abajo hacia arriba, separadas por coma), de la bahía y de un marco. La carga del rack nunca se excede.</p>
          <div className="row">
            <input aria-label="Pasillo del rack" placeholder="Pasillo" value={p.aisleCode} onChange={(e) => setP({ ...p, aisleCode: e.target.value })} />
            <input aria-label="Bahía del rack" placeholder="Bahía" value={p.code} onChange={(e) => setP({ ...p, code: e.target.value })} />
            <input aria-label="Kg por nivel" placeholder="Kg por nivel: 2000, 2000, 1500" value={p.levelLoadsKg} onChange={(e) => setP({ ...p, levelLoadsKg: e.target.value })} />
            <input aria-label="Kg por bahía" placeholder="Kg bahía" value={p.bayLoadKg} onChange={(e) => setP({ ...p, bayLoadKg: e.target.value })} />
            <input aria-label="Kg por marco" placeholder="Kg marco" value={p.frameLoadKg} onChange={(e) => setP({ ...p, frameLoadKg: e.target.value })} />
            <input aria-label="Marca del rack" placeholder="Marca" value={p.manufacturer} onChange={(e) => setP({ ...p, manufacturer: e.target.value })} />
            <input aria-label="Folio de la placa" placeholder="Folio de la placa" value={p.plateReference} onChange={(e) => setP({ ...p, plateReference: e.target.value })} />
            <button onClick={() => run('rack.set_load_data', {
              warehouseCode: warehouse, aisleCode: p.aisleCode, code: p.code,
              levelLoadsKg: p.levelLoadsKg.trim() ? codes(p.levelLoadsKg).map(Number) : undefined,
              bayLoadKg: num(p.bayLoadKg), frameLoadKg: num(p.frameLoadKg),
              manufacturer: p.manufacturer.trim() || undefined, plateReference: p.plateReference.trim() || undefined,
            })}>Guardar placa</button>
          </div>
        </>
      )}

      <h2>Excepciones de seguridad</h2>
      <p className="muted">
        Un supervisor autoriza, con motivo, que una norma de política no detenga movimientos a una ubicación (por unas horas y un número de usos).
        Los límites físicos (carga del rack, peso de la ubicación, que no quepa, peso por altura del equipo) no tienen excepción.
      </p>
      {exceptions.data && <DataTable rows={exceptions.data} name="excepciones-seguridad"
        columns={['location', 'rule', 'sku', 'reason', 'used_count', 'max_uses', 'expires_at', 'granted_by', 'live', 'revoked_at', 'id']} />}
      {exceptions.error && <Notice kind="err">{exceptions.error.message}</Notice>}
      {can('safety_exception.grant') && (
        <div className="row">
          <input aria-label="Ubicación de la excepción" placeholder="Ubicación" value={g.locationCode} onChange={(e) => setG({ ...g, locationCode: e.target.value })} />
          <select aria-label="Norma" value={g.rule} onChange={(e) => setG({ ...g, rule: e.target.value })}>{opts(SAFETY_RULES)}</select>
          <input aria-label="SKU de la excepción" placeholder="SKU (vacío = cualquiera)" value={g.sku} onChange={(e) => setG({ ...g, sku: e.target.value })} />
          <input aria-label="Motivo de la excepción" placeholder="Motivo" value={g.reason} onChange={(e) => setG({ ...g, reason: e.target.value })} />
          <input aria-label="Horas" placeholder="Horas" value={g.hours} onChange={(e) => setG({ ...g, hours: e.target.value })} />
          <input aria-label="Usos" placeholder="Usos" value={g.maxUses} onChange={(e) => setG({ ...g, maxUses: e.target.value })} />
          <button onClick={() => run('safety_exception.grant', {
            warehouseCode: warehouse, locationCode: g.locationCode, rule: g.rule, sku: g.sku.trim() || undefined,
            reason: g.reason, hours: Number(g.hours), maxUses: Number(g.maxUses),
          })}>Autorizar</button>
        </div>
      )}
      {can('safety_exception.revoke') && (
        <div className="row">
          <input aria-label="Id de la excepción" placeholder="Id de la excepción" value={rv.id} onChange={(e) => setRv({ ...rv, id: e.target.value })} />
          <input aria-label="Motivo para retirar" placeholder="Motivo" value={rv.reason} onChange={(e) => setRv({ ...rv, reason: e.target.value })} />
          <button className="secondary" onClick={() => run('safety_exception.revoke', { id: rv.id.trim(), reason: rv.reason })}>Retirar</button>
        </div>
      )}
      {view}
    </div>
  );
}
