<!-- fuente: docs/adr/0009-rust-rutas-calientes.md 6de321e18f2e -->
# ADR 0009: Rust in den heißen Pfaden und Desktop-App

[Español](../../adr/0009-rust-rutas-calientes.md) · [English](../../en/adr/0009-rust-rutas-calientes.md) · [简体中文](../../zh-CN/adr/0009-rust-rutas-calientes.md) · [日本語](../../ja/adr/0009-rust-rutas-calientes.md) · [Português](../../pt-BR/adr/0009-rust-rutas-calientes.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** die Entscheidung, den Kern von „Umlagern“ und die Kommissionierzuweisung nicht nach Rust zu portieren (es wurde gemessen; der schnelle SQL-Weg für Umlagern ist schon angebunden), und eine optionale Desktop-App mit Tauri 2 anzubieten.
- **Spring direkt zu:** [Teil 1: Rust](#teil-1-umlagern-und-die-kommissionierzuweisung-nach-rust-portieren) · [Aktualisierung: SQL-Funktion für Umlagern](#aktualisierung-welle-6-die-sql-funktion-für-umlagern-wurde-angebunden) · [Teil 2: Tauri](#teil-2-desktop-app-mit-tauri-2)

Datum: 2026-12-23 · Status: angenommen (Teil 1: nicht nach Rust portieren; der schnelle SQL-Weg für Umlagern ist schon angebunden, siehe [Aktualisierung](#aktualisierung-welle-6-die-sql-funktion-für-umlagern-wurde-angebunden); Teil 2: Tauri als optionale Hülle)

Prototyp, Tests und Messskripte: [native/](../../../native/README.md).
Desktop-App: [apps/desktop/](../../../apps/desktop/README.de.md).

## Teil 1: „Umlagern“ und die Kommissionierzuweisung nach Rust portieren?

### Kontext

Im Lager zählt am meisten, dass jeder Scan mit dem Handscanner sofort
eine Antwort bekommt. `inventory.move` ist der meistgenutzte Befehl in der Lagerhalle und wurde schon
von 28 auf 12 Roundtrips zur Datenbank optimiert (Migration 140). Mit 50 Bedienern gleichzeitig
kommt Node auf fast 100 % CPU, und ein guter Teil davon ist Schreiben auf den Socket; Postgres
verbraucht etwa 3,4 ms CPU pro Bewegung und Node etwa 1,7 ms. Die Frage des
Inhabers: Lohnt es sich, etwas Moderneres und Schnelleres wie Rust dort einzusetzen, wo es etwas bringt, ohne
alles neu zu schreiben (426 Tests sind grün)?

Gemessene Optionen, alle mit denselben Daten und Bewegungen wie der Benchmark des
Servers (1.000 Lagerplätze, 200 Artikel, Bewegungen von 1 Stück):

- **bus**: der aktuelle Befehl in TypeScript.
- **TS-Client, 2 Roundtrips**: die Logik des Normalfalls in TypeScript, aber
  alles in einem Roundtrip anfragen (Lesen und Sperren des Saldos) und im
  zweiten schreiben. Das ist die Kontrollgruppe: Sie trennt „weniger Roundtrips“ von „andere Sprache“.
- **Rust-Client, 2 Roundtrips**: genau dasselbe, in Rust mit tokio-postgres
  (ein eigenes Binary, `native/rust`).
- **PL/pgSQL-Funktion**: der vollständige Befehl in einem einzigen Aufruf an die Datenbank
  (`wms_proto.mover`), aufgerufen aus Node und aus Rust.

Die schnellen Varianten bedienen nur den Normalfall; hat die Bewegung eine
Charge, Seriennummer, Sperre, eigene Regeln, physische Grenzen, verbotene Vermischungen,
zu wenig Saldo usw., wird sie zurückgerollt, und der gewohnte Bus läuft. Der
Paritätstest (`native/bench/paridad.ts`) führt 309 Fälle aus (300 normale und 9, die
den normalen Weg nehmen müssen) und bestätigt, dass alle vier Varianten die Datenbank
**identisch** mit dem Bus hinterlassen: Salden, Bewegungsjournal, Befehlsprotokoll, Ereignisse, Fehler und
Audit-Log, dazu dieselben Ergebnisse und Fehlermeldungen. Der Test
prüft sich selbst: Eine Kopie mit einem Stück Unterschied kommt als „anders“ heraus.

### Zahlen

Rechner: 4 CPU, 15 GB, Postgres 16 auf demselben Rechner, geteilt mit vier anderen
Agenten, die gleichzeitig Tests liefen (deshalb Bereiche).
5.000 gemessene Bewegungen pro Lauf, 3 verschachtelte Läufe, Median. CPU in
Millisekunden pro Bewegung; „Client“ ist der Node- oder Rust-Prozess.

**50 Bediener gleichzeitig** (das Ziel des Plans ist ein Median unter 100 ms):

| Variante | Roundtrips | Bewegungen/s (Bereich) | Median ms (Bereich) | p95 ms | CPU Client | CPU Postgres | CPU gesamt |
|---|---|---|---|---|---|---|---|
| bus (aktuell) | 12 | 532 (478 bis 540) | 90 (89 bis 102) | 136 | 1,41 | 3,02 | 4,43 |
| TS-Client, 2 Roundtrips | 2* | 914 (808 bis 991) | 52 (49 bis 56) | 94 | 0,60 | 2,38 | 2,98 |
| PL/pgSQL-Funktion aus Node | 1 | 1.554 (1.161 bis 1.724) | 26 (26 bis 34) | 67 | 0,10 | 1,88 | 1,98 |
| Rust-Client, 2 Roundtrips | 2 | 1.457 (1.334 bis 1.820) | 31 (25 bis 34) | 65 | 0,10 | 2,10 | 2,20 |
| PL/pgSQL-Funktion aus Rust | 1 | 1.705 (1.523 bis 1.997) | 24 (22 bis 25) | 68 | 0,04 | 1,79 | 1,82 |

**Ein einzelner Bediener** (Latenz ohne Konkurrenz):

| Variante | Median ms | p95 ms | CPU Client | CPU Postgres |
|---|---|---|---|---|
| bus (aktuell) | 3,2 | 6,3 | 2,12 | 1,95 |
| TS-Client, 2 Roundtrips | 2,3 | 5,4 | 0,93 | 1,54 |
| PL/pgSQL-Funktion aus Node | 1,8 | 3,1 | 0,25 | 1,37 |
| Rust-Client, 2 Roundtrips | 1,9 | 3,2 | 0,24 | 1,58 |
| PL/pgSQL-Funktion aus Rust | 1,5 | 2,3 | 0,08 | 1,21 |

\* Der Roundtrip-Zähler zeigt beim TS-Client 3: postgres.js schickt, was
über 1 KB hinausgeht, sofort und den Rest einen Augenblick später, ohne auf eine
Antwort zu warten. Gewartet wird 2-mal, genau wie beim Rust-Client.

**Kommissionierzuweisung** (`allocateOrder`, nicht portiert; `wave.release` mit 400
Aufträgen zu je 5 Positionen, eine einzige Verbindung):

| Messgröße | Gesamt | Pro Position |
|---|---|---|
| Zeit | 7,7 s | 3,8 ms |
| Roundtrips zur Datenbank | 45.653 | 22,8 |
| CPU von Node | 3,6 s | 1,80 ms |
| CPU von Postgres | 4,3 s | 2,17 ms |

### Was die Zahlen sagen

1. **Was ins Gewicht fällt, sind die Roundtrips, nicht die Sprache.** Von 12 Roundtrips auf 1
   zu gehen verdreifacht die Bewegungen pro Sekunde und senkt den Median bei 50 gleichzeitig
   von 90 auf 26 ms, aus Node heraus, ohne Rust. Es senkt auch die CPU von Postgres von 3,0 auf
   1,9 ms pro Bewegung: Jeder Roundtrip ist eine Abfrage mehr, die Postgres
   empfangen, planen und beantworten muss.
2. **Rust gewinnt nur, wenn die Logik im Client bleibt.** Mit derselben
   Logik und 2 Roundtrips schafft Rust 1,6-mal so viele Bewegungen pro Sekunde wie
   TypeScript (1.457 gegenüber 914), weil es 0,10 ms CPU statt 0,60 braucht.
   Wird die Arbeit aber in der Datenbank erledigt, verbraucht der Client fast nichts (0,10 ms bei
   Node, 0,04 bei Rust), und der Unterschied geht im Rauschen unter (1.554 gegenüber
   1.705, mit überlappenden Bereichen).
3. **Mit einem einzigen Roundtrip ist Postgres die Grenze.** Bei 1,8 bis 1,9 ms CPU pro
   Bewegung ergeben 4 CPU eine Obergrenze von etwa 2.000 Bewegungen pro Sekunde, und
   genau das wurde gemessen. Kein Client in keiner Sprache kommt über diese Grenze.
4. **Die Zuweisung ist durch Roundtrips begrenzt.** 22,8 Roundtrips pro Position:
   Jede Position löst 4 mehrstufige Einstellungen auf (Strategie, Mindestrestlaufzeit,
   aus der Lagerung kommissionieren, stückweise kommissionieren), und jede macht 4 Abfragen nacheinander
   (`buildCandidates` in `core/config.ts`: Artikel-Lager, Klassen, Familien und
   die Einstellung). Node und Postgres wechseln sich ab (CPU gesamt ≈ Zeit). Rust würde die
   Hälfte von Node einsparen, also höchstens doppelt so schnell sein; diese Einstellungen einmal
   pro Artikel innerhalb des Befehls aufzulösen, würde etwa 14 der 22,8 Roundtrips und den
   Großteil der CPU auf beiden Seiten einsparen, in TypeScript (geschätzt, nicht gemessen).

Was der Rust-Prototyp nicht enthält und in Produktion zusätzlich leisten müsste:
HTTP, Sitzung, Eingabevalidierung (hier macht das Node mit zod), Berechtigungen,
lokale Schichten und Regeln im Code. Ein echter Rust-Dienst würde mehr verbrauchen als
gemessen und einen Netzwerksprung zwischen Node und Rust hinzufügen. Ein Add-on innerhalb von
Node (napi-rs) vermeidet das nicht: Es kann die Transaktion von postgres.js nicht nutzen,
müsste also den ganzen Bus mitnehmen (Befehlsprotokoll, Idempotenz, Audit-Log,
Ereignisse), damit der Befehl eine einzige Transaktion bleibt.

### Entscheidung

- **Nicht nach Rust portieren**: weder `inventory.move` noch `allocateOrder`. Der Vorteil von
  Rust gegenüber TypeScript verschwindet, sobald die Roundtrips zur Datenbank wegfallen, und der
  Preis ist hoch: eine zweite Sprache samt Build-Kette in der CI und im
  Docker-Image, Geschäftsregeln doppelt in zwei Sprachen und ein
  Projekt, das der Inhaber einfach und kommentiert halten wollte, damit andere es
  pflegen können.
- **Für Umlagern ist der nächste Schritt ein schneller Weg mit einem einzigen Aufruf an
  die Datenbank**, vom Inhaber entschieden und in einem eigenen Branch umgesetzt (nicht in diesem,
  um nicht mit der parallel laufenden Optimierungsarbeit in TypeScript
  zu kollidieren). In Welle 6 erledigt, siehe die Aktualisierung unten:
  1. `native/sql/mover_rapido.sql` in eine Migration überführen (`wms.mover_rapido`).
  2. Der Handler von `inventory.move` ruft ihn zuerst auf und macht, wenn er
     „normaler Weg“ antwortet, wie bisher mit `applyMovement` weiter.
  3. Den Paritätstest nach `apps/server/test` verschieben, damit er in der CI läuft.
  4. Einen Test ergänzen, der fehlschlägt, wenn sich `core/inventory.ts`,
     `core/location-rules.ts`, `core/custom-rules.ts` oder `core/owner-scope.ts` ändern,
     ohne dass die Fallliste von `wms_proto.motivo_camino_normal` geprüft wurde. Das ist das
     Hauptrisiko: Eine neue Regel in TypeScript, die der schnelle Weg nicht
     kennt, würde stillschweigend übersprungen.
  Erwarteter Gewinn bei 50 gleichzeitig: von etwa 530 auf etwa 1.500 Bewegungen pro
  Sekunde, Median von 90 auf etwa 26 ms und ein Drittel weniger CPU bei Postgres.
- **Wenn man lieber keine Regeln in SQL haben will**, schafft der TS-Client mit 2 Roundtrips fast
  das Doppelte von heute (914/s, 52 ms), ohne TypeScript zu verlassen; das ist die Option mit dem
  geringsten Risiko.
- **Für die Zuweisung**: die mehrstufigen Einstellungen einmal pro Artikel
  und Befehl auflösen (Memo innerhalb der Transaktion, wie `core/lookup-memo.ts`), in
  TypeScript. Danach mit `native/bench/medir.ts` messen (Teil 3).
- **Wann diese Entscheidung zu überprüfen ist:** wenn bei einem einzigen Roundtrip pro Bewegung die CPU
  von Node wieder zur Grenze wird (zum Beispiel durch HTTP und JSON mit Hunderten
  Handscannern) oder wenn eine schwere Berechnung im Speicher auftaucht (Optimierung von
  Kommissionierwegen, Einlagerung mit vielen Einschränkungen, 3D-Kartonauswahl). Dort bringt Rust
  etwas, als reine Funktion ohne Datenbank, mit napi-rs.

### Konsequenzen

- Der Prototyp bleibt als Beleg und als Basis für den nächsten
  Schritt in `native/`. Er wird in der CI nicht kompiliert und kommt nicht ins Image.
- Die Rust-Toolchain war auf dem Arbeitsrechner schon installiert (cargo
  1.97); sie musste nicht installiert werden. Im Prototyp verwendete Crates von crates.io:
  tokio, tokio-postgres, serde, serde_json und uuid.
- Die Zahlen stammen von einem geteilten Rechner mit lokalem Postgres. Liegt die Datenbank
  auf einem anderen Gerät, kostet jeder Roundtrip mehr (0,2 bis 1 ms im selben Netz), also
  wiegt der Schritt von 12 Roundtrips auf 1 noch schwerer als hier und die Sprache des Clients
  noch weniger.

### Aktualisierung (Welle 6): Die SQL-Funktion für Umlagern wurde angebunden

Datum: 2026-12-23. Der Inhaber hat das Anbinden der Funktion freigegeben, mit einer Bedingung:
Ein Test soll TypeScript und SQL für jede Regel vergleichen, damit keine neue
Regel in SQL ungeprüft bleibt. Ergebnis:

- **Migration 200** (`apps/server/src/db/migrations/200_mover_rapido.sql`),
  Schema `wms`, auf Spanisch kommentiert:
  - `wms.mover_rapido_hechos()`: eine Abfrage mit allem, was geprüft werden muss
    (Artikel per SKU, Quelle, Ziel, Sperren, Inhalt des Ziels,
    Fächer, Slots, Regeln der Organisation).
  - `wms.mover_rapido_motivo()`: `NULL` für den Normalfall oder der Grund für
    den normalen Weg (Charge, Seriennummer, Gefahrgut, Sperre, Temperatur,
    physische Kapazität, Vermischungen, eigene Regeln, Gruppen, Mandanten pro Lagerplatz …).
  - `wms.mover_rapido()`: Ist es der Normalfall, schreibt sie Salden, Bewegung und
    Ereignis; sonst liefert sie `{"normal": motivo}` zurück, **ohne etwas geschrieben zu haben**.
- **Wo sie aufgerufen wird:** im Handler von `inventory.move`
  (`modules/inventory.ts` → `core/mover-rapido.ts`), in der Transaktion des
  Busses. Der Bus macht weiter alles wie immer (Validierung mit zod, Berechtigungen,
  Lager, gesperrter Benutzer, Idempotenz, Befehlsprotokoll, Regeln am Ende,
  Ereignisse nach dem Commit). Sagt die Funktion „normaler Weg“, macht der
  Handler in derselben Transaktion mit `applyMovement` weiter und liefert das gewohnte Ergebnis
  oder die gewohnte Fehlermeldung. Bevor sie aufgerufen wird, prüft TypeScript ohne
  zusätzlichen Roundtrip, was die Funktion nicht sieht: Probelauf, gescannte Charge/Seriennummer/Mandant,
  im Code registrierte Zielregeln und eigene Regeln des Andockpunkts
  `location.validate` (aus der Datenbank, im Code oder aus einer Simulation).
- **Schalter** `inventory.move_fast_path` (mehrstufige Konfiguration,
  Organisation und Lager, standardmäßig eingeschaltet). Er wird über `core/config.ts`
  mit den Einstellungen aufgelöst, die der Bus schon gelesen hat, also kostet er ausgeschaltet
  genauso viel wie vorher (26 Abfragen, 12 Roundtrips).
- **Parität als Test im Repo** (`apps/server/test/mover-paridad.test.ts`):
  zwei identische Kopien der Datenbank, eine mit ausgeschaltetem schnellen Weg, eine mit
  eingeschaltetem; dieselben 360 Schritte: 310 normale Bewegungen und 50 Fälle (einer oder
  mehr für jeden Grund des normalen Wegs, Probelauf, Idempotenz, beschädigter Zustand,
  Notiz, Geltungsbereich pro Mandant, Regeln im Code, Schalter pro Lager und Regeln
  der ganzen Organisation). Verlangt bei jedem Schritt dasselbe Ergebnis oder denselben Fehler, denselben
  erwarteten Weg und am Ende eine identische Datenbank (Salden, Journal, Befehlsprotokoll, Ereignisse,
  Fehler und Audit-Log). Von Hand wurde geprüft, dass er fehlschlägt, wenn man eine Prüfung aus dem
  SQL entfernt.
- **Regelwächter** (`apps/server/test/mover-guardia.test.ts`, ohne Datenbank):
  `core/mover-rapido-reglas.ts` listet jede Prüfung beim Umlagern auf und wie der
  schnelle Weg sie behandelt (`sql`, `camino_normal`, `bus`, `base` oder
  `no_aplica`, mit Grund oder Begründung), und speichert einen Fingerabdruck des Codes
  jeder Funktion, die beim Umlagern prüft (`applyMovement`, `location-rules`,
  `owner-scope`, `custom-rules`, `storage-groups`, Suchen des Handlers …).
  Der Test schlägt mit Anweisungen auf Spanisch fehl, wenn sich eine dieser
  Funktionen ändert, wenn ein neuer Aufruf mit einem Prüfnamen auftaucht, wenn es einen
  Regelcode (`rule: '...'`) ohne Deklaration gibt oder wenn die Gründe der Liste
  nicht genau die sind, die das SQL zurückgibt.
- **Ein Befund beim Messen:** Als Funktion in `LANGUAGE sql` geschrieben, hat Postgres 16
  die Faktenabfrage bei jedem Aufruf neu geplant (etwa 3 ms Planung
  gegenüber 0,5 ms Ausführung). Als PL/pgSQL mit `plan_cache_mode =
  force_generic_plan` wird der Plan ab dem ersten Aufruf pro Verbindung gespeichert
  (die ganze Funktion sinkt auf 1,2 ms).

**Zahlen**, gleicher Rechner (4 CPU, geteilt mit anderen Agenten), vollständiges `pnpm bench`
zweimal hintereinander: mit `BENCH_CAMINO_RAPIDO=0` (ausgeschaltet, wie
vorher) und eingeschaltet.

| Messgröße | Aus (vorher) | Ein | Änderung |
|---|---|---|---|
| 10.000 Bewegungen mit 50 gleichzeitig | 615 pro Sekunde | 925 pro Sekunde | +50 % |
| Median / p95 von `inventory.move` mit 50 gleichzeitig | 78 / 111 ms | 51 / 77 ms | −35 % |
| bench-rf `inventory.move`: Abfragen / Roundtrips | 26 / 12 | 10 / 6 | |
| bench-rf mit 50 gleichzeitig p50 / p95 | 85 / 109 ms | 55 / 73 ms | −35 % |
| bench-rf CPU von Node mit 50 gleichzeitig | 121 % | 73 % | |
| bench-rf im Leerlauf p50 / p95 | 7 / 10 ms | 9 / 12 ms | siehe Hinweis |

Hinweis zu „im Leerlauf“: Der Pool mit 60 Verbindungen von postgres.js nutzt sie
reihum, also landet jede der 45 Leerlauf-Messungen auf einer Verbindung, auf der
die Funktion noch nicht gelaufen war, und zahlt einmalig für Kompilieren und
Planen (etwa 5 bis 9 ms). Warm, eine Bewegung nach der anderen, braucht Umlagern 3,5 bis 4 ms
gegenüber 6 bis 8 ms auf dem normalen Weg (separat gemessen, Aus und Ein
abwechselnd). In Produktion passiert das einmal pro Verbindung beim Start.

Warum nicht die 26 ms des Prototyps? Der Prototyp hat auch die Arbeit des
Busses in der Funktion erledigt (1 Roundtrip). Hier bleibt der Bus unverändert, um
Berechtigungen, Idempotenz, Befehlsprotokoll und Regeln nicht zu duplizieren: Es bleiben 6 Roundtrips (BEGIN;
Organisation, Benutzer, Befehlsprotokoll und Regeln; Lager des Geltungsbereichs; die Funktion;
Abschluss des Befehlsprotokolls; COMMIT). Bräuchte man mehr, wäre der nächste Schritt, die
Suche nach dem Lager mit dem ersten Roundtrip des Busses zusammenzulegen und den
Abschluss des Befehlsprotokolls zusammen mit dem COMMIT zu schicken; keins von beiden wurde gemessen.

Was gleich bleibt: Der Prototyp in `native/` bleibt als Beleg erhalten und wird vom
Server nicht genutzt; Rust bleibt für Umlagern und für die Zuweisung verworfen.

## Teil 2: Desktop-App mit Tauri 2

### Kontext

Die PWA lässt sich schon über den Browser auf Windows, macOS, Linux, Android und
iOS installieren. Die Frage ist, ob sich eine native Desktop-App für die
Computer im Büro und an der Rampe lohnt.

### Vorteile gegenüber der installierten PWA

- **Lokale Drucker:** Netzwerkdrucker (ZPL, Port 9100) bedient schon der
  Server (`printer.register`). Was die PWA im Allgemeinen nicht kann, ist
  rohes ZPL an einen USB-Drucker an diesem Computer zu schicken (das hängt
  vom Browser und vom Treiber ab); die native App kann es, mit einem eigenen Befehl.
- **Scanner an der seriellen Schnittstelle:** Scanner im Tastaturmodus funktionieren in der
  PWA schon. Die an der seriellen Schnittstelle (oder Waagen) lassen sich nur in Chrome und Edge mit
  Web Serial lesen (nicht in Firefox oder Safari), und die Person muss den Zugriff auf den
  Port erlauben; in der nativen App werden sie mit dem Crate `serialport` auf allen drei
  Plattformen gelesen.
- **Start mit dem System:** Die App öffnet sich beim Anmelden von selbst (das ist schon
  in der Minimalkonfiguration enthalten, Plugin autostart). Mit der PWA geht das in Chrome
  und Edge, wenn man es auf jedem Gerät von Hand oder per Richtlinie der
  Administration einrichtet; nicht in Safari oder Firefox.
- **Ein einziges Fenster**, eigenes Symbol in der Taskleiste und ohne Browserleiste.
- Geringe Größe: Tauri nutzt den Browser des Systems (WebView2, WKWebView,
  WebKitGTK), also ist der Installer nur wenige MB groß; Electron bringt sein eigenes
  Chromium mit und ist Dutzende Male größer.

### Kosten

- **Codesignatur.** Ohne Signatur zeigt Windows SmartScreen an, und macOS blockiert
  die App. Apple Developer Program: 99 USD pro Jahr (Signatur und Notarisierung).
  Windows: Codesignaturzertifikat einer Zertifizierungsstelle (einige hundert USD pro
  Jahr) oder der Signaturdienst von Microsoft in Azure (niedrige Monatsgebühr;
  aktuellen Preis und Voraussetzungen prüfen). Linux verlangt es nicht.
  Die Schlüssel kommen als Secrets in die CI, niemals ins Repository.
- **Updates.** Die Oberfläche aktualisiert sich selbst, weil sie vom Server kommt.
  Nur die native Hülle muss aktualisiert werden, und das fast nie; kommt der
  Tauri-Updater dazu, braucht er einen eigenen Signaturschlüssel und einen Ort, an dem
  die Versionen veröffentlicht werden (passt zu `UPDATE_CHECK_URL`).
- **Build pro Plattform.** Jeder Installer wird auf seinem eigenen System gebaut (drei
  CI-Maschinen); macOS lässt sich nicht unter Linux kompilieren.
- **Browserunterschiede.** WebKitGTK unter Linux und WKWebView unter macOS sind nicht
  Chrome: Die PWA muss darin getestet werden (Playwright testet WebKit schon).
- **Sicherheit.** Eine Seite des Servers mit Zugriff auf native Funktionen erweitert,
  was ein XSS anrichten kann. Deshalb gibt die Minimalkonfiguration den Seiten des Servers
  keine einzige native Berechtigung; die Brücken (USB-Drucker,
  serielle Schnittstelle) kämen als eigene Befehle dazu, einer pro Funktion, mit
  Berechtigung nur für die konfigurierte Serveradresse und mit einer Liste von
  Druckern und Ports, die am Computer selbst ausgewählt wird, nie von der Seite.

### Entscheidung

- Die Desktop-App wird als **optional** angeboten, für feste Arbeitsplätze (Büro,
  Rampe, Packplatz). Die PWA bleibt der Hauptweg und der einzige auf
  Handys und Handscannern.
- Die Hülle lädt die PWA vom Server der jeweiligen Installation (es wird keine Kopie
  eingepackt), damit Oberfläche und Server immer dieselbe Version haben und die Sitzung
  (Cookie `SameSite=Strict`) ohne Änderungen funktioniert.
- Minimalkonfiguration in `apps/desktop` (ohne `package.json`, damit das
  Lockfile von pnpm unberührt bleibt). Hier wurde sie nicht kompiliert: Der Rechner hat weder GTK noch WebKitGTK;
  `cargo check` bricht in `gdk-sys` ab, weil es `gdk-3.0` sucht. Die Schritte zum
  Kompilieren stehen in `apps/desktop/README.md`.
- Vor dem Verteilen: die vorläufige Kennung durch eine mit eigener
  Domain ersetzen, die Signatur für Windows und macOS besorgen und pro Plattform einen CI-Job
  ergänzen.
- Die Brücken für USB-Drucker und serielle Schnittstelle bleiben der nächste Schritt, sobald
  ein echtes Pilotprojekt sie verlangt.
