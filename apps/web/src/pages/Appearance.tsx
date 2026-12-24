// Editor de apariencia: temas listos, colores, tipografía, forma, densidad y
// logo. Todo se ve al instante (vista previa) y se guarda con el comando
// setting.set, que rechaza combinaciones ilegibles (contraste menor a 4.5:1).
// Abajo, "Paquete de tema": un archivo .json (hecho por un diseñador o una IA)
// que se revisa con lib/themePackage.ts antes de probarlo o guardarlo.
// Guía: docs/manuales/temas.md.
import { useEffect, useState } from 'react';
import { contrast, readableOn } from '../lib/color';
import { activePackage, applyTheme, packageFromTheme, setTrialPackage } from '../lib/theme';
import { FONTS, THEMES, fullTheme, type FontChoice, type Theme } from '../lib/themes';
import { validarPaqueteTema, type PaqueteTema, type ResultadoPaquete } from '../lib/themePackage';
import { download } from '../lib/csv';
import { Brand, Icon } from '../components/Icon';
import { Notice } from '../components/ui';

const COLORS: { key: keyof Theme; label: string; help: string }[] = [
  { key: 'primary', label: 'Color principal', help: 'Botones y enlaces' },
  { key: 'accent', label: 'Acento', help: 'Lo que debe llamar la atención' },
  { key: 'nav', label: 'Menú lateral', help: 'Fondo del menú' },
  { key: 'background', label: 'Fondo', help: 'Detrás de todo' },
  { key: 'surface', label: 'Tarjetas', help: 'Tablas y formularios' },
  { key: 'text', label: 'Texto', help: 'Letra principal' },
];

/** Revisa que cada combinación de colores se pueda leer. */
export function contrastIssues(t: Theme): { where: string; ratio: number }[] {
  const pairs: [string, string, string][] = [
    [t.text, t.background, 'Texto sobre el fondo'],
    [t.text, t.surface, 'Texto sobre las tarjetas'],
    [readableOn(t.primary), t.primary, 'Botones'],
    [readableOn(t.nav), t.nav, 'Menú'],
  ];
  return pairs.map(([a, b, where]) => ({ where, ratio: contrast(a, b) })).filter((p) => p.ratio < 4.5);
}

/** Guardar o quitar el paquete de la organización (o del almacén). */
export interface PackageActions {
  save: (p: PaqueteTema) => Promise<boolean>;
  clear: () => Promise<boolean>;
}

