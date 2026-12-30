# 库位

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/locations.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：9 · 查询：6

## 命令

### `hazard.incompatibility_clear`

取消两个风险类别之间的不兼容规则。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `hazard.incompatibility_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `classA` | 文本 (模式 `^[0-9A-Za-z.]{1,10}$`) | 是 |
| `classB` | 文本 (模式 `^[0-9A-Za-z.]{1,10}$`) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/hazard.incompatibility_clear
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到 … 和 … 之间的不兼容规则。

### `hazard.incompatibility_set`

声明两个互不相容的危险类别：不能放在同一库位（或同一库区）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `hazard.incompatibility_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `classA` | 文本 (模式 `^[0-9A-Za-z.]{1,10}$`) | 是 |  |
| `classB` | 文本 (模式 `^[0-9A-Za-z.]{1,10}$`) | 是 |  |
| `separation` | 以下之一：`location`, `zone` | 否 | `"location"` |
| `note` | 文本 (最多 300 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/hazard.incompatibility_set
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto"
  }
}
```

### `item.barcode_add`

给商品添加一个条码，并关联到一个单位（件、箱、托盘）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item.barcode_add` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `barcode` | 文本 (1 到 64 个字符) | 是 |
| `uom` | 文本 (1 到 10 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/item.barcode_add
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "barcode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 没有单位 …；请先用 item.uom_set 创建。

### `item.uom_set`

创建或修改商品的包装单位（内包装、箱、托盘），含换算系数、尺寸、重量和条码。箱：上面能压几箱（0 = 不可堆码）以及“此面朝上”。托盘：每层箱数（TI）和层数（HI）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item.uom_set` | 否 | 否 | 是，第 41 步：商品包装单位 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `uom` | 文本 (1 到 10 个字符) | 是 |
| `factor` | 数字 (> 0) | 是 |
| `level` | 以下之一：`piece`, `inner`, `case`, `pallet`, `other` | 否 |
| `lengthCm` | 数字 (> 0) | 否 |
| `widthCm` | 数字 (> 0) | 否 |
| `heightCm` | 数字 (> 0) | 否 |
| `weightKg` | 数字 (> 0) | 否 |
| `barcode` | 文本 (1 到 64 个字符) | 否 |
| `ti` | 整数 (> 0) | 否 |
| `hi` | 整数 (> 0) | 否 |
| `stackLimit` | 整数 (≥ 0) | 否 |
| `thisSideUp` | 是/否 | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/item.uom_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "uom": "texto",
    "factor": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 是 … 的基本单位：其换算系数为 1。
- `invalid` (422): 托盘方案要两项都有：每层箱数（TI）和层数（HI）。
- `invalid` (422): TI 和 HI 在托盘级单位中填写。
- `invalid` (422): … 没有箱级单位：请在设置码盘方案前录入。
- `invalid` (422): 托盘单位 … 与 TI×HI 不符：每层 … 箱 × … 层 × … 件 = …，而不是 …。

### `location.lock`

封锁库位的入库、出库或两者，或将其冻结，并注明原因（损坏、盘点、维护……）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.location_lock` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `codes` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最少 1, 最多 5000) | 是 |
| `direction` | 以下之一：`inbound`, `outbound`, `both`, `frozen` | 是 |
| `reason` | 以下之一：`damaged`, `count`, `maintenance`, `quality`, `security`, `other` | 是 |
| `note` | 文本 (最多 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/location.lock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "direction": "inbound",
    "reason": "damaged"
  }
}
```

### `location.slot_clear`

取消某商品在某库位的固定库位（如有补货规则，一并取消）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.slot_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `sku` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |  |
| `keepReplenishRule` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/location.slot_clear
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 在 … 找不到 … 的固定库位。

### `location.slot_set`

把一个库位专用于某个商品（固定货位），设最低和最高量；两者都给时，还会创建补货规则。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.slot_set` | 否 | 否 | 是，第 46 步：固定库位 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `locationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `sku` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `minQty` | 数字 (≥ 0) | 否 |
| `maxQty` | 数字 (> 0) | 否 |
| `exclusive` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/location.slot_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 最高量必须大于最低量。
- `conflict` (409): 库位 … 有其他商品（…）。专用之前请先移走。
- `conflict` (409): 库位 … 已是 … 的固定货位。请先删除该货位。

### `location.unlock`

解除库位封锁并注明原因。如果指定了原因，只解除该原因的封锁。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.location_unlock` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `codes` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最少 1, 最多 5000) | 是 |
| `reason` | 以下之一：`damaged`, `count`, `maintenance`, `quality`, `security`, `other` | 否 |
| `note` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/location.unlock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "note": "Nota de ejemplo"
  }
}
```

### `location.update_many`

给多个库位修改相同的属性：按编码列表、库区或巷道。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.update_many` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `codes` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最多 20000) | 否 |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `aisle` | 文本 (1 到 20 个字符) | 否 |
| `patch` | 对象 | 是 |
| `patch.role` | 以下之一：`storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | 否 |
| `patch.pickSequence` | 整数 | 否 |
| `patch.aisle` | 文本 (1 到 20 个字符) 或 空（null） | 否 |
| `patch.bay` | 文本 (1 到 20 个字符) 或 空（null） | 否 |
| `patch.level` | 文本 (1 到 20 个字符) 或 空（null） | 否 |
| `patch.position` | 文本 (1 到 20 个字符) 或 空（null） | 否 |
| `patch.kind` | 以下之一：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | 否 |
| `patch.putawaySequence` | 整数 | 否 |
| `patch.maxUnits` | 数字 (> 0) 或 空（null） | 否 |
| `patch.heightCm` | 数字 (> 0) 或 空（null） | 否 |
| `patch.widthCm` | 数字 (> 0) 或 空（null） | 否 |
| `patch.depthCm` | 数字 (> 0) 或 空（null） | 否 |
| `patch.maxVolumeM3` | 数字 (> 0) 或 空（null） | 否 |
| `patch.maxWeightKg` | 数字 (> 0) 或 空（null） | 否 |
| `patch.capacityUom` | 文本 (1 到 10 个字符) 或 空（null） | 否 |
| `patch.capacityUomQty` | 数字 (> 0) 或 空（null） | 否 |
| `patch.temperatureClass` | 以下之一：`ambient`, `refrigerated`, `frozen` | 否 |
| `patch.controlled` | 是/否 | 否 |
| `patch.hazmatApproved` | 是/否 | 否 |
| `patch.allowMixedItems` | 是/否 | 否 |
| `patch.allowMixedLots` | 是/否 | 否 |
| `patch.allowMixedOwners` | 是/否 | 否 |
| `patch.allowMixedExpiry` | 是/否 | 否 |
| `patch.floorHeightCm` | 数字 (≥ 0, ≤ 5000) 或 空（null） | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/location.update_many
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "patch": {}
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 请指定库位：编码列表、库区或巷道。
- `invalid` (422): 你没有指定要修改的属性。
- `not_found` (404): 没有符合该筛选条件的库位。

## 查询（只读）

### `view.hazard_incompatibilities`

危险品隔离表。

只读。权限：`view.items`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.hazard_incompatibilities
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_packaging`

