# flows

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/flows.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 5 · Consultas: 5

## Comandos

### `flow.publish`

Publica uma versão de um fluxo do coletor: a partir desse momento o coletor a usa nesse armazém (ou em toda a organização) e a documentação dele é regenerada. Se houver avisos, é preciso aceitá-los. Pode pedir aprovação (configuração flows.publish_requires_approval).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `flow.publish` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sim |  |
| `version` | inteiro (≥ 1) ou exatamente "ultima" | sim |  |
| `warehouseCode` | texto (1 a 64 caracteres) | não |  |
| `aceptoAvisos` | sim/não | não | `false` |
| `nota` | texto (até 500 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/flow.publish
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "version": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a versão … do fluxo ….
- `conflict` (409): A versão … já está publicada.

### `flow.rehearse`

Simulação de um fluxo: percorre-o com dados de teste como o coletor e testa o comando de destino sem salvar nada (dryRun). Diz quais telas seriam vistas e o que o servidor responderia.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `flow.validate` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sim |  |
| `definicion` | qualquer | sim |  |
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `valores` | objeto | não | `{}` |
| `taskId` | texto (formato uuid) | não |  |
| `setupId` | texto (formato uuid) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/flow.rehearse
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null,
    "warehouseCode": "CEDIS"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a tarefa de teste.

### `flow.rollback`

Volta atrás um fluxo do coletor: publica de novo uma versão anterior (como versão nova) ou, sem versão, retira a publicada e o coletor volta ao fluxo de fábrica (ou ao da organização). Pode pedir aprovação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `flow.publish` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `toVersion` | inteiro (≥ 1) | não |
| `motivo` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/flow.rollback
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "motivo": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a versão … do fluxo ….

### `flow.save_draft`

Salva um fluxo do coletor como rascunho (versão nova). Não é salvo se tiver erros; os avisos ficam anotados para serem revisados ao publicar.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `flow.edit` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sim |
| `definicion` | qualquer | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `baseVersion` | inteiro (≥ 0) | não |
| `nota` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/flow.save_draft
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

### `flow.validate`

Revisa um fluxo do coletor antes de salvá-lo: campos do comando, passos que não são alcançados, tipos, leituras físicas, contagem de passos, regras e conflitos. Devolve os problemas e o diagrama. Não salva nada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `flow.validate` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sim |
| `definicion` | qualquer | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `baseVersion` | inteiro (≥ 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/flow.validate
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

## Consultas (somente leitura)

### `view.flow_catalog`

O que o Editor de fluxos pode usar: comandos que podem ser chamados pelo coletor com seus campos, fluxos de fábrica dos quais se pode partir e regras próprias com o ponto de engate delas.

Somente leitura. Permissão: `view.flows`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.flow_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.flow_doc`

Documentação do fluxo que roda hoje no coletor (organização ou armazém): telas, notas e diagrama Mermaid gerado com o mesmo motor.

Somente leitura. Permissão: `view.flows`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sim |
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.flow_doc
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o fluxo ….

### `view.flow_versions`

Histórico de versões de um fluxo do coletor em um nível (organização ou armazém): status, quem e quando, nota e avisos.

Somente leitura. Permissão: `view.flows`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sim |
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.flow_versions
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

### `view.flows`

Fluxos do coletor para o Editor de fluxos: de onde sai cada um (fábrica, organização ou armazém), a versão publicada, se há um rascunho mais novo e a definição editável.

Somente leitura. Permissão: `view.flows`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.flows
Content-Type: application/json

{
  "input": {}
}
```

### `view.rf_flows`

Telas RF disponíveis para você: o desenho publicado do seu armazém ou da organização e, se não houver, o de fábrica com sua variante de Personalizar.

Somente leitura. Permissão: `me.view`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rf_flows
Content-Type: application/json

{
  "input": {}
}
```
