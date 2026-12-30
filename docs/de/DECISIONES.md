<!-- fuente: docs/DECISIONES.md 5323116b6814 -->
# Designentscheidungen

[Español](../DECISIONES.md) · [English](../en/DECISIONES.md) · [简体中文](../zh-CN/DECISIONES.md) · [日本語](../ja/DECISIONES.md) · [Português](../pt-BR/DECISIONES.md) · **Deutsch**

Warum almacen-abierto so gebaut ist, wie es ist, und so vorkonfiguriert ist, wie es ist,
und welche Entscheidungen für den Projektinhaber noch offen sind. Die großen
Architekturentscheidungen haben ihr ADR in [docs/adr](../adr/); hier stehen die Zusammenfassung und
das, was kein ADR verdient. Grundregel: **Der Standardwert ist der
sicherste**, und wer das System betreibt, entscheidet, ob er ihn lockert.

## 1. Architektur

| # | Entscheidung | Warum | Wo |
|---|---|---|---|
| A1 | Modularer Monolith auf Postgres | Wird in einem Container mit einer Datenbank installiert; die Transaktionen sind lokal | [ADR 0001](adr/0001-monolito-modular-postgres.md) |
| A2 | Jeder Schreibvorgang ist ein registrierter Befehl | Ein einziger Schreibweg: eine einzige Sicherheitsoberfläche und vollständige Nachverfolgbarkeit | [ADR 0002](adr/0002-registro-de-comandos.md) |
| A3 | Lizenz Apache-2.0 | Alle sollen es nutzen können, auch Unternehmen, die Copyleft ablehnen | [ADR 0003](adr/0003-licencia-apache.md) |
| A4 | Sicherheit als Grundprinzip | Kein Löschen in der Datenbank, vier Augen, versiegeltes Audit-Log, CI, die blockiert | [ADR 0004](adr/0004-seguridad-como-eje.md) |
| A5 | Hono + React/Vite als PWA | Leichtgewichtig, eine Sprache, ohne App-Stores installierbar und mit Offline-Warteschlange | [ADR 0005](adr/0005-framework-web.md) |
| A6 | Eigenes Hosting mit Docker Compose | Keine Bindung an einen Anbieter; Umziehen heißt `pg_dump`/`pg_restore` | [ADR 0006](adr/0006-hospedaje.md) |
| A7 | Job-Queue und Outbox in Postgres | Ein Ereignis existiert genau dann, wenn seine Änderung existiert; ein einziger Infrastrukturbaustein | [ADR 0007](adr/0007-worker-de-trabajos-en-postgres.md) |
| A8 | Ein Schema mit RLS pro Organisation und Mandant | Mehrschichtige Verteidigung, ohne Datenbanken zu vervielfachen | [ADR 0008](adr/0008-esquema-unico-con-rls.md) |

## 2. Datenmodell

**Der Bestand ist ein Journal, keine Tabelle, die man bearbeitet.** Jede Saldoänderung
ist eine unveränderliche Bewegung, ausgeführt von `applyMovement`. Jeder Saldo lässt sich
als Summe von Bewegungen erklären, und `check.js` prüft das. Preis: Einen
Fehler zu korrigieren ist eine weitere Bewegung, kein `UPDATE`; dafür kann niemand eine
Fehlmenge „reparieren“, ohne Spuren zu hinterlassen.

**Korrekturen menschlicher Fehler sind eine eigene Kategorie.** `movement.correct`
erzeugt die Gegenbewegung, verknüpft mit der ursprünglichen, mit der Kategorie `human_error`. So
taucht ein Erfassungsfehler in den Kennzahlen weder als Schwund noch als Fehlmenge auf,
was eine konkrete Beschwerde von Nutzerinnen und Nutzern kommerzieller WMS war.

**Nichts wird gelöscht.** Es wird archiviert, über einen Status storniert oder zurückgesetzt. Die Rolle
der App hat weder `DELETE` noch `TRUNCATE`, und jede Tabelle hat Trigger, die beides
ablehnen. Das gilt auch für die Migration: Ein Paket zurückzusetzen archiviert, was es angelegt hat,
und bucht den Bestand mit Gegenbewegungen zurück.

**Der Inhalt einer LPN sind die Salden mit dieser LPN** (keine eigene Tabelle), und ein
einziger Katalog von Ladungsträgertypen dient für Bestand und Verpackung. Eine
LPN liegt auf genau einem Lagerplatz. Details in [procesos/contenedores.md](procesos/contenedores.md).

**Einen Lkw zu beladen bewegt keinen Bestand**: Gepacktes bleibt in der Bereitstellung,
bis es versendet wird; eine Ladung zu stornieren oder wieder zu öffnen hinterlässt keine Bewegungen, die zurückzubuchen wären.
Und ein Auftrag reist vollständig in einer Ladung (siehe offene Punkte). Details in
[procesos/carga.md](procesos/carga.md).

