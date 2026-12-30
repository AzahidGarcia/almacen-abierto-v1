<!-- fuente: docs/procesos/ubicaciones.md 9ae424c3f0fd -->
# 库位与商品：调研、差距和现状

[Español](../../procesos/ubicaciones.md) · [English](../../en/procesos/ubicaciones.md) · **简体中文** · [日本語](../../ja/procesos/ubicaciones.md) · [Português](../../pt-BR/procesos/ubicaciones.md) · [Deutsch](../../de/procesos/ubicaciones.md)

模块：库位配置（仓库的物理“地图”）和商品主数据，以及决定什么能放在哪里的规则。它是其他所有流程的基础：如果一个库位不知道自己能承受多少、温度是多少、是否被锁定，收货、上架、拣货和盘点就都是在盲操作，系统只能在一切顺利时工作。

分支：`bloque-ubicaciones`。本模块的测试：`apps/server/test/ubicaciones.test.ts`（26 个测试）。规则集中在 `apps/server/src/core/location-rules.ts`，由 `applyMovement`（`core/inventory.ts`）和上架建议器（`core/putaway.ts`）调用。

---

## 1. 流程目录

### 1.1 仓库建模（层级）

**是什么。**把建筑描述成一棵树：仓库 > 库区 > 巷道 > 货架或列 > 层 > 位。库位编码是印在标签上、在现场扫描的“地址”，不借助系统也必须能读懂（A-12-03-02：巷道 A，第 12 列，第 3 层，第 2 位）。

**谁。**上线时由实施人员或系统管理员负责；重新规划库房或增加货架时由仓库主管负责。

**现场常见的变体。**
- 编号带前导零（A-01-02）或不带；层用数字或字母（A-01-C-02）。
- 巷道分单双号（左边双号，右边单号），这样在巷道内按之字形行走。
- 蛇形路线：一条巷道去程走，下一条回程走，免得每条巷道都要回到巷道口。
- 拣货顺序与上架顺序不同（例如上架从里往外，拣货从外往里）。
- 编号留空（巷道 10、20、30），以后扩建不用重新编号。
- 不按模式的零散库位：月台、备货区、隔离区、退货区、虚拟库位（在途、待调查的损耗）。

**配置什么。**编码掩码及其补位、每段的范围、行走方向、起始序号（用于接着某个库房继续编）、用途（存储、拣货、收货、备货、发运、退货、隔离、虚拟）和物理类型。

**异常。**
- 掩码会生成重复编码（少了一个标记）：在创建任何库位之前就拒绝。
- 在已有库位上生成：跳过，并报告跳过了多少个。
- 误操作生成了巨量库位（多打了一个零）：每次操作有上限，并有带总数的预览。
- 对有库存的库房重新编号：有余额的库位不能删除，也不能改编码；要等它清空后归档，再创建新的
  （待办：一个“重命名”命令，把全部内容一起移过去）。

### 1.2 库位类型和物理属性

**是什么。**每个库位都有物理形态（单深托盘位、双深位、箱位、搁板、地堆或 bulk、流利式货架、备货区、月台、隔离区、退货区、虚拟库位）和有效尺寸（高、宽、深）。由此得出它的容量：件数、重量、体积和“能放几个托盘”。

**谁。**仓库工程或实施人员；主管在更正建错的库位时也会改。

**异常。**
- 移到一个在件数、重量、体积或托盘数上已经满了的库位。
- 不满的托盘也占一个整托盘位（1.2 个托盘要占 2 个位置）。
- 商品主数据里没有重量或尺寸：由仓库决定是拒绝（严格），还是不计入限额。
- 把一个库位的容量调到比现有库存还低：允许，但会提醒，因为实物库存不会消失。

### 1.3 内容限制（混放）

**是什么。**规定哪些东西可以放在同一个库位：不同商品、不同批次、不同效期、不同货主（3PL）。例如，这能避免拣货员拿错批次，或者 3PL 两个客户的货物混在一起。

