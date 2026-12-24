-- =====================================================================
-- 300_chatbot_bloqueos.sql: la bitácora del asistente registra BLOQUEOS.
--
-- Un bloqueo es algo que el servidor frenó: el modelo propuso o quiso leer
-- algo fuera de la lista permitida (modules/ai-seguridad.ts) o del rol de la
-- persona, una confirmación con token alterado, de otra persona u otra
-- organización, vencida o ya usada, un mensaje gigante, una ráfaga que pasó
-- la cuota o un intento de correr escenarios en producción.
--
-- Cada bloqueo es una fila más (kind = 'bloqueo', status = 'bloqueada') con
-- el motivo y el detalle en "result". Nunca guarda secretos (el servidor los
-- quita antes con sinSecretos). Como el resto de la bitácora, solo se agrega.
--
-- Índice nuevo: el tope por minuto cuenta turnos y bloqueos de cada persona.
-- =====================================================================

ALTER TABLE wms.ai_chat_log DROP CONSTRAINT ai_chat_log_kind_check;
ALTER TABLE wms.ai_chat_log ADD CONSTRAINT ai_chat_log_kind_check
  CHECK (kind IN ('turno','propuesta','confirmacion','plan_escenarios','corrida_escenarios','bloqueo'));

CREATE INDEX ai_chat_log_actor_kind ON wms.ai_chat_log (org_id, actor_id, kind, created_at DESC);

COMMENT ON TABLE wms.ai_chat_log IS 'Bitácora del asistente (chatbot): preguntas, herramientas usadas, propuestas, confirmaciones, resultados, bloqueos y traceId. Solo se agrega.';
