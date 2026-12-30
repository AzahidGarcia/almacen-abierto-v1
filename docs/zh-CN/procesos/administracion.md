<!-- fuente: docs/procesos/administracion.md 80acdb07acd8 -->
# 不写代码的系统管理：报表、角色、自定义字段和无网络作业

[Español](../../procesos/administracion.md) · [English](../../en/procesos/administracion.md) · **简体中文** · [日本語](../../ja/procesos/administracion.md) · [Português](../../pt-BR/procesos/administracion.md) · [Deutsch](../../de/procesos/administracion.md)

第二波的模块。涵盖管理员或主管不求程序员就能自己配置的东西，以及网络断开时现场会发生什么。基线：`fase-9` 分支（commit 28560e6）。工作分支：`ola2-admin`。

## 1. 为什么重要（从真实实施的角度看）

在一次 WMS 实施中，最难熬的几周不是配置库位，而是“我们还缺一个数据”：药品的卫生注册号、玩具的季节、刹车片的制造商零件号、订单的成本中心。如果每加一个新数据都要改代码，系统就会落后于运营。报表（“我要每周一拿到按巷道列出的 30 天内到期商品，Excel 格式”）和角色（“夜班主管不能批准调整”）也是一样。

商业 WMS 用通用字段（例如，好几家都给 LPN 和托盘加了五个“自由字段”）、报表编辑器和按流程分组的角色来解决这个问题。这里从零设计，出发点相同，但没有照搬任何人的页面或文字。

## 2. 流程目录

### 2.1 定义自定义字段
- **谁来做**：系统管理（`custom_field.define`）。
- **配置什么**：实体（商品、库位、货主、合作方、订单、订单行、ASN、收货单、LPN）、稳定编码、标签、类型（有最大长度的文本、有最小值和最大值的数字、日期、值列表、是/否）、是否必填、给录入人的提示、排序。
- **变体**：只对新记录必填的字段；封闭的值列表；之后才填的字段（例如打开收货单时的车牌号）。
- **例外及系统的处理**：
  - 想改一个已经有值的字段的类型 → 拒绝，并说明已有多少个值；办法是新建一个字段，把旧的归档。
  - 从列表里删掉一个记录正在使用的值 → 拒绝，并说明有多少条。
  - 在已有数千个商品的情况下把一个新字段设为必填 → 接受，并提示从此刻起才强制要求（编辑旧记录的其他内容时不受阻）。
  - 列表里有重复的值（只差大小写）→ 拒绝。
  - 归档一个字段 → 不再要求填写也不再显示；值会保留，重新定义时会回来。

### 2.2 录入值
- **谁来做**：建档的人（主管、集成、数据迁移）；主管做单独更正（`custom_field.set_values`）。
- **在哪里**：每个实体的新建和编辑中（`customFields`）、数据迁移模板中（`customFields.<codigo>`、`lines.customFields.<codigo>`），以及对没有编辑页面的东西单独录入（LPN、订单行）。
- **例外**：
  - 新建时缺少必填字段 → 什么都不创建（同一个事务）。
  - 值不在列表或范围内、不可能的日期（2 月 30 日）、文本过长、是/否字段填了“也许” → 提示该值和允许的取值。
  - 字段编码写错 → 拒绝，并给出有效编码列表（避免数据悄悄丢失）。
  - 编辑时清空必填字段 → 拒绝。
  - 某货主的用户想改另一个货主的记录 → 超出访问范围。
  - 从 Excel 来的值是日期序列号或“sí” → 自动转换。

### 2.3 搭建、保存、共享和导出报表
- **谁来做**：主管搭建和共享（`report.save`）；有 `report.run` 的人运行共享给其角色的报表。
- **配置什么**：数据源、列（包括自定义字段）、筛选、分组和合计、排序、名称、共享给哪些角色；上限 `report.max_rows` 和 `report.timeout_seconds`。
- **例外**：
  - 不在允许列表里的列、数据源或运算符 → 试运行和保存时拒绝（永远到不了数据库）。
  - 筛选值里有引号、`%` 或注入尝试 → 作为参数传递，按字面搜索。
  - 对文本列求和或求平均 → 拒绝。
  - 按报表里没有的列排序 → 给出说明。
  - 报表太大 → 在上限处截断并提示“请加筛选”；查询太慢 → 超时截断，给出同样的建议。
  - 用户只限一个仓库或一个货主 → 数据库和报表搭建器都会过滤；即使共享的报表没有这个筛选，也永远看不到别人的行。
  - 没有共享给我的角色的报表 → 既不显示也不能运行。
  - 另一个主管想改我的报表 → 不能改；只能另存为他自己的。
  - CSV 里看起来像 Excel 公式的文本 → 在前面加撇号。

