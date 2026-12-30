<!-- fuente: docs/procesos/carga.md f3d0c08f64ef -->
# 装车与发运

[Español](../../procesos/carga.md) · [English](../../en/procesos/carga.md) · **简体中文** · [日本語](../../ja/procesos/carga.md) · [Português](../../pt-BR/procesos/carga.md) · [Deutsch](../../de/procesos/carga.md)

模块：装车规划（load building）、扫码实物装车、加封签关闭、离场、单据和发运通知。

本文基于 WMS 现场实施的经验写成：月台上的人在做什么、哪里会出错、出错时系统应该怎么说。文末的公开资料只用来对照流程；没有任何文字、页面或代码来自供应商。

## 1. 在系统中的位置

- 模块 `apps/server/src/modules/loads.ts`（命令 `load.*` 和查询 `view.loads`、`view.load`、`view.load_documents`）。
- 可打印单据在 `apps/server/src/modules/load-documents.ts`。
- 整车 856 在 `apps/server/src/integrations/x12-load.ts`，接入现有的 X12 856 订阅。
- 迁移 `050_loads.sql`：表 `load`、`load_stop`、`load_order`、`load_container`。
- 页面 `apps/web/src/pages/Cargas.tsx`（菜单 **作业 → 装车**）和 `ui.ts` 里的 RF 流程 **扫码装车**。
- 测试：`apps/server/test/loads.test.ts`。

重要的设计决策：**装车不移动库存**。已包装的货物一直留在备货库位，直到 `load.ship` 调用 `shipment.ship`，由后者把库存出掉。这样，取消或重新打开装车单不会留下需要冲回的流水，账也始终平衡。

第二个决策：**一个订单整单装在同一个装车单、同一个停靠点上**。分配按订单进行（即使是扫描它的某一个箱子来分配），因为 `shipment.ship` 会把订单已拣的全部货物一起发运；把一个订单拆到两辆车上会让库存出错。见待办。

## 2. 流程目录

### 2.1 装车规划（load building）

谁来做：运输计划员或发运主管。

录入什么：
- 装车单号（自动生成的 `CAR-000001`，或运输系统里的单号）。
- 承运商、司机。
- 车型：厢式货车、冷藏车、平板车或轻型货车，以及其载重（kg）、容积（m³）和托盘位。没有录入的限值就不检查。
- 挂车号和车牌号，作为文本。留有一个自由的 `trailer_id` 字段，以后用来与场院管理关联。
- 月台（发运或备货库位）。
- 发车时间窗（从 / 最晚）。
- 停靠点及送货顺序（1 最先送）。可以添加停靠点和调整顺序。

变体：
- 多个停靠点的配送路线（便利店、药店、汽配）。
- 送往单一目的地的整车（客户的配送中心、3PL）。
- 不加封签的最后一公里轻型货车（通过设置把封签改为可选）。
- 拣货前规划：分配未完成的订单，用商品重量估算重量；包装后改用箱子的实际重量。

分配：把订单分配到一个停靠点，按订单号或扫描它的某个容器。分配时会重新计算重量、体积和托盘位，并与车辆对比。

可配置（多级，`setting.set`）：
- `load.capacity_rule`：超出车辆容量时 `block`（默认）或 `warn`。
- `load.allow_partial_orders`：是否允许装上只拣了一部分的订单（按仓库或按货主）。

规划时的例外：
| 例外 | 系统怎么做 |
|---|---|
| 发车时间窗颠倒 | 拒绝：“出发时间窗的结束早于开始。” |
| 月台不是发运月台 | 拒绝。 |
| 停靠点顺序重复 | 拒绝。 |
| 订单已在这个或另一个装车单上 | 拒绝，并说明它在哪个装车单和停靠点。 |
| 订单已取消或已发运 | 拒绝。 |
| 两个货主有相同的订单号（3PL） | 要求扫描一个箱子来分配。 |
| 超出重量、体积或托盘位 | 按 `load.capacity_rule` 拦截或提醒，并给出确切数据（“装车重 20 kg，而厢式货车只能承载 15 kg”）。 |
| 改路线（停靠点顺序） | `load.stop_resequence`，需填原因；只有车上什么都没装时才行。 |
| 移除一个订单 | `load.unassign`，需填原因；如果已有箱子装上车，要先卸下。 |

### 2.2 实物装车（扫码）

谁来做：叉车司机或装车工拿着扫码枪；主管处理例外。

RF 流程 **扫码装车**：扫描装车单，扫描月台，然后逐个扫描装上车的箱子或托盘。打印出来的装车清单告诉他按什么顺序装、每个容器在哪里。

