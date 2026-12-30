# 批量导入（Excel 和 CSV）

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/imports.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：5 · 查询：5

## 命令

### `import.apply`

应用一个已校验的批次。库存导入由另一个人批准。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `import.apply` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `batchId` | 文本 (格式 uuid) | 是 |  |
| `skipInvalid` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/import.apply
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该批次状态为 …；必须先通过校验。
- `conflict` (409): 有 … 行出错。请更正，或指定跳过。

### `import.column_map_save`

保存列映射（模板列 → 文件列）以便复用。每次修改都是新版本。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `import.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `name` | 文本 (1 到 80 个字符) | 是 |  |
| `command` | 文本 (1 到 64 个字符) | 是 |  |
| `mapping` | 对象 | 是 |  |
| `suggestedByAi` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/import.column_map_save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "command": "texto",
    "mapping": {}
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): “…”不能通过文件导入。
- `invalid` (422): … 的模板中没有这些列：…。

### `import.create`

用已转换好的行创建一个迁移批次，并送去试运行校验。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `import.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `command` | 文本 (1 到 64 个字符) | 是 |
| `inputs` | 对象数组 列表 (最少 1, 最多 100000) | 是 |
| `fileName` | 文本 (最多 200 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/import.create
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "inputs": [
      {}
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): “…”不能通过文件导入。
- `forbidden` (403): 你没有 "…" 的权限。

### `import.revert`

冲回一个已应用的导入批次，不删除任何东西：退回库存、归档商品或库位、取消订单。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `import.revert` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `batchId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/import.revert
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该批次状态为 …；只能冲回已应用的批次。
- `invalid` (422): “…”的批次不能自动冲回；请用常规命令更正。

### `inventory.load`

导入数据迁移的期初库存（只能在导入批次内）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.load` | 否 | 否 | 是，第 50 步：期初库存 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `expiryDate` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |  |
| `serial` | 文本 (1 到 64 个字符) | 否 |  |
| `status` | 以下之一：`available`, `quarantine`, `damaged`, `hold` | 否 | `"available"` |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.load
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 库存导入只能通过迁移批次进行，以便核查和冲回。
- `not_found` (404): 找不到该批次。

## 查询（只读）

### `view.import_batches`

数据迁移批次及其计数。

只读。权限：`import.create`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.import_batches
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_column_maps`

已保存的列映射（每个取最新版本）。

只读。权限：`import.create`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `command` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.import_column_maps
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_plan`

各模板的建议导入顺序及其列。

只读。权限：`import.create`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.import_plan
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_reconciliation`

库存导入的核对：文件内容与系统最终结果的对比，按商品和库位列出。

只读。权限：`import.create`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `batchId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.import_reconciliation
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该批次。
- `invalid` (422): 核对只适用于期初库存批次。

### `view.import_rows`

批次中的行，有错误时附上错误。

只读。权限：`import.create`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `batchId` | 文本 (格式 uuid) | 是 |  |
| `status` | 文本 | 否 |  |
| `limit` | 整数 (≤ 20000) | 否 | `1000` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.import_rows
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```
