# トラック積み込み

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/loads.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：15 · クエリ：3

## コマンド

### `load.assign`

オーダー番号、またはそのコンテナの1つをスキャンして、オーダーを積み込みの配送先に割り当てます。1つのオーダーは丸ごと1つの積み込みで運びます。車両の積載量を確認します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.assign` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `stopSequence` | 整数 (> 0) | はい |
| `orders` | オブジェクトのリストのリスト (最小 1, 最大 500) | はい |
| `orders[].orderNumber` | テキスト (1～64文字) | いいえ |
| `orders[].containerCode` | テキスト (1～64文字) | いいえ |
| `orders[].volumeM3` | 数値 (≥ 0) | いいえ |
| `orders[].palletPositions` | 数値 (≥ 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.assign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stopSequence": 1,
    "orders": [
      {}
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 積み込み…に配送先…が見つかりません。
- `not_found` (404): この倉庫に出荷オーダー「…」が見つかりません。
- `invalid` (422): オーダー「…」は複数の荷主にあります。コンテナの1つをスキャンして割り当ててください。
- `not_found` (404): この倉庫にコンテナ「…」が見つかりません。
- `conflict` (409): オーダー…は…です。積み込めません。
- `conflict` (409): オーダー…はすでにこの積み込みにあります（配送先…）。
- `conflict` (409): オーダー…はすでに積み込み…にあります（配送先…）。先にそこから外してください。

### `load.cancel`

まだ出発していない積み込みをキャンセルします。そのオーダーとコンテナは別の積み込みに使えるようになります（出荷準備のまま）。すでに積んだものがある場合は承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.cancel` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.cancel
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.change_dock`

積み込みのバースを変更します（たとえばトラックが別のドアに移動したとき）。積み込み済みのものはそのまま残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.change_dock` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `dockLocationCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.change_dock
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "dockLocationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 積み込みはすでにバース…にあります。

### `load.change_vehicle`

車両（種類、積載量、トレーラー、ナンバープレート）を変更します。すでにコンテナを積んでいた場合は、新しい車両で再スキャンが必要になります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.change_vehicle` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `vehicleType` | 次のいずれか：`dry_van`, `reefer`, `flatbed`, `van` | いいえ |
| `maxWeightKg` | 数値 (> 0) | いいえ |
| `maxVolumeM3` | 数値 (> 0) | いいえ |
| `maxPalletPositions` | 整数 (> 0) | いいえ |
| `trailerNumber` | テキスト (40文字以内) | いいえ |
| `plates` | テキスト (20文字以内) | いいえ |
| `trailerId` | テキスト (形式 uuid) | いいえ |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.change_vehicle
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.close`

封印番号を入れて積み込みを完了します。コンテナが足りない場合は完了できません。ただし、理由を付けて別の人が承認する一部完了は可能です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.close` | 求めることがある | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `sealNumber` | テキスト (40文字以内) | いいえ |
| `partialReason` | テキスト (3～300文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.close
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 積み込みを完了するには封印番号を入力してください。
- `invalid` (422): 封印「…」の形式が想定と違います。封印に印字された番号を確認してください。
- `conflict` (409): 封印…はすでに積み込み…で使われています。封印は再利用できません。番号を確認してください。
- `conflict` (409): 封印…は、この積み込みを再開したときに破棄されています。新しい封印を使ってください。
- `conflict` (409): トラックに積んだコンテナがありません：完了するものがありません。
- `conflict` (409): 完了できません：… 積み込むか、合意済みなら理由を付けて一部完了にしてください（承認が必要です）。
- `conflict` (409): 出荷オーダーは分割して出荷できません：… 残りを積むか、そのオーダーの分を降ろしてください。

### `load.create`

積み込みを計画します：運送会社、車両と積載量、トレーラーまたはナンバープレート、バース、出発時間帯、配送先。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `loadNumber` | テキスト (1～64文字) | いいえ |  |
| `carrierCode` | テキスト (1～64文字) | いいえ |  |
| `vehicleType` | 次のいずれか：`dry_van`, `reefer`, `flatbed`, `van` | いいえ | `"dry_van"` |
| `maxWeightKg` | 数値 (> 0) | いいえ |  |
| `maxVolumeM3` | 数値 (> 0) | いいえ |  |
| `maxPalletPositions` | 整数 (> 0) | いいえ |  |
| `trailerNumber` | テキスト (40文字以内) | いいえ |  |
| `plates` | テキスト (20文字以内) | いいえ |  |
| `driverName` | テキスト (120文字以内) | いいえ |  |
| `dockLocationCode` | テキスト (1～64文字) | いいえ |  |
| `departureFrom` | テキスト (形式 date-time) | いいえ |  |
| `departureTo` | テキスト (形式 date-time) | いいえ |  |
| `notes` | テキスト (500文字以内) | いいえ |  |
| `stops` | オブジェクトのリストのリスト (最大 100) | いいえ | `[]` |
| `stops[].sequence` | 整数 (> 0) | いいえ |  |
| `stops[].name` | テキスト (1～120文字) | はい |  |
| `stops[].customerCode` | テキスト (1～64文字) | いいえ |  |
| `stops[].shipTo` | オブジェクト | いいえ | `{}` |
| `stops[].shipTo.name` | テキスト (200文字以内) | いいえ |  |
| `stops[].shipTo.contact` | テキスト (200文字以内) | いいえ |  |
| `stops[].shipTo.phone` | テキスト (200文字以内) | いいえ |  |
| `stops[].shipTo.street` | テキスト (200文字以内) | いいえ |  |
| `stops[].shipTo.city` | テキスト (200文字以内) | いいえ |  |
| `stops[].shipTo.state` | テキスト (200文字以内) | いいえ |  |
| `stops[].shipTo.postalCode` | テキスト (200文字以内) | いいえ |  |
| `stops[].shipTo.country` | テキスト (200文字以内) | いいえ |  |
| `stops[].shipTo.reference` | テキスト (200文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 出発時間帯の終わりが始まりより前になっています。
- `conflict` (409): 積み込み…はすでに存在します。

### `load.reopen`

まだ出発していない完了済みの積み込みを再開します。封印は破棄扱いになります（履歴に残ります）。理由と承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.reopen` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.reopen
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.scan`

コンテナ（箱またはパレット）をスキャンしてトラックに積みます。別の積み込みのもの、準備ができていないもの、重複したものは拒否し、配送先の順序をチェックします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.scan` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `containerCode` | テキスト (1～64文字) | はい |
| `dockLocationCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.scan
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): あなたはバース…にいますが、積み込み…は別のバースです。
- `not_found` (404): コンテナ「…」が見つかりません。
- `conflict` (409): コンテナ…は積み込み…に積まれています。このトラックのものではありません。
- `conflict` (409): コンテナ…はどの積み込みにも割り当てられていません。そのオーダーの割り当てを監督者に依頼してください。
- `conflict` (409): コンテナ…は積み込み…（配送先…）のものです。このトラックに積まないでください。
- `conflict` (409): コンテナ…はまだ開いています。積む前に梱包で閉じてください。
- `conflict` (409): コンテナ…は出荷済みです。
- `conflict` (409): コンテナ…の準備ができていません：…

### `load.ship`

完了した積み込みを出荷します。配送先と荷主ごとにオーダーの出荷を呼び出し、配送先ごとの詳細を通知します（EDI 856）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.ship` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.ship
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 完了後に変更がありました：… 積み込みを再開して確認してください。
- `conflict` (409): 積み込みに出荷するオーダーがありません。

### `load.start`

ハンディでトラックの積み込みを開始します。積み込みと、そのバースをスキャンします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.start` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `loadNumber` | テキスト (1～64文字) | はい |
| `dockLocationCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "loadNumber": "DOC-1001",
    "dockLocationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): この倉庫に積み込み「…」が見つかりません。
- `conflict` (409): 積み込み…はバース…にあり、…ではありません。トラックが移動した場合は、監督者がバースを変更します。

### `load.stop_add`

積み込みに配送先（届け先）を追加します。順番は配送順で、1が最初に届けられます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.stop_add` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |  |
| `sequence` | 整数 (> 0) | いいえ |  |
| `name` | テキスト (1～120文字) | はい |  |
| `customerCode` | テキスト (1～64文字) | いいえ |  |
| `shipTo` | オブジェクト | いいえ | `{}` |
| `shipTo.name` | テキスト (200文字以内) | いいえ |  |
| `shipTo.contact` | テキスト (200文字以内) | いいえ |  |
| `shipTo.phone` | テキスト (200文字以内) | いいえ |  |
| `shipTo.street` | テキスト (200文字以内) | いいえ |  |
| `shipTo.city` | テキスト (200文字以内) | いいえ |  |
| `shipTo.state` | テキスト (200文字以内) | いいえ |  |
| `shipTo.postalCode` | テキスト (200文字以内) | いいえ |  |
| `shipTo.country` | テキスト (200文字以内) | いいえ |  |
| `shipTo.reference` | テキスト (200文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.stop_add
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "name": "Nombre de ejemplo"
  }
}
```

### `load.stop_resequence`

配送先の配送順を変更します。奥に積むものが変わるため、コンテナを積む前だけ可能です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.stop_resequence` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `sequences` | 整数 (> 0)のリスト (最小 1, 最大 100) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.stop_resequence
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sequences": [
      1
    ],
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): トラックにはすでにコンテナが…個積まれています：今順序を変えると、配送がふさがれてしまいます。先に降ろしてください。
- `invalid` (422): 現在の配送先（…）をすべて、新しい順番で重複なく指定してください。

