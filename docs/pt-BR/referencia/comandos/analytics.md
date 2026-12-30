# Análise e indicadores

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/analytics.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 0 · Consultas: 5

## Consultas (somente leitura)

### `view.anomalies`

Aponta ajustes fora do normal por pessoa e endereço (mais de 3 desvios da média).

Somente leitura. Permissão: `report.anomalies`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `days` | inteiro (≥ 1, ≤ 730) | não | `30` |
| `threshold` | número (≥ 1.5, ≤ 6) | não | `3` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.anomalies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.forecast`

Previsão de demanda diária por item (suavização exponencial) e ponto de reposição sugerido.

Somente leitura. Permissão: `report.forecast`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `sku` | texto | não |  |
| `historyDays` | inteiro (≥ 14, ≤ 730) | não | `90` |
| `horizonDays` | inteiro (≥ 1, ≤ 90) | não | `14` |
| `leadTimeDays` | inteiro (≥ 1, ≤ 120) | não | `7` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.forecast
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.kpis`

Indicadores do armazém: atendimento, no prazo, acurácia de estoque, tempo da doca ao endereço e perdas.

Somente leitura. Permissão: `report.kpis`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `days` | inteiro (≥ 1, ≤ 730) | não | `30` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.kpis
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.productivity`

Produtividade por pessoa: tarefas, unidades e minutos médios por tarefa.

Somente leitura. Permissão: `report.productivity`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `days` | inteiro (≥ 1, ≤ 730) | não | `30` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.productivity
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.slotting`

Sugere quais itens aproximar: o que é mais separado deve ficar nos endereços mais próximos.

Somente leitura. Permissão: `report.slotting`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sim |  |
| `days` | inteiro (≥ 1, ≤ 730) | não | `30` |
| `maxMoves` | inteiro (≥ 1, ≤ 200) | não | `20` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.slotting
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
