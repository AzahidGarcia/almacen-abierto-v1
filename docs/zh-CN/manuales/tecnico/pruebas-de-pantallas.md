<!-- fuente: docs/manuales/tecnico/pruebas-de-pantallas.md 188320ad74a4 -->
# 页面测试（Playwright）：详细说明

[Español](../../../manuales/tecnico/pruebas-de-pantallas.md) · [English](../../../en/manuales/tecnico/pruebas-de-pantallas.md) · **简体中文** · [日本語](../../../ja/manuales/tecnico/pruebas-de-pantallas.md) · [Português](../../../pt-BR/manuales/tecnico/pruebas-de-pantallas.md) · [Deutsch](../../../de/manuales/tecnico/pruebas-de-pantallas.md)

[apps/e2e](../../../../apps/e2e/README.zh-CN.md) 的详细说明。像 `tests/…`、
`scripts/…` 和 `capturas/…` 这样的路径，都相对于 `apps/e2e/` 目录。

这些测试在真实的浏览器里打开 almacen-abierto，像真人一样使用它：
安装、用两步验证登录、在 RF 终端上移库、用扫码枪和摄像头扫码、拣货到一半断网，
并把所有页面走一遍。另外，同一个包还负责拍摄手册用的截图。

## 测试什么

| 文件 | 做什么 |
|---|---|
| `tests/seed.setup.ts` | 用 `SETUP_TOKEN` 从零安装：组织 `E2E`、开启 MFA（TOTP）的管理员、作业员、仓库 `CDMX` 和 `ESC`，以及初始库存。把会话保存在 `.auth/` 里 |
| `tests/app.spec.ts` | 作业员在 RF 页面上移库；一个错误的数据会显示服务器的错误，而且什么都不移动；管理员用两步验证登录，查看审计和个性化设置 |
| `tests/escaner.spec.ts` | 模拟扫描器：在要求扫码的地方，扫码枪的输入被接受，手动敲键盘被拒绝；摄像头能读出一个条码 |
| `tests/sin-red.spec.ts` | 拣货到一半断网，继续扫码，网络恢复后同步且不重复；别人已经领走的任务会显示为清楚的冲突 |
| `tests/accesibilidad.spec.ts` | 用 axe（`@axe-core/playwright`）检查 WCAG 2.2 AA：在登录页、14 个页面、扫码枪、会话提醒和两种高对比度模式下，有严重或关键级别的违规就失败（axe 只在 Chromium 上运行）。另外还检查：扫码枪上的 44 px、字号放大到 200 % 时没有横向滚动、只用键盘操作扫码枪，以及“保持登录”。见 `docs/manuales/accesibilidad.md` |
| `tests/pantallas.spec.ts` | `RUTAS` 列表里的每个页面都能打开、没有 JavaScript 错误、显示标题、不会横向溢出；手机菜单；外观立即切换，颜色看不清时会提醒；每个 RF 流程都能打开和返回；模拟的助手会回答 |

每个测试都在五种组合下运行（`playwright.config.ts`）：

| 项目 | 浏览器 | 屏幕 |
|---|---|---|
| `desktop-chromium` | Chromium | 电脑，带假摄像头 |
| `desktop-firefox` | Firefox | 电脑 |
| `tablet-webkit` | WebKit（Safari 的引擎） | iPad（第 7 代） |
| `mobile-chromium` | Chromium | Pixel 7，带假摄像头 |
| `mobile-webkit` | WebKit | iPhone 14 |

在 CI 里，它们在 `.github/workflows/ci.yml` 的 `e2e` job 中运行；
如果有失败，HTML 报告会作为 artifact 上传，保留 7 天。

## 在你的电脑上运行

需要 Node 22、pnpm 10，以及一个本地的 Postgres 16，
并且 `TEST_ADMIN_DATABASE_URL` 里的用户能创建数据库。

```bash
pnpm install
pnpm build                                   # 编译服务器和网页（测试使用 dist/）
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e               # 全部五种组合
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # 只测 Android 手机
pnpm --filter @almacen/e2e exec playwright show-report                                      # 查看报告
```

`scripts/start-server.mjs` 会替你启动服务器：它**删除并重建**数据库
`almacen_e2e`（用 `TEST_ADMIN_DATABASE_URL`，默认是
`postgres://postgres:postgres@localhost:5432/postgres`），监听
8091 端口，每次运行生成一个 `SETUP_TOKEN`，调高请求限流（测试会从同一个 IP 多次登录），
并使用 `AI_PROVIDER=simulado`，让助手不用密钥也不用网络就能回答。
永远不要把它指向有真实数据的数据库。

