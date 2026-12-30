<!-- fuente: docs/procesos/inventario.md 2912454442be -->
# 库存管控：盘点、调整、状态、冻结、调拨和补货

[Español](../../procesos/inventario.md) · [English](../../en/procesos/inventario.md) · **简体中文** · [日本語](../../ja/procesos/inventario.md) · [Português](../../pt-BR/procesos/inventario.md) · [Deutsch](../../de/procesos/inventario.md)

本文介绍一个真实仓库需要的库存管控流程、现场出问题时它们怎样表现，以及 almacen-abierto 覆盖了哪些。
它是从实施经验出发写的：要紧的不是一切顺利的路径，而是盘点对不上、货车到货不全、
或者有人录错时会发生什么。

贯穿整个模块的原则：**人为差错可以改正，不会变成缺货，并且全程留痕**。什么都不删除；
而是用一条关联到原流水的流水冲回，或者解冻、关闭、归档。

## 1. 流程目录

### 1.1 全盘（年终或库区盘点）

- **是什么：**在停止作业的情况下，盘点一个仓库或部分库区的所有库位。
- **谁：**主管负责准备和结束；作业人员盘点；大的差异由另一个人审批。
- **变体：**整个仓库或按库区；盲盘（通常做法）或显示数量。
- **步骤：**完成或取消未完成的工作（拣货、上架、补货）→ 冻结库位 →
  盘点（包括空库位）→ 对差异复盘 → 应用或驳回差异 → 结束并解除冻结。
- **异常：**
  - 要冻结的库位上还有未完成的工作 → 没有明确确认就不冻结。
  - 有人试图在被冻结的库位上移库、收货或拣货 → 数据库会阻止，并给出清楚的提示
    （只有这次盘点自己的调整能通过）。
  - 两次全盘覆盖同样的库位 → 不允许。
  - 结束时还有没盘的库位 → 除非确认，否则拒绝结束；没盘的库位会列在审计记录里。
  - 还有没决定的差异 → 不能结束。
  - 盘点推迟 → 取消：取消任务，丢弃未应用的差异，并解除冻结。
- **配置：**库区、盲盘/显示数量、复盘容差和审批阈值（见 1.6）。

### 1.2 按 ABC 计划的循环盘点

- **是什么：**按商品的类别以不同频率盘点：A 类（高周转）更频繁，C 类更少。
- **谁：**主管制定计划；系统生成当天的盘点；作业人员盘点。
- **变体：**按库位、库区、商品或类别；每天库位数上限。
- **异常：**
  - 计划定义有误（A 类比 B 类频率低）→ 拒绝。
  - 同一天生成两次 → 不会重复。
  - 到期的比每天的能力多 → 取上限；其余的仍然是到期状态，以后再进来。
  - 从没盘过的商品 → 立即安排。
- **配置：**每类的天数、计算 ABC 的时间窗口、每天最多库位数、盲盘。

### 1.3 由事件触发的盘点

- **事件：**拣货时库位为空、余额为零、余额低于最低库存、拣货差异（缺货）、调拨多出，以及主管要求。
- **异常：**这个库位已经有一个未完成的盘点 → 不会重复；该事件在这个仓库或库区是关闭的 → 不创建；
  零散的盘点（拣货缺货时产生的那种）会挂到当天的事件计划下，以便能够登记。
- **配置：**在组织、仓库或库区上启用哪些事件。

### 1.4 盲盘或显示数量的盘点，以及复盘

- 盲盘：盘点人看不到系统里的数量（避免“为了对上而盘”）。
- 显示数量：用于核对时更快；结果会返回系统数量和差异。
- **复盘：**如果差异超过容差（件数或金额），就要求**由另一个人**做盲复盘。
  如果复盘后仍有差异，就交给主管决定。
- **异常：**第一次盘的人想复盘 → 拒绝（可配置）；有批次管理的商品没按批次盘 → 拒绝；
  出现系统不知道的批次 → 登记下来。

### 1.5 库存准确率（IRA）

- **按行的 IRA：**准确的行（在 % 容差内）除以盘点的行。
- **件数和金额的准确率：**1 − Σ|差异| / Σ 系统数量。
- 可以按仓库、库区或盘点人，在选定的期间内统计。每次盘点只计最终结果
  （要求复盘的第一次尝试不会算两次）。

### 1.6 按数量和金额审批差异与调整

- **第 1 级：**如果差异超过件数或金额（单位成本 × 件数）的阈值，由另一个有该命令权限的人审批。
- **第 2 级：**超过第二个阈值时，审批人还需要 `approval.high_value` 权限（例如经理）。
  如果没有这个权限的人审批了，什么都不会执行，申请仍然待处理。
