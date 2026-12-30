<!-- fuente: docs/procesos/inventario.md 2912454442be -->
# Bestandskontrolle: Zählungen, Korrekturen, Status, Sperren, Umlagerungen und Nachschub

[Español](../../procesos/inventario.md) · [English](../../en/procesos/inventario.md) · [简体中文](../../zh-CN/procesos/inventario.md) · [日本語](../../ja/procesos/inventario.md) · [Português](../../pt-BR/procesos/inventario.md) · **Deutsch**

Dieses Dokument beschreibt die Prozesse der Bestandskontrolle, die ein echtes Lager braucht, wie sie
sich verhalten, wenn in der Lagerhalle etwas schiefgeht, und was almacen-abierto abdeckt. Es ist aus der
Erfahrung mit Implementierungen geschrieben: Wichtig ist nicht der Normalfall, sondern was passiert, wenn
die Zählung nicht aufgeht, der Lkw unvollständig ankommt oder jemand sich vertippt hat.

Grundsatz, der den ganzen Block durchzieht: **Ein menschlicher Fehler wird korrigiert, ohne als Fehlmenge
zu enden, und alles bleibt im Audit-Log.** Nichts wird gelöscht; es wird mit einer an das Original
geknüpften Bewegung rückgängig gemacht, freigegeben, abgeschlossen oder archiviert.

## 1. Prozesskatalog

### 1.1 Vollständige Inventur (Jahresinventur oder Inventur einer Zone)

- **Was es ist:** alle Lagerplätze eines Lagers oder einiger Zonen bei angehaltenem Betrieb zählen.
- **Wer:** Die Schichtleitung bereitet vor und schließt ab; das Lagerpersonal zählt; eine andere Person gibt große Differenzen frei.
- **Varianten:** ganzes Lager oder nach Zonen; blind (der Normalfall) oder mit sichtbarer Menge.
- **Schritte:** offene Arbeit (Kommissionierung, Einlagerung, Nachschub) abschließen oder abbrechen → Lagerplätze einfrieren →
  zählen (auch die leeren) → Differenzen nachzählen → Differenzen übernehmen oder ablehnen → abschließen und wieder freigeben.
- **Ausnahmen:**
  - Auf den einzufrierenden Lagerplätzen gibt es offene Arbeit → wird ohne ausdrückliche Bestätigung nicht eingefroren.
  - Jemand versucht, auf einem eingefrorenen Lagerplatz umzulagern, anzunehmen oder zu kommissionieren → die Datenbank verhindert es mit
    einer klaren Meldung (nur die Korrekturen der Inventur selbst gehen durch).
  - Zwei Stichtagsinventuren auf denselben Lagerplätzen → nicht erlaubt.
  - Beim Abschluss sind Lagerplätze ungezählt → der Abschluss wird ohne Bestätigung abgewiesen; die ungezählten
    werden im Audit-Log aufgeführt.
  - Es gibt noch unentschiedene Differenzen → wird nicht abgeschlossen.
  - Die Inventur wird verschoben → sie wird abgebrochen: Aufgaben werden storniert, nicht übernommene Differenzen verworfen und die Lagerplätze wieder freigegeben.
- **Konfiguriert:** Zonen, blind/sichtbar, Toleranzen für die Nachzählung und Freigabeschwellen (siehe 1.6).

### 1.2 Permanente Inventur nach ABC-Programm

- **Was es ist:** jeden Artikel in einer Häufigkeit nach seiner Klasse zählen: A (hohe Umschlagshäufigkeit) öfter, C seltener.
- **Wer:** Die Schichtleitung legt das Programm fest; das System erzeugt die Zählungen des Tages; das Lagerpersonal zählt.
- **Varianten:** nach Lagerplätzen, Zone, Artikeln oder Klasse; Höchstzahl an Lagerplätzen pro Tag.
- **Ausnahmen:**
  - Falsch definiertes Programm (A seltener als B) → wird abgewiesen.
  - Zweimal am selben Tag erzeugen → keine Duplikate.
  - Mehr Fällige als Tageskapazität → es wird bis zur Grenze genommen; der Rest bleibt fällig und kommt später dran.
  - Nie gezählter Artikel → ist sofort dran.
