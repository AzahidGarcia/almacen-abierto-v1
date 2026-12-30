# command-designs

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/command-designs.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：7 · 查询：3

## 命令

### `command_text.publish`

更改应用中某个命令显示给人看的名称、描述或帮助（仅文本，不能有 HTML 或链接）。命令名和它的作用不变。每次更改都是一个新版本。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `command_text.publish` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `command` | 文本 (3 到 80 个字符) | 是 |
| `texto` | 任意 | 是 |
| `nota` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/command_text.publish
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "texto": null
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到命令 "…"。

### `command_text.rollback`

回退某命令的文本：回到之前的版本，或不指定版本时回到出厂文本。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `command_text.publish` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `command` | 文本 (3 到 80 个字符) | 是 |
| `toVersion` | 整数 (≥ 1) | 否 |
| `motivo` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/command_text.rollback
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "motivo": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到 … 文本的版本 …。

### `macro.publish`

发布组合命令（宏）的一个版本：从那时起可以用 macro.run 运行。如果有提示，必须接受。可能需要审批（flows.publish_requires_approval）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `macro.publish` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (模式 `^[a-z][a-z0-9_]{2,40}$`) | 是 |  |
| `version` | 整数 (≥ 1) 或 正好 "ultima" | 是 |  |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `aceptoAvisos` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/macro.publish
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到宏 … 的版本 …。
- `conflict` (409): 版本 … 已经发布。
- `invalid` (422): 发布前请检查以下提示：…

### `macro.rollback`

回退组合命令（宏）：重新发布之前的某个版本，或不指定版本时将其下架（不能再运行）。可能需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `macro.publish` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (模式 `^[a-z][a-z0-9_]{2,40}$`) | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `toVersion` | 整数 (≥ 1) | 否 |
| `motivo` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/macro.rollback
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "motivo": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到宏 … 的版本 …。

### `macro.run`

运行一个已发布的组合命令（宏）：在同一个事务里按顺序调用其步骤（一步失败，什么都不会只做一半）。每一步都检查运行者的权限。试运行（dryRun）时不保存任何内容。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `macro.run` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (模式 `^[a-z][a-z0-9_]{2,40}$`) | 是 |  |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `params` | 对象 | 否 | `{}` |

最小示例（仅必填字段）：

```http
POST /api/commands/macro.run
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到编码为 … 的已发布宏。
- `invalid` (422): 缺少数据“…”。
- `invalid` (422): “…”必须是 …。
- `invalid` (422): 第 … 步（…）：…

### `macro.save_draft`

把组合命令（宏）保存为草稿，作为新版本。有错误时不保存。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `macro.edit` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (模式 `^[a-z][a-z0-9_]{2,40}$`) | 是 |
| `definicion` | 任意 | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `nota` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/macro.save_draft
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

### `macro.validate`

检查组合命令（宏）而不保存：每一步都必须是可串联的现有命令，能收到必填数据，类型一致。并说明运行它的人需要哪些权限。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `macro.edit` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (模式 `^[a-z][a-z0-9_]{2,40}$`) | 是 |
| `definicion` | 任意 | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/macro.validate
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

## 查询（只读）

### `view.command_texts`

命令的自定义名称、描述和帮助（组织在页面上修改过的），含版本。

只读。权限：`me.view`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.command_texts
Content-Type: application/json

{
  "input": {}
}
```

### `view.macro_versions`

组合命令（宏）的版本历史。

只读。权限：`view.flows`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (3 到 41 个字符) | 是 |
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.macro_versions
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `view.macros`

组合命令（宏）：已发布版本、最新草稿、定义、需要的参数以及运行者需要的权限。

只读。权限：`view.flows`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.macros
Content-Type: application/json

{
  "input": {}
}
```
