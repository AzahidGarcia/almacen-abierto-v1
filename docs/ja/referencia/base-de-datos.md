# データベース

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/db/migrations` のマイグレーション（マイグレーション直後のデータベースのカタログから読み取り））。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

スキーマ `wms`：130個のテーブル。すべてに `org_id`（組織）があり、行レベルセキュリティ（RLS）で組織どうしを分離します。`owner_id` のあるテーブルは荷主ごとにも分離します。アプリはテーブルの削除や全件削除ができません（そのロールには DELETE も TRUNCATE もありません）。何も削除せず、アーカイブします（`archived_at`）。在庫は、残高（`inventory_balance`）を更新する変更不可の在庫移動記録（`inventory_movement`）でしか変わりません。詳しくは[技術マニュアル 6](../../manuales/tecnico/estandar.md#6-datos-aislamiento-sin-borrados-movimientos-y-saldo)を参照してください。

各テーブルの説明は `COMMENT ON TABLE` から取っています。新しいテーブルでは、同じマイグレーションで追加してください。図には、読みやすくするため `org_id` と `*_by` の列（作成者・変更者）を描いていません。

テーブルと列の説明はデータベースのコメントで、スペイン語で書かれています。

## 領域

- [コア：組織、倉庫、品目、在庫](#コア組織倉庫品目在庫) (17)
- [コア：ユーザー、セキュリティ、ログ](#コアユーザーセキュリティログ) (15)
- [入れる方向](#入れる方向) (6)
- [棚卸と補充](#棚卸と補充) (3)
- [出荷と梱包](#出荷と梱包) (12)
- [外部連携と一括取り込み](#外部連携と一括取り込み) (8)
- [バースと3PL請求](#バースと3pl請求) (4)
- [ロケーションと品目](#ロケーションと品目) (3)
- [トラック積み込み](#トラック積み込み) (4)
- [ヤード](#ヤード) (6)
- [作業管理](#作業管理) (2)
- [在庫管理](#在庫管理) (7)
- [返品とRTV](#返品とrtv) (9)
- [キットと流通加工](#キットと流通加工) (5)
- [コンテナ](#コンテナ) (2)
- [保管ルール](#保管ルール) (8)
- [独自ルール](#独自ルール) (3)
- [管理](#管理) (5)
- [外部機器](#外部機器) (6)
- [observabilidad](#observabilidad) (1)
- [chatbot](#chatbot) (2)
- [disenador flujos](#disenador-flujos) (1)
- [normas seguridad ubicacion](#normas-seguridad-ubicacion) (1)

## コア：組織、倉庫、品目、在庫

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `lpn_id` | uuid | はい |  | → `lpn.id` |
| `status` | text | いいえ | `'available'::text` |  |
| `qty` | numeric | いいえ | `0` |  |
| `allocated_qty` | numeric | いいえ | `0` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |

### `inventory_movement`

Movimientos de inventario inmutables: la fuente de verdad de la que sale el saldo.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `movement_type` | text | いいえ |  |  |
| `category` | text | いいえ | `'operational'::text` |  |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `from_location_id` | uuid | はい |  | → `location.id` |
| `from_lpn_id` | uuid | はい |  | → `lpn.id` |
| `from_status` | text | はい |  |  |
| `to_location_id` | uuid | はい |  | → `location.id` |
| `to_lpn_id` | uuid | はい |  | → `lpn.id` |
| `to_status` | text | はい |  |  |
| `qty` | numeric | いいえ |  |  |
| `reason_code` | text | はい |  |  |
| `note` | text | はい |  |  |
| `corrects_movement_id` | bigint | はい |  | → `inventory_movement.id` |
| `reference_kind` | text | はい |  |  |
| `reference_id` | uuid | はい |  |  |
| `command_log_id` | uuid | はい |  |  |
| `import_batch_id` | uuid | はい |  |  |
| `source_message_id` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `actual_weight_kg` | numeric | はい |  |  |

### `item`

Catálogo de artículos (SKU) de cada dueño, con su control de lote, serie y caducidad.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `item_class_id` | uuid | はい |  | → `item_class.id` |
| `sku` | text | いいえ |  |  |
| `description` | text | いいえ |  |  |
| `base_uom` | text | いいえ | `'PZA'::text` |  |
| `lot_controlled` | boolean | いいえ | `false` |  |
| `serial_controlled` | boolean | いいえ | `false` |  |
| `expiry_controlled` | boolean | いいえ | `false` |  |
| `weight_kg` | numeric | はい |  |  |
| `attributes` | jsonb | いいえ | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
| `temperature_class` | text | いいえ | `'ambient'::text` |  |
| `hazard_class` | text | はい |  |  |
| `controlled` | boolean | いいえ | `false` |  |
| `catch_weight` | boolean | いいえ | `false` |  |
| `length_cm` | numeric | はい |  |  |
| `width_cm` | numeric | はい |  |  |
| `height_cm` | numeric | はい |  |  |
| `fragile` | boolean | いいえ | `false` |  |
| `ship_alone` | boolean | いいえ | `false` |  |
| `item_family_id` | uuid | はい |  | → `item_family.id` |

### `item_barcode`

Códigos de barras de un artículo y la unidad que representa cada uno.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `barcode` | text | いいえ |  |  |
| `uom` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `item_class`

Clases de artículo (jerarquía), un nivel de la configuración multinivel.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `parent_id` | uuid | はい |  | → `item_class.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `item_uom`

Unidades de medida de un artículo (pieza, caja, tarima) y su factor de conversión.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `uom` | text | いいえ |  |  |
| `factor` | numeric | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `level` | text | はい |  |  |
| `length_cm` | numeric | はい |  |  |
| `width_cm` | numeric | はい |  |  |
| `height_cm` | numeric | はい |  |  |
| `weight_kg` | numeric | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `ti` | integer | はい |  |  |
| `hi` | integer | はい |  |  |
| `stack_limit` | integer | はい |  |  |
| `this_side_up` | boolean | いいえ | `false` |  |

### `location`

Ubicaciones físicas donde vive el inventario, con su zona, tipo, orden de recorrido y estado.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `zone_id` | uuid | いいえ |  | → `zone.id` |
| `location_type_id` | uuid | はい |  | → `location_type.id` |
| `code` | text | いいえ |  |  |
| `role` | text | いいえ | `'storage'::text` |  |
| `pick_sequence` | integer | いいえ | `0` |  |
| `max_units` | numeric | はい |  |  |
| `max_weight_kg` | numeric | はい |  |  |
| `allow_mixed_items` | boolean | いいえ | `true` |  |
| `allow_mixed_lots` | boolean | いいえ | `true` |  |
| `attributes` | jsonb | いいえ | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
| `aisle` | text | はい |  |  |
| `bay` | text | はい |  |  |
| `level` | text | はい |  |  |
| `position` | text | はい |  |  |
| `putaway_sequence` | integer | いいえ | `0` |  |
| `kind` | text | いいえ | `'shelf'::text` |  |
| `height_cm` | numeric | はい |  |  |
| `width_cm` | numeric | はい |  |  |
| `depth_cm` | numeric | はい |  |  |
| `max_volume_m3` | numeric | はい |  |  |
| `capacity_uom` | text | はい |  |  |
| `capacity_uom_qty` | numeric | はい |  |  |
| `temperature_class` | text | いいえ | `'ambient'::text` |  |
| `controlled` | boolean | いいえ | `false` |  |
| `hazmat_approved` | boolean | いいえ | `false` |  |
| `allow_mixed_owners` | boolean | いいえ | `true` |  |
| `allow_mixed_expiry` | boolean | いいえ | `true` |  |
| `parent_location_id` | uuid | はい |  | → `location.id` |
| `rack_id` | uuid | はい |  | → `rack.id` |
| `floor_height_cm` | numeric | はい |  |  |

### `location_type`

Tipos de ubicación con su capacidad y medidas (rack selectivo, piso, entrepaño...).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `lot`

Lotes de un artículo con caducidad y estado.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `lot_code` | text | いいえ |  |  |
| `expiry_date` | date | はい |  |  |
| `manufactured_on` | date | はい |  |  |
| `on_hold` | boolean | いいえ | `false` |  |
| `hold_reason` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `lpn`

Contenedores con matrícula (LPN): tarimas, cajas y contenedores anidados.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `code` | text | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `parent_lpn_id` | uuid | はい |  | → `lpn.id` |
| `carton_type_id` | uuid | はい |  | → `carton_type.id` |
| `kind` | text | いいえ | `'pallet'::text` |  |
| `status` | text | いいえ | `'active'::text` |  |
| `location_id` | uuid | はい |  | → `location.id` |
| `weight_kg` | numeric | はい |  |  |
| `height_cm` | numeric | はい |  |  |
| `is_sscc` | boolean | いいえ | `false` |  |
| `closed_at` | timestamp with time zone | はい |  |  |
| `closed_by` | uuid | はい |  |  |
| `void_reason` | text | はい |  |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `epc` | text | はい |  |  |

### `organization`

Cada empresa que usa la instalación. Todas las tablas llevan org_id y la seguridad por filas (RLS) separa una de otra.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | はい | `計算列：id` |  |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `owner`

