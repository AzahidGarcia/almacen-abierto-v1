<!-- fuente: docs/procesos/entradas.md 11d0ae567a04 -->
# 入库：收货、质检与上架

[Español](../../procesos/entradas.md) · [English](../../en/procesos/entradas.md) · **简体中文** · [日本語](../../ja/procesos/entradas.md) · [Português](../../pt-BR/procesos/entradas.md) · [Deutsch](../../de/procesos/entradas.md)

这是 almacen-abierto 入库模块的流程文档。写法就像实施顾问在现场梳理完流程后留下的那样：
真实的月台上发生什么、哪里会出错、由谁解决、要配置什么。
文末是对照代码的差距矩阵和尚未完成的事项。

整体设计都是原创的。第 6 节的公开资料只用来对照流程和异常目录。

---

## 1. 角色

| 角色 | 在入库中做什么 | almacen-abierto 中的典型权限 |
|---|---|---|
| 收货员 / 月台操作员 | 打开收货单，扫码，录入批次、效期、序列号、温度和破损；月台拒收；接收未知商品 | `receipt.receive_line`、`receipt.open`、`receipt.close`（角色 `operator`） |
| 叉车司机 / 上架员 | 把收到的货送到库位；库位满了就上报；中途暂停作业 | `putaway.confirm`（角色 `operator`） |
| 收货主管 | 按短少关闭，批准例外，处理差异和调查，审核并下发上架 | `asn.*`、`receipt.*`、`approval.decide`（角色 `supervisor`） |
| 质检（QA） | 对冻结的货物出检验结论：合格、不合格或部分合格；安排退货 | `receipt.inspection_decide`、`receipt.return_to_vendor`（目前包含在 `receipt.*` 里；可以单独给一个质检角色） |
| 采购 / 主数据 | 创建采购订单和商品；处理短少和未知商品 | `asn.create`、`item.create` |
| 外部系统（ERP、EDI） | 发送 ASN、采购订单和调拨 | 角色 `integration`（`asn.create`） |

四眼原则：超出策略的操作（多收、非预期商品、剩余效期短、无预约卸货、更正别人的录入）
要由申请人以外的另一个人批准。

---

## 2. 流程与变体目录

### 2.1 预期单据

| 流程 | 变体 | 怎么做 | 命令 |
|---|---|---|---|
| 到货通知（ASN） | 供应商通过 EDI/API/导入发送；按批次和效期分行，也可以带上每个托盘的标签（LPN/SSCC） | 登记即将到达的货物 | `asn.create`（`docKind: asn`） |
| 没有 ASN 的采购订单 | 供应商不发通知（便利店、汽配、小供应商中很常见） | 按采购订单收货 | `asn.create`（`docKind: purchase_order`）和带 `poNumber` 的 `receipt.open` |
| 仓库间调拨 | 来源仓库发运，目标仓库收货 | 挂接：调拨模块调用 `asn.expect_transfer`；关闭时发出带差异的 `transfer.received` | `asn.expect_transfer`、带 `transferNumber` 的 `receipt.open` |
| 盲收 | 没有单据（便利店、直送、线路退货） | 不带单号打开收货单 | 不带单据的 `receipt.open` |
| 取消 | 单据上的货不会再来 | 只有还没开始收货时才行 | `asn.cancel` |

### 2.2 月台收货

1. **货车到达。** 查找单据的预约。结果：准时、迟到、提前或无预约。
   预约标记为“已到达”。如果策略要求，无预约卸货需要审批。
2. 在月台（收货类型的库位）**打开收货单**。
3. **逐行录入：**按件、按箱（计量单位或箱上的条码）或按整托
   （扫一次 LPN 标签就收下 ASN 为该托盘通知的所有行）。
4. 每行**自动检查**（见异常）。
5. 在月台**入库**，生成一条不可更改的流水，同时产生上架任务，
   带建议库位和理由。
