// Ajustes → Idioma: el idioma por defecto de la plataforma y el de cada persona.
//
// - Plataforma: el ajuste ui.language de la organización (permiso setting.set).
//   Lo usa quien no ha elegido idioma en su perfil. "Sin fijar" = el de la
//   instalación (VITE_IDIOMA).
// - Una persona: comando user.set_language (permiso propio). Con "No dejar que
//   lo cambie", la persona ve su selector desactivado.
// Orden completo y servidor: apps/server/src/modules/idioma.ts.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { IDIOMAS, t } from '../lib/i18n';
import { useSession } from '../lib/session';
import { ResultNotice } from './ui';

interface FilaUsuario {
  username: string;
  display_name: string;
  archived_at: string | null;
  idioma: string | null;
  idioma_bloqueado: boolean;
}

/** Nombre de un idioma en su propio idioma (o el código si no se conoce). */
const nombreIdioma = (codigo: string | null) => IDIOMAS.find((i) => i.codigo === codigo)?.nombre ?? codigo ?? '';

export function IdiomaAjustes() {
  const { me, can, reload } = useSession();
  const [plataforma, setPlataforma] = useState<string>(me?.idioma?.plataforma ?? '');
  const [persona, setPersona] = useState('');
  const [idiomaPersona, setIdiomaPersona] = useState('');
  const [bloquear, setBloquear] = useState(false);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const puedePersonas = can('user.set_language') && can('view.users');
  const usuarios = useQuery<FilaUsuario[]>('view.users', {}, puedePersonas);
  const activos = (usuarios.data ?? []).filter((u) => !u.archived_at);

  // Corre un comando y vuelve a leer lo que cambió (la sesión, por si fue la propia persona).
  const correr = async (fn: () => Promise<CommandResult>) => {
    try {
      setResult(await fn());
      await Promise.all([reload(), usuarios.reload()]);
    } catch (e) {
      setResult(e as Error);
    }
  };

  const guardarPlataforma = () => correr(() => plataforma
    ? command('setting.set', { key: 'ui.language', scopeKind: 'org', value: plataforma })
    // Sin fijar: se quita el ajuste y vuelve al idioma de la instalación.
    : command('setting.clear', { key: 'ui.language', scopeKind: 'org' }));

  const guardarPersona = () => correr(() => command('user.set_language', { username: persona, idioma: idiomaPersona || null, bloquear }));

  // Al elegir a una persona se muestra lo que tiene hoy.
  const elegirPersona = (username: string) => {
    setPersona(username);
    const u = activos.find((x) => x.username === username);
    setIdiomaPersona(u?.idioma ?? '');
    setBloquear(u?.idioma_bloqueado ?? false);
  };

  return (
    <div className="card" id="idioma">
      <h2>{t('Idioma')}</h2>
      <p className="muted">{t('Gana el más específico: el de la persona, luego el de la plataforma y luego el de la instalación.')}</p>
      <div className="row">
        <div>
          <label htmlFor="idioma-plataforma">{t('Idioma por defecto de la plataforma')}</label>
          <select id="idioma-plataforma" value={plataforma} onChange={(e) => setPlataforma(e.target.value)}>
            <option value="">{t('Sin fijar: el de la instalación')}</option>
            {IDIOMAS.map((i) => <option key={i.codigo} value={i.codigo} lang={i.codigo}>{i.nombre}</option>)}
          </select>
        </div>
        <div style={{ alignSelf: 'end' }}><button onClick={guardarPlataforma}>{t('Guardar idioma de la plataforma')}</button></div>
      </div>

      {puedePersonas && (
        <>
          <h3>{t('Idioma de una persona')}</h3>
          <div className="row">
            <div>
              <label htmlFor="idioma-persona">{t('Persona')}</label>
              <select id="idioma-persona" value={persona} onChange={(e) => elegirPersona(e.target.value)}>
                <option value="">{t('Elige a una persona')}</option>
                {activos.map((u) => <option key={u.username} value={u.username}>{u.display_name} ({u.username})</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="idioma-de-persona">{t('Idioma')}</label>
              <select id="idioma-de-persona" value={idiomaPersona} onChange={(e) => setIdiomaPersona(e.target.value)}>
                <option value="">{t('Que siga el de la plataforma')}</option>
                {IDIOMAS.map((i) => <option key={i.codigo} value={i.codigo} lang={i.codigo}>{i.nombre}</option>)}
              </select>
            </div>
            <div style={{ alignSelf: 'end' }}>
              <label><input type="checkbox" checked={bloquear} onChange={(e) => setBloquear(e.target.checked)} /> {t('No dejar que lo cambie')}</label>
            </div>
            <div style={{ alignSelf: 'end' }}><button disabled={!persona} onClick={guardarPersona}>{t('Guardar idioma de la persona')}</button></div>
          </div>
          {/* Quién tiene un idioma propio (el resto sigue el de la plataforma). */}
          {activos.some((u) => u.idioma) && (
            <table>
              <caption className="sr-only">{t('Personas con idioma propio')}</caption>
              <thead><tr><th scope="col">{t('Persona')}</th><th scope="col">{t('Idioma')}</th><th scope="col">{t('Lo puede cambiar')}</th></tr></thead>
              <tbody>
                {activos.filter((u) => u.idioma).map((u) => (
                  <tr key={u.username}>
                    <td>{u.display_name} ({u.username})</td>
                    <td lang={u.idioma ?? undefined}>{nombreIdioma(u.idioma)}</td>
                    <td>{u.idioma_bloqueado ? t('No') : t('Sí')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      <ResultNotice result={result} />
    </div>
  );
}
