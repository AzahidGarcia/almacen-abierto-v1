# 已保存的报表

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/reports.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：2 · 查询：3

## 命令

### `report.archive`

归档一个已保存的报表（不再显示；不删除）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `report.archive` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/report.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该报表。
- `forbidden` (403): 只有报表创建者或管理员能归档它。

### `report.save`

保存（或更新）一个有名称的自助报表，并共享给角色。保存前会按允许列表校验。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `report.save` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `id` | 文本 (格式 uuid) | 否 |  |
| `name` | 文本 (1 到 80 个字符) | 是 |  |
| `description` | 文本 (最多 300 个字符) | 否 |  |
| `definition` | 对象 | 是 |  |
| `definition.source` | 文本 (最多 40 个字符) | 是 |  |
| `definition.columns` | 文本 (最多 80 个字符) 列表 (最多 40) | 否 | `[]` |
| `definition.filters` | 对象数组 列表 (最多 20) | 否 | `[]` |
| `definition.filters[].column` | 文本 (最多 80 个字符) | 是 |  |
| `definition.filters[].op` | 以下之一：`eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | 是 |  |
| `definition.filters[].value` | 文本 或 数字 或 是/否 或 文本 或 数字 列表 (最多 200) | 否 |  |
| `definition.filters[].value2` | 文本 或 数字 | 否 |  |
| `definition.groupBy` | 文本 (最多 80 个字符) 列表 (最多 10) | 否 | `[]` |
| `definition.aggregates` | 对象数组 列表 (最多 10) | 否 | `[]` |
| `definition.aggregates[].column` | 文本 (最多 80 个字符) | 是 |  |
| `definition.aggregates[].fn` | 以下之一：`count`, `sum`, `avg`, `min`, `max` | 是 |  |
| `definition.sort` | 对象数组 列表 (最多 5) | 否 | `[]` |
| `definition.sort[].column` | 文本 (最多 80 个字符) | 是 |  |
| `definition.sort[].dir` | 以下之一：`asc`, `desc` | 否 | `"asc"` |
| `definition.limit` | 整数 (≥ 1, ≤ 200000) | 否 |  |
| `sharedRoles` | 文本 列表 (最多 30) | 否 | `[]` |

最小示例（仅必填字段）：

```http
POST /api/commands/report.save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "definition": {
      "source": "texto"
    }
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到角色 …。
- `not_found` (404): 找不到该报表。
- `forbidden` (403): 只有报表创建者能修改它。请另存为其他名称，保留你自己的版本。

## 查询（只读）

### `report.run`

运行一个自助报表（已保存或临时的）并返回结果行。只读，有行数和时间限制。

只读。权限：`report.run`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `reportId` | 文本 (格式 uuid) | 否 |  |
| `definition` | 对象 | 否 |  |
| `definition.source` | 文本 (最多 40 个字符) | 是 |  |
| `definition.columns` | 文本 (最多 80 个字符) 列表 (最多 40) | 否 | `[]` |
| `definition.filters` | 对象数组 列表 (最多 20) | 否 | `[]` |
| `definition.filters[].column` | 文本 (最多 80 个字符) | 是 |  |
| `definition.filters[].op` | 以下之一：`eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | 是 |  |
| `definition.filters[].value` | 文本 或 数字 或 是/否 或 文本 或 数字 列表 (最多 200) | 否 |  |
| `definition.filters[].value2` | 文本 或 数字 | 否 |  |
| `definition.groupBy` | 文本 (最多 80 个字符) 列表 (最多 10) | 否 | `[]` |
| `definition.aggregates` | 对象数组 列表 (最多 10) | 否 | `[]` |
| `definition.aggregates[].column` | 文本 (最多 80 个字符) | 是 |  |
| `definition.aggregates[].fn` | 以下之一：`count`, `sum`, `avg`, `min`, `max` | 是 |  |
| `definition.sort` | 对象数组 列表 (最多 5) | 否 | `[]` |
| `definition.sort[].column` | 文本 (最多 80 个字符) | 是 |  |
| `definition.sort[].dir` | 以下之一：`asc`, `desc` | 否 | `"asc"` |
| `definition.limit` | 整数 (≥ 1, ≤ 200000) | 否 |  |
| `limit` | 整数 (≥ 1, ≤ 200000) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/queries/report.run
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 新建报表需要 "report.save" 权限。你可以运行别人共享给你的报表。
- `invalid` (422): 请指定 reportId 或 definition。

### `view.report_sources`

自助报表的数据源及其列（包括自定义字段）、筛选运算符和合计。

只读。权限：`report.run`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.report_sources
Content-Type: application/json

{
  "input": {}
}
```

### `view.reports`

你可以用的已保存报表：你自己的和共享给你的角色的。

只读。权限：`report.run`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.reports
Content-Type: application/json

{
  "input": {}
}
```
