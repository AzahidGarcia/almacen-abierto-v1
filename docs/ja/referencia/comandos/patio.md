# ヤード

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/patio.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：20 · クエリ：6

## コマンド

### `yard.area_create`

ヤードのエリアを作成します：入口、出口、駐車場、空車置き場、洗浄。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.area_create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `code` | テキスト (1～64文字) | はい |
| `name` | テキスト (1～80文字) | はい |
| `kind` | 次のいずれか：`entry`, `exit`, `parking`, `empty`, `wash` | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.area_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "entry"
  }
}
```

### `yard.check_in`

受付ゲートでの入場：車両、ドライバー、ナンバープレート、封印を記録し、予約と結び付けて（予約は有効になります）駐車枠を割り当てます。合わない点（予約なし、時間外、封印の違い）がある場合は、設定に従って待機または保留になります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.check_in` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `carrierCode` | テキスト (1～64文字) | いいえ |  |
| `number` | テキスト (1～40文字) | はい |  |
| `kind` | 次のいずれか：`trailer`, `container`, `tractor`, `truck` | いいえ | `"trailer"` |
| `loadState` | 次のいずれか：`loaded`, `empty` | はい |  |
| `refrigerated` | はい・いいえ | いいえ | `false` |
| `driverName` | テキスト (120文字以内) | いいえ |  |
| `plate` | テキスト (20文字以内) | いいえ |  |
| `sealNumber` | テキスト (1～40文字) | いいえ |  |
| `appointmentId` | テキスト (形式 uuid) | いいえ |  |
| `appointmentReference` | テキスト (100文字以内) | いいえ |  |
| `slotCode` | テキスト (1～64文字) | いいえ |  |
| `note` | テキスト (500文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.check_in
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 運送会社「…」が見つかりません。
- `conflict` (409): 車両…はすでに…のヤード内にいます（…、…から）。記録せずに出発した場合は、先に出発を記録してください。
- `not_found` (404): この倉庫に予約が見つかりません。
- `not_found` (404): 参照番号「…」の未処理の予約が見つかりません。
- `conflict` (409): 予約…：…。予約を取り直すか、予約なしで入場してください。
- `conflict` (409): … この場合、倉庫は入場を許可していません。
- `not_found` (404): 駐車枠「…」が見つかりません。
- `conflict` (409): 駐車枠…は…が使用中です。
- `conflict` (409): 駐車枠…は別の移動用に確保されています。

### `yard.check_out`

受付ゲートからの退場。積載ありの車両は、積み込みが完了し封印が記録されている場合のみ退場できます（読み取った封印が一致すること）。空車は封印なしで退場できます。保留中または予約が有効なままの場合は退場できません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.check_out` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `number` | テキスト (1～40文字) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `sealNumber` | テキスト (1～40文字) | いいえ |
| `leaveLoadedReason` | テキスト (3～300文字) | いいえ |
| `driverName` | テキスト (120文字以内) | いいえ |
| `plate` | テキスト (20文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.check_out
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 車両…は保留中です：…。出発の前に解除してください。
- `conflict` (409): 車両…の積み込み…がまだ開いています。出発の前に完了してください。
- `conflict` (409): 車両…には持ってきた荷物が積まれたままです。荷降ろしするか、積んだまま出発する理由（受け取り拒否、返品）を入力してください。
- `conflict` (409): 車両…は積載ありですが、封印が記録されていません。封印してください（yard.seal_record apply）。
- `invalid` (422): 車両…の封印をスキャンしてください。
- `conflict` (409): 読み取った封印…が、記録済みの…と一致しません。出発させる前に確認してください。
- `conflict` (409): 予約…がまだ有効です。出発の前に終了してください（dock.update）。

### `yard.correct_location`

システム上の位置が違う車両の場所を修正します（入力ミスや未記録の移動）。理由付きでログに残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.correct_location` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `number` | テキスト (1～40文字) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `placeCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.correct_location
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "placeCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): システム上、…はすでに…にいます。
- `conflict` (409): …には車両…が登録されています：先にそちらを修正してください。

### `yard.door_block`

ドアをブロックします（ランプの破損、清掃、保守）。そのドアへ向かう移動はキャンセルされます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.door_block` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `doorCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.door_block
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ドア「…」が見つかりません。
- `conflict` (409): ドア…はすでにブロックされています：…。

### `yard.door_set`

バースのドアを登録または変更します：方向（入庫、出庫、両方）と冷蔵かどうか。ドアは既存のバースのロケーションです。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.door_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `locationCode` | テキスト (1～64文字) | はい |  |
| `direction` | 次のいずれか：`inbound`, `outbound`, `both` | いいえ | `"both"` |
| `refrigerated` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.door_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …はバースのロケーション（入庫、出荷、出荷準備）ではありません。
- `conflict` (409): …という名前のヤードの駐車枠がすでにあります。

### `yard.door_unblock`

ブロックされたドアを使用再開にします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.door_unblock` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `doorCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.door_unblock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ドア「…」が見つかりません。
- `conflict` (409): ドア…はブロックされていません。

### `yard.hold`

車両を保留にします（検査、書類、疑わしい封印）：解除されるまでドアにも行かず、退場もしません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.hold` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `number` | テキスト (1～40文字) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.hold
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 車両…はすでに保留中です：…。

### `yard.load_update`

トラックの積み込みとの連携：積み込みモジュールが積み込み番号と、作業中（loading）か完了（closed）かを知らせます。完了すると、車両は積載ありになります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.load_update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `number` | テキスト (1～40文字) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `loadReference` | テキスト (1～100文字) | はい |
| `status` | 次のいずれか：`loading`, `closed`, `none` | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.load_update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadReference": "texto",
    "status": "loading"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): トラクターヘッドは荷を積みません。
