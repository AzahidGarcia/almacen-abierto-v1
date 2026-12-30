# 权限和默认角色

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/security.ts` 中的 `DEFAULT_ROLES` 以及命令注册表），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

权限就是命令或查询的名称（`inventory.move`、`view.inventory`）。角色是一组权限，支持通配符：`*`（全部）和 `modulo.*`（所有以 `modulo.` 开头的）。除权限外，每个用户还有访问范围（能操作哪些仓库和哪些货主）。
下面的角色是新组织自带的；可以在“系统管理 → 角色”中复制和编辑（见[管理手册](../manuales/administracion/estandar.md)）。

## 默认角色

| 角色 | 名称 | 允许的命令 | 允许的查询 | 权限（模式） |
|---|---|---|---|---|
| `admin` | 系统管理 | 310 / 310 | 158 / 158 | `*` |
| `supervisor` | 主管 | 203 / 310 | 152 / 158 | `me.*` `view.*` `asn.*` `receipt.*` `putaway.*` `inventory.*` `movement.*` `lot.*` `count.*` `order.*` `wave.*` `pick.*` `pack.*` `shipment.*` `return.*` `task.*` `approval.decide` `dock.*` `crossdock.*` `load.*` `replenish.*` `import.*` `report.*` `integration.reprocess` `billing.run` `ai.ask` `ai.propose` `yard.*` `labor.*` `rma.*` `rtv.*` `kit.*` `vas.*` `disposal.*` `lpn.*` `pallet.*` `safety_exception.*` `custom_field.set_values` `device.view` `device.resolve` |
| `operator` | 现场作业 | 72 / 310 | 48 / 158 | `me.*` `view.inventory` `view.items` `view.locations` `view.tasks` `view.my_tasks` `view.receipts` `view.asns` `view.orders` `view.order` `view.label` `view.warehouses` `view.lookup` `view.packing_list` `receipt.receive_line` `receipt.open` `receipt.close` `putaway.confirm` `putaway.suggest` `inventory.move` `movement.correct` `pick.confirm` `pick.short` `pick.substitute` `pick.location_empty` `pick.damaged` `pick.from_alternate` `pick.undo` `pack.*` `count.submit` `replenish.confirm` `replenish.short` `task.claim` `task.release` `return.receive` `inventory.transfer_receipt_start` `inventory.transfer_receive` `load.start` `load.scan` `load.unload_container` `view.loads` `view.load` `view.load_documents` `labor.indirect_start` `labor.indirect_stop` `rma.receive_open` `rma.receive_line` `rma.receive_close` `rma.inspect` `view.rmas` `view.rma` `view.return_pending` `rtv.pick` `view.rtvs` `kit.stage` `kit.unstage` `kit.build` `kit.unbuild` `view.work_orders` `view.work_order` `vas.task_start` `vas.task_complete` `view.vas_tasks` `lpn.create` `lpn.nest` `lpn.unnest` `lpn.move` `lpn.build` `lpn.close` `lpn.reopen` `lpn.dismantle` `lpn.empty` `lpn.print` `view.lpn` `view.lpns` `view.lpn_label` `view.pallet_pattern` `view.station_weight` |
| `yard` | 场院（门岗与挪车司机） | 15 / 310 | 17 / 158 | `me.*` `view.yard` `view.yard_equipment` `view.yard_moves` `view.yard_alerts` `view.yard_history` `view.dock_schedule` `yard.check_in` `yard.check_out` `yard.move_claim` `yard.move_confirm` `yard.seal_record` `yard.correct_location` `labor.indirect_start` `labor.indirect_stop` |
| `auditor` | 审计（只读） | 9 / 310 | 139 / 158 | `me.*` `view.*` `audit.verify` `report.*` `ai.ask` |
| `support` | 技术支持 | 8 / 310 | 14 / 158 | `me.*` `support.*` `view.audit` `view.warehouses` |
| `integration` | 集成（外部系统） | 6 / 310 | 5 / 158 | `order.create` `order.cancel` `asn.create` `asn.cancel` `item.create` `view.inventory` `view.orders` `view.order` `view.asns` `view.warehouses` |

## 全部权限

角色列：`admin`, `supervisor`, `operator`, `yard`, `auditor`, `support`, `integration`（“是” = 默认角色拥有）。

### 入库：预约、收货、质检与上架

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `asn.cancel` | 命令 | 取消一张尚未开始收货的预期单据。 | 是 | 是 |  |  |  |  | 是 |
| `asn.close_short` | 命令 | 即使缺货也关闭单据（供应商不会再发）。登记每一项短少并通过事件通知。 | 是 | 是 |  |  |  |  |  |
| `asn.create` | 命令 | 登记预计到货：供应商的到货通知（ASN），或没有 ASN 的采购订单（docKind purchase_order）。 | 是 | 是 |  |  |  |  | 是 |
| `asn.expect_transfer` | 命令 | 登记从其他仓库发来的调拨，以便在这里收货。发运时由调拨流程调用。 | 是 | 是 |  |  |  |  |  |
| `crossdock.direct` | 命令 | 把收到的货直接转到备货区给某个订单：直接完成分配和拣货，可以包装或发运。 (涵盖：`crossdock.direct`, `view.crossdock_opportunities`) | 是 | 是 |  |  |  |  |  |
| `putaway.confirm` | 命令 | 扫描目标库位确认上架。如果不是建议库位，要求说明原因并检查是否合适。 (涵盖：`putaway.confirm`, `putaway.confirm_lpn`, `putaway.pause`, `putaway.report_full`) | 是 | 是 | 是 |  |  |  |  |
| `receipt.close` | 命令 | 结束收货并按单据报告差异。如果全部到齐，关闭单据；如果有短少，单据保持打开，等待下一批送货或按短少关闭（asn.close_short）。 | 是 | 是 | 是 |  |  |  |  |
| `receipt.inspection_decide` | 命令 | 质检对冻结货物的结论：合格、不合格或部分合格。不合格的转为破损或退供应商。 | 是 | 是 |  |  |  |  |  |
| `receipt.open` | 命令 | 在月台开始收货：按 ASN、采购订单、调拨或盲收。检查预约（迟到、提前、无预约）。 | 是 | 是 | 是 |  |  |  |  |
| `receipt.receive_line` | 命令 | 更正收错的一行（数量、商品、批次、效期、序列号）：冲回已收的，如有指定，再收正确的。记为人为错误并记入审计；不删除任何内容。 (涵盖：`receipt.correct_line`, `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse`) | 是 | 是 | 是 |  |  |  |  |
| `receipt.release_putaway` | 命令 | 主管查看上架预览，按需更改目的地，然后下发以便作业。 | 是 | 是 |  |  |  |  |  |
| `receipt.resolve_discrepancy` | 命令 | 把收货差异标为已处理，并记录处理方式（向供应商索赔、重新贴标等）。 | 是 | 是 |  |  |  |  |  |
| `receipt.resolve_unknown` | 命令 | 结束未知商品的调查：识别它（已建档）并送去上架，或退回供应商。 | 是 | 是 |  |  |  |  |  |
| `receipt.return_to_vendor` | 命令 | 把质检不合格的货移出仓库，退还给供应商。 | 是 | 是 |  |  |  |  |  |
| `receipt.void` | 命令 | 作废一张录错的收货单：冲回已收的货（如果还在月台上）并取消其上架任务。需要审批。 | 是 | 是 |  |  |  |  |  |

### 库存：流水、批次、冻结、盘点和补货

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `count.apply_variances` | 命令 | 把计划中已核实的差异作为盘点调整应用（全部或指定的）。按数量或金额需要审批；超过第 2 级时由拥有 approval.high_value 权限的人批准。 | 是 | 是 |  |  |  |  |  |
| `count.physical_start` | 命令 | 对整个仓库或部分库区开始全盘：每个库位（包括空的）一个任务，并冻结这些库位：在结束盘点之前，谁都不能移动那里的库存。 | 是 | 是 |  |  |  |  |  |
| `count.plan_cancel` | 命令 | 取消一个盘点计划：取消其未完成任务，丢弃未应用的差异并解冻。已应用的保留。 | 是 | 是 |  |  |  |  |  |
| `count.plan_close` | 命令 | 关闭盘点计划（如果是全盘则解冻）。要求没有待决定的差异；未盘的库位只有在你确认后才会取消，并列入报告。 | 是 | 是 |  |  |  |  |  |
| `count.plan_create` | 命令 | 创建循环盘点计划（按库位、库区、商品或 ABC 类别），每个要盘的库位一个任务。 | 是 | 是 |  |  |  |  |  |
| `count.program_generate` | 命令 | 生成仓库启用计划的当日盘点：按 ABC 类别已到盘点日期的商品。当天已生成的不会重复。 | 是 | 是 |  |  |  |  |  |
| `count.program_set` | 命令 | 设置仓库的 ABC 循环盘点计划：每个类别隔多少天盘一次，每天最多盘多少个库位。 | 是 | 是 |  |  |  |  |  |
| `count.reject_variances` | 命令 | 驳回差异（系统数量保持不变），例如在别处找到了货物。可选择对这些库位再盘一次。 | 是 | 是 |  |  |  |  |  |
| `count.scan_triggers` | 命令 | 查找最近几小时内需要盘点的事件：拣货后变空或归零的库位、低于最低量的拣货库位，以及拣货缺货的零散盘点。设计为每小时运行一次。 | 是 | 是 |  |  |  |  |  |
| `count.submit` | 命令 | 登记在某库位盘到的数量。如果差异超过容差（数量或金额），会要求由另一个人复盘。在明盘中会返回系统数量。 (涵盖：`count.submit`, `view.count_task`) | 是 | 是 | 是 |  |  |  |  |
| `count.trigger` | 命令 | 由事件触发某库位的盘点（拣货时为空、余额为零、低于下限、拣货差异或按需）。如果那里已有未完成的盘点，不会重复创建。 | 是 | 是 |  |  |  |  |  |
| `inventory.adjust` | 命令 | 因真实的实物差异调整库存（损耗、破损、发现多出）。原因可以从目录中选（目录会说明其类别以及是否需要审批）。录入错误请用 movement.correct。 | 是 | 是 |  |  |  |  |  |
| `inventory.change_status` | 命令 | 原地更改库存状态（可用、隔离、破损、冻结、检验中）并注明原因。改回可用须由封锁者以外的人操作。 | 是 | 是 |  |  |  |  |  |
| `inventory.consolidation_task` | 命令 | 创建用于合并的移库任务（在 RF 上像补货/移库一样扫描目的地确认）。 | 是 | 是 |  |  |  |  |  |
| `inventory.hold_place` | 命令 | 按批次、商品、货主或库位冻结库存（质量问题、卫生召回、与客户有争议）。被冻结的库存不分配给订单，也不用于补货，包括之后到货的。 | 是 | 是 |  |  |  |  |  |
| `inventory.hold_release` | 命令 | 解除一个冻结。须由设置冻结者以外的人解除；审计中记录谁和为什么。 | 是 | 是 |  |  |  |  |  |
| `inventory.load` | 命令 | 导入数据迁移的期初库存（只能在导入批次内）。 | 是 | 是 |  |  |  |  |  |
| `inventory.location_lock` | 命令 | 封锁库位的入库、出库或两者，或将其冻结，并注明原因（损坏、盘点、维护……）。 | 是 | 是 |  |  |  |  |  |
| `inventory.location_unlock` | 命令 | 解除库位封锁并注明原因。如果指定了原因，只解除该原因的封锁。 | 是 | 是 |  |  |  |  |  |
| `inventory.lot_update` | 命令 | 更正批次属性（录错的效期或生产日期）。审计中保留前后值。 | 是 | 是 |  |  |  |  |  |
| `inventory.lpn_merge` | 命令 | 合并两个 LPN 或托盘：第一个的全部内容转到第二个（在第二个所在库位），第一个的标签作废。如果第一个里面有箱子（子 LPN），也一并转过去；为此两者必须在同一库位。 | 是 | 是 |  |  |  |  |  |
| `inventory.lpn_relabel` | 命令 | 更改 LPN 或托盘的标签（编码），例如标签损坏时。内容不移动。如果仓库使用 SSCC，新标签必须是有效的 SSCC；用过的标签不能再用。 | 是 | 是 |  |  |  |  |  |
| `inventory.lpn_split` | 命令 | 拆分 LPN：把某商品的一部分数量转到另一个 LPN（新的或已有的）。不指定来源 LPN 时，用某库位的散货组成一个 LPN（码盘）。已关闭的 LPN 不能拆分：先重新打开。 | 是 | 是 |  |  |  |  |  |
| `inventory.move` | 命令 | 在同一仓库内把库存从一个库位移到另一个库位。 | 是 | 是 | 是 |  |  |  |  |
| `inventory.owner_change` | 命令 | 把库存从一个客户转给另一个客户（例如 3PL 客户之间的买卖），不做实物移动。始终需要他人审批。 | 是 | 是 |  |  |  |  |  |
| `inventory.publish_snapshot` | 命令 | 按商品发布可用库存（事件 inventory.snapshot；在 X12 中为 846）。 | 是 | 是 |  |  |  |  |  |
| `inventory.reason_set` | 命令 | 新增或修改调整原因：其类别（损耗、破损、盘盈、人为错误）、方向以及是否需要审批。不指定仓库时适用于整个组织；指定仓库时只在该仓库替代。 | 是 | 是 |  |  |  |  |  |
| `inventory.transfer_cancel` | 命令 | 取消一个尚未发出的调拨。 | 是 | 是 |  |  |  |  |  |
| `inventory.transfer_close` | 命令 | 关闭一个调拨。仍在途中的要说明：在途丢失（记为损耗）或退回来源。短少较多需要审批。多收和破损列在汇总里。 | 是 | 是 |  |  |  |  |  |
| `inventory.transfer_create` | 命令 | 在组织的两个仓库之间创建调拨单。 | 是 | 是 |  |  |  |  |  |
| `inventory.transfer_receipt_start` | 命令 | 在目标仓库开始接收调拨（RF 页面：扫描调拨单号）。 | 是 | 是 | 是 |  |  |  |  |
| `inventory.transfer_receive` | 命令 | 在目的地按调拨单收货：到货从在途转入指定库位，状态为完好或破损。如果到货多于发出，超出部分作为多收（盘盈）入库，并在关闭时说明。 | 是 | 是 | 是 |  |  |  |  |
| `inventory.transfer_ship` | 命令 | 发出调拨的行：库存从来源库位出库，以调拨单号记为在途。 | 是 | 是 |  |  |  |  |  |
| `lot.hold` | 命令 | 冻结一个批次（例如卫生召回）：不再分配给订单。这是批次类型的冻结。 | 是 | 是 |  |  |  |  |  |
| `lot.release` | 命令 | 解冻一个被冻结的批次（其所有生效的冻结）。须由冻结者以外的人解冻。 | 是 | 是 |  |  |  |  |  |
| `lpn.build` | 命令 | 用某个库位的散货码一个托盘（或箱子）：新建 LPN 或使用空的 LPN，放入数量，并按限制检查商品的 TI×HI 方案、高度和重量。数量按所扫条码的单位（扫的是箱码，就是箱数）。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.close` | 命令 | 关闭（缠膜）一个 LPN：不能再放入或取出任何东西，但可以整体移动。托盘会按托盘类型和仓库限制检查高度（实测或按层数计算）和重量（过磅或计算），以及 TI×HI 方案和堆码；箱子检查重量和体积。根据 pallet.limit_check 拦截或只提醒。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.create` | 命令 | 在某库位登记一个空 LPN（托盘、箱子、周转箱、笼车或集装箱），使用扫描的标签或新标签（仓库使用 SSCC 时为 SSCC）。可选择放进另一个 LPN（箱子放到其托盘上）。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.dismantle` | 命令 | 拆解一个 LPN：里面的东西（箱子或子 LPN）变成独立的 LPN，它自己的库存散放在同一库位，标签作废。有部分已预留给订单时不能拆。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.empty` | 命令 | 清空一个 LPN：其库存变为散件（留在同一库位或移到其他库位），容器清空后可再用（周转箱或笼车），或作废其标签。如果里面还有其他 LPN，请先拆开。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.epc_set` | 命令 | 写入 LPN 的 EPC（RFID 标签），以便通过 RFID 读取识别整托和整箱。EPC 留空 = 删除。 | 是 | 是 |  |  |  |  |  |
| `lpn.move` | 命令 | 移动整个 LPN 及其里面的所有东西：扫一次就移动整棵树，并为每笔余额记一条库存流水，保证账实相符。如果有部分已为订单预留，则不能移动。如果它在另一个 LPN 里面，就移动外层的那个（或提示先取出来）。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.nest` | 命令 | 把一个 LPN 放进另一个 LPN（箱子放上托盘，托盘装进集装箱）。会检查循环嵌套、尺寸、库位、状态和混放。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.print` | 命令 | 在已登记的打印机上打印 LPN 标签（条码；适用时为带 SSCC 的 GS1-128）。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.reopen` | 命令 | 重新打开已关闭的 LPN 以更正其内容。已发运或已作废的 LPN 不能重新打开。 | 是 | 是 | 是 |  |  |  |  |
| `lpn.unnest` | 命令 | 把一个 LPN 从容纳它的 LPN 中取出（把箱子从托盘上卸下）。它留在同一库位成为散件。外层的 LPN 不能处于关闭状态。 | 是 | 是 | 是 |  |  |  |  |
| `movement.correct` | 命令 | 更正录入错误：冲回原流水，如有指定，再登记正确的。按人为错误报告，不算缺货。超出更正时间窗或超过阈值时需要审批。 | 是 | 是 | 是 |  |  |  |  |
| `replenish.confirm` | 命令 | 扫描目的地确认补货（或移库）任务。 | 是 | 是 | 是 |  |  |  |  |
| `replenish.generate` | 命令 | 检查低于下限的拣货库位，并从存储区创建补货任务。已空的库位以紧急任务下发。会提示没有补货来源的库位。 | 是 | 是 |  |  |  |  |  |
| `replenish.rule_set` | 命令 | 设置某商品在拣货库位的最低量、最高量和（可选）每箱数量。 | 是 | 是 |  |  |  |  |  |
| `replenish.short` | 命令 | 上报补货来源库位没有预期的货：移动实际有的，关闭任务，请求盘点来源库位，并为缺少的部分寻找其他来源。 | 是 | 是 | 是 |  |  |  |  |
| `replenish.urgent` | 命令 | 拣货库位的紧急补货（例如拣货时变空）：即使没低于下限也补到上限，任务以高优先级下发。 | 是 | 是 |  |  |  |  |  |

### 现场任务

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `task.assign` | 命令 | 把任务分配给某个人。 | 是 | 是 |  |  |  |  |  |
| `task.cancel` | 命令 | 取消一个未完成任务（不移动库存）。 | 是 | 是 |  |  |  |  |  |
| `task.claim` | 命令 | 你领取了一个任务：已分配给你。 (涵盖：`task.claim`, `task.next`) | 是 | 是 | 是 |  |  |  |  |
| `task.release` | 命令 | 你释放一个任务，让其他人领取。 | 是 | 是 | 是 |  |  |  |  |

### 出库：订单、波次、拣货、包装和发运

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `label.print` | 命令 | 在已登记的打印机上打印箱标签。 | 是 |  |  |  |  |  |  |
| `order.allocate` | 命令 | 按配置的策略为订单预留库存。 | 是 | 是 |  |  |  |  |  |
| `order.cancel` | 命令 | 取消一个未发运的订单：释放预留和任务；已拣的货用重新上架任务放回原库位。 | 是 | 是 |  |  |  |  | 是 |
| `order.create` | 命令 | 客户要求的周转规则和最短剩余效期：自己的策略（FIFO、FEFO、LIFO、FMFO、LOT）、最短剩余天数和最低剩余效期百分比（例如 75 = 产品到货时须剩 3/4 的效期）。留空 = 使用设置。 (涵盖：`customer.rotation_set`, `order.create`) | 是 | 是 |  |  |  |  | 是 |
| `order.customer_policy_set` | 命令 | 设置客户能接受的范围：多拣比例、缺货决策以及是否接受替代品。留空 = 使用通用设置。 | 是 | 是 |  |  |  |  |  |
| `order.release` | 命令 | 不用波次连续下发：按优先级取未完成订单，分配库存并立即创建拣货任务。 | 是 | 是 |  |  |  |  |  |
| `order.resolve_shortage` | 命令 | 处理订单中没分配到库存的行：再尝试分配一次，仍然缺的按决策处理（部分发运、延期交货或取消该行）。 | 是 | 是 |  |  |  |  |  |
| `order.substitute_set` | 命令 | 登记（或归档）某商品允许使用的替代品，可以只限某个客户。 | 是 | 是 |  |  |  |  |  |
| `pack.add` | 命令 | 把扫描的东西装进箱子；检查它属于该订单且已拣货。逐件包装时，每扫一次算一件。 | 是 | 是 | 是 |  |  |  |  |
| `pack.close` | 命令 | 关闭箱子。如果录入了重量，会按设定的容差与预期重量（商品 + 箱子）比较。 | 是 | 是 | 是 |  |  |  |  |
| `pack.finish` | 命令 | 通过盲核完成订单包装：所有已拣货物都必须扫描进已关闭的箱子。缺了或多了会说明是什么。 | 是 | 是 | 是 |  |  |  |  |
| `pack.move` | 命令 | 重新包装：把件从一个箱子移到同一订单的另一个箱子（两个都处于打开状态）。 | 是 | 是 | 是 |  |  |  |  |
| `pack.nest` | 命令 | 把箱子放到一个打开的托盘上（不指定托盘就作为散箱）。会检查哪些能拼在同一托盘（订单、客户和停靠点）、放在第几层、下面的货能否承受堆码，以及重货是否在下面。 | 是 | 是 | 是 |  |  |  |  |
| `pack.open` | 命令 | 打开一个箱子或托盘来包装订单。箱子可以放在同一订单的托盘上。 | 是 | 是 | 是 |  |  |  |  |
| `pack.remove` | 命令 | 从打开的箱子里取出货品（部分拆包）。原来的行在历史中标为作废。 | 是 | 是 | 是 |  |  |  |  |
| `pack.reopen` | 命令 | 重新打开已关闭的箱子或托盘（例如更正内容）。已发运的箱子不能重新打开。 | 是 | 是 | 是 |  |  |  |  |
| `pack.suggest` | 命令 | 建议用目录中的哪些箱型包装订单的已拣货物：按体积、尺寸和重量，不混放不同温度或不兼容的风险类别，单独装箱的单独装，并给出摆放顺序（重下轻上）。不改变任何东西。 | 是 | 是 | 是 |  |  |  |  |
| `pack.unpack` | 命令 | 拆开整个箱子（已打开或已关闭）：内容恢复为已拣未包装，箱子作废。 | 是 | 是 | 是 |  |  |  |  |
| `pick.confirm` | 命令 | 扫描库位和商品确认拣货；货物移到备货区。符合策略时可接受其他批次，容差范围内可接受多拣。 | 是 | 是 | 是 |  |  |  |  |
| `pick.damaged` | 命令 | 库位里的商品破损：将其改为破损状态（原地不动，由质检决定），释放这部分并从其他库存重新分配。 | 是 | 是 | 是 |  |  |  |  |
| `pick.from_alternate` | 命令 | 从与分配库位不同的库位拣货（需填原因）：把预留转到该库位并确认拣货。 | 是 | 是 | 是 |  |  |  |  |
| `pick.location_empty` | 命令 | 拣货员到了发现库位是空的：创建该库位的盘点，把这个任务以及其他指向该库位的任务改从别的库位分配；如果没有了，执行缺货决策。 | 是 | 是 | 是 |  |  |  |  |
| `pick.rotation_override` | 命令 | 给订单行分配一个不按轮换规则的批次（例如客户接受效期较短的批次，或要清出包装破损的批次）。需要原因和 pick.rotation_override 权限；记入日志。不会跳过冻结，也不会跳过最短剩余效期。 | 是 | 是 |  |  |  |  |  |
| `pick.short` | 命令 | 上报拣货缺货：拿走现有的，释放其余部分，请求盘点该库位，寻找其他库位，如果都没有，就执行缺货决策。 | 是 | 是 | 是 |  |  |  |  |
| `pick.substitute` | 命令 | 原商品缺货时拣登记过的替代商品（需货主和客户允许）。原行视为已满足，替代品放在一条关联的新行中。 | 是 | 是 | 是 |  |  |  |  |
| `pick.undo` | 命令 | 撤销拣货（拣货员出错时）：用一条经审计的冲回流水把备货区的数量放回原库位，任务恢复为待处理。 | 是 | 是 | 是 |  |  |  |  |
| `printer.register` | 命令 | 登记一台网络标签打印机（ZPL，端口 9100）。 | 是 |  |  |  |  |  |  |
| `shipment.ship` | 命令 | 发运已拣好的订单：把库存出库，并通过事件通知（例如 EDI 945）。 | 是 | 是 |  |  |  |  |  |
| `wave.cancel` | 命令 | 取消或拆散一个波次：释放预留，取消其待处理任务，已拣的货用重新上架任务放回，订单可以进入其他波次。 | 是 | 是 |  |  |  |  |  |
| `wave.plan` | 命令 | 按条件或波次模板把未完成订单组成一个波次。想先看会出哪些单，用 wave.preview。 | 是 | 是 |  |  |  |  |  |
| `wave.preview` | 命令 | 下发前的波次预览：订单、行、件数、预计缺货和按库区的任务。模拟规划和下发后全部撤销；不改变任何东西。 | 是 | 是 |  |  |  |  |  |
| `wave.release` | 命令 | 下发一个波次：分配库存并按行走顺序创建拣货任务。如果波次要求先补货，会先创建补货任务并等其完成。 | 是 | 是 |  |  |  |  |  |
| `wave.template_set` | 命令 | 创建或更新波次模板：保存的条件（货主、客户、承运商、优先级、天数、截单时间）、方式和备货库位。 | 是 | 是 |  |  |  |  |  |

### 装车

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `load.assign` | 命令 | 把订单分配到装车单的一个停靠点，可按订单号或扫描其中一个容器。一个订单整单装在同一个装车单上。会检查车辆容量。 | 是 | 是 |  |  |  |  |  |
| `load.cancel` | 命令 | 取消一个尚未离开的装车单。其订单和容器可用于其他装车单（仍在备货中）。如果车上已有货，需要审批。 | 是 | 是 |  |  |  |  |  |
| `load.change_dock` | 命令 | 更改装车单的月台（例如货车换了门）。已装的货仍在车上。 | 是 | 是 |  |  |  |  |  |
| `load.change_vehicle` | 命令 | 更改车辆（类型、容量、挂车或车牌）。如果车上已有容器，需要在新车辆上重新扫描。 | 是 | 是 |  |  |  |  |  |
| `load.close` | 命令 | 用封签号关闭装车单。缺容器时不能关闭，除非部分关闭并说明原因、由另一个人批准。 | 是 | 是 |  |  |  |  |  |
| `load.create` | 命令 | 规划一张装车单：承运商、车型及其容量、挂车或车牌、月台、发车时间窗和停靠点。 | 是 | 是 |  |  |  |  |  |
| `load.reopen` | 命令 | 重新打开尚未发车的已关闭装车单。封签视为已破坏（记入历史）。需要原因和审批。 | 是 | 是 |  |  |  |  |  |
| `load.scan` | 命令 | 扫描一个容器（箱子或托盘）装上车。拒绝属于其他装车单、未就绪或重复的容器，并检查停靠点顺序。 | 是 | 是 | 是 |  |  |  |  |
| `load.ship` | 命令 | 发运一个已关闭的装车单：按每个停靠点和货主调用订单发运，并通知各停靠点的明细（EDI 856）。 | 是 | 是 |  |  |  |  |  |
| `load.start` | 命令 | 在扫码枪上开始装车：扫描装车单和所在月台。 | 是 | 是 | 是 |  |  |  |  |
| `load.stop_add` | 命令 | 给装车单添加一个停靠点（送货点）。顺序即送货顺序：1 最先送。 | 是 | 是 |  |  |  |  |  |
| `load.stop_resequence` | 命令 | 更改停靠点的送货顺序。只能在装容器之前，因为它决定哪些货放在最里面。 | 是 | 是 |  |  |  |  |  |
| `load.unassign` | 命令 | 从装车单中移除一个订单（需填原因）。如果已有容器装上车，必须先卸下。 | 是 | 是 |  |  |  |  |  |
| `load.unload_container` | 命令 | 卸下已装上的容器（部分卸货）。记录谁、何时、为什么。 | 是 | 是 | 是 |  |  |  |  |
| `load.update` | 命令 | 更改尚未离开的装车单的承运商、司机、出发时间窗或备注。 | 是 | 是 |  |  |  |  |  |

### 场院与月台

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `dock.schedule` | 命令 | 预约月台。同一月台时间冲突会被拒绝。 | 是 | 是 |  |  |  |  |  |
| `dock.update` | 命令 | 把预约标为已到达、已完成、已取消或未到。 | 是 | 是 |  |  |  |  |  |
| `yard.area_create` | 命令 | 创建场院区域：入口、出口、停车、空车或清洗。 | 是 | 是 |  |  |  |  |  |
| `yard.check_in` | 命令 | 门岗入场：登记车辆、司机、车牌和封签；关联其预约（预约变为进行中）并分配停车位。如果有不符（无预约、时间外、封签不同），按设置转为等待或扣留。 | 是 | 是 |  | 是 |  |  |  |
| `yard.check_out` | 命令 | 经门岗出场。重车只有在装车单已关闭、封签已登记（读到的必须一致）时才能出场；空车无需封签出场。被扣留或预约仍有效时不能出场。 | 是 | 是 |  | 是 |  |  |  |
| `yard.correct_location` | 命令 | 当系统记录的位置不对时（录入错误或移动未登记），更正车辆所在位置。记入日志并注明原因。 | 是 | 是 |  | 是 |  |  |  |
| `yard.door_block` | 命令 | 封闭一个月台门（坡道损坏、清洁、维护）。取消前往该门的移动。 | 是 | 是 |  |  |  |  |  |
| `yard.door_set` | 命令 | 新增或修改月台门：方向（入库、出库或两者）以及是否冷藏。月台门是一个已存在的月台库位。 | 是 | 是 |  |  |  |  |  |
| `yard.door_unblock` | 命令 | 开放一个已封闭的月台门。 | 是 | 是 |  |  |  |  |  |
| `yard.hold` | 命令 | 扣留一辆车（检查、单证、封签可疑）：放行前不能去月台门，也不能出场。 | 是 | 是 |  |  |  |  |  |
| `yard.load_update` | 命令 | 与卡车装车单的关联：装车模块通知装车单号以及它是打开（loading）还是已关闭（closed）。关闭后车辆标为重车。 | 是 | 是 |  |  |  |  |  |
| `yard.mark_no_shows` | 命令 | 把预约时间加上宽限时间已过的待到预约标为“未到”（在每个班次结束时运行，或通过定时任务运行）。 | 是 | 是 |  |  |  |  |  |
| `yard.move_cancel` | 命令 | 取消一个待处理的移动，并释放预留的目的地。 | 是 | 是 |  |  |  |  |  |
| `yard.move_claim` | 命令 | 挪车司机接下一个移动：移动分配给本人，并开始计时。 | 是 | 是 |  | 是 |  |  |  |
| `yard.move_confirm` | 命令 | 挪车司机扫描车辆、取车位置和停放位置来确认一次移动。拒绝被占用或封闭的月台门；目的地与任务不同时要求说明原因。 (涵盖：`yard.move_confirm`, `view.yard_my_moves`) | 是 | 是 |  | 是 |  |  |  |
| `yard.move_release` | 命令 | 挪车司机释放一个移动，让别人来接。 | 是 | 是 |  |  |  |  |  |
| `yard.move_request` | 命令 | 给挪车司机创建任务：把车辆挪到月台门或停车位。toDoorCode="auto" 时会建议合适的空闲月台门（方向、冷藏、预约的门）。 | 是 | 是 |  |  |  |  |  |
| `yard.release` | 命令 | 放行等待中或被扣留的车辆（例如检查封签之后），使其可以去月台门。 | 是 | 是 |  |  |  |  |  |
| `yard.seal_record` | 命令 | 登记封签：verify = 比对读到的和登记的（不一致则冻结）；apply = 装车完成时打新封签；remove = 为卸货而剪断；broken = 到达时已破损（冻结）。 | 是 | 是 |  | 是 |  |  |  |
| `yard.set_load_state` | 命令 | 更改车辆是重车还是空车（例如卸完货时）。 | 是 | 是 |  |  |  |  |  |
| `yard.slot_archive` | 命令 | 归档场院的一个停车位。上面有车辆或有车辆正往那里移动时不能归档。 | 是 | 是 |  |  |  |  |  |
| `yard.slot_create` | 命令 | 在场院某区域创建停车位（一个或多个编码）。停车位不能与仓库库位同名。 | 是 | 是 |  |  |  |  |  |

### 退货、增值服务与组套

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `disposal.create` | 命令 | 销毁破损、隔离或冻结的库存。始终需要另一个人批准，并留下证据（方式、见证人和单号）。 | 是 | 是 |  |  |  |  |  |
| `kit.bom_set` | 命令 | 设置组套的物料清单。如果已有一份，旧的归档，这份作为新版本。 | 是 | 是 |  |  |  |  |  |
| `kit.build` | 命令 | 组装组套：从工作站消耗物料清单上的组件，产出组套。每次消耗和每次产出都是一条不可更改的流水。 | 是 | 是 | 是 |  |  |  |  |
| `kit.order_cancel` | 命令 | 取消一张组套单，即使只做了一半：已组装的保留，留在工作站的组件恢复为可用。 | 是 | 是 |  |  |  |  |  |
| `kit.order_create` | 命令 | 在工作站创建组装单（kit）或拆解单（dekit）。组装时检查组件是否够，并列出缺少的。 | 是 | 是 |  |  |  |  |  |
| `kit.stage` | 命令 | 把组件送到组装工作站。组件被冻结（不分配给订单）。不接受被质检冻结的批次。 | 是 | 是 | 是 |  |  |  |  |
| `kit.unbuild` | 命令 | 拆解组套：从其库位消耗组套，在工作站产出可用的组件。 | 是 | 是 | 是 |  |  |  |  |
| `kit.unstage` | 命令 | 把组套工位上的组件放回某库位，重新变为可用（更正放错或多余的组件）。 | 是 | 是 | 是 |  |  |  |  |
| `return.receive` | 命令 | 接收客户退货并决定去向：重新上架、隔离或破损。 | 是 | 是 | 是 |  |  |  |  |
| `rma.cancel` | 命令 | 取消一个尚未收到任何货的 RMA。 | 是 | 是 |  |  |  |  |  |
| `rma.close` | 命令 | 即使还有货没到也关闭 RMA。有未检验的件时不能关闭。生成用于退款的结果。 | 是 | 是 |  |  |  |  |  |
| `rma.create` | 命令 | 按原订单批准客户退货（RMA）：商品、数量和原因。超过退货期限需要审批。 | 是 | 是 |  |  |  |  |  |
| `rma.extend` | 命令 | 延长已过期或即将过期的 RMA 的有效期（审计中记录谁和为什么）。 | 是 | 是 |  |  |  |  |  |
| `rma.inspect` | 命令 | 决定退回件的去向：重新上架为可用、翻新（生成增值服务任务）、退供应商、销毁（须留证据并由另一个人批准）或留在隔离区。 | 是 | 是 | 是 |  |  |  |  |
| `rma.receive_close` | 命令 | 完成退货收货（如果货物不全或尚未检验，RMA 保持打开）。 | 是 | 是 | 是 |  |  |  |  |
| `rma.receive_line` | 命令 | 按 RMA 接收退回的单件或数量。会校验商品、数量、序列号和效期；检验前一直处于隔离状态。 | 是 | 是 | 是 |  |  |  |  |
| `rma.receive_open` | 命令 | 在退货台或退货月台扫描 RMA，开始接收退货。没有 RMA 时，仅在仓库允许的情况下可以。 | 是 | 是 | 是 |  |  |  |  |
| `rtv.cancel` | 命令 | 取消一张退供应商单；如果已拣出部分货，按原状态放回指定库位。 | 是 | 是 |  |  |  |  |  |
| `rtv.create` | 命令 | 创建退供应商单，列出要退回的货（默认取自隔离、破损或冻结）。 | 是 | 是 |  |  |  |  |  |
| `rtv.pick` | 命令 | 把要退供应商的货从其所在库位（隔离、破损或冻结）拣到发运台。保持原状态：永不与可用库存混在一起。 | 是 | 是 | 是 |  |  |  |  |
| `rtv.ship` | 命令 | 发运退供应商单：把已拣的货出库，并发出“rtv.shipped”，以便采购索取贷项通知单。 | 是 | 是 |  |  |  |  |  |
| `rtv.unpick` | 命令 | 更正拣错的退供应商（RTV）单：把发运台上的货放回某个库位，状态不变。 | 是 | 是 |  |  |  |  |  |
| `vas.apply_defaults` | 命令 | 给订单添加其客户一贯要求的增值服务（设置 vas.order_defaults）。 | 是 | 是 |  |  |  |  |  |
| `vas.instruction_add` | 命令 | 给订单或其中一行添加增值服务（贴标、重新贴标、礼品包装、简单组装）。完成前会锁住包装。 | 是 | 是 |  |  |  |  |  |
| `vas.task_cancel` | 命令 | 取消一个增值服务任务（例如客户不要了）。翻新任务不能取消：要以其结果完成。 | 是 | 是 |  |  |  |  |  |
| `vas.task_complete` | 命令 | 登记增值服务任务的完成情况。订单只能对已拣的货做增值服务。翻新时注明是否合格（restock）或不合格（scrap）。 | 是 | 是 | 是 |  |  |  |  |
| `vas.task_start` | 命令 | 你领取了一个增值服务任务：已分配给你，进行中。 | 是 | 是 | 是 |  |  |  |  |

### 人效管理（工时与生产率）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `labor.indirect_log` | 命令 | 主管为某人登记有开始和结束时间的间接工时（例如没人打卡的班前会）。不能与同一人的其他记录重叠。 | 是 | 是 |  |  |  |  |  |
| `labor.indirect_start` | 命令 | 开始记录间接工时（开会、清洁、等待……）并注明原因。一直保持打开，直到你结束。 | 是 | 是 | 是 | 是 |  |  |  |
| `labor.indirect_stop` | 命令 | 结束你进行中的间接工时。 | 是 | 是 | 是 | 是 |  |  |  |
| `labor.indirect_void` | 命令 | 作废一条录错的间接工时记录（不删除：标为作废并注明原因）。 | 是 | 是 |  |  |  |  |  |
| `labor.standard_archive` | 命令 | 取消某任务类型的现行工时标准（其任务变为"无标准"）。 | 是 | 是 |  |  |  |  |  |
| `labor.standard_set` | 命令 | 设置某仓库某类任务的标准：每个任务固定秒数、每单位秒数和每个到访库位秒数。旧标准保留作为历史。 | 是 | 是 |  |  |  |  |  |

### 目录：仓库、库位、商品、货主和合作方

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `hazard.incompatibility_set` | 命令 | 取消两个风险类别之间的不兼容规则。 (涵盖：`hazard.incompatibility_clear`, `hazard.incompatibility_set`) | 是 |  |  |  |  |  |  |
| `item.archive` | 命令 | 归档没有库存的商品。一次归档很多需要审批。 | 是 |  |  |  |  |  |  |
| `item.barcode_add` | 命令 | 给商品添加一个条码，并关联到一个单位（件、箱、托盘）。 | 是 |  |  |  |  |  |  |
| `item.create` | 命令 | 创建商品，含其管控方式（批次、序列号、效期）、单位和条码。 | 是 |  |  |  |  |  | 是 |
| `item.family_assign` | 命令 | 给一个或多个商品分配品类（部门、品类或子品类）。会继承其规则和分组。 | 是 |  |  |  |  |  |  |
| `item.handling_set` | 命令 | 商品的搬运要求：易碎（放上层，绝不压在重物下面）和“单独装箱发货”（不与任何东西混装）。堆码、朝向和 TI×HI 在包装单位里设置（item.uom_set）。 | 是 |  |  |  |  |  |  |
| `item.uom_set` | 命令 | 创建或修改商品的包装单位（内包装、箱、托盘），含换算系数、尺寸、重量和条码。箱：上面能压几箱（0 = 不可堆码）以及“此面朝上”。托盘：每层箱数（TI）和层数（HI）。 | 是 |  |  |  |  |  |  |
| `item.update` | 命令 | 更改商品的描述、类别、重量、尺寸、温度、危险类别、管控、称重或属性。 | 是 |  |  |  |  |  |  |
| `item_class.create` | 命令 | 创建商品类别；可以挂在另一个类别下（层级）。 | 是 |  |  |  |  |  |  |
| `location.archive` | 命令 | 归档空库位。一次归档很多需要审批。 (涵盖：`location.archive`, `rack.archive`) | 是 |  |  |  |  |  |  |
| `location.create` | 命令 | 创建库位，含层级（巷道、货架、层、位置）、物理类型、尺寸、容量和限制。 | 是 |  |  |  |  |  |  |
| `location.generate` | 命令 | 按范围（巷道 × 货架 × 层 × 位置）批量生成库位，名称掩码可配置，可选蛇形行走顺序，所有库位属性相同。已存在的跳过。 (涵盖：`location.generate`, `rack.create`, `view.location_generate_preview`) | 是 |  |  |  |  |  |  |
| `location.slot_set` | 命令 | 取消某商品在某库位的固定库位（如有补货规则，一并取消）。 (涵盖：`location.slot_clear`, `location.slot_set`) | 是 |  |  |  |  |  |  |
| `location.update` | 命令 | 创建或修改巷道：净宽、长度和通行的最大设备。宽度小于该设备的参考宽度时提醒。 (涵盖：`aisle.set`, `location.merge_compartments`, `location.subdivide`, `location.update`) | 是 |  |  |  |  |  |  |
| `location.update_many` | 命令 | 给多个库位修改相同的属性：按编码列表、库区或巷道。 | 是 |  |  |  |  |  |  |
| `location_type.create` | 命令 | 创建库位类型（例如选取式货架、地面、冷藏）。 | 是 |  |  |  |  |  |  |
| `owner.archive` | 命令 | 归档一个没有库存的货主。始终需要审批。 | 是 |  |  |  |  |  |  |
| `owner.create` | 命令 | 创建库存货主（3PL 的客户或公司自己）。 | 是 |  |  |  |  |  |  |
| `partner.create` | 命令 | 创建供应商、客户或承运商。 | 是 |  |  |  |  |  |  |
| `warehouse.archive` | 命令 | 归档一个空仓库。始终需要另一个人批准。 | 是 |  |  |  |  |  |  |
| `warehouse.create` | 命令 | 创建仓库。 | 是 |  |  |  |  |  |  |
| `warehouse.update` | 命令 | 登记库房尺寸：长、宽、净高、可用面积和地面承重。 (涵盖：`warehouse.dimensions_set`, `warehouse.update`) | 是 |  |  |  |  |  |  |
| `zone.create` | 命令 | 在仓库中创建库区。 | 是 |  |  |  |  |  |  |

### 系统管理与安全

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `apikey.create` | 命令 | 创建一个最小权限的 API 密钥。密钥只显示一次。 | 是 |  |  |  |  |  |  |
| `apikey.revoke` | 命令 | 立即吊销一个 API 密钥。 | 是 |  |  |  |  |  |  |
| `apikey.rotate` | 命令 | 轮换 API 密钥：创建一个权限相同的新密钥，旧密钥只再保留几个小时，以便不中断服务地完成更换。 | 是 |  |  |  |  |  |  |
| `approval.decide` | 命令 | 批准或驳回另一个人的申请。批准时，命令会在那一刻执行。 | 是 | 是 |  |  |  |  |  |
| `audit.verify` | 特殊 | 由 `http/app.ts` 中的代码检查。 | 是 |  |  |  | 是 |  |  |
| `custom_field.archive` | 命令 | 归档一个自定义字段：不再要求填写，也不再显示。已有的值会保留，重新定义时会回来。 | 是 |  |  |  |  |  |  |
| `custom_field.define` | 命令 | 创建或修改某个实体（商品、库位、订单……）的自定义字段：类型、是否必填和允许的值。 | 是 |  |  |  |  |  |  |
| `custom_field.set_values` | 命令 | 录入或更正现有记录的自定义字段（例如某个 LPN 或订单行）。留空即删除该值，必填项除外。 | 是 | 是 |  |  |  |  |  |
| `me.device_input` | 查询 | 你的设备（指环扫描器、电子秤、RFID 读取器）最近几分钟发给你扫码枪的内容，从你看过的最后一个 id 之后算起。 | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `me.labor` | 查询 | 你自己每个班次的绩效（每人只能看到自己的）。 | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `me.mfa_begin` | 命令 | 生成 TOTP 密钥，用身份验证器应用开启两步验证。如果已开启，需要输入当前验证码。 | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `me.mfa_confirm` | 命令 | 用应用里的验证码确认两步验证。 | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `me.set_accessibility` | 命令 | 保存你的无障碍偏好（对比度、字体、声音、振动、语音和会话提醒）。只改变你屏幕的显示和声音。 | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `me.set_ai_provider` | 命令 | 为助手选择你的 AI 提供方和模型（仅在组织允许时）。留空 = 使用组织的。 | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `me.set_language` | 命令 | 把你的语言保存在你的账户中：在任何设备（网页或扫描枪）上都会使用。null = 使用平台语言。如果管理员已为你设定，则不能更改。 | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `me.view` | 查询 | 你的用户、权限和访问范围。 (涵盖：`view.me`, `view.view_prefs`, `view.rf_speed`, `view.theme`, `view.rf_flows`, `view.command_texts`, `view.my_accessibility`, `view.my_command_failures`) | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `me.view_pref` | 命令 | 归档一个已保存的视图（不再显示；不删除）。角色的视图只能由管理员归档。 (涵盖：`view_pref.archive`, `view_pref.save`) | 是 | 是 | 是 | 是 | 是 | 是 |  |
| `role.upsert` | 命令 | 归档一个已没人使用的角色。仍有用户时不能归档。 (涵盖：`role.archive`, `role.copy`, `role.upsert`) | 是 |  |  |  |  |  |  |
| `security_alert.resolve` | 命令 | 把一条安全警报标为已查看。 | 是 |  |  |  |  |  |  |
| `setting.clear` | 命令 | 取消某层级上的一项设置，让它恢复继承上一层级。 | 是 |  |  |  |  |  |  |
| `setting.set` | 命令 | 把某项设置恢复到历史中某次修改之前的值。恢复操作也会记入审计。 (涵盖：`setting.revert`, `setting.set`) | 是 |  |  |  |  |  |  |
| `user.archive` | 命令 | 停用用户并关闭其会话。需要审批。 | 是 |  |  |  |  |  |  |
| `user.create` | 命令 | 创建用户及其角色和访问范围（仓库和货主）。 | 是 |  |  |  |  |  |  |
| `user.reset_password` | 命令 | 设置临时密码；用户登录时必须修改。 | 是 |  |  |  |  |  |  |
| `user.set_language` | 命令 | 设定某个人的语言（null = 跟随平台语言）。bloquear = true 时，本人不能再更改。 | 是 |  |  |  |  |  |  |
| `user.set_roles` | 命令 | 替换用户的角色。 | 是 |  |  |  |  |  |  |
| `user.set_scope` | 命令 | 设置用户可以访问哪些仓库和货主。 | 是 |  |  |  |  |  |  |
| `user.unfreeze` | 命令 | 查看提醒后，解除因安全原因被冻结的用户。 | 是 |  |  |  |  |  |  |

### 集成与数据迁移

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `import.apply` | 命令 | 应用一个已校验的批次。库存导入由另一个人批准。 | 是 | 是 |  |  |  |  |  |
| `import.create` | 命令 | 保存列映射（模板列 → 文件列）以便复用。每次修改都是新版本。 (涵盖：`import.column_map_save`, `import.create`, `view.import_plan`, `view.import_column_maps`, `view.import_reconciliation`, `view.import_batches`, `view.import_rows`) | 是 | 是 |  |  |  |  |  |
| `import.revert` | 命令 | 冲回一个已应用的导入批次，不删除任何东西：退回库存、归档商品或库位、取消订单。 | 是 | 是 |  |  |  |  |  |
| `integration.reprocess` | 命令 | 用当前生效的映射重新处理一条失败的消息（例如在修正映射或为商品建档之后）。 | 是 | 是 |  |  |  |  |  |
| `mapping.install_x12_defaults` | 命令 | 安装现成的 EDI 940（出库订单）和 943（到货通知）映射。 | 是 |  |  |  |  |  |  |
| `mapping.publish` | 命令 | 发布某消息类型到命令的映射的新版本。旧版本会保留。 (涵盖：`mapping.publish`, `mapping.test`) | 是 |  |  |  |  |  |  |
| `webhook.deactivate` | 命令 | 停止发送某个订阅的通知。 | 是 |  |  |  |  |  |  |
| `webhook.subscribe` | 命令 | 发生某件事时通知外部系统（例如 order.shipped）。通知带签名。 | 是 |  |  |  |  |  |  |

### 报表、3PL 计费和 AI

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `ai.propose` | 命令 | 把助手的提议转成申请，由另一个人批准（生产环境中 ai.prod_confirmation = “aprobacion”）。 | 是 | 是 |  |  |  |  |  |
| `billing.rate_set` | 命令 | 从某日起为 3PL 客户设置费率。旧费率不改变已计费的部分。 | 是 |  |  |  |  |  |  |
| `billing.run` | 命令 | 计算某客户一个周期的费用。可以多次运行：已计费的不会重复。 (涵盖：`billing.run`, `view.billing`) | 是 | 是 |  |  |  |  |  |
| `report.anomalies` | 查询 | 按人员和库位标出异常调整（偏离平均值超过 3 个标准差）。 | 是 | 是 |  |  | 是 |  |  |
| `report.archive` | 命令 | 归档一个已保存的报表（不再显示；不删除）。 | 是 | 是 |  |  | 是 |  |  |
| `report.forecast` | 查询 | 按商品的每日需求预测（指数平滑）和建议再订货点。 | 是 | 是 |  |  | 是 |  |  |
| `report.kpis` | 查询 | 仓库指标：满足率、准时率、库存准确率、月台到库位时间和损耗。 | 是 | 是 |  |  | 是 |  |  |
| `report.labor` | 查询 | 每人每班绩效：挣得的标准工时与实际工作时间之比（%）、按原因的间接工时以及未登记时间。 | 是 | 是 |  |  | 是 |  |  |
| `report.productivity` | 查询 | 个人效率：任务数、件数和每个任务的平均分钟数。 | 是 | 是 |  |  | 是 |  |  |
| `report.run` | 查询 | 自助报表的数据源及其列（包括自定义字段）、筛选运算符和合计。 (涵盖：`view.report_sources`, `report.run`, `view.reports`) | 是 | 是 |  |  | 是 |  |  |
| `report.save` | 命令 | 保存（或更新）一个有名称的自助报表，并共享给角色。保存前会按允许列表校验。 | 是 | 是 |  |  | 是 |  |  |
| `report.slotting` | 查询 | 建议把哪些商品调近：拣得最多的应放在最近的库位。 | 是 | 是 |  |  | 是 |  |  |

### 查询（只读）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `view.abc` | 查询 | 按拣货件数对商品做 ABC 分类。 | 是 | 是 |  |  | 是 |  |  |
| `view.adjust_reasons` | 查询 | 调整原因目录（仓库的原因会替代组织的原因）。 | 是 | 是 |  |  | 是 |  |  |
| `view.adjustments` | 查询 | 带原因、类别和金额的调整与盘点差异。因错误而冲回的调整会被标记，不计入净额。 | 是 | 是 |  |  | 是 |  |  |
| `view.ai_chat_log` | 查询 | 助手日志：问题、使用的工具、提议、确认、结果和拦截（服务器阻止的操作）。没有审计权限时只能看到你自己的。 | 是 | 是 |  |  | 是 |  |  |
| `view.api_keys` | 查询 | API 密钥（不含机密）。 | 是 | 是 |  |  | 是 |  |  |
| `view.approvals` | 查询 | 你访问范围内（仓库和货主）的审批申请，以及你自己提出的申请。 | 是 | 是 |  |  | 是 |  |  |
| `view.asn` | 查询 | 预期单据详情。 | 是 | 是 |  |  | 是 |  |  |
| `view.asns` | 查询 | 预期单据（ASN、采购订单、调拨）及收货进度。 | 是 | 是 | 是 |  | 是 |  | 是 |
| `view.audit` | 查询 | 审计记录。 | 是 | 是 |  |  | 是 | 是 |  |
| `view.carton_types` | 查询 | 容器类型目录：箱子、周转箱、笼车、托盘和集装箱，含尺寸、重量和来源。 | 是 | 是 |  |  | 是 |  |  |
| `view.consolidation` | 查询 | 建议合并：同一商品、批次和货主分散在多个库存很少的存储库位。建议把少的并到多的，前提是放得下。 | 是 | 是 |  |  | 是 |  |  |
| `view.count_accuracy` | 查询 | 库存准确率（IRA）：盘点准确的行数占盘点行数的比例，以及按件数和金额的准确率，可按仓库、库区或盘点人查看。 | 是 | 是 |  |  | 是 |  |  |
| `view.count_calendar` | 查询 | 盘点计划日历：每个商品的 ABC 类别、上次盘点、下次日期，以及是否已到期。 | 是 | 是 |  |  | 是 |  |  |
| `view.count_plans` | 查询 | 盘点计划及其进度、差异，以及是否冻结库位。 | 是 | 是 |  |  | 是 |  |  |
| `view.count_results` | 查询 | 盘点计划的结果。 | 是 | 是 |  |  | 是 |  |  |
| `view.count_review` | 查询 | 仓库中待审批的盘点差异及其金额。 | 是 | 是 |  |  | 是 |  |  |
| `view.custom_fields` | 查询 | 已定义的自定义字段，按实体列出，并显示有多少条记录有值。 (涵盖：`view.custom_fields`, `view.custom_values`, `view.custom_field_check`) | 是 | 是 |  |  | 是 |  |  |
| `view.disposals` | 查询 | 库存销毁记录，含证据和审批。 | 是 | 是 |  |  | 是 |  |  |
| `view.dock_schedule` | 查询 | 某一天的月台预约表。 | 是 | 是 |  | 是 | 是 |  |  |
| `view.endpoints` | 查询 | 已登记的外部系统。 | 是 | 是 |  |  | 是 |  |  |
| `view.flows` | 查询 | 供设计器使用的扫码枪流程：每个的来源（出厂、组织或仓库）、已发布版本、是否有更新的草稿以及可编辑的定义。 (涵盖：`view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`, `view.macros`, `view.macro_versions`) | 是 | 是 |  |  | 是 |  |  |
| `view.holds` | 查询 | 生效中的（或全部）冻结记录，包括冻结了什么、由谁设置或解除。 | 是 | 是 |  |  | 是 |  |  |
| `view.inbox` | 查询 | 已接收的消息及其状态，用于查看和重新处理。 | 是 | 是 |  |  | 是 |  |  |
| `view.inbox_message` | 查询 | 消息详情：原始内容、转换后的输入和结果。 | 是 | 是 |  |  | 是 |  |  |
| `view.inspections` | 查询 | 入库质检。 | 是 | 是 |  |  | 是 |  |  |
| `view.inventory` | 查询 | 带筛选条件的库存余额。 | 是 | 是 | 是 |  | 是 |  | 是 |
| `view.item_classes` | 查询 | 商品类别及其上级类别。 | 是 | 是 |  |  | 是 |  |  |
| `view.item_families` | 查询 | 部门、品类和子品类，含上级以及各有多少商品。 | 是 | 是 |  |  | 是 |  |  |
| `view.items` | 查询 | 商品目录。 (涵盖：`view.items`, `view.hazard_incompatibilities`, `view.item_packaging`, `view.item_storage_profile`) | 是 | 是 | 是 |  | 是 |  |  |
| `view.kit_boms` | 查询 | 组套当前有效的物料清单。 | 是 | 是 |  |  | 是 |  |  |
| `view.label` | 查询 | 箱子的 ZPL 标签（Zebra 打印机），或用于从浏览器打印 PDF 的数据。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.labor_indirect` | 查询 | 某时段的间接工时记录，含原因和分钟数。 | 是 | 是 |  |  | 是 |  |  |
| `view.labor_standards` | 查询 | 某仓库当前（也可包括以前）的人效标准。 | 是 | 是 |  |  | 是 |  |  |
| `view.load` | 查询 | 装车单详情：停靠点、订单、容器（已装或待装）、重量和容量。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.load_documents` | 查询 | 装车单的打印单据：载货清单、运单 / bill of lading，以及给叉车司机的装车清单（HTML 和文本）。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.loads` | 查询 | 某仓库的装车单及其装车进度。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.location_safety` | 查询 | 不移动任何东西，检查某商品的一定数量能否按所有规则（容量、货架承重和安全规范）放进某库位。说明放入的实物单位（件、箱或托盘及其尺寸）、库位的高度和层级、拒绝它的规则（如有）、是否允许例外，以及缺少数据的提示。 | 是 | 是 |  |  | 是 |  |  |
| `view.locations` | 查询 | 某仓库的库位及其占用、属性和锁定。 (涵盖：`view.locations`, `view.location_tree`, `view.location_detail`, `view.location_locks`, `view.warehouse_layout`, `view.warehouse_occupancy`) | 是 | 是 | 是 |  | 是 |  |  |
| `view.lookup` | 查询 | 识别扫到的条码是什么：库位、商品、批次还是 LPN。 (涵盖：`view.lookup`, `view.rf_scan`) | 是 | 是 | 是 |  | 是 |  |  |
| `view.lpn` | 查询 | LPN 树：它属于哪个 LPN、里面装着什么（每一层按商品、批次、效期、序列号、货主和数量列出明细）、尺寸和重量，以及历史记录（结构和库存流水）。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.lpn_label` | 查询 | LPN 的 ZPL 标签及其预览（SVG），可从浏览器打印。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.lpns` | 查询 | 仓库的 LPN 列表：可按库位、状态、类型或编码片段筛选，显示每个 LPN 的件数和所含 LPN 数。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.mapping_diff` | 查询 | 映射两个版本之间的差异：哪些字段新增、删除或变更。 | 是 | 是 |  |  | 是 |  |  |
| `view.mappings` | 查询 | 按端点和消息类型列出已发布的映射。 | 是 | 是 |  |  | 是 |  |  |
| `view.movements` | 查询 | 流水账，更正会关联到原流水。 | 是 | 是 |  |  | 是 |  |  |
| `view.my_tasks` | 查询 | 分配给你或你可以领取的任务，按行走路线排序。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.order` | 查询 | 订单详情，含行、库存分配和箱子。 | 是 | 是 | 是 |  | 是 |  | 是 |
| `view.orders` | 查询 | 出库订单及其进度。 | 是 | 是 | 是 |  | 是 |  | 是 |
| `view.owners` | 查询 | 库存货主。 | 是 | 是 |  |  | 是 |  |  |
| `view.packing_list` | 查询 | 订单的装箱单（用于打印）：箱子、托盘及其内容，含批次和序列号。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.pallet_pattern` | 查询 | 某商品在某种托盘上的码盘方案：每层箱数（TI）、层数（HI）、整托件数、高度和重量，受最大高度、最大重量以及箱子的承压能力限制。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.pallet_plan` | 查询 | 为一个或多个订单（同一停靠点）建议的出库码盘方案：按商品的整托及其 TI×HI，以及重下轻上的混合托盘，并对照托盘类型、仓库和客户的限制。 | 是 | 是 |  |  | 是 |  |  |
| `view.partners` | 查询 | 供应商、客户和承运商。 | 是 | 是 |  |  | 是 |  |  |
| `view.processes` | 查询 | 供设计器使用的系统流程：每个流程的来源（出厂、组织或仓库）、已发布版本、是否有更新的草稿、可编辑的定义、出厂目录（哪些必需、最低顺序、哪些有实际效果），以及带流程图的文档。 (涵盖：`view.processes`, `view.process_versions`) | 是 | 是 |  |  | 是 |  |  |
| `view.putaway_preview` | 查询 | 上架预览：收货单（或收货前的单据）中每样东西会去哪里，以及为什么。 | 是 | 是 |  |  | 是 |  |  |
| `view.putaway_suggestion` | 查询 | 为商品建议上架库位并解释原因。 | 是 | 是 |  |  | 是 |  |  |
| `view.receipt` | 查询 | 收货单详情，含行、检验和上架任务。 | 是 | 是 |  |  | 是 |  |  |
| `view.receipt_discrepancies` | 查询 | 收货差异与调查（短少、多收、拒收、未知、破损、到货）。 | 是 | 是 |  |  | 是 |  |  |
| `view.receipts` | 查询 | 仓库的收货单。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.receiving_board` | 查询 | 收货主管看板：未关闭的收货单、待处理单据、差异、检验和上架。 | 是 | 是 |  |  | 是 |  |  |
| `view.replenish_rules` | 查询 | 补货规则及当前余额、任务中待处理的数量，以及是否低于下限。 | 是 | 是 |  |  | 是 |  |  |
| `view.return_pending` | 查询 | 等待检验的退货件，带有标记（过期、破损、未知序列号）。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.rma` | 查询 | RMA 详情：已批准的行、已收的货、检验和结果。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.rmas` | 查询 | 客户退货（RMA）及其收货和检验进度。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.roles` | 查询 | 角色和权限。 (涵盖：`view.roles`, `view.permission_catalog`, `view.role_users`) | 是 | 是 |  |  | 是 |  |  |
| `view.rotation_overrides` | 查询 | 未按设定轮换规则拣货或分配的批次日志，含原因和批准人。 | 是 | 是 |  |  | 是 |  |  |
| `view.rtvs` | 查询 | 退供应商单及其进度。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.rule` | 查询 | 自定义规则详情：当前定义、版本和最近的动作。 | 是 | 是 |  |  | 是 |  |  |
| `view.rule_catalog` | 查询 | 规则语言目录：挂接点、字段及其运算符、动作和模板。供引导式编辑器使用。 | 是 | 是 |  |  | 是 |  |  |
| `view.rule_events` | 查询 | 自定义规则日志：提醒、拦截、试用中的规则本会做的操作、评估失败和录入的数据。 | 是 | 是 |  |  | 是 |  |  |
| `view.rules` | 查询 | 自定义规则及其状态、版本、适用范围和最近 7 天的执行情况。包括用代码编写的规则（只读）。 | 是 | 是 |  |  | 是 |  |  |
| `view.safety_exceptions` | 查询 | 某仓库的安全例外：谁批准、原因、用了几次以及是否仍有效。 | 是 | 是 |  |  | 是 |  |  |
| `view.security_activity` | 查询 | 最近几分钟的敏感活动与其提醒阈值对比（调整、归档、权限、导出、登录失败）。 | 是 | 是 |  |  | 是 |  |  |
| `view.security_alerts` | 查询 | 安全提醒。 | 是 | 是 |  |  | 是 |  |  |
| `view.settings` | 查询 | 某项设置在某个层级的修改历史：谁、何时、旧值和新值。 (涵盖：`view.setting_history`, `view.settings`) | 是 | 是 |  |  | 是 |  |  |
| `view.station_weight` | 查询 | 电子秤的最新读数（例如包装台或按重量收货处的电子秤），单位 kg，以及读数是否稳定。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.storage_groups` | 查询 | 存储分组，含类别、优先库区，以及分配给多少商品、类别和品类。 (涵盖：`view.storage_groups`, `view.storage_group_members`, `view.storage_group_matrix`, `view.storage_group_restrictions`, `view.storage_conflicts`) | 是 | 是 |  |  | 是 |  |  |
| `view.substitutes` | 查询 | 按商品（和客户）允许的替代品。 | 是 | 是 |  |  | 是 |  |  |
| `view.tasks` | 查询 | 某仓库的任务。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.transfer` | 查询 | 调拨的逐行详情。 | 是 | 是 |  |  | 是 |  |  |
| `view.transfers` | 查询 | 本仓库作为来源或目的地的调拨，以及已发出、已收到和在途的数量。 | 是 | 是 |  |  | 是 |  |  |
| `view.users` | 查询 | 用户、角色和安全状态。 | 是 | 是 |  |  | 是 |  |  |
| `view.vas_tasks` | 查询 | 增值服务（VAS）任务及其订单和进度。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.warehouses` | 查询 | 你可访问的仓库。 | 是 | 是 | 是 |  | 是 | 是 | 是 |
| `view.wave_detail` | 查询 | 波次详情：订单、缺货、按库区的任务和拣货异常。 | 是 | 是 |  |  | 是 |  |  |
| `view.wave_templates` | 查询 | 某仓库的波次模板。 | 是 | 是 |  |  | 是 |  |  |
| `view.waves` | 查询 | 拣货波次及其进度。 | 是 | 是 |  |  | 是 |  |  |
| `view.webhooks` | 查询 | 通知订阅及其最近的投递记录。 | 是 | 是 |  |  | 是 |  |  |
| `view.work_order` | 查询 | 组装单详情：所需组件、在工作站的、已消耗的和已退回的。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.work_orders` | 查询 | 组套组装和拆分工单及其进度。 | 是 | 是 | 是 |  | 是 |  |  |
| `view.yard` | 查询 | 场院地图：各区域及其停车位、月台门及其状态（空闲、占用、已预留、锁定），以及门岗处的车辆。 | 是 | 是 |  | 是 | 是 |  |  |
| `view.yard_alerts` | 查询 | 场院提醒：停留过久、滞留计时中、预约未到、被扣留和等待中、月台门上车辆不对、车辆所在月台门与预约不同、预约已结束但车辆仍在门上，以及有车辆的封闭月台门。 | 是 | 是 |  | 是 | 是 |  |  |
| `view.yard_equipment` | 查询 | 场院内的车辆（也可包括已离场的），含停留时长、免费时间和滞留分钟数。 | 是 | 是 |  | 是 | 是 |  |  |
| `view.yard_history` | 查询 | 场院日志：车辆（或整个场院）的入场、移动、封签、扣留和离场。 | 是 | 是 |  | 是 | 是 |  |  |
| `view.yard_moves` | 查询 | 场院挪车任务：待处理（按优先级）或最近完成的。 | 是 | 是 |  | 是 | 是 |  |  |
| `view.zones` | 查询 | 某仓库的库区。 | 是 | 是 |  |  | 是 |  |  |

