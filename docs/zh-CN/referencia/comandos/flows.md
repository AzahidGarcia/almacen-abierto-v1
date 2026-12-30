# flows

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/flows.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：5 · 查询：5

## 命令

### `flow.publish`

发布扫码枪流程的一个版本：从那时起扫码枪在该仓库（或整个组织）使用它，并重新生成其文档。如果有提示，必须接受。可能需要审批（设置 flows.publish_requires_approval）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `flow.publish` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `flowId` | 文本 (2 到 60 个字符) | 是 |  |
| `version` | 整数 (≥ 1) 或 正好 "ultima" | 是 |  |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `aceptoAvisos` | 是/否 | 否 | `false` |
| `nota` | 文本 (最多 500 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/flow.publish
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "version": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到流程 … 的版本 …。
- `conflict` (409): 版本 … 已经发布。

### `flow.rehearse`

流程试运行：像扫码枪一样用测试数据走一遍，并在不保存的情况下测试目标命令（dryRun）。显示会看到哪些页面、服务器会如何回应。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `flow.validate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `flowId` | 文本 (2 到 60 个字符) | 是 |  |
| `definicion` | 任意 | 是 |  |
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `valores` | 对象 | 否 | `{}` |
| `taskId` | 文本 (格式 uuid) | 否 |  |
| `setupId` | 文本 (格式 uuid) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/flow.rehearse
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null,
    "warehouseCode": "CEDIS"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该测试任务。

### `flow.rollback`

回退扫码枪流程：重新发布之前的某个版本（作为新版本），或不指定版本时撤下已发布的版本，扫码枪回到出厂流程（或组织的流程）。可能需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `flow.publish` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `flowId` | 文本 (2 到 60 个字符) | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `toVersion` | 整数 (≥ 1) | 否 |
| `motivo` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/flow.rollback
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "motivo": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到流程 … 的版本 …。

### `flow.save_draft`

把扫码枪流程保存为草稿（新版本）。有错误时不保存；警告会记录下来，供发布时核查。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `flow.edit` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `flowId` | 文本 (2 到 60 个字符) | 是 |
| `definicion` | 任意 | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `baseVersion` | 整数 (≥ 0) | 否 |
| `nota` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/flow.save_draft
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

### `flow.validate`

保存前检查扫码枪流程：命令字段、无法到达的步骤、类型、实物扫描、步骤数、规则和冲突。返回问题和流程图。不保存任何内容。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `flow.validate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `flowId` | 文本 (2 到 60 个字符) | 是 |
| `definicion` | 任意 | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `baseVersion` | 整数 (≥ 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/flow.validate
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

## 查询（只读）

### `view.flow_catalog`

流程设计器可以使用的内容：可从扫码枪调用的命令及其字段、可作为起点的出厂流程，以及自定义规则及其挂接点。

只读。权限：`view.flows`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.flow_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.flow_doc`

扫码枪当前运行流程（组织或仓库）的文档：页面、说明和用同一引擎生成的 Mermaid 图。

只读。权限：`view.flows`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `flowId` | 文本 (2 到 60 个字符) | 是 |
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.flow_doc
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到流程 …。

### `view.flow_versions`

扫码枪流程在某个层级（组织或仓库）的版本历史：状态、操作人和时间、备注和警告。

只读。权限：`view.flows`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `flowId` | 文本 (2 到 60 个字符) | 是 |
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.flow_versions
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

### `view.flows`

供设计器使用的扫码枪流程：每个的来源（出厂、组织或仓库）、已发布版本、是否有更新的草稿以及可编辑的定义。

只读。权限：`view.flows`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.flows
Content-Type: application/json

{
  "input": {}
}
```

### `view.rf_flows`

你可用的 RF 页面：你所在仓库或组织已发布的设计；没有的话，就用出厂设计及其在"个性化设置"中的变体。

只读。权限：`me.view`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rf_flows
Content-Type: application/json

{
  "input": {}
}
```
