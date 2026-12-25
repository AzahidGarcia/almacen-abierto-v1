// Lectura de códigos con la cámara del celular o la laptop.
// Usa el BarcodeDetector del navegador cuando existe (Chrome/Android) y si no,
// la librería ZXing (Safari/iOS, Firefox). Las pistolas RF no necesitan esto:
// funcionan como teclado y escriben el código seguido de Enter.
// ZXing se carga solo cuando hace falta (es pesada) para que la app abra rápido.

import { getA11y } from './a11y';

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

export async function scanWithCamera(video: HTMLVideoElement, signal: AbortSignal): Promise<string> {
  const BD = (window as unknown as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector;
  if (BD) {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream;
    await video.play();
    const detector = new BD({ formats: ['code_128', 'ean_13', 'ean_8', 'upc_a', 'qr_code', 'data_matrix', 'code_39', 'itf'] });
    try {
      while (!signal.aborted) {
        const found = await detector.detect(video).catch(() => []);
        if (found[0]?.rawValue) return found[0].rawValue;
        await new Promise((r) => setTimeout(r, 150));
      }
      throw new DOMException('cancelado', 'AbortError');
    } finally {
      stream.getTracks().forEach((track) => track.stop());
    }
  }
  const { BrowserMultiFormatReader } = await import('@zxing/browser');
  const reader = new BrowserMultiFormatReader();
  return new Promise((resolve, reject) => {
    let controls: { stop: () => void } | undefined;
    signal.addEventListener('abort', () => {
      controls?.stop();
      reject(new DOMException('cancelado', 'AbortError'));
    });
    reader
      .decodeFromVideoDevice(undefined, video, (result, _err, c) => {
        controls = c;
        if (result) {
          c.stop();
          resolve(result.getText());
        }
      })
      .then((c) => (controls = c))
      .catch(reject);
  });
}

// Un solo AudioContext para toda la app: crear uno por pitido agota el límite del navegador.
let audio: AudioContext | null = null;

/**
 * Vibra y suena al leer (si el dispositivo lo permite): confirma sin mirar la pantalla.
 * Respeta Mi perfil → Accesibilidad: sonido, volumen y vibración se pueden apagar.
 */
export function feedback(ok: boolean) {
  const p = getA11y();
  if (p.vibration) navigator.vibrate?.(ok ? 40 : [80, 60, 80]);
  if (!p.sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    const o = audio.createOscillator();
    const g = audio.createGain();
    g.gain.value = p.soundVolume;
    // Bien: tono agudo y corto. Mal: dos tonos graves (se distingue sin ver la pantalla).
    o.frequency.value = ok ? 880 : 220;
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + (ok ? 0.08 : 0.25));
  } catch {
    // sin audio, no pasa nada
  }
}
