# 数据库

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/db/migrations` 中的迁移脚本，从刚迁移完的数据库目录中读取），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

`wms` 模式：130 张表。所有表都有 `org_id`（组织），行级安全（RLS）把各组织隔开；有 `owner_id` 的表还按货主隔开。应用不能删除或清空表（其角色没有 DELETE 和 TRUNCATE）：什么都不删除，只归档（`archived_at`）。库存只通过不可更改的流水（`inventory_movement`）变动，流水会更新余额（`inventory_balance`）。详见[技术手册第 6 节](../../manuales/tecnico/estandar.md#6-datos-aislamiento-sin-borrados-movimientos-y-saldo)。

每张表的说明来自其 `COMMENT ON TABLE`。新建表时，请在同一迁移中添加。为便于阅读，图中不画 `org_id` 和 `*_by` 列（谁创建或修改了记录）。

表和列的说明是数据库注释，使用西班牙语。

## 领域

- [核心：组织、仓库、商品和库存](#核心组织仓库商品和库存) (17)
- [核心：用户、安全和日志](#核心用户安全和日志) (15)
- [入库](#入库) (6)
- [盘点与补货](#盘点与补货) (3)
- [出库与包装](#出库与包装) (12)
- [集成与批量导入](#集成与批量导入) (8)
- [月台与 3PL 计费](#月台与-3pl-计费) (4)
- [库位和商品](#库位和商品) (3)
- [装车](#装车) (4)
- [场院](#场院) (6)
- [人效管理](#人效管理) (2)
- [库存管控](#库存管控) (7)
- [退货与 RTV](#退货与-rtv) (9)
- [组套与增值服务](#组套与增值服务) (5)
- [容器](#容器) (2)
- [存储规则](#存储规则) (8)
- [自定义规则](#自定义规则) (3)
- [系统管理](#系统管理) (5)
- [外部设备](#外部设备) (6)
- [observabilidad](#observabilidad) (1)
- [chatbot](#chatbot) (2)
- [disenador flujos](#disenador-flujos) (1)
- [normas seguridad ubicacion](#normas-seguridad-ubicacion) (1)

## 核心：组织、仓库、商品和库存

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `lpn_id` | uuid | 是 |  | → `lpn.id` |
| `status` | text | 否 | `'available'::text` |  |
| `qty` | numeric | 否 | `0` |  |
| `allocated_qty` | numeric | 否 | `0` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |

### `inventory_movement`

Movimientos de inventario inmutables: la fuente de verdad de la que sale el saldo.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `movement_type` | text | 否 |  |  |
| `category` | text | 否 | `'operational'::text` |  |
| `item_id` | uuid | 否 |  | → `item.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `from_location_id` | uuid | 是 |  | → `location.id` |
| `from_lpn_id` | uuid | 是 |  | → `lpn.id` |
| `from_status` | text | 是 |  |  |
| `to_location_id` | uuid | 是 |  | → `location.id` |
| `to_lpn_id` | uuid | 是 |  | → `lpn.id` |
| `to_status` | text | 是 |  |  |
| `qty` | numeric | 否 |  |  |
| `reason_code` | text | 是 |  |  |
| `note` | text | 是 |  |  |
| `corrects_movement_id` | bigint | 是 |  | → `inventory_movement.id` |
| `reference_kind` | text | 是 |  |  |
| `reference_id` | uuid | 是 |  |  |
| `command_log_id` | uuid | 是 |  |  |
| `import_batch_id` | uuid | 是 |  |  |
| `source_message_id` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `actual_weight_kg` | numeric | 是 |  |  |

### `item`

Catálogo de artículos (SKU) de cada dueño, con su control de lote, serie y caducidad.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `item_class_id` | uuid | 是 |  | → `item_class.id` |
| `sku` | text | 否 |  |  |
| `description` | text | 否 |  |  |
| `base_uom` | text | 否 | `'PZA'::text` |  |
| `lot_controlled` | boolean | 否 | `false` |  |
| `serial_controlled` | boolean | 否 | `false` |  |
| `expiry_controlled` | boolean | 否 | `false` |  |
| `weight_kg` | numeric | 是 |  |  |
| `attributes` | jsonb | 否 | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
| `temperature_class` | text | 否 | `'ambient'::text` |  |
| `hazard_class` | text | 是 |  |  |
| `controlled` | boolean | 否 | `false` |  |
| `catch_weight` | boolean | 否 | `false` |  |
| `length_cm` | numeric | 是 |  |  |
| `width_cm` | numeric | 是 |  |  |
| `height_cm` | numeric | 是 |  |  |
| `fragile` | boolean | 否 | `false` |  |
| `ship_alone` | boolean | 否 | `false` |  |
| `item_family_id` | uuid | 是 |  | → `item_family.id` |

### `item_barcode`

Códigos de barras de un artículo y la unidad que representa cada uno.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `barcode` | text | 否 |  |  |
| `uom` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `item_class`

Clases de artículo (jerarquía), un nivel de la configuración multinivel.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `parent_id` | uuid | 是 |  | → `item_class.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `item_uom`

Unidades de medida de un artículo (pieza, caja, tarima) y su factor de conversión.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `uom` | text | 否 |  |  |
| `factor` | numeric | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `level` | text | 是 |  |  |
| `length_cm` | numeric | 是 |  |  |
| `width_cm` | numeric | 是 |  |  |
| `height_cm` | numeric | 是 |  |  |
| `weight_kg` | numeric | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `ti` | integer | 是 |  |  |
| `hi` | integer | 是 |  |  |
| `stack_limit` | integer | 是 |  |  |
| `this_side_up` | boolean | 否 | `false` |  |

### `location`

Ubicaciones físicas donde vive el inventario, con su zona, tipo, orden de recorrido y estado.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `zone_id` | uuid | 否 |  | → `zone.id` |
| `location_type_id` | uuid | 是 |  | → `location_type.id` |
| `code` | text | 否 |  |  |
| `role` | text | 否 | `'storage'::text` |  |
| `pick_sequence` | integer | 否 | `0` |  |
| `max_units` | numeric | 是 |  |  |
| `max_weight_kg` | numeric | 是 |  |  |
| `allow_mixed_items` | boolean | 否 | `true` |  |
| `allow_mixed_lots` | boolean | 否 | `true` |  |
| `attributes` | jsonb | 否 | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
| `aisle` | text | 是 |  |  |
| `bay` | text | 是 |  |  |
| `level` | text | 是 |  |  |
| `position` | text | 是 |  |  |
| `putaway_sequence` | integer | 否 | `0` |  |
| `kind` | text | 否 | `'shelf'::text` |  |
| `height_cm` | numeric | 是 |  |  |
| `width_cm` | numeric | 是 |  |  |
| `depth_cm` | numeric | 是 |  |  |
| `max_volume_m3` | numeric | 是 |  |  |
| `capacity_uom` | text | 是 |  |  |
| `capacity_uom_qty` | numeric | 是 |  |  |
| `temperature_class` | text | 否 | `'ambient'::text` |  |
| `controlled` | boolean | 否 | `false` |  |
| `hazmat_approved` | boolean | 否 | `false` |  |
| `allow_mixed_owners` | boolean | 否 | `true` |  |
| `allow_mixed_expiry` | boolean | 否 | `true` |  |
| `parent_location_id` | uuid | 是 |  | → `location.id` |
| `rack_id` | uuid | 是 |  | → `rack.id` |
| `floor_height_cm` | numeric | 是 |  |  |

### `location_type`

Tipos de ubicación con su capacidad y medidas (rack selectivo, piso, entrepaño...).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `lot`

Lotes de un artículo con caducidad y estado.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `lot_code` | text | 否 |  |  |
| `expiry_date` | date | 是 |  |  |
| `manufactured_on` | date | 是 |  |  |
| `on_hold` | boolean | 否 | `false` |  |
| `hold_reason` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `lpn`

Contenedores con matrícula (LPN): tarimas, cajas y contenedores anidados.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `code` | text | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `parent_lpn_id` | uuid | 是 |  | → `lpn.id` |
| `carton_type_id` | uuid | 是 |  | → `carton_type.id` |
| `kind` | text | 否 | `'pallet'::text` |  |
| `status` | text | 否 | `'active'::text` |  |
| `location_id` | uuid | 是 |  | → `location.id` |
| `weight_kg` | numeric | 是 |  |  |
| `height_cm` | numeric | 是 |  |  |
| `is_sscc` | boolean | 否 | `false` |  |
| `closed_at` | timestamp with time zone | 是 |  |  |
| `closed_by` | uuid | 是 |  |  |
| `void_reason` | text | 是 |  |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `epc` | text | 是 |  |  |

### `organization`

Cada empresa que usa la instalación. Todas las tablas llevan org_id y la seguridad por filas (RLS) separa una de otra.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 是 | `计算列：id` |  |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `owner`

Dueños del inventario (el propio almacén o los clientes de un 3PL o de una plaza comercial).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `partner`

Socios de negocio: proveedores, clientes y transportistas.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `kind` | text | 否 |  |  |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `contact` | jsonb | 否 | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `setting`

Valores de la configuración multinivel: llave, nivel (organización, almacén, zona, artículo...) y valor.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `scope_kind` | text | 否 |  |  |
| `scope_id` | uuid | 是 |  |  |
| `key` | text | 否 |  |  |
| `value` | jsonb | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |

### `task`

Tareas de piso (acomodo, surtido, reabasto, conteo, movimiento) con su estado y quién las tomó.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `kind` | text | 否 |  |  |
| `status` | text | 否 | `'open'::text` |  |
| `priority` | integer | 否 | `50` |  |
| `assigned_to` | uuid | 是 |  |  |
| `group_id` | uuid | 是 |  |  |
| `reference_kind` | text | 是 |  |  |
| `reference_id` | uuid | 是 |  |  |
| `item_id` | uuid | 是 |  | → `item.id` |
| `owner_id` | uuid | 是 |  | → `owner.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `from_location_id` | uuid | 是 |  | → `location.id` |
| `to_location_id` | uuid | 是 |  | → `location.id` |
| `qty` | numeric | 是 |  |  |
| `done_qty` | numeric | 否 | `0` |  |
| `payload` | jsonb | 否 | `'{}'::jsonb` |  |
| `sequence` | integer | 否 | `0` |  |
| `started_at` | timestamp with time zone | 是 |  |  |
| `finished_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `warehouse`

Almacenes o CEDIS de la organización.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `timezone` | text | 否 | `'America/Mexico_City'::text` |  |
| `address` | jsonb | 否 | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
| `length_m` | numeric | 是 |  |  |
| `width_m` | numeric | 是 |  |  |
| `clear_height_m` | numeric | 是 |  |  |
| `usable_area_m2` | numeric | 是 |  |  |
| `floor_load_kg_m2` | numeric | 是 |  |  |

### `zone`

Zonas de un almacén (recepción, rack, piso, embarque, frío...).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `kind` | text | 否 | `'storage'::text` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

## 核心：用户、安全和日志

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `name` | text | 否 |  |  |
| `prefix` | text | 否 |  |  |
| `key_hash` | text | 否 |  |  |
| `permissions` | text[] | 否 | `'{}'::text[]` |  |
| `warehouse_id` | uuid | 是 |  | → `warehouse.id` |
| `expires_at` | timestamp with time zone | 是 |  |  |
| `revoked_at` | timestamp with time zone | 是 |  |  |
| `last_used_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `app_user`

