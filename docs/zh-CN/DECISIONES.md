<!-- fuente: docs/DECISIONES.md 5323116b6814 -->
# 设计决策

[Español](../DECISIONES.md) · [English](../en/DECISIONES.md) · **简体中文** · [日本語](../ja/DECISIONES.md) · [Português](../pt-BR/DECISIONES.md) · [Deutsch](../de/DECISIONES.md)

为什么 almacen-abierto 是现在这个样子、为什么默认这样配置，
以及哪些决策还留给项目负责人。重大的架构决策
在 [docs/adr](../adr/) 里各有一篇 ADR；这里是摘要，
以及不值得单独写 ADR 的内容。总原则：**默认值总是最安全的那个**，
要不要放开由运维的人决定。

## 1. 架构

| # | 决策 | 原因 | 在哪里 |
|---|---|---|---|
| A1 | 基于 Postgres 的模块化单体 | 一个容器加一个数据库就能装好；事务都是本地的 | [ADR 0001](adr/0001-monolito-modular-postgres.md) |
| A2 | 每一次写入都是一条已注册的命令 | 只有一条写入路径：唯一的安全面和完整的可追溯性 | [ADR 0002](adr/0002-registro-de-comandos.md) |
| A3 | Apache-2.0 许可证 | 让任何人都能用，包括拒绝 copyleft 的公司 | [ADR 0003](adr/0003-licencia-apache.md) |
| A4 | 安全是主轴 | 数据库里不能删除、四眼原则、封存的审计、会阻断的 CI | [ADR 0004](adr/0004-seguridad-como-eje.md) |
| A5 | Hono + React/Vite 做成 PWA | 轻量、一种语言、不经过应用商店就能安装、带断网队列 | [ADR 0005](adr/0005-framework-web.md) |
| A6 | 用 Docker Compose 自行托管 | 不被服务商绑定；迁移就是 `pg_dump`/`pg_restore` | [ADR 0006](adr/0006-hospedaje.md) |
| A7 | 任务队列和 outbox 放在 Postgres 里 | 事件存在当且仅当它的变更存在；只有一样基础设施 | [ADR 0007](adr/0007-worker-de-trabajos-en-postgres.md) |
| A8 | 单一 schema，按组织和货主做 RLS | 纵深防御，不用增加数据库 | [ADR 0008](adr/0008-esquema-unico-con-rls.md) |

## 2. 数据模型

**库存是一本账，不是一张可以编辑的表。** 余额的每次变化
都是一条由 `applyMovement` 生成的不可变流水。任何余额都可以把流水加起来解释清楚，
`check.js` 会核对这一点。代价是：纠正一个错误要再记一条流水，而不是做一次 `UPDATE`；
换来的是，谁都不能不留痕迹地“修好”一笔短少。

**人为错误的纠正自成一类。** `movement.correct`
生成一条与原流水关联的反向流水，类别为 `human_error`。这样，
录入错误不会在指标里显示成损耗或短少，
而这正是商业 WMS 用户的一个具体抱怨。

**什么都不删除。** 只归档、用状态取消或回退。
应用的角色没有 `DELETE` 和 `TRUNCATE`，每张表都有拒绝这两种操作的触发器。
数据迁移也不例外：回退一个批次，会把它创建的东西归档，
并用反向流水把库存恢复回去。

**LPN 的明细就是带有该 LPN 的余额**（不是另一张表），而且
同一个容器类型目录同时用于库存和包装。一个
LPN 只在一个库位上。详见 [procesos/contenedores.md](procesos/contenedores.md)。

**装车不移动库存**：已包装的货在发运之前一直留在备货区；
取消或重新打开一次装车，不会留下需要回退的流水。
而且一个订单整单随一次装车走（见待办）。详见
[procesos/carga.md](procesos/carga.md)。

**自定义字段放在自己的表里**（`custom_field_value`），而不是放在
`attributes` 里：不用改其他模块的表，每个值都记录
是谁、什么时候写的，并按货主隔离。详见
[procesos/administracion.md](procesos/administracion.md)。

**自助报表不需要用户写 SQL**：每个数据源都是一个固定的 `FROM`，
列来自一个允许列表；用户选择列、筛选条件和分组方式。

## 3. 定制

**可调的东西都是多级设置**，而不是固定值：容差、
周转规则、最短剩余效期、温度、混放。解析顺序从最具体的
（该仓库里的这个商品）到最一般的（组织），页面上会显示
值是从哪一级来的。这样一个配送中心不用写代码，就能对易腐品用 FEFO、其他用 FIFO。

**自定义规则可以用 JSON 写，也可以用代码写，挂在同样的钩子上。** JSON
覆盖不用编程的常见情况；代码处理需要计数或比较的情况。
规则只会增加限制：它在核心之后运行，绝不会拦截
盘点和纠正，因为现实总要能记录下来，错误总要能撤销。
启用一条会拦截的规则，默认需要审批。

