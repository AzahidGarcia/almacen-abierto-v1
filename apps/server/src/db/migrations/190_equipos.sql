-- =====================================================================
-- 190_equipos.sql: equipos externos (ola 5).
--
-- Un "equipo" es lo que habla con el WMS desde fuera de la app: escáneres
-- fijos o de anillo, impresoras, básculas, lectores RFID, bandas y sorters,
-- voz, módulos de luces y flotas de robots. El contrato (eventos y órdenes)
-- vive en apps/device-contract.
--
-- Tablas:
--   device            registro de cada equipo: tipo, protocolo, configuración
--                     SIN secretos y el HASH de su token (el token se muestra
--                     una sola vez al registrarlo o rotarlo).
--   device_presence   última señal de vida y último peso (cambia muy seguido,
--                     por eso va aparte y sin historial de versiones).
--   device_command    órdenes del WMS al equipo y su estado (en cola,
--                     enviada, confirmada, fallida, vencida).
--   device_journal    bitácora de SOLO AGREGAR: cada evento recibido y cada
--                     cambio de una orden (quién, qué, cuándo, resultado).
--   device_input      cola por operador: lo que un escáner de anillo, una
--                     báscula o un lector RFID le manda a la pistola de esa
--                     persona. También es de solo agregar; la web lee con un
--                     cursor (el último id que ya vio).
--   device_exception  excepciones para que alguien las atienda: desvío que
--                     falló en el sorter, orden sin confirmar, robot con error.
--
-- Nada se borra: un equipo se archiva (archived_at).
-- =====================================================================

-- Quien ejecuta un comando puede ser un equipo (su "usuario técnico").
ALTER TABLE wms.command_log DROP CONSTRAINT IF EXISTS command_log_actor_kind_check;
ALTER TABLE wms.command_log ADD CONSTRAINT command_log_actor_kind_check
  CHECK (actor_kind IN ('user','api_key','system','ai','device'));

