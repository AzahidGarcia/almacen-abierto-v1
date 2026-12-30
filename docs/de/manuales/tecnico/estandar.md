<!-- fuente: docs/manuales/tecnico/estandar.md b8394679bb68 -->
# Technisches Handbuch · almacen-abierto (Standard)

[Español](../../../manuales/tecnico/estandar.md) · [English](../../../en/manuales/tecnico/estandar.md) · [简体中文](../../../zh-CN/manuales/tecnico/estandar.md) · [日本語](../../../ja/manuales/tecnico/estandar.md) · [Português](../../../pt-BR/manuales/tecnico/estandar.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** wie almacen-abierto innen aufgebaut ist und wie du Dinge ergänzt, ohne etwas kaputtzumachen: Befehlsbus, Transaktionen, Audit-Log, Daten, mehrstufige Konfiguration, Regeln, Integrationen, Web-App, Tests, CI und Rezepte.
- **In zwei Zeilen:** Jeder Schreibvorgang ist ein registrierter Befehl, den `apps/server/src/core/bus.ts` in einer Transaktion ausführt (Berechtigungen, Idempotenz, Freigaben, verkettetes Audit-Log, Outbox); der Bestand ändert sich nur über `applyMovement()`, und nichts wird gelöscht.
- **Wenn du schnell programmieren willst:** [AGENTS.md](../../../../AGENTS.md) (Regeln und welche Datei wofür) und das README jedes Pakets; hier stehen das Warum und die Details. Nimm den Schnelleinstieg weiter unten.

Für alle, die almacen-abierto installieren, warten oder anpassen. Es erklärt,
wie das System innen aufgebaut ist, warum, und wie du Dinge ergänzt, ohne zu
beschädigen, was schon funktioniert. Alles, was hier zitiert wird, existiert im
Code dieses Repositorys; wenn sich etwas ändert, gilt die genannte Datei.

Das ist das Standardhandbuch. Es gibt drei technische Branchenhandbücher, die
zeigen, wie Code und Konfiguration an ein konkretes Lager angepasst werden:
[Apotheke](farmacia.md), [Kühlkette](frio.md) und [Mode und E-Commerce](moda.md).
Die Benutzer- und Administrationshandbücher liegen in
[docs/manuales/usuario](../usuario/estandar.md) und [docs/manuales/administracion](../administracion/estandar.md);
das vollständige Verzeichnis der Dokumentation steht in [docs/README.md](../../../README.md).

## Schnelleinstieg: Wo fange ich an?

| Ich will … | Lies |
|---|---|
| Das System in zehn Minuten verstehen | [1. Architektur](#1-architektur-auf-einer-seite) und [3. Befehlsbus](#3-der-befehlsbus) |
| Es installieren und produktiv betreiben | [README, Installation](../../../../README.de.md#installieren-ohne-programmieren-docker-compose) und [OPERACION.md](../../../OPERACION.md) |
| Einen Befehl, eine Seite oder eine Regel ergänzen | [17. Rezepte](#17-rezepte-wie-man-dinge-ergänzt) |
| Einen mitgelieferten RF-Ablauf ergänzen | [17.2 Ein RF-Ablauf](#172-ein-rf-ablauf) (`BASE_FLOWS` in `apps/server/src/modules/ui.ts`) |
| Die Tests ausführen | [14. Tests](#14-tests) und [apps/server/README.md](../../../../apps/server/README.md#pruebas) |
| Den Terminalmodus verstehen (VT100/VT220-Handscanner über SSH) | [13.10 Terminalmodus](#1310-terminalmodus-vt100vt220-handscanner-ohne-browser) und [apps/terminal](../../../../apps/terminal/README.md) |
| Eine Regel ohne Programmieren anpassen | [7. Mehrstufige Konfiguration](#7-mehrstufige-konfiguration) und [8. Eigene Regeln](#8-engine-für-eigene-regeln) |
| Wissen, wie verhindert wird, dass Schweres oder Hohes oben landet (Sicherheitsnormen pro Lagerplatz) | [6.5 Sicherheitsnormen pro Lagerplatz](#65-sicherheitsnormen-pro-lagerplatz) |
| Abläufe des Handscanners ändern oder Befehle von einer Seite aus verketten | [13.8 Ablauf-Designer](#138-ablauf-designer-format-prüfung-und-versionen) |
| Ein ERP oder einen EDI-Partner anbinden | [11. Integrationen](#11-integrationen) und [docs/integraciones.md](../../../integraciones.md) |
| Scanner, Drucker, Waagen, RFID, Sorter, Sprache, Lichter oder Roboter anbinden | [11.1 Externe Geräte](#111-externe-geräte-scanner-drucker-waagen-rfid-förderbänder-sprache-lichter-und-roboter) |
| Drucker, Scanner, Waagen, RFID oder MQTT anbinden (Gateway und SDK) | [Gerätehandbuch](../../../manuales/equipos/README.md) |
| Sehen, was fehlgeschlagen ist, einem Trace-Code folgen, Logs und Metriken | [16.2 Observability](#162-observability) |
| Wissen, warum etwas so gemacht wurde | [docs/DECISIONES.md](../../../DECISIONES.md) und [docs/adr](../../../adr/) |
| Eine KI um Änderungen bitten | [19. Mit KI anpassen](#19-mit-hilfe-einer-ki-anpassen) und [AGENTS.md](../../../../AGENTS.md) |

---

## 1. Architektur auf einer Seite

almacen-abierto ist ein **modularer Monolith** in TypeScript (Node 22) auf
**Postgres 16**. Ein einziger Prozess bedient die API, die Web-App und die
Hintergrundarbeit. Postgres ist das einzige Pflichtstück der Infrastruktur: Es
speichert die Daten, die Job-Warteschlange und die zu veröffentlichenden
Ereignisse (Outbox). Die Entscheidung und ihre Folgen stehen in [ADR 0001](../../../adr/0001-monolito-modular-postgres.md).

```mermaid
flowchart LR
  subgraph Clientes["Clients"]
    RF[RF-Handscanner oder Handy<br/>PWA mit Offline-Warteschlange]
    WEB[Desktop und Tablet<br/>PWA]
    ERP[ERP, Onlineshop,<br/>EDI-Partner]
    IA[KI-Assistent<br/>optional]
  end
  subgraph Servidor["Node-22-Prozess (apps/server)"]
    HTTP[Hono-API<br/>/api/commands, /api/queries]
    BUS[Befehlsbus<br/>core/bus.ts]
    REG[Registry<br/>core/registry.ts<br/>Schichten core, plugin, local]
    INV[applyMovement<br/>core/inventory.ts]
    REGLAS[Eigene Regeln<br/>core/custom-rules.ts]
    W[Worker<br/>worker.ts]
  end
  subgraph PG["Postgres 16 (Schema wms)"]
    T[(Tabellen mit RLS<br/>ohne DELETE)]
    MOV[(inventory_movement<br/>unveränderlich)]
    AUD[(audit_log<br/>als Kette versiegelt)]
    OB[(outbox_event)]
    JOB[(job)]
  end
  RF --> HTTP
  WEB --> HTTP
  ERP -->|Eingangskorb mit Umschlag und Signatur| HTTP
  IA -->|schlägt vor, schreibt nicht| HTTP
  HTTP --> BUS --> REG --> INV
  REG --> REGLAS
  INV --> MOV
  BUS --> T
  BUS --> AUD
  BUS --> OB
  W --> OB
  W --> JOB
  W -->|signierte Webhooks, EDI 945/856/944/846| ERP
  W -->|versiegelt| AUD
```

Die Ideen, die alles andere tragen:

1. **Jeder Schreibvorgang ist ein Befehl** mit Namen (`inventory.move`,
   `receipt.receive_line`), an einer einzigen Stelle registriert und unter
   diesem Namen aufgerufen: von der Seite, der API, der Migration, den
   Integrationen und der KI.
2. **Ein Befehl ist eine Transaktion.** Die Änderung, ihre Bestandsbewegungen,
   ihr Audit-Eintrag und ihre Ereignisse bleiben zusammen, oder es bleibt nichts.
3. **Der Bestand ist ein Journal.** Der Saldo wird nie bearbeitet: Er ändert
   sich durch unveränderliche Bewegungen. Eine Korrektur ist eine weitere
   Bewegung, die mit der ursprünglichen verknüpft ist.
4. **Nichts wird gelöscht.** Die Rolle der App hat weder `DELETE` noch `TRUNCATE`, und jede
   Tabelle hat Trigger, die es ablehnen. Man archiviert oder macht rückgängig.
5. **Was ein Unternehmen anpassen will, ist eine Einstellung**, kein fester
   Wert: Sie wird von der allgemeinsten Ebene (Organisation) bis zur
   spezifischsten (Artikel in diesem Lager) konfiguriert.
6. **Anpassen bricht keine Abläufe.** Die Schichten `plugin` und `local` fügen
   Prüfungen hinzu oder ersetzen Handler, können aber weder Berechtigungen,
   Geltungsbereich, Freigabe, Idempotenz, Audit-Log noch die Regeln der
   Datenbank abschalten.

## 2. Das Monorepo

pnpm 10 mit drei Paketen und Dokumentation:

```
almacen-abierto/
├─ apps/server/                 API, bus, worker y CLI (Hono + postgres.js + zod 4)
│  ├─ src/core/                 bus, registro, permisos, configuración, inventario, auditoría, reglas
│  │   ├─ bus.ts                la única puerta para escribir
│  │   ├─ registry.ts           comandos, consultas y capas
│  │   ├─ inventory.ts          applyMovement: movimiento inmutable + saldo
│  │   ├─ location-rules.ts     reglas físicas de ubicación (temperatura, peligrosos, capacidad…)
│  │   ├─ putaway.ts            sugeridor de acomodo (+ putaway-rules.ts)
│  │   ├─ config.ts             configuración multinivel
│  │   ├─ custom-rules*.ts      motor de reglas propias, su lenguaje y plantillas
│  │   ├─ custom-fields.ts      campos personalizados por entidad
│  │   ├─ lpn.ts, pallet.ts     LPN anidados, SSCC, armado de tarimas
│  │   ├─ owner-scope.ts        alcance por dueño (3PL, plaza comercial)
│  │   └─ audit.ts              sellado y verificación de la cadena
│  ├─ src/modules/              un archivo por proceso: inbound, outbound, counts, loads, yard…
│  ├─ src/local/                personalizaciones de quien instala (capa local)
│  ├─ src/integrations/         mapeo declarativo, EDI X12, XLSX
│  ├─ src/labels/               ZPL, Code 128/GS1-128, simulador de impresora
│  ├─ src/db/migrations/        SQL en orden; nunca se edita una publicada
│  ├─ src/demo/                 demo de 5 almacenes, simulador, nichos y escalas
│  ├─ src/cli/                  create-org, check, bench, seed:*, docs
│  └─ test/                     vitest contra Postgres real
├─ apps/web/                    PWA (React 19 + Vite 6 + vite-plugin-pwa)
│  ├─ src/pages/                una página por pantalla
│  ├─ src/rf/                   motor de pantallas RF (RfRunner, ScanField)
│  ├─ src/lib/                  api, cola sin red, escáner, temas, i18n
│  └─ src/components/ui.tsx     PageHead, DataTable, Notice, Kpi…
├─ apps/e2e/                    Playwright: 5 combinaciones de navegador y pantalla + capturas
├─ apps/gateway/                gateway de equipos (adaptadores, cola en disco, --check, simuladores); ver docs/manuales/equipos
├─ apps/device-sdk/             SDK para conectar un equipo propio y servidor falso de pruebas (/testing)
├─ apps/terminal/               modo terminal: los flujos RF por SSH (telnet opcional) para pistolas VT100/VT220 (13.10)
├─ apps/desktop/                app de escritorio opcional (Tauri 2) que envuelve la PWA; no es paquete de pnpm
├─ native/                      prototipo medido de "mover" en Rust y en una función SQL (no lo usa el servidor)
├─ docker/, Dockerfile, docker-compose.yml
├─ scripts/                     probar-instalacion.sh, restaurar-respaldo.sh
└─ docs/                        manuales, procesos, ADR, MAPA.md y openapi.json generados
```

Befehle im Wurzelverzeichnis (`package.json`): `pnpm dev`, `build`, `typecheck`, `test`,
`lint`, `db:migrate`, `db:seed`, `simulate`, `org:create`, `docs:generate`,
`docs:check`, `bench`, `seed:escala`, `seed:productos`, `seed:nicho`.

Serverabhängigkeiten in Produktion: `hono`, `@hono/node-server`,
`postgres`, `zod`, `csv-parse`, `csv-stringify`, `fflate` und
`@anthropic-ai/sdk` (wird nur genutzt, wenn die KI mit diesem Anbieter
eingeschaltet ist). Die Versionen sind exakt, und das Lockfile wird mit
`--frozen-lockfile` installiert.

## 3. Der Befehlsbus

### 3.1 Was er mit jedem Befehl macht

```mermaid
flowchart TD
  A(["CommandBus.execute"]) --> B["Öffnet Transaktion und setzt wms.org_id"]
  B --> C{"Eingabe mit zod gültig?"}
  C -->|nein| X1["400 mit dem fehlerhaften Feld"]
  C -->|ja| D{"Benutzer aktiv und mit Berechtigung?"}
  D -->|nein| X2["403"]
  D -->|ja| E{"Idempotenzschlüssel schon benutzt?"}
  E -->|derselbe Befehl| R1(["done mit replayed: true"])
  E -->|anderer Befehl| X3["409 Konflikt"]
  E -->|neu| F{"Im Geltungsbereich?"}
  F -->|nein| X2
  F -->|ja| G{"Destruktiv und über dem<br/>Limit des Zeitfensters?"}
  G -->|ja| X4["Sperrt den Benutzer separat<br/>und meldet Sicherheitswarnung"]
  G -->|nein| H{"Liefert needsApproval einen Grund?"}
  H -->|ja| P(["pending_approval: 202"])
  H -->|nein| I["Handler mit seinen Schichten,<br/>applyMovement und eigenen Regeln"]
  I --> J{"Fehlgeschlagen?"}
  J -->|ja| X5["Rollback und command_failure<br/>in separater Transaktion"]
  J -->|nein| K["task.assign und Hinweise der Regeln"]
  K --> L{"dryRun?"}
  L -->|ja| DR(["Rollback: dry_run"])
  L -->|nein| OK(["Commit: done"])
```

`CommandBus.execute(actor, nombre, entrada, opciones)` in `core/bus.ts`, in
dieser Reihenfolge:

1. **Öffnet eine Transaktion** und setzt `wms.org_id` für die RLS-Regeln.
2. **Prüft die Eingabe** mit dem zod-Schema des Befehls. Die Meldungen kommen
   auf Spanisch (`z.config(z.locales.es())`) und sagen, welches Feld fehlerhaft ist.
3. **Prüft, wer ausführt**: dass der Benutzer weder archiviert noch gesperrt
   ist und die Berechtigung hat (`permission`, standardmäßig der Name des Befehls).
4. **Registriert den Idempotenzschlüssel** in `wms.command_log`. Gab es ihn
   schon für diesen Befehl, liefert er das ursprüngliche Ergebnis, ohne erneut
   auszuführen (`replayed: true`); gab es ihn für einen anderen Befehl, antwortet er mit Konflikt.
5. Wenn der Befehl einen **`scope`** deklariert, prüft er, ob das betroffene
   Lager oder der Mandant im Geltungsbereich des Benutzers liegt.
6. Ist er **destruktiv**, zählt er die jüngsten destruktiven Aktionen des
   Benutzers; über `SECURITY_DESTRUCTIVE_MAX` in
   `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` sperrt er den Benutzer (oder widerruft den
   API-Schlüssel) in einer separaten Transaktion und meldet eine Sicherheitswarnung.
7. Hat der Befehl **`needsApproval`** und liefert das einen Grund, legt er
   `wms.approval_request` an und hält mit `pending_approval` an.
8. **Führt den Handler mit seinen Schichten aus** (`Registry.runLayers`).
9. Wendet die **Regeln der Aufgabenverteilung** (`task.assign`) auf die
   Aufgaben an, die der Befehl erzeugt hat, und sammelt die Hinweise der Regeln in `ruleWarnings`.
10. **Schließt das Protokoll** und bestätigt. Schlägt etwas fehl, wird alles
    zurückgerollt, und der Fehler landet in `wms.command_failure` (außerhalb der Transaktion, damit er nicht verloren geht).

Mögliche Antworten:

| `status` | Wann | HTTP |
|---|---|---|
| `done` | Wurde ausgeführt (oder mit demselben Schlüssel wiederholt: `replayed: true`) | 200 |
| `dry_run` | Probelauf: komplett ausgeführt und am Ende zurückgerollt | 200 |
| `pending_approval` | Muss von einer anderen Person freigegeben werden | 202 |

### 3.2 Wie ein Befehl deklariert wird

`core/registry.ts`, Interface `CommandDefinition`:

| Feld | Wofür |
|---|---|
| `name` | `modulo.accion`. Ist die Standardberechtigung und die Route `POST /api/commands/<name>` |
| `description` | Klare Sprache. Erscheint in der API, im Formular unter Befehle, in MAPA.md und im Katalog der KI |
| `input` | zod-Schema. Speist die Prüfung, das JSON Schema, das generierte Formular und die Migrationsvorlagen |
| `permission` | Wenn die Berechtigung anders heißt als der Befehl (zum Beispiel nutzt `rule.create_from_template` die Berechtigung `rule.create`) |
| `scope(input, ctx)` | Liefert `{ warehouseId, ownerId }`, das betroffen ist; der Bus prüft den Geltungsbereich des Benutzers |
| `needsApproval(input, ctx)` | Liefert `{ reason, impact, warehouseId }` oder `null` |
| `destructive` | Zählt für die Sperre bei Häufung; die Freigabe verlangt eine Anmeldung mit MFA |
| `importable` | `{ entity, order, label }`: erscheint unter Migration mit Excel/CSV-Vorlage und seiner Ladereihenfolge |
| `handler(ctx, input)` | Die Arbeit, mit `ctx.tx`, `ctx.audit`, `ctx.emit`, `ctx.call` |

Der Kontext (`core/types.ts`, `CommandContext`) bringt `tx` (die Transaktion),
`actor`, `orgId`, `commandLogId`, `dryRun`, `approvalId`, `importBatchId`,
`sourceMessageId`, `ruleData` (Angaben, die eine eigene Regel verlangt hat) und drei
Funktionen mit:

- `ctx.audit(acción, entidad, id, antes, después)`: Zeile im Audit-Log.
- `ctx.emit(tipo, datos)`: Ereignis in die Outbox, in derselben Transaktion.
- `ctx.call(nombre, entrada)`: ein weiterer Befehl in derselben Transaktion,
  mit eigener Prüfung von Schema, Berechtigung und Geltungsbereich.

Echtes Beispiel, `printer.register` in `modules/outbound.ts`:

```ts
r.command({
  name: 'printer.register',
  description: 'Registra una impresora de etiquetas en red (ZPL, puerto 9100).',
  input: z.object({ warehouseCode: code, code, name: z.string().min(1),
                    host: z.string().regex(/^[A-Za-z0-9.-]+$/),
                    port: z.number().int().min(1).max(65535).default(9100) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
    const [p] = await ctx.tx<{ id: string }[]>`INSERT INTO wms.printer (org_id, warehouse_id, code, name, host, port)
      VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${i.host}, ${i.port}) RETURNING id`;
    await ctx.audit('printer.register', 'printer', p!.id, null, i);
    return { id: p!.id };
  },
});
```

Die Abfragen (`r.query`) sind dasselbe zum Lesen: Schema, Berechtigung und Handler
mit `ctx.db`. Sie laufen in `core/queries.ts`, das die Organisation setzt und,
wenn der Benutzer auf bestimmte Mandanten beschränkt ist, auch `wms.owner_ids` (siehe 6.2).

Heute gibt es **270 Befehle und 130 Abfragen** (26 können eine Freigabe verlangen, 16 sind
destruktiv und 23 werden per Datei geladen). Die vollständige Liste mit Berechtigung und
Schichten steht in [docs/MAPA.md](../../../MAPA.md), das aus der Registry generiert wird.

### 3.3 Schichten: core, plugin und local

```mermaid
flowchart LR
  A(["Befehl"]) --> B["Schema, Berechtigung, Geltungsbereich,<br/>Idempotenz, Freigabe"]
  B --> C["Schichten davor: plugin, local"]
  C --> D{"Ersetzt eine Schicht<br/>den Handler?"}
  D -->|ja| E["Handler der Schicht"]
  D -->|nein| F["Handler des Kerns"]
  E --> G["Schichten danach"]
  F --> G
  G --> H(["Regeln der Datenbank und des Bestands<br/>gelten genauso"])
```

Ein Befehl des Kerns lässt sich erweitern, ohne seine Datei anzufassen:

```ts
r.extend('inventory.adjust', {
  layer: 'local',
  async before(ctx, input) { /* validar o completar */ },
  async after(ctx, input, result) { /* reaccionar; puede devolver un resultado ampliado */ },
  async replace(ctx, input, original) { /* sustituir el handler; puede llamar a original */ },
});
```

- Reihenfolge: die `before` von der niedrigsten zur höchsten Schicht (`core` → `plugin` → `local`), das
  `replace` der höchsten Schicht (oder der ursprüngliche Handler) und dann die `after`.
- `command_log.layer` speichert die tatsächlich wirksame Schicht, sodass man im Protokoll sieht,
  wann eine Anpassung gelaufen ist.
- Keine Schicht überspringt, was der Bus vor dem Handler erledigt (Schema, Berechtigung,
  Geltungsbereich, Idempotenz, Freigabe), oder was die Datenbank erledigt (RLS, kein Löschen,
  keine negativen Bestände). Auch nicht `applyMovement`: Bewegt ein `replace`
  Bestand, durchläuft er dieselben Regeln.
- Die Anpassungen der Installierenden kommen nach `src/local/index.ts`
  (`loadLocalModules()`); so lässt sich der Kern ohne Konflikte aktualisieren.

Die Engine für eigene Regeln nutzt genau diesen Mechanismus: `modules/rules.ts`
hängt die Prüfungen `*.validate` als Erweiterungen an die Befehle des
jeweiligen Prozesses (Liste in `PROCESS_COMMANDS` von `core/custom-rules-schema.ts`).

## 4. Transaktionen, Idempotenz, Probelauf und Freigaben

### 4.1 Eine Transaktion pro Befehl

`sql.begin` umschließt alles. Die schreibenden Funktionen bekommen `ctx.tx`; sie
öffnen nie eine andere Verbindung. Deshalb hinterlässt ein Wareneingang, der in
der dritten Position scheitert, die ersten beiden nicht halb fertig, und ein
Ereignis geht nie für etwas raus, das nicht gespeichert wurde.

Zwei Ausnahmen, beide mit Absicht: der Fehler des Befehls
(`command_failure`) und die Sperre bei Häufung werden in einer separaten
Transaktion geschrieben, damit sie erhalten bleiben, auch wenn die Haupttransaktion zurückgerollt wird.

### 4.2 Idempotenz

```mermaid
flowchart LR
  A(["Handscanner, Integration oder Migration<br/>sendet erneut mit demselben Schlüssel"]) --> B{"command_log hat<br/>org und idempotency_key"}
  B -->|nein| C["Führt aus und speichert das Ergebnis"]
  B -->|ja, derselbe Befehl| D(["Liefert das ursprüngliche Ergebnis"])
  B -->|ja, anderer Befehl| E(["409"])
```

Jeder Befehl trägt einen Schlüssel (`Idempotency-Key` im Header oder
`idempotencyKey` im Body; wird keiner mitgeschickt, erzeugt der Bus einen). Die Tabelle
`command_log` hat `UNIQUE (org_id, idempotency_key)`. Das ermöglicht:

- dass das RF-Terminal es erneut versucht, ohne zu duplizieren, wenn die
  Antwort verloren geht (die Offline-Warteschlange behält denselben Schlüssel, siehe 13.3);
- dass eine Integration eine Nachricht erneut sendet, ohne zwei Aufträge anzulegen;
- dass die Migration einen Stapel zweimal anwendet, ohne Zeilen zu duplizieren.

### 4.3 Probelauf (`dryRun`)

```mermaid
flowchart LR
  A(["dryRun: true"]) --> B["Führt alles aus: Prüfungen,<br/>Regeln, Bewegungen"]
  B --> C["Wirft DryRunRollback"]
  C --> D(["Antwortet dry_run;<br/>nichts bleibt geschrieben"])
```

`dryRun: true` führt alles aus (Prüfungen, Regeln, Bewegungen) und wirft am Ende
`DryRunRollback`, um zurückzurollen. Das nutzen die Vorschau der Wellen, die
zeilenweise Prüfung der Migration, der KI-Assistent beim Vorschlagen und
`rule.simulate`. Ein Probelauf-Schlüssel kollidiert nie mit einem echten (`dry:<uuid>`).

### 4.4 Freigaben durch eine andere Person

```mermaid
flowchart TD
  A(["Befehl"]) --> B{"Liefert needsApproval einen Grund oder<br/>verlangt eine eigene Regel Freigabe?"}
  B -->|keins von beiden| Z(["Wird ausgeführt"])
  B -->|needsApproval| C1["approval_request, und er hält an:<br/>pending_approval"]
  B -->|eigene Regel| C2["Rollback des Versuchs und Anfrage<br/>in einer anderen Transaktion"]
  C1 --> D["approval.decide"]
  C2 --> D
  D --> E{"Entscheidet dieselbe Person,<br/>die angefragt hat?"}
  E -->|ja| X1["Abgelehnt: Vier-Augen-Prinzip"]
  E -->|nein| F{"Destruktiv ohne MFA<br/>in der Sitzung?"}
  F -->|ja| X2["Abgelehnt"]
  F -->|nein| G{"Freigegeben?"}
  G -->|nein| H(["Abgelehnt mit Grund"])
  G -->|ja| I["Führt mit approvalId aus:<br/>die übrigen Prüfungen laufen erneut"]
  I --> J{"Hat sich der Stand geändert,<br/>sodass es nicht mehr durchgeht?"}
  J -->|ja| X3(["Scheitert mit dem aktuellen Grund"])
  J -->|nein| Z
```

Ein Befehl verlangt eine Freigabe, wenn sein `needsApproval` einen Grund liefert: zum
Beispiel Korrekturen über `inventory.adjust_approval_threshold_units`,
große Zähldifferenzen, das Zurücknehmen eines Migrationsstapels oder das
Aktivieren einer blockierenden eigenen Regel. Auch eine **eigene Regel** kann sie
verlangen (`require_approval`): Der Bus rollt die Transaktion zurück und
registriert die Anfrage in einer neuen.

- Die Anfrage speichert den Befehl, die Eingabe, den Grund und die Auswirkung.
- `approval.decide` gibt frei oder lehnt ab. **Wer angefragt hat, kann nicht freigeben** (Vier-Augen-Prinzip),
  und etwas Destruktives freizugeben verlangt, dass die freigebende Person sich mit MFA angemeldet hat.
- Bei der Freigabe wird der Befehl in diesem Moment mit `approvalId` ausgeführt,
  sodass sein `needsApproval` ihn nicht erneut anhält; alle anderen
  Prüfungen laufen aber noch einmal gegen den Stand dieses Moments.

## 5. Verkettetes Audit-Log

```mermaid
flowchart LR
  A(["Bestätigter Befehl"]) --> B["Zeilen in audit_log und command_log"]
  B --> C["Worker alle 3 s: sealAudit"]
  C --> D["hash = sha256 aus vorherigem hash<br/>plus Zeile als sortiertes JSON"]
  D --> E["audit_chain_head"]
  E --> F["verifyAudit über die Seite,<br/>die API oder pnpm check"]
  F --> G{"Kette intakt?"}
  G -->|ja| H(["OK"])
  G -->|veränderte Zeile, Lücke<br/>oder fehlende Zeilen| I(["Sagt, wo sie gebrochen ist"])
```

Jeder Befehl hinterlässt Zeilen in `wms.audit_log` (wer, was, vorher und nachher) und
seine Zeile in `command_log`. Der Worker versiegelt das Audit-Log alle paar Sekunden
(`sealAudit` in `core/audit.ts`): `hash = sha256(hash anterior + contenido de
la fila en JSON con llaves ordenadas)`. `audit_chain_head` speichert die letzte
Nummer und den letzten Hash.

`verifyAudit` durchläuft die Kette und erkennt eine veränderte Zeile, eine Lücke in der
Folge oder fehlende Zeilen am Ende. Ausgeführt wird es:

- über die Seite Audit-Log oder mit `POST /api/audit/verify` (Berechtigung `audit.verify`);
- mit `pnpm --filter @almacen/server check` (oder `node dist/cli/check.js` im
  Image), das außerdem prüft, ob die Bestände zu den Bewegungen passen und ob
  der Benutzer der App nicht löschen kann.

In der Datenbank nimmt `audit_log` sein Siegel nur einmal an; `inventory_movement` und
`command_failure` lehnen `UPDATE` ab.

## 6. Daten: Isolation, kein Löschen, Bewegungen und Saldo

### 6.1 Ein Schema, Isolation pro Organisation (RLS)

```mermaid
flowchart LR
  A(["Anfrage mit Sitzung"]) --> B["Bus setzt wms.org_id<br/>in der Transaktion"]
  B --> C["RLS-Policies org_isolation"]
  C --> D(["Nur Zeilen dieser Organisation"])
  C -.->|die Abfrage hat das Filtern vergessen| D
  C -.->|interner Prozess ohne Organisation:<br/>Start oder Worker| E(["Sieht alle"])
```

Alle Tabellen liegen im Schema `wms` und haben `org_id`. Die Migration
`007_rls.sql` aktiviert Row Level Security in allen und legt `org_isolation` an: Man
sieht und schreibt nur Zeilen von `wms.current_org()`, das Bus und Abfragen
in jeder Transaktion mit `set_config('wms.org_id', …, true)` setzen. Selbst wenn eine
Abfrage im Code das Filtern vergäße, liefert die Datenbank keine Zeilen einer anderen
Organisation. Interne Prozesse ohne Organisation (Start, Worker) sehen alles.
Warum ein einziges Schema statt einer Datenbank pro Kunde, steht in
[ADR 0008](../../../adr/0008-esquema-unico-con-rls.md).

Jede neue Tabelle übernimmt das Muster von `011_import_column_maps.sql`:

```sql
ALTER TABLE wms.mi_tabla ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.mi_tabla
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
```

### 6.2 Isolation pro Mandant (3PL und Einkaufszentrum)

`090_owner_rls.sql` ergänzt **RESTRICTIVE-Policies nur zum Lesen** auf den
Tabellen mit `owner_id` (Artikel, Bestände, Bewegungen, Lieferavise, Wareneingänge,
Aufträge, Abrechnung …). Ist ein Benutzer auf bestimmte Mandanten beschränkt,
setzt `core/queries.ts` die Variable `wms.owner_ids`, und die Datenbank filtert. Die Befehle nutzen
diese Policy nicht, weil sie das Physische anderer Mandanten sehen müssen, um
Kapazität und Mischung auf einem gemeinsamen Lagerplatz zu prüfen; sie überwacht
`core/owner-scope.ts` aus `applyMovement` heraus (niemand bewegt Bestand eines Mandanten
außerhalb seines Geltungsbereichs, und das Ladenlokal eines Mieters nimmt keinen Bestand eines anderen an).

### 6.3 Nichts wird gelöscht

```mermaid
flowchart LR
  A(["DELETE oder TRUNCATE"]) --> B{"Wer versucht es?"}
  B -->|Rolle der App wms_app| C(["42501: hat das Privileg nicht"])
  B -->|Eigentümer des Schemas| D["Trigger von protect_table"]
  D --> E(["Wird abgelehnt"])
  F(["Etwas entfernen"]) --> G["Archivieren oder mit einer<br/>Gegenbewegung rückgängig machen"]
```

- Zwei Datenbankrollen: der Eigentümer des Schemas (migriert nur, `MIGRATION_DATABASE_URL`)
  und `wms_app` (die App, `DATABASE_URL`). `db/migrate.ts` gibt `wms_app`
  `SELECT, INSERT, UPDATE` und **entzieht** ihr bei jedem Start `DELETE, TRUNCATE`.
- `SELECT wms.protect_table('wms.x'::regclass)` setzt die Trigger, die
  `DELETE` und `TRUNCATE` sogar dem Eigentümer verweigern (man müsste sie absichtlich
  entfernen).
- `wms.forbid_update()` als Trigger `BEFORE UPDATE` macht eine Tabelle
  unveränderlich (Bewegungen, Versionen von Regeln, Spaltenzuordnungen).
- Im Code gibt es weder `DELETE` noch `TRUNCATE`: Man archiviert (`archived_at`),
  storniert über einen Status oder macht mit einer Bewegung rückgängig.

`GET /api/doctor` und `check.js` warnen, wenn sich die App mit einem Benutzer verbindet, der
löschen kann, oder als Superuser.

### 6.4 Unveränderliche Bewegungen und Saldo

```mermaid
flowchart TD
  A(["applyMovement"]) --> B{"Menge und Kontrollen in Ordnung?<br/>Charge, Seriennummer, dasselbe Lager"}
  B -->|nein| X1["Klarer Fehler"]
  B -->|ja| C{"Mandant im Geltungsbereich und<br/>Lagerplätze ohne Sperre?"}
  C -->|nein| X1
  C -->|ja| D["Quelle: FOR UPDATE und abbuchen"]
  D --> E{"Reicht der freie Bestand?"}
  E -->|nein| X2["Konflikt mit dem exakt Verfügbaren"]
  E -->|ja| F["Ziel: physische Regeln,<br/>eigene Regeln und LPN"]
  F --> G{"Geht es durch?"}
  G -->|nein| X3["Sperre, Freigabe oder<br/>fehlende Angabe"]
  G -->|ja| H["Zubuchen am Ziel; Seriennummer eindeutig"]
  H --> I(["Unveränderliche Bewegung und<br/>Ereignis inventory.moved"])
```

`applyMovement(ctx, mv)` in `core/inventory.ts` ist der einzige Weg,
`wms.inventory_balance` zu ändern. Es bekommt die Art (`receive`, `putaway`, `move`, `pick`,
`ship`, `adjust`, `correct`, `count`, `status`, `return`, `replenish`,
`kit_consume`, `kit_produce`, `dispose`, `rtv` …), die Kategorie (`operational`,
`shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `import`),
Artikel, Mandant, Charge, Seriennummer, Quelle und Ziel (Lagerplatz, LPN, Status) und
Menge. Der Reihe nach:

1. Menge größer als null; Quelle oder Ziel.
2. Kontrolle pro Artikel: Charge Pflicht, wenn nach Chargen geführt wird,
   Seriennummer für ein einzelnes Stück, wenn nach Seriennummern geführt wird; die Charge muss zum Artikel gehören.
3. Quelle und Ziel im selben Lager (sonst ist es eine Umlagerung).
4. Geltungsbereich pro Mandant und ob der Ziel-Lagerplatz diesen Mandanten annimmt.
5. Sperren des Lagerplatzes (Eingang, Ausgang, eingefroren durch Stichtagsinventur).
6. Variables Gewicht innerhalb der Toleranz; Mindestrestlaufzeit beim Annehmen.
7. Quelle: sperrt die Saldozeile (`FOR UPDATE`) und bucht ab; reicht der
   freie Bestand (`qty - allocated_qty`) nicht, Konflikt mit dem exakt Verfügbaren.
8. Ziel: physische Regeln aus `core/location-rules.ts` (Temperatur,
   Gefahrgut und Trennung, Kontrollpflichtiges, Mischung von Artikeln und Chargen,
   Kapazität nach Einheiten, Volumen und Gewicht, Regallast), die **Sicherheitsnormen**
   aus `core/location-safety.ts` (Abschnitt 6.5), dann **eigene
   Regeln** (`location.validate`) und, wenn es in eine LPN geht, `core/lpn.ts`. Lehnt eine
   Regel ab, entscheidet `settleDestinationViolation` (`core/safety-exceptions.ts`):
   Es nutzt eine genehmigte Ausnahme oder wirft den Fehler mit dem vorgeschlagenen
   Lagerplatz.
9. Bucht am Ziel zu (`ON CONFLICT … DO UPDATE`) und prüft, dass eine Seriennummer
   nur einmal im Lager existiert.
10. Fügt die unveränderliche Bewegung ein (mit dem Befehl, dem Migrationsstapel und der
    Ursprungsnachricht, die sie verursacht haben) und sendet `inventory.moved`.

Der Saldo erklärt sich aus der Summe der Bewegungen; `check.js` prüft das mit einem
`FULL JOIN` zwischen dem, was das Journal sagt, und dem, was der Saldo sagt. Die Reservierungen von
Aufträgen (`allocated_qty`) nutzen `reserve()`/`release()` mit einem bedingten
`UPDATE`, so nehmen zwei Kommissionierer nie dasselbe Stück.

Die Korrektur eines menschlichen Fehlers ist `movement.correct`: eine Gegenbewegung,
verknüpft mit der ursprünglichen (`corrects_movement_id`), mit der Kategorie `human_error`. So endet ein
Erfassungsfehler nicht als Fehlmenge in den Kennzahlen.

### 6.5 Sicherheitsnormen pro Lagerplatz

Sie beantworten: „Was verhindert, dass etwas Schweres oder Hohes dort landet, wo es nicht hingehört?“ Sie liegen in
drei Dateien und einer Migration:

| Baustein | Was er macht |
|---|---|
| `core/location-safety.ts` | Einstellungen, reine Funktionen (`levelNumber`, `handlingUnit`, `fitsInSpace`, `weightTier`, `bayLimitKg`, `baseHeightCm`) und `safetyViolation`, das die erste verletzte Norm liefert: zuerst die physischen Grenzen, dann die organisatorischen. |
| `core/location-rules.ts` | `destinationViolation` ruft `safetyViolation` nach Kapazität und Regallast auf, nur bei Lagerrollen. `rackLoadViolation` nutzt das Typenschild pro Ebene (`level_loads_kg`) und den kleineren Wert aus Feld und Rahmen. Neue Optionen: `skipRules`, `movementType`, `onWarning`, `inTransit`. |
| `core/safety-exceptions.ts` | `settleDestinationViolation`: sucht eine gültige Ausnahme (`FOR UPDATE`), überspringt diese Norm und prüft alles erneut; geht es durch, zählt es die Nutzung und protokolliert sie (`safety_exception.used`). Sonst baut es die Meldung mit `suggestPutaway` ohne diesen Lagerplatz und mit der Angabe, ob eine Ausnahme möglich ist. |
| `modules/location-safety.ts` | `rack.set_load_data`, `safety_exception.grant`, `safety_exception.revoke`, `view.safety_exceptions`, `view.location_safety`. |
| Migration 280 | Typenschild des Regals (`level_loads_kg`, `frame_load_kg`, `manufacturer`, `plate_reference`), Tabelle `wms.location_safety_exception` (RLS, kein Löschen, Nutzungen und Ablauf), Index `task_open_to_location` und aktualisierter Schnellpfad für Umlagern. |

```mermaid
flowchart TD
  A(["applyMovement: Ziel"]) --> B["destinationViolation<br/>Kapazität und Regallast"]
  B --> C["safetyViolation<br/>Passt es, Gerät, Schweres, Stapelung, Daten"]
  C --> D{"Abgelehnt?"}
  D -->|nein| E["Eigene Regeln und LPN"]
  D -->|ja| F["settleDestinationViolation"]
  F --> G{"Organisatorische Norm mit<br/>gültiger Ausnahme?"}
  G -->|ja| H["skipRules, erneute Prüfung;<br/>Nutzung gezählt und protokolliert"]
  H --> D
  G -->|nein| I["conflict 409 mit rule, overridable,<br/>physicalLimit und alternative"]
```

Regeln, die eingehalten werden:

- **Physische Grenzen ohne Ausnahme**: `capacity_*`, `rack_level_load`,
  `rack_bay_load`, `fit_dimensions` und `unit_weight_height` (Liste
  `PHYSICAL_RULES`). Die Ausnahmetabelle hat ein `CHECK` nur mit den
  vier organisatorischen Normen (`OVERRIDABLE_RULES`), sodass nicht einmal ein SQL von Hand
  eine physische Grenze genehmigen kann.
- **Die Einlagerung nutzt nie Ausnahmen** und zählt, was unterwegs ist
  (`inTransit`: offene Aufgaben `putaway`, `replenish` und `move` zu diesem
  Lagerplatz, auch bei der Regallast). So schlägt sie nicht zweimal dieselbe
  Gewichtslücke vor.
- **Zählungen und Korrekturen** (`count`, `correct`, `void`) erfassen, was schon
  da ist: Die neuen Normen warnen nur.
- **Hinweise**: Fehlende Daten im Modus `warn` und die Nutzung einer Ausnahme
  erscheinen in `ruleWarnings` der Antwort (`pushWarning` aus
  `core/custom-rules.ts`). Der Vorschlagsgeber übergibt kein `onWarning`, damit er die
  Antwort nicht mit Hinweisen zu Kandidaten füllt.
- **Der Fehler** ist `conflict` mit `details = { rule, locationId, overridable,
  physicalLimit, alternative }`; Handscanner und API können die
  Alternative anzeigen, ohne den Text zu lesen.
- **Schnellpfad für Umlagern** (Abschnitt 15.2): Die Migration 280 schickt jeden
  Lagerplatz mit irgendeinem Maß, jeden Regalplatz (mit oder ohne Typenschild) und
  jeden Lagerplatz einer Organisation, die irgendeinen der `SAFETY_SETTING_KEYS` konfiguriert hat, auf den normalen Pfad. Deshalb
  müssen diese Einstellungen ab Werk auf „prüft nicht“ stehen (oder nur warnen, wo der
  Schnellpfad ohnehin auf den normalen ausweicht); `normas-seguridad.test.ts` prüft das.
  Ergänzt du eine Einstellung, die auf jedem Lagerplatz ablehnen kann, nimm sie in
  `SAFETY_SETTING_KEYS` und in `wms.mover_rapido_hechos` in einer neuen Migration auf.

- **Kosten**: `destinationViolation` führt die Normen nur aus, wenn der Lagerplatz
  irgendeine physische Angabe hat (Maße, Regal, Höhe, Höchstgewicht) oder wenn die
  Organisation irgendeine Norm konfiguriert hat (`orgHasSafetySettings`, eine Abfrage,
  die zusammen mit den anderen im selben Roundtrip läuft). Gemessen mit
  `pnpm bench -- --rf` (`BENCH_SCALE=0.1`, gleiche Maschine, vorher und nachher
  direkt hintereinander): Einlagern, Nachschub holen und Palette umlagern bekommen eine Abfrage mehr und bleiben
  bei denselben Roundtrips (14, 14 und 17); Annehmen bekommt zwei Abfragen mehr
  (39 → 41) bei denselben 25 Roundtrips. Die Latenzen blieben innerhalb
  des Rauschens der Maschine, die geteilt war.
- **Kosten mit eingeschalteten Normen** (wie in der Demo, `pnpm db:seed`):
  Es reicht, eine Norm zu konfigurieren, damit Umlagern den Schnellpfad verlässt. Gleich
  gemessen (`BENCH_SCALE=0.1`, geteilte Maschine), mit den drei Einstellungen der
  Demo von Hand in der Organisation des Bench gesetzt: `inventory.move` geht von
  10 Abfragen und 6 Roundtrips auf 31 und 16, und bei 50 gleichzeitig von p50 37 bis 49
  ms (zwei Läufe ohne Normen) auf 89 ms, p95 von 55 bis 62 auf 120 ms; im Leerlauf
  bleibt es bei 3 bis 5 ms. Einlagern, Nachschub holen und Palette umlagern bekommen 3 Abfragen und
  3 Roundtrips mehr (Palette umlagern von p50 92 bis 98 auf 112 ms bei 50 gleichzeitig).
  Alles innerhalb des Budgets außer Palette umlagern, das schon an den 100 ms kratzte. Der
  Bench der CI sät die Demo nicht, deshalb ändern sich seine Zahlen nicht.

Um eine Norm zu ergänzen: Schreib sie in `safetyViolation` mit einem eigenen
Regelcode, nimm sie in `PHYSICAL_RULES` oder `OVERRIDABLE_RULES` auf (ist sie organisatorisch,
ergänze sie auch im `CHECK` der Tabelle in einer neuen Migration), deklariere die
Regel in `REGLAS_MOVER`, aktualisiere den Fingerabdruck in `FUNCIONES_VIGILADAS` und ergänze
ihren Test in `test/normas-seguridad.test.ts` und einen Schritt in
`test/mover-paridad.test.ts`. Anleitung für die Administration: Standardhandbuch der
Administration, Abschnitt 2.11.

## 7. Mehrstufige Konfiguration

```mermaid
flowchart LR
  A(["resolveSetting key, Kontext"]) --> B["Läuft von der spezifischsten<br/>zur allgemeinsten Ebene"]
  B --> C{"Hat diese Ebene einen Wert<br/>und lässt die Einstellung ihn zu?"}
  C -->|nein| B
  C -->|ja| D(["value und source:<br/>aus welcher Ebene er stammt"])
  B -.->|keine| E(["Standardwert"])
```

`core/config.ts`. Jede Einstellung wird mit `defineSetting` deklariert und mit
`resolveSetting(db, orgId, key, contexto)` aufgelöst. Es gewinnt die **spezifischste** Ebene,
die einen Wert hat:

```
artículo en ese almacén → artículo → clase del artículo (y sus clases padre)
→ familia (subfamilia → familia → departamento) → ubicación → tipo de ubicación
→ zona → dueño → almacén → organización → valor por defecto
```

(Auf Deutsch: Artikel in diesem Lager → Artikel → Artikelklasse (und ihre
übergeordneten Klassen) → Warengruppe (Untergruppe → Gruppe → Abteilung) →
Lagerplatz → Lagerplatztyp → Zone → Mandant → Lager → Organisation → Standardwert.)

Das Ergebnis bringt `{ value, source: { scopeKind, scopeId } }` mit, damit die
Seite sagen kann: „FEFO, geerbt von der Klasse Molkereiprodukte“. Eine Einstellung lässt sich nur
auf den Ebenen setzen, die sie in `scopes` deklariert (die Warengruppe gilt, wo die
Klasse gilt, und Artikel-Lager, wo Artikel und Lager gelten). `setting.set`
prüft den Wert mit dem Schema der Einstellung, bevor es ihn speichert.

Es gibt 115 Einstellungen. Echtes Beispiel (`modules/inbound-core.ts`):

```ts
export const TEMPERATURE_ACTION = defineSetting({
  key: 'inbound.temperature_out_of_range_action',
  label: 'Qué hacer con temperatura fuera de rango',
  description: 'reject = no se recibe (se rechaza en andén); quarantine = entra retenido para que calidad dictamine.',
  default: 'reject' as 'reject' | 'quarantine',
  schema: z.enum(['reject', 'quarantine']),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});
```

Damit weist das Kühlhaus der Demo warme Molkereiprodukte ab und sperrt
warme Tiefkühlware, ohne eine einzige andere Codezeile: nur zwei `setting.set` auf
Klassenebene (siehe [Handbuch Kühlkette](frio.md)).

## 8. Engine für eigene Regeln

Für das, was ein Lager braucht und keine Einstellung ist („keine Chemikalien über
Lebensmitteln“, „Kunde X verlangt 60 Tage Restlaufzeit“, „Kontrollpflichtiges kommissioniert
die fachlich verantwortliche Person“). Code in `core/custom-rules.ts`,
`core/custom-rules-schema.ts` (Sprache) und `core/custom-rule-templates.ts`
(Vorlagen); Befehle in `modules/rules.ts`; Seite **Eigene Regeln**. Die
Schritt-für-Schritt-Anleitung für Benutzer steht im Administrationshandbuch; hier steht, wie es
funktioniert.

### 8.1 Andockpunkte

| Punkt | Wo er läuft | Akzeptierte Aktionen |
|---|---|---|
| `location.validate` | `applyMovement`, am Ziel jeder Bewegung | `block`, `require_approval`, `warn`, `require_field`, `allow` |
| `putaway.suggest` | Einlagerungsvorschlag (`core/putaway.ts`) | `prefer_locations`, `exclude_locations` |
| `allocation.order` | Zuteilung von Aufträgen (`outbound-core.ts`) | `rotation` (FIFO, FEFO, LIFO), `min_days_left`, Lagerplätze bevorzugen oder ausschließen |
| `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate` | Erweiterung `before` der Befehle des jeweiligen Prozesses | wie `location.validate` |
| `task.assign` | am Ende jedes Befehls, auf die Aufgaben, die er erzeugt hat | `set_priority`, `assign_role`, `assign_zone` |

### 8.2 Die Sprache

Eine Regel ist JSON mit `when` (Bedingungen) und `then` (Aktionen). Die
Bedingungen lesen Felder aus einem **geschlossenen Katalog** (`FIELDS`: Artikel, Charge,
Ziel-Lagerplatz und sein Inhalt, Ebenen darüber und darunter, Auftrag, Aufgabe,
Uhrzeit, Person) plus dynamische Präfixe (`item.attr.*`, `location.attr.*`,
`input.*`, `data.*`). Sie werden mit `all`, `any` und `not` kombiniert. Beispiel aus
`test/reglas-propias.test.ts`:

```json
{
  "code": "DOBLE-ESC", "name": "Doble escaneo de cable", "hook": "adjust.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.sku", "op": "eq", "value": "CABLE" },
    "then": [{ "action": "require_field", "field": "data.segundo_escaneo",
               "label": "Segundo escaneo", "mustMatch": "item.codes" }]
  }
}
```

`validateDefinition` lehnt beim Speichern Felder ab, die es nicht gibt, Operatoren, die
nicht zum Typ passen, Aktionen eines anderen Punkts und zu große oder zu tief
verschachtelte Regeln. Es gibt weder Ausdrücke noch Code der Benutzer: nur Vergleiche.

### 8.3 Lebenszyklus und Sicherheit der Engine

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: testen
  testing --> draft: korrigieren
  testing --> active: aktivieren, Freigabe falls blockierend
  draft --> active: aktivieren, Freigabe falls blockierend
  active --> paused: pausieren
  paused --> active: fortsetzen
  active --> archived: archivieren
  paused --> archived: archivieren
  active --> active: rule.update oder rule.revert legen Version an
```

- Zustände: `draft` → `testing` (warnt nur „hätte blockiert“ und schreibt es ins
  Protokoll) → `active` → `paused` oder `archived`. Jede Änderung speichert eine Version
  in `custom_rule_version`; `rule.revert` kehrt in einem Schritt zu einer früheren zurück.
- Eine blockierende Regel zu aktivieren verlangt die Freigabe einer anderen Person, wenn
  `rules.activation_requires_approval` eingeschaltet ist (standardmäßig ja).
- `rule.simulate` testet sie gegen einen von Hand geschriebenen Fall oder gegen die letzten
  Bewegungen, Befehle, Wareneingänge, Aufträge oder Aufgaben, ohne etwas zu schreiben.
- Explizite Priorität (1 zuerst; bei gleicher Priorität nach Code). `allow`
  stoppt die folgenden; unter den Aktionen gewinnt die strengste.
- Eine Regel **fügt nur Einschränkungen hinzu**: Sie läuft nach den Prüfungen
  des Kerns. Zählungen, Korrekturen und Stornierungen
  (`UNBLOCKABLE_MOVEMENTS`) werden nie blockiert.
- Grenzen: 2.000 Schritte pro Regel und `rules.eval_budget_ms` (300 ms) pro Punkt.
  Scheitert eine Regel, entscheidet `onError`: `ignore` (wird protokolliert, es geht weiter) oder
  `block` (hält mit klarer Meldung an, Code `rule_error`).
- `rules.enabled` schaltet im Notfall alle ab.
- Stabile Fehlercodes für Integrationen: `rule_blocked` (409),
  `rule_needs_data` (422, mit den fehlenden Feldern; man versucht es erneut und schickt
  `ruleData` mit) und `rule_error`.

### 8.4 Regeln im Code

Für das, was mit JSON nicht reicht (zählen, summieren, zwei Felder vergleichen, eine andere
Tabelle lesen), gibt es `registerCodeRule({ code, name, hook, priority, onError, evaluate })`.
`evaluate` bekommt `{ get, orgId, hook, db }` und liefert Aktionen aus demselben
Katalog; es durchläuft dieselben Schutzmechanismen. Vollständiges Beispiel in
`src/local/ejemplo-regla.ts` (höchstens zwei SKU pro Kommissionierplatz) und sein Test
„ejemplo: máximo 2 artículos distintos por ubicación de surtido“. Das Rezept
steht in [17.4](#174-eine-regel-im-code).

## 9. LPN und Ladeeinheiten

```mermaid
flowchart TD
  A(["Ware kommt in eine LPN"]) --> B{"LPN abgeschlossen, versendet<br/>oder storniert?"}
  B -->|ja| X1["Wird abgelehnt"]
  B -->|nein| C{"Mischung von Artikel, Charge oder<br/>Mandant erlaubt?"}
  C -->|nein| X2["Wird mit der Einstellung abgelehnt, die es verhindert"]
  C -->|ja| D{"Ist die LPN weiter auf nur einem Lagerplatz?"}
  D -->|nein| X3["Wird abgelehnt: verzögerter Trigger"]
  D -->|ja| E(["Saldo mit dieser lpn_id"])
```

`core/lpn.ts`, `core/pallet.ts`, `modules/containers.ts`, Migration
`100_contenedores.sql`.

- Eine **LPN** ist das Etikett einer physischen Ladeeinheit: Palette, Karton, Box, Gitterbox
  oder Container. Sie kann in einer anderen stecken (`parent_lpn_id`, mit `nest_rank` des
  Typs: Karton 1 in Gitterbox 2 auf Palette 3 in Container 4).
- Das **Detail der LPN** (Artikel, Charge, Seriennummer, MHD, Mandant, Menge) ist
  keine eigene Tabelle: Es sind die Salden mit dieser `lpn_id`. Es gibt keine zwei Journale, die
  abgestimmt werden müssen.
- Eine LPN steht auf **nur einem Lagerplatz** (verzögerter Trigger auf den Salden und
  sofortige Prüfung in `applyMovement`). Abgeschlossen, versendet oder storniert
  nimmt sie keine Ware an.
- Einstellbare Mischungen: `lpn.allow_mixed_items`, `lpn.allow_mixed_lots` und für
  Mandanten, pro Organisation, Lager, Mandant, Klasse oder Artikel.
- `wms.carton_type` ist der Katalog der Ladeeinheitstypen mit Innenmaßen,
  Höchstgewicht, Tara, maximaler Ladehöhe und der Norm, aus der
  die Maße stammen (GMA-Palette 48×40 in, Europalette 1200×800 mm …).
- `core/pallet.ts` berechnet TI×HI (Kartons pro Lage und Lagen pro Palette), Höhe und
  Gewicht der beladenen Palette; es sind reine Funktionen, getestet mit echten Maßen.
- SSCC-Etiketten (GS1) in ZPL, geprüft von `labels/zpl.ts`, bevor sie
  an den Drucker gehen.
- Der feste Text des Etiketts kommt in der Sprache der Installation
  (`textoEtiqueta()` in `src/idiomas/index.ts`); auf Chinesisch oder Japanisch kommt er auf
  Englisch, weil die Schrift `^A0`, die alle Etiketten nutzen, diese
  Zeichen nicht enthält. Eine auf Chinesisch oder Japanisch geschriebene Angabe erscheint auf
  einem Drucker ohne diese Schrift leer oder als Kästchen; die Vorschau auf dem Bildschirm sieht dagegen richtig aus.

## 10. Ereignisse, Outbox und Worker

```mermaid
flowchart LR
  A(["Befehl: ctx.emit"]) --> B[("outbox_event,<br/>in derselben Transaktion")]
  B --> C["Worker jede 1 s:<br/>500 mit SKIP LOCKED"]
  C --> D["Abonnenten onEvents"]
  D --> E[("job: webhook.deliver …")]
  E --> F{"Zugestellt?"}
  F -->|ja| G(["Veröffentlicht"])
  F -->|nein| H["Neuer Versuch mit wachsender<br/>Wartezeit, bis 1 h"]
  H --> E
  A -.->|Rollback| X(["Das Ereignis hat nie existiert"])
```

`ctx.emit` fügt innerhalb der Transaktion des Befehls in `wms.outbox_event` ein.
Der Worker (`worker.ts`) läuft im selben Prozess (oder separat mit
`WORKER_ONLY=true`; `WORKER=false` schaltet ihn in einem Prozess ab) und hat drei Zyklen:

| Zyklus | Alle | Was er macht |
|---|---|---|
| `audit` | 3 s | Versiegelt das ausstehende Audit-Log |
| `outbox` | 1 s | Nimmt bis zu 500 Ereignisse mit `FOR UPDATE SKIP LOCKED`, gibt sie an die Abonnenten (`onEvents`) und markiert sie als veröffentlicht |
| `jobs` | 1 s | Nimmt einen Job aus `wms.job` mit `SKIP LOCKED`, führt ihn aus und versucht es mit wachsender Wartezeit erneut (bis 1 h) |

Dazu kommen die periodischen Aufgaben, registriert mit `registerPeriodic`
(`storage-snapshot` stündlich für die 3PL-Abrechnung, `edi-folder` jede Minute).
Registrierte Jobs: `webhook.deliver`, `inbox.reprocess`, `import.validate`,
`import.apply`. Warum das alles in Postgres lebt und nicht in Redis oder einem Broker:
[ADR 0007](../../../adr/0007-worker-de-trabajos-en-postgres.md).

Um aus einem Befehl einen Job einzureihen, füge mit `ctx.tx` in `wms.job` ein: Der Job
existiert nur, wenn der Befehl bestätigt wird.

## 11. Integrationen

Der vollständige Weg einer externen Nachricht (Signatur, Duplikate, Zuordnung,
Prüfung und Neuverarbeitung) steht in [docs/diagramas.md, 2](../../../diagramas.md#2-una-instrucción-externa).
Kurz:

```mermaid
flowchart LR
  A(["Nachricht mit Umschlag"]) --> B{"Signatur und ID?"}
  B -->|falsch oder doppelt| X(["Wird abgelehnt oder liefert das Original"])
  B -->|in Ordnung| C{"Aktive Zuordnung?"}
  C -->|nein| R["Braucht Prüfung"]
  C -->|ja| D(["Ein Befehl mit der ID als Schlüssel"])
  R -->|korrigieren und neu verarbeiten| C
```

Zusammenfassung; die Details mit `curl`-Beispielen stehen in
[docs/integraciones.md](../../../integraciones.md).

- **Eingangskorb mit Umschlag**: `POST /api/integrations/<endpoint>/messages` mit
  `X-Almacen-Message-Id` (eindeutig), `X-Almacen-Message-Type` mit Version
  (`pedido@1`) und optionaler HMAC-Signatur mit Datum. Der Typ wählt eine **versionierte
  Zuordnung**, die das JSON in einen Befehl übersetzt; ohne Zuordnung bleibt die Nachricht
  mit dem Grund als fehlgeschlagen stehen. Dieselbe ID wird einmal verarbeitet.
- **JSON**: deklarative Zuordnung (`integrations/mapping.ts`) mit `path`, `const`,
  `map`, `default`, `required`, Typen und Arrays.
- **EDI X12** (`integrations/x12.ts`, `x12-load.ts`): Eingehend 940 und 943; ausgehend
  945, 856, 944 und 846 per Webhook mit `format: "x12"`. Eingebundener SFTP-Ordner in
  `EDI_INBOX_DIR`.
- **CSV und XLSX**: Migration mit Vorlagen, generiert aus dem Schema jedes
  importierbaren Befehls (`integrations/xlsx.ts`, `modules/imports.ts`), und exportierbare
  eigene Berichte (`/api/reports/:id/export`).
- **Webhooks** signiert, nur `https`, ohne internes Netz außer bei
  `WEBHOOK_ALLOW_PRIVATE=true`, ohne Weiterleitungen zu folgen.
- Eine Integration läuft mit den Berechtigungen ihres API-Schlüssels und kann keine
  destruktiven Befehle auslösen.

### 11.1 Externe Geräte (Scanner, Drucker, Waagen, RFID, Förderbänder, Sprache, Lichter und Roboter)

```mermaid
sequenceDiagram
  participant E as Gerät oder Gateway
  participant W as WMS
  E->>W: POST /api/devices/events mit Token aad_
  W-->>E: results pro Ereignis: ok, duplicate, rejected oder error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: offene Aufträge: print, divert, robot_order, test
  E->>W: POST /api/devices/commands/ID/ack ok oder Grund
  Note over W: kein ack rechtzeitig: Ausnahme und Ereignis device.alert
  Note over E,W: 60-mal falsches Token in einer Minute: 429
```

Das WMS spricht nicht das Protokoll jedes Geräts: Es spricht einen **Vertrag** (Paket
`@almacen/device-contract`, `apps/device-contract/src/index.ts`). Das Gateway
(`apps/gateway`) oder das Gerät selbst übersetzen zwischen diesem Vertrag und HID, seriell,
TCP, MQTT, OPC UA, Modbus oder VDA 5050.

Dieser Abschnitt ist die **Serverseite**. Wie man Gateway, SDK installiert und konfiguriert
und das Leitungsformat für andere Sprachen steht im
[Gerätehandbuch](../../../manuales/equipos/README.md); Roboter, SPS, Lichter und Sprache in
[Automatisierung](../../../manuales/equipos/automatizacion.md); Registrieren und Testen über die
Seite im Administrationshandbuch (13.3 und 13.4).

- **Ereignisse** (Gerät → WMS): `heartbeat`, `scan`, `weight`, `rfid_read`,
  `divert_confirm`, `light_ack`, `voice_confirm`, `robot_state`,
  `command_result`.
- **Aufträge** (WMS → Gerät): `print`, `tare`, `divert`, `light_on`,
  `light_off`, `speak`, `robot_order`, `test`.
- Jede Nachricht trägt `id` (uuid), `deviceCode` und `at` (ISO 8601). Eine wiederholte
  `id` dupliziert nichts.

**Registrierung und Token.** `device.register` (Berechtigung `device.manage`) speichert Typ,
Protokoll, Konfiguration **ohne Geheimnisse** (lehnt Schlüssel wie `password`,
`token`, `apiKey` ab), zugewiesene Bedienperson, Station (Lagerplatz) und Gateway. Es liefert
das Token (`aad_…`) **ein einziges Mal**: In der Datenbank bleibt nur sein `sha256`, und im
Befehlsprotokoll wird das Ergebnis als `[oculto]` gespeichert
(`secretResultFields` in `core/registry.ts`; gilt auch für `apikey.create`
und `apikey.rotate`). `device.rotate_token` gibt ein neues aus und kann das
alte noch einige Minuten gültig lassen (`graceMinutes`). `device.archive` sperrt das Token
sofort und storniert seine offenen Aufträge.

**Wer ausführt.** Jedes Gerät hat einen „technischen Benutzer“: einen Akteur vom Typ
`device` (`security/actors.ts`, `deviceActorOf`) mit minimalen Berechtigungen je nach
Typ (`DEVICE_PERMISSIONS`: Lichter und Sprache dürfen `pick.confirm` und `pick.short`;
Roboter `replenish.confirm` und `putaway.confirm`) und Geltungsbereich nur in seinem Lager.
`command_log.actor_kind = 'device'` und `actor_id = device.id`.

**Routen** (`http/devices.ts`, authentifiziert mit `Authorization: Bearer aad_…`):

| Route | Was sie macht |
|---|---|
| `POST /api/devices/events` | Liste von Ereignissen (max. 500). Antwort `{ results: [{ id, status, result?, error? }] }` mit `ok`, `duplicate`, `rejected` oder `error` pro Ereignis. |
| `GET /api/devices/commands?wait=25` | Offene Aufträge des Geräts und der Geräte, die es als Gateway anbindet. Long Polling bis 25 s; antwortet, sobald einer eingereiht wird. |
| `POST /api/devices/commands/:id/ack` | `{ ok, reason? }`. Ein wiederholtes ack ändert nichts; ein ack für einen abgelaufenen Auftrag ergibt 409. |
| `POST /api/device-tools/test/:code?wait=10` | (Sitzung einer Person) sendet `test` und wartet auf die Antwort: `{ ok, status, latencyMs, message }`. |
| `GET /api/me/device-input?after=<id>&wait=20` | (Sitzung einer Person) was ihr Ringscanner, ihre Waage oder ihr RFID-Leser an ihren Handscanner geschickt hat. |

Limit **pro Gerät** (`DEVICE_RATE_LIMIT_PER_MINUTE`, 1200): Ein Gateway mit
vielen Geräten kommt von einer einzigen IP, deshalb nutzen diese Routen nicht das Limit pro
IP. Damit niemand Tokens blind durchprobiert, ergeben 60 falsche Tokens in einer Minute
von derselben IP den Fehler 429, bis die Minute vorbei ist. Ein Gateway (`gatewayCode` beim Registrieren) spricht für seine Geräte mit **einem**
Token; ein Ereignis eines Geräts, das nicht zu ihm gehört (oder zu einer anderen Organisation), wird
mit `unknown_device` abgelehnt.

**Beispiele mit curl** (das Token steht in einer Umgebungsvariablen, nie in einer
Datei des Repos):

```sh
export AAD_TOKEN=aad_...   # das, das device.register angezeigt hat
# Ein Scan des Ringscanners ESC-07
curl -s -X POST http://localhost:8080/api/devices/events \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' \
  -d '[{"id":"'$(uuidgen)'","deviceCode":"ESC-07","at":"'$(date -u +%FT%TZ)'","type":"scan","data":"A-01-01-01"}]'
# Aufträge abholen (wartet bis zu 25 s)
curl -s "http://localhost:8080/api/devices/commands?wait=25" -H "Authorization: Bearer $AAD_TOKEN"
# Einen Auftrag bestätigen (oder mit Grund ablehnen)
curl -s -X POST http://localhost:8080/api/devices/commands/<id>/ack \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' -d '{"ok":false,"reason":"sin papel"}'
```

**Wie jedes Ereignis mit dem Geschäft verbunden wird** (`modules/devices.ts`). Jedes Ereignis
kommt als interner Befehl `device.event` mit dem Idempotenzschlüssel
`device-event:<id>` herein und ruft die bestehenden Befehle mit `ctx.call` auf: keine
duplizierte Logik.

| Ereignis | Was es macht |
|---|---|
| `scan` | Scanner mit zugewiesener Bedienperson: geht in die Warteschlange ihres Handscanners (`wms.device_input`, Abfrage `me.device_input`). Im Tunnelmodus (`config.mode = "tunnel"` oder Typ `conveyor`): sucht den Karton oder die LPN; ist der Karton geschlossen, fordert es die Ausschleusung beim Sorter an. |
| `weight` | Letztes Gewicht des Geräts (`view.station_weight`); ist es stabil und hat die Waage eine Bedienperson, geht es an deren Handscanner (Packen und Annahme nach Gewicht, `actualWeightKg`). |
| `rfid_read` | Jeder EPC: SGTIN-96 → GTIN-14 → `item_barcode` (`devices/sgtin.ts`, mit Tests) oder LPN über `lpn.epc` (`lpn.epc_set`). Zusammenfassung pro SKU mit Seriennummern, LPN und Unbekannten, an den Handscanner der Bedienperson. |
| `divert_confirm` | Speichert die Bahn in `container.sorter_lane`; bei `ok: false` oder wenn es den Karton nicht gibt, öffnet es eine Ausnahme `divert_failed`. |
| `light_ack` | Nimmt das älteste unbestätigte Licht in diesem Fach und führt sein `onConfirm` aus (`pick.confirm`, dasselbe wie am Handscanner); bei `short` oder geringerer Menge `pick.short`. |
| `voice_confirm` | Versteht „listo 5“, „cinco“, „corto 2“ (`devices/voz.ts`), prüft, ob die Aufgabe zu dieser Bedienperson gehört, und ruft `pick.confirm`/`pick.short` auf; antwortet mit einem Auftrag `speak`. Schlägt es fehl, sagt es auch das per Sprache. |
| `robot_state` | Vermerkt den Zustand in der Aufgabe; `arrived` am Ziel bestätigt mit `replenish.confirm` oder `putaway.confirm`; `error` öffnet eine Ausnahme `robot_error`. |
| `command_result` | Wie das ack über HTTP. |

**Aufträge, die das Geschäft anstößt** (`modules/devices-core.ts`), innerhalb der
Transaktion des Befehls, der sie anstößt; mit der mehrstufigen Konfiguration wird
entschieden, welches Gerät jedes Lager, jede Zone oder Station nutzt:

| Wann | Auftrag | Einstellung |
|---|---|---|
| `pack.close` | `print` (ZPL des Kartons) | `devices.print_on_pack_close` + `devices.label_printer` (Lager, Zone, Lagerplatz/Station, Mandant) |
| `label.print` mit dem Code eines Druckergeräts | `print` | — |
| `pack.close` und Scan im Tunnel | `divert` mit Bahn | `devices.sorter` (Lager, Zone) und `devices.sorter_lanes` (`{ "DHL": "3", "*": "9" }`, ohne Bahn → `EXC`) |
| Beim Anlegen von Kommissionieraufgaben (`wave.release`, `order.release`) | `light_on` pro Lagerplatz | `devices.light_module` (Zone oder Lagerplatz) |
| Einlagerungs-, Nachschub- oder Umlagerungsaufgabe, die aus einer Zone mit Robotern kommt | `robot_order` (die Aufgabe wird der Flotte zugewiesen) | `devices.robot_fleet` (Lager, Zone); verteilt wird sie vom Worker mit `device.dispatch_robots` alle 3 s |
| Sprachantwort | `speak` | — |

Hat die Organisation keine Geräte eines Typs, machen die Hooks keine zusätzliche
Abfrage: Die aktiven Gerätetypen werden 5 s im Speicher gehalten
(`activeKinds`) und beim Registrieren, Ändern oder Archivieren eines Geräts vergessen. Gemessen
mit `pnpm bench -- --rf` (`BENCH_SCALE=0.1`): `pack.close` bleibt bei 21
Abfragen und 12 Roundtrips, wie vor dieser Welle.

**Ablauf und Warnungen.** Einen Auftrag ohne ack innerhalb von `devices.ack_timeout_seconds`
(standardmäßig 120, pro Lager) markiert der Worker als abgelaufen
(`device.expire_commands`, alle 5 s), öffnet eine Ausnahme `command_expired` und
veröffentlicht das Ereignis `device.alert` (nützlich für Webhooks). Ein gesendeter Auftrag ohne
ack nach 20 s wird erneut gesendet (gleiche `id`).

**Tabellen** (Migration `190_equipos.sql`, RLS pro Organisation, ohne DELETE):
`device`, `device_presence` (letztes Signal und Gewicht), `device_command`,
`device_journal` (Protokoll, in das **nur angehängt** wird: jedes Ereignis und jeder Schritt jedes
Auftrags), `device_input` (Warteschlange pro Bedienperson, nur anhängen) und `device_exception`.
Abfragen: `view.devices`, `view.device_activity`, `view.device_command`,
`view.device_exceptions`, `view.station_weight`, `me.device_input`.

**Tests**: `apps/server/test/equipos.test.ts` nutzt ein „Attrappen-Gerät“ (einen
HTTP-Client mit dem Token) für jedes Ereignis und jeden Auftrag sowie die Fehler: falsches,
rotiertes oder archiviertes Token, wiederholtes Ereignis, Ereignis einer anderen Organisation, abgelaufener
Auftrag, verspätetes ack und Brute Force auf Tokens.
`apps/server/test/equipos-cable.test.ts` testet den kompletten Weg ohne
Hardware: der Server lauscht auf einem echten Port, das SDK
(`@almacen/device-sdk`) und das komplette Gateway (`@almacen/gateway`) mit
simuliertem Drucker und simulierter Waage, einschließlich des Tests im Assistenten
(`/api/device-tools/test`).

**Produktions-Image.** Der Vertrag wird nach JS kompiliert (`pnpm -r build`), und das
Image nutzt ihn mit `NODE_OPTIONS=--conditions=almacen-dist` (Node führt kein
TypeScript innerhalb von `node_modules` aus). In Entwicklung und Tests wird der
Quellcode genutzt.

## 12. API und OpenAPI

| Route | Was sie macht |
|---|---|
| `POST /api/commands/:nombre` | `{ input, dryRun?, idempotencyKey?, ruleData? }`; 200 `done`/`dry_run`, 202 `pending_approval` |
| `POST /api/queries/:nombre` | `{ input }`, nur lesend |
| `GET /api/meta` | Befehle, Abfragen und Einstellungen mit JSON Schema und ob du sie nutzen darfst |
| `GET /api/openapi.json` | OpenAPI 3.1, generiert aus der Registry (auch in `docs/openapi.json`) |
| `GET /api/health` | Health-Check (Abfrage `SELECT 1`) |
| `POST /api/auth/login`, `logout`, `change-password` | Sitzung |
| `GET /api/setup/status`, `POST /api/setup` | Erster Start im Web (nur mit `SETUP_TOKEN`) |
| `POST /api/integrations/:endpoint/messages` | Eingangskorb der Integrationen |
| `GET /api/import/template/:comando`, `POST /api/import/parse`, `GET /api/import/:lote/errors.csv` | Migration |
| `POST /api/reports/export`, `GET /api/reports/:id/export` | Berichte in XLSX oder CSV |
| `POST /api/ai/ask`, `propose`, `suggest-mapping`, `explain` | Assistent (standardmäßig aus) |
| `POST /api/audit/verify` | Verifiziert die Kette des Audit-Logs |
| `GET /api/doctor` | Sicherheitsdiagnose der Installation |

Authentifizierung: Sitzungscookie (`SameSite=Strict`, mit dem Header
`x-almacen-csrf: 1` im Browser) oder `Authorization: Bearer` mit Sitzungstoken
oder API-Schlüssel (`aa_…`). Die Rollen in `security.mfa_required_roles`
(standardmäßig `admin`) müssen MFA aktiviert haben, um Befehle zu nutzen.

Fehler: `{ error: { code, message, details } }`. Codes: `invalid` (422),
`not_found` (404), `forbidden` (403), `conflict` (409), `rule_blocked` (409),
`rule_needs_data` (422), `rule_error` (409), `too_large` (413), `internal`
(500, das Detail geht ins Log und nicht an den Client).

HTTP-Abwehr (`http/security.ts`): strikte CSP, `X-Frame-Options: DENY`,
`nosniff`, `Referrer-Policy: no-referrer`, HSTS in Produktion, maximaler Body
30 MB, `RATE_LIMIT_PER_MINUTE` pro IP und `LOGIN_RATE_LIMIT` pro 15 Minuten.

## 13. Web-App (PWA)

React 19, Vite 6 und `vite-plugin-pwa` (lässt sich unter Android, iOS,
Windows, macOS und Linux als App installieren und aktualisiert sich selbst). Der Server liefert sie aus
`WEB_DIST` aus; in der Entwicklung läuft Vite auf Port 5173.

### 13.1 Seiten

Eine Seite pro Datei in `apps/web/src/pages/`, Route und Menüeintrag in
`App.tsx` (der Eintrag erscheint nur, wenn `can('<permiso>')`). Die Seite
**Befehle** erzeugt aus dem JSON Schema jedes Befehls ein Formular
(`components/SchemaForm.tsx`), sodass man nicht für jeden eine Seite von Hand
braucht, nur für die tägliche Arbeit.

![Befehle: aus dem Schema generiertes Formular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

### 13.2 Deklarative RF-Seiten

```mermaid
flowchart TD
  A(["BASE_FLOWS in modules/ui.ts"]) --> B["Varianten ui.rf_variants,<br/>geprüft mit validateVariant"]
  B --> C["RfRunner zeichnet den Schritt"]
  C --> D["rf-engine: isVisible, autoAnswer,<br/>nextIndex, parseGs1"]
  D --> E{"Nächster Schritt sichtbar?"}
  E -->|ja| C
  E -->|nein| F["Sendet den Befehl des Ablaufs"]
  F --> G(["renderDone: was erledigt wurde"])
  D -.->|ohne Netz| H["Fragt alle Schritte ab"]
```

Die Terminalabläufe (Annehmen, Einlagern, Kommissionieren, Zählen, Umlagern, Beladen,
Palette aufbauen …) sind **Daten** in `BASE_FLOWS` von `modules/ui.ts`: welchen Befehl
sie aufrufen und was jeder Schritt abfragt (`scan`, `number`, `text`, `date`, `choice`), ob
der Schritt optional ist, welcher Wert der Aufgabe beim Scannen erwartet oder vorgeschlagen wird,
ob er sich wiederholt und ob Scannen Pflicht ist. `apps/web/src/rf/RfRunner.tsx` zeichnet sie.

Unternehmen legen **Varianten** ohne Code an (Einstellung `ui.rf_variants`, pro
Organisation oder Lager): Reihenfolge, Texte und Standardwerte ändern, Schritte
ausblenden oder doppelte Erfassung verlangen. Für größere Änderungen (Schritte hinzufügen oder
entfernen, ein anderer Befehl, neue Abläufe) gibt es den Ablauf-Designer
([13.8](#138-ablauf-designer-format-prüfung-und-versionen)); die Abfrage
`view.rf_flows` (in `modules/flows.ts`) führt das dort Veröffentlichte mit diesen Abläufen zusammen. `validateVariant` verhindert, eine
Pflichtangabe ohne Standardwert zu entfernen oder Felder zu erfinden, die der Befehl nicht kennt;
eine ungültige Variante wird nicht gespeichert.

**Gemeinsame Schritt-Engine.** Welche Seite als Nächstes kommt, entscheidet
`modules/rf-engine.ts`, das **unverändert kopiert** in
`apps/web/src/rf/engine.ts` liegt (der Test `rf-pasos.test.ts` schlägt fehl, wenn sie auseinanderlaufen;
änderst du die eine, kopiere die andere). Es sind reine Funktionen: `isVisible` (Schritte mit
`showIf`, zum Beispiel `item.lot`, `task.lot_code`, `result=partial`,
`changed:toLocationCode`, und Schritte `extra` hinter **Mehr Angaben**),
`autoAnswer` (eine einzige Option, Menge 1 aus der Aufgabe), `nextIndex`,
`parseGs1`/`gs1Values` (GS1-128-Etiketten), `renderDone` (die Meldung, was
erledigt wurde, Vorlage `done` des Ablaufs) und `walk`, das einen Ablauf mit einem Fall durchläuft und
Seiten, Scans und Tastendrücke zählt. Die Abkürzungen, die jedes Lager nutzt, sind
die Einstellung `ui.rf_speed` (Abfrage `view.rf_speed`); was der gescannte Artikel
mitbringt, liefert `view.rf_scan` (mit `receiptId` auch, was vom Lieferavis noch fehlt).
Ohne Netz weiß der Handscanner nicht, was der Artikel mitbringt, und fragt alle Schritte ab.

`src/docs/rf-pasos.ts` definiert die gemessenen Fälle (Normalfall und Ausnahmen) und
baut die Vorher-nachher-Tabelle; `pnpm docs:generate` schreibt sie ins Benutzerhandbuch
zwischen die Marken `<!-- rf-pasos:inicio -->` und `<!-- rf-pasos:fin -->`, und
`pnpm docs:check` (CI) schlägt fehl, wenn sie veraltet ist. `test/rf-pasos.test.ts` vergleicht
jeden Fall mit einem Budget: Erhöht eine Änderung eine Zahl absichtlich,
aktualisiere das Budget und generiere die Tabelle neu.

| RF-Menü | Schritt einer Umlagerung |
|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="220" alt="RF-Menü auf dem Handy"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="220" alt="Schritt beim Umlagern auf dem Handy"> |

### 13.2.1 Eigene Ansichten der Tabellen

`DataTable` (`components/ui.tsx`) nutzt `useTableView` (`components/ViewBar.tsx`):
sichtbare Spalten und ihre Reihenfolge, Filter pro Spalte, Suche und Sortierung. Der Schlüssel
der Tabelle ist `viewKey` oder der `name`, wenn er fest ist (`inventario`, `olas` …;
Namen mit Codes in Großbuchstaben speichern keine Ansichten). `viewKey={false}` schaltet sie
ab. Die Ansichten liegen in `wms.view_pref` (Migration 180: RLS pro
Organisation, ohne DELETE, werden archiviert) und werden mit `view_pref.save`,
`view_pref.archive` und `view.view_prefs` verwaltet (`modules/view-prefs.ts`, registriert
aus `registerUi`). Die Web-App fragt alle Ansichten der Person einmal pro
Sitzung ab (`lib/viewPrefs.ts`) und speichert sie in der lokalen Kopie, um sie ohne Netz zu zeigen.
Eine Ansicht ist persönlich (`user_id`) oder gehört zu einer Rolle (`role_id`, verlangt
`view_pref.role_default`); beim Öffnen kommt zuerst die Startansicht der Person, dann die
ihrer Rolle, dann die Tabelle im Standardzustand.

### 13.3 Offline-Warteschlange

```mermaid
flowchart LR
  A(["Befehl aus der PWA"]) --> B{"Beim Server angekommen?"}
  B -->|ja| C(["Normale Antwort"])
  B -->|kein Empfang| D[("IndexedDB mit dem<br/>Idempotenzschlüssel")]
  D --> E["Netz wieder da: sendet erneut"]
  E --> F{"Antwort"}
  F -->|done oder replayed| C
  F -->|Konflikt| G(["Bleibt unter Nicht gesendet<br/>als Konflikt, geht nicht verloren"])
```

`lib/offline.ts` (IndexedDB). Kommt ein Befehl mangels Empfang nicht an, wird er
mit seinem Idempotenzschlüssel gespeichert und erneut gesendet, sobald das Netz wieder da ist; die Seite
**Nicht gesendet** zeigt die Warteschlange. Lehnt der Server ihn ab, weil eine andere Person
dasselbe schon getan hat, bleibt er als Konflikt stehen und geht nie stillschweigend verloren. Außerdem
speichert sie die letzte Kopie der Aufgaben und Abläufe, damit man ohne
Empfang weiterscannen kann. Das testet `apps/e2e/tests/sin-red.spec.ts`.

### 13.4 Scanner

```mermaid
flowchart LR
  A(["Eingabe ins Feld"]) --> B{"Woher kommt sie?"}
  B -->|Handscanner: Millisekunden pro Taste| C["Scan"]
  B -->|menschliche Tastatur| D{"Verlangt der Ablauf Scannen?"}
  D -->|ja| X["Wird abgelehnt"]
  D -->|nein| C
  B -->|Kamera| E{"Gibt es BarcodeDetector?"}
  E -->|ja| C
  E -->|nein| F["ZXing bei Bedarf"]
  F --> C
```

- **RF-Handscanner** (Zebra mit DataWedge, Honeywell, jeder Leser im
  Tastaturmodus): schreibt den Code und sendet Enter. `rf/ScanField.tsx` unterscheidet den
  Handscanner (Millisekunden pro Taste) von jemandem, der tippt; wo der Ablauf Scannen
  verlangt, lehnt es Getipptes ab.
- **Kamera**: `lib/scanner.ts` nutzt `BarcodeDetector` des Browsers (Chrome unter
  Android) und, falls nicht vorhanden, ZXing (Safari, Firefox), das erst geladen wird, wenn es
  gebraucht wird. Liest Code 128, EAN-13/8, UPC-A, QR, Data Matrix, Code 39 und ITF.

### 13.5 Themen

Die Einstellung `ui.theme` (Organisation oder Lager) legt Farben, Schriftart,
Eckenrundung und Dichte fest; das Schema in `modules/ui.ts` verlangt WCAG-AA-Kontrast (4.5:1).
Die Presets liegen in `apps/web/src/lib/themes.ts`: grafito (Standard),
bosque, océano, arena, noche und die Branchenthemen botica, glaciar, pasarela, taller,
obra und mercado. Um eines hinzuzufügen: das Preset in `themes.ts` und seinen Namen im
`enum` von `preset` in `themeSchema`.

Themenschicht (Welle 6): Alle Tokens (Farben, Schriftart, Abstände,
Radien, Schatten und Mindestgrößen) stehen im Block `:root` von
`apps/web/src/styles.css`, und die Komponenten nutzen nur `var(--...)`. Darüber liegt
das **Themenpaket** (Einstellung `ui.theme_package`: freie Variablen und begrenztes
CSS), das ohne Neukompilieren geladen wird und durch `validarPaqueteTema` läuft
(`src/core/theme-package.ts`, exakte Kopie in `apps/web/src/lib/themePackage.ts`;
CLI `pnpm tema:validar archivo.json`). Die Mindestgrößen und der Fokus sind
geschützt. Die E2E-Tests suchen Rollen und Namen, keine Klassen. Format,
Regeln und Prompt für eine KI: [Themenhandbuch](../../../manuales/temas.md).

### 13.6 Desktop-App (optional)

`apps/desktop` verpackt dieselbe PWA mit Tauri 2 für Windows, macOS und Linux:
Eine lokale Seite fragt einmal nach der Adresse des Servers, danach lädt das Fenster
die PWA von dort (Oberfläche, Updates und Sitzung wie im
Browser). Es ergänzt Autostart mit dem System und eine einzige Instanz. Die Seiten
des Servers haben keinen Zugriff auf native Funktionen
(`src-tauri/capabilities/default.json`). Es ist kein pnpm-Paket: Es wird mit
`cargo tauri build` kompiliert und braucht die Systembibliotheken jeder Plattform
(Schritte in [apps/desktop/README.md](../../../../apps/desktop/README.md)). Vorteile
gegenüber der installierten PWA (USB-Drucker, serielle Ports, Autostart) und Kosten
(Codesignatur, Installer pro Plattform) im
[ADR 0009, Teil 2](../../../adr/0009-rust-rutas-calientes.md#parte-2-app-de-escritorio-con-tauri-2).

### 13.7 Barrierefreiheit

Ziel WCAG 2.2 AA. Einstellungen pro Person in `lib/a11y.ts` (gespeichert mit
`me.set_accessibility` in `wms.app_user.a11y_prefs`, Migration 150), Ansagen
mit `aria-live` in `lib/announce.ts`, Sprache in `lib/voice.ts` und
`rf/VoiceAssist.tsx`, Sitzungshinweis in `components/SessionTimer.tsx` gegen
`GET /api/auth/session` und `POST /api/auth/session/extend` (absolute Grenze von
7 Tagen, protokolliert als `auth.session_extend`). Der Test
`apps/e2e/tests/accesibilidad.spec.ts` führt axe aus (`@axe-core/playwright`) und
schlägt bei ernsten oder kritischen Verstößen fehl. Alles in
[../accesibilidad.md](../../../manuales/accesibilidad.md).

### 13.8 Ablauf-Designer: Format, Prüfung und Versionen

Die Seite **Ablauf-Designer** (`apps/web/src/pages/Disenador.tsx`) bearbeitet
die Abläufe des Handscanners als Diagramm. Die Logik liegt im Server:

| Datei | Was sie enthält |
|---|---|
| `modules/flow-design.ts` | Format (`definitionSchema`), reine Prüfung (`validateFlow`), Diagramm (`buildGraph`, `toMermaid`), reiner Probelauf (`rehearse`) und Dokumentationsseite (`flowDoc`) |
| `modules/flows.ts` | Befehle `flow.validate`, `flow.rehearse`, `flow.save_draft`, `flow.publish`, `flow.rollback`; Abfragen `view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog` und `view.rf_flows` (was der Handscanner ausführt) |
| `modules/command-designs.ts` | Makros (`macro.*`, `view.macros`, `view.macro_versions`) und Befehlstexte (`command_text.*`, `view.command_texts`) |
| `modules/design-store.ts` | Versionen in `wms.design_version` (Migration 260) |
| `docs/flujos-rf.ts` | Generierte Referenz und Diagramme des Benutzerhandbuchs |

```mermaid
flowchart TD
  A(["Definition aus dem Designer"]) --> B["flow.validate<br/>validateFlow + Befehle der Registry"]
  B --> C{"Fehler?"}
  C -->|ja| D["Probleme mit Schritt und Index"]
  C -->|nein| E["flow.save_draft<br/>neue Version (draft)"]
  E --> F["flow.publish<br/>prüft erneut, zieht die vorige zurück,<br/>erzeugt doc_md"]
  F --> G["view.rf_flows<br/>Lager → Organisation → Werk + Variante"]
  G --> H(["RfRunner und rf-engine<br/>(dieselbe Engine wie das Diagramm)"])
  F -.-> I["flow.rollback<br/>auf eine Version oder auf Werk"]
```

**Format einer Definition** (was `wms.design_version.definition` speichert):

```json
{
  "title": "Mover a cuarentena", "icon": "🧪", "command": "inventory.move", "basadoEn": "move",
  "steps": [
    { "field": "fromLocationCode", "label": "Origen", "input": "scan" },
    { "field": "sku", "label": "Artículo", "input": "scan" },
    { "field": "qty", "label": "Cantidad", "input": "number", "validation": { "min": 1, "max": 500 } },
    { "field": "toLocationCode", "label": "Destino", "input": "scan" },
    { "field": "status", "label": "Estado", "input": "choice", "options": ["quarantine"], "hidden": true, "default": "quarantine", "optional": true }
  ],
  "done": "Movidas {qty} de {sku} a cuarentena.",
  "reglas": ["CUARENTENA-ZONA"],
  "escaneosQuitados": [{ "field": "...", "motivo": "por qué se quitó este escaneo" }],
  "oculto": false
}
```

Jeder Schritt nutzt dieselben Eigenschaften wie ein Schritt von `BASE_FLOWS`
(`field`, `label`, `input`, `optional`, `options`, `optionLabels`, `expect`,
`prefill`, `default`, `hidden`, `confirmTwice`, `showIf`, `extra`, `confirm`,
`fill`) plus `validation` (`pattern`, `min`, `max`, `maxLength`, `message`), das
der Handscanner mit `checkValue` aus `rf-engine.ts` prüft, bevor es weitergeht. Was nicht
designt wird, kommt aus dem Werksablauf (`basadoEn` bei neuen Abläufen `x_…`): woher
die Aufgaben stammen (`taskKind`, `taskSource`), der vorherige Schritt (`setup`) und
ob die Positionen zusammengefasst werden (`linesField`). Die Berechtigung des Ablaufs ist die des Befehls.

**Prüfung** (`validateFlow`, mit dem festen Namen `flow.validate`, weil auch
der Chatbot sie nutzt). Sie liefert `{ ok, problemas[], mermaid, grafo, pasos, flujo }`;
jedes Problem bringt `nivel` (`error` oder `aviso`), `codigo`, `mensaje`, `paso`
(Feld) und `indice` mit:

| Code | Was geprüft wird |
|---|---|
| `falta_obligatorio`, `obligatorio_saltable` | Jedes Pflichtfeld der Eingabe (JSON Schema der Registry) wird erfasst oder hat einen Wert. Die automatischen (`warehouseCode`, `taskId`, die ID des vorherigen Schritts, die Positionen) setzt der Handscanner |
| `campo_desconocido`, `campo_automatico`, `paso_repetido` | Der Befehl kennt das Feld; es wird nicht zweimal erfasst |
| `tipo_distinto`, `opcion_invalida`, `sugerido_invalido` | Wird gegen das **zod**-Schema des Befehls getestet (`safeParse` des Felds mit einem Wert vom Typ des Schritts, jede Option und der vorgeschlagene Wert) |
| `patron_invalido`, `rango_imposible`, `rango_mas_amplio`, `largo_mas_amplio` | Die Prüfung des Schritts ist weder unmöglich noch weiter gefasst als die des Befehls |
| `condicion_invalida`, `paso_inalcanzable`, `condicion_sin_efecto` | Die Bedingung `showIf` nutzt Daten, die existieren, und kann an dieser Stelle erfüllt werden (eine später erfasste Angabe erfüllt sie nie) |
| `nodo_inalcanzable`, `ciclo_sin_salida` | Auf dem Graphen von `buildGraph`: Alles ist vom Start aus erreichbar, und von überall kommt man zu „Beenden“ (`graphReach`) |
| `escaneo_fisico`, `escaneo_quitado` | Ein Pflichtscan des Werksablaufs wird nicht entfernt und auch nicht optional, ausgeblendet oder vorbelegt, ohne `escaneosQuitados` mit Grund (bleibt im Audit-Log) |
| `mas_pasos` | Durchläuft mit `walk` die Fälle aus `docs/rf-pasos.ts` für diesen Ablauf und warnt, wenn Seiten, Scans oder Tastendrücke zunehmen (der Test `rf-pasos.test.ts` misst nur die Werksabläufe; ein veröffentlichtes Design bricht ihn nicht, deshalb wird hier gewarnt) |
| `regla_desconocida`, `regla_archivada`, `regla_inactiva`, `regla_no_corresponde`, `regla_dudosa` | Die angehängten Regeln existieren, und ihr Punkt (`PROCESS_COMMANDS`, `location.validate` bei Befehlen, die bewegen, `task.assign` bei Aufgaben) kommt im Befehl vor |
| `version_nueva`, `titulo_repetido`, `variante_reemplazada`, `almacen_propio` | Konflikte: Jemand hat eine andere Version gespeichert (`baseVersion`), ein anderer Ablauf mit demselben Titel im Lager, eine Variante aus `ui.rf_variants`, Lager mit eigenem Design |
| `comando_desconocido`, `comando_no_permitido`, `comando_sin_tarea`, `comando_sin_previo`, `comando_sin_lineas`, `flujo_desconocido`, `falta_base`, `formato` | Der Befehl existiert, gehört nicht zur Administration (`NOT_FROM_RF`) und bekommt die Aufgabe, die ID des vorherigen Schritts oder die Positionen |

Eine eigene Regel anzuhängen ändert nicht, wann sie läuft: Die Regel greift schon in ihrem
Befehl über ihren Geltungsbereich. Der Ablauf **deklariert**, dass er von ihr abhängt; die Prüfung
kontrolliert, dass sie existiert und passt, und das Diagramm zeigt sie.

**Probelauf** (`flow.rehearse`): durchläuft die Definition mit `rehearse` (dieselben
Funktionen `isVisible` und `autoAnswer` wie der Handscanner), baut die Eingabe und testet
den Befehl mit `bus.execute(..., { dryRun: true })` in einer eigenen Transaktion,
die zurückgerollt wird.

**Versionen** (`wms.design_version`, mit RLS pro Organisation, ohne DELETE und einem
Trigger, der verhindert, dass die gespeicherte Definition geändert wird). Jedes `save_draft` fügt
eine Version ein; `publish` prüft sie erneut gegen die Registry und die Regeln von heute, verlangt
`aceptoAvisos`, wenn es Warnungen gibt, zieht die veröffentlichte zurück und speichert `doc_md` (die Seite
aus `flowDoc`); `rollback` mit `toVersion` kopiert diese Definition in eine neue Version
und veröffentlicht sie, ohne `toVersion` zieht es die veröffentlichte zurück. Höchstens eine veröffentlichte
pro Design und Ebene (eindeutiger Index). `publish` und `rollback` verlangen eine Freigabe, wenn
die Einstellung `flows.publish_requires_approval` aktiv ist. `version: "ultima"`
veröffentlicht den letzten Entwurf (das nutzt die Migration zwischen Umgebungen, Abschnitt
`disenos` von `entorno/secciones.ts`).

**Dokumentation, die nicht veraltet.** `pnpm docs:generate` schreibt
`docs/referencia/flujos-rf.md` (die Werksabläufe, die standardmäßig veröffentlicht
sind) und im Benutzerhandbuch ein Diagramm pro Ablauf zwischen den Marken
`<!-- rf-diagrama-…:inicio -->`. Beide kommen aus `buildGraph`, das die
Engine des Handscanners fragt, wie sich jeder Schritt verhält; `pnpm docs:check` schlägt fehl, wenn
jemand einen Ablauf in `ui.ts` ändert, ohne neu zu generieren, und auch, wenn ein neuer
Werksablauf nicht in `FLOW_REGIONS` steht (`src/docs/flujos-rf.ts`). Was eine
Organisation in ihrer Installation veröffentlicht, wird beim Veröffentlichen dokumentiert
(`view.flow_doc`).

**Makros** (`command-designs.ts`): `{ title, description, params[], steps[] }`;
jeder Schritt `{ command, input }`, wobei jeder Wert ein Literal ist, `{ "param": "x" }` oder
`{ "paso": 1, "campo": "lpnCode" }` (ein vorheriger Schritt). `validateMacro` lehnt
destruktive Befehle ab, Befehle mit Freigabe (innerhalb von `ctx.call` würde sie übersprungen) oder
der Administration, fehlende Pflichtangaben, Verweise nach vorn und
Typen, die das zod des Befehls nicht akzeptiert. `macro.run` ruft jeden Schritt mit
`ctx.call` in derselben Transaktion auf: Es prüft die Berechtigung jedes Befehls für
die ausführende Person, und schlägt einer fehl, wird alles zurückgerollt. Es gibt weder Ausdrücke noch Code:
Es werden nur Werte kopiert.

**Was nur in den Code gehört.** Neue Logik (etwas prüfen, das sich nicht
mit einer eigenen Regel ausdrücken lässt, Bestand auf andere Weise bewegen, eine Berechnung),
neue Befehle, neue Aufgabentypen, neue Schritt- oder Bedingungstypen der
Engine des Handscanners und neue Ausnahme-Buttons des Handscanners
(`RF_EXCEPTION_BUTTONS` in `flow-design.ts` beschreibt die, die es in
`RfRunner.tsx` gibt). Das geht mit einem neuen Befehl (17.1), einer Erweiterung in der
Schicht `local` (3.3) oder einem neuen Werksablauf (17.2). Über die Oberfläche wird nie
beliebiger Code ausgeführt.

**Namen und bewährte Praxis.** Befehle `modulo.accion` auf Englisch und in
Kleinbuchstaben (`inventory.relabel_bulk`); Werksabläufe mit kurzer ID auf
Englisch (`pick_cluster`); designte Abläufe `x_` auf Spanisch (`x_recibir_frio`);
Makros mit Verb und Objekt (`recibir_y_acomodar`). Eine Änderung pro Version, mit
Notiz; in Test oder Dev designen und proben, in einem Pilotlager veröffentlichen und mit
dem Konfigurationspaket in die Produktion bringen ([Handbuch der Umgebungen](../../../manuales/ambientes.md)).

### 13.9 Designer für Systemprozesse (Welle 8)

Der Reiter **Systemprozesse** des Designers (`/disenador?vista=procesos`,
`apps/web/src/pages/DisenadorProcesos.tsx`) bearbeitet die kompletten Prozesse, nicht
nur die Seiten des Handscanners: Wareneingang, Einlagerung, permanente Inventur, Kommissionierung und
Versand, Nachschub, Retouren, Umlagerungen sowie Integrationen und Ereignisse. Ein
Prozess ist eine Folge von **Stufen**; jede Stufe nutzt Befehle, die es schon
in der Registry gibt. Über die Seite **wird nicht programmiert**: Die Logik bleibt in jedem
Modul, und konfiguriert wird, welche Stufen genutzt werden, in welcher erlaubten Reihenfolge,
welche optionalen aktiv sind, welche Rolle sie ausführt, Bedingungen (Artikelklasse,
Eigentümer, Zone), ob sie eine Freigabe verlangen, die automatischen
Auslöser und wer jedes Ereignis liest.

| Datei | Was sie enthält |
|---|---|
| `modules/process-design.ts` | Werkskatalog (`PROCESSES`, aus dem echten Code jedes Moduls abgeleitet), Format (`processDefinitionSchema`), reine Prüfung (`validateProcess`), was echte Wirkung hat (`effectsOf`), Diagramm (`toProcessMermaid`) und Seite (`processDoc`). `KNOWN_EVENTS` ist die Liste der Ereignisse, die der Code sendet (ein Test vergleicht sie mit den echten `ctx.emit`) |
| `modules/processes.ts` | Befehle `process.validate`, `process.save_draft`, `process.publish`, `process.rollback`; Abfragen `view.processes` und `view.process_versions`. Baut den Kontext der Prüfung mit Rollen, Codes, gespeicherten Einstellungen, eigenen Regeln und Webhooks |
| `modules/process-gates.ts` | Die **echte Wirkung**: `stageOn` und `triggerOn` lesen die veröffentlichte Version (Lager → Organisation → Werk) einmal pro Transaktion |
| `wms.design_version` mit `kind = 'process'` | Die Versionen (Migration 270 erweitert das `CHECK` der 260): dieselben Regeln wie bei den Abläufen (unveränderlich, eine veröffentlichte pro Ebene, ohne DELETE, RLS) |
| `docs/procesos.ts` | `docs/referencia/procesos.md`, generiert mit `pnpm docs:generate` |

**Format einer Definition:**

```json
{
  "etapas": [
    { "id": "recibir", "nombre": "Recibir líneas", "comandos": ["receipt.receive_line", "receipt.receive_lpn", "receipt.receive_unknown", "receipt.refuse"], "activa": true, "rol": "operator" },
    { "id": "inspeccion_calidad", "nombre": "Inspección de calidad", "comandos": ["receipt.inspection_decide", "receipt.return_to_vendor"], "activa": true, "condiciones": { "clases": ["FARMA"] } },
    { "id": "x_revision_extra", "nombre": "Revisión de documentos", "comandos": ["receipt.resolve_discrepancy"], "activa": true, "obligatoria": false, "despuesDe": ["recibir"] }
  ],
  "disparadores": [{ "id": "acomodo_al_recibir", "activo": false }],
  "eventos": [{ "evento": "receipt.closed", "etapa": "cerrar", "consumidor": "ERP por webhook" }]
}
```

Stufen und Auslöser ab Werk werden an ihrer `id` erkannt; bei ihnen werden weder
die Befehle geändert noch, ob sie Pflicht sind, noch ihre Mindestreihenfolge (`despuesDe` des
Katalogs). Neue Stufen und Auslöser tragen die ID `x_…` und **dokumentieren
nur**.

**Was echte Wirkung hat und was nur dokumentiert.** Beim Veröffentlichen ändern diese Elemente
den Betrieb, weil der Code des Moduls die veröffentlichte Version fragt
(`stageOn` oder `triggerOn`), bevor er es tut. Aus gewinnt gegenüber der
Einstellung; ist es an, entscheidet wie immer die Einstellung über die Details:

| Prozess | Element | Gelesen in | Beim Ausschalten |
|---|---|---|---|
| Wareneingang | Stufe „Qualitätsprüfung“ (akzeptiert Bedingung nach Klasse und Eigentümer) | `inbound-core.ts`, `qaPolicyFor` | Es wird weder wegen `inbound.qa_inspection` noch wegen des Lieferanten gesperrt (was wegen Temperatur, Restlaufzeit oder `receive_to_quarantine` gesperrt ist, bleibt gesperrt) |
| Wareneingang | Auslöser „Einlagerung bereit beim Annehmen“ | `inbound-core.ts`, `createPutawayTask` | Die Einlagerungsaufgaben entstehen angehalten bis `receipt.release_putaway` (wie bei `inbound.putaway_release = manual`) |
| Einlagerung | Stufe „In eine Zwischenzone bringen (zweistufig)“ (Klasse und Eigentümer) | `inbound-core.ts`, `createPutawayTask` | Geht direkt auf den endgültigen Lagerplatz, auch wenn `inbound.putaway_two_step` aktiv ist |
| Permanente Inventur | Vier Auslöser pro Ereignis | `counts.ts`, `triggerCount` | Dieses Ereignis legt keine Zählungen an, auch wenn `count.event_triggers` es enthält (manuell angeforderte schon) |
| Kommissionierung und Versand | Stufe „Plombe beim Abschließen der Beladung“ | `loads.ts`, `load.close` | Es wird ohne Plombe abgeschlossen, auch wenn `load.require_seal` aktiv ist (eine erfasste Plombe wird weiter geprüft) |
| Kommissionierung und Versand | Auslöser „Etikett beim Schließen des Kartons“ | `devices-core.ts`, `printOnPackClose` | Es wird nicht gedruckt, auch wenn `devices.print_on_pack_close` aktiv ist |
| Retouren | Stufe „Prüfen“ (Klasse und Eigentümer) | `returns.ts`, `rma.receive_line` | Was in gutem Zustand und ohne Spuren ankommt, geht direkt zurück in den verfügbaren Bestand |

Alles andere (Reihenfolge, Rollen, Bedingungen und Freigabe von Stufen ohne echte
Wirkung, neue Stufen und Auslöser, Abnehmer von Ereignissen) **dokumentiert
nur**: Es steht im Diagramm, in `doc_md` und im Handbuch, und die Seite
markiert jedes solche Element mit „Nur Dokumentation“. Damit etwas Neues wirkt, muss
es programmiert werden: das Element mit seinem `cableado` in den Katalog aufnehmen und
`stageOn`/`triggerOn` an der Stelle im Modul aufrufen, mit seinem Test in
`test/procesos.test.ts`.

**Prüfung** (`validateProcess`; liefert `{ ok, problemas[], mermaid, efectos[] }`).
Fehler verhindern Speichern und Veröffentlichen; Warnungen werden beim Veröffentlichen akzeptiert
(`aceptoAvisos`):

| Code | Stufe | Was geprüft wird |
|---|---|---|
| `etapa_obligatoria` | Fehler | Eine Pflichtstufe wurde entfernt oder ausgeschaltet |
| `orden_imposible`, `ciclo`, `etapa_repetida` | Fehler | Was vorher kommen muss, kommt vorher (zum Beispiel Versenden vor Kommissionieren); keine Zyklen zwischen neuen Stufen und keine doppelten Stufen |
| `comando_no_existe`, `etapa_desconocida`, `comandos_fijos`, `obligatoria_fija`, `orden_fijo` | Fehler | Echte Befehle aus der Registry; die Stufen ab Werk werden nicht umgeschrieben |
| `rol_no_existe`, `rol_sin_permiso` | Fehler | Die Rolle existiert in der Organisation und hat die Berechtigung für jeden Befehl ihrer Stufe (`hasPermission`) |
| `condicion_nunca`, `condicion_choca`, `condicion_sin_efecto` | Fehler | Codes, die existieren, nicht leere Listen, Klasse und Eigentümer mit mindestens einem gemeinsamen Artikel; eine Pflichtstufe bekommt keine Bedingung; eine Stufe mit echter Wirkung akzeptiert nur die Bedingungen, die ihre Stelle im Code auswerten kann |
| `aprobacion_imposible` | Fehler | Freigabe bei einer Stufe markiert, deren Befehle sie nie verlangen |
| `disparador_duplicado`, `disparador_desconocido`, `disparador_sin_etapa`, `disparador_fijo` | Fehler | Keine doppelten Auslöser (nach ID oder nach Stufe und dem, was sie anlegen); ein eingeschalteter braucht seine aktive Stufe |
| `evento_desconocido`, `evento_repetido` | Fehler | Das Ereignis existiert in `KNOWN_EVENTS` |
| `evento_sin_consumidor` | Warnung | Niemand liest es: weder ein aktiver abonnierter Webhook noch ein eingetragener Abnehmer |
| `choque_ajuste` | Fehler | Ein Element mit echter Wirkung ist ausgeschaltet, während eine **gespeicherte** Einstellung (nicht der Standardwert) es auf einer Ebene verlangt, die für dieses Lager gilt; die Meldung sagt, auf welcher |
| `condicion_limita_ajuste`, `control_apagado`, `regla_sin_efecto`, `version_nueva` | Warnung | Die Bedingung lässt einen Teil dessen aus, was die Einstellung verlangt; was beim Ausschalten einer Kontrolle passiert; aktive eigene Regeln, die an Befehle einer ausgeschalteten Stufe angehängt sind; eine andere Version wurde während der Bearbeitung gespeichert |

Ändert jemand eine Einstellung **nach** dem Veröffentlichen, gilt der veröffentlichte
Prozess (aus gewinnt), und die nächste Prüfung des Prozesses markiert es als
`choque_ajuste`.

**Versionen, Berechtigungen und Umgebungen.** Wie bei den Abläufen: `process.edit`
speichert Entwürfe, `process.publish` veröffentlicht und setzt zurück (mit Freigabe, wenn
`flows.publish_requires_approval` aktiv ist), und standardmäßig hat nur die Administration
diese Berechtigungen; die Schichtleitung kann sie ansehen (`view.processes`). Veröffentlichen sendet das Ereignis
`process.published` und speichert `doc_md`. Die veröffentlichten Prozesse reisen im
Abschnitt `disenos` des Konfigurationspakets mit (`process.save_draft` +
`process.publish` mit `version: "ultima"`).

**Chatbot.** Bei einer Nachricht, in der „proceso“ vorkommt (zum Beispiel „en el proceso de
devoluciones apaga la etapa inspeccion“), nutzt der Modus *flujo* die Funktion `doProcess` aus
`ai-chat.ts`: Er liest `view.processes` als Daten, das Modell schlägt die komplette
Definition vor, sie wird mit `process.validate` im Probelauf geprüft, und vorgeschlagen wird nur
`process.save_draft`, das die Person bestätigt. `process.publish` und
`process.rollback` werden nie aus dem Chat vorgeschlagen (`proposableCommands` aus
`ai.ts`). Die Szenariotests können `process.validate` aufrufen wie
jeden erlaubten Befehl.

**Feste Namen der Seite** (die Tests, Screenshots und
Handbücher nutzen sie; sie sind auf Spanisch): Reiter `Pistola (RF)` und `Procesos del sistema`; Liste `Procesos`
(role `listbox`, eine Option pro Prozess mit seinem Namen); Regionen `Diagrama del
proceso` und `Pasos del proceso` (Buttons `Agregar paso`, `↑ Subir`, `↓ Bajar`,
`Quitar`); Buttons `Revisar`, `Guardar borrador`, `Publicar` und `Regresar a una
versión`; Statusregion `Revisión`. Test: `apps/e2e/tests/disenador-procesos.spec.ts`.

### 13.10 Terminalmodus: VT100/VT220-Handscanner ohne Browser

Paket `apps/terminal` (TypeScript, Node 22, läuft mit `tsx` wie das
Gateway). Es liefert die RF-Abläufe im Textmodus über **SSH** (npm-Bibliothek `ssh2`,
reines JavaScript) und, falls eingeschaltet, über **Telnet** (ab Werk aus:
Klartext). Es ist ein weiterer Client des Servers: Es meldet sich mit
`POST /api/auth/login` an (das für Clients ohne Cookie das Token liefert), sendet
`Authorization: Bearer` und nutzt `/api/queries/*` und `/api/commands/*` mit
Idempotenzschlüssel. Es greift nicht auf die Datenbank zu und überspringt keine Prüfungen.

```mermaid
flowchart TD
  subgraph Pistola["Handscanner"]
    E["VT100/VT220-Emulator<br/>Tastatur und Scanner"]
  end
  subgraph Terminal["apps/terminal"]
    SSH["servidor-ssh.ts / servidor-telnet.ts<br/>(Transport)"] --> C["conexion.ts<br/>Tasten, Inaktivität, BEL"]
    C --> S["sesion.ts<br/>dieselbe Logik wie RfRunner.tsx"]
    S --> M["rf-engine.ts des Servers<br/>(nextIndex, buildCommandInput …)"]
    C --> PT["pantalla.ts<br/>Layout und minimales Neuzeichnen"]
    S --> R["registro.ts<br/>eine Sitzung pro Person, Fortsetzen"]
    S --> A["api.ts<br/>HTTP + Bearer + Idempotenz"]
  end
  E <-->|"Bytes"| SSH
  A -->|"view.rf_flows, view.rf_scan,<br/>Befehle"| W["WMS-Server"]
```

**Ohne doppelte Logik.** Das Terminal importiert **dieselbe Datei**
`apps/server/src/modules/rf-engine.ts` (keine Kopie; die PWA nutzt ihre identische
Kopie `apps/web/src/rf/engine.ts`, geprüft von `rf-pasos.test.ts`). In
Welle 8 wurde dorthin verschoben, was vorher in `RfRunner.tsx` lag, um den
Befehl zu bauen: `buildCommandInput` (Eingabe des Befehls und Daten der Schlussmeldung),
`countLine` (Zählposition), `doneMessage`, `choiceLabel` und `CHOICE_LABEL`.
`RfRunner.tsx` und `sesion.ts` rufen diese Funktionen auf, also senden sie mit denselben
Daten dieselbe Eingabe. Die Abläufe kommen aus `view.rf_flows`: Varianten
aus Anpassen und aus dem Designer veröffentlichte Abläufe gelten genauso. Was
`sesion.ts` von `RfRunner.tsx` nachbildet (und synchron gehalten werden muss):

| In RfRunner.tsx | In sesion.ts | Hinweise |
|---|---|---|
| `accept`, `goFrom`, `finish`, `send` | `aceptar`, `goFrom`, `finish`, `enviar` | Gleiche Reihenfolge: GS1, erwarteter Wert, `checkValue`, doppelte Erfassung, `needsItemInfo` |
| `lookupItem` (1,5 s Wartezeit) | `lookupItem` | `view.rf_scan` mit Cache pro Code und Wareneingang |
| `take`, `release`, `afterTask` | `tomar`, `soltar`, `afterTask` | `chainNextTask` gleich |
| Ausnahme-Buttons | `excepciones()` (F6) | `pick.short`, `putaway.report_full`, `putaway.pause`, `replenish.short`; es sind die aus `RF_EXCEPTION_BUTTONS` in `flow-design.ts` |
| `ruleAsk` (Angabe für eine eigene Regel) | Modus `regla` | Sendet erneut mit `ruleData` |
| `ScanField`: Scan, wenn 4+ Tasten mit im Schnitt weniger als 35 ms | `tiempos` pro Zeichen | Entscheidet `keyed` beim Wareneingang und „nur Scan“ |

Ergänzt du einen Ausnahme-Button oder einen besonderen Schritt am Handscanner im
Browser, ergänze ihn auch in `sesion.ts` und im Paritätstest.

**Bildschirm (`pantalla.ts`).** `acomodar(vista, ancho, alto)` verteilt Titel
(mit dem Fortschritt rechts), Inhalt, Meldung (hat Vorrang vor dem Inhalt),
Eingabe und Fußzeile auf ein Raster; es schreibt nie die letzte Spalte der letzten
Zeile (manche Terminals scrollen dann den Bildschirm). `Pantalla.dibujar` vergleicht
mit dem bereits Gesendeten und sendet für jede geänderte Zeile nur den
abweichenden Abschnitt (`ESC[f;cH` + Text). Nur einfaches VT100: Cursor positionieren und
`ESC[2J`; keine Farben, kein Ausblenden des Cursors. `aTexto` lässt nur druckbares ASCII übrig (entfernt
Akzente, ersetzt Symbole) und entfernt Steuerzeichen, die in den
Daten stecken (ein Barcode darf keine Escape-Sequenzen an den Handscanner schicken).

**Tasten (`teclas.ts`).** `LectorTeclas` setzt Tasten aus Bytes zusammen, die
geteilt ankommen können: Enter (`CR`, `LF`, `CRLF`, `CR NUL`), Löschen (`DEL`, `BS`),
F1–F12 in drei Dialekten, Pfeiltasten und Strg-Buchstabe. Das `GS` (0x1D) von GS1-128 bleibt
als Datum erhalten. `mapaDeTeclas` liest `TERMINAL_TECLAS` und lehnt doppelte oder
reservierte Tasten ab.

**Sitzung und Fortsetzen.** Die Sitzung lebt im Prozess des Dienstes, nicht in der
Verbindung: Bricht die Verbindung ab, hält `registro.ts` sie `TERMINAL_RETOMA_MIN` lang
fest und übergibt sie an die nächste Verbindung, die sich mit demselben Benutzer anmeldet (das alte
Token wird mit `/api/auth/logout` geschlossen). Bevor ein Befehl gesendet wird, wird
`pendiente` mit seinem Schlüssel gespeichert; fällt das Netz aus (`fetch` wirft), bleibt es im Modus
`reintentar`, und Enter sendet **denselben Schlüssel**: Der Bus des Servers liefert das
bereits gespeicherte Ergebnis, ohne doppelt anzuwenden (4.2). Läuft die Sitzung des Servers
mitten in einer Aufgabe ab (401), macht dieselbe Person nach der erneuten Anmeldung dort weiter, wo
sie war; meldet sich eine andere Person an, erbt sie nichts. Die Tasten einer Sitzung werden
der Reihe nach abgearbeitet (`cola`), auch wenn zwei Verbindungen sie für einen Moment berühren.

**Sicherheit.** SSH: ed25519-Hostschlüssel, beim ersten Mal in einer Datei
mit Rechten 600 außerhalb des Repos angelegt (`llaves-terminal/` in `.gitignore`, Volume
in Docker) oder aus `TERMINAL_SSH_LLAVE` gelesen; Fingerabdruck `SHA256:` im Log. Nicht
akzeptiert werden `exec`, `sftp`, Subsysteme und Port-Weiterleitung. `TERMINAL_SSH_CLAVE`
optional (Vergleich in konstanter Zeit). Das Passwort des WMS wird weder gespeichert
noch angezeigt. Fehlversuche: 5 pro Verbindung und `TERMINAL_INTENTOS_MAX` pro
Adresse des Handscanners alle 15 Minuten (`limite.ts`), zusätzlich zur Kontosperre
des Servers. Telnet nur mit `TERMINAL_TELNET=true`, mit Warnung im
Log. Beim Herunterfahren (`SIGTERM`) werden die übernommenen Aufgaben freigegeben und die
Sitzungen geschlossen.

**Geschwindigkeit.** `pnpm --filter @almacen/terminal bench` (`apps/terminal/bench/medir.ts`;
läuft auch im Performance-Job der CI). Misst das Rendern pro Profil und den
kompletten Ablauf Umlagern über SSH gegen den echten Server, verglichen mit dem `fetch`,
den der Handscanner im Browser macht. Auf der Entwicklungsmaschine (4 CPU Xeon
2,1 GHz, Node 22, 23.12.2026, 150 Durchläufe):

| Messung | p50 | p95 |
|---|---|---|
| Rendern eines Schrittwechsels, 20×16 | 0.014 ms | 0.024 ms |
| Rendern des ganzen Bildschirms, 80×24 | 0.017 ms | — |
| Terminal: Seite ohne Server (Quelle scannen) | 0.7 ms | 1.0 ms |
| Terminal: Seite mit `view.rf_scan` (Artikel) | 7.7 ms | 13.1 ms |
| Browser: `fetch` von `view.rf_scan` | 7.5 ms | 12.2 ms |
| Terminal: Seite mit `inventory.move` (Ziel) | 11.7 ms | 16.6 ms |
| Browser: `fetch` von `inventory.move` | 8.9 ms | 14.7 ms |

Was das Terminal einer Seite mit Befehl hinzufügt: etwa 3 ms (SSH, der
Dienst und das Zeichnen); einer Abfrage weniger als 1 ms. Ein kompletter Durchlauf des
Ablaufs Umlagern sind etwa 340 Bytes zum Handscanner. Wichtig: Ohne
`setNoDelay` auf dem SSH-Socket fasst TCP kleine Pakete zusammen, und jede Seite
brauchte ~87 ms; deshalb aktivieren `servidor-ssh.ts` und `servidor-telnet.ts` es.

**Tests** (`apps/terminal/test`, vitest mit echtem Postgres, Datenbank
`<TEST_DATABASE_NAME>_terminal`): Bildschirm (ASCII, Profile, Neuzeichnen, Rendern
unter 1 ms), Tasten und Konfiguration (Telnet ab Werk aus), Abläufe über SSH
in 20×16 gegen den echten Server (Annehmen, Einlagern, Kommissionieren mit eigener Regel,
die eine Angabe verlangt, Zählen, Umlagern und ein aus dem Designer veröffentlichter Ablauf mit
Prüfungen), Parität mit dem Handscanner im Browser (dieselbe Eingabe Feld für
Feld, die Engine durchlaufen wie `RfRunner.tsx`), Fortsetzen nach Abbruch, erneuter Versuch
mit demselben Schlüssel ohne Duplikat, eine Person pro Terminal, Inaktivität,
Profil 16×8 pro SSH-Benutzer, Telnet mit NAWS, seitenweise Hilfe in 16×8 und die Grenze der Versuche pro Handscanner. Das Paket hängt in der
Entwicklung von `@almacen/server` ab, damit `pnpm -r test` seine Tests
nach denen des Servers ausführt (sie teilen keine Datenbank).

**Was es nicht kann.** Es speichert die Sitzung nicht auf der Festplatte: Wird der Dienst neu gestartet, meldet sich die
Person erneut an und beginnt die Position von vorn (was schon gesendet wurde, liegt auf dem Server).
Es arbeitet nicht ohne Netz wie die PWA (der Terminal-Handscanner hängt vom Dienst ab;
der Dienst versucht es erneut gegen das WMS). Makros laufen auf keinem
Handscanner (sie sind per Design außerhalb des Handscanners, `NOT_FROM_RF`). Die gesamte echte
Hardware (Handscanner, Emulatoren) ist **nur mit Simulator getestet**.

## 14. Tests

| Was | Wo | Wie ausgeführt |
|---|---|---|
| Server (Unit- und Integrationstests gegen echtes Postgres) | `apps/server/test/*.test.ts` | `pnpm test` (nutzt `TEST_ADMIN_DATABASE_URL` und `TEST_DATABASE_NAME`) |
| End-to-End, 5 Kombinationen | `apps/e2e/tests/` | `pnpm --filter @almacen/e2e e2e` ([apps/e2e/README.md](../../../../apps/e2e/README.md)) |
| Leistung laut Plan | `src/cli/bench.ts` | `pnpm bench` (`BENCH_SCALE=0.1` für die Kurzversion) |
| Geschwindigkeit jedes Befehls am RF-Handscanner | `src/cli/bench-rf.ts`, Budgets in `src/cli/presupuestos-rf.json` | `pnpm bench -- --rf` (nur dieser Teil; läuft auch innerhalb von `pnpm bench`) |
| Betriebsgrößen | `src/cli/bench-escalas.ts` | `pnpm bench -- --escenario tienda\|plaza\|almacen` |
| Branchen (ein Betriebstag mit Ausnahmen) | `test/nichos.test.ts` | in `pnpm test` enthalten |
| Web (Hilfsfunktionen) | `apps/web/src/lib/*.test.ts` | `pnpm --filter @almacen/web test` |

- `test/helpers.ts` legt eine saubere Datenbank an, migriert, legt die Rolle `wms_app` ohne
  `DELETE` und eine Organisation an (`createTestEnv`). Es bringt `run`, `query`,
  `basicWarehouse`, `makeUser`, `otherOrg` und `ledgerMatchesBalances` mit. Nur ein
  Aufruf von `createTestEnv` pro Datei; die Dateien laufen nacheinander.
- Jeder Test, der etwas Sensibles berührt, hat seinen negativen Berechtigungstest.
- Playwright: `desktop-chromium`, `desktop-firefox`, `tablet-webkit` (iPad),
  `mobile-chromium` (Pixel 7) und `mobile-webkit` (iPhone 14), dazu das Projekt
  `setup`, das Daten sät.
- Bench: 10.000 gleichzeitige Bewegungen mit stimmigen Salden, Latenz eines
  RF-Befehls, Welle mit 2.000 Positionen, 50.000 Artikel mit 3 % Fehlern,
  100.000 Salden im Probelauf und die Geschwindigkeit jedes Befehls des Handscanners (siehe
  [15.1](#151-leistung-geschwindigkeit-des-rf-handscanners)); endet mit Code 1, wenn
  ein Kriterium verfehlt wird.
- Größen: Laden (4.000 Artikel, p95 < 300 ms), Einkaufszentrum (50 Mieter, 20
  gleichzeitig, p95 < 500 ms und null Zeilen eines anderen Mieters), Lager (50.000
  Artikel, 20.000 Lagerplätze, 50 Bedienpersonen; Seiten < 1 s, große Welle
  < 60 s).

## 15. CI

`.github/workflows/ci.yml`, bei jedem Push und PR. Nichts kommt rot nach `main`.

| Job | Was geprüft wird |
|---|---|
| `test` | `pnpm typecheck`, `pnpm lint`, generierte Dokumentation (auf `main` `pnpm docs:check`; auf Branches `pnpm docs:generate`, siehe [15.3](#153-dokumentation-die-sich-selbst-generiert)), `pnpm docs:lectura` (README pro Paket, AGENTS.md, llms.txt und Zusammenfassungen, siehe [docs/lectura.md](../../../lectura.md)), `pnpm docs:enlaces`, `pnpm docs:diagramas`, `pnpm test`, `pnpm build` |
| `e2e` | Playwright in Chromium, WebKit und Firefox, Handy, Tablet und Desktop; lädt den Bericht hoch, wenn es fehlschlägt |
| `security` | `pnpm audit --prod --audit-level high`, gitleaks (Geheimnisse) und semgrep (TypeScript, Node, Geheimnisse, SQL-Injection) |
| `rendimiento` | `pnpm bench` mit den vollen Größen; die RF-Latenz wird nur berichtet (siehe unten) |
| `respaldo` | Sät die Demo, `pg_dump`, stellt mit `scripts/restaurar-respaldo.sh` in einer neuen Datenbank wieder her und vergleicht Zählungen |
| `instalacion` | `scripts/probar-instalacion.sh`: die Docker-Schritte aus dem README, mit Zeitmessung (schlägt über 30 min fehl) |
| `docker` | Baut das Image |

**RF-Latenz in der CI.** Ziel des Plans ist ein Median unter 100 ms beim
Umlagern von Bestand mit 50 Bedienpersonen gleichzeitig. Der kostenlose Server von GitHub ist
etwa 3,5-mal langsamer als ein echter Server, dort kommen also etwa
200 ms heraus. Deshalb führt die CI den Test mit `BENCH_LATENCIA_INFORMATIVA=1` aus: Die
Latenzzeilen (die für Umlagern und die für jeden Befehl des Handscanners, siehe 15.1)
werden gemessen und als „NO (informativa)“ veröffentlicht, wenn sie das Ziel nicht erreichen, bremsen aber nicht
den Weg nach `main`. Die Korrektheitszeilen (stimmige Salden, keine Fehler, Welle, Probeläufe)
bremsen ihn sehr wohl. Das Ziel wird auf einem Rechner geprüft, der
dem in Produktion ähnelt (4 CPU oder mehr), mit:

```bash
pnpm bench   # ohne BENCH_LATENCIA_INFORMATIVA zählen alle Zeilen
```

Im Dezember 2026 ergab sich auf einer Maschine mit 4 CPU ein Median von 71 bis 86 ms.

**Rust oder weniger Wege zur Datenbank?** In `native/` gibt es einen Prototyp, der
das damalige `inventory.move` (12 Roundtrips zur Datenbank) mit demselben häufigen
Fall vergleicht, geschrieben in Rust und mit einem einzigen Aufruf einer PL/pgSQL-Funktion, mit einem
Paritätstest, der verlangt, dass alle die Datenbank gleich hinterlassen. Ergebnis: Was
zählt, sind die Wege, nicht die Sprache; mit einem einzigen Weg liegen Node und Rust
im Rauschen, und die Grenze wird die CPU von Postgres. Zahlen und Entscheidung
im [ADR 0009](../../../adr/0009-rust-rutas-calientes.md). Die Funktion ist schon
an den Server angeschlossen (Migration 200, siehe
[15.2](#152-schnellpfad-für-umlagern-ein-aufruf-an-die-datenbank)); der Prototyp bleibt
als Beleg. Wie man seine Messung wiederholt, steht in
[native/README.md](../../../../native/README.md):

```bash
cd native/rust && cargo build --release && cd ../../apps/server
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/paridad.ts
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/medir.ts
```

`.github/workflows/capturas.yml` erstellt die Screenshots der Handbücher und legt sie
im Branch `capturas` ab (siehe [18](#18-screenshots-für-die-handbücher)).

### 15.1 Leistung: Geschwindigkeit des RF-Handscanners

In der Lagerhalle merkt man am meisten, wie lange der Handscanner nach
jedem Scan zum Antworten braucht. `src/cli/bench-rf.ts` misst das Befehl für Befehl und verkettet dabei
einen Arbeitstag in einem eigenen Lager (`R1`, 1.500 Lagerplätze,
400 Kommissionierplätze, 400 Artikel) mit **50 echten Bedienpersonen** (Benutzer mit der Rolle
`operator`):

Wareneingang öffnen → annehmen → nächste Aufgabe → einlagern → umlagern → Palette
aufbauen → ganze Palette umlagern → Nachschub holen → kommissionieren → Karton öffnen → packen →
Karton schließen → auf den Lkw laden → zählen.

Für jeden Befehl veröffentlicht es:

- **Abfragen** und **Roundtrips** zur Datenbank (Abfragen, die gemeinsam
  gesendet werden, ohne auf Antwort zu warten, zählen als ein Roundtrip). Diese Zahl
  hängt nicht von der Maschine ab: Sie dient zum Vergleich vor und nach einer Änderung.
- **p50 und p95 im Leerlauf** (eine Bedienperson allein) und **bei 50 gleichzeitig**.
- **CPU von Node** während der Last (100 % = ein voller Kern).

So führst du es aus:

```bash
pnpm --filter @almacen/server bench -- --rf                 # nur dieser Teil
BENCH_RF_SALIDA=rf.json pnpm --filter @almacen/server bench -- --rf   # speichert die Messungen als JSON
BENCH_RF_VER=pick.confirm pnpm --filter @almacen/server bench -- --rf # gibt jede Abfrage eines Befehls mit ihrer Zeit aus
```

**Budgets.** Sie stehen in `src/cli/presupuestos-rf.json`: standardmäßig p50 im
Leerlauf ≤ 50 ms (p95 ≤ 100) und p50 bei 50 gleichzeitig ≤ 100 ms (p95 ≤ 300). Zwei
Befehle haben ein eigenes Budget, mit der Begründung in der Datei:
eine Position annehmen (berechnet den Einlagerungsvorschlag; ≤ 250 ms bei 50 gleichzeitig)
und Palette aufbauen (≤ 200 ms). In der CI berichten diese Zeilen nur; die
Korrektheitszeilen (alle Befehle enden erfolgreich, und das Bestandsjournal stimmt)
bremsen sehr wohl.

**Messung vom 23. Dezember 2026.** Maschine: 4 CPU (Intel Xeon mit
2,1 GHz), 16 GB, Linux, Postgres 16 auf demselben Rechner, Node 22; ein einziger
Node-Prozess; andere Prozesse teilten sich die Maschine. Mittelwert aus zwei
Läufen in voller Größe (40 Stichproben im Leerlauf und 350 bei 50 gleichzeitig pro
Befehl). Zeiten in Millisekunden.

| Seite | Befehl | Abfragen | Roundtrips | Leerlauf p50 | Leerlauf p95 | 50 gleichzeitig p50 | 50 gleichzeitig p95 | CPU von Node | Erfüllt |
|---|---|---|---|---|---|---|---|---|---|
| Annehmen (öffnen) | `receipt.open` | 15 | 11 | 3 | 4 | 43 | 65 | 118% | ja |
| Annehmen | `receipt.receive_line` | 39 | 25 | 21 | 26 | 216 | 265 | 70% | ja (eigenes Budget) |
| Nächste Aufgabe | `task.next` | 13 | 9 | 5 | 8 | 47 | 62 | 84% | ja |
| Einlagern | `putaway.confirm` | 26 | 14 | 6 | 8 | 69 | 91 | 111% | ja |
| Umlagern | `inventory.move` | 26 | 12 | 3 | 4 | 58 | 79 | 124% | ja |
| Palette aufbauen | `lpn.build` | 42 | 24 | 16 | 25 | 154 | 184 | 76% | ja (eigenes Budget) |
| Ganze Palette umlagern | `lpn.move` | 32 | 17 | 6 | 9 | 84 | 109 | 98% | ja |
| Nachschub holen | `replenish.confirm` | 26 | 14 | 4 | 6 | 68 | 103 | 114% | ja |
| Kommissionieren | `pick.confirm` | 34 | 20 | 9 | 12 | 124 | 158 | 99% | **nein** (p50 124 bei 50 gleichzeitig) |
| Packen (Karton öffnen) | `pack.open` | 11 | 7 | 3 | 4 | 27 | 40 | 95% | ja |
| Packen | `pack.add` | 18 | 14 | 4 | 5 | 48 | 65 | 101% | ja |
| Packen (Karton schließen) | `pack.close` | 21 | 12 | 8 | 14 | 65 | 86 | 89% | ja |
| Lkw beladen | `load.scan` | 18 | 11 | 8 | 11 | 69 | 90 | 68% | ja |
| Zählen | `count.submit` | 19 | 15 | 5 | 6 | 62 | 79 | 88% | ja |

So liest du sie:

- **Im Leerlauf erfüllen alle mit großem Spielraum** (der langsamste, Annehmen, 21 ms).
- **Bei 50 gleichzeitig bestimmt die CPU.** Der Node-Prozess erreicht einen vollen
  Kern (Spalte CPU von Node), und Postgres nutzt die anderen drei. Deshalb
  bleibt Kommissionieren bei 124 ms. Das Nächste, was man für 50 oder mehr Bedienpersonen testen sollte, ist
  mehr CPU: Postgres auf einem anderen Rechner oder zwei Serverinstanzen hinter
  dem Proxy (die Migrationen haben dafür schon eine Sperre). Keines von beiden
  wurde bisher gemessen.
- Die Roundtrips zählen auf derselben Maschine weniger (jeder kostet
  Zehntelmillisekunden) und viel mehr mit der Datenbank auf einem anderen Rechner (jeder
  kostet so viel, wie das Netz braucht, 0,5 bis 2 ms in einem lokalen Netz).

**Was optimiert wurde (Dezember 2026)**, ohne Regeln oder Meldungen zu ändern:

| Befehl | Abfragen | Roundtrips | 50 gleichzeitig p50 / p95 |
|---|---|---|---|
| `receipt.receive_line` | 116 → 39 | 104 → 25 | 358 / 415 → 216 / 265 |
| `pick.confirm` | 35 → 34 | 24 → 20 | 145 / 219 → 124 / 158 |
| `lpn.build` | 47 → 42 | 40 → 24 | 162 / 196 → 154 / 184 |
| `count.submit` | 29 → 19 | 26 → 15 | 77 / 97 → 62 / 79 |
| `load.scan` | 20 → 18 | 17 → 11 | 81 / 107 → 69 / 90 |
| `pack.close` | 23 → 21 | 20 → 12 | 73 / 90 → 65 / 86 |
| `lpn.move` | 33 → 32 | 21 → 17 | 87 / 107 → 84 / 109 |
| `pack.add` | 21 → 18 | 18 → 14 | 51 / 66 → 48 / 65 |

- **Mehrstufige Konfiguration pro Transaktion** (`core/config.ts`): Die
  Ebenen eines Artikels (Artikel-Lager, Klassen, Warengruppen, Mandant) kommen aus
  einer Abfrage statt aus vier, und die gespeicherten Werte werden pro Ebene gelesen und
  nicht pro Schlüssel: die allgemeinen einmal pro Befehl und die jedes Artikels oder
  Lagerplatzes einmal. Die Befehle, die Einstellungen, Klassen, Warengruppen oder
  Artikel-Lager ändern, rufen `forgetConfigCache(ctx.tx)` auf.
- **Unabhängige Lesevorgänge zusammen** (`Promise.all`) bei Einlagerungsvorschlag,
  Kommissionierung, LPN, Kartonabschluss, Beladung und erwartetem Gewicht. Wenn die
  Reihenfolge der Fehler wichtig ist, wird `core/settle.ts` genutzt: Jeder Lesevorgang speichert seinen
  Fehler, und geworfen wird in der gewohnten Reihenfolge. Ein `FOR UPDATE` wird immer zuerst
  gesendet (`.execute()`), damit die nachfolgenden Lesevorgänge die Zeile schon gesperrt sehen.
- **Einmal pro Befehl**: Lager (`warehouseForCommand`), Artikel
  (`itemForCommand`) und der Wareneingang ohne Sperre werden nur einmal gelesen, auch wenn
  Geltungsbereich, Freigabe und Handler sie anfordern.
- **Wellenabschluss ohne Warteschlange**: Früher sperrte bei weniger als 500 offenen Aufgaben jede
  Kommissionierung die Welle, und die 50 Kommissionierer standen Schlange. Jetzt wird
  nach dem Commit noch einmal geprüft (`core/after-commit.ts`): Wer zuletzt bestätigt,
  sieht schon die Aufgaben der anderen und schließt sie. Im Probelauf oder Import bleibt
  die Sperre erhalten.
- **Eigene Regeln** werden im ersten Roundtrip des Befehls gelesen (Bus).
- **Indizes** (Migration 160): jüngste Kommissionierungen pro Lager für die ABC-Klasse
  der Einlagerung und allgemeine Einstellungen pro Organisation.

Um eine Änderung zu messen: `pnpm bench -- --rf` vorher und nachher auf derselben
Maschine ausführen, ohne andere schwere Prozesse, und zuerst die Spalten
Abfragen und Roundtrips vergleichen (sie hängen nicht von der Maschine ab), dann die Zeiten.

### 15.2 Schnellpfad für Umlagern (ein Aufruf an die Datenbank)

`inventory.move` ist der meistgenutzte Befehl in der Lagerhalle. Seit Migration 200 wird der
häufige Fall (ohne Charge, Seriennummer, Sperren oder Sonderregeln) mit
**einem einzigen Aufruf** der Funktion `wms.mover_rapido()` erfasst, innerhalb derselben
Transaktion des Busses. Der Bus ändert sich nicht: Er prüft die Eingabe, kontrolliert Berechtigungen,
Lager und Benutzer, öffnet das Protokoll mit seinem Idempotenzschlüssel und schließt es
am Ende.

```
bus (zod, permiso, almacén, bitácora)
  └─ handler de inventory.move (modules/inventory.ts)
       ├─ moverRapido() (core/mover-rapido.ts)
       │    1. revisa sin ir a la base: interruptor, ensayo, lote/serie/dueño
       │       escaneado, reglas de destino en código, reglas propias
       │    2. SELECT wms.mover_rapido(...)          ← 1 ida y vuelta
       │         ├─ caso común: escribe saldos, movimiento y evento
       │         └─ si no: {"normal": "<motivo>"} sin escribir nada
       └─ si el motivo dice "camino normal": applyMovement de siempre
```

- **Immer dasselbe Ergebnis.** Weicht etwas vom Üblichen ab, versucht die Funktion nicht,
  es nachzuahmen: Sie antwortet mit dem Grund, und der Handler macht über `applyMovement` weiter,
  das das gewohnte Ergebnis oder die gewohnte Fehlermeldung liefert. Das Komplizierteste
  (Temperatur, Gefahrgut, Gewicht, Volumen, Maße, Regal, Gruppen, eigene
  Regeln, Sicherheitsnormen) läuft immer über den normalen Pfad. Die Migration
  280 hat die Funktionen der 200 ersetzt: Schon ein einziges Maß zählt als
  physische Grenze, ebenso jeder Regalplatz, und der Grund
  „normas de seguridad por ubicación“ erscheint, wenn die Organisation eine
  konfiguriert hat (Abschnitt 6.5).
- **Schalter:** die Einstellung `inventory.move_fast_path` (Organisation oder
  Lager, standardmäßig an). Ausgeschaltet macht Umlagern genau das, was es vorher gemacht hat,
  und kostet keine zusätzliche Abfrage. Um ihn in einem Lager abzuschalten:

  ```bash
  # Befehl setting.set
  { "key": "inventory.move_fast_path", "scopeKind": "warehouse", "scopeCode": "CEDIS1", "value": false }
  ```
- **Tests, die ihn absichern** (laufen mit der ganzen Testsuite des Servers):
  - `test/mover-paridad.test.ts`: zwei identische Kopien der Datenbank, eine mit
    ausgeschaltetem und eine mit eingeschaltetem Schnellpfad, mit denselben Schritten (310
    häufige Bewegungen und mehr als 50 Sonderfälle, einer oder mehr pro Grund,
    einschließlich der Sicherheitsnormen der Migration 280).
    Verlangt in jedem Schritt dasselbe Ergebnis oder denselben Fehler, den erwarteten Pfad und am Ende eine
    identische Datenbank (Salden, Journal, Protokoll, Ereignisse, Fehler und
    Audit-Log).
  - `test/mover-guardia.test.ts`: schlägt fehl, wenn jemand eine Prüfung beim
    Umlagern in TypeScript ändert (`applyMovement`, `core/location-rules.ts`,
    `core/owner-scope.ts`, `core/custom-rules.ts`, `core/storage-groups.ts`,
    Suchvorgänge des Handlers), ohne sie für den Schnellpfad zu überprüfen.

**Wie man eine Regel beim Umlagern ergänzt oder ändert** (der Kopf von
`src/core/mover-rapido-reglas.ts` erklärt es ausführlicher):

1. Nimm die Änderung wie immer in TypeScript vor.
2. Führe `pnpm exec vitest run test/mover-guardia.test.ts` aus: Er sagt dir, welche
   Funktion sich geändert hat und wie ihr neuer Fingerabdruck lautet.
3. Entscheide, wie der Schnellpfad damit umgeht. Am einfachsten und immer
   korrekt ist es, diesen Fall auf den normalen Pfad zu schicken: Ersetze in einer neuen Migration
   (`CREATE OR REPLACE`) `wms.mover_rapido_hechos` und
   `wms.mover_rapido_motivo`, kopiert aus der neuesten Migration, die sie
   enthält (heute die 280), und ergänze die
   Bedingung mit einem eigenen Grund. Kann die Regel beim Umlagern nicht greifen (zum
   Beispiel, weil sie nur beim Annehmen gilt), reicht es, sie als `no_aplica` zu deklarieren.
4. Deklariere sie in `REGLAS_MOVER` und kopiere den neuen Fingerabdruck in
   `FUNCIONES_VIGILADAS`.
5. Ergänze in `test/mover-paridad.test.ts` einen Schritt, der sie auslöst, und führe die
   beiden Tests aus.

**Messung vom 23. Dezember 2026** (dieselbe Maschine mit 4 CPU wie oben,
geteilt mit anderen Prozessen; vollständiges `pnpm bench`, zuerst mit
`BENCH_CAMINO_RAPIDO=0` und direkt danach eingeschaltet):

| Messung | Aus (wie vorher) | An |
|---|---|---|
| 10.000 Bewegungen bei 50 gleichzeitig | 615 pro Sekunde | 925 pro Sekunde |
| Median / p95 beim Umlagern bei 50 gleichzeitig | 78 / 111 ms | 51 / 77 ms |
| bench-rf: Abfragen / Roundtrips | 26 / 12 | 10 / 6 |
| bench-rf bei 50 gleichzeitig p50 / p95 | 85 / 109 ms | 55 / 73 ms |
| bench-rf: CPU von Node bei 50 gleichzeitig | 121% | 73% |
| bench-rf im Leerlauf p50 / p95 | 7 / 10 ms | 9 / 12 ms |

Die Zeile „im Leerlauf“ fällt schlechter aus, weil so gemessen wird: Der Pool mit 60 Verbindungen wird
reihum genutzt, und jede der 45 Stichproben landet auf einer Verbindung, auf der die Funktion
noch nicht gelaufen war und die einmalig das Kompilieren und Planen bezahlt (5 bis 9 ms). Einmal
warm, eins nach dem anderen, braucht Umlagern 3,5 bis 4 ms gegenüber 6 bis 8 ms auf dem normalen
Pfad. Zum Vergleich auf deinem Rechner:

```bash
BENCH_CAMINO_RAPIDO=0 pnpm --filter @almacen/server bench -- --rf   # aus
pnpm --filter @almacen/server bench -- --rf                          # an
```

Details, die Begründung jeder Entscheidung und was als Nächstes kommen könnte: [ADR 0009,
Aktualisierung](../../../adr/0009-rust-rutas-calientes.md#actualización-ola-6-se-conectó-la-función-sql-de-mover).

### 15.3 Dokumentation, die sich selbst generiert

**Was von selbst generiert wird.** `pnpm docs:generate` (`apps/server/src/cli/docs.ts`)
schreibt aus dem Code `docs/MAPA.md`, `docs/openapi.json`, den kompletten Ordner
`docs/referencia/` (eine Seite pro Modul mit jedem Befehl und jeder
Abfrage, ihrer Eingabe mit Typen und Beispiel, Berechtigung, Freigabe, ob sie
destruktiv ist, und den Fehlern, die in ihrem Code vorkommen; den Katalog der Einstellungen;
Standardberechtigungen und -rollen; Tabellen und Spalten mit
ER-Diagrammen pro Bereich, gelesen aus einer frisch migrierten temporären Datenbank; die
Ereignisse der Outbox und den Gerätevertrag), `docs/CAMBIOS.md` (aus den
Commit-Nachrichten, nach Tag gruppiert) und die Schritttabelle des Handscanners im
Benutzerhandbuch, dazu `MAPA-DEL-REPO.md` und `llms.txt` im Wurzelverzeichnis (zum schnellen
Lesen, siehe [docs/lectura.md](../../../lectura.md)). Alles trägt den Hinweis „nicht von Hand bearbeiten“, und GitHub markiert es
als generiert (`.gitattributes`). Bei jedem Push auf einen Branch, der weder `main` noch
`capturas` ist, generiert der Workflow `.github/workflows/docs.yml` es neu und macht, wenn sich etwas geändert hat,
den Commit `docs: regenerada` auf genau diesem Branch (mit dem Token des Workflows,
das keine anderen Workflows auslöst, es gibt also keine Schleife); deshalb mach nach einem
Push `git pull`, bevor du weiterarbeitest. Auf `main` wird nichts geschrieben: Der
Job `test` führt `pnpm docs:check` aus, das fehlschlägt, wenn etwas veraltet ist, wenn
eine Seite übrig ist oder wenn ein Befehl, eine Abfrage oder eine Einstellung keine Beschreibung hat (die
Meldung sagt, welche). Die Beschreibung jeder Tabelle kommt aus ihrem `COMMENT ON TABLE`
(Migration 210); eine neue Tabelle bringt ihres in ihrer eigenen Migration mit. Um
auf deinem Rechner zu generieren, brauchst du Postgres (`TEST_ADMIN_DATABASE_URL` oder
`DOCS_ADMIN_DATABASE_URL`) und die Git-Historie; kollidieren zwei Branches beim Zusammenführen in einer
generierten Datei, löse das nicht von Hand: Führe
`pnpm docs:generate` aus und lade es hoch.

**Was weiterhin von Hand geschrieben wird.** Die Handbücher (Benutzer, Administration,
Technik, Barrierefreiheit und Geräte), die Anleitungen in `docs/procesos/`,
`integraciones.md`, `migracion.md`, die ADR, `AGENTS.md`, die README jedes Pakets und die Verzeichnisse
erklären das Warum, die Schritte und die Entscheidungen; das kommt nicht aus dem Code.
Berührt eine Änderung einen Ablauf, aktualisiere sein Handbuch im selben Commit und
nutze die generierte Referenz (oder den Diff von `docs/referencia/`, den deine
Änderung mitbringt), um zu sehen, welche Namen, Felder, Berechtigungen oder Einstellungen sich geändert haben.
`CAMBIOS.md` ändert sich mit jedem Commit, deshalb lädt der Workflow keinen Commit nur
dafür hoch: Es wird mit der nächsten Dokumentationsänderung aktualisiert, und
`docs:check` akzeptiert die Version, die vor dem letzten Commit erstellt wurde, der es berührt hat
(dieser Commit kann sich nicht selbst auflisten).

## 16. Backup, Wiederherstellung und Betrieb

```mermaid
flowchart TD
  A(["pg_dump -Fc täglich"]) --> B["respaldo-externo.sh: verschlüsselt mit age<br/>und lädt mit Object Lock nach S3"]
  P(["Archiviertes WAL: PITR"]) --> Q["restaurar-a-un-instante.sh"]
  B --> C["verificar-respaldo-externo.sh<br/>von einer anderen Maschine"]
  C --> D["restaurar-respaldo.sh in eine<br/>neue Datenbank, nie darüber"]
  Q --> E
  D --> E["pnpm check: Kette, Salden<br/>und minimale Rechte"]
  E --> F{"Alles OK?"}
  F -->|ja| G(["Verlässliches Backup"])
  F -->|nein| H(["Vertrau dieser Kopie nicht:<br/>OPERACION.md"])
```

Alles zur Produktion (Backups mit dem Profil `backup` von Docker Compose,
Wiederherstellung in eine neue Datenbank, Aktualisieren, Überwachen, Schlüssel und Passwörter rotieren
und Erholung nach einem Vorfall) steht in [docs/OPERACION.md](../../../OPERACION.md).
Das Wesentliche für alle, die den Code warten:

- `pg_dump -Fc` sichert alles: Daten, Warteschlange, Outbox und Audit-Log.
- `scripts/restaurar-respaldo.sh <archivo> <base nueva>` schreibt nie über
  eine bestehende Datenbank und führt am Ende `check` aus.
- Die Migrationen laufen beim Start von selbst (`MIGRATE_ON_START`, standardmäßig ja),
  mit einer Postgres-Sperre, damit zwei Instanzen nicht gleichzeitig migrieren.
- Externes Backup: `scripts/respaldo-externo.sh` (Image `docker/backup/Dockerfile`,
  Dienst `backup-externo`) verschlüsselt mit dem öffentlichen age-Schlüssel und lädt mit
  Object Lock nach S3; `scripts/verificar-respaldo-externo.sh` lädt es herunter, entschlüsselt es und
  stellt es auf einer anderen Maschine wieder her. PITR: `docker-compose.pitr.yml` (Archivierung des
  WAL) und `scripts/restaurar-a-un-instante.sh`; `scripts/prueba-pitr.sh` ist der
  End-to-End-Test, den die CI ausführt (Job `pitr`).

### 16.1 Abwehr, wenn jemand in den Server eindringt

```mermaid
flowchart TD
  A(["Angreifer mit der Verbindung der App"]) --> B{"Was versucht er?"}
  B -->|DELETE, TRUNCATE, DROP,<br/>Trigger deaktivieren| C(["42501: ohne Privileg"])
  B -->|viele destruktive Aktionen<br/>mit einem gestohlenen Konto| D(["Benutzer gesperrt und Warnung"])
  B -->|Festplatte verschlüsseln oder löschen| E["Backup außerhalb des Servers,<br/>unveränderlich und verschlüsselt"]
  E --> F(["Auf einen Zeitpunkt<br/>vor dem Angriff wiederherstellen"])
  B -->|eine Integrationssignatur wiederverwenden| G(["Signatur schon benutzt: wird abgelehnt"])
```

Das Bedrohungsmodell nach Zugriffsebene steht in [docs/seguridad.md](../../../seguridad.md).
Für alle, die den Code warten:

- **Minimale Rechte in der Datenbank.** `db/migrate.ts` › `grantAppRole` lässt der
  Rolle der App (`APP_DB_ROLE`, standardmäßig `wms_app`) `SELECT, INSERT,
  UPDATE` und sonst nichts: kein `DELETE`, `TRUNCATE`, `TRIGGER`, `REFERENCES` und kein
  `CREATE` in den Schemas. Da sie Eigentümerin keiner Tabelle ist, kann sie weder `DROP`,
  `ALTER` noch Trigger deaktivieren. `core/privilegios-db.ts` prüft das (genutzt von
  `cli/check.ts` und `GET /api/doctor`), und `test/seguridad-ataques.test.ts` versucht
  jeden Angriff mit der Verbindung der App und erwartet den Fehler `42501`.
- **Auffällige Aktivität.** `core/anomalias.ts` legt die Schwellen fest (Einstellungen
  `security.anomaly_*`), zählt in `wms.command_log` und in `wms.security_event`
  (Migration 170: fehlgeschlagene Anmeldungen und Exporte, nur anhängen) und legt
  Warnung + Ereignis `security.anomaly` an. Läuft jede Minute mit `registerPeriodic`
  (`modules/security.ts`). Ein neuer Befehl, der archiviert oder Berechtigungen ändert, wird
  automatisch erfasst, wenn er der Namenskonvention folgt (`*.archive`, `user.*`, `role.*`,
  `apikey.*`, `setting.*`); wenn nicht, ergänze ihn in `COMMAND_PATTERNS`.
- **Integrationen.** Die HMAC-Signatur wird mit `safeEqual` verglichen (konstante
  Zeit), mit einem Fenster von 5 Minuten, und eine schon benutzte Signatur wird mit
  einer anderen `message_id` nicht akzeptiert (`inbox_message.signature_sha256`, eindeutiger Index).
- **MFA.** `security.mfa_required_roles` akzeptiert `"*"` (alle mit allen
  Berechtigungen); `me.mfa_begin` verlangt den aktuellen Code, wenn MFA schon eingerichtet ist.

### 16.2 Observability

Logs, Traces, Fehlerverfolgung und Metriken, ohne verpflichtende
kostenpflichtige Dienste: Alles funktioniert nur mit der App und Postgres, und jedes
externe Stück (OpenTelemetry-Collector, Prometheus, Grafana, Sentry oder GlitchTip) wird
mit einer Variablen eingeschaltet. Der Code liegt in `apps/server/src/obs/`.

**Was es vorher gab und was hinzukam (Welle 7).** Schon vorher gab es das Befehlsprotokoll
(`wms.command_log`), die Fehler (`wms.command_failure`), das verkettete
Audit-Log (`wms.audit_log`), die Sicherheitsereignisse (`wms.security_event`),
das Geräteprotokoll (`wms.device_journal`), die Zustellungen der Webhooks
(`wms.webhook_delivery`), `GET /api/doctor` und `pnpm check`. Was fehlte:
Unerwartete Fehler kamen nur über `console.error` heraus (ohne Format und
Kontext), es gab keinen Code, der die Anfrage mit ihrem Befehl, ihren
Ereignissen und Jobs verbindet, die Fehler von Web-App, Handscanner und Gateway kamen
nicht beim Server an, und es gab keine Metriken.

```mermaid
flowchart LR
  W(["Web oder Handscanner"]) -->|"POST /api/commands/..."| M["observeHttp: öffnet den Trace<br/>und antwortet mit x-trace-id"]
  M --> B["Bus: gemessene Schritte<br/>vorbereiten, Handler, Commit"]
  B -->|"set_config wms.trace_id"| DB[("command_log, command_failure,<br/>outbox_event, job: trace_id")]
  DB --> K["Worker: der Job folgt<br/>demselben Trace"]
  B --> L["JSON-Log<br/>(stdout)"]
  B --> E["error_group<br/>(falls fehlgeschlagen)"]
  W -->|"Browserfehler<br/>POST /api/client-errors"| E
  G(["Gateway"]) -->|"POST /api/devices/errors"| E
  B --> R["Schritte im Speicher<br/>(view.trace)"]
  R -.->|"falls OTEL_EXPORTER_OTLP_ENDPOINT"| O(["OpenTelemetry-Collector"])
  E -.->|"falls SENTRY_DSN"| S(["Sentry oder GlitchTip"])
  P(["Prometheus"]) -->|"GET /metrics"| X["metricas.ts"]
```

**JSON-Log (`obs/log.ts`).** Eine JSON-Zeile pro Vorgang auf der Standard-
ausgabe (Fehler und Warnungen auf stderr), bereit für Docker, systemd, Loki oder
CloudWatch. Felder: `time`, `level`, `msg`, `traceId` und je nach Vorgang
`orgId`, `user` (interne ID), `command`, `ms`, `result` und `code`. Vorgänge:
`comando` (einer pro Befehl: erfolgreiche auf debug, abgelehnte auf
info, Fehler auf error), `comando_lento` (info, der Befehl, der
`LOG_SLOW_COMMAND_MS` oder länger gebraucht hat, standardmäßig 500), `consulta` (debug), `peticion`
(debug bei Erfolg, info bei Ablehnung, error bei Fehler), `trabajo`,
`error_inesperado`, `worker_fallo`. Warum die erfolgreichen auf debug stehen:
Eine Zeile pro Scan jedes Handscanners kostete den Server bis zu 14 % bei
50 Bedienpersonen gleichzeitig (gemessen mit `pnpm bench --rf`); die Metriken zählen dagegen
alle. Die Eingaben der Befehle werden **nicht**
protokolliert (sie können Kundendaten enthalten). Alles läuft durch `redact()`: Es verbirgt
Felder mit sensiblem Namen (Passwort, Token, Cookie, E-Mail, Telefon,
Adresse, Karte …) und in Texten `Bearer`-Tokens, Schlüssel `aa_`,
Gerätetokens `aad_`, Schlüssel `sk-`, E-Mail-Adressen und Passwörter in URLs.
Variablen: `LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`; standardmäßig
`info`, in den Tests `silent`) und `LOG_FORMAT` (`json` oder `texto`).

**Traces (`obs/trace.ts`).** Jede HTTP-Anfrage hat einen Trace-Code mit
32 Hexadezimalzeichen (W3C-Format), der in `AsyncLocalStorage` mitläuft:

- Er wird im Header `x-trace-id` **jeder** Antwort und im
  Body der Fehler (`error.traceId`) zurückgegeben. Die Web-App zeigt ihn als
  „Fehlercode: 4f3a9c1e“ (die ersten 8; den vollständigen kopiert man durch
  Antippen), und der Handscanner setzt ihn unter den Fehler, ohne dass die Sprachausgabe ihn vorliest.
- Schickt der Aufrufer ein gültiges `traceparent` (W3C) oder `x-trace-id`, wird
  dieser Trace fortgesetzt; ein seltsamer Wert wird ignoriert.
- Der Bus setzt `wms.trace_id` in derselben Abfrage, die die Organisation setzt (das
  kostet keinen weiteren Weg zur Datenbank). Die Spalten `trace_id` von `command_log`,
  `command_failure`, `outbox_event` und `job` übernehmen ihn von selbst mit ihrem `DEFAULT`
  (Migration 240), einschließlich der SQL-Funktion des Schnellpfads für Umlagern.
- Der Worker führt jeden Job innerhalb des Traces aus, den `job.trace_id` mitbringt; die
  Zustellungen von Webhooks erben den des Ereignisses und senden `traceparent` und
  `x-trace-id` an das empfangende System.
- Gemessene Schritte (Spans): die Anfrage, `comando <nombre>`, `preparar` (prüfen,
  Berechtigungen, Protokoll), `handler <nombre>`, `subcomando <nombre>` (`ctx.call`),
  `commit`, `después del commit`, `consulta <nombre>` und `trabajo <tipo>`. Im
  Speicher bleiben die letzten `TRACE_BUFFER_SIZE` Traces (1000) für
  `view.trace`. Mit `OTEL_EXPORTER_OTLP_ENDPOINT` werden sie außerdem stapelweise an
  einen Collector per OTLP/HTTP mit JSON geschickt (`obs/otlp.ts`, ohne OpenTelemetry-
  Pakete; außerdem `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`,
  `OTEL_EXPORTER_OTLP_HEADERS` und `OTEL_SERVICE_NAME`). Antwortet der Collector
  nicht, werden die Stapel verworfen, ohne jemanden aufzuhalten.

**Fehlerverfolgung (`obs/errores.ts`, Tabelle `wms.error_group`).** Jeder Fehler
wird nach seinem Fingerabdruck gruppiert: Herkunft, Code, Ort (Befehl, Seite oder Gerät),
Meldung ohne Zahlen, IDs und Texte in Anführungszeichen, und die erste Zeile des
Stacks ohne Zeilennummer und ohne den Hash der Web-Dateien. Die Gruppe speichert
Anzahl, erstes und letztes Mal, die letzten 5 Trace-Codes, den letzten
Benutzer und die Version. Stufen: `error` (Fehler: 500, Ausnahme in der Web-App,
Gerät ausgefallen, Job erschöpft) und `aviso` (fachliche Ablehnungen eines Befehls:
kein Bestand, keine Berechtigung, ungültige Angabe). Herkünfte:

| Herkunft | Wer ihn meldet |
|---|---|
| `servidor` | Der Bus (`obs/comandos.ts`) für jeden fehlgeschlagenen Befehl; `app.onError` für Fehler außerhalb eines Befehls; die Jobs nach dem Commit |
| `worker` | Ein Job bei seinem letzten Versuch; ein Teil des Workers, der fehlschlägt (höchstens einer alle 5 Minuten) |
| `web`, `pistola` | `apps/web/src/lib/errores.ts`: nicht abgefangene Fehler des Browsers und 500er-Fehler der API, über `POST /api/client-errors` (nur mit Sitzung, `CLIENT_ERROR_RATE_PER_MINUTE` pro IP, standardmäßig 30, höchstens 16 KB, Route ohne `?consulta`) |
| `gateway` | `apps/gateway`: jedes `ERROR` im Log, über `POST /api/devices/errors` mit dem Token des Geräts (dieselbe Meldung einmal pro Minute, 30 pro Minute) |

Das Schreiben hält die Benutzer nie auf: Es läuft, ohne zu warten, und eine Häufung desselben
Fehlers wird in einem einzigen Schreibvorgang zusammengefasst. Meldung und Stack werden mit
`redactText` bereinigt, bevor sie gespeichert werden. Tritt eine erledigte Gruppe wieder auf, wird sie
von selbst wieder geöffnet. Optional: Mit `SENTRY_DSN` (Sentry oder GlitchTip, das frei ist und
dasselbe Format nutzt) werden die der Stufe `error` auch dorthin geschickt, höchstens einer
pro Fingerabdruck und Minute, nur mit internen IDs.

Abfragen und Befehl (`modules/observabilidad.ts`; Berechtigungen `support.view` und
`support.resolve`, Standardrolle `support` „Soporte técnico“ (technischer Support); die technischen
Meldungen werden absichtlich nicht für `view.*` geöffnet):

- `view.errors` ({ level, source, search, includeResolved, sinceHours, limit })
  → Gruppen mit `trace_id`, `where`, `username`, `message`, `count`,
  `first_seen_at`, `last_seen_at`. Fehler ohne Organisation sieht nur,
  wer `*` hat.
- `view.trace` ({ traceId }, vollständig oder die ersten 8 Zeichen) →
  `commands`, `failures`, `events`, `jobs`, `errors` und `steps` (Name, Beginn
  und Dauer in ms). Die Schritte im Speicher werden nur gezeigt, wenn die Datenbank bestätigt,
  dass der Code zu dieser Organisation gehört.
- `error.resolve` ({ fingerprint, note }).

**Metriken (`obs/metricas.ts`, `GET /metrics`).** Prometheus-Textformat,
ohne Pakete. Mit `METRICS_TOKEN` verlangt es `Authorization: Bearer`;
ohne Token antwortet es nur demselben Rechner oder einer privaten IP, die nicht
über einen Proxy kommt (`METRICS_ENABLED=false` schaltet es ab). In Produktion warnt `GET
/api/doctor`, wenn das Token fehlt. Metriken:

| Metrik | Was sie misst |
|---|---|
| `wms_command_duration_seconds{command,result}` | Histogramm pro Befehl (1 ms bis 10 s); `result` = ok, error, replayed, dry_run, pending_approval |
| `wms_command_errors_total{command,code}` | Fehlgeschlagene Befehle pro Code |
| `wms_query_duration_seconds{query,result}` | Histogramm der Abfragen |
| `wms_http_requests_total{method,status}` | Anfragen pro Klasse (2xx, 4xx, 5xx) |
| `wms_errors_total{source,level}` | Verfolgte Fehler pro Herkunft |
| `wms_outbox_pending`, `wms_outbox_oldest_seconds` | Warteschlange der Outbox und Alter des ältesten Ereignisses |
| `wms_jobs{status}`, `wms_jobs_finished_total{kind,result}` | Jobs in der Warteschlange oder laufend, und abgeschlossene |
| `wms_worker_runs_total{loop,result}`, `wms_worker_last_ok_timestamp_seconds{loop}` | Durchläufe des Workers und der letzte erfolgreiche jedes Teils |
| `wms_error_groups_open`, `wms_database_up` | Unerledigte Fehler in 24 h und ob die Datenbank antwortet |
| `process_resident_memory_bytes`, `process_uptime_seconds`, `nodejs_eventloop_delay_p99_seconds` | Speicher, Laufzeit und Verzögerung der Event-Loop |

Ein Befehls- oder Abfragename, den es nicht gibt, wird als `desconocido` gezählt,
damit niemand erfundene Serien anlegt. Kein Label enthält Daten von
Personen.

**Profil `observabilidad` von Docker Compose** (standardmäßig aus):
`docker compose --profile observabilidad up -d` startet einen
OpenTelemetry-Collector (`docker/observabilidad/otel-collector.yaml`), Jaeger, um
die Traces zu sehen, Prometheus (`prometheus.yml`, liest `app:8080/metrics`) und Grafana mit
dem bereits geladenen Dashboard „almacen-abierto“ (Befehle pro Minute, p95-Latenz pro
Befehl, Fehler nach Code und nach Herkunft, Outbox, Jobs, Worker und Verzögerung
des Servers). Setze `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`
und `GRAFANA_ADMIN_PASSWORD` in `.env`. Die Ports (3000, 9090, 16686) lauschen nur
auf `127.0.0.1`. Die Images haben eine feste Version; die dieses Profils
werden in der CI nicht getestet.

**Kosten für die Geschwindigkeit.** Ein erfolgreicher Befehl macht keinen zusätzlichen Weg
zur Datenbank: Der Code steckt in der Abfrage, die schon die Organisation setzte. Es
kommen ein paar Schritte im Speicher und die Summe im Histogramm hinzu; die Log-Zeile
wird nur auf debug-Stufe gebaut oder wenn der Befehl langsam war. Ein Befehl, der
fehlschlägt, macht einen Schreibvorgang mehr in `error_group`, ohne darauf zu warten. Gemessen mit
`pnpm bench --rf` (14 Befehle des Handscanners, derselbe Rechner, Welle 7): dieselben
Abfragen und dieselben Roundtrips wie vorher bei allen 14 Befehlen, und
die Latenz 3 bis 5 % höher in den ähnlichsten Läufen (zum Beispiel
`inventory.move` im Leerlauf 12,1 gegenüber 10,6 bis 12,1 ms, bei 50 gleichzeitig p50 67
gegenüber 60 bis 65 ms), innerhalb des Rauschens dieser Maschine, das zwischen zwei Läufen
ohne Änderungen bis zu 15 % schwankte. Mit der Zeile pro Befehl auf info-Stufe stiegen die Kosten
bei 50 gleichzeitig auf 7 bis 14 %: deshalb steht sie auf debug.

**Für alle, die Code ergänzen.** Nutze `logger` aus `obs/log.ts`, nie
`console.log` im Server; miss einen Schritt mit `span('nombre', attrs, fn)`; ein
Fehler, den der Support sehen soll, geht über `trackError(sql, {...})`. Die Tests
liegen in `apps/server/test/observabilidad.test.ts`.

### 16.3 KI-Assistent: Positivliste, Bestätigung und Sperren

Der Assistent (Chatbot) ist eine weitere Tür ins System, deshalb hat er
eigene Schlösser zusätzlich zu denen des Busses. Details für Benutzer und Tabelle pro
Rolle im [Handbuch des Chatbots](../../../manuales/chatbot.md#seguridad-qué-puede-y-qué-no-por-rol).

- **Positivliste, keine Sperrliste.** `apps/server/src/modules/ai-seguridad.ts`
  deklariert `CHAT_COMMANDS` (jeder Befehl mit seiner Nutzung: `propone`, `ensayo` oder
  `interno`), `SCENARIO_COMMANDS` (nur für Szenariopläne, die zurückgerollt
  werden) und `CHAT_QUERIES`. `NUNCA` ist ein zweites Netz (Präfixe wie
  `user.`, `role.`, `setting.`, `import.`, `safety_exception.`, `device.`,
  `flow.publish`), das über allem steht. `revisarComando(services, nombre, uso)`
  lehnt außerdem Destruktives ab und was Geheimnisse liefert. Ein neuer Befehl
  kommt nicht in den Chat, bis jemand ihn in die Liste aufnimmt; der Test
  `test/chatbot-seguridad.test.ts` prüft, dass die Liste nicht mit `NUNCA` kollidiert.
- **Echter Benutzer.** Jeder Lesevorgang ist `runQuery(sql, registry, actor, …)` und
  jede Ausführung ist `bus.execute(actor, …)` oder ein Probelauf mit `dryRun`, immer
  mit dem Akteur der Person (Berechtigungen, Geltungsbereich, RLS pro Organisation und
  Mandant, Freigaben). Nur Akteure mit `kind = 'user'` nutzen den Chat.
- **Bestätigung.** `saveProposal` speichert in `wms.ai_chat_log.proposal` den
  SHA-256-Fingerabdruck eines zufälligen 32-Byte-Tokens (`tokenHash`), den Fingerabdruck
  des Inhalts (`contentHash` aus Organisation, Person, Befehl und Eingabe
  mit sortierten Schlüsseln) und `expiresAt`. Die Seite bekommt das Token einmal.
  `confirmProposal` akzeptiert nur `{ proposalId, token, confirmText }`
  (`.strict()`) und prüft Eigentümer, Token (`timingSafeEqual`), Fingerabdruck, Positiv-
  liste, Probelauf, Ablauf und vorherige Nutzung unter
  `pg_advisory_xact_lock(hashtextextended('chat:<id>', 0))`. Die Szenariopläne
  folgen denselben Regeln (`runScenarioPlan`).
- **Daten als Daten.** `asData()` umschließt das Gelesene mit `<datos>` und maskiert
  `<`; der Schritt, der Befehle vorschlägt, bekommt keine Daten aus der Datenbank. Auch
  `explainErrorAi` und `suggestMappingAi` umschließen den Fehler und die Spalten, die
  von außen kommen.
- **Obergrenzen.** `conTopes()` begrenzt jeden Turn auf 4 Aufrufe des Modells, 100 000
  Zeichen Eingabe und 60 000 Antwort. Kontingente pro Person (Minute und
  Tag) und Organisation in `checkLimits`; Nachricht höchstens 8000 Zeichen.
  Die Routen `/api/ai/*` laufen durch `guardedAi` mit denselben Regeln.
- **Geheimnisse.** `sinSecretos()` entfernt den Wert jeder Umgebungs-
  variablen, deren Name nach Geheimnis aussieht (`KEY`, `SECRET`, `TOKEN`,
  `PASSWORD` …), und was `redactText()` aus `obs/log.ts` erkennt; das gilt für
  Antworten, Fehler und jede Zeile des Protokolls (außer `proposal`, das
  ist, was ausgeführt wird, und durch seinen Fingerabdruck geschützt ist).
- **Protokoll.** Jede Sperre ist eine Zeile `kind = 'bloqueo'` (Migration 300)
  mit `result.motivo` und `result.detalle`. Um Versuche zu prüfen:
  `view.ai_chat_log` mit `{ "kind": "bloqueo" }`.

Damit der Assistent einen neuen Befehl vorschlagen kann: Nimm ihn mit seiner Nutzung und
der Begründung, warum er sicher ist (ein Eintrag, lässt sich
rückgängig machen, die Person bestätigt ihn), in `CHAT_COMMANDS` auf, ergänze einen Fall in
`test/chatbot-seguridad.test.ts` und die Zeile in der Tabelle des Chatbot-Handbuchs.

## 17. Rezepte: wie man Dinge ergänzt

Vor jedem Rezept: einfacher Code, auf Spanisch kommentiert, Namen auf
Englisch, SQL immer mit Templates `sql\`…\``, nada de `DELETE` (also kein DELETE), und ein Test
pro Befehl. Ist es eine Anpassung für dein Lager und nichts für alle,
mach es in `src/local/`.

### 17.1 Ein Befehl

```mermaid
flowchart LR
  A(["r.command in src/modules"]) --> B["zod-Schema, scope,<br/>needsApproval, destructive"]
  B --> C["Berechtigung in der Rolle"]
  C --> D["Test: Normalfall, Ausnahmen<br/>und negative Berechtigungstests"]
  D --> E["pnpm docs:generate"]
  E --> F{"CI grün?"}
  F -->|nein| D
  F -->|ja| G(["Bereit zum Zusammenführen"])
```

1. Wähle das Modul (`src/modules/<proceso>.ts`) oder leg eines mit
   `registerX(r)` an und nimm es in `coreModules` in `modules/index.ts` auf.
2. Deklariere den Befehl mit `r.command({...})` wie in 3.2. Bewegt er Bestand,
   nutze `applyMovement`; liest er eine einstellbare Regel, `resolveSetting`.
3. Ist er sensibel, `needsApproval` und/oder `destructive: true`.
4. Ergänze die Berechtigung in der passenden Rolle (die Basisrollen stehen in
   `modules/security.ts`; `admin` hat `*`).
5. Teste in `apps/server/test/<proceso>.test.ts`: den Normalfall, jede
   Ausnahme und den negativen Berechtigungstest.
6. `pnpm docs:generate` aktualisiert MAPA.md und openapi.json (die CI verlangt es).
7. Der KI-Assistent sieht ihn **nicht**, bis du ihn in seine Positivliste aufnimmst
   (siehe [16.3](#163-ki-assistent-positivliste-bestätigung-und-sperren)).

Kleines Beispiel: den ganzen Bestand einer Charge wegen einer Temperaturwarnung
eines Kühlraums sperren (siehe das [Handbuch Kühlkette](frio.md) für den kompletten
Fall).

```ts
r.command({
  name: 'camera.excursion_hold',
  description: 'Retiene los lotes de una cámara por una excursión de temperatura, con motivo.',
  input: z.object({ warehouseCode: code, zoneCode: code, reason: z.string().min(5).max(300) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    // Sucht die Chargen mit Bestand in der Zone und sperrt sie mit dem Befehl des Kerns.
    const lots = await ctx.tx<{ sku: string; lot_code: string }[]>`
      SELECT DISTINCT it.sku, l.lot_code
      FROM wms.inventory_balance b JOIN wms.location loc ON loc.id = b.location_id
      JOIN wms.zone z ON z.id = loc.zone_id JOIN wms.item it ON it.id = b.item_id JOIN wms.lot l ON l.id = b.lot_id
      WHERE b.org_id = ${ctx.orgId} AND z.code = ${i.zoneCode} AND b.qty > 0`;
    for (const l of lots) await ctx.call('lot.hold', { sku: l.sku, lotCode: l.lot_code, reason: i.reason, reasonCode: 'TEMPERATURA' });
    await ctx.emit('camera.excursion', { zone: i.zoneCode, lots: lots.length });
    return { held: lots.length };
  },
});
```

(Das ist ein Dokumentationsbeispiel: Prüf die Namen von Tabellen und Spalten in den
Migrationen, bevor du es kopierst.)

### 17.2 Ein RF-Ablauf

```mermaid
flowchart LR
  A(["Objekt in BASE_FLOWS"]) --> B["taskKind, expect, setup und done"]
  B --> C["Fälle in rf-pasos.ts und Budget"]
  C --> D["pnpm docs:generate:<br/>Tabelle im Handbuch"]
  D --> E["Tests ui und e2e, wenn kritisch"]
  E --> F(["Fertig"])
  A -.->|nur einen bestehenden ändern| G(["Variante unter Anpassen, ohne Code"])
```

1. Ergänze ein Objekt in `BASE_FLOWS` in `modules/ui.ts`. Die `id` ist eindeutig, der
   `command` muss existieren, und jedes `field` muss ein Feld seiner Eingabe sein.
   Beispiel: der echte Ablauf `move`:

   ```ts
   {
     id: 'move', title: 'Mover', icon: '↔️', command: 'inventory.move', permission: 'inventory.move', repeat: true,
     steps: [
       { field: 'fromLocationCode', label: 'Escanea la ubicación origen', input: 'scan' },
       { field: 'sku', label: 'Escanea el artículo', input: 'scan' },
       { field: 'lotCode', label: 'Lote', input: 'scan', optional: true, showIf: 'item.lot' },
       { field: 'qty', label: 'Cantidad', input: 'number' },
       { field: 'toLocationCode', label: 'Escanea la ubicación destino', input: 'scan' },
     ],
     done: 'Movidas {result.qty|qty} pzas de {sku}[ lote {lotCode}] de {fromLocationCode} a {toLocationCode}.',
   },
   ```
2. Arbeitet er Aufgaben ab, `taskKind` (`pick`, `putaway`, `count`, `replenish`,
   `yard_move`) und `expect`/`prefill`, um den Scan mit der Aufgabe zu führen; öffnet er
   vorher etwas (einen Wareneingang), `setup`.
3. Gib ihm eine Meldung `done` (was erledigt wurde) und markiere die optionalen Schritte, die nicht
   immer zutreffen, mit `showIf` oder `extra` (nur optionale Schritte; der Test
   prüft das).
4. Ergänze seine Fälle in `src/docs/rf-pasos.ts` und sein Budget in
   `test/rf-pasos.test.ts`; führe `pnpm docs:generate` für die Tabelle im Handbuch aus.
   Teste in `test/ui.test.ts`, dass der Ablauf existiert und seine Felder zum
   Befehl gehören; und, wenn er kritisch ist, einen Durchlauf in `apps/e2e/tests/`.
5. Willst du nur einen bestehenden Ablauf für dein Lager ändern, fass keinen
   Code an: Nutze den **Ablauf-Designer** (13.8), eine Variante unter
   **Anpassen** (`ui.rf_variants`) oder die Abkürzungen (`ui.rf_speed`).
6. Nimm den Ablauf in `FLOW_REGIONS` in `src/docs/flujos-rf.ts` auf (und die Marke
   `<!-- rf-diagrama-…:inicio -->` in seinem Abschnitt des Benutzerhandbuchs), damit
   sein Diagramm generiert wird; `pnpm docs:check` verlangt es.

### 17.3 Eine Einstellung

```mermaid
flowchart LR
  A(["defineSetting: key, default,<br/>schema und scopes"]) --> B["resolveSetting im Handler"]
  B --> C["Erscheint unter Einstellungen und in /api/meta"]
  C --> D{"Ändert es das aktuelle Verhalten?"}
  D -->|ja| E(["In DECISIONES.md vermerken"])
  D -->|nein| F(["Fertig"])
```

```ts
export const MI_AJUSTE = defineSetting({
  key: 'outbound.max_lines_per_tote',
  label: 'Líneas máximas por tote',
  description: 'Cuántas líneas caben en un tote al surtir a carrito. Vacío = sin límite.',
  default: null as number | null,
  schema: z.number().int().min(1).max(200).nullable() as never,
  scopes: ['org', 'warehouse', 'zone'],
});
// Im Handler:
const max = (await resolveSetting<number | null>(ctx.tx, ctx.orgId, MI_AJUSTE.key, { warehouseId, zoneId })).value;
```

Die Einstellung erscheint von selbst unter **Einstellungen** und in `GET /api/meta`. Wähle `scopes`
mit Bedacht: Das sind die Ebenen, auf denen man sie setzen kann. Ändert der Standardwert
das aktuelle Verhalten, vermerke es in [DECISIONES.md](../../../DECISIONES.md).

### 17.4 Eine Regel im Code

```mermaid
flowchart LR
  A(["src/local/mi-regla.ts mit<br/>registerCodeRule"]) --> B["loadLocalModules"]
  B --> C["evaluate liefert Aktionen<br/>aus dem Katalog oder null"]
  C --> D{"Wirft es einen Fehler?"}
  D -->|ja| E["onError: ignore oder block"]
  D -->|nein| F(["Läuft nach dem Kern"])
```

1. Leg `src/local/mi-regla.ts` mit einem `ModuleRegistrar` an, der
   `registerCodeRule` aufruft (kopiere `src/local/ejemplo-regla.ts`, das zuerst
   `unregisterCodeRule` aufruft, damit es neu geladen werden kann).
2. Nimm es in `loadLocalModules()` in `src/local/index.ts` auf.
3. Lies Felder mit `get('item.sku')`, `get('location.contents.skus')` usw.
   (dieselben wie in `view.rule_catalog`). `db` ist nur zum Lesen.
4. Liefere Aktionen aus dem Katalog (`block`, `warn`, `require_approval`,
   `require_field`, `prefer_locations` …) oder `null`.
5. Setz `onError: 'ignore'`, wenn ein Fehler den Betrieb lieber nicht anhalten soll.
6. Teste wie in `test/reglas-propias.test.ts`, „regla en código“.

Die Regel erscheint unter **Eigene Regeln** schreibgeschützt, mit ihrem Protokoll.

### 17.5 Eine Migration

```mermaid
flowchart LR
  A(["Neue NNN_nombre.sql"]) --> B["org_id, protect_table, RLS<br/>und forbid_update, wenn unveränderlich"]
  B --> C["pnpm db:migrate und Tests"]
  C --> D(["wms_app bekommt Rechte<br/>ohne Löschen"])
  A -.->|eine bereits angewandte bearbeiten| X(["Nie: leg eine neue an"])
```

1. Neue Datei `apps/server/src/db/migrations/NNN_nombre.sql` mit der nächsten
   Nummer (heute ist die letzte `130_administracion.sql`). Bearbeite **nie** eine
   bereits angewandte Migration: Leg eine neue an.
2. Jede neue Tabelle: `org_id uuid NOT NULL REFERENCES wms.organization(id)`,
   `SELECT wms.protect_table('wms.x'::regclass);`, RLS mit `org_isolation`
   (6.1) und, wenn sie einen Mandanten speichert, die Mandanten-Policy aus `090_owner_rls.sql`. Ist es
   ein Eintrag, der sich nicht ändern darf, `CREATE TRIGGER immutable BEFORE UPDATE …
   EXECUTE FUNCTION wms.forbid_update();`.
3. Um ein gemeinsames `CHECK` zu erweitern (Status, Bewegungsarten, Aufgaben-
   typen), nutze `SELECT wms.extend_in_check('wms.tabla'::regclass, 'columna',
   ARRAY['nuevo']);` (Migration 080): Es behält, was andere hinzugefügt haben.
4. Führe `pnpm db:migrate` und die Tests aus; `wms_app` bekommt am Ende der Migration Rechte ohne
   Löschen.

```sql
-- 140_lecturas_camara.sql: Temperaturmessungen der Kühlräume (Beispiel)
CREATE TABLE wms.camera_reading (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  zone_id     uuid NOT NULL REFERENCES wms.zone(id),
  read_at     timestamptz NOT NULL,
  celsius     numeric NOT NULL,
  sensor_code text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
SELECT wms.protect_table('wms.camera_reading'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.camera_reading FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
ALTER TABLE wms.camera_reading ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.camera_reading
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
CREATE INDEX camera_reading_zone_time ON wms.camera_reading (zone_id, read_at DESC);
```

### 17.6 Eine Seite

```mermaid
flowchart LR
  A(["pages/MiPantalla.tsx"]) --> B["useSession, useQuery zum Lesen<br/>und command zum Schreiben"]
  B --> C["PageHead, DataTable und ResultNotice"]
  C --> D["Route und Menü mit Berechtigung in App.tsx"]
  D --> E["Route in RUTAS von pantallas.spec.ts"]
  E --> F(["Getestet auf Handy, Tablet<br/>und Desktop"])
```

1. `apps/web/src/pages/MiPantalla.tsx`. Nutze `useSession()` (gewähltes Lager und
   `can(permiso)`), `useQuery(nombre, entrada, habilitado)` zum Lesen und
   `command(nombre, entrada)` zum Schreiben; zeig das Ergebnis mit
   `ResultNotice` (kann `done`, `pending_approval` und Fehler darstellen).
2. Komponenten aus `components/ui.tsx`: `PageHead` (Icon, Titel und
   Erklärung in einer Zeile), `DataTable` (Suche, Sortierung und CSV), `Kpi`,
   `Notice`, `StatusBadge`, `Empty`.
3. In `App.tsx`: die Route (`<Route path="/mi-pantalla" …>`) und den Menüeintrag
   in der passenden Gruppe, mit der Berechtigung, die ihn anzeigt. Füge nur deine
   Zeilen hinzu.
4. Ergänze die Route und ihren Titel in `RUTAS` in `apps/e2e/tests/pantallas.spec.ts`:
   So wird sie auf Handy, Tablet und Desktop getestet (ohne JavaScript-Fehler und
   ohne in die Breite überzulaufen).
5. Wird sie täglich in der Lagerhalle genutzt, nimm sie in die Liste der Screenshots auf.

Minimale Struktur (nach dem Vorbild von `pages/Labor.tsx`):

```tsx
export function MiPantalla() {
  const { warehouse, can } = useSession();
  const datos = useQuery('view.mi_consulta', { warehouseCode: warehouse }, !!warehouse);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const head = <PageHead icon="sliders" title="Mi pantalla">Qué hace, en una línea.</PageHead>;
  if (!warehouse) return <div>{head}<Notice kind="warn">Elige un almacén.</Notice></div>;
  return (
    <div>
      {head}
      <ResultNotice result={result} />
      <DataTable rows={datos.data ?? []} name="mi-pantalla" />
    </div>
  );
}
```

## 18. Screenshots für die Handbücher

```mermaid
flowchart LR
  A(["Merge nach main"]) --> B["capturas.yml: Demo, simulierte<br/>Tage und Playwright"]
  B --> C["Desktop, Tablet und Handy<br/>pro Variante"]
  C --> D[("Branch capturas:<br/>ein Commit, wird ersetzt")]
  D --> E(["Handbücher auf GitHub<br/>verlinken ihn"])
  D --> F["pnpm capturas:bajar"]
  F --> G(["Lokal docs/img,<br/>in .gitignore"])
```

Erstellt werden sie vom Workflow `.github/workflows/capturas.yml`: Er sät die Demo, simuliert
Betriebstage, startet den Server und durchläuft die App mit
`apps/e2e/playwright.capturas.config.ts` auf Desktop (1366×860), Tablet
(iPad Mini) und Handy (Pixel 7). Die Bilder landen im Branch `capturas`
(ein einziger Commit, der bei jedem Lauf ersetzt wird), **nie in `main`**. Die
Handbücher und das README verlinken sie mit der vollständigen Adresse dieses Branches,
`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<nombre>.png?raw=true`,
damit sie auf GitHub sichtbar sind, ohne sie zu kopieren. Um sie offline zu lesen,
kopiert `pnpm capturas:bajar` (`scripts/bajar-capturas.sh`) den Branch nach
`docs/img/`, das in `.gitignore` steht. `pnpm docs:enlaces`
(`apps/server/src/cli/enlaces-docs.ts`, läuft in der CI) prüft, ob jeder
verlinkte Screenshot die richtige Form hat und, wenn es eine lokale Kopie gibt, ob er existiert;
außerdem die internen Links und Anker von README und docs. Konvention:

```
<variante>/<tamaño>/<nombre>.png      (en la rama capturas; docs/img/ si la bajas)
  variante: estandar | farmacia | frio | moda | refacciones
  tamaño:   escritorio | tableta | celular
  nombre:   login, rf-menu, rf-recibir, rf-surtir, rf-contar, rf-mover, rf-mover-paso,
            menu-celular, apariencia y la ruta sin diagonal (inventario, tareas, pedidos…);
            chatbot-* y disenador-* (una por función, solo en estandar)
```

(Auf Deutsch: Variante, Größe – Desktop, Tablet, Handy – und Name, also die Route
ohne Schrägstrich; chatbot-* und disenador-* je eine pro Funktion, nur in estandar.)

Die Branchenscreenshots kommen aus `pnpm seed:nicho <nombre>`, mit dem Thema der jeweiligen Branche.

Die des Assistenten (`chatbot-*`) und des Designers (`disenador-*`) kommen aus
`apps/e2e/capturas/asistente-disenador.capturas.ts`, eine pro Funktion (Liste in
`recorrido.ts`). Weil sich der Assistent je nach Umgebung anders verhält, startet die
Playwright-Konfiguration zwei weitere Server auf derselben Datenbank,
einen mit `APP_ENV=pruebas` (Port 8093, wo die Szenariotests tatsächlich
laufen) und einen mit `APP_ENV=produccion` (8094, wo Ausführen ein CONFIRMAR verlangt und
die Szenarien abgelehnt werden), ohne Migrationen und ohne Worker. Was sie veröffentlichen, wird
am Ende auf den Werkszustand zurückgesetzt.

**Neue Screenshots und die CI.** Screenshots zu erstellen kostet etwa 11 Minuten
Actions, deshalb läuft der Screenshot-Workflow nur beim Eintreffen in `main` (oder von Hand
mit „Run workflow“). In der CI jedes Pushs läuft `pnpm docs:enlaces` mit
`DOCS_CAPTURAS_FALTANTES=aviso`: Ein verlinkter Screenshot, der noch nicht im
Branch `capturas` liegt, erscheint als Warnung, nicht als Fehler. Nach dem Veröffentlichen
führt der Screenshot-Workflow `pnpm docs:enlaces` im strengen Modus aus: Verlinkt ein Handbuch
ein Bild, das es nicht gibt, wird dieser Workflow auf `main` rot. Lokal
prüft `scripts/puerta-local.sh` es ebenfalls streng (mit dem Branch `capturas`,
geholt mit `git fetch`).
Wie man sie von Hand ausführt: [apps/e2e/README.md](../../../../apps/e2e/README.md).

## 19. Mit Hilfe einer KI anpassen

```mermaid
flowchart LR
  A(["Auftrag an die KI"]) --> B["Ihr AGENTS.md und die Dateien<br/>aus der Tabelle unten geben"]
  B --> C["Die KI ändert in einem Branch,<br/>vorzugsweise in src/local"]
  C --> D{"Enthält der Diff DELETE, verkettetes SQL,<br/>Geheimnisse oder neue Abhängigkeiten?"}
  D -->|ja| X["Bitten, es zu entfernen"]
  X --> C
  D -->|nein| E["typecheck, lint, test und,<br/>falls Seiten betroffen, build und e2e"]
  E --> F{"Alles grün?"}
  F -->|nein| C
  F -->|ja| G(["Mit der Demo testen und zusammenführen"])
```

Jeder Assistent (Claude, ChatGPT, Gemini, Copilot, Cursor) kann dir helfen,
wenn du ihm Kontext gibst. [AGENTS.md](../../../../AGENTS.md) erklärt ihm die Regeln, die
nicht gebrochen werden, und welche Datei wofür ist; gib es ihm immer (Claude Code lädt es über `CLAUDE.md` von selbst).

| Ich will ändern … | Dateien, die du ihm gibst |
|---|---|
| Eine Regel meines Lagers ohne Programmieren | `docs/procesos/reglas-propias.md`, die Ausgabe von `view.rule_catalog` und ein Beispiel dessen, was du blockieren willst |
| Eine Regel im Code | `AGENTS.md`, `src/local/ejemplo-regla.ts`, `src/core/custom-rules-schema.ts`, `test/reglas-propias.test.ts` |
| Bei einem Befehl etwas zusätzlich prüfen | `AGENTS.md`, `src/local/index.ts`, das Modul des Befehls und seinen Test |
| Einen neuen Befehl | `AGENTS.md`, `docs/MAPA.md`, das ähnlichste Modul und seinen Test, `test/helpers.ts` |
| Einen RF-Ablauf | `src/modules/ui.ts` (`BASE_FLOWS`), `apps/web/src/rf/RfRunner.tsx` |
| Eine Seite | `apps/web/src/App.tsx`, eine ähnliche Seite, `components/ui.tsx`, `apps/e2e/tests/pantallas.spec.ts` |
| Farben und Marke | `apps/web/src/lib/themes.ts`, `themeSchema` in `src/modules/ui.ts` |
| Ein Themenpaket (Erscheinungsbild ohne Code anzufassen) | `docs/manuales/temas.md` (enthält einen Prompt-Vorschlag), `docs/temas/plantilla.json`; prüfen mit `pnpm tema:validar` |
| Eine Integrationszuordnung | `docs/integraciones.md`, eine echte Beispielnachricht und das Schema des Zielbefehls (`GET /api/meta`) |
| Eine Migration | `AGENTS.md`, `011_import_column_maps.sql`, `080_vas_tipos_y_estados.sql` (für `extend_in_check`) |

Beispielanweisungen zum Kopieren:

- „Lies AGENTS.md. Ergänze in der lokalen Schicht (src/local/) eine Erweiterung `before`
  für `inventory.adjust`, die eine Notiz verlangt, wenn der Artikel zur Klasse
  CONTROLADOS gehört. Fass den Kern nicht an. Schreib den Test dazu in
  apps/server/test/local.test.ts und nutze createTestEnv nur einmal.“
- „Lies AGENTS.md und src/local/ejemplo-regla.ts. Schreib eine Regel im Code für
  `location.validate`, die mehr als 3 verschiedene Chargen desselben Artikels
  auf einem Lagerplatz blockiert. Mit onError 'ignore'. Nimm sie in loadLocalModules auf und teste,
  dass sie die vierte Charge blockiert und Zählungen und Korrekturen durchlässt.“
- „Ergänze in BASE_FLOWS einen RF-Ablauf ‚Palette neu etikettieren‘, der
  `inventory.lpn_relabel` aufruft, mit Schritten zum Scannen der alten und der neuen LPN. Prüfe, ob
  die Felder in der Eingabe des Befehls existieren, und ergänze den Test in ui.test.ts.“

Bevor du die Änderungen annimmst: Prüf den Diff (kein `DELETE`, kein verkettetes
SQL, keine Geheimnisse, keine neuen Abhängigkeiten), führe `pnpm -r typecheck`,
`pnpm lint`, `pnpm test` aus und, falls Seiten betroffen sind, `pnpm --filter @almacen/web
build` und die E2E-Tests. Teste es in einem Branch und mit der Demo (`pnpm db:seed`).

## 20. Umgebungsvariablen

Alle in `.env.example`. Kein Geheimnis gehört ins Repository oder ins Audit-Log.

| Variable | Wofür | Standard |
|---|---|---|
| `POSTGRES_PASSWORD`, `WMS_APP_PASSWORD` | Passwörter, die Docker Compose beim Anlegen der Datenbank und der Rolle `wms_app` nutzt | (Pflicht) |
| `MIGRATION_DATABASE_URL` | Eigentümer des Schemas; migriert nur | `DATABASE_URL` |
| `DATABASE_URL` | Die App, als `wms_app` (ohne Löschen) | (Pflicht) |
| `DATABASE_POOL_SIZE` | Verbindungen pro Prozess | 10 |
| `IMPORT_VALIDATE_CONCURRENCY` | Zeilen eines Migrationsstapels, die gleichzeitig im Probelauf laufen (jede nutzt eine Verbindung aus dem Pool) | 4 |
| `APP_DB_ROLE` | Name der App-Rolle beim Vergeben der Rechte | `wms_app` |
| `PORT`, `HOST` | Wo er lauscht | 8080, 0.0.0.0 |
| `WEB_DIST` | Ordner der kompilierten Web-App | `../web/dist` |
| `MIGRATE_ON_START` | Beim Start migrieren | `true` |
| `WORKER`, `WORKER_ONLY` | Den Worker in diesem Prozess abschalten oder nur den Worker ausführen | `true`, `false` |
| `SETUP_TOKEN` | Erlaubt, die Organisation über das Web anzulegen; leer = nur über die Konsole (empfohlen) | leer |
| `TRUST_PROXY` | Die echte IP hinter deinem Proxy lesen | `false` |
| `SECURITY_DESTRUCTIVE_MAX`, `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` | Sperre bei Häufung | 30 in 10 min |
| `RATE_LIMIT_PER_MINUTE`, `LOGIN_RATE_LIMIT` | Limits pro IP | 600, 20 |
| `DEVICE_RATE_LIMIT_PER_MINUTE` | Anfragelimit pro externem Gerät (Routen `/api/devices/*`) | 1200 |
| `NODE_OPTIONS=--conditions=almacen-dist` | Ist schon im Docker-Image gesetzt: nutzt den kompilierten Gerätevertrag | (im Image) |
| `<SECRETO>_SECRET` | HMAC-Geheimnis jedes Endpoints (Name, den du in `secretEnv` wählst, 16+ Zeichen) | — |
| `EDI_INBOX_DIR` | SFTP-Ordner der EDI-Partner | leer |
| `WEBHOOK_ALLOW_PRIVATE` | Webhooks ins lokale Netz | `false` |
| `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`, `ANTHROPIC_API_KEY` | Optionaler Assistent (`anthropic`, `openai-compatible`, `simulado`); mit Anthropic ist das Standardmodell `claude-opus-5-5` | aus |
| `AI_KEY_<NOMBRE>`, `AI_URLS_PERMITIDAS`, `AI_HOSTS_LOCALES`, `AI_RATE_LIMIT_PER_MINUTE`, `DOCS_DIR` | Chatbot: Schlüssel pro Organisation, erlaubte Adressen, was als internes Netz gilt, Obergrenze pro Minute und Ordner der Handbücher. Siehe [Handbuch des Chatbots](../../../manuales/chatbot.md#6-proveedores-cada-organización-elige-el-suyo) | leer, leer, leer, 30, `docs/` des Repos (`/app/docs` in Docker) |
| `ADMIN_PASSWORD` | Passwort des ersten Administrators bei `create-org` ohne Rückfrage | wird im Terminal abgefragt |
| `LOG_LEVEL`, `LOG_FORMAT` | Stufe und Format des Logs ([16.2](#162-observability)) | `info`, `json` |
| `METRICS_TOKEN`, `METRICS_ENABLED` | Token für `GET /metrics`; `false` schaltet es ab | leer (nur internes Netz), `true` |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_SERVICE_NAME` | Die Traces an einen OpenTelemetry-Collector schicken | aus, `almacen-abierto` |
| `LOG_SLOW_COMMAND_MS` | Ab wie vielen ms ein erfolgreicher Befehl auf info-Stufe ins Log kommt (`comando_lento`) | 500 |
| `TRACE_BUFFER_SIZE` | Jüngste Traces, die für `view.trace` im Speicher bleiben | 1000 |
| `SENTRY_DSN` | Die Fehler auch an Sentry oder GlitchTip schicken | aus |
| `CLIENT_ERROR_RATE_PER_MINUTE` | Fehler der Web-App pro IP und Minute | 30 |
| `GATEWAY_LOG_FORMAT` | `json` für das Log des Geräte-Gateways | Text |
| `TERMINAL_*` | Terminalmodus (VT100/VT220-Handscanner): SSH-Port, Bildschirmprofil, Akzente, Tasten, Telnet aus, Hostschlüssel. Vollständige Liste in [Administration 13.5](../administracion/estandar.md#135-terminalmodus-handscanner-mit-vt100vt220-emulator-ssh-oder-telnet) und [13.10](#1310-terminalmodus-vt100vt220-handscanner-ohne-browser) | siehe Tabelle |
| `TEST_ADMIN_DATABASE_URL`, `TEST_DATABASE_NAME` | Tests | `postgres://postgres:postgres@localhost:5432/postgres`, `almacen_test` |

## 21. Technisches Glossar

| Begriff | Bedeutung hier |
|---|---|
| Befehl | Schreibende Aktion mit Name, Schema, Berechtigung und Handler; läuft im Bus |
| Abfrage | Lesevorgang mit Name (`view.*`, `report.*`) |
| Schicht | `core`, `plugin` oder `local`: wer einen Befehl erweitert hat |
| Idempotenzschlüssel | Kennung, die dafür sorgt, dass ein wiederholter Befehl seine Wirkung nicht verdoppelt |
| Probelauf (`dryRun`) | Alles ausführen und zurückrollen, um das Ergebnis zu sehen, ohne zu speichern |
| Bewegung | Unveränderlicher Bestandseintrag von einer Quelle zu einem Ziel |
| Saldo | Was heute pro Lagerplatz, Artikel, Mandant, Charge, Seriennummer, LPN und Status vorhanden ist; Summe der Bewegungen |
| LPN | Etikett einer physischen Ladeeinheit (Palette, Karton, Box); kann in einer anderen stecken |
| SSCC | 18-stelliger GS1-Code einer logistischen Einheit (in Deutschland NVE) |
| Outbox | Tabelle mit Ereignissen, die zusammen mit der Änderung geschrieben und danach veröffentlicht werden |
| RLS | Row Level Security: Die Datenbank filtert Zeilen nach Organisation und Mandant |
| Einstellung | Konfigurierbarer Wert mit Ebenen (`defineSetting`) |
| Eigene Regel | Regel des Lagers in JSON oder im Code, an einem Andockpunkt |
| Andockpunkt | Zeitpunkt im Prozess, an dem eigene Regeln ausgewertet werden |
| RF-Variante | Änderung eines Terminalablaufs, als Einstellung gespeichert |
| PWA | Installierbare Web-App, die ohne Netz funktioniert |
| ZPL | Sprache der Zebra-Etikettendrucker |
