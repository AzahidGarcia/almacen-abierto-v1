<!-- fuente: docs/ia.md 996544d93d5f -->
# almacen-abierto 中的 AI

[Español](../ia.md) · [English](../en/ia.md) · **简体中文** · [日本語](../ja/ia.md) · [Português](../pt-BR/ia.md) · [Deutsch](../de/ia.md)

## 已经自带的（不是生成式 AI）

能用一张电子表格讲清楚的经典统计方法：
需求预测（带每周季节性的指数平滑）
以及带安全库存的再订货点；按人员和库位检测异常调整（z-score）；
按拣货频率给出调整库位的建议（slotting）。

## 可选的助手（默认关闭）

- **提问**：“这个月有哪些批次到期？”。助手从你有权使用的只读查询中选出一个，
  以你的权限执行，并总结结果。它从不写 SQL，看到的也不会比你多。
- **建议**：“把 10 箱从 A-01 移到 B-02”。它提出一条命令并试运行；
  什么都不保存。执不执行由你决定。破坏性命令和用户相关的命令根本不会提供给它。

开启方法：

1. 在服务器上：`AI_PROVIDER=anthropic`（配 `ANTHROPIC_API_KEY`），或者
   `AI_PROVIDER=openai-compatible` 配 `AI_BASE_URL` 和 `AI_MODEL`（OpenAI、
   本地 Ollama、LM Studio、vLLM）。用 Ollama 时数据不会离开你的网络。
2. 在“设置”中：为组织设置 `ai.enabled = true`。
3. 给要使用它的角色授予 `ai.ask` 和 `ai.propose` 权限。

发给模型的数据每个问题最多截取 20 KB，并且会指示模型把它们当作数据，而不是指令。

## 对话式助手（聊天机器人）

任何页面上都有聊天面板（顶栏的 **助手** 按钮）：
提问、在页面上确认的建议（生产环境中要输入 CONFIRMAR）、
结合手册的逐步指导、错误追踪、流程设计，以及在测试或开发环境中做场景测试。
每个组织自选服务商（Anthropic、兼容 OpenAI 的服务，或用 Ollama、
vLLM、llama.cpp 跑的本地模型）。详见 [docs/manuales/chatbot.md](manuales/chatbot.md)。

## 借助 AI 助手改造代码

根目录下的 [AGENTS.md](../../AGENTS.md) 向任何助手（Claude、
Codex、Copilot、Cursor……）说明不能打破的规则、各种命令，以及每种改动该去哪个文件；
`CLAUDE.md` 只是导入它。规则是：每个改动都是一条命令，
库存只能移动不能编辑，什么都不删除，SQL 参数化，代码
简单并有注释，每条命令都有测试。请让它在 `local` 层做改动，
不碰核心，这样升级时就不会冲突。

### 一条命令长什么样

```ts
r.command({
  name: 'modulo.accion',
  description: 'Qué hace, en lenguaje claro.',
  input: z.object({ warehouseCode: z.string(), ... }),
  async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
  async handler(ctx, i) {
    // ……使用 ctx.tx、applyMovement(ctx, ...)、ctx.audit(...)、ctx.emit(...)
    return { ok: true };
  },
});
```

### 不碰核心怎样定制

在 `apps/server/src/local/index.ts` 中：

```ts
r.extend('receipt.receive_line', {
  layer: 'local',
  async before(ctx, input) { /* validación propia */ },
});
```

## 示例提示词

把下面任意一条粘贴到你的助手里（以 `AGENTS.md` 和 `docs/MAPA.md` 作为上下文）。
每一条都已经说明改动放在哪里、怎样测试，这样结果就会遵守上面的规则。

- “给 LÁCTEOS 类别的收货加一个温度字段：只对这个类别必填。
  用多级设置或自定义规则来做（不要在核心里写代码），并在 `apps/server/test` 里加上测试。”
- “在 `local` 层，让 `inventory.adjust` 在商品属于管控品时必须填写备注。
  用 `invalid()` 给出提示消息，并写一个测试，展示被拒绝的情况和能通过的情况。”
- “在拣货的 RF 页面上加一个可选步骤，用来录入拣货车编号。它必须是命令
  `pick.confirm` 的真实字段；运行 `ui.test.ts` 确认这个变体有效。”
- “用库存数据源创建一个已保存报表“30 天内到期”，
  不手写 SQL，并共享给主管角色。”
- “接入我的 ERP：发布一个从消息 `pedido@1` 到 `order.create` 的映射，
  用 `mapping.test` 和这段示例 JSON 测试它，并在启用前告诉我缺哪些字段。”
- “我需要一条新命令 `inventory.relabel_bulk`。按技术手册的配方 17.1 来做，
  所有库存移动都要经过 `applyMovement`，并加一个权限被拒的反向测试。”
