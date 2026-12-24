-- =====================================================================
-- 250_chatbot.sql: asistente conversacional (chatbot) opcional.
--
-- Tablas:
--   ai_chat_log     bitácora de SOLO AGREGAR de todo lo que pasa en el chat:
--                   cada pregunta (turno), cada propuesta de comando, cada
--                   confirmación y su resultado, los planes de pruebas de
--                   escenarios y sus corridas. Guarda qué herramientas usó el
--                   asistente (consultas, manuales, ensayos), con qué
--                   proveedor y el traceId para cruzarlo con los registros.
--                   Nunca guarda llaves: las llaves viven en variables de
--                   entorno del servidor.
--   ai_user_choice  proveedor y modelo que eligió una persona, solo si su
--                   organización lo permite (ajuste ai.allow_user_choice).
--
-- Nada se borra. Una fila de la bitácora no se cambia nunca: una
-- confirmación es otra fila que apunta a su propuesta (parent_id).
-- =====================================================================

CREATE TABLE wms.ai_chat_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  -- conversación a la que pertenece (la genera el servidor en el primer mensaje)
  session_id    uuid NOT NULL,
  -- propuesta o plan → el turno que la creó; confirmación o corrida → la
  -- propuesta o el plan que confirma. Sin llave foránea a propósito: el turno
  -- se registra al terminar, después de sus propuestas.
  parent_id     uuid,
  actor_kind    text NOT NULL,
  actor_id      uuid,
  kind          text NOT NULL CHECK (kind IN ('turno','propuesta','confirmacion','plan_escenarios','corrida_escenarios')),
  -- consulta | accion | guia | error | flujo | escenarios
  intent        text,
  -- lo que escribió la persona (recortado)
  message       text,
  -- herramientas que usó el asistente: [{ herramienta, nombre, ok, detalle }]
  tools         jsonb NOT NULL DEFAULT '[]',
  -- { command, input, resumen, ensayo } o el plan de escenarios
  proposal      jsonb,
  -- { como: 'boton' | 'CONFIRMAR' | 'aprobacion', ambiente }
  confirmation  jsonb,
  result        jsonb,
  status        text NOT NULL,
  provider      text,
  model         text,
  -- true si los datos salieron del servidor hacia un proveedor externo
  sent_external boolean NOT NULL DEFAULT false,
  trace_id      text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_chat_log_actor ON wms.ai_chat_log (org_id, actor_id, created_at DESC);
CREATE INDEX ai_chat_log_session ON wms.ai_chat_log (org_id, session_id, created_at);
CREATE INDEX ai_chat_log_parent ON wms.ai_chat_log (parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX ai_chat_log_org_day ON wms.ai_chat_log (org_id, created_at DESC) WHERE kind = 'turno';
SELECT wms.protect_table('wms.ai_chat_log'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.ai_chat_log FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();

CREATE TABLE wms.ai_user_choice (
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  user_id     uuid NOT NULL REFERENCES wms.app_user(id),
  -- null = usar el de la organización
  provider    text CHECK (provider IN ('anthropic','openai-compatible','simulado')),
  model       text CHECK (model IS NULL OR length(model) BETWEEN 1 AND 120),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1,
  PRIMARY KEY (org_id, user_id)
);
SELECT wms.protect_table('wms.ai_user_choice'::regclass);
SELECT wms.track_versions('wms.ai_user_choice'::regclass);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['ai_chat_log','ai_user_choice'] LOOP
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
END $$;

COMMENT ON TABLE wms.ai_chat_log IS 'Bitácora del asistente (chatbot): preguntas, herramientas usadas, propuestas, confirmaciones, resultados y traceId. Solo se agrega.';
COMMENT ON TABLE wms.ai_user_choice IS 'Proveedor y modelo de IA que eligió una persona, si su organización lo permite.';
