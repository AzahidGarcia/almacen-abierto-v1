# 安全：用户、角色、密钥和审批

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/security.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：14 · 查询：8

## 命令

### `apikey.create`

创建一个最小权限的 API 密钥。密钥只显示一次。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `apikey.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `name` | 文本 (1 到 80 个字符) | 是 |  |
| `permissions` | 文本 列表 (最少 1) | 是 |  |
| `warehouseCode` | 文本 | 否 |  |
| `expiresInDays` | 整数 (≥ 1, ≤ 730) | 否 | `365` |

最小示例（仅必填字段）：

```http
POST /api/commands/apikey.create
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): API 密钥不能拥有全部权限：只列出需要的权限。

### `apikey.revoke`

立即吊销一个 API 密钥。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `apikey.revoke` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/apikey.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到这个 id 对应的有效密钥。

### `apikey.rotate`

轮换 API 密钥：创建一个权限相同的新密钥，旧密钥只再保留几个小时，以便不中断服务地完成更换。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `apikey.rotate` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |  |
| `graceHours` | 整数 (≥ 0, ≤ 168) | 否 | `24` |
| `expiresInDays` | 整数 (≥ 1, ≤ 730) | 否 | `365` |

最小示例（仅必填字段）：

```http
POST /api/commands/apikey.rotate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到这个 id 对应的有效密钥。

### `approval.decide`

批准或驳回另一个人的申请。批准时，命令会在那一刻执行。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `approval.decide` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `approvalId` | 文本 (格式 uuid) | 是 |
| `decision` | 以下之一：`approve`, `reject` | 是 |
| `note` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/approval.decide
Content-Type: application/json

{
  "input": {
    "approvalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "decision": "approve"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该申请。
- `conflict` (409): 该申请已经是 …。
- `forbidden` (403): 你不能批准自己的申请：必须由另一个人来批。
- `forbidden` (403): 只有人才能审批。
- `forbidden` (403): 该申请来自超出你范围的仓库。
- `forbidden` (403): 要审批破坏性操作，你必须用两步验证（MFA）登录。
- `forbidden` (403): 要审批，你还需要 "…" 权限。
- `conflict` (409): 提出申请的人已不再是在职用户；该申请无法执行。
- `forbidden` (403): 该申请来自一个管理着超出你范围的货主的人。

### `me.mfa_begin`

生成 TOTP 密钥，用身份验证器应用开启两步验证。如果已开启，需要输入当前验证码。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `me.mfa_begin` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `currentCode` | 文本 (模式 `^\d{6}$`) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/me.mfa_begin
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 仅限人员。
- `forbidden` (403): 你已开启两步验证：要修改，请输入你应用中当前的验证码。

### `me.mfa_confirm`

用应用里的验证码确认两步验证。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `me.mfa_confirm` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (模式 `^\d{6}$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/me.mfa_confirm
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 验证码不一致。请检查手机的时间。

### `role.upsert`

创建或修改角色及其权限列表。不会让组织一个管理员都没有。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `role.upsert` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (模式 `^[a-z0-9_-]+$`) | 是 |
| `name` | 文本 (至少 1 个字符) | 是 |
| `permissions` | 文本 列表 (最少 1) | 是 |
| `description` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/role.upsert
Content-Type: application/json

