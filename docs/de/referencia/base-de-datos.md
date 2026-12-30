# Datenbank

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (die Migrationen aus `apps/server/src/db/migrations`, gelesen aus dem Katalog einer frisch migrierten Datenbank) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

Schema `wms`: 130 Tabellen. Alle haben `org_id` (Organisation), und die zeilenbasierte Sicherheit (RLS) trennt eine Organisation von der anderen; die mit `owner_id` werden zusätzlich nach Mandant getrennt. Die App kann keine Tabellen löschen oder leeren (ihre Rolle hat weder DELETE noch TRUNCATE): Nichts wird gelöscht, es wird archiviert (`archived_at`). Der Bestand ändert sich nur durch unveränderliche Bewegungen (`inventory_movement`), die den Saldo aktualisieren (`inventory_balance`). Mehr im [technischen Handbuch, 6](../../manuales/tecnico/estandar.md#6-datos-aislamiento-sin-borrados-movimientos-y-saldo).

Die Beschreibung jeder Tabelle stammt aus ihrem `COMMENT ON TABLE`. Bei einer neuen Tabelle füge es in derselben Migration hinzu. In den Diagrammen werden `org_id` und die Spalten `*_by` (wer etwas angelegt oder geändert hat) nicht gezeichnet, damit sie lesbar bleiben.

Die Beschreibungen der Tabellen und Spalten sind Kommentare der Datenbank und stehen auf Spanisch.

## Bereiche

- [Kern: Organisation, Lager, Artikel und Bestand](#kern-organisation-lager-artikel-und-bestand) (17)
- [Kern: Benutzer, Sicherheit und Protokolle](#kern-benutzer-sicherheit-und-protokolle) (15)
- [Eingänge](#eingänge) (6)
- [Zählungen und Nachschub](#zählungen-und-nachschub) (3)
- [Warenausgang und Packen](#warenausgang-und-packen) (12)
- [Integrationen und Massenimport](#integrationen-und-massenimport) (8)
- [Tore und 3PL-Abrechnung](#tore-und-3pl-abrechnung) (4)
- [Lagerplätze und Artikel](#lagerplätze-und-artikel) (3)
- [Lkw-Beladung](#lkw-beladung) (4)
- [Hof](#hof) (6)
- [Personalleistung](#personalleistung) (2)
- [Bestandskontrolle](#bestandskontrolle) (7)
- [Retouren und RTV](#retouren-und-rtv) (9)
- [Sets und VAS](#sets-und-vas) (5)
- [Ladeeinheiten](#ladeeinheiten) (2)
- [Lagerregeln](#lagerregeln) (8)
- [Eigene Regeln](#eigene-regeln) (3)
- [Administration](#administration) (5)
- [Externe Geräte](#externe-geräte) (6)
- [observabilidad](#observabilidad) (1)
- [chatbot](#chatbot) (2)
- [disenador flujos](#disenador-flujos) (1)
- [normas seguridad ubicacion](#normas-seguridad-ubicacion) (1)

## Kern: Organisation, Lager, Artikel und Bestand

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `lpn_id` | uuid | ja |  | → `lpn.id` |
| `status` | text | nein | `'available'::text` |  |
| `qty` | numeric | nein | `0` |  |
| `allocated_qty` | numeric | nein | `0` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |

### `inventory_movement`

Movimientos de inventario inmutables: la fuente de verdad de la que sale el saldo.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `movement_type` | text | nein |  |  |
| `category` | text | nein | `'operational'::text` |  |
| `item_id` | uuid | nein |  | → `item.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `from_location_id` | uuid | ja |  | → `location.id` |
| `from_lpn_id` | uuid | ja |  | → `lpn.id` |
| `from_status` | text | ja |  |  |
| `to_location_id` | uuid | ja |  | → `location.id` |
| `to_lpn_id` | uuid | ja |  | → `lpn.id` |
| `to_status` | text | ja |  |  |
| `qty` | numeric | nein |  |  |
| `reason_code` | text | ja |  |  |
| `note` | text | ja |  |  |
| `corrects_movement_id` | bigint | ja |  | → `inventory_movement.id` |
| `reference_kind` | text | ja |  |  |
| `reference_id` | uuid | ja |  |  |
| `command_log_id` | uuid | ja |  |  |
| `import_batch_id` | uuid | ja |  |  |
| `source_message_id` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `actual_weight_kg` | numeric | ja |  |  |

### `item`

Catálogo de artículos (SKU) de cada dueño, con su control de lote, serie y caducidad.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `item_class_id` | uuid | ja |  | → `item_class.id` |
| `sku` | text | nein |  |  |
| `description` | text | nein |  |  |
| `base_uom` | text | nein | `'PZA'::text` |  |
| `lot_controlled` | boolean | nein | `false` |  |
| `serial_controlled` | boolean | nein | `false` |  |
| `expiry_controlled` | boolean | nein | `false` |  |
| `weight_kg` | numeric | ja |  |  |
| `attributes` | jsonb | nein | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
| `temperature_class` | text | nein | `'ambient'::text` |  |
| `hazard_class` | text | ja |  |  |
| `controlled` | boolean | nein | `false` |  |
| `catch_weight` | boolean | nein | `false` |  |
| `length_cm` | numeric | ja |  |  |
| `width_cm` | numeric | ja |  |  |
| `height_cm` | numeric | ja |  |  |
| `fragile` | boolean | nein | `false` |  |
| `ship_alone` | boolean | nein | `false` |  |
| `item_family_id` | uuid | ja |  | → `item_family.id` |

### `item_barcode`

Códigos de barras de un artículo y la unidad que representa cada uno.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `barcode` | text | nein |  |  |
| `uom` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `item_class`

Clases de artículo (jerarquía), un nivel de la configuración multinivel.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `parent_id` | uuid | ja |  | → `item_class.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `item_uom`

Unidades de medida de un artículo (pieza, caja, tarima) y su factor de conversión.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `uom` | text | nein |  |  |
| `factor` | numeric | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `level` | text | ja |  |  |
| `length_cm` | numeric | ja |  |  |
| `width_cm` | numeric | ja |  |  |
| `height_cm` | numeric | ja |  |  |
| `weight_kg` | numeric | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `ti` | integer | ja |  |  |
| `hi` | integer | ja |  |  |
| `stack_limit` | integer | ja |  |  |
| `this_side_up` | boolean | nein | `false` |  |

### `location`

Ubicaciones físicas donde vive el inventario, con su zona, tipo, orden de recorrido y estado.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `zone_id` | uuid | nein |  | → `zone.id` |
| `location_type_id` | uuid | ja |  | → `location_type.id` |
| `code` | text | nein |  |  |
| `role` | text | nein | `'storage'::text` |  |
| `pick_sequence` | integer | nein | `0` |  |
| `max_units` | numeric | ja |  |  |
| `max_weight_kg` | numeric | ja |  |  |
| `allow_mixed_items` | boolean | nein | `true` |  |
| `allow_mixed_lots` | boolean | nein | `true` |  |
| `attributes` | jsonb | nein | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
| `aisle` | text | ja |  |  |
| `bay` | text | ja |  |  |
| `level` | text | ja |  |  |
| `position` | text | ja |  |  |
| `putaway_sequence` | integer | nein | `0` |  |
| `kind` | text | nein | `'shelf'::text` |  |
| `height_cm` | numeric | ja |  |  |
| `width_cm` | numeric | ja |  |  |
| `depth_cm` | numeric | ja |  |  |
| `max_volume_m3` | numeric | ja |  |  |
| `capacity_uom` | text | ja |  |  |
| `capacity_uom_qty` | numeric | ja |  |  |
| `temperature_class` | text | nein | `'ambient'::text` |  |
| `controlled` | boolean | nein | `false` |  |
| `hazmat_approved` | boolean | nein | `false` |  |
| `allow_mixed_owners` | boolean | nein | `true` |  |
| `allow_mixed_expiry` | boolean | nein | `true` |  |
| `parent_location_id` | uuid | ja |  | → `location.id` |
| `rack_id` | uuid | ja |  | → `rack.id` |
| `floor_height_cm` | numeric | ja |  |  |

### `location_type`

Tipos de ubicación con su capacidad y medidas (rack selectivo, piso, entrepaño...).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `lot`

Lotes de un artículo con caducidad y estado.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `lot_code` | text | nein |  |  |
| `expiry_date` | date | ja |  |  |
| `manufactured_on` | date | ja |  |  |
| `on_hold` | boolean | nein | `false` |  |
| `hold_reason` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `lpn`

Contenedores con matrícula (LPN): tarimas, cajas y contenedores anidados.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `code` | text | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `parent_lpn_id` | uuid | ja |  | → `lpn.id` |
| `carton_type_id` | uuid | ja |  | → `carton_type.id` |
| `kind` | text | nein | `'pallet'::text` |  |
| `status` | text | nein | `'active'::text` |  |
| `location_id` | uuid | ja |  | → `location.id` |
| `weight_kg` | numeric | ja |  |  |
| `height_cm` | numeric | ja |  |  |
| `is_sscc` | boolean | nein | `false` |  |
| `closed_at` | timestamp with time zone | ja |  |  |
| `closed_by` | uuid | ja |  |  |
| `void_reason` | text | ja |  |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `epc` | text | ja |  |  |

### `organization`

Cada empresa que usa la instalación. Todas las tablas llevan org_id y la seguridad por filas (RLS) separa una de otra.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | ja | `berechnet: id` |  |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `owner`

Dueños del inventario (el propio almacén o los clientes de un 3PL o de una plaza comercial).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `partner`

Socios de negocio: proveedores, clientes y transportistas.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `kind` | text | nein |  |  |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `contact` | jsonb | nein | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `setting`

Valores de la configuración multinivel: llave, nivel (organización, almacén, zona, artículo...) y valor.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `scope_kind` | text | nein |  |  |
| `scope_id` | uuid | ja |  |  |
| `key` | text | nein |  |  |
| `value` | jsonb | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
| `archived_at` | timestamp with time zone | ja |  |  |

### `task`

Tareas de piso (acomodo, surtido, reabasto, conteo, movimiento) con su estado y quién las tomó.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `kind` | text | nein |  |  |
| `status` | text | nein | `'open'::text` |  |
| `priority` | integer | nein | `50` |  |
| `assigned_to` | uuid | ja |  |  |
| `group_id` | uuid | ja |  |  |
| `reference_kind` | text | ja |  |  |
| `reference_id` | uuid | ja |  |  |
| `item_id` | uuid | ja |  | → `item.id` |
| `owner_id` | uuid | ja |  | → `owner.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `from_location_id` | uuid | ja |  | → `location.id` |
| `to_location_id` | uuid | ja |  | → `location.id` |
| `qty` | numeric | ja |  |  |
| `done_qty` | numeric | nein | `0` |  |
| `payload` | jsonb | nein | `'{}'::jsonb` |  |
| `sequence` | integer | nein | `0` |  |
| `started_at` | timestamp with time zone | ja |  |  |
| `finished_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `warehouse`

Almacenes o CEDIS de la organización.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `timezone` | text | nein | `'America/Mexico_City'::text` |  |
| `address` | jsonb | nein | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
| `length_m` | numeric | ja |  |  |
| `width_m` | numeric | ja |  |  |
| `clear_height_m` | numeric | ja |  |  |
| `usable_area_m2` | numeric | ja |  |  |
| `floor_load_kg_m2` | numeric | ja |  |  |

### `zone`

Zonas de un almacén (recepción, rack, piso, embarque, frío...).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `kind` | text | nein | `'storage'::text` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

## Kern: Benutzer, Sicherheit und Protokolle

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `name` | text | nein |  |  |
| `prefix` | text | nein |  |  |
| `key_hash` | text | nein |  |  |
| `permissions` | text[] | nein | `'{}'::text[]` |  |
| `warehouse_id` | uuid | ja |  | → `warehouse.id` |
| `expires_at` | timestamp with time zone | ja |  |  |
| `revoked_at` | timestamp with time zone | ja |  |  |
| `last_used_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `app_user`

Usuarios que entran a la app, con contraseña cifrada (hash) y MFA opcional.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `username` | text | nein |  |  |
| `display_name` | text | nein |  |  |
| `password_hash` | text | nein |  |  |
| `mfa_secret` | text | ja |  |  |
| `mfa_enabled` | boolean | nein | `false` |  |
| `locale` | text | ja |  | Idioma que eligió la persona (o que le fijó administración): es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT o de. NULL = sigue el idioma por defecto de la plataforma. |
| `failed_logins` | integer | nein | `0` |  |
| `locked_until` | timestamp with time zone | ja |  |  |
| `frozen_at` | timestamp with time zone | ja |  |  |
| `frozen_reason` | text | ja |  |  |
| `must_change_password` | boolean | nein | `false` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
| `mfa_last_step` | bigint | ja |  |  |
| `a11y_prefs` | jsonb | nein | `'{}'::jsonb` | Preferencias de accesibilidad de la persona (contraste, letra, sonido, vibración, voz, aviso de sesión). Ver docs/manuales/accesibilidad.md. |
| `locale_locked` | boolean | nein | `false` | true = administración fijó el idioma de esta persona y ella no lo puede cambiar. |

### `approval_request`

Solicitudes de aprobación de una segunda persona y su decisión.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | ja |  | → `warehouse.id` |
| `command_name` | text | nein |  |  |
| `payload` | jsonb | nein |  |  |
| `reason` | text | nein |  |  |
| `impact` | jsonb | nein | `'{}'::jsonb` |  |
| `status` | text | nein | `'pending'::text` |  |
| `requested_by` | uuid | nein |  |  |
| `requested_at` | timestamp with time zone | nein | `now()` |  |
| `decided_by` | uuid | ja |  |  |
| `decided_at` | timestamp with time zone | ja |  |  |
| `decision_note` | text | ja |  |  |
| `result` | jsonb | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `audit_chain_head`

Último eslabón de la cadena de auditoría (una sola fila), para sellar el siguiente.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | integer | nein |  | Primärschlüssel |
| `last_seq` | bigint | nein | `0` |  |
| `last_hash` | text | nein | `''::text` |  |

### `audit_log`

Auditoría encadenada con hash: cada cambio con antes y después. No se edita ni se borra.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `occurred_at` | timestamp with time zone | nein | `clock_timestamp()` |  |
| `actor_kind` | text | nein |  |  |
| `actor_id` | uuid | ja |  |  |
| `command_log_id` | uuid | ja |  |  |
| `action` | text | nein |  |  |
| `entity` | text | ja |  |  |
| `entity_id` | text | ja |  |  |
| `before` | jsonb | ja |  |  |
| `after` | jsonb | ja |  |  |
| `seal_seq` | bigint | ja |  |  |
| `prev_hash` | text | ja |  |  |
| `hash` | text | ja |  |  |

### `command_failure`

Comandos que fallaron; se guardan aparte para no bloquear reintentos.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | ja |  | → `organization.id` |
| `command_name` | text | nein |  |  |
| `idempotency_key` | text | ja |  |  |
| `actor_kind` | text | ja |  |  |
| `actor_id` | uuid | ja |  |  |
| `payload` | jsonb | ja |  |  |
| `error_code` | text | nein |  |  |
| `error_message` | text | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `trace_id` | text | ja | `wms.current_trace_id()` | Código de rastreo del comando que falló. |

### `command_log`

Cada comando ejecutado: quién, entrada, resultado y llave de idempotencia.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `command_name` | text | nein |  |  |
| `layer` | text | nein |  |  |
| `idempotency_key` | text | nein |  |  |
| `actor_kind` | text | nein |  |  |
| `actor_id` | uuid | ja |  |  |
| `proposed_by_ai` | boolean | nein | `false` |  |
| `approval_id` | uuid | ja |  | → `approval_request.id` |
| `source_message_id` | uuid | ja |  |  |
| `import_batch_id` | uuid | ja |  |  |
| `payload` | jsonb | nein |  |  |
| `status` | text | nein | `'running'::text` |  |
| `result` | jsonb | ja |  |  |
| `started_at` | timestamp with time zone | nein | `now()` |  |
| `finished_at` | timestamp with time zone | ja |  |  |
| `trace_id` | text | ja | `wms.current_trace_id()` | Código de rastreo de la petición o trabajo que ejecutó el comando (encabezado x-trace-id). |

### `job`

Cola de trabajos en segundo plano dentro de Postgres (FOR UPDATE SKIP LOCKED).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | ja |  | → `organization.id` |
| `kind` | text | nein |  |  |
| `payload` | jsonb | nein | `'{}'::jsonb` |  |
| `status` | text | nein | `'queued'::text` |  |
| `run_at` | timestamp with time zone | nein | `now()` |  |
| `attempts` | integer | nein | `0` |  |
| `max_attempts` | integer | nein | `5` |  |
| `locked_at` | timestamp with time zone | ja |  |  |
| `last_error` | text | ja |  |  |
| `result` | jsonb | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `finished_at` | timestamp with time zone | ja |  |  |
| `trace_id` | text | ja | `wms.current_trace_id()` | Código de rastreo de quien encoló el trabajo; el worker lo continúa. |

### `outbox_event`

Eventos escritos en la misma transacción que el cambio; el worker los entrega a webhooks.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `event_type` | text | nein |  |  |
| `payload` | jsonb | nein |  |  |
| `command_log_id` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `published_at` | timestamp with time zone | ja |  |  |
| `trace_id` | text | ja | `wms.current_trace_id()` | Código de rastreo del comando que generó el evento. |

### `role`

Roles con su lista de permisos (nombres de comandos y consultas, con comodines).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `permissions` | text[] | nein | `'{}'::text[]` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `description` | text | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |

### `security_alert`

Alertas de seguridad (ráfagas de acciones destructivas, anomalías) y quién las atendió.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `kind` | text | nein |  |  |
| `user_id` | uuid | ja |  |  |
| `detail` | jsonb | nein | `'{}'::jsonb` |  |
| `resolved_at` | timestamp with time zone | ja |  |  |
| `resolved_by` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `security_event`

Eventos de seguridad que no pasan por el bus: entradas fallidas y exportaciones de reportes.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | ja |  | → `organization.id` |
| `kind` | text | nein |  |  |
| `user_id` | uuid | ja |  |  |
| `username` | text | ja |  |  |
| `ip` | text | ja |  |  |
| `detail` | jsonb | nein | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `session`

Sesiones abiertas de la app (se guarda el hash del token, no el token).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `user_id` | uuid | nein |  | → `app_user.id` |
| `token_hash` | text | nein |  |  |
| `mfa_verified` | boolean | nein | `false` |  |
| `user_agent` | text | ja |  |  |
| `ip` | text | ja |  |  |
| `expires_at` | timestamp with time zone | nein |  |  |
| `revoked_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `last_seen_at` | timestamp with time zone | nein | `now()` |  |

### `user_role`

Roles asignados a cada usuario.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `user_id` | uuid | nein |  | → `app_user.id` |
| `role_id` | uuid | nein |  | → `role.id` |
| `revoked_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `user_scope`

Alcance de cada usuario: qué almacenes y qué dueños puede ver y tocar.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `user_id` | uuid | nein |  | → `app_user.id` |
| `warehouse_id` | uuid | ja |  | → `warehouse.id` |
| `owner_id` | uuid | ja |  | → `owner.id` |
| `revoked_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

## Eingänge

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `supplier_id` | uuid | ja |  | → `partner.id` |
| `asn_number` | text | nein |  |  |
| `status` | text | nein | `'open'::text` |  |
| `expected_at` | timestamp with time zone | ja |  |  |
| `reference` | text | ja |  |  |
| `source_message_id` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
| `doc_kind` | text | nein | `'asn'::text` |  |
| `source_warehouse_id` | uuid | ja |  | → `warehouse.id` |
| `closed_short` | boolean | nein | `false` |  |
| `close_reason` | text | ja |  |  |

### `asn_line`

Líneas esperadas de un aviso de llegada.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `asn_id` | uuid | nein |  | → `asn.id` |
| `line_no` | integer | nein |  |  |
| `item_id` | uuid | nein |  | → `item.id` |
| `expected_qty` | numeric | nein |  |  |
| `received_qty` | numeric | nein | `0` |  |
| `lot_code` | text | ja |  |  |
| `expiry_date` | date | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `lpn_code` | text | ja |  |  |
| `damaged_qty` | numeric | nein | `0` |  |
| `refused_qty` | numeric | nein | `0` |  |

### `inbound_inspection`

Inspecciones de calidad de lo recibido y su decisión.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `inspection_number` | text | nein |  |  |
| `receipt_id` | uuid | nein |  | → `receipt.id` |
| `receipt_line_id` | uuid | nein |  | → `receipt_line.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `lpn_id` | uuid | ja |  | → `lpn.id` |
| `supplier_id` | uuid | ja |  | → `partner.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `qty` | numeric | nein |  |  |
| `sample_qty` | numeric | nein |  |  |
| `hold_reason` | text | nein | `'policy'::text` |  |
| `status` | text | nein | `'pending'::text` |  |
| `accepted_qty` | numeric | ja |  |  |
| `rejected_qty` | numeric | ja |  |  |
| `disposition` | text | ja |  |  |
| `returned_qty` | numeric | nein | `0` |  |
| `note` | text | ja |  |  |
| `decided_by` | uuid | ja |  |  |
| `decided_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `receipt`

Recepciones: lo que realmente llegó, con o sin aviso.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `asn_id` | uuid | ja |  | → `asn.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `receipt_number` | text | nein |  |  |
| `dock_location_id` | uuid | nein |  | → `location.id` |
| `status` | text | nein | `'open'::text` |  |
| `opened_by` | uuid | ja |  |  |
| `closed_at` | timestamp with time zone | ja |  |  |
| `note` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `appointment_id` | uuid | ja |  | → `dock_appointment.id` |
| `arrival` | text | ja |  |  |

### `receipt_discrepancy`

Diferencias de una recepción contra su aviso (faltante, sobrante, artículo no esperado, daño).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `receipt_id` | uuid | ja |  | → `receipt.id` |
| `asn_id` | uuid | ja |  | → `asn.id` |
| `asn_line_id` | uuid | ja |  | → `asn_line.id` |
| `receipt_line_id` | uuid | ja |  | → `receipt_line.id` |
| `item_id` | uuid | ja |  | → `item.id` |
| `kind` | text | nein |  |  |
| `qty` | numeric | ja |  |  |
| `expected_qty` | numeric | ja |  |  |
| `received_qty` | numeric | ja |  |  |
| `scanned_code` | text | ja |  |  |
| `description` | text | ja |  |  |
| `reason_code` | text | ja |  |  |
| `detail` | jsonb | nein | `'{}'::jsonb` |  |
| `status` | text | nein | `'open'::text` |  |
| `assigned_to` | uuid | ja |  |  |
| `resolution` | text | ja |  |  |
| `resolved_by` | uuid | ja |  |  |
| `resolved_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `receipt_line`

Cada captura de recepción: artículo, cantidad, lote, LPN y ubicación de recibo.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `receipt_id` | uuid | nein |  | → `receipt.id` |
| `asn_line_id` | uuid | ja |  | → `asn_line.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `lpn_id` | uuid | ja |  | → `lpn.id` |
| `qty` | numeric | nein |  |  |
| `stock_status` | text | nein |  |  |
| `temperature_c` | numeric | ja |  |  |
| `movement_id` | bigint | ja |  | → `inventory_movement.id` |
| `putaway_task_id` | uuid | ja |  | → `task.id` |
| `voided` | boolean | nein | `false` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `uom` | text | ja |  |  |
| `reason_code` | text | ja |  |  |
| `note` | text | ja |  |  |
| `keyed` | boolean | nein | `false` |  |
| `replaces_line_id` | uuid | ja |  | → `receipt_line.id` |
| `void_reason` | text | ja |  |  |
| `voided_at` | timestamp with time zone | ja |  |  |
| `voided_by` | uuid | ja |  |  |
| `inspection_id` | uuid | ja |  |  |

## Zählungen und Nachschub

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `name` | text | nein |  |  |
| `kind` | text | nein |  |  |
| `blind` | boolean | nein | `true` |  |
| `criteria` | jsonb | nein | `'{}'::jsonb` |  |
| `status` | text | nein | `'open'::text` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `closed_at` | timestamp with time zone | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `frozen` | boolean | nein | `false` |  |
| `program_id` | uuid | ja |  | → `count_program.id` |
| `close_note` | text | ja |  |  |
| `closed_by` | uuid | ja |  |  |

### `count_result`

Resultados capturados de cada conteo y su diferencia contra el saldo.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `plan_id` | uuid | nein |  | → `count_plan.id` |
| `task_id` | uuid | nein |  | → `task.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `attempt` | integer | nein | `1` |  |
| `system_qty` | numeric | nein |  |  |
| `counted_qty` | numeric | nein |  |  |
| `variance` | numeric | nein |  |  |
| `status` | text | nein |  |  |
| `movement_id` | bigint | ja |  | → `inventory_movement.id` |
| `counted_by` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `unit_cost` | numeric | nein | `0` |  |
| `decided_by` | uuid | ja |  |  |
| `decision_note` | text | ja |  |  |

### `replenish_rule`

Reglas de reabasto de ubicaciones de surtido (mínimo, máximo y de dónde se surte).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `min_qty` | numeric | nein |  |  |
| `max_qty` | numeric | nein |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `case_qty` | numeric | ja |  |  |

## Warenausgang und Packen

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `order_line_id` | uuid | nein |  | → `order_line.id` |
| `balance_id` | uuid | nein |  | → `inventory_balance.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `qty` | numeric | nein |  |  |
| `picked_qty` | numeric | nein | `0` |  |
| `shipped_qty` | numeric | nein | `0` |  |
| `staged_location_id` | uuid | ja |  | → `location.id` |
| `pick_task_id` | uuid | ja |  | → `task.id` |
| `status` | text | nein | `'open'::text` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `pick_uom` | text | ja |  |  |
| `uom_factor` | numeric | nein | `1` |  |

### `carton_type`

Tipos de caja de empaque con medidas y peso máximo (cartonización).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `kind` | text | nein | `'box'::text` |  |
| `length_cm` | numeric | nein |  |  |
| `width_cm` | numeric | nein |  |  |
| `height_cm` | numeric | nein |  |  |
| `max_weight_kg` | numeric | nein |  |  |
| `tare_kg` | numeric | nein | `0` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `nest_rank` | integer | ja |  |  |
| `max_load_height_cm` | numeric | ja |  |  |
| `overhang_cm` | numeric | nein | `0` |  |
| `standard` | text | ja |  |  |

### `container`

Contenedor de empaque (caja o tarima) con su peso, medidas y estado.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `order_id` | uuid | nein |  | → `outbound_order.id` |
| `code` | text | nein |  |  |
| `status` | text | nein | `'open'::text` |  |
| `weight_kg` | numeric | ja |  |  |
| `shipment_id` | uuid | ja |  | → `shipment.id` |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `kind` | text | nein | `'box'::text` |  |
| `carton_type_id` | uuid | ja |  | → `carton_type.id` |
| `parent_container_id` | uuid | ja |  | → `container.id` |
| `cart_code` | text | ja |  |  |
| `cart_position` | integer | ja |  |  |
| `expected_weight_kg` | numeric | ja |  |  |
| `cancel_reason` | text | ja |  |  |
| `layer` | integer | ja |  |  |
| `height_cm` | numeric | ja |  |  |
| `sorter_lane` | text | ja |  |  |
| `sorted_at` | timestamp with time zone | ja |  |  |

### `container_line`

Contenido de cada contenedor de empaque.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `container_id` | uuid | nein |  | → `container.id` |
| `order_line_id` | uuid | nein |  | → `order_line.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `qty` | numeric | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `voided_at` | timestamp with time zone | ja |  |  |
| `voided_by` | uuid | ja |  |  |
| `void_reason` | text | ja |  |  |

### `customer_outbound_policy`

Lo que acepta cada cliente (sustitutos, faltantes, vida útil mínima); vacío = se usa el ajuste multinivel.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `customer_id` | uuid | nein |  | → `partner.id` |
| `accept_over_ship_pct` | numeric | ja |  |  |
| `shortage_action` | text | ja |  |  |
| `allow_substitution` | boolean | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `min_shelf_life_days` | integer | ja |  |  |
| `min_shelf_life_pct` | numeric | ja |  |  |
| `allocation_strategy` | text | ja |  |  |

### `item_substitute`

Artículos que pueden sustituir a otro al surtir, si el cliente lo acepta.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `substitute_item_id` | uuid | nein |  | → `item.id` |
| `customer_id` | uuid | ja |  | → `partner.id` |
| `ratio` | numeric | nein | `1` |  |
| `priority` | integer | nein | `1` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `order_line`

Líneas de un pedido: artículo, cantidad pedida, asignada, surtida y embarcada.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `order_id` | uuid | nein |  | → `outbound_order.id` |
| `line_no` | integer | nein |  |  |
| `item_id` | uuid | nein |  | → `item.id` |
| `qty` | numeric | nein |  |  |
| `lot_code` | text | ja |  |  |
| `allocated_qty` | numeric | nein | `0` |  |
| `picked_qty` | numeric | nein | `0` |  |
| `packed_qty` | numeric | nein | `0` |  |
| `shipped_qty` | numeric | nein | `0` |  |
| `short_qty` | numeric | nein | `0` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `substituted_qty` | numeric | nein | `0` |  |
| `substitute_for_line_id` | uuid | ja |  | → `order_line.id` |
| `over_qty` | numeric | nein | `0` |  |
| `shortage_action` | text | ja |  |  |

### `outbound_order`

Pedidos de salida (clientes, tiendas, e-commerce).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `order_number` | text | nein |  |  |
| `customer_id` | uuid | ja |  | → `partner.id` |
| `carrier_id` | uuid | ja |  | → `partner.id` |
| `ship_to` | jsonb | nein | `'{}'::jsonb` |  |
| `priority` | integer | nein | `50` |  |
| `requested_ship_date` | date | ja |  |  |
| `status` | text | nein | `'open'::text` |  |
| `wave_id` | uuid | ja |  | → `wave.id` |
| `source_message_id` | uuid | ja |  |  |
| `shipped_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
| `backorder_of` | uuid | ja |  | → `outbound_order.id` |
| `released_at` | timestamp with time zone | ja |  |  |

### `printer`

Impresoras de etiquetas registradas por almacén.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `host` | text | nein |  |  |
| `port` | integer | nein | `9100` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `shipment`

Embarques: lo que salió, con guía y transportista.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `shipment_number` | text | nein |  |  |
| `carrier_id` | uuid | ja |  | → `partner.id` |
| `tracking_number` | text | ja |  |  |
| `status` | text | nein | `'shipped'::text` |  |
| `shipped_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `wave`

Olas de surtido que agrupan pedidos.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `wave_number` | text | nein |  |  |
| `pick_method` | text | nein |  |  |
| `staging_location_id` | uuid | nein |  | → `location.id` |
| `status` | text | nein | `'planned'::text` |  |
| `criteria` | jsonb | nein | `'{}'::jsonb` |  |
| `released_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `template_id` | uuid | ja |  | → `wave_template.id` |
| `cluster_size` | integer | nein | `6` |  |
| `replenish_first` | boolean | nein | `false` |  |
| `cancel_reason` | text | ja |  |  |

### `wave_template`

Plantillas para armar olas con los mismos criterios.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `owner_id` | uuid | ja |  | → `owner.id` |
| `customer_id` | uuid | ja |  | → `partner.id` |
| `carrier_id` | uuid | ja |  | → `partner.id` |
| `pick_method` | text | nein |  |  |
| `staging_location_id` | uuid | nein |  | → `location.id` |
| `max_orders` | integer | nein | `100` |  |
| `max_priority` | integer | ja |  |  |
| `ship_within_days` | integer | ja |  |  |
| `cutoff_time` | time without time zone | ja |  |  |
| `cluster_size` | integer | nein | `6` |  |
| `replenish_first` | boolean | nein | `false` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

## Integrationen und Massenimport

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `command_name` | text | nein |  |  |
| `file_name` | text | ja |  |  |
| `status` | text | nein | `'validating'::text` |  |
| `total_rows` | integer | nein | `0` |  |
| `valid_rows` | integer | nein | `0` |  |
| `invalid_rows` | integer | nein | `0` |  |
| `applied_rows` | integer | nein | `0` |  |
| `failed_rows` | integer | nein | `0` |  |
| `actor_kind` | text | nein |  |  |
| `actor_id` | uuid | ja |  |  |
| `note` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `import_column_map`

Mapeos de columnas guardados para repetir una carga con el mismo archivo.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `name` | text | nein |  |  |
| `command_name` | text | nein |  |  |
| `version` | integer | nein |  |  |
| `mapping` | jsonb | nein |  |  |
| `suggested_by_ai` | boolean | nein | `false` |  |
| `created_by` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `import_row`

Filas de un lote de carga con su resultado.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `batch_id` | uuid | nein |  | → `import_batch.id` |
| `row_no` | integer | nein |  |  |
| `input` | jsonb | nein |  |  |
| `status` | text | nein | `'pending'::text` |  |
| `error` | text | ja |  |  |
| `result` | jsonb | ja |  |  |
| `command_log_id` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `inbox_message`

Bandeja de entrada: cada mensaje recibido de un sistema externo y en qué terminó.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `endpoint_id` | uuid | nein |  | → `integration_endpoint.id` |
| `message_id` | text | nein |  |  |
| `message_type` | text | nein |  |  |
| `correlation_id` | text | ja |  |  |
| `content_type` | text | nein | `'application/json'::text` |  |
| `body` | text | nein |  |  |
| `body_sha256` | text | nein |  |  |
| `signature_valid` | boolean | ja |  |  |
| `status` | text | nein | `'received'::text` |  |
| `mapping_id` | uuid | ja |  | → `mapping_profile.id` |
| `target_command` | text | ja |  |  |
| `mapped_input` | jsonb | ja |  |  |
| `result` | jsonb | ja |  |  |
| `error` | text | ja |  |  |
| `attempts` | integer | nein | `0` |  |
| `received_at` | timestamp with time zone | nein | `now()` |  |
| `processed_at` | timestamp with time zone | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `occurred_at` | timestamp with time zone | ja |  |  |
| `source_system` | text | ja |  |  |
| `signature_sha256` | text | ja |  |  |

### `integration_endpoint`

Sistemas externos conectados (ERP, e-commerce, socios EDI) con su firma y llave.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `secret_env` | text | ja |  |  |
| `require_signature` | boolean | nein | `true` |  |
| `api_key_id` | uuid | ja |  | → `api_key.id` |
| `x12_sender_id` | text | ja |  |  |
| `x12_receiver_id` | text | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `mapping_profile`

Mapeos versionados de un tipo de mensaje externo a un comando.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `endpoint_id` | uuid | nein |  | → `integration_endpoint.id` |
| `message_type` | text | nein |  |  |
| `version` | integer | nein |  |  |
| `target_command` | text | nein |  |  |
| `mapping` | jsonb | nein |  |  |
| `active` | boolean | nein | `true` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `webhook_delivery`

Cada intento de entrega de un webhook y su respuesta.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `subscription_id` | uuid | nein |  | → `webhook_subscription.id` |
| `event_id` | bigint | nein |  |  |
| `event_type` | text | nein |  |  |
| `attempt` | integer | nein |  |  |
| `status_code` | integer | ja |  |  |
| `ok` | boolean | nein |  |  |
| `error` | text | ja |  |  |
| `delivered_at` | timestamp with time zone | nein | `now()` |  |

### `webhook_subscription`

Suscripciones de webhooks: qué eventos se mandan, a qué URL y en qué formato (JSON o X12).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `endpoint_id` | uuid | nein |  | → `integration_endpoint.id` |
| `event_types` | text[] | nein |  |  |
| `url` | text | nein |  |  |
| `format` | text | nein | `'json'::text` |  |
| `x12_set` | text | ja |  |  |
| `active` | boolean | nein | `true` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

## Tore und 3PL-Abrechnung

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `event` | text | nein |  |  |
| `source_kind` | text | nein |  |  |
| `source_id` | text | nein |  |  |
| `activity_date` | date | nein |  |  |
| `qty` | numeric | nein |  |  |
| `rate` | numeric | nein |  |  |
| `amount` | numeric | nein |  |  |
| `currency` | text | nein |  |  |
| `run_id` | uuid | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `billing_rate`

Tarifas de cobro 3PL por dueño (almacenaje, entradas, salidas, servicios).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `event` | text | nein |  |  |
| `rate` | numeric | nein |  |  |
| `currency` | text | nein | `'MXN'::text` |  |
| `valid_from` | date | nein | `CURRENT_DATE` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `dock_appointment`

Citas de andén para descargar o cargar.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `dock_location_id` | uuid | nein |  | → `location.id` |
| `kind` | text | nein |  |  |
| `carrier_id` | uuid | ja |  | → `partner.id` |
| `reference` | text | ja |  |  |
| `starts_at` | timestamp with time zone | nein |  |  |
| `ends_at` | timestamp with time zone | nein |  |  |
| `status` | text | nein | `'scheduled'::text` |  |
| `arrived_at` | timestamp with time zone | ja |  |  |
| `note` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |
| `expected_equipment` | text | ja |  |  |
| `expected_seal` | text | ja |  |  |

### `storage_snapshot`

Unidades guardadas por dueño y almacén al cierre de cada día (base del cobro de almacenaje).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `org_id` | uuid | nein |  | → `organization.id` |
| `snapshot_date` | date | nein |  | Primärschlüssel |
| `warehouse_id` | uuid | nein |  | Primärschlüssel; → `warehouse.id` |
| `owner_id` | uuid | nein |  | Primärschlüssel; → `owner.id` |
| `units` | numeric | nein |  |  |
| `locations` | integer | nein |  |  |

## Lagerplätze und Artikel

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `class_a` | text | nein |  |  |
| `class_b` | text | nein |  |  |
| `separation` | text | nein | `'location'::text` |  |
| `note` | text | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `location_lock`

Bloqueos de una ubicación (conteo, daño, mantenimiento) con quién, cuándo y por qué.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `direction` | text | nein |  |  |
| `reason_code` | text | nein |  |  |
| `note` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `released_at` | timestamp with time zone | ja |  |  |
| `released_by` | uuid | ja |  |  |
| `release_note` | text | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `location_slot`

Slot fijo: ubicación dedicada a un artículo, con mínimo y máximo para reabasto.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `min_qty` | numeric | ja |  |  |
| `max_qty` | numeric | ja |  |  |
| `exclusive` | boolean | nein | `true` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

## Lkw-Beladung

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `load_number` | text | nein |  |  |
| `carrier_id` | uuid | ja |  | → `partner.id` |
| `vehicle_type` | text | nein | `'dry_van'::text` |  |
| `max_weight_kg` | numeric | ja |  |  |
| `max_volume_m3` | numeric | ja |  |  |
| `max_pallet_positions` | integer | ja |  |  |
| `trailer_number` | text | ja |  |  |
| `plates` | text | ja |  |  |
| `trailer_id` | uuid | ja |  |  |
| `driver_name` | text | ja |  |  |
| `dock_location_id` | uuid | ja |  | → `location.id` |
| `departure_from` | timestamp with time zone | ja |  |  |
| `departure_to` | timestamp with time zone | ja |  |  |
| `status` | text | nein | `'planned'::text` |  |
| `seal_number` | text | ja |  |  |
| `sealed_at` | timestamp with time zone | ja |  |  |
| `sealed_by` | uuid | ja |  |  |
| `voided_seals` | text[] | nein | `'{}'::text[]` |  |
| `partial_close_reason` | text | ja |  |  |
| `closed_at` | timestamp with time zone | ja |  |  |
| `closed_by` | uuid | ja |  |  |
| `shipped_at` | timestamp with time zone | ja |  |  |
| `shipped_by` | uuid | ja |  |  |
| `cancel_reason` | text | ja |  |  |
| `notes` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `load_container`

Cada contenedor subido al camión; si se baja queda con estado removed, quién y por qué.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `load_id` | uuid | nein |  | → `load.id` |
| `load_order_id` | uuid | nein |  | → `load_order.id` |
| `container_id` | uuid | nein |  | → `container.id` |
| `status` | text | nein | `'loaded'::text` |  |
| `warnings` | text[] | nein | `'{}'::text[]` |  |
| `loaded_at` | timestamp with time zone | nein | `now()` |  |
| `loaded_by` | uuid | ja |  |  |
| `removed_at` | timestamp with time zone | ja |  |  |
| `removed_by` | uuid | ja |  |  |
| `remove_reason` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `load_order`

Pedidos asignados a cada parada de una carga.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `load_id` | uuid | nein |  | → `load.id` |
| `stop_id` | uuid | nein |  | → `load_stop.id` |
| `order_id` | uuid | nein |  | → `outbound_order.id` |
| `status` | text | nein | `'assigned'::text` |  |
| `volume_m3` | numeric | nein | `0` |  |
| `pallet_positions` | numeric | nein | `0` |  |
| `shipment_number` | text | ja |  |  |
| `removed_at` | timestamp with time zone | ja |  |  |
| `removed_by` | uuid | ja |  |  |
| `remove_reason` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `load_stop`

Paradas de una carga en orden de entrega.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `load_id` | uuid | nein |  | → `load.id` |
| `sequence` | integer | nein |  |  |
| `name` | text | nein |  |  |
| `customer_id` | uuid | ja |  | → `partner.id` |
| `ship_to` | jsonb | nein | `'{}'::jsonb` |  |
| `shipment_numbers` | text[] | nein | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

## Hof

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `direction` | text | nein | `'both'::text` |  |
| `refrigerated` | boolean | nein | `false` |  |
| `blocked_at` | timestamp with time zone | ja |  |  |
| `blocked_reason` | text | ja |  |  |
| `blocked_by` | uuid | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `yard_area`

Áreas del patio (estacionamiento de remolques, espera).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `kind` | text | nein |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `yard_equipment`

Remolques, cajas y tractos que están o estuvieron en el patio.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `kind` | text | nein |  |  |
| `carrier_id` | uuid | ja |  | → `partner.id` |
| `number` | text | nein |  |  |
| `load_state` | text | nein |  |  |
| `refrigerated` | boolean | nein | `false` |  |
| `status` | text | nein | `'in_yard'::text` |  |
| `hold_reason` | text | ja |  |  |
| `appointment_id` | uuid | ja |  | → `dock_appointment.id` |
| `driver_name` | text | ja |  |  |
| `plate` | text | ja |  |  |
| `seal_arrival` | text | ja |  |  |
| `seal_current` | text | ja |  |  |
| `seal_departure` | text | ja |  |  |
| `load_reference` | text | ja |  |  |
| `load_status` | text | nein | `'none'::text` |  |
| `slot_id` | uuid | ja |  | → `yard_slot.id` |
| `door_id` | uuid | ja |  | → `dock_door.id` |
| `arrived_at` | timestamp with time zone | nein | `now()` |  |
| `departed_at` | timestamp with time zone | ja |  |  |
| `note` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `yard_event`

Bitácora del patio: entradas, salidas, sellos y movimientos. No se edita.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `equipment_id` | uuid | nein |  | → `yard_equipment.id` |
| `kind` | text | nein |  |  |
| `from_place` | text | ja |  |  |
| `to_place` | text | ja |  |  |
| `details` | jsonb | nein | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `yard_move`

Movimientos de remolques pedidos al patiero (cajón, andén) y su confirmación.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `equipment_id` | uuid | nein |  | → `yard_equipment.id` |
| `from_slot_id` | uuid | ja |  | → `yard_slot.id` |
| `from_door_id` | uuid | ja |  | → `dock_door.id` |
| `to_slot_id` | uuid | ja |  | → `yard_slot.id` |
| `to_door_id` | uuid | ja |  | → `dock_door.id` |
| `status` | text | nein | `'open'::text` |  |
| `priority` | integer | nein | `50` |  |
| `assigned_to` | uuid | ja |  |  |
| `started_at` | timestamp with time zone | ja |  |  |
| `finished_at` | timestamp with time zone | ja |  |  |
| `final_slot_id` | uuid | ja |  | → `yard_slot.id` |
| `final_door_id` | uuid | ja |  | → `dock_door.id` |
| `exception` | text | ja |  |  |
| `note` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `yard_slot`

Cajones del patio donde se estaciona un remolque.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `area_id` | uuid | nein |  | → `yard_area.id` |
| `code` | text | nein |  |  |
| `refrigerated` | boolean | nein | `false` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

## Personalleistung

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `user_id` | uuid | nein |  | → `app_user.id` |
| `reason` | text | nein |  |  |
| `started_at` | timestamp with time zone | nein |  |  |
| `ended_at` | timestamp with time zone | ja |  |  |
| `note` | text | ja |  |  |
| `voided_at` | timestamp with time zone | ja |  |  |
| `void_reason` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `labor_standard`

Estándares de tiempo por tipo de tarea y almacén (solo uno vigente a la vez).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `task_kind` | text | nein |  |  |
| `fixed_seconds` | numeric | nein |  |  |
| `per_unit_seconds` | numeric | nein | `0` |  |
| `per_location_seconds` | numeric | nein | `0` |  |
| `valid_from` | timestamp with time zone | nein | `now()` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `note` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

## Bestandskontrolle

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | ja |  | → `warehouse.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `category` | text | nein |  |  |
| `direction` | text | nein | `'both'::text` |  |
| `requires_approval` | boolean | nein | `false` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `count_plan_location`

Ubicaciones que cubre un plan de conteo.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `plan_id` | uuid | nein |  | → `count_plan.id` |
| `location_id` | uuid | nein |  | → `location.id` |

### `count_program`

Programas de conteo cíclico (ABC, por zona) que generan planes solos.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `name` | text | nein |  |  |
| `a_days` | integer | nein |  |  |
| `b_days` | integer | nein |  |  |
| `c_days` | integer | nein |  |  |
| `abc_window_days` | integer | nein | `90` |  |
| `max_locations_per_day` | integer | ja |  |  |
| `blind` | boolean | nein | `true` |  |
| `active` | boolean | nein | `true` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `count_program_run`

Una corrida por programa y día: generar dos veces el mismo día no duplica.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `program_id` | uuid | nein |  | → `count_program.id` |
| `run_date` | date | nein |  |  |
| `plan_id` | uuid | ja |  | → `count_plan.id` |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `inventory_hold`

Retenciones de inventario (por lote, artículo o ubicación) con motivo y quién las liberó.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | ja |  | → `warehouse.id` |
| `kind` | text | nein |  |  |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `item_id` | uuid | ja |  | → `item.id` |
| `owner_id` | uuid | ja |  | → `owner.id` |
| `location_id` | uuid | ja |  | → `location.id` |
| `reason_code` | text | nein |  |  |
| `reason` | text | nein |  |  |
| `placed_by` | uuid | nein |  |  |
| `placed_at` | timestamp with time zone | nein | `now()` |  |
| `released_by` | uuid | ja |  |  |
| `released_at` | timestamp with time zone | ja |  |  |
| `release_note` | text | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `transfer_line`

Líneas de un traspaso: artículo, cantidad enviada y recibida.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `transfer_id` | uuid | nein |  | → `transfer_order.id` |
| `line_no` | integer | nein |  |  |
| `item_id` | uuid | nein |  | → `item.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `qty` | numeric | nein |  |  |
| `shipped_qty` | numeric | nein | `0` |  |
| `received_qty` | numeric | nein | `0` |  |
| `damaged_qty` | numeric | nein | `0` |  |
| `over_qty` | numeric | nein | `0` |  |
| `short_qty` | numeric | nein | `0` |  |
| `returned_qty` | numeric | nein | `0` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `transfer_order`

Traspasos entre almacenes de la organización.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `number` | text | nein |  |  |
| `from_warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `to_warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `status` | text | nein | `'open'::text` |  |
| `transit_location_id` | uuid | ja |  | → `location.id` |
| `transit_lpn_id` | uuid | ja |  | → `lpn.id` |
| `note` | text | ja |  |  |
| `close_note` | text | ja |  |  |
| `shipped_at` | timestamp with time zone | ja |  |  |
| `closed_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

## Retouren und RTV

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `location_id` | uuid | nein |  | → `location.id` |
| `stock_status` | text | nein |  |  |
| `qty` | numeric | nein |  |  |
| `method` | text | nein |  |  |
| `witness` | text | nein |  |  |
| `evidence_ref` | text | nein |  |  |
| `reason` | text | nein |  |  |
| `reference_kind` | text | ja |  |  |
| `reference_id` | uuid | ja |  |  |
| `movement_id` | bigint | ja |  | → `inventory_movement.id` |
| `approval_id` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `return_inspection`

Inspección de lo devuelto y su destino (reacomodar, reparar, destruir, regresar al proveedor).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `receipt_line_id` | uuid | nein |  | → `return_receipt_line.id` |
| `qty` | numeric | nein |  |  |
| `disposition` | text | nein |  |  |
| `reason` | text | ja |  |  |
| `to_location_id` | uuid | ja |  | → `location.id` |
| `movement_id` | bigint | ja |  | → `inventory_movement.id` |
| `vas_task_id` | uuid | ja |  |  |
| `disposal_id` | uuid | ja |  |  |
| `approval_id` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `return_receipt`

Recepciones de devoluciones.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `rma_id` | uuid | nein |  | → `rma.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `status` | text | nein | `'open'::text` |  |
| `opened_by` | uuid | ja |  |  |
| `closed_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `return_receipt_line`

Lo recibido en una devolución, línea por línea.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `return_receipt_id` | uuid | nein |  | → `return_receipt.id` |
| `rma_id` | uuid | nein |  | → `rma.id` |
| `rma_line_id` | uuid | nein |  | → `rma_line.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `location_id` | uuid | nein |  | → `location.id` |
| `stock_status` | text | nein |  |  |
| `condition` | text | nein | `'good'::text` |  |
| `flags` | text[] | nein | `'{}'::text[]` |  |
| `qty` | numeric | nein |  |  |
| `inspected_qty` | numeric | nein | `0` |  |
| `movement_id` | bigint | ja |  | → `inventory_movement.id` |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `rma`

Autorizaciones de devolución de clientes (RMA).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `rma_number` | text | nein |  |  |
| `order_id` | uuid | ja |  | → `outbound_order.id` |
| `customer_id` | uuid | ja |  | → `partner.id` |
| `kind` | text | nein | `'authorized'::text` |  |
| `status` | text | nein | `'open'::text` |  |
| `reason` | text | nein |  |  |
| `valid_until` | date | ja |  |  |
| `closed_at` | timestamp with time zone | ja |  |  |
| `close_reason` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `rma_line`

Líneas autorizadas de una devolución.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `rma_id` | uuid | nein |  | → `rma.id` |
| `line_no` | integer | nein |  |  |
| `item_id` | uuid | nein |  | → `item.id` |
| `order_line_id` | uuid | ja |  | → `order_line.id` |
| `authorized_qty` | numeric | nein |  |  |
| `received_qty` | numeric | nein | `0` |  |
| `reason_code` | text | ja |  |  |
| `serial` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `rtv_line`

Líneas de una devolución al proveedor.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `rtv_id` | uuid | nein |  | → `rtv_order.id` |
| `line_no` | integer | nein |  |  |
| `item_id` | uuid | nein |  | → `item.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `qty` | numeric | nein |  |  |
| `picked_qty` | numeric | nein | `0` |  |
| `shipped_qty` | numeric | nein | `0` |  |
| `from_statuses` | text[] | nein | `ARRAY['quarantine'::text, 'damaged'::text, 'hold'::text]` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `rtv_order`

Devoluciones al proveedor (RTV).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `rtv_number` | text | nein |  |  |
| `supplier_id` | uuid | nein |  | → `partner.id` |
| `vendor_auth` | text | ja |  |  |
| `reason` | text | nein |  |  |
| `status` | text | nein | `'open'::text` |  |
| `carrier_id` | uuid | ja |  | → `partner.id` |
| `tracking_number` | text | ja |  |  |
| `shipped_at` | timestamp with time zone | ja |  |  |
| `cancel_reason` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `rtv_pick`

Cada surtido de RTV: de dónde salió y a qué mesa de embarque fue.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `rtv_line_id` | uuid | nein |  | → `rtv_line.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `from_location_id` | uuid | nein |  | → `location.id` |
| `to_location_id` | uuid | nein |  | → `location.id` |
| `stock_status` | text | nein |  |  |
| `qty` | numeric | nein |  |  |
| `movement_id` | bigint | ja |  | → `inventory_movement.id` |
| `status` | text | nein | `'staged'::text` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

## Sets und VAS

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `kit_item_id` | uuid | nein |  | → `item.id` |
| `version` | integer | nein |  |  |
| `note` | text | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `kit_bom_line`

Componentes de una lista de materiales de kit.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `bom_id` | uuid | nein |  | → `kit_bom.id` |
| `component_item_id` | uuid | nein |  | → `item.id` |
| `qty_per` | numeric | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `vas_task`

Servicios de valor agregado (etiquetar, reempacar, armar exhibidor) y su avance.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `kind` | text | nein |  |  |
| `instructions` | text | nein |  |  |
| `order_id` | uuid | ja |  | → `outbound_order.id` |
| `order_line_id` | uuid | ja |  | → `order_line.id` |
| `reference_kind` | text | ja |  |  |
| `reference_id` | uuid | ja |  |  |
| `item_id` | uuid | ja |  | → `item.id` |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `serial` | text | ja |  |  |
| `location_id` | uuid | ja |  | → `location.id` |
| `qty` | numeric | nein |  |  |
| `done_qty` | numeric | nein | `0` |  |
| `status` | text | nein | `'open'::text` |  |
| `assigned_to` | uuid | ja |  |  |
| `started_at` | timestamp with time zone | ja |  |  |
| `finished_at` | timestamp with time zone | ja |  |  |
| `outcome` | text | ja |  |  |
| `note` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `work_order`

Órdenes de trabajo para armar o desarmar kits.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `owner_id` | uuid | nein |  | → `owner.id` |
| `wo_number` | text | nein |  |  |
| `kind` | text | nein |  |  |
| `kit_item_id` | uuid | nein |  | → `item.id` |
| `bom_id` | uuid | nein |  | → `kit_bom.id` |
| `station_location_id` | uuid | nein |  | → `location.id` |
| `qty_planned` | numeric | nein |  |  |
| `qty_done` | numeric | nein | `0` |  |
| `status` | text | nein | `'open'::text` |  |
| `cancel_reason` | text | ja |  |  |
| `finished_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `work_order_component`

Componentes apartados y consumidos por una orden de trabajo.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `work_order_id` | uuid | nein |  | → `work_order.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `qty_per` | numeric | nein |  |  |
| `required_qty` | numeric | nein |  |  |
| `staged_qty` | numeric | nein | `0` |  |
| `consumed_qty` | numeric | nein | `0` |  |
| `returned_qty` | numeric | nein | `0` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

## Ladeeinheiten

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `lpn_id` | uuid | nein |  | → `lpn.id` |
| `event` | text | nein |  |  |
| `from_location_id` | uuid | ja |  | → `location.id` |
| `to_location_id` | uuid | ja |  | → `location.id` |
| `parent_lpn_id` | uuid | ja |  | → `lpn.id` |
| `detail` | jsonb | nein | `'{}'::jsonb` |  |
| `command_log_id` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `pallet_rule`

Límites de tarima que pide un cliente o un transportista (peso, altura, camas).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `partner_id` | uuid | nein |  | → `partner.id` |
| `carton_type_id` | uuid | ja |  | → `carton_type.id` |
| `max_height_cm` | numeric | ja |  |  |
| `max_weight_kg` | numeric | ja |  |  |
| `allow_mixed_items` | boolean | nein | `true` |  |
| `note` | text | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

## Lagerregeln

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `zone_id` | uuid | ja |  | → `zone.id` |
| `code` | text | nein |  |  |
| `width_m` | numeric | ja |  |  |
| `length_m` | numeric | ja |  |  |
| `equipment` | text | nein | `'manual'::text` |  |
| `one_way` | boolean | nein | `false` |  |
| `note` | text | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `item_family`

Familias de artículo (departamento, familia, subfamilia), otro nivel de la configuración multinivel.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `parent_id` | uuid | ja |  | → `item_family.id` |
| `level` | text | nein |  |  |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `description` | text | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `rack`

Racks (estructuras) de un pasillo: medidas, niveles y datos de la placa del fabricante (carga por nivel, por bahía y por marco). Los usan las reglas de carga y de segregación.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `zone_id` | uuid | nein |  | → `zone.id` |
| `aisle_code` | text | nein |  |  |
| `code` | text | nein |  |  |
| `rack_type` | text | nein | `'selective'::text` |  |
| `height_cm` | numeric | nein |  |  |
| `width_cm` | numeric | nein |  |  |
| `depth_cm` | numeric | nein |  |  |
| `levels` | integer | nein |  |  |
| `positions_per_level` | integer | nein | `1` |  |
| `level_load_kg` | numeric | ja |  | Carga por par de largueros (nivel), la misma para todos los niveles. level_loads_kg manda si se captura. |
| `bay_load_kg` | numeric | ja |  | Carga total de la bahía. |
| `level_heights_cm` | numeric[] | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
| `level_loads_kg` | numeric[] | ja |  | Carga por par de largueros de cada nivel, de abajo hacia arriba, según la placa. |
| `frame_load_kg` | numeric | ja |  | Carga que aguanta un marco según la placa. La bahía no pasa de este valor (así ningún marco, que comparte carga con la bahía vecina, se pasa). |
| `manufacturer` | text | ja |  |  |
| `plate_reference` | text | ja |  |  |

### `rotation_override`

Cada vez que se surtió o asignó un lote fuera de la rotación (FIFO/FEFO). Es bitácora.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `order_line_id` | uuid | ja |  | → `order_line.id` |
| `task_id` | uuid | ja |  |  |
| `lot_id` | uuid | ja |  | → `lot.id` |
| `expected_lot_id` | uuid | ja |  | → `lot.id` |
| `strategy` | text | nein |  |  |
| `reason` | text | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `storage_group`

Grupos de almacenaje (por ejemplo inflamables o alimentos) para segregar inventario.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `category` | text | nein | `'other'::text` |  |
| `description` | text | ja |  |  |
| `preferred_zone_codes` | text[] | nein | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `storage_group_member`

Qué artículos, clases o familias pertenecen a cada grupo de almacenaje.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `group_id` | uuid | nein |  | → `storage_group.id` |
| `target_kind` | text | nein |  |  |
| `target_id` | uuid | nein |  |  |
| `mode` | text | nein | `'include'::text` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `storage_group_restriction`

Qué grupos acepta (lista blanca) o rechaza (lista negra) una zona o ubicación.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `target_kind` | text | nein |  |  |
| `target_id` | uuid | nein |  |  |
| `group_id` | uuid | nein |  | → `storage_group.id` |
| `mode` | text | nein |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `storage_group_rule`

Reglas entre dos grupos: no en la misma ubicación, pasillo o zona, o uno nunca encima del otro.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `group_a` | uuid | nein |  | → `storage_group.id` |
| `group_b` | uuid | nein |  | → `storage_group.id` |
| `separation` | text | nein |  |  |
| `warehouse_id` | uuid | ja |  | → `warehouse.id` |
| `zone_id` | uuid | ja |  | → `zone.id` |
| `note` | text | ja |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

## Eigene Regeln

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `description` | text | nein | `''::text` |  |
| `hook` | text | nein |  |  |
| `status` | text | nein | `'draft'::text` |  |
| `priority` | integer | nein | `100` |  |
| `on_error` | text | nein | `'ignore'::text` |  |
| `scope_kind` | text | nein | `'org'::text` |  |
| `scope_id` | uuid | ja |  |  |
| `scope_code` | text | ja |  |  |
| `definition` | jsonb | nein |  |  |
| `version` | integer | nein | `1` |  |
| `template` | text | ja |  |  |
| `activated_at` | timestamp with time zone | ja |  |  |
| `activated_by` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `custom_rule_event`

Bitácora de cada vez que una regla propia actuó (bloqueó, avisó, pidió aprobación...).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `rule_id` | uuid | ja |  | → `custom_rule.id` |
| `rule_code` | text | nein |  |  |
| `rule_version` | integer | nein |  |  |
| `hook` | text | nein |  |  |
| `outcome` | text | nein |  |  |
| `message` | text | ja |  |  |
| `command_name` | text | ja |  |  |
| `command_log_id` | uuid | ja |  |  |
| `detail` | jsonb | nein | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `custom_rule_version`

Versiones publicadas de cada regla propia; nunca se editan, se publica otra.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `rule_id` | uuid | nein |  | → `custom_rule.id` |
| `version` | integer | nein |  |  |
| `name` | text | nein |  |  |
| `description` | text | nein | `''::text` |  |
| `priority` | integer | nein |  |  |
| `on_error` | text | nein |  |  |
| `scope_kind` | text | nein |  |  |
| `scope_id` | uuid | ja |  |  |
| `scope_code` | text | ja |  |  |
| `definition` | jsonb | nein |  |  |
| `note` | text | ja |  |  |
| `reverted_from` | integer | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `entity` | text | nein |  |  |
| `code` | text | nein |  |  |
| `label` | text | nein |  |  |
| `data_type` | text | nein |  |  |
| `required` | boolean | nein | `false` |  |
| `options` | text[] | nein | `'{}'::text[]` |  |
| `min_value` | numeric | ja |  |  |
| `max_value` | numeric | ja |  |  |
| `max_length` | integer | ja |  |  |
| `help` | text | ja |  |  |
| `sort_order` | integer | nein | `0` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `custom_field_value`

Valores capturados de los campos personalizados.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `field_id` | uuid | nein |  | → `custom_field.id` |
| `entity` | text | nein |  |  |
| `entity_id` | uuid | nein |  |  |
| `owner_id` | uuid | ja |  | → `owner.id` |
| `value` | jsonb | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `item_warehouse`

Perfil del artículo en un almacén: nivel de ajuste artículo-almacén.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `item_id` | uuid | nein |  | → `item.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |

### `report_def`

Reportes guardados por la organización, sin SQL a mano.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `name` | text | nein |  |  |
| `description` | text | ja |  |  |
| `source` | text | nein |  |  |
| `definition` | jsonb | nein |  |  |
| `shared_roles` | text[] | nein | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `view_pref`

Vistas personalizadas de las tablas de la app (columnas, filtros, orden) por usuario o por rol.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `view_key` | text | nein |  |  |
| `user_id` | uuid | ja |  | → `app_user.id` |
| `role_id` | uuid | ja |  | → `role.id` |
| `name` | text | nein |  |  |
| `is_default` | boolean | nein | `false` |  |
| `config` | jsonb | nein |  |  |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

## Externe Geräte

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `code` | text | nein |  |  |
| `name` | text | nein |  |  |
| `kind` | text | nein |  |  |
| `protocol` | text | nein |  |  |
| `config` | jsonb | nein | `'{}'::jsonb` |  |
| `token_hash` | text | nein |  |  |
| `prev_token_hash` | text | ja |  |  |
| `prev_token_valid_until` | timestamp with time zone | ja |  |  |
| `status` | text | nein | `'active'::text` |  |
| `assigned_user_id` | uuid | ja |  | → `app_user.id` |
| `station_location_id` | uuid | ja |  | → `location.id` |
| `gateway_id` | uuid | ja |  | → `device.id` |
| `archived_at` | timestamp with time zone | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

### `device_command`

Órdenes del WMS para un equipo (imprimir, desviar, prender luz...) y su confirmación.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein |  | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `device_id` | uuid | nein |  | → `device.id` |
| `type` | text | nein |  |  |
| `body` | jsonb | nein |  |  |
| `status` | text | nein | `'queued'::text` |  |
| `attempts` | integer | nein | `0` |  |
| `reference` | jsonb | nein | `'{}'::jsonb` |  |
| `command_log_id` | uuid | ja |  |  |
| `expires_at` | timestamp with time zone | nein |  |  |
| `sent_at` | timestamp with time zone | ja |  |  |
| `done_at` | timestamp with time zone | ja |  |  |
| `result_ok` | boolean | ja |  |  |
| `result_reason` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `device_exception`

Excepciones de equipos que una persona debe atender.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `device_id` | uuid | ja |  | → `device.id` |
| `kind` | text | nein |  |  |
| `message` | text | nein |  |  |
| `detail` | jsonb | nein | `'{}'::jsonb` |  |
| `status` | text | nein | `'open'::text` |  |
| `resolution` | text | ja |  |  |
| `resolved_at` | timestamp with time zone | ja |  |  |
| `resolved_by` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

### `device_input`

Lecturas de un equipo para la pistola de un usuario (escaneo, peso, RFID).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `user_id` | uuid | nein |  | → `app_user.id` |
| `device_id` | uuid | nein |  | → `device.id` |
| `kind` | text | nein |  |  |
| `data` | jsonb | nein |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `device_journal`

Bitácora de lo que entra y sale de cada equipo (eventos, órdenes, confirmaciones).

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | bigint | nein | `Identität (automatisch)` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `device_id` | uuid | ja |  | → `device.id` |
| `direction` | text | nein |  |  |
| `kind` | text | nein |  |  |
| `message_id` | uuid | ja |  |  |
| `status` | text | nein |  |  |
| `detail` | jsonb | nein | `'{}'::jsonb` |  |
| `command_log_id` | uuid | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `device_presence`

Última señal de vida de cada equipo y su última lectura de peso.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `device_id` | uuid | nein |  | Primärschlüssel; → `device.id` |
| `org_id` | uuid | nein |  | → `organization.id` |
| `last_seen_at` | timestamp with time zone | nein | `now()` |  |
| `last_ip` | text | ja |  |  |
| `info` | jsonb | nein | `'{}'::jsonb` |  |
| `weight_grams` | numeric | ja |  |  |
| `weight_stable` | boolean | ja |  |  |
| `weight_at` | timestamp with time zone | ja |  |  |

## observabilidad

```mermaid
erDiagram
  error_group {
    uuid id PK
  }
```

### `error_group`

Errores agrupados por huella (mismo error en el mismo lugar): conteo, primera y última vez y códigos de rastreo de ejemplo. Lo leen la pantalla Errores y view.errors.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | ja |  | → `organization.id` |
| `fingerprint` | text | nein |  |  |
| `source` | text | nein |  |  |
| `level` | text | nein |  |  |
| `code` | text | nein |  |  |
| `where_at` | text | nein | `''::text` |  |
| `message` | text | nein |  |  |
| `stack` | text | ja |  |  |
| `count` | bigint | nein | `1` |  |
| `first_seen_at` | timestamp with time zone | nein | `now()` |  |
| `last_seen_at` | timestamp with time zone | nein | `now()` |  |
| `last_trace_id` | text | ja |  |  |
| `trace_ids` | text[] | nein | `'{}'::text[]` |  |
| `last_user_id` | uuid | ja |  |  |
| `release` | text | ja |  |  |
| `resolved_at` | timestamp with time zone | ja |  |  |
| `resolved_by` | uuid | ja |  |  |
| `resolve_note` | text | ja |  |  |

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `session_id` | uuid | nein |  |  |
| `parent_id` | uuid | ja |  |  |
| `actor_kind` | text | nein |  |  |
| `actor_id` | uuid | ja |  |  |
| `kind` | text | nein |  |  |
| `intent` | text | ja |  |  |
| `message` | text | ja |  |  |
| `tools` | jsonb | nein | `'[]'::jsonb` |  |
| `proposal` | jsonb | ja |  |  |
| `confirmation` | jsonb | ja |  |  |
| `result` | jsonb | ja |  |  |
| `status` | text | nein |  |  |
| `provider` | text | ja |  |  |
| `model` | text | ja |  |  |
| `sent_external` | boolean | nein | `false` |  |
| `trace_id` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |

### `ai_user_choice`

Proveedor y modelo de IA que eligió una persona, si su organización lo permite.

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `org_id` | uuid | nein |  | Primärschlüssel; → `organization.id` |
| `user_id` | uuid | nein |  | Primärschlüssel; → `app_user.id` |
| `provider` | text | ja |  |  |
| `model` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `row_version` | integer | nein | `1` |  |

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | ja |  | → `warehouse.id`; Vacío = toda la organización; lleno = solo ese almacén (manda sobre el de la organización). |
| `kind` | text | nein |  | flow, macro, command_text o process. |
| `key` | text | nein |  | Id del flujo, código de la macro, nombre del comando o id del proceso (recepcion, acomodo, conteo_ciclico, surtido_embarque, reabasto, devoluciones, traspasos, integraciones). |
| `version` | integer | nein |  |  |
| `status` | text | nein | `'draft'::text` |  |
| `definition` | jsonb | nein |  | Lo diseñado. No se cambia después de guardarse. |
| `problems` | jsonb | nein | `'[]'::jsonb` |  |
| `doc_md` | text | ja |  | Documentación generada al publicar (Markdown con diagrama Mermaid). |
| `note` | text | ja |  |  |
| `based_on` | integer | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `published_at` | timestamp with time zone | ja |  |  |
| `published_by` | uuid | ja |  |  |
| `retired_at` | timestamp with time zone | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |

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

| Spalte | Art | Null | Standard | Beschreibung |
|---|---|---|---|---|
| `id` | uuid | nein | `gen_random_uuid()` | Primärschlüssel |
| `org_id` | uuid | nein |  | → `organization.id` |
| `warehouse_id` | uuid | nein |  | → `warehouse.id` |
| `location_id` | uuid | nein |  | → `location.id` |
| `rule` | text | nein |  | Norma que se salta: heavy_height, heavy_level, load_height o safety_data_missing. |
| `item_id` | uuid | ja |  | → `item.id`; Vacío = cualquier artículo en esa ubicación. |
| `reason` | text | nein |  |  |
| `max_uses` | integer | nein | `1` |  |
| `used_count` | integer | nein | `0` | Veces que ya se usó (no pasa de max_uses). |
| `expires_at` | timestamp with time zone | nein |  |  |
| `revoked_at` | timestamp with time zone | ja |  |  |
| `revoked_by` | uuid | ja |  |  |
| `revoke_reason` | text | ja |  |  |
| `created_at` | timestamp with time zone | nein | `now()` |  |
| `created_by` | uuid | ja |  |  |
| `updated_at` | timestamp with time zone | nein | `now()` |  |
| `updated_by` | uuid | ja |  |  |
| `row_version` | integer | nein | `1` |  |
