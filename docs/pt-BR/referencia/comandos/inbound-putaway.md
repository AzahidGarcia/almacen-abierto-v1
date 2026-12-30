# Endereçamento

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/inbound-putaway.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 5 · Consultas: 1

## Comandos

### `putaway.confirm`

Confirma o endereçamento lendo o endereço de destino. Se não for o sugerido, pede motivo e valida se serve.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `putaway.confirm` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `toLocationCode` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | não |
| `overrideReason` | texto (pelo menos 3 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/putaway.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

### `putaway.confirm_lpn`

Endereça um palete completo (LPN) com uma leitura: todas as tarefas de endereçamento dele para o mesmo endereço.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `putaway.confirm` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `lpnCode` | texto (1 a 64 caracteres) | sim |
| `toLocationCode` | texto (1 a 64 caracteres) | sim |
| `overrideReason` | texto (pelo menos 3 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/putaway.confirm_lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o palete ….
- `conflict` (409): O palete … não tem endereçamento pendente.

### `putaway.pause`

Deixa uma tarefa de endereçamento pela metade (fim de turno, equipamento quebrado): fica livre para outra pessoa terminar o que falta.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `putaway.confirm` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `reason` | texto (3 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/putaway.pause
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Essa tarefa não é de endereçamento.

### `putaway.report_full`

O operador avisa que o endereço sugerido está cheio, ocupado ou avariado: outro é sugerido e fica registrado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `putaway.confirm` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `taskId` | texto (formato uuid) | sim |
| `reason` | um de: `full`, `occupied`, `blocked`, `damaged`, `other` | sim |
| `note` | texto (até 300 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/putaway.report_full
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "full"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Essa tarefa não é de endereçamento.

### `receipt.release_putaway`

O supervisor revisa a prévia do endereçamento, muda destinos se quiser e o libera para ser trabalhado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `receipt.release_putaway` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `receiptId` | texto (formato uuid) | sim |  |
| `changes` | lista de objetos (máximo 500) | não | `[]` |
| `changes[].taskId` | texto (formato uuid) | sim |  |
| `changes[].toLocationCode` | texto (1 a 64 caracteres) | sim |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/receipt.release_putaway
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o recebimento.
- `not_found` (404): Não encontrei essa tarefa de endereçamento no recebimento.
- `invalid` (422): … é do tipo …; para esta mercadoria serve: ….

## Consultas (somente leitura)

### `view.putaway_preview`

Prévia do endereçamento: para onde iria cada coisa de um recebimento (ou de um documento antes de recebê-lo) e por quê.

Somente leitura. Permissão: `view.putaway_preview`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `receiptId` | texto (formato uuid) | não |
| `asnId` | texto (formato uuid) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.putaway_preview
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Indique o recebimento ou o documento.
