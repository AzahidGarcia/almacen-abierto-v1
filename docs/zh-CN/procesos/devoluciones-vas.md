<!-- fuente: docs/procesos/devoluciones-vas.md d00f342acdf8 -->
# 退货、增值服务（VAS）、组套和 3PL 计费

[Español](../../procesos/devoluciones-vas.md) · [English](../../en/procesos/devoluciones-vas.md) · **简体中文** · [日本語](../../ja/procesos/devoluciones-vas.md) · [Português](../../pt-BR/procesos/devoluciones-vas.md) · [Deutsch](../../de/procesos/devoluciones-vas.md)

almacen-abierto 的“vas”模块。本文描述现场实际运作的流程，包括例外、由谁来做、配置什么；然后是这项工作之前系统有什么、现在有什么、还缺什么。

基于实施经验和文末列出的公开资料从零写成。没有复制任何供应商的文字、页面或代码。

---

## 1. 流程目录

### 1.1 客户退货（RMA）

一次退货有三个环节，几乎总是在不同的日子、由不同的人完成：有人**批准**，有人**接收**，有人**检验并决定**。把三者合并成一次录入的 WMS（之前就是这样）会迫使开箱的人决定这件货在财务上的去向，而且留不下“批准了什么”与“到了什么”之间的对照记录。

| 步骤 | 角色 | 发生什么 | 命令 |
|---|---|---|---|
| 批准 | 客服或主管 | 用原订单、商品、数量、原因和有效期创建 RMA。批准的数量不能超过已发运的数量（再减去其他 RMA 已批准的）。批准的序列号必须是在该订单里发出去的。 | `rma.create` |
| 延期 | 主管 | 客户晚了，就带原因延长有效期（记入审计）。 | `rma.extend` |
| 接收 | 退货操作员（RF） | 扫描退货台和 RMA，然后逐件扫描：商品、数量、批次、效期、序列号以及到货状况（状况良好、已拆开、破损）。进入隔离区等待检验。 | `rma.receive_open`、`rma.receive_line`、`rma.receive_close` |
| 检验并决定 | 质检员（RF 或电脑端） | 按件或按数量：重新上架为可用、翻新（生成增值服务任务）、退供应商、销毁或留在隔离区。 | `rma.inspect` |
| 关闭 | 自动或主管 | 批准的货全部到齐并检验完时自动关闭；客户没有全部寄回时手工关闭。有未检验的货时不能关闭。发出 `rma.closed`，附按商品的结果。 | `rma.close`、`rma.cancel` |
| 退款 | WMS 之外 | 销售或 ERP 根据事件 `rma.closed` 退款、补发或拒绝。WMS 不处理客户的钱。 | 事件 |

**变体**

- *需要检验*（医药、电子产品、3PL）：全部进入隔离区。
- *不需要检验*（便利店、基础款服装）：状况良好的直接回到可用并生成上架任务；破损、过期或序列号不明的，即使门店不做检验，也照样送去检验。
- *没有 RMA*（没有单据就到的快递包裹）：拒收；如果仓库允许，就创建一个“盲” RMA，它不会自动关闭，由主管复核。
- *没有原订单*（柜台退货、寄售）：只有设置允许时才行。

**现场例外及系统的处理**

