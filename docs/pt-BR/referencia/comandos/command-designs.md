# command-designs

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/command-designs.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 7 · Consultas: 3

## Comandos

### `command_text.publish`

Muda o rótulo, a descrição ou a ajuda que as pessoas veem de um comando no app (só texto, sem HTML nem links). O nome do comando e o que ele faz não mudam. Cada mudança é uma versão nova.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `command_text.publish` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `command` | texto (3 a 80 caracteres) | sim |
| `texto` | qualquer | sim |
| `nota` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/command_text.publish
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "texto": null
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o comando "…".

### `command_text.rollback`

Volta atrás os textos de um comando: para uma versão anterior ou, sem versão, para os textos de fábrica.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `command_text.publish` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `command` | texto (3 a 80 caracteres) | sim |
| `toVersion` | inteiro (≥ 1) | não |
| `motivo` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/command_text.rollback
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "motivo": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a versão … dos textos de ….

### `macro.publish`

Publica uma versão de um comando composto (macro): a partir desse momento ela pode ser executada com macro.run. Se houver avisos, é preciso aceitá-los. Pode pedir aprovação (flows.publish_requires_approval).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `macro.publish` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (padrão `^[a-z][a-z0-9_]{2,40}$`) | sim |  |
| `version` | inteiro (≥ 1) ou exatamente "ultima" | sim |  |
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `aceptoAvisos` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/macro.publish
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a versão … da macro ….
- `conflict` (409): A versão … já está publicada.
- `invalid` (422): Revise os avisos antes de publicar: …

### `macro.rollback`

Volta atrás um comando composto (macro): publica de novo uma versão anterior ou, sem versão, retira-a (deixa de poder ser executada). Pode pedir aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `macro.publish` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (padrão `^[a-z][a-z0-9_]{2,40}$`) | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `toVersion` | inteiro (≥ 1) | não |
| `motivo` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/macro.rollback
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "motivo": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a versão … da macro ….

### `macro.run`

Executa um comando composto (macro) publicado: chama os passos dele em ordem dentro de uma única transação (se um falhar, nada fica pela metade). Cada passo verifica as permissões de quem o executa. Com simulação (dryRun), não salva nada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `macro.run` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `code` | texto (padrão `^[a-z][a-z0-9_]{2,40}$`) | sim |  |
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `params` | objeto | não | `{}` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/macro.run
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei uma macro publicada com o código ….
- `invalid` (422): Falta o dado "…".
- `invalid` (422): "…" deve ser ….
- `invalid` (422): Passo … (…): …

### `macro.save_draft`

Salva um comando composto (macro) como rascunho, em uma versão nova. Não é salvo se tiver erros.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `macro.edit` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (padrão `^[a-z][a-z0-9_]{2,40}$`) | sim |
| `definicion` | qualquer | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `nota` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/macro.save_draft
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

### `macro.validate`

Revisa um comando composto (macro) sem salvá-lo: se cada passo é um comando existente que pode ser encadeado, se recebe seus dados obrigatórios e se os tipos coincidem. Diz quais permissões quem a executar precisa ter.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `macro.edit` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (padrão `^[a-z][a-z0-9_]{2,40}$`) | sim |
| `definicion` | qualquer | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/macro.validate
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

## Consultas (somente leitura)

### `view.command_texts`

Rótulos, descrições e ajudas próprios dos comandos (os que a organização mudou pela tela), com a versão.

Somente leitura. Permissão: `me.view`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.command_texts
Content-Type: application/json

{
  "input": {}
}
```

### `view.macro_versions`

Histórico de versões de um comando composto (macro).

Somente leitura. Permissão: `view.flows`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto (3 a 41 caracteres) | sim |
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.macro_versions
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `view.macros`

Comandos compostos (macros): versão publicada, último rascunho, definição, parâmetros que pedem e permissões de que precisa quem os executa.

Somente leitura. Permissão: `view.flows`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.macros
Content-Type: application/json

{
  "input": {}
}
```