黄金法则：最后送的装在车厢最里面（最先装）；最先送的留在车门边。

现场例外：
| 例外 | 系统怎么做 |
|---|---|
| 开始时月台不对 | 拒绝，并说明装车单在哪个月台。 |
| 扫码时月台不同 | 拒绝。 |
| 属于另一个装车单的容器 | 拒绝：“属于装车单 X（停靠点 N）：不要装上这辆车。” |
| 已装在另一辆车上的容器 | 拒绝，并说出是哪个装车单。 |
| 没有分配装车单的容器 | 拒绝，并要求主管分配它的订单。 |
| 不存在的容器 | 拒绝。 |
| 箱子未关闭、订单没有包装完、订单只拣了一部分或已取消 | 拒绝，并给出具体原因。只有开启 `load.allow_partial_orders` 才允许部分拣货的订单。 |
| 重复扫码 | 拒绝，并说明是谁、几点装上去的。 |
| 顺序颠倒 | 按 `load.stop_sequence_rule`：`off`、`warn`（默认，提醒会记在这次扫码上）或 `block`。 |
| 装错了东西 | `load.unload_container`，需填原因（部分卸货）；记录是谁、什么时候、为什么。带 `removeOrder` 时还会把订单从装车单移除。 |
| 货车换了门 | `load.change_dock`，需填原因；已装的货仍在车上。 |
| 装到一半换车（车坏了） | `load.change_vehicle`，需填原因；按新车检查容量，原来车上的所有东西都要在倒车时重新扫码。 |

每次拒绝都会记入失败日志（`command_failure`），包括是谁尝试的。

### 2.3 加封签关闭

谁来做：发运主管（核对并在见证人在场时加封签）。

- `load.close` 检查已分配订单的所有容器都已装车，且每个订单都已就绪。
- 封签是否必填取决于 `load.require_seal`，必须符合 `load.seal_pattern`（正则表达式，默认 `^[A-Z0-9-]{4,20}$`），以大写保存并记录是谁、什么时候，不能在另一个装车单上重复，也不能重用已作废的封签。
- 关闭时发出 `load.closed`，附按停靠点的明细。

关闭时的例外：
| 例外 | 系统怎么做 |
|---|---|
| 车上什么都没有 | 拒绝。 |
| 缺容器或某个订单没就绪 | 拒绝，并列出缺什么。 |
| 商定的部分关闭 | 带 `partialReason` 时需要另一个人审批；批准后把没装车的订单从装车单移除。 |
| 部分关闭时，一个订单有的箱子在车上、有的在车下 | 拒绝（不发运拆开的订单）。 |
| 订单分配后被取消，车上没有它的货 | 关闭时自动移除。 |
| 封签未录入、格式无效、重复或此前已作废 | 拒绝，并给出原因。 |
| 实际重量超出车辆 | 按 `load.capacity_rule` 拦截或提醒。 |

### 2.4 重新打开、取消和离场

- `load.reopen`：只限已关闭、尚未离开的装车单；需要原因和另一个人的审批。封签在历史里记为作废（`voided_seals`）。
- `load.cancel`：需填原因；如果车上已经有货或已关闭，需要审批。释放订单供其他装车单使用，并返回需要卸下、送回备货区的容器清单（库存从来没动过）。
- `load.ship`：只限已关闭的装车单。检查关闭后有没有任何变化（例如装车单里某个订单多了一个新箱子），然后按每个停靠点和货主用 `ctx.call` 调用一次 `shipment.ship`（每个 3PL 客户都有自己的发运、通知和计费）。按停靠点保存发运单号，把所有东西标为已发运，按时间窗计算延迟分钟数，并发出 `load.shipped`。

### 2.5 单据

`view.load_documents` 返回可打印的 HTML（或在浏览器里保存为 PDF）和纯文本：
- 载货清单：表头（车辆、挂车、车牌、司机、月台、时间窗、封签及加封人），按停靠点列出容器及其内容、件数、重量以及是否已装车；合计和空白签名栏。
- 运单 / bill of lading：每个停靠点的发货人、收货人和地址，订单、包裹数、件数、重量、描述，发货人、承运商和收货人的签名。注明它不是税务凭证。
- 给叉车司机的装车清单：按停靠点倒序，列出每个容器的备货库位，并带勾选框。

所有数据放进 HTML 之前都会转义；页面上的预览显示在一个不运行脚本的 iframe 里。

### 2.6 事件和 EDI

