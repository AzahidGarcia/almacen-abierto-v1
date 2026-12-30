<!-- fuente: docs/cumplimiento.md 4f7504b24417 -->
# 计划“WMS libre: research y plan de trabajo”的落实情况

[Español](../cumplimiento.md) · [English](../en/cumplimiento.md) · **简体中文** · [日本語](../ja/cumplimiento.md) · [Português](../pt-BR/cumplimiento.md) · [Deutsch](../de/cumplimiento.md)

计划（2026 年 12 月 19 日的 Claude Doc）与仓库现状之间的追溯矩阵。每一行说明计划要求了什么、处于什么状态、证据在哪里，并附一条如实的备注。

**复核基线：** `ola7-union` 分支（第 1 到第 7 波已合并，2026 年 12 月 23 日）。这份矩阵诞生于第三波，基于 `fase-9`；之后每一波都加上了自己的行，第 1 节的汇总表根据各表重新统计（每个模块一行，每行按其状态计数）。

**怎样核实的。** 每条证据都是通过阅读代码或在这台机器上运行测试来确认的，而不是照抄其他文档：

- `pnpm -r typecheck`、`pnpm lint`、`pnpm --filter @almacen/web build`：通过。
- 用真实 Postgres 运行的服务器测试（`TEST_DATABASE_NAME=<propia> npx vitest run`）：第三波时 28 个文件、422 个测试；合并第 7 波时（`ola7-union`），42 个文件、610 个测试全部通过。Web 32 个、gateway 103 个、SDK 7 个测试全部通过。
- 在这台机器上以完整规模运行的 `pnpm bench`：结果见第 9 节。
- Playwright 测试（`apps/e2e`）**无法在这里运行**（没有安装浏览器）：由 CI 在 Chromium、Firefox 和 WebKit 上，以手机、平板和桌面尺寸运行。证据是这类测试的行会注明（“CI”）。

**状态。**

| 状态 | 含义 |
|---|---|
| 满足 | 已完成，并且有自动测试、CI 作业或经审阅的代码证明。 |
| 部分 | 已存在，但缺少计划要求的一部分（会说明缺哪部分）。 |
| 缺失 | 不存在。 |
| 模拟 | 用替代品测试过（模拟的浏览器、模拟的打印机、固定规则的 AI、用脚本代替人）。对替代品可用；还需要用真实设备或真人验证（第 7 节）。 |

测试的引用格式是 `archivo` › "nombre de la prueba"（测试名保留西班牙语原文，方便在代码里搜索）；除非另有说明，都在 `apps/server/test/` 里。

---

## 1. 汇总

| 计划模块 | 行数 | 满足 | 部分 | 缺失 | 模拟 |
|---|---|---|---|---|---|
| 阶段 0 到 8：交付物（第 2 节） | 67 | 58 | 7 | 0 | 2 |
| 阶段 0 到 8：完成标准（第 2 节） | 13 | 9 | 2 | 0 | 2 |
| 相对商业 WMS 的差异化（第 3 节） | 9 | 6 | 2 | 0 | 1 |
| 安全：威胁、控制和删除（第 4 节） | 32 | 31 | 1 | 0 | 0 |
| 架构、数据、集成、迁移和技术栈（5.1 到 5.5） | 40 | 34 | 3 | 2 | 1 |
| 继承的细节、风险和决策（5.6 和 5.7） | 27 | 19 | 6 | 0 | 2 |
| 配置、个性化、更正和 AI，含聊天机器人（6.1 到 6.4） | 37 | 30 | 6 | 0 | 1 |
| *原计划小计* | *225* | *187* | *27* | *2* | *9* |
| 计划之后在各阶段内提出的需求：每条 RF 命令的速度（第 4 波）、在 SQL 中移库（第 6 波）和主题包（第 6 波） | 3 | 2 | 1 | 0 | 0 |
| 无障碍 WCAG 2.2 AA（5.8，第 4 波） | 15 | 12 | 2 | 1 | 0 |
| 外部设备：服务器、gateway 和 SDK、页面（5.9 到 5.11，第 5 波） | 46 | 33 | 1 | 0 | 12 |
| 自动更新的文档（5.12，第 6 波） | 7 | 7 | 0 | 0 | 0 |
| 环境：生产、测试、开发和归档（6.5，第 6 波） | 6 | 5 | 1 | 0 | 0 |
| 有预算约束的基础设施和变更最佳实践（5.13，第 7 波） | 8 | 7 | 1 | 0 | 0 |
| 可观测性：日志、追踪、错误和指标（5.14，第 7 波） | 13 | 12 | 1 | 0 | 0 |
| 在页面上设计流程和命令（6.6，第 7 波） | 10 | 9 | 1 | 0 | 0 |
| 系统流程设计器（6.7，第 8 波） | 9 | 7 | 2 | 0 | 0 |
| 按库位的安全规范：高货架、重量和尺寸（6.8，第 8 波） | 9 | 8 | 1 | 0 | 0 |
| 终端模式：通过 SSH 或 telnet 连接 VT100/VT220 扫码枪（5.15，第 8 波） | 9 | 8 | 0 | 0 | 1 |
| AI 助手的安全：允许列表、令牌和拦截（6.9，第 8 波） | 9 | 9 | 0 | 0 | 0 |
| **合计** | **369** | **306** | **38** | **3** | **22** |

三个“缺失”是：Shopify、WooCommerce 和 Odoo 的现成连接器（计划把它们放在 v1 之后）、库对库的迁移，以及在真实设备上用读屏软件测试（5.8）。外部设备的 12 个“模拟”是用模拟器测过、还没有真正连接的设备：Zebra 打印机、串口和 TCP 的扫描器与电子秤、RFID、MQTT、VDA 5050 机器人、通过 OPC UA 和 Modbus TCP 连接的 PLC、灯光拣选、语音，以及直连浏览器的扫描器和电子秤。

尚未完成的部分中最重要的是：

1. **用真人和真实设备验证**（阶段 2、5 和 8 的标准）：让没受过培训的人测试、实体 RF 终端、真实的 iPhone、真实的 Zebra 打印机，以及由外人完成的一次安装。全部都是模拟的（第 7 节）。
2. **手册中的截图**：在 CI 中生成，发布到 `capturas` 分支；手册和 README 用绝对地址链接它们（第 7 波）。还需要人工检查每张截图是否显示了文字所说的内容。
3. **译文还没有母语者读过**：页面、服务器提示和文档已经有英语、简体中文、日语、巴西葡萄牙语和德语版本（完整的词条目录在 `apps/web/src/idiomas/` 和 `apps/server/src/idiomas/`，文档在 `docs/<idioma>/`），但还没有任何母语者读过。
4. **库对库的迁移**（staging 表或直连）不存在；只能通过文件。
5. **macOS 和 Windows 上的 Docker** 没有测试过；CI 只在 Linux 上安装。

这次复核中发现并已在这里修正的两个问题：自从集成了存储规则后，性能基准有两项标准一直不通过（第 9 节）；技术手册里的个性化示例会让用户看到“意外错误”，而不是自定义的提示。

---
## 2. 阶段、交付物和完成标准

### 阶段 0. 决策和骨架

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| GitHub 上的私有仓库 | 满足 | 频道的记忆；`README.md`（“repositorio privado”） | 没有对照 GitHub 核实（本分支不涉及 GitHub）。 |
| Monorepo `apps/server`、`apps/web`、`packages/core` | 部分 | `pnpm-workspace.yaml`、`apps/server`、`apps/web`、`apps/e2e` | 没有 `packages/core`：核心放在 `apps/server/src/core`，Web 通过 `/api/meta` 以 JSON Schema 形式获取模式。效果一样；计划要求的是一个共享包。 |
| Docker Compose | 满足 | `docker-compose.yml`（db、app、`backup` profile）、`Dockerfile` | worker 在 `app` 容器内运行（`src/index.ts` 调用 `startWorker`）；用 `WORKER_ONLY=true` 拆开。 |
| 带受保护分支的 CI | 部分 | `.github/workflows/ci.yml`：作业 test、e2e、security、rendimiento、respaldo、respaldo-externo、pitr、sbom、instalacion、docker | CI 存在，变红就拦截。分支保护是 GitHub 上的设置，从这里看不到。 |
| 许可证 ADR | 满足 | `docs/adr/0003-licencia-apache.md` | |
| 框架 ADR | 部分 | `docs/adr/0001-monolito-modular-postgres.md`、`0002-registro-de-comandos.md` | 没有确定 Hono + postgres.js + zod 的 ADR。计划提议 Drizzle“在阶段 0 定下来”；实际用了 postgres.js 写 SQL，没有记录原因。 |
| 免费托管 ADR | 部分 | `docs/manual-administracion.md`（“免费套餐”一段，Neon） | 没有 ADR。预期成本写在 README（“部署在哪里，要花多少钱”）和 `docs/infraestructura.md` 里；见继承的细节。 |
| 项目的 `CLAUDE.md` | 满足 | `CLAUDE.md`（引入 `AGENTS.md`），提示词在 `docs/ia.md` | 示例提示词是因“继承的细节”一节而加的；从第 8 波起放在 `docs/ia.md`，规则放在 `AGENTS.md`。 |
| **完成标准：** `docker compose up` 在 Linux、macOS 和 Windows 上能把一切跑起来，CI 全绿 | 部分 | CI 的 `instalacion`（`scripts/probar-instalacion.sh`）和 `docker` 作业 | Linux 可以，在 CI 中。macOS 和 Windows 没有测试过（第 7 节）。本地：类型、lint、422 个测试和构建全部通过。 |

### 阶段 1. 核心

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 带层的命令总线和注册表 | 满足 | `src/core/registry.ts`、`src/core/bus.ts`；`cumplimiento.test.ts` › "una capa local agrega validaciones y resultados, pero su reemplazo no se salta esquema, permisos ni saldos" | 层的测试是本分支加的；之前没有直接的测试。 |
| 幂等 | 满足 | `core.test.ts` › "idempotencia: repetir con la misma llave no duplica"；`administracion.test.ts` › "el mismo comando reenviado con su llave (la red se cayó a la mitad) se aplica una sola vez" | |
| Outbox | 满足 | `wms.outbox_event`、`src/worker.ts`（`publishOutbox`）；`cumplimiento.test.ts` › "si el destino falla se reintenta…" | |
| 链式审计 | 满足 | `src/core/audit.ts`；`core.test.ts` › "sella la cadena y detecta alteraciones" | |
| 用户、角色、按仓库的访问范围 | 满足 | `core.test.ts` › "un operador con alcance en WH1 no puede mover en otro almacén"、"nadie da más permisos de los que tiene" | 按货主的访问范围：`escalas.test.ts`（购物中心）。 |
| MFA | 满足 | `http.test.ts` › "el segundo factor funciona y es obligatorio cuando se activa"、"si el rol exige MFA y no lo tiene, solo puede activarlo" | |
| 组织、仓库、库位、商品 | 满足 | `src/modules/setup.ts`、`locations.ts`；`ubicaciones.test.ts` | |
| 流水账和余额 | 满足 | `src/core/inventory.ts`（`applyMovement`）；`core.test.ts` › "el libro de movimientos es inmutable"、"los saldos siempre cuadran con el libro de movimientos" | 几乎每个测试文件最后都会检查 `ledgerMatchesBalances`。 |
| 拦截 DELETE | 满足 | `core.test.ts` › "el rol de la app no tiene permiso de borrar"、"ni el dueño del esquema puede borrar: los triggers lo impiden"；`http.test.ts` › "el diagnóstico confirma que la app no puede borrar" | |
| 多级配置解析器 | 满足 | `src/core/config.ts`；`core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| 扩展点 | 满足 | `r.extend`（`plugin`/`local` 层）、自定义规则引擎；`reglas-propias.test.ts` › "ejemplo: máximo 2 artículos distintos por ubicación de surtido" | |
| **完成标准：** 重复的命令不会重复生效 | 满足 | 见幂等 | |
| **完成标准：** 管理员不能删除仓库 | 满足 | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona"（同一个人不能自批；审批需要 MFA） | |
| **完成标准：** 10,000 条并发流水后余额仍然平衡 | 满足 | `src/cli/bench.ts` 测试 1；CI 的 `rendimiento` 作业；第 9 节（17 秒，每秒 589 条，余额平衡） | |
| RF 扫码枪每条命令的速度及预算（空载和 50 个并发时的 p50/p95） | 部分 | `src/cli/bench-rf.ts`（`pnpm bench` 的第 6 部分，`pnpm bench -- --rf`），预算在 `src/cli/presupuestos-rf.json`；表格在标准版技术手册第 15.1 节 | 测了 14 条命令。空载时全部达标（最高 21 ms）。50 个并发时，在 Node 和 Postgres 共用的 4 个 CPU 上，拣货的 p50 为 124 ms，预算是 100；Node 进程占满一整个核。还需要在更多 CPU 上测（数据库放到另一台机器或两个实例）。在 CI 中这些行只做报告。 |
| 一次往返数据库完成移库（SQL 函数），正常路径兜底（第 6 波） | 满足 | `wms.mover_rapido`（迁移 200），由 `inventory.move` 的 handler 调用（`core/mover-rapido.ts`）；`mover-paridad.test.ts`（走不走快速路径，数据库结果完全一样）、`mover-guardia.test.ts`（移库加了新的校验却没有声明，测试就会失败） | 可以用 `inventory.move_fast_path` 按仓库关闭。实测：第 9 节和技术手册 15.2。 |

### 阶段 2. 入库

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| ASN 和没有 ASN 的采购订单 | 满足 | `entradas.test.ts` › "orden de compra sin ASN, recibida por caja…"、"un ASN se recibe en varias entregas parciales" | |
| 盲收和按 ASN 收货 | 满足 | `entradas.test.ts` › "recepción ciega y tarima completa (LPN) de un escaneo"；`inbound.test.ts` › "recibe, sugiere acomodo y cierra con diferencias" | |
| LPN | 满足 | `contenedores.test.ts`（嵌套 LPN、箱子、托盘、SSCC） | |
| 简单质检 | 满足 | `entradas.test.ts` › "retención por política de la clase, muestra por porcentaje, dictamen parcial…" | 不止简单：按供应商抽样、隔离、部分合格。统计学的 AQL 没有（`docs/procesos/entradas.md` 的待办）。 |
| 可编辑、带预览的上架规则 | 满足 | `entradas.test.ts` › "vista previa y liberación manual por el supervisor"；`reglas-propias.test.ts` › "lo pesado se sugiere abajo…"、"simulación antes de activar" | |
| 上架任务 | 满足 | `inbound.test.ts` › "acomoda desde la tarea y pide motivo si cambia de ubicación"；`entradas.test.ts` › "el operador deja la tarea a medias y otra persona la termina" | |
| **完成标准：** 没受过培训的人用手机在 2 分钟内完成一个托盘的收货和存放 | 模拟 | RF 流程 **整托收货** 和 **整托上架**（`src/modules/ui.ts`）：月台 + LPN，然后 LPN + 库位（4 次必扫）；`apps/e2e/tests/app.spec.ts` › "el operador mueve inventario con la pantalla RF"（CI） | 还没有找真人做过，也没有计时。见第 7 节。 |

### 阶段 3. 库存

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 手工移库 | 满足 | `inventory.move`；`core.test.ts` › "no permite sacar más de lo que hay" | |
| 带原因、超过阈值需审批的调整 | 满足 | `inventario.test.ts` › "el motivo del catálogo define categoría y dirección"、"el valor del ajuste pide aprobación y arriba del nivel 2 solo aprueba gerencia" | |
| 人为错误的更正不算作缺货 | 满足 | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante"；`inventario.test.ts` › "un ajuste mal hecho se revierte y no cuenta como merma neta" | |
| 批次、序列号、效期及 FEFO | 满足 | `outbound.test.ts` › "asigna FEFO, surte por ola, empaca y embarca"；`reglas.test.ts` › "FEFO, FMFO y por código de lote…" | |
| 库存状态（可用、隔离、破损） | 满足 | `inventario.test.ts` › "cambio de estado con motivo; liberar lo hace otra persona" | |
| 多货主 | 满足 | `inventario.test.ts` › "cambio de dueño (3PL) con aprobación…"；`escalas.test.ts`（购物中心） | |
| 按 ABC 和按库位的循环盘点 | 满足 | `inventario.test.ts` › "el programa genera los conteos del día una sola vez y respeta A ≤ B ≤ C"；`counts.test.ts` › "conteo ciego con reconteo…" | |
| **完成标准：** 有差异的盘点生成的调整可以追溯到该盘点和用户 | 满足 | `cumplimiento.test.ts` › "el ajuste apunta al plan de conteo, al resultado, a quien contó y a quien aplicó" | 测试是本分支加的；代码原来就能做到。 |
### 阶段 4. 出库

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 订单 | 满足 | `outbound.test.ts`、`surtido.test.ts` | |
| FIFO / FEFO 分配 | 满足 | `reglas.test.ts` › "FEFO, FMFO y por código de lote; el cliente puede tener su propia rotación" | 还有 LIFO 和按客户的最短剩余效期。 |
| 按“最近的库位”分配 | 部分 | 库位上的 `pick_sequence` 和生成时的蛇形路线（`ubicaciones.test.ts` › "vista previa con máscara, serpentina…"） | 这是行走顺序，不是距离：没有 X/Y 坐标。 |
| 按单拣货、批量拣货、按波次和按库区拣货 | 满足 | `surtido.test.ts` › "cluster…"、"zona en relevo…"、"sin ola…"、"plantilla por cliente…" | |
| 带扫码校验的包装 | 满足 | `surtido.test.ts` › "sugerencia de caja, empaque pieza por pieza, tarima con cajas…" | |
| 发运 | 满足 | `outbound.test.ts`；`loads.test.ts`（装车、封签、离场） | |
| PDF 和 ZPL 标签 | 满足 | ZPL：`labels.test.ts` › "acepta la etiqueta que genera el sistema y la dibuja"；PDF：从浏览器打印或保存为 PDF 的 SVG 视图（查询 `view.label`；装车单据是 HTML，`load-documents.ts`） | 计划说的是“从浏览器出 PDF”：就是这样做的。 |
| 简单退货 | 满足 | `outbound.test.ts` › "una devolución dañada no regresa a disponible"；`returns.test.ts`（完整的 RMA） | |
| **完成标准：** 一个 2,000 行的波次在后台几秒内算完，并且用手机拣货不出现余额错误 | 部分 | `bench.ts` 测试 3（规划和下发少于 30 秒）；`escalas.test.ts` › "recibe ASN, libera una ola y los operadores surten a la vez sin descuadrar" | 几秒内算完，但是在命令内部完成的，不在作业队列里。同时拣货在服务器上测过；没有在真实手机上测量。 |

### 阶段 5. 现场移动端

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 扫码模式（扫码枪和摄像头） | 满足 | `apps/web/src/lib/scanner.ts`；`apps/e2e/tests/escaner.spec.ts` › "la pistola se acepta y el tecleo a mano se rechaza…"、"la cámara lee un código de barras"（CI） | 扫码枪用快速键入模拟，摄像头用 Chromium 里的假视频模拟。 |
| 无信号队列 | 满足 | `apps/web/src/lib/offline.ts`（带幂等键的 IndexedDB）；`apps/e2e/tests/sin-red.spec.ts`（CI）；`administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| 声音和振动 | 部分 | `scanner.ts`（`navigator.vibrate`、`AudioContext`）；可以在 **个人资料 → 无障碍** 里关闭和调音量（`lib/a11y.ts`，第 4 波） | 没有自动测试证明它会响或会振（无头浏览器做不到）；有测试证明这个偏好设置存在（`accesibilidad.spec.ts`）。 |
| 高对比度 | 满足 | `apps/web/src/lib/theme.ts`（浅色和深色高对比度，第 4 波），`themes.ts` 里的主题“夜间”；`accesibilidad.spec.ts` › "alto contraste alto" 和 "alto-oscuro"，用 axe 检查（CI） | |
| 在 Android RF 终端和 iPhone 上测试 | 模拟 | `apps/e2e/playwright.config.ts` 中的项目 `mobile-chromium`（Pixel 7）和 `mobile-webkit`（iPhone 14） | 是模拟的。没有在实体设备上测试。 |
| **完成标准：** 拣货到一半断网，没有网络也能做完，重新连上后既不重复也不丢失 | 满足 | `sin-red.spec.ts` › "se corta la red a mitad del surtido, se sigue escaneando y al volver se sincroniza sin duplicar"（CI） | 没有在这台机器上运行（没有浏览器）。 |

