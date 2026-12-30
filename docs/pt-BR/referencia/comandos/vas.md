# Kits e serviços de valor agregado

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/vas.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 12 · Consultas: 4

## Comandos

### `kit.bom_set`

Define a lista de materiais de um kit. Se já tinha uma, ela é arquivada e esta fica como versão nova.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `kit.bom_set` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `kitSku` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `note` | texto (até 300 caracteres) | não |
| `components` | lista de objetos (mínimo 1, máximo 200) | sim |
| `components[].sku` | texto (1 a 64 caracteres) | sim |
| `components[].qty` | número (> 0) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/kit.bom_set
Content-Type: application/json

{
  "input": {
    "kitSku": "SKU-001",
    "components": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um kit controlado por série ainda não é suportado: remova a série do kit ou informe as séries dos componentes.
- `invalid` (422): Um kit não pode levar a si mesmo como componente.
- `invalid` (422): … aparece duas vezes: junte as quantidades em uma única linha.
- `invalid` (422): … tem série: a quantidade dele por kit deve ser inteira.
- `invalid` (422): Esse kit já é componente de um dos componentes dele: formaria um ciclo.

### `kit.build`

Monta kits: consome da estação os componentes da lista de materiais e produz o kit. Cada consumo e cada produção é uma movimentação imutável.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `kit.build` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `workOrderId` | texto (formato uuid) | não |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `woNumber` | texto (1 a 64 caracteres) | não |
| `qty` | número (> 0) | sim |
| `kitLotCode` | texto (1 a 64 caracteres) | não |
| `kitExpiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/kit.build
Content-Type: application/json

{
  "input": {
    "qty": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Esta é uma ordem de desmontagem: use kit.unbuild.
- `invalid` (422): Os kits são montados em unidades inteiras.
- `invalid` (422): A ordem … é de … kits e já foram montados ….
- `invalid` (422): O kit … é controlado por lote: registre o lote do kit.
- `conflict` (409): Não é possível montar: ….

### `kit.order_cancel`

Cancela uma ordem de montagem mesmo pela metade: o que foi montado fica, e os componentes que ficaram na estação voltam a disponível.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `kit.order_cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `workOrderId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |
| `returnToLocationCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/kit.order_cancel
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `kit.order_create`

Cria uma ordem de montagem (kit) ou desmontagem (dekit) em uma estação. Ao montar, verifica se os componentes são suficientes e lista as faltas.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `kit.order_create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `kitSku` | texto (1 a 64 caracteres) | sim |  |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |
| `qty` | número (> 0) | sim |  |
| `stationLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `kind` | um de: `kit`, `dekit` | não | `"kit"` |
| `woNumber` | texto (1 a 64 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/kit.order_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "kitSku": "SKU-001",
    "qty": 1,
    "stationLocationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Os kits são montados ou desmontados em unidades inteiras.
- `invalid` (422): … não tem lista de materiais: defina-a com kit.bom_set.
- `conflict` (409): Faltam componentes para montar … de …: ….

### `kit.stage`

Leva um componente para a estação de montagem. Fica bloqueado (não é alocado a pedidos). Não aceita lotes bloqueados pela qualidade.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `kit.stage` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `workOrderId` | texto (formato uuid) | não |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `woNumber` | texto (1 a 64 caracteres) | não |
| `fromLocationCode` | texto (1 a 64 caracteres) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `serial` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/kit.stage
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Em uma desmontagem não se levam componentes: o kit é desmontado com kit.unbuild.
- `invalid` (422): … não é componente da ordem ….
- `invalid` (422): De … só faltam … na estação para esta ordem.
- `conflict` (409): O lote … de … está bloqueado: não pode ser usado em um kit. Pegue outro lote.

### `kit.unbuild`

Desmonta kits: consome o kit do endereço dele e produz os componentes disponíveis na estação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `kit.unbuild` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `workOrderId` | texto (formato uuid) | não |  |
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `woNumber` | texto (1 a 64 caracteres) | não |  |
| `fromLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `qty` | número (> 0) | sim |  |
| `kitLotCode` | texto (1 a 64 caracteres) | não |  |
| `componentLots` | lista de objetos | não | `[]` |
| `componentLots[].sku` | texto (1 a 64 caracteres) | sim |  |
| `componentLots[].lotCode` | texto (1 a 64 caracteres) | sim |  |
| `componentLots[].expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/kit.unbuild
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "qty": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Esta é uma ordem de montagem: use kit.build.
- `invalid` (422): Os kits são desmontados em unidades inteiras.
- `invalid` (422): A ordem … é de … kits e já foram desmontados ….
- `invalid` (422): … é controlado por lote: indique o lote do componente.

### `kit.unstage`

Devolve um componente da estação a um endereço, disponível de novo (corrige um componente errado ou que sobrou).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `kit.unstage` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `workOrderId` | texto (formato uuid) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `toLocationCode` | texto (1 a 64 caracteres) | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `serial` | texto (1 a 64 caracteres) | não |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/kit.unstage
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não é componente da ordem ….
- `invalid` (422): Na estação só há … de … desta ordem.

### `vas.apply_defaults`

Adiciona a um pedido os serviços de valor agregado que o cliente dele sempre pede (configuração vas.order_defaults).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `vas.apply_defaults` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/vas.apply_defaults
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o pedido.
- `not_found` (404): Não encontrei a tarefa de VAS.

### `vas.instruction_add`

Adiciona um serviço de valor agregado a um pedido ou a uma das linhas dele (etiquetar, reetiquetar, embrulhar para presente, montagem leve). Bloqueia a embalagem até ser concluído.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `vas.instruction_add` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `orderId` | texto (formato uuid) | sim |
| `lineNo` | inteiro (> 0) | não |
| `kind` | um de: `label`, `relabel`, `gift_wrap`, `light_assembly`, `recondition`, `other` | sim |
| `instructions` | texto (3 a 500 caracteres) | sim |
| `qty` | número (> 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/vas.instruction_add
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "kind": "label",
    "instructions": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o pedido.
- `conflict` (409): O pedido … já está …: não é possível adicionar VAS.
- `not_found` (404): Não encontrei a linha … do pedido ….
- `invalid` (422): A linha … é de … unidades.

### `vas.task_cancel`

Cancela uma tarefa de VAS (por exemplo, o cliente não a quer mais). Um recondicionamento não é cancelado: é concluído com o resultado dele.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `vas.task_cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/vas.task_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A tarefa de VAS já está fechada.
- `conflict` (409): Um recondicionamento não é cancelado: conclua-o como restock ou scrap para que a unidade não fique bloqueada sem dono.

### `vas.task_complete`

Registra o que foi concluído de uma tarefa de VAS. Em um pedido, só é possível fazer VAS do que já foi separado. Ao recondicionar, indique se fica apta (restock) ou não (scrap).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `vas.task_complete` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `qty` | número (> 0) | não |
| `note` | texto (até 300 caracteres) | não |
| `outcome` | um de: `restock`, `scrap` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/vas.task_complete
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A tarefa de VAS já está fechada.
- `invalid` (422): Faltam só … nesta tarefa de VAS.
- `conflict` (409): Há só … unidades separadas para este serviço: conclua a separação antes do VAS.
- `invalid` (422): Indique como ficou a unidade: restock (apta) ou scrap (não serve).

### `vas.task_start`

Você pega uma tarefa de VAS: ela fica atribuída a você e em andamento.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `vas.task_start` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/vas.task_start
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A tarefa de VAS já está fechada.
- `conflict` (409): Essa tarefa de VAS está com outra pessoa.

## Consultas (somente leitura)

### `view.kit_boms`

Listas de materiais em vigor dos kits.

Somente leitura. Permissão: `view.kit_boms`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.kit_boms
Content-Type: application/json

{
  "input": {}
}
```

### `view.vas_tasks`

Tarefas de serviços de valor agregado (VAS) com seu pedido e andamento.

Somente leitura. Permissão: `view.vas_tasks`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `status` | um de: `active`, `open`, `in_progress`, `done`, `cancelled` | não | `"active"` |
| `orderId` | texto (formato uuid) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.vas_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.work_order`

Detalhe de uma ordem de montagem: componentes necessários, na estação, consumidos e devolvidos.

Somente leitura. Permissão: `view.work_order`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `workOrderId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.work_order
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a ordem de serviço.

### `view.work_orders`

Ordens de montagem e desmontagem de kits com seu andamento.

Somente leitura. Permissão: `view.work_orders`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `status` | um de: `active`, `open`, `in_progress`, `done`, `cancelled` | não | `"active"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.work_orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