**Benutzerdefinierte Felder in einer eigenen Tabelle** (`custom_field_value`) und nicht in
`attributes`: Tabellen anderer Module müssen nicht geändert werden, jeder Wert speichert,
wer ihn wann gesetzt hat, und er wird pro Mandant isoliert. Details in
[procesos/administracion.md](procesos/administracion.md).

**Berichte ohne SQL der Benutzer zusammenstellbar**: Jede Quelle ist ein festes `FROM` mit
Spalten aus einer Positivliste; der Benutzer wählt Spalten, Filter und Gruppierung.

## 3. Anpassung

**Was einstellbar ist, ist eine mehrstufige Einstellung**, kein fester Wert: Toleranzen,
Verbrauchsfolge, Mindestrestlaufzeit, Temperatur, Vermischungen. Aufgelöst wird vom Spezifischsten
(Artikel in diesem Lager) zum Allgemeinsten (Organisation), und der Bildschirm zeigt,
woher der Wert kommt. So macht ein Distributionszentrum FEFO bei verderblicher Ware und FIFO beim
Rest, ohne Code.

**Eigene Regeln in JSON und in Code, auf denselben Andockpunkten.** JSON
deckt das Übliche ohne Programmieren ab; Code das, was zählen oder vergleichen muss. Eine
Regel fügt nur Einschränkungen hinzu: Sie läuft nach dem Kern und blockiert nie
Zählungen oder Korrekturen, denn die Realität muss sich immer erfassen und ein Fehler
rückgängig machen lassen. Eine blockierende Regel zu aktivieren verlangt standardmäßig eine Freigabe.

**Geprüfte RF-Varianten**: Ein Unternehmen ändert Reihenfolge, Texte und Schritte eines
Terminalbildschirms, kann aber keine Pflichtangabe entfernen und keine Felder erfinden.
Das ist die Antwort auf „Anpassungen, die Abläufe kaputtmachen“.

**Schicht `local` für den Code der installierenden Seite**: erweitert Befehle, ohne
den Kern anzufassen, so lässt sich ohne Konflikte aktualisieren.

## 4. Standardwerte und warum

| Einstellung oder Variable | Standard | Warum | Wie man sie ändert |
|---|---|---|---|
| `security.mfa_required_roles` | `["admin", "*"]` | Ein gestohlenes Administratorkonto ist das schlimmste Szenario; `"*"` deckt Administrationsrollen mit anderem Namen ab | Einstellungen; die Demo schaltet es aus, um schnell testen zu können |
| `security.anomaly_*` (Fenster 15 Min.; 40 Bestandskorrekturen, 20 Archivierungen, 10 Berechtigungsänderungen, 15 Exporte, 20 fehlgeschlagene Anmeldungen) | eingeschaltet | Ein Angreifer mit gestohlenen Zugangsdaten hinterlässt dieses Muster; eine Warnung bremst den Betrieb nicht | Einstellungen pro Organisation; 0 schaltet die jeweilige Prüfung ab |
| `BACKUP_LOCK_MODE` / `BACKUP_RETENTION_DAYS` | `COMPLIANCE` / 35 | Nicht einmal der Kontoschlüssel soll ein Backup vor Ablauf eines Monats löschen können | `.env` des Dienstes `backup-externo` |
| `SETUP_TOKEN` | leer | Die erste Organisation wird über die Konsole angelegt, ohne etwas im Web offenzulegen | `.env` |
| `ai.enabled` | aus | Daten an ein Modell zu schicken entscheidet, wer das System betreibt; außerdem funktioniert es mit lokalem Ollama | Einstellungen und `AI_PROVIDER` |
| `outbound.allocation_strategy` | FIFO | Am häufigsten; FEFO wird pro Klasse oder Lager gesetzt, wo es ein MHD gibt | Einstellungen |
| `outbound.shortage_action` | `ship_partial` | Schicken, was da ist, und Bescheid geben ist das, was die meisten Kunden wollen | Einstellungen oder Kundenrichtlinie |
| `inbound.receive_to_quarantine` | aus | Nur Apotheke und Lebensmittel brauchen das für alles | Einstellungen pro Lager oder Klasse |
| `inbound.temperature_out_of_range_action` | `reject` | Im Zweifel kommt Kühlware außerhalb des Bereichs nicht rein | Einstellungen pro Klasse (`quarantine` für Tiefkühlware) |
| `inventory.adjust_approval_threshold_units` | 50 | Eine große Bestandskorrektur gibt eine andere Person frei | Einstellungen |
| `inventory.adjust_approval_threshold_value` | 10.000 | Dasselbe nach Wert | Einstellungen |
| `rules.activation_requires_approval` | eingeschaltet | Eine blockierende Regel kann den Betrieb stoppen | Einstellungen |
| `rules.eval_budget_ms` | 300 | Eine langsame Regel darf die Lagerhalle nicht ausbremsen | Einstellungen |
| `returns.window_days` | 30 | Außerhalb der Frist wird eine Freigabe verlangt, nicht abgelehnt: Garantien und Schlüsselkunden sind Geschäftsentscheidungen | Einstellungen |
| `SECURITY_DESTRUCTIVE_MAX` | 30 in 10 Min. | Eine Häufung destruktiver Aktionen sperrt den Benutzer | `.env` |
| `WEBHOOK_ALLOW_PRIVATE` | `false` | Verhindert, dass ein Webhook benutzt wird, um ins interne Netz zu gelangen | `.env` |
| Trennungsmatrix für Gefahrstoffe | keine geladen | Hängt von der Norm und den Sicherheitsdatenblättern jedes Betriebs ab; eine Standardmatrix könnte falsch und gefährlich sein | Einlagerungsregeln |
| Abschluss einer Palette außerhalb der Grenzen oder zu schwerer Karton | blockiert | Sicherheit in der Lagerhalle und beim Transport; „schwer nach unten“ warnt nur | Einstellungen für Ladeeinheiten |