**经过校验的 RF 变体**：企业可以改变终端页面的顺序、文字和步骤，
但不能去掉必填数据，也不能凭空加字段。
这就是对“定制把流程改坏了”的回答。

**安装方的代码放在 `local` 层**：不碰核心就能扩展命令，
所以升级时不会冲突。

## 4. 默认值及其原因

| 设置或变量 | 默认值 | 原因 | 怎样修改 |
|---|---|---|---|
| `security.mfa_required_roles` | `["admin", "*"]` | 管理员账号被盗是最坏的情况；`"*"` 覆盖名字不同的管理类角色 | 设置；演示数据为了方便测试会关闭它 |
| `security.anomaly_*`（窗口 15 分钟；40 次调整、20 次归档、10 次权限变更、15 次导出、20 次登录失败） | 开启 | 拿着被盗凭据的攻击者会留下这种模式；发提醒不会耽误作业 | 按组织设置；设为 0 关闭对应检查 |
| `BACKUP_LOCK_MODE` / `BACKUP_RETENTION_DAYS` | `COMPLIANCE` / 35 | 让一个月内的备份连账号密钥都删不掉 | `backup-externo` 服务的 `.env` |
| `SETUP_TOKEN` | 空 | 初始组织通过命令行创建，Web 上不暴露任何东西 | `.env` |
| `ai.enabled` | 关闭 | 要不要把数据发给模型由运维的人决定；它也能用本地 Ollama | 设置和 `AI_PROVIDER` |
| `outbound.allocation_strategy` | FIFO | 最常见；有效期管理的类别或仓库再设成 FEFO | 设置 |
| `outbound.shortage_action` | `ship_partial` | 有多少发多少并发出通知，是大多数客户的要求 | 设置或客户策略 |
| `inbound.receive_to_quarantine` | 关闭 | 只有医药和食品需要对所有货都这样做 | 按仓库或类别设置 |
| `inbound.temperature_out_of_range_action` | `reject` | 拿不准时，温度超标的冷链货不收 | 按类别设置（冷冻品用 `quarantine`） |
| `inventory.adjust_approval_threshold_units` | 50 | 大额调整由另一个人审批 | 设置 |
| `inventory.adjust_approval_threshold_value` | 10,000 | 按金额同理 | 设置 |
| `rules.activation_requires_approval` | 开启 | 会拦截的规则可能让作业停下来 | 设置 |
| `rules.eval_budget_ms` | 300 | 慢规则不应拖慢现场 | 设置 |
| `returns.window_days` | 30 | 超期需要审批，而不是直接拒绝：保修和重点客户属于业务决定 | 设置 |
| `SECURITY_DESTRUCTIVE_MAX` | 10 分钟内 30 次 | 短时间内大量破坏性操作会冻结该用户 | `.env` |
| `WEBHOOK_ALLOW_PRIVATE` | `false` | 防止 webhook 被用来访问内网 | `.env` |
| 危险品隔离矩阵 | 不预置 | 取决于每个作业的法规和安全数据表；默认矩阵可能是错的，而且危险 | 存储规则 |
| 托盘关闭时超限或箱子超重 | 拦截 | 现场和运输安全；“重的放下面”只提醒 | 容器设置 |

## 5. 演示数据和手册

- 演示数据是虚构的；行业场景里的产品是真实的
  （品牌和规格是公开的，并注明来源），但条码不是真实条码。
- 四个行业有场景（`pnpm seed:nicho`）：医药、冷链、时尚和
  汽配；每个都用一个虚构品牌固定自己的视觉主题。
- 截图由 CI 拍摄，保存在 `capturas` 分支，绝不放进
  `main`；项目维护者通过一次普通提交把它们复制过去。

## 6. 留给项目负责人的待定决策

这些是各个工作模块在它们的流程文档里留下的。每一项都写明
来自哪里、建议怎么做。

