# 出库：订单和波次

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/outbound.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：14 · 查询：4

## 命令

### `label.print`

在已登记的打印机上打印箱标签。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `label.print` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `containerId` | 文本 (格式 uuid) | 是 |
| `printerCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/label.print
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "printerCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该箱子。
- `invalid` (422): 标签无效：…
- `not_found` (404): 找不到打印机 "…"。

### `order.allocate`

按配置的策略为订单预留库存。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `order.allocate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/order.allocate
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.cancel`

取消一个未发运的订单：释放预留和任务；已拣的货用重新上架任务放回原库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `order.cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/order.cancel
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 订单已经是 …。

### `order.create`

登记一个出库订单。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `order.create` | 否 | 否 | 是，第 70 步：出库订单 | core |

| 字段 | 类型 | 必填 | 默认 | 描述 |
|---|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |  |
| `orderNumber` | 文本 (1 到 64 个字符) | 是 |  |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |  |
| `customerCode` | 文本 (1 到 64 个字符) | 否 |  |  |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |  |  |
| `shipTo` | 对象 | 否 | `{}` |  |
| `shipTo.name` | 文本 (最多 200 个字符) | 否 |  |  |
| `shipTo.contact` | 文本 (最多 200 个字符) | 否 |  |  |
| `shipTo.phone` | 文本 (最多 200 个字符) | 否 |  |  |
| `shipTo.street` | 文本 (最多 200 个字符) | 否 |  |  |
| `shipTo.city` | 文本 (最多 200 个字符) | 否 |  |  |
| `shipTo.state` | 文本 (最多 200 个字符) | 否 |  |  |
| `shipTo.postalCode` | 文本 (最多 200 个字符) | 否 |  |  |
| `shipTo.country` | 文本 (最多 200 个字符) | 否 |  |  |
| `shipTo.reference` | 文本 (最多 200 个字符) | 否 |  |  |
| `priority` | 整数 (≥ 1, ≤ 99) | 否 | `50` |  |
| `requestedShipDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |  |  |
| `lines` | 对象数组 列表 (最少 1, 最多 5000) | 是 |  |  |
| `lines[].lineNo` | 整数 (> 0) | 否 |  |  |
| `lines[].sku` | 文本 (1 到 64 个字符) | 是 |  |  |
| `lines[].qty` | 数字 (> 0) | 是 |  |  |
| `lines[].lotCode` | 文本 (1 到 64 个字符) | 否 |  |  |
| `lines[].customFields` | 对象 | 否 |  | Campos personalizados de línea de pedido: { "codigo": valor }. Se definen en Campos personalizados. |
| `customFields` | 对象 | 否 |  | Campos personalizados de pedido de salida: { "codigo": valor }. Se definen en Campos personalizados. |

最小示例（仅必填字段）：

```http
POST /api/commands/order.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "orderNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `pack.add`

把扫描的东西装进箱子；检查它属于该订单且已拣货。逐件包装时，每扫一次算一件。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.add` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `containerId` | 文本 (格式 uuid) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `qty` | 数字 (> 0) | 否 | `1` |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `serial` | 文本 (1 到 64 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.add
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该箱子。
- `conflict` (409): 箱子已关闭。
- `invalid` (422): 逐件包装：请逐件扫码，不要输入数量。

### `pack.close`

关闭箱子。如果录入了重量，会按设定的容差与预期重量（商品 + 箱子）比较。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.close` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `containerId` | 文本 (格式 uuid) | 是 |
| `weightKg` | 数字 (> 0) | 否 |
| `heightCm` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.close
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该箱子。
- `conflict` (409): 箱子 … 不是打开状态。
- `invalid` (422): 箱子是空的。

### `pack.open`

