// Tipos comunes de los adaptadores del gateway.
//
// Un adaptador traduce entre el contrato (@almacen/device-contract) y el
// protocolo de un equipo. Cada archivo de esta carpeta exporta por defecto
// una definición hecha con defineAdapter().
import type { DeviceAdapter, DeviceKind } from '@almacen/device-contract';
import type { z } from 'zod';
import type { Logger } from '../log.js';

/** Lo que el gateway le da a cada adaptador al crearlo. */
export interface AdapterContext {
  /** Código del equipo en el WMS (va en cada evento). */
  deviceCode: string;
  log: Logger;
}

/** Resultado de probar la conexión con el equipo (`--check`). */
export interface CheckResult {
  ok: boolean;
  /** Qué se probó y qué pasó, en español. Si falló, qué revisar. */
  detail: string;
}

export interface AdapterDefinition {
  /** Nombre que se escribe en la configuración ("adaptador: zpl-tcp"). */
  name: string;
  kinds: readonly DeviceKind[];
  /** Una línea en español para la documentación y los mensajes. */
  description: string;
  /** Opciones que acepta (se validan al cargar la configuración). Opcional. */
  options?: z.ZodType;
  /** Crea una instancia para un equipo. */
  create(ctx: AdapterContext): DeviceAdapter;
  /** Prueba la conexión sin dejar nada corriendo. Opcional. */
  check?(options: Record<string, unknown>, ctx: AdapterContext): Promise<CheckResult>;
}

/** Ayuda a escribir un adaptador con las opciones ya tipadas. */
export function defineAdapter<S extends z.ZodType>(def: {
  name: string;
  kinds: readonly DeviceKind[];
  description: string;
  options: S;
  create(ctx: AdapterContext): DeviceAdapter;
  check?(options: z.output<S>, ctx: AdapterContext): Promise<CheckResult>;
}): AdapterDefinition {
  return def as unknown as AdapterDefinition;
}
