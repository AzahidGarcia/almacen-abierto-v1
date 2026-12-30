# observabilidad

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/observabilidad.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：1 · 查询：2

## 命令

### `error.resolve`

把一组错误标为已解决，并附备注。如果错误再次发生，该组会自动重新打开。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `support.resolve` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `fingerprint` | 文本 (模式 `^[0-9a-f]{8,64}$`) | 是 |
| `note` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/error.resolve
Content-Type: application/json

{
  "input": {
    "fingerprint": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到这个错误组。
- `invalid` (422): 该分组已经解决。

## 查询（只读）

### `view.errors`

按指纹分组的近期错误（同一错误、同一位置）：次数、首次和最近一次、示例追踪码、命令或页面、用户和消息。

只读。权限：`support.view`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `level` | 以下之一：`error`, `aviso`, `todos` | 否 | `"error"` |
| `source` | 以下之一：`servidor`, `worker`, `web`, `pistola`, `gateway` | 否 |  |
| `includeResolved` | 是/否 | 否 | `false` |
| `search` | 文本 (最多 100 个字符) | 否 |  |
| `sinceHours` | 整数 (≥ 1, ≤ 2160) | 否 | `168` |
| `limit` | 整数 (≥ 1, ≤ 500) | 否 | `100` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.errors
Content-Type: application/json

{
  "input": {}
}
```

### `view.trace`

某个追踪码的全部信息：命令、故障、事件、后台任务和错误，以及各步骤的计时。接受完整追踪码或其前 8 个字符。

只读。权限：`support.view`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `traceId` | 文本 (模式 `^[0-9a-f]{8,32}$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.trace
Content-Type: application/json

{
  "input": {
    "traceId": "texto"
  }
}
```