## 5. Demo und Handbücher

- Die Daten der Demo sind erfunden; die Produkte in den Branchenszenarien
  sind echt (öffentliche Marke und Darreichungsform, mit Quelle), aber die Barcodes
  sind nicht die echten.
- Vier Branchen haben ein Szenario (`pnpm seed:nicho`): Apotheke, Kühlkette, Mode und
  Autoteile; jede legt ihr Design mit einer erfundenen Marke fest.
- Die Screenshots erstellt die CI, und sie werden im Branch `capturas` gespeichert, nie in
  `main`; wer das Projekt betreut, kopiert sie mit einem normalen Commit.

## 6. Offene Entscheidungen für den Projektinhaber

Die Arbeitsblöcke haben sie nach und nach in ihren Prozessdokumenten hinterlassen. Jede
sagt, woher sie stammt und was vorgeschlagen wird.

| # | Frage | Vorschlag | Herkunft |
|---|---|---|---|
| D1 | Wann wird das Repository öffentlich? | Nach der Markenprüfung (D7) und einer Sicherheitsrunde mit den echten Screenshots | Projektgedächtnis |
| D2 | Apache-2.0 oder AGPL-3.0? Mit Apache könnte jemand eine geschlossene Version als Dienst anbieten | Bei Apache-2.0 bleiben (Verbreitung); der Wechsel ist nur vor der Veröffentlichung einfach | [ADR 0003](adr/0003-licencia-apache.md) |
| D3 | Soll der Barcode pro Mandant (Einkaufszentrum, 3PL) eindeutig sein statt pro Organisation? | Ja für Einkaufszentren; erfordert eine Migration und dass die Suche den Geltungsbereich des Benutzers nutzt | [procesos/escalas.md, 8](procesos/escalas.md#8-entscheidungen-für-den-projektinhaber) |
| D4 | Kommt der Verkauf an der Kasse als eigener Verbrauchsbefehl (ohne Welle) für Läden rein? | Ja, mit einer Integration mit der Kasse alle paar Minuten | [procesos/escalas.md, 8](procesos/escalas.md#8-entscheidungen-für-den-projektinhaber) |
| D5 | RLS pro Mandant auch für Befehle? Heute nur für Abfragen | Im Code lassen (die Befehle müssen den physischen Bestand anderer sehen); erneut prüfen, falls ein Kunde es verlangt | [procesos/escalas.md, 8](procesos/escalas.md#8-entscheidungen-für-den-projektinhaber) |
| D6 | Echte Marken in den Produkten von Demo und Handbüchern oder Datenblätter mit generischer Marke? | Echte Marken mit Quelle beibehalten (sie sind öffentlich) und erfundene Barcodes | [procesos/nichos.md, 11](procesos/nichos.md#11-entscheidungen-für-den-projektinhaber) |
| D7 | Bleiben die erfundenen Marken der Designs (Botica Alameda, Cumbre Fría, Paso Firme, El Pistón, La Cimbra, La Milpa)? | Vor der Veröffentlichung im Markenregister (IMPI, mexikanisches Patent- und Markenamt) suchen | [procesos/nichos.md, 11](procesos/nichos.md#11-entscheidungen-für-den-projektinhaber) |
| D8 | Reihenfolge der nächsten Branchenszenarien | Lebensmittelladen/gemischter Laden, dann Möbel, dann Baustoffe | [procesos/nichos.md, 11](procesos/nichos.md#11-entscheidungen-für-den-projektinhaber) |
| D9 | Priorität der Branchenlücken | Chargenrückverfolgung zuerst (betrifft sechs Branchen), dann Stücke aus mehreren Kartons; GS1-128 wird schon gelesen, nur das Gewicht (AI 310n) fehlt noch | [procesos/nichos.md, 7](procesos/nichos.md#7-was-für-diese-branche-fehlt-alle-branchen-priorisiert) |
| D10 | Welche Palette ist in der Demo die „mexikanische Standardpalette“? | 1200×1000 mm, solange keine Norm oder kein Verband sie festlegt | [procesos/contenedores.md, 10](procesos/contenedores.md#10-offen-ehrlich-gesagt-und-offene-entscheidungen) |
| D11 | Beim Abschluss einer Palette außerhalb der Grenzen und bei zu schweren Kartons blockieren und bei „schwer nach unten“ nur warnen, in allen Branchen? | Ja als Standardwert; jedes Lager passt es an | [procesos/contenedores.md, 10](procesos/contenedores.md#10-offen-ehrlich-gesagt-und-offene-entscheidungen) |
| D12 | Mexikanische Logistikdatenblätter statt US-Marken im Katalog der Ladungsträger? | Ersetzen, falls es öffentliche Datenblätter des Einzelhandels oder der Hersteller gibt | [procesos/contenedores.md, 10](procesos/contenedores.md#10-offen-ehrlich-gesagt-und-offene-entscheidungen) |
| D13 | Wer bekommt die Berechtigung `approval.high_value` (Inventurdifferenzen mit hohem Wert)? Heute nur admin | Die Rolle „Gerencia de inventario“ (Bestandsleitung) mit dieser Berechtigung anlegen | [procesos/inventario.md, 5](procesos/inventario.md#5-offen-für-eine-nächste-runde-ehrlich-gesagt) |
| D14 | VAS-Aufgaben und Klärungsaufgaben im Wareneingang in der allgemeinen Warteschlange `wms.task` zusammenführen? | Ja, in einer Runde, die `task.kind` um `extend_in_check` erweitert | [procesos/devoluciones-vas.md, 5](procesos/devoluciones-vas.md#5-offen-für-eine-weitere-runde-ehrlich-gesagt) und [procesos/entradas.md, 8](procesos/entradas.md#8-offen-für-eine-nächste-runde-ehrlich-gesagt) |
| D15 | Einen Auftrag auf mehrere Lkw aufteilen (Versand pro Ladungsträger)? | Ja, das ist die meistgewünschte Lücke beim Beladen; betrifft `shipment.ship` | [procesos/carga.md, 4](procesos/carga.md#4-offen-für-eine-weitere-runde-ehrlich) |
| D16 | Carta Porte (CFDI mit Ergänzung; mexikanischer elektronischer Frachtbrief) aus dem WMS ausstellen? | Nein: Das wird mit dem Rechnungssystem oder einem PAC (zugelassener Zertifizierungsdienstleister) integriert; das WMS liefert die Versanddaten | [procesos/carga.md, 4](procesos/carga.md#4-offen-für-eine-weitere-runde-ehrlich) |
| D17 | Leistungsbewertung und Anreize in der Personalleistung? | Nicht standardmäßig: Das entscheidet jedes Unternehmen selbst, und es hat arbeitsrechtliche Folgen | [procesos/labor.md](procesos/labor.md#offen-ehrlich-gesagt) |
| D18 | Hosting-Rezepte mit konkreten Anbietern im README? | Ja, mit echten Grenzen und Abrufdatum, ohne einen zu empfehlen (die Entscheidung liegt bei denen, die das System betreiben) | README, [ADR 0006](adr/0006-hospedaje.md) |

## 7. Technische offene Punkte, die man kennen sollte

Das sind keine offenen Entscheidungen, sondern erkannte Arbeit; jedes Prozessdokument
hat seinen Abschnitt „Pendiente“ (offen) mit den Details. Die mit der größten Wirkung:

- Vorwärts-Chargenrückverfolgung in einer Abfrage (Rückruf in Stunden).
- Gewicht (AI 310n) aus GS1-128 lesen; Charge, MHD, Seriennummer, Menge und SSCC werden schon gelesen.
- Stücke aus mehreren Kartons (Möbel, Haushaltsgeräte).
- Zählung von Salden mit LPN, Seriennummer oder anderen Status als verfügbar.
- Dringender Nachschub und Zählung, automatisch ausgelöst aus `pick.confirm`.
- Saldo nach Gewicht für Artikel mit variablem Gewicht.
- Kontinuierliche Temperaturaufzeichnung der Kühlräume.
- E2E-Tests auf einem echten Telefon mit dem Laden mit 4.000 Artikeln.
