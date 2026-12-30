<!-- fuente: docs/procesos/patio.md 1ef8551fad82 -->
# 场院与月台（yard management）

[Español](../../procesos/patio.md) · [English](../../en/procesos/patio.md) · **简体中文** · [日本語](../../ja/procesos/patio.md) · [Português](../../pt-BR/procesos/patio.md) · [Deutsch](../../de/procesos/patio.md)

模块：场院、月台和人效管理 · 分支：`bloque-patio` · 代码：`apps/server/src/modules/patio.ts`、`yard.ts` · 测试：`apps/server/test/patio.test.ts`

## 为什么重要

几乎在所有实施项目里，场院都是盲区：WMS 知道仓库里面有什么，但在外面等着的挂车只记在门岗的本子上。看不见的成本却是真实的：承运商收取的滞留费、被已经卸完货的挂车占着的月台门、因为没人知道挂车停在哪而干等的司机，还有停在没电的停车位里的冷藏品。管理得好的场院在任何时候都能回答四个问题：场内有哪些车辆、在哪里、停了多久、离开前还差什么。

## 角色

| 角色 | 做什么 | 在 almacen-abierto 中 |
|---|---|---|
| 门岗（保安） | 登记入场和离场，读取封签、车牌和司机，核对预约 | 角色 `yard`：`yard.check_in`、`yard.check_out`、`yard.seal_record` |
| 挪车司机（spotter、jockey） | 用场内牵引车在停车位和月台门之间挪动挂车 | 角色 `yard`：`yard.move_claim`、`yard.move_confirm`、`yard.correct_location` |
| 场院 / 调度主管 | 安排预约，决定月台门，放行冻结的车辆，封闭月台门，盯住滞留 | 角色 `supervisor`：`yard.*`、`dock.*` |
| 收货 / 发运 | 在月台门卸货和装车；挂车卸空或装车单关闭时通知 | `yard.set_load_state`、`yard.load_update`（由装车模块调用） |

## 流程目录

### 1. 场院配置
- **区域**：入口/等待、出口、重车停车区、空车区、洗车区。每个区域有自己编码的停车位。
- **停车位**：一个停车位停一辆车；有些带给冷藏机组（reefer）用的电源插座。
- **月台门**：就是仓库的月台库位，加上场院属性：方向（入库、出库、双向）、冷藏、封闭（带原因）。
- 变体：没有停车位的场院（只有月台门）、多个仓库共用的场院（待办）、按班次改变方向的月台门（用 `yard.door_set` 调整）。
- 异常：停车位编码与某个库位冲突（扫码会有歧义），归档有车或已预留的停车位，封闭有移动正在途中或里面有车的月台门。
- 配置：区域、停车位、月台门，以及所有 `yard.*` 设置。

### 2. 月台预约
- 按月台门和时间预约，不冲突；承运商、参考号（ASN 或发运单）、预期的车辆和封签。
- 状态：已预约 → 已到达（生效中）→ 已完成；或已取消 / 未到。
- 异常：时间冲突，没来（no-show），换了车辆来，预约已完成但车还在月台门，车停在与预约不同的月台门，生效中的预约所在月台门停了错误的车辆。

### 3. 门岗入场（check-in）
- 有预约：按 id、按参考号，或自动按承运商 + 当天的车辆查找；预约变为生效中。
- 无预约（walk-in）：根据设置，正常入场、进入等待或不准入场。
- 登记：车辆类型（挂车、集装箱、牵引车、货车）、承运商和车号、重车或空车、是否冷藏、司机、车牌、到达时的封签。
- 分配停车位：门岗指定的或系统建议的（冻结和等待中的去入口区；空车去空车区；重车去停车区；冷藏车去有电源的停车位）。
- 异常：
  - 车辆已经在场内（同一承运商、同一车号）：拒绝，并告知它在哪里、从什么时候起。
  - 预约在别的日子，或提前、迟到超出容差：按设置允许、等待或拒绝。
  - 预约已取消、已使用或已标为未到：不能用来入场。
  - 车辆与预约的不同，或属于别的承运商：进入等待。
  - 封签与预期不同：冻结。重车没有封签：冻结（可调整）。
  - 没有空停车位：留在门岗，并出现在提醒里。

