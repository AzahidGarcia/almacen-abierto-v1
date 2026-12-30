# 盘点

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/counts.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：11 · 查询：7

## 命令

### `count.apply_variances`

把计划中已核实的差异作为盘点调整应用（全部或指定的）。按数量或金额需要审批；超过第 2 级时由拥有 approval.high_value 权限的人批准。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.apply_variances` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `planId` | 文本 (格式 uuid) | 是 |
| `note` | 文本 (至少 3 个字符) | 是 |
| `resultIds` | 文本 (格式 uuid) 列表 | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/count.apply_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该计划已不是打开状态。
- `conflict` (409): 部分差异已不再待核实。

### `count.physical_start`

对整个仓库或部分库区开始全盘：每个库位（包括空的）一个任务，并冻结这些库位：在结束盘点之前，谁都不能移动那里的库存。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.physical_start` | 否 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `name` | 文本 (3 到 120 个字符) | 是 |  |
| `zoneCodes` | 文本 (1 到 64 个字符) 列表 | 否 |  |
| `blind` | 是/否 | 否 | `true` |
| `ignoreOpenTasks` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/count.physical_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 没有要盘点的库位。
- `conflict` (409): 其中部分库位已有一个未结束的全盘（"…"）。
- `conflict` (409): 这些库位上有未完成的作业（…）：冻结前请完成或取消，或用 ignoreOpenTasks 确认。

### `count.plan_cancel`

取消一个盘点计划：取消其未完成任务，丢弃未应用的差异并解冻。已应用的保留。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.plan_cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `planId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (5 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/count.plan_cancel
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该计划已不是打开状态。

### `count.plan_close`

关闭盘点计划（如果是全盘则解冻）。要求没有待决定的差异；未盘的库位只有在你确认后才会取消，并列入报告。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.plan_close` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `planId` | 文本 (格式 uuid) | 是 |  |
| `note` | 文本 (3 到 500 个字符) | 是 |  |
| `cancelUncounted` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/count.plan_close
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 还有 … 条差异需要应用或驳回才能关闭。
- `conflict` (409): 还有 … 个库位没盘（例如 …）。请盘点，或确认 cancelUncounted。

### `count.plan_create`

创建循环盘点计划（按库位、库区、商品或 ABC 类别），每个要盘的库位一个任务。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.plan_create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `name` | 文本 (3 到 120 个字符) | 是 |  |
| `by` | 以下之一：`locations`, `zone`, `items`, `abc` | 是 |  |
| `locationCodes` | 文本 (1 到 64 个字符) 列表 | 否 |  |
| `zoneCode` | 文本 (1 到 64 个字符) | 否 |  |
| `skus` | 文本 (1 到 64 个字符) 列表 | 否 |  |
| `abcClass` | 以下之一：`A`, `B`, `C` | 否 |  |
| `abcDays` | 整数 (≥ 7, ≤ 365) | 否 | `90` |
| `blind` | 是/否 | 否 | `true` |
| `includeEmpty` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/count.plan_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo",
    "by": "locations"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 请指定要盘的库位。
- `invalid` (422): 请指定库区。
- `invalid` (422): 请指定要盘的商品。
- `invalid` (422): 请指定 ABC 类别。
- `invalid` (422): 没有符合条件的库位。

### `count.program_generate`

生成仓库启用计划的当日盘点：按 ABC 类别已到盘点日期的商品。当天已生成的不会重复。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.program_generate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `date` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/count.program_generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 该仓库没有启用的盘点计划：请用 count.program_set 设置一个。

### `count.program_set`

设置仓库的 ABC 循环盘点计划：每个类别隔多少天盘一次，每天最多盘多少个库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.program_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `name` | 文本 (3 到 80 个字符) | 是 |  |
| `aDays` | 整数 (≥ 1, ≤ 366) | 否 | `30` |
| `bDays` | 整数 (≥ 1, ≤ 366) | 否 | `90` |
| `cDays` | 整数 (≥ 1, ≤ 366) | 否 | `180` |
| `abcWindowDays` | 整数 (≥ 7, ≤ 365) | 否 | `90` |
| `maxLocationsPerDay` | 整数 (> 0) 或 空（null） | 否 | `null` |
| `blind` | 是/否 | 否 | `true` |
| `active` | 是/否 | 否 | `true` |

