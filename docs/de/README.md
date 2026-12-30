<!-- fuente: docs/README.md 60bd331e72b1 -->
# Dokumentation von almacen-abierto

[Español](../README.md) · [English](../en/README.md) · [简体中文](../zh-CN/README.md) · [日本語](../ja/README.md) · [Português](../pt-BR/README.md) · **Deutsch**

Verzeichnis von allem, was geschrieben wurde. Wenn du programmierst oder ein KI-Assistent bist, fang mit
[AGENTS.md](../../AGENTS.md) und [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) an: Beide passen
auf eine Bildschirmseite. Wenn du als Anwenderin oder Anwender einen Einstieg suchst: Wer in der Lagerhalle arbeitet oder
die Schicht leitet, geht zum **Benutzerhandbuch**; wer Lager, Regeln und
Benutzer konfiguriert, zum **Administrationshandbuch**; wer installiert oder programmiert, zum
**technischen Handbuch**. Jedes Handbuch hat eine Standardversion und Versionen pro
Branche, die zeigen, wie sich dasselbe System an eine andere Art von Lager anpasst.

## Handbücher

| Handbuch | Für wen | Standard | Apotheke | Kühlkette | Mode und E-Commerce |
|---|---|---|---|---|---|
| Benutzer | Betrieb in der Lagerhalle und Schichtleitung: jeder Bildschirm und jeder RF-Ablauf, Schritt für Schritt | [Standard](manuales/usuario/estandar.md) | [Apotheke](manuales/usuario/farmacia.md) | [Kühlkette](manuales/usuario/frio.md) | [Mode](manuales/usuario/moda.md) |
| Administration | Wer konfiguriert: Lager, Lagerplätze, Artikel, Einstellungen, eigene Regeln, Rollen, Felder, Berichte | [Standard](manuales/administracion/estandar.md) | [Apotheke](manuales/administracion/farmacia.md) | [Kühlkette](manuales/administracion/frio.md) | [Mode](manuales/administracion/moda.md) |
| Technik | Wer installiert, wartet oder programmiert | [Standard](manuales/tecnico/estandar.md) | [Apotheke](manuales/tecnico/farmacia.md) | [Kühlkette](manuales/tecnico/frio.md) | [Mode](manuales/tecnico/moda.md) |

**Barrierefreiheit (Ziel WCAG 2.2 AA):** [manuales/accesibilidad.md](manuales/accesibilidad.md)
erklärt, wie du hohen Kontrast, große Schrift, Ton, Vibration und Sprache am
Handscanner (Anweisungen vorlesen und per Sprache bestätigen) und den Sitzungshinweis einschaltest; die
Tastenkürzel; welche Screenreader geprüft wurden und welche noch auf einem echten
Gerät getestet werden müssen; und wie mit axe getestet wird.

**Das Erscheinungsbild ändern, ohne etwas kaputtzumachen (Designs, Designpakete, eine KI darum bitten):** [manuales/temas.md](manuales/temas.md)

**Geräte (Drucker, Scanner, Waagen, RFID, MQTT, Webhooks; Gateway und SDK):** [manuales/equipos/README.md](manuales/equipos/README.md)
**Scanner, Drucker, Waagen, RFID, Förderbänder, Sprache, Leuchten oder Roboter anschließen (ohne Netzwerkkenntnisse):** [manuales/equipos/conectar-un-equipo.md](manuales/equipos/conectar-un-equipo.md)
**Umgebungen (Produktion, Test, Entwicklung, historisches Archiv) und wie du die Konfiguration von einer in die andere bringst:** [manuales/ambientes.md](manuales/ambientes.md)
**Bewährte Vorgehensweisen, um Änderungen einzuspielen, ohne den Betrieb zu stören (Weg der Änderung, Rückweg, wer freigibt, Namen von Befehlen, Einstellungen und Codes, Checkliste):** [manuales/buenas-practicas.md](manuales/buenas-practicas.md)
**Assistent (Chatbot): jede Funktion mit Screenshot, wer was darf, KI-Anbieter oder eigenes Modell wählen:** [manuales/chatbot.md](manuales/chatbot.md)
**Ablauf-Designer für den Handscanner und für Systemprozesse, mit einem Screenshot pro Funktion:** [manuales/disenador.md](manuales/disenador.md)

