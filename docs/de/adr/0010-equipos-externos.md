<!-- fuente: docs/adr/0010-equipos-externos.md 69f5214367c2 -->
# ADR 0010: Externe Automatisierungsgeräte (Roboter, Förderbänder, Leuchten und Sprache)

[Español](../../adr/0010-equipos-externos.md) · [English](../../en/adr/0010-equipos-externos.md) · [简体中文](../../zh-CN/adr/0010-equipos-externos.md) · [日本語](../../ja/adr/0010-equipos-externos.md) · [Português](../../pt-BR/adr/0010-equipos-externos.md) · **Deutsch**

Datum: 2026-12-23 · Status: angenommen für Roboter (VDA 5050), SPS (OPC UA und
Modbus TCP), Leuchtenmodule und Sprache; alles **nur mit Simulatoren getestet**.

Code: `apps/gateway/src/adapters/` (`vda5050.ts`, `opcua-plc.ts`,
`modbus-plc.ts`, `light-modules.ts`, `voice-tcp.ts`), ihre Simulatoren in
`apps/gateway/src/simulators/` und Tests in `apps/gateway/test/`.
Handbuch: [docs/manuales/equipos/automatizacion.md](../manuales/equipos/automatizacion.md).

## Kontext

Ein automatisiertes Lager hat nicht nur Handscanner und Drucker: Es hat Förderbänder mit
Ausschleusern (Sorter), Leuchtenmodule, die die Kommissionierung führen, Bediener mit
Sprach-Headset und mobile Roboter (AMR/AGV). Die Frage des Inhabers war, ob sich
almacen-abierto an solche Geräte anbinden lässt, „auf einfache Weise, für
Technikerinnen und Techniker wie auch für Laien“.

Einschränkungen:

- Das WMS soll nicht das Protokoll jeder Marke lernen. Täte es das, würde jedes
  neue Gerät den Kern berühren, und ein Fehler in einem Adapter könnte den
  Server lahmlegen.
- Das Werksnetz (OT: SPS, Roboter) darf weder zum Büronetz noch zum Internet
  hin offenliegen. Lager werden meist genau über diesen Weg gekapert.
- Fast nichts davon lässt sich ohne die physischen Geräte testen. Was nicht mit
  echten Geräten getestet wurde, muss das sagen.

## Entscheidung

### 1. Vertrag, Gateway und Adapter

```
 WMS (servidor) <-- HTTPS, token por equipo --> gateway (en el almacén) <-- protocolo de planta --> equipo
                   contrato @almacen/device-contract                         adaptador por protocolo
```

(Oben: WMS-Server ⟷ HTTPS mit Token pro Gerät ⟷ Gateway im Lager ⟷ Werksprotokoll ⟷ Gerät; darunter der Vertrag @almacen/device-contract und ein Adapter pro Protokoll.)

- **Vertrag** (`apps/device-contract`): Ereignisse (was das Gerät dem
  WMS meldet) und Aufträge (was das WMS von ihm verlangt). Nur ihn kennt der Server.
- **Gateway** (`apps/gateway`): ein Prozess, der auf einem Rechner im
  Lager läuft, auf der Seite des Werksnetzes. Es ist die **einzige Brücke** zwischen Werksnetz
  und WMS. Gebaut wird es in einem anderen Branch dieser Welle.
- **Adapter**: einer pro offenem Protokoll, nicht pro Marke. Jeder implementiert
  `DeviceAdapter` (`start`, `send`, `stop`) und übersetzt. Fällt ein Adapter aus,
  fällt nur dieses Gerät aus, nicht das WMS.

Änderung am Vertrag (minimal und abwärtskompatibel): `robot_order` akzeptiert
`action: 'cancel'`, um einen laufenden Auftrag abzubrechen (in VDA 5050 ist das die
Sofortaktion `cancelOrder`). Alte Nachrichten bleiben gültig.

### 2. Roboter: VDA 5050 Version 2.x

VDA 5050 ist der offene Standard des Verbands der Automobilindustrie,
mit dem ein Leitsystem AGV/AMR jeder Marke per MQTT Aufträge schickt.
Wir nutzen ihn genau so, wie ihn Version 2.1 definiert:

