# Devoluções e RTV

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/returns.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 14 · Consultas: 5

## Comandos

### `disposal.create`

Destrói estoque avariado, em quarentena ou bloqueado. Sempre pede aprovação de outra pessoa e deixa evidência (método, testemunha e número de controle).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `disposal.create` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `qty` | número (> 0) | sim |
| `status` | um de: `available`, `quarantine`, `damaged`, `hold` | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `serial` | texto (1 a 64 caracteres) | não |
| `reason` | texto (3 a 300 caracteres) | sim |
| `evidence` | objeto | sim |
| `evidence.method` | texto (3 a 100 caracteres) | sim |
| `evidence.witness` | texto (3 a 100 caracteres) | sim |
| `evidence.reference` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/disposal.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "status": "available",
    "reason": "Nota de ejemplo",
    "evidence": {
      "method": "texto",
      "witness": "texto",
      "reference": "texto"
    }
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a ordem de devolução ao fornecedor.

### `rma.cancel`

Cancela uma RMA da qual ainda não se recebeu nada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rma.cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `rmaId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rma.cancel
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A RMA … já está ….
- `conflict` (409): Já foi recebida mercadoria desta RMA: feche-a em vez de cancelá-la.

### `rma.close`

Fecha uma RMA mesmo que falte mercadoria por chegar. Não pode ser fechada com unidades sem inspecionar. Emite o resultado para reembolso.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rma.close` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `rmaId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rma.close
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A RMA … já está ….
- `conflict` (409): Restam … unidades sem inspeção na RMA …: inspecione-as antes de fechar.

### `rma.create`

Autoriza uma devolução de cliente (RMA) contra o pedido original: itens, quantidades e motivo. Fora do prazo de devolução, pede aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rma.create` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `rmaNumber` | texto (1 a 64 caracteres) | não |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `orderNumber` | texto (1 a 64 caracteres) | não |
| `customerCode` | texto (1 a 64 caracteres) | não |
| `reason` | texto (3 a 300 caracteres) | sim |
| `lines` | lista de objetos (mínimo 1, máximo 500) | sim |
| `lines[].sku` | texto (1 a 64 caracteres) | sim |
| `lines[].qty` | número (> 0) | sim |
| `lines[].reasonCode` | texto (até 40 caracteres) | não |
| `lines[].serial` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rma.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Indique o pedido original: este armazém só autoriza devoluções de pedidos expedidos.
- `conflict` (409): O pedido … está …: só é devolvido o que já foi expedido.
- `not_found` (404): Não encontrei o cliente "…".
- `invalid` (422): …: com série, cada linha autoriza uma unidade.
- `invalid` (422): … não vem no pedido ….
- `invalid` (422): Do pedido … só é possível autorizar … de … (foram expedidas …).
- `invalid` (422): A série … não saiu no pedido ….

### `rma.extend`

