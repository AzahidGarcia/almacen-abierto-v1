<!-- fuente: docs/manuales/equipos/automatizacion.md 9539d1b227aa -->
# Automation equipment: robots, conveyors, lights and voice

[Español](../../../manuales/equipos/automatizacion.md) · **English** · [简体中文](../../../zh-CN/manuales/equipos/automatizacion.md) · [日本語](../../../ja/manuales/equipos/automatizacion.md) · [Português](../../../pt-BR/manuales/equipos/automatizacion.md) · [Deutsch](../../../de/manuales/equipos/automatizacion.md)

## At a glance

- **What it is:** connecting mobile robots (VDA 5050), conveyors and sorters through a PLC (OPC UA or Modbus TCP), light modules and voice systems; all of it tested only with simulators.
- **Go straight to:** [How it fits](#how-it-fits) · [Part 1: for non-technical staff](#part-1-for-non-technical-staff) · [Part 2: for technical staff](#part-2-for-technical-staff)

This manual explains how to connect almacen-abierto to:

- **Mobile robots** (AMR/AGV) that speak **VDA 5050**.
- **Conveyors and sorters** controlled by a **PLC** with **OPC UA** or **Modbus TCP**.
- **Light modules** (pick-to-light and put-to-light) over TCP.
- **Voice systems** over TCP.

The architecture decision and its sources are in
[ADR 0010](../../adr/0010-equipos-externos.md).

> **Honest status.** All of this was tested with **simulators**, not with real
> equipment. Before using it in operations, run the test with your equipment (section
> "Before operating") and let us know which brand and model worked.

## How it fits

```
WMS  <--internet o red de oficina (HTTPS)-->  gateway  <--red de planta-->  robot / PLC / luces / voz
```

(In English: WMS ↔ internet or office network (HTTPS) ↔ gateway ↔ plant network ↔ robot / PLC / lights / voice.)

The **gateway** is a program that runs on a warehouse computer. It's the
only one that talks to the equipment and to the WMS. The WMS never connects directly to
a PLC or a robot.

---

## Part 1: for non-technical staff

```mermaid
flowchart TD
  A(["Ask the technician: address,<br/>port and user"]) --> B["Wizard: robots, conveyor or<br/>sorter, lights or voice"]
  B --> C["Code and details; never the password"]
  C --> D["Test"]
  D --> E{"Did it answer?"}
  E -->|yes| F(["Connected"])
  E -->|no connection| G["Check the gateway PC,<br/>the plant network, IP and port"]
  G --> D
```

1. Ask your equipment's technician (or the supplier) for these details: the equipment's
   **address** (for example `192.168.10.5`), the **port** and, if it has one, the
   **user**. The password is never typed on screen: the technician
   stores it on the gateway computer.
2. In the WMS devices wizard, choose the type:
   - "Warehouse robots" for a fleet of robots.
   - "Conveyor or sorter" for a PLC.
   - "Lights (pick or put to light)" for pick/put-to-light modules.
   - "Voice picking" for a voice system.
3. Type a **code** that's easy to recognize (for example `SORTER-01`) and the details
   from step 1.
4. Press **Test**. The WMS sends a test command and tells you whether it answered.
5. If it says "no connection": check that the gateway computer is on and
   connected to the plant network, and that the address and port are correct.

Messages you may see and what they mean:

| Message | What's happening | What to do |
|---|---|---|
| no robots online and free | All the robots are busy, charging or off. | Wait or check the robots. |
| the robot lost its connection | The robot dropped off the wireless network. | Check the robot; the order stays pending. |
| the PLC didn't accept the request in time | The PLC is stopped or in manual mode. | Tell maintenance. |
| lane full / lane doesn't exist | The sorter couldn't send the box to that lane. | The box goes out the reject lane; relocate it. |
| no connection to the controller | The light bar or its controller doesn't answer. | Check the controller's network cable. |

---

## Part 2: for technical staff

### Testing without equipment (simulators)

From `apps/gateway`:

| Equipment | Command | Notes |
|---|---|---|
| VDA 5050 robots | `MQTT_URL=mqtt://localhost:1883 ROBOTS=2 pnpm exec tsx src/simulators/vda5050.ts` | Needs an MQTT broker (for example Mosquitto). Robots `almacen-sim/SIM-001`, ... |
| Modbus TCP PLC | `PORT=5020 pnpm exec tsx src/simulators/modbus-plc.ts` | Lanes 1 to 4. Type a code + Enter to simulate a read from the tunnel. |
| OPC UA PLC | `PORT=4840 pnpm exec tsx src/simulators/opcua-plc.ts` | Requires `pnpm --filter @almacen/gateway add node-opcua`. Variables `ns=1;s=WMS.*`, security `None` (for testing only). |
| Light bar | `PORT=7000 pnpm exec tsx src/simulators/light-modules.ts` | Type `<dirección> [cantidad]` + Enter to press a button. |
| Voice server | `PORT=7100 pnpm exec tsx src/simulators/voice-tcp.ts` | It answers only with what's expected; type `<operador> <palabras>` to speak. |

Automated tests: `pnpm --filter @almacen/gateway test`.

### Robots (adapter `vda5050`, type `robot_fleet`)

```mermaid
flowchart TD
  A(["robot_order from the WMS"]) --> B{"Type"}
  B -->|pick, drop, move or charge| C{"Is there a robot online and free?"}
  C -->|no| X1["Error: no free robots"]
  C -->|yes| D["Publishes VDA 5050 order"]
  D --> E["robot_state: moving"]
  E --> F{"Does it finish?"}
  F -->|yes| G(["arrived"])
  F -->|fatal error, failed action<br/>or no state for 65 s| H(["error: the order stays<br/>pending and there's an exception"])
  B -->|cancel| I(["instantActions cancelOrder"])
```

One WMS device = one fleet. Configuration:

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

| Field | Default | What for |
|---|---|---|
| `interfaceName`, `majorVersion` | `uagv`, `v2` | Start of the topics: `uagv/v2/<fabricante>/<serie>/<tema>`. |
| `version` | `2.1.0` | Goes in every message. |
| `nodePositions` | none | Coordinates per node, if the robot doesn't know the nodes by name. |
| `stationType`, `loadType` | `rack`, `tote` | Parameters for `pick` and `drop` (the manufacturer says which ones it expects). |
| `stateTimeoutMs` | `65000` | With no `state` within this time, the robot is considered lost. |

What it does with each WMS command:

- `robot_order` `pick`/`drop`/`move`/`charge`: publishes `order` with one node for
  each element of `nodes` and the action on the last one (`startCharging` for `charge`).
  The order goes to the first robot that's online and free.
- `robot_order` `cancel`: publishes `instantActions` with `cancelOrder` to the robot that
  has that order.
- `robot_state` events: `moving` while it works, `arrived` when it finishes,
  `error` (FATAL error, failed action, connection lost, no reports),
  `charging`, `idle`.

### Conveyors and sorters (adapters `opcua-plc` and `modbus-plc`, types `conveyor` and `sorter`)

```mermaid
sequenceDiagram
  participant W as WMS and gateway
  participant P as PLC
  W->>P: Request: container, lane and Seq
  P-->>W: AckSeq = Seq, within 2 s
  Note over W,P: no AckSeq in time: the PLC didn't accept, notice to maintenance
  P->>W: Confirmation: container, actual lane, ok and reason, Seq + 1
  W-->>P: AckSeq = Seq
  Note over W,P: ok = 0 for a full or non-existent lane: the box goes to reject and an exception is created
```

#### For the PLC programmer: the three mailboxes

The WMS never controls motors. It only uses three mailboxes with a sequence number:

1. **Request** (the WMS writes): container, lane and, last, `Seq`. When
   the PLC stores the request in its tracking, it copies `Seq` into `AckSeq`. The WMS
   waits for that copy (2 s by default) and doesn't write another request before then.
2. **Confirmation** (the PLC writes): when the box passes (or couldn't pass) the
   diverter, the PLC writes container, actual lane, ok (1/0), reason and,
   last, `Seq` + 1. While `Seq ≠ AckSeq`, the mailbox is busy: the PLC
   keeps the next ones in its queue. The WMS reads, reports and writes `AckSeq = Seq`.
3. **Tunnel scanner** (optional, the PLC writes): data and `Seq`, same as the
   confirmation.

Sequences go from 1 to 32000 and wrap back to 1. Zero means "never used".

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

Default variables (`<prefijo>.` + name); any of them can be changed in `nodes`
(useful when the PLC names its variables differently, for example with
quotes per data block: `"nodes": { "requestSeq": "ns=3;s=\"WMS\".\"Req\".\"Seq\"" }`):

| Mailbox | Variables | Type |
|---|---|---|
| Request | `Request.Container`, `Request.Lane`, `Request.Seq`; the PLC writes `Request.AckSeq` | String, `laneType`, `seqType` |
| Confirmation | `Confirm.Container`, `Confirm.Lane`, `Confirm.Ok`, `Confirm.Reason`, `Confirm.Seq`; the WMS writes `Confirm.AckSeq` | String, `laneType`, Boolean, String, `seqType` |
| Scanner | `Scan.Data`, `Scan.Seq`; the WMS writes `Scan.AckSeq` | String, `seqType` |

`seqType` is `Int32` by default and `laneType` is `String`. With `"scanner": false`
the scanner isn't read. The OPC UA client (`node-opcua-client`) is installed separately:
`pnpm --filter @almacen/gateway add node-opcua-client`. The first time, it creates the
gateway's certificate; it has to be marked as trusted on the PLC (and the PLC's
on the gateway).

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

Default holding register map (address 0 = first register; if the
PLC manual numbers from 40001 or from 1, subtract accordingly):

| Register | Content | Written by |
|---|---|---|
| 0-9 | Request container (ASCII, 2 characters per register, 20 characters) | WMS |
| 10 | Requested lane (number) | WMS |
| 11 | Request Seq | WMS |
| 12 | Request AckSeq | PLC |
| 20-29 | Confirmed container | PLC |
| 30 | Actual lane | PLC |
| 31 | Ok (1 yes, 0 no) | PLC |
| 32 | Reason code (0 none) | PLC |
| 33 | Confirmation Seq | PLC |
| 34 | Confirmation AckSeq | WMS |
| 40 | Scanner Seq | PLC |
| 41 | Scanner AckSeq | WMS |
| 42 | Read length in characters | PLC |
| 43-74 | Read (ASCII, 64 characters) | PLC |

Options: `requestBase`, `confirmBase`, `scanBase` (`null` with no scanner),
`containerRegs`, `scanRegs`, `byteSwap` (if the characters come out swapped, like
"BA" instead of "AB"), `reasonCodes` (by default 1 lane doesn't exist, 2 lane
full, 3 no read, 4 box out of size, 5 didn't reach the diverter),
`pollMs` (100), `acceptTimeoutMs` (2000), `timeoutMs` (1000).

### Light modules (adapter `light-modules`, type `light_module`)

```mermaid
flowchart LR
  A(["light_on: location, quantity<br/>and color"]) --> B["The light turns on"]
  B --> C["The operator takes and<br/>presses confirm"]
  C --> D{"Did they confirm the requested quantity?"}
  D -->|yes| E(["pick.confirm"])
  D -->|less| F(["short: shortage"])
  B -.->|no connection to the controller| X["Check the network cable"]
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

- Copy the format from the controller's manual into `templates`. Variables:
  `{address}`, `{qty}`, `{color}`, `{text}`.
- `ackPattern` recognizes the confirm button. Named groups: `address`
  (required), `qty` and `short` (1 = shortage). If the operator confirms less
  than requested, the WMS receives `short: true` even if the controller doesn't mark it.
- `framing`: `line` (end of line) or `stx_etx` (0x02 ... 0x03).
- `unsafeChars` (`;|,`): they're removed from values so a text can't
  inject another message.

### Voice (adapter `voice-tcp`, type `voice`)

```mermaid
sequenceDiagram
  participant W as WMS and gateway
  participant V as Voice server
  W->>V: speak with text and what it expects to hear
  V-->>W: confirm with the operator's words and the task
  V-->>W: error, for example operator not signed in
  V-->>W: heartbeat
```

```json
{ "deviceCode": "VOZ-01", "host": "192.168.10.30", "port": 7100 }
```

The gateway connects to the voice server and speaks one JSON line per message
(UTF-8):

```text
gateway -> voice: {"type":"speak","id":"<uuid>","operator":"OP-07","text":"Aisle 3, level 2","expect":"42"}
voice -> gateway: {"type":"confirm","operator":"OP-07","words":"42","replyTo":"<uuid>","taskId":"<optional uuid>"}
voice -> gateway: {"type":"error","replyTo":"<uuid>","reason":"operator not signed in"}
voice -> gateway: {"type":"heartbeat"}
```

If your voice system has its own format, put a small translator between it
and the gateway, or write a new adapter with the same interface.

### Security (required in production)

- Plant equipment on its own network, without internet. Only the gateway
  computer sees both networks, and toward the WMS it only goes out over HTTPS.
- Passwords only in environment variables on the gateway computer; the
  configuration holds the variable's **name** (`passwordEnv`).
- MQTT with TLS (`mqtts://`) and one user per robot; OPC UA with `SignAndEncrypt`.
- Modbus, lights and voice aren't encrypted: they must never leave the plant network. On the PLC,
  leave only the mailbox registers writable.

### Before operating (test with the real equipment)

1. Connect the gateway to the equipment and run the test command from the wizard.
2. Robots: send a short `move` order, a `pick`, and cancel one halfway.
3. Sorter: send 20 boxes to different lanes, one to a full lane and one to a lane
   that doesn't exist; check that 22 confirmations arrive with no repeats.
4. Lights: turn on 5 modules, confirm one complete and one with a shortage.
5. Voice: a complete dialog with an operator and one with wrong digits.
6. Unplug the network cable for 30 s and plug it back in: the gateway should
   report it and recover by itself.

### Adding another brand or protocol

Create `apps/gateway/src/adapters/<nombre>.ts` with a class that implements
`DeviceAdapter` from `@almacen/device-contract` (`name`, `kinds`, `start`,
`send`, `stop`), its simulator in `src/simulators/<nombre>.ts` and a test in
`test/<nombre>.test.ts` that validates each event with `DeviceEvent.parse`. Use
the most similar of the five in this manual as an example.