| 例外 | 系统行为 | 测试 |
|---|---|---|
| 到货时没有 RMA | 拒收并给出明确提示；开启 `returns.allow_without_rma` 时创建盲 RMA，明细行记为 `SIN_RMA`。 | `returns.test.ts` › sin RMA se rechaza… |
| 商品不在 RMA 上 | 拒收：“把它分开放，请对方更正 RMA”。 | › recibe lo autorizado… |
| 数量超过批准数量 | 拒收，并说明还剩多少待收。 | › recibe lo autorizado… |
| 批准的数量超过已发运数量，或商品不在原订单里 | 创建 RMA 时拒绝。 | › se autoriza contra el pedido original… |
| 订单尚未发运 | 不批准退货。 | › no autoriza devolver un pedido que no se ha embarcado |
| 超过退货期限 | RMA 需要另一个人审批（不直接拒绝：保修和大客户属于业务决策）。 | › fuera de plazo necesita la aprobación… |
| RMA 已过期（货物到晚了） | 拒收；由主管用 `rma.extend` 延期。 | › una RMA cerrada o vencida no recibe más |
| RMA 已关闭或已取消 | 拒收。 | › una RMA cerrada o vencida… |
| 序列号不是从本仓库发出的、是在另一个订单里发出的，或者已经退回过 | 拒收；或者在 `returns.unknown_serial_action = quarantine` 时带标记入库，且不能再变回可用。 | › una serie que no salió de este almacén… |
| 过期批次 | 带 `expired` 标记入库；不能重新上架；退供应商或销毁。 | › un lote vencido entra marcado… |
| 被冻结的批次（召回） | 带标记入库；冻结期间不能重新上架。 | （规则在 `rma.inspect` 里） |
| 破损件 | 以 `damaged` 入库；不能重新上架；翻新、退回或销毁。 | › reacomodar regresa a disponible… una pieza dañada no |
| 包装已拆开 | 是否重新上架取决于 `returns.restock_opened`（医药和食品要关闭）。 | （规则在 `rma.inspect` 里） |
| 检验数量超过待检数量 | 拒绝。 | › reacomodar… Solo quedan 1 |
| 有未检验的货时关闭 | 拒绝。 | › no se cierra una RMA con piezas sin inspeccionar… |
| 取消一个已收到货的 RMA | 拒绝：只能关闭，不能取消。 | › una RMA con mercancía recibida no se cancela |
| 接收或检验时录错 | 用 `movement.correct` 更正（反向流水，类别为人为错误）。什么都不删除。 | （已有命令） |

（测试名保留西班牙语原文，方便在代码里搜索。）

### 1.2 销毁（scrap）

因销毁而出库在会计上是一笔损失，在医药和食品行业还是受监管的行为。所以：**始终**需要另一个人审批，**始终**需要证据（方式、见证人和记录单号、照片或销毁方出具的证明），而且绝不能从“可用”直接销毁（先标为破损，这样账上才能说明它为什么出库）。

| 步骤 | 角色 | 命令 |
|---|---|---|
| 销毁一件退回的货 | 质检员申请，主管审批 | `rma.inspect`，带 `disposition: destroy` |
| 销毁任何来源的破损、隔离或冻结库存 | 主管申请，另一个人审批 | `disposal.create` |
| 查询 | 审计 | `view.disposals` |

已测试的例外：没有证据时即使已批准也不执行；申请人不能审批；从可用状态销毁会被拒绝；操作员没有这个权限；证据记录不可修改（`returns.test.ts` › destruir…）。

### 1.3 退供应商（RTV）

| 步骤 | 角色 | 发生什么 | 命令 |
|---|---|---|---|
| 创建 | 采购或主管 | 供应商、供应商的授权号、原因和明细行。如果当前隔离/破损/冻结的库存不够，会提醒（不拦截）。 | `rtv.create` |
| 拣货 | 操作员 | 从隔离、破损或冻结的库位拣到发运台。**保持原状态**：绝不会变成可用，也不会和可售库存混在一起。 | `rtv.pick` |
| 更正拣货 | 主管 | 把已拣的货送回一个状态相同的库位。 | `rtv.unpick` |
| 发运 | 发运组 | 出库（流水 `rtv`）并发出 `rtv.shipped`，让采购去申请贷项通知单。 | `rtv.ship` |
| 取消 | 主管 | 如果已经拣货，必须指定送回哪里。 | `rtv.cancel` |

已测试的例外（`returns.test.ts` › devolución a proveedor）：从可用库存拣货会被拒绝；什么都没拣就发运；未经授权的部分发运；更正拣货；再次发运已发运的 RTV；做到一半取消时按原状态送回。

### 1.4 组套：组装与拆解

