# Carregamento do caminhão

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/loads.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 15 · Consultas: 3

## Comandos

### `load.assign`

Atribui pedidos a uma parada da carga, por número de pedido ou lendo um dos contêineres dele. Um pedido viaja completo em uma única carga. Verifica a capacidade do veículo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.assign` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `stopSequence` | inteiro (> 0) | sim |
| `orders` | lista de objetos (mínimo 1, máximo 500) | sim |
| `orders[].orderNumber` | texto (1 a 64 caracteres) | não |
| `orders[].containerCode` | texto (1 a 64 caracteres) | não |
| `orders[].volumeM3` | número (≥ 0) | não |
| `orders[].palletPositions` | número (≥ 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.assign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stopSequence": 1,
    "orders": [
      {}
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a parada … na carga ….
- `not_found` (404): Não encontrei o pedido "…" neste armazém.
- `invalid` (422): O pedido "…" existe para vários depositantes: atribua-o lendo um dos contêineres dele.
- `not_found` (404): Não encontrei o contêiner "…" neste armazém.
- `conflict` (409): O pedido … está …: não pode ser carregado.
- `conflict` (409): O pedido … já está nesta carga (parada …).
- `conflict` (409): O pedido … já está na carga … (parada …). Tire-o de lá primeiro.

### `load.cancel`

Cancela uma carga que não saiu. Os pedidos e contêineres dela ficam livres para outra carga (continuam em preparação). Se já havia algo em cima, pede aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.cancel` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.cancel
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.change_dock`

Muda a doca da carga (por exemplo, o caminhão mudou de doca). O que já foi carregado continua em cima.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.change_dock` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `dockLocationCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.change_dock
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "dockLocationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A carga já está na doca ….

### `load.change_vehicle`

Muda o veículo (tipo, capacidade, carreta ou placa). Se já havia contêineres em cima, eles ficam para ser lidos de novo no veículo novo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.change_vehicle` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `vehicleType` | um de: `dry_van`, `reefer`, `flatbed`, `van` | não |
| `maxWeightKg` | número (> 0) | não |
| `maxVolumeM3` | número (> 0) | não |
| `maxPalletPositions` | inteiro (> 0) | não |
| `trailerNumber` | texto (até 40 caracteres) | não |
| `plates` | texto (até 20 caracteres) | não |
| `trailerId` | texto (formato uuid) | não |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.change_vehicle
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.close`

Fecha a carga com o número do lacre. Se faltarem contêineres, não deixa fechar, exceto fechamento parcial com motivo e aprovação de outra pessoa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.close` | pode pedi-la | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `sealNumber` | texto (até 40 caracteres) | não |
| `partialReason` | texto (3 a 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.close
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Registre o número do lacre para fechar a carga.
- `invalid` (422): O lacre "…" não tem o formato esperado. Confira o número impresso no lacre.
- `conflict` (409): O lacre … já foi usado na carga …. Um lacre não é reaproveitado: confira o número.
- `conflict` (409): O lacre … já foi rompido ao reabrir esta carga: use um lacre novo.
- `conflict` (409): Não há nenhum contêiner carregado no caminhão: não há nada para fechar.
- `conflict` (409): Não é possível fechar: … Carregue-os ou, se foi combinado, feche parcialmente com motivo (pede aprovação).
- `conflict` (409): Um pedido não pode ser expedido dividido: … Carregue o que falta ou descarregue o desse pedido.

### `load.create`

Planeja uma carga: transportadora, veículo com sua capacidade, carreta ou placa, doca, janela de saída e paradas.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `loadNumber` | texto (1 a 64 caracteres) | não |  |
| `carrierCode` | texto (1 a 64 caracteres) | não |  |
| `vehicleType` | um de: `dry_van`, `reefer`, `flatbed`, `van` | não | `"dry_van"` |
| `maxWeightKg` | número (> 0) | não |  |
| `maxVolumeM3` | número (> 0) | não |  |
| `maxPalletPositions` | inteiro (> 0) | não |  |
| `trailerNumber` | texto (até 40 caracteres) | não |  |
| `plates` | texto (até 20 caracteres) | não |  |
| `driverName` | texto (até 120 caracteres) | não |  |
| `dockLocationCode` | texto (1 a 64 caracteres) | não |  |
| `departureFrom` | texto (formato date-time) | não |  |
| `departureTo` | texto (formato date-time) | não |  |
| `notes` | texto (até 500 caracteres) | não |  |
| `stops` | lista de objetos (máximo 100) | não | `[]` |
| `stops[].sequence` | inteiro (> 0) | não |  |
| `stops[].name` | texto (1 a 120 caracteres) | sim |  |
| `stops[].customerCode` | texto (1 a 64 caracteres) | não |  |
| `stops[].shipTo` | objeto | não | `{}` |
| `stops[].shipTo.name` | texto (até 200 caracteres) | não |  |
| `stops[].shipTo.contact` | texto (até 200 caracteres) | não |  |
| `stops[].shipTo.phone` | texto (até 200 caracteres) | não |  |
| `stops[].shipTo.street` | texto (até 200 caracteres) | não |  |
| `stops[].shipTo.city` | texto (até 200 caracteres) | não |  |
| `stops[].shipTo.state` | texto (até 200 caracteres) | não |  |
| `stops[].shipTo.postalCode` | texto (até 200 caracteres) | não |  |
| `stops[].shipTo.country` | texto (até 200 caracteres) | não |  |
| `stops[].shipTo.reference` | texto (até 200 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A janela de saída termina antes de começar.
- `conflict` (409): A carga … já existe.

### `load.reopen`

Reabre uma carga fechada que ainda não saiu. O lacre é dado como rompido (fica no histórico). Requer motivo e aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.reopen` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.reopen
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.scan`

Carrega um contêiner (caixa ou palete) no caminhão escaneando-o. Recusa contêineres de outra carga, não prontos ou repetidos, e verifica a sequência de paradas.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.scan` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `containerCode` | texto (1 a 64 caracteres) | sim |
| `dockLocationCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.scan
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Você está na doca …, mas a carga … está em outra doca.
- `not_found` (404): Não encontrei o contêiner "…".
- `conflict` (409): O contêiner … está carregado na carga …: não é deste caminhão.
- `conflict` (409): O contêiner … não está atribuído a nenhuma carga. Peça ao supervisor que atribua o pedido dele.
- `conflict` (409): O contêiner … é da carga … (parada …): não o coloque neste caminhão.
- `conflict` (409): O contêiner … continua aberto: feche-o na embalagem antes de carregá-lo.
- `conflict` (409): O contêiner … já foi expedido.
- `conflict` (409): O contêiner … não está pronto: …

### `load.ship`

Expede uma carga fechada: chama a expedição de pedidos para cada parada e depositante, e avisa com o detalhe por parada (EDI 856).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.ship` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.ship
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Algo mudou desde o fechamento: … Reabra a carga para revisar.
- `conflict` (409): A carga não tem pedidos para expedir.

### `load.start`

Começa a carregar um caminhão no coletor: leia a carga e a doca onde ele está.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.start` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `loadNumber` | texto (1 a 64 caracteres) | sim |
| `dockLocationCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "loadNumber": "DOC-1001",
    "dockLocationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a carga "…" neste armazém.
- `conflict` (409): A carga … está na doca …, não na …. Se o caminhão mudou de lugar, o supervisor muda a doca.

### `load.stop_add`

Adiciona uma parada (entrega) à carga. A sequência é a ordem de entrega: 1 é entregue primeiro.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.stop_add` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `loadId` | texto (formato uuid) | sim |  |
| `sequence` | inteiro (> 0) | não |  |
| `name` | texto (1 a 120 caracteres) | sim |  |
| `customerCode` | texto (1 a 64 caracteres) | não |  |
| `shipTo` | objeto | não | `{}` |
| `shipTo.name` | texto (até 200 caracteres) | não |  |
| `shipTo.contact` | texto (até 200 caracteres) | não |  |
| `shipTo.phone` | texto (até 200 caracteres) | não |  |
| `shipTo.street` | texto (até 200 caracteres) | não |  |
| `shipTo.city` | texto (até 200 caracteres) | não |  |
| `shipTo.state` | texto (até 200 caracteres) | não |  |
| `shipTo.postalCode` | texto (até 200 caracteres) | não |  |
| `shipTo.country` | texto (até 200 caracteres) | não |  |
| `shipTo.reference` | texto (até 200 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.stop_add
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "name": "Nombre de ejemplo"
  }
}
```

### `load.stop_resequence`

Muda a ordem de entrega das paradas. Só antes de carregar contêineres, porque muda o que vai lá no fundo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.stop_resequence` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `sequences` | lista de inteiro (> 0) (mínimo 1, máximo 100) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.stop_resequence
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sequences": [
      1
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Já há … contêiner(es) carregado(s) no caminhão: mudar a sequência agora deixaria entregas bloqueadas. Descarregue-os primeiro.
- `invalid` (422): Indique todas as paradas atuais (…) na nova ordem, sem repetir.

### `load.unassign`

Remove um pedido da carga (com motivo). Se ele já tiver contêineres carregados no caminhão, primeiro é preciso descarregá-los.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.unassign` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `orderNumber` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.unassign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderNumber": "DOC-1001",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o pedido … na carga ….
- `conflict` (409): O pedido … tem contêineres carregados no caminhão (…): descarregue-os primeiro.

### `load.unload_container`

Descarrega um contêiner que já tinha sido carregado (descarga parcial). Fica registrado quem, quando e por quê.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.unload_container` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `loadId` | texto (formato uuid) | sim |  |
| `containerCode` | texto (1 a 64 caracteres) | sim |  |
| `reason` | texto (3 a 300 caracteres) | sim |  |
| `removeOrder` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.unload_container
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o contêiner … carregado na carga ….
- `conflict` (409): O pedido ainda tem … contêiner(es) carregado(s): descarregue-os também para tirá-lo da carga.

### `load.update`

Muda transportadora, motorista, janela de saída ou notas de uma carga que ainda não saiu.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `load.update` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `driverName` | texto (até 120 caracteres) | não |
| `departureFrom` | texto (formato date-time) | não |
| `departureTo` | texto (formato date-time) | não |
| `notes` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/load.update
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A janela de saída termina antes de começar.

## Consultas (somente leitura)

### `view.load`

Detalhe de uma carga: paradas, pedidos, contêineres (carregados ou pendentes), peso e capacidade.

Somente leitura. Permissão: `view.load`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.load
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a carga.

### `view.load_documents`

Documentos da carga para imprimir: manifesto, carta porte / bill of lading e lista de carga para o operador de empilhadeira (HTML e texto).

Somente leitura. Permissão: `view.load_documents`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `loadId` | texto (formato uuid) | sim |
| `document` | um de: `manifest`, `bol`, `loading_list` | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.load_documents
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "document": "manifest"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a carga.

### `view.loads`

Cargas de um armazém com o andamento do carregamento.

Somente leitura. Permissão: `view.loads`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `status` | texto | não |  |
| `limit` | inteiro (≥ 1, ≤ 1000) | não | `200` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.loads
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
