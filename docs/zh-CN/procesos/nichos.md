<!-- fuente: docs/procesos/nichos.md 9f09d1496dd1 -->
# 行业：每种仓库怎样运作，以及 almacen-abierto 覆盖了什么

[Español](../../procesos/nichos.md) · [English](../../en/procesos/nichos.md) · **简体中文** · [日本語](../../ja/procesos/nichos.md) · [Português](../../pt-BR/procesos/nichos.md) · [Deutsch](../../de/procesos/nichos.md)

本文从**作业类型**的角度看仓库，扩展了流程调研（库位、入库、拣货、装车、场院、人效管理、库存、退货/增值服务和规模）。同一个 WMS，给药房和给冷库、家具店配置起来大不一样：库区、计量单位、周转方式、月台拒收什么、什么永远不能混放，都会变。这里针对每个行业写了：它的仓库怎样运作，它的流程和异常，涉及的法规，它的存储规则，它的指标，以及 almacen-abierto 现在用什么覆盖它，并附证据。

这不是法律意见：引用法规是为了弄清作业要求什么、系统必须能记录什么。每家公司都要和自己的药品质量负责人、安全负责人或法务确认哪些适用于自己。

覆盖程度图例：**满足**（有命令或规则，并有测试）、**部分**（用现有功能能做，但要手工操作或管控不完整）、**缺失**（没有）。

审查基准：分支 `fase-9`（commit 28560e6），加上本分支（`ola2-nichos`）新增的内容。

---

## 1. 所有行业的共同点

### 1.1 实际使用的尺寸

- **美国托盘（GMA 或 "ISO"）**：48 x 40 in = 121.9 x 101.6 cm；动载 900 到 1,270 kg，静载 1,100 到 2,100 kg（Mecalux）。由于与美国的贸易，它在墨西哥最常见。
- **欧洲托盘**：120 x 80 cm（Mecalux）。在墨西哥，制造商和分销商之间也流通 120 x 100 cm 的托盘（本地托盘厂按尺寸定做）；在配置货架位之前要和每个客户确认。
- 演示数据把前两种录入了箱型和托盘目录（`carton.type_set`，编码 `TAR-GMA` 和 `TAR-EUR`）。那里录入的**最大装载高度**（150 cm）和**最大重量**（900 kg）是演示用的设定：每个仓库要按自己货架的净空和托盘的承重来填。
- **计量单位**：几乎每个行业至少有件、箱和托盘；有的更多（螺纹钢按 12 m 一根、按米或按吨卖；鲜鸡按公斤；水按瓶和 6 瓶装）。在 almacen-abierto 中，层级在 `item.uom_set` / `item.create` 里（`uoms` 带层级、系数、尺寸和每一层的条码），数量对重量单位接受小数。
- **条码**：真实产品带有制造商的 GTIN。演示数据**不**把它们当作自己的条码：它生成前缀为 GS1 **29**（保留给内部使用）、校验位正确的 EAN-13（`src/demo/nichos/productos.ts` 中的 `codigoInterno`）。

### 1.2 周转和混放规则

| 规则 | 用在哪里 | 现在怎样配置 |
|---|---|---|
| FIFO（先进先出） | 汽配、建材、没有短效期的杂货 | `outbound.allocation_strategy` = FIFO（按仓库、类别、商品、货主） |
| FEFO（先到期先出） | 医药、食品、化妆品、饮料、农业 | `outbound.allocation_strategy` = FEFO |
| 给客户的最短剩余效期 | 食品、医药 | 按类别或客户设 `outbound.min_remaining_shelf_life_days` |
| 收货的最短剩余效期 | 医药、食品 | `inbound.min_shelf_life_days` + `inbound.short_shelf_life_action`（拒收、冻结或审批） |
| 一个货位一种商品 | 医药（规格相似）、服装（尺码）、小零件 | 库位属性 `allowMixedItems: false` |
| 一个位置一个批次 | 冷库、大批量医药 | `allowMixedLots: false` |
| 一个位置一个效期 | 食品 | `allowMixedExpiry: false` |
| 一个库位一个货主 | 3PL、购物中心 | `allowMixedOwners: false`，并按库区设 `inventory.location_owner_codes` |
| 温度 | 冷链、医药、化妆品 | 商品和库位上的 `temperatureClass` + `location.enforce_temperature_class` |
| 管控品 | 医药、医院 | 商品和库位上的 `controlled` |
| 危险品 | 化学品、农业、汽配、电子 | `hazardClass` + `hazmatApproved` + 表 `hazard.incompatibility_set`（同一库位或同一库区） |
| 不能混放的品类（湿货与干货，食品与化学品） | 杂货、宠物、农业、综合门店 | 作为通用规则**缺失**：目前只能通过按类别的上架库区（`inbound.putaway_zone_codes`）和危险类别实现。由同一轮的“规则”模块处理 |

### 1.3 怎样阅读每张卡片

每个行业都有：怎样运作，特有流程，典型异常（现场会出的问题），法规，存储规则，指标（KPI），almacen-abierto 的覆盖情况，以及在这一轮的 "lpn"、"reglas"、"motor" 和 "admin" 模块集成后适合配置哪些设置或规则。

---

## 2. 各行业概览

| 行业 | 与众不同之处 | 目前的覆盖 | 场景 `seed:nicho` |
|---|---|---|---|
| 杂货和快消品 | 大量整箱、混合托盘、宽松的 FEFO、清洁化学品要分开 | 部分 | 否（见 `seed:escala` 中的门店） |
| 冷藏和冷冻 | 每一步都看温度、月台拒收、FEFO、变重 | 大部分 | **frio** |
| 饮料 | 重、分层和混合托盘、可回收容器 | 部分 | 否 |
| 医药和医疗器械 | 卫生放行前隔离、冷链、管控品、批次召回 | 大部分 | **farmacia** |
| 医院 | 各楼层的定额库存（par level）、寄售、单剂量 | 部分 | 否 |
| 化学品和工业品 | 按类别隔离、安全数据表、泄漏 | 部分 | 否 |
| 汽配 | 大量小 SKU、轮胎、蓄电池、旧件回收、互换件 | 大部分 | **refacciones** |
| 电子和高价值品 | 逐件序列号、笼区、锂电池 | 部分 | 否 |
| 服装和鞋类 | 款-色-码矩阵、季节、退货多 | 大部分 | **moda** |
| 拆零电商 | 1-2 件的订单、截单时间、逐件包装 | 大部分 | **moda** |
| 多客户 3PL | 货主隔离、按事件计费、按客户的规则 | 大部分 | 否（见 `seed:escala` 中的购物中心） |
| 便利店 | 后仓小、卖场补货、损耗 | 满足（规模） | `seed:escala tienda` |
| 有商户的购物中心 | 共用装卸区、商户隔离、计费 | 满足（规模） | `seed:escala plaza` |
| 家具和大件 | 一件 = 多箱、地面存放、两人搬运 | 核心部分缺失 | 否 |
| 建材 | 露天场院、重量、少见的单位（吨、米） | 部分 | 否 |
| 化妆品 | 批次和效期、易燃气雾剂、样品 | 部分 | 否 |
| 图书和文具 | 寄售、退给出版社、ISBN | 部分 | 否 |
| 农业（化肥、种子和农用化学品） | 氧化剂、农药隔离、季节性 | 部分 | 否 |
| 宠物 | 重袋、宠物食品和兽药 | 部分 | 否 |

---

## 3. 各行业卡片

### 3.1 杂货和快消品（分销商或连锁的配送中心）

**怎样运作。**从制造商那里收整托（很多带 ASN 和 SSCC），存放在选取式货架或双深货架上，按箱给门店拣货，小门店则按件拣。门店订单按配送线路以波次到达；组成混合托盘（重的在下，易碎的在上），按停靠点的倒序装车。

**特有流程。**整托收货；促销品越库；按箱和按层拣货；拣货位补货；按线路组混合托盘；门店退货（过期、破损）；与制造商核对返利。

**典型异常。**托盘上有被撞或受潮的箱子（把这箱分出来，不拒收整托）；ASN 带来的是别的批次；清洁用品挨着食品；没码好的托盘在车里倒了；门店退回配送中心以短效期卖出的过期产品。

**法规。**NOM-251-SSA1-2009（卫生规范）：按性质存放并标识，以便执行先进先出（PEPS）（5.6.9）；放在托盘或货架上，不放在地面上（5.4.3）；洗涤剂和有毒物质放在分开并划定界限的区域（5.4.2）；农药放在隔离、限制进入的区域（5.10.10）。

**存储规则。**清洁化学品放自己的库区；散装食品与包装食品分开；重的放下面；易腐品 FEFO，其余 FIFO；货架按重量算容量。

**KPI。**按行和按箱的服务水平（fill rate）、库存准确率（IRA）、每小时拣箱数、过期损耗、门店退货。

**覆盖情况。**
- 带 LPN 的整托收货：满足（`receipt.receive_lpn`，测试 "recepción ciega y tarima completa (LPN)"）。
- 按箱或按件拣货：满足（`outbound.pick_by_uom`）。
- 按类别 FEFO / FIFO：满足（`outbound.allocation_strategy`，测试 "asigna FEFO, surte por ola"）。
- 拣货位补货：满足（`replenish.generate`、`seed:escala tienda`）。
- 按线路组混合托盘、重的在下：**部分**（有 `pack.nest` 和带停靠点的装车单，但没有按重量或易碎程度排序的规则）。
- 化学品与食品分开：**部分**（按类别的上架库区；除了危险类别之外，没有“不相容品类”的规则）。
- 按层拣货：**缺失**。

**其他模块集成后。**配合 "reglas"：食品、清洁和散装品类按库区隔离。配合 "lpn"：混合托盘及其按箱的内容（子 LPN）。配合 "motor"：自定义规则“剩余效期不足 N 天的箱子不发给门店 X”。

