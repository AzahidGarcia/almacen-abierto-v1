# Database

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (the migrations in `apps/server/src/db/migrations`, read from the catalog of a freshly migrated database) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

Schema `wms`: 130 tables. All of them have `org_id` (organization) and row-level security (RLS) separates one organization from another; the ones with `owner_id` are also separated by owner. The app can't delete or truncate tables (its role has no DELETE or TRUNCATE): nothing is deleted, it's archived (`archived_at`). Inventory only changes through immutable movements (`inventory_movement`) that update the balance (`inventory_balance`). More in the [technical manual, 6](../../manuales/tecnico/estandar.md#6-datos-aislamiento-sin-borrados-movimientos-y-saldo).

Each table's description comes from its `COMMENT ON TABLE`. For a new table, add it in the same migration. The diagrams leave out `org_id` and the `*_by` columns (who created or changed something) so they're readable.

Table and column descriptions are database comments and are in Spanish.

## Areas

- [Core: organization, warehouse, items and inventory](#core-organization-warehouse-items-and-inventory) (17)
- [Core: users, security and logs](#core-users-security-and-logs) (15)
- [Inbound](#inbound) (6)
- [Counts and replenishment](#counts-and-replenishment) (3)
- [Outbound and packing](#outbound-and-packing) (12)
- [Integrations and bulk load](#integrations-and-bulk-load) (8)
- [Dock doors and 3PL billing](#dock-doors-and-3pl-billing) (4)
- [Locations and items](#locations-and-items) (3)
- [Truck loading](#truck-loading) (4)
- [Yard](#yard) (6)
- [Labor](#labor) (2)
- [Inventory control](#inventory-control) (7)
- [Returns and RTV](#returns-and-rtv) (9)
- [Kits and VAS](#kits-and-vas) (5)
- [Containers](#containers) (2)
- [Storage rules](#storage-rules) (8)
- [Custom rules](#custom-rules) (3)
- [Administration](#administration) (5)
- [External devices](#external-devices) (6)
- [observabilidad](#observabilidad) (1)
- [chatbot](#chatbot) (2)
- [disenador flujos](#disenador-flujos) (1)
- [normas seguridad ubicacion](#normas-seguridad-ubicacion) (1)

## Core: organization, warehouse, items and inventory

```mermaid
erDiagram
  inventory_balance }o--o| lot : "lot_id"
  inventory_balance }o--o| lpn : "lpn_id"
  inventory_balance }o--|| item : "item_id"
  inventory_balance }o--|| location : "location_id"
  inventory_balance }o--|| owner : "owner_id"
  inventory_balance }o--|| warehouse : "warehouse_id"
  inventory_movement }o--o| inventory_movement : "corrects_movement_id"
  inventory_movement }o--o| location : "from_location_id"
  inventory_movement }o--o| location : "to_location_id"
  inventory_movement }o--o| lot : "lot_id"
  inventory_movement }o--o| lpn : "from_lpn_id"
  inventory_movement }o--o| lpn : "to_lpn_id"
  inventory_movement }o--|| item : "item_id"
  inventory_movement }o--|| owner : "owner_id"
  inventory_movement }o--|| warehouse : "warehouse_id"
  item }o--o| item_class : "item_class_id"
  item }o--o| item_family : "item_family_id"
  item }o--|| owner : "owner_id"
  item_barcode }o--|| item : "item_id"
  item_class }o--o| item_class : "parent_id"
  item_uom }o--|| item : "item_id"
  location }o--o| location : "parent_location_id"
  location }o--o| location_type : "location_type_id"
  location }o--o| rack : "rack_id"
  location }o--|| warehouse : "warehouse_id"
  location }o--|| zone : "zone_id"
  lot }o--|| item : "item_id"
  lpn }o--o| carton_type : "carton_type_id"
  lpn }o--o| location : "location_id"
  lpn }o--o| lpn : "parent_lpn_id"
  lpn }o--|| warehouse : "warehouse_id"
  task }o--o| item : "item_id"
  task }o--o| location : "from_location_id"
  task }o--o| location : "to_location_id"
  task }o--o| lot : "lot_id"
  task }o--o| owner : "owner_id"
  task }o--|| warehouse : "warehouse_id"
  zone }o--|| warehouse : "warehouse_id"
  inventory_balance {
    uuid id PK
    uuid warehouse_id FK
    uuid location_id FK
    uuid item_id FK
    uuid owner_id FK
    uuid lot_id FK
    uuid lpn_id FK
  }
  inventory_movement {
    bigint id PK
    uuid warehouse_id FK
    uuid item_id FK
    uuid owner_id FK
    uuid lot_id FK
    uuid from_location_id FK
    uuid from_lpn_id FK
    uuid to_location_id FK
    uuid to_lpn_id FK
    bigint corrects_movement_id FK
  }
  item {
    uuid id PK
    uuid owner_id FK
    uuid item_class_id FK
    uuid item_family_id FK
  }
  item_barcode {
    uuid id PK
    uuid item_id FK
  }
  item_class {
    uuid id PK
    uuid parent_id FK
  }
  item_uom {
    uuid id PK
    uuid item_id FK
  }
  location {
    uuid id PK
    uuid warehouse_id FK
    uuid zone_id FK
    uuid location_type_id FK
    uuid parent_location_id FK
    uuid rack_id FK
  }
  location_type {
    uuid id PK
  }
  lot {
    uuid id PK
    uuid item_id FK
  }
  lpn {
    uuid id PK
    uuid warehouse_id FK
    uuid parent_lpn_id FK
    uuid carton_type_id FK
    uuid location_id FK
  }
  organization {
    uuid id PK
  }
  owner {
    uuid id PK
  }
  partner {
    uuid id PK
  }
  setting {
    uuid id PK
  }
  task {
    uuid id PK
    uuid warehouse_id FK
    uuid item_id FK
    uuid owner_id FK
    uuid lot_id FK
    uuid from_location_id FK
    uuid to_location_id FK
  }
  warehouse {
    uuid id PK
  }
  zone {
    uuid id PK
    uuid warehouse_id FK
  }
```

### `inventory_balance`

Saldo actual por ubicación, artículo, lote, serie, LPN, dueño y estado. Solo lo cambia applyMovement.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `lpn_id` | uuid | yes |  | → `lpn.id` |
| `status` | text | no | `'available'::text` |  |
| `qty` | numeric | no | `0` |  |
| `allocated_qty` | numeric | no | `0` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |

### `inventory_movement`

Movimientos de inventario inmutables: la fuente de verdad de la que sale el saldo.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `movement_type` | text | no |  |  |
| `category` | text | no | `'operational'::text` |  |
| `item_id` | uuid | no |  | → `item.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `from_location_id` | uuid | yes |  | → `location.id` |
| `from_lpn_id` | uuid | yes |  | → `lpn.id` |
| `from_status` | text | yes |  |  |
| `to_location_id` | uuid | yes |  | → `location.id` |
| `to_lpn_id` | uuid | yes |  | → `lpn.id` |
| `to_status` | text | yes |  |  |
| `qty` | numeric | no |  |  |
| `reason_code` | text | yes |  |  |
| `note` | text | yes |  |  |
| `corrects_movement_id` | bigint | yes |  | → `inventory_movement.id` |
| `reference_kind` | text | yes |  |  |
| `reference_id` | uuid | yes |  |  |
| `command_log_id` | uuid | yes |  |  |
| `import_batch_id` | uuid | yes |  |  |
| `source_message_id` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `actual_weight_kg` | numeric | yes |  |  |

### `item`

Catálogo de artículos (SKU) de cada dueño, con su control de lote, serie y caducidad.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `item_class_id` | uuid | yes |  | → `item_class.id` |
| `sku` | text | no |  |  |
| `description` | text | no |  |  |
| `base_uom` | text | no | `'PZA'::text` |  |
| `lot_controlled` | boolean | no | `false` |  |
| `serial_controlled` | boolean | no | `false` |  |
| `expiry_controlled` | boolean | no | `false` |  |
| `weight_kg` | numeric | yes |  |  |
| `attributes` | jsonb | no | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
| `temperature_class` | text | no | `'ambient'::text` |  |
| `hazard_class` | text | yes |  |  |
| `controlled` | boolean | no | `false` |  |
| `catch_weight` | boolean | no | `false` |  |
| `length_cm` | numeric | yes |  |  |
| `width_cm` | numeric | yes |  |  |
| `height_cm` | numeric | yes |  |  |
| `fragile` | boolean | no | `false` |  |
| `ship_alone` | boolean | no | `false` |  |
| `item_family_id` | uuid | yes |  | → `item_family.id` |

### `item_barcode`

Códigos de barras de un artículo y la unidad que representa cada uno.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `barcode` | text | no |  |  |
| `uom` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `item_class`

Clases de artículo (jerarquía), un nivel de la configuración multinivel.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `parent_id` | uuid | yes |  | → `item_class.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `item_uom`

Unidades de medida de un artículo (pieza, caja, tarima) y su factor de conversión.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `uom` | text | no |  |  |
| `factor` | numeric | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `level` | text | yes |  |  |
| `length_cm` | numeric | yes |  |  |
| `width_cm` | numeric | yes |  |  |
| `height_cm` | numeric | yes |  |  |
| `weight_kg` | numeric | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `ti` | integer | yes |  |  |
| `hi` | integer | yes |  |  |
| `stack_limit` | integer | yes |  |  |
| `this_side_up` | boolean | no | `false` |  |

### `location`

Ubicaciones físicas donde vive el inventario, con su zona, tipo, orden de recorrido y estado.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `zone_id` | uuid | no |  | → `zone.id` |
| `location_type_id` | uuid | yes |  | → `location_type.id` |
| `code` | text | no |  |  |
| `role` | text | no | `'storage'::text` |  |
| `pick_sequence` | integer | no | `0` |  |
| `max_units` | numeric | yes |  |  |
| `max_weight_kg` | numeric | yes |  |  |
| `allow_mixed_items` | boolean | no | `true` |  |
| `allow_mixed_lots` | boolean | no | `true` |  |
| `attributes` | jsonb | no | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
| `aisle` | text | yes |  |  |
| `bay` | text | yes |  |  |
| `level` | text | yes |  |  |
| `position` | text | yes |  |  |
| `putaway_sequence` | integer | no | `0` |  |
| `kind` | text | no | `'shelf'::text` |  |
| `height_cm` | numeric | yes |  |  |
| `width_cm` | numeric | yes |  |  |
| `depth_cm` | numeric | yes |  |  |
| `max_volume_m3` | numeric | yes |  |  |
| `capacity_uom` | text | yes |  |  |
| `capacity_uom_qty` | numeric | yes |  |  |
| `temperature_class` | text | no | `'ambient'::text` |  |
| `controlled` | boolean | no | `false` |  |
| `hazmat_approved` | boolean | no | `false` |  |
| `allow_mixed_owners` | boolean | no | `true` |  |
| `allow_mixed_expiry` | boolean | no | `true` |  |
| `parent_location_id` | uuid | yes |  | → `location.id` |
| `rack_id` | uuid | yes |  | → `rack.id` |
| `floor_height_cm` | numeric | yes |  |  |

### `location_type`

Tipos de ubicación con su capacidad y medidas (rack selectivo, piso, entrepaño...).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `lot`

Lotes de un artículo con caducidad y estado.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `lot_code` | text | no |  |  |
| `expiry_date` | date | yes |  |  |
| `manufactured_on` | date | yes |  |  |
| `on_hold` | boolean | no | `false` |  |
| `hold_reason` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `lpn`

Contenedores con matrícula (LPN): tarimas, cajas y contenedores anidados.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `code` | text | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `parent_lpn_id` | uuid | yes |  | → `lpn.id` |
| `carton_type_id` | uuid | yes |  | → `carton_type.id` |
| `kind` | text | no | `'pallet'::text` |  |
| `status` | text | no | `'active'::text` |  |
| `location_id` | uuid | yes |  | → `location.id` |
| `weight_kg` | numeric | yes |  |  |
| `height_cm` | numeric | yes |  |  |
| `is_sscc` | boolean | no | `false` |  |
| `closed_at` | timestamp with time zone | yes |  |  |
| `closed_by` | uuid | yes |  |  |
| `void_reason` | text | yes |  |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `epc` | text | yes |  |  |

### `organization`

Cada empresa que usa la instalación. Todas las tablas llevan org_id y la seguridad por filas (RLS) separa una de otra.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | yes | `calculated: id` |  |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `owner`

Dueños del inventario (el propio almacén o los clientes de un 3PL o de una plaza comercial).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `partner`

Socios de negocio: proveedores, clientes y transportistas.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `kind` | text | no |  |  |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `contact` | jsonb | no | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `setting`

Valores de la configuración multinivel: llave, nivel (organización, almacén, zona, artículo...) y valor.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `scope_kind` | text | no |  |  |
| `scope_id` | uuid | yes |  |  |
| `key` | text | no |  |  |
| `value` | jsonb | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
| `archived_at` | timestamp with time zone | yes |  |  |

### `task`

Tareas de piso (acomodo, surtido, reabasto, conteo, movimiento) con su estado y quién las tomó.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `kind` | text | no |  |  |
| `status` | text | no | `'open'::text` |  |
| `priority` | integer | no | `50` |  |
| `assigned_to` | uuid | yes |  |  |
| `group_id` | uuid | yes |  |  |
| `reference_kind` | text | yes |  |  |
| `reference_id` | uuid | yes |  |  |
| `item_id` | uuid | yes |  | → `item.id` |
| `owner_id` | uuid | yes |  | → `owner.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `from_location_id` | uuid | yes |  | → `location.id` |
| `to_location_id` | uuid | yes |  | → `location.id` |
| `qty` | numeric | yes |  |  |
| `done_qty` | numeric | no | `0` |  |
| `payload` | jsonb | no | `'{}'::jsonb` |  |
| `sequence` | integer | no | `0` |  |
| `started_at` | timestamp with time zone | yes |  |  |
| `finished_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `warehouse`

Almacenes o CEDIS de la organización.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `timezone` | text | no | `'America/Mexico_City'::text` |  |
| `address` | jsonb | no | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
| `length_m` | numeric | yes |  |  |
| `width_m` | numeric | yes |  |  |
| `clear_height_m` | numeric | yes |  |  |
| `usable_area_m2` | numeric | yes |  |  |
| `floor_load_kg_m2` | numeric | yes |  |  |

### `zone`

Zonas de un almacén (recepción, rack, piso, embarque, frío...).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `kind` | text | no | `'storage'::text` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

## Core: users, security and logs

```mermaid
erDiagram
  api_key }o--o| warehouse : "warehouse_id"
  approval_request }o--o| warehouse : "warehouse_id"
  command_log }o--o| approval_request : "approval_id"
  session }o--|| app_user : "user_id"
  user_role }o--|| app_user : "user_id"
  user_role }o--|| role : "role_id"
  user_scope }o--o| owner : "owner_id"
  user_scope }o--o| warehouse : "warehouse_id"
  user_scope }o--|| app_user : "user_id"
  api_key {
    uuid id PK
    uuid warehouse_id FK
  }
  app_user {
    uuid id PK
  }
  approval_request {
    uuid id PK
    uuid warehouse_id FK
  }
  audit_chain_head {
    integer id PK
  }
  audit_log {
    bigint id PK
  }
  command_failure {
    uuid id PK
  }
  command_log {
    uuid id PK
    uuid approval_id FK
  }
  job {
    bigint id PK
  }
  outbox_event {
    bigint id PK
  }
  role {
    uuid id PK
  }
  security_alert {
    uuid id PK
  }
  security_event {
    bigint id PK
  }
  session {
    uuid id PK
    uuid user_id FK
  }
  user_role {
    uuid id PK
    uuid user_id FK
    uuid role_id FK
  }
  user_scope {
    uuid id PK
    uuid user_id FK
    uuid warehouse_id FK
    uuid owner_id FK
  }
```

### `api_key`

Llaves de API para sistemas externos (se guarda el hash, nunca la llave).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `name` | text | no |  |  |
| `prefix` | text | no |  |  |
| `key_hash` | text | no |  |  |
| `permissions` | text[] | no | `'{}'::text[]` |  |
| `warehouse_id` | uuid | yes |  | → `warehouse.id` |
| `expires_at` | timestamp with time zone | yes |  |  |
| `revoked_at` | timestamp with time zone | yes |  |  |
| `last_used_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `app_user`

Usuarios que entran a la app, con contraseña cifrada (hash) y MFA opcional.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `username` | text | no |  |  |
| `display_name` | text | no |  |  |
| `password_hash` | text | no |  |  |
| `mfa_secret` | text | yes |  |  |
| `mfa_enabled` | boolean | no | `false` |  |
| `locale` | text | yes |  | Idioma que eligió la persona (o que le fijó administración): es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT o de. NULL = sigue el idioma por defecto de la plataforma. |
| `failed_logins` | integer | no | `0` |  |
| `locked_until` | timestamp with time zone | yes |  |  |
| `frozen_at` | timestamp with time zone | yes |  |  |
| `frozen_reason` | text | yes |  |  |
| `must_change_password` | boolean | no | `false` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
| `mfa_last_step` | bigint | yes |  |  |
| `a11y_prefs` | jsonb | no | `'{}'::jsonb` | Preferencias de accesibilidad de la persona (contraste, letra, sonido, vibración, voz, aviso de sesión). Ver docs/manuales/accesibilidad.md. |
| `locale_locked` | boolean | no | `false` | true = administración fijó el idioma de esta persona y ella no lo puede cambiar. |

### `approval_request`

Solicitudes de aprobación de una segunda persona y su decisión.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | yes |  | → `warehouse.id` |
| `command_name` | text | no |  |  |
| `payload` | jsonb | no |  |  |
| `reason` | text | no |  |  |
| `impact` | jsonb | no | `'{}'::jsonb` |  |
| `status` | text | no | `'pending'::text` |  |
| `requested_by` | uuid | no |  |  |
| `requested_at` | timestamp with time zone | no | `now()` |  |
| `decided_by` | uuid | yes |  |  |
| `decided_at` | timestamp with time zone | yes |  |  |
| `decision_note` | text | yes |  |  |
| `result` | jsonb | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `audit_chain_head`

Último eslabón de la cadena de auditoría (una sola fila), para sellar el siguiente.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | integer | no |  | primary key |
| `last_seq` | bigint | no | `0` |  |
| `last_hash` | text | no | `''::text` |  |

### `audit_log`

Auditoría encadenada con hash: cada cambio con antes y después. No se edita ni se borra.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `occurred_at` | timestamp with time zone | no | `clock_timestamp()` |  |
| `actor_kind` | text | no |  |  |
| `actor_id` | uuid | yes |  |  |
| `command_log_id` | uuid | yes |  |  |
| `action` | text | no |  |  |
| `entity` | text | yes |  |  |
| `entity_id` | text | yes |  |  |
| `before` | jsonb | yes |  |  |
| `after` | jsonb | yes |  |  |
| `seal_seq` | bigint | yes |  |  |
| `prev_hash` | text | yes |  |  |
| `hash` | text | yes |  |  |

### `command_failure`

Comandos que fallaron; se guardan aparte para no bloquear reintentos.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | yes |  | → `organization.id` |
| `command_name` | text | no |  |  |
| `idempotency_key` | text | yes |  |  |
| `actor_kind` | text | yes |  |  |
| `actor_id` | uuid | yes |  |  |
| `payload` | jsonb | yes |  |  |
| `error_code` | text | no |  |  |
| `error_message` | text | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `trace_id` | text | yes | `wms.current_trace_id()` | Código de rastreo del comando que falló. |

### `command_log`

Cada comando ejecutado: quién, entrada, resultado y llave de idempotencia.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `command_name` | text | no |  |  |
| `layer` | text | no |  |  |
| `idempotency_key` | text | no |  |  |
| `actor_kind` | text | no |  |  |
| `actor_id` | uuid | yes |  |  |
| `proposed_by_ai` | boolean | no | `false` |  |
| `approval_id` | uuid | yes |  | → `approval_request.id` |
| `source_message_id` | uuid | yes |  |  |
| `import_batch_id` | uuid | yes |  |  |
| `payload` | jsonb | no |  |  |
| `status` | text | no | `'running'::text` |  |
| `result` | jsonb | yes |  |  |
| `started_at` | timestamp with time zone | no | `now()` |  |
| `finished_at` | timestamp with time zone | yes |  |  |
| `trace_id` | text | yes | `wms.current_trace_id()` | Código de rastreo de la petición o trabajo que ejecutó el comando (encabezado x-trace-id). |

### `job`

Cola de trabajos en segundo plano dentro de Postgres (FOR UPDATE SKIP LOCKED).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | yes |  | → `organization.id` |
| `kind` | text | no |  |  |
| `payload` | jsonb | no | `'{}'::jsonb` |  |
| `status` | text | no | `'queued'::text` |  |
| `run_at` | timestamp with time zone | no | `now()` |  |
| `attempts` | integer | no | `0` |  |
| `max_attempts` | integer | no | `5` |  |
| `locked_at` | timestamp with time zone | yes |  |  |
| `last_error` | text | yes |  |  |
| `result` | jsonb | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `finished_at` | timestamp with time zone | yes |  |  |
| `trace_id` | text | yes | `wms.current_trace_id()` | Código de rastreo de quien encoló el trabajo; el worker lo continúa. |

### `outbox_event`

Eventos escritos en la misma transacción que el cambio; el worker los entrega a webhooks.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `event_type` | text | no |  |  |
| `payload` | jsonb | no |  |  |
| `command_log_id` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `published_at` | timestamp with time zone | yes |  |  |
| `trace_id` | text | yes | `wms.current_trace_id()` | Código de rastreo del comando que generó el evento. |

### `role`

Roles con su lista de permisos (nombres de comandos y consultas, con comodines).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `permissions` | text[] | no | `'{}'::text[]` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `description` | text | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |

### `security_alert`

Alertas de seguridad (ráfagas de acciones destructivas, anomalías) y quién las atendió.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `kind` | text | no |  |  |
| `user_id` | uuid | yes |  |  |
| `detail` | jsonb | no | `'{}'::jsonb` |  |
| `resolved_at` | timestamp with time zone | yes |  |  |
| `resolved_by` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `security_event`

Eventos de seguridad que no pasan por el bus: entradas fallidas y exportaciones de reportes.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | yes |  | → `organization.id` |
| `kind` | text | no |  |  |
| `user_id` | uuid | yes |  |  |
| `username` | text | yes |  |  |
| `ip` | text | yes |  |  |
| `detail` | jsonb | no | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `session`

Sesiones abiertas de la app (se guarda el hash del token, no el token).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `user_id` | uuid | no |  | → `app_user.id` |
| `token_hash` | text | no |  |  |
| `mfa_verified` | boolean | no | `false` |  |
| `user_agent` | text | yes |  |  |
| `ip` | text | yes |  |  |
| `expires_at` | timestamp with time zone | no |  |  |
| `revoked_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `last_seen_at` | timestamp with time zone | no | `now()` |  |

### `user_role`

Roles asignados a cada usuario.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `user_id` | uuid | no |  | → `app_user.id` |
| `role_id` | uuid | no |  | → `role.id` |
| `revoked_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `user_scope`

Alcance de cada usuario: qué almacenes y qué dueños puede ver y tocar.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `user_id` | uuid | no |  | → `app_user.id` |
| `warehouse_id` | uuid | yes |  | → `warehouse.id` |
| `owner_id` | uuid | yes |  | → `owner.id` |
| `revoked_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

## Inbound

```mermaid
erDiagram
  asn }o--o| partner : "supplier_id"
  asn }o--o| warehouse : "source_warehouse_id"
  asn }o--|| owner : "owner_id"
  asn }o--|| warehouse : "warehouse_id"
  asn_line }o--|| asn : "asn_id"
  asn_line }o--|| item : "item_id"
  inbound_inspection }o--o| lot : "lot_id"
  inbound_inspection }o--o| lpn : "lpn_id"
  inbound_inspection }o--o| partner : "supplier_id"
  inbound_inspection }o--|| item : "item_id"
  inbound_inspection }o--|| location : "location_id"
  inbound_inspection }o--|| owner : "owner_id"
  inbound_inspection }o--|| receipt : "receipt_id"
  inbound_inspection }o--|| receipt_line : "receipt_line_id"
  inbound_inspection }o--|| warehouse : "warehouse_id"
  receipt }o--o| asn : "asn_id"
  receipt }o--o| dock_appointment : "appointment_id"
  receipt }o--|| location : "dock_location_id"
  receipt }o--|| owner : "owner_id"
  receipt }o--|| warehouse : "warehouse_id"
  receipt_discrepancy }o--o| asn : "asn_id"
  receipt_discrepancy }o--o| asn_line : "asn_line_id"
  receipt_discrepancy }o--o| item : "item_id"
  receipt_discrepancy }o--o| receipt : "receipt_id"
  receipt_discrepancy }o--o| receipt_line : "receipt_line_id"
  receipt_discrepancy }o--|| warehouse : "warehouse_id"
  receipt_line }o--o| asn_line : "asn_line_id"
  receipt_line }o--o| inventory_movement : "movement_id"
  receipt_line }o--o| lot : "lot_id"
  receipt_line }o--o| lpn : "lpn_id"
  receipt_line }o--o| receipt_line : "replaces_line_id"
  receipt_line }o--o| task : "putaway_task_id"
  receipt_line }o--|| item : "item_id"
  receipt_line }o--|| receipt : "receipt_id"
  asn {
    uuid id PK
    uuid warehouse_id FK
    uuid owner_id FK
    uuid supplier_id FK
    uuid source_warehouse_id FK
  }
  asn_line {
    uuid id PK
    uuid asn_id FK
    uuid item_id FK
  }
  inbound_inspection {
    uuid id PK
    uuid warehouse_id FK
    uuid receipt_id FK
    uuid receipt_line_id FK
    uuid item_id FK
    uuid owner_id FK
    uuid lot_id FK
    uuid lpn_id FK
    uuid supplier_id FK
    uuid location_id FK
  }
  receipt {
    uuid id PK
    uuid warehouse_id FK
    uuid asn_id FK
    uuid owner_id FK
    uuid dock_location_id FK
    uuid appointment_id FK
  }
  receipt_discrepancy {
    uuid id PK
    uuid warehouse_id FK
    uuid receipt_id FK
    uuid asn_id FK
    uuid asn_line_id FK
    uuid receipt_line_id FK
    uuid item_id FK
  }
  receipt_line {
    uuid id PK
    uuid receipt_id FK
    uuid asn_line_id FK
    uuid item_id FK
    uuid lot_id FK
    uuid lpn_id FK
    bigint movement_id FK
    uuid putaway_task_id FK
    uuid replaces_line_id FK
  }
```

### `asn`

Avisos de llegada (ASN) de proveedores o de otros almacenes.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `supplier_id` | uuid | yes |  | → `partner.id` |
| `asn_number` | text | no |  |  |
| `status` | text | no | `'open'::text` |  |
| `expected_at` | timestamp with time zone | yes |  |  |
| `reference` | text | yes |  |  |
| `source_message_id` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
| `doc_kind` | text | no | `'asn'::text` |  |
| `source_warehouse_id` | uuid | yes |  | → `warehouse.id` |
| `closed_short` | boolean | no | `false` |  |
| `close_reason` | text | yes |  |  |

### `asn_line`

Líneas esperadas de un aviso de llegada.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `asn_id` | uuid | no |  | → `asn.id` |
| `line_no` | integer | no |  |  |
| `item_id` | uuid | no |  | → `item.id` |
| `expected_qty` | numeric | no |  |  |
| `received_qty` | numeric | no | `0` |  |
| `lot_code` | text | yes |  |  |
| `expiry_date` | date | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `lpn_code` | text | yes |  |  |
| `damaged_qty` | numeric | no | `0` |  |
| `refused_qty` | numeric | no | `0` |  |

### `inbound_inspection`

Inspecciones de calidad de lo recibido y su decisión.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `inspection_number` | text | no |  |  |
| `receipt_id` | uuid | no |  | → `receipt.id` |
| `receipt_line_id` | uuid | no |  | → `receipt_line.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `lpn_id` | uuid | yes |  | → `lpn.id` |
| `supplier_id` | uuid | yes |  | → `partner.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `qty` | numeric | no |  |  |
| `sample_qty` | numeric | no |  |  |
| `hold_reason` | text | no | `'policy'::text` |  |
| `status` | text | no | `'pending'::text` |  |
| `accepted_qty` | numeric | yes |  |  |
| `rejected_qty` | numeric | yes |  |  |
| `disposition` | text | yes |  |  |
| `returned_qty` | numeric | no | `0` |  |
| `note` | text | yes |  |  |
| `decided_by` | uuid | yes |  |  |
| `decided_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `receipt`

Recepciones: lo que realmente llegó, con o sin aviso.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `asn_id` | uuid | yes |  | → `asn.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `receipt_number` | text | no |  |  |
| `dock_location_id` | uuid | no |  | → `location.id` |
| `status` | text | no | `'open'::text` |  |
| `opened_by` | uuid | yes |  |  |
| `closed_at` | timestamp with time zone | yes |  |  |
| `note` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `appointment_id` | uuid | yes |  | → `dock_appointment.id` |
| `arrival` | text | yes |  |  |

### `receipt_discrepancy`

Diferencias de una recepción contra su aviso (faltante, sobrante, artículo no esperado, daño).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `receipt_id` | uuid | yes |  | → `receipt.id` |
| `asn_id` | uuid | yes |  | → `asn.id` |
| `asn_line_id` | uuid | yes |  | → `asn_line.id` |
| `receipt_line_id` | uuid | yes |  | → `receipt_line.id` |
| `item_id` | uuid | yes |  | → `item.id` |
| `kind` | text | no |  |  |
| `qty` | numeric | yes |  |  |
| `expected_qty` | numeric | yes |  |  |
| `received_qty` | numeric | yes |  |  |
| `scanned_code` | text | yes |  |  |
| `description` | text | yes |  |  |
| `reason_code` | text | yes |  |  |
| `detail` | jsonb | no | `'{}'::jsonb` |  |
| `status` | text | no | `'open'::text` |  |
| `assigned_to` | uuid | yes |  |  |
| `resolution` | text | yes |  |  |
| `resolved_by` | uuid | yes |  |  |
| `resolved_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `receipt_line`

Cada captura de recepción: artículo, cantidad, lote, LPN y ubicación de recibo.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `receipt_id` | uuid | no |  | → `receipt.id` |
| `asn_line_id` | uuid | yes |  | → `asn_line.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `lpn_id` | uuid | yes |  | → `lpn.id` |
| `qty` | numeric | no |  |  |
| `stock_status` | text | no |  |  |
| `temperature_c` | numeric | yes |  |  |
| `movement_id` | bigint | yes |  | → `inventory_movement.id` |
| `putaway_task_id` | uuid | yes |  | → `task.id` |
| `voided` | boolean | no | `false` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `uom` | text | yes |  |  |
| `reason_code` | text | yes |  |  |
| `note` | text | yes |  |  |
| `keyed` | boolean | no | `false` |  |
| `replaces_line_id` | uuid | yes |  | → `receipt_line.id` |
| `void_reason` | text | yes |  |  |
| `voided_at` | timestamp with time zone | yes |  |  |
| `voided_by` | uuid | yes |  |  |
| `inspection_id` | uuid | yes |  |  |

## Counts and replenishment

```mermaid
erDiagram
  count_plan }o--o| count_program : "program_id"
  count_plan }o--|| warehouse : "warehouse_id"
  count_result }o--o| inventory_movement : "movement_id"
  count_result }o--o| lot : "lot_id"
  count_result }o--|| count_plan : "plan_id"
  count_result }o--|| item : "item_id"
  count_result }o--|| location : "location_id"
  count_result }o--|| owner : "owner_id"
  count_result }o--|| task : "task_id"
  replenish_rule }o--|| item : "item_id"
  replenish_rule }o--|| location : "location_id"
  replenish_rule }o--|| warehouse : "warehouse_id"
  count_plan {
    uuid id PK
    uuid warehouse_id FK
    uuid program_id FK
  }
  count_result {
    uuid id PK
    uuid plan_id FK
    uuid task_id FK
    uuid location_id FK
    uuid item_id FK
    uuid owner_id FK
    uuid lot_id FK
    bigint movement_id FK
  }
  replenish_rule {
    uuid id PK
    uuid warehouse_id FK
    uuid location_id FK
    uuid item_id FK
  }
```

### `count_plan`

Planes de conteo (cíclico, por evento o físico) con su alcance y si es a ciegas.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `name` | text | no |  |  |
| `kind` | text | no |  |  |
| `blind` | boolean | no | `true` |  |
| `criteria` | jsonb | no | `'{}'::jsonb` |  |
| `status` | text | no | `'open'::text` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `closed_at` | timestamp with time zone | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `frozen` | boolean | no | `false` |  |
| `program_id` | uuid | yes |  | → `count_program.id` |
| `close_note` | text | yes |  |  |
| `closed_by` | uuid | yes |  |  |

### `count_result`

Resultados capturados de cada conteo y su diferencia contra el saldo.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `plan_id` | uuid | no |  | → `count_plan.id` |
| `task_id` | uuid | no |  | → `task.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `attempt` | integer | no | `1` |  |
| `system_qty` | numeric | no |  |  |
| `counted_qty` | numeric | no |  |  |
| `variance` | numeric | no |  |  |
| `status` | text | no |  |  |
| `movement_id` | bigint | yes |  | → `inventory_movement.id` |
| `counted_by` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `unit_cost` | numeric | no | `0` |  |
| `decided_by` | uuid | yes |  |  |
| `decision_note` | text | yes |  |  |

### `replenish_rule`

Reglas de reabasto de ubicaciones de surtido (mínimo, máximo y de dónde se surte).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `min_qty` | numeric | no |  |  |
| `max_qty` | numeric | no |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `case_qty` | numeric | yes |  |  |

## Outbound and packing

```mermaid
erDiagram
  allocation }o--o| location : "staged_location_id"
  allocation }o--o| lot : "lot_id"
  allocation }o--o| task : "pick_task_id"
  allocation }o--|| inventory_balance : "balance_id"
  allocation }o--|| location : "location_id"
  allocation }o--|| order_line : "order_line_id"
  container }o--o| carton_type : "carton_type_id"
  container }o--o| container : "parent_container_id"
  container }o--o| shipment : "shipment_id"
  container }o--|| outbound_order : "order_id"
  container }o--|| warehouse : "warehouse_id"
  container_line }o--o| lot : "lot_id"
  container_line }o--|| container : "container_id"
  container_line }o--|| item : "item_id"
  container_line }o--|| order_line : "order_line_id"
  customer_outbound_policy }o--|| partner : "customer_id"
  item_substitute }o--o| partner : "customer_id"
  item_substitute }o--|| item : "item_id"
  item_substitute }o--|| item : "substitute_item_id"
  order_line }o--o| order_line : "substitute_for_line_id"
  order_line }o--|| item : "item_id"
  order_line }o--|| outbound_order : "order_id"
  outbound_order }o--o| outbound_order : "backorder_of"
  outbound_order }o--o| partner : "carrier_id"
  outbound_order }o--o| partner : "customer_id"
  outbound_order }o--o| wave : "wave_id"
  outbound_order }o--|| owner : "owner_id"
  outbound_order }o--|| warehouse : "warehouse_id"
  printer }o--|| warehouse : "warehouse_id"
  shipment }o--o| partner : "carrier_id"
  shipment }o--|| warehouse : "warehouse_id"
  wave }o--o| wave_template : "template_id"
  wave }o--|| location : "staging_location_id"
  wave }o--|| warehouse : "warehouse_id"
  wave_template }o--o| owner : "owner_id"
  wave_template }o--o| partner : "carrier_id"
  wave_template }o--o| partner : "customer_id"
  wave_template }o--|| location : "staging_location_id"
  wave_template }o--|| warehouse : "warehouse_id"
  allocation {
    uuid id PK
    uuid order_line_id FK
    uuid balance_id FK
    uuid location_id FK
    uuid lot_id FK
    uuid staged_location_id FK
    uuid pick_task_id FK
  }
  carton_type {
    uuid id PK
  }
  container {
    uuid id PK
    uuid warehouse_id FK
    uuid order_id FK
    uuid shipment_id FK
    uuid carton_type_id FK
    uuid parent_container_id FK
  }
  container_line {
    uuid id PK
    uuid container_id FK
    uuid order_line_id FK
    uuid item_id FK
    uuid lot_id FK
  }
  customer_outbound_policy {
    uuid id PK
    uuid customer_id FK
  }
  item_substitute {
    uuid id PK
    uuid item_id FK
    uuid substitute_item_id FK
    uuid customer_id FK
  }
  order_line {
    uuid id PK
    uuid order_id FK
    uuid item_id FK
    uuid substitute_for_line_id FK
  }
  outbound_order {
    uuid id PK
    uuid warehouse_id FK
    uuid owner_id FK
    uuid customer_id FK
    uuid carrier_id FK
    uuid wave_id FK
    uuid backorder_of FK
  }
  printer {
    uuid id PK
    uuid warehouse_id FK
  }
  shipment {
    uuid id PK
    uuid warehouse_id FK
    uuid carrier_id FK
  }
  wave {
    uuid id PK
    uuid warehouse_id FK
    uuid staging_location_id FK
    uuid template_id FK
  }
  wave_template {
    uuid id PK
    uuid warehouse_id FK
    uuid owner_id FK
    uuid customer_id FK
    uuid carrier_id FK
    uuid staging_location_id FK
  }
