<!-- fuente: docs/manuales/administracion/moda.md df62da2c04e7 -->
# 管理手册：服饰、鞋类与电商

[Español](../../../manuales/administracion/moda.md) · [English](../../../en/manuales/administracion/moda.md) · **简体中文** · [日本語](../../../ja/manuales/administracion/moda.md) · [Português](../../../pt-BR/manuales/administracion/moda.md) · [Deutsch](../../../de/manuales/administracion/moda.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

## 一屏速览

- **这是什么：** 管理手册的鞋服电商中心行业版：配置什么、用什么值、为什么（布局、尺码矩阵、设置、退货、自定义规则、字段和主题）。
- **直接跳到：** [0. 载入示例](#0-载入示例) · [2. 尺码矩阵](#2-商品尺码矩阵) · [5. 服饰的自定义规则](#5-服饰的自定义规则) · [9. 尚未覆盖的内容](#9-尚未覆盖的内容实话实说)

这是[标准手册](estandar.md)的行业版。它说明**在服饰电商中心里配置什么、用什么值、为什么**；每个页面的通用步骤在标准手册里。

示例仓库：**虚构品牌“Paso Firme”的电商中心**（编码 `MOD`，主题 **秀场**），处理一两件的网上订单。真实商品：Flexi 鞋（棕色 415306 款，25 到 30 共 11 个尺码，含半码；419409 短靴及其他款式）、一款 Quirelli 皮鞋和 Levi's 501 牛仔裤（来源见 `docs/procesos/nichos.md` §4.4）。

![Paso Firme 的库存](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 0. 载入示例

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["该行业的<br/>组织和用户"]
  B --> C["仓库 MOD：拣货位、储备区、<br/>尺码矩阵和发货箱"]
  C --> D["一天的网上订单、空货位、<br/>逐件包装和一笔退货"]
  D --> E(["截图和手册；标为你自己加的，<br/>之后再添加"])
```

```bash
pnpm seed:nicho moda                # 组织 NICHO-MODA，用户 admin_moda
pnpm seed:nicho moda -- --completo  # 200 张订单
```

每一部分都会注明是**场景自带的**，还是要**你自己添加的**。截图来自这个场景。

**与标准仓库相比有什么不同**

| 主题 | 标准版 | 服饰与电商 |
|---|---|---|
| 商品 | 一个产品一个 SKU | **款式 + 颜色 + 尺码各一个 SKU**（即尺码矩阵）：棕色 415306 款就是 11 个 SKU |
| 拣货位 | 允许混放 | **一格一个 SKU**，免得拿错尺码；**蛇形**路线 |
| 订单 | 少而大 | 多，每单**一两件**，有截单时间 |
| 包装 | 可选，按数量 | **必须包装**，而且**逐件**扫（每双都扫），装进对应的发货箱 |
| 退货 | 少 | 多（据 NetSuite，网购服装退货率为 24.4%）：RMA、检验，然后放回货位 |
| 批次和效期 | 视商品而定 | 不适用；**季节**和款式作为商品数据记录 |

---

## 1. 布局：拣货位与储备区

![MOD 的库位](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ubicaciones.png?raw=true)

*场景自带。*

| 库区 | kind | 库位 | 属性 | 原因 |
|---|---|---|---|---|
| `PICK` 逐件拣货区 | pick | 巷道 `P1`、`P2`，4 层 × 3 位，搁板货架 | `allowMixedItems: false`，路线 `serpentine` | 一格一个 SKU（一个尺码）；拣货员顺一条巷道上去，从下一条巷道下来 |
| `RES` 储备区（整箱） | storage | 巷道 `R1`，3 层 × 2 位 | 类型 `case` | 收到的当季货按箱存放 |

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 10, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

在 **按范围生成** 里用 **预览**，可以看到巷道 `P2` 的顺序与 `P1` 正好相反。

**固定库位和补货（你自己添加）。** 卖得最好的尺码（26 到 28）各占一个专用货位，设最小值和最大值，从储备区补货：

```json
{ "warehouseCode": "MOD", "locationCode": "P1-01-02-02", "sku": "MOD-FX-415306-CAF-27", "minQty": 2, "maxQty": 6 }
```

（在场景里，27 码放在 `P1-01-02-02`；先在 **库存** 里确认一下，因为放着别的商品的货位不能设为固定库位。）

---

## 2. 商品：尺码矩阵

![MOD 的存储规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas.png?raw=true)

### 2.1 类别（场景自带）

`MOD-CALZADO` 和 `MOD-ROPA`。服饰行业最好再加一个商业**品类**（鞋类 > 男士 > 休闲），用于采购报表；类别则用来决定行为。

### 2.2 一个尺码一个 SKU

每个尺码都是单独的 SKU，带有款式、颜色、尺码和季节数据。场景里是这样建的：

```json
{ "sku": "MOD-FX-415306-CAF-27", "description": "Flexi Sneaker casual hombre estilo 415306 café talla 27 (Par en caja individual)",
  "itemClassCode": "MOD-CALZADO", "baseUom": "PZA",
  "attributes": { "estilo": "415306", "color": "Café", "talla": "27", "ancho": "EEE", "corte": "sintético", "temporada": "Permanente" } }
```

`attributes` 是自由数据，不做校验。如果你希望它们**经过校验，并作为报表的列出现**，就把它们改成自定义字段（第 6 节）。

### 2.3 发货箱目录（场景自带）

| 编码 | 用途 | 内尺寸 | 最大重量 | 皮重 |
|---|---|---|---|---|
| `ECO-ZAP` | 一双 | 36 × 24 × 14 cm | 5 kg | 0.25 kg |
| `ECO-MED` | 两件 | 40 × 30 × 25 cm | 10 kg | 0.4 kg |

这些尺寸是演示数据的设定（`carton.type_set`）。`pack.suggest` 按体积、尺寸和重量建议箱型。

### 2.4 分组（需要时你自己添加）

服装和皮鞋会吸收气味和湿气。如果你要加喷雾鞋类清洁剂或鞋油：

1. 分组 `MOD-G-ABSORBE`（分类 `odor`），分给 `MOD-ROPA` 和 `MOD-CALZADO`；分组 `MOD-G-OLOR`（分类 `odor`），分给清洁剂。
2. 在仓库级别设规则 `MOD-G-OLOR` ↔ `MOD-G-ABSORBE` = `adjacent`。
3. 如果清洁剂是易燃气雾剂（第 2.1 类），还要设它的危险品类别和可存放的库位（标准手册 §3.7）。

---

## 3. 设置

![MOD 的设置](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ajustes.png?raw=true)

| 设置 | 级别 | 值 | 原因 | 来自 |
|---|---|---|---|---|
| `outbound.require_packing` | 仓库 `MOD` | `true` | 不经过包装什么都不能发运 | 场景 |
| `outbound.pack_scan_each` | 仓库 `MOD` | `true` | 每双都要扫；不能手输数量 | 场景 |
| `inbound.putaway_zone_codes` | 仓库 `MOD` | `["RES"]` | 收到的货进储备区；拣货位靠补货填满 | 场景 |
| `returns.window_days` | 仓库 `MOD` | `30` | 退货期限 | 场景 |
| `ui.theme` | 仓库 `MOD` | 秀场主题 | 第 7 节 | 场景 |
| `returns.require_original_order` | 仓库 `MOD` | `true`（默认） | 每张 RMA 都要对应一张真实订单 | 你自己加（确认一下） |
| `returns.restock_opened` | 类别 `MOD-CALZADO` | `true` | 在家试穿过、鞋盒完整的鞋放回货位 | 你自己加 |
| `returns.restock_opened` | 类别 `MOD-ROPA` | `false` | 拆开过的衣服去检验，不直接放回货位 | 你自己加 |
| `outbound.pack_weight_check` | 仓库 `MOD` | `"warn"` | 大量单件包裹：提醒，但不停线 | 你自己加 |
| `count.event_triggers` | 仓库 `MOD` | `["empty_on_pick","pick_variance"]` | 拣货员发现货位为空时，盘点该货位 | 你自己加 |

**带截单时间的波次模板（你自己添加）**：14:00 之前进来的订单当天发出，用拣货车每车 6 单。

```json
{ "warehouseCode": "MOD", "code": "WEB-CORTE", "name": "Tienda en línea, corte 14:00", "pickMethod": "cluster",
  "stagingLocationCode": "PREP-01", "customerCode": "MOD-TIENDA", "cutoffTime": "14:00", "clusterSize": 6, "maxOrders": 300 }
```

---

## 4. 退货

作业流程图：[服饰用户手册中的退货](../usuario/moda.md#9-退货与换尺码)。每一步由哪项设置决定：

```mermaid
flowchart LR
  A(["客户寄回的包裹"]) --> B{"有 RMA 吗？"}
  B -->|没有| C{"returns.allow_without_rma"}
  C -->|关闭| X(["不收"])
  C -->|开启| D
  B -->|有| E{"在 returns.window_days 之内吗？"}
  E -->|否| F["审批"]
  E -->|是| D["在 DEV-01 收货"]
  F --> D
  D --> G{"returns.inspection_required"}
  G -->|是| H["检验"]
  G -->|否| I(["重新上架"])
  H -->|已拆开，且其类别关闭了<br/>returns.restock_opened| J(["不再回到可售"])
  H -->|状况良好| I
```

![MOD 的退货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

场景里跑了一笔完整的退货：客户想换尺码，创建 RMA（`rma.create`，原因 `TALLA`），这双鞋状况良好地到了 `DEV-01`，检验后处置为**重新上架**，放回它的货位。要让这一切跑通，你需要配置的有：

| 什么 | 在哪里 |
|---|---|
| 退货期限和 RMA 有效期 | `returns.window_days`, `returns.rma_valid_days` |
| 重新上架之前是否检验 | `returns.inspection_required` |
| 拆开过的商品能否回到可售 | 按类别设 `returns.restock_opened` |
| 没有 RMA 也收货（没有事先通知的包裹） | `returns.allow_without_rma`（建议关闭） |
| 退货库位 | 库区 `DEV`，库位 `DEV-01`，用途为 `returns` |

---

## 5. 服饰的自定义规则

每条规则都走标准手册里的流程：[草稿、模拟、测试中和启用](estandar.md#93-一步一步创建规则)。每条规则在哪里起作用：

```mermaid
flowchart LR
  A["移入库位"] --> B["任务"] --> C["分配"] --> D["发运"]
  R1["5.1 服装不放地面层"] -.-> A
  R3["5.3 加急优先"] -.-> B
  R4["5.4 清仓货不给网店"] -.-> C
  R2["5.2 没有运单号不发货"] -.-> D
```

![MOD 的自定义规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas-propias.png?raw=true)

*你自己添加。* 标准手册的流程（第 9 节）：草稿 → 模拟 → 测试中 → 启用。

### 5.1 服装不存放在地面层

```mermaid
flowchart LR
  A(["移库或上架服装"]) --> B{"第 1 层或更低？"}
  B -->|是| C(["拦截并给出消息"])
  B -->|否| D(["执行"])
```

纺织品会吸收地面的灰尘和湿气。

1. **新建规则**，编码 `MOD-ROPA-PISO`，*移往某库位*。
2. **如果……**（全部满足）：`item.classes` 包含 `MOD-ROPA`；`location.level_num` 小于或等于 `1`。
3. **那么……**：*拦截*，并给出消息。
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "MOD-ROPA" },
                        { "field": "location.level_num", "op": "lte", "value": 1 } ] },
     "then": [ { "action": "block", "message": "{item.sku} es ropa y {location.code} está a nivel de piso: súbela al nivel 2 o más." } ] }
   ```
4. 用最近的 **移动记录** **模拟**：会显示它本会拦下多少次 Levi's 501 的上架，以及在哪些货位。让它**测试中**运行一周，然后 **开启**（因为会拦截，所以要审批）。

### 5.2 网店的订单没有运单号就不发

```mermaid
flowchart LR
  A(["发运 MOD-TIENDA 的订单"]) --> B{"带运单号了吗？"}
  B -->|是| C(["已发运"])
  B -->|否| D["要求填写运单号"]
  D --> C
```

*发运时*，如果命令没有带运单号，就要求填写：

```json
{ "code": "MOD-GUIA", "name": "Pedido web sin guía no sale", "hook": "ship.validate", "priority": 20,
  "scope": { "kind": "warehouse", "code": "MOD" },
  "definition": {
    "when": { "all": [ { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
                       { "field": "input.trackingNumber", "op": "not_exists" } ] },
    "then": [ { "action": "require_field", "field": "input.trackingNumber", "label": "Número de guía de la paquetería" } ] } }
```

几张订单一起发运时，规则只看列表里的第一张：电商最好一张一张发运，每张带自己的运单号（场景里就是这么做的）。

### 5.3 加急订单优先

```mermaid
flowchart LR
  A(["拣货任务"]) --> B{"订单优先级是 1 或 2？"}
  B -->|是| C(["优先级 1"])
  B -->|否| D(["保持原优先级"])
```

优先级为 1 或 2 的订单（加急配送）先拣：

```json
{ "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "pick" },
                     { "field": "order.priority", "op": "lte", "value": 2 } ] },
  "then": [ { "action": "set_priority", "value": 1 } ] }
```

检查点*任务分配*。用 **未完成任务** 模拟。

### 5.4 留作清仓的货不按原价卖

```mermaid
flowchart LR
  A(["给订单分配库存"]) --> B{"客户是 MOD-TIENDA？"}
  B -->|是| C["排除库区 LIQ"]
  B -->|否| D["所有库区"]
  C --> E(["已分配批次和库位"])
  D --> E
```

季末会建一个库区 `LIQ`，把要去奥特莱斯的货移过去。这条规则防止网店拿走这些货：

```json
{ "when": { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
  "then": [ { "action": "exclude_locations", "where": { "zones": ["LIQ"] } } ] }
```

检查点*拣货时的分配顺序*。用 **未完成订单** 模拟，会显示哪些行原本拿的是 `LIQ` 里的鞋，加了规则后从哪里出。

---

## 6. 字段和报表

![MOD 的字段](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/campos.png?raw=true)

*你自己添加。*

| 实体 | 编码 | 类型 | 用途 |
|---|---|---|---|
| 商品 | `estilo` | 文本，必填 | 把同一款式的各尺码归到一起 |
| 商品 | `talla` | 文本 | 墨西哥鞋码（25、25.5……）或服装尺码 |
| 商品 | `temporada` | 列表：常年款、2026 秋冬、2027 春夏 | 清仓和报表 |
| 订单 | `canal` | 列表：自营网店、电商平台 | 按渠道统计退货 |
| 订单 | `regalo` | 是/否 | 不放价格单的包装 |

```json
{ "entity": "item", "code": "temporada", "label": "Temporada", "dataType": "list",
  "options": ["Permanente", "Otoño-Invierno 2026", "Primavera-Verano 2027"] }
```

把商品上已有的 `attributes` 转成经过校验的字段：用 **录入或更正某条记录的值** 逐个转，或者通过数据迁移导入 `customFields.estilo` 列。

![MOD 的报表](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reportes.png?raw=true)

**“按款式和尺码的库存”**：数据来源*库存*；列为 `estilo`、`talla`、SKU、库位、可用数量；按 `estilo` 和 `talla` 分组，对可用数量求和。一眼就能看出断码（某些尺码为零）。

**“本月退货”**：数据来源*库存流水*；筛选*类型*等于 `return`；按 SKU 分组，对数量求和。

---

## 7. 秀场主题

![秀场外观](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/apariencia.png?raw=true)

*场景自带。* 象牙白底上的梅紫和珊瑚色，几何风格字体，大圆角：

```json
{ "preset": "pasarela", "brandName": "Paso Firme", "primary": "#6d2851", "accent": "#d9485f",
  "background": "#faf6f3", "surface": "#ffffff", "text": "#24141d", "nav": "#3f1430",
  "font": "geometrica", "radius": 14, "density": "comfortable", "fontScale": 1 }
```

逐件包装在包装台上用平板电脑完成：

![Paso Firme 的包装](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/tableta/empaque.png?raw=true)

**只靠扫码的拣货 RF 页面（你自己添加）**：在 **个性化设置 → RF 页面** 里，针对仓库 `MOD`：

```json
[ { "flow": "pick", "title": "Surtir pieza", "requireScan": true,
    "steps": [ { "field": "locationCode" }, { "field": "sku" } ] } ]
```

---

## 8. 示例这一天里系统拦下了什么

| 异常 | 系统怎么做 | 由哪项配置引起 |
|---|---|---|
| 拣货员到了 27 码的货位，发现是空的 | `pick.location_empty`：申请盘点该货位，并从储备区重新分配 | 按事件触发的盘点；从存储区分配 |
| 扫了一双不属于这张订单的 30 码 | 包装时拒绝这一件 | 逐件包装 |
| 客户因尺码退货 | RMA、检验，放回它的货位 | 退货设置 |

## 9. 尚未覆盖的内容（实话实说）

- 把款式作为上级实体：一次建好整个尺码段，不用建报表就能按款式看库存。
- 挂装服装（挂装库位，以及挂装/叠装之间的转换）。
- 一步完成按季清仓（标记并移走某一季的全部货品）。
- 自定义规则目前还读不到订单的自定义字段（`canal`、`regalo`）：它们只用于录入和报表。
