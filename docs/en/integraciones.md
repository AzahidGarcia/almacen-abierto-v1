<!-- fuente: docs/integraciones.md e6712c80e611 -->
# Integrations guide

[Español](../integraciones.md) · **English** · [简体中文](../zh-CN/integraciones.md) · [日本語](../ja/integraciones.md) · [Português](../pt-BR/integraciones.md) · [Deutsch](../de/integraciones.md)

## The idea

Each external system (ERP, online store, EDI partner) is an **endpoint**.
What it sends lands in an **inbox** with its envelope, is translated through a
**versioned mapping** into a WMS command and stays linked to the result. What
the WMS reports goes out as a **signed webhook**. That way an external instruction is never
mistaken for another:

1. Required envelope: endpoint, `X-Almacen-Message-Id` (unique) and
   `X-Almacen-Message-Type` with a version (`pedido@1`).
2. The type picks the exact mapping. Without a mapping, the message is marked failed with the
   reason; it's never guessed.
3. The same id is processed once. If it arrives again with different content, it's
   rejected.
4. HMAC signature with a timestamp (if the endpoint requires it); the secret lives in an
   environment variable.
5. The command runs with the permissions of the endpoint's API key. An
   integration can't trigger destructive commands.

## Step by step

```text
apikey.create   { name: "erp", permissions: ["order.create", "asn.create"] }
endpoint.create { code: "ERP", name: "ERP", secretEnv: "ERP_SECRET", apiKeyName: "erp" }
mapping.publish { endpointCode: "ERP", messageType: "pedido@1", targetCommand: "order.create", mapping: {...} }
```

Set `ERP_SECRET` (16+ characters) in the server's environment.

## Declarative mapping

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

Types: `string`, `number`, `boolean`, `date`. Options: `const`, `map`,
`default`, `required`, `trim`, `upper`. In Integrations → New mapping you
test it against a sample message before publishing it. Each publication is
a new version; failed messages are reprocessed with the current version.

## Sending a message

```bash
BODY='{"id":"WEB-1001","partidas":[{"sku":"A1","cantidad":2}]}'
TS=$(date +%s)
SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$ERP_SECRET" | cut -d' ' -f2)"
curl -X POST https://tu-almacen/api/integrations/ERP/messages \
  -H "Authorization: Bearer $LLAVE_API" -H 'Content-Type: application/json' \
  -H 'X-Almacen-Message-Id: WEB-1001' -H 'X-Almacen-Message-Type: pedido@1' \
  -H "X-Almacen-Timestamp: $TS" -H "X-Almacen-Signature: $SIG" --data "$BODY"
```

Responses: 201 processed, 200 repeat (returns the original result),
409 same id with different content, 422 failed (with the reason), 403 signature.

## EDI X12

- Inbound: **940** (warehouse shipping order → order) and **943** (stock transfer shipment advice →
  ASN). `mapping.install_x12_defaults` installs the mappings for a warehouse.
  Send the file with `Content-Type: application/edi-x12`; if there's no
  `X-Almacen-Message-Id`, the file's control numbers are used.
- Outbound via webhook with `format: "x12"`: **945** (`order.shipped`), **856**
  (`order.shipped`), **944** (`receipt.closed`) and **846**
  (`inventory.snapshot`, published by `inventory.publish_snapshot`).
- The parser is strict: if the SE/GE/IEA counts don't match, it rejects the
  whole file.
- **SFTP**: mount the partner's SFTP with the operating system (rclone, sshfs)
  at `EDI_INBOX_DIR/<ORG>/<ENDPOINT>/`. Each file is processed and moved to
  `procesados/` or `fallidos/` (processed or failed); nothing is deleted. The endpoint needs an assigned API
  key and `requireSignature: false` (the SFTP channel protects it).

## Webhooks

`webhook.subscribe { endpointCode, url, eventTypes: ["order.shipped"], format }`.
Only `https`, never toward the internal network (unless `WEBHOOK_ALLOW_PRIVATE=true`),
without following redirects. Each notification carries `X-Almacen-Event-Id`,
`X-Almacen-Event-Type`, `X-Almacen-Timestamp` and `X-Almacen-Signature`
(same formula as above). It's retried with increasing backoff; use the event's
id to ignore repeats.

Events: `order.created`, `order.cancelled`, `order.shipped`, `wave.released`,
`pick.short`, `asn.created`, `receipt.closed`, `receipt.voided`,
`return.received`, `inventory.corrected`, `inventory.snapshot`, `lot.held`,
`item.created`, `crossdock.done`, `approval.executed`, `approval.rejected`.
