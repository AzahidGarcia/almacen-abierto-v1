<!-- fuente: docs/procesos/README.md 633952877956 -->
# 仓库流程：调研索引与差距

[Español](../../procesos/README.md) · [English](../../en/procesos/README.md) · **简体中文** · [日本語](../../ja/procesos/README.md) · [Português](../../pt-BR/procesos/README.md) · [Deutsch](../../de/procesos/README.md)

这里是按模块逐一完成的流程调研，做法就像一名实施顾问：每份文档描述该模块的流程，包括各种变体和现场例外、由谁来做、需要配置什么、参考过的公开资料，以及一张差距矩阵，列出改进前后的状态和证据（测试、命令或页面）。

对照项目完整计划的矩阵在 [../cumplimiento.md](../cumplimiento.md)。系统的图表在 [../diagramas.md](../diagramas.md)。

## 1. 索引

| 模块 | 文档 | 涵盖内容 |
|---|---|---|
| 库位与商品 | [ubicaciones.md](ubicaciones.md) | 库房-库区-巷道-货架-层-位的层级、用掩码批量生成、按重量/体积/件数的容量、混放、商品与库位的兼容性（温度、管控品、危险品）、固定库位、锁定、商品主数据和包装 |
| 入库 | [entradas.md](entradas.md) | ASN 和采购订单、盲收和整托收货、质检和隔离、系统指引上架、收货越库，以及 20 多种月台例外 |
| 拣货与包装 | [surtido.md](surtido.md) | 库存分配、波次和模板、按单拣货、批量拣货、cluster 拣货、按库区接力拣货和不用波次的拣货、拣货例外、缺货决策、包装和装箱计算 |
| 装车 | [carga.md](carga.md) | 组织装车单、上车扫码、按停靠点排序、封签、单据和 856 |
| 场院与月台 | [patio.md](patio.md) | 区域和停车位、门岗、预约、挪车司机的移动、封签、离场和超时提醒 |
| 人效管理 | [labor.md](labor.md) | 按任务类型的标准工时、实际工时、班次、间接工时和绩效 |
| 库存管控 | [inventario.md](inventario.md) | 全盘和循环盘点（ABC、按事件、盲盘）、准确率、调整及其按数量和金额的审批、库存状态、冻结、调拨、行政变更和补货 |
| 退货、增值服务和 3PL 计费 | [devoluciones-vas.md](devoluciones-vas.md) | RMA、销毁、退供应商、组套、增值服务和按事件计费 |
| 运营规模 | [escalas.md](escalas.md) | 便利店、有多个商户的购物中心和 5 万种商品的配送中心，附真实测量数据 |
| 存储规则 | [reglas-almacenaje.md](reglas-almacenaje.md) | 品类和分组、隔离存放（干湿分开、化学品与食品分开、生熟分开）、分隔间、库房和货架尺寸、上架和周转规则（FIFO、FEFO、FMFO、按批次） |
| 自定义规则 | [reglas-propias.md](reglas-propias.md) | 企业怎样不写代码就能创建、测试、模拟、启用自己的规则并管理版本 |
| 容器 | [contenedores.md](contenedores.md) | 计量单位和包装层级、嵌套 LPN（子 LPN 和明细）、码盘、箱子、SSCC 和 GS1-128，用真实的托盘和商品举例 |
| 不写代码的系统管理 | [administracion.md](administracion.md) | 自定义字段、可导出 XLSX 的自助报表、可编辑的角色、按商品-仓库的设置和无网络拣货 |
| 行业 | [nichos.md](nichos.md) | 19 种仓库（医药、冷链、服饰、汽配、建材、家具……）、相关法规、规则、指标和覆盖情况；85 种附来源的真实商品和四个演示场景 |

## 2. 汇总差距矩阵

统计的是每份文档矩阵中“改进后”一列的行数。“满足”包括描述预期行为的行（“除非确认，否则拒绝”“在数据库层面拦截”）。“已编写，未在此运行”的行是由 CI 运行的 Playwright 测试。