Usuarios que entran a la app, con contraseña cifrada (hash) y MFA opcional.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `username` | text | 否 |  |  |
| `display_name` | text | 否 |  |  |
| `password_hash` | text | 否 |  |  |
| `mfa_secret` | text | 是 |  |  |
| `mfa_enabled` | boolean | 否 | `false` |  |
| `locale` | text | 是 |  | Idioma que eligió la persona (o que le fijó administración): es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT o de. NULL = sigue el idioma por defecto de la plataforma. |
| `failed_logins` | integer | 否 | `0` |  |
| `locked_until` | timestamp with time zone | 是 |  |  |
| `frozen_at` | timestamp with time zone | 是 |  |  |
| `frozen_reason` | text | 是 |  |  |
| `must_change_password` | boolean | 否 | `false` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
| `mfa_last_step` | bigint | 是 |  |  |
| `a11y_prefs` | jsonb | 否 | `'{}'::jsonb` | Preferencias de accesibilidad de la persona (contraste, letra, sonido, vibración, voz, aviso de sesión). Ver docs/manuales/accesibilidad.md. |
| `locale_locked` | boolean | 否 | `false` | true = administración fijó el idioma de esta persona y ella no lo puede cambiar. |

### `approval_request`

Solicitudes de aprobación de una segunda persona y su decisión.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 是 |  | → `warehouse.id` |
| `command_name` | text | 否 |  |  |
| `payload` | jsonb | 否 |  |  |
| `reason` | text | 否 |  |  |
| `impact` | jsonb | 否 | `'{}'::jsonb` |  |
| `status` | text | 否 | `'pending'::text` |  |
| `requested_by` | uuid | 否 |  |  |
| `requested_at` | timestamp with time zone | 否 | `now()` |  |
| `decided_by` | uuid | 是 |  |  |
| `decided_at` | timestamp with time zone | 是 |  |  |
| `decision_note` | text | 是 |  |  |
| `result` | jsonb | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `audit_chain_head`

Último eslabón de la cadena de auditoría (una sola fila), para sellar el siguiente.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | integer | 否 |  | 主键 |
| `last_seq` | bigint | 否 | `0` |  |
| `last_hash` | text | 否 | `''::text` |  |

### `audit_log`

Auditoría encadenada con hash: cada cambio con antes y después. No se edita ni se borra.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `occurred_at` | timestamp with time zone | 否 | `clock_timestamp()` |  |
| `actor_kind` | text | 否 |  |  |
| `actor_id` | uuid | 是 |  |  |
| `command_log_id` | uuid | 是 |  |  |
| `action` | text | 否 |  |  |
| `entity` | text | 是 |  |  |
| `entity_id` | text | 是 |  |  |
| `before` | jsonb | 是 |  |  |
| `after` | jsonb | 是 |  |  |
| `seal_seq` | bigint | 是 |  |  |
| `prev_hash` | text | 是 |  |  |
| `hash` | text | 是 |  |  |

### `command_failure`

Comandos que fallaron; se guardan aparte para no bloquear reintentos.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 是 |  | → `organization.id` |
| `command_name` | text | 否 |  |  |
| `idempotency_key` | text | 是 |  |  |
| `actor_kind` | text | 是 |  |  |
| `actor_id` | uuid | 是 |  |  |
| `payload` | jsonb | 是 |  |  |
| `error_code` | text | 否 |  |  |
| `error_message` | text | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `trace_id` | text | 是 | `wms.current_trace_id()` | Código de rastreo del comando que falló. |

### `command_log`

Cada comando ejecutado: quién, entrada, resultado y llave de idempotencia.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `command_name` | text | 否 |  |  |
| `layer` | text | 否 |  |  |
| `idempotency_key` | text | 否 |  |  |
| `actor_kind` | text | 否 |  |  |
| `actor_id` | uuid | 是 |  |  |
| `proposed_by_ai` | boolean | 否 | `false` |  |
| `approval_id` | uuid | 是 |  | → `approval_request.id` |
| `source_message_id` | uuid | 是 |  |  |
| `import_batch_id` | uuid | 是 |  |  |
| `payload` | jsonb | 否 |  |  |
| `status` | text | 否 | `'running'::text` |  |
| `result` | jsonb | 是 |  |  |
| `started_at` | timestamp with time zone | 否 | `now()` |  |
| `finished_at` | timestamp with time zone | 是 |  |  |
| `trace_id` | text | 是 | `wms.current_trace_id()` | Código de rastreo de la petición o trabajo que ejecutó el comando (encabezado x-trace-id). |

### `job`

Cola de trabajos en segundo plano dentro de Postgres (FOR UPDATE SKIP LOCKED).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 是 |  | → `organization.id` |
| `kind` | text | 否 |  |  |
| `payload` | jsonb | 否 | `'{}'::jsonb` |  |
| `status` | text | 否 | `'queued'::text` |  |
| `run_at` | timestamp with time zone | 否 | `now()` |  |
| `attempts` | integer | 否 | `0` |  |
| `max_attempts` | integer | 否 | `5` |  |
| `locked_at` | timestamp with time zone | 是 |  |  |
| `last_error` | text | 是 |  |  |
| `result` | jsonb | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `finished_at` | timestamp with time zone | 是 |  |  |
| `trace_id` | text | 是 | `wms.current_trace_id()` | Código de rastreo de quien encoló el trabajo; el worker lo continúa. |

### `outbox_event`

Eventos escritos en la misma transacción que el cambio; el worker los entrega a webhooks.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `event_type` | text | 否 |  |  |
| `payload` | jsonb | 否 |  |  |
| `command_log_id` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `published_at` | timestamp with time zone | 是 |  |  |
| `trace_id` | text | 是 | `wms.current_trace_id()` | Código de rastreo del comando que generó el evento. |

### `role`

Roles con su lista de permisos (nombres de comandos y consultas, con comodines).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `permissions` | text[] | 否 | `'{}'::text[]` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `description` | text | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |

### `security_alert`

Alertas de seguridad (ráfagas de acciones destructivas, anomalías) y quién las atendió.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `kind` | text | 否 |  |  |
| `user_id` | uuid | 是 |  |  |
| `detail` | jsonb | 否 | `'{}'::jsonb` |  |
| `resolved_at` | timestamp with time zone | 是 |  |  |
| `resolved_by` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `security_event`

Eventos de seguridad que no pasan por el bus: entradas fallidas y exportaciones de reportes.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 是 |  | → `organization.id` |
| `kind` | text | 否 |  |  |
| `user_id` | uuid | 是 |  |  |
| `username` | text | 是 |  |  |
| `ip` | text | 是 |  |  |
| `detail` | jsonb | 否 | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `session`

