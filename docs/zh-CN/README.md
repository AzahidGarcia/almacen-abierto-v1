<!-- fuente: docs/README.md 60bd331e72b1 -->
# almacen-abierto 文档

[Español](../README.md) · [English](../en/README.md) · **简体中文** · [日本語](../ja/README.md) · [Português](../pt-BR/README.md) · [Deutsch](../de/README.md)

全部文档的索引。如果你写代码，或者你是 AI 助手，请从
[AGENTS.md](../../AGENTS.md) 和 [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) 开始：它们各只有
一屏。如果你作为使用者想知道从哪里开始：在现场作业或
当主管的人看**用户手册**；配置仓库、规则和
用户的人看**管理手册**；安装或写代码的人看
**技术手册**。每本手册都有一个标准版，以及若干行业版，
展示同一个系统怎样适配另一种仓库。

## 手册

| 手册 | 给谁看 | 标准版 | 医药 | 冷链 | 时尚与电商 |
|---|---|---|---|---|---|
| 用户 | 现场作业和主管：每个页面和每个 RF 流程，逐步说明 | [标准版](manuales/usuario/estandar.md) | [医药](manuales/usuario/farmacia.md) | [冷链](manuales/usuario/frio.md) | [时尚](manuales/usuario/moda.md) |
| 管理 | 做配置的人：仓库、库位、商品、设置、自定义规则、角色、字段、报表 | [标准版](manuales/administracion/estandar.md) | [医药](manuales/administracion/farmacia.md) | [冷链](manuales/administracion/frio.md) | [时尚](manuales/administracion/moda.md) |
| 技术 | 安装、维护或写代码的人 | [标准版](manuales/tecnico/estandar.md) | [医药](manuales/tecnico/farmacia.md) | [冷链](manuales/tecnico/frio.md) | [时尚](manuales/tecnico/moda.md) |

**无障碍（目标 WCAG 2.2 AA）：** [manuales/accesibilidad.md](manuales/accesibilidad.md)
说明怎样开启高对比度、大字体、声音、振动、扫码枪上的语音
（朗读操作说明、用语音确认）和会话到期提示；键盘快捷键；
检查过哪些屏幕阅读器、哪些还需要在真实设备上测试；
以及怎样用 axe 测试。

**改外观而不把东西弄坏（主题、主题包、让 AI 帮你改）：** [manuales/temas.md](manuales/temas.md)

**设备（打印机、扫描器、电子秤、RFID、MQTT、webhook；网关和 SDK）：** [manuales/equipos/README.md](manuales/equipos/README.md)
**连接扫描器、打印机、电子秤、RFID、输送线、语音、灯光或机器人（不需要懂网络）：** [manuales/equipos/conectar-un-equipo.md](manuales/equipos/conectar-un-equipo.md)
**环境（生产、测试、开发、历史归档），以及怎样把配置从一个环境带到另一个：** [manuales/ambientes.md](manuales/ambientes.md)
**在不打乱作业的前提下引入改动的最佳实践（改动的路径、回退、谁来审批、命令、设置和编码的命名、检查清单）：** [manuales/buenas-practicas.md](manuales/buenas-practicas.md)
**助手（聊天机器人）：每个功能配截图、谁能做什么、选择 AI 服务商或自有模型：** [manuales/chatbot.md](manuales/chatbot.md)
**扫码枪流程和系统流程的设计器，每个功能一张截图：** [manuales/disenador.md](manuales/disenador.md)

