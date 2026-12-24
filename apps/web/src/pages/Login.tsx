// Entrada: primer arranque (crear organización con el token de instalación)
// o inicio de sesión con segundo factor si el usuario lo tiene.
import { useEffect, useState } from 'react';
import { ApiError, auth } from '../lib/api';
import { useSession } from '../lib/session';
import { t } from '../lib/i18n';
import { Notice } from '../components/ui';
import { Brand } from '../components/Icon';

export function Login() {
  const { reload } = useSession();
  const [needsSetup, setNeedsSetup] = useState(false);
  const [f, setF] = useState<Record<string, string>>({});
  const [mfa, setMfa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => void auth.setupStatus().then((s) => setNeedsSetup(s.needsSetup)).catch(() => undefined), []);
  const field = (k: string, label: string, type = 'text') => (
    <div>
      <label htmlFor={k}>{label}</label>
      <input id={k} type={type} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })}
        autoComplete={type === 'password' ? 'current-password' : k === 'username' ? 'username' : k === 'totp' ? 'one-time-code' : 'off'}
        inputMode={k === 'totp' ? 'numeric' : undefined} autoFocus={k === 'totp'} />
    </div>
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (needsSetup) {
        await auth.setup({ setupToken: f.setupToken ?? '', orgCode: f.orgCode ?? '', orgName: f.orgName ?? '',
          adminUsername: f.username ?? '', adminPassword: f.password ?? '', adminName: f.adminName ?? '' });
        setNeedsSetup(false);
      }
      await auth.login(f.username ?? '', f.password ?? '', mfa ? f.totp : undefined);
      await reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'mfa_required') setMfa(true);
      else setError(err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <section className="hero" aria-label="Presentación">
        <Brand name={document.title || t('appName')} />
        <div>
          <h1>Tu almacén en orden, desde cualquier dispositivo.</h1>
          <ul>
            <li>Recibe, guarda, cuenta, surte y embarca desde el celular, la tableta o la terminal RF.</li>
            <li>Cada movimiento queda trazado y nadie puede borrar tu almacén.</li>
            <li>Sigue trabajando sin señal: lo pendiente se envía al reconectar, sin duplicados.</li>
          </ul>
        </div>
        <p className="small" style={{ opacity: .75 }}>WMS libre · Apache-2.0</p>
      </section>
      <section className="panel">
      <form className="card" onSubmit={submit}>
        <h2>{needsSetup ? 'Instalación nueva' : 'Inicia sesión'}</h2>
        {needsSetup && (
          <>
            <Notice kind="warn">Instalación nueva: crea tu organización. El token de instalación está en la variable SETUP_TOKEN del servidor.</Notice>
            {field('setupToken', 'Token de instalación', 'password')}
            {field('orgCode', 'Código de la organización (ej. ACME)')}
            {field('orgName', 'Nombre de la organización')}
            {field('adminName', 'Tu nombre')}
          </>
        )}
        {field('username', t('username'))}
        {field('password', needsSetup ? 'Contraseña (mínimo 10 caracteres)' : t('password'), 'password')}
        {mfa && field('totp', t('totp'))}
        {error && <Notice kind="err">{error}</Notice>}
        <button type="submit" disabled={busy} style={{ width: '100%', marginTop: 14 }}>{needsSetup ? 'Crear y entrar' : t('login')}</button>
      </form>
      </section>
    </main>
  );
}