- **Konfiguriert:** Tage pro Klasse, Zeitfenster für die ABC-Berechnung, Höchstzahl an Lagerplätzen pro Tag, blind.

### 1.3 Durch Ereignisse ausgelöste Zählung

- **Ereignisse:** Lagerplatz beim Kommissionieren leer, Bestand bei null, Bestand unter dem Minimum, Differenz beim Kommissionieren
  (Fehlmenge), Übermenge bei einer Umlagerung und auf Anforderung der Schichtleitung.
- **Ausnahmen:** Auf dem Lagerplatz ist schon eine Zählung offen → keine Duplikate; das Ereignis ist für dieses
  Lager oder diese Zone ausgeschaltet → wird nicht angelegt; einzelne Zählungen (die eine Fehlmenge beim Kommissionieren anlegt) werden an den Ereignisplan
  des Tages gehängt, damit sie erfasst werden können.
- **Konfiguriert:** welche Ereignisse pro Organisation, Lager oder Zone aktiv sind.

### 1.4 Blinde Zählung oder mit sichtbarer Menge, und Nachzählung

- Blind: Wer zählt, sieht nicht, was im System steht (verhindert „so zählen, dass es aufgeht“).
- Mit sichtbarer Menge: schneller für Kontrollen; das Ergebnis liefert Systemmenge und Differenz.
- **Nachzählung:** Überschreitet die Differenz die Toleranz (Einheiten oder Wert), wird eine blinde Nachzählung
  **durch eine andere Person** angefordert. Bleibt auch bei der Nachzählung eine Differenz, entscheidet die Schichtleitung.
- **Ausnahmen:** Wer zuerst gezählt hat, versucht nachzuzählen → wird abgewiesen (konfigurierbar); Artikel mit Charge
  ohne Charge gezählt → wird abgewiesen; eine Charge taucht auf, die das System nicht kannte → wird erfasst.

### 1.5 Bestandsgenauigkeit (IRA)

- **IRA nach Positionen:** exakte Positionen (innerhalb der Toleranz in %) geteilt durch gezählte Positionen.
- **Genauigkeit in Einheiten und Wert:** 1 − Σ|Differenz| / Σ System.
- Pro Lager, Zone oder zählender Person im gewählten Zeitraum. Nur das Endergebnis jeder
  Zählung zählt (der erste Versuch, der eine Nachzählung ausgelöst hat, wird nicht doppelt gezählt).

### 1.6 Freigabe von Differenzen und Korrekturen nach Menge und Wert

- **Stufe 1:** Überschreitet die Differenz die Schwelle in Einheiten oder Wert (Stückkosten × Einheiten),
  gibt eine andere Person mit der Berechtigung für den Befehl frei.
- **Stufe 2:** Oberhalb einer zweiten Schwelle braucht die freigebende Person zusätzlich die Berechtigung
  `approval.high_value` (zum Beispiel die Lagerleitung). Gibt jemand ohne diese Berechtigung frei, wird nichts ausgeführt, und die
  Anfrage bleibt offen.
- **Ablehnen:** Die Differenz wird verworfen (das System bleibt unverändert), mit Notiz, wahlweise mit Nachzählung.
- **Konfiguriert (mehrstufig):** Stückkosten (Artikel, Klasse, Mandant), Schwellen in Einheiten und Wert für
  beide Stufen (Organisation, Lager, Klasse, Artikel).

### 1.7 Bestandskorrekturen und ihre Umkehrung

- **Gründekatalog** pro Organisation oder pro Lager (der des Lagers ersetzt ihn): Jeder Grund gibt seine
  Kategorie an (Schwund, Schaden, Fund, menschlicher Fehler, Zähldifferenz, betrieblich), ob er nur erhöht, nur
  verringert oder beides, und ob er immer eine Freigabe braucht.
- **Ausnahmen:** Abgangsgrund zum Erhöhen verwendet → wird abgewiesen; Grund außerhalb des Katalogs, wenn das
  Lager ihn verlangt → wird abgewiesen; Freitext ohne Kategorie → die Kategorie wird verlangt.
- **Umkehrung einer falschen Korrektur:** `movement.correct` macht die ursprüngliche Bewegung rückgängig (und erfasst wahlweise
  die richtige). Der Korrekturbericht markiert das Paar und **rechnet es nicht in den Nettoschwund ein**, sodass ein
  Erfassungsfehler nicht als Fehlmenge erscheint.

