# Entradas: avisos e recebimento

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/inbound.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 14 · Consultas: 7

## Comandos

### `asn.cancel`

Cancela um documento esperado cujo recebimento ainda não começou.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `asn.cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `asnId` | texto (formato uuid) | sim |
| `reason` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/asn.cancel
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o ASN.
- `conflict` (409): O ASN está …; só é cancelado se continuar aberto.

### `asn.close_short`

Fecha um documento mesmo que falte mercadoria (o fornecedor não vai mais enviá-la). Registra cada falta e avisa por evento.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `asn.close_short` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `asnId` | texto (formato uuid) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/asn.close_short
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o documento.
- `conflict` (409): … já está ….
- `conflict` (409): O recebimento … continua aberto: feche-o antes de fechar o documento com falta.

### `asn.create`

Registra o que se espera receber: aviso de chegada (ASN) do fornecedor ou ordem de compra sem ASN (docKind purchase_order).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `asn.create` | não | não | sim, passo 60: Avisos de chegada (ASN) | core |

| Campo | Tipo | Obrigatório | Padrão | Descrição |
|---|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |  |
| `asnNumber` | texto (1 a 64 caracteres) | sim |  |  |
| `docKind` | um de: `asn`, `purchase_order` | não | `"asn"` |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |  |
| `supplierCode` | texto (1 a 64 caracteres) | não |  |  |
| `expectedAt` | texto (formato date-time) | não |  |  |
| `reference` | texto (até 200 caracteres) | não |  |  |
| `lines` | lista de objetos (mínimo 1, máximo 5000) | sim |  |  |
| `lines[].lineNo` | inteiro (> 0) | não |  |  |
| `lines[].sku` | texto (1 a 64 caracteres) | sim |  |  |
| `lines[].qty` | número (> 0) | sim |  |  |
| `lines[].lotCode` | texto (1 a 64 caracteres) | não |  |  |
| `lines[].expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |  |  |
| `lines[].lpnCode` | texto (1 a 64 caracteres) | não |  |  |
| `customFields` | objeto | não |  | Campos personalizados de aviso de llegada (asn) u orden de compra: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/asn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "asnNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `asn.expect_transfer`

Registra uma transferência que vem de outro armazém para recebê-la aqui. Quem chama é o processo de transferências ao expedir.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `asn.expect_transfer` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `transferNumber` | texto (1 a 64 caracteres) | sim |
| `sourceWarehouseCode` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `expectedAt` | texto (formato date-time) | não |
| `lines` | lista de objetos (mínimo 1, máximo 5000) | sim |
| `lines[].lineNo` | inteiro (> 0) | não |
| `lines[].sku` | texto (1 a 64 caracteres) | sim |
| `lines[].qty` | número (> 0) | sim |
| `lines[].lotCode` | texto (1 a 64 caracteres) | não |
| `lines[].expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |
| `lines[].lpnCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/asn.expect_transfer
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "transferNumber": "texto",
    "sourceWarehouseCode": "CODIGO-1",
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

- `invalid` (422): O armazém de origem e o de destino da transferência são o mesmo.

### `receipt.close`

Fecha o recebimento e informa diferenças contra o documento. Se já chegou tudo, fecha o documento; se faltar, o documento fica aberto para outra entrega ou para ser fechado com falta (asn.close_short).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.close` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.close
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O recebimento já está ….

### `receipt.correct_line`

Corrige uma linha recebida errado (quantidade, item, lote, validade, série): reverte o que foi recebido e, se indicado, recebe o correto. Fica como erro humano e na auditoria; nada é apagado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.receive_line` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptLineId` | texto (formato uuid) | sim |
| `reason` | texto (5 a 500 caracteres) | sim |
| `replacement` | objeto | não |
| `replacement.sku` | texto (1 a 64 caracteres) | não |
| `replacement.qty` | número (> 0) | não |
| `replacement.uom` | texto (1 a 10 caracteres) | não |
| `replacement.lotCode` | texto (1 a 64 caracteres) | não |
| `replacement.expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |
| `replacement.serial` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.correct_line
Content-Type: application/json