### 3.2 冷藏和冷冻食品（冷链）

**怎样运作。**冷藏库（乳制品和肉类 0 到 4 °C）和冷冻库（-18 °C 或更低），带密封门罩和通道的月台；每一行收货时都要记录温度；为了不断链要快速上架；严格 FEFO，按客户设最短剩余效期；大量变重产品。

**特有流程。**收货时测温；检查冷冻品（冰晶 = 曾经解冻）；优先上架；在冷库里拣货，因为寒冷要轮换人员；每箱实际重量（鸡肉、奶酪、肉）；过期损耗；批次召回。

**典型异常。**货车到达时温度偏高；冷冻品有解冻迹象；叉车司机把冷冻品放进冷藏库，“因为更近”；批次对客户来说剩余效期太短；箱子重量超出容差；制冷设备故障（一个冷库里的全部库存都存疑）。

**法规。**NOM-251-SSA1-2009：冷藏最高 7 °C（5.5.2），冷冻要保持产品冻结（5.5.3）；温度计或记录仪要可见（5.2.5）；温度记录要有日期、时间和设备（6.6.1）；收货拒收标准：冷藏品高于 4 °C、冷冻品有解冻迹象（5.6.7 和表 1）；拒收的货要标记并分开（7.4.3）。

**存储规则。**冷冻品绝不放在冷藏区，反之亦然；一个位置一个批次，这样 FEFO 才准确；生熟分开（5.5.5）；什么都不放在地面上。

**KPI。**温度偏离、月台到冷库的时间、过期损耗、按重量的准确率、按客户的最短剩余效期达成率。

**覆盖情况。**
- 收货时必须录入温度，按类别设范围和处理方式（拒收或冻结）：满足（`inbound.require_temperature`、`inbound.temperature_range_c`、`inbound.temperature_out_of_range_action`；场景 **frio**，测试 "un día: temperatura al recibir, congelado tibio retenido y rechazado..."）。
- 库位和商品上的温度类别，并会阻止：满足（场景 **frio**，异常 "VEGETALES es congelado y la ubicación F2-01-01-01 es refrigerado"）。
- 对冻结货物出质量检验结论：满足（`receipt.inspection_decide`）。
- 按品类设最短剩余效期的 FEFO：满足（3 天后到期的那批牛奶不会被分配；该品类要求 5 天）。
- 变重：满足（`catchWeight` + `actualWeightKg`，测试在 `ubicaciones.test.ts`）。演示中鲜鸡按公斤管理（数量带小数）。
- 带原因的过期损耗：满足（`inventory.adjust`，类别 shrinkage）。
- 冷库温度的连续记录（传感器）和报警：**缺失**。
- 月台到冷库之间离开冷环境的最长时间：**缺失**。
- 读取 GS1-128（箱码中的批次、效期和重量）：**部分**（RF 扫码枪上的 `parseGs1` 扫一次即可填入商品、批次、效期、序列号、数量和 SSCC；还缺重量，即 AI 310n）。
- 冷库故障：一次性冻结一个库区的全部库存：**部分**（`inventory.hold_place` 按库位；不能一步按库区）。

**其他模块集成后。**"reglas"：乳制品、肉类和冷冻品类，生熟隔离。"motor"：规则“如果货车温度超过 X 达 Y 分钟以上，全部进隔离”。"admin"：按收货单的温度报表。

### 3.3 饮料

**怎样运作。**重且周转快的产品（汽水、水、啤酒、果汁）；从工厂整托收货；按层或按箱拣货；配送线路给门店送货，同时回收空的可回收容器。

**特有流程。**按层拣货；混合托盘；把可回收容器作为资产管理，满的出去，空的回来；容器的检查和分拣；按最佳食用日期 FEFO。

**典型异常。**托盘塌了（玻璃碎了）；容器回来时脏了或有缺口；客户退回的容器比拿走的少；连锁不接受的短效期批次。

**法规。**卫生方面适用 NOM-251-SSA1-2009；酒精饮料有销售限制（这是客户或门店的规则，不是仓库的）。

**存储规则。**玻璃不能像 PET 那样堆码；每个位置的最大重量（一托水接近一吨）；空容器放在自己的库区（不是可销售库存）。

**KPI。**每小时箱数、破损、容器回收率、配送时间窗口达成率。

**覆盖情况。**
- FEFO、整托、按停靠点装车：满足。
- 库位按重量的容量：满足（测试 "mover a ubicación llena por peso se rechaza"）。
- 把可回收容器作为按客户的资产（借出和归还，按客户记余额）：**缺失**。可以用一个“空容器”商品加退货来近似，但没有按客户的余额。
- 按层拣货：**缺失**。

### 3.4 医药和医疗器械（分销商或连锁配送中心）

**怎样运作。**所有货物先进隔离，直到药品质量负责人审核单据和证书并放行；收货、隔离、合格、不合格、退货和管控品区域相互分开；胰岛素和疫苗走 2 到 8 °C 冷链；严格 FEFO；按批次追溯到客户；数小时内完成批次召回。

**特有流程。**由另一个人做卫生放行；冷链收货测温；管控品（麻醉药品和精神药品）放在限制进入的笼区保管；按客户最短剩余效期 FEFO 拣货；批次召回（因卫生警报、假冒或盗窃）；药房退货检验；留证销毁。

**典型异常。**胰岛素到货时超出温度范围；批次效期太短；某个有警报的批次的产品；管控品放到了笼区外；管控品盘点差异（要调查，不能直接调整）。真实案例：哥伦比亚 Invima 的 368-2024 号警报，涉及 Electrolit 的 M24J477 批次，12,000 件被盗：分销商不得分销。

**法规。**《卫生总法》（Ley General de Salud）、《卫生用品条例》（Reglamento de Insumos para la Salud）、《墨西哥合众国药典》机构增补本（Suplemento de la FEUM para establecimientos）、NOM-059 和 NOM-241（COFEPRIS 2022 年针对分销商的 Alta Directiva Sanitaria 引用了这些，并要求在每笔交易中记录批次和效期、记录保存 3 年、有退货程序、分开可疑产品，并为召回提供追溯）。COFEPRIS 的配送仓库核查表检查限制区域、隔离、不合格品分开和温度控制。胰岛素 Humulin N 要在 2 到 8 °C 保存，不得冷冻（处方信息）。

**存储规则。**冷藏品用冷藏隔离区，管控品用管控隔离区（隔离区也是存储库位）；一个货位一种产品，避免不同规格混淆；FEFO；不合格品和退货分开。

**KPI。**按批次的准确率、隔离放行时间、温度偏离、召回响应时间、按时足额交付、过期损耗。

**覆盖情况。**
- 收到隔离区，由另一个人出结论放行：满足（`inbound.receive_to_quarantine`、`receipt.inspection_decide`；场景 **farmacia**：11 行中 11 行进隔离，由质量负责人放行）。
- 在月台因温度和剩余效期短而拒收，记为差异：满足（场景 **farmacia**）。
- 管控品只放管控库位：满足（异常 "FAR-RIVOTRIL-2-30 es un artículo controlado: solo se guarda en ubicaciones controladas..."）。
- 冻结批次后不再分配：满足（`lot.hold`；测试确认冻结的批次没有分配给任何订单）。
- 带最短剩余效期的 FEFO：满足。
- 带证据和审批的销毁：满足（`disposal.create`）。
- 管控品台账（按处方或发票的入库、出库和结存）作为报表：**部分**（流水都有；还缺规定格式的报表）。
- 一次查询完成批次的正向追溯（发给了哪些客户）：**缺失**。目前用 `view.movements` 和订单来重建。
- 校验客户销售管控品的处方或许可：**缺失**。
- 冷库温度监控：**缺失**。

**其他模块集成后。**"reglas"：药品、冷链、管控品、器械品类（演示中已经是带上级类别的类别）。"admin"：角色“药品质量负责人”，有放行和冻结权限；管控品台账报表；商品上的“卫生注册号”字段。"motor"：规则“管控品只拣给持有有效许可证的客户”。

### 3.5 医院

**怎样运作。**中心库和各楼层的二级库；各科室按定额（每个库位的目标数量）申领；医院药房的单剂量；植入物和骨科内固定材料由供应商寄售（用了才付款）。

**特有流程。**按定额或双箱法补货；用推车给科室配送；寄售，向供应商报告消耗；管控品双人签字；无菌材料的效期。

**典型异常。**科室囤积物料（库存过多）；某样东西缺货，其实别的楼层有；过期材料藏在抽屉里；用了的植入物没有上报。

**法规。**药品和管控品方面与医药相同；寄售按医院内部规定。

**有用的公开数据。**Canon BPO 一篇关于定额库存的文章指出，管理不善的库位中，最多 30% 的产品超过六个月的用量（有过期风险），盘点、拣货和配送要多花 20% 到 30% 的工作量。

**KPI。**按科室的缺货、库存天数、过期品、已核对的寄售消耗。

**覆盖情况。**
- 按库位的定额：作为最低和最高库存满足（`replenish.rule_set`、`location.slot_set`）。
- 二级库作为仓库或库区，通过调拨：满足（`inventory.transfer_*`）。
- 寄售（货主 = 供应商，消耗时计费）：**部分**（按库存的货主和需审批的 `inventory.owner_change`；还缺给供应商的消耗报表）。
- 单剂量（把整箱拆成带批次的单件）：**部分**（组套和拆解，`kit.unbuild`）。

### 3.6 化学品和工业品

**怎样运作。**桶、提桶、塑料罐和 IBC 吨桶；每种物质都有安全数据表；按危险类别隔离；区域有通风和泄漏围堵；每个区域有最大存量。

**特有流程。**收货时检查标签和安全数据表；按隔离表上架；整桶拣货或分装拣货（倒装）；泄漏控制。

**典型异常。**容器被撞或渗漏；标签看不清；两个不相容类别在同一个位置；某个区域的存量超过风险研究规定的上限。