Estende a validade de uma RMA vencida ou a vencer (fica na auditoria quem e por quê).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rma.extend` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `rmaId` | texto (formato uuid) | sim |
| `validUntil` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rma.extend
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "validUntil": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A RMA … já está ….

### `rma.inspect`

Decide o destino de unidades devolvidas: reendereçar como disponível, recondicionar (cria serviço VAS), devolver ao fornecedor, destruir (com evidência e aprovação de outra pessoa) ou deixar em quarentena.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rma.inspect` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptLineId` | texto (formato uuid) | não |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `rmaNumber` | texto (1 a 64 caracteres) | não |
| `sku` | texto (1 a 64 caracteres) | não |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `serial` | texto (1 a 64 caracteres) | não |
| `qty` | número (> 0) | sim |
| `disposition` | um de: `restock`, `recondition`, `rtv`, `destroy`, `quarantine` | sim |
| `reason` | texto (até 300 caracteres) | não |
| `toLocationCode` | texto (1 a 64 caracteres) | não |
| `instructions` | texto (até 500 caracteres) | não |
| `evidence` | objeto | não |
| `evidence.method` | texto (3 a 100 caracteres) | sim |
| `evidence.witness` | texto (3 a 100 caracteres) | sim |
| `evidence.reference` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rma.inspect
Content-Type: application/json

{
  "input": {
    "qty": 1,
    "disposition": "restock"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Restam só … unidades para inspecionar nessa linha.
- `conflict` (409): A RMA … está cancelada.
- `conflict` (409): A unidade chegou avariada: não pode voltar a disponível. Recondicione-a, devolva-a ao fornecedor ou destrua-a.
- `conflict` (409): O lote está vencido: não pode voltar a disponível. Devolva-o ao fornecedor ou destrua-o.
- `conflict` (409): É uma série que não saiu deste armazém: fica em quarentena até ser investigada.
- `conflict` (409): O lote está bloqueado: não pode voltar a disponível até ser liberado.
- `conflict` (409): Este item não é reendereçado com a embalagem aberta (configuração do armazém). Recondicione-o ou destrua-o.
- `invalid` (422): Para destruir, é preciso deixar evidência: método, testemunha e nº do termo ou foto.
- `invalid` (422): Indique o motivo da destruição.
- `not_found` (404): Não encontrei a linha de devolução.
- `invalid` (422): Indique a linha de devolução, ou o armazém, a RMA e o item.
- `not_found` (404): Não encontrei unidades de … pendentes de inspeção na RMA ….

### `rma.receive_close`

Conclui o recebimento de uma devolução (a RMA continua aberta se faltar mercadoria ou inspeção).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rma.receive_close` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `returnReceiptId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rma.receive_close
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Esse recebimento de devolução já está fechado.

### `rma.receive_line`

Recebe uma unidade ou quantidade devolvida contra a RMA. Valida item, quantidade, série e validade; fica em quarentena até ser inspecionada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rma.receive_line` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `returnReceiptId` | texto (formato uuid) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `qty` | número (> 0) | sim |  |
| `lotCode` | texto (1 a 64 caracteres) | não |  |
| `expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |  |
| `serial` | texto (1 a 64 caracteres) | não |  |
| `condition` | um de: `good`, `opened`, `damaged` | não | `"good"` |
| `note` | texto (até 300 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rma.receive_line
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Esse recebimento de devolução já está fechado.
- `invalid` (422): … é controlado por lote: informe o lote da unidade devolvida.
- `invalid` (422): … é controlado por série: escaneie a série da unidade devolvida.
- `invalid` (422): Com número de série, recebe-se uma unidade de cada vez.
- `invalid` (422): … não está autorizado na RMA …. Separe-o e peça que corrijam a RMA.
- `invalid` (422): A RMA … autoriza mais … de … e estão tentando receber …. Receba só o autorizado e separe o resto.
- `invalid` (422): A série … não é a autorizada na RMA ….
- `conflict` (409): …. Não é recebido: separe-o e informe.

### `rma.receive_open`

Abre o recebimento de uma devolução na mesa ou doca de devoluções, lendo a RMA. Sem RMA, só se o armazém permitir.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rma.receive_open` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `rmaNumber` | texto (1 a 64 caracteres) | não |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `orderNumber` | texto (1 a 64 caracteres) | não |
| `reason` | texto (3 a 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rma.receive_open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não é um endereço de devoluções, recebimento ou quarentena.
- `conflict` (409): Esta devolução não tem RMA e o armazém não recebe devoluções sem autorização. Peça que a RMA seja criada ou recuse a entrega.

### `rtv.cancel`

Cancela uma devolução ao fornecedor; se algo já foi separado, devolve ao endereço indicado com o mesmo status.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rtv.cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `rtvId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |
| `returnToLocationCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rtv.cancel
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A devolução … já está ….
- `invalid` (422): Parte desta devolução já foi separada: indique para qual endereço devolvê-la.

### `rtv.create`

Cria uma ordem de devolução ao fornecedor com o que é devolvido a ele (por padrão, é tirado de quarentena, avariado ou bloqueado).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rtv.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `supplierCode` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `rtvNumber` | texto (1 a 64 caracteres) | não |
| `vendorAuth` | texto (até 64 caracteres) | não |
| `reason` | texto (3 a 300 caracteres) | sim |
| `lines` | lista de objetos (mínimo 1, máximo 500) | sim |
| `lines[].sku` | texto (1 a 64 caracteres) | sim |
| `lines[].qty` | número (> 0) | sim |
| `lines[].lotCode` | texto (1 a 64 caracteres) | não |
| `lines[].serial` | texto (1 a 64 caracteres) | não |
| `lines[].fromStatuses` | lista de um de: `available`, `quarantine`, `damaged`, `hold` (mínimo 1) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rtv.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "supplierCode": "CODIGO-1",
    "reason": "Nota de ejemplo",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o fornecedor "…".

### `rtv.pick`

Separa o que é devolvido ao fornecedor a partir do endereço dele (quarentena, avariado ou bloqueado) para a mesa de expedição. Mantém o estado: nunca se mistura com disponível.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rtv.pick` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `rtvId` | texto (formato uuid) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `serial` | texto (1 a 64 caracteres) | não |
| `stagingLocationCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rtv.pick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A devolução … está ….
- `invalid` (422): … não é um endereço de preparação ou expedição.
- `invalid` (422): … não está pendente na devolução ….
- `invalid` (422): O lote ou a série lidos não são os da devolução ….
- `invalid` (422): Faltam só … de … nesta devolução.
- `conflict` (409): Em … não há … de … em … para devolver.

### `rtv.ship`

Expede a devolução ao fornecedor: tira do armazém o que foi separado e emite "rtv.shipped" para que compras reclame a nota de crédito.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rtv.ship` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `rtvId` | texto (formato uuid) | sim |  |
| `carrierCode` | texto (1 a 64 caracteres) | não |  |
| `trackingNumber` | texto (até 100 caracteres) | não |  |
| `allowPartial` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rtv.ship
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A devolução … já está ….
- `conflict` (409): Não há nada separado na devolução ….
- `conflict` (409): A devolução … não está completa. Use "expedição parcial" se o fornecedor aceitou.
- `not_found` (404): Não encontrei a transportadora "…".

### `rtv.unpick`

Corrige uma separação de RTV errada: devolve o que está na mesa de expedição para um endereço, com o mesmo status.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rtv.unpick` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `rtvId` | texto (formato uuid) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `toLocationCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rtv.unpick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A devolução … já está ….
- `invalid` (422): Há só … separadas desse item na mesa de expedição.

## Consultas (somente leitura)

### `view.disposals`

Destruições de estoque com evidência e aprovação.

Somente leitura. Permissão: `view.disposals`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.disposals
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.return_pending`

Unidades devolvidas que aguardam inspeção, com seus alertas (vencido, avariado, série desconhecida).

Somente leitura. Permissão: `view.return_pending`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.return_pending
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rma`

Detalhe de uma RMA: linhas autorizadas, o que foi recebido, inspeções e resultado.

Somente leitura. Permissão: `view.rma`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `rmaId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rma
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a RMA.

### `view.rmas`

Devoluções de cliente (RMA) com o andamento de recebimento e inspeção.

Somente leitura. Permissão: `view.rmas`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `status` | texto | não |  |
| `limit` | inteiro (≤ 2000) | não | `300` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rmas
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rtvs`

Ordens de devolução ao fornecedor com seu andamento.

Somente leitura. Permissão: `view.rtvs`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `status` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rtvs
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