Dueños del inventario (el propio almacén o los clientes de un 3PL o de una plaza comercial).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `partner`

Socios de negocio: proveedores, clientes y transportistas.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `kind` | text | いいえ |  |  |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `contact` | jsonb | いいえ | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `setting`

Valores de la configuración multinivel: llave, nivel (organización, almacén, zona, artículo...) y valor.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `scope_kind` | text | いいえ |  |  |
| `scope_id` | uuid | はい |  |  |
| `key` | text | いいえ |  |  |
| `value` | jsonb | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
| `archived_at` | timestamp with time zone | はい |  |  |

### `task`

Tareas de piso (acomodo, surtido, reabasto, conteo, movimiento) con su estado y quién las tomó.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `kind` | text | いいえ |  |  |
| `status` | text | いいえ | `'open'::text` |  |
| `priority` | integer | いいえ | `50` |  |
| `assigned_to` | uuid | はい |  |  |
| `group_id` | uuid | はい |  |  |
| `reference_kind` | text | はい |  |  |
| `reference_id` | uuid | はい |  |  |
| `item_id` | uuid | はい |  | → `item.id` |
| `owner_id` | uuid | はい |  | → `owner.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `from_location_id` | uuid | はい |  | → `location.id` |
| `to_location_id` | uuid | はい |  | → `location.id` |
| `qty` | numeric | はい |  |  |
| `done_qty` | numeric | いいえ | `0` |  |
| `payload` | jsonb | いいえ | `'{}'::jsonb` |  |
| `sequence` | integer | いいえ | `0` |  |
| `started_at` | timestamp with time zone | はい |  |  |
| `finished_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `warehouse`

Almacenes o CEDIS de la organización.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `timezone` | text | いいえ | `'America/Mexico_City'::text` |  |
| `address` | jsonb | いいえ | `'{}'::jsonb` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
| `length_m` | numeric | はい |  |  |
| `width_m` | numeric | はい |  |  |
| `clear_height_m` | numeric | はい |  |  |
| `usable_area_m2` | numeric | はい |  |  |
| `floor_load_kg_m2` | numeric | はい |  |  |

### `zone`

Zonas de un almacén (recepción, rack, piso, embarque, frío...).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `kind` | text | いいえ | `'storage'::text` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

## コア：ユーザー、セキュリティ、ログ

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `name` | text | いいえ |  |  |
| `prefix` | text | いいえ |  |  |
| `key_hash` | text | いいえ |  |  |
| `permissions` | text[] | いいえ | `'{}'::text[]` |  |
| `warehouse_id` | uuid | はい |  | → `warehouse.id` |
| `expires_at` | timestamp with time zone | はい |  |  |
| `revoked_at` | timestamp with time zone | はい |  |  |
| `last_used_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `app_user`

Usuarios que entran a la app, con contraseña cifrada (hash) y MFA opcional.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `username` | text | いいえ |  |  |
| `display_name` | text | いいえ |  |  |
| `password_hash` | text | いいえ |  |  |
| `mfa_secret` | text | はい |  |  |
| `mfa_enabled` | boolean | いいえ | `false` |  |
| `locale` | text | はい |  | Idioma que eligió la persona (o que le fijó administración): es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT o de. NULL = sigue el idioma por defecto de la plataforma. |
| `failed_logins` | integer | いいえ | `0` |  |
| `locked_until` | timestamp with time zone | はい |  |  |
| `frozen_at` | timestamp with time zone | はい |  |  |
| `frozen_reason` | text | はい |  |  |
| `must_change_password` | boolean | いいえ | `false` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
| `mfa_last_step` | bigint | はい |  |  |
| `a11y_prefs` | jsonb | いいえ | `'{}'::jsonb` | Preferencias de accesibilidad de la persona (contraste, letra, sonido, vibración, voz, aviso de sesión). Ver docs/manuales/accesibilidad.md. |
| `locale_locked` | boolean | いいえ | `false` | true = administración fijó el idioma de esta persona y ella no lo puede cambiar. |

### `approval_request`

Solicitudes de aprobación de una segunda persona y su decisión.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | はい |  | → `warehouse.id` |
| `command_name` | text | いいえ |  |  |
| `payload` | jsonb | いいえ |  |  |
| `reason` | text | いいえ |  |  |
| `impact` | jsonb | いいえ | `'{}'::jsonb` |  |
| `status` | text | いいえ | `'pending'::text` |  |
| `requested_by` | uuid | いいえ |  |  |
| `requested_at` | timestamp with time zone | いいえ | `now()` |  |
| `decided_by` | uuid | はい |  |  |
| `decided_at` | timestamp with time zone | はい |  |  |
| `decision_note` | text | はい |  |  |
| `result` | jsonb | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `audit_chain_head`

Último eslabón de la cadena de auditoría (una sola fila), para sellar el siguiente.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | integer | いいえ |  | 主キー |
| `last_seq` | bigint | いいえ | `0` |  |
| `last_hash` | text | いいえ | `''::text` |  |

### `audit_log`

Auditoría encadenada con hash: cada cambio con antes y después. No se edita ni se borra.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `occurred_at` | timestamp with time zone | いいえ | `clock_timestamp()` |  |
| `actor_kind` | text | いいえ |  |  |
| `actor_id` | uuid | はい |  |  |
| `command_log_id` | uuid | はい |  |  |
| `action` | text | いいえ |  |  |
| `entity` | text | はい |  |  |
| `entity_id` | text | はい |  |  |
| `before` | jsonb | はい |  |  |
| `after` | jsonb | はい |  |  |
| `seal_seq` | bigint | はい |  |  |
| `prev_hash` | text | はい |  |  |
| `hash` | text | はい |  |  |

### `command_failure`

Comandos que fallaron; se guardan aparte para no bloquear reintentos.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | はい |  | → `organization.id` |
| `command_name` | text | いいえ |  |  |
| `idempotency_key` | text | はい |  |  |
| `actor_kind` | text | はい |  |  |
| `actor_id` | uuid | はい |  |  |
| `payload` | jsonb | はい |  |  |
| `error_code` | text | いいえ |  |  |
| `error_message` | text | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `trace_id` | text | はい | `wms.current_trace_id()` | Código de rastreo del comando que falló. |

### `command_log`

Cada comando ejecutado: quién, entrada, resultado y llave de idempotencia.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `command_name` | text | いいえ |  |  |
| `layer` | text | いいえ |  |  |
| `idempotency_key` | text | いいえ |  |  |
| `actor_kind` | text | いいえ |  |  |
| `actor_id` | uuid | はい |  |  |
| `proposed_by_ai` | boolean | いいえ | `false` |  |
| `approval_id` | uuid | はい |  | → `approval_request.id` |
| `source_message_id` | uuid | はい |  |  |
| `import_batch_id` | uuid | はい |  |  |
| `payload` | jsonb | いいえ |  |  |
| `status` | text | いいえ | `'running'::text` |  |
| `result` | jsonb | はい |  |  |
| `started_at` | timestamp with time zone | いいえ | `now()` |  |
| `finished_at` | timestamp with time zone | はい |  |  |
| `trace_id` | text | はい | `wms.current_trace_id()` | Código de rastreo de la petición o trabajo que ejecutó el comando (encabezado x-trace-id). |

### `job`

Cola de trabajos en segundo plano dentro de Postgres (FOR UPDATE SKIP LOCKED).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | はい |  | → `organization.id` |
| `kind` | text | いいえ |  |  |
| `payload` | jsonb | いいえ | `'{}'::jsonb` |  |
| `status` | text | いいえ | `'queued'::text` |  |
| `run_at` | timestamp with time zone | いいえ | `now()` |  |
| `attempts` | integer | いいえ | `0` |  |
| `max_attempts` | integer | いいえ | `5` |  |
| `locked_at` | timestamp with time zone | はい |  |  |
| `last_error` | text | はい |  |  |
| `result` | jsonb | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `finished_at` | timestamp with time zone | はい |  |  |
| `trace_id` | text | はい | `wms.current_trace_id()` | Código de rastreo de quien encoló el trabajo; el worker lo continúa. |

### `outbox_event`

Eventos escritos en la misma transacción que el cambio; el worker los entrega a webhooks.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `event_type` | text | いいえ |  |  |
| `payload` | jsonb | いいえ |  |  |
| `command_log_id` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `published_at` | timestamp with time zone | はい |  |  |
| `trace_id` | text | はい | `wms.current_trace_id()` | Código de rastreo del comando que generó el evento. |

### `role`

Roles con su lista de permisos (nombres de comandos y consultas, con comodines).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `permissions` | text[] | いいえ | `'{}'::text[]` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `description` | text | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |

### `security_alert`

Alertas de seguridad (ráfagas de acciones destructivas, anomalías) y quién las atendió.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `kind` | text | いいえ |  |  |
| `user_id` | uuid | はい |  |  |
| `detail` | jsonb | いいえ | `'{}'::jsonb` |  |
| `resolved_at` | timestamp with time zone | はい |  |  |
| `resolved_by` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `security_event`

Eventos de seguridad que no pasan por el bus: entradas fallidas y exportaciones de reportes.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | はい |  | → `organization.id` |
| `kind` | text | いいえ |  |  |
| `user_id` | uuid | はい |  |  |
| `username` | text | はい |  |  |
| `ip` | text | はい |  |  |
| `detail` | jsonb | いいえ | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `session`

Sesiones abiertas de la app (se guarda el hash del token, no el token).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `user_id` | uuid | いいえ |  | → `app_user.id` |
| `token_hash` | text | いいえ |  |  |
| `mfa_verified` | boolean | いいえ | `false` |  |
| `user_agent` | text | はい |  |  |
| `ip` | text | はい |  |  |
| `expires_at` | timestamp with time zone | いいえ |  |  |
| `revoked_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `last_seen_at` | timestamp with time zone | いいえ | `now()` |  |