| # | 问题 | 建议 | 来源 |
|---|---|---|---|
| D1 | 仓库什么时候公开？ | 在核查商标（D7）并用真实截图做一轮安全检查之后 | 项目记忆 |
| D2 | Apache-2.0 还是 AGPL-3.0？用 Apache 的话，有人可能把闭源版本作为服务提供 | 保持 Apache-2.0（利于推广）；只有发布前才容易更换 | [ADR 0003](adr/0003-licencia-apache.md) |
| D3 | 条码是否应该按货主（购物中心、3PL）唯一，而不是按组织唯一？ | 对购物中心是；需要一次迁移，并让查找使用用户的范围 | [procesos/escalas.md, 8](procesos/escalas.md#8-需要项目负责人做的决定) |
| D4 | 对门店来说，收银系统的销售是否作为一条专门的消耗命令进入（不用波次）？ | 是，每隔几分钟与收银系统集成一次 | [procesos/escalas.md, 8](procesos/escalas.md#8-需要项目负责人做的决定) |
| D5 | 命令也按货主做 RLS 吗？目前只在查询上做 | 留在代码里（命令需要看到别的货主的实物）；如果有客户要求再评估 | [procesos/escalas.md, 8](procesos/escalas.md#8-需要项目负责人做的决定) |
| D6 | 演示数据和手册里的产品用真实品牌，还是用通用品牌的资料？ | 保留真实品牌并注明来源（它们是公开的），条码用虚构的 | [procesos/nichos.md, 11](procesos/nichos.md#11-需要项目负责人做的决定) |
| D7 | 主题里的虚构品牌（Botica Alameda、Cumbre Fría、Paso Firme、El Pistón、La Cimbra、La Milpa）要保留吗？ | 发布前在商标注册库（IMPI，墨西哥工业产权局）中查询 | [procesos/nichos.md, 11](procesos/nichos.md#11-需要项目负责人做的决定) |
| D8 | 接下来几个行业场景的顺序 | 杂货店/混合型门店，然后是家具，然后是建材 | [procesos/nichos.md, 11](procesos/nichos.md#11-需要项目负责人做的决定) |
| D9 | 行业差距的优先级 | 先做批次追溯（涉及六个行业），再做多箱一件的商品；GS1-128 读取已经有了，只差重量（AI 310n） | [procesos/nichos.md, 7](procesos/nichos.md#7-各行业还缺什么所有行业按优先级) |
| D10 | 演示数据里哪种托盘算“墨西哥标准”托盘？ | 在没有法规或协会确定之前，用 1200×1000 mm | [procesos/contenedores.md, 10](procesos/contenedores.md#10-待办如实说明和待决事项) |
| D11 | 在所有行业中，托盘关闭时超限和箱子超重都拦截、“重的放下面”只提醒？ | 作为默认值，是；各仓库自行调整 | [procesos/contenedores.md, 10](procesos/contenedores.md#10-待办如实说明和待决事项) |
| D12 | 容器目录里用墨西哥的物流规格资料代替美国品牌？ | 如果有自助零售商或制造商的公开资料，就替换 | [procesos/contenedores.md, 10](procesos/contenedores.md#10-待办如实说明和待决事项) |
| D13 | `approval.high_value` 权限（高金额盘点差异）给谁？目前只有 admin | 新建“库存经理”角色并授予该权限 | [procesos/inventario.md, 5](procesos/inventario.md#5-留待下一轮实话实说) |
| D14 | 增值服务任务和收货调查任务要并入通用队列 `wms.task` 吗？ | 是，在一轮扩展 `task.kind` 并加上 `extend_in_check` 的工作中完成 | [procesos/devoluciones-vas.md, 5](procesos/devoluciones-vas.md#5-留待下一轮如实说明) 和 [procesos/entradas.md, 8](procesos/entradas.md#8-留待下一轮实话实说) |
| D15 | 一个订单可以拆到多辆车上（按集装箱发运）吗？ | 是，这是装车方面呼声最高的缺口；会涉及 `shipment.ship` | [procesos/carga.md, 4](procesos/carga.md#4-留待下一轮如实说明) |
| D16 | 要从 WMS 开具 Carta Porte（墨西哥货物运输用的电子发票，即带补充项的 CFDI）吗？ | 否：与开票系统或 PAC（授权的电子发票认证服务商）集成；WMS 提供发运数据 | [procesos/carga.md, 4](procesos/carga.md#4-留待下一轮如实说明) |
| D17 | 在人效管理中做绩效评分和激励吗？ | 默认不做：这由各公司决定，而且涉及劳动法 | [procesos/labor.md](procesos/labor.md#尚未完成实话实说) |
| D18 | README 里要不要写具体服务商的托管配方？ | 要，写明真实限制和查阅日期，不推荐任何一家（由运维的人决定） | README、[ADR 0006](adr/0006-hospedaje.md) |

## 7. 值得了解的技术待办

这些不是待定决策，而是已经识别出的工作；每份流程文档都有自己的
“Pendiente”（待办）一节写明细节。影响最大的几项：

- 一条查询完成批次正向追溯（几小时内完成召回）。
- 读取 GS1-128 里的重量（AI 310n）；批次、效期、序列号、数量和 SSCC 已经能读取。
- 多箱一件的商品（家具、家电）。
- 盘点带 LPN、序列号或非可用状态的余额。
- 由 `pick.confirm` 自动触发紧急补货和盘点。
- 称重商品按重量记余额。
- 冷库温度的连续记录。
- 在真实手机上、用 4,000 个商品的门店跑 e2e 测试。