```

### `allocation`

Reserva concreta: de qué saldo sale cada línea del pedido.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `order_line_id` | uuid | no |  | → `order_line.id` |
| `balance_id` | uuid | no |  | → `inventory_balance.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `qty` | numeric | no |  |  |
| `picked_qty` | numeric | no | `0` |  |
| `shipped_qty` | numeric | no | `0` |  |
| `staged_location_id` | uuid | yes |  | → `location.id` |
| `pick_task_id` | uuid | yes |  | → `task.id` |
| `status` | text | no | `'open'::text` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `pick_uom` | text | yes |  |  |
| `uom_factor` | numeric | no | `1` |  |

### `carton_type`

Tipos de caja de empaque con medidas y peso máximo (cartonización).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `kind` | text | no | `'box'::text` |  |
| `length_cm` | numeric | no |  |  |
| `width_cm` | numeric | no |  |  |
| `height_cm` | numeric | no |  |  |
| `max_weight_kg` | numeric | no |  |  |
| `tare_kg` | numeric | no | `0` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `nest_rank` | integer | yes |  |  |
| `max_load_height_cm` | numeric | yes |  |  |
| `overhang_cm` | numeric | no | `0` |  |
| `standard` | text | yes |  |  |

### `container`

Contenedor de empaque (caja o tarima) con su peso, medidas y estado.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `order_id` | uuid | no |  | → `outbound_order.id` |
| `code` | text | no |  |  |
| `status` | text | no | `'open'::text` |  |
| `weight_kg` | numeric | yes |  |  |
| `shipment_id` | uuid | yes |  | → `shipment.id` |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `kind` | text | no | `'box'::text` |  |
| `carton_type_id` | uuid | yes |  | → `carton_type.id` |
| `parent_container_id` | uuid | yes |  | → `container.id` |
| `cart_code` | text | yes |  |  |
| `cart_position` | integer | yes |  |  |
| `expected_weight_kg` | numeric | yes |  |  |
| `cancel_reason` | text | yes |  |  |
| `layer` | integer | yes |  |  |
| `height_cm` | numeric | yes |  |  |
| `sorter_lane` | text | yes |  |  |
| `sorted_at` | timestamp with time zone | yes |  |  |

