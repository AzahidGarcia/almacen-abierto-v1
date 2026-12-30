# Telas e coletor RF

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/ui.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 0 · Consultas: 3

## Consultas (somente leitura)

### `view.rf_scan`

O que se sabe do item recém-escaneado no coletor: se controla lote, validade, série, peso variável ou temperatura e (com receiptId) quanto falta receber dele no ASN. Serve para não perguntar passos que não se aplicam.

Somente leitura. Permissão: `view.lookup`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | sim |
| `code` | texto (1 a 120 caracteres) | sim |
| `receiptId` | texto (formato uuid) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rf_scan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.rf_speed`

Atalhos de velocidade do coletor RF em vigor no seu armazém (quais passos são pulados sozinhos).

Somente leitura. Permissão: `me.view`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.rf_speed
Content-Type: application/json

{
  "input": {}
}
```

### `view.theme`

Tema visual vigente e, se houver, o pacote de tema (variáveis e CSS) em "paquete".

Somente leitura. Permissão: `me.view`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.theme
Content-Type: application/json

{
  "input": {}
}
```