### `load.unassign`

積み込みから出荷オーダーを外します（理由が必要）。トラックにコンテナがすでに積まれている場合は、先に降ろす必要があります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.unassign` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `orderNumber` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.unassign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderNumber": "DOC-1001",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 積み込み…に出荷オーダー…が見つかりません。
- `conflict` (409): オーダー…のコンテナがトラックに積まれています（…）。先に降ろしてください。

### `load.unload_container`

積み込んだコンテナを降ろします（一部荷降ろし）。誰が、いつ、なぜ行ったかが記録されます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.unload_container` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |  |
| `containerCode` | テキスト (1～64文字) | はい |  |
| `reason` | テキスト (3～300文字) | はい |  |
| `removeOrder` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.unload_container
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 積み込み…に積まれたコンテナ…が見つかりません。
- `conflict` (409): オーダーにはまだコンテナ…個が積まれています。積み込みから外すには、それも降ろしてください。

### `load.update`

まだ出発していない積み込みの運送会社、ドライバー、出発時間帯、メモを変更します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `load.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `driverName` | テキスト (120文字以内) | いいえ |
| `departureFrom` | テキスト (形式 date-time) | いいえ |
| `departureTo` | テキスト (形式 date-time) | いいえ |
| `notes` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/load.update
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 出発時間帯の終わりが始まりより前になっています。

## 照会（閲覧のみ）

### `view.load`

積み込みの詳細：配送先、オーダー、コンテナ（積載済みまたは未積載）、重量、積載量。

閲覧のみ。権限：`view.load`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.load
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 積み込みが見つかりません。

### `view.load_documents`

印刷用の積み込み書類：積荷目録、運送状／bill of lading、フォークリフト担当向けの積み込みリスト（HTMLとテキスト）。

閲覧のみ。権限：`view.load_documents`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `loadId` | テキスト (形式 uuid) | はい |
| `document` | 次のいずれか：`manifest`, `bol`, `loading_list` | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.load_documents
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "document": "manifest"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 積み込みが見つかりません。

### `view.loads`

倉庫の積み込みと、その積み込みの進み具合。

閲覧のみ。権限：`view.loads`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `status` | テキスト | いいえ |  |
| `limit` | 整数 (≥ 1, ≤ 1000) | いいえ | `200` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.loads
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