### `container_line`

Contenido de cada contenedor de empaque.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `container_id` | uuid | no |  | → `container.id` |
| `order_line_id` | uuid | no |  | → `order_line.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `qty` | numeric | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `voided_at` | timestamp with time zone | yes |  |  |
| `voided_by` | uuid | yes |  |  |
| `void_reason` | text | yes |  |  |

### `customer_outbound_policy`

Lo que acepta cada cliente (sustitutos, faltantes, vida útil mínima); vacío = se usa el ajuste multinivel.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `customer_id` | uuid | no |  | → `partner.id` |
| `accept_over_ship_pct` | numeric | yes |  |  |
| `shortage_action` | text | yes |  |  |
| `allow_substitution` | boolean | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `min_shelf_life_days` | integer | yes |  |  |
| `min_shelf_life_pct` | numeric | yes |  |  |
| `allocation_strategy` | text | yes |  |  |

### `item_substitute`

Artículos que pueden sustituir a otro al surtir, si el cliente lo acepta.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `substitute_item_id` | uuid | no |  | → `item.id` |
| `customer_id` | uuid | yes |  | → `partner.id` |
| `ratio` | numeric | no | `1` |  |
| `priority` | integer | no | `1` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `order_line`

Líneas de un pedido: artículo, cantidad pedida, asignada, surtida y embarcada.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `order_id` | uuid | no |  | → `outbound_order.id` |
| `line_no` | integer | no |  |  |
| `item_id` | uuid | no |  | → `item.id` |
| `qty` | numeric | no |  |  |
| `lot_code` | text | yes |  |  |
| `allocated_qty` | numeric | no | `0` |  |
| `picked_qty` | numeric | no | `0` |  |
| `packed_qty` | numeric | no | `0` |  |
| `shipped_qty` | numeric | no | `0` |  |
| `short_qty` | numeric | no | `0` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `substituted_qty` | numeric | no | `0` |  |
| `substitute_for_line_id` | uuid | yes |  | → `order_line.id` |
| `over_qty` | numeric | no | `0` |  |
| `shortage_action` | text | yes |  |  |

### `outbound_order`

Pedidos de salida (clientes, tiendas, e-commerce).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `order_number` | text | no |  |  |
| `customer_id` | uuid | yes |  | → `partner.id` |
| `carrier_id` | uuid | yes |  | → `partner.id` |
| `ship_to` | jsonb | no | `'{}'::jsonb` |  |
| `priority` | integer | no | `50` |  |
| `requested_ship_date` | date | yes |  |  |
| `status` | text | no | `'open'::text` |  |
| `wave_id` | uuid | yes |  | → `wave.id` |
| `source_message_id` | uuid | yes |  |  |
| `shipped_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
| `backorder_of` | uuid | yes |  | → `outbound_order.id` |
| `released_at` | timestamp with time zone | yes |  |  |