### 1.8 Bestandsstatus

- Status: verfügbar, Quarantäne, beschädigt, gesperrt, **in Prüfung**.
- Statuswechsel an Ort und Stelle, mit Grund, im Audit-Log. Zurück auf verfügbar setzt eine **andere Person**
  als die, die gesperrt hat (konfigurierbar).

### 1.9 Sperren

- Nach Charge, Artikel (wahlweise eines Mandanten), Mandant oder Lagerplatz, in einem Lager oder in allen.
- Gesperrtes wird **weder Aufträgen zugeteilt noch als Quelle für Nachschub verwendet**, auch nicht, was nach
  der Sperre ankommt (die Regel lebt in der Datenbank: `wms.stock_on_hold`).
- **Ausnahmen:** Bereits Zugeteiltes sperren → es wird gemeldet, wie viel und wo (die Zuteilung wird nicht von selbst aufgehoben);
  doppelte Sperre → wird abgewiesen; Freigabe durch die Person, die gesperrt hat → wird abgewiesen (Vier-Augen-Prinzip, auch in der Datenbank).
- `lot.hold` / `lot.release` sind Sperren vom Typ Charge.

### 1.10 Umlagerungen zwischen Lagern

- **Ablauf:** Umlagerungsauftrag → Versand vom Quelllager auf den **Transit**-Lagerplatz des Quelllagers (eine LPN pro
  Umlagerung, im Bestand sichtbar) → Annahme im Ziellager gegen den Auftrag → Abschluss mit erklärten Differenzen.
- **Ausnahmen:**
  - Annehmen vor dem Versand oder mehr versenden als die Position → wird abgewiesen.
  - Es kommt weniger an: Beim Abschluss wird es als **Transitverlust** erklärt (Schwund, mit Freigabe nach Wert) oder als
    **Rückkehr zum Quelllager** (geht auf einen Lagerplatz des Quelllagers zurück).
  - Es kommt beschädigt an → geht im Ziellager mit Status beschädigt ein und bleibt an der Position.
  - Es kommt mehr an → geht im Ziellager als Fund ein, bleibt an der Position, und **der Quell-Lagerplatz soll
    gezählt werden** (fast immer ist es dort ein Erfassungsfehler).
  - Es kommt ein Artikel an, der nicht zur Umlagerung gehört → wird abgewiesen, mit dem Hinweis, ihn als Fund zu erfassen.
  - Eine bereits versendete Umlagerung stornieren → nein; sie wird mit Erklärung abgeschlossen.
- **Wer:** Das Quelllager versendet; das Ziellager nimmt per RF an („Umlagerung annehmen“); die Schichtleitung schließt ab.

### 1.11 Administrative Änderungen

- **Mandantenwechsel (3PL):** überträgt Bestand von einem Kunden auf einen anderen, ohne ihn zu bewegen; immer mit Freigabe;
  verlangt, dass der Artikel im Katalog des neuen Mandanten existiert; behält Charge und MHD.
- **Chargenattribute:** korrigiert MHD oder Herstellungsdatum mit Vorher/Nachher im Audit-Log; ein Artikel mit
  MHD-Pflicht darf nicht ohne Datum bleiben; das Herstellungsdatum darf nicht nach dem MHD liegen.
- **LPN:** neu etikettieren (neuer Code, gleicher Inhalt), teilen (inklusive loser Bestand auf Palette bringen),
  zusammenführen (nicht, wenn Einheiten zugeteilt sind).
- **Zusammenlegung:** Vorschläge für halb leere Reservelagerplätze mit demselben Artikel, derselben Charge und demselben
  Mandanten sowie eine Umlagerungsaufgabe, die per RF bestätigt wird.

### 1.12 Nachschub für Kommissionierplätze

- **Min/Max** (gab es schon) mit zwei Verbesserungen: Ist der Lagerplatz leer, wird die Aufgabe **dringend**; mit
  **ganzem Karton** wird die Menge auf Kartons gerundet.
- **Dringend auf Anforderung:** `replenish.urgent` für einen Lagerplatz (zum Beispiel, wenn er beim Kommissionieren leer wird); erhöht
  die Priorität dessen, was schon unterwegs war, statt zu duplizieren.
