# Tarefas do galpão

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/tasks.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 5 · Consultas: 2

## Comandos

### `task.assign`

Atribui uma tarefa a uma pessoa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `task.assign` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `username` | texto | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/task.assign
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "username": "operador1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A tarefa já está fechada.
- `not_found` (404): Não encontrei o usuário "…".

### `task.cancel`

Cancela uma tarefa aberta (não move estoque).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `task.cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `reason` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/task.cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A tarefa já está fechada.

### `task.claim`

Você pega uma tarefa: ela fica atribuída a você.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `task.claim` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/task.claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `task.next`

Dá a você a sua próxima tarefa: a que você já tem ou a próxima livre por ordem de prioridade e percurso, já atribuída a você. Duas pessoas nunca recebem a mesma (para muitos operadores ao mesmo tempo).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `task.claim` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | sim |
| `kind` | um de: `putaway`, `pick`, `count`, `replenish`, `move` | não |
| `workZone` | texto (até 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/task.next
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `task.release`

Você solta uma tarefa para que outra pessoa a pegue.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `task.release` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/task.release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

## Consultas (somente leitura)

### `view.my_tasks`

Tarefas atribuídas a você ou que você pode pegar, na ordem do percurso.

Somente leitura. Permissão: `view.my_tasks`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | sim |
| `kind` | um de: `putaway`, `pick`, `count`, `replenish`, `move` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.my_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.tasks`

Tarefas de um armazém.

Somente leitura. Permissão: `view.tasks`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto | sim |  |
| `kind` | um de: `putaway`, `pick`, `count`, `replenish`, `move` | não |  |
| `status` | um de: `open`, `assigned`, `in_progress`, `done`, `cancelled`, `active` | não | `"active"` |
| `groupId` | texto (formato uuid) | não |  |
| `limit` | inteiro (≤ 2000) | não | `300` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
