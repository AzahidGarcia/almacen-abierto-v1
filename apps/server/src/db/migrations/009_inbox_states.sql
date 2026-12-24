-- Estados de la bandeja de entrada como los define el plan:
--   received      llegó y se guardó tal cual
--   validated     el mapeo produjo una entrada válida para su comando
--   executed      el comando se ejecutó (antes 'processed')
--   rejected      el comando lo rechazó por una regla de negocio (por ejemplo, sin saldo)
--   needs_review  no hay mapeo, el mapeo es ambiguo o su resultado no cumple el
--                 esquema del comando: una persona corrige el mapeo y reprocesa
--   pending_approval  el comando espera la aprobación de otra persona
-- Además se guarda cuándo ocurrió en el sistema de origen (occurred_at),
-- distinto de cuándo llegó (received_at).
ALTER TABLE wms.inbox_message DROP CONSTRAINT IF EXISTS inbox_message_status_check;
UPDATE wms.inbox_message SET status = 'executed' WHERE status = 'processed';
UPDATE wms.inbox_message SET status = CASE WHEN mapped_input IS NULL THEN 'needs_review' ELSE 'rejected' END WHERE status = 'failed';
ALTER TABLE wms.inbox_message ADD CONSTRAINT inbox_message_status_check
  CHECK (status IN ('received','validated','executed','rejected','needs_review','pending_approval'));
ALTER TABLE wms.inbox_message ADD COLUMN IF NOT EXISTS occurred_at timestamptz;
ALTER TABLE wms.inbox_message ADD COLUMN IF NOT EXISTS source_system text;