### 其他（carton）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `carton.type_set` | 命令 | 登记或更新目录中的容器类型（箱子、周转箱、笼车、托盘或集装箱）：内部尺寸（托盘为台面长宽和空托盘高度）、最大重量、自重、装货后最大高度以及尺寸的来源。 | 是 |  |  |  |  |  |  |

### 其他（command_text）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `command_text.publish` | 命令 | 更改应用中某个命令显示给人看的名称、描述或帮助（仅文本，不能有 HTML 或链接）。命令名和它的作用不变。每次更改都是一个新版本。 (涵盖：`command_text.publish`, `command_text.rollback`) | 是 |  |  |  |  |  |  |

### 其他（device）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `device.io` | 命令 | 设备确认（ok）或拒绝（附原因）一条指令。仅供路由 POST /api/devices/commands/:id/ack 使用。 (涵盖：`device.command_ack`, `device.commands_take`, `device.event`, `device.say`) | 是 |  |  |  |  |  |  |
| `device.manage` | 命令 | 归档一台设备：其令牌立即失效，待执行的指令被取消。不会删除任何内容。 (涵盖：`device.archive`, `device.dispatch_robots`, `device.expire_commands`, `device.register`, `device.rotate_token`, `device.test`, `device.update`) | 是 |  |  |  |  |  |  |
| `device.resolve` | 命令 | 关闭一个设备异常（分流失败、指令过期、机器人出错），并说明处理方式。 | 是 | 是 |  |  |  |  |  |
| `device.view` | 查询 | 已登记的设备，含状态、最后信号、最后重量、待执行指令和未处理异常。绝不显示令牌。 (涵盖：`view.devices`, `view.device_activity`, `view.device_command`, `view.device_exceptions`) | 是 | 是 |  |  |  |  |  |

