-- =====================================================================
-- 001_core.sql
-- Núcleo de almacen-abierto: organización, catálogo, inventario,
-- seguridad, bitácora de comandos, auditoría, outbox y cola de trabajos.
--
-- Reglas que este archivo hace cumplir desde la base de datos:
--   1. Nada se borra: todas las tablas rechazan DELETE y TRUNCATE.
--   2. El libro de movimientos (inventory_movement) y la auditoría
--      (audit_log) son inmutables.
--   3. Un saldo nunca queda negativo y lo asignado nunca supera lo físico.
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS wms;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- Funciones de protección
-- ---------------------------------------------------------------------

-- Rechaza cualquier borrado. Se usa en todas las tablas.
CREATE OR REPLACE FUNCTION wms.forbid_delete() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'almacen-abierto no permite borrar registros de %: usa archivar o corregir', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END $$;

-- Rechaza cualquier modificación. Se usa en tablas inmutables.
CREATE OR REPLACE FUNCTION wms.forbid_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'La tabla % es inmutable: los registros no se modifican', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END $$;

-- Mantiene updated_at y row_version (bloqueo optimista).
CREATE OR REPLACE FUNCTION wms.touch_row() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  NEW.row_version := OLD.row_version + 1;
  RETURN NEW;
END $$;

-- Aplica protección contra borrado (fila y TRUNCATE) a una tabla.
CREATE OR REPLACE FUNCTION wms.protect_table(tbl regclass) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE format('CREATE TRIGGER no_delete BEFORE DELETE ON %s FOR EACH ROW EXECUTE FUNCTION wms.forbid_delete()', tbl);
  EXECUTE format('CREATE TRIGGER no_truncate BEFORE TRUNCATE ON %s FOR EACH STATEMENT EXECUTE FUNCTION wms.forbid_delete()', tbl);
END $$;

-- Aplica el mantenimiento de updated_at/row_version a una tabla.
CREATE OR REPLACE FUNCTION wms.track_versions(tbl regclass) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE format('CREATE TRIGGER touch BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION wms.touch_row()', tbl);
END $$;

-- ---------------------------------------------------------------------
-- Organización y lugares
-- ---------------------------------------------------------------------

CREATE TABLE wms.organization (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid GENERATED ALWAYS AS (id) STORED, -- para políticas RLS uniformes
  code        text NOT NULL UNIQUE,
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1
);

CREATE TABLE wms.warehouse (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  code        text NOT NULL,
  name        text NOT NULL,
  timezone    text NOT NULL DEFAULT 'America/Mexico_City',
  address     jsonb NOT NULL DEFAULT '{}',
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code)
);

CREATE TABLE wms.zone (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  code         text NOT NULL,
  name         text NOT NULL,
  -- tipo funcional de la zona: almacenaje, surtido, andén, etc.
  kind         text NOT NULL DEFAULT 'storage'
               CHECK (kind IN ('storage','pick','bulk','dock','staging','returns','quarantine','cold','controlled')),
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  row_version  integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, code)
);

CREATE TABLE wms.location_type (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  code        text NOT NULL,
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code)
);

CREATE TABLE wms.location (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id     uuid NOT NULL REFERENCES wms.warehouse(id),
  zone_id          uuid NOT NULL REFERENCES wms.zone(id),
  location_type_id uuid REFERENCES wms.location_type(id),
  code             text NOT NULL,
  -- uso de la ubicación en los flujos
  role             text NOT NULL DEFAULT 'storage'
                   CHECK (role IN ('storage','pick','receiving','staging','shipping','returns','quarantine','virtual')),
  pick_sequence    integer NOT NULL DEFAULT 0,  -- orden de recorrido para surtir
  max_units        numeric,                      -- capacidad opcional
  max_weight_kg    numeric,
  allow_mixed_items boolean NOT NULL DEFAULT true,
  allow_mixed_lots  boolean NOT NULL DEFAULT true,
  attributes       jsonb NOT NULL DEFAULT '{}',
  archived_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid,
  updated_at       timestamptz NOT NULL DEFAULT now(),
  updated_by       uuid,
  row_version      integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, code)
);

-- ---------------------------------------------------------------------
-- Dueños (clientes 3PL), socios y catálogo de artículos
-- ---------------------------------------------------------------------

