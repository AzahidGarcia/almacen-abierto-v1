<!-- fuente: docs/procesos/ubicaciones.md 9ae424c3f0fd -->
# Lagerplätze und Artikel: Recherche, Lücken und Stand

[Español](../../procesos/ubicaciones.md) · [English](../../en/procesos/ubicaciones.md) · [简体中文](../../zh-CN/procesos/ubicaciones.md) · [日本語](../../ja/procesos/ubicaciones.md) · [Português](../../pt-BR/procesos/ubicaciones.md) · **Deutsch**

Block: Konfiguration der Lagerplätze (die physische „Karte“ des Lagers) und der Artikelstammdaten, dazu die Regeln, die entscheiden, was wohin darf. Er ist die Grundlage aller anderen Prozesse: Weiß ein Lagerplatz nicht, wie viel er trägt, welche Temperatur er hat oder ob er gesperrt ist, dann laufen Annahme, Einlagerung, Kommissionierung und Zählung blind, und das System funktioniert nur im Normalfall.

Branch: `bloque-ubicaciones`. Tests des Blocks: `apps/server/test/ubicaciones.test.ts` (26 Tests). Regeln zentral in `apps/server/src/core/location-rules.ts`, aufgerufen von `applyMovement` (`core/inventory.ts`) und vom Einlagerungsvorschlag (`core/putaway.ts`).

---

## 1. Prozesskatalog

### 1.1 Das Lager modellieren (Hierarchie)

**Was es ist.** Das Gebäude als Baum beschreiben: Lager > Zone > Gang > Regal oder Regalfeld > Ebene > Fach. Der Lagerplatzcode ist die „Adresse“, die aufs Etikett gedruckt und in der Lagerhalle gescannt wird, und er muss sich ohne System lesen lassen (A-12-03-02: Gang A, Regalfeld 12, Ebene 3, Fach 2).

**Wer.** Implementierung oder Systemadministration beim Start; Lagerleitung, wenn eine Halle umgebaut wird oder Regale dazukommen.

**Varianten, die man in der Halle sieht.**
- Nummerierung mit Nullen (A-01-02) oder ohne; Ebenen mit Zahl oder Buchstabe (A-01-C-02).
- Gänge mit gerader und ungerader Seite (links gerade, rechts ungerade), damit der Weg im Gang im Zickzack läuft.
- Schlangenlinie: Ein Gang wird hin durchlaufen, der nächste zurück, damit man nicht bei jedem Gang zum Kopfende zurückmuss.
- Andere Reihenfolge fürs Kommissionieren als fürs Einlagern (zum Beispiel von hinten nach vorn einlagern und von vorn nach hinten kommissionieren).
- Lücken in der Nummerierung lassen (Gang 10, 20, 30), um ohne Umnummerieren zu wachsen.
- Einzelne Lagerplätze, die nicht dem Muster folgen: Tore, Bereitstellung, Quarantäne, Retouren, virtuelle (im Transit, Schwund in Klärung).

**Was konfiguriert wird.** Maske des Codes und ihre Auffüllung, Bereiche pro Segment, Laufrichtung, Startsequenz (um eine Halle fortzusetzen), Nutzung (Reserve, Kommissionierung, Wareneingang, Bereitstellung, Versand, Retouren, Quarantäne, virtuell) und physischer Typ.

**Ausnahmen.**
- Die Maske erzeugt doppelte Codes (ein Platzhalter fehlt): wird abgewiesen, bevor etwas angelegt wird.
- Über bestehende Lagerplätze erzeugen: Sie werden übersprungen, und es wird gemeldet, wie viele.
- Versehentlich riesige Erzeugung (eine Null zu viel): Obergrenze pro Vorgang und Vorschau mit der Gesamtzahl.
- Eine Halle mit Bestand umnummerieren: Der Code eines Lagerplatzes mit Bestand wird weder gelöscht noch geändert; er wird leer archiviert und der neue angelegt (offen: Befehl zum „Umbenennen“, der den ganzen Inhalt mitbewegt).