### 其他（endpoint）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `endpoint.archive` | 命令 | 停用一个外部系统：不再接受它的消息。 | 是 |  |  |  |  |  |  |
| `endpoint.create` | 命令 | 登记一个收发消息的外部系统（ERP、网店、EDI 伙伴）。 | 是 |  |  |  |  |  |  |

### 其他（environment）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `environment.compare` | 查询 | 把配置包与本环境比较：新增、变更（前后）、仅在目标环境和冲突。不试运行；路由 POST /api/environment/compare 和 `pnpm entorno:comparar` 还会试运行每项变更。 | 是 |  |  |  |  |  |  |
| `environment.export` | 查询 | 把本环境的配置和主数据按编码打包（不含 id、令牌和个人数据），以便带到另一个环境。分区：roles、duenos、clases、familias、tipos_ubicacion、almacenes、zonas、ubicaciones、articulos、grupos_almacenaje、grupos_asignaciones、compatibilidad、campos_personalizados、ajustes、reglas_propias、plantillas_ola、equipos、vistas_por_rol、disenos。 | 是 |  |  |  |  |  |  |

### 其他（flow）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `flow.edit` | 命令 | 把扫码枪流程保存为草稿（新版本）。有错误时不保存；警告会记录下来，供发布时核查。 | 是 |  |  |  |  |  |  |
| `flow.publish` | 命令 | 发布扫码枪流程的一个版本：从那时起扫码枪在该仓库（或整个组织）使用它，并重新生成其文档。如果有提示，必须接受。可能需要审批（设置 flows.publish_requires_approval）。 (涵盖：`flow.publish`, `flow.rollback`) | 是 |  |  |  |  |  |  |
| `flow.validate` | 命令 | 流程试运行：像扫码枪一样用测试数据走一遍，并在不保存的情况下测试目标命令（dryRun）。显示会看到哪些页面、服务器会如何回应。 (涵盖：`flow.rehearse`, `flow.validate`) | 是 |  |  |  |  |  |  |

