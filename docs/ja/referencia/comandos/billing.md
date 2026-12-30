# 3PL請求

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/billing.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：2 · クエリ：1

## コマンド

### `billing.rate_set`

3PLの顧客に、ある日付からの料金を設定します。以前の料金は請求済みの分を変えません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `billing.rate_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `ownerCode` | テキスト (1～64文字) | はい |  |
| `event` | 次のいずれか：`receive_unit`, `putaway_unit`, `pick_unit`, `ship_order`, `pack_container`, `storage_unit_day`, `return_unit`, `receive_pallet`, `receive_case`, `pick_line`, `vas_task`, `vas_unit`, `kit_unit`, `rma_received`, `rtv_order`, `disposal_unit` | はい |  |
| `rate` | 数値 (≥ 0) | はい |  |
| `currency` | テキスト (パターン `^[A-Z]{3}$`) | いいえ | `"MXN"` |
| `validFrom` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/billing.rate_set
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "event": "receive_unit",
    "rate": 1
  }
}
```

### `billing.run`

顧客の期間ごとの料金を計算します。何度でも実行でき、請求済みの分は重複しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `billing.run` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `ownerCode` | テキスト (1～64文字) | はい |
| `warehouseCode` | テキスト (1～64文字) | はい |
| `from` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |
| `to` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/billing.run
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 開始日は終了日より前にしてください。

## 照会（閲覧のみ）

### `view.billing`

期間内の顧客・項目別の請求サマリー（請求または確認用）。

閲覧のみ。権限：`billing.run`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `from` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |
| `to` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.billing
Content-Type: application/json

{
  "input": {
    "from": "texto",
    "to": "texto"
  }
}
```
