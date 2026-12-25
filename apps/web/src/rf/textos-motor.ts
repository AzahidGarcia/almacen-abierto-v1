// Textos que salen del motor de pasos (engine.ts) en el idioma elegido.
//
// El motor debe ser copia exacta del que corre en el servidor (regla 7 de
// AGENTS.md), así que no llama al traductor: aquí se traduce lo que regresa.
// Lo usan la pistola del navegador (RfRunner.tsx) y la terminal de texto
// (apps/terminal/src/sesion.ts); por eso no importa nada del navegador.
import { m, marcas, traduceArmado, type Traductor } from '../lib/i18n-nucleo.js'; // ".js": lo pide Node en apps/terminal

/** Opciones conocidas del motor (CHOICE_LABEL en engine.ts); una prueba revisa que no falte ninguna. */
export const OPCIONES_MOTOR = marcas(['Buen estado', 'Abierto', 'Dañado', 'Reacomodar', 'Reacondicionar', 'Devolver a proveedor', 'Cuarentena', 'Destruir'], 'estado o destino de una pieza');

/** Lo que regresa checkValue() cuando un valor no cumple la validación del paso. */
const REVISIONES = [
  m('{campo}: máximo {n} caracteres.'), m('{campo}: debe ser un número.'), m('{campo}: mínimo {n}.'), m('{campo}: máximo {n}.'), m('{campo}: no tiene la forma esperada.'),
];

/** Mensaje de checkValue() traducido. Si lo escribió quien diseñó el flujo (message), se respeta tal cual. */
export function traduceRevision(t: Traductor['t'], mensaje: string | null, paso: { validation?: { message?: string } }): string | null {
  return mensaje === null || paso.validation?.message ? mensaje : traduceArmado(t, mensaje, REVISIONES);
}

/**
 * Pasos con el texto de sus opciones ya traducido. El motor usa optionLabels
 * antes que su propia lista, así que botones, voz y mensaje final salen bien.
 */
export function pasosTraducidos<P extends { options?: string[]; optionLabels?: Record<string, string> }>(t: Traductor['t'], pasos: P[], etiquetas: Record<string, string>): P[] {
  return pasos.map((p) => (p.options ? {
    ...p,
    optionLabels: { ...Object.fromEntries(p.options.filter((o) => etiquetas[o]).map((o) => [o, t(etiquetas[o]!, undefined, 'estado o destino de una pieza')])), ...p.optionLabels },
  } : p));
}
