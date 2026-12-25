// Picking por voz: lee la instrucción del paso y, si la persona lo activó y
// el navegador puede escuchar, acepta la confirmación hablada.
//
// No cambia la lógica de la pistola: al confirmar llama onValue con el mismo
// valor que se habría escaneado o tecleado, y RfRunner sigue igual que siempre.
// Está apagado por defecto (Mi perfil → Accesibilidad → Voz).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useA11y } from '../lib/a11y';
import { announce } from '../lib/announce';
import { feedback } from '../lib/scanner';
import { canListen, canSpeak, confirmsExpected, isReady, listenOnce, normalizeSpoken, speak, spokenNumber, stopSpeaking } from '../lib/voice';
import { t } from '../lib/i18n';

export function VoiceAssist({ prompt, expected, isLocation, readyValue, inputType, options, allowListen, disabled, onValue }: {
  /** Instrucción del paso, tal como se ve en pantalla. */
  prompt: string;
  /** Valor que se espera (ubicación, artículo...), si el paso lo tiene. */
  expected?: string;
  isLocation?: boolean;
  /** Valor que se acepta al decir "listo" (por ejemplo la cantidad de la tarea). */
  readyValue?: string;
  inputType: string;
  /** Pasos de elección: valor y texto de cada opción. */
  options?: { value: string; label: string }[];
  /** false donde el almacén exige escanear: la voz solo lee, no confirma. */
  allowListen: boolean;
  disabled?: boolean;
  onValue: (v: string) => void;
}) {
  const prefs = useA11y();
  const [listening, setListening] = useState(false);
  const stopRef = useRef<() => void>(() => undefined);
  const listenEnabled = prefs.voiceConfirm && allowListen && canListen() && !disabled;

  // Texto que se lee: instrucción, valor esperado (con espacios para que se deletree) y opciones.
  const spoken = [
    prompt,
    expected ? expected.replace(/[-_]/g, ' ') : '',
    options?.length ? t('Opciones: {options}', { options: options.map((o) => o.label).join(', ') }) : '',
  ].filter(Boolean).join('. ');

  /** Interpreta lo que se dijo y, si confirma, manda el valor. */
  const heard = useCallback((alts: string[]) => {
    setListening(false);
    let value: string | null = null;
    if (expected) {
      if (confirmsExpected(alts, expected, !!isLocation)) value = expected;
    } else if (options?.length) {
      const said = alts.map(normalizeSpoken);
      value = options.find((o) => said.includes(normalizeSpoken(o.label)) || said.includes(normalizeSpoken(o.value)))?.value ?? null;
    } else {
      if (inputType === 'number') value = spokenNumber(alts);
      if (value === null && alts.some(isReady) && readyValue) value = readyValue;
    }
    if (value !== null) {
      onValue(value);
      return;
    }
    feedback(false);
    const msg = expected
      ? isLocation
        ? t('No coincide: escuché "{alts}". Di el dígito de control o escanea.', { alts: alts[0] ?? '' })
        : t('No coincide: escuché "{alts}". Di los últimos 4 del código o escanea.', { alts: alts[0] ?? '' })
      : t('No entendí "{alts}". Escanea o escribe.', { alts: alts[0] ?? '' });
    announce(msg, 'assertive');
    if (prefs.voice) speak(msg, prefs.voiceRate);
  }, [expected, isLocation, options, inputType, readyValue, onValue, prefs.voice, prefs.voiceRate]);

  const listen = useCallback(() => {
    stopRef.current();
    setListening(true);
    stopRef.current = listenOnce(heard, (err) => {
      setListening(false);
      // "no-speech" o "aborted" son normales: la persona puede escanear o volver a intentar.
      if (err === 'not-allowed') announce(t('El navegador no tiene permiso para usar el micrófono.'), 'assertive');
    });
  }, [heard]);

  /** Lee la instrucción y, al terminar, escucha (si está activado). */
  const repeat = useCallback(() => {
    if (prefs.voice) speak(spoken, prefs.voiceRate, listenEnabled ? listen : undefined);
    else {
      // Sin voz propia, la instrucción va al lector de pantalla (Alt+R).
      announce(spoken);
      if (listenEnabled) listen();
    }
  }, [prefs.voice, prefs.voiceRate, spoken, listenEnabled, listen]);

  // Cada paso nuevo se lee solo (si la voz está prendida).
  useEffect(() => {
    if (prefs.voice || listenEnabled) repeat();
    return () => {
      stopRef.current();
      stopSpeaking();
    };
    // Solo al cambiar de paso, no en cada redibujo.
  }, [spoken]);

  // Atajo de teclado Alt+R: repetir la instrucción.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        repeat();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [repeat]);

  if (!prefs.voice && !listenEnabled) return null;
  return (
    <div className="voice-bar">
      {(prefs.voice && canSpeak()) && (
        <button type="button" className="secondary" onClick={repeat} aria-keyshortcuts="Alt+R">{t('Repetir instrucción')}</button>
      )}
      {listenEnabled && (
        <button type="button" className="secondary" onClick={listen} aria-pressed={listening} disabled={listening}>
          {listening ? t('Escuchando…') : t('Confirmar por voz')}
        </button>
      )}
      {listening && (
        <span className="listening muted">
          {expected ? (isLocation ? t('Di el dígito de control') : t('Di los últimos 4 del código')) : options?.length ? t('Di la opción') : t('Di la cantidad o "listo"')}
        </span>
      )}
    </div>
  );
}
