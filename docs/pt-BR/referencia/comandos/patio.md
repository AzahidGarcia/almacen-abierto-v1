# Pátio

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/patio.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 20 · Consultas: 6

## Comandos

### `yard.area_create`

Cria uma área do pátio: entrada, saída, estacionamento, vazios ou lavagem.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.area_create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `code` | texto (1 a 64 caracteres) | sim |
| `name` | texto (1 a 80 caracteres) | sim |
| `kind` | um de: `entry`, `exit`, `parking`, `empty`, `wash` | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.area_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "entry"
  }
}
```

### `yard.check_in`

Entrada pela portaria: registra o veículo, o motorista, a placa e o lacre; liga-o ao agendamento (que fica ativo) e atribui uma vaga. Se algo não bater (sem agendamento, fora do horário, lacre diferente), fica em espera ou bloqueado conforme as configurações.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.check_in` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `carrierCode` | texto (1 a 64 caracteres) | não |  |
| `number` | texto (1 a 40 caracteres) | sim |  |
| `kind` | um de: `trailer`, `container`, `tractor`, `truck` | não | `"trailer"` |
| `loadState` | um de: `loaded`, `empty` | sim |  |
| `refrigerated` | sim/não | não | `false` |
| `driverName` | texto (até 120 caracteres) | não |  |
| `plate` | texto (até 20 caracteres) | não |  |
| `sealNumber` | texto (1 a 40 caracteres) | não |  |
| `appointmentId` | texto (formato uuid) | não |  |
| `appointmentReference` | texto (até 100 caracteres) | não |  |
| `slotCode` | texto (1 a 64 caracteres) | não |  |
| `note` | texto (até 500 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.check_in
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a transportadora "…".
- `conflict` (409): O veículo … já está dentro do pátio de … (…, desde …). Se ele saiu sem registro, registre a saída primeiro.
- `not_found` (404): Não encontrei o agendamento neste armazém.
- `not_found` (404): Não encontrei um agendamento pendente com a referência "…".
- `conflict` (409): O agendamento … …: reagende ou entre sem agendamento.
- `conflict` (409): … O armazém não permite a entrada nesse caso.
- `not_found` (404): Não encontrei a vaga "…".
- `conflict` (409): A vaga … está ocupada por ….
- `conflict` (409): A vaga … está reservada para outra movimentação.

### `yard.check_out`

Saída pela portaria. Um veículo carregado só sai com a carga fechada e o lacre registrado (o lido deve coincidir); um vazio sai sem lacre. Não sai se estiver bloqueado ou se o agendamento ainda estiver ativo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.check_out` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `number` | texto (1 a 40 caracteres) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `sealNumber` | texto (1 a 40 caracteres) | não |
| `leaveLoadedReason` | texto (3 a 300 caracteres) | não |
| `driverName` | texto (até 120 caracteres) | não |
| `plate` | texto (até 20 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.check_out
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O veículo … está bloqueado: …. Libere-o antes que saia.
- `conflict` (409): A carga … do veículo … continua aberta: feche-a antes que ele saia.
- `conflict` (409): O veículo … continua carregado com o que trouxe: descarregue-o ou informe o motivo para ele sair carregado (rejeição, devolução).
- `conflict` (409): O veículo … está carregado e não tem lacre registrado: lacre-o (yard.seal_record apply).
- `invalid` (422): Escaneie o lacre do veículo ….
- `conflict` (409): O lacre lido … não coincide com o registrado …: confira antes de deixá-lo sair.
- `conflict` (409): O agendamento … continua ativo: feche-o (dock.update) antes da saída.

### `yard.correct_location`

Corrige onde está um veículo quando o sistema o tem em outro lugar (erro de registro ou movimentação não registrada). Fica no log com motivo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.correct_location` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `number` | texto (1 a 40 caracteres) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `placeCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.correct_location
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "placeCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O sistema já tem … em ….
- `conflict` (409): … tem registrado o veículo …: corrija esse primeiro.

### `yard.door_block`

Bloqueia uma doca (rampa avariada, limpeza, manutenção). Cancela as movimentações que iam para ela.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.door_block` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `doorCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.door_block
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a doca "…".
- `conflict` (409): A doca … já está bloqueada: ….

### `yard.door_set`

Cadastra ou muda uma doca: sentido (entrada, saída ou ambos) e se é refrigerada. A doca é um endereço de doca existente.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.door_set` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `locationCode` | texto (1 a 64 caracteres) | sim |  |
| `direction` | um de: `inbound`, `outbound`, `both` | não | `"both"` |
| `refrigerated` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.door_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): … não é um endereço de doca (recebimento, expedição ou preparação).
- `conflict` (409): Já há uma vaga de pátio chamada ….