{
  "input": {
    "code": "codigo-1",
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 只有管理员能创建拥有全部权限的角色。
- `forbidden` (403): 只有管理员能修改管理员角色。

### `security_alert.resolve`

把一条安全警报标为已查看。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `security_alert.resolve` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |
| `note` | 文本 (至少 3 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/security_alert.resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到这个 id 对应的未处理警报。

### `user.archive`

停用用户并关闭其会话。需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `user.archive` | 可能需要 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `username` | 文本 (3 到 80 个字符, 模式 `^[a-z0-9._@-]+$`) | 是 |
| `reason` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/user.archive
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 你不能停用自己的用户。

### `user.create`

创建用户及其角色和访问范围（仓库和货主）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `user.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `username` | 文本 (3 到 80 个字符, 模式 `^[a-z0-9._@-]+$`) | 是 |  |
| `displayName` | 文本 (1 到 120 个字符) | 是 |  |
| `password` | 文本 (10 到 200 个字符) | 是 |  |
| `roles` | 文本 列表 (最少 1) | 是 |  |
| `warehouseCodes` | 文本 列表 | 否 | `[]` |
| `allWarehouses` | 是/否 | 否 | `false` |
| `ownerCodes` | 文本 列表 | 否 | `[]` |
| `allOwners` | 是/否 | 否 | `true` |
| `mustChangePassword` | 是/否 | 否 | `true` |

最小示例（仅必填字段）：

```http
POST /api/commands/user.create
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "displayName": "Nombre de ejemplo",
    "password": "texto",
    "roles": [
      "texto"
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 有指定的角色找不到（或已归档）。
- `forbidden` (403): 只有管理员能创建另一个管理员。

### `user.reset_password`

设置临时密码；用户登录时必须修改。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `user.reset_password` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `username` | 文本 (3 到 80 个字符, 模式 `^[a-z0-9._@-]+$`) | 是 |
| `password` | 文本 (10 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/user.reset_password
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "password": "texto"
  }
}
```

### `user.set_roles`

替换用户的角色。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `user.set_roles` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `username` | 文本 (3 到 80 个字符, 模式 `^[a-z0-9._@-]+$`) | 是 |
| `roles` | 文本 列表 (最少 1) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/user.set_roles
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "roles": [
      "texto"
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 有指定的角色找不到（或已归档）。
- `forbidden` (403): 只有管理员能授予管理员角色。

### `user.set_scope`

设置用户可以访问哪些仓库和货主。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `user.set_scope` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `username` | 文本 (3 到 80 个字符, 模式 `^[a-z0-9._@-]+$`) | 是 |  |
| `warehouseCodes` | 文本 列表 | 否 | `[]` |
| `allWarehouses` | 是/否 | 否 | `false` |
| `ownerCodes` | 文本 列表 | 否 | `[]` |
| `allOwners` | 是/否 | 否 | `true` |

最小示例（仅必填字段）：

```http
POST /api/commands/user.set_scope
Content-Type: application/json

{
  "input": {
    "username": "operador1"
  }
}
```

### `user.unfreeze`

查看提醒后，解除因安全原因被冻结的用户。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `user.unfreeze` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `username` | 文本 (3 到 80 个字符, 模式 `^[a-z0-9._@-]+$`) | 是 |
| `note` | 文本 (至少 5 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/user.unfreeze
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "note": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 你不能解锁自己的用户：请找其他人。

## 查询（只读）

### `view.api_keys`

API 密钥（不含机密）。

只读。权限：`view.api_keys`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.api_keys
Content-Type: application/json

{
  "input": {}
}
```

### `view.approvals`

你访问范围内（仓库和货主）的审批申请，以及你自己提出的申请。

只读。权限：`view.approvals`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `status` | 以下之一：`pending`, `approved`, `rejected`, `executed`, `failed` | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.approvals
Content-Type: application/json

{
  "input": {}
}
```

### `view.audit`

审计记录。

只读。权限：`view.audit`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `entity` | 文本 | 否 |  |
| `entityId` | 文本 | 否 |  |
| `limit` | 整数 (≤ 1000) | 否 | `200` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.audit
Content-Type: application/json

{
  "input": {}
}
```

### `view.me`

你的用户、权限和访问范围。

只读。权限：`me.view`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.me
Content-Type: application/json

{
  "input": {}
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到用户 "…"。
- `invalid` (422): 请至少指定一个仓库，或勾选全部仓库。
- `invalid` (422): 请至少指定一个货主，或勾选全部货主。
- `forbidden` (403): 你不能授予自己访问范围以外的仓库权限。
- `conflict` (409): 此更改会让组织没有任何在职管理员。请先把管理员角色给另一个人。

### `view.roles`

角色和权限。

只读。权限：`view.roles`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.roles
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_activity`

最近几分钟的敏感活动与其提醒阈值对比（调整、归档、权限、导出、登录失败）。

只读。权限：`view.security_activity`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.security_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_alerts`

安全提醒。

只读。权限：`view.security_alerts`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `open` | 是/否 | 否 | `true` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.security_alerts
Content-Type: application/json

{
  "input": {}
}
```

### `view.users`

用户、角色和安全状态。

只读。权限：`view.users`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.users
Content-Type: application/json

{
  "input": {}
}
```
