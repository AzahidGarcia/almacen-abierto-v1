<!-- fuente: docs/cumplimiento.md 4f7504b24417 -->
# Erfüllung des Plans „WMS libre: research y plan de trabajo“

[Español](../cumplimiento.md) · [English](../en/cumplimiento.md) · [简体中文](../zh-CN/cumplimiento.md) · [日本語](../ja/cumplimiento.md) · [Português](../pt-BR/cumplimiento.md) · **Deutsch**

Rückverfolgbarkeitsmatrix zwischen dem Plan (Claude Doc vom 19. Dezember 2026)
und dem, was im Repository steht. Jede Zeile sagt, was der Plan verlangt hat, in
welchem Stand es ist, wo der Nachweis liegt, und enthält eine ehrliche Anmerkung.

**Geprüfte Basis:** Branch `ola7-union` (Wellen 1 bis 7 zusammengeführt,
23. Dezember 2026). Die Matrix entstand in der dritten Welle auf `fase-9`; jede
spätere Welle hat ihre Zeilen ergänzt, und die Übersichtstabelle in Abschnitt 1
wird aus den Tabellen neu gezählt (eine Zeile pro Block, jede Zeile nach ihrem
Stand gezählt).

**Wie geprüft wurde.** Jeder Nachweis wurde durch Lesen des Codes oder Ausführen
des Tests auf diesem Rechner kontrolliert, nicht durch Abschreiben anderer
Dokumente:

- `pnpm -r typecheck`, `pnpm lint`, `pnpm --filter @almacen/web build`: laufen durch.
- Servertests mit echtem Postgres (`TEST_DATABASE_NAME=<propia> npx vitest run`):
  in der dritten Welle 28 Dateien und 422 Tests; beim Zusammenführen von Welle 7 (`ola7-union`) 42 Dateien und 610 Tests grün.
  Web 32, Gateway 103 und SDK 7 Tests grün.
- `pnpm bench` in voller Größe auf diesem Rechner: Ergebnisse in Abschnitt 9.
- Die Playwright-Tests (`apps/e2e`) **lassen sich hier nicht ausführen** (es
  sind keine Browser installiert): Die CI führt sie in Chromium, Firefox und
  WebKit mit Handy, Tablet und Desktop aus. Wo der Nachweis einer dieser Tests
  ist, sagt die Zeile es („CI“).

**Stände.**

| Stand | Bedeutet |
|---|---|
| erfüllt | Ist umgesetzt, und es gibt einen automatischen Test, einen CI-Job oder geprüften Code, der es belegt. |
| teilweise | Existiert, aber es fehlt ein Teil dessen, was der Plan verlangt hat (es wird gesagt, welcher). |
| fehlt | Existiert nicht. |
| simuliert | Wurde mit einem Ersatz getestet (emulierter Browser, simulierter Drucker, KI mit festen Regeln, Skript statt Person). Funktioniert gegen den Ersatz; die Prüfung mit dem echten Gerät oder den echten Personen steht aus (Abschnitt 7). |

Tests werden als `archivo` › "nombre de la prueba" zitiert (Datei › Name des
Tests, die Namen bleiben auf Spanisch, damit man sie suchen kann); alle liegen
in `apps/server/test/`, sofern nicht anders angegeben.

---

## 1. Übersicht

| Block des Plans | Zeilen | erfüllt | teilweise | fehlt | simuliert |
|---|---|---|---|---|---|
| Phasen 0 bis 8: Lieferumfang (Abschnitt 2) | 67 | 58 | 7 | 0 | 2 |
| Phasen 0 bis 8: Abnahmekriterien (Abschnitt 2) | 13 | 9 | 2 | 0 | 2 |
| Unterscheidungsmerkmale gegenüber kommerziellen WMS (Abschnitt 3) | 9 | 6 | 2 | 0 | 1 |
| Sicherheit: Bedrohungen, Kontrollen und Löschungen (Abschnitt 4) | 32 | 31 | 1 | 0 | 0 |
| Architektur, Daten, Integrationen, Migration und Stack (5.1 bis 5.5) | 40 | 34 | 3 | 2 | 1 |
| Übernommene Feinheiten, Risiken und Entscheidungen (5.6 und 5.7) | 27 | 19 | 6 | 0 | 2 |
| Konfiguration, Anpassung, Korrekturen und KI, einschließlich Chatbot (6.1 bis 6.4) | 37 | 30 | 6 | 0 | 1 |
| *Zwischensumme des ursprünglichen Plans* | *225* | *187* | *27* | *2* | *9* |
| Nach dem Plan innerhalb der Phasen verlangt: Geschwindigkeit pro RF-Befehl (Welle 4), Umlagern in SQL (Welle 6) und Themenpaket (Welle 6) | 3 | 2 | 1 | 0 | 0 |
| Barrierefreiheit WCAG 2.2 AA (5.8, Welle 4) | 15 | 12 | 2 | 1 | 0 |
| Externe Geräte: Server, Gateway und SDK, Seiten (5.9 bis 5.11, Welle 5) | 46 | 33 | 1 | 0 | 12 |
| Dokumentation, die sich selbst aktualisiert (5.12, Welle 6) | 7 | 7 | 0 | 0 | 0 |
| Umgebungen: Produktion, Test, Entwicklung und Archiv (6.5, Welle 6) | 6 | 5 | 1 | 0 | 0 |
| Infrastruktur mit Budget und guter Änderungspraxis (5.13, Welle 7) | 8 | 7 | 1 | 0 | 0 |
| Beobachtbarkeit: Logs, Traces, Fehler und Metriken (5.14, Welle 7) | 13 | 12 | 1 | 0 | 0 |
| Ablauf-Designer und Befehle aus der Oberfläche (6.6, Welle 7) | 10 | 9 | 1 | 0 | 0 |
| Designer für Systemprozesse (6.7, Welle 8) | 9 | 7 | 2 | 0 | 0 |
| Sicherheitsnormen pro Lagerplatz: hohe Regale, Gewicht und Maße (6.8, Welle 8) | 9 | 8 | 1 | 0 | 0 |
| Terminalmodus: VT100/VT220-Handscanner über SSH oder Telnet (5.15, Welle 8) | 9 | 8 | 0 | 0 | 1 |
| Sicherheit des KI-Assistenten: Positivliste, Token und Sperren (6.9, Welle 8) | 9 | 9 | 0 | 0 | 0 |
| **Gesamt** | **369** | **306** | **38** | **3** | **22** |

Die drei „fehlt“ sind die fertigen Konnektoren für Shopify, WooCommerce und Odoo
(der Plan hat sie auf nach der v1 verschoben), die Migration von Datenbank zu
Datenbank und die Tests mit Screenreadern auf einem echten Gerät (5.8). Die 12
„simuliert“ bei externen Geräten sind Geräte, die mit Simulatoren getestet
wurden und noch wirklich angeschlossen werden müssen: Zebra-Drucker, serielle
und TCP-Scanner und -Waagen, RFID, MQTT, Roboter nach VDA 5050, SPS über OPC UA
und Modbus TCP, Pick-by-Light, Sprache sowie die direkt am Browser
angeschlossenen Scanner und die Waage.

Was vom Unvollständigen am schwersten wiegt:

1. **Prüfung mit Personen und echten Geräten** (Kriterien der Phasen 2, 5 und 8):
   der Test mit jemandem ohne Schulung, das physische RF-Terminal, das echte
   iPhone, der echte Zebra-Drucker und eine Installation durch eine
   außenstehende Person. Alles ist simuliert (Abschnitt 7).
2. **Screenshots in den Handbüchern**: Sie werden in der CI erzeugt und im
   Branch `capturas` veröffentlicht; die Handbücher und das README verlinken sie
   mit absoluter Adresse (Welle 7). Es fehlt eine Sichtprüfung, ob jeder
   Screenshot zeigt, was sein Text sagt.
3. **Übersetzungen ohne muttersprachliche Lektüre**: Die Seiten, die
   Servermeldungen und die Dokumentation gibt es jetzt auf Englisch,
   vereinfachtem Chinesisch, Japanisch, brasilianischem Portugiesisch und
   Deutsch (vollständige Kataloge in `apps/web/src/idiomas/` und
   `apps/server/src/idiomas/`, Dokumente in `docs/<idioma>/`), aber noch keine
   Muttersprachlerin und kein Muttersprachler hat sie gelesen.
4. **Migration von Datenbank zu Datenbank** (Staging-Tabellen oder direkte
   Verbindung) existiert nicht; nur per Datei.
5. **Docker auf macOS und Windows** wurde nicht getestet; die CI installiert nur
   unter Linux.

Zwei Befunde dieser Prüfung, die hier schon korrigiert wurden: Der
Leistungsbenchmark verfehlte seit der Integration der Lagerregeln zwei
Kriterien (Abschnitt 9), und das Anpassungsbeispiel im technischen Handbuch
führte dazu, dass die Person „unerwarteter Fehler“ statt der eigenen Meldung sah.

---

## 2. Phasen, Lieferumfang und Abnahmekriterien

### Phase 0. Entscheidungen und Grundgerüst

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Privates Repo auf GitHub | erfüllt | Kanalgedächtnis; `README.md` („repositorio privado“) | Nicht gegen GitHub geprüft (dieser Branch berührt GitHub nicht). |
| Monorepo `apps/server`, `apps/web`, `packages/core` | teilweise | `pnpm-workspace.yaml`, `apps/server`, `apps/web`, `apps/e2e` | Es gibt kein `packages/core`: Der Kern liegt in `apps/server/src/core`, und die Web-App erhält die Schemas als JSON Schema über `/api/meta`. Funktioniert genauso; der Plan wollte es als gemeinsames Paket. |
| Docker Compose | erfüllt | `docker-compose.yml` (db, app, Profil `backup`), `Dockerfile` | Der Worker läuft im Container `app` (`src/index.ts` ruft `startWorker` auf); abgetrennt wird er mit `WORKER_ONLY=true`. |
| CI mit geschütztem Branch | teilweise | `.github/workflows/ci.yml`: Jobs test, e2e, security, rendimiento, respaldo, respaldo-externo, pitr, sbom, instalacion, docker | Die CI existiert und blockiert bei Rot. Der Branch-Schutz ist eine GitHub-Einstellung, die ich von hier aus nicht sehen kann. |
| ADR zur Lizenz | erfüllt | `docs/adr/0003-licencia-apache.md` | |
| ADR zum Framework | teilweise | `docs/adr/0001-monolito-modular-postgres.md`, `0002-registro-de-comandos.md` | Es gibt kein ADR, das Hono + postgres.js + zod festlegt. Der Plan schlug Drizzle vor, „in Phase 0 festzulegen“; verwendet wurde SQL mit postgres.js, und es wurde nicht aufgeschrieben, warum. |
| ADR zu kostenlosem Hosting | teilweise | `docs/manual-administracion.md` (Absatz „plan gratuito“, Neon) | Es gibt kein ADR. Die erwarteten Kosten stehen im README („Dónde hospedarlo y cuánto cuesta“) und in `docs/infraestructura.md`; siehe übernommene Feinheiten. |
| `CLAUDE.md` des Projekts | erfüllt | `CLAUDE.md` (importiert `AGENTS.md`), Prompts in `docs/ia.md` | Die Beispielprompts kamen durch den Abschnitt „Übernommene Feinheiten“ hinzu; seit Welle 8 liegen sie in `docs/ia.md` und die Regeln in `AGENTS.md`. |
| **Abnahme:** `docker compose up` startet alles unter Linux, macOS und Windows, und die CI läuft grün | teilweise | Jobs `instalacion` (`scripts/probar-instalacion.sh`) und `docker` der CI | Linux ja, in der CI. macOS und Windows wurden nicht getestet (Abschnitt 7). Lokal: Typen, Lint, 422 Tests und Build grün. |

### Phase 1. Kern

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Bus und Befehlsregister mit Schichten | erfüllt | `src/core/registry.ts`, `src/core/bus.ts`; `cumplimiento.test.ts` › "una capa local agrega validaciones y resultados, pero su reemplazo no se salta esquema, permisos ni saldos" | Den Schichtentest hat dieser Branch hinzugefügt; vorher gab es keinen direkten Test. |
| Idempotenz | erfüllt | `core.test.ts` › "idempotencia: repetir con la misma llave no duplica"; `administracion.test.ts` › "el mismo comando reenviado con su llave (la red se cayó a la mitad) se aplica una sola vez" | |
| Outbox | erfüllt | `wms.outbox_event`, `src/worker.ts` (`publishOutbox`); `cumplimiento.test.ts` › "si el destino falla se reintenta…" | |
| Verkettetes Audit-Log | erfüllt | `src/core/audit.ts`; `core.test.ts` › "sella la cadena y detecta alteraciones" | |
| Benutzer, Rollen, Zugriffsbereich pro Lager | erfüllt | `core.test.ts` › "un operador con alcance en WH1 no puede mover en otro almacén", "nadie da más permisos de los que tiene" | Zugriffsbereich pro Mandant: `escalas.test.ts` (Einkaufszentrum). |
| MFA | erfüllt | `http.test.ts` › "el segundo factor funciona y es obligatorio cuando se activa", "si el rol exige MFA y no lo tiene, solo puede activarlo" | |
| Organisation, Lager, Lagerplätze, Artikel | erfüllt | `src/modules/setup.ts`, `locations.ts`; `ubicaciones.test.ts` | |
| Bewegungsjournal und Salden | erfüllt | `src/core/inventory.ts` (`applyMovement`); `core.test.ts` › "el libro de movimientos es inmutable", "los saldos siempre cuadran con el libro de movimientos" | `ledgerMatchesBalances` wird am Ende fast aller Testdateien geprüft. |
| DELETE-Sperre | erfüllt | `core.test.ts` › "el rol de la app no tiene permiso de borrar", "ni el dueño del esquema puede borrar: los triggers lo impiden"; `http.test.ts` › "el diagnóstico confirma que la app no puede borrar" | |
| Auflösung der mehrstufigen Konfiguration | erfüllt | `src/core/config.ts`; `core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| Erweiterungspunkte | erfüllt | `r.extend` (Schichten `plugin`/`local`), Engine für eigene Regeln; `reglas-propias.test.ts` › "ejemplo: máximo 2 artículos distintos por ubicación de surtido" | |
| **Abnahme:** Ein wiederholter Befehl verdoppelt die Wirkung nicht | erfüllt | Siehe Idempotenz | |
| **Abnahme:** Eine Administration kann kein Lager löschen | erfüllt | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona" (und dieselbe Person gibt sich nicht selbst frei; die Freigabe verlangt MFA) | |
| **Abnahme:** 10.000 gleichzeitige Bewegungen hinterlassen aufgehende Salden | erfüllt | `src/cli/bench.ts` Test 1; CI-Job `rendimiento`; Abschnitt 9 (17 s, 589 pro Sekunde, Salden gehen auf) | |
| Geschwindigkeit jedes Befehls des RF-Handscanners mit Budget (p50/p95 im Leerlauf und mit 50 gleichzeitig) | teilweise | `src/cli/bench-rf.ts` (Teil 6 von `pnpm bench`, `pnpm bench -- --rf`), Budgets in `src/cli/presupuestos-rf.json`; Tabelle im technischen Standardhandbuch, Abschnitt 15.1 | 14 Befehle gemessen. Im Leerlauf erfüllen alle (höchstens 21 ms). Mit 50 gleichzeitig, auf 4 zwischen Node und Postgres geteilten CPUs, ergibt das Kommissionieren p50 124 ms gegenüber einem Budget von 100; der Node-Prozess erreicht einen vollen Kern. Es fehlt eine Messung mit mehr CPU (Datenbank auf einem anderen Rechner oder zwei Instanzen). In der CI dienen diese Zeilen nur zur Information. |
| Umlagern in einem einzigen Datenbankaufruf (SQL-Funktion) mit Rückfall auf den normalen Weg (Welle 6) | erfüllt | `wms.mover_rapido` (Migration 200), aufgerufen vom Handler von `inventory.move` (`core/mover-rapido.ts`); `mover-paridad.test.ts` (die Datenbank bleibt mit und ohne schnellen Weg identisch), `mover-guardia.test.ts` (eine neue, nicht deklarierte Prüfung beim Umlagern lässt den Test scheitern) | Wird pro Lager mit `inventory.move_fast_path` abgeschaltet. Gemessen: Abschnitt 9 und technisches Handbuch 15.2. |

### Phase 2. Wareneingang

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| ASN und Bestellung ohne ASN | erfüllt | `entradas.test.ts` › "orden de compra sin ASN, recibida por caja…", "un ASN se recibe en varias entregas parciales" | |
| Blindannahme und Annahme gegen ASN | erfüllt | `entradas.test.ts` › "recepción ciega y tarima completa (LPN) de un escaneo"; `inbound.test.ts` › "recibe, sugiere acomodo y cierra con diferencias" | |
| LPN | erfüllt | `contenedores.test.ts` (verschachtelte LPN, Kartons, Paletten, SSCC) | |
| Einfache Qualitätsprüfung | erfüllt | `entradas.test.ts` › "retención por política de la clase, muestra por porcentaje, dictamen parcial…" | Mehr als einfach: Stichproben pro Lieferant, Quarantäne, teilweiser Prüfentscheid. Statistisches AQL nicht (offen in `docs/procesos/entradas.md`). |
| Bearbeitbare Einlagerungsregeln mit Vorschau | erfüllt | `entradas.test.ts` › "vista previa y liberación manual por el supervisor"; `reglas-propias.test.ts` › "lo pesado se sugiere abajo…", "simulación antes de activar" | |
| Einlagerungsaufgaben | erfüllt | `inbound.test.ts` › "acomoda desde la tarea y pide motivo si cambia de ubicación"; `entradas.test.ts` › "el operador deja la tarea a medias y otra persona la termina" | |
| **Abnahme:** Jemand ohne Schulung nimmt eine Palette in weniger als 2 Minuten vom Handy aus an und lagert sie ein | simuliert | RF-Abläufe „Palette annehmen“ und „Palette einlagern“ (`src/modules/ui.ts`): Tor + LPN, dann LPN + Lagerplatz (4 Pflichtscans); `apps/e2e/tests/app.spec.ts` › "el operador mueve inventario con la pantalla RF" (CI) | Wurde nicht mit einer Person gemacht und nicht gestoppt. Siehe Abschnitt 7. |

### Phase 3. Bestand

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Manuelle Bewegungen | erfüllt | `inventory.move`; `core.test.ts` › "no permite sacar más de lo que hay" | |
| Korrekturen mit Grund und Freigabe über einem Schwellenwert | erfüllt | `inventario.test.ts` › "el motivo del catálogo define categoría y dirección", "el valor del ajuste pide aprobación y arriba del nivel 2 solo aprueba gerencia" | |
| Korrekturen menschlicher Fehler, ohne als Fehlmenge zu zählen | erfüllt | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante"; `inventario.test.ts` › "un ajuste mal hecho se revierte y no cuenta como merma neta" | |
| Chargen, Seriennummern, MHD mit FEFO | erfüllt | `outbound.test.ts` › "asigna FEFO, surte por ola, empaca y embarca"; `reglas.test.ts` › "FEFO, FMFO y por código de lote…" | |
| Status (verfügbar, Quarantäne, beschädigt) | erfüllt | `inventario.test.ts` › "cambio de estado con motivo; liberar lo hace otra persona" | |
| Mehrere Mandanten | erfüllt | `inventario.test.ts` › "cambio de dueño (3PL) con aprobación…"; `escalas.test.ts` (Einkaufszentrum) | |
| Permanente Inventur nach ABC und nach Lagerplatz | erfüllt | `inventario.test.ts` › "el programa genera los conteos del día una sola vez y respeta A ≤ B ≤ C"; `counts.test.ts` › "conteo ciego con reconteo…" | |
| **Abnahme:** Eine Zählung mit Differenzen erzeugt Korrekturen, die sich bis zur Zählung und zum Benutzer zurückverfolgen lassen | erfüllt | `cumplimiento.test.ts` › "el ajuste apunta al plan de conteo, al resultado, a quien contó y a quien aplicó" | Test in diesem Branch hinzugefügt; der Code tat es schon. |

### Phase 4. Warenausgang

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Aufträge | erfüllt | `outbound.test.ts`, `surtido.test.ts` | |
| Zuteilung FIFO / FEFO | erfüllt | `reglas.test.ts` › "FEFO, FMFO y por código de lote; el cliente puede tener su propia rotación" | Auch LIFO und Mindestrestlaufzeit pro Kunde. |
| Zuteilung nach „nächstem Lagerplatz“ | teilweise | `pick_sequence` in den Lagerplätzen und Schlangenlinie beim Erzeugen (`ubicaciones.test.ts` › "vista previa con máscara, serpentina…") | Es ist die Laufreihenfolge, keine Entfernung: Es gibt keine X/Y-Koordinaten. |
| Einzel-, Sammel-, Wellen- und Zonenkommissionierung | erfüllt | `surtido.test.ts` › "cluster…", "zona en relevo…", "sin ola…", "plantilla por cliente…" | |
| Packen mit Prüfung per Scan | erfüllt | `surtido.test.ts` › "sugerencia de caja, empaque pieza por pieza, tarima con cajas…" | |
| Versand | erfüllt | `outbound.test.ts`; `loads.test.ts` (Beladung, Plombe, Abfahrt) | |
| Etiketten als PDF und ZPL | erfüllt | ZPL: `labels.test.ts` › "acepta la etiqueta que genera el sistema y la dibuja"; PDF: SVG-Ansicht, die aus dem Browser gedruckt oder als PDF gespeichert wird (Abfrage `view.label`; Beladungsdokumente in HTML, `load-documents.ts`) | Der Plan sagte „PDF aus dem Browser“: So ist es umgesetzt. |
| Einfache Retouren | erfüllt | `outbound.test.ts` › "una devolución dañada no regresa a disponible"; `returns.test.ts` (vollständige RMA) | |
| **Abnahme:** Eine Welle mit 2.000 Positionen wird im Hintergrund in Sekunden berechnet und vom Mobilgerät ohne Bestandsfehler kommissioniert | teilweise | `bench.ts` Test 3 (planen und freigeben in weniger als 30 s); `escalas.test.ts` › "recibe ASN, libera una ola y los operadores surten a la vez sin descuadrar" | Wird in Sekunden berechnet, aber innerhalb des Befehls, nicht in der Jobwarteschlange. Das gleichzeitige Kommissionieren ist auf dem Server getestet; auf einem echten Handy wurde es nicht gemessen. |

### Phase 5. Mobilgerät für die Lagerhalle

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Scanmodus (Handscanner und Kamera) | erfüllt | `apps/web/src/lib/scanner.ts`; `apps/e2e/tests/escaner.spec.ts` › "la pistola se acepta y el tecleo a mano se rechaza…", "la cámara lee un código de barras" (CI) | Der Handscanner wird durch schnelles Tippen simuliert und die Kamera durch ein gefälschtes Video in Chromium. |
| Warteschlange ohne Signal | erfüllt | `apps/web/src/lib/offline.ts` (IndexedDB mit Idempotenzschlüssel); `apps/e2e/tests/sin-red.spec.ts` (CI); `administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| Töne und Vibration | teilweise | `scanner.ts` (`navigator.vibrate`, `AudioContext`); lassen sich unter Mein Profil → Barrierefreiheit abschalten und in der Lautstärke einstellen (`lib/a11y.ts`, Welle 4) | Es gibt keinen automatischen Test, dass es klingt oder vibriert (ein Browser ohne Bildschirm tut das nicht); wohl aber, dass die Einstellung existiert (`accesibilidad.spec.ts`). |
| Hoher Kontrast | erfüllt | `apps/web/src/lib/theme.ts` (hoher Kontrast hell und dunkel, Welle 4), Thema „Noche“ in `themes.ts`; `accesibilidad.spec.ts` › "alto contraste alto" und "alto-oscuro" mit axe (CI) | |
| Tests auf einem Android-RF-Terminal und einem iPhone | simuliert | Projekte `mobile-chromium` (Pixel 7) und `mobile-webkit` (iPhone 14) in `apps/e2e/playwright.config.ts` | Emuliert. Es gibt keinen Test auf einem physischen Gerät. |
| **Abnahme:** Das Netz fällt mitten in einer Kommissionierung aus, sie wird ohne Netz beendet, und nach dem Wiederverbinden gibt es weder Dopplungen noch Verluste | erfüllt | `sin-red.spec.ts` › "se corta la red a mitad del surtido, se sigue escaneando y al volver se sincroniza sin duplicar" (CI) | Lief nicht auf diesem Rechner (keine Browser). |

