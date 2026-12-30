# Contagens

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/counts.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 11 · Consultas: 7

## Comandos

### `count.apply_variances`

Aplica diferenças revisadas de um plano como ajustes de contagem (todas ou as indicadas). Pede aprovação por quantidade ou valor; acima do nível 2, aprova alguém com a permissão approval.high_value.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.apply_variances` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `planId` | texto (formato uuid) | sim |
| `note` | texto (pelo menos 3 caracteres) | sim |
| `resultIds` | lista de texto (formato uuid) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.apply_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O plano não está mais aberto.
- `conflict` (409): Algumas diferenças já não estão pendentes de revisão.

### `count.physical_start`

Inicia um inventário geral do armazém inteiro ou de algumas zonas: cria uma tarefa por endereço (inclusive vazios) e CONGELA esses endereços: ninguém pode movimentar estoque ali até fechar o inventário.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.physical_start` | não | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `name` | texto (3 a 120 caracteres) | sim |  |
| `zoneCodes` | lista de texto (1 a 64 caracteres) | não |  |
| `blind` | sim/não | não | `true` |
| `ignoreOpenTasks` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.physical_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Não há endereços para contar.
- `conflict` (409): Já há um inventário geral aberto ("…") em alguns desses endereços.
- `conflict` (409): Há trabalho aberto nesses endereços (…): termine-o ou cancele-o antes de congelar, ou confirme com ignoreOpenTasks.

### `count.plan_cancel`

Cancela um plano de contagem: cancela as tarefas abertas dele, descarta as diferenças não aplicadas e descongela. O que já foi aplicado fica.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.plan_cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `planId` | texto (formato uuid) | sim |
| `reason` | texto (5 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.plan_cancel
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O plano não está mais aberto.

### `count.plan_close`

Fecha um plano de contagem (e descongela se era inventário geral). Exige que não fiquem diferenças por decidir; os endereços não contados só são cancelados se você confirmar e ficam no relatório.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.plan_close` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `planId` | texto (formato uuid) | sim |  |
| `note` | texto (3 a 500 caracteres) | sim |  |
| `cancelUncounted` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.plan_close
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Restam … diferenças para aplicar ou rejeitar antes de fechar.
- `conflict` (409): Faltam … endereços para contar (por exemplo, …). Conte-os ou confirme cancelUncounted.

### `count.plan_create`

Cria um plano de inventário rotativo (por endereços, zona, itens ou classe ABC) e uma tarefa por endereço a contar.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.plan_create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `name` | texto (3 a 120 caracteres) | sim |  |
| `by` | um de: `locations`, `zone`, `items`, `abc` | sim |  |
| `locationCodes` | lista de texto (1 a 64 caracteres) | não |  |
| `zoneCode` | texto (1 a 64 caracteres) | não |  |
| `skus` | lista de texto (1 a 64 caracteres) | não |  |
| `abcClass` | um de: `A`, `B`, `C` | não |  |
| `abcDays` | inteiro (≥ 7, ≤ 365) | não | `90` |
| `blind` | sim/não | não | `true` |
| `includeEmpty` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.plan_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo",
    "by": "locations"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Indique os endereços a contar.
- `invalid` (422): Indique a zona.
- `invalid` (422): Indique os itens a contar.
- `invalid` (422): Indique a classe ABC.
- `invalid` (422): Não há endereços que atendam ao critério.

### `count.program_generate`

Gera as contagens do dia dos programas ativos do armazém: os itens cuja data de contagem já chegou conforme a classe ABC. Se já foi gerado nesse dia, não duplica.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.program_generate` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `date` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.program_generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): O armazém não tem programas de contagem ativos: defina um com count.program_set.

### `count.program_set`

