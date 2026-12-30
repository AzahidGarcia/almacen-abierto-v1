# Saídas: pedidos e ondas

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/outbound.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 14 · Consultas: 4

## Comandos

### `label.print`

Imprime a etiqueta de uma caixa em uma impressora registrada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `label.print` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `containerId` | texto (formato uuid) | sim |
| `printerCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/label.print
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "printerCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a caixa.
- `invalid` (422): A etiqueta não é válida: …
- `not_found` (404): Não encontrei a impressora "…".

### `order.allocate`

Reserva estoque para um pedido conforme a estratégia configurada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `order.allocate` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/order.allocate
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.cancel`

Cancela um pedido não expedido: libera reservas e tarefas; o que já foi separado volta ao endereço com tarefas de reendereçamento.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `order.cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |
| `reason` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/order.cancel
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O pedido já está ….

### `order.create`

Registra um pedido de saída.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `order.create` | não | não | sim, passo 70: Pedidos de saída | core |

| Campo | Tipo | Obrigatório | Padrão | Descrição |
|---|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |  |
| `orderNumber` | texto (1 a 64 caracteres) | sim |  |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |  |
| `customerCode` | texto (1 a 64 caracteres) | não |  |  |
| `carrierCode` | texto (1 a 64 caracteres) | não |  |  |
| `shipTo` | objeto | não | `{}` |  |
| `shipTo.name` | texto (até 200 caracteres) | não |  |  |
| `shipTo.contact` | texto (até 200 caracteres) | não |  |  |
| `shipTo.phone` | texto (até 200 caracteres) | não |  |  |
| `shipTo.street` | texto (até 200 caracteres) | não |  |  |
| `shipTo.city` | texto (até 200 caracteres) | não |  |  |
| `shipTo.state` | texto (até 200 caracteres) | não |  |  |
| `shipTo.postalCode` | texto (até 200 caracteres) | não |  |  |
| `shipTo.country` | texto (até 200 caracteres) | não |  |  |
| `shipTo.reference` | texto (até 200 caracteres) | não |  |  |
| `priority` | inteiro (≥ 1, ≤ 99) | não | `50` |  |
| `requestedShipDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |  |  |
| `lines` | lista de objetos (mínimo 1, máximo 5000) | sim |  |  |
| `lines[].lineNo` | inteiro (> 0) | não |  |  |
| `lines[].sku` | texto (1 a 64 caracteres) | sim |  |  |
| `lines[].qty` | número (> 0) | sim |  |  |
| `lines[].lotCode` | texto (1 a 64 caracteres) | não |  |  |
| `lines[].customFields` | objeto | não |  | Campos personalizados de línea de pedido: { "codigo": valor }. Se definen en Campos personalizados. |
| `customFields` | objeto | não |  | Campos personalizados de pedido de salida: { "codigo": valor }. Se definen en Campos personalizados. |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/order.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "orderNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `pack.add`