### Phase 6. Integrationen und Migration

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| REST-API mit OpenAPI | erfüllt | `/api/openapi.json`, `docs/openapi.json`; `http.test.ts` › "publica la API en OpenAPI…" | |
| Posteingang mit Status und Wiederverarbeitung | erfüllt | `integrations.test.ts` › "distingue revisión (mapeo), rechazo (negocio)…"; `cumplimiento.test.ts` › "un 943 se lee como ASN; si falta el proveedor se rechaza con motivo y se reprocesa…" | |
| Signierte Webhooks | erfüllt | `cumplimiento.test.ts` › "si el destino falla se reintenta; la entrega lleva firma verificable y queda registrada"; `integrations.test.ts` › "los webhooks no apuntan a la red interna" | Test für Signatur und Wiederholung in diesem Branch hinzugefügt. |
| EDI X12 940, 943, 944, 945, 856, 846 | erfüllt | `integrations.test.ts` › "lee un 940…", "genera un 945…"; `cumplimiento.test.ts` › "944, 856 y 846 se generan con su sobre y se vuelven a leer" und der zum 943 | Eingehend 940 und 943; ausgehend 944, 945, 856 und 846. Vorher hatten nur 940 und 945 einen Test. |
| EDI per Datei und SFTP | teilweise | `pollEdiFolder` in `src/modules/integrations.ts`; `integrations.test.ts` › "procesa archivos y los mueve sin borrarlos" | Der Server liest einen Ordner; SFTP wird über das Betriebssystem eingehängt (rclone, sshfs), damit keine SSH-Schlüssel gespeichert werden. Es gibt keinen eigenen SFTP-Client. |
| Versionierter Mapping-Editor | erfüllt | `mapping.publish` (Versionen), `mapping.test` (Beispielnachricht), `view.mapping_diff`; Seite `/integraciones` | |
| Vorlagen, Ladeassistent, Probelauf, umkehrbare Stapel, Abgleich | erfüllt | `integrations.test.ts` › "las plantillas salen del esquema…", "el orden de carga no deja saltarse pasos", "valida en ensayo, aplica con aprobación y se revierte sin borrar nada" (einschließlich `view.import_reconciliation`) | |
| **Abnahme:** Dieselbe Nachricht zweimal erzeugt nur eine Wirkung | erfüllt | `integrations.test.ts` › "con mapeo crea el pedido una sola vez aunque llegue repetido" | |
| **Abnahme:** Jede Bewegung verweist auf ihre Ursprungsnachricht | erfüllt | `cumplimiento.test.ts` › "un mensaje de la bandeja que mueve inventario deja su id en el movimiento" | Die Bewegungen, die der Befehl der Nachricht auslöst, speichern `source_message_id`. Spätere Bewegungen (zum Beispiel das Kommissionieren eines per Nachricht angelegten Auftrags) werden über den Auftrag verknüpft, der seine Nachricht speichert. |
| **Abnahme:** 100.000 Saldenzeilen laufen durch einen Probelauf mit Fehlerbericht | erfüllt | `bench.ts` Test 5 (und Test 4: 50.000 Artikel mit 3 % Fehlern); Abschnitt 9 | Auf der Basis dieses Branches dauerte es 634 s (über der Grenze von 10 Minuten); mit der Korrektur in diesem Branch 362 s. |

### Phase 7. Betriebliche Extras

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| KPIs: Genauigkeit, Positionen pro Stunde, pünktliche Aufträge | erfüllt | `view.kpis`, `view.productivity` (`src/modules/analytics.ts`); `operations.test.ts`; `inventario.test.ts` › "reporte de exactitud (IRA) por zona y por persona" | |
| Slotting-Vorschläge nach Umschlag | erfüllt | `operations.test.ts` › "slotting acerca lo que más se surte" | |
| Produktivität pro Person | erfüllt | `labor.test.ts` (Zeitvorgaben, indirekte Zeit, Leistung pro Schicht) | Geht über den Plan hinaus, der es „ohne Zeitvorgaben“ vorsah. |
| Zeitfenster am Tor | erfüllt | `operations.test.ts` › "no deja dos camiones en el mismo andén a la misma hora"; `patio.test.ts` | |
| Einfaches Cross-Docking | erfüllt | `operations.test.ts` › "lo recibido con pedido esperando va directo a preparación…" | |
| Einfache 3PL-Abrechnung | erfüllt | `billing.ts`; `escalas.test.ts` › "el cobro sale separado por inquilino…" | |
| KI- und ML-Plugin standardmäßig ausgeschaltet | erfüllt | `ai.test.ts` › "está apagado hasta que la organización lo prende" | |
| **Abnahme:** Eine Schichtleitung stellt einen neuen Bericht zusammen, ohne Code anzufassen, und exportiert ihn als XLSX | erfüllt | `cumplimiento.test.ts` › "lo arma, lo guarda y lo descarga en Excel con su propia sesión" | Vorher nutzte der Exporttest die Administration; dieser Branch hat ihn mit der Rolle Schichtleitung ergänzt. |

### Phase 8. Feinschliff und Veröffentlichung

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Bearbeitbare Themen | erfüllt | `ui.ts` (`ui.theme`: Farben, Schrift, Dichte, Logo), `themes.ts`; `ui.test.ts` › "el tema rechaza colores inválidos"; `pantallas.spec.ts` › "la apariencia cambia al instante…" (CI) | |
| Externes Themenpaket (JSON + begrenztes CSS) ohne Neukompilieren, geprüft | erfüllt | `ui.ts` (`ui.theme_package`), `core/theme-package.ts` (Kopie in `web/src/lib/themePackage.ts`), `pnpm tema:validar`, Anpassen → Design-Paket; `temas.test.ts` (8 Tests: Kontrast, Fokus, Größen, Warnungen, fremdes CSS, identische Kopie); `themes.test.ts` (Web) | Handbuch: `docs/manuales/temas.md`. Das CSS wird mit einfachen Regeln geprüft, nicht mit einem vollständigen Parser: Was sich nicht messen lässt, wird gemeldet. |
| Demodaten für fünf Branchen | erfüllt | `src/demo/seed.ts`; `demo.test.ts` › "monta cinco almacenes con inventario inicial por lote de migración"; Szenarien `pnpm seed:nicho` (farmacia, frio, moda, refacciones) in `nichos.test.ts` | |
| Simulator, der den Pilotbetrieb ersetzt | simuliert | `src/demo/simulate.ts`; `demo.test.ts` › "simula operación con errores humanos sin fallas internas" | Das ist der beschlossene simulierte Pilot; er ersetzt kein echtes Lager. |
| Handbücher pro Rolle und technisches Handbuch mit automatischen Screenshots | erfüllt | `docs/manuales/` (Benutzer, Administration und Technik, Standard und je Branche; Geräte; Barrierefreiheit); `.github/workflows/capturas.yml`; `pnpm docs:enlaces` (Schritt des CI-Jobs test) | Welle 6: Die 190 verlinkten Screenshots zeigen auf den Branch `capturas` auf GitHub und wurden gegen seine 508 Bilder geprüft; `pnpm capturas:bajar` kopiert sie nach `docs/img/` (in `.gitignore`). Der Geräteassistent hat noch als ausstehend markierte Screenshots (sie sind nicht im Screenshot-Ablauf). Welle 8: ein Screenshot pro Funktion des Chatbots (9, in drei Größen) und des Designers (16, Handscanner und Prozesse, auf Desktop und Tablet) in `apps/e2e/capturas/asistente-disenador.capturas.ts`, verlinkt in `docs/manuales/chatbot.md`, `docs/manuales/disenador.md` und im README. |
| Leitfaden für Integration und Migration | erfüllt | `docs/integraciones.md`, `docs/migracion.md` | |
| KI-Abschnitt | erfüllt | `docs/ia.md` | |
| README mit Diagrammen | erfüllt | README (Mermaid-Diagramme, Screenshot-Galerie, Hinweis auf freie Nutzung „wie besehen“ und Tabelle der durchgeführten Tests mit dem CI-Badge); `docs/diagramas.md` | |
| Dokumentierter Test der Backup-Wiederherstellung | erfüllt | CI-Job `respaldo`; `scripts/restaurar-respaldo.sh`; `docs/manual-administracion.md` › Respaldos | |
| **Abnahme:** Eine außenstehende Person installiert von Grund auf nur nach dem README in weniger als 30 Minuten | simuliert | CI-Job `instalacion` (`scripts/probar-instalacion.sh` folgt dem README und schlägt fehl, wenn es länger als 30 Minuten dauert) | Das macht ein Skript, keine außenstehende Person. |

---

## 3. Unterscheidungsmerkmale gegenüber kommerziellen WMS („Von Beschwerden zu Unterscheidungsmerkmalen“)

| Beschwerde | Unterscheidungsmerkmal | Stand | Nachweis | Anmerkung |
|---|---|---|---|---|
| Schwierige Oberfläche | Seiten pro Aufgabe, eine Hauptaktion, höchstens 3 Berührungen pro Schritt auf dem Mobilgerät, Sprache des Lagers, Hilfe nach Route und Rolle | simuliert | 33 Webseiten und 31 RF-Abläufe (`App.tsx`, `ui.ts`); `pantallas.spec.ts` › "todas las pantallas abren limpias", "cada flujo de RF abre y regresa" (CI) | Die Prüfung aus dem Plan („jemand ohne Schulung, weniger als 2 Minuten“) wurde nicht mit Personen gemacht. |
| Text-RF und abgebrochene Sitzungen | PWA mit Scanner und Aufgaben, die ohne Signal überleben; und für reine Text-Handscanner ein Terminalmodus über SSH mit denselben Abläufen und einer Sitzung, die ohne Dopplung fortgesetzt wird (Welle 8, 5.15) | erfüllt | `sin-red.spec.ts`, `escaner.spec.ts` (CI); `apps/terminal/test/flujos.test.ts`, `retoma.test.ts` | Der Terminalmodus wurde mit simulierten SSH- und Telnet-Clients getestet, nicht mit einem echten Handscanner. |
| Integrationen, die Aktionen verwechseln | Umschlag mit ID, Herkunft, Typ und Version; ein Typ = ein Befehl; sichtbarer Posteingang und Wiederverarbeitung | erfüllt | `integrations.test.ts`; `cumplimiento.test.ts` (Bewegung mit ihrer Nachricht verknüpft, 943 mit Wiederverarbeitung) | |
| Migration, ohne zu wissen, was und wie | Vorlagen aus dem Schema, geführte Reihenfolge, Probelauf Zeile für Zeile, umkehrbarer Stapel | erfüllt | `integrations.test.ts` › "migración masiva"; `bench.ts` Test 4 (50.000 Artikel mit 3 % Fehlern, nichts geschrieben) | |
| Nur bestimmte Betriebssysteme | Ein installierbarer Webclient; Server in Docker für Linux, macOS oder Windows | teilweise | Playwright in Chromium, WebKit und Firefox mit Handy, Tablet und Desktop (CI); Docker-Image (CI); optionale Desktop-App in `apps/desktop` (Tauri 2, Welle 4) | Docker wurde nur unter Linux getestet. Die Desktop-App hat ihre Minimalkonfiguration, wurde aber auf keiner Plattform kompiliert und ist nicht signiert (ADR 0009, Teil 2). |
| Massenlöschungen | Kein physisches Löschen, Archivieren mit zwei Personen, Wirkungsgrenze, verkettetes Audit-Log, getestete Backups | erfüllt | `core.test.ts` › "protección contra borrados", "congela a quien hace una ráfaga de acciones destructivas"; Job `respaldo` | |
| Konfiguration, die Spezialisten verlangt | Regeln als bearbeitbare Tabellen mit Vorschau | erfüllt | Seiten `/reglas` und `/reglas-propias`; `reglas-propias.test.ts` › "un caso escrito a mano y los últimos movimientos, sin escribir nada" | |
| Starre Berichte | Dokumentierte SQL-Views, CSV/XLSX und BI | teilweise | Eigene Berichte mit XLSX und CSV (`administracion.test.ts`, `cumplimiento.test.ts`) | Es gibt keine dokumentierten SQL-Views, um ein BI-Werkzeug direkt anzubinden; heute verbindet man sich mit den Tabellen oder exportiert. |
| Kosten und Abhängigkeit | Freie Lizenz, Self-Hosting, Daten im Postgres der Kundschaft, Installation in weniger als 30 Minuten | erfüllt | `LICENSE`, `NOTICE`, `docker-compose.yml`, Job `instalacion` | |

---

## 4. Sicherheit

### 4.1 Bedrohungsmodell des Plans

| Bedrohung | Kontrolle laut Plan | Stand | Nachweis | Anmerkung |
|---|---|---|---|---|
| Kompromittiertes Konto | Kein DELETE, zwei Personen, MFA, Einfrieren bei Auffälligkeiten | erfüllt | `core.test.ts` › "protección contra borrados", "congela a quien hace una ráfaga…"; die Freigabe von etwas Zerstörerischem verlangt MFA (derselbe Test wie beim Archivieren eines Lagers); `seguridad-ataques.test.ts` › "avisa (alerta + evento en outbox) cuando hay muchos cambios de permisos…", "cuenta las entradas fallidas por la API…" | Welle 4: Warnungen bei auffälliger Aktivität (`core/anomalias.ts`). |
| Rechteausweitung | Autorisierung pro Befehl und Zugriffsbereich im Bus, RLS, Negativtests | erfüllt | `core.test.ts` › "permisos y alcance", "con la organización fijada, la base no deja ver ni escribir filas de otra"; `escalas.test.ts` › "ninguna consulta le muestra a un inquilino filas de otro" | |
| Gefälschte oder wiederholte externe Anweisung | HMAC pro Konnektor, Idempotenz, Schlüssel mit Zugriffsbereich und Rotation | erfüllt | `integrations.test.ts` › "rechaza firmas falsas o vencidas y llaves de otro endpoint"; `core.test.ts` › "rotar una llave da una nueva…"; `seguridad-ataques.test.ts` › "no acepta la misma firma con otro identificador de mensaje…" | Welle 4: Wiederholungsschutz über den Fingerabdruck der Signatur (Migration 170). Die Signatur v1 deckt die `message_id` nicht ab. |
| Injektion | Parametrisierte Abfragen, Schemaprüfung, Maskierung, CSP | erfüllt | parametrisierte `sql`-Templates im gesamten Server (Regel in `AGENTS.md`), semgrep `p/sql-injection` in der CI; `labels.test.ts` › "un dato con caracteres de control no puede inyectar comandos"; `administracion.test.ts` › "…con protección contra fórmulas"; CSP in `src/http/security.ts` | |
| Manipulation der Historie | Verkettetes Audit-Log; Journal, das UPDATE und DELETE ablehnt | erfüllt | `core.test.ts` › "sella la cadena y detecta alteraciones", "el libro de movimientos es inmutable" | |
| Ransomware oder Verlust des Servers | Backups außerhalb des Servers, getestete Wiederherstellung, Self-Hosting | erfüllt | Dienst `backup-externo` und `scripts/respaldo-externo.sh` (Verschlüsselung mit öffentlichem Schlüssel, Object Lock COMPLIANCE); Job `respaldo-externo` (MinIO: versucht zu löschen und kann nicht, entschlüsselt, stellt wieder her und vergleicht); PITR mit `docker-compose.pitr.yml`, `scripts/restaurar-a-un-instante.sh` und Job `pitr`; Notfallplan in `docs/OPERACION.md` Abschnitt 8 | Lokal getestet mit `prueba-pitr.sh` (OK) und einem simulierten `aws`; gegen echtes MinIO und B2 nur in der CI. Zum Aktivieren muss, wer installiert, den Bucket mit Object Lock anlegen. |
| Offengelegte Geheimnisse | Nur Umgebungsvariablen, Scan in der CI, Logs ohne sensible Daten | erfüllt | gitleaks in der CI; die Geheimnisse der Endpunkte werden aus `secretEnv` gelesen; die Tests erzeugen bei jedem Lauf ihre eigenen | „Logs ohne sensible Daten“ wurde durch Lesen des Codes geprüft (interne Fehler werden allgemein angezeigt, `bus.ts`), ohne automatischen Test. |
| Verwundbare Abhängigkeiten | Audit und Lockfile | erfüllt | `pnpm audit --prod --audit-level high` und `--frozen-lockfile` in der CI; SBOM CycloneDX (Job `sbom`, Artefakt `sbom-cyclonedx`) | |
| Missbrauch der KI | Ausgeschaltet, schlägt nur vor, nur Lesezugriff | erfüllt | `ai.test.ts` › "responde con una consulta de solo lectura…", "un operador no puede usarlo para leer lo que no le toca", "propone un comando con ensayo pero no guarda nada" | |

