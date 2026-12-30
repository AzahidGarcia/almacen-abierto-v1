<!-- fuente: docs/manuales/tecnico/farmacia.md c6a83d58abfa -->
# 行业版技术手册 · 医药（医药配送中心）

[Español](../../../manuales/tecnico/farmacia.md) · [English](../../../en/manuales/tecnico/farmacia.md) · **简体中文** · [日本語](../../../ja/manuales/tecnico/farmacia.md) · [Português](../../../pt-BR/manuales/tecnico/farmacia.md) · [Deutsch](../../../de/manuales/tecnico/farmacia.md)

本手册说明 almacen-abierto 怎样适配一个药品配送中心：
哪些不改代码就配置好了，哪些需要编程，以及怎样灌入并测试这个场景。
请先读[标准技术手册](estandar.md)；这里只讲这个行业特有的内容。
业务流程、法规和资料来源见 [docs/procesos/nichos.md，第 3.4 节](../../../procesos/nichos.md#34-farmacia-y-dispositivos-médicos-distribuidor-o-cedis-de-cadena)。

**Botica Alameda** 这个品牌和所有数据（客户、批次、数量）都是虚构的。
商品是真实的（品牌和规格都是公开信息，来源见
`src/demo/nichos/productos.ts`）；条码不是真实的。这里的内容都不构成法规咨询。

| 带隔离的收货 | 管控药品笼区里的库存 |
|---|---|
| ![医药配送中心的收货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | ![医药的库存](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true) |

## 1. 这个行业要求什么，系统怎样满足

| 需求 | 怎样满足 | 类型 |
|---|---|---|
| 所有货物都先进隔离，直到药品质量负责人放行 | `inbound.receive_to_quarantine = true`（仓库）加上用 `receipt.inspection_decide` 检验；收货的人不能放行 | 设置 + 核心 |
| 隔离区也按商品分为冷藏或管控 | 除了 `CUA-01/02` 之外，还有库位 `R-CUA`（冷藏）和 `K-CUA`（管控） | 数据 |
| 2 到 8 °C 冷链；超出范围的不收 | 在类别 `FAR-REDFRIA` 上设 `inbound.temperature_range_c = {min:2,max:8}` 和 `inbound.temperature_out_of_range_action = reject` | 按类别设置 |
| 冷藏品只放冷藏库位 | 商品和库位上的 `temperatureClass: 'refrigerated'`；由 `core/location-rules.ts` 校验 | 核心 |
| 管控药品只放笼区，它的隔离区也在笼区 | 商品和库位上的 `controlled: true`；由 `applyMovement` 校验 | 核心 |
| 不收剩余效期不足 180 天的批次 | `inbound.min_shelf_life_days = 180`（仓库） | 设置 |
| 给药店拣货时 FEFO，且至少剩 90 天 | `outbound.allocation_strategy = FEFO`、`outbound.min_remaining_shelf_life_days = 90` | 设置 |
| 一格只放一种商品（规格相似） | 生成库位时设 `allowMixedItems: false`；同一商品的不同批次可以混放 | 数据 |
| 批次召回（卫生警报、被盗） | 带原因的 `lot.hold`；被冻结的批次不再被分配 | 核心 |
| 管控药品登记簿 | 部分实现：库存流水的自助报表；还缺完整的格式（见 3.1） | 待开发 |
| 管控药品只卖给许可证有效的客户 | 用客户自定义字段的代码规则（见 3.2） | 待开发（示例已就绪） |
| 批次的正向追溯 | 还缺一个专门的查询（见 3.3） | 待开发 |

## 2. 配置了什么（不写代码）

一切都来自 `apps/server/src/demo/nichos/farmacia.ts`，它**只用命令**搭建仓库，
就像一个人在“命令”页面、数据迁移或 API 里做的一样。

### 2.1 库区和库位

| 库区 | 编码 | 类型 | 库位 | 属性 |
|---|---|---|---|---|
| 常温隔离区 | `CUA` | `quarantine` | `CUA-01`、`CUA-02` | 角色 `quarantine` |
| 15 到 25 °C 常温库 | `GEN` | `storage` | A、B 两条通道，3 层，每层 2 个货位 | `kind: shelf`、`allowMixedItems: false`、`allowMixedLots: true` |
| 2 到 8 °C 冷链 | `RED` | `cold` | 通道 R + `R-CUA`（冷藏隔离区） | `temperatureClass: refrigerated` |
| 管控药品笼区 | `CTRL` | `controlled` | 通道 K + `K-CUA`（管控隔离区） | `controlled: true` |

### 2.2 类别（品类）和设置

类别：`FAR-MED` 药品，下有子类别 `FAR-REDFRIA` 冷链和 `FAR-CTRL`
管控药品（除了自己设的以外，继承父类别的设置），以及 `FAR-DISP` 医疗器械。

| 设置 | 层级 | 值 | 效果 |
|---|---|---|---|
| `outbound.allocation_strategy` | 仓库 FAR | `FEFO` | 先到期的先出 |
| `outbound.min_remaining_shelf_life_days` | 仓库 FAR | 90 | 剩余不足 90 天的批次不拣 |
| `inbound.receive_to_quarantine` | 仓库 FAR | `true` | 全部冻结入库，等待检验 |
| `inbound.min_shelf_life_days` | 仓库 FAR | 180 | 效期短的批次在月台拒收 |
| `inbound.putaway_zone_codes` | 仓库 FAR | `["GEN","CUA"]` | 默认的上架库区 |
| `inbound.putaway_zone_codes` | 类别 FAR-REDFRIA | `["RED"]` | 冷藏品只进冷链区 |
| `inbound.putaway_zone_codes` | 类别 FAR-CTRL | `["CTRL"]` | 管控品只进笼区 |
| `inbound.temperature_range_c` | 类别 FAR-REDFRIA | `{"min":2,"max":8}` | 要求录入并检查温度 |
| `inbound.temperature_out_of_range_action` | 类别 FAR-REDFRIA | `reject` | 超出范围的不收 |
| `ui.theme` | 仓库 FAR | 预设 `botica` | 所有页面都用 Botica Alameda 的绿色 |

因为解析是从具体到通用，胰岛素的温度范围取自类别 `FAR-REDFRIA`，
FEFO 策略取自仓库。“设置”页面会显示每个值来自哪里。

### 2.3 推荐的自定义规则（JSON，不写代码）

为了让测试只衡量核心，场景里没有启用它们；可以在**自定义规则**里从模板创建，
也可以通过 API 创建：

```text
rule.create_from_template { template: "controlado_doble_escaneo", code: "FAR-DOBLE" }
role.copy { fromCode: "supervisor", code: "responsable_sanitario", name: "Responsable sanitario" }
rule.create_from_template { template: "controlado_solo_rol", code: "FAR-ROL", params: { role: "responsable_sanitario" } }
rule.set_status { code: "FAR-DOBLE", status: "testing" }   # 先提示一周，再改成 "active"
```

- `controlado_doble_escaneo`（`pick.validate`）：第二次扫码必须和管控药品的 SKU
  或某个条码一致（带 `mustMatch: item.codes` 的 `require_field`）。
- `controlado_solo_rol`（`task.assign`）：含管控药品的任务只能由指定角色领取。
- 一条按固定名单限定授权客户的自定义 JSON 规则：

```json
{
  "code": "FAR-CTRL-CLIENTES", "name": "Controlados solo a farmacias autorizadas", "hook": "pick.validate", "onError": "block",
  "definition": {
    "when": { "all": [
      { "field": "item.controlled", "op": "eq", "value": true },
      { "not": { "field": "order.customer", "op": "in", "value": ["FAR-FARMACIACENTRO"] } }
    ] },
    "then": [{ "action": "block", "message": "{order.customer} no está autorizado para recibir controlados." }]
  }
}
```

固定名单适合起步；当有几十个客户、许可证会到期时，最好用 3.2 的代码规则。

## 3. 需要开发的部分

### 3.1 管控药品登记簿

方案（尚未开发；虚线框是缺少的部分）：

```mermaid
flowchart LR
  A(["一种管控药品的流水"]) --> B["自助报表：<br/>不写代码的第一版"]
  A -.-> C["view.controlled_ledger：<br/>完整格式"]
  C -.-> D["controlled_ledger.close<br/>带 needsApproval"]
  D -.-> E(["由另一个人签字"])
```

现在数据是完整的（管控药品的每次入库、出库和调整都是一条带批次、用户和参考号的不可变流水），
但还没有符合登记簿格式的报表。

不写代码的第一版，在**自助报表**里做（`report.save`）：

```json
{
  "source": "movements",
  "columns": ["created_at", "movement_type", "sku", "description", "lot", "from_location", "to_location", "qty", "user", "is_correction"],
  "filters": [{ "column": "item_class", "op": "eq", "value": "FAR-CTRL" },
              { "column": "day", "op": "between", "value": "2026-12-01", "value2": "2026-12-31" }],
  "sort": [{ "column": "created_at", "dir": "asc" }]
}
```

要做成完整格式，还缺一个专门的查询
（在新模块或 `modules/reports.ts` 里写 `view.controlled_ledger`）：
按商品和期间的期初、期末库存，每次出库对应的发票或处方单号
（现在保存的是指向订单的参考号），以及期间结束时药品质量负责人的签字。
最后这一项应该是一条带 `needsApproval` 的命令
`controlled_ledger.close`，由另一个人签字。

### 3.2 管控药品只卖给许可证有效的客户

方案（`src/local/` 里的代码规则，默认不启用）：

```mermaid
flowchart LR
  A(["pick.validate"]) --> B{"是管控商品吗？"}
  B -->|否| Z(["继续"])
  B -->|是| C{"客户的自定义字段里<br/>有有效的许可证吗？"}
  C -->|是| Z
  C -->|没有或已过期| X(["block 并给出提示"])
  A -.->|规则出错| Y["由 onError 决定"]
```

用已有的部件就能搭起来：

1. 客户的一个**自定义字段**（不写代码）：
   `custom_field.define { entity: "partner", code: "licencia_vence", label: "Licencia sanitaria vence", dataType: "date" }`，
   再用 `custom_field.set_values` 给每家药店填上值。
2. `src/local/` 里一条读取它的**代码规则**。文档里的示例
   （不在代码仓库里）：

```ts
// src/local/farmacia-licencia.ts
// 禁止把管控药品拣给没有有效许可证的客户。
import { registerCodeRule, unregisterCodeRule } from '../core/custom-rules.js';
import { getCustomValues } from '../core/custom-fields.js';
import type { ModuleRegistrar } from '../modules/index.js';

export const reglaLicenciaControlados: ModuleRegistrar = () => {
  unregisterCodeRule('local.far_licencia');
  registerCodeRule({
    code: 'local.far_licencia',
    name: 'Controlados solo a clientes con licencia vigente',
    hook: 'pick.validate',
    priority: 10,
    onError: 'block', // 拿不准时，就不拣管控药品
    async evaluate({ get, db, orgId }) {
      if ((await get('item.controlled')) !== true) return null;
      const cliente = (await get('order.customer')) as string | null;
      if (!cliente) return [{ action: 'block', message: 'Un controlado solo se surte a un cliente identificado.' }];
      const [p] = await db<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${orgId} AND code = ${cliente}`;
      const vence = p ? (await getCustomValues(db, orgId, 'partner', p.id)).licencia_vence : null;
      const hoy = new Date().toISOString().slice(0, 10);
      if (typeof vence !== 'string' || vence < hoy) {
        return [{ action: 'block', message: `La licencia sanitaria de ${cliente} no está vigente: no se surten controlados.` }];
      }
      return null;
    },
  });
};
```

3. 把它加进 `src/local/index.ts` 的 `loadLocalModules()`，并像
   `test/reglas-propias.test.ts`（“regla en código”）那样测试：一个没有该字段的客户、
   一个已过期的和一个有效的。

### 3.3 批次的正向追溯

方案（尚未开发）：

```mermaid
flowchart LR
  A(["view.lot_trace：SKU 和批次"]) -.-> B["inventory_movement<br/>pick 和 ship"]
  B -.-> C["allocation 和 outbound_order"]
  C -.-> D(["该批次的客户、订单<br/>和发运"])
