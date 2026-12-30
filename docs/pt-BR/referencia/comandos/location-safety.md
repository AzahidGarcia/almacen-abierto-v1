# location-safety

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/location-safety.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 3 · Consultas: 2

## Comandos

### `rack.set_load_data`

Registra os dados da placa do fabricante de um porta-paletes: carga por par de longarinas (a mesma ou uma por nível), carga do vão, carga por montante, marca e número da placa. Os endereços do porta-paletes sem peso máximo recebem o do nível dividido entre as posições.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `rack.set_load_data` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `aisleCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `code` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `levelLoadKg` | número (> 0, ≤ 1000000) ou vazio (null) | não |
| `levelLoadsKg` | lista de número (> 0, ≤ 1000000) (máximo 30) ou vazio (null) | não |
| `bayLoadKg` | número (> 0, ≤ 1000000) ou vazio (null) | não |
| `frameLoadKg` | número (> 0, ≤ 1000000) ou vazio (null) | não |
| `manufacturer` | texto (até 120 caracteres) ou vazio (null) | não |
| `plateReference` | texto (até 120 caracteres) ou vazio (null) | não |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/rack.set_load_data
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei o porta-paletes …-….
- `invalid` (422): Você informou a carga de … níveis e o porta-paletes tem ….

### `safety_exception.grant`

Um supervisor autoriza, com motivo, que uma norma de segurança de política (pesados em cima por altura ou por nível, altura de empilhamento, dados faltantes) não impeça movimentações para um endereço: para um item ou qualquer um, por algumas horas e um número de usos. Os limites físicos (carga do porta-paletes, peso ou volume do endereço, não caber, peso por altura do equipamento) não têm exceção.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `safety_exception.grant` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `locationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `rule` | texto (1 a 40 caracteres) | sim |  |
| `sku` | texto (1 a 64 caracteres) | não |  |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |  |
| `reason` | texto (10 a 500 caracteres) | sim |  |
| `hours` | inteiro (≥ 1, ≤ 72) | não | `8` |
| `maxUses` | inteiro (≥ 1, ≤ 100) | não | `1` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/safety_exception.grant
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "rule": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `invalid` (422): "…" é um limite físico: nunca é excedido e não admite exceção. Use outro endereço ou, se um dado estiver errado, corrija o cadastro.
- `invalid` (422): A norma "…" não admite exceção. As que admitem: ….

### `safety_exception.revoke`

Retira uma exceção de segurança antes que ela vença ou seja usada. Fica na auditoria com o motivo.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `safety_exception.revoke` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `id` | texto (formato uuid) | sim |
| `reason` | texto (5 a 300 caracteres) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/safety_exception.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei a exceção.

## Consultas (somente leitura)

### `view.location_safety`

Verifica, sem mover nada, se uma quantidade de um item pode entrar em um endereço com todas as regras (capacidade, carga do porta-paletes e normas de segurança). Diz qual unidade física entra (unidade, caixa ou palete e suas medidas), a altura e o nível do endereço, a regra que o recusa (se houver), se admite exceção e os avisos de dados faltantes.

Somente leitura. Permissão: `view.location_safety`.

| Campo | Tipo | Obrigatório |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `locationCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |
| `sku` | texto (1 a 64 caracteres) | sim |
| `ownerCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | não |
| `qty` | número (> 0) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.location_safety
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

### `view.safety_exceptions`

Exceções de segurança de um armazém: quem as autorizou, por quê, quantas vezes foram usadas e se continuam em vigor.

Somente leitura. Permissão: `view.safety_exceptions`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, padrão `^[A-Za-z0-9._/-]+$`) | sim |  |
| `onlyLive` | sim/não | não | `false` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.safety_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