**法规。**NOM-005-STPS-1998：危险物质的专门存储区（9.6），容器有标识（9.7）且密封（9.8），最多装 90%（9.2），泄漏围堵（5.10），按风险研究规定每个区域的最大存量（8 c），以及所有存储物质的安全数据表（8 a）。NOM-018-STPS-2015：按全球化学品统一分类和标签制度（GHS，西班牙语 SGA）进行危害识别和沟通。

**存储规则。**按类别的隔离表（例如氧化剂远离易燃品，腐蚀品远离易燃品）；危险品只放合格库位；腐蚀性液体不放在视线高度以上（常见做法）。

**KPI。**事故和泄漏、审计中的隔离合规率、库存对比允许上限。

**覆盖情况。**
- 危险类别、合格库位和按库位或库区的不相容表：满足（测试 "peligrosos incompatibles juntos se rechazan..." 和 "peligrosos solo en ubicaciones aptas"）。
- 查看已经违反新声明的不相容关系的库存：满足（`hazard.incompatibility_set` 返回当前的冲突）。
- 按库区或区域（按类别）的最大存量：**缺失**。
- 安全数据表关联到商品和收货：**部分**（可以作为属性保存；不强制）。
- 收货时容器渗漏：作为破损处理，满足（`damagedQty`）。

### 3.7 汽配

**怎样运作。**几万个 SKU，大多是小件、周转慢；轮胎放在自己的货架上；蓄电池放在腐蚀品区；门市和修理厂要货量小又急；零件号之间有互换关系；旧件（芯件）退回换取抵扣。

**特有流程。**按尺寸上架（抽屉、搁板、放排气管的悬臂货架、轮胎架）；按周转规划储位（A 类放在从腰到肩的“黄金区”）；保养组套（刹车）；互换件和替代品；把旧件退给制造商；A 类每周盘点、B 类每月、C 类每季度（Cleverence）。

**典型异常。**货位里没有（上架放错了）；零件号被另一个替代了；修理厂退回装不上的零件；蓄电池放久了没电；轮胎生产日期已经好几年。

**法规。**铅酸蓄电池：报废后是危险废物（旧件退给制造商或经授权的回收商）。运输时，“非溢出型”电池如果通过相应测试可以豁免：要以制造商的资料为准。

**存储规则。**蓄电池放下层，放在适合腐蚀品的加固搁板上；机油和气雾剂放柜子里；重的放下面；同族放在一起（刹车片、刹车盘和配件放在同一个库区）。

**KPI。**首次满足率（门市的 fill rate）、按货位的准确率、周转率、修理厂退货。

**覆盖情况。**
- 危险品只放合格库位：满足（场景 **refacciones**，异常 "REF-LTH-24F-710 es material peligroso (clase 8) y la ubicación A-01-01-01 no está marcada como apta"）。
- 按生产日期（批次）FIFO：满足。
- 拣货缺货、盘点货位和部分发运：满足（`pick.short`，场景 **refacciones**）。
- 旧件：盲收、专用库区、退给制造商：满足（场景中的 `rtv.create`/`rtv.pick`/`rtv.ship`）。
- 替代品：满足（`order.substitute_set`、`pick.substitute`）。
- 保养组套：满足（`kit.*`）。
- 按周转规划储位：**部分**（`view.slotting` 给建议；不会自动移动）。
- 零件号互换（替换：旧号变成新号）：作为主数据关系**缺失**；目前只能作为替代品。
- 按车型（年份、品牌、型号）的适配：**缺失**（这属于销售系统，不属于 WMS，但有人要）。

### 3.8 电子和高价值品

**怎样运作。**逐件序列号（手机的 IMEI），限制进入的高价值笼区，盘点频繁，包装带封签和称重，锂电池。

**特有流程。**收货、拣货和包装时录入序列号；笼区；箱子称重核验；退货时校验序列号；装在设备里的锂离子电池（UN 3481，第 9 类）。

**典型异常。**序列号重复，或不是从这个仓库发出的（欺诈性退货）；箱子比预期轻；笼区里的货损坏。

**法规。**锂电池运输：UN 3480（单独）、3481（装在设备中或与设备同装）、3090 和 3091（锂金属），都是第 9 类（DSV）。

**KPI。**按序列号的准确率、损耗（盗窃）、在笼区的时间、序列号无效的退货。

**覆盖情况。**
- 逐件序列号，收货时不重复：满足（测试 "serie duplicada o faltante"）。
- 序列号未知的退货：满足（测试 "una serie que no salió de este almacén se rechaza..."）。
- 箱子称重核验：满足（`outbound.pack_weight_check`）。
- 把笼区作为按人限制进入的库位：**部分**（管控库位和锁定；没有按库位的权限）。
- 锂电池第 9 类参与隔离：作为危险类别满足。

### 3.9 服装和鞋类

**怎样运作。**每个款式、颜色和尺码一个 SKU（矩阵）；季节性上新和下架；叠放和挂装服装；退货率高（据 NetSuite，网购服装为 24.4%）；贴标和标价服务。

**特有流程。**建档整套尺码；按外箱收季节货；一个货位一个 SKU 上架；按件拣货；逐件扫码包装；退货检验（全新、已拆开、破损）；季末清仓；贴标增值服务。

**典型异常。**货位里尺码放错了；客户退回别的尺码或穿过的东西；外箱里的尺码配比与通知不符；拣货时库位为空。

**法规。**纺织品和鞋类的商业标签（由供应商负责；仓库核实有没有）。

**KPI。**按尺码的准确率、退货处理时间、重新上架比例、按时订单。

**覆盖情况。**
- 尺码矩阵作为带属性（款式、颜色、尺码、季节）的 SKU：满足（场景 **moda**：款式 415306 的 11 个 SKU）。
- 一个货位一个 SKU、逐件包装、扫错被拒绝：满足（场景 **moda**）。
- 拣货时库位为空，盘点并重新分配：满足（`pick.location_empty`）。
- 带 RMA 的退货和重新上架：满足（场景 **moda**）。
- 贴标增值服务，完成前不能封箱：满足（测试 "bloquea el cierre de la caja hasta terminar el VAS"）。
- 款式作为上级实体（一次建好整套尺码，按款式查看库存）：**缺失**（目前用属性逐个生成 SKU）。
- 挂装服装（挂装库位和挂装/叠放转换）：**缺失**。
- 按季节清仓（标记并移动一个季节的全部货物）：**部分**（通过属性和手动移库）。

### 3.10 拆零电商

**怎样运作。**每天几千张一两件的订单，每家快递有截单时间；按批量（batch）或按波次拣货；用建议箱型包装；快递面单；退货。

**特有流程。**截单时间；按快递分波次；用拣货车批量拣货；按体积建议箱型包装；打印面单；退货。

**典型异常。**拣货后订单被取消；地址无效；建议的箱子装不下；主数据里产品没有尺寸。

**KPI。**截单前发出的订单、每小时订单数、包装准确率、每单的箱子成本。

**覆盖情况。**
- 带模板和条件（快递、截单时间）的波次：满足（`wave.template_set`）。
- 按体积和重量建议箱型：满足（`pack.suggest`）。
- 取消并把已拣的货重新上架：满足（`order.cancel`）。
- 发运时录入运单号：满足（带 `trackingNumber` 的 `shipment.ship`）。
- 与快递对接生成面单（集成）：**缺失**。

### 3.11 多客户 3PL

**怎样运作。**一个仓库里有多个货主；每个客户有自己的规则（FEFO 或 FIFO、最短剩余效期、增值服务）、自己的商品目录和自己的计费（按托盘或货位收仓储费，入库费，按订单或按行收出库费，增值服务费，每月最低消费）。

**特有流程。**客户开户；按货主的规则；人员按客户限定范围；按事件和按期间计费；按客户的报表。

**典型异常。**一个客户的库存放到了另一个客户的库位；用户看到了别的客户的东西；重复计费；费率在月中变更。

**公开数据。**Extensiv 介绍了几种模式：按交易（按托盘、订单、件），每月固定，带最低消费的混合模式（例如 2,000 美元包含仓储和前 200 张订单），以及附加费用（组套、退货、特殊包装）。

**覆盖情况。**
- 货主、按货主的范围和隔离：满足（`seed:escala plaza`，测试 "el encargado de un inquilino no ve ni aprueba solicitudes de otro"）。
- 按货主的设置（策略、最短剩余效期、默认增值服务）：满足（配置中的 `owner` 层级）。
- 按事件不重复计费，以及按期间计费：满足（测试 "cobra tarimas y cajas recibidas, líneas surtidas, VAS y kits, sin repetir"）。
- 每月最低消费和阶梯费率：**缺失**。
- 客户门户（让客户看到自己的东西）：**部分**（带货主范围和只读角色的用户）。

### 3.12 便利店

已经在 `docs/procesos/escalas.md`（第 2.1 节）和 `pnpm seed:escala tienda` 中调研并测试过：后仓、带固定前端的卖场、带 ASN 的配送中心收货和供应商直送盲收、卖场补货、作为收银台出库的销售、循环盘点、过期损耗和差错更正。覆盖：一到两个人的运营**满足**。该行业自己的待办：与收银系统集成，以及给配送中心的建议订单（`view.forecast` 已有，但不会生成订单）。

### 3.13 有商户的购物中心

已经在 `docs/procesos/escalas.md`（第 2.2 节）中调研，并用 `pnpm seed:escala plaza` 测试过：共用装卸区，每个商户作为货主有自己的店铺，人员按商户限定范围，按收货和存储计费。覆盖：**满足**。待办：按商户、按购物中心时段的装卸区预约（月台预约有了；还缺按商户的时段规则）。

### 3.14 家具和大件

**怎样运作。**一件销售品分好几箱到货（IKEA 的 BILLY 书柜 200 x 28 x 237 cm 是 6 个包裹；KALLAX 147 x 147 cm 是 2 个包裹，分别 17.5 和 19.36 kg）；存放在地面或长货架上；要两个人或用设备搬运；用专车送货，有时还要组装。