### `yard.door_unblock`

Libera uma doca bloqueada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.door_unblock` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `doorCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.door_unblock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a doca "…".
- `conflict` (409): A doca … não está bloqueada.

### `yard.hold`

Bloqueia um veículo (inspeção, documentos, lacre duvidoso): não vai para a doca nem sai até ser liberado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.hold` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `number` | texto (1 a 40 caracteres) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.hold
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O veículo … já está bloqueado: ….

### `yard.load_update`

Ligação com o carregamento do caminhão: o módulo de cargas informa o número da carga e se está aberta (loading) ou fechada (closed). Ao fechar, o veículo fica carregado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.load_update` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `number` | texto (1 a 40 caracteres) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `loadReference` | texto (1 a 100 caracteres) | sim |
| `status` | um de: `loading`, `closed`, `none` | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.load_update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadReference": "texto",
    "status": "loading"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um cavalo mecânico não leva carga.
- `conflict` (409): O veículo … tem a carga … aberta.

### `yard.mark_no_shows`

Marca como "não compareceu" os agendamentos pendentes cujo horário mais a tolerância já passou (para rodar no fim de cada turno ou por um trabalho agendado).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.mark_no_shows` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.mark_no_shows
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `yard.move_cancel`

Cancela uma movimentação pendente e libera o destino reservado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.move_cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.move_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A movimentação já está fechada.

### `yard.move_claim`

O manobrista pega uma movimentação: ela fica atribuída a ele e o tempo dela começa a contar.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.move_claim` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.move_claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A movimentação já está fechada.
- `conflict` (409): Essa movimentação já foi pega por outra pessoa.

### `yard.move_confirm`

O manobrista confirma uma movimentação lendo o veículo, onde o pegou e onde o deixou. Rejeita docas ocupadas ou bloqueadas; se o destino não for o da tarefa, pede motivo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.move_confirm` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `taskId` | texto (formato uuid) | não |
| `number` | texto (1 a 40 caracteres) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `fromCode` | texto (1 a 64 caracteres) | não |
| `toCode` | texto (1 a 64 caracteres) | sim |
| `overrideReason` | texto (3 a 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.move_confirm
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "toCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O veículo … não está em …: o sistema o tem em …. Se ele estava mesmo ali, corrija a localização dele (yard.correct_location) e confirme de novo.
- `invalid` (422): Escaneie onde você pegou o veículo (o sistema o tem em …).
- `conflict` (409): O veículo … já está em ….
- `conflict` (409): Essa tarefa não é do veículo … ou já foi fechada.
- `conflict` (409): Essa movimentação está atribuída a outra pessoa.
- `conflict` (409): Destino errado: a tarefa indica … e você leu …. Leve para … ou informe o motivo da mudança.
- `conflict` (409): Não há uma tarefa para mover … e o armazém não permite movimentações sem tarefa.
- `conflict` (409): A doca … está reservada para o veículo ….
- `conflict` (409): A vaga … está ocupada por ….
- `conflict` (409): A vaga … está reservada para o veículo ….

### `yard.move_release`

O manobrista libera uma movimentação para que outra pessoa a pegue.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.move_release` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.move_release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Essa movimentação não foi pega.
- `conflict` (409): Essa movimentação está com outra pessoa.

### `yard.move_request`

Cria uma tarefa para o manobrista: mover um veículo para uma doca ou uma vaga. Com toDoorCode="auto", sugere a doca livre adequada (sentido, refrigerada, a do agendamento).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.move_request` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `number` | texto (1 a 40 caracteres) | sim |  |
| `carrierCode` | texto (1 a 64 caracteres) | não |  |
| `toDoorCode` | texto (1 a 64 caracteres) | não |  |
| `toSlotCode` | texto (1 a 64 caracteres) | não |  |
| `priority` | inteiro (≥ 1, ≤ 99) | não | `50` |
| `note` | texto (até 300 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.move_request
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O veículo … já tem uma movimentação pendente: termine-a ou cancele-a.
- `conflict` (409): Não há doca livre para … (direção e tipo adequados, sem bloqueio nem reserva).
- `not_found` (404): Não encontrei a doca "…".
- `conflict` (409): A doca … já está reservada para o veículo ….
- `conflict` (409): O veículo … já está na doca ….
- `not_found` (404): Não encontrei a vaga "…".
- `conflict` (409): A vaga … está ocupada por ….
- `conflict` (409): A vaga … já está reservada para o veículo ….
- `not_found` (404): Não encontrei a movimentação de pátio.

### `yard.release`

Libera um veículo em espera ou bloqueado (por exemplo, depois de conferir o lacre) para que possa ir a uma doca.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.release` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `number` | texto (1 a 40 caracteres) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O veículo … não está em espera nem bloqueado.