6. **结束收货。**全部到齐时单据关闭。如果还缺货，单据保持“收货中”，
   等下一次送货（分多次到货的部分收货），或由主管按短少关闭。
7. **关闭单据。**每一处短少和多收都记为差异，并通过事件（`asn.discrepancies`）
   通知采购、供应商或来源仓库。

### 2.3 质检

- **检验冻结（QA hold）：**收到的货进入隔离状态，并产生一张检验单（`INS-000001`）。
  策略可以按商品、类别、货主、仓库或组织配置，也可以按供应商配置。
- **抽样：**按百分比（向上取整，至少 1）或固定数量。
- **检验结论：**合格（全部转为可用并上架）、不合格（全部转为破损或冻结待退）
  或部分合格（一部分合格，一部分不合格）。
- **退供应商：**用一条原因为 `return_to_vendor` 的出库流水把不合格品移出仓库。
- **例外冻结：**仓库这样配置时，温度超出范围或剩余效期太短也会产生检验单，并带上原因。

### 2.4 系统指引上架

查找库位的顺序：

1. **按状态：**破损或冻结的去退货区或隔离区；隔离的去隔离区。绝不进存储区。
2. **同托盘放一起：**同一个 LPN 上的货去同一个目的地。
3. **ABC 速度：**按 A、B、C 类划分库区（属性 `abc_class` 或 90 天内的拣货件数）。
4. **常规策略**（原本就有）：商品的固定库位，与同一商品/批次合并，
   按行走顺序的第一个空库位（最近的），任何有容量的库位；可按商品或类别设置首选库区。
5. **溢出：**没有位置时，去仓库的溢出库位，并发出提醒。连溢出库位也没有时，
   任务没有目的地，并发出提醒。

变体：一步上架；两步上架（先到中转区再到最终库位）；扫一次就整托上架；
立即下发或手动下发（主管查看预览、更改目的地后下发）。

### 2.5 收货时越库

收到一件可用的货，而某个未完成订单正等着它时，返回结果里会带上候选订单（`crossdock`）。
主管或操作员用 `crossdock.direct`（场院模块）把它直接送去备货。可以按层级关闭。

---

## 3. 异常（现场会出的问题）及处理方式

