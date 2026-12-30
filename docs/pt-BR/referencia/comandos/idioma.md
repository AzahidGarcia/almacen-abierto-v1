# idioma

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/idioma.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 2 · Consultas: 0

## Comandos

### `me.set_language`

Salva o seu idioma na sua conta: vai com você para qualquer equipamento, web ou coletor. null = usar o da plataforma. Não é possível se a administração o definiu para você.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `me.set_language` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `idioma` | um de: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` ou vazio (null) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/me.set_language
Content-Type: application/json

{
  "input": {
    "idioma": "es-MX"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Só para pessoas.
- `forbidden` (403): A administração definiu o seu idioma: peça para mudá-lo.

### `user.set_language`

Define o idioma de uma pessoa (null = seguir o da plataforma). Com bloquear = true, ela não pode mais mudá-lo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `user.set_language` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `username` | texto (pelo menos 1 caracteres) | sim |  |
| `idioma` | um de: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` ou vazio (null) | sim |  |
| `bloquear` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/user.set_language
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "idioma": "es-MX"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o usuário "…".
