# 退货与 RTV

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/returns.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：14 · 查询：5

## 命令

### `disposal.create`

销毁破损、隔离或冻结的库存。始终需要另一个人批准，并留下证据（方式、见证人和单号）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `disposal.create` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `qty` | 数字 (> 0) | 是 |
| `status` | 以下之一：`available`, `quarantine`, `damaged`, `hold` | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (3 到 300 个字符) | 是 |
| `evidence` | 对象 | 是 |
| `evidence.method` | 文本 (3 到 100 个字符) | 是 |
| `evidence.witness` | 文本 (3 到 100 个字符) | 是 |
| `evidence.reference` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/disposal.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "status": "available",
    "reason": "Nota de ejemplo",
    "evidence": {
      "method": "texto",
      "witness": "texto",
      "reference": "texto"
    }
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该退供应商单。

### `rma.cancel`

取消一个尚未收到任何货的 RMA。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rma.cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `rmaId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/rma.cancel
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): RMA … 已经是 …。
- `conflict` (409): 这个 RMA 已经收过货：请关闭它，而不是取消。

### `rma.close`

即使还有货没到也关闭 RMA。有未检验的件时不能关闭。生成用于退款的结果。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rma.close` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `rmaId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/rma.close
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): RMA … 已经是 …。
- `conflict` (409): RMA … 中还有 … 件未检验：请在关闭前检验。

### `rma.create`

按原订单批准客户退货（RMA）：商品、数量和原因。超过退货期限需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rma.create` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `rmaNumber` | 文本 (1 到 64 个字符) | 否 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `orderNumber` | 文本 (1 到 64 个字符) | 否 |
| `customerCode` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (3 到 300 个字符) | 是 |
| `lines` | 对象数组 列表 (最少 1, 最多 500) | 是 |
| `lines[].sku` | 文本 (1 到 64 个字符) | 是 |
| `lines[].qty` | 数字 (> 0) | 是 |
| `lines[].reasonCode` | 文本 (最多 40 个字符) | 否 |
| `lines[].serial` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/rma.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 请指定原订单：本仓库只批准已发运订单的退货。
- `conflict` (409): 订单 … 状态为 …：只能退已发运的货。
- `not_found` (404): 找不到客户 "…"。
- `invalid` (422): …：有序列号时，每行只授权一件。
- `invalid` (422): … 不在订单 … 中。
- `invalid` (422): 订单 … 中 … 只能批准 …（已发运 …）。
- `invalid` (422): 序列号 … 不是随订单 … 发出的。

### `rma.extend`

