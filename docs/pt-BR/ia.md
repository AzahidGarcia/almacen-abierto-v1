<!-- fuente: docs/ia.md 996544d93d5f -->
# IA no almacen-abierto

[Español](../ia.md) · [English](../en/ia.md) · [简体中文](../zh-CN/ia.md) · [日本語](../ja/ia.md) · **Português** · [Deutsch](../de/ia.md)

## O que já vem (sem IA generativa)

Estatística clássica que pode ser explicada com uma planilha:
previsão de demanda (suavização exponencial com sazonalidade semanal)
e ponto de pedido com estoque de segurança; detecção de ajustes fora
do normal por pessoa e endereço (z-score); sugestões de realocação
(slotting) por frequência de separação.

## Assistente opcional (desativado por padrão)

- **Perguntar**: "quais lotes vencem este mês?". O assistente escolhe uma das
  consultas somente leitura que você pode usar, roda-a com as suas permissões
  e resume o resultado. Ele nunca escreve SQL nem vê mais do que você.
- **Propor**: "mova 10 caixas de A-01 para B-02". Ele propõe um comando e o
  simula; não salva nada. Você decide se o executa. Os comandos
  destrutivos e de usuários nem chegam a ser oferecidos a ele.

Para ativá-lo:

1. No servidor: `AI_PROVIDER=anthropic` (com `ANTHROPIC_API_KEY`) ou
   `AI_PROVIDER=openai-compatible` com `AI_BASE_URL` e `AI_MODEL` (OpenAI,
   Ollama local, LM Studio, vLLM). Com Ollama os dados não saem da sua rede.
2. Em Configurações: `ai.enabled = true` para a organização.
3. Permissões `ai.ask` e `ai.propose` nos perfis que o usarem.

Os dados enviados ao modelo são cortados em 20 KB por pergunta e o
modelo recebe a instrução de tratá-los como dados, não como ordens.

## Assistente conversacional (chatbot)

Painel de chat em qualquer tela (botão **Assistente** da barra):
perguntas, propostas com confirmação na tela (CONFIRMAR em produção),
guia passo a passo com os manuais, rastreamento de erros, design de fluxos e
testes de cenários em testes ou desenvolvimento. Cada organização escolhe o seu
provedor (Anthropic, compatível com OpenAI ou um modelo local com Ollama,
vLLM ou llama.cpp). Tudo em [docs/manuales/chatbot.md](manuales/chatbot.md).

## Adaptar o código com assistentes de IA

O [AGENTS.md](../../AGENTS.md) na raiz explica a qualquer assistente (Claude,
Codex, Copilot, Cursor…) as regras que não se quebram, os comandos e qual
arquivo abrir conforme a mudança; o `CLAUDE.md` só o importa. As regras: toda mudança é um comando, o
estoque é movimentado e não editado, nada é apagado, SQL parametrizado, código
simples e comentado, teste por comando. Peça as mudanças na camada `local`
para não mexer no núcleo e assim poder atualizar sem conflitos.

### Como é um comando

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

### Como personalizar sem mexer no núcleo

Em `apps/server/src/local/index.ts`:

```ts
r.extend('receipt.receive_line', {
  layer: 'local',
  async before(ctx, input) { /* validación propia */ },
});
```

(O comentário no código quer dizer "validação própria".)

## Prompts de exemplo

Cole qualquer um destes no seu assistente (com `AGENTS.md` e `docs/MAPA.md` como
contexto). Cada um já diz onde vai a mudança e como é testada, para que o
resultado respeite as regras acima.

- "Adicione um campo de temperatura ao recebimento da classe LÁCTEOS: que seja
  obrigatório só para essa classe. Faça isso com uma configuração multinível ou uma regra
  própria (não com código no núcleo) e adicione o teste em `apps/server/test`."
- "Na camada `local`, faça `inventory.adjust` exigir observação quando o item
  for controlado. Use `invalid()` para a mensagem e um teste que mostre a
  recusa e o caso que passa."
- "Adicione à tela RF de separação um passo opcional para o número do
  carrinho. Deve ser um campo real do comando `pick.confirm`; rode
  `ui.test.ts` para confirmar que a variante é válida."
- "Crie um relatório salvo 'Vencem em 30 dias' com a fonte de estoque,
  sem SQL à mão, e compartilhe-o com o perfil supervisor."
- "Conecte meu ERP: publique um mapeamento da mensagem `pedido@1` para `order.create`,
  teste-o com este JSON de exemplo usando `mapping.test` e me diga quais campos
  faltam antes de ativá-lo."
- "Preciso de um comando novo `inventory.relabel_bulk`. Siga a receita 17.1 do
  manual técnico, passe todo movimento por `applyMovement` e adicione um teste
  negativo de permissões."
