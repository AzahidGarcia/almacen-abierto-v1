<!-- fuente: README.md b19fe9443688 -->
# almacen-abierto

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

> almacen-abierto 是西班牙语，意思是“开放仓库”。本 README、各本手册和应用界面都已有中文版；截图目前仍是西班牙语。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

![仓库里的叉车和货架，旁边是带助手的库存页面：助手提出一次移库建议，并在不保存的情况下试运行](docs/portada.png)

**一套自由开源的 WMS，用任何设备都能收货、存储、盘点、拣货和发运**，全程可追溯，谁也删不掉你的仓库数据。无论是配送中心、服务多家客户的 3PL、共用装卸区的购物中心，还是只有一部手机的便利店，都能用；通过配置还能适配医药、冷链、服饰、汽配等行业。

## 一屏速览

- **使用系统**：看[用户手册](docs/zh-CN/manuales/usuario/estandar.md)（现场作业和主管）和[管理手册](docs/zh-CN/manuales/administracion/estandar.md)（仓库、规则、用户）。[用 Docker Compose 安装](#无需编程即可安装docker-compose)。
- **改代码，或者让 AI 帮你改**：看 [AGENTS.md](AGENTS.md)（规则、命令、该改哪个文件）和 [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md)（什么代码在哪里）。`apps/` 下的每个包都有一份一屏就能看完的 README。
- **全部文档**：给人看的是 [docs/README.md](docs/zh-CN/README.md)，给 AI 助手看的是 [llms.txt](llms.txt)。
- **工作原理**：每次改动都是一条命令，有自己的权限、审计和事务；库存只能移动，任何数据都不会被删除（[一分钟看懂](#一分钟看懂工作原理)）。

| 电脑端：库存（Inventario） | 手机端：用 RF 终端拣货（Surtir） |
|---|---|
| ![电脑端的库存页面](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true" width="260" alt="手机端拣货"> |

[![CI](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml)
[![Apache-2.0 许可证](https://img.shields.io/badge/licencia-Apache--2.0-blue)](LICENSE)

> [!IMPORTANT]
> **自由软件，可自由使用，不提供任何担保。** almacen-abierto 以 [Apache-2.0](LICENSE) 许可证发布：你可以使用、复制、修改和销售它，不管是用在自己的仓库还是客户的仓库，都不用付一分钱。软件“**按原样**”提供，不附带任何形式的担保（见许可证第 7 条）。**上生产环境之前，请先在测试环境里用你自己的数据**（真实的商品、库位、订单和设备）**试一遍**，并让实际操作的人参与；本页的任何结果都不能代替这一步。

<a id="pruebas-realizadas"></a>
**做过哪些测试，都摆在这里：**

| 内容 | 在哪里看 |
|---|---|
| 每次改动都会跑类型检查、代码风格检查、连接真实 Postgres 的服务器测试、构建、Chromium、Firefox 和 WebKit 上的界面测试（手机、平板和电脑）、依赖审计、密钥扫描、安全分析，以及备份恢复 | [GitHub Actions 上的 CI 运行记录](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml)（上方徽章显示 `main` 是否通过） · [每个任务做什么](docs/zh-CN/manuales/tecnico/estandar.md#15-ci) |
| 计划中每一项的状态（达标、部分达标、缺失或模拟），以及对应的证明测试 | [docs/cumplimiento.md](docs/zh-CN/cumplimiento.md) |
| 实测性能：RF 扫码枪每条命令的速度，以及便利店、购物中心和配送中心三种规模 | [技术手册，性能](docs/zh-CN/manuales/tecnico/estandar.md#151-性能rf-扫码枪的速度) · [规模](docs/zh-CN/procesos/escalas.md) · [在开发机上的实测](docs/zh-CN/cumplimiento.md#9-在这台机器上实测的性能) |
| 哪些**只用模拟器测过**（扫码枪、摄像头、打印机、电子秤、RFID、输送线、机器人、AI），还需要用真实设备验证 | [模拟与真实](#哪些是模拟的哪些需要真实硬件) · [外部设备](docs/zh-CN/manuales/equipos/README.md#13-哪些已测试哪些是模拟的) · [达标情况，第 7 节](docs/zh-CN/cumplimiento.md#7-哪些是模拟的哪些需要真实硬件或真人) |

> 截图都是真实界面，数据是虚构的；各行业场景里的商品是真实商品（品牌和规格为公开信息，并注明来源），但条码是虚构的。截图存放在 `capturas` 分支，可以直接在 GitHub 上看；要离线查看，运行 `pnpm capturas:bajar`（[截图在哪里](docs/zh-CN/README.md#截图在哪里)）。

**目录**：[最新功能](#最新功能助手与设计器) · [已做的测试](#pruebas-realizadas) · [适合谁用](#适合谁用) · [包含哪些功能](#包含哪些功能) · [界面截图](#界面截图) · [行业](#一套系统适配多个行业) · [外观](#打造你自己的外观) · [工作原理](#一分钟看懂工作原理) · [手册](#手册) · [无需编程的安装方法](#无需编程即可安装docker-compose) · [开发者指南](#开发者指南) · [部署与费用](#部署在哪里要花多少钱) · [系统要求与设备](#系统要求与设备) · [模拟与真实](#哪些是模拟的哪些需要真实硬件) · [安全](#安全) · [借助 AI](#借助-ai-进行定制) · [许可证](#许可证)

---

## 最新功能：助手与设计器

**助手（聊天机器人）。** 任何页面都能打开的聊天面板：用你自己的数据回答问题，按手册一步步带你操作，凭错误代码追查问题，还会提出操作建议，附上预览和一次不保存的试运行。你不点按钮，什么都不会执行；在生产环境里，还得再输入 CONFIRMAR（“确认”）。它也能根据一段描述或一张矩阵表来测试各种场景，但仅限测试或开发环境。可以接云端服务商、内网里的自有模型，也可以用模拟模式。[聊天机器人手册（含截图）](docs/zh-CN/manuales/chatbot.md#配截图的指南每项功能一步一步来)。

**流程与业务设计器。** 扫码枪的每个流程和系统的每个业务环节（收货、上架、拣货、退货……）都画成流程图，不写代码就能改：增加、移动或删除步骤，保存前会检查并标出冲突，支持草稿、发布，也能退回任意版本。[设计器手册（含截图）](docs/zh-CN/manuales/disenador.md)。

| 助手：带预览和试运行的建议 | 助手：在测试环境中用矩阵表跑场景 |
|---|---|
| ![助手的建议及其预览](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-propuesta.png?raw=true) | ![由矩阵表生成的场景及其报告](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-escenarios-matriz.png?raw=true) |
| **设计器：检查时发现扫码枪流程有冲突** | **设计器：收货流程** |
| ![检查时标出“移库”流程中的冲突](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true) | ![收货流程图](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true) |

---

## 适合谁用

| 如果你经营…… | 可以用它来…… | 测试条件 |
|---|---|---|
| 配送中心或仓库 | 按 ASN 收货、系统指引上架、波次、扫码拣货、包装、装车、场院与月台、循环盘点、人效管理 | 50,000 种商品、20,000 个库位、50 名作业员同时操作（`pnpm bench -- --escenario almacen`） |
| 服务多家客户的 3PL | 按货主管理库存并在数据库层隔离，按作业和仓储计费，与合作伙伴对接 EDI | 有两个品牌的电商 3PL 演示 |
| 购物中心或商场 | 共用装卸区和场院，每家商户只看得到自己的数据 | 50 家商户、20 人同时操作，没有出现一行别家商户的数据（`--escenario plaza`） |
| 便利店或小超市 | 用一部手机完成后门收货、效期管理、盘点和补货 | 4,000 种商品、两个人，每个页面都在 300 毫秒以内（`--escenario tienda`） |
| 有特殊规则的行业 | 医药（隔离、冷链、管控药品）、冷链（温度、按品类 FEFO）、服饰（尺码、逐件处理、退货）、汽配（危险品、旧件回收） | 每个行业跑一整天作业，包含各自的异常情况（`pnpm seed:nicho`） |
| 开发者或集成商 | 一个经过测试的底子：270 条命令和 130 个查询，带 OpenAPI 接口，分层定制，不会弄坏核心 | 连接真实 Postgres、在 5 种浏览器配置（Chromium、Firefox、WebKit）上测试 |

各种规模的细节见 [docs/procesos/escalas.md](docs/zh-CN/procesos/escalas.md)，各行业的细节（19 类仓库，附法规和来源）见 [docs/procesos/nichos.md](docs/zh-CN/procesos/nichos.md)。

---

## 包含哪些功能

从入库门到出库门的仓库全流程，以及背后的支撑：

```mermaid
flowchart LR
  subgraph Entradas["入库"]
    A1["月台预约与场院"] --> A2["按 ASN 收货或盲收<br/>批次、效期、序列号、温度"]
    A2 --> A3["质检与隔离"]
    A3 --> A4["系统指引上架<br/>按规则和品类"]
  end
  subgraph Almacenaje["存储"]
    B1["按库位、LPN、<br/>批次和状态管理库存"]
    B2["循环盘点与全盘"]
    B3["最低/最高库存补货与紧急补货"]
    B4["冻结、调拨、组套与增值服务"]
  end
  subgraph Salidas["出库"]
    C1["订单与库存分配<br/>FIFO、FEFO、LIFO"] --> C2["波次与<br/>扫码拣货"]
    C2 --> C3["包装、装箱计算<br/>与 ZPL/SSCC 标签"]
    C3 --> C4["装车、<br/>封签与发运"]
  end
  A4 --> B1
  B1 --> C1
  C4 --> D1["RMA 退货"]
  D1 --> B1
```

| 环节 | 自带功能 | 能处理的异常 |
|---|---|---|
| **场院与月台** | 不冲突的预约、门岗、停车位、场内挪车、滞留 | 车辆没有预约、月台门被占、挂车被扣留 |
| **入库** | ASN 或采购订单、按行或按托盘（LPN）收货、隔离与检验、系统指引上架、越库 | 按容差处理短少和多收、未知商品、破损、临期、温度不合格、月台拒收 |
| **库位与商品** | 库区、巷道、货架、层和货位；尺寸以及按数量、体积和重量计的容量；计量单位（件、箱、托盘）；品类和分组 | 商品或批次混放、危险品、管控品、温度、易碎、重物放低层 |
| **容器** | 嵌套 LPN（托盘 > 箱 > 明细）、带实际尺寸的箱型和托盘目录、按 TI×HI 码盘、SSCC 标签 | 托盘超高或超重、箱子超重、不允许的混装 |
| **库存** | 不可篡改的库存流水、状态（可用、隔离、破损、冻结）、批次冻结、调拨 | 录入错误按人为差错更正，不会算成缺货 |
| **盘点与补货** | 循环盲盘并由另一人复盘、ABC、冻结库存的全盘、最低/最高库存 | 差异按数量或金额审批 |
| **出库** | 按周转规则和客户要求的最短剩余效期分配、波次、拣货车拣货、接力拣货或批量拣货、逐件包装 | 库位为空、缺货时由客户决定、多拣、替代品、破损、撤销 |
| **装车与发运** | 按停靠点装车、封签、发运单据、EDI 856 | 少箱、车辆容量 |
| **退货与增值服务** | 有期限的 RMA、检验与处置、退供应商、组套、贴标，以及未完成时禁止包装的增值服务 | 超期须审批、销毁须留证据 |
| **3PL** | 一个仓库多个货主，按作业和仓储计费 | 费率按日期生效，不改动已经收取的费用 |
| **人效管理** | 每类任务的标准工时、按人和班次统计绩效、间接工时 | 没有标准或没有工时的任务 |
| **自定义规则** | 用 JSON 或代码编写规则，可挂在流程的 9 个节点上，支持测试、模拟、版本和审批 | 规则出错时，绝不会让现场作业卡在半路 |
| **系统管理** | 角色与权限、自定义字段、可自行搭建并导出 Excel 的报表、多级设置 | 最后一位管理员受保护 |
| **集成与迁移** | 带签名的收件箱、有版本管理的字段映射、EDI X12、SFTP、webhook；Excel/CSV 模板，支持试运行和按批撤回 | 重复消息、缺少映射、有错误的行 |
| **指标与可选的 AI** | 准时率、满足率、准确率、生产率、预测、异常；助手默认关闭 | — |

每个环节都有调研资料，包含异常情况、来源和差距矩阵，见 [docs/procesos](docs/zh-CN/README.md#仓库流程调研与现状)。

---

## 界面截图

**主管与办公室（电脑端）**

| 收货（Recepción） | 波次（Olas） | 装车（Cargas） |
|---|---|---|
| ![收货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true) | ![波次](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true) | ![装车](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) |
| **自定义规则**（Reglas propias） | **指标**（Indicadores） | **审批**（Aprobaciones） |
| ![自定义规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true) | ![指标](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![审批](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) |

**现场（手机或 RF 终端）**

| RF 菜单 | 收货（Recibir） | 盘点（Contar） | 移库（Mover），一步一步来 | 手机菜单 |
|---|---|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="150" alt="RF 菜单"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true" width="150" alt="收货"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true" width="150" alt="盘点"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="150" alt="移库"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true" width="150" alt="手机菜单"> |

所有页面的分步说明都在[用户手册](docs/zh-CN/manuales/usuario/estandar.md)里。

---

## 一套系统，适配多个行业

同一套代码靠配置来适配：库区、按商品类别的设置、自定义规则和界面主题。每个行业都有一个场景，用 `pnpm seed:nicho <nombre>` 就能写入数据，并跑完一天的作业和常见异常。品牌均为虚构。

| 行业 | 主题与品牌 | 电脑端 | 手机端 | 展示内容 |
|---|---|---|---|---|
| 医药 | botica · Botica Alameda | ![医药](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="140" alt="手机端：医药"> | 由药品质量负责人放行的隔离、2 至 8 °C 冷链、管控药品专用笼、批次召回 |
| 冷链 | glaciar · Cumbre Fría | ![冷链](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="140" alt="手机端：冷链"> | 逐行记录温度、回温的冷冻品自动冻结、按品类设最短剩余效期的 FEFO、损耗 |
| 服饰与电商 | pasarela · Paso Firme | ![服饰](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="140" alt="手机端：服饰"> | 尺码矩阵、单件订单、逐件包装、退货 |
| 汽配 | taller · El Pistón | ![汽配](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true" width="140" alt="手机端：汽配"> | 蓄电池放在腐蚀品区、轮胎货架、缺货时部分发运、旧件回收 |

---

## 打造你自己的外观

在**个性化设置**（Personalizar）里选一个主题，再调成自己的品牌风格，不用写代码：六种颜色、字体、圆角和疏密，可以按组织设置，也可以按仓库设置。编辑器会在保存前显示效果，并拒绝看不清的配色（对比度低于 4.5:1）。

![外观编辑器](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| 谁来改 | 能改什么 | 在哪里改 |
|---|---|---|
| 不写代码 | 主题（石墨 grafito、森林 bosque、海洋 océano、沙色 arena、夜间 noche，以及行业主题 botica、glaciar、pasarela、taller、obra、mercado）、颜色、字体、圆角、疏密；RF 页面的文字和步骤顺序 | 个性化设置（[管理手册](docs/zh-CN/manuales/administracion/estandar.md)） |
| 写代码 | 新主题 | `apps/web/src/lib/themes.ts` 和 `apps/server/src/modules/ui.ts` 里的 `themeSchema`（[技术手册 13.5](docs/zh-CN/manuales/tecnico/estandar.md#135-主题)） |

---

## 一分钟看懂工作原理

```mermaid
flowchart TB
  subgraph Entradas["谁在写入"]
    P["页面与 RF 终端"]
    API["REST API / OpenAPI"]
    INT["集成：JSON、EDI X12、CSV、XLSX"]
    MIG["文件迁移"]
    IA["AI：只提建议"]
  end
  BUS["命令总线<br/>校验、权限与范围、幂等、<br/>他人审批、单一事务"]
  subgraph Capas["命令的分层"]
    CORE["core：系统自带"]
    PLUG["plugin：可选模块"]
    LOC["local：你的定制"]
  end
  REGLAS["自定义规则（JSON 或代码）<br/>与多级设置"]
  INV["applyMovement<br/>不可篡改的流水 + 余额"]
  DB[("Postgres：按组织和货主做 RLS、<br/>禁止 DELETE、审计带哈希链")]
  OUT[("事件 outbox")]
  W[Worker]
  EXT["ERP、网店、<br/>EDI 伙伴、快递公司"]
  P --> BUS
  API --> BUS
  INT --> BUS
  MIG --> BUS
  IA -->|"由人确认"| BUS
  BUS --> CORE --> PLUG --> LOC
  LOC --> REGLAS --> INV --> DB
  BUS --> OUT
  W --> OUT
  W -->|"带签名的 webhook、EDI 945、856、944、846"| EXT
```

1. **每次写入都是一条命令**，有自己的名字（`receipt.receive_line`）；页面、API、迁移、集成和 AI 用的都是同一条。
2. **一条命令就是一个事务**：改动、库存流水、审计和事件要么一起落库，要么什么都不留。用同一个键重复执行不会产生重复数据，所以没信号时也能干活，集成也可以放心重试。
3. **库存是一本账**：余额从不直接修改，只随流水变化，而流水删不掉；记错了，就用另一笔流水来更正。
4. **定制不会破坏流程**：`plugin` 层、`local` 层和自定义规则可以增加校验，但都关不掉权限、审批、审计和数据库里的规则。

细节见[技术手册](docs/zh-CN/manuales/tecnico/estandar.md#1-一页看懂架构)。

---

## 语言

应用支持六种语言、九个选项：墨西哥西班牙语（`es-MX`）和拉丁美洲西班牙语（`es-419`）、英语（`en`、`en-GB`）、简体中文（`zh-CN`）、日语（`ja`）、葡萄牙语（`pt-BR`、`pt-PT`）和德语（`de`）。语言分三级设定，越具体的越优先：

1. **每个人**可以在登录时、菜单里、个人资料里，或在扫码枪上按 F7 选择自己的语言；选择会保存在自己的账户里，换任何设备都会跟着走。
2. **管理员**在“设置 → 语言”里设定平台的语言，也可以为某个人指定语言，并可选择锁定，不让本人更改。
3. **安装环境**自带默认语言（`VITE_IDIOMA`、`TERMINAL_IDIOMA`、`IDIOMA_POR_DEFECTO`）；都没有设置时，使用墨西哥西班牙语。

详细说明和权限见[管理手册](docs/zh-CN/manuales/administracion/estandar.md#57-平台语言与每个人的语言)。

---

## 手册

每种手册都有一个标准版和四个行业版（技术手册没有汽配版），配有各自的截图，展示系统如何适配。

| 手册 | 写给谁 | 标准版 | 医药 | 冷链 | 服饰 | 汽配 |
|---|---|---|---|---|---|---|
| 用户手册 | 现场作业和主管：每个页面和每个 RF 流程 | [标准版](docs/zh-CN/manuales/usuario/estandar.md) | [医药](docs/zh-CN/manuales/usuario/farmacia.md) | [冷链](docs/zh-CN/manuales/usuario/frio.md) | [服饰](docs/zh-CN/manuales/usuario/moda.md) | [汽配](docs/zh-CN/manuales/usuario/refacciones.md) |
| 管理手册 | 负责配置仓库、自定义规则、角色、字段和报表的人 | [标准版](docs/zh-CN/manuales/administracion/estandar.md) | [医药](docs/zh-CN/manuales/administracion/farmacia.md) | [冷链](docs/zh-CN/manuales/administracion/frio.md) | [服饰](docs/zh-CN/manuales/administracion/moda.md) | [汽配](docs/zh-CN/manuales/administracion/refacciones.md) |
| 技术手册 | 负责安装、维护或开发的人 | [标准版](docs/zh-CN/manuales/tecnico/estandar.md) | [医药](docs/zh-CN/manuales/tecnico/farmacia.md) | [冷链](docs/zh-CN/manuales/tecnico/frio.md) | [服饰](docs/zh-CN/manuales/tecnico/moda.md) | — |

另外还有：[生产环境运维](docs/zh-CN/OPERACION.md) · [设计决策](docs/zh-CN/DECISIONES.md) · [集成与 EDI](docs/zh-CN/integraciones.md) · [数据迁移](docs/zh-CN/migracion.md) · [AI](docs/zh-CN/ia.md) · [安全](docs/zh-CN/seguridad.md) · [命令地图](docs/MAPA.md) · [完整目录](docs/zh-CN/README.md)。

**三档基础设施与预算（低、中、高），附来源**：[docs/infraestructura.md](docs/zh-CN/infraestructura.md)
**怎样提交改动，怎样给命令、设置和编码命名，才不影响作业**：[docs/manuales/buenas-practicas.md](docs/zh-CN/manuales/buenas-practicas.md)
**助手（聊天机器人）与流程设计器，每个功能一张截图**：[docs/manuales/chatbot.md](docs/zh-CN/manuales/chatbot.md) · [docs/manuales/disenador.md](docs/zh-CN/manuales/disenador.md)

---

## 无需编程即可安装（Docker Compose）

你需要一台装有 **Docker** 的电脑或服务器（Windows 或 macOS 用 Docker Desktop；Linux 用 Docker Engine 加 Compose 插件），以及大约 2 GB 可用内存。CI 在每次改动时都会重复这些步骤，超过 30 分钟就算失败（`scripts/probar-instalacion.sh`）。

1. **下载项目**（点 *Code → Download ZIP* 或用 `git clone`），然后在项目文件夹里打开终端。
2. **创建配置文件**，并把密码**全部**换掉：

   ```bash
   cp .env.example .env
   # 编辑 .env：POSTGRES_PASSWORD 和 WMS_APP_PASSWORD 要够长，而且不能相同
   ```
3. **启动**：

   ```bash
   docker compose up -d
   ```

   第一次会构建镜像并创建数据库。当 `http://localhost:8080/api/health` 返回 `{"ok":true}` 时，就可以用了。
4. **创建你的组织和第一位管理员**（会让你输入密码，至少 10 个字符）：

   ```bash
   docker compose exec app node dist/cli/create-org.js --org MIEMPRESA --name "Mi Empresa"
   ```
5. **登录** `http://localhost:8080`，用户名是 `admin`。系统会要求你开启两步验证（用手机上的身份验证器应用）：管理员角色必须开启。
6. **配置仓库**，按[管理手册](docs/zh-CN/manuales/administracion/estandar.md)来做：仓库、库区和库位、商品、用户。也可以用**数据迁移**（Migración）导入已有数据（Excel 模板）。
7. **开启每日备份**，并把备份复制到服务器以外的地方（[OPERACION.md](docs/zh-CN/OPERACION.md)）：

   ```bash
   docker compose --profile backup up -d
   ```
8. **要在内网以外使用**，请放在 HTTPS 后面（Caddy、Nginx 或托管商的代理），并在 `.env` 里设置 `TRUST_PROXY=true`。不要对外开放数据库端口。

想先看看有数据的样子？见[用演示数据试用](#用演示数据试用)。

---

## 开发者指南

环境要求：Node 22、pnpm 10 和 Postgres 16。

```bash
pnpm install
cp .env.example .env                      # 修改密码和 URL
createdb almacen
psql -d almacen -c "CREATE ROLE wms_app LOGIN PASSWORD 'la-de-WMS_APP_PASSWORD'"
set -a && . ./.env && set +a              # 服务器读取环境变量，不会自动加载 .env
pnpm db:migrate
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm dev                                  # API 在 :8080，web 在 :5173
```

每个文件夹和包里放的是什么（服务器、web、终端模式、设备网关和 SDK、界面测试、桌面端），见 [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md)；它由各个包的 README 自动生成，不会过时。

改代码之前，先读 [AGENTS.md](AGENTS.md)（不能违反的规则和常用命令）和[技术手册](docs/zh-CN/manuales/tecnico/estandar.md#17-配方怎样加东西)（怎样新增命令、RF 流程、设置、规则、数据库迁移或页面）。提交前先检查：

```bash
pnpm -r typecheck && pnpm lint && pnpm test && pnpm build
pnpm docs:generate        # 如果改了命令：更新 docs/MAPA.md 和 docs/openapi.json
```

### 用演示数据试用

```bash
pnpm db:seed                          # DEMO 组织：5 个仓库，每个角色都有用户
pnpm simulate -- --rounds 5           # 模拟若干天的作业，包含人为差错
pnpm seed:nicho farmacia              # 或 frio、moda、refacciones、todos
pnpm seed:escala tienda -- --dia      # 或 plaza、almacen
```

演示里的五个仓库：汽车配件、需要管理效期的食品、有两个品牌的电商 3PL、综合门店（生鲜和杂货），以及带管控药品的药房。密码只显示一次，首次登录时会要求修改。

---

## 部署在哪里，要花多少钱

跑在哪里由你决定：任何装有 Docker、大约 2 GB 内存的机器都行，或者用 Node 22 加 Postgres 16。系统有持续运行的任务（给审计记录加哈希链、发布事件、读取 EDI 文件夹），所以**需要一个不会休眠的进程**。下面是各服务商目前的说法（查阅日期：**2026 年 12 月 19 日**；价格会变，购买前请再核对）：

| 方案 | 官网的说法 | 能用吗？ | 来源 |
|---|---|---|---|
| Oracle Cloud Always Free（Ampere A1） | 总共 2 个 OCPU 和 12 GB 内存、200 GB 磁盘和 5 份卷备份，免费。如果 7 天内 CPU（第 95 百分位）、网络和内存的使用率都低于 20%，实例可能会被回收 | 能，适合起步或一家小店。注意：小仓库的使用率可能不到 20%，实例有可能被回收；备份要放到别处 | [docs.oracle.com, Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) |
| DigitalOcean 基础版 Droplet | 1 GiB / 1 vCPU / 25 GiB：每月 6 美元；2 GiB / 1 vCPU / 50 GiB：每月 12 美元。自动备份：加收 20%（每周）或 30%（每天） | 能。应用和数据库放在同一台机器时，建议用 2 GiB：加上每周备份，每月约 14.40 美元 | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| Hetzner Cloud CX23 | 2 vCPU、4 GB、40 GB：每月 5.99 欧元，不含增值税。查阅时，页面显示这些套餐暂时无货 | 能，前提是有货 | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Neon Free（只含数据库） | 每个项目 1 GB，每月 100 个计算小时（按 0.25 CU 约合 400 小时），闲置 5 分钟后挂起，恢复窗口 6 小时，没有定时备份 | 不适合生产：worker 每秒都会查询数据库，所以它永远不会挂起，而一个月有 730 小时，400 小时不够用 | [neon.com/docs/introduction/free-plan](https://neon.com/docs/introduction/free-plan) |
| Render Free | web 服务 15 分钟没有流量就会休眠；免费数据库（1 GB）30 天后到期；不支持免费 worker | 不适合生产；做几天的演示还行 | [render.com/docs/free](https://render.com/docs/free) |

**免费方案（每月 0 美元）：**

1. 注册 Oracle Cloud 账号，在你的主区域创建一台装 Ubuntu 的 Ampere A1 实例（例如 2 个 OCPU 和 12 GB）。
2. 安装 Docker，然后按[无需编程的安装方法](#无需编程即可安装docker-compose)操作。
3. 如果你有域名，用 Caddy 配置 HTTPS（免费，自动申请 Let's Encrypt 证书）；域名费用另付。
4. 开启 `backup` 配置，并把加密后的备份复制到别处（另一家云或你的电脑）：免费套餐不保证你的实例一直都在。

**低成本方案（每月约 12 至 15 美元）**：一台 2 GB 的机器（DigitalOcean 12 美元加 20% 的每周备份，或者有货时用 Hetzner CX23），步骤相同，备份放在服务商之外。如果是有几十名作业员的配送中心，把数据库单独放一台机器，或者用付费的托管 Postgres，并用 `pnpm bench -- --escenario almacen` 实测。

要不要注册账号、接受各家服务商的条款，由运营者自己决定；本项目不推荐任何一家。

各种作业规模的完整预算（服务器、网络、扫码枪、打印机、备份、技术支持）：[docs/infraestructura.md](docs/zh-CN/infraestructura.md)。

---

## 系统要求与设备

**使用方面。** 这是一个可安装的 web 应用（PWA）：用浏览器打开，在 Android、iOS 和 iPadOS、Windows、macOS 和 Linux 上都可以“安装”到主屏幕，不用经过应用商店。没信号也能用，恢复联网后自动同步。

| 设备 | 需要什么 | 状态 |
|---|---|---|
| Android 手机或平板 | 最新版 Chrome。摄像头用浏览器自带的检测器扫码 | 在模拟的 Pixel 7 上测试过（Chromium） |
| iPhone 或 iPad | 最新版 Safari。摄像头用 ZXing 扫码 | 在模拟的 iPhone 14 和 iPad 上测试过（WebKit） |
| 电脑 | 最新版 Chrome、Edge、Firefox 或 Safari | 在桌面版 Chromium 和 Firefox 上测试过 |
| 带扫描头的 RF 终端（用 DataWedge 的 Zebra、Honeywell，以及其他 Android 机型） | 扫描头设为**键盘模式**，并在末尾发送 Enter；终端上装 Chrome | 用模拟扫码枪测试过；还没在实体终端上测试 |
| 电脑用的 USB 或蓝牙扫码枪 | 键盘模式（HID） | 相当于键盘输入；没有用实体设备测试 |
| Zebra 标签打印机（或兼容 ZPL 的机型） | 联网，端口 9100，LPN 用 4×6 英寸标签 | 用打印机模拟器测试过；还没用实体打印机测试 |

应用的构建目标是 Chrome/Edge 87+、Firefox 78+ 和 Safari 14+（Vite 6 的默认目标）；测试用的是各引擎的当前版本。建议把浏览器更新到最新版。

用摄像头可以识别 Code 128、EAN-13、EAN-8、UPC-A、QR、Data Matrix、Code 39 和 ITF；用扫码枪时，枪能识别什么就能用什么。

**部署方面。** 带 Compose 的 Docker，或者 Node 22 加 Postgres 16，支持 Linux、macOS 或 Windows，x64 或 ARM64（镜像基于 `node:22-alpine` 构建）。

---

## 哪些是模拟的，哪些需要真实硬件

| 部件 | 测试和演示中 | 生产环境中 |
|---|---|---|
| RF 扫码枪 | 每 5 毫秒一次按键，末尾 Enter（Playwright） | 任何键盘模式的扫码枪；把后缀设为 Enter |
| 摄像头 | 把一段 Code 128 条码视频当作 Chromium 的虚拟摄像头 | 手机后置摄像头 |
| 标签打印机 | `pnpm --filter @almacen/server printer:sim` 监听 9100 端口，校验 ZPL，并把每张标签存成 `.zpl` 和 `.svg` | 联网的 ZPL 打印机，用 `printer.register` 登记 |
| Wi-Fi 信号 | `context.setOffline` 在拣货途中断网 | 离线队列的工作方式相同 |
| EDI 伙伴和 ERP | 带签名的测试消息和 X12 示例文件 | 每个伙伴一套 API 密钥、签名密钥和字段映射；SFTP 挂载到 `EDI_INBOX_DIR` |
| AI 助手 | `AI_PROVIDER=simulado`，固定规则，不联网 | Anthropic、OpenAI 或本地 Ollama，默认关闭 |
| 冷库温度传感器 | 目前还没有 | 收货时录入温度；持续监测见[冷链手册](docs/zh-CN/manuales/tecnico/frio.md#31-持续监控库间温度) |
| 电子秤 | 网关里通过 TCP 模拟的电子秤（`ST,GS` 格式），以及手工录入重量 | 真实电子秤经网关以 USB-COM 或 RS-232 接入；还没用真实设备测试 |
| 固定式扫描器、RFID、输送线、灯光、语音和机器人（设备网关） | `apps/gateway/src/simulators/` 里的模拟器（扫描器、RFID、MQTT、灯光、语音、VDA 5050、OPC UA 和 Modbus） | **所有外部硬件都只用模拟器测试过**；见[每种设备还差什么](docs/zh-CN/manuales/equipos/README.md#13-哪些已测试哪些是模拟的)和[自动化](docs/zh-CN/manuales/equipos/automatizacion.md) |
| 快递公司 | 发运时手工录入运单号 | 没有与快递公司直接集成（通过 ERP 或 webhook 实现） |

---

## 安全

| 风险 | 控制措施 | 位置 |
|---|---|---|
| 有人把仓库数据删光（账号被盗、误操作、勒索软件） | 数据库不允许应用执行 `DELETE` 或 `TRUNCATE`；触发器会直接拒绝；备份的恢复过程在 CI 中测试 | `db/migrate.ts`、`wms.protect_table`、[OPERACION.md](docs/zh-CN/OPERACION.md) |
| 员工私下“抹平”缺货 | 流水不可篡改；大额调整须由他人审批；更正会关联到原记录 | `core/inventory.ts`、`approval.decide` |
| 篡改历史记录 | 审计记录用 SHA-256 串成哈希链，可以验证 | `core/audit.ts`、`check.js` |
| 一家公司看到另一家的数据，或者商户看到隔壁的数据 | 除了代码里的过滤，数据库还按组织和货主做 RLS | `007_rls.sql`、`090_owner_rls.sql` |
| 越权 | 权限细到每条命令，范围细到仓库和货主，都在总线里检查 | `core/authz.ts`、`core/bus.ts` |
| 短时间内大量破坏性操作 | 冻结用户或吊销密钥，并发出提醒 | `core/bus.ts` |
| 猜密码 | scrypt、多次失败后锁定、按 IP 限流、管理员必须用 MFA | `http/app.ts`、`modules/security.ts` |
| 伪造或重复的外部指令 | 带日期的 HMAC 签名、每条消息唯一 id、最小权限密钥、不提供破坏性命令 | [集成](docs/zh-CN/integraciones.md) |
| 注入 | SQL 一律参数化、schema 校验、严格的 CSP | `postgres.js`、`zod`、`http/security.ts` |
| 密钥泄露 | 只用环境变量；CI 里跑 gitleaks | `.env.example`、CI |
| 依赖有漏洞 | 锁定精确版本，CI 里跑 `pnpm audit` 和 semgrep | `.github/workflows/ci.yml` |
| AI 写入数据 | 默认关闭；只提建议和试运行；由人确认 | [ia.md](docs/zh-CN/ia.md) |

细节和加固指南：[docs/seguridad.md](docs/zh-CN/seguridad.md)。报告漏洞请看 [SECURITY.md](SECURITY.zh-CN.md)。

---

## 借助 AI 进行定制

任何 AI 助手（Claude、ChatGPT、Gemini、Copilot、Cursor）都能帮你改规则、页面或集成，只要你把背景讲清楚：你的仓库是做什么的、想改什么，再附上相关文件。每次都把 [AGENTS.md](AGENTS.md) 给它，里面写明了哪些规则不能违反、该改哪个文件（Claude Code 会通过 `CLAUDE.md` 自动加载）。

| 我想…… | 要给它的文件 |
|---|---|
| 不写代码，给仓库加一条规则（“化学品不能放在食品上面”） | `docs/procesos/reglas-propias.md`、`docs/manual-reglas-propias.md`，以及一个你想拦截的例子 |
| 用代码写一条规则 | `AGENTS.md`、`apps/server/src/local/ejemplo-regla.ts`、`apps/server/src/core/custom-rules-schema.ts` |
| 在某个流程里多加一道校验 | `AGENTS.md`、`apps/server/src/local/index.ts`、该流程的模块及其测试 |
| 新增命令或页面 | `AGENTS.md`、`docs/MAPA.md`、最相近的模块或页面及其测试 |
| 修改 RF 终端的步骤 | 不写代码：个性化设置。写代码：`apps/server/src/modules/ui.ts` |
| 颜色和品牌 | `apps/web/src/lib/themes.ts` |
| 对接我的 ERP 或网店 | `docs/integraciones.md`、一条真实消息样例，以及目标命令的 schema（`/api/meta`） |
| 从别的系统导入库存 | `docs/migracion.md` 和你文件的前几行 |

可以直接复制的指令示例：

- “请阅读 AGENTS.md。我希望在我的仓库里，对 CONTROLADOS 类商品做库存调整时必须填写备注。请在 local 层实现，不要动核心，并写好测试。”
- “请根据 docs/manual-reglas-propias.md，帮我写一条规则的 JSON：禁止把潮湿食品和干燥食品上架到同一个库位。我要在‘自定义规则’（Reglas propias）页面里创建它，并用测试模式试一下。”
- “这是我网店的一张订单（我贴上 JSON）。请根据 docs/integraciones.md，做好对应 order.create 命令的字段映射。”

接受它的改动之前：检查 diff，运行 `pnpm -r typecheck`、`pnpm lint` 和 `pnpm test`，再开一个分支用演示数据试一遍。完整指南：[技术手册，第 19 节](docs/zh-CN/manuales/tecnico/estandar.md#19-借助-ai-改造)。

---

## 许可证

作者：**Adrian Azahid García Galicia**（[@AzahidGarcia](https://github.com/AzahidGarcia)），开发过程有 AI 协助（Anthropic 的 Claude）。引用方式见 [CITATION.cff](CITATION.cff)。

[Apache-2.0](LICENSE)。从零设计，没有使用任何 WMS 厂商的专有材料。见 [NOTICE](NOTICE)。

这是自由软件，可以自由使用：你可以使用、修改和再分发，也可以用于商业用途，只要保留许可证声明。软件“按原样”提供，不附带任何担保；正式使用之前，安装者有责任在测试环境里用自己的数据测试（见上文[已做的测试](#pruebas-realizadas)）。