最小示例（仅必填字段）：

```http
POST /api/commands/count.program_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): A 类比 B 类盘得勤，B 类比 C 类盘得勤（天数 A ≤ B ≤ C）。

### `count.reject_variances`

驳回差异（系统数量保持不变），例如在别处找到了货物。可选择对这些库位再盘一次。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.reject_variances` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `planId` | 文本 (格式 uuid) | 是 |  |
| `resultIds` | 文本 (格式 uuid) 列表 (最少 1) | 是 |  |
| `note` | 文本 (5 到 500 个字符) | 是 |  |
| `recount` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/count.reject_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resultIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "note": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该计划已不是打开状态。
- `conflict` (409): 部分差异已不再待核实。

### `count.scan_triggers`

查找最近几小时内需要盘点的事件：拣货后变空或归零的库位、低于最低量的拣货库位，以及拣货缺货的零散盘点。设计为每小时运行一次。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.scan_triggers` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `lookbackHours` | 整数 (≥ 1, ≤ 168) | 否 | `24` |

最小示例（仅必填字段）：

```http
POST /api/commands/count.scan_triggers
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `count.submit`

登记在某库位盘到的数量。如果差异超过容差（数量或金额），会要求由另一个人复盘。在明盘中会返回系统数量。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.submit` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `lines` | 对象数组 列表 (最多 500) | 是 |
| `lines[].sku` | 文本 (1 到 64 个字符) | 是 |
| `lines[].lotCode` | 文本 (1 到 64 个字符) | 否 |
| `lines[].qty` | 数字 (≥ 0) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/count.submit
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 这不是盘点任务。
- `forbidden` (403): 这个库位的初盘是你做的：复盘须由其他人来做。
- `conflict` (409): 这个任务所属的计划已关闭。
- `invalid` (422): … 按批次管理：请按批次盘点。

### `count.trigger`

由事件触发某库位的盘点（拣货时为空、余额为零、低于下限、拣货差异或按需）。如果那里已有未完成的盘点，不会重复创建。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `count.trigger` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `event` | 以下之一：`empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | 否 | `"manual"` |
| `note` | 文本 (最多 500 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/count.trigger
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## 查询（只读）

### `view.abc`

按拣货件数对商品做 ABC 分类。

只读。权限：`view.abc`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `days` | 整数 (≥ 7, ≤ 365) | 否 | `90` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.abc
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_accuracy`

库存准确率（IRA）：盘点准确的行数占盘点行数的比例，以及按件数和金额的准确率，可按仓库、库区或盘点人查看。

只读。权限：`view.count_accuracy`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `days` | 整数 (≥ 1, ≤ 366) | 否 | `30` |
| `groupBy` | 以下之一：`warehouse`, `zone`, `counter` | 否 | `"zone"` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.count_accuracy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_calendar`

盘点计划日历：每个商品的 ABC 类别、上次盘点、下次日期，以及是否已到期。

只读。权限：`view.count_calendar`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `programName` | 文本 | 否 |
| `date` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.count_calendar
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_plans`

盘点计划及其进度、差异，以及是否冻结库位。

只读。权限：`view.count_plans`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `status` | 以下之一：`open`, `closed`, `cancelled` | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.count_plans
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_results`

盘点计划的结果。

只读。权限：`view.count_results`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `planId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.count_results
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.count_review`

仓库中待审批的盘点差异及其金额。

只读。权限：`view.count_review`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.count_review
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_task`

盘点任务中要盘的内容。如果不是盲盘，还会显示系统数量。

只读。权限：`count.submit`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.count_task
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该盘点任务。
