<!-- fuente: apps/device-contract/README.md 9bb45a1ee12c -->
# 设备契约（apps/device-contract）

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

服务端、网关和 SDK 共用的 zod 结构定义：设备向 WMS 发送哪些事件、接收哪些指令，每条都有唯一 id，避免被处理两次。

## 怎样运行

它不能单独运行：它是一个库，由 `apps/server`、`apps/gateway` 和 `apps/device-sdk` 导入（`@almacen/device-contract`）。

```bash
pnpm --filter @almacen/device-contract build   # 编译到 dist/（Docker 镜像会用到）
```

## 入口文件

| 文件 | 作用 |
|---|---|
| `src/index.ts` | 设备类型、事件（扫描、重量、RFID、分拨、灯光、语音、机器人……）、指令、ack 和设备 API 的路由 |

这里的改动会改变所有设备的线上格式：要和服务端、网关、SDK 一起发布，并重新生成参考文档（`pnpm docs:generate` 会写出 `docs/referencia/eventos.md`）。

## 测试

它没有自己的测试：契约在使用它的地方测试（`apps/server/test/equipos.test.ts`、`apps/server/test/equipos-cable.test.ts`、`apps/gateway/test/` 和 `apps/device-sdk/test/`）。

```bash
pnpm --filter @almacen/device-contract typecheck
```

## 延伸阅读

- [事件与设备契约参考](../../docs/referencia/eventos.md)（自动生成）。
- [ADR 0010 外部设备](../../docs/zh-CN/adr/0010-equipos-externos.md)：为什么要有契约和网关。