CREATE TABLE wms.owner (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  code        text NOT NULL,
  name        text NOT NULL,
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code)
);

CREATE TABLE wms.partner (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  kind        text NOT NULL CHECK (kind IN ('supplier','customer','carrier')),
  code        text NOT NULL,
  name        text NOT NULL,
  contact     jsonb NOT NULL DEFAULT '{}',
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, kind, code)
);

CREATE TABLE wms.item_class (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  parent_id   uuid REFERENCES wms.item_class(id),
  code        text NOT NULL,
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code)
);

CREATE TABLE wms.item (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES wms.organization(id),
  owner_id           uuid NOT NULL REFERENCES wms.owner(id),
  item_class_id      uuid REFERENCES wms.item_class(id),
  sku                text NOT NULL,
  description        text NOT NULL,
  base_uom           text NOT NULL DEFAULT 'PZA',
  lot_controlled     boolean NOT NULL DEFAULT false,
  serial_controlled  boolean NOT NULL DEFAULT false,
  expiry_controlled  boolean NOT NULL DEFAULT false,
  weight_kg          numeric,
  attributes         jsonb NOT NULL DEFAULT '{}',
  archived_at        timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         uuid,
  row_version        integer NOT NULL DEFAULT 1,
  UNIQUE (owner_id, sku)
);

-- Unidades alternas (caja, tarima) con su factor a la unidad base.
CREATE TABLE wms.item_uom (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  item_id     uuid NOT NULL REFERENCES wms.item(id),
  uom         text NOT NULL,
  factor      numeric NOT NULL CHECK (factor > 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_id, uom)
);

-- Códigos de barras: un artículo puede tener varios (EAN, interno, por empaque).
CREATE TABLE wms.item_barcode (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  item_id     uuid NOT NULL REFERENCES wms.item(id),
  barcode     text NOT NULL,
  uom         text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, barcode)
);

-- ---------------------------------------------------------------------
-- Configuración multinivel: cada valor vive en un nivel (scope) y el
-- resolvedor elige el más específico. Ver src/core/config.ts.
-- ---------------------------------------------------------------------

CREATE TABLE wms.setting (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  scope_kind  text NOT NULL CHECK (scope_kind IN
               ('org','warehouse','zone','location_type','location','item_class','item','owner')),
  scope_id    uuid,          -- null solo cuando scope_kind = 'org'
  key         text NOT NULL,
  value       jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  archived_at timestamptz,
  UNIQUE NULLS NOT DISTINCT (org_id, scope_kind, scope_id, key)
);

-- ---------------------------------------------------------------------
-- Inventario
-- ---------------------------------------------------------------------

CREATE TABLE wms.lot (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  lot_code      text NOT NULL,
  expiry_date   date,
  manufactured_on date,
  -- un lote retenido (recall) no se puede asignar a pedidos
  on_hold       boolean NOT NULL DEFAULT false,
  hold_reason   text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1,
  UNIQUE (item_id, lot_code)
);

-- LPN: identificador de contenedor o tarima (license plate number).
CREATE TABLE wms.lpn (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  code          text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (warehouse_id, code)
);

-- Saldo actual por combinación exacta. Solo lo modifica wms/core/inventory.ts
-- dentro de la misma transacción que escribe el movimiento.
CREATE TABLE wms.inventory_balance (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  location_id   uuid NOT NULL REFERENCES wms.location(id),
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  owner_id      uuid NOT NULL REFERENCES wms.owner(id),
  lot_id        uuid REFERENCES wms.lot(id),
  serial        text,
  lpn_id        uuid REFERENCES wms.lpn(id),
  status        text NOT NULL DEFAULT 'available'
                CHECK (status IN ('available','quarantine','damaged','hold')),
  qty           numeric NOT NULL DEFAULT 0 CHECK (qty >= 0),
  allocated_qty numeric NOT NULL DEFAULT 0 CHECK (allocated_qty >= 0),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT allocated_not_above_qty CHECK (allocated_qty <= qty),
  UNIQUE NULLS NOT DISTINCT (location_id, item_id, owner_id, lot_id, serial, lpn_id, status)
);
CREATE INDEX inventory_balance_item ON wms.inventory_balance (item_id, warehouse_id) WHERE qty > 0;
CREATE INDEX inventory_balance_location ON wms.inventory_balance (location_id) WHERE qty > 0;

