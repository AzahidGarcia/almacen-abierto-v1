# processes

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/processes.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：4 · 查询：2

## 命令

### `process.publish`

在某个仓库或整个组织发布系统流程的一个版本：从那时起读取有实际效果的阶段和触发条件，并重新生成其文档。如果有提示，必须接受。可能需要审批（设置 flows.publish_requires_approval）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `process.publish` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `processId` | 文本 | 是 |  |
| `version` | 整数 (≥ 1) 或 正好 "ultima" | 是 |  |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `aceptoAvisos` | 是/否 | 否 | `false` |
| `nota` | 文本 (最多 500 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/process.publish
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "version": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到流程 … 的版本 …。
- `conflict` (409): 版本 … 已经发布。

### `process.rollback`

回退系统流程：重新发布之前的某个版本（作为新版本），或不指定版本时撤下已发布的版本，流程回到出厂设置（或组织的设置）。可能需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `process.publish` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `processId` | 文本 | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `toVersion` | 整数 (≥ 1) | 否 |
| `motivo` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/process.rollback
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "motivo": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到流程 … 的版本 …。

### `process.save_draft`

把系统流程保存为草稿（新版本）。有错误时不保存；警告会记录下来，供发布时核查。草稿不会改变任何作业。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `process.edit` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `processId` | 文本 | 是 |
| `definicion` | 任意 | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `baseVersion` | 整数 (≥ 0) | 否 |
| `nota` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/process.save_draft
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

### `process.validate`

保存前检查系统流程（收货、上架、盘点、拣货和发运……）：必需阶段、顺序、命令和角色、条件、审批、触发条件、无消费方的事件，以及与设置和自定义规则的冲突。返回问题、流程图以及哪些有实际效果。不保存任何内容。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `process.validate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `processId` | 文本 | 是 |
| `definicion` | 任意 | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `baseVersion` | 整数 (≥ 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/process.validate
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

## 查询（只读）

### `view.process_versions`

系统流程在某个层级（组织或仓库）的版本历史：状态、操作人和时间、备注和警告。

只读。权限：`view.processes`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `processId` | 文本 (2 到 60 个字符) | 是 |
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.process_versions
Content-Type: application/json

{
  "input": {
    "processId": "texto"
  }
}
```

### `view.processes`

供设计器使用的系统流程：每个流程的来源（出厂、组织或仓库）、已发布版本、是否有更新的草稿、可编辑的定义、出厂目录（哪些必需、最低顺序、哪些有实际效果），以及带流程图的文档。

只读。权限：`view.processes`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.processes
Content-Type: application/json

{
  "input": {}
}
```
