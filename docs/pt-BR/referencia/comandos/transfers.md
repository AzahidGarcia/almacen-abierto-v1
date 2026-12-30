# Transferências

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/transfers.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 6 · Consultas: 2

## Comandos

### `inventory.transfer_cancel`

Cancela uma transferência que ainda não foi enviada.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.transfer_cancel` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `transferId` | texto (formato uuid) | sim |
| `reason` | texto (5 a 500 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.transfer_cancel
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): Só é possível cancelar uma transferência que não foi enviada; se ela já saiu, feche-a explicando as diferenças.

### `inventory.transfer_close`

Fecha uma transferência. O que continuar em trânsito é explicado: perdido em trânsito (registrado como perda) ou devolvido à origem. Uma falta grande pede aprovação. As sobras e avarias ficam no resumo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.transfer_close` | pode pedi-la | sim (conta para o congelamento por rajadas; a aprovação exige MFA) | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `transferId` | texto (formato uuid) | sim |  |
| `shortResolution` | um de: `lost_in_transit`, `return_to_origin` | não | `"lost_in_transit"` |
| `returnLocationCode` | texto (1 a 64 caracteres) | não |  |
| `note` | texto (5 a 500 caracteres) | sim |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.transfer_close
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A transferência já está ….
- `conflict` (409): A transferência não foi enviada: cancele-a em vez de fechá-la.
- `invalid` (422): Indique o endereço do armazém de origem para onde volta o que não chegou.

### `inventory.transfer_create`

Cria uma ordem de transferência entre dois armazéns da organização.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.transfer_create` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `number` | texto (1 a 40 caracteres) | sim |
| `fromWarehouseCode` | texto (1 a 64 caracteres) | sim |
| `toWarehouseCode` | texto (1 a 64 caracteres) | sim |
| `note` | texto (até 500 caracteres) | não |
| `lines` | lista de objetos (mínimo 1, máximo 500) | sim |
| `lines[].sku` | texto (1 a 64 caracteres) | sim |
| `lines[].qty` | número (> 0) | sim |
| `lines[].lotCode` | texto (1 a 64 caracteres) | não |
| `lines[].ownerCode` | texto (1 a 64 caracteres) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.transfer_create
Content-Type: application/json

{
  "input": {
    "number": "texto",
    "fromWarehouseCode": "CODIGO-1",
    "toWarehouseCode": "CODIGO-1",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): Origem e destino são o mesmo armazém: use uma movimentação.
- `not_found` (404): Não encontrei o lote "…" de ….
- `invalid` (422): … é controlado por lote: indique o lote na linha ….

### `inventory.transfer_receipt_start`

Começa a receber uma transferência no armazém de destino (tela RF: leia o número da transferência).

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.transfer_receipt_start` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `transferNumber` | texto (1 a 64 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.transfer_receipt_start
Content-Type: application/json

{
  "input": {
    "transferNumber": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A transferência … ainda não foi enviada.
- `conflict` (409): A transferência … está ….

### `inventory.transfer_receive`

Recebe no destino contra a transferência: o que chega sai de trânsito e entra no endereço indicado, em bom estado ou avariado. Se chegar mais do que foi enviado, o excedente entra como sobra (achado) e é explicado ao fechar.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.transfer_receive` | não | não | não | core → plugin |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `transferId` | texto (formato uuid) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `qty` | número (> 0) | sim |
| `toLocationCode` | texto (1 a 64 caracteres) | sim |
| `lotCode` | texto (1 a 64 caracteres) | não |
| `note` | texto (até 500 caracteres) | não |
| `condition` | um de: `good`, `damaged` | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.transfer_receive
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A transferência … está …: não pode ser recebida.
- `conflict` (409): … não vem na transferência …. Se chegou a mais, receba-o como achado com inventory.adjust e explique ao fechar.
- `invalid` (422): … vem em vários lotes: indique o lote.

### `inventory.transfer_ship`

Envia linhas de uma transferência: o estoque sai do endereço na origem e fica em trânsito com o número da transferência.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `inventory.transfer_ship` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `transferId` | texto (formato uuid) | sim |
| `lines` | lista de objetos (mínimo 1) | sim |
| `lines[].lineNo` | inteiro (> 0) | sim |
| `lines[].fromLocationCode` | texto (1 a 64 caracteres) | sim |
| `lines[].qty` | número (> 0) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/inventory.transfer_ship
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "lineNo": 1,
        "fromLocationCode": "A-01-01-1"
      }
    ]
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `conflict` (409): A transferência está …: não é possível enviar mais.
- `not_found` (404): Não encontrei a linha … da transferência.
- `conflict` (409): A linha … (…) já foi enviada completa.
- `invalid` (422): A linha … pede … e já foram enviadas …: não é possível enviar ….

## Consultas (somente leitura)

### `view.transfer`

Detalhe de uma transferência por linha.

Somente leitura. Permissão: `view.transfer`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `transferId` | texto (formato uuid) | não |
| `number` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.transfer
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a transferência.

### `view.transfers`

Transferências em que o armazém é origem ou destino, com unidades enviadas, recebidas e em trânsito.

Somente leitura. Permissão: `view.transfers`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | não |
| `status` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.transfers
Content-Type: application/json

{
  "input": {}
}
```