| # | 异常 | 系统怎么做 | 由谁解决 | 设置 |
|---|---|---|---|---|
| E1 | 多收 | 在容差内照收；关闭时记为“多收”。超出容差：申请审批或拒收 | 主管批准 | `inbound.over_receipt_tolerance_pct`、`inbound.over_receipt_action` |
| E2 | 少收 | 单据保持收货中；主管按短少关闭；每处短少都有记录，并发出 `asn.discrepancies` | 主管、采购 | — |
| E3 | 单据里没有的商品 | 拒收（默认）、申请审批，或接收并留下一条未处理差异 | 主管 | `inbound.unexpected_item_action` |
| E4 | 未知商品（未建档） | `receipt.receive_unknown`：用一个通配商品 `DESCONOCIDO` 冻结在待处理库位，并开一个调查。识别后结案（改归到真实商品并生成上架），或退回结案 | 主管、主数据 | `inbound.unknown_item_location` |
| E5 | 条码扫不出 | 手动输入 SKU（`keyed`）；留下一条未处理差异，用于重新贴标或索赔。可以按商品禁止。在 RF 上只有 SKU 没扫出来时才标记 | 收货员、主管 | `inbound.allow_keyed_entry` |
| E6 | 缺批次或效期 | 补录之前不能收货 | 收货员 | 商品的管控项 |
| E7 | 产品已过期 | 不收；记为月台拒收 | 收货员 | — |
| E8 | 剩余效期低于最低要求 | 拒收、冻结待质检，或申请审批 | 主管/质检 | `inbound.min_shelf_life_days`、`inbound.short_shelf_life_action` |
| E9 | 批次与通知不符 | 照收，并留下一条未处理差异，与供应商核对 | 主管 | — |
| E10 | 序列号重复、缺失，或一个序列号对应多件 | 不收，提示信息会说明重复的序列号在哪里 | 收货员 | 商品的序列号管控 |
| E11 | 货物破损 | 把破损数量单独分出并注明原因，进入破损状态，送去退货区，并计入单据（已收和破损） | 收货员、主管 | — |
| E12 | 缺温度或温度超出范围 | 没有温度不收；超出范围的拒收或冻结待质检 | 收货员、质检 | `inbound.require_temperature`、`inbound.temperature_range_c`、`inbound.temperature_out_of_range_action` |
| E13 | 月台拒收 | `receipt.refuse`：不进库存，留下一条带原因的差异，并在单据上计为拒收 | 收货员 | — |
| E14 | 迟到、提前或无预约到达 | 记录并发出 `receipt.arrival_exception`；无预约可以要求审批 | 主管 | `inbound.appointment_policy`、`inbound.arrival_tolerance_minutes` |
| E15 | 某行收错（数量、商品、批次、效期、序列号） | `receipt.correct_line`：用一条人为差错流水冲回，该行作废并注明原因，再收正确的一行；单据随之调整。超出时间窗口或改别人的录入需要审批。已经上架的不能在这里更正 | 收货员 / 主管 | `inventory.correction_window_hours`、`inventory.adjust_approval_threshold_units` |
| E16 | 整张收货单录错 | `receipt.void`（原本就有），需审批；现在还会取消检验单并关闭调查 | 主管 | — |
| E17 | 托盘标签重复 | 在别处还有库存的 LPN 不能重复使用 | 收货员 | — |
| E18 | 建议库位已满或被占用 | `putaway.report_full` 建议另一个库位并记录下来；操作员也可以扫另一个库位并注明原因，系统会校验该库位类型是否适合这种状态 | 上架员 | — |
| E19 | 没有可用库位 | 去溢出库位并提醒（`putaway.overflow`）；没有溢出库位时，任务没有目的地并提醒（`putaway.no_location`） | 主管 | `inbound.putaway_overflow_location` |
| E20 | 操作员中途暂停任务 | 带原因的 `putaway.pause`：已完成的保留，剩下的释放给别人 | 上架员 | — |
| E21 | 冻结货物分两处上架 | 不允许：冻结的货要整批放到一个库位，方便质检找到 | 上架员 | — |
| E22 | 上架做到一半时出检验结论 | 不允许，必须先完成上架 | 质检 | — |

---

## 4. 配置（多级设置）

全部用 `setting.set` 在适用的层级（商品、类别、货主、仓库或组织）上设置，可以在“设置”里看到。

| 设置 | 默认值 | 用途 |
|---|---|---|
| `inbound.over_receipt_tolerance_pct` | 0 | 多收容差 |
| `inbound.over_receipt_action` | approve | 超出容差时：审批或拒收 |
| `inbound.unexpected_item_action` | reject | 单据里没有的商品 |
| `inbound.min_shelf_life_days` | 0 | 收货的最短剩余效期 |
| `inbound.short_shelf_life_action` | reject | 拒收、冻结或审批 |
| `inbound.require_temperature` | false | 要求录入温度 |
| `inbound.temperature_range_c` | （空） | 可接受的范围 |
| `inbound.temperature_out_of_range_action` | reject | 拒收或冻结 |
| `inbound.allow_keyed_entry` | true | 扫不出时允许手动输入 |
| `inbound.appointment_policy` | warn | 无预约到达 |
| `inbound.arrival_tolerance_minutes` | 30 | “准时”的时间窗口 |
| `inbound.receive_to_quarantine` | false | 全部收为冻结（原本就有；现在会产生检验单） |
| `inbound.qa_inspection` | 不要求 | 按商品、类别、货主、仓库检验 |
| `inbound.qa_inspection_by_supplier` | [] | 按供应商检验和抽样 |
| `inbound.unknown_item_location` | （月台） | 未知商品放在哪里 |
| `inbound.crossdock_mode` | suggest | 提示越库 |
| `inbound.putaway_strategy`、`inbound.putaway_zone_codes` | — | 常规策略（原本就有） |
| `inbound.putaway_abc_zones` | {} | 按速度划分的库区 |
| `inbound.putaway_overflow_location` | （空） | 溢出 |
| `inbound.putaway_two_step`、`inbound.putaway_staging_location` | false | 两步上架 |
| `inbound.putaway_release` | immediate | 由主管手动下发 |

