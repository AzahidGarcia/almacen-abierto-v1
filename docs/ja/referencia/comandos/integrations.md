# 外部連携、EDI、webhook

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/integrations.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：8 · クエリ：7

## コマンド

### `endpoint.archive`

外部システムを無効にします。そのメッセージを受け付けなくなります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `endpoint.archive` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/endpoint.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): エンドポイント「…」が見つかりません。
- `not_found` (404): コマンド「…」が見つかりません。
- `forbidden` (403): 「…」は破壊的な操作のため、外部連携からは起動できません。

### `endpoint.create`

メッセージを送受信する外部システム（ERP、ネットショップ、EDIパートナー）を登録します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `endpoint.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (1～64文字) | はい |  |
| `name` | テキスト (1～120文字) | はい |  |
| `secretEnv` | テキスト (パターン `^[A-Z][A-Z0-9_]{2,63}$`) | いいえ |  |
| `requireSignature` | はい・いいえ | いいえ | `true` |
| `apiKeyName` | テキスト | いいえ |  |
| `x12SenderId` | テキスト (15文字以内) | いいえ |  |
| `x12ReceiverId` | テキスト (15文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/endpoint.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 署名を求める場合は、シークレットがある環境変数（secretEnv）を指定してください。
- `not_found` (404): APIキー「…」が見つかりません。

### `integration.reprocess`

失敗したメッセージを現在のマッピングで再処理します（例：マッピングを修正した後や品目を登録した後）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `integration.reprocess` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `inboxId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/integration.reprocess
Content-Type: application/json

{
  "input": {
    "inboxId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): メッセージが見つかりません。
- `conflict` (409): メッセージは…です。再処理できるのは、拒否されたものか確認中のものだけです。

### `inventory.publish_snapshot`

品目ごとの利用可能在庫を公開します（イベント inventory.snapshot。X12では846として出ます）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.publish_snapshot` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.publish_snapshot
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.install_x12_defaults`

EDI 940（出荷オーダー）と 943（入荷予定）用の既製のマッピングをインストールします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `mapping.install_x12_defaults` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `endpointCode` | テキスト (1～64文字) | はい |
| `warehouseCode` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/mapping.install_x12_defaults
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.publish`

メッセージ種類からコマンドへのマッピングの新しいバージョンを公開します。以前のバージョンは残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `mapping.publish` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `endpointCode` | テキスト (1～64文字) | はい |  |
| `messageType` | テキスト (パターン `^[a-z0-9_.-]+@[0-9]+$`) | はい |  |
| `targetCommand` | テキスト (1～64文字) | はい |  |
| `mapping` | オブジェクト | はい |  |
| `mapping.fields` | オブジェクト | いいえ | `{}` |
| `mapping.arrays` | オブジェクト | いいえ | `{}` |

最小の例（必須項目のみ）：

```http
POST /api/commands/mapping.publish
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "targetCommand": "texto",
    "mapping": {}
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): エンドポイント「…」が見つかりません。

### `webhook.deactivate`

購読の通知を止めます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `webhook.deactivate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/webhook.deactivate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): サブスクリプションが見つかりません。

### `webhook.subscribe`

何かが起きたときに外部システムへ通知します（例：order.shipped）。通知には署名が付きます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `webhook.subscribe` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `endpointCode` | テキスト (1～64文字) | はい |  |
| `url` | テキスト (形式 uri) | はい |  |
| `eventTypes` | テキスト (1文字以上)のリスト (最小 1, 最大 30) | はい |  |
| `format` | 次のいずれか：`json`, `x12` | いいえ | `"json"` |
| `x12Set` | 次のいずれか：`846`, `856`, `944`, `945` | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/webhook.subscribe
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "url": "https://ejemplo.com/aviso",
    "eventTypes": [
      "texto"
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): X12の場合は、送る書類（944、945、856、846）を指定してください。
- `not_found` (404): エンドポイント「…」が見つかりません。
- `invalid` (422): 通知に署名するため、エンドポイントにはシークレット（secretEnv）が必要です。

## 照会（閲覧のみ）

### `mapping.test`

サンプルメッセージでマッピングをテストし、コマンドが受け取る入力を表示します。何も保存しません。

閲覧のみ。権限：`mapping.publish`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `messageType` | テキスト | はい |  |
| `mapping` | オブジェクト | はい |  |
| `mapping.fields` | オブジェクト | いいえ | `{}` |
| `mapping.arrays` | オブジェクト | いいえ | `{}` |
| `sample` | テキスト (5242880文字以内) | はい |  |
| `contentType` | テキスト | いいえ | `"application/json"` |

最小の例（必須項目のみ）：

```http
POST /api/queries/mapping.test
Content-Type: application/json

{
  "input": {
    "messageType": "texto",
    "mapping": {},
    "sample": "texto"
  }
}
```

### `view.endpoints`

登録済みの外部システム。

閲覧のみ。権限：`view.endpoints`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.endpoints
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox`

受信したメッセージとその状態。確認と再処理に使います。

閲覧のみ。権限：`view.inbox`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `status` | 次のいずれか：`received`, `validated`, `executed`, `rejected`, `needs_review`, `pending_approval` | いいえ |  |
| `limit` | 整数 (≤ 1000) | いいえ | `200` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.inbox
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox_message`

メッセージの詳細：元の本文、変換後の入力、結果。

閲覧のみ。権限：`view.inbox_message`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.inbox_message
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): メッセージが見つかりません。

### `view.mapping_diff`

マッピングの2つのバージョンの違い：追加、削除、変更された項目。

閲覧のみ。権限：`view.mapping_diff`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `endpointCode` | テキスト | はい |
| `messageType` | テキスト | はい |
| `from` | 整数 (> 0) | はい |
| `to` | 整数 (> 0) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.mapping_diff
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "from": 1,
    "to": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): マッピングの2つのバージョンのどちらかが見つかりません。

### `view.mappings`

エンドポイントとメッセージ種類ごとの公開済みマッピング。

閲覧のみ。権限：`view.mappings`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `endpointCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.mappings
Content-Type: application/json

{
  "input": {}
}
```

### `view.webhooks`

通知のサブスクリプションと直近の配信。

閲覧のみ。権限：`view.webhooks`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.webhooks
Content-Type: application/json

{
  "input": {}
}
```
