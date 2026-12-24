// Anonimiza una COPIA de producción para usarla en pruebas o desarrollo.
//
// Se corre sobre la base ya restaurada (nunca sobre producción), con el
// usuario dueño de la base: es mantenimiento de una copia, no operación, por
// eso no pasa por el bus. Hace tres cosas:
//
//   1. Datos personales: nombres y usuarios de las personas, contactos de
//      clientes y proveedores, direcciones de entrega (se dejan ciudad,
//      estado, código postal y país para que las pruebas de rutas sigan
//      sirviendo), choferes, placas y testigos.
//   2. Accesos: invalida contraseñas, segundo factor, sesiones y llaves de
//      API copiadas de producción (si no, la contraseña de producción
//      serviría en pruebas). Opcionalmente deja UN usuario con contraseña
//      nueva para poder entrar.
//   3. Salidas: apaga webhooks y sistemas externos, desactiva los equipos y
//      les cambia el token, y apunta las impresoras a una dirección que no
//      existe. Así pruebas no manda pedidos reales ni imprime en la planta.
//
// También limpia los datos personales dentro del historial (auditoría,
// bitácora de comandos, mensajes recibidos). Por eso la cadena de auditoría
// de la COPIA ya no verifica: es esperado y se dice en el manual.
import type { Sql } from '../db/client.js';
import { hashPassword, randomToken } from '../security/crypto.js';

export interface OpcionesAnonimizar {
  /** Usuario que se conserva (con su nombre de usuario) para poder entrar a la copia. */
  conservarUsuario?: string;
  /** Contraseña nueva de ese usuario (mínimo 10 caracteres). Sin ella, también queda sin poder entrar. */
  passwordConservado?: string;
  /** Limpiar también el historial (auditoría, bitácora, mensajes). Por defecto sí. */
  historial?: boolean;
}

/** Llaves de JSON que pueden traer datos de una persona; su valor se reemplaza en el historial. */
export const LLAVES_PERSONALES = [
  'shipTo', 'ship_to', 'contact', 'displayName', 'display_name', 'username', 'driverName', 'driver_name', 'plates', 'plate',
  'email', 'phone', 'telefono', 'address', 'direccion', 'witness', 'password', 'firstName', 'lastName', 'nombre', 'customerName',
];

/** De una dirección solo se queda lo que no identifica a la persona. */
const LLAVES_DIRECCION_QUE_QUEDAN = ['city', 'ciudad', 'state', 'estado', 'postalCode', 'cp', 'zip', 'country', 'pais'];

