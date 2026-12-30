# 基础配置：仓库、商品和设置

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/setup.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：19 · 查询：9

## 命令

### `item_class.create`

创建商品类别；可以挂在另一个类别下（层级）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item_class.create` | 否 | 否 | 是，第 17 步：商品类别 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `name` | 文本 (1 到 200 个字符) | 是 |
| `parentCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/item_class.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到类别 "…"。

### `item.archive`

归档没有库存的商品。一次归档很多需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item.archive` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `skus` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最少 1, 最多 20000) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/item.archive
Content-Type: application/json

{
  "input": {
    "skus": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 有商品还有库存：…。
- `invalid` (422): 请指定层级的编码。
- `invalid` (422): 商品-仓库级别还需指明仓库。
- `not_found` (404): 找不到类别 "…"。
- `not_found` (404): 找不到品类 "…"。
- `not_found` (404): 找不到库位类型 "…"。
- `invalid` (422): 库区或库位还需指明仓库。

### `item.create`

创建商品，含其管控方式（批次、序列号、效期）、单位和条码。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item.create` | 否 | 否 | 是，第 40 步：商品 | core |

| 字段 | 类型 | 必填 | 默认 | 描述 |
|---|---|---|---|---|
| `sku` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |  |
| `description` | 文本 (1 到 200 个字符) | 是 |  |  |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |  |  |
| `itemClassCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |  |  |
| `baseUom` | 文本 (1 到 10 个字符) | 否 | `"PZA"` |  |
| `lotControlled` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `serialControlled` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `expiryControlled` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `weightKg` | 数字 (> 0) | 否 |  |  |
| `lengthCm` | 数字 (> 0) | 否 |  |  |
| `widthCm` | 数字 (> 0) | 否 |  |  |
| `heightCm` | 数字 (> 0) | 否 |  |  |
| `temperatureClass` | 以下之一：`ambient`, `refrigerated`, `frozen` | 否 | `"ambient"` |  |
| `hazardClass` | 文本 (模式 `^[0-9A-Za-z.]{1,10}$`) | 否 |  |  |
| `controlled` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `catchWeight` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `barcodes` | 文本 列表 或 文本 | 否 |  |  |
| `uoms` | 对象数组 列表 | 否 | `[]` |  |
| `uoms[].uom` | 文本 (至少 1 个字符) | 是 |  |  |
| `uoms[].factor` | 数字 (> 0) | 是 |  |  |
| `uoms[].barcode` | 文本 | 否 |  |  |
| `uoms[].level` | 以下之一：`piece`, `inner`, `case`, `pallet`, `other` | 否 |  |  |
| `uoms[].lengthCm` | 数字 (> 0) | 否 |  |  |
| `uoms[].widthCm` | 数字 (> 0) | 否 |  |  |
| `uoms[].heightCm` | 数字 (> 0) | 否 |  |  |
| `uoms[].weightKg` | 数字 (> 0) | 否 |  |  |
| `attributes` | 对象 | 否 | `{}` |  |
| `customFields` | 对象 | 否 |  | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/item.create
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "description": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 要管控效期，商品也必须按批次管理。
- `invalid` (422): 称重商品需要填写单位标称重量（weightKg）。
- `not_found` (404): 找不到类别 "…"。

### `item.update`

更改商品的描述、类别、重量、尺寸、温度、危险类别、管控、称重或属性。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 描述 |
|---|---|---|---|
| `sku` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |  |
| `description` | 文本 (1 到 200 个字符) | 否 |  |
| `itemClassCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 或 空（null） | 否 |  |
| `weightKg` | 数字 (> 0) 或 空（null） | 否 |  |
| `lengthCm` | 数字 (> 0) 或 空（null） | 否 |  |
| `widthCm` | 数字 (> 0) 或 空（null） | 否 |  |
| `heightCm` | 数字 (> 0) 或 空（null） | 否 |  |
| `temperatureClass` | 以下之一：`ambient`, `refrigerated`, `frozen` | 否 |  |
| `hazardClass` | 文本 (模式 `^[0-9A-Za-z.]{1,10}$`) 或 空（null） | 否 |  |
| `controlled` | 是/否 | 否 |  |
| `catchWeight` | 是/否 | 否 |  |
| `attributes` | 对象 | 否 |  |
| `customFields` | 对象 | 否 | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/item.update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 称重商品需要填写单位标称重量（weightKg）。
- `not_found` (404): 找不到类别 "…"。

### `location_type.create`

