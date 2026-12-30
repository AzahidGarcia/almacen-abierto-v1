<!-- fuente: docs/manuales/tecnico/estandar.md b8394679bb68 -->
# 技术手册 · almacen-abierto（标准版）

[Español](../../../manuales/tecnico/estandar.md) · [English](../../../en/manuales/tecnico/estandar.md) · **简体中文** · [日本語](../../../ja/manuales/tecnico/estandar.md) · [Português](../../../pt-BR/manuales/tecnico/estandar.md) · [Deutsch](../../../de/manuales/tecnico/estandar.md)

## 一屏速览

- **这是什么：** almacen-abierto 的内部结构，以及怎样加东西而不把它弄坏：命令总线、事务、审计、数据、多级设置、规则、集成、Web 应用、测试、CI 和配方。
- **两句话说清：** 每一次写入都是一条已注册的命令，由 `apps/server/src/core/bus.ts` 在一个事务里执行（权限、幂等、审批、链式审计、outbox）；库存只能通过 `applyMovement()` 改变，什么都不删除。
- **赶时间写代码：** 看 [AGENTS.md](../../../../AGENTS.md)（规则，以及该去改哪个文件）和每个包的 README；这里讲的是原因和细节。用下面的快速路线。

写给安装、维护或改造 almacen-abierto 的人。这里说明它的内部结构、为什么这样设计，
以及怎样加东西而不破坏已经能用的部分。这里引用的一切都存在于本仓库的代码中；
如果有变动，以文中点名的文件为准。

这是标准手册。另有三本行业版技术手册，展示代码和配置怎样适配一个具体的仓库：
[医药](farmacia.md)、[冷链](frio.md) 和 [时尚与电商](moda.md)。
用户手册和管理手册在
[docs/manuales/usuario](../usuario/estandar.md) 和 [docs/manuales/administracion](../administracion/estandar.md)；
完整的文档索引在 [docs/README.md](../../../README.md)。

## 快速路线：从哪里开始？

