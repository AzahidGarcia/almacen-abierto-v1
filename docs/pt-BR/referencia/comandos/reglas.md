# Regras de armazenagem

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/reglas.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 21 · Consultas: 10

## Comandos

### `aisle.set`

Cria ou muda um corredor: largura livre, comprimento e o maior equipamento que circula. Avisa se a largura for menor que a de referência do equipamento.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.update` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |  |
| `widthM` | número (> 0) | não |  |
| `lengthM` | número (> 0) | não |  |
| `equipment` | um de: `manual`, `pallet_jack`, `walkie_stacker`, `counterbalance`, `reach_truck`, `order_picker`, `vna_turret`, `other` | não | `"manual"` |
| `oneWay` | sim/não | não | `false` |
| `note` | texto (até 300 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/aisle.set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `allocation.force_lot`

Atribui a uma linha de pedido um lote fora da rotação (por exemplo, o cliente aceita um lote com validade mais curta ou é preciso tirar um lote com embalagem avariada). Pede motivo e a permissão pick.rotation_override; fica no log. Não passa por cima de bloqueios nem da validade mínima.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pick.rotation_override` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |
| `lineNo` | inteiro (> 0) | sim |
| `lotCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `reason` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/allocation.force_lot
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lineNo": 1,
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O pedido está ….
- `not_found` (404): Não encontrei a linha … do pedido.
- `invalid` (422): O cliente pediu o lote …: não é possível alocar outro.
- `not_found` (404): Não encontrei o lote … do item.
- `conflict` (409): O lote … está bloqueado: não pode ser alocado.
- `invalid` (422): O lote … não cumpre a validade mínima de … dias: isso não pode ser ignorado.
- `conflict` (409): A linha já tem tarefa de separação: a troca de lote é feita ao separar, lendo o lote com um motivo de fora da rotação.
- `conflict` (409): Do lote … há … disponíveis e a linha precisa de ….

### `customer.rotation_set`

Giro e validade mínima que um cliente exige: estratégia própria (FIFO, FEFO, LIFO, FMFO, LOT), dias mínimos de validade e porcentagem mínima de validade restante (por exemplo, 75 = o produto deve chegar com 3/4 da validade). Vazio = usa a configuração.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `order.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `customerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `allocationStrategy` | um de: `FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` ou vazio (null) | não |
| `minShelfLifeDays` | inteiro (≥ 0, ≤ 3650) ou vazio (null) | não |
| `minShelfLifePct` | número (≥ 0, ≤ 100) ou vazio (null) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/customer.rotation_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o cliente "…".

### `item_family.archive`

Arquiva uma família. Não é possível se ela tiver subfamílias ativas ou itens atribuídos: reatribua-os primeiro.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item_family.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `reason` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item_family.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A família "…" tem … famílias ou subfamílias ativas abaixo dela: arquive-as ou mova-as primeiro.
- `conflict` (409): A família "…" tem … itens: atribua-os a outra família antes de arquivá-la.

### `item_family.create`

Cria um departamento, família ou subfamília de itens. Uma família fica dentro de um departamento e uma subfamília dentro de uma família.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item_family.create` | não | não | sim, passo 16: Famílias de itens | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `name` | texto (1 a 120 caracteres) | sim |
| `level` | um de: `department`, `family`, `subfamily` | sim |
| `parentCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `description` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item_family.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "level": "department"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um(a) … precisa do seu … (parentCode).
- `invalid` (422): "…" está arquivada.
- `invalid` (422): Um(a) … pertence a um(a) …, e "…" é ….
- `invalid` (422): Um departamento é o nível mais alto: não tem pai.
- `conflict` (409): A família "…" já existe.

### `item_family.update`

Muda nome, descrição ou pai de uma família (o pai deve ser do nível imediatamente superior).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item_family.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `name` | texto (1 a 120 caracteres) | não |
| `parentCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `description` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item_family.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A família "…" está arquivada.
- `invalid` (422): "…" está arquivada.

### `item.family_assign`

Atribui uma família (departamento, família ou subfamília) a um ou vários itens. As regras e grupos dela são herdados.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item.family_assign` | não | não | sim, passo 42: Família de itens (atribuição) | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `familyCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `skus` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 5000) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item.family_assign
Content-Type: application/json