Coloca na caixa o que foi escaneado; valida que seja do pedido e que já esteja separado. Com embalagem unidade por unidade, cada leitura é uma unidade.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.add` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `containerId` | texto (formato uuid) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `qty` | número (> 0) | não | `1` |
| `lotCode` | texto (1 a 64 caracteres) | não |  |
| `serial` | texto (1 a 64 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.add
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a caixa.
- `conflict` (409): A caixa já está fechada.
- `invalid` (422): Embalagem unidade por unidade: leia cada unidade, sem digitar quantidade.

### `pack.close`

Fecha a caixa. Se o peso for registrado, é comparado com o esperado (itens + caixa) com a tolerância configurada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.close` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `containerId` | texto (formato uuid) | sim |
| `weightKg` | número (> 0) | não |
| `heightCm` | número (> 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.close
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a caixa.
- `conflict` (409): A caixa … não está aberta.
- `invalid` (422): A caixa está vazia.

### `pack.open`

Abre uma caixa ou palete para embalar um pedido. Uma caixa pode ir em cima de um palete do mesmo pedido.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pack.open` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `orderId` | texto (formato uuid) | sim |  |
| `containerCode` | texto (1 a 64 caracteres) | não |  |
| `kind` | um de: `box`, `pallet` | não | `"box"` |
| `cartonTypeCode` | texto (1 a 64 caracteres) | não |  |
| `parentContainerCode` | texto (1 a 64 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pack.open
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Primeiro é preciso separar o pedido.
- `not_found` (404): Não encontrei o tipo de caixa "…".
- `invalid` (422): Um palete não vai em cima de outro.

### `pick.confirm`

Confirma o que foi separado lendo endereço e item; move para a área de preparação. Aceita outro lote se cumprir a estratégia e separação a mais dentro da tolerância.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pick.confirm` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `serial` | texto (1 a 64 caracteres) | não |
| `rotationOverrideReason` | texto (5 a 300 caracteres) | não |
| `actualWeightKg` | número (> 0) | não |
| `containerCode` | texto (1 a 64 caracteres) | não |
| `confirmOverPick` | sim/não | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pick.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `pick.short`

Informa falta na separação: pega o que há, libera o resto, pede contagem do endereço, procura outro endereço e, se não houver mais, aplica a decisão em caso de falta.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `pick.short` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `foundQty` | número (≥ 0) | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `reason` | texto (pelo menos 3 caracteres) | sim |
| `actualWeightKg` | número (> 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/pick.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Essa tarefa não é de separação.
- `invalid` (422): Você escaneou outro endereço: informe a falta no endereço que a tarefa indica.

### `printer.register`

Registra uma impressora de etiquetas em rede (ZPL, porta 9100).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `printer.register` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `code` | texto (1 a 64 caracteres) | sim |  |
| `name` | texto (pelo menos 1 caracteres) | sim |  |
| `host` | texto (padrão `^[A-Za-z0-9.-]+$`) | sim |  |
| `port` | inteiro (≥ 1, ≤ 65535) | não | `9100` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/printer.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "host": "texto"
  }
}
```

### `return.receive`

Recebe uma devolução de cliente e decide o destino: voltar ao estoque, quarentena ou avariado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `return.receive` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `locationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `disposition` | um de: `restock`, `quarantine`, `damaged` | sim |
| `reason` | texto (pelo menos 3 caracteres) | sim |
| `orderNumber` | texto (1 a 64 caracteres) | não |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |
| `serial` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/return.receive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "disposition": "restock",
    "reason": "Nota de ejemplo"
  }
}
```

### `shipment.ship`

Expede pedidos separados: tira o estoque do armazém e avisa por evento (por exemplo, EDI 945).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `shipment.ship` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `orderIds` | lista de texto (formato uuid) (mínimo 1, máximo 500) | sim |  |
| `carrierCode` | texto (1 a 64 caracteres) | não |  |
| `trackingNumber` | texto (até 100 caracteres) | não |  |
| `allowPartial` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/shipment.ship
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a transportadora "…".
- `invalid` (422): Todos os pedidos de uma expedição devem ser do mesmo armazém.
- `conflict` (409): O pedido … está …: não há nada separado para expedir.
- `conflict` (409): O pedido … não está completo. Use "expedição parcial" se assim foi combinado.
- `conflict` (409): O pedido … tem produto sem embalar ou caixas abertas.

### `wave.plan`

Agrupa pedidos abertos em uma onda segundo critérios ou um modelo de onda. Para ver antes o que sairia, use wave.preview.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `wave.plan` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `templateCode` | texto (1 a 64 caracteres) | não |
| `stagingLocationCode` | texto (1 a 64 caracteres) | não |
| `pickMethod` | um de: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | não |
| `orderNumbers` | lista de texto (1 a 64 caracteres) | não |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `customerCode` | texto (1 a 64 caracteres) | não |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `shipBy` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |
| `maxOrders` | inteiro (≥ 1, ≤ 5000) | não |
| `maxPriority` | inteiro (≥ 1, ≤ 99) | não |
| `cutoffTime` | texto (padrão `^\d{2}:\d{2}$`) | não |
| `clusterSize` | inteiro (≥ 1, ≤ 50) | não |
| `replenishFirst` | sim/não | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/wave.plan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o modelo de onda "…".
- `invalid` (422): Indique o endereço de preparação ou um modelo de onda.
- `invalid` (422): … não é um endereço de preparação ou expedição.
- `invalid` (422): Não há pedidos que atendam a esses critérios.

### `wave.release`

Libera uma onda: aloca estoque e cria as tarefas de separação na ordem do percurso. Se a onda pedir ressuprimento prévio, primeiro cria as tarefas de ressuprimento e espera que sejam concluídas.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `wave.release` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `waveId` | texto (formato uuid) | sim |  |
| `ignoreReplenishment` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/wave.release
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a onda.
- `conflict` (409): A onda está ….
- `conflict` (409): A onda espera … tarefas de ressuprimento. Termine-as ou libere sem esperar o ressuprimento.
- `invalid` (422): Essa tarefa não é de separação.
- `invalid` (422): Você escaneou outro endereço (…): vá para …, que é o indicado na tarefa.
- `invalid` (422): Esse não é o item da tarefa: você escaneou … e a tarefa pede ….
- `conflict` (409): O contêiner … não está mais aberto.
- `invalid` (422): Faltam só … para separar nesta tarefa.
- `invalid` (422): Faltam só … para separar e a tolerância de separação a mais é …: devolva o excedente ao endereço.
- `invalid` (422): Você registrou … e só faltam …. Se pegou mesmo a mais, confirme a separação a mais.
- `invalid` (422): Escaneie a série … indicada na tarefa.

## Consultas (somente leitura)

### `view.label`

Etiqueta de uma caixa em ZPL (impressoras Zebra) ou dados para imprimir em PDF pelo navegador.

Somente leitura. Permissão: `view.label`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `containerId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.label
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a caixa.

### `view.order`

Detalhe de um pedido com linhas, alocações e caixas.

Somente leitura. Permissão: `view.order`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.order
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o pedido.

### `view.orders`

Pedidos de saída com seu andamento.

Somente leitura. Permissão: `view.orders`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `status` | texto | não |  |
| `search` | texto | não |  |
| `limit` | inteiro (≤ 2000) | não | `300` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.waves`

Ondas de separação com andamento.

Somente leitura. Permissão: `view.waves`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.waves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