- **Ausnahmen:** keine Quelle mit Bestand → wird gemeldet und das Ereignis `replenish.no_source` ausgelöst; die Quelle
  hatte beim Bestätigen nicht das Erwartete (`replenish.short`) → es wird umgelagert, was da ist, eine Zählung der Quelle angefordert und
  eine andere Quelle gesucht; Gesperrtes, in Zählung Befindliches und Eingefrorenes ist nie Quelle.

## 2. Öffentliche Quellen

Nur, um die Prozesse zu verstehen; weder Text noch Seiten noch Code wurden kopiert.

1. NetSuite, *Using inventory control software for cycle counting*: ABC-Häufigkeiten, Zählungen nach Ereignis
   (unter der Schwelle, Fehlmenge beim Kommissionieren) und IRA-Formeln. https://www.netsuite.com/portal/resource/articles/inventory-management/using-inventory-control-software-for-cycle-counting.shtml
2. Infor WMS, *Using inventory holds*: Sperren nach Lagerplatz und ihre Wirkung auf die Zuteilung.
   https://docs.infor.com/wms/2026.x/en-us/wmsolh/xgr1612893982995.html
3. Infor, *Transfer exception receipts*: Fehlmengen, Übermengen und Beschädigtes bei der Annahme einer Umlagerung.
   https://docs.infor.com/sxe/2021.x/en-us/sxolh/fcx1503926159209.html
4. SAP Help, *Stock transfer between plants in two steps*: sichtbarer Transitbestand zwischen Warenausgang und Wareneingang.
   https://help.sap.com/doc/0065bd534f22b44ce10000000a174cb4/2.6/en-US/c1d5bb53707db44ce10000000a174cb4.html
5. Microsoft Learn, *Perform quarantine management*: aus Qualitätsgründen gesperrter Bestand und seine Freigabe.
   https://learn.microsoft.com/en-us/training/modules/configure-work-quality-control-dyn365-supply-chain-mgmt/6-quarantine
6. Microsoft Learn, *Replenishment overview*: Min/Max, nach Wellenbedarf, sofort und Nachschubeinheit.
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/replenishment
7. AccountingTools, *Inventory count procedure*: Vorbereitung, Bewegungen einfrieren, Zählteams und Abgleich.
   https://www.accountingtools.com/articles/inventory-count-procedure

## 3. Lückenmatrix

