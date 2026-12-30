<!-- fuente: docs/integraciones.md e6712c80e611 -->
# 外部連携ガイド

[Español](../integraciones.md) · [English](../en/integraciones.md) · [简体中文](../zh-CN/integraciones.md) · **日本語** · [Português](../pt-BR/integraciones.md) · [Deutsch](../de/integraciones.md)

## 考え方

外部のシステム（ERP、ネットショップ、EDIの取引先）はそれぞれ1つの**エンドポイント**です。
送られてきたものは封筒（エンベロープ）つきで**受信箱**に入り、**バージョン管理された
マッピング**でWMSのコマンドに変換され、その結果と結びつけられます。
WMSからの通知は**署名つきWebhook**として出ていきます。こうして、外部からの指示が
ほかの指示と取り違えられることはありません。

1. 必須のエンベロープ：エンドポイント、`X-Almacen-Message-Id`（一意）、
   バージョンつきの`X-Almacen-Message-Type`（`pedido@1`）。
2. 種類によって、使うマッピングが厳密に決まります。マッピングがなければ、メッセージは
   理由つきで失敗扱いになります。推測は決してしません。
3. 同じIDは1回だけ処理します。同じIDが別の内容で届いたら、
   拒否します。
4. 日時つきのHMAC署名（エンドポイントが求める場合）。シークレットは
   環境変数に置きます。
5. コマンドは、エンドポイントのAPIキーの権限で実行されます。
   外部連携から破壊的なコマンドを起動することはできません。

## 手順

```text
apikey.create   { name: "erp", permissions: ["order.create", "asn.create"] }
endpoint.create { code: "ERP", name: "ERP", secretEnv: "ERP_SECRET", apiKeyName: "erp" }
mapping.publish { endpointCode: "ERP", messageType: "pedido@1", targetCommand: "order.create", mapping: {...} }
```

サーバーの環境に`ERP_SECRET`（16文字以上）を設定してください。

## 宣言的なマッピング

```json
{
  "fields": {
    "warehouseCode": { "const": "CDMX" },
    "orderNumber": { "path": "$.id", "required": true },
    "shipTo.name": "$.cliente.nombre",
    "priority": { "path": "$.urgente", "map": { "true": 10 }, "default": 50 }
  },
  "arrays": {
    "lines": { "from": "$.partidas", "fields": { "sku": "$.sku", "qty": { "path": "$.cantidad", "type": "number" } } }
  }
}
```

型：`string`、`number`、`boolean`、`date`。オプション：`const`、`map`、
`default`、`required`、`trim`、`upper`。外部連携 → 新しいマッピングで、公開する前に
サンプルのメッセージに対してテストできます。公開するたびに
新しいバージョンになります。失敗したメッセージは、現行のバージョンで再処理します。

## メッセージを送る

```bash
BODY='{"id":"WEB-1001","partidas":[{"sku":"A1","cantidad":2}]}'
TS=$(date +%s)
SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$ERP_SECRET" | cut -d' ' -f2)"
curl -X POST https://tu-almacen/api/integrations/ERP/messages \
  -H "Authorization: Bearer $LLAVE_API" -H 'Content-Type: application/json' \
  -H 'X-Almacen-Message-Id: WEB-1001' -H 'X-Almacen-Message-Type: pedido@1' \
  -H "X-Almacen-Timestamp: $TS" -H "X-Almacen-Signature: $SIG" --data "$BODY"
```

応答：201 処理済み、200 重複（元の結果を返す）、
409 同じIDで別の内容、422 失敗（理由つき）、403 署名エラー。

## EDI X12

- 受信：**940**（出荷指示 → 出荷オーダー）と**943**（出荷通知 →
  ASN）。`mapping.install_x12_defaults`で倉庫用のマッピングをインストールします。
  ファイルは`Content-Type: application/edi-x12`で送ってください。
  `X-Almacen-Message-Id`がなければ、ファイルの制御番号を使います。
- 送信は`format: "x12"`のWebhookで：**945**（`order.shipped`）、**856**
  （`order.shipped`）、**944**（`receipt.closed`）、**846**
  （`inventory.snapshot`。`inventory.publish_snapshot`が発行）。
- 読み取りは厳格です。SE/GE/IEAの件数が合わなければ、ファイル全体を
  拒否します。
- **SFTP**：取引先のSFTPを、OSの機能（rclone、sshfs）で
  `EDI_INBOX_DIR/<ORG>/<ENDPOINT>/`にマウントします。各ファイルは処理されてから
  `procesados/`（処理済み）か`fallidos/`（失敗）に移されます。何も削除されません。
  エンドポイントには割り当て済みのAPIキーと`requireSignature: false`が必要です（SFTPの経路が保護するため）。

## Webhook

`webhook.subscribe { endpointCode, url, eventTypes: ["order.shipped"], format }`。
`https`のみ、内部ネットワークへは送りません（`WEBHOOK_ALLOW_PRIVATE=true`の場合を除く）。
リダイレクトはたどりません。各通知には`X-Almacen-Event-Id`、
`X-Almacen-Event-Type`、`X-Almacen-Timestamp`、`X-Almacen-Signature`がつきます
（計算式は上と同じ）。再試行の間隔は少しずつ伸びます。重複を無視するには
イベントのIDを使ってください。

イベント：`order.created`、`order.cancelled`、`order.shipped`、`wave.released`、
`pick.short`、`asn.created`、`receipt.closed`、`receipt.voided`、
`return.received`、`inventory.corrected`、`inventory.snapshot`、`lot.held`、
`item.created`、`crossdock.done`、`approval.executed`、`approval.rejected`。
