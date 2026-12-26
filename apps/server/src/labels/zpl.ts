// ZPL (el lenguaje de las impresoras Zebra): validación y vista previa.
//
// - validateZpl revisa una etiqueta antes de mandarla a la impresora: inicio y
//   fin, campos cerrados, coordenadas dentro de la etiqueta, solo los comandos
//   que usamos y ningún comando de dispositivo (~) que pudiera reiniciar o
//   reconfigurar la impresora.
// - renderZplSvg dibuja la etiqueta en SVG (texto, cajas y Code 128) para verla
//   en pantalla, imprimirla como PDF desde el navegador o revisar lo que
//   recibió el simulador de impresora.
// Solo entiende el subconjunto de ZPL que genera este sistema.
import { code128Modules, gs1128Modules, isCode128B, isGs1Numeric } from './code128.js';
import { t } from '../idiomas/index.js';

export interface ZplElement {
  kind: 'text' | 'barcode' | 'box';
  x: number; y: number;
  text?: string; height?: number; width?: number; module?: number; humanReadable?: boolean; thickness?: number;
  /** Código GS1-128 (^BC con modo D): el texto trae los identificadores entre paréntesis, p. ej. (00)…. */
  gs1?: boolean;
}
export interface ZplCheck { ok: boolean; errors: string[]; width: number; height: number; elements: ZplElement[] }

// Comandos de formato permitidos. Cualquier otro se rechaza.
const ALLOWED = new Set(['XA', 'XZ', 'CI', 'PW', 'LL', 'FO', 'A0', 'FD', 'FS', 'BY', 'BC', 'GB', 'FX', 'LH', 'PQ']);

export function validateZpl(zpl: string): ZplCheck {
  const errors: string[] = [];
  const elements: ZplElement[] = [];
  const text = zpl.replace(/\r/g, '');
  if (/~/.test(text)) errors.push(t('La etiqueta trae comandos de dispositivo (~), que pueden reconfigurar la impresora.'));
  if (!text.trimStart().startsWith('^XA')) errors.push(t('La etiqueta debe empezar con ^XA.'));
  if (!text.trimEnd().endsWith('^XZ')) errors.push(t('La etiqueta debe terminar con ^XZ.'));
  if ((text.match(/\^XA/g) ?? []).length !== 1) errors.push(t('Debe haber exactamente una etiqueta (^XA … ^XZ).'));

  let width = 812; // 4 pulgadas a 203 ppp
  let height = 1218; // 6 pulgadas
  let origin = { x: 0, y: 0 };
  let font = { h: 30, w: 30 };
  let barcode: { module: number; height: number; hr: boolean; gs1: boolean } | null = null;
  let box: { w: number; h: number; t: number } | null = null;
  let moduleWidth = 2;
  let inField = false;

  // Divide en comandos: "^XX" seguido de sus parámetros hasta el siguiente ^.
  const commands = text.split('^').slice(1).map((chunk) => ({ name: chunk.slice(0, 2).toUpperCase(), args: chunk.slice(2).replace(/\n+$/, '') }));
  for (const { name, args } of commands) {
    if (!ALLOWED.has(name)) {
      errors.push(t('Comando no permitido: ^{name}.', { name }));
      continue;
    }
    const nums = args.split(',').map((a) => Number(a.trim()));
    switch (name) {
      case 'PW': width = nums[0] || width; break;
      case 'LL': height = nums[0] || height; break;
      case 'FO': origin = { x: nums[0] || 0, y: nums[1] || 0 }; break;
      case 'A0': font = { h: Number(args.split(',')[1]) || 30, w: Number(args.split(',')[2]) || 30 }; barcode = null; box = null; break;
      case 'BY': moduleWidth = nums[0] || 2; break;
      case 'BC': {
        const parts = args.split(',');
        // Sexto parámetro de ^BC: modo. D = GS1-128 (UCC/EAN-128 con FNC1).
        barcode = { module: moduleWidth, height: Number(parts[1]) || 100, hr: (parts[2] ?? 'Y').trim().toUpperCase() !== 'N', gs1: (parts[5] ?? '').trim().toUpperCase() === 'D' };
        box = null;
        break;
      }
      case 'GB': box = { w: nums[0] || 1, h: nums[1] || 1, t: nums[2] || 1 }; barcode = null; break;
      case 'FD': {
        if (inField) errors.push(t('Hay un ^FD sin cerrar con ^FS.'));
        inField = true;
        if (barcode?.gs1) {
          const digits = args.replace(/[()]/g, '');
          if (!isGs1Numeric(digits)) errors.push(t('El código GS1-128 "{args}" debe llevar solo dígitos (en número par) y sus identificadores entre paréntesis.', { args }));
          else elements.push({ kind: 'barcode', x: origin.x, y: origin.y, text: args, height: barcode.height, module: barcode.module, humanReadable: barcode.hr, gs1: true });
        } else if (barcode) {
          if (!isCode128B(args)) errors.push(t('El código de barras "{args}" tiene caracteres que Code 128 no admite.', { args }));
          else elements.push({ kind: 'barcode', x: origin.x, y: origin.y, text: args, height: barcode.height, module: barcode.module, humanReadable: barcode.hr });
        } else {
          elements.push({ kind: 'text', x: origin.x, y: origin.y, text: args, height: font.h, width: font.w });
        }
        break;
      }
      case 'FS':
        if (!inField && !box) errors.push(t('Hay un ^FS sin ^FD.'));
        if (box) elements.push({ kind: 'box', x: origin.x, y: origin.y, width: box.w, height: box.h, thickness: box.t });
        inField = false; barcode = null; box = null;
        break;
      default: break;
    }
  }
  if (inField) errors.push(t('El último campo no se cerró con ^FS.'));
  for (const e of elements) {
    const w = e.kind === 'barcode' ? barModules(e).reduce((a, b) => a + b, 0) * e.module! : e.kind === 'box' ? e.width! : (e.text!.length * e.width!) * 0.6;
    const h = e.kind === 'barcode' ? e.height! + (e.humanReadable ? 40 : 0) : e.height!;
    if (e.x < 0 || e.y < 0 || e.x + w > width + 1 || e.y + h > height + 1) {
      errors.push(t('"{text}" se sale de la etiqueta ({width}×{height} puntos).', { text: e.text ?? t('caja'), width, height }));
    }
  }
  return { ok: errors.length === 0, errors, width, height, elements };
}