创建库位类型（例如选取式货架、地面、冷藏）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location_type.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `name` | 文本 (1 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/location_type.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `location.archive`

归档空库位。一次归档很多需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.archive` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `codes` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最少 1, 最多 20000) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/location.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 有库位还有库存：…。

### `location.create`

创建库位，含层级（巷道、货架、层、位置）、物理类型、尺寸、容量和限制。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.create` | 否 | 否 | 是，第 30 步：库位 | core |

| 字段 | 类型 | 必填 | 默认 | 描述 |
|---|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |  |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |  |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |  |
| `role` | 以下之一：`storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | 否 | `"storage"` |  |
| `locationTypeCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |  |  |
| `pickSequence` | 整数 | 否 | `0` |  |
| `maxUnits` | 数字 (> 0) | 否 |  |  |
| `allowMixedItems` | 是/否 | 否 | `true` |  |
| `allowMixedLots` | 是/否 | 否 | `true` |  |
| `aisle` | 文本 (1 到 20 个字符) | 否 |  |  |
| `bay` | 文本 (1 到 20 个字符) | 否 |  |  |
| `level` | 文本 (1 到 20 个字符) | 否 |  |  |
| `position` | 文本 (1 到 20 个字符) | 否 |  |  |
| `kind` | 以下之一：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | 否 |  |  |
| `putawaySequence` | 整数 | 否 |  |  |
| `heightCm` | 数字 (> 0) | 否 |  |  |
| `widthCm` | 数字 (> 0) | 否 |  |  |
| `depthCm` | 数字 (> 0) | 否 |  |  |
| `maxVolumeM3` | 数字 (> 0) | 否 |  |  |
| `maxWeightKg` | 数字 (> 0) | 否 |  |  |
| `capacityUom` | 文本 (1 到 10 个字符) | 否 |  |  |
| `capacityUomQty` | 数字 (> 0) | 否 |  |  |
| `temperatureClass` | 以下之一：`ambient`, `refrigerated`, `frozen` | 否 |  |  |
| `controlled` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `hazmatApproved` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `allowMixedOwners` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `allowMixedExpiry` | 是/否 或 以下之一：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | 否 |  |  |
| `floorHeightCm` | 数字 (≥ 0, ≤ 5000) | 否 |  |  |
| `attributes` | 对象 | 否 | `{}` |  |
| `customFields` | 对象 | 否 |  | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/location.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到库位类型 "…"。

### `location.generate`

按范围（巷道 × 货架 × 层 × 位置）批量生成库位，名称掩码可配置，可选蛇形行走顺序，所有库位属性相同。已存在的跳过。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.generate` | 否 | 否 | 否 | core |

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
POST /api/commands/location.generate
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

### `location.update`

更改库位属性：用途、顺序、层级、物理类型、尺寸、容量、温度和混放。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 描述 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `role` | 以下之一：`storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | 否 |  |
| `pickSequence` | 整数 | 否 |  |
| `aisle` | 文本 (1 到 20 个字符) 或 空（null） | 否 |  |
| `bay` | 文本 (1 到 20 个字符) 或 空（null） | 否 |  |
| `level` | 文本 (1 到 20 个字符) 或 空（null） | 否 |  |
| `position` | 文本 (1 到 20 个字符) 或 空（null） | 否 |  |
| `kind` | 以下之一：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | 否 |  |
| `putawaySequence` | 整数 | 否 |  |
| `maxUnits` | 数字 (> 0) 或 空（null） | 否 |  |
| `heightCm` | 数字 (> 0) 或 空（null） | 否 |  |
| `widthCm` | 数字 (> 0) 或 空（null） | 否 |  |
| `depthCm` | 数字 (> 0) 或 空（null） | 否 |  |
| `maxVolumeM3` | 数字 (> 0) 或 空（null） | 否 |  |
| `maxWeightKg` | 数字 (> 0) 或 空（null） | 否 |  |
| `capacityUom` | 文本 (1 到 10 个字符) 或 空（null） | 否 |  |
| `capacityUomQty` | 数字 (> 0) 或 空（null） | 否 |  |
| `temperatureClass` | 以下之一：`ambient`, `refrigerated`, `frozen` | 否 |  |
| `controlled` | 是/否 | 否 |  |
| `hazmatApproved` | 是/否 | 否 |  |
| `allowMixedItems` | 是/否 | 否 |  |
| `allowMixedLots` | 是/否 | 否 |  |
| `allowMixedOwners` | 是/否 | 否 |  |
| `allowMixedExpiry` | 是/否 | 否 |  |
| `floorHeightCm` | 数字 (≥ 0, ≤ 5000) 或 空（null） | 否 |  |
| `customFields` | 对象 | 否 | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/location.update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `owner.archive`

归档一个没有库存的货主。始终需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `owner.archive` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/owner.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该货主仍有 … 个单位的库存。

### `owner.create`

创建库存货主（3PL 的客户或公司自己）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `owner.create` | 否 | 否 | 是，第 15 步：库存货主 | core |

| 字段 | 类型 | 必填 | 描述 |
|---|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `name` | 文本 (1 到 200 个字符) | 是 |  |
| `customFields` | 对象 | 否 | Campos personalizados de dueño de inventario: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/owner.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `partner.create`

创建供应商、客户或承运商。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `partner.create` | 否 | 否 | 是，第 16 步：供应商、客户和承运商 | core |

| 字段 | 类型 | 必填 | 默认 | 描述 |
|---|---|---|---|---|
| `kind` | 以下之一：`supplier`, `customer`, `carrier` | 是 |  |  |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |  |
| `name` | 文本 (1 到 200 个字符) | 是 |  |  |
| `contact` | 对象 | 否 | `{}` |  |
| `customFields` | 对象 | 否 |  | Campos personalizados de proveedor, cliente o transportista: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/partner.create
Content-Type: application/json

{
  "input": {
    "kind": "supplier",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `setting.clear`

取消某层级上的一项设置，让它恢复继承上一层级。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `setting.clear` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `key` | 文本 | 是 |
| `scopeKind` | 以下之一：`org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | 是 |
| `scopeCode` | 文本 | 否 |
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/setting.clear
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `setting.revert`

把某项设置恢复到历史中某次修改之前的值。恢复操作也会记入审计。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `setting.set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `key` | 文本 | 是 |
| `scopeKind` | 以下之一：`org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | 是 |
| `scopeCode` | 文本 | 否 |
| `warehouseCode` | 文本 | 否 |
| `auditId` | 整数 (> 0) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/setting.revert
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "auditId": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 在这个设置的历史中找不到这次修改。

### `setting.set`

在某个层级（组织、仓库、库区、库位、类别、商品或货主）设置一项设置。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `setting.set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `key` | 文本 | 是 |
| `scopeKind` | 以下之一：`org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | 是 |
| `scopeCode` | 文本 | 否 |
| `warehouseCode` | 文本 | 否 |
| `value` | 任意 | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/setting.set
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "value": null
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): “…”不能在 … 层级设置。
- `invalid` (422): "…" 的值无效：…

### `warehouse.archive`

归档一个空仓库。始终需要另一个人批准。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `warehouse.archive` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/warehouse.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该仓库还有 … 个单位。归档前请清空。
- `conflict` (409): 该仓库有 … 个未完成任务。

### `warehouse.create`

创建仓库。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `warehouse.create` | 否 | 否 | 是，第 10 步：仓库 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `name` | 文本 (1 到 200 个字符) | 是 |  |
| `timezone` | 文本 | 否 | `"America/Mexico_City"` |
| `address` | 对象 | 否 | `{}` |

最小示例（仅必填字段）：

```http
POST /api/commands/warehouse.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 未知时区：…

### `warehouse.update`

更改仓库的名称、时区或地址。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `warehouse.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `name` | 文本 (1 到 200 个字符) | 否 |
| `timezone` | 文本 | 否 |
| `address` | 对象 | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/warehouse.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `zone.create`

在仓库中创建库区。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `zone.create` | 否 | 否 | 是，第 20 步：库区 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `name` | 文本 (1 到 200 个字符) | 是 |  |
| `kind` | 以下之一：`storage`, `pick`, `bulk`, `dock`, `staging`, `returns`, `quarantine`, `cold`, `controlled` | 否 | `"storage"` |

最小示例（仅必填字段）：

```http
POST /api/commands/zone.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

## 查询（只读）

### `view.item_classes`

商品类别及其上级类别。

只读。权限：`view.item_classes`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.item_classes
Content-Type: application/json

{
  "input": {}
}
```

### `view.items`

商品目录。

只读。权限：`view.items`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `search` | 文本 | 否 |  |
| `ownerCode` | 文本 | 否 |  |
| `limit` | 整数 (≤ 1000) | 否 | `200` |
| `offset` | 整数 | 否 | `0` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.items
Content-Type: application/json

{
  "input": {}
}
```

### `view.locations`

某仓库的库位及其占用、属性和锁定。

只读。权限：`view.locations`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `zoneCode` | 文本 | 否 |  |
| `aisle` | 文本 | 否 |  |
| `search` | 文本 | 否 |  |
| `limit` | 整数 (≤ 1000) | 否 | `200` |
| `offset` | 整数 | 否 | `0` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.locations
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.owners`

库存货主。

只读。权限：`view.owners`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.owners
Content-Type: application/json

{
  "input": {}
}
```

### `view.partners`

供应商、客户和承运商。

只读。权限：`view.partners`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `kind` | 以下之一：`supplier`, `customer`, `carrier` | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.partners
Content-Type: application/json

{
  "input": {}
}
```

### `view.setting_history`

某项设置在某个层级的修改历史：谁、何时、旧值和新值。

只读。权限：`view.settings`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `key` | 文本 | 是 |
| `scopeKind` | 以下之一：`org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | 是 |
| `scopeCode` | 文本 | 否 |
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.setting_history
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `view.settings`

列出可用的设置、在某个上下文中的最终取值以及来自哪个层级。

只读。权限：`view.settings`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 否 |
| `sku` | 文本 | 否 |
| `locationCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.settings
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouses`

你可访问的仓库。

只读。权限：`view.warehouses`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `includeArchived` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.warehouses
Content-Type: application/json

{
  "input": {}
}
```

### `view.zones`

某仓库的库区。

只读。权限：`view.zones`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.zones
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