Sesiones abiertas de la app (se guarda el hash del token, no el token).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `user_id` | uuid | 否 |  | → `app_user.id` |
| `token_hash` | text | 否 |  |  |
| `mfa_verified` | boolean | 否 | `false` |  |
| `user_agent` | text | 是 |  |  |
| `ip` | text | 是 |  |  |
| `expires_at` | timestamp with time zone | 否 |  |  |
| `revoked_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `last_seen_at` | timestamp with time zone | 否 | `now()` |  |

### `user_role`

Roles asignados a cada usuario.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `user_id` | uuid | 否 |  | → `app_user.id` |
| `role_id` | uuid | 否 |  | → `role.id` |
| `revoked_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `user_scope`

Alcance de cada usuario: qué almacenes y qué dueños puede ver y tocar.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `user_id` | uuid | 否 |  | → `app_user.id` |
| `warehouse_id` | uuid | 是 |  | → `warehouse.id` |
| `owner_id` | uuid | 是 |  | → `owner.id` |
| `revoked_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

## 入库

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `supplier_id` | uuid | 是 |  | → `partner.id` |
| `asn_number` | text | 否 |  |  |
| `status` | text | 否 | `'open'::text` |  |
| `expected_at` | timestamp with time zone | 是 |  |  |
| `reference` | text | 是 |  |  |
| `source_message_id` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
| `doc_kind` | text | 否 | `'asn'::text` |  |
| `source_warehouse_id` | uuid | 是 |  | → `warehouse.id` |
| `closed_short` | boolean | 否 | `false` |  |
| `close_reason` | text | 是 |  |  |

### `asn_line`

Líneas esperadas de un aviso de llegada.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `asn_id` | uuid | 否 |  | → `asn.id` |
| `line_no` | integer | 否 |  |  |
| `item_id` | uuid | 否 |  | → `item.id` |
| `expected_qty` | numeric | 否 |  |  |
| `received_qty` | numeric | 否 | `0` |  |
| `lot_code` | text | 是 |  |  |
| `expiry_date` | date | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `lpn_code` | text | 是 |  |  |
| `damaged_qty` | numeric | 否 | `0` |  |
| `refused_qty` | numeric | 否 | `0` |  |

### `inbound_inspection`

Inspecciones de calidad de lo recibido y su decisión.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `inspection_number` | text | 否 |  |  |
| `receipt_id` | uuid | 否 |  | → `receipt.id` |
| `receipt_line_id` | uuid | 否 |  | → `receipt_line.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `lpn_id` | uuid | 是 |  | → `lpn.id` |
| `supplier_id` | uuid | 是 |  | → `partner.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `qty` | numeric | 否 |  |  |
| `sample_qty` | numeric | 否 |  |  |
| `hold_reason` | text | 否 | `'policy'::text` |  |
| `status` | text | 否 | `'pending'::text` |  |
| `accepted_qty` | numeric | 是 |  |  |
| `rejected_qty` | numeric | 是 |  |  |
| `disposition` | text | 是 |  |  |
| `returned_qty` | numeric | 否 | `0` |  |
| `note` | text | 是 |  |  |
| `decided_by` | uuid | 是 |  |  |
| `decided_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `receipt`

Recepciones: lo que realmente llegó, con o sin aviso.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `asn_id` | uuid | 是 |  | → `asn.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `receipt_number` | text | 否 |  |  |
| `dock_location_id` | uuid | 否 |  | → `location.id` |
| `status` | text | 否 | `'open'::text` |  |
| `opened_by` | uuid | 是 |  |  |
| `closed_at` | timestamp with time zone | 是 |  |  |
| `note` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `appointment_id` | uuid | 是 |  | → `dock_appointment.id` |
| `arrival` | text | 是 |  |  |

### `receipt_discrepancy`

Diferencias de una recepción contra su aviso (faltante, sobrante, artículo no esperado, daño).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `receipt_id` | uuid | 是 |  | → `receipt.id` |
| `asn_id` | uuid | 是 |  | → `asn.id` |
| `asn_line_id` | uuid | 是 |  | → `asn_line.id` |
| `receipt_line_id` | uuid | 是 |  | → `receipt_line.id` |
| `item_id` | uuid | 是 |  | → `item.id` |
| `kind` | text | 否 |  |  |
| `qty` | numeric | 是 |  |  |
| `expected_qty` | numeric | 是 |  |  |
| `received_qty` | numeric | 是 |  |  |
| `scanned_code` | text | 是 |  |  |
| `description` | text | 是 |  |  |
| `reason_code` | text | 是 |  |  |
| `detail` | jsonb | 否 | `'{}'::jsonb` |  |
| `status` | text | 否 | `'open'::text` |  |
| `assigned_to` | uuid | 是 |  |  |
| `resolution` | text | 是 |  |  |
| `resolved_by` | uuid | 是 |  |  |
| `resolved_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `receipt_line`

Cada captura de recepción: artículo, cantidad, lote, LPN y ubicación de recibo.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `receipt_id` | uuid | 否 |  | → `receipt.id` |
| `asn_line_id` | uuid | 是 |  | → `asn_line.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `lpn_id` | uuid | 是 |  | → `lpn.id` |
| `qty` | numeric | 否 |  |  |
| `stock_status` | text | 否 |  |  |
| `temperature_c` | numeric | 是 |  |  |
| `movement_id` | bigint | 是 |  | → `inventory_movement.id` |
| `putaway_task_id` | uuid | 是 |  | → `task.id` |
| `voided` | boolean | 否 | `false` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `uom` | text | 是 |  |  |
| `reason_code` | text | 是 |  |  |
| `note` | text | 是 |  |  |
| `keyed` | boolean | 否 | `false` |  |
| `replaces_line_id` | uuid | 是 |  | → `receipt_line.id` |
| `void_reason` | text | 是 |  |  |
| `voided_at` | timestamp with time zone | 是 |  |  |
| `voided_by` | uuid | 是 |  |  |
| `inspection_id` | uuid | 是 |  |  |

## 盘点与补货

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `name` | text | 否 |  |  |
| `kind` | text | 否 |  |  |
| `blind` | boolean | 否 | `true` |  |
| `criteria` | jsonb | 否 | `'{}'::jsonb` |  |
| `status` | text | 否 | `'open'::text` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `closed_at` | timestamp with time zone | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `frozen` | boolean | 否 | `false` |  |
| `program_id` | uuid | 是 |  | → `count_program.id` |
| `close_note` | text | 是 |  |  |
| `closed_by` | uuid | 是 |  |  |

### `count_result`

Resultados capturados de cada conteo y su diferencia contra el saldo.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `plan_id` | uuid | 否 |  | → `count_plan.id` |
| `task_id` | uuid | 否 |  | → `task.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `attempt` | integer | 否 | `1` |  |
| `system_qty` | numeric | 否 |  |  |
| `counted_qty` | numeric | 否 |  |  |
| `variance` | numeric | 否 |  |  |
| `status` | text | 否 |  |  |
| `movement_id` | bigint | 是 |  | → `inventory_movement.id` |
| `counted_by` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `unit_cost` | numeric | 否 | `0` |  |
| `decided_by` | uuid | 是 |  |  |
| `decision_note` | text | 是 |  |  |

### `replenish_rule`

Reglas de reabasto de ubicaciones de surtido (mínimo, máximo y de dónde se surte).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `min_qty` | numeric | 否 |  |  |
| `max_qty` | numeric | 否 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `case_qty` | numeric | 是 |  |  |

## 出库与包装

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `order_line_id` | uuid | 否 |  | → `order_line.id` |
| `balance_id` | uuid | 否 |  | → `inventory_balance.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `qty` | numeric | 否 |  |  |
| `picked_qty` | numeric | 否 | `0` |  |
| `shipped_qty` | numeric | 否 | `0` |  |
| `staged_location_id` | uuid | 是 |  | → `location.id` |
| `pick_task_id` | uuid | 是 |  | → `task.id` |
| `status` | text | 否 | `'open'::text` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `pick_uom` | text | 是 |  |  |
| `uom_factor` | numeric | 否 | `1` |  |

### `carton_type`

Tipos de caja de empaque con medidas y peso máximo (cartonización).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `kind` | text | 否 | `'box'::text` |  |
| `length_cm` | numeric | 否 |  |  |
| `width_cm` | numeric | 否 |  |  |
| `height_cm` | numeric | 否 |  |  |
| `max_weight_kg` | numeric | 否 |  |  |
| `tare_kg` | numeric | 否 | `0` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `nest_rank` | integer | 是 |  |  |
| `max_load_height_cm` | numeric | 是 |  |  |
| `overhang_cm` | numeric | 否 | `0` |  |
| `standard` | text | 是 |  |  |

### `container`

Contenedor de empaque (caja o tarima) con su peso, medidas y estado.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `order_id` | uuid | 否 |  | → `outbound_order.id` |
| `code` | text | 否 |  |  |
| `status` | text | 否 | `'open'::text` |  |
| `weight_kg` | numeric | 是 |  |  |
| `shipment_id` | uuid | 是 |  | → `shipment.id` |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `kind` | text | 否 | `'box'::text` |  |
| `carton_type_id` | uuid | 是 |  | → `carton_type.id` |
| `parent_container_id` | uuid | 是 |  | → `container.id` |
| `cart_code` | text | 是 |  |  |
| `cart_position` | integer | 是 |  |  |
| `expected_weight_kg` | numeric | 是 |  |  |
| `cancel_reason` | text | 是 |  |  |
| `layer` | integer | 是 |  |  |
| `height_cm` | numeric | 是 |  |  |
| `sorter_lane` | text | 是 |  |  |
| `sorted_at` | timestamp with time zone | 是 |  |  |

### `container_line`

Contenido de cada contenedor de empaque.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `container_id` | uuid | 否 |  | → `container.id` |
| `order_line_id` | uuid | 否 |  | → `order_line.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `qty` | numeric | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `voided_at` | timestamp with time zone | 是 |  |  |
| `voided_by` | uuid | 是 |  |  |
| `void_reason` | text | 是 |  |  |