**特有流程。**收货并上架一件商品的所有箱子；预留并拣出整套；核对全部出库；预约送货；组装作为服务。

**典型异常。**六箱只到了一箱；一箱被撞坏，整件就没法用；客户只退一箱；东西进不了客户家的门。

**公开数据。**UPS 和 FedEx 接收最重 150 lb、最长 9 英尺的包裹；超出的按零担货运走（Flexport）。

**KPI。**发运时的完整套数、破损、按时送达、每件占用的平方米数。

**覆盖情况。**
- 每个包裹的尺寸和重量作为包装层级：**部分**（包装层级表示的是数量，而不是“一件商品的不同部件”）。
- 组套作为一套箱子：**部分**（组套可以把这些箱子作为组件，但上架和拣货不会强制它们一起出库）。
- 按平方米或托盘数计的地面库位：满足（`capacityUom`、`maxVolumeM3`）。
- 作为完整一套来收货、存放、拣货和发运的“多箱商品”：**缺失**。这是该行业的核心。

### 3.15 建材

**怎样运作。**25 和 50 kg 的袋装货（水泥、砂浆、碎石），按吨卖的螺纹钢，板材，19 L 的桶；大量露天场院；按少见的单位卖（吨、米、m²）；自有运输。

**特有流程。**单位换算（据 Home Depot 墨西哥，3/8" 12 m 的螺纹钢每米 0.560 kg，每根 6.72 kg，按吨卖，一吨约 149 根）；过磅发货；水泥 FIFO（受潮会硬化）；有停车位的场院。

**典型异常。**袋子破了或受潮；过磅重量有差异；一吨没有预期的根数（会变化）；防水涂料冻住了。

**KPI。**按重量的准确率、受潮损耗、每小时发货数。

**覆盖情况。**
- 带系数的单位和带小数的数量：满足。
- 按库位的重量：满足。
- 可变系数（一吨不一定是 149 根）：**部分**（单位的变重可以，单位之间的可变系数不行）。
- 把场院作为仓库的库位：满足（地面库位；货车场院是另一个模块）。
- 过磅发货（货车毛重和皮重）：**缺失**。

### 3.16 化妆品

**怎样运作。**批次和效期可见；产品类似药品但有自己的法规；易燃气雾剂；样品和试用装；大量增值服务（礼品组套、季节性）。

**法规。**NOM-141-SSA1/SCFI-2012（化妆品标签），NOM-259-SSA1-2022（化妆品良好生产规范）。普埃布拉州化妆品销售和分销核查指南要求不同产品品类之间物理分开，包装上批次可见，并按批次和去向记录出库。

**规则。**气雾剂（2.1 类）远离氧化剂和热源；FEFO；试用装不计入可销售库存。

**覆盖情况。**批次、效期、FEFO、组套和增值服务：满足。气雾剂参与隔离：作为危险类别满足。按批次和去向的出库记录：**部分**（有流水；和医药一样，还缺正向追溯查询）。

### 3.17 图书和文具

**怎样运作。**以 ISBN 作为条码；寄售给书店；退货多（据 Publishers Weekly，行业标准为 30%），在出版约六个月后开始，可能持续一年以上；损坏的（"hurts"）不再销售。

**覆盖情况。**按商品的条码：满足。带检验和去向的退货：满足。客户处的寄售（已出库但尚未卖出的库存）：**缺失**（WMS 知道出了什么，不知道客户卖了什么）。按开学季的文具：和服装一样。

### 3.18 农业（化肥、种子和农用化学品）

**怎样运作。**季节性很强；25 到 50 kg 的袋装货；氧化性化肥（硝酸铵是 5.1 类）；农药放在隔离区域；种子有批次、发芽率和处理信息。

**法规。**NOM-232-SSA1-2009（农药的容器、包装和标签）；普埃布拉州针对销售农药和植物营养品场所的卫生指南，要求区域分开并有标识、有防护装备、产品保持原包装，标签上有卫生注册号、效期和批次。NOM-251 要求农药放在隔离、限制进入的区域（5.10.10）。

**规则。**氧化剂远离易燃品和可燃物；农药远离食品和种子；农用化学品 FEFO。

**覆盖情况。**危险类别、隔离、批次和效期：满足。带发芽率和检测日期的种子：**部分**（没有批次属性；只有商品属性）。农用化学品空容器（三次清洗和回收）：**缺失**。

### 3.19 宠物

**怎样运作。**很重的袋装宠物食品（20 kg 或更多），订阅制电商周转快，兽药凭处方，配件尺码多。

**规则。**食品与驱虫药和化学品分开；兽药按医药处理（批次、效期，有时要冷链）；重的放下面。

**覆盖情况。**与杂货和医药相同。订阅制的定期订单：**缺失**（属于销售系统；WMS 只接收订单）。

---

## 4. 各行业的真实产品

完整目录在 `apps/server/src/demo/nichos/productos.ts`，每项数据都注明了来源。查询时间为 2026 年 12 月。规则：来源没有公布尺寸或重量时，单元格留空并在备注中说明；没有编造任何尺寸。来源给出净含量（400 g）时用它作为重量，并注明是净重。有两处数据是根据公布的信息计算的，备注中有说明（根据轮胎的名义规格算出直径；滤清器从英寸换算为厘米）。

实际情况：汽配、医药、冷链、服装、建材、家具和饮料都有 10 个或更多产品；**电子产品只有 6 个**（制造商公开的资料给的是设备尺寸，不是包装箱尺寸；还缺配件和电视）。墨西哥的网店几乎从不公布包装箱尺寸或每箱件数：在真实的实施中，这些数据要在收货时采集（用电子秤和量尺），再用 `item.uom_set` 导入。

### 4.1 汽配（10）

