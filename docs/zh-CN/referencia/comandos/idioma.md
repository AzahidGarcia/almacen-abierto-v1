# idioma

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/idioma.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：2 · 查询：0

## 命令

### `me.set_language`

把你的语言保存在你的账户中：在任何设备（网页或扫描枪）上都会使用。null = 使用平台语言。如果管理员已为你设定，则不能更改。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `me.set_language` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `idioma` | 以下之一：`es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` 或 空（null） | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/me.set_language
Content-Type: application/json

{
  "input": {
    "idioma": "es-MX"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 仅限人员。
- `forbidden` (403): 管理员已设定你的语言：如需更改，请联系管理员。

### `user.set_language`

设定某个人的语言（null = 跟随平台语言）。bloquear = true 时，本人不能再更改。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `user.set_language` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `username` | 文本 (至少 1 个字符) | 是 |  |
| `idioma` | 以下之一：`es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` 或 空（null） | 是 |  |
| `bloquear` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/user.set_language
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "idioma": "es-MX"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到用户 "…"。