{
  "input": {
    "receiptLineId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a linha de recebimento.
- `conflict` (409): Essa linha já foi anulada ou corrigida.
- `conflict` (409): O recebimento está anulado.
- `conflict` (409): Essa linha já foi endereçada (toda ou em parte). Devolva a mercadoria à doca ou corrija o endereçamento com movement.correct antes de corrigir o recebimento.
- `conflict` (409): A qualidade já deu o parecer dessa linha; corrija com movement.correct sobre as movimentações de qualidade.

### `receipt.open`

Abre um recebimento em uma doca: contra ASN, pedido de compra, transferência ou às cegas. Verifica o agendamento (atrasado, adiantado, sem agendamento).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.open` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `dockLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `asnNumber` | texto (1 a 64 caracteres) | não |  |
| `poNumber` | texto (1 a 64 caracteres) | não |  |
| `transferNumber` | texto (1 a 64 caracteres) | não |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |
| `note` | texto (até 500 caracteres) | não |  |
| `customFields` | objeto | não | Campos personalizados de recepción: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O endereço … não é de recebimento.
- `invalid` (422): … … é de outro armazém.
- `conflict` (409): … … está ….

### `receipt.receive_line`

Recebe o que foi escaneado na doca (por unidade, caixa ou palete com LPN) e cria sua tarefa de endereçamento. Verifica lote, validade, vida útil, temperatura, série, o que está avariado e o que o documento pede; o que for duvidoso pede aprovação ou fica bloqueado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.receive_line` | pode pedi-la | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptId` | texto (formato uuid) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `uom` | texto (1 a 10 caracteres) | não |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |
| `serial` | texto (1 a 64 caracteres) | não |
| `lpnCode` | texto (1 a 64 caracteres) | não |
| `temperatureC` | número (≥ -80, ≤ 80) | não |
| `actualWeightKg` | número (> 0) | não |
| `keyed` | sim/não | não |
| `keyedReason` | texto (até 200 caracteres) | não |
| `damagedQty` | número (≥ 0) | não |
| `damageReason` | texto (até 60 caracteres) | não |
| `note` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.receive_line
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `receipt.receive_lpn`

Recebe em uma leitura um palete completo (LPN/SSCC) tal como o documento o anuncia.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.receive_line` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptId` | texto (formato uuid) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `temperatureC` | número (≥ -80, ≤ 80) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.receive_lpn
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lpnCode": "LPN000001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um recebimento às cegas não sabe o que o palete contém: receba unidade por unidade.
- `not_found` (404): Não encontrei o palete … em …. Receba-o unidade por unidade.
- `invalid` (422): O palete traz itens com número de série: escaneie cada série.
- `conflict` (409): O palete … já foi recebido.

### `receipt.receive_unknown`

Recebe algo que não está cadastrado: fica bloqueado no endereço de pendências e é aberta uma investigação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.receive_line` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptId` | texto (formato uuid) | sim |
| `scannedCode` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `description` | texto (3 a 300 caracteres) | sim |
| `note` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.receive_unknown
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "scannedCode": "CODIGO-1",
    "qty": 1,
    "description": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O recebimento … está ….

### `receipt.refuse`

Registra mercadoria recusada na doca (não entra no estoque): vencida, avariada, fora de temperatura, não pedida...

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.receive_line` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptId` | texto (formato uuid) | sim |
| `sku` | texto (1 a 64 caracteres) | não |
| `scannedCode` | texto (1 a 64 caracteres) | não |
| `qty` | número (> 0) | sim |
| `uom` | texto (1 a 10 caracteres) | não |
| `reason` | um de: `damaged`, `expired`, `short_shelf_life`, `temperature`, `not_ordered`, `wrong_item`, `other` | sim |
| `note` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.refuse
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "damaged"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O recebimento … está ….
- `invalid` (422): Indique o SKU ou o que diz a etiqueta.

### `receipt.resolve_discrepancy`

Marca uma divergência de recebimento como resolvida, com o que foi feito (reclamação ao fornecedor, reetiquetagem etc.).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.resolve_discrepancy` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `discrepancyId` | texto (formato uuid) | sim |
| `resolution` | texto (3 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.resolve_discrepancy
Content-Type: application/json

{
  "input": {
    "discrepancyId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a divergência.
- `invalid` (422): Um item desconhecido é fechado com receipt.resolve_unknown (identificar ou devolver).
- `conflict` (409): A divergência já foi atendida.

### `receipt.resolve_unknown`

Fecha a investigação de um item desconhecido: identifica-o (já cadastrado) e o manda para endereçamento, ou o devolve ao fornecedor.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.resolve_unknown` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `investigationId` | texto (formato uuid) | sim |
| `action` | um de: `identify`, `return_to_vendor` | sim |
| `sku` | texto (1 a 64 caracteres) | não |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |
| `serial` | texto (1 a 64 caracteres) | não |
| `resolution` | texto (3 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.resolve_unknown
Content-Type: application/json

{
  "input": {
    "investigationId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "action": "identify",
    "resolution": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a investigação.
- `invalid` (422): Essa divergência não é um item desconhecido; use receipt.resolve_discrepancy.
- `conflict` (409): A investigação já está fechada.
- `conflict` (409): O recebimento foi anulado.
- `invalid` (422): Indique o SKU com que já foi cadastrado.

### `receipt.void`

Anula um recebimento lançado por erro: reverte o que foi recebido (se ainda estiver na doca) e cancela os endereçamentos dele. Exige aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.void` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptId` | texto (formato uuid) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.void
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O recebimento já está anulado.
- `conflict` (409): Parte do que foi recebido já foi endereçada; corrija essas movimentações antes de anular.

## Consultas (somente leitura)

### `view.asn`

Detalhe de um documento esperado.

Somente leitura. Permissão: `view.asn`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `asnId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.asn
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o ASN.

### `view.asns`

Documentos esperados (ASN, pedidos de compra, transferências) com andamento de recebimento.

Somente leitura. Permissão: `view.asns`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `status` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.asns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.putaway_suggestion`

Sugere um endereço para endereçar um item e explica por quê.

Somente leitura. Permissão: `view.putaway_suggestion`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `lotCode` | texto | não |  |
| `qty` | número (> 0) | sim |  |
| `status` | um de: `available`, `quarantine` | não | `"available"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.putaway_suggestion
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `view.receipt`

Detalhe de um recebimento com linhas, inspeções e tarefas de endereçamento.

Somente leitura. Permissão: `view.receipt`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.receipt
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o recebimento.

### `view.receipt_discrepancies`

Divergências e investigações de recebimento (faltas, sobras, rejeições, desconhecidos, avariados, chegadas).

Somente leitura. Permissão: `view.receipt_discrepancies`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `status` | um de: `open`, `resolved`, `all` | não | `"open"` |
| `kind` | texto | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.receipt_discrepancies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receipts`

Recebimentos do armazém.

Somente leitura. Permissão: `view.receipts`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `status` | um de: `open`, `closed`, `void` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.receipts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receiving_board`

Painel do supervisor de recebimento: recebimentos abertos, documentos pendentes, divergências, inspeções e endereçamento.

Somente leitura. Permissão: `view.receiving_board`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.receiving_board
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
