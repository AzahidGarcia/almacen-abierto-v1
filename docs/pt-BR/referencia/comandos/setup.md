# Configuração base: armazéns, itens e configurações

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/setup.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 19 · Consultas: 9

## Comandos

### `item_class.create`

Cria uma classe de item; pode ficar dentro de outra classe (hierarquia).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item_class.create` | não | não | sim, passo 17: Classes de item | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `name` | texto (1 a 200 caracteres) | sim |
| `parentCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item_class.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a classe "…".

### `item.archive`

Arquiva itens sem estoque. Muitos de uma vez exigem aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item.archive` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `skus` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 20000) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item.archive
Content-Type: application/json

{
  "input": {
    "skus": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Há itens com estoque: ….
- `invalid` (422): Indique o código do nível.
- `invalid` (422): Para item-armazém, indique também o armazém.
- `not_found` (404): Não encontrei a classe "…".
- `not_found` (404): Não encontrei a família "…".
- `not_found` (404): Não encontrei o tipo de endereço "…".
- `invalid` (422): Para zona ou endereço, indique também o armazém.

### `item.create`

Cria um item com seus controles (lote, série, validade), unidades e códigos de barras.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item.create` | não | não | sim, passo 40: Itens | core |

| Campo | Tipo | Obrigatório | Padrão | Descrição |
|---|---|---|---|---|
| `sku` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |  |
| `description` | texto (1 a 200 caracteres) | sim |  |  |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |  |  |
| `itemClassCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |  |  |
| `baseUom` | texto (1 a 10 caracteres) | não | `"PZA"` |  |
| `lotControlled` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `serialControlled` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `expiryControlled` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `weightKg` | número (> 0) | não |  |  |
| `lengthCm` | número (> 0) | não |  |  |
| `widthCm` | número (> 0) | não |  |  |
| `heightCm` | número (> 0) | não |  |  |
| `temperatureClass` | um de: `ambient`, `refrigerated`, `frozen` | não | `"ambient"` |  |
| `hazardClass` | texto (padrão `^[0-9A-Za-z.]{1,10}$`) | não |  |  |
| `controlled` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `catchWeight` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `barcodes` | lista de texto ou texto | não |  |  |
| `uoms` | lista de objetos | não | `[]` |  |
| `uoms[].uom` | texto (pelo menos 1 caracteres) | sim |  |  |
| `uoms[].factor` | número (> 0) | sim |  |  |
| `uoms[].barcode` | texto | não |  |  |
| `uoms[].level` | um de: `piece`, `inner`, `case`, `pallet`, `other` | não |  |  |
| `uoms[].lengthCm` | número (> 0) | não |  |  |
| `uoms[].widthCm` | número (> 0) | não |  |  |
| `uoms[].heightCm` | número (> 0) | não |  |  |
| `uoms[].weightKg` | número (> 0) | não |  |  |
| `attributes` | objeto | não | `{}` |  |
| `customFields` | objeto | não |  | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item.create
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "description": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Para controlar a validade, o item também deve ser controlado por lote.
- `invalid` (422): Um item de peso variável precisa do peso nominal por unidade (weightKg).
- `not_found` (404): Não encontrei a classe "…".

### `item.update`

Muda descrição, classe, peso, medidas, temperatura, classe de risco, controlado, peso variável ou atributos de um item.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item.update` | não | não | não | core |

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `sku` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |  |
| `description` | texto (1 a 200 caracteres) | não |  |
| `itemClassCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) ou vazio (null) | não |  |
| `weightKg` | número (> 0) ou vazio (null) | não |  |
| `lengthCm` | número (> 0) ou vazio (null) | não |  |
| `widthCm` | número (> 0) ou vazio (null) | não |  |
| `heightCm` | número (> 0) ou vazio (null) | não |  |
| `temperatureClass` | um de: `ambient`, `refrigerated`, `frozen` | não |  |
| `hazardClass` | texto (padrão `^[0-9A-Za-z.]{1,10}$`) ou vazio (null) | não |  |
| `controlled` | sim/não | não |  |
| `catchWeight` | sim/não | não |  |
| `attributes` | objeto | não |  |
| `customFields` | objeto | não | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item.update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um item de peso variável precisa do peso nominal por unidade (weightKg).
- `not_found` (404): Não encontrei a classe "…".

### `location_type.create`

Cria um tipo de endereço (por exemplo, porta-paletes seletivo, piso, refrigerado).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location_type.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `name` | texto (1 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location_type.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `location.archive`

Arquiva endereços vazios. Muitos de uma vez exigem aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.archive` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `codes` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 20000) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Há endereços com estoque: ….

### `location.create`