**谁。**实施人员和客户一起定；在 3PL 中由合同规定。

**异常。**
- 在不允许的地方混放货主。
- 在不允许的地方混放同一商品的不同效期（另一个批次的同一日期可以）。
- 在不允许的地方混放批次或商品。

### 1.4 产品与库位的相容性

**是什么。**产品对库位有条件要求。
- **温度：**常温、冷藏、冷冻。冷藏品放在常温下会坏；常温品放进冷冻区也可能受损。
- **管控品：**管控药品（以及一般的高价值商品）只能放在限制进入的笼区或保险库里。卫生法规要求隔离、不合格品和过期品使用有标识、限制进入且相互分开的区域。
- **危险品：**每个商品都有危险类别；有些类别不能放在一起（例如氧化剂和易燃品，酸和碱）。有些组合只要分开库位就行；另一些必须在不同的库区。此外，很多仓库只允许把危险品放在合适的库位里（带围堰的柜子、笼区或库房）。

**谁。**质量负责人或安全卫生负责人根据安全数据表和适用的法规制定隔离表；实施人员录入。

**异常。**
- 冷藏或冷冻品放在常温库位（或反过来）。
- 管控品放在非管控库位。
- 不相容的危险品在同一个库位或同一个库区。
- 危险品放在不合适的库位。
- 冷链产品经过收货月台或备货区：这些是过路库位，不按温度校验；规则只作用于存储、拣货、隔离和退货库位。
- 已经有产品放在一起时，又声明了新的不相容关系：系统会提示在哪里，以便分开。

### 1.5 固定库位（专用库位）

**是什么。**分配给某个商品的拣货库位，带最低和最高库存。低于最低库存时从储备位补货。常见于门店、药房和高周转的电商。

**谁。**仓库工程（储位规划，slotting）和主管。

**异常。**
- 把别的商品放进某个商品的固定库位：拒绝。
- 把一个还有其他商品的库位设为专用：在清空之前拒绝。
- 两个商品争同一个独占库位：拒绝。
- 取消固定库位：同时也不再补货（如果要求，也可以保留规则）。

### 1.6 库位锁定

**是什么。**带原因地暂时让一个库位停止作业：损坏（横梁弯了、地面破损）、盘点、维护、质量、安全。可以锁定入库、出库、两者，或者冻结。

**谁。**主管锁定；主管或质检带备注解锁。现场操作员可以上报，但不能锁定。

**异常。**
- 移入一个锁定了入库的库位，或从一个锁定了出库的库位移出。
- 锁定时库位上还有未完成的任务：提示有几个，因为它们在确认时会失败。
- 一个录入错误留在了后来被锁定的库位里：更正（冲回）可以通过，以免把人为差错变成缺货。
- 为盘点冻结的库位：什么都不能动，连状态变更也不行，但盘点调整可以登记。
- 没有说明就解锁：不允许；备注会留在审计记录里。
- 对同一对象锁定两次：不会重复。

### 1.7 商品主数据

**是什么。**仓库为了搬运商品需要知道的信息：基本单位和包装层级（件、中包、箱、托盘）及换算系数，每一层的尺寸和重量；每一层的条码；批次、序列号和效期管控；收货和拣货时的最短剩余效期；温度类别、危险类别、是否管控；变重。

**变重（catch weight）。**按件管理，但每件重量不同（火腿腿、奶酪、分割肉）。为每件定义一个标称重量和一个容差；在收货和拣货时录入实际重量，超出容差的会被拒绝（多半是录入错误或电子秤问题）。

**谁。**主数据（采购或 3PL 的客户）；质检负责剩余效期和温度。

**异常。**
- 包装层级不一致：托盘不是箱的整数倍，箱里的件数比中包少，两个单位在同一层。
- 商品之间或单位之间的条码重复。
- 扫描箱码：必须按箱内件数计算。
- 到货批次的剩余效期低于约定的最低要求：收货时拒收。
- 变重商品没有录入实际重量，或超出容差。
- 变重商品没有标称重量：不允许建档。

