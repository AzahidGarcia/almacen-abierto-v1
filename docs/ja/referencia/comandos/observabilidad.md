# observabilidad

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/observabilidad.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：1 · クエリ：2

## コマンド

### `error.resolve`

エラーのグループをメモ付きで解決済みにします。同じエラーがまた起きると、グループは自動で再オープンします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `support.resolve` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `fingerprint` | テキスト (パターン `^[0-9a-f]{8,64}$`) | はい |
| `note` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/error.resolve
Content-Type: application/json

{
  "input": {
    "fingerprint": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): そのエラーのグループが見つかりません。
- `invalid` (422): そのグループはすでに解決済みでした。

## 照会（閲覧のみ）

### `view.errors`

フィンガープリント（同じエラー、同じ場所）でまとめた最近のエラー：回数、初回と最終、例となるトレースコード、コマンドまたは画面、ユーザー、メッセージ。

閲覧のみ。権限：`support.view`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `level` | 次のいずれか：`error`, `aviso`, `todos` | いいえ | `"error"` |
| `source` | 次のいずれか：`servidor`, `worker`, `web`, `pistola`, `gateway` | いいえ |  |
| `includeResolved` | はい・いいえ | いいえ | `false` |
| `search` | テキスト (100文字以内) | いいえ |  |
| `sinceHours` | 整数 (≥ 1, ≤ 2160) | いいえ | `168` |
| `limit` | 整数 (≥ 1, ≤ 500) | いいえ | `100` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.errors
Content-Type: application/json

{
  "input": {}
}
```

### `view.trace`

トレースコードに関するすべて：コマンド、障害、イベント、処理、エラー、計測した手順とその時間。完全なコードか、先頭8文字を受け付けます。

閲覧のみ。権限：`support.view`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `traceId` | テキスト (パターン `^[0-9a-f]{8,32}$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.trace
Content-Type: application/json

{
  "input": {
    "traceId": "texto"
  }
}
```
