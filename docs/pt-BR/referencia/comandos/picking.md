# Separação

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/picking.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 12 · Consultas: 3

## Comandos

### `order.customer_policy_set`

Define o que um cliente aceita: porcentagem de separação a mais, decisão diante de falta e se aceita substitutos. Vazio = é usada a configuração geral.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `order.customer_policy_set` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `customerCode` | texto (1 a 64 caracteres) | sim |
| `acceptOverShipPct` | número (≥ 0, ≤ 100) ou vazio (null) | não |
| `shortageAction` | um de: `ship_partial`, `backorder`, `cancel_line` ou vazio (null) | não |
| `allowSubstitution` | sim/não ou vazio (null) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/order.customer_policy_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o cliente "…".

### `order.release`

Liberação contínua sem onda: pega os pedidos abertos por prioridade, aloca estoque e cria as tarefas de separação na hora.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `order.release` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `stagingLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `orderNumbers` | lista de texto (1 a 64 caracteres) | não |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |
| `maxOrders` | inteiro (≥ 1, ≤ 500) | não | `20` |
| `pickMethod` | um de: `discrete`, `batch`, `zone` | não | `"discrete"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/order.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não é um endereço de preparação ou expedição.
- `invalid` (422): Não há pedidos para liberar.

### `order.resolve_shortage`

Resolve as linhas de um pedido que não conseguiram estoque: tenta alocar de novo e, ao que continuar faltando, aplica a decisão (expedir parcial, backorder ou cancelar a linha).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `order.resolve_shortage` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `orderId` | texto (formato uuid) | sim |  |
| `action` | um de: `ship_partial`, `backorder`, `cancel_line` | não |  |
| `reason` | texto (3 a 200 caracteres) | não | `"Faltante de inventario"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/order.resolve_shortage
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.substitute_set`

Registra (ou arquiva) um substituto permitido para um item, opcionalmente só para um cliente.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `order.substitute_set` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `substituteSku` | texto (1 a 64 caracteres) | sim |  |
| `customerCode` | texto (1 a 64 caracteres) | não |  |
| `ratio` | número (> 0) | não | `1` |
| `priority` | inteiro (≥ 1, ≤ 99) | não | `1` |
| `archive` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/order.substitute_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "substituteSku": "SKU-001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um item não pode ser substituto de si mesmo.
- `not_found` (404): Não encontrei o cliente "…".

### `pick.damaged`

Item avariado no endereço: passa-o para o status avariado (mesmo lugar, para a qualidade decidir), libera essa parte e a realoca de outro estoque.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pick.damaged` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `damagedQty` | número (> 0) | sim |
| `reason` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pick.damaged
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "damagedQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Informe a avaria no endereço da tarefa (…).
- `invalid` (422): Esse não é o item da tarefa.

### `pick.from_alternate`

Separa de um endereço diferente do alocado (com motivo): passa a reserva para esse endereço e confirma a separação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pick.from_alternate` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `reason` | texto (3 a 200 caracteres) | sim |
| `containerCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pick.from_alternate
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Esse é o endereço alocado: use a separação normal.
- `invalid` (422): Esse não é o item da tarefa.
- `invalid` (422): Faltam só … para separar nesta tarefa.

### `pick.location_empty`

O separador chega e o endereço está vazio: cria contagem do endereço, realoca a partir de outro endereço esta tarefa e as demais que apontavam para lá e, se não houver mais, aplica a decisão diante de falta.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pick.location_empty` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `taskId` | texto (formato uuid) | sim |  |
| `locationCode` | texto (1 a 64 caracteres) | sim |  |
| `reason` | texto (3 a 200 caracteres) | não | `"Ubicación vacía al surtir"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pick.location_empty
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Confirme vazio o endereço da tarefa (…), não outro.

### `pick.substitute`

Separa um item substituto registrado quando falta o original, se o depositante e o cliente permitirem. O original fica coberto na linha e o substituto vai em uma linha nova vinculada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pick.substitute` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `reason` | texto (3 a 200 caracteres) | sim |
| `containerCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pick.substitute
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Esse é o item original: use a separação normal.
- `invalid` (422): Esta tarefa junta vários pedidos: substitua a partir da tarefa de um único pedido.
- `invalid` (422): … não está registrado como substituto permitido deste item.
- `invalid` (422): O substituto deve ser do mesmo depositante.
- `invalid` (422): Com … do substituto você cobre … e só faltam ….
- `not_found` (404): Não encontrei o lote … do substituto.
- `conflict` (409): O lote … está bloqueado.
- `invalid` (422): O substituto é controlado por lote: leia o lote.
- `conflict` (409): Em … não há … livres de ….
- `conflict` (409): O estoque de … acabou de ser pego por outro pedido.

### `pick.undo`

Desfaz uma separação (por erro do separador): devolve a quantidade da preparação ao endereço dela com uma movimentação de estorno auditada e a tarefa volta a ficar pendente.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pick.undo` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `qty` | número (> 0) | sim |
| `reason` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pick.undo
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Essa tarefa não é de separação.
- `forbidden` (403): Essa tarefa foi separada por outra pessoa: peça a um supervisor que a desfaça.
- `invalid` (422): Só foram separadas … nesta tarefa.
- `conflict` (409): O pedido já foi expedido: registre uma devolução.
- `conflict` (409): Essa quantidade já está embalada: primeiro tire-a da caixa (desembalar) e depois desfaça a separação.
- `conflict` (409): Não foi possível reservar de novo o estoque devolvido.
- `conflict` (409): Só é possível desfazer …: o resto já não está na preparação.