| 步骤 | 角色 | 发生什么 | 命令 |
|---|---|---|---|
| 物料清单 | 产品工程或 3PL | 每个组套的组件和数量。每次修改都生成一个新版本；已创建的工单沿用自己的版本。拒绝组套包含自身、组件重复和循环。 | `kit.bom_set` |
| 组装或拆解工单 | 主管 | 组套、数量和工位。组装时检查可用库存（不算冻结的批次），并列出缺货。 | `kit.order_create` |
| 组套备料 | 操作员（RF） | 从组件的库位送到工位；在那里被**冻结**，任何订单都拿不走。拒绝冻结批次、不属于该组套的组件和多送的数量。 | `kit.stage` |
| 更正 | 操作员 | 把组件从工位放回可用。 | `kit.unstage` |
| 组装 | 操作员（RF） | 先检查是否全部够用（不会只消耗一部分）；然后每个组件/批次一条 `kit_consume` 流水，组套一条 `kit_produce`。 | `kit.build` |
| 拆解 | 操作员 | 消耗组套并产出组件（受批次管控的组件要填批次）。 | `kit.unbuild` |
| 做到一半取消 | 主管 | 已组装的保留；留在工位上的回到可用。 | `kit.order_cancel` |

已测试的例外（`vas.test.ts` › armado de kits）：创建时缺货（附清单）、备料时批次被冻结、不属于该组套的组件、多送、组装时工位缺料（什么都不消耗）、送到工位后批次被冻结、做到一半取消、已完成的工单不能再操作、没有批次的拆解。

### 1.5 订单上的增值服务

贴标、重新贴标、礼品包装、简单组装。发生在**拣货和包装之间**。典型风险是订单包装好发走了，却没做客户付了钱的服务。

| 步骤 | 角色 | 命令 |
|---|---|---|
| 给订单或订单行添加指令 | 客服 / 主管 | `vas.instruction_add` |
| 客户每次都要的服务 | 按货主配置（`vas.order_defaults`） | `vas.apply_defaults`（关箱时也会自动执行） |
| 做这项工作 | 增值服务操作员 | `vas.task_start`、`vas.task_complete` |
| 取消（客户撤掉了） | 主管 | `vas.task_cancel` |
| 翻新退货 | 增值服务操作员；决定重新上架（合格可用）或报废（破损） | `vas.task_complete`，带 `outcome` |

已测试的例外（`vas.test.ts` › VAS en pedidos）：对未拣货的部分加增值服务会被拒绝；有待完成的增值服务时不能关箱（会说是哪一项以及进度）；客户的默认增值服务自动添加并会拦截；取消需要主管权限；不能给已包装或已发运的订单添加增值服务；翻新任务不能取消（必须带结果完成，这样那件货才不会一直被冻结）。

### 1.6 按事件的 3PL 计费

在已有项目（收货件数、上架件数、拣货件数、发运订单、包装箱数、仓储件·天、退货件数）之外：

| 计费项 | 怎么计数 |
|---|---|
| `receive_pallet` | 每收一个托盘（LPN）。 |
| `receive_case` | 收货件数 ÷ 该商品最小箱的换算系数（向上取整）。商品没有箱规格时不适用。 |
| `pick_line` | 已发运订单中每一个已拣的订单行。 |
| `vas_task` / `vas_unit` | 每完成一个增值服务任务 / 每处理一件。 |
| `kit_unit` | 每组装一个组套（拆解不算组装）。 |
| `rma_received` | 每个收到货的 RMA（退货处理）。 |
| `rtv_order` | 每发运一单退供应商。 |
| `disposal_unit` | 每销毁一件。 |

费率按货主设置并带生效期（`billing.rate_set`）；同一项作业绝不会收两次费。测试：`vas.test.ts` › cobro 3PL por evento。

---

## 2. 配置（多级）

| 设置 | 默认值 | 层级 | 用途 |
|---|---|---|---|
| `returns.allow_without_rma` | 否 | 组织、仓库、货主 | 没有批准时作为盲 RMA 接收。 |
| `returns.require_original_order` | 是 | 组织、仓库、货主 | RMA 必须有已发运的订单。 |
| `returns.window_days` | 30（0 = 不限） | 组织、仓库、货主 | 超期需要审批。 |
| `returns.rma_valid_days` | 30 | 组织、仓库、货主 | RMA 等待货物到达的有效期。 |
| `returns.unknown_serial_action` | reject | 组织 … 商品 | 不明序列号：拒收或带标记隔离。 |
| `returns.inspection_required` | 是 | 组织 … 商品 | 不做检验的门店。 |
| `returns.restock_opened` | 是 | 组织 … 商品 | 医药/食品：已拆开的不重新上架。 |
| `kit.allow_create_with_shortage` | 否 | 组织、仓库、货主 | 允许在缺货时创建组装工单（会提醒）。 |
| `vas.order_defaults` | 空 | 组织、仓库、货主 | 客户在所有订单上都要的增值服务。 |