### 2.4 维护角色
- **谁来做**：系统管理（以及有 `role.upsert` 的人）。
- **配置什么**：编码、名称、用途、按流程或逐个设置权限、按流程的通配符（`pick.*`）。
- **例外**：
  - 最后一个管理员去掉自己的角色、管理员角色被去掉 `*` 或被归档 → 整个更改被拒绝。
  - 归档一个还有用户的角色 → 拒绝，并列出用户。
  - 分配一个已归档的角色 → 拒绝。
  - 非管理员想授予或更改管理员角色 → 拒绝。
  - 插件新增的命令 → 自动出现在目录里并附带说明（如果其前缀不属于已知流程，则放在“其他”里）。

### 2.5 按商品-仓库的设置
- **场景**：同一个 SKU 在不同仓库里管理方式不同（给门店供货的配送中心用 FEFO，普通仓库用 FIFO；不同渠道的最短剩余效期不同）。
- **配置什么**：任何已经支持商品和仓库的设置，在 `item_warehouse` 层级上设置。
- **例外**：不支持该层级的设置 → 拒绝；规则只知道库位时，仓库从库位推出来；删掉该设置后恢复继承。
- **商品-货主**：在这个模型里每个商品都属于一个货主（`item.owner_id`，按货主和 SKU 唯一），所以“商品”本身就是“商品-货主”。没有再加一个层级。

### 2.6 无网络拣货
- **真实情况**：在金属货架的巷道、冷库里或场院深处，信号会断。
- **流程**：有网络时，终端保存流程和任务列表；没有网络时继续显示（附提示和副本时间），允许领取和确认任务，并把每条命令连同它的幂等键放进队列；网络恢复后按顺序发送队列。
- **例外**：
  - 服务器的响应丢了，但服务器其实已经执行 → 队列用同一个键重发，服务器返回原来的结果（不会重复）。
  - 断网期间另一个人领取了任务 → `task_taken`；终端显示“同步冲突”及详情；不移动库存。
  - 另一个人已经完成了任务 → `task_closed`，处理同上。
  - 有一条确认在队列里的任务 → 从列表中隐藏，避免拣两次。
  - 服务器因其他原因拒绝（库存余额、库位）→ 作为错误留在 **待发送** 里，绝不会悄悄丢失。

## 3. 参考过的公开资料

只用来了解常见做法；没有复制它们的任何文字、页面或代码。

1. Oracle WMS Cloud 25A，入库和出库 LPN 及托盘上的自定义字段（五个自由字段，可用于规则、API 和导出）：
   https://docs.oracle.com/en/cloud/saas/readiness/logistics/25a/wms25a/25A-wms-wn-f36617.htm
2. NetSuite，Warehouse Management 权限按流程分组（入库、库存、出库），带经理和操作员角色：
   https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_156520480478.html
3. Microsoft Dynamics 365，仓库移动应用的字段配置（录入方式、输入类型）：
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/configure-app-field-names-priorities-warehouse
4. Cleverence，无网络收货：本地队列、每笔交易一个幂等键、确定性的冲突规则和数据预加载：
   https://www.cleverence.com/articles/business-blogs/offline-warehouse-receiving-4837/
5. OWASP，CSV 公式注入（触发字符和缓解办法）：
   https://community.owasp.org/attacks/CSV_Injection
6. AWS Prescriptive Guidance，多租户 PostgreSQL 的行级安全（RLS）建议：
   https://docs.aws.amazon.com/prescriptive-guidance/latest/saas-multitenant-managed-postgresql/rls.html

## 4. 差距矩阵

对照 `fase-9`（改进前）和本分支（改进后）的状态。除非另有说明，测试都在 `apps/server/test/administracion.test.ts` 里。

