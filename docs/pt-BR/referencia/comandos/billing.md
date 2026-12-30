# Cobrança 3PL

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/billing.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 2 · Consultas: 1

## Comandos

### `billing.rate_set`

Define uma tarifa para um cliente 3PL a partir de uma data. As tarifas anteriores não mudam o que já foi cobrado.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `billing.rate_set` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `ownerCode` | texto (1 a 64 caracteres) | sim |  |
| `event` | um de: `receive_unit`, `putaway_unit`, `pick_unit`, `ship_order`, `pack_container`, `storage_unit_day`, `return_unit`, `receive_pallet`, `receive_case`, `pick_line`, `vas_task`, `vas_unit`, `kit_unit`, `rma_received`, `rtv_order`, `disposal_unit` | sim |  |
| `rate` | número (≥ 0) | sim |  |
| `currency` | texto (padrão `^[A-Z]{3}$`) | não | `"MXN"` |
| `validFrom` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | não |  |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/billing.rate_set
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "event": "receive_unit",
    "rate": 1
  }
}
```

### `billing.run`

Calcula as cobranças de um período para um cliente. Pode ser rodado várias vezes: o que já foi cobrado não se repete.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `billing.run` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `ownerCode` | texto (1 a 64 caracteres) | sim |
| `warehouseCode` | texto (1 a 64 caracteres) | sim |
| `from` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |
| `to` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/billing.run
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): A data inicial vem antes da final.

## Consultas (somente leitura)

### `view.billing`

Resumo de cobranças por cliente e conceito em um período (para faturar ou revisar).

Somente leitura. Permissão: `billing.run`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `ownerCode` | texto (1 a 64 caracteres) | não |
| `from` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |
| `to` | texto (padrão `^\d{4}-\d{2}-\d{2}$`) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.billing
Content-Type: application/json

{
  "input": {
    "from": "texto",
    "to": "texto"
  }
}
```
