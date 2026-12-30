<!-- fuente: docs/manuales/administracion/frio.md 37cffc928ae7 -->
# 管理手册：冷链（冷藏与冷冻）

[Español](../../../manuales/administracion/frio.md) · [English](../../../en/manuales/administracion/frio.md) · **简体中文** · [日本語](../../../ja/manuales/administracion/frio.md) · [Português](../../../pt-BR/manuales/administracion/frio.md) · [Deutsch](../../../de/manuales/administracion/frio.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

## 一屏速览

- **这是什么：** 管理手册的食品冷库行业版：配置什么、用什么值、为什么（两个冷间、品类、按品类的设置、质检、自定义规则、字段和主题）。
- **直接跳到：** [0. 载入示例](#0-载入示例) · [3. 按品类的设置](#3-按品类的设置) · [5. 冷链的自定义规则](#5-冷链的自定义规则) · [9. 尚未覆盖的内容](#9-尚未覆盖的内容实话实说)

这是[标准手册](estandar.md)的行业版。它说明**在食品冷库里配置什么、用什么值、为什么**；每个页面的通用步骤在标准手册里。

示例仓库：**虚构品牌“Cumbre Fría”的冷库**（编码 `CFR`，主题 **冰川**），为一家门店和一家工业厨房供货。真实商品：Lala 1 L 牛奶、Yoplait 1 kg 酸奶、Lala 400 g 瓦哈卡奶酪、La Huerta 500 g 冷冻蔬菜、Bachoco 鸡块和鸡胸肉（来源见 `docs/procesos/nichos.md` §4.3）。

![Cumbre Fría 的库存](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true)

---

## 0. 载入示例

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["该行业的<br/>组织和用户"]
  B --> C["仓库 CFR：冷间、品类、<br/>商品和按品类的设置"]
  C --> D["一天里有温度超范围、<br/>回温冷冻品和损耗"]
  D --> E(["截图和手册；标为你自己加的，<br/>之后再添加"])
```

```bash
pnpm seed:nicho frio                # 组织 NICHO-FRIO，用户 admin_frio
pnpm seed:nicho frio -- --completo
```

每一部分都会注明是**场景自带的**，还是要**你自己添加的**。截图来自这个场景。

**与标准仓库相比有什么不同**

| 主题 | 标准版 | 冷链 |
|---|---|---|
| 库位 | 允许混放 | **一个托盘只放一种商品、一个批次**，这样 FEFO 才精确 |
| 温度 | 常温 | 两个冷间：**0 到 4 °C** 和 **-18 °C 及以下**；冷冻品绝不进冷藏间，反之亦然 |
| 收货 | 不量温度 | **每行都量温度**：回温的冷藏品拒收；回温的冷冻品**冻结入库**，由质检判定 |
| 周转 | FIFO | **FEFO**，各品类的最短剩余效期不同（乳制品 5 天、肉类 3 天、冷冻品 30 天） |
| 单位 | 件 | 生鲜鸡肉**按公斤**计，带小数 |
| 损耗 | 偶尔 | 每天都有，因过期产生，须填原因 |

法规依据（摘自 `docs/procesos/nichos.md` §3.2）：NOM-251-SSA1-2009，冷藏最高 7 °C（5.5.2），冷冻要保持产品冻结状态（5.5.3），温度计或记录仪要可见（5.2.5），要有温度记录（6.6.1），收货拒收标准：冷藏品高于 4 °C、冷冻品有解冻迹象（5.6.7 和表 1），以及加工品与未加工品分开存放（5.5.5）。

---

## 1. 布局：两个冷间

![CFR 的库位](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

*场景自带。*

| 库区 | kind | 库位 | 属性 |
|---|---|---|---|
| `REF` 冷藏间 0 到 4 °C | cold | 巷道 `F1`、`F2`，2 层 × 2 位 | `pallet_single`, `refrigerated`, `allowMixedItems: false`, `allowMixedLots: false` |
| `CON` 冷冻间 -18 °C | cold | 巷道 `C1`，2 层 × 2 位 | `pallet_single`、`frozen`，不允许混放 |
| `CON` | | `C-CUA` 冷冻隔离位；`C-MERMA` 冷冻损耗位 | `frozen` |

```json
{ "warehouseCode": "CFR", "zoneCode": "REF", "role": "storage", "aisles": ["F1", "F2"],
  "racks": 8, "levels": 2, "positions": 2, "kind": "pallet_single",
  "temperatureClass": "refrigerated", "allowMixedItems": false, "allowMixedLots": false }
```

隔离位和损耗位也是冷冻的：质检做决定期间，被冻结的冷冻品仍然是冷冻品。

开启 `location.enforce_temperature_class` 时（默认开启），场景里会出现一个典型错误：叉车司机想把冷冻蔬菜放到 `F2-01-01-01`，“因为离月台更近”，系统拒绝了（“FRI-LAHUERTA-COMB-500 是冷冻品，而库位 F2-01-01-01 是冷藏的”）。

---

## 2. 品类、分组和商品

![CFR 的存储规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas.png?raw=true)

### 2.1 类别（场景自带）

| 类别 | 上级 | 商品 |
|---|---|---|
| `CFR-REFRIG` 冷藏品 | — | — |
| `CFR-LACTEO` 乳制品 | `CFR-REFRIG` | Lala 牛奶、Yoplait、瓦哈卡奶酪 |
| `CFR-CARNE` 生鲜肉类 | `CFR-REFRIG` | 按公斤卖的 Bachoco 鸡胸和鸡柳 |
| `CFR-CONG` 冷冻品 | — | La Huerta 蔬菜、Bachoco 鸡块、冷冻鸡胸 |

### 2.2 按公斤计的商品

生鲜鸡胸按公斤存放和计数（基本单位 `KG`），拣货时带小数（一张 10.5 kg 的订单）：

```json
{ "sku": "FRI-BACHOCO-PECHUGA-KG", "description": "Bachoco Pechuga de pollo fresca (Por kilo)",
  "itemClassCode": "CFR-CARNE", "baseUom": "KG", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

如果你更想按件管理并记录实际重量，就用 `catchWeight: true` 加上标称重量和容差 `item.catch_weight_tolerance_pct`（标准手册 §3.6）。

### 2.3 生食永远放在即食食品下面（你自己添加）

冷藏间里同时放着生鸡肉和即食乳制品。FDA 的 Food Code 要求把动物源生食和即食食品分开，生食放在下面，免得滴到上面去。

1. **分组 → 新建分组**：
   ```json
   { "code": "CFR-G-CRUDO", "name": "Crudo de origen animal", "category": "food_safety" }
   { "code": "CFR-G-LISTO", "name": "Listo para comer", "category": "food_safety" }
   ```
2. **分配**：`CFR-G-CRUDO` 分给类别 `CFR-CARNE`；`CFR-G-LISTO` 分给类别 `CFR-LACTEO`。
3. **相容性 → 设置规则**，只针对库区 `REF`：
   ```json
   { "groupA": "CFR-G-CRUDO", "groupB": "CFR-G-LISTO", "separation": "below",
     "warehouseCode": "CFR", "zoneCode": "REF", "note": "Crudo abajo de listo para comer (Food Code); NOM-251 5.5.5" }
   ```
4. 保存时，如果现在有鸡肉放在某个乳制品上方，页面会提醒；**不符合规则的库存** 一栏会把它列出来，方便移走。

结果：某一列第 1 层放着酸奶时，把鸡胸上架到这一列的第 2 层会被拒绝；放在第 1 层可以。

---

## 3. 按品类的设置

![CFR 的设置](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true)

这个行业的关键在于：**每个品类自己决定温度范围、处理动作和最短剩余效期**。在 **设置** 里先输入 `FRI-BACHOCO-NUGGETS-500`，再输入 `FRI-LALA-ENTERA-1L`：**来源** 列会在 `CFR-CONG` 和 `CFR-LACTEO` 之间切换。

| 设置 | 级别 | 值 | 原因 | 来自 |
|---|---|---|---|---|
| `outbound.allocation_strategy` | 仓库 `CFR` | `"FEFO"` | 先到期的先出 | 场景 |
| `inbound.putaway_strategy` | 仓库 `CFR` | `["empty_location"]` | 一个托盘一个批次：总是放空位 | 场景 |
| `inbound.putaway_zone_codes` | 类别 `CFR-REFRIG` | `["REF"]` | 冷藏品进冷藏间（乳制品和肉类继承） | 场景 |
| `inbound.putaway_zone_codes` | 类别 `CFR-CONG` | `["CON"]` | 冷冻品进冷冻间 | 场景 |
| `inbound.temperature_range_c` | 类别 `CFR-REFRIG` | `{"min":0,"max":4}` | NOM-251 的拒收标准 | 场景 |
| `inbound.temperature_out_of_range_action` | 类别 `CFR-REFRIG` | `"reject"` | 回温的乳制品或鸡肉不收 | 场景 |
| `inbound.temperature_range_c` | 类别 `CFR-CONG` | `{"min":-30,"max":-15}` | 冷冻 | 场景 |
| `inbound.temperature_out_of_range_action` | 类别 `CFR-CONG` | `"quarantine"` | 回温的冷冻品**冻结入库**；质检查看冰晶 | 场景 |
| `outbound.min_remaining_shelf_life_days` | 类别 `CFR-LACTEO` | `5` | 发给客户的最短剩余效期 | 场景 |
| `outbound.min_remaining_shelf_life_days` | 类别 `CFR-CARNE` | `3` | | 场景 |
| `outbound.min_remaining_shelf_life_days` | 类别 `CFR-CONG` | `30` | | 场景 |
| `ui.theme` | 仓库 `CFR` | 冰川主题 | 第 7 节 | 场景 |
| `inbound.require_temperature` | 类别 `CFR-REFRIG` 和 `CFR-CONG` | `true` | 不量温度就不能收货 | 你自己加 |
| `lpn.allow_mixed_lots` | 仓库 `CFR` | `false` | 一个托盘一个批次 | 你自己加 |
| `outbound.over_pick_tolerance_pct` | 类别 `CFR-CARNE` | `3` | 按公斤从来不会刚好：多出 3% 以内可以接受 | 你自己加 |
| `inventory.require_reason_catalog` | 仓库 `CFR` | `true` | 每笔损耗都要从目录里选原因 | 你自己加 |

开启最后这一项之前，先建好“过期损耗”这个原因：

```json
{ "code": "CADUCIDAD", "category": "shrinkage", "direction": "out", "requiresApproval": false, "warehouseCode": "CFR" }
```

---

## 4. 质检与审批

```mermaid
flowchart TD
  A(["回温的冷冻品"]) --> B["CFR-CONG 的 quarantine：<br/>冻结入库到 C-CUA"]
  B --> C["由不是收货人的人执行<br/>receipt.inspection_decide"]
  C --> D{"检验结论"}
  D -->|不合格| E(["破损：经审批<br/>销毁"])
  D -->|合格| F(["上架到冷间"])
  G(["剩余效期不足的批次"]) --> H["不分配"]
  H --> I["inventory.adjust shrinkage，CADUCIDAD"]
  I -->|超过阈值| J(["审批"])
  K(["某个冷间故障"]) --> L(["按库位 inventory.hold_place"])
```

![CFR 的审批](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/aprobaciones.png?raw=true)

在场景里，质量负责人用的是“主管”角色。这个角色做什么、在哪里配置：

| 时机 | 命令 | 配置 |
|---|---|---|
| 鸡块到货时 -12 °C | 冻结入库到 `C-CUA`，生成一张待处理的检验单 | `CFR-CONG` 上的 `temperature_out_of_range_action = quarantine` |
| 质检看到冰晶 | `receipt.inspection_decide` 判为不合格，处置为破损 | 四眼原则：收货的人不能做判定 |
| 3 天后到期的牛奶（要求 5 天） | 不分配；用 `inventory.adjust` 作为损耗出库，类别 `shrinkage`，原因 `CADUCIDAD` | `CFR-LACTEO` 的最短剩余效期；调整的审批阈值 |
| 某个冷间故障 | 用 `inventory.hold_place` 逐个库位冻结 | （还不能一次冻结整个库区；见第 9 节） |

如果你想要一个专门的角色，就把 **主管** 复制为“质检”，保留 `receipt.inspection_decide`、`inventory.hold_place`、`inventory.hold_release`、`lot.hold`、`lot.release`、`disposal.create` 和各项查询。

---

## 5. 冷链的自定义规则

每条规则都走标准手册里的流程：[草稿、模拟、测试中和启用](estandar.md#93-一步一步创建规则)。每条规则在哪里起作用：

```mermaid
flowchart LR
  A["收货"] --> B["任务"] --> C["分配"]
  R1["5.1 必须录入温度"] -.-> A
  R2["5.2 温度临界提醒"] -.-> A
  R3["5.3 冷货优先上架"] -.-> B
  R4["5.4 工业厨房：7 天"] -.-> C
```

![CFR 的自定义规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas-propias.png?raw=true)

*你自己添加。* 流程和标准手册一样（第 9 节）：草稿 → 模拟 → 测试中 → 启用。

### 5.1 收货时必须录入温度

```mermaid
flowchart LR
  A(["收冷藏品或冷冻品"]) --> B{"带温度了吗？"}
  B -->|是| C(["进入温度范围检查"])
  B -->|否| D{"规则状态"}
  D -->|测试中| E(["只提醒：本会要求填写"])
  D -->|已启用| F["扫码枪要求录入温度"]
  F --> C
```

模板 **冷藏品必须录入温度**（冷藏品和冷冻品），编码 `CFR-TEMP`，适用于仓库 `CFR`：

```json
{ "template": "temperatura_al_recibir", "code": "CFR-TEMP", "scope": { "kind": "warehouse", "code": "CFR" } }
```

它的作用和 `inbound.require_temperature` 一样，但做成了规则：可以先测试几天（测试中只提醒），再把它变成强制的。

### 5.2 温度临界时提醒

```mermaid
flowchart LR
  A(["收冷藏品"]) --> B{"3.5 °C 或更高？"}
  B -->|否| C(["不提醒"])
  B -->|是| D(["收货并提醒：<br/>检查温度记录仪"])
```

3.8 °C 的乳制品可以收（范围是 0 到 4），但最好检查一下货车的温度记录仪。新规则：

1. **新建规则**，编码 `CFR-LIMITE`，**检查时机**：*收货时*。
2. **如果……**（全部满足）：`item.classes` 包含 `CFR-REFRIG`；`input.temperatureC` 大于或等于 `3.5`。
3. **那么……**：*只警告*。
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "CFR-REFRIG" },
                        { "field": "input.temperatureC", "op": "gte", "value": 3.5 } ] },
     "then": [ { "action": "warn", "message": "{item.sku} llegó en el límite de temperatura: revisa el registrador del camión." } ] }
   ```
4. 用最近的 **收货单** **模拟**：会显示有多少行本会提醒。因为它只警告，启用时不需要审批。

### 5.3 冷货优先上架

```mermaid
flowchart LR
  A(["生成任务"]) --> B{"是冷藏品或冷冻品<br/>的上架任务吗？"}
  B -->|是| C(["优先级 1"])
  B -->|否| D(["保持原优先级"])