新权限：主管有 `rma.*`、`rtv.*`、`kit.*`、`vas.*`、`disposal.*`；作业角色可以接收和检验退货、RTV 拣货、送去/放回组件、组装和拆解，以及处理增值服务任务。销毁、创建 RMA/RTV/工单以及取消，都属于主管。

## 3. 参考过的公开资料

1. Microsoft Learn，客户退货流程（批准、原因、处置、到货、隔离）：https://learn.microsoft.com/en-us/training/modules/configure-manage-order-cash-dyn365-supply-chain-mgmt/7-customer-returns
2. Infios，WMS 退货处理术语表：https://www.infios.com/en/knowledge-center/glossary/wms-returns-processing
3. Infios，增值服务术语表：https://www.infios.com/en/knowledge-center/glossary/wms-value-added-services
4. Red Stag Fulfillment，退供应商（RTV）流程：https://redstagfulfillment.com/return-to-vendor/
5. Oracle WMS Cloud，组套流程配置（组装工位、工单）：https://docs.oracle.com/en/cloud/saas/warehouse-management/25d/owmol/configure-kitting-process.html
6. Racklify，3PL 计费项（按托盘/箱收货、按行拣货、组套、仓储）：https://racklify.com/encyclopedia/what-is-3pl-pricing-fee-types-how-theyre-calculated-and-common-line-items/

这些资料只用来对照流程和例外目录；设计、命名和文字都是自己的。

## 4. 差距矩阵

“改进前”对照基线分支（`4703d90`）；“改进后”对照本分支。

| 流程 / 例外 | 改进前 | 改进后 | 证据 |
|---|---|---|---|
| 退货批准（RMA） | 缺失 | 满足 | `rma.create`；测试 "se autoriza contra el pedido original" |
| 对照原订单和已发运数量校验 | 缺失（订单号可选，且不校验） | 满足 | 同上 |
| 超期退货 | 缺失 | 满足（审批） | 测试 "fuera de plazo…" |
| 按 RMA 接收 | 部分（`return.receive` 不用 RMA，每条命令一行） | 满足 | `rma.receive_open/line/close`；RF 流程 **接收退货** |
| 没有 RMA 的退货（允许/拒绝） | 缺失（总是接收） | 满足 | 测试 "sin RMA se rechaza…" |
| 商品或数量不符 | 缺失 | 满足 | 测试 "recibe lo autorizado…" |
| 不是从本仓库发出的序列号 | 缺失 | 满足（拒收或隔离） | 测试 "una serie que no salió…" |
| 过期批次 | 缺失 | 满足 | 测试 "un lote vencido…" |
| 破损件 | 部分（破损状态） | 满足（不重新上架） | 测试 "reacomodar… una pieza dañada no" |
| RMA 已关闭 / 已过期 | 缺失 | 满足 | 测试 "una RMA cerrada o vencida…" |
| 按件处置的检验 | 缺失（接收时就决定） | 满足 | `rma.inspect`；页面 **退货**；RF 流程 **退货检验** |
| 重新上架 | 部分 | 满足 | 测试 "reacomodar regresa a disponible…" |
| 翻新（生成增值服务） | 缺失 | 满足 | 测试 "reacondicionar retiene la pieza…" |
| 带审批和证据的销毁 | 缺失 | 满足 | `disposal.create`、`rma.inspect`；销毁测试 |
| 隔离 | 部分 | 满足 | `rma.inspect` |
| 用于退款的结果事件 | 部分（按件的 `return.received`） | 满足（按商品和处置的 `rma.closed`） | 测试 "un lote vencido…" 和 "no se cierra una RMA…" |
| 退供应商（RTV） | 缺失 | 满足 | `rtv.*`；RTV 测试 |
| RTV 拣货不与可用库存混放 | 缺失 | 满足 | 测试 "surte desde retenido o dañado…" |
| RTV 拣货更正 / 做到一半取消 | 缺失 | 满足 | RTV 测试 |
| 带版本的物料清单 | 缺失 | 满足 | `kit.bom_set`；测试 "lista de materiales" |
| 有缺货的组装工单 | 缺失 | 满足 | 测试 "lista los componentes faltantes…" |
| 不可修改的消耗和产出 | 缺失 | 满足 | 测试 "arma: consume componentes…" |
| 组件批次被冻结 | 缺失 | 满足 | 测试 "lleva componentes…" 和 "un lote que se retiene después…" |
| 做到一半取消并退回组件 | 缺失 | 满足 | 测试 "cancelar a medias…" |
| 拆解（dekit） | 缺失 | 满足 | 测试 "desarma un kit…" |
| 订单上的增值服务指令 | 缺失 | 满足 | `vas.instruction_add`；页面 **增值服务** |
| 增值服务拦截包装 | 缺失 | 接上钩子后满足（见 §5） | 测试 "bloquea el cierre de la caja…" |
| 客户的默认增值服务 | 缺失 | 满足 | 测试 "el VAS que el cliente pide siempre…" |
| 按托盘、箱、行、增值服务、组套、RMA、RTV、销毁计费 | 缺失 | 满足 | 测试 "cobra tarimas y cajas recibidas…" |
| 按退货件数、仓储计费 | 满足 | 满足 | （已有） |
| 主管页面 | 缺失 | 满足 | `/devoluciones`、`/trabajo-vas`（已加入 `pantallas.spec.ts`） |
| RF 流程 | 缺失 | 满足 | `return_receive`、`return_inspect`、`kit_stage`、`kit_build`；测试 "cada paso de los flujos nuevos existe…" |

