<!-- fuente: docs/manuales/administracion/refacciones.md 02fd34d81218 -->
# 管理手册：汽车配件

[Español](../../../manuales/administracion/refacciones.md) · [English](../../../en/manuales/administracion/refacciones.md) · **简体中文** · [日本語](../../../ja/manuales/administracion/refacciones.md) · [Português](../../../pt-BR/manuales/administracion/refacciones.md) · [Deutsch](../../../de/manuales/administracion/refacciones.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

这是[标准手册](estandar.md)的行业版。它说明**在汽配经销商的仓库里配置什么、用什么值、为什么**；每个页面的通用步骤在标准手册里。

示例仓库：**虚构品牌“El Pistón”的经销商**（编码 `REF`，主题 **修理厂**），为两家修理厂和一个车队供货。真实商品：LTH 蓄电池 L-24F-710（16.77 kg，27.8 × 17.4 × 21.9 cm，第 8 类）和 L-47-660、NGK 火花塞 BKR6E-11 和 IZFR6B、日产原厂刹车片、FRAM 滤清器 PH3593A 和米其林 Primacy 4 205/55 R16 轮胎（来源见 `docs/procesos/nichos.md` §4.1）。

![El Pistón 的库存](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true)

---

## 0. 载入示例

```mermaid
flowchart LR
  A(["pnpm seed:nicho refacciones"]) --> B["该行业的<br/>组织和用户"]
  B --> C["仓库里有蓄电池、轮胎、<br/>小零件和旧件"]
  C --> D["一天里有蓄电池放错库区、<br/>缺货部分发运和旧件回收"]
  D --> E(["截图和手册；标为你自己加的，<br/>之后再添加"])
```

```bash
pnpm seed:nicho refacciones          # 组织 NICHO-REFACCIONES，用户 admin_refacciones
pnpm seed:nicho refacciones -- --completo
```

每一部分都会注明是**场景自带的**，还是要**你自己添加的**。

**与标准仓库相比有什么不同**

| 主题 | 标准版 | 汽配 |
|---|---|---|
| 库位 | 一种货架 | **小零件**搁板货架（一格一个 SKU）、**轮胎架**（每位 8 条）和**蓄电池加固货架**（可放腐蚀品，每层 300 kg） |
| 危险品 | — | **第 8 类**蓄电池只能放在可放危险品的库位；与易燃品（3）和气雾剂（2.1）不相容 |
| 周转 | 按收货 FIFO | 按**生产日期**（即批次）：放久了的蓄电池会亏电，轮胎不用也会老化 |
| 缺货 | 停下来 | 订单**部分发运**；对该货位盘点 |
| 退货 | 来自客户 | 修理厂交回的**旧件**（旧蓄电池），再退给厂家换取抵扣 |

---

## 1. 布局

![REF 的库位](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

*场景自带。*

| 库区 | 库位 | 属性 |
|---|---|---|
| `CHI` 小零件 | 巷道 `A`，4 层 × 4 位，搁板货架，用途 `pick` | `allowMixedItems: false` |
| `LLA` 轮胎架 | 巷道 `L`，2 层 × 2 位 | `maxUnits: 8`，不允许混放 |
| `BAT` 蓄电池（第 8 类） | 巷道 `B`，2 层 × 2 位，外加地面库位 `CASCOS-01` | `hazmatApproved: true`, `maxWeightKg: 300` |

```json
{ "warehouseCode": "REF", "zoneCode": "BAT", "role": "storage", "aisles": ["B"], "racks": 1,
  "levels": 2, "positions": 2, "kind": "shelf", "hazmatApproved": true, "maxWeightKg": 300 }
```

8 条轮胎的容量和每层 300 kg 是演示数据的设定：请用你的货架的技术参数。按重量算，每层 300 kg 能放 17 个 L-24F-710 蓄电池；体积会先成为限制。

---

## 2. 商品、类别和危险品

![REF 的存储规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas.png?raw=true)

**类别（场景）**：`REF-CHICAS`、`REF-LLANTAS`、`REF-ACUM` 和 `REF-CASCOS`。

**蓄电池**（联合国第 8 类，批次 = 生产日期）：

```json
{ "sku": "REF-LTH-24F-710", "description": "LTH Acumulador L-24F-710 AGM 12 V 70 Ah (Pieza, grupo BCI 24F)",
  "itemClassCode": "REF-ACUM", "lotControlled": true, "hazardClass": "8",
  "weightKg": 16.77, "lengthCm": 27.8, "widthCm": 17.4, "heightCm": 21.9,
  "attributes": { "grupo_bci": "24F", "cca": 710 } }
```

“非溢出型”AGM 蓄电池通过相应测试后，运输时可以豁免：请以厂家的资料为准。存储时按腐蚀品处理。

**隔离表（场景）**，为以后进易燃添加剂和气雾剂准备好了：

```json
{ "classA": "8", "classB": "3", "separation": "location", "note": "Corrosivos lejos de inflamables" }
{ "classA": "8", "classB": "2.1", "separation": "location", "note": "Corrosivos lejos de aerosoles inflamables" }
```

再加上在仓库级别设 `location.hazmat_requires_approved_location = true`。在场景里，把蓄电池上架到小零件货架会被拒绝：“REF-LTH-24F-710 是危险品（第 8 类），库位 A-01-01-01 未标记为可放危险品”。

**轮胎只放轮胎架（你自己添加）：** 分组 `REF-G-LLANTA`（分类 `size`）分给类别 `REF-LLANTAS`，并让库区 `LLA` **仅接受** `REF-G-LLANTA`，免得有人把轮胎架当杂物间用。

---

## 3. 设置

![REF 的设置](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ajustes.png?raw=true)

| 设置 | 级别 | 值 | 原因 | 来自 |
|---|---|---|---|---|
| `outbound.allocation_strategy` | 仓库 `REF` | `"FIFO"` | 最旧的先出 | 场景 |
| `location.hazmat_requires_approved_location` | 仓库 `REF` | `true` | 第 8 类只能放在可放危险品的库位 | 场景 |
| `inbound.putaway_zone_codes` | 类别 `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM`, `REF-CASCOS` | `["CHI"]`, `["LLA"]`, `["BAT"]`, `["BAT"]` | 每类货进各自的库区 | 场景 |
| `ui.theme` | 仓库 `REF` | 修理厂主题 | 第 6 节 | 场景 |
| `outbound.allocation_strategy` | 类别 `REF-ACUM` | `"LOT"` | 批次是生产日期 `F` + AAAAMMDD（年月日），按文本排序也正确：出厂最早的先出，即使它到得比较晚 | 你自己加 |
| `location.heavy_item_kg` | 类别 `REF-ACUM` | `15` | 蓄电池 16.77 kg，达不到 23 kg 的通用阈值；这样设它就算重物，人体工学上架会把它放低 | 你自己加 |
| `outbound.allow_substitution` | 仓库 `REF` | `true` | 建好替代品（`order.substitute_set`）后，拣货员可以拿等效件 | 你自己加 |
| `outbound.shortage_action` | 仓库 `REF` | `"ship_partial"`（默认） | 修理厂宁可先收到有货的部分 | 确认一下 |

轮胎要注意：DOT 码带的是周和年（`WWYY`，例如 `0126` = 2026 年第 1 周），按文本排序**不**正确。如果轮胎要用 `LOT`，批次就录成年加周（`2601`）；否则还是用 FIFO。

**ABC 循环盘点（你自己添加）**：A 类每周、B 类每月、C 类每季度（做法引自 `docs/procesos/nichos.md` §3.7）：

```json
{ "warehouseCode": "REF", "name": "ABC refacciones", "aDays": 7, "bDays": 30, "cDays": 90, "blind": true }
```

---

## 4. 自定义规则

每条规则都走标准手册里的流程：[草稿、模拟、测试中和启用](estandar.md#93-一步一步创建规则)。每条规则在哪里起作用：

```mermaid
flowchart LR
  A["上架建议"] --> B["移入库位"] --> C["调整"]
  R1["4.1 重物放低"] -.-> A
  R2["4.2 旧件只放 CASCOS-01"] -.-> B
  R3["4.3 超过 10 件的调整"] -.-> C
```

![REF 的自定义规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas-propias.png?raw=true)

*你自己添加。* 标准手册的流程（第 9 节）。

### 4.1 重物放低层

```mermaid
flowchart LR
  A(["建议上架库位"]) --> B{"重量超过 15 kg？"}
  B -->|否| C(["正常建议"])
  B -->|是| D["优先第 1 层，<br/>排除第 3、4 层"]
  D --> E(["建议放在低层"])
```

模板 **重物放低层**，设 15 kg、优先第 1 层、禁止第 3 层和第 4 层（小零件搁板货架有 4 层）：

```json
{ "template": "pesado_niveles_bajos", "code": "REF-PESADO-ABAJO",
  "params": { "weightKg": 15, "lowLevels": ["1"], "highLevels": ["3", "4"] },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

用 200 张收货单 **模拟**：每张都会显示原来建议的库位，以及加了规则后会建议的库位。因为它只改变建议，启用时不需要审批。

### 4.2 旧件只放在它的位置

```mermaid
flowchart LR
  A(["移动一个旧件"]) --> B{"目的地是 CASCOS-01 以外的<br/>存储或拣货库位？"}
  B -->|是| C(["拦截：要放 CASCOS-01"])
  B -->|否：CASCOS-01、月台<br/>或发运区| D(["执行"])
```

旧蓄电池（旧件）集中放在 `CASCOS-01`，好退还给厂家；和新货混在一起，就会有人把旧的卖出去。

```json
{ "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "REF-CASCOS" },
                     { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                     { "field": "location.code", "op": "neq", "value": "CASCOS-01" } ] },
  "then": [ { "action": "block", "message": "{item.sku} es un casco usado: va a CASCOS-01, no a {location.code}." } ] }
```

检查点*移入某库位*。按用途设的条件会放过月台和发运区，旧件从那里进出。

### 4.3 大额调整由主管批准

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"超过 10 件？"}
  B -->|是| C(["等待审批"])
  B -->|否| D(["直接生效"])
```

```json
{ "template": "ajuste_mayor_supervisor", "code": "REF-AJUSTE-10", "params": { "units": 10 },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

十个火花塞不算什么；十个蓄电池或十条轮胎就是一大笔钱。如果想按金额区分，最好按类别用 `inventory.adjust_approval_threshold_value` 加上单位成本（`inventory.unit_cost`）。

---

## 5. 字段和报表

![REF 的字段](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/campos.png?raw=true)

| 实体 | 编码 | 类型 | 用途 |
|---|---|---|---|
| 商品 | `numero_parte_fabricante` | 文本 | 包装盒上的零件号（410602581R） |
| 商品 | `requiere_casco` | 是/否 | 修理厂必须交回旧蓄电池 |
| 合作方（客户） | `tipo_cliente` | 列表：修理厂、车队、门店柜台 | 按客户类型出报表 |

**“待退旧件”**：数据来源*库存*；筛选*商品类别*等于 `REF-CASCOS`；列为库位、SKU、数量。

**“拣货缺货”**：数据来源*订单行*；筛选*缺货数量*大于 0；按 SKU 分组，对缺货数量求和。这是检查每个货位最小值的依据。

---

## 6. 修理厂主题

![修理厂外观](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/apariencia.png?raw=true)

*场景自带。* 钢灰配安全黄，窄体字便于在终端上快速阅读，疏密设为**紧凑**（门店柜台的屏幕能显示更多行）：

```json
{ "preset": "taller", "brandName": "El Pistón", "primary": "#334155", "accent": "#ca8a04",
  "background": "#f1f2f4", "surface": "#ffffff", "text": "#111827", "nav": "#1f2937",
  "font": "condensada", "radius": 4, "density": "compact", "fontScale": 1 }
```

![El Pistón 的拣货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true)

---

## 7. 示例这一天里系统拦下了什么

| 异常 | 系统怎么做 | 由哪项配置引起 |
|---|---|---|
| 蓄电池放到普通货架 | 拒绝上架 | `hazmat_requires_approved_location`，且库位没有 `hazmatApproved` |
| 货位里没有刹车片 | `pick.short`：申请盘点，订单部分发运 | `outbound.shortage_action` |
| 修理厂交回的旧件 | 盲收到 `CASCOS-01`，再退给厂家（`rtv.create`、`rtv.pick`、`rtv.ship`） | 旧件的库区和类别 |

## 8. 尚未覆盖的内容（实话实说）

- 零件号替代（旧号变成新号）作为主数据里的关系；目前只能当替代品处理。
- 按车型（年份、品牌、型号）的适配关系：通常放在销售系统里。
- 能自动移库的按周转率货位优化：`view.slotting` 只给建议，不移库。
- 把蓄电池的月龄作为规则条件（“超过 6 个月未补充电的不能卖”）：规则读的是批次的效期，不是生产日期。
