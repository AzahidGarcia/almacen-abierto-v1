<!-- fuente: docs/procesos/reglas-propias.md dbd20e097089 -->
# 自定义规则：调研、差距和现状

[Español](../../procesos/reglas-propias.md) · [English](../../en/procesos/reglas-propias.md) · **简体中文** · [日本語](../../ja/procesos/reglas-propias.md) · [Português](../../pt-BR/procesos/reglas-propias.md) · [Deutsch](../../de/procesos/reglas-propias.md)

模块：自定义规则引擎。项目负责人要求，除了预置规则之外，系统还要“能适应、能灵活支持自定义规则”，
并在手册里说明。他对商业 WMS 最初的不满是：对页面和命令的定制会把流程弄坏。
所以设计追求的是**功能强大但无法弄坏系统**的规则：封闭目录的声明式语言、
生命周期强制要求的模拟、一步就能回退的版本，以及规则关不掉的保护措施。

分支：`ola2-motor`。测试：`apps/server/test/reglas-propias.test.ts`（28 个）。
引擎：`apps/server/src/core/custom-rules.ts`；语言和目录：
`core/custom-rules-schema.ts`；模板：`core/custom-rule-templates.ts`；
命令：`modules/rules.ts`；页面：`apps/web/src/pages/Reglas.tsx`；
手册：`docs/manual-reglas-propias.md`。

本文不重复库位、入库或拣货的调研，而是以它们为基础
（`location-rules.ts` 的核心规则，`putaway.ts`/`putaway-rules.ts` 的上架，
`outbound-core.ts` 的库存分配）。

---

## 1. 流程目录

### 1.1 定义一条自定义规则

**是什么。**系统没有自带、需要组合多种数据的仓库策略：产品数据（类别及其上级类别、品类、分组、
自定义属性、温度、危险性、管控、重量），批次数据（效期、剩余天数），库位数据（库区、用途、物理类型、
巷道、层、内容、同一货架上方和下方有什么），货主、客户、订单、数量、时间和星期，以及执行人。

**谁。**仓库主管或质量主管提出；系统管理员（或实施人员）配置；主管查看。

**现场常见的变体**（按规则应该在流程的哪个环节起作用来分组，因为规则放错了地方，
要么不起作用，要么碍事）：
- *存放时的隔离与相容性*：化学品绝不放在食品上方或旁边（有毒物品存储的卫生规范）；
  湿货和干货分开；过敏原分开；易碎品不放地面；不同货主不共用一个货位；
  一个拣货面上不同 SKU 的数量有上限。
- *系统指引上架*：重物放低层（人体工效），快销品靠近月台，某些商品不放高层，
  某个货主优先用某个库区。
- *周转与库存分配*：对某个客户用 FEFO 加交货时的最短剩余效期（连锁零售的合同要求：
  批次到货时必须还剩 N 天），优先拣货位而不是储备位，排除某个库区。
- *流程校验*：收冷藏品时必须录入温度，拣管控品时双重核对，大额或非工作时间的调整需要审批，
  给某个客户包装时必须录入某项数据。
- *任务分配*：紧急客户优先，管控品任务只给某个角色，任务派到某个作业区。

**配置什么。**挂接点、条件（全部 / 任一 / 非，可嵌套）、每个挂接点的封闭动作目录、
范围（组织、仓库、货主、库区）、优先级，以及规则出错时的行为（忽略或停止）。

**异常。**
- 字段不存在、拼写错误或在该挂接点不存在；运算符不适用于该类型；值的格式不对
  （日期、列表、数字）；动作属于别的挂接点；消息里引用了不存在的字段：
  保存时拒绝，并给出问题列表。
- 规则过大或嵌套过深（出于失误或滥用）：上限是 16 KB、6 层、60 个条件和 10 个动作。
- 想塞进代码或正则表达式（`regex`、函数）：语言里没有这些；严格的模式会拒绝。
- 范围超出自己的权限（只管一个仓库的人想建整个组织的规则）：拒绝。

### 1.2 启用前测试和模拟

