<!-- fuente: apps/device-sdk/README.md c048f94bb34f -->
# 设备 SDK（apps/device-sdk）

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

一个小型客户端，用来把你自己的设备或程序接入 WMS，而不用安装网关：它发送事件，用长轮询接收指令并确认。

## 怎样运行

它是一个库。示例要用 WMS 注册设备时给出的 token 来运行（token 只显示一次；通过环境变量传入）：

```bash
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/escuchar-ordenes.ts
```

## 入口文件

| 文件 | 作用 |
|---|---|
| `src/index.ts` | `connectDevice()`：`send`、`onCommand` 和重试；文件头注释说明了线上格式 |
| `src/testing.ts` | 假服务器，不连 WMS 也能测试设备 |
| `examples/` | 发送读数和监听指令 |

它在内存中重试；如果断网时需要落盘的队列，请用 [apps/gateway](../gateway/README.zh-CN.md)。

## 测试

```bash
pnpm --filter @almacen/device-sdk test   # test/sdk.test.ts（vitest）
```

## 延伸阅读

- [设备手册 9. SDK](../../docs/zh-CN/manuales/equipos/README.md#9-sdk接入你自己的设备) 和 [10. 线上格式](../../docs/zh-CN/manuales/equipos/README.md#10-线上传输格式)。
- 事件和指令的契约：[apps/device-contract](../device-contract/README.zh-CN.md)。
