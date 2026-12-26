// Seguridad del asistente (chatbot): qué puede leer, proponer y ejecutar.
//
// Es una LISTA PERMITIDA (allowlist): lo que no está aquí, el asistente no lo
// toca, aunque el rol de la persona sí pueda hacerlo desde su pantalla.
// Un comando o consulta nuevo NO entra solo al chat: alguien tiene que
// agregarlo aquí a propósito (y la prueba test/chatbot-seguridad.test.ts
// revisa que no choque con la lista de "nunca").
//
// Tres capas, en este orden:
//   1. NUNCA: familias que quedan fuera siempre (usuarios, roles, llaves,
//      ajustes y seguridad, importaciones, integraciones, equipos e
//      impresoras, publicar o regresar diseños, excepciones de racks…).
//      Gana sobre cualquier otra lista.
//   2. Lista permitida del chat (CHAT_COMMANDS y CHAT_QUERIES).
//   3. El permiso del rol de la persona (lo revisa el bus o runQuery con el
//      usuario real, nunca una cuenta de servicio).
//
// Además aquí viven las piezas que usa ai-chat.ts para cerrar ataques:
//   - token de confirmación de un solo uso y huella del contenido propuesto;
//   - límites por turno (llamadas al modelo, tamaño del texto que se manda);
//   - limpieza de secretos (llaves, variables de entorno) en lo que sale.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { AppError } from '../core/errors.js';
import { redactText } from '../obs/log.js';
import type { Services } from './index.js';
import { m, t } from '../idiomas/index.js';

/**
 * Cómo puede usar el asistente un comando:
 *   propone  lo ofrece en una tarjeta; solo se ejecuta cuando la persona confirma.
 *   ensayo   solo lo corre en ensayo (transacción que se deshace), nunca lo propone.
 *   interno  lo ejecuta el propio servidor como parte de una confirmación.
 */
export type UsoChat = 'propone' | 'ensayo' | 'interno';

interface Permitido { uso: UsoChat; motivo: string }

/**
 * Comandos que el asistente puede usar. Criterio: operaciones de UN registro,
 * que se pueden revertir con otro comando y que la persona confirma viendo
 * el ensayo. Anular, cancelar o archivar no se proponen (no tienen marcha
 * atrás): se hacen en su pantalla.
 */
