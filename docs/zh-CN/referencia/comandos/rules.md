# 自定义规则

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/rules.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：6 · 查询：4

## 命令

### `rule.create`

创建自定义规则（保存为草稿）。条件和动作来自封闭的目录；保存时校验。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rule.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (2 到 60 个字符, 模式 `^[A-Za-z0-9_.-]+$`) | 是 |  |
| `name` | 文本 (1 到 120 个字符) | 是 |  |
| `description` | 文本 (最多 1000 个字符) | 否 |  |
| `hook` | 以下之一：`location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | 是 |  |
| `priority` | 整数 (≥ 1, ≤ 9999) | 否 | `100` |
| `onError` | 以下之一：`ignore`, `block` | 否 | `"ignore"` |
| `scope` | 对象 | 否 |  |
| `scope.kind` | 以下之一：`org`, `warehouse`, `owner`, `zone` | 是 |  |
| `scope.code` | 文本 (1 到 64 个字符) | 否 |  |
| `scope.warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `definition` | 任意 | 是 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/rule.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "hook": "location.validate",
    "definition": null
  }
}
```

### `rule.create_from_template`

用模板创建自定义规则（例如“化学品不能放在食品上方”）。保存为草稿，供核查和模拟。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rule.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `template` | 文本 (1 到 60 个字符) | 是 |
| `code` | 文本 (2 到 60 个字符, 模式 `^[A-Za-z0-9_.-]+$`) | 是 |
| `name` | 文本 (1 到 120 个字符) | 否 |
| `params` | 对象 | 否 |
| `scope` | 对象 | 否 |
| `scope.kind` | 以下之一：`org`, `warehouse`, `owner`, `zone` | 是 |
| `scope.code` | 文本 (1 到 64 个字符) | 否 |
| `scope.warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `priority` | 整数 (≥ 1, ≤ 9999) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/rule.create_from_template
Content-Type: application/json

{
  "input": {
    "template": "texto",
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到模板 "…"。

### `rule.revert`

一步把规则恢复到之前的版本。不删除任何内容：会保存一个与所选版本相同的新版本。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rule.revert` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (2 到 60 个字符, 模式 `^[A-Za-z0-9_.-]+$`) | 是 |
| `version` | 整数 (≥ 1) | 是 |
| `note` | 文本 (最多 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/rule.revert
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到规则 … 的版本 …。

### `rule.set_status`

更改规则状态：试用（只提示它会做什么）、启用、暂停、归档或退回草稿。启用会拦截的规则可能需要另一个人批准。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rule.set_status` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (2 到 60 个字符, 模式 `^[A-Za-z0-9_.-]+$`) | 是 |
| `status` | 以下之一：`draft`, `testing`, `active`, `paused`, `archived` | 是 |
| `note` | 文本 (最多 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/rule.set_status
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "status": "draft"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): … 状态的规则不能改为 …。

### `rule.simulate`

在不启用的情况下测试规则：对照手写的案例和/或真实数据（最近的移动、命令、收货、未完成订单或未完成任务）。告诉你会影响谁、会改变什么。最后全部撤销；不改变任何东西。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rule.simulate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (2 到 60 个字符, 模式 `^[A-Za-z0-9_.-]+$`) | 否 |  |
| `version` | 整数 (≥ 1) | 否 |  |
| `hook` | 以下之一：`location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | 否 |  |
| `definition` | 任意 | 否 |  |
| `scope` | 对象 | 否 |  |
| `scope.kind` | 以下之一：`org`, `warehouse`, `owner`, `zone` | 是 |  |
| `scope.code` | 文本 (1 到 64 个字符) | 否 |  |
| `scope.warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |
| `case` | 对象 | 否 |  |
| `sample` | 对象 | 否 |  |
| `sample.source` | 以下之一：`movements`, `commands`, `receipts`, `open_orders`, `tasks` | 否 |  |
| `sample.limit` | 整数 (≥ 1, ≤ 500) | 否 | `100` |
| `sample.warehouseCode` | 文本 (1 到 64 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/rule.simulate
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 请给出手写的案例、真实数据样本，或两者都给。
- `invalid` (422): 请指定样本所在的仓库（你的范围有限）。
- `invalid` (422): 案例使用了不存在的字段“…”。

### `rule.update`

修改一条自定义规则。每次修改都保存为新版本；旧版本保留，可以退回。如果规则已启用且会拦截，可能需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rule.update` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (2 到 60 个字符, 模式 `^[A-Za-z0-9_.-]+$`) | 是 |
| `name` | 文本 (1 到 120 个字符) | 否 |
| `description` | 文本 (最多 1000 个字符) | 否 |
| `priority` | 整数 (≥ 1, ≤ 9999) | 否 |
| `onError` | 以下之一：`ignore`, `block` | 否 |
| `scope` | 对象 | 否 |
| `scope.kind` | 以下之一：`org`, `warehouse`, `owner`, `zone` | 是 |
| `scope.code` | 文本 (1 到 64 个字符) | 否 |
| `scope.warehouseCode` | 文本 (1 到 64 个字符) | 否 |
| `definition` | 任意 | 否 |
| `note` | 文本 (最多 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/rule.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 规则已归档：要修改请先退回草稿。

## 查询（只读）

### `view.rule`

自定义规则详情：当前定义、版本和最近的动作。

只读。权限：`view.rule`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (2 到 60 个字符, 模式 `^[A-Za-z0-9_.-]+$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rule
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到规则 "…"。

### `view.rule_catalog`

规则语言目录：挂接点、字段及其运算符、动作和模板。供引导式编辑器使用。

只读。权限：`view.rule_catalog`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.rule_catalog
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 这个任务留给角色 …（自定义规则）。

### `view.rule_events`

自定义规则日志：提醒、拦截、试用中的规则本会做的操作、评估失败和录入的数据。

只读。权限：`view.rule_events`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (2 到 60 个字符, 模式 `^[A-Za-z0-9_.-]+$`) | 否 |  |
| `outcome` | 文本 (最多 40 个字符) | 否 |  |
| `limit` | 整数 (≥ 1, ≤ 500) | 否 | `100` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rule_events
Content-Type: application/json

{
  "input": {}
}
```

### `view.rules`

自定义规则及其状态、版本、适用范围和最近 7 天的执行情况。包括用代码编写的规则（只读）。

只读。权限：`view.rules`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `status` | 以下之一：`draft`, `testing`, `active`, `paused`, `archived` | 否 |
| `hook` | 以下之一：`location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rules
Content-Type: application/json

{
  "input": {}
}
```
