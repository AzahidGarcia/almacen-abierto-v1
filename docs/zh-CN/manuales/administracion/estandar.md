<!-- fuente: docs/manuales/administracion/estandar.md 0e8f484189df -->
# 管理与配置手册：标准版

[Español](../../../manuales/administracion/estandar.md) · [English](../../../en/manuales/administracion/estandar.md) · **简体中文** · [日本語](../../../ja/manuales/administracion/estandar.md) · [Português](../../../pt-BR/manuales/administracion/estandar.md) · [Deutsch](../../../de/manuales/administracion/estandar.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

## 一屏速览

- **这是什么：** 怎样把一个仓库配置到可以开工，从安装到自定义规则：仓库与布局、商品、用户与权限、审批、多级设置、规则、字段、报表、外观、集成、3PL 计费、场院和安全。
- **写给谁：** 负责配置的人，不需要会编程。没有按钮的操作，到 **系统管理 → 命令** 里做。
- **直接跳到：** [1. 首次安装](#1-首次安装与组织) · [2. 仓库与布局](#2-仓库及其布局) · [5. 用户与权限](#5-用户角色与权限) · [7. 多级设置](#7-多级设置) · [9. 自定义规则](#9-自定义规则) · [19. 上线清单](#19-上线清单)

本手册讲解怎样在 almacen-abierto 里把一个仓库配置到可以开工，从安装一直到自定义规则，步骤带编号，并配有截图。这是**标准版**：用的是通用演示数据（`pnpm db:seed`，主题“石墨”）。同样的页面，在不同类型的仓库里外观和配置方式都不一样；为此另有四本以本手册为基础的行业手册：

| 手册 | 示例仓库 | 主题 | 讲什么 |
|---|---|---|---|
| **标准版**（本手册） | 通用演示：汽配、效期食品、3PL、综合商店和医药 | 石墨 | 所有管理页面和命令 |
| [医药](farmacia.md) | 医药配送中心“Botica Alameda”（`FAR`） | 药房 | 隔离与药品放行、冷链、管控药品、带最短剩余效期的 FEFO |
| [冷链](frio.md) | 冷库“Cumbre Fría”（`CFR`） | 冰川 | 两个冷间、按行记录温度、生食放在熟食下面、按品类设最短剩余效期 |
| [服饰与电商](moda.md) | 电商中心“Paso Firme”（`MOD`） | 秀场 | 尺码矩阵、一格一个 SKU、逐件包装、退货 |
| [汽配](refacciones.md) | 经销商“El Pistón”（`REF`） | 修理厂 | 第 8 类危险品、轮胎、按生产日期 FIFO、旧件回收 |

各行业的品牌都是虚构的。示例中的商品是真实的，数据来源见 `docs/procesos/nichos.md` 和 `docs/procesos/contenedores.md`。

**怎样阅读本手册。**
- *页面*是你在菜单里看到的东西（例如 **系统管理 → 库位**）。*命令*是操作的确切名称（`location.generate`）。页面做的每件事都是一条命令，所以没有按钮的操作，就到 **系统管理 → 命令** 里做：那里会生成该命令的表单，还有 **试运行** 按钮（整个流程跑一遍，什么都不保存）。
- 用 JSON 写的值（设置、规则）在示例里原样给出：可以直接复制。
- 全部命令和查询的清单及其所需权限，见 [`docs/MAPA.md`](../../../MAPA.md)。
- 截图放在仓库的 `capturas` 分支里（`<variante>/<tamaño>/<pantalla>.png`），可以在 GitHub 上查看；想离线查看，运行 `pnpm capturas:bajar`（[docs/README.md](../../README.md#截图在哪里)）。本手册用的是 `estandar` 这一套；行业手册各用自己的一套。
- 每个流程都配有**流程图**：正常路径，以及用带标注的箭头表示的主要异常。

---

## 目录

1. [首次安装与组织](#1-首次安装与组织)
2. [仓库及其布局](#2-仓库及其布局)
3. [商品](#3-商品)
4. [货主与合作方](#4-货主与合作方)
5. [用户、角色与权限](#5-用户角色与权限)
6. [审批与四眼原则](#6-审批与四眼原则)
7. [多级设置](#7-多级设置)
8. [存储规则](#8-存储规则)
9. [自定义规则](#9-自定义规则)
10. [自定义字段](#10-自定义字段)
11. [自助报表](#11-自助报表)
12. [外观、主题与 RF 页面](#12-外观主题与-rf-页面)
13. [集成、数据迁移与外部设备](#13-集成与数据迁移)
14. [3PL 计费](#14-3pl-计费)
15. [场院与月台](#15-场院与月台)
16. [人效管理](#16-人效管理)
17. [安全、审计与备份](#17-安全审计与备份)
18. [怎样请 AI 配置你的仓库](#18-怎样请-ai-配置你的仓库)
19. [上线清单](#19-上线清单)

---

## 1. 首次安装与组织

![登录页面](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true)

### 1.1 用 Docker 安装

```mermaid
flowchart TD
  A(["把 .env.example 复制为 .env"]) --> B["修改所有密码"]
  B --> C["docker compose up -d"]
  C --> D{"数据库和应用都启动了吗？"}
  D -->|否| D1["检查变量和日志：<br/>技术手册第 16 节"]
  D1 --> C
  D -->|是| E["create-org：组织和<br/>第一个管理员"]
  E --> F["用这个用户登录"]
  F --> G["开启两步验证：5.4"]
  G --> H{"诊断是否显示应用<br/>无法删除数据？"}
  H -->|否| H1["让应用以 wms_app 连接，<br/>而不是以 schema 所有者连接"]
  H1 --> H
  H -->|是| I(["可以开始配置：1.3"])
```

1. 复制变量文件，并修改**所有**密码：
   ```bash
   cp .env.example .env
   ```
2. 启动数据库和应用：
   ```bash
   docker compose up -d
   ```
3. 创建你的组织和它的第一个管理员：
   ```bash
   docker compose exec -it app node dist/cli/create-org.js --org MIEMPRESA --name "Mi empresa" --admin admin
   ```
   这条命令会在终端里要求输入管理员密码（不会留在命令历史里）。不用 Docker 时，对应的命令是 `pnpm org:create`。
4. 用这个用户登录。`admin` 角色要求两步验证：应用会把你带到 **个人资料**，先用身份验证器应用开启它，才让你继续（见 [5.4](#54-两步验证mfa)）。

数据库用两个用户运行：schema 所有者（只做迁移）和 `wms_app`；应用用后者运行，它**不能删除或清空表**。在云上，任何托管的 Postgres 16 都可以：`MIGRATION_DATABASE_URL` 用所有者，`DATABASE_URL` 用没有 DELETE 权限的用户（`docker/postgres-init/01-app-role.sh`）。加固指南见 [`docs/seguridad.md`](../../seguridad.md)。

### 1.2 先用数据试一试，再配置你自己的

```mermaid
flowchart LR
  A(["测试数据库"]) --> B["pnpm db:seed：<br/>五个仓库的演示"]
  B --> C["pnpm simulate：<br/>带人为差错的运营日"]
  A --> D["pnpm seed:nicho：<br/>每个行业一个仓库"]
  C --> E(["先试流程和规则，<br/>再导入你自己的数据"])
  D --> E
```

| 命令 | 导入什么 |
|---|---|
| `pnpm db:seed` | DEMO 组织，含五个仓库（汽配、效期食品、电商 3PL、综合商店和医药）、各角色的用户和库存。截图里的 `estandar` 一套就是它。 |
| `pnpm simulate -- --rounds 5` | 在演示数据上跑几天带人为差错的运营。 |
| `pnpm seed:productos` | 18 种商品和 4 种真实托盘，每项数据都注明来源。 |
| `pnpm seed:nicho farmacia \| frio \| moda \| refacciones \| todos` | 每个行业一个仓库，带各自的规则、主题，以及一天含异常的运营。行业手册用的就是它。 |

### 1.3 推荐的配置顺序

```mermaid
flowchart TD
  A(["仓库和库房"]) --> B["库区、巷道、货架<br/>和库位"]
  B --> C["货主与合作方"]
  C --> D["类别、品类和分组"]
  D --> E["商品、包装规格<br/>和条码"]
  E --> F["存储规则和设置"]
  F --> G["用户、角色和访问范围"]
  G --> H["期初库存：<br/>经审批的数据迁移"]
  H --> I(["自定义规则、字段、<br/>报表和外观"])
  B -.->|缺少库区| X["被拒绝：每一步<br/>都要用到上一步"]
```

顺序很重要，因为每一步都要用到前一步的结果（库位需要所属库区；商品需要所属类别）：

1. 仓库和库房 → 库区 → 巷道和货架 → 库位。
2. 货主与合作方（供应商、客户、承运商）。
3. 类别、品类和存储分组。
4. 商品，含包装规格和条码。
5. 存储规则和设置。
6. 用户、角色和访问范围。
7. 期初库存（通过数据迁移，须审批）。
8. 自定义规则、字段、报表和外观。

如果你用文件导入全部数据，**数据迁移** 页面遵循的也是这个顺序（见第 [13](#13-集成与数据迁移) 节）。

---

## 2. 仓库及其布局

![库位：层级](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

仓库按从大到小的顺序建模：**仓库 → 库房 → 库区 → 巷道 → 货架（货位开间）→ 层 → 位**，需要时，一个位还可以再分成**隔间**。每个库位都知道自己的用途（存储、拣货、月台……）、物理类型、尺寸和容量，以及能放什么。

### 2.1 创建仓库并测量库房

```mermaid
flowchart LR
  A(["warehouse.create：<br/>编码、名称、时区"]) --> B["测量库房"]
  B --> C["库区：2.2"]
  C --> D["巷道：2.3"]
  D --> E["货架：2.4"]
  E --> F(["库位：2.5"])
```

1. **命令 → `warehouse.create`**：编码、名称和时区（默认 `America/Mexico_City`）。时区很重要：按时间生效的规则和人效管理的班次都要用到它。
2. **系统管理 → 存储规则 → “尺寸与占用率”标签页 → 库房**：长、宽、净空高度、可用面积和地面承重（`warehouse.dimensions_set`）。

系统会拒绝大于长 × 宽的可用面积，也不允许把净空高度改得比已登记的货架还低。

### 2.2 库区

**命令 → `zone.create`**，带 `kind`：

| kind | 用途 |
|---|---|
| `storage` | 存储（储备区） |
| `pick` | 拣货 |
| `bulk` | 地堆或散货 |
| `dock` | 月台 |
| `staging` | 备货与发运 |
| `returns` | 退货 |
| `quarantine` | 隔离 |
| `cold` | 冷间 |
| `controlled` | 笼区或受限区域 |

每个仓库至少需要收货月台、备货区、发运区和退货区。行业演示里的示例（每个场景都会创建）：

```json
{ "warehouseCode": "FAR", "code": "AND", "name": "Andenes", "kind": "dock" }
```

### 2.3 巷道

**存储规则 → 尺寸与占用率 → 巷道**（`aisle.set`）：净宽、长度、通行的最大设备，以及是否单向。

设备：`manual`、`pallet_jack`（手动搬运车）、`walkie_stacker`（步行式堆垛车）、`counterbalance`（平衡重叉车）、`reach_truck`（前移式叉车）、`order_picker`、`vna_turret`（窄巷道）、`other`。

巷道比该设备的典型参考值窄时，系统会**提醒**（不会拦截）（平衡重 3.5 m、前移式 2.7 m、VNA 1.6 m、堆垛车 2.4 m、搬运车 1.8 m、步行 0.9 m）：以设备的技术参数为准。通用设计规则：单向巷道至少要比最大的车辆或货物宽 600 mm（Mecalux，NTP 852）。

### 2.4 货架

```mermaid
flowchart LR
  A(["带层数、层高<br/>和承重的货架"]) --> B{"放得进库房吗？<br/>各层顺序对吗？"}
  B -->|否| C["拒绝并说明原因"]
  B -->|是| D(["货架已创建"])
  D -.->|移动库存时| E["超过该层或该开间<br/>承重的会被拒绝"]
```

**存储规则 → 尺寸与占用率 → 货架**（`rack.create`）：

1. 库区、巷道和开间编码。
2. 类型：`selective`、`double_deep`、`drive_in`、`push_back`、`pallet_flow`、`carton_flow`、`cantilever`、`shelving`、`mezzanine`、`mobile`、`floor_block`。
3. 高、宽、深（cm）；层数；每层位数；每层和每个开间的承重 kg；各层高度（可选）和余量（默认 15 cm）。还有厂家铭牌上的数据：各层承重 kg（`levelLoadsKg`）、每片立柱承重 kg、品牌和编号（可以之后用 `rack.set_load_data` 补录，见第 2.11 节）。
4. 打开“生成库位”后，会生成 `pasillo-bahía-nivel-posición`，带可用高度、尺寸、离地高度和最大重量；最底层的类型为 `floor`。

真实示例：选取式货架，横梁 108"，放两块正面 48" 的托盘，立柱片深 42"（Uline 出售的 108 × 42 × 96 in 套件），托盘之间留 3" 到 6" 的间隙（Interlake Mecalux 指南）。

比库房还高或层序错乱的货架会被拒绝；移动库存时，超过该层、该开间或该立柱片承重的操作会被拒绝，并显示移动后的重量。没有铭牌数据的货架，每次移动都会提醒，直到补录为止。其他安全规范（放得下、重物放低、堆码、设备）见第 2.11 节。

### 2.5 按范围生成库位（掩码与蛇形）

```mermaid
flowchart TD
  A(["库位 → 按范围生成"]) --> B["库区、用途和物理类型"]
  B --> C["巷道、货架、层、位"]
  C --> D["编码掩码和行走路线：<br/>同向或蛇形"]
  D --> E["共同属性"]
  E --> F["预览：编码和顺序"]
  F --> G{"看起来对吗？"}
  G -->|否| C
  G -->|是| H["生成"]
  H --> I{"有些已经存在？"}
  I -->|是| J["跳过"]
  I -->|否| K(["库位已创建"])
  J --> K
  H -.->|超过 20,000 个| X["被拒绝：请拆分"]
```

![按范围生成](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/tableta/ubicaciones.png?raw=true)

一次登记几百个库位：

1. **系统管理 → 库位 → “按范围生成”标签页**。
2. 选择库区、用途（`storage`、`pick`、`receiving`、`staging`、`shipping`、`returns`、`quarantine`、`virtual`）和物理类型（`pallet_single`、`pallet_double`、`case`、`shelf`、`floor`、`flow_rack`、`staging`、`dock`、`quarantine`、`returns`、`virtual`）。
3. 填写巷道（`A, B, C`），以及货架、层和位的数量。
4. 编码**掩码**。占位符：`{aisle}`、`{bay}`、`{level}`、`{position}`；`:2` 用 0 补足 2 位，`:L` 用字母（1 = A，2 = B）。不写掩码时生成 `{aisle}-{bay:2}-{level:2}-{position:2}` → `A-01-01-01`。层用字母的示例：`{aisle}{bay:3}{level:L}{position}` → `A001A1`。
5. **行走路线**：`same_direction`（所有巷道都同一方向走）或 `serpentine`（一条巷道去，下一条回）。它决定拣货和上架的顺序。
6. 你填的属性（尺寸、容量、温度、管控、可放危险品、混放）会套用到所有库位。
7. **预览**（`view.location_generate_preview`）在创建任何东西之前显示编码和顺序。然后点 **生成**。

已存在的库位会被跳过；每次操作上限 20,000 个。服饰场景的示例（一格一个 SKU 的拣货位，蛇形路线）：

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 3, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

### 2.6 库位的属性、尺寸和容量

在 **库位 → 层级** 中打开一个库位，修改它的数据（`location.update`；按清单、库区或巷道一次改多个用 `location.update_many`）：

| 属性 | 用途 |
|---|---|
| `heightCm`, `widthCm`, `depthCm`, `maxVolumeM3`, `maxWeightKg` | 物理容量；放不下的核心会拒绝 |
| `maxUnits`, `capacityUom` + `capacityUomQty` | 按件或按箱计的容量（“8 条轮胎”“4 箱”） |
| `temperatureClass` | `ambient`、`refrigerated`、`frozen` |
| `controlled` | 笼区：只存管控商品 |
| `hazmatApproved` | 可放危险品 |
| `allowMixedItems`, `allowMixedLots`, `allowMixedOwners`, `allowMixedExpiry` | 哪些可以混放 |
| `floorHeightCm` | 离地高度：黄金区和重物、按高度限重的规范都要用（没填时取所在货架那一层的高度） |
| `kind` | 物理类型：`pallet_single` 和 `pallet_double` 中放入的货要在托盘上（第 2.11 节） |
| `pickSequence`, `putawaySequence` | 行走顺序 |

核心的典型提示：“库位 X 容量不足：已占用 40/50。”

### 2.7 隔间（细分一个库位）

```mermaid
flowchart LR
  A(["库位"]) --> B["拆分为隔间"]
  B --> C(["每个隔间单独计数"])
  C --> D["合并隔间"]
  D --> E{"隔间都空了吗？"}
  E -->|否| X["被拒绝：先清空"]
  E -->|是| A
  C -.->|不合并就再拆分| Y["被拒绝"]
```

一层隔板分干区和湿区、一个地面货位分两个位，或者一个笼子里放几个托盘格：

1. **存储规则 → “相容性”标签页 → 把库位拆分为隔间**（`location.subdivide`）。
2. 填写库位（必须是空的）和各隔间：后缀、尺寸、最大重量或最大件数，以及接受或拒绝哪些分组。页面上的简写：`S:SECO, H:HUMEDO`。
3. 生成 `R-01-S` 和 `R-01-H`，它们继承库区、层、温度和各项标志。母库位不再接收库存（“库位 R-01 已拆分为隔间：请存放到 R-01-H、R-01-S”）。

撤销：`location.merge_compartments`（隔间必须是空的）。隔间不能再拆分，已拆分的库位不先合并也不能再拆。

### 2.8 固定库位与补货

```mermaid
flowchart LR
  A(["location.slot_set：<br/>商品、最小值和最大值"]) --> B{"填了最小值和最大值吗？"}
  B -->|是| C["同时创建补货规则"]
  B -->|否| D["只把库位专用于该商品"]
  C --> E(["低于最小值时，<br/>生成补货任务"])
```

**库位 → 打开库位 → 固定库位**（`location.slot_set`）：把库位专用于一个商品，设最小值和最大值。两个都填时，还会创建补货规则（`replenish.rule_set`，它另外还接受每箱数量）。`location.slot_clear` 用来取消。

### 2.9 封锁

```mermaid
flowchart LR
  A(["location.lock：<br/>方向和原因"]) --> B{"方向"}
  B -->|inbound| C["不能进"]
  B -->|outbound| D["不能出"]
  B -->|both| E["不进不出"]
  B -->|frozen| F["谁都不能动"]
  C --> G["location.unlock 并填备注"]
  D --> G
  E --> G
  F --> G
  G --> H(["解除"])
```

![封锁](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

**库位 → “封锁”标签页**（`location.lock` / `location.unlock`）：

- 方向：`inbound`（不能进）、`outbound`（不能出）、`both`、`frozen`（冻结：谁都不能动，就像全盘时那样）。
- 原因：`damaged`、`count`、`maintenance`、`quality`、`security`、`other`。
- 解除时要填备注（至少 5 个字符）；如果指明原因，只解除该原因的封锁。

### 2.10 库位类型

`location_type.create`（例如“选取式货架”“地面”“冷间”）。用于按库位类型设定设置值（设置里的 `location_type` 层级）。

### 2.11 库位安全规范（高位货架、重量和尺寸）

问题是：在货架很高的仓库里，怎样防止很重或很高的东西被放到最上面？简单回答：每一次移动（直接收货到库位、上架、移库、补货、导入、调整）都要经过同一套目的库位规则，建议上架用的也是这套规则。规范分两类：

- **物理限制**：永远不能超过，没有例外。库位的重量、体积和件数；按厂家铭牌，每对横梁（层）和每个开间或立柱片的承重；货物单元放得进货格；以及叉车在该高度能承受的重量。
- **策略规范**：重物放低（按 cm 高度或按层）、最大堆码高度，以及“拦截”模式下的数据缺失。主管可以批准一次例外，须填原因，有效几个小时、可用若干次；每次使用都记入审计。

```mermaid
flowchart TD
  A(["有东西要放进一个库位"]) --> B{"是否满足库位的容量：<br/>重量、体积、件数和托盘数？"}
  B -->|否| X["被拒绝：物理限制。<br/>提示会告诉你哪个库位可以"]
  B -->|是| C{"是否满足货架承重：<br/>铭牌上的层、开间和立柱片？"}
  C -->|否| X
  C -->|是| D{"转个方向能放进去吗？<br/>设备在该高度能承受吗？"}
  D -->|否| X
  D -->|是| E{"是否符合重物放低<br/>和最大堆码高度？"}
  E -->|否| F{"有没有主管批准的<br/>有效例外？"}
  F -->|否| Y["被拒绝，附建议库位<br/>以及怎样申请例外"]
  F -->|是| G["使用例外：<br/>次数减一，记入审计"]
  E -->|是| H{"缺少核查所需的数据？<br/>重量、尺寸、铭牌或层"}
  G --> H
  H -->|否| OK(["放入"])
  H -->|是，提醒模式| W(["放入，回应中附提醒"])
  H -->|是，拦截模式| F
```

每条规范查什么、数据从哪里来、出厂默认值：

| 规范（代码） | 类型 | 使用的数据 | 设置与出厂默认值 |
|---|---|---|---|
| 库位重量（`capacity_weight`） | 物理 | 库位的 `maxWeightKg`；`rack.create` 按该层承重除以位数算出 | 始终生效 |
| 层承重（`rack_level_load`） | 物理 | 每对横梁的承重：铭牌上该层的值（`levelLoadsKg`）或通用值（`levelLoadKg`） | 货架有该数据时始终生效 |
| 开间或立柱片承重（`rack_bay_load`） | 物理 | `bayLoadKg` 和 `frameLoadKg` 中较小的一个 | 货架有该数据时始终生效 |
| 放得下（`fit_dimensions`） | 物理 | 库位的净高、宽、深，对比放入的单元（件、箱或托盘，含托盘高度） | `location.fit_check` = 是；`location.fit_clearance_cm` = 0；`location.pallet_base_height_cm` = 15 |
| 设备按高度的承重（`unit_weight_height`） | 物理 | 一次举升的重量（最多一个托盘），对比叉车的额定载荷铭牌 | `location.max_unit_kg_by_height` = 空（不检查） |
| 按高度限制重物（`heavy_height`） | 策略 | 单件 `location.heavy_item_kg`（23 kg）及以上；库位或其所在货架层的底面高度 | `location.heavy_max_floor_height_cm` = 0（不限） |
| 按层限制重物（`heavy_level`） | 策略 | 库位所在层：`01` = 1，`A` = 1 | `location.heavy_max_level` = 0（不限） |
| 堆码高度（`load_height`） | 策略 | 托盘货物连同空托盘的高度 | `location.max_load_height_cm` = 0（不限） |
| 数据缺失（`safety_data_missing`） | 策略 | 商品没有重量或尺寸、货架没有铭牌、库位既没有高度也没有层 | `location.safety_missing_data` = `warn`（提醒并放行） |

所有设置都是多级的（第 7 节）：组织、仓库、库区、库位类型和库位；重物和堆码的设置还可以按类别、品类和商品设定。货架的设置（铭牌）放在货架本身。

**为什么是这些出厂值。** “放得下”默认开启，因为只有库位和商品都有尺寸时它才检查：没有尺寸就什么都不拒绝，只提醒。“数据缺失”默认是提醒，让你第一天就能看到缺什么，又不耽误作业。重物、堆码和设备这几条默认关闭，因为它们取决于你的货架、你的叉车和你的作业方式：搁板货架的第 3 层可能离地 90 cm，而托盘货架的第 3 层可能在 4 m。出厂就打开，会拒绝合理的上架。

**怎样开启一套保守的规范**（建议上线时就做）：

1. 录入每个货架的铭牌（见下文）。没有铭牌，系统不知道它能承受多少，每次移动都会提醒你。
2. 人工搬运的重物：在仓库层级设 `location.heavy_max_level` = 2 或 `location.heavy_max_floor_height_cm` = 150，并设 `location.heavy_item_kg` = 23（NIOSH 提举公式中的负荷常数）。按你各层的实际高度调整这个数：目的是人工搬运的东西不要放到肩膀以上。
3. 叉车：照抄在该库区作业的设备的剩余额定载荷铭牌，例如前移式叉车：

   ```json
   { "key": "location.max_unit_kg_by_height", "scopeKind": "zone", "scopeCode": "RACK", "warehouseCode": "CDMX1",
     "value": [ { "upToCm": 450, "maxKg": 1600 }, { "upToCm": 800, "maxKg": 1200 }, { "upToCm": 1050, "maxKg": 900 } ] }
   ```

   超过最后一段时按最后一段计。要留余量：系统加的是商品的重量，不含空托盘。
4. 堆码高度：按你的托盘和运输设 `location.max_load_height_cm`（例如 180）。
5. 等所有数据都齐了，在高位货架库区把 `location.safety_missing_data` 提高到 `block`。

**演示数据里是开着的；出厂设置仍是关闭的。** 新安装时，重物、堆码和设备这几条规范是关闭的（见上表）。演示数据（`pnpm db:seed`）用下表的值把它们打开，方式和管理员一样，用的是 `setting.set` 和 `rack.create`：

| 项目 | 演示中的值 | 设在哪里 |
|---|---|---|
| `location.heavy_item_kg` | 23 | 组织 `DEMO` |
| `location.heavy_max_level` | 2（演示的货架第 2 层从 150 cm 开始，这是同一件事的另一种说法） | 组织 `DEMO` |
| `location.max_load_height_cm` | 180 | 组织 `DEMO` |
| `location.max_unit_kg_by_height` | 第 3 步那台前移式叉车的铭牌：450 cm 以下 1,600 kg，800 以下 1,200，1,050 以下 900 | 货架库区：`REF` 的 `STO` 和 `ALI` 的 `SECO` |
| 每个货架的铭牌（`rack.create`） | 开间 270 x 110 cm，高 450 cm，3 层，底面分别在 0、150 和 300 cm；`levelLoadsKg` 2,000 / 2,000 / 1,500，`frameLoadKg` 5,500 | 这些库区的 10 个开间 |
| `location.safety_missing_data` | `warn`（出厂值） | |

用层而不用 150 cm，是因为演示里的搁板货架没有录入高度：按高度的话，每次往搁板上移货都会提醒缺数据。演示里的所有商品都有单件重量和尺寸，其中两种故意设成重物：`ALI-AZUCAR-50K`（50 kg 一袋）和 `REF-TAMBOR-CAM`（45 kg 的刹车鼓）。期初库存把它们放在货架的第 1 层和第 2 层，因为期初导入也要经过这些规范。各行业场景（`pnpm seed:nicho`）按仓库打开同样三条规范，但没有叉车铭牌，因为它们的搁板货架没有高度；在那里，如果商品的公开资料没给重量，往高层移动时会留下数据缺失的提醒。规模测试场景（`pnpm seed:escala`）保持出厂设置：它们是衡量性能的标尺。

实际效果是这样的。作业员想把一袋货放到第 3 层，扫码枪拒绝了，并给出一个可以放的库位，在下面，和建议上架给出的库位相同：

![扫码枪：50 kg 的袋子放不进第 3 层，建议下面的库位](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/normas-seguridad-rechazo.png?raw=true)

拒绝提示的全文是：“ALI-AZUCAR-50K 是重物（每件 50 kg），S-01-03-01 在第 3 层；重物只能放在第 2 层及以下。建议：S-04-01-01 可以放。如果确实需要，主管可以填写原因批准一次例外（safety_exception.grant）。”建议的库位取决于那天袋子在哪里；总是在第 2 层及以下。

同样的检查，不移动任何东西，在 存储规则 › 库位安全 › “能放在这里吗？”：

![存储规则：库位安全，能放在这里吗？](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-seguridad-ubicacion.png?raw=true)

**货架的厂家铭牌**（`rack.set_load_data`，`rack.create` 里也有）：

```json
{ "warehouseCode": "CDMX1", "aisleCode": "P", "code": "01",
  "levelLoadsKg": [2000, 2000, 1500, 1200], "bayLoadKg": 6000, "frameLoadKg": 5500,
  "manufacturer": "Marca del rack", "plateReference": "Folio de la placa" }
```

`levelLoadsKg` 从下往上排；缺某一层时用 `levelLoadKg`。一片立柱承担它所连接的每个开间的一半；所以开间的承重永远不超过一片立柱能承受的重量，这样就没有任何立柱片会超载。货架里没有设最大重量的库位，取所在层承重除以位数。修改会连同原值一起记入审计。

**货物单元要放得下。** 检查的是这个数量能凑成的最大完整单元：移动一托 400 件，查的是托盘；40 件、每箱 20 件，查的是箱子；5 件，查的是单件。在托盘位上，不是托盘的货要放在托盘上（加上托盘高度，按 TI × HI 方案还要加上箱子占的层数）。货物总可以在底面上转向；只有商品允许时才能放倒（单件看 `item.this_side_up`，箱子看“此面朝上”；托盘永远不能放倒）。如果某个尺寸录错了，提示会要求更正主数据：物理上放不进去的东西没有例外。

**例外**（主管；权限 `safety_exception.*`）：

```json
{ "warehouseCode": "CDMX1", "locationCode": "P-01-03-02", "rule": "heavy_level", "sku": "MANCUERNA-25",
  "reason": "Se sube con montacargas y canastilla certificada", "hours": 8, "maxUses": 1 }
```

- `rule` 只接受 `heavy_height`、`heavy_level`、`load_height` 和 `safety_data_missing`。为物理限制申请例外，会得到回复“这是物理限制：永远不能超过，没有例外”。
- 不填 `sku` 时，对该库位的任何商品都有效。
- 原因必填（10 个字符以上）；到了指定的小时数（默认 8，最多 72）或用完次数即失效。
- `view.safety_exceptions` 显示谁批准的、为什么、用了几次、是否仍有效；`safety_exception.revoke` 填原因后撤销。
- 建议上架从不使用例外：只建议不靠例外就能通过的库位。

**“为什么放不进这里？”** `view.location_safety` 不移动任何东西，检查某商品的一定数量对某库位：放入的是什么单元及其尺寸、库位的高度和层、拒绝它的规则、是否允许例外，以及数据缺失的提醒。

盘点和差错更正记录的是已经在那里的东西：这些规范不会拦截它们，只留下提醒，以便重新上架。

---

## 3. 商品

### 3.1 类别、品类和分组：分别是什么

现场没人会说“这个 SKU 不能和那个放一起”；大家说的是“湿货不能和干货放一起”。所以商品有三种分类方式：

| | 是什么 | 示例 | 命令 |
|---|---|---|---|
| **类别** | 作业角度的分类；层级自由。决定行为（FEFO、隔离、温度）。 | 药品 > 冷链 | `item_class.create`（带 `parentCode`） |
| **品类** | 采购和销售角度的分类：部门 > 品类 > 子品类。 | 杂货 > 谷物 > 大米 | `item_family.create`, `item.family_assign` |
| **存储分组** | 养护或风险标签；一个商品可以有多个。隔离规则写在分组之间。 | 干货、湿货、化学品、过敏原：花生 | `storage_group.create`, `storage_group.assign` |

商品继承其类别和品类的设置，以及类别和品类的分组。继承来的分组可以**移除**（`storage_group.assign` 加 `mode: "exclude"`）：番茄在“杂货”里，杂货是“干货”，但番茄是“湿货”。

![存储规则：品类](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

**一步一步来（存储规则页面）：**
1. **品类** 标签页 → **新建**：层级（部门、品类或子品类）、编码、名称和上一级父节点。直接挂在部门下面的子品类会被拒绝。
2. **分配商品**：SKU 清单和品类。
3. **分组** 标签页 → **新建分组**：编码、名称、分类（`temperature`、`moisture`、`food_safety`、`allergen`、`chemical`、`hazard`、`odor`、`value`、`fragile`、`size`、`pharma`、`status`、`other`）和首选上架库区。
4. **分配或移除分组**：针对某个商品、类别或品类。
5. **按商品** 标签页：输入一个 SKU，页面会显示它有哪些分组、从哪里继承来的，以及它的上架偏好（“这件商品为什么放在那里？”）。

### 3.2 新建商品

```mermaid
flowchart TD
  A(["item.create 或数据迁移第 40 步"]) --> B["SKU、描述、货主和类别"]
  B --> C["基本单位、管控项：<br/>批次、效期、序列号"]
  C --> D["尺寸、重量、温度、<br/>危险品、管控品"]
  D --> E["包装规格和条码"]
  E --> F["试运行"]
  F --> G{"有效吗？"}
  G -->|管控效期却不管批次、称重商品<br/>没有标称重量、缺少<br/>必填字段| H["拒绝并说明原因"]
  H --> B
  G -->|是| I(["执行：商品已创建"])
```

**命令 → `item.create`**（或在数据迁移里用文件导入，第 40 步）：

| 字段 | 用途 |
|---|---|
| `sku`, `description` | 标识 |
| `ownerCode` | 货主（在 3PL 中就是客户）；不填则为默认货主 |
| `itemClassCode` | 类别 |
| `baseUom` | 计数单位（`PZA`、`KG`……） |
| `lotControlled`, `expiryControlled`, `serialControlled` | 管控项；管控效期必须同时管控批次 |
| `weightKg`, `lengthCm`, `widthCm`, `heightCm` | 基本单位的尺寸 |
| `temperatureClass` | `ambient`、`refrigerated`、`frozen` |
| `hazardClass` | 联合国危险品类别（“3”“5.1”“8”） |
| `controlled` | 管控品（精神类药品、放笼区的高价值商品） |
| `catchWeight` | 称重商品（需要标称 `weightKg`） |
| `barcodes` | 单件的条码；用文件导入时用 `\|` 分隔 |
| `uoms` | 包装规格（第 3.3 节） |
| `attributes` | 自由数据（`{"talla": "27", "temporada": "Permanente"}`） |
| `customFields` | 经过校验的自定义字段（第 10 节） |

之后修改：`item.update`。归档（须无库存）：`item.archive`。

### 3.3 包装规格：件、中包、箱和按 TI × HI 码放的托盘

```mermaid
flowchart LR
  A(["件"]) --> B["中包：N 件"]
  B --> C["箱：N 个中包"]
  C --> D["托盘：每层 TI 箱<br/>× HI 层"]
  D --> E{"TI × HI、高度和重量<br/>与托盘对得上吗？"}
  E -->|否| F["码盘时拒绝或提醒"]
  E -->|是| G(["可以收货和码盘"])
```

**命令 → `item.uom_set`**（或新建时写在 `uoms` 里）。每一级都有换算系数（包含的件数）、尺寸、毛重和自己的条码（箱子的 GTIN-14 不是单件的 EAN）。

- **箱**：`stackLimit`（上面能压几箱；0 = 不能堆码）和 `thisSideUp`（“此面朝上”）。
- **托盘**：`ti`（每层箱数）和 `hi`（层数）。系统要求 TI × HI × 每箱件数 = 托盘的换算系数，对不上时会把算式告诉你：“每层 10 箱 × 4 层 × 8 件 = 320，不是 328”。
- 换算系数逐级增大，每一级都是上一级的整数倍。

真实示例（Van Camp's Pork and Beans 8 oz，厂家资料见 `docs/procesos/contenedores.md`）：一箱 24 罐，40.96 × 27.78 × 7.94 cm，6.739 kg；一托 9 × 15 箱 = 3,240 罐。

```json
{ "sku": "VC-PB-8", "uom": "CJA", "factor": 24, "level": "case",
  "lengthCm": 40.96, "widthCm": 27.78, "heightCm": 7.94, "weightKg": 6.739 }
{ "sku": "VC-PB-8", "uom": "TAR", "factor": 3240, "level": "pallet", "ti": 9, "hi": 15 }
```

在收货、拣货、盘点、调整、状态变更和货主变更中，扫箱码都会自动换算成件。`view.item_packaging` 视图显示包装层级；**容器 → 码盘：TI × HI 方案** 会按最大高度和最大重量计算码放方案。

### 3.4 条码

`item.barcode_add`：添加一个与某单位（件、箱、托盘）绑定的条码。同一个条码不能属于两个商品。作业员扫不出来时，由设置 `inbound.allow_keyed_entry` 决定能否手动输入（默认可以；对管控品可按类别关闭）。

### 3.5 批次、序列号和效期

- **批次**：收货时录入；由周转设置决定先出哪一批。
- **效期**：必须同时管控批次。收货的最短剩余效期（`inbound.min_shelf_life_days`）和拣货的最短剩余效期（`outbound.min_remaining_shelf_life_days`），以及到货效期不足时怎么办（`inbound.short_shelf_life_action`）。
- **序列号**：一件一个序列号；核心会拒绝重复或缺失的序列号。退货时，由 `returns.unknown_serial_action` 决定不是从本仓库发出的序列号怎么处理。
- 更正录错的效期：`inventory.lot_update`（修改前后的值都记入审计）。

### 3.6 称重商品

按公斤卖的鸡肉、奶酪或肉类：`catchWeight: true`，加上标称重量。拣货时录入实际重量（`item.catch_weight_capture`：默认 `required`），并与容差 `item.catch_weight_tolerance_pct`（10%）比较。另一种做法，即冷链场景的做法：基本单位用 `KG`，数量带小数。

### 3.7 危险品

1. 在商品上填联合国危险品类别（`hazardClass`）。
2. 标出可放危险品的库位（`hazmatApproved`）。
3. 在仓库、库区、类别或商品上打开 `location.hazmat_requires_approved_location`（默认关闭）。
4. 用 `hazard.incompatibility_set` 声明各类别之间的不相容（`separation`：`location` 或 `zone`）。保存时，会提醒已经放在一起、违反该规则的货物。

核心的提示（汽配场景）：“REF-LTH-24F-710 是危险品（第 8 类），库位 A-01-01-01 未标记为可放危险品”。

### 3.8 温度

商品和库位都有温度类别；开启 `location.enforce_temperature_class` 时，冷冻品放不进冷藏库位。收货时：`inbound.require_temperature`、`inbound.temperature_range_c`（`{"min": 2, "max": 8}`）和 `inbound.temperature_out_of_range_action`（`reject` 或 `quarantine`）。

### 3.9 管控品

`controlled: true` 的商品只能存放在 `controlled` 库位（它的隔离也一样）。可以和双重扫码、“只限一个角色”这类自定义规则搭配使用（第 [9.8](#98-内置模板) 节）。

### 3.10 搬运要求与容器

- `item.handling_set`：易碎（放上面，绝不压在重物下面）和“单独装箱发货”。
- 容器目录（`carton.type_set`）：箱子、周转箱、笼车、托盘和集装箱，含内尺寸、皮重、最大重量、装载后最大高度、可以伸出多少，以及尺寸的来源（`standard`）。`nestRank` 决定什么套在什么里面。
- 目录里的真实托盘：GMA 48 × 40 in（1219 × 1016 mm）、欧标 1200 × 800 mm（EN 13698-1）和 ISO 1200 × 1000 mm（`pnpm seed:productos`）。
- LPN 和托盘的设置：`lpn.allow_mixed_items`、`lpn.allow_mixed_lots`、`lpn.allow_mixed_owners`、`lpn.label_format`（`free` 或 SSCC）配合 `lpn.sscc_company_prefix` 和 `lpn.sscc_extension_digit`、`pallet.max_height_cm`、`pallet.max_weight_kg`、`pallet.limit_check`（拦截或提醒）、`pallet.mix_scope`、`pallet.heavy_bottom`、`pallet.layer_fill_pct`、`pack.box_capacity_check`、`outbound.carton_fill_pct`。

LPN（贴了标签的托盘或箱子）里面可以装其他 LPN：一个托盘连同它上面的箱子（子 LPN），每个都有按商品和批次的明细。这些在 **容器** 里操作，详见 `docs/procesos/contenedores.md`。

---

## 4. 货主与合作方

### 4.1 库存货主（3PL 和商户）

```mermaid
flowchart LR
  A(["owner.create"]) --> B["访问范围限于该货主的用户"]
  B --> C(["每人只看到自己的：<br/>在数据库层面隔离"])
  A -.->|变更货主或归档| D["一律要审批"]
```

**货主**就是库存属于谁：本公司、物流服务商（3PL）的每个客户，或者共用装卸区和仓库的购物中心里的每家商户。

1. **命令 → `owner.create`**：编码和名称。
2. 登记商品时填它的 `ownerCode`。每个商品只属于一个货主，所以设置里的“商品”层级其实就是“商品-货主”。
3. 想让购物中心的某家商户只能存放在自己的笼区：在库位或库区上设 `inventory.location_owner_codes`，填允许的货主清单。
4. 库位只有在 `allowMixedOwners` 时才能混放货主；LPN 只有在 `lpn.allow_mixed_owners` 时才能混放。
5. 不移动货物、把库存从一个货主转给另一个：`inventory.owner_change`（一律要审批）。
6. 归档货主（须无库存）：`owner.archive`，一律要审批。

### 4.2 合作方：供应商、客户和承运商

`partner.create`，`kind` 为 `supplier`、`customer` 或 `carrier`。每个客户的要求单独配置：

| 要求 | 命令 |
|---|---|
| 自己的周转方式、最少剩余天数和最低剩余效期百分比（例如 75 = 到货时须剩 3/4 的效期） | `customer.rotation_set` |
| 接受的超拣百分比、缺货决策（`ship_partial`、`backorder`、`cancel_line`）以及是否接受替代品 | `order.customer_policy_set` |
| 某商品允许的替代品（对所有客户或某一客户） | `order.substitute_set` |
| 托盘类型、最大高度和重量，以及是否接受混装托盘（也可按承运商设） | `pallet.rule_set` |

某厂商对供应商的真实托盘规定：GMA 48 × 40 或 1200 × 1000，不含托盘货高低于 48 in，重量低于 1,000 lb（455 kg），不得伸出托盘，重货在下。录入方式如下：

```json
{ "partnerKind": "customer", "partnerCode": "CLI-48IN", "palletTypeCode": "GMA-48X40",
  "maxHeightCm": 135.9, "maxWeightKg": 455, "allowMixedItems": true }
```

---

## 5. 用户、角色与权限

![角色与权限](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/roles.png?raw=true)

### 5.1 角色

```mermaid
flowchart TD
  A(["角色与权限"]) --> B{"新建还是复制？"}
  B -->|新建角色| C["按流程勾选权限"]
  B -->|复制为……| C
  C --> D["保存角色"]
  D --> E{"保护规则？"}
  E -->|改 admin 角色，或非管理员用 *| X1["被拒绝"]
  E -->|会导致没有在职管理员| X2["被拒绝"]
  E -->|没问题| F(["角色已保存"])
  F -.->|归档仍有用户的角色| X3["被拒绝：先把用户移走"]
```

基础角色：`admin`（全部）、`supervisor`、`operator`、`yard`（门岗和挪车司机）、`auditor`（全都能看，什么都不能改）和 `integration`（外部系统）。

**系统管理 → 角色与权限：**
1. **新建角色**，或以现有角色为基础 **复制为……**（以“主管”为基础建“夜班主管”）。
2. 勾选按流程分组的权限（入库、库存、出库、场院、退货……）。“整个流程”保存的是通配符（`pick.*`），以后新增的权限也包括在内。
3. **保存角色**（`role.upsert`）。页面会列出谁拥有每个角色。

保护规则：不能让组织没有在职管理员；仍有用户的角色不能归档（`role.archive`）；只有管理员才能改 `admin` 角色或创建带 `*` 的角色。权限目录来自 `view.permission_catalog`。

### 5.2 用户

```mermaid
flowchart LR
  A(["user.create：用户名、姓名、<br/>临时密码、角色"]) --> B["访问范围：5.3"]
  B --> C["首次登录：修改密码"]
  C --> D{"其角色要求两步验证吗？"}
  D -->|是| E["在个人资料里开启"]
  D -->|否| F(["开始作业"])
  E --> F
  F -.->|忘了密码| G["user.reset_password"]
  F -.->|因安全原因被冻结| H["user.unfreeze"]
  F -.->|离职| I["user.archive"]
```

`user.create`：用户名（小写字母、数字、点、连字符、@）、姓名、至少 10 个字符的密码、角色和访问范围。默认密码是临时的，登录时会要求修改。其他命令：`user.set_roles`、`user.reset_password`、`user.archive`、`user.unfreeze`。

### 5.3 按仓库和货主划定访问范围

```mermaid
flowchart LR
  A(["user.set_scope"]) --> B{"所有仓库？"}
  B -->|否| C["仓库清单"]
  B -->|是| D
  C --> D{"所有货主？"}
  D -->|否| E["货主清单"]
  D -->|是| F
  E --> F(["只能查看和操作范围内的：<br/>库存、订单、报表、计费"])
```

新建时或用 `user.set_scope` 设置：
- `warehouseCodes` + `allWarehouses`：能查看和操作哪些仓库。
- `ownerCodes` + `allOwners`：能查看和操作哪些货主（3PL 客户）。

访问范围受限的用户看不到其他货主的库存、订单、报表和计费，也只能为自己的仓库或货主创建自定义规则。

```json
{ "username": "ana.cliente1", "warehouseCodes": ["3PL"], "ownerCodes": ["CLIENTE1"], "allOwners": false }
```

### 5.4 两步验证（MFA）

```mermaid
flowchart TD
  A(["登录"]) --> B{"角色在 security.mfa_required_roles 里？"}
  B -->|是，且没有 MFA| C["个人资料：先开启再继续"]
  B -->|否| D(["开始作业"])
  C --> D
  A -.->|失败 5 次| E["锁定 15 分钟<br/>并在“安全”中提醒"]
  D -.->|更换两步验证| F["要求输入当前验证码"]
  D -.->|批准破坏性操作| G{"是通过 MFA 登录的吗？"}
  G -->|否| H["不能批准"]
  G -->|是| I(["批准"])
```

- 对 `security.mfa_required_roles` 里的角色是强制的（默认 `["admin", "*"]`；`"*"` 指任何拥有全部权限的角色，不管你给它起了什么名字）。建议：加上 `supervisor`。
- 要更换一个已经在用的两步验证，必须输入当前的验证码：被盗的会话无法替换它。
- 每个人在 **个人资料** 里自己开启（`me.mfa_begin` 和 `me.mfa_confirm`）。同一个验证码不能用两次。
- 失败五次会把用户锁定 15 分钟，并产生提醒。

### 5.4.1 异常活动提醒

```mermaid
flowchart LR
  A(["每分钟"]) --> B["统计最近 15 分钟：<br/>调整、归档、权限、<br/>导出、登录失败"]
  B --> C{"超过阈值吗？"}
  C -->|否| A
  C -->|是| D["在“安全”中提醒，并发出<br/>security.anomaly 事件"]
  D --> E["webhook 发到服务器外的<br/>邮箱或聊天工具"]
  D --> F(["检查后填备注处理"])
```

系统每分钟统计一次组织在最近 15 分钟里有多少次调整、归档、权限变更、报表导出和登录失败。任何一项超过阈值，**安全** 里就会出现一条提醒，说明有多少次、谁做得最多，同时向订阅的 webhook 发出 `security.anomaly` 事件（最好发到服务器之外的邮箱或聊天工具）。按你的作业情况调整阈值：年度盘点结账会有大量正当的调整；那天把阈值调高，或者填备注处理提醒。查询 `view.security_activity` 显示当前计数及对应阈值。

**会话时长。** `security.session_hours`（1 到 24 小时，默认 12）决定会话从登录或延长起持续多久，`security.session_warning_minutes`（默认 5）决定提前几分钟出现带“保持登录”的提醒。每个人可以在 个人资料 → 无障碍 里要求更早提醒。不管怎么延长，任何会话都不会超过 7 天。详见[无障碍手册](../accesibilidad.md)。

### 5.5 API 密钥

```mermaid
flowchart LR
  A(["apikey.create：最小权限、<br/>仓库和到期时间"]) --> B["只显示一次"]
  B --> C(["外部系统使用它"])
  C -.->|计划轮换| D["apikey.rotate：旧密钥<br/>还能用几个小时"]
  D --> C
  C -.->|泄露| E(["apikey.revoke：立即失效"])
```

给外部系统用：`apikey.create`，权限给到最小（非管理员不接受 `*`）、仓库可选、设到期时间（默认 365 天）。密钥**只显示一次**。`apikey.rotate` 创建新密钥，旧的还能用几个小时；`apikey.revoke` 立即让它失效。

### 5.6 按角色的表格视图

```mermaid
flowchart LR
  A(["调整表格"]) --> B["另存为…… → 适用于：整个角色"]
  B --> C{"你有 view_pref.role_default 吗？"}
  C -->|否| X["被拒绝：去申请权限"]
  C -->|是| D["勾选：设为该角色的<br/>初始视图"]
  D --> E(["整个角色都会打开它；<br/>每个人也可以有自己的"])
```

每个人都可以保存应用里各表格的视图（显示哪些列及其顺序、筛选、搜索和排序；见用户手册第 4.1 节）。系统管理员还可以准备**给某个角色用**的视图，并把其中一个设为进入时打开的视图：

1. 打开表格（例如 **订单**）并调整好：**列**、**筛选**，点列标题排序。
2. **另存为……** → 名称 → **适用于：整个角色……** → 勾选*设为该角色的初始视图* → **保存视图**。
3. 拥有该角色的所有人都会在 **视图 → 角色视图** 里看到它，进入时自动打开。每个人都可以**为自己**覆盖它（把自己的视图保存为初始视图）；角色视图不受影响。

进入表格时的顺序：个人的初始视图 → 所属某个角色的初始视图（按编码取第一个）→ 默认表格。

| 命令 / 查询 | 用途 | 权限 |
|---|---|---|
| `view_pref.save` | 保存或修改视图。带 `roleCode` 时属于角色；带 `isDefault` 时为初始视图。 | `me.view_pref`（所有带 `me.*` 的角色）；用 `roleCode` 还需要 `view_pref.role_default` |
| `view_pref.archive` | 归档一个视图（不会删除）。角色的视图只有拥有 `view_pref.role_default` 的人能归档。 | `me.view_pref` |
| `view.view_prefs` | 个人和所属角色的视图，以及每个表格打开哪一个。 | `me.view` |

`admin` 拥有 `view_pref.role_default` 权限（通过 `*`）。想让主管为自己的团队准备视图，就在 **角色与权限** 里把它加到主管的角色上。每次保存和归档都记入审计；每个表格每人或每个角色最多 30 个视图。

```json
{ "viewKey": "pedidos", "name": "Urgentes del día", "roleCode": "supervisor", "isDefault": true,
  "config": { "order": ["order_number", "status", "lines"], "hidden": ["created_at"],
              "filters": { "status": "released" }, "search": "", "sort": { "col": "priority", "dir": 1 } } }
```

### 5.7 平台语言与每个人的语言

```mermaid
flowchart TD
  A(["屏幕用哪种语言显示？"]) --> B{"这个人的账户里<br/>有语言吗？"}
  B -->|有| Z(["就用这个"])
  B -->|没有| C{"组织设置了<br/>ui.language 吗？"}
  C -->|有| Z
  C -->|没有| D{"安装环境<br/>指定了语言吗？"}
  D -->|有| Z
  D -->|没有| E(["墨西哥西班牙语"])
  B -.->|被管理员锁定| X["本人不能更改"]
```

应用支持六种语言、九个选项：`es-MX`（墨西哥西班牙语）、`es-419`（拉丁美洲西班牙语）、`en`、`en-GB`、`zh-CN`、`ja`、`pt-BR`、`pt-PT` 和 `de`。越具体的语言越优先，顺序如下：

1. **个人的语言。** 可以在登录界面、菜单最下方的选择器或**个人资料 → 语言**里选择；在通过 SSH 连接的扫码枪上，按 F7（或 Ctrl-G）。语言保存在个人账户里，换任何设备都会跟着走：换个浏览器、换部手机，或者用共用的扫码枪都一样。共用的扫码枪会切换成登录者的语言，不会沿用上一个人的。登录前在登录界面选的语言，登录时会保存到账户里。
2. **平台的语言**，由管理员为还没选语言的人设定。
3. **安装环境的语言**：构建网页端时的 `VITE_IDIOMA`、SSH 扫码枪的 `TERMINAL_IDIOMA` 和服务器的 `IDIOMA_POR_DEFECTO`。
4. 以上都没有时，使用**墨西哥西班牙语**。

登录前还没有账户：先看这台设备上选过的语言，再看安装环境的语言。应用不会根据浏览器猜测语言。

**平台语言。** **系统管理 → 设置**页面最上方有**语言**区块。选好默认语言后，会保存为组织级别的 `ui.language` 设置（和用 `setting.set` 设定的是同一个值）。要恢复为安装环境的语言，用 `setting.clear` 删除它。需要 `setting.set` 权限。只对还没选语言的人生效。

**某个人的语言。** 在同一区块的**某个人的语言**里：

1. 选择人员和语言。选**跟随平台语言**会清除此人原来设定的语言。
2. 如果不想让本人更改，勾选**不允许本人更改**。本人会看到语言选择器不可用，并提示语言已由管理员设定；在扫码枪上按 F7 时也会收到提示。
3. 保存。不锁定的话，本人以后可以自己更改语言。

也可以用命令 `user.set_language` 完成（`idioma` 为 `null` 表示跟随平台语言）：

```json
{ "username": "ana.cliente1", "idioma": "en", "bloquear": true }
```

| 命令 | 用途 | 权限 |
|---|---|---|
| `me.set_language` | 本人把自己的语言保存到账户。如果已被管理员锁定，会被拒绝。 | `me.set_language`（包含在 `me.*` 中） |
| `user.set_language` | 设定某个人的语言，并可选择锁定。 | `user.set_language`：出厂的 `admin` 角色有此权限，`supervisor` 没有 |
| `setting.set` 和 `setting.clear`（配合 `ui.language`） | 设定或删除平台的默认语言。 | `setting.set` |

如果想让主管设定自己团队的语言，在**角色与权限**里给其角色加上 `user.set_language`。每次更改语言都会记入审计记录。保存的内容（审计记录、事件）仍然是西班牙语；ZPL 标签上的固定文字使用安装环境的语言，而不是个人的语言。

---

## 6. 审批与四眼原则

```mermaid
flowchart TD
  A(["需要审批的命令"]) --> B["在“审批”中生成申请；<br/>暂不执行"]
  B --> C{"谁来决定？"}
  C -->|申请人本人| X1["不允许"]
  C -->|有权限的另一个人| D{"是破坏性操作或二级审批吗？"}
  D -->|是，但没有 MFA 或没有<br/>approval.high_value| X2["不能批准"]
  D -->|否，或条件满足| E{"决定"}
  E -->|批准| F(["按申请原样执行"])
  E -->|填原因驳回| G(["什么都不发生；记入审计"])
```

![审批](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true)

重大或敏感的操作不会在申请时就执行：它们会在 **作业 → 审批** 里生成一条申请。另一个人批准时（`approval.decide`），命令才在那一刻按申请原样执行。**谁都不能批准自己的申请。**

| 什么需要审批 | 什么时候 | 用什么设置调整 |
|---|---|---|
| 库存调整 | 数量或金额超过阈值 | `inventory.adjust_approval_threshold_units`（50）、`..._value`（10,000） |
| 大额调整（二级） | 超过第二道阈值：由拥有 `approval.high_value` 的人批准 | `inventory.high_approval_threshold_units`（500）、`..._value`（100,000） |
| 更正录入差错 | 超出时间窗口 | `inventory.correction_window_hours`（12） |
| 盘点差异 | 按数量或金额 | 同样的阈值 |
| 批量归档 | 一次达到 N 条 | `security.bulk_archive_threshold`（20） |
| 变更货主、销毁、归档货主 | 一律 | — |
| 期初库存导入和数据迁移的回滚 | 一律 | — |
| 装车单的部分关闭或重新打开；取消已装货的装车单 | 一律 | — |
| 启用会拦截、要求审批或要求填写数据的自定义规则 | 默认 | `rules.activation_requires_approval` |
| 动作为“要求审批”的自定义规则 | 规则条件满足时 | 规则本身 |
| 标记为“需要审批”的调整原因 | 每次使用该原因时 | `inventory.reason_set` |

还有一些四眼原则不经过“审批”，但同样要求由另一个人来做：解冻库存或批次（`inventory.release_requires_other_person`）、质检解除隔离、把别人封锁的库存恢复为可用，以及复盘（`count.recount_by_other_person`）。

---

## 7. 多级设置

```mermaid
flowchart TD
  A(["这项设置用哪个值？"]) --> B{"本仓库中的该商品"}
  B -->|有值| Z(["用这个值"])
  B -->|没有| C{"商品"}
  C -->|有值| Z
  C -->|没有| D{"类别及其上级类别"}
  D -->|有值| Z
  D -->|没有| E{"品类"}
  E -->|有值| Z
  E -->|没有| F{"库位、库位<br/>类型、库区"}
  F -->|有值| Z
  F -->|没有| G{"货主、仓库、<br/>组织"}
  G -->|有值| Z
  G -->|没有| H(["默认值"])
```

![设置](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ajustes.png?raw=true)

系统中每条可调整的规则都是一项**设置**，有一个默认值，可以在多个级别上设定。决定时，**有值的最具体级别**优先，顺序如下：

1. **本仓库中的商品**（`item_warehouse`）
2. **商品**（`item`），也就是商品-货主
3. 商品的**类别**，然后是它的上级类别（`item_class`）
4. **品类**：子品类 → 品类 → 部门（`item_family`）
5. **库位**（`location`）
6. **库位类型**（`location_type`）
7. **库区**（`zone`）
8. **货主**（`owner`）
9. **仓库**（`warehouse`）
10. **组织**（`org`）
11. 默认值

并不是每项设置都支持所有级别：每项设置会说明自己支持哪些（类别可用的地方品类也可用；商品和仓库都可用的地方，商品-仓库也可用）。

### 7.1 查看一个值从哪里来

1. **系统管理 → 设置**。在上方选择仓库。
2. 在“按商品查看”和“和库位”里输入一个 SKU，需要的话再输入一个库位。
3. 表格显示每项设置的当前值，以及 **来源** 列（取自哪个级别：`item_class`、`warehouse`、`default`……）。

### 7.2 修改一个值

```mermaid
flowchart LR
  A(["设置 → 更改"]) --> B["级别和编码"]
  B --> C["用 JSON 写值"]
  C --> D["试运行"]
  D --> E{"有效吗？"}
  E -->|值无效或该级别<br/>不支持| F["拒绝并说明原因"]
  F --> B
  E -->|是| G(["保存：记入审计"])
  G -.->|去掉它| H["setting.clear：恢复继承，7.3"]
  G -.->|撤销| I["setting.revert，7.4"]
```

1. 在该设置那一行点 **更改**。
2. 选择 **级别** 和该级别的 **编码**（类别编码、库区编码、SKU……）。库区和库位用的是上方所选的仓库。
3. 用 JSON 写值：数字（`90`）、加引号的文本（`"FEFO"`）、`true`/`false`、列表（`["GEN","CUA"]`）或对象（`{"min": 2, "max": 8}`）。
4. **试运行（不保存）** 只校验不保存；**保存** 才生效（`setting.set`）。无效的值会被拒绝并说明原因，该设置不支持的级别也一样（“不能在 zone 级别配置”）。

演示数据里的例子：综合商店用 FIFO，但它的“易腐品”类别用 FEFO，最短剩余效期 3 天：

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "value": "FIFO" }
{ "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": "FEFO" }
{ "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": 3 }
```

（在演示数据里，每个类别的编码前面都带着仓库编码：`MIX-PEREC`。）

商品-仓库级别的例子：同一个 SKU，在给门店供货的配送中心按 FEFO 出库，在汽配仓库按 FIFO 出库。级别 `item_warehouse`，编码 = 该 SKU（仓库就是你当前选中的那个）。

### 7.3 去掉一个值，恢复继承

`setting.clear`，带键名、级别和编码：该级别不再有值，改为继承上一级。

### 7.4 历史记录与恢复旧值

```mermaid
flowchart LR
  A(["view.setting_history"]) --> B["按编号选出那次修改"]
  B --> C["setting.revert"]
  C --> D{"之前是继承的吗？"}
  D -->|是| E(["恢复继承"])
  D -->|否| F(["恢复旧值"])
```

每次修改都会连同修改前后的值记入审计。

1. **命令 → `view.setting_history`**，带 `key`、`scopeKind` 和 `scopeCode`：列出谁、什么时候、旧值和新值，以及编号（`id`）。
2. **命令 → `setting.revert`**，带同样的数据，`auditId` = 你想撤销的那次修改的编号。它会恢复那次修改之前的值；如果之前是继承的，就恢复继承。恢复本身也会记入审计。

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "auditId": 1842 }
```

### 7.5 按流程列出的常用设置

完整清单（含说明和支持的级别）在页面上。下面这些是几乎每个仓库上线时都会检查的：

| 流程 | 设置 | 默认值 |
|---|---|---|
| 收货 | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` | 0，`approve` |
| | `inbound.unexpected_item_action`, `inbound.unknown_item_location` | `reject`，— |
| | `inbound.receive_to_quarantine`, `inbound.qa_inspection` | 否，不检验 |
| | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` | 0，`reject` |
| | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` | 否，—，`reject` |
| | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` | `warn`，30 |
| 上架 | `inbound.putaway_strategy` | `["fixed_location","consolidate","empty_location"]` |
| | `inbound.putaway_zone_codes`, `inbound.putaway_abc_zones` | — |
| | `inbound.putaway_ergonomics`, `inbound.putaway_golden_zone_cm`, `inbound.putaway_bulky_m3` | 是，70–140 cm，0.5 m³ |
| | `inbound.putaway_fill_preference`, `inbound.putaway_two_step`, `inbound.putaway_overflow_location` | `sequence`，否，— |
| 库位 | `location.heavy_item_kg`, `location.heavy_max_floor_height_cm` | 23 kg，0（不设上限） |
| | `location.pick_forbid_mixed_expiry`, `location.enforce_storage_groups`, `location.enforce_temperature_class` | 否，是，是 |
| 拣货 | `outbound.allocation_strategy`（`FIFO`、`FEFO`、`LIFO`、`FMFO`、`LOT`） | `FIFO` |
| | `outbound.min_remaining_shelf_life_days`, `outbound.allow_lot_swap` | 0，是 |
| | `outbound.over_pick_tolerance_pct`, `outbound.shortage_action`, `outbound.allow_substitution` | 0，`ship_partial`，否 |
| 包装 | `outbound.require_packing`, `outbound.pack_scan_each`, `outbound.pack_weight_check`, `outbound.pack_weight_tolerance_pct` | 否，否，`block`，5% |
| 库存 | `count.recount_tolerance_units`, `count.recount_by_other_person`, `count.event_triggers` | 0，是，全部四种事件 |
| | `inventory.require_reason_catalog`, `inventory.unit_cost` | 否，0 |
| 退货 | `returns.window_days`, `returns.rma_valid_days`, `returns.inspection_required`, `returns.restock_opened` | 30，30，是，是 |
| 装车 | `load.require_seal`, `load.seal_pattern`, `load.capacity_rule`, `load.stop_sequence_rule` | 是，`^[A-Z0-9-]{4,20}$`，`block`，`warn` |
| 安全 | `security.mfa_required_roles`, `security.bulk_archive_threshold` | `["admin", "*"]`，20 |
| 异常活动提醒 | `security.anomaly_window_minutes`, `security.anomaly_max_adjustments`, `security.anomaly_max_archives`, `security.anomaly_max_permission_changes`, `security.anomaly_max_exports`, `security.anomaly_max_failed_logins` | 15 分钟，40，20，10，15，20（设为 0 即关闭该项） |
| 自定义规则 | `rules.enabled`, `rules.activation_requires_approval`, `rules.eval_budget_ms` | 是，是，300 ms |
| RF 扫码枪 | `ui.rf_speed`（快捷方式：哪些步骤自动跳过；见 12.3） | 全部开启，只有 `skipPrefilledQty` 例外（仅在“上架”中开启） |

---

## 8. 存储规则

![相容性矩阵](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

存储规则决定**什么能和什么放在一起**、**放在库位的哪个部分**、**隔多远**、**按什么顺序上架**以及**按什么顺序出库**。每次移动（收货、上架、移库、拣货、补货、退货、导入）都会校验，上架建议用的也是同一套函数，所以它不会建议之后会被拒绝的库位。

### 8.1 隔离：相容性矩阵

```mermaid
flowchart TD
  A(["在两个分组之间设规则"]) --> B["间隔要求：同一库位、<br/>相邻、巷道、库区或下方"]
  B --> C["适用范围：组织、<br/>仓库或库区"]
  C --> D["保存"]
  D --> E{"已有库存<br/>违反该规则吗？"}
  E -->|是| F["提醒，并在“不符合规则的<br/>库存”里列出以便分开"]
  E -->|否| G
  F --> G(["每次移动都按<br/>最具体的规则校验"])
```

**存储规则 → “相容性”标签页 → 设置规则**（`storage_group.rule_set`）。每一对分组你都要选：

| 间隔要求 | 含义 |
|---|---|
| `none` | 允许（用于让某个库区或仓库取消一条通用规则） |
| `location` | 不能在同一库位（每个隔间单独算） |
| `adjacent` | 也不能相邻：货架的同一列（上下，因为会滴漏）、同一层相邻的开间，以及同一库位的兄弟隔间 |
| `aisle` | 不能在同一巷道 |
| `zone` | 不能在同一库区（房间、冷间、库房） |
| `below` | A 总是在 B 的下方，同一列 |

规则可以适用于整个组织、某个仓库（`warehouseCode`）或某个库区（`zoneCode`）；最具体的优先。保存时，页面会提醒**已经存放**且违反该规则的货；**不符合规则的库存**（`view.storage_conflicts`）一栏会把它们列出来，方便分开。

决策依据（细节和来源见 `docs/procesos/reglas-almacenaje.md`）：

| 货物 | 要与之隔开的 | 建议级别 | 来源 |
|---|---|---|---|
| 食品 | 清洁用品和化学品 | `zone`，至少 `adjacent` | NOM-251-SSA1-2009, 5.4.2 |
| 动物源生食 | 即食食品 | `below` | Food Code (FDA) |
| 干货 | 湿货 | `location` 或隔间 | NOM-251 5.4.1 和 5.4.4；食品安全实务 |
| 液态过敏原 | 不含该过敏原的货 | `below` | GCCA |
| 氧化剂（5.1） | 易燃品 | `zone` | Safe Work Australia |
| 酸 | 碱 | `location` | Safe Work Australia |
| 2 级和 3 级气雾剂 | 其他货物 | “仅限气雾剂”库区 | NYC Fire Code 第 28 章 |
| 隔离中或被拒收的药品 | 可售药品 | 状态 + “仅限隔离”库区 | WHO TRS 1025 附件 7 |

### 8.2 场地限制

在同一个标签页里（`storage_group.restrict`）：某个库区或库位“仅接受”（`only`）某些分组，或“不接受”（`deny`）另一些分组。例如：隔板的干区仅接受“干货”；食品库区不接受“化学品”。`storage_group.unrestrict` 用来取消。

### 8.3 上架

```mermaid
flowchart TD
  A(["已收货的行"]) --> B["按顺序尝试的策略：固定库位、<br/>合并、同批次、空库位、任意"]
  B --> C["首选库区、ABC<br/>和人体工学"]
  C --> D["上架类自定义规则"]
  D --> E{"有没有通过所有<br/>硬性规则的库位？"}
  E -->|有| F(["生成上架任务，<br/>附建议库位"])
  E -->|没有| G{"配置了溢出库位吗？"}
  G -->|是| H(["建议溢出库位，<br/>并给主管发提醒"])
  G -->|否| I(["生成没有目的地的任务，<br/>并提醒主管"])
  F -.->|两步上架| J["先到备货区，<br/>再到它的位置"]
```

决定把收到的货建议放到哪里的设置（第 7 节）：

1. **按顺序尝试的策略**（`inbound.putaway_strategy`）：`fixed_location`（它的固定库位）、`consolidate`（已有同一商品的地方）、`consolidate_lot`（已有同一批次的地方）、`empty_location`、`any_location`。
2. 按商品、类别或货主设的**首选库区**（`inbound.putaway_zone_codes`），以及按分组设的（分组的首选库区）。
3. **按库区的 ABC**（`inbound.putaway_abc_zones`）。
4. **人体工学**（`inbound.putaway_ergonomics`）：重物（≥ `location.heavy_item_kg`，23 kg）放最低处；大件（≥ 0.5 m³）放地面；A 类放黄金区（离地 70 到 140 cm，从腰到肩）。
5. **重物绝不放在 X cm 以上或第 N 层以上**（`location.heavy_max_floor_height_cm`、`location.heavy_max_level`），以及其他安全规范（第 2.11 节）：上架绝不会建议违反它们的库位，并且会把已经在途、要去每个库位的货算进去（已建议但未确认的上架）。
6. **填充偏好**（`inbound.putaway_fill_preference`）：先放部分占用的，还是先放空的。
7. **溢出与两步上架**：`inbound.putaway_overflow_location`、`inbound.putaway_two_step` 配合 `inbound.putaway_staging_location`。

不移动任何东西、只看系统会建议什么：`view.putaway_preview`。

### 8.4 周转

```mermaid
flowchart TD
  A(["给订单分配库存"]) --> B["策略：FIFO、FEFO、<br/>LIFO、FMFO 或 LOT"]
  B --> C["最短剩余效期：取设置和客户<br/>两者中更严格的"]
  C --> D["跳过冻结的批次<br/>和不符合要求的批次"]
  D --> E(["批次已分配"])
  E -.->|拣了另一个批次| F{"有 pick.rotation_override 吗？"}
  F -->|没有| G["被拒绝"]
  F -->|有| H(["填原因后接受，<br/>并记入日志"])
```

`outbound.allocation_strategy`：**FIFO**（收货日期）、**FEFO**（效期）、**LIFO**（最近收货）、**FMFO**（生产日期）和 **LOT**（批次号升序）。按客户设：`customer.rotation_set`（策略、天数和最低剩余效期百分比；设置和客户两者中更严格的最短剩余效期优先）。

不按周转顺序拣货：系统会拒绝；拥有 `pick.rotation_override` 权限的主管可以填原因接受，或者事先用 `allocation.force_lot` 重新分配。冻结的批次、最短剩余效期和客户指定的批次永远不能跳过。日志 `view.rotation_overrides` 记录了谁、什么时候、本该拣哪个批次、实际拣了哪个。

### 8.5 完整示例：易腐品和非易腐品混放的综合商店

一家便利店，或者购物中心的仓库，在同一组货架上存放杂货、乳制品和清洁用品。

1. 分组：`SECO`（moisture）、`HUMEDO`（moisture）、`QUIMICO`（chemical）、`ALIMENTO`（food_safety）。
2. 分配：`ALIMENTO` 给“杂货”品类和“乳制品”类别；`SECO` 给“杂货”品类；`HUMEDO` 给“乳制品”；`QUIMICO` 给“清洁用品”品类。番茄（在“杂货”里）移除 `SECO`，改设 `HUMEDO`。
3. 规则：在仓库级别设 `QUIMICO` ↔ `ALIMENTO` = `adjacent`（因为会滴漏，同一列也不行）；`SECO` ↔ `HUMEDO` = `location`。
4. 隔板 R-01 拆分为 `S:SECO, H:HUMEDO`。
5. 周转：仓库用 FIFO，易腐品类别用 FEFO，最短 3 天（第 7.2 节）。

现场的结果：把漂白水移到大米上方的隔板会被拒绝，并显示规则名称；移到另一组没有食品的货架就可以。

---

## 9. 自定义规则

![自定义规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true)

每个仓库都有一些任何系统出厂都不会带的规则：“漂白水绝不能放在大米上面”“给 X 连锁只发剩余效期 60 天以上的批次”“管控品要扫两次”。almacen-abierto 让你**不用编程就能加上这些规则**，在启用之前先用你的数据测试，还能恢复到以前的版本。

自定义规则**做不到**的事，就算配置错了也做不到：绕过核心规则、查看或改动别的组织或别的货主、删除数据、阻止盘点或人为差错的更正，或者把系统卡死（没有代码，也没有表达式；有大小和时间上限）。

### 9.1 自定义规则、设置，还是核心规则？

| 我需要…… | 用 |
|---|---|
| 为某个商品、类别、货主或仓库修改一个已有的值（用 FEFO 代替 FIFO、容差、效期天数） | **设置**（第 7 节） |
| 标准的物理限制（温度、危险品、容量、混放、固定库位、封锁） | **库位**和商品主数据：由核心校验 |
| 什么和什么放在一起 | **存储规则**（第 8 节） |
| 组合多项数据的自家规则（“客户 X 只要 FEFO 且剩余 60 天”“超过 20 件的调整要审批”“管控品要再扫一次”） | **自定义规则**（本节） |
| 规则语言做不到的事（计数、求和、比较两个字段） | **代码规则**（9.11） |

### 9.2 规则的组成部分

**什么时候检查（检查点）：**

| 检查点 | 代码 | 检查时机…… | 能做什么 |
|---|---|---|---|
| 移往某库位 | `location.validate` | 每次有货移入库位时 | 拦截、要求审批、要求填写数据、警告、允许 |
| 上架建议 | `putaway.suggest` | 建议把收到的货放到哪里时 | 优先或排除库区、层、类型、用途、巷道或库位 |
| 拣货时的分配顺序 | `allocation.order` | 给订单分配库存时 | 周转（FIFO、FEFO、LIFO）、最少天数、优先或排除库位 |
| 收货时 | `receive.validate` | 收货、退货、调拨 | 拦截、审批、填写数据、警告、允许 |
| 拣货时 | `pick.validate` | 确认拣货时 | 同上 |
| 包装时 | `pack.validate` | 装箱、关箱或完成装箱时 | 同上 |
| 发运时 | `ship.validate` | 关闭或发运装车单和订单时 | 同上 |
| 调整时 | `adjust.validate` | 调整、状态变更或货主变更 | 同上 |
| 任务分配 | `task.assign` | 生成任务时 | 优先级、只留给某个角色、派到某个库区 |

**条件（“如果……”）**：每个条件把一个字段和一个值比较；你可以要求*全部*满足或*任一*满足。没有条件时，规则总是适用。可用字段（视检查点而定）：
- 商品：`item.sku`、`item.description`、`item.class`、`item.classes`（类别及其上级）、`item.family`、`item.groups`、`item.temperature_class`、`item.hazard_class`、`item.controlled`、`item.lot_controlled`、`item.serial_controlled`、`item.weight_kg`、`item.volume_m3`、`item.base_uom`、`item.barcodes`、`item.codes`，以及任何自有属性 `item.attr.<nombre>`。
- 批次：`lot.code`、`lot.expiry_date`、`lot.days_left`、`lot.on_hold`。
- 库位：`location.code`、`.zone`、`.zone_kind`、`.role`、`.kind`、`.aisle`、`.level`、`.level_num`、`.temperature_class`、`.controlled`、`.hazmat_approved`、`.units`、`location.contents.skus`、`.classes`、`.owners`、`.hazard_classes`，以及同一巷道、同一货架**下方和上方放着什么**：`location.below.classes`、`location.above.classes`。
- 来源（`from_location.code`、`.zone`、`.role`）、`movement.type`、`movement.status`。
- 订单（`order.number`、`.priority`、`.customer`、`.carrier`、`.ship_date`）、任务（`task.kind`、`task.priority`）、`owner.code`、`warehouse.code`、`qty`、`time.hour`、`time.weekday`（1 周一 … 7 周日）、`time.date`、`actor.roles`、`actor.kind`、`command.name`、命令里的数据（`input.<campo>`），以及某条规则要求补填的额外数据（`data.<nombre>`）。

**运算符**：等于 / 不等于（`eq`、`neq`），属于其一 / 都不属于（`in`、`not_in`），大于 / 小于 / 介于（`gt`、`gte`、`lt`、`lte`、`between`），包含 / 不包含，以……开头 / 结尾，含有其中任一 / 都不含（`intersects`、`not_intersects`，用于列表），有值 / 没有值（`exists`、`not_exists`），为空 / 不为空。文本比较不区分大小写。如果某项数据不存在，“肯定式”比较结果为假，“否定式”比较结果为真。

**动作（“那么……”）**：`block`、`require_approval`、`warn`、`require_field`（可选 `mustMatch`）、`allow`、`exclude_locations`、`prefer_locations`、`rotation`、`min_days_left`、`set_priority`、`assign_role`、`assign_zone`。每个检查点只接受各自的动作。消息里可以用花括号引用字段：`No cabe {item.sku} en {location.code}`。

**适用于**：整个组织、某个仓库、某个货主（3PL 客户或商户）或某个库区。**优先级**：1 最先检查。**规则检查出错时**：*忽略并继续*（会记入历史）或*为安全起见阻止操作*。

### 9.3 一步一步创建规则

自定义规则的完整生命周期（9.3 到 9.6）：

```mermaid
flowchart TD
  A(["新建规则或用模板"]) --> B["检查点、如果……和那么……"]
  B --> C["保存为草稿：<br/>不起任何作用"]
  C --> D{"字段、运算符<br/>和动作都有效吗？"}
  D -->|否| B
  D -->|是| E["用你的数据模拟：9.4"]
  E --> F{"影响的范围符合预期吗？"}
  F -->|否| B
  F -->|是| G["测试中：只提醒，9.5"]
  G --> H{"几天下来没有意外？"}
  H -->|否| B
  H -->|是| I["启用"]
  I --> J{"会拦截、要求审批<br/>或要求填写数据吗？"}
  J -->|是| K["由另一个人批准启用"]
  J -->|否| L(["已启用"])
  K --> L
  L -.->|编辑| M["生成新版本并附备注"]
  L -.->|恢复到某个版本| N["rule.revert"]
  L -.->|暂停或归档| O["关闭但不会丢失"]
```

1. **系统管理 → 自定义规则 → 新建规则**，或从 **现成模板** 里选一个。
2. 填写编码和名称，选择 **检查时机**。
3. 在 **如果……** 里加条件；在 **那么……** 里加动作。“查看 JSON”会显示将要保存的确切内容。
4. **保存为草稿**（`rule.create`）。草稿不起任何作用。

### 9.4 模拟

1. 在规则里点 **模拟**（`rule.simulate`）。也可以不保存，直接模拟编辑器里现有的内容。
2. 选择用什么来模拟：最近的流水、命令、收货、未完成订单或未完成任务（最多 500 条），还可以加一个**手写的案例**（`item.classes = QUIM`、`location.below.classes = ALIM`）。
3. 页面会显示检查了多少条记录、会影响多少条、哪些商品和库位，在分配检查点还会显示原来出哪个批次、加了规则后出哪个。**什么都不保存**：结束时全部回滚。

```json
POST /api/commands/rule.simulate
{ "input": { "code": "CADENA-FEFO", "sample": { "source": "open_orders", "limit": 200 } } }
```

### 9.5 在实际作业中测试

**测试**（状态为*测试中*）：规则在现场运行，但只提醒：“测试中，规则 X 本会拦截：……”。花几天看看 **历史 → 运行记录**。测试中的规则绝不会阻止任何操作。

### 9.6 启用、修改、恢复、暂停

1. **开启**。如果规则会拦截、要求审批或要求填写数据，启用必须由另一个人批准（设置 `rules.activation_requires_approval`）：它会出现在 **审批** 里。
2. 修改：**编辑** → 生成新版本并附备注（`rule.update`）。
3. 恢复：**历史 → 版本 → 恢复到此版本**（`rule.revert`）。什么都不会删除：每个版本都保存着。
4. **暂停** 让它停止生效但不会丢失；**归档** 让它退役；**转为草稿** 让它回到草稿，慢慢编辑（`rule.set_status`）。
5. 紧急情况：在组织级别设 `rules.enabled = false`，会关闭所有自定义规则。

高级模式：“高级模式（JSON）”支持嵌套分组（`{"all": [...]}`、`{"any": [...]}`、`{"not": {...}}`）。保存时，服务器会拒绝不存在的字段、不适用于该字段的运算符、在该检查点不适用的动作、引用了不存在字段的消息、超过 6 层、超过 60 个条件或超过 16 KB 的规则，并告诉你要改什么。

### 9.7 多条规则怎样组合

```mermaid
flowchart TD
  A(["一条命令到达某个检查点"]) --> B["先过核心：<br/>核心规则不能跳过"]
  B --> C["按优先级执行自定义规则"]
  C --> D{"有规则说“允许”吗？"}
  D -->|有| E(["后面的规则不再检查"])
  D -->|没有| F{"最严重的结果优先"}
  F -->|拦截| G(["不执行"])
  F -->|要求审批| H(["在“审批”中待处理"])
  F -->|要求填写数据| I["页面要求填写，或 API<br/>返回 422 rule_needs_data"]
  I --> A
  F -->|警告| J(["执行，并附提醒"])
  C -.->|规则出错或耗时<br/>超过 300 ms| K["按它的 onError<br/>忽略或阻止"]
```

- 按优先级检查（1 最先；优先级相同时按编码）。
- 在校验类检查点，最严重的结果优先：**拦截** > **要求审批** > **要求填写数据** > **警告**，显示的是该严重程度下第一条规则的消息。
- **允许** 会让后面的规则不再检查：用于例外（优先级 10 “MUESTRAS-01 全部允许”，优先级 20 “易碎品不放地面”）。
- 在上架和分配检查点，排除条件累加，偏好按顺序应用，周转方式由第一条指定它的规则决定，最少天数取最严格的那个。
- 在任务检查点，第一条设定优先级、角色或库区的规则生效。

**要求补填数据**：`require_field` 会让命令停下，直到录入 `data.<nombre>` 或命令的某个字段（`input.temperatureC`）。RF 终端上会出现一个页面，列出要填的内容；通过 API 时，返回 `422`，带 `error.code = "rule_needs_data"`，补上 `"ruleData": {"segundo_escaneo": "..."}` 后重新发送。**必须匹配** 设为 `item.codes`，就实现了双重扫码。

**规则引擎的安全措施**：封闭的目录（不能写代码，也不能写用户自己的正则表达式）；每条规则 16 KB、6 层、60 个条件、10 个动作和 2,000 步；每个检查点的最长时间 `rules.eval_budget_ms`（300 ms）；在核心之后运行；盘点、更正和作废永远不会被拦截。权限：`rule.create`、`rule.update`、`rule.set_status`、`rule.revert`、`rule.simulate`（系统管理）；`view.rules`、`view.rule`、`view.rule_events`、`view.rule_catalog`（主管）。

### 9.8 内置模板

在页面上或用 `rule.create_from_template` 创建（创建后为草稿）：

| 模板（`template`） | 检查点 | 参数 | 行业 |
|---|---|---|---|
| `quimicos_sobre_alimentos` | 移入库位 | `chemicalClass`, `foodClass` | 综合商店、杂货 |
| `no_mezclar_clases` | 移入库位 | `classA`, `classB` | 食品、购物中心 |
| `fragil_no_en_piso` | 移入库位 | `attribute`, `floorLevel` | 电商、玻璃制品 |
| `cliente_fefo_dias` | 分配 | `customerCode`, `minDays` | 食品、医药 |
| `ajuste_mayor_supervisor` | 调整时 | `units` | 全部 |
| `ajustes_fuera_de_horario` | 调整时 | `fromHour`, `toHour` | 全部 |
| `controlado_doble_escaneo` | 拣货时 | — | 医药 |
| `temperatura_al_recibir` | 收货时 | — | 食品、医药 |
| `pesado_niveles_bajos` | 上架 | `weightKg`, `lowLevels`, `highLevels` | 汽配、饮料 |
| `cliente_urgente` | 任务 | `customerCode`, `priority` | 电商 3PL |
| `controlado_solo_rol` | 任务 | `role` | 医药 |

```json
{ "template": "cliente_fefo_dias", "code": "CADENA-FEFO",
  "params": { "customerCode": "CADENA1", "minDays": 60 },
  "scope": { "kind": "warehouse", "code": "ALI" } }
```

### 9.9 示例：综合商店（化学品绝不放在食品上方）

类别 `ALIM`（上级），下有 `ALIM-SEC` 和 `ALIM-HUM`；`QUIM`（1 L 含氯漂白剂、去油剂）。模板 **化学品不得放在食品上方**：

```json
{
  "when": { "any": [
    { "all": [ { "field": "item.classes", "op": "contains", "value": "QUIM" },
               { "any": [ { "field": "location.below.classes", "op": "intersects", "value": ["ALIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["ALIM"] } ] } ] },
    { "all": [ { "field": "item.classes", "op": "contains", "value": "ALIM" },
               { "any": [ { "field": "location.above.classes", "op": "intersects", "value": ["QUIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["QUIM"] } ] } ] }
  ] },
  "then": [ { "action": "block", "message": "Químicos y alimentos no van juntos ni con químicos arriba de alimentos: {item.sku} no puede ir a {location.code}." } ]
}
```

A-01-01-01 里有大米时，把漂白水移到 A-01-02-01（第 2 层）会被拒绝；因为 `ALIM-SEC` 是 `ALIM` 的子类别，所有子类别都覆盖到了。

### 9.10 示例：电商 3PL（只针对一个客户的规则）

1. 用商品的 `fragil` 属性实现**易碎品不放在地面层**：
   ```json
   { "when": { "all": [ { "field": "item.attr.fragil", "op": "eq", "value": true },
                        { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                        { "any": [ { "field": "location.level_num", "op": "lte", "value": 1 },
                                   { "field": "location.kind", "op": "eq", "value": "floor" } ] } ] },
     "then": [ { "action": "block", "message": "{item.sku} es frágil y {location.code} está a nivel de piso. Súbelo a un nivel más alto." } ] }
   ```
2. **紧急客户的任务优先**（优先级 5）。
3. **适用于：某个货主** 的规则：“X 店的箱子里要放礼品卡” → 检查点*包装时*，条件 `command.name eq pack.close`，动作 `require_field` `data.tarjeta_regalo`。只影响这个货主。

医药、冷链、服饰和汽配的示例在各自的手册里。

### 9.11 代码规则（写给程序员）

规则语言做不到时，就在本地层用 TypeScript 写，检查点、动作和保护措施都一样（返回值会被校验；抛出错误时按它的 `onError` 处理；在核心之后运行）。

```ts
// apps/server/src/local/ejemplo-regla.ts（摘要）
registerCodeRule({
  code: 'local.max_skus_surtido',
  name: 'Máximo 2 artículos distintos por ubicación de surtido',
  hook: 'location.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get }) {
    if ((await get('location.role')) !== 'pick') return null;
    const sku = (await get('item.sku')) as string;
    const skus = (await get('location.contents.skus')) as string[];
    if (skus.includes(sku) || skus.length < 2) return null;
    return [{ action: 'block', message: `La ubicación ya tiene ${skus.length} artículos distintos.` }];
  },
});
```

1. 复制 `src/local/ejemplo-regla.ts` 并修改。
2. 把它加到 `src/local/index.ts` 的 `loadLocalModules()` 里。
3. 参照 `test/reglas-propias.test.ts`（“regla en código”）测试。
4. 它会在页面上显示为“在代码中”的规则（只读）。

存储规则方面另外还有 `registerDestinationRule`、`registerPutawayRanker` 和 `registerAllocationOrder`（见 `docs/procesos/reglas-almacenaje.md` 和 [`docs/manual-tecnico.md`](../../manual-tecnico.md)）。

---

## 10. 自定义字段

```mermaid
flowchart LR
  A(["定义字段：<br/>实体、编码、类型"]) --> B["试运行"]
  B --> C["保存字段"]
  C --> D["出现在表单、<br/>数据迁移和报表里"]
  D --> E{"值有效吗？"}
  E -->|必填项为空或<br/>不在列表里| F["被拒绝"]
  E -->|是| G(["已保存"])
  C -.->|已经有值| H["不能改类型；<br/>归档会把它隐藏"]
```

![自定义字段](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/campos.png?raw=true)

你的作业需要、而系统没有自带的数据，和其他数据一样经过校验。

1. **系统管理 → 自定义字段 → 定义字段**（`custom_field.define`）。
2. 选择实体：商品、库位、货主、合作方、订单、订单行、ASN 或采购订单、收货单或 LPN。
3. 编码（小写字母、数字和下划线，以字母开头）、标签、类型（`text` 带最大长度，`number` 带最小值和最大值，`date`，`list` 带可选值，`boolean`）、是否必填，以及帮助说明。
4. **试运行**，然后 **保存字段**。

怎么用：
- 它们会自动出现在表单里（`item.create`、`location.update`、`order.create`……）。通过 API：`customFields: {"registro_sanitario": "123M2009 SSA"}`。缺少必填项或值不在列表里会被拒绝。
- 没有专门页面的记录（一个 LPN、一个订单行）：**录入或更正某条记录的值**（`custom_field.set_values`）。
- 数据迁移：每个字段一列，`customFields.<codigo>`（订单和 ASN 用 `lines.customFields.<codigo>`）。
- 自助报表：每个字段都是一列，带各自的筛选。
- 代码规则：SQL 里用 `wms.custom_values('item', item_id)`，服务器端用 `getCustomValues()`。

注意事项：新增的必填字段只对从那一刻起创建的记录强制；有值的字段不能改类型，正在使用的列表值不能删除；归档（`custom_field.archive`）会隐藏字段但保留它的值。定义字段属于系统管理权限；录入值属于主管权限。

| 行业 | 实体 | 字段 | 类型 |
|---|---|---|---|
| 医药 | 商品 | `registro_sanitario` | 文本，必填 |
| 食品 | 库位 | `humedad`（干 / 湿 / 冷藏） | 列表 |
| 汽配 | 商品 | `numero_parte_fabricante` | 文本 |
| 综合商店 | 商品 | `temporada`（全年 / 圣诞 / 开学季） | 列表 |
| 3PL 电商 | 订单 | `centro_costos` | 文本，必填 |
| 任何行业 | 收货单 | 货车的 `placas` | 文本 |
| 任何行业 | LPN | `tipo_tarima`（美标 48 × 40 / 欧标 1.20 × 0.80） | 列表 |

---

## 11. 自助报表

```mermaid
flowchart LR
  A(["新建报表"]) --> B["数据来源"]
  B --> C["列、筛选、分组和排序"]
  C --> D["预览"]
  D --> E{"超过 50,000 行<br/>或 15 秒吗？"}
  E -->|是| F["加筛选条件"]
  F --> C
  E -->|否| G["保存并共享给角色"]
  G --> H(["下载 Excel 或 CSV"])
```

![自助报表](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

1. **系统管理 → 自助报表 → 新建报表**。
2. 数据来源：库存、库存流水、订单、订单行、任务、收货单、盘点或 3PL 计费。
3. 列（包括你的自定义字段）、**筛选**（等于、包含、以……开头、大于/小于、介于、属于其一、为空）、**分组和汇总**（计数、求和、平均、最小、最大）以及排序。
4. **预览**，然后填名称和角色 **保存并共享**（`report.save`）。
5. **下载 Excel**（“数据”工作表，以及列出所用筛选条件的“报表”工作表）或 **下载 CSV**。

示例（食品）：数据来源选库存；列选库位、SKU、批次、效期、距到期天数、数量；筛选“距到期天数小于或等于 30”；按效期排序。保存为“临期商品”，共享给主管。

安全：不用写 SQL；每个人只看到自己的仓库和货主；行数上限 `report.max_rows`（50,000），时间上限 `report.timeout_seconds`（15 秒）；CSV 有防公式注入保护。创建报表需要 `report.save`；运行共享的报表需要 `report.run`。

---

## 12. 外观、主题与 RF 页面

![外观](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

### 12.1 视觉主题

```mermaid
flowchart LR
  A(["个性化设置"]) --> B["应用到：组织<br/>或某个仓库"]
  B --> C["现成主题、品牌、颜色、<br/>字体和疏密"]
  C --> D["即时预览"]
  D --> E{"对比度达到 4.5:1 以上？"}
  E -->|否| F["保存按钮不可用：<br/>会指出是哪个颜色"]
  F --> C
  E -->|是| G(["保存外观"])
  C -.->|SVG 标志或超过 150 KB| X["被拒绝"]
```

1. **系统管理 → 个性化设置**。在 **应用到** 里选“整个组织”或“仅仓库 X”（每个仓库可以有不同外观）。
2. **现成主题**：石墨、森林、海洋、沙色、夜间，以及行业主题药房、冰川、秀场、修理厂、工地和集市。
3. **品牌**：显示的名称和标志（PNG、JPEG 或 WebP，最大 150 KB；不接受 SVG，因为它可能带代码）。
4. **颜色**（主色、强调色、侧边菜单、背景、卡片、文字）、**字体和形状**（字体、字号 0.85× 到 1.6×、圆角）以及 **疏密**（宽松，适合触屏和戴手套操作；或紧凑）。
5. **预览** 即时变化。**保存外观** 会保存设置 `ui.theme`；如果某个颜色看不清（对比度低于 4.5:1，WCAG AA），按钮会变为不可用，并指出是哪个颜色。

行业主题的样子见各自的手册：[医药](farmacia.md)、[冷链](frio.md)、[服饰](moda.md) 和 [汽配](refacciones.md)。

**主题包（.json 文件）：** 在同一页面上，**主题包** 可以导入设计师或 AI 做的文件，进行检查（对比度、焦点、扫码枪上的尺寸、提醒），然后可以选 **仅在本设备上测试** 或 **为所有人保存主题包**（设置 `ui.theme_package`）。怎么做、能改什么：[主题手册](../temas.md)。

### 12.2 不打乱流程地调整 RF 页面

```mermaid
flowchart LR
  A(["RF 页面"]) --> B["调整顺序、文字、默认值、<br/>隐藏、更多信息"]
  B --> C["检查"]
  C --> D{"隐藏了没有值的必填项，<br/>或者凭空加了字段？"}
  D -->|是| E["拒绝并说明原因"]
  E --> B
  D -->|否| F(["保存：扫码枪开始使用它"])
```

在同一页面上，**RF 页面**（`ui.rf_variants`，按组织或仓库）：调整步骤顺序、修改文字、设默认值、隐藏可选步骤，以及强制扫码。**保存** 之前先 **检查**。隐藏没有默认值的必填项，或者凭空添加字段的变体会被拒绝。

```json
[ { "flow": "pick", "title": "Surtir (solo escaneo)", "requireScan": true,
    "steps": [ { "field": "sku" }, { "field": "locationCode" }, { "field": "lotCode", "hidden": true } ] } ]
```

变体还可以把一个可选步骤放到 **更多信息** 后面（`"extra": true`），或者把它拿回正常流程（`"extra": false`），以及修改扫码枪完成时显示的消息（`"done"`：`{campo}` 指录入的内容，`{task.campo}` 指任务里的内容，`{result.campo}` 指服务器返回的内容；`[ ]` 里的部分在缺少数据时省略）。必填项不能放到 **更多信息** 后面。

```json
[ { "flow": "move", "done": "Listo: {qty} de {sku} a {toLocationCode}.",
    "steps": [ { "field": "lotCode", "extra": true } ] } ]
```

### 12.3 扫码枪快捷方式（少几个页面、少按几次键）

```mermaid
flowchart LR
  A(["流程中的一步"]) --> B{"有快捷方式能跳过它吗？"}
  B -->|与该商品无关、数量为 1、<br/>只有一个选项、GS1| C["自动作答"]
  B -->|没有| D["询问作业员"]
  C --> E(["服务器照样校验"])
  D --> E
  A -.->|没有网络| F["所有步骤都会询问"]
```

`ui.rf_speed`（按组织或仓库设，也可按流程设）决定哪些步骤自动跳过。任何一个都不会减少校验：服务器照样全部检查。每个流程在使用快捷方式前后的页面数和按键数对照表，见用户手册第 6.3 节。

| 快捷方式 | 作用 | 出厂设置 |
|---|---|---|
| `skipIrrelevant` | 批次、效期、序列号、实际重量和温度，只在商品需要时才问；拣货时，任务带批次才问批次；只有扫了别的库位才问换库位的原因；检验时，只有部分合格才问数量。 | 开 |
| `extrasOnDemand` | 异常数据（破损、单位、收货时的 LPN、备注、状态）放在 **更多信息** 按钮后面。 | 开 |
| `gs1` | 扫一次 GS1-128 标签就能填好商品、批次、效期、序列号和数量（以及作为 LPN 的 SSCC）。 | 开 |
| `qtyOneAuto` | 任务只要 1 件时，扫商品就够了。 | 开 |
| `skipPrefilledQty` | 不出页面，直接接受任务里的数量；部分数量走 **更多信息**。 | 关；在“上架”中开 |
| `autoSingleChoice` | 只有一个选项的选择题自动作答（确认题从不自动作答）。 | 开 |
| `chainNextTask` | 完成一个任务后，自动领取路线上的下一个。 | 开 |

```json
{ "chainNextTask": true,
  "flows": { "pick": { "qtyOneAuto": false }, "putaway": { "skipPrefilledQty": false } } }
```

示例：在医药仓库，每一件都要确认，就为“拣货”关闭 `qtyOneAuto`；如果你们的作业员自己决定任务顺序，就关闭 `chainNextTask`。没有网络时，扫码枪查不到商品需要哪些数据，所以会询问所有步骤。

### 12.4 离线终端

```mermaid
flowchart LR
  A(["信号中断"]) --> B["流程和任务的本地副本"]
  B --> C["录入的内容进入队列，<br/>带幂等键"]
  C --> D["网络恢复：自动发送"]
  D --> E{"别人领了这个任务吗？"}
  E -->|否| F(["只执行一次"])
  E -->|是| G(["冲突：和主管一起核查"])
```

终端（PWA）保存了流程和已分配任务的副本。信号中断时，作业员可以继续：录入的内容留在设备的队列里（**我的 → 待发送**），带着幂等键，网络恢复后自动发送，不会重复。如果别人领了同一个任务，会出现“同步冲突。”，库存不会移动，记录留在待发送里，等和主管一起核查。

### 12.5 流程设计器：查看和修改扫码枪的流程

在菜单 **流程设计器** 里（查看需要 `view.flows` 权限，保存草稿需要 `flow.edit`，发布需要 `flow.publish`），扫码枪的每个流程都以图的形式显示：从上到下依次是开始、每个页面、发送的命令和绿色提示。每个页面下面会显示它能否跳过、是否只在某个条件下出现、是否放在 **更多信息** 后面，以及是否与任务核对。这张图和扫码枪运行用的是同一个引擎：你看到的就是现场发生的。

```mermaid
flowchart TD
  A(["流程设计器"]) --> B["选择流程和级别：<br/>组织或仓库"]
  B --> C["添加、移除、移动或设置步骤"]
  C --> D["编辑时自动检查<br/>（flow.validate）"]
  D --> E{"有错误吗？"}
  E -->|有| F["在该步骤上标出<br/>并说明原因"]
  F --> C
  E -->|没有| G["用测试数据试运行<br/>（什么都不保存）"]
  G --> H["保存草稿<br/>（扫码枪不变）"]
  H --> I{"有警告吗？"}
  I -->|有| J["我已看过这些警告"]
  I -->|没有| K
  J --> K{"设置要求审批吗？"}
  K -->|是| L["由另一个人在<br/>“审批”中批准"]
  K -->|否| M
  L --> M(["已发布：扫码枪开始使用，<br/>文档自动重新生成"])
  M -.->|出了问题| N(["版本 → 恢复到此版本<br/>或恢复为出厂版"])
```

在图中的每个步骤上可以做什么：

- 在两个步骤之间 **+ 添加步骤**：选择命令的字段（列表里已经标明哪些是必填的）、作业员看到的文字和类型（扫码、数字、文本、日期或选择）。
- **上移** 和 **下移** 移动步骤（也可以拖动）。用键盘：按 Tab 到按钮，再按 Enter；读屏软件会播报新位置。
- **设置**：能否跳过、建议值、什么时候询问（例如“商品管控批次时”或“破损数量大于零时”）、与任务核对或用任务的值做建议、放在 **更多信息** 后面、录入两次，以及**扫码枪上的校验**（用正则表达式规定格式、最小值、最大值、最大长度，以及不满足时的提示）。
- **移除**。
- 在上方：扫码枪上显示的名称、图标、**最后调用的命令**（从可在扫码枪上使用的已注册命令中选）、完成时的消息、强制扫码、隐藏该流程，以及这个流程用到的**自定义规则**。

保存前检查什么（每个问题都会指出在哪一步）：

| 检查项 | 会被拦住的例子 | 级别 |
|---|---|---|
| 命令需要的每个字段都有录入或有值 | 从“移库”里去掉“扫描目标库位” | 错误 |
| 命令认识每个字段 | 在“移库”里加一个“拣货车”步骤 | 错误 |
| 类型和取值按命令的规则检查 | 数量是文本；只接受重车或空车的地方出现“半载”选项；建议值无效 | 错误 |
| 没有走不到的步骤，也没有出不去的循环 | 一个依赖“破损数量 > 0”的步骤，放在录入破损数量之前 | 错误 |
| 属于实物校验的扫码 | 在“拣货”里给“扫描库位”设默认值 | 错误，除非你在 **已取消的扫码** 里标出并写明原因 |
| 步骤数 | “移库”多一个必填步骤，从 4 个页面变成 5 个 | 警告 |
| 挂接的自定义规则 | 在“移库”流程里用了“拣货时”的规则；规则已暂停 | 错误或警告 |
| 冲突 | 仓库里另一个流程同名；你编辑时别人保存了另一个版本；“个性化设置”里有同一流程的变体；有些仓库有自己的设计 | 错误或警告 |

**试运行**：填上作业员会录入的内容，点 **试运行**。可以看到会出现哪些页面（哪些自动作答、哪些跳过），以及发送命令时服务器会怎么回应，什么都不保存（`flow.rehearse` 用的是总线的 `dryRun` 试运行）。带任务的流程，填一个测试任务的 id；收货流程，填一张未关闭收货单的 id。

**版本**：每次保存都是一个新版本；什么都不会删除。发布会让上一个版本退役。**恢复到此版本** 会把一个旧版本重新发布（作为新版本，这样历史按顺序读得通），**恢复为出厂版** 会让已发布的版本退役。为某个仓库发布的设计优先于组织的设计，组织的又优先于出厂的。如果该流程在“个性化设置”里有变体（12.2），只要有已发布的设计，变体就不再生效。

如果你希望发布或恢复要由另一个人批准，就开启设置 `flows.publish_requires_approval`（第 6 节）。

**分步向导**：给不懂技术的人用。四步，问题都很简单（哪个流程、想做什么、细节、检查）。生成的内容保存为草稿；在编辑器里发布。

**文档**：**文档** 标签页给出当前运行的流程页面（页面、备注和 Mermaid 图）。发布时自动生成；把它复制到你的内部手册里。出厂流程见[流程参考](../../../referencia/flujos-rf.md)，由同一个引擎生成。

新流程（例如“移入隔离区”）用向导创建（“以此为基础新建流程”）：它的 id 以 `x_` 开头，并沿用所基于流程的任务和前置步骤。

每项功能都配有截图的指南（列表、流程图、添加、移动、检查、草稿、发布、版本与恢复、宏、命令文字以及系统流程），以及谁能做什么和最佳实践：[设计器手册](../disenador.md)。

### 12.6 在页面上配置命令：宏和文字

同样在设计器里：

- **组合命令（宏）**：把已有的命令按顺序串成一次操作（某一步失败时，不会留下做了一半的东西）。每一步的每项数据可以是固定值、运行时要求填写的数据，或前一步返回的结果。它们的检查、保存、发布和回退方式和流程一样（`macro.validate`、`macro.save_draft`、`macro.publish`、`macro.rollback`），用 `macro.run` 运行（可以试运行）。不接受删除、归档或调整类命令，不接受需要审批的命令（放在宏里就会绕过审批），也不接受系统管理或安全类命令。运行宏的人需要宏所调用的每条命令的权限。
- **命令文字**：用 `command_text.publish` 修改应用里显示的标签、说明和帮助文字（只能是文字，不能有 HTML 或链接）；用 `command_text.rollback` 恢复。命令做的事不变。
- **每条命令按角色的权限**：已经可以在 **角色与权限** 里修改（第 5.1 节）。

```mermaid
flowchart LR
  A(["宏"]) --> B["第 1 步：已有命令，<br/>数据为固定值或运行时填写"]
  B --> C["第 2 步：用第 1 步返回的结果"]
  C --> D{"有哪一步失败吗？"}
  D -->|是| E(["不会留下做了一半的东西"])
  D -->|否| F(["完成，记入审计"])
```

### 12.7 哪些能在页面上改，哪些只能改文件

| 什么 | 在页面上 | 只能改文件（代码） |
|---|---|---|
| 扫码枪流程的步骤、顺序、文字、建议值、条件和校验 | 流程设计器（以及“个性化设置”里的变体） | — |
| 流程调用的命令 | 设计器，从已注册的命令中选 | 新命令 |
| 扫码枪快捷方式 | 设置（`ui.rf_speed`） | — |
| 不用代码的业务规则 | 自定义规则 | 需要自己计算的规则（第 9.11 节） |
| 表格的列、筛选和排序 | 保存的视图（个人的和按角色的） | — |
| 自定义字段 | 自定义字段 | — |
| 命令显示的标签和说明 | 设计器 → 命令文字 | — |
| 串联已有命令 | 设计器 → 组合命令 | 新逻辑、计算、条件或循环 |
| 按角色的权限 | 角色与权限 | — |
| 主题和外观 | 个性化设置 → 外观和主题包 | 新组件 |
| 命令的逻辑（校验什么、移动什么） | — | `local` 层（`apps/server/src/local/`）或新模块；见技术手册 3.3 和 17 |

在页面上永远不会执行代码：保存的一切都是数据，由服务器对照已有的命令进行校验。

### 12.8 引入变更的最佳实践

```mermaid
flowchart LR
  A(["变更"]) --> B["在 test 或 dev 环境：<br/>草稿和试运行"]
  B --> C["在一个试点仓库发布"]
  C --> D["现场跑一个班"]
  D --> E{"效果好吗？"}
  E -->|否| F["回退"]
  E -->|是| G["为整个组织发布，<br/>或把配置包带到生产环境"]
```

- **先在生产环境之外测试。** 在测试环境里设计和试运行；已发布的设计会随配置包一起迁移（`disenos` 部分，见[环境手册](../ambientes.md)）。
- **一次只改一处**，并附一条说明原因的备注（会显示在“版本”里）。
- **先从一个仓库开始**，在现场验证可行后，再为整个组织发布。
- **不要去掉实物扫码**，除非你有别的方法确认做对了；如果去掉了，原因会记入审计。
- **控制步骤数**：多一个页面，每个任务都要为它付出代价。不常用的数据尽量放在 **更多信息** 后面。
- **命名**：新流程用 `x_` + 用途，全小写（`x_recibir_frio`、`x_mover_a_cuarentena`）；宏用动词加对象（`recibir_y_acomodar`）；命令文字以动词开头（“移动件数”“上报缺货”）。新名称绝不重用已有流程的名称。代码里的命令遵循英文的 `modulo.accion` 格式（技术手册 17.1）。
- 有多个人一起设计时，**开启审批**（`flows.publish_requires_approval`）。

---

## 13. 集成与数据迁移

![数据迁移](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/migracion.png?raw=true)

### 13.1 用文件做数据迁移

```mermaid
flowchart TD
  A(["数据迁移：选择步骤"]) --> B["下载模板"]
  B --> C["上传文件"]
  C --> D{"列名都认识吗？"}
  D -->|否| E["被拒绝，或保存<br/>一个列映射"]
  E --> C
  D -->|是| F["新建批次并检查：<br/>每一行都试运行"]
  F --> G{"有出错的行吗？"}
  G -->|有| H["更正文件"]
  H --> C
  G -->|没有| I["应用"]
  I --> J{"是期初库存吗？"}
  J -->|是| K["由另一个人批准"]
  J -->|否| L(["已应用"])
  K --> L
  L -.->|回退，须审批| M(["反向流水；归档<br/>并取消导入的内容"])
```

**数据 → 数据迁移**。顺序：仓库 → 货主 → 合作方 → 类别 → 库区 → 库位 → 商品 → 补货规则 → 期初库存 → ASN → 订单（`view.import_plan`）。

1. 下载该步骤的 Excel 或 CSV 模板（它和命令校验用的是同一个 schema：不会对不上）。
2. 上传文件；不认识的列会被拒绝。如果你的文件用的是别的列名，用 `import.column_map_save` 保存映射，以后可以重复使用。
3. **新建批次并检查**（`import.create`）：每一行都试运行一遍。
4. **应用**（`import.apply`）；期初库存要由另一个人批准。
5. **回退**（`import.revert`，须审批）：用反向流水退回库存，归档商品和库位，并取消订单。

详见：[`docs/migracion.md`](../../migracion.md)。

### 13.2 外部系统

```mermaid
flowchart TD
  A(["endpoint.create：签名和<br/>密钥所在变量的名称"]) --> B["mapping.publish 和 mapping.test"]
  B --> C["webhook.subscribe"]
  C --> D(["消息到达"])
  D --> E{"签名有效且是新消息？"}
  E -->|否| F["拒绝，或返回<br/>原来的结果"]
  E -->|是| G{"有映射和主数据吗？"}
  G -->|没有| H["需要核查"]
  H --> I["更正映射或补建主数据，<br/>然后重新处理"]
  I --> G
  G -->|有| J(["执行一条命令"])
```

![集成](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/integraciones.png?raw=true)

1. `endpoint.create`：编码、名称、是否要求签名，以及存放密钥的**环境变量名称**（`secretEnv`；密钥本身绝不放在数据库或代码仓库里）、API 密钥，EDI 的话还有 X12 ID。
2. `mapping.publish`：每种消息怎样转换成一条命令（有版本管理）；`mapping.test` 用一个示例测试它。现成的 EDI：`mapping.install_x12_defaults`（940 订单、943 到货通知）。
3. `webhook.subscribe`：每个事件通知到哪里，格式为 JSON 或 X12（944、945、856、846）。
4. **数据 → 集成** 显示每条消息的状态和它生成的命令；处理失败的消息，在更正映射或补建商品后可以重新处理（`integration.reprocess`）。

详见：[`docs/integraciones.md`](../../integraciones.md)。

### 13.3 外部设备：登记、测试和更换令牌

```mermaid
flowchart TD
  A(["device.register：仓库、编码、<br/>类型和协议"]) --> B{"配置里带了<br/>密码或密钥吗？"}
  B -->|是| X["被拒绝：这些要放在网关里"]
  B -->|否| C["aad_ 令牌只显示一次：<br/>复制到网关或设备里"]
  C --> D["测试：最多 10 秒"]
  D --> E{"结果"}
  E -->|有回应| F(["已连接"])
  E -->|没有取走| G["检查网关是否开着、<br/>令牌是否正确"]
  E -->|设备给出原因| H["处理：例如<br/>标签用完"]
  G --> D
  H --> D
  F -.->|令牌被人看到或更换网关| I["更换令牌，可设宽限期"]
  F -.->|分拣机、机器人或确认超时| J["异常：处理并关闭"]
  F -.->|停用| K(["归档：令牌失效，<br/>指令取消"])
```

**设备**是从应用外部连接到 WMS 的东西：固定式或指环式扫描器、标签打印机、电子秤、RFID 读写器、输送带或分拣机、语音系统、亮灯拣货模块（pick-to-light）或机器人车队。登记设备属于系统管理（权限 `device.manage`）；主管可以查看设备并处理它们的异常（`device.view`、`device.resolve`）。

**登记设备**（`device.register`）：

1. 选择**仓库**、一个简短的**编码**（例如 `BAS-EMP-01`），以及现场人员认得出的名称（“包装 1 号台电子秤”）。
2. 选择**类型**（扫描器、打印机、电子秤、RFID、输送带、分拣机、语音、亮灯、机器人或其他）和**连接方式**（协议：TCP、串口、MQTT、OPC UA、Modbus TCP、HTTP、VDA 5050……）。不知道协议的话，问设备供应商或网关的技术人员。
3. 配置：只填非机密的连接数据（IP、端口、格口、模式）。**绝不要**填密码或密钥：系统会拒绝；它们放在网关的环境变量里。
4. 可选：**指定作业员**（指环扫描器或某人台上的电子秤，会把读到的内容发到这个人的扫码枪上）、**工位**（它所在的库位，例如 `PACK-01`）和**网关**（一个网关用一个令牌连接多台设备时）。
5. 保存时会显示设备的**令牌**（以 `aad_` 开头）。**只显示一次**：当场把它复制到网关或设备里。丢了就找不回来：只能更换。

**测试。** “设备”页面上的 **测试** 按钮（以及向导的第 5 步）会发送一条测试指令（`device.test`），最多等待 10 秒的回应：“设备已回应：已连接”；或者告诉你指令没有被取走（检查网关是否开着、令牌是否正确）、收到了但没有回应，或者设备给出的原因（例如打印机“标签用完”）。打印机的测试只查询状态，不会打印。

**更换令牌**（`device.rotate_token`）：更换网关时、有人看到了令牌时，或者按计划定期更换（建议每 6 个月）。`graceMinutes: 0` 时旧令牌立即失效；例如设 `graceMinutes: 30`，旧令牌还能用半小时，好在不停工的情况下完成更换。新令牌同样只显示一次。

**每个地方用哪台设备**（多级设置，第 7 节）：

| 设置 | 用途 | 设在哪里 |
|---|---|---|
| `devices.print_on_pack_close` 和 `devices.label_printer` | 关箱时打印标签，以及用哪台打印机 | 仓库、库区、工位（库位）或货主 |
| `devices.sorter` 和 `devices.sorter_lanes` | 出库分拣机，以及按承运商分格口（`{"DHL": "3", "*": "9"}`；没有格口的去 `EXC`） | 仓库或库区 |
| `devices.light_module` | 下发拣货时点亮的灯 | 库区或库位 |
| `devices.robot_fleet` | 负责该库区出发的补货、上架和移库的机器人 | 仓库或库区 |
| `devices.ack_timeout_seconds` | 等设备确认一条指令要等多久（默认 120 秒） | 组织或仓库 |

**异常。** 分拣机没能分出一个箱子、机器人报错，或者设备没有按时确认指令，`view.device_exceptions` 里就会出现一条异常（同时发出 `device.alert` 事件，可以通过 webhook 通知）。处理后，填上做了什么并关闭（`device.exception_resolve`）。

**活动记录。** `view.device_activity` 显示收到的每个事件和每条指令（排队中、已发送、已确认、已过期）及其结果。它只能追加：谁都不能修改或删除。

**停用**（`device.archive`，须填原因）：令牌立即失效，待处理的指令全部取消。什么都不会删除。

**托盘的 RFID 标签。** 想让 RFID 门禁识别整个托盘，用 `lpn.epc_set` 把托盘的 EPC 写到 LPN 上。贴有 SGTIN-96 标签的商品会按 GTIN（与商品条码相同）自动识别。

### 13.4 在页面上管理外部设备（扫描器、打印机、电子秤、RFID、输送带、语音、亮灯、机器人）

```mermaid
flowchart LR
  A(["数据 → 设备 → 连接"]) --> B{"怎么连接？"}
  B -->|键盘、USB 或指环| C["在扫码枪的浏览器里，<br/>不用安装任何东西"]
  B -->|打印机、网络电子秤、<br/>RFID、输送带、语音、机器人| D["向导：登记并生成<br/>现成的 gateway.yaml"]
  B -->|其他品牌的系统| E["用它的令牌调用设备 API"]
  D --> F["测试"]
  E --> F
  F --> G(["状态：已连接、<br/>无信号或已归档"])
```

**数据 → 设备**（查询 `view.devices`）。每个操作做什么见 13.3；这里讲它们在页面上的位置。

- **连接设备** 会打开一个五步向导，是为不懂技术的人设计的：是什么设备、怎么连接（用简单的问题帮你选好协议）、最少的数据、登记（令牌只显示一次；设备用网关的话，还会给出一段可以直接复制的 `gateway.yaml`）和测试。完整指南，包括出问题时检查什么，见[连接设备](../equipos/conectar-un-equipo.md)。键盘式扫描器、USB 扫描器（WebHID）、指环扫描器（Web Bluetooth）和 USB 电子秤（WebSerial）直接在扫码枪或电脑的浏览器里连接，不用安装任何东西；其他设备经过网关（[设备手册](../equipos/README.md)），如果是其他品牌的系统，则用它的令牌调用设备 API。
- 列表显示每台设备的**状态**（最近 2 分钟内发过信号为*已连接*，以及*无信号*、*在浏览器中*、*已归档*）和最后一次信号。**查看** 打开详情，里面有 **测试**、**更换令牌**、**归档** 和 **最近活动**（`view.device_activity`）：设备发来的内容和它收到的指令，以及各自的结果。

权限：`device.view` 用于查看页面和活动记录（主管角色自带）；`device.manage` 用于连接、测试、更换令牌和归档（系统管理）。“能测试但不能更换令牌或归档”没有单独的权限：如果当班主管需要测试设备，请系统管理员来做，或者在清楚对方也能更换令牌和归档的前提下，把 `device.manage` 给对方。

### 13.5 终端模式：带 VT100/VT220 仿真器的扫码枪（SSH 或 telnet）

很多加固型或老型号的扫码枪跑不了浏览器：它们带的是**终端仿真器**（VT100/VT220，通过 telnet 或 SSH），屏幕为 20×16、16×8、40×8 或 80×24 个字符，配实体键盘。给它们用的是**终端模式**：一个独立的服务，像其他客户端一样与 WMS 通信，并向它们显示与浏览器版扫码枪**相同的流程**。不需要二选一：两种方式并存，每把扫码枪用它能用的那种。

- **相同的流程。** 终端从 `view.rf_flows` 读取流程（出厂流程，加上你在 **个性化设置 → RF 页面** 里的修改，以及你在 **流程设计器** 里发布的流程），并用与浏览器版扫码枪相同的引擎决定每一步。新流程在回到菜单时出现。
- **相同的校验。** 每条命令都经过服务器，照样检查权限、自定义规则（包括要求补填数据的规则）、审计和审批。没有捷径：终端只是又一个客户端。
- **不会重复。** 每条命令都带幂等键。任务做到一半信号断了，会话会被保存，作业员重新登录后接着做；没有收到回应的命令会用同一个键重试。

```mermaid
flowchart LR
  P1["带 VT100/VT220<br/>仿真器的扫码枪"] -->|"加密 SSH，端口 2222"| T["终端服务<br/>（Docker 的 terminal 配置）"]
  P2["不支持 SSH 的旧扫码枪<br/>（仅限隔离网络）"] -.->|"不加密的 telnet，出厂关闭"| T
  T -->|"HTTP API：登录、查询<br/>和带幂等的命令"| W["WMS 服务器"]
  B["带浏览器的扫码枪（PWA）"] -->|"HTTPS"| W
  W --> DB[("数据库")]
```

**1. 启动服务。** 用 Docker Compose：

```bash
docker compose --profile terminal up -d
docker compose logs terminal   # 显示主机密钥的指纹
```

不加 `terminal` 配置时什么都不会启动，也不需要任何变量。第一次启动会在 `terminal-llaves` 卷里生成 **SSH 主机密钥**。记下日志里显示的**指纹**（`SHA256:…`）：扫码枪第一次连接时，它的仿真器会显示这个指纹让你确认。如果哪天扫码枪提示指纹变了，而没人换过密钥，不要继续：可能有设备在冒充服务器。

不用 Docker：`pnpm --filter @almacen/terminal start`，加上下面的变量（`TERMINAL_API_URL` 指向 WMS）。

**2. 配置扫码枪。** 在扫码枪的终端仿真器里：

| 项目 | 值 |
|---|---|
| 协议 | **SSH**（SSH2）。只有扫码枪不支持 SSH 时才用 telnet（见下文）。 |
| 主机 | 运行终端服务的服务器地址 |
| 端口 | `2222`（或你在 `TERMINAL_SSH_PUERTO` 里设的端口） |
| SSH 用户名 | 随便填；或者填**屏幕配置**：`20x16`、`16x8`、`40x8` 或 `80x24` |
| SSH 密码 | 留空，除非你设了 `TERMINAL_SSH_CLAVE`（各设备共用的一个密码） |
| 终端类型 | VT100 或 VT220 |
| 字符集 | ASCII（如果开启了重音字符，用 UTF-8） |
| 扫描器 | 键盘模式，后缀为回车（CR）。GS1-128 的 GS 分隔符会被保留。 |

之后作业员在终端屏幕上**用自己的 WMS 用户名和密码**登录，和在浏览器里一样。SSH 层只负责加密；如果你想再加一道屏障，防止外人进到那个屏幕，就设置 `TERMINAL_SSH_CLAVE`。开了两步验证（MFA）的用户在终端上输入 6 位验证码；强制修改密码要在浏览器里做一次。

**3. 屏幕尺寸。** `TERMINAL_PERFIL=auto`（出厂设置）时，使用扫码枪报告的尺寸（SSH 在连接时发送；telnet 用 NAWS），没有报告时用 80×24。如果某把扫码枪报告的尺寸不对，可以用 SSH 用户名（`20x16`、`16x8`、`40x8`、`80x24`）固定，或者用 `TERMINAL_PERFIL` 统一设定。屏幕只发送变化的部分：按一个键大约 15 字节，切换一步大约 80 到 120 字节，适合慢速链路。

**4. 按键。** 出厂设置：F1 帮助、F2 跳过、F3 返回、F4 退出、F5 更多信息、F6 异常、F7 语言、F9 完成盘点或关闭收货单、Ctrl-X 取消、Ctrl-L 重绘屏幕，没有功能键的扫码枪有对应的 Ctrl 快捷键（对照表见[用户手册 6.4](../usuario/estandar.md#64-终端屏幕的扫码枪文本模式)）。支持 VT100（`ESC O P`）、VT220（`ESC [ 11 ~`）和 Linux 控制台的功能键。修改方法：

```bash
TERMINAL_TECLAS="salir=F10,Ctrl-E;ayuda=F1"
```

没提到的键保持不变。如果某个键重复了、用了终端自己要用的键（Enter、Tab、退格、用于暂停的 Ctrl-S 和 Ctrl-Q），或者 `salir` 没有分配键，服务不会启动。

**5. Telnet（不推荐）。** Telnet 发送的一切都**不加密**，包括密码。它默认**关闭**。只为没有 SSH 的扫码枪开启，而且只在隔离网络里用（一个通不到其他网络的扫码枪专用 VLAN）：

```bash
TERMINAL_TELNET=true
TERMINAL_TELNET_PUBLICAR=0.0.0.0:2323   # 出厂设置只在本机监听
```

开启 telnet 启动时，日志会提示 *ATENCION: telnet esta ENCENDIDO*。请计划把这些扫码枪换成支持 SSH 的。

**6. 限流和超时。** 终端模式的所有扫码枪都是从终端服务的地址访问 WMS 的，所以 WMS 把它们看成一个：

- 调高 `RATE_LIMIT_PER_MINUTE`（出厂为每个地址每分钟 600 次）：每把在用的扫码枪大约 30 次。40 把扫码枪就设 1200。
- 调高 `LOGIN_RATE_LIMIT`（出厂为每个地址每 15 分钟 20 次登录）：交接班时很多人同时登录。40 个人就设 60。
- 防猜密码的保护并不会因此失效：终端服务会**按扫码枪**限制登录失败次数（`TERMINAL_INTENTOS_MAX`，每 15 分钟 10 次），失败 5 次就断开连接，WMS 也照样在多次失败后锁定账号。

| 变量 | 出厂值 | 作用 |
|---|---|---|
| `TERMINAL_SSH_PUERTO` | 2222 | SSH 端口 |
| `TERMINAL_PERFIL` | auto | `auto`、`20x16`、`16x8`、`40x8` 或 `80x24` |
| `TERMINAL_ACENTOS` | false | `true` 时发送重音字符和 ñ（UTF-8）；出厂只发 ASCII |
| `TERMINAL_IDIOMA` | es-MX | 扫码枪启动时（还没有人登录前）的语言：`es-MX`、`es-419`、`en`、`en-GB`、`zh-CN`、`ja`、`pt-BR`、`pt-PT` 或 `de`。有人登录后，会切换成其账户里的语言（或平台语言，见 [5.7](#57-平台语言与每个人的语言)）。每个人都可以按 F7 切换，并保存到自己的账户。中文和日文即使关闭了 `TERMINAL_ACENTOS`，屏幕也按 UTF-8 发送 |
| `TERMINAL_SONIDO` | true | 出错和提醒时蜂鸣（BEL） |
| `TERMINAL_INACTIVIDAD_MIN` | 10 | 多少分钟不按键就断开连接（0 = 永不） |
| `TERMINAL_RETOMA_MIN` | 30 | 信号中断时，进行中的任务保留多少分钟；超时后释放任务并关闭会话 |
| `TERMINAL_INTENTOS_MAX` | 10 | 每把扫码枪每 15 分钟允许的登录失败次数 |
| `TERMINAL_TECLAS` | （空） | 按键修改 |
| `TERMINAL_SSH_CLAVE` | （空） | 各设备共用的 SSH 密码（可选） |
| `TERMINAL_SSH_LLAVE` 或 `TERMINAL_SSH_LLAVE_ARCHIVO` | 卷里的文件 | 主机密钥：以文本形式（密钥管理器）或放在代码仓库之外的文件 |
| `TERMINAL_TELNET` | false | 开启 telnet（不加密） |
| `TERMINAL_TELNET_PUBLICAR` | 127.0.0.1:2323 | Docker 在哪里发布 telnet 端口 |

**上线之前。** 终端模式**只用模拟器测试过**：一个请求 20×16 和 80×24 屏幕的测试用 SSH 客户端，以及一个带 NAWS 的 16×8 telnet 客户端，连接的是真实服务器。在现场使用之前，每种型号的扫码枪都要测试：能否接受密钥指纹、屏幕尺寸是否显示完整、F1、F3 和 F4（或对应的 Ctrl 键）是否好用、扫描器是否在末尾发送回车，以及 GS1-128 标签能否填好批次和效期。在变更记录里写明每种型号用的是哪个配置和哪些按键。

---

## 14. 3PL 计费

```mermaid
flowchart LR
  A(["billing.rate_set：按客户设费率，<br/>带生效日期"]) --> B["选择客户、仓库和期间"]
  B --> C["billing.run"]
  C --> D["数据来自库存流水账<br/>和每日库存快照"]
  D --> E(["计费结果"])
  E -.->|再运行一次| F["已计费的不会重复"]
  E -.->|新费率| G["不改变已计费的部分"]
```

![3PL 计费](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cobro.png?raw=true)

1. 用 `billing.rate_set` 按客户（货主）设费率：事件、费率、币种（默认 MXN）和生效日期。事件：`receive_unit`、`receive_case`、`receive_pallet`、`putaway_unit`、`pick_unit`、`pick_line`、`pack_container`、`ship_order`、`storage_unit_day`、`return_unit`、`rma_received`、`rtv_order`、`vas_task`、`vas_unit`、`kit_unit`、`disposal_unit`。
2. **分析 → 3PL 计费**：选择客户、仓库和期间，然后运行计费（`billing.run`）。可以运行多次：已计费的不会重复，新费率也不会改变已计费的部分。
3. 计费数据来自库存流水账；每日仓储费用的是每天的库存快照。每个用户只能给自己访问范围内的货主计费。导出方法：建一张数据来源为“3PL 计费”的自助报表。

---

## 15. 场院与月台

```mermaid
flowchart LR
  A(["区域、停车位和月台门"]) --> B["到达设置：无预约、<br/>时段外、封签、停留时长"]
  B --> C["月台预约"]
  C --> D{"和同一月台的<br/>另一个预约冲突吗？"}
  D -->|是| E["被拒绝"]
  D -->|否| F(["已预约：车辆到达时<br/>门岗核对"])
```

![场院](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

**场院**（门岗和挪车司机）：
1. 用 `yard.area_create` 建区域（`entry`、`exit`、`parking`、`empty`、`wash`），用 `yard.slot_create` 建停车位（需要的话设为冷藏）。
2. 用 `yard.door_set` 设月台门（入、出或双向；冷藏）。
3. 设置：无预约到达（`yard.walk_in_action`）、时段外到达（`yard.off_window_action`）、提前和迟到的容差（`yard.appointment_early_minutes` 60、`yard.appointment_late_minutes` 30）、重车到达必须有封签、长时间停留提醒（48 h）、开始计滞留前的免费时间（2 h；也可按承运商设）。

**月台**（**作业 → 月台**）：用 `dock.schedule` 预约（月台、入或出、时间、分钟数、承运商、预期的车辆和封签）。同一月台时间冲突的预约会被拒绝。收货时无预约到达的处理策略是 `inbound.appointment_policy`。

---

## 16. 人效管理

```mermaid
flowchart LR
  A(["班次和间接<br/>工时原因"]) --> B["按任务类型设标准工时"]
  B --> C["现场记录的任务<br/>和间接工时"]
  C --> D(["每人每班的绩效<br/>对比标准工时"])
  C -.->|记录有误| E["填原因作废"]
```

![人效管理](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

1. 在设置里配置班次（`labor.shifts`）和间接工时原因（`labor.indirect_reasons`）。
2. **分析 → 人效管理 → 标准工时**：按仓库和任务类型（`pick`、`putaway`、`count`、`replenish`、`yard_move`……）设固定秒数、每件秒数和每个到访库位的秒数（`labor.standard_set`）。旧标准会保留，供历史查询。
3. 页面显示每人每班对比标准工时的绩效，以及间接工时（开会、清洁、等待），主管可以登记或填原因作废。

---

## 17. 安全、审计与备份

![安全](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/seguridad.png?raw=true)

### 17.1 安全

```mermaid
flowchart LR
  A(["连续的破坏性操作"]) --> B{"在时间窗口内超过<br/>SECURITY_DESTRUCTIVE_MAX 吗？"}
  B -->|否| C(["继续"])
  B -->|是| D["冻结用户并发出提醒"]
  D --> E["在“安全”中核查"]
  E --> F{"是正当操作吗？"}
  F -->|是| G(["user.unfreeze"])
  F -->|否| H(["更换凭据并核查：<br/>OPERACION.md"])
```

- **系统管理 → 安全**：异常活动提醒、被冻结的会话和 API 密钥。提醒用 `security_alert.resolve` 关闭。
- 如果有人连续做了太多破坏性操作（在 `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` 内超过 `SECURITY_DESTRUCTIVE_MAX`），该用户会被冻结并发出提醒；用 `user.unfreeze` 解冻。
- 应用不能删除数据：在 **安全 → 系统诊断**（`GET /api/doctor`）里确认这一点。
- 威胁模型和加固指南：[`docs/seguridad.md`](../../seguridad.md) 和 `SECURITY.md`。

### 17.2 审计

![审计](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

每次修改都会记入审计记录：谁、什么时候、修改前和修改后，并以链式封存（每条记录都带着上一条的摘要）。在 **系统管理 → 审计 → 验证哈希链** 里，可以发现任何直接在数据库里做的篡改。`auditor` 角色能看到一切，但什么都不能改。

### 17.3 备份

```mermaid
flowchart LR
  A(["每天 pg_dump"]) --> B["复制到服务器之外"]
  B --> C["每月：恢复到<br/>一个测试数据库"]
  C --> D["pnpm check"]
  D --> E{"哈希链、余额和权限都正常吗？"}
  E -->|是| F(["备份已验证"])
  E -->|否| G(["先查清楚，<br/>再信任这份备份"])
```

`docker compose --profile backup up -d` 每天运行 `pg_dump`。至少每个月试着恢复一次：

```bash
createdb almacen_prueba && pg_restore -d almacen_prueba respaldo.dump
DATABASE_URL=postgres://wms_app:...@host/almacen_prueba pnpm --filter @almacen/server check
```

`check` 会检查审计链、库存余额与流水是否对得上，以及应用是否无法删除数据。它还会告诉你“错误”页面里有多少未处理的错误。

### 17.4 用追踪号查找错误

出问题时，页面（或扫码枪）会在消息下方显示一个**追踪号**，例如 `4f3a9c1e`。这个号把那次操作里发生的一切串在一起：命令、谁做的、每一步花了多长时间、发出的事件和作业，以及技术错误。

```mermaid
flowchart TD
  A(["作业员看到一个带<br/>追踪号的错误"]) --> B["念给你听这 8 个字符，<br/>或点一下追踪号复制"]
  B --> C["系统管理 → 错误：<br/>输入追踪号并搜索"]
  C --> D{"找到了吗？"}
  D -->|有好几个开头相同| E["从列表里选<br/>完整的那个"]
  E --> F
  D -->|找到了| F["看“故障”和“技术错误”：<br/>什么命令、谁、为什么"]
  D -->|没找到| G(["确认它属于本组织，<br/>而且是最近几天的"])
  F --> H{"是业务拒绝吗？<br/>（无库存、无权限）"}
  H -->|是| I(["给作业员解释，<br/>或调整规则或权限"])
  H -->|不是，是故障| J["在表格里看是否重复出现<br/>（次数、首次和最近一次）"]
  J --> K["把追踪号交给<br/>系统维护人员"]
  K --> L(["修好后：点“处理”，<br/>并填备注"])
```

一步一步来：

1. 向作业员要随错误一起出现的**追踪号**。网页上它以小字显示在消息下方；点一下就会完整复制。扫码枪上它在红色错误下方。前 8 个字符就够了。
2. 进入 **系统管理 → 错误**（拥有 `support.view` 权限的人能看到：系统管理员和**技术支持**角色）。
3. 在 **追踪号** 里输入，然后点 **搜索**。也可以直接打开 `/errores?rastreo=4f3a9c1e`。
4. 阅读详情：
   - **故障**：被拒绝的命令，以及作业员看到的消息。
   - **技术错误**：属于故障（而不是业务拒绝）时的系统消息。
   - **命令**：执行了什么、谁执行的、花了多长时间。
   - **步骤与耗时**：每个环节（准备、命令规则、保存）花了多长时间。用户抱怨“太慢”时就看这里。这些步骤在服务器内存里保留几个小时；如果已经没有了，负责安装的人可以用 OpenTelemetry 保存得更久（[技术手册 16.2](../tecnico/estandar.md#162-可观测性)）。
   - **事件** 和 **作业**：之后发往其他系统的内容。
5. 在 **错误分组** 表格里，同一位置的同一个错误只占一行，并显示发生了几次。按 **级别** 筛选：*故障*（本不该发生的）或*业务拒绝*（系统有意拒绝的：如果某个拒绝反复出现，可能需要培训或调整规则）。按 **来源** 筛选：服务器、后台进程、网页、扫码枪或设备网关（打不开的扫描器或打印机）。
6. 修好以后，点 **处理** 并写明做了什么。如果错误再次发生，那一行会自动回来。

**不会**保存的内容：作业员输入的内容、密码、令牌、邮箱和电话。日志和错误在保存之前都会先清理。

---

## 18. 怎样请 AI 配置你的仓库

配置一个仓库，说到底就是写一串带数据的命令。只要你给 AI 三样东西，它就能做好：**你有什么**（布局和商品）、**你想要什么规则**，以及它可以使用的**确切命令目录**。控制权仍然在你手里，因为一切都会在保存前试运行，重大操作还要由另一个人审批。

### 18.1 两条路

| 方式 | 用途 | 做法 |
|---|---|---|
| **内置助手**（分析 → 助手 → “建议一项操作”） | 一次一个操作（“在 TDA 创建冷藏库区 FRIO”） | 建议**一条**命令，先**试运行**再给你看结果；什么都不保存。由你在“命令”里执行。它永远不会被提供破坏性命令，也不会被提供用户、角色或密钥相关的命令。通过 `ai.enabled` 和权限 `ai.ask` / `ai.propose` 开启（见 [`docs/ia.md`](../../ia.md)）。 |
| **助手聊天**（顶栏的 **助手** 按钮，任何页面都有） | 提问、让它按手册引导你、追踪错误、建议操作和流程、在测试环境里测试场景 | 每个操作都是一张带按钮的卡片；在生产环境中要求输入 CONFIRMAR 或由另一个人批准（`ai.prod_confirmation`）。服务商、隐私和限制在 **设置 → AI 助手** 里。全部内容见[聊天机器人手册](../chatbot.md)，附[每项功能的截图](../chatbot.md#配截图的指南每项功能一步一步来)。 |
| **外部 AI**（Claude、ChatGPT、本地模型） | 一个仓库的全部初始配置 | 让它给出 JSON 格式的命令清单，或者填好的数据迁移模板；由你来试运行和应用。 |

### 18.2 真实示例：一家便利店的后仓

**你给 AI 的东西**：`docs/MAPA.md`（命令和权限）、本手册的设置清单（第 7.5 节）和规则模板表（第 9.8 节）。如果它能读文件，再给它 `docs/openapi.json`（每条命令的确切 schema）。

**消息**（复制后换成你的数据）：

```text
你是 WMS 实施顾问。你要配置 almacen-abierto，
只能使用 MAPA.md 里的命令，字段必须与 openapi.json 完全一致。
不要编造命令、字段或枚举值。缺少数据就问我。

我的仓库：一家便利店的后仓，编码 TDA，名称
"Trastienda Sucursal Centro"，墨西哥城。
- 干货货架：1 条巷道（A），3 个货架，4 层，每层 2 个位。
- 乳制品和冷切肉冷藏柜：1 条巷道（F），1 个货架，3 层，2 个位。
- 清洁用品货架：1 条巷道（Q），1 个货架，3 层，2 个位。
- 收货月台 REC-01，备货区 PREP-01，退货区 DEV-01。
规则：
- 清洁用化学品绝不能和食品放在同一库区。
- 干货和湿货不能共用一个库位。
- 易腐品（类别 PEREC）按 FEFO 出库，剩余效期不足 3 天的不拣；
  其余按 FIFO。
- 冷藏品收货时要记录温度，范围 0 到 4 °C；超出范围的拒收。

给我一个 { "command": ..., "input": ... } 的 JSON 列表，按执行顺序排列，
最后附一张表，说明每条命令对应哪条规则。
```

**它应该返回的内容**（已对照 schema 核对过的回答；好的回答就是这个样子）：

```json
[
  { "command": "warehouse.create", "input": { "code": "TDA", "name": "Trastienda Sucursal Centro", "timezone": "America/Mexico_City" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "AND", "name": "Andén", "kind": "dock" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "AND", "code": "REC-01", "role": "receiving" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SAL", "name": "Preparación", "kind": "staging" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "SAL", "code": "PREP-01", "role": "staging" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "DEV", "name": "Devoluciones", "kind": "returns" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "DEV", "code": "DEV-01", "role": "returns" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SECOS", "name": "Anaquel de secos", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "SECOS", "role": "storage", "aisles": ["A"], "racks": 3, "levels": 4, "positions": 2, "kind": "shelf" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "FRIO", "name": "Refrigerador 0 a 4 °C", "kind": "cold" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "FRIO", "role": "storage", "aisles": ["F"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf", "temperatureClass": "refrigerated" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "QUIM", "name": "Limpieza", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "role": "storage", "aisles": ["Q"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf" } },
  { "command": "item_class.create", "input": { "code": "PEREC", "name": "Perecederos" } },
  { "command": "storage_group.create", "input": { "code": "ALIMENTO", "name": "Alimento", "category": "food_safety", "preferredZoneCodes": ["SECOS", "FRIO"] } },
  { "command": "storage_group.create", "input": { "code": "QUIMICO", "name": "Químico de limpieza", "category": "chemical", "preferredZoneCodes": ["QUIM"] } },
  { "command": "storage_group.create", "input": { "code": "SECO", "name": "Seco", "category": "moisture" } },
  { "command": "storage_group.create", "input": { "code": "HUMEDO", "name": "Húmedo", "category": "moisture" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "QUIMICO", "groupB": "ALIMENTO", "separation": "zone", "warehouseCode": "TDA", "note": "NOM-251-SSA1-2009 5.4.2" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "SECO", "groupB": "HUMEDO", "separation": "location", "warehouseCode": "TDA" } },
  { "command": "storage_group.restrict", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "groupCode": "QUIMICO", "mode": "only" } },
  { "command": "storage_group.assign", "input": { "groupCode": "HUMEDO", "targetKind": "item_class", "targetCode": "PEREC" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "TDA", "value": "FIFO" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "FEFO" } },
  { "command": "setting.set", "input": { "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "PEREC", "value": 3 } },
  { "command": "setting.set", "input": { "key": "inbound.require_temperature", "scopeKind": "item_class", "scopeCode": "PEREC", "value": true } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_range_c", "scopeKind": "item_class", "scopeCode": "PEREC", "value": { "min": 0, "max": 4 } } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_out_of_range_action", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "reject" } }
]
```

注意好的回答会做到、差的回答做不到的三件事：使用枚举的确切值（`cold`、`refrigerated`、`food_safety`）、遵守顺序（先建库区再建其中的库位，先建类别再设它的设置），并且说明每条规则的出处。这里故意没有商品，也没有分配它们的分组 `SECO`、`ALIMENTO` 和 `QUIMICO`：要等相应的类别或品类建好后再分配，AI 应该把这一点说出来，而不是凭空编造。

### 18.3 试运行并应用 AI 的建议

```mermaid
flowchart TD
  A(["AI 的建议"]) --> B{"有多少？"}
  B -->|几条命令| C["命令：试运行"]
  B -->|通过 API 发多条| D["最小权限密钥和 dryRun"]
  B -->|几百条| E["数据迁移模板"]
  C --> F{"试运行通过了吗？"}
  D --> F
  E --> F
  F -->|没有| G["更正，或者让 AI<br/>改好"]
  G --> F
  F -->|通过| H(["执行"])
  A -.->|自定义规则| I["草稿、模拟和测试中：<br/>9.3"]
```

1. **在页面上一条一条来**：**系统管理 → 命令**，找到命令，按 `input` 里的值填表（列表和对象用 JSON 写，和示例一样）。点 **试运行（不保存）**；通过了再点 **执行**。
2. **通过 API 一起发**，用一把权限最小、有效期短的 API 密钥（`apikey.create`；永远不要把带 `*` 的密钥交给 AI 或脚本）。先试运行：
   ```bash
   curl -s -X POST "$WMS_URL/api/commands/zone.create" \
     -H "Authorization: Bearer $WMS_LLAVE" -H "Content-Type: application/json" \
     -d '{"input":{"warehouseCode":"TDA","code":"FRIO","name":"Refrigerador 0 a 4 °C","kind":"cold"},"dryRun":true}'
   ```
   全部通过后，去掉 `"dryRun": true` 再发一次。
3. **用文件**做批量的（几百个商品或库位）：让 AI 根据你的电子表格填好**数据迁移模板**。批次检查会把每一行都试运行一遍，批次也可以回退。
4. AI 建议的自定义规则，先建成**草稿**、**模拟**（第 9.4 节），并让它们**测试中**运行几天，再启用。

### 18.4 要改的是代码，而不是配置

如果你要的已经不是配置，而是一项新功能，代码仓库根目录下的 `AGENTS.md` 会向任何编程助手说明那些不能破坏的规则（一切都是命令，库存只能移动、不能编辑，什么都不删除），并要求它在 `local` 层工作，不去碰核心。

---

## 19. 上线清单

第一天开工之前：

- [ ] `.env` 里的密码都已修改；应用以 `wms_app` 连接；诊断显示它无法删除数据。
- [ ] 系统管理员已开启 MFA（建议主管也开启）。
- [ ] 仓库已建好库房、库区、巷道、货架和库位；已检查过生成库位的预览。
- [ ] 已建好收货月台、备货区、发运区、退货区和隔离区。
- [ ] 货主、供应商、客户和承运商。
- [ ] 类别、品类和分组；相容性矩阵和场地限制。
- [ ] 商品带尺寸、重量、包装规格（TI × HI 对得上）和条码。
- [ ] 已在 **设置** 里用一个测试 SKU 检查过收货、上架、周转、包装和审批的设置。
- [ ] 用户的角色和访问范围都给到最小。
- [ ] 期初库存已通过数据迁移导入，并由另一个人批准；已做上线盘点。
- [ ] 自定义规则已模拟并处于测试中；会拦截的规则已经审批后启用。
- [ ] 仓库的主题和 RF 页面。
- [ ] 每日备份已开启，并已做过一次恢复测试。