### 1.2 Lagerplatztypen und physische Eigenschaften

**Was es ist.** Jeder Lagerplatz hat eine physische Form (einfacher Palettenplatz, doppeltief, Karton, Fachboden, Boden oder Bulk, Durchlaufregal, Bereitstellung, Tor, Quarantäne, Retouren, virtuell) und nutzbare Maße (Höhe, Breite, Tiefe). Daraus ergeben sich seine Kapazitäten: Einheiten, Gewicht, Volumen und „wie viele Paletten passen“.

**Wer.** Lagerplanung oder Implementierung; Schichtleitung, wenn sie einen falsch angelegten Lagerplatz korrigiert.

**Ausnahmen.**
- Umlagern auf einen Lagerplatz, der nach Einheiten, Gewicht, Volumen oder Paletten voll ist.
- Eine angebrochene Palette belegt den Platz einer ganzen Palette (1,2 Paletten belegen 2 Plätze).
- Der Artikel hat in den Stammdaten kein Gewicht und keine Maße: Das Lager entscheidet, ob das abgewiesen wird (streng) oder nicht zur Grenze zählt.
- Die Kapazität eines Lagerplatzes senken, auf dem schon mehr liegt als der neue Wert: erlaubt, aber mit Warnung, denn der physische Bestand verschwindet nicht.

### 1.3 Inhaltsbeschränkungen (Mischungen)

**Was es ist.** Regeln, was auf demselben Lagerplatz zusammen liegen darf: verschiedene Artikel, verschiedene Chargen, verschiedene MHD, verschiedene Mandanten (3PL). Das verhindert zum Beispiel, dass jemand beim Kommissionieren die falsche Charge nimmt oder dass die Ware zweier Kunden eines 3PL verwechselt wird.

**Wer.** Implementierung, mit dem Kunden; bei 3PL verlangt es der Vertrag.

**Ausnahmen.**
- Mandanten mischen, wo es nicht erlaubt ist.
- MHD desselben Artikels mischen, wo es nicht erlaubt ist (dasselbe Datum in einer anderen Charge geht).
- Chargen oder Artikel mischen, wo es nicht erlaubt ist.

### 1.4 Verträglichkeit von Produkt und Lagerplatz

**Was es ist.** Das Produkt stellt Bedingungen an den Lagerplatz.
- **Temperatur:** Umgebung, gekühlt, tiefgekühlt. Gekühlte Ware verdirbt bei Umgebungstemperatur; Ware für Umgebungstemperatur kann im Tiefkühlbereich ebenfalls Schaden nehmen.
- **Kontrollpflichtiges:** kontrollpflichtige Arzneimittel (und allgemein hochwertige Ware) nur in Käfig oder Tresor mit Zugangsbeschränkung. Die Gesundheitsvorschrift verlangt gekennzeichnete, zugangsbeschränkte und getrennte Bereiche für Quarantäne, Abgelehntes und Abgelaufenes.
- **Gefahrgut:** Jeder Artikel hat eine Gefahrenklasse; manche Klassen dürfen nicht zusammen lagern (zum Beispiel Oxidationsmittel neben Entzündbarem, Säuren neben Laugen). Bei manchen Paaren genügt ein getrennter Lagerplatz; andere müssen in verschiedenen Zonen liegen. Außerdem erlauben viele Lager Gefahrgut nur auf geeigneten Lagerplätzen (Schränke, Käfige oder Lagerräume mit Auffangwanne).

**Wer.** Die Verantwortlichen für Qualität oder Arbeitssicherheit legen die Trennungstabelle auf Grundlage der Sicherheitsdatenblätter und der geltenden Vorschrift fest; die Implementierung lädt sie.