## 5. 留待下一轮（如实说明）

1. **在 `pack.close` 里接上包装拦截。** `outbound.ts` 属于另一个模块。目前把 `vasPackCloseGuard` 注册成一层时拦截才生效（测试就是这么做的）。要固定下来：在 `pack.close` 的 handler 开头加 `await assertVasDoneForContainer(ctx, i.containerId)`，或者在 `modules/index.ts` 里注册 `vas` 之后加 `r.extend('pack.close', vasPackCloseGuard)`。两种只用一种。
2. **默认增值服务添加得太晚。** 它们是通过 `vas.apply_defaults` 或在尝试关箱时才添加的。理想情况是在创建订单或下发波次时添加（在 `order.create`/`wave.release` 里加钩子，属于另一个模块）。
3. **增值服务任务放在自己的表里**（`wms.vas_task`），而不是通用队列 `wms.task`。能用也能拦截，但不会出现在 **任务** 里，也不计入按人的生产率指标。要统一需要扩展 `task.kind` 和 `view.tasks`（属于另一个模块）。
4. **组套：** 创建工单时不预留组件（只检查可用库存）；不生成送往工位的拣货任务（用 `kit.stage` 送）；同一工位上的两张工单共用一个组件的冻结库存；不支持受序列号管控的组套；组套的批次和效期是手工录入的（正确做法是继承其组件中最近的效期）；没有组件→组套的批次谱系。
5. **退货：** 没有原因目录（自由文本），没有 A/B/C 分级，没有“退回客户”的处置（保修被拒），也不生成补发订单（通过事件交给 ERP）。不能从 RF 申请销毁（需要证据）。RTV 不会根据检验结果为“rtv”的货自动生成；要用 `rtv.create` 创建。原来的命令 `return.receive` 仍然存在（属于另一个模块）：最好用 RMA 流程替换它，或者只把它留作“快速退货”。
6. **计费：** `receive_case` 是近似值（没有保存扫描时用的是哪种包装）；没有月度最低消费、按增值服务类型的费率，也没有手工费用。
7. **E2E：** 没有在本地运行 Playwright（它用固定的端口和数据库，与同时运行的其他模块共用）；新路由已经加进 `pantallas.spec.ts`。
