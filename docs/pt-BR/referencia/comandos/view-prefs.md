# Visões personalizadas

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/view-prefs.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 2 · Consultas: 1

## Comandos

### `view_pref.archive`

Arquiva uma visualização salva (deixa de aparecer; não é apagada). As de um perfil só são arquivadas pela administração.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `me.view_pref` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/view_pref.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a visão.

### `view_pref.save`

Salva (ou atualiza) uma visualização de uma tabela: colunas visíveis e a ordem delas, filtros, busca e ordenação, com nome. Com roleCode, salva-a para um perfil (só administração); com isDefault, fica como a que abre ao entrar.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `me.view_pref` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `id` | texto (formato uuid) | não |  |
| `viewKey` | texto (padrão `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | sim |  |
| `name` | texto (1 a 60 caracteres) | sim |  |
| `config` | objeto | sim |  |
| `config.order` | lista de texto (padrão `^[\p{L}\p{N}_ .-]{1,64}$`) (máximo 80) | não | `[]` |
| `config.hidden` | lista de texto (padrão `^[\p{L}\p{N}_ .-]{1,64}$`) (máximo 80) | não | `[]` |
| `config.filters` | objeto | não | `{}` |
| `config.search` | texto (até 100 caracteres) | não | `""` |
| `config.sort` | objeto ou vazio (null) | não | `null` |
| `isDefault` | sim/não | não | `false` |
| `roleCode` | texto (1 a 40 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/view_pref.save
Content-Type: application/json

{
  "input": {
    "viewKey": "texto",
    "name": "Nombre de ejemplo",
    "config": {}
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Só a administração define visões por perfil.
- `not_found` (404): Não encontrei o perfil "…".
- `not_found` (404): Não encontrei a visão.
- `invalid` (422): Uma visão não pode passar para outra tabela: salve-a como nova.
- `invalid` (422): Essa visualização é pessoal: salve-a como nova para o perfil.
- `conflict` (409): Já há uma visão "…" nesta tabela. Use outro nome ou altere a que já existe.
- `invalid` (422): No máximo … visões por tabela. Arquive alguma que você não usa mais.

## Consultas (somente leitura)

### `view.view_prefs`

Suas visões salvas das tabelas do app (colunas, filtros, ordem) e as dos seus perfis, com qual abre por padrão em cada tabela.

Somente leitura. Permissão: `me.view`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `viewKey` | texto (padrão `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.view_prefs
Content-Type: application/json

{
  "input": {}
}
```