打开一个箱子或托盘来包装订单。箱子可以放在同一订单的托盘上。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.open` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |  |
| `containerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `kind` | 以下之一：`box`, `pallet` | 否 | `"box"` |
| `cartonTypeCode` | 文本 (1 到 64 个字符) | 否 |  |
| `parentContainerCode` | 文本 (1 到 64 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.open
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 必须先给订单拣货。
- `not_found` (404): 找不到箱型 "…"。
- `invalid` (422): 托盘不能叠放在另一个托盘上。

### `pick.confirm`

扫描库位和商品确认拣货；货物移到备货区。符合策略时可接受其他批次，容差范围内可接受多拣。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pick.confirm` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |
| `rotationOverrideReason` | 文本 (5 到 300 个字符) | 否 |
| `actualWeightKg` | 数字 (> 0) | 否 |
| `containerCode` | 文本 (1 到 64 个字符) | 否 |
| `confirmOverPick` | 是/否 | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/pick.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `pick.short`

上报拣货缺货：拿走现有的，释放其余部分，请求盘点该库位，寻找其他库位，如果都没有，就执行缺货决策。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pick.short` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `foundQty` | 数字 (≥ 0) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (至少 3 个字符) | 是 |
| `actualWeightKg` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/pick.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这不是拣货任务。
- `invalid` (422): 你扫的是另一个库位：请在任务指定的库位上报缺货。

### `printer.register`

登记一台网络标签打印机（ZPL，端口 9100）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `printer.register` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `code` | 文本 (1 到 64 个字符) | 是 |  |
| `name` | 文本 (至少 1 个字符) | 是 |  |
| `host` | 文本 (模式 `^[A-Za-z0-9.-]+$`) | 是 |  |
| `port` | 整数 (≥ 1, ≤ 65535) | 否 | `9100` |

最小示例（仅必填字段）：

```http
POST /api/commands/printer.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "host": "texto"
  }
}
```

### `return.receive`

接收客户退货并决定去向：重新上架、隔离或破损。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `return.receive` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `disposition` | 以下之一：`restock`, `quarantine`, `damaged` | 是 |
| `reason` | 文本 (至少 3 个字符) | 是 |
| `orderNumber` | 文本 (1 到 64 个字符) | 否 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/return.receive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "disposition": "restock",
    "reason": "Nota de ejemplo"
  }
}
```

### `shipment.ship`

发运已拣好的订单：把库存出库，并通过事件通知（例如 EDI 945）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `shipment.ship` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `orderIds` | 文本 (格式 uuid) 列表 (最少 1, 最多 500) | 是 |  |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |  |
| `trackingNumber` | 文本 (最多 100 个字符) | 否 |  |
| `allowPartial` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/shipment.ship
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到承运商 "…"。
- `invalid` (422): 一次发运的所有订单必须属于同一仓库。
- `conflict` (409): 订单 … 状态为 …：没有已拣的货可以发运。
- `conflict` (409): 订单 … 不完整。如果已经约定，请使用“部分发运”。
- `conflict` (409): 订单 … 有未包装的商品或未关闭的箱子。

### `wave.plan`

按条件或波次模板把未完成订单组成一个波次。想先看会出哪些单，用 wave.preview。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `wave.plan` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `templateCode` | 文本 (1 到 64 个字符) | 否 |
| `stagingLocationCode` | 文本 (1 到 64 个字符) | 否 |
| `pickMethod` | 以下之一：`discrete`, `batch`, `zone`, `zone_pass`, `cluster` | 否 |
| `orderNumbers` | 文本 (1 到 64 个字符) 列表 | 否 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `customerCode` | 文本 (1 到 64 个字符) | 否 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `shipBy` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |
| `maxOrders` | 整数 (≥ 1, ≤ 5000) | 否 |
| `maxPriority` | 整数 (≥ 1, ≤ 99) | 否 |
| `cutoffTime` | 文本 (模式 `^\d{2}:\d{2}$`) | 否 |
| `clusterSize` | 整数 (≥ 1, ≤ 50) | 否 |
| `replenishFirst` | 是/否 | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/wave.plan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到波次模板 "…"。
- `invalid` (422): 请指定备货库位或波次模板。
- `invalid` (422): … 不是备货或发运库位。
- `invalid` (422): 没有符合这些条件的订单。

### `wave.release`

下发一个波次：分配库存并按行走顺序创建拣货任务。如果波次要求先补货，会先创建补货任务并等其完成。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `wave.release` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `waveId` | 文本 (格式 uuid) | 是 |  |
| `ignoreReplenishment` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/wave.release
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该波次。
- `conflict` (409): 波次状态为 …。
- `conflict` (409): 波次在等待 … 个补货任务。请完成它们，或不等补货直接下发。
- `invalid` (422): 这不是拣货任务。
- `invalid` (422): 你扫的是另一个库位（…）：请去任务指定的 …。
- `invalid` (422): 这不是任务的商品：你扫的是 …，任务要的是 …。
- `conflict` (409): 容器 … 已不是打开状态。
- `invalid` (422): 这个任务只剩 … 件待拣。
- `invalid` (422): 只剩 … 件待拣，多拣容差为 …：请把多出的放回库位。
- `invalid` (422): 你录入了 …，但只差 …。如果确实多拿了，请确认多拣。
- `invalid` (422): 扫描任务指定的序列号 …。

## 查询（只读）

### `view.label`

箱子的 ZPL 标签（Zebra 打印机），或用于从浏览器打印 PDF 的数据。

只读。权限：`view.label`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `containerId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.label
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该箱子。

### `view.order`

订单详情，含行、库存分配和箱子。

只读。权限：`view.order`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.order
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该订单。

### `view.orders`

出库订单及其进度。

只读。权限：`view.orders`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `status` | 文本 | 否 |  |
| `search` | 文本 | 否 |  |
| `limit` | 整数 (≤ 2000) | 否 | `300` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.waves`

拣货波次及其进度。

只读。权限：`view.waves`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.waves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
