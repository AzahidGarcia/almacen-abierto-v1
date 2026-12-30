# 拣货

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/picking.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：12 · 查询：3

## 命令

### `order.customer_policy_set`

设置客户能接受的范围：多拣比例、缺货决策以及是否接受替代品。留空 = 使用通用设置。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `order.customer_policy_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `customerCode` | 文本 (1 到 64 个字符) | 是 |
| `acceptOverShipPct` | 数字 (≥ 0, ≤ 100) 或 空（null） | 否 |
| `shortageAction` | 以下之一：`ship_partial`, `backorder`, `cancel_line` 或 空（null） | 否 |
| `allowSubstitution` | 是/否 或 空（null） | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/order.customer_policy_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到客户 "…"。

### `order.release`

不用波次连续下发：按优先级取未完成订单，分配库存并立即创建拣货任务。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `order.release` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `stagingLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `orderNumbers` | 文本 (1 到 64 个字符) 列表 | 否 |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `maxOrders` | 整数 (≥ 1, ≤ 500) | 否 | `20` |
| `pickMethod` | 以下之一：`discrete`, `batch`, `zone` | 否 | `"discrete"` |

最小示例（仅必填字段）：

```http
POST /api/commands/order.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不是备货或发运库位。
- `invalid` (422): 没有待下发的订单。

### `order.resolve_shortage`

处理订单中没分配到库存的行：再尝试分配一次，仍然缺的按决策处理（部分发运、延期交货或取消该行）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `order.resolve_shortage` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |  |
| `action` | 以下之一：`ship_partial`, `backorder`, `cancel_line` | 否 |  |
| `reason` | 文本 (3 到 200 个字符) | 否 | `"Faltante de inventario"` |

最小示例（仅必填字段）：

```http
POST /api/commands/order.resolve_shortage
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.substitute_set`

登记（或归档）某商品允许使用的替代品，可以只限某个客户。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `order.substitute_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `substituteSku` | 文本 (1 到 64 个字符) | 是 |  |
| `customerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `ratio` | 数字 (> 0) | 否 | `1` |
| `priority` | 整数 (≥ 1, ≤ 99) | 否 | `1` |
| `archive` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/order.substitute_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "substituteSku": "SKU-001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 商品不能作为自己的替代品。
- `not_found` (404): 找不到客户 "…"。

### `pick.damaged`

库位里的商品破损：将其改为破损状态（原地不动，由质检决定），释放这部分并从其他库存重新分配。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pick.damaged` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `damagedQty` | 数字 (> 0) | 是 |
| `reason` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/pick.damaged
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "damagedQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 在任务库位上报破损（…）。
- `invalid` (422): 这不是任务的商品。

### `pick.from_alternate`

从与分配库位不同的库位拣货（需填原因）：把预留转到该库位并确认拣货。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pick.from_alternate` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `reason` | 文本 (3 到 200 个字符) | 是 |
| `containerCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/pick.from_alternate
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这就是分配的库位：请正常拣货。
- `invalid` (422): 这不是任务的商品。
- `invalid` (422): 这个任务只剩 … 件待拣。

### `pick.location_empty`

拣货员到了发现库位是空的：创建该库位的盘点，把这个任务以及其他指向该库位的任务改从别的库位分配；如果没有了，执行缺货决策。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pick.location_empty` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `reason` | 文本 (3 到 200 个字符) | 否 | `"Ubicación vacía al surtir"` |

最小示例（仅必填字段）：

```http
POST /api/commands/pick.location_empty
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 确认任务的库位（…）为空，而不是别的库位。

### `pick.substitute`

原商品缺货时拣登记过的替代商品（需货主和客户允许）。原行视为已满足，替代品放在一条关联的新行中。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pick.substitute` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (3 到 200 个字符) | 是 |
| `containerCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/pick.substitute
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这是原商品：请正常拣货。
- `invalid` (422): 这个任务合并了多个订单：请从单一订单的任务中替代。
- `invalid` (422): … 没有登记为该商品允许的替代品。
- `invalid` (422): 替代品必须属于同一库存货主。
- `invalid` (422): 用 … 个替代品可以抵 …，只差 …。
- `not_found` (404): 找不到替代品的批次 …。
- `conflict` (409): 批次 … 已冻结。
- `invalid` (422): 替代品按批次管理：请扫描批次。
- `conflict` (409): … 没有 … 件可用的 …。
- `conflict` (409): … 的库存刚被另一个订单拿走了。