/** Anchos de módulo de un código: GS1-128 (sin paréntesis) o Code 128 B. */
const barModules = (e: ZplElement) => (e.gs1 ? gs1128Modules(e.text!.replace(/[()]/g, '')) : code128Modules(e.text!));

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Dibuja la etiqueta en SVG. Lanza un error si la etiqueta no es válida. */
export function renderZplSvg(zpl: string): string {
  const check = validateZpl(zpl);
  if (!check.ok) throw new Error(t('Etiqueta inválida: {errors}', { errors: check.errors.join(' ') }));
  const parts: string[] = [];
  for (const e of check.elements) {
    if (e.kind === 'text') {
      parts.push(`<text x="${e.x}" y="${e.y + e.height! * 0.8}" font-size="${e.height}" font-family="Helvetica, Arial, sans-serif">${esc(e.text!)}</text>`);
    } else if (e.kind === 'box') {
      parts.push(`<rect x="${e.x}" y="${e.y}" width="${e.width}" height="${e.height}" fill="none" stroke="#000" stroke-width="${e.thickness}"/>`);
    } else {
      let x = e.x;
      barModules(e).forEach((w, i) => {
        if (i % 2 === 0) parts.push(`<rect x="${x}" y="${e.y}" width="${w * e.module!}" height="${e.height}"/>`);
        x += w * e.module!;
      });
      if (e.humanReadable) parts.push(`<text x="${e.x}" y="${e.y + e.height! + 32}" font-size="28" font-family="monospace">${esc(e.text!)}</text>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${check.width} ${check.height}" width="${check.width}" height="${check.height}">` +
    `<rect width="100%" height="100%" fill="#fff"/><g fill="#000">${parts.join('')}</g></svg>`;
}