Die Szenarien jeder Branche werden mit `pnpm seed:nicho <farmacia|frio|moda|refacciones>` befüllt,
und die Screenshots jedes Handbuchs stammen daraus, jeweils mit eigenem Design
(Branch `capturas`, `<variante>/<escritorio|tableta|celular>/`; siehe [Wo die Screenshots liegen](#wo-die-screenshots-liegen)). Autoteile hat
Szenario, Design (Taller, El Pistón) und Screenshots; die Handbücher dafür kommen mit
derselben Struktur dazu.

Frühere Handbücher, die durch die neuen ersetzt werden und erhalten bleiben, bis der Umzug
abgeschlossen ist: [Betrieb](manual-operacion.md),
[Administration](manual-administracion.md),
[eigene Regeln](manual-reglas-propias.md) (Schritt für Schritt eigene Regeln anlegen, testen und
aktivieren, mit Beispielen pro Branche) und
[Technik](manual-tecnico.md) (verweist jetzt auf das neue).

## Betreiben und entscheiden

| Dokument | Was drinsteht |
|---|---|
| [OPERACION.md](OPERACION.md) | Backups, Wiederherstellen, Aktualisieren, Überwachen, Schlüssel rotieren, sich von Störungen erholen |
| [infraestructura.md](infraestructura.md) | Infrastrukturbudget in drei Stufen (niedrig, mittel, hoch): Server, Netz, Geräte für die Lagerhalle, Backups, Überwachung, Sicherheit, Support; Anfangs- und Monatskosten in USD und MXN mit Quellen, und wie man spart |
| [DECISIONES.md](DECISIONES.md) | Warum es so gebaut und konfiguriert ist, und die offenen Entscheidungen für den Projektinhaber |
| [adr/](../adr/) | Architekturentscheidungen: [0001 modularer Monolith](adr/0001-monolito-modular-postgres.md), [0002 Befehlsregister](adr/0002-registro-de-comandos.md), [0003 Lizenz](adr/0003-licencia-apache.md), [0004 Sicherheit als Grundprinzip](adr/0004-seguridad-como-eje.md), [0005 Web-Framework](adr/0005-framework-web.md), [0006 Hosting](adr/0006-hospedaje.md), [0007 Worker in Postgres](adr/0007-worker-de-trabajos-en-postgres.md), [0008 ein Schema mit RLS](adr/0008-esquema-unico-con-rls.md), [0009 Rust in heißen Pfaden und Desktop-App](adr/0009-rust-rutas-calientes.md), [0010 externe Geräte](adr/0010-equipos-externos.md) |

## Lagerprozesse (Recherche und Stand)

Jedes Dokument beschreibt den Prozess so, wie es ein Implementierungsberater
täte: Varianten, Ausnahmen in der Lagerhalle, wer ihn ausführt, was
konfiguriert wird, öffentliche Quellen, Lückenmatrix vorher und nachher und was
noch offen ist.

| Prozess | Dokument |
|---|---|
| Lagerplätze, Artikel, Maßeinheiten und Kapazität | [procesos/ubicaciones.md](procesos/ubicaciones.md) |
| Wareneingang: Annahme, Qualität, Quarantäne und Einlagerung | [procesos/entradas.md](procesos/entradas.md) |
| Bestandsführung: Inventuren, Korrekturen, Status, Sperren, Umlagerungen und Nachschub | [procesos/inventario.md](procesos/inventario.md) |
| Kommissionierung und Verpackung: Wellen, Methoden, Fehlmengen, Kartonauswahl | [procesos/surtido.md](procesos/surtido.md) |
| Lkw-Beladung und Versand | [procesos/carga.md](procesos/carga.md) |
| Hof und Tore | [procesos/patio.md](procesos/patio.md) |
| Personalleistung: Standards, Leistung und indirekte Zeit | [procesos/labor.md](procesos/labor.md) |
| Retouren, VAS, Sets und 3PL-Abrechnung | [procesos/devoluciones-vas.md](procesos/devoluciones-vas.md) |
| Ladeeinheiten: LPN, Unter-LPN, Kartons, Paletten, SSCC | [procesos/contenedores.md](procesos/contenedores.md) |
| Einlagerungsregeln: Familien, Gruppen, Trennung, FIFO/FEFO | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |
| Eigene Regeln: Engine, Andockpunkte und Vorlagen | [procesos/reglas-propias.md](procesos/reglas-propias.md) |
| Administration ohne Programmieren: Berichte, Rollen, Felder, ohne Netz | [procesos/administracion.md](procesos/administracion.md) |
| Größenordnungen: Nachbarschaftsladen, Einkaufszentrum und Distributionszentrum | [procesos/escalas.md](procesos/escalas.md) |
| Branchen: 19 Lagertypen, echte Produkte und Szenarien | [procesos/nichos.md](procesos/nichos.md) |

## Integrieren, migrieren und KI nutzen

| Dokument | Was drinsteht |
|---|---|
| [integraciones.md](integraciones.md) | Posteingang mit Umschlag und Signatur, versionierte Zuordnungen, EDI X12 (940, 943, 944, 945, 856, 846), SFTP und Webhooks |
| [migracion.md](migracion.md) | Ladereihenfolge, Excel-/CSV-Vorlagen, im Probelauf prüfen, übernehmen und zurücksetzen |
| [ia.md](ia.md) | Enthaltene Statistik, optionaler Assistent (standardmäßig aus) und wie du den Code mit Assistenten anpasst |
| [../AGENTS.md](../../AGENTS.md) | Regeln, die nicht gebrochen werden, Befehle und welche Datei je nach Änderung die richtige ist, für Menschen und KI-Assistenten (`CLAUDE.md` importiert sie) |
| [../MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | Eine Bildschirmseite: wo du je nach Aufgabe anfängst, Pakete und Ordner (generiert) |
| [../llms.txt](../../llms.txt) | Verzeichnis der gesamten Dokumentation für KI-Assistenten (Format llmstxt.org, generiert) |
| [lectura.md](lectura.md) | Wie das Projekt leicht lesbar bleibt, was das Lesen kostet (`pnpm docs:costo`) und was die CI prüft |

## Sicherheit und Compliance

| Thema | Wo |
|---|---|
| Bedrohungsmodell, Kontrollen pro Schicht und Härtungsleitfaden | [seguridad.md](seguridad.md) |
| Barrierefreiheit WCAG 2.2 AA: Hilfen, Screenreader, Tests mit axe | [manuales/accesibilidad.md](manuales/accesibilidad.md) |
| Wie du eine Schwachstelle meldest | [../SECURITY.md](../../SECURITY.de.md) |
| Versiegeltes Audit-Log, kein Löschen, RLS | [technisches Handbuch, 5 und 6](manuales/tecnico/estandar.md#5-verkettetes-audit-log) |
| Regulierung pro Branche (NOM-251 Lebensmittel, COFEPRIS und kontrollpflichtige Arzneimittel in der Apotheke, NOM-005 und NOM-018 Chemikalien, NOM-012 Gewichte im Straßengüterverkehr; mexikanische Normen bzw. Behörden) | [procesos/nichos.md](procesos/nichos.md) und [procesos/carga.md](procesos/carga.md) |
| Trennung von Gefahrstoffen und Lebensmitteln | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |

Nichts in der Dokumentation ist Rechts- oder Regulierungsberatung: Die Zusammenfassungen
von Normen stammen aus öffentlichen Quellen und werden zitiert.

## Aus dem Code generierte Referenz

Diese Dateien werden nicht von Hand bearbeitet; die CI schlägt fehl, wenn sie nicht aktuell sind (`pnpm docs:check`).

| Datei | Was es ist |
|---|---|
| [MAPA.md](../MAPA.md) | Alle Befehle und Abfragen in einer Tabelle: was sie tun, Berechtigung, ob sie eine Freigabe verlangen, ob sie destruktiv sind, ob sie per Datei geladen werden, und ihre Schichten |
| [openapi.json](../openapi.json) | Die vollständige API in OpenAPI 3.1 (auch unter `GET /api/openapi.json` deiner Installation) |
| [referencia/comandos/](../referencia/comandos/README.md) | Eine Seite pro Modul mit jedem Befehl und jeder Abfrage: Beschreibung, Berechtigung, Eingabe mit Typen und Beispiel, ob eine Freigabe nötig ist, ob er destruktiv ist, und die Fehler, die in seinem Code vorkommen |
| [referencia/ajustes.md](../referencia/ajustes.md) | Katalog der mehrstufigen Konfiguration: Schlüssel, erlaubte Ebenen, Standardwert und Beschreibung |
| [referencia/permisos.md](../referencia/permisos.md) | Berechtigungen und Standardrollen, und welche Rolle welche Berechtigung hat |
| [referencia/base-de-datos.md](../referencia/base-de-datos.md) | Tabellen und Spalten der migrierten Datenbank, mit Entity-Relationship-Diagrammen (Mermaid) pro Bereich |
| [referencia/eventos.md](../referencia/eventos.md) | Ereignisse der Outbox, die bei den Webhooks ankommen, und der Vertrag für externe Geräte |
| [CAMBIOS.md](CAMBIOS.md) | Was sich geändert hat, Tag für Tag, entnommen aus den Commit-Nachrichten |

**Was sich selbst aktualisiert.** Alles in dieser Tabelle und die Tabelle der Schritte des
Handscanners im Benutzerhandbuch entstehen mit `pnpm docs:generate` aus dem Code: aus
den registrierten Befehlen, den Einstellungen, den Standardrollen, der fertig
migrierten Datenbank (mit der Beschreibung jeder Tabelle) und der Commit-Historie. Niemand
muss daran denken, das zu aktualisieren: Bei jedem Push auf einen Branch erzeugt der Workflow
`.github/workflows/docs.yml` es neu und schiebt, falls sich etwas geändert hat, einen Commit
`docs: regenerada` auf denselben Branch; auf `main` prüft die CI nur und schlägt fehl, wenn
etwas veraltet ankam. Sie schlägt auch fehl, wenn ein neuer Befehl, eine neue Abfrage oder Einstellung keine
Beschreibung hat, denn daraus entsteht seine Seite.

**Was weiterhin von Hand geschrieben wird.** Die Handbücher (Benutzer, Administration,
Technik, Barrierefreiheit, Geräte), die Prozessleitfäden, Integrationen und
Migration, die ADR und dieses Verzeichnis erklären das Warum und das Schritt für Schritt, und das
lässt sich nicht aus dem Code ableiten. Betrifft eine Änderung einen Ablauf, aktualisiere das
Handbuch im selben Commit; die generierte Referenz sagt dir, was sich geändert hat
(Namen, Felder, Berechtigungen, Einstellungen), damit nichts durchrutscht. Details im
[technischen Handbuch, 15.3](manuales/tecnico/estandar.md#153-dokumentation-die-sich-selbst-generiert).

## Leistung und Tests

| Thema | Wo |
|---|---|
| Ziele und Ergebnisse nach Größenordnung (Laden 4.000 Artikel, Einkaufszentrum 50 Mieter, Distributionszentrum 50.000 Artikel) | [procesos/escalas.md](procesos/escalas.md) |
| Benchmark des Plans (10.000 gleichzeitige Bewegungen, Welle mit 2.000 Positionen, 50.000 Artikel mit Fehlern) | [technisches Handbuch, 14](manuales/tecnico/estandar.md#14-tests) |
| Bildschirmtests, simulierter Scanner, Fake-Kamera und ohne Netz | [../apps/e2e/README.md](../../apps/e2e/README.de.md) und [die Details](manuales/tecnico/pruebas-de-pantallas.md) |
| Barrierefreiheitstests mit axe (WCAG 2.2 AA), Tastatur, Schrift auf 200 % und 44 px am Handscanner | [manuales/accesibilidad.md, 6](manuales/accesibilidad.md#6-so-wird-getestet) |
| CI und ihre Jobs | [technisches Handbuch, 15](manuales/tecnico/estandar.md#15-ci) |

## Bilder

`docs/img/<variante>/<tamaño>/<pantalla>.png`, mit der Variante `estandar`,
`farmacia`, `frio`, `moda` oder `refacciones` und der Größe `escritorio`, `tableta` oder
`celular`. Die CI erstellt sie mit erfundenen Daten; siehe
[technisches Handbuch, 18](manuales/tecnico/estandar.md#18-screenshots-für-die-handbücher).

### Wo die Screenshots liegen

- **Sie liegen nicht in `main`.** Der Workflow `.github/workflows/capturas.yml` veröffentlicht sie
  im Branch [`capturas`](https://github.com/AzahidGarcia/almacen-abierto-v1/tree/capturas)
  des Repositorys, als `<variante>/<tamaño>/<pantalla>.png` (etwa 570
  Bilder: 5 Varianten × Desktop, Tablet und Handy, plus eines pro Funktion
  des Assistenten und des Ablauf-Designers in der Standardvariante).
- **Auf GitHub erscheinen sie von selbst.** Das README und die Handbücher verlinken sie mit der
  vollständigen Adresse dieses Branches
  (`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<pantalla>.png?raw=true`),
  also erscheinen sie, wenn du das Handbuch auf GitHub öffnest. Solange das Repository
  privat ist, sieht sie nur, wer Zugriff darauf hat und angemeldet ist.
- **Offline.** `pnpm capturas:bajar` (Skript
  [`scripts/bajar-capturas.sh`](../../scripts/bajar-capturas.sh)) kopiert den Branch
  `capturas` nach `docs/img/`, damit du sie auf deinem Rechner ansehen kannst. `docs/img/` steht in
  `.gitignore`: Es wird nie nach `main` hochgeladen.
- **Änderst du einen Bildschirm**, erstellt der Screenshot-Workflow sie beim Zusammenführen in `main`
  neu und ersetzt den Branch; die Links ändern sich nicht, weil der Name
  jedes Bildes fest ist.
- **Automatische Prüfung.** `pnpm docs:enlaces` prüft, ob jeder interne Link
  in README und docs auf eine Datei und eine Überschrift zeigt, die es gibt, und ob jeder
  verlinkte Screenshot die richtige Form hat (und existiert, wenn du den Branch heruntergeladen hast). Er läuft
  in der CI, im Test-Job; dort wird auch geprüft, ob er existiert, weil die CI
  alle Branches herunterlädt. Ein neuer Screenshot erscheint, wenn der Screenshot-Workflow
  auf dem Branch läuft, der ihn hinzufügt: Ist die CI deswegen rot geworden, lass sie
  erneut laufen, wenn der Screenshot-Workflow fertig ist.
