<!-- fuente: docs/adr/0010-equipos-externos.md 69f5214367c2 -->
# ADR 0010: External automation equipment (robots, conveyors, lights and voice)

[Español](../../adr/0010-equipos-externos.md) · **English** · [简体中文](../../zh-CN/adr/0010-equipos-externos.md) · [日本語](../../ja/adr/0010-equipos-externos.md) · [Português](../../pt-BR/adr/0010-equipos-externos.md) · [Deutsch](../../de/adr/0010-equipos-externos.md)

Date: 2026-12-23 · Status: accepted for robots (VDA 5050), PLCs (OPC UA and
Modbus TCP), light modules and voice; all of it **tested only with simulators**.

Code: `apps/gateway/src/adapters/` (`vda5050.ts`, `opcua-plc.ts`,
`modbus-plc.ts`, `light-modules.ts`, `voice-tcp.ts`), their simulators in
`apps/gateway/src/simulators/` and tests in `apps/gateway/test/`.
Manual: [docs/manuales/equipos/automatizacion.md](../manuales/equipos/automatizacion.md).

## Context

An automated warehouse doesn't just have RF scanners and printers: it has conveyors with
diverters (sorters), light modules that guide picking, operators with
voice headsets and mobile robots (AMR/AGV). The owner's question was whether
almacen-abierto can connect to that equipment "simply, for
technical and non-technical people".

Constraints:

- The WMS shouldn't learn each brand's protocol. If it did, every
  new device would touch the core, and an adapter bug could bring down the
  server.
- The plant network (OT: PLCs, robots) must not be exposed to the office
  network or to the internet. Warehouse hijackings often get in that way.
- Almost none of this can be tested without the physical equipment. Whatever wasn't tested with
  real equipment has to say so.

## Decision

### 1. Contract, gateway and adapters

```
 WMS (servidor) <-- HTTPS, token por equipo --> gateway (en el almacén) <-- protocolo de planta --> equipo
                   contrato @almacen/device-contract                         adaptador por protocolo
```

In the diagram: the WMS (server) talks to the gateway (in the warehouse) over HTTPS with a token per device, using the @almacen/device-contract contract; the gateway talks to the equipment in the plant protocol, with one adapter per protocol.

- **Contract** (`apps/device-contract`): events (what the device tells the
  WMS) and commands (what the WMS asks of it). It's the only thing the server knows.
- **Gateway** (`apps/gateway`): a process that runs on a computer in the
  warehouse, on the plant network side. It's the **only bridge** between the plant
  network and the WMS. Another branch of this wave builds it.
- **Adapters**: one per open protocol, not per brand. Each one implements
  `DeviceAdapter` (`start`, `send`, `stop`) and translates. If an adapter fails,
  that device fails, not the WMS.

Change to the contract (minimal and backward compatible): `robot_order` accepts
`action: 'cancel'` to cancel an order in progress (in VDA 5050 it's the
instant action `cancelOrder`). Old messages are still valid.

### 2. Robots: VDA 5050 version 2.x

VDA 5050 is the open standard from the German automotive industry
association for a master control system to send work to AGVs/AMRs of any
brand over MQTT. We use it exactly as version 2.1 defines it:

| MQTT topic `uagv/v2/<fabricante>/<serie>/...` | Who publishes | Use here |
|---|---|---|
| `order` | gateway | `robot_order` → nodes (even sequenceId) and edges (odd), all `released`; the action goes on the last node: `pick`/`drop` (with `stationType` and `loadType`), `startCharging`, or none for `move`. |
| `instantActions` | gateway | `robot_order` with `cancel` → `cancelOrder`. |
| `state` | robot | → `robot_state`: `error` if there's a `FATAL` error or the final action ended up `FAILED`; `arrived` when `nodeStates` is empty and the final action is `FINISHED`; `charging`, `moving` or `idle` otherwise. It's only emitted when something changes. |
| `connection` (retained, QoS 1) | robot or broker (last will) | `CONNECTIONBROKEN` or `OFFLINE` → `robot_state` `error`. |
| `visualization`, `factsheet` | robot | Not used yet. |

Loss of connection: besides the `connection` topic, a watchdog treats a robot
as lost if it doesn't publish `state` within 65 s (the standard requires at least every 30 s), and
if the gateway loses the broker it reports an error on all its robots.

Assignment: the contract doesn't say which robot; the adapter gives the order to the first
robot that's online and free. For fine-grained assignment (by zone, battery, distance) an
optional `robotId` can be added to the contract later.