```

为了在几小时内完成召回：一个批次发给了哪些客户、哪些订单、哪些发运。
数据都有（`wms.allocation` 关联批次和订单行；`ship` 流水记录了什么时候出库）。
还缺一个查询 `view.lot_trace { sku, lotCode }`，把 `inventory_movement`（类型为 `pick` 和
`ship`）、`allocation`、`outbound_order` 和 `partner` 关联起来，以及“库存”页面上的按钮。
它在 [nichos.md，第 7 节](../../../procesos/nichos.md#7-qué-falta-para-este-nicho-todos-los-nichos-priorizado) 里是优先级 1。

### 3.4 冷链的温度监控

和冷链行业一样：通过集成接收传感器读数，加一张读数表。
配方在[冷链手册](frio.md#31-持续监控库间温度)里。

## 4. 灌入场景

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["只用命令搭建"]
  B --> C["ASN → 收货进隔离 →<br/>放行 → 上架"]
  C --> D["召回批次 → FEFO 订单 →<br/>包装 → 盘点"]
  D --> E(["打印每一步发生了几次，<br/>以及每个异常的提示信息"])
  C -.->|11 °C 的胰岛素、剩 60 天的 Amoxil、<br/>放在笼区外的 Rivotril| X["被拦下的异常"]
```