**Ausnahmen.**
- Gekühltes oder Tiefgekühltes auf einem Lagerplatz mit Umgebungstemperatur (und umgekehrt).
- Kontrollpflichtiges außerhalb eines kontrollierten Lagerplatzes.
- Unverträgliches Gefahrgut auf demselben Lagerplatz oder in derselben Zone.
- Gefahrgut auf einem nicht geeigneten Lagerplatz.
- Kühlkettenware, die über das Tor im Wareneingang oder die Bereitstellung läuft: Das sind Durchgangsplätze, die nicht auf Temperatur geprüft werden; die Regel gilt in Reserve, Kommissionierung, Quarantäne und Retouren.
- Eine neue Unverträglichkeit wird erklärt, wenn die Ware schon zusammen liegt: Das System meldet, wo, damit sie getrennt wird.

### 1.5 Fester Platz (Slot)

**Was es ist.** Ein Kommissionierplatz, der einem Artikel zugewiesen ist, mit Minimum und Maximum. Fällt er unter das Minimum, wird aus der Reserve nachgefüllt. Typisch für Laden, Apotheke und E-Commerce mit hohem Umschlag.

**Wer.** Lagerplanung (Slotting) und Schichtleitung.

**Ausnahmen.**
- Einen anderen Artikel in den Platz eines Artikels legen: wird abgewiesen.
- Einen Lagerplatz zuweisen, auf dem noch andere Artikel liegen: wird abgewiesen, bis er leer ist.
- Zwei Artikel streiten um denselben exklusiven Platz: wird abgewiesen.
- Einen festen Platz entfernen: Er bekommt auch keinen Nachschub mehr (oder die Regel bleibt, wenn gewünscht).

### 1.6 Lagerplatzsperren

**Was es ist.** Einen Lagerplatz vorübergehend und mit Grund aus dem Betrieb nehmen: beschädigt (verbogener Träger, kaputter Boden), Zählung, Wartung, Qualität, Sicherheit. Gesperrt werden können Zugänge, Abgänge, beides, oder er wird eingefroren.

**Wer.** Die Schichtleitung sperrt; Schichtleitung oder Qualität entsperren mit Notiz. Das Lagerpersonal meldet, sperrt aber nicht.

**Ausnahmen.**
- Auf einen für Zugänge gesperrten Lagerplatz umlagern oder von einem für Abgänge gesperrten.
- Beim Sperren gibt es offene Aufgaben auf diesem Lagerplatz: Es wird gemeldet, wie viele, denn sie scheitern beim Bestätigen.
- Ein Erfassungsfehler liegt auf einem Lagerplatz, der danach gesperrt wurde: Die Korrektur (Umkehrung) geht durch, damit aus einem menschlichen Fehler keine Fehlmenge wird.
- Für eine Zählung eingefrorener Lagerplatz: Nichts wird bewegt, nicht einmal Statuswechsel, aber die Korrektur der Zählung wird erfasst.
- Entsperren ohne Erklärung: nicht erlaubt; die Notiz bleibt im Audit-Log.
- Dasselbe zweimal sperren: keine Duplikate.

### 1.7 Artikelstammdaten

**Was es ist.** Was das Lager über den Artikel wissen muss, um ihn zu bewegen: Basiseinheit und Verpackungshierarchie (Stück, Inner, Karton, Palette) mit Faktoren, Maßen und Gewicht pro Ebene; Barcodes pro Ebene; Chargen-, Seriennummern- und MHD-Pflicht; Mindestrestlaufzeit bei Annahme und Kommissionierung; Temperaturklasse, Gefahrenklasse, kontrollpflichtig; variables Gewicht.

**Variables Gewicht (Catch Weight).** Wird in Stück geführt, aber jedes Stück wiegt anders (Schinkenkeulen, Käse, Fleischstücke). Festgelegt werden ein Nenngewicht pro Stück und eine Toleranz; das tatsächliche Gewicht wird bei Annahme und Kommissionierung erfasst, und was außerhalb der Toleranz liegt, wird abgewiesen (vermutlich ein Erfassungs- oder Waagenfehler).

**Wer.** Stammdaten (Einkauf oder der Kunde des 3PL); Qualität für Restlaufzeit und Temperatur.

