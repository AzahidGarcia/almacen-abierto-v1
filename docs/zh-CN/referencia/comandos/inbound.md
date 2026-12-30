# 入库：到货通知与收货

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/inbound.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：14 · 查询：7

## 命令

### `asn.cancel`

取消一张尚未开始收货的预期单据。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `asn.cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `asnId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/asn.cancel
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该 ASN。
- `conflict` (409): ASN 状态为 …；只有仍为打开状态时才能取消。

### `asn.close_short`

即使缺货也关闭单据（供应商不会再发）。登记每一项短少并通过事件通知。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `asn.close_short` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `asnId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/asn.close_short
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该单据。
- `conflict` (409): … 已处于…状态。
- `conflict` (409): 收货单 … 仍未关闭：按短少关闭单据前请先关闭它。

### `asn.create`

登记预计到货：供应商的到货通知（ASN），或没有 ASN 的采购订单（docKind purchase_order）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `asn.create` | 否 | 否 | 是，第 60 步：到货通知（ASN） | core |

| 字段 | 类型 | 必填 | 默认 | 描述 |
|---|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |  |
| `asnNumber` | 文本 (1 到 64 个字符) | 是 |  |  |
| `docKind` | 以下之一：`asn`, `purchase_order` | 否 | `"asn"` |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |  |
| `supplierCode` | 文本 (1 到 64 个字符) | 否 |  |  |
| `expectedAt` | 文本 (格式 date-time) | 否 |  |  |
| `reference` | 文本 (最多 200 个字符) | 否 |  |  |
| `lines` | 对象数组 列表 (最少 1, 最多 5000) | 是 |  |  |
| `lines[].lineNo` | 整数 (> 0) | 否 |  |  |
| `lines[].sku` | 文本 (1 到 64 个字符) | 是 |  |  |
| `lines[].qty` | 数字 (> 0) | 是 |  |  |
| `lines[].lotCode` | 文本 (1 到 64 个字符) | 否 |  |  |
| `lines[].expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |  |  |
| `lines[].lpnCode` | 文本 (1 到 64 个字符) | 否 |  |  |
| `customFields` | 对象 | 否 |  | Campos personalizados de aviso de llegada (asn) u orden de compra: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/asn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "asnNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `asn.expect_transfer`

登记从其他仓库发来的调拨，以便在这里收货。发运时由调拨流程调用。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `asn.expect_transfer` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `transferNumber` | 文本 (1 到 64 个字符) | 是 |
| `sourceWarehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `expectedAt` | 文本 (格式 date-time) | 否 |
| `lines` | 对象数组 列表 (最少 1, 最多 5000) | 是 |
| `lines[].lineNo` | 整数 (> 0) | 否 |
| `lines[].sku` | 文本 (1 到 64 个字符) | 是 |
| `lines[].qty` | 数字 (> 0) | 是 |
| `lines[].lotCode` | 文本 (1 到 64 个字符) | 否 |
| `lines[].expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |
| `lines[].lpnCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/asn.expect_transfer
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "transferNumber": "texto",
    "sourceWarehouseCode": "CODIGO-1",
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

- `invalid` (422): 调拨的来源仓库和目标仓库是同一个。

### `receipt.close`

结束收货并按单据报告差异。如果全部到齐，关闭单据；如果有短少，单据保持打开，等待下一批送货或按短少关闭（asn.close_short）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.close` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.close
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 收货单已经是 …。

### `receipt.correct_line`

更正收错的一行（数量、商品、批次、效期、序列号）：冲回已收的，如有指定，再收正确的。记为人为错误并记入审计；不删除任何内容。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.receive_line` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptLineId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (5 到 500 个字符) | 是 |
| `replacement` | 对象 | 否 |
| `replacement.sku` | 文本 (1 到 64 个字符) | 否 |
| `replacement.qty` | 数字 (> 0) | 否 |
| `replacement.uom` | 文本 (1 到 10 个字符) | 否 |
| `replacement.lotCode` | 文本 (1 到 64 个字符) | 否 |
| `replacement.expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |
| `replacement.serial` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.correct_line
Content-Type: application/json

