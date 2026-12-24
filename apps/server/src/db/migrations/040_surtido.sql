-- =====================================================================
-- 040_surtido.sql: surtido y empaque al nivel de un almacén real.
--
-- - Plantillas de ola por almacén, dueño, cliente o transportista.
-- - Métodos de surtido nuevos: cluster (carrito con un contenedor por
--   pedido) y zona en relevo (pick-and-pass).
-- - Olas que esperan reabasto y olas canceladas.
-- - Sustitutos permitidos por artículo (y opcionalmente por cliente).
-- - Política por cliente: sobre-surtido aceptado, decisión ante faltante,
--   sustitución.
-- - Catálogo de tipos de caja (cartonización), tarimas con cajas encima,
--   peso esperado, contenedores de carrito, líneas de caja anuladas
--   (desempaque) sin borrar nada.
-- =====================================================================

-- ---------- Olas ----------
ALTER TABLE wms.wave DROP CONSTRAINT wave_pick_method_check;
ALTER TABLE wms.wave ADD CONSTRAINT wave_pick_method_check
  CHECK (pick_method IN ('discrete','batch','zone','zone_pass','cluster'));
ALTER TABLE wms.wave DROP CONSTRAINT wave_status_check;
ALTER TABLE wms.wave ADD CONSTRAINT wave_status_check
  CHECK (status IN ('planned','replenishing','released','completed','cancelled'));
ALTER TABLE wms.wave
  ADD COLUMN template_id     uuid,
  ADD COLUMN cluster_size    integer NOT NULL DEFAULT 6 CHECK (cluster_size BETWEEN 1 AND 50),
  ADD COLUMN replenish_first boolean NOT NULL DEFAULT false,
  ADD COLUMN cancel_reason   text;

-- Plantilla de ola: criterios guardados para no capturarlos cada vez.
CREATE TABLE wms.wave_template (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id        uuid NOT NULL REFERENCES wms.warehouse(id),
  code                text NOT NULL,
  name                text NOT NULL,
  owner_id            uuid REFERENCES wms.owner(id),
  customer_id         uuid REFERENCES wms.partner(id),
  carrier_id          uuid REFERENCES wms.partner(id),
  pick_method         text NOT NULL CHECK (pick_method IN ('discrete','batch','zone','zone_pass','cluster')),
  staging_location_id uuid NOT NULL REFERENCES wms.location(id),
  max_orders          integer NOT NULL DEFAULT 100 CHECK (max_orders BETWEEN 1 AND 5000),
  max_priority        integer,           -- solo pedidos con prioridad <= este número (1 = la más alta)
  ship_within_days    integer,           -- fecha requerida de embarque dentro de N días
  cutoff_time         time,              -- pedidos recibidos después de esta hora van a la siguiente ola
  cluster_size        integer NOT NULL DEFAULT 6 CHECK (cluster_size BETWEEN 1 AND 50),
  replenish_first     boolean NOT NULL DEFAULT false,
  archived_at         timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  created_by          uuid,
  updated_at          timestamptz NOT NULL DEFAULT now(),
  updated_by          uuid,
  row_version         integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, code)
);
ALTER TABLE wms.wave ADD CONSTRAINT wave_template_fk FOREIGN KEY (template_id) REFERENCES wms.wave_template(id);

-- ---------- Pedidos ----------
ALTER TABLE wms.outbound_order
  ADD COLUMN backorder_of uuid REFERENCES wms.outbound_order(id),
  ADD COLUMN released_at  timestamptz;   -- liberación sin ola (continua)

ALTER TABLE wms.order_line
  ADD COLUMN substituted_qty        numeric NOT NULL DEFAULT 0,   -- lo que se cubrió con otro artículo
  ADD COLUMN substitute_for_line_id uuid REFERENCES wms.order_line(id),
  ADD COLUMN over_qty               numeric NOT NULL DEFAULT 0,   -- sobre-surtido aceptado por el cliente
  ADD COLUMN shortage_action        text CHECK (shortage_action IN ('ship_partial','backorder','cancel_line'));