**Ausnahmen.**
- Unstimmige Verpackungshierarchie: Palette ist kein Vielfaches des Kartons, Karton mit weniger Stück als der Inner, zwei Einheiten auf derselben Ebene.
- Barcode doppelt zwischen Artikeln oder zwischen Einheiten.
- Den Kartoncode scannen: muss als die Stückzahl des Kartons zählen.
- Charge, die mit weniger Restlaufzeit als dem vereinbarten Minimum ankommt: wird im Wareneingang abgewiesen.
- Variables Gewicht ohne erfasstes tatsächliches Gewicht oder außerhalb der Toleranz.
- Artikel mit variablem Gewicht ohne Nenngewicht: lässt sich nicht anlegen.

---

## 2. Öffentliche Quellen

Sie dienten nur dazu, die Prozesse zu verstehen; Design und Texte sind eigene Arbeit.

1. Microsoft Learn, „Warehouse configuration overview“ (Lagerplatzprofile, Typen, Stapelgrenzen, Zonen): https://learn.microsoft.com/en-nz/dynamics365/supply-chain/warehousing/warehouse-configuration
2. Microsoft Learn, „Configure locations in a WMS-enabled warehouse“ (Formate nach Segmenten, Erzeugung nach Bereichen, Stapelgrenzen, Festplätze): https://learn.microsoft.com/en-in/dynamics365/supply-chain/warehousing/tasks/configure-locations-wms-enabled-warehouse
3. Microsoft Learn, „Catch weight processing“ (Nenngewicht, minimale und maximale Toleranz, Erfassung bei Annahme, Kommissionierung und Zählung): https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing
4. Cleverence, „Warehouse aisle numbering best practices“ (Code Gang-Regalfeld-Ebene-Fach, gerade und ungerade, Schlangenlinie, Auffüllen mit Nullen, Lücken zum Wachsen): https://www.cleverence.com/articles/for-business/warehouse-aisle-numbering-4827/
5. UC Berkeley EH&S, „Segregate incompatibles“ (Gefahrenklassen und Paare, die getrennt werden müssen): https://ehs.berkeley.edu/node/1663
6. 21 CFR 1301.72 (Cornell LII), physische Anforderungen an die Lagerung kontrollierter Substanzen (Tresor, Käfig, Zugangsbeschränkung): https://www.law.cornell.edu/cfr/text/21/1301.72
7. COFEPRIS (mexikanische Gesundheitsbehörde), Prüfformular für Distributionslager von Arzneimitteln (beschränkte Bereiche, Quarantäne, getrennt gelagertes Abgelehntes, Temperaturkontrolle): https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf

---

## 3. Lückenmatrix

