// Marca de ambiente en la barra de arriba: Producción, Pruebas, Desarrollo o
// Archivo histórico, cada uno con su color (lo define APP_ENV en el servidor,
// ver core/ambiente.ts). Sirve para que nadie confunda pruebas con producción.
// Fuera de producción también pinta una franja del mismo color arriba de todo.
import { useEffect, useState } from 'react';
import { sendRaw } from '../lib/api';
import { locale, t } from '../lib/i18n';

export interface InfoAmbiente {
  ambiente: 'produccion' | 'pruebas' | 'desarrollo' | 'archivo' | null;
  label: string | null;
  color: string | null;
  descripcion: string | null;
  salidas: { webhooks: boolean; impresoras: boolean };
}

let cache: Promise<InfoAmbiente> | null = null;
let cacheIdioma = '';

/** Lee una sola vez el ambiente del servidor (no cambia mientras corre; al cambiar de idioma se vuelve a leer su nombre). */
export function useAmbiente(): InfoAmbiente | null {
  const [info, setInfo] = useState<InfoAmbiente | null>(null);
  useEffect(() => {
    if (cacheIdioma !== locale()) {
      cache = null;
      cacheIdioma = locale();
    }
    cache ??= sendRaw<InfoAmbiente>('/api/environment').catch(() => ({ ambiente: null, label: null, color: null, descripcion: null, salidas: { webhooks: true, impresoras: true } }));
    let vivo = true;
    void cache.then((i) => vivo && setInfo(i));
    return () => void (vivo = false);
  }, []);
  return info;
}

export function EnvBadge() {
  const info = useAmbiente();
  useEffect(() => {
    // Para estilos o capturas: <html data-ambiente="pruebas">.
    if (info?.ambiente) document.documentElement.dataset.ambiente = info.ambiente;
  }, [info?.ambiente]);
  if (!info?.ambiente || !info.color) return null;
  const fuera = info.ambiente !== 'produccion';
  return (
    <>
      {fuera && <div aria-hidden style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 4, background: info.color, zIndex: 50 }} />}
      <span
        className="pill"
        role="note"
        aria-label={t('Ambiente: {label}. {descripcion}', { label: info.label, descripcion: info.descripcion ?? '' })}
        title={info.descripcion ?? undefined}
        style={{ background: info.color, color: '#fff', textTransform: 'uppercase', letterSpacing: '.04em' }}
      >
        {info.label}
      </span>
    </>
  );
}