| MQTT-Topic `uagv/v2/<fabricante>/<serie>/...` | Wer veröffentlicht | Verwendung hier |
|---|---|---|
| `order` | Gateway | `robot_order` → Knoten (gerade sequenceId) und Kanten (ungerade), alles `released`; die Aktion hängt am letzten Knoten: `pick`/`drop` (mit `stationType` und `loadType`), `startCharging` oder keine für `move`. |
| `instantActions` | Gateway | `robot_order` mit `cancel` → `cancelOrder`. |
| `state` | Roboter | → `robot_state`: `error` bei einem Fehler `FATAL` oder wenn die letzte Aktion `FAILED` ist; `arrived`, wenn `nodeStates` leer ist und die letzte Aktion `FINISHED` ist; sonst `charging`, `moving` oder `idle`. Wird nur gesendet, wenn sich etwas ändert. |
| `connection` (retained, QoS 1) | Roboter oder Broker (Last Will) | `CONNECTIONBROKEN` oder `OFFLINE` → `robot_state` `error`. |
| `visualization`, `factsheet` | Roboter | Werden noch nicht genutzt. |

Verbindungsverlust: Zusätzlich zum Topic `connection` erklärt ein Wächter einen
Roboter für verloren, der 65 s lang kein `state` veröffentlicht (der Standard verlangt mindestens alle 30 s), und
verliert das Gateway den Broker, meldet es für alle seine Roboter einen Fehler.

Zuweisung: Der Vertrag sagt nicht, welcher Roboter; der Adapter gibt den Auftrag dem ersten
Roboter, der online und frei ist. Für feinere Zuweisung (nach Zone, Akku, Entfernung) lässt sich
später ein optionales `robotId` in den Vertrag aufnehmen.

Gewählt wurde 2.x, weil der Plan dieser Welle sie verlangt hat und sie am längsten
auf dem Markt ist (seit 2022). Version 3.0 erschien 2025 (das offizielle Repository
ist schon bei 3.0.1); der Umstieg ist ein weiterer Adapter oder eine Versionsoption,
sobald ein echter Roboter sie verlangt.

**MassRobotics AMR Interoperability Standard.** Ein weiterer offener Standard, aber
nur für **Statusberichte** (`identityReport` und `statusReport` mit
`operationalState`: `navigating`, `idle`, `charging`, `offline`,
`manualOverride`, ...): Er dient dazu, Roboter mehrerer Marken auf einer gemeinsamen Karte
zu sehen, nicht dazu, ihnen Aufträge zu schicken. Er wurde nicht implementiert; falls nötig, ist er ein
Nur-Lese-Adapter, der `operationalState` auf `robot_state` abbildet
(`navigating` → `moving`, `idle` → `idle`, `charging` → `charging`,
`offline`/`disabled` → `error`).

### 3. Förderbänder und Sorter: SPS per OPC UA oder Modbus TCP

Das WMS steuert weder Motoren noch Sensoren; das ist Sache der SPS. Das WMS sagt nur: „Dieser
Karton geht auf Bahn X“, und die SPS bestätigt, was passiert ist. Um nicht von der
Marke abzuhängen, wurde ein Austausch über **Postfächer mit Sequenznummer** definiert, das
Handshake-Muster, das jeder SPS-Programmierer kennt:

- Anfrage (WMS → SPS): Ladungsträger, Bahn und `Seq`; die SPS kopiert `Seq` nach
  `AckSeq`, wenn sie die Anfrage annimmt.
- Bestätigung (SPS → WMS): Ladungsträger, Bahn, ok, Grund und `Seq`; das WMS
  schreibt `AckSeq`, wenn es sie liest, und bis dahin veröffentlicht die SPS keine weitere.
- Tunnelscanner (SPS → WMS): Daten und `Seq`/`AckSeq`, genau wie die Bestätigung.

So geht keine Bestätigung verloren oder wird doppelt verarbeitet, selbst wenn Gateway oder SPS
neu starten. Die Logik gibt es nur einmal (`PlcHandshake`); es ändern sich nur die Variablen:

- **OPC UA** (IEC 62541, `opcua-plc.ts`): benannte Variablen
  (`ns=2;s=WMS.Request.Seq`, konfigurierbar). Standardsicherheit
  `SignAndEncrypt` mit `Basic256Sha256` und Benutzer; `None` nur, wenn ausdrücklich
  verlangt. Der Client ist `node-opcua-client`, der nur geladen wird, wenn dieser
  Adapter genutzt wird (er ist groß; siehe „Pakete“).
- **Modbus TCP** (`modbus-plc.ts`): Holding Registers mit konfigurierbarer Belegung;
  Texte in ASCII mit 2 Zeichen pro Register, numerische Bahn mit Namenstabelle,
  Grund als Code. Der Modbus-Client (Funktionen 03, 06 und 16) ist direkt
  hier geschrieben, rund 100 Zeilen ohne Abhängigkeiten, nach der öffentlichen Spezifikation.

