# Endereços

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/locations.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 9 · Consultas: 6

## Comandos

### `hazard.incompatibility_clear`

Remove uma incompatibilidade entre duas classes de risco.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `hazard.incompatibility_set` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `classA` | texto (padrão `^[0-9A-Za-z.]{1,10}$`) | sim |
| `classB` | texto (padrão `^[0-9A-Za-z.]{1,10}$`) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/hazard.incompatibility_clear
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei uma incompatibilidade entre … e ….

### `hazard.incompatibility_set`

Declara duas classes de risco incompatíveis: não podem ficar no mesmo endereço (ou na mesma zona).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `hazard.incompatibility_set` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `classA` | texto (padrão `^[0-9A-Za-z.]{1,10}$`) | sim |  |
| `classB` | texto (padrão `^[0-9A-Za-z.]{1,10}$`) | sim |  |
| `separation` | um de: `location`, `zone` | não | `"location"` |
| `note` | texto (até 300 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/hazard.incompatibility_set
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto"
  }
}
```

### `item.barcode_add`

Adiciona um código de barras a um item, ligado a uma unidade de medida (unidade, caixa, palete).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item.barcode_add` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `barcode` | texto (1 a 64 caracteres) | sim |
| `uom` | texto (1 a 10 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item.barcode_add
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "barcode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não tem a unidade …; crie-a primeiro com item.uom_set.

### `item.uom_set`

Cria ou muda uma unidade de embalagem do item (inner, caixa, palete) com fator, medidas, peso e código de barras. Na caixa: quantas caixas aguenta em cima (0 = não empilhar) e "este lado para cima". No palete: caixas por camada (TI) e camadas (HI).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item.uom_set` | não | não | sim, passo 41: Embalagens do item | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `uom` | texto (1 a 10 caracteres) | sim |
| `factor` | número (> 0) | sim |
| `level` | um de: `piece`, `inner`, `case`, `pallet`, `other` | não |
| `lengthCm` | número (> 0) | não |
| `widthCm` | número (> 0) | não |
| `heightCm` | número (> 0) | não |
| `weightKg` | número (> 0) | não |
| `barcode` | texto (1 a 64 caracteres) | não |
| `ti` | inteiro (> 0) | não |
| `hi` | inteiro (> 0) | não |
| `stackLimit` | inteiro (≥ 0) | não |
| `thisSideUp` | sim/não | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item.uom_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "uom": "texto",
    "factor": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … é a unidade base de …: o fator dela é 1.
- `invalid` (422): O padrão de palete leva as duas coisas: caixas por camada (TI) e camadas (HI).
- `invalid` (422): TI e HI são informados na unidade de nível palete.
- `invalid` (422): … não tem unidade de nível caixa: informe-a antes do padrão de paletização.
- `invalid` (422): O palete … não bate com TI×HI: … caixas por camada × … camadas × … unidades = …, não ….

### `location.lock`

Bloqueia endereços para entradas, saídas, ambas, ou os congela, com um motivo (avariado, contagem, manutenção...).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.location_lock` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `codes` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 5000) | sim |
| `direction` | um de: `inbound`, `outbound`, `both`, `frozen` | sim |
| `reason` | um de: `damaged`, `count`, `maintenance`, `quality`, `security`, `other` | sim |
| `note` | texto (até 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.lock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "direction": "inbound",
    "reason": "damaged"
  }
}
```

### `location.slot_clear`

Remove o slot fixo de um item em um endereço (e a regra de ressuprimento dele, se tiver).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.slot_set` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `locationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `sku` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |  |
| `keepReplenishRule` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.slot_clear
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei um slot de … em ….

### `location.slot_set`

Dedica um endereço a um item (slot fixo) com mínimo e máximo; se você informar os dois, também cria a regra de ressuprimento.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.slot_set` | não | não | sim, passo 46: Endereços fixos | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `locationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `sku` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `minQty` | número (≥ 0) | não |
| `maxQty` | número (> 0) | não |
| `exclusive` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.slot_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O máximo deve ser maior que o mínimo.
- `conflict` (409): O endereço … tem outros itens (…). Mova-os antes de dedicá-lo.
- `conflict` (409): O endereço … já é slot de …. Remova esse slot primeiro.

### `location.unlock`

Libera os bloqueios de endereços deixando nota do porquê. Se você indicar o motivo, só libera os desse motivo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.location_unlock` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `codes` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 5000) | sim |
| `reason` | um de: `damaged`, `count`, `maintenance`, `quality`, `security`, `other` | não |
| `note` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.unlock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "note": "Nota de ejemplo"
  }
}
```

### `location.update_many`

Muda os mesmos atributos de vários endereços: por lista de códigos, por zona ou por corredor.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.update_many` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `codes` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (máximo 20000) | não |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `aisle` | texto (1 a 20 caracteres) | não |
| `patch` | objeto | sim |
| `patch.role` | um de: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | não |
| `patch.pickSequence` | inteiro | não |
| `patch.aisle` | texto (1 a 20 caracteres) ou vazio (null) | não |
| `patch.bay` | texto (1 a 20 caracteres) ou vazio (null) | não |
| `patch.level` | texto (1 a 20 caracteres) ou vazio (null) | não |
| `patch.position` | texto (1 a 20 caracteres) ou vazio (null) | não |
| `patch.kind` | um de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | não |
| `patch.putawaySequence` | inteiro | não |
| `patch.maxUnits` | número (> 0) ou vazio (null) | não |
| `patch.heightCm` | número (> 0) ou vazio (null) | não |
| `patch.widthCm` | número (> 0) ou vazio (null) | não |
| `patch.depthCm` | número (> 0) ou vazio (null) | não |
| `patch.maxVolumeM3` | número (> 0) ou vazio (null) | não |
| `patch.maxWeightKg` | número (> 0) ou vazio (null) | não |
| `patch.capacityUom` | texto (1 a 10 caracteres) ou vazio (null) | não |
| `patch.capacityUomQty` | número (> 0) ou vazio (null) | não |
| `patch.temperatureClass` | um de: `ambient`, `refrigerated`, `frozen` | não |
| `patch.controlled` | sim/não | não |
| `patch.hazmatApproved` | sim/não | não |
| `patch.allowMixedItems` | sim/não | não |
| `patch.allowMixedLots` | sim/não | não |
| `patch.allowMixedOwners` | sim/não | não |
| `patch.allowMixedExpiry` | sim/não | não |
| `patch.floorHeightCm` | número (≥ 0, ≤ 5000) ou vazio (null) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.update_many
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "patch": {}
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Indique os endereços: lista de códigos, zona ou corredor.
- `invalid` (422): Você não indicou nenhum atributo para alterar.
- `not_found` (404): Não encontrei endereços com esse filtro.

