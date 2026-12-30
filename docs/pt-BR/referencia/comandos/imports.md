# Carga em massa (Excel e CSV)

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/imports.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 5 · Consultas: 5

## Comandos

### `import.apply`

Aplica um lote já validado. A carga de estoque é aprovada por outra pessoa.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `import.apply` | pode pedi-la | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `batchId` | texto (formato uuid) | sim |  |
| `skipInvalid` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/import.apply
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O lote está …; primeiro precisa ficar validado.
- `conflict` (409): Há … linhas com erro. Corrija-as ou indique que sejam ignoradas.

### `import.column_map_save`

Salva um mapeamento de colunas (coluna do modelo → coluna do arquivo) para reutilizar. Cada mudança é uma versão nova.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `import.create` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `name` | texto (1 a 80 caracteres) | sim |  |
| `command` | texto (1 a 64 caracteres) | sim |  |
| `mapping` | objeto | sim |  |
| `suggestedByAi` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/import.column_map_save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "command": "texto",
    "mapping": {}
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): "…" não pode ser carregado por arquivo.
- `invalid` (422): Estas colunas não existem no modelo de …: ….

### `import.create`

Cria um lote de migração com linhas já convertidas e o manda validar em simulação.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `import.create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `command` | texto (1 a 64 caracteres) | sim |
| `inputs` | lista de objetos (mínimo 1, máximo 100000) | sim |
| `fileName` | texto (até 200 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/import.create
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "inputs": [
      {}
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): "…" não pode ser carregado por arquivo.
- `forbidden` (403): Você não tem permissão para "…".

### `import.revert`

Reverte um lote aplicado sem apagar nada: devolve estoque, arquiva itens ou endereços e cancela pedidos.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `import.revert` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `batchId` | texto (formato uuid) | sim |
| `reason` | texto (pelo menos 5 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/import.revert
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): O lote está …; só lotes aplicados são revertidos.
- `invalid` (422): Os lotes de "…" não são revertidos automaticamente; corrija com os comandos normais.

### `inventory.load`

Carrega o estoque inicial de uma migração (só dentro de um lote de importação).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.load` | não | não | sim, passo 50: Estoque inicial | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `locationCode` | texto (1 a 64 caracteres) | sim |  |
| `sku` | texto (1 a 64 caracteres) | sim |  |
| `qty` | número (> 0) | sim |  |
| `lotCode` | texto (1 a 64 caracteres) | não |  |
| `expiryDate` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |  |
| `serial` | texto (1 a 64 caracteres) | não |  |
| `status` | um de: `available`, `quarantine`, `damaged`, `hold` | não | `"available"` |
| `ownerCode` | texto (1 a 64 caracteres) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.load
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): A carga de estoque só é feita com um lote de migração, para que possa ser revisada e revertida.
- `not_found` (404): Não encontrei o lote.

## Consultas (somente leitura)

### `view.import_batches`

Lotes de migração com suas contagens.

Somente leitura. Permissão: `import.create`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.import_batches
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_column_maps`

Mapeamentos de colunas salvos (a última versão de cada um).

Somente leitura. Permissão: `import.create`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `command` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.import_column_maps
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_plan`

Ordem recomendada de carga e colunas de cada modelo.

Somente leitura. Permissão: `import.create`.

Não tem dados de entrada.

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.import_plan
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_reconciliation`

Conciliação de uma carga de estoque: o que dizia o arquivo contra o que ficou no sistema, por item e endereço.

Somente leitura. Permissão: `import.create`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `batchId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.import_reconciliation
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o lote.
- `invalid` (422): A conciliação é para lotes de estoque inicial.

### `view.import_rows`

Linhas de um lote, com o erro, se houver.

Somente leitura. Permissão: `import.create`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `batchId` | texto (formato uuid) | sim |  |
| `status` | texto | não |  |
| `limit` | inteiro (≤ 20000) | não | `1000` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.import_rows
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```