### 阶段 6. 集成与迁移

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 带 OpenAPI 的 REST API | 满足 | `/api/openapi.json`、`docs/openapi.json`；`http.test.ts` › "publica la API en OpenAPI…" | |
| 带状态和重新处理的消息收件箱 | 满足 | `integrations.test.ts` › "distingue revisión (mapeo), rechazo (negocio)…"；`cumplimiento.test.ts` › "un 943 se lee como ASN; si falta el proveedor se rechaza con motivo y se reprocesa…" | |
| 签名的 webhook | 满足 | `cumplimiento.test.ts` › "si el destino falla se reintenta; la entrega lleva firma verificable y queda registrada"；`integrations.test.ts` › "los webhooks no apuntan a la red interna" | 签名和重试的测试是本分支加的。 |
| EDI X12 940、943、944、945、856、846 | 满足 | `integrations.test.ts` › "lee un 940…"、"genera un 945…"；`cumplimiento.test.ts` › "944, 856 y 846 se generan con su sobre y se vuelven a leer" 以及 943 那个测试 | 进来的是 940 和 943；出去的是 944、945、856 和 846。之前只有 940 和 945 有测试。 |
| 通过文件和 SFTP 的 EDI | 部分 | `src/modules/integrations.ts` 中的 `pollEdiFolder`；`integrations.test.ts` › "procesa archivos y los mueve sin borrarlos" | 服务器读取一个文件夹；SFTP 由操作系统挂载（rclone、sshfs），这样就不用保存 SSH 密钥。没有自己的 SFTP 客户端。 |
| 带版本的映射编辑器 | 满足 | `mapping.publish`（版本）、`mapping.test`（示例消息）、`view.mapping_diff`；页面 `/integraciones` | |
| 模板、导入向导、试运行、可回滚的批次、对账 | 满足 | `integrations.test.ts` › "las plantillas salen del esquema…"、"el orden de carga no deja saltarse pasos"、"valida en ensayo, aplica con aprobación y se revierte sin borrar nada"（包括 `view.import_reconciliation`） | |
| **完成标准：** 同一条消息来两次只生效一次 | 满足 | `integrations.test.ts` › "con mapeo crea el pedido una sola vez aunque llegue repetido" | |
| **完成标准：** 每条流水都关联到它的来源消息 | 满足 | `cumplimiento.test.ts` › "un mensaje de la bandeja que mueve inventario deja su id en el movimiento" | 消息的命令产生的流水会保存 `source_message_id`。之后产生的流水（例如由消息创建的订单的拣货）通过订单关联，订单本身保存了它的消息。 |
| **完成标准：** 100,000 行余额通过试运行并给出错误报告 | 满足 | `bench.ts` 测试 5（以及测试 4：50,000 个商品，3% 有错）；第 9 节 | 在本分支的基线上要 634 秒（超过 10 分钟的上限）；加上本分支的修复后是 362 秒。 |

### 阶段 7. 运营附加功能

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| KPI：准确率、每小时行数、准时订单 | 满足 | `view.kpis`、`view.productivity`（`src/modules/analytics.ts`）；`operations.test.ts`；`inventario.test.ts` › "reporte de exactitud (IRA) por zona y por persona" | |
| 按周转率的储位优化建议 | 满足 | `operations.test.ts` › "slotting acerca lo que más se surte" | |
| 按操作员的生产率 | 满足 | `labor.test.ts`（标准工时、间接工时、按班次的绩效） | 超出了计划，计划里是“不设标准”。 |
| 月台预约 | 满足 | `operations.test.ts` › "no deja dos camiones en el mismo andén a la misma hora"；`patio.test.ts` | |
| 简单越库 | 满足 | `operations.test.ts` › "lo recibido con pedido esperando va directo a preparación…" | |
| 基础 3PL 计费 | 满足 | `billing.ts`；`escalas.test.ts` › "el cobro sale separado por inquilino…" | |
| 默认关闭的 AI 和 ML 插件 | 满足 | `ai.test.ts` › "está apagado hasta que la organización lo prende" | |
| **完成标准：** 主管不碰代码就能搭建一个新报表并导出为 XLSX | 满足 | `cumplimiento.test.ts` › "lo arma, lo guarda y lo descarga en Excel con su propia sesión" | 之前的导出测试用的是管理员；本分支加了用主管角色的测试。 |

### 阶段 8. 打磨与发布

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 可编辑的主题 | 满足 | `ui.ts`（`ui.theme`：颜色、字体、疏密、徽标）、`themes.ts`；`ui.test.ts` › "el tema rechaza colores inválidos"；`pantallas.spec.ts` › "la apariencia cambia al instante…"（CI） | |
| 无需重新编译、经过校验的外部主题包（JSON + 受限 CSS） | 满足 | `ui.ts`（`ui.theme_package`）、`core/theme-package.ts`（副本在 `web/src/lib/themePackage.ts`）、`pnpm tema:validar`、**个性化设置 → 主题包**；`temas.test.ts`（8 个测试：对比度、焦点、尺寸、提醒、外部 CSS、副本完全一致）；`themes.test.ts`（web） | 手册：`docs/manuales/temas.md`。CSS 用简单规则检查，不是完整的解析器：测不了的就给出提醒。 |
| 五个行业的演示数据 | 满足 | `src/demo/seed.ts`；`demo.test.ts` › "monta cinco almacenes con inventario inicial por lote de migración"；`nichos.test.ts` 中的 `pnpm seed:nicho` 场景（医药、冷链、服饰、汽配） | |
| 代替试点的模拟器 | 模拟 | `src/demo/simulate.ts`；`demo.test.ts` › "simula operación con errores humanos sin fallas internas" | 这是当初决定的模拟试点；它不能代替真实的仓库。 |
| 按角色的手册和带自动截图的技术手册 | 满足 | `docs/manuales/`（用户、管理和技术手册，标准版和各行业版；设备；无障碍）；`.github/workflows/capturas.yml`；`pnpm docs:enlaces`（CI 中 test 作业的一步） | 第 6 波：链接的 190 张截图指向 GitHub 上的 `capturas` 分支，并已对照其中的 508 张图片核实；`pnpm capturas:bajar` 把它们复制到 `docs/img/`（在 `.gitignore` 里）。设备助手仍有标为待办的截图（不在截图流程里）。第 8 波：聊天机器人每个功能一张截图（9 个，三种尺寸），设计器每个功能一张（16 个，扫码枪和流程，桌面和平板），在 `apps/e2e/capturas/asistente-disenador.capturas.ts` 里，已在 `docs/manuales/chatbot.md`、`docs/manuales/disenador.md` 和 README 中链接。 |
| 集成和迁移指南 | 满足 | `docs/integraciones.md`、`docs/migracion.md` | |
| AI 一节 | 满足 | `docs/ia.md` | |
| 带图表的 README | 满足 | README（Mermaid 图表、截图展示、按“原样”自由使用的声明，以及带 CI 徽章的已做测试表）；`docs/diagramas.md` | |
| 有文档记录的备份恢复测试 | 满足 | CI 的 `respaldo` 作业；`scripts/restaurar-respaldo.sh`；`docs/manual-administracion.md` › Respaldos | |
| **完成标准：** 一个外人只按照 README 从零开始安装，用时少于 30 分钟 | 模拟 | CI 的 `instalacion` 作业（`scripts/probar-instalacion.sh` 按 README 操作，超过 30 分钟就失败） | 是脚本做的，不是外人。 |

---

## 3. 相对商业 WMS 的差异化（“从抱怨到差异化的对照”）

| 抱怨 | 差异化 | 状态 | 证据 | 备注 |
|---|---|---|---|---|
| 界面难用 | 按任务划分的页面、一个主操作、移动端每步最多点 3 下、仓库的说法、按路由和角色的帮助 | 模拟 | 33 个 Web 页面和 31 个 RF 流程（`App.tsx`、`ui.ts`）；`pantallas.spec.ts` › "todas las pantallas abren limpias"、"cada flujo de RF abre y regresa"（CI） | 计划里的验证（“没受过培训的人，少于 2 分钟”）还没有找真人做。 |
| 纯文本 RF 和会话掉线 | 带扫码和任务、没有信号也不丢的 PWA；对只支持文本的扫码枪，提供通过 SSH 的终端模式，流程相同，会话能恢复且不重复（第 8 波，5.15） | 满足 | `sin-red.spec.ts`、`escaner.spec.ts`（CI）；`apps/terminal/test/flujos.test.ts`、`retoma.test.ts` | 终端模式用模拟的 SSH 和 telnet 客户端测过，没有用真实的扫码枪。 |
| 集成把操作搞混 | 带 id、来源、类型和版本的信封；一种类型 = 一条命令；可见的收件箱和重新处理 | 满足 | `integrations.test.ts`；`cumplimiento.test.ts`（流水关联到消息，943 带重新处理） | |
| 迁移时不知道迁什么、怎么迁 | 来自模式的模板、引导顺序、逐行试运行、可回滚的批次 | 满足 | `integrations.test.ts` › "migración masiva"；`bench.ts` 测试 4（50,000 个商品，3% 有错，什么都不写入） | |
| 只支持某些操作系统 | 一个可安装的 Web 客户端；服务器用 Docker，支持 Linux、macOS 或 Windows | 部分 | 在 Chromium、WebKit 和 Firefox 上以手机、平板和桌面运行的 Playwright（CI）；Docker 镜像（CI）；`apps/desktop` 中可选的桌面应用（Tauri 2，第 4 波） | Docker 只在 Linux 上测过。桌面应用只有最小配置，还没有在任何平台上编译过，也没有签名（ADR 0009，第 2 部分）。 |
| 大批量删除 | 不做物理删除、双人归档、影响范围上限、链式审计、经过测试的备份 | 满足 | `core.test.ts` › "protección contra borrados"、"congela a quien hace una ráfaga de acciones destructivas"；`respaldo` 作业 | |
| 配置离不开专家 | 规则是可编辑、带预览的表格 | 满足 | 页面 `/reglas` 和 `/reglas-propias`；`reglas-propias.test.ts` › "un caso escrito a mano y los últimos movimientos, sin escribir nada" | |
| 报表死板 | 有文档的 SQL 视图、CSV/XLSX 和 BI | 部分 | 可导出 XLSX 和 CSV 的自助报表（`administracion.test.ts`、`cumplimiento.test.ts`） | 没有可供 BI 工具直连的、有文档的 SQL 视图；目前是连表或导出。 |
| 成本和依赖 | 自由许可证、自托管、数据在客户自己的 Postgres 里、30 分钟内装好 | 满足 | `LICENSE`、`NOTICE`、`docker-compose.yml`、`instalacion` 作业 | |

---
## 4. 安全

### 4.1 计划中的威胁模型

