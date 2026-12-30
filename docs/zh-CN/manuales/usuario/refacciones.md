<!-- fuente: docs/manuales/usuario/refacciones.md 6bef6700d530 -->
# 用户手册 · 汽配（El Pistón）

[Español](../../../manuales/usuario/refacciones.md) · [English](../../../en/manuales/usuario/refacciones.md) · **简体中文** · [日本語](../../../ja/manuales/usuario/refacciones.md) · [Português](../../../pt-BR/manuales/usuario/refacciones.md) · [Deutsch](../../../de/manuales/usuario/refacciones.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

本手册介绍 almacen-abierto 怎样适配**汽车配件经销商**：大量小零件、轮胎、蓄电池（危险品），以及修理厂退回的旧件。只说明与标准版相比**改变或增加**的内容；其他的请看[标准手册](estandar.md)。

> [!NOTE]
> **El Pistón** 是虚构品牌。示例仓库是 **REF · 汽配经销商（演示）**，使用**修理厂**主题（钢灰配警示黄，窄体字，页面紧凑，在扫码枪上读得快）。用 `pnpm seed:nicho refacciones` 载入。商品是真实的（LTH 蓄电池、NGK 火花塞、Nissan 刹车片、FRAM 滤清器、米其林轮胎）；条码是演示内部用的（以 29 开头）。

---

## 目录

1. [界面是什么样子](#1-界面是什么样子)
2. [与标准版有什么不同](#2-与标准版有什么不同)
3. [示例商品](#3-示例商品)
4. [仓库](#4-仓库)
5. [经销商仓库的一天](#5-经销商仓库的一天)
6. [收货：批次就是生产日期](#6-收货批次就是生产日期)
7. [蓄电池：只能放在腐蚀品区](#7-蓄电池只能放在腐蚀品区)
8. [缺货时的拣货与发运](#8-缺货时的拣货与发运)
9. [旧件回收：接收并退给厂家](#9-旧件回收接收并退给厂家)
10. [汽配特有的异常](#10-汽配特有的异常)
11. [是怎样配置的（方便你照做）](#11-是怎样配置的方便你照做)

---

## 1. 界面是什么样子

| 登录 | 现场菜单 |
|---|---|
| ![带 El Pistón 品牌的登录页面](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/login.png?raw=true) | ![使用修理厂主题的现场菜单](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-menu.png?raw=true) |

| 手机：菜单 | 手机：拣货 |
|---|---|
| ![手机端菜单，修理厂主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/menu-celular.png?raw=true) | ![手机端拣货，修理厂主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

示例用户：`ref_operador`、`ref_supervisor` 和 `ref_calidad`。

---

## 2. 与标准版有什么不同

| 主题 | 标准版 | 汽配 |
|---|---|---|
| 批次 | 看商品。 | **所有商品**都按批次管理：批次就是**生产日期**（轮胎则是 DOT 码里的周和年）。 |
| 周转 | FIFO。 | **按生产日期 FIFO**：蓄电池放久了会掉电，轮胎不用也会老化。 |
| 危险品 | 看设置。 | 蓄电池（第 8 类，腐蚀品）只能放在**允许存放危险品**的库位，并远离易燃品和气雾剂。 |
| 容量 | 看设置。 | 轮胎货架：**每个位置 8 条**；蓄电池货架：**每个位置 300 kg**。 |
| 拣货缺货 | 按缺货决策处理。 | 不耽误订单：有多少发多少（**部分发运**）。 |
| 退货 | 客户 RMA。 | 另外，修理厂会退回**旧件**（旧蓄电池），再退给厂家。 |

---

## 3. 示例商品

| SKU | 商品 | 规格 | 要注意什么 |
|---|---|---|---|
| REF-LTH-24F-710 | LTH 蓄电池 L-24F-710 AGM 12 V 70 Ah | 单件，16.77 kg，27.8 × 17.4 × 21.9 cm | 第 8 类（腐蚀品）。 |
| REF-LTH-47-660 | LTH 蓄电池 L-47(LN2)-660 AGM 12 V 60 Ah | 单件，17.35 kg | 第 8 类。 |
| REF-LTH-24R-530 | LTH 蓄电池 L-24R-530 | 单件，17.37 kg | 第 8 类。 |
| REF-NGK-BKR6E11 | NGK 火花塞 BKR6E-11 | 单件，46 g | 小零件。 |
| REF-NGK-IZFR6B | NGK 铱金火花塞 IZFR6B | 单件，49 g | 小零件。 |
| REF-NIS-410602581R | Nissan 前刹车片 410602581R | 一套，1.26 kg | 小零件。 |
| REF-NIS-41060ZC025 | Nissan 盘式刹车片套装 41060ZC025 | 一套，2.22 kg | 小零件。 |
| REF-FRAM-PH3593A | FRAM 机油滤清器 Extra Guard PH3593A | 单件 | 小零件。 |
| REF-MICH-2055516-P4 | 米其林 Primacy 4 205/55 R16 91W | 单件，直径 63.2 cm × 20.5 cm | 批次 = DOT 码。 |
| REF-CASCO-ACUM | 旧蓄电池（旧件回收） | 单件，参考重量 16 kg | 要退回厂家的旧件。 |

---

## 4. 仓库

```mermaid
flowchart LR
  REC["REC-01<br/>月台"] --> CHI["CHI：A-..<br/>层架上的小零件"]
  REC --> LLA["LLA：L-..<br/>轮胎货架，每个位置 8 条"]
  REC --> BAT["BAT：B-..<br/>蓄电池，可存第 8 类<br/>每个位置 300 kg"]
  TALLER["修理厂退回旧件"] --> CAS["CASCOS-01<br/>地面，可存第 8 类"]
  CAS -->|退供应商| EMB["EMB-01"]
  CHI --> PREP["PREP-01"]
  LLA --> PREP
  BAT --> PREP
  PREP --> EMB
```

![汽配经销商的库位](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

---

## 5. 经销商仓库的一天

1. 批发商带着到货通知送来货：火花塞、刹车片、滤清器、轮胎和蓄电池。
2. 按生产批次收货，每个品类上架到自己的库区。有人想把蓄电池放到小零件区，系统拒绝了。
3. 收到 Norte 修理厂、Sur 修理厂和 Centro 车队的订单。
4. 拣货时，刹车片不在货位上：上报缺货，订单部分发运。
5. 买了蓄电池的修理厂把旧的退回来；收下后再退给厂家，换取贷项凭证。
6. 盘点轮胎和蓄电池（价值高）。

---

## 6. 收货：批次就是生产日期

基础流程图：[标准版的收货](estandar.md#71-收货)。不同之处：

```mermaid
flowchart LR
  A(["收货中的一行"]) --> B{"是什么商品？"}
  B -->|轮胎| C["批次：DOT 码的周和年"]
  B -->|其他| D["批次：生产日期"]
  C --> E["效期：不询问"]
  D --> E
  E --> F(["已收货"])
  A -.->|没有批次| X["按批次管理：<br/>请录入批次"]
```

用[标准版](estandar.md#71-收货)的**收货**：

- *批次*：必填。填标签上的生产日期（示例中 2026 年 11 月 19 日写作 `F20261119`）。轮胎填胎侧 DOT 码末尾的四位数字（周和年：`4726` 就是 2026 年第 47 周）。演示的到货通知里用的是 `DOT126`，这只是示例批次，不按这个格式。
- *效期*：不适用，这一步不会出现（只有断网时才会显示，这时点**跳过**）。

| 电脑 | 手机 |
|---|---|
| ![汽配经销商的收货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-recibir.png?raw=true) | ![手机端收货，修理厂主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-recibir.png?raw=true) |

---

## 7. 蓄电池：只能放在腐蚀品区

```mermaid
flowchart TD
  A(["蓄电池的目的地"]) --> B{"这个库位允许<br/>存放危险品吗？"}
  B -->|否| X1["红色提示：属于第 8 类，<br/>而库位不允许"]
  B -->|是| C{"承重够吗？"}
  C -->|否| X2["会超过 300 kg"]
  C -->|是| D{"库位里有第 3 类<br/>或 2.1 类吗？"}
  D -->|有| X3["不相容：分开存放"]
  D -->|没有| E(["已上架到 B-…"])
  X1 --> A
  X2 --> A
  X3 --> A
```

蓄电池里有酸液（第 8 类）。只能放在标为**允许存放危险品**的库位（`B-…` 和 `CASCOS-01`）。

场景里的例子：叉车司机想把它放到小零件区，“因为电池区没位置了”：

- 他扫描 `A-01-01-01`，并填写原因。
- 出现红字：*REF-LTH-24F-710 是危险品（第 8 类），而库位 A-01-01-01 没有标为允许存放危险品。*
- 请放到 `B-…` 里建议的库位；如果真的没位置，就告诉主管。

这个库区的其他提示：

- *库位 B-01-01-01 承重不够：放上去会有 301.86 kg，上限是 300 kg。*（能放 17 块 16.77 kg 的蓄电池，第 18 块就放不下了。）
- 如果收到易燃的添加剂（第 3 类）或气雾剂（2.1 类）：*……（第 8 类）与……（第 3 类）不相容，后者已在……*。隔离存放表已经预先载入。

> [!WARNING]
> 漏液的蓄电池按**商品破损**处理：不戴手套不要搬动，也不要放在普通货架上。

---

## 8. 缺货时的拣货与发运

基础流程图：[标准版的拣货](estandar.md#75-拣货)。缺货时的不同之处：

```mermaid
flowchart TD
  A(["任务带最早的批次"]) --> B{"货在货位上吗？"}
  B -->|在| C(["照常拣货"])
  B -->|不在| D["上报缺货：0"]
  D --> E{"有别的库位吗？"}
  E -->|有| F(["重新分配"])
  E -->|没有| G["该行缺货，并盘点货位"]
  G --> H{"约定了可以部分发运吗？"}
  H -->|是| I(["shipment.ship 加 allowPartial"])
  H -->|否| J(["订单等待：还不完整"])
```

用[标准版](estandar.md#75-拣货)的**拣货**来做。任务带的是最早的批次（按生产日期 FIFO）。

场景里的例子：刹车片不在货位上。

1. 在任务里点**上报缺货**。
2. *你在 A-… 找到几件？*：`0`。
3. 系统会找别的库位；如果没有，这一行就缺货，并要求盘点那个货位。

订单会停在**拣货中**（不完整），所以**订单**页面里不会出现**发运**按钮。主管从**命令 → shipment.ship** 发运现有的货：填写订单，并开启 **allowPartial**。否则会出现*订单……还不完整。如果双方已约定，请使用“部分发运”。*

| 电脑 | 手机 |
|---|---|
| ![汽配经销商的拣货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-surtir.png?raw=true) | ![手机端拣货，修理厂主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

---

## 9. 旧件回收：接收并退给厂家

```mermaid
flowchart LR
  A(["旧件盲收"]) --> B["上架到 CASCOS-01"]
  B --> C["主管：rtv.create"]
  C --> D["作业员：rtv.pick 到 EMB-01"]
  D --> E(["主管：发运<br/>退供应商单"])
```

1. 用**收货**，不带通知也不带订单（两步都点**跳过**：这是盲收）：商品 `REF-CASCO-ACUM` 和数量。
2. 用**上架**放到 `CASCOS-01`（地面，可存放腐蚀品）。
3. 主管在**命令 → rtv.create** 里新建退给厂家的单（供应商、原因“退回旧件换取贷项”、明细行）。
4. 作业员用 `rtv.pick` 拣货（库位、商品、数量，备货位 `EMB-01`）。
5. 主管在**退货 → 退供应商 → 发运**里发运。

---

## 10. 汽配特有的异常

| 发生了什么 | 提示或迹象 | 你该怎么做 |
|---|---|---|
| 蓄电池放在不允许的库区 | *……是危险品（第 8 类），而库位……没有标为允许……* | 放到 `B-…`。 |
| 位置超重 | *库位……承重不够：放上去会有……，上限是 300 kg。* | 换一个位置。 |
| 轮胎货架满了 | *库位……容量不够：已占 8 个单位中的 8 个……* | 换一个位置。 |
| 腐蚀品挨着易燃品 | *……与……不相容* | 分开存放。 |
| 拣货时缺货 | — | **上报缺货**；部分发运。 |
| 没有录入批次 | *……按批次管理：请录入批次。* | 录入生产日期。 |
| 蓄电池漏液 | — | **商品破损**；穿戴防护用品处理。 |

---

## 11. 是怎样配置的（方便你照做）

| 规则 | 设置或数据 | 级别 | 值 |
|---|---|---|---|
| 周转 | `outbound.allocation_strategy` | 仓库 REF | `FIFO` |
| 危险品放在允许的库位 | `location.hazmat_requires_approved_location` | 仓库 REF | `true` |
| 按品类分库区 | `inbound.putaway_zone_codes` | 品类 | 小零件 `CHI`、轮胎 `LLA`、蓄电池和旧件 `BAT` |
| 隔离存放 | 不相容表 | 组织 | 8 与 3、8 与 2.1：按库位 |
| 容量 | 库位 | LLA / BAT | 每个位置 8 个单位 / 300 kg，且允许存放危险品 |
| 主题 | `ui.theme` | 仓库 REF | 修理厂，“El Pistón” |

“重物放低层”这条规则（蓄电池和轮胎放在低层），可以用[自定义规则手册](../../../manual-reglas-propias.md)里的模板**重物放低层**，里面有一个完整的汽配例子。

其他内容请看[标准手册](estandar.md)。
