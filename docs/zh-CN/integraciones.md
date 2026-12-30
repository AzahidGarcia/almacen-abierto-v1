<!-- fuente: docs/integraciones.md e6712c80e611 -->
# 集成指南

[Español](../integraciones.md) · [English](../en/integraciones.md) · **简体中文** · [日本語](../ja/integraciones.md) · [Português](../pt-BR/integraciones.md) · [Deutsch](../de/integraciones.md)

## 思路

每个外部系统（ERP、网店、EDI 合作方）都是一个 **endpoint**。
它发来的东西连同信封一起进入一个**收件箱**，通过一个**有版本的映射**转换成 WMS 的命令，
并与执行结果关联起来。WMS 发出的通知以**签名的 webhook** 形式发出。
这样，一条外部指令永远不会和另一条搞混：

1. 信封必填：endpoint、`X-Almacen-Message-Id`（唯一）和
   带版本的 `X-Almacen-Message-Type`（`pedido@1`）。
2. 类型决定用哪一个映射。没有映射时，消息标为失败并写明
   原因；绝不靠猜。
3. 同一个 id 只处理一次。如果重复到来但内容不同，就拒绝。
4. 带时间戳的 HMAC 签名（如果该 endpoint 要求）；密钥放在
   环境变量里。
5. 命令以该 endpoint 的 API 密钥的权限执行。集成无法触发破坏性命令。

## 逐步操作

```text
apikey.create   { name: "erp", permissions: ["order.create", "asn.create"] }
endpoint.create { code: "ERP", name: "ERP", secretEnv: "ERP_SECRET", apiKeyName: "erp" }
mapping.publish { endpointCode: "ERP", messageType: "pedido@1", targetCommand: "order.create", mapping: {...} }
```

在服务器的环境中定义 `ERP_SECRET`（16 个字符以上）。

## 声明式映射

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

类型：`string`、`number`、`boolean`、`date`。选项：`const`、`map`、
`default`、`required`、`trim`、`upper`。在“集成 → 新建映射”中，
发布前可以用一条示例消息测试它。每次发布都是一个新版本；
失败的消息会用当前生效的版本重新处理。

## 发送一条消息

```bash
BODY='{"id":"WEB-1001","partidas":[{"sku":"A1","cantidad":2}]}'
TS=$(date +%s)
SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$ERP_SECRET" | cut -d' ' -f2)"
curl -X POST https://tu-almacen/api/integrations/ERP/messages \
  -H "Authorization: Bearer $LLAVE_API" -H 'Content-Type: application/json' \
  -H 'X-Almacen-Message-Id: WEB-1001' -H 'X-Almacen-Message-Type: pedido@1' \
  -H "X-Almacen-Timestamp: $TS" -H "X-Almacen-Signature: $SIG" --data "$BODY"
```

响应：201 已处理，200 重复（返回原来的结果），
409 同一 id 但内容不同，422 失败（附原因），403 签名错误。

## EDI X12

- 入站：**940**（发运指令 → 订单）和 **943**（发运通知 →
  ASN）。`mapping.install_x12_defaults` 为一个仓库安装这些映射。
  发送文件时用 `Content-Type: application/edi-x12`；如果没有
  `X-Almacen-Message-Id`，就用文件里的控制号。
- 出站通过 `format: "x12"` 的 webhook：**945**（`order.shipped`）、**856**
  （`order.shipped`）、**944**（`receipt.closed`）和 **846**
  （`inventory.snapshot`，由 `inventory.publish_snapshot` 发布）。
- 解析器很严格：如果 SE/GE/IEA 的计数对不上，就拒绝整个文件。
- **SFTP**：用操作系统（rclone、sshfs）把合作方的 SFTP 挂载到
  `EDI_INBOX_DIR/<ORG>/<ENDPOINT>/`。每个文件处理后会被移到
  `procesados/` 或 `fallidos/`；什么都不删除。该 endpoint 需要分配
  API 密钥，并设置 `requireSignature: false`（由 SFTP 通道保护）。

## Webhook

`webhook.subscribe { endpointCode, url, eventTypes: ["order.shipped"], format }`。
只允许 `https`，绝不发往内网（除非 `WEBHOOK_ALLOW_PRIVATE=true`），
不跟随重定向。每条通知都带 `X-Almacen-Event-Id`、
`X-Almacen-Event-Type`、`X-Almacen-Timestamp` 和 `X-Almacen-Signature`
（公式和上面相同）。失败会以逐渐拉长的间隔重试；请用事件 id 忽略重复。

事件：`order.created`、`order.cancelled`、`order.shipped`、`wave.released`、
`pick.short`、`asn.created`、`receipt.closed`、`receipt.voided`、
`return.received`、`inventory.corrected`、`inventory.snapshot`、`lot.held`、
`item.created`、`crossdock.done`、`approval.executed`、`approval.rejected`。