**是什么。**在规则真正在现场起作用之前，知道它会影响谁。

**谁。**配置规则的人和审批规则的人。

**变体。**手写的用例（字段值）；按挂接点取的真实样本：最近进入库位的流水、该流程最近的命令、
最近的收货（有无该规则时的上架建议）、未完成的订单（有无该规则时的库存分配）
和未完成的任务（它会给任务设的优先级、角色或作业区）。此外还有*测试中*状态：
规则在真实作业中运行，但只提示它本来会做什么，并记入它的日志。

**异常。**
- 即使库存分配会预留库存，模拟也不能写入任何东西：全部在一个会回滚的 *savepoint* 里运行
  （和 `wave.preview` 一样）；测试时比较了前后的库存分配和事件数量。
- 样本数据用的是库位的*当前*内容（不是历史内容）：结果的备注里会说明。
- 测试中的规则即使会阻止，也不会停下工作：只提示。

### 1.3 启用、暂停、归档

**是什么。**生命周期：草稿 → 测试中 → 生效 → 暂停 → 归档（也可以从归档回到草稿）。

**谁。**系统管理员；启用会阻止、要求审批或要求录入数据的规则，需要另一个人审批
（可以用 `rules.activation_requires_approval` 调整）。

**异常。**
- 无效的转换（归档 → 生效）：拒绝并给出提示。
- 启用的人不能批准自己的申请。
- 紧急情况：`rules.enabled = false` 一次关掉组织里所有的自定义规则，不必逐条去改。

### 1.4 带着规则做现场作业

**是什么。**规则生效时，操作人员看到什么。

**变体和异常。**
- *阻止*：清楚的提示，附规则编码（“……（规则 SEG-QUIM）”）；
  给集成用的稳定错误码 `rule_blocked`。
- *提醒*：工作继续；命令结果里带 `ruleWarnings`，页面把它显示为提醒。
- *要求录入数据*（`rule_needs_data`）：RF 终端要求录入该数据并重新提交；
  通过 API 则用 `ruleData` 重新提交。数据不一致（第二次扫错）：阻止并要求重新扫描。
- *要求审批*（`rule_needs_approval`）：在“审批”中为整个命令创建申请；
  批准后按原请求执行（带上额外数据）。在试运行（*dry run*）中不创建申请：只提示。
- *盘点、更正和作废*：任何自定义规则都不能阻止它们（记录实际情况、撤销人为差错必须始终能做）。
- 因为规则把所有库位都排除了而*上架建议找不到位置*：不会建议违反规则的库位；
  按核心的溢出逻辑处理。

### 1.5 修改规则和回到某个版本

**是什么。**每次修改都保存一个带备注和作者的不可更改的新版本；
“恢复到这个版本”会创建一个与所选版本相同的新版本。

**异常。**编辑一条会阻止的生效规则，需要和启用它时一样的审批；
版本不能编辑也不能删除（由数据库保证）。

### 1.6 出错的规则

**是什么。**评估时出错（代码规则本身有错、超时、代码返回了无效动作）。

**异常。**带原因记入规则的日志；按它的设置，要么忽略（工作继续），
要么停止并提示“无法评估……请找人检查这条规则”。每个挂接点的最长时间：`rules.eval_budget_ms`。

### 1.7 代码规则（给程序员）

**是什么。**用于语言做不到的事（计数、求和、比较字段）。在本地层用 `registerCodeRule` 注册，
使用同样的挂接点、动作和保护措施。真实示例：每个拣货库位最多两个不同的 SKU
（`src/local/ejemplo-regla.ts`）。

---

## 2. 参考的公开资料

只用来理解流程和风险；没有照抄任何内容。

