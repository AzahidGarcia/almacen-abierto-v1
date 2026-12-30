<!-- fuente: docs/manuales/administracion/farmacia.md cd07889f962c -->
# 管理手册：医药与医疗器械

[Español](../../../manuales/administracion/farmacia.md) · [English](../../../en/manuales/administracion/farmacia.md) · **简体中文** · [日本語](../../../ja/manuales/administracion/farmacia.md) · [Português](../../../pt-BR/manuales/administracion/farmacia.md) · [Deutsch](../../../de/manuales/administracion/farmacia.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

## 一屏速览

- **这是什么：** 管理手册的医药配送中心行业版：配置什么、用什么值、为什么（带隔离区的库区、类别、设置、药品质量负责人、自定义规则、字段和主题）。
- **直接跳到：** [0. 载入示例](#0-载入示例) · [4. 药品质量负责人](#4-角色药品质量负责人) · [5. 医药的自定义规则](#5-医药的自定义规则) · [9. 尚未覆盖的内容](#9-尚未覆盖的内容实话实说)

这是[标准手册](estandar.md)的行业版。这里不再重复每个页面怎么用，而是说明**在医药配送中心里配置什么、用什么值、为什么**，以及效果是什么样子。通用步骤（怎样设定一项设置、怎样模拟一条规则）在标准手册里；这里给出链接。

示例仓库：**虚构品牌“Botica Alameda”的医药配送中心**（编码 `FAR`，主题 **药房**），为两家药店供货。商品是真实的（Tempra、Amoxil、Rivotril、Humulin N、Electrolit、BD Plastipak……），来源见 `docs/procesos/nichos.md` §4.2。

![Botica Alameda 的库存](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true)

---

## 0. 载入示例

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["组织 NICHO-FARMACIA<br/>和用户 admin_farmacia"]
  B --> C["仓库 FAR，含库区、类别、<br/>商品和设置：全部用命令建"]
  C --> D["一天带异常的<br/>运营"]
  D --> E(["自带的：截图和手册。<br/>你自己加的：标出的章节"])
```

```bash
pnpm seed:nicho farmacia            # 组织 NICHO-FARMACIA，用户 admin_farmacia
pnpm seed:nicho farmacia -- --completo
```

这个场景**只用命令**搭建仓库，并运行一天带异常的运营。本手册的每一部分都会注明是**场景自带的**，还是要**你自己按步骤添加的**。截图来自这个场景：你自己添加的内容，配置好之后才会出现在你的页面上。

**与标准仓库相比有什么不同**

| 主题 | 标准版 | 医药 |
|---|---|---|
| 收货 | 收货即可用 | 全部进**隔离**；由药品质量负责人放行，而且不能是收货的那个人 |
| 温度 | 常温 | **2 到 8 °C 冷链**，配冷藏隔离区；超出范围的在月台拒收 |
| 管控药品 | — | 只放**笼区**，它的隔离区也在笼区；双重扫码；由一个专门角色处理 |
| 周转 | FIFO | 严格 **FEFO**；剩余效期不足 180 天的不收，不足 90 天的不拣 |
| 库位 | 允许混放 | **一格只放一种商品**（避免混淆外观相似的规格） |
| 批次召回 | 偶尔 | 几小时内完成：`lot.hold`，该批次不再被分配 |

法规依据（摘自 `docs/procesos/nichos.md` §3.4）：墨西哥《卫生基本法》（Ley General de Salud）、《卫生用品条例》（Reglamento de Insumos para la Salud）、《墨西哥药典》（FEUM）关于经营场所的增补，以及墨西哥药监机构 COFEPRIS 对经销商的《高级卫生指令》（Alta Directiva Sanitaria）（每笔交易都要记录批次和效期、记录保存 3 年、隔离可疑产品、为召回保留可追溯性）。WHO 指南（TRS 1025，附件 7）要求隔离品、拒收品和管控药品有单独的区域，或者有一套安全性相当的电子系统。

---

## 1. 布局：各自带隔离区的库区

![FAR 的库位](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

*场景自带。* 关键思路：**隔离区也是存储库位**，所以冷藏品需要冷藏隔离区，管控药品需要管控隔离区。

| 库区 | kind | 库位 | 属性 | 原因 |
|---|---|---|---|---|
| `AND`、`SAL`、`DEV` | dock, staging, storage | `REC-01`, `PREP-01`, `EMB-01`, `DEV-01` | — | 每个仓库都有 |
| `CUA` 隔离区（常温） | quarantine | `CUA-01`, `CUA-02` | 用途和类型为 `quarantine` | 收到的货在这里等检验结论 |
| `GEN` 常温区 15 到 25 °C | storage | `A`/`B`-货架-层-位，3 层 × 2 位，搁板货架 | `allowMixedItems: false`, `allowMixedLots: true` | 一格一种商品；同一商品的不同批次可以 |
| `RED` 冷链区 2 到 8 °C | cold | `R-01-01-01`…… 和 `R-CUA` | `temperatureClass: refrigerated`，一格一种商品 | 胰岛素；`R-CUA` 是冷藏隔离区 |
| `CTRL` 管控药品笼区 | controlled | `K-01-01-01`…… 和 `K-CUA` | `controlled: true` | 精神类药品；`K-CUA` 是管控隔离区 |

生成常温区所用的命令（标准手册第 2.5 节）：

```json
{ "warehouseCode": "FAR", "zoneCode": "GEN", "role": "storage", "aisles": ["A", "B"],
  "racks": 6, "levels": 3, "positions": 2, "kind": "shelf",
  "allowMixedItems": false, "allowMixedLots": true }
```

还有冷藏隔离区，只有一个库位，温度与冷间相同：

```json
{ "warehouseCode": "FAR", "zoneCode": "RED", "code": "R-CUA", "role": "quarantine",
  "kind": "quarantine", "temperatureClass": "refrigerated" }
```

---

## 2. 类别、分组和商品

![FAR 的存储规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas.png?raw=true)

### 2.1 类别（场景自带）

| 类别 | 上级 | 商品 |
|---|---|---|
| `FAR-MED` 药品 | — | Tempra、Aspirina、Amoxil、Omeprazol、Metformina、Electrolit |
| `FAR-REDFRIA` 冷链（2 到 8 °C） | `FAR-MED` | Humulin N 瓶装和 KwikPen 笔 |
| `FAR-CTRL` 管控药品 | `FAR-MED` | Rivotril（氯硝西泮 2 mg） |
| `FAR-DISP` 医疗器械 | — | BD Plastipak 3 ml 注射器 |

子类别继承 `FAR-MED` 的设置（FEFO、最短剩余效期），只设定自己特有的（库区、温度）。

### 2.2 商品

真实示例：Humulin N 胰岛素在 2 到 8 °C 保存，不能冷冻（处方资料）。新建时带批次、效期和温度：

```json
{ "sku": "FAR-HUMULIN-N-10ML", "description": "Humulin N (Lilly) Insulina humana isófana 100 UI/ml (Frasco ámpula de 10 ml)",
  "itemClassCode": "FAR-REDFRIA", "baseUom": "PZA", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

氯硝西泮作为管控药品：`"controlled": true`，类别 `FAR-CTRL`。

### 2.3 分组和限制（你自己添加）

类别已经把每种商品派到各自的库区；分组则让**库区不接受其他任何东西**，免得有人“因为有空位”就把常温货塞进冷间。

1. **存储规则 → 分组 → 新建分组**：
   ```json
   { "code": "FAR-G-FRIO", "name": "Red fría", "category": "temperature", "preferredZoneCodes": ["RED"] }
   { "code": "FAR-G-CTRL", "name": "Controlado", "category": "pharma", "preferredZoneCodes": ["CTRL"] }
   ```
2. **分配或移除分组**：`FAR-G-FRIO` 分给类别 `FAR-REDFRIA`；`FAR-G-CTRL` 分给类别 `FAR-CTRL`。
3. **相容性 → 按库区的限制**：库区 `RED` **仅接受** `FAR-G-FRIO`；库区 `CTRL` **仅接受** `FAR-G-CTRL`。
   ```json
   { "warehouseCode": "FAR", "zoneCode": "RED", "groupCode": "FAR-G-FRIO", "mode": "only" }
   ```
4. **按商品** 标签页输入 `FAR-HUMULIN-N-PEN`：应显示它有从类别 `FAR-REDFRIA` 继承的 `FAR-G-FRIO`，首选库区为 `RED`。

核心本来就不允许管控药品离开笼区：在场景里，把 Rivotril 移到 `A-01-01-01` 会被拒绝，提示“FAR-RIVOTRIL-2-30 是管控商品：只能存放在管控库位……”。

---

## 3. 设置

![FAR 的设置](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ajustes.png?raw=true)

在 **设置** 里，在“按商品查看”中输入 `FAR-HUMULIN-N-PEN`：**来源** 列会显示哪些来自仓库、哪些来自类别。

| 设置 | 级别 | 值 | 原因 | 来自 |
|---|---|---|---|---|
| `outbound.allocation_strategy` | 仓库 `FAR` | `"FEFO"` | 先到期的先出 | 场景 |
| `outbound.min_remaining_shelf_life_days` | 仓库 `FAR` | `90` | 客户药店的政策 | 场景 |
| `inbound.receive_to_quarantine` | 仓库 `FAR` | `true` | 全部等待质量放行 | 场景 |
| `inbound.min_shelf_life_days` | 仓库 `FAR` | `180` | 剩余效期不足 180 天的批次不收 | 场景 |
| `inbound.putaway_zone_codes` | 仓库 `FAR` | `["GEN","CUA"]` | 默认上架库区 | 场景 |
| `inbound.putaway_zone_codes` | 类别 `FAR-REDFRIA` | `["RED"]` | 冷藏品进冷间 | 场景 |
| `inbound.putaway_zone_codes` | 类别 `FAR-CTRL` | `["CTRL"]` | 管控药品进笼区 | 场景 |
| `inbound.temperature_range_c` | 类别 `FAR-REDFRIA` | `{"min":2,"max":8}` | 冷链温度范围 | 场景 |
| `inbound.temperature_out_of_range_action` | 类别 `FAR-REDFRIA` | `"reject"` | 超出范围的不收 | 场景 |
| `ui.theme` | 仓库 `FAR` | 药房主题 | 见第 7 节 | 场景 |
| `inbound.require_temperature` | 类别 `FAR-REDFRIA` | `true` | 谁都不能不录温度就收胰岛素 | 你自己加 |
| `inbound.allow_keyed_entry` | 类别 `FAR-CTRL` | `false` | 管控药品只能扫码，不能手输 | 你自己加 |
| `lpn.allow_mixed_lots` | 仓库 `FAR` | `false` | 一个托盘或箱子只放一个批次：召回才精确 | 你自己加 |
| `location.pick_forbid_mixed_expiry` | 仓库 `FAR` | `true` | 拣货位每格只有一个效期 | 你自己加 |
| `security.mfa_required_roles` | 组织 | `["admin","supervisor","responsable_sanitario"]` | 负责放行和冻结的人要开两步验证 | 你自己加 |

现场的结果（场景）：第二批送来的胰岛素温度为 **11 °C**，在月台被拒收，并用 `receipt.refuse` 记录，原因 `temperature`；一批 **60 天**后到期的 Amoxil 因剩余效期太短被拒收。

---

## 4. 角色：药品质量负责人

```mermaid
flowchart LR
  A(["把“主管”复制为<br/>responsable_sanitario"]) --> B["保留查看、检验、<br/>冻结和放行"]
  B --> C["user.set_roles，访问范围<br/>仅限仓库 FAR"]
  C --> D(["放行隔离品"])
  D -.->|是这个人自己收的货| X["不能放行"]
```

![FAR 的角色](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/roles.png?raw=true)

*你自己添加。* 在场景里，质量负责人用的是“主管”角色；在真实的药品仓库里，最好给一个专门的角色，权限够用即可：

1. **角色与权限 → 新建角色**（或以“主管”为基础 **复制为……**，再去掉多余的）。
2. 编码 `responsable_sanitario`，名称“药品质量负责人”。
3. 权限：
   ```json
   { "code": "responsable_sanitario", "name": "Responsable sanitario",
     "permissions": ["me.*", "view.*", "report.run", "approval.decide",
       "receipt.inspection_decide", "lot.hold", "lot.release",
       "inventory.hold_place", "inventory.hold_release", "inventory.change_status",
       "disposal.create", "count.plan_create", "count.submit"] }
   ```
4. 把它分配给那个人（`user.set_roles`），访问范围仅限仓库 `FAR`。

系统已经自带、这项业务也需要的四眼原则：收货的人不能放行隔离品；解冻被冻结的批次要由另一个人来做（`inventory.release_requires_other_person`）；销毁（`disposal.create`）一律要审批，并记录方式、见证人和记录单号。

---

## 5. 医药的自定义规则

每条规则都走标准手册里的流程：[草稿、模拟、测试中和启用](estandar.md#93-一步一步创建规则)。每条规则在哪里起作用：

```mermaid
flowchart LR
  A["分配"] --> B["任务"] --> C["拣货"] --> D["调整"]
  R3["5.3 Farmacia Centro：120 天"] -.-> A
  R2["5.2 管控药品只交给负责人"] -.-> B
  R1["5.1 管控药品双重扫码"] -.-> C
  R4["5.4 管控药品的调整须审批"] -.-> D
```

![FAR 的自定义规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true)

*你自己添加。* 四条规则，走完整的流程：创建、模拟、测试和启用（标准手册第 9 节）。

### 5.1 拣管控药品时双重扫码

```mermaid
flowchart LR
  A(["拣货"]) --> B{"是管控商品吗？"}
  B -->|否| Z(["正常继续"])
  B -->|是| C["扫码枪要求再扫一次"]
  C --> D{"与该商品的 SKU<br/>或某个条码一致吗？"}
  D -->|是| Z
  D -->|否| C
  B -.->|规则出错| X["为安全起见阻止操作"]
```

1. **自定义规则 → 模板 → 管控品拣货时双重扫码**。
2. 编码 `FAR-CTRL-2ESC`，**适用于**：仓库 `FAR`。
   ```json
   { "template": "controlado_doble_escaneo", "code": "FAR-CTRL-2ESC", "scope": { "kind": "warehouse", "code": "FAR" } }
   ```
   模板已经设好规则出错时*为安全起见阻止操作*。
3. 用手写案例 **模拟**：`item.controlled = true`。结果应显示该规则会要求再扫一次。
4. **测试** 两天；在 **历史 → 运行记录** 里能看到每次本会触发它的 Rivotril 拣货。
5. **开启**。因为它要求填写数据，启用要由另一个人在 **审批** 里批准。从那以后，拣管控药品时扫码枪会要求再扫一次，扫的必须与该商品的 SKU 或某个条码一致。

### 5.2 管控药品只由负责人处理

```mermaid
flowchart LR
  A(["生成任务"]) --> B{"是管控商品吗？"}
  B -->|是| C(["只留给角色<br/>responsable_sanitario"])
  B -->|否| D(["任何作业员都可以做"])
```

模板 **管控药品只由一个角色处理**：

```json
{ "template": "controlado_solo_rol", "code": "FAR-CTRL-ROL", "params": { "role": "responsable_sanitario" },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

用数据来源 **未完成任务** 模拟：会列出哪些任务会换处理人。启用时注意：作业员在“下一个任务”里不会再看到 Rivotril 的任务，所以负责人必须在班上。

### 5.3 Farmacia Centro 要求 120 天剩余效期

```mermaid
flowchart LR
  A(["给订单分配库存"]) --> B{"客户是 Farmacia Centro？"}
  B -->|是| C["最短剩余效期 120 天"]
  B -->|否| D["最短剩余效期 90 天"]
  C --> E["取更严格的"]
  D --> E
  E --> F{"有符合的批次吗？"}
  F -->|有| G(["符合要求的 FEFO 批次"])
  F -->|没有| H(["该行没有可用库存"])
```

通用政策是 90 天；某个客户可以要求更长：

```json
{ "template": "cliente_fefo_dias", "code": "FAR-CENTRO-120", "params": { "customerCode": "FAR-FARMACIACENTRO", "minDays": 120 },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

用 **未完成订单** 模拟：页面会逐行显示原来出哪个批次、加了规则后出哪个，以及哪些行会没有库存。不用规则的另一种做法：`customer.rotation_set`，设 `minShelfLifeDays: 120`（取更严格的最短剩余效期）。

### 5.4 管控药品的调整一律由另一个人批准

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"是管控商品吗？"}
  B -->|否| C(["正常阈值"])
  B -->|是| D(["待审批：由药品质量<br/>负责人批准"])
  E(["count.submit 或 movement.correct"]) --> F(["永远不会被拦截"])
```

管控药品出现差异要调查，不能直接调整了事。新规则（不是模板）：

1. **新建规则**，编码 `FAR-CTRL-AJUSTE`，**检查时机**：*调整时*。
2. **如果……**：`item.controlled` 等于 `true`。
3. **那么……**：*要求另一个人批准*，消息为 `Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario.`
   ```json
   { "when": { "field": "item.controlled", "op": "eq", "value": true },
     "then": [ { "action": "require_approval", "message": "Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario." } ] }
   ```
4. 用案例 `item.controlled = true`、`command.name =
   inventory.adjust` **模拟**。经审批后启用。

盘点（`count.submit`）和差错更正（`movement.correct`）永远不会被拦截：实际有多少，总能记录下来。

---

## 6. 字段和报表

![FAR 的自定义字段](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/campos.png?raw=true)

*你自己添加。*

| 实体 | 编码 | 类型 | 用途 |
|---|---|---|---|
| 商品 | `registro_sanitario` | 文本，必填 | 在 COFEPRIS 的注册号 |
| 商品 | `tipo_controlado` | 列表：精神药品、麻醉药品、不适用 | 管控药品台账的分类 |
| 合作方（客户） | `licencia_sanitaria` | 文本 | 客户药店的卫生许可证或备案 |
| 收货单 | `certificado_analisis` | 文本 | 负责人审核的检验报告编号 |

```json
{ "entity": "item", "code": "registro_sanitario", "label": "Registro sanitario", "dataType": "text", "required": true, "maxLength": 40 }
```

新增的必填字段只对从那一刻起新建的商品强制；已有商品用 **录入或更正某条记录的值** 补齐。

![FAR 的报表](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reportes.png?raw=true)

**报表“管控药品台账”**：数据来源*库存流水*；列为日期时间、类型、SKU、批次、从、到、数量、用户；筛选*商品类别*等于 `FAR-CTRL`；按日期排序。共享给 `responsable_sanitario`，每月下载为 Excel。

**报表“180 天内到期”**：数据来源*库存*；筛选*距到期天数*小于或等于 180；列为库位、SKU、批次、效期、可用数量。

---

## 7. 药房主题

![药房外观](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/apariencia.png?raw=true)

*场景自带*（`ui.theme` 设在仓库 `FAR` 级别），所以只有进入 `FAR` 的人才看得到：

```json
{ "preset": "botica", "brandName": "Botica Alameda", "primary": "#0f5c4d", "accent": "#c2410c",
  "background": "#f3f7f6", "surface": "#ffffff", "text": "#10201c", "nav": "#0b3d34",
  "font": "humanista", "radius": 8, "density": "comfortable", "fontScale": 1 }
```

药房绿，配赤陶色点缀和人文风格字体。修改方法：**个性化设置 → 应用到：仅仓库 FAR → 现成主题 → 药房**，再逐个调整颜色。在终端上是这样的：

![Botica Alameda 的 RF 页面](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true)

---

## 8. 示例这一天里系统拦下了什么

| 异常 | 系统怎么做 | 由哪项配置引起 |
|---|---|---|
| 11 °C 的胰岛素 | 拒收该行；记为差异 | `FAR-REDFRIA` 的温度范围和处理动作 |
| 剩余效期 60 天的 Amoxil | 拒收该行 | `inbound.min_shelf_life_days = 180` |
| 把氯硝西泮放到常温货架 | 拒绝这次移动 | `controlled` 库位 |
| 一批 Electrolit 收到药监警示（真实案例：批次 M24J477，据报被盗） | `lot.hold`；该批次不会分配给任何订单 | 批次冻结 |
| 收货人想放行自己收的货 | 不行：由负责人放行 | 带检验结论的隔离 |

## 9. 尚未覆盖的内容（实话实说）

- 用一次查询完成批次的正向追溯（发给了哪些客户）：目前要靠库存流水和订单拼出来。
- 拣管控药品之前校验客户的处方或许可证（`licencia_sanitaria` 字段能存下来，但目前还没有规则能比对它是否在有效期内）。
- 冷间温度的持续监测。
- 符合官方格式的管控药品台账（自助报表提供数据，不提供格式）。