| 演示 SKU | 品牌和产品 | 规格 | 重量 kg | 长 x 宽 x 高 cm | 批次 / 效期 / 序列号 | 温度 / 危险 / 管控 | 来源 |
|---|---|---|---|---|---|---|---|
| REF-LTH-24F-710 | LTH：蓄电池 L-24F-710 AGM 12 V 70 Ah | 件（BCI 24F 组） | 16.77 | 27.8 x 17.4 x 21.9 | 批次 | 第 8 类 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/24f-agm) |
| REF-LTH-47-660 | LTH：蓄电池 L-47(LN2)-660 AGM 12 V 60 Ah | 件（47 / LN2 组） | 17.35 | 24.1 x 17.4 x 18.9 | 批次 | 第 8 类 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/47-agm) |
| REF-LTH-24R-530 | LTH：蓄电池 L-24R-530 | 件（BCI 24R 组） | 17.373 | 27.8 x 17.4 x 22 | 批次 | 第 8 类 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/baterias-lth/24r) |
| REF-NGK-BKR6E11 | NGK：火花塞 BKR6E-11 | 件 | 0.046 |  |  |  | [partsouq.com](https://partsouq.com/es/shop/product/BKR6E11-ngk-spark-plug/12876439) |
| REF-NGK-IZFR6B | NGK：铱金火花塞 IZFR6B | 件 | 0.049 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/IZFR6B-ngk-spark-plug/16588551) |
| REF-NGK-BPR6E02 | NGK：火花塞 BPR6E/02（库存号 6464） | 以列表为准 |  |  |  |  | [partsouq.com](https://partsouq.com/shop/product/6464-ngk-spark-plug-bpr6e-02/17892876) |
| REF-NIS-410602581R | Nissan（原厂）：前刹车片 410602581R | 套 | 1.255 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/410602581R-nissan-padlined-fr-brake/16180107) |
| REF-NIS-41060ZC025 | Nissan（原厂）：盘式刹车片套装 41060ZC025 | 套 | 2.224 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/41060ZC025-nissan-pad-kit-disc-brake/18226571) |
| REF-FRAM-PH3593A | FRAM：Extra Guard 机油滤清器 PH3593A（螺纹 20 x 1.5 mm） | 件 |  | 7.67 x 7.67 x 8.61 |  |  | [plumbersstock.com](https://www.plumbersstock.com/3rd_10887466_ph3593aframoilfilter.html) |
| REF-MICH-2055516-P4 | Michelin：Primacy 4 轮胎 205/55 R16 91W | 件 |  | 63.2 x 63.2 x 20.5 |  |  | [muchoneumatico.com](https://www.muchoneumatico.com/neumaticos/58091-20555r16-91w-primacy-4.html) |

备注（来源没有给出的数据，或数据是怎样得出的）：

- REF-LTH-24F-710：含电解液的重量。演示中按第 8 类（腐蚀品）参与隔离；“非溢出型” AGM 电池如果通过相应测试，运输时可以豁免：要以制造商的资料为准。批次就是生产日期（按 FIFO 周转，以免卖出没电的电池）。
- REF-LTH-24R-530：来源没有公布 Ah。
- REF-NGK-BKR6E11：来源没有给出包装尺寸。
- REF-NGK-IZFR6B：来源没有尺寸。
- REF-NGK-BPR6E02：列表上写的是 2.083 kg，这不是单个火花塞的重量（可能是多件包装）。确认包装之前不使用。
- REF-FRAM-PH3593A：来源给出直径 3.02 in、长度 3.39 in；这里换算成 cm，并按包住它的箱子计算。来源没有重量。
- REF-MICH-2055516-P4：来源给出宽度 205 mm、轮辋 16" 和载重指数 91（615 kg）。总直径（632 mm）由规格算出：406.4 mm 的轮辋 + 2 x 112.75 mm 的胎侧（205 的 55%）。来源没有重量。DOT 标有生产的周和年：按批次管理。

### 4.2 医药和医疗器械（10）

| 演示 SKU | 品牌和产品 | 规格 | 重量 kg | 长 x 宽 x 高 cm | 批次 / 效期 / 序列号 | 温度 / 危险 / 管控 | 来源 |
|---|---|---|---|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra：对乙酰氨基酚 500 mg | 每盒 20 片 |  |  | 批次、效期 |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/tempra-500mg-con-20-tabletas-paracetamol) |
| FAR-ASPIRINA-500-40 | Aspirina：乙酰水杨酸 500 mg | 每盒 40 片 |  |  | 批次、效期 |  | [wecarepharma.mx](https://wecarepharma.mx/products/aspirina-500mg-con-40-tabletas-acido-acetilsalicilico) |
| FAR-AMOXIL-500-12 | Amoxil：阿莫西林 500 mg（抗生素） | 每盒 12 粒胶囊 |  |  | 批次、效期 |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/amoxil-500mg-con-12-capsulas-amoxicilina) |
| FAR-OMEPRAZOL-20-14 | Avivia：奥美拉唑 20 mg | 每盒 14 粒胶囊 |  |  | 批次、效期 |  | [wecarepharma.mx](https://wecarepharma.mx/products/omeprazol-20mg-con-14-avivia-capsulas) |
| FAR-METFORMINA-850-30 | Alpharma：二甲双胍 850 mg | 每盒 30 片 |  |  | 批次、效期 |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/metformina-850mg-con-30-alpharma-tabletas) |
| FAR-RIVOTRIL-2-30 | Rivotril（Roche）：氯硝西泮 2 mg | 每盒 30 片 |  |  | 批次、效期 | 管控 | [wecarepharma.mx](https://wecarepharma.mx/collections/vendors/products/rivotril-clonazepam-tabletas-2mg-con-30) |
| FAR-HUMULIN-N-10ML | Humulin N（Lilly）：低精蛋白人胰岛素 100 UI/ml | 10 ml 西林瓶（1,000 UI），每盒 1 瓶 |  |  | 批次、效期 | 冷藏 | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen（Lilly）：低精蛋白人胰岛素 100 UI/ml，3 ml 预充笔 | 每盒 5 支笔 |  |  | 批次、效期 | 冷藏 | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-ELECTROLIT-MAR-625 | Electrolit（Pisa）：百香果味口服电解质 | 625 ml 瓶装 |  |  | 批次、效期 |  | [app.invima.gov.co](https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf) |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak：3 ml 注射器，带 22G x 32 mm 针头（医疗器械） | 每包 5 支 |  |  | 批次、效期 |  | [wecarepharma.mx](https://wecarepharma.mx/products/jeringa-plastipak-3ml-22gx32mm-con-5) |

备注（来源没有给出的数据，或数据是怎样得出的）：

- FAR-TEMPRA-500-20：来源没有尺寸和重量。
- FAR-RIVOTRIL-2-30：来源注明“受特殊卫生管控”，凭处方销售。存放在管控笼区。
- FAR-HUMULIN-N-10ML：2 到 8 °C 保存，不得冷冻（来源）。从月台开始走冷链。
- FAR-ELECTROLIT-MAR-625：哥伦比亚 Invima 的 368-2024 号警报通报 M24J477 批次被盗 12,000 件：演示把它用作批次冻结。
- FAR-JER-PLASTIPAK-3ML：无菌：批次和效期来自灭菌。

### 4.3 冷藏和冷冻食品（10）

| 演示 SKU | 品牌和产品 | 规格 | 重量 kg | 长 x 宽 x 高 cm | 批次 / 效期 / 序列号 | 温度 / 危险 / 管控 | 来源 |
|---|---|---|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala：鲜全脂牛奶 | 1 L 纸盒 |  |  | 批次、效期 | 冷藏 | [chedraui.com.mx](https://www.chedraui.com.mx/leche-entera-lala-fresca-carton-1l-3012008/p) |
| FRI-YOPLAIT-NAT-1KG | Yoplait：原味搅拌型酸奶 | 1 kg | 1 |  | 批次、效期 | 冷藏 | [chedraui.com.mx](https://www.chedraui.com.mx/Yoghurt-Yoplait-Batido-Natural-1Kg-3098934/p) |
| FRI-LALA-OAXACA-400 | Lala：瓦哈卡奶酪 | 400 g | 0.4 |  | 批次、效期 | 冷藏 | [soriana.com](https://www.soriana.com/queso-lala-oaxaca--400-g/1108679.html) |
| FRI-LALA-OAXACA-L-400 | Lala：低脂瓦哈卡奶酪 | 400 g | 0.4 |  | 批次、效期 | 冷藏 | [soriana.com](https://www.soriana.com/queso-lala-oaxaca-light--400-g/1421544.html) |
| FRI-FUD-OAXACA | Fud：瓦哈卡奶酪 | 来源未注明 |  |  | 批次、效期 | 冷藏 | [lacomer.com.mx](https://www.lacomer.com.mx/lacomer/?_ga=2.268532983.721467646.1681939181-350860328.1649281591#!/detarticulo/7501040083747/0/34/1///34) |
| FRI-LAHUERTA-COMB-500 | La Huerta：速冻什锦蔬菜 | 500 g 袋装 | 0.5 |  | 批次、效期 | 冷冻 | [chedraui.com.mx](https://www.chedraui.com.mx/Combinado-de-Vegetales-La-Huerta-500g-3101048/p) |
| FRI-BACHOCO-NUGGETS-500 | Bachoco：鸡胸肉块 | 500 g | 0.5 |  | 批次、效期 | 冷冻 | [walmart.com.mx](https://www.walmart.com.mx/opiniones/productos/00750110154633) |
| FRI-BACHOCO-PECHUGA-KG | Bachoco：鲜鸡胸肉 | 按公斤 |  |  | 批次、效期 | 冷藏 | [soriana.com](https://www.soriana.com/pechuga-de-pollo-bachoco-kg/304869.html) |
| FRI-BACHOCO-FILETE-KG | Bachoco：鸡胸肉片 | 按公斤 |  |  | 批次、效期 | 冷藏 | [soriana.com](https://www.soriana.com/filete-de-pechuga-de-pollo-bachoco-kg/304871.html) |
| FRI-PECHUGA-CONG-KG | 来源未注明品牌：冷冻去骨鸡胸肉 | 按公斤 |  |  | 批次、效期 | 冷冻 | [chedraui.com.mx](https://www.chedraui.com.mx/pechuga-de-pollo-sin-hueso-congelado-por-kg-3109878/p) |

备注（来源没有给出的数据，或数据是怎样得出的）：

- FRI-LALA-ENTERA-1L：来源没有给出尺寸、毛重和每箱件数。
- FRI-YOPLAIT-NAT-1KG：净重。
- FRI-FUD-OAXACA：来源只给了名称；缺规格。
- FRI-BACHOCO-PECHUGA-KG：按公斤卖：基本单位是 KG，数量带小数。

### 4.4 服装和鞋类（19）

| 演示 SKU | 品牌和产品 | 规格 | 重量 kg | 长 x 宽 x 高 cm | 批次 / 效期 / 序列号 | 温度 / 危险 / 管控 | 来源 |
|---|---|---|---|---|---|---|---|
| MOD-FX-415306-CAF-25 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 25 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-25.5 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 25.5 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 26 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26.5 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 26.5 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 27 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27.5 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 27.5 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 28 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28.5 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 28.5 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 29 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29.5 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 29.5 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-30 | Flexi：男士休闲运动鞋，款式 415306 棕色，尺码 30 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415307-CAF-27 | Flexi：休闲一脚蹬运动鞋，款式 415307 棕色，尺码 27 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421929711-sneaker-casual-slip-on-flexi-para-hombre-estilo-415307-cafe) |
| MOD-FX-419801-NEG-27 | Flexi：休闲运动鞋，款式 419801 黑色，尺码 27 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421866023-sneaker-casual-flexi-para-hombre-estilo-419801-negro) |
| MOD-FX-421503-NEG-27 | Flexi：半正装真皮一脚蹬鞋，款式 421503 黑色，尺码 27 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421954553-calzado-slip-on-semivestir-flexi-para-hombre-con-100%25-piel-estilo-421503-negro) |
| MOD-FX-419409-CAF-27 | Flexi：真皮休闲短靴，款式 419409 棕色，尺码 27 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500277126142-botin-casual-de-piel-flexi-para-hombre-estilo-419409-cafe) |
| MOD-FX-420903-CAF-27 | Flexi：老爹鞋，款式 420903 棕色，尺码 27 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421979662-sneaker-chunky-casual-flexi-para-hombre-estilo-420903-cafe) |
| MOD-QUI-88701-NEG-27 | Quirelli：休闲办公鞋，款式 88701 黑色，尺码 27 | 每双单独盒装 |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7506212670121-zapato-casual-para-oficina-quirelli-con-plantilla-hexafoam--para-hombre---estilo-88701-negro) |
| MOD-LEV-501-0193-3232 | Levi's：501 Original 牛仔裤 00501-0193 蓝色 32x32 | 单件叠放 |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |
| MOD-LEV-501-0193-3832 | Levi's：501 Original 牛仔裤 00501-0193 蓝色 38x32 | 单件叠放 |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |

备注（来源没有给出的数据，或数据是怎样得出的）：

- MOD-FX-415306-CAF-25：据来源，尺码 25 到 30，含半码。没有重量和鞋盒尺寸。
- MOD-FX-415307-CAF-27：尺码 27 是该品牌尺码范围内的示例；没有核实这个款式的尺码配比。
- MOD-FX-419409-CAF-27：季节是示例（来源没有给出）。
- MOD-LEV-501-0193-3232：来源显示 32x32（模特）和 38x32；没有公布完整尺码和重量。

### 4.5 建材（10）

| 演示 SKU | 品牌和产品 | 规格 | 重量 kg | 长 x 宽 x 高 cm | 批次 / 效期 / 序列号 | 温度 / 危险 / 管控 | 来源 |
|---|---|---|---|---|---|---|---|
| CON-CEMEX-EXTRA-50 | Cemex：Extra 灰色水泥 CPC 30R RS | 50 kg 袋装 | 50 |  | 批次 |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-de-50-kg-cpc-30r-rs-754373) |
| CON-CEMEX-EXTRA-25 | Cemex：Extra 灰色水泥 CPC 30R RS | 25 kg 袋装 | 25 |  | 批次 |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-cemex-25-kg-cpc-30r-rs-457420) |
| CON-CEMEX-IMPERCEM-50 | Cemex：Impercem 灰色水泥 | 50 kg 袋装 | 50 |  | 批次 |  | [pro.homedepot.com.mx](https://pro.homedepot.com.mx/pro/materiales-de-construccion/basicos-de-construccion/cemento/impercem-50kg-257693) |
| CON-CEMEX-MORTERO-50 | Cemex：高粘结力砌筑砂浆 | 50 kg 袋装 | 50 |  | 批次 |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-de-albanileria-de-alta-adherencia-50-kg-981862) |
| CON-CEMEX-OPTIMO-25 | Cemex：Óptimo 砂浆 | 25 kg 袋装 | 25 |  | 批次 |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-optimo-cemex-25kg-534833) |
| CON-GRAVA-VOLC-50 | 来源未注明品牌：灰色火山碎石 | 50 kg 袋装 | 50 |  |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/grava-volcanica-gris-50-kg-380620-380620) |
| CON-VARILLA-38-12M | 来源未注明品牌：R-42 直螺纹钢 3/8"（9.5 mm），12 m | 按吨卖（约 149 根） | 6.72 | 1200 x 0.95 x 0.95 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/varilla-corrugada-recta-r-42-3-8-12-metros-1-tonelada-r42-177788) |
| CON-USG-DUROCK-1244 | USG Durock Forte：水泥板 DKNG13244，12.7 mm | 1.22 x 2.44 m 板 | 38.99 | 244 x 122 x 1.27 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/tablero-de-cemento-usg-durock-forte-122-x-244-m-dkng13244-400783) |
| CON-FESTER-IMPERF4-19 | Fester：Imperfácil Total 4 年白色防水涂料 | 19 L 桶装 |  |  | 批次、效期 |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-impermeabilizante-imperfacil-total-4-anos-blanco-19-l-101110) |
| CON-FESTERBOND-19 | Fester：Festerbond（粘合剂） | 19 L 桶装 |  |  | 批次、效期 |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-festerbond-cubeta-19-lts-festerbond-458756) |