| 威胁 | 计划中的控制措施 | 状态 | 证据 | 备注 |
|---|---|---|---|---|
| 账号被盗 | 没有 DELETE、双人审批、MFA、异常冻结 | 满足 | `core.test.ts` › "protección contra borrados"、"congela a quien hace una ráfaga…"；批准破坏性操作需要 MFA（与归档仓库是同一个测试）；`seguridad-ataques.test.ts` › "avisa (alerta + evento en outbox) cuando hay muchos cambios de permisos…"、"cuenta las entradas fallidas por la API…" | 第 4 波：异常活动提醒（`core/anomalias.ts`）。 |
| 权限提升 | 在总线上按命令授权和限定范围、RLS、反向测试 | 满足 | `core.test.ts` › "permisos y alcance"、"con la organización fijada, la base no deja ver ni escribir filas de otra"；`escalas.test.ts` › "ninguna consulta le muestra a un inquilino filas de otro" | |
| 伪造或重复的外部指令 | 每个连接器的 HMAC、幂等、带范围和轮换的密钥 | 满足 | `integrations.test.ts` › "rechaza firmas falsas o vencidas y llaves de otro endpoint"；`core.test.ts` › "rotar una llave da una nueva…"；`seguridad-ataques.test.ts` › "no acepta la misma firma con otro identificador de mensaje…" | 第 4 波：按签名指纹防重放（迁移 170）。v1 签名不覆盖 `message_id`。 |
| 注入 | 参数化查询、模式校验、转义、CSP | 满足 | 整个服务器都用参数化的 `sql` 模板（`AGENTS.md` 中的规则），CI 中的 semgrep `p/sql-injection`；`labels.test.ts` › "un dato con caracteres de control no puede inyectar comandos"；`administracion.test.ts` › "…con protección contra fórmulas"；`src/http/security.ts` 中的 CSP | |
| 篡改历史 | 链式审计；拒绝 UPDATE 和 DELETE 的流水账 | 满足 | `core.test.ts` › "sella la cadena y detecta alteraciones"、"el libro de movimientos es inmutable" | |
| 勒索软件或服务器丢失 | 服务器外的备份、经过测试的恢复、自托管 | 满足 | `backup-externo` 服务和 `scripts/respaldo-externo.sh`（用公钥加密，Object Lock COMPLIANCE）；`respaldo-externo` 作业（MinIO：尝试删除但删不掉、解密、恢复并比对）；用 `docker-compose.pitr.yml`、`scripts/restaurar-a-un-instante.sh` 和 `pitr` 作业做 PITR；响应预案在 `docs/OPERACION.md` 第 8 节 | 本地用 `prueba-pitr.sh`（OK）和模拟的 `aws` 测过；对真实的 MinIO 和 B2 只在 CI 中测过。启用它需要安装者创建带 Object Lock 的 bucket。 |
| 密钥泄露 | 只用环境变量、CI 扫描、日志里没有敏感数据 | 满足 | CI 中的 gitleaks；endpoint 的密钥从 `secretEnv` 读取；测试每次运行都生成自己的密钥 | “日志里没有敏感数据”是通过阅读代码核实的（内部错误只显示通用信息，`bus.ts`），没有自动测试。 |
| 有漏洞的依赖 | 审计和 lockfile | 满足 | CI 中的 `pnpm audit --prod --audit-level high` 和 `--frozen-lockfile`；CycloneDX SBOM（`sbom` 作业，产物 `sbom-cyclonedx`） | |
| 滥用 AI | 默认关闭、只提建议、只读 | 满足 | `ai.test.ts` › "responde con una consulta de solo lectura…"、"un operador no puede usarlo para leer lo que no le toca"、"propone un comando con ensayo pero no guarda nada" | |

### 4.2 代码和 CI 中的控制措施

| 控制措施 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 用 scrypt 保存密码 | 满足 | `src/security/crypto.ts` | |
| 会话使用随机令牌，以哈希保存，带过期时间 | 满足 | `src/http/app.ts`（`token_hash = sha256(token)`、`expires_at`） | |
| 多次失败后锁定 | 满足 | `http.test.ts` › "rechaza credenciales malas con un mensaje genérico y bloquea tras 5 intentos" | |
| 用于 MFA 的 TOTP（验证码不能重用） | 满足 | `http.test.ts`；迁移 `008_totp_replay.sql` | |
| 按命令的权限、按仓库和货主的范围、所有写入都经过总线 | 满足 | `core.test.ts`、`escalas.test.ts`、`administracion.test.ts` › "el catálogo agrupa los permisos por proceso…" | |
| 代理后的 HTTPS、HttpOnly 和 SameSite cookie | 满足 | `src/http/app.ts`（cookie `httpOnly`、`sameSite: 'Strict'`、生产环境 `secure`）、`TRUST_PROXY` | |
| 安全响应头和 CSP | 满足 | `http.test.ts` › "manda cabeceras de seguridad" | |
| 大小上限 | 满足 | `/api/*` 的 `bodyLimit` 为 30 MB；每条集成消息 5 MB | |
| 按 IP 和按用户的速率限制 | 部分 | `src/http/app.ts` 中按 IP 的 `rateLimit`（通用、登录、AI） | 没有按用户的限制；最接近的是针对破坏性操作的冻结。 |
| CSRF | 满足 | `http.test.ts` › "exige sesión para comandos y valida CSRF con cookie" | 计划没有明确要求。 |
| CI：权限的反向测试 | 满足 | `core.test.ts`、`reglas.test.ts`、`escalas.test.ts`、`surtido.test.ts` 里都有 | |
| CI：会拦截的依赖审计、密钥扫描和静态分析 | 满足 | `ci.yml` 的 `security` 作业（pnpm audit、gitleaks、带 `--error` 的 semgrep） | |
| `SECURITY.md` | 满足 | `SECURITY.md` | |
| 仓库里的威胁模型 | 满足 | `docs/seguridad.md` | 本分支修正了一个指向不存在的 `docs/respaldos.md` 的链接。 |
| 加固指南 | 满足 | `docs/seguridad.md` › "Guía de endurecimiento para quien instala" | |

### 4.3 防止大批量删除

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 应用没有 DELETE 和 TRUNCATE 权限；有拒绝的触发器 | 满足 | `core.test.ts` › "protección contra borrados" | |
| 归档而不删除，且只有在没有余额和未完成任务时才行 | 满足 | `src/modules/setup.ts` 中的 `warehouse.archive`（检查余额和任务）；`reglas.test.ts` › "no se archiva una familia con subfamilias o artículos" | |
| 带影响预览的双人审批 | 满足 | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona"（申请里带 `impact`）；设置 `security.bulk_archive_threshold` | |
| 速率限制和异常：冻结并提醒 | 满足 | `core.test.ts` › "congela a quien hace una ráfaga de acciones destructivas"；`seguridad-ataques.test.ts` › "Detección de actividad anormal" | 阈值 `security.anomaly_*` 按组织设置。 |
| 哈希链式审计 | 满足 | 见 4.1 | |
| 管理员和批准破坏性操作必须用 MFA | 满足 | `security.mfa_required_roles`（默认 `admin` 和 `*`）；`approval.decide` 对破坏性操作要求 MFA；`seguridad-ataques.test.ts` › "\"*\" en security.mfa_required_roles exige MFA…"、"cambiar un segundo factor que ya funciona pide el código actual" | |
| 经过恢复测试的备份；开发和生产用不同的数据库 | 满足 | `respaldo`、`respaldo-externo` 和 `pitr` 作业；`.env.example` 区分 `MIGRATION_DATABASE_URL` 和 `DATABASE_URL`；测试用自己的数据库 | |
| 数据库最小权限：应用不能删除、修改或停用触发器 | 满足 | `seguridad-ataques.test.ts` › "no puede borrar, vaciar, tirar tablas ni desactivar los triggers…"；`check.js` 和 `/api/doctor` 中的 `core/privilegios-db.ts` | 用应用连接直接对可变表（余额）执行 `UPDATE` 无法阻止；由 `check.js` 发现。 |

---

## 5. 计划的其他章节

### 5.1 架构

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 带 zod 模式、权限和 handler 的命令注册表；UI、API、导入、连接器和 AI 共用同一个 | 满足 | `registry.ts`；`docs/MAPA.md`（270 条命令，130 个查询） | |
| 层：核心 → 插件 → 本地 | 满足 | `registry.ts`；`cumplimiento.test.ts`（层） | |
| 每条命令一个事务（变更、流水、审计、事件） | 满足 | `bus.ts`（`sql.begin`）、`applyMovement`、`ctx.audit`、`ctx.emit` | |
| 按键的幂等 | 满足 | 见阶段 1 | |
| Outbox 和订阅者 | 满足 | `worker.ts`、`integrations.ts`（`onEvents`） | |
| 轻量 CQRS：不可变的流水账 + 同一事务内的余额 | 满足 | `inventory.ts` | |
| 重活放在基于 Postgres 的队列里 | 满足 | 带 `FOR UPDATE SKIP LOCKED` 的 `wms.job`（`worker.ts`） | 自己的队列，不是 pg-boss 或 graphile-worker；不增加依赖。 |
| 模块化单体 | 满足 | `src/modules/*.ts`、ADR 0001 | |

### 5.2 数据模型和权限

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 计划中的实体（从组织到迁移和安全） | 满足 | 迁移 `001` 到 `130` | |
| UUID 主键 | 满足 | 主数据表和单据表用 `uuid`；流水账、审计、outbox 和队列用自增 `bigint` | 对高数据量的表来说是合理的决定；与计划不同。 |
| `created_at/by`、`updated_at/by`、`archived_at` | 满足 | 迁移（`wms.track_versions`） | |
| 用 `row_version` 发现同时编辑 | 部分 | 存在于部分表中（`006`、`060`、`003`） | 命令中没有把它作为通用的乐观锁来用。 |
| 以 UTC 存日期，按仓库设时区 | 部分 | 创建时校验 `warehouse.timezone` | 日期以 UTC 保存；并非所有页面都会换算到仓库的时区。 |
| 基础角色：管理员、主管、操作员、审计员、集成 | 满足 | `src/modules/security.ts` 中的 `ROLE_TEMPLATES`；迁移 `010_integration_role.sql` | 另外还有：质检、场院，以及各模块的其他角色。 |
| RLS 作为第二道防线，并有测试证明它生效 | 满足 | `core.test.ts` › "con la organización fijada…"；`escalas.test.ts`（按货主） | |

### 5.3 通用集成

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 信封：message_id、source_system、type 和 version、correlation_id、occurred_at、signature、payload | 满足 | `src/modules/integrations.ts` 中的 `receiveMessage` | |
| 流程：接收、校验和映射、执行、响应、查看和重新处理 | 满足 | `integrations.test.ts` › "estados de la bandeja"；页面 `/integraciones` | |
| v1 通道：带 OpenAPI 的 REST、webhook、手工上传 CSV/XLSX | 满足 | `http.test.ts`、`cumplimiento.test.ts`、`integrations.test.ts` › "Excel de ida y vuelta" | |
| 通过监控文件夹导入 CSV/XLSX | 部分 | 只有 EDI 有文件夹（`EDI_INBOX_DIR`） | 迁移文件通过页面或 API 上传。 |
| Shopify、WooCommerce、Odoo 的现成连接器 | 缺失 | — | 计划把它们放在 v1“之后”。 |
| 带测试和版本差异的映射编辑器 | 满足 | `mapping.test`、`view.mapping_diff` | |
### 5.4 批量迁移

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 由模式生成、带说明的 CSV/XLSX 模板 | 满足 | `integrations.test.ts` › "las plantillas salen del esquema…"；`http.test.ts` › "…la plantilla de migración trae instrucciones" | |
| 引导式导入顺序 | 满足 | `integrations.test.ts` › "el orden de carga no deja saltarse pasos" | |
| 保存列映射，以及经确认的 AI 建议 | 满足 | `integrations.test.ts` › "mapeo de columnas de otro sistema…"；`ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| 带逐行报告的试运行 | 满足 | `import.create` + `view.import_rows` | |
| 按批次真正导入，不删除就能回滚 | 满足 | `integrations.test.ts` › "valida en ensayo, aplica con aprobación y se revierte sin borrar nada" | |
| 库对库（staging 或直连） | 缺失 | — | 目前从源系统导出成 CSV/XLSX。中等优先级。 |
| 对照文件对账 | 满足 | `view.import_reconciliation`（与回滚是同一个测试） | |
| 100,000 行几分钟内完成试运行 | 满足 | `bench.ts` 测试 5；第 9 节 | |

### 5.5 技术栈和托管

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| PostgreSQL 16+ | 满足 | CI 用 `postgres:16`；`docker-compose.yml` | |
| Node + Hono + Zod | 满足 | `apps/server/package.json` | 没有 ORM：用 postgres.js 写参数化 SQL。 |
| React + Vite 做成 PWA | 满足 | `apps/web`（构建时生成 service worker） | |
| 扫码：keyboard-wedge 和用 BarcodeDetector 或 ZXing 的摄像头 | 满足 | `scanner.ts`；`escaner.spec.ts`（CI） | 用真实的条码读取器测过：`labels.test.ts` › "lo que dibujamos lo lee un lector real"（ZXing）。 |
| 无网络：IndexedDB 中带键的队列和任务缓存 | 满足 | `offline.ts`；`sin-red.spec.ts`（CI） | |
| 从浏览器出 PDF 标签，通过网络向 Zebra 发 ZPL | 模拟 | `printer.register`、`label.print`；`labels.test.ts` › "imprime la etiqueta de una caja de principio a fin"，对接 `src/labels/printer-sim.ts` | 打印机是模拟的（9100 端口）；还缺一台真实的 Zebra。 |
| 从第一天起就支持西班牙语和英语 | 满足 | `apps/web/src/lib/i18n.ts`；词条目录在 `apps/web/src/idiomas/` 和 `apps/server/src/idiomas/`；`node scripts/idiomas/revisa-textos.mjs`（缺 0 条）；文档在 `docs/<idioma>/` 和 `README.<idioma>.md` | 页面、服务器提示和文档都有西班牙语、英语、简体中文、日语、巴西葡萄牙语和德语版本，另有 es-419、en-GB 和 pt-PT 变体，只收不同的部分。还没有任何母语者读过这些译文。 |
| Docker Compose（应用 + worker + Postgres） | 满足 | 见阶段 0 | |
| Vitest 和 Playwright，三个引擎、三种尺寸 | 满足 | `apps/e2e/playwright.config.ts`（5 个项目），`e2e` 作业 | |
| 推荐自托管 | 满足 | README、`docker-compose.yml` | |
| 免费套餐方案（Neon） | 满足 | README 的“部署在哪里，要花多少钱”（免费层和低成本方案）；`docs/infraestructura.md`（按层级的预期成本，附来源） | Neon Free 不能用于生产（worker 不让它休眠）；免费方案用的是另一个选项，并且写明了这一点。第 7 波。 |

### 5.6 从自由版本继承的细节

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 几乎开箱即用：五个行业的演示，规则已预配置 | 满足 | `demo.test.ts`；`nichos.test.ts`（场景及其规则和主题） | |
| 程序员和不写代码的人都能用 | 满足 | 库位、规则、自定义规则、角色、字段、外观、映射的页面；代码用 `local` 层 | |
| README 里有 Docker Compose 和免费套餐方案，附预期成本 | 满足 | README › “无需编程即可安装（Docker Compose）”和“部署在哪里，要花多少钱”（免费层和低成本方案，附价格和来源） | 和 5.5 里“免费套餐方案（Neon）”那一行是同一个方案。 |
| 按商品和库位的灵活属性，模式可编辑；批次和效期可开启；多货主 | 满足 | 自定义字段（`administracion.test.ts`）；按商品的 `lotControlled`/`expiryControlled`；货主 | |
| 文档：按角色的手册、技术手册、集成和迁移、用 Playwright 截图、按流程的图表 | 满足 | `docs/manuales/` 中有 209 张 Mermaid 流程图（正常路径和例外，每个流程一张；行业版链接到标准版的图，只画有变化的部分）；`capturas.yml`；`pnpm docs:enlaces` | 图表语法在仓库外用 Mermaid 解析器验证过；CI 只检查每个图块是否以已知的图表类型开头。 |
| 在手机、平板和电脑上测过，另加在 RF 终端和 iPhone 上手工测试 | 部分 | Playwright 三种尺寸（CI） | 还没有在设备上手工测试。 |
| CI 变红时不合入 main | 满足 | `ci.yml`（lint、类型、带 Postgres 的测试、e2e、恢复、安全、性能、安装、镜像） | 分支保护是 GitHub 设置（这里无法核实）。 |
| 通过 token 可编辑的品牌形象，可在界面中和通过文件修改；高对比度 | 满足 | `ui.theme`（颜色、字体、疏密、缩放、徽标）、`apps/web/src/lib/themes.ts` | |
| 借助 AI 定制的指南：上下文、命令地图、示例提示词 | 满足 | `AGENTS.md`、`MAPA-DEL-REPO.md`、`llms.txt`、`docs/ia.md` 中的提示词、`docs/MAPA.md` | |
| 给人和 AI 代理的快速阅读（第 8 波）：读最少的内容就知道每样东西做什么、在哪里，而且不会过时 | 满足 | `AGENTS.md`、`MAPA-DEL-REPO.md` 和 `llms.txt`（自动生成）、每个包一屏的 README、每份长文档开头的“一屏速览”、CI 中的 `pnpm docs:lectura`、用 `pnpm docs:costo` 测量（[lectura.md](lectura.md)） | 读完整文件时，代理回答六个典型问题所需的 token 从 63,224 降到 7,908；下限从 9,715 降到 7,908。 |
| 仓库保持私有，直到所有者另有决定 | 满足 | 频道的记忆 | |
| 用于测试速度的大规模演示数据 | 满足 | `pnpm seed:escala almacen`（50,000 个商品，20,000 个库位）；`pnpm bench -- --escenario` | |
| 适合戴手套和小屏幕的无障碍设计 | 部分 | 扫码枪：所有可点的东西至少 44 × 44 px（`accesibilidad.spec.ts` › "objetivos táctiles de al menos 44 × 44 px"，CI）；字号用 `rem`，放大到 200 % 不出现横向滚动；高对比度、声音和振动可配置 | 没有在真实终端上戴手套测试。 |
| 不含任何第三方专有材料 | 满足 | 自己的设计，记录在 `README.md`、`NOTICE`、各 ADR 中；调研引用的都是公开资料 | 这是流程上的规则；没有办法自动测试。 |

### 5.7 计划中的风险和决策

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 范围风险：README 和一个 ADR 里列出不在范围内的内容 | 部分 | — | 没有这份清单。范围是按所有者的要求有意扩大的（人效管理、场院、自定义规则）；最好写下哪些仍不在范围内（机器人、WES、3D 优化）。 |
| 保密风险：从零设计 | 满足 | 见 5.6 | |
| 并发导致余额出错的风险：CI 中的压力测试 | 满足 | `bench.ts` 测试 1，`rendimiento` 作业 | |
| 无信号冲突的风险：以服务器为准，提示清楚 | 满足 | `administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| iOS 限制的风险 | 模拟 | 模拟的 WebKit | 见第 7 节。 |
| 免费套餐变化的风险 | 部分 | README 推荐自托管 | 免费方案没有按版本复核。 |
| 实例不更新的风险：版本提醒、自动迁移、每个版本的安全说明 | 部分 | 提醒：`cumplimiento.test.ts` › "aviso de versión nueva"（新增）；启动时迁移：`src/index.ts`（`MIGRATE_ON_START`） | 还没有 `CHANGELOG`，也没有各版本的说明（还没发布过任何版本）。 |
| 只有一个维护者的风险 | 满足 | 带注释的代码、ADR、`AGENTS.md`、每个包一屏的 README、能解释规则的测试 | |
| 决策：Apache-2.0 许可证和名称 almacen-abierto | 满足 | `LICENSE`、`NOTICE`、`package.json` | |
| 决策：五个演示行业 | 满足 | `src/demo/seed.ts`（汽配、带效期的食品、电商 3PL、综合门店、医药） | |
| 决策：医药要有批次、效期、冷链、批次召回，以及带标记和登记簿的管控药品 | 部分 | `farmacia` 场景（`nichos.test.ts`）：隔离、冷链、管控药品笼、冻结的批次不会被拣 | 召回时可以冻结（`lot.hold`），但没有查询该批次发给了谁的功能（正向追溯）。 |
| 决策：EDI 放进 v1 | 满足 | 见阶段 6 | |
| 决策：带逼真人为错误的模拟试点 | 模拟 | `simulate.ts`；`demo.test.ts` | |

