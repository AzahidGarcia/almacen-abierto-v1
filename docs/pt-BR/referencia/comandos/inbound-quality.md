# Qualidade nas entradas

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/inbound-quality.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 2 · Consultas: 1

## Comandos

### `receipt.inspection_decide`

Parecer de qualidade sobre o que está bloqueado: aprovado, rejeitado ou parcial. O rejeitado vai para avariado ou para devolução ao fornecedor.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.inspection_decide` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `inspectionId` | texto (formato uuid) | não |
| `inspectionNumber` | texto (até 32 caracteres) | não |
| `result` | um de: `approved`, `rejected`, `partial` | sim |
| `acceptedQty` | número (≥ 0) | não |
| `rejectedQty` | número (≥ 0) | não |
| `disposition` | um de: `damaged`, `return_to_vendor` | não |
| `note` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.inspection_decide
Content-Type: application/json

{
  "input": {
    "result": "approved"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A inspeção … já tem parecer (…).
- `invalid` (422): Em um parecer parcial, aprovado + rejeitado deve ser … e nenhum pode ser zero.
- `invalid` (422): Indique o que é feito com o rejeitado: avariado ou devolver ao fornecedor.
- `invalid` (422): Explique o motivo da rejeição na nota.

### `receipt.return_to_vendor`

Retira do armazém o que a qualidade rejeitou para devolver ao fornecedor.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.return_to_vendor` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `inspectionId` | texto (formato uuid) | não |
| `inspectionNumber` | texto (até 32 caracteres) | não |
| `note` | texto (até 500 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.return_to_vendor
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A inspeção … não tem nada para devolver ao fornecedor.
- `conflict` (409): O rejeitado já foi devolvido.

## Consultas (somente leitura)

### `view.inspections`

Inspeções de qualidade de entradas.

Somente leitura. Permissão: `view.inspections`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto | sim |  |
| `status` | um de: `pending`, `approved`, `rejected`, `partial`, `cancelled`, `all` | não | `"pending"` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.inspections
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
