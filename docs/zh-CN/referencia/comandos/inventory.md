# 库存

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/inventory.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：6 · 查询：3

## 命令

### `inventory.adjust`

因真实的实物差异调整库存（损耗、破损、发现多出）。原因可以从目录中选（目录会说明其类别以及是否需要审批）。录入错误请用 movement.correct。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.adjust` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core → plugin |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `delta` | 数字 | 是 |  |
| `category` | 以下之一：`shrinkage`, `damage`, `found`, `human_error` | 否 |  |
| `reasonCode` | 文本 (2 到 40 个字符) | 是 |  |
| `note` | 文本 (最多 500 个字符) | 否 |  |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |  |
| `serial` | 文本 (1 到 64 个字符) | 否 |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `status` | 以下之一：`available`, `quarantine`, `damaged`, `hold`, `inspection` | 否 | `"available"` |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.adjust
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "delta": 1,
    "reasonCode": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 损耗会减少库存：请用负数。
- `invalid` (422): 盘盈会增加库存：请用正数。

### `inventory.change_status`

原地更改库存状态（可用、隔离、破损、冻结、检验中）并注明原因。改回可用须由封锁者以外的人操作。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.change_status` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `from` | 以下之一：`available`, `quarantine`, `damaged`, `hold`, `inspection` | 是 |
| `to` | 以下之一：`available`, `quarantine`, `damaged`, `hold`, `inspection` | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (至少 3 个字符) | 是 |
| `reasonCode` | 文本 (2 到 40 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.change_status
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "from": "available",
    "to": "available",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 来源状态和目标状态相同。
- `forbidden` (403): 是你把这批库存放到 … 的：必须由其他人解除。

### `inventory.move`

在同一仓库内把库存从一个库位移到另一个库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.move` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `fromLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `serial` | 文本 (1 到 64 个字符) | 否 |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `status` | 以下之一：`available`, `quarantine`, `damaged`, `hold`, `inspection` | 否 | `"available"` |
| `note` | 文本 (最多 500 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 来源和目的地是同一个库位。

### `lot.hold`

冻结一个批次（例如卫生召回）：不再分配给订单。这是批次类型的冻结。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lot.hold` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `lotCode` | 文本 (1 到 64 个字符) | 是 |  |
| `reason` | 文本 (至少 5 个字符) | 是 |  |
| `reasonCode` | 文本 (2 到 40 个字符) | 否 | `"RETIRO"` |

最小示例（仅必填字段）：

```http
POST /api/commands/lot.hold
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

### `lot.release`

解冻一个被冻结的批次（其所有生效的冻结）。须由冻结者以外的人解冻。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lot.release` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 是 |
| `note` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/lot.release
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "note": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到批次 "…"。

### `movement.correct`

更正录入错误：冲回原流水，如有指定，再登记正确的。按人为错误报告，不算缺货。超出更正时间窗或超过阈值时需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `movement.correct` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `movementId` | 整数 (> 0) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |
| `replacement` | 对象 | 否 |
| `replacement.qty` | 数字 (> 0) | 否 |
| `replacement.sku` | 文本 (1 到 64 个字符) | 否 |
| `replacement.lotCode` | 文本 (1 到 64 个字符) | 否 |
| `replacement.expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |
| `replacement.toLocationCode` | 文本 (1 到 64 个字符) | 否 |
| `replacement.fromLocationCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/movement.correct
Content-Type: application/json

{
  "input": {
    "movementId": 1,
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这条流水本身就是更正；请更正原流水。
- `conflict` (409): 流水 … 已更正过。

## 查询（只读）

### `view.inventory`

带筛选条件的库存余额。

只读。权限：`view.inventory`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `sku` | 文本 | 否 |  |
| `locationCode` | 文本 | 否 |  |
| `lotCode` | 文本 | 否 |  |
| `status` | 以下之一：`available`, `quarantine`, `damaged`, `hold`, `inspection` | 否 |  |
| `ownerCode` | 文本 | 否 |  |
| `limit` | 整数 (≤ 5000) | 否 | `500` |
| `offset` | 整数 | 否 | `0` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.inventory
Content-Type: application/json

{
  "input": {}
}
```

### `view.lookup`

识别扫到的条码是什么：库位、商品、批次还是 LPN。

只读。权限：`view.lookup`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `code` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.lookup
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.movements`

流水账，更正会关联到原流水。

只读。权限：`view.movements`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `sku` | 文本 | 否 |  |
| `category` | 文本 | 否 |  |
| `type` | 文本 | 否 |  |
| `referenceId` | 文本 (格式 uuid) | 否 |  |
| `movementId` | 整数 | 否 |  |
| `limit` | 整数 (≤ 2000) | 否 | `200` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.movements
Content-Type: application/json

{
  "input": {}
}
```
