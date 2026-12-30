<!-- fuente: docs/integraciones.md e6712c80e611 -->
# Guia de integrações

[Español](../integraciones.md) · [English](../en/integraciones.md) · [简体中文](../zh-CN/integraciones.md) · [日本語](../ja/integraciones.md) · **Português** · [Deutsch](../de/integraciones.md)

## A ideia

Cada sistema externo (ERP, loja virtual, parceiro EDI) é um **endpoint**.
O que ele envia entra em uma **caixa de entrada** com o seu envelope, é traduzido com um
**mapeamento versionado** para um comando do WMS e fica ligado ao resultado. O que
o WMS notifica sai como **webhook assinado**. Assim uma instrução externa nunca
se confunde com outra:

1. Envelope obrigatório: endpoint, `X-Almacen-Message-Id` (único) e
   `X-Almacen-Message-Type` com versão (`pedido@1`).
2. O tipo escolhe o mapeamento exato. Sem mapeamento, a mensagem fica como falha com o
   motivo; nunca se adivinha.
3. O mesmo id é processado uma vez. Se chegar repetido com outro conteúdo, é
   recusado.
4. Assinatura HMAC com data (se o endpoint pedir); o segredo fica em uma
   variável de ambiente.
5. O comando roda com as permissões da chave de API do endpoint. Uma
   integração não pode disparar comandos destrutivos.

## Passo a passo

```text
apikey.create   { name: "erp", permissions: ["order.create", "asn.create"] }
endpoint.create { code: "ERP", name: "ERP", secretEnv: "ERP_SECRET", apiKeyName: "erp" }
mapping.publish { endpointCode: "ERP", messageType: "pedido@1", targetCommand: "order.create", mapping: {...} }
```

Defina `ERP_SECRET` (16+ caracteres) no ambiente do servidor.

## Mapeamento declarativo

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

Tipos: `string`, `number`, `boolean`, `date`. Opções: `const`, `map`,
`default`, `required`, `trim`, `upper`. Em Integrações → Novo mapeamento você
o testa contra uma mensagem de exemplo antes de publicá-lo. Cada publicação é
uma versão nova; as mensagens com falha são reprocessadas com a versão vigente.

## Enviar uma mensagem

```bash
BODY='{"id":"WEB-1001","partidas":[{"sku":"A1","cantidad":2}]}'
TS=$(date +%s)
SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$ERP_SECRET" | cut -d' ' -f2)"
curl -X POST https://tu-almacen/api/integrations/ERP/messages \
  -H "Authorization: Bearer $LLAVE_API" -H 'Content-Type: application/json' \
  -H 'X-Almacen-Message-Id: WEB-1001' -H 'X-Almacen-Message-Type: pedido@1' \
  -H "X-Almacen-Timestamp: $TS" -H "X-Almacen-Signature: $SIG" --data "$BODY"
```

Respostas: 201 processada, 200 repetida (devolve o resultado original),
409 mesmo id com outro conteúdo, 422 falha (com o motivo), 403 assinatura.

## EDI X12

- Entram: **940** (ordem de expedição → pedido) e **943** (aviso de expedição →
  ASN). `mapping.install_x12_defaults` instala os mapeamentos para um armazém.
  Envie o arquivo com `Content-Type: application/edi-x12`; se não houver
  `X-Almacen-Message-Id`, são usados os números de controle do arquivo.
- Saem por webhook com `format: "x12"`: **945** (`order.shipped`), **856**
  (`order.shipped`), **944** (`receipt.closed`) e **846**
  (`inventory.snapshot`, publicado por `inventory.publish_snapshot`).
- O leitor é rigoroso: se as contagens SE/GE/IEA não batem, ele recusa o
  arquivo inteiro.
- **SFTP**: monte o SFTP do parceiro com o sistema operacional (rclone, sshfs)
  em `EDI_INBOX_DIR/<ORG>/<ENDPOINT>/`. Cada arquivo é processado e movido para
  `procesados/` ou `fallidos/`; nada é apagado. O endpoint precisa de uma chave de
  API atribuída e de `requireSignature: false` (o canal SFTP o protege).

## Webhooks

`webhook.subscribe { endpointCode, url, eventTypes: ["order.shipped"], format }`.
Só `https`, nunca para a rede interna (salvo `WEBHOOK_ALLOW_PRIVATE=true`),
sem seguir redirecionamentos. Cada notificação leva `X-Almacen-Event-Id`,
`X-Almacen-Event-Type`, `X-Almacen-Timestamp` e `X-Almacen-Signature`
(mesma fórmula de cima). Há novas tentativas com espera crescente; use o id do
evento para ignorar repetidos.

Eventos: `order.created`, `order.cancelled`, `order.shipped`, `wave.released`,
`pick.short`, `asn.created`, `receipt.closed`, `receipt.voided`,
`return.received`, `inventory.corrected`, `inventory.snapshot`, `lot.held`,
`item.created`, `crossdock.done`, `approval.executed`, `approval.rejected`.