**PackML** (OPC 30050, ISA-TR88.00.02) standardisiert den Zustand einer Maschine
(Modi, Zustände wie Execute/Held/Aborted, PackTags für Befehl, Status und
Alarme). Das passt, um zu wissen, ob ein Band läuft oder steht, definiert aber kein
„diesen Karton ausschleusen“, deshalb wurde es für das Ausschleusen nicht genutzt. Bleibt als Verbesserung:
`Status.StateCurrent` eines PackML-Bands lesen und als Heartbeat melden.

### 4. Leuchtenmodule (Pick-/Put-to-Light)

Es gibt keinen offenen Standard: Jede Steuerung spricht ihr eigenes Textformat über TCP. Der
Adapter `light-modules.ts` wird mit **Vorlagen** konfiguriert (`on`, `off`,
`test`) und mit einem regulären Ausdruck für den Bestätigungsknopf (Gruppen `address`,
`qty`, `short`). Rahmen per Zeilenende oder STX/ETX. Die Werte werden bereinigt
(ohne Steuerzeichen und Trennzeichen), damit ein Text keine andere
Nachricht einschleusen kann. Bestätigt der Bediener weniger als verlangt, geht `light_ack` mit
`short: true` (Fehlmenge) raus.

### 5. Sprache

Auch zwischen WMS und Sprachserver gibt es keinen offenen Standard. Definiert wurde ein
einfaches Format mit einer JSON-Zeile pro Nachricht (`speak` → `confirm`/`error`/`heartbeat`),
dokumentiert im Handbuch, das sich mit einem kleinen Übersetzer vor jeden Sprachserver
setzen lässt. `expect` wird mitgeschickt, damit der Sprachserver die
Frage wiederholen kann, ohne zum WMS zu gehen; die endgültige Prüfung bleibt beim WMS.

### Pakete

- `mqtt` (MQTT.js, 5.16.1): ist schon im Gateway dieser Welle.
- `node-opcua-client`: **optional**, steht nicht im Lockfile; wird mit
  `import()` nur geladen, wenn `opcua-plc` verwendet wird. Installation mit
  `pnpm --filter @almacen/gateway add node-opcua-client`. Der OPC-UA-Simulator im
  Netz nutzt `node-opcua` (ebenfalls optional).
- Modbus, Leuchten und Sprache: nur `node:net`, keine Pakete.

## Was getestet wurde und was mit echten Geräten noch zu validieren ist

| Baustein | Getestet | Wie | Fehlt mit echten Geräten |
|---|---|---|---|
| VDA 5050 | simuliert | 10 Tests mit In-Memory-Broker und simuliertem Roboter; außerdem ein Lauf von Hand mit echtem MQTT-Broker (aedes) und demselben simulierten Roboter: Auftrag, Ankunft und Abbruch | Echter Roboter mit VDA 5050 2.x: Knotennamen und Karte, Parameter für `pick`/`drop`, die der Hersteller verlangt, Zeiten von `state`, Verhalten von `cancelOrder` mitten auf einer Kante, Broker mit TLS und Benutzer pro Roboter. |
| OPC UA | simuliert | 9 Tests mit In-Memory-Sitzung; außerdem ein Lauf von Hand mit einem echten OPC-UA-Server (node-opcua) und dem echten Client, Sicherheit `None` | Echte SPS (zum Beispiel eine S7-1500 oder eine TwinCAT-Steuerung mit OPC-UA-Server): Zertifikate und gegenseitiges Vertrauen, `SignAndEncrypt`, echte Datentypen des SPS-Programms, Zykluszeit. |
| Modbus TCP | simuliert | 9 Tests gegen einen echten Modbus-TCP-Server auf einem lokalen Port (Simulator) | Echte SPS mit Modbus TCP (zum Beispiel eine Modicon): Bytereihenfolge der Texte (`byteSwap`), Adressbasis 0 oder 1 laut Handbuch, Unit. |
| Leuchten | simuliert | 9 Tests gegen eine per TCP simulierte Leiste | Echte Steuerung: ihr Format in die Vorlagen übernehmen; Tastenzeiten; was mit zwei Aufträgen am selben Modul passiert. |
| Sprache | simuliert | 6 Tests gegen einen simulierten Sprachserver | Echter Sprachserver (Headset-Systeme mit Terminal am Gürtel): den Übersetzer von ihrem Format in unseres schreiben; Latenz pro Dialog. |

Was **nicht** gemessen wurde: End-to-End-Latenz mit echten Geräten und Last mit
Hunderten Kartons pro Minute auf einem Sorter.