### 5.8 无障碍 WCAG 2.2 AA（第 4 波）

计划之后项目所有者提出的需求。手册：`docs/manuales/accesibilidad.md`。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 用 axe（Deque）做自动测试，出现 WCAG 2.2 AA 的严重或关键违规就失败 | 满足 | `apps/e2e/tests/accesibilidad.spec.ts`（`@axe-core/playwright`），14 个管理页面、登录、扫码枪、会话提醒和两种高对比度模式（CI，Chromium 桌面和手机） | 例外要在 `EXCEPCIONES` 里写明原因（目前没有）。CI 第一次运行时在 **库位** 里发现了没有 `role="tab"` 的标签页；是在应用里修好的，没有靠加例外。 |
| 角色、标签和无障碍名称 | 满足 | 录入框“录入：<说明>”、进度条 `progressbar`、带 `aria-sort` 的表头、可获得焦点的可滚动表格、作为按钮的退出链接 | 用 axe（CI）和人工检查过。 |
| 焦点可见、顺序合理 | 满足 | 双色焦点环（`styles.css`）、“跳到正文”、切换页面时焦点移到标题、手机菜单关闭后不在 Tab 顺序里、为固定栏设置 `scroll-padding-top` | |
| 所有操作都能用键盘和开关设备完成，没有必须的手势 | 满足 | `accesibilidad.spec.ts` › "la pistola se usa solo con teclado"（CI，Chromium 和 Firefox） | 没有在设备上测试 Switch Control 和“开关控制”。 |
| 扫码枪上的触控目标为 44 × 44 px | 满足 | `accesibilidad.spec.ts` › "objetivos táctiles…"（CI，5 个浏览器） | |
| 更换外观（主题或主题包）不会破坏流程和无障碍 | 部分 | `styles.css` 中的 token（组件里没有写死的颜色）；e2e 测试按角色和名称定位，而不是按 class；`accesibilidad.spec.ts` › "tema radical"（用 `docs/temas/radical.json` 在 14 个页面、扫码枪、移库流程上跑 axe，并检查 44 px） | “tema radical”测试是在第 6 波写的，当时那台机器跑不了浏览器：它在 CI 里第一次通过后才算“满足”。对应用代码本身的改动（不是通过主题包）只有测试来保护。 |
| 文本放大到 200 % 不出问题 | 满足 | `styles.css` 用 `rem`；`accesibilidad.spec.ts` › "con la letra al 200 %…"（CI） | |
| 除主题外还有高对比度模式 | 满足 | `theme.ts`（`HIGH_CONTRAST`）、`styles.css`（`data-contrast`）、`forced-colors` | |
| 所有主题中次要文字的对比度都达到 4.5:1 | 满足 | `theme.ts`（`readableMuted`） | 之前 11 个主题里有 6 个在 4.2 到 4.4:1 之间。 |
| 用 `aria-live` 播报扫码结果和错误 | 满足 | `rf/RfRunner.tsx`（固定的 `alert` 和 `status` 区域）、`ScanField.tsx`、`lib/announce.ts` | 还需要在真实设备上用 VoiceOver、TalkBack 和 NVDA 测试。 |
| 声音和振动可配置、可关闭 | 满足 | `lib/scanner.ts`（`feedback` 读取偏好设置）、**个人资料 → 无障碍** | |
| 可调整的会话时长：提醒、延长、按组织和按人设置 | 满足 | `accesibilidad.test.ts`（服务器：8 个测试）；`SessionTimer.tsx`；`accesibilidad.spec.ts` › "avisa antes de expirar…"（CI） | 出于安全，绝对上限为 7 天。 |
| 可选的语音拣货（朗读指令，用校验码或“listo”确认），不改变业务逻辑 | 部分 | `lib/voice.ts`、`rf/VoiceAssist.tsx`、`voice.test.ts`；默认关闭；浏览器不能听写时隐藏 | 还需要把校验码印到库位的 ZPL 标签上，并在真实噪音环境里测试。 |
| 无障碍手册 | 满足 | `docs/manuales/accesibilidad.md` | |
| 在真实设备上用读屏软件测试 | 缺失 | — | 理论上复核过；见无障碍手册第 7 节。 |
### 5.9 外部设备：服务器端（第 5 波）

项目所有者的需求：用简单的方式连接扫描器、输送带、语音、机器人和其他设备。契约：`apps/device-contract`。手册：技术手册 11.1，管理手册 13.3 和 13.4。测试：`apps/server/test/equipos.test.ts`（18 个测试，通过 HTTP 带令牌模拟“假设备”）和 `apps/server/test/equipos-cable.test.ts`（6 个测试：监听真实端口的服务器，完整的 SDK 和 gateway）。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 设备登记，各有自己的令牌（只保存哈希；只显示一次），带宽限期的轮换和停用 | 满足 | `device.register`、`device.rotate_token`、`device.archive`；迁移 `190_equipos.sql`；测试 "muestra el token una sola vez…" 和 "token falso, rotado o de equipo archivado no entra" | 带令牌的结果在 `command_log` 里存为 `[oculto]`（`apikey.create`/`rotate` 也一样）。 |
| 配置中不含密钥 | 满足 | `modules/devices.ts` 中的 `assertNoSecrets`；测试 "rechaza secretos…" | |
| 契约 API：事件（最多 500 条）、指令（长轮询等待 25 秒）、带原因的确认或拒绝 | 满足 | `http/devices.ts`；`docs/openapi.json`（`/api/devices/*`） | |
| 按 id 幂等、按设备限流、拒绝其他组织的事件、阻止猜令牌 | 满足 | 测试 "…repetido no se duplica"、"rechaza eventos inválidos y de equipos de otra organización" 和 "frena a quien prueba tokens a ciegas" | 限流计数在每个进程的内存里（`DEVICE_RATE_LIMIT_PER_MINUTE`；每个 IP 每分钟 60 次错误令牌）。 |
| 每个事件和指令都有只追加的日志 | 满足 | `wms.device_journal`（没有 UPDATE 和 DELETE）；测试 "la bitácora es de solo agregar…" | |
| 没有确认的指令会过期并提醒 | 满足 | `device.expire_commands`（worker 每 5 秒）、例外 `command_expired`、事件 `device.alert`；测试 "una orden sin ack a tiempo se vence…" | |
| 固定式或指环扫描器连到操作员的扫码枪页面；输送带扫描通道与箱子关联 | 满足 | `onScan`；`me.device_input` 和 `GET /api/me/device-input` | 使用它的页面属于 Web 前端。 |
| 用于包装和按重量收货的电子秤 | 满足 | `onWeight`、`view.station_weight` | 重量会送到扫码枪页面；`pack.close` 不会自动取用。 |
| 带 SGTIN-96 和 LPN EPC 的批量 RFID | 满足 | `devices/sgtin.ts`（GS1 的官方示例）、`lpn.epc_set`；测试 "RFID: reconoce artículos…" | 按 SKU 汇总；不会自动收货或盘点：由扫码枪页面应用汇总结果。 |
| 分拣机：关箱时或在扫描通道读到时分流，确认和例外 | 满足 | `queueDivert`、`onDivertConfirm`；测试 "cerrar caja imprime su etiqueta y la desvía…" | 按承运商分道（`devices.sorter_lanes`）。 |
| 灯光拣选使用与扫码枪相同的命令 | 满足 | `queueLightsForNewPicks`、`onLightAck` → `pick.confirm`/`pick.short` | 灯光播种：同样的机制（`onConfirm`），还没有专用的播种墙。 |
| 由外部系统做语音拣货，并有语音回复 | 满足 | `onVoiceConfirm`、`devices/voz.ts` | 西班牙语的简短词汇。 |
| 机器人：任务分配给车队，到达时确认，错误转为例外 | 满足 | `device.dispatch_robots`、`onRobotState`；测试 "robots: la tarea de reabasto va a la flota…" | |
| 每个仓库、库区或工位用哪台设备 | 满足 | `modules/devices-core.ts` 中的 `devices.*` 设置（多级配置） | |
| 给助手用的端到端测试（`POST /api/device-tools/test/:code`）：等待设备的响应并解释它 | 满足 | `http/devices.ts`；`equipos.test.ts` › "manda "test" y el asistente recibe la respuesta del equipo"；`equipos-cable.test.ts` › "sin gateway encendido la prueba dice que nadie la recogió…" | |

### 5.10 外部设备：设备 gateway 和 SDK（第 5 波）

项目所有者的需求：让技术人员和非技术人员都能简单地连接扫描器、打印机、电子秤、RFID、输送带和其他设备。这一部分涵盖 gateway（`apps/gateway`）、SDK（`apps/device-sdk`）以及机器人、PLC、灯光和语音的适配器；服务器端的登记和页面各有自己的表（5.9 和 5.11）。手册：`docs/manuales/equipos/README.md` 和 `docs/manuales/equipos/automatizacion.md`（ADR 0010）。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 在仓库里运行的 gateway，用一个简单的配置文件（每台设备一个块，令牌放在环境变量里） | 满足 | `apps/gateway/src/config.ts`；`config.test.ts`（8 个测试：YAML 和 JSON、带路径的西班牙语错误提示、拒绝写在文件里的令牌、不在同一台电脑上时必须用 https） | |
| 按契约用 POST 发事件，用带长轮询和确认的 GET 取指令 | 满足 | `runner.ts`；`gateway.test.ts` › "báscula → eventos al servidor; servidor → orden de impresión → ack" | 对接 `@almacen/device-sdk/testing` 的假服务器，它的应答与真服务器相同（每个事件的 `results`，错误为 `{ error: { code, message } }`）。 |
| gateway 和 SDK 对接真实服务器（线上格式相同） | 满足 | `apps/server/test/equipos-cable.test.ts` › "manda eventos, recibe la orden de prueba…"、"impresora ZPL y báscula: latido, prueba desde el WMS, falla con motivo y peso en la estación" | 用测试数据库、监听端口的真实服务器；打印机和电子秤是模拟的。 |
| 服务器收到但不接受的事件（别的设备、超出契约的数据、业务上不允许）：带原因放到一边，不堵塞队列 | 满足 | `runner.ts`（`setAside`）；`gateway.test.ts` › "un evento que el servidor recibe pero no acepta…"；`sdk.test.ts` › "avisa si el servidor recibe el evento pero no lo acepta…" | SDK 抛出 `DeviceApiError`，不重试；`--check` 把它标为 FALLA（失败）。 |
| 递增等待的重试，无网络时排进磁盘队列，恢复后不重复 | 满足 | `queue.ts`、`backoff.ts`；`gateway.test.ts` › "sin red guarda en disco…"、"lo que quedó en disco… se manda al arrancar"；`queue.test.ts` | 队列和服务器都按事件 id 保证幂等。 |
| 指令不重复执行：确认丢失、执行到一半重启 | 满足 | `queue.ts` 中的 `CommandJournal`；`gateway.test.ts` › "si la confirmación se pierde…"、"…ya se hizo solo se vuelve a confirmar"、"una orden a medias…" | 被重启打断的指令会带原因拒绝，而不是盲目重做。 |
| 可读、不含密钥的日志 | 满足 | `log.ts`（重复的错误只记一次，设备的文本会截断） | |
| `--check` 逐台测试设备，用西班牙语说明哪里出错 | 满足 | `check.ts`；`gateway.test.ts` › "--check dice qué está bien y qué falla"；`adapters.test.ts`（打印机缺纸、端口不存在、MQTT 用户错误） | |
| 通过 TCP 9100 的 ZPL 标签打印机，用 ~HS 查状态 | 模拟 | `adapters/zpl-tcp.ts`；`adapters.test.ts` › "zpl-tcp con la impresora simulada" | 打印机是模拟的（`simulators/printer.ts`）。还缺一台真实的 Zebra。 |
| 串口扫描器和电子秤，解析器可配置（后缀、重量格式、稳定/不稳定） | 模拟 | `adapters/scanner-serial.ts`、`scale-serial.ts`；`adapters.test.ts`（电子秤格式、重量过滤、去皮、按需读数的电子秤） | 走 TCP（`tcp://`，相当于串口转网络）。`serialport` 只测试了能加载；还缺真实的 USB-COM/RS-232 设备。 |
| 通过 TCP 的固定式扫描器或扫描通道（客户端和服务端） | 模拟 | `adapters/scanner-tcp.ts`；`adapters.test.ts` › "se reconecta si el escáner se reinicia"、"rechaza IP no permitidas" | |
| 通过 TCP/HTTP 的 RFID 读写器，带分组和去重 | 模拟 | `adapters/rfid-tcp.ts`；`adapters.test.ts` › "rfid-tcp" | 完整的 LLRP 留到以后（已记录）。 |
| 主题可配置、带指令结果的 MQTT 设备 | 模拟 | `adapters/mqtt-generic.ts`；`adapters.test.ts` › "mqtt-generic con el broker en memoria" | 用真实的 `mqtt` 库搭的最小内存 broker；还缺一个带 TLS 的真实 broker。 |
| 通过 HTTP webhook 的设备（入和出） | 满足 | `adapters/http-webhook.ts`；`adapters.test.ts` › "http-webhook" | 在网络上监听时必须设置密钥。 |
| 便于扩展的简单适配器注册表 | 满足 | `adapters/index.ts`、`adapters/types.ts`（`defineAdapter`） | |
| 模拟器和 `pnpm --filter @almacen/gateway simular` | 满足 | `src/simulators/*`、`run-all.ts` | 可以对接假服务器，也可以对接本地 WMS（`--servidor`）。 |
| 给技术人员的小型 SDK，带示例，以及 curl 和 Python 示例 | 满足 | `apps/device-sdk/src/index.ts`、`examples/`；`sdk.test.ts`（7 个测试）；手册第 10 节 | Python 示例不在 CI 中运行。 |
| 在 Linux 和 Windows 上把 gateway 安装为服务 | 部分 | 设备手册第 3 节（最小权限的 systemd；WinSW 或任务计划程序） | 有文档，没有在真实电脑上安装过。 |
| 通过 VDA 5050 2.x 的 AMR/AGV 机器人（指令、取消、在机器人之间分配、状态、机器人丢失或出错） | 模拟 | `adapters/vda5050.ts`；`vda5050.test.ts`（10 个测试），用模拟机器人和内存 MQTT broker | 还缺真实车队和带 TLS 的 broker；验收测试在 `automatizacion.md` › "Antes de operar"。 |
| 通过 OPC UA 用 PLC 控制的输送带或分拣机（分流、确认、扫描通道读数、重连） | 模拟 | `adapters/opcua-plc.ts`；`opcua-plc.test.ts`（9 个测试），用模拟 PLC | 真正的 OPC UA 客户端（`node-opcua-client`）需单独安装；还缺一台使用 `SignAndEncrypt` 的真实 PLC。 |
| 通过 Modbus TCP 用 PLC 控制的输送带或分拣机（寄存器、按名称的分道、原因代码、重连） | 模拟 | `adapters/modbus-plc.ts`；`modbus-plc.test.ts`（9 个测试），用模拟 PLC | 还缺真实 PLC；Modbus 不加密，必须留在厂区网络内。 |
| 通过 TCP 的灯光拣选/播种模块（模板、缺货、关灯、STX/ETX） | 模拟 | `adapters/light-modules.ts`；`light-modules.test.ts`（9 个测试），用模拟控制器 | 还缺真实的灯光控制器（每个品牌有自己的模板）。 |
| 通过 TCP 的语音终端（语音指令和数字确认） | 模拟 | `adapters/voice-tcp.ts`；`voice-tcp.test.ts`（6 个测试），用模拟语音服务器 | 还缺真实的语音系统，以及在仓库噪音下的测试。 |

