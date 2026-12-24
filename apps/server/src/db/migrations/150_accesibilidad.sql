-- =====================================================================
-- 150_accesibilidad.sql: preferencias de accesibilidad por persona.
--
-- Cada persona guarda sus ayudas (alto contraste, tamaño de letra, sonido,
-- vibración, voz, aviso antes de que expire la sesión). Se guardan en el
-- servidor para que la siguen a cualquier pistola o computadora con la que
-- entre. Solo es una columna de preferencias: no cambia ninguna regla del
-- almacén ni ningún comando de inventario.
--
-- Se escribe únicamente con el comando me.set_accessibility (modules/accessibility.ts),
-- que valida cada llave con zod y deja auditoría.
-- =====================================================================
ALTER TABLE wms.app_user ADD COLUMN IF NOT EXISTS a11y_prefs jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN wms.app_user.a11y_prefs IS
  'Preferencias de accesibilidad de la persona (contraste, letra, sonido, vibración, voz, aviso de sesión). Ver docs/manuales/accesibilidad.md.';