- `conflict` (409): 車両…には未完了の積み込み…があります。

### `yard.mark_no_shows`

予約時刻に許容時間を足しても来ていない未処理の予約を「不着」にします（各シフトの終わりやスケジュール作業で実行）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.mark_no_shows` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.mark_no_shows
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `yard.move_cancel`

保留中の移動をキャンセルし、確保していた移動先を解放します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.move_cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.move_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): この移動はすでに完了しています。

### `yard.move_claim`

構内ドライバーが移動を引き受けます。本人に割り当てられ、時間の計測が始まります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.move_claim` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.move_claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): この移動はすでに完了しています。
- `conflict` (409): その移動はすでにほかの人が引き受けました。

### `yard.move_confirm`

構内ドライバーが、車両、引き取った場所、置いた場所をスキャンして移動を確定します。使用中またはブロック中のドアは拒否し、作業の行き先と違う場合は理由を求めます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.move_confirm` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `taskId` | テキスト (形式 uuid) | いいえ |
| `number` | テキスト (1～40文字) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `fromCode` | テキスト (1～64文字) | いいえ |
| `toCode` | テキスト (1～64文字) | はい |
| `overrideReason` | テキスト (3～300文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.move_confirm
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "toCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 車両…は…にいません。システム上は…にいます。本当にそこにいた場合は、位置を修正して（yard.correct_location）もう一度確定してください。
- `invalid` (422): 車両を引き取った場所をスキャンしてください（システム上は…）。
- `conflict` (409): 車両…はすでに…にいます。
- `conflict` (409): その作業は車両…のものではないか、すでに完了しています。
- `conflict` (409): その移動はほかの人に割り当てられています。
- `conflict` (409): 行き先が違います：作業の行き先は…ですが、…をスキャンしました。…へ運ぶか、変更の理由を入力してください。
- `conflict` (409): …を移動する作業がなく、この倉庫では作業なしの移動を許可していません。
- `conflict` (409): ドア…は車両…用に確保されています。
- `conflict` (409): 駐車枠…は…が使用中です。
- `conflict` (409): 駐車枠…は車両…用に確保されています。

### `yard.move_release`

構内ドライバーが移動を手放し、ほかの人が引き受けられるようにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.move_release` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.move_release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): その移動は誰も引き受けていません。
- `conflict` (409): その移動はほかの人が担当しています。

### `yard.move_request`

構内ドライバー向けの作業を作成します：車両をドアまたは駐車枠へ移動。toDoorCode="auto" にすると適切な空きドアを提案します（方向、冷蔵、予約のドア）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.move_request` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `number` | テキスト (1～40文字) | はい |  |
| `carrierCode` | テキスト (1～64文字) | いいえ |  |
| `toDoorCode` | テキスト (1～64文字) | いいえ |  |
| `toSlotCode` | テキスト (1～64文字) | いいえ |  |
| `priority` | 整数 (≥ 1, ≤ 99) | いいえ | `50` |
| `note` | テキスト (300文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.move_request
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 車両…にはすでに保留中の移動があります。完了するかキャンセルしてください。
- `conflict` (409): …に使える空きドアがありません（方向と種類が合い、ブロックも予約もされていないもの）。
- `not_found` (404): ドア「…」が見つかりません。
- `conflict` (409): ドア…はすでに車両…用に確保されています。
- `conflict` (409): 車両…はすでにドア…にいます。
- `not_found` (404): 駐車枠「…」が見つかりません。
- `conflict` (409): 駐車枠…は…が使用中です。
- `conflict` (409): 駐車枠…はすでに車両…用に確保されています。
- `not_found` (404): ヤード内の移動が見つかりません。

### `yard.release`

待機中または保留中の車両を解除し（たとえば封印を確認したあと）、ドアへ行けるようにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.release` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `number` | テキスト (1～40文字) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 車両…は待機中でも保留中でもありません。

