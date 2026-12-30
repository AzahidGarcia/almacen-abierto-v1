<!-- fuente: docs/procesos/contenedores.md 79b38cb634a1 -->
# 容器：嵌套 LPN、计量单位、箱子和码盘

[Español](../../procesos/contenedores.md) · [English](../../en/procesos/contenedores.md) · **简体中文** · [日本語](../../ja/procesos/contenedores.md) · [Português](../../pt-BR/procesos/contenedores.md) · [Deutsch](../../de/procesos/contenedores.md)

## 一屏速览

- **这是什么：** 容器模块的调研和现状：计量单位和包装层级、箱子和托盘的类型、嵌套 LPN、装箱计算、码盘和标签。
- **直接跳到：** [1. 在系统中的位置](#1-在系统中的位置) · [3. 流程目录](#3-流程目录) · [4. 例外](#4-例外现场会出什么错) · [8. 差距矩阵](#8-差距矩阵) · [10. 待办](#10-待办如实说明和待决事项)

模块：所有跟货物“装在什么里”有关的东西。单件装在内包装里，内包装装在箱子里，箱子码在托盘上，托盘有时又装进集装箱。每一层都要计数、称重、测量、贴标和移动。如果 WMS 只知道“某个库位里有几件”，其他一切仓库都只能靠纸来管：每层能放几箱、托盘有没有超过货架或货车的高度、哪个箱子压在哪个上面、一个缠了膜的托盘不拆开的话里面有什么。

分支：`ola2-lpn`（基线 `fase-9`，28560e6）。本模块的测试：`apps/server/test/contenedores.test.ts`（27 个测试）。种子数据命令：`pnpm seed:productos`。

---

## 1. 在系统中的位置

| 部分 | 文件 | 做什么 |
|---|---|---|
| LPN 规则 | `apps/server/src/core/lpn.ts` | LPN 状态、只能在一个库位、混放（商品、批次、货主）、SSCC 和标签登记。流水把货放进 LPN 时，`applyMovement` 会调用它。 |
| 托盘计算 | `apps/server/src/core/pallet.ts` | 纯函数：每层箱数（TI）、层数（HI）、按高度/重量/堆码裁剪后的码盘方案、混装托盘规划、按限值校验。 |
| LPN 命令 | `apps/server/src/modules/containers.ts` | `lpn.create`、`lpn.nest`、`lpn.unnest`、`lpn.move`、`lpn.build`、`lpn.close`、`lpn.reopen`、`lpn.dismantle`、`lpn.empty`、`lpn.print`、`item.handling_set`；查询 `view.lpn`、`view.lpns`、`view.lpn_label`、`view.pallet_pattern`。 |
| LPN 工具（库存模块，已扩展） | `apps/server/src/modules/inventory-control.ts` | `inventory.lpn_split`、`inventory.lpn_merge`、`inventory.lpn_relabel` 现在会遵守状态、已用过的标签、SSCC、子 LPN，并留下历史。 |
| 包装和出库托盘 | `apps/server/src/modules/packing.ts` | 容器类型目录（`carton.type_set`）、按客户或承运商的托盘规则（`pallet.rule_set`）、箱子上托（`pack.nest`、带托盘的 `pack.open`）、关闭时检查（`pack.close`）、按规则的装箱计算（`pack.suggest`）、托盘规划（`view.pallet_plan`）。 |
| 包装层级 | `apps/server/src/modules/locations.ts`（`item.uom_set`） | 现在还包括 TI、HI、堆码（`stackLimit`）和“此面朝上”。 |
| 标签 | `apps/server/src/labels/code128.ts`、`zpl.ts` | 用于 SSCC 的 GS1-128（Code 128 C 字符集加 FNC1）；校验器和预览都能识别 `^BC…,D`。 |
| 真实数据 | `apps/server/src/demo/productos-reales.ts`、`src/cli/seed-productos.ts` | 18 种商品和 4 种托盘，附来源。 |
| 页面 | `apps/web/src/pages/Contenedores.tsx`（`/contenedores`） | LPN 树、历史、操作，以及带高度和重量视图的托盘计算器。 |
| RF | `apps/server/src/modules/ui.ts` | 流程 **码盘**、**箱子上托**、**整托移库**、**关闭托盘**、**拆托盘**。 |
| 数据库 | `apps/server/src/db/migrations/100_contenedores.sql` | `lpn`、`carton_type`、`item_uom`、`item`、`container` 的新列；表 `lpn_event` 和 `pallet_rule`；延迟触发器“一个 LPN，一个库位”。 |

**设计决策：LPN 明细不是另一张表。** 商业 WMS 通常有三层记录：LPN（标签）、子 LPN（里面的另一个标签）和“明细”（装的是什么商品、批次和数量）。这里 LPN 和子 LPN 都是 `wms.lpn` 中带 `parent_lpn_id` 的行，明细就是 `wms.inventory_balance` 里带该 `lpn_id` 的余额。这样就没有第二本可能对不上的账：明细永远是流水所说的样子。`view.lpn` 把三层一起显示。

**决策：只有一个容器类型目录。** `wms.carton_type` 原来就有，用于包装箱；现在它是所有容器的目录：箱子、周转箱、笼车、托盘和集装箱，带尺寸、皮重、最大重量、装货后最大高度、嵌套等级和尺寸来源。库存 LPN 和出库的箱子、托盘都用它。

---

## 2. 角色

| 角色 | 在本模块做什么 |
|---|---|
| 收货员和叉车司机 | 用收到的货码盘、贴标、把箱子放上托盘、整托移动。 |
| 码盘员（发运） | 把订单的箱子放到托盘上，关闭、称重和测量。 |
| 包装员 | 选箱子（或按建议）、包装、带重量关箱。 |
| 主管 | 重新打开、拆托、合并和拆分 LPN、更正标签、查看 LPN 的历史。 |
| 工程或实施人员 | 登记托盘和箱子类型、带 TI×HI 的包装层级、堆码和朝向，以及每个客户或承运商的托盘规则。 |
| 质检（医药、食品） | 决定一个 LPN 能不能放多个批次，以及哪些东西不能混在一个箱子里（温度、危险等级）。 |

---

## 3. 流程目录

### 3.1 计量单位和包装层级

**这是什么。** 每个商品都有一个基本单位（计数用的单件）和若干带换算系数的包装单位：内包装（6 或 8 件一包）、箱（外箱）、托盘。每一层都有自己的尺寸、毛重和条码（箱子的 GTIN-14 不是单件的 EAN）。箱子还记录上面能压几箱（堆码；0 = “不可堆码”）以及是否“此面朝上”。托盘记录码盘方案：每层箱数（TI）和层数（HI）。

**规则。**
- 换算系数逐级增大，每一级都是上一级的整数倍（原来就有）。
- TI × HI × 每箱件数 = 托盘的换算系数。对不上就拒绝，并给出算式：“每层 10 箱 × 4 层 × 8 件 = 320，而不是 328”。
- 扫描箱码会在收货、拣货、盘点、**调整、状态变更和货主变更**时换算成件数（后三项原来不会）。

**各行业的变体。** 饮料：6 或 8 罐一个内包装，24 罐一箱，10×10 的托盘。杂货：重箱（116 oz 的罐头，每箱 22.6 kg）对比又轻又占地方的箱子（零食，2.3 kg）。医药：“单件”是一盒 100 片，发运箱装 48 盒。服装：箱子按尺码不同（S–2XL 每箱 72 件，3XL 36 件，4XL–5XL 12 件），所以每个尺码都是单独的 SKU。汽配：自带包装箱销售的商品（一张 91 cm 的修车工作台）。

**例外。**
- TI×HI 与换算系数对不上（拒绝）。
- 只有 TI 没有 HI，或反过来（拒绝）。
- 在非托盘单位上录入 TI×HI（拒绝）。
- 供应商的规格表对不上（真实例子：100 × 0.44 oz 并不是 11.684 lb）。照原样导入，关箱时的重量检查会把问题暴露出来。
- 同一型号在不同市场用不同包装（真实例子：一款充电器在一份规格表上是 30 个一箱，在另一份上是 24 个）。用按货主的主数据（3PL）解决，或者以箱子的 GTIN 为准。
- 缺少尺寸或重量：计算会直接说出来（“AQF-20-24 的箱单位 CAJA 没有尺寸”），不会凭空编造。

### 3.2 容器类型（目录）

`carton.type_set`，`kind` 为箱子、周转箱、笼车、托盘或集装箱；内部尺寸（托盘：面板的长和宽，以及空托盘的高度）、空重、最大重量、装货后最大高度、货物可以伸出多少、嵌套等级和 `standard`（尺寸的来源）。可以导入。

由 `pnpm seed:productos` 加载的真实托盘（第 6.2 节）。

### 3.3 LPN：生命周期

| 流程 | 命令 | 做什么 | 例外 |
|---|---|---|---|
| 创建并贴标 | `lpn.create` | 在某个库位创建空 LPN，带类型；标签可以是扫描的、生成的 SSCC 或顺序号 `LPN-…`。可以直接建在另一个 LPN 里面。 | 标签重复；标签已用过（LPN 已发运或已作废）；SSCC 无效（给出应有的校验位）；没有配置 GS1 前缀的 SSCC。 |
| 嵌套 | `lpn.nest` | 箱子放进托盘，托盘放进集装箱。 | 放进自己；放进自己所包含的东西（循环）；等级相同或更高（托盘放进箱子）；目标已关闭或在已关闭的东西里；在另一个库位；货主不同；单品托盘上放了不同商品；已经嵌套在那里。 |
| 解除嵌套 | `lpn.unnest` | 箱子从托盘上拿下来，散放在同一个库位。 | 没有嵌套；外层已关闭。 |
| 整体移动 | `lpn.move` | 扫一次码就移动整棵树：更新所有节点的库位，并**每个余额留一条库存流水**，这样账是平的。 | 它在另一个里面（移动外层，或提示先拿出来）；部分已为某订单预留（说明是哪些订单）；已发运或已作废；已经在那里。 |
| 码盘 | `lpn.build` | 把某库位里的散货按 FEFO、按扫描的单位放进一个新的或已有的 LPN；检查码盘方案和限值。 | 可用散货不够；超出高度、重量、TI×HI 或堆码；LPN 已关闭；不允许的混放。 |
| 拆分 | `inventory.lpn_split` | 把一定数量转到另一个 LPN（新的或已有的）。 | 来源已关闭或已作废；目标在另一个库位；目标已关闭。 |
| 合并 | `inventory.lpn_merge` | 一个的全部内容转到另一个；它的子 LPN 也一起转；第一个的标签作废。 | 已关闭；一个在另一个里面；子 LPN 在另一个库位；已预留。 |
| 重新贴标 | `inventory.lpn_relabel` | 更换标签；留下历史。 | 已发运或已作废；标签重复或已用过；SSCC 无效。 |
| 关闭 | `lpn.close` | 缠膜封好：不能放进也不能取出任何东西，但可以整体移动。校验高度（实测或按层数计算）、重量（过磅或计算）、TI×HI 和堆码。 | 空的；已关闭；超出限值（按 `pallet.limit_check` 拦截或提醒）。 |
| 重新打开 | `lpn.reopen` | 用于更正内容，需填原因。 | 没有关闭；已发运或已作废。 |
| 拆托 | `lpn.dismantle` | 里面的箱子变成散放（或留在外层里），它自身的库存散放在该库位，标签作废。 | 已预留；外层已关闭。 |
| 清空 | `lpn.empty` | 库存变成散放（同一个或另一个库位）；周转箱清空后可以复用或撤下。 | 里面还有 LPN（先拆托）；已关闭；已预留；已经是空的。 |
| 查询 | `view.lpn`、`view.lpns` | 树（它属于哪个外层，每一层装了什么，含批次、效期、序列号、货主、数量，以及整箱数 + 散件数）、尺寸、结构历史（`lpn_event`）和流水。 | — |
| 打印 | `lpn.print`、`view.lpn_label` | ZPL 标签，带内容、库位和条码（是 SSCC 时用带 `(00)` 的 GS1-128）。 | 打印机未登记；标签无效。 |

**一个 LPN，一个库位。** 分两层把关：
1. 即时检查（`core/lpn.ts`，由 `applyMovement` 调用）：如果一条流水要把货放进一个在别处有库存的 LPN，就拒绝，提示“LPN TAR-100 在 B-01-01-01：不能同时在 A-01-02-02”。
2. 数据库层面的兜底：余额上的一个延迟触发器会在事务结束时检查，该 LPN（及其内部的东西、以及包含它的东西）的所有库存都在同一个地方。即使将来某个流程出错，数据库也不让它写进去。之所以用延迟触发器，是因为整托移动由好几条流水组成，做到一半时它确实“在两个地方”。

**扫码枪读到的内容。** 托盘的 GS1-128 标签读出来是 `(00)356…` 或 `00356…`（20 位）。所有命令都接受这些形式，并查找 18 位的 SSCC。

### 3.4 库存码盘

对于某个商品在某种托盘上的情况，`view.pallet_pattern` 给出码盘方案：
- 如果主数据里有 TI 和 HI（与供应商约定的），就用它们；没有就计算：试箱子立放，如果没标“此面朝上”，也试卧放，在托盘上两个方向都试，取每托箱数最多的那种。
- 按最大高度（托盘类型、仓库或货主、客户三者中最严的那个）、最大重量和箱子的堆码来裁剪（堆码 N ⇒ N + 1 层；“不可堆码” ⇒ 一层）。
- 真实例子：Van Camp's 8 oz，供应商给的是 9×15 = 135 箱；放在一个动载 907 kg 的 GMA 托盘上（公布的最低值），每箱 6.739 kg，能放 14 层 = 126 箱，125.2 cm，867.6 kg。用 136 箱执行 `lpn.build` 会因为两个原因被拒：重量和码盘方案。

### 3.5 装箱计算（cartonización）

`pack.suggest` 根据订单的已拣货物，从目录中建议箱子：
1. 把能放在一起的分组：温度相同（常温、冷藏、冷冻），且没有不兼容的危险等级（库位模块的 `hazard_incompatibility` 表）。“自带包装发运”的商品一件一箱。
2. 每组从体积最大的商品装到最小的；选能装下剩余全部货物的最小箱子；检查每件按尺寸放得下（最长边对最长边）且不超过最大重量；只用到配置的装满比例。
3. 对每个箱子给出摆放顺序：重的放下面，易碎的放最上面。

关箱时（`pack.close`），按 `pack.box_capacity_check`：重量（过磅或计算）对比箱型的最大值、内容体积对比内部容积、必须单独装的商品被混装、温度混装、危险等级不兼容。拦截、提醒或不检查。

### 3.6 出库码盘

- **哪些可以放一起**（`pallet.mix_scope`）：只能是同一订单的箱子；或同一客户、同一地址的订单（一个停靠点一个托盘）；或任意。除了“任意”，绝不会混两个客户。
- **箱子放在哪一层**：按面积。如果箱子的底面在最上层已经放不下（按配置的每层装满比例，默认 90%），就上到下一层。也可以手工指定层。
- **堆码**：标着“不可堆码”的箱子上面什么都不放；能承受 N 箱的箱子上面不超过 N 层。放箱子时就拒绝。
- **重物放低层，易碎品放上面**（`pallet.heavy_bottom`）：如果箱子压在更轻的箱子或装有易碎品的箱子上面，就提醒或拦截。
- **关闭托盘时**：实测或计算的高度（空托盘 + 每层最高的箱子）以及过磅或计算的重量，对比托盘类型、仓库或货主、以及托盘上货物所属的每个客户和承运商的限值；客户要求的托盘类型；客户是否接受混装托盘。
- **规划**（`view.pallet_plan`）：对一个或多个订单，先按 TI×HI 出整托的单品托盘，再出混装托盘，重的在下，易碎或“不可堆码”的在上；凑不满一箱的散件单独列出。

### 3.7 标签

- LPN：仓库、类型、内容（单一商品：SKU、描述、数量、批次和效期；混装：前几行）、库位和条码。
- 格式 `lpn.label_format`：自由格式或 SSCC。SSCC = 扩展位 + GS1 厂商前缀 + 系列参考号 + 校验位（模 10，权重 3 和 1），共 18 位。用 GS1-128 打印：Code 128 C 字符集，开头加 FNC1 和应用标识符 (00)。

---

## 4. 例外（现场会出什么错）

| # | 例外 | 系统怎么做 | 谁 | 测试 |
|---|---|---|---|---|
| X1 | 把 LPN 嵌套进它自己 | 拒绝 | 码盘员 | "excepciones al anidar…" |
| X2 | 嵌套进它所包含的东西（循环） | 拒绝，并说明谁在谁里面 | 码盘员 | 同上 |
| X3 | 托盘放进箱子 | 按等级拒绝（箱子 < 笼车 < 托盘 < 集装箱；可按类型调整） | 码盘员 | 同上 |
| X4 | LPN 在两个库位 | 即时拒绝；即使直接写库，数据库也会在事务结束时拒绝 | 任何人 | "un LPN no queda en dos ubicaciones…" |
| X5 | 往已关闭的 LPN 里放或取 | 拒绝；带原因重新打开后允许；关闭状态下可以整体移动 | 码盘员、主管 | "cerrado, embarcado y anulado…" |
| X6 | LPN 已发运或已作废 | 不能收货、不能移动、不能重新贴标 | — | 同上，"etiqueta repetida…" |
| X7 | 混货主 | 同一棵树里绝不允许（除非设置） | — | "mezclas…" |
| X8 | 混批次 | 按 `lpn.allow_mixed_lots`（按商品、类别、货主、仓库） | 质检 | 同上 |
| X9 | 混商品 | 按 `lpn.allow_mixed_items`（单品托盘） | — | 同上 |
| X10 | 有部分已预留时移动、拆托或清空 | 拒绝，并说明是哪些订单 | 主管 | "no se mueve, desarma ni vacía…" |
| X11 | 标签重复或已用过 | 拒绝（“已存在” / “已用过：不能重复使用”） | 收货员 | "etiqueta repetida…" |
| X12 | SSCC 录错 | 拒绝，并给出应有的校验位 | 收货员 | "con formato SSCC…" |
| X13 | 托盘超高 | 拦截或提醒（`pallet.limit_check`），并说明是谁的限值 | 码盘员 | "cierre de tarima…"、"cajas sobre tarima…" |
| X14 | 托盘超重 | 同上，用过磅或计算的重量 | 码盘员 | "arma una tarima monoproducto…" |
| X15 | 托盘上的箱数超过 TI×HI | 拦截或提醒 | 码盘员 | 同上 |
| X16 | 箱子不能压在另一个上面 | 放箱子时拒绝；关闭 LPN 时提醒一个托盘放不下 | 码盘员 | "cajas sobre tarima…"、"una tarima con cajas que no se estiban…" |
| X17 | 重的压在轻的或易碎的上面 | 提醒或拦截（`pallet.heavy_bottom`） | 码盘员 | "pesado abajo…" |
| X18 | 一个托盘上混了多个客户 | 拒绝；按停靠点时只允许同一客户和地址 | 码盘员 | "mezcla de clientes…" |
| X19 | 托盘类型与客户要求的不同 | 关闭时拒绝 | 码盘员 | "cajas sobre tarima…" |
| X20 | 箱子超重、超体积、必须单独装的商品被混装、温度或危险品混装 | 拦截、提醒或不检查（`pack.box_capacity_check`） | 包装员 | "cierre de caja…" |
| X21 | TI×HI 与换算系数对不上 | 拒绝，并给出算式 | 实施人员 | "TI×HI debe cuadrar…" |
| X22 | 调整时扫箱码 | 换算成件数（以前把箱数当件数算） | 库存组 | "el ajuste por código de caja…" |
| X23 | 主数据缺少尺寸或重量 | 直接说明；不用编造的数据计算 | 实施人员 | "patrón de tarima…" |
| X24 | 误拆托或误清空 | 货物变成散放并有流水；可以用 `lpn.build` 重新码盘；什么都不删除 | 主管 | "desarmar suelta las cajas…" |

（测试名保留西班牙语原文，方便在代码里搜索。）

---

## 5. 配置（多级）和自定义规则

| 设置 | 决定什么 | 层级 | 出厂值 |
|---|---|---|---|
| `lpn.allow_mixed_items` | 托盘或箱子里放多种商品 | 组织、仓库、货主、类别、商品 | 是 |
| `lpn.allow_mixed_lots` | 一个 LPN 里放同一商品的多个批次 | 组织、仓库、货主、类别、商品 | 是 |
| `lpn.allow_mixed_owners` | 一棵 LPN 树里有两个货主 | 组织、仓库 | 否 |
| `lpn.label_format` | 自由标签或 SSCC | 组织、仓库 | 自由 |
| `lpn.sscc_company_prefix` | 企业的 GS1 前缀 | 组织、仓库 | 空 |
| `lpn.sscc_extension_digit` | SSCC 的扩展位 | 组织、仓库 | 0 |
| `pallet.max_height_cm` | 自己的装货后最大高度 | 组织、仓库、货主 | 不限 |
| `pallet.max_weight_kg` | 自己的装货后最大重量 | 组织、仓库、货主 | 不限 |
| `pallet.limit_check` | 托盘超限：提醒还是拦截 | 组织、仓库、货主 | 拦截 |
| `pallet.mix_scope` | 出库托盘上可以放什么 | 组织、仓库、货主 | 按订单 |
| `pallet.heavy_bottom` | 重物放低层，易碎品放上面 | 组织、仓库、货主 | 提醒 |
| `pallet.layer_fill_pct` | 每层可用面积 | 组织、仓库 | 90 % |
| `pack.box_capacity_check` | 关箱时的检查 | 组织、仓库、货主 | 拦截 |

**不写代码的自定义规则。**
- 按客户或承运商：`pallet.rule_set`（要求的托盘类型、含托盘在内的最大高度和重量、是否接受混装）。取托盘类型、仓库和客户中最严的限值，提示会说明是谁的限值。
- 按商品：`item.uom_set`（TI、HI、堆码、此面朝上）和 `item.handling_set`（易碎、自带包装发运）。两者都可以通过批量数据迁移导入。
- 按容器类型：`carton.type_set` 用 `nestRank` 来改变什么可以放进什么（例如，一个等级为 2 的笼车可以放在托盘上）。

各行业的效果：
- **食品和杂货**：对易腐类别设 `lpn.allow_mixed_lots = false`；`pallet.heavy_bottom = block`；规划中重的罐头在下，零食（易碎）在上。
- **医药**：在组织层级设 `lpn.allow_mixed_lots = false`，SSCC 必填，关箱检查设为拦截（温度）。
- **电商 / 3PL**：`lpn.allow_mixed_owners = false`（本来就是），`pallet.mix_scope = customer` 实现按停靠点出托盘，为每个零售客户设托盘规则。
- **汽配**：大件设堆码和“自带包装发运”；可复用的周转箱用 `lpn.empty`。
- **便利店**：几乎不用 LPN；但会用包装层级（按箱收货和调整）和配送用的周转箱。

---

## 6. 使用的真实数据

规则：数据按来源公布的样子保存（带原单位），显示时再用函数换算（`inToCm`、`lbToKg`）。来源没有公布的就留空并列出来。系统里的单件重量是**推算**的（箱毛重除以件数）。Conagra 的规格表没有写单位；核实过是英寸、磅和立方英尺，因为公布的体积对得上（16.125 × 10.938 × 3.125 in = 0.319 ft³），净重也对得上（24 × 8 oz = 12 lb）。

### 6.1 商品（18 种，七类）

| 演示 SKU | 行业 | 商品 | 内包装 | 箱 | 箱尺寸 | 箱重 kg | 单件 kg（推算） | 托盘 | 来源没有公布的 |
|---|---|---|---|---|---|---|---|---|---|
| VC-PB-8 | 杂货 | Van Camp's Pork and Beans 8 oz | — | 24 | 40.96×27.78×7.94 cm | 6.739 | 0.281 | 9×15（3,240 件） | 罐的尺寸；GTIN |
| LC-NOOD-12 | 杂货 | La Choy Chow Mein Noodles 12 oz | — | 12 | 50.48×29.53×22.86 cm | 4.567 | 0.381 | 8×5（480） | 袋的尺寸；GTIN |
| SJ-044 | 杂货 | Slim Jim Original 0.44 oz | — | 100 | 35.72×21.59×24.61 cm | 6.303 | 0.063 | 14×4（5,600） | GTIN；每箱实际件数（规格表对不上） |
| AC-HOT-8 | 杂货 | Andy Capp's Hot Fries 8 oz | — | 8 | 39.05×31.12×26.99 cm | 2.252 | 0.282 | 10×4（320） | GTIN |
| DH-LEMON-116 | 杂货 | Duncan Hines 柠檬馅料 116 oz | — | 6 | 47.63×31.75×18.1 cm | 22.589 | 3.765 | 8×7（336） | SKU；GTIN |
| JONES-BL-24 | 饮料 | Jones Soda Berry Lemonade 12 oz (3×8) | 8 | 24 | 38.79×26.34×12.29 cm | 9.525 | 0.397 | 10×10（2,400） | 8 罐装的尺寸；保质期 |
| JONES-DC-24 | 饮料 | Jones Soda Diet Cola 12 oz (3×8) | 8 | 24 | 38.79×26.34×12.29 cm | 9.525 | 0.397 | 10×10（2,400） | 同上 |
| AQF-20-24 | 饮料 | Aquafina 20 fl oz | — | 24 | 无数据 | 无数据 | 无数据 | — | 箱的尺寸和重量；TI×HI |
| PF5-500 | 一次性用品 | Frost-Flex PF5 5 oz 杯（20 条，每条 25 个） | 25 | 500 | 32.39×26.04×26.04 cm | 4.082 | 0.008 | 14×4（28,000） | GTIN；每条的尺寸 |
| PH-DLP2620 | 电子产品 | Philips DLP2620/05 充电器 | 5 | 30 | 52×33.6×22.5 cm | 4.54 | 0.083（规格表） | — | TI×HI |
| PH-DLP2407 | 电子产品 | Philips DLP2407/37 充电器 | 2 | 8 | 34.8×21.34×13.46 cm | 0.85 | 0.06（规格表） | — | TI×HI |
| PH-DLP1352 | 电子产品 | Philips DLP1352NB/94 充电器 | 6 | 36 | 无数据 | 无数据 | 无数据 | — | 重量；内包装和箱的尺寸；TI×HI |
| TYL-500-100 | 医药 | Tylenol Extra Strength 500 mg，100 粒胶囊 | — | 48 | 无数据 | 无数据 | 无数据 | — | 尺寸和重量；TI×HI |
| GLV-NIT-M | 医药 | 丁腈手套 M 码，100 只一盒 | — | 10 | 无数据 | 无数据 | 无数据 | — | 尺寸和重量；TI×HI；GTIN |
| GILDAN-5000-M | 服装 | Gildan 5000 T 恤 M 码 | — | 72 | 无数据 | 无数据 | 无数据 | — | 箱的尺寸和重量 |
| TRU-GAV3 | 汽配 | Truper 3 号可堆叠零件盒 | 6 | 48 | 无数据 | 无数据 | 无数据 | 384 件 | 重量；外箱尺寸；TI×HI |
| TRU-CATA36 | 汽配 | Truper 36" 修车工作台 | — | 1 | 无数据 | 无数据 | 无数据 | 26 件 | 重量；箱的尺寸；TI×HI |
| FRAM-PH3593A | 汽配 | Fram PH3593A 机油滤清器（3.02 in × 3.39 in） | — | — | — | — | 无数据 | — | 重量；每箱件数；箱的尺寸；TI×HI |

`pnpm seed:productos` 在最高 160 cm 的 GMA 托盘上算出的码盘方案（本分支的实际输出）：Van Camp's 9×14（因重量裁剪）、La Choy 8×5、Duncan Hines 8×4（因重量：每箱 22.6 kg）、Jones 10×9（因重量：100 箱会超过 907 kg）、DLP2620 充电器计算得 6×6（149 cm）。

### 6.2 托盘

| 编码 | 尺寸 | 高度 | 皮重 | 采用的载重 | 来源和备注 |
|---|---|---|---|---|---|
| GMA-48X40 | 48×40 in（1219×1016 mm） | 14 cm（5.5–6 in） | 18.5 kg（15–22 kg 的中间值） | 907 kg（动载范围 2,000–2,800 lb 的下限） | Interlake Mecalux，"GMA pallet" |
| EUR-1200X800 | 1200×800 mm（EN 13698-1） | 14 cm | 5.4 kg | 动载 1,000 kg | 按 Mecalux 的 EUR/EPAL 尺寸；Alveo 2026 目录的塑料托盘 TAEXP-03 |
| ISO-1200X1000 | 1200×1000 mm（ISO 6780） | 14 cm | 9 kg | 动载 1,250 kg（上货架 800） | Alveo 2026 目录，镂空型号 TAR-01 |
| MX-1200X1000-RACK | 1.20×1.00 m | 15 cm | 21 kg | 上货架 1,000 kg（动载 1,200） | Alveo 2026 目录，STD1011 |

关于“墨西哥最常见的托盘”：**我没有找到能说明这一点的公开资料**。在查到的墨西哥目录里，1200×1000 mm 是适合上货架型号最多的尺寸，而该目录自己把 STD1011（1200×1000）称为“美式尺寸”；严格意义上的 GMA 是 1219×1016。我把它留作待决事项（第 10 节）。

### 6.3 真实的客户规则（示例）

某制造商对供应商的要求：GMA 48×40 或 1200×1000，不含托盘的货物高度低于 48 in，低于 1,000 lb（455 kg），不得伸出，重物放低层，不混目的地，并贴混装货物标签。`pnpm seed:productos` 把它加载为客户 `CLI-48IN` 的规则（含 14 cm 托盘共 135.9 cm，455 kg，GMA），测试会用到它。

---

## 7. 参考过的公开资料

1. Interlake Mecalux，"GMA pallet"（尺寸、高度、皮重、载重）：https://www.interlakemecalux.com/blog/gma-pallet
2. Mecalux，"Euro pallet vs US pallet"（EUR 1200×800、EN 13698-1、ISO 6780、1200×1000）：https://www.mecalux.com/blog/euro-pallet-vs-us-pallet
3. Alveo，2026 年塑料托盘目录（墨西哥型号 1200×800、1200×1000，静载、动载和上货架载重）：https://alveo.mx/wp-content/uploads/2025/11/Catalogo-Tarimas-de-Plastico-2026.pdf
4. Snap-on，Standard for Pallet and Unit Loads（高度、重量、不得伸出、重物放低层、混装货物）：https://Snapon.com/Snap-on-Files/Suppliers/Packaging-and-Labeling-Guidelines/StandardforPalletandUnitLoads.pdf
5. GS1 Australia，SSCC（结构、AI 00）：https://www.gs1au.org/standards/id-keys/sscc ；GS1 瑞典，"Create SSCC"：https://gs1.se/en/guides/how-to-guides/create-sscc/
6. 用模 10 算法校验 SSCC 的指南，示例 356012345000000012：https://birth1mark.github.io/sscc-check/guide.html
7. 商品规格表（包装数据）：Conagra Foodservice（Van Camp's、La Choy、Slim Jim、Andy Capp's、Duncan Hines）、Jones Soda 餐饮服务指南、Frost-Flex PF5 规格单（WebstaurantStore）、Philips 产品单（DLP2620/05、DLP2407/37、DLP1352NB/94）、McKesson（Tylenol 500 mg）、Imperial Brady（Aquafina、MND202 手套）、Gildan 5000 规格单、Truper 技术规格表（GAV-3、CATA-36X）、Plumbers Stock（Fram PH3593A）。每个 URL 都在 `apps/server/src/demo/productos-reales.ts` 的对应记录里。
8. Liverpool（墨西哥百货公司）的供应商体积手册（箱子怎么测量、朝向标识、堆码和堆码上限、某配送中心最高 2.60 m）：https://portal-servicios.liverpool.com.mx/irj/go/km/docs/documents/Anonymous/Est%c3%a1ndares%20de%20Entrega/Volumetria/Manual%20de%20proveedor%20-%20Volumetr%23a%20Soft%20Line%2c%20Hard%20Line%20y%20Big%20Ticket%20V5.2%2020190129.pdf

这些资料只用来了解流程和获取尺寸；没有复制任何 WMS 供应商的文字、页面或代码。

---

## 8. 差距矩阵

“改进前”对照基线分支 `fase-9`（28560e6）。

| 流程 / 例外 | 改进前 | 改进后 | 证据 |
|---|---|---|---|
| 嵌套 LPN（托盘 > 箱子） | 缺失（扁平 LPN） | 满足 | `lpn.nest`；测试 "arma cajas, las anida…" |
| 按商品、批次、效期、序列号、货主的 LPN 明细 | 部分（有余额，没有视图） | 满足 | `view.lpn`（带明细行、整箱 + 散件的节点） |
| 带尺寸和皮重的容器类型 | 部分（只有包装用的箱子和托盘） | 满足 | `carton.type_set`，含笼车、集装箱、最大高度、等级、来源 |
| 扫一次码移动整棵树，每个余额一条流水 | 部分（`putaway.confirm_lpn` 只用于上架任务，没有子 LPN） | 满足 | `lpn.move`；测试核对流水条数和账 |
| 创建、解除嵌套、拆分、合并、重新贴标、拆托、清空 | 部分（扁平的拆分、合并和重新贴标） | 满足 | 3.3 的命令；本模块的测试 |
| LPN 历史 | 缺失 | 满足 | `wms.lpn_event` + `view.lpn` 里的流水 |
| X1–X3 嵌套（自身、循环、托盘放进箱子） | 缺失 | 满足 | "excepciones al anidar…" |
| X4 LPN 在两个库位 | 部分（只在收货时） | 满足（即时检查加数据库兜底） | "un LPN no queda en dos ubicaciones…" |
| X5–X6 已关闭、已发运、已作废 | 缺失 | 满足 | "cerrado, embarcado y anulado…" |
| X7–X9 LPN 混放 | 缺失 | 满足（可调） | "mezclas…" |
| X10 有部分已预留时移动 | 部分（只在合并时） | 满足，说明是哪些订单 | "no se mueve, desarma ni vacía…" |
| X11–X12 标签重复、已用过、SSCC | 部分（重新贴标时查重复） | 满足 | "etiqueta repetida…"、"con formato SSCC…" |
| 带 TI、HI、堆码、此面朝上的层级 | 部分（系数、尺寸、重量） | 满足 | `item.uom_set`；"TI×HI debe cuadrar…" |
| 调整、状态、货主变更时按系数换算 | 缺失（把箱数当件数） | 满足 | "el ajuste por código de caja…" |
| 计算并裁剪码盘方案（TI×HI） | 缺失 | 满足 | `view.pallet_pattern`；码盘方案测试 |
| 带校验的库存码盘 | 缺失 | 满足 | `lpn.build`；"arma una tarima monoproducto…" |
| 带高度和重量的托盘关闭 | 缺失 | 满足 | `lpn.close`、`pack.close`；X13–X15 |
| 按客户或承运商的限值 | 缺失 | 满足 | `pallet.rule_set`；"cajas sobre tarima…" |
| 按订单或停靠点的混装托盘、混客户 | 缺失（只能同一订单） | 满足 | `pallet.mix_scope`；"mezcla de clientes…" |
| 出库托盘的层、堆码、重物放低层 | 缺失 | 满足 | `pack.nest`/`pack.open`；X16–X17 |
| 为一个订单或停靠点规划托盘 | 缺失 | 满足 | `view.pallet_plan`；"plan de tarimas…" |
| 考虑不兼容、单独装、摆放顺序的装箱计算 | 部分（体积和重量） | 满足 | `pack.suggest`；"cartonización…" |
| 关箱时校验（重量、体积、混放） | 部分（重量对比预期） | 满足 | "cierre de caja…" |
| LPN 标签和 GS1-128 SSCC | 缺失 | 满足 | `view.lpn_label`、`lpn.print`；"con formato SSCC…" |
| 注明来源的真实商品和托盘 | 缺失 | 满足（18 种商品、4 种托盘、1 条规则） | `productos-reales.ts`、`pnpm seed:productos` |
| 容器页面 | 缺失 | 满足 | `/contenedores` |
| RF 码盘、嵌套、移动、关闭、拆托 | 部分（整托收货和上架） | 满足 | `ui.ts`；已有的 RF 流程测试 |

---

## 9. 对共享文件的改动

- `core/inventory.ts`（`applyMovement`）：4 行，在流水从外部把货放进 LPN 时调用 `assertLpnAccepts`。
- `core/errors.ts`：数据库的错误码 `WM409`（带自定义提示的规则，例如“一个 LPN 在两个库位”）转换为带该提示的冲突。
- `modules/inventory.ts`：`inventory.adjust` 和 `inventory.change_status` 乘以所扫单位的换算系数；`inventory-control.ts`：`inventory.owner_change` 和三个 LPN 工具也一样。
- `modules/outbound.ts`：带托盘的 `pack.open` 经过 `placeOnPallet`；`pack.close` 接受 `heightCm` 并调用 `checkContainerOnClose`。
- `modules/locations.ts`：`item.uom_set` 增加 TI、HI、堆码和朝向；`view.item_packaging` 显示它们。
- `modules/security.ts`：主管有 `lpn.*` 和 `pallet.*` 权限，作业角色有现场的权限（迁移会把它们加到已有组织）。
- `labels/code128.ts`、`labels/zpl.ts`：GS1-128。
- `test/inventario.test.ts`：一行。用一个已合并（因而已作废）的 LPN 的编码重新贴标，现在提示“已用过”，而不是“已存在”。

---

## 10. 待办（如实说明）和待决事项

1. **出库托盘装车时不会把它上面的箱子一起装上。** `load.scan`（装车模块）只登记扫到的那个容器；如果箱子码在托盘上，目前要一个一个扫。合理的做法是扫托盘就把它上面的箱子一起装上（卸下时也一起卸下）。我没有改，因为那属于装车模块，而且会影响它对“应装数量”的统计；改动不大。
2. **按停靠点混装的出库托盘仍然挂在某一个订单下。** `wms.container.order_id` 是必填的；按停靠点的托盘属于开托时的那个订单，却装着同一客户其他订单的箱子。其他订单的装箱单会把它们的箱子显示为“在托盘 X 上”。不挂订单的托盘需要改动装车和发运。
3. **库存 LPN 和出库箱子是两个世界。** 拣货时，货物离开 LPN，进入没有 LPN 的备货区；包装环节把箱子记在 `wms.container` 里。把整个托盘（LPN）不拆开直接拣到发运区，仍是待办（拣货模块已记为待办 7）。
4. **在 LPN 内盘点。** `count.submit` 仍然只盘不在 LPN 里的东西（库存模块的待办）；下一步是“按 LPN”盘点（扫标签，不拆开就确认内容）。
5. **箱子在层上的摆放。** 层数是按面积和装满比例计算的，不是精确的几何摆放（不画出每个箱子放在哪里，也没有交错码放）。作为给码盘员的建议，这样是实事求是的；3D 优化器留到下一轮。
6. **出库托盘的堆码**使用包装箱内所装商品的箱单位堆码；装有“不可堆码”商品的包装箱继承这个限制。
7. **标签**：只有一个 LPN 模板（4×6 in）。按客户的模板（像零售商要求的那样带客户数据的托盘标签）留给个性化模块。
8. **E2E**：我把 `/contenedores` 加进了 `pantallas.spec.ts`，但没有在这台机器上运行 Playwright。

**需要项目所有者决定的事项。**
- 演示里用哪种托盘作为“墨西哥标准托盘”？我建议在有来源另有说法之前用 1200×1000 mm（MX-1200X1000-RACK）；如果你知道有哪个墨西哥标准或协会规定了它，我会引用。
- 出厂默认值：关闭超限托盘、关闭超重或混放不兼容货物的箱子时，我选的是拦截；“重物放低层”只提醒。所有行业都这样吗？
- 商品目录用的是美国品牌的商品，因为它们公布了完整的物流规格表（TI×HI、箱重和箱尺寸）。如果你能拿到公开的墨西哥物流规格表（来自超市或制造商），我会替换。