需要 Postgres 和已安装的依赖（见 README）。

```bash
pnpm seed:nicho farmacia              # 组织 NICHO-FARMACIA，小规模
pnpm seed:nicho farmacia -- --completo   # 每条通道 6 个货架，20 张订单，每行 10 箱
pnpm dev                              # 用 admin_farmacia 和打印出来的密码登录
```

运行结束时，它会打印当天每一步发生了几次，以及系统拦下每个异常时给出的提示：

| 当天的步骤 | 发生了什么 | 系统拦下的异常 |
|---|---|---|
| 药厂的 ASN | 每种商品都带批次和效期；Electrolit 分两个批次 | — |
| 收货 | 全部进隔离（常温、冷藏或管控） | 11 °C 的胰岛素：“超出 2 到 8 °C 的范围”，记为月台拒收 |
| | | 剩余效期 60 天的 Amoxil：拒收（最少 180 天） |
| 放行 | 质检用户放行检验（不是收货的那个人） | — |
| 上架 | 按类别进常温区、冷链区或笼区 | 把氯硝西泮从笼区移到 `A-01-01-01`：因为是管控品而被拦截 |
| 召回 | 对批次 M24J477 执行 `lot.hold`（被盗批次警报） | 被冻结的批次不会分配给任何订单 |
| 订单 | 两家药店，FEFO 波次，包装和发运 | — |
| 盘点 | 对管控药品和胰岛素做循环盘点，没有差异 | — |

