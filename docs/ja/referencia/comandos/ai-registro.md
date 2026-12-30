# ai-registro

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/ai-registro.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：2 · クエリ：2

## コマンド

### `chat.request_approval`

アシスタントの提案を、別の人への承認申請に変えます（本番環境で ai.prod_confirmation = "aprobacion" の場合）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `ai.propose` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `proposalId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/chat.request_approval
Content-Type: application/json

{
  "input": {
    "proposalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): その提案が見つかりません（またはあなたの提案ではありません）。
- `invalid` (422): この提案の試し実行に失敗したため、承認を依頼できません。
- `invalid` (422): 提案の期限が切れました（有効期間30分）。もう一度依頼してください。
- `conflict` (409): この提案はすでに確認済みです。
- `invalid` (422): コマンド…はもう存在しません。
- `forbidden` (403): 権限「…」がありません。
- `conflict` (409): この提案にはすでに承認待ちの申請があります。

### `me.set_ai_provider`

アシスタントのAIプロバイダーとモデルを選びます（組織が許可している場合のみ）。空欄＝組織の設定。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `me.set_ai_provider` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `provider` | 次のいずれか：`anthropic`, `openai-compatible`, `simulado` または 空（null） | いいえ | `null` |
| `model` | テキスト (1～120文字) または 空（null） | いいえ | `null` |

最小の例（必須項目のみ）：

```http
POST /api/commands/me.set_ai_provider
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): 人のみ。
- `forbidden` (403): あなたの組織では、AIプロバイダーを個人で選ぶことはできません（ai.allow_user_choice）。

## 照会（閲覧のみ）

### `view.ai_chat_log`

アシスタントのログ：質問、使ったツール、提案、確認、結果、ブロック（サーバーが止めたもの）。監査権限がない場合は自分の分だけ表示されます。

閲覧のみ。権限：`view.ai_chat_log`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `sessionId` | テキスト (形式 uuid) | いいえ |  |
| `username` | テキスト | いいえ |  |
| `kind` | 次のいずれか：`turno`, `propuesta`, `confirmacion`, `plan_escenarios`, `corrida_escenarios`, `bloqueo` | いいえ |  |
| `limit` | 整数 (≥ 1, ≤ 500) | いいえ | `100` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.ai_chat_log
Content-Type: application/json

{
  "input": {}
}
```

### `view.my_command_failures`

直近7日間に失敗した自分のコマンド（入力は含みません：機密データを含む可能性があるため）。traceId を指定すると、そのトレースコードのものだけ。

閲覧のみ。権限：`me.view`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `traceId` | テキスト (パターン `^[0-9a-f]{8,32}$`) | いいえ |  |
| `limit` | 整数 (≥ 1, ≤ 50) | いいえ | `20` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.my_command_failures
Content-Type: application/json

{
  "input": {}
}
```
