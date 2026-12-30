<!-- fuente: docs/adr/0010-equipos-externos.md 69f5214367c2 -->
# ADR 0010：外部自动化设备（机器人、输送线、灯光和语音）

[Español](../../adr/0010-equipos-externos.md) · [English](../../en/adr/0010-equipos-externos.md) · **简体中文** · [日本語](../../ja/adr/0010-equipos-externos.md) · [Português](../../pt-BR/adr/0010-equipos-externos.md) · [Deutsch](../../de/adr/0010-equipos-externos.md)

日期：2026-12-23 · 状态：已采纳，适用于机器人（VDA 5050）、PLC（OPC UA 和
Modbus TCP）、灯光模块和语音；全部**只用模拟器测试过**。

代码：`apps/gateway/src/adapters/`（`vda5050.ts`、`opcua-plc.ts`、
`modbus-plc.ts`、`light-modules.ts`、`voice-tcp.ts`），模拟器在
`apps/gateway/src/simulators/`，测试在 `apps/gateway/test/`。
手册：[docs/manuales/equipos/automatizacion.md](../manuales/equipos/automatizacion.md)。

## 背景

自动化仓库不只有扫码枪和打印机：还有带分拨器的输送线
（分拣机）、引导拣货的灯光模块、戴语音耳机的操作员，以及移动机器人（AMR/AGV）。
负责人的问题是：almacen-abierto 能不能“简单地，让技术人员和非技术人员都能”
连接这些设备。

限制条件：

- WMS 不应该去学每个品牌的协议。要是那样做，每接一种新设备都要动核心，
  一个适配器出错就可能拖垮服务器。
- 工厂网络（OT：PLC、机器人）不能暴露给办公网络或互联网。
  仓库遭勒索攻击，往往就是从这里进来的。
- 这些东西几乎都没法在没有实物设备的情况下测试。凡是没用真实设备测过的，
  都必须如实说明。

## 决定

### 1. 契约、网关和适配器

```
 WMS (servidor) <-- HTTPS, token por equipo --> gateway (en el almacén) <-- protocolo de planta --> equipo
                   contrato @almacen/device-contract                         adaptador por protocolo
```

（上图：WMS 服务端与仓库内的网关之间走 HTTPS，每台设备一个 token，双方遵循契约 @almacen/device-contract；网关与设备之间走工厂协议，每种协议一个适配器。）

- **契约**（`apps/device-contract`）：事件（设备告诉
  WMS 的事）和指令（WMS 要设备做的事）。服务端只认识这个。
- **网关**（`apps/gateway`）：一个运行在仓库某台电脑上的进程，
  位于工厂网络一侧。它是工厂网络与 WMS 之间的**唯一桥梁**。
  由本轮的另一个分支来构建。
- **适配器**：每种开放协议一个，而不是每个品牌一个。每个适配器都实现
  `DeviceAdapter`（`start`、`send`、`stop`）并负责转换。某个适配器出错，
  出问题的只是那台设备，不是 WMS。

契约的改动（最小且向后兼容）：`robot_order` 接受
`action: 'cancel'`，用来取消正在执行的指令（在 VDA 5050 中是即时动作
`cancelOrder`）。旧消息依然有效。

### 2. 机器人：VDA 5050 2.x 版

VDA 5050 是德国汽车工业协会制定的开放标准，让一个主控系统通过 MQTT
给任何品牌的 AGV/AMR 派活。我们完全按 2.1 版的定义使用它：

| MQTT 主题 `uagv/v2/<fabricante>/<serie>/...` | 谁发布 | 在这里的用途 |
|---|---|---|
| `order` | 网关 | `robot_order` → 节点（sequenceId 为偶数）和边（奇数），全部 `released`；动作放在最后一个节点上：`pick`/`drop`（带 `stationType` 和 `loadType`）、`startCharging`，`move` 则不带动作。 |
| `instantActions` | 网关 | 带 `cancel` 的 `robot_order` → `cancelOrder`。 |
| `state` | 机器人 | → `robot_state`：有 `FATAL` 错误或最终动作变成 `FAILED` 时为 `error`；`nodeStates` 清空且最终动作为 `FINISHED` 时为 `arrived`；其余情况为 `charging`、`moving` 或 `idle`。只在有变化时才发出。 |
| `connection`（保留消息，QoS 1） | 机器人或 broker（遗嘱消息） | `CONNECTIONBROKEN` 或 `OFFLINE` → `robot_state` `error`。 |
| `visualization`、`factsheet` | 机器人 | 暂未使用。 |

断线处理：除了 `connection` 主题之外，还有一个看门狗：机器人 65 s 内没有发布 `state`
就视为失联（标准要求至少每 30 s 一次）；如果网关与 broker 断开，
就对它下面所有机器人报错。

分配：契约里不指定哪台机器人；适配器把指令交给第一台在线且空闲的机器人。
如果需要更精细的分配（按库区、电量、距离），以后可以在契约里加一个可选的 `robotId`。