export const CHAT_COMMANDS: Record<string, Permitido> = {
  // Inventario: mover, retener y liberar (se revierte con el comando contrario).
  'inventory.move': { uso: 'propone', motivo: m('Mover existencia entre ubicaciones; se regresa con otro movimiento.') },
  'inventory.hold_place': { uso: 'propone', motivo: m('Poner una retención; se quita con inventory.hold_release.') },
  'inventory.hold_release': { uso: 'propone', motivo: m('Quitar una retención.') },
  'inventory.change_status': { uso: 'propone', motivo: m('Cambiar el estado de una existencia (disponible, dañado…); se regresa igual.') },
  'inventory.consolidation_task': { uso: 'propone', motivo: m('Crea una tarea de consolidación; nada se mueve hasta que alguien la hace.') },
  'inventory.transfer_create': { uso: 'propone', motivo: m('Crea un traspaso en borrador; se embarca después con su propio paso.') },
  'lot.hold': { uso: 'propone', motivo: m('Retener un lote; se libera con lot.release.') },
  'lot.release': { uso: 'propone', motivo: m('Liberar un lote retenido.') },
  'location.lock': { uso: 'propone', motivo: m('Bloquear una ubicación; se desbloquea con location.unlock.') },
  'location.unlock': { uso: 'propone', motivo: m('Desbloquear una ubicación.') },
  'lpn.move': { uso: 'propone', motivo: m('Mover un contenedor completo; se regresa con otro movimiento.') },
  // Tareas y trabajo del día.
  'task.assign': { uso: 'propone', motivo: m('Asignar una tarea a una persona; se reasigna o se suelta.') },
  'task.release': { uso: 'propone', motivo: m('Soltar una tarea para que otra persona la tome.') },
  'task.claim': { uso: 'propone', motivo: m('Tomar una tarea para uno mismo.') },
  'replenish.urgent': { uso: 'propone', motivo: m('Pedir un reabasto urgente de una ubicación (crea una tarea).') },
  'count.trigger': { uso: 'propone', motivo: m('Pedir un conteo de una ubicación (crea una tarea; no ajusta nada).') },
  // Entradas.
  'receipt.open': { uso: 'propone', motivo: m('Abrir una recepción.') },
  'receipt.release_putaway': { uso: 'propone', motivo: m('Liberar lo recibido para acomodo (crea tareas).') },
  // Salidas.
  'order.allocate': { uso: 'propone', motivo: m('Reservar existencia para un pedido; se libera con su propio paso.') },
  'order.release': { uso: 'propone', motivo: m('Liberar un pedido a piso.') },
  'wave.plan': { uso: 'propone', motivo: m('Armar una ola en planeación (no libera nada).') },
  'wave.preview': { uso: 'propone', motivo: m('Vista previa de una ola.') },
  // Andenes y patio.
  'dock.schedule': { uso: 'propone', motivo: m('Agendar una cita de andén.') },
  'dock.update': { uso: 'propone', motivo: m('Cambiar una cita de andén.') },
  'yard.move_request': { uso: 'propone', motivo: m('Pedir un movimiento de remolque en el patio.') },
  // Diseñador: solo borradores. Publicar o regresar es de una persona en el diseñador.
  'flow.validate': { uso: 'ensayo', motivo: m('Revisar un flujo de la pistola (en ensayo, no guarda).') },
  'flow.save_draft': { uso: 'propone', motivo: m('Guardar un flujo como BORRADOR; no cambia lo que usa la pistola.') },
  'process.validate': { uso: 'ensayo', motivo: m('Revisar un proceso del sistema (en ensayo, no guarda).') },
  'process.save_draft': { uso: 'propone', motivo: m('Guardar un proceso como BORRADOR; no cambia lo publicado.') },
  // Lo usa la confirmación en producción con ai.prod_confirmation = "aprobacion".
  'chat.request_approval': { uso: 'interno', motivo: m('Convierte una propuesta confirmada en solicitud para que OTRA persona la apruebe.') },
};

/**
 * Comandos extra que solo pueden ir en un PLAN DE ESCENARIOS: corren en
 * pruebas o desarrollo y dentro de una transacción que se deshace siempre,
 * así que sirven para preparar datos (crear artículos, ajustar saldo) sin
 * que nada quede guardado. Igual pasan por la lista de "nunca".
 */
export const SCENARIO_COMMANDS: Record<string, string> = {
  'warehouse.create': m('Preparar un almacén de prueba.'),
  'zone.create': m('Preparar una zona de prueba.'),
  'location.create': m('Preparar una ubicación de prueba.'),
  'item.create': m('Preparar un artículo de prueba.'),
  'inventory.adjust': m('Poner saldo de prueba.'),
  'movement.correct': m('Probar la corrección de un movimiento.'),
  'asn.create': m('Preparar un aviso de llegada.'),
  'order.create': m('Preparar un pedido.'),
  'order.cancel': m('Probar la cancelación de un pedido.'),
  'receipt.receive_line': m('Probar una recepción.'),
  'receipt.close': m('Probar el cierre de una recepción.'),
  'putaway.confirm': m('Probar un acomodo.'),
  'pick.confirm': m('Probar un surtido.'),
  'pick.short': m('Probar un faltante en surtido.'),
  'wave.release': m('Probar la liberación de una ola.'),
  'count.submit': m('Probar un conteo.'),
  'task.cancel': m('Probar la cancelación de una tarea.'),
};

