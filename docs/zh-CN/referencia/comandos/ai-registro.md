# ai-registro

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/ai-registro.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：2 · 查询：2

## 命令

### `chat.request_approval`

把助手的提议转成申请，由另一个人批准（生产环境中 ai.prod_confirmation = “aprobacion”）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `ai.propose` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `proposalId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/chat.request_approval
Content-Type: application/json

{
  "input": {
    "proposalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到这个提议（或它不是你的）。
- `invalid` (422): 这个提议试运行失败：无法申请审批。
- `invalid` (422): 提议已过期（有效期 30 分钟）。请重新要。
- `conflict` (409): 这个提议已确认。
- `invalid` (422): 命令 … 已不存在。
- `forbidden` (403): 你没有 "…" 权限。
- `conflict` (409): 这个提议已有一个待处理的申请。

### `me.set_ai_provider`

为助手选择你的 AI 提供方和模型（仅在组织允许时）。留空 = 使用组织的。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `me.set_ai_provider` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `provider` | 以下之一：`anthropic`, `openai-compatible`, `simulado` 或 空（null） | 否 | `null` |
| `model` | 文本 (1 到 120 个字符) 或 空（null） | 否 | `null` |

最小示例（仅必填字段）：

```http
POST /api/commands/me.set_ai_provider
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 仅限人员。
- `forbidden` (403): 你的组织不允许每个人自选 AI 服务商（ai.allow_user_choice）。

## 查询（只读）

### `view.ai_chat_log`

助手日志：问题、使用的工具、提议、确认、结果和拦截（服务器阻止的操作）。没有审计权限时只能看到你自己的。

只读。权限：`view.ai_chat_log`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `sessionId` | 文本 (格式 uuid) | 否 |  |
| `username` | 文本 | 否 |  |
| `kind` | 以下之一：`turno`, `propuesta`, `confirmacion`, `plan_escenarios`, `corrida_escenarios`, `bloqueo` | 否 |  |
| `limit` | 整数 (≥ 1, ≤ 500) | 否 | `100` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.ai_chat_log
Content-Type: application/json

{
  "input": {}
}
```

### `view.my_command_failures`

你自己最近 7 天失败的命令（不含输入：可能包含敏感数据）。带 traceId 时，只显示该追踪码的命令。

只读。权限：`me.view`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `traceId` | 文本 (模式 `^[0-9a-f]{8,32}$`) | 否 |  |
| `limit` | 整数 (≥ 1, ≤ 50) | 否 | `20` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.my_command_failures
Content-Type: application/json

{
  "input": {}
}
```
