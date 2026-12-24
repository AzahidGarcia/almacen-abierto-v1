// Registro de adaptadores del gateway.
//
// Para agregar uno nuevo:
//   1. Crea un archivo en esta carpeta (por ejemplo "mi-equipo.ts") que haga
//      `export default defineAdapter({ name: 'mi-equipo', ... })` (ver types.ts
//      y zpl-tcp.ts como ejemplo corto).
//   2. Agrega aquí su import y ponlo en la lista ADAPTERS.
//   3. Agrega su prueba en apps/gateway/test y su sección en docs/manuales/equipos/README.md.
// El nombre ("name") es lo que se escribe en la configuración: `adaptador: mi-equipo`.
import type { AdapterDefinition } from './types.js';
import httpWebhook from './http-webhook.js';
import mqttGeneric from './mqtt-generic.js';
import rfidTcp from './rfid-tcp.js';
import scaleSerial from './scale-serial.js';
import scannerSerial from './scanner-serial.js';
import scannerTcp from './scanner-tcp.js';
import zplTcp from './zpl-tcp.js';
import { lightModules, modbusPlc, opcuaPlc, vda5050, voiceTcp } from './automatizacion.js';

export const ADAPTERS: AdapterDefinition[] = [
  zplTcp,
  scannerSerial,
  scaleSerial,
  scannerTcp,
  rfidTcp,
  mqttGeneric,
  httpWebhook,
  // Automatización (robots, PLC, luces y voz): ver automatizacion.ts.
  vda5050,
  opcuaPlc,
  modbusPlc,
  lightModules,
  voiceTcp,
];

/** Busca un adaptador por nombre (o undefined si no existe). */
export function findAdapter(name: string): AdapterDefinition | undefined {
  return ADAPTERS.find((a) => a.name === name);
}

export type { AdapterContext, AdapterDefinition, CheckResult } from './types.js';
export { defineAdapter } from './types.js';
