# 人效管理

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/labor.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：6 · 查询：4

## 命令

### `labor.indirect_log`

主管为某人登记有开始和结束时间的间接工时（例如没人打卡的班前会）。不能与同一人的其他记录重叠。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `labor.indirect_log` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `username` | 文本 (至少 1 个字符) | 是 |
| `reason` | 文本 (1 到 40 个字符) | 是 |
| `startedAt` | 文本 (格式 date-time) | 是 |
| `endedAt` | 文本 (格式 date-time) | 是 |
| `note` | 文本 (最多 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/labor.indirect_log
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "username": "operador1",
    "reason": "Nota de ejemplo",
    "startedAt": "2026-01-15T08:00:00Z",
    "endedAt": "2026-01-15T08:00:00Z"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 结束时间必须晚于开始时间。
- `invalid` (422): 不能登记未来的工时。
- `not_found` (404): 找不到用户 "…"。
- `conflict` (409): 与 … 的另一段间接工时重叠（…）。

### `labor.indirect_start`

开始记录间接工时（开会、清洁、等待……）并注明原因。一直保持打开，直到你结束。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `labor.indirect_start` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (1 到 40 个字符) | 是 |
| `note` | 文本 (最多 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/labor.indirect_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 间接工时由人来登记。
- `conflict` (409): 你已有进行中的间接工时（…，开始于 …）：请先结束它。

### `labor.indirect_stop`

结束你进行中的间接工时。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `labor.indirect_stop` | 否 | 否 | 否 | core |

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/commands/labor.indirect_stop
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 你没有进行中的间接工时。

### `labor.indirect_void`

作废一条录错的间接工时记录（不删除：标为作废并注明原因）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `labor.indirect_void` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/labor.indirect_void
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该间接工时记录。
- `conflict` (409): 这条记录已经作废。

### `labor.standard_archive`

取消某任务类型的现行工时标准（其任务变为"无标准"）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `labor.standard_archive` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `taskKind` | 文本 (模式 `^[a-z_]{2,40}$`) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/labor.standard_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到 "…" 的现行工时标准。
- `invalid` (422): 原因“…”不存在。请使用以下之一：…。

### `labor.standard_set`

设置某仓库某类任务的标准：每个任务固定秒数、每单位秒数和每个到访库位秒数。旧标准保留作为历史。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `labor.standard_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `taskKind` | 文本 (模式 `^[a-z_]{2,40}$`) | 是 |  |
| `fixedSeconds` | 数字 (≥ 0, ≤ 36000) | 是 |  |
| `perUnitSeconds` | 数字 (≥ 0, ≤ 3600) | 否 | `0` |
| `perLocationSeconds` | 数字 (≥ 0, ≤ 3600) | 否 | `0` |
| `note` | 文本 (最多 300 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/labor.standard_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "fixedSeconds": 1
  }
}
```

## 查询（只读）

### `view.labor_indirect`

某时段的间接工时记录，含原因和分钟数。

只读。权限：`view.labor_indirect`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `from` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |  |
| `to` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |  |
| `includeVoided` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.labor_indirect
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_performance`

每人每班绩效：挣得的标准工时与实际工作时间之比（%）、按原因的间接工时以及未登记时间。

只读。权限：`report.labor`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `from` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |
| `to` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |
| `username` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.labor_performance
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_standards`

某仓库当前（也可包括以前）的人效标准。

只读。权限：`view.labor_standards`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `includeHistory` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.labor_standards
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.my_labor`

你自己每个班次的绩效（每人只能看到自己的）。

只读。权限：`me.labor`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `from` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |
| `to` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.my_labor
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 此查询供人使用，不用于 API 密钥。
- `invalid` (422): 结束日期必须等于或晚于开始日期。