Stand „vorher“ gegen den Basis-Branch (Commit 4703d90). „Nachher“ mit Nachweis. Die Tests stehen in `test/ubicaciones.test.ts`, sofern nicht anders angegeben.

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Hierarchie Gang/Regalfeld/Ebene/Fach pro Lagerplatz gespeichert | Fehlt (nur der Textcode) | Erfüllt | Spalten `aisle, bay, level, position`; `view.location_tree`; Test „vista previa con máscara…“ |
| Massenerzeugung nach Bereichen | Teilweise (festes Muster A-01-02-03, ohne Attribute) | Erfüllt | `location.generate` mit `rackStart`, `positionStart`, `sequenceStart` und gemeinsamen Attributen |
| Konfigurierbare Namensmaske (Nullen, Buchstaben) | Fehlt | Erfüllt | `mask: '{aisle}{bay:3}-{level:L}'`; Maskentest |
| Vorschau vor dem Erzeugen | Fehlt | Erfüllt | `view.location_generate_preview`; Seite Lagerplätze → Erzeugen |
| Maske, die Codes doppelt erzeugt, oder unbekannter Platzhalter | Fehlt | Erfüllt | Test „rechaza máscaras…“ |
| Über bestehende erzeugen | Erfüllt (übersprang sie) | Erfüllt, und meldet ersten und letzten | Erzeugungstest (`skipped: 1`) |
| Kommissionierreihenfolge in Schlangenlinie | Fehlt (immer dieselbe Richtung) | Erfüllt | `pickPath: 'serpentine'`; Test vergleicht die Reihenfolge C001…D001 |
| Einlagerungsreihenfolge getrennt von der Kommissionierreihenfolge | Fehlt | Erfüllt | `putaway_sequence`; `putaway.ts` sortiert danach |
| Physischer Lagerplatztyp | Fehlt (Tabelle `location_type` nur mit Name) | Erfüllt | Spalte `kind` (11 Typen) |
| Maße und Kapazität nach Volumen | Fehlt | Erfüllt | `height_cm/width_cm/depth_cm/max_volume_m3`; Test „llena por volumen“ |
| Kapazität nach Gewicht | Teilweise (Spalte `max_weight_kg` ohne Prüfung) | Erfüllt | Test „llena por peso“ |
| Kapazität nach Einheiten | Erfüllt | Erfüllt (klarere Meldung) | Regel `capacity_units` |
| Kapazität nach Mengeneinheit (max. 2 Paletten) | Fehlt | Erfüllt | `capacity_uom/capacity_uom_qty`; Test „máximo 2 tarimas“ |
| Artikel ohne Gewicht/Maße gegen Lagerplatz mit Grenze | Fehlt | Erfüllt, einstellbar | Einstellung `location.capacity_requires_item_data`; Test „sin peso en el maestro“ |
| Kapazität unter den gelagerten Bestand senken | Fehlt | Erfüllt (Warnung) | `location.update` liefert `warnings`; Test |
| Mischung von Artikeln / Chargen | Erfüllt | Erfüllt | Regel `mixed_items`, `mixed_lots` |
| Mischung von Mandanten (3PL) | Fehlt | Erfüllt | `allow_mixed_owners`; Test „mezclar dueños“ |
| Mischung von MHD | Fehlt | Erfüllt | `allow_mixed_expiry`; Test „mezclar caducidades“ |
| Temperatur Produkt gegen Lagerplatz | Fehlt (Zone `cold` ohne Wirkung) | Erfüllt, pro Ebene einstellbar | Tests „congelado en ambiente“ und „refrigerado en ambiente“; Einstellung `location.enforce_temperature_class` |
| Kühlkette läuft über das Tor | n/a | Erfüllt (Tor und Bereitstellung prüfen keine Temperatur) | derselbe Test |
| Kontrollpflichtiges nur auf kontrolliertem Lagerplatz | Fehlt (Zone `controlled` ohne Wirkung) | Erfüllt | Test „controlado fuera…“ |
| Gefahrguttrennung nach Lagerplatz | Fehlt | Erfüllt | `hazard.incompatibility_set`; Test „peligrosos incompatibles“ |
| Gefahrguttrennung nach Zone | Fehlt | Erfüllt | `separation: 'zone'`; derselbe Test |
| Meldung, was beim Erklären einer Unverträglichkeit schon zusammen liegt | Fehlt | Erfüllt | `currentConflicts`; derselbe Test |
| Gefahrgut nur auf geeigneten Lagerplätzen | Fehlt | Erfüllt, einstellbar | `hazmat_approved` + Einstellung `location.hazmat_requires_approved_location`; Test |
| Fester Platz mit Minimum und Maximum | Teilweise (Attribut `fixed_location` für den Vorschlag, ohne Exklusivität) | Erfüllt | `location.slot_set`; Test „slot fijo“ |
| Fester Platz mit anderem Artikel | Fehlt | Erfüllt | derselbe Test |
| Fester Platz mit Nachschub verbunden | Teilweise (separate Regel) | Erfüllt | `slot_set` mit Min/Max legt `replenish_rule` an; `slot_clear` archiviert sie |
| Sperre für Zugang / Abgang / beides mit Grund | Fehlt | Erfüllt | `location.lock`; Test „bloqueo de entrada y de salida“ |
| Protokollierte Entsperrung mit Notiz | Fehlt | Erfüllt | `location.unlock` (Notiz Pflicht, Audit-Log); derselbe Test |
| Berechtigung: Lagerpersonal sperrt nicht | Fehlt | Erfüllt | Berechtigungen `inventory.location_lock` / `inventory.location_unlock` (die Schichtleitung hat sie über `inventory.*`); derselbe Test |
| Meldung offener Aufgaben beim Sperren | Fehlt | Erfüllt | `openTasks` im Ergebnis |
| Korrektur eines menschlichen Fehlers auf gesperrtem Lagerplatz | n/a | Erfüllt | Test „un error humano se puede corregir…“ |
| Eingefrorener Lagerplatz | Fehlt | Erfüllt (nur die Korrektur der Zählung geht durch) | Test „ubicación congelada“ mit `count.apply_variances` |
| Einlagerung beachtet Kapazität, Temperatur, Sperren und feste Plätze | Teilweise (nur Einheiten) | Erfüllt | Tests „el acomodo sugerido…“ (Gewicht, tiefgekühlt, fester Platz, Sperre) |
| Verpackungshierarchie mit Faktoren, Maßen und Gewicht | Teilweise (nur Faktor) | Erfüllt | `item.uom_set`, `level/length/width/height/weight` in `item_uom`; Test „jerarquía de empaque“ |
| Unstimmige Verpackung (kein Vielfaches, kleiner) | Fehlt | Erfüllt | derselbe Test |
| Barcodes pro Ebene | Teilweise (beim Anlegen) | Erfüllt | `item.barcode_add`; Scan des Kartons bewegt 24 Stück |
| Doppelter Barcode | Teilweise (Datenbankfehler) | Erfüllt (klare Meldung) | derselbe Test |
| Charge / Seriennummer / MHD | Erfüllt | Erfüllt | unverändert |
| Mindestrestlaufzeit beim Kommissionieren | Erfüllt (`outbound.min_remaining_shelf_life_days`) | Erfüllt | unverändert |
| Mindestrestlaufzeit bei der Annahme | Fehlt | Erfüllt, pro Artikel einstellbar | Einstellung `inbound.min_remaining_shelf_life_days`; Test „vida útil mínima al recibir“ |
| Variables Gewicht: tatsächliches Gewicht bei der Annahme | Fehlt | Erfüllt | `actualWeightKg` in `receipt.receive_line`; Test „captura el peso real al recibir“ |
| Variables Gewicht: tatsächliches Gewicht beim Kommissionieren | Fehlt | Erfüllt | `actualWeightKg` in `pick.confirm` und `pick.short`; Test „al surtir también…“ |
| Variables Gewicht außerhalb der Toleranz | Fehlt | Erfüllt, Toleranz einstellbar | Einstellung `item.catch_weight_tolerance_pct` |
| Variables Gewicht ohne Erfassung | Fehlt | Erfüllt (Pflicht oder optional pro Ebene) | Einstellung `item.catch_weight_capture` |
| RF fragt das tatsächliche Gewicht ab | Fehlt | Erfüllt (optionaler Schritt bei Annehmen und Kommissionieren) | `ui.ts`; Test „las pantallas RF…“ |
| Administrationsseite für Lagerplätze | Fehlt (nur allgemeine Befehle) | Erfüllt | `apps/web/src/pages/Ubicaciones.tsx`, Route `/ubicaciones` |
| Massenbearbeitung von Attributen | Fehlt | Erfüllt | `location.update_many` (nach Codes, Zone oder Gang) |