Version 2.x was chosen because it's the one this wave's plan asked for and the one that has been
on the market longest (since 2022). Version 3.0 was published in 2025 (the
official repository is already at 3.0.1); moving to it is another adapter or a version option,
once there's a real robot that requires it.

**MassRobotics AMR Interoperability Standard.** It's another open standard, but
only for **status reporting** (`identityReport` and `statusReport` with
`operationalState`: `navigating`, `idle`, `charging`, `offline`,
`manualOverride`, ...): it's useful for seeing robots from several brands on a shared
map, not for sending them work. It wasn't implemented; if it's needed, it's a
read-only adapter that maps `operationalState` to `robot_state`
(`navigating` → `moving`, `idle` → `idle`, `charging` → `charging`,
`offline`/`disabled` → `error`).

### 3. Conveyors and sorters: PLC over OPC UA or Modbus TCP

The WMS doesn't control motors or sensors; that's the PLC's job. The WMS only says "this
box goes to lane X" and the PLC confirms what happened. To avoid depending on the
brand, an exchange through **mailboxes with a sequence number** was defined, the
"handshake" pattern any PLC programmer knows:

- Request (WMS → PLC): container, lane and `Seq`; the PLC copies `Seq` into
  `AckSeq` when it accepts it.
- Confirmation (PLC → WMS): container, lane, ok, reason and `Seq`; the WMS
  writes `AckSeq` when it reads it, and until then the PLC doesn't publish the next one.
- Tunnel scanner (PLC → WMS): data and `Seq`/`AckSeq`, the same as the confirmation.

That way a confirmation is neither lost nor duplicated even if the gateway or the PLC
restart. There's a single piece of logic (`PlcHandshake`); only the variables change:

