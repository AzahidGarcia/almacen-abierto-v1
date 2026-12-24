-- =====================================================================
-- 050_loads.sql: cargas de camión (load building y carga física).
--
-- Una carga es un viaje de un camión: transportista, unidad (con su
-- capacidad), andén, ventana de salida y paradas en orden de entrega.
-- A cada parada se le asignan pedidos; sus contenedores (cajas o tarimas
-- empacadas) se escanean al subirlos; al terminar se cierra con sello y se embarca.
--
-- Nada se borra: un pedido o contenedor que se quita de la carga queda con
-- estado 'removed' y su motivo; una carga cancelada queda como 'cancelled'.
-- =====================================================================

CREATE TABLE wms.load (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id         uuid NOT NULL REFERENCES wms.warehouse(id),
  load_number          text NOT NULL,
  carrier_id           uuid REFERENCES wms.partner(id),
  -- Tipo de unidad: caja seca, refrigerada, plataforma o camioneta.
  vehicle_type         text NOT NULL DEFAULT 'dry_van' CHECK (vehicle_type IN ('dry_van','reefer','flatbed','van')),
  max_weight_kg        numeric CHECK (max_weight_kg > 0),
  max_volume_m3        numeric CHECK (max_volume_m3 > 0),
  max_pallet_positions integer CHECK (max_pallet_positions > 0),
  -- Número de remolque y placas como texto. trailer_id queda libre (sin
  -- llave foránea) para enlazarlo después con el control de patio.
  trailer_number       text CHECK (length(trailer_number) <= 40),
  plates               text CHECK (length(plates) <= 20),
  trailer_id           uuid,
  driver_name          text CHECK (length(driver_name) <= 120),
  dock_location_id     uuid REFERENCES wms.location(id),
  departure_from       timestamptz,
  departure_to         timestamptz CHECK (departure_to IS NULL OR departure_from IS NULL OR departure_to >= departure_from),
  status               text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','loading','closed','shipped','cancelled')),
  seal_number          text,
  sealed_at            timestamptz,
  sealed_by            uuid,
  -- Sellos que se rompieron al reabrir: quedan como historia.
  voided_seals         text[] NOT NULL DEFAULT '{}',
  partial_close_reason text,
  closed_at            timestamptz,
  closed_by            uuid,
  shipped_at           timestamptz,
  shipped_by           uuid,
  cancel_reason        text,
  notes                text CHECK (length(notes) <= 500),
  created_at           timestamptz NOT NULL DEFAULT now(),
  created_by           uuid,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  row_version          integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, load_number)
);
CREATE INDEX load_status ON wms.load (warehouse_id, status);

-- Paradas de la carga. sequence = orden de entrega (1 se entrega primero,
-- así que va junto a las puertas; la última va hasta adentro).
CREATE TABLE wms.load_stop (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  load_id           uuid NOT NULL REFERENCES wms.load(id),
  sequence          integer NOT NULL CHECK (sequence > 0),
  name              text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  customer_id       uuid REFERENCES wms.partner(id),
  ship_to           jsonb NOT NULL DEFAULT '{}',
  shipment_numbers  text[] NOT NULL DEFAULT '{}',
  archived_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1
);
CREATE INDEX load_stop_load ON wms.load_stop (load_id, sequence);

-- Pedidos asignados a una parada. Un pedido viaja completo en UNA carga
-- (el embarque saca del almacén todo lo surtido del pedido), por eso la
-- asignación es por pedido aunque se pida escaneando un contenedor.
-- Se puede planear antes de surtir: los contenedores aparecen al empacar.
CREATE TABLE wms.load_order (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  load_id           uuid NOT NULL REFERENCES wms.load(id),
  stop_id           uuid NOT NULL REFERENCES wms.load_stop(id),
  order_id          uuid NOT NULL REFERENCES wms.outbound_order(id),
  status            text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','removed','shipped')),
  -- Volumen y posiciones de tarima estimados (los captura quien planea).
  volume_m3         numeric NOT NULL DEFAULT 0 CHECK (volume_m3 >= 0),
  pallet_positions  numeric NOT NULL DEFAULT 0 CHECK (pallet_positions >= 0),
  shipment_number   text,
  removed_at        timestamptz,
  removed_by        uuid,
  remove_reason     text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1
);
-- Un pedido solo puede estar en UNA carga viva a la vez.
CREATE UNIQUE INDEX load_order_active ON wms.load_order (order_id) WHERE status = 'assigned';
CREATE INDEX load_order_load ON wms.load_order (load_id, status);

-- Cada contenedor que se sube al camión (escaneo). Si se baja, la fila queda
-- con estado 'removed', quién, cuándo y por qué; un nuevo escaneo crea otra.
CREATE TABLE wms.load_container (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  load_id           uuid NOT NULL REFERENCES wms.load(id),
  load_order_id     uuid NOT NULL REFERENCES wms.load_order(id),
  container_id      uuid NOT NULL REFERENCES wms.container(id),
  status            text NOT NULL DEFAULT 'loaded' CHECK (status IN ('loaded','removed','shipped')),
  -- Advertencias aceptadas al escanear (por ejemplo, secuencia invertida).
  warnings          text[] NOT NULL DEFAULT '{}',
  loaded_at         timestamptz NOT NULL DEFAULT now(),
  loaded_by         uuid,
  removed_at        timestamptz,
  removed_by        uuid,
  remove_reason     text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1
);
-- Un contenedor solo puede estar arriba de UN camión a la vez.
CREATE UNIQUE INDEX load_container_active ON wms.load_container (container_id) WHERE status = 'loaded';
CREATE INDEX load_container_load ON wms.load_container (load_id, status);

CREATE SEQUENCE wms.load_number_seq;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['load','load_stop','load_order','load_container'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
    PERFORM wms.track_versions(('wms.' || t)::regclass);
    -- Aislamiento por organización, igual que el resto de las tablas (007_rls.sql).
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
END $$;

-- Permisos de carga para los roles base de organizaciones que ya existían.
-- Supervisión: todo lo de cargas. Operación de piso: iniciar, escanear y
-- bajar un contenedor (con motivo), y ver las cargas.
UPDATE wms.role SET permissions = permissions || ARRAY['load.*']
WHERE code = 'supervisor' AND NOT ('load.*' = ANY(permissions));
UPDATE wms.role SET permissions = permissions || ARRAY['load.start','load.scan','load.unload_container','view.loads','view.load','view.load_documents']
WHERE code = 'operator' AND NOT ('load.scan' = ANY(permissions));
