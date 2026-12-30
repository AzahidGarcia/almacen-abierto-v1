<!-- fuente: docs/manuales/equipos/automatizacion.md ebe3cb06e1e9 -->
# Automatisierungsgeräte: Roboter, Förderbänder, Lichter und Sprache

[Español](../../../manuales/equipos/automatizacion.md) · [English](../../../en/manuales/equipos/automatizacion.md) · [简体中文](../../../zh-CN/manuales/equipos/automatizacion.md) · [日本語](../../../ja/manuales/equipos/automatizacion.md) · [Português](../../../pt-BR/manuales/equipos/automatizacion.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** mobile Roboter (VDA 5050), Förderbänder und Sorter über eine SPS (OPC UA oder Modbus TCP), Lichtmodule und Sprachsysteme anbinden; alles nur mit Simulatoren getestet.
- **Direkt zu:** [Wie es zusammenpasst](#wie-es-zusammenpasst) · [Teil 1: für alle, die nicht aus der Technik kommen](#teil-1-für-alle-die-nicht-aus-der-technik-kommen) · [Teil 2: für die Technik](#teil-2-für-die-technik)

Dieses Handbuch erklärt, wie du almacen-abierto verbindest mit:

- **Mobilen Robotern** (AMR/AGV), die **VDA 5050** sprechen.
- **Förderbändern und Sortern**, gesteuert von einer **SPS** mit **OPC UA** oder **Modbus TCP**.
- **Lichtmodulen** (Pick-to-Light und Put-to-Light) über TCP.
- **Sprachsystemen** über TCP.

Die Architekturentscheidung und ihre Quellen stehen in
[ADR 0010](../../adr/0010-equipos-externos.md).

> **Ehrlicher Stand.** All das wurde mit **Simulatoren** getestet, nicht mit
> echter Hardware. Bevor du es im Betrieb nutzt, teste mit deinem Gerät
> (Abschnitt „Vor dem Betrieb“) und gib Bescheid, welche Marke und welches
> Modell funktioniert hat.

## Wie es zusammenpasst

```
WMS  <--internet o red de oficina (HTTPS)-->  gateway  <--red de planta-->  robot / PLC / luces / voz
```

(Das WMS spricht über Internet oder das Büronetz per HTTPS mit dem Gateway; das Gateway spricht über das Netz der Halle mit Roboter, SPS, Lichtern oder Sprachsystem.)

Das **Gateway** ist ein Programm, das auf einem Computer im Lager läuft. Nur
es spricht mit dem Gerät und mit dem WMS. Das WMS verbindet sich nie direkt
mit einer SPS oder einem Roboter.

---

## Teil 1: für alle, die nicht aus der Technik kommen

```mermaid
flowchart TD
  A(["Die Technik fragen: Adresse,<br/>Port und Benutzer"]) --> B["Assistent: Roboter, Förderband oder<br/>Sorter, Lichter oder Sprache"]
  B --> C["Code und Angaben; nie das Passwort"]
  C --> D["Testen"]
  D --> E{"Hat es geantwortet?"}
  E -->|ja| F(["Verbunden"])
  E -->|keine Verbindung| G["PC des Gateways, Netz der Halle,<br/>IP und Port prüfen"]
  G --> D
```

1. Frag die Technik deines Geräts (oder den Lieferanten) nach diesen Angaben:
   die **Adresse** des Geräts (zum Beispiel `192.168.10.5`), den **Port** und,
   falls vorhanden, den **Benutzer**. Das Passwort wird nie auf der Seite
   eingegeben: Die Technik hinterlegt es auf dem Computer des Gateways.
2. Wähle im Geräte-Assistenten des WMS die Art:
   - „Lagerroboter“ für eine Roboterflotte.
   - „Förderband oder Sorter“ für eine SPS.
   - „Lichter (Pick- oder Put-to-Light)“ für Pick-/Put-to-Light-Module.
   - „Pick-by-Voice“ für ein Sprachsystem.
3. Gib einen gut erkennbaren **Code** ein (zum Beispiel `SORTER-01`) und die
   Angaben aus Schritt 1.
4. Drück auf **Testen**. Das WMS schickt einen Testbefehl und sagt dir, ob das
   Gerät geantwortet hat.
5. Wenn „keine Verbindung“ erscheint: Prüfe, ob der Computer des Gateways
   eingeschaltet und mit dem Netz der Halle verbunden ist und ob Adresse und
   Port stimmen.

Meldungen, die du sehen kannst, und was sie bedeuten:

| Meldung | Was passiert | Was zu tun ist |
|---|---|---|
| keine Roboter online und frei | Alle Roboter sind beschäftigt, laden oder sind ausgeschaltet. | Warte oder prüfe die Roboter. |
| der Roboter hat die Verbindung verloren | Der Roboter hat das WLAN verlassen. | Prüfe den Roboter; der Befehl bleibt offen. |
| die SPS hat die Anfrage nicht rechtzeitig angenommen | Die SPS ist gestoppt oder im Handbetrieb. | Gib der Instandhaltung Bescheid. |
| Bahn voll / Bahn nicht vorhanden | Der Sorter konnte den Karton nicht auf diese Bahn leiten. | Der Karton läuft über die Ausschleusbahn; lagere ihn neu ein. |
| keine Verbindung zum Controller | Die Lichtleiste oder ihr Controller antwortet nicht. | Prüfe das Netzwerkkabel des Controllers. |

---

## Teil 2: für die Technik

### Ohne Gerät testen (Simulatoren)

Aus `apps/gateway`:

| Gerät | Befehl | Hinweise |
|---|---|---|
| Roboter VDA 5050 | `MQTT_URL=mqtt://localhost:1883 ROBOTS=2 pnpm exec tsx src/simulators/vda5050.ts` | Braucht einen MQTT-Broker (zum Beispiel Mosquitto). Roboter `almacen-sim/SIM-001`, ... |
| SPS Modbus TCP | `PORT=5020 pnpm exec tsx src/simulators/modbus-plc.ts` | Bahnen 1 bis 4. Gib einen Code + Enter ein, um eine Lesung im Tunnel zu simulieren. |
| SPS OPC UA | `PORT=4840 pnpm exec tsx src/simulators/opcua-plc.ts` | Braucht `pnpm --filter @almacen/gateway add node-opcua`. Variablen `ns=1;s=WMS.*`, Sicherheit `None` (nur für Tests). |
| Lichtleiste | `PORT=7000 pnpm exec tsx src/simulators/light-modules.ts` | Gib `<dirección> [cantidad]` + Enter ein, um einen Taster zu drücken. |
| Sprachserver | `PORT=7100 pnpm exec tsx src/simulators/voice-tcp.ts` | Antwortet nur mit dem Erwarteten; gib `<operador> <palabras>` ein, um zu sprechen. |

Automatische Tests: `pnpm --filter @almacen/gateway test`.

### Roboter (Adapter `vda5050`, Typ `robot_fleet`)

```mermaid
flowchart TD
  A(["robot_order des WMS"]) --> B{"Typ"}
  B -->|pick, drop, move oder charge| C{"Gibt es einen Roboter online und frei?"}
  C -->|nein| X1["Fehler: keine freien Roboter"]
  C -->|ja| D["Veröffentlicht order nach VDA 5050"]
  D --> E["robot_state: moving"]
  E --> F{"Fertig?"}
  F -->|ja| G(["arrived"])
  F -->|fataler Fehler, Aktion fehlgeschlagen<br/>oder kein state seit 65 s| H(["error: Befehl bleibt<br/>offen und es gibt eine Ausnahme"])
  B -->|cancel| I(["instantActions cancelOrder"])
```

Ein Gerät im WMS = eine Flotte. Konfiguration:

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

| Feld | Standard | Wofür |
|---|---|---|
| `interfaceName`, `majorVersion` | `uagv`, `v2` | Anfang der Topics: `uagv/v2/<fabricante>/<serie>/<tema>`. |
| `version` | `2.1.0` | Steht in jeder Nachricht. |
| `nodePositions` | keine | Koordinaten pro Knoten, wenn der Roboter die Knoten nicht beim Namen kennt. |
| `stationType`, `loadType` | `rack`, `tote` | Parameter von `pick` und `drop` (der Hersteller sagt, welche er erwartet). |
| `stateTimeoutMs` | `65000` | Kommt in dieser Zeit kein `state`, gilt der Roboter als verloren. |

Was es mit jedem Befehl des WMS macht:

- `robot_order` `pick`/`drop`/`move`/`charge`: veröffentlicht `order` mit einem
  Knoten pro Element von `nodes` und der Aktion im letzten (`startCharging`
  für `charge`). Der Befehl geht an den ersten Roboter, der online und frei ist.
- `robot_order` `cancel`: veröffentlicht `instantActions` mit `cancelOrder` an
  den Roboter, der diesen Befehl hat.
- Ereignisse `robot_state`: `moving` während der Arbeit, `arrived` am Ende,
  `error` (FATAL-Fehler, fehlgeschlagene Aktion, verlorene Verbindung, keine
  Meldungen), `charging`, `idle`.

### Förderbänder und Sorter (Adapter `opcua-plc` und `modbus-plc`, Typen `conveyor` und `sorter`)

```mermaid
sequenceDiagram
  participant W as WMS und Gateway
  participant P as SPS
  W->>P: Anfrage: Ladeeinheit, Bahn und Seq
  P-->>W: AckSeq = Seq, innerhalb von 2 s
  Note over W,P: ohne rechtzeitiges AckSeq: SPS hat nicht angenommen, Hinweis an die Instandhaltung
  P->>W: Bestätigung: Ladeeinheit, tatsächliche Bahn, ok und Grund, Seq + 1
  W-->>P: AckSeq = Seq
  Note over W,P: ok = 0 bei voller oder fehlender Bahn: Karton geht in die Ausschleusung, Ausnahme wird angelegt
```

#### Für die Person, die die SPS programmiert: die drei Postfächer

Das WMS steuert nie Motoren. Es nutzt nur drei Postfächer mit Sequenznummer:

1. **Anfrage** (das WMS schreibt): Ladeeinheit, Bahn und am Ende `Seq`. Wenn
   die SPS die Anfrage in ihre Verfolgung übernimmt, kopiert sie `Seq` nach
   `AckSeq`. Das WMS wartet auf diese Kopie (standardmäßig 2 s) und schreibt
   vorher keine neue Anfrage.
2. **Bestätigung** (die SPS schreibt): Wenn der Karton den Ausschleuser
   passiert (oder nicht passieren konnte), schreibt die SPS Ladeeinheit,
   tatsächliche Bahn, ok (1/0), Grund und am Ende `Seq` + 1. Solange
   `Seq ≠ AckSeq`, ist das Postfach belegt: Die SPS hält die nächsten in ihrer
   Warteschlange. Das WMS liest, meldet und schreibt `AckSeq = Seq`.
3. **Tunnelscanner** (optional, die SPS schreibt): Daten und `Seq`, genau wie
   die Bestätigung.

Die Sequenzen laufen von 1 bis 32000 und beginnen dann wieder bei 1. Null
bedeutet „nie benutzt“.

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

Standardvariablen (`<prefijo>.` + Name); jede lässt sich in `nodes` ändern
(nützlich, wenn die SPS ihre Variablen anders benennt, zum Beispiel mit
Anführungszeichen pro Datenbaustein: `"nodes": { "requestSeq": "ns=3;s=\"WMS\".\"Req\".\"Seq\"" }`):

| Postfach | Variablen | Typ |
|---|---|---|
| Anfrage | `Request.Container`, `Request.Lane`, `Request.Seq`; die SPS schreibt `Request.AckSeq` | String, `laneType`, `seqType` |
| Bestätigung | `Confirm.Container`, `Confirm.Lane`, `Confirm.Ok`, `Confirm.Reason`, `Confirm.Seq`; das WMS schreibt `Confirm.AckSeq` | String, `laneType`, Boolean, String, `seqType` |
| Scanner | `Scan.Data`, `Scan.Seq`; das WMS schreibt `Scan.AckSeq` | String, `seqType` |

`seqType` ist standardmäßig `Int32`, `laneType` ist `String`. Mit
`"scanner": false` wird der Scanner nicht gelesen. Der OPC-UA-Client
(`node-opcua-client`) wird separat installiert:
`pnpm --filter @almacen/gateway add node-opcua-client`. Beim ersten Mal legt er
das Zertifikat des Gateways an; es muss in der SPS als vertrauenswürdig
markiert werden (und das der SPS im Gateway).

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

Standardbelegung der Holding Registers (Adresse 0 = erstes Register; zählt das
Handbuch der SPS ab 40001 oder ab 1, zieh das Entsprechende ab):

| Register | Inhalt | Schreibt |
|---|---|---|
| 0-9 | Ladeeinheit der Anfrage (ASCII, 2 Zeichen pro Register, 20 Zeichen) | WMS |
| 10 | Angeforderte Bahn (Nummer) | WMS |
| 11 | Seq der Anfrage | WMS |
| 12 | AckSeq der Anfrage | SPS |
| 20-29 | Bestätigte Ladeeinheit | SPS |
| 30 | Tatsächliche Bahn | SPS |
| 31 | Ok (1 ja, 0 nein) | SPS |
| 32 | Grundcode (0 keiner) | SPS |
| 33 | Seq der Bestätigung | SPS |
| 34 | AckSeq der Bestätigung | WMS |
| 40 | Seq des Scanners | SPS |
| 41 | AckSeq des Scanners | WMS |
| 42 | Länge der Lesung in Zeichen | SPS |
| 43-74 | Lesung (ASCII, 64 Zeichen) | SPS |

Optionen: `requestBase`, `confirmBase`, `scanBase` (`null` ohne Scanner),
`containerRegs`, `scanRegs`, `byteSwap` (wenn die Zeichen vertauscht
herauskommen, etwa „BA“ statt „AB“), `reasonCodes` (standardmäßig 1 Bahn nicht
vorhanden, 2 Bahn voll, 3 keine Lesung, 4 Karton außerhalb der Maße, 5 nicht am
Ausschleuser angekommen), `pollMs` (100), `acceptTimeoutMs` (2000),
`timeoutMs` (1000).

### Lichtmodule (Adapter `light-modules`, Typ `light_module`)

```mermaid
flowchart LR
  A(["light_on: Lagerplatz, Menge<br/>und Farbe"]) --> B["Das Licht geht an"]
  B --> C["Die Bedienperson entnimmt und<br/>drückt Bestätigen"]
  C --> D{"Angeforderte Menge bestätigt?"}
  D -->|ja| E(["pick.confirm"])
  D -->|weniger| F(["short: Fehlmenge"])
  B -.->|keine Verbindung zum Controller| X["Netzwerkkabel prüfen"]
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

- Übernimm das Format aus dem Handbuch des Controllers in `templates`.
  Variablen: `{address}`, `{qty}`, `{color}`, `{text}`.
- `ackPattern` erkennt den Bestätigungstaster. Benannte Gruppen: `address`
  (Pflicht), `qty` und `short` (1 = Fehlmenge). Bestätigt die Bedienperson
  weniger als angefordert, bekommt das WMS `short: true`, auch wenn der
  Controller es nicht markiert.
- `framing`: `line` (Zeilenende) oder `stx_etx` (0x02 ... 0x03).
- `unsafeChars` (`;|,`): werden aus den Werten entfernt, damit ein Text keine
  andere Nachricht einschleusen kann.

### Sprache (Adapter `voice-tcp`, Typ `voice`)

```mermaid
sequenceDiagram
  participant W as WMS und Gateway
  participant V as Sprachserver
  W->>V: speak mit Text und dem, was es hören will
  V-->>W: confirm mit den Worten der Bedienperson und der Aufgabe
  V-->>W: error, zum Beispiel Bedienperson ohne Sitzung
  V-->>W: heartbeat
```

```json
{ "deviceCode": "VOZ-01", "host": "192.168.10.30", "port": 7100 }
```

Das Gateway verbindet sich mit dem Sprachserver und spricht eine JSON-Zeile
pro Nachricht (UTF-8):

```text
Gateway -> Sprache: {"type":"speak","id":"<uuid>","operator":"OP-07","text":"Gang 3, Ebene 2","expect":"42"}
Sprache -> Gateway: {"type":"confirm","operator":"OP-07","words":"42","replyTo":"<uuid>","taskId":"<uuid opcional>"}
Sprache -> Gateway: {"type":"error","replyTo":"<uuid>","reason":"Bedienperson ohne Sitzung"}
Sprache -> Gateway: {"type":"heartbeat"}
```

Hat dein Sprachsystem ein eigenes Format, setz einen kleinen Übersetzer
zwischen es und das Gateway oder schreib einen neuen Adapter mit derselben
Schnittstelle.

### Sicherheit (Pflicht in der Produktion)

- Geräte der Halle in einem eigenen Netz, ohne Internet. Nur der Computer des
  Gateways sieht beide Netze, und zum WMS geht er nur per HTTPS hinaus.
- Passwörter nur in Umgebungsvariablen auf dem Computer des Gateways; in der
  Konfiguration steht der **Name** der Variable (`passwordEnv`).
- MQTT mit TLS (`mqtts://`) und ein Benutzer pro Roboter; OPC UA mit
  `SignAndEncrypt`.
- Modbus, Lichter und Sprache verschlüsseln nicht: Sie dürfen das Netz der
  Halle nie verlassen. Lass in der SPS nur die Register der Postfächer
  beschreibbar.

### Vor dem Betrieb (Test mit dem echten Gerät)

1. Verbinde das Gateway mit dem Gerät und führe den Testbefehl aus dem
   Assistenten aus.
2. Roboter: Schick einen kurzen Befehl `move`, einen `pick` und brich einen
   auf halbem Weg ab.
3. Sorter: Schick 20 Kartons auf verschiedene Bahnen, einen auf eine volle Bahn
   und einen auf eine, die es nicht gibt; prüfe, dass 22 Bestätigungen ohne
   Wiederholung ankommen.
4. Lichter: Schalte 5 Module ein, bestätige eines vollständig und eines mit
   Fehlmenge.
5. Sprache: ein vollständiger Dialog mit einer Bedienperson und einer mit
   falschen Ziffern.
6. Zieh das Netzwerkkabel für 30 s ab und steck es wieder ein: Das Gateway
   muss es melden und sich von selbst erholen.

### Eine andere Marke oder ein anderes Protokoll hinzufügen

Leg `apps/gateway/src/adapters/<nombre>.ts` mit einer Klasse an, die
`DeviceAdapter` aus `@almacen/device-contract` implementiert (`name`,
`kinds`, `start`, `send`, `stop`), dazu ihren Simulator in
`src/simulators/<nombre>.ts` und einen Test in `test/<nombre>.test.ts`, der
jedes Ereignis mit `DeviceEvent.parse` prüft. Nimm als Vorlage das
ähnlichste der fünf Beispiele in diesem Handbuch.