/**
 * Consultas que el asistente puede leer (siempre con runQuery y el usuario
 * real: permisos, alcance por almacén y RLS por organización y dueño).
 * Quedan fuera las de usuarios, roles, llaves, auditoría, seguridad,
 * ajustes, integraciones, equipos, importaciones, ambientes, cobro y la
 * propia bitácora del chat: no hacen falta para operar y algunas traen
 * datos que no deben salir hacia un proveedor externo.
 */
export const CHAT_QUERIES: Record<string, string> = Object.fromEntries([
  // Inventario y ubicaciones.
  'view.inventory', 'view.items', 'view.item_packaging', 'view.item_families', 'view.item_storage_profile', 'view.hazard_incompatibilities',
  'view.locations', 'view.location_detail', 'view.location_tree', 'view.location_locks', 'view.location_safety', 'view.safety_exceptions',
  'view.warehouses', 'view.zones', 'view.owners', 'view.lookup', 'view.holds', 'view.adjustments', 'view.adjust_reasons', 'view.movements',
  'view.transfers', 'view.transfer', 'view.consolidation', 'view.lpn', 'view.lpns', 'view.pallet_pattern', 'view.storage_groups',
  'view.storage_conflicts', 'view.warehouse_layout', 'view.warehouse_occupancy', 'view.rotation_overrides',
  // Trabajo, entradas y salidas.
  'view.tasks', 'view.my_tasks', 'view.inspections', 'view.putaway_preview', 'view.putaway_suggestion', 'view.asns', 'view.asn',
  'view.receipts', 'view.receipt', 'view.receipt_discrepancies', 'view.receiving_board', 'view.replenish_rules',
  'view.count_calendar', 'view.count_plans', 'view.count_results', 'view.count_review', 'view.count_accuracy', 'view.abc',
  'view.orders', 'view.order', 'view.waves', 'view.wave_detail', 'view.wave_templates', 'view.substitutes', 'view.packing_list',
  'view.carton_types', 'view.pallet_plan', 'view.approvals',
  // Andenes, patio, cargas, devoluciones, kits y servicios.
  'view.dock_schedule', 'view.crossdock_opportunities', 'view.loads', 'view.load', 'view.yard', 'view.yard_equipment', 'view.yard_moves',
  'view.yard_history', 'view.yard_alerts', 'view.rmas', 'view.rma', 'view.return_pending', 'view.rtvs', 'view.disposals',
  'view.vas_tasks', 'view.kit_boms', 'view.work_orders', 'view.work_order',
  // Indicadores.
  'view.kpis', 'view.productivity', 'view.slotting', 'view.forecast', 'view.anomalies', 'view.labor_standards',
  'view.labor_performance', 'view.my_labor',
  // Diseñador (para proponer borradores) y reglas (solo leer).
  'view.flows', 'view.flow_versions', 'view.processes', 'view.process_versions', 'view.rules', 'view.rule_catalog',
  // Rastreo de errores: las de soporte piden support.view; la propia la puede cualquiera.
  'view.errors', 'view.trace', 'view.my_command_failures',
].map((q) => [q, t('Lectura de operación o de diseño, con los permisos de la persona.')]));

/**
 * Familias que el asistente NUNCA lee, propone, ensaya ni pone en un plan de
 * escenarios, aunque alguien las agregue por error a una lista permitida.
 * Cada patrón es un PREFIJO: "user." es toda la familia y "view.import_"
 * todas las consultas de importación.
 */