### `customer_outbound_policy`

Lo que acepta cada cliente (sustitutos, faltantes, vida útil mínima); vacío = se usa el ajuste multinivel.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `customer_id` | uuid | 否 |  | → `partner.id` |
| `accept_over_ship_pct` | numeric | 是 |  |  |
| `shortage_action` | text | 是 |  |  |
| `allow_substitution` | boolean | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `min_shelf_life_days` | integer | 是 |  |  |
| `min_shelf_life_pct` | numeric | 是 |  |  |
| `allocation_strategy` | text | 是 |  |  |

### `item_substitute`

Artículos que pueden sustituir a otro al surtir, si el cliente lo acepta.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `substitute_item_id` | uuid | 否 |  | → `item.id` |
| `customer_id` | uuid | 是 |  | → `partner.id` |
| `ratio` | numeric | 否 | `1` |  |
| `priority` | integer | 否 | `1` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `order_line`

Líneas de un pedido: artículo, cantidad pedida, asignada, surtida y embarcada.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `order_id` | uuid | 否 |  | → `outbound_order.id` |
| `line_no` | integer | 否 |  |  |
| `item_id` | uuid | 否 |  | → `item.id` |
| `qty` | numeric | 否 |  |  |
| `lot_code` | text | 是 |  |  |
| `allocated_qty` | numeric | 否 | `0` |  |
| `picked_qty` | numeric | 否 | `0` |  |
| `packed_qty` | numeric | 否 | `0` |  |
| `shipped_qty` | numeric | 否 | `0` |  |
| `short_qty` | numeric | 否 | `0` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `substituted_qty` | numeric | 否 | `0` |  |
| `substitute_for_line_id` | uuid | 是 |  | → `order_line.id` |
| `over_qty` | numeric | 否 | `0` |  |
| `shortage_action` | text | 是 |  |  |

### `outbound_order`

Pedidos de salida (clientes, tiendas, e-commerce).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `order_number` | text | 否 |  |  |
| `customer_id` | uuid | 是 |  | → `partner.id` |
| `carrier_id` | uuid | 是 |  | → `partner.id` |
| `ship_to` | jsonb | 否 | `'{}'::jsonb` |  |
| `priority` | integer | 否 | `50` |  |
| `requested_ship_date` | date | 是 |  |  |
| `status` | text | 否 | `'open'::text` |  |
| `wave_id` | uuid | 是 |  | → `wave.id` |
| `source_message_id` | uuid | 是 |  |  |
| `shipped_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
| `backorder_of` | uuid | 是 |  | → `outbound_order.id` |
| `released_at` | timestamp with time zone | 是 |  |  |

### `printer`

Impresoras de etiquetas registradas por almacén.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `host` | text | 否 |  |  |
| `port` | integer | 否 | `9100` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `shipment`

Embarques: lo que salió, con guía y transportista.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `shipment_number` | text | 否 |  |  |
| `carrier_id` | uuid | 是 |  | → `partner.id` |
| `tracking_number` | text | 是 |  |  |
| `status` | text | 否 | `'shipped'::text` |  |
| `shipped_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `wave`