### `user_role`

Roles asignados a cada usuario.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `user_id` | uuid | いいえ |  | → `app_user.id` |
| `role_id` | uuid | いいえ |  | → `role.id` |
| `revoked_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `user_scope`

Alcance de cada usuario: qué almacenes y qué dueños puede ver y tocar.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `user_id` | uuid | いいえ |  | → `app_user.id` |
| `warehouse_id` | uuid | はい |  | → `warehouse.id` |
| `owner_id` | uuid | はい |  | → `owner.id` |
| `revoked_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

## 入れる方向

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `supplier_id` | uuid | はい |  | → `partner.id` |
| `asn_number` | text | いいえ |  |  |
| `status` | text | いいえ | `'open'::text` |  |
| `expected_at` | timestamp with time zone | はい |  |  |
| `reference` | text | はい |  |  |
| `source_message_id` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
| `doc_kind` | text | いいえ | `'asn'::text` |  |
| `source_warehouse_id` | uuid | はい |  | → `warehouse.id` |
| `closed_short` | boolean | いいえ | `false` |  |
| `close_reason` | text | はい |  |  |

### `asn_line`

Líneas esperadas de un aviso de llegada.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `asn_id` | uuid | いいえ |  | → `asn.id` |
| `line_no` | integer | いいえ |  |  |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `expected_qty` | numeric | いいえ |  |  |
| `received_qty` | numeric | いいえ | `0` |  |
| `lot_code` | text | はい |  |  |
| `expiry_date` | date | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `lpn_code` | text | はい |  |  |
| `damaged_qty` | numeric | いいえ | `0` |  |
| `refused_qty` | numeric | いいえ | `0` |  |

### `inbound_inspection`

Inspecciones de calidad de lo recibido y su decisión.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `inspection_number` | text | いいえ |  |  |
| `receipt_id` | uuid | いいえ |  | → `receipt.id` |
| `receipt_line_id` | uuid | いいえ |  | → `receipt_line.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `lpn_id` | uuid | はい |  | → `lpn.id` |
| `supplier_id` | uuid | はい |  | → `partner.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `qty` | numeric | いいえ |  |  |
| `sample_qty` | numeric | いいえ |  |  |
| `hold_reason` | text | いいえ | `'policy'::text` |  |
| `status` | text | いいえ | `'pending'::text` |  |
| `accepted_qty` | numeric | はい |  |  |
| `rejected_qty` | numeric | はい |  |  |
| `disposition` | text | はい |  |  |
| `returned_qty` | numeric | いいえ | `0` |  |
| `note` | text | はい |  |  |
| `decided_by` | uuid | はい |  |  |
| `decided_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `receipt`

Recepciones: lo que realmente llegó, con o sin aviso.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `asn_id` | uuid | はい |  | → `asn.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `receipt_number` | text | いいえ |  |  |
| `dock_location_id` | uuid | いいえ |  | → `location.id` |
| `status` | text | いいえ | `'open'::text` |  |
| `opened_by` | uuid | はい |  |  |
| `closed_at` | timestamp with time zone | はい |  |  |
| `note` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `appointment_id` | uuid | はい |  | → `dock_appointment.id` |
| `arrival` | text | はい |  |  |

### `receipt_discrepancy`

Diferencias de una recepción contra su aviso (faltante, sobrante, artículo no esperado, daño).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `receipt_id` | uuid | はい |  | → `receipt.id` |
| `asn_id` | uuid | はい |  | → `asn.id` |
| `asn_line_id` | uuid | はい |  | → `asn_line.id` |
| `receipt_line_id` | uuid | はい |  | → `receipt_line.id` |
| `item_id` | uuid | はい |  | → `item.id` |
| `kind` | text | いいえ |  |  |
| `qty` | numeric | はい |  |  |
| `expected_qty` | numeric | はい |  |  |
| `received_qty` | numeric | はい |  |  |
| `scanned_code` | text | はい |  |  |
| `description` | text | はい |  |  |
| `reason_code` | text | はい |  |  |
| `detail` | jsonb | いいえ | `'{}'::jsonb` |  |
| `status` | text | いいえ | `'open'::text` |  |
| `assigned_to` | uuid | はい |  |  |
| `resolution` | text | はい |  |  |
| `resolved_by` | uuid | はい |  |  |
| `resolved_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `receipt_line`

Cada captura de recepción: artículo, cantidad, lote, LPN y ubicación de recibo.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `receipt_id` | uuid | いいえ |  | → `receipt.id` |
| `asn_line_id` | uuid | はい |  | → `asn_line.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `lpn_id` | uuid | はい |  | → `lpn.id` |
| `qty` | numeric | いいえ |  |  |
| `stock_status` | text | いいえ |  |  |
| `temperature_c` | numeric | はい |  |  |
| `movement_id` | bigint | はい |  | → `inventory_movement.id` |
| `putaway_task_id` | uuid | はい |  | → `task.id` |
| `voided` | boolean | いいえ | `false` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `uom` | text | はい |  |  |
| `reason_code` | text | はい |  |  |
| `note` | text | はい |  |  |
| `keyed` | boolean | いいえ | `false` |  |
| `replaces_line_id` | uuid | はい |  | → `receipt_line.id` |
| `void_reason` | text | はい |  |  |
| `voided_at` | timestamp with time zone | はい |  |  |
| `voided_by` | uuid | はい |  |  |
| `inspection_id` | uuid | はい |  |  |

## 棚卸と補充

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `name` | text | いいえ |  |  |
| `kind` | text | いいえ |  |  |
| `blind` | boolean | いいえ | `true` |  |
| `criteria` | jsonb | いいえ | `'{}'::jsonb` |  |
| `status` | text | いいえ | `'open'::text` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `closed_at` | timestamp with time zone | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `frozen` | boolean | いいえ | `false` |  |
| `program_id` | uuid | はい |  | → `count_program.id` |
| `close_note` | text | はい |  |  |
| `closed_by` | uuid | はい |  |  |

### `count_result`

Resultados capturados de cada conteo y su diferencia contra el saldo.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `plan_id` | uuid | いいえ |  | → `count_plan.id` |
| `task_id` | uuid | いいえ |  | → `task.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `attempt` | integer | いいえ | `1` |  |
| `system_qty` | numeric | いいえ |  |  |
| `counted_qty` | numeric | いいえ |  |  |
| `variance` | numeric | いいえ |  |  |
| `status` | text | いいえ |  |  |
| `movement_id` | bigint | はい |  | → `inventory_movement.id` |
| `counted_by` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `unit_cost` | numeric | いいえ | `0` |  |
| `decided_by` | uuid | はい |  |  |
| `decision_note` | text | はい |  |  |

### `replenish_rule`

Reglas de reabasto de ubicaciones de surtido (mínimo, máximo y de dónde se surte).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `min_qty` | numeric | いいえ |  |  |
| `max_qty` | numeric | いいえ |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `case_qty` | numeric | はい |  |  |

## 出荷と梱包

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `order_line_id` | uuid | いいえ |  | → `order_line.id` |
| `balance_id` | uuid | いいえ |  | → `inventory_balance.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `qty` | numeric | いいえ |  |  |
| `picked_qty` | numeric | いいえ | `0` |  |
| `shipped_qty` | numeric | いいえ | `0` |  |
| `staged_location_id` | uuid | はい |  | → `location.id` |
| `pick_task_id` | uuid | はい |  | → `task.id` |
| `status` | text | いいえ | `'open'::text` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `pick_uom` | text | はい |  |  |
| `uom_factor` | numeric | いいえ | `1` |  |

### `carton_type`

Tipos de caja de empaque con medidas y peso máximo (cartonización).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `kind` | text | いいえ | `'box'::text` |  |
| `length_cm` | numeric | いいえ |  |  |
| `width_cm` | numeric | いいえ |  |  |
| `height_cm` | numeric | いいえ |  |  |
| `max_weight_kg` | numeric | いいえ |  |  |
| `tare_kg` | numeric | いいえ | `0` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `nest_rank` | integer | はい |  |  |
| `max_load_height_cm` | numeric | はい |  |  |
| `overhang_cm` | numeric | いいえ | `0` |  |
| `standard` | text | はい |  |  |

### `container`