export const NUNCA: { patron: string; motivo: string }[] = [
  { patron: 'user.', motivo: m('Cambios de usuarios.') },
  { patron: 'role.', motivo: m('Cambios de roles y permisos.') },
  { patron: 'apikey.', motivo: m('Llaves de API (secretos).') },
  { patron: 'me.mfa_', motivo: m('Segundo factor (MFA) de la persona.') },
  { patron: 'me.set_ai_', motivo: m('Proveedor de IA: se elige en Ajustes, no desde el chat.') },
  { patron: 'setting.', motivo: m('Ajustes: incluyen seguridad (MFA, sesiones, auditoría) y la configuración del asistente.') },
  { patron: 'security_alert.', motivo: m('Alertas de seguridad.') },
  { patron: 'audit.', motivo: m('Auditoría.') },
  { patron: 'approval.', motivo: m('Decidir aprobaciones es de una persona, nunca del asistente.') },
  { patron: 'environment.', motivo: m('Cambios entre ambientes y paquetes de configuración.') },
  { patron: 'import.', motivo: m('Importaciones masivas.') },
  { patron: 'inventory.load', motivo: m('Carga masiva de inventario.') },
  { patron: 'location.generate', motivo: m('Generación masiva de ubicaciones.') },
  { patron: 'location.update_many', motivo: m('Cambio masivo de ubicaciones.') },
  { patron: 'rack.', motivo: m('Racks y sus datos de carga (seguridad física).') },
  { patron: 'count.apply_variances', motivo: m('Aplicar diferencias de conteo en bloque.') },
  { patron: 'count.physical_start', motivo: m('Inventario físico completo (congela el almacén).') },
  { patron: 'yard.mark_no_shows', motivo: m('Marcar citas en bloque.') },
  { patron: 'safety_exception.', motivo: m('Excepciones a normas de seguridad de racks.') },
  { patron: 'webhook.', motivo: m('Integraciones y sus secretos.') },
  { patron: 'endpoint.', motivo: m('Integraciones y sus secretos.') },
  { patron: 'integration.', motivo: m('Integraciones.') },
  { patron: 'mapping.', motivo: m('Mapeos de integración.') },
  { patron: 'inventory.publish_snapshot', motivo: m('Manda inventario a sistemas externos.') },
  { patron: 'device.', motivo: m('Equipos externos y sus tokens.') },
  { patron: 'printer.', motivo: m('Impresoras (salida a la red).') },
  { patron: 'label.print', motivo: m('Imprime en una impresora real (también en ensayo).') },
  { patron: 'lpn.print', motivo: m('Imprime en una impresora real (también en ensayo).') },
  { patron: 'flow.publish', motivo: m('Publicar flujos es de una persona en el diseñador.') },
  { patron: 'flow.rollback', motivo: m('Regresar flujos es de una persona en el diseñador.') },
  { patron: 'process.publish', motivo: m('Publicar procesos es de una persona en el diseñador.') },
  { patron: 'process.rollback', motivo: m('Regresar procesos es de una persona en el diseñador.') },
  { patron: 'macro.', motivo: m('Macros: ejecutan secuencias de comandos.') },
  { patron: 'command_text.', motivo: m('Publicar textos de comandos.') },
  { patron: 'rule.', motivo: m('Reglas propias: cambian la lógica del sistema.') },
  { patron: 'custom_field.define', motivo: m('Definir campos cambia el esquema de datos.') },
  { patron: 'custom_field.archive', motivo: m('Archivar campos.') },
  { patron: 'billing.', motivo: m('Cobro.') },
  { patron: 'owner.archive', motivo: m('Archivar dueños.') },
  { patron: 'warehouse.archive', motivo: m('Archivar almacenes.') },
  // Consultas con datos sensibles o de configuración.
  { patron: 'view.users', motivo: m('Usuarios.') },
  { patron: 'view.roles', motivo: m('Roles.') },
  { patron: 'view.role_users', motivo: m('Usuarios por rol.') },
  { patron: 'view.permission_catalog', motivo: m('Permisos.') },
  { patron: 'view.api_keys', motivo: m('Llaves de API.') },
  { patron: 'view.security_', motivo: m('Seguridad.') },
  { patron: 'view.audit', motivo: m('Auditoría.') },
  { patron: 'view.settings', motivo: m('Ajustes.') },
  { patron: 'view.setting_history', motivo: m('Ajustes.') },
  { patron: 'view.ai_chat_log', motivo: m('Bitácora del propio asistente (conversaciones de otras personas).') },
  { patron: 'view.environment_', motivo: m('Ambientes y paquetes de configuración.') },
  { patron: 'view.webhooks', motivo: m('Integraciones.') },
  { patron: 'view.endpoints', motivo: m('Integraciones.') },
  { patron: 'view.mapping', motivo: m('Integraciones.') },
  { patron: 'view.inbox', motivo: m('Mensajes de integración en crudo.') },
  { patron: 'view.import_', motivo: m('Importaciones.') },
  { patron: 'view.device', motivo: m('Equipos externos.') },
];