### 各类作业的配置方式

- **便利店 / 购物中心（门店收货）：**几乎都没有 ASN。盲收或按采购订单收；
  `appointment_policy: none`；`putaway_release: immediate`；直接上架到货架的固定库位；
  乳制品和冷冻品设温度范围；按类别设最短剩余效期。
- **配送仓库：**通过 EDI 收 ASN，每个托盘带 LPN；预约用
  `appointment_policy: warn` 或 `approve`；按类别设容差；按 ABC 上架，
  大库房用两步上架，配置溢出库位。
- **3PL：**以上全部按货主（客户）设置。按供应商检验，对敏感客户手动下发上架。
- **医药 / 食品：**按类别强制检验，按百分比抽样；最短剩余效期不足时冻结；
  温度范围超标时冻结待质检；退供应商。

证明这些场景可用的测试：`apps/server/test/entradas.test.ts`（29 个用例）
和五个行业的演示模拟器（`test/demo.test.ts`）。

---

## 5. 发出的事件

`asn.created`、`receipt.arrival_exception`、`receipt.discrepancy`（每条记录一次）、
`receipt.refused`、`receipt.unknown_item`、`receipt.line_corrected`、
`receipt.closed`（现在带 `documentStatus`）、`asn.discrepancies`、
`transfer.received`、`inspection.created`、`inspection.decided`、
`inbound.returned_to_vendor`、`putaway.overflow`、`putaway.no_location`、
`putaway.released`。

---

## 6. 参考的公开资料

只用来对照流程目录；没有照抄文字或页面。

1. Hopstack, *Warehouse Receiving Process: Steps, Best Practices & Optimization Guide* — 收货类型和月台异常（OS&D、条码、序列号、温度）。https://www.hopstack.io/blog/improve-the-warehouse-receiving-process
2. SPS Commerce, *HEAR Framework: How Warehouse Receiving Actually Works* — 对 ASN 的依赖和单据错误。https://www.spscommerce.com/community/articles/hear-framework-how-warehouse-receiving-actually-works
3. Racklify, *Warehouse Putaway: Choose Locations, Confirm Moves and Handle Exceptions* — 系统指引上架、固定库位与灵活库位；库位已满、溢出、标签扫不出。https://racklify.com/encyclopedia/warehouse-putaway-choose-locations-confirm-moves-and-handle-exceptions/
4. Extensiv, *Understanding Directed Putaway Logic* — 规则顺序、商品/批次混放、没有库位时怎么办。https://help.extensiv.com/en_US/3pl-warehouse-manager-inventory-management/understanding-directed-putaway-logic
5. Microsoft Learn, *Quality acceptance sampling* — 按数量或百分比抽样，质检单。https://learn.microsoft.com/en-us/dynamics365/supply-chain/inventory/quality-acceptance-sampling
6. iFactory, *Incoming Inspection Process with AI Sampling and Skip Lots* — 抽样方案、按供应商的规则、检验结论和退货。https://ifactoryapp.com/quality-control-management/incoming-inspection-process-ai-sampling-skip-lots
7. Racklify, *How to Check Minimum Remaining Shelf Life at Retail Delivery* — 收货时的最短剩余效期。https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
8. 维多利亚州政府（澳大利亚），*Receiving food deliveries* — 收货温度和拒收不安全的送货。https://dofoodsafely.health.vic.gov.au/index.php/en/component/topics/section/receiving-food-deliveries

