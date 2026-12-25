// Campo de captura para RF. Acepta pistola (escribe y manda Enter), teclado,
// cámara o un escáner conectado al navegador (USB o anillo, ver lib/devices.ts). Con "solo escaneo" rechaza lo tecleado a mano: una pistola escribe
// en milisegundos y una persona no, así se evita capturar códigos de memoria.
import { useEffect, useId, useRef, useState } from 'react';
import { feedback, scanWithCamera } from '../lib/scanner';
import { subscribeScan } from '../lib/devices';
import { t } from '../lib/i18n';
import { Icon } from '../components/Icon';

export function ScanField({ type, onValue, requireScan, initial, autoFocus = true, label }: {
  type: 'scan' | 'number' | 'text' | 'date' | 'choice';
  onValue: (v: string, scanned: boolean) => void;
  requireScan?: boolean;
  initial?: string;
  autoFocus?: boolean;
  /** Instrucción del paso: forma parte del nombre del campo para el lector de pantalla. */
  label?: string;
}) {
  const warnId = useId();
  const [value, setValue] = useState(initial ?? '');
  const [camera, setCamera] = useState(false);
  const [warn, setWarn] = useState<string | null>(null);
  // Cambia en cada aviso para que el lector lo vuelva a leer aunque el texto se repita.
  const [warnSeq, setWarnSeq] = useState(0);
  const times = useRef<number[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setValue(initial ?? '');
    times.current = [];
    if (autoFocus) ref.current?.focus();
  }, [initial, autoFocus, type]);

  useEffect(() => {
    if (!camera || !video.current) return;
    const ctrl = new AbortController();
    scanWithCamera(video.current, ctrl.signal)
      .then((code) => {
        feedback(true);
        setCamera(false);
        onValue(code, true);
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setWarn(t('No se pudo abrir la cámara. Revisa los permisos del navegador.'));
        setCamera(false);
      });
    return () => ctrl.abort();
  }, [camera, onValue]);

  // Escáner USB o de anillo conectado al navegador: su lectura entra aquí igual
  // que una pistola en modo teclado (cuenta como escaneo, no como tecleo).
  // Solo en campos de escaneo, texto o número: no en fechas ni opciones.
  const onValueRef = useRef(onValue);
  useEffect(() => {
    onValueRef.current = onValue;
  });
  useEffect(() => {
    if (type === 'date' || type === 'choice') return;
    return subscribeScan((code) => {
      feedback(true);
      setWarn(null);
      setValue(code);
      onValueRef.current(code, true);
    });
  }, [type]);

  const submit = () => {
    const v = value.trim();
    if (!v) return;
    // Intervalo promedio entre teclas: una pistola tarda menos de ~35 ms.
    const gaps = times.current.slice(1).map((x, i) => x - times.current[i]!);
    const avg = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
    const scanned = gaps.length >= 3 && avg < 35;
    times.current = [];
    if (type === 'scan' && requireScan && !scanned) {
      feedback(false);
      setWarn(t('Aquí hay que escanear, no escribir.'));
      setWarnSeq((n) => n + 1);
      setValue('');
      return;
    }
    setWarn(null);
    onValue(v, scanned);
  };

  return (
    <div>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input
          ref={ref}
          value={value}
          inputMode={type === 'number' ? 'decimal' : type === 'scan' ? 'text' : undefined}
          type={type === 'date' ? 'date' : 'text'}
          autoComplete="off" autoCapitalize="characters" spellCheck={false}
          onKeyDown={(e) => {
            times.current.push(performance.now());
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          onChange={(e) => setValue(e.target.value)}
          // "Captura: <instrucción>". Las pruebas buscan el campo por "captura".
          aria-label={label ? t('Captura: {label}', { label }) : t('captura')}
          aria-invalid={warn ? true : undefined}
          aria-describedby={warn ? warnId : undefined}
        />
        {type === 'scan' && (
          <button type="button" className="secondary" style={{ flex: '0 0 auto', width: 'auto', marginTop: 0 }} onClick={() => setCamera(!camera)} aria-label={t('Cámara')} aria-pressed={camera}>
            <Icon name="camera" size={22} />
          </button>
        )}
      </div>
      {camera && <video ref={video} muted playsInline aria-label={t('Vista de la cámara para leer el código')} />}
      {/* role=alert: el lector de pantalla lo lee al aparecer; además queda ligado al campo. */}
      {warn && <p className="notice err" id={warnId} role="alert" key={warnSeq}>{warn}</p>}
      <button type="button" onClick={submit}>{t('Siguiente')}</button>
    </div>
  );
}
