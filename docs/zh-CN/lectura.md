<!-- fuente: docs/lectura.md 0f0fd9ef204f -->
# 快速阅读：读最少的内容就能理解项目

[Español](../lectura.md) · [English](../en/lectura.md) · **简体中文** · [日本語](../ja/lectura.md) · [Português](../pt-BR/lectura.md) · [Deutsch](../de/lectura.md)

这份文档说明 almacen-abierto 是怎样组织的，让新人或 AI 助手
知道它做什么、每样东西在哪里、怎样修改，而不必多读、浪费时间和 token；
还说明这种阅读成本怎样测量，以及 CI 检查什么来防止它走样。

## 先读什么

| 文件 | 给谁看 | 内容 |
|---|---|---|
| [AGENTS.md](../../AGENTS.md) | 写代码的人和所有 AI agent（Codex、Cursor、Copilot……） | 不能打破的规则、关键命令，以及每种改动该去哪个文件。故意写得很短：每个任务都会读它 |
| [CLAUDE.md](../../CLAUDE.md) | Claude Code | 只导入 AGENTS.md（`@AGENTS.md`）；Claude Code 会自动加载它 |
| [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | 所有人 | 一屏内容：按任务从哪里开始、各个包和服务端的文件夹。**自动生成** |
| [llms.txt](../../llms.txt) | AI 助手 | 全部文档的索引，采用 [llmstxt.org](https://llmstxt.org/) 格式：每个文档一行。**自动生成** |
| `apps/*/README.md` | 要改某个包的人 | 每个一屏，章节总是相同：做什么、怎样运行（Cómo correrlo）、入口文件（Archivos de entrada）、测试（Pruebas）、延伸阅读（Leer más） |
| “En una pantalla”（一屏速览） | 打开长文档的人 | 超过 300 行的文档都以一段摘要开头：它是什么，以及直接去哪一节 |

服务端的关键文件开头都有 3 到 6 行注释，
说明这个文件做什么、谁调用它，这样就不用通读全文，也不用去找它在哪里被用到。

## 怎样测量

`pnpm docs:costo`（脚本 `apps/server/src/cli/costo-lectura.ts`）沿着仓库自己的指引，
统计回答六个典型问题需要读多少内容：

| 问题 | 答案在哪里 |
|---|---|
| 一条命令是怎样执行的？ | `apps/server/src/core/bus.ts` |
| 库位在哪里校验？ | `apps/server/src/core/location-rules.ts` 或 `location-safety.ts` |
| 怎样添加一个 RF 流程？ | `apps/server/src/modules/ui.ts`（`BASE_FLOWS`）或技术手册的配方 17.2 |
| 怎样连接一台设备？ | `docs/manuales/equipos/conectar-un-equipo.md` |
| 怎样运行测试？ | 任何说明用哪个变量选择测试数据库的文档（`TEST_ADMIN_DATABASE_URL` 或 `TEST_DATABASE_NAME`） |
| 终端模式是做什么的？ | `apps/terminal/README.md`，或任何文档里专门讲终端模式的一节 |

方法：

1. **指引图。** 仓库里的每个文本文件（`.md`、
   `.txt`、`.ts`、`.tsx`、`.yml` 和 `package.json`）链接到另一个文件
   （`[texto](ruta)`）或写出它的路径（`core/bus.ts`）时，就算指向它。
2. **两种读者。** *agent* 每次都要付自动加载的成本
   （每个任务都完整加载 `CLAUDE.md` 及其导入的内容），然后从那里沿指引走。
   *人* 打开 `README.md`，从上往下读。
3. **两种读法。** *读到指引为止*：每个文件从上往下读，
   只读到通向下一个文件的那一行（带锚点的链接从那个标题开始读）。
   *读整个文件*：路径上的每个文件都完整读一遍，
   就像工具返回整个文件时那样。
4. **最便宜的路径。** 对每个问题都找成本最低的路径
   （Dijkstra）。这是一个下限：它假设读者总能选对链接。
   不知道该往哪走的真实读者会读得更多。
5. **token ≈ 字符数 / 4。** 这是近似值；每个模型的计法不同。
   行数和文件数是精确的。
6. **到达即可。** 当答案是一个代码文件时，到达它就结束搜索
   （读它是工作本身，不是搜索）。当答案是文档里的一段文字时，
   计到回答问题的那一行为止。

问题和答案在脚本里是固定的：不会为了改善某个数字而修改它们，
因为那改变的是测量方式，而不是文档。

## 结果

用同一个脚本在同一个仓库上测量：**之前** 是这个分支的基线
（提交 `42e1d65`，第 8 轮的合并，脚本复制到其上）；
**之后** 是这个分支。要复现：`pnpm docs:costo`（加
`--ruta` 显示每个问题的路径，加 `--json` 输出可供比较的结果）。

agent 的自动加载：之前是 `CLAUDE.md`（87 行，约 939 个 token）；
之后是 `CLAUDE.md` + `AGENTS.md`（54 个长行，约 1,318 个 token）。
它包含在 agent 的每个数字里，所以 agent 那一栏算 2 个文件。

### 读到指引为止（下限）

| 问题 | agent 之前 | agent 之后 | 人 之前 | 人 之后 |
|---|---|---|---|---|
| 一条命令是怎样执行的？ | 1 个文件 · 87 行 · 939 token | 2 个文件 · 54 行 · 1,318 token | 5 个文件 · 125 行 · 1,549 token | 2 个文件 · 20 行 · 352 token |
| 库位在哪里校验？ | 4 个文件 · 127 行 · 1,560 token | 2 个文件 · 54 行 · 1,318 token | 7 个文件 · 126 行 · 1,611 token | 2 个文件 · 30 行 · 515 token |
| 怎样添加一个 RF 流程？ | 6 个文件 · 153 行 · 2,366 token | 2 个文件 · 54 行 · 1,318 token | 6 个文件 · 127 行 · 1,651 token | 2 个文件 · 31 行 · 552 token |
| 怎样连接一台设备？ | 5 个文件 · 135 行 · 1,750 token | 2 个文件 · 54 行 · 1,318 token | 2 个文件 · 90 行 · 1,773 token | 2 个文件 · 32 行 · 590 token |
| 怎样运行测试？ | 1 个文件 · 87 行 · 939 token | 2 个文件 · 54 行 · 1,318 token | 2 个文件 · 49 行 · 816 token | 3 个文件 · 40 行 · 680 token |
| 终端模式是做什么的？ | 6 个文件 · 192 行 · 2,161 token | 2 个文件 · 54 行 · 1,318 token | 8 个文件 · 207 行 · 2,476 token | 2 个文件 · 34 行 · 645 token |
| **token 合计** | 9,715 | 7,908（−19 %） | 9,876 | 3,334（−66 %） |

### 读整个文件

| 问题 | agent 之前 | agent 之后 | 人 之前 | 人 之后 |
|---|---|---|---|---|
| 一条命令是怎样执行的？ | 1 个文件 · 87 行 · 939 token | 2 个文件 · 54 行 · 1,318 token | 1 个文件 · 520 行 · 8,981 token | 1 个文件 · 524 行 · 9,072 token |
| 库位在哪里校验？ | 2 个文件 · 342 行 · 4,406 token | 2 个文件 · 54 行 · 1,318 token | 2 个文件 · 786 行 · 12,435 token | 3 个文件 · 607 行 · 10,121 token |
| 怎样添加一个 RF 流程？ | 4 个文件 · 702 行 · 9,207 token | 2 个文件 · 54 行 · 1,318 token | 1 个文件 · 520 行 · 8,981 token | 1 个文件 · 524 行 · 9,072 token |
| 怎样连接一台设备？ | 6 个文件 · 857 行 · 12,238 token | 2 个文件 · 54 行 · 1,318 token | 2 个文件 · 697 行 · 12,291 token | 2 个文件 · 574 行 · 10,315 token |
| 怎样运行测试？ | 1 个文件 · 87 行 · 939 token | 2 个文件 · 54 行 · 1,318 token | 2 个文件 · 607 行 · 9,920 token | 3 个文件 · 607 行 · 10,121 token |
| 终端模式是做什么的？ | 4 个文件 · 2,852 行 · 35,495 token | 2 个文件 · 54 行 · 1,318 token | 2 个文件 · 1,375 行 · 37,999 token | 2 个文件 · 574 行 · 10,315 token |
| **token 合计** | 63,224 | 7,908（−87 %） | 90,607 | 59,016（−35 %） |

怎么看这些数字：

- **agent。** 之前，除了 `CLAUDE.md` 已经能回答的两个问题之外，
  路径要经过命令地图、旧的技术手册，以及一两本几千行的手册
  （终端模式：读整个文件约 35,000 个 token）。现在 `AGENTS.md`
  在六个问题上都直接指向对应文件。代价是：自动加载增加了约 380 个 token，
  所以原本就便宜的问题现在稍贵一点。
- **人。** README 现在以“En una pantalla”（一屏速览）开头，并在最前面几行就指向
  `AGENTS.md` 和 `MAPA-DEL-REPO.md`。读整个文件时，下限就是 README 本身
  （约 520 行，约 9,000 个 token）：反正通读它的人都要付这个成本。
- **下限。** 之前，最便宜的路径有时是没人会走的那条
  （例如 README → 技术手册的 CI 一节 →
  `ci.yml` → 参考文档 → `bus.ts`）；“之前”的下限是偏乐观的。

## CI 检查什么

`pnpm docs:lectura`（脚本 `apps/server/src/cli/lectura-docs.ts`，规则在
`apps/server/src/docs/lectura.ts`）在
`.github/workflows/ci.yml` 的测试任务里运行，所有分支都跑，以下情况会失败：

- `apps/` 下的某个包没有 `README.md`、超过 80 行、缺少某个章节
  （Cómo correrlo、Archivos de entrada、Pruebas、Leer más），
  或者写了一个不存在的路径；
- 缺少 `AGENTS.md`、它超过 90 行或写了一个不存在的路径；
  `CLAUDE.md` 没有导入 `AGENTS.md`；
- `MAPA-DEL-REPO.md` 或 `llms.txt` 与
  `pnpm docs:generate` 生成的内容不一致，或链接到不存在的文件；
- `apps/server/src/` 或 `docs/` 下新增的文件夹在地图里没有对应的一行；
- `docs/` 中（或 `README.md`）超过 300 行的文档，在前 60 行里没有
  `## En una pantalla`（或 `## Resumen`）。自动生成的参考文档不计。

此外，`pnpm docs:enlaces` 检查
`AGENTS.md`、`CLAUDE.md`、`MAPA-DEL-REPO.md`、`llms.txt` 和各个包的 README 里
链接指向的文件和锚点，`pnpm docs:check`（在 `main` 上）要求生成的内容是最新的。

## 怎样维护

- **`apps/` 下的新包：** 写一个一屏的 `README.md`，包含那四个章节。
  第一段就是出现在地图和 `llms.txt` 里的那一行。
- **`apps/server/src/` 或 `docs/` 下的新文件夹：** 在
  `apps/server/src/docs/lectura.ts` 的 `CARPETAS_SERVIDOR` 或 `CARPETAS_DOCS` 里加一行。
- **超过 300 行的文档：** 在标题正下方加 `## En una pantalla`，
  包含 `- **Qué es:**`（这句话就是它在 `llms.txt` 里的那一行）和
  `- **Ve directo a:**`，链接到它的各个章节。
- **项目的新规则：** 写进 `AGENTS.md`，占一行。放不下的话，
  就写进技术手册，再由 AGENTS.md 链接过去。
- 之后：`pnpm docs:generate`（重建地图和 `llms.txt`）、
  `pnpm docs:lectura`，想看效果的话再跑 `pnpm docs:costo`。
