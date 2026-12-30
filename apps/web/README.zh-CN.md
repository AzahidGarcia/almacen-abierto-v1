<!-- fuente: apps/web/README.md 75e0a0179049 -->
# Web 应用（apps/web）

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

React 19 + Vite 做的 PWA：桌面页面、在手机浏览器里运行的 RF 扫码枪、断网队列，以及扫描器（扫码枪或摄像头）。

## 怎样运行

```bash
pnpm --filter @almacen/server dev   # API 在 :8080
pnpm --filter @almacen/web dev      # Web 在 :5173（把 /api 转发到 :8080）
pnpm --filter @almacen/web build    # 编译到 dist/，由服务端提供
```

## 入口文件

| 文件 | 作用 |
|---|---|
| `src/main.tsx` | 启动 React 和 service worker |
| `src/App.tsx` | 菜单和路由：每个页面是一条路由（`/rf`、`/inventario`、`/disenador`……） |
| `src/pages/` | 每个文件一个页面（`Disenador.tsx`、`Chatbot.tsx`、`ConectarEquipo.tsx`……） |
| `src/rf/RfRunner.tsx` | RF 扫码枪：运行 `view.rf_flows` 提供的流程 |
| `src/rf/engine.ts` | RF 步骤引擎。它是 `apps/server/src/modules/rf-engine.ts` 的**精确副本**：改了一个，就要把另一个也复制过去 |
| `src/lib/api.ts` | 调用服务端的命令和查询 |
| `src/lib/offline.ts` | 断网队列，带幂等键 |
| `src/lib/themes.ts` | 主题和颜色 |

## 测试

```bash
pnpm --filter @almacen/web test        # src/lib/*.test.ts 里的工具函数（vitest）
pnpm --filter @almacen/web typecheck
```

完整的页面在 [apps/e2e](../e2e/README.zh-CN.md) 里用真实浏览器测试。新增路由时，把它加到 `apps/e2e/tests/pantallas.spec.ts` 的 `RUTAS` 里。

## 延伸阅读

- [技术手册 13. Web 应用](../../docs/zh-CN/manuales/tecnico/estandar.md#13-web-应用pwa) 和 [17.6 一个页面](../../docs/zh-CN/manuales/tecnico/estandar.md#176-一个页面)。
- [主题](../../docs/zh-CN/manuales/temas.md) 和 [无障碍](../../docs/zh-CN/manuales/accesibilidad.md)。