| 模块 | 行数 | 满足 | 部分 | 缺失 | 尚未完成的部分 |
|---|---|---|---|---|---|
| [库位](ubicaciones.md) | 49 | 49 | 0 | 0 | — |
| [入库](entradas.md) | 43 | 42 | 1 | 0 | “最近的库位”按行走顺序计算，没有坐标 |
| [拣货与包装](surtido.md) | 35 | 35 | 0 | 0 | — |
| [装车](carga.md) | 36 | 34 | 2 | 0 | 挂车与场院关联（后来由集成补上：`integracion.test.ts` › "el remolque registrado en caseta queda ligado a la carga…"）；装车延迟提醒（只在发运时报告） |
| [场院](patio.md) | 42 | 42 | 0 | 0 | — |
| [人效管理](labor.md) | 20 | 20 | 0 | 0 | — |
| [库存管控](inventario.md) | 50 | 50 | 0 | 0 | — |
| [退货与增值服务](devoluciones-vas.md) | 32 | 32 | 0 | 0 | — |
| [运营规模](escalas.md) | 29 | 28 | 1 | 0 | 收银台的销售作为订单进入，而不是直接消耗 |
| [存储规则](reglas-almacenaje.md) | 48 | 48 | 0 | 0 | — |
| [自定义规则](reglas-propias.md) | 37 | 37 | 0 | 0 | — |
| [容器](contenedores.md) | 27 | 27 | 0 | 0 | — |
| [系统管理](administracion.md) | 26 | 25 | 0 | 0 | 无网络的 e2e 测试：由 CI 运行，没有在该模块的机器上运行 |
| [行业](nichos.md) | 10 | 9 | 0 | 1 | 建材、家具、饮料、杂货、3PL 和化学品场景 |
| **合计** | **484** | **478** | **4** | **1** | 另有 1 个只在 CI 运行的 e2e 测试 |

这张表**没有**说明的是：每个模块都是对照自己调研的内容来衡量的。各文档在“待办”一节里留下的差距，并不总在它的矩阵里有一行；下面做了汇总。（引用的测试名保留西班牙语原文，方便在代码里搜索。）

### 2.1 各行业的覆盖情况

出自 [nichos.md](nichos.md) 第 2 节，已对照当前代码复核：

| 覆盖程度 | 行业 |
|---|---|
| 满足（有规模场景） | 便利店（`seed:escala tienda`）、购物中心（`seed:escala plaza`） |
| 部分（较高，有 `seed:nicho` 场景） | 冷藏和冷冻（`frio`）、医药和医疗器械（`farmacia`）、汽配（`refacciones`）、服饰鞋履和按件发货的电商（`moda`）、多客户 3PL（借助购物中心场景） |
| 部分 | 杂货、饮料、医院、化学品、电子产品、建材、化妆品、图书、农业、宠物 |
| 缺少核心功能 | 家具和大件（缺少多箱一件的商品） |

那份概况写成之后，集成已经补上了其中一个优先级 1 的差距：**不能混放的品类**（湿与干、食品与化学品、生与熟）已经实现（`reglas.test.ts` › "misma ubicación: seco y húmedo no se juntan…"、"siempre abajo: lo crudo nunca encima de lo listo para comer…"）。GS1-128 标签已经能生成，也能读取：扫码时 `parseGs1` 会填入商品、批次、效期、序列号、数量和 SSCC；只差条码里的重量（AI 310n），已降为优先级 2。

### 2.2 各模块的待办，按主题分组

汇总各文档“待办”一节。优先级 1 表示无法运营某个行业，或者某项强制管控只能手工做；2 表示能手工做但有风险；3 是改进。后来已经补上的会注明。

| 优先级 | 主题 | 缺什么 | 文档 |
|---|---|---|---|
| 1 | 追溯 | 正向批次追溯：一个批次发给了哪些客户、订单和发运，用一个可导出的查询给出（产品召回） | [nichos](nichos.md) |
| 1 | 大件 | 多箱一件的商品（整套收货、存放、拣货和发运） | [nichos](nichos.md) |
| 2 | 条码读取 | 扫码时读取 GS1-128 标签中的重量（AI 310n）；批次、效期、序列号、数量和 SSCC 已能读取 | [nichos](nichos.md) |
| 2 | 变重商品 | 除件数外还按重量记库存、盘点时的重量差异、按重量收货 | [ubicaciones](ubicaciones.md), [entradas](entradas.md) |
| 2 | 容器与拣货 | 整个 LPN 拣货而不拆开；在 LPN 内盘点；托盘装车时其箱子一起装车；不属于单一订单的混装托盘 | [contenedores](contenedores.md), [surtido](surtido.md), [inventario](inventario.md) |
| 2 | 自动触发 | 由 `pick.confirm` 自动调用按事件盘点和紧急补货；按波次需求补货 | [inventario](inventario.md) |
| 2 | 装车 | 一个订单拆到多辆车、已包装货物的实际体积、按停靠点封签、预冷、延迟提醒 | [carga](carga.md) |
| 2 | 收货质检 | AQL 抽样、证据照片、供应商指标 | [entradas](entradas.md) |
| 2 | 3PL 计费 | 月度最低消费、阶梯费率和按增值服务类型的费率、手工费用；场院滞留费 | [devoluciones-vas](devoluciones-vas.md), [patio](patio.md), [nichos](nichos.md) |
| 2 | 退货与组套 | 原因目录和 A/B/C 分级、组套组件预留、组件→组套的批次谱系 | [devoluciones-vas](devoluciones-vas.md) |
| 2 | 门店 | 收银台销售作为直接消耗；两个商户使用同一个条码 | [escalas](escalas.md) |
| 2 | 行业法规 | 管控药品登记簿、冷间温度连续记录、按客户管理可回收包装、按库区和危险等级的最大存量 | [nichos](nichos.md) |
| 3 | 物理空间 | X/Y 坐标（以米计的距离、真正的“最近”）、单双号侧、给有库存的库房改名 | [ubicaciones](ubicaciones.md), [reglas-almacenaje](reglas-almacenaje.md) |
| 3 | 场院 | 牵引车挂双挂车、带检查清单的入场检查、清洗、图形化地图 | [patio](patio.md) |
| 3 | 人效管理 | 考勤打卡、按库区或距离的标准工时、人员规划 | [labor](labor.md) |
| 3 | RF 终端 | 流程中的“下一个任务”按钮、在现场录入自定义字段、不按周转顺序的原因、通过搜索撤销 | [escalas](escalas.md), [administracion](administracion.md), [reglas-almacenaje](reglas-almacenaje.md), [surtido](surtido.md) |
| 3 | 报表 | 通过邮件定时发送报表 | [administracion](administracion.md) |
| — | 后来已补上 | 关箱时拦截增值服务（`integracion.test.ts` › "la caja no cierra mientras el pedido tenga VAS pendiente"）；场院挂车与装车单关联；自定义规则从主数据读取品类和分组 | [devoluciones-vas](devoluciones-vas.md), [carga](carga.md), [reglas-propias](reglas-propias.md) |

