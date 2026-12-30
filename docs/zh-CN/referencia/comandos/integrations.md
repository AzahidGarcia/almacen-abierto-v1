# 集成、EDI 与 webhook

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/integrations.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：8 · 查询：7

## 命令

### `endpoint.archive`

停用一个外部系统：不再接受它的消息。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `endpoint.archive` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/endpoint.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到端点 "…"。
- `not_found` (404): 找不到命令 "…"。
- `forbidden` (403): “…”是破坏性命令，不能由集成触发。

### `endpoint.create`

登记一个收发消息的外部系统（ERP、网店、EDI 伙伴）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `endpoint.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (1 到 64 个字符) | 是 |  |
| `name` | 文本 (1 到 120 个字符) | 是 |  |
| `secretEnv` | 文本 (模式 `^[A-Z][A-Z0-9_]{2,63}$`) | 否 |  |
| `requireSignature` | 是/否 | 否 | `true` |
| `apiKeyName` | 文本 | 否 |  |
| `x12SenderId` | 文本 (最多 15 个字符) | 否 |  |
| `x12ReceiverId` | 文本 (最多 15 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/endpoint.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 如果需要签名，请指明保存密钥的环境变量（secretEnv）。
- `not_found` (404): 找不到 API 密钥 "…"。

### `integration.reprocess`

用当前生效的映射重新处理一条失败的消息（例如在修正映射或为商品建档之后）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `integration.reprocess` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `inboxId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/integration.reprocess
Content-Type: application/json

{
  "input": {
    "inboxId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该消息。
- `conflict` (409): 该消息状态为 …；只能重新处理被拒绝或待核查的消息。

### `inventory.publish_snapshot`

按商品发布可用库存（事件 inventory.snapshot；在 X12 中为 846）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `inventory.publish_snapshot` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/inventory.publish_snapshot
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.install_x12_defaults`

安装现成的 EDI 940（出库订单）和 943（到货通知）映射。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `mapping.install_x12_defaults` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `endpointCode` | 文本 (1 到 64 个字符) | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/mapping.install_x12_defaults
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.publish`

发布某消息类型到命令的映射的新版本。旧版本会保留。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `mapping.publish` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `endpointCode` | 文本 (1 到 64 个字符) | 是 |  |
| `messageType` | 文本 (模式 `^[a-z0-9_.-]+@[0-9]+$`) | 是 |  |
| `targetCommand` | 文本 (1 到 64 个字符) | 是 |  |
| `mapping` | 对象 | 是 |  |
| `mapping.fields` | 对象 | 否 | `{}` |
| `mapping.arrays` | 对象 | 否 | `{}` |

最小示例（仅必填字段）：

```http
POST /api/commands/mapping.publish
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "targetCommand": "texto",
    "mapping": {}
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到端点 "…"。

### `webhook.deactivate`

停止发送某个订阅的通知。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `webhook.deactivate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/webhook.deactivate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该订阅。

### `webhook.subscribe`

发生某件事时通知外部系统（例如 order.shipped）。通知带签名。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `webhook.subscribe` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `endpointCode` | 文本 (1 到 64 个字符) | 是 |  |
| `url` | 文本 (格式 uri) | 是 |  |
| `eventTypes` | 文本 (至少 1 个字符) 列表 (最少 1, 最多 30) | 是 |  |
| `format` | 以下之一：`json`, `x12` | 否 | `"json"` |
| `x12Set` | 以下之一：`846`, `856`, `944`, `945` | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/webhook.subscribe
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "url": "https://ejemplo.com/aviso",
    "eventTypes": [
      "texto"
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): X12 需指明要发送的单据（944、945、856 或 846）。
- `not_found` (404): 找不到端点 "…"。
- `invalid` (422): 该端点需要一个密钥（secretEnv）来给通知签名。

## 查询（只读）

### `mapping.test`

用一条示例消息测试映射，并显示命令会收到的输入。不保存任何内容。

只读。权限：`mapping.publish`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `messageType` | 文本 | 是 |  |
| `mapping` | 对象 | 是 |  |
| `mapping.fields` | 对象 | 否 | `{}` |
| `mapping.arrays` | 对象 | 否 | `{}` |
| `sample` | 文本 (最多 5242880 个字符) | 是 |  |
| `contentType` | 文本 | 否 | `"application/json"` |

最小示例（仅必填字段）：

```http
POST /api/queries/mapping.test
Content-Type: application/json

{
  "input": {
    "messageType": "texto",
    "mapping": {},
    "sample": "texto"
  }
}
```

### `view.endpoints`

已登记的外部系统。

只读。权限：`view.endpoints`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.endpoints
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox`

已接收的消息及其状态，用于查看和重新处理。

只读。权限：`view.inbox`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `status` | 以下之一：`received`, `validated`, `executed`, `rejected`, `needs_review`, `pending_approval` | 否 |  |
| `limit` | 整数 (≤ 1000) | 否 | `200` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.inbox
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox_message`

消息详情：原始内容、转换后的输入和结果。

只读。权限：`view.inbox_message`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.inbox_message
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该消息。

### `view.mapping_diff`

映射两个版本之间的差异：哪些字段新增、删除或变更。

只读。权限：`view.mapping_diff`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `endpointCode` | 文本 | 是 |
| `messageType` | 文本 | 是 |
| `from` | 整数 (> 0) | 是 |
| `to` | 整数 (> 0) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.mapping_diff
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "from": 1,
    "to": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 映射的两个版本中有一个找不到。

### `view.mappings`

按端点和消息类型列出已发布的映射。

只读。权限：`view.mappings`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `endpointCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.mappings
Content-Type: application/json

{
  "input": {}
}
```

### `view.webhooks`

通知订阅及其最近的投递记录。

只读。权限：`view.webhooks`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.webhooks
Content-Type: application/json

{
  "input": {}
}
```