### 4.2 Kontrollen im Code und in der CI

| Kontrolle | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Passwörter mit scrypt | erfüllt | `src/security/crypto.ts` | |
| Sitzung mit zufälligem Token, als Hash gespeichert, mit Ablauf | erfüllt | `src/http/app.ts` (`token_hash = sha256(token)`, `expires_at`) | |
| Sperre nach Fehlversuchen | erfüllt | `http.test.ts` › "rechaza credenciales malas con un mensaje genérico y bloquea tras 5 intentos" | |
| TOTP für MFA (ohne Wiederverwendung von Codes) | erfüllt | `http.test.ts`; Migration `008_totp_replay.sql` | |
| Berechtigung pro Befehl, Zugriffsbereich pro Lager und Mandant, kein Schreiben außerhalb des Busses | erfüllt | `core.test.ts`, `escalas.test.ts`, `administracion.test.ts` › "el catálogo agrupa los permisos por proceso…" | |
| HTTPS hinter dem Proxy, Cookies HttpOnly und SameSite | erfüllt | `src/http/app.ts` (Cookie `httpOnly`, `sameSite: 'Strict'`, `secure` in Produktion), `TRUST_PROXY` | |
| Sicherheitsheader und CSP | erfüllt | `http.test.ts` › "manda cabeceras de seguridad" | |
| Größenlimit | erfüllt | `bodyLimit` von 30 MB auf `/api/*`; 5 MB pro Integrationsnachricht | |
| Ratenbegrenzung pro IP und pro Benutzer | teilweise | `rateLimit` pro IP (allgemein, Anmeldung, KI) in `src/http/app.ts` | Es gibt keine Begrenzung pro Benutzer; am nächsten kommt das Einfrieren bei zerstörerischen Aktionen. |
| CSRF | erfüllt | `http.test.ts` › "exige sesión para comandos y valida CSRF con cookie" | Der Plan verlangte es nicht ausdrücklich. |
| CI: Negativtests für Berechtigungen | erfüllt | Mehrere in `core.test.ts`, `reglas.test.ts`, `escalas.test.ts`, `surtido.test.ts` | |
| CI: Audit der Abhängigkeiten, Geheimnis-Scan und statische Analyse, die blockieren | erfüllt | Job `security` in `ci.yml` (pnpm audit, gitleaks, semgrep mit `--error`) | |
| `SECURITY.md` | erfüllt | `SECURITY.md` | |
| Bedrohungsmodell im Repo | erfüllt | `docs/seguridad.md` | Dieser Branch hat einen Link auf `docs/respaldos.md` korrigiert, das es nicht gab. |
| Härtungsleitfaden | erfüllt | `docs/seguridad.md` › "Guía de endurecimiento para quien instala" | |

### 4.3 Schutz vor Massenlöschungen

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Kein DELETE und kein TRUNCATE für die App; Trigger, die ablehnen | erfüllt | `core.test.ts` › "protección contra borrados" | |
| Archivieren statt Löschen, nur ohne Bestand und ohne offene Aufgaben | erfüllt | `warehouse.archive` in `src/modules/setup.ts` (prüft Bestand und Aufgaben); `reglas.test.ts` › "no se archiva una familia con subfamilias o artículos" | |
| Freigabe durch zwei Personen mit Vorschau der Auswirkung | erfüllt | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona" (die Anfrage enthält `impact`); Einstellung `security.bulk_archive_threshold` | |
| Ratenbegrenzung und Auffälligkeiten: einfrieren und warnen | erfüllt | `core.test.ts` › "congela a quien hace una ráfaga de acciones destructivas"; `seguridad-ataques.test.ts` › "Detección de actividad anormal" | Schwellenwerte `security.anomaly_*` pro Organisation. |
| Per Hash verkettetes Audit-Log | erfüllt | siehe 4.1 | |
| MFA als Pflicht für die Administration und für die Freigabe zerstörerischer Aktionen | erfüllt | `security.mfa_required_roles` (standardmäßig `admin` und `*`); `approval.decide` verlangt bei Zerstörerischem MFA; `seguridad-ataques.test.ts` › "\"*\" en security.mfa_required_roles exige MFA…", "cambiar un segundo factor que ya funciona pide el código actual" | |
| Backups mit getesteter Wiederherstellung; Entwicklung und Produktion in getrennten Datenbanken | erfüllt | Jobs `respaldo`, `respaldo-externo` und `pitr`; `.env.example` trennt `MIGRATION_DATABASE_URL` und `DATABASE_URL`; die Tests nutzen ihre eigene Datenbank | |
| Minimale Rechte in der Datenbank: Die App löscht nicht, ändert keine Trigger und deaktiviert sie nicht | erfüllt | `seguridad-ataques.test.ts` › "no puede borrar, vaciar, tirar tablas ni desactivar los triggers…"; `core/privilegios-db.ts` in `check.js` und `/api/doctor` | Ein direktes `UPDATE` mit der Verbindung der App auf veränderlichen Tabellen (Salden) wird nicht verhindert; es wird mit `check.js` erkannt. |

---

## 5. Weitere Abschnitte des Plans

### 5.1 Architektur

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Befehlsregister mit zod-Schema, Berechtigung und Handler; UI, API, Import, Konnektoren und KI nutzen dasselbe | erfüllt | `registry.ts`; `docs/MAPA.md` (270 Befehle, 130 Abfragen) | |
| Schichten Kern → Plugin → lokal | erfüllt | `registry.ts`; `cumplimiento.test.ts` (Schichten) | |
| Eine Transaktion pro Befehl (Änderung, Bewegung, Audit, Ereignis) | erfüllt | `bus.ts` (`sql.begin`), `applyMovement`, `ctx.audit`, `ctx.emit` | |
| Idempotenz per Schlüssel | erfüllt | siehe Phase 1 | |
| Outbox und Abonnenten | erfüllt | `worker.ts`, `integrations.ts` (`onEvents`) | |
| Leichtes CQRS: unveränderliches Journal + Salden in derselben Transaktion | erfüllt | `inventory.ts` | |
| Schwere Arbeit in einer Warteschlange auf Postgres | erfüllt | `wms.job` mit `FOR UPDATE SKIP LOCKED` (`worker.ts`) | Eigene Warteschlange, weder pg-boss noch graphile-worker; fügt keine Abhängigkeiten hinzu. |
| Modularer Monolith | erfüllt | `src/modules/*.ts`, ADR 0001 | |

### 5.2 Datenmodell und Berechtigungen

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Entitäten des Plans (von Organisation bis Migration und Sicherheit) | erfüllt | Migrationen `001` bis `130` | |
| UUID-Schlüssel | erfüllt | Stamm- und Belegtabellen mit `uuid`; Journal, Audit-Log, Outbox und Warteschlange nutzen fortlaufendes `bigint` | Vernünftige Entscheidung für Tabellen mit hohem Volumen; weicht vom Plan ab. |
| `created_at/by`, `updated_at/by`, `archived_at` | erfüllt | Migrationen (`wms.track_versions`) | |
| `row_version`, um gleichzeitige Bearbeitungen zu erkennen | teilweise | Existiert in einigen Tabellen (`006`, `060`, `003`) | Wird in den Befehlen nicht als allgemeine optimistische Sperre verwendet. |
| Zeitangaben in UTC mit Zeitzone pro Lager | teilweise | `warehouse.timezone` wird beim Anlegen geprüft | Zeitangaben werden in UTC gespeichert; nicht alle Seiten rechnen in die Zeitzone des Lagers um. |
| Grundrollen: Administration, Schichtleitung, Lagerpersonal, Audit, Integration | erfüllt | `ROLE_TEMPLATES` in `src/modules/security.ts`; Migration `010_integration_role.sql` | Außerdem: Qualität, Hof und weitere je Block. |
| RLS als zweite Schicht mit Test, dass sie greift | erfüllt | `core.test.ts` › "con la organización fijada…"; `escalas.test.ts` (pro Mandant) | |

### 5.3 Universelle Integrationen

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Umschlag: message_id, source_system, type und version, correlation_id, occurred_at, signature, payload | erfüllt | `receiveMessage` in `src/modules/integrations.ts` | |
| Ablauf: empfangen, prüfen und mappen, ausführen, antworten, ansehen und wiederverarbeiten | erfüllt | `integrations.test.ts` › "estados de la bandeja"; Seite `/integraciones` | |
| Kanäle v1: REST mit OpenAPI, Webhooks, CSV/XLSX per manuellem Upload | erfüllt | `http.test.ts`, `cumplimiento.test.ts`, `integrations.test.ts` › "Excel de ida y vuelta" | |
| CSV/XLSX per überwachtem Ordner | teilweise | Nur EDI hat einen Ordner (`EDI_INBOX_DIR`) | Migrationsdateien werden über die Oberfläche oder die API hochgeladen. |
| Fertige Konnektoren für Shopify, WooCommerce, Odoo | fehlt | — | Der Plan hat sie auf „nach“ der v1 verschoben. |
| Mapping-Editor mit Test und Unterschieden zwischen Versionen | erfüllt | `mapping.test`, `view.mapping_diff` | |

### 5.4 Massenmigration

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| CSV/XLSX-Vorlagen aus dem Schema erzeugt, mit Anleitung | erfüllt | `integrations.test.ts` › "las plantillas salen del esquema…"; `http.test.ts` › "…la plantilla de migración trae instrucciones" | |
| Geführte Ladereihenfolge | erfüllt | `integrations.test.ts` › "el orden de carga no deja saltarse pasos" | |
| Gespeichertes Spalten-Mapping und von der KI vorgeschlagenes, bestätigtes Mapping | erfüllt | `integrations.test.ts` › "mapeo de columnas de otro sistema…"; `ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| Probelauf mit Bericht Zeile für Zeile | erfüllt | `import.create` + `view.import_rows` | |
| Echtes Laden pro Stapel, umkehrbar ohne Löschen | erfüllt | `integrations.test.ts` › "valida en ensayo, aplica con aprobación y se revierte sin borrar nada" | |
| Von Datenbank zu Datenbank (Staging oder direkte Verbindung) | fehlt | — | Heute wird aus dem Quellsystem nach CSV/XLSX exportiert. Mittlere Priorität. |
| Abgleich gegen die Datei | erfüllt | `view.import_reconciliation` (derselbe Umkehrtest) | |
| 100.000 Zeilen im Probelauf in wenigen Minuten | erfüllt | `bench.ts` Test 5; Abschnitt 9 | |

### 5.5 Stack und Hosting

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| PostgreSQL 16+ | erfüllt | CI mit `postgres:16`; `docker-compose.yml` | |
| Node + Hono + Zod | erfüllt | `apps/server/package.json` | Ohne ORM: parametrisiertes SQL mit postgres.js. |
| React + Vite als PWA | erfüllt | `apps/web` (Service Worker wird beim Build erzeugt) | |
| Scanner: Keyboard-Wedge und Kamera mit BarcodeDetector oder ZXing | erfüllt | `scanner.ts`; `escaner.spec.ts` (CI) | Mit einem echten Codeleser getestet: `labels.test.ts` › "lo que dibujamos lo lee un lector real" (ZXing). |
| Ohne Netz: Warteschlange in IndexedDB mit Schlüssel und Aufgaben-Cache | erfüllt | `offline.ts`; `sin-red.spec.ts` (CI) | |
| PDF-Etiketten aus dem Browser und ZPL an Zebra über das Netz | simuliert | `printer.register`, `label.print`; `labels.test.ts` › "imprime la etiqueta de una caja de principio a fin" gegen `src/labels/printer-sim.ts` | Simulierter Drucker (Port 9100); ein echter Zebra fehlt. |
| Spanisch und Englisch vom ersten Tag an | erfüllt | `apps/web/src/lib/i18n.ts`; Kataloge in `apps/web/src/idiomas/` und `apps/server/src/idiomas/`; `node scripts/idiomas/revisa-textos.mjs` (0 fehlend); Dokumentation in `docs/<idioma>/` und `README.<idioma>.md` | Seiten, Servermeldungen und Dokumentation auf Spanisch, Englisch, vereinfachtem Chinesisch, Japanisch, brasilianischem Portugiesisch und Deutsch, dazu die Varianten es-419, en-GB und pt-PT nur mit dem, was sich ändert. Noch keine Muttersprachlerin und kein Muttersprachler hat die Übersetzungen gelesen. |
| Docker Compose (App + Worker + Postgres) | erfüllt | siehe Phase 0 | |
| Vitest und Playwright in drei Engines und drei Größen | erfüllt | `apps/e2e/playwright.config.ts` (5 Projekte), Job `e2e` | |
| Self-Hosting empfohlen | erfüllt | README, `docker-compose.yml` | |
| Rezept für einen kostenlosen Tarif (Neon) | erfüllt | README, „Dónde hospedarlo y cuánto cuesta“ (Rezept mit kostenloser und günstiger Stufe); `docs/infraestructura.md` (erwartete Kosten je Stufe, mit Quellen) | Neon Free taugt nicht für die Produktion (der Worker lässt keine Pausierung zu); das kostenlose Rezept nutzt eine andere Option und sagt das. Welle 7. |

### 5.6 Übernommene Feinheiten aus den freien Versionen

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Fast fertig: Demo für fünf Branchen mit vorkonfigurierten Regeln | erfüllt | `demo.test.ts`; `nichos.test.ts` (Szenarien mit ihren Regeln und Themen) | |
| Nutzbar mit oder ohne Programmierkenntnisse | erfüllt | Seiten für Lagerplätze, Regeln, eigene Regeln, Rollen, Felder, Erscheinungsbild, Mappings; Schicht `local` für Code | |
| Docker Compose und Rezept für einen kostenlosen Tarif im README, mit erwarteten Kosten | erfüllt | README › „Instalar sin programar (Docker Compose)“ und „Dónde hospedarlo y cuánto cuesta“ (Rezept mit kostenloser und günstiger Stufe, mit Preisen und Quellen) | Es ist dasselbe Rezept wie in der Zeile „Rezept für einen kostenlosen Tarif (Neon)“ in 5.5. |
| Flexible Attribute pro Artikel und Lagerplatz mit bearbeitbarem Schema; Charge und MHD aktivierbar; mehrere Mandanten | erfüllt | Eigene Felder (`administracion.test.ts`); `lotControlled`/`expiryControlled` pro Artikel; Mandanten | |
| Doku: Handbuch pro Rolle, technisch, Integrationen und Migration, Screenshots per Playwright, Diagramme pro Prozess | erfüllt | `docs/manuales/` mit 209 Mermaid-Ablaufdiagrammen (Normalfall und Ausnahmen, eines pro Prozess; die Branchendiagramme verlinken das des Standards und zeichnen nur, was sich ändert); `capturas.yml`; `pnpm docs:enlaces` | Die Syntax der Diagramme wurde mit dem Mermaid-Parser außerhalb des Repositorys geprüft; die CI prüft nur, dass jeder Block mit einem bekannten Diagrammtyp beginnt. |
| Getestet auf Handy, Tablet und Computer, plus manueller Test auf RF-Terminal und iPhone | teilweise | Playwright in den drei Größen (CI) | Der manuelle Test auf einem Gerät wurde nicht gemacht. |
| Nichts nach main bei roter CI | erfüllt | `ci.yml` (Lint, Typen, Tests mit Postgres, E2E, Wiederherstellung, Sicherheit, Leistung, Installation, Image) | Der Branch-Schutz ist eine GitHub-Einstellung (hier nicht prüfbar). |
| Über Tokens bearbeitbare Identität, aus der Oberfläche und per Datei; hoher Kontrast | erfüllt | `ui.theme` (Farben, Schrift, Dichte, Skalierung, Logo), `apps/web/src/lib/themes.ts` | |
| Leitfaden zum Anpassen mit KI: Kontext, Befehlsübersicht, Beispielprompts | erfüllt | `AGENTS.md`, `MAPA-DEL-REPO.md`, `llms.txt`, Prompts in `docs/ia.md`, `docs/MAPA.md` | |
| Schnelles Lesen für Menschen und KI-Agenten (Welle 8): mit minimalem Lesen wissen, was was tut und wo es liegt, ohne dass es veraltet | erfüllt | `AGENTS.md`, `MAPA-DEL-REPO.md` und `llms.txt` (generiert), einseitiges README in jedem Paket, „En una pantalla“ (Auf einen Blick) in jedem langen Dokument, `pnpm docs:lectura` in der CI, Messung mit `pnpm docs:costo` ([lectura.md](lectura.md)) | Beim Lesen ganzer Dateien sinkt der Agent bei den sechs typischen Fragen von 63.224 auf 7.908 Tokens; die Untergrenze von 9.715 auf 7.908. |
| Private Repos, bis der Projektinhaber es sagt | erfüllt | Kanalgedächtnis | |
| Große Demodaten zum Testen der Geschwindigkeit | erfüllt | `pnpm seed:escala almacen` (50.000 Artikel, 20.000 Lagerplätze); `pnpm bench -- --escenario` | |
| Barrierefreiheit für Handschuhe und kleine Bildschirme | teilweise | Handscanner: alles Berührbare misst mindestens 44 × 44 px (`accesibilidad.spec.ts` › "objetivos táctiles de al menos 44 × 44 px", CI); Schrift in `rem` bis 200 % ohne horizontales Scrollen; hoher Kontrast, Ton und Vibration einstellbar | Ohne Test mit Handschuhen auf einem echten Terminal. |
| Null proprietäres Material Dritter | erfüllt | Eigenes Design, dokumentiert in `README.md`, `NOTICE`, ADRs; Recherche mit zitierten öffentlichen Quellen | Das ist eine Prozessregel; es gibt keinen automatischen Weg, sie zu prüfen. |

### 5.7 Risiken und Entscheidungen des Plans

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Risiko Umfang: Liste des Nicht-Umfangs im README und in einem ADR | teilweise | — | Diese Liste gibt es nicht. Der Umfang ist absichtlich gewachsen (Personalleistung, Hof, eigene Regeln) auf Wunsch des Projektinhabers; man sollte aufschreiben, was weiterhin außen vor bleibt (Robotik, WES, 3D-Optimierung). |
| Risiko Vertraulichkeit: Design von Grund auf | erfüllt | siehe 5.6 | |
| Risiko Salden bei Nebenläufigkeit: Stresstest in der CI | erfüllt | `bench.ts` Test 1, Job `rendimiento` | |
| Risiko Konflikte ohne Signal: Der Server entscheidet, und die Meldung ist klar | erfüllt | `administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| Risiko Grenzen von iOS | simuliert | Emuliertes WebKit | Siehe Abschnitt 7. |
| Risiko sich ändernder kostenloser Tarife | teilweise | Self-Hosting im README empfohlen | Das kostenlose Rezept hat keine Prüfung pro Version. |
| Risiko nicht aktualisierter Instanzen: Versionshinweis, automatische Migrationen, Sicherheitshinweise pro Version | teilweise | Hinweis: `cumplimiento.test.ts` › "aviso de versión nueva" (neu); Migrationen beim Start: `src/index.ts` (`MIGRATE_ON_START`) | Es gibt noch kein `CHANGELOG` und keine Hinweise pro Version (es wurde noch keine veröffentlicht). |
| Risiko eine einzige Person in der Pflege | erfüllt | Kommentierter Code, ADRs, `AGENTS.md`, einseitiges README pro Paket, Tests, die die Regeln erklären | |
| Entscheidung: Lizenz Apache-2.0 und Name almacen-abierto | erfüllt | `LICENSE`, `NOTICE`, `package.json` | |
| Entscheidung: fünf Demo-Branchen | erfüllt | `src/demo/seed.ts` (Autoteile, Lebensmittel mit MHD, E-Commerce 3PL, gemischter Laden, Apotheke) | |
| Entscheidung: Apotheke mit Chargen, MHD, Kühlkette, Chargenrückruf und kontrollpflichtigen Arzneimitteln mit Kennzeichen und Protokoll | teilweise | Szenario `farmacia` (`nichos.test.ts`): Quarantäne, Kühlkette, Käfig für kontrollpflichtige Arzneimittel, gesperrte Charge, die nicht kommissioniert wird | Der Rückruf lässt sich sperren (`lot.hold`), aber es gibt keine Abfrage, an wen die Charge ging (Rückverfolgbarkeit vorwärts). |
| Entscheidung: EDI in der v1 | erfüllt | siehe Phase 6 | |
| Entscheidung: simulierter Pilot mit realistischen menschlichen Fehlern | simuliert | `simulate.ts`; `demo.test.ts` | |

