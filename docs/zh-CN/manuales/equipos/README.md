<!-- fuente: docs/manuales/equipos/README.md 69615c6958ef -->
# 设备手册：网关与 SDK

[Español](../../../manuales/equipos/README.md) · [English](../../../en/manuales/equipos/README.md) · **简体中文** · [日本語](../../../ja/manuales/equipos/README.md) · [Português](../../../pt-BR/manuales/equipos/README.md) · [Deutsch](../../../de/manuales/equipos/README.md)

## 一屏速览

- **这是什么：** 设备的技术手册：网关怎样运作、怎样把它装成服务、它的配置文件、每个适配器、模拟器、SDK、线上传输格式，以及怎样新增适配器。
- **代码：** `apps/gateway`、`apps/device-sdk` 和 `apps/device-contract`（各自都有 README）。
- **直接跳到：** [1. 怎样运作](#1-怎样运作) · [2. 分步操作](#2-分步操作) · [5. 适配器](#5-适配器) · [8. 模拟器](#8-没有硬件也能测试模拟器) · [9. SDK](#9-sdk接入你自己的设备) · [11. 新增适配器](#11-新增适配器) · [13. 已测试与模拟的](#13-哪些已测试哪些是模拟的)

写给把标签打印机、扫描器、电子秤、RFID 读取器、输送带和其他设备接入 almacen-abierto 的技术人员。如果你不是技术人员，请从网页应用里的设备向导开始：它会引导你登记设备并给你令牌；本手册讲的是在仓库电脑上安装网关这一步。

目录：

1. [怎样运作](#1-怎样运作)
2. [分步操作](#2-分步操作)
3. [把网关装成服务（Linux 和 Windows）](#3-把网关装成服务)
4. [配置文件](#4-配置文件)
5. [适配器](#5-适配器)
6. [用 --check 检查](#6-用---check-检查)
7. [日志、断网队列和指令](#7-日志断网队列和指令)
8. [没有硬件也能测试：模拟器](#8-没有硬件也能测试模拟器)
9. [SDK：接入你自己的设备](#9-sdk接入你自己的设备)
10. [线上传输格式（curl、Python、任何语言）](#10-线上传输格式)
11. [新增适配器](#11-新增适配器)
12. [安全](#12-安全)
13. [哪些已测试、哪些是模拟的](#13-哪些已测试哪些是模拟的)

---

## 1. 怎样运作

WMS 从不直接讲每台设备的协议。它只讲一份统一的**契约**（`apps/device-contract/src/index.ts`）：设备发送**事件**（一次扫码、一个重量、RFID 读数……），并接收**指令**（打印、去皮、分拣、亮灯……）。**网关**是一个运行在仓库电脑上的小程序，负责在这份契约和每台设备之间翻译。

```mermaid
flowchart LR
  subgraph 仓库
    IMP[Zebra 打印机<br/>TCP 9100]
    BAS[电子秤<br/>串口/USB]
    ESC[固定式扫描器<br/>TCP]
    RFID[RFID 读取器<br/>TCP/HTTP]
    MQ[MQTT 设备]
    GW[网关<br/>apps/gateway]
    COLA[(磁盘队列)]
  end
  WMS[WMS 服务器]
  IMP <--> GW
  BAS --> GW
  ESC --> GW
  RFID --> GW
  MQ <--> GW
  GW --- COLA
  GW -- "POST 事件" --> WMS
  WMS -- "GET 指令（长轮询）" --> GW
  GW -- "ack ok / 原因" --> WMS
```

- 每台设备都有自己的**令牌**（WMS 只在登记时显示一次，并且只保存它的指纹）。网关使用每台设备各自的令牌，因此每个事件和每条指令都能追溯到那台设备。
- 网关**不需要对外开放端口**：始终是它主动调用服务器（指令通过“长轮询”到达：它发起询问，一有指令服务器就立即回复，没有的话 25 秒后回复）。
- 断网时，事件保存在磁盘上，恢复后按顺序发送，不会重复。

用网关还是 SDK？

| 情况 | 用什么 |
|---|---|
| 常见设备（打印机、扫描器、电子秤、RFID、MQTT、webhook） | **网关**，只需配置 |
| 在扫码枪或电脑上像键盘一样输入的扫描器 | 什么都不用：网页应用已经能读取 |
| 你自己的程序，或带自有 API 的设备 | **SDK**（Node）或直接用 HTTP（curl、Python……） |
| 机器人、输送带和分拣机的 PLC、灯光、语音 | 这些设备的网关适配器（同一个适配器注册表） |

## 2. 分步操作

```mermaid
flowchart TD
  A(["在 WMS 中登记设备"]) --> B["复制令牌：只显示一次"]
  B --> C["在一台能连到设备的电脑上<br/>安装网关"]
  C --> D["gateway.yaml：用向导给的<br/>配置段或示例"]
  D --> E["令牌放进环境变量"]
  E --> F["--check"]
  F --> G{"全部 OK？"}
  G -->|缺令牌或 401| H["重新复制或更换令牌"]
  G -->|设备没有响应| I["IP、端口、线缆或端口权限：<br/>见第 6 节的表"]
  H --> F
  I --> F
  G -->|是| J["启动服务"]
  J --> K(["从 WMS 发一条测试指令"])
```

1. 在 WMS 中**登记设备**（系统管理 → 设备，或用向导）。记下**编码**（例如 `BASC-RECIBO-1`），并复制**令牌**。
2. 在仓库里一台能通过网络连到设备、或接着 USB/串口线的电脑上**安装网关**（[第 3 节](#3-把网关装成服务)）。
3. **编写配置**：网页向导（第 4 步）已经给出了这台设备的 `gateway.yaml` 配置段，带有它的 `codigo`、`token_env` 和适配器（[连接设备](conectar-un-equipo.md#5-第-4-步登记并保存令牌)）。如果有多台设备或情况比较复杂，就复制 `apps/gateway/examples/gateway.ejemplo.yaml`，只留下你的设备，再改 IP、端口和编码（[第 4 节](#4-配置文件)）。
4. 把**令牌放进**环境变量（绝不写进文件）。
5. **检查**：`--check` 会逐台说明哪些正常、哪些有问题（[第 6 节](#6-用---check-检查)）。
6. **启动服务**，并从 WMS 发一条测试指令。

## 3. 把网关装成服务

```mermaid
flowchart LR
  A(["Node 22 和 pnpm"]) --> B["只为网关执行 pnpm install"]
  B --> C["手动运行 --adaptadores 和 --check"]
  C --> D{"Linux 还是 Windows？"}
  D -->|Linux| E["systemd 服务，用独立用户<br/>和 tokens.env"]
  D -->|Windows| F["WinSW 或计划任务"]
  E --> G(["自动启动，崩溃后自动重启"])
  F --> G
  B -.->|没有 serialport 的二进制| H["其他适配器照常工作；<br/>--check 会提示"]
```

要求：Node 22 或更新版本、pnpm 10（随 Node 提供：`corepack enable`），以及一份代码仓库副本。网关用 `tsx` 运行（不需要编译）。

```bash
# 只安装网关及其依赖
cd /opt/almacen-abierto
pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."

# 手动测试
cd apps/gateway
node --import tsx src/cli.ts --adaptadores
node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml --check
```

> `--import tsx` 是从当前文件夹解析的：一定要在 `apps/gateway` 里运行（在服务中就是 `WorkingDirectory`）。

串口使用 `serialport` 包，它自带针对 Linux、Windows 和 macOS（x64 和 arm64）预编译好的二进制文件。如果你的机器上没有对应的二进制，其他适配器照常工作，`--check` 会提示这一点。

### Linux（systemd）

```bash
sudo useradd --system --home /var/lib/almacen-gateway --shell /usr/sbin/nologin almacen-gw
sudo usermod -aG dialout almacen-gw         # 用于读取 /dev/ttyUSB* 和 /dev/ttyACM*
sudo mkdir -p /etc/almacen-gateway
sudo cp apps/gateway/examples/gateway.ejemplo.yaml /etc/almacen-gateway/gateway.yaml
sudo nano /etc/almacen-gateway/gateway.yaml  # cola.carpeta: /var/lib/almacen-gateway/cola

# 令牌：一个只有 root 能读的文件（systemd 把它们传给服务）
sudo tee /etc/almacen-gateway/tokens.env > /dev/null <<'EOF'
ALMACEN_TOKEN_IMP_ANDEN_1=pega-aqui-el-token
ALMACEN_TOKEN_BASC_RECIBO_1=pega-aqui-el-token
EOF
sudo chmod 600 /etc/almacen-gateway/tokens.env
```

`/etc/systemd/system/almacen-gateway.service`：

```ini
[Unit]
Description=Gateway de equipos de almacen-abierto
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=almacen-gw
Group=almacen-gw
SupplementaryGroups=dialout
WorkingDirectory=/opt/almacen-abierto/apps/gateway
EnvironmentFile=/etc/almacen-gateway/tokens.env
ExecStart=/usr/bin/node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml
Restart=always
RestartSec=5
StateDirectory=almacen-gateway
# 加固：服务只能写入自己的状态文件夹。
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/almacen-gateway

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now almacen-gateway
journalctl -u almacen-gateway -f            # 实时查看日志
```

### Windows

1. 安装 Node 22（nodejs.org 的官方安装程序），然后以管理员身份打开终端，运行：`corepack enable`。
2. 把代码仓库复制到 `C:\almacen-abierto`，运行 `pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."`。
3. 新建 `C:\almacen-gateway\gateway.yaml`，在 `cola.carpeta` 中填 `C:\almacen-gateway\cola`。令牌用 `token_archivo`（每台设备一个文件，放在 `C:\almacen-gateway\tokens\`，权限只给服务账号），或用系统环境变量。
4. 测试：`cd C:\almacen-abierto\apps\gateway`，然后 `node --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml --check`。

**用 WinSW 装成服务**（一个免费程序，能把任何可执行文件包装成 Windows 服务）：从它在 GitHub 上的官方页面下载 `WinSW-x64.exe`，放到 `C:\almacen-gateway\` 并改名为 `almacen-gateway.exe`，在它旁边新建 `almacen-gateway.xml`：

```xml
<service>
  <id>almacen-gateway</id>
  <name>Gateway de equipos de almacen-abierto</name>
  <description>Conecta impresoras, escáneres y básculas con el WMS.</description>
  <executable>C:\Program Files\nodejs\node.exe</executable>
  <arguments>--import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml</arguments>
  <workingdirectory>C:\almacen-abierto\apps\gateway</workingdirectory>
  <onfailure action="restart" delay="5 sec"/>
  <log mode="roll-by-size"/>
</service>
```

然后运行 `almacen-gateway.exe install` 和 `almacen-gateway.exe start`。日志在 `C:\almacen-gateway\almacen-gateway.out.log`。

**不另装任何东西**（任务计划程序）：新建 `C:\almacen-gateway\gateway.cmd`：

```bat
@echo off
cd /d C:\almacen-abierto\apps\gateway
"C:\Program Files\nodejs\node.exe" --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml >> C:\almacen-gateway\gateway.log 2>&1
```

再把它登记为随 Windows 启动：`schtasks /Create /TN "almacen-gateway" /SC ONSTART /RU SYSTEM /TR "C:\almacen-gateway\gateway.cmd"`。（它崩溃后不会自动重启；WinSW 会。）

在 Windows 上，串口叫 `COM3`、`COM4`……（设备管理器 → 端口（COM 和 LPT））。

## 4. 配置文件

YAML 或 JSON。带注释的完整示例：[`apps/gateway/examples/gateway.ejemplo.yaml`](../../../../apps/gateway/examples/gateway.ejemplo.yaml)。

| 键 | 用途 | 默认值 |
|---|---|---|
| `servidor.url` | WMS 的地址。必须是 `https://`，除非是 `localhost` 或设了 `permitir_http_sin_cifrar: true` | — |
| `servidor.espera_ordenes_s` | 获取指令时的长轮询等待时间（1 到 25 秒） | 25 |
| `cola.carpeta` | 断网时事件和指令日志的保存位置 | `./cola-equipos`（相对于配置文件） |
| `registro.nivel` | `debug`、`info`、`warn`、`error` | `info` |
| `registro.archivo` | 除了屏幕之外，还把日志写入一个文件 | — |
| `latido_s` | 每台设备多久报告一次“我还在” | 60 |
| `tiempo_orden_ms` | 设备执行一条指令的最长时间 | 15000 |
| `equipos[]` | 每台设备一段（见下） | — |

每台设备：

| 键 | 用途 |
|---|---|
| `codigo` | 在 WMS 中登记时用的编码 |
| `nombre` | 可选，只用于日志 |
| `token_env` | 存放令牌的环境变量（推荐） |
| `token_archivo` | 或者一个只包含令牌的文件 |
| `adaptador` | 适配器名称（[第 5 节](#5-适配器)） |
| `opciones` | 该适配器的选项 |
| `activo` | 设为 `false` 可以停用而不删除 |

错误会用西班牙语说明，并给出确切路径，例如：

```
La configuración tiene 2 problema(s):
  - equipos[1].opciones.host: Entrada inválida: se esperaba texto, recibido indefinido
  - equipos[2].codigo: "BASC-01" está repetido.
```

（意思是：配置有 2 个问题；equipos[1].opciones.host 应为文本却没有值；equipos[2].codigo 的 "BASC-01" 重复了。）

如果有人在文件里写了 `token:`，网关**不会启动**，并要求把它移到环境变量里。

## 5. 适配器

`node --import tsx src/cli.ts --adaptadores` 会列出它们。所有适配器都接受 `test` 指令（连接测试），对不属于自己的指令会拒绝并说明原因（例如发给打印机的 `tare`）。

### zpl-tcp：网络标签打印机

Zebra 及兼容 ZPL 的打印机，端口 9100。每张标签开一个连接，发送 ZPL 后关闭。状态用 `~HS` 查询（纸、打印头、色带、暂停）。

| 选项 | 默认值 | 说明 |
|---|---|---|
| `host` | — | 打印机的 IP（最好固定） |
| `puerto` | 9100 | |
| `tiempo_ms` | 5000 | |
| `estado_antes_de_imprimir` | false | 设为 `true` 时每张标签前检查纸和打印头（多花几毫秒） |

指令：`print`，可用 `language: zpl`（原样发送）或 `text`（生成一张简单标签）；`pdf` 会被拒绝（PDF 标签从浏览器打印）。`copies` 把标签发送多次。出问题时，`test` 会回复“缺标签纸”“打印头打开”等。

### scanner-serial：串口或 USB-COM 扫描器

用于 RS-232 或 USB-COM（CDC）模式的扫描器。每个以后缀结尾的条码都作为 `scan` 事件发送。

| 选项 | 默认值 | 说明 |
|---|---|---|
| `ruta` | — | `/dev/ttyACM0`、`/dev/ttyUSB0`、`COM3`，串口转网络时用 `tcp://IP:PUERTO` |
| `baudios`、`bits_datos`、`paridad`、`bits_parada` | 9600, 8, none, 1 | 按扫描器手册填写 |
| `sufijo` | `auto` | `auto`（CR 或 LF）、`CR`、`LF`、`CRLF`、`TAB`、`ETX`、`ninguno`（靠静默断开），或确切的文字 |
| `quitar_prefijo` | — | 扫描器加在前面、需要去掉的文字 |
| `longitud_minima` | 1 | 更短的读数会被忽略 |
| `prefijo_aim` | false | 扫描器发送 `]E0`、`]C1`……时：用来识别码制 |

线缆断开时，会以逐渐加长的间隔自动重试。

### scale-serial：串口电子秤

连续模式（电子秤每秒发送多个读数）或按需模式（网关发送 `pedir_peso`）。重量到达 WMS 时一律以克为单位。

| 选项 | 默认值 | 说明 |
|---|---|---|
| `ruta`、`baudios`…… | | 与扫描器相同 |
| `formato` | `auto` | `auto` 能识别 `ST,GS,+  1.250kg`、`2,5 lb`、`W: 12.0`…… |
| `expresion` | — | 配合 `formato: regex`：分组 `(?<peso>…)`，可选 `(?<unidad>…)` 和 `(?<estado>…)` |
| `unidad_por_defecto` | `kg` | 电子秤不发送单位时使用（`g`、`kg`、`lb`、`oz`） |
| `marcas_estable` / `marcas_inestable` | `[ST]` / `[US, MO, M, ?]` | 表示稳定与否的标记词 |
| `lecturas_iguales_para_estable` | 3 | 电子秤不标记时：连续 N 个相同读数即视为稳定 |
| `cambio_minimo_g` | 5 | 小于此值的变化不发送 |
| `intervalo_minimo_ms` | 500 | 不稳定重量之间的最小间隔 |
| `pedir_peso` / `pedir_cada_ms` | — / 500 | 用于按需取重的电子秤（例如 `W` 或 `P`） |
| `comando_tara` | `T` | 收到 `tare` 指令时发送的内容 |
| `fin_de_comando` | `CRLF` | 命令的结束符 |

为了不让 WMS 过载，只有重量变化足够大，或从不稳定变为稳定时，才会发送事件。（去皮后的）负重量不发送。

### scanner-tcp：TCP 固定式扫描器或扫描通道

| 选项 | 说明 |
|---|---|
| `modo: cliente` + `host` + `puerto` | 网关连接扫描器（相机和扫描通道最常见的方式） |
| `modo: servidor` + `puerto`（+ `host`、`ips_permitidas`） | 扫描器连接网关 |
| `sufijo`、`quitar_prefijo`、`longitud_minima`、`prefijo_aim` | 与 scanner-serial 相同 |

服务器模式下，要在 `ips_permitidas` 中填上扫描器的 IP。

### rfid-tcp：TCP 或 HTTP 的 RFID 读取器

| 选项 | 默认值 | 说明 |
|---|---|---|
| `modo` | — | `cliente`（网关去连接）、`servidor`（读取器来连接）或 `http`（读取器发 POST） |
| `formato` | `lineas` | `lineas`：`EPC`、`EPC,antena` 或 `EPC;antena;rssi`。`json`：`{ "epcs": [...], "antenna": 1 }`、`{ "epc" | "idHex", "antenna" }` 的列表，或 `{ "data": { "idHex", "antenna" } }` |
| `agrupar_ms` | 300 | 汇总读数，每个天线发一个事件 |
| `ignorar_repetidos_ms` | 2000 | 同一个标签在这段时间内不重复发送 |
| `solo_hex` | true | 丢弃不是十六进制的读数 |
| `ruta`、`secreto_env` | `/rfid`, — | 仅限 `http` 模式。设了密钥时，读取器发送 `Authorization: Bearer <secreto>` |

**LLRP**（读取器的标准二进制协议，端口 5084）留待以后：几乎所有固定式读取器都能在自己的配置里改为不经 LLRP、直接发 TCP 或 HTTP。如果你的读取器只支持 LLRP，就用 SDK 配合一个 LLRP 库，或用厂商的中间件转成 HTTP。

### mqtt-generic：讲 MQTT 的设备

| 选项 | 说明 |
|---|---|
| `url` | `mqtt://`、`mqtts://`、`ws://` 或 `wss://` |
| `usuario`、`contrasena_env`、`client_id`、`ca_archivo` | 密码放在环境变量里 |
| `escuchar[]` | `tema`（接受 `+`、`#` 和 `{equipo}`）、`tipo`（事件类型）、`formato`（`json` 或 `texto`）、`campos`（字段 → JSON 中路径的映射，例如 `grams: lectura.peso_g`）、`unidad`（用于文本形式的重量） |
| `ordenes.tema` | 每条指令发布到哪个主题（`{equipo}`、`{tipo}`）；消息就是指令的 JSON |
| `ordenes.qos` | 0、1 或 2（默认 1） |
| `ordenes.esperar_resultado` | `tema` 和 `tiempo_ms`：设备回复 `{ "id": "<id de la orden>", "ok": true }` 或 `{ "ok": false, "reason": "…" }`。不设的话，指令一发布就视为完成 |

文本格式能识别 `scan`（文本即条码）、`weight`（一个数字）、`rfid_read`（用空格或逗号分隔的 EPC）和 `heartbeat`。其他类型需要 JSON。

### http-webhook：带 HTTP API 的设备

| 选项 | 说明 |
|---|---|
| `escuchar.puerto`、`ruta`（`/evento`）、`host`（`0.0.0.0`） | 设备用 POST 发送一个事件、一个列表或 `{ "events": [...] }`。id、时间和编码会自动填上 |
| `escuchar.secreto_env` | 在网络上监听时必填；设备发送 `Authorization: Bearer <secreto>` |
| `escuchar.ips_permitidas` | 可选 |
| `enviar.url` | 每条指令用 POST 发送（契约的 JSON）。2xx = 已完成；`{ "ok": false, "reason": "…" }` = 被拒绝 |
| `enviar.secreto_env`、`tiempo_ms` | 可选：作为 `Authorization: Bearer` 发送 |

如果一批里有一个错误的事件，整批都会以 400 拒绝并说明原因。

## 6. 用 --check 检查

```mermaid
flowchart TD
  A(["--check"]) --> B{"能写入队列吗？"}
  B -->|不能| X1["FALLA：文件夹权限"]
  B -->|能| C["逐台设备"]
  C --> D{"令牌变量存在吗？"}
  D -->|不存在| X2["FALLA：填上令牌"]
  D -->|存在| E{"服务器接受令牌吗？"}
  E -->|401、403 或 404| X3["FALLA：令牌、设备<br/>已归档或 URL"]
  E -->|接受| F{"设备有响应吗？"}
  F -->|没有| X4["FALLA：网络、端口或<br/>设备给出的原因"]
  F -->|有| G(["OK；不执行指令也不打印"])
```

```bash
node --import tsx src/cli.ts --config gateway.yaml --check
# 或者在代码仓库根目录：
pnpm --filter @almacen/gateway check -- --config /ruta/gateway.yaml
```

对每台设备检查：令牌是否存在、服务器是否接受它（只发送一个标记为测试的心跳），以及设备是否响应（打印机返回状态、电子秤返回一个重量、MQTT broker 验证用户……）。**不执行指令，也不打印。** 全部正常时以代码 0 退出，有问题时以 1 退出。

```
[OK]    cola: se puede escribir en /var/lib/almacen-gateway/cola
[OK]    IMP-ANDEN-1 token: variable ALMACEN_TOKEN_IMP_ANDEN_1
[OK]    IMP-ANDEN-1 servidor: contesta y acepta el token
[FALLA] IMP-ANDEN-1 equipo: la impresora 192.168.1.50:9100 contesta, pero: La impresora está sin etiquetas, cabezal abierto.
[FALLA] BASC-RECIBO-1 equipo: Sin permiso para abrir el puerto /dev/ttyUSB0. En Linux agrega el usuario del gateway al grupo "dialout"...
```

（网关用西班牙语输出：队列可写；IMP-ANDEN-1 的令牌和服务器正常，但打印机缺标签纸、打印头打开；BASC-RECIBO-1 没有权限打开串口，在 Linux 上要把网关用户加入 "dialout" 组。）

| 消息 | 怎么办 |
|---|---|
| Falta la variable de entorno …（缺少环境变量……） | 把令牌放进那个变量（或服务的 `tokens.env`） |
| El servidor no reconoce el token (401)（服务器不认识令牌） | 重新复制令牌；丢了的话，在 WMS 里重新生成一个 |
| El servidor rechazó al equipo (403)（服务器拒绝了设备） | 设备已停用，或编码与令牌不对应 |
| El servidor no tiene esa ruta (404)（服务器没有这个路由） | 检查 `servidor.url`，以及 WMS 是否有设备模块 |
| …certificado… (NODE_EXTRA_CA_CERTS)（证书） | 服务器用的是自签证书：`NODE_EXTRA_CA_CERTS=/ruta/ca.pem` |
| …rechazó la conexión（拒绝连接） | 设备没开机，或 IP、端口不对 |
| …no contestó a tiempo（没有及时响应） | 网络不对、防火墙或线缆 |
| No existe el puerto …（端口不存在） | USB 线、端口名称（`ls /dev/tty*`、设备管理器） |
| Sin permiso para abrir …（没有权限打开） | Linux：`dialout` 组，并重新登录或重启服务 |
| …ocupado por otro programa（被另一个程序占用） | 关闭那个程序（另一个网关、厂商软件） |
| La báscula manda datos, pero no se entiende el peso（电子秤有数据，但读不懂重量） | 检查 `baudios`、`formato` 或 `expresion` |
| …rechazó el usuario o la contraseña（拒绝了用户名或密码） | MQTT broker 的用户名和密码 |

## 7. 日志、断网队列和指令

```mermaid
flowchart TD
  A(["设备事件"]) --> B[("磁盘队列<br/>EQUIPO.jsonl")]
  B --> C{"与 WMS 的网络通吗？"}
  C -->|不通| D["1 秒、2 秒、4 秒……重试<br/>最长 60 秒"]
  D --> C
  C -->|通| E["按顺序发送，每批 500 条"]
  E --> F{"逐个事件的回应"}
  F -->|ok 或 duplicate| G(["从队列中移除"])
  F -->|400：数据有误| H(["移到 rechazados.jsonl"])
  O(["来自 WMS 的指令"]) --> P{"已在 ordenes.json 里吗？"}
  P -->|已完成| Q(["只重新确认"])
  P -->|因重启只做了一半| R(["拒绝：重做前<br/>先检查设备"])
  P -->|新的| S["执行"]
  S --> T(["ack ok 或原因"])
```

**日志。** 每件事一行，带本地时间、级别和设备：

```
2026-12-23 10:15:02 INFO  [BASC-RECIBO-1] Conectado con el puerto /dev/ttyUSB0.
2026-12-23 10:15:40 AVISO [IMP-ANDEN-1] No se pudo hablar con el servidor: el servidor rechazó la conexión. Los eventos se guardan en disco y se mandarán al volver la conexión.
2026-12-23 10:17:03 INFO  [IMP-ANDEN-1] Conexión con el servidor recuperada. Enviando 12 evento(s) guardados.
2026-12-23 10:17:04 INFO  [IMP-ANDEN-1] Orden print hecha (31 ms).
```

（日志是西班牙语：已连接串口；连不上服务器，事件先存到磁盘，恢复后发送；已恢复与服务器的连接，正在发送 12 个保存的事件；print 指令已完成。）

重复出现的错误只写一次，不会每秒都写。令牌和密码永远不会写进日志。设成 `registro.nivel: debug` 可以看到每个读数。

**断网队列。** 每个事件在发送前先写入 `cola.carpeta/<EQUIPO>.jsonl`。断网时以逐渐加长的间隔重试（1 秒、2 秒、4 秒……最长 60 秒），网络一恢复，就按顺序全部发送，每批最多 500 条。不会重复：每个事件都有唯一 id，服务器会忽略重复的 id。网关重启后，待发送的内容会在启动时发出。心跳不保存（只有最新的才有意义）。

如果服务器因为数据问题拒绝某个事件（400），它会连同原因被移到 `<EQUIPO>.rechazados.jsonl`，以免挡住其他事件。

**指令。** 逐条执行，并且一定会确认：`ok` 或原因（例如“La impresora está sin etiquetas.”，即打印机缺标签纸）。日志 `<EQUIPO>.ordenes.json` 用来避免两个问题：

- 如果确认没有送到服务器，会在获取更多指令之前重试；如果服务器再次发来同一条指令，**不会再执行一次**，只会重新确认。
- 如果网关在执行某条指令的中途关机，重新启动后**不会盲目重做**（不会打印或分拣两次）：它会拒绝该指令，并说明“网关在执行这条指令时重启了；重做前请先检查设备”。

## 8. 没有硬件也能测试：模拟器

```mermaid
flowchart LR
  A(["pnpm simular"]) --> B["模拟的打印机、电子秤、扫描器、<br/>RFID、MQTT 和 webhook"]
  B --> C{"连哪个服务器？"}
  C -->|不加选项| D["内存中的假服务器"]
  C -->|--servidor| E["已登记七台设备的<br/>本地 WMS"]
  D --> F(["结束时给出汇总"])
  E --> F
```

```bash
pnpm --filter @almacen/gateway simular                  # 用内存中的假服务器
pnpm --filter @almacen/gateway simular -- --segundos 30 # 到时自动结束
pnpm --filter @almacen/gateway simular -- --servidor http://127.0.0.1:3000   # 连本地 WMS
```

它会启动一台打印机（回应 `~HS`，并把每张标签保存到 `etiquetas-simuladas/`）、一台电子秤、两台扫描器、一台 RFID 读取器、一个内存中的 MQTT broker 和一台 webhook 设备，再加上带七台设备的网关（`SIM-IMP-01`、`SIM-BASC-01`、`SIM-ESC-01`、`SIM-ESC-02`、`SIM-RFID-01`、`SIM-MQTT-01`、`SIM-WEB-01`）。每 2 秒发生一些事（扫码、称重、RFID 标签、MQTT 消息），假服务器会发出打印、去皮和分拣指令。结束时显示汇总。要连真实的 WMS，就登记这七台设备，并把它们的令牌放到 `ALMACEN_TOKEN_SIM_IMP_01` 等变量里。

模拟器在 `apps/gateway/src/simulators/`，测试里也会用到。模拟电子秤通过 TCP 提供；要在 Linux 上把它当作真正的串口来看：

```bash
socat -d -d pty,raw,echo=0,link=/tmp/bascula tcp:127.0.0.1:<puerto de la báscula>
# 然后在配置里写：ruta: /tmp/bascula
```

假服务器（`@almacen/device-sdk/testing`）在内存中实现了契约的各个路由；不用启动 WMS 就能测试你自己的设备。

## 9. SDK：接入你自己的设备

```mermaid
flowchart LR
  A(["用 URL 和令牌调用 connectDevice"]) --> B["send：按契约校验"]
  B --> C{"回应"}
  C -->|ok| D(["完成"])
  C -->|断网或 5xx| E["重试"]
  E --> B
  C -->|rejected 或 error| F(["DeviceApiError，<br/>retryable: false"])
  A --> G["onCommand：长轮询"]
  G --> H(["每条指令都用<br/>ok 或原因确认"])
```

`apps/device-sdk`（`@almacen/device-sdk`）是一个小巧的 TypeScript 客户端：

```ts
import { connectDevice } from '@almacen/device-sdk';

const equipo = connectDevice({
  serverUrl: 'https://wms.mi-almacen.mx',
  deviceCode: 'BASC-01',
  token: process.env.ALMACEN_TOKEN!,   // 绝不写在代码里
});

await equipo.send({ type: 'weight', grams: 1250, stable: true }); // id、编码和时间会自动填上

equipo.onCommand(async (orden) => {
  if (orden.type === 'tare') { /* habla con tu equipo */ return { ok: true }; }
  return { ok: false, reason: `no sé hacer ${orden.type}` };
});
```

- `send` 在发送前按契约校验事件，断网时会重试（在内存中；需要磁盘队列请用网关）。
- `onCommand` 用长轮询监听，并用你的函数的返回值确认每条指令（函数抛出错误时，就以那条消息拒绝）。
- `DeviceClient` 是底层版本（`postEvents`、`pollCommands`、`ack`），错误用西班牙语（`DeviceApiError`，带 `status` 和 `retryable`）。

可运行的示例：[`examples/enviar-lecturas.ts`](../../../../apps/device-sdk/examples/enviar-lecturas.ts) 和 [`examples/escuchar-ordenes.ts`](../../../../apps/device-sdk/examples/escuchar-ordenes.ts)：

```bash
ALMACEN_URL=https://wms.mi-almacen.mx ALMACEN_TOKEN=xxxx \
  pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
```

## 10. 线上传输格式

```mermaid
sequenceDiagram
  participant E as 你的设备
  participant W as WMS
  E->>W: POST /api/devices/events，带 Bearer 令牌
  W-->>E: 200，每个事件一个 results：ok、duplicate、rejected 或 error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: commands，或 25 秒后返回空列表
  E->>W: POST /api/devices/commands/ID/ack
  Note over E,W: 401 或 429 以带 code 和 message 的 error 返回
```

写给不用 Node 的人。全部是 HTTPS 加 JSON，再加上设备的令牌：

| 什么 | 调用 |
|---|---|
| 认证 | 请求头 `Authorization: Bearer <token del equipo>` |
| 发送事件 | `POST /api/devices/events`，带 `{ "events": [ … hasta 500 … ] }` → `{ "results": [ { "id", "status", "result"?, "error"? } ] }`，每个事件一个，顺序相同 |
| 获取指令 | `GET /api/devices/commands?wait=25` → `{ "commands": [ … ] }`（没有指令时最多等 25 秒） |
| 确认 | `POST /api/devices/commands/<id>/ack`，带 `{ "ok": true }` 或 `{ "ok": false, "reason": "…" }` |

每个事件都带有 `id`（新的 uuid；重复也不会产生重复记录）、`deviceCode`、`at`（带时区的 ISO 8601）以及 `type` 和它的字段。确切的类型和字段见 `apps/device-contract/src/index.ts`。

服务器不接受的事件**不会**让整个调用失败（仍然是 200）：它会以 `status: "rejected"`（不符合契约，或令牌不管这个 `deviceCode`：`error.code = "unknown_device"`）或 `status: "error"`（业务上不接受，例如扫描器没有分配操作员）返回，附带 `error.code` 和 `error.message`。重试没有用：网关会把它移到 `<carpeta de la cola>/<código>.rechazados.jsonl` 并记入日志；SDK 会抛出 `DeviceApiError`，带 `retryable: false`。`duplicate` 表示这个 `id` 之前已经到达过。整个调用的错误（401、429……）以 `{ "error": { "code", "message" } }` 返回。服务器对每个事件做什么，见[技术手册，11.1](../tecnico/estandar.md#111-外部设备扫描器打印机电子秤rfid输送线语音灯光和机器人)。

**curl：**

```bash
curl -sS -X POST "$ALMACEN_URL/api/devices/events" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" \
  -d '{"events":[{"id":"'"$(uuidgen)"'","deviceCode":"BASC-01","at":"'"$(date -u +%FT%TZ)"'","type":"weight","grams":1250,"stable":true}]}'

curl -sS "$ALMACEN_URL/api/devices/commands?wait=25" -H "Authorization: Bearer $ALMACEN_TOKEN"

curl -sS -X POST "$ALMACEN_URL/api/devices/commands/<id>/ack" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" -d '{"ok":true}'
```

**Python**（只用标准库）：

```python
import datetime, json, os, time, urllib.request, uuid

URL = os.environ["ALMACEN_URL"]
TOKEN = os.environ["ALMACEN_TOKEN"]   # 绝不写在代码里
EQUIPO = "LUZ-01"

def llamar(metodo, ruta, cuerpo=None, espera=15):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(URL + ruta, data=datos, method=metodo, headers={
        "Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=espera) as r:
        texto = r.read().decode()
        return json.loads(texto) if texto else {}

def evento(tipo, **campos):
    return {"id": str(uuid.uuid4()), "deviceCode": EQUIPO, "type": tipo,
            "at": datetime.datetime.now(datetime.timezone.utc).isoformat(), **campos}

llamar("POST", "/api/devices/events", {"events": [evento("heartbeat", info={"lenguaje": "python"})]})

while True:
    try:
        r = llamar("GET", "/api/devices/commands?wait=25", espera=40)
    except Exception as e:          # 断网：等一会儿再重试
        print("Sin conexión:", e); time.sleep(5); continue
    for orden in r.get("commands", []):
        if orden["type"] == "light_on":
            print("Prender", orden["slot"], "con", orden["qty"])
            resultado = {"ok": True}
        else:
            resultado = {"ok": False, "reason": f"no sé hacer {orden['type']}"}
        llamar("POST", f"/api/devices/commands/{orden['id']}/ack", resultado)
```

## 11. 新增适配器

```mermaid
flowchart LR
  A(["用 defineAdapter 写<br/>adapters/mi-equipo.ts"]) --> B["start、send、stop 和 check；<br/>事件用 buildEvent 生成"]
  B --> C["把它加到 adapters/index.ts<br/>的 ADAPTERS 中"]
  C --> D["在 src/simulators 写模拟器<br/>并在 apps/gateway/test 写测试"]
  D --> E(["在本手册里加一节"])
```

1. 新建 `apps/gateway/src/adapters/mi-equipo.ts`，内容为 `export default defineAdapter({ name, kinds, description, options, create, check })`。`zpl-tcp.ts` 是一个简短的好例子。`options` 是一个 zod schema（键用西班牙语，与其他配置一致）；`create(ctx)` 返回一个带 `start(config, emit)`、`send(orden)` 和 `stop()` 的对象（即契约中的 `DeviceAdapter` 接口）；`check` 是可选的，供 `--check` 使用。
2. 把它加到 `apps/gateway/src/adapters/index.ts` 的 `ADAPTERS` 列表中（一个 `import` 加一行）。
3. 生成事件时使用 SDK 的 `buildEvent(ctx.deviceCode, { type: 'scan', data })`：它会填上 id 和时间，并按契约校验。设备编码始终由网关填写，所以一个适配器不能冒充另一台设备。
4. 如果设备用串口或 TCP，请复用 `shared/link.ts`（重连）、`shared/lines.ts`（后缀）和 `shared/tcp-server.ts`。
5. 在 `src/simulators/` 里加一个模拟器，在 `apps/gateway/test/` 里加它的测试，并在本手册里加一节。

## 12. 安全

- **令牌**：每台设备一个，只能放在环境变量或单独的文件里。网关如果在配置里发现写着令牌，就不会启动，也从不把令牌写进日志。在 Linux 上，`tokens.env` 的权限设为 600。
- **加密**：`servidor.url` 必须是 `https://`；`http://` 只能用于同一台电脑，或设了 `permitir_http_sin_cifrar: true`（封闭网络，风险自负）。
- **不对外开放端口**：始终由网关调用服务器。会监听的适配器（服务器模式下的 scanner-tcp 和 rfid-tcp、http-webhook）支持 `ips_permitidas`；webhook 在网络上监听时必须设密钥，密钥比较使用恒定时间算法。
- **一台设备不能冒充另一台**：每个事件的设备编码由网关填写，而不是由设备或 MQTT/HTTP 消息填写。
- **可追溯**：每个事件都带 id、设备和时间；每条指令都以一个带结果的 ack 结束。服务器端的记录（谁、做了什么、何时、结果）由 WMS 保存。
- **最小权限的服务**：独立用户，没有 shell，只能写入自己的文件夹（见 systemd 单元）。
- **来自设备的内容在写入日志时会被截断**（它不能“伪造”日志行，也不能把日志塞满）。

## 13. 哪些已测试、哪些是模拟的

| 什么 | 怎样测试的 | 还缺什么 |
|---|---|---|
| 完整的网关：事件、指令、ack、断网队列、重启 | `apps/gateway/test/gateway.test.ts`，针对 `@almacen/device-sdk/testing` 的假服务器（回应方式与真实服务器相同：每个事件一个 `results`，错误为 `{ error: { code, message } }`） | — |
| SDK 和网关对接**真实服务器** | `apps/server/test/equipos-cable.test.ts`：WMS 在一个端口上监听，使用测试数据库；SDK 发送事件并确认指令；网关带着模拟打印机和电子秤发送心跳和重量，并回应测试（包括“缺标签纸”） | 真实设备 |
| 向导显示的配置 | `apps/gateway/test/asistente.test.ts` 把向导给出的每段 `gateway.yaml` 都过一遍网关真正的校验 | — |
| ZPL 打印机和 ~HS 状态 | 模拟打印机（`simulators/printer.ts`） | 一台真实的 Zebra（203/300 dpi）和一台兼容机 |
| 串口电子秤 | 通过 TCP 模拟的电子秤（`tcp://`），格式 `ST,GS` | 通过 USB-COM 和 RS-232 连接的真实电子秤，其他品牌的格式 |
| 串口和 TCP 扫描器 | 通过 TCP 的模拟器 | USB-COM 上的真实扫描器和真实的扫描通道 |
| RFID | 模拟读取器（TCP）和 HTTP POST | 真实读取器；不支持 LLRP |
| MQTT | 内存中的最小 broker（`simulators/mqtt-broker.ts`），配合真实的 `mqtt` 库 | 带 TLS 的真实 broker（Mosquitto/EMQX） |
| 真实串口（`serialport`） | 只测试了它能加载，以及能对不存在的端口给出说明 | Linux 和 Windows 上的真实设备 |
| Linux（systemd）和 Windows（WinSW / 计划任务）上的服务 | 已写文档，本轮没有实际运行 | 在仓库电脑上安装一次 |
