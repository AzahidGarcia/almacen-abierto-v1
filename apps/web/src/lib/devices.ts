// Equipos conectados directo al navegador (sin gateway).
//
// Tres caminos, todos opcionales y solo en navegadores que los soportan
// (Chrome y Edge de escritorio y Android; Safari y Firefox no):
//   - WebHID: escáner USB en modo "HID POS" (no escribe como teclado).
//   - WebSerial: báscula USB o serie que manda el peso como texto.
//   - Web Bluetooth: escáner de anillo con servicio serie por Bluetooth LE.
// Si el navegador no tiene ninguno, el escáner en modo teclado sigue
// funcionando igual que siempre (escribe el código y Enter en el campo).
//
// El navegador pide permiso la primera vez (requestDevice/requestPort, siempre
// después de un clic). Ese permiso queda guardado: al volver a abrir la app se
// reconecta solo con getDevices()/getPorts(), que no preguntan nada.
//
// Los tipos de WebHID, WebSerial y Web Bluetooth no vienen en el TypeScript
// estándar; abajo se declaran solo las partes que usamos.
import { useSyncExternalStore } from 'react';
import { announce } from './announce';
import { m, t } from './i18n';

// ---------- Tipos mínimos de las API del navegador ----------
interface HidDevice {
  productName: string; vendorId: number; productId: number; opened: boolean;
  open(): Promise<void>; close(): Promise<void>;
  addEventListener(type: 'inputreport', cb: (e: { data: DataView; reportId: number }) => void): void;
}
interface HidApi {
  requestDevice(o: { filters: { usagePage?: number }[] }): Promise<HidDevice[]>;
  getDevices(): Promise<HidDevice[]>;
  addEventListener(type: 'disconnect', cb: (e: { device: HidDevice }) => void): void;
}
interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null; writable: WritableStream<Uint8Array> | null;
  open(o: { baudRate: number }): Promise<void>; close(): Promise<void>;
  getInfo(): { usbVendorId?: number; usbProductId?: number };
}
interface SerialApi {
  requestPort(o?: object): Promise<SerialPortLike>;
  getPorts(): Promise<SerialPortLike[]>;
  addEventListener(type: 'disconnect', cb: (e: { target: SerialPortLike }) => void): void;
}
interface BleCharacteristic {
  startNotifications(): Promise<BleCharacteristic>; value?: DataView;
  addEventListener(type: 'characteristicvaluechanged', cb: (e: { target: BleCharacteristic }) => void): void;
}
interface BleDevice {
  name?: string;
  gatt?: { connect(): Promise<{ getPrimaryService(uuid: string): Promise<{ getCharacteristic(uuid: string): Promise<BleCharacteristic> }> }>; disconnect(): void };
  addEventListener(type: 'gattserverdisconnected', cb: () => void): void;
}
interface BluetoothApi {
  requestDevice(o: { acceptAllDevices?: boolean; filters?: object[]; optionalServices?: string[] }): Promise<BleDevice>;
}
const nav = () => (typeof navigator === 'undefined' ? {} : navigator) as { hid?: HidApi; serial?: SerialApi; bluetooth?: BluetoothApi };

// ---------- ¿Qué soporta este navegador? ----------
export const supportsWebHid = () => !!nav().hid;
export const supportsWebSerial = () => !!nav().serial;
export const supportsWebBluetooth = () => !!nav().bluetooth;

/** Texto simple para cuando el navegador no tiene la función. */
export const SIN_SOPORTE = m('Este navegador no puede conectarse directo a equipos USB o Bluetooth. Usa Chrome o Edge en una computadora o en Android, o pon el escáner en modo teclado: así funciona en cualquier navegador.');