### 5.11 外部设备：页面和浏览器（第 5 波，Web 部分）

项目所有者的需求：让技术人员和非技术人员都能简单地连接扫描器、输送带、语音、机器人和其他常见设备。这张表涵盖 Web 部分；服务器和 gateway 有各自的行。指南：`docs/manuales/equipos/conectar-un-equipo.md`。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| **设备** 页面：带状态（已连接、无信号、已归档、在浏览器中）和最后信号的列表；详情里有近期活动、测试、更换令牌和归档 | 满足 | `apps/web/src/pages/Equipos.tsx`、`lib/deviceApi.ts`（`deviceState`、`splitActivity`）、`devices.test.ts`、`deviceApi.test.ts`；`equipos.spec.ts` › "impresora de red…" | e2e 对接真实服务器；只有 USB 电子秤是假的（`equipos-simulado.ts`）。权限：查看用 `device.view`，每个按钮用 `device.manage`。 |
| 给非技术人员的 **连接设备** 向导：带插图的卡片、选择协议的简单问题、最少的数据、令牌只显示一次并可复制、gateway 的说明、测试后显示“完成”或该检查什么 | 满足 | `pages/ConectarEquipo.tsx`（`QUESTIONS` 表）、`components/DeviceArt.tsx`、`components/TokenReveal.tsx`；`equipos.spec.ts`（CI，对接真实服务器） | 测试打印机时是向 gateway 询问它的状态（不打印）。 |
| 向导给出的 gateway 配置复制过去就能用（带 `codigo`、`token_env` 和适配器的 `gateway.yaml`；令牌放在环境变量里） | 满足 | `lib/gatewayYaml.ts`；`deviceApi.test.ts`；`apps/gateway/test/asistente.test.ts`（13 种类型和连接方式的组合都通过了 gateway 的真实校验） | 对 OPC UA 的 PLC 和机器人，向导会提示需要与设备编程人员一起补全的内容（节点、机器人列表）。 |
| USB 扫描器（WebHID、HID POS）和指环扫描器（Web Bluetooth、串口服务）直连浏览器；读数进入扫码枪页面，与键盘模式一样 | 模拟 | `lib/devices.ts`（`parseHidPosReport`、`connectBleScanner`、`subscribeScan`）、`rf/ScanField.tsx`；`devices.test.ts` | 用手工构造的 HID 报文测过；还缺真实的 HID POS 扫描器和指环。只支持键盘模式的指环（Bluetooth HID）在系统里配对，当作键盘使用。 |
| 通过 WebSerial 的 USB 电子秤：在包装时读重量并显示；关箱时使用 | 模拟 | `lib/devices.ts`（`parseScaleLine`，发送“W”轮询）、`pages/Operations.tsx`（**包装**，`pack.close` 带 `weightKg`）；`equipos.spec.ts` › "báscula USB…"，用假的 `navigator.serial` | 测过的格式：`ST,GS,+0001.250kg`、kg、g、lb、oz。还缺一台真实的电子秤（每个品牌有自己的格式）。 |
| 检测浏览器是否支持，并给出清楚的替代方案（键盘模式） | 满足 | `supportsWebHid/Serial/Bluetooth`、`SIN_SOPORTE`；`equipos.spec.ts` › "sin WebHID…" | Safari 和 Firefox 没有这些 API；键盘模式在所有浏览器上都能用。 |
| 在扫码枪页面和 **包装** 里显示已连接设备的指示 | 满足 | `pages/Rf.tsx`、`rf/RfRunner.tsx`、`pages/Operations.tsx` 中的 `components/LocalDevices.tsx`（`DeviceIndicator`） | 用文字，不只靠颜色；连接和断开都会播报。 |
| 向导的无障碍（每一步跑 axe，焦点移到每一步的标题和第一个错误） | 满足 | `accesibilidad.spec.ts` › "asistente Conectar un equipo…" | |
### 5.12 自动更新的文档（第 6 波）

项目所有者的需求：只要有改动提交上去，文档就跟着更新。说明：`docs/README.md`（自动生成的参考）和技术手册 15.2。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 按模块的命令参考：说明、权限、带类型和示例的输入、已知错误、审批、是否破坏性 | 满足 | `apps/server/src/docs/referencia.ts`、`docs/referencia/comandos/`；`docs-referencia.test.ts` | 错误从命令文件中读取（固定的提示）；共享函数里的错误不会出现，页面上会注明。 |
| 设置、默认权限和角色、outbox 事件以及设备契约的目录 | 满足 | `docs/referencia/ajustes.md`、`permisos.md`、`eventos.md` | 每个事件的字段从代码中发送的对象读取。 |
| 数据库：表、带说明的列，以及按领域的实体关系图 | 满足 | `apps/server/src/docs/base-de-datos.ts`、迁移 `210_comentarios_tablas.sql`（125 张表都有 `COMMENT ON TABLE`）、`docs/referencia/base-de-datos.md`；`docs-referencia.test.ts` | 从一个刚迁移好的临时数据库读取。Mermaid 图没有在这里用查看器检查；GitHub 会把它们画出来。 |
| 根据提交生成的变更页面，按日期和按消息 | 满足 | `apps/server/src/docs/cambios.ts`、`docs/CAMBIOS.md`；`docs-referencia.test.ts` | 只到最近一次重新生成它的提交（一个提交不能把自己列进去）。 |
| `docs:check` 覆盖全部内容，缺少命令、查询或设置的说明就失败（西班牙语提示） | 满足 | `apps/server/src/cli/docs.ts`、`ci.yml` 的 `test` 作业；`docs-referencia.test.ts` | 在 `main` 上是严格模式；在其他分支上重新生成而不是拦截。 |
| 自动更新：每次推送到某个分支都会重新生成，并把 `docs: regenerada` 提交到该分支；在 `main` 上只做校验 | 满足 | `.github/workflows/docs.yml` | 还没有在 GitHub 上运行过（生成和校验在这里测过）。 |
| 文件夹标记为自动生成，并提示不要手工编辑 | 满足 | 每页开头的提示、`.gitattributes`（`linguist-generated`） | |

### 5.13 有预算约束的基础设施和变更最佳实践（第 7 波）

项目所有者的需求：一个基础设施章节，按低、中、高三档给出预算，解释为什么同一个应用成本会不一样；以及提交变更和给命令命名的最佳实践。这些是文档；没有新代码。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 三档预算：运营规模、服务器、网络、现场设备、备份、监控、安全、许可证、电力、域名、邮件、实施和支持 | 满足 | `docs/infraestructura.md` 第 3 到 6 节 | 估算金额以美元和墨西哥比索给出，附来源和日期（2026 年 12 月 23 日）。咨询工时、布线、备用网络和支持是没有公开来源的假设，文中写明了。 |
| 为什么同一个应用成本会不一样（可用性、数据量、作业时间、审计、设备、支持、环境） | 满足 | `docs/infraestructura.md` 第 1 节 | |
| 用项目的实测数据说明规格 | 部分 | `docs/infraestructura.md` 第 2 节（规模和 RF 基准） | 全部是在一台 4 CPU 的机器上测的。2 vCPU 的机器、数据库在另一台机器上、两个应用实例，都还没有测过。 |
| 各档的初始成本和月度成本表 | 满足 | `docs/infraestructura.md` 第 7 节 | |
| 怎样省钱（手机上用 PWA、翻新打印机、云对比本地服务器） | 满足 | `docs/infraestructura.md` 第 8 节 | |
| 提交变更的最佳实践：开发 → 测试 → 生产的路径、小改动、试运行、版本和回退、谁审批、变更窗口、通知现场 | 满足 | `docs/manuales/buenas-practicas.md` 第 1 部分 | 系统只对敏感操作强制要求他人审核（审批）；其余的是一种做法。 |
| 对照代码核实过的命名约定（命令、查询、设置、事件、规则、流程、字段、库位、商品） | 满足 | `docs/manuales/buenas-practicas.md` 第 2 部分；`core/registry.ts`，`modules/admin.ts`、`modules/rules.ts`、`modules/security.ts`、`modules/setup.ts` 中的校验 | `dominio.accion` 格式是约定：注册表只要求名称不重复。 |
| 不该做什么，以及提交变更前的检查清单 | 满足 | `docs/manuales/buenas-practicas.md` 第 3 部分 | |

### 5.14 可观测性：日志、追踪、错误和指标（第 7 波）

项目所有者的需求：弄清楚错误追踪、日志和链路追踪是否已经覆盖，并在不强制使用付费服务的前提下补全缺的部分。说明：技术手册 16.2 和管理手册 17.4。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| JSON 日志，含级别、时间、traceId、组织、用户、命令、耗时和结果；级别由 `LOG_LEVEL` 决定 | 满足 | `apps/server/src/obs/log.ts`、`obs/comandos.ts`；`observabilidad.test.ts` › "el comando guarda el código en su bitácora y sus eventos, y el registro lo trae" | 命令的输入不记入日志。 |
| 日志和保存的错误里都没有密钥和个人数据 | 满足 | `obs/log.ts` 中的 `redact()` 和 `redactText()`；`observabilidad.test.ts` › "oculta campos sensibles…"、"un inicio de sesión fallido no escribe la contraseña…"、"el error guardado tampoco lleva secretos" | |
| 每个请求和每条命令一个 traceId，放在 `x-trace-id` 和错误的响应体里 | 满足 | `obs/http.ts`（`observeHttp`）、`obs/trace.ts`；`observabilidad.test.ts` › "cada respuesta lleva x-trace-id…"、"un error devuelve el código en el cuerpo…" | 接受调用方传来的 `traceparent`（W3C）。 |
| traceId 传递到 `ctx.call`、outbox 和 worker | 满足 | 迁移 `240_observabilidad.sql`（`trace_id` 通过 `DEFAULT` 取自 `wms.trace_id`）、`worker.ts`；`observabilidad.test.ts` › "un comando fuera de HTTP también tiene código y el worker lo continúa" | `ctx.call` 共用事务和追踪（`subcomando` 步骤）。webhook 会发送 `traceparent`。 |
| Web 和扫码枪页面在错误中显示“追踪码” | 满足 | `apps/web/src/components/ui.tsx`（`TraceCode`）、`lib/api.ts`、`rf/RfRunner.tsx` | 用 typecheck 检查过；没有 e2e 测试（这个环境没有浏览器）。 |
| 可选的 OpenTelemetry（OTLP），不用时不加载任何包 | 满足 | `obs/otlp.ts`；`observabilidad.test.ts` › "sin OTEL_EXPORTER_OTLP_ENDPOINT no manda nada; con la variable manda OTLP/JSON" | 用假的采集器测过；没有对接真实采集器。 |
| 按指纹分组的错误，带计数、首次和最近一次时间以及示例 traceId | 满足 | `obs/errores.ts`、表 `wms.error_group`；`observabilidad.test.ts` › "el mismo error en el mismo lugar suma…"、"una ráfaga del mismo error se junta…" | |
| Web 和扫码枪页面的错误通过一个有限流、不含个人数据的 endpoint 上报 | 满足 | `POST /api/client-errors`（`obs/http.ts`）、`apps/web/src/lib/errores.ts`；`observabilidad.test.ts` › "la web manda un error con sesión…"、"sin sesión no se guarda, y hay límite…" | |
| 设备 gateway 的错误 | 满足 | `POST /api/devices/errors`（`http/devices.ts`）、`withErrorReporting`（`apps/gateway/src/log.ts`）、`DeviceClient.reportError`；`observabilidad.test.ts` › "el gateway manda sus errores…"、"el registro del gateway manda cada error una vez por minuto" | |
| 查询 `view.errors` 和 `view.trace`，以及给管理和支持用的 **错误** 页面 | 满足 | `modules/observabilidad.ts`、`apps/web/src/pages/Errores.tsx`、角色 `support`；`observabilidad.test.ts` › "view.trace junta comandos y pasos…" | 该页面没有 e2e 测试。 |
| 兼容 Sentry 或 GlitchTip，通过 `SENTRY_DSN` 可选 | 满足 | `obs/errores.ts` 中的 `sendToSentry`；`observabilidad.test.ts` › "con SENTRY_DSN manda el error al store…" | 用假服务器测过。 |
| Prometheus 格式的 `/metrics`，用令牌保护或只限内网 | 满足 | `obs/metricas.ts`、`obs/http.ts`；`observabilidad.test.ts` › "sin token solo desde la red interna…" | 生产环境中如果缺少 `METRICS_TOKEN`，`/api/doctor` 会提醒。 |
| Docker Compose 的 `observabilidad` profile（采集器、Jaeger、Prometheus 和带看板的 Grafana） | 部分 | `docker-compose.yml`、`docker/observabilidad/` | 用 `docker compose config` 验证过，YAML 能正确读取；镜像没有在这里启动过（没有 Docker），CI 里也没有。 |

### 5.15 终端模式：通过 SSH 或 telnet 连接 VT100/VT220 扫码枪（第 8 波）

项目所有者的问题：系统是否针对屏幕像终端一样的扫码枪做了优化，还是必须用浏览器？两种都应该能用。回答：两种方式并存；`apps/terminal` 包以文本模式提供同样的流程。手册：用户手册 6.4、管理手册 13.5、技术手册 13.10。测试在 `apps/terminal/test/`。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 与浏览器扫码枪页面相同的流程，不重复逻辑（步骤引擎、自定义并已发布的流程） | 满足 | `sesion.ts` 使用 `apps/server/src/modules/rf-engine.ts` 并读取 `view.rf_flows`；与 `RfRunner.tsx` 共用 `buildCommandInput`；`flujos.test.ts` › "un flujo personalizado publicado desde el Diseñador aparece y corre igual" | 它复现了 `RfRunner.tsx` 的哪些部分，见技术手册 13.9 的表格。 |
| 终端和 PWA 用相同的数据发送相同的命令 | 满足 | `flujos.test.ts` › "mover y el flujo personalizado: misma entrada, campo por campo"、"surtir y acomodar: con la misma tarea, la misma entrada" | PWA 是用引擎按 `RfRunner.tsx` 的相同顺序走一遍的（不是用浏览器）。 |
| 通过 SSH 对接真实服务器完成收货、上架、拣货、盘点和移库，带要求录入数据的自定义规则 | 满足 | `flujos.test.ts` › "recibir…"、"acomodar…"、"surtir…"、"contar…"、"mover…" | 通过带 Bearer 和幂等的 HTTP API；没有捷径。 |
| 加密的 SSH；telnet 可选且默认关闭，并有提醒 | 满足 | `servidor-ssh.ts`、`servidor-telnet.ts`；`teclas.test.ts` › "telnet está APAGADO por defecto…"；`telnet.test.ts` › "sin TERMINAL_TELNET no se abre el puerto"、"avisa al arrancar…" | 主机密钥放在仓库外（权限 600 的文件或环境变量）。 |
| 屏幕配置 20×16、16×8、40×8 和 80×24，或客户端报告的尺寸 | 满足 | `pantalla.ts`；`pantalla.test.ts` › "acomodo por perfil"；`retoma.test.ts` › "perfil 16x8 por usuario SSH…"；`telnet.test.ts`（NAWS 16×8） | |
| 默认只用 ASCII、最少重绘、几毫秒内完成渲染 | 满足 | `pantalla.test.ts` › "texto ASCII seguro"、"redibujo mínimo"；`pnpm --filter @almacen/terminal bench`（CI，性能作业） | 切换一步的渲染为 0.014 ms；加上命令时，终端比浏览器的 `fetch` 多大约 3 ms（技术手册 13.10）。 |
| 可配置的功能键和快捷键（F1、F3、F4、Ctrl-X），扫描器当键盘用，出错时响 BEL | 满足 | `teclas.ts`；`teclas.test.ts`；`flujos.test.ts` › "F1 muestra las teclas…" | |
| 空闲超时、断线后恢复、重试不重复 | 满足 | `registro.ts`、`sesion.ts`；`retoma.test.ts` › "se corta la señal a media línea…"（同一个键，只执行一次）、"inactividad…" | 会话保存在内存里：服务重启后要重新登录。 |
| 带终端模拟器（VT100/VT220、telnet 和 SSH）的真实扫码枪 | 模拟 | 测试用的 `ssh2` SSH 客户端（20×16 和 80×24）和带 NAWS 的 telnet 客户端（16×8），对接真实服务器 | 还需要逐个型号的扫码枪及其模拟器测试：指纹、尺寸、功能键、带回车的扫描器和 GS1-128（管理手册 13.5，“Antes de operar”）。 |