ALTER TABLE wms.allocation
  ADD COLUMN pick_uom   text,                 -- tarima, caja o pieza (surtido por unidad de medida)
  ADD COLUMN uom_factor numeric NOT NULL DEFAULT 1;

-- ---------- Sustitutos ----------
CREATE TABLE wms.item_substitute (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES wms.organization(id),
  item_id            uuid NOT NULL REFERENCES wms.item(id),
  substitute_item_id uuid NOT NULL REFERENCES wms.item(id),
  customer_id        uuid REFERENCES wms.partner(id),  -- null = vale para todos los clientes
  ratio              numeric NOT NULL DEFAULT 1 CHECK (ratio > 0), -- piezas del sustituto por pieza original
  priority           integer NOT NULL DEFAULT 1,
  archived_at        timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  row_version        integer NOT NULL DEFAULT 1,
  CHECK (item_id <> substitute_item_id),
  UNIQUE NULLS NOT DISTINCT (item_id, substitute_item_id, customer_id)
);

-- ---------- Política por cliente ----------
-- Lo que el cliente acepta. Null = se usa el ajuste multinivel.
CREATE TABLE wms.customer_outbound_policy (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               uuid NOT NULL REFERENCES wms.organization(id),
  customer_id          uuid NOT NULL REFERENCES wms.partner(id) UNIQUE,
  accept_over_ship_pct numeric CHECK (accept_over_ship_pct BETWEEN 0 AND 100),
  shortage_action      text CHECK (shortage_action IN ('ship_partial','backorder','cancel_line')),
  allow_substitution   boolean,
  created_at           timestamptz NOT NULL DEFAULT now(),
  created_by           uuid,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  row_version          integer NOT NULL DEFAULT 1
);

-- ---------- Empaque ----------
CREATE TABLE wms.carton_type (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  code          text NOT NULL,
  name          text NOT NULL,
  kind          text NOT NULL DEFAULT 'box' CHECK (kind IN ('box','pallet','tote')),
  length_cm     numeric NOT NULL CHECK (length_cm > 0),   -- medidas interiores
  width_cm      numeric NOT NULL CHECK (width_cm > 0),
  height_cm     numeric NOT NULL CHECK (height_cm > 0),
  max_weight_kg numeric NOT NULL CHECK (max_weight_kg > 0),
  tare_kg       numeric NOT NULL DEFAULT 0 CHECK (tare_kg >= 0),   -- peso de la caja vacía
  archived_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code)
);

ALTER TABLE wms.container DROP CONSTRAINT container_status_check;
ALTER TABLE wms.container ADD CONSTRAINT container_status_check CHECK (status IN ('open','closed','shipped','cancelled'));
ALTER TABLE wms.container
  ADD COLUMN kind                text NOT NULL DEFAULT 'box' CHECK (kind IN ('box','pallet','tote')),
  ADD COLUMN carton_type_id      uuid REFERENCES wms.carton_type(id),
  ADD COLUMN parent_container_id uuid REFERENCES wms.container(id),  -- caja encima de una tarima
  ADD COLUMN cart_code           text,      -- surtido cluster: carrito y posición
  ADD COLUMN cart_position       integer,
  ADD COLUMN expected_weight_kg  numeric,
  ADD COLUMN cancel_reason       text;

-- Desempacar no borra: la línea se anula y queda en el historial.
ALTER TABLE wms.container_line
  ADD COLUMN voided_at   timestamptz,
  ADD COLUMN voided_by   uuid,
  ADD COLUMN void_reason text;

-- ---------- Protección y aislamiento ----------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['wave_template','item_substitute','customer_outbound_policy','carton_type'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
    PERFORM wms.track_versions(('wms.' || t)::regclass);
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
END $$;

-- Los operadores de piso necesitan los comandos de excepción de surtido.
-- (Las organizaciones nuevas ya los traen en DEFAULT_ROLES.)
UPDATE wms.role SET permissions = permissions || ARRAY['pick.substitute','pick.location_empty','pick.damaged','pick.from_alternate','pick.undo','view.packing_list']
WHERE code = 'operator' AND NOT ('pick.undo' = ANY(permissions));