测试共用同一个数据库，按顺序运行（`workers: 1`）；
每个测试用带项目后缀的名字创建自己的数据，避免冲突。

## 模拟扫描器

- **RF 扫码枪**（带 DataWedge 的 Zebra、Honeywell 或任何键盘模式的读码器）：
  测试以每个键间隔 5 ms 输入条码并发送回车，和真实的扫码枪一样。
- **人手敲键盘**：每个键间隔 120 ms。在一个流程要求扫码的仓库（`ESC`）里，
  页面会回应“这里要扫码，不能手动输入。”阈值在
  `apps/web/src/rf/ScanField.tsx` 里（扫码枪每个键大约不到 35 ms）。

## 假摄像头

`scripts/camara-falsa.mjs` 生成 `.camara/codigo.y4m`：一段 640×480 的视频，
里面是一个内容为 `A-01` 的 Code 128 条码，用和服务器标签相同的编码器绘制
（`apps/server/dist/labels/code128.js`）。Chromium 把它当成手机的摄像头来接收：

```
--use-fake-ui-for-media-stream --use-fake-device-for-media-stream
--use-file-for-fake-video-capture=.camara/codigo.y4m
```

测试打开“移库”，点**摄像头**，然后等流程自动进入下一步。
它只在 Chromium 上运行：Firefox 和 WebKit 不接受用视频模拟摄像头
（测试在那里会带原因跳过）。在真手机上，Android 的 Chrome 用 `BarcodeDetector`，
Safari 用 ZXing。

## 断网

`tests/sin-red.spec.ts` 用 `context.setOffline(true)` 在拣货到一半时切断浏览器的网络，
就像在金属货架之间或冷库里会发生的那样。它验证：

1. 有网络时，终端保存自己的任务。
2. 如果服务器的响应丢了，命令会带着**同一个幂等键**留在队列里，
   重发时不会重复（只有一条拣货流水）。
3. 没有网络时，仍然能看到已保存的任务，确认的操作进入队列。
4. 如果在此期间另一个人领走了同一个任务，网络恢复后，
   这条命令会在**待发送**里显示为清楚的冲突，不会丢失。

## 把一个页面加进测试

在 `apps/web/src/App.tsx` 里新建路由时，把它加进
`tests/pantallas.spec.ts` 的 `RUTAS`，配一个能找到它标题的正则表达式：

```ts
['/mi-pantalla', /mi pantalla/i],
```

这样它就会在五种组合下接受测试。

## 手册用的截图

`playwright.capturas.config.ts` 不测试任何东西：它走一遍灌好数据的应用并保存图片。
尺寸：`escritorio`（1366×860）、`tableta`（iPad Mini）和
`celular`（Pixel 7）。手册的约定：

```
docs/img/<variante>/<tamaño>/<nombre>.png
  variante: estandar | farmacia | frio | moda | refacciones
```

`estandar` 来自通用演示数据（`pnpm db:seed` 和 `pnpm simulate`），
每个行业来自 `pnpm seed:nicho <nombre>`，使用各自的视觉主题。
截图由 `.github/workflows/capturas.yml` 工作流拍摄，放在 `capturas` 分支，
永远不放进 `main`。手动运行：

```bash
createdb almacen_demo
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_demo
export DEMO_SEED_OUTPUT=$PWD/apps/e2e/.demo-passwords.json
pnpm build
pnpm db:seed && pnpm simulate -- --rounds 4 --seed 7
PORT=8092 WEB_DIST=$PWD/apps/web/dist RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js &
pnpm --filter @almacen/e2e exec playwright install chromium webkit
pnpm --filter @almacen/e2e exec playwright test -c playwright.capturas.config.ts
```

助手和设计器每项功能的截图
（`capturas/asistente-disenador.capturas.ts`，只在 `estandar` 里）需要在同一个数据库上
再跑两个服务器，一个是测试环境，一个是生产环境：
配置会自动在 8093 和 8094 端口启动它们（细节和名称清单见
[capturas/README.md](../../../../apps/e2e/capturas/README.zh-CN.md)）。

`capturas/sesiones.setup.ts` 用演示数据的临时密码登录
（从 `DEMO_SEED_OUTPUT` 读取），把它们改成随机的新密码，并保存会话。
数据是虚构的；发布之前请检查图片。

`.gitignore` 排除在代码仓库之外的文件：`.auth/`、`.camara/`、
`.claves/`、`.demo-passwords.json`、`.e2e-secrets.json`、`playwright-report/` 和
`test-results/`。即便如此，`.demo-passwords.json` 和 `.claves/` 里存着临时密码：
用完请删除，或者把它们存到仓库目录之外（`DEMO_SEED_OUTPUT=/tmp/...`）。
