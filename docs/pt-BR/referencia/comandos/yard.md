# Docas e agendamentos

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/yard.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 3 · Consultas: 2

## Comandos

### `crossdock.direct`

Passa o que foi recebido direto para a preparação de um pedido: fica alocado e separado, pronto para embalar ou expedir.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `crossdock.direct` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `orderId` | texto (formato uuid) | sim |
| `stagingLocationCode` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/crossdock.direct
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Essa tarefa não é um endereçamento pendente.
- `conflict` (409): Essa mercadoria vai para quarentena ou bloqueio: não pode ser enviada direto.
- `invalid` (422): … não é preparação nem expedição.
- `conflict` (409): Esse pedido não precisa mais deste item.
- `invalid` (422): Não resta quantidade para enviar.
- `conflict` (409): Não foi encontrado o que foi movido para a preparação.

### `dock.schedule`

Agenda um horário de doca. Rejeita conflitos de horário na mesma doca.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `dock.schedule` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `dockLocationCode` | texto (1 a 64 caracteres) | sim |  |
| `kind` | um de: `inbound`, `outbound` | sim |  |
| `startsAt` | texto (formato date-time) | sim |  |
| `minutes` | inteiro (≥ 10, ≤ 1440) | não | `60` |
| `carrierCode` | texto (1 a 64 caracteres) | não |  |
| `reference` | texto (até 100 caracteres) | não |  |
| `note` | texto (até 500 caracteres) | não |  |
| `expectedEquipment` | texto (1 a 40 caracteres) | não |  |
| `expectedSeal` | texto (1 a 40 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/dock.schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1",
    "kind": "inbound",
    "startsAt": "2026-01-15T08:00:00Z"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não é uma doca.
- `conflict` (409): A doca … já tem um agendamento nesse horário (…, …).
- `not_found` (404): Não encontrei a transportadora "…".

### `dock.update`

Marca um agendamento como chegou, concluído, cancelado ou não compareceu.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `dock.update` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `appointmentId` | texto (formato uuid) | sim |
| `status` | um de: `arrived`, `done`, `cancelled`, `no_show` | sim |
| `note` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/dock.update
Content-Type: application/json

{
  "input": {
    "appointmentId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "status": "arrived"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o agendamento.
- `conflict` (409): O agendamento já está ….

## Consultas (somente leitura)

### `view.crossdock_opportunities`

Mercadoria recém-recebida (com endereçamento pendente) que já tem um pedido esperando.

Somente leitura. Permissão: `crossdock.direct`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.crossdock_opportunities
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.dock_schedule`

Agenda de docas de um dia.

Somente leitura. Permissão: `view.dock_schedule`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `date` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.dock_schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "date": "texto"
  }
}
```