Contenedor de empaque (caja o tarima) con su peso, medidas y estado.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `order_id` | uuid | いいえ |  | → `outbound_order.id` |
| `code` | text | いいえ |  |  |
| `status` | text | いいえ | `'open'::text` |  |
| `weight_kg` | numeric | はい |  |  |
| `shipment_id` | uuid | はい |  | → `shipment.id` |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `kind` | text | いいえ | `'box'::text` |  |
| `carton_type_id` | uuid | はい |  | → `carton_type.id` |
| `parent_container_id` | uuid | はい |  | → `container.id` |
| `cart_code` | text | はい |  |  |
| `cart_position` | integer | はい |  |  |
| `expected_weight_kg` | numeric | はい |  |  |
| `cancel_reason` | text | はい |  |  |
| `layer` | integer | はい |  |  |
| `height_cm` | numeric | はい |  |  |
| `sorter_lane` | text | はい |  |  |
| `sorted_at` | timestamp with time zone | はい |  |  |

### `container_line`

Contenido de cada contenedor de empaque.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `container_id` | uuid | いいえ |  | → `container.id` |
| `order_line_id` | uuid | いいえ |  | → `order_line.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `qty` | numeric | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `voided_at` | timestamp with time zone | はい |  |  |
| `voided_by` | uuid | はい |  |  |
| `void_reason` | text | はい |  |  |

### `customer_outbound_policy`

Lo que acepta cada cliente (sustitutos, faltantes, vida útil mínima); vacío = se usa el ajuste multinivel.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `customer_id` | uuid | いいえ |  | → `partner.id` |
| `accept_over_ship_pct` | numeric | はい |  |  |
| `shortage_action` | text | はい |  |  |
| `allow_substitution` | boolean | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `min_shelf_life_days` | integer | はい |  |  |
| `min_shelf_life_pct` | numeric | はい |  |  |
| `allocation_strategy` | text | はい |  |  |

### `item_substitute`

Artículos que pueden sustituir a otro al surtir, si el cliente lo acepta.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `substitute_item_id` | uuid | いいえ |  | → `item.id` |
| `customer_id` | uuid | はい |  | → `partner.id` |
| `ratio` | numeric | いいえ | `1` |  |
| `priority` | integer | いいえ | `1` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `order_line`

Líneas de un pedido: artículo, cantidad pedida, asignada, surtida y embarcada.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `order_id` | uuid | いいえ |  | → `outbound_order.id` |
| `line_no` | integer | いいえ |  |  |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `qty` | numeric | いいえ |  |  |
| `lot_code` | text | はい |  |  |
| `allocated_qty` | numeric | いいえ | `0` |  |
| `picked_qty` | numeric | いいえ | `0` |  |
| `packed_qty` | numeric | いいえ | `0` |  |
| `shipped_qty` | numeric | いいえ | `0` |  |
| `short_qty` | numeric | いいえ | `0` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `substituted_qty` | numeric | いいえ | `0` |  |
| `substitute_for_line_id` | uuid | はい |  | → `order_line.id` |
| `over_qty` | numeric | いいえ | `0` |  |
| `shortage_action` | text | はい |  |  |

### `outbound_order`

Pedidos de salida (clientes, tiendas, e-commerce).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `order_number` | text | いいえ |  |  |
| `customer_id` | uuid | はい |  | → `partner.id` |
| `carrier_id` | uuid | はい |  | → `partner.id` |
| `ship_to` | jsonb | いいえ | `'{}'::jsonb` |  |
| `priority` | integer | いいえ | `50` |  |
| `requested_ship_date` | date | はい |  |  |
| `status` | text | いいえ | `'open'::text` |  |
| `wave_id` | uuid | はい |  | → `wave.id` |
| `source_message_id` | uuid | はい |  |  |
| `shipped_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
| `backorder_of` | uuid | はい |  | → `outbound_order.id` |
| `released_at` | timestamp with time zone | はい |  |  |

### `printer`

Impresoras de etiquetas registradas por almacén.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `host` | text | いいえ |  |  |
| `port` | integer | いいえ | `9100` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `shipment`

Embarques: lo que salió, con guía y transportista.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `shipment_number` | text | いいえ |  |  |
| `carrier_id` | uuid | はい |  | → `partner.id` |
| `tracking_number` | text | はい |  |  |
| `status` | text | いいえ | `'shipped'::text` |  |
| `shipped_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `wave`

Olas de surtido que agrupan pedidos.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `wave_number` | text | いいえ |  |  |
| `pick_method` | text | いいえ |  |  |
| `staging_location_id` | uuid | いいえ |  | → `location.id` |
| `status` | text | いいえ | `'planned'::text` |  |
| `criteria` | jsonb | いいえ | `'{}'::jsonb` |  |
| `released_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `template_id` | uuid | はい |  | → `wave_template.id` |
| `cluster_size` | integer | いいえ | `6` |  |
| `replenish_first` | boolean | いいえ | `false` |  |
| `cancel_reason` | text | はい |  |  |

### `wave_template`

Plantillas para armar olas con los mismos criterios.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `owner_id` | uuid | はい |  | → `owner.id` |
| `customer_id` | uuid | はい |  | → `partner.id` |
| `carrier_id` | uuid | はい |  | → `partner.id` |
| `pick_method` | text | いいえ |  |  |
| `staging_location_id` | uuid | いいえ |  | → `location.id` |
| `max_orders` | integer | いいえ | `100` |  |
| `max_priority` | integer | はい |  |  |
| `ship_within_days` | integer | はい |  |  |
| `cutoff_time` | time without time zone | はい |  |  |
| `cluster_size` | integer | いいえ | `6` |  |
| `replenish_first` | boolean | いいえ | `false` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

## 外部連携と一括取り込み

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `command_name` | text | いいえ |  |  |
| `file_name` | text | はい |  |  |
| `status` | text | いいえ | `'validating'::text` |  |
| `total_rows` | integer | いいえ | `0` |  |
| `valid_rows` | integer | いいえ | `0` |  |
| `invalid_rows` | integer | いいえ | `0` |  |
| `applied_rows` | integer | いいえ | `0` |  |
| `failed_rows` | integer | いいえ | `0` |  |
| `actor_kind` | text | いいえ |  |  |
| `actor_id` | uuid | はい |  |  |
| `note` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `import_column_map`

Mapeos de columnas guardados para repetir una carga con el mismo archivo.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `name` | text | いいえ |  |  |
| `command_name` | text | いいえ |  |  |
| `version` | integer | いいえ |  |  |
| `mapping` | jsonb | いいえ |  |  |
| `suggested_by_ai` | boolean | いいえ | `false` |  |
| `created_by` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `import_row`

Filas de un lote de carga con su resultado.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `batch_id` | uuid | いいえ |  | → `import_batch.id` |
| `row_no` | integer | いいえ |  |  |
| `input` | jsonb | いいえ |  |  |
| `status` | text | いいえ | `'pending'::text` |  |
| `error` | text | はい |  |  |
| `result` | jsonb | はい |  |  |
| `command_log_id` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `inbox_message`

Bandeja de entrada: cada mensaje recibido de un sistema externo y en qué terminó.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `endpoint_id` | uuid | いいえ |  | → `integration_endpoint.id` |
| `message_id` | text | いいえ |  |  |
| `message_type` | text | いいえ |  |  |
| `correlation_id` | text | はい |  |  |
| `content_type` | text | いいえ | `'application/json'::text` |  |
| `body` | text | いいえ |  |  |
| `body_sha256` | text | いいえ |  |  |
| `signature_valid` | boolean | はい |  |  |
| `status` | text | いいえ | `'received'::text` |  |
| `mapping_id` | uuid | はい |  | → `mapping_profile.id` |
| `target_command` | text | はい |  |  |
| `mapped_input` | jsonb | はい |  |  |
| `result` | jsonb | はい |  |  |
| `error` | text | はい |  |  |
| `attempts` | integer | いいえ | `0` |  |
| `received_at` | timestamp with time zone | いいえ | `now()` |  |
| `processed_at` | timestamp with time zone | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `occurred_at` | timestamp with time zone | はい |  |  |
| `source_system` | text | はい |  |  |
| `signature_sha256` | text | はい |  |  |

### `integration_endpoint`

Sistemas externos conectados (ERP, e-commerce, socios EDI) con su firma y llave.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `secret_env` | text | はい |  |  |
| `require_signature` | boolean | いいえ | `true` |  |
| `api_key_id` | uuid | はい |  | → `api_key.id` |
| `x12_sender_id` | text | はい |  |  |
| `x12_receiver_id` | text | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `mapping_profile`

Mapeos versionados de un tipo de mensaje externo a un comando.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `endpoint_id` | uuid | いいえ |  | → `integration_endpoint.id` |
| `message_type` | text | いいえ |  |  |
| `version` | integer | いいえ |  |  |
| `target_command` | text | いいえ |  |  |
| `mapping` | jsonb | いいえ |  |  |
| `active` | boolean | いいえ | `true` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `webhook_delivery`

Cada intento de entrega de un webhook y su respuesta.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `subscription_id` | uuid | いいえ |  | → `webhook_subscription.id` |
| `event_id` | bigint | いいえ |  |  |
| `event_type` | text | いいえ |  |  |
| `attempt` | integer | いいえ |  |  |
| `status_code` | integer | はい |  |  |
| `ok` | boolean | いいえ |  |  |
| `error` | text | はい |  |  |
| `delivered_at` | timestamp with time zone | いいえ | `now()` |  |