| 我想…… | 看 |
|---|---|
| 十分钟内理解整个系统 | [1. 架构](#1-一页看懂架构) 和 [3. 命令总线](#3-命令总线) |
| 在生产环境安装和运维 | [README，安装](../../../../README.zh-CN.md#无需编程即可安装docker-compose) 和 [OPERACION.md](../../../OPERACION.md) |
| 加一条命令、一个页面或一条规则 | [17. 配方](#17-配方怎样加东西) |
| 加一个出厂自带的 RF 流程 | [17.2 一个 RF 流程](#172-一个-rf-流程)（`apps/server/src/modules/ui.ts` 里的 `BASE_FLOWS`） |
| 跑测试 | [14. 测试](#14-测试) 和 [apps/server/README.md](../../../../apps/server/README.md#pruebas) |
| 理解终端模式（通过 SSH 的 VT100/VT220 扫码枪） | [13.10 终端模式](#1310-终端模式不用浏览器的-vt100vt220-扫码枪) 和 [apps/terminal](../../../../apps/terminal/README.md) |
| 不写代码调整一条规则 | [7. 多级设置](#7-多级设置) 和 [8. 自定义规则](#8-自定义规则引擎) |
| 了解系统怎样避免又重又高的东西放在高处（按库位的安全规范） | [6.5 按库位的安全规范](#65-按库位的安全规范) |
| 修改扫码枪流程，或在页面上把命令串起来 | [13.8 流程设计器](#138-流程设计器格式校验和版本) |
| 对接 ERP 或 EDI 合作方 | [11. 集成](#11-集成) 和 [docs/integraciones.md](../../../integraciones.md) |
| 连接扫描器、打印机、电子秤、RFID、分拣机、语音、灯光或机器人 | [11.1 外部设备](#111-外部设备扫描器打印机电子秤rfid输送线语音灯光和机器人) |
| 连接打印机、扫描器、电子秤、RFID 或 MQTT（网关和 SDK） | [设备手册](../../../manuales/equipos/README.md) |
| 查看哪里出错、按追踪号追查、日志和指标 | [16.2 可观测性](#162-可观测性) |
| 知道某样东西为什么这样做 | [docs/DECISIONES.md](../../../DECISIONES.md) 和 [docs/adr](../../../adr/) |
| 让 AI 帮忙改 | [19. 借助 AI 改造](#19-借助-ai-改造) 和 [AGENTS.md](../../../../AGENTS.md) |

---

## 1. 一页看懂架构

almacen-abierto 是一个用 TypeScript（Node 22）写的**模块化单体**，跑在
**Postgres 16** 上。一个进程同时提供 API、Web 应用和后台任务。
Postgres 是唯一必需的基础设施：它保存数据、任务队列和待发布的事件（outbox）。
这个决定及其后果写在 [ADR 0001](../../../adr/0001-monolito-modular-postgres.md) 里。

```mermaid
flowchart LR
  subgraph Clientes["客户端"]
    RF[RF 扫码枪或手机<br/>带离线队列的 PWA]
    WEB[电脑和平板<br/>PWA]
    ERP[ERP、网店、<br/>EDI 合作方]
    IA[AI 助手<br/>可选]
  end
  subgraph Servidor["Node 22 进程（apps/server）"]
    HTTP[Hono API<br/>/api/commands, /api/queries]
    BUS[命令总线<br/>core/bus.ts]
    REG[注册表<br/>core/registry.ts<br/>core、plugin、local 三层]
    INV[applyMovement<br/>core/inventory.ts]
    REGLAS[自定义规则<br/>core/custom-rules.ts]
    W[Worker<br/>worker.ts]
  end
  subgraph PG["Postgres 16（wms 模式）"]
    T[(带 RLS 的表<br/>没有 DELETE)]
    MOV[(inventory_movement<br/>不可变)]
    AUD[(audit_log<br/>链式封存)]
    OB[(outbox_event)]
    JOB[(job)]
  end
  RF --> HTTP
  WEB --> HTTP
  ERP -->|带信封和签名的收件箱| HTTP
  IA -->|只提议，不写入| HTTP
  HTTP --> BUS --> REG --> INV
  REG --> REGLAS
  INV --> MOV
  BUS --> T
  BUS --> AUD
  BUS --> OB
  W --> OB
  W --> JOB
  W -->|签名的 webhook、EDI 945/856/944/846| ERP
  W -->|封存| AUD
```

支撑其余一切的几个核心思想：

1. **每一次写入都是一条命令**，有名字（`inventory.move`、
   `receipt.receive_line`），只在一个地方注册，页面、API、数据迁移、
   集成和 AI 都按这个名字调用它。
2. **一条命令就是一个事务。** 改动本身、它产生的库存流水、它的审计记录和事件，
   要么一起保存，要么什么都不留下。
3. **库存是一本账。** 余额永远不直接修改：它通过不可变的流水变化。
   更正也是一条流水，和原流水关联。
4. **什么都不删除。** 应用的数据库角色没有 `DELETE` 和 `TRUNCATE` 权限，
   每张表都有触发器拒绝删除。要么归档，要么冲回。
5. **企业想调整的东西是一项设置**，而不是写死的值：从最通用的层级（组织）
   一直配置到最具体的层级（这个仓库里的这个商品）。
6. **个性化不会弄坏流程。** `plugin` 层和 `local` 层可以增加校验或替换 handler，
   但不能关掉权限、范围、审批、幂等、审计，也不能关掉数据库的规则。

## 2. monorepo

pnpm 10，包含三个包和文档：

```
almacen-abierto/
├─ apps/server/                 API, bus, worker y CLI (Hono + postgres.js + zod 4)
│  ├─ src/core/                 bus, registro, permisos, configuración, inventario, auditoría, reglas
│  │   ├─ bus.ts                la única puerta para escribir
│  │   ├─ registry.ts           comandos, consultas y capas
│  │   ├─ inventory.ts          applyMovement: movimiento inmutable + saldo
│  │   ├─ location-rules.ts     reglas físicas de ubicación (temperatura, peligrosos, capacidad…)
│  │   ├─ putaway.ts            sugeridor de acomodo (+ putaway-rules.ts)
│  │   ├─ config.ts             configuración multinivel
│  │   ├─ custom-rules*.ts      motor de reglas propias, su lenguaje y plantillas
│  │   ├─ custom-fields.ts      campos personalizados por entidad
│  │   ├─ lpn.ts, pallet.ts     LPN anidados, SSCC, armado de tarimas
│  │   ├─ owner-scope.ts        alcance por dueño (3PL, plaza comercial)
│  │   └─ audit.ts              sellado y verificación de la cadena
│  ├─ src/modules/              un archivo por proceso: inbound, outbound, counts, loads, yard…
│  ├─ src/local/                personalizaciones de quien instala (capa local)
│  ├─ src/integrations/         mapeo declarativo, EDI X12, XLSX
│  ├─ src/labels/               ZPL, Code 128/GS1-128, simulador de impresora
│  ├─ src/db/migrations/        SQL en orden; nunca se edita una publicada
│  ├─ src/demo/                 demo de 5 almacenes, simulador, nichos y escalas
│  ├─ src/cli/                  create-org, check, bench, seed:*, docs
│  └─ test/                     vitest contra Postgres real
├─ apps/web/                    PWA (React 19 + Vite 6 + vite-plugin-pwa)
│  ├─ src/pages/                una página por pantalla
│  ├─ src/rf/                   motor de pantallas RF (RfRunner, ScanField)
│  ├─ src/lib/                  api, cola sin red, escáner, temas, i18n
│  └─ src/components/ui.tsx     PageHead, DataTable, Notice, Kpi…
├─ apps/e2e/                    Playwright: 5 combinaciones de navegador y pantalla + capturas
├─ apps/gateway/                gateway de equipos (adaptadores, cola en disco, --check, simuladores); ver docs/manuales/equipos
├─ apps/device-sdk/             SDK para conectar un equipo propio y servidor falso de pruebas (/testing)
├─ apps/terminal/               modo terminal: los flujos RF por SSH (telnet opcional) para pistolas VT100/VT220 (13.10)
├─ apps/desktop/                app de escritorio opcional (Tauri 2) que envuelve la PWA; no es paquete de pnpm
├─ native/                      prototipo medido de "mover" en Rust y en una función SQL (no lo usa el servidor)
├─ docker/, Dockerfile, docker-compose.yml
├─ scripts/                     probar-instalacion.sh, restaurar-respaldo.sh
└─ docs/                        manuales, procesos, ADR, MAPA.md y openapi.json generados
```

根目录命令（`package.json`）：`pnpm dev`、`build`、`typecheck`、`test`、
`lint`、`db:migrate`、`db:seed`、`simulate`、`org:create`、`docs:generate`、
`docs:check`、`bench`、`seed:escala`、`seed:productos`、`seed:nicho`。

服务器在生产环境的依赖：`hono`、`@hono/node-server`、
`postgres`、`zod`、`csv-parse`、`csv-stringify`、`fflate` 和
`@anthropic-ai/sdk`（只有用这个服务商开启 AI 时才会用到）。
版本都是精确版本，lockfile 用 `--frozen-lockfile` 安装。

## 3. 命令总线

### 3.1 对每条命令做什么

```mermaid
flowchart TD
  A(["CommandBus.execute"]) --> B["开启事务并设定 wms.org_id"]
  B --> C{"zod 校验输入通过吗？"}
  C -->|否| X1["400，指出出错的字段"]
  C -->|是| D{"用户在用且有权限吗？"}
  D -->|否| X2["403"]
  D -->|是| E{"幂等键已经用过吗？"}
  E -->|同一条命令| R1(["done，replayed: true"])
  E -->|另一条命令| X3["409 冲突"]
  E -->|新的| F{"在权限范围内吗？"}
  F -->|否| X2
  F -->|是| G{"是破坏性操作且超过<br/>时间窗口的上限？"}
  G -->|是| X4["另起事务冻结用户<br/>并发出安全提醒"]
  G -->|否| H{"needsApproval 给出理由了吗？"}
  H -->|是| P(["pending_approval：202"])
  H -->|否| I["带各层的 handler、<br/>applyMovement 和自定义规则"]
  I --> J{"失败了吗？"}
  J -->|是| X5["回滚，并在另一个事务里<br/>写 command_failure"]
  J -->|否| K["task.assign 和规则提示"]
  K --> L{"dryRun？"}
  L -->|是| DR(["回滚：dry_run"])
  L -->|否| OK(["提交：done"])
```

`core/bus.ts` 里的 `CommandBus.execute(actor, nombre, entrada, opciones)`，按以下顺序执行：

1. **开启事务**，并为 RLS 规则设定 `wms.org_id`。
2. **用命令的 zod 模式校验输入。** 错误信息是西班牙语
   （`z.config(z.locales.es())`），会指出哪个字段出错。
3. **检查执行人**：其用户没有被归档或冻结，并且拥有权限
   （`permission`，默认就是命令名）。
4. **在 `wms.command_log` 里登记幂等键。** 如果这条命令已经用过这个键，
   就直接返回原来的结果，不再执行（`replayed: true`）；如果是另一条命令用过，
   就返回冲突。
5. 如果命令声明了 **`scope`**，检查它涉及的仓库或货主在用户的权限范围内。
6. 如果是**破坏性操作**，统计该用户最近的破坏性操作次数；在
   `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` 内超过 `SECURITY_DESTRUCTIVE_MAX`，
   就在另一个事务里冻结该用户（或吊销 API 密钥），并发出安全提醒。
7. 如果命令有 **`needsApproval`** 并且返回了理由，就创建
   `wms.approval_request`，以 `pending_approval` 停下。
8. **运行带各层的 handler**（`Registry.runLayers`）。
9. 对这条命令创建的任务应用**任务分配规则**（`task.assign`），
   并把规则提示汇总到 `ruleWarnings`。
10. **关闭日志**并提交。如果有任何失败，全部撤销，失败记录写进
    `wms.command_failure`（在事务之外，以免丢失）。

可能的响应：

| `status` | 什么时候 | HTTP |
|---|---|---|
| `done` | 已执行（或用同一个键重复调用：`replayed: true`） | 200 |
| `dry_run` | 试运行：完整执行，最后撤销 | 200 |
| `pending_approval` | 需要另一个人批准 | 202 |

### 3.2 怎样声明一条命令

`core/registry.ts`，接口 `CommandDefinition`：

| 字段 | 用途 |
|---|---|
| `name` | `modulo.accion`。它是默认的权限名，也是路由 `POST /api/commands/<name>` |
| `description` | 通俗的说明。出现在 API、“命令”表单、MAPA.md 和 AI 的命令目录里 |
| `input` | zod 模式。用于校验、JSON Schema、自动生成的表单和数据迁移模板 |
| `permission` | 当权限名和命令名不同时使用（例如 `rule.create_from_template` 用的是 `rule.create`） |
| `scope(input, ctx)` | 返回它涉及的 `{ warehouseId, ownerId }`；总线检查用户的权限范围 |
| `needsApproval(input, ctx)` | 返回 `{ reason, impact, warehouseId }` 或 `null` |
| `destructive` | 计入突发冻结的统计；批准它要求批准人用 MFA 登录 |
| `importable` | `{ entity, order, label }`：出现在“数据迁移”里，带 Excel/CSV 模板和导入顺序 |
| `handler(ctx, input)` | 实际的工作，可用 `ctx.tx`、`ctx.audit`、`ctx.emit`、`ctx.call` |

上下文（`core/types.ts`，`CommandContext`）带有 `tx`（事务）、
`actor`、`orgId`、`commandLogId`、`dryRun`、`approvalId`、`importBatchId`、
`sourceMessageId`、`ruleData`（某条自定义规则要求的数据），以及三个函数：

- `ctx.audit(acción, entidad, id, antes, después)`：一行审计记录。
- `ctx.emit(tipo, datos)`：在同一个事务里把事件写进 outbox。
- `ctx.call(nombre, entrada)`：在同一个事务里调用另一条命令，
  它有自己的模式校验、权限和范围检查。

真实的例子，`modules/outbound.ts` 里的 `printer.register`：

```ts
r.command({
  name: 'printer.register',
  description: 'Registra una impresora de etiquetas en red (ZPL, puerto 9100).',
  input: z.object({ warehouseCode: code, code, name: z.string().min(1),
                    host: z.string().regex(/^[A-Za-z0-9.-]+$/),
                    port: z.number().int().min(1).max(65535).default(9100) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
    const [p] = await ctx.tx<{ id: string }[]>`INSERT INTO wms.printer (org_id, warehouse_id, code, name, host, port)
      VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${i.host}, ${i.port}) RETURNING id`;
    await ctx.audit('printer.register', 'printer', p!.id, null, i);
    return { id: p!.id };
  },
});
```

查询（`r.query`）是读取用的同一套东西：模式、权限和 handler，
用的是 `ctx.db`。它们在 `core/queries.ts` 里运行，那里会设定组织；
如果用户只能看某些货主，还会设定 `wms.owner_ids`（见 6.2）。

目前有 **270 条命令和 130 个查询**（26 条可能要求审批，16 条是破坏性的，
23 条可以通过文件导入）。完整清单（含权限和层）在
[docs/MAPA.md](../../../MAPA.md)，它由注册表生成。

### 3.3 层：core、plugin 和 local

```mermaid
flowchart LR
  A(["命令"]) --> B["模式、权限、范围、<br/>幂等、审批"]
  B --> C["前置层：plugin、local"]
  C --> D{"有哪一层替换<br/>handler 吗？"}
  D -->|有| E["该层的 handler"]
  D -->|没有| F["core 的 handler"]
  E --> G["后置层"]
  F --> G
  G --> H(["数据库规则和库存规则<br/>照样生效"])
```

核心命令可以在不改它所在文件的情况下扩展：

```ts
r.extend('inventory.adjust', {
  layer: 'local',
  async before(ctx, input) { /* validar o completar */ },
  async after(ctx, input, result) { /* reaccionar; puede devolver un resultado ampliado */ },
  async replace(ctx, input, original) { /* sustituir el handler; puede llamar a original */ },
});
```

- 顺序：先按层从低到高执行各个 `before`（`core` → `plugin` → `local`），
  然后执行最高一层的 `replace`（没有就执行原 handler），最后执行各个 `after`。
- `command_log.layer` 记录实际生效的层，所以在日志里能看出什么时候运行了个性化代码。
- 任何一层都不能跳过总线在 handler 之前做的事（模式、权限、范围、幂等、审批），
  也不能跳过数据库做的事（RLS、禁止删除、余额不能为负）。`applyMovement` 也一样：
  如果某个 `replace` 移动了库存，它照样要过同样的规则。
- 安装方的个性化放在 `src/local/index.ts`
  （`loadLocalModules()`）；这样升级核心时不会产生冲突。

自定义规则引擎用的也是这套机制：`modules/rules.ts`
把 `*.validate` 校验作为扩展挂到每个流程的命令上
（清单在 `core/custom-rules-schema.ts` 的 `PROCESS_COMMANDS` 里）。

## 4. 事务、幂等、试运行和审批

### 4.1 一条命令一个事务

`sql.begin` 把一切包起来。写数据的函数接收 `ctx.tx`，从不另开连接。
所以一张收货单在第三行失败时，前两行不会只做一半；
也永远不会为没有保存的东西发出事件。

有两个例外，都是有意为之：命令失败记录（`command_failure`）和突发冻结
写在另一个事务里，这样即使主事务撤销了，它们也会保留下来。

### 4.2 幂等

```mermaid
flowchart LR
  A(["扫码枪、集成或数据迁移<br/>用同一个键重发"]) --> B{"command_log 里有<br/>org 和 idempotency_key"}
  B -->|没有| C["执行并保存结果"]
  B -->|有，同一条命令| D(["返回原来的结果"])
  B -->|有，另一条命令| E(["409"])
```

每条命令都带一个键（请求头里的 `Idempotency-Key`，或请求体里的
`idempotencyKey`；如果没传，总线会生成一个）。`command_log` 表有
`UNIQUE (org_id, idempotency_key)`。正因为如此：

- RF 终端在响应丢失时可以重试而不会重复（离线队列保存同一个键，见 13.3）；
- 集成可以重发一条消息而不会建出两张订单；
- 数据迁移可以把同一批数据执行两次而不会重复插入行。

### 4.3 试运行（`dryRun`）

```mermaid
flowchart LR
  A(["dryRun: true"]) --> B["全部执行：校验、<br/>规则、流水"]
  B --> C["抛出 DryRunRollback"]
  C --> D(["返回 dry_run；<br/>什么都没写入"])
```

`dryRun: true` 会执行全部内容（校验、规则、流水），最后抛出
`DryRunRollback` 来撤销。波次预览、数据迁移的逐行校验、AI 助手提出建议时
以及 `rule.simulate` 都用它。试运行的键永远不会和真实的键冲突（`dry:<uuid>`）。

### 4.4 由另一个人审批

```mermaid
flowchart TD
  A(["命令"]) --> B{"needsApproval 给出理由，<br/>或某条自定义规则要求审批？"}
  B -->|都没有| Z(["执行"])
  B -->|needsApproval| C1["approval_request，然后停下：<br/>pending_approval"]
  B -->|自定义规则| C2["回滚这次尝试，在另一个<br/>事务里登记申请"]
  C1 --> D["approval.decide"]
  C2 --> D
  D --> E{"审批人就是申请人吗？"}
  E -->|是| X1["驳回：四眼原则"]
  E -->|否| F{"破坏性操作，且会话<br/>没有用 MFA？"}
  F -->|是| X2["驳回"]
  F -->|否| G{"批准吗？"}
  G -->|否| H(["驳回并写明原因"])
  G -->|是| I["带 approvalId 执行：<br/>其他校验再跑一遍"]
  I --> J{"状态变了，现在不通过了？"}
  J -->|是| X3(["按当前的原因失败"])
  J -->|否| Z
```

当命令的 `needsApproval` 返回理由时，它就要求审批：例如超过
`inventory.adjust_approval_threshold_units` 的调整、较大的盘点差异、
冲回一批数据迁移，或者启用一条会拦截操作的自定义规则。**自定义规则**也可以要求审批
（`require_approval`）：总线撤销当前事务，在一个新事务里登记申请。

- 申请保存命令、输入、理由和影响。
- `approval.decide` 批准或驳回。**申请人不能自己批准**（四眼原则），
  批准破坏性操作要求审批人用 MFA 登录。
- 批准时，命令就在那一刻带着 `approvalId` 执行，所以它的 `needsApproval`
  不会再把它拦下，但其他所有校验都会按那一刻的状态再跑一遍。

## 5. 链式审计

```mermaid
flowchart LR
  A(["已提交的命令"]) --> B["audit_log 和 command_log 里的行"]
  B --> C["Worker 每 3 秒：sealAudit"]
  C --> D["hash = sha256（上一个 hash<br/>加上按键排序的 JSON 行）"]
  D --> E["audit_chain_head"]
  E --> F["在页面、API 或<br/>pnpm check 里运行 verifyAudit"]
  F --> G{"链完整吗？"}
  G -->|是| H(["OK"])
  G -->|行被改过、有空号<br/>或缺行| I(["指出在哪里断的"])
```

每条命令都会在 `wms.audit_log` 里留下行（谁、做了什么、之前和之后），
并在 `command_log` 里留下一行。worker 每隔几秒封存一次审计
（`core/audit.ts` 里的 `sealAudit`）：`hash = sha256(hash anterior + contenido de
la fila en JSON con llaves ordenadas)`，即上一个 hash 加上按键排序的这一行 JSON。
`audit_chain_head` 保存最后的序号和 hash。

`verifyAudit` 遍历整条链，能发现被改过的行、序号中的空号，或者末尾缺少的行。
可以这样运行：

- 在“审计”页面，或调用 `POST /api/audit/verify`（权限 `audit.verify`）；
- 用 `pnpm --filter @almacen/server check`（镜像里用 `node dist/cli/check.js`），
  它还会检查余额和流水是否对得上，以及应用的数据库用户是否无法删除数据。

在数据库里，`audit_log` 的封存值只能写一次；`inventory_movement` 和
`command_failure` 拒绝 `UPDATE`。

## 6. 数据：隔离、不删除、流水和余额

### 6.1 一个模式，按组织隔离（RLS）

```mermaid
flowchart LR
  A(["带会话的请求"]) --> B["总线在事务里<br/>设定 wms.org_id"]
  B --> C["RLS 策略 org_isolation"]
  C --> D(["只有该组织的行"])
  C -.->|查询忘了过滤| D
  C -.->|没有组织的内部进程：<br/>启动或 worker| E(["能看到全部"])
```

所有表都在 `wms` 模式里，都有 `org_id`。迁移 `007_rls.sql` 为所有表开启
Row Level Security，并创建 `org_isolation`：只能看到和写入属于
`wms.current_org()` 的行，总线和查询在每个事务里用
`set_config('wms.org_id', …, true)` 设定它。即使代码里某个查询忘了过滤，
数据库也不会返回其他组织的行。没有组织的内部进程（启动、worker）能看到全部。
为什么用单一模式而不是每个客户一个数据库，见
[ADR 0008](../../../adr/0008-esquema-unico-con-rls.md)。

每张新表都照搬 `011_import_column_maps.sql` 的写法：

```sql
ALTER TABLE wms.mi_tabla ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.mi_tabla
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
```

### 6.2 按货主隔离（3PL 和购物中心）

`090_owner_rls.sql` 在带 `owner_id` 的表（商品、余额、流水、ASN、收货单、
订单、计费……）上加了**只对读取生效的 RESTRICTIVE 策略**。当用户只能看某些货主时，
`core/queries.ts` 设定 `wms.owner_ids`，由数据库过滤。命令不使用这条策略，
因为它们需要看到其他货主的实物，才能校验共用库位的容量和混放；
命令由 `core/owner-scope.ts` 在 `applyMovement` 里把关（谁都不能移动其权限范围之外的货主的库存，
一个商户的店铺也不会收到另一个商户的库存）。

### 6.3 什么都不删除

```mermaid
flowchart LR
  A(["DELETE 或 TRUNCATE"]) --> B{"谁在尝试？"}
  B -->|应用角色 wms_app| C(["42501：没有该权限"])
  B -->|模式的所有者| D["protect_table 的触发器"]
  D --> E(["被拒绝"])
  F(["要去掉某样东西"]) --> G["归档，或用一条<br/>反向流水冲回"]
```

- 数据库里有两个角色：模式的所有者（只做迁移，`MIGRATION_DATABASE_URL`）
  和 `wms_app`（应用，`DATABASE_URL`）。`db/migrate.ts` 在每次启动时给 `wms_app`
  授予 `SELECT, INSERT, UPDATE`，并**收回** `DELETE, TRUNCATE`。
- `SELECT wms.protect_table('wms.x'::regclass)` 装上触发器，
  连所有者执行 `DELETE` 和 `TRUNCATE` 也会被拒绝（要删除只能有意去掉这些触发器）。
- 把 `wms.forbid_update()` 作为 `BEFORE UPDATE` 触发器，可以让一张表不可变
  （流水、规则版本、列映射）。
- 代码里没有 `DELETE` 也没有 `TRUNCATE`：要么归档（`archived_at`），
  要么用状态取消，要么用一条流水冲回。

如果应用用一个能删除数据的用户或超级用户连接，`GET /api/doctor` 和 `check.js` 会发出提醒。

### 6.4 不可变的流水和余额

```mermaid
flowchart TD
  A(["applyMovement"]) --> B{"数量和管控都对吗？<br/>批次、序列号、同一仓库"}
  B -->|否| X1["清楚的错误信息"]
  B -->|是| C{"货主在权限范围内，<br/>库位没有封锁？"}
  C -->|否| X1
  C -->|是| D["来源：FOR UPDATE 并扣减"]
  D --> E{"可用数量够吗？"}
  E -->|不够| X2["冲突，给出确切的可用数量"]
  E -->|够| F["目的地：实物规则、<br/>自定义规则和 LPN"]
  F --> G{"通过吗？"}
  G -->|否| X3["拦截、要求审批或<br/>缺少数据"]
  G -->|是| H["目的地加上数量；序列号唯一"]
  H --> I(["不可变的流水和<br/>inventory.moved 事件"])
```

`core/inventory.ts` 里的 `applyMovement(ctx, mv)` 是改变
`wms.inventory_balance` 的唯一途径。它接收类型（`receive`、`putaway`、`move`、`pick`、
`ship`、`adjust`、`correct`、`count`、`status`、`return`、`replenish`、
`kit_consume`、`kit_produce`、`dispose`、`rtv`……）、类别（`operational`、
`shrinkage`、`damage`、`found`、`human_error`、`count_variance`、`import`）、
商品、货主、批次、序列号、来源和目的地（库位、LPN、状态）以及数量。依次检查：

1. 数量大于零；有来源或目的地。
2. 按商品管控：按批次管理的商品必须有批次，按序列号管理的商品每个序列号只能是一件，
   批次必须属于这个商品。
3. 来源和目的地在同一个仓库（否则就是调拨）。
4. 货主在权限范围内，并且目标库位接受这个货主。
5. 库位封锁（入、出、因全盘而冻结）。
6. 称重商品在公差范围内；收货时满足最短剩余效期。
7. 来源：锁住余额行（`FOR UPDATE`）并扣减；如果可用数量（`qty - allocated_qty`）不够，
   就返回冲突并给出确切的可用数量。
8. 目的地：先过 `core/location-rules.ts` 的实物规则（温度、危险品与隔离存放、
   管控品、商品和批次混放、按件数/体积/重量的容量、货架承重），
   再过 `core/location-safety.ts` 的**安全规范**（6.5 节），然后是**自定义规则**
   （`location.validate`）；如果是放进一个 LPN，还要过 `core/lpn.ts`。
   如果某条规则拒绝，由 `settleDestinationViolation`（`core/safety-exceptions.ts`）
   决定：使用一项已授权的例外，或者抛出错误并附上建议库位。
9. 在目的地加上数量（`ON CONFLICT … DO UPDATE`），并检查一个序列号在仓库里只出现一次。
10. 插入不可变的流水（带上导致它的命令、数据迁移批次和来源消息），并发出 `inventory.moved`。

余额可以由流水累加解释；`check.js` 用一个 `FULL JOIN` 比对账本和余额来验证这一点。
订单的预留（`allocated_qty`）用 `reserve()`/`release()` 和一条带条件的 `UPDATE`，
所以两个拣货员永远不会拿走同一件货。

人为错误的更正是 `movement.correct`：一条和原流水关联（`corrects_movement_id`）的
反向流水，类别为 `human_error`。这样一次录入错误不会在指标里变成缺货。

### 6.5 按库位的安全规范

它们回答的是“什么能防止重的或高的东西放到不该放的地方？”。
分布在三个文件和一个迁移里：

| 部分 | 做什么 |
|---|---|
| `core/location-safety.ts` | 设置项、纯函数（`levelNumber`、`handlingUnit`、`fitsInSpace`、`weightTier`、`bayLimitKg`、`baseHeightCm`）和 `safetyViolation`，后者返回第一条被违反的规范：先查实物限制，再查政策性规范。 |
| `core/location-rules.ts` | `destinationViolation` 在容量和货架承重之后调用 `safetyViolation`，只针对存储类角色的库位。`rackLoadViolation` 使用每层的铭牌承重（`level_loads_kg`），取货格和框架中较小的那个。新选项：`skipRules`、`movementType`、`onWarning`、`inTransit`。 |
| `core/safety-exceptions.ts` | `settleDestinationViolation`：查找一项有效的例外（`FOR UPDATE`），跳过那条规范后再把一切检查一遍；如果通过，就记一次使用并审计（`safety_exception.used`）。如果不通过，就用 `suggestPutaway`（排除这个库位）拼出提示信息，并说明能否申请例外。 |
| `modules/location-safety.ts` | `rack.set_load_data`、`safety_exception.grant`、`safety_exception.revoke`、`view.safety_exceptions`、`view.location_safety`。 |
| 迁移 280 | 货架铭牌（`level_loads_kg`、`frame_load_kg`、`manufacturer`、`plate_reference`）、`wms.location_safety_exception` 表（RLS、禁止删除、使用次数和到期时间）、索引 `task_open_to_location`，以及更新后的移库快速路径。 |

```mermaid
flowchart TD
  A(["applyMovement：目的地"]) --> B["destinationViolation<br/>容量和货架承重"]
  B --> C["safetyViolation<br/>放得下、设备、重物、堆码、数据"]
  C --> D{"被拒绝？"}
  D -->|否| E["自定义规则和 LPN"]
  D -->|是| F["settleDestinationViolation"]
  F --> G{"是政策性规范，<br/>且有有效例外？"}
  G -->|是| H["skipRules，再检查一遍；<br/>记一次使用并审计"]
  H --> D
  G -->|否| I["conflict 409，带 rule、overridable、<br/>physicalLimit 和 alternative"]
```

要遵守的规则：

- **实物限制没有例外**：`capacity_*`、`rack_level_load`、
  `rack_bay_load`、`fit_dimensions` 和 `unit_weight_height`（清单
  `PHYSICAL_RULES`）。例外表有一个 `CHECK`，只允许四条政策性规范（`OVERRIDABLE_RULES`），
  所以就算手写 SQL 也无法为实物限制授权例外。
- **上架永远不用例外**，并且会把在途的货算进去
  （`inTransit`：发往该库位的未完成 `putaway`、`replenish` 和 `move` 任务，
  货架承重也一样计算）。这样就不会把同一个承重空位建议两次。
- **盘点和更正**（`count`、`correct`、`void`）记录的是已经在那里的东西：
  新规范对它们只提示。
- **提示**：`warn` 模式下缺少的数据和例外的使用，会出现在响应的 `ruleWarnings` 里
  （`core/custom-rules.ts` 的 `pushWarning`）。建议器不传 `onWarning`，
  所以不会让候选库位的提示塞满响应。
- **错误**是 `conflict`，带 `details = { rule, locationId, overridable,
  physicalLimit, alternative }`；扫码枪和 API 不用解析文字就能显示替代方案。
- **移库快速路径**（15.2 节）：迁移 280 会把以下库位都送回普通路径：有任何尺寸数据的、
  属于货架的（无论有没有铭牌），或者所在组织配置了 `SAFETY_SETTING_KEYS` 中任意一项的。
  所以这些设置出厂时必须是“不检查”（或者只在快速路径本来就会转到普通路径的地方提示）；
  `normas-seguridad.test.ts` 会验证这一点。
  如果你新增一个可能在任意库位拒绝的设置，要把它加进
  `SAFETY_SETTING_KEYS`，并在一个新迁移里加进 `wms.mover_rapido_hechos`。

- **开销**：只有当库位有某项实物数据（尺寸、货架、高度、最大重量），
  或者组织配置了某条规范（`orgHasSafetySettings`，这个查询和同一次往返里的其他查询一起发出）时，
  `destinationViolation` 才会运行这些规范。用
  `pnpm bench -- --rf`（`BENCH_SCALE=0.1`，同一台机器，前后连续测）测得：
  上架、补货和整托移库各多一个查询，往返次数不变（14、14 和 17）；
  收货多两个查询（39 → 41），往返仍是 25 次。延迟在机器的噪声范围内，
  当时那台机器是共用的。
- **开启规范后的开销**（和演示数据一样，`pnpm db:seed`）：
  只要配置一条规范，移库就会离开快速路径。用同样的方式测量（`BENCH_SCALE=0.1`，共用机器），
  在 bench 的组织里手动设上演示数据的三项设置：`inventory.move` 从
  10 个查询、6 次往返变成 31 个和 16 次；50 个并发时 p50 从 37 到 49
  ms（两次不开规范的测量）变成 89 ms，p95 从 55 到 62 变成 120 ms；空载时
  仍是 3 到 5 ms。上架、补货和整托移库各多 3 个查询和 3 次往返
  （整托移库在 50 个并发时 p50 从 92 到 98 变成 112 ms）。
  除了整托移库以外都在预算内，而整托移库本来就已经接近 100 ms。
  CI 的 bench 不灌演示数据，所以它的数字不变。

新增一条规范：在 `safetyViolation` 里用一个自己的规则编码写出来，
把它放进 `PHYSICAL_RULES` 或 `OVERRIDABLE_RULES`（如果是政策性的，
还要在一个新迁移里把它加进表的 `CHECK`），在 `REGLAS_MOVER` 里声明这条规则，
更新 `FUNCIONES_VIGILADAS` 里的指纹，并在 `test/normas-seguridad.test.ts` 里加上它的测试，
在 `test/mover-paridad.test.ts` 里加一个步骤。给管理员的使用指南：标准管理手册，第 2.11 节。

## 7. 多级设置

```mermaid
flowchart LR
  A(["resolveSetting key, contexto"]) --> B["从最具体的层级<br/>往最通用的层级找"]
  B --> C{"这一层有值，<br/>而且这项设置允许这一层？"}
  C -->|否| B
  C -->|是| D(["value 和 source：<br/>值来自哪一层"])
  B -.->|都没有| E(["默认值"])
```

`core/config.ts`。每项设置用 `defineSetting` 声明，用
`resolveSetting(db, orgId, key, contexto)` 解析。有值的层级中**最具体的**那一层胜出：

```
artículo en ese almacén → artículo → clase del artículo (y sus clases padre)
→ familia (subfamilia → familia → departamento) → ubicación → tipo de ubicación
→ zona → dueño → almacén → organización → valor por defecto
```

（依次为：该仓库里的这个商品 → 商品 → 商品类别（及其上级类别）→ 品类（子品类 → 品类 → 部门）→ 库位 → 库位类型 → 库区 → 货主 → 仓库 → 组织 → 默认值。）

结果带有 `{ value, source: { scopeKind, scopeId } }`，这样页面就能显示
“FEFO，继承自类别 Lácteos”。一项设置只能在它的 `scopes` 里声明过的层级上设定
（品类在类别有效的地方有效，商品-仓库在商品和仓库都有效的地方有效）。`setting.set`
在保存前用设置自己的模式校验值。

共有 115 项设置。真实例子（`modules/inbound-core.ts`）：

```ts
export const TEMPERATURE_ACTION = defineSetting({
  key: 'inbound.temperature_out_of_range_action',
  label: 'Qué hacer con temperatura fuera de rango',
  description: 'reject = no se recibe (se rechaza en andén); quarantine = entra retenido para que calidad dictamine.',
  default: 'reject' as 'reject' | 'quarantine',
  schema: z.enum(['reject', 'quarantine']),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});
```

有了它，演示数据里的冷库就能拒收温热的乳制品、冻结温热的冷冻品，
而不需要改一行代码：只要在类别层级上设两次 `setting.set`（见[冷链手册](frio.md)）。

## 8. 自定义规则引擎

用于仓库需要、但又不是一项设置的东西（“化学品不能放在食品上面”、“客户 X 要求 60 天效期”、
“管控药品由药品质量负责人拣货”）。代码在 `core/custom-rules.ts`、
`core/custom-rules-schema.ts`（语言）和 `core/custom-rule-templates.ts`
（模板）；命令在 `modules/rules.ts`；页面是**自定义规则**。
给用户的分步说明在管理手册里；这里讲它怎样运作。

### 8.1 挂接点

| 挂接点 | 在哪里运行 | 接受的动作 |
|---|---|---|
| `location.validate` | `applyMovement`，在每条流水的目的地 | `block`、`require_approval`、`warn`、`require_field`、`allow` |
| `putaway.suggest` | 上架建议器（`core/putaway.ts`） | `prefer_locations`、`exclude_locations` |
| `allocation.order` | 订单库存分配（`outbound-core.ts`） | `rotation`（FIFO、FEFO、LIFO）、`min_days_left`、优先或排除库位 |
| `receive.validate`、`pick.validate`、`pack.validate`、`ship.validate`、`adjust.validate` | 各流程命令的 `before` 扩展 | 和 `location.validate` 一样 |
| `task.assign` | 每条命令结束时，作用于它创建的任务 | `set_priority`、`assign_role`、`assign_zone` |

### 8.2 规则语言

一条规则是一个 JSON，带 `when`（条件）和 `then`（动作）。
条件读取一个**封闭目录**里的字段（`FIELDS`：商品、批次、目标库位及其内容、
上下层、订单、任务、时间、人员），外加动态前缀（`item.attr.*`、`location.attr.*`、
`input.*`、`data.*`）。用 `all`、`any` 和 `not` 组合。例子来自
`test/reglas-propias.test.ts`：

```json
{
  "code": "DOBLE-ESC", "name": "Doble escaneo de cable", "hook": "adjust.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.sku", "op": "eq", "value": "CABLE" },
    "then": [{ "action": "require_field", "field": "data.segundo_escaneo",
               "label": "Segundo escaneo", "mustMatch": "item.codes" }]
  }
}
```

`validateDefinition` 在保存时拒绝：不存在的字段、不适用于该类型的运算符、
属于其他挂接点的动作，以及太大或嵌套太深的规则。没有表达式，也没有用户代码：只有比较。

### 8.3 生命周期和引擎的安全措施

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: 测试
  testing --> draft: 修改
  testing --> active: 启用，会拦截的需审批
  draft --> active: 启用，会拦截的需审批
  active --> paused: 暂停
  paused --> active: 恢复
  active --> archived: 归档
  paused --> archived: 归档
  active --> active: rule.update 或 rule.revert 生成新版本
```

- 状态：`draft` → `testing`（只提示“本来会拦截”，并记进日志）→ `active` →
  `paused` 或 `archived`。每次修改都在 `custom_rule_version` 里保存一个版本；
  `rule.revert` 一步回到之前的版本。
- 如果开启了 `rules.activation_requires_approval`（默认开启），
  启用一条会拦截的规则需要另一个人审批。
- `rule.simulate` 用手写的案例，或用最近的流水、命令、收货单、订单或任务来测试规则，
  什么都不写入。
- 显式优先级（1 最先；优先级相同时按编码排序）。`allow`
  会停止后面的规则；多个动作之间，最严格的胜出。
- 规则**只能增加限制**：它在核心校验之后运行。盘点、更正和作废
  （`UNBLOCKABLE_MOVEMENTS`）永远不会被拦截。
- 限制：每条规则 2,000 步，每个挂接点 `rules.eval_budget_ms`（300 ms）。
  规则出错时由 `onError` 决定：`ignore`（记录下来，继续执行）或
  `block`（停下并给出清楚的信息，错误码 `rule_error`）。
- `rules.enabled` 可以在紧急情况下关掉全部规则。
- 给集成用的稳定错误码：`rule_blocked`（409）、
  `rule_needs_data`（422，附上缺少的字段；带上 `ruleData` 重试即可）
  和 `rule_error`。

### 8.4 用代码写的规则

JSON 做不到的事（计数、求和、比较两个字段、读另一张表），用
`registerCodeRule({ code, name, hook, priority, onError, evaluate })`。
`evaluate` 接收 `{ get, orgId, hook, db }`，返回同一目录里的动作；
它受同样的保护。完整例子在 `src/local/ejemplo-regla.ts`（每个拣货位最多两个 SKU），
以及它的测试“ejemplo: máximo 2 artículos distintos por ubicación de surtido”。
配方见 [17.4](#174-一条用代码写的规则)。

## 9. LPN 和容器

```mermaid
flowchart TD
  A(["货物进入一个 LPN"]) --> B{"LPN 已关闭、已发运<br/>或已作废？"}
  B -->|是| X1["拒绝"]
  B -->|否| C{"允许混放商品、批次<br/>或货主吗？"}
  C -->|否| X2["拒绝，并指出禁止它的设置"]
  C -->|是| D{"LPN 仍然只在一个库位吗？"}
  D -->|否| X3["拒绝：延迟触发器"]
  D -->|是| E(["带这个 lpn_id 的余额"])
```

`core/lpn.ts`、`core/pallet.ts`、`modules/containers.ts`，迁移
`100_contenedores.sql`。

- **LPN** 是一个实物容器的标签：托盘、箱子、周转箱、笼车或集装箱。
  它可以放在另一个容器里（`parent_lpn_id`，按类型的 `nest_rank`：
  箱子 1 放在笼车 2 里，笼车放在托盘 3 里，托盘放在集装箱 4 里）。
- **LPN 明细**（商品、批次、序列号、效期、货主、数量）不是一张单独的表：
  它就是带这个 `lpn_id` 的余额。不存在两本需要对平的账。
- 一个 LPN 只在**一个库位**（对余额的延迟触发器，加上 `applyMovement` 里的即时检查）。
  已关闭、已发运或已作废的 LPN 不能再放货。
- 可调整的混放：`lpn.allow_mixed_items`、`lpn.allow_mixed_lots` 和货主混放，
  可按组织、仓库、货主、类别或商品设定。
- `wms.carton_type` 是容器类型目录，带内部尺寸、最大重量、皮重、最大装载高度，
  以及尺寸所依据的标准（GMA 托盘 48×40 in、欧标托盘 1200×800 mm……）。
- `core/pallet.ts` 计算 TI×HI（每层箱数和每托层数），以及装好的托盘的高度和重量；
  这些是用真实尺寸测试过的纯函数。
- SSCC（GS1）标签用 ZPL 生成，发给打印机之前由 `labels/zpl.ts` 校验。
- 标签上的固定文字使用安装时的语言
  （`src/idiomas/index.ts` 里的 `textoEtiqueta()`）；中文或日语安装时用英语输出，
  因为所有标签都用的字体 `^A0` 不带这些字符。用中文或日语写的数据，
  在没有这种字体的打印机上会打成空白或方块；屏幕上的预览则显示正常。

## 10. 事件、outbox 和 worker

```mermaid
flowchart LR
  A(["命令：ctx.emit"]) --> B[("outbox_event，<br/>在同一个事务里")]
  B --> C["Worker 每 1 秒：<br/>用 SKIP LOCKED 取 500 条"]
  C --> D["onEvents 订阅者"]
  D --> E[("job：webhook.deliver……")]
  E --> F{"送达了吗？"}
  F -->|是| G(["已发布"])
  F -->|否| H["按递增的间隔重试，<br/>最长 1 小时"]
  H --> E
  A -.->|回滚| X(["这个事件从未存在过"])
```

`ctx.emit` 在命令的事务里向 `wms.outbox_event` 插入数据。
worker（`worker.ts`）在同一个进程里运行（也可以用
`WORKER_ONLY=true` 单独运行；`WORKER=false` 在某个进程里关掉它），有三个循环：

| 循环 | 间隔 | 做什么 |
|---|---|---|
| `audit` | 3 秒 | 封存待处理的审计记录 |
| `outbox` | 1 秒 | 用 `FOR UPDATE SKIP LOCKED` 最多取 500 个事件，交给订阅者（`onEvents`），然后标为已发布 |
| `jobs` | 1 秒 | 用 `SKIP LOCKED` 从 `wms.job` 取一个任务，执行它，失败时按递增的间隔重试（最长 1 小时） |

另外还有用 `registerPeriodic` 注册的周期任务
（`storage-snapshot` 每小时一次，用于 3PL 计费；`edi-folder` 每分钟一次）。
已注册的任务：`webhook.deliver`、`inbox.reprocess`、`import.validate`、
`import.apply`。为什么这些都放在 Postgres 里，而不是 Redis 或消息代理：
[ADR 0007](../../../adr/0007-worker-de-trabajos-en-postgres.md)。

要在命令里排入一个任务，就用 `ctx.tx` 往 `wms.job` 插入：只有命令提交了，这个任务才存在。

## 11. 集成

外部消息的完整流程（签名、重复消息、映射、审核和重新处理）在
[docs/diagramas.md，第 2 节](../../../diagramas.md#2-una-instrucción-externa)。
简单说：

```mermaid
flowchart LR
  A(["带信封的消息"]) --> B{"签名和 id？"}
  B -->|签名错误或重复| X(["拒绝，或返回原来的结果"])
  B -->|正常| C{"有启用的映射吗？"}
  C -->|没有| R["需要审核"]
  C -->|有| D(["一条命令，用 id 作键"])
  R -->|改正后重新处理| C
```

摘要；带 `curl` 示例的细节在
[docs/integraciones.md](../../../integraciones.md)。

- **带信封的收件箱**：`POST /api/integrations/<endpoint>/messages`，带
  `X-Almacen-Message-Id`（唯一）、带版本的 `X-Almacen-Message-Type`
  （`pedido@1`），以及可选的带日期的 HMAC 签名。类型决定用哪个**有版本的映射**
  把 JSON 翻译成一条命令；没有映射时，消息标为失败并写明原因。同一个 id 只处理一次。
- **JSON**：声明式映射（`integrations/mapping.ts`），支持 `path`、`const`、
  `map`、`default`、`required`、类型和数组。
- **EDI X12**（`integrations/x12.ts`、`x12-load.ts`）：接收 940 和 943；通过带
  `format: "x12"` 的 webhook 发出 945、856、944 和 846。SFTP 目录挂载在
  `EDI_INBOX_DIR`。
- **CSV 和 XLSX**：数据迁移，模板根据每条可导入命令的模式生成
  （`integrations/xlsx.ts`、`modules/imports.ts`），以及可导出的自助报表
  （`/api/reports/:id/export`）。
- **Webhook** 带签名，只走 `https`，不访问内网（除非设了
  `WEBHOOK_ALLOW_PRIVATE=true`），不跟随重定向。
- 集成以它的 API 密钥的权限运行，不能触发破坏性命令。

### 11.1 外部设备（扫描器、打印机、电子秤、RFID、输送线、语音、灯光和机器人）

```mermaid
sequenceDiagram
  participant E as 设备或网关
  participant W as WMS
  E->>W: POST /api/devices/events，带 aad_ 令牌
  W-->>E: 每个事件的 results：ok、duplicate、rejected 或 error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: 待执行的指令：print、divert、robot_order、test
  E->>W: POST /api/devices/commands/ID/ack，ok 或原因
  Note over W: 没有按时 ack：生成异常和 device.alert 事件
  Note over E,W: 一分钟内令牌错 60 次：429
```

WMS 不说每种设备的协议：它说的是一份**契约**（包
`@almacen/device-contract`，`apps/device-contract/src/index.ts`）。网关
（`apps/gateway`）或设备本身负责在这份契约和 HID、串口、TCP、MQTT、OPC UA、
Modbus 或 VDA 5050 之间转换。

本节讲的是**服务器**这一侧。网关和 SDK 的安装与配置、以及给其他编程语言用的线上格式，
在[设备手册](../../../manuales/equipos/README.md)里；机器人、PLC、灯光和语音在
[自动化](../../../manuales/equipos/automatizacion.md)里；在页面上登记和测试设备，见管理手册（13.3 和 13.4）。

- **事件**（设备 → WMS）：`heartbeat`、`scan`、`weight`、`rfid_read`、
  `divert_confirm`、`light_ack`、`voice_confirm`、`robot_state`、
  `command_result`。
- **指令**（WMS → 设备）：`print`、`tare`、`divert`、`light_on`、
  `light_off`、`speak`、`robot_order`、`test`。
- 每条消息都带 `id`（uuid）、`deviceCode` 和 `at`（ISO 8601）。
  重复一个 `id` 不会产生重复数据。

**登记和令牌。** `device.register`（权限 `device.manage`）保存类型、
协议、**不含机密**的配置（拒绝 `password`、`token`、`apiKey` 这类键）、
分配的操作员、工位（库位）和网关。它**只返回一次**令牌（`aad_…`）：
数据库里只保存它的 `sha256`，命令日志里的结果记为 `[oculto]`
（`core/registry.ts` 里的 `secretResultFields`；`apikey.create`
和 `apikey.rotate` 也一样）。`device.rotate_token` 发一个新令牌，并且可以让旧令牌
再有效几分钟（`graceMinutes`）。`device.archive` 立刻废掉令牌，并取消它待执行的指令。

**谁在执行。** 每台设备有一个“技术用户”：一个 `device` 类型的执行者
（`security/actors.ts`，`deviceActorOf`），按类型只给最少的权限
（`DEVICE_PERMISSIONS`：灯光和语音可以 `pick.confirm` 和 `pick.short`；
机器人可以 `replenish.confirm` 和 `putaway.confirm`），范围只限它所在的仓库。
`command_log.actor_kind = 'device'`，`actor_id = device.id`。

**路由**（`http/devices.ts`，用 `Authorization: Bearer aad_…` 认证）：

| 路由 | 做什么 |
|---|---|
| `POST /api/devices/events` | 事件列表（最多 500 个）。响应 `{ results: [{ id, status, result?, error? }] }`，每个事件为 `ok`、`duplicate`、`rejected` 或 `error`。 |
| `GET /api/devices/commands?wait=25` | 这台设备以及它作为网关连接的设备的待执行指令。长轮询最多等 25 秒；一有指令入队就立即返回。 |
| `POST /api/devices/commands/:id/ack` | `{ ok, reason? }`。重复 ack 不会改变任何东西；对已过期指令的 ack 返回 409。 |
| `POST /api/device-tools/test/:code?wait=10` | （人员会话）发送 `test` 并等待回复：`{ ok, status, latencyMs, message }`。 |
| `GET /api/me/device-input?after=<id>&wait=20` | （人员会话）这个人的指环扫描器、电子秤或 RFID 读取器发到他扫码枪上的内容。 |

**按设备**限流（`DEVICE_RATE_LIMIT_PER_MINUTE`，1200）：一个带很多设备的网关从同一个 IP 出来，
所以这些路由不用按 IP 的限流。为了防止有人盲猜令牌，同一个 IP 一分钟内用错 60 次令牌，
就返回 429，直到这一分钟过去。网关（登记时的 `gatewayCode`）用**一个**令牌代表它的设备说话；
不属于它的设备（或另一个组织的设备）发来的事件会以 `unknown_device` 被拒绝。

**curl 示例**（令牌放在环境变量里，永远不要放进仓库里的文件）：

```sh
export AAD_TOKEN=aad_...   # device.register 显示的那个令牌
# 指环扫描器 ESC-07 的一次扫码
curl -s -X POST http://localhost:8080/api/devices/events \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' \
  -d '[{"id":"'$(uuidgen)'","deviceCode":"ESC-07","at":"'$(date -u +%FT%TZ)'","type":"scan","data":"A-01-01-01"}]'
# 领取指令（最多等 25 秒）
curl -s "http://localhost:8080/api/devices/commands?wait=25" -H "Authorization: Bearer $AAD_TOKEN"
# 确认一条指令（或带原因拒绝）
curl -s -X POST http://localhost:8080/api/devices/commands/<id>/ack \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' -d '{"ok":false,"reason":"sin papel"}'
```

**每个事件怎样接上业务**（`modules/devices.ts`）。每个事件都作为内部命令
`device.event` 进入，幂等键是 `device-event:<id>`，再用 `ctx.call` 调用现有的命令：
没有重复的逻辑。

| 事件 | 做什么 |
|---|---|
| `scan` | 已分配操作员的扫描器：进入他扫码枪的队列（`wms.device_input`，查询 `me.device_input`）。在通道模式下（`config.mode = "tunnel"` 或类型为 `conveyor`）：查找箱子或 LPN；如果箱子已关闭，就向分拣机申请分流。 |
| `weight` | 设备的最新重量（`view.station_weight`）；如果读数稳定且电子秤有操作员，就发到他的扫码枪（按重量包装和收货，`actualWeightKg`）。 |
| `rfid_read` | 每个 EPC：SGTIN-96 → GTIN-14 → `item_barcode`（`devices/sgtin.ts`，有测试），或通过 `lpn.epc` 找 LPN（`lpn.epc_set`）。按 SKU 汇总，附序列号、LPN 和未识别的标签，发到操作员的扫码枪。 |
| `divert_confirm` | 把道口记进 `container.sorter_lane`；如果 `ok: false` 或箱子不存在，就生成一个 `divert_failed` 异常。 |
| `light_ack` | 取这个槽位上最早一个未确认的灯，运行它的 `onConfirm`（`pick.confirm`，和扫码枪用的一样）；带 `short` 或数量较少时，用 `pick.short`。 |
| `voice_confirm` | 能听懂“listo 5”、“cinco”、“corto 2”（`devices/voz.ts`），检查任务属于该操作员，再调用 `pick.confirm`/`pick.short`；用一条 `speak` 指令回话。失败时也用语音说出来。 |
| `robot_state` | 把状态记到任务上；在目的地 `arrived` 时用 `replenish.confirm` 或 `putaway.confirm` 确认；`error` 生成一个 `robot_error` 异常。 |
| `command_result` | 和通过 HTTP 发 ack 一样。 |

**业务发起的指令**（`modules/devices-core.ts`），在发起它们的命令的事务里生成；
用多级设置决定每个仓库、库区或工位用哪台设备：

| 什么时候 | 指令 | 设置 |
|---|---|---|
| `pack.close` | `print`（箱子的 ZPL） | `devices.print_on_pack_close` + `devices.label_printer`（仓库、库区、库位/工位、货主） |
| 带打印机设备编码的 `label.print` | `print` | — |
| `pack.close` 并在通道里扫码 | 带道口的 `divert` | `devices.sorter`（仓库、库区）和 `devices.sorter_lanes`（`{ "DHL": "3", "*": "9" }`，没有道口 → `EXC`） |
| 创建拣货任务时（`wave.release`、`order.release`） | 每个库位一条 `light_on` | `devices.light_module`（库区或库位） |
| 从有机器人的库区出发的上架、补货或移库任务 | `robot_order`（任务分配给机器人车队） | `devices.robot_fleet`（仓库、库区）；由 worker 用 `device.dispatch_robots` 每 3 秒派发一次 |
| 语音回复 | `speak` | — |

如果组织没有某一类设备，这些钩子不会多做任何查询：启用中的设备类型在内存里缓存 5 秒
（`activeKinds`），登记、修改或归档设备时清掉。用 `pnpm bench -- --rf`
（`BENCH_SCALE=0.1`）测得：`pack.close` 仍是 21 个查询、12 次往返，和这一轮之前一样。

**过期和提醒。** 在 `devices.ack_timeout_seconds`（默认 120，可按仓库设）内
没有 ack 的指令，由 worker 标为过期（`device.expire_commands`，每 5 秒），
生成一个 `command_expired` 异常，并发布 `device.alert` 事件（可用于 webhook）。
已发送但 20 秒内没有 ack 的指令会重发（同一个 `id`）。

**表**（迁移 `190_equipos.sql`，按组织的 RLS，没有 DELETE）：
`device`、`device_presence`（最后的信号和重量）、`device_command`、
`device_journal`（**只追加**的日志：每个事件和每条指令的每一步）、
`device_input`（按操作员的队列，只追加）和 `device_exception`。
查询：`view.devices`、`view.device_activity`、`view.device_command`、
`view.device_exceptions`、`view.station_weight`、`me.device_input`。

**测试**：`apps/server/test/equipos.test.ts` 用一台“假设备”（一个带令牌的 HTTP 客户端）
测试每种事件和指令，以及各种错误：假令牌、已轮换或已归档的令牌、重复事件、
另一个组织的事件、过期指令、迟到的 ack 和暴力猜令牌。
`apps/server/test/equipos-cable.test.ts` 在没有硬件的情况下测试完整路径：
服务器在真实端口上监听，加上 SDK（`@almacen/device-sdk`）和完整的网关
（`@almacen/gateway`），带模拟的打印机和电子秤，也包括助手的测试
（`/api/device-tools/test`）。

**生产镜像。** 契约包编译成 JS（`pnpm -r build`），镜像通过
`NODE_OPTIONS=--conditions=almacen-dist` 使用它（Node 不执行
`node_modules` 里的 TypeScript）。开发和测试时用的是源代码。

## 12. API 和 OpenAPI

| 路由 | 做什么 |
|---|---|
| `POST /api/commands/:nombre` | `{ input, dryRun?, idempotencyKey?, ruleData? }`；200 `done`/`dry_run`，202 `pending_approval` |
| `POST /api/queries/:nombre` | `{ input }`，只读 |
| `GET /api/meta` | 命令、查询和设置，附 JSON Schema，以及你能不能用 |
| `GET /api/openapi.json` | 由注册表生成的 OpenAPI 3.1（也在 `docs/openapi.json`） |
| `GET /api/health` | 健康检查（查询 `SELECT 1`） |
| `POST /api/auth/login`、`logout`、`change-password` | 会话 |
| `GET /api/setup/status`、`POST /api/setup` | 首次在网页上启动（仅在设了 `SETUP_TOKEN` 时） |
| `POST /api/integrations/:endpoint/messages` | 集成收件箱 |
| `GET /api/import/template/:comando`、`POST /api/import/parse`、`GET /api/import/:lote/errors.csv` | 数据迁移 |
| `POST /api/reports/export`、`GET /api/reports/:id/export` | XLSX 或 CSV 报表 |
| `POST /api/ai/ask`、`propose`、`suggest-mapping`、`explain` | 助手（默认关闭） |
| `POST /api/audit/verify` | 验证审计链 |
| `GET /api/doctor` | 安装的安全诊断 |

认证：会话 cookie（`SameSite=Strict`，浏览器里带请求头
`x-almacen-csrf: 1`），或 `Authorization: Bearer` 加会话令牌或 API 密钥（`aa_…`）。
`security.mfa_required_roles` 里的角色（默认 `admin`）必须开启 MFA 才能使用命令。

错误：`{ error: { code, message, details } }`。错误码：`invalid`（422）、
`not_found`（404）、`forbidden`（403）、`conflict`（409）、`rule_blocked`（409）、
`rule_needs_data`（422）、`rule_error`（409）、`too_large`（413）、`internal`
（500，详情写进日志，不发给客户端）。

HTTP 防护（`http/security.ts`）：严格的 CSP、`X-Frame-Options: DENY`、
`nosniff`、`Referrer-Policy: no-referrer`、生产环境的 HSTS、请求体最大
30 MB、按 IP 的 `RATE_LIMIT_PER_MINUTE` 和每 15 分钟的 `LOGIN_RATE_LIMIT`。

## 13. Web 应用（PWA）

React 19、Vite 6 和 `vite-plugin-pwa`（可以在 Android、iOS、
Windows、macOS 和 Linux 上作为应用安装，并且自动更新）。服务器从
`WEB_DIST` 提供它；开发时 Vite 跑在 5173 端口。

### 13.1 页面

`apps/web/src/pages/` 里一个文件一个页面，路由和菜单项在
`App.tsx` 里（只有 `can('<permiso>')` 时才显示菜单项）。**命令**页面
根据任意命令的 JSON Schema 为它生成表单（`components/SchemaForm.tsx`），
所以不需要为每条命令手写页面，只有日常作业才需要。

![命令：根据模式生成的表单](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

### 13.2 声明式 RF 页面

```mermaid
flowchart TD
  A(["modules/ui.ts 里的 BASE_FLOWS"]) --> B["变体 ui.rf_variants，<br/>用 validateVariant 校验"]
  B --> C["RfRunner 画出这一步"]
  C --> D["rf-engine：isVisible、autoAnswer、<br/>nextIndex、parseGs1"]
  D --> E{"下一步可见吗？"}
  E -->|是| C
  E -->|否| F["发出流程的命令"]
  F --> G(["renderDone：做了什么"])
  D -.->|没有网络| H["每一步都问"]
```

终端流程（收货、上架、拣货、盘点、移库、装车、码盘……）是
`modules/ui.ts` 里 `BASE_FLOWS` 中的**数据**：调用哪条命令，每一步要什么
（`scan`、`number`、`text`、`date`、`choice`），这一步是否可选，
期望扫描或预填任务里的哪个值，是否重复，是否必须扫码。
`apps/web/src/rf/RfRunner.tsx` 负责把它们画出来。

企业不用写代码就能建**变体**（设置 `ui.rf_variants`，按组织或仓库）：
调整顺序、文字、默认值，隐藏步骤，或者要求录入两次。更大的改动
（增删步骤、换一条命令、新流程）用流程设计器
（[13.8](#138-流程设计器格式校验和版本)）；查询
`view.rf_flows`（在 `modules/flows.ts` 里）把那里发布的流程和这些流程合在一起。`validateVariant` 不允许去掉一个
没有默认值的必填数据，也不允许凭空造出命令不认识的字段；无效的变体不会被保存。

**共用的步骤引擎。** 下一屏是什么由
`modules/rf-engine.ts` 决定，它被**原样复制**到
`apps/web/src/rf/engine.ts`（两者不一致时 `rf-pasos.test.ts` 测试会失败；
改了一个，就复制到另一个）。它们是纯函数：`isVisible`（带
`showIf` 的步骤，例如 `item.lot`、`task.lot_code`、`result=partial`、
`changed:toLocationCode`，以及藏在**更多信息**后面的 `extra` 步骤）、
`autoAnswer`（只有一个选项、任务数量为 1）、`nextIndex`、
`parseGs1`/`gs1Values`（GS1-128 标签）、`renderDone`（告诉用户做了什么的提示，
流程的 `done` 模板），以及 `walk`，它用一个案例走一遍流程，
统计屏数、扫码次数和按键次数。每个仓库启用的快捷方式是设置
`ui.rf_speed`（查询 `view.rf_speed`）；扫到的商品需要哪些管控由 `view.rf_scan` 给出
（带上 `receiptId` 时，还会给出 ASN 里还差什么）。
没有网络时，扫码枪不知道商品需要哪些管控，于是每一步都问。

`src/docs/rf-pasos.ts` 定义了测量用的案例（顺利路径和异常），并生成
优化前/优化后的对照表；`pnpm docs:generate` 把它写进用户手册的
`<!-- rf-pasos:inicio -->` 和 `<!-- rf-pasos:fin -->` 标记之间，
如果表格过时了，`pnpm docs:check`（CI）就会失败。`test/rf-pasos.test.ts` 把
每个案例和一个预算比较：如果某个改动有意让一个数字变大，就更新预算并重新生成表格。

| RF 菜单 | 移库的一步 |
|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="220" alt="手机上的 RF 菜单"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="220" alt="手机上移库的一步"> |

### 13.2.1 表格的个性化视图

`DataTable`（`components/ui.tsx`）使用 `useTableView`（`components/ViewBar.tsx`）：
可见的列及其顺序、按列筛选、搜索和排序。表格的键是 `viewKey`，
如果名字是固定的就用 `name`（`inventario`、`olas`……；
含大写编码的名字不保存视图）。`viewKey={false}` 关掉这个功能。视图存在 `wms.view_pref` 里
（迁移 180：按组织的 RLS，没有 DELETE，只归档），用 `view_pref.save`、
`view_pref.archive` 和 `view.view_prefs` 管理（`modules/view-prefs.ts`，在
`registerUi` 里注册）。网页端每个会话一次性取回这个人的全部视图
（`lib/viewPrefs.ts`），存进本地副本，没有网络也能看。
视图可以是个人的（`user_id`）或属于某个角色的（`role_id`，需要
`view_pref.role_default`）；进入时先打开这个人的初始视图，没有就用其角色的，
再没有就用表格的默认样子。

### 13.3 离线队列

```mermaid
flowchart LR
  A(["PWA 发出的命令"]) --> B{"到达服务器了吗？"}
  B -->|到了| C(["正常响应"])
  B -->|没有信号| D[("IndexedDB，带<br/>幂等键")]
  D --> E["网络恢复：重发"]
  E --> F{"响应"}
  F -->|done 或 replayed| C
  F -->|冲突| G(["作为冲突留在“待发送”里，<br/>不会丢失"])
```

`lib/offline.ts`（IndexedDB）。如果一条命令因为没有信号没发到，就带着它的幂等键
保存下来，网络恢复后重发；**待发送**页面显示这个队列。如果服务器因为另一个人
已经做过同样的事而拒绝它，它就作为冲突留下来，绝不会悄悄丢失。它还保存任务和流程的
最新副本，没有信号也能继续扫码。由 `apps/e2e/tests/sin-red.spec.ts` 测试。

### 13.4 扫描器

```mermaid
flowchart LR
  A(["字段收到输入"]) --> B{"输入来自哪里？"}
  B -->|扫码枪：每个键几毫秒| C["扫码"]
  B -->|人手敲键盘| D{"流程要求必须扫码吗？"}
  D -->|是| X["拒绝"]
  D -->|否| C
  B -->|摄像头| E{"有 BarcodeDetector 吗？"}
  E -->|有| C
  E -->|没有| F["按需加载 ZXing"]
  F --> C
```

- **RF 扫码枪**（带 DataWedge 的 Zebra、Honeywell，任何键盘模式的读码器）：
  输入条码后发送回车。`rf/ScanField.tsx` 能区分扫码枪（每个键几毫秒）和人手输入；
  在流程要求扫码的地方，拒绝手动输入的内容。
- **摄像头**：`lib/scanner.ts` 使用浏览器的 `BarcodeDetector`（Android 上的 Chrome），
  如果没有，就用 ZXing（Safari、Firefox），只在需要时加载。
  能读 Code 128、EAN-13/8、UPC-A、QR、Data Matrix、Code 39 和 ITF。

### 13.5 主题

设置 `ui.theme`（组织或仓库）定义颜色、字体、圆角和疏密；`modules/ui.ts` 里的模式
要求满足 WCAG AA 对比度（4.5:1）。
预设在 `apps/web/src/lib/themes.ts`：grafito（默认）、
bosque、océano、arena、noche，以及行业主题 botica、glaciar、pasarela、taller、
obra 和 mercado。要加一个：在 `themes.ts` 里加预设，并把它的名字加进
`themeSchema` 中 `preset` 的 `enum`。

主题层（第 6 轮）：所有 token（颜色、字体、间距、圆角、阴影和最小尺寸）都在
`apps/web/src/styles.css` 的 `:root` 块里，组件只使用 `var(--...)`。
在它上面是**主题包**（设置 `ui.theme_package`：自由的变量和受限的 CSS），
不用重新编译就能加载，并经过 `validarPaqueteTema`
（`src/core/theme-package.ts`，在 `apps/web/src/lib/themePackage.ts` 里有一份完全一样的副本；
CLI 为 `pnpm tema:validar archivo.json`）。最小尺寸和焦点样式是受保护的。
e2e 测试查找的是角色和名称，不是 class。格式、规则和给 AI 的提示词：[主题手册](../../../manuales/temas.md)。

### 13.6 桌面应用（可选）

`apps/desktop` 用 Tauri 2 把同一个 PWA 包装成 Windows、macOS 和 Linux 应用：
一个本地页面询问一次服务器地址，之后窗口就从那里加载 PWA
（界面、更新和会话都和浏览器里一样）。它增加了开机自启和单实例。
服务器的页面不能使用原生功能
（`src-tauri/capabilities/default.json`）。它不是 pnpm 包：用
`cargo tauri build` 编译，需要各平台的系统库
（步骤见 [apps/desktop/README.md](../../../../apps/desktop/README.md)）。
与安装的 PWA 相比的优势（USB 打印机、串口、开机自启）和代价
（代码签名、每个平台各自的安装包）见
[ADR 0009，第 2 部分](../../../adr/0009-rust-rutas-calientes.md#parte-2-app-de-escritorio-con-tauri-2)。

### 13.7 无障碍

目标是 WCAG 2.2 AA。每个人的偏好在 `lib/a11y.ts`（用
`me.set_accessibility` 存进 `wms.app_user.a11y_prefs`，迁移 150），
`lib/announce.ts` 里用 `aria-live` 播报，语音在 `lib/voice.ts` 和
`rf/VoiceAssist.tsx`，`components/SessionTimer.tsx` 里的会话提醒对接
`GET /api/auth/session` 和 `POST /api/auth/session/extend`（绝对上限
7 天，审计记为 `auth.session_extend`）。测试
`apps/e2e/tests/accesibilidad.spec.ts` 运行 axe（`@axe-core/playwright`），
有严重或关键级别的违规时失败。全部内容见
[../accesibilidad.md](../../../manuales/accesibilidad.md)。

### 13.8 流程设计器：格式、校验和版本

**流程设计器**页面（`apps/web/src/pages/Disenador.tsx`）以图的形式编辑扫码枪的流程。
逻辑在服务器上：

| 文件 | 里面有什么 |
|---|---|
| `modules/flow-design.ts` | 格式（`definitionSchema`）、纯校验（`validateFlow`）、流程图（`buildGraph`、`toMermaid`）、纯试运行（`rehearse`）和文档页（`flowDoc`） |
| `modules/flows.ts` | 命令 `flow.validate`、`flow.rehearse`、`flow.save_draft`、`flow.publish`、`flow.rollback`；查询 `view.flows`、`view.flow_versions`、`view.flow_doc`、`view.flow_catalog` 和 `view.rf_flows`（扫码枪实际运行的内容） |
| `modules/command-designs.ts` | 宏（`macro.*`、`view.macros`、`view.macro_versions`）和命令文字（`command_text.*`、`view.command_texts`） |
| `modules/design-store.ts` | `wms.design_version` 里的版本（迁移 260） |
| `docs/flujos-rf.ts` | 生成的参考文档和用户手册里的流程图 |

```mermaid
flowchart TD
  A(["设计器里的定义"]) --> B["flow.validate<br/>validateFlow + 注册表里的命令"]
  B --> C{"有错误吗？"}
  C -->|有| D["问题，附步骤和序号"]
  C -->|没有| E["flow.save_draft<br/>新版本（draft）"]
  E --> F["flow.publish<br/>重新校验，撤下旧版本，<br/>生成 doc_md"]
  F --> G["view.rf_flows<br/>仓库 → 组织 → 出厂 + 变体"]
  G --> H(["RfRunner 和 rf-engine<br/>（和流程图用的是同一个引擎）"])
  F -.-> I["flow.rollback<br/>回到某个版本或出厂设置"]
```

**定义的格式**（`wms.design_version.definition` 里保存的内容）：

```json
{
  "title": "Mover a cuarentena", "icon": "🧪", "command": "inventory.move", "basadoEn": "move",
  "steps": [
    { "field": "fromLocationCode", "label": "Origen", "input": "scan" },
    { "field": "sku", "label": "Artículo", "input": "scan" },
    { "field": "qty", "label": "Cantidad", "input": "number", "validation": { "min": 1, "max": 500 } },
    { "field": "toLocationCode", "label": "Destino", "input": "scan" },
    { "field": "status", "label": "Estado", "input": "choice", "options": ["quarantine"], "hidden": true, "default": "quarantine", "optional": true }
  ],
  "done": "Movidas {qty} de {sku} a cuarentena.",
  "reglas": ["CUARENTENA-ZONA"],
  "escaneosQuitados": [{ "field": "...", "motivo": "por qué se quitó este escaneo" }],
  "oculto": false
}
```

每一步使用和 `BASE_FLOWS` 中的步骤相同的属性
（`field`、`label`、`input`、`optional`、`options`、`optionLabels`、`expect`、
`prefill`、`default`、`hidden`、`confirmTwice`、`showIf`、`extra`、`confirm`、
`fill`），外加 `validation`（`pattern`、`min`、`max`、`maxLength`、`message`），
扫码枪在继续之前用 `rf-engine.ts` 的 `checkValue` 检查它。不在设计范围内的东西
来自出厂流程（新流程 `x_…` 里的 `basadoEn`）：任务从哪里来（`taskKind`、`taskSource`）、
前置步骤（`setup`），以及各行是否合并（`linesField`）。流程的权限就是命令的权限。

**校验**（`validateFlow`，名字固定为 `flow.validate`，因为聊天机器人也用它）。
返回 `{ ok, problemas[], mermaid, grafo, pasos, flujo }`；
每个问题带 `nivel`（`error` 或 `aviso`）、`codigo`、`mensaje`、`paso`
（字段）和 `indice`：

| 编码 | 检查什么 |
|---|---|
| `falta_obligatorio`、`obligatorio_saltable` | 输入里的每个必填字段（注册表里的 JSON Schema）都要录入或有值。自动字段（`warehouseCode`、`taskId`、前置步骤的 id、各行）由扫码枪填 |
| `campo_desconocido`、`campo_automatico`、`paso_repetido` | 命令认识这个字段；不会录入两次 |
| `tipo_distinto`、`opcion_invalida`、`sugerido_invalido` | 用命令的 **zod** 模式验证（用这一步类型的值、每个选项和建议值对该字段做 `safeParse`） |
| `patron_invalido`、`rango_imposible`、`rango_mas_amplio`、`largo_mas_amplio` | 这一步的校验不是不可能满足的，也不比命令的校验更宽 |
| `condicion_invalida`、`paso_inalcanzable`、`condicion_sin_efecto` | `showIf` 条件用的数据存在，并且在那个位置可能成立（之后才录入的数据永远不会让它成立） |
| `nodo_inalcanzable`、`ciclo_sin_salida` | 在 `buildGraph` 的图上检查：一切都能从起点到达，从每个点都能走到“退出”（`graphReach`） |
| `escaneo_fisico`、`escaneo_quitado` | 出厂流程里必须的扫码，不能在没有写明原因的 `escaneosQuitados` 的情况下被去掉、改成可选、隐藏或预填值（原因会记入审计） |
| `mas_pasos` | 用 `walk` 走一遍 `docs/rf-pasos.ts` 里这个流程的案例，如果屏数、扫码次数或按键次数增加就提示（`rf-pasos.test.ts` 测试只测出厂流程；发布的设计不会让它失败，所以在这里提示） |
| `regla_desconocida`、`regla_archivada`、`regla_inactiva`、`regla_no_corresponde`、`regla_dudosa` | 挂上的规则存在，并且它的挂接点（`PROCESS_COMMANDS`、移动库存的命令上的 `location.validate`、有任务时的 `task.assign`）会在这条命令里发生 |
| `version_nueva`、`titulo_repetido`、`variante_reemplazada`、`almacen_propio` | 冲突：有人保存了另一个版本（`baseVersion`）、仓库里有另一个同名流程、`ui.rf_variants` 的某个变体、有自己设计的仓库 |
| `comando_desconocido`、`comando_no_permitido`、`comando_sin_tarea`、`comando_sin_previo`、`comando_sin_lineas`、`flujo_desconocido`、`falta_base`、`formato` | 命令存在，不是管理类命令（`NOT_FROM_RF`），并且能接收任务、前置步骤的 id 或各行 |

挂上一条自定义规则不会改变它运行的时机：规则本来就按它的范围在它的命令上生效。
流程只是**声明**自己依赖这条规则；校验检查它存在并且对得上，流程图把它显示出来。

**试运行**（`flow.rehearse`）：用 `rehearse` 走一遍定义（和扫码枪同样的
`isVisible` 和 `autoAnswer` 函数），拼出输入，用
`bus.execute(..., { dryRun: true })` 在它自己的事务里试这条命令，然后撤销。

**版本**（`wms.design_version`，按组织的 RLS，没有 DELETE，还有一个触发器
禁止修改已保存的定义）。每次 `save_draft` 插入一个版本；`publish` 用当前的注册表和规则
重新校验，有警告时要求 `aceptoAvisos`，撤下已发布的版本并保存 `doc_md`
（`flowDoc` 生成的页面）；带 `toVersion` 的 `rollback` 把那个版本的定义复制成一个新版本并发布，
不带 `toVersion` 则撤下已发布的版本。每个设计在每个层级最多只有一个已发布版本（唯一索引）。
如果设置 `flows.publish_requires_approval` 开启，`publish` 和 `rollback` 需要审批。`version: "ultima"`
发布最新的草稿（环境之间的迁移会用到，即 `entorno/secciones.ts` 里的
`disenos` 部分）。

**不会过时的文档。** `pnpm docs:generate` 写出
`docs/referencia/flujos-rf.md`（出厂流程，也就是默认发布的流程），
并在用户手册里每个流程画一张图，放在 `<!-- rf-diagrama-…:inicio -->` 标记之间。
两者都来自 `buildGraph`，它向扫码枪的引擎询问每一步怎样表现；
如果有人改了 `ui.ts` 里的流程却没有重新生成，`pnpm docs:check` 就会失败；
如果新的出厂流程不在 `FLOW_REGIONS`（`src/docs/flujos-rf.ts`）里，它也会失败。
组织在自己的安装里发布的内容，在发布时生成文档（`view.flow_doc`）。

**宏**（`command-designs.ts`）：`{ title, description, params[], steps[] }`；
每一步是 `{ command, input }`，其中每个值是字面量、`{ "param": "x" }` 或
`{ "paso": 1, "campo": "lpnCode" }`（前面的某一步）。`validateMacro` 拒绝
破坏性命令、带审批的命令（在 `ctx.call` 里审批会被绕过）或管理类命令、
缺少必填数据、向后引用，以及命令的 zod 不接受的类型。`macro.run` 在同一个事务里
用 `ctx.call` 调用每一步：按运行者检查每条命令的权限，任何一步失败就全部撤销。
没有表达式，也没有代码：只是复制值。

**只能写在代码里的东西。** 新逻辑（校验某种无法用自定义规则表达的东西、
用别的方式移动库存、某种计算）、新命令、新的任务类型、扫码枪引擎里新的步骤类型或条件类型，
以及扫码枪上新的异常按钮（`flow-design.ts` 里的 `RF_EXCEPTION_BUTTONS` 描述了
`RfRunner.tsx` 里已有的按钮）。这些要通过新命令（17.1）、`local` 层的扩展（3.3）
或新的出厂流程（17.2）来做。在页面上永远不会执行任意代码。

**命名和最佳实践。** 命令用 `modulo.accion`，英文小写
（`inventory.relabel_bulk`）；出厂流程用简短的英文 id（`pick_cluster`）；
设计出来的流程以 `x_` 开头，用西班牙语（`x_recibir_frio`）；
宏用动词加宾语（`recibir_y_acomodar`）。一个版本只做一处改动，并写备注；
在 test 或 dev 环境里设计和试运行，在一个试点仓库发布，再用配置包带到生产环境
（[环境手册](../../../manuales/ambientes.md)）。

### 13.9 系统流程设计器（第 8 轮）

设计器的**系统流程**标签页（`/disenador?vista=procesos`，
`apps/web/src/pages/DisenadorProcesos.tsx`）编辑的是完整的流程，而不只是扫码枪的页面：
收货、上架、循环盘点、拣货与发运、补货、退货、调拨，以及集成与事件。
一个流程是一串**环节**；每个环节使用注册表里已有的命令。
在页面上**不编程**：逻辑仍在各个模块里，能配置的是用哪些环节、按允许的哪种顺序、
哪些可选环节开启、由哪个角色来做、条件（商品类别、货主、库区）、是否需要审批、
自动触发器，以及谁读取每个事件。

| 文件 | 里面有什么 |
|---|---|
| `modules/process-design.ts` | 出厂目录（`PROCESSES`，取自每个模块的真实代码）、格式（`processDefinitionSchema`）、纯校验（`validateProcess`）、哪些有实际效果（`effectsOf`）、流程图（`toProcessMermaid`）和页面（`processDoc`）。`KNOWN_EVENTS` 是代码会发出的事件清单（有一个测试把它和真实的 `ctx.emit` 对比） |
| `modules/processes.ts` | 命令 `process.validate`、`process.save_draft`、`process.publish`、`process.rollback`；查询 `view.processes` 和 `view.process_versions`。用角色、编码、已保存的设置、自定义规则和 webhook 拼出校验的上下文 |
| `modules/process-gates.ts` | **实际效果**：`stageOn` 和 `triggerOn` 每个事务读一次已发布的版本（仓库 → 组织 → 出厂） |
| 带 `kind = 'process'` 的 `wms.design_version` | 版本（迁移 270 扩展了 260 的 `CHECK`）：规则和流程一样（不可变，每个层级一个已发布版本，没有 DELETE，RLS） |
| `docs/procesos.ts` | `docs/referencia/procesos.md`，用 `pnpm docs:generate` 生成 |

**定义的格式：**

```json
{
  "etapas": [
    { "id": "recibir", "nombre": "Recibir líneas", "comandos": ["receipt.receive_line", "receipt.receive_lpn", "receipt.receive_unknown", "receipt.refuse"], "activa": true, "rol": "operator" },
    { "id": "inspeccion_calidad", "nombre": "Inspección de calidad", "comandos": ["receipt.inspection_decide", "receipt.return_to_vendor"], "activa": true, "condiciones": { "clases": ["FARMA"] } },
    { "id": "x_revision_extra", "nombre": "Revisión de documentos", "comandos": ["receipt.resolve_discrepancy"], "activa": true, "obligatoria": false, "despuesDe": ["recibir"] }
  ],
  "disparadores": [{ "id": "acomodo_al_recibir", "activo": false }],
  "eventos": [{ "evento": "receipt.closed", "etapa": "cerrar", "consumidor": "ERP por webhook" }]
}
```

出厂的环节和触发器靠 `id` 识别；在它们上面不能改命令、不能改是否必须，也不能改最低顺序要求
（目录里的 `despuesDe`）。新的环节和触发器的 id 以 `x_…` 开头，**只作说明**。

**哪些有实际效果，哪些只作说明。** 发布后，下面这些元素会改变作业，因为模块的代码
在执行前会询问已发布的版本（`stageOn` 或 `triggerOn`）。关闭优先于设置；
开启时，细节仍像往常一样由设置决定：

| 流程 | 元素 | 在哪里读取 | 关闭后 |
|---|---|---|---|
| 收货 | 环节“质量检验”（接受按类别和货主的条件） | `inbound-core.ts`，`qaPolicyFor` | 不再因 `inbound.qa_inspection` 或供应商而冻结（因温度、效期或 `receive_to_quarantine` 冻结的照样冻结） |
| 收货 | 触发器“收货即可上架” | `inbound-core.ts`，`createPutawayTask` | 上架任务生成时处于暂停状态，直到 `receipt.release_putaway`（相当于 `inbound.putaway_release = manual`） |
| 上架 | 环节“先送到中转区（两步）”（类别和货主） | `inbound-core.ts`，`createPutawayTask` | 即使 `inbound.putaway_two_step` 开启，也直接送到最终库位 |
| 循环盘点 | 四个按事件的触发器 | `counts.ts`，`triggerCount` | 即使 `count.event_triggers` 包含该事件，它也不再生成盘点（手动申请的照常） |
| 拣货与发运 | 环节“关闭装车单时加封签” | `loads.ts`，`load.close` | 即使 `load.require_seal` 开启，也可以不加封签关闭（录入的封签照样检查） |
| 拣货与发运 | 触发器“关箱时打印标签” | `devices-core.ts`，`printOnPackClose` | 即使 `devices.print_on_pack_close` 开启，也不打印 |
| 退货 | 环节“检验”（类别和货主） | `returns.ts`，`rma.receive_line` | 完好且没有标记的退货直接恢复为可用 |

其他一切（没有实际效果的环节的顺序、角色、条件和审批，新的环节和触发器，事件的消费方）
**只作说明**：它们出现在流程图、`doc_md` 和手册里，页面上每个元素都标着“仅作说明”。
要让新东西产生实际效果，就得写代码：把元素连同它的 `cableado` 加进目录，
在模块里相应的位置调用 `stageOn`/`triggerOn`，并在 `test/procesos.test.ts` 里加上测试。

**校验**（`validateProcess`；返回 `{ ok, problemas[], mermaid, efectos[] }`）。
错误会阻止保存和发布；警告在发布时确认接受（`aceptoAvisos`）：

| 编码 | 级别 | 检查什么 |
|---|---|---|
| `etapa_obligatoria` | 错误 | 必须的环节被去掉或关闭 |
| `orden_imposible`、`ciclo`、`etapa_repetida` | 错误 | 该在前面的在前面（例如不能在拣货之前发运）；新环节之间没有循环，也没有重复的环节 |
| `comando_no_existe`、`etapa_desconocida`、`comandos_fijos`、`obligatoria_fija`、`orden_fijo` | 错误 | 命令真实存在于注册表；出厂环节不能被改写 |
| `rol_no_existe`、`rol_sin_permiso` | 错误 | 角色在组织里存在，并且拥有它所负责环节里每条命令的权限（`hasPermission`） |
| `condicion_nunca`、`condicion_choca`、`condicion_sin_efecto` | 错误 | 编码存在，列表不为空，类别和货主至少有一个共同的商品；必须的环节不能加条件；有实际效果的环节只接受代码里那个位置能判断的条件 |
| `aprobacion_imposible` | 错误 | 在一个其命令从不要求审批的环节上勾选审批 |
| `disparador_duplicado`、`disparador_desconocido`、`disparador_sin_etapa`、`disparador_fijo` | 错误 | 没有重复的触发器（按 id，或按环节加生成的内容）；开启的触发器需要它的环节是开启的 |
| `evento_desconocido`、`evento_repetido` | 错误 | 事件存在于 `KNOWN_EVENTS` |
| `evento_sin_consumidor` | 警告 | 没人读取它：既没有订阅它的启用中的 webhook，也没有记下的消费方 |
| `choque_ajuste` | 错误 | 一个有实际效果的元素被关闭了，而某个适用于该仓库的层级上有一项**已保存的**设置（不是默认值）要求它；提示会说是哪一层 |
| `condicion_limita_ajuste`、`control_apagado`、`regla_sin_efecto`、`version_nueva` | 警告 | 条件把设置要求的一部分排除在外；关闭某项管控会发生什么；挂在已关闭环节的命令上的启用中的自定义规则；编辑期间有人保存了另一个版本 |

如果有人在发布**之后**修改了设置，以已发布的流程为准（关闭优先），
下次检查流程时会把它标为 `choque_ajuste`。

**版本、权限和环境。** 和 RF 流程一样：`process.edit`
保存草稿，`process.publish` 发布和回退（如果
`flows.publish_requires_approval` 开启则需要审批），默认只有管理员有这些权限；
主管可以查看（`view.processes`）。发布会发出事件
`process.published` 并保存 `doc_md`。已发布的流程随配置包的 `disenos` 部分迁移
（`process.save_draft` + 带 `version: "ultima"` 的 `process.publish`）。

**聊天机器人。** 当消息里说到“proceso”（例如“en el proceso de
devoluciones apaga la etapa inspeccion”，即“在退货流程里关闭检验环节”），*flujo* 模式会使用
`ai-chat.ts` 的 `doProcess`：把 `view.processes` 当作数据读取，模型提出完整的定义，
用 `process.validate` 试运行校验，并且只提议
`process.save_draft`，由人来确认。`process.publish` 和
`process.rollback` 永远不会从聊天里提议（`ai.ts` 的 `proposableCommands`）。
场景测试可以像调用任何允许的命令一样调用 `process.validate`。

**页面上固定的名称**（测试、截图和手册都用到）：标签页 `Pistola (RF)` 和 `Procesos del sistema`
（中文界面为“扫码枪（RF）”和“系统流程”）；列表 `Procesos`
（role `listbox`，每个流程一个选项，显示流程名）；区域 `Diagrama del
proceso` 和 `Pasos del proceso`（按钮 `Agregar paso`、`↑ Subir`、`↓ Bajar`、
`Quitar`）；按钮 `Revisar`、`Guardar borrador`、`Publicar` 和 `Regresar a una
versión`；状态区域 `Revisión`。这些都是西班牙语界面上的名称。测试：`apps/e2e/tests/disenador-procesos.spec.ts`。

### 13.10 终端模式：不用浏览器的 VT100/VT220 扫码枪

包 `apps/terminal`（TypeScript、Node 22，和网关一样用 `tsx` 运行）。
它以文本模式通过 **SSH**（npm 上的 `ssh2` 库，纯 JavaScript）提供 RF 流程，
开启后也可以通过 **telnet**（出厂关闭：明文传输）。它只是服务器的又一个客户端：
用 `POST /api/auth/login` 登录（它会给没有 cookie 的客户端返回令牌），发送
`Authorization: Bearer`，并带幂等键调用 `/api/queries/*` 和 `/api/commands/*`。
它不碰数据库，也不跳过任何校验。

```mermaid
flowchart TD
  subgraph Pistola["扫码枪"]
    E["VT100/VT220 仿真器<br/>键盘和扫描头"]
  end
  subgraph Terminal["apps/terminal"]
    SSH["servidor-ssh.ts / servidor-telnet.ts<br/>（传输）"] --> C["conexion.ts<br/>按键、闲置、BEL"]
    C --> S["sesion.ts<br/>和 RfRunner.tsx 相同的逻辑"]
    S --> M["服务器的 rf-engine.ts<br/>（nextIndex、buildCommandInput……）"]
    C --> PT["pantalla.ts<br/>排版和最少重绘"]
    S --> R["registro.ts<br/>每人一个会话，可恢复"]
    S --> A["api.ts<br/>HTTP + Bearer + 幂等"]
  end
  E <-->|"字节"| SSH
  A -->|"view.rf_flows、view.rf_scan、<br/>命令"| W["WMS 服务器"]
```

**不重复逻辑。** 终端导入的是**同一个文件**
`apps/server/src/modules/rf-engine.ts`（不是副本；PWA 用的是它完全一样的副本
`apps/web/src/rf/engine.ts`，由 `rf-pasos.test.ts` 检查）。在第 8 轮里，
原来写在 `RfRunner.tsx` 里、用来拼命令的部分被移到了这里：
`buildCommandInput`（命令的输入和最后提示里的数据）、
`countLine`（盘点行）、`doneMessage`、`choiceLabel` 和 `CHOICE_LABEL`。
`RfRunner.tsx` 和 `sesion.ts` 都调用这些函数，所以同样的数据发出同样的输入。
流程来自 `view.rf_flows`：“个性化设置”里的变体和从设计器发布的流程同样生效。
`sesion.ts` 复刻了 `RfRunner.tsx` 的以下部分（两边要保持一致）：

| 在 RfRunner.tsx 里 | 在 sesion.ts 里 | 说明 |
|---|---|---|
| `accept`、`goFrom`、`finish`、`send` | `aceptar`、`goFrom`、`finish`、`enviar` | 顺序相同：GS1、期望值、`checkValue`、录入两次、`needsItemInfo` |
| `lookupItem`（等待 1.5 秒） | `lookupItem` | `view.rf_scan`，按条码和收货单缓存 |
| `take`、`release`、`afterTask` | `tomar`、`soltar`、`afterTask` | `chainNextTask` 一样 |
| 异常按钮 | `excepciones()`（F6） | `pick.short`、`putaway.report_full`、`putaway.pause`、`replenish.short`；就是 `flow-design.ts` 里 `RF_EXCEPTION_BUTTONS` 的那些 |
| `ruleAsk`（自定义规则要求的数据） | `regla` 模式 | 带上 `ruleData` 重发 |
| `ScanField`：4 个以上按键、平均间隔小于 35 ms 就算扫码 | 每个字符的 `tiempos` | 决定收货里的 `keyed` 和“只能扫码” |

如果你给浏览器里的扫码枪加了一个异常按钮或一个特殊步骤，也要加到 `sesion.ts` 和一致性测试里。

**屏幕（`pantalla.ts`）。** `acomodar(vista, ancho, alto)` 把标题
（右侧显示进度）、正文、提示（优先于正文）、输入框和页脚排进一个网格；
它从不写最后一行的最后一列（有些终端会因此滚屏）。`Pantalla.dibujar` 和已经发出的内容比较，
对每一行变化的部分只发出不同的那一段（`ESC[f;cH` + 文本）。只用最基本的 VT100：
定位光标和 `ESC[2J`；没有颜色，也不隐藏光标。`aTexto` 只保留可打印的 ASCII（去掉重音、
替换符号），并删除数据里带的控制字符（条码不能向扫码枪发送转义序列）。

**按键（`teclas.ts`）。** `LectorTeclas` 把可能被拆开到达的字节拼成按键：回车
（`CR`、`LF`、`CRLF`、`CR NUL`）、删除（`DEL`、`BS`）、三种写法的 F1–F12、
方向键和 Ctrl-字母。GS1-128 的 `GS`（0x1D）作为数据保留。
`mapaDeTeclas` 读取 `TERMINAL_TECLAS`，拒绝重复或保留的按键。

**会话和恢复。** 会话存在服务进程里，而不是连接里：连接断开时，
`registro.ts` 把它保留 `TERMINAL_RETOMA_MIN`，交给下一个用同一用户登录的连接
（旧令牌用 `/api/auth/logout` 关闭）。发送命令之前，先把它连同幂等键存为
`pendiente`；如果网络出错（`fetch` 抛出异常），就进入 `reintentar` 模式，
按回车发送**同一个键**：服务器的总线返回已保存的结果，不会执行两次（4.2）。
如果服务器的会话在任务中途过期（401），同一个人重新登录后从原来的地方继续；
换一个人登录则什么都不继承。一个会话的按键按顺序处理（`cola`），
即使两个连接短暂地同时碰到它也一样。

**安全。** SSH：ed25519 主机密钥在第一次运行时生成，存在仓库之外一个权限为 600 的文件里
（`llaves-terminal/` 在 `.gitignore` 里，Docker 里是一个卷），或者从 `TERMINAL_SSH_LLAVE` 读取；
`SHA256:` 指纹写在日志里。不接受 `exec`、`sftp`、子系统和端口转发。`TERMINAL_SSH_CLAVE`
可选（常量时间比较）。WMS 的密码既不保存也不显示。登录失败次数：每个连接 5 次，
每个扫码枪地址每 15 分钟 `TERMINAL_INTENTOS_MAX` 次（`limite.ts`），另外还有服务器的账户锁定。
telnet 只有在 `TERMINAL_TELNET=true` 时才开启，并在日志里提示。关闭时（`SIGTERM`）
释放已领取的任务并关闭所有会话。

**速度。** `pnpm --filter @almacen/terminal bench`（`apps/terminal/bench/medir.ts`；
也在 CI 的性能 job 里运行）。它按配置档测量渲染时间，并通过 SSH 对真实服务器跑完整的“移库”流程，
和浏览器扫码枪发出的 `fetch` 对比。在开发机上（4 核 Xeon
2.1 GHz、Node 22、2026-12-23、150 轮）：

| 测量项 | p50 | p95 |
|---|---|---|
| 渲染一次步骤切换，20×16 | 0.014 ms | 0.024 ms |
| 渲染整屏，80×24 | 0.017 ms | — |
| 终端：不访问服务器的页面（扫描来源） | 0.7 ms | 1.0 ms |
| 终端：调用 `view.rf_scan` 的页面（商品） | 7.7 ms | 13.1 ms |
| 浏览器：`view.rf_scan` 的 `fetch` | 7.5 ms | 12.2 ms |
| 终端：调用 `inventory.move` 的页面（目的地） | 11.7 ms | 16.6 ms |
| 浏览器：`inventory.move` 的 `fetch` | 8.9 ms | 14.7 ms |

终端给一个带命令的页面增加的时间：大约 3 ms（SSH、服务本身和绘制）；
给一个查询增加不到 1 ms。“移库”流程走一整轮，发往扫码枪的数据约 340 字节。
要点：如果 SSH 套接字上没有 `setNoDelay`，TCP 会把小包攒在一起，每一屏要花约 87 ms；
所以 `servidor-ssh.ts` 和 `servidor-telnet.ts` 都开启了它。

**测试**（`apps/terminal/test`，对真实 Postgres 跑的 vitest，数据库
`<TEST_DATABASE_NAME>_terminal`）：屏幕（ASCII、配置档、重绘、渲染低于 1 ms）、
按键和配置（telnet 出厂关闭）、对真实服务器的 20×16 SSH 流程（收货、上架、
带一条要求补充数据的自定义规则的拣货、盘点、移库，以及一个从设计器发布、带校验的流程）、
与浏览器扫码枪的一致性（像 `RfRunner.tsx` 那样走一遍引擎，逐字段比较输入）、
断线后恢复、用同一个键重试而不重复、每台终端一个人、闲置、
按 SSH 用户设 16×8 配置档、带 NAWS 的 telnet、16×8 下分页的帮助，以及按扫码枪限制登录尝试次数。
这个包在开发时依赖 `@almacen/server`，这样 `pnpm -r test` 会在服务器的测试之后运行它的测试
（两者不共用数据库）。

**它不做的事。** 会话不存盘：服务重启后，人要重新登录，并从当前这一行重新开始
（已经发出的内容在服务器上）。它不像 PWA 那样能离线工作（终端扫码枪依赖服务；
服务会对 WMS 重试）。宏不能从任何扫码枪运行（按设计就不在扫码枪上，`NOT_FROM_RF`）。
所有真实硬件（扫码枪、仿真器）**只用模拟器测试过**。

## 14. 测试

| 什么 | 在哪里 | 怎么运行 |
|---|---|---|
| 服务器（对真实 Postgres 的单元测试和集成测试） | `apps/server/test/*.test.ts` | `pnpm test`（用 `TEST_ADMIN_DATABASE_URL` 和 `TEST_DATABASE_NAME`） |
| 端到端，5 种组合 | `apps/e2e/tests/` | `pnpm --filter @almacen/e2e e2e`（[apps/e2e/README.md](../../../../apps/e2e/README.md)） |
| 方案的性能 | `src/cli/bench.ts` | `pnpm bench`（`BENCH_SCALE=0.1` 为精简版） |
| RF 扫码枪每条命令的速度 | `src/cli/bench-rf.ts`，预算在 `src/cli/presupuestos-rf.json` | `pnpm bench -- --rf`（只跑这一部分；`pnpm bench` 里也会跑） |
| 作业规模 | `src/cli/bench-escalas.ts` | `pnpm bench -- --escenario tienda\|plaza\|almacen` |
| 行业场景（一天带异常的作业） | `test/nichos.test.ts` | 包含在 `pnpm test` 里 |
| Web（工具函数） | `apps/web/src/lib/*.test.ts` | `pnpm --filter @almacen/web test` |

- `test/helpers.ts` 创建一个干净的数据库，执行迁移，创建没有 `DELETE` 的 `wms_app` 角色
  和一个组织（`createTestEnv`）。它提供 `run`、`query`、
  `basicWarehouse`、`makeUser`、`otherOrg` 和 `ledgerMatchesBalances`。每个文件只调用一次
  `createTestEnv`；文件按顺序依次运行。
- 每个涉及敏感内容的测试，都要配一个权限的反向测试。
- Playwright：`desktop-chromium`、`desktop-firefox`、`tablet-webkit`（iPad）、
  `mobile-chromium`（Pixel 7）和 `mobile-webkit`（iPhone 14），外加负责灌数据的
  `setup` 项目。
- Bench：10,000 条并发流水且余额对平、一条 RF 命令的延迟、2,000 行的波次、
  50,000 个商品（含 3% 错误）、试运行 100,000 条余额，以及扫码枪每条命令的速度（见
  [15.1](#151-性能rf-扫码枪的速度)）；任何一项标准不达标就以退出码 1 结束。
- 规模：tienda（4,000 个商品，p95 < 300 ms）、plaza（50 个商户，20 个并发，
  p95 < 500 ms，且看不到任何其他商户的行）、almacén（50,000 个商品、20,000 个库位、
  50 名作业员；页面 < 1 s，大波次 < 60 s）。

## 15. CI

`.github/workflows/ci.yml`，每次 push 和 PR 都运行。红灯的东西不能进 `main`。

| Job | 检查什么 |
|---|---|
| `test` | `pnpm typecheck`、`pnpm lint`、生成的文档（在 `main` 上运行 `pnpm docs:check`；在分支上运行 `pnpm docs:generate`，见 [15.3](#153-自动生成的文档)）、`pnpm docs:lectura`（每个包的 README、AGENTS.md、llms.txt 和摘要，见 [docs/lectura.md](../../../lectura.md)）、`pnpm docs:enlaces`、`pnpm docs:diagramas`、`pnpm test`、`pnpm build` |
| `e2e` | 在 Chromium、WebKit 和 Firefox 上跑 Playwright，覆盖手机、平板和电脑；失败时上传报告 |
| `security` | `pnpm audit --prod --audit-level high`、gitleaks（机密）和 semgrep（TypeScript、Node、机密、SQL 注入） |
| `rendimiento` | 用完整规模运行 `pnpm bench`；RF 延迟只做报告（见下文） |
| `respaldo` | 灌演示数据，`pg_dump`，用 `scripts/restaurar-respaldo.sh` 恢复到一个新数据库，再比较行数 |
| `instalacion` | `scripts/probar-instalacion.sh`：按 README 里的 Docker 步骤走一遍并计时（超过 30 分钟就失败） |
| `docker` | 构建镜像 |

**CI 里的 RF 延迟。** 方案的目标是 50 名作业员同时移库时，中位数低于 100 ms。
GitHub 的免费服务器比真实服务器慢大约 3.5 倍，所以在那里大约是 200 ms。
因此 CI 用 `BENCH_LATENCIA_INFORMATIVA=1` 运行测试：延迟相关的行
（移库那一行，以及扫码枪每条命令的各行，见 15.1）照样测量，没达标时显示为
“NO (informativa)”，但不会阻止合入 `main`。正确性相关的行（余额对平、没有错误、波次、试运行）
则会阻止合入。目标要在一台接近生产环境的机器（4 核或以上）上验证：

```bash
pnpm bench   # 不设 BENCH_LATENCIA_INFORMATIVA，所有行都算数
```

2026 年 12 月，在一台 4 核机器上测得中位数为 71 到 86 ms。

**用 Rust，还是减少访问数据库的次数？** `native/` 里有一个原型，把当时的
`inventory.move`（12 次数据库往返）和同一个常见场景的两种写法比较：用 Rust 写，
以及只调用一次 PL/pgSQL 函数；还有一个一致性测试，要求它们都让数据库处于同样的状态。
结论：要紧的是往返次数，而不是语言；只往返一次时，Node 和 Rust 的差别在噪声范围内，
瓶颈变成了 Postgres 的 CPU。数字和决定见 [ADR 0009](../../../adr/0009-rust-rutas-calientes.md)。
这个函数已经接入服务器（迁移 200，见
[15.2](#152-移库快速路径只调用一次数据库)）；原型作为证据保留下来。
怎样重复它的测量见 [native/README.md](../../../../native/README.md)：

```bash
cd native/rust && cargo build --release && cd ../../apps/server
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/paridad.ts
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/medir.ts
```

`.github/workflows/capturas.yml` 拍摄手册用的截图，放到 `capturas` 分支
（见 [18](#18-手册用的截图)）。

### 15.1 性能：RF 扫码枪的速度

在现场，最能感觉到的是每次扫码后扫码枪要多久才有反应。`src/cli/bench-rf.ts`
逐条命令测量这个时间：在一个专用仓库（`R1`，1,500 个存储库位、
400 个拣货位、400 个商品）里串起一天的工作，由 **50 名真实作业员**（角色为
`operator` 的用户）来做：

开收货单 → 收货 → 下一个任务 → 上架 → 移库 → 码盘 →
整托移库 → 补货 → 拣货 → 开箱 → 包装 →
关箱 → 装车 → 盘点。

每条命令公布：

- 访问数据库的**查询数**和**往返次数**（不等响应就一起发出的查询算作一次往返）。
  这个数字和机器无关：用来比较一个改动前后的差别。
- **空载 p50 和 p95**（只有一个作业员）以及 **50 个并发**时的值。
- 负载期间 **Node 的 CPU**（100% = 一个完整的核）。

怎样运行：

```bash
pnpm --filter @almacen/server bench -- --rf                 # 只跑这一部分
BENCH_RF_SALIDA=rf.json pnpm --filter @almacen/server bench -- --rf   # 把测量结果存成 JSON
BENCH_RF_VER=pick.confirm pnpm --filter @almacen/server bench -- --rf # 打印某条命令的每个查询及其耗时
```

**预算。** 在 `src/cli/presupuestos-rf.json` 里：默认空载 p50
≤ 50 ms（p95 ≤ 100），50 个并发时 p50 ≤ 100 ms（p95 ≤ 300）。有两条命令
有自己的预算，原因写在文件里：收一行货（要计算上架建议；50 个并发时 ≤ 250 ms）
和码盘（≤ 200 ms）。在 CI 里这些行只做报告；正确性相关的行
（所有命令都顺利完成，库存账对平）则会阻止合入。

**2026 年 12 月 23 日的测量。** 机器：4 核（Intel Xeon
2.1 GHz）、16 GB、Linux，Postgres 16 在同一台机器上，Node 22；只有一个 Node 进程；
机器上还有其他进程在共用。两次完整规模测量的平均值（每条命令空载 40 个样本、
50 个并发 350 个样本）。时间单位为毫秒。

| 页面 | 命令 | 查询数 | 往返次数 | 空载 p50 | 空载 p95 | 50 并发 p50 | 50 并发 p95 | Node CPU | 达标 |
|---|---|---|---|---|---|---|---|---|---|
| 收货（开单） | `receipt.open` | 15 | 11 | 3 | 4 | 43 | 65 | 118% | 是 |
| 收货 | `receipt.receive_line` | 39 | 25 | 21 | 26 | 216 | 265 | 70% | 是（单独预算） |
| 下一个任务 | `task.next` | 13 | 9 | 5 | 8 | 47 | 62 | 84% | 是 |
| 上架 | `putaway.confirm` | 26 | 14 | 6 | 8 | 69 | 91 | 111% | 是 |
| 移库 | `inventory.move` | 26 | 12 | 3 | 4 | 58 | 79 | 124% | 是 |
| 码盘 | `lpn.build` | 42 | 24 | 16 | 25 | 154 | 184 | 76% | 是（单独预算） |
| 整托移库 | `lpn.move` | 32 | 17 | 6 | 9 | 84 | 109 | 98% | 是 |
| 补货 | `replenish.confirm` | 26 | 14 | 4 | 6 | 68 | 103 | 114% | 是 |
| 拣货 | `pick.confirm` | 34 | 20 | 9 | 12 | 124 | 158 | 99% | **否**（50 并发时 p50 124） |
| 包装（开箱） | `pack.open` | 11 | 7 | 3 | 4 | 27 | 40 | 95% | 是 |
| 包装 | `pack.add` | 18 | 14 | 4 | 5 | 48 | 65 | 101% | 是 |
| 包装（关箱） | `pack.close` | 21 | 12 | 8 | 14 | 65 | 86 | 89% | 是 |
| 扫码装车 | `load.scan` | 18 | 11 | 8 | 11 | 69 | 90 | 68% | 是 |
| 盘点 | `count.submit` | 19 | 15 | 5 | 6 | 62 | 79 | 88% | 是 |

怎样读这张表：

- **空载时全部达标，而且余量很大**（最慢的是收货，21 ms）。
- **50 个并发时，瓶颈是 CPU。** Node 进程用满一个核（Node CPU 那一列），
  Postgres 用另外三个。所以拣货停在 124 ms。要支持 50 名或更多作业员，
  下一步该试的是给更多 CPU：把 Postgres 放到另一台机器上，或者在代理后面跑两个服务器实例
  （迁移已经为此加了锁）。这两种方案都还没有测过。
- 在同一台机器上，往返次数影响较小（每次只要零点几毫秒）；数据库在另一台机器上时影响就大得多
  （每次往返要花网络的时间，局域网里是 0.5 到 2 ms）。

**优化了什么（2026 年 12 月）**，规则和提示信息都没有改：

| 命令 | 查询数 | 往返次数 | 50 并发 p50 / p95 |
|---|---|---|---|
| `receipt.receive_line` | 116 → 39 | 104 → 25 | 358 / 415 → 216 / 265 |
| `pick.confirm` | 35 → 34 | 24 → 20 | 145 / 219 → 124 / 158 |
| `lpn.build` | 47 → 42 | 40 → 24 | 162 / 196 → 154 / 184 |
| `count.submit` | 29 → 19 | 26 → 15 | 77 / 97 → 62 / 79 |
| `load.scan` | 20 → 18 | 17 → 11 | 81 / 107 → 69 / 90 |
| `pack.close` | 23 → 21 | 20 → 12 | 73 / 90 → 65 / 86 |
| `lpn.move` | 33 → 32 | 21 → 17 | 87 / 107 → 84 / 109 |
| `pack.add` | 21 → 18 | 18 → 14 | 51 / 66 → 48 / 65 |

- **按事务缓存多级设置**（`core/config.ts`）：一个商品的各个层级（商品-仓库、类别、品类、货主）
  用一个查询取出，而不是四个；已保存的值按层级读取，而不是按键读取：通用的每条命令读一次，
  每个商品或库位的读一次。修改设置、类别、品类或商品-仓库的命令会调用
  `forgetConfigCache(ctx.tx)`。
- **互不依赖的读取一起发出**（`Promise.all`）：上架建议、拣货、LPN、关箱、装车和预期重量。
  当错误的先后顺序很重要时，用 `core/settle.ts`：每个读取先存下自己的错误，
  再按原来的顺序抛出。`FOR UPDATE` 总是最先发出（`.execute()`），
  这样后面的读取看到的是已经锁住的行。
- **每条命令只读一次**：仓库（`warehouseForCommand`）、商品
  （`itemForCommand`）和不加锁的收货单，即使范围检查、审批和 handler 都要用，也只读一次。
- **关闭波次不用排队**：以前未完成任务少于 500 个时，每次拣货都会锁住波次，
  50 个拣货员就得排队。现在改成提交之后再检查一次（`core/after-commit.ts`）：
  最后一个确认的人已经能看到其他人的任务，由他关闭波次。试运行或导入时仍然保留锁。
- **自定义规则**在命令的第一次往返里读取（总线）。
- **索引**（迁移 160）：按仓库的近期拣货记录（用于上架时的 ABC 分类），以及按组织的通用设置。

要衡量一个改动：在同一台机器上、没有其他重负载进程时，改动前后各运行一次
`pnpm bench -- --rf`，先比较查询数和往返次数这两列（与机器无关），再比较时间。

### 15.2 移库快速路径（只调用一次数据库）

`inventory.move` 是现场用得最多的命令。从迁移 200 开始，
常见场景（没有批次、序列号、封锁或特殊规则）只需**调用一次**函数
`wms.mover_rapido()` 就能记账，而且在总线的同一个事务里。总线本身不变：
它校验输入，检查权限、仓库和用户，带着幂等键打开日志，最后再关闭日志。


```
bus (zod, permiso, almacén, bitácora)
  └─ handler de inventory.move (modules/inventory.ts)
       ├─ moverRapido() (core/mover-rapido.ts)
       │    1. revisa sin ir a la base: interruptor, ensayo, lote/serie/dueño
       │       escaneado, reglas de destino en código, reglas propias
       │    2. SELECT wms.mover_rapido(...)          ← 1 ida y vuelta
       │         ├─ caso común: escribe saldos, movimiento y evento
       │         └─ si no: {"normal": "<motivo>"} sin escribir nada
       └─ si el motivo dice "camino normal": applyMovement de siempre
```

（上图：总线 → inventory.move 的 handler → moverRapido() 先在不访问数据库的情况下检查开关、试运行、扫到的批次/序列号/货主、代码里的目的地规则和自定义规则；再执行一次 SELECT wms.mover_rapido(...)，即 1 次往返：常见场景直接写余额、流水和事件，否则返回 {"normal": "<原因>"} 且不写任何东西；原因表示“走普通路径”时，就执行原来的 applyMovement。）

- **结果永远一样。** 如果有任何不常见的情况，函数不会试图模仿它：它返回原因，
  handler 改走 `applyMovement`，给出和以前一样的结果或错误信息。最复杂的部分
  （温度、危险品、重量、体积、尺寸、货架、存储组、自定义规则、安全规范）
  总是走普通路径。迁移 280 替换了 200 的函数：只要有一项尺寸就算实物限制，
  任何货架库位也一样，并且当组织配置了某条规范时会出现原因
  “按库位的安全规范”（6.5 节）。
- **开关：** 设置 `inventory.move_fast_path`（组织或仓库，默认开启）。
  关闭时，移库的行为和以前完全一样，也不会多花一个查询。要在某个仓库关闭它：

  ```bash
  # setting.set 命令
  { "key": "inventory.move_fast_path", "scopeKind": "warehouse", "scopeCode": "CEDIS1", "value": false }
  ```
- **守护它的测试**（随服务器的整套测试一起运行）：
  - `test/mover-paridad.test.ts`：两份完全相同的数据库，一份关闭快速路径，一份开启，
    走同样的步骤（310 条常见流水和 50 多个特殊案例，每种原因一个或多个，
    包括迁移 280 的安全规范）。要求每一步结果或错误相同、走了预期的路径，
    并且最后数据库完全一致（余额、账本、日志、事件、失败记录和审计）。
  - `test/mover-guardia.test.ts`：如果有人改了 TypeScript 里移库的某项校验
    （`applyMovement`、`core/location-rules.ts`、
    `core/owner-scope.ts`、`core/custom-rules.ts`、`core/storage-groups.ts`、
    handler 里的查找）而没有为快速路径检查它，就会失败。

**怎样新增或修改一条移库规则**（`src/core/mover-rapido-reglas.ts` 的文件头有更详细的说明）：

1. 像平常一样在 TypeScript 里改。
2. 运行 `pnpm exec vitest run test/mover-guardia.test.ts`：它会告诉你哪个函数变了，以及它的新指纹。
3. 决定快速路径怎样处理它。最简单、也永远正确的做法是把这种情况送到普通路径：
   在一个新迁移里替换（`CREATE OR REPLACE`）`wms.mover_rapido_hechos` 和
   `wms.mover_rapido_motivo`，从最新含有它们的迁移（目前是 280）复制过来，
   再加上带自己原因的条件。如果这条规则不可能影响移库（例如只在收货时适用），
   把它声明为 `no_aplica` 就够了。
4. 在 `REGLAS_MOVER` 里声明它，并把新指纹复制到 `FUNCIONES_VIGILADAS`。
5. 在 `test/mover-paridad.test.ts` 里加一个触发它的步骤，然后运行这两个测试。

**2026 年 12 月 23 日的测量**（和上面同一台 4 核机器，
与其他进程共用；完整运行 `pnpm bench`，先用
`BENCH_CAMINO_RAPIDO=0`，紧接着开启）：

| 测量项 | 关闭（和以前一样） | 开启 |
|---|---|---|
| 50 个并发下的 10,000 条流水 | 每秒 615 条 | 每秒 925 条 |
| 50 个并发下移库的中位数 / p95 | 78 / 111 ms | 51 / 77 ms |
| bench-rf：查询数 / 往返次数 | 26 / 12 | 10 / 6 |
| bench-rf 50 并发 p50 / p95 | 85 / 109 ms | 55 / 73 ms |
| bench-rf：50 并发时 Node 的 CPU | 121% | 73% |
| bench-rf 空载 p50 / p95 | 7 / 10 ms | 9 / 12 ms |

“空载”那一行反而更差，是测量方式造成的：60 个连接的连接池轮流使用，
45 个样本每一个都落在一个还没运行过这个函数的连接上，于是要付一次编译和生成执行计划的代价
（5 到 9 ms）。预热之后连续执行，移库只要 3.5 到 4 ms，而普通路径是 6 到 8 ms。
在你的机器上比较：

```bash
BENCH_CAMINO_RAPIDO=0 pnpm --filter @almacen/server bench -- --rf   # 关闭
pnpm --filter @almacen/server bench -- --rf                          # 开启
```

细节、每个决定的理由以及后续可能的工作：[ADR 0009，
更新](../../../adr/0009-rust-rutas-calientes.md#actualización-ola-6-se-conectó-la-función-sql-de-mover)。

### 15.3 自动生成的文档

**哪些是自动生成的。** `pnpm docs:generate`（`apps/server/src/cli/docs.ts`）
根据代码写出 `docs/MAPA.md`、`docs/openapi.json`、整个
`docs/referencia/` 目录（每个模块一页，列出每条命令和查询、带类型和示例的输入、权限、审批、
是否破坏性，以及在其代码里能看到的错误；设置目录；默认的权限和角色；
按领域分的表、列和实体关系图，读取自一个刚迁移好的临时数据库；
outbox 的事件和设备契约）、`docs/CAMBIOS.md`（来自提交信息，按天分组）
以及用户手册里扫码枪的步骤表，外加根目录下的 `MAPA-DEL-REPO.md` 和 `llms.txt`
（快速阅读用，见 [docs/lectura.md](../../../lectura.md)）。它们都带“不要手工编辑”的提示，
GitHub 也把它们标为生成文件（`.gitattributes`）。每次 push 到不是 `main` 也不是
`capturas` 的分支时，`.github/workflows/docs.yml` 工作流会重新生成，如果有变化，
就在同一个分支上提交 `docs: regenerada`（用的是工作流的令牌，
它不会触发其他工作流，所以不会形成循环）；因此 push 之后，先 `git pull` 再继续。
在 `main` 上什么都不写：`test` job 运行 `pnpm docs:check`，如果有东西过时、
多出一页，或者某条命令、查询或设置没有说明，它就会失败（提示会说是哪个）。
每张表的说明来自它的 `COMMENT ON TABLE`（迁移 210）；新表要在它自己的迁移里带上说明。
要在你的机器上生成，需要 Postgres（`TEST_ADMIN_DATABASE_URL` 或
`DOCS_ADMIN_DATABASE_URL`）和 git 历史；如果两个分支合并时在某个生成文件上冲突，
不要手工解决：运行 `pnpm docs:generate` 再提交。

**哪些仍然手写。** 手册（用户、管理、技术、无障碍和设备）、`docs/procesos/` 里的指南、
`integraciones.md`、`migracion.md`、ADR、`AGENTS.md`、每个包的 README 和各种索引
讲的是原因、分步操作和决定；这些不是从代码里来的。
当一个改动涉及某个流程时，在同一个提交里更新它的手册，并用生成的参考文档
（或你的改动带来的 `docs/referencia/` diff）看哪些名称、字段、权限或设置变了。
`CAMBIOS.md` 每次提交都会变，所以工作流不会只为它单独提交：它会和下一次文档改动一起更新，
`docs:check` 接受在最后一次改动它的提交之前生成的版本
（那次提交不可能把自己也列进去）。

## 16. 备份、恢复和运维

```mermaid
flowchart TD
  A(["每天 pg_dump -Fc"]) --> B["respaldo-externo.sh：用 age 加密，<br/>上传到带 Object Lock 的 S3"]
  P(["归档的 WAL：PITR"]) --> Q["restaurar-a-un-instante.sh"]
  B --> C["在另一台机器上运行<br/>verificar-respaldo-externo.sh"]
  C --> D["restaurar-respaldo.sh 恢复到<br/>新数据库，绝不覆盖"]
  Q --> E
  D --> E["pnpm check：哈希链、余额<br/>和最小权限"]
  E --> F{"全部正常吗？"}
  F -->|是| G(["备份可信"])
  F -->|否| H(["别信那份备份：<br/>OPERACION.md"])
```

生产环境的一切（用 Docker Compose 的 `backup` 配置做备份、恢复到新数据库、升级、监控、
轮换密钥和密码，以及从事故中恢复）都在 [docs/OPERACION.md](../../../OPERACION.md) 里。
维护代码的人需要知道的要点：

- `pg_dump -Fc` 备份一切：数据、队列、outbox 和审计。
- `scripts/restaurar-respaldo.sh <archivo> <base nueva>` 永远不会写到已有的数据库上，
  最后会运行 `check`。
- 迁移在启动时自动运行（`MIGRATE_ON_START`，默认开启），
  并用一把 Postgres 锁保证两个实例不会同时迁移。
- 异地备份：`scripts/respaldo-externo.sh`（镜像 `docker/backup/Dockerfile`，
  服务 `backup-externo`）用 age 公钥加密，上传到带 Object Lock 的 S3；
  `scripts/verificar-respaldo-externo.sh` 在另一台机器上下载、解密并恢复。
  PITR：`docker-compose.pitr.yml`（WAL 归档）和 `scripts/restaurar-a-un-instante.sh`；
  `scripts/prueba-pitr.sh` 是 CI 运行的端到端测试（`pitr` job）。

### 16.1 有人闯进服务器时的防线

```mermaid
flowchart TD
  A(["拿到应用连接的攻击者"]) --> B{"他想做什么？"}
  B -->|DELETE、TRUNCATE、DROP、<br/>停用触发器| C(["42501：没有权限"])
  B -->|用偷来的账户做<br/>大量破坏性操作| D(["用户被冻结并发出提醒"])
  B -->|加密或清空磁盘| E["服务器之外的备份，<br/>不可变且加密"]
  E --> F(["恢复到攻击<br/>之前的某个时刻"])
  B -->|重放一个集成签名| G(["签名已用过：拒绝"])
```

按访问级别划分的威胁模型在 [docs/seguridad.md](../../../seguridad.md)。
给维护代码的人：

- **数据库最小权限。** `db/migrate.ts` › `grantAppRole` 让应用的角色
  （`APP_DB_ROLE`，默认 `wms_app`）只有 `SELECT, INSERT,
  UPDATE`，别的都没有：没有 `DELETE`、`TRUNCATE`、`TRIGGER`、`REFERENCES`，
  在各个模式上也没有 `CREATE`。它不是任何表的所有者，所以不能 `DROP`、
  `ALTER`，也不能停用触发器。`core/privilegios-db.ts` 负责检查（`cli/check.ts` 和
  `GET /api/doctor` 会用到），`test/seguridad-ataques.test.ts` 用应用的连接逐个尝试这些攻击，
  并期待得到 `42501` 错误。
- **异常活动。** `core/anomalias.ts` 定义阈值（设置 `security.anomaly_*`），
  在 `wms.command_log` 和 `wms.security_event`
  （迁移 170：登录失败和导出，只追加）里计数，并生成提醒 + `security.anomaly` 事件。
  它用 `registerPeriodic` 每分钟运行一次（`modules/security.ts`）。
  一条会归档或修改权限的新命令，只要遵循命名约定（`*.archive`、`user.*`、`role.*`、
  `apikey.*`、`setting.*`）就会被自动纳入；否则把它加进 `COMMAND_PATTERNS`。
- **集成。** HMAC 签名用 `safeEqual` 比较（常量时间），时间窗口 5 分钟，
  一个已用过的签名不能配另一个 `message_id` 再用（`inbox_message.signature_sha256`，唯一索引）。
- **MFA。** `security.mfa_required_roles` 接受 `"*"`（任何拥有全部权限的人）；
  如果已经开启了 MFA，`me.mfa_begin` 会要求输入当前的验证码。

### 16.2 可观测性

日志、链路追踪、错误追踪和指标，不需要任何付费服务：只靠应用和 Postgres 就全部能用，
每个外部组件（OpenTelemetry 采集器、Prometheus、Grafana、Sentry 或 GlitchTip）
都用一个变量开启。代码在 `apps/server/src/obs/`。

**以前有什么，新增了什么（第 7 轮）。** 以前已经有命令日志（`wms.command_log`）、
失败记录（`wms.command_failure`）、链式审计（`wms.audit_log`）、安全事件（`wms.security_event`）、
设备日志（`wms.device_journal`）、webhook 投递记录（`wms.webhook_delivery`）、
`GET /api/doctor` 和 `pnpm check`。缺的是：意外错误只用 `console.error` 输出
（没有格式也没有上下文），没有一个能把请求和它的命令、事件、任务串起来的编号，
网页、扫码枪和网关的错误到不了服务器，也没有指标。

```mermaid
flowchart LR
  W(["网页或扫码枪"]) -->|"POST /api/commands/..."| M["observeHttp：开启链路，<br/>响应 x-trace-id"]
  M --> B["总线：分步计时<br/>准备、handler、commit"]
  B -->|"set_config wms.trace_id"| DB[("command_log、command_failure、<br/>outbox_event、job：trace_id")]
  DB --> K["Worker：任务沿用<br/>同一条链路"]
  B --> L["JSON 日志<br/>（stdout）"]
  B --> E["error_group<br/>（失败时）"]
  W -->|"浏览器错误<br/>POST /api/client-errors"| E
  G(["网关"]) -->|"POST /api/devices/errors"| E
  B --> R["内存里的步骤<br/>（view.trace）"]
  R -.->|"设了 OTEL_EXPORTER_OTLP_ENDPOINT 时"| O(["OpenTelemetry 采集器"])
  E -.->|"设了 SENTRY_DSN 时"| S(["Sentry 或 GlitchTip"])
  P(["Prometheus"]) -->|"GET /metrics"| X["metricas.ts"]
```

**JSON 日志（`obs/log.ts`）。** 每个事件在标准输出写一行 JSON（错误和警告写到 stderr），
可直接用于 Docker、systemd、Loki 或 CloudWatch。字段：`time`、`level`、`msg`、`traceId`，
以及视事件而定的 `orgId`、`user`（内部 id）、`command`、`ms`、`result` 和 `code`。事件类型：
`comando`（每条命令一条：成功的记在 debug，被拒绝的记在 info，失败的记在 error）、
`comando_lento`（info，耗时达到 `LOG_SLOW_COMMAND_MS` 或以上的，默认 500）、`consulta`（debug）、
`peticion`（成功时 debug，被拒绝时 info，失败时 error）、`trabajo`、
`error_inesperado`、`worker_fallo`。为什么成功的记在 debug：
每把扫码枪每次扫码写一行日志，在 50 名作业员同时作业时让服务器多花了最多 14%
（用 `pnpm bench --rf` 测得）；指标则会把它们全部计数。命令的输入**不**记录
（里面可能有客户数据）。一切都经过 `redact()`：它隐藏名称敏感的字段
（密码、令牌、cookie、邮箱、电话、地址、银行卡……），并在文本中隐藏 `Bearer` 令牌、
`aa_` 密钥、设备令牌 `aad_`、`sk-` 密钥、邮箱和 URL 里的密码。
变量：`LOG_LEVEL`（`debug`、`info`、`warn`、`error`、`silent`；默认
`info`，测试里是 `silent`）和 `LOG_FORMAT`（`json` 或 `texto`）。

**链路追踪（`obs/trace.ts`）。** 每个 HTTP 请求都有一个 32 位十六进制的追踪号
（W3C 格式），通过 `AsyncLocalStorage` 传递：

- 它出现在**每个**响应的 `x-trace-id` 头里，也出现在错误的响应体里（`error.traceId`）。
  网页上显示为“追踪号：4f3a9c1e”（前 8 位；点一下就复制完整的），
  扫码枪把它放在错误下方，语音不会读出来。
- 如果调用方发来有效的 `traceparent`（W3C）或 `x-trace-id`，就沿用那条链路；
  格式奇怪的值会被忽略。
- 总线在设定组织的同一个查询里设定 `wms.trace_id`（不会多一次数据库往返）。
  `command_log`、`command_failure`、`outbox_event` 和 `job` 的 `trace_id` 列
  通过各自的 `DEFAULT` 自动取得它（迁移 240），移库快速路径的 SQL 函数也一样。
- worker 在 `job.trace_id` 所带的链路里运行每个任务；webhook 投递继承事件的链路，
  并把 `traceparent` 和 `x-trace-id` 发给接收方系统。
- 计时的步骤（span）：请求、`comando <nombre>`、`preparar`（校验、权限、日志）、
  `handler <nombre>`、`subcomando <nombre>`（`ctx.call`）、
  `commit`、`después del commit`、`consulta <nombre>` 和 `trabajo <tipo>`。
  内存里保留最近 `TRACE_BUFFER_SIZE` 条链路（1000），供
  `view.trace` 使用。设了 `OTEL_EXPORTER_OTLP_ENDPOINT` 时，还会通过 OTLP/HTTP（JSON）
  分批发给采集器（`obs/otlp.ts`，不依赖 OpenTelemetry 的包；也支持
  `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`、
  `OTEL_EXPORTER_OTLP_HEADERS` 和 `OTEL_SERVICE_NAME`）。如果采集器没有响应，
  这些批次就直接丢弃，不会拖慢任何人。

**错误追踪（`obs/errores.ts`，表 `wms.error_group`）。** 每个错误按它的指纹分组：
来源、错误码、位置（命令、页面或设备）、去掉数字、id 和引号内文字的消息，
以及去掉行号和网页文件哈希的堆栈第一行。分组保存次数、首次和最近一次出现的时间、
最近 5 个追踪号、最后一个用户和版本。级别：`error`（故障：500、网页异常、
设备掉线、任务重试耗尽）和 `aviso`（命令的业务拒绝：
没有库存、没有权限、数据无效）。来源：

| 来源 | 谁发来 |
|---|---|
| `servidor` | 总线（`obs/comandos.ts`），每条失败的命令一次；`app.onError`，命令之外的故障；提交之后的任务 |
| `worker` | 最后一次重试的任务；worker 里出故障的部分（每 5 分钟最多一次） |
| `web`、`pistola` | `apps/web/src/lib/errores.ts`：浏览器里未捕获的错误和 API 的 500 故障，通过 `POST /api/client-errors`（只限有会话的请求，按 IP 限流 `CLIENT_ERROR_RATE_PER_MINUTE`，默认 30，最大 16 KB，路径不带 `?consulta`） |
| `gateway` | `apps/gateway`：日志里的每个 `ERROR`，带设备令牌通过 `POST /api/devices/errors` 发来（同一条消息每分钟一次，每分钟最多 30 条） |

写入永远不会拖慢用户：它不等待结果，同一个错误的突发会合并成一次写入。
消息和堆栈在保存前用 `redactText` 清理。已解决的分组如果再次出现，会自动重新打开。
可选：设了 `SENTRY_DSN`（Sentry 或 GlitchTip，后者是开源的，格式相同）时，
`error` 级别的错误也会发到那里，每个指纹每分钟最多一次，只带内部 id。

查询和命令（`modules/observabilidad.ts`；权限 `support.view` 和
`support.resolve`，默认角色 `support`“Soporte técnico”（技术支持）；
技术性的消息有意不向 `view.*` 开放）：

- `view.errors`（{ level, source, search, includeResolved, sinceHours, limit }）
  → 分组，带 `trace_id`、`where`、`username`、`message`、`count`、
  `first_seen_at`、`last_seen_at`。没有组织的错误只有拥有 `*` 的人能看到。
- `view.trace`（{ traceId }，完整的或前 8 位）→
  `commands`、`failures`、`events`、`jobs`、`errors` 和 `steps`（名称、开始时间
  和耗时，单位 ms）。只有数据库确认这个追踪号属于该组织时，才显示内存里的步骤。
- `error.resolve`（{ fingerprint, note }）。

**指标（`obs/metricas.ts`，`GET /metrics`）。** Prometheus 文本格式，不依赖任何包。
设了 `METRICS_TOKEN` 时要求 `Authorization: Bearer`；没有令牌时，只响应本机，
或者不经代理而来的私有 IP（`METRICS_ENABLED=false` 关闭它）。生产环境里，如果缺少令牌，`GET
/api/doctor` 会提醒。指标：

| 指标 | 测量什么 |
|---|---|
| `wms_command_duration_seconds{command,result}` | 每条命令的直方图（1 ms 到 10 s）；`result` = ok、error、replayed、dry_run、pending_approval |
| `wms_command_errors_total{command,code}` | 按错误码统计的失败命令 |
| `wms_query_duration_seconds{query,result}` | 查询的直方图 |
| `wms_http_requests_total{method,status}` | 按类别（2xx、4xx、5xx）统计的请求 |
| `wms_errors_total{source,level}` | 按来源统计的已追踪错误 |
| `wms_outbox_pending`、`wms_outbox_oldest_seconds` | outbox 队列和最早事件的时长 |
| `wms_jobs{status}`、`wms_jobs_finished_total{kind,result}` | 排队中或运行中的任务，以及已完成的任务 |
| `wms_worker_runs_total{loop,result}`、`wms_worker_last_ok_timestamp_seconds{loop}` | worker 的循环次数，以及每个部分最近一次成功的时间 |
| `wms_error_groups_open`、`wms_database_up` | 24 小时内未解决的错误，以及数据库是否有响应 |
| `process_resident_memory_bytes`、`process_uptime_seconds`、`nodejs_eventloop_delay_p99_seconds` | 内存、运行时长和事件循环延迟 |

不存在的命令名或查询名统一记为 `desconocido`，这样谁都造不出虚构的序列。
任何标签都不带个人数据。

**Docker Compose 的 `observabilidad` 配置**（默认关闭）：
`docker compose --profile observabilidad up -d` 启动一个 OpenTelemetry 采集器
（`docker/observabilidad/otel-collector.yaml`）、用来看链路的 Jaeger、Prometheus
（`prometheus.yml`，读取 `app:8080/metrics`），以及已经装好“almacen-abierto”看板的 Grafana
（每分钟命令数、每条命令的 p95 延迟、按错误码和来源的错误、outbox、任务、worker 和服务器延迟）。
在 `.env` 里设 `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`
和 `GRAFANA_ADMIN_PASSWORD`。端口（3000、9090、16686）只监听
`127.0.0.1`。镜像都固定了版本；这个配置里的镜像不在 CI 里测试。

**对速度的影响。** 成功的命令不会多一次数据库往返：追踪号放在原本就用来设定组织的那个查询里。
只是在内存里多几个步骤，加上直方图里的一次累加；日志行只有在 debug 级别或命令变慢时才会拼出来。
失败的命令会多写一次 `error_group`，而且不等待。用
`pnpm bench --rf` 测得（扫码枪的 14 条命令，同一台电脑，第 7 轮）：
14 条命令的查询数和往返次数都和以前一样，在最接近的几次测量中延迟高 3% 到 5%
（例如 `inventory.move` 空载 12.1 ms，对比 10.6 到 12.1 ms；50 个并发时 p50 为 67，
对比 60 到 65 ms），在那台机器的噪声范围内——它在两次没有任何改动的测量之间也会差到 15%。
如果每条命令的日志行记在 info 级别，50 个并发时开销会升到 7% 到 14%：所以放在 debug。

**给写代码的人。** 用 `obs/log.ts` 的 `logger`，服务器里永远不要用
`console.log`；用 `span('nombre', attrs, fn)` 给一个步骤计时；需要让技术支持看到的错误用
`trackError(sql, {...})`。测试在 `apps/server/test/observabilidad.test.ts`。

### 16.3 AI 助手：白名单、确认和拦截

助手（聊天机器人）是进入系统的又一扇门，所以除了总线的锁之外，它还有自己的锁。
给用户的详细说明和按角色的表格见[聊天机器人手册](../../../manuales/chatbot.md#seguridad-qué-puede-y-qué-no-por-rol)。

- **白名单，而不是黑名单。** `apps/server/src/modules/ai-seguridad.ts`
  声明了 `CHAT_COMMANDS`（每条命令带用途：`propone`、`ensayo` 或
  `interno`）、`SCENARIO_COMMANDS`（只用于场景计划，执行后会撤销）和 `CHAT_QUERIES`。
  `NUNCA` 是第二道网（前缀如 `user.`、`role.`、`setting.`、`import.`、
  `safety_exception.`、`device.`、`flow.publish`），优先于一切。
  `revisarComando(services, nombre, uso)` 还会拒绝破坏性的命令和会返回机密的命令。
  新命令在有人把它加进名单之前都进不了聊天；测试
  `test/chatbot-seguridad.test.ts` 检查名单和 `NUNCA` 不冲突。
- **真实用户。** 所有读取都是 `runQuery(sql, registry, actor, …)`，
  所有执行都是 `bus.execute(actor, …)` 或带 `dryRun` 的试运行，
  永远以这个人的身份执行（权限、范围、按组织和货主的 RLS、审批）。
  只有 `kind = 'user'` 的执行者能使用聊天。
- **确认。** `saveProposal` 在 `wms.ai_chat_log.proposal` 里保存：一个 32 字节随机令牌的
  SHA-256 指纹（`tokenHash`）、内容的指纹（`contentHash`，由组织、人员、命令和按键排序的输入算出）
  以及 `expiresAt`。页面只收到一次令牌。
  `confirmProposal` 只接受 `{ proposalId, token, confirmText }`
  （`.strict()`），并在
  `pg_advisory_xact_lock(hashtextextended('chat:<id>', 0))` 之下检查所有者、令牌（`timingSafeEqual`）、
  指纹、白名单、试运行、是否过期以及是否已用过。场景计划遵循同样的规则（`runScenarioPlan`）。
- **数据就是数据。** `asData()` 把读到的内容包在 `<datos>` 里，并转义
  `<`；负责提议命令的那一步不接收数据库里的数据。`explainErrorAi` 和 `suggestMappingAi`
  也会把来自外部的错误和列名包起来。
- **上限。** `conTopes()` 把每一轮限制在 4 次模型调用、100 000 个输入字符
  和 60 000 个输出字符。按人（每分钟和每天）和按组织的配额在 `checkLimits` 里；
  单条消息最多 8000 个字符。`/api/ai/*` 路由都经过 `guardedAi`，规则相同。
- **机密。** `sinSecretos()` 去掉任何名字看起来像机密的环境变量的值
  （`KEY`、`SECRET`、`TOKEN`、`PASSWORD`……），以及 `obs/log.ts` 的
  `redactText()` 能识别的内容；它作用于响应、错误和日志的每一行
  （`proposal` 除外，它是将要执行的内容，由它的指纹保护）。
- **日志。** 每次拦截都是一行 `kind = 'bloqueo'`（迁移 300），
  带 `result.motivo` 和 `result.detalle`。要查看这些尝试：
  对 `view.ai_chat_log` 传 `{ "kind": "bloqueo" }`。

要让助手能提议一条新命令：把它连同用途和它为什么安全的理由（一条记录、可以撤销、由人确认）
加进 `CHAT_COMMANDS`，在 `test/chatbot-seguridad.test.ts` 里加一个案例，
并在聊天机器人手册的表格里加一行。

## 17. 配方：怎样加东西

在用任何配方之前：代码要简单，用西班牙语写注释，名字用英语，
SQL 一律用 `sql\`…\``, nada de `DELETE`（即一律用 sql 标签模板，不要 DELETE），每条命令一个测试。
如果是你自己仓库的个性化需求，而不是对所有人都有用的东西，
就放在 `src/local/` 里做。

### 17.1 一条命令

```mermaid
flowchart LR
  A(["src/modules 里的 r.command"]) --> B["zod 模式、scope、<br/>needsApproval、destructive"]
  B --> C["把权限加到角色上"]
  C --> D["测试：顺利路径、异常<br/>和权限反向测试"]
  D --> E["pnpm docs:generate"]
  E --> F{"CI 绿了吗？"}
  F -->|没有| D
  F -->|绿了| G(["可以合并"])
```

1. 选好模块（`src/modules/<proceso>.ts`），或者新建一个带
   `registerX(r)` 的模块，并把它加进 `modules/index.ts` 的 `coreModules`。
2. 像 3.2 那样用 `r.command({...})` 声明命令。如果它移动库存，
   就用 `applyMovement`；如果它读取一条可调整的规则，就用 `resolveSetting`。
3. 如果是敏感操作，加上 `needsApproval` 和/或 `destructive: true`。
4. 把权限加到相应的角色上（基础角色在
   `modules/security.ts`；`admin` 拥有 `*`）。
5. 在 `apps/server/test/<proceso>.test.ts` 里测试：顺利路径、每种异常，
   以及权限的反向测试。
6. `pnpm docs:generate` 更新 MAPA.md 和 openapi.json（CI 要求这样做）。
7. 在你把它加进白名单之前，AI 助手**看不到**它
   （见 [16.3](#163-ai-助手白名单确认和拦截)）。

一个小例子：因为冷库的温度报警，冻结某个库区里所有批次的库存
（完整案例见[冷链手册](frio.md)）。

```ts
r.command({
  name: 'camera.excursion_hold',
  description: 'Retiene los lotes de una cámara por una excursión de temperatura, con motivo.',
  input: z.object({ warehouseCode: code, zoneCode: code, reason: z.string().min(5).max(300) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    // 找出该库区里有余额的批次，用核心命令把它们冻结。
    const lots = await ctx.tx<{ sku: string; lot_code: string }[]>`
      SELECT DISTINCT it.sku, l.lot_code
      FROM wms.inventory_balance b JOIN wms.location loc ON loc.id = b.location_id
      JOIN wms.zone z ON z.id = loc.zone_id JOIN wms.item it ON it.id = b.item_id JOIN wms.lot l ON l.id = b.lot_id
      WHERE b.org_id = ${ctx.orgId} AND z.code = ${i.zoneCode} AND b.qty > 0`;
    for (const l of lots) await ctx.call('lot.hold', { sku: l.sku, lotCode: l.lot_code, reason: i.reason, reasonCode: 'TEMPERATURA' });
    await ctx.emit('camera.excursion', { zone: i.zoneCode, lots: lots.length });
    return { held: lots.length };
  },
});
```

（这是文档里的例子：复制之前，先在迁移文件里核对表名和列名。）

### 17.2 一个 RF 流程

```mermaid
flowchart LR
  A(["BASE_FLOWS 里的对象"]) --> B["taskKind、expect、setup 和 done"]
  B --> C["rf-pasos.ts 里的案例和预算"]
  C --> D["pnpm docs:generate：<br/>手册里的表格"]
  D --> E["ui 测试，关键流程加 e2e"]
  E --> F(["完成"])
  A -.->|只是改一个现有的| G(["在“个性化设置”里建变体，不用写代码"])
```

1. 在 `modules/ui.ts` 的 `BASE_FLOWS` 里加一个对象。`id` 必须唯一，
   `command` 必须存在，每个 `field` 都必须是该命令输入里的字段。
   例子：真实的 `move` 流程：

   ```ts
   {
     id: 'move', title: 'Mover', icon: '↔️', command: 'inventory.move', permission: 'inventory.move', repeat: true,
     steps: [
       { field: 'fromLocationCode', label: 'Escanea la ubicación origen', input: 'scan' },
       { field: 'sku', label: 'Escanea el artículo', input: 'scan' },
       { field: 'lotCode', label: 'Lote', input: 'scan', optional: true, showIf: 'item.lot' },
       { field: 'qty', label: 'Cantidad', input: 'number' },
       { field: 'toLocationCode', label: 'Escanea la ubicación destino', input: 'scan' },
     ],
     done: 'Movidas {result.qty|qty} pzas de {sku}[ lote {lotCode}] de {fromLocationCode} a {toLocationCode}.',
   },
   ```
2. 如果它处理任务，设 `taskKind`（`pick`、`putaway`、`count`、`replenish`、
   `yard_move`），并用 `expect`/`prefill` 让扫码按任务来引导；如果它要先打开某样东西
   （一张收货单），就用 `setup`。
3. 给它一条 `done` 消息（做了什么），并用 `showIf` 或 `extra` 标出不总是适用的可选步骤
   （只能用于可选步骤；测试会检查）。
4. 把它的案例加进 `src/docs/rf-pasos.ts`，把预算加进
   `test/rf-pasos.test.ts`；运行 `pnpm docs:generate` 生成手册里的表格。
   在 `test/ui.test.ts` 里测试这个流程存在、它的字段属于该命令；
   如果是关键流程，再在 `apps/e2e/tests/` 里加一个完整走查。
5. 如果你只是想为自己的仓库改一个现有流程，不要碰代码：用**流程设计器**（13.8）、
   **个性化设置**里的变体（`ui.rf_variants`）或快捷方式（`ui.rf_speed`）。
6. 把流程加进 `src/docs/flujos-rf.ts` 的 `FLOW_REGIONS`（并在用户手册它所在的章节里加上
   `<!-- rf-diagrama-…:inicio -->` 标记），这样它的流程图才会生成；`pnpm docs:check` 要求这样做。

### 17.3 一项设置

```mermaid
flowchart LR
  A(["defineSetting：key、default、<br/>schema 和 scopes"]) --> B["在 handler 里 resolveSetting"]
  B --> C["出现在“设置”和 /api/meta 里"]
  C --> D{"改变现有的行为吗？"}
  D -->|是| E(["记到 DECISIONES.md 里"])
  D -->|否| F(["完成"])
```

```ts
export const MI_AJUSTE = defineSetting({
  key: 'outbound.max_lines_per_tote',
  label: 'Líneas máximas por tote',
  description: 'Cuántas líneas caben en un tote al surtir a carrito. Vacío = sin límite.',
  default: null as number | null,
  schema: z.number().int().min(1).max(200).nullable() as never,
  scopes: ['org', 'warehouse', 'zone'],
});
// 在 handler 里：
const max = (await resolveSetting<number | null>(ctx.tx, ctx.orgId, MI_AJUSTE.key, { warehouseId, zoneId })).value;
```

这项设置会自动出现在**设置**页面和 `GET /api/meta` 里。仔细选择 `scopes`：
它们就是人们能设定这项设置的层级。如果默认值改变了现有的行为，
就记到 [DECISIONES.md](../../../DECISIONES.md) 里。

### 17.4 一条用代码写的规则

```mermaid
flowchart LR
  A(["带 registerCodeRule 的<br/>src/local/mi-regla.ts"]) --> B["loadLocalModules"]
  B --> C["evaluate 返回目录里的<br/>动作或 null"]
  C --> D{"抛出错误了吗？"}
  D -->|是| E["onError：ignore 或 block"]
  D -->|否| F(["在核心之后运行"])
```

1. 新建 `src/local/mi-regla.ts`，写一个调用 `registerCodeRule` 的 `ModuleRegistrar`
   （照抄 `src/local/ejemplo-regla.ts`，它先调用
   `unregisterCodeRule`，以便能重新加载）。
2. 把它加进 `src/local/index.ts` 的 `loadLocalModules()`。
3. 用 `get('item.sku')`、`get('location.contents.skus')` 等读取字段
   （和 `view.rule_catalog` 里的一样）。`db` 只能用来读。
4. 返回目录里的动作（`block`、`warn`、`require_approval`、
   `require_field`、`prefer_locations`……）或 `null`。
5. 如果你希望规则出错时不阻止作业，就设 `onError: 'ignore'`。
6. 像 `test/reglas-propias.test.ts` 里“regla en código”那样测试。

这条规则会以只读形式出现在**自定义规则**里，带它的日志。

### 17.5 一个迁移

```mermaid
flowchart LR
  A(["新的 NNN_nombre.sql"]) --> B["org_id、protect_table、RLS，<br/>不会变的加 forbid_update"]
  B --> C["pnpm db:migrate 和测试"]
  C --> D(["wms_app 获得权限，<br/>但不能删除"])
  A -.->|修改一个已执行的| X(["绝不：另建一个"])
```

1. 新建文件 `apps/server/src/db/migrations/NNN_nombre.sql`，用下一个编号
   （目前最新的是 `130_administracion.sql`）。**永远不要**修改已经执行过的迁移：另建一个。
2. 每张新表：`org_id uuid NOT NULL REFERENCES wms.organization(id)`、
   `SELECT wms.protect_table('wms.x'::regclass);`、带 `org_isolation` 的 RLS
   （6.1），如果保存货主，还要加 `090_owner_rls.sql` 里的货主策略。如果是一条不应该改变的记录，加上 `CREATE TRIGGER immutable BEFORE UPDATE …
   EXECUTE FUNCTION wms.forbid_update();`。
3. 要扩展一个共用的 `CHECK`（状态、流水类型、任务类型），用 `SELECT wms.extend_in_check('wms.tabla'::regclass, 'columna',
   ARRAY['nuevo']);`（迁移 080）：它会保留其他迁移加进去的值。
4. 运行 `pnpm db:migrate` 和测试；迁移结束时 `wms_app` 会获得权限，但不能删除。

```sql
-- 140_lecturas_camara.sql：冷库温度读数（示例）
CREATE TABLE wms.camera_reading (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  zone_id     uuid NOT NULL REFERENCES wms.zone(id),
  read_at     timestamptz NOT NULL,
  celsius     numeric NOT NULL,
  sensor_code text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
SELECT wms.protect_table('wms.camera_reading'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.camera_reading FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
ALTER TABLE wms.camera_reading ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.camera_reading
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
CREATE INDEX camera_reading_zone_time ON wms.camera_reading (zone_id, read_at DESC);
```

### 17.6 一个页面

```mermaid
flowchart LR
  A(["pages/MiPantalla.tsx"]) --> B["读用 useSession、useQuery，<br/>写用 command"]
  B --> C["PageHead、DataTable 和 ResultNotice"]
  C --> D["在 App.tsx 里加带权限的路由和菜单"]
  D --> E["在 pantallas.spec.ts 的 RUTAS 里加路由"]
  E --> F(["在手机、平板<br/>和电脑上测试过"])
```

1. `apps/web/src/pages/MiPantalla.tsx`。用 `useSession()`（选中的仓库和
   `can(permiso)`），用 `useQuery(nombre, entrada, habilitado)` 读，用
   `command(nombre, entrada)` 写；用 `ResultNotice` 显示结果
   （它会显示 `done`、`pending_approval` 和错误）。
2. `components/ui.tsx` 里的组件：`PageHead`（图标、标题和一行说明）、
   `DataTable`（搜索、排序和 CSV）、`Kpi`、
   `Notice`、`StatusBadge`、`Empty`。
3. 在 `App.tsx` 里：路由（`<Route path="/mi-pantalla" …>`）和菜单项，
   放在相应的分组里，并带上决定是否显示它的权限。只加你自己的那几行。
4. 把路由和它的标题加进 `apps/e2e/tests/pantallas.spec.ts` 的 `RUTAS`：
   这样它会在手机、平板和电脑上接受测试（没有 JavaScript 错误，
   也不会横向溢出）。
5. 如果现场每天都要用它，就把它加进截图清单。

最小结构（参照 `pages/Labor.tsx`）：

```tsx
export function MiPantalla() {
  const { warehouse, can } = useSession();
  const datos = useQuery('view.mi_consulta', { warehouseCode: warehouse }, !!warehouse);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const head = <PageHead icon="sliders" title="Mi pantalla">Qué hace, en una línea.</PageHead>;
  if (!warehouse) return <div>{head}<Notice kind="warn">Elige un almacén.</Notice></div>;
  return (
    <div>
      {head}
      <ResultNotice result={result} />
      <DataTable rows={datos.data ?? []} name="mi-pantalla" />
    </div>
  );
}
```

## 18. 手册用的截图

```mermaid
flowchart LR
  A(["合并到 main"]) --> B["capturas.yml：演示数据、<br/>模拟的作业日和 Playwright"]
  B --> C["每个变体：电脑、平板<br/>和手机"]
  C --> D[("capturas 分支：<br/>一个提交，每次替换")]
  D --> E(["GitHub 上的手册<br/>链接到它"])
  D --> F["pnpm capturas:bajar"]
  F --> G(["本地 docs/img，<br/>在 .gitignore 里"])
```

截图由 `.github/workflows/capturas.yml` 工作流拍摄：它灌入演示数据，模拟几天的作业，
启动服务器，用 `apps/e2e/playwright.capturas.config.ts` 在电脑（1366×860）、平板
（iPad Mini）和手机（Pixel 7）上走一遍应用。图片放在 `capturas` 分支
（只有一个提交，每次运行都替换），**永远不放进 `main`**。
手册和 README 用该分支的完整地址链接它们，
`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<nombre>.png?raw=true`，
这样不用复制就能在 GitHub 上看到。要离线阅读，
`pnpm capturas:bajar`（`scripts/bajar-capturas.sh`）把这个分支复制到
`docs/img/`，后者在 `.gitignore` 里。`pnpm docs:enlaces`
（`apps/server/src/cli/enlaces-docs.ts`，在 CI 里运行）检查每张被链接的截图格式正确，
如果有本地副本，还检查它存在；它也检查 README 和 docs 里的内部链接和锚点。约定：

```
<variante>/<tamaño>/<nombre>.png      (en la rama capturas; docs/img/ si la bajas)
  variante: estandar | farmacia | frio | moda | refacciones
  tamaño:   escritorio | tableta | celular
  nombre:   login, rf-menu, rf-recibir, rf-surtir, rf-contar, rf-mover, rf-mover-paso,
            menu-celular, apariencia y la ruta sin diagonal (inventario, tareas, pedidos…);
            chatbot-* y disenador-* (una por función, solo en estandar)
```

（即：在 capturas 分支里，下载后在 docs/img/ 里；变体为 estandar、farmacia、frio、moda、refacciones；尺寸为 escritorio（电脑）、tableta（平板）、celular（手机）；名称为 login、rf-menu 等，以及去掉斜杠的路由（inventario、tareas、pedidos……）；chatbot-* 和 disenador-* 每项功能一张，只在 estandar 里有。）

行业版的截图来自 `pnpm seed:nicho <nombre>`，使用各行业自己的主题。

助手（`chatbot-*`）和设计器（`disenador-*`）的截图来自
`apps/e2e/capturas/asistente-disenador.capturas.ts`，每项功能一张（清单在
`recorrido.ts`）。因为助手在不同环境里表现不同，Playwright 的配置会在同一个数据库上再启动两个服务器，
一个用 `APP_ENV=pruebas`（端口 8093，场景测试在那里会真正运行），
另一个用 `APP_ENV=produccion`（8094，那里执行操作需要输入 CONFIRMAR，场景会被拒绝），
两者都不跑迁移也不跑 worker。它们发布的内容在结束时恢复为出厂状态。

**新截图和 CI。** 拍一次截图要花大约 11 分钟的 Actions 时间，
所以截图工作流只在合入 `main` 时运行（或用“Run workflow”手动运行）。
在每次 push 的 CI 里，`pnpm docs:enlaces` 带着
`DOCS_CAPTURAS_FALTANTES=aviso` 运行：被链接但还不在 `capturas` 分支里的截图
只算警告，不算错误。发布完成后，截图工作流以严格模式运行 `pnpm docs:enlaces`：
如果某本手册链接了一张不存在的图片，这个工作流在 `main` 上就会变红。在本地，
`scripts/puerta-local.sh` 也会严格检查（需要先用 `git fetch` 拉下 `capturas` 分支）。
怎样手动运行：[apps/e2e/README.md](../../../../apps/e2e/README.md)。

## 19. 借助 AI 改造

```mermaid
flowchart LR
  A(["向 AI 提需求"]) --> B["给它 AGENTS.md 和<br/>下表里的文件"]
  B --> C["AI 在一个分支上改，<br/>最好在 src/local 里"]
  C --> D{"diff 里有 DELETE、拼接的 SQL、<br/>机密或新依赖吗？"}
  D -->|有| X["让它去掉"]
  X --> C
  D -->|没有| E["typecheck、lint、test，<br/>动了页面还要 build 和 e2e"]
  E --> F{"全绿吗？"}
  F -->|否| C
  F -->|是| G(["用演示数据试过再合并"])
```

任何助手（Claude、ChatGPT、Gemini、Copilot、Cursor）只要你给它上下文，都能帮上忙。
[AGENTS.md](../../../../AGENTS.md) 会告诉它哪些规则不能破坏、该去改哪个文件；
每次都把它给助手（Claude Code 会通过 `CLAUDE.md` 自动加载它）。

| 我想改…… | 要给它的文件 |
|---|---|
| 我仓库的一条规则，不写代码 | `docs/procesos/reglas-propias.md`、`view.rule_catalog` 的输出，以及一个你想拦截的情况的例子 |
| 一条用代码写的规则 | `AGENTS.md`、`src/local/ejemplo-regla.ts`、`src/core/custom-rules-schema.ts`、`test/reglas-propias.test.ts` |
| 在某条命令上多校验一点东西 | `AGENTS.md`、`src/local/index.ts`、命令所在的模块及其测试 |
| 一条新命令 | `AGENTS.md`、`docs/MAPA.md`、最相似的模块及其测试、`test/helpers.ts` |
| 一个 RF 流程 | `src/modules/ui.ts`（`BASE_FLOWS`）、`apps/web/src/rf/RfRunner.tsx` |
| 一个页面 | `apps/web/src/App.tsx`、一个相似的页面、`components/ui.tsx`、`apps/e2e/tests/pantallas.spec.ts` |
| 颜色和品牌 | `apps/web/src/lib/themes.ts`、`src/modules/ui.ts` 里的 `themeSchema` |
| 一个主题包（不碰代码改外观） | `docs/manuales/temas.md`（附有建议的提示词）、`docs/temas/plantilla.json`；用 `pnpm tema:validar` 校验 |
| 一个集成映射 | `docs/integraciones.md`、一条真实的示例消息，以及目标命令的模式（`GET /api/meta`） |
| 一个迁移 | `AGENTS.md`、`011_import_column_maps.sql`、`080_vas_tipos_y_estados.sql`（用于 `extend_in_check`） |

可以直接复制的指令示例：

- “读一下 AGENTS.md。在 local 层（src/local/）给 `inventory.adjust` 加一个 `before` 扩展，
  当商品属于 CONTROLADOS 类别时要求填写备注。不要动核心。在
  apps/server/test/local.test.ts 里写它的测试，只调用一次 createTestEnv。”
- “读一下 AGENTS.md 和 src/local/ejemplo-regla.ts。在
  `location.validate` 上写一条代码规则，禁止一个库位里放同一商品超过 3 个不同的批次。
  onError 设为 'ignore'。把它加进 loadLocalModules，并测试它会拦下第四个批次，
  同时放行盘点和更正。”
- “在 BASE_FLOWS 里加一个 RF 流程‘托盘换标’，调用
  `inventory.lpn_relabel`，步骤是扫描旧 LPN 和新 LPN。检查这些字段在命令的输入里确实存在，
  并在 ui.test.ts 里加上测试。”

接受改动之前：检查 diff（不能有 `DELETE`、拼接的
SQL、机密或新依赖），运行 `pnpm -r typecheck`、
`pnpm lint`、`pnpm test`，如果动了页面，还要运行 `pnpm --filter @almacen/web
build` 和 e2e。在一个分支上用演示数据（`pnpm db:seed`）试一遍。

## 20. 环境变量

全部在 `.env.example` 里。任何机密都不放进代码仓库，也不进审计记录。

| 变量 | 用途 | 默认值 |
|---|---|---|
| `POSTGRES_PASSWORD`、`WMS_APP_PASSWORD` | Docker Compose 创建数据库和 `wms_app` 角色时用的密码 | （必填） |
| `MIGRATION_DATABASE_URL` | 模式的所有者；只做迁移 | `DATABASE_URL` |
| `DATABASE_URL` | 应用，以 `wms_app` 身份连接（不能删除） | （必填） |
| `DATABASE_POOL_SIZE` | 每个进程的连接数 | 10 |
| `IMPORT_VALIDATE_CONCURRENCY` | 数据迁移的一批里同时试运行的行数（每行占用连接池里的一个连接） | 4 |
| `APP_DB_ROLE` | 授权时应用角色的名字 | `wms_app` |
| `PORT`、`HOST` | 监听在哪里 | 8080、0.0.0.0 |
| `WEB_DIST` | 编译好的 Web 应用所在目录 | `../web/dist` |
| `MIGRATE_ON_START` | 启动时执行迁移 | `true` |
| `WORKER`、`WORKER_ONLY` | 在这个进程里关掉 worker，或者只运行 worker | `true`、`false` |
| `SETUP_TOKEN` | 允许从网页创建组织；留空 = 只能用命令行（推荐） | 空 |
| `TRUST_PROXY` | 在你的代理后面读取真实 IP | `false` |
| `SECURITY_DESTRUCTIVE_MAX`、`SECURITY_DESTRUCTIVE_WINDOW_MINUTES` | 突发冻结 | 10 分钟内 30 次 |
| `RATE_LIMIT_PER_MINUTE`、`LOGIN_RATE_LIMIT` | 按 IP 的限流 | 600、20 |
| `DEVICE_RATE_LIMIT_PER_MINUTE` | 每台外部设备的请求上限（`/api/devices/*` 路由） | 1200 |
| `NODE_OPTIONS=--conditions=almacen-dist` | Docker 镜像里已经带了：使用编译好的设备契约 | （在镜像里） |
| `<SECRETO>_SECRET` | 每个端点的 HMAC 密钥（名字由你在 `secretEnv` 里自定，16 个字符以上） | — |
| `EDI_INBOX_DIR` | EDI 合作方的 SFTP 目录 | 空 |
| `WEBHOOK_ALLOW_PRIVATE` | 允许 webhook 发往本地网络 | `false` |
| `AI_PROVIDER`、`AI_BASE_URL`、`AI_MODEL`、`AI_API_KEY`、`ANTHROPIC_API_KEY` | 可选的助手（`anthropic`、`openai-compatible`、`simulado`）；用 Anthropic 时默认模型是 `claude-opus-5-5` | 关闭 |
| `AI_KEY_<NOMBRE>`、`AI_URLS_PERMITIDAS`、`AI_HOSTS_LOCALES`、`AI_RATE_LIMIT_PER_MINUTE`、`DOCS_DIR` | 聊天机器人：每个组织的密钥、允许的地址、什么算内网、每分钟上限和手册目录。见[聊天机器人手册](../../../manuales/chatbot.md#6-proveedores-cada-organización-elige-el-suyo) | 空、空、空、30、仓库里的 `docs/`（Docker 里是 `/app/docs`） |
| `ADMIN_PASSWORD` | `create-org` 不询问时使用的第一个管理员的密码 | 在终端里询问 |
| `LOG_LEVEL`、`LOG_FORMAT` | 日志的级别和格式（[16.2](#162-可观测性)） | `info`、`json` |
| `METRICS_TOKEN`、`METRICS_ENABLED` | `GET /metrics` 的令牌；`false` 关闭它 | 空（只限内网）、`true` |
| `OTEL_EXPORTER_OTLP_ENDPOINT`、`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`、`OTEL_EXPORTER_OTLP_HEADERS`、`OTEL_SERVICE_NAME` | 把链路发给 OpenTelemetry 采集器 | 关闭、`almacen-abierto` |
| `LOG_SLOW_COMMAND_MS` | 成功的命令耗时超过多少 ms 就以 info 级别写进日志（`comando_lento`） | 500 |
| `TRACE_BUFFER_SIZE` | 内存里为 `view.trace` 保留的近期链路数 | 1000 |
| `SENTRY_DSN` | 把错误也发到 Sentry 或 GlitchTip | 关闭 |
| `CLIENT_ERROR_RATE_PER_MINUTE` | 每个 IP 每分钟可上报的网页错误数 | 30 |
| `GATEWAY_LOG_FORMAT` | 设为 `json` 时设备网关输出 JSON 日志 | 文本 |
| `TERMINAL_*` | 终端模式（VT100/VT220 扫码枪）：SSH 端口、屏幕配置档、重音、按键、telnet 关闭、主机密钥。完整清单见[管理手册 13.5](../administracion/estandar.md#135-终端模式带-vt100vt220-仿真器的扫码枪ssh-或-telnet) 和 [13.10](#1310-终端模式不用浏览器的-vt100vt220-扫码枪) | 见表 |
| `TEST_ADMIN_DATABASE_URL`、`TEST_DATABASE_NAME` | 测试 | `postgres://postgres:postgres@localhost:5432/postgres`、`almacen_test` |

## 21. 技术术语表

| 术语 | 在这里的含义 |
|---|---|
| 命令 | 会写入的操作，有名字、模式、权限和 handler；在总线上运行 |
| 查询 | 有名字的读取（`view.*`、`report.*`） |
| 层 | `core`、`plugin` 或 `local`：是谁扩展了一条命令 |
| 幂等键 | 让重复执行一条命令不会重复产生效果的标识 |
| 试运行（`dryRun`） | 全部执行再撤销，不保存就能看到结果 |
| 流水 | 从来源到目的地的一条不可变的库存记录 |
| 余额 | 按库位、商品、货主、批次、序列号、LPN 和状态统计的当前数量；流水的累加 |
| LPN | 实物容器（托盘、箱子、周转箱）的标签；可以放在另一个容器里 |
| SSCC | 物流单元的 18 位 GS1 编码 |
| Outbox | 事件表：事件随改动一起写入，之后再发布 |
| RLS | Row Level Security：数据库按组织和货主过滤行 |
| 设置 | 分层级的可配置值（`defineSetting`） |
| 自定义规则 | 仓库自己的规则，用 JSON 或代码写，挂在一个挂接点上 |
| 挂接点 | 流程中评估自定义规则的时机 |
| RF 变体 | 对终端流程的修改，作为设置保存 |
| PWA | 可安装、能离线工作的 Web 应用 |
| ZPL | Zebra 标签打印机的语言 |