Stand **vorher** gegen den Basis-Branch (Commit 4703d90) und **nachher** mit diesem Block. Die Tests stehen in
`apps/server/test/inventario.test.ts` (außer wo angegeben).

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Permanente Inventur nach Lagerplatz, Zone, Artikel, ABC | erfüllt | erfüllt | `count.plan_create`; counts.test |
| Blinde Zählung | erfüllt | erfüllt | counts.test |
| Zählung mit sichtbarer Menge | teilweise (nur beim Beenden) | erfüllt (vor dem Zählen und beim Beenden) | `view.count_task`, Test „cantidad a la vista“ |
| Nachzählung bei Überschreiten der Toleranz in Einheiten | erfüllt | erfüllt | counts.test |
| Nachzählung nach Toleranz im Wert | fehlt | erfüllt | `count.recount_tolerance_value` |
| Nachzählung durch eine **andere Person** | fehlt | erfüllt (konfigurierbar) | counts.test, Test „reconteo por la misma persona“ |
| ABC-Programm mit Häufigkeiten und Kalender | fehlt | erfüllt | `count.program_set`, `count.program_generate`, `view.count_calendar` |
| Zweimal am selben Tag erzeugen | — | keine Duplikate | Test „programa“ |
| Tagesgrenze an Lagerplätzen | fehlt | erfüllt | Test „programa“ |
| Stichtagsinventur bei angehaltenem Betrieb | fehlt | erfüllt | `count.physical_start`, Trigger `count_freeze` |
| Umlagern/korrigieren auf eingefrorenem Lagerplatz | fehlt (Einfrieren gab es nicht) | in der Datenbank gesperrt | Test „inventario físico“ |
| Einfrieren bei offener Arbeit | — | ohne Bestätigung abgewiesen | Test „inventario físico“ |
| Abschluss mit ungezählten Lagerplätzen oder offenen Differenzen | fehlt | abgewiesen / Bestätigung | `count.plan_close` |
| Zählung abbrechen und wieder freigeben | fehlt | erfüllt | `count.plan_cancel` |
| Zählung nach Ereignis (leer beim Kommissionieren, Bestand null, unter Minimum) | fehlt | erfüllt | `count.trigger`, `count.scan_triggers` |
| Durch Fehlmenge beim Kommissionieren angelegte Zählung (ohne Plan) | **Fehler**: ließ sich nicht erfassen (Plan Pflicht) | erfüllt | Test „conteo suelto“ |
| Ereignis per Konfiguration ausgeschaltet | — | erfüllt | `count.event_triggers` |
| Freigabe von Differenzen nach Menge | erfüllt (Summe des Plans) | erfüllt (pro Position oder Summe) | `count.apply_variances` mit `resultIds` |
| Freigabe nach Wert | fehlt | erfüllt | Test „valor del ajuste“ |
| Freigabe Stufe 2 (`approval.high_value`) | fehlt | erfüllt | Tests der Stufe 2 bei Korrektur und Zählung |
| Differenz ablehnen (mit Nachzählung) | fehlt | erfüllt | `count.reject_variances` |
| IRA nach Zone und Person, in Einheiten und Wert | teilweise (globale KPI) | erfüllt | `view.count_accuracy` |
| Gründekatalog pro Ebene | fehlt (Freitext) | erfüllt | `inventory.reason_set`, `view.adjust_reasons` |
| Grund mit Richtung und Freigabepflicht | fehlt | erfüllt | Test „motivo“ |
| Katalog pro Lager verlangen | fehlt | erfüllt | `inventory.require_reason_catalog` |
| Umkehrung einer falschen Korrektur ohne Nettoschwund | teilweise (wurde rückgängig gemacht, der Bericht zählte es) | erfüllt | `view.adjustments` (`netByCategory`) |
| Status „in Prüfung“ | fehlt | erfüllt | Migration 070, Statustest |
| Gesperrten Status durch andere Person freigeben | fehlt | erfüllt (konfigurierbar) | Statustest |
| Sperre nach Charge | teilweise (ohne Vier-Augen-Prinzip) | erfüllt | `lot.hold` / `lot.release` |
| Sperre nach Artikel, Mandant, Lagerplatz | fehlt | erfüllt | `inventory.hold_place` |
| Gesperrtes wird nie zugeteilt (auch was später ankommt) | teilweise (nur Charge) | erfüllt | Test „retenido por artículo“ |
| Gesperrtes ist keine Quelle für Nachschub | teilweise (nur Charge) | erfüllt | `replenish.ts` |
| Hinweis bei Sperre auf bereits Zugeteiltes | fehlt | erfüllt | Test „retención por lote“ |
| Umlagerung: Auftrag, Versand, sichtbarer Transit | fehlt | erfüllt | `inventory.transfer_*`, Test „traspasos“ |
| Umlagerung: Fehlmenge (Verlust mit Freigabe / Rückkehr zum Quelllager) | fehlt | erfüllt | Test „traspasos“ |
| Umlagerung: beschädigt, Übermenge, fremder Artikel | fehlt | erfüllt | Test „traspasos“ |
| Umlagerung: Übermenge fordert Zählung im Quelllager an | fehlt | erfüllt | Test „traspasos“ |
| Mandantenwechsel mit Freigabe | fehlt | erfüllt | `inventory.owner_change` |
| MHD-Korrektur im Audit-Log | fehlt | erfüllt | `inventory.lot_update` |
| LPN neu etikettieren, teilen (auf Palette bringen), zusammenführen | fehlt | erfüllt | `inventory.lpn_*` |
| Halb leere Lagerplätze zusammenlegen | fehlt | erfüllt | `view.consolidation`, `inventory.consolidation_task` |
| Nachschub Min/Max | erfüllt | erfüllt | counts.test |
| Dringender Nachschub (leerer Platz / auf Anforderung) | fehlt | erfüllt | `replenish.urgent`, Priorität 5 |
| Nachschub in ganzen Kartons | fehlt | erfüllt | `case_qty` |
| Nachschub ohne Quelle | fehlt (stillschweigend) | erfüllt (Liste + Ereignis) | `noSource`, `replenish.no_source` |
| Quelle ohne Bestand beim Bestätigen | fehlt | erfüllt | `replenish.short` |
| Seite für die Schichtleitung | fehlt | erfüllt | `/control` (`Control.tsx`) |
| RF: Zählen / Nachzählung | erfüllt / teilweise | erfüllt (zeigt Grund, Nachzählung und Systemmenge, wenn nicht blind) | `RfRunner.tsx` |
| RF: Umlagerung annehmen | fehlt | erfüllt | Ablauf `transfer_receive` in `ui.ts` |
| RF: Quelle ohne Bestand beim Nachschub | fehlt | erfüllt | Button in `RfRunner.tsx` |

