# processes

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/processes.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 4 · Consultas: 2

## Comandos

### `process.publish`

Publica uma versão de um processo do sistema em um armazém ou em toda a organização: as etapas e os gatilhos com efeito real passam a ser lidos a partir desse momento e a documentação dele é regenerada. Se houver avisos, é preciso aceitá-los. Pode pedir aprovação (configuração flows.publish_requires_approval).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `process.publish` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `processId` | texto | sim |  |
| `version` | inteiro (≥ 1) ou exatamente "ultima" | sim |  |
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `aceptoAvisos` | sim/não | não | `false` |
| `nota` | texto (até 500 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/process.publish
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "version": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a versão … do processo ….
- `conflict` (409): A versão … já está publicada.

### `process.rollback`

Volta atrás um processo do sistema: publica de novo uma versão anterior (como versão nova) ou, sem versão, retira a publicada e o processo volta ao de fábrica (ou ao da organização). Pode pedir aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `process.publish` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `processId` | texto | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `toVersion` | inteiro (≥ 1) | não |
| `motivo` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/process.rollback
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "motivo": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a versão … do processo ….

### `process.save_draft`

Salva um processo do sistema como rascunho (versão nova). Não é salvo se tiver erros; os avisos ficam anotados para serem revisados ao publicar. Um rascunho não muda nada na operação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `process.edit` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `processId` | texto | sim |
| `definicion` | qualquer | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `baseVersion` | inteiro (≥ 0) | não |
| `nota` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/process.save_draft
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

### `process.validate`

Revisa um processo do sistema (recebimento, endereçamento, contagem, separação e expedição…) antes de salvá-lo: etapas obrigatórias, ordem, comandos e perfis, condições, aprovações, gatilhos, eventos sem consumidor e conflitos com configurações e regras próprias. Devolve problemas, diagrama e o que tem efeito real. Não salva nada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `process.validate` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `processId` | texto | sim |
| `definicion` | qualquer | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `baseVersion` | inteiro (≥ 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/process.validate
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

## Consultas (somente leitura)

### `view.process_versions`

Histórico de versões de um processo do sistema em um nível (organização ou armazém): status, quem e quando, nota e avisos.

Somente leitura. Permissão: `view.processes`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `processId` | texto (2 a 60 caracteres) | sim |
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.process_versions
Content-Type: application/json

{
  "input": {
    "processId": "texto"
  }
}
```

### `view.processes`

Processos do sistema para o editor: de onde vem cada um (fábrica, organização ou armazém), sua versão publicada, se há um rascunho mais novo, sua definição editável, o catálogo de fábrica (o que é obrigatório, a ordem mínima e o que tem efeito real) e a documentação com o diagrama.

Somente leitura. Permissão: `view.processes`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.processes
Content-Type: application/json

{
  "input": {}
}
```