---

## 2. 参考的公开资料

只用来理解流程；设计和文字都是原创的。

1. Microsoft Learn, "Warehouse configuration overview"（库位配置文件、类型、堆垛限制、库区）：https://learn.microsoft.com/en-nz/dynamics365/supply-chain/warehousing/warehouse-configuration
2. Microsoft Learn, "Configure locations in a WMS-enabled warehouse"（按段的格式、按范围生成、堆垛限制、固定库位）：https://learn.microsoft.com/en-in/dynamics365/supply-chain/warehousing/tasks/configure-locations-wms-enabled-warehouse
3. Microsoft Learn, "Catch weight processing"（标称重量、最小和最大容差、收货、拣货和盘点时录入）：https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing
4. Cleverence, "Warehouse aisle numbering best practices"（巷道-列-层-位编码、单双号、蛇形、补零、为扩建留空号）：https://www.cleverence.com/articles/for-business/warehouse-aisle-numbering-4827/
5. UC Berkeley EH&S, "Segregate incompatibles"（危险类别和必须分开的组合）：https://ehs.berkeley.edu/node/1663
6. 21 CFR 1301.72（Cornell LII），管控物质存储的物理要求（保险库、笼区、限制进入）：https://www.law.cornell.edu/cfr/text/21/1301.72
7. COFEPRIS（墨西哥联邦卫生风险防护委员会），药品配送仓库的核查表（限制区域、隔离、不合格品分开存放、温度控制）：https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf

---

## 3. 差距矩阵

“之前”的状态对照基础分支（commit 4703d90）。“之后”附证据。测试在 `test/ubicaciones.test.ts`，另有说明的除外。引号里是测试名称，保留西班牙语原文，方便搜索。