### 5.8 Barrierefreiheit WCAG 2.2 AA (Welle 4)

Vom Projektinhaber nach dem Plan verlangt. Handbuch: `docs/manuales/accesibilidad.md`.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Automatischer Test mit axe (Deque), der bei ernsten oder kritischen WCAG-2.2-AA-Verstößen fehlschlägt | erfüllt | `apps/e2e/tests/accesibilidad.spec.ts` (`@axe-core/playwright`), 14 Seiten der Administration, Anmeldung, Handscanner, Sitzungshinweis und zwei Modi mit hohem Kontrast (CI, Chromium Desktop und Handy) | Ausnahmen mit Grund in `EXCEPCIONES` (heute keine). Der erste CI-Lauf fand Reiter ohne `role="tab"` in Lagerplätze; sie wurden in der App korrigiert, nicht mit Ausnahmen. |
| Rollen, Beschriftungen und zugängliche Namen | erfüllt | Eingabefeld „Eingabe: <Anweisung>“, Fortschrittsbalken `progressbar`, Tabellenköpfe mit `aria-sort`, scrollbare Tabellen mit Fokus, Abmeldelink als Button | Mit axe (CI) und von Hand geprüft. |
| Sichtbarer Fokus und logische Reihenfolge | erfüllt | Zweifarbiger Ring (`styles.css`), „Zum Inhalt springen“, Fokus auf den Titel beim Seitenwechsel, Handymenü beim Schließen aus der Tab-Reihenfolge, `scroll-padding-top` für die feste Leiste | |
| Alles mit Tastatur und Schalter bedienbar, ohne verpflichtende Gesten | erfüllt | `accesibilidad.spec.ts` › "la pistola se usa solo con teclado" (CI, Chromium und Firefox) | Switch Control und Schaltersteuerung wurden nicht auf einem Gerät getestet. |
| Touch-Ziele von 44 × 44 px am Handscanner | erfüllt | `accesibilidad.spec.ts` › "objetivos táctiles…" (CI, 5 Browser) | |
| Das Ändern des Erscheinungsbilds (Thema oder Paket) beschädigt weder Abläufe noch Barrierefreiheit | teilweise | Tokens in `styles.css` (keine festen Farben in Komponenten); E2E-Tests nach Rolle und Name, nicht nach Klasse; `accesibilidad.spec.ts` › "tema radical" (axe auf 14 Seiten, Handscanner, Ablauf Umlagern und 44 px mit `docs/temas/radical.json`) | Der Test „tema radical“ wurde in Welle 6 geschrieben, ohne auf diesem Rechner Browser ausführen zu können: Er wird mit seinem ersten grünen CI-Lauf zu „erfüllt“. Eine Änderung am Code der App (nicht per Paket) schützen nur die Tests. |
| Skalierbarer Text, der bei 200 % nicht bricht | erfüllt | `styles.css` in `rem`; `accesibilidad.spec.ts` › "con la letra al 200 %…" (CI) | |
| Modus mit hohem Kontrast zusätzlich zu den Themen | erfüllt | `theme.ts` (`HIGH_CONTRAST`), `styles.css` (`data-contrast`), `forced-colors` | |
| Sekundärtext mit Kontrast 4,5:1 in allen Themen | erfüllt | `theme.ts` (`readableMuted`) | Vorher lagen 6 von 11 Themen zwischen 4,2 und 4,4:1. |
| `aria-live`-Ansagen für Scanergebnisse und Fehler | erfüllt | `rf/RfRunner.tsx` (feste Regionen `alert` und `status`), `ScanField.tsx`, `lib/announce.ts` | Test mit VoiceOver, TalkBack und NVDA auf einem echten Gerät fehlt. |
| Ton und Vibration einstellbar und abschaltbar | erfüllt | `lib/scanner.ts` (`feedback` liest die Einstellungen), Mein Profil → Barrierefreiheit | |
| Einstellbare Sitzungsdauer: Hinweis, verlängern, Einstellung pro Organisation und pro Person | erfüllt | `accesibilidad.test.ts` (Server: 8 Tests); `SessionTimer.tsx`; `accesibilidad.spec.ts` › "avisa antes de expirar…" (CI) | Absolute Grenze von 7 Tagen aus Sicherheitsgründen. |
| Optionale Sprachkommissionierung (Anweisung vorlesen und mit Kontrollziffer oder „listo“ bestätigen), ohne die Logik zu ändern | teilweise | `lib/voice.ts`, `rf/VoiceAssist.tsx`, `voice.test.ts`; standardmäßig ausgeschaltet; ausgeblendet, wenn der Browser nicht zuhört | Es fehlt, die Kontrollziffer auf das ZPL-Etikett des Lagerplatzes zu drucken und mit echtem Lärm zu testen. |
| Handbuch zur Barrierefreiheit | erfüllt | `docs/manuales/accesibilidad.md` | |
| Tests mit Screenreadern auf einem echten Gerät | fehlt | — | Theoretisch geprüft; siehe Abschnitt 7 des Handbuchs zur Barrierefreiheit. |

### 5.9 Externe Geräte: Serverseite (Welle 5)

Vom Projektinhaber verlangt: Scanner, Förderbänder, Sprache, Roboter und
andere Geräte auf einfache Weise anbinden. Vertrag: `apps/device-contract`. Handbücher:
technisch 11.1 und Administration 13.3 und 13.4. Tests: `apps/server/test/equipos.test.ts`
(18 Tests, „Attrappengerät“ über HTTP mit dem Token) und
`apps/server/test/equipos-cable.test.ts` (6 Tests: echter Server auf einem Port,
SDK und Gateway vollständig).

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Geräteregistrierung mit eigenem Token (nur der Hash wird gespeichert; wird einmal angezeigt), Rotation mit Kulanzzeit und Abmeldung | erfüllt | `device.register`, `device.rotate_token`, `device.archive`; Migration `190_equipos.sql`; Test "muestra el token una sola vez…" und "token falso, rotado o de equipo archivado no entra" | Das Ergebnis mit dem Token wird als `[oculto]` in `command_log` gespeichert (auch bei `apikey.create`/`rotate`). |
| Konfiguration ohne Geheimnisse | erfüllt | `assertNoSecrets` in `modules/devices.ts`; Test "rechaza secretos…" | |
| Vertrags-API: Ereignisse (max. 500), Befehle mit Long Polling von 25 s, Ack oder Ablehnung mit Grund | erfüllt | `http/devices.ts`; `docs/openapi.json` (`/api/devices/*`) | |
| Idempotenz per ID, Grenze pro Gerät, Ereignisse anderer Organisationen abgelehnt, Bremse für geratene Tokens | erfüllt | Tests "…repetido no se duplica", "rechaza eventos inválidos y de equipos de otra organización" und "frena a quien prueba tokens a ciegas" | Grenzen im Speicher pro Prozess (`DEVICE_RATE_LIMIT_PER_MINUTE`; 60 falsche Tokens pro Minute und IP). |
| Protokoll jedes Ereignisses und jedes Befehls, nur anhängend | erfüllt | `wms.device_journal` (ohne UPDATE und DELETE); Test "la bitácora es de solo agregar…" | |
| Befehl ohne Ack läuft ab und warnt | erfüllt | `device.expire_commands` (Worker alle 5 s), Ausnahme `command_expired`, Ereignis `device.alert`; Test "una orden sin ack a tiempo se vence…" | |
| Fest montierter oder Ringscanner an den Handscanner der Person; Förderbandtunnel dem Karton zugeordnet | erfüllt | `onScan`; `me.device_input` und `GET /api/me/device-input` | Die Seite, die das nutzt, gehört zum Web-Frontend. |
| Waage für Packen und Annahme nach Gewicht | erfüllt | `onWeight`, `view.station_weight` | Das Gewicht kommt am Handscanner an; `pack.close` übernimmt es nicht von selbst. |
| Massen-RFID mit SGTIN-96 und EPC der LPN | erfüllt | `devices/sgtin.ts` (offizielles GS1-Beispiel), `lpn.epc_set`; Test "RFID: reconoce artículos…" | Fasst pro SKU zusammen; nimmt nicht von selbst an und zählt nicht von selbst: Der Handscanner wendet die Zusammenfassung an. |
| Sorter: Ausschleusen beim Schließen des Kartons oder beim Lesen im Tunnel, Bestätigung und Ausnahme | erfüllt | `queueDivert`, `onDivertConfirm`; Test "cerrar caja imprime su etiqueta y la desvía…" | Bahn pro Spediteur (`devices.sorter_lanes`). |
| Pick-to-Light mit demselben Befehl wie der Handscanner | erfüllt | `queueLightsForNewPicks`, `onLightAck` → `pick.confirm`/`pick.short` | Put-to-Light: derselbe Mechanismus (`onConfirm`), noch ohne eigene Verteilwand. |
| Sprachkommissionierung über ein externes System mit gesprochener Antwort | erfüllt | `onVoiceConfirm`, `devices/voz.ts` | Kurzes Vokabular auf Spanisch. |
| Roboter: Aufgabe der Flotte zugewiesen, Bestätigung bei Ankunft, Fehler als Ausnahme | erfüllt | `device.dispatch_robots`, `onRobotState`; Test "robots: la tarea de reabasto va a la flota…" | |
| Welches Gerät jedes Lager, jede Zone oder Station nutzt | erfüllt | Einstellungen `devices.*` in `modules/devices-core.ts` (mehrstufige Konfiguration) | |
| End-to-End-Test für den Assistenten (`POST /api/device-tools/test/:code`): wartet auf die Antwort des Geräts und erklärt sie | erfüllt | `http/devices.ts`; `equipos.test.ts` › "manda "test" y el asistente recibe la respuesta del equipo"; `equipos-cable.test.ts` › "sin gateway encendido la prueba dice que nadie la recogió…" | |

### 5.10 Externes Gerät: Geräte-Gateway und SDK (Welle 5)

Vom Projektinhaber verlangt: Scanner, Drucker, Waagen, RFID, Förderbänder und
andere Geräte auf einfache Weise anbinden, für Technik und Nicht-Technik. Dieser
Teil deckt das Gateway (`apps/gateway`), das SDK (`apps/device-sdk`) und die
Adapter für Roboter, SPS, Pick-by-Light und Sprache ab; die Registrierung auf dem
Server und die Seiten haben ihre eigenen Tabellen (5.9 und 5.11). Handbücher: `docs/manuales/equipos/README.md`
und `docs/manuales/equipos/automatizacion.md` (ADR 0010).

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Gateway, das im Lager mit einer einfachen Konfigurationsdatei läuft (ein Gerät pro Block, Token per Umgebungsvariable) | erfüllt | `apps/gateway/src/config.ts`; `config.test.ts` (8 Tests: YAML und JSON, Fehler auf Spanisch mit Pfad, in die Datei geschriebener Token abgelehnt, https Pflicht außerhalb desselben Rechners) | |
| Ereignisse per POST, Befehle per GET mit Long Polling und Ack, laut Vertrag | erfüllt | `runner.ts`; `gateway.test.ts` › "báscula → eventos al servidor; servidor → orden de impresión → ack" | Gegen den falschen Server aus `@almacen/device-sdk/testing`, der genauso antwortet wie der echte (`results` pro Ereignis, Fehler `{ error: { code, message } }`). |
| Gateway und SDK gegen den echten Server (gleiches Format auf der Leitung) | erfüllt | `apps/server/test/equipos-cable.test.ts` › "manda eventos, recibe la orden de prueba…", "impresora ZPL y báscula: latido, prueba desde el WMS, falla con motivo y peso en la estación" | Echter Server, der mit Testdatenbank auf einem Port lauscht; Drucker und Waage simuliert. |
| Ereignis, das der Server empfängt, aber nicht annimmt (anderes Gerät, Daten außerhalb des Vertrags, das Geschäft sagt nein): wird mit seinem Grund beiseitegelegt und verstopft die Warteschlange nicht | erfüllt | `runner.ts` (`setAside`); `gateway.test.ts` › "un evento que el servidor recibe pero no acepta…"; `sdk.test.ts` › "avisa si el servidor recibe el evento pero no lo acepta…" | Das SDK wirft `DeviceApiError` ohne erneuten Versuch; `--check` markiert es als FALLA. |
| Wiederholungen mit wachsender Wartezeit und Warteschlange auf der Festplatte ohne Netz, ohne Dopplung bei der Rückkehr | erfüllt | `queue.ts`, `backoff.ts`; `gateway.test.ts` › "sin red guarda en disco…", "lo que quedó en disco… se manda al arrancar"; `queue.test.ts` | Idempotenz per Ereignis-ID in der Warteschlange und auf dem Server. |
| Befehle ohne Wiederholung: verlorene Bestätigung und Neustart mitten im Befehl | erfüllt | `CommandJournal` in `queue.ts`; `gateway.test.ts` › "si la confirmación se pierde…", "…ya se hizo solo se vuelve a confirmar", "una orden a medias…" | Ein durch einen Neustart abgebrochener Befehl wird mit Grund abgelehnt, statt blind wiederholt zu werden. |
| Lesbares Log ohne Geheimnisse | erfüllt | `log.ts` (wiederholte Fehler nur einmal, Gerätetexte gekürzt) | |
| `--check`, das jedes Gerät testet und auf Spanisch sagt, was fehlschlägt | erfüllt | `check.ts`; `gateway.test.ts` › "--check dice qué está bien y qué falla"; `adapters.test.ts` (Drucker ohne Papier, nicht vorhandener Port, falscher MQTT-Benutzer) | |
| Etikettendrucker ZPL über TCP 9100 mit Status ~HS | simuliert | `adapters/zpl-tcp.ts`; `adapters.test.ts` › "zpl-tcp con la impresora simulada" | Simulierter Drucker (`simulators/printer.ts`). Ein echter Zebra fehlt. |
| Scanner und Waage über serielle Schnittstelle mit konfigurierbaren Parsern (Suffix, Gewichtsformat, stabil/instabil) | simuliert | `adapters/scanner-serial.ts`, `scale-serial.ts`; `adapters.test.ts` (Waagenformate, Gewichtsfilter, Tara, Waage auf Anfrage) | Über TCP (`tcp://`, wie ein Seriell-Netzwerk-Wandler). Bei `serialport` wurde nur geprüft, dass es lädt; echte USB-COM/RS-232-Hardware fehlt. |
| Fest montierter Scanner oder Tunnel über TCP (Client und Server) | simuliert | `adapters/scanner-tcp.ts`; `adapters.test.ts` › "se reconecta si el escáner se reinicia", "rechaza IP no permitidas" | |
| RFID-Leser über TCP/HTTP mit Gruppierung und ohne Wiederholungen | simuliert | `adapters/rfid-tcp.ts`; `adapters.test.ts` › "rfid-tcp" | Vollständiges LLRP kommt später (dokumentiert). |
| MQTT-Gerät mit konfigurierbaren Topics und Befehlsergebnis | simuliert | `adapters/mqtt-generic.ts`; `adapters.test.ts` › "mqtt-generic con el broker en memoria" | Minimaler Broker im Speicher mit der echten Bibliothek `mqtt`; ein echter Broker mit TLS fehlt. |
| Gerät per HTTP-Webhook (eingehend und ausgehend) | erfüllt | `adapters/http-webhook.ts`; `adapters.test.ts` › "http-webhook" | Verlangt ein Geheimnis, wenn es im Netz lauscht. |
| Einfaches Adapterregister, um weitere hinzuzufügen | erfüllt | `adapters/index.ts`, `adapters/types.ts` (`defineAdapter`) | |
| Simulatoren und `pnpm --filter @almacen/gateway simular` | erfüllt | `src/simulators/*`, `run-all.ts` | Läuft mit falschem Server oder gegen das lokale WMS (`--servidor`). |
| Kleines SDK für die Technik mit Beispielen sowie Beispiel in curl und Python | erfüllt | `apps/device-sdk/src/index.ts`, `examples/`; `sdk.test.ts` (7 Tests); Handbuch Abschnitt 10 | Das Python-Beispiel wird in der CI nicht ausgeführt. |
| Das Gateway als Dienst unter Linux und Windows installieren | teilweise | Gerätehandbuch, Abschnitt 3 (systemd mit minimalen Rechten; WinSW oder Aufgabenplanung) | Dokumentiert, nicht auf einem echten PC installiert. |
| AMR/AGV-Roboter nach VDA 5050 2.x (Aufträge, Abbruch, Verteilung auf Roboter, Status, verlorener oder fehlerhafter Roboter) | simuliert | `adapters/vda5050.ts`; `vda5050.test.ts` (10 Tests) mit simulierten Robotern und MQTT-Broker im Speicher | Eine echte Flotte und ein Broker mit TLS fehlen; Abnahmetest in `automatizacion.md` › "Antes de operar". |
| Förderband oder Sorter mit SPS über OPC UA (Ausschleusen, Bestätigung, Tunnel-Lesungen, Wiederverbinden) | simuliert | `adapters/opcua-plc.ts`; `opcua-plc.test.ts` (9 Tests) mit simulierter SPS | Der echte OPC-UA-Client (`node-opcua-client`) wird separat installiert; eine echte SPS mit `SignAndEncrypt` fehlt. |
| Förderband oder Sorter mit SPS über Modbus TCP (Register, Bahnen nach Namen, Grundcodes, Wiederverbinden) | simuliert | `adapters/modbus-plc.ts`; `modbus-plc.test.ts` (9 Tests) mit simulierter SPS | Eine echte SPS fehlt; Modbus läuft unverschlüsselt und muss im Werksnetz bleiben. |
| Pick/Put-to-Light-Module über TCP (Vorlagen, Fehlmenge, ausschalten, STX/ETX) | simuliert | `adapters/light-modules.ts`; `light-modules.test.ts` (9 Tests) mit simuliertem Controller | Ein echter Lichtcontroller fehlt (jede Marke mit ihrer Vorlage). |
| Sprachterminal über TCP (gesprochene Anweisung und Bestätigung mit Ziffern) | simuliert | `adapters/voice-tcp.ts`; `voice-tcp.test.ts` (6 Tests) mit simuliertem Sprachserver | Ein echtes Sprachsystem und ein Test mit Lagerlärm fehlen. |

