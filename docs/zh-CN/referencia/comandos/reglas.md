# 存储规则

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/reglas.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：21 · 查询：10

## 命令

### `aisle.set`

创建或修改巷道：净宽、长度和通行的最大设备。宽度小于该设备的参考宽度时提醒。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |  |
| `widthM` | 数字 (> 0) | 否 |  |
| `lengthM` | 数字 (> 0) | 否 |  |
| `equipment` | 以下之一：`manual`, `pallet_jack`, `walkie_stacker`, `counterbalance`, `reach_truck`, `order_picker`, `vna_turret`, `other` | 否 | `"manual"` |
| `oneWay` | 是/否 | 否 | `false` |
| `note` | 文本 (最多 300 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/aisle.set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `allocation.force_lot`

给订单行分配一个不按轮换规则的批次（例如客户接受效期较短的批次，或要清出包装破损的批次）。需要原因和 pick.rotation_override 权限；记入日志。不会跳过冻结，也不会跳过最短剩余效期。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pick.rotation_override` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |
| `lineNo` | 整数 (> 0) | 是 |
| `lotCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `reason` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/allocation.force_lot
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lineNo": 1,
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 订单状态为 …。
- `not_found` (404): 找不到订单的第 … 行。
- `invalid` (422): 客户指定了批次 …：不能分配其他批次。
- `not_found` (404): 找不到该商品的批次 …。
- `conflict` (409): 批次 … 已冻结：不能分配。
- `invalid` (422): 批次 … 不满足 … 天的最短剩余效期：这一条不能跳过。
- `conflict` (409): 该行已有拣货任务：更换批次要在拣货时进行，扫描批次并填写非轮换原因。
- `conflict` (409): 批次 … 可用 …，而该行需要 …。

### `customer.rotation_set`

客户要求的周转规则和最短剩余效期：自己的策略（FIFO、FEFO、LIFO、FMFO、LOT）、最短剩余天数和最低剩余效期百分比（例如 75 = 产品到货时须剩 3/4 的效期）。留空 = 使用设置。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `order.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `customerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `allocationStrategy` | 以下之一：`FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` 或 空（null） | 否 |
| `minShelfLifeDays` | 整数 (≥ 0, ≤ 3650) 或 空（null） | 否 |
| `minShelfLifePct` | 数字 (≥ 0, ≤ 100) 或 空（null） | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/customer.rotation_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到客户 "…"。

### `item_family.archive`

归档一个品类。有启用的子品类或已分配的商品时不能归档：请先重新分配。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item_family.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `reason` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/item_family.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 品类“…”下面有 … 个启用的品类或子品类：请先归档或移走。
- `conflict` (409): 品类“…”有 … 个商品：归档前请把它们分配到其他品类。

### `item_family.create`

创建商品的部门、品类或子品类。品类挂在部门下，子品类挂在品类下。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item_family.create` | 否 | 否 | 是，第 16 步：商品品类 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `name` | 文本 (1 到 120 个字符) | 是 |
| `level` | 以下之一：`department`, `family`, `subfamily` | 是 |
| `parentCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `description` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/item_family.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "level": "department"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 需要所属的 …（parentCode）。
- `invalid` (422): “…”已归档。
- `invalid` (422): … 隶属于 …，而 "…" 是 …。
- `invalid` (422): 部门是最高层级：没有上级。
- `conflict` (409): 品类 "…" 已存在。

### `item_family.update`

更改品类的名称、描述或上级（上级必须是紧邻的上一级）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item_family.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `name` | 文本 (1 到 120 个字符) | 否 |
| `parentCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `description` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/item_family.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 品类“…”已归档。
- `invalid` (422): “…”已归档。

### `item.family_assign`

给一个或多个商品分配品类（部门、品类或子品类）。会继承其规则和分组。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item.family_assign` | 否 | 否 | 是，第 42 步：商品品类（分配） | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `familyCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `skus` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最少 1, 最多 5000) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/item.family_assign
Content-Type: application/json

{
  "input": {
    "familyCode": "CODIGO-1",
    "skus": [
      "texto"
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 品类“…”已归档。

### `location.merge_compartments`

撤销库位分隔：归档其隔间（必须为空）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `locationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `reason` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/location.merge_compartments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 没有分隔。
- `conflict` (409): 隔间 … 有库存：合并前请先移走。

### `location.subdivide`

把一个库位分成隔间（例如一边放干货、一边放湿货的层板，或有两个位置的地面货位）。每个隔间是一个子库位，有自己的尺寸和接受的分组。库位必须为空。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `compartments` | 对象数组 列表 (最少 2, 最多 20) | 是 |  |
| `compartments[].suffix` | 文本 (1 到 12 个字符, 模式 `^[A-Za-z0-9]+$`) | 是 |  |
| `compartments[].widthCm` | 数字 (> 0) | 否 |  |
| `compartments[].heightCm` | 数字 (> 0) | 否 |  |
| `compartments[].depthCm` | 数字 (> 0) | 否 |  |
| `compartments[].maxWeightKg` | 数字 (> 0) | 否 |  |
| `compartments[].maxUnits` | 数字 (> 0) | 否 |  |
| `compartments[].onlyGroups` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最多 20) | 否 | `[]` |
| `compartments[].denyGroups` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最多 20) | 否 | `[]` |