### 其他（item_family）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `item_family.create` | 命令 | 归档一个品类。有启用的子品类或已分配的商品时不能归档：请先重新分配。 (涵盖：`item_family.archive`, `item_family.create`, `item_family.update`) | 是 |  |  |  |  |  |  |

### 其他（macro）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `macro.edit` | 命令 | 把组合命令（宏）保存为草稿，作为新版本。有错误时不保存。 (涵盖：`macro.save_draft`, `macro.validate`) | 是 |  |  |  |  |  |  |
| `macro.publish` | 命令 | 发布组合命令（宏）的一个版本：从那时起可以用 macro.run 运行。如果有提示，必须接受。可能需要审批（flows.publish_requires_approval）。 (涵盖：`macro.publish`, `macro.rollback`) | 是 |  |  |  |  |  |  |
| `macro.run` | 命令 | 运行一个已发布的组合命令（宏）：在同一个事务里按顺序调用其步骤（一步失败，什么都不会只做一半）。每一步都检查运行者的权限。试运行（dryRun）时不保存任何内容。 | 是 |  |  |  |  |  |  |

### 其他（pallet）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `pallet.rule_set` | 命令 | 客户或承运商对托盘的限制：托盘类型、最大高度和最大重量（含托盘本身），以及是否接受混合托盘。关闭托盘时检查，同时检查托盘类型和仓库的限制；以最严格的为准。 | 是 | 是 |  |  |  |  |  |

