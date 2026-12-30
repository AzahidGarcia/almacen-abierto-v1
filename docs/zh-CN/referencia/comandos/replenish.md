# 补货

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/replenish.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：5 · 查询：1

## 命令

### `replenish.confirm`

扫描目的地确认补货（或移库）任务。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `replenish.confirm` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/replenish.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这不是补货任务。
- `invalid` (422): 这不是任务的目标库位。
- `conflict` (409): 任务已没有待处理数量。

### `replenish.generate`

检查低于下限的拣货库位，并从存储区创建补货任务。已空的库位以紧急任务下发。会提示没有补货来源的库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `replenish.generate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/replenish.generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `replenish.rule_set`

设置某商品在拣货库位的最低量、最高量和（可选）每箱数量。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `replenish.rule_set` | 否 | 否 | 是，第 45 步：补货规则 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `minQty` | 数字 (≥ 0) | 是 |
| `maxQty` | 数字 (> 0) | 是 |
| `caseQty` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/replenish.rule_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "minQty": 1,
    "maxQty": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 最高量必须大于最低量。
- `invalid` (422): 箱子放不下：每箱数量大于库位的最高量。

### `replenish.short`

上报补货来源库位没有预期的货：移动实际有的，关闭任务，请求盘点来源库位，并为缺少的部分寻找其他来源。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `replenish.short` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `foundQty` | 数字 (≥ 0) | 是 |
| `reason` | 文本 (3 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/replenish.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这不是补货任务。
- `invalid` (422): 任务只要求 …：如果有更多，请正常确认。

### `replenish.urgent`

拣货库位的紧急补货（例如拣货时变空）：即使没低于下限也补到上限，任务以高优先级下发。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `replenish.urgent` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/replenish.urgent
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## 查询（只读）

### `view.replenish_rules`

补货规则及当前余额、任务中待处理的数量，以及是否低于下限。

只读。权限：`view.replenish_rules`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.replenish_rules
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