// ---------- Estado compartido (lo leen la pistola, Empaque y el asistente) ----------
export interface LocalDevices {
  /** Escáner conectado al navegador. null si no hay (el modo teclado no cuenta: no se ve). */
  scanner: { name: string; via: 'webhid' | 'web_bluetooth' } | null;
  /** Báscula conectada. grams es null hasta la primera lectura. */
  scale: { name: string; grams: number | null; stable: boolean; at: number } | null;
}
let state: LocalDevices = { scanner: null, scale: null };
const listeners = new Set<() => void>();
function setState(patch: Partial<LocalDevices>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

/** Hook: qué equipos están conectados a este navegador ahora. */
export function useLocalDevices(): LocalDevices {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

// ---------- Escaneos ----------
// Cada ScanField que aparece se anota aquí; el último anotado (el que está en
// pantalla) recibe el escaneo. Así un escáner USB o de anillo entra al mismo
// campo que el modo teclado, sin que la persona haga nada distinto.
const scanTargets: ((code: string) => void)[] = [];

/** Anota quién recibe los escaneos. Devuelve la función para quitarse. */
export function subscribeScan(cb: (code: string) => void): () => void {
  scanTargets.push(cb);
  return () => {
    const i = scanTargets.lastIndexOf(cb);
    if (i >= 0) scanTargets.splice(i, 1);
  };
}

/** Entrega un escaneo al campo activo. Exportada para pruebas y simuladores. */
export function emitScan(code: string) {
  const clean = code.trim();
  if (!clean) return;
  const target = scanTargets[scanTargets.length - 1];
  if (target) target(clean);
}

// ---------- Lectura de reportes HID POS ----------
/**
 * Saca el código de un reporte de escáner HID POS (página de uso 0x8C).
 * La mayoría de las marcas manda: [largo, ...3 bytes de simbología..., datos].
 * Como cada marca acomoda los bytes un poco distinto, se hace lo seguro:
 * se toman los caracteres imprimibles dentro del largo y se quita el
 * identificador AIM del inicio (por ejemplo "]C0" de Code 128) si viene.
 */
export function parseHidPosReport(bytes: Uint8Array): string {
  const len = bytes[0] ?? 0;
  const body = len > 0 && len <= bytes.length - 1 ? bytes.subarray(1, 1 + len) : bytes;
  let text = '';
  for (const b of body) if (b >= 0x20 && b <= 0x7e) text += String.fromCharCode(b);
  return text.replace(/^\][A-Za-z][0-9A-Za-z]/, '').trim();
}

// ---------- Lectura de básculas ----------
/**
 * Convierte una línea de texto de báscula en gramos. Acepta los formatos más
 * comunes: "ST,GS,+0001.250kg", "  1.250 kg", "1250 g", "2.75 lb", "8.5 oz".
 * Estable: "ST" lo confirma; "US", "MO" o "?" dicen que todavía se mueve.
 * Devuelve null si la línea no trae un peso.
 */
export function parseScaleLine(line: string): { grams: number; stable: boolean } | null {
  const m = /([+-]?)\s*(\d+(?:[.,]\d+)?)\s*(kg|g|lbs?|oz)\b/i.exec(line);
  if (!m) return null;
  const n = Number(m[2]!.replace(',', '.')) * (m[1] === '-' ? -1 : 1);
  const unit = m[3]!.toLowerCase();
  const factor = unit === 'kg' ? 1000 : unit === 'g' ? 1 : unit === 'oz' ? 28.349523125 : 453.59237;
  const grams = Math.round(n * factor * 10) / 10;
  const unstable = /\bUS\b|\bMO\b|\?/i.test(line);
  return { grams, stable: !unstable };
}

/** "1.250 kg" para mostrar en pantalla. */
export function formatKg(grams: number | null | undefined): string {
  if (grams == null) return '—';
  return `${(grams / 1000).toFixed(3)} kg`;
}

// ---------- Lo que se recuerda en este dispositivo para reconectar solo ----------
interface Saved {
  scale?: { usbVendorId?: number; usbProductId?: number; baudRate: number };
  hidScanner?: { vendorId: number; productId: number };
}
const SAVED_KEY = 'equipos-locales';
function loadSaved(): Saved {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) ?? '{}') as Saved;
  } catch {
    return {};
  }
}
function save(patch: Partial<Saved>) {
  localStorage.setItem(SAVED_KEY, JSON.stringify({ ...loadSaved(), ...patch }));
}