- **驳回：**差异被丢弃（系统数量不变），附上备注，可以同时要求复盘。
- **配置（多级设置）：**单位成本（商品、类别、货主），两级的件数和金额阈值（组织、仓库、类别、商品）。

### 1.7 库存调整及其冲回

- **原因目录**按组织或按仓库设置（仓库的会替代组织的）：每个原因都说明它的类别
  （损耗、破损、盘盈、人为差错、盘点差异、作业），只能加、只能减还是都可以，以及是否总是需要审批。
- **异常：**用出库原因做加数 → 拒绝；仓库要求用目录时用了目录之外的原因 → 拒绝；
  只有自由文本没有类别 → 要求填写类别。
- **冲回做错的调整：**`movement.correct` 冲回原流水（也可以同时登记正确的那条）。
  调整报表会把这一对标出来，**不计入净损耗**，这样一次录入错误就不会显示成缺货。

### 1.8 库存状态

- 状态：可用、隔离、破损、冻结、**检验中**。
- 原地改变状态，带原因，留痕。恢复为可用要由冻结它的人以外的**另一个人**来做（可配置）。

### 1.9 冻结

- 按批次、商品（可以限定某个货主的）、货主或库位，在一个仓库或所有仓库中冻结。
- 被冻结的库存**不会分配给订单，也不会作为补货来源**，包括冻结之后才到的货
  （规则写在数据库里：`wms.stock_on_hold`）。
- **异常：**冻结已经分配出去的库存 → 提示有多少、在哪里（不会自动取消分配）；
  重复冻结 → 拒绝；由冻结人自己解冻 → 拒绝（四眼原则，数据库里也有这条规则）。
- `lot.hold` / `lot.release` 是批次类型的冻结。

### 1.10 仓库间调拨

- **流程：**调拨单 → 从来源仓库发到来源仓库的**在途**库位（每张调拨单一个 LPN，在库存里可见）
  → 目标仓库按调拨单收货 → 关闭并说明差异。
- **异常：**
  - 发货前就收货，或发货数量超过该行 → 拒绝。
  - 到货少了：关闭时说明为**在途丢失**（损耗，按金额审批）或**退回来源仓库**（回到来源仓库的某个库位）。
  - 到货破损 → 以破损状态进入目标仓库，并记录在该行上。
  - 到货多了 → 作为盘盈进入目标仓库，记录在该行上，并**要求盘点来源库位**
    （几乎总是那边录错了）。
  - 到了一个调拨单里没有的商品 → 拒绝，并提示把它登记为盘盈。
  - 取消已经发出的调拨 → 不行；要说明原因后关闭。
- **谁：**来源仓库发货；目标仓库在 RF 上收货（“接收调拨”）；主管关闭。

### 1.11 管理性变更

- **更换货主（3PL）：**把库存从一个客户转给另一个客户而不移动实物；总是需要审批；
  要求该商品存在于新货主的商品目录中；保留批次和效期。
- **批次属性：**更正效期或生产日期，审计记录里有改前/改后；有效期管控的商品不能没有日期；
  生产日期不能晚于效期。
- **LPN：**重新贴标（新条码，内容不变）、拆分（包括把散货码成托盘）、
  合并（有已分配的件数时不行）。
- **合并库位：**建议同一商品、批次和货主的半空存储库位，并生成在 RF 上确认的移库任务。

### 1.12 拣货库位补货

- **最低/最高库存**（原本就有），有两处改进：库位为空时任务会标为**紧急**；
  设了**整箱**时，数量按箱取整。
- **按需紧急补货：**对一个库位使用 `replenish.urgent`（例如拣货后变空时）；
  它会提高已在途补货的优先级，而不是重复生成。
- **异常：**没有有库存的来源 → 上报并发出事件 `replenish.no_source`；确认时来源里没有预期的数量
  （`replenish.short`）→ 移动现有的数量，要求盘点来源，并寻找另一个来源；
  被冻结的、正在盘点的和被盘点冻结的库存都不能作为来源。

## 2. 参考的公开资料

只用来理解流程；没有照抄文字、页面或代码。

1. NetSuite, *Using inventory control software for cycle counting*：ABC 频率、事件触发的盘点
   （低于阈值、拣货缺货）和 IRA 公式。https://www.netsuite.com/portal/resource/articles/inventory-management/using-inventory-control-software-for-cycle-counting.shtml
2. Infor WMS, *Using inventory holds*：按库位冻结及其对库存分配的影响。
   https://docs.infor.com/wms/2026.x/en-us/wmsolh/xgr1612893982995.html
3. Infor, *Transfer exception receipts*：调拨收货时的短少、多出和破损。
   https://docs.infor.com/sxe/2021.x/en-us/sxolh/fcx1503926159209.html