选 2.x 是因为本轮计划要求的就是它，而且它在市场上的时间最长（从 2022 年起）。
3.0 于 2025 年发布（官方仓库已到 3.0.1）；等有真实机器人需要时，
再升级到它，做法是另写一个适配器或加一个版本选项。

**MassRobotics AMR Interoperability Standard。** 这是另一个开放标准，但只用于
**状态上报**（`identityReport` 和 `statusReport`，其中 `operationalState` 取值为
`navigating`、`idle`、`charging`、`offline`、
`manualOverride` 等）：用来在一张公共地图上查看多个品牌的机器人，
而不是给它们派活。没有实现；如果需要，就是一个只读适配器，把
`operationalState` 映射到 `robot_state`
（`navigating` → `moving`、`idle` → `idle`、`charging` → `charging`、
`offline`/`disabled` → `error`）。

### 3. 输送线和分拣机：通过 OPC UA 或 Modbus TCP 连接 PLC

WMS 不控制电机和传感器；那是 PLC 的事。WMS 只说“这箱货去 X 道口”，
PLC 确认实际发生了什么。为了不依赖品牌，定义了一种**带序号的信箱**交换方式，
也就是任何 PLC 程序员都熟悉的“握手”模式：

- 请求（WMS → PLC）：容器、道口和 `Seq`；PLC 接受后把 `Seq` 复制到 `AckSeq`。
- 确认（PLC → WMS）：容器、道口、成功与否、原因和 `Seq`；WMS 读到后写入 `AckSeq`，
  在那之前 PLC 不会发布下一条。
- 通道扫描器（PLC → WMS）：数据加 `Seq`/`AckSeq`，和确认一样。

这样即使网关或 PLC 重启，确认也不会丢失或重复。
逻辑只有一份（`PlcHandshake`）；变的只是变量：

- **OPC UA**（IEC 62541，`opcua-plc.ts`）：带名称的变量
  （`ns=2;s=WMS.Request.Seq`，可配置）。默认安全模式为
  `SignAndEncrypt`，配 `Basic256Sha256` 和用户名；只有明确要求时才用 `None`。
  客户端是 `node-opcua-client`，只在使用这个适配器时才加载
  （它很大；见“依赖包”）。
- **Modbus TCP**（`modbus-plc.ts`）：holding registers，映射表可配置；
  文本按每个寄存器 2 个 ASCII 字符存放，道口用数字加名称映射表，
  原因用代码。Modbus 客户端（功能码 03、06 和 16）就在这里按公开规范自己写的，
  大约 100 行，没有依赖。

**PackML**（OPC 30050，ISA-TR88.00.02）把机器状态标准化了
（模式、Execute/Held/Aborted 之类的状态、命令、状态和报警的 PackTags）。
它适合用来了解输送线是在运行还是停止，但没有定义“把这箱货分出去”，
所以分拨没有用它。留作改进项：读取 PackML 输送线的 `Status.StateCurrent`，
作为心跳上报。

### 4. 灯光模块（pick/put-to-light）

没有开放标准：每种控制器都通过 TCP 讲自己的文本协议。
适配器 `light-modules.ts` 用**模板**（`on`、`off`、
`test`）和一个匹配确认按钮的正则表达式（分组 `address`、
`qty`、`short`）来配置。报文以行尾或 STX/ETX 分帧。数值会被清洗
（去掉控制字符和分隔符），防止一段文本注入另一条消息。
如果操作员确认的数量少于要求，`light_ack` 会带上
`short: true`（短缺）。

### 5. 语音

WMS 和语音服务器之间同样没有开放标准。我们定义了一个简单的协议，每条消息一行 JSON
（`speak` → `confirm`/`error`/`heartbeat`），写在手册里，
这样只要一个小的转换器，就能把它放在任何语音服务器前面。
`expect` 随消息一起传，让语音服务器不用回到 WMS 就能重复提问；
最终校验仍由 WMS 负责。

### 依赖包

- `mqtt`（MQTT.js，5.16.1）：本轮的网关里已经有了。
- `node-opcua-client`：**可选**，不在 lockfile 里；只在使用 `opcua-plc` 时
  通过 `import()` 加载。安装命令：
  `pnpm --filter @almacen/gateway add node-opcua-client`。网络版的 OPC UA 模拟器
  使用 `node-opcua`（同样可选）。
- Modbus、灯光和语音：只用 `node:net`，不需要任何依赖包。

## 测了什么，还缺什么要用真实设备验证