/** ¿El nombre cae en la lista de "nunca"? Devuelve el motivo o null. */
export function motivoNunca(name: string): string | null {
  const hit = NUNCA.find((n) => name.startsWith(n.patron));
  return hit?.motivo ?? null;
}

export type Revision = { ok: true } | { ok: false; motivo: string };

/**
 * ¿El asistente puede usar este comando de esta forma? No revisa el rol de la
 * persona (eso lo hace el bus con el usuario real): revisa la lista permitida,
 * la lista de "nunca" y que el comando no sea destructivo ni devuelva secretos.
 */
export function revisarComando(services: Services, name: string, uso: UsoChat | 'escenario'): Revision {
  const nunca = motivoNunca(name);
  if (nunca) return { ok: false, motivo: t('El asistente nunca usa {name}: {nunca}', { name, nunca }) };
  const def = services.registry.getCommand(name)?.definition;
  if (!def) return { ok: false, motivo: t('No existe el comando "{name}".', { name }) };
  if (def.secretResultFields?.length) return { ok: false, motivo: t('{name} devuelve secretos: el asistente no lo usa.', { name }) };
  const p = CHAT_COMMANDS[name];
  if (uso === 'escenario') {
    // En un plan de escenarios (que siempre se deshace) vale lo que se puede proponer o ensayar, más los de preparar datos.
    if ((p && p.uso !== 'interno') || SCENARIO_COMMANDS[name]) return { ok: true };
    return { ok: false, motivo: t('{name} no está en la lista de comandos que el asistente puede usar en escenarios.', { name }) };
  }
  if (def.destructive) return { ok: false, motivo: t('{name} es destructivo: el asistente no lo propone.', { name }) };
  if (!p) return { ok: false, motivo: t('{name} no está en la lista de comandos que el asistente puede usar.', { name }) };
  if (p.uso !== uso && !(uso === 'ensayo' && p.uso === 'propone')) return { ok: false, motivo: t('El asistente no puede usar {name} de esta forma ({uso}).', { name, uso }) };
  return { ok: true };
}

/** ¿El asistente puede leer esta consulta? (el permiso del rol lo revisa runQuery). */
export function consultaPermitida(name: string): boolean {
  return !motivoNunca(name) && !!CHAT_QUERIES[name];
}

// ---------------- Token de confirmación ----------------

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Token nuevo de un solo uso (se entrega UNA vez a la pantalla; en la base solo queda su huella). */
export function nuevoToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: sha256(token) };
}

/** Compara el token que manda la pantalla con la huella guardada (en tiempo constante). */
export function tokenValido(token: string | undefined, tokenHash: unknown): boolean {
  if (typeof token !== 'string' || typeof tokenHash !== 'string' || tokenHash.length !== 64) return false;
  const a = Buffer.from(sha256(token), 'hex');
  const b = Buffer.from(tokenHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** JSON con las llaves ordenadas: el mismo contenido da siempre el mismo texto. */
function ordenado(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(ordenado);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenado((v as Record<string, unknown>)[k])]));
  return v;
}

/**
 * Huella del contenido exacto de una propuesta: organización, persona,
 * comando y entrada. Si cualquiera cambia, la confirmación se rechaza.
 */
