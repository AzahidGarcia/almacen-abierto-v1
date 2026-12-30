# 系统管理：字段、角色和报表

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/admin.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：5 · 查询：5

## 命令

### `custom_field.archive`

归档一个自定义字段：不再要求填写，也不再显示。已有的值会保留，重新定义时会回来。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `custom_field.archive` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `entity` | 以下之一：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | 是 |
| `code` | 文本 (模式 `^[a-z][a-z0-9_]{0,39}$`) | 是 |
| `reason` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/custom_field.archive
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到 … 的有效字段 "…"。

### `custom_field.define`

创建或修改某个实体（商品、库位、订单……）的自定义字段：类型、是否必填和允许的值。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `custom_field.define` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `entity` | 以下之一：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | 是 |  |
| `code` | 文本 (模式 `^[a-z][a-z0-9_]{0,39}$`) | 是 |  |
| `label` | 文本 (1 到 80 个字符) | 是 |  |
| `dataType` | 以下之一：`text`, `number`, `date`, `list`, `boolean` | 是 |  |
| `required` | 是/否 | 否 | `false` |
| `options` | 文本 (1 到 80 个字符) 列表 (最多 200) | 否 | `[]` |
| `minValue` | 数字 | 否 |  |
| `maxValue` | 数字 | 否 |  |
| `maxLength` | 整数 (≥ 1, ≤ 2000) | 否 |  |
| `help` | 文本 (最多 300 个字符) | 否 |  |
| `sortOrder` | 整数 | 否 | `0` |

最小示例（仅必填字段）：

```http
POST /api/commands/custom_field.define
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "label": "texto",
    "dataType": "text"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 列表类型的字段需要填写允许值（options）。
- `invalid` (422): 只有列表类型的字段才有允许值。
- `invalid` (422): 列表中有重复的值。
- `invalid` (422): 最小值不能大于最大值。
- `conflict` (409): 字段 … 已有 … 个 … 类型的值：不能改为 …。请新建字段并归档这个。
- `conflict` (409): 有 … 条记录使用了 …：从列表中删除这些值之前请先修改它们。

### `custom_field.set_values`

录入或更正现有记录的自定义字段（例如某个 LPN 或订单行）。留空即删除该值，必填项除外。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `custom_field.set_values` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `entity` | 以下之一：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | 是 |
| `ref` | 对象 | 是 |
| `ref.entityId` | 文本 (格式 uuid) | 否 |
| `ref.sku` | 文本 | 否 |
| `ref.ownerCode` | 文本 | 否 |
| `ref.warehouseCode` | 文本 | 否 |
| `ref.code` | 文本 | 否 |
| `ref.kind` | 以下之一：`supplier`, `customer`, `carrier` | 否 |
| `ref.orderNumber` | 文本 | 否 |
| `ref.lineNo` | 整数 (> 0) | 否 |
| `ref.asnNumber` | 文本 | 否 |
| `ref.receiptNumber` | 文本 | 否 |
| `values` | 对象 | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/custom_field.set_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {},
    "values": {}
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 你没有发送任何值。

### `role.archive`

归档一个已没人使用的角色。仍有用户时不能归档。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `role.upsert` | 否 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 | 是 |
| `reason` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/role.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到角色 "…"。
- `conflict` (409): 该角色已归档。
- `forbidden` (403): 只有管理员能归档管理员角色。
- `conflict` (409): 仍有人使用该角色：…。请先更改这些用户的角色。

### `role.copy`

复制另一个角色的权限来新建角色，之后再调整（例如“夜班主管”）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `role.upsert` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `fromCode` | 文本 | 是 |
| `code` | 文本 (模式 `^[a-z0-9_-]+$`) | 是 |
| `name` | 文本 (1 到 80 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/role.copy
Content-Type: application/json

{
  "input": {
    "fromCode": "CODIGO-1",
    "code": "codigo-1",
    "name": "Nombre de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到角色 "…"。
- `conflict` (409): 已存在编码为 … 的角色。

## 查询（只读）

### `view.custom_field_check`

按字段定义测试一个值，不保存任何内容（用于页面和迁移模板）。

只读。权限：`view.custom_fields`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `entity` | 以下之一：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | 是 |
| `code` | 文本 (模式 `^[a-z][a-z0-9_]{0,39}$`) | 是 |
| `value` | 任意 | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.custom_field_check
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "value": null
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到字段 "…"。

### `view.custom_fields`

已定义的自定义字段，按实体列出，并显示有多少条记录有值。

只读。权限：`view.custom_fields`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `entity` | 以下之一：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | 否 |  |
| `includeArchived` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.custom_fields
Content-Type: application/json

{
  "input": {}
}
```

### `view.custom_values`

某条记录的自定义字段值。

只读。权限：`view.custom_fields`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `entity` | 以下之一：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | 是 |
| `ref` | 对象 | 是 |
| `ref.entityId` | 文本 (格式 uuid) | 否 |
| `ref.sku` | 文本 | 否 |
| `ref.ownerCode` | 文本 | 否 |
| `ref.warehouseCode` | 文本 | 否 |
| `ref.code` | 文本 | 否 |
| `ref.kind` | 以下之一：`supplier`, `customer`, `carrier` | 否 |
| `ref.orderNumber` | 文本 | 否 |
| `ref.lineNo` | 整数 (> 0) | 否 |
| `ref.asnNumber` | 文本 | 否 |
| `ref.receiptNumber` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.custom_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {}
  }
}
```

### `view.permission_catalog`

按流程分组的全部权限（命令和查询）及其说明，用于配置角色。

只读。权限：`view.roles`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.permission_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.role_users`

拥有某个角色的用户。

只读。权限：`view.roles`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.role_users
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```
