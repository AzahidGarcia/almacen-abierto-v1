# 月台与预约

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/yard.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：3 · 查询：2

## 命令

### `crossdock.direct`

把收到的货直接转到备货区给某个订单：直接完成分配和拣货，可以包装或发运。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `crossdock.direct` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `orderId` | 文本 (格式 uuid) | 是 |
| `stagingLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/crossdock.direct
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 这不是待处理的上架任务。
- `conflict` (409): 这些货要进隔离或冻结：不能直接发送。
- `invalid` (422): … 不是备货库位，也不是发运库位。
- `conflict` (409): 该订单已不再需要这个商品。
- `invalid` (422): 没有剩余可发送的数量。
- `conflict` (409): 在备货区找不到已移动的货物。

### `dock.schedule`

预约月台。同一月台时间冲突会被拒绝。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `dock.schedule` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `dockLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `kind` | 以下之一：`inbound`, `outbound` | 是 |  |
| `startsAt` | 文本 (格式 date-time) | 是 |  |
| `minutes` | 整数 (≥ 10, ≤ 1440) | 否 | `60` |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |  |
| `reference` | 文本 (最多 100 个字符) | 否 |  |
| `note` | 文本 (最多 500 个字符) | 否 |  |
| `expectedEquipment` | 文本 (1 到 40 个字符) | 否 |  |
| `expectedSeal` | 文本 (1 到 40 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/dock.schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1",
    "kind": "inbound",
    "startsAt": "2026-01-15T08:00:00Z"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不是月台。
- `conflict` (409): 月台 … 在该时间已有预约（…，…）。
- `not_found` (404): 找不到承运商 "…"。

### `dock.update`

把预约标为已到达、已完成、已取消或未到。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `dock.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `appointmentId` | 文本 (格式 uuid) | 是 |
| `status` | 以下之一：`arrived`, `done`, `cancelled`, `no_show` | 是 |
| `note` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/dock.update
Content-Type: application/json

{
  "input": {
    "appointmentId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "status": "arrived"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该预约。
- `conflict` (409): 预约已经是 …。

## 查询（只读）

### `view.crossdock_opportunities`

刚收到（等待上架）且已有订单在等的货物。

只读。权限：`crossdock.direct`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.crossdock_opportunities
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.dock_schedule`

某一天的月台预约表。

只读。权限：`view.dock_schedule`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `date` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.dock_schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "date": "texto"
  }
}
```