---

## 7. 差距矩阵

**之前**的状态 = 基础分支（原来的 `inbound.ts`）。**之后**的状态 = 本分支。
证据：`apps/server/test/entradas.test.ts` 里的测试（另有说明的除外）、命令或页面。
引号里是测试名称，保留西班牙语原文，方便在代码里搜索。

| 流程 / 异常 | 之前 | 之后 | 证据 |
|---|---|---|---|
| 按 ASN 收货 | 满足 | 满足 | `inbound.test.ts` "recibe, sugiere acomodo..." |
| 没有 ASN 时按采购订单收货 | 缺失 | 满足 | "orden de compra sin ASN, recibida por caja" |
| 盲收 | 满足 | 满足 | "recepción ciega y tarima completa" |
| 调拨收货（挂接） | 缺失 | 满足（挂接） | "traspaso entre almacenes"；`asn.expect_transfer`，事件 `transfer.received` |
| 按件 / 按箱（显式计量单位） | 部分（只能按箱码） | 满足 | "orden de compra sin ASN..."（uom CAJA 和箱码；不存在的单位会被拒绝） |
| 扫一次 LPN 整托收货 | 缺失 | 满足 | `receipt.receive_lpn`；"recepción ciega y tarima completa" |
| 分多次到货的部分收货 | 缺失（关闭第一张收货单时 ASN 就关了） | 满足 | "un ASN se recibe en varias entregas parciales" |
| E1 带容差和审批的多收 | 满足（只能审批） | 满足（审批或拒收；记录多收） | "sobre-recepción..." |
| E2 少收、按短少关闭并通知 | 部分（差异只在事件里，没有记录也没有受控的关闭） | 满足 | "cierre con faltante..."；`asn.close_short` |
| E3 ASN 里没有的商品 | 部分（只能拒收） | 满足 | "artículo que no viene en el ASN..." |
| E4 未知商品 + 调查 | 缺失 | 满足 | "artículo desconocido..."；`receipt.receive_unknown`、`receipt.resolve_unknown` |
| E5 条码扫不出 | 缺失 | 满足 | "código que no lee..."；RF 会标记手动输入的条码 |
| E6 缺批次或效期 | 满足 | 满足 | "lote o caducidad faltante..." |
| E7 已过期 | 缺失 | 满足 | 同上 |
| E8 剩余效期低于最低要求 | 缺失 | 满足（拒收、冻结或审批） | 同上 |
| E9 批次与通知不符 | 缺失 | 满足 | "lote distinto al que anuncia el ASN" |
| E10 序列号重复 | 部分（移动之后才报通用错误） | 满足 | "serie duplicada o faltante" |
| E11 带原因的破损 | 缺失 | 满足 | "mercancía dañada..." |
| E12 温度超出范围 | 部分（只要求录入） | 满足 | "temperatura fuera de rango..." |
| E13 月台拒收 | 缺失 | 满足 | "rechazo en andén..."；`receipt.refuse` |
| E14 迟到或无预约 | 缺失 | 满足 | "llegada tarde, sin cita..." |
| E15 带审计冲回的单行更正 | 部分（只能整单作废，或用 `movement.correct` 但不调整单据和行） | 满足 | "corregir una línea mal recibida..." |
| E16 作废收货单 | 满足 | 满足（另外清理检验单和调查） | `inbound.test.ts` "anular una recepción..." |
| E17 LPN 重复 | 缺失 | 满足 | "recepción ciega y tarima completa" |
| 检验冻结（QA hold） | 部分（有隔离但没有检验记录） | 满足 | "retención por política de la clase..." |
| 按商品或类别抽样（百分比） | 缺失 | 满足 | 同上 |
| 按供应商抽样（固定数量） | 缺失 | 满足 | "muestreo por proveedor..." |
| 检验结论：合格 / 不合格 / 部分合格 | 缺失（手动改状态） | 满足 | 同上 |
| 放行、转为破损、退供应商 | 部分（手动 `inventory.change_status`） | 满足 | 同上；`receipt.return_to_vendor` |
| 可按层级编辑的上架规则 | 部分（固定、合并、空库位、库区） | 满足 | `core/putaway-rules.ts` |
| 按类别的首选库区 | 满足 | 满足 | `inbound.putaway_zone_codes`（原有） |
| 最近的空库位 | 部分（行走顺序） | 部分（一样：行走顺序，没有坐标） | `core/putaway.ts` |
| 按 ABC 速度 | 缺失 | 满足 | "velocidad ABC..." |
| 按状态（破损去退货区） | 缺失 | 满足 | "mercancía dañada..."（建议 DEV-01，并拒绝存储区） |
| 下发前预览 | 部分（按商品给建议） | 满足 | "vista previa y liberación manual..."；“收货管理”页面 |
| 两步上架 | 缺失 | 满足 | "acomodo en dos pasos..." |
| 整个 LPN 上架 | 缺失 | 满足 | `putaway.confirm_lpn`；"recepción ciega y tarima completa" |
| E18 建议库位已满 / 校验另选的库位 | 部分（自由填写原因，不校验类型） | 满足 | "ubicación sugerida llena..." |
| E19 没有库位：溢出并提醒 | 部分（任务没有目的地，也不提醒） | 满足 | "sin ubicación disponible..." |
| E20 任务做到一半 | 部分（`task.release` 不带原因） | 满足 | "el operador deja la tarea a medias..." |
| 收货时提示越库 | 部分（只能另外查询） | 满足 | "al recibir algo que un pedido espera..." |
| 主管页面 | 缺失 | 满足 | `apps/web/src/pages/Recepcion.tsx`，路由 `/recepcion`；"el tablero del supervisor..." |
| RF 流程（收货、托盘、拒收、未知商品、整托上架、检验） | 部分（收货和上架） | 满足 | `modules/ui.ts`；"cada paso de cada flujo RF es un campo real..." |