export function huellaContenido(c: { orgId: string; actorId: string | null; command: string; input: unknown }): string {
  return sha256(JSON.stringify(ordenado({ org: c.orgId, actor: c.actorId, command: c.command, input: c.input ?? null })));
}

// ---------------- Límites por turno ----------------

/** Llamadas al modelo por turno: el más largo (diseñar un flujo) usa 2. */
export const MAX_LLAMADAS_TURNO = 4;
/** Texto máximo que se manda al modelo en una llamada (instrucciones + pregunta + datos). */
export const MAX_CONTEXTO = 100_000;
/** Respuesta máxima que se acepta del modelo (en caracteres de JSON). */
export const MAX_RESPUESTA = 60_000;

/** Proveedor mínimo (el mismo contrato que ai-proveedores.ts). */
export interface ProveedorJson { json(system: string, user: string, schema: Record<string, unknown>): Promise<Record<string, unknown>> }

/**
 * Envuelve un proveedor con los topes por turno: cuántas veces se llama al
 * modelo, cuánto texto se le manda y cuánto se acepta de vuelta. Pasar un
 * tope corta el turno con un error claro (y queda en la bitácora).
 */
export function conTopes<P extends ProveedorJson>(p: P, maxLlamadas = MAX_LLAMADAS_TURNO): P & { llamadas(): number } {
  let n = 0;
  return {
    ...p,
    llamadas: () => n,
    async json(system: string, user: string, schema: Record<string, unknown>) {
      n += 1;
      if (n > maxLlamadas) throw new AppError('ai_limit', t('El asistente pasó el tope de {maxLlamadas} llamadas al modelo en un mensaje.', { maxLlamadas }), 429);
      if (system.length + user.length > MAX_CONTEXTO) throw new AppError('ai_limit', t('El texto para el asistente pasa el tope de {max} caracteres. Pregunta algo más acotado.', { max: MAX_CONTEXTO }), 413);
      const out = await p.json(system, user, schema);
      if (!out || typeof out !== 'object' || Array.isArray(out)) throw new AppError('ai_bad_output', t('El asistente respondió algo que no es un objeto JSON.'), 502);
      if (JSON.stringify(out).length > MAX_RESPUESTA) throw new AppError('ai_limit', t('La respuesta del asistente pasa el tope de tamaño.'), 502);
      return out;
    },
  } as P & { llamadas(): number };
}

// ---------------- Secretos ----------------

/** Nombres de variable de entorno que guardan secretos. */
const NOMBRE_SECRETO = /KEY|SECRET|TOKEN|PASSWORD|PASS|DSN|DATABASE_URL|CREDENTIAL/i;

/**
 * Quita secretos de un texto antes de mostrarlo o guardarlo en la bitácora:
 * el valor de cualquier variable de entorno con nombre de secreto (por
 * ejemplo ANTHROPIC_API_KEY o AI_KEY_MI_EMPRESA) y lo que parezca una llave
 * (sk-…, Bearer …, contraseñas en URLs; ver obs/log.ts).
 */
export function sinSecretos(text: string, env: NodeJS.ProcessEnv = process.env): string {
  let out = text;
  for (const [k, v] of Object.entries(env)) {
    if (!v || v.length < 8 || !NOMBRE_SECRETO.test(k)) continue;
    if (out.includes(v)) out = out.split(v).join(`[${k} oculto]`);
  }
  return redactText(out);
}

/** Igual que sinSecretos, para objetos (respuestas y filas de la bitácora). */
export function limpiarSecretos<T>(v: T, env: NodeJS.ProcessEnv = process.env, depth = 0): T {
  if (typeof v === 'string') return sinSecretos(v, env) as T;
  if (!v || typeof v !== 'object' || depth > 8 || v instanceof Date) return v;
  if (Array.isArray(v)) return v.map((x) => limpiarSecretos(x, env, depth + 1)) as T;
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, limpiarSecretos(x, env, depth + 1)])) as T;
}
