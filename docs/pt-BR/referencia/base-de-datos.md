# Banco de dados

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (as migrações de `apps/server/src/db/migrations`, lidas do catálogo de um banco recém-migrado) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

Esquema `wms`: 130 tabelas. Todas levam `org_id` (organização) e a segurança por linhas (RLS) separa uma organização da outra; as que têm `owner_id` também são separadas por depositante. O app não pode apagar nem esvaziar tabelas (o papel dele não tem DELETE nem TRUNCATE): nada é apagado, é arquivado (`archived_at`). O estoque só muda com movimentações imutáveis (`inventory_movement`) que atualizam o saldo (`inventory_balance`). Mais no [manual técnico, 6](../../manuales/tecnico/estandar.md#6-datos-aislamiento-sin-borrados-movimientos-y-saldo).

A descrição de cada tabela vem do `COMMENT ON TABLE` dela. Para uma tabela nova, adicione-o na mesma migração. Nos diagramas não são desenhados `org_id` nem as colunas `*_by` (quem criou ou mudou algo), para facilitar a leitura.

As descrições de tabelas e colunas são comentários do banco e estão em espanhol.

## Áreas

- [Núcleo: organização, armazém, itens e estoque](#núcleo-organização-armazém-itens-e-estoque) (17)
- [Núcleo: usuários, segurança e logs](#núcleo-usuários-segurança-e-logs) (15)
- [Entradas](#entradas) (6)
- [Contagens e ressuprimento](#contagens-e-ressuprimento) (3)
- [Saídas e embalagem](#saídas-e-embalagem) (12)
- [Integrações e carga em massa](#integrações-e-carga-em-massa) (8)
- [Docas e cobrança 3PL](#docas-e-cobrança-3pl) (4)
- [Endereços e itens](#endereços-e-itens) (3)
- [Carregamento do caminhão](#carregamento-do-caminhão) (4)
- [Pátio](#pátio) (6)
- [Mão de obra](#mão-de-obra) (2)
- [Controle de estoque](#controle-de-estoque) (7)
- [Devoluções e RTV](#devoluções-e-rtv) (9)
- [Kits e VAS](#kits-e-vas) (5)
- [Contêineres](#contêineres) (2)
- [Regras de armazenagem](#regras-de-armazenagem) (8)
- [Regras próprias](#regras-próprias) (3)
- [Administração](#administração) (5)
- [Equipamentos externos](#equipamentos-externos) (6)
- [observabilidad](#observabilidad) (1)
- [chatbot](#chatbot) (2)
- [disenador flujos](#disenador-flujos) (1)
- [normas seguridad ubicacion](#normas-seguridad-ubicacion) (1)

## Núcleo: organização, armazém, itens e estoque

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `lpn_id` | uuid | sim |  | → `lpn.id` |
| `status` | text | não | `'available'::text` |  |
| `qty` | numeric | não | `0` |  |
| `allocated_qty` | numeric | não | `0` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |

### `inventory_movement`

Movimientos de inventario inmutables: la fuente de verdad de la que sale el saldo.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `movement_type` | text | não |  |  |
| `category` | text | não | `'operational'::text` |  |
| `item_id` | uuid | não |  | → `item.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `from_location_id` | uuid | sim |  | → `location.id` |
| `from_lpn_id` | uuid | sim |  | → `lpn.id` |
| `from_status` | text | sim |  |  |
| `to_location_id` | uuid | sim |  | → `location.id` |
| `to_lpn_id` | uuid | sim |  | → `lpn.id` |
| `to_status` | text | sim |  |  |
| `qty` | numeric | não |  |  |
| `reason_code` | text | sim |  |  |
| `note` | text | sim |  |  |
| `corrects_movement_id` | bigint | sim |  | → `inventory_movement.id` |
| `reference_kind` | text | sim |  |  |
| `reference_id` | uuid | sim |  |  |
| `command_log_id` | uuid | sim |  |  |
| `import_batch_id` | uuid | sim |  |  |
| `source_message_id` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `actual_weight_kg` | numeric | sim |  |  |

### `item`

Catálogo de artículos (SKU) de cada dueño, con su control de lote, serie y caducidad.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `item_class_id` | uuid | sim |  | → `item_class.id` |
| `sku` | text | não |  |  |
| `description` | text | não |  |  |
| `base_uom` | text | não | `'PZA'::text` |  |
| `lot_controlled` | boolean | não | `false` |  |
| `serial_controlled` | boolean | não | `false` |  |
| `expiry_controlled` | boolean | não | `false` |  |
| `weight_kg` | numeric | sim |  |  |
| `attributes` | jsonb | não | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
| `temperature_class` | text | não | `'ambient'::text` |  |
| `hazard_class` | text | sim |  |  |
| `controlled` | boolean | não | `false` |  |
| `catch_weight` | boolean | não | `false` |  |
| `length_cm` | numeric | sim |  |  |
| `width_cm` | numeric | sim |  |  |
| `height_cm` | numeric | sim |  |  |
| `fragile` | boolean | não | `false` |  |
| `ship_alone` | boolean | não | `false` |  |
| `item_family_id` | uuid | sim |  | → `item_family.id` |

### `item_barcode`

Códigos de barras de un artículo y la unidad que representa cada uno.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `barcode` | text | não |  |  |
| `uom` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `item_class`

Clases de artículo (jerarquía), un nivel de la configuración multinivel.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `parent_id` | uuid | sim |  | → `item_class.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `item_uom`

Unidades de medida de un artículo (pieza, caja, tarima) y su factor de conversión.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `uom` | text | não |  |  |
| `factor` | numeric | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `level` | text | sim |  |  |
| `length_cm` | numeric | sim |  |  |
| `width_cm` | numeric | sim |  |  |
| `height_cm` | numeric | sim |  |  |
| `weight_kg` | numeric | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `ti` | integer | sim |  |  |
| `hi` | integer | sim |  |  |
| `stack_limit` | integer | sim |  |  |
| `this_side_up` | boolean | não | `false` |  |

### `location`

Ubicaciones físicas donde vive el inventario, con su zona, tipo, orden de recorrido y estado.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `zone_id` | uuid | não |  | → `zone.id` |
| `location_type_id` | uuid | sim |  | → `location_type.id` |
| `code` | text | não |  |  |
| `role` | text | não | `'storage'::text` |  |
| `pick_sequence` | integer | não | `0` |  |
| `max_units` | numeric | sim |  |  |
| `max_weight_kg` | numeric | sim |  |  |
| `allow_mixed_items` | boolean | não | `true` |  |
| `allow_mixed_lots` | boolean | não | `true` |  |
| `attributes` | jsonb | não | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
| `aisle` | text | sim |  |  |
| `bay` | text | sim |  |  |
| `level` | text | sim |  |  |
| `position` | text | sim |  |  |
| `putaway_sequence` | integer | não | `0` |  |
| `kind` | text | não | `'shelf'::text` |  |
| `height_cm` | numeric | sim |  |  |
| `width_cm` | numeric | sim |  |  |
| `depth_cm` | numeric | sim |  |  |
| `max_volume_m3` | numeric | sim |  |  |
| `capacity_uom` | text | sim |  |  |
| `capacity_uom_qty` | numeric | sim |  |  |
| `temperature_class` | text | não | `'ambient'::text` |  |
| `controlled` | boolean | não | `false` |  |
| `hazmat_approved` | boolean | não | `false` |  |
| `allow_mixed_owners` | boolean | não | `true` |  |
| `allow_mixed_expiry` | boolean | não | `true` |  |
| `parent_location_id` | uuid | sim |  | → `location.id` |
| `rack_id` | uuid | sim |  | → `rack.id` |
| `floor_height_cm` | numeric | sim |  |  |

### `location_type`

Tipos de ubicación con su capacidad y medidas (rack selectivo, piso, entrepaño...).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `lot`

Lotes de un artículo con caducidad y estado.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `lot_code` | text | não |  |  |
| `expiry_date` | date | sim |  |  |
| `manufactured_on` | date | sim |  |  |
| `on_hold` | boolean | não | `false` |  |
| `hold_reason` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `lpn`

Contenedores con matrícula (LPN): tarimas, cajas y contenedores anidados.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `code` | text | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `parent_lpn_id` | uuid | sim |  | → `lpn.id` |
| `carton_type_id` | uuid | sim |  | → `carton_type.id` |
| `kind` | text | não | `'pallet'::text` |  |
| `status` | text | não | `'active'::text` |  |
| `location_id` | uuid | sim |  | → `location.id` |
| `weight_kg` | numeric | sim |  |  |
| `height_cm` | numeric | sim |  |  |
| `is_sscc` | boolean | não | `false` |  |
| `closed_at` | timestamp with time zone | sim |  |  |
| `closed_by` | uuid | sim |  |  |
| `void_reason` | text | sim |  |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `epc` | text | sim |  |  |

### `organization`

Cada empresa que usa la instalación. Todas las tablas llevan org_id y la seguridad por filas (RLS) separa una de otra.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | sim | `calculada: id` |  |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `owner`

Dueños del inventario (el propio almacén o los clientes de un 3PL o de una plaza comercial).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `partner`

Socios de negocio: proveedores, clientes y transportistas.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `kind` | text | não |  |  |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `contact` | jsonb | não | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `setting`

Valores de la configuración multinivel: llave, nivel (organización, almacén, zona, artículo...) y valor.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `scope_kind` | text | não |  |  |
| `scope_id` | uuid | sim |  |  |
| `key` | text | não |  |  |
| `value` | jsonb | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
| `archived_at` | timestamp with time zone | sim |  |  |

### `task`

Tareas de piso (acomodo, surtido, reabasto, conteo, movimiento) con su estado y quién las tomó.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `kind` | text | não |  |  |
| `status` | text | não | `'open'::text` |  |
| `priority` | integer | não | `50` |  |
| `assigned_to` | uuid | sim |  |  |
| `group_id` | uuid | sim |  |  |
| `reference_kind` | text | sim |  |  |
| `reference_id` | uuid | sim |  |  |
| `item_id` | uuid | sim |  | → `item.id` |
| `owner_id` | uuid | sim |  | → `owner.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `from_location_id` | uuid | sim |  | → `location.id` |
| `to_location_id` | uuid | sim |  | → `location.id` |
| `qty` | numeric | sim |  |  |
| `done_qty` | numeric | não | `0` |  |
| `payload` | jsonb | não | `'{}'::jsonb` |  |
| `sequence` | integer | não | `0` |  |
| `started_at` | timestamp with time zone | sim |  |  |
| `finished_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `warehouse`

Almacenes o CEDIS de la organización.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `timezone` | text | não | `'America/Mexico_City'::text` |  |
| `address` | jsonb | não | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
| `length_m` | numeric | sim |  |  |
| `width_m` | numeric | sim |  |  |
| `clear_height_m` | numeric | sim |  |  |
| `usable_area_m2` | numeric | sim |  |  |
| `floor_load_kg_m2` | numeric | sim |  |  |

### `zone`

Zonas de un almacén (recepción, rack, piso, embarque, frío...).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `kind` | text | não | `'storage'::text` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

## Núcleo: usuários, segurança e logs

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `name` | text | não |  |  |
| `prefix` | text | não |  |  |
| `key_hash` | text | não |  |  |
| `permissions` | text[] | não | `'{}'::text[]` |  |
| `warehouse_id` | uuid | sim |  | → `warehouse.id` |
| `expires_at` | timestamp with time zone | sim |  |  |
| `revoked_at` | timestamp with time zone | sim |  |  |
| `last_used_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `app_user`

Usuarios que entran a la app, con contraseña cifrada (hash) y MFA opcional.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `username` | text | não |  |  |
| `display_name` | text | não |  |  |
| `password_hash` | text | não |  |  |
| `mfa_secret` | text | sim |  |  |
| `mfa_enabled` | boolean | não | `false` |  |
| `locale` | text | sim |  | Idioma que eligió la persona (o que le fijó administración): es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT o de. NULL = sigue el idioma por defecto de la plataforma. |
| `failed_logins` | integer | não | `0` |  |
| `locked_until` | timestamp with time zone | sim |  |  |
| `frozen_at` | timestamp with time zone | sim |  |  |
| `frozen_reason` | text | sim |  |  |
| `must_change_password` | boolean | não | `false` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
| `mfa_last_step` | bigint | sim |  |  |
| `a11y_prefs` | jsonb | não | `'{}'::jsonb` | Preferencias de accesibilidad de la persona (contraste, letra, sonido, vibración, voz, aviso de sesión). Ver docs/manuales/accesibilidad.md. |
| `locale_locked` | boolean | não | `false` | true = administración fijó el idioma de esta persona y ella no lo puede cambiar. |

### `approval_request`

Solicitudes de aprobación de una segunda persona y su decisión.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | sim |  | → `warehouse.id` |
| `command_name` | text | não |  |  |
| `payload` | jsonb | não |  |  |
| `reason` | text | não |  |  |
| `impact` | jsonb | não | `'{}'::jsonb` |  |
| `status` | text | não | `'pending'::text` |  |
| `requested_by` | uuid | não |  |  |
| `requested_at` | timestamp with time zone | não | `now()` |  |
| `decided_by` | uuid | sim |  |  |
| `decided_at` | timestamp with time zone | sim |  |  |
| `decision_note` | text | sim |  |  |
| `result` | jsonb | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `audit_chain_head`

Último eslabón de la cadena de auditoría (una sola fila), para sellar el siguiente.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | integer | não |  | chave primária |
| `last_seq` | bigint | não | `0` |  |
| `last_hash` | text | não | `''::text` |  |

### `audit_log`

Auditoría encadenada con hash: cada cambio con antes y después. No se edita ni se borra.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `occurred_at` | timestamp with time zone | não | `clock_timestamp()` |  |
| `actor_kind` | text | não |  |  |
| `actor_id` | uuid | sim |  |  |
| `command_log_id` | uuid | sim |  |  |
| `action` | text | não |  |  |
| `entity` | text | sim |  |  |
| `entity_id` | text | sim |  |  |
| `before` | jsonb | sim |  |  |
| `after` | jsonb | sim |  |  |
| `seal_seq` | bigint | sim |  |  |
| `prev_hash` | text | sim |  |  |
| `hash` | text | sim |  |  |

### `command_failure`

Comandos que fallaron; se guardan aparte para no bloquear reintentos.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | sim |  | → `organization.id` |
| `command_name` | text | não |  |  |
| `idempotency_key` | text | sim |  |  |
| `actor_kind` | text | sim |  |  |
| `actor_id` | uuid | sim |  |  |
| `payload` | jsonb | sim |  |  |
| `error_code` | text | não |  |  |
| `error_message` | text | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `trace_id` | text | sim | `wms.current_trace_id()` | Código de rastreo del comando que falló. |

### `command_log`

Cada comando ejecutado: quién, entrada, resultado y llave de idempotencia.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `command_name` | text | não |  |  |
| `layer` | text | não |  |  |
| `idempotency_key` | text | não |  |  |
| `actor_kind` | text | não |  |  |
| `actor_id` | uuid | sim |  |  |
| `proposed_by_ai` | boolean | não | `false` |  |
| `approval_id` | uuid | sim |  | → `approval_request.id` |
| `source_message_id` | uuid | sim |  |  |
| `import_batch_id` | uuid | sim |  |  |
| `payload` | jsonb | não |  |  |
| `status` | text | não | `'running'::text` |  |
| `result` | jsonb | sim |  |  |
| `started_at` | timestamp with time zone | não | `now()` |  |
| `finished_at` | timestamp with time zone | sim |  |  |
| `trace_id` | text | sim | `wms.current_trace_id()` | Código de rastreo de la petición o trabajo que ejecutó el comando (encabezado x-trace-id). |

### `job`

Cola de trabajos en segundo plano dentro de Postgres (FOR UPDATE SKIP LOCKED).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | sim |  | → `organization.id` |
| `kind` | text | não |  |  |
| `payload` | jsonb | não | `'{}'::jsonb` |  |
| `status` | text | não | `'queued'::text` |  |
| `run_at` | timestamp with time zone | não | `now()` |  |
| `attempts` | integer | não | `0` |  |
| `max_attempts` | integer | não | `5` |  |
| `locked_at` | timestamp with time zone | sim |  |  |
| `last_error` | text | sim |  |  |
| `result` | jsonb | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `finished_at` | timestamp with time zone | sim |  |  |
| `trace_id` | text | sim | `wms.current_trace_id()` | Código de rastreo de quien encoló el trabajo; el worker lo continúa. |

### `outbox_event`

Eventos escritos en la misma transacción que el cambio; el worker los entrega a webhooks.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `event_type` | text | não |  |  |
| `payload` | jsonb | não |  |  |
| `command_log_id` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `published_at` | timestamp with time zone | sim |  |  |
| `trace_id` | text | sim | `wms.current_trace_id()` | Código de rastreo del comando que generó el evento. |

### `role`

Roles con su lista de permisos (nombres de comandos y consultas, con comodines).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `permissions` | text[] | não | `'{}'::text[]` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `description` | text | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |

### `security_alert`

Alertas de seguridad (ráfagas de acciones destructivas, anomalías) y quién las atendió.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `kind` | text | não |  |  |
| `user_id` | uuid | sim |  |  |
| `detail` | jsonb | não | `'{}'::jsonb` |  |
| `resolved_at` | timestamp with time zone | sim |  |  |
| `resolved_by` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `security_event`

Eventos de seguridad que no pasan por el bus: entradas fallidas y exportaciones de reportes.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | sim |  | → `organization.id` |
| `kind` | text | não |  |  |
| `user_id` | uuid | sim |  |  |
| `username` | text | sim |  |  |
| `ip` | text | sim |  |  |
| `detail` | jsonb | não | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `session`

Sesiones abiertas de la app (se guarda el hash del token, no el token).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `user_id` | uuid | não |  | → `app_user.id` |
| `token_hash` | text | não |  |  |
| `mfa_verified` | boolean | não | `false` |  |
| `user_agent` | text | sim |  |  |
| `ip` | text | sim |  |  |
| `expires_at` | timestamp with time zone | não |  |  |
| `revoked_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `last_seen_at` | timestamp with time zone | não | `now()` |  |

### `user_role`

Roles asignados a cada usuario.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `user_id` | uuid | não |  | → `app_user.id` |
| `role_id` | uuid | não |  | → `role.id` |
| `revoked_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `user_scope`

Alcance de cada usuario: qué almacenes y qué dueños puede ver y tocar.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `user_id` | uuid | não |  | → `app_user.id` |
| `warehouse_id` | uuid | sim |  | → `warehouse.id` |
| `owner_id` | uuid | sim |  | → `owner.id` |
| `revoked_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

## Entradas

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `supplier_id` | uuid | sim |  | → `partner.id` |
| `asn_number` | text | não |  |  |
| `status` | text | não | `'open'::text` |  |
| `expected_at` | timestamp with time zone | sim |  |  |
| `reference` | text | sim |  |  |
| `source_message_id` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
| `doc_kind` | text | não | `'asn'::text` |  |
| `source_warehouse_id` | uuid | sim |  | → `warehouse.id` |
| `closed_short` | boolean | não | `false` |  |
| `close_reason` | text | sim |  |  |

### `asn_line`

Líneas esperadas de un aviso de llegada.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `asn_id` | uuid | não |  | → `asn.id` |
| `line_no` | integer | não |  |  |
| `item_id` | uuid | não |  | → `item.id` |
| `expected_qty` | numeric | não |  |  |
| `received_qty` | numeric | não | `0` |  |
| `lot_code` | text | sim |  |  |
| `expiry_date` | date | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `lpn_code` | text | sim |  |  |
| `damaged_qty` | numeric | não | `0` |  |
| `refused_qty` | numeric | não | `0` |  |

### `inbound_inspection`

Inspecciones de calidad de lo recibido y su decisión.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `inspection_number` | text | não |  |  |
| `receipt_id` | uuid | não |  | → `receipt.id` |
| `receipt_line_id` | uuid | não |  | → `receipt_line.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `lpn_id` | uuid | sim |  | → `lpn.id` |
| `supplier_id` | uuid | sim |  | → `partner.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `qty` | numeric | não |  |  |
| `sample_qty` | numeric | não |  |  |
| `hold_reason` | text | não | `'policy'::text` |  |
| `status` | text | não | `'pending'::text` |  |
| `accepted_qty` | numeric | sim |  |  |
| `rejected_qty` | numeric | sim |  |  |
| `disposition` | text | sim |  |  |
| `returned_qty` | numeric | não | `0` |  |
| `note` | text | sim |  |  |
| `decided_by` | uuid | sim |  |  |
| `decided_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `receipt`

Recepciones: lo que realmente llegó, con o sin aviso.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `asn_id` | uuid | sim |  | → `asn.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `receipt_number` | text | não |  |  |
| `dock_location_id` | uuid | não |  | → `location.id` |
| `status` | text | não | `'open'::text` |  |
| `opened_by` | uuid | sim |  |  |
| `closed_at` | timestamp with time zone | sim |  |  |
| `note` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `appointment_id` | uuid | sim |  | → `dock_appointment.id` |
| `arrival` | text | sim |  |  |

### `receipt_discrepancy`

Diferencias de una recepción contra su aviso (faltante, sobrante, artículo no esperado, daño).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `receipt_id` | uuid | sim |  | → `receipt.id` |
| `asn_id` | uuid | sim |  | → `asn.id` |
| `asn_line_id` | uuid | sim |  | → `asn_line.id` |
| `receipt_line_id` | uuid | sim |  | → `receipt_line.id` |
| `item_id` | uuid | sim |  | → `item.id` |
| `kind` | text | não |  |  |
| `qty` | numeric | sim |  |  |
| `expected_qty` | numeric | sim |  |  |
| `received_qty` | numeric | sim |  |  |
| `scanned_code` | text | sim |  |  |
| `description` | text | sim |  |  |
| `reason_code` | text | sim |  |  |
| `detail` | jsonb | não | `'{}'::jsonb` |  |
| `status` | text | não | `'open'::text` |  |
| `assigned_to` | uuid | sim |  |  |
| `resolution` | text | sim |  |  |
| `resolved_by` | uuid | sim |  |  |
| `resolved_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `receipt_line`

Cada captura de recepción: artículo, cantidad, lote, LPN y ubicación de recibo.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `receipt_id` | uuid | não |  | → `receipt.id` |
| `asn_line_id` | uuid | sim |  | → `asn_line.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `lpn_id` | uuid | sim |  | → `lpn.id` |
| `qty` | numeric | não |  |  |
| `stock_status` | text | não |  |  |
| `temperature_c` | numeric | sim |  |  |
| `movement_id` | bigint | sim |  | → `inventory_movement.id` |
| `putaway_task_id` | uuid | sim |  | → `task.id` |
| `voided` | boolean | não | `false` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `uom` | text | sim |  |  |
| `reason_code` | text | sim |  |  |
| `note` | text | sim |  |  |
| `keyed` | boolean | não | `false` |  |
| `replaces_line_id` | uuid | sim |  | → `receipt_line.id` |
| `void_reason` | text | sim |  |  |
| `voided_at` | timestamp with time zone | sim |  |  |
| `voided_by` | uuid | sim |  |  |
| `inspection_id` | uuid | sim |  |  |

## Contagens e ressuprimento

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `name` | text | não |  |  |
| `kind` | text | não |  |  |
| `blind` | boolean | não | `true` |  |
| `criteria` | jsonb | não | `'{}'::jsonb` |  |
| `status` | text | não | `'open'::text` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `closed_at` | timestamp with time zone | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `frozen` | boolean | não | `false` |  |
| `program_id` | uuid | sim |  | → `count_program.id` |
| `close_note` | text | sim |  |  |
| `closed_by` | uuid | sim |  |  |

### `count_result`

Resultados capturados de cada conteo y su diferencia contra el saldo.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `plan_id` | uuid | não |  | → `count_plan.id` |
| `task_id` | uuid | não |  | → `task.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `attempt` | integer | não | `1` |  |
| `system_qty` | numeric | não |  |  |
| `counted_qty` | numeric | não |  |  |
| `variance` | numeric | não |  |  |
| `status` | text | não |  |  |
| `movement_id` | bigint | sim |  | → `inventory_movement.id` |
| `counted_by` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `unit_cost` | numeric | não | `0` |  |
| `decided_by` | uuid | sim |  |  |
| `decision_note` | text | sim |  |  |

### `replenish_rule`

Reglas de reabasto de ubicaciones de surtido (mínimo, máximo y de dónde se surte).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `min_qty` | numeric | não |  |  |
| `max_qty` | numeric | não |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `case_qty` | numeric | sim |  |  |

## Saídas e embalagem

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `order_line_id` | uuid | não |  | → `order_line.id` |
| `balance_id` | uuid | não |  | → `inventory_balance.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `qty` | numeric | não |  |  |
| `picked_qty` | numeric | não | `0` |  |
| `shipped_qty` | numeric | não | `0` |  |
| `staged_location_id` | uuid | sim |  | → `location.id` |
| `pick_task_id` | uuid | sim |  | → `task.id` |
| `status` | text | não | `'open'::text` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `pick_uom` | text | sim |  |  |
| `uom_factor` | numeric | não | `1` |  |

### `carton_type`

Tipos de caja de empaque con medidas y peso máximo (cartonización).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `kind` | text | não | `'box'::text` |  |
| `length_cm` | numeric | não |  |  |
| `width_cm` | numeric | não |  |  |
| `height_cm` | numeric | não |  |  |
| `max_weight_kg` | numeric | não |  |  |
| `tare_kg` | numeric | não | `0` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `nest_rank` | integer | sim |  |  |
| `max_load_height_cm` | numeric | sim |  |  |
| `overhang_cm` | numeric | não | `0` |  |
| `standard` | text | sim |  |  |

### `container`

Contenedor de empaque (caja o tarima) con su peso, medidas y estado.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `order_id` | uuid | não |  | → `outbound_order.id` |
| `code` | text | não |  |  |
| `status` | text | não | `'open'::text` |  |
| `weight_kg` | numeric | sim |  |  |
| `shipment_id` | uuid | sim |  | → `shipment.id` |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `kind` | text | não | `'box'::text` |  |
| `carton_type_id` | uuid | sim |  | → `carton_type.id` |
| `parent_container_id` | uuid | sim |  | → `container.id` |
| `cart_code` | text | sim |  |  |
| `cart_position` | integer | sim |  |  |
| `expected_weight_kg` | numeric | sim |  |  |
| `cancel_reason` | text | sim |  |  |
| `layer` | integer | sim |  |  |
| `height_cm` | numeric | sim |  |  |
| `sorter_lane` | text | sim |  |  |
| `sorted_at` | timestamp with time zone | sim |  |  |

### `container_line`

Contenido de cada contenedor de empaque.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `container_id` | uuid | não |  | → `container.id` |
| `order_line_id` | uuid | não |  | → `order_line.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `qty` | numeric | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `voided_at` | timestamp with time zone | sim |  |  |
| `voided_by` | uuid | sim |  |  |
| `void_reason` | text | sim |  |  |

### `customer_outbound_policy`

Lo que acepta cada cliente (sustitutos, faltantes, vida útil mínima); vacío = se usa el ajuste multinivel.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `customer_id` | uuid | não |  | → `partner.id` |
| `accept_over_ship_pct` | numeric | sim |  |  |
| `shortage_action` | text | sim |  |  |
| `allow_substitution` | boolean | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `min_shelf_life_days` | integer | sim |  |  |
| `min_shelf_life_pct` | numeric | sim |  |  |
| `allocation_strategy` | text | sim |  |  |

### `item_substitute`

Artículos que pueden sustituir a otro al surtir, si el cliente lo acepta.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `substitute_item_id` | uuid | não |  | → `item.id` |
| `customer_id` | uuid | sim |  | → `partner.id` |
| `ratio` | numeric | não | `1` |  |
| `priority` | integer | não | `1` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `order_line`

Líneas de un pedido: artículo, cantidad pedida, asignada, surtida y embarcada.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `order_id` | uuid | não |  | → `outbound_order.id` |
| `line_no` | integer | não |  |  |
| `item_id` | uuid | não |  | → `item.id` |
| `qty` | numeric | não |  |  |
| `lot_code` | text | sim |  |  |
| `allocated_qty` | numeric | não | `0` |  |
| `picked_qty` | numeric | não | `0` |  |
| `packed_qty` | numeric | não | `0` |  |
| `shipped_qty` | numeric | não | `0` |  |
| `short_qty` | numeric | não | `0` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `substituted_qty` | numeric | não | `0` |  |
| `substitute_for_line_id` | uuid | sim |  | → `order_line.id` |
| `over_qty` | numeric | não | `0` |  |
| `shortage_action` | text | sim |  |  |

### `outbound_order`

Pedidos de salida (clientes, tiendas, e-commerce).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `order_number` | text | não |  |  |
| `customer_id` | uuid | sim |  | → `partner.id` |
| `carrier_id` | uuid | sim |  | → `partner.id` |
| `ship_to` | jsonb | não | `'{}'::jsonb` |  |
| `priority` | integer | não | `50` |  |
| `requested_ship_date` | date | sim |  |  |
| `status` | text | não | `'open'::text` |  |
| `wave_id` | uuid | sim |  | → `wave.id` |
| `source_message_id` | uuid | sim |  |  |
| `shipped_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
| `backorder_of` | uuid | sim |  | → `outbound_order.id` |
| `released_at` | timestamp with time zone | sim |  |  |

### `printer`

Impresoras de etiquetas registradas por almacén.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `host` | text | não |  |  |
| `port` | integer | não | `9100` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `shipment`

Embarques: lo que salió, con guía y transportista.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `shipment_number` | text | não |  |  |
| `carrier_id` | uuid | sim |  | → `partner.id` |
| `tracking_number` | text | sim |  |  |
| `status` | text | não | `'shipped'::text` |  |
| `shipped_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `wave`

Olas de surtido que agrupan pedidos.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `wave_number` | text | não |  |  |
| `pick_method` | text | não |  |  |
| `staging_location_id` | uuid | não |  | → `location.id` |
| `status` | text | não | `'planned'::text` |  |
| `criteria` | jsonb | não | `'{}'::jsonb` |  |
| `released_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `template_id` | uuid | sim |  | → `wave_template.id` |
| `cluster_size` | integer | não | `6` |  |
| `replenish_first` | boolean | não | `false` |  |
| `cancel_reason` | text | sim |  |  |

### `wave_template`

Plantillas para armar olas con los mismos criterios.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `owner_id` | uuid | sim |  | → `owner.id` |
| `customer_id` | uuid | sim |  | → `partner.id` |
| `carrier_id` | uuid | sim |  | → `partner.id` |
| `pick_method` | text | não |  |  |
| `staging_location_id` | uuid | não |  | → `location.id` |
| `max_orders` | integer | não | `100` |  |
| `max_priority` | integer | sim |  |  |
| `ship_within_days` | integer | sim |  |  |
| `cutoff_time` | time without time zone | sim |  |  |
| `cluster_size` | integer | não | `6` |  |
| `replenish_first` | boolean | não | `false` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

## Integrações e carga em massa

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `command_name` | text | não |  |  |
| `file_name` | text | sim |  |  |
| `status` | text | não | `'validating'::text` |  |
| `total_rows` | integer | não | `0` |  |
| `valid_rows` | integer | não | `0` |  |
| `invalid_rows` | integer | não | `0` |  |
| `applied_rows` | integer | não | `0` |  |
| `failed_rows` | integer | não | `0` |  |
| `actor_kind` | text | não |  |  |
| `actor_id` | uuid | sim |  |  |
| `note` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `import_column_map`

Mapeos de columnas guardados para repetir una carga con el mismo archivo.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `name` | text | não |  |  |
| `command_name` | text | não |  |  |
| `version` | integer | não |  |  |
| `mapping` | jsonb | não |  |  |
| `suggested_by_ai` | boolean | não | `false` |  |
| `created_by` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `import_row`

Filas de un lote de carga con su resultado.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `batch_id` | uuid | não |  | → `import_batch.id` |
| `row_no` | integer | não |  |  |
| `input` | jsonb | não |  |  |
| `status` | text | não | `'pending'::text` |  |
| `error` | text | sim |  |  |
| `result` | jsonb | sim |  |  |
| `command_log_id` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `inbox_message`

Bandeja de entrada: cada mensaje recibido de un sistema externo y en qué terminó.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `endpoint_id` | uuid | não |  | → `integration_endpoint.id` |
| `message_id` | text | não |  |  |
| `message_type` | text | não |  |  |
| `correlation_id` | text | sim |  |  |
| `content_type` | text | não | `'application/json'::text` |  |
| `body` | text | não |  |  |
| `body_sha256` | text | não |  |  |
| `signature_valid` | boolean | sim |  |  |
| `status` | text | não | `'received'::text` |  |
| `mapping_id` | uuid | sim |  | → `mapping_profile.id` |
| `target_command` | text | sim |  |  |
| `mapped_input` | jsonb | sim |  |  |
| `result` | jsonb | sim |  |  |
| `error` | text | sim |  |  |
| `attempts` | integer | não | `0` |  |
| `received_at` | timestamp with time zone | não | `now()` |  |
| `processed_at` | timestamp with time zone | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `occurred_at` | timestamp with time zone | sim |  |  |
| `source_system` | text | sim |  |  |
| `signature_sha256` | text | sim |  |  |

### `integration_endpoint`

Sistemas externos conectados (ERP, e-commerce, socios EDI) con su firma y llave.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `secret_env` | text | sim |  |  |
| `require_signature` | boolean | não | `true` |  |
| `api_key_id` | uuid | sim |  | → `api_key.id` |
| `x12_sender_id` | text | sim |  |  |
| `x12_receiver_id` | text | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `mapping_profile`

Mapeos versionados de un tipo de mensaje externo a un comando.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `endpoint_id` | uuid | não |  | → `integration_endpoint.id` |
| `message_type` | text | não |  |  |
| `version` | integer | não |  |  |
| `target_command` | text | não |  |  |
| `mapping` | jsonb | não |  |  |
| `active` | boolean | não | `true` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `webhook_delivery`

Cada intento de entrega de un webhook y su respuesta.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `subscription_id` | uuid | não |  | → `webhook_subscription.id` |
| `event_id` | bigint | não |  |  |
| `event_type` | text | não |  |  |
| `attempt` | integer | não |  |  |
| `status_code` | integer | sim |  |  |
| `ok` | boolean | não |  |  |
| `error` | text | sim |  |  |
| `delivered_at` | timestamp with time zone | não | `now()` |  |

### `webhook_subscription`

Suscripciones de webhooks: qué eventos se mandan, a qué URL y en qué formato (JSON o X12).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `endpoint_id` | uuid | não |  | → `integration_endpoint.id` |
| `event_types` | text[] | não |  |  |
| `url` | text | não |  |  |
| `format` | text | não | `'json'::text` |  |
| `x12_set` | text | sim |  |  |
| `active` | boolean | não | `true` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

## Docas e cobrança 3PL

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `event` | text | não |  |  |
| `source_kind` | text | não |  |  |
| `source_id` | text | não |  |  |
| `activity_date` | date | não |  |  |
| `qty` | numeric | não |  |  |
| `rate` | numeric | não |  |  |
| `amount` | numeric | não |  |  |
| `currency` | text | não |  |  |
| `run_id` | uuid | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `billing_rate`

Tarifas de cobro 3PL por dueño (almacenaje, entradas, salidas, servicios).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `event` | text | não |  |  |
| `rate` | numeric | não |  |  |
| `currency` | text | não | `'MXN'::text` |  |
| `valid_from` | date | não | `CURRENT_DATE` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `dock_appointment`

Citas de andén para descargar o cargar.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `dock_location_id` | uuid | não |  | → `location.id` |
| `kind` | text | não |  |  |
| `carrier_id` | uuid | sim |  | → `partner.id` |
| `reference` | text | sim |  |  |
| `starts_at` | timestamp with time zone | não |  |  |
| `ends_at` | timestamp with time zone | não |  |  |
| `status` | text | não | `'scheduled'::text` |  |
| `arrived_at` | timestamp with time zone | sim |  |  |
| `note` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |
| `expected_equipment` | text | sim |  |  |
| `expected_seal` | text | sim |  |  |

### `storage_snapshot`

Unidades guardadas por dueño y almacén al cierre de cada día (base del cobro de almacenaje).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `org_id` | uuid | não |  | → `organization.id` |
| `snapshot_date` | date | não |  | chave primária |
| `warehouse_id` | uuid | não |  | chave primária; → `warehouse.id` |
| `owner_id` | uuid | não |  | chave primária; → `owner.id` |
| `units` | numeric | não |  |  |
| `locations` | integer | não |  |  |

## Endereços e itens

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `class_a` | text | não |  |  |
| `class_b` | text | não |  |  |
| `separation` | text | não | `'location'::text` |  |
| `note` | text | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `location_lock`

Bloqueos de una ubicación (conteo, daño, mantenimiento) con quién, cuándo y por qué.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `direction` | text | não |  |  |
| `reason_code` | text | não |  |  |
| `note` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `released_at` | timestamp with time zone | sim |  |  |
| `released_by` | uuid | sim |  |  |
| `release_note` | text | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `location_slot`

Slot fijo: ubicación dedicada a un artículo, con mínimo y máximo para reabasto.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `min_qty` | numeric | sim |  |  |
| `max_qty` | numeric | sim |  |  |
| `exclusive` | boolean | não | `true` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

## Carregamento do caminhão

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `load_number` | text | não |  |  |
| `carrier_id` | uuid | sim |  | → `partner.id` |
| `vehicle_type` | text | não | `'dry_van'::text` |  |
| `max_weight_kg` | numeric | sim |  |  |
| `max_volume_m3` | numeric | sim |  |  |
| `max_pallet_positions` | integer | sim |  |  |
| `trailer_number` | text | sim |  |  |
| `plates` | text | sim |  |  |
| `trailer_id` | uuid | sim |  |  |
| `driver_name` | text | sim |  |  |
| `dock_location_id` | uuid | sim |  | → `location.id` |
| `departure_from` | timestamp with time zone | sim |  |  |
| `departure_to` | timestamp with time zone | sim |  |  |
| `status` | text | não | `'planned'::text` |  |
| `seal_number` | text | sim |  |  |
| `sealed_at` | timestamp with time zone | sim |  |  |
| `sealed_by` | uuid | sim |  |  |
| `voided_seals` | text[] | não | `'{}'::text[]` |  |
| `partial_close_reason` | text | sim |  |  |
| `closed_at` | timestamp with time zone | sim |  |  |
| `closed_by` | uuid | sim |  |  |
| `shipped_at` | timestamp with time zone | sim |  |  |
| `shipped_by` | uuid | sim |  |  |
| `cancel_reason` | text | sim |  |  |
| `notes` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `load_container`

Cada contenedor subido al camión; si se baja queda con estado removed, quién y por qué.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `load_id` | uuid | não |  | → `load.id` |
| `load_order_id` | uuid | não |  | → `load_order.id` |
| `container_id` | uuid | não |  | → `container.id` |
| `status` | text | não | `'loaded'::text` |  |
| `warnings` | text[] | não | `'{}'::text[]` |  |
| `loaded_at` | timestamp with time zone | não | `now()` |  |
| `loaded_by` | uuid | sim |  |  |
| `removed_at` | timestamp with time zone | sim |  |  |
| `removed_by` | uuid | sim |  |  |
| `remove_reason` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `load_order`

Pedidos asignados a cada parada de una carga.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `load_id` | uuid | não |  | → `load.id` |
| `stop_id` | uuid | não |  | → `load_stop.id` |
| `order_id` | uuid | não |  | → `outbound_order.id` |
| `status` | text | não | `'assigned'::text` |  |
| `volume_m3` | numeric | não | `0` |  |
| `pallet_positions` | numeric | não | `0` |  |
| `shipment_number` | text | sim |  |  |
| `removed_at` | timestamp with time zone | sim |  |  |
| `removed_by` | uuid | sim |  |  |
| `remove_reason` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `load_stop`

Paradas de una carga en orden de entrega.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `load_id` | uuid | não |  | → `load.id` |
| `sequence` | integer | não |  |  |
| `name` | text | não |  |  |
| `customer_id` | uuid | sim |  | → `partner.id` |
| `ship_to` | jsonb | não | `'{}'::jsonb` |  |
| `shipment_numbers` | text[] | não | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

## Pátio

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `direction` | text | não | `'both'::text` |  |
| `refrigerated` | boolean | não | `false` |  |
| `blocked_at` | timestamp with time zone | sim |  |  |
| `blocked_reason` | text | sim |  |  |
| `blocked_by` | uuid | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `yard_area`

Áreas del patio (estacionamiento de remolques, espera).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `kind` | text | não |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `yard_equipment`

Remolques, cajas y tractos que están o estuvieron en el patio.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `kind` | text | não |  |  |
| `carrier_id` | uuid | sim |  | → `partner.id` |
| `number` | text | não |  |  |
| `load_state` | text | não |  |  |
| `refrigerated` | boolean | não | `false` |  |
| `status` | text | não | `'in_yard'::text` |  |
| `hold_reason` | text | sim |  |  |
| `appointment_id` | uuid | sim |  | → `dock_appointment.id` |
| `driver_name` | text | sim |  |  |
| `plate` | text | sim |  |  |
| `seal_arrival` | text | sim |  |  |
| `seal_current` | text | sim |  |  |
| `seal_departure` | text | sim |  |  |
| `load_reference` | text | sim |  |  |
| `load_status` | text | não | `'none'::text` |  |
| `slot_id` | uuid | sim |  | → `yard_slot.id` |
| `door_id` | uuid | sim |  | → `dock_door.id` |
| `arrived_at` | timestamp with time zone | não | `now()` |  |
| `departed_at` | timestamp with time zone | sim |  |  |
| `note` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `yard_event`

Bitácora del patio: entradas, salidas, sellos y movimientos. No se edita.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `equipment_id` | uuid | não |  | → `yard_equipment.id` |
| `kind` | text | não |  |  |
| `from_place` | text | sim |  |  |
| `to_place` | text | sim |  |  |
| `details` | jsonb | não | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `yard_move`

Movimientos de remolques pedidos al patiero (cajón, andén) y su confirmación.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `equipment_id` | uuid | não |  | → `yard_equipment.id` |
| `from_slot_id` | uuid | sim |  | → `yard_slot.id` |
| `from_door_id` | uuid | sim |  | → `dock_door.id` |
| `to_slot_id` | uuid | sim |  | → `yard_slot.id` |
| `to_door_id` | uuid | sim |  | → `dock_door.id` |
| `status` | text | não | `'open'::text` |  |
| `priority` | integer | não | `50` |  |
| `assigned_to` | uuid | sim |  |  |
| `started_at` | timestamp with time zone | sim |  |  |
| `finished_at` | timestamp with time zone | sim |  |  |
| `final_slot_id` | uuid | sim |  | → `yard_slot.id` |
| `final_door_id` | uuid | sim |  | → `dock_door.id` |
| `exception` | text | sim |  |  |
| `note` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `yard_slot`

Cajones del patio donde se estaciona un remolque.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `area_id` | uuid | não |  | → `yard_area.id` |
| `code` | text | não |  |  |
| `refrigerated` | boolean | não | `false` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

## Mão de obra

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `user_id` | uuid | não |  | → `app_user.id` |
| `reason` | text | não |  |  |
| `started_at` | timestamp with time zone | não |  |  |
| `ended_at` | timestamp with time zone | sim |  |  |
| `note` | text | sim |  |  |
| `voided_at` | timestamp with time zone | sim |  |  |
| `void_reason` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `labor_standard`

Estándares de tiempo por tipo de tarea y almacén (solo uno vigente a la vez).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `task_kind` | text | não |  |  |
| `fixed_seconds` | numeric | não |  |  |
| `per_unit_seconds` | numeric | não | `0` |  |
| `per_location_seconds` | numeric | não | `0` |  |
| `valid_from` | timestamp with time zone | não | `now()` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `note` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

## Controle de estoque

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | sim |  | → `warehouse.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `category` | text | não |  |  |
| `direction` | text | não | `'both'::text` |  |
| `requires_approval` | boolean | não | `false` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `count_plan_location`

Ubicaciones que cubre un plan de conteo.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `plan_id` | uuid | não |  | → `count_plan.id` |
| `location_id` | uuid | não |  | → `location.id` |

### `count_program`

Programas de conteo cíclico (ABC, por zona) que generan planes solos.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `name` | text | não |  |  |
| `a_days` | integer | não |  |  |
| `b_days` | integer | não |  |  |
| `c_days` | integer | não |  |  |
| `abc_window_days` | integer | não | `90` |  |
| `max_locations_per_day` | integer | sim |  |  |
| `blind` | boolean | não | `true` |  |
| `active` | boolean | não | `true` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `count_program_run`

Una corrida por programa y día: generar dos veces el mismo día no duplica.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `program_id` | uuid | não |  | → `count_program.id` |
| `run_date` | date | não |  |  |
| `plan_id` | uuid | sim |  | → `count_plan.id` |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `inventory_hold`

Retenciones de inventario (por lote, artículo o ubicación) con motivo y quién las liberó.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | sim |  | → `warehouse.id` |
| `kind` | text | não |  |  |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `item_id` | uuid | sim |  | → `item.id` |
| `owner_id` | uuid | sim |  | → `owner.id` |
| `location_id` | uuid | sim |  | → `location.id` |
| `reason_code` | text | não |  |  |
| `reason` | text | não |  |  |
| `placed_by` | uuid | não |  |  |
| `placed_at` | timestamp with time zone | não | `now()` |  |
| `released_by` | uuid | sim |  |  |
| `released_at` | timestamp with time zone | sim |  |  |
| `release_note` | text | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `transfer_line`

Líneas de un traspaso: artículo, cantidad enviada y recibida.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `transfer_id` | uuid | não |  | → `transfer_order.id` |
| `line_no` | integer | não |  |  |
| `item_id` | uuid | não |  | → `item.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `qty` | numeric | não |  |  |
| `shipped_qty` | numeric | não | `0` |  |
| `received_qty` | numeric | não | `0` |  |
| `damaged_qty` | numeric | não | `0` |  |
| `over_qty` | numeric | não | `0` |  |
| `short_qty` | numeric | não | `0` |  |
| `returned_qty` | numeric | não | `0` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `transfer_order`

Traspasos entre almacenes de la organización.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `number` | text | não |  |  |
| `from_warehouse_id` | uuid | não |  | → `warehouse.id` |
| `to_warehouse_id` | uuid | não |  | → `warehouse.id` |
| `status` | text | não | `'open'::text` |  |
| `transit_location_id` | uuid | sim |  | → `location.id` |
| `transit_lpn_id` | uuid | sim |  | → `lpn.id` |
| `note` | text | sim |  |  |
| `close_note` | text | sim |  |  |
| `shipped_at` | timestamp with time zone | sim |  |  |
| `closed_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

## Devoluções e RTV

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `location_id` | uuid | não |  | → `location.id` |
| `stock_status` | text | não |  |  |
| `qty` | numeric | não |  |  |
| `method` | text | não |  |  |
| `witness` | text | não |  |  |
| `evidence_ref` | text | não |  |  |
| `reason` | text | não |  |  |
| `reference_kind` | text | sim |  |  |
| `reference_id` | uuid | sim |  |  |
| `movement_id` | bigint | sim |  | → `inventory_movement.id` |
| `approval_id` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `return_inspection`

Inspección de lo devuelto y su destino (reacomodar, reparar, destruir, regresar al proveedor).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `receipt_line_id` | uuid | não |  | → `return_receipt_line.id` |
| `qty` | numeric | não |  |  |
| `disposition` | text | não |  |  |
| `reason` | text | sim |  |  |
| `to_location_id` | uuid | sim |  | → `location.id` |
| `movement_id` | bigint | sim |  | → `inventory_movement.id` |
| `vas_task_id` | uuid | sim |  |  |
| `disposal_id` | uuid | sim |  |  |
| `approval_id` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `return_receipt`

Recepciones de devoluciones.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `rma_id` | uuid | não |  | → `rma.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `status` | text | não | `'open'::text` |  |
| `opened_by` | uuid | sim |  |  |
| `closed_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `return_receipt_line`

Lo recibido en una devolución, línea por línea.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `return_receipt_id` | uuid | não |  | → `return_receipt.id` |
| `rma_id` | uuid | não |  | → `rma.id` |
| `rma_line_id` | uuid | não |  | → `rma_line.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `location_id` | uuid | não |  | → `location.id` |
| `stock_status` | text | não |  |  |
| `condition` | text | não | `'good'::text` |  |
| `flags` | text[] | não | `'{}'::text[]` |  |
| `qty` | numeric | não |  |  |
| `inspected_qty` | numeric | não | `0` |  |
| `movement_id` | bigint | sim |  | → `inventory_movement.id` |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `rma`

Autorizaciones de devolución de clientes (RMA).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `rma_number` | text | não |  |  |
| `order_id` | uuid | sim |  | → `outbound_order.id` |
| `customer_id` | uuid | sim |  | → `partner.id` |
| `kind` | text | não | `'authorized'::text` |  |
| `status` | text | não | `'open'::text` |  |
| `reason` | text | não |  |  |
| `valid_until` | date | sim |  |  |
| `closed_at` | timestamp with time zone | sim |  |  |
| `close_reason` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `rma_line`

Líneas autorizadas de una devolución.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `rma_id` | uuid | não |  | → `rma.id` |
| `line_no` | integer | não |  |  |
| `item_id` | uuid | não |  | → `item.id` |
| `order_line_id` | uuid | sim |  | → `order_line.id` |
| `authorized_qty` | numeric | não |  |  |
| `received_qty` | numeric | não | `0` |  |
| `reason_code` | text | sim |  |  |
| `serial` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `rtv_line`

Líneas de una devolución al proveedor.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `rtv_id` | uuid | não |  | → `rtv_order.id` |
| `line_no` | integer | não |  |  |
| `item_id` | uuid | não |  | → `item.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `qty` | numeric | não |  |  |
| `picked_qty` | numeric | não | `0` |  |
| `shipped_qty` | numeric | não | `0` |  |
| `from_statuses` | text[] | não | `ARRAY['quarantine'::text, 'damaged'::text, 'hold'::text]` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `rtv_order`

Devoluciones al proveedor (RTV).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `rtv_number` | text | não |  |  |
| `supplier_id` | uuid | não |  | → `partner.id` |
| `vendor_auth` | text | sim |  |  |
| `reason` | text | não |  |  |
| `status` | text | não | `'open'::text` |  |
| `carrier_id` | uuid | sim |  | → `partner.id` |
| `tracking_number` | text | sim |  |  |
| `shipped_at` | timestamp with time zone | sim |  |  |
| `cancel_reason` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `rtv_pick`

Cada surtido de RTV: de dónde salió y a qué mesa de embarque fue.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `rtv_line_id` | uuid | não |  | → `rtv_line.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `from_location_id` | uuid | não |  | → `location.id` |
| `to_location_id` | uuid | não |  | → `location.id` |
| `stock_status` | text | não |  |  |
| `qty` | numeric | não |  |  |
| `movement_id` | bigint | sim |  | → `inventory_movement.id` |
| `status` | text | não | `'staged'::text` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

## Kits e VAS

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `kit_item_id` | uuid | não |  | → `item.id` |
| `version` | integer | não |  |  |
| `note` | text | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `kit_bom_line`

Componentes de una lista de materiales de kit.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `bom_id` | uuid | não |  | → `kit_bom.id` |
| `component_item_id` | uuid | não |  | → `item.id` |
| `qty_per` | numeric | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `vas_task`

Servicios de valor agregado (etiquetar, reempacar, armar exhibidor) y su avance.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `kind` | text | não |  |  |
| `instructions` | text | não |  |  |
| `order_id` | uuid | sim |  | → `outbound_order.id` |
| `order_line_id` | uuid | sim |  | → `order_line.id` |
| `reference_kind` | text | sim |  |  |
| `reference_id` | uuid | sim |  |  |
| `item_id` | uuid | sim |  | → `item.id` |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `serial` | text | sim |  |  |
| `location_id` | uuid | sim |  | → `location.id` |
| `qty` | numeric | não |  |  |
| `done_qty` | numeric | não | `0` |  |
| `status` | text | não | `'open'::text` |  |
| `assigned_to` | uuid | sim |  |  |
| `started_at` | timestamp with time zone | sim |  |  |
| `finished_at` | timestamp with time zone | sim |  |  |
| `outcome` | text | sim |  |  |
| `note` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `work_order`

Órdenes de trabajo para armar o desarmar kits.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `owner_id` | uuid | não |  | → `owner.id` |
| `wo_number` | text | não |  |  |
| `kind` | text | não |  |  |
| `kit_item_id` | uuid | não |  | → `item.id` |
| `bom_id` | uuid | não |  | → `kit_bom.id` |
| `station_location_id` | uuid | não |  | → `location.id` |
| `qty_planned` | numeric | não |  |  |
| `qty_done` | numeric | não | `0` |  |
| `status` | text | não | `'open'::text` |  |
| `cancel_reason` | text | sim |  |  |
| `finished_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `work_order_component`

Componentes apartados y consumidos por una orden de trabajo.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `work_order_id` | uuid | não |  | → `work_order.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `qty_per` | numeric | não |  |  |
| `required_qty` | numeric | não |  |  |
| `staged_qty` | numeric | não | `0` |  |
| `consumed_qty` | numeric | não | `0` |  |
| `returned_qty` | numeric | não | `0` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

## Contêineres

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `lpn_id` | uuid | não |  | → `lpn.id` |
| `event` | text | não |  |  |
| `from_location_id` | uuid | sim |  | → `location.id` |
| `to_location_id` | uuid | sim |  | → `location.id` |
| `parent_lpn_id` | uuid | sim |  | → `lpn.id` |
| `detail` | jsonb | não | `'{}'::jsonb` |  |
| `command_log_id` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `pallet_rule`

Límites de tarima que pide un cliente o un transportista (peso, altura, camas).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `partner_id` | uuid | não |  | → `partner.id` |
| `carton_type_id` | uuid | sim |  | → `carton_type.id` |
| `max_height_cm` | numeric | sim |  |  |
| `max_weight_kg` | numeric | sim |  |  |
| `allow_mixed_items` | boolean | não | `true` |  |
| `note` | text | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

## Regras de armazenagem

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `zone_id` | uuid | sim |  | → `zone.id` |
| `code` | text | não |  |  |
| `width_m` | numeric | sim |  |  |
| `length_m` | numeric | sim |  |  |
| `equipment` | text | não | `'manual'::text` |  |
| `one_way` | boolean | não | `false` |  |
| `note` | text | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `item_family`

Familias de artículo (departamento, familia, subfamilia), otro nivel de la configuración multinivel.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `parent_id` | uuid | sim |  | → `item_family.id` |
| `level` | text | não |  |  |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `description` | text | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `rack`

Racks (estructuras) de un pasillo: medidas, niveles y datos de la placa del fabricante (carga por nivel, por bahía y por marco). Los usan las reglas de carga y de segregación.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `zone_id` | uuid | não |  | → `zone.id` |
| `aisle_code` | text | não |  |  |
| `code` | text | não |  |  |
| `rack_type` | text | não | `'selective'::text` |  |
| `height_cm` | numeric | não |  |  |
| `width_cm` | numeric | não |  |  |
| `depth_cm` | numeric | não |  |  |
| `levels` | integer | não |  |  |
| `positions_per_level` | integer | não | `1` |  |
| `level_load_kg` | numeric | sim |  | Carga por par de largueros (nivel), la misma para todos los niveles. level_loads_kg manda si se captura. |
| `bay_load_kg` | numeric | sim |  | Carga total de la bahía. |
| `level_heights_cm` | numeric[] | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
| `level_loads_kg` | numeric[] | sim |  | Carga por par de largueros de cada nivel, de abajo hacia arriba, según la placa. |
| `frame_load_kg` | numeric | sim |  | Carga que aguanta un marco según la placa. La bahía no pasa de este valor (así ningún marco, que comparte carga con la bahía vecina, se pasa). |
| `manufacturer` | text | sim |  |  |
| `plate_reference` | text | sim |  |  |

### `rotation_override`

Cada vez que se surtió o asignó un lote fuera de la rotación (FIFO/FEFO). Es bitácora.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `order_line_id` | uuid | sim |  | → `order_line.id` |
| `task_id` | uuid | sim |  |  |
| `lot_id` | uuid | sim |  | → `lot.id` |
| `expected_lot_id` | uuid | sim |  | → `lot.id` |
| `strategy` | text | não |  |  |
| `reason` | text | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `storage_group`

Grupos de almacenaje (por ejemplo inflamables o alimentos) para segregar inventario.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `category` | text | não | `'other'::text` |  |
| `description` | text | sim |  |  |
| `preferred_zone_codes` | text[] | não | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `storage_group_member`

Qué artículos, clases o familias pertenecen a cada grupo de almacenaje.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `group_id` | uuid | não |  | → `storage_group.id` |
| `target_kind` | text | não |  |  |
| `target_id` | uuid | não |  |  |
| `mode` | text | não | `'include'::text` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `storage_group_restriction`

Qué grupos acepta (lista blanca) o rechaza (lista negra) una zona o ubicación.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `target_kind` | text | não |  |  |
| `target_id` | uuid | não |  |  |
| `group_id` | uuid | não |  | → `storage_group.id` |
| `mode` | text | não |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `storage_group_rule`

Reglas entre dos grupos: no en la misma ubicación, pasillo o zona, o uno nunca encima del otro.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `group_a` | uuid | não |  | → `storage_group.id` |
| `group_b` | uuid | não |  | → `storage_group.id` |
| `separation` | text | não |  |  |
| `warehouse_id` | uuid | sim |  | → `warehouse.id` |
| `zone_id` | uuid | sim |  | → `zone.id` |
| `note` | text | sim |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

## Regras próprias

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `description` | text | não | `''::text` |  |
| `hook` | text | não |  |  |
| `status` | text | não | `'draft'::text` |  |
| `priority` | integer | não | `100` |  |
| `on_error` | text | não | `'ignore'::text` |  |
| `scope_kind` | text | não | `'org'::text` |  |
| `scope_id` | uuid | sim |  |  |
| `scope_code` | text | sim |  |  |
| `definition` | jsonb | não |  |  |
| `version` | integer | não | `1` |  |
| `template` | text | sim |  |  |
| `activated_at` | timestamp with time zone | sim |  |  |
| `activated_by` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `custom_rule_event`

Bitácora de cada vez que una regla propia actuó (bloqueó, avisó, pidió aprobación...).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `rule_id` | uuid | sim |  | → `custom_rule.id` |
| `rule_code` | text | não |  |  |
| `rule_version` | integer | não |  |  |
| `hook` | text | não |  |  |
| `outcome` | text | não |  |  |
| `message` | text | sim |  |  |
| `command_name` | text | sim |  |  |
| `command_log_id` | uuid | sim |  |  |
| `detail` | jsonb | não | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `custom_rule_version`

Versiones publicadas de cada regla propia; nunca se editan, se publica otra.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `rule_id` | uuid | não |  | → `custom_rule.id` |
| `version` | integer | não |  |  |
| `name` | text | não |  |  |
| `description` | text | não | `''::text` |  |
| `priority` | integer | não |  |  |
| `on_error` | text | não |  |  |
| `scope_kind` | text | não |  |  |
| `scope_id` | uuid | sim |  |  |
| `scope_code` | text | sim |  |  |
| `definition` | jsonb | não |  |  |
| `note` | text | sim |  |  |
| `reverted_from` | integer | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

## Administração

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `entity` | text | não |  |  |
| `code` | text | não |  |  |
| `label` | text | não |  |  |
| `data_type` | text | não |  |  |
| `required` | boolean | não | `false` |  |
| `options` | text[] | não | `'{}'::text[]` |  |
| `min_value` | numeric | sim |  |  |
| `max_value` | numeric | sim |  |  |
| `max_length` | integer | sim |  |  |
| `help` | text | sim |  |  |
| `sort_order` | integer | não | `0` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `custom_field_value`

Valores capturados de los campos personalizados.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `field_id` | uuid | não |  | → `custom_field.id` |
| `entity` | text | não |  |  |
| `entity_id` | uuid | não |  |  |
| `owner_id` | uuid | sim |  | → `owner.id` |
| `value` | jsonb | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `item_warehouse`

Perfil del artículo en un almacén: nivel de ajuste artículo-almacén.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `item_id` | uuid | não |  | → `item.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |

### `report_def`

Reportes guardados por la organización, sin SQL a mano.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `name` | text | não |  |  |
| `description` | text | sim |  |  |
| `source` | text | não |  |  |
| `definition` | jsonb | não |  |  |
| `shared_roles` | text[] | não | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `view_pref`

Vistas personalizadas de las tablas de la app (columnas, filtros, orden) por usuario o por rol.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `view_key` | text | não |  |  |
| `user_id` | uuid | sim |  | → `app_user.id` |
| `role_id` | uuid | sim |  | → `role.id` |
| `name` | text | não |  |  |
| `is_default` | boolean | não | `false` |  |
| `config` | jsonb | não |  |  |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

## Equipamentos externos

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `code` | text | não |  |  |
| `name` | text | não |  |  |
| `kind` | text | não |  |  |
| `protocol` | text | não |  |  |
| `config` | jsonb | não | `'{}'::jsonb` |  |
| `token_hash` | text | não |  |  |
| `prev_token_hash` | text | sim |  |  |
| `prev_token_valid_until` | timestamp with time zone | sim |  |  |
| `status` | text | não | `'active'::text` |  |
| `assigned_user_id` | uuid | sim |  | → `app_user.id` |
| `station_location_id` | uuid | sim |  | → `location.id` |
| `gateway_id` | uuid | sim |  | → `device.id` |
| `archived_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

### `device_command`

Órdenes del WMS para un equipo (imprimir, desviar, prender luz...) y su confirmación.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não |  | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `device_id` | uuid | não |  | → `device.id` |
| `type` | text | não |  |  |
| `body` | jsonb | não |  |  |
| `status` | text | não | `'queued'::text` |  |
| `attempts` | integer | não | `0` |  |
| `reference` | jsonb | não | `'{}'::jsonb` |  |
| `command_log_id` | uuid | sim |  |  |
| `expires_at` | timestamp with time zone | não |  |  |
| `sent_at` | timestamp with time zone | sim |  |  |
| `done_at` | timestamp with time zone | sim |  |  |
| `result_ok` | boolean | sim |  |  |
| `result_reason` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `device_exception`

Excepciones de equipos que una persona debe atender.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `device_id` | uuid | sim |  | → `device.id` |
| `kind` | text | não |  |  |
| `message` | text | não |  |  |
| `detail` | jsonb | não | `'{}'::jsonb` |  |
| `status` | text | não | `'open'::text` |  |
| `resolution` | text | sim |  |  |
| `resolved_at` | timestamp with time zone | sim |  |  |
| `resolved_by` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

### `device_input`

Lecturas de un equipo para la pistola de un usuario (escaneo, peso, RFID).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `user_id` | uuid | não |  | → `app_user.id` |
| `device_id` | uuid | não |  | → `device.id` |
| `kind` | text | não |  |  |
| `data` | jsonb | não |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `device_journal`

Bitácora de lo que entra y sale de cada equipo (eventos, órdenes, confirmaciones).

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | bigint | não | `identidade (automático)` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `device_id` | uuid | sim |  | → `device.id` |
| `direction` | text | não |  |  |
| `kind` | text | não |  |  |
| `message_id` | uuid | sim |  |  |
| `status` | text | não |  |  |
| `detail` | jsonb | não | `'{}'::jsonb` |  |
| `command_log_id` | uuid | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `device_presence`

Última señal de vida de cada equipo y su última lectura de peso.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `device_id` | uuid | não |  | chave primária; → `device.id` |
| `org_id` | uuid | não |  | → `organization.id` |
| `last_seen_at` | timestamp with time zone | não | `now()` |  |
| `last_ip` | text | sim |  |  |
| `info` | jsonb | não | `'{}'::jsonb` |  |
| `weight_grams` | numeric | sim |  |  |
| `weight_stable` | boolean | sim |  |  |
| `weight_at` | timestamp with time zone | sim |  |  |

## observabilidad

```mermaid
erDiagram
  error_group {
    uuid id PK
  }
```

### `error_group`

Errores agrupados por huella (mismo error en el mismo lugar): conteo, primera y última vez y códigos de rastreo de ejemplo. Lo leen la pantalla Errores y view.errors.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | sim |  | → `organization.id` |
| `fingerprint` | text | não |  |  |
| `source` | text | não |  |  |
| `level` | text | não |  |  |
| `code` | text | não |  |  |
| `where_at` | text | não | `''::text` |  |
| `message` | text | não |  |  |
| `stack` | text | sim |  |  |
| `count` | bigint | não | `1` |  |
| `first_seen_at` | timestamp with time zone | não | `now()` |  |
| `last_seen_at` | timestamp with time zone | não | `now()` |  |
| `last_trace_id` | text | sim |  |  |
| `trace_ids` | text[] | não | `'{}'::text[]` |  |
| `last_user_id` | uuid | sim |  |  |
| `release` | text | sim |  |  |
| `resolved_at` | timestamp with time zone | sim |  |  |
| `resolved_by` | uuid | sim |  |  |
| `resolve_note` | text | sim |  |  |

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `session_id` | uuid | não |  |  |
| `parent_id` | uuid | sim |  |  |
| `actor_kind` | text | não |  |  |
| `actor_id` | uuid | sim |  |  |
| `kind` | text | não |  |  |
| `intent` | text | sim |  |  |
| `message` | text | sim |  |  |
| `tools` | jsonb | não | `'[]'::jsonb` |  |
| `proposal` | jsonb | sim |  |  |
| `confirmation` | jsonb | sim |  |  |
| `result` | jsonb | sim |  |  |
| `status` | text | não |  |  |
| `provider` | text | sim |  |  |
| `model` | text | sim |  |  |
| `sent_external` | boolean | não | `false` |  |
| `trace_id` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |

### `ai_user_choice`

Proveedor y modelo de IA que eligió una persona, si su organización lo permite.

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `org_id` | uuid | não |  | chave primária; → `organization.id` |
| `user_id` | uuid | não |  | chave primária; → `app_user.id` |
| `provider` | text | sim |  |  |
| `model` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `row_version` | integer | não | `1` |  |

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | sim |  | → `warehouse.id`; Vacío = toda la organización; lleno = solo ese almacén (manda sobre el de la organización). |
| `kind` | text | não |  | flow, macro, command_text o process. |
| `key` | text | não |  | Id del flujo, código de la macro, nombre del comando o id del proceso (recepcion, acomodo, conteo_ciclico, surtido_embarque, reabasto, devoluciones, traspasos, integraciones). |
| `version` | integer | não |  |  |
| `status` | text | não | `'draft'::text` |  |
| `definition` | jsonb | não |  | Lo diseñado. No se cambia después de guardarse. |
| `problems` | jsonb | não | `'[]'::jsonb` |  |
| `doc_md` | text | sim |  | Documentación generada al publicar (Markdown con diagrama Mermaid). |
| `note` | text | sim |  |  |
| `based_on` | integer | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `published_at` | timestamp with time zone | sim |  |  |
| `published_by` | uuid | sim |  |  |
| `retired_at` | timestamp with time zone | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |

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

| Coluna | Tipo | Nulo | Padrão | Descrição |
|---|---|---|---|---|
| `id` | uuid | não | `gen_random_uuid()` | chave primária |
| `org_id` | uuid | não |  | → `organization.id` |
| `warehouse_id` | uuid | não |  | → `warehouse.id` |
| `location_id` | uuid | não |  | → `location.id` |
| `rule` | text | não |  | Norma que se salta: heavy_height, heavy_level, load_height o safety_data_missing. |
| `item_id` | uuid | sim |  | → `item.id`; Vacío = cualquier artículo en esa ubicación. |
| `reason` | text | não |  |  |
| `max_uses` | integer | não | `1` |  |
| `used_count` | integer | não | `0` | Veces que ya se usó (no pasa de max_uses). |
| `expires_at` | timestamp with time zone | não |  |  |
| `revoked_at` | timestamp with time zone | sim |  |  |
| `revoked_by` | uuid | sim |  |  |
| `revoke_reason` | text | sim |  |  |
| `created_at` | timestamp with time zone | não | `now()` |  |
| `created_by` | uuid | sim |  |  |
| `updated_at` | timestamp with time zone | não | `now()` |  |
| `updated_by` | uuid | sim |  |  |
| `row_version` | integer | não | `1` |  |
