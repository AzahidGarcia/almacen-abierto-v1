# 库存管控：冻结、调整和调拨

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/inventory-control.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：9 · 查询：4

## 命令

### `inventory.consolidation_task`

创建用于合并的移库任务（在 RF 上像补货/移库一样扫描目的地确认）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.consolidation_task` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `fromLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `qty` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.consolidation_task
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 来源和目的地是同一个库位。
- `conflict` (409): … 没有未占用的 …。

### `inventory.hold_place`

按批次、商品、货主或库位冻结库存（质量问题、卫生召回、与客户有争议）。被冻结的库存不分配给订单，也不用于补货，包括之后到货的。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.hold_place` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `kind` | 以下之一：`lot`, `item`, `owner`, `location` | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `sku` | 文本 (1 到 64 个字符) | 否 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `locationCode` | 文本 (1 到 64 个字符) | 否 |
| `reasonCode` | 文本 (2 到 40 个字符) | 是 |
| `reason` | 文本 (5 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.hold_place
Content-Type: application/json

{
  "input": {
    "kind": "lot",
    "reasonCode": "Nota de ejemplo",
    "reason": "Nota de ejemplo"
  }
}
```

### `inventory.hold_release`

解除一个冻结。须由设置冻结者以外的人解除；审计中记录谁和为什么。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.hold_release` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `holdId` | 文本 (格式 uuid) | 是 |
| `note` | 文本 (5 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.hold_release
Content-Type: application/json

{
  "input": {
    "holdId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

### `inventory.lot_update`

更正批次属性（录错的效期或生产日期）。审计中保留前后值。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.lot_update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) 或 空（null） | 否 |
| `manufacturedOn` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) 或 空（null） | 否 |
| `reason` | 文本 (5 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.lot_update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 请指定要修改的属性。
- `not_found` (404): 找不到批次 "…"。
- `invalid` (422): … 管控效期：批次不能没有日期。
- `invalid` (422): 生产日期不能晚于效期。

### `inventory.lpn_merge`

合并两个 LPN 或托盘：第一个的全部内容转到第二个（在第二个所在库位），第一个的标签作废。如果第一个里面有箱子（子 LPN），也一并转过去；为此两者必须在同一库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.lpn_merge` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `fromLpnCode` | 文本 (1 到 64 个字符) | 是 |
| `toLpnCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.lpn_merge
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLpnCode": "LPN000001",
    "toLpnCode": "LPN000001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 是同一个 LPN。
- `invalid` (422): … 在 … 里：合并前请先取出。
- `conflict` (409): LPN … 是空的。
- `conflict` (409): LPN … 是空的且没有库位：不知道它在哪。请用拆分把货转到一个新 LPN。
- `conflict` (409): … 里面装有箱子且在另一个库位：请先把 … 放到 … 旁边。
- `invalid` (422): LPN … 放不进 …（… 放在 … 里）。
- `conflict` (409): LPN … 有 … 个单位已分配给订单：请先拣货或释放。

### `inventory.lpn_relabel`

更改 LPN 或托盘的标签（编码），例如标签损坏时。内容不移动。如果仓库使用 SSCC，新标签必须是有效的 SSCC；用过的标签不能再用。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.lpn_relabel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `newLpnCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.lpn_relabel
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "newLpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): LPN … 状态为 …：不能重新贴标。

### `inventory.lpn_split`

拆分 LPN：把某商品的一部分数量转到另一个 LPN（新的或已有的）。不指定来源 LPN 时，用某库位的散货组成一个 LPN（码盘）。已关闭的 LPN 不能拆分：先重新打开。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.lpn_split` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `fromLpnCode` | 文本 (1 到 64 个字符) | 否 |  |
| `fromLocationCode` | 文本 (1 到 64 个字符) | 否 |  |
| `toLpnCode` | 文本 (1 到 64 个字符) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `toLocationCode` | 文本 (1 到 64 个字符) | 否 |  |
| `kind` | 以下之一：`pallet`, `box`, `tote`, `cage`, `container` | 否 | `"pallet"` |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.lpn_split
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "toLpnCode": "LPN000001",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 是同一个 LPN。
- `invalid` (422): 请指定来源 LPN 或散货所在的库位。
- `conflict` (409): … 没有 …。

### `inventory.owner_change`

把库存从一个客户转给另一个客户（例如 3PL 客户之间的买卖），不做实物移动。始终需要他人审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.owner_change` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core → plugin |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `fromOwnerCode` | 文本 (1 到 64 个字符) | 是 |  |
| `toOwnerCode` | 文本 (1 到 64 个字符) | 是 |  |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `status` | 以下之一：`available`, `quarantine`, `damaged`, `hold`, `inspection` | 否 | `"available"` |
| `reason` | 文本 (5 到 500 个字符) | 是 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.owner_change
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "fromOwnerCode": "PROPIO",
    "toOwnerCode": "PROPIO",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 更换货主需要审批。
- `invalid` (422): 来源货主和目标货主是同一个。
- `invalid` (422): 货主 … 的目录里没有商品 …：请先建档。
- `not_found` (404): 找不到批次 "…"。

### `inventory.reason_set`

新增或修改调整原因：其类别（损耗、破损、盘盈、人为错误）、方向以及是否需要审批。不指定仓库时适用于整个组织；指定仓库时只在该仓库替代。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.reason_set` | 否 | 否 | 是，第 15 步：调整原因 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (模式 `^[A-Z0-9_-]{2,40}$`) | 是 |  |
| `name` | 文本 (3 到 120 个字符) | 是 |  |
| `category` | 以下之一：`shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `operational` | 是 |  |
| `direction` | 以下之一：`in`, `out`, `both` | 否 | `"both"` |
| `requiresApproval` | 是/否 | 否 | `false` |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `archived` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.reason_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "category": "shrinkage"
  }
}
```

## 查询（只读）

### `view.adjust_reasons`

调整原因目录（仓库的原因会替代组织的原因）。

只读。权限：`view.adjust_reasons`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `includeArchived` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.adjust_reasons
Content-Type: application/json

{
  "input": {}
}
```

### `view.adjustments`

带原因、类别和金额的调整与盘点差异。因错误而冲回的调整会被标记，不计入净额。

只读。权限：`view.adjustments`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `days` | 整数 (≥ 1, ≤ 366) | 否 | `30` |
| `category` | 文本 | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/queries/view.adjustments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.consolidation`

建议合并：同一商品、批次和货主分散在多个库存很少的存储库位。建议把少的并到多的，前提是放得下。

只读。权限：`view.consolidation`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `zoneCode` | 文本 (1 到 64 个字符) | 否 |  |
| `maxFillPct` | 数字 (≥ 1, ≤ 100) | 否 | `50` |
| `limit` | 整数 (≤ 500) | 否 | `100` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.consolidation
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.holds`

生效中的（或全部）冻结记录，包括冻结了什么、由谁设置或解除。

只读。权限：`view.holds`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `includeReleased` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.holds
Content-Type: application/json

{
  "input": {}
}
```