### 其他（process）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `process.edit` | 命令 | 把系统流程保存为草稿（新版本）。有错误时不保存；警告会记录下来，供发布时核查。草稿不会改变任何作业。 | 是 |  |  |  |  |  |  |
| `process.publish` | 命令 | 在某个仓库或整个组织发布系统流程的一个版本：从那时起读取有实际效果的阶段和触发条件，并重新生成其文档。如果有提示，必须接受。可能需要审批（设置 flows.publish_requires_approval）。 (涵盖：`process.publish`, `process.rollback`) | 是 |  |  |  |  |  |  |
| `process.validate` | 命令 | 保存前检查系统流程（收货、上架、盘点、拣货和发运……）：必需阶段、顺序、命令和角色、条件、审批、触发条件、无消费方的事件，以及与设置和自定义规则的冲突。返回问题、流程图以及哪些有实际效果。不保存任何内容。 | 是 |  |  |  |  |  |  |

### 其他（rack）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rack.set_load_data` | 命令 | 录入货架铭牌数据：每对横梁的承重（统一一个值或每层一个）、货位承重、每片立柱承重、品牌和铭牌编号。货架上没有最大重量的库位，取其所在层按位置均分的值。 | 是 |  |  |  |  |  |  |

### 其他（rule）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rule.create` | 命令 | 创建自定义规则（保存为草稿）。条件和动作来自封闭的目录；保存时校验。 (涵盖：`rule.create`, `rule.create_from_template`) | 是 |  |  |  |  |  |  |
| `rule.revert` | 命令 | 一步把规则恢复到之前的版本。不删除任何内容：会保存一个与所选版本相同的新版本。 | 是 |  |  |  |  |  |  |
| `rule.set_status` | 命令 | 更改规则状态：试用（只提示它会做什么）、启用、暂停、归档或退回草稿。启用会拦截的规则可能需要另一个人批准。 | 是 |  |  |  |  |  |  |
| `rule.simulate` | 命令 | 在不启用的情况下测试规则：对照手写的案例和/或真实数据（最近的移动、命令、收货、未完成订单或未完成任务）。告诉你会影响谁、会改变什么。最后全部撤销；不改变任何东西。 | 是 |  |  |  |  |  |  |
| `rule.update` | 命令 | 修改一条自定义规则。每次修改都保存为新版本；旧版本保留，可以退回。如果规则已启用且会拦截，可能需要审批。 | 是 |  |  |  |  |  |  |

