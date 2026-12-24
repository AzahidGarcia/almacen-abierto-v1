// Indicador de equipos conectados a esta pantalla (escáner USB o de anillo,
// báscula) y el panel para conectarlos. Lo usan la pistola y Empaque.
import { useState } from 'react';
import {
  connectBleScanner, connectHidScanner, connectScale, formatKg, SIN_SOPORTE,
  supportsWebBluetooth, supportsWebHid, supportsWebSerial, useLocalDevices,
} from '../lib/devices';
import { Notice } from './ui';
import { Icon } from './Icon';

/**
 * Pastillas con lo conectado. No es región viva a propósito: el peso cambia
 * muchas veces por segundo; conectar y desconectar sí se anuncian (lib/devices).
 */
export function DeviceIndicator() {
  const { scanner, scale } = useLocalDevices();
  if (!scanner && !scale) return null;
  return (
    <ul className="device-pills" aria-label="Equipos conectados a esta pantalla">
      {scanner && (
        <li className="pill">
          <span className="dot on" aria-hidden /> Escáner {scanner.via === 'web_bluetooth' ? 'de anillo' : 'USB'}: conectado
        </li>
      )}
      {scale && (
        <li className="pill" data-testid="peso-bascula">
          <span className={`dot ${scale.stable ? 'on' : 'off'}`} aria-hidden /> Báscula: {formatKg(scale.grams)}
          {scale.grams != null && (scale.stable ? ' (estable)' : ' (moviéndose)')}
        </li>
      )}
    </ul>
  );
}

/** Botones para conectar un equipo a este navegador, con la alternativa cuando no hay soporte. */
export function ConnectLocalDevices({ open = false }: { open?: boolean }) {
  const { scanner, scale } = useLocalDevices();
  const [error, setError] = useState<string | null>(null);
  const [baud, setBaud] = useState('9600');
  const hid = supportsWebHid();
  const ble = supportsWebBluetooth();
  const serial = supportsWebSerial();
  const run = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      // Si la persona cierra la ventana de permisos sin elegir, no es un error.
      if ((e as DOMException)?.name === 'NotFoundError') return;
      setError((e as Error).message || 'No se pudo conectar.');
    }
  };
  return (
    <details className="card connect-local" open={open}>
      <summary><Icon name="plug" size={18} /> Conectar escáner o báscula a esta pantalla</summary>
      <p className="muted small">
        Un escáner que escribe como teclado no necesita nada de esto: ya funciona. Aquí se conectan los que van por USB o Bluetooth directo al navegador.
      </p>
      {!hid && !ble && !serial && <Notice kind="warn">{SIN_SOPORTE}</Notice>}
      {(hid || ble) && !scanner && (
        <div className="row">
          {hid && <button type="button" className="secondary" onClick={() => run(connectHidScanner)}>Escáner USB</button>}
          {ble && <button type="button" className="secondary" onClick={() => run(connectBleScanner)}>Escáner de anillo (Bluetooth)</button>}
        </div>
      )}
      {serial && !scale && (
        <div className="row">
          <div style={{ flex: '0 1 12rem' }}>
            <label htmlFor="baud-local">Velocidad de la báscula</label>
            <select id="baud-local" value={baud} onChange={(e) => setBaud(e.target.value)}>
              {['2400', '4800', '9600', '19200', '38400', '115200'].map((b) => <option key={b} value={b}>{b}{b === '9600' ? ' (la más común)' : ''}</option>)}
            </select>
          </div>
          <button type="button" className="secondary" onClick={() => run(() => connectScale(Number(baud)))}>Báscula USB</button>
        </div>
      )}
      {(scanner || scale) && <DeviceIndicator />}
      {error && <Notice kind="err">{error}</Notice>}
    </details>
  );
}