1. Oracle Warehouse Management, *Rules Engine*（公开的实施指南）：规则类型（上架、拣货、任务类型、标签）、限制、排序条件、策略、权重或优先级，以及用真实数据量测试的建议。https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210921.htm
2. Washington Administrative Code 246-215-07200（食品法规）：有毒物质要与食品分开，并且**不得存放在**食品**上方**。这是模板“食品上方的化学品”的依据。https://lawfilesext.leg.wa.gov/law/WAC/WAC%20246%20%20TITLE/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-07200.htm
3. Racklify, *How to check minimum remaining shelf life at retail delivery*：交货时的最短剩余效期作为买方要求（例如“收货时 90 天”），以及按余量选择批次。这是“FEFO 加最短天数的客户”的依据。https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
4. Minnesota Board of Pharmacy，药品拣货和补货时扫描条码的指南（在两个或更多环节扫描，高风险品独立双重核对）。这是“管控品双重扫码”的依据。https://mn.gov/boards/assets/Guidance%20Concerning%20the%20Use%20of%20Medication%20Bar%20Code%20Scanning%20During%20Stocking%20of%20Automated%20Drug%20Distribution%20Systems%20in%20Hospitals_tcm21-308316.pdf
5. *A JSON DSL doesn't make your rules no-code*（DEV Community）：JSON 规则语言需要模式、按目录校验字段、封闭运算符的求值器（绝不用 `eval`）、版本、权限和经过测试的回退。它指导了保存时的校验。https://dev.to/snehasishkonger/a-json-dsl-doesnt-make-your-rules-no-code-it-just-moves-the-code-into-json-1fb5
6. json-logic-engine（GitHub）：用封闭运算符写 JSON 逻辑规则的参考；借鉴了思路，没有用它的格式。https://github.com/json-logic/json-logic-engine
7. SCMR, *Can AI help simplify put-away rule configuration in WMS?*：上架规则的配置是实施中最费钱的部分之一。https://www.scmr.com/article/can-ai-help-simplify-put-away-rule-configuration-in-wms/Artificial_Intelligence

---

## 3. 差距矩阵

“之前”的状态对照基础分支（`fase-9`，28560e6）。证据：`test/reglas-propias.test.ts` 里的测试，另有说明的除外。
引号里是测试名称，保留西班牙语原文，方便搜索。

