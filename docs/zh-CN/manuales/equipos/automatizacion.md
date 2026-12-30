<!-- fuente: docs/manuales/equipos/automatizacion.md ebe3cb06e1e9 -->
# 自动化设备：机器人、输送线、灯光和语音

[Español](../../../manuales/equipos/automatizacion.md) · [English](../../../en/manuales/equipos/automatizacion.md) · **简体中文** · [日本語](../../../ja/manuales/equipos/automatizacion.md) · [Português](../../../pt-BR/manuales/equipos/automatizacion.md) · [Deutsch](../../../de/manuales/equipos/automatizacion.md)

## 一屏速览

- **这是什么：** 接入移动机器人（VDA 5050）、通过 PLC 控制的输送线和分拣机（OPC UA 或 Modbus TCP）、灯光模块和语音系统；全部只用模拟器测试过。
- **直接跳到：** [怎样衔接](#怎样衔接) · [第 1 部分：写给非技术人员](#第-1-部分写给非技术人员) · [第 2 部分：写给技术人员](#第-2-部分写给技术人员)

本手册说明怎样把 almacen-abierto 接入：

- 讲 **VDA 5050** 的**移动机器人**（AMR/AGV）。
- 由 **PLC** 通过 **OPC UA** 或 **Modbus TCP** 控制的**输送线和分拣机**。
- 通过 TCP 的**灯光模块**（pick-to-light 和 put-to-light）。
- 通过 TCP 的**语音系统**。

架构决策及其依据见 [ADR 0010](../../adr/0010-equipos-externos.md)。

> **如实说明现状。** 这些全部是用**模拟器**测试的，不是真实设备。用于作业之前，请用你们的设备做一遍测试（“作业前”一节），并告诉我们哪个品牌和型号能用。

## 怎样衔接

```
WMS  <--internet o red de oficina (HTTPS)-->  gateway  <--red de planta-->  robot / PLC / luces / voz
```

（WMS 经互联网或办公网络（HTTPS）连到网关，网关经车间网络连到机器人、PLC、灯光或语音设备。）

**网关**是一个运行在仓库电脑上的程序。只有它同时与设备和 WMS 通信。WMS 从不直接连接 PLC 或机器人。

---

## 第 1 部分：写给非技术人员

```mermaid
flowchart TD
  A(["向技术人员要：地址、<br/>端口和用户名"]) --> B["向导：机器人、输送线或<br/>分拣机、灯光或语音"]
  B --> C["编码和信息；绝不填密码"]
  C --> D["测试"]
  D --> E{"有响应吗？"}
  E -->|有| F(["已连接"])
  E -->|没有连接| G["检查网关电脑、<br/>车间网络、IP 和端口"]
  G --> D
```

1. 向你们设备的技术人员（或供应商）要这些信息：设备的**地址**（例如 `192.168.10.5`）、**端口**，有的话还有**用户名**。密码绝不在页面上填写：由技术人员把它保存在网关电脑上。
2. 在 WMS 的设备向导中选择类型：
   - “仓库机器人”用于机器人车队。
   - “输送线或分拣机”用于 PLC。
   - “灯光指引（pick to light 或 put to light）”用于 pick/put-to-light 模块。
   - “语音拣货”用于语音系统。
3. 写一个容易辨认的**编码**（例如 `SORTER-01`），以及第 1 步拿到的信息。
4. 点 **测试**。WMS 会发一条测试指令，并告诉你设备有没有响应。
5. 如果显示“没有连接”：检查网关电脑是否开机并连在车间网络上，以及地址和端口是否正确。

你可能看到的消息及其含义：

| 消息 | 发生了什么 | 怎么办 |
|---|---|---|
| no hay robots en línea y libres（没有在线且空闲的机器人） | 所有机器人都在忙、在充电或已关机。 | 等一等，或检查机器人。 |
| el robot perdió la conexión（机器人掉线了） | 机器人离开了无线网络。 | 检查机器人；指令保持待处理。 |
| el PLC no aceptó la petición a tiempo（PLC 没有及时接受请求） | PLC 已停机或处于手动模式。 | 通知维修。 |
| carril lleno / carril inexistente（滑道已满 / 滑道不存在） | 分拣机无法把箱子送到那条滑道。 | 箱子从剔除滑道出来；重新安排位置。 |
| sin conexión con el controlador（与控制器断开） | 灯条或其控制器没有响应。 | 检查控制器的网线。 |

---

## 第 2 部分：写给技术人员

### 没有设备也能测试（模拟器）

在 `apps/gateway` 中：

| 设备 | 命令 | 说明 |
|---|---|---|
| VDA 5050 机器人 | `MQTT_URL=mqtt://localhost:1883 ROBOTS=2 pnpm exec tsx src/simulators/vda5050.ts` | 需要一个 MQTT broker（例如 Mosquitto）。机器人为 `almacen-sim/SIM-001`…… |
| Modbus TCP PLC | `PORT=5020 pnpm exec tsx src/simulators/modbus-plc.ts` | 滑道 1 到 4。输入一个条码再按 Enter，模拟扫描通道的一次读数。 |
| OPC UA PLC | `PORT=4840 pnpm exec tsx src/simulators/opcua-plc.ts` | 需要 `pnpm --filter @almacen/gateway add node-opcua`。变量 `ns=1;s=WMS.*`，安全模式 `None`（仅用于测试）。 |
| 灯条 | `PORT=7000 pnpm exec tsx src/simulators/light-modules.ts` | 输入 `<dirección> [cantidad]` 再按 Enter，模拟按下按钮。 |
| 语音服务器 | `PORT=7100 pnpm exec tsx src/simulators/voice-tcp.ts` | 自动回复预期的内容；输入 `<operador> <palabras>` 来模拟说话。 |

自动化测试：`pnpm --filter @almacen/gateway test`。

### 机器人（适配器 `vda5050`，类型 `robot_fleet`）

```mermaid
flowchart TD
  A(["来自 WMS 的 robot_order"]) --> B{"类型"}
  B -->|pick、drop、move 或 charge| C{"有在线且空闲的机器人吗？"}
  C -->|没有| X1["错误：没有空闲的机器人"]
  C -->|有| D["发布 VDA 5050 order"]
  D --> E["robot_state：moving"]
  E --> F{"完成了吗？"}
  F -->|是| G(["arrived"])
  F -->|致命错误、动作失败<br/>或 65 秒没有 state| H(["error：指令保持<br/>待处理并生成异常"])
  B -->|cancel| I(["instantActions cancelOrder"])
```

WMS 中的一台设备 = 一个车队。配置：

```json
{
  "deviceCode": "FLOTA-01",
  "brokerUrl": "mqtts://broker.planta.local:8883",
  "username": "gateway-almacen",
  "passwordEnv": "MQTT_PASSWORD_FLOTA01",
  "robots": [
    { "robotId": "AMR-1", "manufacturer": "fabricante", "serialNumber": "0001" },
    { "robotId": "AMR-2", "manufacturer": "fabricante", "serialNumber": "0002" }
  ],
  "nodePositions": { "PICK-01": { "x": 12.5, "y": 3.0, "mapId": "planta-baja" } },
  "stationType": "rack",
  "loadType": "tote"
}
```

| 字段 | 默认值 | 用途 |
|---|---|---|
| `interfaceName`、`majorVersion` | `uagv`、`v2` | 主题的开头：`uagv/v2/<fabricante>/<serie>/<tema>`。 |
| `version` | `2.1.0` | 每条消息都带上。 |
| `nodePositions` | 无 | 每个节点的坐标，用于机器人不认识节点名称的情况。 |
| `stationType`、`loadType` | `rack`、`tote` | `pick` 和 `drop` 的参数（厂商会说明它要哪些）。 |
| `stateTimeoutMs` | `65000` | 超过这段时间没有 `state`，就认为机器人已失联。 |

它对 WMS 的每种指令做什么：

- `robot_order` `pick`/`drop`/`move`/`charge`：发布 `order`，`nodes` 中的每个元素对应一个节点，动作放在最后一个节点上（`charge` 用 `startCharging`）。指令发给第一个在线且空闲的机器人。
- `robot_order` `cancel`：向持有该指令的机器人发布带 `cancelOrder` 的 `instantActions`。
- `robot_state` 事件：工作中为 `moving`，完成时为 `arrived`，`error`（FATAL 错误、动作失败、连接丢失、没有上报），`charging`，`idle`。

### 输送线和分拣机（适配器 `opcua-plc` 和 `modbus-plc`，类型 `conveyor` 和 `sorter`）

```mermaid
sequenceDiagram
  participant W as WMS 和网关
  participant P as PLC
  W->>P: 请求：容器、滑道和 Seq
  P-->>W: AckSeq = Seq，2 秒之内
  Note over W,P: 没有及时收到 AckSeq：PLC 未接受，通知维修
  P->>W: 确认：容器、实际滑道、ok 和原因，Seq + 1
  W-->>P: AckSeq = Seq
  Note over W,P: 因滑道已满或不存在 ok = 0：箱子进入剔除并生成异常
```

#### 写给 PLC 程序员：三个信箱

WMS 从不控制电机。它只使用三个带序号的信箱：

1. **请求**（WMS 写）：容器、滑道，最后写 `Seq`。PLC 把请求存入自己的跟踪后，把 `Seq` 复制到 `AckSeq`。WMS 等待这份副本（默认 2 秒），在此之前不会写入下一条请求。
2. **确认**（PLC 写）：箱子通过（或没能通过）分流器时，PLC 写入容器、实际滑道、ok（1/0）、原因，最后写 `Seq` + 1。只要 `Seq ≠ AckSeq`，信箱就处于占用状态：PLC 把后续的确认存在自己的队列里。WMS 读取、发出通知，并写入 `AckSeq = Seq`。
3. **扫描通道的扫描器**（可选，PLC 写）：数据和 `Seq`，与确认相同。

序号从 1 到 32000，然后回到 1。零表示“从未使用过”。

#### OPC UA

```json
{
  "deviceCode": "SORTER-01",
  "endpointUrl": "opc.tcp://192.168.10.5:4840",
  "securityMode": "SignAndEncrypt",
  "securityPolicy": "Basic256Sha256",
  "username": "wms-gateway",
  "passwordEnv": "OPCUA_PASSWORD_SORTER01",
  "nodePrefix": "ns=3;s=WMS",
  "laneType": "Int16"
}
```

默认变量（`<prefijo>.` + 名称）；任何一个都可以在 `nodes` 中修改（当 PLC 用别的方式命名变量时很有用，例如按数据块加引号：`"nodes": { "requestSeq": "ns=3;s=\"WMS\".\"Req\".\"Seq\"" }`）：

| 信箱 | 变量 | 类型 |
|---|---|---|
| 请求 | `Request.Container`、`Request.Lane`、`Request.Seq`；PLC 写 `Request.AckSeq` | String、`laneType`、`seqType` |
| 确认 | `Confirm.Container`、`Confirm.Lane`、`Confirm.Ok`、`Confirm.Reason`、`Confirm.Seq`；WMS 写 `Confirm.AckSeq` | String、`laneType`、Boolean、String、`seqType` |
| 扫描器 | `Scan.Data`、`Scan.Seq`；WMS 写 `Scan.AckSeq` | String、`seqType` |

`seqType` 默认为 `Int32`，`laneType` 默认为 `String`。设为 `"scanner": false` 时不读取扫描器。OPC UA 客户端（`node-opcua-client`）需要另外安装：`pnpm --filter @almacen/gateway add node-opcua-client`。第一次运行时会生成网关的证书；需要在 PLC 上把它标记为受信任（PLC 的证书也要在网关上标记为受信任）。

#### Modbus TCP

```json
{
  "deviceCode": "BANDA-01",
  "host": "192.168.10.6",
  "port": 502,
  "unitId": 1,
  "lanes": { "RAMPA-NORTE": 1, "RAMPA-SUR": 2, "RECHAZO": 99 }
}
```

默认的保持寄存器映射（地址 0 = 第一个寄存器；如果 PLC 手册从 40001 或从 1 开始编号，请相应减去）：

| 寄存器 | 内容 | 谁写 |
|---|---|---|
| 0-9 | 请求的容器（ASCII，每个寄存器 2 个字符，共 20 个字符） | WMS |
| 10 | 请求的滑道（数字） | WMS |
| 11 | 请求的 Seq | WMS |
| 12 | 请求的 AckSeq | PLC |
| 20-29 | 已确认的容器 | PLC |
| 30 | 实际滑道 | PLC |
| 31 | Ok（1 是，0 否） | PLC |
| 32 | 原因代码（0 表示无） | PLC |
| 33 | 确认的 Seq | PLC |
| 34 | 确认的 AckSeq | WMS |
| 40 | 扫描器的 Seq | PLC |
| 41 | 扫描器的 AckSeq | WMS |
| 42 | 读数长度（字符数） | PLC |
| 43-74 | 读数（ASCII，64 个字符） | PLC |

选项：`requestBase`、`confirmBase`、`scanBase`（没有扫描器时为 `null`）、`containerRegs`、`scanRegs`、`byteSwap`（字符顺序颠倒时用，比如读出 "BA" 而不是 "AB"）、`reasonCodes`（默认 1 滑道不存在、2 滑道已满、3 没有读数、4 箱子超出尺寸、5 没有到达分流器）、`pollMs`（100）、`acceptTimeoutMs`（2000）、`timeoutMs`（1000）。

### 灯光模块（适配器 `light-modules`，类型 `light_module`）

```mermaid
flowchart LR
  A(["light_on：库位、数量<br/>和颜色"]) --> B["灯亮起"]
  B --> C["操作员取货后<br/>按下确认"]
  C --> D{"确认的是要求的数量吗？"}
  D -->|是| E(["pick.confirm"])
  D -->|更少| F(["short：缺货"])
  B -.->|与控制器断开| X["检查网线"]
```

```json
{
  "deviceCode": "LUCES-01",
  "host": "192.168.10.20",
  "port": 7000,
  "framing": "line",
  "templates": { "on": "ON;{address};{qty};{color};{text}", "off": "OFF;{address}", "test": "" },
  "ackPattern": "^ACK;(?<address>[^;]+);(?<qty>\\d+)(?:;(?<short>[01]))?$",
  "slots": { "A-01-01": "101", "A-01-02": "102" },
  "colors": { "verde": "G", "rojo": "R" }
}
```

- 把控制器手册里的格式抄到 `templates`。变量：`{address}`、`{qty}`、`{color}`、`{text}`。
- `ackPattern` 用来识别确认按钮。命名分组：`address`（必填）、`qty` 和 `short`（1 = 缺货）。如果操作员确认的数量少于要求的，即使控制器没有标记，WMS 也会收到 `short: true`。
- `framing`：`line`（行结束符）或 `stx_etx`（0x02 ... 0x03）。
- `unsafeChars`（`;|,`）：会从取值中去掉，避免一段文字夹带另一条消息。

### 语音（适配器 `voice-tcp`，类型 `voice`）

```mermaid
sequenceDiagram
  participant W as WMS 和网关
  participant V as 语音服务器
  W->>V: speak，带文字和预期听到的内容
  V-->>W: confirm，带操作员说的话和任务
  V-->>W: error，例如操作员未登录
  V-->>W: heartbeat
```

```json
{ "deviceCode": "VOZ-01", "host": "192.168.10.30", "port": 7100 }
```

网关连接语音服务器，每条消息用一行 JSON（UTF-8）通信：

```text
gateway -> voz: {"type":"speak","id":"<uuid>","operator":"OP-07","text":"Pasillo 3, nivel 2","expect":"42"}
voz -> gateway: {"type":"confirm","operator":"OP-07","words":"42","replyTo":"<uuid>","taskId":"<uuid opcional>"}
voz -> gateway: {"type":"error","replyTo":"<uuid>","reason":"operador sin sesión"}
voz -> gateway: {"type":"heartbeat"}
```

如果你们的语音系统有自己的格式，就在它和网关之间放一个小的转换程序，或者写一个接口相同的新适配器。

### 安全（生产环境必须遵守）

- 车间设备放在自己的网络里，不连互联网。只有网关电脑能同时看到两个网络，而且它连 WMS 只走 HTTPS。
- 密码只放在网关电脑的环境变量里；配置中写的是变量的**名称**（`passwordEnv`）。
- MQTT 用 TLS（`mqtts://`），每个机器人一个用户；OPC UA 用 `SignAndEncrypt`。
- Modbus、灯光和语音不加密：绝不能让它们离开车间网络。在 PLC 上，只让信箱的寄存器可写。

### 作业前（用真实设备测试）

1. 把网关接到设备上，并从向导运行测试指令。
2. 机器人：发一条短的 `move` 指令、一条 `pick`，并在中途取消一条。
3. 分拣机：把 20 个箱子发到不同的滑道，一个发到已满的滑道，一个发到不存在的滑道；检查是否收到 22 条确认且没有重复。
4. 灯光：点亮 5 个模块，确认一个完整的和一个有缺货的。
5. 语音：与一位操作员完成一次完整对话，再做一次说错数字的对话。
6. 拔掉网线 30 秒后再插上：网关应当发出提醒并自动恢复。

### 新增其他品牌或协议

新建 `apps/gateway/src/adapters/<nombre>.ts`，写一个实现 `@almacen/device-contract` 中 `DeviceAdapter`（`name`、`kinds`、`start`、`send`、`stop`）的类，再在 `src/simulators/<nombre>.ts` 写它的模拟器，在 `test/<nombre>.test.ts` 写一个用 `DeviceEvent.parse` 校验每个事件的测试。以本手册五个适配器中最相近的那个为例。