备注（来源没有给出的数据，或数据是怎样得出的）：

- CON-CEMEX-EXTRA-50：来源没有袋子的尺寸。批次（灌装日期）用于 FIFO 周转：水泥受潮会硬化。
- CON-VARILLA-38-12M：同一商品有三个计量单位：12 m 一根（6.72 kg）、米（0.560 kg）和吨（约 149 根，会变化）。存放在悬臂货架上，或用垫木放在地面。
- CON-USG-DUROCK-1244：资料页上还写着宽 127 cm，与标题对不上；这里采用标题中的尺寸（1.22 x 2.44 m）。
- CON-FESTER-IMPERF4-19：来源没有桶的重量和尺寸。要防冻。

### 4.6 家具和大件（10）

| 演示 SKU | 品牌和产品 | 规格 | 重量 kg | 长 x 宽 x 高 cm | 批次 / 效期 / 序列号 | 温度 / 危险 / 管控 | 来源 |
|---|---|---|---|---|---|---|---|
| MUE-IKEA-BILLY-59581515 | IKEA：BILLY 书柜 200 x 28 x 237 cm（595.815.15） | 6 个包裹 |  | 200 x 28 x 237 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/billy-librero-s59581515/) |
| | ↳ 包裹：2 x BILLY 书柜 205.220.46 | | 39.95 | 207 x 30 x 13 | | | |
| | ↳ 包裹：1 x BILLY 书柜 505.220.40 | | 25.28 | 206 x 39 x 7 | | | |
| | ↳ 包裹：1 x BILLY 加高组件 405.252.75 | | 4.96 | 38 x 38 x 8 | | | |
| | ↳ 包裹：2 x BILLY 加高组件 805.252.78 | | 7.65 | 78 x 38 x 6 | | | |
| MUE-IKEA-KALLAX-30275861 | IKEA：KALLAX 白色搁架 147 x 39 x 146.5 cm（302.758.61） | 2 个包裹 |  | 147 x 39 x 146.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/kallax-estante-blanco-30275861/) |
| | ↳ 包裹：1 x 包裹 1 | | 17.5 | 151 x 41 x 17 | | | |
| | ↳ 包裹：1 x 包裹 2 | | 19.36 | 144 x 40 x 11 | | | |
| MUE-IKEA-MALM-C2-80214549 | IKEA：MALM 白色两斗柜（802.145.49） | 需组装的家具 |  | 40 x 48 x 55 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C3-90473151 | IKEA：MALM 白色三斗柜（904.731.51） | 需组装的家具 |  | 80 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C4-30473154 | IKEA：MALM 白色四斗柜（304.731.54） | 需组装的家具 |  | 80 x 48 x 100 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C6-60360476 | IKEA：MALM 白色六斗柜（603.604.76） | 需组装的家具 |  | 80 x 48 x 123 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-D6-30360468 | IKEA：MALM 白色双排六斗柜（303.604.68） | 需组装的家具 |  | 160 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-TOC-10203610 | IKEA：MALM 白色梳妆台（102.036.10） | 需组装的家具 |  | 120 x 41 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-ESC-60214159 | IKEA：MALM 白色书桌（602.141.59） | 需组装的家具 |  | 140 x 65 x 72 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-CAJA-00252719 | IKEA：MALM 白色床下储物盒（002.527.19） | 需组装的家具 |  | 95 x 62 x 20.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |

备注（来源没有给出的数据，或数据是怎样得出的）：

- MUE-IKEA-BILLY-59581515：组装后家具的尺寸；包裹才是要一起存放和发运的东西。
- MUE-IKEA-MALM-C2-80214549：组装后家具的尺寸（宽 x 深 x 高）。指南没有公布包裹和重量：收货时录入。

### 4.7 饮料（10）