商品的包装层级：每一级的单位、换算系数、尺寸、重量和条码。

只读。权限：`view.items`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.item_packaging
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 条码 … 已分配给 …。
- `conflict` (409): 条码 … 已分配给 … 的单位 …。

### `view.location_detail`

某库位的全部信息：属性、按数量的占用、重量、体积和托盘、内容、锁定和固定库位。

只读。权限：`view.locations`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.location_detail
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到库位 "…"。

### `view.location_generate_preview`

按范围批量生成库位的预览：多少个库位、编码示例以及哪些已存在。

只读。权限：`location.generate`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `role` | 以下之一：`storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | 否 | `"storage"` |
| `aisles` | 文本 (模式 `^[A-Za-z0-9]+$`) 列表 (最少 1, 最多 100) | 是 |  |
| `racks` | 整数 (≥ 1, ≤ 200) | 是 |  |
| `levels` | 整数 (≥ 1, ≤ 20) | 是 |  |
| `positions` | 整数 (≥ 1, ≤ 50) | 是 |  |
| `rackStart` | 整数 (≥ 0, ≤ 9999) | 否 | `1` |
| `positionStart` | 整数 (≥ 0, ≤ 999) | 否 | `1` |
| `separator` | 文本 (最多 1 个字符) | 否 | `"-"` |
| `mask` | 文本 (最多 80 个字符) | 否 |  |
| `pickPath` | 以下之一：`same_direction`, `serpentine` | 否 | `"same_direction"` |
| `sequenceStart` | 整数 (≥ 0) | 否 | `1` |
| `maxUnits` | 数字 (> 0) | 否 |  |
| `allowMixedItems` | 是/否 | 否 |  |
| `allowMixedLots` | 是/否 | 否 |  |
| `kind` | 以下之一：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | 否 |  |
| `putawaySequence` | 整数 | 否 |  |
| `heightCm` | 数字 (> 0) | 否 |  |
| `widthCm` | 数字 (> 0) | 否 |  |
| `depthCm` | 数字 (> 0) | 否 |  |
| `maxVolumeM3` | 数字 (> 0) | 否 |  |
| `maxWeightKg` | 数字 (> 0) | 否 |  |
| `capacityUom` | 文本 (1 到 10 个字符) | 否 |  |
| `capacityUomQty` | 数字 (> 0) | 否 |  |
| `temperatureClass` | 以下之一：`ambient`, `refrigerated`, `frozen` | 否 |  |
| `controlled` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |
| `hazmatApproved` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |
| `allowMixedOwners` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |
| `allowMixedExpiry` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |
| `floorHeightCm` | 数字 (≥ 0, ≤ 5000) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/queries/view.location_generate_preview
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisles": [
      "texto"
    ],
    "racks": 1,
    "levels": 1,
    "positions": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 将涉及 … 个库位；每次操作最多 20,000 个。

### `view.location_locks`

某个仓库当前的封锁，含原因、操作人和时间。

只读。权限：`view.locations`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.location_locks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.location_tree`

仓库层级：库区和巷道，以及各有多少库位、占用多少、封锁多少。

只读。权限：`view.locations`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.location_tree
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