export function Appearance({ initial, onSave, packageActions }: {
  initial: Partial<Theme>; onSave: (t: Theme) => Promise<unknown>; packageActions?: PackageActions;
}) {
  const [draft, setDraft] = useState<Theme>(fullTheme(initial));
  const [logoError, setLogoError] = useState<string | null>(null);
  useEffect(() => setDraft(fullTheme(initial)), [initial]);

  const update = (patch: Partial<Theme>, keepPreset = false) => {
    const next = { ...draft, ...patch, preset: keepPreset ? draft.preset : 'personalizado' };
    setDraft(next);
    applyTheme(next); // vista previa inmediata en toda la app
  };
  const choosePreset = (id: string) => {
    const next = { ...THEMES[id]!.theme, brandName: draft.brandName, logo: draft.logo };
    setDraft(next);
    applyTheme(next);
  };
  const onLogo = (file: File | undefined) => {
    setLogoError(null);
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setLogoError('Usa una imagen PNG, JPEG o WebP.');
    if (file.size > 150_000) return setLogoError('El logo debe pesar menos de 150 KB.');
    const reader = new FileReader();
    reader.onload = () => update({ logo: String(reader.result) }, true);
    reader.readAsDataURL(file);
  };
  const issues = contrastIssues(draft);

  return (
    <div className="stack">
      <div className="card">
        <h2><Icon name="palette" /> Temas listos</h2>
        <p className="muted small">Elige uno como punto de partida. Puedes ajustar cualquier color después.</p>
        <div className="presets">
          {Object.entries(THEMES).map(([id, p]) => (
            <button key={id} type="button" className={`preset${draft.preset === id ? ' selected' : ''}`} onClick={() => choosePreset(id)} aria-pressed={draft.preset === id}>
              <span className="swatches" aria-hidden>
                {[p.theme.nav, p.theme.primary, p.theme.accent, p.theme.background].map((c) => <span key={c} style={{ background: c }} />)}
              </span>
              <strong>{p.label}</strong>
              <span className="muted small">{p.description}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid">
        <div className="card">
          <h2>Marca</h2>
          <label htmlFor="ap-name">Nombre que se muestra</label>
          <input id="ap-name" value={draft.brandName} maxLength={40} onChange={(e) => update({ brandName: e.target.value }, true)} />
          <label htmlFor="ap-logo">Logo (PNG, JPEG o WebP, máximo 150 KB)</label>
          <input id="ap-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onLogo(e.target.files?.[0])} />
          {logoError && <p className="contrast bad">{logoError}</p>}
          {draft.logo && <button type="button" className="secondary" style={{ marginTop: 8 }} onClick={() => update({ logo: undefined }, true)}>Quitar logo</button>}

          <h2 style={{ marginTop: 18 }}>Colores</h2>
          <div className="row">
            {COLORS.map((c) => (
              <div key={c.key} style={{ flex: '1 1 130px' }}>
                <label htmlFor={`ap-${c.key}`}>{c.label}</label>
                <input id={`ap-${c.key}`} type="color" value={String(draft[c.key])} onChange={(e) => update({ [c.key]: e.target.value } as Partial<Theme>)} />
                <span className="muted small">{c.help} · {String(draft[c.key])}</span>
              </div>
            ))}
          </div>
          {issues.map((i) => (
            <p key={i.where} className="contrast bad">{i.where}: contraste {i.ratio.toFixed(1)}:1, se necesita al menos 4.5:1.</p>
          ))}

          <h2 style={{ marginTop: 18 }}>Letra y forma</h2>
          <label htmlFor="ap-font">Tipografía</label>
          <select id="ap-font" value={draft.font} onChange={(e) => update({ font: e.target.value as FontChoice })}>
            {Object.entries(FONTS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
          </select>
          <div className="row">
            <div><label htmlFor="ap-fs">Tamaño de letra ({draft.fontScale.toFixed(2)}×)</label>
              <input id="ap-fs" type="range" min={0.85} max={1.6} step={0.05} value={draft.fontScale} onChange={(e) => update({ fontScale: Number(e.target.value) }, true)} /></div>
            <div><label htmlFor="ap-rad">Redondeo ({draft.radius} px)</label>
              <input id="ap-rad" type="range" min={0} max={24} value={draft.radius} onChange={(e) => update({ radius: Number(e.target.value) })} /></div>
          </div>
          <label htmlFor="ap-den">Densidad</label>
          <select id="ap-den" value={draft.density} onChange={(e) => update({ density: e.target.value as Theme['density'] }, true)}>
            <option value="comfortable">Cómoda (pantallas táctiles y guantes)</option>
            <option value="compact">Compacta (escritorio)</option>
          </select>
        </div>

        <div className="card">
          <h2>Vista previa</h2>
          {/* role="group": un div sin rol no puede llevar aria-label (axe aria-prohibited-attr). */}
          <div className="preview" role="group" aria-label="Vista previa del tema">
            <div className="pv-nav"><Brand name={draft.brandName || 'almacen-abierto'} logo={draft.logo} /></div>
            <div className="pv-body">
              <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="kpi"><div className="label">Pedidos a tiempo</div><div className="value">98.4%</div></div>
                <div className="kpi"><div className="label">Exactitud</div><div className="value">99.7%</div></div>
              </div>
              <div className="card" style={{ marginBottom: 0 }}>
                <div className="prompt" style={{ fontWeight: 700 }}>Escanea la ubicación origen</div>
                <input readOnly value="A-01-02" aria-label="Ejemplo de captura" style={{ fontFamily: 'var(--mono)' }} />
                <div className="row" style={{ marginTop: 10 }}>
                  <button type="button">Confirmar</button>
                  <button type="button" className="secondary">Saltar</button>
                </div>
                <p className="small" style={{ marginBottom: 0 }}><span className="badge ok">listo</span> <span className="badge warn">cuarentena</span> <span className="badge info">en surtido</span></p>
              </div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" disabled={issues.length > 0} onClick={() => void onSave(draft)}>Guardar apariencia</button>
            <button type="button" className="secondary" onClick={() => { const t = fullTheme(initial); setDraft(t); applyTheme(t); }}>Deshacer cambios</button>
          </div>
          <p className="muted small">Los cambios se ven al instante solo en tu pantalla. Al guardar, todo el equipo los ve.</p>
        </div>
      </div>
      <ThemePackageCard draft={draft} onSaveTheme={onSave} actions={packageActions} />
    </div>
  );
}

/**
 * Cargar un paquete de tema (.json): se revisa con las mismas reglas que el
 * servidor y `pnpm tema:validar`. Si pasa, se puede probar solo en este
 * dispositivo o guardar para todos.
 */
function ThemePackageCard({ draft, onSaveTheme, actions }: { draft: Theme; onSaveTheme: (t: Theme) => Promise<unknown>; actions?: PackageActions }) {
  const [revision, setRevision] = useState<ResultadoPaquete | null>(null);
  const [activo, setActivo] = useState(() => activePackage());
  const refrescar = () => setActivo(activePackage());
  useEffect(() => {
    window.addEventListener('tema-prueba', refrescar);
    return () => window.removeEventListener('tema-prueba', refrescar);
  }, []);

  const onFile = (file: File | undefined) => {
    setRevision(null);
    if (!file) return;
    if (file.size > 100_000) return setRevision({ ok: false, errores: ['El archivo pesa más de 100 KB; un paquete de tema no necesita tanto.'], avisos: [] });
    const reader = new FileReader();
    reader.onload = () => {
      try {
        // Se mide con los colores del editor: así se sabe si se lee bien con el tema de este equipo.
        setRevision(validarPaqueteTema(JSON.parse(String(reader.result)), { base: draft }));
      } catch {
        setRevision({ ok: false, errores: ['El archivo no es un JSON válido.'], avisos: [] });
      }
    };
    reader.readAsText(file);
  };
  const paquete = revision?.ok ? revision.paquete! : null;

  // Guardar para todos: los colores y la letra van al tema (ui.theme); variables y CSS, al paquete.
  const guardar = async () => {
    if (!paquete || !actions) return;
    const { tema, ...resto } = paquete;
    if (!(await actions.save(resto))) return;
    if (tema) await onSaveTheme({ ...draft, ...(tema as Partial<Theme>), preset: 'personalizado' });
    setTrialPackage(null);
    refrescar();
  };

  return (
    <div className="card">
      <h2><Icon name="upload" /> Paquete de tema (archivo)</h2>
      <p className="muted small">
        Un archivo .json con colores, letra, variables y un poco de CSS, hecho por un diseñador o una IA. Se revisa antes de usarlo:
        si algo no se lee bien o rompe la accesibilidad (contraste, foco, tamaños de la pistola, avisos), se rechaza y dice por qué.
        Los flujos no cambian: un tema solo cambia cómo se ve. Guía: docs/manuales/temas.md.
      </p>
      {activo && (
        <p>Paquete en uso: <strong>{activo.paquete.nombre}</strong> {activo.deEstePrueba ? '(prueba, solo en este dispositivo)' : '(guardado para todos)'}</p>
      )}
      <label htmlFor="ap-paquete">Archivo del paquete (.json)</label>
      <input id="ap-paquete" type="file" accept="application/json,.json" onChange={(e) => onFile(e.target.files?.[0])} />
      {revision && !revision.ok && (
        <Notice kind="err">
          No se puede usar este paquete:
          <ul>{revision.errores.map((e) => <li key={e}>{e}</li>)}</ul>
        </Notice>
      )}
      {paquete && <Notice kind="ok">«{paquete.nombre}» pasó la revisión de accesibilidad.</Notice>}
      {revision && revision.avisos.length > 0 && (
        <Notice kind="warn">
          Revisa también:
          <ul>{revision.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
        </Notice>
      )}
      <div className="row" style={{ marginTop: 10 }}>
        <button type="button" disabled={!paquete} onClick={() => { setTrialPackage(paquete); refrescar(); }}>Probar solo en este dispositivo</button>
        {actions && <button type="button" className="secondary" disabled={!paquete} onClick={() => void guardar()}>Guardar paquete para todos</button>}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        {activo?.deEstePrueba && <button type="button" className="secondary" onClick={() => { setTrialPackage(null); refrescar(); }}>Quitar el tema de prueba</button>}
        {activo && !activo.deEstePrueba && actions && (
          <button type="button" className="secondary" onClick={async () => { if (await actions.clear()) refrescar(); }}>Quitar el paquete de todos</button>
        )}
        <button type="button" className="secondary" onClick={() => download('tema-actual.json', JSON.stringify(packageFromTheme(draft, `Tema ${draft.brandName || 'actual'}`), null, 2), 'application/json')}>
          Descargar el tema actual como paquete
        </button>
      </div>
    </div>
  );
}
