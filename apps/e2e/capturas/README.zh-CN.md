<!-- fuente: apps/e2e/capturas/README.md 70239f41d719 -->
# README 和手册用的截图

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

这些测试用演示数据走遍整个应用，每个页面保存一张图片。它们不测试功能（那是 `tests/` 的事），但如果某个页面报错，或在应该显示数据时却是空的，它们就会失败，这样手册里就绝不会出现空白页面。

当一个应用或演示数据的改动合入 `main` 时（或通过“Run workflow”手动触发），由 `.github/workflows/capturas.yml` 流程拍摄，截图保存在仓库的 `capturas` 分支里（绝不放进 `main`）。项目维护者再通过一次普通提交把它们复制到 `docs/img/`。

## 命名方式

```
docs/img/<variante>/<tamaño>/<nombre>.png
```

（即 docs/img/〈变体〉/〈尺寸〉/〈名称〉.png。）

| 变体 | 是什么 | 仓库 | 主题 | 用什么生成数据 |
|---|---|---|---|---|
| `estandar` | 通用演示，一个管理效期的食品仓库 | ALI | Grafito | `pnpm db:seed` + `pnpm simulate` |
| `farmacia` | 医药配送中心“Botica Alameda” | FAR | Botica | `pnpm seed:nicho farmacia` |
| `frio` | 冷库“Cumbre Fría” | CFR | Glaciar | `pnpm seed:nicho frio` |
| `moda` | 时尚电商“Paso Firme” | MOD | Pasarela | `pnpm seed:nicho moda` |
| `refacciones` | 汽配店“El Pistón” | REF | Taller | `pnpm seed:nicho refacciones` |

这些品牌都是虚构的。每个行业都放在同一个数据库里的独立组织中，所以各自的用户只能看到自己的仓库。

尺寸：`escritorio`（1366 x 860）、`tableta`（iPad Mini）和 `celular`（Pixel 7）。全部使用 Chromium。

名称：

- `login`：登录页。登录之前不知道是哪个仓库，所以所有变体都以默认主题显示。
- `rf-menu`、`rf-recibir`、`rf-surtir`、`rf-contar`、`rf-mover` 和 `rf-mover-paso`（一次录入到一半的移库）：操作员终端的页面。
- `menu-celular`：展开的菜单，只在手机尺寸。
- `apariencia`：整页的“个性化设置”，只在桌面和平板尺寸。
- `tema-bosque`、`tema-oceano`、`tema-arena`、`tema-noche`：这几个主题在“指标”页上的预览，只在 `estandar` 变体，桌面和平板尺寸。
- 每个页面一张，名称是去掉斜杠的路由：`inventario`、`tareas`、`pedidos`、`empaque`、`recepcion`、`control`、`olas`、`andenes`、`cargas`、`patio`、`labor`、`devoluciones`、`trabajo-vas`、`aprobaciones`、`indicadores`、`cobro`、`asistente`、`migracion`、`integraciones`、`ubicaciones`、`reglas`、`reglas-propias`、`contenedores`（展开托盘 `TAR-<almacén>-001` 的层级树）、`reportes`、`roles`、`campos`、`ajustes`、`personalizar`、`disenador`、`auditoria`、`seguridad`、`comandos`、`pendientes`、`perfil`。

桌面和平板尺寸拍全部页面。手机尺寸只拍现场用的：`login`、`menu-celular`、`rf-*`、`inventario`、`tareas`、`pedidos`、`recepcion`、`control`、`cargas`、`patio`、`aprobaciones`、`indicadores` 和 `contenedores`。

按库位的安全规范，只在 `estandar` 变体（演示数据默认开启它们，并有一袋 50 kg 的货 `ALI-AZUCAR-50K`；见 `variantes.ts` 里的 `pesado`）：

- `normas-seguridad-rechazo`，三种尺寸都有：扫码枪拒绝把这袋货放到第 3 层（`S-01-03-01`），并建议一个下层库位。不移动任何东西。
- `reglas-seguridad-ubicacion`，桌面和平板尺寸：存储规则 › 库位安全 › “能放在这里吗？”，用同一袋货和同一个库位。

助手和设计器，每个功能一张截图，只在 `estandar` 变体（`asistente-disenador.capturas.ts`；清单在 `recorrido.ts` 里）：

- 助手（聊天机器人），三种尺寸都有：`chatbot-panel`、`chatbot-pregunta`、`chatbot-propuesta`（展开该命令的确切输入）、`chatbot-confirmar`（已输入 CONFIRMAR）、`chatbot-ejecutado`、`chatbot-error-traza`、`chatbot-escenarios-descripcion`、`chatbot-escenarios-matriz` 和 `chatbot-escenarios-produccion`（计划被拦下）。在演示数据的 `REF` 仓库里拍摄，那里有不带批次的商品，这样建议的移库可以试运行。
- 设计器，桌面和平板尺寸。“扫码枪（RF）”标签页：`disenador-rf-flujos`、`disenador-rf-diagrama`、`disenador-rf-agregar-paso`、`disenador-rf-mover-pasos`、`disenador-rf-revision`、`disenador-rf-borrador`、`disenador-rf-publicar`、`disenador-rf-versiones`、`disenador-rf-regresar`、`disenador-macros` 和 `disenador-textos`。“系统流程”标签页：`disenador-procesos-lista`、`disenador-procesos-recepcion`、`disenador-procesos-agregar`、`disenador-procesos-revision` 和 `disenador-procesos-publicar`。

