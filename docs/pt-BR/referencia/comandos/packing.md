# Embalagem e expedição

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/packing.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 9 · Consultas: 3

## Comandos

### `carton.type_set`

Registra ou atualiza um tipo de contêiner do catálogo (caixa, tote, gaiola, palete ou contêiner): medidas internas (em paletes: comprimento e largura do tampo e altura do palete vazio), peso máximo, peso vazio, altura máxima carregada e de onde vêm as medidas.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `carton.type_set` | não | não | sim, passo 15: Tipos de caixa e palete | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres) | sim |  |
| `name` | texto (1 a 80 caracteres) | sim |  |
| `kind` | um de: `box`, `pallet`, `tote`, `cage`, `container` | não | `"box"` |
| `lengthCm` | número (> 0) | sim |  |
| `widthCm` | número (> 0) | sim |  |
| `heightCm` | número (> 0) | sim |  |
| `maxWeightKg` | número (> 0) | sim |  |
| `tareKg` | número (≥ 0) | não | `0` |
| `maxLoadHeightCm` | número (> 0) | não |  |
| `overhangCm` | número (≥ 0) | não | `0` |
| `nestRank` | inteiro (≥ 1, ≤ 9) | não |  |
| `standard` | texto (até 600 caracteres) | não |  |
| `archive` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/carton.type_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "lengthCm": 1,
    "widthCm": 1,
    "heightCm": 1,
    "maxWeightKg": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A altura máxima carregada (… cm) deve ser maior que a do palete vazio (… cm).

### `pack.finish`

Conclui a embalagem de um pedido conferindo às cegas: tudo o que foi separado deve estar escaneado em caixas fechadas. Se algo faltar ou sobrar, diz o quê.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.finish` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.finish
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A embalagem não bate com o que foi separado. ….

### `pack.move`

Reembalagem: passa unidades de uma caixa para outra do mesmo pedido (ambas abertas).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.move` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `fromContainerId` | texto (formato uuid) | sim |
| `toContainerId` | texto (formato uuid) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `reason` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.move
Content-Type: application/json

{
  "input": {
    "fromContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Só é possível reembalar entre caixas do mesmo pedido.
- `conflict` (409): A caixa … não está aberta.

### `pack.nest`

Coloca uma caixa sobre um palete aberto (ou a deixa solta se não for indicado palete). Verifica o que pode ser juntado no palete (pedido, cliente e parada), em qual camada vai, se o que está embaixo aguenta o empilhamento e se o pesado vai embaixo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.nest` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `containerId` | texto (formato uuid) | sim |  |
| `palletCode` | texto (1 a 64 caracteres) ou vazio (null) | não | `null` |
| `layer` | inteiro (> 0) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.nest
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um palete não vai em cima de outro.
- `conflict` (409): A caixa … está ….
- `conflict` (409): A caixa … está no palete …, que está fechado: reabra-o para tirá-la.

### `pack.remove`

Retira unidades de uma caixa aberta (desembalagem parcial). A linha anterior fica anulada no histórico.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.remove` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `containerId` | texto (formato uuid) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `reason` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.remove
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

### `pack.reopen`

Reabre uma caixa ou um palete fechado (por exemplo, para corrigir o conteúdo). Uma caixa expedida não é reaberta.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.reopen` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `containerId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.reopen
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A caixa … está …: só se reabre uma caixa fechada.

### `pack.suggest`

Sugere em quais caixas do catálogo embalar o que foi separado de um pedido: por volume, medidas e peso, sem misturar temperaturas nem classes de risco incompatíveis, com o que vai sozinho em caixa própria e a ordem de acomodação (pesado embaixo, frágil em cima). Não muda nada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.suggest` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.suggest
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Não há nada separado pendente de embalagem neste pedido.
- `invalid` (422): Não há tipos de caixa no catálogo: cadastre-os primeiro.

### `pack.unpack`

Desembala uma caixa inteira (aberta ou fechada): o conteúdo dela volta a ficar separado sem embalar e a caixa é cancelada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.unpack` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `containerId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.unpack
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A caixa … está ….

### `pallet.rule_set`

Limites de palete que um cliente ou uma transportadora exige: tipo de palete, altura e peso máximos (incluindo o palete) e se aceita paletes mistos. São verificados ao fechar o palete, junto com os do tipo de palete e do armazém; vale o mais rigoroso.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pallet.rule_set` | não | não | sim, passo 18: Regras de palete por cliente ou transportadora | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `partnerKind` | um de: `customer`, `carrier` | sim |  |
| `partnerCode` | texto (1 a 64 caracteres) | sim |  |
| `palletTypeCode` | texto (1 a 64 caracteres) | não |  |
| `maxHeightCm` | número (> 0) | não |  |
| `maxWeightKg` | número (> 0) | não |  |
| `allowMixedItems` | sim/não | não | `true` |
| `note` | texto (até 300 caracteres) | não |  |
| `archive` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pallet.rule_set
Content-Type: application/json

{
  "input": {
    "partnerKind": "customer",
    "partnerCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não é um tipo de palete.

## Consultas (somente leitura)

### `view.carton_types`

Catálogo de tipos de contêiner: caixas, totes, gaiolas, paletes e contêineres, com medidas, pesos e de onde saem.

Somente leitura. Permissão: `view.carton_types`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.carton_types
Content-Type: application/json

{
  "input": {}
}
```

### `view.packing_list`

Lista de embalagem de um pedido (para imprimir): caixas, paletes e o conteúdo deles com lotes e séries.

Somente leitura. Permissão: `view.packing_list`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.packing_list
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.pallet_plan`

Proposta de montagem de paletes de saída para um ou vários pedidos (uma parada): paletes completos por item com seu TI×HI e paletes mistos com o pesado embaixo e o frágil em cima, contra os limites do tipo de palete, do armazém e do cliente.

Somente leitura. Permissão: `view.pallet_plan`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderIds` | lista de texto (formato uuid) (mínimo 1, máximo 200) | sim |
| `palletTypeCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.pallet_plan
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "palletTypeCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei algum dos pedidos.
- `invalid` (422): Os pedidos são de armazéns diferentes.
- `invalid` (422): … não é um tipo de palete.