Cria um endereço com sua hierarquia (corredor, porta-paletes, nível, posição), tipo físico, medidas, capacidades e restrições.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.create` | não | não | sim, passo 30: Endereços | core |

| Campo | Tipo | Obrigatório | Padrão | Descrição |
|---|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |  |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |  |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |  |
| `role` | um de: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | não | `"storage"` |  |
| `locationTypeCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |  |  |
| `pickSequence` | inteiro | não | `0` |  |
| `maxUnits` | número (> 0) | não |  |  |
| `allowMixedItems` | sim/não | não | `true` |  |
| `allowMixedLots` | sim/não | não | `true` |  |
| `aisle` | texto (1 a 20 caracteres) | não |  |  |
| `bay` | texto (1 a 20 caracteres) | não |  |  |
| `level` | texto (1 a 20 caracteres) | não |  |  |
| `position` | texto (1 a 20 caracteres) | não |  |  |
| `kind` | um de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | não |  |  |
| `putawaySequence` | inteiro | não |  |  |
| `heightCm` | número (> 0) | não |  |  |
| `widthCm` | número (> 0) | não |  |  |
| `depthCm` | número (> 0) | não |  |  |
| `maxVolumeM3` | número (> 0) | não |  |  |
| `maxWeightKg` | número (> 0) | não |  |  |
| `capacityUom` | texto (1 a 10 caracteres) | não |  |  |
| `capacityUomQty` | número (> 0) | não |  |  |
| `temperatureClass` | um de: `ambient`, `refrigerated`, `frozen` | não |  |  |
| `controlled` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `hazmatApproved` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `allowMixedOwners` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `allowMixedExpiry` | sim/não ou um de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | não |  |  |
| `floorHeightCm` | número (≥ 0, ≤ 5000) | não |  |  |
| `attributes` | objeto | não | `{}` |  |
| `customFields` | objeto | não |  | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o tipo de endereço "…".

### `location.generate`

Gera endereços em série por faixas (corredores x porta-paletes x níveis x posições) com máscara de nome configurável, sequência de percurso em serpentina opcional e os mesmos atributos para todos. Os que já existem são ignorados.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.generate` | não | não | não | core |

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
POST /api/commands/location.generate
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

### `location.update`

Muda atributos de um endereço: função, sequências, hierarquia, tipo físico, medidas, capacidades, temperatura e misturas.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.update` | não | não | não | core |

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `role` | um de: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | não |  |
| `pickSequence` | inteiro | não |  |
| `aisle` | texto (1 a 20 caracteres) ou vazio (null) | não |  |
| `bay` | texto (1 a 20 caracteres) ou vazio (null) | não |  |
| `level` | texto (1 a 20 caracteres) ou vazio (null) | não |  |
| `position` | texto (1 a 20 caracteres) ou vazio (null) | não |  |
| `kind` | um de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | não |  |
| `putawaySequence` | inteiro | não |  |
| `maxUnits` | número (> 0) ou vazio (null) | não |  |
| `heightCm` | número (> 0) ou vazio (null) | não |  |
| `widthCm` | número (> 0) ou vazio (null) | não |  |
| `depthCm` | número (> 0) ou vazio (null) | não |  |
| `maxVolumeM3` | número (> 0) ou vazio (null) | não |  |
| `maxWeightKg` | número (> 0) ou vazio (null) | não |  |
| `capacityUom` | texto (1 a 10 caracteres) ou vazio (null) | não |  |
| `capacityUomQty` | número (> 0) ou vazio (null) | não |  |
| `temperatureClass` | um de: `ambient`, `refrigerated`, `frozen` | não |  |
| `controlled` | sim/não | não |  |
| `hazmatApproved` | sim/não | não |  |
| `allowMixedItems` | sim/não | não |  |
| `allowMixedLots` | sim/não | não |  |
| `allowMixedOwners` | sim/não | não |  |
| `allowMixedExpiry` | sim/não | não |  |
| `floorHeightCm` | número (≥ 0, ≤ 5000) ou vazio (null) | não |  |
| `customFields` | objeto | não | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `owner.archive`

Arquiva um depositante sem estoque. Sempre exige aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `owner.archive` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/owner.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O depositante ainda tem … unidades em estoque.

### `owner.create`

Cria um depositante (cliente em um 3PL ou a própria empresa).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `owner.create` | não | não | sim, passo 15: Depositantes | core |

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `name` | texto (1 a 200 caracteres) | sim |  |
| `customFields` | objeto | não | Campos personalizados de dueño de inventario: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/owner.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `partner.create`

Cria um fornecedor, cliente ou transportadora.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `partner.create` | não | não | sim, passo 16: Fornecedores, clientes e transportadoras | core |