```

货在月台上会升温：冷货的上架任务取最高优先级。

```json
{ "code": "CFR-ACOMODO-1", "name": "Acomodo de frío primero", "hook": "task.assign", "priority": 10,
  "scope": { "kind": "warehouse", "code": "CFR" },
  "definition": {
    "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "putaway" },
                       { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] } ] },
    "then": [ { "action": "set_priority", "value": 1 } ] } }
```

用 **未完成任务** 模拟：会显示哪些任务的优先级会提高。

### 5.4 工业厨房要求 7 天剩余效期

```mermaid
flowchart LR
  A(["给厨房的订单分配库存"]) --> B["最短剩余效期：取品类和客户<br/>两者中更严格的"]
  B -->|乳制品| C(["7 天：以客户为准"])
  B -->|冷冻品| D(["30 天：以品类为准"])
```

```json
{ "template": "cliente_fefo_dias", "code": "CFR-COCINA-7", "params": { "customerCode": "CFR-COCINAINDUSTRIALSUR", "minDays": 7 },
  "scope": { "kind": "warehouse", "code": "CFR" } }
```

取更严格的最短剩余效期：这个客户的乳制品按 7 天（比品类的 5 天长）；冷冻品仍是 30 天。

---

## 6. 字段和报表

![CFR 的字段](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/campos.png?raw=true)

*你自己添加。*

| 实体 | 编码 | 类型 | 用途 |
|---|---|---|---|
| 收货单 | `registrador_en_rango` | 是/否，必填 | 货车的温度记录仪没有记录到超温 |
| 收货单 | `placas` | 文本 | 冷藏车厢的车牌号 |
| 收货单 | `temp_caja_c` | 数字，-30 到 30 | 打开车厢时的厢内温度 |
| 商品 | `vida_util_dias` | 数字 | 出厂保质期，用来计算剩余效期百分比 |

```json
{ "entity": "receipt", "code": "registrador_en_rango", "label": "Registrador del camión en rango", "dataType": "boolean", "required": true }
```

![CFR 的报表](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reportes.png?raw=true)

**“按收货单的温度”**：数据来源*收货单*；列为收货单、供应商、SKU、批次、温度 °C、收货数量，以及字段 `registrador_en_rango`；按日期排序。这就是 NOM-251 要求的记录（6.6.1）。

**“过期损耗”**：数据来源*库存流水*；筛选*原因*等于 `CADUCIDAD`；按 SKU 分组，对数量求和；按月。

---

## 7. 冰川主题

![冰川外观](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/apariencia.png?raw=true)

*场景自带。* 冰蓝配青色，几何风格字体，圆角：

```json
{ "preset": "glaciar", "brandName": "Cumbre Fría", "primary": "#155e8a", "accent": "#0e7490",
  "background": "#eef5fa", "surface": "#ffffff", "text": "#0c1d2b", "nav": "#0b2a40",
  "font": "geometrica", "radius": 12, "density": "comfortable", "fontScale": 1 }
