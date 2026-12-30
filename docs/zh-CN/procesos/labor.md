<!-- fuente: docs/procesos/labor.md 4c12623ede83 -->
# 人效管理：标准工时、绩效和间接工时

[Español](../../procesos/labor.md) · [English](../../en/procesos/labor.md) · **简体中文** · [日本語](../../ja/procesos/labor.md) · [Português](../../pt-BR/procesos/labor.md) · [Deutsch](../../de/procesos/labor.md)

模块：场院、月台和人效管理 · 分支：`bloque-patio` · 代码：`apps/server/src/modules/labor.ts` · 测试：`apps/server/test/labor.test.ts`

## 为什么重要

人工通常是配送中心最大的一项成本。只数“每小时任务数”（`view.productivity` 原本就在做的）没法用来比较人：从一个库位拣 40 件，和从 5 个库位各拣 2 件，工作量不一样。人效系统拿**标准**来比较：这个具体的任务应该花多长时间。这样 100 % 就表示“按预期的节奏干完了”，不管分到的是什么活，主管也能凭数据而不是凭印象去培训或重新分配人手。

## 角色

| 角色 | 做什么 | 在 almacen-abierto 中 |
|---|---|---|
| 工程 / 持续改进 | 按任务类型制定并审查标准 | `labor.standard_set`、`labor.standard_archive`（主管） |
| 当班主管 | 查看按人和班次的绩效，登记集体的间接工时（开会），作废录错的记录 | `view.labor_performance`、`labor.indirect_log`、`labor.indirect_void` |
| 操作员 / 挪车司机 | 领取任务（开始计时），标记自己的间接工时 | `task.claim`、`yard.move_claim`、`labor.indirect_start` / `stop` |

## 流程目录

### 1. 按任务类型的标准
- 标准 = 每个任务的固定秒数 + 每件的秒数 + 每个到访库位的秒数，按仓库和任务类型设置（`putaway`、`pick`、`count`、`replenish`、`move`、`yard_move`，以及其他模块添加的类型）。
- 修改不会改写历史：旧标准会归档，新标准从那一刻起生效。每个任务都用它完成时有效的标准来评估。
- 尚未实现的真实变体：按库区、按设备类型（叉车还是地牛）、按数量区间的标准，以及按距离计算的行走时间。
- 异常：任务类型没有标准（任务照样计数，但不计入百分比，报为“无标准”）；删除一个不存在的标准。

### 2. 任务的实际用时
- 开始 = 这个人领取任务时（`task.claim`、`yard.move_claim`）。结束 = 完成时。
- 异常：
  - 没有领取就确认的任务（没有开始时间）：根据同一个人在同一班次的上一个活动估算用时，有上限（`labor.max_gap_minutes`）。报为“估算”。
  - 没有之前的活动：任务记为“无用时”，不计入百分比，以免虚高。
  - 没做进度就释放的任务：清除它的开始时间，以免算到之后领取它的人头上。

### 3. 班次
- 按仓库设置班次，带当地的开始和结束时间（`labor.shifts`）；一个班次可以跨过午夜，计入开始那天。
- 异常：不在任何班次内的活动归为“无班次”。

### 4. 间接工时
- 有薪但不产生任务的时间：开会、清洁、等待、培训、维护、休息、其他（可调整的列表 `labor.indirect_reasons`）。
- 由本人开始和结束；主管也可以事后补登开始和结束时间。
- 异常：原因不存在，同时开着两条，记录相互重叠，结束早于开始或在将来，记到了错误的人身上（带原因作废；不删除）。

### 5. 按人和班次的绩效（主管视图）
- 按人、班次日期和班次：任务数、件数、库位数、挣得分钟、实际分钟、按原因的间接分钟、未登记分钟（从第一条到最后一条记录之间，既不是任务也不是间接工时的部分），以及**绩效 % = 挣得 ÷ 实际**，只算有标准且有用时的任务。
- 按任务类型细分，各有自己的百分比。
- “人效管理”页面 `Labor`（`/labor`）：期间指标、按人和班次的表格、可快速新增的标准、可作废的间接工时，以及标记自己间接工时的按钮。

## 与原有功能的关系

`view.productivity`（analytics.ts）用 `finished_at - started_at` 计算每个任务的平均分钟数和每小时任务数。检查时发现，大多数任务保存的 `started_at` 和 `finished_at` 是同一时刻（在确认时才设定），所以平均值算出来是零。现在由 `task.claim` 标记开始，这也修正了那个报表。`view.productivity` 保持不变；`view.labor_performance` 是对照标准的新视图。

## 设置

| 设置 | 默认值 | 层级 |
|---|---|---|
| `labor.shifts` | T1 06–14、T2 14–22、T3 22–06 | 组织、仓库 |
| `labor.indirect_reasons` | junta、limpieza、espera、capacitacion、mantenimiento、descanso、otro（开会、清洁、等待、培训、维护、休息、其他） | 组织、仓库 |
| `labor.max_gap_minutes` | 30 | 组织、仓库 |

