# 3PL 计费

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/billing.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：2 · 查询：1

## 命令

### `billing.rate_set`

从某日起为 3PL 客户设置费率。旧费率不改变已计费的部分。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `billing.rate_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `ownerCode` | 文本 (1 到 64 个字符) | 是 |  |
| `event` | 以下之一：`receive_unit`, `putaway_unit`, `pick_unit`, `ship_order`, `pack_container`, `storage_unit_day`, `return_unit`, `receive_pallet`, `receive_case`, `pick_line`, `vas_task`, `vas_unit`, `kit_unit`, `rma_received`, `rtv_order`, `disposal_unit` | 是 |  |
| `rate` | 数字 (≥ 0) | 是 |  |
| `currency` | 文本 (模式 `^[A-Z]{3}$`) | 否 | `"MXN"` |
| `validFrom` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/billing.rate_set
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "event": "receive_unit",
    "rate": 1
  }
}
```

### `billing.run`

计算某客户一个周期的费用。可以多次运行：已计费的不会重复。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `billing.run` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `ownerCode` | 文本 (1 到 64 个字符) | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `from` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |
| `to` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/billing.run
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 开始日期必须早于结束日期。

## 查询（只读）

### `view.billing`

某时段按客户和费用项目汇总的费用（用于开票或核对）。

只读。权限：`billing.run`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `from` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |
| `to` | 文本 (模式 `^\d{4}-\d{2}-\d{2}$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.billing
Content-Type: application/json

{
  "input": {
    "from": "texto",
    "to": "texto"
  }
}
```