### `webhook_subscription`

Suscripciones de webhooks: qué eventos se mandan, a qué URL y en qué formato (JSON o X12).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `endpoint_id` | uuid | いいえ |  | → `integration_endpoint.id` |
| `event_types` | text[] | いいえ |  |  |
| `url` | text | いいえ |  |  |
| `format` | text | いいえ | `'json'::text` |  |
| `x12_set` | text | はい |  |  |
| `active` | boolean | いいえ | `true` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

## バースと3PL請求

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `event` | text | いいえ |  |  |
| `source_kind` | text | いいえ |  |  |
| `source_id` | text | いいえ |  |  |
| `activity_date` | date | いいえ |  |  |
| `qty` | numeric | いいえ |  |  |
| `rate` | numeric | いいえ |  |  |
| `amount` | numeric | いいえ |  |  |
| `currency` | text | いいえ |  |  |
| `run_id` | uuid | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `billing_rate`

Tarifas de cobro 3PL por dueño (almacenaje, entradas, salidas, servicios).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `event` | text | いいえ |  |  |
| `rate` | numeric | いいえ |  |  |
| `currency` | text | いいえ | `'MXN'::text` |  |
| `valid_from` | date | いいえ | `CURRENT_DATE` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `dock_appointment`

Citas de andén para descargar o cargar.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `dock_location_id` | uuid | いいえ |  | → `location.id` |
| `kind` | text | いいえ |  |  |
| `carrier_id` | uuid | はい |  | → `partner.id` |
| `reference` | text | はい |  |  |
| `starts_at` | timestamp with time zone | いいえ |  |  |
| `ends_at` | timestamp with time zone | いいえ |  |  |
| `status` | text | いいえ | `'scheduled'::text` |  |
| `arrived_at` | timestamp with time zone | はい |  |  |
| `note` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |
| `expected_equipment` | text | はい |  |  |
| `expected_seal` | text | はい |  |  |

### `storage_snapshot`

Unidades guardadas por dueño y almacén al cierre de cada día (base del cobro de almacenaje).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `snapshot_date` | date | いいえ |  | 主キー |
| `warehouse_id` | uuid | いいえ |  | 主キー; → `warehouse.id` |
| `owner_id` | uuid | いいえ |  | 主キー; → `owner.id` |
| `units` | numeric | いいえ |  |  |
| `locations` | integer | いいえ |  |  |

## ロケーションと品目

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `class_a` | text | いいえ |  |  |
| `class_b` | text | いいえ |  |  |
| `separation` | text | いいえ | `'location'::text` |  |
| `note` | text | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `location_lock`

Bloqueos de una ubicación (conteo, daño, mantenimiento) con quién, cuándo y por qué.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `direction` | text | いいえ |  |  |
| `reason_code` | text | いいえ |  |  |
| `note` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `released_at` | timestamp with time zone | はい |  |  |
| `released_by` | uuid | はい |  |  |
| `release_note` | text | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `location_slot`

Slot fijo: ubicación dedicada a un artículo, con mínimo y máximo para reabasto.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `min_qty` | numeric | はい |  |  |
| `max_qty` | numeric | はい |  |  |
| `exclusive` | boolean | いいえ | `true` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

## トラック積み込み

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `load_number` | text | いいえ |  |  |
| `carrier_id` | uuid | はい |  | → `partner.id` |
| `vehicle_type` | text | いいえ | `'dry_van'::text` |  |
| `max_weight_kg` | numeric | はい |  |  |
| `max_volume_m3` | numeric | はい |  |  |
| `max_pallet_positions` | integer | はい |  |  |
| `trailer_number` | text | はい |  |  |
| `plates` | text | はい |  |  |
| `trailer_id` | uuid | はい |  |  |
| `driver_name` | text | はい |  |  |
| `dock_location_id` | uuid | はい |  | → `location.id` |
| `departure_from` | timestamp with time zone | はい |  |  |
| `departure_to` | timestamp with time zone | はい |  |  |
| `status` | text | いいえ | `'planned'::text` |  |
| `seal_number` | text | はい |  |  |
| `sealed_at` | timestamp with time zone | はい |  |  |
| `sealed_by` | uuid | はい |  |  |
| `voided_seals` | text[] | いいえ | `'{}'::text[]` |  |
| `partial_close_reason` | text | はい |  |  |
| `closed_at` | timestamp with time zone | はい |  |  |
| `closed_by` | uuid | はい |  |  |
| `shipped_at` | timestamp with time zone | はい |  |  |
| `shipped_by` | uuid | はい |  |  |
| `cancel_reason` | text | はい |  |  |
| `notes` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `load_container`

Cada contenedor subido al camión; si se baja queda con estado removed, quién y por qué.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `load_id` | uuid | いいえ |  | → `load.id` |
| `load_order_id` | uuid | いいえ |  | → `load_order.id` |
| `container_id` | uuid | いいえ |  | → `container.id` |
| `status` | text | いいえ | `'loaded'::text` |  |
| `warnings` | text[] | いいえ | `'{}'::text[]` |  |
| `loaded_at` | timestamp with time zone | いいえ | `now()` |  |
| `loaded_by` | uuid | はい |  |  |
| `removed_at` | timestamp with time zone | はい |  |  |
| `removed_by` | uuid | はい |  |  |
| `remove_reason` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `load_order`

Pedidos asignados a cada parada de una carga.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `load_id` | uuid | いいえ |  | → `load.id` |
| `stop_id` | uuid | いいえ |  | → `load_stop.id` |
| `order_id` | uuid | いいえ |  | → `outbound_order.id` |
| `status` | text | いいえ | `'assigned'::text` |  |
| `volume_m3` | numeric | いいえ | `0` |  |
| `pallet_positions` | numeric | いいえ | `0` |  |
| `shipment_number` | text | はい |  |  |
| `removed_at` | timestamp with time zone | はい |  |  |
| `removed_by` | uuid | はい |  |  |
| `remove_reason` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `load_stop`

Paradas de una carga en orden de entrega.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `load_id` | uuid | いいえ |  | → `load.id` |
| `sequence` | integer | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `customer_id` | uuid | はい |  | → `partner.id` |
| `ship_to` | jsonb | いいえ | `'{}'::jsonb` |  |
| `shipment_numbers` | text[] | いいえ | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

## ヤード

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `direction` | text | いいえ | `'both'::text` |  |
| `refrigerated` | boolean | いいえ | `false` |  |
| `blocked_at` | timestamp with time zone | はい |  |  |
| `blocked_reason` | text | はい |  |  |
| `blocked_by` | uuid | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `yard_area`

Áreas del patio (estacionamiento de remolques, espera).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `kind` | text | いいえ |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `yard_equipment`

Remolques, cajas y tractos que están o estuvieron en el patio.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `kind` | text | いいえ |  |  |
| `carrier_id` | uuid | はい |  | → `partner.id` |
| `number` | text | いいえ |  |  |
| `load_state` | text | いいえ |  |  |
| `refrigerated` | boolean | いいえ | `false` |  |
| `status` | text | いいえ | `'in_yard'::text` |  |
| `hold_reason` | text | はい |  |  |
| `appointment_id` | uuid | はい |  | → `dock_appointment.id` |
| `driver_name` | text | はい |  |  |
| `plate` | text | はい |  |  |
| `seal_arrival` | text | はい |  |  |
| `seal_current` | text | はい |  |  |
| `seal_departure` | text | はい |  |  |
| `load_reference` | text | はい |  |  |
| `load_status` | text | いいえ | `'none'::text` |  |
| `slot_id` | uuid | はい |  | → `yard_slot.id` |
| `door_id` | uuid | はい |  | → `dock_door.id` |
| `arrived_at` | timestamp with time zone | いいえ | `now()` |  |
| `departed_at` | timestamp with time zone | はい |  |  |
| `note` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `yard_event`

Bitácora del patio: entradas, salidas, sellos y movimientos. No se edita.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `equipment_id` | uuid | いいえ |  | → `yard_equipment.id` |
| `kind` | text | いいえ |  |  |
| `from_place` | text | はい |  |  |
| `to_place` | text | はい |  |  |
| `details` | jsonb | いいえ | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `yard_move`

Movimientos de remolques pedidos al patiero (cajón, andén) y su confirmación.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `equipment_id` | uuid | いいえ |  | → `yard_equipment.id` |
| `from_slot_id` | uuid | はい |  | → `yard_slot.id` |
| `from_door_id` | uuid | はい |  | → `dock_door.id` |
| `to_slot_id` | uuid | はい |  | → `yard_slot.id` |
| `to_door_id` | uuid | はい |  | → `dock_door.id` |
| `status` | text | いいえ | `'open'::text` |  |
| `priority` | integer | いいえ | `50` |  |
| `assigned_to` | uuid | はい |  |  |
| `started_at` | timestamp with time zone | はい |  |  |
| `finished_at` | timestamp with time zone | はい |  |  |
| `final_slot_id` | uuid | はい |  | → `yard_slot.id` |
| `final_door_id` | uuid | はい |  | → `dock_door.id` |
| `exception` | text | はい |  |  |
| `note` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `yard_slot`