| 流程 / 例外 | 改进前 | 改进后 | 证据 |
|---|---|---|---|
| 按实体定义字段（9 种实体、5 种类型） | 缺失 | 满足 | `custom_field.define`；测试 "define campos de cada tipo…" |
| 新建时的必填（缺了就什么都不创建） | 缺失 | 满足 | 同一个测试 |
| 值不在列表 / 范围内、日期、是-否、编码写错 | 缺失 | 满足 | "rechaza valores fuera de la lista…" |
| 部分编辑、清空可选字段、不能清空必填字段、审计 | 部分（`attributes` 自由填写，不校验） | 满足 | "en edición solo cambia lo que viene…" |
| 库位、合作方、订单、订单行、ASN、收货单上的字段 | 缺失 | 满足 | "ubicación, dueño, socio, pedido…" |
| 单独录入（LPN）和按货主隔离 | 缺失 | 满足 | "captura valores sueltos de un LPN…"（RLS `owner_isolation`） |
| 改类型 / 删除在用的值 / 归档 | 缺失 | 满足 | "no deja romper datos guardados…" |
| 数据迁移模板和导入中的字段 | 缺失 | 满足 | "la plantilla de migración trae una columna por campo…"；`/api/import/template` |
| 新建和编辑表单中的字段 | 缺失 | 满足 | `SchemaForm` 中的 `components/CustomFields.tsx`；页面 `/campos` |
| 规则读取字段 | 缺失 | 满足 | `wms.custom_values()`、`getCustomValues()`、`getCustomValuesMany()` |
| 报表：数据源、列、筛选、排序 | 缺失（只有固定的 KPI） | 满足 | "arma un reporte de inventario…" |
| 报表：分组和合计 | 缺失 | 满足 | "agrupa y totaliza…" |
| 报表：允许列表 / 注入 / `%` 按字面 | 缺失 | 满足 | "solo acepta columnas y operadores…" |
| 报表：按货主和仓库的访问范围、行数上限 | 缺失 | 满足 | "respeta el alcance por dueño y por almacén…" |
| 报表：保存、共享给角色、他人的修改、归档 | 缺失 | 满足 | "guarda, comparte con un rol…" |
| 导出 XLSX 和 CSV（带公式防护） | 部分（在浏览器里导出表格的 CSV） | 满足 | "exporta a XLSX y a CSV por HTTP…"；`/api/reports/export` |
| 报表时间上限 | 部分（统一 20 秒） | 满足 | `report.timeout_seconds`（没有自动测试：见待办） |
| 角色：按流程的目录，带说明 | 缺失 | 满足 | "el catálogo agrupa los permisos…"（所有命令都会出现） |
| 角色：复制、编辑、按角色看用户、归档 | 部分（通过 API 调 `role.upsert`） | 满足 | "copia un rol, lo edita…"；页面 `/roles` |
| 不让组织没有管理员 | 缺失 | 满足 | "nunca deja a la organización sin administrador" |
| 商品-仓库设置 | 缺失 | 满足 | "el mismo artículo usa FEFO en un almacén y FIFO en otro" |
| 商品-货主设置 | 满足（商品属于一个货主） | 满足 | 数据模型 `item.owner_id` |
| 无网络：带幂等的队列 | 满足（队列）/ 缺失（无网络任务） | 满足 | `lib/offline.ts`；"el mismo comando reenviado con su llave…" |
| 无网络：任务和流程的副本 | 缺失 | 满足 | `cachedQuery`、`useCachedQuery`；`apps/e2e/tests/sin-red.spec.ts` |
| 无网络：冲突可见 | 部分（待发送 里的通用失败） | 满足 | `reason` task_taken/task_closed；RF 上的横幅；"si otra persona tomó la tarea…" |
| 断网的 e2e 测试 | 缺失 | 已编写（未在此运行） | `apps/e2e/tests/sin-red.spec.ts` |

（测试名保留西班牙语原文，方便在代码里搜索。）

## 5. 设计决策

- **值存在独立的表里**（`custom_field_value`），而不是放进 `attributes`：只有商品和库位有 `attributes`，而且那里放的是核心的键（`abc_class`、`fixed_location`）；不必改动另外九张其他模块也在改的表；每个值都记录是谁、什么时候录的；在数据库里按货主隔离。代价：每条记录多读一次（在报表里，每用到一种实体就多一个 `LATERAL`）。
- **报表不接受用户写的 SQL**：每个数据源都是固定的 `FROM` 和固定的列；自定义字段以其编码作为参数加入。只用允许列表里的文本和 `$n` 值通过 `unsafe` 拼装。
- **临时搭建报表需要 `report.save`**：只能运行报表的人不能浏览完整的数据源，只能看共享给他的内容。
- **最后一个管理员**在同一个事务内、更改之后检查：如果变成零，全部回滚。

## 6. 待办（如实说明）

- **无网络的 e2e 测试没有在这里运行**：这台机器没有浏览器。它是为 CI 写的（Chromium、Firefox、WebKit、手机和平板），已确认 Playwright 能列出它；支撑它的服务器逻辑已经测过。
- **新建时必填的 LPN**：LPN 是在收货或调拨时隐式创建的；LPN 的必填字段在那里不会强制要求（只能用 `custom_field.set_values` 录入）。等“lpn”模块加上自己的新建命令，只需要 `customFields: customFieldsInput('lpn')` 和 `saveCustomFields(...)`。
- **盲收时临时创建的商品**不强制要求必填字段。
- **RF 终端上的字段**：没有在现场流程里加一个录入自定义字段的步骤（例如打开收货单时录入车牌号）。
- **定时报表**（每周一用邮件发送 Excel）：没有做；需要邮件通道和作业队列。
- **报表的时间上限**没有自动测试（在 CI 里强制制造慢查询很不稳定）。
- **无网络时的任务副本**是最后一次有网络时的视图；断网期间新下发的任务，要等重新连上才会出现。
- **无网络时的缺货上报**（`pick.short`）仍然需要网络：它会发起一次盘点，并在服务器上找另一个库位。
