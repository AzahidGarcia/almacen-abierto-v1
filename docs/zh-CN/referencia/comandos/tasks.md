# 现场任务

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/tasks.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：5 · 查询：2

## 命令

### `task.assign`

把任务分配给某个人。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `task.assign` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `username` | 文本 | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/task.assign
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "username": "operador1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 任务已关闭。
- `not_found` (404): 找不到用户 "…"。

### `task.cancel`

取消一个未完成任务（不移动库存）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `task.cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/task.cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 任务已关闭。

### `task.claim`

你领取了一个任务：已分配给你。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `task.claim` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/task.claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `task.next`

给你下一个任务：你手上已有的，或按优先级和路线排在下一个的空闲任务，并直接分配给你。两个人绝不会拿到同一个任务（适合多名操作员同时作业）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `task.claim` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 是 |
| `kind` | 以下之一：`putaway`, `pick`, `count`, `replenish`, `move` | 否 |
| `workZone` | 文本 (最多 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/task.next
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `task.release`

你释放一个任务，让其他人领取。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `task.release` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/task.release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

## 查询（只读）

### `view.my_tasks`

分配给你或你可以领取的任务，按行走路线排序。

只读。权限：`view.my_tasks`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 是 |
| `kind` | 以下之一：`putaway`, `pick`, `count`, `replenish`, `move` | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.my_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.tasks`

某仓库的任务。

只读。权限：`view.tasks`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 | 是 |  |
| `kind` | 以下之一：`putaway`, `pick`, `count`, `replenish`, `move` | 否 |  |
| `status` | 以下之一：`open`, `assigned`, `in_progress`, `done`, `cancelled`, `active` | 否 | `"active"` |
| `groupId` | 文本 (格式 uuid) | 否 |  |
| `limit` | 整数 (≤ 2000) | 否 | `300` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
