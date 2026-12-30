# 系统流程（自动生成的参考）

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

这些是出厂流程：在组织用设计器（“系统流程”标签页）发布其他版本之前，它们一直有效。每个环节都使用已有的命令；设计器里不编写逻辑。

如何看图：方框是按顺序排列的环节（虚线为可选，灰色为已关闭），六边形是自动触发器，平行四边形是发往其他系统的事件。

**效果**列说明发布后真正改变什么、哪些只是文档说明。目前有实际效果的：

- 收货管理：阶段 "质量检验"（在 `modules/inbound-core.ts, qaPolicyFor` 读取）。
- 收货管理：触发条件 "收货即可上架"（在 `modules/inbound-core.ts, createPutawayTask` 读取）。
- 上架：阶段 "送到中转区（两步）"（在 `modules/inbound-core.ts, createPutawayTask` 读取）。
- 循环盘点：触发条件 "拣货时库位为空"（在 `modules/counts.ts, triggerCount` 读取）。
- 循环盘点：触发条件 "余额为零"（在 `modules/counts.ts, triggerCount` 读取）。
- 循环盘点：触发条件 "拣货或补货时的差异"（在 `modules/counts.ts, triggerCount` 读取）。
- 循环盘点：触发条件 "余额低于下限"（在 `modules/counts.ts, triggerCount` 读取）。
- 拣货与发运：阶段 "关闭装车单时的封签"（在 `modules/loads.ts, load.close` 读取）。
- 拣货与发运：触发条件 "关箱时打印标签"（在 `modules/devices-core.ts, printOnPackClose` 读取）。
- 退货：阶段 "检验"（在 `modules/returns.ts, rma.receive_line` 读取）。

参见[技术手册](../manuales/tecnico/estandar.md)（设计器一节）和[合规](../cumplimiento.md)。