### `printer`

Impresoras de etiquetas registradas por almacén.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `host` | text | no |  |  |
| `port` | integer | no | `9100` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `shipment`

Embarques: lo que salió, con guía y transportista.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `shipment_number` | text | no |  |  |
| `carrier_id` | uuid | yes |  | → `partner.id` |
| `tracking_number` | text | yes |  |  |
| `status` | text | no | `'shipped'::text` |  |
| `shipped_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `wave`

Olas de surtido que agrupan pedidos.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `wave_number` | text | no |  |  |
| `pick_method` | text | no |  |  |
| `staging_location_id` | uuid | no |  | → `location.id` |
| `status` | text | no | `'planned'::text` |  |
| `criteria` | jsonb | no | `'{}'::jsonb` |  |
| `released_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `template_id` | uuid | yes |  | → `wave_template.id` |
| `cluster_size` | integer | no | `6` |  |
| `replenish_first` | boolean | no | `false` |  |
| `cancel_reason` | text | yes |  |  |

### `wave_template`

Plantillas para armar olas con los mismos criterios.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `owner_id` | uuid | yes |  | → `owner.id` |
| `customer_id` | uuid | yes |  | → `partner.id` |
| `carrier_id` | uuid | yes |  | → `partner.id` |
| `pick_method` | text | no |  |  |
| `staging_location_id` | uuid | no |  | → `location.id` |
| `max_orders` | integer | no | `100` |  |
| `max_priority` | integer | yes |  |  |
| `ship_within_days` | integer | yes |  |  |
| `cutoff_time` | time without time zone | yes |  |  |
| `cluster_size` | integer | no | `6` |  |
| `replenish_first` | boolean | no | `false` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

## Integrations and bulk load

```mermaid
erDiagram
  import_row }o--|| import_batch : "batch_id"
  inbox_message }o--o| mapping_profile : "mapping_id"
  inbox_message }o--|| integration_endpoint : "endpoint_id"
  integration_endpoint }o--o| api_key : "api_key_id"
  mapping_profile }o--|| integration_endpoint : "endpoint_id"
  webhook_delivery }o--|| webhook_subscription : "subscription_id"
  webhook_subscription }o--|| integration_endpoint : "endpoint_id"
  import_batch {
    uuid id PK
  }
  import_column_map {
    uuid id PK
  }
  import_row {
    bigint id PK
    uuid batch_id FK
  }
  inbox_message {
    uuid id PK
    uuid endpoint_id FK
    uuid mapping_id FK
  }
  integration_endpoint {
    uuid id PK
    uuid api_key_id FK
  }
  mapping_profile {
    uuid id PK
    uuid endpoint_id FK
  }
  webhook_delivery {
    bigint id PK
    uuid subscription_id FK
  }
  webhook_subscription {
    uuid id PK
    uuid endpoint_id FK
  }
```

### `import_batch`

Lotes de carga masiva (Excel/CSV): ensayo, aplicación y reversa.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `command_name` | text | no |  |  |
| `file_name` | text | yes |  |  |
| `status` | text | no | `'validating'::text` |  |
| `total_rows` | integer | no | `0` |  |
| `valid_rows` | integer | no | `0` |  |
| `invalid_rows` | integer | no | `0` |  |
| `applied_rows` | integer | no | `0` |  |
| `failed_rows` | integer | no | `0` |  |
| `actor_kind` | text | no |  |  |
| `actor_id` | uuid | yes |  |  |
| `note` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `import_column_map`

Mapeos de columnas guardados para repetir una carga con el mismo archivo.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `name` | text | no |  |  |
| `command_name` | text | no |  |  |
| `version` | integer | no |  |  |
| `mapping` | jsonb | no |  |  |
| `suggested_by_ai` | boolean | no | `false` |  |
| `created_by` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `import_row`

Filas de un lote de carga con su resultado.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `batch_id` | uuid | no |  | → `import_batch.id` |
| `row_no` | integer | no |  |  |
| `input` | jsonb | no |  |  |
| `status` | text | no | `'pending'::text` |  |
| `error` | text | yes |  |  |
| `result` | jsonb | yes |  |  |
| `command_log_id` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `inbox_message`

Bandeja de entrada: cada mensaje recibido de un sistema externo y en qué terminó.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `endpoint_id` | uuid | no |  | → `integration_endpoint.id` |
| `message_id` | text | no |  |  |
| `message_type` | text | no |  |  |
| `correlation_id` | text | yes |  |  |
| `content_type` | text | no | `'application/json'::text` |  |
| `body` | text | no |  |  |
| `body_sha256` | text | no |  |  |
| `signature_valid` | boolean | yes |  |  |
| `status` | text | no | `'received'::text` |  |
| `mapping_id` | uuid | yes |  | → `mapping_profile.id` |
| `target_command` | text | yes |  |  |
| `mapped_input` | jsonb | yes |  |  |
| `result` | jsonb | yes |  |  |
| `error` | text | yes |  |  |
| `attempts` | integer | no | `0` |  |
| `received_at` | timestamp with time zone | no | `now()` |  |
| `processed_at` | timestamp with time zone | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `occurred_at` | timestamp with time zone | yes |  |  |
| `source_system` | text | yes |  |  |
| `signature_sha256` | text | yes |  |  |

### `integration_endpoint`

Sistemas externos conectados (ERP, e-commerce, socios EDI) con su firma y llave.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `secret_env` | text | yes |  |  |
| `require_signature` | boolean | no | `true` |  |
| `api_key_id` | uuid | yes |  | → `api_key.id` |
| `x12_sender_id` | text | yes |  |  |
| `x12_receiver_id` | text | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `mapping_profile`

Mapeos versionados de un tipo de mensaje externo a un comando.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `endpoint_id` | uuid | no |  | → `integration_endpoint.id` |
| `message_type` | text | no |  |  |
| `version` | integer | no |  |  |
| `target_command` | text | no |  |  |
| `mapping` | jsonb | no |  |  |
| `active` | boolean | no | `true` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `webhook_delivery`

Cada intento de entrega de un webhook y su respuesta.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `subscription_id` | uuid | no |  | → `webhook_subscription.id` |
| `event_id` | bigint | no |  |  |
| `event_type` | text | no |  |  |
| `attempt` | integer | no |  |  |
| `status_code` | integer | yes |  |  |
| `ok` | boolean | no |  |  |
| `error` | text | yes |  |  |
| `delivered_at` | timestamp with time zone | no | `now()` |  |

### `webhook_subscription`

Suscripciones de webhooks: qué eventos se mandan, a qué URL y en qué formato (JSON o X12).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `endpoint_id` | uuid | no |  | → `integration_endpoint.id` |
| `event_types` | text[] | no |  |  |
| `url` | text | no |  |  |
| `format` | text | no | `'json'::text` |  |
| `x12_set` | text | yes |  |  |
| `active` | boolean | no | `true` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

## Dock doors and 3PL billing

```mermaid
erDiagram
  billing_charge }o--|| owner : "owner_id"
  billing_charge }o--|| warehouse : "warehouse_id"
  billing_rate }o--|| owner : "owner_id"
  dock_appointment }o--o| partner : "carrier_id"
  dock_appointment }o--|| location : "dock_location_id"
  dock_appointment }o--|| warehouse : "warehouse_id"
  storage_snapshot }o--|| owner : "owner_id"
  storage_snapshot }o--|| warehouse : "warehouse_id"
  billing_charge {
    bigint id PK
    uuid owner_id FK
    uuid warehouse_id FK
  }
  billing_rate {
    uuid id PK
    uuid owner_id FK
  }
  dock_appointment {
    uuid id PK
    uuid warehouse_id FK
    uuid dock_location_id FK
    uuid carrier_id FK
  }
  storage_snapshot {
    date snapshot_date PK
    uuid warehouse_id PK, FK
    uuid owner_id PK, FK
  }
```

### `billing_charge`

Cargos calculados por cada corrida de cobro.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `event` | text | no |  |  |
| `source_kind` | text | no |  |  |
| `source_id` | text | no |  |  |
| `activity_date` | date | no |  |  |
| `qty` | numeric | no |  |  |
| `rate` | numeric | no |  |  |
| `amount` | numeric | no |  |  |
| `currency` | text | no |  |  |
| `run_id` | uuid | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `billing_rate`

Tarifas de cobro 3PL por dueño (almacenaje, entradas, salidas, servicios).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `event` | text | no |  |  |
| `rate` | numeric | no |  |  |
| `currency` | text | no | `'MXN'::text` |  |
| `valid_from` | date | no | `CURRENT_DATE` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `dock_appointment`

