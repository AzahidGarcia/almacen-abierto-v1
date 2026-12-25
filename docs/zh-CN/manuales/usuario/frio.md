<!-- fuente: docs/manuales/usuario/frio.md 673b0bfea9ce -->
# 用户手册 · 冷库（Cumbre Fría）

[Español](../../../manuales/usuario/frio.md) · [English](../../../en/manuales/usuario/frio.md) · **简体中文** · [日本語](../../../ja/manuales/usuario/frio.md) · [Português](../../../pt-BR/manuales/usuario/frio.md) · [Deutsch](../../../de/manuales/usuario/frio.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

## 一屏速览

- **这是什么：** 在冷库（以“Cumbre Fría”为例）怎样使用 almacen-abierto。只讲和标准手册不同的地方，例如收货量温度、放对冷库、称重商品、FEFO，以及没有信号时怎么工作。
- **直接跳到：** [2. 有什么不同](#2-与标准版有什么不同) · [6. 收货量温度](#6-收货量温度) · [9. 称重商品](#9-公斤与称重商品) · [13. 异常处理](#13-冷库特有的异常)

本手册介绍 almacen-abierto 怎样适配**冷藏和冷冻食品冷库**，只说明与标准版相比**改变或增加**的内容；其他的（登录、现场页面、包装、装车、更正差错）请看[标准手册](estandar.md)。

> [!NOTE]
> **Cumbre Fría** 是虚构品牌。示例仓库是 **CFR · 食品冷库（演示）**，使用**冰川**主题（冰蓝和青色，几何风格字体）。用 `pnpm seed:nicho frio` 载入。商品是真实的（在墨西哥销售的乳制品、鸡肉和冷冻食品品牌），规格以来源为准；条码是演示内部用的（以 29 开头）。

---

## 目录

1. [界面是什么样子](#1-界面是什么样子)
2. [与标准版有什么不同](#2-与标准版有什么不同)
3. [示例商品](#3-示例商品)
4. [各个冷库](#4-各个冷库)
5. [冷库的一天](#5-冷库的一天)
6. [收货量温度](#6-收货量温度)
7. [回温的冷冻品：冻结与判定](#7-回温的冷冻品冻结与判定)
8. [上架到正确的冷库](#8-上架到正确的冷库)
9. [公斤与称重商品](#9-公斤与称重商品)
10. [按 FEFO 和品类最短剩余效期拣货](#10-按-fefo-和品类最短剩余效期拣货)
11. [过期损耗](#11-过期损耗)
12. [在没有信号的冷库里工作](#12-在没有信号的冷库里工作)
13. [冷库特有的异常](#13-冷库特有的异常)
14. [是怎样配置的（方便你照做）](#14-是怎样配置的方便你照做)
15. [请 AI 按你的冷库改编](#15-请-ai-按你的冷库改编)

---

## 1. 界面是什么样子

| 登录 | 现场菜单 |
|---|---|
| ![带 Cumbre Fría 品牌的登录页面](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/login.png?raw=true) | ![使用冰川主题的现场菜单](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-menu.png?raw=true) |

| 手机：菜单 | 手机：收货 |
|---|---|
| ![手机端菜单，冰川主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/menu-celular.png?raw=true) | ![手机端收货，冰川主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

> [!TIP]
> 冷库里有雾气，或者戴着厚手套时，请在**个人资料**里开启**高对比度**。管理员可以在**个性化设置**里只为这个仓库调大**字号**。

示例用户：`cfr_operador`、`cfr_supervisor` 和 `cfr_calidad`。

---

## 2. 与标准版有什么不同

| 主题 | 标准版 | 冷库 |
|---|---|---|
| 收货温度 | 只有商品要求时才量。 | **每一行**都要量温度：冷藏品 **0 至 4 °C**，冷冻品 **-30 至 -15 °C**。 |
| 超出范围 | 拒收。 | 冷藏品在月台**拒收**；回温的冷冻品**冻结入库**，放到冷冻隔离位，由质检判定。 |
| 存放位置 | 系统建议哪里就放哪里。 | 冷藏品只放 **REF** 库，冷冻品只放 **CON** 库。绝不能反过来。 |
| 库位 | 看设置。 | 托盘位**只放一种商品、一个批次**，这样 FEFO 才准确。上架到空位。 |
| 周转 | FIFO。 | **FEFO**。 |
| 拣货的最短剩余效期 | 没有最低要求。 | 按品类：乳制品 **5 天**，鲜肉 **3 天**，冷冻品 **30 天**。 |
| 单位 | 件。 | 鲜鸡肉**按公斤**管理，带小数（85.4 kg）。 |
| 过期品 | 调整。 | **过期损耗**，原因 `CADUCIDAD`。 |

---

## 3. 示例商品

| SKU | 商品 | 规格 | 品类 | 单位 |
|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala 全脂鲜牛奶 | 1 L 纸盒装 | 乳制品 | PZA |
| FRI-YOPLAIT-NAT-1KG | Yoplait 原味搅拌型酸奶 | 1 kg | 乳制品 | PZA |
| FRI-LALA-OAXACA-400 | Lala 瓦哈卡奶酪 | 400 g | 乳制品 | PZA |
| FRI-LALA-OAXACA-L-400 | Lala 低脂瓦哈卡奶酪 | 400 g | 乳制品 | PZA |
| FRI-BACHOCO-PECHUGA-KG | Bachoco 新鲜鸡胸肉 | 按公斤 | 鲜肉 | **KG** |
| FRI-BACHOCO-FILETE-KG | Bachoco 鸡胸肉片 | 按公斤 | 鲜肉 | **KG** |
| FRI-LAHUERTA-COMB-500 | La Huerta 什锦蔬菜 | 500 g 袋装 | 冷冻品 | PZA |
| FRI-BACHOCO-NUGGETS-500 | Bachoco 鸡胸肉鸡块 | 500 g | 冷冻品 | PZA |
| FRI-PECHUGA-CONG-KG | 冷冻去骨鸡胸肉 | 按公斤 | 冷冻品 | **KG** |

所有商品都管理**批次**和**效期**。来源见 `docs/procesos/nichos.md` 第 4.3 节。

---

## 4. 各个冷库

```mermaid
flowchart LR
  REC["REC-01<br/>带通道的月台"] -->|0 至 4 °C| REF["REF 库<br/>F1-.. 和 F2-..<br/>冷藏"]
  REC -->|-18 °C 或更低| CON["CON 库<br/>C1-..<br/>冷冻"]
  REC -->|回温的冷冻品| CCUA["C-CUA<br/>冷冻隔离"]
  CCUA -->|合格| CON
  CCUA -->|不合格| CM["C-MERMA / 破损"]
  REF --> PREP["PREP-01"]
  CON --> PREP
  PREP --> EMB["EMB-01"]
```

| 库区 | 库位 | 规则 |
|---|---|---|
| 冷藏库 0 至 4 °C（REF） | F1-01-01-01 …、F2-01-01-01 … | 温度类别*冷藏*；每个托盘一种商品、一个批次。 |
| 冷冻库 -18 °C（CON） | C1-01-01-01 … | 温度类别*冷冻*；每个托盘一种商品、一个批次。 |
| 冷冻隔离 | C-CUA | 回温的货，等质检决定。 |
| 冷冻损耗 | C-MERMA | 要销毁的货，存放期间不断冷链。 |
| 月台、备货、退货 | REC-01、PREP-01、EMB-01、DEV-01 | 和标准版一样。 |

品类：

```mermaid
flowchart TD
  R["CFR-REFRIG · 冷藏品<br/>0 至 4 °C，拒收"] --> L["CFR-LACTEO · 乳制品<br/>最短剩余效期 5 天"]
  R --> C["CFR-CARNE · 鲜肉<br/>最短剩余效期 3 天"]
  G["CFR-CONG · 冷冻品<br/>-30 至 -15 °C，冻结<br/>最短剩余效期 30 天"]
```

![冷库的库位](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

---

## 5. 冷库的一天

```mermaid
sequenceDiagram
  participant P as 供应商
  participant O as 作业员（cfr_operador）
  participant C as 质检（cfr_calidad）
  participant S as 主管（cfr_supervisor）
  P->>O: 带 ASN 到货（批次和效期）
  O->>O: 收货：每一行都量温度
  Note over O: 鸡块 -12 °C：冻结入库
  O-->>P: 拒收另一辆车上 9 °C 的酸奶
  O->>O: 上架：冷藏品到 REF，冷冻品到 CON
  C->>C: 鸡块里有冰晶：不合格（破损）
  S->>S: 订单：牛奶、酸奶、10.5 kg 鸡胸肉、蔬菜
  O->>O: 按 FEFO 拣货，3 天后到期的牛奶不出库
  S->>S: 把那批牛奶做过期损耗
  S->>O: 冷冻库循环盘点
```

---

## 6. 收货量温度

基础流程图：[标准版的收货](estandar.md#71-收货)。冷库的不同之处：

```mermaid
flowchart TD
  A(["收货中的一行"]) --> B["批次、效期和<br/>温度：必填"]
  B --> C{"是什么？"}
  C -->|冷藏品| D{"在 0 至 4 °C 之间吗？"}
  D -->|否| X1(["不收：月台拒收，<br/>6.1"])
  D -->|是| OK(["已收货"])
  C -->|冷冻品| E{"是 -15 °C 或更低吗？"}
  E -->|是| OK
  E -->|否| X2(["冻结入库到 C-CUA，<br/>等待判定，7"])
```

用[标准版](estandar.md#71-收货)的**收货**来收。不同的是：

1. **批次**和**效期**必填。
2. **所有**商品都必须填*温度 °C*。测量商品中心（用探针温度计，挑最容易受热、靠近车门的那箱），或者读取记录仪。冷冻品要写负号：`-20`。
3. 忘了填的话：*FRI-LALA-ENTERA-1L 必须录入温度（范围 0 至 4 °C）。*

| 电脑 | 手机 |
|---|---|
| ![冷库的收货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-recibir.png?raw=true) | ![手机端收货，冰川主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

### 6.1 冷藏品温度过高：拒收

场景里的例子：另一辆车送来的酸奶是 **9 °C**。

1. 录入 `9`。
2. 出现红字：*FRI-YOPLAIT-NAT-1KG 到货温度 9 °C，超出 0 至 4 °C 的范围。不能收货：请登记为月台拒收（receipt.refuse）。*
3. 打开**月台拒收**：商品 `FRI-YOPLAIT-NAT-1KG`，数量 `40`，原因 `temperature`，备注“到货时 9 °C”。

> [!NOTE]
> 冷藏品高于 4 °C 就拒收，依据的是墨西哥官方标准 NOM-251-SSA1-2009（食品卫生规范）。你的仓库可以按品类或按商品修改这个范围。

---

## 7. 回温的冷冻品：冻结与判定

```mermaid
flowchart LR
  A(["冷冻品高于 -15 °C"]) --> B["进入隔离位 C-CUA，<br/>带检验单和差异记录"]
  B --> C["质检打开一箱"]
  C --> D{"袋子里<br/>有冰晶吗？"}
  D -->|有| E(["rejected：转为破损，<br/>留证据后销毁"])
  D -->|没有| F(["approved：上架到<br/>CON 库"])
```

高于 -15 °C 的冷冻品不会自动拒收：可能只是外层回温。它会**冻结入库**，由质检决定。

场景里的例子：鸡块到货时是 **-12 °C**。

1. 录入 `-12`。出现**已完成。**：这一行已**进入隔离**，带有检验单号（INS-…），并会上架到 `C-CUA`。
2. **收货管理**里出现差异*温度*和待处理的检验。
3. 质检打开一箱查看。如果袋子里有**冰晶**，说明曾经解冻过。
4. 判定（**检验**卡片，或**收货管理 → 不合格**）：`rejected`，不合格品去向选**破损**，备注“抽样发现冰晶：曾经解冻”。
5. 如果没问题：`approved`，上架到 CON 库。

![收货管理，有回温冷冻品的检验](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true)

> [!WARNING]
> 解冻过的商品**不能重新冷冻**后再销售。质检判为不合格的，转为破损，留证据后销毁。

---

## 8. 上架到正确的冷库

基础流程图：[标准版的上架](estandar.md#74-上架)。不同之处：

```mermaid
flowchart LR
  A(["扫描目的地"]) --> B{"温度类别对吗？"}
  B -->|否| X1["红色提示：冷冻品放到<br/>冷藏库，或反过来"]
  B -->|是| C{"这个位置是空的，<br/>或是同一个批次吗？"}
  C -->|否| X2["不允许批次混放"]
  C -->|是| D(["已上架"])
  X1 --> A
  X2 --> A
```

用标准版的**上架**或**整托上架**来做。系统会在对应的冷库里建议一个**空位**。

场景里的例子：叉车司机想把冷冻蔬菜放到冷藏库，“因为离月台更近”：

- 他扫描 `F2-01-01-01`，并填写原因。
- 出现红字：*FRI-LAHUERTA-COMB-500 是冷冻品，而库位 F2-01-01-01 是冷藏库位。*
- 什么都没有移动。请把货送到 `C1-…` 里建议的库位。

另一条常见提示：*库位 F1-01-01-01 不允许批次混放。* 每个位置只放一个批次，周转才准确。

> [!TIP]
> 到货后**先**上架，再拣货：在月台上每多待一分钟，温度就在升高。**指标**里的**月台到库位时间**会告诉你花了多久。

---

## 9. 公斤与称重商品

```mermaid
flowchart LR
  A(["商品"]) --> B{"怎样管理？"}
  B -->|按公斤| C["收货、拣货和盘点时，<br/>数量带小数"]
  B -->|每件重量不同| D["除了数量，还要填<br/>实际重量（kg）"]
  B -->|普通件| E["整数数量"]
  C --> F(["余额以公斤计"])
  D --> F
```

鸡胸肉和鸡胸肉片**按公斤**管理（基本单位 `KG`）：

- 收货时，*数量*带小数：`85.4`。
- 拣货时，任务会写明多少公斤（例如 `10.5`），你在*数量*里填电子秤称出的重量。
- 盘点时，*盘点数量*以公斤计。

有些商品按件卖，但每件重量不同（按块卖的奶酪、包装好的切肉），你的仓库可以给这个商品开启**称重商品**：这样收货和拣货时，就要填可选步骤*实际重量（kg），称重商品填写*（其他商品跳过即可）。

| 电脑端拣货 | 手机端拣货 |
|---|---|
| ![冷库的拣货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-surtir.png?raw=true) | ![手机端拣货，冰川主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-surtir.png?raw=true) |

---

## 10. 按 FEFO 和品类最短剩余效期拣货

基础流程图：[标准版的拣货](estandar.md#75-拣货)。不同的是哪个批次出库：

```mermaid
flowchart LR
  A(["分配库存"]) --> B{"剩余效期不少于<br/>该品类的最低要求吗？"}
  B -->|否：乳制品 5 天、鲜肉 3 天、<br/>冷冻品 30 天| C["不分配：<br/>看下一个批次"]
  C --> B
  B -->|是| D(["最先到期的"])
  C -.->|没有别的批次| E(["订单缺货：<br/>由主管决定"])
```

拣货方法和[标准版](estandar.md#75-拣货)一样。不同的是哪个批次出库：

- 永远是**最先到期**的。
- 如果批次的剩余效期低于该品类的最低要求（乳制品 5 天、鲜肉 3 天、冷冻品 30 天），就不出库。场景里有一批牛奶 3 天后到期，**不会被分配**：系统会取下一个批次。

示例订单（Lomas 门店和 Sur 工业厨房）在同一个波次里有牛奶、酸奶、按公斤的鸡胸肉和蔬菜。系统建议箱型时，不会把冷冻品和冷藏品放在一起。

---

## 11. 过期损耗

```mermaid
flowchart TD
  A(["不能再出库的批次"]) --> B{"真的到期了吗？"}
  B -->|没有，是日期录错了| C(["inventory.lot_update：<br/>这是更正，不是损耗"])
  B -->|是| D["inventory.adjust：shrinkage、<br/>CADUCIDAD、负的 delta"]
  D --> E["试运行，再执行"]
  E --> F{"超过阈值吗？"}
  F -->|是| G["等待审批"]
  F -->|否| H(["损耗已登记"])
  G --> H
```

不能再出库的货，按**损耗**核销，而不是当成差错。

1. 主管在**库存**里找到这笔余额（示例是 `F1-01-01-01` 里批次 `LECHE-ANT` 的牛奶，48 件）。
2. 进入**命令 → inventory.adjust** 并填写：仓库 `CFR`、库位、SKU、批次、**delta** `-48`、**category** `shrinkage`（损耗）、**reasonCode** `CADUCIDAD`，备注“3 天后到期；客户要求至少剩 5 天”。
3. 点**试运行（不保存）**，检查后点**执行**。如果超过阈值，就要等待审批。

> [!IMPORTANT]
> 损耗是真实的损失：会显示在**指标 → 按类型统计的调整**里。如果牛奶没有过期，只是效期录错了，那就不是损耗：用 `inventory.lot_update` 更正日期（见[标准版第 13 节](estandar.md#13-更正差错别让它变成缺货)）。

---

## 12. 在没有信号的冷库里工作

基础流程图：[标准版的无网络流程](estandar.md#122-没有网络以及同步冲突)。在冷库里：

```mermaid
flowchart LR
  A(["有信号时：领取任务"]) --> B["进入冷库"]
  B --> C["拣货或盘点：先保存"]
  C --> D["出来：自动发送"]
  D --> E(["那朵云清空"])
  B -.->|事先没有领取任务| X["没有信号就没有新任务"]
```

冷库里的 Wi-Fi 经常不通。终端会用已保存的任务继续工作（见[标准版 12.2](estandar.md#122-没有网络以及同步冲突)）：

1. 进冷库**之前**（有信号时）先领取任务。
2. 在里面照常拣货或盘点；会看到*没有信号：已保存，恢复网络后会自动发送。*
3. 出来后，上方的那朵云会自动清空。

| 电脑端盘点 | 手机端盘点 |
|---|---|
| ![冷库的盘点](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-contar.png?raw=true) | ![手机端盘点，冰川主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true) |

---

## 13. 冷库特有的异常

| 发生了什么 | 提示或迹象 | 你该怎么做 |
|---|---|---|
| 冷藏品高于 4 °C | *……到货温度 9 °C，超出 0 至 4 °C 的范围。不能收货……* | 月台拒收，`temperature`。 |
| 冷冻品高于 -15 °C | 进入隔离（`C-CUA`） | 质检查看有没有冰晶，再判定。 |
| 冷冻品放到冷藏库（或反过来） | *……是冷冻品，而库位……是冷藏库位。* | 上架到对应的冷库。 |
| 一个位置有两个批次 | *库位……不允许批次混放。* | 换一个空位。 |
| 批次剩余效期达不到客户要求 | 不分配；取别的批次 | 如果没有别的批次，订单就会缺货，由主管决定。 |
| 冷库里有过期商品 | — | 用 `inventory.adjust` 做损耗，`shrinkage`，`CADUCIDAD`。 |
| 某个冷库故障 | — | 在**盘点与管控 → 冻结**里按**库位**冻结每个受影响的位置，等质检查看。 |
| 公斤数录错了 | — | 用 `movement.correct` 更正（是人为差错，不是损耗）。 |

> [!NOTE]
> 目前系统还不能读取冷库的温度传感器，也不能一次冻结整个库区；待办事项见 `docs/procesos/nichos.md`。

---

## 14. 是怎样配置的（方便你照做）

| 规则 | 设置 | 级别 | 值 |
|---|---|---|---|
| 周转 | `outbound.allocation_strategy` | 仓库 CFR | `FEFO` |
| 上架到空位 | `inbound.putaway_strategy` | 仓库 CFR | `empty_location` |
| 按品类分库区 | `inbound.putaway_zone_codes` | 品类 | 冷藏品 `REF`、冷冻品 `CON` |
| 冷藏品温度范围 | `inbound.temperature_range_c` | CFR-REFRIG | 0 至 4 |
| 冷藏品超温处理 | `inbound.temperature_out_of_range_action` | CFR-REFRIG | `reject` |
| 冷冻品温度范围 | `inbound.temperature_range_c` | CFR-CONG | -30 至 -15 |
| 冷冻品超温处理 | `inbound.temperature_out_of_range_action` | CFR-CONG | `quarantine` |
| 最短剩余效期 | `outbound.min_remaining_shelf_life_days` | 乳制品 / 鲜肉 / 冷冻品 | 5 / 3 / 30 |
| 主题 | `ui.theme` | 仓库 CFR | 冰川，“Cumbre Fría” |

这些位置是按范围批量生成的单托盘位，带温度类别，不允许商品或批次混放。这里用得上的自定义规则（见[自定义规则手册](../../../manual-reglas-propias.md)）：“冷藏品必须量温度”和“同一库位不混放两个类别”（生食和熟食）。

---

## 15. 请 AI 按你的冷库改编

```text
我把 almacen-abierto 的标准版手册和冷库手册发给你。请按我的仓库
来改编：冰淇淋代工厂，有一个 -25 °C 的冷库、一条速冻隧道
和一个冷藏月台。我的商品：10 L 桶装香草冰淇淋、
24 支装冰棍、12 支装巧克力甜筒。
只能用手册里的按钮和提示信息。请把温度范围和最短剩余效期
改成适合冰淇淋的数值，最后列出我需要建立的设置和
自定义规则，并一步一步说明。
```

其他内容请看[标准手册](estandar.md)。
