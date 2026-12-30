# 上架

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/inbound-putaway.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：5 · 查询：1

## 命令

### `putaway.confirm`

扫描目标库位确认上架。如果不是建议库位，要求说明原因并检查是否合适。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `putaway.confirm` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 否 |
| `overrideReason` | 文本 (至少 3 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/putaway.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

### `putaway.confirm_lpn`

扫一次就上架整个托盘（LPN）：它的所有上架任务放到同一个库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `putaway.confirm` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `overrideReason` | 文本 (至少 3 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/putaway.confirm_lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到托盘 …。
- `conflict` (409): 托盘 … 没有待处理的上架。

### `putaway.pause`

暂停一个上架任务（下班、设备故障）：释放出来，让别人完成剩下的部分。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `putaway.confirm` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/putaway.pause
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这不是上架任务。

### `putaway.report_full`

操作员报告建议库位已满、被占用或损坏：系统建议另一个库位并记录下来。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `putaway.confirm` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `reason` | 以下之一：`full`, `occupied`, `blocked`, `damaged`, `other` | 是 |
| `note` | 文本 (最多 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/putaway.report_full
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "full"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这不是上架任务。

### `receipt.release_putaway`

主管查看上架预览，按需更改目的地，然后下发以便作业。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.release_putaway` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 是 |  |
| `changes` | 对象数组 列表 (最多 500) | 否 | `[]` |
| `changes[].taskId` | 文本 (格式 uuid) | 是 |  |
| `changes[].toLocationCode` | 文本 (1 到 64 个字符) | 是 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.release_putaway
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该收货单。
- `not_found` (404): 在该收货单里找不到这个上架任务。
- `invalid` (422): … 的类型是 …；这批货适用的类型：…。

## 查询（只读）

### `view.putaway_preview`

上架预览：收货单（或收货前的单据）中每样东西会去哪里，以及为什么。

只读。权限：`view.putaway_preview`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `receiptId` | 文本 (格式 uuid) | 否 |
| `asnId` | 文本 (格式 uuid) | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.putaway_preview
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 请指定收货单或单据。