### `yard.seal_record`

Registra o lacre: verify = compara o que é lido com o registrado (se não coincidir, bloqueia); apply = lacre novo ao terminar de carregar; remove = foi cortado para descarregar; broken = chegou rompido (bloqueia).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.seal_record` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `number` | texto (1 a 40 caracteres) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `action` | um de: `verify`, `apply`, `remove`, `broken` | sim |
| `sealNumber` | texto (1 a 40 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.seal_record
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "action": "verify"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Escaneie o número do lacre.

### `yard.set_load_state`

Muda se o veículo está carregado ou vazio (por exemplo, ao terminar de descarregar).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.set_load_state` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `number` | texto (1 a 40 caracteres) | sim |
| `carrierCode` | texto (1 a 64 caracteres) | não |
| `loadState` | um de: `loaded`, `empty` | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.set_load_state
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um cavalo mecânico não leva carga.

### `yard.slot_archive`

Arquiva uma vaga do pátio. Não é possível se houver um veículo nela ou uma movimentação para ela.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.slot_archive` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `slotCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.slot_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "slotCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a vaga "…".
- `conflict` (409): A vaga … já está arquivada.
- `conflict` (409): A vaga … tem o veículo …: mova-o antes de arquivar.
- `conflict` (409): Há uma movimentação pendente para a vaga ….

### `yard.slot_create`

Cria vagas em uma área do pátio (um ou vários códigos). Uma vaga não pode ter o mesmo nome que um endereço do armazém.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `yard.slot_create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `areaCode` | texto (1 a 64 caracteres) | sim |  |
| `codes` | lista de texto (1 a 64 caracteres) (mínimo 1, máximo 300) | sim |  |
| `refrigerated` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/yard.slot_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "areaCode": "CODIGO-1",
    "codes": [
      "texto"
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a área de pátio "…".
- `invalid` (422): A área … está arquivada.
- `invalid` (422): Há códigos de vaga repetidos na lista.
- `conflict` (409): Já há endereços com esses códigos: ….

## Consultas (somente leitura)

### `view.yard`

Mapa do pátio: áreas com suas vagas, docas com seu estado (livre, ocupada, reservada, bloqueada) e o que está na portaria.

Somente leitura. Permissão: `view.yard`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.yard
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_alerts`

Alertas do pátio: permanência longa, estadia correndo, agendamentos que não chegaram, bloqueados e em espera, veículo errado na doca, veículo em uma doca diferente da do agendamento, agendamento concluído com o veículo ainda na doca e docas bloqueadas com veículo.

Somente leitura. Permissão: `view.yard_alerts`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.yard_alerts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_equipment`

Veículos no pátio (ou também os que já saíram) com permanência, tempo livre e minutos de estadia.

Somente leitura. Permissão: `view.yard_equipment`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `includeDeparted` | sim/não | não | `false` |
| `days` | inteiro (≥ 1, ≤ 365) | não | `7` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.yard_equipment
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_history`

Log do pátio: chegada, movimentações, lacres, bloqueios e saída de um veículo (ou de todo o pátio).

Somente leitura. Permissão: `view.yard_history`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `number` | texto (1 a 40 caracteres) | não |  |
| `days` | inteiro (≥ 1, ≤ 365) | não | `7` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.yard_history
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_moves`

Movimentações do pátio: pendentes (por prioridade) ou concluídas recentemente.

Somente leitura. Permissão: `view.yard_moves`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `status` | um de: `active`, `done`, `cancelled` | não | `"active"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.yard_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_my_moves`

Movimentações que o manobrista tem ou pode pegar, no formato de tarefas da tela RF.

Somente leitura. Permissão: `yard.move_confirm`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `kind` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.yard_my_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
