# Integrações, EDI e webhooks

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/integrations.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 8 · Consultas: 7

## Comandos

### `endpoint.archive`

Desativa um sistema externo: deixa de aceitar as mensagens dele.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `endpoint.archive` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/endpoint.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o endpoint "…".
- `not_found` (404): Não encontrei o comando "…".
- `forbidden` (403): "…" é destrutivo e não pode ser disparado por uma integração.

### `endpoint.create`

Registra um sistema externo (ERP, loja, parceiro EDI) que envia ou recebe mensagens.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `endpoint.create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres) | sim |  |
| `name` | texto (1 a 120 caracteres) | sim |  |
| `secretEnv` | texto (padrão `^[A-Z][A-Z0-9_]{2,63}$`) | não |  |
| `requireSignature` | sim/não | não | `true` |
| `apiKeyName` | texto | não |  |
| `x12SenderId` | texto (até 15 caracteres) | não |  |
| `x12ReceiverId` | texto (até 15 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/endpoint.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Se você pedir assinatura, indique a variável de ambiente onde fica o segredo (secretEnv).
- `not_found` (404): Não encontrei a chave de API "…".

### `integration.reprocess`

Processa de novo uma mensagem com falha usando o mapeamento vigente (por exemplo, depois de corrigir o mapeamento ou cadastrar o item).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `integration.reprocess` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `inboxId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/integration.reprocess
Content-Type: application/json

{
  "input": {
    "inboxId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a mensagem.
- `conflict` (409): A mensagem está …; só são reprocessadas as rejeitadas ou em revisão.

### `inventory.publish_snapshot`

Publica o estoque disponível por item (evento inventory.snapshot; em X12 sai como 846).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.publish_snapshot` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.publish_snapshot
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.install_x12_defaults`

Instala mapeamentos prontos para EDI 940 (pedido de saída) e 943 (aviso de chegada).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `mapping.install_x12_defaults` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `endpointCode` | texto (1 a 64 caracteres) | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/mapping.install_x12_defaults
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.publish`

Publica uma versão nova do mapeamento de um tipo de mensagem para um comando. As versões anteriores são mantidas.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `mapping.publish` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `endpointCode` | texto (1 a 64 caracteres) | sim |  |
| `messageType` | texto (padrão `^[a-z0-9_.-]+@[0-9]+$`) | sim |  |
| `targetCommand` | texto (1 a 64 caracteres) | sim |  |
| `mapping` | objeto | sim |  |
| `mapping.fields` | objeto | não | `{}` |
| `mapping.arrays` | objeto | não | `{}` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/mapping.publish
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "targetCommand": "texto",
    "mapping": {}
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o endpoint "…".

### `webhook.deactivate`

Deixa de enviar os avisos de uma inscrição.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `webhook.deactivate` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/webhook.deactivate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a inscrição.

### `webhook.subscribe`

Avisa um sistema externo quando algo acontece (por exemplo, order.shipped). Os avisos vão assinados.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `webhook.subscribe` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `endpointCode` | texto (1 a 64 caracteres) | sim |  |
| `url` | texto (formato uri) | sim |  |
| `eventTypes` | lista de texto (pelo menos 1 caracteres) (mínimo 1, máximo 30) | sim |  |
| `format` | um de: `json`, `x12` | não | `"json"` |
| `x12Set` | um de: `846`, `856`, `944`, `945` | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/webhook.subscribe
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "url": "https://ejemplo.com/aviso",
    "eventTypes": [
      "texto"
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Para X12, indique qual documento enviar (944, 945, 856 ou 846).
- `not_found` (404): Não encontrei o endpoint "…".
- `invalid` (422): O endpoint precisa de um segredo (secretEnv) para assinar os avisos.

## Consultas (somente leitura)

### `mapping.test`

Testa um mapeamento contra uma mensagem de exemplo e mostra a entrada que o comando receberia. Não salva nada.

Somente leitura. Permissão: `mapping.publish`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `messageType` | texto | sim |  |
| `mapping` | objeto | sim |  |
| `mapping.fields` | objeto | não | `{}` |
| `mapping.arrays` | objeto | não | `{}` |
| `sample` | texto (até 5242880 caracteres) | sim |  |
| `contentType` | texto | não | `"application/json"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/mapping.test
Content-Type: application/json

{
  "input": {
    "messageType": "texto",
    "mapping": {},
    "sample": "texto"
  }
}
```

### `view.endpoints`

Sistemas externos registrados.

Somente leitura. Permissão: `view.endpoints`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.endpoints
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox`

Mensagens recebidas com seu estado, para revisar e reprocessar.

Somente leitura. Permissão: `view.inbox`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `status` | um de: `received`, `validated`, `executed`, `rejected`, `needs_review`, `pending_approval` | não |  |
| `limit` | inteiro (≤ 1000) | não | `200` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.inbox
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox_message`

Detalhe de uma mensagem: corpo original, entrada traduzida e resultado.

Somente leitura. Permissão: `view.inbox_message`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.inbox_message
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a mensagem.

### `view.mapping_diff`

Diferenças entre duas versões de um mapeamento: quais campos foram adicionados, removidos ou mudados.

Somente leitura. Permissão: `view.mapping_diff`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `endpointCode` | texto | sim |
| `messageType` | texto | sim |
| `from` | inteiro (> 0) | sim |
| `to` | inteiro (> 0) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.mapping_diff
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "from": 1,
    "to": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei uma das duas versões do mapeamento.

### `view.mappings`

Mapeamentos publicados por endpoint e tipo de mensagem.

Somente leitura. Permissão: `view.mappings`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `endpointCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.mappings
Content-Type: application/json

{
  "input": {}
}
```

### `view.webhooks`

Inscrições de notificações e suas últimas entregas.

Somente leitura. Permissão: `view.webhooks`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.webhooks
Content-Type: application/json

{
  "input": {}
}
```
