// Muestra el token de un equipo UNA sola vez, con botón para copiarlo.
// El servidor solo guarda su huella (hash): si se pierde, no se puede ver de
// nuevo; se rota y se pone el nuevo en el gateway.
import { useId, useState } from 'react';
import { announce } from '../lib/announce';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

export function TokenReveal({ token, label = t('Token del equipo') }: { token: string; label?: string }) {
  const id = useId();
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      announce(t('Token copiado.'));
    } catch {
      // Sin permiso de portapapeles: se selecciona el texto para copiarlo a mano.
      setCopied(false);
      (document.getElementById(id) as HTMLInputElement | null)?.select();
    }
  };
  return (
    <div className="card">
      <label htmlFor={id}>{label}</label>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input id={id} className="token-box" readOnly value={token} onFocus={(e) => e.currentTarget.select()} aria-describedby={`${id}-aviso`} />
        <button type="button" style={{ flex: '0 0 auto', width: 'auto' }} onClick={copy}>
          <Icon name="copy" size={18} /> {t('Copiar')}
        </button>
      </div>
      <p className="notice warn" id={`${id}-aviso`}>
        {t('Guárdalo ahora: es la única vez que se muestra. Si se pierde, usa «Rotar token» en Equipos y pon el nuevo en el gateway.')}
      </p>
      {copied === true && <p className="muted small">{t('Copiado.')}</p>}
      {copied === false && <p className="muted small">{t('No se pudo copiar solo: el texto quedó seleccionado, cópialo con Ctrl+C.')}</p>}
    </div>
  );
}
