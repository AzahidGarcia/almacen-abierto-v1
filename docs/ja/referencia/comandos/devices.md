# 外部機器

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/devices.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：13 · クエリ：6

## コマンド

### `device.archive`

機器をアーカイブします。トークンはすぐに使えなくなり、保留中の指示はキャンセルされます。何も削除しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.manage` | いいえ | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `device.command_ack`

機器が指示を確認（ok）または拒否（理由付き）します。POST /api/devices/commands/:id/ack のルートでだけ使います。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.io` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `commandId` | テキスト (形式 uuid) | はい |
| `ok` | はい・いいえ | はい |
| `reason` | テキスト (200文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.command_ack
Content-Type: application/json

{
  "input": {
    "commandId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "ok": false
  }
}
```

### `device.commands_take`

機器（またはそのゲートウェイ）が保留中の指示を取得し、送信済みになります。GET /api/devices/commands のルートでだけ使います。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.io` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `limit` | 整数 (≥ 1, ≤ 100) | いいえ | `50` |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.commands_take
Content-Type: application/json

{
  "input": {}
}
```

### `device.dispatch_robots`

ロボットがあるゾーンから出る棚入れ・補充・移動の作業を、ロボットのフリートに送ります（設定 devices.robot_fleet）。ワーカーが実行します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.manage` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `limit` | 整数 (≥ 1, ≤ 500) | いいえ | `100` |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.dispatch_robots
Content-Type: application/json

{
  "input": {}
}
```

### `device.event`

機器が規定のイベント（スキャン、重量、RFID、仕分け、ランプ、音声、ロボット…）を報告します。ルート POST /api/devices/events だけが使います。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.io` | いいえ | いいえ | いいえ | core |

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/commands/device.event
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "deviceCode": "CODIGO-1",
    "at": "2026-01-15T08:00:00Z",
    "type": "heartbeat"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): このイベントは別の機器のものです。

### `device.exception_resolve`

機器の例外（振り分け失敗、期限切れの指示、ロボットのエラー）を、行った対応を付けて閉じます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.resolve` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |
| `resolution` | テキスト (3～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.exception_resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 例外が見つかりません。
- `conflict` (409): 例外はすでに閉じていました。

### `device.expire_commands`

期限内にどの機器も確認しなかった指示を期限切れにし、それぞれに例外を作成します。ワーカーが数秒ごとに実行します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.manage` | いいえ | いいえ | いいえ | core |

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/commands/device.expire_commands
Content-Type: application/json

{
  "input": {}
}
```

### `device.register`

外部機器（スキャナー、プリンター、はかり、RFID、コンベヤー、ソーター、音声、ランプ、ロボット）を登録します。トークンは1回だけ返します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.manage` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | はい |  |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | はい |  |
| `name` | テキスト (1～120文字) | はい |  |
| `kind` | 次のいずれか：`scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other` | はい |  |
| `protocol` | 次のいずれか：`keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050` | はい |  |
| `config` | オブジェクト | いいえ | `{}` |
| `assignedUsername` | テキスト (80文字以内) | いいえ |  |
| `stationLocationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | いいえ |  |
| `gatewayCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "scanner",
    "protocol": "keyboard_wedge"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): コード…の機器がすでにあります。

### `device.rotate_token`

機器に新しいトークンを発行します（一度だけ表示されます）。古いトークンはすぐに、または指定した猶予時間（分）のあとに使えなくなります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.manage` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | はい |  |
| `graceMinutes` | 整数 (≥ 0, ≤ 1440) | いいえ | `0` |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.rotate_token
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `device.say`

音声システムで作業者に音声メッセージを送ります（例：エラーの理由）。イベントのルートだけが使います。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.io` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `operator` | テキスト (64文字以内) | はい |
| `text` | テキスト (1～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.say
Content-Type: application/json

{
  "input": {
    "operator": "texto",
    "text": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 話せるのは音声機器だけです。

### `device.test`

機器にテスト指示を送ります。結果は機器が確認したときに届きます（クエリ view.device_command またはルート /api/device-tools/test を参照）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.manage` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.test
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 機器…は無効になっています。

### `device.update`

機器の名前、設定、担当オペレーター、ステーション、ゲートウェイ、状態（有効／無効）を変更します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `device.manage` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | はい |
| `name` | テキスト (1～120文字) | いいえ |
| `config` | オブジェクト | いいえ |
| `status` | 次のいずれか：`active`, `disabled` | いいえ |
| `assignedUsername` | テキスト (80文字以内) または 空（null） | いいえ |
| `stationLocationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) または 空（null） | いいえ |
| `gatewayCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) または 空（null） | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/device.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 機器を自分自身のゲートウェイにはできません。

### `lpn.epc_set`

LPNのEPC（RFIDタグ）を書き込み、RFIDの1回の読み取りでパレットや箱を丸ごと認識できるようにします。EPCが空＝削除。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.epc_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `epc` | テキスト (80文字以内) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.epc_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "epc": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): EPCは16進数（8〜64文字）でなければなりません。
- `not_found` (404): LPN「…」が見つかりません。

## 照会（閲覧のみ）

### `me.device_input`

あなたの機器（リング型スキャナー、はかり、RFIDリーダー）が直近数分間にハンディへ送った内容。最後に確認したID以降の分です。

閲覧のみ。権限：`me.device_input`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `afterId` | 整数 (≥ 0) | いいえ | `0` |
| `limit` | 整数 (≥ 1, ≤ 200) | いいえ | `50` |

最小の例（必須項目のみ）：

```http
POST /api/queries/me.device_input
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_activity`

機器のログ：受信したイベントと各指示（待機中、送信済み、確認済み、期限切れ）とその結果。新しい順に表示します。

閲覧のみ。権限：`device.view`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト | いいえ |  |
| `warehouseCode` | テキスト | いいえ |  |
| `beforeId` | 整数 (> 0) | いいえ |  |
| `limit` | 整数 (≥ 1, ≤ 1000) | いいえ | `200` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.device_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_command`

機器への指示の状態（待機中、送信済み、確認済み、失敗、期限切れ）とその理由。

閲覧のみ。権限：`device.view`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.device_command
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 指示が見つかりません。

### `view.device_exceptions`

対応が必要な機器の例外：ソーターの振り分け失敗、未確認の指示、エラーのロボット。

閲覧のみ。権限：`device.view`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト | はい |  |
| `status` | 次のいずれか：`open`, `resolved`, `all` | いいえ | `"open"` |
| `limit` | 整数 (≤ 1000) | いいえ | `200` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.device_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.devices`

登録済みの機器と、その状態、最後の通信、最後の重量、保留中の指示、未解決の例外。トークンは表示しません。

閲覧のみ。権限：`device.view`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト | いいえ |  |
| `includeArchived` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.devices
Content-Type: application/json

{
  "input": {}
}
```

### `view.station_weight`

はかりの最新の重量（例：梱包台や重量入庫のはかり）。kg単位で、安定していたかどうかも示します。

閲覧のみ。権限：`view.station_weight`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト | はい |  |
| `deviceCode` | テキスト | はい |  |
| `maxAgeSeconds` | 整数 (≥ 1, ≤ 3600) | いいえ | `30` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.station_weight
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "deviceCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): はかり「…」が見つかりません。