```

在冷间里要戴手套作业：疏密保持**宽松**，终端屏幕小的话，把字号调到 1.15×。终端上带温度的收货是这样的：

![Cumbre Fría 的收货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true)

---

## 8. 示例这一天里系统拦下了什么

| 异常 | 系统怎么做 | 由哪项配置引起 |
|---|---|---|
| 9 °C 的酸奶 | 拒收该行；`receipt.refuse`，原因 `temperature` | `CFR-REFRIG` 的温度范围和处理动作 |
| -12 °C 的鸡块 | 冻结入库；质检判定为破损 | `CFR-CONG` 的 `quarantine` 动作 |
| 冷冻品放进冷藏间 | 拒绝上架 | 库位和商品的温度类别 |
| 剩余 3 天的牛奶（要求 5 天） | 不拣；填原因作为损耗出库 | `CFR-LACTEO` 的最短剩余效期 |

## 9. 尚未覆盖的内容（实话实说）

- 冷间温度的连续记录（传感器）和报警。
- 月台到冷间之间脱离冷链的最长时间。
- 从箱子的 GS1-128 条码读取重量（批次和效期已经能读取）。
- 设备故障时一次冻结整个冷间的货：目前只能按库位（`inventory.hold_place`）。
- 本手册里的 `vida_util_dias` 字段仅供参考：目前还没有规则用到它。要求某个客户的剩余效期百分比，请用 `customer.rotation_set` 加 `minShelfLifePct`。