Define o programa de inventário rotativo ABC de um armazém: a cada quantos dias cada classe é contada e quantos endereços por dia no máximo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.program_set` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `name` | texto (3 a 80 caracteres) | sim |  |
| `aDays` | inteiro (≥ 1, ≤ 366) | não | `30` |
| `bDays` | inteiro (≥ 1, ≤ 366) | não | `90` |
| `cDays` | inteiro (≥ 1, ≤ 366) | não | `180` |
| `abcWindowDays` | inteiro (≥ 7, ≤ 365) | não | `90` |
| `maxLocationsPerDay` | inteiro (> 0) ou vazio (null) | não | `null` |
| `blind` | sim/não | não | `true` |
| `active` | sim/não | não | `true` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.program_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A classe A é contada com mais frequência que a B, e a B mais que a C (dias A ≤ B ≤ C).

### `count.reject_variances`

Rejeita diferenças (o sistema fica como está), por exemplo porque a mercadoria foi encontrada em outro lugar. Opcionalmente, pede outra contagem desses endereços.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.reject_variances` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `planId` | texto (formato uuid) | sim |  |
| `resultIds` | lista de texto (formato uuid) (mínimo 1) | sim |  |
| `note` | texto (5 a 500 caracteres) | sim |  |
| `recount` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.reject_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resultIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "note": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O plano não está mais aberto.
- `conflict` (409): Algumas diferenças já não estão pendentes de revisão.

### `count.scan_triggers`

Busca eventos que pedem contagem nas últimas horas: endereços que esvaziaram ao separar ou ficaram em zero, endereços de separação abaixo do mínimo e contagens avulsas de faltas na separação. Feito para rodar a cada hora.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.scan_triggers` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `lookbackHours` | inteiro (≥ 1, ≤ 168) | não | `24` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.scan_triggers
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `count.submit`

Registra o que foi contado em um endereço. Se a diferença passar da tolerância (unidades ou valor), pede recontagem, feita por outra pessoa. Na contagem com quantidade à vista, devolve o que o sistema diz.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.submit` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `lines` | lista de objetos (máximo 500) | sim |
| `lines[].sku` | texto (1 a 64 caracteres) | sim |
| `lines[].lotCode` | texto (1 a 64 caracteres) | não |
| `lines[].qty` | número (≥ 0) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.submit
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Essa tarefa não é de contagem.
- `forbidden` (403): Você fez a primeira contagem deste endereço: a recontagem é feita por outra pessoa.
- `conflict` (409): O plano desta tarefa já está fechado.
- `invalid` (422): … é controlado por lote: conte por lote.

### `count.trigger`

Pede a contagem de um endereço por um evento (vazio ao separar, saldo zerado, abaixo do mínimo, diferença na separação ou a pedido). Se já houver uma contagem aberta ali, não duplica.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `count.trigger` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `locationCode` | texto (1 a 64 caracteres) | sim |  |
| `event` | um de: `empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | não | `"manual"` |
| `note` | texto (até 500 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/count.trigger
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## Consultas (somente leitura)

### `view.abc`

Classificação ABC de itens por unidades separadas.

Somente leitura. Permissão: `view.abc`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `days` | inteiro (≥ 7, ≤ 365) | não | `90` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.abc
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_accuracy`

Acurácia de estoque (IRA): linhas contadas corretas sobre linhas contadas, acurácia em unidades e em valor, por armazém, zona ou pessoa que contou.

Somente leitura. Permissão: `view.count_accuracy`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `days` | inteiro (≥ 1, ≤ 366) | não | `30` |
| `groupBy` | um de: `warehouse`, `zone`, `counter` | não | `"zone"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.count_accuracy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_calendar`

Calendário do programa de contagem: classe ABC de cada item, última contagem, próxima data e se já está na hora.

Somente leitura. Permissão: `view.count_calendar`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `programName` | texto | não |
| `date` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.count_calendar
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_plans`

Planos de contagem com seu andamento, diferenças e se congelam endereços.

Somente leitura. Permissão: `view.count_plans`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `status` | um de: `open`, `closed`, `cancelled` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.count_plans
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_results`

Resultados de um plano de contagem.

Somente leitura. Permissão: `view.count_results`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `planId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.count_results
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.count_review`

Diferenças de contagem a aprovar no armazém, com o valor.

Somente leitura. Permissão: `view.count_review`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.count_review
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_task`

O que contar em uma tarefa de contagem. Se a contagem não for às cegas, também o que o sistema diz.

Somente leitura. Permissão: `count.submit`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.count_task
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a tarefa de contagem.
