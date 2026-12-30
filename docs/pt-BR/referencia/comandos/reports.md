# Relatórios salvos

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/reports.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 2 · Consultas: 3

## Comandos

### `report.archive`

Arquiva um relatório salvo (deixa de aparecer; não é apagado).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `report.archive` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/report.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o relatório.
- `forbidden` (403): Só quem criou o relatório ou um administrador pode arquivá-lo.

### `report.save`

Salva (ou atualiza) um relatório personalizado com nome e o compartilha com perfis. Antes de salvar, é validado contra a lista permitida.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `report.save` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `id` | texto (formato uuid) | não |  |
| `name` | texto (1 a 80 caracteres) | sim |  |
| `description` | texto (até 300 caracteres) | não |  |
| `definition` | objeto | sim |  |
| `definition.source` | texto (até 40 caracteres) | sim |  |
| `definition.columns` | lista de texto (até 80 caracteres) (máximo 40) | não | `[]` |
| `definition.filters` | lista de objetos (máximo 20) | não | `[]` |
| `definition.filters[].column` | texto (até 80 caracteres) | sim |  |
| `definition.filters[].op` | um de: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | sim |  |
| `definition.filters[].value` | texto ou número ou sim/não ou lista de texto ou número (máximo 200) | não |  |
| `definition.filters[].value2` | texto ou número | não |  |
| `definition.groupBy` | lista de texto (até 80 caracteres) (máximo 10) | não | `[]` |
| `definition.aggregates` | lista de objetos (máximo 10) | não | `[]` |
| `definition.aggregates[].column` | texto (até 80 caracteres) | sim |  |
| `definition.aggregates[].fn` | um de: `count`, `sum`, `avg`, `min`, `max` | sim |  |
| `definition.sort` | lista de objetos (máximo 5) | não | `[]` |
| `definition.sort[].column` | texto (até 80 caracteres) | sim |  |
| `definition.sort[].dir` | um de: `asc`, `desc` | não | `"asc"` |
| `definition.limit` | inteiro (≥ 1, ≤ 200000) | não |  |
| `sharedRoles` | lista de texto (máximo 30) | não | `[]` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/report.save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "definition": {
      "source": "texto"
    }
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei os perfis ….
- `not_found` (404): Não encontrei o relatório.
- `forbidden` (403): Só quem criou o relatório pode alterá-lo. Salve com outro nome para ter a sua versão.

## Consultas (somente leitura)

### `report.run`

Executa um relatório personalizado (salvo ou na hora) e devolve as linhas dele. Somente leitura, com limite de linhas e de tempo.

Somente leitura. Permissão: `report.run`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `reportId` | texto (formato uuid) | não |  |
| `definition` | objeto | não |  |
| `definition.source` | texto (até 40 caracteres) | sim |  |
| `definition.columns` | lista de texto (até 80 caracteres) (máximo 40) | não | `[]` |
| `definition.filters` | lista de objetos (máximo 20) | não | `[]` |
| `definition.filters[].column` | texto (até 80 caracteres) | sim |  |
| `definition.filters[].op` | um de: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | sim |  |
| `definition.filters[].value` | texto ou número ou sim/não ou lista de texto ou número (máximo 200) | não |  |
| `definition.filters[].value2` | texto ou número | não |  |
| `definition.groupBy` | lista de texto (até 80 caracteres) (máximo 10) | não | `[]` |
| `definition.aggregates` | lista de objetos (máximo 10) | não | `[]` |
| `definition.aggregates[].column` | texto (até 80 caracteres) | sim |  |
| `definition.aggregates[].fn` | um de: `count`, `sum`, `avg`, `min`, `max` | sim |  |
| `definition.sort` | lista de objetos (máximo 5) | não | `[]` |
| `definition.sort[].column` | texto (até 80 caracteres) | sim |  |
| `definition.sort[].dir` | um de: `asc`, `desc` | não | `"asc"` |
| `definition.limit` | inteiro (≥ 1, ≤ 200000) | não |  |
| `limit` | inteiro (≥ 1, ≤ 200000) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/report.run
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Para montar um relatório novo, você precisa da permissão "report.save". Você pode executar os que foram compartilhados com você.
- `invalid` (422): Indique reportId ou definition.

### `view.report_sources`

Fontes dos relatórios personalizados com suas colunas (incluindo os campos personalizados), operadores de filtro e totais.

Somente leitura. Permissão: `report.run`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.report_sources
Content-Type: application/json

{
  "input": {}
}
```

### `view.reports`

Relatórios salvos que você pode usar: os seus e os compartilhados com os seus perfis.

Somente leitura. Permissão: `report.run`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.reports
Content-Type: application/json

{
  "input": {}
}
```
