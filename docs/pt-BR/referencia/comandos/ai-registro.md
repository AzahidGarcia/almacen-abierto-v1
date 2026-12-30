# ai-registro

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`apps/server/src/modules/ai-registro.ts`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

[Índice da referência](README.md) · Comandos: 2 · Consultas: 2

## Comandos

### `chat.request_approval`

Converte uma proposta do assistente em uma solicitação de aprovação para outra pessoa (produção com ai.prod_confirmation = "aprobacion").

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `ai.propose` | não | não | não | core |

| Campo | Tipo | Obrigatório |
|---|---|---|
| `proposalId` | texto (formato uuid) | sim |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/chat.request_approval
Content-Type: application/json

{
  "input": {
    "proposalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `not_found` (404): Não encontrei essa proposta (ou ela não é sua).
- `invalid` (422): A simulação desta proposta falhou: não é possível pedir aprovação.
- `invalid` (422): A proposta venceu (dura 30 minutos). Peça-a de novo.
- `conflict` (409): Esta proposta já foi confirmada.
- `invalid` (422): O comando … não existe mais.
- `forbidden` (403): Você não tem a permissão "…".
- `conflict` (409): Já há uma solicitação pendente para esta proposta.

### `me.set_ai_provider`

Escolha seu provedor e modelo de IA para o assistente (só se sua organização permitir). Vazio = o da organização.

| Permissão | Aprovação de outra pessoa | Destrutivo | Carga por arquivo | Camadas |
|---|---|---|---|---|
| `me.set_ai_provider` | não | não | não | core |

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `provider` | um de: `anthropic`, `openai-compatible`, `simulado` ou vazio (null) | não | `null` |
| `model` | texto (1 a 120 caracteres) ou vazio (null) | não | `null` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/commands/me.set_ai_provider
Content-Type: application/json

{
  "input": {}
}
```

Erros que aparecem no código dele (pode haver outros, por exemplo, de regras compartilhadas ou do banco):

- `forbidden` (403): Só para pessoas.
- `forbidden` (403): Sua organização não permite escolher provedor de IA por pessoa (ai.allow_user_choice).

## Consultas (somente leitura)

### `view.ai_chat_log`

Log do assistente: perguntas, ferramentas usadas, propostas, confirmações, resultados e bloqueios (o que o servidor barrou). Sem a permissão de auditoria, você só vê o que é seu.

Somente leitura. Permissão: `view.ai_chat_log`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `sessionId` | texto (formato uuid) | não |  |
| `username` | texto | não |  |
| `kind` | um de: `turno`, `propuesta`, `confirmacion`, `plan_escenarios`, `corrida_escenarios`, `bloqueo` | não |  |
| `limit` | inteiro (≥ 1, ≤ 500) | não | `100` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.ai_chat_log
Content-Type: application/json

{
  "input": {}
}
```

### `view.my_command_failures`

Seus próprios comandos que falharam nos últimos 7 dias (sem a entrada: ela pode conter dados sensíveis). Com traceId, só os desse código de rastreamento.

Somente leitura. Permissão: `me.view`.

| Campo | Tipo | Obrigatório | Padrão |
|---|---|---|---|
| `traceId` | texto (padrão `^[0-9a-f]{8,32}$`) | não |  |
| `limit` | inteiro (≥ 1, ≤ 50) | não | `20` |

Exemplo mínimo (só os campos obrigatórios):

```http
POST /api/queries/view.my_command_failures
Content-Type: application/json

{
  "input": {}
}
```