| Campo | Tipo | Obrigatório | Padrão | Descrição |
|---|---|---|---|---|
| `kind` | um de: `supplier`, `customer`, `carrier` | sim |  |  |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |  |
| `name` | texto (1 a 200 caracteres) | sim |  |  |
| `contact` | objeto | não | `{}` |  |
| `customFields` | objeto | não |  | Campos personalizados de proveedor, cliente o transportista: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/partner.create
Content-Type: application/json

{
  "input": {
    "kind": "supplier",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `setting.clear`

Remove uma configuração de um nível para que volte a herdar do nível superior.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `setting.clear` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `key` | texto | sim |
| `scopeKind` | um de: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | sim |
| `scopeCode` | texto | não |
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/setting.clear
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `setting.revert`

Volta uma configuração ao valor que tinha antes de uma alteração do histórico. A volta também fica auditada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `setting.set` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `key` | texto | sim |
| `scopeKind` | um de: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | sim |
| `scopeCode` | texto | não |
| `warehouseCode` | texto | não |
| `auditId` | inteiro (> 0) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/setting.revert
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "auditId": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei essa alteração no histórico desta configuração.

### `setting.set`

Define uma configuração em um nível (organização, armazém, zona, endereço, classe, item ou depositante).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `setting.set` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `key` | texto | sim |
| `scopeKind` | um de: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | sim |
| `scopeCode` | texto | não |
| `warehouseCode` | texto | não |
| `value` | qualquer | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/setting.set
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "value": null
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): "…" não é configurado no nível ….
- `invalid` (422): Valor inválido para "…": …

### `warehouse.archive`

Arquiva um armazém vazio. Sempre exige aprovação de outra pessoa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `warehouse.archive` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/warehouse.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O armazém ainda tem … unidades. Esvazie-o antes de arquivar.
- `conflict` (409): O armazém tem … tarefas abertas.

### `warehouse.create`

Cria um armazém.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `warehouse.create` | não | não | sim, passo 10: Armazéns | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `name` | texto (1 a 200 caracteres) | sim |  |
| `timezone` | texto | não | `"America/Mexico_City"` |
| `address` | objeto | não | `{}` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/warehouse.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Fuso horário desconhecido: …

### `warehouse.update`

Muda nome, fuso horário ou endereço de um armazém.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `warehouse.update` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `name` | texto (1 a 200 caracteres) | não |
| `timezone` | texto | não |
| `address` | objeto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/warehouse.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `zone.create`

Cria uma zona dentro de um armazém.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `zone.create` | não | não | sim, passo 20: Zonas | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `name` | texto (1 a 200 caracteres) | sim |  |
| `kind` | um de: `storage`, `pick`, `bulk`, `dock`, `staging`, `returns`, `quarantine`, `cold`, `controlled` | não | `"storage"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/zone.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

## Consultas (somente leitura)

### `view.item_classes`

Classes de item com a classe pai.

Somente leitura. Permissão: `view.item_classes`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.item_classes
Content-Type: application/json

{
  "input": {}
}
```

### `view.items`

Catálogo de itens.

Somente leitura. Permissão: `view.items`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `search` | texto | não |  |
| `ownerCode` | texto | não |  |
| `limit` | inteiro (≤ 1000) | não | `200` |
| `offset` | inteiro | não | `0` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.items
Content-Type: application/json

{
  "input": {}
}
```

### `view.locations`

Endereços de um armazém com sua ocupação, atributos e bloqueios.

Somente leitura. Permissão: `view.locations`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `zoneCode` | texto | não |  |
| `aisle` | texto | não |  |
| `search` | texto | não |  |
| `limit` | inteiro (≤ 1000) | não | `200` |
| `offset` | inteiro | não | `0` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.locations
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.owners`

Depositantes.

Somente leitura. Permissão: `view.owners`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.owners
Content-Type: application/json

{
  "input": {}
}
```

### `view.partners`

Fornecedores, clientes e transportadoras.

Somente leitura. Permissão: `view.partners`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `kind` | um de: `supplier`, `customer`, `carrier` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.partners
Content-Type: application/json

{
  "input": {}
}
```

### `view.setting_history`

Histórico de mudanças de uma configuração em um nível: quem, quando, valor anterior e novo.

Somente leitura. Permissão: `view.settings`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `key` | texto | sim |
| `scopeKind` | um de: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | sim |
| `scopeCode` | texto | não |
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.setting_history
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `view.settings`

Lista as configurações disponíveis com o valor resolvido para um contexto e de qual nível ele vem.

Somente leitura. Permissão: `view.settings`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | não |
| `sku` | texto | não |
| `locationCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.settings
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouses`

Armazéns ao seu alcance.

Somente leitura. Permissão: `view.warehouses`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `includeArchived` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.warehouses
Content-Type: application/json

{
  "input": {}
}
```

### `view.zones`

Zonas de um armazém.

Somente leitura. Permissão: `view.zones`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.zones
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