---
## 6. 配置、个性化、更正和 AI

### 6.1 多级配置

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 地点维度：组织 → 仓库 → 库区 → 库位类型 → 库位 | 满足 | `src/core/config.ts` 中的 `ScopeKind` | |
| 商品维度：类别 → 商品 → 按货主的商品 → 按仓库的商品 | 满足 | `item_class`、`item_family`、`item`、`item_warehouse`；`administracion.test.ts` › "el mismo artículo usa FEFO en un almacén y FIFO en otro"；`reglas.test.ts` › "un ajuste de la familia lo heredan sus artículos…" | 商品属于某个货主，所以“商品”本身就是“按货主的商品”。 |
| 流程维度：模板 → 计划 → 波次 → 批次 → 任务 → 行 | 部分 | 按客户和仓库的波次模板（`wave.template_set`，`surtido.test.ts` › "plantilla por cliente…"） | 没有按任务或按行解析的设置。 |
| 按商品的自有功能（温度、双重扫码、禁止混放） | 满足 | `reglas-propias.test.ts` › "pide un dato extra (segundo escaneo)…"、"al recibir refrigerado exige la temperatura"；`ubicaciones.test.ts`（混放） | |
| 下发前带预览的宏观规划 | 部分 | `wave.preview`；`surtido.test.ts` › "plantilla por cliente, vista previa sin cambios…" | 在命令内部运行，不在队列里。 |
| 每个值都显示它的来源 | 满足 | `core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| 每次配置变更都是一条经过审计的命令，带历史和回退 | 满足 | `core.test.ts` › "guarda historial de cada ajuste y regresa a una versión anterior en un clic" | |

### 6.2 不破坏流程的个性化

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 经过校验、按仓库、可回退的 RF 页面变体 | 满足 | `ui.test.ts` › "no deja ocultar un paso obligatorio ni inventar campos"、"se guarda solo si es válida y se aplica por almacén"；`entradas.test.ts` › "cada paso de cada flujo RF es un campo real de su comando" | |
| 前置和后置钩子或替换，并继承校验 | 满足 | `cumplimiento.test.ts`（层） | |
| 任何扩展都关不掉的不变量 | 满足 | 同一个测试（余额、模式和权限仍然生效） | |
| 页面、导入、API 和报表中的自定义字段 | 满足 | `administracion.test.ts` › "campos personalizados"（六个测试） | |
| 测试台：每个变体启用前都用演示数据跑一遍 | 部分 | 自定义规则：`rule.simulate` 对一个案例或最近的流水运行；设计器的流程：`flow.rehearse`（走一遍流程并用 dryRun 测试命令），`disenador.test.ts` › "ensayo con el servidor…" | **个性化设置** 里的变体只经过结构校验。设计器的试运行用环境里的数据，但发布前不是必须的。 |
| 步骤最少的 RF 扫码枪：每步扫一次、建议数量和库位、扫码已验证的不再确认、自动进入下一个任务；快捷方式可按仓库和流程调整（`ui.rf_speed`） | 满足 | `rf-pasos.test.ts` › "cada caso cabe en su presupuesto y ninguno cuesta más que antes"（40 个含例外的案例：缺货、库位被占、批次不同、部分数量）、"el motor de la pistola es la misma copia que se prueba aquí"、"view.rf_scan dice qué pasos aplican y lo que falta del ASN"、"view.rf_speed combina lo de fábrica con lo del almacén, por flujo"；用户手册 6.3 中的前后对比表（由 `pnpm docs:generate` 写入） | 第 4 波。计数是用扫码枪同一个引擎（`rf-engine.ts`）模拟走一遍得出的，不是对真人计时。各案例的页面数和按键数合计：之前 415，现在 196。 |
| 按人和按角色的表格自定义视图（列及顺序、筛选、排序、命名），保存在服务器上，不删除 | 满足 | `vistas.test.ts`（五个测试：个人视图、带默认值且个人可覆盖的角色视图、只能有一个默认视图、校验、不用 DELETE 的归档、按组织隔离）；表 `wms.view_pref`（迁移 180，按组织的 RLS）；命令 `view_pref.save` 和 `view_pref.archive`，查询 `view.view_prefs`；`DataTable` 中的视图栏（`apps/web/src/components/ViewBar.tsx`） | 第 4 波。浏览器中的视图栏没有自己的 Playwright 测试；逻辑在服务器上，并在那里测过。 |
| 带版本的扩展 API | 满足 | `registry.ts` 中的 `EXTENSION_API_VERSION`；`cumplimiento.test.ts` › "una extensión escrita para otra versión de la API de extensiones no se carga y dice por qué" | 本分支新增，最小化实现：一个整数版本号和明确的拒绝。 |

### 6.3 人为错误的更正

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 更正指向原流水，生成相互关联的反向流水和正确流水 | 满足 | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante" | |
| 独立的类别（录入错误），与损耗分开 | 满足 | `view.kpis`（`category`），同一个测试 | |
| 时间窗和阈值：在窗内由本人更正无需审批；超出则由另一个人审批 | 满足 | `inventory.correction_window_hours`；`core.test.ts` › "corregir el movimiento de otra persona pide aprobación" | |
| 连锁影响：显示后续流水并提出最小调整 | 部分 | `core.test.ts` › "si el inventario ya se usó, explica la cadena" | 能解释并拦截；不会自动提出最小调整。 |
| 用同样的机制作废收货单和导入批次 | 满足 | `inbound.test.ts` › "anular una recepción requiere aprobación y revierte lo recibido"；`import.revert` | |

### 6.4 可选的 AI 和 ML

| 用途 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 建议列映射 | 满足 | `ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| 用自然语言提问，只读 | 满足 | `ai.test.ts` › "responde con una consulta de solo lectura y los permisos de la persona" | |
| 解释错误 | 满足 | `ai.test.ts` › "explica un error en pasos concretos" | |
| 需求预测 | 满足 | `operations.test.ts` › "el pronóstico sigue una demanda estable y con tendencia"、"detecta la estacionalidad semanal" | |
| 调整和更正中的异常 | 部分 | `view.anomalies`；`operations.test.ts` › "valores raros por z-score" | 还没有接入安全提醒；冻结用的是破坏性操作的计数。 |
| 从历史中学习估算拣货时间 | 部分 | 人效管理的标准工时（`labor.ts`） | 是配置出来的标准，不是从历史中学到的。 |
| 提供方：兼容 OpenAI、Anthropic、Ollama | 模拟 | `src/modules/ai-proveedores.ts`；`chatbot.test.ts` › "cada organización usa su proveedor y el local no cuenta como externo"（在 127.0.0.1 上兼容 OpenAI 的假服务器）、"Anthropic usa claude-opus-5-5 y no manda nada sin autorización de la organización" | 没有任何测试使用真实的密钥（也不应该：仓库不保存密钥）。不衡量各模型的回答质量。 |
| 审计“由 AI 提议，由某人批准” | 满足 | `command_log.proposed_by_ai` 和日志 `wms.ai_chat_log`（迁移 250）；`chatbot.test.ts` › "propone con ensayo, no guarda nada y solo ejecuta al confirmar (una vez)"、"guarda pregunta, herramientas, propuesta, confirmación, resultado y traceId" | 从聊天中确认的操作会被标记。用户手工复制到 **命令** 页面的操作仍然没有标记。在审批模式下，命令由 `approval.decide` 执行，标记记在申请上（`impact.proposedByAi`）。 |
| 聊天机器人：以使用者自己的权限行事 | 满足 | `chatbot.test.ts` › "nunca propone un comando que el rol no puede ejecutar"、"no puede leer con una consulta fuera de su rol"、"no se puede confirmar la propuesta de otra persona" | |
| 聊天机器人：未经页面上确认不改任何数据；生产环境要输入 CONFIRMAR（确认）或走审批 | 满足 | `src/modules/ai-chat.ts`；`chatbot.test.ts` › "sin escribir CONFIRMAR no ejecuta; con CONFIRMAR sí"、"en modo aprobación crea una solicitud que otra persona aprueba"、"sin APP_ENV se comporta como producción" | 页面（`pages/Chatbot.tsx`）没有自己的 Playwright 测试。 |
| 聊天机器人：藏在数据里的指令不会改变它的行为 | 满足 | `chatbot.test.ts` › "una "instrucción" escondida en un dato no se vuelve propuesta ni acción" | 步骤分离（读取数据时从不提议）以及把数据放在 `<datos>` 之间；不衡量每个真实模型的抵抗能力。 |
| 聊天机器人：提示哪些数据会离开服务器，并需要组织授权 | 满足 | `ai-proveedores.ts` 中的 `dataNotice`；`chatStatus`；`chatbot.test.ts` › "Anthropic usa claude-opus-5-5…" | |
| 聊天机器人：用手册做指引，并追踪错误 | 满足 | `ai-manuales.ts`；`ai-chat.ts` 中的 `doErrors`，使用真实的 `view.errors` 和 `view.trace`（`modules/observabilidad.ts`）；`chatbot.test.ts` › "guía un proceso con los manuales y dice de dónde sale"、"rastrea el último error de la persona"、"sin support.view solo ve sus propios errores" | 有 `support.view` 时能看到组织内分组的错误并追踪一个追踪号；没有这个权限时只能看到自己失败的命令。从不把命令的输入发给模型。 |
| 聊天机器人：场景测试（描述或矩阵）只在测试或开发环境 | 满足 | `ai-escenarios.ts`；`chatbot.test.ts` › "corre en pruebas, reporta pasó/falló y no deja nada guardado"、"se rechaza en producción y sin APP_ENV" | 每个场景在一个会回滚的事务里运行。 |
| 聊天机器人：设计流程，带校验，确认后存为草稿 | 满足 | `ai-chat.ts` 中的 `doFlow`，使用真实的 `view.flows`、`flow.validate` 和 `flow.save_draft`（`modules/flows.ts`）；`chatbot.test.ts` › "propone, valida en ensayo y guarda el borrador solo al confirmar"、"si la validación encuentra errores, dice cuáles y no propone guardar"、"sin flow.validate lo dice en vez de inventar" | 只提议草稿：发布和回退不会从聊天中提议。聊天页面在这里没有跑过 Playwright。 |
| 聊天机器人：按人和按组织的使用上限 | 满足 | 设置 `ai.daily_limit_user` 和 `ai.daily_limit_org`；`chatbot.test.ts` › "respeta el límite diario por persona" | |
| 模拟器的合成数据 | 满足 | `simulate.ts` | |

---

### 6.5 环境：生产、测试、开发和归档（第 6 波）

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 把配置和主数据导出到一个可做版本管理的文件，按编码，不含 id、密钥和个人数据 | 满足 | `pnpm entorno:exportar`；`entorno/secciones.ts`（18 个部分）；`ambientes.test.ts` › "arma un archivo por código, sin ids, tokens ni contraseñas" | 键有序的 JSON，带 sha256 指纹。还缺一些部分（危险品、箱型、人效管理、报表、RF 变体、储位）：清单在手册第 17 节。 |
| 与目标对比：新增、修改（含前后值）、只在目标中存在的和冲突，用通俗的西班牙语说明 | 满足 | `pnpm entorno:comparar`；`ambientes.test.ts` › "con diferencias: dice qué es nuevo…"、"ubicación con inventario, unidad distinta con movimientos y código repetido…"；**系统管理 → 环境** 页面 | 对比时还会用总线试运行（dryRun）每一项改动，会失败的列为冲突。该页面没有自己的 Playwright 测试。 |
| 在一个事务里用总线的命令应用（权限、审计、审批），不删除，幂等 | 满足 | `pnpm entorno:aplicar`；`ambientes.test.ts` › "aplica en una sola transacción…, nunca borra, y la segunda vez no cambia nada"、"archiva lo que solo está en destino solo si se pide"、"quien no tiene permisos no aplica nada" | 有冲突的部分会带原因跳过；如果试运行通过的内容失败了，全部回滚。 |
| 把生产复制到测试，做匿名化并关闭对外输出 | 满足 | `scripts/copiar-produccion-a-pruebas.sh`、`pnpm entorno:anonimizar`；`ambientes.test.ts` › "anonimiza personas, contactos y direcciones; invalida accesos; apaga salidas y equipos" | shell 脚本不在 CI 中运行（改数据的部分测过）。副本的审计链有意不再通过校验。 |
| 只读的历史归档 | 部分 | `scripts/crear-archivo-historico.sh`（角色 `wms_archivo`，冻结选项）；`APP_ENV=archivo` 让总线拒绝录入：`ambientes.test.ts` › "en el ambiente de archivo histórico el bus rechaza capturas" | 是某个日期的副本；生产保留全部数据（没有清理）。脚本不在 CI 中运行。 |
| 显眼的环境标识，生产以外阻断对外输出 | 满足 | `core/ambiente.ts`（`APP_ENV`、`PERMITIR_SALIDAS`）；`GET /api/environment`；顶栏上的彩色标签（`components/EnvBadge.tsx`）；`ambientes.test.ts` › "lee el ambiente, bloquea salidas…"、"la ruta pública dice el ambiente…" | 阻断 webhook 和通过 TCP 的直接打印。没有 `APP_ENV` 时什么都不阻断（为了兼容），`/api/doctor` 会提醒。 |

### 6.6 在页面上设计流程和命令（第 7 波）

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 把扫码枪的每个流程显示成图（步骤、条件、例外），由运行扫码枪的同一个引擎生成 | 满足 | `modules/flow-design.ts`（`buildGraph`、`toMermaid`）；`disenador.test.ts` › "el diagrama sale del motor: cambia si cambia el flujo"、"ciclo sin salida y nodo inalcanzable en el diagrama"；页面 `/disenador` | |
| 添加、删除、重排和配置步骤（字段、标签、可跳过、建议值、条件、校验），选择目标命令并挂上自定义规则；除了拖动，也能用按钮移动 | 满足 | `apps/web/src/pages/Disenador.tsx`、`apps/web/src/lib/flowDraft.ts` 和 `flowDraft.test.ts`；`apps/e2e/tests/disenador.spec.ts` | e2e 测试已编写并通过 typecheck，但没有在这里运行（没有浏览器）。 |
| 保存前校验：命令的必填项、不存在的字段、对照 zod 输入的类型、不可达的步骤和没有出口的循环、实物扫码、步骤计数、挂上的规则、版本冲突、标题和变体 | 满足 | `flow.validate`；`disenador.test.ts` › "flow.validate: un caso por tipo de problema" 测试组（21 个测试，包括 31 个出厂流程都没有错误） | 西班牙语提示，并指出是哪一步。 |
| 用测试数据试运行，不保存 | 满足 | `flow.rehearse`（总线的 dryRun）；`disenador.test.ts` › "ensayo con el servidor: dice qué contestaría el comando sin guardar nada"、"ensayo puro…" | |
| 按组织和仓库的版本：草稿、发布（可选审批）、回退；RLS、没有 DELETE、定义不可修改 | 满足 | `wms.design_version`（迁移 260）；`disenador.test.ts` › "volver atrás…"、"publicar puede pedir aprobación de otra persona"、"nada se borra, lo guardado no se cambia y otra organización no lo ve"、"permisos…" | |
| 扫码枪使用已发布的版本（仓库 → 组织 → 出厂及其变体） | 满足 | `modules/flows.ts` 中的 `view.rf_flows`；`disenador.test.ts` › "guardar borrador no cambia la pistola; publicar sí…"、"el almacén puede tener su propio diseño…"、"un flujo nuevo publicado aparece en la pistola y uno oculto no" | |
| 会更新的文档：发布时生成流程页面，手册和参考中的图由引擎生成，并在 CI 中检查 | 满足 | `doc_md` 和 `view.flow_doc`；`docs/referencia/flujos-rf.md` 和用户手册中的 `rf-diagrama-…` 标记（`pnpm docs:generate` / `docs:check`，`src/docs/flujos-rf.ts`） | 在某个安装中发布的内容在该安装中生成文档；仓库只记录出厂流程。 |
| 在页面上设计命令：可见文字和带校验、带版本的组合命令（宏）；不允许任意代码 | 满足 | `modules/command-designs.ts`；`disenador.test.ts` › "comandos compuestos (macros) y textos de comandos" 测试组（五个测试：不含破坏性操作和审批、单一事务、每一步的权限、只有文字） | 按角色的权限原本就在 **角色与权限** 里编辑。新逻辑只能写在代码里（技术手册 13.8）。 |
| 设计随配置包在环境之间迁移 | 满足 | `entorno/secciones.ts` 的 `disenos` 部分；`disenador.test.ts` › "viaja a otro ambiente con el paquete de configuración" | |
| 给非技术人员的分步向导，可用键盘和读屏软件操作 | 部分 | `Disenador.tsx` 中的四步向导；`disenador.spec.ts` 中带 axe 的 e2e | 覆盖添加、删除、移动、改文字和新建流程；条件和校验在编辑器里配置。没有用真实读屏软件测试，这里也没有跑过 Playwright。 |
### 6.7 系统流程设计器（第 8 波）