这些测试发布的东西会恢复原状：发布的流程和文本都会恢复为出厂设置，而且每种尺寸用不同的流程、命令和流程定义，以免同时运行时互相冲突。助手执行的移库只移动 `REF` 里的一件货，它不会出现在其他截图中。

### 助手的服务器

助手在不同环境下表现不同：在生产环境中，执行前要输入 CONFIRMAR，场景测试会被拒绝；在测试环境中则可以运行。所以 `playwright.capturas.config.ts` 除了主服务器之外，还在同一个数据库（`DATABASE_URL`）上启动两个服务器，不执行迁移、不带 worker：端口 8093 上的 `APP_ENV=pruebas` 和端口 8094 上的 `APP_ENV=produccion`（`variantes.ts` 中的 `SERVIDORES_ASISTENTE`）。保存的会话在三个服务器上都能用，因为 `localhost` 的 cookie 与端口无关。如果它们已经在运行，就直接复用；要用其他服务器，就设置 `CAPTURAS_PRUEBAS_URL` 和 `CAPTURAS_PRODUCCION_URL`。标准变体的准备步骤会用模拟的服务商开启助手（`ai.enabled`）。

清单在 `recorrido.ts` 里：要加一个页面，就在那里加一行（写明它必须显示什么才不算空，以及给它提供数据的查询）。要加一个变体，就在 `variantes.ts` 里添加，并在流程中为它生成数据。

## 数据从哪里来

每个变体的数据生成会留下一个仓库，带有当天的作业。然后 `pnpm demo:pantallas` 把这个仓库补全，让每个页面都有真实的东西可显示，而且只使用系统命令（`apps/server/src/demo/pantallas.ts`）：一张收到一半的收货单和一个即将到货的 ASN、一个未关闭的盘点计划、一个波次模板、一个已拣货等待装箱的订单、一个带贴标（增值服务）的订单，放在一趟有两个停靠点的装车里、有两个门、一个预约和两辆挂车的场院、人效标准和一段间接工时、一个已收到待检验的 RMA、一个码好两箱的美标托盘、一个因维护而锁定的库位、一笔等待审批的大额调整、费率和当月的计费、一个 ERP 的接入点、两个自定义字段、一份已保存的报表、存储品类和存储分组，以及两条自定义规则（一条在测试中，一条是草稿）。

## 怎样在你的机器上运行

你需要 Postgres 和 Playwright 的 Chromium（`pnpm --filter @almacen/e2e exec playwright install chromium`）。

1. 编译并为一个新数据库生成数据。每次生成数据都会把临时密码写进一个只有你能读的文件（权限 600），而不会打印出来：

   ```sh
   pnpm build
   export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_capturas
   export CAPTURAS_CLAVES=$PWD/apps/e2e/.claves
   createdb -h localhost -U postgres almacen_capturas
   mkdir -p "$CAPTURAS_CLAVES" && chmod 700 "$CAPTURAS_CLAVES"

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/estandar.json" pnpm db:seed
   pnpm simulate -- --rounds 4 --seed 7
   pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/farmacia.json" pnpm seed:nicho farmacia
   pnpm demo:pantallas -- --almacen FAR --admin admin_farmacia --supervisor far_supervisor --operador far_operador
   # frio（CFR，cfr_*）、moda（MOD，mod_*）和 refacciones（REF，ref_*）同理
   ```

2. 用编译好的应用启动服务器：

   ```sh
   PORT=8092 WEB_DIST=$PWD/apps/web/dist SETUP_TOKEN=$(openssl rand -hex 16) \
     RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js
   ```

3. 在另一个终端里拍截图（用同一个 `DATABASE_URL` 和编译好的应用：Playwright 会自己启动助手的两个服务器，见“助手的服务器”）：

   ```sh
   cd apps/e2e
   CAPTURAS_CLAVES=$PWD/.claves npx playwright test -c playwright.capturas.config.ts
   ```

   想快一点，可以选择变体和尺寸：`CAPTURAS_VARIANTES=estandar,farmacia CAPTURAS_TAMANOS=escritorio`。只为要拍的变体生成数据。其他选项：`WEB_URL`（另一个服务器）和 `CAPTURAS_WORKERS`（并行的浏览器数，默认 2）。

临时密码只能用一次：准备步骤用它们登录，把它们改成随机密码，并把会话保存在 `.auth/` 里。想重新跑准备步骤，就在一个新数据库里重新生成数据。如果只想用已保存的会话重拍截图，加上 `--no-deps`。

## 检查什么，失败时说什么

- 每个变体的准备步骤（`sesiones.setup.ts`，不用浏览器）通过 API 检查仓库是否有自己的主题，以及每个应该有数据的页面是否真的有数据。缺了什么就失败，并列出清单：`Variante frio (almacén CFR): estas pantallas quedarían vacías o con error: /cargas: view.loads no regresó datos`。
- 每个页面是一个测试（`[farmacia-tableta] › pantalla /patio`）。以下情况会失败：打开时 API 返回错误或出现 JavaScript 错误、应该显示的东西没有出现（`la pantalla quedó vacía (no apareció "main tbody tr")`），或者没有套用仓库的主题。即使失败也会保存截图，方便查看发生了什么。
- 可以为空而不算错误的页面（取决于当天情况的表单或列表）：`cobro`、`asistente`、`migracion`、`personalizar`、`seguridad`、`comandos`、`pendientes`、`perfil`。

页面为空时，通常是 `apps/server/src/demo/pantallas.ts` 里少了一步，或者该行业的场景变了；对你的数据库手动运行 `pnpm demo:pantallas`，看它的消息，里面会写明是哪个仓库、哪条命令失败了。