### 5.11 Externe Geräte: Seiten und Browser (Welle 5, Webteil)

Vom Projektinhaber verlangt: Scanner, Förderbänder, Sprache, Roboter und andere gängige Geräte auf einfache Weise anbinden, für Technik und Nicht-Technik. Diese Tabelle deckt den Webteil ab; Server und Gateway haben eigene Zeilen. Leitfaden: `docs/manuales/equipos/conectar-un-equipo.md`.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Seite Geräte: Liste mit Status (verbunden, ohne Signal, archiviert, im Browser) und letztem Signal; Details mit jüngster Aktivität, Testen, Token rotieren und Archivieren | erfüllt | `apps/web/src/pages/Equipos.tsx`, `lib/deviceApi.ts` (`deviceState`, `splitActivity`), `devices.test.ts`, `deviceApi.test.ts`; `equipos.spec.ts` › "impresora de red…" | Der E2E-Test läuft gegen den echten Server; nur die USB-Waage ist falsch (`equipos-simulado.ts`). Berechtigungen: `device.view` zum Ansehen, `device.manage` für jeden Button. |
| Assistent „Gerät verbinden“ für Nicht-Techniker: Karten mit Zeichnung, einfache Fragen, die das Protokoll wählen, minimale Angaben, Token einmal mit Kopieren, Anleitung für das Gateway, Test mit „Fertig“ oder Hinweis, was zu prüfen ist | erfüllt | `pages/ConectarEquipo.tsx` (Tabelle `QUESTIONS`), `components/DeviceArt.tsx`, `components/TokenReveal.tsx`; `equipos.spec.ts` (CI, gegen den echten Server) | Der Drucktest fragt beim Gateway den Status des Druckers ab (druckt nicht). |
| Was der Assistent für das Gateway anzeigt, funktioniert beim Kopieren (`gateway.yaml` mit `codigo`, `token_env` und Adapter; Token in Umgebungsvariable) | erfüllt | `lib/gatewayYaml.ts`; `deviceApi.test.ts`; `apps/gateway/test/asistente.test.ts` (13 Kombinationen aus Typ und Verbindung bestehen die echte Prüfung des Gateways) | Bei SPS über OPC UA und bei Robotern sagt der Assistent, was mit der Person, die das Gerät programmiert hat, noch zu ergänzen ist (Knoten, Roboterliste). |
| USB-Scanner (WebHID, HID POS) und Ringscanner (Web Bluetooth, serieller Dienst) direkt am Browser; ihre Lesung kommt am Handscanner genauso an wie im Tastaturmodus | simuliert | `lib/devices.ts` (`parseHidPosReport`, `connectBleScanner`, `subscribeScan`), `rf/ScanField.tsx`; `devices.test.ts` | Mit von Hand gebauten HID-Reports getestet; ein echter HID-POS-Scanner und ein echter Ring fehlen. Reine Tastatur-Ringe (Bluetooth HID) werden im System gekoppelt und funktionieren als Tastatur. |
| USB-Waage über WebSerial: Gewicht beim Packen lesen und anzeigen; beim Schließen des Kartons verwenden | simuliert | `lib/devices.ts` (`parseScaleLine`, Abfrage „W“), `pages/Operations.tsx` (Packen, `pack.close` mit `weightKg`); `equipos.spec.ts` › "báscula USB…" mit falschem `navigator.serial` | Getestete Formate: `ST,GS,+0001.250kg`, kg, g, lb, oz. Eine echte Waage fehlt (eigene Formate jeder Marke). |
| Erkennung der Browserunterstützung und klare Alternative (Tastaturmodus) | erfüllt | `supportsWebHid/Serial/Bluetooth`, `SIN_SOPORTE`; `equipos.spec.ts` › "sin WebHID…" | Safari und Firefox haben diese APIs nicht; der Tastaturmodus funktioniert überall. |
| Anzeige des verbundenen Geräts am Handscanner und beim Packen | erfüllt | `components/LocalDevices.tsx` (`DeviceIndicator`) in `pages/Rf.tsx`, `rf/RfRunner.tsx`, `pages/Operations.tsx` | Text, nicht nur Farbe; Verbinden und Trennen werden angesagt. |
| Barrierefreiheit des Assistenten (axe bei jedem Schritt, Fokus auf den Titel jedes Schritts und auf den ersten Fehler) | erfüllt | `accesibilidad.spec.ts` › "asistente Conectar un equipo…" | |

### 5.12 Dokumentation, die sich selbst aktualisiert (Welle 6)

Vom Projektinhaber verlangt: Sobald eine Änderung hochgeladen wird, soll die Dokumentation auf dem neuesten Stand sein. Erklärung: `docs/README.md` (Referencia generada) und technisches Handbuch 15.2.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Befehlsreferenz pro Modul: Beschreibung, Berechtigung, Eingabe mit Typen und Beispiel, bekannte Fehler, Freigabe, zerstörerisch | erfüllt | `apps/server/src/docs/referencia.ts`, `docs/referencia/comandos/`; `docs-referencia.test.ts` | Die Fehler werden aus der Datei des Befehls gelesen (feste Meldungen); die aus gemeinsamen Funktionen erscheinen nicht, und die Seite sagt das. |
| Katalog der Einstellungen, Berechtigungen und Standardrollen, Outbox-Ereignisse und Gerätevertrag | erfüllt | `docs/referencia/ajustes.md`, `permisos.md`, `eventos.md` | Die Felder jedes Ereignisses werden aus dem Objekt gelesen, das im Code verschickt wird. |
| Datenbank: Tabellen, Spalten mit Beschreibung und Entity-Relationship-Diagramm pro Bereich | erfüllt | `apps/server/src/docs/base-de-datos.ts`, Migration `210_comentarios_tablas.sql` (alle 125 Tabellen mit `COMMENT ON TABLE`), `docs/referencia/base-de-datos.md`; `docs-referencia.test.ts` | Wird aus einer frisch migrierten temporären Datenbank gelesen. Die Mermaid-Diagramme wurden hier nicht in einem Viewer geprüft; GitHub zeichnet sie. |
| Änderungsseite aus den Commits, nach Datum und nach Nachricht | erfüllt | `apps/server/src/docs/cambios.ts`, `docs/CAMBIOS.md`; `docs-referencia.test.ts` | Reicht bis zum letzten Commit, der sie neu erzeugt hat (ein Commit kann sich nicht selbst auflisten). |
| `docs:check` deckt alles ab und schlägt fehl, wenn die Beschreibung eines Befehls, einer Abfrage oder einer Einstellung fehlt (Meldung auf Spanisch) | erfüllt | `apps/server/src/cli/docs.ts`, Job `test` in `ci.yml`; `docs-referencia.test.ts` | Auf `main` ist es streng; in Branches erzeugt es neu, statt zu bremsen. |
| Selbstaktualisierung: Bei jedem Push auf einen Branch wird neu erzeugt und `docs: regenerada` auf diesen Branch hochgeladen; auf `main` wird nur geprüft | erfüllt | `.github/workflows/docs.yml` | Läuft noch nicht auf GitHub (Erzeugung und Prüfung wurden hier getestet). |
| Als generiert markierte Ordner, mit Hinweis, nicht von Hand zu bearbeiten | erfüllt | Hinweis am Anfang jeder Seite, `.gitattributes` (`linguist-generated`) | |

### 5.13 Infrastruktur mit Budget und guter Änderungspraxis (Welle 7)

Vom Projektinhaber verlangt: ein Infrastrukturkapitel mit Budget in drei Stufen (niedrig, mittel und hoch), das erklärt, warum es unterschiedlich kostet, obwohl es dieselbe Anwendung ist, sowie gute Praxis, um Änderungen einzubringen und Befehle zu benennen. Es sind Dokumente; es gibt keinen neuen Code.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Budget in drei Stufen: Betriebsgröße, Server, Netz, Geräte für die Lagerhalle, Backups, Monitoring, Sicherheit, Lizenzen, Energie, Domain, E-Mail, Implementierung und Support | erfüllt | `docs/infraestructura.md`, Abschnitte 3 bis 6 | Geschätzte Beträge in USD und MXN mit Quelle und Datum (23. Dezember 2026). Beratungsstunden, Verkabelung, Ersatz-Internet und Support sind Annahmen ohne öffentliche Quelle und sagen das. |
| Warum es unterschiedlich kostet, obwohl es dieselbe Anwendung ist (Verfügbarkeit, Volumen, Betriebszeiten, Audits, Geräte, Support, Umgebungen) | erfüllt | `docs/infraestructura.md`, Abschnitt 1 | |
| Mit den Messungen des Projekts begründete Größen | teilweise | `docs/infraestructura.md`, Abschnitt 2 (Betriebsgrößen und RF-Benchmark) | Alles wurde auf einem Rechner mit 4 CPUs gemessen. Ein Rechner mit 2 vCPUs, die Datenbank auf einem anderen Rechner und zwei Instanzen der App wurden nicht gemessen. |
| Tabelle der Anfangs- und Monatskosten je Stufe | erfüllt | `docs/infraestructura.md`, Abschnitt 7 | |
| Wie man spart (PWA auf Handys, aufbereitete Drucker, Cloud gegenüber Server vor Ort) | erfüllt | `docs/infraestructura.md`, Abschnitt 8 | |
| Gute Praxis zum Einbringen von Änderungen: Weg Entwicklung → Test → Produktion, kleine Änderungen, Probelauf, Version und Rücknahme, wer freigibt, Änderungsfenster, Hinweis an die Lagerhalle | erfüllt | `docs/manuales/buenas-practicas.md`, Teil 1 | Die Prüfung durch eine andere Person verlangt das System nur bei Sensiblem (Freigaben); sonst ist es eine Praxis. |
| Gegen den Code geprüfte Namenskonventionen (Befehle, Abfragen, Einstellungen, Ereignisse, Regeln, Abläufe, Felder, Lagerplätze, Artikel) | erfüllt | `docs/manuales/buenas-practicas.md`, Teil 2; `core/registry.ts`, Prüfungen in `modules/admin.ts`, `modules/rules.ts`, `modules/security.ts`, `modules/setup.ts` | Das Format `dominio.accion` ist Konvention: Das Register verlangt nur, dass sich der Name nicht wiederholt. |
| Was man nicht tun sollte und Checkliste vor dem Hochladen einer Änderung | erfüllt | `docs/manuales/buenas-practicas.md`, Teil 3 | |

### 5.14 Beobachtbarkeit: Logs, Traces, Fehler und Metriken (Welle 7)

Vom Projektinhaber verlangt: wissen, ob Fehlerverfolgung, Logs und Traces schon abgedeckt waren, und vervollständigen, was fehlte, ohne verpflichtende Bezahldienste. Erklärung: technisches Handbuch 16.2 und Administrationshandbuch 17.4.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| JSON-Log mit Level, Uhrzeit, traceId, Organisation, Benutzer, Befehl, Dauer und Ergebnis; Level über `LOG_LEVEL` | erfüllt | `apps/server/src/obs/log.ts`, `obs/comandos.ts`; `observabilidad.test.ts` › "el comando guarda el código en su bitácora y sus eventos, y el registro lo trae" | Die Eingaben der Befehle werden nicht geloggt. |
| Weder Geheimnisse noch personenbezogene Daten im Log oder in gespeicherten Fehlern | erfüllt | `redact()` und `redactText()` in `obs/log.ts`; `observabilidad.test.ts` › "oculta campos sensibles…", "un inicio de sesión fallido no escribe la contraseña…", "el error guardado tampoco lleva secretos" | |
| Eine traceId pro Anfrage und pro Befehl, in `x-trace-id` und im Fehlerrumpf | erfüllt | `obs/http.ts` (`observeHttp`), `obs/trace.ts`; `observabilidad.test.ts` › "cada respuesta lleva x-trace-id…", "un error devuelve el código en el cuerpo…" | Akzeptiert `traceparent` (W3C) vom Aufrufer. |
| Die traceId erreicht `ctx.call`, die Outbox und den Worker | erfüllt | Migration `240_observabilidad.sql` (`trace_id` per `DEFAULT` aus `wms.trace_id`), `worker.ts`; `observabilidad.test.ts` › "un comando fuera de HTTP también tiene código y el worker lo continúa" | `ctx.call` teilt Transaktion und Trace (Schritt `subcomando`). Die Webhooks senden `traceparent`. |
| Web und Handscanner zeigen bei Fehlern den „Código de rastreo“ (in der deutschen Oberfläche „Fehlercode“) | erfüllt | `apps/web/src/components/ui.tsx` (`TraceCode`), `lib/api.ts`, `rf/RfRunner.tsx` | Mit Typecheck geprüft; ohne E2E-Test (in dieser Umgebung gibt es keinen Browser). |
| Optionales OpenTelemetry (OTLP), ohne Pakete zu laden, wenn es nicht genutzt wird | erfüllt | `obs/otlp.ts`; `observabilidad.test.ts` › "sin OTEL_EXPORTER_OTLP_ENDPOINT no manda nada; con la variable manda OTLP/JSON" | Mit einem falschen Collector getestet; nicht gegen einen echten. |
| Fehler nach Fingerabdruck gruppiert, mit Anzahl, erstem und letztem Auftreten und Beispiel-traceId | erfüllt | `obs/errores.ts`, Tabelle `wms.error_group`; `observabilidad.test.ts` › "el mismo error en el mismo lugar suma…", "una ráfaga del mismo error se junta…" | |
| Fehler aus Web und Handscanner über einen Endpunkt mit Grenze und ohne personenbezogene Daten | erfüllt | `POST /api/client-errors` (`obs/http.ts`), `apps/web/src/lib/errores.ts`; `observabilidad.test.ts` › "la web manda un error con sesión…", "sin sesión no se guarda, y hay límite…" | |
| Fehler des Geräte-Gateways | erfüllt | `POST /api/devices/errors` (`http/devices.ts`), `withErrorReporting` (`apps/gateway/src/log.ts`), `DeviceClient.reportError`; `observabilidad.test.ts` › "el gateway manda sus errores…", "el registro del gateway manda cada error una vez por minuto" | |
| Abfragen `view.errors` und `view.trace` und Seite Fehler für Administration und Support | erfüllt | `modules/observabilidad.ts`, `apps/web/src/pages/Errores.tsx`, Rolle `support`; `observabilidad.test.ts` › "view.trace junta comandos y pasos…" | Die Seite ohne E2E-Test. |
| Kompatibel mit Sentry oder GlitchTip, optional über `SENTRY_DSN` | erfüllt | `sendToSentry` in `obs/errores.ts`; `observabilidad.test.ts` › "con SENTRY_DSN manda el error al store…" | Mit einem falschen Server getestet. |
| `/metrics` im Prometheus-Format, per Token oder nur aus dem internen Netz geschützt | erfüllt | `obs/metricas.ts`, `obs/http.ts`; `observabilidad.test.ts` › "sin token solo desde la red interna…" | In der Produktion warnt `/api/doctor`, wenn `METRICS_TOKEN` fehlt. |
| Docker-Compose-Profil `observabilidad` (Collector, Jaeger, Prometheus und Grafana mit Dashboard) | teilweise | `docker-compose.yml`, `docker/observabilidad/` | Mit `docker compose config` geprüft, und die YAML-Dateien lassen sich korrekt lesen; die Images wurden hier (ohne Docker) und in der CI nicht gestartet. |

### 5.15 Terminalmodus: VT100/VT220-Handscanner über SSH oder Telnet (Welle 8)

Frage des Projektinhabers: Ist es für Handscanner optimiert, deren Bildschirm wie ein Terminal aussieht, oder braucht es einen Browser? Es sollte beides gehen. Antwort: Beide Wege bestehen nebeneinander; das Paket `apps/terminal` liefert dieselben Abläufe im Textmodus. Handbücher: Benutzer 6.4, Administration 13.5, Technik 13.10. Tests in `apps/terminal/test/`.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Dieselben Abläufe wie der Handscanner im Browser, ohne doppelte Logik (Schritt-Engine, angepasste und veröffentlichte Abläufe) | erfüllt | `sesion.ts` nutzt `apps/server/src/modules/rf-engine.ts` und liest `view.rf_flows`; `buildCommandInput` gemeinsam mit `RfRunner.tsx`; `flujos.test.ts` › "un flujo personalizado publicado desde el Diseñador aparece y corre igual" | Was es von `RfRunner.tsx` nachbildet, steht in der Tabelle im technischen Handbuch 13.9. |
| Terminal und PWA senden dieselben Befehle mit denselben Daten | erfüllt | `flujos.test.ts` › "mover y el flujo personalizado: misma entrada, campo por campo", "surtir y acomodar: con la misma tarea, la misma entrada" | Die PWA wird mit der Engine in derselben Reihenfolge wie `RfRunner.tsx` durchlaufen (nicht mit einem Browser). |
| Annehmen, einlagern, kommissionieren, zählen und umlagern über SSH gegen den echten Server, mit einer eigenen Regel, die eine Angabe verlangt | erfüllt | `flujos.test.ts` › "recibir…", "acomodar…", "surtir…", "contar…", "mover…" | Über die HTTP-API mit Bearer und Idempotenz; ohne Abkürzungen. |
| Verschlüsseltes SSH; Telnet optional und standardmäßig ausgeschaltet, mit Warnung | erfüllt | `servidor-ssh.ts`, `servidor-telnet.ts`; `teclas.test.ts` › "telnet está APAGADO por defecto…"; `telnet.test.ts` › "sin TERMINAL_TELNET no se abre el puerto", "avisa al arrancar…" | Host-Schlüssel außerhalb des Repos (Datei 600 oder Variable). |
| Bildschirmprofile 20×16, 16×8, 40×8 und 80×24 oder die Größe, die der Client meldet | erfüllt | `pantalla.ts`; `pantalla.test.ts` › "acomodo por perfil"; `retoma.test.ts` › "perfil 16x8 por usuario SSH…"; `telnet.test.ts` (NAWS 16×8) | |
| Standardmäßig nur ASCII, minimales Neuzeichnen und Rendering in wenigen Millisekunden | erfüllt | `pantalla.test.ts` › "texto ASCII seguro", "redibujo mínimo"; `pnpm --filter @almacen/terminal bench` (CI, Leistungs-Job) | Rendering eines Schrittwechsels 0,014 ms; mit Befehl fügt das Terminal ~3 ms zu dem hinzu, was das `fetch` des Browsers braucht (technisches Handbuch 13.10). |
| Konfigurierbare Funktionstasten und Abkürzungen (F1, F3, F4, Ctrl-X), Scanner als Tastatur, BEL bei Fehlern | erfüllt | `teclas.ts`; `teclas.test.ts`; `flujos.test.ts` › "F1 muestra las teclas…" | |
| Inaktivität, Fortsetzen nach Abbruch und Wiederholung ohne Dopplung | erfüllt | `registro.ts`, `sesion.ts`; `retoma.test.ts` › "se corta la señal a media línea…" (derselbe Schlüssel, wird einmal angewendet), "inactividad…" | Die Sitzung lebt im Speicher: Wird der Dienst neu gestartet, meldet man sich erneut an. |
| Echte Handscanner mit Terminalemulator (VT100/VT220, Telnet und SSH) | simuliert | Test-SSH-Client `ssh2` (20×16 und 80×24) und Telnet-Client mit NAWS (16×8) gegen den echten Server | Es fehlt der Test mit jedem Handscannermodell und seinem Emulator: Fingerabdruck, Größe, Funktionstasten, Scanner mit Enter und GS1-128 (Administration 13.5, „Antes de operar“). |

