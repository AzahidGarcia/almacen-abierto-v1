# Guía de integraciones

## La idea

Cada sistema externo (ERP, tienda en línea, socio EDI) es un **endpoint**.
Lo que manda entra a una **bandeja** con su sobre, se traduce con un
**mapeo versionado** a un comando del WMS y queda ligado al resultado. Lo que
el WMS avisa sale como **webhook firmado**. Así una instrucción externa nunca
se confunde con otra:

1. Sobre obligatorio: endpoint, `X-Almacen-Message-Id` (único) y
   `X-Almacen-Message-Type` con versión (`pedido@1`).
2. El tipo elige el mapeo exacto. Sin mapeo, el mensaje queda fallido con el
   motivo; nunca se adivina.
3. El mismo id se procesa una vez. Si llega repetido con otro contenido, se
   rechaza.
4. Firma HMAC con fecha (si el endpoint la pide); el secreto vive en una
   variable de entorno.
5. El comando corre con los permisos de la llave de API del endpoint. Una
   integración no puede disparar comandos destructivos.

## Paso a paso

```text
apikey.create   { name: "erp", permissions: ["order.create", "asn.create"] }
endpoint.create { code: "ERP", name: "ERP", secretEnv: "ERP_SECRET", apiKeyName: "erp" }
mapping.publish { endpointCode: "ERP", messageType: "pedido@1", targetCommand: "order.create", mapping: {...} }
```

Define `ERP_SECRET` (16+ caracteres) en el entorno del servidor.

## Mapeo declarativo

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

Tipos: `string`, `number`, `boolean`, `date`. Opciones: `const`, `map`,
`default`, `required`, `trim`, `upper`. En Integraciones → Nuevo mapeo lo
pruebas contra un mensaje de ejemplo antes de publicarlo. Cada publicación es
una versión nueva; los mensajes fallidos se reprocesan con la versión vigente.

## Enviar un mensaje

```bash
BODY='{"id":"WEB-1001","partidas":[{"sku":"A1","cantidad":2}]}'
TS=$(date +%s)
SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$ERP_SECRET" | cut -d' ' -f2)"
curl -X POST https://tu-almacen/api/integrations/ERP/messages \
  -H "Authorization: Bearer $LLAVE_API" -H 'Content-Type: application/json' \
  -H 'X-Almacen-Message-Id: WEB-1001' -H 'X-Almacen-Message-Type: pedido@1' \
  -H "X-Almacen-Timestamp: $TS" -H "X-Almacen-Signature: $SIG" --data "$BODY"
```

Respuestas: 201 procesado, 200 repetido (devuelve el resultado original),
409 mismo id con otro contenido, 422 fallido (con el motivo), 403 firma.

## EDI X12

- Entran: **940** (orden de embarque → pedido) y **943** (aviso de embarque →
  ASN). `mapping.install_x12_defaults` instala los mapeos para un almacén.
  Manda el archivo con `Content-Type: application/edi-x12`; si no hay
  `X-Almacen-Message-Id`, se usan los números de control del archivo.
- Salen por webhook con `format: "x12"`: **945** (`order.shipped`), **856**
  (`order.shipped`), **944** (`receipt.closed`) y **846**
  (`inventory.snapshot`, que publica `inventory.publish_snapshot`).
- El lector es estricto: si los conteos SE/GE/IEA no cuadran, rechaza el
  archivo completo.
- **SFTP**: monta el SFTP del socio con el sistema operativo (rclone, sshfs)
  en `EDI_INBOX_DIR/<ORG>/<ENDPOINT>/`. Cada archivo se procesa y se mueve a
  `procesados/` o `fallidos/`; nada se borra. El endpoint necesita llave de
  API asignada y `requireSignature: false` (lo protege el canal SFTP).

## Webhooks

`webhook.subscribe { endpointCode, url, eventTypes: ["order.shipped"], format }`.
Solo `https`, nunca hacia la red interna (salvo `WEBHOOK_ALLOW_PRIVATE=true`),
sin seguir redirecciones. Cada aviso lleva `X-Almacen-Event-Id`,
`X-Almacen-Event-Type`, `X-Almacen-Timestamp` y `X-Almacen-Signature`
(misma fórmula que arriba). Se reintenta con espera creciente; usa el id del
evento para ignorar repetidos.

Eventos: `order.created`, `order.cancelled`, `order.shipped`, `wave.released`,
`pick.short`, `asn.created`, `receipt.closed`, `receipt.voided`,
`return.received`, `inventory.corrected`, `inventory.snapshot`, `lot.held`,
`item.created`, `crossdock.done`, `approval.executed`, `approval.rejected`.