Citas de andén para descargar o cargar.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `dock_location_id` | uuid | no |  | → `location.id` |
| `kind` | text | no |  |  |
| `carrier_id` | uuid | yes |  | → `partner.id` |
| `reference` | text | yes |  |  |
| `starts_at` | timestamp with time zone | no |  |  |
| `ends_at` | timestamp with time zone | no |  |  |
| `status` | text | no | `'scheduled'::text` |  |
| `arrived_at` | timestamp with time zone | yes |  |  |
| `note` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |
| `expected_equipment` | text | yes |  |  |
| `expected_seal` | text | yes |  |  |

### `storage_snapshot`

Unidades guardadas por dueño y almacén al cierre de cada día (base del cobro de almacenaje).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `org_id` | uuid | no |  | → `organization.id` |
| `snapshot_date` | date | no |  | primary key |
| `warehouse_id` | uuid | no |  | primary key; → `warehouse.id` |
| `owner_id` | uuid | no |  | primary key; → `owner.id` |
| `units` | numeric | no |  |  |
| `locations` | integer | no |  |  |

## Locations and items

```mermaid
erDiagram
  location_lock }o--|| location : "location_id"
  location_lock }o--|| warehouse : "warehouse_id"
  location_slot }o--|| item : "item_id"
  location_slot }o--|| location : "location_id"
  location_slot }o--|| warehouse : "warehouse_id"
  hazard_incompatibility {
    uuid id PK
  }
  location_lock {
    uuid id PK
    uuid warehouse_id FK
    uuid location_id FK
  }
  location_slot {
    uuid id PK
    uuid warehouse_id FK
    uuid location_id FK
    uuid item_id FK
  }
```

### `hazard_incompatibility`

Pares de clases de peligro que no pueden guardarse juntas.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `class_a` | text | no |  |  |
| `class_b` | text | no |  |  |
| `separation` | text | no | `'location'::text` |  |
| `note` | text | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `location_lock`

Bloqueos de una ubicación (conteo, daño, mantenimiento) con quién, cuándo y por qué.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `direction` | text | no |  |  |
| `reason_code` | text | no |  |  |
| `note` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `released_at` | timestamp with time zone | yes |  |  |
| `released_by` | uuid | yes |  |  |
| `release_note` | text | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `location_slot`

Slot fijo: ubicación dedicada a un artículo, con mínimo y máximo para reabasto.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `min_qty` | numeric | yes |  |  |
| `max_qty` | numeric | yes |  |  |
| `exclusive` | boolean | no | `true` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

## Truck loading

```mermaid
erDiagram
  load }o--o| location : "dock_location_id"
  load }o--o| partner : "carrier_id"
  load }o--|| warehouse : "warehouse_id"
  load_container }o--|| container : "container_id"
  load_container }o--|| load : "load_id"
  load_container }o--|| load_order : "load_order_id"
  load_order }o--|| load : "load_id"
  load_order }o--|| load_stop : "stop_id"
  load_order }o--|| outbound_order : "order_id"
  load_stop }o--o| partner : "customer_id"
  load_stop }o--|| load : "load_id"
  load {
    uuid id PK
    uuid warehouse_id FK
    uuid carrier_id FK
    uuid dock_location_id FK
  }
  load_container {
    uuid id PK
    uuid load_id FK
    uuid load_order_id FK
    uuid container_id FK
  }
  load_order {
    uuid id PK
    uuid load_id FK
    uuid stop_id FK
    uuid order_id FK
  }
  load_stop {
    uuid id PK
    uuid load_id FK
    uuid customer_id FK
  }
```

### `load`

Cargas de camión con sus paradas y su estado (planeada, cargando, cerrada, embarcada).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `load_number` | text | no |  |  |
| `carrier_id` | uuid | yes |  | → `partner.id` |
| `vehicle_type` | text | no | `'dry_van'::text` |  |
| `max_weight_kg` | numeric | yes |  |  |
| `max_volume_m3` | numeric | yes |  |  |
| `max_pallet_positions` | integer | yes |  |  |
| `trailer_number` | text | yes |  |  |
| `plates` | text | yes |  |  |
| `trailer_id` | uuid | yes |  |  |
| `driver_name` | text | yes |  |  |
| `dock_location_id` | uuid | yes |  | → `location.id` |
| `departure_from` | timestamp with time zone | yes |  |  |
| `departure_to` | timestamp with time zone | yes |  |  |
| `status` | text | no | `'planned'::text` |  |
| `seal_number` | text | yes |  |  |
| `sealed_at` | timestamp with time zone | yes |  |  |
| `sealed_by` | uuid | yes |  |  |
| `voided_seals` | text[] | no | `'{}'::text[]` |  |
| `partial_close_reason` | text | yes |  |  |
| `closed_at` | timestamp with time zone | yes |  |  |
| `closed_by` | uuid | yes |  |  |
| `shipped_at` | timestamp with time zone | yes |  |  |
| `shipped_by` | uuid | yes |  |  |
| `cancel_reason` | text | yes |  |  |
| `notes` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `load_container`

Cada contenedor subido al camión; si se baja queda con estado removed, quién y por qué.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `load_id` | uuid | no |  | → `load.id` |
| `load_order_id` | uuid | no |  | → `load_order.id` |
| `container_id` | uuid | no |  | → `container.id` |
| `status` | text | no | `'loaded'::text` |  |
| `warnings` | text[] | no | `'{}'::text[]` |  |
| `loaded_at` | timestamp with time zone | no | `now()` |  |
| `loaded_by` | uuid | yes |  |  |
| `removed_at` | timestamp with time zone | yes |  |  |
| `removed_by` | uuid | yes |  |  |
| `remove_reason` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `load_order`

Pedidos asignados a cada parada de una carga.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `load_id` | uuid | no |  | → `load.id` |
| `stop_id` | uuid | no |  | → `load_stop.id` |
| `order_id` | uuid | no |  | → `outbound_order.id` |
| `status` | text | no | `'assigned'::text` |  |
| `volume_m3` | numeric | no | `0` |  |
| `pallet_positions` | numeric | no | `0` |  |
| `shipment_number` | text | yes |  |  |
| `removed_at` | timestamp with time zone | yes |  |  |
| `removed_by` | uuid | yes |  |  |
| `remove_reason` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `load_stop`

Paradas de una carga en orden de entrega.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `load_id` | uuid | no |  | → `load.id` |
| `sequence` | integer | no |  |  |
| `name` | text | no |  |  |
| `customer_id` | uuid | yes |  | → `partner.id` |
| `ship_to` | jsonb | no | `'{}'::jsonb` |  |
| `shipment_numbers` | text[] | no | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

## Yard

```mermaid
erDiagram
  dock_door }o--|| location : "location_id"
  dock_door }o--|| warehouse : "warehouse_id"
  yard_area }o--|| warehouse : "warehouse_id"
  yard_equipment }o--o| dock_appointment : "appointment_id"
  yard_equipment }o--o| dock_door : "door_id"
  yard_equipment }o--o| partner : "carrier_id"
  yard_equipment }o--o| yard_slot : "slot_id"
  yard_equipment }o--|| warehouse : "warehouse_id"
  yard_event }o--|| warehouse : "warehouse_id"
  yard_event }o--|| yard_equipment : "equipment_id"
  yard_move }o--o| dock_door : "final_door_id"
  yard_move }o--o| dock_door : "from_door_id"
  yard_move }o--o| dock_door : "to_door_id"
  yard_move }o--o| yard_slot : "final_slot_id"
  yard_move }o--o| yard_slot : "from_slot_id"
  yard_move }o--o| yard_slot : "to_slot_id"
  yard_move }o--|| warehouse : "warehouse_id"
  yard_move }o--|| yard_equipment : "equipment_id"
  yard_slot }o--|| warehouse : "warehouse_id"
  yard_slot }o--|| yard_area : "area_id"
  dock_door {
    uuid id PK
    uuid warehouse_id FK
    uuid location_id FK
  }
  yard_area {
    uuid id PK
    uuid warehouse_id FK
  }
  yard_equipment {
    uuid id PK
    uuid warehouse_id FK
    uuid carrier_id FK
    uuid appointment_id FK
    uuid slot_id FK
    uuid door_id FK
  }
  yard_event {
    bigint id PK
    uuid warehouse_id FK
    uuid equipment_id FK
  }
  yard_move {
    uuid id PK
    uuid warehouse_id FK
    uuid equipment_id FK
    uuid from_slot_id FK
    uuid from_door_id FK
    uuid to_slot_id FK
    uuid to_door_id FK
    uuid final_slot_id FK
    uuid final_door_id FK
  }
  yard_slot {
    uuid id PK
    uuid warehouse_id FK
    uuid area_id FK
  }
```

### `dock_door`

Puertas de andén del almacén.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `direction` | text | no | `'both'::text` |  |
| `refrigerated` | boolean | no | `false` |  |
| `blocked_at` | timestamp with time zone | yes |  |  |
| `blocked_reason` | text | yes |  |  |
| `blocked_by` | uuid | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `yard_area`

Áreas del patio (estacionamiento de remolques, espera).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `kind` | text | no |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `yard_equipment`

Remolques, cajas y tractos que están o estuvieron en el patio.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `kind` | text | no |  |  |
| `carrier_id` | uuid | yes |  | → `partner.id` |
| `number` | text | no |  |  |
| `load_state` | text | no |  |  |
| `refrigerated` | boolean | no | `false` |  |
| `status` | text | no | `'in_yard'::text` |  |
| `hold_reason` | text | yes |  |  |
| `appointment_id` | uuid | yes |  | → `dock_appointment.id` |
| `driver_name` | text | yes |  |  |
| `plate` | text | yes |  |  |
| `seal_arrival` | text | yes |  |  |
| `seal_current` | text | yes |  |  |
| `seal_departure` | text | yes |  |  |
| `load_reference` | text | yes |  |  |
| `load_status` | text | no | `'none'::text` |  |
| `slot_id` | uuid | yes |  | → `yard_slot.id` |
| `door_id` | uuid | yes |  | → `dock_door.id` |
| `arrived_at` | timestamp with time zone | no | `now()` |  |
| `departed_at` | timestamp with time zone | yes |  |  |
| `note` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `yard_event`

Bitácora del patio: entradas, salidas, sellos y movimientos. No se edita.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `equipment_id` | uuid | no |  | → `yard_equipment.id` |
| `kind` | text | no |  |  |
| `from_place` | text | yes |  |  |
| `to_place` | text | yes |  |  |
| `details` | jsonb | no | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `yard_move`

Movimientos de remolques pedidos al patiero (cajón, andén) y su confirmación.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `equipment_id` | uuid | no |  | → `yard_equipment.id` |
| `from_slot_id` | uuid | yes |  | → `yard_slot.id` |
| `from_door_id` | uuid | yes |  | → `dock_door.id` |
| `to_slot_id` | uuid | yes |  | → `yard_slot.id` |
| `to_door_id` | uuid | yes |  | → `dock_door.id` |
| `status` | text | no | `'open'::text` |  |
| `priority` | integer | no | `50` |  |
| `assigned_to` | uuid | yes |  |  |
| `started_at` | timestamp with time zone | yes |  |  |
| `finished_at` | timestamp with time zone | yes |  |  |
| `final_slot_id` | uuid | yes |  | → `yard_slot.id` |
| `final_door_id` | uuid | yes |  | → `dock_door.id` |
| `exception` | text | yes |  |  |
| `note` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `yard_slot`

Cajones del patio donde se estaciona un remolque.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `area_id` | uuid | no |  | → `yard_area.id` |
| `code` | text | no |  |  |
| `refrigerated` | boolean | no | `false` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

## Labor

```mermaid
erDiagram
  labor_indirect }o--|| app_user : "user_id"
  labor_indirect }o--|| warehouse : "warehouse_id"
  labor_standard }o--|| warehouse : "warehouse_id"
  labor_indirect {
    uuid id PK
    uuid warehouse_id FK
    uuid user_id FK
  }
  labor_standard {
    uuid id PK
    uuid warehouse_id FK
  }
```

### `labor_indirect`

Tiempo indirecto registrado por cada persona (juntas, limpieza, capacitación).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `user_id` | uuid | no |  | → `app_user.id` |
| `reason` | text | no |  |  |
| `started_at` | timestamp with time zone | no |  |  |
| `ended_at` | timestamp with time zone | yes |  |  |
| `note` | text | yes |  |  |
| `voided_at` | timestamp with time zone | yes |  |  |
| `void_reason` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `labor_standard`

Estándares de tiempo por tipo de tarea y almacén (solo uno vigente a la vez).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `task_kind` | text | no |  |  |
| `fixed_seconds` | numeric | no |  |  |
| `per_unit_seconds` | numeric | no | `0` |  |
| `per_location_seconds` | numeric | no | `0` |  |
| `valid_from` | timestamp with time zone | no | `now()` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `note` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

## Inventory control

