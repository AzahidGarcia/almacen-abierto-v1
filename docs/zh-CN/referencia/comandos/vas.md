# 组套与增值服务

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/vas.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：12 · 查询：4

## 命令

### `kit.bom_set`

设置组套的物料清单。如果已有一份，旧的归档，这份作为新版本。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `kit.bom_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `kitSku` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `note` | 文本 (最多 300 个字符) | 否 |
| `components` | 对象数组 列表 (最少 1, 最多 200) | 是 |
| `components[].sku` | 文本 (1 到 64 个字符) | 是 |
| `components[].qty` | 数字 (> 0) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/kit.bom_set
Content-Type: application/json

{
  "input": {
    "kitSku": "SKU-001",
    "components": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 暂不支持按序列号管理的组套：请去掉组套的序列号，或录入其组件的序列号。
- `invalid` (422): 组套不能把自己作为组件。
- `invalid` (422): … 出现了两次：请把数量合并到一行。
- `invalid` (422): … 有序列号：每个组套中的数量必须是整数。
- `invalid` (422): 该组套已经是它某个组件的组件：会形成循环。

### `kit.build`

组装组套：从工作站消耗物料清单上的组件，产出组套。每次消耗和每次产出都是一条不可更改的流水。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `kit.build` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `workOrderId` | 文本 (格式 uuid) | 否 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `woNumber` | 文本 (1 到 64 个字符) | 否 |
| `qty` | 数字 (> 0) | 是 |
| `kitLotCode` | 文本 (1 到 64 个字符) | 否 |
| `kitExpiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/kit.build
Content-Type: application/json

{
  "input": {
    "qty": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这是拆解单：请用 kit.unbuild。
- `invalid` (422): 组套按整件组装。
- `invalid` (422): 单据 … 计划 … 套，已组装 … 套。
- `invalid` (422): 组套 … 按批次管理：请录入组套的批次。
- `conflict` (409): 无法组装：…。

### `kit.order_cancel`

取消一张组套单，即使只做了一半：已组装的保留，留在工作站的组件恢复为可用。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `kit.order_cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `workOrderId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |
| `returnToLocationCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/kit.order_cancel
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `kit.order_create`

在工作站创建组装单（kit）或拆解单（dekit）。组装时检查组件是否够，并列出缺少的。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `kit.order_create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `kitSku` | 文本 (1 到 64 个字符) | 是 |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `stationLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `kind` | 以下之一：`kit`, `dekit` | 否 | `"kit"` |
| `woNumber` | 文本 (1 到 64 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/kit.order_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "kitSku": "SKU-001",
    "qty": 1,
    "stationLocationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 组套按整件组装或拆解。
- `invalid` (422): … 没有物料清单：请用 kit.bom_set 定义。
- `conflict` (409): 组装 … 套 … 缺少组件：…。

### `kit.stage`

把组件送到组装工作站。组件被冻结（不分配给订单）。不接受被质检冻结的批次。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `kit.stage` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `workOrderId` | 文本 (格式 uuid) | 否 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `woNumber` | 文本 (1 到 64 个字符) | 否 |
| `fromLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/kit.stage
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 拆解时不备料：用 kit.unbuild 拆解组套。
- `invalid` (422): … 不是工单 … 的组件。
- `invalid` (422): 这张单在工作站上 … 只差 …。
- `conflict` (409): … 的批次 … 已冻结：不能用于组套。请换一个批次。

### `kit.unbuild`

拆解组套：从其库位消耗组套，在工作站产出可用的组件。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `kit.unbuild` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `workOrderId` | 文本 (格式 uuid) | 否 |  |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `woNumber` | 文本 (1 到 64 个字符) | 否 |  |
| `fromLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `kitLotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `componentLots` | 对象数组 列表 | 否 | `[]` |
| `componentLots[].sku` | 文本 (1 到 64 个字符) | 是 |  |
| `componentLots[].lotCode` | 文本 (1 到 64 个字符) | 是 |  |
| `componentLots[].expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/kit.unbuild
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "qty": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这是组装单：请用 kit.build。
- `invalid` (422): 组套按整件拆解。
- `invalid` (422): 单据 … 计划 … 套，已拆解 … 套。
- `invalid` (422): … 按批次管理：请指明组件的批次。

### `kit.unstage`

把组套工位上的组件放回某库位，重新变为可用（更正放错或多余的组件）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `kit.unstage` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `workOrderId` | 文本 (格式 uuid) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |
| `serial` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/kit.unstage
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不是工单 … 的组件。
- `invalid` (422): 工作站上这张单的 … 只有 …。

### `vas.apply_defaults`

给订单添加其客户一贯要求的增值服务（设置 vas.order_defaults）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `vas.apply_defaults` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/vas.apply_defaults
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该订单。
- `not_found` (404): 找不到该增值服务任务。

### `vas.instruction_add`

给订单或其中一行添加增值服务（贴标、重新贴标、礼品包装、简单组装）。完成前会锁住包装。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `vas.instruction_add` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |
| `lineNo` | 整数 (> 0) | 否 |
| `kind` | 以下之一：`label`, `relabel`, `gift_wrap`, `light_assembly`, `recondition`, `other` | 是 |
| `instructions` | 文本 (3 到 500 个字符) | 是 |
| `qty` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/vas.instruction_add
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "kind": "label",
    "instructions": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该订单。
- `conflict` (409): 订单 … 已经是 …：不能再添加增值服务。
- `not_found` (404): 找不到订单 … 的第 … 行。
- `invalid` (422): 第 … 行是 … 件。

### `vas.task_cancel`

取消一个增值服务任务（例如客户不要了）。翻新任务不能取消：要以其结果完成。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `vas.task_cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/vas.task_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该增值服务任务已关闭。
- `conflict` (409): 翻新不能取消：请以 restock 或 scrap 结束，以免货品处于无人负责的冻结状态。

### `vas.task_complete`

登记增值服务任务的完成情况。订单只能对已拣的货做增值服务。翻新时注明是否合格（restock）或不合格（scrap）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `vas.task_complete` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `qty` | 数字 (> 0) | 否 |
| `note` | 文本 (最多 300 个字符) | 否 |
| `outcome` | 以下之一：`restock`, `scrap` | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/vas.task_complete
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该增值服务任务已关闭。
- `invalid` (422): 这个增值服务任务只剩 … 件。
- `conflict` (409): 这项服务只有 … 件已拣：请先完成拣货再做增值服务。
- `invalid` (422): 说明这件的结果：restock（合格可用）或 scrap（不能用）。

### `vas.task_start`

你领取了一个增值服务任务：已分配给你，进行中。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `vas.task_start` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/vas.task_start
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该增值服务任务已关闭。
- `conflict` (409): 这个增值服务任务在别人手上。

## 查询（只读）

### `view.kit_boms`

组套当前有效的物料清单。

只读。权限：`view.kit_boms`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.kit_boms
Content-Type: application/json

{
  "input": {}
}
```

### `view.vas_tasks`

增值服务（VAS）任务及其订单和进度。

只读。权限：`view.vas_tasks`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `status` | 以下之一：`active`, `open`, `in_progress`, `done`, `cancelled` | 否 | `"active"` |
| `orderId` | 文本 (格式 uuid) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/queries/view.vas_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.work_order`

组装单详情：所需组件、在工作站的、已消耗的和已退回的。

只读。权限：`view.work_order`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `workOrderId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.work_order
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该工单。

### `view.work_orders`

组套组装和拆分工单及其进度。

只读。权限：`view.work_orders`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `status` | 以下之一：`active`, `open`, `in_progress`, `done`, `cancelled` | 否 | `"active"` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.work_orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