| 流程 / 异常 | 之前 | 之后 | 证据 |
|---|---|---|---|
| 每个库位保存巷道/列/层/位层级 | 缺失（只有文本编码） | 满足 | 列 `aisle, bay, level, position`；`view.location_tree`；测试 "vista previa con máscara…" |
| 按范围批量生成 | 部分（固定模式 A-01-02-03，没有属性） | 满足 | 带 `rackStart`、`positionStart`、`sequenceStart` 和公共属性的 `location.generate` |
| 可配置的命名掩码（补零、字母） | 缺失 | 满足 | `mask: '{aisle}{bay:3}-{level:L}'`；掩码测试 |
| 生成前预览 | 缺失 | 满足 | `view.location_generate_preview`；“库位”页面 → 生成 |
| 会重复编码或含未知标记的掩码 | 缺失 | 满足 | 测试 "rechaza máscaras…" |
| 在已有库位上生成 | 满足（跳过） | 满足，并报告第一个和最后一个 | 生成测试（`skipped: 1`） |
| 蛇形拣货顺序 | 缺失（总是同一方向） | 满足 | `pickPath: 'serpentine'`；测试比较 C001…D001 的顺序 |
| 上架顺序与拣货顺序分开 | 缺失 | 满足 | `putaway_sequence`；`putaway.ts` 按它排序 |
| 库位的物理类型 | 缺失（表 `location_type` 只有名称） | 满足 | 列 `kind`（11 种类型） |
| 尺寸和按体积的容量 | 缺失 | 满足 | `height_cm/width_cm/depth_cm/max_volume_m3`；测试 "llena por volumen" |
| 按重量的容量 | 部分（有 `max_weight_kg` 列但不校验） | 满足 | 测试 "llena por peso" |
| 按件数的容量 | 满足 | 满足（提示更清楚） | 规则 `capacity_units` |
| 按计量单位的容量（最多 2 个托盘） | 缺失 | 满足 | `capacity_uom/capacity_uom_qty`；测试 "máximo 2 tarimas" |
| 没有重量/尺寸的商品对有限额的库位 | 缺失 | 满足，可调整 | 设置 `location.capacity_requires_item_data`；测试 "sin peso en el maestro" |
| 把容量调到低于现有库存 | 缺失 | 满足（提醒） | `location.update` 返回 `warnings`；测试 |
| 商品 / 批次混放 | 满足 | 满足 | 规则 `mixed_items`、`mixed_lots` |
| 货主混放（3PL） | 缺失 | 满足 | `allow_mixed_owners`；测试 "mezclar dueños" |
| 效期混放 | 缺失 | 满足 | `allow_mixed_expiry`；测试 "mezclar caducidades" |
| 产品与库位的温度 | 缺失（`cold` 库区不起作用） | 满足，可按层级调整 | 测试 "congelado en ambiente" 和 "refrigerado en ambiente"；设置 `location.enforce_temperature_class` |
| 冷链经过月台 | n/a | 满足（月台和备货区不校验温度） | 同一个测试 |
| 管控品只放管控库位 | 缺失（`controlled` 库区不起作用） | 满足 | 测试 "controlado fuera…" |
| 按库位隔离危险品 | 缺失 | 满足 | `hazard.incompatibility_set`；测试 "peligrosos incompatibles" |
| 按库区隔离危险品 | 缺失 | 满足 | `separation: 'zone'`；同一个测试 |
| 声明不相容时提示已经放在一起的 | 缺失 | 满足 | `currentConflicts`；同一个测试 |
| 危险品只放合格库位 | 缺失 | 满足，可调整 | `hazmat_approved` + 设置 `location.hazmat_requires_approved_location`；测试 |
| 带最低和最高库存的固定库位 | 部分（属性 `fixed_location` 只用于建议，不独占） | 满足 | `location.slot_set`；测试 "slot fijo" |
| 固定库位放了别的商品 | 缺失 | 满足 | 同一个测试 |
| 固定库位与补货打通 | 部分（规则单独设） | 满足 | 带 min/max 的 `slot_set` 会创建 `replenish_rule`；`slot_clear` 会归档它 |
| 带原因锁定入库 / 出库 / 两者 | 缺失 | 满足 | `location.lock`；测试 "bloqueo de entrada y de salida" |
| 带备注、留痕的解锁 | 缺失 | 满足 | `location.unlock`（必须填备注，有审计）；同一个测试 |
| 权限：作业人员不能锁定 | 缺失 | 满足 | 权限 `inventory.location_lock` / `inventory.location_unlock`（主管通过 `inventory.*` 拥有）；同一个测试 |
| 锁定时提示未完成的任务 | 缺失 | 满足 | 结果里的 `openTasks` |
| 在锁定库位上更正人为差错 | n/a | 满足 | 测试 "un error humano se puede corregir…" |
| 冻结的库位 | 缺失 | 满足（只有盘点调整能通过） | 用 `count.apply_variances` 的测试 "ubicación congelada" |
| 上架遵守容量、温度、锁定和固定库位 | 部分（只有件数） | 满足 | 测试 "el acomodo sugerido…"（重量、冷冻、固定库位、锁定） |
| 带系数、尺寸和重量的包装层级 | 部分（只有系数） | 满足 | `item.uom_set`，`item_uom` 中的 `level/length/width/height/weight`；测试 "jerarquía de empaque" |
| 不一致的包装（不是倍数、更小） | 缺失 | 满足 | 同一个测试 |
| 每一层的条码 | 部分（创建时） | 满足 | `item.barcode_add`；扫箱码移动 24 件 |
| 条码重复 | 部分（数据库错误） | 满足（提示清楚） | 同一个测试 |
| 批次 / 序列号 / 效期 | 满足 | 满足 | 没有改动 |
| 拣货时的最短剩余效期 | 满足（`outbound.min_remaining_shelf_life_days`） | 满足 | 没有改动 |
| 收货时的最短剩余效期 | 缺失 | 满足，可按商品调整 | 设置 `inbound.min_remaining_shelf_life_days`；测试 "vida útil mínima al recibir" |
| 变重：收货时的实际重量 | 缺失 | 满足 | `receipt.receive_line` 中的 `actualWeightKg`；测试 "captura el peso real al recibir" |
| 变重：拣货时的实际重量 | 缺失 | 满足 | `pick.confirm` 和 `pick.short` 中的 `actualWeightKg`；测试 "al surtir también…" |
| 变重超出容差 | 缺失 | 满足，容差可调整 | 设置 `item.catch_weight_tolerance_pct` |
| 变重没有录入 | 缺失 | 满足（按层级设为必填或选填） | 设置 `item.catch_weight_capture` |
| RF 要求录入实际重量 | 缺失 | 满足（“收货”和“拣货”中的可选步骤） | `ui.ts`；测试 "las pantallas RF…" |
| 库位管理页面 | 缺失（只有通用的“命令”） | 满足 | `apps/web/src/pages/Ubicaciones.tsx`，路由 `/ubicaciones` |
| 批量编辑属性 | 缺失 | 满足 | `location.update_many`（按编码、库区或巷道） |

