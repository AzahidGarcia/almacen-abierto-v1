-- =====================================================================
-- 270_disenador_procesos.sql: procesos del sistema en el diseñador.
--
-- El diseñador ya guardaba flujos de la pistola, macros y textos de
-- comandos en wms.design_version (migración 260). Ahora también guarda
-- los procesos del sistema completos (recepción, acomodo, conteo cíclico,
-- surtido y embarque, reabasto, devoluciones, traspasos e integraciones):
-- qué etapas usan, en qué orden, cuáles opcionales están activas, quién las
-- hace, condiciones, disparadores automáticos y eventos.
--
-- Mismas reglas que lo demás de esa tabla: cada guardado es una versión
-- nueva e inmutable, a lo más una publicada por proceso y nivel (organización
-- o almacén), y nada se borra. La lógica vive en modules/processes.ts y
-- modules/process-design.ts; el efecto real en modules/process-gates.ts.
-- =====================================================================

ALTER TABLE wms.design_version DROP CONSTRAINT design_version_kind_check;
ALTER TABLE wms.design_version ADD CONSTRAINT design_version_kind_check
  CHECK (kind IN ('flow', 'macro', 'command_text', 'process'));

COMMENT ON TABLE wms.design_version IS 'Versiones de lo que se diseña desde pantalla: flujos de la pistola, comandos compuestos (macros), textos de comandos y procesos del sistema. Cada guardado es una versión nueva; solo cambia su estado (borrador, publicada, retirada).';
COMMENT ON COLUMN wms.design_version.kind IS 'flow, macro, command_text o process.';
COMMENT ON COLUMN wms.design_version.key IS 'Id del flujo, código de la macro, nombre del comando o id del proceso (recepcion, acomodo, conteo_ciclico, surtido_embarque, reabasto, devoluciones, traspasos, integraciones).';