最小示例（仅必填字段）：

```http
POST /api/commands/location.subdivide
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "compartments": [
      {
        "suffix": "texto"
      }
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 已经是格口：不能再分隔。
- `conflict` (409): … 已经分隔过：重新分隔前请先合并其格口。
- `conflict` (409): … 有库存：分隔前请先移走（库存必须放在某个格口里）。
- `invalid` (422): 隔间后缀重复。
- `invalid` (422): 隔间宽度合计 … cm，而 … 宽 … cm。
- `conflict` (409): 库位 … 已存在。

### `rack.archive`

归档一个货架及其库位（必须为空）。例如拆除一个货位时。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.archive` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `aisleCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `reason` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/rack.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到货架 …-…。
- `conflict` (409): 货架在 … 有库存：归档前请清空。

### `rack.create`

登记一个货架（货位），含尺寸、层数和每层承重，并可选择生成其库位（巷道-货位-层-位置），自动计算尺寸、离地高度和最大重量。库位已存在时，将其关联到货架。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `location.generate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `aisleCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `rackType` | 以下之一：`selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`, `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block` | 否 | `"selective"` |
| `heightCm` | 数字 (> 0) | 是 |  |
| `widthCm` | 数字 (> 0) | 是 |  |
| `depthCm` | 数字 (> 0) | 是 |  |
| `levels` | 整数 (≥ 1, ≤ 30) | 是 |  |
| `positionsPerLevel` | 整数 (≥ 1, ≤ 50) | 否 | `1` |
| `levelLoadKg` | 数字 (> 0) | 否 |  |
| `bayLoadKg` | 数字 (> 0) | 否 |  |
| `levelLoadsKg` | 数字 (> 0) 列表 (最多 30) | 否 |  |
| `frameLoadKg` | 数字 (> 0) | 否 |  |
| `manufacturer` | 文本 (最多 120 个字符) | 否 |  |
| `plateReference` | 文本 (最多 120 个字符) | 否 |  |
| `levelHeightsCm` | 数字 (≥ 0) 列表 | 否 |  |
| `clearanceCm` | 数字 (≥ 0, ≤ 100) | 否 | `15` |
| `generateLocations` | 是/否 | 否 | `true` |
| `role` | 以下之一：`storage`, `pick` | 否 | `"storage"` |
| `kind` | 以下之一：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack` | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/rack.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "heightCm": 1,
    "widthCm": 1,
    "depthCm": 1,
    "levels": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 货架高 … cm，而库房净高是 … cm。
- `invalid` (422): 你给了 … 个高度，但有 … 层。
- `invalid` (422): 各层高度必须从下往上排列，不能重复。
- `invalid` (422): 最上层（… cm）达到或超过了立柱高度（… cm）。
- `invalid` (422): 你给了 … 层的承重，而货架有 … 层。
- `conflict` (409): 货架 …-… 已存在。
- `conflict` (409): 库位 … 已属于另一个货架。

### `storage_group.archive`

归档一个分组：不再在规则、限制和继承中生效（保留在历史中）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `reason` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `storage_group.assign`