---

## 4. 设计要点

- **规则集中在一处。**`core/location-rules.ts` 里有 `assertLocksAllow`、`destinationViolation`、`assertCatchWeight` 和 `assertInboundShelfLife`。`applyMovement` 每次都会调用它们，所以它们作用于收货、上架、移库、拣货、补货、盘点、导入和更正，那些模块什么都不用做。
- **建议时用同样的规则。**`suggestPutaway` 先在 SQL 里过滤便宜的条件（锁定、温度、管控品、别人的固定库位），再用 `destinationViolation` 检查每个候选库位，所以不会建议之后会被拒绝的库位。
- **多级设置**（都在 `location-rules.ts` 里用 `defineSetting` 定义）：`location.enforce_temperature_class`、`location.hazmat_requires_approved_location`、`location.capacity_requires_item_data`、`item.catch_weight_tolerance_pct`、`item.catch_weight_capture`、`inbound.min_remaining_shelf_life_days`。
- **每种锁定豁免什么。**锁定入库、出库或两者：盘点调整和更正（`correct`、`void`）可以通过。冻结：只有盘点调整能通过。同一库位里的状态变更不是实物的出入，但冻结的库位会拒绝它。
- **什么都不删除。**锁定是解除（`released_at`），固定库位和不相容关系是归档。三张新表都有防删除保护和按组织的 RLS。

---

## 5. 留待下一轮（实话实说）

- **变重商品的重量余额。**目前实际重量记录在每条流水上（`actual_weight_kg`），但余额仍然只有件数。还缺按余额累计的重量、盘点时的重量差异调整，以及库存重量报表。
- **按库位类型的属性。**表 `location_type` 仍然只有名称。合理的做法是由类型提供默认值（尺寸、容量、托盘数），库位继承这些值；目前用的是带公共属性的生成和批量编辑。
- **巷道内的单双号**和按侧的之字形路线：没有建模；蛇形是在巷道之间。
- **对有库存的库房重命名或重组**（改编码时把所有内容一起移过去）：没有；目前是清空后归档，再创建新的。
- **按 LPN/实物托盘计算的容量**（按 LPN 数托盘，而不是按包装系数）：用的是计量单位的系数。
- **修改商品主数据时的提醒**（例如商品在常温库位有库存时把它改成冷冻）：`location.update` 会提醒，`item.update` 还不会。
- **默认的隔离矩阵。**没有预置任何矩阵：要由运营方根据安全数据表和适用的法规来定义。给一个默认的可能是错的，而且很危险。
- **`inventory.adjust` 不会乘以条码的系数**（在调整中扫一个箱码只算 1 件）。这属于库存模块；之所以记在这里，是因为测试每一层的条码时发现了。
- **演示和手册。**演示的五个行业还没有用到温度、管控品、固定库位和锁定；管理手册也没有介绍新页面。
- **手机、平板和桌面的页面测试。**路由 `/ubicaciones` 已加到 `apps/e2e/tests/pantallas.spec.ts`，但没有在这个环境里运行 Playwright。