### `yard.seal_record`

封印を記録します：verify＝読み取った封印を登録済みのものと照合（一致しなければ保留）、apply＝積み込み完了時の新しい封印、remove＝荷降ろしのため切断、broken＝破損した状態で到着（保留）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.seal_record` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `number` | テキスト (1～40文字) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `action` | 次のいずれか：`verify`, `apply`, `remove`, `broken` | はい |
| `sealNumber` | テキスト (1～40文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.seal_record
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "action": "verify"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 封印番号をスキャンしてください。

### `yard.set_load_state`

車両が積載ありか空車かを変更します（たとえば荷降ろしが終わったとき）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.set_load_state` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `number` | テキスト (1～40文字) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `loadState` | 次のいずれか：`loaded`, `empty` | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.set_load_state
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): トラクターヘッドは荷を積みません。

### `yard.slot_archive`

ヤードの駐車枠をアーカイブします。車両がある場合や、その枠への移動がある場合はできません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.slot_archive` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `slotCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.slot_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "slotCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 駐車枠「…」が見つかりません。
- `conflict` (409): 駐車枠…はすでにアーカイブ済みです。
- `conflict` (409): 駐車枠…には車両…があります。アーカイブする前に移動してください。
- `conflict` (409): 駐車枠…への保留中の移動があります。

### `yard.slot_create`

ヤードのエリアに駐車枠を作成します（コードは1つまたは複数）。駐車枠には倉庫のロケーションと同じ名前を付けられません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `yard.slot_create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `areaCode` | テキスト (1～64文字) | はい |  |
| `codes` | テキスト (1～64文字)のリスト (最小 1, 最大 300) | はい |  |
| `refrigerated` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/yard.slot_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "areaCode": "CODIGO-1",
    "codes": [
      "texto"
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ヤードのエリア「…」が見つかりません。
- `invalid` (422): エリア…はアーカイブ済みです。
- `invalid` (422): リストに重複した駐車枠のコードがあります。
- `conflict` (409): そのコードのロケーションがすでにあります：…。

## 照会（閲覧のみ）

### `view.yard`

ヤードマップ：エリアとその駐車枠、ドアとその状態（空き、使用中、予約済み、ブロック）、受付ゲートにいる車両。

閲覧のみ。権限：`view.yard`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.yard
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_alerts`

ヤードのアラート：長時間滞在、待機時間の発生中、来なかった予約、保留中と待機中、ドアの車両違い、予約と別のドアにいる車両、予約が終わってもドアに残っている車両、車両でふさがれたドア。

閲覧のみ。権限：`view.yard_alerts`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.yard_alerts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_equipment`

ヤードにいる車両（出発済みも含む）と、滞在時間、フリータイム、待機時間（分）。

閲覧のみ。権限：`view.yard_equipment`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `includeDeparted` | はい・いいえ | いいえ | `false` |
| `days` | 整数 (≥ 1, ≤ 365) | いいえ | `7` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.yard_equipment
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_history`

ヤードのログ：1台の車両（またはヤード全体）の到着、移動、封印、保留、出発。

閲覧のみ。権限：`view.yard_history`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `number` | テキスト (1～40文字) | いいえ |  |
| `days` | 整数 (≥ 1, ≤ 365) | いいえ | `7` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.yard_history
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_moves`

ヤード内の移動：未処理（優先度順）または最近完了したもの。

閲覧のみ。権限：`view.yard_moves`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `status` | 次のいずれか：`active`, `done`, `cancelled` | いいえ | `"active"` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.yard_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_my_moves`

構内ドライバーが担当中または引き受けられる移動。RF画面の作業と同じ形式です。

閲覧のみ。権限：`yard.move_confirm`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `kind` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.yard_my_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