Olas de surtido que agrupan pedidos.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `wave_number` | text | 否 |  |  |
| `pick_method` | text | 否 |  |  |
| `staging_location_id` | uuid | 否 |  | → `location.id` |
| `status` | text | 否 | `'planned'::text` |  |
| `criteria` | jsonb | 否 | `'{}'::jsonb` |  |
| `released_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `template_id` | uuid | 是 |  | → `wave_template.id` |
| `cluster_size` | integer | 否 | `6` |  |
| `replenish_first` | boolean | 否 | `false` |  |
| `cancel_reason` | text | 是 |  |  |

### `wave_template`

Plantillas para armar olas con los mismos criterios.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `owner_id` | uuid | 是 |  | → `owner.id` |
| `customer_id` | uuid | 是 |  | → `partner.id` |
| `carrier_id` | uuid | 是 |  | → `partner.id` |
| `pick_method` | text | 否 |  |  |
| `staging_location_id` | uuid | 否 |  | → `location.id` |
| `max_orders` | integer | 否 | `100` |  |
| `max_priority` | integer | 是 |  |  |
| `ship_within_days` | integer | 是 |  |  |
| `cutoff_time` | time without time zone | 是 |  |  |
| `cluster_size` | integer | 否 | `6` |  |
| `replenish_first` | boolean | 否 | `false` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

## 集成与批量导入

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `command_name` | text | 否 |  |  |
| `file_name` | text | 是 |  |  |
| `status` | text | 否 | `'validating'::text` |  |
| `total_rows` | integer | 否 | `0` |  |
| `valid_rows` | integer | 否 | `0` |  |
| `invalid_rows` | integer | 否 | `0` |  |
| `applied_rows` | integer | 否 | `0` |  |
| `failed_rows` | integer | 否 | `0` |  |
| `actor_kind` | text | 否 |  |  |
| `actor_id` | uuid | 是 |  |  |
| `note` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `import_column_map`

Mapeos de columnas guardados para repetir una carga con el mismo archivo.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `name` | text | 否 |  |  |
| `command_name` | text | 否 |  |  |
| `version` | integer | 否 |  |  |
| `mapping` | jsonb | 否 |  |  |
| `suggested_by_ai` | boolean | 否 | `false` |  |
| `created_by` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `import_row`

Filas de un lote de carga con su resultado.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `batch_id` | uuid | 否 |  | → `import_batch.id` |
| `row_no` | integer | 否 |  |  |
| `input` | jsonb | 否 |  |  |
| `status` | text | 否 | `'pending'::text` |  |
| `error` | text | 是 |  |  |
| `result` | jsonb | 是 |  |  |
| `command_log_id` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `inbox_message`

Bandeja de entrada: cada mensaje recibido de un sistema externo y en qué terminó.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `endpoint_id` | uuid | 否 |  | → `integration_endpoint.id` |
| `message_id` | text | 否 |  |  |
| `message_type` | text | 否 |  |  |
| `correlation_id` | text | 是 |  |  |
| `content_type` | text | 否 | `'application/json'::text` |  |
| `body` | text | 否 |  |  |
| `body_sha256` | text | 否 |  |  |
| `signature_valid` | boolean | 是 |  |  |
| `status` | text | 否 | `'received'::text` |  |
| `mapping_id` | uuid | 是 |  | → `mapping_profile.id` |
| `target_command` | text | 是 |  |  |
| `mapped_input` | jsonb | 是 |  |  |
| `result` | jsonb | 是 |  |  |
| `error` | text | 是 |  |  |
| `attempts` | integer | 否 | `0` |  |
| `received_at` | timestamp with time zone | 否 | `now()` |  |
| `processed_at` | timestamp with time zone | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `occurred_at` | timestamp with time zone | 是 |  |  |
| `source_system` | text | 是 |  |  |
| `signature_sha256` | text | 是 |  |  |

### `integration_endpoint`

Sistemas externos conectados (ERP, e-commerce, socios EDI) con su firma y llave.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `secret_env` | text | 是 |  |  |
| `require_signature` | boolean | 否 | `true` |  |
| `api_key_id` | uuid | 是 |  | → `api_key.id` |
| `x12_sender_id` | text | 是 |  |  |
| `x12_receiver_id` | text | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `mapping_profile`

Mapeos versionados de un tipo de mensaje externo a un comando.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `endpoint_id` | uuid | 否 |  | → `integration_endpoint.id` |
| `message_type` | text | 否 |  |  |
| `version` | integer | 否 |  |  |
| `target_command` | text | 否 |  |  |
| `mapping` | jsonb | 否 |  |  |
| `active` | boolean | 否 | `true` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `webhook_delivery`

Cada intento de entrega de un webhook y su respuesta.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `subscription_id` | uuid | 否 |  | → `webhook_subscription.id` |
| `event_id` | bigint | 否 |  |  |
| `event_type` | text | 否 |  |  |
| `attempt` | integer | 否 |  |  |
| `status_code` | integer | 是 |  |  |
| `ok` | boolean | 否 |  |  |
| `error` | text | 是 |  |  |
| `delivered_at` | timestamp with time zone | 否 | `now()` |  |

### `webhook_subscription`

Suscripciones de webhooks: qué eventos se mandan, a qué URL y en qué formato (JSON o X12).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `endpoint_id` | uuid | 否 |  | → `integration_endpoint.id` |
| `event_types` | text[] | 否 |  |  |
| `url` | text | 否 |  |  |
| `format` | text | 否 | `'json'::text` |  |
| `x12_set` | text | 是 |  |  |
| `active` | boolean | 否 | `true` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

## 月台与 3PL 计费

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `event` | text | 否 |  |  |
| `source_kind` | text | 否 |  |  |
| `source_id` | text | 否 |  |  |
| `activity_date` | date | 否 |  |  |
| `qty` | numeric | 否 |  |  |
| `rate` | numeric | 否 |  |  |
| `amount` | numeric | 否 |  |  |
| `currency` | text | 否 |  |  |
| `run_id` | uuid | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `billing_rate`

Tarifas de cobro 3PL por dueño (almacenaje, entradas, salidas, servicios).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `event` | text | 否 |  |  |
| `rate` | numeric | 否 |  |  |
| `currency` | text | 否 | `'MXN'::text` |  |
| `valid_from` | date | 否 | `CURRENT_DATE` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `dock_appointment`

Citas de andén para descargar o cargar.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `dock_location_id` | uuid | 否 |  | → `location.id` |
| `kind` | text | 否 |  |  |
| `carrier_id` | uuid | 是 |  | → `partner.id` |
| `reference` | text | 是 |  |  |
| `starts_at` | timestamp with time zone | 否 |  |  |
| `ends_at` | timestamp with time zone | 否 |  |  |
| `status` | text | 否 | `'scheduled'::text` |  |
| `arrived_at` | timestamp with time zone | 是 |  |  |
| `note` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |
| `expected_equipment` | text | 是 |  |  |
| `expected_seal` | text | 是 |  |  |

### `storage_snapshot`

Unidades guardadas por dueño y almacén al cierre de cada día (base del cobro de almacenaje).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `org_id` | uuid | 否 |  | → `organization.id` |
| `snapshot_date` | date | 否 |  | 主键 |
| `warehouse_id` | uuid | 否 |  | 主键; → `warehouse.id` |
| `owner_id` | uuid | 否 |  | 主键; → `owner.id` |
| `units` | numeric | 否 |  |  |
| `locations` | integer | 否 |  |  |

## 库位和商品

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `class_a` | text | 否 |  |  |
| `class_b` | text | 否 |  |  |
| `separation` | text | 否 | `'location'::text` |  |
| `note` | text | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `location_lock`

Bloqueos de una ubicación (conteo, daño, mantenimiento) con quién, cuándo y por qué.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `direction` | text | 否 |  |  |
| `reason_code` | text | 否 |  |  |
| `note` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `released_at` | timestamp with time zone | 是 |  |  |
| `released_by` | uuid | 是 |  |  |
| `release_note` | text | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `location_slot`

Slot fijo: ubicación dedicada a un artículo, con mínimo y máximo para reabasto.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `min_qty` | numeric | 是 |  |  |
| `max_qty` | numeric | 是 |  |  |
| `exclusive` | boolean | 否 | `true` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

## 装车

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `load_number` | text | 否 |  |  |
| `carrier_id` | uuid | 是 |  | → `partner.id` |
| `vehicle_type` | text | 否 | `'dry_van'::text` |  |
| `max_weight_kg` | numeric | 是 |  |  |
| `max_volume_m3` | numeric | 是 |  |  |
| `max_pallet_positions` | integer | 是 |  |  |
| `trailer_number` | text | 是 |  |  |
| `plates` | text | 是 |  |  |
| `trailer_id` | uuid | 是 |  |  |
| `driver_name` | text | 是 |  |  |
| `dock_location_id` | uuid | 是 |  | → `location.id` |
| `departure_from` | timestamp with time zone | 是 |  |  |
| `departure_to` | timestamp with time zone | 是 |  |  |
| `status` | text | 否 | `'planned'::text` |  |
| `seal_number` | text | 是 |  |  |
| `sealed_at` | timestamp with time zone | 是 |  |  |
| `sealed_by` | uuid | 是 |  |  |
| `voided_seals` | text[] | 否 | `'{}'::text[]` |  |
| `partial_close_reason` | text | 是 |  |  |
| `closed_at` | timestamp with time zone | 是 |  |  |
| `closed_by` | uuid | 是 |  |  |
| `shipped_at` | timestamp with time zone | 是 |  |  |
| `shipped_by` | uuid | 是 |  |  |
| `cancel_reason` | text | 是 |  |  |
| `notes` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `load_container`

Cada contenedor subido al camión; si se baja queda con estado removed, quién y por qué.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `load_id` | uuid | 否 |  | → `load.id` |
| `load_order_id` | uuid | 否 |  | → `load_order.id` |
| `container_id` | uuid | 否 |  | → `container.id` |
| `status` | text | 否 | `'loaded'::text` |  |
| `warnings` | text[] | 否 | `'{}'::text[]` |  |
| `loaded_at` | timestamp with time zone | 否 | `now()` |  |
| `loaded_by` | uuid | 是 |  |  |
| `removed_at` | timestamp with time zone | 是 |  |  |
| `removed_by` | uuid | 是 |  |  |
| `remove_reason` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `load_order`

Pedidos asignados a cada parada de una carga.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `load_id` | uuid | 否 |  | → `load.id` |
| `stop_id` | uuid | 否 |  | → `load_stop.id` |
| `order_id` | uuid | 否 |  | → `outbound_order.id` |
| `status` | text | 否 | `'assigned'::text` |  |
| `volume_m3` | numeric | 否 | `0` |  |
| `pallet_positions` | numeric | 否 | `0` |  |
| `shipment_number` | text | 是 |  |  |
| `removed_at` | timestamp with time zone | 是 |  |  |
| `removed_by` | uuid | 是 |  |  |
| `remove_reason` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `load_stop`

Paradas de una carga en orden de entrega.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `load_id` | uuid | 否 |  | → `load.id` |
| `sequence` | integer | 否 |  |  |
| `name` | text | 否 |  |  |
| `customer_id` | uuid | 是 |  | → `partner.id` |
| `ship_to` | jsonb | 否 | `'{}'::jsonb` |  |
| `shipment_numbers` | text[] | 否 | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

## 场院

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `direction` | text | 否 | `'both'::text` |  |
| `refrigerated` | boolean | 否 | `false` |  |
| `blocked_at` | timestamp with time zone | 是 |  |  |
| `blocked_reason` | text | 是 |  |  |
| `blocked_by` | uuid | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `yard_area`

Áreas del patio (estacionamiento de remolques, espera).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `kind` | text | 否 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `yard_equipment`

Remolques, cajas y tractos que están o estuvieron en el patio.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `kind` | text | 否 |  |  |
| `carrier_id` | uuid | 是 |  | → `partner.id` |
| `number` | text | 否 |  |  |
| `load_state` | text | 否 |  |  |
| `refrigerated` | boolean | 否 | `false` |  |
| `status` | text | 否 | `'in_yard'::text` |  |
| `hold_reason` | text | 是 |  |  |
| `appointment_id` | uuid | 是 |  | → `dock_appointment.id` |
| `driver_name` | text | 是 |  |  |
| `plate` | text | 是 |  |  |
| `seal_arrival` | text | 是 |  |  |
| `seal_current` | text | 是 |  |  |
| `seal_departure` | text | 是 |  |  |
| `load_reference` | text | 是 |  |  |
| `load_status` | text | 否 | `'none'::text` |  |
| `slot_id` | uuid | 是 |  | → `yard_slot.id` |
| `door_id` | uuid | 是 |  | → `dock_door.id` |
| `arrived_at` | timestamp with time zone | 否 | `now()` |  |
| `departed_at` | timestamp with time zone | 是 |  |  |
| `note` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `yard_event`

Bitácora del patio: entradas, salidas, sellos y movimientos. No se edita.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `equipment_id` | uuid | 否 |  | → `yard_equipment.id` |
| `kind` | text | 否 |  |  |
| `from_place` | text | 是 |  |  |
| `to_place` | text | 是 |  |  |
| `details` | jsonb | 否 | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `yard_move`

Movimientos de remolques pedidos al patiero (cajón, andén) y su confirmación.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `equipment_id` | uuid | 否 |  | → `yard_equipment.id` |
| `from_slot_id` | uuid | 是 |  | → `yard_slot.id` |
| `from_door_id` | uuid | 是 |  | → `dock_door.id` |
| `to_slot_id` | uuid | 是 |  | → `yard_slot.id` |
| `to_door_id` | uuid | 是 |  | → `dock_door.id` |
| `status` | text | 否 | `'open'::text` |  |
| `priority` | integer | 否 | `50` |  |
| `assigned_to` | uuid | 是 |  |  |
| `started_at` | timestamp with time zone | 是 |  |  |
| `finished_at` | timestamp with time zone | 是 |  |  |
| `final_slot_id` | uuid | 是 |  | → `yard_slot.id` |
| `final_door_id` | uuid | 是 |  | → `dock_door.id` |
| `exception` | text | 是 |  |  |
| `note` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `yard_slot`

Cajones del patio donde se estaciona un remolque.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `area_id` | uuid | 否 |  | → `yard_area.id` |
| `code` | text | 否 |  |  |
| `refrigerated` | boolean | 否 | `false` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

## 人效管理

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `user_id` | uuid | 否 |  | → `app_user.id` |
| `reason` | text | 否 |  |  |
| `started_at` | timestamp with time zone | 否 |  |  |
| `ended_at` | timestamp with time zone | 是 |  |  |
| `note` | text | 是 |  |  |
| `voided_at` | timestamp with time zone | 是 |  |  |
| `void_reason` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `labor_standard`

Estándares de tiempo por tipo de tarea y almacén (solo uno vigente a la vez).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `task_kind` | text | 否 |  |  |
| `fixed_seconds` | numeric | 否 |  |  |
| `per_unit_seconds` | numeric | 否 | `0` |  |
| `per_location_seconds` | numeric | 否 | `0` |  |
| `valid_from` | timestamp with time zone | 否 | `now()` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `note` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

## 库存管控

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 是 |  | → `warehouse.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `category` | text | 否 |  |  |
| `direction` | text | 否 | `'both'::text` |  |
| `requires_approval` | boolean | 否 | `false` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `count_plan_location`