{
  "input": {
    "familyCode": "CODIGO-1",
    "skus": [
      "texto"
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A família "…" está arquivada.

### `location.merge_compartments`

Desfaz a divisão de um endereço: arquiva os compartimentos dele (devem estar vazios).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.update` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `locationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `reason` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.merge_compartments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não está dividido.
- `conflict` (409): Os compartimentos … têm estoque: mova-o antes de uni-los.

### `location.subdivide`

Divide um endereço em compartimentos (por exemplo, uma prateleira com lado seco e lado úmido, ou um espaço de piso com duas posições). Cada compartimento é um endereço filho com medidas próprias e os grupos que aceita. O endereço deve estar vazio.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.update` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `locationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `compartments` | lista de objetos (mínimo 2, máximo 20) | sim |  |
| `compartments[].suffix` | texto (1 a 12 caracteres, padrão `^[A-Za-z0-9]+$`) | sim |  |
| `compartments[].widthCm` | número (> 0) | não |  |
| `compartments[].heightCm` | número (> 0) | não |  |
| `compartments[].depthCm` | número (> 0) | não |  |
| `compartments[].maxWeightKg` | número (> 0) | não |  |
| `compartments[].maxUnits` | número (> 0) | não |  |
| `compartments[].onlyGroups` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (máximo 20) | não | `[]` |
| `compartments[].denyGroups` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (máximo 20) | não | `[]` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/location.subdivide
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "compartments": [
      {
        "suffix": "texto"
      }
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … já é um compartimento: não pode ser dividido de novo.
- `conflict` (409): … já está dividido: una os compartimentos antes de dividi-lo de novo.
- `conflict` (409): … tem estoque: mova-o antes de dividir o endereço (o estoque deve ficar em um compartimento).
- `invalid` (422): Os sufixos dos compartimentos se repetem.
- `invalid` (422): Os compartimentos somam … cm de largura e … mede … cm.
- `conflict` (409): Já existe um endereço ….

### `rack.archive`

Arquiva um porta-paletes e os endereços dele (devem estar vazios). Por exemplo, ao desmontar um vão.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.archive` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `aisleCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `reason` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rack.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o porta-paletes …-….
- `conflict` (409): O porta-paletes tem estoque em …: esvazie-o antes de arquivar.

### `rack.create`

Cadastra um porta-paletes (vão) com medidas, níveis e carga por nível, e opcionalmente gera os endereços dele (corredor-vão-nível-posição) com medidas, altura desde o piso e peso máximo calculados. Se um endereço já existir, liga-o ao porta-paletes.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `location.generate` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `aisleCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `rackType` | um de: `selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`, `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block` | não | `"selective"` |
| `heightCm` | número (> 0) | sim |  |
| `widthCm` | número (> 0) | sim |  |
| `depthCm` | número (> 0) | sim |  |
| `levels` | inteiro (≥ 1, ≤ 30) | sim |  |
| `positionsPerLevel` | inteiro (≥ 1, ≤ 50) | não | `1` |
| `levelLoadKg` | número (> 0) | não |  |
| `bayLoadKg` | número (> 0) | não |  |
| `levelLoadsKg` | lista de número (> 0) (máximo 30) | não |  |
| `frameLoadKg` | número (> 0) | não |  |
| `manufacturer` | texto (até 120 caracteres) | não |  |
| `plateReference` | texto (até 120 caracteres) | não |  |
| `levelHeightsCm` | lista de número (≥ 0) | não |  |
| `clearanceCm` | número (≥ 0, ≤ 100) | não | `15` |
| `generateLocations` | sim/não | não | `true` |
| `role` | um de: `storage`, `pick` | não | `"storage"` |
| `kind` | um de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack` | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rack.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "heightCm": 1,
    "widthCm": 1,
    "depthCm": 1,
    "levels": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O porta-paletes mede … cm e o pé-direito livre do galpão é … cm.
- `invalid` (422): Você informou … alturas para … níveis.
- `invalid` (422): As alturas dos níveis devem ir de baixo para cima, sem repetir.
- `invalid` (422): O último nível (… cm) fica na altura do montante (… cm) ou acima.
- `invalid` (422): Você informou a carga de … níveis e o porta-paletes tem ….
- `conflict` (409): O porta-paletes …-… já existe.
- `conflict` (409): O endereço … já pertence a outro porta-paletes.

### `storage_group.archive`

Arquiva um grupo: ele deixa de valer em regras, restrições e heranças (que ficam no histórico).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `reason` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `storage_group.assign`

Atribui um grupo a um item, classe ou família (os de baixo herdam), ou com mode=exclude o remove de um nível que o herdaria.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.assign` | não | não | sim, passo 43: Grupos de armazenagem (atribuição) | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `groupCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `targetKind` | um de: `item`, `item_class`, `item_family` | sim |  |
| `targetCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |  |
| `mode` | um de: `include`, `exclude` | não | `"include"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.assign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

### `storage_group.create`

Cria um grupo de armazenagem (seco, úmido, alérgeno, químico...) com as zonas preferidas de endereçamento.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.create` | não | não | sim, passo 18: Grupos de armazenagem | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `name` | texto (1 a 120 caracteres) | sim |  |
| `category` | um de: `temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | não | `"other"` |
| `description` | texto (até 500 caracteres) | não |  |
| `preferredZoneCodes` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (máximo 20) | não | `[]` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O grupo "…" já existe.

### `storage_group.restrict`

Restringe uma zona ou endereço por grupo: only = só aceita itens destes grupos (por exemplo, o lado seco de uma prateleira), deny = não aceita itens deste grupo. Vale para toda movimentação e para o endereçamento sugerido.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.restrict` | não | não | sim, passo 45: Restrições de grupos por zona ou endereço | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `locationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `groupCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `mode` | um de: `only`, `deny` | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.restrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "mode": "only"
  }
}
```

### `storage_group.rule_clear`

Remove uma regra de compatibilidade entre dois grupos em um âmbito; volta a valer a do âmbito mais geral, se houver.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.rule_set` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `groupA` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `groupB` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `reason` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.rule_clear
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei uma regra entre … e … nesse âmbito.
- `invalid` (422): Indique uma zona ou um endereço (só um).

### `storage_group.rule_set`

Define a compatibilidade entre dois grupos: none (permitido), location (não no mesmo endereço), adjacent (nem vizinhos), aisle (não no mesmo corredor), zone (não na mesma zona) ou below (o grupo A sempre abaixo do B). Pode ser de toda a organização, de um armazém ou de uma zona; vale a mais específica.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.rule_set` | não | não | sim, passo 44: Matriz de compatibilidade de grupos | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `groupA` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `groupB` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `separation` | um de: `none`, `location`, `adjacent`, `aisle`, `zone`, `below` | sim |
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `note` | texto (até 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.rule_set
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "separation": "none"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Uma regra de compatibilidade é entre dois grupos diferentes.

### `storage_group.unassign`

Remove a atribuição (ou a exclusão) de um grupo em um item, classe ou família; volta a herdar do nível de cima.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.assign` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `groupCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `targetKind` | um de: `item`, `item_class`, `item_family` | sim |
| `targetCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.unassign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei uma atribuição do grupo … em ….
- `invalid` (422): Para uma regra de zona, indique também o armazém.

### `storage_group.unrestrict`

Remove a restrição de um grupo em uma zona ou endereço.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.restrict` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `locationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `groupCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `reason` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.unrestrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei uma restrição do grupo … ali.

### `storage_group.update`

Muda nome, categoria, descrição ou zonas preferidas de um grupo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `storage_group.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `name` | texto (1 a 120 caracteres) | não |
| `category` | um de: `temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | não |
| `description` | texto (até 500 caracteres) | não |
| `preferredZoneCodes` | lista de texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) (máximo 20) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/storage_group.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `warehouse.dimensions_set`

Registra as medidas do galpão: comprimento, largura, altura livre, área útil e resistência do piso.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `warehouse.update` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `lengthM` | número (> 0) | não |
| `widthM` | número (> 0) | não |
| `clearHeightM` | número (> 0) | não |
| `usableAreaM2` | número (> 0) | não |
| `floorLoadKgM2` | número (> 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/warehouse.dimensions_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A área útil (… m²) não pode ser maior que comprimento vezes largura (… m²).
- `conflict` (409): O porta-paletes …-… mede … cm e o pé-direito livre ficaria em … cm.

## Consultas (somente leitura)

### `view.item_families`

Departamentos, famílias e subfamílias com o pai e quantos itens têm.

Somente leitura. Permissão: `view.item_families`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `includeArchived` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.item_families
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_storage_profile`

Por que um item é guardado onde é guardado: família, classe, grupos efetivos (e de onde os herda), preferências de endereçamento e giro.

Somente leitura. Permissão: `view.items`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.item_storage_profile
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rotation_overrides`

Log de lotes separados ou alocados fora da rotação configurada, com motivo e quem autorizou.

Somente leitura. Permissão: `view.rotation_overrides`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `limit` | inteiro (≥ 1, ≤ 500) | não | `100` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rotation_overrides
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_conflicts`

Estoque que hoje não cumpre as restrições de grupos ou a matriz de compatibilidade (por exemplo, depois de mudar uma regra).

Somente leitura. Permissão: `view.storage_groups`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.storage_conflicts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_group_matrix`

Matriz de compatibilidade entre grupos: a regra efetiva de cada par para um armazém ou zona, e de qual âmbito ela vem.

Somente leitura. Permissão: `view.storage_groups`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `zoneCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.storage_group_matrix
Content-Type: application/json

{
  "input": {}
}
```

### `view.storage_group_members`

A quais itens, classes e famílias um grupo está atribuído (ou excluído).

Somente leitura. Permissão: `view.storage_groups`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `groupCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.storage_group_members
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1"
  }
}
```

### `view.storage_group_restrictions`

Quais grupos cada zona, endereço e compartimento do armazém aceita (somente) ou recusa.

Somente leitura. Permissão: `view.storage_groups`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.storage_group_restrictions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_groups`

Grupos de armazenagem com categoria, zonas preferidas e a quantos itens, classes e famílias são atribuídos.

Somente leitura. Permissão: `view.storage_groups`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.storage_groups
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouse_layout`

Medidas do galpão, corredores e porta-paletes do armazém, com quantos endereços cada porta-paletes tem.

Somente leitura. Permissão: `view.locations`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.warehouse_layout
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.warehouse_occupancy`

Ocupação dos endereços de armazenagem por posição (ocupados contra totais) e por volume (m³ usados contra capacidade), agrupada por zona, corredor ou porta-paletes. Os endereços divididos contam pelos seus compartimentos.

Somente leitura. Permissão: `view.locations`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `by` | um de: `zone`, `aisle`, `rack` | não | `"zone"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.warehouse_occupancy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