{
  "input": {
    "receiptLineId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该收货行。
- `conflict` (409): 这一行已作废或已更正。
- `conflict` (409): 收货单已作废。
- `conflict` (409): 这一行已经上架（全部或部分）。更正收货前，请把货放回月台，或用 movement.correct 更正上架。
- `conflict` (409): 质检已对该行下结论；请对质检流水使用 movement.correct 更正。

### `receipt.open`

在月台开始收货：按 ASN、采购订单、调拨或盲收。检查预约（迟到、提前、无预约）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.open` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 描述 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `dockLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `asnNumber` | 文本 (1 到 64 个字符) | 否 |  |
| `poNumber` | 文本 (1 到 64 个字符) | 否 |  |
| `transferNumber` | 文本 (1 到 64 个字符) | 否 |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `note` | 文本 (最多 500 个字符) | 否 |  |
| `customFields` | 对象 | 否 | Campos personalizados de recepción: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 库位 … 不是收货库位。
- `invalid` (422): … … 属于其他仓库。
- `conflict` (409): … … 处于…状态。

### `receipt.receive_line`

接收在月台扫描的货物（按件、按箱或带 LPN 的托盘），并创建上架任务。会检查批次、效期、剩余效期、温度、序列号、破损以及单据要求；有疑问的需要审批或被冻结。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.receive_line` | 可能需要 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `uom` | 文本 (1 到 10 个字符) | 否 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |
| `lpnCode` | 文本 (1 到 64 个字符) | 否 |
| `temperatureC` | 数字 (≥ -80, ≤ 80) | 否 |
| `actualWeightKg` | 数字 (> 0) | 否 |
| `keyed` | 是/否 | 否 |
| `keyedReason` | 文本 (最多 200 个字符) | 否 |
| `damagedQty` | 数字 (≥ 0) | 否 |
| `damageReason` | 文本 (最多 60 个字符) | 否 |
| `note` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.receive_line
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `receipt.receive_lpn`

扫一次收下单据中通知的整个托盘（LPN/SSCC）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.receive_line` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `temperatureC` | 数字 (≥ -80, ≤ 80) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.receive_lpn
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lpnCode": "LPN000001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 盲收不知道托盘上有什么：请逐件收货。
- `not_found` (404): 在 … 中找不到托盘 …。请逐件收货。
- `invalid` (422): 托盘上有带序列号的商品：请逐个扫描序列号。
- `conflict` (409): 托盘 … 已收货。

### `receipt.receive_unknown`

接收主数据中未建档的货物：冻结在待处理库位并开启调查。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.receive_line` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 是 |
| `scannedCode` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `description` | 文本 (3 到 300 个字符) | 是 |
| `note` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.receive_unknown
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "scannedCode": "CODIGO-1",
    "qty": 1,
    "description": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 收货单 … 状态为 …。

### `receipt.refuse`

登记在月台拒收的货物（不入库）：过期、破损、温度不符、未订购……

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.receive_line` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 否 |
| `scannedCode` | 文本 (1 到 64 个字符) | 否 |
| `qty` | 数字 (> 0) | 是 |
| `uom` | 文本 (1 到 10 个字符) | 否 |
| `reason` | 以下之一：`damaged`, `expired`, `short_shelf_life`, `temperature`, `not_ordered`, `wrong_item`, `other` | 是 |
| `note` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.refuse
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "damaged"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 收货单 … 状态为 …。
- `invalid` (422): 请指定 SKU 或标签上的内容。

### `receipt.resolve_discrepancy`

把收货差异标为已处理，并记录处理方式（向供应商索赔、重新贴标等）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.resolve_discrepancy` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `discrepancyId` | 文本 (格式 uuid) | 是 |
| `resolution` | 文本 (3 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.resolve_discrepancy
Content-Type: application/json

{
  "input": {
    "discrepancyId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该差异。
- `invalid` (422): 未知商品用 receipt.resolve_unknown 结案（识别或退回）。
- `conflict` (409): 该差异已处理。

### `receipt.resolve_unknown`

结束未知商品的调查：识别它（已建档）并送去上架，或退回供应商。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.resolve_unknown` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `investigationId` | 文本 (格式 uuid) | 是 |
| `action` | 以下之一：`identify`, `return_to_vendor` | 是 |
| `sku` | 文本 (1 到 64 个字符) | 否 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |
| `resolution` | 文本 (3 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.resolve_unknown
Content-Type: application/json

{
  "input": {
    "investigationId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "action": "identify",
    "resolution": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该调查。
- `invalid` (422): 该差异不是未知商品；请使用 receipt.resolve_discrepancy。
- `conflict` (409): 该调查已关闭。
- `conflict` (409): 收货单被作废了。
- `invalid` (422): 请指定它已建档的 SKU。

### `receipt.void`

作废一张录错的收货单：冲回已收的货（如果还在月台上）并取消其上架任务。需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.void` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.void
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 收货单已经作废。
- `conflict` (409): 部分收货已上架；作废前请先更正这些移动。

## 查询（只读）

### `view.asn`

预期单据详情。

只读。权限：`view.asn`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `asnId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.asn
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该 ASN。

### `view.asns`

预期单据（ASN、采购订单、调拨）及收货进度。

只读。权限：`view.asns`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `status` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.asns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.putaway_suggestion`

为商品建议上架库位并解释原因。

只读。权限：`view.putaway_suggestion`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `lotCode` | 文本 | 否 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `status` | 以下之一：`available`, `quarantine` | 否 | `"available"` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.putaway_suggestion
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `view.receipt`

收货单详情，含行、检验和上架任务。

只读。权限：`view.receipt`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.receipt
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该收货单。

### `view.receipt_discrepancies`

收货差异与调查（短少、多收、拒收、未知、破损、到货）。

只读。权限：`view.receipt_discrepancies`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `status` | 以下之一：`open`, `resolved`, `all` | 否 | `"open"` |
| `kind` | 文本 | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/queries/view.receipt_discrepancies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receipts`

仓库的收货单。

只读。权限：`view.receipts`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `status` | 以下之一：`open`, `closed`, `void` | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.receipts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receiving_board`

收货主管看板：未关闭的收货单、待处理单据、差异、检验和上架。

只读。权限：`view.receiving_board`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.receiving_board
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