- **OPC UA** (IEC 62541, `opcua-plc.ts`): named variables
  (`ns=2;s=WMS.Request.Seq`, configurable). Default security
  `SignAndEncrypt` with `Basic256Sha256` and a user; `None` only if explicitly
  requested. The client is `node-opcua-client`, which is loaded only if this
  adapter is used (it's large; see "Packages").
- **Modbus TCP** (`modbus-plc.ts`): holding registers with a configurable map;
  text in ASCII at 2 characters per register, numeric lane with a name map,
  reason as a code. The Modbus client (functions 03, 06 and 16) is written
  right here, about 100 lines with no dependencies, following the public specification.

**PackML** (OPC 30050, ISA-TR88.00.02) standardizes a machine's state
(modes, states such as Execute/Held/Aborted, command, status and
alarm PackTags). It fits for knowing whether a conveyor is running or stopped, but it doesn't
define "divert this box", so it wasn't used for diverting. It remains a possible improvement:
read `Status.StateCurrent` from a PackML conveyor and report it as a heartbeat.

### 4. Light modules (pick/put-to-light)

There's no open standard: each controller speaks its own text over TCP. The
`light-modules.ts` adapter is configured with **templates** (`on`, `off`,
`test`) and a regular expression for the confirm button (groups `address`,
`qty`, `short`). Frames are delimited by end of line or STX/ETX. Values are sanitized
(no control characters or separators) so that a text can't inject another
message. If the operator confirms less than requested, `light_ack` goes out with
`short: true` (shortage).

### 5. Voice

There's no open standard between a WMS and a voice server either. A
simple one was defined, one JSON line per message (`speak` → `confirm`/`error`/`heartbeat`),
documented in the manual, to put in front of any voice server with
a small translator. `expect` travels along so the voice server can repeat the
question without going to the WMS; the final validation still belongs to the WMS.

### Packages

- `mqtt` (MQTT.js, 5.16.1): it's already in this wave's gateway.
- `node-opcua-client`: **optional**, not in the lockfile; it's loaded with
  `import()` only when `opcua-plc` is used. Install it with
  `pnpm --filter @almacen/gateway add node-opcua-client`. The networked OPC UA simulator
  uses `node-opcua` (also optional).
- Modbus, lights and voice: only `node:net`, no packages.

## What was tested and what still needs validating with real equipment

| Piece | Tested | How | Still needed with real equipment |
|---|---|---|---|
| VDA 5050 | simulated | 10 tests with an in-memory broker and a simulated robot; plus a manual run with a real MQTT broker (aedes) and the same simulated robot: order, arrival and cancellation | A real robot with VDA 5050 2.x: node names and map, `pick`/`drop` parameters the manufacturer requires, `state` timing, `cancelOrder` behavior mid-edge, a broker with TLS and a user per robot. |
| OPC UA | simulated | 9 tests with an in-memory session; plus a manual run with a real OPC UA server (node-opcua) and the real client, security `None` | A real PLC (for example, an S7-1500 or a TwinCAT controller with an OPC UA server): certificates and mutual trust, `SignAndEncrypt`, the real data types of the PLC program, cycle time. |
| Modbus TCP | simulated | 9 tests against a real Modbus TCP server on a local port (simulator) | A real PLC with Modbus TCP (for example, a Modicon): byte order of the text (`byteSwap`), address base 0 or 1 according to the manual, unit ID. |
| Lights | simulated | 9 tests against a light bar simulated over TCP | A real controller: copy its format into the templates; button timing; what happens with two orders on the same module. |
| Voice | simulated | 6 tests against a simulated voice server | A real voice server (headset systems with a belt-worn terminal): write the translator from its format to ours; latency per dialog. |

What was **not** measured: end-to-end latency with real equipment, or load with
hundreds of boxes per minute on a sorter.

## Security

- **Separate networks.** PLCs, robots and controllers live on the plant network
  (OT), separated from the office network and with no internet access (the zone model of
  NIST SP 800-82 r3 and IEC 62443). The gateway is the **only** device with a foot in
  each side: toward the plant it speaks the equipment protocols; toward the WMS, only
  outbound HTTPS with its token. The WMS never opens connections toward the plant.
- **Least privilege on the PLC.** The WMS only writes the request mailboxes and
  the `AckSeq` values; it never touches the PLC's logic, outputs or modes. In OPC UA, the
  gateway's user must have write permission only on those variables. In
  Modbus there are no permissions: limit the range of writable registers on the PLC and,
  if the PLC supports it, use Modbus/TCP Security (TLS, port 802).
- **Credentials per device.** Each robot, PLC and controller with its own
  user when the protocol allows it (an MQTT user per robot, an OPC UA user
  per gateway). Passwords don't go in the configuration: you name the
  environment variable that holds them (`passwordEnv`). Each device is registered in
  the WMS with its token (only the hash is stored).
- **Unencrypted protocols.** Modbus TCP and the text protocols for lights and voice
  travel in the clear: they must stay inside the plant network. MQTT and OPC UA must
  use TLS / `SignAndEncrypt` in production.
- **Untrusted input.** Everything that comes from the equipment is validated against the
  contract (zod) and trimmed to the contract's lengths; broken messages are
  ignored. The templates strip separators to prevent message injection.
- **Traceability.** Every command and event carries a unique id and is recorded on the
  server (who, what, when, result), as the contract requires.

## Consequences

- Adding a robot, sorter, light bar or voice system is configuration, not
  code, as long as it speaks one of these protocols.
- A brand with its own protocol needs a new adapter (or a translator
  in front of the generic light and voice ones); the core doesn't change.
- Before saying a specific device is "compatible", the test in
  the table above has to be done with the real equipment. Until then, the compliance
  matrix marks it as "simulated".

## Sources

- VDA 5050 version 2.1.0 (official VDA PDF): https://vda.de/dam/jcr:f0c9c019-1506-4dee-998a-e92723fbf025/VDA5050-V2p1p0.pdf — topics (6.3), publishers and QoS (6.5), retained `connection`, `cancelOrder`, `pick`/`drop`/`startCharging` actions, `state` at least every 30 s.
- Official VDA 5050 repository (published versions and JSON schemas): https://github.com/VDA5050/VDA5050
- MassRobotics AMR Interoperability Standard (JSON schema): https://github.com/MassRobotics-AMR/AMR_Interop_Standard and announcement: https://www.massrobotics.org/autonomous-mobile-robot-standards-published-by-massrobotics/
- OPC UA, the OPC Foundation's reference specifications: https://reference.opcfoundation.org/
- OPC 30050 PackML: https://reference.opcfoundation.org/PackML and summary at https://reference.opcfoundation.org/specs/OPC-30050/4.2
- Modbus specifications (Application Protocol V1.1b3, Messaging Implementation Guide, Modbus Security Protocol): https://modbus.org/modbus-specifications
- NIST SP 800-82 Rev. 3, Guide to Operational Technology (OT) Security: https://csrc.nist.gov/pubs/sp/800/82/r3/final