所有者的需求：设计器要覆盖系统流程，而不只是扫码枪的页面。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 把系统的每个流程显示成图：收货管理、上架、循环盘点、拣货与发运、补货、退货、调拨、集成与事件 | 满足 | `modules/process-design.ts`（`PROCESSES`、`toProcessMermaid`）；`/disenador` 的 **系统流程** 标签页；`procesos.test.ts` › "los procesos de fábrica pasan sin errores…"、"el diagrama y la documentación dicen qué está apagado y qué solo documenta" | 目录来自各模块的代码；`procesos.test.ts` › "cada comando del catálogo existe y cada evento lo emite el código de verdad"。 |
| 添加、移动、删除和配置步骤（启用、角色、条件、审批、备注），开关触发器并注明谁读取每个事件，只能用已有的命令 | 满足 | `apps/web/src/pages/DisenadorProcesos.tsx`；`apps/e2e/tests/disenador-procesos.spec.ts` | e2e 测试已编写并通过 typecheck，但没有在这里运行（没有浏览器）。新步骤（`x_…`）只起文档作用。 |
| 拦截发布的检查：删掉了必需的环节、不可能的顺序、命令不存在或角色无权执行、循环、永远不成立或相互冲突的条件、不可能的审批、重复的触发器、与已保存的设置冲突；没有消费者的事件和不起作用的自定义规则作为提醒 | 满足 | `process.validate`；`procesos.test.ts` › "process.validate: un caso por tipo de problema" 测试组（14 个测试）和 "choque con un ajuste guardado: no deja publicar…" | 西班牙语提示，并指出是哪个环节。 |
| 按组织和仓库的版本：草稿、发布（可选审批）、回到某个版本或出厂设置 | 满足 | `kind = 'process'` 的 `wms.design_version`（迁移 270）；`procesos.test.ts` › "guardar borrador no cambia nada; publicar sí…"、"el almacén manda sobre la organización, y sin versión vale lo de fábrica"、"permisos…" | |
| 发布的内容对运营真正生效 | 部分 | `modules/process-gates.ts`（`stageOn`、`triggerOn`），在 `inbound-core.ts`、`counts.ts`、`returns.ts`、`loads.ts` 和 `devices-core.ts` 中调用；`procesos.test.ts` › "efecto real: la etapa de inspección apagada gana sobre el ajuste y su condición se respeta"、"…sin "Acomodo listo al recibir"…"、"…un disparador de conteo apagado…"、"…devoluciones sin inspección…" | 七处真正生效（质量检验、收货即可上架、两步上架、四个盘点触发器、封签、关箱时出标签、退货检验）。顺序、角色、不生效环节的条件、审批和新步骤只起文档作用；页面和技术手册（13.9）在每个元素上都会注明。封签和标签是用关口函数测的，没有用一个完整的装车单测。 |
| 发布时重新生成文档，出厂参考来自同一个目录，图在 CI 中检查 | 满足 | `doc_md` 和 `view.process_versions`；`docs/referencia/procesos.md`（`src/docs/procesos.ts`、`pnpm docs:generate` / `docs:check`）；`pnpm docs:diagramas` 画出它的八张图 | 在某个安装中发布的内容在该安装中生成文档。 |
| 聊天机器人：提议并校验对流程的修改，未经确认不执行任何操作 | 满足 | `ai-chat.ts` 中的 `doProcess`，使用 `view.processes`、`process.validate` 和 `process.save_draft`；`chatbot.test.ts` › "procesos del sistema: propone, valida con process.validate y solo guarda el borrador al confirmar"、"procesos: si la validación encuentra errores…" | 只有草稿：`process.publish` 和 `process.rollback` 不会从聊天中提议。 |
| 流程随配置包在环境之间迁移 | 满足 | `entorno/secciones.ts` 的 `disenos` 部分；`procesos.test.ts` › "viaja a otro ambiente con el paquete de configuración y otra organización no lo ve" | |
| 无障碍的标签页（WCAG 2.2 AA）：可用键盘操作的流程列表、不用拖动的移动按钮、会播报的检查结果 | 部分 | `DisenadorProcesos.tsx`（用方向键的 listbox、**检查** 状态区域）；`disenador-procesos.spec.ts` 中的 axe | 这里没有跑过 Playwright，也没有用真实读屏软件测试。 |

### 6.8 按库位的安全规范：高货架、重量和尺寸（第 8 波）

所有者的问题：如果仓库里有很高的货架，系统怎样根据录入的重量和尺寸，避免很重的东西放到最上面？使用指南：标准版管理手册第 2.11 节；设计：标准版技术手册第 6.5 节；流程：`docs/procesos/reglas-almacenaje.md` 第 1.9 节。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 实物单位（单件、箱或含托盘高度的托盘）在净高、宽度和深度上都放得下，可以在底面上旋转，只有允许时才可以放倒 | 满足 | `core/location-safety.ts` 中的规则 `fit_dimensions`（`handlingUnit`、`fitsInSpace`）；`normas-seguridad.test.ts` › "una tarima más alta que el hueco no entra…"、"una pieza larga entra girada…"、"elige la unidad física completa más grande…"、"revisa que quepa girando…" | 以前只比较总体积。出厂即启用：只有库位和商品都有尺寸时才检查。 |
| 所有路径上都遵守库位的最大重量（收货、上架、移库、补货、调整、SQL 移库） | 满足 | 只有 `applyMovement` 和 `wms.mover_rapido` 写余额；SQL 函数会把任何有重量或尺寸限制的库位交回正常路径（迁移 280）；`normas-seguridad.test.ts` › "el peso máximo se respeta al mover y al ajustar, y el acomodo no lo propone"；`reglas.test.ts` › "carga por nivel y por bahía del rack"；`mover-paridad.test.ts` | |
| 按搬运设备的举升高度限重（叉车的剩余承载能力） | 满足 | 规则 `unit_weight_height`，设置 `location.max_unit_kg_by_height`；测试 "lo que se sube de una vez no pasa lo que aguanta el equipo a esa altura" | 出厂关闭：这张表来自每台设备的铭牌。 |
| 按高度（cm）和按层把重物放低，库位没有层高时取货架的层高 | 满足 | 规则 `heavy_height` 和 `heavy_level`；测试 "rechaza el pesado arriba del nivel…"、`reglas.test.ts` › "pesados no arriba de cierta altura" | 出厂关闭（取决于货架）；怎样启用：管理手册 2.11。演示数据（`pnpm db:seed`）按手册的值把它们打开（第 2 层、23 kg、堆码 180 cm、货架区的前移式叉车铭牌），并带两种重型商品；`demo.test.ts` › "trae encendidas las normas de seguridad por ubicación y el inventario inicial las cumple"。 |
| 最大堆码高度 | 满足 | 规则 `load_height`，设置 `location.max_load_height_cm`；测试 "una tarima más alta que la norma no entra ni en piso, salvo con excepción" | |
| 用铭牌数据（按层和按立柱）校验货架承重，缺少数据时提醒或拦截 | 满足 | `rack.set_load_data`，列 `level_loads_kg` 和 `frame_load_kg`（迁移 280），规则 `safety_data_missing` 配合 `location.safety_missing_data`（出厂为 `warn`）；测试 "sin datos de placa avisa; en modo bloquear no deja pasar…"、"carga por nivel de la placa y por marco: nunca se exceden" | 货位永远不超过一组立柱的承重（保守做法：任何一组立柱都不超）。 |
| 拒绝时给出清楚的提示和建议的替代库位；主管例外需填原因、使用次数和到期时间，并有审计；物理极限绝不例外 | 满足 | `core/safety-exceptions.ts`、`safety_exception.grant` / `revoke`、`view.safety_exceptions`、带政策类规范 `CHECK` 约束的表 `wms.location_safety_exception`；测试 "solo supervisión autoriza, con motivo; el uso queda auditado y se acaba" | 错误里带 `details.alternative`，扫码枪不用解析文字就能显示它。 |
| 建议的上架库位绝不会是规则会拒绝的，并计入在途的货物 | 满足 | `suggestPutaway` 和按库区的搜索使用带 `inTransit`、不含例外的 `destinationViolation`；测试 "cuenta lo que ya va en camino y nunca propone lo que se rechazaría" | 以前连续两次建议可能给出同一个按重量算的空位。 |
| 用于检查“能放在这里吗？”、录入铭牌数据和批准例外的页面 | 部分 | `/reglas` 中的 **库位安全** 标签页（`apps/web/src/pages/Reglas.tsx`）；查询 `view.location_safety`；标准演示的截图 `reglas-seguridad-ubicacion` 和 `normas-seguridad-rechazo`（`apps/e2e/capturas/sistema.capturas.ts`），在管理手册 2.11 中链接 | 扫码枪像显示其他错误一样显示拒绝提示，没有申请例外的按钮。截图流程会走过这个标签页，但没有从这里批准或撤销例外的 e2e 测试。 |

### 6.9 AI 助手的安全：允许列表、令牌和拦截（第 8 波）

需求：聊天机器人不能有破坏系统的操作，只能做提问者角色允许的事，并能抵御攻击。测试用的是一个**服从**任何指令的假提供方（最坏情况）：衡量的是服务器能不能把它拦住。

| 要求 | 状态 | 证据 | 备注 |
|---|---|---|---|
| 明确的允许列表，规定助手能读取、提议、试运行和放进场景的内容；“永不”列表（用户、角色、密钥、设置、环境、导入、集成、设备、打印机、发布或回退设计、货架例外、破坏性和批量操作）永远优先 | 满足 | `src/modules/ai-seguridad.ts`（`CHAT_COMMANDS`、`SCENARIO_COMMANDS`、`CHAT_QUERIES`、`NUNCA`、`revisarComando`）；`chatbot-seguridad.test.ts` › "cada comando y consulta de la lista existe y ninguno choca con la lista de "nunca""、"el administrador (permiso "*") solo recibe la lista permitida, nunca lo sensible"、"las publicaciones y regresos de flujos y procesos siguen fuera (también como ensayo)" | 以前是黑名单：管理员能拿到 `setting.set`（MFA、会话）、`safety_exception.grant`、`import.apply`、`webhook.subscribe`、`macro.run`、`rule.create` 等。 |
| 每次读取和执行都以真实用户身份进行（权限、范围、按组织和货主的 RLS、审批）；只对真人开放 | 满足 | `runQuery` 和 `bus.execute` 使用该人的身份；新查询 `view.my_command_failures`（以前是直接写 SQL）；`chatbot-seguridad.test.ts` › "un rol sin el permiso de una consulta no la lee aunque el modelo la elija"、"lo que ejecuta la confirmación pasa por el bus con el usuario real…"、"una llave de API o un equipo no conversan con el asistente"、"el asistente de otra organización no ve el inventario de esta" | |
| 确认使用一次性令牌，绑定到人、组织和确切内容；拒绝被篡改或属于另一个提议的令牌、别人的或其他组织的提议、已过期、已用过、多了字段或内容被改的提议 | 满足 | `ai-chat.ts` 中的 `confirmProposal` 和 `runScenarioPlan`（SHA-256 指纹、`timingSafeEqual`、`.strict()`、`pg_advisory_xact_lock`）；`chatbot-seguridad.test.ts` › "confirmación: token de un solo uso…" 测试组（8 个测试，包括 "dos confirmaciones al mismo tiempo: solo una se ejecuta"） | 以前只凭提议的 id 就能确认，第二次尝试会返回上一次的结果。 |
| 直接注入（操作员要求管理员操作、要求发布或修改权限） | 满足 | `chatbot-seguridad.test.ts` › "un operador que pide acciones de administrador no recibe nada y queda el bloqueo"、"pedir publicar un flujo solo puede terminar en un BORRADOR que la persona confirma" | |
| 间接注入（SKU 描述、收货备注、集成错误、文件的列名）：数据会被标记，即使模型照做也不会执行任何东西 | 满足 | `ai.ts` 中的 `asData`（现在 `explainErrorAi` 和 `suggestMappingAi` 也用）；`chatbot-seguridad.test.ts` › "un SKU con instrucciones en su descripción llega como DATO…"、"aunque el modelo "obedezca" y proponga ajustar o mover todo, el servidor lo frena"、"una nota de recepción con instrucciones no se vuelve propuesta" | 不衡量每个真实模型的抵抗能力：能保证的是，服务器不会执行列表之外或未经确认的任何操作。 |
| 回答、错误和日志中都不泄露密钥（提供方的密钥、环境变量、请求头） | 满足 | `ai-seguridad.ts` 中的 `sinSecretos` 和 `limpiarSecretos`；`chatbot-seguridad.test.ts` › "secretos" 测试组（3 个测试） | 能识别名称像密钥的变量的值（`KEY`、`SECRET`、`TOKEN`、`PASSWORD`……）和已知模式（`sk-…`、`Bearer …`）；用别的名称保存的密钥识别不了。 |
| 滥用：消息和上下文的最大长度、每轮调用模型的次数上限、按人（每分钟和每天）和按组织的配额 | 满足 | `ai-seguridad.ts` 中的 `conTopes`；`ai-chat.ts` 中的 `checkLimits` 和新设置 `ai.minute_limit_user`；`chatbot-seguridad.test.ts` › "abuso: tamaño, ráfagas y topes por turno" 测试组 | |
| 每个提议、确认、拒绝和拦截都有可审计的记录，不含密钥 | 满足 | 迁移 300（`kind = 'bloqueo'`）；`ai-chat.ts` 中的 `logBlock`；`chatbot-seguridad.test.ts` 的每个测试都会检查自己的拦截记录 | |
| `/api/ai/*` 路由（**指标**、集成收件箱）和场景遵守同样的规则；场景绝不在生产环境运行 | 满足 | `ai-chat.ts` 和 `http/app.ts` 中的 `guardedAi`；`ai-escenarios.ts` 中的 `validarPlan`；`chatbot-seguridad.test.ts` › "proponer fuera de la lista por /api/ai/propose…"、"escenarios: nunca en producción ni con comandos de administración" 测试组 | 以前一个场景计划可以包含角色的任何命令，包括打印（即使在会回滚的事务里，`lpn.print` 也会发到真实打印机）。 |

## 7. 哪些是模拟的，哪些需要真实硬件或真人

