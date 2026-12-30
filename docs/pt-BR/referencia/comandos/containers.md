# Contêineres: LPN, caixas e paletes

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/containers.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 11 · Consultas: 4

## Comandos

### `item.handling_set`

Manuseio físico de um item: frágil (vai em cima, nunca embaixo de algo pesado) e "envia em caixa própria" (não se mistura com nada). O empilhamento, a orientação e o TI×HI ficam nas unidades de embalagem (item.uom_set).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `item.handling_set` | não | não | sim, passo 42: Manuseio físico de itens | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `fragile` | sim/não | não |
| `shipAlone` | sim/não | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/item.handling_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

### `lpn.build`

Monta um palete (ou caixa) com estoque solto de um endereço: cria o LPN ou usa um vazio, coloca a quantidade e verifica o padrão TI×HI do item, a altura e o peso contra os limites. A quantidade vai na unidade lida (se você ler a caixa, são caixas).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.build` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `locationCode` | texto (1 a 64 caracteres) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `qty` | número (> 0) | sim |  |
| `lotCode` | texto (1 a 64 caracteres) | não |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |
| `lpnCode` | texto (1 a 64 caracteres) | não |  |
| `typeCode` | texto (1 a 64 caracteres) | não |  |
| `kind` | um de: `pallet`, `box`, `tote`, `cage`, `container` | não | `"pallet"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.build
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `lpn.close`

Fecha (envolve com filme stretch) um LPN: nada mais entra nem sai dele, mas ele se move completo. Em paletes, valida a altura (medida ou calculada por camadas) e o peso (da balança ou calculado) contra o tipo de palete e os limites do armazém, o padrão TI×HI e o empilhamento; em caixas, o peso e o volume. Conforme pallet.limit_check, bloqueia ou só avisa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.close` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `weightKg` | número (> 0) | não |
| `heightCm` | número (> 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.close
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O LPN … já está fechado.
- `invalid` (422): O LPN … está vazio: não há nada para fechar.

### `lpn.create`

Cadastra um LPN vazio (palete, caixa, tote, gaiola ou contêiner) em um endereço, com a etiqueta lida ou uma nova (SSCC se o armazém usar). Opcionalmente o coloca dentro de outro LPN (uma caixa no palete dela).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | não |
| `typeCode` | texto (1 a 64 caracteres) | não |
| `kind` | um de: `pallet`, `box`, `tote`, `cage`, `container` | não |
| `parentLpnCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O tipo … é …, não ….

### `lpn.dismantle`

Desmonta um LPN: o que ele tem dentro (caixas ou sub-LPN) fica solto como LPN independente, o estoque próprio dele fica solto no mesmo endereço e a etiqueta é anulada. Não é desmontado com parte reservada a um pedido.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.dismantle` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.dismantle
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): … está dentro de …, que está fechado: reabra-o primeiro.

### `lpn.empty`

Esvazia um LPN: o estoque dele fica solto (no mesmo endereço ou em outro) e o contêiner fica vazio para ser reutilizado (um tote ou uma gaiola) ou a etiqueta dele é anulada. Se tiver outros LPN dentro, desmonte-o primeiro.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.empty` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `lpnCode` | texto (1 a 64 caracteres) | sim |  |
| `toLocationCode` | texto (1 a 64 caracteres) | não |  |
| `retire` | sim/não | não | `false` |
| `reason` | texto (3 a 300 caracteres) | sim |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.empty
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O LPN … está fechado: reabra-o para esvaziá-lo.
- `conflict` (409): … contém … LPN (…): desmonte-o primeiro.
- `invalid` (422): O LPN … já está vazio.

### `lpn.move`

Move um LPN completo com tudo o que tem dentro: uma leitura move a árvore e fica uma movimentação de estoque para cada saldo, para que o livro feche. Não se move se tiver parte reservada para um pedido. Se estiver dentro de outro, move-se o de fora (ou indica-se retirá-lo).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.move` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `lpnCode` | texto (1 a 64 caracteres) | sim |  |
| `toLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `unnest` | sim/não | não | `false` |
| `reason` | texto (3 a 300 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): … está dentro de …: mova … completo ou tire … primeiro.
- `conflict` (409): … está dentro de …, que está fechado: reabra-o para tirá-lo.
- `invalid` (422): … já está em ….

### `lpn.nest`

Coloca um LPN dentro de outro (uma caixa no seu palete, um palete em um contêiner). Verifica ciclos, tamanhos, endereço, estado e misturas.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.nest` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `parentLpnCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.nest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "parentLpnCode": "LPN000001"
  }
}
```

### `lpn.print`

Imprime a etiqueta de um LPN (código de barras; GS1-128 com o SSCC, se for o caso) em uma impressora registrada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.print` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `printerCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.print
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "printerCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a impressora "…".
- `invalid` (422): A etiqueta não é válida: …

### `lpn.reopen`

Reabre um LPN fechado para corrigir o conteúdo. Um LPN expedido ou anulado não é reaberto.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.reopen` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.reopen
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O LPN … não está fechado.

### `lpn.unnest`

Retira um LPN de dentro do que o contém (a caixa sai do palete). Fica solto no mesmo endereço. O de fora não pode estar fechado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.unnest` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.unnest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não está dentro de outro LPN.
- `conflict` (409): … está dentro de …, que está fechado: reabra-o para tirá-lo.

## Consultas (somente leitura)

### `view.lpn`

Árvore de um LPN: de qual LPN faz parte, o que contém (cada nível com o detalhe por item, lote, validade, série, depositante e quantidade), quanto mede e pesa, e o histórico (estrutura e movimentações de estoque).

Somente leitura. Permissão: `view.lpn`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpn_label`

Etiqueta de um LPN em ZPL e a prévia dela (SVG) para imprimir pelo navegador.

Somente leitura. Permissão: `view.lpn_label`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.lpn_label
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpns`

Lista de LPN de um armazém: por endereço, status, tipo ou parte do código, com quantas unidades e LPN cada um tem.

Somente leitura. Permissão: `view.lpns`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `locationCode` | texto (1 a 64 caracteres) | não |  |
| `status` | um de: `active`, `closed`, `shipped`, `void` | não |  |
| `kind` | um de: `pallet`, `box`, `tote`, `cage`, `container` | não |  |
| `q` | texto (até 64 caracteres) | não |  |
| `topOnly` | sim/não | não | `true` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.lpns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.pallet_pattern`

Padrão de paletização de um item sobre um tipo de palete: caixas por camada (TI), camadas (HI), unidades por palete completo, altura e peso, limitado pela altura e pelo peso máximos e pelo que a caixa aguenta em cima.

Somente leitura. Permissão: `view.pallet_pattern`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `palletTypeCode` | texto (1 a 64 caracteres) | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.pallet_pattern
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "palletTypeCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não é um tipo de palete.
- `conflict` (409): A impressora …:… não respondeu.
- `conflict` (409): Não consegui conectar à impressora …:….