| 部分 | 测试情况 | 怎么测的 | 还缺的真实设备验证 |
|---|---|---|---|
| VDA 5050 | 模拟 | 10 个测试，使用内存 broker 和模拟机器人；另外手动跑过一次，用真实的 MQTT broker（aedes）和同一个模拟机器人：下达指令、到达和取消 | 支持 VDA 5050 2.x 的真实机器人：节点名称和地图、厂家要求的 `pick`/`drop` 参数、`state` 的时间间隔、在一条边中途执行 `cancelOrder` 时的行为、启用 TLS 且每台机器人一个用户的 broker。 |
| OPC UA | 模拟 | 9 个测试，使用内存会话；另外手动跑过一次，用真实的 OPC UA 服务器（node-opcua）和真实客户端，安全模式 `None` | 真实 PLC（例如 S7-1500，或带 OPC UA 服务器的 TwinCAT 控制器）：证书和双向信任、`SignAndEncrypt`、PLC 程序里的真实数据类型、扫描周期。 |
| Modbus TCP | 模拟 | 9 个测试，连接本地端口上的真实 Modbus TCP 服务器（模拟器） | 支持 Modbus TCP 的真实 PLC（例如 Modicon）：文本的字节序（`byteSwap`）、按手册地址从 0 还是 1 开始、单元号。 |
| 灯光 | 模拟 | 9 个测试，连接通过 TCP 模拟的灯条 | 真实控制器：把它的格式抄进模板；按钮的时间；同一个模块上有两个订单时会怎样。 |
| 语音 | 模拟 | 6 个测试，连接模拟的语音服务器 | 真实的语音服务器（头戴耳机加腰挂终端一类的系统）：写一个从它的格式到我们格式的转换器；每段对话的延迟。 |

**没有**测量的：用真实设备的端到端延迟，以及分拣机上每分钟几百箱的负载。

## 安全

- **网络隔离。** PLC、机器人和控制器放在工厂网络（OT）里，
  与办公网络隔开，并且不能访问互联网（NIST SP 800-82 r3 和 IEC 62443 的分区模型）。
  网关是**唯一**一只脚踩在两边的设备：对工厂一侧讲设备协议；对 WMS 一侧，
  只用自己的 token 发起出站 HTTPS。WMS 从不主动向工厂网络建立连接。
- **PLC 上的最小权限。** WMS 只写请求信箱和
  `AckSeq`；绝不碰 PLC 的逻辑、输出或模式。在 OPC UA 中，
  网关的用户只应对这些变量有写权限。Modbus 没有权限机制：
  要在 PLC 上限制可写寄存器的范围；如果 PLC 支持，
  就使用 Modbus/TCP Security（TLS，802 端口）。
- **每台设备独立凭据。** 只要协议允许，每台机器人、PLC 和控制器都用自己的用户
  （每台机器人一个 MQTT 用户，每个网关一个 OPC UA 用户）。
  密码不写进配置：只写出存放密码的环境变量名（`passwordEnv`）。
  每台设备都用自己的 token 在 WMS 中注册（只保存哈希值）。
- **不加密的协议。** Modbus TCP 以及灯光和语音的文本协议都是明文传输：
  它们必须留在工厂网络内部。MQTT 和 OPC UA 在生产环境中必须使用 TLS / `SignAndEncrypt`。
- **不可信的输入。** 设备发来的一切都要对照契约（zod）校验，
  并截断到契约规定的长度；损坏的消息会被忽略。模板会清洗分隔符，防止消息注入。
- **可追溯。** 每条指令和事件都有唯一 id，并在服务端留下记录
  （谁、做了什么、什么时候、结果如何），这是契约的要求。

## 后果

- 只要设备讲的是这些协议之一，增加一台机器人、分拣机、灯条或语音系统就是配置，
  不用写代码。
- 使用专有协议的品牌需要一个新的适配器（或者在灯光和语音的通用适配器前面加一个转换器）；
  核心不用改。
- 在宣称与某台具体设备“兼容”之前，必须用真实设备做完上表里的测试。
  在那之前，合规矩阵把它标为“模拟”。

## 来源

- VDA 5050 2.1.0 版（VDA 官方 PDF）：https://vda.de/dam/jcr:f0c9c019-1506-4dee-998a-e92723fbf025/VDA5050-V2p1p0.pdf ——主题（6.3）、发布者和 QoS（6.5）、保留的 `connection`、`cancelOrder`、动作 `pick`/`drop`/`startCharging`、`state` 至少每 30 s 一次。
- VDA 5050 官方仓库（已发布的版本和 JSON 结构定义）：https://github.com/VDA5050/VDA5050
- MassRobotics AMR Interoperability Standard（JSON 结构定义）：https://github.com/MassRobotics-AMR/AMR_Interop_Standard ，公告：https://www.massrobotics.org/autonomous-mobile-robot-standards-published-by-massrobotics/
- OPC UA，OPC Foundation 的参考规范：https://reference.opcfoundation.org/
- OPC 30050 PackML：https://reference.opcfoundation.org/PackML ，概要见 https://reference.opcfoundation.org/specs/OPC-30050/4.2
- Modbus 规范（Application Protocol V1.1b3、Messaging Implementation Guide、Modbus Security Protocol）：https://modbus.org/modbus-specifications
- NIST SP 800-82 Rev. 3, Guide to Operational Technology (OT) Security：https://csrc.nist.gov/pubs/sp/800/82/r3/final