// ---------- Escáner USB (WebHID) ----------
let hidDevice: HidDevice | null = null;
let hidListening = false;

async function attachHid(d: HidDevice) {
  if (!d.opened) await d.open();
  hidDevice = d;
  d.addEventListener('inputreport', (e) => {
    const code = parseHidPosReport(new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength));
    if (code) emitScan(code);
  });
  if (!hidListening) {
    hidListening = true;
    nav().hid?.addEventListener('disconnect', (e) => {
      if (e.device === hidDevice) {
        hidDevice = null;
        setState({ scanner: null });
        announce(t('Se desconectó el escáner. Puedes seguir escribiendo o escaneando en modo teclado.'), 'assertive');
      }
    });
  }
  setState({ scanner: { name: d.productName || t('Escáner USB'), via: 'webhid' } });
  save({ hidScanner: { vendorId: d.vendorId, productId: d.productId } });
  announce(t('Escáner conectado: {productName}.', { productName: d.productName || t('escáner USB') }));
}

/** Pide permiso y conecta un escáner USB (llamar desde un clic). */
export async function connectHidScanner(): Promise<void> {
  const hid = nav().hid;
  if (!hid) throw new Error(t(SIN_SOPORTE));
  // 0x8C = página de uso de escáneres de código de barras (HID POS).
  const [d] = await hid.requestDevice({ filters: [{ usagePage: 0x8c }] });
  if (!d) throw new Error(t('No elegiste ningún escáner.'));
  await attachHid(d);
}

// ---------- Escáner de anillo (Web Bluetooth) ----------
// Los anillos que exponen un "puerto serie" por Bluetooth LE usan alguno de
// estos dos servicios. Los que solo funcionan como teclado Bluetooth (HID) no
// los necesitan: se emparejan en la configuración del sistema y escriben solos.
const BLE_SERIAL = [
  { service: '6e400001-b5a3-f393-e0a9-e50e24dcca9e', notify: '6e400003-b5a3-f393-e0a9-e50e24dcca9e' }, // Nordic UART
  { service: '0000ffe0-0000-1000-8000-00805f9b34fb', notify: '0000ffe1-0000-1000-8000-00805f9b34fb' }, // serie genérico
];

/** Pide permiso y conecta un escáner de anillo por Bluetooth (llamar desde un clic). */
export async function connectBleScanner(): Promise<void> {
  const bt = nav().bluetooth;
  if (!bt) throw new Error(t(SIN_SOPORTE));
  const device = await bt.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERIAL.map((s) => s.service) });
  const server = await device.gatt?.connect();
  if (!server) throw new Error(t('No se pudo conectar por Bluetooth.'));
  let ch: BleCharacteristic | null = null;
  for (const s of BLE_SERIAL) {
    try {
      ch = await (await server.getPrimaryService(s.service)).getCharacteristic(s.notify);
      break;
    } catch {
      // este anillo no usa ese servicio; probamos el siguiente
    }
  }
  if (!ch) {
    device.gatt?.disconnect();
    throw new Error(t('Este anillo no tiene puerto serie Bluetooth. Emparéjalo en la configuración de Bluetooth del equipo: funcionará en modo teclado.'));
  }
  // El anillo manda el código en pedazos; se junta hasta el Enter (\r o \n).
  let buffer = '';
  const decoder = new TextDecoder();
  ch.addEventListener('characteristicvaluechanged', (e) => {
    const v = e.target.value;
    if (!v) return;
    buffer += decoder.decode(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    const parts = buffer.split(/[\r\n]+/);
    buffer = parts.pop() ?? '';
    parts.forEach((p) => emitScan(p));
  });
  await ch.startNotifications();
  device.addEventListener('gattserverdisconnected', () => {
    setState({ scanner: null });
    announce(t('Se desconectó el escáner de anillo. Puedes seguir en modo teclado.'), 'assertive');
  });
  setState({ scanner: { name: device.name || t('Escáner de anillo'), via: 'web_bluetooth' } });
  announce(t('Escáner de anillo conectado: {name}.', { name: device.name || t('sin nombre') }));
}

