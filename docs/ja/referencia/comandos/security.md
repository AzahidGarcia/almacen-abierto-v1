# セキュリティ：ユーザー、ロール、キー、承認

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/security.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：14 · クエリ：8

## コマンド

### `apikey.create`

最小限の権限でAPIキーを作成します。キーは一度だけ表示されます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `apikey.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `name` | テキスト (1～80文字) | はい |  |
| `permissions` | テキストのリスト (最小 1) | はい |  |
| `warehouseCode` | テキスト | いいえ |  |
| `expiresInDays` | 整数 (≥ 1, ≤ 730) | いいえ | `365` |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): APIキーにすべての権限は付与できません：必要なものだけを指定してください。

### `apikey.revoke`

APIキーを即時に失効させます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `apikey.revoke` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): そのIDの有効なキーが見つかりません。

### `apikey.rotate`

APIキーをローテーションします：同じ権限で新しいキーを作り、サービスを止めずに切り替えられるよう、古いキーを数時間だけ有効のままにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `apikey.rotate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `id` | テキスト (形式 uuid) | はい |  |
| `graceHours` | 整数 (≥ 0, ≤ 168) | いいえ | `24` |
| `expiresInDays` | 整数 (≥ 1, ≤ 730) | いいえ | `365` |

最小の例（必須項目のみ）：

```http
POST /api/commands/apikey.rotate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): そのIDの有効なキーが見つかりません。

### `approval.decide`

別の人の申請を承認または却下します。承認すると、その時点でコマンドが実行されます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `approval.decide` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `approvalId` | テキスト (形式 uuid) | はい |
| `decision` | 次のいずれか：`approve`, `reject` | はい |
| `note` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 申請が見つかりません。
- `conflict` (409): 申請はすでに…です。
- `forbidden` (403): 自分の申請は承認できません：別の人が承認する必要があります。
- `forbidden` (403): 承認できるのは人だけです。
- `forbidden` (403): この申請は、あなたの範囲外の倉庫からのものです。
- `forbidden` (403): 破壊的な操作を承認するには、2段階認証（MFA）でログインしている必要があります。
- `forbidden` (403): 承認するには権限「…」も必要です。
- `conflict` (409): 申請した人はもう有効ではないため、申請を実行できません。
- `forbidden` (403): この申請は、あなたの範囲外の荷主を扱う人からのものです。

### `me.mfa_begin`

認証アプリで2段階認証を有効にするためのTOTPシークレットを作成します。すでに有効な場合は、現在のコードが必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `me.mfa_begin` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `currentCode` | テキスト (パターン `^\d{6}$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/me.mfa_begin
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): 人のみ。
- `forbidden` (403): 2段階認証はすでに設定済みです：変更するには、アプリに表示されている現在のコードを入力してください。

### `me.mfa_confirm`

