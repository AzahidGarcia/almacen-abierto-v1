# 自定义视图

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/view-prefs.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：2 · 查询：1

## 命令

### `view_pref.archive`

归档一个已保存的视图（不再显示；不删除）。角色的视图只能由管理员归档。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `me.view_pref` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/view_pref.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该视图。

### `view_pref.save`

保存（或更新）表格的一个有名称的视图：可见列及其顺序、筛选、搜索和排序。带 roleCode 时为角色保存（仅管理员）；带 isDefault 时设为进入时打开的视图。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `me.view_pref` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `id` | 文本 (格式 uuid) | 否 |  |
| `viewKey` | 文本 (模式 `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | 是 |  |
| `name` | 文本 (1 到 60 个字符) | 是 |  |
| `config` | 对象 | 是 |  |
| `config.order` | 文本 (模式 `^[\p{L}\p{N}_ .-]{1,64}$`) 列表 (最多 80) | 否 | `[]` |
| `config.hidden` | 文本 (模式 `^[\p{L}\p{N}_ .-]{1,64}$`) 列表 (最多 80) | 否 | `[]` |
| `config.filters` | 对象 | 否 | `{}` |
| `config.search` | 文本 (最多 100 个字符) | 否 | `""` |
| `config.sort` | 对象 或 空（null） | 否 | `null` |
| `isDefault` | 是/否 | 否 | `false` |
| `roleCode` | 文本 (1 到 40 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/view_pref.save
Content-Type: application/json

{
  "input": {
    "viewKey": "texto",
    "name": "Nombre de ejemplo",
    "config": {}
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 只有管理员能按角色固定视图。
- `not_found` (404): 找不到角色 "…"。
- `not_found` (404): 找不到该视图。
- `invalid` (422): 视图不能转到另一张表：请另存为新视图。
- `invalid` (422): 这是个人视图：请另存为角色的新视图。
- `conflict` (409): 这张表已有名为 "…" 的视图。请换个名称，或修改已有的那个。
- `invalid` (422): 每张表最多 … 个视图。请归档一些不再用的。

## 查询（只读）

### `view.view_prefs`

你在应用各表格中保存的视图（列、筛选、排序）以及你的角色的视图，并标明每张表默认打开哪个。

只读。权限：`me.view`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `viewKey` | 文本 (模式 `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.view_prefs
Content-Type: application/json

{
  "input": {}
}
```