### `wave.cancel`

Cancela ou desfaz uma onda: libera reservas, cancela as tarefas pendentes dela, devolve o que já foi separado com tarefas de reendereçamento e deixa os pedidos livres para outra onda.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `wave.cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `waveId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 200 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/wave.cancel
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a onda.
- `conflict` (409): A onda já está cancelada.

### `wave.preview`

Prévia de uma onda antes de liberá-la: pedidos, linhas, unidades, faltas previstas e tarefas por zona. Simula o planejamento e a liberação e desfaz tudo; não muda nada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `wave.preview` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `waveId` | texto (formato uuid) | não |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `templateCode` | texto (1 a 64 caracteres) | não |
| `stagingLocationCode` | texto (1 a 64 caracteres) | não |
| `pickMethod` | um de: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | não |
| `orderNumbers` | lista de texto (1 a 64 caracteres) | não |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `customerCode` | texto (1 a 64 caracteres) | não |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `maxOrders` | inteiro (≥ 1, ≤ 5000) | não |
| `maxPriority` | inteiro (≥ 1, ≤ 99) | não |
| `cutoffTime` | texto (padrão `^\d{2}:\d{2}$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/wave.preview
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a onda.
- `invalid` (422): Indique a onda ou o armazém.
- `conflict` (409): A onda está …: a prévia é para ondas planejadas.

### `wave.template_set`

Cria ou atualiza um modelo de onda: critérios salvos (depositante, cliente, transportadora, prioridade, dias, horário de corte), método e endereço de preparação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `wave.template_set` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `code` | texto (1 a 64 caracteres) | sim |  |
| `name` | texto (1 a 80 caracteres) | sim |  |
| `pickMethod` | um de: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | não | `"discrete"` |
| `stagingLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |
| `customerCode` | texto (1 a 64 caracteres) | não |  |
| `carrierCode` | texto (1 a 64 caracteres) | não |  |
| `maxOrders` | inteiro (≥ 1, ≤ 5000) | não | `100` |
| `maxPriority` | inteiro (≥ 1, ≤ 99) | não |  |
| `shipWithinDays` | inteiro (≥ 0, ≤ 365) | não |  |
| `cutoffTime` | texto (padrão `^\d{2}:\d{2}$`) | não |  |
| `clusterSize` | inteiro (≥ 1, ≤ 50) | não | `6` |
| `replenishFirst` | sim/não | não | `false` |
| `archive` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/wave.template_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não é um endereço de preparação ou expedição.

## Consultas (somente leitura)

### `view.substitutes`

Substitutos permitidos por item (e cliente).

Somente leitura. Permissão: `view.substitutes`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.substitutes
Content-Type: application/json

{
  "input": {}
}
```

### `view.wave_detail`

Detalhe de uma onda: pedidos, faltas, tarefas por zona e exceções de separação.

Somente leitura. Permissão: `view.wave_detail`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `waveId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.wave_detail
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a onda.

### `view.wave_templates`

Modelos de onda de um armazém.

Somente leitura. Permissão: `view.wave_templates`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.wave_templates
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