### `pick.undo`

撤销拣货（拣货员出错时）：用一条经审计的冲回流水把备货区的数量放回原库位，任务恢复为待处理。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pick.undo` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `reason` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/pick.undo
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这不是拣货任务。
- `forbidden` (403): 这个任务是别人拣的：请主管撤销。
- `invalid` (422): 这个任务只拣了 … 件。
- `conflict` (409): 订单已发运：请登记退货。
- `conflict` (409): 这些数量已经包装：先从箱子里取出（拆包），再撤销拣货。
- `conflict` (409): 无法重新预留退回的库存。
- `conflict` (409): 只能撤销 … 件：其余的已不在备货区。

### `wave.cancel`

取消或拆散一个波次：释放预留，取消其待处理任务，已拣的货用重新上架任务放回，订单可以进入其他波次。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `wave.cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `waveId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/wave.cancel
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该波次。
- `conflict` (409): 波次已经取消。

### `wave.preview`

下发前的波次预览：订单、行、件数、预计缺货和按库区的任务。模拟规划和下发后全部撤销；不改变任何东西。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `wave.preview` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `waveId` | 文本 (格式 uuid) | 否 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `templateCode` | 文本 (1 到 64 个字符) | 否 |
| `stagingLocationCode` | 文本 (1 到 64 个字符) | 否 |
| `pickMethod` | 以下之一：`discrete`, `batch`, `zone`, `zone_pass`, `cluster` | 否 |
| `orderNumbers` | 文本 (1 到 64 个字符) 列表 | 否 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `customerCode` | 文本 (1 到 64 个字符) | 否 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `maxOrders` | 整数 (≥ 1, ≤ 5000) | 否 |
| `maxPriority` | 整数 (≥ 1, ≤ 99) | 否 |
| `cutoffTime` | 文本 (模式 `^\d{2}:\d{2}$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/wave.preview
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该波次。
- `invalid` (422): 请指定波次或仓库。
- `conflict` (409): 波次状态为 …：预览只适用于已规划的波次。

### `wave.template_set`

创建或更新波次模板：保存的条件（货主、客户、承运商、优先级、天数、截单时间）、方式和备货库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `wave.template_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `code` | 文本 (1 到 64 个字符) | 是 |  |
| `name` | 文本 (1 到 80 个字符) | 是 |  |
| `pickMethod` | 以下之一：`discrete`, `batch`, `zone`, `zone_pass`, `cluster` | 否 | `"discrete"` |
| `stagingLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `customerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |  |
| `maxOrders` | 整数 (≥ 1, ≤ 5000) | 否 | `100` |
| `maxPriority` | 整数 (≥ 1, ≤ 99) | 否 |  |
| `shipWithinDays` | 整数 (≥ 0, ≤ 365) | 否 |  |
| `cutoffTime` | 文本 (模式 `^\d{2}:\d{2}$`) | 否 |  |
| `clusterSize` | 整数 (≥ 1, ≤ 50) | 否 | `6` |
| `replenishFirst` | 是/否 | 否 | `false` |
| `archive` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/wave.template_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不是备货或发运库位。

## 查询（只读）

### `view.substitutes`

按商品（和客户）允许的替代品。

只读。权限：`view.substitutes`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.substitutes
Content-Type: application/json

{
  "input": {}
}
```

### `view.wave_detail`

波次详情：订单、缺货、按库区的任务和拣货异常。

只读。权限：`view.wave_detail`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `waveId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.wave_detail
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该波次。

### `view.wave_templates`

某仓库的波次模板。

只读。权限：`view.wave_templates`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.wave_templates
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
