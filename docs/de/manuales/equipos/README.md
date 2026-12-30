<!-- fuente: docs/manuales/equipos/README.md 69615c6958ef -->
# Handbuch Geräte: Gateway und SDK

[Español](../../../manuales/equipos/README.md) · [English](../../../en/manuales/equipos/README.md) · [简体中文](../../../zh-CN/manuales/equipos/README.md) · [日本語](../../../ja/manuales/equipos/README.md) · [Português](../../../pt-BR/manuales/equipos/README.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** technisches Handbuch zu den Geräten: wie das Gateway funktioniert, wie du es als Dienst installierst, seine Konfigurationsdatei, jeder Adapter, Simulatoren, das SDK, das Format auf der Leitung und wie du einen Adapter hinzufügst.
- **Code:** `apps/gateway`, `apps/device-sdk` und `apps/device-contract` (jeweils mit eigenem README).
- **Direkt zu:** [1. So funktioniert es](#1-so-funktioniert-es) · [2. Schritt für Schritt](#2-schritt-für-schritt) · [5. Adapter](#5-adapter) · [8. Simulatoren](#8-ohne-hardware-testen-simulatoren) · [9. SDK](#9-sdk-dein-eigenes-gerät-verbinden) · [11. Einen Adapter hinzufügen](#11-einen-adapter-hinzufügen) · [13. Getestet und simuliert](#13-was-getestet-und-was-simuliert-ist)

Für die Technik, die Etikettendrucker, Scanner, Waagen, RFID-Leser,
Förderbänder und andere Geräte mit almacen-abierto verbindet. Wenn du nicht
aus der Technik kommst, fang mit dem Geräte-Assistenten der Web-App an:
Er führt dich durch die Registrierung des Geräts und gibt dir sein Token;
dieses Handbuch ist für den Schritt, das Gateway auf dem Computer im Lager zu
installieren.

Inhalt:

1. [So funktioniert es](#1-so-funktioniert-es)
2. [Schritt für Schritt](#2-schritt-für-schritt)
3. [Das Gateway als Dienst installieren (Linux und Windows)](#3-das-gateway-als-dienst-installieren)
4. [Konfigurationsdatei](#4-konfigurationsdatei)
5. [Adapter](#5-adapter)
6. [Mit --check prüfen](#6-mit---check-prüfen)
7. [Registrierung, Warteschlange ohne Netz und Befehle](#7-registrierung-warteschlange-ohne-netz-und-befehle)
8. [Ohne Hardware testen: Simulatoren](#8-ohne-hardware-testen-simulatoren)
9. [SDK: dein eigenes Gerät verbinden](#9-sdk-dein-eigenes-gerät-verbinden)
10. [Format auf der Leitung (curl, Python, jede Sprache)](#10-format-auf-der-leitung)
11. [Einen Adapter hinzufügen](#11-einen-adapter-hinzufügen)
12. [Sicherheit](#12-sicherheit)
13. [Was getestet und was simuliert ist](#13-was-getestet-und-was-simuliert-ist)

---

## 1. So funktioniert es

Das WMS spricht nie das Protokoll jedes einzelnen Geräts. Es spricht einen
einzigen **Vertrag** (`apps/device-contract/src/index.ts`): Die Geräte senden
**Ereignisse** (einen Scan, ein Gewicht, RFID-Lesungen …) und empfangen
**Befehle** (drucken, tarieren, ausschleusen, Licht einschalten …). Das
**Gateway** ist ein kleines Programm, das auf einem Computer im Lager läuft und
zwischen diesem Vertrag und jedem Gerät übersetzt.

```mermaid
flowchart LR
  subgraph Lager
    IMP[Zebra-Drucker<br/>TCP 9100]
    BAS[Waage<br/>seriell/USB]
    ESC[Stationärer Scanner<br/>TCP]
    RFID[RFID-Leser<br/>TCP/HTTP]
    MQ[MQTT-Gerät]
    GW[Gateway<br/>apps/gateway]
    COLA[(Warteschlange auf Platte)]
  end
  WMS[WMS-Server]
  IMP <--> GW
  BAS --> GW
  ESC --> GW
  RFID --> GW
  MQ <--> GW
  GW --- COLA
  GW -- "POST Ereignisse" --> WMS
  WMS -- "GET Befehle (Long Polling)" --> GW
  GW -- "ack ok / Grund" --> WMS
```

- Jedes Gerät hat sein eigenes **Token** (das WMS zeigt es beim Registrieren
  nur einmal an und speichert nur seinen Fingerabdruck). Das Gateway nutzt das
  Token jedes Geräts, so lässt sich jedes Ereignis und jeder Befehl auf dieses
  Gerät zurückführen.
- Das Gateway **braucht keine nach außen offenen Ports**: Es ruft immer
  selbst den Server an (Befehle kommen per „Long Polling“: Es fragt, und der
  Server antwortet, sobald ein Befehl da ist, oder nach 25 s, wenn keiner da
  ist).
- Fällt das Netz aus, werden die Ereignisse auf der Platte gespeichert und
  nach der Rückkehr gesendet, der Reihe nach und ohne Duplikate.

Gateway oder SDK?

| Fall | Nimm |
|---|---|
| Gängige Geräte (Drucker, Scanner, Waage, RFID, MQTT, Webhook) | Das **Gateway**, nur mit Konfiguration |
| Scanner, der am Handscanner oder PC wie eine Tastatur schreibt | Nichts: Die Web-App liest ihn schon |
| Dein eigenes Programm oder ein Gerät mit eigener API | Das **SDK** (Node) oder direkt HTTP (curl, Python …) |
| Roboter, SPS von Förderbändern und Sortern, Lichter, Sprache | Gateway-Adapter für diese Geräte (dieselbe Adapter-Registry) |

## 2. Schritt für Schritt

```mermaid
flowchart TD
  A(["Gerät im WMS registrieren"]) --> B["Token kopieren: wird nur einmal angezeigt"]
  B --> C["Gateway auf einem PC installieren,<br/>der das Gerät erreicht"]
  C --> D["gateway.yaml: Block aus dem<br/>Assistenten oder dem Beispiel"]
  D --> E["Tokens in Umgebungsvariablen"]
  E --> F["--check"]
  F --> G{"Alles OK?"}
  G -->|Token fehlt oder 401| H["Token neu kopieren oder rotieren"]
  G -->|Gerät antwortet nicht| I["IP, Port, Kabel oder Rechte<br/>am Port: Tabelle in Abschnitt 6"]
  H --> F
  I --> F
  G -->|ja| J["Dienst starten"]
  J --> K(["Testbefehl aus dem WMS"])
```

1. **Registriere das Gerät** im WMS (Administration → Geräte oder der
   Assistent). Notier dir den **Code** (zum Beispiel `BASC-RECIBO-1`) und
   kopier das **Token**.
2. **Installiere das Gateway** auf einem Computer im Lager, der das Gerät im
   Netz erreicht oder an den das USB-/serielle Kabel angeschlossen ist
   ([Abschnitt 3](#3-das-gateway-als-dienst-installieren)).
3. **Schreib die Konfiguration**: Der Assistent im Web (Schritt 4) gibt dir
   schon den Block für `gateway.yaml` dieses Geräts, mit seinem `codigo`,
   seinem `token_env` und seinem Adapter
   ([Ein Gerät verbinden](conectar-un-equipo.md#5-schritt-4-registrieren-und-das-token-speichern)).
   Für mehrere Geräte oder fortgeschrittene Fälle kopierst du
   `apps/gateway/examples/gateway.ejemplo.yaml`, lässt nur deine Geräte drin
   und änderst IP, Ports und Codes ([Abschnitt 4](#4-konfigurationsdatei)).
4. **Leg die Tokens** in Umgebungsvariablen ab (nie in die Datei).
5. **Prüfe**: `--check` sagt Gerät für Gerät, was in Ordnung ist und was
   nicht ([Abschnitt 6](#6-mit---check-prüfen)).
6. **Starte den Dienst** und schick einen Testbefehl aus dem WMS.

## 3. Das Gateway als Dienst installieren

```mermaid
flowchart LR
  A(["Node 22 und pnpm"]) --> B["pnpm install nur für das Gateway"]
  B --> C["--adaptadores und --check von Hand"]
  C --> D{"Linux oder Windows?"}
  D -->|Linux| E["systemd-Dienst mit eigenem<br/>Benutzer und tokens.env"]
  D -->|Windows| F["WinSW oder geplante Aufgabe"]
  E --> G(["Startet von selbst und neu, wenn er abstürzt"])
  F --> G
  B -.->|kein Binary für serialport| H["Die anderen Adapter funktionieren;<br/>--check meldet es"]
```

Voraussetzungen: Node 22 oder neuer, pnpm 10 (kommt mit Node:
`corepack enable`) und eine Kopie des Repositorys. Das Gateway läuft mit
`tsx` (Kompilieren ist nicht nötig).

```bash
# Nur das Gateway und was es braucht installieren
cd /opt/almacen-abierto
pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."

# Von Hand testen
cd apps/gateway
node --import tsx src/cli.ts --adaptadores
node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml --check
```

> `--import tsx` wird vom aktuellen Ordner aus aufgelöst: Führe es immer aus
> `apps/gateway` aus (in den Diensten ist das das `WorkingDirectory`).

Die seriellen Ports nutzen das Paket `serialport`, das vorkompilierte Binaries
für Linux, Windows und macOS (x64 und arm64) mitbringt. Gibt es für deinen
Rechner kein Binary, funktionieren die übrigen Adapter weiter, und `--check`
meldet es.

### Linux (systemd)

```bash
sudo useradd --system --home /var/lib/almacen-gateway --shell /usr/sbin/nologin almacen-gw
sudo usermod -aG dialout almacen-gw         # um /dev/ttyUSB* und /dev/ttyACM* zu lesen
sudo mkdir -p /etc/almacen-gateway
sudo cp apps/gateway/examples/gateway.ejemplo.yaml /etc/almacen-gateway/gateway.yaml
sudo nano /etc/almacen-gateway/gateway.yaml  # cola.carpeta: /var/lib/almacen-gateway/cola

# Tokens: eine Datei, die nur root liest (systemd gibt sie an den Dienst weiter)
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
# Härtung: Der Dienst darf nur in seinen Statusordner schreiben.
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
journalctl -u almacen-gateway -f            # das Protokoll live ansehen
```

### Windows

1. Installiere Node 22 (offizielles Installationsprogramm von nodejs.org) und
   führe in einem Terminal als Administrator `corepack enable` aus.
2. Kopier das Repository nach `C:\almacen-abierto` und führe
   `pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."` aus.
3. Leg `C:\almacen-gateway\gateway.yaml` an und trag bei `cola.carpeta`
   `C:\almacen-gateway\cola` ein. Für die Tokens nimm `token_archivo` (eine
   Datei pro Gerät in `C:\almacen-gateway\tokens\`, mit Rechten nur für das
   Dienstkonto) oder Systemumgebungsvariablen.
4. Testen: `cd C:\almacen-abierto\apps\gateway` und
   `node --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml --check`.

**Als Dienst mit WinSW** (ein freies Programm, das jede ausführbare Datei als
Windows-Dienst verpackt): Lade `WinSW-x64.exe` von seiner offiziellen
GitHub-Seite herunter, benenne es in `almacen-gateway.exe` in
`C:\almacen-gateway\` um und leg daneben `almacen-gateway.xml` an:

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

Danach `almacen-gateway.exe install` und `almacen-gateway.exe start`. Das
Protokoll liegt in `C:\almacen-gateway\almacen-gateway.out.log`.

**Ohne weitere Installation** (Aufgabenplanung): Leg
`C:\almacen-gateway\gateway.cmd` an:

```bat
@echo off
cd /d C:\almacen-abierto\apps\gateway
"C:\Program Files\nodejs\node.exe" --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml >> C:\almacen-gateway\gateway.log 2>&1
```

und registriere es, damit es mit Windows startet:
`schtasks /Create /TN "almacen-gateway" /SC ONSTART /RU SYSTEM /TR "C:\almacen-gateway\gateway.cmd"`.
(Es startet nicht von selbst neu, wenn es abstürzt; WinSW schon.)

Unter Windows heißen die seriellen Ports `COM3`, `COM4` … (Geräte-Manager →
Anschlüsse (COM & LPT)).

## 4. Konfigurationsdatei

YAML oder JSON. Vollständiges, kommentiertes Beispiel:
[`apps/gateway/examples/gateway.ejemplo.yaml`](../../../../apps/gateway/examples/gateway.ejemplo.yaml).

| Schlüssel | Wofür | Standard |
|---|---|---|
| `servidor.url` | Adresse des WMS. Muss `https://` sein, außer bei `localhost` oder `permitir_http_sin_cifrar: true` | — |
| `servidor.espera_ordenes_s` | Long Polling beim Abholen von Befehlen (1 bis 25 s) | 25 |
| `cola.carpeta` | Wo Ereignisse ohne Netz und das Befehlsprotokoll gespeichert werden | `./cola-equipos` (relativ zur Datei) |
| `registro.nivel` | `debug`, `info`, `warn`, `error` | `info` |
| `registro.archivo` | Das Protokoll zusätzlich zum Bildschirm in eine Datei schreiben | — |
| `latido_s` | Wie oft jedes Gerät „ich lebe noch“ meldet | 60 |
| `tiempo_orden_ms` | Höchstzeit, die ein Gerät zum Ausführen eines Befehls hat | 15000 |
| `equipos[]` | Ein Block pro Gerät (unten) | — |

Pro Gerät:

| Schlüssel | Wofür |
|---|---|
| `codigo` | Der Code, mit dem es im WMS registriert wurde |
| `nombre` | Optional, nur für das Protokoll |
| `token_env` | Umgebungsvariable mit dem Token (empfohlen) |
| `token_archivo` | Oder eine Datei, die nur das Token enthält |
| `adaptador` | Name des Adapters ([Abschnitt 5](#5-adapter)) |
| `opciones` | Die des Adapters |
| `activo` | `false`, um es abzuschalten, ohne es zu löschen |

Die Fehler werden auf Spanisch mit dem genauen Pfad erklärt, zum Beispiel:

```
La configuración tiene 2 problema(s):
  - equipos[1].opciones.host: Entrada inválida: se esperaba texto, recibido indefinido
  - equipos[2].codigo: "BASC-01" está repetido.
```

(Auf Deutsch: Die Konfiguration hat 2 Probleme: Beim ersten Gerät fehlt host, wo ein Text erwartet wurde, und der Code „BASC-01“ kommt doppelt vor.)

Schreibt jemand `token:` in die Datei, **startet das Gateway nicht** und
verlangt, es in eine Umgebungsvariable zu verschieben.

## 5. Adapter

`node --import tsx src/cli.ts --adaptadores` listet sie auf. Alle nehmen den
Befehl `test` (Verbindungstest) an und lehnen Befehle, die nicht zu ihnen
passen, mit Grund ab (zum Beispiel `tare` an einen Drucker).

### zpl-tcp: Etikettendrucker im Netz

Zebra und ZPL-kompatible Drucker, Port 9100. Jedes Etikett öffnet eine
Verbindung, sendet das ZPL und schließt sie. Für den Status nutzt er `~HS`
(Papier, Druckkopf, Farbband, Pause).

| Option | Standard | Hinweis |
|---|---|---|
| `host` | — | IP des Druckers (am besten fest) |
| `puerto` | 9100 | |
| `tiempo_ms` | 5000 | |
| `estado_antes_de_imprimir` | false | `true` prüft vor jedem Etikett Papier und Druckkopf (ein paar ms mehr) |

Befehle: `print` mit `language: zpl` (unverändert) oder `text` (es wird ein
einfaches Etikett erzeugt); `pdf` wird abgelehnt (PDF-Etiketten kommen aus dem
Browser). `copies` schickt das Etikett mehrmals. `test` antwortet bei einem
Problem mit „keine Etiketten“, „Druckkopf offen“ usw.

### scanner-serial: Scanner über seriellen Port oder USB-COM

Für Scanner im RS-232- oder USB-COM-Modus (CDC). Jeder Code, der mit dem
Suffix endet, wird als Ereignis `scan` gesendet.

| Option | Standard | Hinweis |
|---|---|---|
| `ruta` | — | `/dev/ttyACM0`, `/dev/ttyUSB0`, `COM3` oder `tcp://IP:PUERTO` für Seriell-Netzwerk-Wandler |
| `baudios`, `bits_datos`, `paridad`, `bits_parada` | 9600, 8, none, 1 | Die aus dem Handbuch des Scanners |
| `sufijo` | `auto` | `auto` (CR oder LF), `CR`, `LF`, `CRLF`, `TAB`, `ETX`, `ninguno` (trennt nach Pause) oder der genaue Text |
| `quitar_prefijo` | — | Text, den der Scanner voranstellt und der entfernt werden muss |
| `longitud_minima` | 1 | Kürzere Lesungen werden ignoriert |
| `prefijo_aim` | false | Wenn der Scanner `]E0`, `]C1` … schickt: wird für die Symbologie genutzt |

Wird das Kabel getrennt, versucht er es selbst mit wachsender Wartezeit
erneut.

### scale-serial: Waage über seriellen Port

Dauerbetrieb (die Waage schickt mehrere Messwerte pro Sekunde) oder auf
Anfrage (das Gateway schickt `pedir_peso`). Das Gewicht kommt beim WMS immer
in Gramm an.

| Option | Standard | Hinweis |
|---|---|---|
| `ruta`, `baudios` … | | Wie beim Scanner |
| `formato` | `auto` | `auto` versteht `ST,GS,+  1.250kg`, `2,5 lb`, `W: 12.0` … |
| `expresion` | — | Mit `formato: regex`: Gruppen `(?<peso>…)`, optional `(?<unidad>…)` und `(?<estado>…)` |
| `unidad_por_defecto` | `kg` | Wenn die Waage keine Einheit schickt (`g`, `kg`, `lb`, `oz`) |
| `marcas_estable` / `marcas_inestable` | `[ST]` / `[US, MO, M, ?]` | Wörter, die Stabilität kennzeichnen |
| `lecturas_iguales_para_estable` | 3 | Wenn die Waage es nicht kennzeichnet: stabil nach N gleichen Messwerten |
| `cambio_minimo_g` | 5 | Kleinere Änderungen werden nicht gesendet |
| `intervalo_minimo_ms` | 500 | Mindestabstand zwischen instabilen Gewichten |
| `pedir_peso` / `pedir_cada_ms` | — / 500 | Für Waagen auf Anfrage (zum Beispiel `W` oder `P`) |
| `comando_tara` | `T` | Was mit dem Befehl `tare` gesendet wird |
| `fin_de_comando` | `CRLF` | Abschluss der Befehle |

Damit das WMS nicht überlastet wird, wird nur dann ein Ereignis gesendet, wenn
sich das Gewicht deutlich genug ändert oder von instabil auf stabil wechselt.
Ein negatives Gewicht (nach dem Tarieren) wird nicht gesendet.

### scanner-tcp: stationärer Scanner oder Tunnel über TCP

| Option | Hinweis |
|---|---|
| `modo: cliente` + `host` + `puerto` | Das Gateway verbindet sich mit dem Scanner (am häufigsten bei Kameras und Tunneln) |
| `modo: servidor` + `puerto` (+ `host`, `ips_permitidas`) | Der Scanner verbindet sich mit dem Gateway |
| `sufijo`, `quitar_prefijo`, `longitud_minima`, `prefijo_aim` | Wie bei scanner-serial |

Im Servermodus trägst du in `ips_permitidas` die IP des Scanners ein.

### rfid-tcp: RFID-Leser über TCP oder HTTP

| Option | Standard | Hinweis |
|---|---|---|
| `modo` | — | `cliente` (das Gateway verbindet sich), `servidor` (der Leser verbindet sich) oder `http` (der Leser macht POST) |
| `formato` | `lineas` | `lineas`: `EPC`, `EPC,antena` oder `EPC;antena;rssi`. `json`: `{ "epcs": [...], "antenna": 1 }`, Liste von `{ "epc" | "idHex", "antenna" }` oder `{ "data": { "idHex", "antenna" } }` |
| `agrupar_ms` | 300 | Fasst Lesungen zusammen und schickt ein Ereignis pro Antenne |
| `ignorar_repetidos_ms` | 2000 | Ein Tag wird vor Ablauf dieser Zeit nicht wiederholt |
| `solo_hex` | true | Verwirft Lesungen, die nicht hexadezimal sind |
| `ruta`, `secreto_env` | `/rfid`, — | Nur im Modus `http`. Mit Geheimnis schickt der Leser `Authorization: Bearer <secreto>` |

**LLRP** (das binäre Standardprotokoll für Leser, Port 5084) kommt später:
Fast alle stationären Leser können über ihre Konfiguration ohne LLRP per TCP
oder HTTP senden. Spricht dein Leser nur LLRP, nimm das SDK mit einer
LLRP-Bibliothek oder eine Middleware des Herstellers, die per HTTP weiterleitet.

### mqtt-generic: Gerät, das MQTT spricht

| Option | Hinweis |
|---|---|
| `url` | `mqtt://`, `mqtts://`, `ws://` oder `wss://` |
| `usuario`, `contrasena_env`, `client_id`, `ca_archivo` | Das Passwort kommt in eine Umgebungsvariable |
| `escuchar[]` | `tema` (akzeptiert `+`, `#` und `{equipo}`), `tipo` (Ereignistyp), `formato` (`json` oder `texto`), `campos` (Zuordnung Feld → Pfad im JSON, zum Beispiel `grams: lectura.peso_g`), `unidad` (für Gewichte als Text) |
| `ordenes.tema` | Wohin jeder Befehl veröffentlicht wird (`{equipo}`, `{tipo}`); die Nachricht ist das JSON des Befehls |
| `ordenes.qos` | 0, 1 oder 2 (standardmäßig 1) |
| `ordenes.esperar_resultado` | `tema` und `tiempo_ms`: Das Gerät antwortet `{ "id": "<id de la orden>", "ok": true }` oder `{ "ok": false, "reason": "…" }`. Ohne das gilt der Befehl mit dem Veröffentlichen als erledigt |

Im Textformat werden `scan` (der Text ist der Code), `weight` (eine Zahl),
`rfid_read` (EPCs durch Leerzeichen oder Komma getrennt) und `heartbeat`
verstanden. Die anderen Typen verlangen JSON.

### http-webhook: Gerät mit HTTP-API

| Option | Hinweis |
|---|---|
| `escuchar.puerto`, `ruta` (`/evento`), `host` (`0.0.0.0`) | Das Gerät macht einen POST mit einem Ereignis, einer Liste oder `{ "events": [...] }`. ID, Uhrzeit und Code werden automatisch ergänzt |
| `escuchar.secreto_env` | Pflicht, wenn im Netz gelauscht wird; das Gerät schickt `Authorization: Bearer <secreto>` |
| `escuchar.ips_permitidas` | Optional |
| `enviar.url` | Jeder Befehl wird per POST gesendet (JSON des Vertrags). 2xx = erledigt; `{ "ok": false, "reason": "…" }` = abgelehnt |
| `enviar.secreto_env`, `tiempo_ms` | Optional: geht als `Authorization: Bearer` mit |

Enthält ein Stapel ein fehlerhaftes Ereignis, wird der ganze Stapel mit 400
und dem Grund abgelehnt.

## 6. Mit --check prüfen

```mermaid
flowchart TD
  A(["--check"]) --> B{"Lässt sich in die Warteschlange schreiben?"}
  B -->|nein| X1["FEHLER: Rechte am Ordner"]
  B -->|ja| C["Für jedes Gerät"]
  C --> D{"Gibt es die Variable mit dem Token?"}
  D -->|nein| X2["FEHLER: Token eintragen"]
  D -->|ja| E{"Akzeptiert der Server das Token?"}
  E -->|401, 403 oder 404| X3["FEHLER: Token, Gerät<br/>archiviert oder URL"]
  E -->|ja| F{"Antwortet das Gerät?"}
  F -->|nein| X4["FEHLER: Netz, Port oder<br/>Grund des Geräts"]
  F -->|ja| G(["OK; führt keine Befehle aus und druckt nicht"])
```

```bash
node --import tsx src/cli.ts --config gateway.yaml --check
# oder aus dem Hauptordner des Repositorys:
pnpm --filter @almacen/gateway check -- --config /ruta/gateway.yaml
```

Prüft für jedes Gerät, ob das Token existiert, ob der Server es akzeptiert
(es schickt nur einen als Test markierten Herzschlag) und ob das Gerät
antwortet (der Drucker seinen Status, die Waage ein Gewicht, der MQTT-Broker
den Benutzer …). **Es führt keine Befehle aus und druckt nicht.** Endet mit
Code 0, wenn alles in Ordnung ist, und mit 1, wenn etwas fehlschlägt.

```
[OK]    cola: se puede escribir en /var/lib/almacen-gateway/cola
[OK]    IMP-ANDEN-1 token: variable ALMACEN_TOKEN_IMP_ANDEN_1
[OK]    IMP-ANDEN-1 servidor: contesta y acepta el token
[FALLA] IMP-ANDEN-1 equipo: la impresora 192.168.1.50:9100 contesta, pero: La impresora está sin etiquetas, cabezal abierto.
[FALLA] BASC-RECIBO-1 equipo: Sin permiso para abrir el puerto /dev/ttyUSB0. En Linux agrega el usuario del gateway al grupo "dialout"...
```

(Die Ausgabe ist auf Spanisch: [OK] heißt in Ordnung, [FALLA] heißt Fehler; hier hat der Drucker keine Etiketten mehr und einen offenen Druckkopf, und das Gateway darf den Port der Waage nicht öffnen.)

| Meldung (Ausgabe auf Spanisch) | Was zu tun ist |
|---|---|
| „Falta la variable de entorno …“ (Umgebungsvariable fehlt) | Trag das Token in diese Variable ein (oder in die `tokens.env` des Dienstes) |
| „El servidor no reconoce el token (401)“ (Server kennt das Token nicht) | Kopier das Token neu; ist es verloren, erzeuge im WMS ein neues |
| „El servidor rechazó al equipo (403)“ (Server hat das Gerät abgelehnt) | Das Gerät ist deaktiviert, oder der Code passt nicht zum Token |
| „El servidor no tiene esa ruta (404)“ (Server kennt die Route nicht) | Prüfe `servidor.url` und ob das WMS das Gerätemodul hat |
| „…certificado…“ (NODE_EXTRA_CA_CERTS) | Server mit eigenem Zertifikat: `NODE_EXTRA_CA_CERTS=/ruta/ca.pem` |
| „…rechazó la conexión“ (Verbindung abgelehnt) | Gerät ausgeschaltet, andere IP oder anderer Port |
| „…no contestó a tiempo“ (keine Antwort in der Zeit) | Anderes Netz, Firewall oder Kabel |
| „No existe el puerto …“ (Port existiert nicht) | USB-Kabel, Name des Ports (`ls /dev/tty*`, Geräte-Manager) |
| „Sin permiso para abrir …“ (keine Berechtigung zum Öffnen) | Linux: Gruppe `dialout` und Sitzung/Dienst neu starten |
| „…ocupado por otro programa“ (von einem anderen Programm belegt) | Schließ das andere Programm (anderes Gateway, Software des Herstellers) |
| „La báscula manda datos, pero no se entiende el peso“ (Waage sendet, Gewicht unverständlich) | Prüfe `baudios`, `formato` oder `expresion` |
| „…rechazó el usuario o la contraseña“ (Benutzer oder Passwort abgelehnt) | Benutzer und Passwort des MQTT-Brokers |

## 7. Registrierung, Warteschlange ohne Netz und Befehle

```mermaid
flowchart TD
  A(["Ereignis des Geräts"]) --> B[("Warteschlange auf Platte<br/>EQUIPO.jsonl")]
  B --> C{"Gibt es Netz zum WMS?"}
  C -->|nein| D["Neuer Versuch nach 1 s, 2 s, 4 s …<br/>bis 60 s"]
  D --> C
  C -->|ja| E["Sendet der Reihe nach, Stapel zu 500"]
  E --> F{"Antwort pro Ereignis"}
  F -->|ok oder duplicate| G(["Wird aus der Warteschlange entfernt"])
  F -->|400: fehlerhafte Daten| H(["Abgelegt in rechazados.jsonl"])
  O(["Befehl des WMS"]) --> P{"Steht er schon in ordenes.json?"}
  P -->|schon erledigt| Q(["Wird nur erneut bestätigt"])
  P -->|durch Neustart halb erledigt| R(["Wird abgelehnt: prüfe das Gerät,<br/>bevor du ihn wiederholst"])
  P -->|neu| S["Wird ausgeführt"]
  S --> T(["ack ok oder Grund"])
```

**Protokoll.** Eine Zeile pro Vorgang, mit Ortszeit, Stufe und Gerät:

```
2026-12-23 10:15:02 INFO  [BASC-RECIBO-1] Conectado con el puerto /dev/ttyUSB0.
2026-12-23 10:15:40 AVISO [IMP-ANDEN-1] No se pudo hablar con el servidor: el servidor rechazó la conexión. Los eventos se guardan en disco y se mandarán al volver la conexión.
2026-12-23 10:17:03 INFO  [IMP-ANDEN-1] Conexión con el servidor recuperada. Enviando 12 evento(s) guardados.
2026-12-23 10:17:04 INFO  [IMP-ANDEN-1] Orden print hecha (31 ms).
```

(Das Protokoll ist auf Spanisch: Die Waage hat sich verbunden, der Server hat die Verbindung abgelehnt und die Ereignisse blieben auf der Platte, die Verbindung kam zurück und 12 Ereignisse wurden gesendet, und der Befehl print wurde ausgeführt.)

Ein wiederholter Fehler wird einmal geschrieben, nicht jede Sekunde. Tokens
und Passwörter werden nie geschrieben. Mit `registro.nivel: debug` siehst du
jede Lesung.

**Warteschlange ohne Netz.** Jedes Ereignis wird vor dem Senden in
`cola.carpeta/<EQUIPO>.jsonl` geschrieben. Ohne Netz wird mit wachsender
Wartezeit erneut versucht (1 s, 2 s, 4 s … bis 60 s), und sobald es zurück
ist, wird alles der Reihe nach in Stapeln von bis zu 500 gesendet. Es gibt
keine Duplikate: Jedes Ereignis hat eine eindeutige ID, und der Server
ignoriert wiederholte IDs. Startet das Gateway neu, wird Offenes beim Start
gesendet. Herzschläge werden nicht gespeichert (nur der neueste zählt).

Lehnt der Server ein Ereignis wegen seiner Daten ab (400), wird es mit dem
Grund in `<EQUIPO>.rechazados.jsonl` abgelegt, damit es die anderen nicht
aufhält.

**Befehle.** Sie werden einzeln nacheinander ausgeführt und immer bestätigt:
`ok` oder der Grund (zum Beispiel „La impresora está sin etiquetas.“, also:
Der Drucker hat keine Etiketten mehr). Das Protokoll
`<EQUIPO>.ordenes.json` verhindert zwei Probleme:

- Ist die Bestätigung nicht beim Server angekommen, wird sie erneut gesendet,
  bevor weitere Befehle abgeholt werden; schickt der Server den Befehl
  nochmals, **wird er nicht noch einmal ausgeführt**, sondern nur erneut
  bestätigt.
- Wurde das Gateway mitten in einem Befehl ausgeschaltet, **wiederholt es ihn
  nach dem Neustart nicht blind** (druckt oder schleust nicht doppelt aus): Es
  lehnt ihn ab mit „el gateway se reinició mientras ejecutaba esta orden;
  revisa el equipo antes de repetirla“ (das Gateway wurde während dieses
  Befehls neu gestartet; prüfe das Gerät, bevor du ihn wiederholst).

## 8. Ohne Hardware testen: Simulatoren

```mermaid
flowchart LR
  A(["pnpm simular"]) --> B["Simulierte Drucker, Waage, Scanner,<br/>RFID, MQTT und Webhook"]
  B --> C{"Gegen welchen Server?"}
  C -->|ohne Option| D["Falscher Server im Speicher"]
  C -->|--servidor| E["Lokales WMS mit den sieben<br/>registrierten Geräten"]
  D --> F(["Zusammenfassung am Ende"])
  E --> F
```

```bash
pnpm --filter @almacen/gateway simular                  # mit falschem Server im Speicher
pnpm --filter @almacen/gateway simular -- --segundos 30 # endet von selbst
pnpm --filter @almacen/gateway simular -- --servidor http://127.0.0.1:3000   # gegen das lokale WMS
```

Startet einen Drucker (antwortet auf `~HS` und speichert jedes Etikett in
`etiquetas-simuladas/`), eine Waage, zwei Scanner, einen RFID-Leser, einen
MQTT-Broker im Speicher und ein Webhook-Gerät, dazu das Gateway mit sieben
Geräten (`SIM-IMP-01`, `SIM-BASC-01`, `SIM-ESC-01`, `SIM-ESC-02`,
`SIM-RFID-01`, `SIM-MQTT-01`, `SIM-WEB-01`). Alle 2 Sekunden passiert etwas
(Scans, Gewichte, RFID-Tags, MQTT-Nachrichten), und der falsche Server schickt
Befehle zum Drucken, Tarieren und Ausschleusen. Am Ende zeigt er eine
Zusammenfassung. Gegen das echte WMS registrierst du diese sieben Geräte und
legst ihre Tokens in `ALMACEN_TOKEN_SIM_IMP_01` usw. ab.

Die Simulatoren liegen in `apps/gateway/src/simulators/` und werden auch in
den Tests verwendet. Die simulierte Waage ist über TCP erreichbar; um sie
unter Linux als echten seriellen Port zu sehen:

```bash
socat -d -d pty,raw,echo=0,link=/tmp/bascula tcp:127.0.0.1:<puerto de la báscula>
# und in der Konfiguration: ruta: /tmp/bascula
```

Der falsche Server (`@almacen/device-sdk/testing`) setzt die Routen des
Vertrags im Speicher um; damit testest du dein eigenes Gerät, ohne das WMS zu
starten.

## 9. SDK: dein eigenes Gerät verbinden

```mermaid
flowchart LR
  A(["connectDevice mit URL und Token"]) --> B["send: prüft gegen den Vertrag"]
  B --> C{"Antwort"}
  C -->|ok| D(["Erledigt"])
  C -->|kein Netz oder 5xx| E["Versucht es erneut"]
  E --> B
  C -->|rejected oder error| F(["DeviceApiError,<br/>retryable: false"])
  A --> G["onCommand: Long Polling"]
  G --> H(["Bestätigt jeden Befehl<br/>mit ok oder Grund"])
```

`apps/device-sdk` (`@almacen/device-sdk`) ist ein kleiner TypeScript-Client:

```ts
import { connectDevice } from '@almacen/device-sdk';

const equipo = connectDevice({
  serverUrl: 'https://wms.mi-almacen.mx',
  deviceCode: 'BASC-01',
  token: process.env.ALMACEN_TOKEN!,   // nie im Code
});

await equipo.send({ type: 'weight', grams: 1250, stable: true }); // ID, Code und Uhrzeit werden automatisch ergänzt

equipo.onCommand(async (orden) => {
  if (orden.type === 'tare') { /* habla con tu equipo */ return { ok: true }; }
  return { ok: false, reason: `no sé hacer ${orden.type}` };
});
```

- `send` prüft das Ereignis vor dem Senden gegen den Vertrag und versucht es
  erneut, wenn kein Netz da ist (im Speicher; für eine Warteschlange auf der
  Platte nimm das Gateway).
- `onCommand` lauscht per Long Polling und bestätigt jeden Befehl mit dem,
  was deine Funktion zurückgibt (wirft sie einen Fehler, wird mit dieser
  Meldung abgelehnt).
- `DeviceClient` ist die Low-Level-Variante (`postEvents`, `pollCommands`,
  `ack`) mit Fehlern auf Spanisch (`DeviceApiError`, mit `status` und
  `retryable`).

Lauffähige Beispiele:
[`examples/enviar-lecturas.ts`](../../../../apps/device-sdk/examples/enviar-lecturas.ts) und
[`examples/escuchar-ordenes.ts`](../../../../apps/device-sdk/examples/escuchar-ordenes.ts):

```bash
ALMACEN_URL=https://wms.mi-almacen.mx ALMACEN_TOKEN=xxxx \
  pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
```

## 10. Format auf der Leitung

```mermaid
sequenceDiagram
  participant E as Dein Gerät
  participant W as WMS
  E->>W: POST /api/devices/events mit Bearer-Token
  W-->>E: 200 mit results pro Ereignis, ok, duplicate, rejected oder error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: commands oder leere Liste nach 25 s
  E->>W: POST /api/devices/commands/ID/ack
  Note over E,W: 401 oder 429 kommen als error mit code und message
```

Für alle, die kein Node nutzen. Alles läuft über HTTPS mit JSON und dem Token
des Geräts:

| Was | Aufruf |
|---|---|
| Authentifizierung | Header `Authorization: Bearer <token del equipo>` |
| Ereignisse senden | `POST /api/devices/events` mit `{ "events": [ … hasta 500 … ] }` → `{ "results": [ { "id", "status", "result"?, "error"? } ] }`, eins pro Ereignis und in derselben Reihenfolge (bis zu 500 Ereignisse) |
| Befehle abholen | `GET /api/devices/commands?wait=25` → `{ "commands": [ … ] }` (wartet bis zu 25 s, wenn keine da sind) |
| Bestätigen | `POST /api/devices/commands/<id>/ack` mit `{ "ok": true }` oder `{ "ok": false, "reason": "…" }` |

Jedes Ereignis hat `id` (neue UUID; eine Wiederholung erzeugt kein Duplikat),
`deviceCode`, `at` (ISO 8601 mit Zeitzone) und `type` mit seinen Feldern. Die
genauen Typen und Felder stehen in `apps/device-contract/src/index.ts`.

Ein Ereignis, das der Server nicht annimmt, lässt den Aufruf **nicht**
scheitern (er bleibt 200): Es kommt mit `status: "rejected"` zurück (erfüllt
den Vertrag nicht, oder das Token gehört nicht zu diesem `deviceCode`:
`error.code = "unknown_device"`) oder mit `status: "error"` (fachlich nicht
akzeptiert, zum Beispiel ein Scanner ohne zugewiesene Bedienperson), mit
`error.code` und `error.message`. Erneut zu senden bringt nichts: Das Gateway
legt es in `<carpeta de la cola>/<código>.rechazados.jsonl` ab und vermerkt es
im Protokoll; das SDK wirft `DeviceApiError` mit `retryable: false`.
`duplicate` bedeutet, dass diese `id` schon angekommen war. Fehler des ganzen
Aufrufs (401, 429 …) kommen als `{ "error": { "code", "message" } }`. Was der
Server mit jedem Ereignis macht, steht im
[technischen Handbuch, 11.1](../tecnico/estandar.md#111-externe-geräte-scanner-drucker-waagen-rfid-förderbänder-sprache-lichter-und-roboter).

**curl:**

```bash
curl -sS -X POST "$ALMACEN_URL/api/devices/events" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" \
  -d '{"events":[{"id":"'"$(uuidgen)"'","deviceCode":"BASC-01","at":"'"$(date -u +%FT%TZ)"'","type":"weight","grams":1250,"stable":true}]}'

curl -sS "$ALMACEN_URL/api/devices/commands?wait=25" -H "Authorization: Bearer $ALMACEN_TOKEN"

curl -sS -X POST "$ALMACEN_URL/api/devices/commands/<id>/ack" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" -d '{"ok":true}'
```

**Python** (nur Standardbibliothek):

```python
import datetime, json, os, time, urllib.request, uuid

URL = os.environ["ALMACEN_URL"]
TOKEN = os.environ["ALMACEN_TOKEN"]   # nie im Code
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
    except Exception as e:          # kein Netz: warten und erneut versuchen
        print("Sin conexión:", e); time.sleep(5); continue
    for orden in r.get("commands", []):
        if orden["type"] == "light_on":
            print("Prender", orden["slot"], "con", orden["qty"])
            resultado = {"ok": True}
        else:
            resultado = {"ok": False, "reason": f"no sé hacer {orden['type']}"}
        llamar("POST", f"/api/devices/commands/{orden['id']}/ack", resultado)
```

## 11. Einen Adapter hinzufügen

```mermaid
flowchart LR
  A(["adapters/mi-equipo.ts mit<br/>defineAdapter"]) --> B["start, send, stop und check;<br/>Ereignisse mit buildEvent"]
  B --> C["In ADAPTERS in<br/>adapters/index.ts aufnehmen"]
  C --> D["Simulator in src/simulators<br/>und Test in apps/gateway/test"]
  D --> E(["Abschnitt in diesem Handbuch"])
```

1. Leg `apps/gateway/src/adapters/mi-equipo.ts` an mit
   `export default defineAdapter({ name, kinds, description, options, create, check })`.
   `zpl-tcp.ts` ist ein gutes kurzes Beispiel. `options` ist ein zod-Schema
   (die Schlüssel auf Spanisch, wie der Rest der Konfiguration);
   `create(ctx)` liefert ein Objekt mit `start(config, emit)`, `send(orden)`
   und `stop()` (das Interface `DeviceAdapter` des Vertrags); `check` ist
   optional und wird von `--check` genutzt.
2. Nimm ihn in die Liste `ADAPTERS` in `apps/gateway/src/adapters/index.ts`
   auf (ein `import` und eine Zeile).
3. Für Ereignisse nimm `buildEvent(ctx.deviceCode, { type: 'scan', data })` aus
   dem SDK: Es ergänzt ID und Uhrzeit und prüft gegen den Vertrag. Das Gateway
   setzt immer den Code des Geräts, so kann ein Adapter nicht für einen anderen
   sprechen.
4. Nutzt das Gerät seriell oder TCP, verwende `shared/link.ts`
   (Wiederverbindung), `shared/lines.ts` (Suffixe) und `shared/tcp-server.ts`
   wieder.
5. Füg einen Simulator in `src/simulators/` und seinen Test in
   `apps/gateway/test/` hinzu sowie einen Abschnitt in diesem Handbuch.

## 12. Sicherheit

- **Tokens**: eins pro Gerät, nur per Umgebungsvariable oder separater Datei.
  Das Gateway startet nicht, wenn es ein Token in der Konfiguration findet,
  und schreibt es nie ins Protokoll. Unter Linux `tokens.env` mit Rechten 600.
- **Verschlüsselung**: `servidor.url` muss `https://` sein; `http://` nur auf
  demselben Rechner oder mit `permitir_http_sin_cifrar: true` (geschlossenes
  Netz, auf deine Verantwortung).
- **Keine nach außen offenen Ports**: Das Gateway ruft immer den Server an.
  Die Adapter, die lauschen (scanner-tcp und rfid-tcp im Servermodus,
  http-webhook), akzeptieren `ips_permitidas`; der Webhook verlangt ein
  Geheimnis, wenn er im Netz lauscht, und Geheimnisse werden in konstanter Zeit
  verglichen.
- **Ein Gerät spricht nicht für ein anderes**: Den Gerätecode jedes Ereignisses
  setzt das Gateway, nicht das Gerät und nicht die MQTT-/HTTP-Nachricht.
- **Nachvollziehbarkeit**: Jedes Ereignis hat ID, Gerät und Uhrzeit; jeder
  Befehl endet in einem ack mit Ergebnis. Das Protokoll auf dem Server (wer,
  was, wann, Ergebnis) führt das WMS.
- **Dienst mit minimalen Rechten**: eigener Benutzer, ohne Shell, schreibt nur
  in seinen Ordner (siehe die systemd-Unit).
- **Was von den Geräten kommt, wird im Protokoll gekürzt** (es kann keine
  Zeilen „vortäuschen“ oder das Protokoll fluten).

## 13. Was getestet und was simuliert ist

| Was | Wie getestet | Was fehlt |
|---|---|---|
| Vollständiges Gateway: Ereignisse, Befehle, ack, Warteschlange ohne Netz, Neustarts | `apps/gateway/test/gateway.test.ts` gegen den falschen Server aus `@almacen/device-sdk/testing` (antwortet wie der echte: `results` pro Ereignis, Fehler `{ error: { code, message } }`) | — |
| SDK und Gateway gegen den **echten Server** | `apps/server/test/equipos-cable.test.ts`: das WMS lauscht auf einem Port mit Testdatenbank; das SDK sendet Ereignisse und bestätigt Befehle; das Gateway mit simuliertem Drucker und simulierter Waage sendet Herzschlag und Gewicht und beantwortet den Test (auch „keine Etiketten“) | Echtes Gerät |
| Konfiguration, die der Assistent anzeigt | `apps/gateway/test/asistente.test.ts` schickt jeden Block der `gateway.yaml` aus dem Assistenten durch die echte Prüfung des Gateways | — |
| ZPL-Drucker und Status ~HS | Simulierter Drucker (`simulators/printer.ts`) | Ein echter Zebra (203/300 dpi) und ein kompatibler |
| Serielle Waage | Über TCP simulierte Waage (`tcp://`), Format `ST,GS` | Echte Waage über USB-COM und RS-232, andere Herstellerformate |
| Serielle und TCP-Scanner | Simulatoren über TCP | Echter Scanner über USB-COM und echter Tunnel |
| RFID | Simulierter Leser (TCP) und HTTP-POST | Echter Leser; LLRP fehlt |
| MQTT | Minimaler Broker im Speicher (`simulators/mqtt-broker.ts`) mit der echten Bibliothek `mqtt` | Echter Broker (Mosquitto/EMQX) mit TLS |
| Echter serieller Port (`serialport`) | Nur getestet, dass es lädt und einen nicht existierenden Port erklärt | Echte Geräte unter Linux und Windows |
| Dienst unter Linux (systemd) und Windows (WinSW / Aufgaben) | Dokumentiert, in dieser Welle nicht ausgeführt | Auf einem PC im Lager installieren |