CREATE TABLE wms.device (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id   uuid NOT NULL REFERENCES wms.warehouse(id),
  code           text NOT NULL CHECK (code ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$'),
  name           text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  kind           text NOT NULL CHECK (kind IN ('scanner','printer','scale','rfid_reader','conveyor','sorter',
                                               'voice','light_module','robot_fleet','other')),
  protocol       text NOT NULL CHECK (protocol IN ('keyboard_wedge','webhid','webserial','web_bluetooth','serial','tcp',
                                                   'mqtt','opcua','modbus_tcp','http','vda5050')),
  -- Configuración del equipo (modo, IP, puerto, carriles…). Nunca secretos:
  -- el comando device.register rechaza llaves con nombre de contraseña o token.
  config         jsonb NOT NULL DEFAULT '{}',
  -- sha256 del token. El token mismo no se guarda en ningún lado.
  token_hash     text NOT NULL UNIQUE,
  -- Al rotar se puede dejar vivo el token anterior unos minutos (gracia).
  prev_token_hash text,
  prev_token_valid_until timestamptz,
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  -- Operador al que se le manda lo que lee (escáner de anillo, báscula de su mesa).
  assigned_user_id uuid REFERENCES wms.app_user(id),
  -- Estación (ubicación) donde está el equipo, por ejemplo la mesa de empaque.
  station_location_id uuid REFERENCES wms.location(id),
  -- Equipo que lo conecta (un gateway con un solo token puede hablar por varios).
  gateway_id     uuid REFERENCES wms.device(id),
  archived_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     uuid,
  row_version    integer NOT NULL DEFAULT 1
);
-- Un código por organización entre los equipos vigentes.
CREATE UNIQUE INDEX device_code ON wms.device (org_id, code) WHERE archived_at IS NULL;
CREATE INDEX device_prev_token ON wms.device (prev_token_hash) WHERE prev_token_hash IS NOT NULL;
CREATE INDEX device_kind ON wms.device (org_id, kind) WHERE archived_at IS NULL;

CREATE TABLE wms.device_presence (
  device_id      uuid PRIMARY KEY REFERENCES wms.device(id),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  last_seen_at   timestamptz NOT NULL DEFAULT now(),
  last_ip        text,
  info           jsonb NOT NULL DEFAULT '{}',
  weight_grams   numeric,
  weight_stable  boolean,
  weight_at      timestamptz
);

CREATE TABLE wms.device_command (
  -- El mismo id viaja en la orden (contrato) y en su confirmación (ack).
  id             uuid PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  device_id      uuid NOT NULL REFERENCES wms.device(id),
  type           text NOT NULL CHECK (type IN ('print','tare','divert','light_on','light_off','speak','robot_order','test')),
  -- La orden completa tal como la recibe el equipo (validada con el contrato).
  body           jsonb NOT NULL,
  status         text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','acked','failed','expired','cancelled')),
  attempts       integer NOT NULL DEFAULT 0,
  -- A qué se refiere en el WMS (tarea, caja…) y qué comando correr cuando el
  -- equipo confirme el trabajo (por ejemplo pick.confirm al apagar una luz).
  reference      jsonb NOT NULL DEFAULT '{}',
  command_log_id uuid,
  expires_at     timestamptz NOT NULL,
  sent_at        timestamptz,
  done_at        timestamptz,
  result_ok      boolean,
  result_reason  text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1
);
CREATE INDEX device_command_pending ON wms.device_command (device_id, created_at) WHERE status IN ('queued','sent');
CREATE INDEX device_command_expiring ON wms.device_command (expires_at) WHERE status IN ('queued','sent');
CREATE INDEX device_command_recent ON wms.device_command (org_id, created_at);

CREATE TABLE wms.device_journal (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  device_id      uuid REFERENCES wms.device(id),
  -- in = del equipo al WMS (evento, ack); out = del WMS al equipo (orden).
  direction      text NOT NULL CHECK (direction IN ('in','out')),
  -- tipo de evento (scan, weight…), de orden (print, divert…) o de paso (ack, expired…)
  kind           text NOT NULL CHECK (length(kind) BETWEEN 1 AND 40),
  message_id     uuid,
  status         text NOT NULL CHECK (status IN ('ok','error','duplicate','rejected','queued','sent','acked','failed','expired','cancelled')),
  detail         jsonb NOT NULL DEFAULT '{}',
  command_log_id uuid,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX device_journal_device ON wms.device_journal (device_id, id DESC);
CREATE INDEX device_journal_org ON wms.device_journal (org_id, id DESC);
CREATE INDEX device_journal_message ON wms.device_journal (message_id) WHERE message_id IS NOT NULL;

CREATE TABLE wms.device_input (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  user_id        uuid NOT NULL REFERENCES wms.app_user(id),
  device_id      uuid NOT NULL REFERENCES wms.device(id),
  kind           text NOT NULL CHECK (kind IN ('scan','weight','rfid')),
  data           jsonb NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX device_input_user ON wms.device_input (user_id, id);

CREATE TABLE wms.device_exception (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id   uuid NOT NULL REFERENCES wms.warehouse(id),
  device_id      uuid REFERENCES wms.device(id),
  kind           text NOT NULL CHECK (kind IN ('divert_failed','command_expired','command_failed','robot_error','event_failed')),
  message        text NOT NULL,
  detail         jsonb NOT NULL DEFAULT '{}',
  status         text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolution     text,
  resolved_at    timestamptz,
  resolved_by    uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1
);
CREATE INDEX device_exception_open ON wms.device_exception (org_id, warehouse_id, created_at) WHERE status = 'open';

-- Sorter: carril en el que quedó cada caja de salida.
ALTER TABLE wms.container ADD COLUMN sorter_lane text;
ALTER TABLE wms.container ADD COLUMN sorted_at timestamptz;

-- RFID: EPC (código electrónico de producto) del LPN, para leer tarimas y
-- cajas completas sin abrirlas. Los artículos se reconocen por su GTIN
-- dentro del EPC (SGTIN-96), que ya está en item_barcode.
ALTER TABLE wms.lpn ADD COLUMN epc text CHECK (epc IS NULL OR epc ~ '^[0-9A-F]{8,64}$');
CREATE UNIQUE INDEX lpn_epc ON wms.lpn (org_id, epc) WHERE epc IS NOT NULL;

-- Nada se borra; las bitácoras ni siquiera se cambian.
SELECT wms.protect_table('wms.device'::regclass);
SELECT wms.protect_table('wms.device_presence'::regclass);
SELECT wms.protect_table('wms.device_command'::regclass);
SELECT wms.protect_table('wms.device_journal'::regclass);
SELECT wms.protect_table('wms.device_input'::regclass);
SELECT wms.protect_table('wms.device_exception'::regclass);
SELECT wms.track_versions('wms.device'::regclass);
SELECT wms.track_versions('wms.device_command'::regclass);
SELECT wms.track_versions('wms.device_exception'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.device_journal FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
CREATE TRIGGER immutable BEFORE UPDATE ON wms.device_input FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();

-- Aislamiento por organización, igual que el resto (007_rls.sql).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['device','device_presence','device_command','device_journal','device_input','device_exception'] LOOP
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
END $$;
