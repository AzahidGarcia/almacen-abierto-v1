# バースと予約

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/yard.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：3 · クエリ：2

## コマンド

### `crossdock.direct`

入庫したものを出荷オーダー用に直接出荷準備へ回します：引当済み・ピッキング済みになり、梱包または出荷できる状態になります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `crossdock.direct` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `orderId` | テキスト (形式 uuid) | はい |
| `stagingLocationCode` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/crossdock.direct
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): その作業は未完了の棚入れではありません。
- `conflict` (409): その商品は隔離または保留になります。直接送ることはできません。
- `invalid` (422): …は出荷準備でも出荷でもありません。
- `conflict` (409): そのオーダーではもうこの品目は必要ありません。
- `invalid` (422): 送る数量が残っていません。
- `conflict` (409): 出荷準備で移動したものが見つかりません。

### `dock.schedule`

バース予約を登録します。同じバースで時間が重なる予約は受け付けません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `dock.schedule` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `dockLocationCode` | テキスト (1～64文字) | はい |  |
| `kind` | 次のいずれか：`inbound`, `outbound` | はい |  |
| `startsAt` | テキスト (形式 date-time) | はい |  |
| `minutes` | 整数 (≥ 10, ≤ 1440) | いいえ | `60` |
| `carrierCode` | テキスト (1～64文字) | いいえ |  |
| `reference` | テキスト (100文字以内) | いいえ |  |
| `note` | テキスト (500文字以内) | いいえ |  |
| `expectedEquipment` | テキスト (1～40文字) | いいえ |  |
| `expectedSeal` | テキスト (1～40文字) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/dock.schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1",
    "kind": "inbound",
    "startsAt": "2026-01-15T08:00:00Z"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …はバースではありません。
- `conflict` (409): バース…にはその時間にすでに予約があります（…、…）。
- `not_found` (404): 運送会社「…」が見つかりません。

### `dock.update`

予約を到着、完了、キャンセル、不着のいずれかにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `dock.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `appointmentId` | テキスト (形式 uuid) | はい |
| `status` | 次のいずれか：`arrived`, `done`, `cancelled`, `no_show` | はい |
| `note` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/dock.update
Content-Type: application/json

{
  "input": {
    "appointmentId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "status": "arrived"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 予約が見つかりません。
- `conflict` (409): 予約はすでに…です。

## 照会（閲覧のみ）

### `view.crossdock_opportunities`

入庫したばかり（棚入れ待ち）で、すでに出荷オーダーが待っている商品。

閲覧のみ。権限：`crossdock.direct`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.crossdock_opportunities
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.dock_schedule`

1日分のバース予約表です。

閲覧のみ。権限：`view.dock_schedule`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `date` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.dock_schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "date": "texto"
  }
}
```