| 流程 | ID | 环节 | 触发器 | 事件 |
|---|---|---|---|---|
| [收货管理](#proceso-recepcion) | `recepcion` | 8 | 2 | 7 |
| [上架](#proceso-acomodo) | `acomodo` | 4 | 1 | 3 |
| [循环盘点](#proceso-conteo-ciclico) | `conteo_ciclico` | 5 | 4 | 2 |
| [拣货与发运](#proceso-surtido-embarque) | `surtido_embarque` | 9 | 2 | 7 |
| [补货](#proceso-reabasto) | `reabasto` | 5 | 1 | 2 |
| [退货](#proceso-devoluciones) | `devoluciones` | 5 | 0 | 6 |
| [调拨](#proceso-traspasos) | `traspasos` | 4 | 1 | 3 |
| [集成与事件](#proceso-integraciones) | `integraciones` | 5 | 1 | 4 |

<a id="proceso-recepcion"></a>

## 收货管理 (`recepcion`)

从卡车预约到结束收货（modules/inbound.ts、inbound-core.ts 和 inbound-quality.ts）。 版本：出厂版。

| # | 阶段 | 命令 | 类型 | 状态 | 角色 | 条件 | 效果 |
|---|---|---|---|---|---|---|---|
| 1 | 月台预约 | `dock.schedule` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 2 | 到货通知（ASN 或采购订单） | `asn.create` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 3 | 在月台开始收货 | `receipt.open` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 4 | 接收各行 | `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 5 | 给托盘贴标（LPN） | `lpn.create`, `lpn.print` | 可选 | 已启用 | operator |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 6 | 质量检验 | `receipt.inspection_decide`, `receipt.return_to_vendor` | 可选 | 已启用 | supervisor |  | 实际效果：启用，细节由设置 inbound.qa_inspection 决定。 |
| 7 | 结束收货 | `receipt.close` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 8 | 处理差异 | `receipt.resolve_discrepancy`, `asn.close_short` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |

| 触发条件 | 阶段 | 创建什么 | 状态 | 效果 |
|---|---|---|---|---|
| 收货即可上架 | 接收各行 | 收货后立即可执行的上架任务 | 已开启 | 实际效果：开启，细节由设置 inbound.putaway_release 决定。 |
| 提供越库 | 接收各行 | 如果有订单在等收到的货，提示直接送到备货区 | 已开启 | 仅作说明。由设置 inbound.crossdock_mode 决定。 |

| 事件 | 阶段 | 由谁读取 |
|---|---|---|
| `asn.created` | 到货通知（ASN 或采购订单） | 已订阅的 webhook（如有） |
| `receipt.arrival_exception` | 在月台开始收货 | 已订阅的 webhook（如有） |
| `receipt.discrepancy` | 接收各行 | 已订阅的 webhook（如有） |
| `inspection.created` | 接收各行 | 已订阅的 webhook（如有） |
| `inspection.decided` | 质量检验 | 已订阅的 webhook（如有） |
| `receipt.closed` | 结束收货 | 已订阅的 webhook（如有） |
| `asn.discrepancies` | 结束收货 | 已订阅的 webhook（如有） |

```mermaid
flowchart TD
  inicio(["开始：收货管理"])
  e0["1. 月台预约<br/>dock.schedule<br/>可选, 角色 supervisor"]
  e1["2. 到货通知（ASN 或采购订单）<br/>asn.create<br/>可选, 角色 supervisor"]
  e2["3. 在月台开始收货<br/>receipt.open<br/>必需, 角色 operator"]
  e3["4. 接收各行<br/>receipt.receive_line, receipt.receive_lpn, receipt.receive_unknown, receipt.refuse<br/>必需, 角色 operator"]
  e4["5. 给托盘贴标（LPN）<br/>lpn.create, lpn.print<br/>可选, 角色 operator"]
  e5["6. 质量检验<br/>receipt.inspection_decide, receipt.return_to_vendor<br/>可选, 角色 supervisor"]
  e6["7. 结束收货<br/>receipt.close<br/>必需, 角色 operator"]
  e7["8. 处理差异<br/>receipt.resolve_discrepancy, asn.close_short<br/>可选, 角色 supervisor"]
  fin(["结束"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> fin
  d0{{"收货即可上架<br/>收货后立即可执行的上架任务"}}
  e3 -.->|触发| d0
  d1{{"提供越库<br/>如果有订单在等收到的货，提示直接送到备货区"}}
  e3 -.->|触发| d1
  v0[/"asn.created"/]
  e1 -.->|事件| v0
  v1[/"receipt.arrival_exception"/]
  e2 -.->|事件| v1
  v2[/"receipt.discrepancy"/]
  e3 -.->|事件| v2
  v3[/"inspection.created"/]
  e3 -.->|事件| v3
  v4[/"inspection.decided"/]
  e5 -.->|事件| v4
  v5[/"receipt.closed"/]
  e6 -.->|事件| v5
  v6[/"asn.discrepancies"/]
  e6 -.->|事件| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4,e5,e7 opcional
```

<a id="proceso-acomodo"></a>

## 上架 (`acomodo`)

从收货区到存储库位（modules/inbound-putaway.ts 和 core/putaway-rules.ts）。 版本：出厂版。

| # | 阶段 | 命令 | 类型 | 状态 | 角色 | 条件 | 效果 |
|---|---|---|---|---|---|---|---|
| 1 | 预览与下发 | `receipt.release_putaway` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 2 | 送到中转区（两步） | `putaway.confirm` | 可选 | 已启用 | operator |  | 实际效果：启用，细节由设置 inbound.putaway_two_step 决定。 |
| 3 | 在库位确认 | `putaway.confirm`, `putaway.confirm_lpn` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 4 | 库位已满或暂停 | `putaway.report_full`, `putaway.pause` | 可选 | 已启用 | operator |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |

| 触发条件 | 阶段 | 创建什么 | 状态 | 效果 |
|---|---|---|---|---|
| 送往最终目的地的任务 | 送到中转区（两步） | 放到中转区时，会创建去最终库位的任务 | 已开启 | 仅作说明。这是两步上架的一部分：与该环节一起关闭。 |

| 事件 | 阶段 | 由谁读取 |
|---|---|---|
| `putaway.released` | 预览与下发 | 已订阅的 webhook（如有） |
| `putaway.overflow` | 在库位确认 | 已订阅的 webhook（如有） |
| `putaway.no_location` | 库位已满或暂停 | 已订阅的 webhook（如有） |

```mermaid
flowchart TD
  inicio(["开始：上架"])
  e0["1. 预览与下发<br/>receipt.release_putaway<br/>可选, 角色 supervisor"]
  e1["2. 送到中转区（两步）<br/>putaway.confirm<br/>可选, 角色 operator"]
  e2["3. 在库位确认<br/>putaway.confirm, putaway.confirm_lpn<br/>必需, 角色 operator"]
  e3["4. 库位已满或暂停<br/>putaway.report_full, putaway.pause<br/>可选, 角色 operator"]
  fin(["结束"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"送往最终目的地的任务<br/>放到中转区时，会创建去最终库位的任务"}}
  e1 -.->|触发| d0
  v0[/"putaway.released"/]
  e0 -.->|事件| v0
  v1[/"putaway.overflow"/]
  e2 -.->|事件| v1
  v2[/"putaway.no_location"/]
  e3 -.->|事件| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e3 opcional
```

<a id="proceso-conteo-ciclico"></a>

## 循环盘点 (`conteo_ciclico`)

计划盘点（ABC、按库区或商品）和事件触发盘点，含差异核实（modules/counts.ts）。 版本：出厂版。

| # | 阶段 | 命令 | 类型 | 状态 | 角色 | 条件 | 效果 |
|---|---|---|---|---|---|---|---|
| 1 | 安排盘点 | `count.program_set`, `count.program_generate`, `count.plan_create` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 2 | 事件触发的盘点 | `count.trigger`, `count.scan_triggers` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 3 | 盘点 | `count.submit` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 4 | 核对并应用差异 | `count.apply_variances`, `count.reject_variances` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |
| 5 | 关闭计划 | `count.plan_close` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |

| 触发条件 | 阶段 | 创建什么 | 状态 | 效果 |
|---|---|---|---|---|
| 拣货时库位为空 | 事件触发的盘点 | Conteo de la ubicación (empty_on_pick) | 已开启 | 实际效果：开启，细节由设置 count.event_triggers 决定。 |
| 余额为零 | 事件触发的盘点 | Conteo de la ubicación (zero_balance) | 已开启 | 实际效果：开启，细节由设置 count.event_triggers 决定。 |
| 拣货或补货时的差异 | 事件触发的盘点 | Conteo de la ubicación (pick_variance) | 已开启 | 实际效果：开启，细节由设置 count.event_triggers 决定。 |
| 余额低于下限 | 事件触发的盘点 | Conteo de la ubicación (below_min) | 已开启 | 实际效果：开启，细节由设置 count.event_triggers 决定。 |

| 事件 | 阶段 | 由谁读取 |
|---|---|---|
| `count.triggered` | 事件触发的盘点 | 已订阅的 webhook（如有） |
| `inventory.moved` | 核对并应用差异 | 已订阅的 webhook（如有） |

```mermaid
flowchart TD
  inicio(["开始：循环盘点"])
  e0["1. 安排盘点<br/>count.program_set, count.program_generate, count.plan_create<br/>可选, 角色 supervisor"]
  e1["2. 事件触发的盘点<br/>count.trigger, count.scan_triggers<br/>可选, 角色 supervisor"]
  e2["3. 盘点<br/>count.submit<br/>必需, 角色 operator"]
  e3["4. 核对并应用差异<br/>count.apply_variances, count.reject_variances<br/>必需, 角色 supervisor"]
  e4["5. 关闭计划<br/>count.plan_close<br/>可选, 角色 supervisor"]
  fin(["结束"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"拣货时库位为空<br/>Conteo de la ubicación (empty_on_pick)"}}
  e1 -.->|触发| d0
  d1{{"余额为零<br/>Conteo de la ubicación (zero_balance)"}}
  e1 -.->|触发| d1
  d2{{"拣货或补货时的差异<br/>Conteo de la ubicación (pick_variance)"}}
  e1 -.->|触发| d2
  d3{{"余额低于下限<br/>Conteo de la ubicación (below_min)"}}
  e1 -.->|触发| d3
  v0[/"count.triggered"/]
  e1 -.->|事件| v0
  v1[/"inventory.moved"/]
  e3 -.->|事件| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4 opcional
```

<a id="proceso-surtido-embarque"></a>

## 拣货与发运 (`surtido_embarque`)

从订单到货车：库存分配、波次、拣货、包装、装车和发运（modules/outbound*.ts、picking.ts、packing.ts 和 loads.ts）。 版本：出厂版。

| # | 阶段 | 命令 | 类型 | 状态 | 角色 | 条件 | 效果 |
|---|---|---|---|---|---|---|---|
| 1 | 接收订单 | `order.create` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |
| 2 | 分配库存 | `order.allocate` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |
| 3 | 规划装车 | `load.create`, `load.assign` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 4 | 下发（按波次或按订单） | `wave.plan`, `wave.release`, `order.release` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |
| 5 | 拣货 | `pick.confirm`, `pick.short`, `pick.location_empty`, `pick.substitute` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 6 | 包装 | `pack.open`, `pack.add`, `pack.close`, `pack.finish` | 可选 | 已启用 | operator |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 7 | 装车 | `load.start`, `load.scan` | 可选 | 已启用 | operator |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 8 | 关闭装车单时的封签 | `load.close` | 可选 | 已启用 | supervisor |  | 实际效果：启用，细节由设置 load.require_seal 决定。 |
| 9 | 发运 | `shipment.ship`, `load.ship` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |

| 触发条件 | 阶段 | 创建什么 | 状态 | 效果 |
|---|---|---|---|---|
| 关箱时打印标签 | 包装 | 把箱子标签发送到已配置的打印机 | 已开启 | 实际效果：开启，细节由设置 devices.print_on_pack_close 决定。 |
| 拣货前补货 | 下发（按波次或按订单） | 波次所需的补货任务 | 已开启 | 仅作说明。由波次模板决定（“先补货”选项）。 |

| 事件 | 阶段 | 由谁读取 |
|---|---|---|
| `order.created` | 接收订单 | 已订阅的 webhook（如有） |
| `wave.released` | 下发（按波次或按订单） | 已订阅的 webhook（如有） |
| `pick.short` | 拣货 | 已订阅的 webhook（如有） |
| `order.line_short` | 拣货 | 已订阅的 webhook（如有） |
| `load.closed` | 关闭装车单时的封签 | 已订阅的 webhook（如有） |
| `load.shipped` | 发运 | 已订阅的 webhook（如有） |
| `order.shipped` | 发运 | 已订阅的 webhook（如有） |

```mermaid
flowchart TD
  inicio(["开始：拣货与发运"])
  e0["1. 接收订单<br/>order.create<br/>必需, 角色 supervisor"]
  e1["2. 分配库存<br/>order.allocate<br/>必需, 角色 supervisor"]
  e2["3. 规划装车<br/>load.create, load.assign<br/>可选, 角色 supervisor"]
  e3["4. 下发（按波次或按订单）<br/>wave.plan, wave.release, order.release<br/>必需, 角色 supervisor"]
  e4["5. 拣货<br/>pick.confirm, pick.short, pick.location_empty, pick.substitute<br/>必需, 角色 operator"]
  e5["6. 包装<br/>pack.open, pack.add, pack.close, pack.finish<br/>可选, 角色 operator"]
  e6["7. 装车<br/>load.start, load.scan<br/>可选, 角色 operator"]
  e7["8. 关闭装车单时的封签<br/>load.close<br/>可选, 角色 supervisor"]
  e8["9. 发运<br/>shipment.ship, load.ship<br/>必需, 角色 supervisor"]
  fin(["结束"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> e8
  e8 --> fin
  d0{{"关箱时打印标签<br/>把箱子标签发送到已配置的打印机"}}
  e5 -.->|触发| d0
  d1{{"拣货前补货<br/>波次所需的补货任务"}}
  e3 -.->|触发| d1
  v0[/"order.created"/]
  e0 -.->|事件| v0
  v1[/"wave.released"/]
  e3 -.->|事件| v1
  v2[/"pick.short"/]
  e4 -.->|事件| v2
  v3[/"order.line_short"/]
  e4 -.->|事件| v3
  v4[/"load.closed"/]
  e7 -.->|事件| v4
  v5[/"load.shipped"/]
  e8 -.->|事件| v5
  v6[/"order.shipped"/]
  e8 -.->|事件| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e5,e6,e7 opcional
```

<a id="proceso-reabasto"></a>

## 补货 (`reabasto`)

从存储区补满拣货库位：最低和最高量、紧急补货以及来源缺货（modules/replenish.ts）。 版本：出厂版。

| # | 阶段 | 命令 | 类型 | 状态 | 角色 | 条件 | 效果 |
|---|---|---|---|---|---|---|---|
| 1 | 上下限规则 | `replenish.rule_set` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |
| 2 | 生成任务 | `replenish.generate` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |
| 3 | 紧急补货 | `replenish.urgent` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 4 | 确认补货 | `replenish.confirm` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 5 | 来源缺货 | `replenish.short` | 可选 | 已启用 | operator |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |

| 触发条件 | 阶段 | 创建什么 | 状态 | 效果 |
|---|---|---|---|---|
| 盘点来源 | 来源缺货 | 来源库位盘点 | 已开启 | 仅作说明。由流程“循环盘点”的触发器“拣货或补货时的差异”控制。 |

| 事件 | 阶段 | 由谁读取 |
|---|---|---|
| `replenish.no_source` | 生成任务 | 已订阅的 webhook（如有） |
| `count.triggered` | 来源缺货 | 已订阅的 webhook（如有） |

```mermaid
flowchart TD
  inicio(["开始：补货"])
  e0["1. 上下限规则<br/>replenish.rule_set<br/>必需, 角色 supervisor"]
  e1["2. 生成任务<br/>replenish.generate<br/>必需, 角色 supervisor"]
  e2["3. 紧急补货<br/>replenish.urgent<br/>可选, 角色 supervisor"]
  e3["4. 确认补货<br/>replenish.confirm<br/>必需, 角色 operator"]
  e4["5. 来源缺货<br/>replenish.short<br/>可选, 角色 operator"]
  fin(["结束"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"盘点来源<br/>来源库位盘点"}}
  e4 -.->|触发| d0
  v0[/"replenish.no_source"/]
  e1 -.->|事件| v0
  v1[/"count.triggered"/]
  e4 -.->|事件| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e4 opcional
```

<a id="proceso-devoluciones"></a>

## 退货 (`devoluciones`)

客户退货（RMA）、逐件检验、销毁和退供应商（modules/returns.ts）。 版本：出厂版。

| # | 阶段 | 命令 | 类型 | 状态 | 角色 | 条件 | 效果 |
|---|---|---|---|---|---|---|---|
| 1 | 批准退货（RMA） | `rma.create` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 2 | 在退货台收货 | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 3 | 检验 | `rma.inspect` | 可选 | 已启用 | operator |  | 实际效果：启用，细节由设置 returns.inspection_required 决定。 |
| 4 | 销毁或退供应商 | `disposal.create`, `rtv.create`, `rtv.pick`, `rtv.ship` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 5 | 关闭退货 | `rma.close` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |

| 事件 | 阶段 | 由谁读取 |
|---|---|---|
| `rma.created` | 批准退货（RMA） | 已订阅的 webhook（如有） |
| `rma.line_received` | 在退货台收货 | 已订阅的 webhook（如有） |
| `rma.inspected` | 检验 | 已订阅的 webhook（如有） |
| `inventory.disposed` | 销毁或退供应商 | 已订阅的 webhook（如有） |
| `rtv.shipped` | 销毁或退供应商 | 已订阅的 webhook（如有） |
| `rma.closed` | 关闭退货 | 已订阅的 webhook（如有） |

```mermaid
flowchart TD
  inicio(["开始：退货"])
  e0["1. 批准退货（RMA）<br/>rma.create<br/>可选, 角色 supervisor"]
  e1["2. 在退货台收货<br/>rma.receive_open, rma.receive_line, rma.receive_close<br/>必需, 角色 operator"]
  e2["3. 检验<br/>rma.inspect<br/>可选, 角色 operator"]
  e3["4. 销毁或退供应商<br/>disposal.create, rtv.create, rtv.pick, rtv.ship<br/>可选, 角色 supervisor"]
  e4["5. 关闭退货<br/>rma.close<br/>必需, 角色 supervisor"]
  fin(["结束"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  v0[/"rma.created"/]
  e0 -.->|事件| v0
  v1[/"rma.line_received"/]
  e1 -.->|事件| v1
  v2[/"rma.inspected"/]
  e2 -.->|事件| v2
  v3[/"inventory.disposed"/]
  e3 -.->|事件| v3
  v4[/"rtv.shipped"/]
  e3 -.->|事件| v4
  v5[/"rma.closed"/]
  e4 -.->|事件| v5
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e2,e3 opcional
```

<a id="proceso-traspasos"></a>

## 调拨 (`traspasos`)

同一组织的仓库之间调拨，在途库存可见（modules/transfers.ts）。 版本：出厂版。

| # | 阶段 | 命令 | 类型 | 状态 | 角色 | 条件 | 效果 |
|---|---|---|---|---|---|---|---|
| 1 | 创建调拨 | `inventory.transfer_create` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |
| 2 | 发送 | `inventory.transfer_ship` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |
| 3 | 在目的地收货 | `inventory.transfer_receipt_start`, `inventory.transfer_receive` | 必需 | 已启用 | operator |  | 始终发生：这是系统的一部分。 |
| 4 | 关闭并说明差异 | `inventory.transfer_close` | 必需 | 已启用 | supervisor |  | 始终发生：这是系统的一部分。 |

| 触发条件 | 阶段 | 创建什么 | 状态 | 效果 |
|---|---|---|---|---|
| 多出时盘点 | 在目的地收货 | 多到货时盘点来源库位 | 已开启 | 仅作说明。始终要求：多收几乎总是来源端的录入错误。 |

| 事件 | 阶段 | 由谁读取 |
|---|---|---|
| `transfer.shipped` | 发送 | 已订阅的 webhook（如有） |
| `transfer.received` | 在目的地收货 | 已订阅的 webhook（如有） |
| `transfer.closed` | 关闭并说明差异 | 已订阅的 webhook（如有） |

```mermaid
flowchart TD
  inicio(["开始：调拨"])
  e0["1. 创建调拨<br/>inventory.transfer_create<br/>必需, 角色 supervisor"]
  e1["2. 发送<br/>inventory.transfer_ship<br/>必需, 角色 supervisor"]
  e2["3. 在目的地收货<br/>inventory.transfer_receipt_start, inventory.transfer_receive<br/>必需, 角色 operator"]
  e3["4. 关闭并说明差异<br/>inventory.transfer_close<br/>必需, 角色 supervisor"]
  fin(["结束"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"多出时盘点<br/>多到货时盘点来源库位"}}
  e2 -.->|触发| d0
  v0[/"transfer.shipped"/]
  e1 -.->|事件| v0
  v1[/"transfer.received"/]
  e2 -.->|事件| v1
  v2[/"transfer.closed"/]
  e3 -.->|事件| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
```

<a id="proceso-integraciones"></a>

## 集成与事件 (`integraciones`)

从收件箱进来的内容（每条消息按其映射转成一条命令），以及从 outbox 经 webhook 发出的内容（modules/integrations.ts）。 版本：出厂版。

| # | 阶段 | 命令 | 类型 | 状态 | 角色 | 条件 | 效果 |
|---|---|---|---|---|---|---|---|
| 1 | 发布消息映射 | `mapping.publish` | 必需 | 已启用 | admin |  | 始终发生：这是系统的一部分。 |
| 2 | 接收消息到收件箱 | `order.create`, `asn.create`, `item.create` | 必需 | 已启用 | integration |  | 始终发生：这是系统的一部分。 |
| 3 | 重新处理出错的消息 | `integration.reprocess` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 4 | 订阅 webhook | `webhook.subscribe` | 可选 | 已启用 | admin |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |
| 5 | 发布库存快照 | `inventory.publish_snapshot` | 可选 | 已启用 | supervisor |  | 仅作说明：关闭它、修改其角色或条件都不会改变系统的行为。 |

| 触发条件 | 阶段 | 创建什么 | 状态 | 效果 |
|---|---|---|---|---|
| 投递到 webhook | 订阅 webhook | outbox 的每个事件都会发送到已订阅的 webhook，失败会重试 | 已开启 | 仅作说明。始终启用：通过订阅控制（webhook.subscribe 和 webhook.deactivate）。 |

| 事件 | 阶段 | 由谁读取 |
|---|---|---|
| `order.created` | 接收消息到收件箱 | 已订阅的 webhook（如有） |
| `asn.created` | 接收消息到收件箱 | 已订阅的 webhook（如有） |
| `item.created` | 接收消息到收件箱 | 已订阅的 webhook（如有） |
| `inventory.snapshot` | 发布库存快照 | 已订阅的 webhook（如有） |

```mermaid
flowchart TD
  inicio(["开始：集成与事件"])
  e0["1. 发布消息映射<br/>mapping.publish<br/>必需, 角色 admin"]
  e1["2. 接收消息到收件箱<br/>order.create, asn.create, item.create<br/>必需, 角色 integration"]
  e2["3. 重新处理出错的消息<br/>integration.reprocess<br/>可选, 角色 supervisor"]
  e3["4. 订阅 webhook<br/>webhook.subscribe<br/>可选, 角色 admin"]
  e4["5. 发布库存快照<br/>inventory.publish_snapshot<br/>可选, 角色 supervisor"]
  fin(["结束"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"投递到 webhook<br/>outbox 的每个事件都会发送到已订阅的 webhook，失败会重试"}}
  e3 -.->|触发| d0
  v0[/"order.created"/]
  e1 -.->|事件| v0
  v1[/"asn.created"/]
  e1 -.->|事件| v1
  v2[/"item.created"/]
  e1 -.->|事件| v2
  v3[/"inventory.snapshot"/]
  e4 -.->|事件| v3
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e3,e4 opcional
```