4. SAP Help, *Stock transfer between plants in two steps*：出库和入库之间可见的在途库存。
   https://help.sap.com/doc/0065bd534f22b44ce10000000a174cb4/2.6/en-US/c1d5bb53707db44ce10000000a174cb4.html
5. Microsoft Learn, *Perform quarantine management*：因质量问题锁定的库存及其放行。
   https://learn.microsoft.com/en-us/training/modules/configure-work-quality-control-dyn365-supply-chain-mgmt/6-quarantine
6. Microsoft Learn, *Replenishment overview*：最低/最高库存、按波次需求、即时补货和补货单位。
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/replenishment
7. AccountingTools, *Inventory count procedure*：准备工作、冻结移动、盘点小组和对账。
   https://www.accountingtools.com/articles/inventory-count-procedure

## 3. 差距矩阵

**之前**的状态对照基础分支（commit 4703d90），**之后**是本模块完成后。测试在
`apps/server/test/inventario.test.ts`（另有说明的除外）。引号里是测试名称，保留西班牙语原文，方便搜索。

| 流程 / 异常 | 之前 | 之后 | 证据 |
|---|---|---|---|
| 按库位、库区、商品、ABC 的循环盘点 | 满足 | 满足 | `count.plan_create`；counts.test |
| 盲盘 | 满足 | 满足 | counts.test |
| 显示数量的盘点 | 部分（只在结束时） | 满足（盘点前和结束时） | `view.count_task`，测试 "cantidad a la vista" |
| 超过件数容差时复盘 | 满足 | 满足 | counts.test |
| 按金额容差复盘 | 缺失 | 满足 | `count.recount_tolerance_value` |
| 由**另一个人**复盘 | 缺失 | 满足（可配置） | counts.test，测试 "reconteo por la misma persona" |
| 带频率和日历的 ABC 计划 | 缺失 | 满足 | `count.program_set`、`count.program_generate`、`view.count_calendar` |
| 同一天生成两次 | — | 不会重复 | 测试 "programa" |
| 每天库位数上限 | 缺失 | 满足 | 测试 "programa" |
| 停止作业的全盘 | 缺失 | 满足 | `count.physical_start`，触发器 `count_freeze` |
| 在冻结库位上移库/调整 | 缺失（以前没有冻结） | 在数据库中被阻止 | 测试 "inventario físico" |
| 有未完成工作时冻结 | — | 除非确认，否则拒绝 | 测试 "inventario físico" |
| 有未盘库位或未决差异时结束 | 缺失 | 拒绝 / 需确认 | `count.plan_close` |
| 取消盘点并解除冻结 | 缺失 | 满足 | `count.plan_cancel` |
| 事件触发的盘点（拣货时为空、余额为零、低于最低库存） | 缺失 | 满足 | `count.trigger`、`count.scan_triggers` |
| 由拣货缺货产生的盘点（没有计划） | **失败**：无法登记（必须有计划） | 满足 | 测试 "conteo suelto" |
| 通过配置关闭事件 | — | 满足 | `count.event_triggers` |
| 按数量审批差异 | 满足（整个计划合计） | 满足（按行或合计） | 带 `resultIds` 的 `count.apply_variances` |
| 按金额审批 | 缺失 | 满足 | 测试 "valor del ajuste" |
| 第 2 级审批（`approval.high_value`） | 缺失 | 满足 | 调整和盘点中的第 2 级测试 |
| 驳回差异（同时复盘） | 缺失 | 满足 | `count.reject_variances` |
| 按库区和人员、按件数和金额的 IRA | 部分（全局 KPI） | 满足 | `view.count_accuracy` |
| 按层级的原因目录 | 缺失（自由文本） | 满足 | `inventory.reason_set`、`view.adjust_reasons` |
| 带方向和强制审批的原因 | 缺失 | 满足 | 测试 "motivo" |
| 按仓库强制使用目录 | 缺失 | 满足 | `inventory.require_reason_catalog` |
| 冲回做错的调整，不计入净损耗 | 部分（能冲回，但报表会计入） | 满足 | `view.adjustments`（`netByCategory`） |
| “检验中”状态 | 缺失 | 满足 | 迁移 070，状态测试 |
| 由另一个人解除锁定状态 | 缺失 | 满足（可配置） | 状态测试 |
| 按批次冻结 | 部分（没有四眼原则） | 满足 | `lot.hold` / `lot.release` |
| 按商品、货主、库位冻结 | 缺失 | 满足 | `inventory.hold_place` |
| 冻结的库存永远不分配（包括之后才到的） | 部分（只有批次） | 满足 | 测试 "retenido por artículo" |
| 冻结的库存不作为补货来源 | 部分（只有批次） | 满足 | `replenish.ts` |
| 冻结已分配库存时提示 | 缺失 | 满足 | 测试 "retención por lote" |
| 调拨：调拨单、发货、在途可见 | 缺失 | 满足 | `inventory.transfer_*`，测试 "traspasos" |
| 调拨：短少（经审批的丢失 / 退回来源） | 缺失 | 满足 | 测试 "traspasos" |
| 调拨：破损、多出、不属于本单的商品 | 缺失 | 满足 | 测试 "traspasos" |
| 调拨：多出时要求盘点来源 | 缺失 | 满足 | 测试 "traspasos" |
| 经审批的货主变更 | 缺失 | 满足 | `inventory.owner_change` |
| 留痕的效期更正 | 缺失 | 满足 | `inventory.lot_update` |
| LPN 重新贴标、拆分（码盘）、合并 | 缺失 | 满足 | `inventory.lpn_*` |
| 合并半空的库位 | 缺失 | 满足 | `view.consolidation`、`inventory.consolidation_task` |
| 最低/最高库存补货 | 满足 | 满足 | counts.test |
| 紧急补货（库位为空 / 按需） | 缺失 | 满足 | `replenish.urgent`，优先级 5 |
| 整箱补货 | 缺失 | 满足 | `case_qty` |
| 没有来源的补货 | 缺失（不提示） | 满足（列表 + 事件） | `noSource`、`replenish.no_source` |
| 确认时来源无库存 | 缺失 | 满足 | `replenish.short` |
| 主管页面 | 缺失 | 满足 | `/control`（`Control.tsx`） |
| RF：盘点 / 复盘 | 满足 / 部分 | 满足（显示原因、复盘，非盲盘时显示系统数量） | `RfRunner.tsx` |
| RF：接收调拨 | 缺失 | 满足 | `ui.ts` 中的 `transfer_receive` 流程 |
| RF：补货时来源无库存 | 缺失 | 满足 | `RfRunner.tsx` 中的按钮 |

