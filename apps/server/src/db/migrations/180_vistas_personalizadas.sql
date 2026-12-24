-- =====================================================================
-- 180_vistas_personalizadas.sql: vistas guardadas de las tablas de la app web.
--
-- Cada tabla de la app (inventario, tareas, pedidos…) tiene una llave
-- (view_key). Una vista guarda qué columnas se ven y en qué orden, los
-- filtros, la búsqueda y el orden, con un nombre ("Mis pendientes de hoy").
--
--   - Vista personal: user_id lleno. Solo la ve y cambia esa persona.
--   - Vista de rol:  role_id lleno. La fija administración; la ven todas las
--     personas con ese rol. Si es la predeterminada del rol, es la que se
--     abre al entrar, salvo que la persona tenga su propia predeterminada.
--
-- Nada se borra: una vista que ya no se usa se archiva (archived_at).
-- =====================================================================

CREATE TABLE wms.view_pref (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  -- llave de la tabla en la app web, por ejemplo "inventario" o "tareas"
  view_key    text NOT NULL CHECK (view_key ~ '^[a-z0-9][a-z0-9_.:-]{0,79}$'),
  user_id     uuid REFERENCES wms.app_user(id),
  role_id     uuid REFERENCES wms.role(id),
  name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  is_default  boolean NOT NULL DEFAULT false,
  -- { order, hidden, filters, search, sort }: validado por el comando view_pref.save
  config      jsonb NOT NULL,
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  -- o es de una persona o es de un rol, nunca de los dos ni de nadie
  CHECK ((user_id IS NULL) <> (role_id IS NULL))
);
-- Un nombre por dueño y tabla; una sola predeterminada por dueño y tabla.
CREATE UNIQUE INDEX view_pref_name ON wms.view_pref (org_id, view_key, coalesce(user_id, role_id), lower(name)) WHERE archived_at IS NULL;
CREATE UNIQUE INDEX view_pref_default ON wms.view_pref (org_id, view_key, coalesce(user_id, role_id)) WHERE is_default AND archived_at IS NULL;
CREATE INDEX view_pref_user ON wms.view_pref (org_id, user_id) WHERE archived_at IS NULL;
CREATE INDEX view_pref_role ON wms.view_pref (org_id, role_id) WHERE archived_at IS NULL;
SELECT wms.protect_table('wms.view_pref'::regclass);
SELECT wms.track_versions('wms.view_pref'::regclass);
ALTER TABLE wms.view_pref ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.view_pref
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