## Sicherheit

- **Getrennte Netze.** SPS, Roboter und Steuerungen liegen im Werksnetz
  (OT), getrennt vom Büronetz und ohne Internetzugang (Zonenmodell nach
  NIST SP 800-82 r3 und IEC 62443). Das Gateway ist das **einzige** Gerät mit einem Bein auf
  jeder Seite: zum Werk hin spricht es die Geräteprotokolle; zum WMS hin nur
  ausgehendes HTTPS mit seinem Token. Das WMS öffnet nie Verbindungen ins Werksnetz.
- **Minimale Rechte in der SPS.** Das WMS schreibt nur die Anfrage-Postfächer und
  die `AckSeq`; Logik, Ausgänge und Modi der SPS fasst es nie an. Bei OPC UA darf der
  Benutzer des Gateways nur auf diese Variablen Schreibrechte haben. Bei
  Modbus gibt es keine Berechtigungen: In der SPS den beschreibbaren Registerbereich begrenzen und,
  falls die SPS es unterstützt, Modbus/TCP Security verwenden (TLS, Port 802).
- **Zugangsdaten pro Gerät.** Jeder Roboter, jede SPS und jede Steuerung mit eigenem
  Benutzer, wo das Protokoll es zulässt (MQTT-Benutzer pro Roboter, OPC-UA-Benutzer
  pro Gateway). Passwörter stehen nicht in der Konfiguration: Genannt wird die
  Umgebungsvariable, die sie enthält (`passwordEnv`). Jedes Gerät wird im
  WMS mit seinem Token registriert (gespeichert wird nur der Hash).
- **Unverschlüsselte Protokolle.** Modbus TCP und die Textprotokolle für Leuchten und Sprache
  laufen im Klartext: Sie müssen im Werksnetz bleiben. MQTT und OPC UA müssen
  in Produktion TLS / `SignAndEncrypt` nutzen.
- **Nicht vertrauenswürdige Eingaben.** Alles, was vom Gerät kommt, wird gegen den
  Vertrag (zod) geprüft und auf die Längen des Vertrags gekürzt; kaputte Nachrichten werden
  ignoriert. Die Vorlagen bereinigen Trennzeichen, um das Einschleusen von Nachrichten zu verhindern.
- **Nachverfolgbarkeit.** Jeder Auftrag und jedes Ereignis trägt eine eindeutige ID und wird auf dem
  Server protokolliert (wer, was, wann, Ergebnis), wie es der Vertrag verlangt.

## Konsequenzen

- Einen Roboter, Sorter, eine Leuchtenleiste oder ein Sprachsystem hinzuzufügen ist Konfiguration, kein
  Code, solange es eines dieser Protokolle spricht.
- Eine Marke mit eigenem Protokoll braucht einen neuen Adapter (oder einen Übersetzer
  vor den generischen Adaptern für Leuchten und Sprache); der Kern ändert sich nicht.
- Bevor man ein konkretes Gerät „kompatibel“ nennt, muss der Test aus
  der Tabelle oben mit dem echten Gerät gemacht werden. Bis dahin markiert die
  Abdeckungsmatrix es als „simuliert“.

## Quellen

- VDA 5050 Version 2.1.0 (offizielles PDF des VDA): https://vda.de/dam/jcr:f0c9c019-1506-4dee-998a-e92723fbf025/VDA5050-V2p1p0.pdf — Topics (6.3), Publisher und QoS (6.5), `connection` retained, `cancelOrder`, Aktionen `pick`/`drop`/`startCharging`, `state` mindestens alle 30 s.
- Offizielles Repository von VDA 5050 (veröffentlichte Versionen und JSON-Schemas): https://github.com/VDA5050/VDA5050
- MassRobotics AMR Interoperability Standard (JSON-Schema): https://github.com/MassRobotics-AMR/AMR_Interop_Standard und Ankündigung: https://www.massrobotics.org/autonomous-mobile-robot-standards-published-by-massrobotics/
- OPC UA, Referenzspezifikationen der OPC Foundation: https://reference.opcfoundation.org/
- OPC 30050 PackML: https://reference.opcfoundation.org/PackML und Zusammenfassung unter https://reference.opcfoundation.org/specs/OPC-30050/4.2
- Modbus-Spezifikationen (Application Protocol V1.1b3, Messaging Implementation Guide, Modbus Security Protocol): https://modbus.org/modbus-specifications
- NIST SP 800-82 Rev. 3, Guide to Operational Technology (OT) Security: https://csrc.nist.gov/pubs/sp/800/82/r3/final