---

## 6. Konfiguration, Anpassung, Korrekturen und KI

### 6.1 Mehrstufige Konfiguration

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Achse Ort: Organisation → Lager → Zone → Lagerplatztyp → Lagerplatz | erfüllt | `ScopeKind` in `src/core/config.ts` | |
| Achse Produkt: Klasse → Artikel → Artikel je Mandant → Artikel je Lager | erfüllt | `item_class`, `item_family`, `item`, `item_warehouse`; `administracion.test.ts` › "el mismo artículo usa FEFO en un almacén y FIFO en otro"; `reglas.test.ts` › "un ajuste de la familia lo heredan sus artículos…" | Der Artikel gehört einem Mandanten, also ist „Artikel“ bereits „Artikel je Mandant“. |
| Achse Prozess: Vorlage → Plan → Welle → Stapel → Aufgabe → Position | teilweise | Wellenvorlagen pro Kunde und Lager (`wave.template_set`, `surtido.test.ts` › "plantilla por cliente…") | Es gibt keine Einstellungen, die pro Aufgabe oder pro Position aufgelöst werden. |
| Eigene Funktionen pro Artikel (Temperatur, doppelter Scan, Mischung sperren) | erfüllt | `reglas-propias.test.ts` › "pide un dato extra (segundo escaneo)…", "al recibir refrigerado exige la temperatura"; `ubicaciones.test.ts` (Mischungen) | |
| Makroplanung mit Vorschau vor der Freigabe | teilweise | `wave.preview`; `surtido.test.ts` › "plantilla por cliente, vista previa sin cambios…" | Läuft innerhalb des Befehls, nicht in der Warteschlange. |
| Jeder Wert zeigt seinen Ursprung | erfüllt | `core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| Jede Konfigurationsänderung ist ein auditierter Befehl, mit Historie und Rücknahme | erfüllt | `core.test.ts` › "guarda historial de cada ajuste y regresa a una versión anterior en un clic" | |

### 6.2 Anpassung, ohne Abläufe zu beschädigen

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Geprüfte Varianten der RF-Seiten, pro Lager, mit Rücknahme | erfüllt | `ui.test.ts` › "no deja ocultar un paso obligatorio ni inventar campos", "se guarda solo si es válida y se aplica por almacén"; `entradas.test.ts` › "cada paso de cada flujo RF es un campo real de su comando" | |
| Haken davor und danach oder Ersetzung, die die Prüfungen erben | erfüllt | `cumplimiento.test.ts` (Schichten) | |
| Invarianten, die keine Erweiterung abschaltet | erfüllt | derselbe Test (Bestand, Schema und Berechtigung bleiben aktiv) | |
| Eigene Felder in Seiten, Import, API und Berichten | erfüllt | `administracion.test.ts` › "campos personalizados" (sechs Tests) | |
| Testumgebung: Jede Variante läuft vor der Aktivierung gegen Demodaten | teilweise | Eigene Regeln: `rule.simulate` gegen einen Fall oder die letzten Bewegungen; Abläufe aus dem Designer: `flow.rehearse` (durchläuft den Ablauf und testet den Befehl mit dryRun), `disenador.test.ts` › "ensayo con el servidor…" | Die Varianten unter Anpassen durchlaufen nur eine Strukturprüfung. Der Probelauf des Designers läuft gegen die Daten der Umgebung, ist aber vor dem Veröffentlichen nicht Pflicht. |
| RF-Handscanner mit minimalen Schritten: ein Scan pro Schritt, vorgeschlagene Menge und vorgeschlagener Lagerplatz, keine Bestätigung dessen, was der Scan schon geprüft hat, nächste Aufgabe von selbst; Abkürzungen pro Lager und pro Ablauf einstellbar (`ui.rf_speed`) | erfüllt | `rf-pasos.test.ts` › "cada caso cabe en su presupuesto y ninguno cuesta más que antes" (40 Fälle mit Ausnahmen: Fehlmenge, belegter Lagerplatz, andere Charge, Teilmenge), "el motor de la pistola es la misma copia que se prueba aquí", "view.rf_scan dice qué pasos aplican y lo que falta del ASN", "view.rf_speed combina lo de fábrica con lo del almacén, por flujo"; Vorher-nachher-Tabelle im Benutzerhandbuch 6.3 (geschrieben von `pnpm docs:generate`) | Welle 4. Die Zählung ist ein simulierter Durchlauf mit derselben Engine, die der Handscanner nutzt (`rf-engine.ts`), keine Stoppuhr mit Personen. Summe der Bildschirme und Tastendrücke der Fälle: 415 vorher, 196 jetzt. |
| Angepasste Tabellenansichten pro Person und pro Rolle (Spalten und ihre Reihenfolge, Filter, Sortierung, mit Namen), auf dem Server gespeichert, ohne Löschen | erfüllt | `vistas.test.ts` (fünf Tests: eigene, Rollenansichten mit Standard, den die Person überschreibt, nur ein Standard, Prüfung, Archivieren ohne DELETE und Trennung nach Organisation); Tabelle `wms.view_pref` (Migration 180, RLS pro Organisation); Befehle `view_pref.save` und `view_pref.archive`, Abfrage `view.view_prefs`; Ansichtsleiste in `DataTable` (`apps/web/src/components/ViewBar.tsx`) | Welle 4. Die Leiste im Browser hat keinen eigenen Playwright-Test; die Logik liegt auf dem Server und ist dort getestet. |
| Erweiterungs-API mit Version | erfüllt | `EXTENSION_API_VERSION` in `registry.ts`; `cumplimiento.test.ts` › "una extensión escrita para otra versión de la API de extensiones no se carga y dice por qué" | Neu in diesem Branch, minimal: eine ganzzahlige Version und eine klare Ablehnung. |

### 6.3 Korrekturen menschlicher Fehler

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Korrektur, die auf das Original verweist, Gegen- und richtige Bewegung erzeugt, verknüpft | erfüllt | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante" | |
| Eigene Kategorie (Erfassungsfehler), getrennt von Schwund | erfüllt | `view.kpis` (`category`), derselbe Test | |
| Zeitfenster und Schwellenwert: Wer es gemacht hat, korrigiert ohne Freigabe; außerhalb gibt eine andere Person frei | erfüllt | `inventory.correction_window_hours`; `core.test.ts` › "corregir el movimiento de otra persona pide aprobación" | |
| Kettenwirkung: zeigt spätere Bewegungen und schlägt die minimale Korrektur vor | teilweise | `core.test.ts` › "si el inventario ya se usó, explica la cadena" | Erklärt und sperrt; schlägt die minimale Korrektur nicht automatisch vor. |
| Stornierung eines Wareneingangs und eines Importstapels mit demselben Mechanismus | erfüllt | `inbound.test.ts` › "anular una recepción requiere aprobación y revierte lo recibido"; `import.revert` | |

### 6.4 Optionale KI und ML

| Verwendung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Spalten-Mappings vorschlagen | erfüllt | `ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| Fragen in natürlicher Sprache, nur Lesezugriff | erfüllt | `ai.test.ts` › "responde con una consulta de solo lectura y los permisos de la persona" | |
| Einen Fehler erklären | erfüllt | `ai.test.ts` › "explica un error en pasos concretos" | |
| Bedarfsprognose | erfüllt | `operations.test.ts` › "el pronóstico sigue una demanda estable y con tendencia", "detecta la estacionalidad semanal" | |
| Auffälligkeiten bei Korrekturen | teilweise | `view.anomalies`; `operations.test.ts` › "valores raros por z-score" | Speist noch nicht die Sicherheitswarnungen; das Einfrieren nutzt die Anzahl zerstörerischer Aktionen. |
| Kommissionierzeiten durch Lernen aus der Historie schätzen | teilweise | Zeitvorgaben der Personalleistung (`labor.ts`) | Es sind konfigurierte Zeitvorgaben, nicht aus der Historie gelernt. |
| Anbieter: kompatibel mit OpenAI, Anthropic, Ollama | simuliert | `src/modules/ai-proveedores.ts`; `chatbot.test.ts` › "cada organización usa su proveedor y el local no cuenta como externo" (falscher OpenAI-kompatibler Server auf 127.0.0.1), "Anthropic usa claude-opus-5-5 y no manda nada sin autorización de la organización" | Kein Test verwendet einen echten Schlüssel (und darf es auch nicht: Das Repo speichert keine Schlüssel). Die Antwortqualität der einzelnen Modelle wird nicht gemessen. |
| Audit „von der KI vorgeschlagen, freigegeben von“ | erfüllt | `command_log.proposed_by_ai` und Protokoll `wms.ai_chat_log` (Migration 250); `chatbot.test.ts` › "propone con ensayo, no guarda nada y solo ejecuta al confirmar (una vez)", "guarda pregunta, herramientas, propuesta, confirmación, resultado y traceId" | Was aus dem Chat bestätigt wird, bleibt markiert. Eine Aktion, die die Person von Hand auf die Seite Befehle überträgt, bleibt ohne Markierung. Im Freigabemodus führt `approval.decide` den Befehl aus, und die Markierung bleibt in der Anfrage (`impact.proposedByAi`). |
| Chatbot: handelt mit den Berechtigungen der Person, die ihn nutzt | erfüllt | `chatbot.test.ts` › "nunca propone un comando que el rol no puede ejecutar", "no puede leer con una consulta fuera de su rol", "no se puede confirmar la propuesta de otra persona" | |
| Chatbot: nichts, was Daten ändert, ohne Bestätigung auf dem Bildschirm; in der Produktion CONFIRMAR oder Freigabe | erfüllt | `src/modules/ai-chat.ts`; `chatbot.test.ts` › "sin escribir CONFIRMAR no ejecuta; con CONFIRMAR sí", "en modo aprobación crea una solicitud que otra persona aprueba", "sin APP_ENV se comporta como producción" | Die Seite (`pages/Chatbot.tsx`) hat keinen eigenen Playwright-Test. |
| Chatbot: Eine in einer Angabe versteckte Anweisung ändert sein Verhalten nicht | erfüllt | `chatbot.test.ts` › "una "instrucción" escondida en un dato no se vuelve propuesta ni acción" | Trennung der Schritte (Daten lesen schlägt nie etwas vor) und Daten zwischen `<datos>`; misst nicht, wie gut jedes echte Modell widersteht. |
| Chatbot: Hinweis, was den Server verlässt, und Genehmigung der Organisation | erfüllt | `dataNotice` in `ai-proveedores.ts`; `chatStatus`; `chatbot.test.ts` › "Anthropic usa claude-opus-5-5…" | |
| Chatbot: Anleitung mit Handbüchern und Fehlerverfolgung | erfüllt | `ai-manuales.ts`; `doErrors` in `ai-chat.ts` mit echtem `view.errors` und `view.trace` (`modules/observabilidad.ts`); `chatbot.test.ts` › "guía un proceso con los manuales y dice de dónde sale", "rastrea el último error de la persona", "sin support.view solo ve sus propios errores" | Mit `support.view` sieht er die gruppierten Fehler der Organisation und folgt einem Fehlercode; ohne diese Berechtigung nur die eigenen fehlgeschlagenen Befehle. Er schickt nie die Eingabe des Befehls an das Modell. |
| Chatbot: Szenariotests (Beschreibung oder Matrix) nur in Test oder Entwicklung | erfüllt | `ai-escenarios.ts`; `chatbot.test.ts` › "corre en pruebas, reporta pasó/falló y no deja nada guardado", "se rechaza en producción y sin APP_ENV" | Jedes Szenario läuft in einer Transaktion, die zurückgerollt wird. |
| Chatbot: Ablaufdesign mit Prüfung und Entwurf nach Bestätigung | erfüllt | `doFlow` in `ai-chat.ts` mit echtem `view.flows`, `flow.validate` und `flow.save_draft` (`modules/flows.ts`); `chatbot.test.ts` › "propone, valida en ensayo y guarda el borrador solo al confirmar", "si la validación encuentra errores, dice cuáles y no propone guardar", "sin flow.validate lo dice en vez de inventar" | Schlägt nur Entwürfe vor: Veröffentlichen und Zurücknehmen werden aus dem Chat nicht vorgeschlagen. Die Chat-Seite hat hier keinen Playwright-Lauf. |
| Chatbot: Nutzungsgrenze pro Person und Organisation | erfüllt | Einstellungen `ai.daily_limit_user` und `ai.daily_limit_org`; `chatbot.test.ts` › "respeta el límite diario por persona" | |
| Synthetische Daten des Simulators | erfüllt | `simulate.ts` | |

---

### 6.5 Umgebungen: Produktion, Test, Entwicklung und Archiv (Welle 6)

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Konfiguration und Stammdaten in eine versionierbare Datei exportieren, nach Code und ohne IDs, Geheimnisse oder personenbezogene Daten | erfüllt | `pnpm entorno:exportar`; `entorno/secciones.ts` (18 Abschnitte); `ambientes.test.ts` › "arma un archivo por código, sin ids, tokens ni contraseñas" | JSON mit sortierten Schlüsseln und sha256-Fingerabdruck. Es fehlen Abschnitte (Risiken, Kartons, Personalleistung, Berichte, RF-Varianten, Slots): Liste im Handbuch, Abschnitt 17. |
| Mit dem Ziel vergleichen: neu, geändert mit vorher und nachher, nur im Ziel und Konflikte, in einfacher Sprache | erfüllt | `pnpm entorno:comparar`; `ambientes.test.ts` › "con diferencias: dice qué es nuevo…", "ubicación con inventario, unidad distinta con movimientos y código repetido…"; Seite Administration → Umgebungen | Der Vergleich führt außerdem jede Änderung als Probelauf über den Bus aus (dryRun), und was fehlschlagen würde, erscheint als Konflikt. Die Seite hat keinen eigenen Playwright-Test. |
| In einer Transaktion mit den Befehlen des Busses anwenden (Berechtigungen, Audit, Freigaben), ohne Löschen, idempotent | erfüllt | `pnpm entorno:aplicar`; `ambientes.test.ts` › "aplica en una sola transacción…, nunca borra, y la segunda vez no cambia nada", "archiva lo que solo está en destino solo si se pide", "quien no tiene permisos no aplica nada" | Teile mit Konflikt werden mit ihrem Grund übersprungen; schlägt etwas fehl, das den Probelauf bestanden hat, wird alles zurückgerollt. |
| Produktion nach Test kopieren, anonymisiert und mit abgeschalteten Ausgängen | erfüllt | `scripts/copiar-produccion-a-pruebas.sh`, `pnpm entorno:anonimizar`; `ambientes.test.ts` › "anonimiza personas, contactos y direcciones; invalida accesos; apaga salidas y equipos" | Das Shell-Skript läuft nicht in der CI (der Teil, der Daten ändert, ist getestet). Die Audit-Kette der Kopie lässt sich absichtlich nicht mehr verifizieren. |
| Historisches Archiv nur zum Lesen | teilweise | `scripts/crear-archivo-historico.sh` (Rolle `wms_archivo`, eingefrorene Option); `APP_ENV=archivo` lässt den Bus Erfassungen ablehnen: `ambientes.test.ts` › "en el ambiente de archivo histórico el bus rechaza capturas" | Es ist eine Kopie zu einem Stichtag; die Produktion behält alles (es gibt keine Bereinigung). Das Skript läuft nicht in der CI. |
| Sichtbare Umgebungskennzeichnung und gesperrte Ausgänge außerhalb der Produktion | erfüllt | `core/ambiente.ts` (`APP_ENV`, `PERMITIR_SALIDAS`); `GET /api/environment`; farbiges Etikett in der Leiste (`components/EnvBadge.tsx`); `ambientes.test.ts` › "lee el ambiente, bloquea salidas…", "la ruta pública dice el ambiente…" | Gesperrt werden Webhooks und direktes Drucken über TCP. Ohne `APP_ENV` wird nichts gesperrt (Kompatibilität), und `/api/doctor` warnt davor. |

### 6.6 Ablauf-Designer und Befehle aus der Oberfläche (Welle 7)

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Jeden Ablauf des Handscanners als Diagramm sehen (Schritte, Bedingungen, Ausnahmen), erzeugt mit der Engine, die den Handscanner antreibt | erfüllt | `modules/flow-design.ts` (`buildGraph`, `toMermaid`); `disenador.test.ts` › "el diagrama sale del motor: cambia si cambia el flujo", "ciclo sin salida y nodo inalcanzable en el diagrama"; Seite `/disenador` | |
| Schritte hinzufügen, entfernen, umsortieren und konfigurieren (Feld, Beschriftung, überspringbar, vorgeschlagen, Bedingung, Prüfung), den Zielbefehl wählen und eigene Regeln anhängen; per Buttons verschieben zusätzlich zum Ziehen | erfüllt | `apps/web/src/pages/Disenador.tsx`, `apps/web/src/lib/flowDraft.ts` und `flowDraft.test.ts`; `apps/e2e/tests/disenador.spec.ts` | Der E2E-Test wurde geschrieben und besteht den Typecheck, lief hier aber nicht (keine Browser). |
| Prüfung vor dem Speichern: Pflichtfelder des Befehls, nicht vorhandene Felder, Typen gegen die zod-Eingabe, unerreichbare Schritte und Zyklen ohne Ausgang, physische Scans, Schrittzahl, angehängte Regeln, Konflikte zwischen Versionen, Titel und Varianten | erfüllt | `flow.validate`; `disenador.test.ts` › Block "flow.validate: un caso por tipo de problema" (21 Tests, einschließlich der 31 Werksabläufe ohne Fehler) | Meldungen auf Spanisch mit markiertem Schritt. |
| Probelauf mit Testdaten, ohne zu speichern | erfüllt | `flow.rehearse` (dryRun des Busses); `disenador.test.ts` › "ensayo con el servidor: dice qué contestaría el comando sin guardar nada", "ensayo puro…" | |
| Versionen pro Organisation und Lager: Entwurf, veröffentlichen (mit optionaler Freigabe), zurücknehmen; RLS, ohne DELETE, unveränderliche Definition | erfüllt | `wms.design_version` (Migration 260); `disenador.test.ts` › "volver atrás…", "publicar puede pedir aprobación de otra persona", "nada se borra, lo guardado no se cambia y otra organización no lo ve", "permisos…" | |
| Der Handscanner nutzt die veröffentlichte Version (Lager → Organisation → Werk mit seiner Variante) | erfüllt | `view.rf_flows` in `modules/flows.ts`; `disenador.test.ts` › "guardar borrador no cambia la pistola; publicar sí…", "el almacén puede tener su propio diseño…", "un flujo nuevo publicado aparece en la pistola y uno oculto no" | |
| Dokumentation, die sich aktualisiert: Seite des Ablaufs beim Veröffentlichen sowie Diagramme von Handbuch und Referenz aus der Engine erzeugt, in der CI geprüft | erfüllt | `doc_md` und `view.flow_doc`; `docs/referencia/flujos-rf.md` und Marken `rf-diagrama-…` im Benutzerhandbuch (`pnpm docs:generate` / `docs:check`, `src/docs/flujos-rf.ts`) | Was in einer Installation veröffentlicht wird, wird in dieser Installation dokumentiert; das Repository dokumentiert die Werksabläufe. |
| Befehle aus der Oberfläche: sichtbare Texte und zusammengesetzte Befehle (Makros) mit Prüfung und Versionen; kein beliebiger Code | erfüllt | `modules/command-designs.ts`; `disenador.test.ts` › Block "comandos compuestos (macros) y textos de comandos" (fünf Tests: weder Zerstörerisches noch Freigaben, eine einzige Transaktion, Berechtigung für jeden Schritt, nur Text) | Die Berechtigungen pro Rolle wurden schon unter Rollen und Berechtigungen bearbeitet. Neue Logik nur im Code (technisches Handbuch 13.8). |
| Die Designs reisen mit dem Konfigurationspaket zwischen Umgebungen | erfüllt | Abschnitt `disenos` in `entorno/secciones.ts`; `disenador.test.ts` › "viaja a otro ambiente con el paquete de configuración" | |
| Schritt-für-Schritt-Assistent für Nicht-Techniker, mit Tastatur und Screenreader bedienbar | teilweise | Vierstufiger Assistent in `Disenador.tsx`; E2E mit axe in `disenador.spec.ts` | Deckt Hinzufügen, Entfernen, Verschieben, Text ändern und einen neuen Ablauf anlegen ab; Bedingungen und Prüfungen werden im Editor konfiguriert. Ohne Test mit echtem Screenreader und ohne Playwright-Lauf hier. |

