-- Última ventana de 30 s en la que se usó un código de segundo factor:
-- un código no se acepta dos veces.
ALTER TABLE wms.app_user ADD COLUMN mfa_last_step bigint;
