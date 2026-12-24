// Mi perfil → Accesibilidad. Cada cambio se aplica al instante y se guarda
// para la persona (sigue a cualquier pistola o computadora con la que entre).
// Qué hace cada opción: docs/manuales/accesibilidad.md.
import { useEffect, useState } from 'react';
import { getSavedA11y, setA11y, useA11y, type Contrast } from '../lib/a11y';
import { query } from '../lib/api';
import { feedback } from '../lib/scanner';
import { canListen, canSpeak, speak } from '../lib/voice';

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
      <h2 id="a11y-titulo">Accesibilidad</h2>
      <p className="muted small">Se aplica al instante y se guarda para ti en cualquier dispositivo con el que entres.</p>

      <fieldset className="a11y-group">
        <legend>Ver</legend>
        <label htmlFor="a11y-contrast">Contraste</label>
        <select id="a11y-contrast" value={saved.contrast ?? ''} onChange={(e) => setA11y({ contrast: (e.target.value || undefined) as Contrast | undefined })}>
          <option value="">Igual que el sistema ({p.contrast === 'normal' ? 'normal' : 'alto'})</option>
          <option value="normal">Normal (colores del tema)</option>
          <option value="alto">Alto contraste claro (negro sobre blanco)</option>
          <option value="alto-oscuro">Alto contraste oscuro (blanco y amarillo sobre negro)</option>
        </select>
        <label htmlFor="a11y-scale">Tamaño de letra: {Math.round(p.textScale * 100)}%</label>
        <input id="a11y-scale" type="range" min={1} max={2} step={0.1} value={p.textScale}
          aria-valuetext={`${Math.round(p.textScale * 100)} por ciento`}
          onChange={(e) => setA11y({ textScale: Number(e.target.value) })} />
        <label className="check">
          <input type="checkbox" checked={p.reduceMotion} onChange={(e) => setA11y({ reduceMotion: e.target.checked })} />
          Quitar animaciones
        </label>
      </fieldset>

      <fieldset className="a11y-group">
        <legend>Pistola: sonido y vibración</legend>
        <label className="check">
          <input type="checkbox" checked={p.sound} onChange={(e) => setA11y({ sound: e.target.checked })} />
          Pitido al leer (agudo = bien, dos graves = error)
        </label>
        <label htmlFor="a11y-vol">Volumen: {Math.round(p.soundVolume * 100)}%</label>
        <input id="a11y-vol" type="range" min={0.1} max={1} step={0.1} value={p.soundVolume} disabled={!p.sound}
          aria-valuetext={`${Math.round(p.soundVolume * 100)} por ciento`}
          onChange={(e) => setA11y({ soundVolume: Number(e.target.value) })} />
        <label className="check">
          <input type="checkbox" checked={p.vibration} onChange={(e) => setA11y({ vibration: e.target.checked })} />
          Vibrar al leer
        </label>
        {!vibra && <p className="muted small">Este navegador no puede vibrar (por ejemplo Safari en iPhone); se usa solo el sonido.</p>}
        <div className="row">
          <button type="button" className="secondary" onClick={() => feedback(true)}>Probar lectura buena</button>
          <button type="button" className="secondary" onClick={() => feedback(false)}>Probar error</button>
        </div>
      </fieldset>

      <fieldset className="a11y-group">
        <legend>Pistola: voz</legend>
        {canSpeak() ? (
          <>
            <label className="check">
              <input type="checkbox" checked={p.voice} onChange={(e) => setA11y({ voice: e.target.checked })} />
              Leer en voz alta cada instrucción (surtido por voz)
            </label>
            <label htmlFor="a11y-rate">Velocidad de la voz: {p.voiceRate.toFixed(1)}×</label>
            <input id="a11y-rate" type="range" min={0.5} max={2} step={0.1} value={p.voiceRate} disabled={!p.voice}
              onChange={(e) => setA11y({ voiceRate: Number(e.target.value) })} />
            <button type="button" className="secondary" disabled={!p.voice} onClick={() => speak('Escanea la ubicación A cero uno', p.voiceRate)}>Probar voz</button>
          </>
        ) : (
          <p className="muted small">Este navegador no puede leer en voz alta.</p>
        )}
        {/* La confirmación hablada solo aparece donde el navegador puede escuchar. */}
        {canListen() ? (
          <label className="check">
            <input type="checkbox" checked={p.voiceConfirm} onChange={(e) => setA11y({ voiceConfirm: e.target.checked })} />
            Confirmar hablando: dígito de control de la ubicación, últimos 4 del artículo, la cantidad o "listo"
          </label>
        ) : (
          <p className="muted small">Este navegador no puede escuchar, así que la confirmación por voz no aparece. Todo sigue funcionando con escáner o teclado.</p>
        )}
      </fieldset>

      <fieldset className="a11y-group">
        <legend>Tiempo de sesión</legend>
        <label htmlFor="a11y-session">Avisarme antes de que termine la sesión (minutos)</label>
        <input id="a11y-session" type="number" min={1} max={120} inputMode="numeric"
          placeholder={orgWarning ? `${orgWarning} (el de tu organización)` : 'El de tu organización'}
          value={saved.sessionWarningMinutes ?? ''}
          aria-describedby="a11y-session-ayuda"
          onChange={(e) => {
            const n = Number(e.target.value);
            setA11y({ sessionWarningMinutes: e.target.value === '' ? undefined : Math.min(120, Math.max(1, Math.round(n))) });
          }} />
        <p id="a11y-session-ayuda" className="muted small">Vacío = lo que fijó tu organización. El aviso tiene un botón para seguir conectado (o Alt+X).</p>
      </fieldset>

      <details>
        <summary>Atajos de teclado</summary>
        <dl className="shortcuts">
          <dt>Tab / Mayús+Tab</dt><dd>Siguiente / anterior control.</dd>
          <dt>Enter</dt><dd>Confirmar la captura (la pistola lo manda sola).</dd>
          <dt>Espacio</dt><dd>Activar el botón o casilla con foco.</dd>
          <dt>Esc</dt><dd>Cerrar el menú del celular.</dd>
          <dt>Alt+R</dt><dd>Pistola: repetir la instrucción del paso (voz y lector de pantalla).</dd>
          <dt>Alt+X</dt><dd>Seguir conectado cuando aparece el aviso de sesión.</dd>
          <dt>Primer Tab de cada pantalla</dt><dd>"Saltar al contenido", para no recorrer el menú.</dd>
        </dl>
      </details>
    </section>
  );
}