### 4. 场内移动
- 给挪车司机的任务：从停车位到月台门、从月台门到停车位，或在停车位之间。任务未完成期间，目的地被预留。
- 建议的月台门：空闲、未封闭、未预留、方向正确（按预约；没有预约时，重车 = 卸货，空车 = 装车），车辆载有冷藏货物时要冷藏门，并优先选它预约的月台门。
- 挪车司机领取任务（开始计时），扫描车辆、起点和目的地来确认。
- 是否允许没有任务的移动由设置决定；无论如何都会被记录。
- 异常：
  - 月台门被占用、为别的车辆预留或已封闭。
  - 月台门方向不对（入库还是出库）。
  - 冻结或等待中的车辆：不能去月台门（但可以在停车位之间移动）。
  - 车辆不在系统说的位置：拒绝，并显示登记的位置；用 `yard.correct_location` 加原因更正（什么都不删除）。
  - 月台门或停车位错了：没有原因就拒绝；有原因就记为例外，实际目的地照样校验。
  - 任务已被别人领取。
  - 封闭有移动正在途中的月台门：这些移动会带原因取消。

### 5. 封签
- 核对（把读到的与登记的比较；不一致就冻结），关闭装车单时施加新封签，卸货时拆除，上报封签破损（冻结）。
- 异常：封签不一致、破损、重车离场时没有封签。

### 6. 门岗离场（check-out）
- 空车：不带封签离场。
- 重车：只有装车单已关闭、封签已登记，并且读到的封签与登记的一致时才能离场。
- 带着原样的货离场（拒收或不卸货的退货）：要求填写原因。
- 预约必须已关闭，或者在设置允许时离场时关闭。
- 离场时取消这辆车的未完成任务；释放停车位或月台门。
- 异常：冻结、没有封签、封签不一致、装车单未关闭、预约仍生效。

### 7. 时间与提醒
- 停留（dwell）：从到达到现在，或到离场。
- 滞留：承运商的免费时间（通用或按承运商）；从到达时开始计，如果提前到达则从预约时间开始计。
- 提醒：停留过久、滞留在计时、预约的车没来、冻结、等待中、没有停车位、月台门停了错误的车辆、车停在与预约不同的月台门、预约已完成但车还在月台门、封闭的月台门里有车。
- 批量标记未到（`yard.mark_no_shows`），在班次结束时运行，或作为计划任务运行。

## 设置（多级：组织 → 仓库）

| 设置 | 默认值 | 用途 |
|---|---|---|
| `yard.appointment_early_minutes` | 60 | 提前到达的容差 |
| `yard.appointment_late_minutes` | 30 | 迟到的容差，也是判为未到的阈值 |
| `yard.off_window_action` | wait | 超出时段或在别的日子：allow / wait / reject |
| `yard.walk_in_action` | wait | 无预约：allow / wait / reject |
| `yard.require_seal_when_loaded` | true | 重车没有封签就冻结 |
| `yard.allow_unplanned_moves` | true | 没有任务的移动 |
| `yard.close_appointment_on_checkout` | false | 离场时关闭预约，或要求预约已关闭 |
| `yard.dwell_alert_hours` | 48 | 停留过久的提醒 |
| `yard.detention_free_hours` | 2 | 开始计滞留前的免费时间 |
| `yard.detention_free_hours_by_carrier` | {} | 按承运商编码的免费时间 |

## 与装车的衔接

装车模块（另一个模块）不依赖本模块，本模块也不依赖它。约定是按挂车号和文本：

- `yard.load_update { warehouseCode, number, carrierCode?, loadReference, status: loading | closed | none }`。
- 关闭时（`closed`）车辆变为重车；离场要求已登记封签，并且读到的一致。
- 处于 `loading` 期间，会因装车单未关闭而拒绝离场。

集成时，关闭装车单应在它自己的事务里调用 `ctx.call('yard.load_update', ...)`。

## 参考的公开资料

