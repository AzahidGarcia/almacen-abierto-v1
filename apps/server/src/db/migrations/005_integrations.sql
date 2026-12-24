-- =====================================================================
-- 005_integrations.sql: integraciones (bandeja de entrada con sobre,
-- perfiles de mapeo versionados, webhooks firmados), EDI X12 y
-- migración masiva por lotes reversibles.
-- =====================================================================

-- Sistema externo que habla con el WMS (ERP, tienda en línea, socio EDI).
-- El secreto para firmar NUNCA se guarda aquí: solo el nombre de la
-- variable de entorno donde vive (secret_env).
CREATE TABLE wms.integration_endpoint (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  code              text NOT NULL,
  name              text NOT NULL,
  secret_env        text CHECK (secret_env ~ '^[A-Z][A-Z0-9_]{2,63}$'),
  require_signature boolean NOT NULL DEFAULT true,
  api_key_id        uuid REFERENCES wms.api_key(id),   -- la llave con la que debe llegar
  x12_sender_id     text CHECK (length(x12_sender_id) <= 15),    -- nuestro ID en el sobre ISA
  x12_receiver_id   text CHECK (length(x12_receiver_id) <= 15),  -- el ID del socio
  archived_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code)
);

-- Cómo se traduce un tipo de mensaje externo a un comando del WMS.
-- Cada cambio crea una versión nueva; las anteriores quedan para reprocesar.
CREATE TABLE wms.mapping_profile (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  endpoint_id    uuid NOT NULL REFERENCES wms.integration_endpoint(id),
  message_type   text NOT NULL CHECK (message_type ~ '^[a-z0-9_.-]+@[0-9]+$'),   -- ej. pedido@1
  version        integer NOT NULL,
  target_command text NOT NULL,
  mapping        jsonb NOT NULL,
  active         boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  UNIQUE (endpoint_id, message_type, version)
);

-- Todo lo que llega queda guardado tal cual, con su identificador único.
-- Un mismo message_id del mismo sistema solo se procesa una vez.
CREATE TABLE wms.inbox_message (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  endpoint_id     uuid NOT NULL REFERENCES wms.integration_endpoint(id),
  message_id      text NOT NULL CHECK (length(message_id) BETWEEN 1 AND 200),
  message_type    text NOT NULL,
  correlation_id  text,
  content_type    text NOT NULL DEFAULT 'application/json',
  body            text NOT NULL,
  body_sha256     text NOT NULL,
  signature_valid boolean,
  status          text NOT NULL DEFAULT 'received' CHECK (status IN ('received','processed','failed','pending_approval')),
  mapping_id      uuid REFERENCES wms.mapping_profile(id),
  target_command  text,
  mapped_input    jsonb,
  result          jsonb,
  error           text,
  attempts        integer NOT NULL DEFAULT 0,
  received_at     timestamptz NOT NULL DEFAULT now(),
  processed_at    timestamptz,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  row_version     integer NOT NULL DEFAULT 1,
  UNIQUE (endpoint_id, message_id)
);
CREATE INDEX inbox_status ON wms.inbox_message (org_id, status, received_at);

-- Avisos que el WMS manda a otros sistemas cuando pasa algo (embarque, recibo...).
CREATE TABLE wms.webhook_subscription (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  endpoint_id  uuid NOT NULL REFERENCES wms.integration_endpoint(id),
  event_types  text[] NOT NULL,
  url          text NOT NULL CHECK (url ~ '^https://'),
  format       text NOT NULL DEFAULT 'json' CHECK (format IN ('json','x12')),
  x12_set      text CHECK (x12_set IN ('944','945','856','846')),
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1,
  CHECK (format = 'json' OR x12_set IS NOT NULL)
);

CREATE TABLE wms.webhook_delivery (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  subscription_id uuid NOT NULL REFERENCES wms.webhook_subscription(id),
  event_id        bigint NOT NULL,
  event_type      text NOT NULL,
  attempt         integer NOT NULL,
  status_code     integer,
  ok              boolean NOT NULL,
  error           text,
  delivered_at    timestamptz NOT NULL DEFAULT now()
);

-- Migración masiva: un lote por archivo; cada fila con su resultado.
CREATE TABLE wms.import_batch (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  command_name text NOT NULL,
  file_name    text,
  status       text NOT NULL DEFAULT 'validating' CHECK (status IN
               ('validating','validated','applying','applied','partially_applied','reverted','failed')),
  total_rows   integer NOT NULL DEFAULT 0,
  valid_rows   integer NOT NULL DEFAULT 0,
  invalid_rows integer NOT NULL DEFAULT 0,
  applied_rows integer NOT NULL DEFAULT 0,
  failed_rows  integer NOT NULL DEFAULT 0,
  actor_kind   text NOT NULL,
  actor_id     uuid,
  note         text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1
);

CREATE TABLE wms.import_row (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  batch_id       uuid NOT NULL REFERENCES wms.import_batch(id),
  row_no         integer NOT NULL,
  input          jsonb NOT NULL,
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','valid','invalid','applied','failed','reverted')),
  error          text,
  result         jsonb,
  command_log_id uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1,
  UNIQUE (batch_id, row_no)
);

-- Números de control EDI (ISA13 / GS06) por organización.
CREATE SEQUENCE wms.edi_control_seq;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['integration_endpoint','mapping_profile','inbox_message','webhook_subscription','webhook_delivery','import_batch','import_row'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['integration_endpoint','inbox_message','webhook_subscription','import_batch','import_row'] LOOP
    PERFORM wms.track_versions(('wms.' || t)::regclass);
  END LOOP;
END $$;

-- Las entregas de webhooks y los perfiles de mapeo no se modifican: son historia.
CREATE TRIGGER immutable BEFORE UPDATE ON wms.webhook_delivery FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
CREATE TRIGGER immutable_mapping BEFORE UPDATE OF mapping, target_command, message_type, version ON wms.mapping_profile
  FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
