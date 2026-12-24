// Tipos compartidos por el núcleo.
// Actor (quién ejecuta y con qué permisos), alcance, contexto de un comando
// (CommandContext) y definiciones que guarda el registro (core/registry.ts).
// Los importan casi todos los archivos de core/ y modules/.
import type { Tx } from '../db/client.js';

export type Layer = 'core' | 'plugin' | 'local';

/** Qué almacenes y dueños puede tocar quien ejecuta. */
export interface Scope {
  allWarehouses: boolean;
  warehouseIds: string[];
  allOwners: boolean;
  ownerIds: string[];
}

/**
 * Quién ejecuta un comando: persona, llave de API, el sistema, la IA o un
 * equipo externo (el "usuario técnico" de un escáner, báscula, robot…; id = wms.device.id).
 */
export interface Actor {
  kind: 'user' | 'api_key' | 'system' | 'ai' | 'device';
  id: string | null;
  orgId: string;
  displayName: string;
  permissions: string[];
  scope: Scope;
  /** true cuando la IA propuso el comando y una persona lo confirmó */
  proposedByAi?: boolean;
  mfaVerified?: boolean;
}

export interface ScopeTarget {
  warehouseId?: string | null;
  ownerId?: string | null;
}

export interface ApprovalNeed {
  reason: string;
  impact?: Record<string, unknown>;
  warehouseId?: string | null;
}

export interface CommandContext {
  tx: Tx;
  actor: Actor;
  orgId: string;
  commandName: string;
  commandLogId: string;
  approvalId?: string;
  importBatchId?: string;
  sourceMessageId?: string;
  dryRun: boolean;
  /** Datos extra que pidió una regla propia (require_field), por ejemplo un segundo escaneo. */
  ruleData?: Record<string, unknown>;
  /** Publica un evento por outbox, dentro de la misma transacción. */
  emit(eventType: string, payload: Record<string, unknown>): Promise<void>;
  /** Deja una fila de auditoría. */
  audit(action: string, entity: string, entityId: string | null, before: unknown, after: unknown): Promise<void>;
  /** Llama otro comando dentro de la misma transacción (revisa permisos). */
  call<T = unknown>(name: string, input: unknown): Promise<T>;
}

export interface QueryContext {
  db: Tx;
  actor: Actor;
  orgId: string;
}