---

## 4. Design, kurz gefasst

- **Ein einziger Ort für die Regeln.** `core/location-rules.ts` enthält `assertLocksAllow`, `destinationViolation`, `assertCatchWeight` und `assertInboundShelfLife`. `applyMovement` ruft sie immer auf, also gelten sie für Annehmen, Einlagern, Umlagern, Kommissionieren, Nachschub, Zählen, Importieren und Korrigieren, ohne dass diese Module etwas tun müssen.
- **Dieselben Regeln für Vorschläge.** `suggestPutaway` filtert das Billige per SQL (Sperren, Temperatur, Kontrollpflichtiges, fremde feste Plätze) und prüft jeden Kandidaten mit `destinationViolation`, schlägt also nichts vor, was danach abgewiesen würde.
- **Mehrstufige Einstellungen** (alle mit `defineSetting` in `location-rules.ts`): `location.enforce_temperature_class`, `location.hazmat_requires_approved_location`, `location.capacity_requires_item_data`, `item.catch_weight_tolerance_pct`, `item.catch_weight_capture`, `inbound.min_remaining_shelf_life_days`.
- **Wovon jede Sperre ausnimmt.** Sperre für Zugang, Abgang oder beides: Korrekturen aus Zählungen und Fehlerkorrekturen (`correct`, `void`) gehen durch. Eingefroren: Nur die Korrektur aus der Zählung geht durch. Ein Statuswechsel auf demselben Lagerplatz ist weder physischer Zu- noch Abgang, aber ein eingefrorener Lagerplatz weist ihn ab.
- **Nichts wird gelöscht.** Sperren werden aufgehoben (`released_at`), feste Plätze und Unverträglichkeiten archiviert. Die drei neuen Tabellen haben Löschschutz und RLS pro Organisation.