| 演示 SKU | 品牌和产品 | 规格 | 重量 kg | 长 x 宽 x 高 cm | 批次 / 效期 / 序列号 | 温度 / 危险 / 管控 | 来源 |
|---|---|---|---|---|---|---|---|
| BEB-COCA-600 | Coca-Cola：可口可乐汽水 | 600 ml 瓶装 |  |  | 批次、效期 |  | [walmart.com.mx](https://www.walmart.com.mx/ip/refresco-coca-cola-600-ml/00000007500761) |
| BEB-COCA-2500 | Coca-Cola：原味可口可乐汽水 | 2.5 L 瓶装 |  |  | 批次、效期 |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/refresco-coca-cola-original-2-5-l/00750105530524) |
| BEB-SPRITE-600 | Sprite：柠檬青柠汽水 | 600 ml 瓶装 |  |  | 批次、效期 |  | [chedraui.com.mx](https://www.chedraui.com.mx/refresco-sprite-lima-limon-600ml-3101721/p) |
| BEB-CIEL-1L-6 | Ciel：纯净饮用水 | 6 瓶 1 L 装 |  |  | 批次、效期 |  | [chedraui.com.mx](https://www.chedraui.com.mx/Agua-Natural-Purificada-Ciel-6-Botellas-de-1L-cu-3277687/p?ta=1736854543) |
| BEB-CIEL-600 | Ciel：纯净饮用水 | 600 ml 瓶装 |  |  | 批次、效期 |  | [chedraui.com.mx](https://www.chedraui.com.mx/agua-natural-purificada-ciel-600ml-3041390/p) |
| BEB-TOPOCHICO-355-4 | Topo Chico：矿泉水（玻璃瓶） | 4 瓶 355 ml 装 |  |  | 批次、效期 |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/agua-mineral-topo-chico-4-pack-de-355-ml-c-u/00002113602037) |
| BEB-CORONA-LATA-12 | Corona Extra：淡色啤酒 | 12 罐 355 ml |  |  | 批次、效期 |  | [soriana.com](https://www.soriana.com/cerveza-corona-extra-12-pack-355-ml-lata/11060645.html) |
| BEB-CORONA-BOT-12 | Corona Extra：淡色啤酒，不可回收瓶 | 12 瓶 355 ml |  |  | 批次、效期 |  | [walmart.com.mx](https://www.walmart.com.mx/ip/cerveza-clara-corona-extra-no-retornable-12-pack-botellas-355-ml-c-u/00750106410132) |
| BEB-ENVASE-PET-RET | Coca-Cola：可回收 PET 瓶（空） | 件 |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |
| BEB-ENVASE-VID-RET | Coca-Cola：可回收玻璃瓶（空） | 件 |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |

备注（来源没有给出的数据，或数据是怎样得出的）：

- BEB-CIEL-1L-6：件 = 瓶，包 = 6 瓶：两个计量单位。
- BEB-TOPOCHICO-355-4：玻璃：易碎，不能像 PET 那样堆码。
- BEB-CORONA-LATA-12：酒精饮料：按年龄和时间限制销售（客户的规则，不是仓库的）。
- BEB-ENVASE-PET-RET：据来源可重复使用 20 到 25 次。这是会回来的资产：要清点并与客户对账。
- BEB-ENVASE-VID-RET：据来源可重复使用 35 到 50 次。

### 4.8 电子和高价值品（6）

| 演示 SKU | 品牌和产品 | 规格 | 重量 kg | 长 x 宽 x 高 cm | 批次 / 效期 / 序列号 | 温度 / 危险 / 管控 | 来源 |
|---|---|---|---|---|---|---|---|
| ELE-LEN-E14G6-INTEL | Lenovo：ThinkPad E14 Gen 6（Intel）21M7 | 单件盒装 | 1.44 | 31.3 x 21.93 x 1.8 | 序列号 | 第 9 类 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_Intel/ThinkPad_E14_Gen_6_Intel_Spec.pdf) |
| ELE-LEN-E14G6-AMD | Lenovo：ThinkPad E14 Gen 6（AMD） | 单件盒装 | 1.44 | 31.3 x 21.93 x 1.8 | 序列号 | 第 9 类 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_AMD/ThinkPad_E14_Gen_6_AMD_Spec.pdf) |
| ELE-LEN-SLIM3-15IAN8 | Lenovo：IdeaPad Slim 3 15IAN8 | 单件盒装 | 1.55 | 35.93 x 23.5 x 1.79 | 序列号 | 第 9 类 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/IdeaPad/IdeaPad_Slim_3_15IAN8/IdeaPad_Slim_3_15IAN8_Spec.pdf) |
| ELE-SAM-A16-128-NEG | Samsung：Galaxy A16 SM-A165M 128 GB 黑色 | 单件盒装 | 0.2 | 16.44 x 7.79 x 0.79 | 序列号 | 第 9 类 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-VCL | Samsung：Galaxy A16 SM-A165M 128 GB 浅绿色 | 单件盒装 | 0.2 | 16.44 x 7.79 x 0.79 | 序列号 | 第 9 类 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-GRI | Samsung：Galaxy A16 SM-A165M 128 GB 灰色 | 单件盒装 | 0.2 | 16.44 x 7.79 x 0.79 | 序列号 | 第 9 类 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |

备注（来源没有给出的数据，或数据是怎样得出的）：

- ELE-LEN-E14G6-INTEL：设备的尺寸和重量，不是包装箱的（PSREF 没有给出）。设备内置 47 或 57 Wh 的锂离子电池：UN 3481，第 9 类。
- ELE-LEN-SLIM3-15IAN8：47 Wh 电池。
- ELE-SAM-A16-128-NEG：手机的尺寸，不是包装盒的。序列号就是 IMEI。

---

## 5. 演示场景（`pnpm seed:nicho`）

```
pnpm seed:nicho farmacia | frio | moda | refacciones   # 一个行业，放在独立的组织里
pnpm seed:nicho todos                                  # 四个行业放在同一个组织里
pnpm seed:nicho moda -- --completo                     # 大规模（moda 有 200 张订单）
```

每个场景都会搭建仓库（库区、带属性的库位、品类、行业设置、视觉主题、业务伙伴），录入目录中的真实产品，并运行一天带异常的运营，**全部只用命令**（和现场人员做的一样）。结束时打印每一步执行了多少次，以及系统拦下每个异常时的提示。代码在 `apps/server/src/demo/nichos/`；测试在 `apps/server/test/nichos.test.ts`（缩小规模）。用 `--completo` 时，四个行业在开发机上大约 12 秒就能导入完。

| 行业 | 仓库 | 搭建 | 一天的运营 | 系统拦下或处理的异常 |
|---|---|---|---|---|
| farmacia | FAR | 常温、冷藏和管控隔离区；普通存储区一个货位一种产品；2-8 °C 冷链；管控品笼区；带上级类别的类别；FEFO，收货最短剩余效期 180 天，拣货 90 天 | 药厂带批次的 ASN，全部进隔离，由药品质量负责人放行，上架，两家药店的订单，FEFO 波次，包装，发运，管控品盘点 | 11 °C 的胰岛素在月台拒收；剩余效期 60 天的抗生素被拒收；放到笼区外的氯硝西泮被阻止；有警报（被盗）的批次被冻结且不会被分配 |
| frio | CFR | 冷藏库和冷冻库（一个托盘一个批次），冷冻的隔离区和损耗区；乳制品和肉类品类（冷藏的下级）和冷冻品类，各有自己的范围、处理方式和最短剩余效期；一批快到期的牛奶通过迁移导入 | 按行测温收货，上架，质量检验结论，带按公斤计鸡肉的订单，FEFO 波次，发运，损耗，冷冻品盘点 | 9 °C 的酸奶被拒收；-12 °C 的鸡块被冻结并判为报损；冷冻品放进冷藏库被阻止；只剩 3 天的牛奶不拣（要求 5 天），作为损耗出库 |
| moda | MOD | 一个 SKU 的拣货货位，蛇形路线，加储备位；19 个 SKU（一个款式 11 个尺码）；强制逐件包装；目录中的发货箱；期初库存通过迁移导入 | 季节货到储备位，1-2 件的网上订单，波次，逐双扫码包装，带面单发运，带 RMA 的退货和重新上架，尺码盘点 | 拣货时库位为空（盘点并重新分配到储备位）；包装时扫到不属于订单的尺码被拒绝 |
| refacciones | REF | 小件搁板（一个货位一个 SKU）、轮胎架（每个位 8 条）、适合第 8 类的蓄电池搁板，每层 300 kg；隔离表 8-3 和 8-2.1；按生产日期 FIFO | 从批发商收货，上架，三家修理厂的订单，波次，部分发运，盲收旧件并退给制造商，高价值品盘点 | 蓄电池放到普通搁板被阻止；货位里没有刹车片（缺货、盘点和部分发运） |

场景**不会**编造的：产品的尺寸和重量（来自有出处的目录）。属于演示设定的、并在代码中注明的：发货箱的内部尺寸、托盘的最大高度和重量、搁板的承重、客户和供应商的名称、数量、批次和日期。

### 5.1 场景发现的问题（以及修正）

跑这四天时暴露出系统指引上架的一个真实漏洞：建议库位时没有考虑已经在途的上架。对于只能放一种商品的库位（医药、服装、汽配、冷库），连续收的两行会拿到同一个空货位，第二行在确认时就会冲突（“La ubicación A-01-01-01 no admite mezclar artículos”）。已在 `src/core/putaway.ts` 中修正：一个不允许混放、正等着某个商品托盘的货位，不会再建议给另一个商品。测试：`test/nichos.test.ts` 中的 "acomodo: un hueco que espera su tarima no se sugiere a otro artículo"。

---

## 6. 各行业的视觉主题（用于手册）

行业手册会带上各自仓库的外观：每个场景用 `setting.set` 设定主题（仓库层级的 `ui.theme`），所以 FAR 的截图是绿色的，MOD 的是梅紫色的，不用再改别的。预设已加入 `apps/web/src/lib/themes.ts` 和 `src/modules/ui.ts` 的模式中，后者会校验文字与背景、卡片、按钮和菜单之间的 WCAG AA 对比度（4.5:1）。这些品牌是虚构的通用名称；在演示之外使用前，最好先到商标注册机构（IMPI，墨西哥工业产权局）查询。

| 预设 | 行业 | 虚构品牌 | 主色 / 强调色 / 菜单 | 背景 | 字体 | 建议标志（描述） |
|---|---|---|---|---|---|---|
| botica | 医药 | Botica Alameda | #0f5c4d / #c2410c / #0b3d34 | #f3f7f6 | 人文主义，圆角 8 | 研钵里的一片杨树叶，简单的单线笔画 |
| glaciar | 冷链 | Cumbre Fría | #155e8a / #0e7490 / #0b2a40 | #eef5fa | 几何，圆角 12 | 山峰顶上有一片雪花 |
| pasarela | 服装和电商 | Paso Firme | #6d2851 / #d9485f / #3f1430 | #faf6f3 | 几何，圆角 14 | 风格化的鞋印组成字母 "P" |
| taller | 汽配 | El Pistón | #334155 / #ca8a04 / #1f2937 | #f1f2f4 | 窄体，紧凑，圆角 4 | 侧面的活塞，交叉一把扳手 |
| obra | 建材 | La Cimbra | #7c2d12 / #ea580c / #292524 | #f5f3f0 | 窄体，圆角 2 | 三块阶梯状堆叠的砖块 |
| mercado | 杂货和门店 | La Milpa | #3f6212 / #b45309 / #26330f | #f7f7ef | 人文主义，圆角 10 | 篮子里的一根玉米 |

主题 `obra` 和 `mercado` 还没有场景：它们为建材和杂货/门店的手册准备好了（`seed:escala` 的门店可以用 `mercado`）。

---

## 7. 各行业还缺什么（所有行业，按优先级）

优先级 1 是让该行业无法运作、或缺少强制管控的；2 是要手工做、有风险的；3 是改进。

| 优先级 | 缺什么 | 行业 | 为什么重要 |
|---|---|---|---|
| 1 | **批次正向追溯**（一个批次发给了哪些客户、订单和发运），一次查询即可，并能导出 | 医药、医院、食品、化妆品、饮料、农业 | 召回要在几小时内响应；目前要用流水和订单重建 |
| 1 | **多箱商品**（作为整套收货、存放、拣货和发运） | 家具、家电、大件汽配 | 没有这个就会发出不完整的套件 |
| 1 | 危险类别之外的**不能混放的品类**（湿货与干货、食品与化学品、生食与熟食） | 杂货、冷链、宠物、农业、综合门店 | NOM-251 有要求；目前只能靠分开上架库区实现（“规则”模块） |
| 2 | **GS1-128 标签中的重量**（AI 310n；批次、效期、序列号、数量和 SSCC 已能读取） | 冷链、食品、3PL | 没有它，每箱变重商品的实际重量只能手动输入 |
| 2 | 管控品台账（规定格式的报表），以及销售管控品时对客户的校验 | 医药、医院 | 特殊卫生管控 |
| 2 | 冷库温度的连续记录和离开冷环境的时间 | 冷链、医药 | 目前只在收货时测量 |
| 2 | 按客户记余额的可回收容器 | 饮料、燃气、桶装化学品 | 这是会流失的钱 |
| 2 | 按库区和危险类别的最大存量 | 化学品、农业 | NOM-005-STPS 要求按区域设上限 |
| 2 | 款式作为尺码矩阵的上级（一次建好整套尺码，按款式看库存）以及挂装服装 | 服装 | 几千个 SKU 的建档和查询 |
| 2 | 零件号替换（旧号变成新号） | 汽配 | 目前只能按订单作为替代品 |
| 2 | 过磅发货和单位之间的可变系数（吨换算成根） | 建材、粮食 | 按重量销售 |
| 2 | 计费中的每月最低消费和阶梯费率 | 3PL | 真实的合同 |
| 3 | 按层拣货 | 饮料、杂货 | 效率 |
| 3 | 按库位的权限（高价值笼区） | 电子、医药 | 目前按库区和锁定 |
| 3 | 客户处的寄售（客户卖出了什么） | 图书、医院 | 属于销售系统；WMS 可以接收报告 |
| 3 | 批次属性（发芽率、检测） | 农业、化学品 | 目前只有商品属性 |
| 3 | 建材、家具、饮料、杂货、3PL 和化学品的 `seed:nicho` 场景 | 全部 | 产品已经在目录里；还要搭建它们的一天 |

---

## 8. 本轮其他模块集成时的设置和规则

场景只使用基础分支里已有的功能。集成时：

- **"reglas"（品类、分组和隔离）。**把演示中的类别改成带隔离的品类：医药（药品 > 冷链、管控品；器械），冷链（冷藏 > 乳制品、肉类；冷冻；生熟隔离），汽配（小零件、轮胎、蓄电池、旧件；蓄电池与添加剂和气雾剂不相容），服装（鞋、服装）。给杂货和宠物加上食品 / 清洁 / 农药的隔离。
- **"lpn"（容器和包装）。**冷链和医药按托盘收货，带 LPN，每箱一个子 LPN；杂货和饮料按线路组混合托盘；家具把一件商品的各个箱子作为整套的子 LPN。检查它的示例产品目录不要与这里的重复（这里的是按行业的，SKU 以行业前缀开头）。
- **"motor"（自定义规则）。**给手册用的各行业示例规则：“管控品只拣给持有有效许可证的客户”（医药）；“货车到达时高于 4 °C，整个收货单进隔离”（冷链）；“单件订单用 ECO-ZAP 箱”（服装）；“生产超过 6 个月的蓄电池不充电不得出售”（汽配）。
- **"admin"（报表、角色和字段）。**角色“药品质量负责人”（放行隔离、冻结和解冻批次）；主数据字段“卫生注册号”“制造商零件号”“款式”“季节”“UN 编号”；批次追溯报表和管控品报表。

---

## 9. 本模块的差距矩阵（本分支之前和之后）

引号里是测试名称，保留西班牙语原文，方便搜索。

| 流程或异常 | 之前 | 之后 | 证据 |
|---|---|---|---|
| 按行业的知识库（19 个行业） | 缺失 | 满足 | 本文 |
| 有出处的真实产品（8 个行业，85 个产品） | 缺失（演示用的是编造的产品） | 满足 | `src/demo/nichos/productos.ts`；测试 "cada producto cita su fuente..." |
| 带隔离、冷链、管控品和召回的医药场景 | 部分（FAR 演示没有异常） | 满足 | `seed:nicho farmacia`；测试 "farmacia > un día..." |
| 带温度、检验结论和按品类最短剩余效期的冷链场景 | 部分 | 满足 | `seed:nicho frio`；测试 "cadena fría > un día..." |
| 带尺码矩阵、逐件包装和 RMA 的服装/电商场景 | 部分 | 满足 | `seed:nicho moda`；测试 "moda y e-commerce > un día..." |
| 带危险品、缺货和旧件的汽配场景 | 部分 | 满足 | `seed:nicho refacciones`；测试 "refacciones > un día..." |
| 上架：两行不会在只放一种商品的同一个货位上冲突 | 缺失（确认时失败） | 满足 | `src/core/putaway.ts`；测试 "acomodo: un hueco que espera su tarima..." |
| 箱型目录中的真实托盘（GMA 和欧洲） | 缺失 | 满足 | `src/demo/nichos/comun.ts` 中的 `catalogoTarimas` |
| 按行业的视觉主题，配虚构品牌 | 缺失 | 满足 | 预设 botica、glaciar、pasarela、taller、obra、mercado；对比度测试 |
| 建材、家具、饮料、杂货、3PL、化学品的场景 | 缺失 | 缺失 | 见第 7 节 |

---

## 10. 尚未完成（实话实说）

- 电子产品有 6 个产品，不是 10 个：制造商的资料（Lenovo PSREF、Samsung）给的是设备尺寸而不是包装箱尺寸，而且在可用的时间内没有找到公开配件包装尺寸的来源。
- 墨西哥的公开来源中，几乎没有杂货、医药或服装产品的包装箱尺寸和毛重。没有编造，而是留空：场景能运行，是因为这些库位不按体积限制。要拍带完整尺寸的手册截图，适合用家具（IKEA 公布每个包裹）、蓄电池、建材和电子产品。
- 法规是根据官方公开来源和核查指南总结的；没有逐条阅读所有规范的全文（例如 NOM-059、NOM-241 和 FEUM 增补本不能免费获取全文）。所有说法都不构成法律意见。
- 医院、化学品、图书、农业、宠物和化妆品的卡片，依据的资料比有场景的四个行业少；覆盖情况里已经这样标注（没测试过的写“部分”）。
- 场景只跑一天。还没有跑几周的场景（季节、自然到期的效期、按日历的 ABC 盘点）。

## 11. 需要项目负责人做的决定

1. 演示和手册中的产品是否保留真实品牌（品牌和规格是公开的；条码不是真实的）？替代方案：同样的资料配通用品牌（“蓄电池 24F AGM 12 V 70 Ah”）。
2. 主题中的虚构品牌（Botica Alameda、Cumbre Fría、Paso Firme、El Pistón、La Cimbra、La Milpa）就这样定吗？它们是通用名称；发布前最好到 IMPI 查一下。
3. 后续场景的顺序：建议杂货/综合门店（用 `mercado`），家具（等有了“多箱商品”之后），然后是建材。
4. 第 7 节差距的优先级：建议先做批次追溯（涉及六个行业），再做多箱商品。GS1-128 读取已经有了，只差重量。

---

## 12. 参考的公开资料

只用来理解流程和获取产品数据；设计和文字都是原创的。

法规和官方指南
1. NOM-251-SSA1-2009，食品加工卫生规范（温度、先进先出、收货拒收、化学品分开）：https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. COFEPRIS，针对卫生用品分销和销售机构的 Alta Directiva Sanitaria（2022）：https://www.gob.mx/cms/uploads/attachment/file/856687/Alta_Directiva_Sanitaria_para_establecimientos_dedicados_a_distribucion_y_comercializacion_de_insumos_para_salud.pdf
3. COFEPRIS，药品配送仓库核查表：https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf
4. NOM-005-STPS-1998，危险化学品的处理、运输和存储：https://www.gob.mx/cms/uploads/attachment/file/680152/NOM-005-STPS-1998.pdf
5. NOM-018-STPS-2015（规范目录中的条目）：https://platiica.economia.gob.mx/normalizacion/nom-018-stps-2015/
6. 普埃布拉州卫生厅，销售农药、植物营养品和有毒物质的场所指南：https://ss.puebla.gob.mx/images/areas/dpris/Guias/BSYP/002%20Establecimientos%20que%20Comercializan%20Plaguicidas%2C%20Nutrientes%20Vegetales%20y%20Sustancias%20T%C3%B3xicas.pdf
7. 普埃布拉州卫生厅，化妆品销售和分销场所指南：https://ss.puebla.gob.mx/images/areas/dpris/Guias/Bienesyservicios/012%20Para%20Establecimientos%20de%20Venta%20y%20Distribuci%C3%B3n%20de%20Cosm%C3%A9ticos.pdf
8. Invima，368-2024 号卫生警报，Electrolit 百香果味 M24J477 批次：https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf

各行业的流程
9. Mecalux，美国托盘（尺寸和承载）和欧洲托盘：https://www.mecalux.com/blog/american-pallet
10. Infios，WMS 中的冷链管理：https://www.infios.com/en/knowledge-center/glossary/wms-cold-chain-management
11. NetSuite，服装仓储（规格矩阵、挂装和叠放、24.4% 的退货）：https://www.netsuite.com/portal/resource/articles/inventory-management/apparel-warehousing.shtml
12. Cleverence，汽配存储（抽屉、悬臂货架、旧件、A/B/C 盘点）：https://www.cleverence.com/articles/business-blogs/auto-parts-storage-3761/
13. Extensiv，3PL 计费（收费类型和模式）：https://www.extensiv.com/blog/warehouse-billing-complete-guide-to-3pl-invoicing-and-cost-management
14. DSV，第 9 类锂电池（UN 3480、3481、3090、3091）：https://www.dsv.com/en-gb/our-solutions/modes-of-transport/value-added-services/transporting-dangerous-goods/9-classes-of-dangerous-goods/class-9a-lithium-batteries
15. Flexport，家具和家居用品的挑战：https://www.flexport.com/blog/unique-fulfillment-challenges-for-home-goods-brands/
16. Swisslog，饮料仓库：https://www.swisslog.com/en-us/blog/2025/10/smart-technologies-beverage-warehousing
17. 可口可乐墨西哥，可回收瓶（PET 和玻璃的重复使用次数）：https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella
18. Publishers Weekly，图书退货是怎样运作的：https://www.publishersweekly.com/pw/by-topic/authors/pw-select/article/71886-returns-101-what-new-authors-need-to-know.html
19. Canon BPO，医院的定额库存管理：https://cbps.canon.com/blog/poor-par-level-management

产品数据：每个产品的来源都在第 4 节它所在的那一行（IKEA、Lenovo PSREF、Samsung 和 Flexi 等制造商；分销商的资料；Home Depot 墨西哥、Chedraui、Soriana、Walmart 墨西哥和 WeCare Pharma 等网店；PLM 的处方信息）。
