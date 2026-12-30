<!-- fuente: docs/procesos/reglas-almacenaje.md d1c866644951 -->
# 存储规则：品类、隔离、库位细分、上架和周转

[Español](../../procesos/reglas-almacenaje.md) · [English](../../en/procesos/reglas-almacenaje.md) · **简体中文** · [日本語](../../ja/procesos/reglas-almacenaje.md) · [Português](../../pt-BR/procesos/reglas-almacenaje.md) · [Deutsch](../../de/procesos/reglas-almacenaje.md)

## 一页看懂

- **这是什么：**存储规则的调研和现状：商品品类和分组、隔离、隔间、尺寸、上架规则、周转，以及按库位的安全规定。
- **要点：**规则写在货物类型上，而不是写在单个商品上。每条流水都由 `apps/server/src/core/location-rules.ts` 应用这些规则；重量、尺寸和高度的规定在 `apps/server/src/core/location-safety.ts` 里。
- **直接跳到：**[0. 真实的仓库怎样思考](#0-真实的仓库怎样思考实现的模型) · [1.2 隔离](#12-按货物类型的隔离什么和什么要分开) · [1.9 按库位的安全规定](#19-按库位的安全规定第-8-轮) · [3. 差距矩阵](#3-差距矩阵)

第二轮的模块。它扩展了 `docs/procesos/ubicaciones.md`（那里已经覆盖了物理层级、容量、温度、管控品、按联合国类别的危险品及不相容表、混放、固定库位和锁定），补上了让系统能够决定以下问题所缺的部分：**什么可以和什么放在一起**、**放在库位的哪个部分**、**相隔多远**、**按什么顺序上架**，以及**按什么顺序出库**。

分支：`ola2-reglas`。测试：`apps/server/test/reglas.test.ts`（33 个测试）。迁移：`110_reglas_almacenaje.sql`。代码：`src/core/storage-groups.ts`（新）、`src/core/location-rules.ts`、`src/core/putaway.ts`、`src/core/putaway-rules.ts`、`src/modules/outbound-core.ts`、`src/modules/reglas.ts`（新）。页面：`apps/web/src/pages/Reglas.tsx`，路由 `/reglas`。

---

## 0. 真实的仓库怎样思考（实现的模型）

在现场没人会说“这个 SKU 不能和那个 SKU 放一起”。大家说的是“湿货不能和干货放一起”“漂白水不能放在食物上面”“生的永远放下面”“锂电池放进它的笼子”“重的放下面，走得最快的放在齐腰高”。也就是说，规则写在**货物类型**上，而不是写在单个商品上。所以模型有三层：

1. **商品分类。**
   - *商业品类*（部门 > 品类 > 子品类）：采购和销售看到的样子。“杂货 > 谷物 > 大米”。
   - *类别*（原本就有）：作业看到的样子，有自己的层级。
   - *存储分组*：风险或照管标签（“干货”“湿货”“过敏原：花生”“清洁用化学品”“气雾剂”“锂电池”“高价值”“生食”“即食”）。一件商品可以有多个分组。它从品类和类别继承分组，商品也可以**移除**继承来的分组（西红柿在“杂货”下面，杂货是“干货”，但西红柿是“湿货”）。
2. **分组之间的规则**（相容性矩阵），带有实际规则要求的**间隔级别**：
   - `location`：不能在同一个库位（每个隔间单独算）。
   - `adjacent`：连相邻的库位也不行：货架的同一列（上下方向，防滴漏）、同一层的相邻列，以及同一库位的兄弟隔间。
   - `aisle`：不能在同一条巷道。
   - `zone`：不能在同一个库区（房间、冷库、库房）。
   - `below`：在同一列中，A 必须始终在 B 下方（生食在即食下方；液体在固体下方）。
   - `none`：允许。用于让某个库区或仓库**取消**一条通用规则。
   规则可以属于组织、仓库或库区；最具体的那条生效。
3. **位置的限制**：一个库区、库位或隔间“仅接受”某些分组（搁板的干燥侧：只接受“干货”），或“不接受”另一些（食品区：不接受“化学品”）。

所有校验都在 `applyMovement` 里完成，所以对收货、上架、移库、拣货、补货、盘点、退货或导入都一样适用；上架建议器也用同样的函数，不会建议之后会被拒绝的东西。

---

## 1. 流程目录

### 1.1 商品品类和分组

**是什么。**给商品目录分类，让规则按类型写一次，而不是按 SKU 写。在有 20,000 个 SKU 的综合零售里，没人会一件一件地配置。

**谁。**主数据（商品建档），由质量 / 食品安全或安全卫生负责风险分组。仓库主管审核首选库区。

**变体。**
- 3 层的商业品类（部门 > 品类 > 子品类），在零售和超市里最常见。
- 带自由层级的作业类别（原本就有），用于控制行为：FEFO、收货时隔离、录入温度。
- 来自供应商目录的分组（标签上声明的过敏原、安全数据表上的联合国类别）。
- 商品层面的例外：不随自己品类的产品。

**配置什么。**`item_family.create`（带层级和上级）、`item.family_assign`、`storage_group.create`（类别和首选库区）、对商品、类别或品类使用 `mode: include | exclude` 的 `storage_group.assign`。任何按类别生效的多级设置也按品类生效（层级 `item_family`），继承顺序为：商品 → 类别 → 品类 → 库位 → 库区 → 货主 → 仓库 → 组织。

**异常。**
- 品类的上级层级不对（子品类挂在部门下）：拒绝。
- 部门有上级，或品类没有部门：拒绝。
- 归档还有子品类或商品的品类：拒绝，必须先重新分配。
- 分配到已归档的品类：拒绝。
- 商品不应继承某个分组（“杂货”里的西红柿）：`mode: exclude`；去掉这个排除就会重新继承。
- 已归档的分组：不再在继承、规则和限制中生效，命令会提示有多少规则和限制因此失效。

### 1.2 按货物类型的隔离（什么和什么要分开）

这张表是配置矩阵的基础。“级别”一列用的是系统里的级别。资料没有给出距离的地方会注明；建议的级别是实施时的判断，必须由运营方根据自己适用的法规和安全数据表来确认。

| 货物 | 要与之分开的 | 建议级别 | 原因 / 来源 |
|---|---|---|---|
| 食品（全部） | 洗涤剂、清洁剂、化学品、有毒物质 | `zone`（单独划定的场所）；至少 `adjacent` | NOM-251-SSA1-2009（墨西哥卫生规范），5.4.2：存放在与原料区和食品区分开并划定界限的场所。Logistics Cluster："always store food separately from chemicals"。 |
| 食品 | 农药 | `zone` + 库区限制“仅农药”和限制进入 | NOM-251，5.10.10：隔离的区域、容器或柜子，限制进入。 |
| 食品和药品 | 燃料 | `zone`（在建筑物外，相距 10 m 或以上） | Logistics Cluster：燃料放在主建筑之外，至少相距 10 m。 |
| 食品 | 药品和医疗用品 | `zone` | Logistics Cluster：医疗用品要与化学品、食品和危险品分开。 |
| 动物源生食 | 即食食品（熟食、洗净的水果和蔬菜） | `below`（生食永远在下）或 `adjacent` | 食品法规（WAC 246-215-03306，基于 FDA 的 Food Code）：存储时把生食和即食分开；例外：加工并包装好的冷冻品。 |
| 牛肉、鸡肉、鱼、猪肉之间 | 彼此之间 | `location` | 同一来源：生的不同蛋白质要分开，除非作为配料组合在一起。 |
| 加工产品 | 未加工产品（即使温度要求相同） | `location` | NOM-251，5.5.5。 |
| 干货（谷物、面粉、饼干） | 湿货（水果、蔬菜、鲜奶酪、甜面包） | `location` 或隔间 | 食品安全实践：湿气和霉菌会传到干货上；NOM-251 5.4.4 要求空气流通，5.4.1 要求条件适合产品类型。这是项目负责人举的例子。 |
| 液态过敏原（液蛋、牛奶） | 不含该过敏原的产品 | `below`（放在最下面） | GCCA 过敏原公报：液态过敏原放在货架最底层，以免滴漏。 |
| 非密封包装的过敏原（麻袋、散装） | 不含该过敏原的产品 | `zone` 或带“仅该过敏原”限制的指定库位 | GCCA：为非密封包装的过敏原指定专门位置（有气流传播风险）。 |
| 密封包装的过敏原 | — | 无规则或 `location` | GCCA：主要风险在开口包装；要记录哪些是密封的。 |
| 氧化剂（5.1） | 易燃品（3、2.1、4.x） | `zone` 或 5 m | Safe Work Australia：始终不相容；要分开。 |
| 酸 | 碱 | `location`，相距 3 m；绝不共用围堰 | Safe Work Australia：酸和碱不相容；从围堰边缘起一般最小距离 3 m；不共用围堰或排水。 |
| 危险液体 | 固体 | `below`（液体在下） | Safe Work Australia：液体不存放在固体上方。 |
| 有机过氧化物和自反应物质（5.2、4.1） | 所有货物 | 库区限制“仅 5.2”（隔绝） | Safe Work Australia：在专用的仓储或柜子里隔绝存放。 |
| 压缩气体 | 易燃品和热源 | `zone`（有顶棚的室外，固定好） | Safe Work Australia 和 Logistics Cluster：远离热源，固定或平放。 |
| 2 级和 3 级气雾剂 | 其他货物；易燃液体 | 库区限制“仅气雾剂”（笼区） | 消防法规（NYC FC 第 28 章）：在只放气雾剂的区域隔离存放，从地面到天花板的钢丝网，高风险货物距钢丝网 8 英尺（2.4 m），不隔离时按区域限制重量。 |
| 大容量锂电池 | 其他货物；损坏的电池 | 库区限制“仅电池”（单独的区块）；损坏的放在室外隔离区 | IUMI（2026）：大容量电池单独成块，电量 30% 或以下，损坏或退回的电池放在建筑物外。FM Global 有自己的数据表。 |
| 隔离、不合格、召回、假冒、过期的药品 | 可销售库存 | 状态 + 隔离区；限制“仅隔离” | WHO TRS 1025 附件 7，9.2、10.5、12.18、12.26、20.3：分开并限制进入的区域，或具有同等安全性的电子系统。COFEPRIS（核查表）对配送商也有同样要求。 |
| 麻醉品和高风险品（放射性、易燃） | 所有货物 | 管控库位（原本就有）+ 分组 | WHO TRS 1025，12.28 和 12.31：带额外安全措施的专用区域。 |
| 医药冷链 | 常温 | 温度类别（原本就有） | WHO TRS 1025，附录 1：受控常温 15–25 °C，冷藏 5 ± 3 °C，冷冻 −20 ± 5 °C，超低温 −70 ± 10 °C，干燥 ≤ 60% RH。 |
| 静电敏感电子元件（ESDS） | 塑料和易带电材料；防护区之外 | 库区限制“仅 ESD”（防护区） | NASA-HDBK-8739.21，8.1.1：只在防护区操作；在防护区外要用屏蔽包装再装进防护容器；区域湿度 30–70% RH。 |
| 纺织品、纸、纸板 | 潮湿区域；有气味的化学品 | `zone` 或 `adjacent` | 行业实践：会吸收湿气和气味。没有引用规范。 |
| 食品（人吃的） | 宠物食品、饲料、化肥 | `adjacent`（宠物）/ `zone`（化肥） | 化肥：Logistics Cluster（化学品）。宠物：零售实践，避免标签混淆和虫害；没有引用规范。 |
| 气味重的产品（洗涤剂、香皂、杀虫剂、咖啡、香料） | 吸味的产品（面粉、饼干、大米、纺织品） | `adjacent` 或 `aisle` | 清洁用品依据 NOM-251 5.4.2；其余：实践（气味转移）。 |
| 高价值（手机、香水、烈酒） | 其他货物 | 管控库位 + 限制“仅高价值”（笼区） | 21 CFR 1301.72 描述了管控物质用的笼区/保险库；高价值商品同样适用。 |
| 重物（每件 ≥ 23 kg） | 高层 | 通过设置限定最大高度 | 人体工效（Cisco-Eagle）：周转慢的重物放在膝盖高度或以下。23 kg 是人体工效学中最常引用的推荐负重上限；可调整。 |
| 大件 | 托盘货架 | 优先放地面 | Cisco-Eagle：大而轻、周转慢的放高处；周转快的大件放黄金区或地面。 |
| 易碎品 | 上面压重物 | `below`（易碎品绝不在重物下面，配置为“重物在易碎品下方”） | 堆码实践；Logistics Cluster 限制堆码高度（水泥，15 袋）。 |
| 过期或生虫的产品 | 所有可销售的货物 | 状态 `hold`/`damaged`（原本就有）+ 库区 | Logistics Cluster：生虫的食品立即隔离；过期品单独存放，直到处置。NOM-251 6.1.1：设置不合格品、退货和过期品区域。 |

### 1.3 按行业：怎样配置

| 行业 | 典型分组 | 典型规则 | 周转 |
|---|---|---|---|
| 便利店（后仓） | 干货、湿货、冷藏、冷冻、化学品、高价值（香烟、充值卡） | 化学品 `adjacent` 食品；干货 `location` 湿货；香烟放管控库位 | 生鲜 FEFO，其余 FIFO |
| 购物中心（商户共用装卸区） | 按商户业态：食品、化学品、气雾剂 | 按装卸区库区设限制；按店铺设货主（原本就有） | 按货主 |
| 超市 / 综合零售 | 3 层品类；过敏原：花生、麸质、牛奶；生食；即食；重气味 | 生食 `below` 即食；化学品 `zone` 食品；重气味 `aisle` 吸味品 | 按客户 FEFO，按 % 设最短剩余效期 |
| 食品配送中心 | 干货、湿货、生食、即食、过敏原（非密封）、宠物 | 非密封过敏原用“仅该过敏原”库区；液态过敏原 `below` 所有货物 | FEFO，自产品 FMFO |
| 药房 / 医药配送 | 隔离、不合格、过期、管控、冷链、假冒 | 限制“仅隔离”；管控品放笼区；过期品放单独库区 | 强制 FEFO；有记录的例外（带原因的非周转出库） |
| 汽配 | 重物、大件、铅酸电池（8）、油品、气雾剂、轮胎 | 酸 `location` 碱；气雾剂放笼区；轮胎放地面 | FIFO；电池按批次（充电日期） |
| 五金和建材 | 水泥（堆码不超过 15 袋）、油漆（3）、溶剂、化肥、工具 | 易燃品 `zone` 氧化剂；水泥远离墙面和潮湿货物 | FIFO |
| 电商 / 3PL | 高价值、易碎、锂电池、气雾剂、按货主 | 锂电池单独成块；气雾剂隔离；易碎品绝不在重物下面 | 按客户（FIFO、FEFO 或批次） |
| 电子产品 | ESD、锂电池、高价值 | 防护区内设限制“仅 ESD” | FIFO / 按序列号 |
| 纺织和鞋类 | 纺织品、吸味品 | 纺织品 `adjacent` 化学品和重气味；干燥库区 | FIFO / 按季节 |
| 化妆品和香水 | 易燃（香水）、气雾剂、高价值 | 气雾剂放笼区；香水放管控库位 | FEFO（开封后保质期 PAO / 效期） |
| 农业（种子、化肥、农药） | 种子、氧化性化肥（5.1）、农药 | 农药放隔离库区；氧化剂 `zone` 易燃品；种子 `zone` 农药 | FEFO（发芽率） |
| 饮料和酒类 | 玻璃（易碎）、高价值、易燃（高度酒） | 易碎品 `below`（重物在下）；酒放管控库位 | 啤酒和乳制品 FEFO |
| 宠物 | 宠物食品、兽药 | 宠物 `adjacent` 人类食品；兽药按药房处理 | FEFO |

### 1.4 库位细分（隔间）

**是什么。**把一个物理库位分成若干隔间，系统把它们当作库位处理：一块分干燥侧和潮湿侧的搁板，一个可放两个托盘的地面货位，一层带隔板的搁板，一个带托盘格的笼子。

**谁。**仓库工程或仓库主管；按风险划分时由食品安全负责。

**怎样实现。**`location.subdivide` 创建子库位（`R-01-S`、`R-01-H`），继承库区、用途、巷道、列、层、温度、管控标志、货架和离地高度；每个子库位有自己的尺寸和可接受或拒绝的分组。父库位不再接收库存（“库位 R-01 已分成隔间：请存放到 R-01-H、R-01-S”）。占用按隔间计算。`location.merge_compartments` 撤销拆分。

**异常。**有库存时拆分（拒绝：库存必须放在某个隔间里）；拆分一个隔间（不能嵌套）；再次拆分（先合并）；隔间尺寸加起来超过库位；后缀重复；合并有库存的隔间；有以被拆分库位为目的地的未完成任务（会提示）。

### 1.5 仓库尺寸

**是什么。**物理模型：库房（长、宽、净高、可用面积、地面承载力），巷道（净宽、长度、通行的设备、方向），以及货架（类型、高度、正面宽度、深度、层数、每层位数、每层和每列的承重、每层高度），并与库位关联。

**真实例子。**
- 墨西哥托盘 1.20 × 1.00 m，美国 GMA 托盘 48 × 40 英寸（1.22 × 1.02 m）。行业模块里有包装的细节。
- 选取式货架：96" 横梁放两个 40" 宽的托盘，108" 横梁放两个 48" 宽的；托盘之间留 3" 到 6" 间隙，货物与横梁之间留 4" 到 6"（Interlake Mecalux 选取式货架指南）。市场上卖的套装有 108 × 42 × 96 英寸（Uline）：42" 的立柱片配 48" 深的托盘。
- 巷道：实际宽度取决于设备参数表（转弯半径 + 货物长度 + 200 mm 余量，Toyota）。一般规则：单向巷道至少比最大的车辆或货物宽 600 mm，双向宽 900 mm，最大起升高度上方留 500 mm 净空（Mecalux、西班牙规范 NTP 852 和 EN 15620）。系统把各设备的典型参考值用作**提醒**（平衡重式 3.5 m、前移式 2.7 m、VNA 1.6 m、堆高车 2.4 m、地牛 1.8 m、步行 0.9 m）；不会阻止，因为正确的数据应取自设备的技术参数表。

**配置什么。**`warehouse.dimensions_set`、`aisle.set`、`rack.create`（生成 `pasillo-bahía-nivel-posición` 库位，带有效高度、正面宽度、深度、离地高度和每个位的最大重量；地面层的类型为“地面”）、`rack.archive`。离地高度也可以在任何库位上录入（`floorHeightCm`）。

**异常。**
- 可用面积大于长 × 宽：拒绝。
- 货架高于库房净高：拒绝；也不能把净高降到低于现有货架。
- 各层高度顺序混乱或碰到立柱片顶部：拒绝。
- 每层承重 × 层数大于每列承重：提醒（不能把所有层都装到最大）。
- 巷道比设备参考值窄，或比库房长：提醒。
- 货架要生成的编码已经有库位：关联到该货架（不重复）；如果属于另一个货架，拒绝。
- **移动时**：货架这一层承受不了（所有位加起来），或这一列承受不了：拒绝，并显示会达到的重量。
- 归档有库存的货架：拒绝。
- 制造商铭牌数据和按库位的安全规定：见第 1.9 节。

### 1.6 上架规则

**是什么。**把收到的货建议放到哪里。这是在原有功能（固定库位、合并、第一个空库位、任意库位、按商品或类别的库区、按库区的 ABC、溢出、两步上架）的基础上增加的。

**新规则（都可以按层级调整）。**
1. **按分组的首选库区**：“干货”分组优先去 SECOS 库区；“化学品”优先去 QUIM 库区。这只是偏好：放不下时会去别处找，但始终遵守矩阵。
2. **人体工效**（`inbound.putaway_ergonomics`）：
   - 重物（单件 ≥ `location.heavy_item_kg`，默认 23 kg）放到可用的最低库位。
   - 大件（单件 ≥ `inbound.putaway_bulky_m3`，0.5 m³）放到地面库位。
   - A 类（属性 `abc_class`，或按 90 天内的拣货件数）放到**黄金区**（`inbound.putaway_golden_zone_cm`，离地 70–140 cm：从腰到肩，Cisco-Eagle）。
3. **重物绝不高于 X cm 或第 N 层**（`location.heavy_max_floor_height_cm`、`location.heavy_max_level`）：硬性规则，不只是偏好；主管可以带原因授权例外（第 1.9 节）。
4. **按同一批次合并**（策略 `consolidate_lot`），不同于按同一商品合并。
5. **拣货位不混放效期**（`location.pick_forbid_mixed_expiry`）：即使库位允许混放，拣货时操作员会拿手边的，FEFO 就被打破了。
6. **先用半满的还是先用空的**（`inbound.putaway_fill_preference`）。
7. 按 ABC 库区的查找（第一轮做的）现在会检查**所有**目的地规则；以前只检查件数和混放，可能建议一个之后因温度或分组被拒绝的库位。

**异常。**没有相容的库位：溢出或任务没有目的地（原本就有）。已拆分的库位：永远不会建议父库位。已有的货违反矩阵：跳过该候选。

### 1.7 周转

**是什么。**库存出库的顺序。
- **FIFO**：按批次的收货日期（没有批次时按余额的收货日期）。
- **FEFO**：按效期；相同时按收货日期。
- **LIFO**：最近收的先出（适用于不易腐的散装货，或按 WHO 的说法用于车辆装载）。
- **FMFO**（新）：按生产日期（自产品、葡萄酒、种子）。
- **LOT**（新）：按批号升序（儒略日期批号）。
- **指定批次**：订单行指定一个批次（原本就有）。
- **按客户**（新）：`customer.rotation_set` 设定客户的策略、最短剩余天数和**最低剩余效期百分比**（连锁零售的典型规则：收货时剩余 2/3 或 3/4 的效期）。生效的最短剩余效期取设置和客户两者中较大的那个。

**例外：不按周转出库。**欧洲药品良好分销规范指南要求对周转的例外做记录（gmp-compliance.org）。实现如下：
- 拣货时如果扫到一个打破周转顺序的批次，系统会拒绝，并说明主管可以授权。
- 带上 `rotationOverrideReason` 和 `pick.rotation_override` 权限（主管有；作业人员没有）就会接受，并记入日志 `wms.rotation_override`（不可更改）和审计记录。
- 拣货前，`allocation.force_lot` 可以带原因把该行重新分配到另一个批次（例如客户为了促销接受效期更短的批次）。
- **永远不能**绕过：冻结的批次、最短剩余效期、客户指定的批次。
- `view.rotation_overrides` 列出谁、什么时候、本该出哪个批次、实际拿了哪个、为什么。

### 1.8 自定义规则（给用户规则引擎的挂钩）

每个决策点都有一个有文档的函数，让用户的规则引擎用一行代码就能挂上：
- `core/location-rules.ts` 中的 `registerDestinationRule(fn)`：在 `destinationViolation` 的最后运行；作用于所有流水和上架。
- `core/putaway.ts` 中的 `registerPutawayRanker(fn)`：在校验之前对候选库位重新排序或过滤（不能绕过规则）。
- `modules/outbound-core.ts` 中的 `registerAllocationOrder(fn)`：在周转排序之后，对一行的候选库存重新排序或过滤（不能凭空造出余额）。

---

### 1.9 按库位的安全规定（第 8 轮）

**是什么。**防止很重或很高的东西放在高货架上不该放的地方。这些规定在 `core/location-safety.ts` 里，每条流水和每次上架建议都会运行。使用说明：标准管理手册第 2.11 节；设计：标准技术手册第 6.5 节。

**真实的仓库怎样思考。**货架铭牌写明每对横梁和每片立柱能承受多少，这个载荷永远要遵守。叉车有自己的铭牌：越高，能举的越轻（剩余承载能力）。人工搬运的东西有重量上限，最好不要放在肩膀以上。一个太高的托盘即使放得下也会不稳。如果数据不存在，主管希望在出事之前就知道。

**规定。**

| 规定 | 类型 | 设置或数据 | 出厂值 |
|---|---|---|---|
| 单位（件、箱或连托盘的托盘货）能放得下，可以在底面上转向；只有允许时才能放倒 | 物理限制 | `location.fit_check`、`location.fit_clearance_cm`、`location.pallet_base_height_cm`、`item.this_side_up`、箱子上的“此面朝上” | 启用；0 cm；15 cm；否 |
| 按设备举升高度的重量（剩余承载能力） | 物理限制 | `location.max_unit_kg_by_height`（区段 `upToCm` / `maxKg`） | 空 |
| 每层每对横梁和每片立柱的载荷 | 物理限制 | `rack.set_load_data`（`levelLoadsKg`、`frameLoadKg`） | 取决于货架 |
| 重物按高度和按层的限制 | 管理规定 | `location.heavy_max_floor_height_cm`、`location.heavy_max_level` | 0（不限） |
| 最大堆码高度 | 管理规定 | `location.max_load_height_cm` | 0（不限） |
| 缺少数据（重量、尺寸、铭牌、层） | 管理规定 | `location.safety_missing_data`：`ignore`、`warn`、`block` | `warn` |

**异常。**
- 物理限制被拒绝：提示里给出能用的库位，并说明“这是物理限制：没有例外”。无论通过命令还是 SQL 都没法授权（表上的 `CHECK`）。
- 管理规定被拒绝：提示里给出建议的库位，以及怎样申请例外。主管用 `safety_exception.grant` 授权（必须填原因、小时数和使用次数）；每次使用都记入审计记录，并在 `view.safety_exceptions` 中可见；用 `safety_exception.revoke` 撤回。
- 上架建议从不使用例外，并且会把途中的货（已建议但未确认的上架）计算在内，以免同一个空位被提供两次。
- 盘点和更正登记的是已经在那里的东西：这些规定只提醒。
- “为什么放不进这里？”：`view.location_safety` 不移动任何东西就能说明原因。

## 2. 参考的公开资料

只用来理解规则；设计和文字都是原创的。

1. NOM-251-SSA1-2009，食品加工卫生规范（与化学品分开存放、先进先出、不合格品和过期品区域）：https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. WAC 246-215-03306，基于 FDA Food Code 的华盛顿州食品法规（生食与即食分开，生的蛋白质之间分开）：https://lawfilesext.leg.wa.gov/Law/WACArchive/2024/htm/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-03306.htm
3. Global Cold Chain Alliance，冷藏仓库过敏原管理公报（液态过敏原放下层，非密封包装设指定位置）：https://www.gcca.org/system/files/AllergenBulletin_Final_5_0.pdf
4. Safe Work Australia, "Managing risks of storing chemicals in the workplace"（类别、3 m 和 5 m 间距、氧化剂与易燃品、酸与碱、液体不在固体上方、气瓶）：https://www.safeworkaustralia.gov.au/system/files/documents/1902/managing-risks-of-storing-chemicals-in-the-workplace_0.pdf
5. FDNY，消防法规第 28 章，气雾剂（隔离存放、钢丝网、通道、按区域的限制）：https://www.nyc.gov/assets/fdny/downloads/pdf/about/Chapter-28.pdf
6. IUMI，锂离子电池存储建议（单独成块、30% 电量、损坏的放在建筑物外）：https://iumi.com/?p=20330
7. WHO，TRS 1025 附件 7，医疗产品良好存储和分销规范（隔离、不合格、召回、假冒、FEFO、温度）：https://www.gmp-compliance.org/files/guidemgr/TRS1025_Annex7.pdf
8. GMP-Compliance, "FIFO, FEFO, LIFO: What is the meaning?"（优先 FEFO，例外要有记录）：https://gmp-compliance.org/gmp-news/fifo-fefo-lifo-what-is-the-meaning
9. Logistics Cluster，通用存储指南（食品与化学品分开、燃料相距 10 m、水泥最多 15 袋、FEFO 和 FIFO）：https://log.logcluster.org/en/general-storage-guidelines
10. NASA-HDBK-8739.21，静电放电控制（只在防护区操作、屏蔽包装、湿度 30–70%）：https://standards.nasa.gov/sites/default/files/standards/NASA/Baseline/0/nasa-hdbk-873921.pdf
11. Cisco-Eagle，仓储人体工效和黄金区：https://www.cisco-eagle.com/blog/2021/04/15/warehouse-ergonomics
12. Interlake Mecalux，选取式货架指南（96" 和 108" 横梁、间隙）：https://argo.webstaurantstore.com/documents/pdf/buying_guide/interlake_mecalux_-_selective_pallet_rack_guide.pdf
13. Uline，108 × 42 × 96 英寸的货架套装（商用尺寸）：https://www.uline.com/product/detail/h-6187/pallet-racks/2-shelf-pallet-rack-starter-unit-108-x-42-x-96
14. Mecalux，叉车的巷道宽度和高度（比车辆宽 600 / 900 mm，起升高度上方 500 mm）：https://www.mecalux.com/warehouse-manual/warehouse-design/forklift-aisle-width
15. Toyota Material Handling，巷道宽度指南（按设备类型的公式，200 mm 余量）：https://baltic.toyota-forklifts.eu/guides/aisle-width-guide/
16. NIOSH，修订版搬举方程（人工搬举的负荷常数 23 kg）：`location.heavy_item_kg` 出厂值的来源。
17. OSHA 29 CFR 1910.176(b)：堆码的货物必须稳定并限制高度，以免滑落或倒塌（最大堆码高度规定）。
18. OSHA 29 CFR 1910.178：叉车的额定载荷铭牌，不得超过（按设备举升高度的重量规定）。
19. ANSI MH16.1（RMI 的钢货架规范）和 EN 15635（货架的使用与维护）：可见的载荷铭牌，标明每层和每列的载荷（`rack.set_load_data` 的数据）。

---

## 3. 差距矩阵

“之前”：基础分支 `fase-9`（commit 28560e6）。“之后”：本分支，附证据。测试来自 `test/reglas.test.ts`，另有说明的除外。引号里是测试名称，保留西班牙语原文，方便搜索。

| 流程 / 异常 | 之前 | 之后 | 证据 |
|---|---|---|---|
| 部门 > 品类 > 子品类 | 缺失（只有类别） | 满足 | `item_family.create`；测试 "jerarquía departamento > familia > subfamilia" |
| 上级层级不对、部门有上级、品类没有上级、编码重复 | 缺失 | 满足 | 同一个测试 |
| 品类上配置的设置由其商品继承 | 缺失 | 满足（多级设置中的 `item_family` 层级） | 测试 "un ajuste de la familia lo heredan..." |
| 不能按类别配置的设置也不能按品类配置 | n/a | 满足 | 同一个测试 |
| 归档有下级或商品的品类 | n/a | 满足（拒绝） | 测试 "no se archiva una familia..." |
| 每件商品可有多个存储分组 | 缺失 | 满足 | `storage_group.*`；测试 "el perfil del artículo..." |
| 按品类和类别继承分组，可在商品上排除 | 缺失 | 满足 | SQL 函数 `wms.item_storage_groups`；测试 "el perfil..." 和 "quitar la exclusión..." |
| 干货与湿货在同一库位 | 缺失 | 满足 | 测试 "misma ubicación: seco y húmedo..." |
| 化学品与食品在相邻库位（同一列和相邻列） | 缺失 | 满足 | 测试 "contiguas: químicos..." |
| 按巷道和按库区间隔 | 部分（只有危险品按库区） | 满足 | 测试 "pasillo y zona..." |
| 库区或仓库的规则取消通用规则 | 缺失 | 满足 | 同一个测试（QUIM 库区中的 `none`） |
| 收紧规则时提示已经放在一起的货 | 部分（只有危险品） | 满足 | `currentConflicts`；同一个测试 |
| 生食永远在即食下方 | 缺失 | 满足 | 测试 "siempre abajo..." |
| 按库区（不接受）和按库位（仅接受）的限制 | 缺失 | 满足 | 测试 "restricción por zona..." 和 "divide una repisa..." |
| 目前违反规则的库存 | 缺失 | 满足 | `view.storage_conflicts`；测试 "restricción por zona..." |
| 按层级关闭分组规则 | n/a | 满足 | 设置 `location.enforce_storage_groups`；同一个测试 |
| 矩阵不作用于月台和备货区 | n/a | 满足 | 测试 "misma ubicación..."（STG-01） |
| 权限：作业人员不能改矩阵、分组和品类 | n/a | 满足 | 测试 "permisos..." |
| 把库位拆成按侧设分组的隔间 | 缺失 | 满足 | `location.subdivide`；测试 "divide una repisa..." |
| 已拆分的库位不接收库存 | n/a | 满足 | 同一个测试 |
| 有库存时拆分、嵌套、尺寸放不下、后缀重复、再次拆分、合并有库存的隔间 | n/a | 满足 | 测试 "excepciones: con inventario..." |
| 带校验的库房尺寸 | 缺失 | 满足 | `warehouse.dimensions_set`；测试 "nave..." |
| 带宽度和设备的巷道，宽度提醒 | 缺失 | 满足 | `aisle.set`；测试 "pasillo..." |
| 带层、位、载荷的货架；生成带尺寸和高度的库位 | 缺失（按范围生成，没有每层的尺寸） | 满足 | `rack.create`；测试 "rack selectivo..." |
| 货架高于库房；把净高降到货架以下 | n/a | 满足 | 同一个测试 |
| 已有库位关联到货架 | n/a | 满足 | 同一个测试 |
| 移动时按层和按列的载荷 | 缺失 | 满足 | 规则 `rack_level_load` / `rack_bay_load`；测试 "carga por nivel y por bahía" |
| 重物不高于某个高度 | 缺失 | 满足，可调整 | 测试 "pesados no arriba..." |
| 实物单位在净高、宽度和深度上放得下，可转向（第 8 轮） | 部分（只有总体积） | 满足 | 规则 `fit_dimensions`；`normas-seguridad.test.ts` › "que la unidad quepa" |
| 重物除按 cm 外还按层限制；层高取自货架（第 8 轮） | 缺失 | 满足，可调整 | 规则 `heavy_level`；`normas-seguridad.test.ts` › "pesados abajo por nivel" |
| 最大堆码高度（第 8 轮） | 缺失（只在码盘时） | 满足，可调整 | 规则 `load_height`；`normas-seguridad.test.ts` › "alto máximo de estiba" |
| 按叉车举升高度的重量（第 8 轮） | 缺失 | 满足，可调整 | 规则 `unit_weight_height`；同一个测试 |
| 每层和每片立柱的货架铭牌（第 8 轮） | 部分（每层一个载荷、每列一个载荷） | 满足 | `rack.set_load_data`；测试 "carga por nivel de la placa y por marco" |
| 缺少检查所需的数据时提醒或阻止（第 8 轮） | 缺失（没有重量就不计算） | 满足，可调整 | 规则 `safety_data_missing`；测试 "sin datos de placa avisa..." |
| 主管带原因、次数和审计的例外；物理限制永远不行（第 8 轮） | 缺失 | 满足 | `safety_exception.*`；测试 "solo supervisión autoriza..." |
| 上架时计入途中的货（第 8 轮） | 缺失（只有商品混放） | 满足 | `inTransit`；测试 "cuenta lo que ya va en camino..." |
| 按位和按体积的占用率（库区、巷道、货架） | 部分（按库位） | 满足 | `view.warehouse_occupancy`；测试 "ocupación..." |
| 归档有库存的货架 | n/a | 满足 | 测试 "no se archiva un rack..." |
| 按分组的首选库区上架 | 缺失 | 满足 | 测试 "zona preferida del grupo..." |
| 上架遵守矩阵 | 缺失 | 满足 | 同一个测试 |
| 重物放低、大件放地面、A 类放黄金区 | 缺失（ABC 只按库区） | 满足，可调整 | 测试 "pesados abajo..." |
| 先用半满的 / 先用空的 | 缺失 | 满足 | 测试 "primero parcialmente llenas..." |
| 按同一批次合并 | 部分（同一商品） | 满足 | 策略 `consolidate_lot`；测试 "consolidar con el mismo lote" |
| 拣货位绝不混放效期 | 部分（按库位） | 满足，通过设置 | 测试 "nunca mezclar caducidades..." |
| 按 ABC 库区的查找遵守所有规则 | 缺失（只有件数和混放） | 满足 | `putaway-rules.ts` 使用 `destinationViolation` |
| FIFO、FEFO、LIFO | 满足 | 满足（相同时按收货日期） | 现有的拣货测试 |
| FMFO 和按批号 | 缺失 | 满足 | 测试 "FEFO, FMFO y por código de lote..." |
| 客户自己的周转规则 | 缺失 | 满足 | `customer.rotation_set`；同一个测试 |
| 客户的最短剩余效期，按天和按 % | 缺失（只有按天的设置） | 满足 | 测试 "vida útil mínima del cliente en porcentaje..." |
| 带原因和权限的不按周转拣货 | 缺失（总是拒绝） | 满足 | `pick.confirm` 中的 `rotationOverrideReason`；测试 "surtir fuera de rotación..." |
| 拣货前分配不按周转的批次 | 缺失 | 满足 | `allocation.force_lot`；测试 "asignar un lote fuera de rotación..." |
| 强制指定批次时不跳过冻结和剩余效期 | n/a | 满足 | 同一个测试 |
| 不按周转出库的日志 | 缺失 | 满足 | `wms.rotation_override`、`view.rotation_overrides` |
| 自定义规则的挂钩（目的地、上架、库存分配） | 缺失 | 满足 | 测试 "puntos de enganche..." |
| 管理页面 | 缺失 | 满足 | `apps/web/src/pages/Reglas.tsx`，路由 `/reglas` |
| 流水台账与余额对得上 | 满足 | 满足 | 最后一个测试 |

---

## 4. 尚未完成的事项（实话实说）

- **默认矩阵。**和危险品表一样，出厂时不预置任何规则或分组：这取决于每个运营方适用的法规和安全数据表。行业模块应该把第 1.3 节的分组和规则写进演示数据。
- **以米为单位的距离。**化学品方面的资料要求 3 m 或 5 m。系统按关系（同一库位、相邻、巷道、库区）计算，而不是按坐标。3 m 的要求按布局用 `adjacent` 或 `aisle` 处理；要测量真实距离，需要每个库位的 X/Y 坐标（目前没有）。
- **按列号判断相邻。**列编码是数字时才能识别相邻列；列用字母编码时，只算同一列和兄弟隔间。也没有对面巷道（背靠背）的建模。
- **大规模下的性能。**库区和巷道规则用一个 SQL 函数计算库区内每条余额的分组；对每个库区有几万条余额的仓库，最好把每个商品的分组物化（用触发器维护的表或列）。
- **按体积的占用率**取决于库位和商品（或其包装）都有尺寸；没有尺寸时，库位按位数计算，不按体积。
- **按区域总重量限制的气雾剂和锂电池**（消防法规中每 50,000 平方英尺的限额）：没有建模；用库区限制代替。
- **RF。**没有新增 RF 流程：不按周转的拣货在同一个拣货流程里带原因录入；RF 页面还缺一个可选的“不按周转原因”步骤。
- **手册。**页面和命令在这里有说明；还需要把它们写进管理手册，并配上四个行业的截图（由手册模块统筹）。
- **Playwright。**路由 `/reglas` 已加到 `apps/e2e/tests/pantallas.spec.ts`，但没有在这个环境里运行。