```mermaid
erDiagram
  adjust_reason }o--o| warehouse : "warehouse_id"
  count_plan_location }o--|| count_plan : "plan_id"
  count_plan_location }o--|| location : "location_id"
  count_program }o--|| warehouse : "warehouse_id"
  count_program_run }o--o| count_plan : "plan_id"
  count_program_run }o--|| count_program : "program_id"
  inventory_hold }o--o| item : "item_id"
  inventory_hold }o--o| location : "location_id"
  inventory_hold }o--o| lot : "lot_id"
  inventory_hold }o--o| owner : "owner_id"
  inventory_hold }o--o| warehouse : "warehouse_id"
  transfer_line }o--o| lot : "lot_id"
  transfer_line }o--|| item : "item_id"
  transfer_line }o--|| owner : "owner_id"
  transfer_line }o--|| transfer_order : "transfer_id"
  transfer_order }o--o| location : "transit_location_id"
  transfer_order }o--o| lpn : "transit_lpn_id"
  transfer_order }o--|| warehouse : "from_warehouse_id"
  transfer_order }o--|| warehouse : "to_warehouse_id"
  adjust_reason {
    uuid id PK
    uuid warehouse_id FK
  }
  count_plan_location {
    uuid id PK
    uuid plan_id FK
    uuid location_id FK
  }
  count_program {
    uuid id PK
    uuid warehouse_id FK
  }
  count_program_run {
    uuid id PK
    uuid program_id FK
    uuid plan_id FK
  }
  inventory_hold {
    uuid id PK
    uuid warehouse_id FK
    uuid lot_id FK
    uuid item_id FK
    uuid owner_id FK
    uuid location_id FK
  }
  transfer_line {
    uuid id PK
    uuid transfer_id FK
    uuid item_id FK
    uuid owner_id FK
    uuid lot_id FK
  }
  transfer_order {
    uuid id PK
    uuid from_warehouse_id FK
    uuid to_warehouse_id FK
    uuid transit_location_id FK
    uuid transit_lpn_id FK
  }
```

### `adjust_reason`

Motivos de ajuste de inventario y si exigen nota o aprobación.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | yes |  | → `warehouse.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `category` | text | no |  |  |
| `direction` | text | no | `'both'::text` |  |
| `requires_approval` | boolean | no | `false` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `count_plan_location`

Ubicaciones que cubre un plan de conteo.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `plan_id` | uuid | no |  | → `count_plan.id` |
| `location_id` | uuid | no |  | → `location.id` |

### `count_program`

Programas de conteo cíclico (ABC, por zona) que generan planes solos.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `name` | text | no |  |  |
| `a_days` | integer | no |  |  |
| `b_days` | integer | no |  |  |
| `c_days` | integer | no |  |  |
| `abc_window_days` | integer | no | `90` |  |
| `max_locations_per_day` | integer | yes |  |  |
| `blind` | boolean | no | `true` |  |
| `active` | boolean | no | `true` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `count_program_run`

Una corrida por programa y día: generar dos veces el mismo día no duplica.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `program_id` | uuid | no |  | → `count_program.id` |
| `run_date` | date | no |  |  |
| `plan_id` | uuid | yes |  | → `count_plan.id` |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `inventory_hold`

Retenciones de inventario (por lote, artículo o ubicación) con motivo y quién las liberó.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | yes |  | → `warehouse.id` |
| `kind` | text | no |  |  |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `item_id` | uuid | yes |  | → `item.id` |
| `owner_id` | uuid | yes |  | → `owner.id` |
| `location_id` | uuid | yes |  | → `location.id` |
| `reason_code` | text | no |  |  |
| `reason` | text | no |  |  |
| `placed_by` | uuid | no |  |  |
| `placed_at` | timestamp with time zone | no | `now()` |  |
| `released_by` | uuid | yes |  |  |
| `released_at` | timestamp with time zone | yes |  |  |
| `release_note` | text | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `transfer_line`

Líneas de un traspaso: artículo, cantidad enviada y recibida.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `transfer_id` | uuid | no |  | → `transfer_order.id` |
| `line_no` | integer | no |  |  |
| `item_id` | uuid | no |  | → `item.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `qty` | numeric | no |  |  |
| `shipped_qty` | numeric | no | `0` |  |
| `received_qty` | numeric | no | `0` |  |
| `damaged_qty` | numeric | no | `0` |  |
| `over_qty` | numeric | no | `0` |  |
| `short_qty` | numeric | no | `0` |  |
| `returned_qty` | numeric | no | `0` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `transfer_order`

Traspasos entre almacenes de la organización.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `number` | text | no |  |  |
| `from_warehouse_id` | uuid | no |  | → `warehouse.id` |
| `to_warehouse_id` | uuid | no |  | → `warehouse.id` |
| `status` | text | no | `'open'::text` |  |
| `transit_location_id` | uuid | yes |  | → `location.id` |
| `transit_lpn_id` | uuid | yes |  | → `lpn.id` |
| `note` | text | yes |  |  |
| `close_note` | text | yes |  |  |
| `shipped_at` | timestamp with time zone | yes |  |  |
| `closed_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

## Returns and RTV

```mermaid
erDiagram
  disposal }o--o| inventory_movement : "movement_id"
  disposal }o--o| lot : "lot_id"
  disposal }o--|| item : "item_id"
  disposal }o--|| location : "location_id"
  disposal }o--|| owner : "owner_id"
  disposal }o--|| warehouse : "warehouse_id"
  return_inspection }o--o| inventory_movement : "movement_id"
  return_inspection }o--o| location : "to_location_id"
  return_inspection }o--|| return_receipt_line : "receipt_line_id"
  return_receipt }o--|| location : "location_id"
  return_receipt }o--|| rma : "rma_id"
  return_receipt }o--|| warehouse : "warehouse_id"
  return_receipt_line }o--o| inventory_movement : "movement_id"
  return_receipt_line }o--o| lot : "lot_id"
  return_receipt_line }o--|| item : "item_id"
  return_receipt_line }o--|| location : "location_id"
  return_receipt_line }o--|| return_receipt : "return_receipt_id"
  return_receipt_line }o--|| rma : "rma_id"
  return_receipt_line }o--|| rma_line : "rma_line_id"
  rma }o--o| outbound_order : "order_id"
  rma }o--o| partner : "customer_id"
  rma }o--|| owner : "owner_id"
  rma }o--|| warehouse : "warehouse_id"
  rma_line }o--o| order_line : "order_line_id"
  rma_line }o--|| item : "item_id"
  rma_line }o--|| rma : "rma_id"
  rtv_line }o--o| lot : "lot_id"
  rtv_line }o--|| item : "item_id"
  rtv_line }o--|| rtv_order : "rtv_id"
  rtv_order }o--o| partner : "carrier_id"
  rtv_order }o--|| owner : "owner_id"
  rtv_order }o--|| partner : "supplier_id"
  rtv_order }o--|| warehouse : "warehouse_id"
  rtv_pick }o--o| inventory_movement : "movement_id"
  rtv_pick }o--o| lot : "lot_id"
  rtv_pick }o--|| item : "item_id"
  rtv_pick }o--|| location : "from_location_id"
  rtv_pick }o--|| location : "to_location_id"
  rtv_pick }o--|| rtv_line : "rtv_line_id"
  disposal {
    uuid id PK
    uuid warehouse_id FK
    uuid item_id FK
    uuid owner_id FK
    uuid lot_id FK
    uuid location_id FK
    bigint movement_id FK
  }
  return_inspection {
    uuid id PK
    uuid receipt_line_id FK
    uuid to_location_id FK
    bigint movement_id FK
  }
  return_receipt {
    uuid id PK
    uuid warehouse_id FK
    uuid rma_id FK
    uuid location_id FK
  }
  return_receipt_line {
    uuid id PK
    uuid return_receipt_id FK
    uuid rma_id FK
    uuid rma_line_id FK
    uuid item_id FK
    uuid lot_id FK
    uuid location_id FK
    bigint movement_id FK
  }
  rma {
    uuid id PK
    uuid warehouse_id FK
    uuid owner_id FK
    uuid order_id FK
    uuid customer_id FK
  }
  rma_line {
    uuid id PK
    uuid rma_id FK
    uuid item_id FK
    uuid order_line_id FK
  }
  rtv_line {
    uuid id PK
    uuid rtv_id FK
    uuid item_id FK
    uuid lot_id FK
  }
  rtv_order {
    uuid id PK
    uuid warehouse_id FK
    uuid owner_id FK
    uuid supplier_id FK
    uuid carrier_id FK
  }
  rtv_pick {
    uuid id PK
    uuid rtv_line_id FK
    uuid item_id FK
    uuid lot_id FK
    uuid from_location_id FK
    uuid to_location_id FK
    bigint movement_id FK
  }
```

### `disposal`

Destrucciones de inventario con su evidencia y aprobación.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `location_id` | uuid | no |  | → `location.id` |
| `stock_status` | text | no |  |  |
| `qty` | numeric | no |  |  |
| `method` | text | no |  |  |
| `witness` | text | no |  |  |
| `evidence_ref` | text | no |  |  |
| `reason` | text | no |  |  |
| `reference_kind` | text | yes |  |  |
| `reference_id` | uuid | yes |  |  |
| `movement_id` | bigint | yes |  | → `inventory_movement.id` |
| `approval_id` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `return_inspection`

Inspección de lo devuelto y su destino (reacomodar, reparar, destruir, regresar al proveedor).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `receipt_line_id` | uuid | no |  | → `return_receipt_line.id` |
| `qty` | numeric | no |  |  |
| `disposition` | text | no |  |  |
| `reason` | text | yes |  |  |
| `to_location_id` | uuid | yes |  | → `location.id` |
| `movement_id` | bigint | yes |  | → `inventory_movement.id` |
| `vas_task_id` | uuid | yes |  |  |
| `disposal_id` | uuid | yes |  |  |
| `approval_id` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `return_receipt`

Recepciones de devoluciones.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `rma_id` | uuid | no |  | → `rma.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `status` | text | no | `'open'::text` |  |
| `opened_by` | uuid | yes |  |  |
| `closed_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `return_receipt_line`

Lo recibido en una devolución, línea por línea.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `return_receipt_id` | uuid | no |  | → `return_receipt.id` |
| `rma_id` | uuid | no |  | → `rma.id` |
| `rma_line_id` | uuid | no |  | → `rma_line.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `location_id` | uuid | no |  | → `location.id` |
| `stock_status` | text | no |  |  |
| `condition` | text | no | `'good'::text` |  |
| `flags` | text[] | no | `'{}'::text[]` |  |
| `qty` | numeric | no |  |  |
| `inspected_qty` | numeric | no | `0` |  |
| `movement_id` | bigint | yes |  | → `inventory_movement.id` |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `rma`

Autorizaciones de devolución de clientes (RMA).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `rma_number` | text | no |  |  |
| `order_id` | uuid | yes |  | → `outbound_order.id` |
| `customer_id` | uuid | yes |  | → `partner.id` |
| `kind` | text | no | `'authorized'::text` |  |
| `status` | text | no | `'open'::text` |  |
| `reason` | text | no |  |  |
| `valid_until` | date | yes |  |  |
| `closed_at` | timestamp with time zone | yes |  |  |
| `close_reason` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `rma_line`

Líneas autorizadas de una devolución.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `rma_id` | uuid | no |  | → `rma.id` |
| `line_no` | integer | no |  |  |
| `item_id` | uuid | no |  | → `item.id` |
| `order_line_id` | uuid | yes |  | → `order_line.id` |
| `authorized_qty` | numeric | no |  |  |
| `received_qty` | numeric | no | `0` |  |
| `reason_code` | text | yes |  |  |
| `serial` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `rtv_line`

Líneas de una devolución al proveedor.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `rtv_id` | uuid | no |  | → `rtv_order.id` |
| `line_no` | integer | no |  |  |
| `item_id` | uuid | no |  | → `item.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `qty` | numeric | no |  |  |
| `picked_qty` | numeric | no | `0` |  |
| `shipped_qty` | numeric | no | `0` |  |
| `from_statuses` | text[] | no | `ARRAY['quarantine'::text, 'damaged'::text, 'hold'::text]` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `rtv_order`

Devoluciones al proveedor (RTV).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `rtv_number` | text | no |  |  |
| `supplier_id` | uuid | no |  | → `partner.id` |
| `vendor_auth` | text | yes |  |  |
| `reason` | text | no |  |  |
| `status` | text | no | `'open'::text` |  |
| `carrier_id` | uuid | yes |  | → `partner.id` |
| `tracking_number` | text | yes |  |  |
| `shipped_at` | timestamp with time zone | yes |  |  |
| `cancel_reason` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `rtv_pick`

Cada surtido de RTV: de dónde salió y a qué mesa de embarque fue.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `rtv_line_id` | uuid | no |  | → `rtv_line.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `from_location_id` | uuid | no |  | → `location.id` |
| `to_location_id` | uuid | no |  | → `location.id` |
| `stock_status` | text | no |  |  |
| `qty` | numeric | no |  |  |
| `movement_id` | bigint | yes |  | → `inventory_movement.id` |
| `status` | text | no | `'staged'::text` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

## Kits and VAS