用户：`admin_farmacia`、`far_supervisor`、`far_operador` 和 `far_calidad`（负责放行隔离的人）。
密码只显示一次，登录时会要求修改。演示数据关闭了强制 MFA，方便快速试用；
在生产环境里请保持开启。

## 5. 测试

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t farmacia"]) --> B["在测试数据库里<br/>跑场景的一天"]
  B --> C{"隔离、放行、拦截，<br/>余额与账本一致？"}
  C -->|是| D(["绿"])
  C -->|否| E(["红：指出哪一步失败"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_far npx vitest run test/nichos.test.ts -t farmacia
```

测试“farmacia > un día”检查：全部进了隔离、全部被放行，一次因温度拒收、一次因效期太短拒收，
管控品被拦截，所有订单都已发运，被冻结的批次没有被分配，胰岛素从未进过常温库位，
拒收都记成了 `temperature` 和 `short_shelf_life` 差异，以及余额与流水账一致。

如果你加了 3.2 的规则，就在一个单独的文件（`test/local-farmacia.test.ts`）里加上它的测试，
并用它自己的 `createTestEnv`。

## 6. 这个行业的截图

它们来自 `pnpm seed:nicho farmacia`，使用药房主题，放在
`capturas` 分支（`farmacia/<escritorio|tableta|celular>/<pantalla>.png`）；`pnpm capturas:bajar` 把它们复制到 `docs/img/`。

| 手机：带温度收货 | 手机：拣货 | 电脑：自定义规则 |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="200" alt="手机上收货，医药"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true" width="200" alt="手机上拣货，医药"> | ![医药的自定义规则](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true) |
