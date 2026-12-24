-- =====================================================================
-- 170_seguridad_ataques.sql: defensa contra ataques (ola 4).
--
-- 1. security_event: registro de solo-agregar de lo que no pasa por el bus
--    de comandos y sirve para detectar ataques: inicios de sesión fallidos y
--    exportaciones de reportes. Lo lee el detector de actividad anormal
--    (core/anomalias.ts). Nadie lo borra ni lo modifica.
-- 2. inbox_message.signature_sha256: huella de la firma HMAC de cada mensaje
--    recibido. Una misma firma no se acepta con otro identificador de
--    mensaje: así quien capture un mensaje firmado no lo puede repetir
--    dentro de la ventana de 5 minutos cambiando el X-Almacen-Message-Id.
-- =====================================================================

CREATE TABLE wms.security_event (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- NULL cuando no se sabe de qué organización es (usuario inexistente).
  org_id      uuid REFERENCES wms.organization(id),
  kind        text NOT NULL CHECK (kind IN ('login_failed', 'report_export')),
  user_id     uuid,
  username    text,
  ip          text,
  detail      jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX security_event_recent ON wms.security_event (kind, created_at);

-- Sin borrado ni cambios: es evidencia.
SELECT wms.protect_table('wms.security_event'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.security_event FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();

-- Aislamiento por organización, igual que el resto (007_rls.sql).
ALTER TABLE wms.security_event ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.security_event
  USING (wms.current_org() IS NULL OR org_id IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id IS NULL OR org_id = wms.current_org());

-- Índice para el detector: actividad reciente por organización en la bitácora de comandos.
CREATE INDEX IF NOT EXISTS command_log_org_started ON wms.command_log (org_id, started_at);

ALTER TABLE wms.inbox_message ADD COLUMN signature_sha256 text;
CREATE UNIQUE INDEX inbox_message_signature_once
  ON wms.inbox_message (endpoint_id, signature_sha256) WHERE signature_sha256 IS NOT NULL;
