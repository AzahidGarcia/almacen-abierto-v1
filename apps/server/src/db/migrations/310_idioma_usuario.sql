-- =====================================================================
-- 310_idioma_usuario.sql: el idioma de cada persona se guarda en su cuenta.
--
-- Antes el idioma vivía solo en una cookie del navegador: no seguía a la
-- persona a otro equipo y en una pistola compartida el siguiente heredaba el
-- del anterior. Ahora se guarda aquí y se aplica al entrar en cualquier
-- equipo (web y terminal). El orden completo, de más a menos específico:
--
--   idioma de la persona (esta columna) → idioma por defecto de la
--   plataforma (ajuste ui.language) → idioma de la instalación
--   (VITE_IDIOMA / TERMINAL_IDIOMA / IDIOMA_POR_DEFECTO) → español de México
--
-- La columna locale ya existía desde 001_core.sql con 'es' por defecto, pero
-- nada la usaba. Ahora NULL quiere decir "sigue el de la plataforma", así
-- que el 'es' que nadie eligió pasa a NULL. Los códigos válidos (es-MX, en,
-- pt-BR…) los revisa el servidor (src/idiomas/nucleo.ts); no se ponen en un
-- CHECK para poder agregar idiomas sin migración.
--
-- locale_locked: administración fijó el idioma de esta persona y ella no lo
-- puede cambiar (comando user.set_language con bloquear = true).
-- =====================================================================

ALTER TABLE wms.app_user ALTER COLUMN locale DROP NOT NULL;
ALTER TABLE wms.app_user ALTER COLUMN locale DROP DEFAULT;
UPDATE wms.app_user SET locale = NULL WHERE locale = 'es';

ALTER TABLE wms.app_user ADD COLUMN locale_locked boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN wms.app_user.locale IS 'Idioma que eligió la persona (o que le fijó administración): es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT o de. NULL = sigue el idioma por defecto de la plataforma.';
COMMENT ON COLUMN wms.app_user.locale_locked IS 'true = administración fijó el idioma de esta persona y ella no lo puede cambiar.';