- `load.planned`、`load.container_unloaded`、`load.closed`、`load.reopened`、`load.shipped`、`load.cancelled`。
- `load.closed` 和 `load.shipped` 带按停靠点的明细：订单、发运单号、带重量的容器和带批次的商品。
- 接收这些事件的 X12 856 订阅会发送整车的 856（层级为发运 → 订单 → 容器 → 商品，TD1 为包裹数和重量，TD5 为承运商，TD3 为挂车和封签）。每个订单的 `order.shipped` 事件照旧发送（按订单发 945 或 856）。

### 2.7 权限

- 主管：`load.*`。
- 现场作业：`load.start`、`load.scan`、`load.unload_container`（始终需填原因），以及装车单和单据的查询。
- 迁移 050 把这些权限加到已有组织的基础角色上。

## 3. 差距矩阵

改进前：对照基线分支（`4703d90`）。改进后：本分支。

| 流程或例外 | 改进前 | 改进后 | 证据 |
|---|---|---|---|
| 新建装车单，含承运商、车型、容量、挂车/车牌、月台、时间窗和停靠点 | 缺失 | 满足 | `load.create`；测试 "crea la carga con paradas…" |
| 挂车可与场院关联 | 缺失 | 部分 | 文本 + 没有外键的 `trailer_id`；关联由场院模块完成 |
| 添加停靠点和调整顺序 | 缺失 | 满足 | `load.stop_add`、`load.stop_resequence`；规划测试 |
| 按订单号或容器分配订单 | 缺失 | 满足 | `load.assign`；测试 "asigna pedidos por número o por contenedor…" |
| 拣货前规划（估算重量） | 缺失 | 满足 | 同一个测试（PL-3） |
| 订单在两个装车单上 | 缺失 | 满足 | 唯一索引 + 提示信息；同一个测试 |
| 重量、体积和托盘位容量（提醒或拦截） | 缺失 | 满足 | `load.capacity_rule`；测试 "valida la capacidad…" |
| 带原因移除订单 | 缺失 | 满足 | `load.unassign`；分配测试 |
| 分配时订单已取消 | 缺失 | 满足 | 测试 "no asigna pedidos cancelados…" |
| 带进度的实物装车扫码 | 缺失 | 满足 | `load.start`、`load.scan`；测试 "carga en orden inverso…" |
| 月台不对 | 缺失 | 满足 | 同一个测试和 "cambia andén y unidad…" |
| 属于其他装车单 / 未分配 / 不存在的容器 | 缺失 | 满足 | 测试 "rechaza contenedores de otra carga…" |
| 容器未就绪（未关闭、未包装、部分拣货） | 缺失 | 满足 | 同一个测试 |
| 重复 | 缺失 | 满足 | 测试 "carga en orden inverso…" |
| 停靠点顺序颠倒（提醒或拦截） | 缺失 | 满足 | `load.stop_sequence_rule`；同一个测试 |
| 有审计的部分卸货 | 缺失 | 满足 | `load.unload_container`；同一个测试（审计和带原因的记录行） |
| 关闭时缺容器 | 缺失 | 满足 | 测试 "no deja cerrar con faltantes…" |
| 带原因并由另一个人审批的部分关闭 | 缺失 | 满足 | 同一个测试（待审批，自批被拒） |
| 部分关闭时订单被拆开 | 缺失 | 满足（拦截） | 同一个测试 |
| 装到一半换月台 | 缺失 | 满足 | `load.change_dock`；测试 "cambia andén y unidad…" |
| 装到一半换车 | 缺失 | 满足 | `load.change_vehicle`；同一个测试 |
| 封签必填、格式、加封人和时间 | 缺失 | 满足 | `load.close`；测试 "carga en orden inverso…" |
| 封签重复或重用 | 缺失 | 满足 | 关闭测试和重新打开测试 |
| 带原因和审批重新打开已关闭的装车单 | 缺失 | 满足 | `load.reopen`；测试 "reabre una carga cerrada…" |
| 取消装车单并释放容器 | 缺失 | 满足 | `load.cancel`；测试 "cancela una carga…" |
| 订单分配后被取消 | 缺失 | 满足 | 测试 "un pedido cancelado sin nada arriba…" |
| 按停靠点和货主调用 `shipment.ship` 发运 | 部分（只能按订单发运，没有装车单） | 满足 | `load.ship`；测试 "carga en orden inverso…"（账平衡） |
| 发运时发现关闭后的变化 | 缺失 | 满足 | `load.ship` 重新检查；测试 "al embarcar detecta lo que cambió…" |
| 相对发车时间窗的延迟 | 缺失 | 部分 | 结果和事件里有 `lateMinutes`；没有提醒 |
| 载货清单、运单 / BOL、倒序装车清单 | 缺失 | 满足 | `view.load_documents`；测试 "genera manifiesto…"（包括 HTML 转义） |
| 装车单关闭和发运事件，带按停靠点的明细 | 缺失 | 满足 | `load.closed`、`load.shipped`；测试 |
| 装车单的 EDI 856 | 部分（按订单的 856） | 满足 | `build856Load`；用真实事件测试 |
| 装车页面 | 缺失 | 满足 | `Cargas.tsx`，路由 `/cargas`，在 `pantallas.spec.ts` 里 |
| RF 流程 扫码装车 | 缺失 | 满足 | `ui.ts`；测试 "el operador escanea…" |
| 按角色的权限 | 缺失 | 满足 | 同一个测试（操作员不能新建、关闭、发运） |
| 查询按仓库限定范围 | 缺失 | 满足 | 同一个测试（其他仓库的用户） |