Ubicaciones que cubre un plan de conteo.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `plan_id` | uuid | 否 |  | → `count_plan.id` |
| `location_id` | uuid | 否 |  | → `location.id` |

### `count_program`

Programas de conteo cíclico (ABC, por zona) que generan planes solos.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `name` | text | 否 |  |  |
| `a_days` | integer | 否 |  |  |
| `b_days` | integer | 否 |  |  |
| `c_days` | integer | 否 |  |  |
| `abc_window_days` | integer | 否 | `90` |  |
| `max_locations_per_day` | integer | 是 |  |  |
| `blind` | boolean | 否 | `true` |  |
| `active` | boolean | 否 | `true` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `count_program_run`

Una corrida por programa y día: generar dos veces el mismo día no duplica.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `program_id` | uuid | 否 |  | → `count_program.id` |
| `run_date` | date | 否 |  |  |
| `plan_id` | uuid | 是 |  | → `count_plan.id` |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `inventory_hold`

Retenciones de inventario (por lote, artículo o ubicación) con motivo y quién las liberó.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 是 |  | → `warehouse.id` |
| `kind` | text | 否 |  |  |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `item_id` | uuid | 是 |  | → `item.id` |
| `owner_id` | uuid | 是 |  | → `owner.id` |
| `location_id` | uuid | 是 |  | → `location.id` |
| `reason_code` | text | 否 |  |  |
| `reason` | text | 否 |  |  |
| `placed_by` | uuid | 否 |  |  |
| `placed_at` | timestamp with time zone | 否 | `now()` |  |
| `released_by` | uuid | 是 |  |  |
| `released_at` | timestamp with time zone | 是 |  |  |
| `release_note` | text | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `transfer_line`

Líneas de un traspaso: artículo, cantidad enviada y recibida.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `transfer_id` | uuid | 否 |  | → `transfer_order.id` |
| `line_no` | integer | 否 |  |  |
| `item_id` | uuid | 否 |  | → `item.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `qty` | numeric | 否 |  |  |
| `shipped_qty` | numeric | 否 | `0` |  |
| `received_qty` | numeric | 否 | `0` |  |
| `damaged_qty` | numeric | 否 | `0` |  |
| `over_qty` | numeric | 否 | `0` |  |
| `short_qty` | numeric | 否 | `0` |  |
| `returned_qty` | numeric | 否 | `0` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `transfer_order`

Traspasos entre almacenes de la organización.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `number` | text | 否 |  |  |
| `from_warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `to_warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `status` | text | 否 | `'open'::text` |  |
| `transit_location_id` | uuid | 是 |  | → `location.id` |
| `transit_lpn_id` | uuid | 是 |  | → `lpn.id` |
| `note` | text | 是 |  |  |
| `close_note` | text | 是 |  |  |
| `shipped_at` | timestamp with time zone | 是 |  |  |
| `closed_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

## 退货与 RTV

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `location_id` | uuid | 否 |  | → `location.id` |
| `stock_status` | text | 否 |  |  |
| `qty` | numeric | 否 |  |  |
| `method` | text | 否 |  |  |
| `witness` | text | 否 |  |  |
| `evidence_ref` | text | 否 |  |  |
| `reason` | text | 否 |  |  |
| `reference_kind` | text | 是 |  |  |
| `reference_id` | uuid | 是 |  |  |
| `movement_id` | bigint | 是 |  | → `inventory_movement.id` |
| `approval_id` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `return_inspection`

Inspección de lo devuelto y su destino (reacomodar, reparar, destruir, regresar al proveedor).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `receipt_line_id` | uuid | 否 |  | → `return_receipt_line.id` |
| `qty` | numeric | 否 |  |  |
| `disposition` | text | 否 |  |  |
| `reason` | text | 是 |  |  |
| `to_location_id` | uuid | 是 |  | → `location.id` |
| `movement_id` | bigint | 是 |  | → `inventory_movement.id` |
| `vas_task_id` | uuid | 是 |  |  |
| `disposal_id` | uuid | 是 |  |  |
| `approval_id` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `return_receipt`

Recepciones de devoluciones.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `rma_id` | uuid | 否 |  | → `rma.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `status` | text | 否 | `'open'::text` |  |
| `opened_by` | uuid | 是 |  |  |
| `closed_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `return_receipt_line`

Lo recibido en una devolución, línea por línea.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `return_receipt_id` | uuid | 否 |  | → `return_receipt.id` |
| `rma_id` | uuid | 否 |  | → `rma.id` |
| `rma_line_id` | uuid | 否 |  | → `rma_line.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `location_id` | uuid | 否 |  | → `location.id` |
| `stock_status` | text | 否 |  |  |
| `condition` | text | 否 | `'good'::text` |  |
| `flags` | text[] | 否 | `'{}'::text[]` |  |
| `qty` | numeric | 否 |  |  |
| `inspected_qty` | numeric | 否 | `0` |  |
| `movement_id` | bigint | 是 |  | → `inventory_movement.id` |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `rma`

Autorizaciones de devolución de clientes (RMA).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `rma_number` | text | 否 |  |  |
| `order_id` | uuid | 是 |  | → `outbound_order.id` |
| `customer_id` | uuid | 是 |  | → `partner.id` |
| `kind` | text | 否 | `'authorized'::text` |  |
| `status` | text | 否 | `'open'::text` |  |
| `reason` | text | 否 |  |  |
| `valid_until` | date | 是 |  |  |
| `closed_at` | timestamp with time zone | 是 |  |  |
| `close_reason` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `rma_line`

Líneas autorizadas de una devolución.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `rma_id` | uuid | 否 |  | → `rma.id` |
| `line_no` | integer | 否 |  |  |
| `item_id` | uuid | 否 |  | → `item.id` |
| `order_line_id` | uuid | 是 |  | → `order_line.id` |
| `authorized_qty` | numeric | 否 |  |  |
| `received_qty` | numeric | 否 | `0` |  |
| `reason_code` | text | 是 |  |  |
| `serial` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `rtv_line`

Líneas de una devolución al proveedor.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `rtv_id` | uuid | 否 |  | → `rtv_order.id` |
| `line_no` | integer | 否 |  |  |
| `item_id` | uuid | 否 |  | → `item.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `qty` | numeric | 否 |  |  |
| `picked_qty` | numeric | 否 | `0` |  |
| `shipped_qty` | numeric | 否 | `0` |  |
| `from_statuses` | text[] | 否 | `ARRAY['quarantine'::text, 'damaged'::text, 'hold'::text]` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `rtv_order`

Devoluciones al proveedor (RTV).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `rtv_number` | text | 否 |  |  |
| `supplier_id` | uuid | 否 |  | → `partner.id` |
| `vendor_auth` | text | 是 |  |  |
| `reason` | text | 否 |  |  |
| `status` | text | 否 | `'open'::text` |  |
| `carrier_id` | uuid | 是 |  | → `partner.id` |
| `tracking_number` | text | 是 |  |  |
| `shipped_at` | timestamp with time zone | 是 |  |  |
| `cancel_reason` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `rtv_pick`

