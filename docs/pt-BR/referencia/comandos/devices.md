# Equipamentos externos

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/devices.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 13 · Consultas: 6

## Comandos

### `device.archive`

Arquiva um equipamento: o token dele deixa de funcionar na hora e as ordens pendentes dele são canceladas. Nada é apagado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.manage` | não | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `device.command_ack`

O equipamento confirma (ok) ou rejeita (com motivo) uma ordem. Só é usado pela rota POST /api/devices/commands/:id/ack.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.io` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `commandId` | texto (formato uuid) | sim |
| `ok` | sim/não | sim |
| `reason` | texto (até 200 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.command_ack
Content-Type: application/json

{
  "input": {
    "commandId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "ok": false
  }
}
```

### `device.commands_take`

O equipamento (ou o gateway dele) busca as ordens pendentes; elas ficam como enviadas. Só é usado pela rota GET /api/devices/commands.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.io` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `limit` | inteiro (≥ 1, ≤ 100) | não | `50` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.commands_take
Content-Type: application/json

{
  "input": {}
}
```

### `device.dispatch_robots`

Envia à frota de robôs as tarefas de endereçamento, ressuprimento e movimentação que saem de uma zona com robôs (configuração devices.robot_fleet). Quem executa é o worker.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.manage` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `limit` | inteiro (≥ 1, ≤ 500) | não | `100` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.dispatch_robots
Content-Type: application/json

{
  "input": {}
}
```

### `device.event`

Um equipamento informa um evento do contrato (leitura, peso, RFID, desvio, luz, voz, robô…). Só a rota POST /api/devices/events usa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.io` | não | não | não | core |

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.event
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "deviceCode": "CODIGO-1",
    "at": "2026-01-15T08:00:00Z",
    "type": "heartbeat"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): O evento é de outro equipamento.

### `device.exception_resolve`

Fecha uma exceção de equipamento (desvio que falhou, ordem vencida, robô com erro) com o que foi feito.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.resolve` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |
| `resolution` | texto (3 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.exception_resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a exceção.
- `conflict` (409): A exceção já estava fechada.

### `device.expire_commands`

Marca como vencidas as ordens que nenhum equipamento confirmou a tempo e abre uma exceção para cada uma. Quem executa é o worker, a cada poucos segundos.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.manage` | não | não | não | core |

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.expire_commands
Content-Type: application/json

{
  "input": {}
}
```

### `device.register`

Registra um equipamento externo (leitor, impressora, balança, RFID, esteira, sorter, voz, luzes, robôs). Devolve o token dele UMA única vez.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.manage` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sim |  |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sim |  |
| `name` | texto (1 a 120 caracteres) | sim |  |
| `kind` | um de: `scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other` | sim |  |
| `protocol` | um de: `keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050` | sim |  |
| `config` | objeto | não | `{}` |
| `assignedUsername` | texto (até 80 caracteres) | não |  |
| `stationLocationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | não |  |
| `gatewayCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "scanner",
    "protocol": "keyboard_wedge"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Já há um equipamento com o código ….

### `device.rotate_token`

Dá um token novo ao equipamento (aparece uma única vez). O anterior deixa de funcionar na hora ou depois dos minutos de carência que você indicar.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.manage` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sim |  |
| `graceMinutes` | inteiro (≥ 0, ≤ 1440) | não | `0` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.rotate_token
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `device.say`

Envia uma mensagem falada ao operador pelo sistema de voz (por exemplo, o motivo de um erro). Só a rota de eventos usa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.io` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `operator` | texto (até 64 caracteres) | sim |
| `text` | texto (1 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.say
Content-Type: application/json

{
  "input": {
    "operator": "texto",
    "text": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Só um equipamento de voz fala.

### `device.test`

Envia uma ordem de teste ao equipamento. O resultado chega quando o equipamento a confirma (veja a consulta view.device_command ou a rota /api/device-tools/test).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.manage` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.test
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O equipamento … está desativado.

### `device.update`

Muda nome, configuração, operador atribuído, estação, gateway ou status (ativo / desativado) de um equipamento.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `device.manage` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sim |
| `name` | texto (1 a 120 caracteres) | não |
| `config` | objeto | não |
| `status` | um de: `active`, `disabled` | não |
| `assignedUsername` | texto (até 80 caracteres) ou vazio (null) | não |
| `stationLocationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) ou vazio (null) | não |
| `gatewayCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) ou vazio (null) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/device.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um equipamento não pode ser o próprio gateway.

### `lpn.epc_set`

Grava o EPC (etiqueta RFID) de um LPN, para reconhecer paletes e caixas completas em uma leitura RFID. EPC vazio = removê-lo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `lpn.epc_set` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `epc` | texto (até 80 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/lpn.epc_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "epc": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O EPC deve ser hexadecimal (de 8 a 64 caracteres).
- `not_found` (404): Não encontrei o LPN "…".

## Consultas (somente leitura)

### `me.device_input`

O que seus equipamentos (leitor de anel, balança, leitor RFID) enviaram ao seu coletor nos últimos minutos, depois do último id que você já viu.

Somente leitura. Permissão: `me.device_input`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `afterId` | inteiro (≥ 0) | não | `0` |
| `limit` | inteiro (≥ 1, ≤ 200) | não | `50` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/me.device_input
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_activity`

Log de equipamentos: cada evento recebido e cada ordem (na fila, enviada, confirmada, vencida), com o resultado. A mais recente primeiro.

Somente leitura. Permissão: `device.view`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto | não |  |
| `warehouseCode` | texto | não |  |
| `beforeId` | inteiro (> 0) | não |  |
| `limit` | inteiro (≥ 1, ≤ 1000) | não | `200` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.device_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_command`

Status de uma ordem para um equipamento (na fila, enviada, confirmada, com falha, vencida) e o motivo.

Somente leitura. Permissão: `device.view`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.device_command
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a ordem.

### `view.device_exceptions`

Exceções de equipamentos para atender: desvios que falharam no sorter, ordens sem confirmar, robôs com erro.

Somente leitura. Permissão: `device.view`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto | sim |  |
| `status` | um de: `open`, `resolved`, `all` | não | `"open"` |
| `limit` | inteiro (≤ 1000) | não | `200` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.device_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.devices`

Equipamentos registrados com status, último sinal, último peso, ordens pendentes e exceções abertas. Nunca mostra tokens.

Somente leitura. Permissão: `device.view`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto | não |  |
| `includeArchived` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.devices
Content-Type: application/json

{
  "input": {}
}
```

### `view.station_weight`

Último peso de uma balança (por exemplo, a da mesa de embalagem ou a do recebimento por peso), em kg, e se estava estável.

Somente leitura. Permissão: `view.station_weight`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto | sim |  |
| `deviceCode` | texto | sim |  |
| `maxAgeSeconds` | inteiro (≥ 1, ≤ 3600) | não | `30` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.station_weight
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "deviceCode": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a balança "…".