（测试名保留西班牙语原文，方便在代码里搜索。）

## 4. 留待下一轮（如实说明）

1. **订单拆到多辆车。** `shipment.ship` 会把订单已拣的全部货物一起发运；所以一个订单不能拆到多个装车单，也不能只发运已装车的箱子。需要在 `outbound.ts` 里做按容器发运（负责：拣货模块）。
2. **实际体积和托盘位。** 现在是规划人录入的估算值。还需要包装环节在关箱时记录容器类型（箱子或托盘）和尺寸（拣货/包装模块）；有了这些，容量就能自动计算。
3. **按停靠点封签**（一辆车上多个封签，用于途中开箱交货）和封签库存登记（领用、使用和作废封签的记录）。
4. **场院：** 把 `trailer_id` 与挂车表关联，经门岗入场和离场，并把装车单与它的月台预约（`dock_appointment`）关联。由场院模块完成；这里只留了字段。
5. **冷藏车：** 装车前录入车厢的预冷温度，不在范围内就拦截。
6. **按轴的重量分布和装载图**（车头、中部、车门）。目前只控制按停靠点的顺序。
7. **地磅和证据：** 离场时的过磅重量、封好的车辆照片。
8. **税务用的 Carta Porte（墨西哥带运输补充件的电子发票 CFDI）：** 不开具也不盖时间戳；系统出的是发运单据。与开票系统或 PAC（授权的 CFDI 认证服务商）的集成不在范围内。
9. **装车延迟提醒**，对照发车时间窗（目前只在发运时报告）。
10. **装车单 856 的端到端投递：** 单据用真实事件生成来测试；webhook 投递走的是集成模块已经测过的同一条路径，但没有专门的测试。
11. **离线扫码：** 没有网络时扫码枪会把 `load.scan` 放进队列（RF 引擎的通用行为）。如果同步时扫码被拒，提醒就会来得太晚；装车最好要求联网。
12. **页面测试（Playwright）**没有在这台机器上运行（没有安装浏览器，端口也是共用的）；路由 `/cargas` 已加入列表，由集成来运行。

## 5. 参考过的公开资料

1. Supply Chain 24/7，"Plan trailer loading before warehouse picking"（按停靠点倒序装车、按停靠点备货、装到半车前检查缺货）：https://www.supplychain247.com/article/plan-trailer-loading-before-warehouse-picking/loading_dock
2. CTPAT 封签程序指南（谁加封签、见证人、在 bill of lading 上登记、“查看、核对、旋转、拉拽”检查、作废封签和封签库存管理）：https://www.cummins.com/sites/default/files/2024-07/CTPAT-Job-Aid-Seal-Security-Procedures-October-2021.pdf
3. 加拿大边境服务局，货物封签的使用（ISO 17712、在载货清单上登记、差异和封签记录）：https://cbsa-asfc.gc.ca/services/security-securite/business-affaires/ttp-pndc/pip-pep/seals-scelles-eng.html
4. NMFTA，"Everything you need to know about a bill of lading"（BOL 的字段和作用）：https://nmfta.org/everything-you-need-to-know-about-a-bill-of-lading/
5. 某商业 WMS 的公开 RF 指南，发运一章（打开挂车、装车、卸货、关闭时提醒缺少的容器、按目的地封签）：https://docs.oracle.com/cd/E12456_01/rwms/pdf/141/html/rf_ug/ch9_shipping.htm
6. BBVA México，"Carta Porte 3.1: qué es, quién debe emitirla y cómo cumplir"（CFDI 的补充件，货物、车辆、车牌和司机的数据）：https://www.bbva.com/es/mx/empresas/carta-porte-3-1-que-es-quien-debe-emitirla-y-como-cumplir-con-sus-requisitos/
7. NOM-012-SCT-2-2017（墨西哥官方标准），道路运输的最大重量和尺寸（为什么车辆容量默认应该拦截）：https://platiica.economia.gob.mx/normalizacion/nom-012-sct-2-2017/
