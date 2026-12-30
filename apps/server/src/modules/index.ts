// Arma el registro con todos los módulos. Para agregar uno nuevo:
// crea src/modules/mi-modulo.ts con una función registerX(r) y llámala aquí.
// Las personalizaciones locales van en src/local/index.ts (capa "local").
import { CommandBus } from '../core/bus.js';
import { Registry } from '../core/registry.js';
import type { Sql } from '../db/client.js';
import { registerInventory } from './inventory.js';
import { registerSecurity } from './security.js';
import { registerSetup } from './setup.js';
import { registerTasks } from './tasks.js';
import { registerInbound } from './inbound.js';
import { registerCounts } from './counts.js';
import { registerOutbound } from './outbound.js';
import { registerUi } from './ui.js';
import { registerFlows } from './flows.js';
import { registerCommandDesigns } from './command-designs.js';
import { registerProcesses } from './processes.js';
import { registerIntegrations } from './integrations.js';
import { registerImports } from './imports.js';
import { registerAnalytics } from './analytics.js';
import { registerYard } from './yard.js';
import { registerBilling } from './billing.js';
import { registerLoads } from './loads.js';
import { registerPatio } from './patio.js';
import { registerLabor } from './labor.js';
import { registerReturns } from './returns.js';
import { registerVas } from './vas.js';
import { registerReglas } from './reglas.js';
import { registerLocationSafety } from './location-safety.js';
import { registerRules } from './rules.js';
import { registerContainers } from './containers.js';
import { registerAdmin } from './admin.js';
import { registerReports } from './reports.js';
import { registerAccessibility } from './accessibility.js';
import { registerIdioma } from './idioma.js';
import { registerDevices } from './devices.js';
import { registerEnvironment } from './environment.js';
import { registerObservabilidad } from './observabilidad.js';
import { registerAi } from './ai-registro.js'; // asistente de IA opcional (ai.ts, ai-chat.ts)

export interface Services {
  sql: Sql;
  registry: Registry;
  bus: CommandBus;
}

export type ModuleRegistrar = (r: Registry, services: () => Services) => void;

/** Módulos del núcleo, en orden. Las fases siguientes agregan los suyos aquí. */
export const coreModules: ModuleRegistrar[] = [
  (r) => registerSetup(r),
  (r, s) => registerSecurity(r, () => s().bus),
  (r) => registerInventory(r),
  (r) => registerTasks(r),
  (r) => registerInbound(r),
  (r) => registerCounts(r),
  (r) => registerOutbound(r),
  (r) => registerUi(r),
  // Diseñador de flujos de la pistola, comandos compuestos y textos de comandos (desde pantalla).
  (r, s) => registerFlows(r, s),
  (r) => registerCommandDesigns(r),
  // Diseñador de procesos del sistema (recepción, acomodo, conteo, surtido…): ola 8.
  (r) => registerProcesses(r),
  (r, s) => registerIntegrations(r, s),
  (r, s) => registerImports(r, s),
  (r) => registerAnalytics(r),
  (r) => registerYard(r),
  (r) => registerBilling(r),
  (r) => registerLoads(r),
  (r) => registerPatio(r),
  (r) => registerLabor(r),
  (r) => registerReturns(r),
  (r) => registerVas(r),
  (r) => registerReglas(r),
  // Normas de seguridad por ubicación: placa del rack, excepciones y "¿por qué no entra aquí?".
  (r) => registerLocationSafety(r),
  (r) => registerContainers(r),
  (r) => registerAdmin(r),
  (r) => registerReports(r),
  (r) => registerAccessibility(r),
  // Idioma de cada persona y de la plataforma (Mi perfil, Ajustes → Idioma).
  (r) => registerIdioma(r),
  // Equipos externos: escáneres, impresoras, básculas, RFID, sorters, voz, luces y robots.
  (r) => registerDevices(r),
  (r) => registerEnvironment(r),
  (r) => registerObservabilidad(r), // errores y códigos de rastreo (ola 7)
  // Asistente de IA (chatbot): opcional, apagado por defecto (ai.enabled).
  (r, s) => registerAi(r, s),
  // Reglas propias: va al final porque engancha validaciones a comandos de los módulos anteriores.
  (r) => registerRules(r),
];

export function createServices(sql: Sql, extraModules: ModuleRegistrar[] = []): Services {
  const registry = new Registry();
  const services = { sql, registry } as Services;
  for (const register of [...coreModules, ...extraModules]) register(registry, () => services);
  services.bus = new CommandBus(sql, registry);
  return services;
}
