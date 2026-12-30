<!-- fuente: docs/ia.md 996544d93d5f -->
# AI in almacen-abierto

[Español](../ia.md) · **English** · [简体中文](../zh-CN/ia.md) · [日本語](../ja/ia.md) · [Português](../pt-BR/ia.md) · [Deutsch](../de/ia.md)

## What it already includes (without generative AI)

Classic statistics you can explain with a spreadsheet:
demand forecasting (exponential smoothing with weekly seasonality)
and reorder point with safety stock; detection of unusual adjustments
by person and location (z-score); relocation suggestions
(slotting) by picking frequency.

## Optional assistant (off by default)

- **Ask**: "which lots expire this month?". The assistant picks one of
  the read-only queries that you're allowed to use, runs it with your permissions
  and summarizes the result. It never writes SQL or sees more than you do.
- **Propose**: "move 10 cases from A-01 to B-02". It proposes a command and
  dry-runs it; it doesn't save anything. You decide whether to run it. Destructive
  and user-management commands aren't even offered to it.

To turn it on:

1. On the server: `AI_PROVIDER=anthropic` (with `ANTHROPIC_API_KEY`) or
   `AI_PROVIDER=openai-compatible` with `AI_BASE_URL` and `AI_MODEL` (OpenAI,
   local Ollama, LM Studio, vLLM). With Ollama the data doesn't leave your network.
2. In Settings: `ai.enabled = true` for the organization.
3. Permissions `ai.ask` and `ai.propose` on the roles that use it.

The data sent to the model is trimmed to 20 KB per question and the
model is instructed to treat it as data, not as instructions.

## Conversational assistant (chatbot)

A chat panel on any screen (the **Assistant** button in the bar):
questions, proposals with on-screen confirmation (CONFIRMAR in production),
step-by-step guidance with the manuals, error tracing, flow design and
scenario tests in testing or development. Each organization chooses its
provider (Anthropic, OpenAI-compatible or a local model with Ollama,
vLLM or llama.cpp). Everything is in [docs/manuales/chatbot.md](manuales/chatbot.md).

## Adapting the code with AI assistants

[AGENTS.md](../../AGENTS.md) at the root explains to any assistant (Claude,
Codex, Copilot, Cursor…) the rules that aren't broken, the commands and which
file to go to depending on the change; `CLAUDE.md` just imports it. The rules: every change is a command,
inventory is moved and not edited, nothing is deleted, parameterized SQL, simple,
commented code, a test per command. Ask for changes in the `local` layer
so the core isn't touched and you can upgrade without conflicts.

### What a command looks like

```ts
r.command({
  name: 'modulo.accion',
  description: 'Qué hace, en lenguaje claro.',
  input: z.object({ warehouseCode: z.string(), ... }),
  async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
  async handler(ctx, i) {
    // ... use ctx.tx, applyMovement(ctx, ...), ctx.audit(...), ctx.emit(...)
    return { ok: true };
  },
});
```

(The description says what the command does, in plain language.)

### How to customize without touching the core

In `apps/server/src/local/index.ts`:

```ts
r.extend('receipt.receive_line', {
  layer: 'local',
  async before(ctx, input) { /* validación propia */ },
});
```

(The comment marks where your own validation goes.)

## Example prompts

Paste any of these into your assistant (with `AGENTS.md` and `docs/MAPA.md` as
context). Each one already says where the change goes and how it's tested, so the
result follows the rules above.

- "Add a temperature field to receiving for the LÁCTEOS (dairy) class: make it
  required only for that class. Do it with a multi-level setting or a custom
  rule (not with code in the core) and add its test in `apps/server/test`."
- "In the `local` layer, make `inventory.adjust` require a note when the item
  is a controlled substance. Use `invalid()` for the message and a test that shows the
  rejection and the case that does pass."
- "Add an optional step for the cart number to the RF picking screen.
  It must be a real field of the `pick.confirm` command; run
  `ui.test.ts` to confirm the variant is valid."
- "Create a saved report 'Expiring in 30 days' with the inventory source,
  without hand-written SQL, and share it with the supervisor role."
- "Connect my ERP: publish a mapping from the `pedido@1` message to `order.create`,
  test it with this sample JSON using `mapping.test` and tell me which fields
  are missing before turning it on."
- "I need a new command `inventory.relabel_bulk`. Follow recipe 17.1 in the
  technical manual, send every movement through `applyMovement`, and add a negative
  permissions test."
