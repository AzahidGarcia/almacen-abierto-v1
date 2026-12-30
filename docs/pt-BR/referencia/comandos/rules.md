# Regras próprias

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/rules.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 6 · Consultas: 4

## Comandos

### `rule.create`

Cria uma regra própria (fica como rascunho). Leva condições e ações de um catálogo fechado; é validada ao salvar.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rule.create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (2 a 60 caracteres, padrão `^[A-Za-z0-9_.-]+$`) | sim |  |
| `name` | texto (1 a 120 caracteres) | sim |  |
| `description` | texto (até 1000 caracteres) | não |  |
| `hook` | um de: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | sim |  |
| `priority` | inteiro (≥ 1, ≤ 9999) | não | `100` |
| `onError` | um de: `ignore`, `block` | não | `"ignore"` |
| `scope` | objeto | não |  |
| `scope.kind` | um de: `org`, `warehouse`, `owner`, `zone` | sim |  |
| `scope.code` | texto (1 a 64 caracteres) | não |  |
| `scope.warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `definition` | qualquer | sim |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rule.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "hook": "location.validate",
    "definition": null
  }
}
```

### `rule.create_from_template`

Cria uma regra própria a partir de um modelo (por exemplo, "nada de químicos sobre alimentos"). Fica como rascunho para ser revisada e simulada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rule.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `template` | texto (1 a 60 caracteres) | sim |
| `code` | texto (2 a 60 caracteres, padrão `^[A-Za-z0-9_.-]+$`) | sim |
| `name` | texto (1 a 120 caracteres) | não |
| `params` | objeto | não |
| `scope` | objeto | não |
| `scope.kind` | um de: `org`, `warehouse`, `owner`, `zone` | sim |
| `scope.code` | texto (1 a 64 caracteres) | não |
| `scope.warehouseCode` | texto (1 a 64 caracteres) | não |
| `priority` | inteiro (≥ 1, ≤ 9999) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rule.create_from_template
Content-Type: application/json

{
  "input": {
    "template": "texto",
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o modelo "…".

### `rule.revert`

Volta uma regra para uma versão anterior em um passo. Não apaga nada: salva uma versão nova igual à escolhida.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rule.revert` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (2 a 60 caracteres, padrão `^[A-Za-z0-9_.-]+$`) | sim |
| `version` | inteiro (≥ 1) | sim |
| `note` | texto (até 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rule.revert
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a versão … da regra ….

### `rule.set_status`

Muda o status de uma regra: em teste (só avisa o que faria), ativa, pausada, arquivada ou de volta a rascunho. Ativar uma regra que bloqueia pode pedir aprovação de outra pessoa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rule.set_status` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (2 a 60 caracteres, padrão `^[A-Za-z0-9_.-]+$`) | sim |
| `status` | um de: `draft`, `testing`, `active`, `paused`, `archived` | sim |
| `note` | texto (até 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rule.set_status
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "status": "draft"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Uma regra … não pode passar para ….

### `rule.simulate`

Testa uma regra sem ativá-la: contra um caso escrito à mão e/ou contra dados reais (últimas movimentações, comandos, recebimentos, pedidos abertos ou tarefas abertas). Diz quem seria afetado e o que mudaria. Desfaz tudo no final; não muda nada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rule.simulate` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (2 a 60 caracteres, padrão `^[A-Za-z0-9_.-]+$`) | não |  |
| `version` | inteiro (≥ 1) | não |  |
| `hook` | um de: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | não |  |
| `definition` | qualquer | não |  |
| `scope` | objeto | não |  |
| `scope.kind` | um de: `org`, `warehouse`, `owner`, `zone` | sim |  |
| `scope.code` | texto (1 a 64 caracteres) | não |  |
| `scope.warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `case` | objeto | não |  |
| `sample` | objeto | não |  |
| `sample.source` | um de: `movements`, `commands`, `receipts`, `open_orders`, `tasks` | não |  |
| `sample.limit` | inteiro (≥ 1, ≤ 500) | não | `100` |
| `sample.warehouseCode` | texto (1 a 64 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rule.simulate
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Indique um caso escrito à mão, uma amostra de dados reais ou ambos.
- `invalid` (422): Indique o armazém da amostra (seu alcance é limitado).
- `invalid` (422): O caso usa o campo "…", que não existe.

### `rule.update`

Muda uma regra própria. Cada mudança salva uma versão nova; a anterior fica para voltar a ela. Se a regra estiver ativa e bloquear, pode pedir aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rule.update` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (2 a 60 caracteres, padrão `^[A-Za-z0-9_.-]+$`) | sim |
| `name` | texto (1 a 120 caracteres) | não |
| `description` | texto (até 1000 caracteres) | não |
| `priority` | inteiro (≥ 1, ≤ 9999) | não |
| `onError` | um de: `ignore`, `block` | não |
| `scope` | objeto | não |
| `scope.kind` | um de: `org`, `warehouse`, `owner`, `zone` | sim |
| `scope.code` | texto (1 a 64 caracteres) | não |
| `scope.warehouseCode` | texto (1 a 64 caracteres) | não |
| `definition` | qualquer | não |
| `note` | texto (até 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rule.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A regra está arquivada: volte-a para rascunho para mudá-la.

## Consultas (somente leitura)

### `view.rule`

Detalhe de uma regra própria: definição em vigor, versões e o que ela fez por último.

Somente leitura. Permissão: `view.rule`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (2 a 60 caracteres, padrão `^[A-Za-z0-9_.-]+$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rule
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a regra "…".

### `view.rule_catalog`

Catálogo da linguagem de regras: pontos de engate, campos com seus operadores, ações e modelos. É usado pelo editor guiado.

Somente leitura. Permissão: `view.rule_catalog`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rule_catalog
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Esta tarefa está reservada para o perfil … (regra própria).

### `view.rule_events`

Log das regras próprias: avisos, bloqueios, o que uma regra em teste teria feito, falhas ao avaliar e dados capturados.

Somente leitura. Permissão: `view.rule_events`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (2 a 60 caracteres, padrão `^[A-Za-z0-9_.-]+$`) | não |  |
| `outcome` | texto (até 40 caracteres) | não |  |
| `limit` | inteiro (≥ 1, ≤ 500) | não | `100` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rule_events
Content-Type: application/json

{
  "input": {}
}
```

### `view.rules`

Regras próprias com seu estado, versão, alcance e o que fizeram nos últimos 7 dias. Inclui as regras escritas em código (somente leitura).

Somente leitura. Permissão: `view.rules`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `status` | um de: `draft`, `testing`, `active`, `paused`, `archived` | não |
| `hook` | um de: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rules
Content-Type: application/json

{
  "input": {}
}
```