-- Libro de movimientos: inmutable. Todo saldo se explica por estas filas.
CREATE TABLE wms.inventory_movement (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id           uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id     uuid NOT NULL REFERENCES wms.warehouse(id),
  movement_type    text NOT NULL CHECK (movement_type IN
                   ('receive','putaway','move','pick','ship','adjust','correct','count','status','import','return','replenish','void')),
  -- categoría para reportes: distingue faltantes reales de errores de captura
  category         text NOT NULL DEFAULT 'operational' CHECK (category IN
                   ('operational','shrinkage','damage','found','human_error','count_variance','import')),
  item_id          uuid NOT NULL REFERENCES wms.item(id),
  owner_id         uuid NOT NULL REFERENCES wms.owner(id),
  lot_id           uuid REFERENCES wms.lot(id),
  serial           text,
  from_location_id uuid REFERENCES wms.location(id),
  from_lpn_id      uuid REFERENCES wms.lpn(id),
  from_status      text,
  to_location_id   uuid REFERENCES wms.location(id),
  to_lpn_id        uuid REFERENCES wms.lpn(id),
  to_status        text,
  qty              numeric NOT NULL CHECK (qty > 0),
  reason_code      text,
  note             text,
  corrects_movement_id bigint REFERENCES wms.inventory_movement(id),
  reference_kind   text,   -- p.ej. 'receipt', 'order', 'count'
  reference_id     uuid,
  command_log_id   uuid,
  import_batch_id  uuid,
  source_message_id uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid,
  CHECK (from_location_id IS NOT NULL OR to_location_id IS NOT NULL)
);
CREATE INDEX inventory_movement_item ON wms.inventory_movement (item_id, created_at);
CREATE INDEX inventory_movement_ref ON wms.inventory_movement (reference_kind, reference_id);
CREATE INDEX inventory_movement_corrects ON wms.inventory_movement (corrects_movement_id) WHERE corrects_movement_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- Tareas de piso (una sola cola para putaway, picking, conteo, reabasto)
-- ---------------------------------------------------------------------

CREATE TABLE wms.task (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  kind          text NOT NULL CHECK (kind IN ('putaway','pick','count','replenish','move')),
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','assigned','in_progress','done','cancelled')),
  priority      integer NOT NULL DEFAULT 50,
  assigned_to   uuid,
  group_id      uuid,          -- ola, lote de surtido o plan de conteo
  reference_kind text,
  reference_id  uuid,
  item_id       uuid REFERENCES wms.item(id),
  owner_id      uuid REFERENCES wms.owner(id),
  lot_id        uuid REFERENCES wms.lot(id),
  from_location_id uuid REFERENCES wms.location(id),
  to_location_id   uuid REFERENCES wms.location(id),
  qty           numeric,
  done_qty      numeric NOT NULL DEFAULT 0,
  payload       jsonb NOT NULL DEFAULT '{}',
  sequence      integer NOT NULL DEFAULT 0,
  started_at    timestamptz,
  finished_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  row_version   integer NOT NULL DEFAULT 1
);
CREATE INDEX task_open ON wms.task (warehouse_id, kind, status, priority) WHERE status IN ('open','assigned','in_progress');

-- ---------------------------------------------------------------------
-- Seguridad
-- ---------------------------------------------------------------------

CREATE TABLE wms.app_user (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  username        text NOT NULL UNIQUE,
  display_name    text NOT NULL,
  password_hash   text NOT NULL,
  mfa_secret      text,            -- TOTP; null = sin MFA
  mfa_enabled     boolean NOT NULL DEFAULT false,
  locale          text NOT NULL DEFAULT 'es',
  failed_logins   integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  -- congelado por anomalía: no puede ejecutar comandos hasta que un admin lo libere
  frozen_at       timestamptz,
  frozen_reason   text,
  must_change_password boolean NOT NULL DEFAULT false,
  archived_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  updated_by      uuid,
  row_version     integer NOT NULL DEFAULT 1
);

CREATE TABLE wms.role (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  code        text NOT NULL,
  name        text NOT NULL,
  -- permisos por nombre de comando o consulta; admite comodines: 'inventory.*', '*'
  permissions text[] NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code)
);

