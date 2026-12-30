# 命令与查询参考

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（命令注册表，`apps/server/src/modules`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

每个模块一页（注册各命令的文件）。所有写操作都是 `POST /api/commands/{nombre}` 中的命令，所有读操作都是 `POST /api/queries/{nombre}` 中的查询。
所有命令共有的错误：`400` 输入无效（消息会说明是哪个字段），`401` 没有会话，`403` 没有权限或超出你的范围，`409` 与当前状态冲突。发送 `Idempotency-Key` 可避免重试时重复执行，`dryRun: true` 可试运行而不保存。
汇总表：[MAPA.md](../../../MAPA.md)。完整 API：[openapi.json](../../../openapi.json)。

| 模块 | 文件 | 命令 | 查询 |
|---|---|---|---|
| [无障碍](accessibility.md) | `modules/accessibility.ts` | 1 | 1 |
| [系统管理：字段、角色和报表](admin.md) | `modules/admin.ts` | 5 | 5 |
| [ai-registro](ai-registro.md) | `modules/ai-registro.ts` | 2 | 2 |
| [分析与指标](analytics.md) | `modules/analytics.ts` | 0 | 5 |
| [3PL 计费](billing.md) | `modules/billing.ts` | 2 | 1 |
| [command-designs](command-designs.md) | `modules/command-designs.ts` | 7 | 3 |
| [容器：LPN、箱子和托盘](containers.md) | `modules/containers.ts` | 11 | 4 |
| [盘点](counts.md) | `modules/counts.ts` | 11 | 7 |
| [外部设备](devices.md) | `modules/devices.ts` | 13 | 6 |
| [environment](environment.md) | `modules/environment.ts` | 0 | 2 |
| [flows](flows.md) | `modules/flows.ts` | 5 | 5 |
| [idioma](idioma.md) | `modules/idioma.ts` | 2 | 0 |
| [批量导入（Excel 和 CSV）](imports.md) | `modules/imports.ts` | 5 | 5 |
| [入库：到货通知与收货](inbound.md) | `modules/inbound.ts` | 14 | 7 |
| [上架](inbound-putaway.md) | `modules/inbound-putaway.ts` | 5 | 1 |
| [入库质检](inbound-quality.md) | `modules/inbound-quality.ts` | 2 | 1 |
| [集成、EDI 与 webhook](integrations.md) | `modules/integrations.ts` | 8 | 7 |
| [库存](inventory.md) | `modules/inventory.ts` | 6 | 3 |
| [库存管控：冻结、调整和调拨](inventory-control.md) | `modules/inventory-control.ts` | 9 | 4 |
| [人效管理](labor.md) | `modules/labor.ts` | 6 | 4 |
| [装车](loads.md) | `modules/loads.ts` | 15 | 3 |
| [location-safety](location-safety.md) | `modules/location-safety.ts` | 3 | 2 |
| [库位](locations.md) | `modules/locations.ts` | 9 | 6 |
| [observabilidad](observabilidad.md) | `modules/observabilidad.ts` | 1 | 2 |
| [出库：订单和波次](outbound.md) | `modules/outbound.ts` | 14 | 4 |
| [包装与发运](packing.md) | `modules/packing.ts` | 9 | 3 |
| [场院](patio.md) | `modules/patio.ts` | 20 | 6 |
| [拣货](picking.md) | `modules/picking.ts` | 12 | 3 |
| [processes](processes.md) | `modules/processes.ts` | 4 | 2 |
| [存储规则](reglas.md) | `modules/reglas.ts` | 21 | 10 |
| [补货](replenish.md) | `modules/replenish.ts` | 5 | 1 |
| [已保存的报表](reports.md) | `modules/reports.ts` | 2 | 3 |
| [退货与 RTV](returns.md) | `modules/returns.ts` | 14 | 5 |
| [自定义规则](rules.md) | `modules/rules.ts` | 6 | 4 |
| [安全：用户、角色、密钥和审批](security.md) | `modules/security.ts` | 14 | 8 |
| [基础配置：仓库、商品和设置](setup.md) | `modules/setup.ts` | 19 | 9 |
| [现场任务](tasks.md) | `modules/tasks.ts` | 5 | 2 |
| [调拨](transfers.md) | `modules/transfers.ts` | 6 | 2 |
| [页面与 RF 扫码枪](ui.md) | `modules/ui.ts` | 0 | 3 |
| [组套与增值服务](vas.md) | `modules/vas.ts` | 12 | 4 |
| [自定义视图](view-prefs.md) | `modules/view-prefs.ts` | 2 | 1 |
| [月台与预约](yard.md) | `modules/yard.ts` | 3 | 2 |