## Consultas (somente leitura)

### `view.hazard_incompatibilities`

Tabela de segregação de materiais perigosos.

Somente leitura. Permissão: `view.items`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.hazard_incompatibilities
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_packaging`

Hierarquia de embalagem de um item: unidades, fatores, medidas, peso e códigos de barras por nível.

Somente leitura. Permissão: `view.items`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.item_packaging
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O código de barras … já está atribuído a ….
- `conflict` (409): O código de barras … já está atribuído a … na unidade ….

### `view.location_detail`

Tudo de um endereço: atributos, ocupação por unidades, peso, volume e paletes, conteúdo, bloqueios e slots.

Somente leitura. Permissão: `view.locations`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.location_detail
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o endereço "…".

### `view.location_generate_preview`

Prévia de uma geração por faixas: quantos endereços, exemplos de código e quais já existem.

Somente leitura. Permissão: `location.generate`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `role` | um de: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | não | `"storage"` |
| `aisles` | lista de texto (padrão `^[A-Za-z0-9]+$`) (mínimo 1, máximo 100) | sim |  |
| `racks` | inteiro (≥ 1, ≤ 200) | sim |  |
| `levels` | inteiro (≥ 1, ≤ 20) | sim |  |
| `positions` | inteiro (≥ 1, ≤ 50) | sim |  |
| `rackStart` | inteiro (≥ 0, ≤ 9999) | não | `1` |
| `positionStart` | inteiro (≥ 0, ≤ 999) | não | `1` |
| `separator` | texto (até 1 caracteres) | não | `"-"` |
| `mask` | texto (até 80 caracteres) | não |  |
| `pickPath` | um de: `same_direction`, `serpentine` | não | `"same_direction"` |
| `sequenceStart` | inteiro (≥ 0) | não | `1` |
| `maxUnits` | número (> 0) | não |  |
| `allowMixedItems` | sim/não | não |  |
| `allowMixedLots` | sim/não | não |  |
| `kind` | um de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | não |  |
| `putawaySequence` | inteiro | não |  |
| `heightCm` | número (> 0) | não |  |
| `widthCm` | número (> 0) | não |  |
| `depthCm` | número (> 0) | não |  |
| `maxVolumeM3` | número (> 0) | não |  |
| `maxWeightKg` | número (> 0) | não |  |
| `capacityUom` | texto (1 a 10 caracteres) | não |  |
| `capacityUomQty` | número (> 0) | não |  |
| `temperatureClass` | um de: `ambient`, `refrigerated`, `frozen` | não |  |
| `controlled` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |
| `hazmatApproved` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |
| `allowMixedOwners` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |
| `allowMixedExpiry` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |
| `floorHeightCm` | número (≥ 0, ≤ 5000) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.location_generate_preview
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisles": [
      "texto"
    ],
    "racks": 1,
    "levels": 1,
    "positions": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Seriam … endereços; o máximo por operação é 20.000.

### `view.location_locks`

Bloqueios ativos de um armazém com motivo, quem e quando.

Somente leitura. Permissão: `view.locations`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.location_locks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.location_tree`

Hierarquia de um armazém: zonas e corredores com quantos endereços têm, quantos ocupados e quantos bloqueados.

Somente leitura. Permissão: `view.locations`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.location_tree
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
