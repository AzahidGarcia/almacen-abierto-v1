-- =====================================================================
-- 100_contenedores.sql
-- Contenedores anidados (LPN de tarima > sub-LPN de caja > detalle),
-- catálogo de tipos de contenedor con medidas reales, armado de tarimas,
-- reglas de empaque por artículo (TI×HI, estiba, orientación, frágil) y
-- etiquetas SSCC.
--
-- Decisiones:
-- * El "detalle del LPN" (qué trae cada LPN por artículo, lote, serie,
--   caducidad, dueño y cantidad) NO es una tabla aparte: son los saldos de
--   wms.inventory_balance con ese lpn_id. Así no hay dos libros que cuadrar;
--   el detalle siempre es lo que dicen los movimientos.
-- * wms.carton_type deja de ser solo "cajas de empaque": es el catálogo de
--   tipos de contenedor (caja, tote, jaula, tarima, contenedor) que usan
--   tanto los LPN de inventario como las cajas y tarimas de salida.
-- * Un LPN está en UNA sola ubicación. Lo cuida un disparador diferido sobre
--   los saldos (se revisa al terminar la transacción, cuando ya se movió
--   todo lo que traía) y, al momento, core/lpn.ts desde applyMovement.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Catálogo de tipos de contenedor
-- ---------------------------------------------------------------------
SELECT wms.extend_in_check('wms.carton_type'::regclass, 'kind', ARRAY['box','pallet','tote','cage','container']);
ALTER TABLE wms.carton_type
  -- Rango para anidar: un contenedor solo va dentro de otro de rango mayor
  -- (caja 1 dentro de jaula 2 dentro de tarima 3 dentro de contenedor 4).
  ADD COLUMN nest_rank          integer CHECK (nest_rank BETWEEN 1 AND 9),
  -- Tarimas: altura máxima de la tarima cargada (incluye la tarima) y
  -- cuánto se permite que la carga sobresalga de la orilla (normalmente 0).
  ADD COLUMN max_load_height_cm numeric CHECK (max_load_height_cm > 0),
  ADD COLUMN overhang_cm        numeric NOT NULL DEFAULT 0 CHECK (overhang_cm >= 0),
  -- De dónde salen las medidas (norma o ficha del fabricante), para auditarlas.
  ADD COLUMN standard           text;

-- ---------------------------------------------------------------------
-- LPN anidado
-- ---------------------------------------------------------------------
ALTER TABLE wms.lpn
  ADD COLUMN parent_lpn_id  uuid REFERENCES wms.lpn(id),
  ADD COLUMN carton_type_id uuid REFERENCES wms.carton_type(id),
  -- Lo que es físicamente. Los LPN que ya existían eran tarimas.
  ADD COLUMN kind           text NOT NULL DEFAULT 'pallet' CHECK (kind IN ('pallet','box','tote','cage','container')),
  -- active: en uso; closed: cerrada o emplayada (no se le mete ni se le saca
  -- nada, pero se mueve completa); shipped: salió del almacén; void: la
  -- etiqueta se retiró (desarmada o vaciada). Un LPN anulado no se reutiliza.
  ADD COLUMN status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','shipped','void')),
  ADD COLUMN location_id    uuid REFERENCES wms.location(id),
  ADD COLUMN weight_kg      numeric CHECK (weight_kg > 0),     -- peso de báscula al cerrar
  ADD COLUMN height_cm      numeric CHECK (height_cm > 0),     -- altura medida al cerrar
  ADD COLUMN is_sscc        boolean NOT NULL DEFAULT false,    -- el código es un SSCC GS1 válido
  ADD COLUMN closed_at      timestamptz,
  ADD COLUMN closed_by      uuid,
  ADD COLUMN void_reason    text,
  ADD COLUMN created_by     uuid,
  ADD COLUMN updated_at     timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN row_version    integer NOT NULL DEFAULT 1,
  ADD CONSTRAINT lpn_not_own_parent CHECK (parent_lpn_id IS NULL OR parent_lpn_id <> id);
