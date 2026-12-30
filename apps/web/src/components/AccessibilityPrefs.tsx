// Mi perfil → Accesibilidad. Cada cambio se aplica al instante y se guarda
// para la persona (sigue a cualquier pistola o computadora con la que entre).
// Qué hace cada opción: docs/manuales/accesibilidad.md.
import { useEffect, useState } from 'react';
import { getSavedA11y, setA11y, useA11y, type Contrast } from '../lib/a11y';
import { query } from '../lib/api';
import { feedback } from '../lib/scanner';
import { canListen, canSpeak, speak } from '../lib/voice';
import { t } from '../lib/i18n';

export function AccessibilityPrefs() {
  const p = useA11y();
  const saved = getSavedA11y();
  const [orgWarning, setOrgWarning] = useState<number | null>(null);
  useEffect(() => {
    void query<{ orgSessionWarningMinutes: number }>('view.my_accessibility').then((r) => setOrgWarning(r.orgSessionWarningMinutes)).catch(() => undefined);
  }, []);
  const vibra = typeof navigator !== 'undefined' && 'vibrate' in navigator;

  return (
    <section className="card" id="accesibilidad" aria-labelledby="a11y-titulo">
      <h2 id="a11y-titulo">{t('Accesibilidad')}</h2>
      <p className="muted small">{t('Se aplica al instante y se guarda para ti en cualquier dispositivo con el que entres.')}</p>

      <fieldset className="a11y-group">
        <legend>{t('Ver', undefined, 'accesibilidad')}</legend>
        <label htmlFor="a11y-contrast">{t('Contraste')}</label>
        <select id="a11y-contrast" value={saved.contrast ?? ''} onChange={(e) => setA11y({ contrast: (e.target.value || undefined) as Contrast | undefined })}>
          <option value="">{p.contrast === 'normal' ? t('Igual que el sistema (normal)') : t('Igual que el sistema (alto)')}</option>
          <option value="normal">{t('Normal (colores del tema)')}</option>
          <option value="alto">{t('Alto contraste claro (negro sobre blanco)')}</option>
          <option value="alto-oscuro">{t('Alto contraste oscuro (blanco y amarillo sobre negro)')}</option>
        </select>
        <label htmlFor="a11y-scale">{t('Tamaño de letra: {textScale}%', { textScale: Math.round(p.textScale * 100) })}</label>
        <input id="a11y-scale" type="range" min={1} max={2} step={0.1} value={p.textScale}
          aria-valuetext={t('{textScale} por ciento', { textScale: Math.round(p.textScale * 100) })}
          onChange={(e) => setA11y({ textScale: Number(e.target.value) })} />
        <label className="check">
          <input type="checkbox" checked={p.reduceMotion} onChange={(e) => setA11y({ reduceMotion: e.target.checked })} />
          {t('Quitar animaciones')}
        </label>
      </fieldset>

      <fieldset className="a11y-group">
        <legend>{t('Pistola: sonido y vibración')}</legend>
        <label className="check">
          <input type="checkbox" checked={p.sound} onChange={(e) => setA11y({ sound: e.target.checked })} />
          {t('Pitido al leer (agudo = bien, dos graves = error)')}
        </label>
        <label htmlFor="a11y-vol">{t('Volumen: {soundVolume}%', { soundVolume: Math.round(p.soundVolume * 100) })}</label>
        <input id="a11y-vol" type="range" min={0.1} max={1} step={0.1} value={p.soundVolume} disabled={!p.sound}
          aria-valuetext={t('{soundVolume} por ciento', { soundVolume: Math.round(p.soundVolume * 100) })}
          onChange={(e) => setA11y({ soundVolume: Number(e.target.value) })} />
        <label className="check">
          <input type="checkbox" checked={p.vibration} onChange={(e) => setA11y({ vibration: e.target.checked })} />
          {t('Vibrar al leer')}
        </label>
        {!vibra && <p className="muted small">{t('Este navegador no puede vibrar (por ejemplo Safari en iPhone); se usa solo el sonido.')}</p>}
        <div className="row">
          <button type="button" className="secondary" onClick={() => feedback(true)}>{t('Probar lectura buena')}</button>
          <button type="button" className="secondary" onClick={() => feedback(false)}>{t('Probar error')}</button>
        </div>
      </fieldset>

      <fieldset className="a11y-group">
        <legend>{t('Pistola: voz')}</legend>
        {canSpeak() ? (
          <>
            <label className="check">
              <input type="checkbox" checked={p.voice} onChange={(e) => setA11y({ voice: e.target.checked })} />
              {t('Leer en voz alta cada instrucción (surtido por voz)')}
            </label>
            <label htmlFor="a11y-rate">{t('Velocidad de la voz: {voiceRate}×', { voiceRate: p.voiceRate.toFixed(1) })}</label>
            <input id="a11y-rate" type="range" min={0.5} max={2} step={0.1} value={p.voiceRate} disabled={!p.voice}
              onChange={(e) => setA11y({ voiceRate: Number(e.target.value) })} />
            <button type="button" className="secondary" disabled={!p.voice} onClick={() => speak(t('Escanea la ubicación A cero uno'), p.voiceRate)}>{t('Probar voz')}</button>
          </>
        ) : (
          <p className="muted small">{t('Este navegador no puede leer en voz alta.')}</p>
        )}
        {/* La confirmación hablada solo aparece donde el navegador puede escuchar. */}
        {canListen() ? (
          <label className="check">
            <input type="checkbox" checked={p.voiceConfirm} onChange={(e) => setA11y({ voiceConfirm: e.target.checked })} />
            {t('Confirmar hablando: dígito de control de la ubicación, últimos 4 del artículo, la cantidad o "listo"')}
          </label>
        ) : (
          <p className="muted small">{t('Este navegador no puede escuchar, así que la confirmación por voz no aparece. Todo sigue funcionando con escáner o teclado.')}</p>
        )}
      </fieldset>

      <fieldset className="a11y-group">
        <legend>{t('Tiempo de sesión')}</legend>
        <label htmlFor="a11y-session">{t('Avisarme antes de que termine la sesión (minutos)')}</label>
        <input id="a11y-session" type="number" min={1} max={120} inputMode="numeric"
          placeholder={orgWarning ? t('{orgWarning} (el de tu organización)', { orgWarning }) : t('El de tu organización')}
          value={saved.sessionWarningMinutes ?? ''}
          aria-describedby="a11y-session-ayuda"
          onChange={(e) => {
            const n = Number(e.target.value);
            setA11y({ sessionWarningMinutes: e.target.value === '' ? undefined : Math.min(120, Math.max(1, Math.round(n))) });
          }} />
        <p id="a11y-session-ayuda" className="muted small">{t('Vacío = lo que fijó tu organización. El aviso tiene un botón para seguir conectado (o Alt+X).')}</p>
      </fieldset>

      <details>
        <summary>{t('Atajos de teclado')}</summary>
        <dl className="shortcuts">
          <dt>{t('Tab / Mayús+Tab')}</dt><dd>{t('Siguiente / anterior control.')}</dd>
          <dt>{t('Enter')}</dt><dd>{t('Confirmar la captura (la pistola lo manda sola).')}</dd>
          <dt>{t('Espacio')}</dt><dd>{t('Activar el botón o casilla con foco.')}</dd>
          <dt>{t('Esc')}</dt><dd>{t('Cerrar el menú del celular.')}</dd>
          <dt>{t('Alt+R')}</dt><dd>{t('Pistola: repetir la instrucción del paso (voz y lector de pantalla).')}</dd>
          <dt>{t('Alt+X')}</dt><dd>{t('Seguir conectado cuando aparece el aviso de sesión.')}</dd>
          <dt>{t('Primer Tab de cada pantalla')}</dt><dd>{t('"Saltar al contenido", para no recorrer el menú.')}</dd>
        </dl>
      </details>
    </section>
  );
}