Cada surtido de RTV: de dónde salió y a qué mesa de embarque fue.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `rtv_line_id` | uuid | 否 |  | → `rtv_line.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `from_location_id` | uuid | 否 |  | → `location.id` |
| `to_location_id` | uuid | 否 |  | → `location.id` |
| `stock_status` | text | 否 |  |  |
| `qty` | numeric | 否 |  |  |
| `movement_id` | bigint | 是 |  | → `inventory_movement.id` |
| `status` | text | 否 | `'staged'::text` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

## 组套与增值服务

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `kit_item_id` | uuid | 否 |  | → `item.id` |
| `version` | integer | 否 |  |  |
| `note` | text | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `kit_bom_line`

Componentes de una lista de materiales de kit.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `bom_id` | uuid | 否 |  | → `kit_bom.id` |
| `component_item_id` | uuid | 否 |  | → `item.id` |
| `qty_per` | numeric | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `vas_task`

Servicios de valor agregado (etiquetar, reempacar, armar exhibidor) y su avance.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `kind` | text | 否 |  |  |
| `instructions` | text | 否 |  |  |
| `order_id` | uuid | 是 |  | → `outbound_order.id` |
| `order_line_id` | uuid | 是 |  | → `order_line.id` |
| `reference_kind` | text | 是 |  |  |
| `reference_id` | uuid | 是 |  |  |
| `item_id` | uuid | 是 |  | → `item.id` |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `serial` | text | 是 |  |  |
| `location_id` | uuid | 是 |  | → `location.id` |
| `qty` | numeric | 否 |  |  |
| `done_qty` | numeric | 否 | `0` |  |
| `status` | text | 否 | `'open'::text` |  |
| `assigned_to` | uuid | 是 |  |  |
| `started_at` | timestamp with time zone | 是 |  |  |
| `finished_at` | timestamp with time zone | 是 |  |  |
| `outcome` | text | 是 |  |  |
| `note` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `work_order`

Órdenes de trabajo para armar o desarmar kits.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `owner_id` | uuid | 否 |  | → `owner.id` |
| `wo_number` | text | 否 |  |  |
| `kind` | text | 否 |  |  |
| `kit_item_id` | uuid | 否 |  | → `item.id` |
| `bom_id` | uuid | 否 |  | → `kit_bom.id` |
| `station_location_id` | uuid | 否 |  | → `location.id` |
| `qty_planned` | numeric | 否 |  |  |
| `qty_done` | numeric | 否 | `0` |  |
| `status` | text | 否 | `'open'::text` |  |
| `cancel_reason` | text | 是 |  |  |
| `finished_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `work_order_component`

Componentes apartados y consumidos por una orden de trabajo.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `work_order_id` | uuid | 否 |  | → `work_order.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `qty_per` | numeric | 否 |  |  |
| `required_qty` | numeric | 否 |  |  |
| `staged_qty` | numeric | 否 | `0` |  |
| `consumed_qty` | numeric | 否 | `0` |  |
| `returned_qty` | numeric | 否 | `0` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

## 容器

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `lpn_id` | uuid | 否 |  | → `lpn.id` |
| `event` | text | 否 |  |  |
| `from_location_id` | uuid | 是 |  | → `location.id` |
| `to_location_id` | uuid | 是 |  | → `location.id` |
| `parent_lpn_id` | uuid | 是 |  | → `lpn.id` |
| `detail` | jsonb | 否 | `'{}'::jsonb` |  |
| `command_log_id` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `pallet_rule`

Límites de tarima que pide un cliente o un transportista (peso, altura, camas).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `partner_id` | uuid | 否 |  | → `partner.id` |
| `carton_type_id` | uuid | 是 |  | → `carton_type.id` |
| `max_height_cm` | numeric | 是 |  |  |
| `max_weight_kg` | numeric | 是 |  |  |
| `allow_mixed_items` | boolean | 否 | `true` |  |
| `note` | text | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

## 存储规则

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `zone_id` | uuid | 是 |  | → `zone.id` |
| `code` | text | 否 |  |  |
| `width_m` | numeric | 是 |  |  |
| `length_m` | numeric | 是 |  |  |
| `equipment` | text | 否 | `'manual'::text` |  |
| `one_way` | boolean | 否 | `false` |  |
| `note` | text | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `item_family`

Familias de artículo (departamento, familia, subfamilia), otro nivel de la configuración multinivel.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `parent_id` | uuid | 是 |  | → `item_family.id` |
| `level` | text | 否 |  |  |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `description` | text | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `rack`

Racks (estructuras) de un pasillo: medidas, niveles y datos de la placa del fabricante (carga por nivel, por bahía y por marco). Los usan las reglas de carga y de segregación.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `zone_id` | uuid | 否 |  | → `zone.id` |
| `aisle_code` | text | 否 |  |  |
| `code` | text | 否 |  |  |
| `rack_type` | text | 否 | `'selective'::text` |  |
| `height_cm` | numeric | 否 |  |  |
| `width_cm` | numeric | 否 |  |  |
| `depth_cm` | numeric | 否 |  |  |
| `levels` | integer | 否 |  |  |
| `positions_per_level` | integer | 否 | `1` |  |
| `level_load_kg` | numeric | 是 |  | Carga por par de largueros (nivel), la misma para todos los niveles. level_loads_kg manda si se captura. |
| `bay_load_kg` | numeric | 是 |  | Carga total de la bahía. |
| `level_heights_cm` | numeric[] | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
| `level_loads_kg` | numeric[] | 是 |  | Carga por par de largueros de cada nivel, de abajo hacia arriba, según la placa. |
| `frame_load_kg` | numeric | 是 |  | Carga que aguanta un marco según la placa. La bahía no pasa de este valor (así ningún marco, que comparte carga con la bahía vecina, se pasa). |
| `manufacturer` | text | 是 |  |  |
| `plate_reference` | text | 是 |  |  |

### `rotation_override`

Cada vez que se surtió o asignó un lote fuera de la rotación (FIFO/FEFO). Es bitácora.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `order_line_id` | uuid | 是 |  | → `order_line.id` |
| `task_id` | uuid | 是 |  |  |
| `lot_id` | uuid | 是 |  | → `lot.id` |
| `expected_lot_id` | uuid | 是 |  | → `lot.id` |
| `strategy` | text | 否 |  |  |
| `reason` | text | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `storage_group`

Grupos de almacenaje (por ejemplo inflamables o alimentos) para segregar inventario.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `category` | text | 否 | `'other'::text` |  |
| `description` | text | 是 |  |  |
| `preferred_zone_codes` | text[] | 否 | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `storage_group_member`

Qué artículos, clases o familias pertenecen a cada grupo de almacenaje.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `group_id` | uuid | 否 |  | → `storage_group.id` |
| `target_kind` | text | 否 |  |  |
| `target_id` | uuid | 否 |  |  |
| `mode` | text | 否 | `'include'::text` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `storage_group_restriction`

Qué grupos acepta (lista blanca) o rechaza (lista negra) una zona o ubicación.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `target_kind` | text | 否 |  |  |
| `target_id` | uuid | 否 |  |  |
| `group_id` | uuid | 否 |  | → `storage_group.id` |
| `mode` | text | 否 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `storage_group_rule`

Reglas entre dos grupos: no en la misma ubicación, pasillo o zona, o uno nunca encima del otro.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `group_a` | uuid | 否 |  | → `storage_group.id` |
| `group_b` | uuid | 否 |  | → `storage_group.id` |
| `separation` | text | 否 |  |  |
| `warehouse_id` | uuid | 是 |  | → `warehouse.id` |
| `zone_id` | uuid | 是 |  | → `zone.id` |
| `note` | text | 是 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

## 自定义规则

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `description` | text | 否 | `''::text` |  |
| `hook` | text | 否 |  |  |
| `status` | text | 否 | `'draft'::text` |  |
| `priority` | integer | 否 | `100` |  |
| `on_error` | text | 否 | `'ignore'::text` |  |
| `scope_kind` | text | 否 | `'org'::text` |  |
| `scope_id` | uuid | 是 |  |  |
| `scope_code` | text | 是 |  |  |
| `definition` | jsonb | 否 |  |  |
| `version` | integer | 否 | `1` |  |
| `template` | text | 是 |  |  |
| `activated_at` | timestamp with time zone | 是 |  |  |
| `activated_by` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `custom_rule_event`

Bitácora de cada vez que una regla propia actuó (bloqueó, avisó, pidió aprobación...).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `rule_id` | uuid | 是 |  | → `custom_rule.id` |
| `rule_code` | text | 否 |  |  |
| `rule_version` | integer | 否 |  |  |
| `hook` | text | 否 |  |  |
| `outcome` | text | 否 |  |  |
| `message` | text | 是 |  |  |
| `command_name` | text | 是 |  |  |
| `command_log_id` | uuid | 是 |  |  |
| `detail` | jsonb | 否 | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `custom_rule_version`

Versiones publicadas de cada regla propia; nunca se editan, se publica otra.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `rule_id` | uuid | 否 |  | → `custom_rule.id` |
| `version` | integer | 否 |  |  |
| `name` | text | 否 |  |  |
| `description` | text | 否 | `''::text` |  |
| `priority` | integer | 否 |  |  |
| `on_error` | text | 否 |  |  |
| `scope_kind` | text | 否 |  |  |
| `scope_id` | uuid | 是 |  |  |
| `scope_code` | text | 是 |  |  |
| `definition` | jsonb | 否 |  |  |
| `note` | text | 是 |  |  |
| `reverted_from` | integer | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

## 系统管理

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `entity` | text | 否 |  |  |
| `code` | text | 否 |  |  |
| `label` | text | 否 |  |  |
| `data_type` | text | 否 |  |  |
| `required` | boolean | 否 | `false` |  |
| `options` | text[] | 否 | `'{}'::text[]` |  |
| `min_value` | numeric | 是 |  |  |
| `max_value` | numeric | 是 |  |  |
| `max_length` | integer | 是 |  |  |
| `help` | text | 是 |  |  |
| `sort_order` | integer | 否 | `0` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `custom_field_value`

Valores capturados de los campos personalizados.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `field_id` | uuid | 否 |  | → `custom_field.id` |
| `entity` | text | 否 |  |  |
| `entity_id` | uuid | 否 |  |  |
| `owner_id` | uuid | 是 |  | → `owner.id` |
| `value` | jsonb | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `item_warehouse`

Perfil del artículo en un almacén: nivel de ajuste artículo-almacén.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `item_id` | uuid | 否 |  | → `item.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |

