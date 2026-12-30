# Mão de obra

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/labor.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 6 · Consultas: 4

## Comandos

### `labor.indirect_log`

O supervisor registra tempo indireto de uma pessoa com início e fim (por exemplo, uma reunião de turno que ninguém marcou). Não pode se sobrepor a outro registro da mesma pessoa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `labor.indirect_log` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `username` | texto (pelo menos 1 caracteres) | sim |
| `reason` | texto (1 a 40 caracteres) | sim |
| `startedAt` | texto (formato date-time) | sim |
| `endedAt` | texto (formato date-time) | sim |
| `note` | texto (até 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/labor.indirect_log
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "username": "operador1",
    "reason": "Nota de ejemplo",
    "startedAt": "2026-01-15T08:00:00Z",
    "endedAt": "2026-01-15T08:00:00Z"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O fim deve ser depois do início.
- `invalid` (422): Não se registra tempo no futuro.
- `not_found` (404): Não encontrei o usuário "…".
- `conflict` (409): Sobrepõe-se a outro tempo indireto de … (…).

### `labor.indirect_start`

Você começa um tempo indireto (reunião, limpeza, espera...) com o motivo. Fica aberto até você terminá-lo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `labor.indirect_start` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `reason` | texto (1 a 40 caracteres) | sim |
| `note` | texto (até 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/labor.indirect_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O tempo indireto é registrado por uma pessoa.
- `conflict` (409): Você já tem tempo indireto aberto (… desde …): encerre-o primeiro.

### `labor.indirect_stop`

Você encerra o seu tempo indireto aberto.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `labor.indirect_stop` | não | não | não | core |

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/labor.indirect_stop
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Você não tem tempo indireto aberto.

### `labor.indirect_void`

Anula um registro de tempo indireto lançado por erro (não é apagado: fica anulado com motivo).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `labor.indirect_void` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/labor.indirect_void
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o registro de tempo indireto.
- `conflict` (409): Esse registro já está anulado.

### `labor.standard_archive`

Remove o padrão vigente de um tipo de tarefa (as tarefas dele ficam como "sem padrão").

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `labor.standard_archive` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `taskKind` | texto (padrão `^[a-z_]{2,40}$`) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/labor.standard_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei um padrão vigente para "…".
- `invalid` (422): O motivo "…" não existe. Use um destes: ….

### `labor.standard_set`

Define o padrão de um tipo de tarefa em um armazém: segundos fixos por tarefa, por unidade e por endereço visitado. O anterior é mantido para o histórico.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `labor.standard_set` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `taskKind` | texto (padrão `^[a-z_]{2,40}$`) | sim |  |
| `fixedSeconds` | número (≥ 0, ≤ 36000) | sim |  |
| `perUnitSeconds` | número (≥ 0, ≤ 3600) | não | `0` |
| `perLocationSeconds` | número (≥ 0, ≤ 3600) | não | `0` |
| `note` | texto (até 300 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/labor.standard_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "fixedSeconds": 1
  }
}
```

## Consultas (somente leitura)

### `view.labor_indirect`

Registros de tempo indireto de um período, com motivo e minutos.

Somente leitura. Permissão: `view.labor_indirect`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `from` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |  |
| `to` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |  |
| `includeVoided` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.labor_indirect
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_performance`

Desempenho por pessoa e turno: tempo padrão ganho contra tempo real trabalhado (%), tempo indireto por motivo e tempo sem registro.

Somente leitura. Permissão: `report.labor`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `from` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |
| `to` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |
| `username` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.labor_performance
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_standards`

Padrões de mão de obra em vigor (ou também os anteriores) de um armazém.

Somente leitura. Permissão: `view.labor_standards`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `includeHistory` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.labor_standards
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.my_labor`

Seu próprio desempenho por turno (cada pessoa vê só o seu).

Somente leitura. Permissão: `me.labor`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `from` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |
| `to` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.my_labor
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Esta consulta é para pessoas, não para chaves de API.
- `invalid` (422): A data final deve ser igual ou posterior à inicial.