---

## 8. 留待下一轮（实话实说）

- **变重（catch weight）**：收货时已经录入实际重量（`receipt.receive_line` 中的 `actualWeightKg`），并按标称重量和容差校验。还不能从 GS1-128 标签（AI 310n）读取重量。
- **按实际重量算容量**：建议库位时已经校验目标库位的重量和体积（`core/location-rules.ts`，由 `core/putaway.ts` 调用），但用的是主数据里的重量和尺寸：变重商品按标称重量计算，而不是录入的实际重量。
- 按距离或坐标算的**真正“最近”**：目前用的是行走顺序（`pick_sequence`）。
- **统计抽样**（AQL 表、检验水平、根据供应商历史跳批）：目前只有百分比或固定数量。
- 破损或未知商品的**照片和证据**：没有附件。
- **供应商指标**（ASN 履约、短少、破损、向供应商收费）：数据已经存在 `receipt_discrepancy` 里；还缺报表。
- 收货时打 LPN **标签**（打印在月台码好的托盘的标签），以及**任务交叉**（同一趟上架又拣货）。
- 不经确认的**自动越库**，以及整托到货的越库：`crossdock.direct`（yard.ts）移动时不带 LPN，
  所以目前对带 LPN 收货的货物会失败。需要由场院模块调整。
- **替换行需要审批的单行更正**（例如超出容差）：目前会被拒绝并给出清楚的提示；
  还缺一次同时覆盖两件事的审批。
- **盲收的预约策略：**目前只在有单据时检查。
- **演示模拟器**用 `inventory.change_status` 解除隔离，所以演示数据里会留下待处理的检验单。
  最好改成 `receipt.inspection_decide`（模拟器文件，不在本模块内）。
- **调查任务：**放在 `receipt_discrepancy` 里（有状态和负责人），不放在 `wms.task` 队列里，
  以免改动其他模块也在用的任务类型 `CHECK`。如果以后统一队列，再迁移过去。