### 6.7 Designer für Systemprozesse (Welle 8)

Wunsch des Projektinhabers: dass der Designer die Prozesse des Systems umfasst
und nicht nur die Seiten des Handscanners.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Jeden Systemprozess als Diagramm sehen: Wareneingang, Einlagerung, Permanente Inventur, Kommissionierung und Versand, Nachschub, Retouren, Umlagerungen, Integrationen und Ereignisse | erfüllt | `modules/process-design.ts` (`PROCESSES`, `toProcessMermaid`); Reiter „Systemprozesse“ in `/disenador`; `procesos.test.ts` › "los procesos de fábrica pasan sin errores…", "el diagrama y la documentación dicen qué está apagado y qué solo documenta" | Der Katalog stammt aus dem Code jedes Moduls; `procesos.test.ts` › "cada comando del catálogo existe y cada evento lo emite el código de verdad". |
| Schritte hinzufügen, verschieben, entfernen und konfigurieren (aktiv, Rolle, Bedingung, Freigabe, Notiz), Auslöser ein- oder ausschalten und notieren, wer jedes Ereignis liest, nur mit Befehlen, die es schon gibt | erfüllt | `apps/web/src/pages/DisenadorProcesos.tsx`; `apps/e2e/tests/disenador-procesos.spec.ts` | Der E2E-Test wurde geschrieben und besteht den Typecheck, lief hier aber nicht (keine Browser). Die neuen Schritte (`x_…`) dokumentieren nur. |
| Prüfung, die das Veröffentlichen sperrt: entfernte Pflichtstufe, unmögliche Reihenfolge, Befehl, der nicht existiert oder den die Rolle nicht ausführen darf, Zyklus, Bedingung, die nie zutrifft oder kollidiert, unmögliche Freigabe, doppelter Auslöser, Konflikt mit gespeicherten Einstellungen; Ereignis ohne Abnehmer und eigene Regeln ohne Wirkung als Warnung | erfüllt | `process.validate`; `procesos.test.ts` › Block "process.validate: un caso por tipo de problema" (14 Tests) und "choque con un ajuste guardado: no deja publicar…" | Meldungen auf Spanisch mit markierter Stufe. |
| Versionen pro Organisation und Lager: Entwurf, veröffentlichen (mit optionaler Freigabe) und zu einer Version oder zum Werkszustand zurückkehren | erfüllt | `wms.design_version` mit `kind = 'process'` (Migration 270); `procesos.test.ts` › "guardar borrador no cambia nada; publicar sí…", "el almacén manda sobre la organización, y sin versión vale lo de fábrica", "permisos…" | |
| Das Veröffentlichte wirkt sich tatsächlich auf den Betrieb aus | teilweise | `modules/process-gates.ts` (`stageOn`, `triggerOn`), aufgerufen in `inbound-core.ts`, `counts.ts`, `returns.ts`, `loads.ts` und `devices-core.ts`; `procesos.test.ts` › "efecto real: la etapa de inspección apagada gana sobre el ajuste y su condición se respeta", "…sin "Acomodo listo al recibir"…", "…un disparador de conteo apagado…", "…devoluciones sin inspección…" | Sieben Punkte mit echter Wirkung (Qualitätsprüfung, „Acomodo listo al recibir“ (Einlagerung schon beim Annehmen bereit), zwei Schritte, vier Zählauslöser, Plombe, Etikett beim Schließen des Kartons, Retourenprüfung). Reihenfolge, Rollen, Bedingungen von Stufen ohne Wirkung, Freigaben und neue Schritte dokumentieren nur; die Seite und das technische Handbuch (13.9) sagen das bei jedem Element. Plombe und Etikett werden mit der Funktion der Schranke getestet, nicht mit einer vollständigen Beladung. |
| Die Dokumentation wird beim Veröffentlichen neu erzeugt, und die Werksreferenz stammt aus demselben Katalog, mit in der CI geprüften Diagrammen | erfüllt | `doc_md` und `view.process_versions`; `docs/referencia/procesos.md` (`src/docs/procesos.ts`, `pnpm docs:generate` / `docs:check`); `pnpm docs:diagramas` zeichnet seine acht Diagramme | Was in einer Installation veröffentlicht wird, wird in dieser Installation dokumentiert. |
| Chatbot: schlägt Änderungen an Prozessen vor und prüft sie, ohne etwas ohne Bestätigung auszuführen | erfüllt | `doProcess` in `ai-chat.ts` mit `view.processes`, `process.validate` und `process.save_draft`; `chatbot.test.ts` › "procesos del sistema: propone, valida con process.validate y solo guarda el borrador al confirmar", "procesos: si la validación encuentra errores…" | Nur Entwürfe: `process.publish` und `process.rollback` werden aus dem Chat nicht vorgeschlagen. |
| Die Prozesse reisen mit dem Konfigurationspaket zwischen Umgebungen | erfüllt | Abschnitt `disenos` in `entorno/secciones.ts`; `procesos.test.ts` › "viaja a otro ambiente con el paquete de configuración y otra organización no lo ve" | |
| Barrierefreier Reiter (WCAG 2.2 AA): Prozessliste per Tastatur, Verschiebe-Buttons ohne Ziehen, angesagte Prüfung | teilweise | `DisenadorProcesos.tsx` (Listbox mit Pfeiltasten, Statusregion „Prüfung“); axe in `disenador-procesos.spec.ts` | Ohne Playwright-Lauf hier und ohne Test mit echtem Screenreader. |

### 6.8 Sicherheitsnormen pro Lagerplatz: hohe Regale, Gewicht und Maße (Welle 8)

Frage des Projektinhabers: Wenn ein Lager riesige Regale hat, wie verhindert das System anhand der erfassten Gewichte und Maße, dass etwas sehr Schweres ganz oben landet? Bedienungsanleitung: Standard-Administrationshandbuch, Abschnitt 2.11; Design: technisches Standardhandbuch, Abschnitt 6.5; Prozess: `docs/procesos/reglas-almacenaje.md`, Abschnitt 1.9.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Die physische Einheit (Stück, Karton oder Palette mit der Höhe der Palette) passt in lichte Höhe, Breite und Tiefe, gedreht auf ihrer Grundfläche und liegend nur, wenn erlaubt | erfüllt | Regel `fit_dimensions` in `core/location-safety.ts` (`handlingUnit`, `fitsInSpace`); `normas-seguridad.test.ts` › "una tarima más alta que el hueco no entra…", "una pieza larga entra girada…", "elige la unidad física completa más grande…", "revisa que quepa girando…" | Vorher wurde nur das Gesamtvolumen verglichen. Ab Werk aktiv: prüft nur, wenn Lagerplatz und Artikel Maße haben. |
| Höchstgewicht des Lagerplatzes auf allen Wegen (annehmen, einlagern, umlagern, nachfüllen, korrigieren, Umlagern in SQL) | erfüllt | Nur `applyMovement` und `wms.mover_rapido` schreiben Salden; die SQL-Funktion schickt jeden Lagerplatz mit Gewichts- oder Maßgrenze auf den normalen Weg (Migration 280); `normas-seguridad.test.ts` › "el peso máximo se respeta al mover y al ajustar, y el acomodo no lo propone"; `reglas.test.ts` › "carga por nivel y por bahía del rack"; `mover-paridad.test.ts` | |
| Gewicht nach Höhe des Geräts (Resttragfähigkeit des Staplers) | erfüllt | Regel `unit_weight_height`, Einstellung `location.max_unit_kg_by_height`; Test "lo que se sube de una vez no pasa lo que aguanta el equipo a esa altura" | Ab Werk ausgeschaltet: Die Tabelle stammt vom Typenschild jedes Geräts. |
| Schweres nach unten nach Höhe in cm und nach Ebene, wobei die Höhe der Ebene aus dem Regal kommt, wenn der Lagerplatz keine hat | erfüllt | Regeln `heavy_height` und `heavy_level`; Tests "rechaza el pesado arriba del nivel…", `reglas.test.ts` › "pesados no arriba de cierta altura" | Ab Werk ausgeschaltet (hängen vom Regal ab); wie man sie aktiviert: Administrationshandbuch 2.11. Die Demo (`pnpm db:seed`) hat sie mit den Werten aus dem Handbuch eingeschaltet (Ebene 2, 23 kg, Stapelhöhe 180 cm, Typenschild des Schubmaststaplers in den Regalzonen) sowie zwei schwere Artikel; `demo.test.ts` › "trae encendidas las normas de seguridad por ubicación y el inventario inicial las cumple". |
| Maximale Stapelhöhe | erfüllt | Regel `load_height`, Einstellung `location.max_load_height_cm`; Test "una tarima más alta que la norma no entra ni en piso, salvo con excepción" | |
| Regallast mit Typenschilddaten (pro Ebene und pro Rahmen) und Warnung oder Sperre, wenn Daten für die Prüfung fehlen | erfüllt | `rack.set_load_data`, Spalten `level_loads_kg` und `frame_load_kg` (Migration 280), Regel `safety_data_missing` mit `location.safety_missing_data` (ab Werk `warn`); Tests "sin datos de placa avisa; en modo bloquear no deja pasar…", "carga por nivel de la placa y por marco: nunca se exceden" | Das Fach überschreitet nie, was ein Rahmen trägt (konservativ: kein Rahmen wird überschritten). |
| Ablehnung mit klarer Meldung und vorgeschlagener Alternative; Ausnahme durch die Schichtleitung mit Grund, Nutzungen und Ablauf, auditiert; nie bei physischen Grenzen | erfüllt | `core/safety-exceptions.ts`, `safety_exception.grant` / `revoke`, `view.safety_exceptions`, Tabelle `wms.location_safety_exception` mit `CHECK` der Richtliniennormen; Test "solo supervisión autoriza, con motivo; el uso queda auditado y se acaba" | Der Fehler enthält `details.alternative`, damit der Handscanner sie anzeigt, ohne den Text zu lesen. |
| Die vorgeschlagene Einlagerung schlägt nie vor, was die Regeln ablehnen würden, und rechnet mit, was schon unterwegs ist | erfüllt | `suggestPutaway` und die Suche nach Zonen nutzen `destinationViolation` mit `inTransit` und ohne Ausnahmen; Test "cuenta lo que ya va en camino y nunca propone lo que se rechazaría" | Vorher konnten zwei Vorschläge hintereinander dieselbe Gewichtslücke anbieten. |
| Seite, um „Passt es hierhin?“ zu prüfen, das Typenschild zu erfassen und Ausnahmen zu genehmigen | teilweise | Reiter „Sicherheit pro Lagerplatz“ in `/reglas` (`apps/web/src/pages/Reglas.tsx`); Abfrage `view.location_safety`; Screenshots `reglas-seguridad-ubicacion` und `normas-seguridad-rechazo` der Standarddemo (`apps/e2e/capturas/sistema.capturas.ts`), verlinkt im Administrationshandbuch 2.11 | Der Handscanner zeigt die Ablehnungsmeldung wie jeden anderen Fehler an, ohne Button, um die Ausnahme zu beantragen. Die Screenshots durchlaufen den Reiter, aber es gibt keinen E2E-Test, der dort eine Ausnahme genehmigt oder zurückzieht. |

### 6.9 Sicherheit des KI-Assistenten: Positivliste, Token und Sperren (Welle 8)

Wunsch: Der Chatbot soll keine Aktionen haben, die das System beschädigen, nur
tun, was die Rolle der fragenden Person erlaubt, und Angriffen widerstehen. Die
Tests nutzen einen falschen Anbieter, der **jeder** Anweisung gehorcht (der
schlimmste Fall): Gemessen wird, dass der Server ihn bremst.

| Anforderung | Stand | Nachweis | Anmerkung |
|---|---|---|---|
| Ausdrückliche Positivliste dessen, was der Assistent liest, vorschlägt, als Probelauf ausführt und in Szenarien einsetzt; eine „Nie“-Liste (Benutzer, Rollen, Schlüssel, Einstellungen, Umgebungen, Importe, Integrationen, Geräte, Drucker, Designs veröffentlichen oder zurücknehmen, Regalausnahmen, Zerstörerisches und Massenhaftes) gewinnt immer | erfüllt | `src/modules/ai-seguridad.ts` (`CHAT_COMMANDS`, `SCENARIO_COMMANDS`, `CHAT_QUERIES`, `NUNCA`, `revisarComando`); `chatbot-seguridad.test.ts` › "cada comando y consulta de la lista existe y ninguno choca con la lista de "nunca"", "el administrador (permiso "*") solo recibe la lista permitida, nunca lo sensible", "las publicaciones y regresos de flujos y procesos siguen fuera (también como ensayo)" | Vorher war es eine Sperrliste: Eine Administration bekam `setting.set` (MFA, Sitzungen), `safety_exception.grant`, `import.apply`, `webhook.subscribe`, `macro.run`, `rule.create` und Ähnliches. |
| Jedes Lesen und Ausführen mit dem echten Benutzer (Berechtigungen, Zugriffsbereich, RLS pro Organisation und Mandant, Freigaben); nur Personen | erfüllt | `runQuery` und `bus.execute` mit dem Akteur der Person; neue Abfrage `view.my_command_failures` (vorher direktes SQL); `chatbot-seguridad.test.ts` › "un rol sin el permiso de una consulta no la lee aunque el modelo la elija", "lo que ejecuta la confirmación pasa por el bus con el usuario real…", "una llave de API o un equipo no conversan con el asistente", "el asistente de otra organización no ve el inventario de esta" | |
| Bestätigung mit Einmal-Token, gebunden an Person, Organisation und exakten Inhalt; lehnt manipuliertes Token oder Token eines anderen Vorschlags ab, ebenso fremde Vorschläge oder solche einer anderen Organisation, abgelaufene, wiederverwendete, mit überzähligen Feldern oder mit geändertem Inhalt | erfüllt | `confirmProposal` und `runScenarioPlan` in `ai-chat.ts` (SHA-256-Fingerabdrücke, `timingSafeEqual`, `.strict()`, `pg_advisory_xact_lock`); `chatbot-seguridad.test.ts` › Block "confirmación: token de un solo uso…" (8 Tests, einschließlich "dos confirmaciones al mismo tiempo: solo una se ejecuta") | Vorher wurde der Vorschlag nur mit seiner ID bestätigt, und ein zweiter Versuch lieferte das vorherige Ergebnis. |
| Direkte Injektion (Lagerpersonal verlangt Administrationsaktionen, Veröffentlichen oder Berechtigungsänderungen verlangen) | erfüllt | `chatbot-seguridad.test.ts` › "un operador que pide acciones de administrador no recibe nada y queda el bloqueo", "pedir publicar un flujo solo puede terminar en un BORRADOR que la persona confirma" | |
| Indirekte Injektion (SKU-Beschreibung, Notiz zum Wareneingang, Integrationsfehler, Spalten einer Datei): Die Daten sind markiert, und selbst wenn das Modell gehorcht, wird nichts ausgeführt | erfüllt | `asData` in `ai.ts` (jetzt auch in `explainErrorAi` und `suggestMappingAi`); `chatbot-seguridad.test.ts` › "un SKU con instrucciones en su descripción llega como DATO…", "aunque el modelo "obedezca" y proponga ajustar o mover todo, el servidor lo frena", "una nota de recepción con instrucciones no se vuelve propuesta" | Misst nicht, wie gut jedes echte Modell widersteht: Garantiert wird, dass der Server nichts außerhalb der Liste und nichts ohne Bestätigung ausführt. |
| Kein Abfluss von Geheimnissen (Anbieterschlüssel, Umgebungsvariablen, Header) in Antworten, Fehlern oder im Protokoll | erfüllt | `sinSecretos` und `limpiarSecretos` in `ai-seguridad.ts`; `chatbot-seguridad.test.ts` › Block "secretos" (3 Tests) | Erkennt den Wert von Variablen mit Geheimnis-Namen (`KEY`, `SECRET`, `TOKEN`, `PASSWORD` …) und bekannte Muster (`sk-…`, `Bearer …`); ein unter anderem Namen gespeichertes Geheimnis wird nicht erkannt. |
| Missbrauch: Höchstgröße von Nachricht und Kontext, Obergrenze für Modellaufrufe pro Runde, Kontingent pro Person (Minute und Tag) und Organisation | erfüllt | `conTopes` in `ai-seguridad.ts`; `checkLimits` und neue Einstellung `ai.minute_limit_user` in `ai-chat.ts`; `chatbot-seguridad.test.ts` › Block "abuso: tamaño, ráfagas y topes por turno" | |
| Auditierbares Protokoll jedes Vorschlags, jeder Bestätigung, Ablehnung und Sperre, ohne Geheimnisse | erfüllt | Migration 300 (`kind = 'bloqueo'`); `logBlock` in `ai-chat.ts`; jeder Test in `chatbot-seguridad.test.ts` prüft seine Sperre | |
| Die Routen `/api/ai/*` (Kennzahlen, Posteingang der Integrationen) und die Szenarien folgen denselben Regeln; Szenarien nie in der Produktion | erfüllt | `guardedAi` in `ai-chat.ts` und `http/app.ts`; `validarPlan` in `ai-escenarios.ts`; `chatbot-seguridad.test.ts` › "proponer fuera de la lista por /api/ai/propose…", Block "escenarios: nunca en producción ni con comandos de administración" | Vorher konnte ein Szenarioplan jeden Befehl der Rolle enthalten, einschließlich Drucken (`lpn.print` geht an den echten Drucker, selbst innerhalb einer Transaktion, die zurückgerollt wird). |

## 7. Was simuliert ist und was echte Hardware oder echte Personen braucht