```mermaid
erDiagram
  kit_bom }o--|| item : "kit_item_id"
  kit_bom }o--|| owner : "owner_id"
  kit_bom_line }o--|| item : "component_item_id"
  kit_bom_line }o--|| kit_bom : "bom_id"
  vas_task }o--o| item : "item_id"
  vas_task }o--o| location : "location_id"
  vas_task }o--o| lot : "lot_id"
  vas_task }o--o| order_line : "order_line_id"
  vas_task }o--o| outbound_order : "order_id"
  vas_task }o--|| owner : "owner_id"
  vas_task }o--|| warehouse : "warehouse_id"
  work_order }o--|| item : "kit_item_id"
  work_order }o--|| kit_bom : "bom_id"
  work_order }o--|| location : "station_location_id"
  work_order }o--|| owner : "owner_id"
  work_order }o--|| warehouse : "warehouse_id"
  work_order_component }o--|| item : "item_id"
  work_order_component }o--|| work_order : "work_order_id"
  kit_bom {
    uuid id PK
    uuid owner_id FK
    uuid kit_item_id FK
  }
  kit_bom_line {
    uuid id PK
    uuid bom_id FK
    uuid component_item_id FK
  }
  vas_task {
    uuid id PK
    uuid warehouse_id FK
    uuid owner_id FK
    uuid order_id FK
    uuid order_line_id FK
    uuid item_id FK
    uuid lot_id FK
    uuid location_id FK
  }
  work_order {
    uuid id PK
    uuid warehouse_id FK
    uuid owner_id FK
    uuid kit_item_id FK
    uuid bom_id FK
    uuid station_location_id FK
  }
  work_order_component {
    uuid id PK
    uuid work_order_id FK
    uuid item_id FK
  }
```

### `kit_bom`

Listas de materiales de kits (qué componentes lleva cada kit).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `kit_item_id` | uuid | no |  | → `item.id` |
| `version` | integer | no |  |  |
| `note` | text | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `kit_bom_line`

Componentes de una lista de materiales de kit.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `bom_id` | uuid | no |  | → `kit_bom.id` |
| `component_item_id` | uuid | no |  | → `item.id` |
| `qty_per` | numeric | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `vas_task`

Servicios de valor agregado (etiquetar, reempacar, armar exhibidor) y su avance.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `kind` | text | no |  |  |
| `instructions` | text | no |  |  |
| `order_id` | uuid | yes |  | → `outbound_order.id` |
| `order_line_id` | uuid | yes |  | → `order_line.id` |
| `reference_kind` | text | yes |  |  |
| `reference_id` | uuid | yes |  |  |
| `item_id` | uuid | yes |  | → `item.id` |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `serial` | text | yes |  |  |
| `location_id` | uuid | yes |  | → `location.id` |
| `qty` | numeric | no |  |  |
| `done_qty` | numeric | no | `0` |  |
| `status` | text | no | `'open'::text` |  |
| `assigned_to` | uuid | yes |  |  |
| `started_at` | timestamp with time zone | yes |  |  |
| `finished_at` | timestamp with time zone | yes |  |  |
| `outcome` | text | yes |  |  |
| `note` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `work_order`

Órdenes de trabajo para armar o desarmar kits.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `owner_id` | uuid | no |  | → `owner.id` |
| `wo_number` | text | no |  |  |
| `kind` | text | no |  |  |
| `kit_item_id` | uuid | no |  | → `item.id` |
| `bom_id` | uuid | no |  | → `kit_bom.id` |
| `station_location_id` | uuid | no |  | → `location.id` |
| `qty_planned` | numeric | no |  |  |
| `qty_done` | numeric | no | `0` |  |
| `status` | text | no | `'open'::text` |  |
| `cancel_reason` | text | yes |  |  |
| `finished_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `work_order_component`

Componentes apartados y consumidos por una orden de trabajo.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `work_order_id` | uuid | no |  | → `work_order.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `qty_per` | numeric | no |  |  |
| `required_qty` | numeric | no |  |  |
| `staged_qty` | numeric | no | `0` |  |
| `consumed_qty` | numeric | no | `0` |  |
| `returned_qty` | numeric | no | `0` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

## Containers

```mermaid
erDiagram
  lpn_event }o--o| location : "from_location_id"
  lpn_event }o--o| location : "to_location_id"
  lpn_event }o--o| lpn : "parent_lpn_id"
  lpn_event }o--|| lpn : "lpn_id"
  pallet_rule }o--o| carton_type : "carton_type_id"
  pallet_rule }o--|| partner : "partner_id"
  lpn_event {
    bigint id PK
    uuid lpn_id FK
    uuid from_location_id FK
    uuid to_location_id FK
    uuid parent_lpn_id FK
  }
  pallet_rule {
    uuid id PK
    uuid partner_id FK
    uuid carton_type_id FK
  }
```

### `lpn_event`

Historia de cada LPN (armar, anidar, mover, cerrar, desarmar). Es bitácora: no se edita.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `lpn_id` | uuid | no |  | → `lpn.id` |
| `event` | text | no |  |  |
| `from_location_id` | uuid | yes |  | → `location.id` |
| `to_location_id` | uuid | yes |  | → `location.id` |
| `parent_lpn_id` | uuid | yes |  | → `lpn.id` |
| `detail` | jsonb | no | `'{}'::jsonb` |  |
| `command_log_id` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `pallet_rule`

Límites de tarima que pide un cliente o un transportista (peso, altura, camas).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `partner_id` | uuid | no |  | → `partner.id` |
| `carton_type_id` | uuid | yes |  | → `carton_type.id` |
| `max_height_cm` | numeric | yes |  |  |
| `max_weight_kg` | numeric | yes |  |  |
| `allow_mixed_items` | boolean | no | `true` |  |
| `note` | text | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

## Storage rules

```mermaid
erDiagram
  aisle }o--o| zone : "zone_id"
  aisle }o--|| warehouse : "warehouse_id"
  item_family }o--o| item_family : "parent_id"
  rack }o--|| warehouse : "warehouse_id"
  rack }o--|| zone : "zone_id"
  rotation_override }o--o| lot : "expected_lot_id"
  rotation_override }o--o| lot : "lot_id"
  rotation_override }o--o| order_line : "order_line_id"
  rotation_override }o--|| item : "item_id"
  rotation_override }o--|| warehouse : "warehouse_id"
  storage_group_member }o--|| storage_group : "group_id"
  storage_group_restriction }o--|| storage_group : "group_id"
  storage_group_restriction }o--|| warehouse : "warehouse_id"
  storage_group_rule }o--o| warehouse : "warehouse_id"
  storage_group_rule }o--o| zone : "zone_id"
  storage_group_rule }o--|| storage_group : "group_a"
  storage_group_rule }o--|| storage_group : "group_b"
  aisle {
    uuid id PK
    uuid warehouse_id FK
    uuid zone_id FK
  }
  item_family {
    uuid id PK
    uuid parent_id FK
  }
  rack {
    uuid id PK
    uuid warehouse_id FK
    uuid zone_id FK
  }
  rotation_override {
    uuid id PK
    uuid warehouse_id FK
    uuid item_id FK
    uuid order_line_id FK
    uuid lot_id FK
    uuid expected_lot_id FK
  }
  storage_group {
    uuid id PK
  }
  storage_group_member {
    uuid id PK
    uuid group_id FK
  }
  storage_group_restriction {
    uuid id PK
    uuid warehouse_id FK
    uuid group_id FK
  }
  storage_group_rule {
    uuid id PK
    uuid group_a FK
    uuid group_b FK
    uuid warehouse_id FK
    uuid zone_id FK
  }
```

### `aisle`

Pasillos del almacén, con sus medidas, para reglas de segregación y el plano.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `zone_id` | uuid | yes |  | → `zone.id` |
| `code` | text | no |  |  |
| `width_m` | numeric | yes |  |  |
| `length_m` | numeric | yes |  |  |
| `equipment` | text | no | `'manual'::text` |  |
| `one_way` | boolean | no | `false` |  |
| `note` | text | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `item_family`

Familias de artículo (departamento, familia, subfamilia), otro nivel de la configuración multinivel.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `parent_id` | uuid | yes |  | → `item_family.id` |
| `level` | text | no |  |  |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `description` | text | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `rack`

Racks (estructuras) de un pasillo: medidas, niveles y datos de la placa del fabricante (carga por nivel, por bahía y por marco). Los usan las reglas de carga y de segregación.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `zone_id` | uuid | no |  | → `zone.id` |
| `aisle_code` | text | no |  |  |
| `code` | text | no |  |  |
| `rack_type` | text | no | `'selective'::text` |  |
| `height_cm` | numeric | no |  |  |
| `width_cm` | numeric | no |  |  |
| `depth_cm` | numeric | no |  |  |
| `levels` | integer | no |  |  |
| `positions_per_level` | integer | no | `1` |  |
| `level_load_kg` | numeric | yes |  | Carga por par de largueros (nivel), la misma para todos los niveles. level_loads_kg manda si se captura. |
| `bay_load_kg` | numeric | yes |  | Carga total de la bahía. |
| `level_heights_cm` | numeric[] | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
| `level_loads_kg` | numeric[] | yes |  | Carga por par de largueros de cada nivel, de abajo hacia arriba, según la placa. |
| `frame_load_kg` | numeric | yes |  | Carga que aguanta un marco según la placa. La bahía no pasa de este valor (así ningún marco, que comparte carga con la bahía vecina, se pasa). |
| `manufacturer` | text | yes |  |  |
| `plate_reference` | text | yes |  |  |

### `rotation_override`

Cada vez que se surtió o asignó un lote fuera de la rotación (FIFO/FEFO). Es bitácora.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `order_line_id` | uuid | yes |  | → `order_line.id` |
| `task_id` | uuid | yes |  |  |
| `lot_id` | uuid | yes |  | → `lot.id` |
| `expected_lot_id` | uuid | yes |  | → `lot.id` |
| `strategy` | text | no |  |  |
| `reason` | text | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `storage_group`

Grupos de almacenaje (por ejemplo inflamables o alimentos) para segregar inventario.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `category` | text | no | `'other'::text` |  |
| `description` | text | yes |  |  |
| `preferred_zone_codes` | text[] | no | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `storage_group_member`

Qué artículos, clases o familias pertenecen a cada grupo de almacenaje.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `group_id` | uuid | no |  | → `storage_group.id` |
| `target_kind` | text | no |  |  |
| `target_id` | uuid | no |  |  |
| `mode` | text | no | `'include'::text` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `storage_group_restriction`

Qué grupos acepta (lista blanca) o rechaza (lista negra) una zona o ubicación.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `target_kind` | text | no |  |  |
| `target_id` | uuid | no |  |  |
| `group_id` | uuid | no |  | → `storage_group.id` |
| `mode` | text | no |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `storage_group_rule`

Reglas entre dos grupos: no en la misma ubicación, pasillo o zona, o uno nunca encima del otro.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `group_a` | uuid | no |  | → `storage_group.id` |
| `group_b` | uuid | no |  | → `storage_group.id` |
| `separation` | text | no |  |  |
| `warehouse_id` | uuid | yes |  | → `warehouse.id` |
| `zone_id` | uuid | yes |  | → `zone.id` |
| `note` | text | yes |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

## Custom rules

```mermaid
erDiagram
  custom_rule_event }o--o| custom_rule : "rule_id"
  custom_rule_version }o--|| custom_rule : "rule_id"
  custom_rule {
    uuid id PK
  }
  custom_rule_event {
    bigint id PK
    uuid rule_id FK
  }
  custom_rule_version {
    uuid id PK
    uuid rule_id FK
  }
```

### `custom_rule`

Reglas propias (sin programar) enganchadas a un punto de un comando.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `description` | text | no | `''::text` |  |
| `hook` | text | no |  |  |
| `status` | text | no | `'draft'::text` |  |
| `priority` | integer | no | `100` |  |
| `on_error` | text | no | `'ignore'::text` |  |
| `scope_kind` | text | no | `'org'::text` |  |
| `scope_id` | uuid | yes |  |  |
| `scope_code` | text | yes |  |  |
| `definition` | jsonb | no |  |  |
| `version` | integer | no | `1` |  |
| `template` | text | yes |  |  |
| `activated_at` | timestamp with time zone | yes |  |  |
| `activated_by` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `custom_rule_event`

Bitácora de cada vez que una regla propia actuó (bloqueó, avisó, pidió aprobación...).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `rule_id` | uuid | yes |  | → `custom_rule.id` |
| `rule_code` | text | no |  |  |
| `rule_version` | integer | no |  |  |
| `hook` | text | no |  |  |
| `outcome` | text | no |  |  |
| `message` | text | yes |  |  |
| `command_name` | text | yes |  |  |
| `command_log_id` | uuid | yes |  |  |
| `detail` | jsonb | no | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `custom_rule_version`