// ---------- Báscula (WebSerial) ----------
let scalePort: SerialPortLike | null = null;
let serialListening = false;

async function attachScale(port: SerialPortLike, baudRate: number) {
  await port.open({ baudRate });
  scalePort = port;
  const info = port.getInfo();
  save({ scale: { usbVendorId: info.usbVendorId, usbProductId: info.usbProductId, baudRate } });
  setState({ scale: { name: t('Báscula USB'), grams: null, stable: false, at: 0 } });
  announce(t('Báscula conectada.'));
  if (!serialListening) {
    serialListening = true;
    nav().serial?.addEventListener('disconnect', (e) => {
      if (e.target === scalePort) dropScale();
    });
  }
  // Algunas básculas mandan el peso solas; otras esperan que se lo pidan con
  // "W" + Enter. Si en 1.5 s no llega nada, se lo pedimos cada segundo.
  let lastData = Date.now();
  const poll = window.setInterval(() => {
    if (scalePort !== port) return window.clearInterval(poll);
    if (Date.now() - lastData > 1500 && port.writable && !port.writable.locked) {
      const w = port.writable.getWriter();
      void w.write(new TextEncoder().encode('W\r\n')).finally(() => w.releaseLock());
    }
  }, 1000);
  // Lee el texto línea por línea y actualiza el peso.
  void (async () => {
    const reader = port.readable?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        lastData = Date.now();
        buffer += decoder.decode(value, { stream: true });
        // Fin de línea: Enter, salto o ETX (carácter 3, lo usan algunas básculas).
        const lines = buffer.replaceAll(String.fromCharCode(3), '\n').split(/[\r\n]+/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const w = parseScaleLine(line);
          if (w && state.scale) setState({ scale: { ...state.scale, grams: w.grams, stable: w.stable, at: Date.now() } });
        }
      }
    } catch {
      // se desconectó o se cerró el puerto
    } finally {
      reader.releaseLock();
      window.clearInterval(poll);
      if (scalePort === port) dropScale();
    }
  })();
}

function dropScale() {
  scalePort = null;
  setState({ scale: null });
  announce(t('Se desconectó la báscula. Puedes escribir el peso a mano.'), 'assertive');
}

/** Pide permiso y conecta una báscula USB o serie (llamar desde un clic). */
export async function connectScale(baudRate = 9600): Promise<void> {
  const serial = nav().serial;
  if (!serial) throw new Error(t(SIN_SOPORTE));
  const port = await serial.requestPort();
  await attachScale(port, baudRate);
}

/** Cierra la báscula a propósito (por ejemplo para cambiar la velocidad). */
export async function disconnectScale() {
  const p = scalePort;
  scalePort = null;
  setState({ scale: null });
  await p?.close().catch(() => undefined);
}

// ---------- Reconexión al abrir la app ----------
let restored = false;
/**
 * Reconecta, sin preguntar, los equipos que esta persona ya autorizó en este
 * navegador. No hace nada si el navegador no los soporta. Se llama una vez.
 */
export async function restoreLocalDevices() {
  if (restored) return;
  restored = true;
  const saved = loadSaved();
  try {
    if (saved.hidScanner && nav().hid) {
      const d = (await nav().hid!.getDevices()).find((x) => x.vendorId === saved.hidScanner!.vendorId && x.productId === saved.hidScanner!.productId);
      if (d) await attachHid(d);
    }
    if (saved.scale && nav().serial) {
      const p = (await nav().serial!.getPorts()).find((x) => {
        const i = x.getInfo();
        return i.usbVendorId === saved.scale!.usbVendorId && i.usbProductId === saved.scale!.usbProductId;
      });
      if (p) await attachScale(p, saved.scale.baudRate);
    }
  } catch {
    // Si el equipo no está enchufado, no pasa nada: se puede conectar después.
  }
}
