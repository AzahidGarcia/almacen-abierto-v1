# Controle de estoque: bloqueios, ajustes e transferências

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/inventory-control.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 9 · Consultas: 4

## Comandos

### `inventory.consolidation_task`

Cria uma tarefa de movimentação para consolidar (é confirmada no RF como ressuprimento/movimentação lendo o destino).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.consolidation_task` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `fromLocationCode` | texto (1 a 64 caracteres) | sim |
| `toLocationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `qty` | número (> 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.consolidation_task
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Origem e destino são o mesmo endereço.
- `conflict` (409): Não há … livre em ….

### `inventory.hold_place`

Bloqueia estoque por lote, item, depositante ou endereço (qualidade, recall sanitário, disputa com o cliente). O que está bloqueado não é alocado a pedidos nem usado para ressuprir, inclusive o que chegar depois.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.hold_place` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `kind` | um de: `lot`, `item`, `owner`, `location` | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `sku` | texto (1 a 64 caracteres) | não |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `locationCode` | texto (1 a 64 caracteres) | não |
| `reasonCode` | texto (2 a 40 caracteres) | sim |
| `reason` | texto (5 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.hold_place
Content-Type: application/json

{
  "input": {
    "kind": "lot",
    "reasonCode": "Nota de ejemplo",
    "reason": "Nota de ejemplo"
  }
}
```

### `inventory.hold_release`

Libera um bloqueio. É liberado por uma pessoa diferente de quem o colocou; fica na auditoria quem e por quê.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.hold_release` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `holdId` | texto (formato uuid) | sim |
| `note` | texto (5 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.hold_release
Content-Type: application/json

{
  "input": {
    "holdId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

### `inventory.lot_update`

Corrige atributos de um lote (validade ou data de fabricação registradas errado). O antes e o depois ficam na auditoria.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.lot_update` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sim |
| `lotCode` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) ou vazio (null) | não |
| `manufacturedOn` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) ou vazio (null) | não |
| `reason` | texto (5 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.lot_update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Indique qual atributo você muda.
- `not_found` (404): Não encontrei o lote "…".
- `invalid` (422): … é controlado por validade: o lote não pode ficar sem data.
- `invalid` (422): A data de fabricação não pode ser posterior à validade.

### `inventory.lpn_merge`

Une dois LPN ou paletes: todo o conteúdo do primeiro passa para o segundo (no endereço do segundo) e a etiqueta do primeiro é anulada. Se o primeiro tiver caixas (sub-LPN) dentro, elas passam para o segundo; para isso, devem estar no mesmo endereço.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.lpn_merge` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `fromLpnCode` | texto (1 a 64 caracteres) | sim |
| `toLpnCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.lpn_merge
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLpnCode": "LPN000001",
    "toLpnCode": "LPN000001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): É o mesmo LPN.
- `invalid` (422): … está dentro de …: desaninhe-o antes de uni-los.
- `conflict` (409): O LPN … está vazio.
- `conflict` (409): O LPN … está vazio e sem endereço: não sei onde ele está. Use dividir para passar mercadoria para um LPN novo.
- `conflict` (409): … contém caixas e está em outro endereço: leve primeiro … para junto de ….
- `invalid` (422): O LPN … não cabe dentro de … (… dentro de …).
- `conflict` (409): O LPN … tem … unidades alocadas a pedidos: separe ou libere primeiro.

### `inventory.lpn_relabel`

Muda a etiqueta (código) de um LPN ou palete, por exemplo, se a etiqueta foi danificada. O conteúdo não se move. Se o armazém usa SSCC, a etiqueta nova deve ser um SSCC válido; uma etiqueta já usada não é reaproveitada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.lpn_relabel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `newLpnCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.lpn_relabel
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "newLpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O LPN … está …: não é reetiquetado.

### `inventory.lpn_split`

Divide um LPN: passa uma quantidade de um item para outro LPN (novo ou existente). Sem LPN de origem, monta um LPN com estoque solto de um endereço (paletizar). Um LPN fechado não é dividido: reabra-o primeiro.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.lpn_split` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `fromLpnCode` | texto (1 a 64 caracteres) | não |  |
| `fromLocationCode` | texto (1 a 64 caracteres) | não |  |
| `toLpnCode` | texto (1 a 64 caracteres) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `qty` | número (> 0) | sim |  |
| `lotCode` | texto (1 a 64 caracteres) | não |  |
| `toLocationCode` | texto (1 a 64 caracteres) | não |  |
| `kind` | um de: `pallet`, `box`, `tote`, `cage`, `container` | não | `"pallet"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.lpn_split
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "toLpnCode": "LPN000001",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): É o mesmo LPN.
- `invalid` (422): Indique o LPN de origem ou o endereço do estoque solto.
- `conflict` (409): … não tem ….

### `inventory.owner_change`

Transfere estoque de um cliente para outro (por exemplo, uma venda entre clientes de um 3PL) sem movê-lo fisicamente. Sempre requer aprovação de outra pessoa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.owner_change` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core → plugin |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `locationCode` | texto (1 a 64 caracteres) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `qty` | número (> 0) | sim |  |
| `fromOwnerCode` | texto (1 a 64 caracteres) | sim |  |
| `toOwnerCode` | texto (1 a 64 caracteres) | sim |  |
| `lotCode` | texto (1 a 64 caracteres) | não |  |
| `status` | um de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | não | `"available"` |
| `reason` | texto (5 a 500 caracteres) | sim |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.owner_change
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "fromOwnerCode": "PROPIO",
    "toOwnerCode": "PROPIO",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Uma troca de depositante precisa de aprovação.
- `invalid` (422): O depositante de origem e o de destino são o mesmo.
- `invalid` (422): O depositante … não tem o item … no catálogo dele: cadastre-o primeiro.
- `not_found` (404): Não encontrei o lote "…".

### `inventory.reason_set`

Cadastra ou muda um motivo de ajuste: a categoria (perda, avaria, achado, erro humano), o sentido e se exige aprovação. Sem armazém, vale para toda a organização; com armazém, o substitui só ali.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.reason_set` | não | não | sim, passo 15: Motivos de ajuste | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (padrão `^[A-Z0-9_-]{2,40}$`) | sim |  |
| `name` | texto (3 a 120 caracteres) | sim |  |
| `category` | um de: `shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `operational` | sim |  |
| `direction` | um de: `in`, `out`, `both` | não | `"both"` |
| `requiresApproval` | sim/não | não | `false` |
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `archived` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.reason_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "category": "shrinkage"
  }
}
```

## Consultas (somente leitura)

### `view.adjust_reasons`

Catálogo de motivos de ajuste (os do armazém substituem os da organização).

Somente leitura. Permissão: `view.adjust_reasons`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `includeArchived` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.adjust_reasons
Content-Type: application/json

{
  "input": {}
}
```

### `view.adjustments`

Ajustes e diferenças de contagem com motivo, categoria e valor. Os ajustes revertidos por erro são marcados e não entram no líquido.

Somente leitura. Permissão: `view.adjustments`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `days` | inteiro (≥ 1, ≤ 366) | não | `30` |
| `category` | texto | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.adjustments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.consolidation`

Sugere consolidar: o mesmo item, lote e depositante espalhado em vários endereços de armazenagem com pouco estoque. Propõe passar do que tem menos para o que tem mais, se couber.

Somente leitura. Permissão: `view.consolidation`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `zoneCode` | texto (1 a 64 caracteres) | não |  |
| `maxFillPct` | número (≥ 1, ≤ 100) | não | `50` |
| `limit` | inteiro (≤ 500) | não | `100` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.consolidation
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.holds`

Bloqueios ativos (ou todos) com o que bloqueiam e quem os aplicou ou liberou.

Somente leitura. Permissão: `view.holds`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `includeReleased` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.holds
Content-Type: application/json

{
  "input": {}
}
```