CREATE TABLE wms.user_role (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  user_id     uuid NOT NULL REFERENCES wms.app_user(id),
  role_id     uuid NOT NULL REFERENCES wms.role(id),
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid
);
CREATE UNIQUE INDEX user_role_active ON wms.user_role (user_id, role_id) WHERE revoked_at IS NULL;

-- Alcance: a qué almacenes y dueños puede tocar un usuario.
-- warehouse_id null = todos los almacenes; owner_id null = todos los dueños.
CREATE TABLE wms.user_scope (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  user_id      uuid NOT NULL REFERENCES wms.app_user(id),
  warehouse_id uuid REFERENCES wms.warehouse(id),
  owner_id     uuid REFERENCES wms.owner(id),
  revoked_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid
);

-- Sesiones: guardamos solo el hash del token, nunca el token.
CREATE TABLE wms.session (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  user_id      uuid NOT NULL REFERENCES wms.app_user(id),
  token_hash   text NOT NULL UNIQUE,
  mfa_verified boolean NOT NULL DEFAULT false,
  user_agent   text,
  ip           text,
  expires_at   timestamptz NOT NULL,
  revoked_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

-- Llaves de API para integraciones; también solo hash.
CREATE TABLE wms.api_key (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  name         text NOT NULL,
  prefix       text NOT NULL,          -- primeros caracteres visibles para identificarla
  key_hash     text NOT NULL UNIQUE,
  permissions  text[] NOT NULL DEFAULT '{}',
  warehouse_id uuid REFERENCES wms.warehouse(id),
  expires_at   timestamptz,
  revoked_at   timestamptz,
  last_used_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid
);

-- Aprobaciones de dos personas para acciones destructivas o de alto impacto.
CREATE TABLE wms.approval_request (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id   uuid REFERENCES wms.warehouse(id),
  command_name   text NOT NULL,
  payload        jsonb NOT NULL,
  reason         text NOT NULL,          -- por qué necesita aprobación
  impact         jsonb NOT NULL DEFAULT '{}',
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','executed','failed','expired')),
  requested_by   uuid NOT NULL,
  requested_at   timestamptz NOT NULL DEFAULT now(),
  decided_by     uuid,
  decided_at     timestamptz,
  decision_note  text,
  result         jsonb,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1,
  -- regla de cuatro ojos: nadie aprueba su propia solicitud
  CHECK (decided_by IS NULL OR decided_by <> requested_by)
);

CREATE TABLE wms.security_alert (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  kind        text NOT NULL,
  user_id     uuid,
  detail      jsonb NOT NULL DEFAULT '{}',
  resolved_at timestamptz,
  resolved_by uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1
);

-- ---------------------------------------------------------------------
-- Bitácora de comandos, auditoría, outbox y cola de trabajos
-- ---------------------------------------------------------------------

-- Cada comando ejecutado con éxito deja una fila. La llave de idempotencia
-- hace que repetir un comando devuelva el resultado original.
CREATE TABLE wms.command_log (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES wms.organization(id),
  command_name     text NOT NULL,
  layer            text NOT NULL,
  idempotency_key  text NOT NULL,
  actor_kind       text NOT NULL CHECK (actor_kind IN ('user','api_key','system','ai')),
  actor_id         uuid,
  proposed_by_ai   boolean NOT NULL DEFAULT false,
  approval_id      uuid REFERENCES wms.approval_request(id),
  source_message_id uuid,
  import_batch_id  uuid,
  payload          jsonb NOT NULL,
  status           text NOT NULL DEFAULT 'running' CHECK (status IN ('running','done')),
  result           jsonb,
  started_at       timestamptz NOT NULL DEFAULT now(),
  finished_at      timestamptz,
  UNIQUE (org_id, idempotency_key)
);

-- Una fila 'running' solo puede pasar a 'done'; después ya no cambia.
CREATE OR REPLACE FUNCTION wms.command_log_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'running' OR NEW.status <> 'done'
     OR NEW.payload IS DISTINCT FROM OLD.payload
     OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
     OR NEW.command_name IS DISTINCT FROM OLD.command_name
     OR NEW.actor_id IS DISTINCT FROM OLD.actor_id THEN
    RAISE EXCEPTION 'command_log solo admite cerrar un comando en curso'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;

-- Comandos que fallaron: se guardan aparte para no bloquear reintentos.
CREATE TABLE wms.command_failure (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid REFERENCES wms.organization(id),
  command_name     text NOT NULL,
  idempotency_key  text,
  actor_kind       text,
  actor_id         uuid,
  payload          jsonb,
  error_code       text NOT NULL,
  error_message    text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- Auditoría: cada fila se sella después en cadena (hash del anterior).
-- El sellado lo hace el worker (src/core/audit.ts) para no serializar
-- todos los comandos en un mismo candado.
CREATE TABLE wms.audit_log (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  occurred_at    timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_kind     text NOT NULL,
  actor_id       uuid,
  command_log_id uuid,
  action         text NOT NULL,
  entity         text,
  entity_id      text,
  before         jsonb,
  after          jsonb,
  seal_seq       bigint UNIQUE,
  prev_hash      text,
  hash           text
);

-- Solo se permite llenar los campos de sello una vez; nada más cambia.
CREATE OR REPLACE FUNCTION wms.audit_log_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.hash IS NOT NULL
     OR NEW.org_id IS DISTINCT FROM OLD.org_id
     OR NEW.occurred_at IS DISTINCT FROM OLD.occurred_at
     OR NEW.actor_kind IS DISTINCT FROM OLD.actor_kind
     OR NEW.actor_id IS DISTINCT FROM OLD.actor_id
     OR NEW.command_log_id IS DISTINCT FROM OLD.command_log_id
     OR NEW.action IS DISTINCT FROM OLD.action
     OR NEW.entity IS DISTINCT FROM OLD.entity
     OR NEW.entity_id IS DISTINCT FROM OLD.entity_id
     OR NEW.before IS DISTINCT FROM OLD.before
     OR NEW.after IS DISTINCT FROM OLD.after THEN
    RAISE EXCEPTION 'audit_log es inmutable' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;

CREATE TABLE wms.audit_chain_head (
  id         integer PRIMARY KEY CHECK (id = 1),
  last_seq   bigint NOT NULL DEFAULT 0,
  last_hash  text NOT NULL DEFAULT ''
);
INSERT INTO wms.audit_chain_head (id) VALUES (1);

-- Outbox: eventos escritos en la misma transacción que el cambio de negocio.
CREATE TABLE wms.outbox_event (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  event_type    text NOT NULL,
  payload       jsonb NOT NULL,
  command_log_id uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  published_at  timestamptz
);
CREATE INDEX outbox_pending ON wms.outbox_event (id) WHERE published_at IS NULL;

-- Cola de trabajos en segundo plano dentro de Postgres (FOR UPDATE SKIP LOCKED).
CREATE TABLE wms.job (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id       uuid REFERENCES wms.organization(id),
  kind         text NOT NULL,
  payload      jsonb NOT NULL DEFAULT '{}',
  status       text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
  run_at       timestamptz NOT NULL DEFAULT now(),
  attempts     integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  locked_at    timestamptz,
  last_error   text,
  result       jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz
);
CREATE INDEX job_ready ON wms.job (run_at) WHERE status = 'queued';

-- ---------------------------------------------------------------------
-- Triggers de protección y versionado
-- ---------------------------------------------------------------------

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'organization','warehouse','zone','location_type','location','owner','partner','item_class','item',
    'item_uom','item_barcode','setting','lot','lpn','inventory_balance','inventory_movement','task',
    'app_user','role','user_role','user_scope','session','api_key','approval_request','security_alert',
    'command_log','command_failure','audit_log','audit_chain_head','outbox_event','job']
  LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
  END LOOP;

  FOREACH t IN ARRAY ARRAY[
    'organization','warehouse','zone','location_type','location','owner','partner','item_class','item',
    'setting','lot','task','app_user','role','approval_request','security_alert']
  LOOP
    PERFORM wms.track_versions(('wms.' || t)::regclass);
  END LOOP;
END $$;

CREATE TRIGGER immutable BEFORE UPDATE ON wms.inventory_movement FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
CREATE TRIGGER immutable BEFORE UPDATE ON wms.command_failure FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
CREATE TRIGGER guard BEFORE UPDATE ON wms.command_log FOR EACH ROW EXECUTE FUNCTION wms.command_log_guard();
CREATE TRIGGER guard BEFORE UPDATE ON wms.audit_log FOR EACH ROW EXECUTE FUNCTION wms.audit_log_guard();
