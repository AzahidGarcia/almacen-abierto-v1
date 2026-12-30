# Estoque

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/inventory.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 6 · Consultas: 3

## Comandos

### `inventory.adjust`

Ajusta o estoque por uma diferença física real (perda, avaria, achado). O motivo pode vir do catálogo (que diz a categoria e se exige aprovação). Para erros de digitação, use movement.correct.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.adjust` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core → plugin |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `locationCode` | texto (1 a 64 caracteres) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `delta` | número | sim |  |
| `category` | um de: `shrinkage`, `damage`, `found`, `human_error` | não |  |
| `reasonCode` | texto (2 a 40 caracteres) | sim |  |
| `note` | texto (até 500 caracteres) | não |  |
| `lotCode` | texto (1 a 64 caracteres) | não |  |
| `expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |  |
| `serial` | texto (1 a 64 caracteres) | não |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |
| `status` | um de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | não | `"available"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.adjust
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "delta": 1,
    "reasonCode": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Uma perda subtrai estoque: use um número negativo.
- `invalid` (422): Um achado soma estoque: use um número positivo.

### `inventory.change_status`

Muda o status do estoque no lugar (disponível, quarentena, avariado, bloqueado, em inspeção) com motivo. Voltar a disponível é feito por uma pessoa diferente de quem bloqueou.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.change_status` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `from` | um de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | sim |
| `to` | um de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `serial` | texto (1 a 64 caracteres) | não |
| `reason` | texto (pelo menos 3 caracteres) | sim |
| `reasonCode` | texto (2 a 40 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.change_status
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "from": "available",
    "to": "available",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O status de origem e o de destino são iguais.
- `forbidden` (403): Você colocou este estoque em …: outra pessoa tem que liberá-lo.

### `inventory.move`

Move estoque de um endereço para outro dentro do mesmo armazém.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.move` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `fromLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `toLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `qty` | número (> 0) | sim |  |
| `lotCode` | texto (1 a 64 caracteres) | não |  |
| `serial` | texto (1 a 64 caracteres) | não |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |
| `status` | um de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | não | `"available"` |
| `note` | texto (até 500 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Origem e destino são o mesmo endereço.

### `lot.hold`

Bloqueia um lote (por exemplo, um recall sanitário): ele deixa de ser alocado a pedidos. É um bloqueio do tipo lote.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lot.hold` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `lotCode` | texto (1 a 64 caracteres) | sim |  |
| `reason` | texto (pelo menos 5 caracteres) | sim |  |
| `reasonCode` | texto (2 a 40 caracteres) | não | `"RETIRO"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lot.hold
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

### `lot.release`

Libera um lote bloqueado (todos os bloqueios ativos dele). É liberado por uma pessoa diferente de quem o bloqueou.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lot.release` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sim |
| `lotCode` | texto (1 a 64 caracteres) | sim |
| `note` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lot.release
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "note": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o lote "…".

### `movement.correct`

Corrige um erro de digitação: reverte a movimentação original e, se indicado, registra a correta. É informado como erro humano, não como falta. Fora da janela de correção ou acima do limite, pede aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `movement.correct` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `movementId` | inteiro (> 0) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |
| `replacement` | objeto | não |
| `replacement.qty` | número (> 0) | não |
| `replacement.sku` | texto (1 a 64 caracteres) | não |
| `replacement.lotCode` | texto (1 a 64 caracteres) | não |
| `replacement.expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |
| `replacement.toLocationCode` | texto (1 a 64 caracteres) | não |
| `replacement.fromLocationCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/movement.correct
Content-Type: application/json

{
  "input": {
    "movementId": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Essa movimentação já é uma correção; corrija a original.
- `conflict` (409): A movimentação … já foi corrigida.

## Consultas (somente leitura)

### `view.inventory`

Saldos de estoque com filtros.

Somente leitura. Permissão: `view.inventory`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `sku` | texto | não |  |
| `locationCode` | texto | não |  |
| `lotCode` | texto | não |  |
| `status` | um de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | não |  |
| `ownerCode` | texto | não |  |
| `limit` | inteiro (≤ 5000) | não | `500` |
| `offset` | inteiro | não | `0` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.inventory
Content-Type: application/json

{
  "input": {}
}
```

### `view.lookup`

Diz o que é um código lido: endereço, item, lote ou LPN.

Somente leitura. Permissão: `view.lookup`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `code` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.lookup
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.movements`

Livro de movimentações, com as correções ligadas à original.

Somente leitura. Permissão: `view.movements`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `sku` | texto | não |  |
| `category` | texto | não |  |
| `type` | texto | não |  |
| `referenceId` | texto (formato uuid) | não |  |
| `movementId` | inteiro | não |  |
| `limit` | inteiro (≤ 2000) | não | `200` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.movements
Content-Type: application/json

{
  "input": {}
}
```