| 流程 / 异常 | 之前 | 之后 | 证据 |
|---|---|---|---|
| 无需编程的规则（封闭目录的 JSON） | 缺失 | 满足 | `rule.create`；"rechaza campos que no existen…" |
| 保存时校验，给出说明 | 缺失 | 满足 | "el comando rule.create explica los problemas…" |
| 没有用户代码或正则；大小和嵌套有上限 | 缺失 | 满足 | "rechaza código, expresiones y reglas demasiado grandes" |
| 挂接点：进入库位的流水（阻止 / 提醒 / 审批 / 录入数据） | 缺失 | 满足 | "bloquea químico arriba de alimentos…"、"prioridad y conflictos" |
| 以库位内容和上下层作为条件 | 缺失 | 满足 | `location.contents.*`、`location.below/above.classes` |
| 上级类别也算（ALIM-SEC 属于 ALIM） | 缺失 | 满足 | "húmedos y secos no comparten ubicación" |
| 挂接点：上架建议（优先 / 排除） | 缺失（只有库区和 ABC 设置） | 满足 | "lo pesado se sugiere abajo…" |
| 上架会避开流水规则会阻止的库位 | 缺失 | 满足 | 同一个测试（NO-ESA） |
| 规则排除了所有位置：不建议违反规则的库位 | 缺失 | 满足 | 同一个测试（`toBeNull`） |
| 挂接点：按客户的库存分配顺序（周转、最短天数、优先/排除） | 部分（按货主/商品的设置，不能按客户） | 满足 | "cliente con FEFO y 60 días mínimos" |
| 挂接点：收货时的校验 | 缺失 | 满足 | "al recibir refrigerado exige la temperatura" |
| 挂接点：调整时的校验（审批） | 部分（核心的固定阈值） | 满足 | "la regla propia pide aprobación aunque el núcleo no la pida" |
| 挂接点：拣货（双重扫码）、包装（关箱时录入数据）、发运（按客户阻止） | 缺失 | 满足 | "doble escaneo al surtir, dato al cerrar caja y bloqueo al embarcar" |
| 要求额外数据 / 第二次扫码；数据不一致 | 缺失 | 满足 | "pide un dato extra (segundo escaneo)…"、"la API responde qué dato falta" |
| 规则要求的审批，批准后执行 | 缺失 | 满足 | "la regla propia pide aprobación…" |
| 挂接点：任务分配（优先级、角色、作业区） | 缺失 | 满足 | "cambia la prioridad y reserva para un rol" |
| task.next / task.claim 遵守预留的角色 | 缺失 | 满足 | 同一个测试 |
| 用手写用例模拟 | 缺失 | 满足 | "un caso escrito a mano y los últimos movimientos" |
| 用真实数据（流水、命令、收货、订单、任务）模拟且不写入 | 缺失 | 满足 | 同一个测试和 "cliente con FEFO…"（统计库存分配） |
| 测试中状态（只提示并记录） | 缺失 | 满足 | "en prueba solo advierte…" |
| 不可更改的版本，一步回退 | 缺失 | 满足 | "cada cambio es una versión…" |
| 启用会阻止的规则需要审批（可调整） | 缺失 | 满足 | "activar una regla que bloquea pide aprobación…" |
| 无效的转换 | 缺失 | 满足 | "archivada no puede pasar a activa" |
| 明确的优先级，“允许”作为例外，最严重的胜出 | 缺失 | 满足 | "la de menor número va primero…" |
| 出错的规则：忽略或停止 | 缺失 | 满足 | "una regla de código que falla…" |
| 最长评估时间 | 缺失 | 满足 | "respeta el tiempo máximo de evaluación" |
| 拒绝代码返回的无效动作 | 缺失 | 满足 | "lo que devuelve una regla de código pasa por el catálogo" |
| 盘点和更正永远不被阻止 | n/a | 满足 | 隔离测试中的 `movement.correct` |
| 按组织隔离和创建人的范围 | 部分（核心） | 满足 | "permisos, alcance y aislamiento por organización" |
| 按仓库（以及货主、库区）的范围 | 缺失 | 满足 | "una regla con alcance de almacén no toca otro almacén" |
| 总开关 | 缺失 | 满足 | "el interruptor general apaga todas las reglas" |
| 什么都不删除（规则、版本、日志） | n/a | 满足 | `protect_table` + 触发器；DELETE/UPDATE 测试 |
| 本地层的 TypeScript 规则，带示例和测试 | 部分（只有命令的 `extend`） | 满足 | "ejemplo: máximo 2 artículos distintos…" |
| 常用模板 | 缺失 | 满足（11 个） | "todas las plantillas producen reglas válidas" |
| 页面：列表、引导式编辑器、高级 JSON、模拟、历史、启用/暂停 | 缺失 | 满足 | `apps/web/src/pages/Reglas.tsx`，路由 `/reglas` |
| RF：要求录入规则的数据并重新提交 | 缺失 | 满足（没有 e2e 测试） | `apps/web/src/rf/RfRunner.tsx` |
| 带各行业示例的手册 | 缺失 | 满足（文字；截图待补） | `docs/manual-reglas-propias.md` |

---

## 4. 设计要点

- **语言。**`{ when?, then[] }`；叶子 `{ field, op, value }`；分组 `all` / `any` / `not`。
  字段来自一个目录，带类型和所在的挂接点；动态字段只允许已知前缀加简单名称
  （`item.attr.x`、`location.attr.x`、`input.x`、`data.x`）。运算符是封闭的；
  求值只是比较，绝不是代码。
- **惰性事实。**每个字段只有在某条规则用到时才查询，每次评估查一次。生效的规则每个事务读取一次。
- **组合。**按优先级升序；严重程度 阻止 > 审批 > 录入数据 > 提醒；`allow` 会截断后面的规则；
  测试中的规则只提示。
- **模拟。**`AsyncLocalStorage` 只在这次调用里加入或去掉候选规则（用于上架和库存分配），
  再用一个 savepoint 撤销全部；在模拟和只读事务中不写日志。
