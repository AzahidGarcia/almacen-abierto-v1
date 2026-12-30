<!-- fuente: apps/e2e/README.md 2734e1c791e9 -->
# 页面测试（apps/e2e）

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

Playwright 在真实浏览器里像人一样使用 almacen-abierto（RF 扫码枪、扫描器、断网、无障碍、每个页面），并为手册拍截图。

## 怎样运行

需要 Node 22、pnpm 10，以及一个 Postgres 16，其中 `TEST_ADMIN_DATABASE_URL` 的用户可以建库。测试服务器由 `scripts/start-server.mjs` 启动，使用数据库 `almacen_e2e`，每次运行都会**删掉重建**它：绝不要把它指向有真实数据的数据库。

```bash
pnpm build                                                    # 测试使用服务端和 Web 的 dist/
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e                                # 全部五种组合
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # 只测 Android 手机
```

## 入口文件

| 文件 | 作用 |
|---|---|
| `playwright.config.ts` | 五种组合：桌面 Chromium 和 Firefox、iPad WebKit、Pixel 7 Chromium、iPhone 14 WebKit |
| `tests/seed.setup.ts` | 从零安装：组织 `E2E`、启用两步验证的管理员、操作员和库存 |
| `tests/pantallas.spec.ts` | `RUTAS` 中的每条路由都能无错打开；**每个新页面都要加到这里** |
| `tests/*.spec.ts` | 扫码枪、扫描器、断网、无障碍、聊天机器人、设计器和设备 |
| `scripts/start-server.mjs` | 测试服务器，端口 8091，AI 是模拟的 |
| `playwright.capturas.config.ts` | 不做测试：为手册拍截图（`capturas/`） |

## 测试

在 CI 中，它们在 `.github/workflows/ci.yml` 的 `e2e` 任务里运行；如果失败，HTML 报告会作为构件保留 7 天。在本地：`pnpm --filter @almacen/e2e exec playwright show-report`。截图由 `.github/workflows/capturas.yml` 发布到 `capturas` 分支。

## 延伸阅读

- [详解：模拟扫描器、假摄像头、断网、添加页面和手动截图](../../docs/zh-CN/manuales/tecnico/pruebas-de-pantallas.md)。
- [助手和设计器的截图](capturas/README.zh-CN.md)。
- [技术手册 14. 测试](../../docs/zh-CN/manuales/tecnico/estandar.md#14-测试) 和 [18. 截图](../../docs/zh-CN/manuales/tecnico/estandar.md#18-手册用的截图)。