所有模块的 Playwright 页面测试都加进了 `apps/e2e/tests/pantallas.spec.ts`，但没有在该模块的机器上运行（没有浏览器）：由 CI 运行。

## 3. 等待项目所有者决定的事项

按主题分组。括号里是提出该事项的文档。

### 演示数据和品牌

1. 演示和手册里的商品保留真实品牌，还是改成通用品牌？条码已经不是真实的了。（[nichos](nichos.md)）
2. 主题用的虚构品牌（Botica Alameda、Cumbre Fría、Paso Firme、El Pistón、La Cimbra、La Milpa）保留吗？发布前最好在 IMPI（墨西哥工业产权局）查一下。（[nichos](nichos.md)）
3. 演示里的“墨西哥标准托盘”用哪种？建议：在没有标准另有规定之前用 1200×1000 mm。（[contenedores](contenedores.md)）
4. 商品目录用的是美国品牌的物流规格表，因为它们公开了箱子尺寸和 TI×HI。有没有公开的墨西哥规格表可以替换？（[contenedores](contenedores.md)）

### 优先级

5. 接下来各行业场景的顺序。建议：先杂货和综合门店，然后家具（等有了多箱一件的商品），然后建材。（[nichos](nichos.md)）
6. 大差距的顺序。建议：先做批次追溯（涉及六个行业），然后是多箱一件的商品。GS1-128 读取已经有了，只差重量。（[nichos](nichos.md)）

### 系统设计

7. 条码应该按货主（购物中心、3PL）唯一，而不是按组织唯一吗？这需要一次迁移，并且搜索要使用用户的访问范围。（[escalas](escalas.md)）
8. 收银台的销售是否作为一条独立的消耗命令进入，不经过波次和任务？目前作为订单进入。（[escalas](escalas.md)）
9. 数据库里按货主的安全控制（RLS）作用于查询；命令在代码里把关，因为它们需要看到别人的实物库存，才能校验容量和混放。就这样保持吗？（[escalas](escalas.md)）

### 需要确认的出厂默认值

10. 关闭超限的托盘、超重或混放不兼容货物的箱子时会拦截；“重物放低层”只提醒。所有行业都这样吗？（[contenedores](contenedores.md)）
11. 默认不加载任何隔离矩阵或危险品表，因为这取决于每个运营方适用的标准和安全数据表。确认吗？（[reglas-almacenaje](reglas-almacenaje.md), [ubicaciones](ubicaciones.md)）
12. 批准 2 级调整的权限（`approval.high_value`）只有管理员有。要给哪个基础角色？（[inventario](inventario.md)）
13. 绩效激励：没有给人员打分（优秀、标准、慢），因为这涉及劳动法问题。是否不做？（[labor](labor.md)）
14. 不开具 Carta Porte（墨西哥带运输补充件的电子发票 CFDI）；系统出的是发运单据。是否把它留在 WMS 之外？（[carga](carga.md)）

### 计划层面，整个项目

15. 什么时候公开仓库。
16. 是否为新版本提醒公布一个地址（`UPDATE_CHECK_URL`），例如仓库公开后用 GitHub 的“最新 release”。默认关闭。（[../cumplimiento.md](../cumplimiento.md)）
