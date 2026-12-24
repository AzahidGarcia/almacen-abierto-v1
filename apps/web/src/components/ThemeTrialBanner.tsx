// Aviso de "tema de prueba": cuando alguien prueba un paquete de tema solo en
// su dispositivo (Personalizar → Apariencia), se le recuerda arriba de cada
// pantalla y se puede quitar con un botón. Nadie más lo ve.
import { useEffect, useState } from 'react';
import { setTrialPackage, trialPackage } from '../lib/theme';
import { Notice } from './ui';

export function ThemeTrialBanner() {
  const [paquete, setPaquete] = useState(() => trialPackage());
  useEffect(() => {
    const actualizar = () => setPaquete(trialPackage());
    window.addEventListener('tema-prueba', actualizar);
    return () => window.removeEventListener('tema-prueba', actualizar);
  }, []);
  if (!paquete) return null;
  return (
    <div className="theme-trial no-print">
      <Notice kind="warn">
        Estás viendo el tema de prueba «{paquete.nombre}» solo en este dispositivo.{' '}
        <button type="button" className="secondary" onClick={() => setTrialPackage(null)}>Quitar tema de prueba</button>
      </Notice>
    </div>
  );
}