CREATE INDEX lpn_parent ON wms.lpn (parent_lpn_id) WHERE parent_lpn_id IS NOT NULL;
CREATE INDEX lpn_location ON wms.lpn (location_id) WHERE status IN ('active','closed');
CREATE INDEX inventory_balance_lpn ON wms.inventory_balance (lpn_id) WHERE lpn_id IS NOT NULL AND qty > 0;
SELECT wms.track_versions('wms.lpn'::regclass);

-- Los LPN que ya tenían inventario toman la ubicación de su inventario.
UPDATE wms.lpn l SET location_id = b.location_id
FROM (SELECT lpn_id, min(location_id::text)::uuid AS location_id FROM wms.inventory_balance
      WHERE lpn_id IS NOT NULL AND qty > 0 GROUP BY lpn_id) b
WHERE b.lpn_id = l.id;

-- Historia de la estructura del LPN (crear, anidar, mover, cerrar, desarmar…).
-- El contenido tiene su historia en wms.inventory_movement; esta tabla guarda
-- lo que los movimientos no dicen: quién armó, anidó o cerró qué y cuándo.
CREATE TABLE wms.lpn_event (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id           uuid NOT NULL REFERENCES wms.organization(id),
  lpn_id           uuid NOT NULL REFERENCES wms.lpn(id),
  event            text NOT NULL CHECK (event IN ('create','nest','unnest','move','close','reopen','relabel','split','merge',
                                                    'dismantle','empty','void','ship','print','build')),
  from_location_id uuid REFERENCES wms.location(id),
  to_location_id   uuid REFERENCES wms.location(id),
  parent_lpn_id    uuid REFERENCES wms.lpn(id),
  detail           jsonb NOT NULL DEFAULT '{}',
  command_log_id   uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid
);
CREATE INDEX lpn_event_lpn ON wms.lpn_event (lpn_id, id);
SELECT wms.protect_table('wms.lpn_event'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.lpn_event FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();

-- Consecutivo para la referencia serial del SSCC.
CREATE SEQUENCE wms.sscc_serial_seq;

-- ---------------------------------------------------------------------
-- Un LPN, una ubicación (respaldo en la base)
-- ---------------------------------------------------------------------
-- Se revisa al final de la transacción: mover una tarima completa son varios
-- movimientos (uno por saldo) y a la mitad sí está "en dos lados".
-- Al final, todo su inventario debe estar en un solo lugar, en el mismo que
-- el LPN que la contiene y que los LPN que trae adentro.
CREATE OR REPLACE FUNCTION wms.lpn_check_location() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  locs uuid[];
  lp record;
  loc uuid;
  names text;
BEGIN
  IF NEW.lpn_id IS NULL THEN RETURN NULL; END IF;
  SELECT array_agg(DISTINCT location_id) INTO locs FROM wms.inventory_balance WHERE lpn_id = NEW.lpn_id AND qty > 0;
  SELECT l.id, l.code, l.location_id, l.parent_lpn_id, l.status, p.code AS parent_code, p.location_id AS parent_location
    INTO lp FROM wms.lpn l LEFT JOIN wms.lpn p ON p.id = l.parent_lpn_id WHERE l.id = NEW.lpn_id;
  IF coalesce(array_length(locs, 1), 0) > 1 THEN
    SELECT string_agg(code, ', ' ORDER BY code) INTO names FROM wms.location WHERE id = ANY(locs);
    RAISE EXCEPTION 'El LPN % quedaría en dos ubicaciones (%). Un LPN está en un solo lugar: mueve el LPN completo o pasa la mercancía a otro LPN.', lp.code, names
      USING ERRCODE = 'WM409';
  END IF;
  IF coalesce(array_length(locs, 1), 0) = 1 THEN
    loc := locs[1];
    IF lp.status IN ('shipped', 'void') THEN
      RAISE EXCEPTION 'El LPN % está %: ya no puede tener inventario. Usa otra etiqueta.', lp.code,
        CASE lp.status WHEN 'shipped' THEN 'embarcado' ELSE 'anulado' END USING ERRCODE = 'WM409';
    END IF;
    IF lp.parent_lpn_id IS NOT NULL AND lp.parent_location IS NOT NULL AND lp.parent_location <> loc THEN
      RAISE EXCEPTION 'El LPN % está dentro de % y quedaría en otra ubicación: desanídalo primero o mueve % completo.', lp.code, lp.parent_code, lp.parent_code
        USING ERRCODE = 'WM409';
    END IF;
    IF EXISTS (SELECT 1 FROM wms.lpn c WHERE c.parent_lpn_id = lp.id AND c.status IN ('active','closed')
               AND c.location_id IS NOT NULL AND c.location_id <> loc) THEN
      RAISE EXCEPTION 'El LPN % trae otros LPN adentro que quedarían en otra ubicación: mueve el LPN completo.', lp.code
        USING ERRCODE = 'WM409';
    END IF;
    IF lp.location_id IS DISTINCT FROM loc THEN
      UPDATE wms.lpn SET location_id = loc WHERE id = lp.id;
    END IF;
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER lpn_single_location
  AFTER INSERT OR UPDATE OF qty, location_id, lpn_id ON wms.inventory_balance
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION wms.lpn_check_location();

-- ---------------------------------------------------------------------
-- Reglas de empaque por artículo
-- ---------------------------------------------------------------------
ALTER TABLE wms.item_uom
  -- Patrón de tarima (en la fila de nivel tarima): cajas por cama (TI) y camas (HI).
  ADD COLUMN ti           integer CHECK (ti > 0),
  ADD COLUMN hi           integer CHECK (hi > 0),
  -- Cuántas de estas unidades aguanta encima (en columna). 0 = "no estibar".
  -- En la fila de tarima: cuántas tarimas se pueden encimar en piso.
  ADD COLUMN stack_limit  integer CHECK (stack_limit >= 0),
  -- "Este lado arriba": no se puede voltear para que quepa.
  ADD COLUMN this_side_up boolean NOT NULL DEFAULT false;

ALTER TABLE wms.item
  ADD COLUMN fragile    boolean NOT NULL DEFAULT false,   -- va arriba, nunca abajo de algo pesado
  ADD COLUMN ship_alone boolean NOT NULL DEFAULT false;   -- se envía en su propia caja (sin mezclar)

-- ---------------------------------------------------------------------
-- Cajas y tarimas de salida
-- ---------------------------------------------------------------------
ALTER TABLE wms.container
  ADD COLUMN layer     integer CHECK (layer > 0),          -- cama de la tarima donde va la caja
  ADD COLUMN height_cm numeric CHECK (height_cm > 0);      -- altura medida al cerrar (tarimas)

-- Límites de tarima que pide un cliente o un transportista (además de los del tipo de tarima).
CREATE TABLE wms.pallet_rule (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  partner_id        uuid NOT NULL REFERENCES wms.partner(id),
  carton_type_id    uuid REFERENCES wms.carton_type(id),   -- tipo de tarima que exige (nulo = cualquiera)
  max_height_cm     numeric CHECK (max_height_cm > 0),     -- incluye la tarima
  max_weight_kg     numeric CHECK (max_weight_kg > 0),     -- incluye la tarima
  allow_mixed_items boolean NOT NULL DEFAULT true,         -- acepta tarimas con varios artículos
  note              text,
  archived_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX pallet_rule_partner ON wms.pallet_rule (partner_id) WHERE archived_at IS NULL;

-- ---------------------------------------------------------------------
-- Protección y aislamiento
-- ---------------------------------------------------------------------
SELECT wms.protect_table('wms.pallet_rule'::regclass);
SELECT wms.track_versions('wms.pallet_rule'::regclass);
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['lpn_event','pallet_rule'] LOOP
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
END $$;

-- Permisos de piso para organizaciones que ya existían (las nuevas los traen en DEFAULT_ROLES).
UPDATE wms.role SET permissions = permissions || ARRAY['lpn.*','pallet.*','view.lpn','view.lpns','view.lpn_label','view.pallet_pattern','view.pallet_plan']
WHERE code = 'supervisor' AND NOT ('lpn.*' = ANY(permissions));
UPDATE wms.role SET permissions = permissions || ARRAY['lpn.create','lpn.nest','lpn.unnest','lpn.move','lpn.build','lpn.close','lpn.reopen',
  'lpn.dismantle','lpn.empty','lpn.print','view.lpn','view.lpns','view.lpn_label','view.pallet_pattern']
WHERE code = 'operator' AND NOT ('lpn.nest' = ANY(permissions));
