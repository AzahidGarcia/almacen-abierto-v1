<!-- fuente: apps/gateway/README.md a78eeb92c011 -->
# 设备网关（apps/gateway）

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

运行在仓库里的程序，在每台设备（打印机、扫描器、电子秤、RFID、MQTT、PLC、灯光、语音、机器人）与 WMS 的设备契约之间做转换，断网时有落盘队列。

## 怎样运行

```bash
cp apps/gateway/examples/gateway.ejemplo.yaml gateway.yaml                     # 编辑设备和 token（通过环境变量）
pnpm --filter @almacen/gateway start -- --config gateway.yaml --check         # 检查与每台设备和 WMS 的连接
pnpm --filter @almacen/gateway start -- --config gateway.yaml                 # 让它持续运行
pnpm --filter @almacen/gateway start -- --adaptadores                         # 列出适配器
pnpm --filter @almacen/gateway simular                                        # 模拟器，不用硬件也能测试
```

## 入口文件

| 文件 | 作用 |
|---|---|
| `src/cli.ts` | 主程序：读取配置，执行检查（`--check`）或启动 |
| `src/config.ts` | 读取并校验 YAML；token 从环境变量读取 |
| `src/gateway.ts` | 每台设备启动一个 `DeviceRunner`（`src/runner.ts`） |
| `src/queue.ts` | 落盘的事件队列和指令日志（断网也什么都不丢） |
| `src/adapters/index.ts` | 适配器列表；怎样添加一个写在它的文件头里 |
| `src/simulators/` | 打印机、电子秤、扫描器、RFID、MQTT、PLC、灯光、语音和机器人的模拟器 |

契约（事件和指令）在 [apps/device-contract](../device-contract/README.zh-CN.md) 里。

## 测试

```bash
pnpm --filter @almacen/gateway test    # 适配器对各自的模拟器、配置、队列和向导（vitest）
```

所有硬件都只用模拟器测试过；还需要用真实设备测试的内容见设备手册第 13 节。

## 延伸阅读

- [设备手册](../../docs/zh-CN/manuales/equipos/README.md)：把它安装成服务、各个适配器、线上格式、添加适配器。
- [连接一台设备](../../docs/zh-CN/manuales/equipos/conectar-un-equipo.md)：给非技术人员的指南。
- [自动化](../../docs/zh-CN/manuales/equipos/automatizacion.md)：机器人、输送线、灯光和语音。