给商品、类别或品类指定一个存储组（下级会继承），或者用 mode=exclude 在本会继承它的层级上去掉。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.assign` | 否 | 否 | 是，第 43 步：存储分组（分配） | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `groupCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `targetKind` | 以下之一：`item`, `item_class`, `item_family` | 是 |  |
| `targetCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |  |
| `mode` | 以下之一：`include`, `exclude` | 否 | `"include"` |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.assign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

### `storage_group.create`

创建存储分组（干货、湿货、过敏原、化学品……）及其优先上架库区。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.create` | 否 | 否 | 是，第 18 步：存储分组 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `name` | 文本 (1 到 120 个字符) | 是 |  |
| `category` | 以下之一：`temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | 否 | `"other"` |
| `description` | 文本 (最多 500 个字符) | 否 |  |
| `preferredZoneCodes` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最多 20) | 否 | `[]` |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 存储组 "…" 已存在。

### `storage_group.restrict`

按存储组限制库区或库位：only = 只接受这些组的商品（例如货架的干货一侧），deny = 不接受这个组的商品。适用于所有移动和建议上架。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.restrict` | 否 | 否 | 是，第 45 步：按库区或库位的存储组限制 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `locationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `groupCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `mode` | 以下之一：`only`, `deny` | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.restrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "mode": "only"
  }
}
```

### `storage_group.rule_clear`

取消某范围内两个存储组之间的兼容规则；如有更通用范围的规则，则恢复使用该规则。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.rule_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `groupA` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `groupB` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `reason` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.rule_clear
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 在该范围内找不到 … 与 … 之间的规则。
- `invalid` (422): 请指定库区或库位（只能一个）。

### `storage_group.rule_set`

设置两个分组之间的相容性：none（允许）、location（不在同一库位）、adjacent（也不能相邻）、aisle（不在同一巷道）、zone（不在同一库区）或 below（A 组始终在 B 组下方）。可以针对整个组织、某个仓库或某个库区；以最具体的为准。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.rule_set` | 否 | 否 | 是，第 44 步：存储组兼容矩阵 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `groupA` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `groupB` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `separation` | 以下之一：`none`, `location`, `adjacent`, `aisle`, `zone`, `below` | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `note` | 文本 (最多 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.rule_set
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "separation": "none"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 兼容规则必须在两个不同的存储组之间。

### `storage_group.unassign`

取消商品、类别或品类上某存储组的分配（或排除）；恢复继承上一层级。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.assign` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `groupCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `targetKind` | 以下之一：`item`, `item_class`, `item_family` | 是 |
| `targetCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.unassign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 在 … 找不到存储组 … 的分配。
- `invalid` (422): 库区规则还需指明仓库。

### `storage_group.unrestrict`

取消某库区或库位上某存储组的限制。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.restrict` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `locationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `groupCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `reason` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.unrestrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 那里找不到存储组 … 的限制。

### `storage_group.update`

更改分组的名称、类别、描述或优先库区。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `storage_group.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `name` | 文本 (1 到 120 个字符) | 否 |
| `category` | 以下之一：`temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | 否 |
| `description` | 文本 (最多 500 个字符) | 否 |
| `preferredZoneCodes` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) 列表 (最多 20) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/storage_group.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `warehouse.dimensions_set`

登记库房尺寸：长、宽、净高、可用面积和地面承重。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `warehouse.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `lengthM` | 数字 (> 0) | 否 |
| `widthM` | 数字 (> 0) | 否 |
| `clearHeightM` | 数字 (> 0) | 否 |
| `usableAreaM2` | 数字 (> 0) | 否 |
| `floorLoadKgM2` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/warehouse.dimensions_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 可用面积（… m²）不能大于长乘宽（… m²）。
- `conflict` (409): 货架 …-… 高 … cm，剩余净高将是 … cm。

## 查询（只读）

### `view.item_families`

部门、品类和子品类，含上级以及各有多少商品。

只读。权限：`view.item_families`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `includeArchived` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.item_families
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_storage_profile`

商品为什么存放在现在的位置：品类、类别、生效的存储组（及其继承来源）、上架偏好和周转规则。

只读。权限：`view.items`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.item_storage_profile
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rotation_overrides`

未按设定轮换规则拣货或分配的批次日志，含原因和批准人。

只读。权限：`view.rotation_overrides`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `limit` | 整数 (≥ 1, ≤ 500) | 否 | `100` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rotation_overrides
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_conflicts`

当前不符合分组限制或相容性矩阵的库存（例如修改规则之后）。

只读。权限：`view.storage_groups`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.storage_conflicts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_group_matrix`

存储组之间的兼容矩阵：某个仓库或库区中每对组的生效规则，以及它来自哪个范围。

只读。权限：`view.storage_groups`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `zoneCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.storage_group_matrix
Content-Type: application/json

{
  "input": {}
}
```

### `view.storage_group_members`

一个分组分配给（或排除了）哪些商品、类别和品类。

只读。权限：`view.storage_groups`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `groupCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.storage_group_members
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1"
  }
}
```

### `view.storage_group_restrictions`

仓库中每个库区、库位和格口只接受或拒绝哪些存储组。

只读。权限：`view.storage_groups`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.storage_group_restrictions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_groups`

存储分组，含类别、优先库区，以及分配给多少商品、类别和品类。

只读。权限：`view.storage_groups`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.storage_groups
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouse_layout`

仓库的库房、通道和货架尺寸，以及每个货架有多少库位。

只读。权限：`view.locations`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.warehouse_layout
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.warehouse_occupancy`

存储库位的占用情况，按位置（已占用 / 总数）和按体积（已用 m³ / 容量）统计，按库区、通道或货架分组。分隔库位按格口计算。

只读。权限：`view.locations`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `by` | 以下之一：`zone`, `aisle`, `rack` | 否 | `"zone"` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.warehouse_occupancy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