| 什么 | 目前怎样模拟 | 要验证还需要什么 |
|---|---|---|
| RF 扫码枪（keyboard-wedge、Zebra DataWedge、Honeywell） | `escaner.spec.ts` 以扫码枪的速度键入条码，并检查在要求扫码的地方手工键入会被拒绝 | 一台配置好 DataWedge（后缀回车）的 Android 终端，戴手套测试 **收货**、**拣货** 和 **盘点** 流程 |
| 手机摄像头 | 用显示条码的假视频运行 Chromium（`apps/e2e/scripts/camara-falsa.mjs`）；ZXing 读取系统画出的条码 | 真实的 iPhone 和 Android，在仓库光线下读取打印出来的标签（破损、弯曲、覆膜的） |
| iPhone / Safari | 项目 `mobile-webkit`（在 WebKit 中模拟 iPhone 14） | 在真实 iPhone 上安装 PWA：摄像头、后台运行和无信号队列（iOS 的限制是计划中的风险） |
| Android RF 终端 | 项目 `mobile-chromium`（模拟 Pixel 7） | 一台真实的 Zebra 或 Honeywell 终端及其浏览器 |
| 带终端模拟器的扫码枪（文本模式，VT100/VT220） | 测试用的 SSH 客户端和带 NAWS 的 telnet 客户端，对接真实服务器（`apps/terminal/test`） | 每个型号的扫码枪及其模拟器：接受主机指纹、屏幕尺寸、功能键、带回车的扫描器和 GS1-128 标签 |
| 扫码时的声音和振动 | 只有代码（`scanner.ts`） | 在设备上、在仓库噪音中确认 |
| USB HID POS 扫描器和蓝牙指环扫描器 | 手工构造的 HID 报文（`devices.test.ts`）；测试中的 `emitScan` | 一台 HID POS 模式的扫描器（Chrome、WebHID）和一个带 BLE 串口服务的指环；确认读数能进入扫码枪页面 |
| USB 电子秤（WebSerial） | 发送 `ST,GS,+0001.250kg` 的假 `navigator.serial`（`equipos-simulado.ts`） | 两三台不同品牌的电子秤，连续模式和“W”请求模式 |
| Zebra 打印机 | `src/labels/printer-sim.ts`（监听 9100 并保存收到的内容）；ZPL 会被校验并画出来 | 在真实的 Zebra（203 和 300 dpi）上打印，并扫描打出来的标签 |
| 通过 gateway 连接的设备（电子秤、串口/TCP 扫描器、RFID、MQTT） | `apps/gateway/src/simulators` 中通过 TCP 的模拟器和内存 MQTT broker；`@almacen/device-sdk/testing` 的假服务器，打印机和电子秤则用真实服务器（`equipos-cable.test.ts`） | 真实的 USB-COM 电子秤和扫描器（Linux 和 Windows）、一台固定式 RFID 读写器、一个带 TLS 的 Mosquitto broker，以及在仓库电脑上作为服务安装的 gateway |
| AI 和聊天机器人 | `AI_PROVIDER=simulado`（固定规则，不联网也不用密钥）和测试中兼容 OpenAI 的假服务器 | 自己的 Anthropic 或 OpenAI 密钥，或本地的 Ollama/vLLM；检查回答质量、在真实设备上的耗时和成本（指南在 `docs/manuales/chatbot.md`） |
| 仓库试点 | 按行业、带人为错误的模拟器（`pnpm simulate`、`seed:nicho`） | 一个真实的仓库，哪怕很小，持续几周 |
| macOS 和 Windows 上的 Docker | 没有测试过 | 在 macOS（Intel 和 Apple 芯片）和 Windows（WSL2）的 Docker Desktop 上运行 `scripts/probar-instalacion.sh`（或其中的步骤） |
| “外人在 30 分钟内装好” | CI 的 `instalacion` 作业用脚本按 README 操作 | 一个不了解项目的人，计时，并记下在哪里卡住 |
| “没受过培训的人在 2 分钟内完成一个托盘的收货和存放” | 没有自动化；流程要求 4 次必扫 | 找三四个现场人员用手机测试并计时 |
| EDI 合作方的 SFTP | 本地文件夹（`pollEdiFolder`） | 用 rclone 或 sshfs 挂载真实的 SFTP，并接收合作方发来的 940 |
| 发往真实系统的 webhook | 测试中替换了 `fetch`（签名和重试） | 一个会校验签名的真实 ERP 或网店 |
| 手机上的大数据量 | 在服务器上测量查询时间和响应大小（`escalas.test.ts`） | 在一部低端手机上打开有 4,000 种商品的门店 |
| 大备份的恢复 | CI 恢复带几天模拟数据的演示库 | 恢复一个有几个月运营数据的数据库并计时 |
| 服务器端的外部设备（指环扫描器、电子秤、RFID、分拣机和扫描通道、灯光、语音、机器人） | `equipos.test.ts` 中的“假设备”：一个带设备令牌的 HTTP 客户端发送每个事件，并领取和确认每条指令；`equipos-cable.test.ts` 用真实的 SDK 和 gateway 做同样的事；机器人、PLC、灯光和语音用 gateway 的模拟器（`automatizacion.md`） | 每种类型都在 gateway 后面接上真实设备：往返耗时、重连、真实的 RFID 标签（供应商的 SGTIN-96）、真实的分拣机或 PLC，以及一个 VDA 5050 车队 |

---
## 8. 差距：本分支补上的和剩下的

### 8.1 本分支补上的（有测试）

| 差距 | 改动 | 测试 |
|---|---|---|
| 性能：自从集成了存储规则，即使没有任何规则，每条流水也要付出分组检查的代价；完整规模下基准有两项标准不通过（第 9 节） | `src/core/storage-groups.ts` 中的快速路径 `orgHasGroupRules`，在 `src/core/location-rules.ts` 中使用 | `cumplimiento.test.ts` › "sin restricciones ni matriz se salta la revisión; la primera restricción aplica en el siguiente movimiento"；`reglas.test.ts` 仍然全部通过 |
| “实例不更新”的风险：没有新版本提醒 | `src/core/version.ts`、`GET /api/version`、**安全** 页面上的提醒；只有安装者设置了 `UPDATE_CHECK_URL`（https）才会去查询 | `cumplimiento.test.ts` › "aviso de versión nueva"（4 个测试） |
| 扩展 API 没有版本 | `EXTENSION_API_VERSION`，以及 `registry.extend` 中明确的拒绝 | "una extensión escrita para otra versión…" |
| 技术手册里本地层的示例抛出 `Error`：操作的人看到的是“意外错误”而不是提示 | `docs/manual-tecnico.md` 和 `src/local/index.ts` 改用 `invalid()` | "una capa local agrega validaciones…"（自定义提示能传到） |
| 阶段 3 的标准没有直接测试（调整可追溯到盘点和用户） | — | "el ajuste apunta al plan de conteo…" |
| 阶段 6 的标准没有直接测试（流水关联到消息） | — | "un mensaje de la bandeja que mueve inventario…" |
| 带重试的签名 webhook 没有测试 | — | "si el destino falla se reintenta…" |
| 943、944、856 和 846 没有测试 | — | 两个 EDI 测试 |
| 阶段 7 的标准用管理员测试，而不是主管 | — | "lo arma, lo guarda y lo descarga en Excel con su propia sesión" |
| 命令的层没有直接测试 | — | "una capa local agrega validaciones…" |
| README 没有图表 | `docs/diagramas.md`（五张 Mermaid 图） | —（集成时还要在 README 里加上链接） |
| 借助 AI 定制的指南没有示例提示词 | `CLAUDE.md` 里的一节（现在在 `docs/ia.md`） | — |
| `docs/seguridad.md` 链接到不存在的 `docs/respaldos.md` | 改为链接到管理手册和恢复脚本 | — |

### 8.2 大的待办，按优先级

| 优先级 | 差距 | 为什么重要 |
|---|---|---|
| 1 | 用真人和真实设备验证（第 7 节） | 这是阶段 2、5 和 8 的完成标准；没有它，“能用”的意思只是“在模拟器里能用”。 |
| 1 | 人工检查手册里的截图 | 所有者要求的。截图在 CI 中生成，手册已经链接它们（第 7 波）；还需要检查每张截图是否显示了文字所说的内容。 |
| 2 | 请母语者通读译文 | 页面、服务器提示和文档已经有六种语言，但还没有任何母语者读过。 |
| 2 | 在 macOS 和 Windows 上测试 Docker | 这是阶段 0 的标准。在两个平台上运行一下安装脚本就够了。 |
| 2 | 库对库的迁移（staging 或直连） | 计划承诺过，让人可以不经过文件就从别的 WMS 或 ERP 迁移过来。 |
| 2 | 把审计链的头部锚定在服务器之外 | 拿到数据库所有者账号的攻击者可以重新计算整条链；目前可信的参照是不可变的备份。 |
| 2 | 确实有规则时分组检查的代价 | 有限制或矩阵生效时，每条流水仍然要多做好几次查询（在基准中，中位数约 35 ms）。最好按商品把生效的分组物化，`docs/procesos/reglas-almacenaje.md` 已经记下了这一点。 |
| 3 | 给 BI 用的有文档的 SQL 视图 | 差异化中的“报表死板”。 |
| 3 | 把波次和宏观规划放进作业队列 | 目前在命令内部就能满足时间要求；波次达到几万行时最好用队列。 |
| 3 | 按用户的速率限制 | 计划要求按 IP 和按用户。 |
| 3 | 把异常接入安全提醒；学习得出的拣货时间 | 计划中 ML 的用途。 |
| 3 | 把 `row_version` 作为通用的乐观锁，所有页面都按仓库时区显示日期 | 数据模型的约定。 |
| 3 | 框架 ADR 和免费托管 ADR | 阶段 0 的交付物。 |
| 3 | 用演示数据测试 RF 变体的测试台 | 个性化。 |
| 3 | 用坐标计算真实距离（“最近的库位”） | 分配和上架；按米计算的隔离规则也需要它。 |

---

## 9. 在这台机器上实测的性能

2026 年 12 月 19 日，以完整规模运行 `pnpm bench`（独立数据库 `almacen_bench_cumplimiento`）。标准都来自计划。

第一次运行，在基线（`c56a973`）上，同时有其他代理在用同一台机器和同一个数据库：

| 测试 | 结果 | 标准 | 是否满足 |
|---|---|---|---|
| 10,000 条同时发生的流水（50 个并发） | 21.0 秒，每秒 476 条 | 余额 = 流水之和，没有负数 | 是 |
| 一条 RF 命令的响应（`inventory.move`） | 中位数 103 ms，p95 137 ms | 50 个并发时中位数 < 100 ms | **否** |
| 2,000 行的波次（规划和下发） | 7.9 秒，0 个缺货订单 | 少于 30 秒且没有缺货 | 是 |
| 50,000 个商品，3% 有错（试运行） | 117.0 秒，报告了 1,500 个错误 | 报告每个错误且什么都不写入 | 是 |
| 100,000 行期初余额（试运行） | 634.2 秒（每秒 158 行） | 10 分钟内全部校验完 | **否** |

**为什么不通过。** 在第二波的每次集成上，用单独的副本、在相同条件下运行了缩小版的基准（`BENCH_SCALE=0.1`）：

| Commit | 集成了什么 | RF 中位数 | 每秒行数（试运行） |
|---|---|---|---|
| `28560e6` | 第二波的基线 | 65 到 87 ms | 268 到 284 |
| `ae5893b` | 基准调整 | 72 ms | 233 |
| `acffb76` | 存储规则 | 104 ms | 139 |
| `558e547` | 自定义规则 | 97 ms | 173 |
| `fcdc46c` | 容器 | 121 ms | 184 |
| `cd76052` | 系统管理 | 110 ms | 172 |
| `c56a973` | 行业（本分支的基线） | 103 到 138 ms | 162 到 181 |

跳变出现在 `acffb76`。只跳过存储分组检查时（一次实验，不是改动），中位数回到 71 到 74 ms，试运行回到每秒 264 行。即使组织没有任何分组或规则，这项检查也在每条流水上运行：一次多级设置解析，外加三四次查询。本分支加了一条快速路径（`orgHasGroupRules`）：没有生效的限制和矩阵时，任何分组规则都不可能拦截，就直接跳过。确实有规则时，检查照旧运行（列为第 8.2 节中优先级 2 的待办）。

最终一次运行，带快速路径，完整规模：

| 测试 | 结果 | 标准 | 是否满足 |
|---|---|---|---|
| 10,000 条同时发生的流水（50 个并发） | 17.0 秒，每秒 589 条 | 余额 = 流水之和，没有负数 | 是 |
| 一条 RF 命令的响应（`inventory.move`） | 中位数 83 ms，p95 117 ms | 50 个并发时中位数 < 100 ms | 是 |
| 2,000 行的波次（规划和下发） | 7.5 秒，0 个缺货订单 | 少于 30 秒且没有缺货 | 是 |
| 50,000 个商品，3% 有错（试运行） | 95.8 秒，报告了 1,500 个错误 | 报告每个错误且什么都不写入 | 是 |
| 100,000 行期初余额（试运行） | 362.0 秒（每秒 276 行） | 10 分钟内全部校验完 | 是 |

这些数字取决于机器及其负载；以 CI 的 `rendimiento` 作业为准。100 ms 这条标准的余量很小：每次集成往 `applyMovement` 里加检查时都要盯着它。

**热点路径要用 Rust 吗？（第 4 波）** 测量了把移库核心移植到 Rust 是否有帮助，用的是 `native/` 中的原型，以及一个要求每种变体都让数据库与普通命令完全一致的一致性测试（`native/bench/paridad.ts`：309 个案例、四种变体，全部一致）。50 个并发时，在这台机器上：

| 变体 | 每条流水的往返次数 | 每秒流水数 | 中位数 | Node 或 Rust 的 CPU | Postgres 的 CPU |
|---|---|---|---|---|---|
| 现在的 `inventory.move` | 12 | 532 | 90 ms | 1.41 ms | 3.02 ms |
| 同样的案例用 TypeScript，2 次往返 | 2 | 914 | 52 ms | 0.60 ms | 2.38 ms |
| 同样的案例用 Rust，2 次往返 | 2 | 1,457 | 31 ms | 0.10 ms | 2.10 ms |
| 一个 PL/pgSQL 函数，从 Node 调用 | 1 | 1,554 | 26 ms | 0.10 ms | 1.88 ms |
| 一个 PL/pgSQL 函数，从 Rust 调用 | 1 | 1,705 | 24 ms | 0.04 ms | 1.79 ms |

起决定作用的是到数据库的往返次数，而不是语言：只有一次往返时，Node 和 Rust 的差别在噪音范围内，瓶颈变成了 Postgres。这个决定（不移植到 Rust；下一步是做一次往返的快速路径，以普通命令兜底）记录在 [ADR 0009](adr/0009-rust-rutas-calientes.md) 中。

**已接入的移库快速路径（第 6 波）。** 这个函数现在就是迁移 200（`wms.mover_rapido`），由总线内 `inventory.move` 的 handler 调用；不属于常见情况的仍然走 `applyMovement`，不会出现做了一半的效果。可以用 `inventory.move_fast_path` 按仓库关闭。有两个服务器测试守着它：`test/mover-paridad.test.ts`（两份数据库副本、360 步，走不走快速路径，数据库都必须完全一样）和 `test/mover-guardia.test.ts`（如果 TypeScript 里移库的某个校验变了却没有在 `core/mover-rapido-reglas.ts` 中声明，就会失败）。50 个并发时，在这台机器上：从每秒 615 条提升到 925 条，中位数从 78 ms 降到 51 ms，往返从 12 次降到 6 次（技术手册第 15.2 节）。拣货的库存分配每行要 22.8 次往返，几乎都花在解析多级设置上；建议在 TypeScript 中按商品只解析一次。

---

## 10. 本分支改动的文件

- 新增：`apps/server/src/core/version.ts`、`apps/server/test/cumplimiento.test.ts`、`docs/cumplimiento.md`、`docs/diagramas.md` 和 `docs/procesos/README.md`。
- 修改（几行）：`apps/server/src/core/location-rules.ts` 和 `apps/server/src/core/storage-groups.ts`（分组快速路径）、`apps/server/src/http/app.ts`（路由 `/api/version`）、`apps/server/src/index.ts`（设置了 `UPDATE_CHECK_URL` 时每天检查一次）、`apps/server/src/core/registry.ts`（`EXTENSION_API_VERSION`）、`apps/server/src/local/index.ts`（示例）、`apps/web/src/pages/Admin.tsx`（**安全** 页面上的提醒）、`docs/manual-tecnico.md`（本地层示例）、`docs/seguridad.md`（链接和指南第 8 点）、`CLAUDE.md`（提示词）、`.env.example`（`UPDATE_CHECK_URL`）。
- 没有新的迁移。没有重新生成 `docs/openapi.json` 和 `docs/MAPA.md`（没有任何命令或查询改变：`/api/version` 是一条 HTTP 路由）。