## 参考的公开资料

1. Infios（术语表），"Engineered labor standards"（通过时间研究制定标准、分解为动作、宽放）：https://www.infios.com/en/knowledge-center/glossary/wms-engineered-labor-standards
2. Oracle E-Business Suite, Labor Management（含事务时间、行走时间和空闲时间的标准；没有标准的事务不计分；实际与预期对比）：https://docs.oracle.com/cd/E26401_01/doc.122/e48830/T211976T457707.htm
3. Umbrex, "Labor Management and Productivity Optimization"（对照标准的绩效，区分员工原因和结构性原因，班前、班中和班后的例行工作）：https://umbrex.com/resources/warehouse-management-system-playbook/labor-management-and-productivity-optimization/
4. SAP Help, 仓库监控中的 Labor Management（计划工作与执行工作、直接与间接人工、间接任务、每个人只看自己的数据，主管看自己小组的）：https://help.sap.com/saphelp_ewm2007/helpdata/en/46/24f405795d4255e10000000a1553f6/content.htm
5. Oracle E-Business Suite, Yard Management（场院里的移动也作为工作来计量）：https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm

这些资料只用来理解流程；公式和设计都是原创的，并在代码里有说明。

## 差距矩阵

基准：commit `4703d90`（`bloque-patio` 分支的起点）。引号里是测试名称，保留西班牙语原文，方便搜索。

| 流程 / 异常 | 之前 | 之后 | 证据 |
|---|---|---|---|
| 按任务类型和仓库的标准（固定 + 每件 + 每库位） | 缺失 | 满足 | `labor.standard_set`；测试 "un cambio de estándar conserva el anterior…" |
| 标准的历史（每个任务用完成时有效的标准） | 缺失 | 满足 | 同一个测试 + 用两个拣货标准的计算 |
| 校验任务类型和权限 | 缺失 | 满足 | 测试 "valida el tipo de tarea y los permisos" |
| 领取时记录任务开始 | 部分（开始 = 结束） | 满足 | `task.claim`；测试 "tomar una tarea marca el inicio…" |
| 没做进度就释放会清除开始时间 | 缺失 | 满足 | 同一个测试 |
| 没有开始时间的任务：带上限的估算 | 缺失 | 满足 | 测试 "calcula ganado contra real…"（2 个估算） |
| 既没有开始时间也没有之前活动的任务不会虚高 | 缺失 | 满足 | 测试 "una tarea sin inicio ni actividad anterior…" |
| 没有标准的任务单独报出 | 缺失 | 满足 | 测试 "calcula ganado contra real…" |
| 可配置的班次、夜班 | 缺失 | 满足 | `shiftOf` 的测试和 "los turnos se configuran por almacén" |
| 按人和班次的绩效（%） | 缺失（只有任务/小时） | 满足 | `view.labor_performance`；用模拟时间的测试 |
| 按任务类型细分 | 部分 | 满足 | 同一个测试（`byKind`） |
| 未登记时间 | 缺失 | 满足 | 同一个测试（10 分钟） |
| 带原因的间接工时（开始 / 结束） | 缺失 | 满足 | 测试 "se abre y se cierra con motivo válido…" |
| 无效原因 / 同时开着两条 | 缺失 | 满足 | 同一个测试 |
| 主管补登且不重叠 | 缺失 | 满足 | 测试 "el supervisor registra tiempo pasado…" |
| 作废录错的记录（不删除） | 缺失 | 满足 | 同一个测试 |
| 挪车司机的移动计入人效 | 缺失 | 满足 | `view.labor_performance` 中的 `yard_move`（由代码覆盖；人效测试用的是现场任务） |
| 操作员看不到别人的绩效 | n/a | 满足 | 测试 "el operador no ve el rendimiento…" |
| 每个人只看到自己的绩效 | 缺失 | 满足 | `view.my_labor`；测试 "el operador no ve el rendimiento de los demás, solo el suyo" |
| 主管视图 | 缺失 | 满足 | `apps/web/src/pages/Labor.tsx`，路由 `/labor`，e2e `pantallas.spec.ts` |

## 尚未完成（实话实说）

- **上下班打卡（考勤钟）**：“未登记时间”是在班次的第一条和最后一条记录之间计算的，而不是对照有薪时间。有了上下班打卡，就能算出真正的利用率（直接工时 ÷ 有薪时间）。
- **更细的标准**：按库区、按设备、按数量区间、按行走距离（需要库位坐标），以及明确的宽放（PF&D）。
- **评级和激励看板**：没有等级（优秀、标准、偏慢），也没有按绩效付酬；这由每家公司自己决定，而且涉及劳动法问题。
- **间接工时与任务重叠**：如果有人在间接工时还开着时确认了任务，两者都会计入；还需要提示或自动关闭。
- **人员规划**（根据待做的工作和标准，明天需要几个人）。
- **计算的性能测试**（带几个月的历史）：目前按期间在内存中计算；对很长的期间，最好有一张每日汇总表。