### 其他（safety_exception）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `safety_exception.grant` | 命令 | 主管填写原因后可以批准：某条政策性安全规范（按高度或层级限制重货、堆码高度、缺少数据）在若干小时、若干次使用内不阻止向某库位移动，可针对某个商品或任意商品。物理限制（货架承重、库位重量或体积、放不下、搬运设备的按高度承重）没有例外。 | 是 | 是 |  |  |  |  |  |
| `safety_exception.revoke` | 命令 | 在安全例外到期或被使用之前撤销它。会连同原因记入审计。 | 是 | 是 |  |  |  |  |  |

### 其他（storage_group）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `storage_group.assign` | 命令 | 给商品、类别或品类指定一个存储组（下级会继承），或者用 mode=exclude 在本会继承它的层级上去掉。 (涵盖：`storage_group.assign`, `storage_group.unassign`) | 是 |  |  |  |  |  |  |
| `storage_group.create` | 命令 | 归档一个分组：不再在规则、限制和继承中生效（保留在历史中）。 (涵盖：`storage_group.archive`, `storage_group.create`, `storage_group.update`) | 是 |  |  |  |  |  |  |
| `storage_group.restrict` | 命令 | 按存储组限制库区或库位：only = 只接受这些组的商品（例如货架的干货一侧），deny = 不接受这个组的商品。适用于所有移动和建议上架。 (涵盖：`storage_group.restrict`, `storage_group.unrestrict`) | 是 |  |  |  |  |  |  |
| `storage_group.rule_set` | 命令 | 取消某范围内两个存储组之间的兼容规则；如有更通用范围的规则，则恢复使用该规则。 (涵盖：`storage_group.rule_clear`, `storage_group.rule_set`) | 是 |  |  |  |  |  |  |

### 其他（support）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `support.resolve` | 命令 | 把一组错误标为已解决，并附备注。如果错误再次发生，该组会自动重新打开。 | 是 |  |  |  |  | 是 |  |
| `support.view` | 查询 | 按指纹分组的近期错误（同一错误、同一位置）：次数、首次和最近一次、示例追踪码、命令或页面、用户和消息。 (涵盖：`view.errors`, `view.trace`) | 是 |  |  |  |  | 是 |  |

### 其他（x）

| 权限 | 类型 | 允许的操作 | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `x` | 特殊 | 由 `docs/referencia.ts` 中的代码检查。 | 是 |  |  |  |  |  |  |