export async function anonimizar(sql: Sql, opts: OpcionesAnonimizar = {}): Promise<Record<string, number>> {
  const historial = opts.historial !== false;
  // Un solo hash al azar para todos: nadie conoce esa contraseña (calcular uno por persona sería lento).
  const hashInutil = await hashPassword(randomToken(32));
  const hashConservado = opts.passwordConservado ? await hashPassword(opts.passwordConservado) : hashInutil;
  const keep = opts.conservarUsuario ?? null;
  const n: Record<string, number> = {};
  await sql.begin(async (tx) => {
    // En la copia se saltan los disparadores que protegen el historial (solo el dueño de la base puede).
    await tx`SET LOCAL session_replication_role = replica`;

    // 1. Personas y accesos.
    n.usuarios = (await tx`
      WITH num AS (SELECT id, row_number() OVER (ORDER BY created_at, id) AS k FROM wms.app_user WHERE username IS DISTINCT FROM ${keep})
      UPDATE wms.app_user u SET username = 'usuario-' || num.k, display_name = 'Usuario ' || num.k,
        password_hash = ${hashInutil}, mfa_secret = NULL, mfa_enabled = false, must_change_password = true, a11y_prefs = '{}'::jsonb
      FROM num WHERE u.id = num.id`).count;
    n.usuarioConservado = (await tx`
      UPDATE wms.app_user SET password_hash = ${hashConservado}, mfa_secret = NULL, mfa_enabled = false,
        must_change_password = ${!opts.passwordConservado}, failed_logins = 0, locked_until = NULL, frozen_at = NULL
      WHERE username = ${keep}`).count;
    n.sesiones = (await tx`UPDATE wms.session SET revoked_at = now() WHERE revoked_at IS NULL`).count;
    n.llavesApi = (await tx`UPDATE wms.api_key SET revoked_at = now() WHERE revoked_at IS NULL`).count;

    // 2. Datos personales en tablas de operación.
    n.contactos = (await tx`UPDATE wms.partner SET contact = '{}'::jsonb WHERE contact <> '{}'::jsonb`).count;
    n.direcciones = (await tx`
      UPDATE wms.outbound_order SET ship_to = (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(ship_to) AS e(k, v) WHERE k = ANY(${LLAVES_DIRECCION_QUE_QUEDAN}))
      WHERE ship_to IS NOT NULL AND ship_to <> '{}'::jsonb`).count;
    n.direcciones += (await tx`
      UPDATE wms.load_stop SET ship_to = (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(ship_to) AS e(k, v) WHERE k = ANY(${LLAVES_DIRECCION_QUE_QUEDAN}))
      WHERE ship_to IS NOT NULL AND ship_to <> '{}'::jsonb`).count;
    n.choferes = (await tx`UPDATE wms.load SET driver_name = CASE WHEN driver_name IS NULL THEN NULL ELSE 'Chofer' END,
                                             plates = CASE WHEN plates IS NULL THEN NULL ELSE 'XXX-000' END
                          WHERE driver_name IS NOT NULL OR plates IS NOT NULL`).count;
    n.choferes += (await tx`UPDATE wms.yard_equipment SET driver_name = CASE WHEN driver_name IS NULL THEN NULL ELSE 'Chofer' END,
                                                       plate = CASE WHEN plate IS NULL THEN NULL ELSE 'XXX-000' END
                           WHERE driver_name IS NOT NULL OR plate IS NOT NULL`).count;
    n.testigos = (await tx`UPDATE wms.disposal SET witness = 'Testigo' WHERE witness IS NOT NULL`).count;
    n.eventosSeguridad = (await tx`UPDATE wms.security_event SET username = 'anonimo', ip = NULL WHERE username IS NOT NULL OR ip IS NOT NULL`).count;

    // 3. Salidas hacia afuera: nada de pedidos reales ni impresión en planta.
    n.webhooks = (await tx`UPDATE wms.webhook_subscription SET active = false WHERE active`).count;
    n.sistemasExternos = (await tx`UPDATE wms.integration_endpoint SET archived_at = now() WHERE archived_at IS NULL`).count;
    n.equipos = (await tx`UPDATE wms.device SET status = 'disabled', token_hash = 'anonimizado-' || gen_random_uuid(),
                                             prev_token_hash = NULL, prev_token_valid_until = NULL, assigned_user_id = NULL`).count;
    n.impresoras = (await tx`UPDATE wms.printer SET host = 'impresora-desactivada.invalid' WHERE host <> 'impresora-desactivada.invalid'`).count;
    n.trabajosPendientes = (await tx`UPDATE wms.job SET status = 'failed', last_error = 'Cancelado al anonimizar la copia', finished_at = now()
                                     WHERE status IN ('queued', 'running') AND kind = 'webhook.deliver'`).count;

    // 4. Historial: se reemplazan los valores de llaves personales en los JSON.
    if (historial) {
      await tx.unsafe(`
        CREATE FUNCTION pg_temp.anon_json(j jsonb, llaves text[]) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $f$
        DECLARE r jsonb; k text; v jsonb;
        BEGIN
          IF j IS NULL THEN RETURN NULL; END IF;
          IF jsonb_typeof(j) = 'object' THEN
            r := '{}'::jsonb;
            FOR k, v IN SELECT * FROM jsonb_each(j) LOOP
              IF k = ANY(llaves) AND v <> 'null'::jsonb THEN r := r || jsonb_build_object(k, '[anonimizado]');
              ELSE r := r || jsonb_build_object(k, pg_temp.anon_json(v, llaves)); END IF;
            END LOOP;
            RETURN r;
          ELSIF jsonb_typeof(j) = 'array' THEN
            SELECT coalesce(jsonb_agg(pg_temp.anon_json(e, llaves)), '[]'::jsonb) INTO r FROM jsonb_array_elements(j) e;
            RETURN r;
          END IF;
          RETURN j;
        END $f$`);
      const ll = LLAVES_PERSONALES;
      n.auditoria = (await tx`UPDATE wms.audit_log SET before = pg_temp.anon_json(before, ${ll}), after = pg_temp.anon_json(after, ${ll})`).count;
      n.bitacora = (await tx`UPDATE wms.command_log SET payload = pg_temp.anon_json(payload, ${ll}), result = pg_temp.anon_json(result, ${ll})`).count;
      n.bitacora += (await tx`UPDATE wms.command_failure SET payload = pg_temp.anon_json(payload, ${ll})`).count;
      // Errores rastreados (migración 240): el mensaje puede citar un dato entre comillas; la pila no hace falta en una copia.
      n.errores = (await tx`UPDATE wms.error_group SET message = regexp_replace(message, '"[^"]*"', '"[anonimizado]"', 'g'), stack = NULL, last_user_id = NULL`).count;
      n.mensajes = (await tx`UPDATE wms.inbox_message SET body = '[anonimizado]', mapped_input = pg_temp.anon_json(mapped_input, ${ll}), result = pg_temp.anon_json(result, ${ll})`).count;
      n.eventos = (await tx`UPDATE wms.outbox_event SET payload = pg_temp.anon_json(payload, ${ll})`).count;
      n.aprobaciones = (await tx`UPDATE wms.approval_request SET payload = pg_temp.anon_json(payload, ${ll}), result = pg_temp.anon_json(result, ${ll})`).count;
      n.importaciones = (await tx`UPDATE wms.import_row SET input = pg_temp.anon_json(input, ${ll}), result = pg_temp.anon_json(result, ${ll})`).count;
      n.trabajos = (await tx`UPDATE wms.job SET payload = pg_temp.anon_json(payload, ${ll}), result = pg_temp.anon_json(result, ${ll})`).count;
    }
  });
  return n;
}
