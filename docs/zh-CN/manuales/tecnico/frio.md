<!-- fuente: docs/manuales/tecnico/frio.md b810011164b6 -->
# 行业版技术手册 · 冷链（食品冷库）

[Español](../../../manuales/tecnico/frio.md) · [English](../../../en/manuales/tecnico/frio.md) · **简体中文** · [日本語](../../../ja/manuales/tecnico/frio.md) · [Português](../../../pt-BR/manuales/tecnico/frio.md) · [Deutsch](../../../de/manuales/tecnico/frio.md)

本手册说明 almacen-abierto 怎样适配一个有冷藏间和冷冻间的冷库：
哪些不写代码就配置好了，需要什么集成和代码，以及怎样灌入并测试这个场景。
请先读[标准技术手册](estandar.md)。流程、标准（墨西哥食品卫生规范 NOM-251-SSA1-2009）
和资料来源见 [docs/procesos/nichos.md，第 3.2 节](../../../procesos/nichos.md#32-alimentos-refrigerados-y-congelados-cadena-fría)。

**Cumbre Fría** 这个品牌、客户、批次和数量都是虚构的；商品是真实的
（品牌和规格都是公开信息，来源见
`src/demo/nichos/productos.ts`）。

| 逐行记录温度的收货 | 按冷库间查看的库存 |
|---|---|
| ![冷库的收货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true) | ![冷库的库存](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) |

## 1. 这个行业要求什么，系统怎样满足

| 需求 | 怎样满足 | 类型 |
|---|---|---|
| 两个库间：冷藏 0 到 4 °C，冷冻 -18 °C 或更低 | 库区 `REF` 和 `CON`，库位的 `temperatureClass` 分别为 refrigerated 和 frozen | 数据 |
| 冷冻品绝不进冷藏间，反过来也一样 | 每条流水都经过 `core/location-rules.ts` 的温度校验，即使填了例外原因也一样 | 核心 |
| 温热的乳制品和肉类在月台拒收 | 在类别 `CFR-REFRIG` 上设 `inbound.temperature_range_c {0,4}` 和 `action = reject` | 按类别设置 |
| 温热的冷冻品冻结入库，由质检判定 | 在 `CFR-CONG` 上设 `inbound.temperature_range_c {-30,-15}` 和 `action = quarantine`；用 `receipt.inspection_decide` 判定 | 按类别设置 |
| FEFO，且各品类的最短剩余效期不同 | `outbound.allocation_strategy = FEFO`（仓库）；`outbound.min_remaining_shelf_life_days` 乳制品 5、肉类 3、冷冻品 30 | 按类别设置 |
| 一个托盘一个批次，让 FEFO 精确 | 货位上设 `allowMixedItems: false`、`allowMixedLots: false` | 数据 |
| 鲜鸡肉按公斤计 | 基本单位 `KG`，数量可带小数；实际重量用 `actualWeightKg` | 核心 |
| 带原因的过期损耗 | `inventory.adjust`，带 `category: shrinkage` 和 `reasonCode: CADUCIDAD` | 核心 |
| 生熟分开 | 存储组和兼容矩阵（见 2.3） | 数据 |
| 持续记录库间温度 | 尚缺：传感器集成（见 3.1） | 待开发 |
| 在月台上脱离冷链的时间 | 尚缺（见 3.2） | 待开发 |

## 2. 配置了什么（不写代码）

来源：`apps/server/src/demo/nichos/frio.ts`，只用命令。

### 2.1 库区和库位

| 库区 | 编码 | 库位 | 属性 |
|---|---|---|---|
| 0 到 4 °C 冷藏间 | `REF` | F1、F2 两条通道，2 层，每层 2 个货位 | `kind: pallet_single`、`refrigerated`，一种商品、一个批次 |
| -18 °C 冷冻间 | `CON` | 通道 C1 + `C-CUA`（冷冻隔离区）+ `C-MERMA` | `frozen`，一种商品、一个批次 |

冷冻品的隔离区和损耗区都在冷冻间**里面**：被冻结的商品照样需要低温。

### 2.2 品类和设置

类别：`CFR-REFRIG` 冷藏品，下有子类别 `CFR-LACTEO` 乳制品和
`CFR-CARNE` 鲜肉；`CFR-CONG` 冷冻品。

| 设置 | 层级 | 值 |
|---|---|---|
| `outbound.allocation_strategy` | 仓库 CFR | `FEFO` |
| `inbound.putaway_strategy` | 仓库 CFR | `["empty_location"]`（托盘放到空货位） |
| `inbound.putaway_zone_codes` | 类别 CFR-REFRIG / CFR-CONG | `["REF"]` / `["CON"]` |
| `inbound.temperature_range_c` | 类别 CFR-REFRIG | `{"min":0,"max":4}` |
| `inbound.temperature_out_of_range_action` | 类别 CFR-REFRIG | `reject` |
| `inbound.temperature_range_c` | 类别 CFR-CONG | `{"min":-30,"max":-15}` |
| `inbound.temperature_out_of_range_action` | 类别 CFR-CONG | `quarantine` |
| `outbound.min_remaining_shelf_life_days` | CFR-LACTEO / CFR-CARNE / CFR-CONG | 5 / 3 / 30 |
| `ui.theme` | 仓库 CFR | 预设 `glaciar` |

同一项设置在两个类别上取两个值，正是它让 9 °C 的酸奶被拒收、-12 °C 的鸡块被冻结入库：
业务上的差别在配置里，而不在代码里。

### 2.3 生熟不混放（存储规则）

基础场景没有灌入这部分；可以这样添加（在**存储规则**页面或通过 API）：

```text
storage_group.create  { code: "CRUDO",  name: "Cárnico crudo",  category: "food_safety", preferredZoneCodes: ["REF"] }
storage_group.create  { code: "COCIDO", name: "Listo para comer", category: "food_safety" }
storage_group.assign  { groupCode: "CRUDO",  targetKind: "item_class", targetCode: "CFR-CARNE" }
storage_group.assign  { groupCode: "COCIDO", targetKind: "item", targetCode: "FRI-BACHOCO-NUGGETS-500" }
storage_group.rule_set { groupA: "COCIDO", groupB: "CRUDO", separation: "below", warehouseCode: "CFR",
                         note: "Lo listo para comer siempre arriba de lo crudo (goteo)" }
```

（CRUDO 为生肉，COCIDO 为即食品；备注的意思是“即食品永远放在生肉上方（防滴漏）”。）

`separation` 接受 `location`、`adjacent`、`aisle`、`zone` 和 `below`。
和温度一样，由 `applyMovement` 在每条流水上检查。

### 2.4 冷链里有用的自定义规则

- 模板 `temperatura_al_recibir`（`receive.validate`）：要求每个冷藏或冷冻商品都录入温度，
  即使它的类别没有设温度范围。
- JSON 规则“如果货车到达时是热的，整张收货单都进隔离”：
  现在温度范围是逐行检查的；要针对整车，需要货车的数据。可以在 `receive.validate`
  上用 `require_field` 要求录入它（`data.temp_caja_c`），超过 4 °C 就拦截或要求审批：

```json
{
  "code": "CFR-CAJA-CALIENTE", "name": "Caja del camión arriba de 4 °C", "hook": "receive.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] },
    "then": [{ "action": "require_field", "field": "data.temp_caja_c", "label": "Temperatura de la caja del camión (°C)" }]
  }
}
```

  把这个数据和 4 °C 比较、再把这一行送进隔离，就得用代码规则了
  （JSON 不能把录入的数据和一个数字比较并改变目的地）；见 3.2。

## 3. 需要开发的部分

### 3.1 持续监控库间温度

方案（尚未开发；虚线箭头是缺少的部分）：

```mermaid
flowchart LR
  S(["传感器或网关"]) -.->|签名的 lectura@1 消息| A["集成收件箱"]
  A -.-> B["camera.reading_record"]
  B -.-> C[("wms.camera_reading")]
  B -.->|超出范围| D["事件 camera.out_of_range"]
  D -.-> E["onEvents 订阅者：<br/>冻结该库区并通知"]
  C -.-> F(["每个库间的曲线图"])
```

现在只在收货时测温度。一个库间如果夜里升温，会影响里面存放的所有东西。
用系统已有的部件，需要做的是：

1. **迁移** `NNN_lecturas_camara.sql`，建 `wms.camera_reading`（库区、
   传感器、时间、°C），受保护、不可变，带 RLS。完整的 SQL 见
   [标准手册，17.5](estandar.md#175-一个迁移)。
2. **命令** `camera.reading_record { warehouseCode, zoneCode, sensorCode, readAt, celsius }`，
   插入读数；如果超出库区的范围（按库区设的新设置
   `camera.range_c`，例如在 CON 上设 `{min:-25,max:-18}`），
   就发出 `camera.out_of_range`。
3. **传感器集成**：带 Wi-Fi 的记录仪或网关把每个读数发到收件箱，
   一个端点配一把只能调用 `camera.reading_record` 的 API 密钥，再加一个映射：

```text
apikey.create   { name: "sensores", permissions: ["camera.reading_record"] }
endpoint.create { code: "SENSORES", name: "Sensores de cámaras", secretEnv: "SENSORES_SECRET", apiKeyName: "sensores" }
mapping.publish { endpointCode: "SENSORES", messageType: "lectura@1", targetCommand: "camera.reading_record",
                  mapping: { "fields": { "warehouseCode": { "const": "CFR" }, "zoneCode": "$.camara",
                                         "sensorCode": "$.sensor", "readAt": "$.fecha",
                                         "celsius": { "path": "$.temp", "type": "number" } } } }
```

   每条消息都带 `X-Almacen-Message-Id`（传感器 + 时间），所以网关重发时不会产生重复读数。
4. **响应**：一个 `onEvents` 订阅者，在 `camera.out_of_range` 持续发生时
   （例如连续三次读数），排入一个任务去调用 `camera.excursion_hold`
   （示例见[标准手册，17.1](estandar.md#171-一条命令)），
   冻结这个库间里的批次，直到质检判定，并通过 webhook 通知。
5. **页面**：在“指标”里或一个单独的页面上画每个库间的曲线图，并把路由加进 `pantallas.spec.ts`。

在它做出来之前，实事求是的建议是：用记录仪厂商的系统保存温度记录，
一旦出现温度偏离，就用 `lot.hold` 冻结相关批次。

### 3.2 脱离冷链的时间和货车车厢温度

方案（代码规则，默认不启用）：

```mermaid
flowchart LR
  A(["receive.validate"]) --> B{"带了 data.temp_caja_c 吗？"}
  B -->|没有| C["require_field：<br/>货车车厢温度"]
  B -->|带了| D{"超过上限了吗？"}
  D -->|是| E(["提示或审批"])
  D -->|否| F(["继续"])
```

- 在收货单上保存货车车厢的温度和开门时间（`receipt` 的一个自定义字段就能不写代码地录入它们）。
- 在 `receive.validate` 上写一条代码规则，读取 `data.temp_caja_c`，超过上限时
  返回 `require_approval`（由质检决定），而不是直接拦截。
- 测量每个冷藏托盘从收货到上架的时间（`receive` 和 `putaway` 流水已经带时间），
  并用 `task.assign`/`set_priority` 让冷藏品优先上架：

```json
{
  "code": "CFR-FRIO-PRIMERO", "name": "Acomodar lo frío primero", "hook": "task.assign",
  "definition": {
    "when": { "all": [{ "field": "task.kind", "op": "eq", "value": "putaway" },
                      { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] }] },
    "then": [{ "action": "set_priority", "value": 5 }]
  }
}
```

  最后这条现在不写代码就能用。

### 3.3 余额里的重量

每条流水的实际重量都记在 `actual_weight_kg` 里，但余额仍然按基本单位记件数或公斤数。
对于按件卖的称重商品（整块奶酪、猪腿），还缺按余额累计的重量
（见 [docs/procesos/ubicaciones.md](../../../procesos/ubicaciones.md)）。

## 4. 灌入场景

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["数据迁移，带一批快到期的牛奶"]
  B --> C["逐行记录温度的收货"]
  C --> D["上架、判定、FEFO 订单、<br/>损耗和盘点"]
  D --> E(["步骤和异常的汇总"])
  C -.->|-12 °C 的鸡块被冻结，<br/>9 °C 的酸奶被拒收| X["异常"]
```

```bash
pnpm seed:nicho frio                 # 组织 NICHO-FRIO
pnpm seed:nicho frio -- --completo   # 每条通道 8 个货架，30 张订单，每行 8 个托盘
```

用户：`admin_frio`、`cfr_supervisor`、`cfr_operador` 和 `cfr_calidad`；
密码只打印一次，登录时会要求修改。

| 当天的步骤 | 发生了什么 | 系统拦下或处理的异常 |
|---|---|---|
| 通过数据迁移开场 | 一批 3 天后到期的牛奶 `LECHE-ANT`，用 `inventory.load` 导入 | — |
| 收货 | 逐行记录温度（冷藏 3 °C，冷冻 -20 °C） | -12 °C 的鸡块：冻结入库到 `C-CUA` |
| | | 9 °C 的酸奶：“超出 0 到 4 °C 的范围”，月台拒收 |
| 上架 | 托盘放到本库间的空货位 | 冷冻蔬菜放到 `F2-01-01-01`（冷藏间）并填了原因：照样被拦截 |
| 判定 | 质检判鸡块不合格（有冰晶），转为破损 | — |
| 订单 | 牛奶、酸奶、按公斤计的鸡胸肉（10.5 kg）和蔬菜；FEFO 波次 | 只剩 3 天的牛奶不被分配（乳制品要求 5 天） |
| 损耗 | 牛奶因过期做调整，原因为 `CADUCIDAD` | — |
| 盘点 | 冷冻品的循环盘点 | — |

## 5. 测试

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t cadena fría"]) --> B["场景的一天"]
  B --> C{"冻结、拒收、损耗、<br/>FEFO 和公斤数都对吗？"}
  C -->|是| D(["绿"])
  C -->|否| E(["红，并指出失败的步骤"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_frio npx vitest run test/nichos.test.ts -t "cadena fría"
```

“cadena fría > un día”检查：一次因温度冻结和一次因温度拒收，
冷冻品进冷藏间被拦截，质检判定，一次损耗（类别 `shrinkage`），
快到期的牛奶没有被分配，鸡肉按小数拣货（每张订单 10.5 kg），以及余额与账本一致。

传感器集成（3.1）最自然的测试位置是
`test/integrations.test.ts`：把同一条消息发两次，检查只有一条读数；
发一条超出范围的，检查事件。

## 6. 这个行业的截图

它们来自 `pnpm seed:nicho frio`，使用冰川主题，放在
`capturas` 分支（`frio/<escritorio|tableta|celular>/<pantalla>.png`）；`pnpm capturas:bajar` 把它们复制到 `docs/img/`。

| 手机：带温度收货 | 手机：盘点 | 电脑：按类别的设置 |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="200" alt="手机上收货，冷库"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true" width="200" alt="手机上盘点，冷库"> | ![冷库的设置](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true) |