Versiones publicadas de cada regla propia; nunca se editan, se publica otra.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `rule_id` | uuid | no |  | → `custom_rule.id` |
| `version` | integer | no |  |  |
| `name` | text | no |  |  |
| `description` | text | no | `''::text` |  |
| `priority` | integer | no |  |  |
| `on_error` | text | no |  |  |
| `scope_kind` | text | no |  |  |
| `scope_id` | uuid | yes |  |  |
| `scope_code` | text | yes |  |  |
| `definition` | jsonb | no |  |  |
| `note` | text | yes |  |  |
| `reverted_from` | integer | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

## Administration

```mermaid
erDiagram
  custom_field_value }o--o| owner : "owner_id"
  custom_field_value }o--|| custom_field : "field_id"
  item_warehouse }o--|| item : "item_id"
  item_warehouse }o--|| warehouse : "warehouse_id"
  view_pref }o--o| app_user : "user_id"
  view_pref }o--o| role : "role_id"
  custom_field {
    uuid id PK
  }
  custom_field_value {
    uuid id PK
    uuid field_id FK
    uuid owner_id FK
  }
  item_warehouse {
    uuid id PK
    uuid item_id FK
    uuid warehouse_id FK
  }
  report_def {
    uuid id PK
  }
  view_pref {
    uuid id PK
    uuid user_id FK
    uuid role_id FK
  }
```

### `custom_field`

Campos personalizados definidos por la organización para una entidad (artículo, ubicación, pedido...).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `entity` | text | no |  |  |
| `code` | text | no |  |  |
| `label` | text | no |  |  |
| `data_type` | text | no |  |  |
| `required` | boolean | no | `false` |  |
| `options` | text[] | no | `'{}'::text[]` |  |
| `min_value` | numeric | yes |  |  |
| `max_value` | numeric | yes |  |  |
| `max_length` | integer | yes |  |  |
| `help` | text | yes |  |  |
| `sort_order` | integer | no | `0` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `custom_field_value`

Valores capturados de los campos personalizados.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `field_id` | uuid | no |  | → `custom_field.id` |
| `entity` | text | no |  |  |
| `entity_id` | uuid | no |  |  |
| `owner_id` | uuid | yes |  | → `owner.id` |
| `value` | jsonb | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `item_warehouse`

Perfil del artículo en un almacén: nivel de ajuste artículo-almacén.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `item_id` | uuid | no |  | → `item.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |

### `report_def`

Reportes guardados por la organización, sin SQL a mano.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `name` | text | no |  |  |
| `description` | text | yes |  |  |
| `source` | text | no |  |  |
| `definition` | jsonb | no |  |  |
| `shared_roles` | text[] | no | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `view_pref`

Vistas personalizadas de las tablas de la app (columnas, filtros, orden) por usuario o por rol.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `view_key` | text | no |  |  |
| `user_id` | uuid | yes |  | → `app_user.id` |
| `role_id` | uuid | yes |  | → `role.id` |
| `name` | text | no |  |  |
| `is_default` | boolean | no | `false` |  |
| `config` | jsonb | no |  |  |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

## External devices

```mermaid
erDiagram
  device }o--o| app_user : "assigned_user_id"
  device }o--o| device : "gateway_id"
  device }o--o| location : "station_location_id"
  device }o--|| warehouse : "warehouse_id"
  device_command }o--|| device : "device_id"
  device_exception }o--o| device : "device_id"
  device_exception }o--|| warehouse : "warehouse_id"
  device_input }o--|| app_user : "user_id"
  device_input }o--|| device : "device_id"
  device_journal }o--o| device : "device_id"
  device_presence |o--|| device : "device_id"
  device {
    uuid id PK
    uuid warehouse_id FK
    uuid assigned_user_id FK
    uuid station_location_id FK
    uuid gateway_id FK
  }
  device_command {
    uuid id PK
    uuid device_id FK
  }
  device_exception {
    uuid id PK
    uuid warehouse_id FK
    uuid device_id FK
  }
  device_input {
    bigint id PK
    uuid user_id FK
    uuid device_id FK
  }
  device_journal {
    bigint id PK
    uuid device_id FK
  }
  device_presence {
    uuid device_id PK, FK
  }
```

### `device`

Equipos externos registrados (escáneres, impresoras, básculas, RFID, bandas, voz, luces, robots) con el hash de su token.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `code` | text | no |  |  |
| `name` | text | no |  |  |
| `kind` | text | no |  |  |
| `protocol` | text | no |  |  |
| `config` | jsonb | no | `'{}'::jsonb` |  |
| `token_hash` | text | no |  |  |
| `prev_token_hash` | text | yes |  |  |
| `prev_token_valid_until` | timestamp with time zone | yes |  |  |
| `status` | text | no | `'active'::text` |  |
| `assigned_user_id` | uuid | yes |  | → `app_user.id` |
| `station_location_id` | uuid | yes |  | → `location.id` |
| `gateway_id` | uuid | yes |  | → `device.id` |
| `archived_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

### `device_command`

Órdenes del WMS para un equipo (imprimir, desviar, prender luz...) y su confirmación.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no |  | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `device_id` | uuid | no |  | → `device.id` |
| `type` | text | no |  |  |
| `body` | jsonb | no |  |  |
| `status` | text | no | `'queued'::text` |  |
| `attempts` | integer | no | `0` |  |
| `reference` | jsonb | no | `'{}'::jsonb` |  |
| `command_log_id` | uuid | yes |  |  |
| `expires_at` | timestamp with time zone | no |  |  |
| `sent_at` | timestamp with time zone | yes |  |  |
| `done_at` | timestamp with time zone | yes |  |  |
| `result_ok` | boolean | yes |  |  |
| `result_reason` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `device_exception`

Excepciones de equipos que una persona debe atender.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `device_id` | uuid | yes |  | → `device.id` |
| `kind` | text | no |  |  |
| `message` | text | no |  |  |
| `detail` | jsonb | no | `'{}'::jsonb` |  |
| `status` | text | no | `'open'::text` |  |
| `resolution` | text | yes |  |  |
| `resolved_at` | timestamp with time zone | yes |  |  |
| `resolved_by` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

### `device_input`

Lecturas de un equipo para la pistola de un usuario (escaneo, peso, RFID).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `user_id` | uuid | no |  | → `app_user.id` |
| `device_id` | uuid | no |  | → `device.id` |
| `kind` | text | no |  |  |
| `data` | jsonb | no |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `device_journal`

Bitácora de lo que entra y sale de cada equipo (eventos, órdenes, confirmaciones).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | bigint | no | `identity (automatic)` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `device_id` | uuid | yes |  | → `device.id` |
| `direction` | text | no |  |  |
| `kind` | text | no |  |  |
| `message_id` | uuid | yes |  |  |
| `status` | text | no |  |  |
| `detail` | jsonb | no | `'{}'::jsonb` |  |
| `command_log_id` | uuid | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `device_presence`

Última señal de vida de cada equipo y su última lectura de peso.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `device_id` | uuid | no |  | primary key; → `device.id` |
| `org_id` | uuid | no |  | → `organization.id` |
| `last_seen_at` | timestamp with time zone | no | `now()` |  |
| `last_ip` | text | yes |  |  |
| `info` | jsonb | no | `'{}'::jsonb` |  |
| `weight_grams` | numeric | yes |  |  |
| `weight_stable` | boolean | yes |  |  |
| `weight_at` | timestamp with time zone | yes |  |  |

## observabilidad

```mermaid
erDiagram
  error_group {
    uuid id PK
  }
```

### `error_group`

Errores agrupados por huella (mismo error en el mismo lugar): conteo, primera y última vez y códigos de rastreo de ejemplo. Lo leen la pantalla Errores y view.errors.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | yes |  | → `organization.id` |
| `fingerprint` | text | no |  |  |
| `source` | text | no |  |  |
| `level` | text | no |  |  |
| `code` | text | no |  |  |
| `where_at` | text | no | `''::text` |  |
| `message` | text | no |  |  |
| `stack` | text | yes |  |  |
| `count` | bigint | no | `1` |  |
| `first_seen_at` | timestamp with time zone | no | `now()` |  |
| `last_seen_at` | timestamp with time zone | no | `now()` |  |
| `last_trace_id` | text | yes |  |  |
| `trace_ids` | text[] | no | `'{}'::text[]` |  |
| `last_user_id` | uuid | yes |  |  |
| `release` | text | yes |  |  |
| `resolved_at` | timestamp with time zone | yes |  |  |
| `resolved_by` | uuid | yes |  |  |
| `resolve_note` | text | yes |  |  |

## chatbot

```mermaid
erDiagram
  ai_user_choice }o--|| app_user : "user_id"
  ai_chat_log {
    uuid id PK
  }
  ai_user_choice {
    uuid org_id PK
    uuid user_id PK, FK
  }
```

### `ai_chat_log`

Bitácora del asistente (chatbot): preguntas, herramientas usadas, propuestas, confirmaciones, resultados, bloqueos y traceId. Solo se agrega.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `session_id` | uuid | no |  |  |
| `parent_id` | uuid | yes |  |  |
| `actor_kind` | text | no |  |  |
| `actor_id` | uuid | yes |  |  |
| `kind` | text | no |  |  |
| `intent` | text | yes |  |  |
| `message` | text | yes |  |  |
| `tools` | jsonb | no | `'[]'::jsonb` |  |
| `proposal` | jsonb | yes |  |  |
| `confirmation` | jsonb | yes |  |  |
| `result` | jsonb | yes |  |  |
| `status` | text | no |  |  |
| `provider` | text | yes |  |  |
| `model` | text | yes |  |  |
| `sent_external` | boolean | no | `false` |  |
| `trace_id` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |

### `ai_user_choice`

Proveedor y modelo de IA que eligió una persona, si su organización lo permite.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `org_id` | uuid | no |  | primary key; → `organization.id` |
| `user_id` | uuid | no |  | primary key; → `app_user.id` |
| `provider` | text | yes |  |  |
| `model` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `row_version` | integer | no | `1` |  |

## disenador flujos

```mermaid
erDiagram
  design_version }o--o| warehouse : "warehouse_id"
  design_version {
    uuid id PK
    uuid warehouse_id FK
  }
```

### `design_version`

Versiones de lo que se diseña desde pantalla: flujos de la pistola, comandos compuestos (macros), textos de comandos y procesos del sistema. Cada guardado es una versión nueva; solo cambia su estado (borrador, publicada, retirada).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | yes |  | → `warehouse.id`; Vacío = toda la organización; lleno = solo ese almacén (manda sobre el de la organización). |
| `kind` | text | no |  | flow, macro, command_text o process. |
| `key` | text | no |  | Id del flujo, código de la macro, nombre del comando o id del proceso (recepcion, acomodo, conteo_ciclico, surtido_embarque, reabasto, devoluciones, traspasos, integraciones). |
| `version` | integer | no |  |  |
| `status` | text | no | `'draft'::text` |  |
| `definition` | jsonb | no |  | Lo diseñado. No se cambia después de guardarse. |
| `problems` | jsonb | no | `'[]'::jsonb` |  |
| `doc_md` | text | yes |  | Documentación generada al publicar (Markdown con diagrama Mermaid). |
| `note` | text | yes |  |  |
| `based_on` | integer | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `published_at` | timestamp with time zone | yes |  |  |
| `published_by` | uuid | yes |  |  |
| `retired_at` | timestamp with time zone | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |

## normas seguridad ubicacion

```mermaid
erDiagram
  location_safety_exception }o--o| item : "item_id"
  location_safety_exception }o--|| location : "location_id"
  location_safety_exception }o--|| warehouse : "warehouse_id"
  location_safety_exception {
    uuid id PK
    uuid warehouse_id FK
    uuid location_id FK
    uuid item_id FK
  }
```

### `location_safety_exception`

Excepciones a una norma de seguridad de ubicación (pesados arriba, alto de estiba, datos faltantes) autorizadas por un supervisor con motivo. Cada uso queda en la auditoría; nada se borra.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | primary key |
| `org_id` | uuid | no |  | → `organization.id` |
| `warehouse_id` | uuid | no |  | → `warehouse.id` |
| `location_id` | uuid | no |  | → `location.id` |
| `rule` | text | no |  | Norma que se salta: heavy_height, heavy_level, load_height o safety_data_missing. |
| `item_id` | uuid | yes |  | → `item.id`; Vacío = cualquier artículo en esa ubicación. |
| `reason` | text | no |  |  |
| `max_uses` | integer | no | `1` |  |
| `used_count` | integer | no | `0` | Veces que ya se usó (no pasa de max_uses). |
| `expires_at` | timestamp with time zone | no |  |  |
| `revoked_at` | timestamp with time zone | yes |  |  |
| `revoked_by` | uuid | yes |  |  |
| `revoke_reason` | text | yes |  |  |
| `created_at` | timestamp with time zone | no | `now()` |  |
| `created_by` | uuid | yes |  |  |
| `updated_at` | timestamp with time zone | no | `now()` |  |
| `updated_by` | uuid | yes |  |  |
| `row_version` | integer | no | `1` |  |