Cajones del patio donde se estaciona un remolque.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `area_id` | uuid | いいえ |  | → `yard_area.id` |
| `code` | text | いいえ |  |  |
| `refrigerated` | boolean | いいえ | `false` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

## 作業管理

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `user_id` | uuid | いいえ |  | → `app_user.id` |
| `reason` | text | いいえ |  |  |
| `started_at` | timestamp with time zone | いいえ |  |  |
| `ended_at` | timestamp with time zone | はい |  |  |
| `note` | text | はい |  |  |
| `voided_at` | timestamp with time zone | はい |  |  |
| `void_reason` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `labor_standard`

Estándares de tiempo por tipo de tarea y almacén (solo uno vigente a la vez).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `task_kind` | text | いいえ |  |  |
| `fixed_seconds` | numeric | いいえ |  |  |
| `per_unit_seconds` | numeric | いいえ | `0` |  |
| `per_location_seconds` | numeric | いいえ | `0` |  |
| `valid_from` | timestamp with time zone | いいえ | `now()` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `note` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

## 在庫管理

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | はい |  | → `warehouse.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `category` | text | いいえ |  |  |
| `direction` | text | いいえ | `'both'::text` |  |
| `requires_approval` | boolean | いいえ | `false` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `count_plan_location`

Ubicaciones que cubre un plan de conteo.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `plan_id` | uuid | いいえ |  | → `count_plan.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |

### `count_program`

Programas de conteo cíclico (ABC, por zona) que generan planes solos.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `name` | text | いいえ |  |  |
| `a_days` | integer | いいえ |  |  |
| `b_days` | integer | いいえ |  |  |
| `c_days` | integer | いいえ |  |  |
| `abc_window_days` | integer | いいえ | `90` |  |
| `max_locations_per_day` | integer | はい |  |  |
| `blind` | boolean | いいえ | `true` |  |
| `active` | boolean | いいえ | `true` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `count_program_run`

Una corrida por programa y día: generar dos veces el mismo día no duplica.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `program_id` | uuid | いいえ |  | → `count_program.id` |
| `run_date` | date | いいえ |  |  |
| `plan_id` | uuid | はい |  | → `count_plan.id` |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `inventory_hold`

Retenciones de inventario (por lote, artículo o ubicación) con motivo y quién las liberó.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | はい |  | → `warehouse.id` |
| `kind` | text | いいえ |  |  |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `item_id` | uuid | はい |  | → `item.id` |
| `owner_id` | uuid | はい |  | → `owner.id` |
| `location_id` | uuid | はい |  | → `location.id` |
| `reason_code` | text | いいえ |  |  |
| `reason` | text | いいえ |  |  |
| `placed_by` | uuid | いいえ |  |  |
| `placed_at` | timestamp with time zone | いいえ | `now()` |  |
| `released_by` | uuid | はい |  |  |
| `released_at` | timestamp with time zone | はい |  |  |
| `release_note` | text | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `transfer_line`

Líneas de un traspaso: artículo, cantidad enviada y recibida.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `transfer_id` | uuid | いいえ |  | → `transfer_order.id` |
| `line_no` | integer | いいえ |  |  |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `qty` | numeric | いいえ |  |  |
| `shipped_qty` | numeric | いいえ | `0` |  |
| `received_qty` | numeric | いいえ | `0` |  |
| `damaged_qty` | numeric | いいえ | `0` |  |
| `over_qty` | numeric | いいえ | `0` |  |
| `short_qty` | numeric | いいえ | `0` |  |
| `returned_qty` | numeric | いいえ | `0` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `transfer_order`

Traspasos entre almacenes de la organización.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `number` | text | いいえ |  |  |
| `from_warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `to_warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `status` | text | いいえ | `'open'::text` |  |
| `transit_location_id` | uuid | はい |  | → `location.id` |
| `transit_lpn_id` | uuid | はい |  | → `lpn.id` |
| `note` | text | はい |  |  |
| `close_note` | text | はい |  |  |
| `shipped_at` | timestamp with time zone | はい |  |  |
| `closed_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

## 返品とRTV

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `stock_status` | text | いいえ |  |  |
| `qty` | numeric | いいえ |  |  |
| `method` | text | いいえ |  |  |
| `witness` | text | いいえ |  |  |
| `evidence_ref` | text | いいえ |  |  |
| `reason` | text | いいえ |  |  |
| `reference_kind` | text | はい |  |  |
| `reference_id` | uuid | はい |  |  |
| `movement_id` | bigint | はい |  | → `inventory_movement.id` |
| `approval_id` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `return_inspection`

Inspección de lo devuelto y su destino (reacomodar, reparar, destruir, regresar al proveedor).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `receipt_line_id` | uuid | いいえ |  | → `return_receipt_line.id` |
| `qty` | numeric | いいえ |  |  |
| `disposition` | text | いいえ |  |  |
| `reason` | text | はい |  |  |
| `to_location_id` | uuid | はい |  | → `location.id` |
| `movement_id` | bigint | はい |  | → `inventory_movement.id` |
| `vas_task_id` | uuid | はい |  |  |
| `disposal_id` | uuid | はい |  |  |
| `approval_id` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `return_receipt`

Recepciones de devoluciones.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `rma_id` | uuid | いいえ |  | → `rma.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `status` | text | いいえ | `'open'::text` |  |
| `opened_by` | uuid | はい |  |  |
| `closed_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `return_receipt_line`

Lo recibido en una devolución, línea por línea.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `return_receipt_id` | uuid | いいえ |  | → `return_receipt.id` |
| `rma_id` | uuid | いいえ |  | → `rma.id` |
| `rma_line_id` | uuid | いいえ |  | → `rma_line.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `stock_status` | text | いいえ |  |  |
| `condition` | text | いいえ | `'good'::text` |  |
| `flags` | text[] | いいえ | `'{}'::text[]` |  |
| `qty` | numeric | いいえ |  |  |
| `inspected_qty` | numeric | いいえ | `0` |  |
| `movement_id` | bigint | はい |  | → `inventory_movement.id` |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `rma`

Autorizaciones de devolución de clientes (RMA).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `rma_number` | text | いいえ |  |  |
| `order_id` | uuid | はい |  | → `outbound_order.id` |
| `customer_id` | uuid | はい |  | → `partner.id` |
| `kind` | text | いいえ | `'authorized'::text` |  |
| `status` | text | いいえ | `'open'::text` |  |
| `reason` | text | いいえ |  |  |
| `valid_until` | date | はい |  |  |
| `closed_at` | timestamp with time zone | はい |  |  |
| `close_reason` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `rma_line`

Líneas autorizadas de una devolución.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `rma_id` | uuid | いいえ |  | → `rma.id` |
| `line_no` | integer | いいえ |  |  |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `order_line_id` | uuid | はい |  | → `order_line.id` |
| `authorized_qty` | numeric | いいえ |  |  |
| `received_qty` | numeric | いいえ | `0` |  |
| `reason_code` | text | はい |  |  |
| `serial` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `rtv_line`

Líneas de una devolución al proveedor.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `rtv_id` | uuid | いいえ |  | → `rtv_order.id` |
| `line_no` | integer | いいえ |  |  |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `qty` | numeric | いいえ |  |  |
| `picked_qty` | numeric | いいえ | `0` |  |
| `shipped_qty` | numeric | いいえ | `0` |  |
| `from_statuses` | text[] | いいえ | `ARRAY['quarantine'::text, 'damaged'::text, 'hold'::text]` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `rtv_order`

Devoluciones al proveedor (RTV).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `rtv_number` | text | いいえ |  |  |
| `supplier_id` | uuid | いいえ |  | → `partner.id` |
| `vendor_auth` | text | はい |  |  |
| `reason` | text | いいえ |  |  |
| `status` | text | いいえ | `'open'::text` |  |
| `carrier_id` | uuid | はい |  | → `partner.id` |
| `tracking_number` | text | はい |  |  |
| `shipped_at` | timestamp with time zone | はい |  |  |
| `cancel_reason` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `rtv_pick`