## 4. 新增配置（多级设置）

| 设置 | 默认值 | 层级 |
|---|---|---|
| `inventory.unit_cost` | 0 | 组织、货主、类别、商品 |
| `inventory.adjust_approval_threshold_value` | 10,000 | 组织、仓库、类别、商品 |
| `inventory.high_approval_threshold_units` / `_value` | 500 / 100,000 | 组织、仓库、类别、商品 |
| `inventory.require_reason_catalog` | 否 | 组织、仓库 |
| `inventory.release_requires_other_person` | 是 | 组织、仓库 |
| `count.recount_by_other_person` | 是 | 组织、仓库、库区 |
| `count.recount_tolerance_value` | 0（关闭） | 组织、仓库、类别、商品 |
| `count.event_triggers` | 除手动外全部 | 组织、仓库、库区 |
| `count.accuracy_tolerance_pct` | 0 | 组织、仓库、类别、商品 |

## 5. 留待下一轮（实话实说）

- **实时自动触发：**事件盘点由 `count.trigger`（谁都可以调用）或扫描 `count.scan_triggers` 创建；
  还需要把它做成队列里的定期任务，并在 `pick.confirm` 拣空库位时调用（outbound.ts 属于另一个模块）。
- **从拣货发起紧急补货：**`replenish.urgent` 已经有了，但 `pick.confirm` 拣空库位时还不会自动调用它。
  还缺**按波次需求**、按整箱的补货（目前波次用现有的库存；最低/最高库存不看已下发的需求）。
- **盘点带序列号、LPN 或非可用状态的余额：**`count.submit` 只比较没有序列号和 LPN 的可用库存。
  全盘不会调整隔离、破损或带 LPN 的托盘。
- **冻结与库存分配：**全盘未结束、而该库位已经盘过时，库存分配可能会在那里预留
  （预留不是流水）；拣货会失败，直到全盘结束。最好在 `allocateOrder` 中排除冻结计划里的库位。
- **对已分配库存的冻结：**会提示，但没有批量取消分配的命令。
- **任务列表里的“由另一个人复盘”：**登记时会校验；但 `view.my_tasks`（tasks.ts）仍会把复盘任务显示给第一次盘点的人。
- **单位成本：**以多级设置 `inventory.unit_cost` 的形式存在。如果商品目录以后加了成本字段，最好优先从那里读取。
- **权限：**作业人员可以接收调拨和上报来源无库存；码盘和拆分 LPN 留给主管。
  `approval.high_value` 权限除了管理员（`*`）之外不在任何基础角色里；需要授予合适的人。
- **重新贴标后的 LPN 标签：**更换条码不会打印新标签。
