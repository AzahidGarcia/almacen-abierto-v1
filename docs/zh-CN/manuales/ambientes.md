<!-- fuente: docs/manuales/ambientes.md 90e0ee4ee2a4 -->
# 环境：生产、测试、开发和历史存档

[Español](../../manuales/ambientes.md) · [English](../../en/manuales/ambientes.md) · **简体中文** · [日本語](../../ja/manuales/ambientes.md) · [Português](../../pt-BR/manuales/ambientes.md) · [Deutsch](../../de/manuales/ambientes.md)

## 一屏速览

- **这是什么：** 环境（生产、测试、开发和历史存档）：怎样知道自己在哪个环境，以及怎样用一个可导出、可对比、可应用的配置包，把配置从一个环境带到另一个环境。
- **直接跳到：** [3. 典型流程](#3-典型流程) · [4. 配置包里带什么](#4-配置包里带什么不带什么) · [5. 读懂对比报告](#5-读懂对比报告) · [9. 命令](#9-命令) · [14. 把生产复制到测试](#14-把生产复制到测试脱敏) · [17. 还缺什么](#17-还缺什么或是模拟的如实说明)

几乎每家企业都有不止一套系统副本。一套用来真正干活，其他的用来测试、开发或查询旧数据。本手册说明每套是什么，以及怎样把配置从一套搬到另一套而不弄坏任何东西。

- **第 1 部分，写给所有人**（不需要懂系统）：每个环境是什么、怎样知道自己在哪个环境、典型流程，以及该做和不该做的事。
- **第 2 部分，写给技术人员**：变量、命令、文件格式、冲突及其解决办法、脱敏副本、历史存档和 CI/CD。

---

# 第 1 部分 · 写给所有人

## 1. 什么是环境？

想象一家餐厅。**出餐厨房**做的是要收钱的菜：那里不做试验。新菜上菜单之前，厨师会先在**试菜厨房**用同样的食材试做。去年的点菜单则收进**档案柜**，以备有人查问。

almacen-abierto 也是这样。每个环境都是一套完整的安装（有自己的服务器和自己的数据库），用途各不相同：

| 环境 | 顶栏颜色 | 用途 | 谁来用 | 数据 | 会向外发送吗？ |
|---|---|---|---|---|---|
| **生产环境** | 绿色 | 真正作业：收货、拣货、发运 | 全体员工 | 真实数据 | 会：订单发给 ERP，标签发给打印机，指令发给设备 |
| **测试** | 琥珀色 | 把一项更改（一条规则、一个新库位、一项设置）带到生产前先测试；做培训 | 主管、管理员、培训人员 | 生产的副本，**不含个人数据** | 不会（已拦截），除非技术人员有意打开 |
| **开发** | 紫色 | 编程和试验 | 开发人员 | 编造的或演示数据 | 不会（已拦截） |
| **历史存档** | 灰色 | 查询旧业务（审计、索赔、往年数据） | 需要查询的人 | 某个日期的固定快照 | 不会，而且**什么都不能录入** |

还可以有更多环境（比如一个培训环境）：凡是不叫这四个名字的，都按**测试**处理，这是最安全的。

## 2. 怎样知道自己在哪个环境？

应用右上角有一个彩色标签，写着环境名称：绿色的 **生产环境**、琥珀色的 **测试**、紫色的 **开发** 或灰色的 **历史存档**。不在生产环境时，屏幕顶边还会出现一条同色的细条。

如果看不到任何标签，说明服务器没有声明自己在哪个环境：请告诉安装它的人（缺少变量 `APP_ENV`，见第 2 部分）。

> 黄金法则：**录入重要内容之前，先看颜色。** 如果你要收一辆真实的货车，而顶栏是琥珀色，那你在测试环境里。

## 3. 典型流程

```mermaid
flowchart LR
    D["开发<br/>（编程并做简单测试）"] -->|"配置包"| P["测试<br/>（主管用接近真实的数据检查）"]
    P -->|"配置包<br/>对比 → 检查 → 应用"| R["生产环境<br/>（真实作业）"]
    R -->|"每日备份，脱敏"| P
    R -->|"某个日期的备份，只能查询"| A["历史存档"]
```

用文字说：

1. 有人在开发环境或直接在测试环境准备一项**配置**更改（比如新库位、一条“化学品不得放在食品上方”的规则，或一个新角色）。
2. 在测试环境里**测试**：收几单、拣几单测试订单，看规则是否按预期工作。
3. 从测试环境**下载**一个配置文件（“配置包”）。
4. 在生产环境里**对比**这个文件：系统会说明哪些是新增的、哪些会变（附之前和之后）、哪些有冲突。此时什么都还没保存。
5. 由一个人检查报告，同意后，由技术人员**应用**。要么全部生效，要么全不生效，并记入审计。
6. 每隔一段时间，用一份去掉个人数据的生产副本**刷新**测试环境，让测试环境贴近实际。
7. 年度结账时（或需要时），把生产的一份副本放进**历史存档**，单独查询。

### 3.1 怎样把一项更改从测试带到生产

```mermaid
flowchart TD
    A["在测试环境：系统管理 → 环境 → 下载文件"] --> B["在生产环境：系统管理 → 环境 → 选择文件"]
    B --> C{"报告里有冲突吗？"}
    C -- "有" --> D["阅读每项的原因。<br/>在测试环境里修好，或在生产环境手动处理"]
    D --> A
    C -- "没有，或是我们不想带过去的部分" --> E{"变更是预期的吗？"}
    E -- "不是" --> F["不要应用。检查测试环境里改了什么"]
    E -- "是" --> G["技术人员运行：pnpm entorno:aplicar archivo.json"]
    G --> H["全部在一个事务中完成，带权限、审计和审批"]
    H --> I{"有需要审批的吗？"}
    I -- "有" --> J["另一个人在审批中批准"]
    I -- "没有" --> K["完成。再对比一次会显示“没有需要应用的内容”"]
    J --> K
```

## 4. 配置包里带什么、不带什么

**会带**（配置和主数据）：

- 多级设置（组织、仓库、库区、库位、类别、品类、商品、货主级别）。
- 角色及其权限。
- 规则：商品品类、存储组及其分配、兼容矩阵（湿货与干货、化学品与食品）、自定义规则（连同状态：草稿、试用中、生效……）。
- 仓库、库区、库位类型和库位。
- 商品及其单位（件、箱、托盘、TI×HI）、条码和物理搬运属性。
- 货主。
- 波次模板。
- 外部设备（打印机、扫描器、电子秤……），**不含令牌**。
- 按角色保存的视图。
- 自定义字段（定义，不含值）。

**不带**（每个环境自己的）：

- 库存、流水、订单、收货单、盘点、装车单：**作业**数据永远不会随配置包复制。
- 用户、密码、两步验证、会话和 API 密钥。
- 设备令牌（每个环境另发新的）和任何类型的机密。
- 个人数据：客户和供应商的联系人、送货地址、司机。
- 每个人的个人视图。

一切都**按编码**（“仓库 WH1”、“库位 A-01-01-01”、“商品 LECHE-1L”），从不按内部编号：这些编号在不同环境之间会变，编码不会。

## 5. 读懂对比报告

报告先用几句话概括，再给出明细：

| 用词 | 含义 | 应用时会怎样？ |
|---|---|---|
| **新增** | 文件里有，本环境没有 | 新建 |
| **有变化** | 两边都有，数据不同。显示之前 → 之后 | 更新 |
| **相同** | 两边都有，完全一样 | 不动 |
| **仅在目标端** | 本环境有，文件里没有 | **不删除。** 只提醒（技术人员明确要求时才归档） |
| **冲突** | 这部分无法安全应用。会说明原因 | 这部分**不应用**；其余照常应用 |

报告示例：

```text
## 概要
- 12 项将新建。
- 3 项已存在且会变更。
- 420 项相同（不动）。
- 1 项仅存在于目标环境（不删除，只提醒）。
- 2 项有冲突：这些部分不会应用。请看下面每项的原因。

## 冲突（不会应用）
- 库位 · WH1/A-01-01-01：该库位在本环境中有 24 个单位：不会更改 maxWeightKg。请清空或手动更改。
- 商品及其单位 · DEMO/LECHE-1L：单位 CAJA 要从 12 件改为 6 件，而它在本环境中已有 24 个单位：拒绝此更改。请新建一个单位（例如 CAJA2）。

## 变更（之前 → 之后）
- 仓库 · WH1
  - name: 旧名称 → 仓库 WH1
```

## 6. 该做和不该做的

**该做：**

- 录入前先看顶栏颜色。
- 每项规则或库位的更改，都先在测试环境试过再带到生产。
- 应用前一定要先对比，并读完冲突。
- 配置文件带日期保存（或放进 git，见第 2 部分）：它们就是“什么时候带过去了什么”的历史。
- 每隔一段时间，用生产的脱敏副本刷新测试环境。

**不该做：**

- 不要在测试环境录入真实作业，也不要在生产环境做测试。
- 不要绕过脱敏副本把人员数据（客户、司机、用户）带到测试环境。
- 不要为了“看看会怎样”而打开测试环境的对外发送（发给 ERP 的消息、车间打印机）：一张测试订单可能会进入真实的 ERP。
- 不要用历史存档录入（它不允许）或作业。
- 如果报告里有谁都没预料到的变更，不要应用配置包。

## 7. 环境页面（系统管理 → 环境）

有权限的人会在 **系统管理** 菜单里看到 **环境** 入口（在设置旁边）。在那里：

1. **当前环境**：这台服务器所在的环境，以及消息和打印是否向外发送。
2. **下载本环境的配置**：下载文件（配置包）。
3. **查看这里会有什么变化**：选择一个从其他环境下载的文件，就会显示概要（新增、有变化、相同、仅在这里、有冲突）、带原因的冲突列表、带之前和之后的变更，以及新增内容。只对比**并试运行**，什么都不保存。

应用故意不放在网页上：这是一项大改动，由技术人员用命令执行（第 2 部分），这样能在一个事务中完成，并保存报告。

---

# 第 2 部分 · 写给技术人员

## 8. 环境标记：`APP_ENV`

每台服务器用一个环境变量声明自己的环境：

| 变量 | 取值 | 效果 |
|---|---|---|
| `APP_ENV` | `produccion`、`pruebas`、`desarrollo`、`archivo`（也接受 `prod`、`test`、`qa`、`staging`、`dev`、`archive`……；其他任何值 = `pruebas`） | 顶栏的标签和颜色（`GET /api/environment`，公开）；生产以外拦截对外发送；在 `archivo` 中总线拒绝一切录入 |
| `PERMITIR_SALIDAS` | 逗号分隔的列表：`webhooks`、`impresoras`，或 `todas` | 在生产以外的环境中，有意打开这些对外发送 |

生产以外拦截的内容（代码在 `apps/server/src/core/ambiente.ts`）：

- **Webhooks**（`webhook.deliver`，`modules/integrations.ts`）：什么都不发；该次投递记为失败并注明原因，不重试。
- 通过 TCP 向已登记打印机**直接打印**（`label.print`、`lpn.print`）：命令返回一个明确的冲突。通过设备网关打印不在这里拦截：在脱敏副本里，设备都被停用并换了新令牌，所以车间的网关连不上。
- 在**存档**环境中，总线还会拒绝除个人命令（`me.*`、自己的视图）以外的所有命令，以便能登录查询。

没有 `APP_ENV` 时，服务器的行为和以前一样（没有标签也不拦截），以免破坏现有安装；`/api/doctor`（安全页面）会提醒缺少这个变量。**请在所有服务器上设置它。**

## 9. 命令

所有命令都针对 `DATABASE_URL` 的数据库（运行所在的环境）：**在来源端导出**，**在目标端对比/应用**。

```bash
# 在来源端（例如测试环境）：生成配置包
pnpm entorno:exportar -- --org MIEMPRESA --salida config/paquete.json
pnpm entorno:exportar -- --secciones ubicaciones,articulos --salida solo-maestros.json

# 在目标端（例如生产环境）：对比并试运行，什么都不保存
pnpm entorno:comparar config/paquete.json -- --reporte comparacion.md --json comparacion.json

# 在目标端：对比、试运行、询问，然后在一个事务中应用
pnpm entorno:aplicar config/paquete.json -- --usuario admin --reporte aplicado.md
```

在 Docker 镜像中（没有 `tsx`）：`docker compose exec app node dist/cli/entorno.js comparar /ruta/paquete.json`。

选项：

| 选项 | 用途 |
|---|---|
| `--org CODIGO` | 组织。数据库里只有一个组织时可以不写 |
| `--usuario NOMBRE` | 由谁应用（默认 `admin`）。按此人的权限和范围执行，每项变更都以此人的名义记入审计 |
| `--secciones a,b` | 导出时只导出这些部分 |
| `--salida`、`--reporte`、`--json` | 输出文件（路径相对于你运行命令的位置） |
| `--archivar-sobrantes` | 归档仅存在于目标端的内容（默认只提醒）。从不删除 |
| `--si` | 不询问直接应用（CI） |
| `--falla-si-conflictos` | 有冲突时退出码为 2（CI） |

也可以通过 API（权限 `environment.export` 和 `environment.compare`，admin 角色拥有这两项；它们出现在角色目录里）：

- `GET /api/environment/export` 下载配置包（经由查询 `view.environment_export`，它遵从下载者的货主范围）。
- `POST /api/environment/compare` 带上 `{ "paquete": {...}, "archivarSobrantes": false }`，对比**并试运行**。返回 `{ informe, texto }`。
- 查询 `view.environment_compare` 只对比不试运行（只读）。

## 10. 内部如何运作

代码：`apps/server/src/entorno/secciones.ts`（每个部分读取什么、应用哪些命令）和 `apps/server/src/entorno/paquete.ts`（导出、对比、试运行、应用、报告）。

1. **规划。** 在目标端的一个只读事务中，读取配置包带来的每个部分，并按键（编码）逐一比对。每条记录的结果是 `nuevo`、`cambiado`（字段列表，带之前和之后）、`igual` 或 `solo_destino`。每个部分自己决定应用总线上的哪些命令、拦下哪些部分（并注明原因）。
2. **试运行。** 在一个最后会回滚的事务中，用 `dryRun` 执行所有命令，每条记录各有自己的 savepoint。失败的（权限、范围、业务校验、自定义规则、引用不存在）记为冲突并从计划中去掉；反复进行，直到全部通过（依赖于失败项的内容也会一并去掉）。
3. **应用。** 通过试运行的内容在**一个事务**中用 `bus.executeInTx` 执行：每条命令校验自己的输入、权限和范围，写下自己的 `command_log` 和审计，发出自己的事件，需要时创建审批申请。任何一条命令失败，就全部回滚，报告会说明原因。
4. **幂等。** 同一个文件应用两次，第二次什么也不会变：对比结果全是“相同”，没有要执行的命令（`ambientes.test.ts` 验证了这一点）。这里故意不用固定的幂等键：如果有人手动改过目标端，就按目标端当前的状态重新对比。

顺序：角色、货主、类别、品类、库位类型、仓库、库区、库位、商品、存储组、存储组分配、兼容性、自定义字段、设置、自定义规则、波次模板、设备和按角色的视图。要归档的放在最后，按相反顺序处理。

## 11. 文件格式

键已排序的 JSON（每次写出来都一样：可以放进 git 管版本、看 diff）。截取的示例：

```json
{
  "formato": "almacen-abierto/paquete-configuracion",
  "version": 1,
  "generado": "2026-12-23T20:00:00.000Z",
  "origen": { "ambiente": "pruebas", "organizacion": "MIEMPRESA" },
  "huella": "5b1c…",
  "secciones": {
    "almacenes": [{ "address": {}, "code": "WH1", "name": "Almacén WH1", "timezone": "America/Mexico_City" }],
    "ubicaciones": [{ "warehouseCode": "WH1", "code": "A-01-01-01", "zoneCode": "STO", "role": "storage", "maxWeightKg": 900, "pickSequence": 5, "...": "..." }],
    "articulos": [{ "ownerCode": "MIEMPRESA", "sku": "LECHE-1L", "baseUom": "PZA",
                    "uoms": [{ "uom": "CAJA", "factor": 12, "level": "case", "...": "..." }],
                    "barcodes": [{ "barcode": "7501055300013", "uom": "PZA" }], "...": "..." }],
    "ajustes": [{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "WH1", "warehouseCode": null, "value": "FEFO" }]
  }
}
```

`huella` 是 `secciones` 的 sha256：指纹相同的两个文件，内容完全一样。服务器会拒绝比自己版本新的配置包，以及它不认识的部分。

| 部分 | 键 | 使用的命令 |
|---|---|---|
| `roles` | 编码 | `role.upsert` · 归档：`role.archive` |
| `duenos` | 编码 | `owner.create` · 归档：`owner.archive`（需要审批） |
| `clases` | 编码 | `item_class.create` |
| `familias` | 编码 | `item_family.create`、`item_family.update` · 归档：`item_family.archive` |
| `tipos_ubicacion` | 编码 | `location_type.create` |
| `almacenes` | 编码 | `warehouse.create`、`warehouse.update` · 归档：`warehouse.archive`（需要审批） |
| `zonas` | 仓库/编码 | `zone.create` |
| `ubicaciones` | 仓库/编码 | `location.create`、`location.update` · 归档：`location.archive` |
| `articulos` | 货主/SKU | `item.create`、`item.update`、`item.uom_set`、`item.barcode_add`、`item.family_assign`、`item.handling_set` · 归档：`item.archive` |
| `grupos_almacenaje` | 编码 | `storage_group.create`、`storage_group.update` · 归档：`storage_group.archive` |
| `grupos_asignaciones` | 存储组/类型/货主/编码 | `storage_group.assign` · 归档：`storage_group.unassign` |
| `compatibilidad` | 一对存储组/仓库/库区 | `storage_group.rule_set` · 归档：`storage_group.rule_clear` |
| `campos_personalizados` | 实体/编码 | `custom_field.define` · 归档：`custom_field.archive` |
| `ajustes` | 键@级别:仓库/编码 | `setting.set` · 归档：`setting.clear`（恢复继承） |
| `reglas_propias` | 编码 | `rule.create`、`rule.update`、`rule.set_status`（启用可能需要审批） |
| `plantillas_ola` | 仓库/编码 | `wave.template_set` |
| `equipos` | 编码 | `device.register`（在目标端发新令牌）、`device.update` · 归档：`device.archive` |
| `vistas_por_rol` | 角色/表/名称 | `view_pref.save` · 归档：`view_pref.archive` |
| `disenos` | 类型/仓库/键（只含已发布的：扫码枪流程、宏和命令文案） | `flow.save_draft` + `flow.publish`、`macro.save_draft` + `macro.publish`、`command_text.publish`（按目标端的命令和规则校验；警告已在来源端接受过） · 归档：`flow.rollback`、`macro.rollback`、`command_text.rollback` |

## 12. 环境之间的信息差异

环境永远不会完全相同。需要知道的是：

- **ID 不能跨环境使用**；所以一切都按编码。如果某个编码改了名（比如一个库位改名），对配置包来说它就是一个新库位，旧的则变成“仅在目标端”。
- **默认货主与组织同名。** 所有环境都用同一个组织编码（`pnpm org:create -- --org MIEMPRESA`）；否则默认货主的商品会显示为另一个货主的新商品。
- **目标端有作业数据，来源端也许没有。** 所以涉及库存的危险变更会被拦截（第 13 节）。
- **目标端可能多出一些东西。** 商品上多出的包装或条码不算变更（没有删除它们的命令，它们也不碍事）。多出的整条记录显示为“仅在目标端”。
- **有些命令只能新增或修改，不能删除。** 在标注为这类的部分（角色、品类、仓库、存储组）中，配置包里某个字段为空而目标端有值（比如存储组的描述），不算变更。
- **用户不同。** 按角色的视图会带过去；个人视图不会。分配给设备的操作员不会带过去。

## 13. 冲突及其解决办法

| 冲突 | 为什么拦截 | 怎样解决 |
|---|---|---|
| “库位……有 N 个单位：不会更改……” | 库位里有货时改容量、角色、温度或混放，可能让货留在放不下或不该放的地方。拣货和上架顺序可以改 | 清空库位（移库）再重新应用，或者你确定的话就在目标端手动修改 |
| “……的基本单位要变更……且已有流水” | 已保存的数量会变成另一种意思（24 件会变成 24 升） | 用另一个 SKU 新建商品，旧商品清空后归档 |
| “单位 CAJA……要从 12 件改为 6 件，而它已有……” | 按箱盘点的数量会变 | 在测试环境新建另一个单位（CAJA2），再重新导出 |
| “编码重复：……已属于商品……” | 一个条码只能属于一个商品 | 在目标端从另一个商品上去掉这个条码，或修正配置包 |
| “文件中编码重复” | 同一个编码在配置包里出现了两次（文件被手动编辑过） | 只保留一个 |
| “没有修改……的命令”（货主、库区、类别、库位类型的名称；库位的库区或类型；批次/序列号/效期管理） | 系统没有把这种修改做成命令：它会绕开规则 | 如果确实要改，就在目标端手动修改，或新建一个 |
| “品类……的级别要变更” / “规则……的挂载点要变更” / “设备……的仓库、类型或协议有变化” | 这些属于身份变更 | 用另一个编码新建一个 |
| “试运行失败：……” | 总线上的某条命令拒绝了它：权限、范围、校验、自定义规则、目标端不存在的东西 | 读一下消息：与你在页面上看到的相同 |
| “没有归档……的命令” | 使用 `--archivar-sobrantes` 时，该部分没有归档功能（库区、类别、库位类型） | 保持原样；需要的话手动归档 |

需要另一个人审批的操作（归档货主或仓库、启用一条会拦截的规则）会作为申请放在 **审批** 中，报告在“需要审批”下列出。

## 14. 把生产复制到测试（脱敏）

```bash
PGPASSWORD=... PRUEBAS_ADMIN_PASSWORD='una-contraseña-larga-de-pruebas' \
scripts/copiar-produccion-a-pruebas.sh backups/almacen-20261223-0300.dump almacen_pruebas_20261223 admin
```

1. 用 `scripts/restaurar-respaldo.sh` 把每日备份（`pg_dump -Fc`，即 `docs/OPERACION.md` 里那份）恢复到一个**新的**数据库（它从不覆盖已有数据库；从不碰生产）。如果备份是 `respaldo-externo.sh` 用 age 加密的那种，先解密。
2. 以数据库所有者身份（`MIGRATION_DATABASE_URL`）运行 `pnpm entorno:anonimizar -- --es-una-copia --conservar-usuario admin`。如果 `APP_ENV` 是 `produccion` 或未设置，它会拒绝执行。它会：
   - **人员：** 用户改为 `usuario-N` / “Usuario N”（保留的那个除外）；生产环境的密码、两步验证、会话和 API 密钥全部失效。保留的用户用 `PRUEBAS_ADMIN_PASSWORD` 登录，并且必须重新开启两步验证。
   - **个人数据：** 合作方联系人清空；送货地址只保留城市、州、邮编和国家；司机、车牌、见证人和 IP 都做脱敏。
   - **对外发送：** 关闭 webhooks，归档外部系统，停用设备并换新令牌（车间的网关不再能连接），打印机指向一个不存在的地址，取消待发送的投递。
   - **历史记录：** 在审计、命令日志、收到的消息、事件、审批、导入和作业中，替换个人信息键的值（`shipTo`、`contact`、`username`、`displayName`、`email`、`phone`、`address`、`driverName`、`plates`……）。收到的消息正文整段替换。
3. 用 `APP_ENV=pruebas` 启动测试服务器，指向新数据库。

需要知道的是：

- **副本的审计链将无法通过验证**（历史被改过）。这是预期的；生产环境的审计链完好无损。
- 商品、客户（公司名称）和仓库的名称会保留：它们是业务数据，不是个人数据。如果你的某个客户是自然人，其名字确实会留下：把对应的键加到数组 `LLAVES_PERSONALES` 中，或在你自己的脚本里清空 `wms.partner.name`。
- 含个人数据的自定义字段（如果你定义过）不会自动清理：请自行检查。

## 15. 历史存档

almacen-abierto **从不删除**：生产环境保留一切。历史存档是一份固定快照，用来单独查询（比如年度结账时），既不增加生产的负担，也不冒更改的风险。

```bash
# 用每日备份生成：
scripts/crear-archivo-historico.sh backups/almacen-20261231-0300.dump almacen_archivo_2026

# 用某个精确时刻（PITR，见 docs/OPERACION.md）生成：
scripts/restaurar-a-un-instante.sh base.tar wal/ '2026-12-31 23:59:00-06' /srv/archivo-2026
scripts/crear-archivo-historico.sh --solo-preparar almacen   # 作用于恢复好的那个数据库

# 冻结（对所有人只读；通过 SQL 或 BI 查询，网页不开会话）：
CONGELAR=1 scripts/crear-archivo-historico.sh backups/....dump almacen_archivo_2026
```

脚本会创建角色 `wms_archivo`（只有 `SELECT`），供报表或 BI 工具使用。要在网页上查询，用 `APP_ENV=archivo MIGRATE_ON_START=false WORKER=false` 启动一台服务器：顶栏显示灰色，总线拒绝一切录入命令。

```mermaid
flowchart LR
    P["生产环境<br/>（从不删除）"] -->|"每日备份或按日期 PITR"| R["新恢复的数据库"]
    R -->|"crear-archivo-historico.sh"| A["历史存档<br/>APP_ENV=archivo<br/>只读角色 wms_archivo"]
    A --> W["网页：只能查询"]
    A --> B["用 wms_archivo 走 SQL / BI"]
```

## 16. 建议的 CI/CD

配置可以当作代码来管理：配置包放在 git 里，每次更改都要经过评审。

```mermaid
flowchart LR
    T["测试"] -->|"entorno:exportar（每天或手动）"| G["配置仓库里的 PR<br/>（JSON 的 diff 清晰可读）"]
    G -->|"CI：对生产执行 entorno:comparar --falla-si-conflictos"| C["PR 中的报告"]
    C -->|"由一个人批准（带评审人的 GitHub environment）"| A["在生产环境执行 entorno:aplicar --si"]
    A --> K["把报告保存为构件"]
```

GitHub Actions 作业示例（放在一个**私有**的配置仓库中；凭据放在 *secrets* 里，绝不放进仓库）：

```yaml
name: Configuración a producción
on:
  pull_request: { paths: ['config/paquete.json'] }
  push: { branches: [main], paths: ['config/paquete.json'] }
jobs:
  comparar:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js comparar /config/paquete.json
               --usuario despliegue --reporte /config/comparacion.md --falla-si-conflictos
      - uses: actions/upload-artifact@v4
        with: { name: comparacion, path: config/comparacion.md }
  aplicar:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: produccion   # 运行前需要一位评审人批准
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js aplicar /config/paquete.json
               --usuario despliegue --si --reporte /config/aplicado.md
```

建议：

- 为部署单独建一个用户（`despliegue`），给它一个只有配置权限的角色：这样审计里记的是部署，而不是某个人。
- 用应用的数据库用户（`wms_app`）做对比：试运行会在一个回滚的事务里写入，所以需要和应用相同的权限。不要给它数据库所有者权限。
- 如果 CI 连不到生产环境，就在生产服务器上用从 PR 下载的文件运行同样的命令。
- 目标端的服务器版本必须与来源端相同（或更新）；版本更新的配置包会被拒绝。

## 17. 还缺什么或是模拟的（如实说明）

- 目前还不会带过去的：风险类别的不兼容关系、箱子和托盘目录、托盘规则、人效标准工时、已保存的报表、RF 页面变体、固定拣货位和补货规则、带几何信息的货架和通道、隔间、自定义字段的值、供应商/客户/承运商以及集成映射（最后这些是故意按环境区分的）。它们会作为新的部分加到 `entorno/secciones.ts` 中。
- 编码改名会显示为“新增 + 仅在目标端”；不检测改名。
- 每条记录就是一条命令：2 万个新库位需要几分钟（要试运行再应用）。大批量初始导入，仍然是按文件迁移（`docs/migracion.md`）更合适。
- 环境页面没有自己的 Playwright 测试；服务器端（导出、对比、应用、冲突、幂等、脱敏、环境标记和对外发送拦截、存档）已在 `apps/server/test/ambientes.test.ts` 中测试。
- 复制和存档脚本（`scripts/*.sh`）不在 CI 中运行；它们用的是 `restaurar-respaldo.sh`，后者在 CI 里有自己的备份作业。