Cada surtido de RTV: de dónde salió y a qué mesa de embarque fue.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `rtv_line_id` | uuid | いいえ |  | → `rtv_line.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `from_location_id` | uuid | いいえ |  | → `location.id` |
| `to_location_id` | uuid | いいえ |  | → `location.id` |
| `stock_status` | text | いいえ |  |  |
| `qty` | numeric | いいえ |  |  |
| `movement_id` | bigint | はい |  | → `inventory_movement.id` |
| `status` | text | いいえ | `'staged'::text` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

## キットと流通加工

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `kit_item_id` | uuid | いいえ |  | → `item.id` |
| `version` | integer | いいえ |  |  |
| `note` | text | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `kit_bom_line`

Componentes de una lista de materiales de kit.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `bom_id` | uuid | いいえ |  | → `kit_bom.id` |
| `component_item_id` | uuid | いいえ |  | → `item.id` |
| `qty_per` | numeric | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `vas_task`

Servicios de valor agregado (etiquetar, reempacar, armar exhibidor) y su avance.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `kind` | text | いいえ |  |  |
| `instructions` | text | いいえ |  |  |
| `order_id` | uuid | はい |  | → `outbound_order.id` |
| `order_line_id` | uuid | はい |  | → `order_line.id` |
| `reference_kind` | text | はい |  |  |
| `reference_id` | uuid | はい |  |  |
| `item_id` | uuid | はい |  | → `item.id` |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `serial` | text | はい |  |  |
| `location_id` | uuid | はい |  | → `location.id` |
| `qty` | numeric | いいえ |  |  |
| `done_qty` | numeric | いいえ | `0` |  |
| `status` | text | いいえ | `'open'::text` |  |
| `assigned_to` | uuid | はい |  |  |
| `started_at` | timestamp with time zone | はい |  |  |
| `finished_at` | timestamp with time zone | はい |  |  |
| `outcome` | text | はい |  |  |
| `note` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `work_order`

Órdenes de trabajo para armar o desarmar kits.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `owner_id` | uuid | いいえ |  | → `owner.id` |
| `wo_number` | text | いいえ |  |  |
| `kind` | text | いいえ |  |  |
| `kit_item_id` | uuid | いいえ |  | → `item.id` |
| `bom_id` | uuid | いいえ |  | → `kit_bom.id` |
| `station_location_id` | uuid | いいえ |  | → `location.id` |
| `qty_planned` | numeric | いいえ |  |  |
| `qty_done` | numeric | いいえ | `0` |  |
| `status` | text | いいえ | `'open'::text` |  |
| `cancel_reason` | text | はい |  |  |
| `finished_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `work_order_component`

Componentes apartados y consumidos por una orden de trabajo.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `work_order_id` | uuid | いいえ |  | → `work_order.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `qty_per` | numeric | いいえ |  |  |
| `required_qty` | numeric | いいえ |  |  |
| `staged_qty` | numeric | いいえ | `0` |  |
| `consumed_qty` | numeric | いいえ | `0` |  |
| `returned_qty` | numeric | いいえ | `0` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

## コンテナ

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `lpn_id` | uuid | いいえ |  | → `lpn.id` |
| `event` | text | いいえ |  |  |
| `from_location_id` | uuid | はい |  | → `location.id` |
| `to_location_id` | uuid | はい |  | → `location.id` |
| `parent_lpn_id` | uuid | はい |  | → `lpn.id` |
| `detail` | jsonb | いいえ | `'{}'::jsonb` |  |
| `command_log_id` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `pallet_rule`

Límites de tarima que pide un cliente o un transportista (peso, altura, camas).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `partner_id` | uuid | いいえ |  | → `partner.id` |
| `carton_type_id` | uuid | はい |  | → `carton_type.id` |
| `max_height_cm` | numeric | はい |  |  |
| `max_weight_kg` | numeric | はい |  |  |
| `allow_mixed_items` | boolean | いいえ | `true` |  |
| `note` | text | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

## 保管ルール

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `zone_id` | uuid | はい |  | → `zone.id` |
| `code` | text | いいえ |  |  |
| `width_m` | numeric | はい |  |  |
| `length_m` | numeric | はい |  |  |
| `equipment` | text | いいえ | `'manual'::text` |  |
| `one_way` | boolean | いいえ | `false` |  |
| `note` | text | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `item_family`

Familias de artículo (departamento, familia, subfamilia), otro nivel de la configuración multinivel.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `parent_id` | uuid | はい |  | → `item_family.id` |
| `level` | text | いいえ |  |  |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `description` | text | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `rack`

Racks (estructuras) de un pasillo: medidas, niveles y datos de la placa del fabricante (carga por nivel, por bahía y por marco). Los usan las reglas de carga y de segregación.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `zone_id` | uuid | いいえ |  | → `zone.id` |
| `aisle_code` | text | いいえ |  |  |
| `code` | text | いいえ |  |  |
| `rack_type` | text | いいえ | `'selective'::text` |  |
| `height_cm` | numeric | いいえ |  |  |
| `width_cm` | numeric | いいえ |  |  |
| `depth_cm` | numeric | いいえ |  |  |
| `levels` | integer | いいえ |  |  |
| `positions_per_level` | integer | いいえ | `1` |  |
| `level_load_kg` | numeric | はい |  | Carga por par de largueros (nivel), la misma para todos los niveles. level_loads_kg manda si se captura. |
| `bay_load_kg` | numeric | はい |  | Carga total de la bahía. |
| `level_heights_cm` | numeric[] | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
| `level_loads_kg` | numeric[] | はい |  | Carga por par de largueros de cada nivel, de abajo hacia arriba, según la placa. |
| `frame_load_kg` | numeric | はい |  | Carga que aguanta un marco según la placa. La bahía no pasa de este valor (así ningún marco, que comparte carga con la bahía vecina, se pasa). |
| `manufacturer` | text | はい |  |  |
| `plate_reference` | text | はい |  |  |

### `rotation_override`

Cada vez que se surtió o asignó un lote fuera de la rotación (FIFO/FEFO). Es bitácora.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `order_line_id` | uuid | はい |  | → `order_line.id` |
| `task_id` | uuid | はい |  |  |
| `lot_id` | uuid | はい |  | → `lot.id` |
| `expected_lot_id` | uuid | はい |  | → `lot.id` |
| `strategy` | text | いいえ |  |  |
| `reason` | text | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `storage_group`

Grupos de almacenaje (por ejemplo inflamables o alimentos) para segregar inventario.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `category` | text | いいえ | `'other'::text` |  |
| `description` | text | はい |  |  |
| `preferred_zone_codes` | text[] | いいえ | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `storage_group_member`

Qué artículos, clases o familias pertenecen a cada grupo de almacenaje.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `group_id` | uuid | いいえ |  | → `storage_group.id` |
| `target_kind` | text | いいえ |  |  |
| `target_id` | uuid | いいえ |  |  |
| `mode` | text | いいえ | `'include'::text` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `storage_group_restriction`

Qué grupos acepta (lista blanca) o rechaza (lista negra) una zona o ubicación.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `target_kind` | text | いいえ |  |  |
| `target_id` | uuid | いいえ |  |  |
| `group_id` | uuid | いいえ |  | → `storage_group.id` |
| `mode` | text | いいえ |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `storage_group_rule`

Reglas entre dos grupos: no en la misma ubicación, pasillo o zona, o uno nunca encima del otro.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `group_a` | uuid | いいえ |  | → `storage_group.id` |
| `group_b` | uuid | いいえ |  | → `storage_group.id` |
| `separation` | text | いいえ |  |  |
| `warehouse_id` | uuid | はい |  | → `warehouse.id` |
| `zone_id` | uuid | はい |  | → `zone.id` |
| `note` | text | はい |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

## 独自ルール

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `description` | text | いいえ | `''::text` |  |
| `hook` | text | いいえ |  |  |
| `status` | text | いいえ | `'draft'::text` |  |
| `priority` | integer | いいえ | `100` |  |
| `on_error` | text | いいえ | `'ignore'::text` |  |
| `scope_kind` | text | いいえ | `'org'::text` |  |
| `scope_id` | uuid | はい |  |  |
| `scope_code` | text | はい |  |  |
| `definition` | jsonb | いいえ |  |  |
| `version` | integer | いいえ | `1` |  |
| `template` | text | はい |  |  |
| `activated_at` | timestamp with time zone | はい |  |  |
| `activated_by` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `custom_rule_event`

Bitácora de cada vez que una regla propia actuó (bloqueó, avisó, pidió aprobación...).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `rule_id` | uuid | はい |  | → `custom_rule.id` |
| `rule_code` | text | いいえ |  |  |
| `rule_version` | integer | いいえ |  |  |
| `hook` | text | いいえ |  |  |
| `outcome` | text | いいえ |  |  |
| `message` | text | はい |  |  |
| `command_name` | text | はい |  |  |
| `command_log_id` | uuid | はい |  |  |
| `detail` | jsonb | いいえ | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `custom_rule_version`

Versiones publicadas de cada regla propia; nunca se editan, se publica otra.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `rule_id` | uuid | いいえ |  | → `custom_rule.id` |
| `version` | integer | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `description` | text | いいえ | `''::text` |  |
| `priority` | integer | いいえ |  |  |
| `on_error` | text | いいえ |  |  |
| `scope_kind` | text | いいえ |  |  |
| `scope_id` | uuid | はい |  |  |
| `scope_code` | text | はい |  |  |
| `definition` | jsonb | いいえ |  |  |
| `note` | text | はい |  |  |
| `reverted_from` | integer | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

## 管理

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `entity` | text | いいえ |  |  |
| `code` | text | いいえ |  |  |
| `label` | text | いいえ |  |  |
| `data_type` | text | いいえ |  |  |
| `required` | boolean | いいえ | `false` |  |
| `options` | text[] | いいえ | `'{}'::text[]` |  |
| `min_value` | numeric | はい |  |  |
| `max_value` | numeric | はい |  |  |
| `max_length` | integer | はい |  |  |
| `help` | text | はい |  |  |
| `sort_order` | integer | いいえ | `0` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `custom_field_value`

Valores capturados de los campos personalizados.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `field_id` | uuid | いいえ |  | → `custom_field.id` |
| `entity` | text | いいえ |  |  |
| `entity_id` | uuid | いいえ |  |  |
| `owner_id` | uuid | はい |  | → `owner.id` |
| `value` | jsonb | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `item_warehouse`

Perfil del artículo en un almacén: nivel de ajuste artículo-almacén.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `item_id` | uuid | いいえ |  | → `item.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |

### `report_def`

Reportes guardados por la organización, sin SQL a mano.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `name` | text | いいえ |  |  |
| `description` | text | はい |  |  |
| `source` | text | いいえ |  |  |
| `definition` | jsonb | いいえ |  |  |
| `shared_roles` | text[] | いいえ | `'{}'::text[]` |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `view_pref`

Vistas personalizadas de las tablas de la app (columnas, filtros, orden) por usuario o por rol.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `view_key` | text | いいえ |  |  |
| `user_id` | uuid | はい |  | → `app_user.id` |
| `role_id` | uuid | はい |  | → `role.id` |
| `name` | text | いいえ |  |  |
| `is_default` | boolean | いいえ | `false` |  |
| `config` | jsonb | いいえ |  |  |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

## 外部機器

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `code` | text | いいえ |  |  |
| `name` | text | いいえ |  |  |
| `kind` | text | いいえ |  |  |
| `protocol` | text | いいえ |  |  |
| `config` | jsonb | いいえ | `'{}'::jsonb` |  |
| `token_hash` | text | いいえ |  |  |
| `prev_token_hash` | text | はい |  |  |
| `prev_token_valid_until` | timestamp with time zone | はい |  |  |
| `status` | text | いいえ | `'active'::text` |  |
| `assigned_user_id` | uuid | はい |  | → `app_user.id` |
| `station_location_id` | uuid | はい |  | → `location.id` |
| `gateway_id` | uuid | はい |  | → `device.id` |
| `archived_at` | timestamp with time zone | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

### `device_command`

Órdenes del WMS para un equipo (imprimir, desviar, prender luz...) y su confirmación.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ |  | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `device_id` | uuid | いいえ |  | → `device.id` |
| `type` | text | いいえ |  |  |
| `body` | jsonb | いいえ |  |  |
| `status` | text | いいえ | `'queued'::text` |  |
| `attempts` | integer | いいえ | `0` |  |
| `reference` | jsonb | いいえ | `'{}'::jsonb` |  |
| `command_log_id` | uuid | はい |  |  |
| `expires_at` | timestamp with time zone | いいえ |  |  |
| `sent_at` | timestamp with time zone | はい |  |  |
| `done_at` | timestamp with time zone | はい |  |  |
| `result_ok` | boolean | はい |  |  |
| `result_reason` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `device_exception`

Excepciones de equipos que una persona debe atender.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `device_id` | uuid | はい |  | → `device.id` |
| `kind` | text | いいえ |  |  |
| `message` | text | いいえ |  |  |
| `detail` | jsonb | いいえ | `'{}'::jsonb` |  |
| `status` | text | いいえ | `'open'::text` |  |
| `resolution` | text | はい |  |  |
| `resolved_at` | timestamp with time zone | はい |  |  |
| `resolved_by` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

### `device_input`

Lecturas de un equipo para la pistola de un usuario (escaneo, peso, RFID).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `user_id` | uuid | いいえ |  | → `app_user.id` |
| `device_id` | uuid | いいえ |  | → `device.id` |
| `kind` | text | いいえ |  |  |
| `data` | jsonb | いいえ |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `device_journal`

Bitácora de lo que entra y sale de cada equipo (eventos, órdenes, confirmaciones).

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | bigint | いいえ | `ID（自動）` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `device_id` | uuid | はい |  | → `device.id` |
| `direction` | text | いいえ |  |  |
| `kind` | text | いいえ |  |  |
| `message_id` | uuid | はい |  |  |
| `status` | text | いいえ |  |  |
| `detail` | jsonb | いいえ | `'{}'::jsonb` |  |
| `command_log_id` | uuid | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `device_presence`

Última señal de vida de cada equipo y su última lectura de peso.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `device_id` | uuid | いいえ |  | 主キー; → `device.id` |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `last_seen_at` | timestamp with time zone | いいえ | `now()` |  |
| `last_ip` | text | はい |  |  |
| `info` | jsonb | いいえ | `'{}'::jsonb` |  |
| `weight_grams` | numeric | はい |  |  |
| `weight_stable` | boolean | はい |  |  |
| `weight_at` | timestamp with time zone | はい |  |  |

## observabilidad

```mermaid
erDiagram
  error_group {
    uuid id PK
  }
```

### `error_group`

Errores agrupados por huella (mismo error en el mismo lugar): conteo, primera y última vez y códigos de rastreo de ejemplo. Lo leen la pantalla Errores y view.errors.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | はい |  | → `organization.id` |
| `fingerprint` | text | いいえ |  |  |
| `source` | text | いいえ |  |  |
| `level` | text | いいえ |  |  |
| `code` | text | いいえ |  |  |
| `where_at` | text | いいえ | `''::text` |  |
| `message` | text | いいえ |  |  |
| `stack` | text | はい |  |  |
| `count` | bigint | いいえ | `1` |  |
| `first_seen_at` | timestamp with time zone | いいえ | `now()` |  |
| `last_seen_at` | timestamp with time zone | いいえ | `now()` |  |
| `last_trace_id` | text | はい |  |  |
| `trace_ids` | text[] | いいえ | `'{}'::text[]` |  |
| `last_user_id` | uuid | はい |  |  |
| `release` | text | はい |  |  |
| `resolved_at` | timestamp with time zone | はい |  |  |
| `resolved_by` | uuid | はい |  |  |
| `resolve_note` | text | はい |  |  |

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `session_id` | uuid | いいえ |  |  |
| `parent_id` | uuid | はい |  |  |
| `actor_kind` | text | いいえ |  |  |
| `actor_id` | uuid | はい |  |  |
| `kind` | text | いいえ |  |  |
| `intent` | text | はい |  |  |
| `message` | text | はい |  |  |
| `tools` | jsonb | いいえ | `'[]'::jsonb` |  |
| `proposal` | jsonb | はい |  |  |
| `confirmation` | jsonb | はい |  |  |
| `result` | jsonb | はい |  |  |
| `status` | text | いいえ |  |  |
| `provider` | text | はい |  |  |
| `model` | text | はい |  |  |
| `sent_external` | boolean | いいえ | `false` |  |
| `trace_id` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |

### `ai_user_choice`

Proveedor y modelo de IA que eligió una persona, si su organización lo permite.

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `org_id` | uuid | いいえ |  | 主キー; → `organization.id` |
| `user_id` | uuid | いいえ |  | 主キー; → `app_user.id` |
| `provider` | text | はい |  |  |
| `model` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `row_version` | integer | いいえ | `1` |  |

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | はい |  | → `warehouse.id`; Vacío = toda la organización; lleno = solo ese almacén (manda sobre el de la organización). |
| `kind` | text | いいえ |  | flow, macro, command_text o process. |
| `key` | text | いいえ |  | Id del flujo, código de la macro, nombre del comando o id del proceso (recepcion, acomodo, conteo_ciclico, surtido_embarque, reabasto, devoluciones, traspasos, integraciones). |
| `version` | integer | いいえ |  |  |
| `status` | text | いいえ | `'draft'::text` |  |
| `definition` | jsonb | いいえ |  | Lo diseñado. No se cambia después de guardarse. |
| `problems` | jsonb | いいえ | `'[]'::jsonb` |  |
| `doc_md` | text | はい |  | Documentación generada al publicar (Markdown con diagrama Mermaid). |
| `note` | text | はい |  |  |
| `based_on` | integer | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `published_at` | timestamp with time zone | はい |  |  |
| `published_by` | uuid | はい |  |  |
| `retired_at` | timestamp with time zone | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |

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

| 列 | 種類 | NULL | デフォルト | 説明 |
|---|---|---|---|---|
| `id` | uuid | いいえ | `gen_random_uuid()` | 主キー |
| `org_id` | uuid | いいえ |  | → `organization.id` |
| `warehouse_id` | uuid | いいえ |  | → `warehouse.id` |
| `location_id` | uuid | いいえ |  | → `location.id` |
| `rule` | text | いいえ |  | Norma que se salta: heavy_height, heavy_level, load_height o safety_data_missing. |
| `item_id` | uuid | はい |  | → `item.id`; Vacío = cualquier artículo en esa ubicación. |
| `reason` | text | いいえ |  |  |
| `max_uses` | integer | いいえ | `1` |  |
| `used_count` | integer | いいえ | `0` | Veces que ya se usó (no pasa de max_uses). |
| `expires_at` | timestamp with time zone | いいえ |  |  |
| `revoked_at` | timestamp with time zone | はい |  |  |
| `revoked_by` | uuid | はい |  |  |
| `revoke_reason` | text | はい |  |  |
| `created_at` | timestamp with time zone | いいえ | `now()` |  |
| `created_by` | uuid | はい |  |  |
| `updated_at` | timestamp with time zone | いいえ | `now()` |  |
| `updated_by` | uuid | はい |  |  |
| `row_version` | integer | いいえ | `1` |  |
