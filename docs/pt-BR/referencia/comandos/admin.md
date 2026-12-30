# Administração: campos, perfis e relatórios

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/admin.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 5 · Consultas: 5

## Comandos

### `custom_field.archive`

Arquiva um campo personalizado: ele deixa de ser pedido e exibido. Os valores dele são mantidos e voltam se ele for definido de novo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `custom_field.archive` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `entity` | um de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sim |
| `code` | texto (padrão `^[a-z][a-z0-9_]{0,39}$`) | sim |
| `reason` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/custom_field.archive
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei um campo ativo "…" de ….

### `custom_field.define`

Cria ou muda um campo personalizado de uma entidade (item, endereço, pedido...): tipo, se é obrigatório e valores permitidos.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `custom_field.define` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `entity` | um de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sim |  |
| `code` | texto (padrão `^[a-z][a-z0-9_]{0,39}$`) | sim |  |
| `label` | texto (1 a 80 caracteres) | sim |  |
| `dataType` | um de: `text`, `number`, `date`, `list`, `boolean` | sim |  |
| `required` | sim/não | não | `false` |
| `options` | lista de texto (1 a 80 caracteres) (máximo 200) | não | `[]` |
| `minValue` | número | não |  |
| `maxValue` | número | não |  |
| `maxLength` | inteiro (≥ 1, ≤ 2000) | não |  |
| `help` | texto (até 300 caracteres) | não |  |
| `sortOrder` | inteiro | não | `0` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/custom_field.define
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "label": "texto",
    "dataType": "text"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Um campo do tipo lista precisa dos valores permitidos (options).
- `invalid` (422): Só os campos do tipo lista têm valores permitidos.
- `invalid` (422): Há valores repetidos na lista.
- `invalid` (422): O mínimo não pode ser maior que o máximo.
- `conflict` (409): O campo … já tem … valores do tipo …: não pode ser mudado para …. Crie um campo novo e arquive este.
- `conflict` (409): Há … registros com …: mude-os antes de tirar esses valores da lista.

### `custom_field.set_values`

Registra ou corrige campos personalizados de um registro existente (por exemplo, um LPN ou uma linha de pedido). Um valor vazio o remove, exceto se for obrigatório.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `custom_field.set_values` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `entity` | um de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sim |
| `ref` | objeto | sim |
| `ref.entityId` | texto (formato uuid) | não |
| `ref.sku` | texto | não |
| `ref.ownerCode` | texto | não |
| `ref.warehouseCode` | texto | não |
| `ref.code` | texto | não |
| `ref.kind` | um de: `supplier`, `customer`, `carrier` | não |
| `ref.orderNumber` | texto | não |
| `ref.lineNo` | inteiro (> 0) | não |
| `ref.asnNumber` | texto | não |
| `ref.receiptNumber` | texto | não |
| `values` | objeto | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/custom_field.set_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {},
    "values": {}
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Você não enviou nenhum valor.

### `role.archive`

Arquiva um perfil que ninguém usa mais. Não é possível se ainda tiver usuários.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `role.upsert` | não | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto | sim |
| `reason` | texto (pelo menos 3 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/role.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o perfil "…".
- `conflict` (409): O perfil já está arquivado.
- `forbidden` (403): Só um administrador pode arquivar um perfil de administração.
- `conflict` (409): Ainda têm o perfil: …. Mude o perfil dessas pessoas primeiro.

### `role.copy`

Cria um perfil novo copiando as permissões de outro, para ajustá-lo depois (por exemplo, "Supervisão do turno da noite").

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `role.upsert` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `fromCode` | texto | sim |
| `code` | texto (padrão `^[a-z0-9_-]+$`) | sim |
| `name` | texto (1 a 80 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/role.copy
Content-Type: application/json

{
  "input": {
    "fromCode": "CODIGO-1",
    "code": "codigo-1",
    "name": "Nombre de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o perfil "…".
- `conflict` (409): Já existe um perfil com o código ….

## Consultas (somente leitura)

### `view.custom_field_check`

Testa um valor contra a definição de um campo sem salvar nada (para a tela e o modelo de migração).

Somente leitura. Permissão: `view.custom_fields`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `entity` | um de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sim |
| `code` | texto (padrão `^[a-z][a-z0-9_]{0,39}$`) | sim |
| `value` | qualquer | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.custom_field_check
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "value": null
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o campo "…".

### `view.custom_fields`

Campos personalizados definidos, por entidade, com quantos registros têm valor.

Somente leitura. Permissão: `view.custom_fields`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `entity` | um de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | não |  |
| `includeArchived` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.custom_fields
Content-Type: application/json

{
  "input": {}
}
```

### `view.custom_values`

Valores dos campos personalizados de um registro.

Somente leitura. Permissão: `view.custom_fields`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `entity` | um de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sim |
| `ref` | objeto | sim |
| `ref.entityId` | texto (formato uuid) | não |
| `ref.sku` | texto | não |
| `ref.ownerCode` | texto | não |
| `ref.warehouseCode` | texto | não |
| `ref.code` | texto | não |
| `ref.kind` | um de: `supplier`, `customer`, `carrier` | não |
| `ref.orderNumber` | texto | não |
| `ref.lineNo` | inteiro (> 0) | não |
| `ref.asnNumber` | texto | não |
| `ref.receiptNumber` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.custom_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {}
  }
}
```

### `view.permission_catalog`

Todas as permissões (comandos e consultas) agrupadas por processo, com sua descrição, para montar perfis.

Somente leitura. Permissão: `view.roles`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.permission_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.role_users`

Usuários que têm um perfil.

Somente leitura. Permissão: `view.roles`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `code` | texto | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.role_users
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```