1. Oracle E-Business Suite, Yard Management（概念：区域、spots、按 SCAC + 车号识别车辆、gate in/out、moves、封签、滞留、异常）：https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm
2. Infor Yard Management, Gate management（门岗录入的数据、目的地分配、派给司机的任务）：https://docs.infor.com/yms/2021.x/en-us/ymsug/bci1586444674849.html
3. Inbound Logistics, "YMS Update: Turning Yards Into Strategic Ground"（可视性、dwell、滞留、月台门排程、jockey 的任务）：https://www.inboundlogistics.com/articles/yms-update-turning-yards-into-strategic-ground/
4. FarEye, "What is detention time in trucking"（典型的免费时间 1 到 2 小时、原因）：https://fareye.com/resources/blogs/what-is-detention-trucking-time
5. DHL, "Demurrage, detention and storage charges"（集装箱的滞期费与滞留费的区别和免费时间）：https://www.dhl.com/gb-en/home/global-forwarding/freight-forwarding-education-center/demurrage-detention-and-storage-charges.html

这些资料只用来理解流程。设计、命名和代码都是原创的。

## 差距矩阵

基准：commit `4703d90`（`bloque-patio` 分支的起点），那时 `yard.ts` 只有 `dock.schedule`、`dock.update`、`view.dock_schedule` 和越库。
引号里是测试名称和提示信息，保留西班牙语原文，方便搜索。