アプリのコードで2段階認証を確認します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `me.mfa_confirm` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (パターン `^\d{6}$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/me.mfa_confirm
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): コードが一致しません。スマートフォンの時刻を確認してください。

### `role.upsert`

権限のリスト付きでロールを作成または変更します。組織に管理者が1人もいない状態にはできません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `role.upsert` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (パターン `^[a-z0-9_-]+$`) | はい |
| `name` | テキスト (1文字以上) | はい |
| `permissions` | テキストのリスト (最小 1) | はい |
| `description` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): すべての権限を持つロールを作れるのは管理者だけです。
- `forbidden` (403): 管理者のロールを変更できるのは管理者だけです。

### `security_alert.resolve`

セキュリティアラートを確認済みにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `security_alert.resolve` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |
| `note` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): そのIDの未対応アラートが見つかりません。

### `user.archive`

ユーザーを無効にし、セッションを終了します。承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `user.archive` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `username` | テキスト (3～80文字, パターン `^[a-z0-9._@-]+$`) | はい |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 自分のユーザーは無効にできません。

### `user.create`

ロールと範囲（倉庫と荷主）付きでユーザーを作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `user.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `username` | テキスト (3～80文字, パターン `^[a-z0-9._@-]+$`) | はい |  |
| `displayName` | テキスト (1～120文字) | はい |  |
| `password` | テキスト (10～200文字) | はい |  |
| `roles` | テキストのリスト (最小 1) | はい |  |
| `warehouseCodes` | テキストのリスト | いいえ | `[]` |
| `allWarehouses` | はい・いいえ | いいえ | `false` |
| `ownerCodes` | テキストのリスト | いいえ | `[]` |
| `allOwners` | はい・いいえ | いいえ | `true` |
| `mustChangePassword` | はい・いいえ | いいえ | `true` |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 指定したロールのいずれかが見つかりません（またはアーカイブ済みです）。
- `forbidden` (403): 別の管理者を作れるのは管理者だけです。

### `user.reset_password`

仮のパスワードを設定します。ユーザーはログイン時に変更する必要があります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `user.reset_password` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `username` | テキスト (3～80文字, パターン `^[a-z0-9._@-]+$`) | はい |
| `password` | テキスト (10～200文字) | はい |

最小の例（必須項目のみ）：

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

ユーザーのロールを置き換えます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `user.set_roles` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `username` | テキスト (3～80文字, パターン `^[a-z0-9._@-]+$`) | はい |
| `roles` | テキストのリスト (最小 1) | はい |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 指定したロールのいずれかが見つかりません（またはアーカイブ済みです）。
- `forbidden` (403): 管理者のロールを付与できるのは管理者だけです。

### `user.set_scope`

ユーザーがアクセスできる倉庫と荷主を指定します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `user.set_scope` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `username` | テキスト (3～80文字, パターン `^[a-z0-9._@-]+$`) | はい |  |
| `warehouseCodes` | テキストのリスト | いいえ | `[]` |
| `allWarehouses` | はい・いいえ | いいえ | `false` |
| `ownerCodes` | テキストのリスト | いいえ | `[]` |
| `allOwners` | はい・いいえ | いいえ | `true` |

最小の例（必須項目のみ）：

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

アラートを確認したあと、セキュリティで凍結されたユーザーを解除します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `user.unfreeze` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `username` | テキスト (3～80文字, パターン `^[a-z0-9._@-]+$`) | はい |
| `note` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): 自分のユーザーのロックは解除できません：別の人に依頼してください。

## 照会（閲覧のみ）

### `view.api_keys`

APIキー（シークレットは除く）。

閲覧のみ。権限：`view.api_keys`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.api_keys
Content-Type: application/json

{
  "input": {}
}
```

### `view.approvals`

あなたの範囲（倉庫と荷主）内の承認申請と、あなた自身が出した申請。

閲覧のみ。権限：`view.approvals`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `status` | 次のいずれか：`pending`, `approved`, `rejected`, `executed`, `failed` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.approvals
Content-Type: application/json

{
  "input": {}
}
```

### `view.audit`

監査ログ。

閲覧のみ。権限：`view.audit`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `entity` | テキスト | いいえ |  |
| `entityId` | テキスト | いいえ |  |
| `limit` | 整数 (≤ 1000) | いいえ | `200` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.audit
Content-Type: application/json

{
  "input": {}
}
```

### `view.me`

あなたのユーザー、権限、範囲。

閲覧のみ。権限：`me.view`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.me
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ユーザー「…」が見つかりません。
- `invalid` (422): 倉庫を1つ以上指定するか、すべての倉庫を選んでください。
- `invalid` (422): 荷主を1つ以上指定するか、すべての荷主を選んでください。
- `forbidden` (403): 自分の範囲外の倉庫へのアクセスは付与できません。
- `conflict` (409): その変更をすると、組織に有効な管理者が1人もいなくなります。先に別の人に管理者のロールを与えてください。

### `view.roles`

ロールと権限。

閲覧のみ。権限：`view.roles`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.roles
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_activity`

直近数分間の要注意操作と、そのアラートしきい値（設定、アーカイブ、権限、エクスポート、ログイン失敗）。

閲覧のみ。権限：`view.security_activity`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.security_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_alerts`

セキュリティアラート。

閲覧のみ。権限：`view.security_alerts`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `open` | はい・いいえ | いいえ | `true` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.security_alerts
Content-Type: application/json

{
  "input": {}
}
```

### `view.users`

ユーザー、ロール、セキュリティの状態。

閲覧のみ。権限：`view.users`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.users
Content-Type: application/json

{
  "input": {}
}
```
