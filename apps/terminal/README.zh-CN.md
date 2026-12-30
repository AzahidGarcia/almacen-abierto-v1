<!-- fuente: apps/terminal/README.md b8f420f74dae -->
# 终端模式（apps/terminal）

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

通过 SSH（或 telnet，默认关闭）提供和扫码枪一样的 RF 流程，供带 VT100/VT220 仿真器、没有浏览器的老式扫码枪使用；它用的是和 Web 版扫码枪相同的引擎和命令。

## 怎样运行

需要 WMS 服务端在运行。一切都通过环境变量配置（完整列表见 `src/config.ts`）；仓库里不放任何密钥。

```bash
TERMINAL_API_URL=http://localhost:8080 pnpm --filter @almacen/terminal start   # SSH 在 2222 端口
ssh -p 2222 20x16@localhost    # SSH 用户名用来选屏幕规格；操作员再用自己的 WMS 用户登录
```

使用 Docker Compose 时：profile `terminal`（`docker/terminal/Dockerfile`）。telnet 只能在 `TERMINAL_TELNET=true` 时开启，并且只能用在隔离网络中：它不加密传输。

## 入口文件

| 文件 | 作用 |
|---|---|
| `src/cli.ts` | 用环境中的配置启动服务器 |
| `src/servidor.ts` | 监听 SSH（`servidor-ssh.ts`），开启时也监听 telnet（`servidor-telnet.ts`） |
| `src/sesion.ts` | 一个人在扫码枪上的会话：登录、选流程、录入每一步并发送命令（引擎 `apps/server/src/modules/rf-engine.ts`） |
| `src/pantalla.ts` | 按 20x16、16x8、40x8 和 80x24 几种规格绘制屏幕 |
| `src/textos.ts`、`src/idiomas/` | 每把扫码枪的语言（F7）及其目录；中文和日文的双倍宽度在 `src/pantalla.ts` 里处理 |
| `src/teclas.ts` | 按键映射（F1 帮助、F3 返回……），可用 `TERMINAL_TECLAS` 修改 |
| `src/registro.ts` | 扫码枪掉线后接着做手上的任务 |
| `src/api.ts` | WMS 客户端，每条命令带幂等键 |

## 测试

```bash
pnpm --filter @almacen/terminal test    # 屏幕、按键、流程、断点续做和 telnet（vitest）
pnpm --filter @almacen/terminal bench   # 与 Web 版扫码枪相比，每个页面多花多少时间
```

`test/flujos.test.ts` 使用本地 Postgres 和服务端的辅助函数（`TEST_DATABASE_NAME`）；bench 使用 `BENCH_DATABASE_NAME`。

## 延伸阅读

- [技术手册 13.10 终端模式](../../docs/zh-CN/manuales/tecnico/estandar.md#1310-终端模式不用浏览器的-vt100vt220-扫码枪)：设计、安全和测量。
- [管理手册 13.5](../../docs/zh-CN/manuales/administracion/estandar.md#135-终端模式带-vt100vt220-仿真器的扫码枪ssh-或-telnet)：配置扫码枪。