- **审批。**要求审批的规则会抛出 `RuleApprovalNeeded`；总线在一个新事务里创建申请，
  `approval.decide` 带着 `approvalId`（规则会放行）和 `ruleData` 执行。

### 在共享文件里加的代码行（供集成参考）

- `core/inventory.ts`（`applyMovement`），在 `assertDestinationAllows` 之后：
  `await applyLocationRules(ctx, { type, itemId, ownerId, lotId, qty, toLocationId, fromLocationId, status, warehouseId });` + 对应的 import。
- `core/putaway.ts`（`suggestPutaway`，`firstAllowed` 的第一行）：
  `rows = await rankPutawayCandidates(db, orgId, { warehouseId, itemId, ownerId, lotId, qty, status }, rows);` + import。
- `core/putaway-rules.ts`（`searchZones`）：`const list = [...rows];` 改成了
  `const list = await rankPutawayCandidates(db, null, { warehouseId, itemId, lotId, qty }, [...rows]);` + import。
- `modules/outbound-core.ts`（`allocateOrder`），在 `const portions = …` 之前：
  `candidates.splice(0, candidates.length, ...(await applyAllocationRules(ctx, { orderId, warehouseId, ownerId, itemId, qty }, candidates)));` + import。
- `core/bus.ts`：`ExecuteOptions.ruleData`；`ctx.ruleData`；在 `runLayers` 之后，
  `applyTaskAssignRules(ctx)`，并把 `ruleWarnings` 放进结果；在 `execute` 中，
  `RuleApprovalNeeded` → `requestRuleApproval`（新的私有方法）。
- `core/types.ts`：`CommandContext.ruleData?`。
- `http/app.ts`：`/api/commands/:name` 的请求体接受 `ruleData`（用 `sanitizeRuleData` 清理）。
- `modules/security.ts`（`approval.decide`）：读取 `impact`，并在执行已批准的操作时传入 `ruleData`。
- `modules/tasks.ts`（`task.next`）：可选输入 `workZone`，并按 `payload.requiredRole` / `payload.workZone` 过滤。
- `modules/index.ts`：在 `coreModules` 末尾加 `registerRules`。
- Web：`App.tsx`（路由 `/reglas` 和菜单项）、`lib/api.ts`（`ruleData`）、
  `components/ui.tsx`（把 `ruleWarnings` 显示为提醒）、
  `rf/RfRunner.tsx`（要求录入数据的页面）、e2e `pantallas.spec.ts`。
- 迁移 `120_reglas_propias.sql`（表 `custom_rule`、`custom_rule_version`、`custom_rule_event`；索引 `task_created`）。

---

## 5. 留待下一轮（实话实说）

- **品类和分组。**这一轮的“规则”模块正在为它们建模；这里 `item.family` 和 `item.groups`
  读取的是商品的 `family`/`groups` 属性。集成时，最好改为读取那个模块创建的表（改一下 `Facts.get`）。
- 各行业的**手册截图**：文字和 JSON 都有了；还缺图片（等演示数据带上示例规则后，用 `apps/e2e` 生成）。
  这里没有运行 Playwright（没有安装浏览器，而且 e2e 的数据库和端口是共用的）。
- **模拟中的历史事实**：用的是库位的当前内容，而不是流水发生那天的内容。
- **更多字段**：库位的自由尺寸、每层总重量、月台预约时段、收货时的承运商、LPN 和容器类型。
  在目录和 `Facts.get` 里添加即可。
- **引导式编辑器**只有一层（“全部”或“任一”）；嵌套的要在高级模式里写。
- **按流程的挂钩**：包装和发运的校验用的是通用挂钩（命令的输入）；还需要开放容器自己的字段
  （封箱重量、箱型）和装车单的字段（车牌、封签）。
- **分配任务时的角色**：`task.assign` 会检查角色；`task.next` 会过滤；还需要在“任务”和“人效管理”页面上体现这种预留。
- **日志**：被阻止的操作的事件会随操作一起回滚（命令失败记录会保留，带提示和规则编码）；
  如果想按规则统计阻止次数，需要在事务之外写入。