延长已过期或即将过期的 RMA 的有效期（审计中记录谁和为什么）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rma.extend` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `rmaId` | 文本 (格式 uuid) | 是 |
| `validUntil` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/rma.extend
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "validUntil": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): RMA … 已经是 …。

### `rma.inspect`

决定退回件的去向：重新上架为可用、翻新（生成增值服务任务）、退供应商、销毁（须留证据并由另一个人批准）或留在隔离区。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rma.inspect` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptLineId` | 文本 (格式 uuid) | 否 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `rmaNumber` | 文本 (1 到 64 个字符) | 否 |
| `sku` | 文本 (1 到 64 个字符) | 否 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |
| `qty` | 数字 (> 0) | 是 |
| `disposition` | 以下之一：`restock`, `recondition`, `rtv`, `destroy`, `quarantine` | 是 |
| `reason` | 文本 (最多 300 个字符) | 否 |
| `toLocationCode` | 文本 (1 到 64 个字符) | 否 |
| `instructions` | 文本 (最多 500 个字符) | 否 |
| `evidence` | 对象 | 否 |
| `evidence.method` | 文本 (3 到 100 个字符) | 是 |
| `evidence.witness` | 文本 (3 到 100 个字符) | 是 |
| `evidence.reference` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/rma.inspect
Content-Type: application/json

{
  "input": {
    "qty": 1,
    "disposition": "restock"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 该行只剩 … 件待检验。
- `conflict` (409): RMA … 已取消。
- `conflict` (409): 这件到货时已破损：不能恢复为可用。请翻新、退供应商或销毁。
- `conflict` (409): 该批次已过期：不能恢复为可用。请退供应商或销毁。
- `conflict` (409): 这个序列号不是从本仓库发出的：留在隔离区，直到调查清楚。
- `conflict` (409): 该批次已冻结：解冻之前不能恢复为可用。
- `conflict` (409): 该商品包装打开后不能重新上架（仓库设置）。请翻新或销毁。
- `invalid` (422): 销毁必须留下证据：方式、见证人和记录编号或照片。
- `invalid` (422): 请说明销毁原因。
- `not_found` (404): 找不到该退货行。
- `invalid` (422): 请指定退货行，或仓库、RMA 和商品。
- `not_found` (404): 在 RMA … 中找不到待检验的 …。

### `rma.receive_close`

完成退货收货（如果货物不全或尚未检验，RMA 保持打开）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rma.receive_close` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `returnReceiptId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/rma.receive_close
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 这张退货收货单已关闭。

### `rma.receive_line`

按 RMA 接收退回的单件或数量。会校验商品、数量、序列号和效期；检验前一直处于隔离状态。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rma.receive_line` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `returnReceiptId` | 文本 (格式 uuid) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |  |
| `serial` | 文本 (1 到 64 个字符) | 否 |  |
| `condition` | 以下之一：`good`, `opened`, `damaged` | 否 | `"good"` |
| `note` | 文本 (最多 300 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/rma.receive_line
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 这张退货收货单已关闭。
- `invalid` (422): … 按批次管理：请录入退回件的批次。
- `invalid` (422): … 按序列号管理：请扫描退回件的序列号。
- `invalid` (422): 有序列号时，一次收一件。
- `invalid` (422): … 未在 RMA … 中授权。请单独放置，并要求更正 RMA。
- `invalid` (422): RMA … 还允许 … … 件，而要收 … 件。只收已批准的，其余分开放。
- `invalid` (422): 序列号 … 不是 RMA … 批准的那个。
- `conflict` (409): …。不收货：请单独放置并上报。

### `rma.receive_open`

在退货台或退货月台扫描 RMA，开始接收退货。没有 RMA 时，仅在仓库允许的情况下可以。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rma.receive_open` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `rmaNumber` | 文本 (1 到 64 个字符) | 否 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `orderNumber` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (3 到 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/rma.receive_open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不是退货、收货或隔离库位。
- `conflict` (409): 这次退货没有 RMA，而本仓库不接收未经授权的退货。请要求创建 RMA，或拒收。

### `rtv.cancel`

取消一张退供应商单；如果已拣出部分货，按原状态放回指定库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rtv.cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `rtvId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |
| `returnToLocationCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/rtv.cancel
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 退货单 … 已经是 …。
- `invalid` (422): 这个退供应商单已拣了一部分：请指明退回到哪个库位。

### `rtv.create`

创建退供应商单，列出要退回的货（默认取自隔离、破损或冻结）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rtv.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `supplierCode` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `rtvNumber` | 文本 (1 到 64 个字符) | 否 |
| `vendorAuth` | 文本 (最多 64 个字符) | 否 |
| `reason` | 文本 (3 到 300 个字符) | 是 |
| `lines` | 对象数组 列表 (最少 1, 最多 500) | 是 |
| `lines[].sku` | 文本 (1 到 64 个字符) | 是 |
| `lines[].qty` | 数字 (> 0) | 是 |
| `lines[].lotCode` | 文本 (1 到 64 个字符) | 否 |
| `lines[].serial` | 文本 (1 到 64 个字符) | 否 |
| `lines[].fromStatuses` | 以下之一：`available`, `quarantine`, `damaged`, `hold` 列表 (最少 1) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/rtv.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "supplierCode": "CODIGO-1",
    "reason": "Nota de ejemplo",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到供应商 "…"。

### `rtv.pick`

把要退供应商的货从其所在库位（隔离、破损或冻结）拣到发运台。保持原状态：永不与可用库存混在一起。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rtv.pick` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `rtvId` | 文本 (格式 uuid) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |
| `stagingLocationCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/rtv.pick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "stagingLocationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 退货单 … 状态为 …。
- `invalid` (422): … 不是备货或发运库位。
- `invalid` (422): … 在退供应商单 … 中没有待处理数量。
- `invalid` (422): 扫描的批次或序列号不属于退货单 …。
- `invalid` (422): 这个退货只剩 … 件 …。
- `conflict` (409): … 没有 … 件处于 … 的 … 可退。

### `rtv.ship`

发运退供应商单：把已拣的货出库，并发出“rtv.shipped”，以便采购索取贷项通知单。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rtv.ship` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `rtvId` | 文本 (格式 uuid) | 是 |  |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |  |
| `trackingNumber` | 文本 (最多 100 个字符) | 否 |  |
| `allowPartial` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/rtv.ship
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 退货单 … 已经是 …。
- `conflict` (409): 退供应商单 … 中没有已拣的货。
- `conflict` (409): 退货单 … 不完整。如果供应商同意，请使用“部分发运”。
- `not_found` (404): 找不到承运商 "…"。

### `rtv.unpick`

更正拣错的退供应商（RTV）单：把发运台上的货放回某个库位，状态不变。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rtv.unpick` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `rtvId` | 文本 (格式 uuid) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/rtv.unpick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 退货单 … 已经是 …。
- `invalid` (422): 发运台上该商品只有 … 件已拣。

## 查询（只读）

### `view.disposals`

库存销毁记录，含证据和审批。

只读。权限：`view.disposals`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.disposals
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.return_pending`

等待检验的退货件，带有标记（过期、破损、未知序列号）。

只读。权限：`view.return_pending`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.return_pending
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rma`

RMA 详情：已批准的行、已收的货、检验和结果。

只读。权限：`view.rma`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `rmaId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rma
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该 RMA。

### `view.rmas`

客户退货（RMA）及其收货和检验进度。

只读。权限：`view.rmas`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `status` | 文本 | 否 |  |
| `limit` | 整数 (≤ 2000) | 否 | `300` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rmas
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rtvs`

退供应商单及其进度。

只读。权限：`view.rtvs`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `status` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rtvs
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
