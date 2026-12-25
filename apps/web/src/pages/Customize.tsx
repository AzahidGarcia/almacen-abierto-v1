// Personalizar sin programar: tema visual y variantes de pantallas RF.
// Todo pasa por los mismos comandos y validaciones del servidor: una variante
// que rompería el flujo se rechaza con el motivo y no se guarda.
import { useEffect, useState } from 'react';
import { command, query, type CommandResult } from '../lib/api';
import { useSession } from '../lib/session';
import { Appearance } from './Appearance';
import { t } from '../lib/i18n';
import { ResultNotice, PageHead } from '../components/ui';
import type { RfFlow } from '../rf/RfRunner';

const EXAMPLE = [
  { flow: 'pick', title: 'Surtir (solo escaneo)', requireScan: true, steps: [{ field: 'sku' }, { field: 'locationCode' }, { field: 'lotCode', hidden: true }] },
];

export function Customize() {
  const { theme, warehouse, reload } = useSession();
  const [level, setLevel] = useState<'org' | 'warehouse'>('org');
  const [variants, setVariants] = useState('');
  const [flows, setFlows] = useState<RfFlow[]>([]);
  const [result, setResult] = useState<CommandResult | Error | null>(null);

  useEffect(() => {
    void query<{ key: string; value: unknown }[]>('view.settings', { warehouseCode: warehouse ?? undefined }).then((all) => {
      const v = all.find((s) => s.key === 'ui.rf_variants')?.value;
      setVariants(JSON.stringify(Array.isArray(v) && v.length ? v : EXAMPLE, null, 2));
    }).catch(() => undefined);
    void query<RfFlow[]>('view.rf_flows', { warehouseCode: warehouse ?? undefined }).then(setFlows).catch(() => undefined);
  }, [warehouse]);

  const scope = level === 'warehouse' ? { scopeKind: 'warehouse', scopeCode: warehouse } : { scopeKind: 'org' };
  // Devuelve si se guardó, para que quien llama sepa si seguir (por ejemplo, el paquete de tema).
  const set = async (key: string, value: unknown, dryRun = false, name = 'setting.set') => {
    try {
      setResult(await command(name, name === 'setting.clear' ? { key, ...scope } : { key, ...scope, value }, { dryRun }));
      if (!dryRun) {
        await reload();
        setFlows(await query<RfFlow[]>('view.rf_flows', { warehouseCode: warehouse ?? undefined }));
      }
      return true;
    } catch (e) {
      setResult(e as Error);
      return false;
    }
  };

  return (
    <div>
      <PageHead icon="palette" title={t('Personalizar')}>{t('Apariencia y pantallas RF sin programar. Todo se valida antes de guardar, así que ningún cambio rompe un flujo.')}</PageHead>
      <div className="card">
        <label htmlFor="lvl">{t('Aplicar a')}</label>
        <select id="lvl" value={level} onChange={(e) => setLevel(e.target.value as 'org' | 'warehouse')} style={{ maxWidth: 320 }}>
          <option value="org">{t('Toda la organización')}</option>
          <option value="warehouse">{t('Solo el almacén {warehouse}', { warehouse })}</option>
        </select>
      </div>
      <ResultNotice result={result} />
      <Appearance initial={theme} onSave={(th) => set('ui.theme', th)}
        packageActions={{ save: (p) => set('ui.theme_package', p), clear: () => set('ui.theme_package', null, false, 'setting.clear') }} />
      <div className="card">
        <h2>{t('Pantallas RF')}</h2>
        <p className="muted">
          {t('Puedes reordenar pasos, cambiar textos, poner valores por defecto, ocultar pasos opcionales y obligar a escanear. No puedes quitar un dato obligatorio ni agregar campos que el comando no conoce: así no se rompe el flujo. Flujos: {flows}', { flows: flows.map((f) => `${f.id} (${f.steps.map((s) => s.field).join(', ')})`).join(' · ') })}
        </p>
        <textarea rows={14} value={variants} onChange={(e) => setVariants(e.target.value)} aria-label={t('Variantes en JSON')} />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="secondary" onClick={() => { try { void set('ui.rf_variants', JSON.parse(variants), true); } catch { setResult(new Error(t('JSON inválido'))); } }}>{t('Validar')}</button>
          <button onClick={() => { try { void set('ui.rf_variants', JSON.parse(variants)); } catch { setResult(new Error(t('JSON inválido'))); } }}>{t('Guardar')}</button>
        </div>
      </div>
    </div>
  );
}