各行业的场景用 `pnpm seed:nicho <farmacia|frio|moda|refacciones>` 生成数据，
每本手册的截图都来自这些场景，并带有各自的视觉主题
（`capturas` 分支，`<variante>/<escritorio|tableta|celular>/`；见[截图在哪里](#截图在哪里)）。汽配已有
场景、主题（taller，El Pistón）和截图；它的手册之后会按
同样的结构补上。

旧版手册，已被新手册取代，在内容迁移完之前暂时保留：[操作](manual-operacion.md)、
[管理](manual-administracion.md)、
[自定义规则](manual-reglas-propias.md)（逐步说明怎样创建、测试和
启用自定义规则，附各行业示例）和
[技术](manual-tecnico.md)（现在会转到新手册）。

## 运维与决策

| 文档 | 内容 |
|---|---|
| [OPERACION.md](OPERACION.md) | 备份、恢复、升级、监控、轮换密钥、从事故中恢复 |
| [infraestructura.md](infraestructura.md) | 三个档次（低、中、高）的基础设施预算：服务器、网络、现场设备、备份、监控、安全、支持；初始成本和每月成本（USD 和 MXN），附来源，以及怎样省钱 |
| [DECISIONES.md](DECISIONES.md) | 为什么这样构建和配置，以及留给项目负责人的待定决策 |
| [adr/](../adr/) | 架构决策记录：[0001 模块化单体](adr/0001-monolito-modular-postgres.md)、[0002 命令注册表](adr/0002-registro-de-comandos.md)、[0003 许可证](adr/0003-licencia-apache.md)、[0004 安全是主轴](adr/0004-seguridad-como-eje.md)、[0005 Web 框架](adr/0005-framework-web.md)、[0006 托管](adr/0006-hospedaje.md)、[0007 Postgres 中的 worker](adr/0007-worker-de-trabajos-en-postgres.md)、[0008 单一 schema 加 RLS](adr/0008-esquema-unico-con-rls.md)、[0009 热路径上的 Rust 与桌面应用](adr/0009-rust-rutas-calientes.md)、[0010 外部设备](adr/0010-equipos-externos.md) |

## 仓库流程（调研与现状）

每份文档都像实施顾问那样描述流程：
变体、现场异常、由谁来做、要配置什么、公开来源、
前后对比的差距矩阵，以及还没做完的部分。

| 流程 | 文档 |
|---|---|
| 库位、商品、计量单位和容量 | [procesos/ubicaciones.md](procesos/ubicaciones.md) |
| 入库：收货、质检、隔离和上架 | [procesos/entradas.md](procesos/entradas.md) |
| 库存管控：盘点、调整、状态、冻结、调拨和补货 | [procesos/inventario.md](procesos/inventario.md) |
| 拣货和包装：波次、拣货方式、缺货、装箱计算 | [procesos/surtido.md](procesos/surtido.md) |
| 装车和发运 | [procesos/carga.md](procesos/carga.md) |
| 场院和月台 | [procesos/patio.md](procesos/patio.md) |
| 人效管理：标准、绩效和间接工时 | [procesos/labor.md](procesos/labor.md) |
| 退货、增值服务、组套和 3PL 计费 | [procesos/devoluciones-vas.md](procesos/devoluciones-vas.md) |
| 容器：LPN、子 LPN、箱子、托盘、SSCC | [procesos/contenedores.md](procesos/contenedores.md) |
| 存储规则：品类、分组、隔离、FIFO/FEFO | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |
| 自定义规则：引擎、钩子和模板 | [procesos/reglas-propias.md](procesos/reglas-propias.md) |
| 不写代码的管理：报表、角色、字段、断网 | [procesos/administracion.md](procesos/administracion.md) |
| 规模：便利店、购物中心和配送中心 | [procesos/escalas.md](procesos/escalas.md) |
| 行业：19 种仓库、真实产品和场景 | [procesos/nichos.md](procesos/nichos.md) |

## 集成、迁移和使用 AI

| 文档 | 内容 |
|---|---|
| [integraciones.md](integraciones.md) | 带信封和签名的收件箱、有版本的映射、EDI X12（940、943、944、945、856、846）、SFTP 和 webhook |
| [migracion.md](migracion.md) | 导入顺序、Excel/CSV 模板、试运行检查、应用和回退 |
| [ia.md](ia.md) | 自带的统计功能、可选的助手（默认关闭），以及怎样借助助手改造代码 |
| [../AGENTS.md](../../AGENTS.md) | 不能打破的规则、命令，以及每种改动该去哪个文件，给人和 AI 助手看（`CLAUDE.md` 会导入它） |
| [../MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | 一屏内容：按任务从哪里开始、各个包和文件夹（自动生成） |
| [../llms.txt](../../llms.txt) | 给 AI 助手的全部文档索引（llmstxt.org 格式，自动生成） |
| [lectura.md](lectura.md) | 怎样让项目保持易读、读它要花多少（`pnpm docs:costo`），以及 CI 检查什么 |

## 安全与合规

| 主题 | 在哪里 |
|---|---|
| 威胁模型、各层控制措施和加固指南 | [seguridad.md](seguridad.md) |
| 无障碍 WCAG 2.2 AA：辅助功能、屏幕阅读器、axe 测试 | [manuales/accesibilidad.md](manuales/accesibilidad.md) |
| 怎样报告漏洞 | [../SECURITY.md](../../SECURITY.zh-CN.md) |
| 封存的审计、不删除、RLS | [技术手册，5 和 6](manuales/tecnico/estandar.md#5-链式审计) |
| 各行业的法规（食品 NOM-251，医药的 COFEPRIS 和管控药品，化学品 NOM-005 和 NOM-018，公路运输重量 NOM-012；均为墨西哥法规和监管机构） | [procesos/nichos.md](procesos/nichos.md) 和 [procesos/carga.md](procesos/carga.md) |
| 危险品和食品的隔离 | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |

文档中的任何内容都不构成法律或监管建议：法规摘要来自公开来源，
并注明出处。

## 由代码生成的参考文档

不要手动编辑；如果不是最新的，CI 会失败（`pnpm docs:check`）。

| 文件 | 是什么 |
|---|---|
| [MAPA.md](../MAPA.md) | 所有命令和查询放在一张表里：做什么、需要什么权限、是否需要审批、是否是破坏性的、是否可以通过文件导入，以及它们的分层 |
| [openapi.json](../openapi.json) | 完整的 API，OpenAPI 3.1 格式（你的安装里也可以通过 `GET /api/openapi.json` 获取） |
| [referencia/comandos/](../referencia/comandos/README.md) | 每个模块一页，列出每条命令和查询：说明、权限、带类型和示例的输入、是否需要审批、是否是破坏性的，以及在代码里能看到的错误 |
| [referencia/ajustes.md](../referencia/ajustes.md) | 多级设置的目录：键、允许的层级、默认值和说明 |
| [referencia/permisos.md](../referencia/permisos.md) | 权限和默认角色，以及每个权限属于哪个角色 |
| [referencia/base-de-datos.md](../referencia/base-de-datos.md) | 迁移后数据库的表和列，按业务领域附实体关系图（Mermaid） |
| [referencia/eventos.md](../referencia/eventos.md) | 到达 webhook 的 outbox 事件，以及外部设备的契约 |
| [CAMBIOS.md](CAMBIOS.md) | 按天列出的变更，取自提交信息 |

**哪些会自动更新。** 这张表里的全部内容，以及用户手册中扫码枪步骤那张表，
都用 `pnpm docs:generate` 从代码生成：来源是已注册的命令、设置、默认角色、
迁移后的数据库（带每张表的说明）和提交历史。没有人需要记着去更新它：
每次向某个分支 push，`.github/workflows/docs.yml` 流程都会重新生成；
如果有变化，就向同一个分支提交一个 `docs: regenerada` 提交；
在 `main` 上，CI 只做检查，内容过期就失败。
如果新的命令、查询或设置没有写说明，CI 也会失败，因为它的页面就是从说明生成的。

**哪些仍然手写。** 手册（用户、管理、技术、无障碍、设备）、
流程指南、集成和迁移指南、ADR 以及这份索引，讲的是原因和具体步骤，
这些没法从代码里生成。当一个改动影响某个流程时，请在同一个提交里更新手册；
生成的参考文档会告诉你改了什么（名称、字段、权限、设置），
这样就不会漏掉。详见
[技术手册，15.3](manuales/tecnico/estandar.md#153-自动生成的文档)。

## 性能与测试

| 主题 | 在哪里 |
|---|---|
| 各规模的目标和结果（4,000 个商品的门店、50 家商户的购物中心、50,000 个商品的配送中心） | [procesos/escalas.md](procesos/escalas.md) |
| 计划中的 bench（10,000 次并发移库、2,000 行的波次、带错误的 50,000 个商品） | [技术手册，14](manuales/tecnico/estandar.md#14-测试) |
| 页面测试、模拟扫描器、假摄像头和断网 | [../apps/e2e/README.md](../../apps/e2e/README.zh-CN.md) 和[详解](manuales/tecnico/pruebas-de-pantallas.md) |
| 用 axe 做无障碍测试（WCAG 2.2 AA）、键盘、200 % 字号和扫码枪上的 44 px | [manuales/accesibilidad.md，6](manuales/accesibilidad.md#6-怎样测试) |
| CI 及其任务 | [技术手册，15](manuales/tecnico/estandar.md#15-ci) |

## 图片

`docs/img/<variante>/<tamaño>/<pantalla>.png`，其中变体为 `estandar`、
`farmacia`、`frio`、`moda` 或 `refacciones`，尺寸为 `escritorio`、`tableta` 或
`celular`。由 CI 用虚构数据拍摄；见
[技术手册，18](manuales/tecnico/estandar.md#18-手册用的截图)。

### 截图在哪里

- **不在 `main` 里。** `.github/workflows/capturas.yml` 流程把它们发布到
  仓库的 [`capturas`](https://github.com/AzahidGarcia/almacen-abierto-v1/tree/capturas) 分支，
  路径为 `<variante>/<tamaño>/<pantalla>.png`（约 570 张
  图片：5 个变体 × 桌面、平板和手机，再加上标准变体中
  助手和设计器每个功能一张）。
- **在 GitHub 上会自动显示。** README 和手册用该分支的完整地址链接它们
  （`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<pantalla>.png?raw=true`），
  所以在 GitHub 上打开手册时就能看到。只要仓库还是私有的，
  就只有有权访问并已登录的人才能看到。
- **离线查看。** `pnpm capturas:bajar`（脚本
  [`scripts/bajar-capturas.sh`](../../scripts/bajar-capturas.sh)）把 `capturas` 分支
  复制到 `docs/img/`，以便在你的电脑上查看。`docs/img/` 在
  `.gitignore` 里：绝不会推到 `main`。
- **如果你改了一个页面**，合入 `main` 时，截图流程会重新拍摄
  并替换该分支；链接不会变，因为每张图片的名字是固定的。
- **自动检查。** `pnpm docs:enlaces` 检查 README 和 docs 中的每个内部链接
  是否指向存在的文件和标题，以及每张被链接的截图格式是否正确
  （如果你下载了该分支，还会检查它是否存在）。它在 CI 的测试任务里运行；
  在那里会检查截图是否存在，因为 CI 会下载所有分支。
  新截图要等截图流程在加入它的分支上运行后才会出现：
  如果 CI 因此变红，等截图流程跑完后再重跑一次。
