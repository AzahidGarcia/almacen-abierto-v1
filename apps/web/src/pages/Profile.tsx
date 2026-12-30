// Mi perfil: contraseña, segundo factor (MFA), idioma y accesibilidad.
import { useState } from 'react';
import qrcode from 'qrcode-generator';
import { ApiError, auth, command } from '../lib/api';
import { useSession } from '../lib/session';
import { t } from '../lib/i18n';
import { AccessibilityPrefs } from '../components/AccessibilityPrefs';
import { Notice, PageHead } from '../components/ui';
import { SelectorIdioma } from '../components/SelectorIdioma';
import { Trans } from '../components/Trans';

function Qr({ text }: { text: string }) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  // El SVG lo genera la librería a partir de nuestro texto; no incluye datos externos.
  return <div style={{ width: 200 }} role="img" aria-label={t('Código QR para tu app de autenticación')} dangerouslySetInnerHTML={{ __html: q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) }} />;
}

export function ChangePassword({ onDone }: { onDone?: () => void }) {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  return (
    <form className="card" onSubmit={async (e) => {
      e.preventDefault();
      try {
        await auth.changePassword(cur, next);
        setMsg({ kind: 'ok', text: t('Contraseña cambiada. Se cerraron tus otras sesiones.') });
        onDone?.();
      } catch (err) {
        setMsg({ kind: 'err', text: err instanceof ApiError ? err.message : t('Error de conexión') });
      }
    }}>
      <h2>{t('Cambiar contraseña')}</h2>
      <label htmlFor="cur">{t('Contraseña actual')}</label>
      <input id="cur" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
      <label htmlFor="new">{t('Nueva contraseña (mínimo 10 caracteres)')}</label>
      <input id="new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <button type="submit" style={{ marginTop: 10 }}>{t('Guardar')}</button>
    </form>
  );
}

export function MfaSetup({ onDone }: { onDone?: () => void }) {
  const { me } = useSession();
  const [secret, setSecret] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  if (me?.user?.mfa_enabled) return <div className="card"><h2>{t('Segundo factor')}</h2><Notice kind="ok">{t('Activo.')}</Notice></div>;
  return (
    <div className="card">
      <h2>{t('Segundo factor (MFA)')}</h2>
      <p className="muted">{t('Usa una app como Google Authenticator, Microsoft Authenticator, Aegis o 1Password.')}</p>
      {!secret ? (
        <button onClick={async () => {
          const out = await command<{ secret: string; uri: string }>('me.mfa_begin', {});
          if (out.status === 'done') setSecret(out.result);
        }}>{t('Activar')}</button>
      ) : (
        <form onSubmit={async (e) => {
          e.preventDefault();
          try {
            await command('me.mfa_confirm', { code });
            setMsg({ kind: 'ok', text: t('Segundo factor activado.') });
            onDone?.();
          } catch (err) {
            setMsg({ kind: 'err', text: err instanceof ApiError ? err.message : t('Error') });
          }
        }}>
          <Qr text={secret.uri} />
          <p className="muted"><Trans t="Si no puedes escanear, escribe esta clave: <1/>" partes={[<code>{secret.secret}</code>]} /></p>
          <label htmlFor="code">{t('Código de 6 dígitos')}</label>
          <input id="code" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} />
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
          <button type="submit" style={{ marginTop: 10 }}>{t('Confirmar')}</button>
        </form>
      )}
    </div>
  );
}

export function Profile() {
  const { me, reload } = useSession();
  return (
    <div>
      <PageHead icon="user" title={t('Mi perfil')}>{t('Tu cuenta, contraseña, segundo factor, idioma y accesibilidad.')}</PageHead>
      <div className="card">
        <p><strong>{me?.user?.display_name}</strong> <span className="muted">({me?.user?.username}) · {me?.organization.name}</span></p>
        <div className="row">
          <div>
            <label htmlFor="lang">{t('Idioma')}</label>
            <SelectorIdioma id="lang" />
            {/* Se guarda en tu cuenta: te sigue a cualquier equipo, web o pistola. */}
            <p className="small muted">{me?.idioma?.bloqueado ? t('Administración fijó tu idioma: pídele que lo cambie.') : t('Se guarda en tu cuenta y te sigue a cualquier equipo.')}</p>
          </div>
        </div>
      </div>
      {/* Alto contraste, letra, sonido, vibración, voz y aviso de sesión. */}
      <AccessibilityPrefs />
      <MfaSetup onDone={reload} />
      <ChangePassword />
    </div>
  );
}