| Was | Wie es heute simuliert wird | Was nötig wäre, um es zu prüfen |
|---|---|---|
| RF-Handscanner (Keyboard-Wedge, Zebra DataWedge, Honeywell) | `escaner.spec.ts` tippt den Code mit der Geschwindigkeit eines Handscanners und prüft, dass von Hand Getipptes dort abgelehnt wird, wo Scannen verlangt ist | Ein Android-Terminal mit konfiguriertem DataWedge (Suffix Enter), mit Tests der Abläufe Annehmen, Kommissionieren und Zählen mit Handschuhen |
| Handykamera | Chromium mit einem gefälschten Video, das einen Code zeigt (`apps/e2e/scripts/camara-falsa.mjs`); ZXing liest den Code, den das System zeichnet | Ein echtes iPhone und ein echtes Android-Gerät, mit Lagerbeleuchtung und gedruckten Etiketten (beschädigt, gewölbt, laminiert) |
| iPhone / Safari | Projekt `mobile-webkit` (iPhone 14 emuliert in WebKit) | Die PWA auf einem echten iPhone installieren: Kamera, Hintergrund und Warteschlange ohne Signal (die Grenzen von iOS sind das Risiko des Plans) |
| Android-RF-Terminal | Projekt `mobile-chromium` (Pixel 7 emuliert) | Ein echtes Zebra- oder Honeywell-Terminal mit seinem Browser |
| Handscanner mit Terminalemulator (Textmodus, VT100/VT220) | Test-SSH-Client und Telnet-Client mit NAWS gegen den echten Server (`apps/terminal/test`) | Jedes Handscannermodell mit seinem Emulator: Fingerabdruck akzeptieren, Bildschirmgröße, Funktionstasten, Scanner mit Enter und GS1-128-Etikett |
| Ton und Vibration beim Scannen | Nur Code (`scanner.ts`) | Auf dem Gerät prüfen, mit Lagerlärm |
| USB-Scanner HID POS und Bluetooth-Ringscanner | Von Hand gebaute HID-Reports (`devices.test.ts`); `emitScan` in Tests | Ein Scanner im Modus HID POS (Chrome, WebHID) und ein Ring mit seriellem BLE-Dienst; bestätigen, dass die Lesung am Handscanner ankommt |
| USB-Waage (WebSerial) | Falsches `navigator.serial`, das `ST,GS,+0001.250kg` schickt (`equipos-simulado.ts`) | Zwei oder drei Waagen verschiedener Marken, im Dauermodus und mit Abfrage „W“ |
| Zebra-Drucker | `src/labels/printer-sim.ts` (lauscht auf 9100 und speichert das Empfangene); das ZPL wird geprüft und gezeichnet | Auf einem echten Zebra drucken (203 und 300 dpi) und das gedruckte Etikett scannen |
| Geräte über das Gateway (Waage, serielle/TCP-Scanner, RFID, MQTT) | Simulatoren aus `apps/gateway/src/simulators` über TCP und MQTT-Broker im Speicher; falscher Server aus `@almacen/device-sdk/testing` und, für Drucker und Waage, der echte Server (`equipos-cable.test.ts`) | Eine echte USB-COM-Waage und ein echter USB-COM-Scanner (Linux und Windows), ein fest montierter RFID-Leser, ein Mosquitto-Broker mit TLS und das als Dienst auf einem Lager-PC installierte Gateway |
| KI und Chatbot | `AI_PROVIDER=simulado` (feste Regeln, ohne Netz und Schlüssel) und ein falscher OpenAI-kompatibler Server in den Tests | Ein eigener Schlüssel von Anthropic oder OpenAI oder lokal Ollama/vLLM; Antwortqualität, Zeiten auf dem echten Rechner und Kosten prüfen (Leitfaden in `docs/manuales/chatbot.md`) |
| Pilot im Lager | Simulator pro Branche mit menschlichen Fehlern (`pnpm simulate`, `seed:nicho`) | Ein echtes Lager, auch ein kleines, über Wochen |
| Docker auf macOS und Windows | Wurde nicht getestet | `scripts/probar-instalacion.sh` (oder seine Schritte) in Docker Desktop auf macOS (Intel und Apple) und Windows (WSL2) ausführen |
| „Eine außenstehende Person installiert in weniger als 30 Minuten“ | Der CI-Job `instalacion` folgt dem README mit einem Skript | Eine Person, die das Projekt nicht kennt, mit Zeitmessung, die notiert, wo sie hängen bleibt |
| „Jemand ohne Schulung nimmt eine Palette in weniger als 2 Minuten an und lagert sie ein“ | Nichts Automatisches; die Abläufe verlangen 4 Pflichtscans | Test mit drei oder vier Personen aus der Lagerhalle, mit Zeitmessung, mit dem Handy |
| SFTP von EDI-Partnern | Lokaler Ordner (`pollEdiFolder`) | Ein echtes SFTP mit rclone oder sshfs einhängen und ein 940 von einem Partner empfangen |
| Webhooks an echte Systeme | `fetch` im Test ersetzt (Signatur und Wiederholung) | Ein echtes ERP oder ein echter Shop, der die Signatur prüft |
| Große Datenmengen auf dem Handy | Abfragezeiten und Antwortgröße auf dem Server gemessen (`escalas.test.ts`) | Der Laden mit 4.000 Artikeln, geöffnet auf einem günstigen Handy |
| Wiederherstellung eines großen Backups | Die CI stellt die Demo mit einigen simulierten Tagen wieder her | Eine Datenbank mit Monaten Betrieb wiederherstellen und die Zeit messen |
| Externe Geräte am Server (Ringscanner, Waage, RFID, Sorter und Tunnel, Pick-by-Light, Sprache, Roboter) | „Attrappengerät“ in `equipos.test.ts`: Ein HTTP-Client mit dem Token des Geräts schickt jedes Ereignis und holt und bestätigt jeden Befehl; `equipos-cable.test.ts` tut dasselbe mit dem echten SDK und Gateway; Roboter, SPS, Pick-by-Light und Sprache mit den Simulatoren des Gateways (`automatizacion.md`) | Jeder Typ mit einem echten Gerät hinter dem Gateway: Laufzeiten hin und zurück, Wiederverbinden, echte RFID-Etiketten (SGTIN-96 eines Lieferanten), ein echter Sorter oder eine echte SPS und eine VDA-5050-Flotte |

---

## 8. Lücken: was in diesem Branch geschlossen wurde und was bleibt

### 8.1 In diesem Branch geschlossen (mit Test)

| Lücke | Änderung | Test |
|---|---|---|
| Leistung: Seit der Integration der Lagerregeln zahlte jede Bewegung die Prüfung der Gruppen, auch wenn es keine Regeln gab; in voller Größe verfehlte der Benchmark zwei Kriterien (Abschnitt 9) | Schneller Weg `orgHasGroupRules` in `src/core/storage-groups.ts`, genutzt in `src/core/location-rules.ts` | `cumplimiento.test.ts` › "sin restricciones ni matriz se salta la revisión; la primera restricción aplica en el siguiente movimiento"; `reglas.test.ts` bleibt grün |
| Risiko „nicht aktualisierte Instanzen“: Es gab keinen Hinweis auf eine neue Version | `src/core/version.ts`, `GET /api/version`, Hinweis auf der Seite Sicherheit; fragt `UPDATE_CHECK_URL` (https) nur ab, wenn die installierende Person sie setzt | `cumplimiento.test.ts` › "aviso de versión nueva" (4 Tests) |
| Die Erweiterungs-API hatte keine Version | `EXTENSION_API_VERSION` und klare Ablehnung in `registry.extend` | "una extensión escrita para otra versión…" |
| Das Beispiel einer lokalen Schicht im technischen Handbuch warf `Error`: Wer bediente, sah „unerwarteter Fehler“ statt der Meldung | `docs/manual-tecnico.md` und `src/local/index.ts` nutzen `invalid()` | "una capa local agrega validaciones…" (die eigene Meldung kommt an) |
| Kriterium der Phase 3 ohne direkten Test (Korrektur bis zur Zählung und zum Benutzer rückverfolgbar) | — | "el ajuste apunta al plan de conteo…" |
| Kriterium der Phase 6 ohne direkten Test (Bewegung mit der Nachricht verknüpft) | — | "un mensaje de la bandeja que mueve inventario…" |
| Signierte Webhooks mit Wiederholung ohne Test | — | "si el destino falla se reintenta…" |
| 943, 944, 856 und 846 ohne Test | — | zwei EDI-Tests |
| Kriterium der Phase 7 mit Administration getestet, nicht mit Schichtleitung | — | "lo arma, lo guarda y lo descarga en Excel con su propia sesión" |
| Befehlsschichten ohne direkten Test | — | "una capa local agrega validaciones…" |
| README ohne Diagramme | `docs/diagramas.md` (fünf Mermaid-Diagramme) | — (beim Zusammenführen noch vom README aus zu verlinken) |
| Leitfaden zum Anpassen mit KI ohne Beispielprompts | Abschnitt in `CLAUDE.md` (heute in `docs/ia.md`) | — |
| `docs/seguridad.md` verlinkte `docs/respaldos.md`, das nicht existiert | Link auf das Administrationshandbuch und das Wiederherstellungsskript | — |

### 8.2 Große offene Punkte, nach Priorität

| Priorität | Lücke | Warum es wichtig ist |
|---|---|---|
| 1 | Prüfung mit Personen und echten Geräten (Abschnitt 7) | Das sind die Abnahmekriterien der Phasen 2, 5 und 8; ohne das heißt „funktioniert“ „funktioniert im Emulator“. |
| 1 | Sichtprüfung der Screenshots in den Handbüchern | Der Projektinhaber hat es verlangt. Sie werden in der CI erzeugt und die Handbücher verlinken sie (Welle 7); es fehlt die Prüfung, ob jeder Screenshot zeigt, was sein Text sagt. |
| 2 | Muttersprachliche Lektüre der Übersetzungen | Seiten, Servermeldungen und Dokumentation gibt es jetzt in sechs Sprachen, aber noch keine Muttersprachlerin und kein Muttersprachler hat sie gelesen. |
| 2 | Docker auf macOS und Windows getestet | Ist ein Kriterium der Phase 0. Es reicht, das Installationsskript auf beiden Plattformen auszuführen. |
| 2 | Migration von Datenbank zu Datenbank (Staging oder direkte Verbindung) | Der Plan versprach sie, um aus einem anderen WMS oder ERP zu migrieren, ohne über Dateien zu gehen. |
| 2 | Den Kopf des Audit-Logs außerhalb des Servers verankern | Ein Angreifer mit dem Eigentümerbenutzer der Datenbank kann die Kette neu berechnen; heute ist das unveränderliche Backup die verlässliche Referenz. |
| 2 | Kosten der Gruppenprüfung, wenn es Regeln gibt | Mit aktiven Einschränkungen oder aktiver Matrix macht jede Bewegung weiterhin mehrere zusätzliche Abfragen (im Benchmark etwa 35 ms im Median). Es empfiehlt sich, die wirksamen Gruppen pro Artikel zu materialisieren, wie schon in `docs/procesos/reglas-almacenaje.md` notiert. |
| 3 | Dokumentierte SQL-Views für BI | Unterscheidungsmerkmal „starre Berichte“. |
| 3 | Welle und Makroplanung in der Jobwarteschlange | Heute wird die Zeit innerhalb des Befehls eingehalten; bei Wellen mit Zehntausenden Positionen ist die Warteschlange ratsam. |
| 3 | Ratenbegrenzung pro Benutzer | Der Plan verlangte IP und Benutzer. |
| 3 | Auffälligkeiten, die Sicherheitswarnungen speisen; gelernte Kommissionierzeiten | ML-Anwendungen des Plans. |
| 3 | `row_version` als allgemeine optimistische Sperre und Zeitangaben in der Zeitzone des Lagers auf allen Seiten | Konventionen des Datenmodells. |
| 3 | ADR zum Framework und zum kostenlosen Hosting | Lieferumfang der Phase 0. |
| 3 | Testumgebung für RF-Varianten gegen Demodaten | Anpassung. |
| 3 | Echte Entfernungen („nächster Lagerplatz“) mit Koordinaten | Zuteilung und Einlagerung; auch die Trennregeln in Metern verlangen es. |

---

## 9. Auf diesem Rechner gemessene Leistung

`pnpm bench` in voller Größe (eigene Datenbank `almacen_bench_cumplimiento`),
am 19. Dezember 2026. Die Kriterien sind die des Plans.

Erster Lauf, auf der Basis (`c56a973`), während andere Agenten denselben
Rechner und dieselbe Datenbank nutzten:

| Test | Ergebnis | Kriterium | Erfüllt |
|---|---|---|---|
| 10.000 gleichzeitige Bewegungen (50 gleichzeitig) | 21,0 s, 476 pro Sekunde | Salden = Summe der Bewegungen, keine negativen | ja |
| Antwort eines RF-Befehls (`inventory.move`) | Median 103 ms, p95 137 ms | Median < 100 ms bei 50 gleichzeitig | **nein** |
| Welle mit 2.000 Positionen (planen und freigeben) | 7,9 s, 0 Aufträge mit Fehlmenge | weniger als 30 s und ohne Fehlmengen | ja |
| 50.000 Artikel mit 3 % Fehlern (Probelauf) | 117,0 s, 1.500 gemeldete Fehler | meldet jeden Fehler und schreibt nichts | ja |
| 100.000 Zeilen Anfangssalden (Probelauf) | 634,2 s (158 Zeilen pro Sekunde) | alle in weniger als 10 Minuten geprüft | **nein** |

**Warum es fehlschlug.** Die kurze Version des Benchmarks (`BENCH_SCALE=0.1`)
wurde auf jeder Integration der zweiten Welle ausgeführt, in getrennten Kopien
und unter denselben Bedingungen:

| Commit | Was integriert wurde | Median RF | Zeilen pro Sekunde (Probelauf) |
|---|---|---|---|
| `28560e6` | Basis der zweiten Welle | 65 bis 87 ms | 268 bis 284 |
| `ae5893b` | Anpassung des Benchmarks | 72 ms | 233 |
| `acffb76` | Lagerregeln | 104 ms | 139 |
| `558e547` | eigene Regeln | 97 ms | 173 |
| `fcdc46c` | Ladeeinheiten | 121 ms | 184 |
| `cd76052` | Administration | 110 ms | 172 |
| `c56a973` | Branchen (Basis dieses Branches) | 103 bis 138 ms | 162 bis 181 |

Der Sprung liegt bei `acffb76`. Wurde nur die Prüfung der Lagergruppen
übersprungen (ein Experiment, keine Änderung), ging der Median wieder auf 71 bis
74 ms und der Probelauf auf 264 Zeilen pro Sekunde. Diese Prüfung lief bei jeder
Bewegung, auch wenn die Organisation keine einzige Gruppe und keine Regel hatte:
eine mehrstufige Einstellung und drei oder vier zusätzliche Abfragen. Dieser
Branch hat einen schnellen Weg hinzugefügt (`orgHasGroupRules`): Gibt es keine
aktiven Einschränkungen und keine aktive Matrix, kann keine Gruppenregel sperren,
und die Prüfung wird übersprungen. Gibt es Regeln, läuft die Prüfung wie vorher
(bleibt als offener Punkt mit Priorität 2 in Abschnitt 8.2).

Letzter Lauf, mit dem schnellen Weg, in voller Größe:

| Test | Ergebnis | Kriterium | Erfüllt |
|---|---|---|---|
| 10.000 gleichzeitige Bewegungen (50 gleichzeitig) | 17,0 s, 589 pro Sekunde | Salden = Summe der Bewegungen, keine negativen | ja |
| Antwort eines RF-Befehls (`inventory.move`) | Median 83 ms, p95 117 ms | Median < 100 ms bei 50 gleichzeitig | ja |
| Welle mit 2.000 Positionen (planen und freigeben) | 7,5 s, 0 Aufträge mit Fehlmenge | weniger als 30 s und ohne Fehlmengen | ja |
| 50.000 Artikel mit 3 % Fehlern (Probelauf) | 95,8 s, 1.500 gemeldete Fehler | meldet jeden Fehler und schreibt nichts | ja |
| 100.000 Zeilen Anfangssalden (Probelauf) | 362,0 s (276 Zeilen pro Sekunde) | alle in weniger als 10 Minuten geprüft | ja |

Die Zahlen hängen vom Rechner und seiner Last ab; der CI-Job `rendimiento` ist
die Referenz. Der Spielraum beim Kriterium von 100 ms ist knapp: Man sollte ihn
bei jeder Integration im Auge behalten, die `applyMovement` weitere Prüfungen
hinzufügt.

**Rust auf den heißen Pfaden? (Welle 4).** Gemessen wurde, ob es hilft, den Kern
des Umlagerns nach Rust zu portieren, mit einem Prototyp in `native/` und einem
Paritätstest, der verlangt, dass jede Variante die Datenbank genauso hinterlässt
wie der normale Befehl (`native/bench/paridad.ts`: 309 Fälle, vier Varianten,
alle gleich). Mit 50 gleichzeitig, auf diesem Rechner:

| Variante | Roundtrips pro Bewegung | Bewegungen/s | Median | CPU Node oder Rust | CPU Postgres |
|---|---|---|---|---|---|
| aktuelles `inventory.move` | 12 | 532 | 90 ms | 1,41 ms | 3,02 ms |
| Gleicher Fall in TypeScript, 2 Roundtrips | 2 | 914 | 52 ms | 0,60 ms | 2,38 ms |
| Gleicher Fall in Rust, 2 Roundtrips | 2 | 1.457 | 31 ms | 0,10 ms | 2,10 ms |
| Eine PL/pgSQL-Funktion, aus Node aufgerufen | 1 | 1.554 | 26 ms | 0,10 ms | 1,88 ms |
| Eine PL/pgSQL-Funktion, aus Rust aufgerufen | 1 | 1.705 | 24 ms | 0,04 ms | 1,79 ms |

Was zählt, sind die Roundtrips zur Datenbank, nicht die Sprache: Mit einem
einzigen Roundtrip liegen Node und Rust im Rauschen, und die Grenze wird
Postgres. Die Entscheidung (nicht nach Rust portieren; der nächste Schritt ist
ein schneller Weg mit einem Roundtrip und Rückfall auf den normalen Befehl)
steht im [ADR 0009](adr/0009-rust-rutas-calientes.md).

**Schneller Weg beim Umlagern angeschlossen (Welle 6).** Die Funktion ist jetzt
die Migration 200 (`wms.mover_rapido`), und der Handler von `inventory.move` ruft
sie innerhalb des Busses auf; was nicht der Normalfall ist, läuft weiter über
`applyMovement`, ohne halbe Wirkungen. Abgeschaltet wird pro Lager mit
`inventory.move_fast_path`. Zwei Servertests sichern ihn ab:
`test/mover-paridad.test.ts` (zwei Kopien der Datenbank, 360 Schritte, die
Datenbank muss mit und ohne schnellen Weg identisch bleiben) und `test/mover-guardia.test.ts`
(schlägt fehl, wenn sich eine Prüfung beim Umlagern in TypeScript ändert, ohne in
`core/mover-rapido-reglas.ts` deklariert zu sein). Mit 50 gleichzeitig, auf
diesem Rechner: von 615 auf 925 Bewegungen pro Sekunde, Median von 78 auf 51 ms,
von 12 auf 6 Roundtrips (technisches Handbuch, Abschnitt 15.2). Die Zuteilung der
Kommissionierung braucht 22,8 Roundtrips pro Position, fast alle beim Auflösen
mehrstufiger Einstellungen; es wird empfohlen, sie einmal pro Artikel in
TypeScript aufzulösen.

---

## 10. Dateien, die dieser Branch geändert hat

- Neu: `apps/server/src/core/version.ts`, `apps/server/test/cumplimiento.test.ts`,
  `docs/cumplimiento.md`, `docs/diagramas.md` und `docs/procesos/README.md`.
- Geändert (wenige Zeilen): `apps/server/src/core/location-rules.ts` und
  `apps/server/src/core/storage-groups.ts` (schneller Weg für Gruppen),
  `apps/server/src/http/app.ts` (Route `/api/version`),
  `apps/server/src/index.ts` (tägliche Prüfung, wenn `UPDATE_CHECK_URL` gesetzt ist),
  `apps/server/src/core/registry.ts` (`EXTENSION_API_VERSION`),
  `apps/server/src/local/index.ts` (Beispiel), `apps/web/src/pages/Admin.tsx`
  (Hinweis unter Sicherheit), `docs/manual-tecnico.md` (Beispiel einer lokalen Schicht),
  `docs/seguridad.md` (Link und Punkt 8 des Leitfadens), `CLAUDE.md` (Prompts),
  `.env.example` (`UPDATE_CHECK_URL`).
- Keine neuen Migrationen. `docs/openapi.json` und `docs/MAPA.md` wurden nicht
  neu erzeugt (kein Befehl und keine Abfrage hat sich geändert: `/api/version` ist
  eine HTTP-Route).