### `report_def`

Reportes guardados por la organización, sin SQL a mano.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `name` | text | 否 |  |  |
| `description` | text | 是 |  |  |
| `source` | text | 否 |  |  |
| `definition` | jsonb | 否 |  |  |
| `shared_roles` | text[] | 否 | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `view_pref`

Vistas personalizadas de las tablas de la app (columnas, filtros, orden) por usuario o por rol.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `view_key` | text | 否 |  |  |
| `user_id` | uuid | 是 |  | → `app_user.id` |
| `role_id` | uuid | 是 |  | → `role.id` |
| `name` | text | 否 |  |  |
| `is_default` | boolean | 否 | `false` |  |
| `config` | jsonb | 否 |  |  |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

## 外部设备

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `code` | text | 否 |  |  |
| `name` | text | 否 |  |  |
| `kind` | text | 否 |  |  |
| `protocol` | text | 否 |  |  |
| `config` | jsonb | 否 | `'{}'::jsonb` |  |
| `token_hash` | text | 否 |  |  |
| `prev_token_hash` | text | 是 |  |  |
| `prev_token_valid_until` | timestamp with time zone | 是 |  |  |
| `status` | text | 否 | `'active'::text` |  |
| `assigned_user_id` | uuid | 是 |  | → `app_user.id` |
| `station_location_id` | uuid | 是 |  | → `location.id` |
| `gateway_id` | uuid | 是 |  | → `device.id` |
| `archived_at` | timestamp with time zone | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

### `device_command`

Órdenes del WMS para un equipo (imprimir, desviar, prender luz...) y su confirmación.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 |  | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `device_id` | uuid | 否 |  | → `device.id` |
| `type` | text | 否 |  |  |
| `body` | jsonb | 否 |  |  |
| `status` | text | 否 | `'queued'::text` |  |
| `attempts` | integer | 否 | `0` |  |
| `reference` | jsonb | 否 | `'{}'::jsonb` |  |
| `command_log_id` | uuid | 是 |  |  |
| `expires_at` | timestamp with time zone | 否 |  |  |
| `sent_at` | timestamp with time zone | 是 |  |  |
| `done_at` | timestamp with time zone | 是 |  |  |
| `result_ok` | boolean | 是 |  |  |
| `result_reason` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `device_exception`

Excepciones de equipos que una persona debe atender.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `device_id` | uuid | 是 |  | → `device.id` |
| `kind` | text | 否 |  |  |
| `message` | text | 否 |  |  |
| `detail` | jsonb | 否 | `'{}'::jsonb` |  |
| `status` | text | 否 | `'open'::text` |  |
| `resolution` | text | 是 |  |  |
| `resolved_at` | timestamp with time zone | 是 |  |  |
| `resolved_by` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

### `device_input`

Lecturas de un equipo para la pistola de un usuario (escaneo, peso, RFID).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `user_id` | uuid | 否 |  | → `app_user.id` |
| `device_id` | uuid | 否 |  | → `device.id` |
| `kind` | text | 否 |  |  |
| `data` | jsonb | 否 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `device_journal`

Bitácora de lo que entra y sale de cada equipo (eventos, órdenes, confirmaciones).

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | bigint | 否 | `自增标识（自动）` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `device_id` | uuid | 是 |  | → `device.id` |
| `direction` | text | 否 |  |  |
| `kind` | text | 否 |  |  |
| `message_id` | uuid | 是 |  |  |
| `status` | text | 否 |  |  |
| `detail` | jsonb | 否 | `'{}'::jsonb` |  |
| `command_log_id` | uuid | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `device_presence`

Última señal de vida de cada equipo y su última lectura de peso.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `device_id` | uuid | 否 |  | 主键; → `device.id` |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `last_seen_at` | timestamp with time zone | 否 | `now()` |  |
| `last_ip` | text | 是 |  |  |
| `info` | jsonb | 否 | `'{}'::jsonb` |  |
| `weight_grams` | numeric | 是 |  |  |
| `weight_stable` | boolean | 是 |  |  |
| `weight_at` | timestamp with time zone | 是 |  |  |

## observabilidad

```mermaid
erDiagram
  error_group {
    uuid id PK
  }
```

### `error_group`

Errores agrupados por huella (mismo error en el mismo lugar): conteo, primera y última vez y códigos de rastreo de ejemplo. Lo leen la pantalla Errores y view.errors.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 是 |  | → `organization.id` |
| `fingerprint` | text | 否 |  |  |
| `source` | text | 否 |  |  |
| `level` | text | 否 |  |  |
| `code` | text | 否 |  |  |
| `where_at` | text | 否 | `''::text` |  |
| `message` | text | 否 |  |  |
| `stack` | text | 是 |  |  |
| `count` | bigint | 否 | `1` |  |
| `first_seen_at` | timestamp with time zone | 否 | `now()` |  |
| `last_seen_at` | timestamp with time zone | 否 | `now()` |  |
| `last_trace_id` | text | 是 |  |  |
| `trace_ids` | text[] | 否 | `'{}'::text[]` |  |
| `last_user_id` | uuid | 是 |  |  |
| `release` | text | 是 |  |  |
| `resolved_at` | timestamp with time zone | 是 |  |  |
| `resolved_by` | uuid | 是 |  |  |
| `resolve_note` | text | 是 |  |  |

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `session_id` | uuid | 否 |  |  |
| `parent_id` | uuid | 是 |  |  |
| `actor_kind` | text | 否 |  |  |
| `actor_id` | uuid | 是 |  |  |
| `kind` | text | 否 |  |  |
| `intent` | text | 是 |  |  |
| `message` | text | 是 |  |  |
| `tools` | jsonb | 否 | `'[]'::jsonb` |  |
| `proposal` | jsonb | 是 |  |  |
| `confirmation` | jsonb | 是 |  |  |
| `result` | jsonb | 是 |  |  |
| `status` | text | 否 |  |  |
| `provider` | text | 是 |  |  |
| `model` | text | 是 |  |  |
| `sent_external` | boolean | 否 | `false` |  |
| `trace_id` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |

### `ai_user_choice`

Proveedor y modelo de IA que eligió una persona, si su organización lo permite.

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `org_id` | uuid | 否 |  | 主键; → `organization.id` |
| `user_id` | uuid | 否 |  | 主键; → `app_user.id` |
| `provider` | text | 是 |  |  |
| `model` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `row_version` | integer | 否 | `1` |  |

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 是 |  | → `warehouse.id`; Vacío = toda la organización; lleno = solo ese almacén (manda sobre el de la organización). |
| `kind` | text | 否 |  | flow, macro, command_text o process. |
| `key` | text | 否 |  | Id del flujo, código de la macro, nombre del comando o id del proceso (recepcion, acomodo, conteo_ciclico, surtido_embarque, reabasto, devoluciones, traspasos, integraciones). |
| `version` | integer | 否 |  |  |
| `status` | text | 否 | `'draft'::text` |  |
| `definition` | jsonb | 否 |  | Lo diseñado. No se cambia después de guardarse. |
| `problems` | jsonb | 否 | `'[]'::jsonb` |  |
| `doc_md` | text | 是 |  | Documentación generada al publicar (Markdown con diagrama Mermaid). |
| `note` | text | 是 |  |  |
| `based_on` | integer | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `published_at` | timestamp with time zone | 是 |  |  |
| `published_by` | uuid | 是 |  |  |
| `retired_at` | timestamp with time zone | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |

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

| 列 | 类型 | 可空 | 默认 | 描述 |
|---|---|---|---|---|
| `id` | uuid | 否 | `gen_random_uuid()` | 主键 |
| `org_id` | uuid | 否 |  | → `organization.id` |
| `warehouse_id` | uuid | 否 |  | → `warehouse.id` |
| `location_id` | uuid | 否 |  | → `location.id` |
| `rule` | text | 否 |  | Norma que se salta: heavy_height, heavy_level, load_height o safety_data_missing. |
| `item_id` | uuid | 是 |  | → `item.id`; Vacío = cualquier artículo en esa ubicación. |
| `reason` | text | 否 |  |  |
| `max_uses` | integer | 否 | `1` |  |
| `used_count` | integer | 否 | `0` | Veces que ya se usó (no pasa de max_uses). |
| `expires_at` | timestamp with time zone | 否 |  |  |
| `revoked_at` | timestamp with time zone | 是 |  |  |
| `revoked_by` | uuid | 是 |  |  |
| `revoke_reason` | text | 是 |  |  |
| `created_at` | timestamp with time zone | 否 | `now()` |  |
| `created_by` | uuid | 是 |  |  |
| `updated_at` | timestamp with time zone | 否 | `now()` |  |
| `updated_by` | uuid | 是 |  |  |
| `row_version` | integer | 否 | `1` |  |
