# 无障碍

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/accessibility.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：1 · 查询：1

## 命令

### `me.set_accessibility`

保存你的无障碍偏好（对比度、字体、声音、振动、语音和会话提醒）。只改变你屏幕的显示和声音。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `me.set_accessibility` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `prefs` | 对象 | 是 |  |
| `prefs.contrast` | 以下之一：`normal`, `alto`, `alto-oscuro` | 否 |  |
| `prefs.textScale` | 数字 (≥ 1, ≤ 2) | 否 |  |
| `prefs.reduceMotion` | 是/否 | 否 |  |
| `prefs.sound` | 是/否 | 否 |  |
| `prefs.soundVolume` | 数字 (≥ 0.1, ≤ 1) | 否 |  |
| `prefs.vibration` | 是/否 | 否 |  |
| `prefs.voice` | 是/否 | 否 |  |
| `prefs.voiceConfirm` | 是/否 | 否 |  |
| `prefs.voiceRate` | 数字 (≥ 0.5, ≤ 2) | 否 |  |
| `prefs.sessionWarningMinutes` | 整数 (≥ 1, ≤ 120) | 否 |  |
| `replace` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/me.set_accessibility
Content-Type: application/json

{
  "input": {
    "prefs": {}
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 仅限人员。

## 查询（只读）

### `view.my_accessibility`

你的无障碍偏好以及你所在组织的会话时长。

只读。权限：`me.view`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.my_accessibility
Content-Type: application/json

{
  "input": {}
}
```
