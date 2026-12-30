# observabilidad

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/observabilidad.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 1 · Consultas: 2

## Comandos

### `error.resolve`

Marca um grupo de erros como resolvido, com uma observação. Se o erro voltar a acontecer, o grupo é reaberto sozinho.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `support.resolve` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `fingerprint` | texto (padrão `^[0-9a-f]{8,64}$`) | sim |
| `note` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/error.resolve
Content-Type: application/json

{
  "input": {
    "fingerprint": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei esse grupo de erros.
- `invalid` (422): Esse grupo já estava resolvido.

## Consultas (somente leitura)

### `view.errors`

Erros recentes agrupados por impressão digital (mesmo erro, mesmo lugar): quantas vezes, primeira e última vez, código de rastreamento de exemplo, comando ou tela, usuário e mensagem.

Somente leitura. Permissão: `support.view`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `level` | um de: `error`, `aviso`, `todos` | não | `"error"` |
| `source` | um de: `servidor`, `worker`, `web`, `pistola`, `gateway` | não |  |
| `includeResolved` | sim/não | não | `false` |
| `search` | texto (até 100 caracteres) | não |  |
| `sinceHours` | inteiro (≥ 1, ≤ 2160) | não | `168` |
| `limit` | inteiro (≥ 1, ≤ 500) | não | `100` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.errors
Content-Type: application/json

{
  "input": {}
}
```

### `view.trace`

Tudo de um código de rastreamento: comandos, falhas, eventos, trabalhos e erros, e os passos medidos com seu tempo. Aceita o código completo ou os primeiros 8 caracteres.

Somente leitura. Permissão: `support.view`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `traceId` | texto (padrão `^[0-9a-f]{8,32}$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.trace
Content-Type: application/json

{
  "input": {
    "traceId": "texto"
  }
}
```
