# 调拨

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/transfers.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：6 · 查询：2

## 命令

### `inventory.transfer_cancel`

取消一个尚未发出的调拨。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.transfer_cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `transferId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (5 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.transfer_cancel
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 只能取消尚未发出的调拨；如果已发出，请关闭它并说明差异。

### `inventory.transfer_close`

关闭一个调拨。仍在途中的要说明：在途丢失（记为损耗）或退回来源。短少较多需要审批。多收和破损列在汇总里。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.transfer_close` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `transferId` | 文本 (格式 uuid) | 是 |  |
| `shortResolution` | 以下之一：`lost_in_transit`, `return_to_origin` | 否 | `"lost_in_transit"` |
| `returnLocationCode` | 文本 (1 到 64 个字符) | 否 |  |
| `note` | 文本 (5 到 500 个字符) | 是 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.transfer_close
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 调拨已经是 …。
- `conflict` (409): 调拨还没发出：请取消而不是关闭。
- `invalid` (422): 请指定来源仓库中放回未到货物的库位。

### `inventory.transfer_create`

在组织的两个仓库之间创建调拨单。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.transfer_create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `number` | 文本 (1 到 40 个字符) | 是 |
| `fromWarehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `toWarehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `note` | 文本 (最多 500 个字符) | 否 |
| `lines` | 对象数组 列表 (最少 1, 最多 500) | 是 |
| `lines[].sku` | 文本 (1 到 64 个字符) | 是 |
| `lines[].qty` | 数字 (> 0) | 是 |
| `lines[].lotCode` | 文本 (1 到 64 个字符) | 否 |
| `lines[].ownerCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.transfer_create
Content-Type: application/json

{
  "input": {
    "number": "texto",
    "fromWarehouseCode": "CODIGO-1",
    "toWarehouseCode": "CODIGO-1",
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

- `invalid` (422): 来源和目的地是同一个仓库：请用移库。
- `not_found` (404): 找不到 … 的批次 "…"。
- `invalid` (422): … 按批次管理：请指明第 … 行的批次。

### `inventory.transfer_receipt_start`

在目标仓库开始接收调拨（RF 页面：扫描调拨单号）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.transfer_receipt_start` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `transferNumber` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.transfer_receipt_start
Content-Type: application/json

{
  "input": {
    "transferNumber": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 调拨 … 还没发出。
- `conflict` (409): 调拨 … 状态为 …。

### `inventory.transfer_receive`

在目的地按调拨单收货：到货从在途转入指定库位，状态为完好或破损。如果到货多于发出，超出部分作为多收（盘盈）入库，并在关闭时说明。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.transfer_receive` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `transferId` | 文本 (格式 uuid) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `note` | 文本 (最多 500 个字符) | 否 |
| `condition` | 以下之一：`good`, `damaged` | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.transfer_receive
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 调拨 … 状态为 …：不能收货。
- `conflict` (409): … 不在调拨单 … 中。如果是多到的货，请用 inventory.adjust 按盘盈收货，并在关闭时说明。
- `invalid` (422): … 有多个批次：请指明批次。

### `inventory.transfer_ship`

发出调拨的行：库存从来源库位出库，以调拨单号记为在途。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.transfer_ship` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `transferId` | 文本 (格式 uuid) | 是 |
| `lines` | 对象数组 列表 (最少 1) | 是 |
| `lines[].lineNo` | 整数 (> 0) | 是 |
| `lines[].fromLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `lines[].qty` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.transfer_ship
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "lineNo": 1,
        "fromLocationCode": "A-01-01-1"
      }
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 调拨状态为 …：不能再发货。
- `not_found` (404): 找不到调拨单的第 … 行。
- `conflict` (409): 第 … 行（…）已全部发出。
- `invalid` (422): 第 … 行要求 …，已发出 …：不能再发 …。

## 查询（只读）

### `view.transfer`

调拨的逐行详情。

只读。权限：`view.transfer`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `transferId` | 文本 (格式 uuid) | 否 |
| `number` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.transfer
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该调拨单。

### `view.transfers`

本仓库作为来源或目的地的调拨，以及已发出、已收到和在途的数量。

只读。权限：`view.transfers`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `status` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.transfers
Content-Type: application/json

{
  "input": {}
}
```