| 流程 / 异常 | 之前 | 之后 | 证据 |
|---|---|---|---|
| 场院区域（入口、出口、停车区、空车区、洗车区） | 缺失 | 满足 | `yard.area_create`；测试 "crea áreas, cajones y puertas…" |
| 有编码的停车位、冷藏停车位 | 缺失 | 满足 | `yard.slot_create`；同一个测试 |
| 停车位编码与库位冲突 / 重复 | 缺失 | 满足 | 同一个测试（`Ya hay ubicaciones`、`repetidos`） |
| 归档被占用 / 已预留的停车位 | 缺失 | 满足 | `yard.slot_archive`；测试 "un cajón con equipo no se archiva" |
| 带方向的月台门和冷藏月台门 | 部分（月台 = 库位） | 满足 | `yard.door_set`；配置测试 |
| 封闭 / 开放月台门 | 缺失 | 满足 | `yard.door_block`、`yard.door_unblock`；测试 "bloquear una puerta…" |
| 封闭时取消途中的移动 | 缺失 | 满足 | 测试 "bloquear una puerta cancela lo que iba hacia ella" |
| 带预期车辆和封签的预约 | 部分（没有预期值） | 满足 | `dock.schedule` + 迁移 060 |
| 有预约入场，预约变为生效 | 部分（用 dock.update 手动） | 满足 | `yard.check_in`；测试 "con cita a tiempo" |
| 车辆已在场内 | 缺失 | 满足 | 唯一索引 + 测试 "el mismo equipo no entra dos veces" |
| 别的承运商的同一车号 | 缺失 | 满足 | 同一个测试 |
| 无预约：允许 / 等待 / 拒绝 | 缺失 | 满足 | 测试 "sin cita: según el ajuste…" |
| 预约迟到 / 提前 / 别的日子，带容差 | 缺失 | 满足 | 测试 "cita tarde, temprano o de otro día…" |
| 预约已取消或已使用 | 缺失 | 满足 | 测试 "una cita ya usada, cancelada…" |
| 车辆与预约的不同 | 缺失 | 满足 | 测试 "llega un equipo distinto al de la cita" |
| 封签与预期不同 / 重车没有封签 | 缺失 | 满足 | 测试 "sello distinto al esperado…" |
| 冷藏车去有电源的停车位 | 缺失 | 满足 | 测试 "refrigerado prefiere cajón con corriente" |
| 没有空停车位 | 缺失 | 满足（留在门岗 + 提醒 `no_slot`） | `view.yard_alerts`；由代码覆盖，没有专门的测试 |
| 挪车司机的任务，带建议月台门和预留 | 缺失 | 满足 | `yard.move_request` 自动；测试 "sugiere la puerta de la cita…" |
| 领取任务 / 别人的任务 | 缺失 | 满足 | `yard.move_claim`；同一个测试 |
| 月台门被占用 / 已封闭 / 方向不对 | 缺失 | 满足 | 测试 "puerta ocupada, bloqueada o de otra dirección" |
| 冻结或等待中的车辆不去月台门 | 缺失 | 满足 | 同一个测试 |
| 车辆不在登记的位置 + 更正 | 缺失 | 满足 | 测试 "equipo que no está donde dice…" |
| 月台门错了（有原因和没原因） | 缺失 | 满足 | 测试 "puerta equivocada…" |
| 没有任务的移动（允许或不允许） | 缺失 | 满足 | 测试 "movimiento sin tarea…" |
| 生效中预约的月台门停了错误的车辆 | 缺失 | 满足 | 同一个测试（提醒 `wrong_equipment_at_door`） |
| 车停在与预约不同的月台门 | 缺失 | 满足 | 同一个测试（提醒 `appointment_door_mismatch`） |
| 封签：核对、施加、拆除、破损 | 缺失 | 满足（破损没有专门的测试） | `yard.seal_record`；离场测试 |
| 重车/空车切换 | 缺失 | 满足 | `yard.set_load_state` |
| 按挂车号与装车衔接 | 缺失 | 满足（按文本约定） | `yard.load_update`；测试 "carga de salida…" |
| 冻结车辆离场 | 缺失 | 满足 | 测试 "retenido no sale…" |
| 带着原样的货离场 | 缺失 | 满足 | 同一个测试 |
| 预约仍生效时离场 / 自动关闭 | 缺失 | 满足 | 离场测试 |
| 装车单未关闭 / 没有封签 / 封签不一致时离场 | 缺失 | 满足 | 测试 "carga de salida…" |
| 预约已完成但车还在月台门 | 缺失 | 满足 | 测试 "retenido no sale…"（提醒） |
| 停留和按承运商的滞留 | 缺失 | 满足 | `view.yard_equipment`；测试 "estancia larga y detención…" |
| 未到：提醒和标记 | 部分（手动） | 满足 | `yard.mark_no_shows`；测试 "cita que no llegó…" |
| 不可更改的场院日志 | 缺失 | 满足 | 测试 "la bitácora del patio no se puede borrar…" |
| 按组织隔离 | n/a | 满足 | 测试 "otra organización no ve el patio" |
| 权限：门岗、主管、操作员 | 缺失 | 满足 | 测试 "un patiero no puede cambiar la configuración" |
| 场院页面（地图、提醒、操作） | 缺失 | 满足 | `apps/web/src/pages/Patio.tsx`，路由 `/patio`，e2e `pantallas.spec.ts` |
| RF“门岗”和“挪车” | 缺失 | 满足 | `ui.ts`（`yard_check_in`、`yard_move`）；测试 "pantallas RF del patio" |

## 尚未完成（实话实说）

- **牵引车与挂车联动 / 甩挂（drop and hook）**：目前每辆车分开登记；没有“这台牵引车带来了这辆挂车”的关联，也没有与入场关联的牵引车空车头（bobtail）离场。
- **入场检查**（车辆检查清单：轮胎、底板、气味、冷藏机组温度）及照片：没有；只能带原因冻结。
- **洗车**：区域有了，但没有洗车任务，车辆也没有“已洗/待洗”状态。
- **滞留费收取**：会计算，但不会在 3PL 计费模块中生成费用，也不会给承运商开票。
- 带坐标的**图形化地图**：页面是按区域和月台门的列表，这是按要求做的。
- **多个仓库共用的场院**以及场院之间的调拨。
- 区域、停车位和月台门的**批量导入**：为了不和迁移的导入顺序冲突而没有做；目前用命令新建（停车位的命令接受一个列表）。
- **按预约时段预留月台门**（预约会校验冲突；但建议月台门时不看该门将来的预约，只看它现在是否空闲）。
- **与装车模块的真正集成**：关闭装车单时还需要调用 `yard.load_update`。
- `demo/seed.ts` 里场院的**演示数据**。
