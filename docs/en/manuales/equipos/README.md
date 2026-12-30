<!-- fuente: docs/manuales/equipos/README.md 69615c6958ef -->
# Devices manual: gateway and SDK

[Español](../../../manuales/equipos/README.md) · **English** · [简体中文](../../../zh-CN/manuales/equipos/README.md) · [日本語](../../../ja/manuales/equipos/README.md) · [Português](../../../pt-BR/manuales/equipos/README.md) · [Deutsch](../../../de/manuales/equipos/README.md)

## At a glance

- **What it is:** the technical devices manual: how the gateway works, installing it as a service, its configuration file, each adapter, simulators, the SDK, the wire format and how to add an adapter.
- **Code:** `apps/gateway`, `apps/device-sdk` and `apps/device-contract` (each with its own README).
- **Go straight to:** [1. How it works](#1-how-it-works) · [2. Step by step](#2-step-by-step) · [5. Adapters](#5-adapters) · [8. Simulators](#8-testing-without-hardware-simulators) · [9. SDK](#9-sdk-connecting-your-own-device) · [11. Adding an adapter](#11-adding-an-adapter) · [13. Tested and simulated](#13-whats-tested-and-whats-simulated)

For technical staff who connect label printers, scanners, scales,
RFID readers, conveyors and other devices to almacen-abierto. If you're not technical,
start with the devices wizard in the web app:
it guides you through registering the device and gives you its token; this manual is for the step
of installing the gateway on the warehouse computer.

Contents:

1. [How it works](#1-how-it-works)
2. [Step by step](#2-step-by-step)
3. [Installing the gateway as a service (Linux and Windows)](#3-installing-the-gateway-as-a-service)
4. [Configuration file](#4-configuration-file)
5. [Adapters](#5-adapters)
6. [Checking with --check](#6-checking-with---check)
7. [Log, offline queue and commands](#7-log-offline-queue-and-commands)
8. [Testing without hardware: simulators](#8-testing-without-hardware-simulators)
9. [SDK: connecting your own device](#9-sdk-connecting-your-own-device)
10. [Wire format (curl, Python, any language)](#10-wire-format)
11. [Adding an adapter](#11-adding-an-adapter)
12. [Security](#12-security)
13. [What's tested and what's simulated](#13-whats-tested-and-whats-simulated)

---

## 1. How it works

The WMS never speaks each device's protocol. It speaks a single **contract**
(`apps/device-contract/src/index.ts`): devices send **events** (a
scan, a weight, RFID reads…) and receive **commands** (print, tare,
divert, turn on a light…). The **gateway** is a small program that runs on a
warehouse computer and translates between that contract and each device.

```mermaid
flowchart LR
  subgraph Warehouse
    IMP[Zebra printer<br/>TCP 9100]
    BAS[Scale<br/>serial/USB]
    ESC[Fixed scanner<br/>TCP]
    RFID[RFID reader<br/>TCP/HTTP]
    MQ[MQTT device]
    GW[Gateway<br/>apps/gateway]
    COLA[(Disk queue)]
  end
  WMS[WMS server]
  IMP <--> GW
  BAS --> GW
  ESC --> GW
  RFID --> GW
  MQ <--> GW
  GW --- COLA
  GW -- "POST events" --> WMS
  WMS -- "GET commands (long poll)" --> GW
  GW -- "ack ok / reason" --> WMS
```

- Each device has its own **token** (the WMS shows it only once when
  registering it and only keeps its fingerprint). The gateway uses each device's token,
  so every event and every command is traced to that device.
- The gateway **doesn't need any inbound ports open**: it's always the one
  calling the server (commands arrive by "long polling": it asks and the
  server answers as soon as there's a command, or after 25 s if there isn't).
- If the network goes down, events are saved to disk and sent when it comes back, in
  order and without duplicates.

Gateway or SDK?

| Case | Use |
|---|---|
| Common devices (printer, scanner, scale, RFID, MQTT, webhook) | The **gateway**, with configuration only |
| A scanner that types like a keyboard on the RF scanner or the PC | Nothing: the web app already reads it |
| Your own program or a device with its own API | The **SDK** (Node) or plain HTTP (curl, Python…) |
| Robots, conveyor and sorter PLCs, lights, voice | Gateway adapters for those devices (same adapter registry) |

## 2. Step by step

```mermaid
flowchart TD
  A(["Register the device in the WMS"]) --> B["Copy the token: it's shown once"]
  B --> C["Install the gateway on a PC<br/>that can reach the device"]
  C --> D["gateway.yaml: block given by<br/>the wizard or the example"]
  D --> E["Tokens in environment variables"]
  E --> F["--check"]
  F --> G{"All OK?"}
  G -->|token missing or 401| H["Copy the token again or rotate it"]
  G -->|the device doesn't answer| I["IP, port, cable or port<br/>permissions: table in section 6"]
  H --> F
  I --> F
  G -->|yes| J["Start the service"]
  J --> K(["Test command from the WMS"])
```

1. **Register the device** in the WMS (Administration → Devices or the wizard).
   Write down the **code** (for example `BASC-RECIBO-1`) and copy the **token**.
2. **Install the gateway** on a warehouse computer that can reach the device on the
   network or has the USB/serial cable connected ([section 3](#3-installing-the-gateway-as-a-service)).
3. **Write the configuration**: the web wizard (step 4) already gives you that
   device's `gateway.yaml` block, with its `codigo`, its `token_env` and its
   adapter ([Connect a device](conectar-un-equipo.md#5-step-4-register-and-save-the-token)).
   For several devices or advanced cases, copy
   `apps/gateway/examples/gateway.ejemplo.yaml`, keep only your devices and
   change IPs, ports and codes ([section 4](#4-configuration-file)).
4. **Put the tokens** in environment variables (never in the file).
5. **Check**: `--check` tells you device by device what's fine and what fails
   ([section 6](#6-checking-with---check)).
6. **Start the service** and send a test command from the WMS.

## 3. Installing the gateway as a service

```mermaid
flowchart LR
  A(["Node 22 and pnpm"]) --> B["pnpm install of the gateway only"]
  B --> C["--adaptadores and --check by hand"]
  C --> D{"Linux or Windows?"}
  D -->|Linux| E["systemd service with its own<br/>user and tokens.env"]
  D -->|Windows| F["WinSW or a scheduled task"]
  E --> G(["Starts by itself and restarts if it crashes"])
  F --> G
  B -.->|no serialport binary| H["The other adapters work;<br/>--check says so"]
```

Requirements: Node 22 or newer, pnpm 10 (it comes with Node: `corepack enable`) and
a copy of the repository. The gateway runs with `tsx` (no compiling needed).

```bash
# Install only the gateway and what it needs
cd /opt/almacen-abierto
pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."

# Try it by hand
cd apps/gateway
node --import tsx src/cli.ts --adaptadores
node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml --check
```

> `--import tsx` is resolved from the current folder: always run it from
> `apps/gateway` (in the services, that's the `WorkingDirectory`).

Serial ports use the `serialport` package, which ships precompiled binaries
for Linux, Windows and macOS (x64 and arm64). If there's no
binary for your machine, the rest of the adapters keep working and `--check` says so.

### Linux (systemd)

```bash
sudo useradd --system --home /var/lib/almacen-gateway --shell /usr/sbin/nologin almacen-gw
sudo usermod -aG dialout almacen-gw         # to read /dev/ttyUSB* and /dev/ttyACM*
sudo mkdir -p /etc/almacen-gateway
sudo cp apps/gateway/examples/gateway.ejemplo.yaml /etc/almacen-gateway/gateway.yaml
sudo nano /etc/almacen-gateway/gateway.yaml  # cola.carpeta: /var/lib/almacen-gateway/cola

# Tokens: a file only root can read (systemd passes them to the service)
sudo tee /etc/almacen-gateway/tokens.env > /dev/null <<'EOF'
ALMACEN_TOKEN_IMP_ANDEN_1=pega-aqui-el-token
ALMACEN_TOKEN_BASC_RECIBO_1=pega-aqui-el-token
EOF
sudo chmod 600 /etc/almacen-gateway/tokens.env
```

`/etc/systemd/system/almacen-gateway.service`:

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
# Hardening: the service can only write to its state folder.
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
journalctl -u almacen-gateway -f            # watch the log live
```

### Windows

1. Install Node 22 (official installer from nodejs.org) and, in a terminal as
   administrator: `corepack enable`.
2. Copy the repository to `C:\almacen-abierto` and run
   `pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."`.
3. Create `C:\almacen-gateway\gateway.yaml` and set `cola.carpeta` to
   `C:\almacen-gateway\cola`. For the tokens use `token_archivo` (one file
   per device in `C:\almacen-gateway\tokens\`, with permissions only for the
   service account) or system environment variables.
4. Test: `cd C:\almacen-abierto\apps\gateway` and
   `node --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml --check`.

**As a service with WinSW** (a free program that wraps any executable
as a Windows service): download `WinSW-x64.exe` from its official page on
GitHub, rename it `almacen-gateway.exe` in `C:\almacen-gateway\` and next to it
create `almacen-gateway.xml`:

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

(The service name and description stay as in the original; they mean "almacen-abierto
devices gateway" and "Connects printers, scanners and scales to the WMS".)

Then `almacen-gateway.exe install` and `almacen-gateway.exe start`. The log
ends up in `C:\almacen-gateway\almacen-gateway.out.log`.

**Without installing anything else** (Task Scheduler): create
`C:\almacen-gateway\gateway.cmd`:

```bat
@echo off
cd /d C:\almacen-abierto\apps\gateway
"C:\Program Files\nodejs\node.exe" --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml >> C:\almacen-gateway\gateway.log 2>&1
```

and register it to start with Windows:
`schtasks /Create /TN "almacen-gateway" /SC ONSTART /RU SYSTEM /TR "C:\almacen-gateway\gateway.cmd"`.
(It doesn't restart by itself if it crashes; WinSW does.)

On Windows, serial ports are called `COM3`, `COM4`… (Device
Manager → Ports (COM & LPT)).

## 4. Configuration file

YAML or JSON. Full, commented example:
[`apps/gateway/examples/gateway.ejemplo.yaml`](../../../../apps/gateway/examples/gateway.ejemplo.yaml).

| Key | What for | Default |
|---|---|---|
| `servidor.url` | The WMS address. Must be `https://` except for `localhost` or `permitir_http_sin_cifrar: true` | — |
| `servidor.espera_ordenes_s` | Long poll when asking for commands (1 to 25 s) | 25 |
| `cola.carpeta` | Where offline events and the command log are saved | `./cola-equipos` (relative to the file) |
| `registro.nivel` | `debug`, `info`, `warn`, `error` | `info` |
| `registro.archivo` | Besides the screen, also write the log to a file | — |
| `latido_s` | How often each device reports "still alive" | 60 |
| `tiempo_orden_ms` | Maximum time for a device to carry out a command | 15000 |
| `equipos[]` | One block per device (below) | — |

Per device:

| Key | What for |
|---|---|
| `codigo` | The code it was registered with in the WMS |
| `nombre` | Optional, only for the log |
| `token_env` | Environment variable with the token (recommended) |
| `token_archivo` | Or a file that contains only the token |
| `adaptador` | Adapter name ([section 5](#5-adapters)) |
| `opciones` | The adapter's options |
| `activo` | `false` to turn it off without deleting it |

Errors are explained in Spanish with the exact path, for example:

```
La configuración tiene 2 problema(s):
  - equipos[1].opciones.host: Entrada inválida: se esperaba texto, recibido indefinido
  - equipos[2].codigo: "BASC-01" está repetido.
```

(In English: the configuration has 2 problems: host expected text and got nothing, and
code "BASC-01" is repeated.)

If someone writes `token:` inside the file, the gateway **doesn't start** and
asks for it to be moved to an environment variable.

## 5. Adapters

`node --import tsx src/cli.ts --adaptadores` lists them. They all accept the
`test` command (connection test) and reject, with a reason, commands that don't apply
to them (for example, `tare` to a printer).

### zpl-tcp: network label printer

Zebra and ZPL-compatible printers, port 9100. Each label opens a connection,
sends the ZPL and closes it. For status it uses `~HS` (paper, head, ribbon,
pause).

| Option | Default | Note |
|---|---|---|
| `host` | — | The printer's IP (best kept fixed) |
| `puerto` | 9100 | |
| `tiempo_ms` | 5000 | |
| `estado_antes_de_imprimir` | false | `true` checks paper and head before each label (a few ms more) |

Commands: `print` with `language: zpl` (as is) or `text` (a simple
label is built); `pdf` is rejected (PDF labels come from the browser).
`copies` sends the label several times. `test` answers "out of labels",
"head open", etc. if there's a problem.

### scanner-serial: scanner over a serial port or USB-COM

For scanners in RS-232 or USB-COM (CDC) mode. Each code ending in the
suffix is sent as a `scan` event.

| Option | Default | Note |
|---|---|---|
| `ruta` | — | `/dev/ttyACM0`, `/dev/ttyUSB0`, `COM3`, or `tcp://IP:PUERTO` for serial-to-network converters |
| `baudios`, `bits_datos`, `paridad`, `bits_parada` | 9600, 8, none, 1 | The ones in the scanner's manual |
| `sufijo` | `auto` | `auto` (CR or LF), `CR`, `LF`, `CRLF`, `TAB`, `ETX`, `ninguno` (splits on silence) or the exact text |
| `quitar_prefijo` | — | Text the scanner prepends that has to be removed |
| `longitud_minima` | 1 | Shorter reads are ignored |
| `prefijo_aim` | false | If the scanner sends `]E0`, `]C1`…: used for the symbology |

If the cable is disconnected, it retries by itself with increasing waits.

### scale-serial: scale over a serial port

Continuous mode (the scale sends several reads per second) or on request (the
gateway sends `pedir_peso`). The weight always reaches the WMS in grams.

| Option | Default | Note |
|---|---|---|
| `ruta`, `baudios`… | | Same as the scanner |
| `formato` | `auto` | `auto` understands `ST,GS,+  1.250kg`, `2,5 lb`, `W: 12.0`… |
| `expresion` | — | With `formato: regex`: groups `(?<peso>…)`, optional `(?<unidad>…)` and `(?<estado>…)` |
| `unidad_por_defecto` | `kg` | If the scale doesn't send a unit (`g`, `kg`, `lb`, `oz`) |
| `marcas_estable` / `marcas_inestable` | `[ST]` / `[US, MO, M, ?]` | Words that mark stability |
| `lecturas_iguales_para_estable` | 3 | If the scale doesn't mark it: stable after N identical reads |
| `cambio_minimo_g` | 5 | Smaller changes aren't sent |
| `intervalo_minimo_ms` | 500 | Minimum between unstable weights |
| `pedir_peso` / `pedir_cada_ms` | — / 500 | For on-request scales (for example `W` or `P`) |
| `comando_tara` | `T` | What's sent with the `tare` command |
| `fin_de_comando` | `CRLF` | Command terminator |

To avoid flooding the WMS, an event is only sent when the weight changes
enough or when it goes from unstable to stable. A negative weight (after
tare) isn't sent.

### scanner-tcp: fixed scanner or tunnel over TCP

| Option | Note |
|---|---|
| `modo: cliente` + `host` + `puerto` | The gateway connects to the scanner (most common for cameras and tunnels) |
| `modo: servidor` + `puerto` (+ `host`, `ips_permitidas`) | The scanner connects to the gateway |
| `sufijo`, `quitar_prefijo`, `longitud_minima`, `prefijo_aim` | Same as scanner-serial |

In server mode, fill `ips_permitidas` with the scanner's IP.

### rfid-tcp: RFID reader over TCP or HTTP

| Option | Default | Note |
|---|---|---|
| `modo` | — | `cliente` (the gateway connects), `servidor` (the reader connects) or `http` (the reader POSTs) |
| `formato` | `lineas` | `lineas`: `EPC`, `EPC,antena` or `EPC;antena;rssi`. `json`: `{ "epcs": [...], "antenna": 1 }`, a list of `{ "epc" | "idHex", "antenna" }` or `{ "data": { "idHex", "antenna" } }` |
| `agrupar_ms` | 300 | Groups reads and sends one event per antenna |
| `ignorar_repetidos_ms` | 2000 | A tag isn't repeated before this time |
| `solo_hex` | true | Discards reads that aren't hexadecimal |
| `ruta`, `secreto_env` | `/rfid`, — | `http` mode only. With a secret, the reader sends `Authorization: Bearer <secreto>` |

**LLRP** (the standard binary protocol for readers, port 5084) is left for
later: almost all fixed readers can send TCP or HTTP without LLRP from
their configuration. If your reader only speaks LLRP, use the SDK with an LLRP
library or the manufacturer's middleware that forwards over HTTP.

### mqtt-generic: a device that speaks MQTT

| Option | Note |
|---|---|
| `url` | `mqtt://`, `mqtts://`, `ws://` or `wss://` |
| `usuario`, `contrasena_env`, `client_id`, `ca_archivo` | The password goes in an environment variable |
| `escuchar[]` | `tema` (accepts `+`, `#` and `{equipo}`), `tipo` (event type), `formato` (`json` or `texto`), `campos` (map of field → path in the JSON, for example `grams: lectura.peso_g`), `unidad` (for weights in text) |
| `ordenes.tema` | Where to publish each command (`{equipo}`, `{tipo}`); the message is the command's JSON |
| `ordenes.qos` | 0, 1 or 2 (1 by default) |
| `ordenes.esperar_resultado` | `tema` and `tiempo_ms`: the device answers `{ "id": "<id de la orden>", "ok": true }` or `{ "ok": false, "reason": "…" }`. Without this, the command is considered done once published |

In text format, `scan` (the text is the code), `weight` (a
number), `rfid_read` (EPCs separated by spaces or commas) and `heartbeat` are understood. The
other types require JSON.

### http-webhook: a device with an HTTP API

| Option | Note |
|---|---|
| `escuchar.puerto`, `ruta` (`/evento`), `host` (`0.0.0.0`) | The device POSTs an event, a list or `{ "events": [...] }`. id, time and code are filled in automatically |
| `escuchar.secreto_env` | Required if it listens on the network; the device sends `Authorization: Bearer <secreto>` |
| `escuchar.ips_permitidas` | Optional |
| `enviar.url` | Each command is sent by POST (the contract's JSON). 2xx = done; `{ "ok": false, "reason": "…" }` = rejected |
| `enviar.secreto_env`, `tiempo_ms` | Optional: sent as `Authorization: Bearer` |

If a batch carries a bad event, the whole batch is rejected with 400 and the reason.

## 6. Checking with --check

```mermaid
flowchart TD
  A(["--check"]) --> B{"Can the queue be written to?"}
  B -->|no| X1["FAIL: folder permissions"]
  B -->|yes| C["For each device"]
  C --> D{"Does the token variable exist?"}
  D -->|no| X2["FAIL: set the token"]
  D -->|yes| E{"Does the server accept the token?"}
  E -->|401, 403 or 404| X3["FAIL: token, archived<br/>device or URL"]
  E -->|yes| F{"Does the device answer?"}
  F -->|no| X4["FAIL: network, port or<br/>the device's reason"]
  F -->|yes| G(["OK; it doesn't run commands or print"])
```

```bash
node --import tsx src/cli.ts --config gateway.yaml --check
# or from the repository root:
pnpm --filter @almacen/gateway check -- --config /ruta/gateway.yaml
```

It tests each device: that the token exists, that the server accepts it (it sends
only a heartbeat marked as a test) and that the device answers (the printer its
status, the scale a weight, the MQTT broker the user…). **It doesn't run commands
or print.** It exits with code 0 if everything's fine and 1 if something fails.

```
[OK]    cola: se puede escribir en /var/lib/almacen-gateway/cola
[OK]    IMP-ANDEN-1 token: variable ALMACEN_TOKEN_IMP_ANDEN_1
[OK]    IMP-ANDEN-1 servidor: contesta y acepta el token
[FALLA] IMP-ANDEN-1 equipo: la impresora 192.168.1.50:9100 contesta, pero: La impresora está sin etiquetas, cabezal abierto.
[FALLA] BASC-RECIBO-1 equipo: Sin permiso para abrir el puerto /dev/ttyUSB0. En Linux agrega el usuario del gateway al grupo "dialout"...
```

(The gateway prints in Spanish: FALLA = fail. Here the queue, the token and the server are fine; the
printer answers but is out of labels with the head open, and the scale's port can't be opened for lack of
permission: on Linux, add the gateway's user to the "dialout" group.)

| Message | What to do |
|---|---|
| The environment variable … is missing | Put the token in that variable (or in the service's `tokens.env`) |
| The server doesn't recognize the token (401) | Copy the token again; if it was lost, generate another one in the WMS |
| The server rejected the device (403) | The device is deactivated or the code isn't the token's |
| The server doesn't have that route (404) | Check `servidor.url` and that the WMS has the devices module |
| …certificate… (NODE_EXTRA_CA_CERTS) | Server with its own certificate: `NODE_EXTRA_CA_CERTS=/ruta/ca.pem` |
| …refused the connection | Device off, a different IP or a different port |
| …didn't answer in time | A different network, firewall or cable |
| Port … doesn't exist | USB cable, port name (`ls /dev/tty*`, Device Manager) |
| No permission to open … | Linux: `dialout` group and restart the session/service |
| …in use by another program | Close the other program (another gateway, the manufacturer's software) |
| The scale sends data, but the weight can't be understood | Check `baudios`, `formato` or `expresion` |
| …rejected the user or password | The MQTT broker's user and password |

## 7. Log, offline queue and commands

```mermaid
flowchart TD
  A(["Event from the device"]) --> B[("Disk queue<br/>DEVICE.jsonl")]
  B --> C{"Network to the WMS?"}
  C -->|no| D["Retry 1 s, 2 s, 4 s…<br/>up to 60 s"]
  D --> C
  C -->|yes| E["Sends in order, batches of 500"]
  E --> F{"Response per event"}
  F -->|ok or duplicate| G(["Removed from the queue"])
  F -->|400: bad data| H(["Set aside in rechazados.jsonl"])
  O(["Command from the WMS"]) --> P{"Already in ordenes.json?"}
  P -->|already done| Q(["It's only confirmed again"])
  P -->|left half done by a restart| R(["Rejected: check the device<br/>before repeating it"])
  P -->|new| S["It's carried out"]
  S --> T(["ack ok or reason"])
```

**Log.** One line per event, with local time, level and device:

```
2026-12-23 10:15:02 INFO  [BASC-RECIBO-1] Conectado con el puerto /dev/ttyUSB0.
2026-12-23 10:15:40 AVISO [IMP-ANDEN-1] No se pudo hablar con el servidor: el servidor rechazó la conexión. Los eventos se guardan en disco y se mandarán al volver la conexión.
2026-12-23 10:17:03 INFO  [IMP-ANDEN-1] Conexión con el servidor recuperada. Enviando 12 evento(s) guardados.
2026-12-23 10:17:04 INFO  [IMP-ANDEN-1] Orden print hecha (31 ms).
```

(In English: connected to port /dev/ttyUSB0; WARNING, couldn't reach the server because it refused the
connection, so events are saved to disk and sent when the connection is back; connection to the server
restored, sending 12 saved events; print command done in 31 ms.)

A repeated error is written once, not every second. Tokens and passwords are
never written. With `registro.nivel: debug` you see every read.

**Offline queue.** Each event is written to `cola.carpeta/<EQUIPO>.jsonl`
before it's sent. With no network, it retries with increasing waits (1 s, 2 s, 4 s…
up to 60 s) and, as soon as the network is back, everything is sent in order, in batches of up to 500.
There are no duplicates: each event has a unique id and the server ignores repeated
ids. If the gateway restarts, whatever's pending is sent on startup.
Heartbeats aren't saved (only the latest one matters).

If the server rejects an event because of its data (400), it's set aside in
`<EQUIPO>.rechazados.jsonl` with the reason so it doesn't hold up the rest.

**Commands.** They're carried out one at a time and always confirmed: `ok` or the reason
(for example "The printer is out of labels."). The log
`<EQUIPO>.ordenes.json` prevents two problems:

- If the confirmation didn't reach the server, it's retried before asking for more
  commands; if the server sends it again, **it isn't carried out again**, it's only
  confirmed again.
- If the gateway shut down halfway through a command, when it comes back **it doesn't repeat it
  blindly** (it doesn't print or divert twice): it rejects it with "the gateway restarted
  while carrying out this command; check the device before repeating it".

## 8. Testing without hardware: simulators

```mermaid
flowchart LR
  A(["pnpm simular"]) --> B["Simulated printer, scale, scanners,<br/>RFID, MQTT and webhook"]
  B --> C{"Against which server?"}
  C -->|no option| D["Fake in-memory server"]
  C -->|--servidor| E["Local WMS with the seven<br/>devices registered"]
  D --> F(["Summary at the end"])
  E --> F
```

```bash
pnpm --filter @almacen/gateway simular                  # with a fake in-memory server
pnpm --filter @almacen/gateway simular -- --segundos 30 # stops by itself
pnpm --filter @almacen/gateway simular -- --servidor http://127.0.0.1:3000   # against the local WMS
```

It starts a printer (it answers `~HS` and saves each label in
`etiquetas-simuladas/`), a scale, two scanners, an RFID reader, an in-memory MQTT
broker and a webhook device, plus the gateway with seven devices
(`SIM-IMP-01`, `SIM-BASC-01`, `SIM-ESC-01`, `SIM-ESC-02`, `SIM-RFID-01`,
`SIM-MQTT-01`, `SIM-WEB-01`). Every 2 seconds something happens (scans, weights,
RFID tags, MQTT messages) and the fake server sends print,
tare and divert commands. At the end it shows a summary. Against the real WMS, register those
seven devices and put their tokens in `ALMACEN_TOKEN_SIM_IMP_01`, etc.

The simulators are in `apps/gateway/src/simulators/` and are also used in
the tests. The simulated scale is exposed over TCP; to see it as a real
serial port on Linux:

```bash
socat -d -d pty,raw,echo=0,link=/tmp/bascula tcp:127.0.0.1:<puerto de la báscula>
# and in the configuration: ruta: /tmp/bascula
```

The fake server (`@almacen/device-sdk/testing`) implements the contract's routes
in memory; it's useful for testing your own device without starting the WMS.

## 9. SDK: connecting your own device

```mermaid
flowchart LR
  A(["connectDevice with URL and token"]) --> B["send: validates against the contract"]
  B --> C{"Response"}
  C -->|ok| D(["Done"])
  C -->|no network or 5xx| E["Retries"]
  E --> B
  C -->|rejected or error| F(["DeviceApiError,<br/>retryable: false"])
  A --> G["onCommand: long poll"]
  G --> H(["Confirms each command<br/>with ok or a reason"])
```

`apps/device-sdk` (`@almacen/device-sdk`) is a small TypeScript client:

```ts
import { connectDevice } from '@almacen/device-sdk';

const equipo = connectDevice({
  serverUrl: 'https://wms.mi-almacen.mx',
  deviceCode: 'BASC-01',
  token: process.env.ALMACEN_TOKEN!,   // never in the code
});

await equipo.send({ type: 'weight', grams: 1250, stable: true }); // id, code and time are filled in automatically

equipo.onCommand(async (orden) => {
  if (orden.type === 'tare') { /* habla con tu equipo */ return { ok: true }; }
  return { ok: false, reason: `no sé hacer ${orden.type}` };
});
```

(Inside the handler, “habla con tu equipo” means "talk to your device", and the
reason “no sé hacer …” means "I don't know how to do …".)

- `send` validates the event against the contract before sending it and retries if
  there's no network (in memory; for a disk queue use the gateway).
- `onCommand` listens with long polling and confirms each command with whatever
  your function returns (if it throws an error, it's rejected with that message).
- `DeviceClient` is the low-level version (`postEvents`, `pollCommands`,
  `ack`) with errors in Spanish (`DeviceApiError`, with `status` and `retryable`).

Examples that run:
[`examples/enviar-lecturas.ts`](../../../../apps/device-sdk/examples/enviar-lecturas.ts) and
[`examples/escuchar-ordenes.ts`](../../../../apps/device-sdk/examples/escuchar-ordenes.ts):

```bash
ALMACEN_URL=https://wms.mi-almacen.mx ALMACEN_TOKEN=xxxx \
  pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
```

## 10. Wire format

```mermaid
sequenceDiagram
  participant E as Your device
  participant W as WMS
  E->>W: POST /api/devices/events with Bearer token
  W-->>E: 200 with results per event, ok, duplicate, rejected or error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: commands, or an empty list after 25 s
  E->>W: POST /api/devices/commands/ID/ack
  Note over E,W: 401 or 429 come back as an error with code and message
```

For anyone not using Node. Everything is HTTPS with JSON and the device's token:

| What | Call |
|---|---|
| Authentication | Header `Authorization: Bearer <token del equipo>` |
| Send events | `POST /api/devices/events` with `{ "events": [ … hasta 500 … ] }` → `{ "results": [ { "id", "status", "result"?, "error"? } ] }`, one per event and in the same order |
| Ask for commands | `GET /api/devices/commands?wait=25` → `{ "commands": [ … ] }` (waits up to 25 s if there are none) |
| Confirm | `POST /api/devices/commands/<id>/ack` with `{ "ok": true }` or `{ "ok": false, "reason": "…" }` |

Each event carries `id` (a new uuid; repeating it doesn't duplicate), `deviceCode`, `at`
(ISO 8601 with time zone) and `type` with its fields. The exact types and fields are
in `apps/device-contract/src/index.ts`.

An event the server doesn't accept does **not** make the call fail (it's still
200): it comes back with `status: "rejected"` (it doesn't meet the contract, or the token doesn't
handle that `deviceCode`: `error.code = "unknown_device"`) or `status: "error"`
(the business logic didn't accept it, for example a scanner with no operator assigned), with
`error.code` and `error.message`. Retrying it is pointless: the gateway sets it aside in
`<carpeta de la cola>/<código>.rechazados.jsonl` and notes it in the log; the
SDK throws `DeviceApiError` with `retryable: false`. `duplicate` means
that `id` had already arrived. Errors for the whole call (401, 429…)
come back as `{ "error": { "code", "message" } }`. What the server does with
each event is in the [technical manual, 11.1](../tecnico/estandar.md#111-external-equipment-scanners-printers-scales-rfid-conveyors-voice-lights-and-robots).

**curl:**

```bash
curl -sS -X POST "$ALMACEN_URL/api/devices/events" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" \
  -d '{"events":[{"id":"'"$(uuidgen)"'","deviceCode":"BASC-01","at":"'"$(date -u +%FT%TZ)"'","type":"weight","grams":1250,"stable":true}]}'

curl -sS "$ALMACEN_URL/api/devices/commands?wait=25" -H "Authorization: Bearer $ALMACEN_TOKEN"

curl -sS -X POST "$ALMACEN_URL/api/devices/commands/<id>/ack" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" -d '{"ok":true}'
```

**Python** (standard library only):

```python
import datetime, json, os, time, urllib.request, uuid

URL = os.environ["ALMACEN_URL"]
TOKEN = os.environ["ALMACEN_TOKEN"]   # never in the code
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
    except Exception as e:          # no network: wait and retry
        print("Sin conexión:", e); time.sleep(5); continue
    for orden in r.get("commands", []):
        if orden["type"] == "light_on":
            print("Prender", orden["slot"], "con", orden["qty"])
            resultado = {"ok": True}
        else:
            resultado = {"ok": False, "reason": f"no sé hacer {orden['type']}"}
        llamar("POST", f"/api/devices/commands/{orden['id']}/ack", resultado)
```

## 11. Adding an adapter

```mermaid
flowchart LR
  A(["adapters/mi-equipo.ts with<br/>defineAdapter"]) --> B["start, send, stop and check;<br/>events with buildEvent"]
  B --> C["Add it to ADAPTERS<br/>in adapters/index.ts"]
  C --> D["Simulator in src/simulators<br/>and test in apps/gateway/test"]
  D --> E(["Section in this manual"])
```

1. Create `apps/gateway/src/adapters/mi-equipo.ts` with
   `export default defineAdapter({ name, kinds, description, options, create, check })`.
   `zpl-tcp.ts` is a good short example. `options` is a zod schema (the
   keys in Spanish, like the rest of the configuration); `create(ctx)`
   returns an object with `start(config, emit)`, `send(orden)` and `stop()`
   (the contract's `DeviceAdapter` interface); `check` is optional and is used by
   `--check`.
2. Add it to the `ADAPTERS` list in `apps/gateway/src/adapters/index.ts`
   (one `import` and one line).
3. For events use `buildEvent(ctx.deviceCode, { type: 'scan', data })` from the
   SDK: it fills in id and time and validates against the contract. The gateway always sets
   the device's code, so an adapter can't speak for another one.
4. If the device uses serial or TCP, reuse `shared/link.ts` (reconnection),
   `shared/lines.ts` (suffixes) and `shared/tcp-server.ts`.
5. Add a simulator in `src/simulators/` and its test in
   `apps/gateway/test/`, and a section in this manual.

## 12. Security

- **Tokens**: one per device, only through an environment variable or a separate file.
  The gateway won't start if it finds a token written in the configuration and
  never writes it to the log. On Linux, `tokens.env` with 600 permissions.
- **Encryption**: `servidor.url` must be `https://`; `http://` only to the same
  computer or with `permitir_http_sin_cifrar: true` (closed network, at your own
  risk).
- **No inbound ports open**: the gateway always calls the server.
  The adapters that listen (scanner-tcp and rfid-tcp in server mode,
  http-webhook) accept `ips_permitidas`; the webhook requires a secret if it listens
  on the network, and secrets are compared in constant time.
- **One device can't speak for another**: each event's device code is set
  by the gateway, not by the device or the MQTT/HTTP message.
- **Traceability**: each event carries id, device and time; each command ends in
  an ack with a result. The server's log (who, what, when,
  result) is kept by the WMS.
- **Service with minimal permissions**: its own user, no shell, it only writes
  to its folder (see the systemd unit).
- **What comes from the devices is trimmed** in the log (it can't "fake"
  lines or flood it).

## 13. What's tested and what's simulated

| What | How it was tested | Still missing |
|---|---|---|
| Full gateway: events, commands, ack, offline queue, restarts | `apps/gateway/test/gateway.test.ts` against the fake server in `@almacen/device-sdk/testing` (it answers like the real one: `results` per event, errors `{ error: { code, message } }`) | — |
| SDK and gateway against the **real server** | `apps/server/test/equipos-cable.test.ts`: the WMS listening on a port with a test database; the SDK sends events and confirms commands; the gateway with a simulated printer and scale sends a heartbeat and a weight, and answers the test (including "out of labels") | Real hardware |
| The configuration the wizard shows | `apps/gateway/test/asistente.test.ts` runs each of the wizard's `gateway.yaml` blocks through the gateway's real validation | — |
| ZPL printer and ~HS status | Simulated printer (`simulators/printer.ts`) | A real Zebra (203/300 dpi) and a compatible one |
| Serial scale | Scale simulated over TCP (`tcp://`), `ST,GS` format | A real scale over USB-COM and RS-232, other brands' formats |
| Serial and TCP scanners | Simulators over TCP | A real scanner on USB-COM and a real tunnel |
| RFID | Simulated reader (TCP) and HTTP POST | A real reader; LLRP isn't there |
| MQTT | Minimal in-memory broker (`simulators/mqtt-broker.ts`) with the real `mqtt` library | A real broker (Mosquitto/EMQX) with TLS |
| Real serial port (`serialport`) | Only tested that it loads and that it explains a non-existent port | Real devices on Linux and Windows |
| Service on Linux (systemd) and Windows (WinSW / tasks) | Documented, not run in this wave | Installing it on a warehouse PC |
