<!-- fuente: docs/manuales/usuario/farmacia.md 5d5775c0d535 -->
# 用户手册 · 医药（Botica Alameda）

[Español](../../../manuales/usuario/farmacia.md) · [English](../../../en/manuales/usuario/farmacia.md) · **简体中文** · [日本語](../../../ja/manuales/usuario/farmacia.md) · [Português](../../../pt-BR/manuales/usuario/farmacia.md) · [Deutsch](../../../de/manuales/usuario/farmacia.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

## 一屏速览

- **这是什么：** 在医药配送中心（以“Botica Alameda”为例）怎样使用 almacen-abierto。只讲和标准手册不同的地方，例如隔离与质量放行、管控药品、批次召回，以及带最短剩余效期的 FEFO。
- **直接跳到：** [2. 有什么不同](#2-与标准版有什么不同) · [7. 隔离](#7-隔离与质量放行) · [9. 批次召回](#9-批次召回药监警示) · [12. 异常处理](#12-医药特有的异常)

本手册介绍 almacen-abierto 怎样适配**医药配送中心**，只说明与标准版相比**改变或增加**的内容；登录、现场页面、拣货、包装、装车和更正差错，请看[标准手册](estandar.md)。

> [!NOTE]
> **Botica Alameda** 是虚构品牌。示例仓库是 **FAR · 医药配送中心（演示）**，使用**药房**主题（药房绿，配赤陶色点缀和人文风格字体）。用 `pnpm seed:nicho farmacia` 载入。商品是真实的，规格按来源公布的内容填写（见[示例商品](#3-示例商品)）；条码是演示内部用的（以 29 开头），不是厂家的 EAN 码。

---

## 目录

1. [界面是什么样子](#1-界面是什么样子)
2. [与标准版有什么不同](#2-与标准版有什么不同)
3. [示例商品](#3-示例商品)
4. [仓库：库区与品类](#4-仓库库区与品类)
5. [配送中心的一天](#5-配送中心的一天)
6. [药品和冷链收货](#6-药品和冷链收货)
7. [隔离与质量放行](#7-隔离与质量放行)
8. [管控药品进专用笼](#8-管控药品进专用笼)
9. [批次召回（药监警示）](#9-批次召回药监警示)
10. [按 FEFO 和最短剩余效期拣货](#10-按-fefo-和最短剩余效期拣货)
11. [管控药品盘点](#11-管控药品盘点)
12. [医药特有的异常](#12-医药特有的异常)
13. [是怎样配置的（方便你照做）](#13-是怎样配置的方便你照做)
14. [请 AI 按你的药房改编](#14-请-ai-按你的药房改编)

---

## 1. 界面是什么样子

同一套系统，换了品牌和颜色。按钮和步骤与标准版相同。

| 登录 | 现场菜单 |
|---|---|
| ![带 Botica Alameda 品牌的登录页面](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/login.png?raw=true) | ![使用药房主题的现场菜单](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-menu.png?raw=true) |

| 手机：菜单 | 手机：收货 |
|---|---|
| ![手机端菜单，药房主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/menu-celular.png?raw=true) | ![手机端收货，药房主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

示例用户：`far_operador`（现场作业）、`far_supervisor`（主管）和 `far_calidad`（药品质量负责人；在演示里用的是主管角色）。

---

## 2. 与标准版有什么不同

| 主题 | 标准版 | 医药 |
|---|---|---|
| 收货时 | 收到的货直接去上架。 | **所有货**先进入**隔离**，直到药品质量负责人放行。 |
| 收货时的剩余效期 | 没有最低要求。 | 剩余效期**不足 180 天**的批次不收。 |
| 温度 | 只有商品要求时才量。 | 胰岛素（冷链）收货时温度须为 **2 至 8 °C**；超出范围，在月台**拒收**。 |
| 存放位置 | 系统建议哪里就放哪里。 | 每个品类有自己的库区：普通区（15 至 25 °C）、冷链区、**管控药品专用笼**。每个库区都有自己的隔离位。 |
| 混放 | 看库位设置。 | **每个货位只放一种商品**（避免弄混规格）；同一商品的不同批次可以混放。 |
| 拣货时的周转 | 系统自带的是 FIFO。 | **FEFO**（先到期先出）。 |
| 拣货时的最短剩余效期 | 没有最低要求。 | 剩余效期**不足 90 天**的货，不发给药店。 |
| 批次召回 | 可选。 | 日常工作：几分钟内就能冻结一个批次，不再拣货。 |
| 谁来放行 | 主管。 | **药品质量负责人**，绝不能是收货的人。 |

---

## 3. 示例商品

| SKU | 商品 | 规格 | 仓库里要注意什么 |
|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra 对乙酰氨基酚 500 mg | 每盒 20 片 | 批次和效期。 |
| FAR-ASPIRINA-500-40 | 阿司匹林 500 mg | 每盒 40 片 | 批次和效期。 |
| FAR-AMOXIL-500-12 | Amoxil 阿莫西林 500 mg | 每盒 12 粒胶囊 | 抗生素（处方药）。 |
| FAR-OMEPRAZOL-20-14 | Avivia 奥美拉唑 20 mg | 每盒 14 粒胶囊 | 批次和效期。 |
| FAR-METFORMINA-850-30 | Alpharma 二甲双胍 850 mg | 每盒 30 片 | 批次和效期。 |
| FAR-RIVOTRIL-2-30 | Rivotril（罗氏）氯硝西泮 2 mg | 每盒 30 片 | **管控药品**：只能放在专用笼里。 |
| FAR-HUMULIN-N-10ML | Humulin N（礼来）胰岛素 100 UI/ml | 10 ml 西林瓶（1,000 UI），每盒 1 瓶 | **冷链** 2 至 8 °C，不可冷冻。 |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen 100 UI/ml | 每盒 5 支 3 ml 注射笔 | **冷链** 2 至 8 °C。 |
| FAR-ELECTROLIT-MAR-625 | Electrolit（Pisa）百香果味 | 625 ml 瓶装 | 示例中有批次收到药监警示。 |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak 注射器 3 ml，针头 22G × 32 mm | 每包 5 支 | 无菌医疗器械：管理批次和灭菌效期。 |

每个商品的来源见 `docs/procesos/nichos.md` 第 4.2 节。

---

## 4. 仓库：库区与品类

```mermaid
flowchart LR
  REC["REC-01<br/>月台"] --> CUA["CUA-01 / CUA-02<br/>常温隔离"]
  REC --> RCUA["R-CUA<br/>冷链隔离"]
  REC --> KCUA["K-CUA<br/>管控药品隔离"]
  CUA -->|已放行| GEN["GEN：A-.. 和 B-..<br/>普通区 15 至 25 °C"]
  RCUA -->|已放行| RED["RED：R-..<br/>冷链区 2 至 8 °C"]
  KCUA -->|已放行| CTRL["CTRL：K-..<br/>管控药品专用笼"]
  GEN --> PREP["PREP-01<br/>备货区"]
  RED --> PREP
  CTRL --> PREP
  PREP --> EMB["EMB-01<br/>发运"]
```

| 库区 | 库位 | 规则 |
|---|---|---|
| 月台（AND） | REC-01 | 收货。 |
| 隔离区（CUA） | CUA-01、CUA-02 | 常温商品的隔离位。 |
| 普通区（GEN） | A-01-01-01 … B-0n-03-02 | 15 至 25 °C，每个货位只放一种商品。 |
| 冷链区（RED） | R-01-01-01 … 和 R-CUA | 冷藏；它的隔离位也是冷藏的。 |
| 管控药品专用笼（CTRL） | K-01-01-01 … 和 K-CUA | 只放管控药品；它的隔离位也受管控。 |
| 备货与发运（SAL） | PREP-01、EMB-01 | 出库。 |
| 退货与拒收（DEV） | DEV-01 | 药店退货。 |

**品类**（商品分类）有自己的规则，并继承上级品类的规则：

```mermaid
flowchart TD
  MED["FAR-MED · 药品"] --> RF["FAR-REDFRIA · 冷链 2 至 8 °C"]
  MED --> CT["FAR-CTRL · 管控药品"]
  DISP["FAR-DISP · 医疗器械"]
```

![医药配送中心的库位](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

---

## 5. 配送中心的一天

```mermaid
sequenceDiagram
  participant L as 药厂
  participant O as 作业员（far_operador）
  participant C as 质检（far_calidad）
  participant S as 主管（far_supervisor）
  L->>O: 带 ASN 到货（每行有批次和效期）
  O->>O: 收货：胰岛素要量温度
  O-->>L: 拒收 11 °C 的胰岛素和只剩 60 天的阿莫西林
  O->>O: 上架到各自的隔离位（常温、冷链或专用笼）
  C->>C: 核对证书并放行（检验）
  O->>O: 把放行的货上架到 GEN、RED 或 CTRL
  C->>C: 药监警示：冻结 Electrolit 的批次
  S->>S: Centro 和 Norte 药店的订单，FEFO 波次
  O->>O: 拣货，按药店包装，发运
  S->>O: 管控药品和胰岛素的循环盘点
```

---

## 6. 药品和冷链收货

基础流程图：[标准版的收货](estandar.md#71-收货)。医药的不同之处：

```mermaid
flowchart TD
  A(["收货中的一行"]) --> B["批次和效期：必填"]
  B --> C{"是胰岛素或其他<br/>冷链商品吗？"}
  C -->|是| D["温度 °C 必填"]
  C -->|否| E
  D --> D1{"在 2 至 8 °C 之间吗？"}
  D1 -->|否| X1["不收：月台拒收，<br/>原因 temperature，6.1"]
  D1 -->|是| E{"剩余效期有 180 天以上吗？"}
  E -->|否| X2["不收：月台拒收，<br/>原因 short_shelf_life，6.2"]
  E -->|是| F["已完成：进入隔离，<br/>带检验单 INS-…"]
  F --> G(["上架到对应隔离位的任务：<br/>CUA、R-CUA 或 K-CUA"])
```

用[标准版](estandar.md#71-收货)的**收货**卡片来收，有这些不同：

1. 所有商品都必须填**批次**和**效期**。没填的话：*FAR-TEMPRA-500-20 按批次管理：请录入批次。*
2. 收 **FAR-HUMULIN-N-10ML** 和 **FAR-HUMULIN-N-PEN** 时，用探针温度计量保温箱的温度，或读取车上的记录仪，填到*温度 °C*。没填的话：*FAR-HUMULIN-N-PEN 必须录入温度（范围 2 至 8 °C）。*
3. 每行完成后出现**已完成。**：这一行已**进入隔离**，带有检验单号（INS-…），并生成上架到对应隔离位的任务。

| 电脑 | 手机 |
|---|---|
| ![医药配送中心的收货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-recibir.png?raw=true) | ![手机端收货，药房主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

### 6.1 胰岛素温度超出范围

场景里的真实例子：第二批注射笔到货时是 **11 °C**（车上的记录仪显示有 3 小时超出范围）。

1. 录入温度 `11`。
2. 出现红字：*FAR-HUMULIN-N-PEN 到货温度 11 °C，超出 2 至 8 °C 的范围。不能收货：请登记为月台拒收（receipt.refuse）。*
3. 一直点**返回**回到菜单，打开**月台拒收**。
4. 商品 `FAR-HUMULIN-N-PEN`，数量 `5`，原因 `temperature`，备注“到货时 11 °C；车上的记录仪显示有 3 小时超出范围”。
5. **已完成。** 这次拒收会出现在**收货管理 → 差异**里，显示为*月台拒收*，用于向药厂索赔。

> [!WARNING]
> 不要“先冰一下再收”。胰岛素离开 2 至 8 °C 几个小时，就算看起来没问题，也可能失去效力。拒收是在保护患者。

### 6.2 剩余效期太短

一批阿莫西林到货时只剩 **60 天**，而收货最低要求是 180 天：

- 出现：*FAR-AMOXIL-500-12 批次 AMOX1C 还有 60 天到期，收货最低要求是 180 天。不能收货：请登记为月台拒收（receipt.refuse）。*
- 以原因 `short_shelf_life` 拒收，备注“还有 60 天到期”。

整车收完后，和标准版一样点**关闭收货单**。

---

## 7. 隔离与质量放行

基础流程图：[标准版的检验判定](estandar.md#101-用扫码枪判定检验结果)。不同之处：

```mermaid
flowchart LR
  A(["隔离中"]) --> B["药品质量负责人核对<br/>证书和文件"]
  B --> C{"检验结论"}
  C -->|approved| D(["上架到 GEN、RED 或 CTRL 的任务"])
  C -->|rejected 或 partial| E(["破损，或退给药厂"])
  O["现场作业员"] -.->|想要判定| X["没有权限：收货的人<br/>不能放行"]
```

收到的货全部留在隔离区。作业员把它上架到对应的隔离位（系统会给建议）：Tempra 到 `CUA-01`，胰岛素到 `R-CUA`，Rivotril 到 `K-CUA`。

之后，药品质量负责人核对该批次的检验报告和文件，然后放行：

**用扫码枪**（**检验**卡片）：

1. *扫描检验单（INS-…）*。
2. *检验结论*：一切正常就选 `approved`。
3. *原因/备注*：例如“已核对检验报告”。
4. **已完成。** 系统会生成任务，把放行的货上架到它的库区（GEN、RED 或 CTRL）。

**在电脑上**：**收货管理 → 待处理的质量检验 → 合格**，或者像[标准版](estandar.md#10-质量与检验)那样选**不合格** / **部分合格**。

![配送中心的收货管理，有待处理的检验](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true)

> [!IMPORTANT]
> “现场作业”角色不能判定检验结果：这样收货的人永远不会放行自己收的货。建议在**角色与权限**里建一个**药品质量负责人**角色（复制主管角色，只留查看、检验、冻结和解冻），免得给质检过多的权限。

---

## 8. 管控药品进专用笼

```mermaid
flowchart LR
  A(["移动、上架、收货或<br/>补货一件管控药品"]) --> B{"目的地是<br/>管控库位吗？"}
  B -->|是：K-… 或 K-CUA| C(["执行"])
  B -->|否| D["红色提示：只能放在<br/>管控库位"]
  D --> E(["什么都没有移动：放回<br/>专用笼并通知主管"])
  C -.->|双重扫码的自定义规则| F["扫码枪要求再扫一次"]
```

FAR-RIVOTRIL-2-30 是**管控药品**：只能放在标为管控的库位（专用笼 `K-…` 和它的隔离位 `K-CUA`）。收货、上架、移库、补货和码盘时，系统都会拦住。

场景里的例子：有人想用**移库**把一盒药从专用笼移到普通货架：

- 出现红字：*FAR-RIVOTRIL-2-30 是管控品：只能存放在管控库位，而 A-01-01-01 不是。*
- 什么都没有移动。把那盒药放回专用笼，并告诉主管。

> [!TIP]
> 如果你的仓库希望拣管控药品时**再扫一次**，可以做成自定义规则（模板**管控品拣货时双重扫码**）；扫码枪会在屏幕上要求这项额外信息。见[自定义规则手册](../../../manual-reglas-propias.md)里的医药例子。

---

## 9. 批次召回（药监警示）

```mermaid
flowchart TD
  A(["药监警示"]) --> B["质检：冻结 → 批次 → 冻结"]
  B --> C["该批次不再分配给订单；<br/>改拣另一个批次"]
  C --> D{"警示的结果"}
  D -->|排除| E{"由另一个人解冻吗？"}
  E -->|是| F(["已解冻，写明原因"])
  E -->|否| X["不允许"]
  D -->|销毁| G(["销毁，留有证据<br/>并经审批"])
```

场景用的是一个真实案例：Invima（哥伦比亚药监机构）的 368-2024 号警示通报，百香果味 Electrolit 625 ml 的 **M24J477** 批次有 12,000 瓶被盗；经销商必须停止分销。示例里被冻结的批次是 `M24J4771`（末尾加了当天的编号）。

1. 质检进入**盘点与管控 → 冻结**。
2. 类型选**批次**，SKU `FAR-ELECTROLIT-MAR-625`，批次 `M24J4771`。
3. 原因：“药监警示：该批次被报告为失窃”。
4. 点**冻结**。

从这一刻起，这个批次**不会分配**给任何订单：系统会改拣 Electrolit 的另一个批次，哪怕它更晚到期。被冻结的批次仍在原库位，在**库存**里显示为已冻结。

![医药配送中心的冻结](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/control.png?raw=true)

要放开它（例如警示被排除），点**解冻**并填写原因；必须由冻结人以外的另一个人来做。如果这个批次要销毁，就到**退货 → 销毁**里做，须留证据并经审批。

---

## 10. 按 FEFO 和最短剩余效期拣货

基础流程图：[标准版的拣货](estandar.md#75-拣货)。不同的是任务带哪个批次：

```mermaid
flowchart LR
  A(["分配订单库存"]) --> B["未冻结的批次"]
  B --> C{"还剩 90 天以上吗？"}
  C -->|否| D["不分配给药店"]
  C -->|是| E["最先到期的：FEFO"]
  E --> F(["带该批次的任务"])
  F -.->|你扫了另一个批次| G["符合周转规则<br/>才接受"]
```

拣货方法和[标准版](estandar.md#75-拣货)一样。不同的是给你哪个批次：

- 任务总是带着**最先到期的批次**（FEFO）。请扫这个批次：如果扫了别的，只有符合周转规则时系统才接受。
- 剩余效期不足 **90 天**的批次，不会分配给药店。
- **已冻结**的批次永远不会出现在任务里。

示例订单（Centro 药店和 Norte 药店）在同一个波次里有 Electrolit、胰岛素、Rivotril 和 Tempra。每家药店装一个容器，然后发运。

| 电脑 | 手机 |
|---|---|
| ![医药配送中心的拣货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-surtir.png?raw=true) | ![手机端拣货，药房主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true) |

> [!NOTE]
> 胰岛素从冷链区拣出，装进单独的保温箱：系统建议箱型时，不会把冷藏品和常温品放在一起。

---

## 11. 管控药品盘点

基础流程图：[标准版的盘点](estandar.md#77-盘点)。出现差异时的不同之处：

```mermaid
flowchart LR
  A(["管控药品有差异"]) --> B["驳回并要求复盘"]
  B --> C["查看该批次的流水"]
  C --> D{"是什么原因？"}
  D -->|录入差错| E(["movement.correct"])
  D -->|真实损失| F(["调整，附记录<br/>并经审批"])
```

管控药品和胰岛素要经常盘点（循环盘点）。用[标准版](estandar.md#77-盘点)的**盘点**卡片来做。

| 电脑 | 手机 |
|---|---|
| ![医药配送中心的盘点](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-contar.png?raw=true) | ![手机端盘点，药房主题](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-contar.png?raw=true) |

> [!WARNING]
> 管控药品出现差异，**没有查清之前不要调整**。在**待审批的差异**里点**驳回**并要求复盘；查看该批次的流水（**自助报表 → 库存流水**），如果是录入差错，就用 `movement.correct` 更正（[标准版第 13 节](estandar.md#13-更正差错别让它变成缺货)）。只有真实的损失才能作为调整应用，并附上记录。

---

## 12. 医药特有的异常

| 发生了什么 | 提示 | 你该怎么做 |
|---|---|---|
| 胰岛素不在 2 至 8 °C | *……到货温度 11 °C，超出 2 至 8 °C 的范围。不能收货……* | 月台拒收，原因 `temperature`。 |
| 批次剩余效期太短 | *……还有 60 天到期，收货最低要求是 180 天……* | 月台拒收，原因 `short_shelf_life`。 |
| 批次已过期 | *批次……已过期……不能收货* | 月台拒收，原因 `expired`。 |
| 管控药品不在专用笼里 | *……是管控品：只能存放在管控库位……* | 放回 `K-…` 并通知主管。 |
| 胰岛素放到常温货架 | *……是冷藏品，而库位……是常温库位。* | 上架到 `R-…`。 |
| 同一货位有两种规格 | *库位……不允许商品混放（已有……）。* | 换一个货位。 |
| 某批次有药监警示 | — | 质检：**冻结 → 批次 → 冻结**。 |
| 批次与到货通知不同 | 差异*批次与通知不符* | 照常收货；由主管和药厂核对。 |
| 管控药品盘点有差异 | 复盘 | 先调查，再应用。 |
| 药店退货 | — | 接收退货；检验；有疑问的放**隔离**，或留证据后销毁。 |

---

## 13. 是怎样配置的（方便你照做）

这些全都靠设置和品类完成，没有编程。由管理员在**设置**（仓库级或品类级）和**库位**里配置：

| 规则 | 设置 | 级别 | 值 |
|---|---|---|---|
| 周转 | `outbound.allocation_strategy` | 仓库 FAR | `FEFO` |
| 拣货的最短剩余效期 | `outbound.min_remaining_shelf_life_days` | 仓库 FAR | `90` |
| 全部进隔离 | `inbound.receive_to_quarantine` | 仓库 FAR | `true` |
| 收货的最短剩余效期 | `inbound.min_shelf_life_days` | 仓库 FAR | `180` |
| 上架库区 | `inbound.putaway_zone_codes` | 仓库 / 品类 | `GEN, CUA` / 冷链 `RED` / 管控药品 `CTRL` |
| 温度范围 | `inbound.temperature_range_c` | 品类 FAR-REDFRIA | 2 至 8 |
| 超出范围怎么办 | `inbound.temperature_out_of_range_action` | 品类 FAR-REDFRIA | `reject` |
| 主题 | `ui.theme` | 仓库 FAR | 药房，“Botica Alameda” |

库位是按范围批量生成的，设为“每个货位只放一种商品”，专用笼的库位标为**管控**。想增加自己的规则（例如“管控药品只能发给许可证有效的客户”），请看[自定义规则手册](../../../manual-reglas-propias.md)。

---

## 14. 请 AI 按你的药房改编

```text
我把 almacen-abierto 的标准版手册和医药手册发给你。请按我的仓库来
改编：医院药房，有 1 个月台、2 至 8 °C 的冷藏室、疫苗冰箱、
带锁的管控药品柜，以及肿瘤药品区。
按钮名称请用手册里的原名，不要编造页面。
我的示例商品：对乙酰氨基酚 1 g 静脉注射液 100 ml 瓶装、
肝素 5,000 UI 西林瓶、吗啡 10 mg 安瓿（管控药品）。最后请列出
我需要修改的设置（最短剩余效期、库区、温度），以及你建议的
自定义规则，并一步一步讲给不会编程的人听。
```

其他内容（登录、两步验证、没有网络、更正差错、术语表）请看[标准手册](estandar.md)。