## 4. Neue Konfiguration (mehrstufig)

| Einstellung | Standard | Ebenen |
|---|---|---|
| `inventory.unit_cost` | 0 | Org, Mandant, Klasse, Artikel |
| `inventory.adjust_approval_threshold_value` | 10.000 | Org, Lager, Klasse, Artikel |
| `inventory.high_approval_threshold_units` / `_value` | 500 / 100.000 | Org, Lager, Klasse, Artikel |
| `inventory.require_reason_catalog` | nein | Org, Lager |
| `inventory.release_requires_other_person` | ja | Org, Lager |
| `count.recount_by_other_person` | ja | Org, Lager, Zone |
| `count.recount_tolerance_value` | 0 (aus) | Org, Lager, Klasse, Artikel |
| `count.event_triggers` | alle außer manuell | Org, Lager, Zone |
| `count.accuracy_tolerance_pct` | 0 | Org, Lager, Klasse, Artikel |

## 5. Offen für eine nächste Runde (ehrlich gesagt)

- **Automatisches Auslösen in Echtzeit:** Die Zählungen nach Ereignis entstehen über `count.trigger` (den jeder
  aufrufen kann) oder den Durchlauf `count.scan_triggers`; es fehlt, ihn als periodischen Job
  in der Warteschlange einzuplanen und aus `pick.confirm` aufzurufen, wenn ein Lagerplatz leer wird (outbound.ts gehört zu einem anderen Block).
- **Dringender Nachschub aus der Kommissionierung:** `replenish.urgent` gibt es, aber `pick.confirm` ruft ihn noch nicht
  von selbst auf, wenn der Platz leer wird. Es fehlt außerdem der Nachschub **nach Wellenbedarf** in ganzen Kartons (heute nutzt die
  Welle, was da ist; Min/Max berücksichtigt den freigegebenen Bedarf nicht).
- **Zählung von Beständen mit Seriennummer, LPN oder anderem Status als verfügbar:** `count.submit` vergleicht nur
  verfügbaren Bestand ohne Seriennummer und LPN. Eine Stichtagsinventur korrigiert weder Quarantäne noch Beschädigtes noch Paletten mit LPN.
- **Einfrieren und Zuteilung:** Solange eine Stichtagsinventur offen ist und der Lagerplatz schon gezählt wurde, könnte die Zuteilung
  dort reservieren (eine Reservierung ist keine Bewegung); die Kommissionierung schlägt bis zum Abschluss fehl. Lagerplätze
  aus eingefrorenen Plänen sollten in `allocateOrder` ausgeschlossen werden.
- **Sperren auf bereits Zugeteiltes:** Es wird gemeldet, aber es gibt keinen Befehl, um Zuteilungen gesammelt aufzuheben.
- **Nachzählung durch eine andere Person in der Aufgabenliste:** wird beim Erfassen geprüft; `view.my_tasks`
  (tasks.ts) zeigt die Nachzählung noch der Person, die zuerst gezählt hat.
- **Stückkosten:** leben als mehrstufige Einstellung `inventory.unit_cost`. Bekommt der Artikelkatalog
  ein Kostenfeld, sollte zuerst dort gelesen werden.
- **Berechtigungen:** Das Lagerpersonal kann Umlagerungen annehmen und Quellen ohne Bestand melden; auf Palette bringen und LPN teilen
  blieb der Schichtleitung vorbehalten. Die Berechtigung `approval.high_value` steckt in keiner Grundrolle außer Admin
  (`*`); sie muss den zuständigen Personen gegeben werden.
- **Etikett der neu etikettierten LPN:** Der Codewechsel druckt das neue Etikett nicht.
