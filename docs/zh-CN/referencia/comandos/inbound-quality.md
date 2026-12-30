# 入库质检

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/inbound-quality.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：2 · 查询：1

## 命令

### `receipt.inspection_decide`

质检对冻结货物的结论：合格、不合格或部分合格。不合格的转为破损或退供应商。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.inspection_decide` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `inspectionId` | 文本 (格式 uuid) | 否 |
| `inspectionNumber` | 文本 (最多 32 个字符) | 否 |
| `result` | 以下之一：`approved`, `rejected`, `partial` | 是 |
| `acceptedQty` | 数字 (≥ 0) | 否 |
| `rejectedQty` | 数字 (≥ 0) | 否 |
| `disposition` | 以下之一：`damaged`, `return_to_vendor` | 否 |
| `note` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.inspection_decide
Content-Type: application/json

{
  "input": {
    "result": "approved"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 检验单 … 已有结论（…）。
- `invalid` (422): 部分合格的结论中，合格 + 不合格必须等于 …，且两者都不能为零。
- `invalid` (422): 请指定不合格品的处理方式：破损或退供应商。
- `invalid` (422): 请在备注里说明不合格的原因。

### `receipt.return_to_vendor`

把质检不合格的货移出仓库，退还给供应商。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `receipt.return_to_vendor` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `inspectionId` | 文本 (格式 uuid) | 否 |
| `inspectionNumber` | 文本 (最多 32 个字符) | 否 |
| `note` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/receipt.return_to_vendor
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 检验单 … 没有要退供应商的货。
- `conflict` (409): 不合格品已退回。

## 查询（只读）

### `view.inspections`

入库质检。

只读。权限：`view.inspections`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 | 是 |  |
| `status` | 以下之一：`pending`, `approved`, `rejected`, `partial`, `cancelled`, `all` | 否 | `"pending"` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.inspections
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