---

## 5. Offen für eine nächste Runde (ehrlich gesagt)

- **Bestand in Gewicht bei variablem Gewicht.** Heute steht das tatsächliche Gewicht in jeder Bewegung (`actual_weight_kg`), aber der Bestand wird weiter nur in Stück geführt. Es fehlen das kumulierte Gewicht pro Bestand, die Korrektur von Gewichtsdifferenzen bei der Zählung und der Bericht zum Gewicht im Bestand.
- **Attribute pro Lagerplatztyp.** Die Tabelle `location_type` ist weiterhin nur ein Name. Naheliegend wäre, dass der Typ Standardwerte liefert (Maße, Kapazität, Paletten) und die Lagerplätze sie erben; heute nutzt man die Erzeugung mit gemeinsamen Attributen und die Massenbearbeitung.
- **Gerade und ungerade Seite im Gang** und Zickzackweg pro Seite: nicht modelliert; die Schlangenlinie gilt zwischen Gängen.
- **Eine Halle mit Bestand umbenennen oder umbauen** (Codes ändern und den ganzen Inhalt mitbewegen): gibt es nicht; heute wird leer archiviert und neu angelegt.
- **Kapazität nach LPN/physischer Palette** (Paletten nach LPN zählen statt nach Verpackungsfaktor): Es wird der Faktor der Mengeneinheit genutzt.
- **Warnungen beim Ändern der Artikelstammdaten** (zum Beispiel einen Artikel auf tiefgekühlt umstellen, wenn Bestand bei Umgebungstemperatur liegt): `location.update` warnt, `item.update` noch nicht.
- **Standard-Trennungsmatrix.** Es wird keine geladen: Der Betrieb muss sie mit den Sicherheitsdatenblättern und der geltenden Vorschrift festlegen. Eine Standardvorgabe könnte falsch und gefährlich sein.
- **`inventory.adjust` multipliziert nicht mit dem Faktor des Barcodes** (wird bei einer Korrektur ein Karton gescannt, zählt er 1 Stück). Das gehört zum Bestandsblock; es ist hier dokumentiert, weil es beim Testen der Codes pro Ebene auffiel.
- **Demo und Handbücher.** Die fünf Branchen der Demo nutzen noch keine Temperatur, kein Kontrollpflichtiges, keine festen Plätze und keine Sperren; und das Administrationshandbuch beschreibt die neue Seite nicht.
- **Seitentests auf Handy, Tablet und Desktop.** Die Route `/ubicaciones` wurde in `apps/e2e/tests/pantallas.spec.ts` aufgenommen, aber Playwright wurde in dieser Umgebung nicht ausgeführt.
