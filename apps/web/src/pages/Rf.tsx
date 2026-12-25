// Menú de piso: muestra solo los flujos que tu rol puede usar.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCachedQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { Notice, PageHead } from '../components/ui';
import { FLOW_ICON, Icon } from '../components/Icon';
import { RfRunner, type RfFlow } from '../rf/RfRunner';
import { ConnectLocalDevices, DeviceIndicator } from '../components/LocalDevices';
import type { SpeedSetting } from '../rf/engine';
import { t } from '../lib/i18n';

export function Rf() {
  const { warehouse, can } = useSession();
  const flows = useCachedQuery<RfFlow[]>('view.rf_flows', { warehouseCode: warehouse ?? undefined });
  // Atajos del almacén (qué pasos se saltan solos); se guardan para trabajar sin red.
  const speed = useCachedQuery<SpeedSetting>('view.rf_speed', { warehouseCode: warehouse ?? undefined });
  const [active, setActive] = useState<RfFlow | null>(null);
  if (!warehouse) return <Notice kind="warn">{t('Elige un almacén.')}</Notice>;
  if (active) return <RfRunner flow={active} speedSetting={speed.data} onExit={() => setActive(null)} />;
  return (
    <div className="rf">
      <PageHead icon="scan" title={t('Piso')}>{t('Elige qué vas a hacer. Cada pantalla pide una cosa a la vez: escanea o escribe y presiona Enter.')}</PageHead>
      {/* Escáner USB o de anillo y báscula conectados a esta pantalla (si hay). */}
      <DeviceIndicator />
      {/* role="group" con nombre: las pruebas y el lector de pantalla encuentran los flujos por su
          nombre, no por la clase CSS (un rediseño puede cambiar las clases sin romper nada). */}
      <div className="tiles" role="group" aria-label={t('Flujos de piso')}>
        {flows.data?.filter((f) => can(f.permission)).map((f) => (
          <button key={f.id} className="tile" onClick={() => setActive(f)}>
            <span className="icon" aria-hidden><Icon name={FLOW_ICON[f.id] ?? 'scan'} size={28} /></span>
            {f.title}
          </button>
        ))}
      </div>
      {flows.error && <Notice kind="err">{flows.error.message}</Notice>}
      <ConnectLocalDevices />
      {/* Ayudas: voz, sonido, vibración, contraste y letra grande (apagadas o en su valor de siempre por defecto). */}
      <p className="small"><Link to="/perfil#accesibilidad">{t('Ayudas de accesibilidad: voz, sonido, vibración, contraste y tamaño de letra')}</Link></p>
    </div>
  );
}
