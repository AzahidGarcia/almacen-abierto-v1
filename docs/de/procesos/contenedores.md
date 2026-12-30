<!-- fuente: docs/procesos/contenedores.md 79b38cb634a1 -->
# Ladeeinheiten: verschachtelte LPN, Mengeneinheiten, Kartons und Palettenaufbau

[Español](../../procesos/contenedores.md) · [English](../../en/procesos/contenedores.md) · [简体中文](../../zh-CN/procesos/contenedores.md) · [日本語](../../ja/procesos/contenedores.md) · [Português](../../pt-BR/procesos/contenedores.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** Recherche und Stand des Blocks Ladeeinheiten: Mengeneinheiten und Verpackungshierarchie, Karton- und Palettentypen, verschachtelte LPN, Kartonauswahl, Palettenaufbau und Etiketten.
- **Direkt zu:** [1. Wo es im System liegt](#1-wo-es-im-system-liegt) · [3. Prozesskatalog](#3-prozesskatalog) · [4. Ausnahmen](#4-ausnahmen-was-in-der-lagerhalle-schiefgeht) · [8. Lückenmatrix](#8-lückenmatrix) · [10. Offen](#10-offen-ehrlich-gesagt-und-offene-entscheidungen)

Block: alles, was damit zu tun hat, „worin“ die Ware kommt. Das Stück kommt in einem Inner, der Inner in einem Karton, der Karton auf einer Palette und die Palette manchmal in einem Container. Jede dieser Ebenen wird gezählt, gewogen, gemessen, etikettiert und bewegt. Wenn das WMS nur „Stück auf einem Lagerplatz“ kennt, arbeitet das Lager für alles andere mit Papier: wie viele Kartons pro Lage passen, ob die Palette die Höhe des Regals oder des Lkw überschreitet, welcher Karton auf welchen kommt, was in einer gestretchten Palette steckt, ohne sie zu öffnen.

Branch: `ola2-lpn` (Basis `fase-9`, 28560e6). Tests des Blocks: `apps/server/test/contenedores.test.ts` (27 Tests). Seed-Befehl: `pnpm seed:productos`.

---

## 1. Wo es im System liegt

| Teil | Datei | Was es tut |
|---|---|---|
| LPN-Regeln | `apps/server/src/core/lpn.ts` | Status der LPN, ein einziger Lagerplatz, Mischungen (Artikel, Chargen, Mandanten), SSCC und Anlage von Etiketten. `applyMovement` ruft sie auf, wenn eine Bewegung Ware in eine LPN bringt. |
| Palettenberechnungen | `apps/server/src/core/pallet.ts` | Reine Funktionen: Kartons pro Lage (TI), Lagen (HI), nach Höhe, Gewicht und Stapelbarkeit gekürztes Muster, Plan für Mischpaletten, Prüfung gegen Grenzwerte. |
| LPN-Befehle | `apps/server/src/modules/containers.ts` | `lpn.create`, `lpn.nest`, `lpn.unnest`, `lpn.move`, `lpn.build`, `lpn.close`, `lpn.reopen`, `lpn.dismantle`, `lpn.empty`, `lpn.print`, `item.handling_set`; Abfragen `view.lpn`, `view.lpns`, `view.lpn_label`, `view.pallet_pattern`. |
| LPN-Hilfsfunktionen (Bestands-Block, erweitert) | `apps/server/src/modules/inventory-control.ts` | `inventory.lpn_split`, `inventory.lpn_merge`, `inventory.lpn_relabel` beachten jetzt Status, verwendete Etiketten, SSCC und Unter-LPN und hinterlassen eine Historie. |
| Packen und ausgehende Paletten | `apps/server/src/modules/packing.ts` | Katalog der Ladeeinheitstypen (`carton.type_set`), Palettenregeln pro Kunde oder Spediteur (`pallet.rule_set`), Kartons auf Paletten (`pack.nest`, `pack.open` mit Palette), Prüfung beim Schließen (`pack.close`), Kartonauswahl mit Regeln (`pack.suggest`), Palettenplan (`view.pallet_plan`). |
| Verpackungshierarchie | `apps/server/src/modules/locations.ts` (`item.uom_set`) | Jetzt auch TI, HI, Stapelbarkeit (`stackLimit`) und „diese Seite oben“. |
| Etiketten | `apps/server/src/labels/code128.ts`, `zpl.ts` | GS1-128 (Code 128 Zeichensatz C mit FNC1) für die SSCC; Validator und Vorschau verstehen `^BC…,D`. |
| Echte Daten | `apps/server/src/demo/productos-reales.ts`, `src/cli/seed-productos.ts` | 18 Produkte und 4 Paletten mit ihrer Quelle. |
| Seite | `apps/web/src/pages/Contenedores.tsx` (`/contenedores`) | Baum der LPN, Historie, Aktionen und Palettenrechner mit Höhen- und Gewichtsansicht. |
| RF | `apps/server/src/modules/ui.ts` | Abläufe „Palette aufbauen“, „Karton auf Palette“, „Ganze Palette umlagern“, „Palette abschließen“, „Palette auflösen“. |
| Datenbank | `apps/server/src/db/migrations/100_contenedores.sql` | Neue Spalten in `lpn`, `carton_type`, `item_uom`, `item`, `container`; Tabellen `lpn_event` und `pallet_rule`; verzögerter Trigger „eine LPN, ein Lagerplatz“. |

**Designentscheidung: Das Detail der LPN ist keine eigene Tabelle.** In kommerziellen WMS gibt es meist drei Erfassungsebenen: die LPN (das Etikett), die Unter-LPN (ein weiteres Etikett darin) und das „Detail“ (welcher Artikel, welche Charge und welche Menge enthalten ist). Hier sind LPN und Unter-LPN Zeilen von `wms.lpn` mit `parent_lpn_id`, und das Detail sind die Salden von `wms.inventory_balance` mit dieser `lpn_id`. So gibt es kein zweites Journal, das aus dem Gleichgewicht geraten kann: Das Detail ist immer das, was die Bewegungen sagen. `view.lpn` zeigt die drei Ebenen zusammen.

**Entscheidung: ein einziger Katalog der Ladeeinheitstypen.** `wms.carton_type` gab es schon für die Packkartons; jetzt ist es der Katalog für alles, was etwas enthält: Karton, Kiste (Tote), Gitterbox, Palette und Container, mit Maßen, Tara, Höchstgewicht, maximaler beladener Höhe, Rang für das Verschachteln und der Quelle der Maße. Ihn nutzen sowohl die Bestands-LPN als auch die ausgehenden Kartons und Paletten.

---

## 2. Rollen

| Rolle | Was sie in diesem Block tut |
|---|---|
| Wareneingang und Staplerfahrer | Baut aus dem Angenommenen Paletten auf, etikettiert sie, stellt Kartons auf Paletten, bewegt ganze Paletten. |
| Palettenaufbau (Versand) | Stellt die Kartons der Aufträge auf die Palette, schließt sie ab, wiegt und misst sie. |
| Packen | Wählt den Karton (oder folgt dem Vorschlag), packt, schließt mit Gewicht. |
| Schichtleitung | Öffnet wieder, löst auf, führt LPN zusammen und teilt sie, korrigiert Etiketten, prüft die Historie einer LPN. |
| Technik oder Implementierung | Legt Paletten- und Kartontypen an, die Verpackungshierarchie mit TI×HI, Stapelbarkeit und Ausrichtung sowie die Palettenregeln jedes Kunden oder Spediteurs. |
| Qualität (Apotheke, Lebensmittel) | Entscheidet, ob eine LPN mehrere Chargen enthalten darf und was in einem Karton nicht gemischt wird (Temperaturen, Gefahrenklassen). |

---

## 3. Prozesskatalog

### 3.1 Mengeneinheiten und Verpackungshierarchie

**Was es ist.** Jeder Artikel hat eine Basiseinheit (das Stück, das gezählt wird) und Verpackungseinheiten mit ihrem Faktor: Inner (Packung zu 6 oder 8), Karton (Master), Palette. Jede Ebene hat Maße, Bruttogewicht und einen eigenen Barcode (die GTIN-14 des Kartons ist nicht die EAN des Stücks). Beim Karton wird außerdem gespeichert, wie viele Kartons er obendrauf trägt (Stapelbarkeit; 0 = „nicht stapeln“) und ob „diese Seite oben“ gilt. Bei der Palette wird das Muster gespeichert: Kartons pro Lage (TI) und Lagen (HI).

**Regeln.**
- Die Faktoren steigen, und jede Ebene ist ein exaktes Vielfaches der vorherigen (gab es schon).
- TI × HI × Stück pro Karton = Faktor der Palette. Passt es nicht, wird mit der Rechnung abgelehnt: „10 Kartons pro Lage × 4 Lagen × 8 Stück = 320, nicht 328“.
- Das Scannen des Codes eines Kartons rechnet bei Annahme, Kommissionierung, Zählung, **Korrekturen, Statusänderungen und Mandantenwechseln** in Stück um (die letzten drei taten das vorher nicht).

**Varianten nach Branche.** Getränke: Inner mit 6 oder 8 Dosen, Karton mit 24, Paletten mit 10×10. Lebensmittel: schwere Kartons (Dosen zu 116 oz, 22,6 kg pro Karton) gegenüber leichten, voluminösen Kartons (Snacks, 2,3 kg). Apotheke: Das „Stück“ ist die Schachtel mit 100 Tabletten, und der Versandkarton enthält 48. Kleidung: Der Karton ändert sich mit der Größe (72 bei S–2XL, 36 bei 3XL, 12 bei 4XL–5XL), deshalb ist jede Größe eine eigene SKU. Autoteile: Teile, die in ihrem eigenen Karton verkauft werden (eine Werkbank von 91 cm).

**Ausnahmen.**
- TI×HI passt nicht zum Faktor (Ablehnung).
- TI oder HI ohne das andere (Ablehnung).
- TI×HI in einer Einheit erfasst, die keine Palette ist (Ablehnung).
- Das Datenblatt des Lieferanten geht nicht auf (echtes Beispiel: 100 × 0,44 oz sind nicht 11,684 lb). Es wird so geladen, wie es ist, und die Gewichtsprüfung beim Schließen des Kartons macht es sichtbar.
- Dasselbe Modell mit anderer Verpackung je Markt (echtes Beispiel: ein Ladegerät mit einem 30er-Karton in einem Datenblatt und einem 24er in einem anderen). Gelöst wird es mit Stammdaten pro Mandant (3PL) oder mit der Regel, dass die GTIN des Kartons maßgeblich ist.
- Maße oder Gewichte fehlen: Die Berechnungen sagen es („Der Karton CAJA von AQF-20-24 hat keine Maße“) und erfinden nichts.

### 3.2 Ladeeinheitstypen (Katalog)

`carton.type_set` mit `kind` Karton, Tote, Gitterbox, Palette oder Container; Innenmaße (bei Paletten: Länge und Breite des Decks und Höhe der leeren Palette), Leergewicht, Höchstgewicht, maximale beladene Höhe, wie weit die Ladung überstehen darf, Rang für das Verschachteln und `standard` (woher die Maße stammen). Importierbar.

Echte Paletten, geladen von `pnpm seed:productos` (Abschnitt 6.2).

### 3.3 LPN: Lebenszyklus

| Prozess | Befehl | Was er tut | Ausnahmen |
|---|---|---|---|
| Anlegen und etikettieren | `lpn.create` | Leere LPN auf einem Lagerplatz, mit Typ; gescanntes Etikett, erzeugte SSCC oder laufende Nummer `LPN-…`. Kann innerhalb einer anderen entstehen. | Doppeltes Etikett; bereits verwendetes Etikett (LPN versendet oder storniert); ungültige SSCC mit der erwarteten Prüfziffer; SSCC ohne konfiguriertes GS1-Präfix. |
| Verschachteln | `lpn.nest` | Karton in Palette, Palette in Container. | In sich selbst; in etwas, das sie selbst enthält (Kreis); mit gleichem oder höherem Rang (Palette in Karton); Ziel abgeschlossen oder in etwas Abgeschlossenem; auf einem anderen Lagerplatz; verschiedene Mandanten; anderer Artikel, wenn die Palette sortenrein ist; schon dort verschachtelt. |
| Entschachteln | `lpn.unnest` | Der Karton kommt von der Palette und bleibt lose auf demselben Lagerplatz. | Ist nicht verschachtelt; die äußere ist abgeschlossen. |
| Ganz umlagern | `lpn.move` | Ein Scan bewegt den Baum: aktualisiert den Lagerplatz aller Knoten und hinterlässt **eine Bestandsbewegung pro Saldo**, damit das Journal aufgeht. | Steckt in einer anderen (die äußere bewegen oder sie herausnehmen); ein Teil ist für einen Auftrag reserviert (nennt die Aufträge); versendet oder storniert; ist schon dort. |
| Aufbauen (palettieren) | `lpn.build` | Bringt losen Bestand eines Lagerplatzes in eine neue oder vorhandene LPN, nach FEFO, in der gescannten Einheit; prüft Muster und Grenzwerte. | Nicht genug freier loser Bestand; überschreitet Höhe, Gewicht, TI×HI oder Stapelbarkeit; LPN abgeschlossen; nicht erlaubte Mischungen. |
| Teilen | `inventory.lpn_split` | Gibt eine Menge an eine andere LPN weiter (neu oder vorhanden). | Quelle abgeschlossen oder storniert; Ziel auf einem anderen Lagerplatz; Ziel abgeschlossen. |
| Zusammenführen | `inventory.lpn_merge` | Der gesamte Inhalt der einen geht in die andere; ihre Unter-LPN gehen mit; das Etikett der ersten wird storniert. | Abgeschlossen; eine in der anderen; Unter-LPN auf einem anderen Lagerplatz; reserviert. |
| Neu etikettieren | `inventory.lpn_relabel` | Ändert das Etikett; hinterlässt eine Historie. | Versendet oder storniert; Etikett doppelt oder schon verwendet; ungültige SSCC. |
| Abschließen | `lpn.close` | Gestretcht: Es kommt nichts hinein und nichts heraus, aber sie wird als Ganzes bewegt. Prüft Höhe (gemessen oder aus den Lagen berechnet), Gewicht (Waage oder berechnet), TI×HI und Stapelbarkeit. | Leer; schon abgeschlossen; außerhalb der Grenzwerte (sperrt oder warnt je nach `pallet.limit_check`). |
| Wieder öffnen | `lpn.reopen` | Um den Inhalt zu korrigieren, mit Grund. | Ist nicht abgeschlossen; versendet oder storniert. |
| Auflösen | `lpn.dismantle` | Die Kartons darin werden lose (oder bleiben in der äußeren), der eigene Bestand wird auf dem Lagerplatz lose, und das Etikett wird storniert. | Reserviert; die äußere abgeschlossen. |
| Leeren | `lpn.empty` | Der Bestand wird lose (gleicher oder anderer Lagerplatz); die Kiste ist leer zur Wiederverwendung oder wird ausgemustert. | Enthält LPN (zuerst auflösen); abgeschlossen; reserviert; schon leer. |
| Abfragen | `view.lpn`, `view.lpns` | Baum (wovon sie Teil ist, was jede Ebene mit Charge, MHD, Seriennummer, Mandant, Menge sowie Kartons + losen Stücken enthält), Maße, Strukturhistorie (`lpn_event`) und Bewegungen. | — |
| Drucken | `lpn.print`, `view.lpn_label` | ZPL-Etikett mit Inhalt, Lagerplatz und Code (GS1-128 mit `(00)`, wenn es eine SSCC ist). | Drucker nicht registriert; ungültiges Etikett. |

**Eine LPN, ein Lagerplatz.** Das wird in zwei Schichten abgesichert:
1. Sofort (`core/lpn.ts` aus `applyMovement`): Bringt eine Bewegung Ware in eine LPN, die anderswo Bestand hat, wird abgelehnt mit „Die LPN TAR-100 ist auf B-01-01-01: Sie kann nicht zugleich auf A-01-02-02 sein“.
2. Als Absicherung in der Datenbank: Ein verzögerter Trigger auf den Salden prüft am Ende der Transaktion, dass der gesamte Bestand der LPN (und dessen, was sie enthält, und dessen, was sie enthält) an einem einzigen Ort ist. Auch wenn sich ein künftiger Prozess irrt, lässt die Datenbank es nicht speichern. Verzögert wurde gewählt, weil das Umlagern einer ganzen Palette aus mehreren Bewegungen besteht und sie mittendrin tatsächlich „an zwei Orten“ ist.

**Was der Handscanner liest.** Ein GS1-128-Palettenetikett wird als `(00)356…` oder `00356…` (20 Ziffern) gelesen. Alle Befehle akzeptieren diese Formen und suchen die 18-stellige SSCC.

### 3.4 Aufbau von Bestandspaletten

Für einen Artikel auf einer Palette liefert `view.pallet_pattern` das Muster:
- Wenn die Stammdaten TI und HI enthalten (was mit dem Lieferanten vereinbart wurde), werden sie verwendet; wenn nicht, wird gerechnet: Der Karton wird stehend und, sofern nicht „diese Seite oben“ gilt, liegend in beiden Ausrichtungen auf der Palette probiert, und die Form mit den meisten Kartons pro Palette gewinnt.
- Gekürzt wird nach der maximalen Höhe (die strengste aus Palettentyp, Lager oder Mandant und Kunde), nach dem Höchstgewicht und nach der Stapelbarkeit des Kartons (Stapelbarkeit N ⇒ N + 1 Lagen; „nicht stapeln“ ⇒ eine Lage).
- Echtes Beispiel: Van Camp's 8 oz, der Lieferant gibt 9×15 = 135 Kartons an; auf einer GMA-Palette mit 907 kg dynamischer Last (dem veröffentlichten Minimum) passen bei Kartons von 6,739 kg 14 Lagen = 126 Kartons, 125,2 cm und 867,6 kg. `lpn.build` mit 136 Kartons wird aus beiden Gründen abgelehnt: Gewicht und Muster.

### 3.5 Kartonbildung (Kartonauswahl)

`pack.suggest` schlägt Kartons aus dem Katalog für das Kommissionierte eines Auftrags vor:
1. Teilt in Gruppen auf, was zusammen gehen darf: gleiche Temperatur (Umgebung, gekühlt, tiefgekühlt) und keine unverträglichen Gefahrenklassen (die Tabelle `hazard_incompatibility` des Lagerplatz-Blocks). Was „im eigenen Karton versendet wird“, geht ein Stück pro Karton.
2. Füllt jede Gruppe vom voluminösesten zum kleinsten Stück; wählt den kleinsten Karton, in den alles Verbleibende passt; prüft, dass jedes Stück nach Maßen hineinpasst (längste Seite gegen längste Seite) und das Höchstgewicht nicht überschritten wird; nutzt nur den konfigurierten Füllgrad.
3. Für jeden Karton gibt es die Packreihenfolge an: Schweres unten, Zerbrechliches ganz oben.

Beim Schließen (`pack.close`) wird je nach `pack.box_capacity_check` geprüft: Gewicht (Waage oder berechnet) gegen das Maximum des Kartontyps, Volumen des Inhalts gegen das Innenvolumen, Artikel, der allein gehen muss, gemischt, gemischte Temperaturen und unverträgliche Gefahrenklassen. Sperrt, warnt oder prüft nicht.

### 3.6 Aufbau ausgehender Paletten

- **Was zusammenkommt** (`pallet.mix_scope`): nur Kartons desselben Auftrags; oder Aufträge desselben Kunden an dieselbe Adresse (Palette pro Stopp); oder beliebige. Nie zwei Kunden, außer bei „beliebig“.
- **Auf welche Lage der Karton kommt**: nach Fläche. Passt die Grundfläche des Kartons nicht mehr auf die oberste Lage (mit dem konfigurierten Lagenfüllgrad, standardmäßig 90 %), geht er auf die nächste. Die Lage lässt sich von Hand angeben.
- **Stapelbarkeit**: Ein Karton mit etwas „nicht stapeln“ trägt nichts obendrauf; einer, der N Kartons trägt, hat nicht mehr als N Lagen über sich. Wird beim Aufsetzen des Kartons abgelehnt.
- **Schwer nach unten, Zerbrechliches nach oben** (`pallet.heavy_bottom`): warnt oder sperrt, wenn ein Karton auf einem leichteren oder auf einem mit zerbrechlichen Artikeln steht.
- **Beim Abschließen der Palette**: gemessene oder berechnete Höhe (leere Palette + höchster Karton jeder Lage) und Waagengewicht oder berechnetes Gewicht gegen die Grenzwerte des Palettentyps, des Lagers oder Mandanten sowie jedes Kunden und Spediteurs dessen, was darauf steht; der Palettentyp, den der Kunde verlangt; ob der Kunde Mischpaletten annimmt.
- **Plan** (`view.pallet_plan`): für einen oder mehrere Aufträge zuerst volle sortenreine Paletten mit ihrem TI×HI und dann Mischpaletten mit Schwerem unten und Zerbrechlichem oder „nicht stapeln“ oben; Stücke, die keinen Karton füllen, werden separat aufgelistet.

### 3.7 Etiketten

- LPN: Lager, Typ, Inhalt (ein Artikel: SKU, Beschreibung, Menge, Charge und MHD; gemischt: die ersten Zeilen), Lagerplatz und Barcode.
- Format `lpn.label_format`: frei oder SSCC. SSCC = Erweiterungsziffer + GS1-Basisnummer des Unternehmens + Seriennummer + Prüfziffer (Modulo 10 mit Gewichten 3 und 1), 18 Ziffern. Gedruckt wird in GS1-128: Code 128 Zeichensatz C mit FNC1 am Anfang und dem Datenbezeichner (00).

---

## 4. Ausnahmen (was in der Lagerhalle schiefgeht)

| # | Ausnahme | Was das System tut | Wer | Test |
|---|---|---|---|---|
| X1 | Eine LPN in sich selbst verschachteln | Lehnt ab | Palettenaufbau | "excepciones al anidar…" |
| X2 | In etwas verschachteln, das sie selbst enthält (Kreis) | Lehnt ab und sagt, wer in wem steckt | Palettenaufbau | ebenso |
| X3 | Palette in Karton | Lehnt nach Rang ab (Karton < Gitterbox < Palette < Container; je Typ einstellbar) | Palettenaufbau | ebenso |
| X4 | LPN auf zwei Lagerplätzen | Lehnt sofort ab; die Datenbank lehnt am Ende ab, auch wenn direkt geschrieben wird | Alle | "un LPN no queda en dos ubicaciones…" |
| X5 | In eine abgeschlossene LPN hinein- oder aus ihr herausnehmen | Lehnt ab; Wiederöffnen mit Grund erlaubt es; abgeschlossen wird sie als Ganzes bewegt | Palettenaufbau, Schichtleitung | "cerrado, embarcado y anulado…" |
| X6 | LPN versendet oder storniert | Nimmt keine Ware an, wird nicht bewegt, nicht neu etikettiert | — | ebenso, "etiqueta repetida…" |
| X7 | Mischung von Mandanten | Nie im selben Baum (außer per Einstellung) | — | "mezclas…" |
| X8 | Mischung von Chargen | Je nach `lpn.allow_mixed_lots` (pro Artikel, Klasse, Mandant, Lager) | Qualität | ebenso |
| X9 | Mischung von Artikeln | Je nach `lpn.allow_mixed_items` (sortenreine Palette) | — | ebenso |
| X10 | Umlagern, auflösen oder leeren mit reserviertem Teil | Lehnt ab und nennt die Aufträge | Schichtleitung | "no se mueve, desarma ni vacía…" |
| X11 | Etikett doppelt oder schon verwendet | Lehnt ab („existiert schon“ / „wurde schon verwendet: wird nicht wiederverwendet“) | Wareneingang | "etiqueta repetida…" |
| X12 | SSCC falsch erfasst | Lehnt mit der erwarteten Prüfziffer ab | Wareneingang | "con formato SSCC…" |
| X13 | Palette überschreitet die Höhe | Sperrt oder warnt (`pallet.limit_check`) und sagt, wessen Grenzwert es ist | Palettenaufbau | "cierre de tarima…", "cajas sobre tarima…" |
| X14 | Palette überschreitet das Gewicht | Ebenso, mit Waagengewicht oder berechnetem Gewicht | Palettenaufbau | "arma una tarima monoproducto…" |
| X15 | Palette mit mehr Kartons als ihr TI×HI | Sperrt oder warnt | Palettenaufbau | ebenso |
| X16 | Karton, der nicht auf einem anderen gestapelt werden darf | Lehnt beim Aufsetzen des Kartons ab; beim Abschließen einer LPN warnt es, dass sie nicht auf eine einzige Palette passt | Palettenaufbau | "cajas sobre tarima…", "una tarima con cajas que no se estiban…" |
| X17 | Schweres auf Leichtem oder auf Zerbrechlichem | Warnt oder sperrt (`pallet.heavy_bottom`) | Palettenaufbau | "pesado abajo…" |
| X18 | Mischung von Kunden auf einer Palette | Lehnt ab; pro Stopp nur derselbe Kunde und dieselbe Adresse | Palettenaufbau | "mezcla de clientes…" |
| X19 | Anderer Palettentyp als vom Kunden verlangt | Lehnt beim Abschließen ab | Palettenaufbau | "cajas sobre tarima…" |
| X20 | Karton mit Übergewicht, zu viel Volumen, Artikel, der allein gehen muss, gemischten Temperaturen oder Gefahren | Sperrt, warnt oder prüft nicht (`pack.box_capacity_check`) | Packen | "cierre de caja…" |
| X21 | TI×HI passt nicht zum Faktor | Lehnt mit der Rechnung ab | Implementierung | "TI×HI debe cuadrar…" |
| X22 | Den Karton bei einer Korrektur scannen | Rechnet in Stück um (vorher zählte es Kartons als Stück) | Bestandsführung | "el ajuste por código de caja…" |
| X23 | In den Stammdaten fehlen Maße oder Gewichte | Sagt es; rechnet nicht mit erfundenen Daten | Implementierung | "patrón de tarima…" |
| X24 | Versehentlich aufgelöst oder geleert | Die Ware wird mit Bewegungen lose; mit `lpn.build` wird wieder aufgebaut; nichts wird gelöscht | Schichtleitung | "desarmar suelta las cajas…" |

---

## 5. Konfiguration (mehrstufig) und eigene Regeln

| Einstellung | Was sie entscheidet | Ebenen | Werkseinstellung |
|---|---|---|---|
| `lpn.allow_mixed_items` | Palette oder Karton mit mehreren Artikeln | Org, Lager, Mandant, Klasse, Artikel | ja |
| `lpn.allow_mixed_lots` | Mehrere Chargen desselben Artikels in einer LPN | Org, Lager, Mandant, Klasse, Artikel | ja |
| `lpn.allow_mixed_owners` | Zwei Mandanten in einem LPN-Baum | Org, Lager | nein |
| `lpn.label_format` | Freies Etikett oder SSCC | Org, Lager | frei |
| `lpn.sscc_company_prefix` | GS1-Basisnummer des Unternehmens | Org, Lager | leer |
| `lpn.sscc_extension_digit` | Erweiterungsziffer der SSCC | Org, Lager | 0 |
| `pallet.max_height_cm` | Eigene maximale beladene Höhe | Org, Lager, Mandant | ohne Grenze |
| `pallet.max_weight_kg` | Eigenes maximales Ladegewicht | Org, Lager, Mandant | ohne Grenze |
| `pallet.limit_check` | Palette außerhalb der Grenzwerte: warnen oder sperren | Org, Lager, Mandant | sperren |
| `pallet.mix_scope` | Was auf einer ausgehenden Palette zusammenkommt | Org, Lager, Mandant | pro Auftrag |
| `pallet.heavy_bottom` | Schwer nach unten, Zerbrechliches nach oben | Org, Lager, Mandant | warnen |
| `pallet.layer_fill_pct` | Nutzbare Fläche pro Lage | Org, Lager | 90 % |
| `pack.box_capacity_check` | Prüfung des Kartons beim Schließen | Org, Lager, Mandant | sperren |

**Eigene Regeln ohne Programmieren.**
- Pro Kunde oder Spediteur: `pallet.rule_set` (verlangter Palettentyp, maximale Höhe und maximales Gewicht einschließlich Palette, ob Mischpaletten angenommen werden). Es gilt der strengste Grenzwert aus Palettentyp, Lager und Kunde, und die Meldung sagt, wessen er ist.
- Pro Artikel: `item.uom_set` (TI, HI, Stapelbarkeit, diese Seite oben) und `item.handling_set` (zerbrechlich, im eigenen Karton versenden). Beide sind über die Massenmigration importierbar.
- Pro Ladeeinheitstyp: `carton.type_set` mit `nestRank`, um zu ändern, was in was kommt (zum Beispiel eine Gitterbox mit Rang 2, die doch auf eine Palette darf).

So sieht es je Branche aus:
- **Lebensmittel**: `lpn.allow_mixed_lots = false` für die Klasse der verderblichen Waren; `pallet.heavy_bottom = block`; schwere Dosen unten und Snacks (zerbrechlich) oben im Plan.
- **Apotheke**: `lpn.allow_mixed_lots = false` auf Organisationsebene, SSCC als Pflicht, Kartonprüfung auf Sperren (Temperatur).
- **E-Commerce / 3PL**: `lpn.allow_mixed_owners = false` (ist schon so), `pallet.mix_scope = customer` für Paletten pro Stopp, eine Palettenregel für jeden Einzelhandelskunden.
- **Autoteile**: Stapelbarkeit und „im eigenen Karton versenden“ für große Teile; wiederverwendbare Kisten mit `lpn.empty`.
- **Nachbarschaftsladen**: nutzt LPN fast nicht; nutzt aber die Verpackungshierarchie (pro Karton annehmen und korrigieren) und die Verteilkisten.

---

## 6. Verwendete echte Daten

Regel: Die Angabe wird so gespeichert, wie die Quelle sie veröffentlicht (mit ihrer Einheit), und für die Anzeige mit Funktionen umgerechnet (`inToCm`, `lbToKg`). Was die Quelle nicht veröffentlicht, bleibt leer und wird aufgelistet. Das Gewicht pro Stück im System wird **abgeleitet** (Bruttogewicht des Kartons geteilt durch die Stückzahl). Die Datenblätter von Conagra nennen keine Einheiten; es wurde geprüft, dass es Zoll, Pfund und Kubikfuß sind, weil das veröffentlichte Volumen aufgeht (16,125 × 10,938 × 3,125 in = 0,319 ft³) und das Nettogewicht auch (24 × 8 oz = 12 lb).

### 6.1 Produkte (18, sieben Typen)

| Demo-SKU | Branche | Produkt | Inner | Karton | Kartonmaße | kg Karton | kg Stück (abgeleitet) | Palette | Was die Quelle nicht veröffentlicht |
|---|---|---|---|---|---|---|---|---|---|
| VC-PB-8 | Lebensmittel | Van Camp's Pork and Beans 8 oz | — | 24 | 40,96×27,78×7,94 cm | 6,739 | 0,281 | 9×15 (3.240 Stk.) | Maße der Dose; GTIN |
| LC-NOOD-12 | Lebensmittel | La Choy Chow Mein Noodles 12 oz | — | 12 | 50,48×29,53×22,86 cm | 4,567 | 0,381 | 8×5 (480) | Maße des Beutels; GTIN |
| SJ-044 | Lebensmittel | Slim Jim Original 0.44 oz | — | 100 | 35,72×21,59×24,61 cm | 6,303 | 0,063 | 14×4 (5.600) | GTIN; tatsächliche Stück pro Karton (das Datenblatt geht nicht auf) |
| AC-HOT-8 | Lebensmittel | Andy Capp's Hot Fries 8 oz | — | 8 | 39,05×31,12×26,99 cm | 2,252 | 0,282 | 10×4 (320) | GTIN |
| DH-LEMON-116 | Lebensmittel | Duncan Hines Zitronenfüllung 116 oz | — | 6 | 47,63×31,75×18,1 cm | 22,589 | 3,765 | 8×7 (336) | SKU; GTIN |
| JONES-BL-24 | Getränke | Jones Soda Berry Lemonade 12 oz (3×8) | 8 | 24 | 38,79×26,34×12,29 cm | 9,525 | 0,397 | 10×10 (2.400) | Maße des 8er-Pakets; Haltbarkeit |
| JONES-DC-24 | Getränke | Jones Soda Diet Cola 12 oz (3×8) | 8 | 24 | 38,79×26,34×12,29 cm | 9,525 | 0,397 | 10×10 (2.400) | ebenso |
| AQF-20-24 | Getränke | Aquafina 20 fl oz | — | 24 | keine Angabe | keine Angabe | keine Angabe | — | Maße und Gewicht des Kartons; TI×HI |
| PF5-500 | Einwegartikel | Becher Frost-Flex PF5 5 oz (20 Stangen zu 25) | 25 | 500 | 32,39×26,04×26,04 cm | 4,082 | 0,008 | 14×4 (28.000) | GTIN; Maße der Stange |
| PH-DLP2620 | Elektronik | Ladegerät Philips DLP2620/05 | 5 | 30 | 52×33,6×22,5 cm | 4,54 | 0,083 (Datenblatt) | — | TI×HI |
| PH-DLP2407 | Elektronik | Ladegerät Philips DLP2407/37 | 2 | 8 | 34,8×21,34×13,46 cm | 0,85 | 0,06 (Datenblatt) | — | TI×HI |
| PH-DLP1352 | Elektronik | Ladegerät Philips DLP1352NB/94 | 6 | 36 | keine Angabe | keine Angabe | keine Angabe | — | Gewicht; Maße von Inner und Karton; TI×HI |
| TYL-500-100 | Apotheke | Tylenol Extra Strength 500 mg, 100 Kapseln | — | 48 | keine Angabe | keine Angabe | keine Angabe | — | Maße und Gewichte; TI×HI |
| GLV-NIT-M | Apotheke | Nitrilhandschuhe Größe M, Schachtel mit 100 | — | 10 | keine Angabe | keine Angabe | keine Angabe | — | Maße und Gewichte; TI×HI; GTIN |
| GILDAN-5000-M | Kleidung | T-Shirt Gildan 5000 Größe M | — | 72 | keine Angabe | keine Angabe | keine Angabe | — | Maße und Gewicht des Kartons |
| TRU-GAV3 | Autoteile | Stapelbare Sichtlagerbox Nr. 3 Truper | 6 | 48 | keine Angabe | keine Angabe | keine Angabe | 384 Stk. | Gewicht; Maße des Masterkartons; TI×HI |
| TRU-CATA36 | Autoteile | Werkbank 36" Truper | — | 1 | keine Angabe | keine Angabe | keine Angabe | 26 Stk. | Gewicht; Maße des Kartons; TI×HI |
| FRAM-PH3593A | Autoteile | Ölfilter Fram PH3593A (3.02 in × 3.39 in) | — | — | — | — | keine Angabe | — | Gewicht; Stück pro Karton; Kartonmaße; TI×HI |

Muster, die `pnpm seed:productos` auf GMA mit maximal 160 cm berechnet (echte Ausgabe dieses Branches): Van Camp's 9×14 (nach Gewicht gekürzt), La Choy 8×5, Duncan Hines 8×4 (nach Gewicht: Kartons zu 22,6 kg), Jones 10×9 (nach Gewicht: 100 Kartons würden die 907 kg überschreiten), Ladegerät DLP2620 6×6 berechnet (149 cm).

### 6.2 Paletten

| Code | Maß | Höhe | Tara | Verwendete Last | Quelle und Hinweise |
|---|---|---|---|---|---|
| GMA-48X40 | 48×40 in (1219×1016 mm) | 14 cm (5,5–6 in) | 18,5 kg (Mittelwert von 15–22 kg) | 907 kg (Minimum des dynamischen Bereichs 2.000–2.800 lb) | Interlake Mecalux, "GMA pallet" |
| EUR-1200X800 | 1200×800 mm (EN 13698-1) | 14 cm | 5,4 kg | 1.000 kg dynamisch | Maß EUR/EPAL laut Mecalux; Kunststoffmodell TAEXP-03 aus dem Katalog Alveo 2026 |
| ISO-1200X1000 | 1200×1000 mm (ISO 6780) | 14 cm | 9 kg | 1.250 kg dynamisch (800 im Regal) | Katalog Alveo 2026, Modell TAR-01 durchbrochen |
| MX-1200X1000-RACK | 1,20×1,00 m | 15 cm | 21 kg | 1.000 kg im Regal (1.200 dynamisch) | Katalog Alveo 2026, STD1011 |

Zur „häufigsten mexikanischen Palette“: **Ich habe keine öffentliche Quelle gefunden, die das sagt**. Im herangezogenen mexikanischen Katalog ist 1200×1000 mm das Maß mit den meisten Modellen für Regale, und der Katalog selbst beschreibt die STD1011 (1200×1000) als „amerikanisches Maß“; die strenge GMA ist 1219×1016. Ich lasse es als offene Entscheidung stehen (Abschnitt 10).

### 6.3 Echte Kundenregel (Beispiel)

Ein Hersteller verlangt von seinen Lieferanten: GMA 48×40 oder 1200×1000, Ladung unter 48 in ohne Palette, unter 1.000 lb (455 kg), ohne Überstand, Schweres unten, keine gemischten Ziele und ein Etikett für Mischladungen. `pnpm seed:productos` lädt das als Regel des Kunden `CLI-48IN` (135,9 cm mit 14-cm-Palette, 455 kg, GMA), und die Tests verwenden sie.

---

## 7. Herangezogene öffentliche Quellen

1. Interlake Mecalux, "GMA pallet" (Maße, Höhe, Tara, Lasten): https://www.interlakemecalux.com/blog/gma-pallet
2. Mecalux, "Euro pallet vs US pallet" (EUR 1200×800, EN 13698-1, ISO 6780, 1200×1000): https://www.mecalux.com/blog/euro-pallet-vs-us-pallet
3. Alveo, Katalog für Kunststoffpaletten 2026 (mexikanische Modelle 1200×800, 1200×1000, statische, dynamische und Regallast): https://alveo.mx/wp-content/uploads/2025/11/Catalogo-Tarimas-de-Plastico-2026.pdf
4. Snap-on, Standard for Pallet and Unit Loads (Höhe, Gewicht, kein Überstand, Schweres unten, Mischladungen): https://Snapon.com/Snap-on-Files/Suppliers/Packaging-and-Labeling-Guidelines/StandardforPalletandUnitLoads.pdf
5. GS1 Australia, SSCC (Aufbau, AI 00): https://www.gs1au.org/standards/id-keys/sscc ; GS1 Schweden, "Create SSCC": https://gs1.se/en/guides/how-to-guides/create-sscc/
6. Leitfaden zur Prüfung der SSCC mit dem Modulo-10-Algorithmus und dem Beispiel 356012345000000012: https://birth1mark.github.io/sscc-check/guide.html
7. Produktdatenblätter (Verpackungsdaten): Conagra Foodservice (Van Camp's, La Choy, Slim Jim, Andy Capp's, Duncan Hines), Foodservice-Leitfaden von Jones Soda, Spezifikationsblatt Frost-Flex PF5 (WebstaurantStore), Produktblätter von Philips (DLP2620/05, DLP2407/37, DLP1352NB/94), McKesson (Tylenol 500 mg), Imperial Brady (Aquafina, Handschuhe MND202), Datenblatt Gildan 5000, technische Datenblätter von Truper (GAV-3, CATA-36X), Plumbers Stock (Fram PH3593A). Jede URL steht in ihrem Datensatz in `apps/server/src/demo/productos-reales.ts`.
8. Liverpool (mexikanische Kaufhauskette), Lieferantenhandbuch zur Volumetrie (wie Kartons gemessen werden, Ausrichtungssymbole, Stapelung und Stapelgrenze, maximale Höhe von 2,60 m in einem Distributionszentrum): https://portal-servicios.liverpool.com.mx/irj/go/km/docs/documents/Anonymous/Est%c3%a1ndares%20de%20Entrega/Volumetria/Manual%20de%20proveedor%20-%20Volumetr%23a%20Soft%20Line%2c%20Hard%20Line%20y%20Big%20Ticket%20V5.2%2020190129.pdf

Sie dienten nur dazu, Prozesse zu verstehen und Maße zu übernehmen; es wurde kein Text, keine Seite und kein Code eines WMS-Anbieters kopiert.

---

## 8. Lückenmatrix

Stand „vorher“ gegen den Basis-Branch `fase-9` (28560e6).

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Verschachtelte LPN (Palette > Karton) | Fehlt (flache LPN) | Erfüllt | `lpn.nest`; Test "arma cajas, las anida…" |
| Detail der LPN nach Artikel, Charge, MHD, Seriennummer, Mandant | Teilweise (Salden ohne Ansicht) | Erfüllt | `view.lpn` (Knoten mit Positionen sowie Kartons + losen Stücken) |
| Ladeeinheitstypen mit Maßen und Tara | Teilweise (nur Kartons und Palette beim Packen) | Erfüllt | `carton.type_set` mit Gitterbox, Container, maximaler Höhe, Rang, Quelle |
| Den Baum mit einem Scan bewegen, eine Bewegung pro Saldo | Teilweise (`putaway.confirm_lpn` nur Einlagerungsaufgaben, ohne Unter-LPN) | Erfüllt | `lpn.move`; der Test zählt Bewegungen und Journal |
| Anlegen, entschachteln, teilen, zusammenführen, neu etikettieren, auflösen, leeren | Teilweise (teilen, zusammenführen und neu etikettieren flach) | Erfüllt | Befehle aus 3.3; Tests des Blocks |
| Historie der LPN | Fehlt | Erfüllt | `wms.lpn_event` + Bewegungen in `view.lpn` |
| X1–X3 verschachteln (sich selbst, Kreis, Palette in Karton) | Fehlt | Erfüllt | "excepciones al anidar…" |
| X4 LPN auf zwei Lagerplätzen | Teilweise (nur bei der Annahme) | Erfüllt (sofort und Absicherung in der Datenbank) | "un LPN no queda en dos ubicaciones…" |
| X5–X6 abgeschlossen, versendet, storniert | Fehlt | Erfüllt | "cerrado, embarcado y anulado…" |
| X7–X9 Mischungen in der LPN | Fehlt | Erfüllt (einstellbar) | "mezclas…" |
| X10 umlagern mit reserviertem Teil | Teilweise (nur beim Zusammenführen) | Erfüllt, nennt die Aufträge | "no se mueve, desarma ni vacía…" |
| X11–X12 Etikett doppelt, verwendet, SSCC | Teilweise (doppelt beim Neuetikettieren) | Erfüllt | "etiqueta repetida…", "con formato SSCC…" |
| Hierarchie mit TI, HI, Stapelbarkeit, diese Seite oben | Teilweise (Faktor, Maße, Gewicht) | Erfüllt | `item.uom_set`; "TI×HI debe cuadrar…" |
| Umrechnung per Faktor bei Korrekturen, Status und Mandant | Fehlt (zählte Kartons als Stück) | Erfüllt | "el ajuste por código de caja…" |
| Palettenmuster (TI×HI) berechnet und gekürzt | Fehlt | Erfüllt | `view.pallet_pattern`; Mustertests |
| Aufbau von Bestandspaletten mit Prüfung | Fehlt | Erfüllt | `lpn.build`; "arma una tarima monoproducto…" |
| Palettenabschluss mit Höhe und Gewicht | Fehlt | Erfüllt | `lpn.close`, `pack.close`; X13–X15 |
| Grenzwerte pro Kunde oder Spediteur | Fehlt | Erfüllt | `pallet.rule_set`; "cajas sobre tarima…" |
| Mischpalette pro Auftrag oder Stopp, Mischung von Kunden | Fehlt (nur derselbe Auftrag) | Erfüllt | `pallet.mix_scope`; "mezcla de clientes…" |
| Lagen, Stapelbarkeit, schwer nach unten bei ausgehender Palette | Fehlt | Erfüllt | `pack.nest`/`pack.open`; X16–X17 |
| Palettenplan für einen Auftrag oder Stopp | Fehlt | Erfüllt | `view.pallet_plan`; "plan de tarimas…" |
| Kartonauswahl mit Unverträglichem, Alleinversand, Packreihenfolge | Teilweise (Volumen und Gewicht) | Erfüllt | `pack.suggest`; "cartonización…" |
| Kartonprüfung beim Schließen (Gewicht, Volumen, Mischungen) | Teilweise (Gewicht gegen erwartetes) | Erfüllt | "cierre de caja…" |
| LPN-Etikett und SSCC GS1-128 | Fehlt | Erfüllt | `view.lpn_label`, `lpn.print`; "con formato SSCC…" |
| Echte Produkte und Paletten mit Quellen | Fehlt | Erfüllt (18 Produkte, 4 Paletten, 1 Regel) | `productos-reales.ts`, `pnpm seed:productos` |
| Seite für Ladeeinheiten | Fehlt | Erfüllt | `/contenedores` |
| RF aufbauen, verschachteln, umlagern, abschließen, auflösen | Teilweise (Palette annehmen und einlagern) | Erfüllt | `ui.ts`; vorhandener Test der RF-Abläufe |

---

## 9. Änderungen an gemeinsam genutzten Dateien

- `core/inventory.ts` (`applyMovement`): 4 Zeilen, die `assertLpnAccepts` aufrufen, wenn eine Bewegung Ware von außen in eine LPN bringt.
- `core/errors.ts`: Der Datenbankcode `WM409` (Regeln mit eigener Meldung, etwa „eine LPN auf zwei Lagerplätzen“) wird mit seiner Meldung in einen Konflikt übersetzt.
- `modules/inventory.ts`: `inventory.adjust` und `inventory.change_status` multiplizieren mit dem Faktor der gescannten Einheit; `inventory-control.ts`: dasselbe in `inventory.owner_change` und in den drei LPN-Hilfsfunktionen.
- `modules/outbound.ts`: `pack.open` mit Palette läuft über `placeOnPallet`; `pack.close` akzeptiert `heightCm` und ruft `checkContainerOnClose` auf.
- `modules/locations.ts`: `item.uom_set` mit TI, HI, Stapelbarkeit und Ausrichtung; `view.item_packaging` zeigt sie an.
- `modules/security.ts`: Berechtigungen `lpn.*` und `pallet.*` für die Schichtleitung und die für die Lagerhalle für das Lagerpersonal (die Migration fügt sie bestehenden Organisationen hinzu).
- `labels/code128.ts`, `labels/zpl.ts`: GS1-128.
- `test/inventario.test.ts`: eine Zeile. Das Neuetikettieren mit dem Code einer LPN, die zusammengeführt (und deshalb storniert) wurde, sagt jetzt „wurde schon verwendet“ statt „existiert schon“.

---

## 10. Offen (ehrlich gesagt) und offene Entscheidungen

1. **Eine ausgehende Palette auf den Lkw zu laden, lädt ihre Kartons nicht mit.** `load.scan` (Beladungs-Block) erfasst nur die gescannte Ladeeinheit; stehen die Kartons auf einer Palette, werden sie heute einzeln gescannt. Naheliegend wäre, dass das Scannen der Palette ihre Kartons mitlädt (und das Abladen sie mit ablädt). Ich habe es nicht geändert, weil es zum Beladungs-Block gehört und dessen Zählung der „erwarteten“ berührt; es ist eine kleine Änderung.
2. **Pro Stopp gemischte ausgehende Paletten hängen weiterhin an einem Auftrag.** `wms.container.order_id` ist Pflicht; eine Palette pro Stopp gehört zu dem Auftrag, mit dem sie geöffnet wurde, und trägt Kartons anderer Aufträge desselben Kunden. Die Packliste der anderen Aufträge zeigt ihre Kartons mit „auf Palette X“. Eine Palette ohne Auftrag würde Änderungen an Beladung und Versand verlangen.
3. **Bestands-LPN und ausgehende Kartons sind zwei Welten.** Beim Kommissionieren verlässt die Ware die LPN und geht ohne LPN in den Bereitstellungsbereich; das Packen erfasst seine Kartons in `wms.container`. Eine ganze Palette (LPN) direkt zum Versand zu kommissionieren, ohne sie aufzulösen, ist offen (der Kommissionier-Block hat es schon als offenen Punkt 7 notiert).
4. **Inventur innerhalb einer LPN.** `count.submit` zählt weiterhin nur, was nicht in einer LPN ist (offener Punkt des Bestands-Blocks); „pro LPN“ zu zählen (ich scanne das Etikett und bestätige den Inhalt, ohne sie zu öffnen) ist der nächste Schritt.
5. **Anordnung der Kartons in der Lage.** Die Lagenberechnung erfolgt nach Fläche mit einem Füllgrad, nicht als exakte geometrische Anordnung (sie zeichnet nicht, wo jeder Karton steht, und keine verschränkten Muster). Das ist ehrlich für einen Vorschlag an den Palettenaufbau; ein 3D-Optimierer wäre eine weitere Runde.
6. **Stapelbarkeit bei ausgehenden Paletten** nutzt die Stapelbarkeit der Karton-Einheit der Artikel, die im Packkarton stecken; ein Packkarton mit einem Artikel „nicht stapeln“ übernimmt diese Einschränkung.
7. **Etikett**: eine einzige LPN-Vorlage (4×6 in). Vorlagen pro Kunde (Palettenetikett mit Kundendaten, wie der Einzelhandel es verlangt) bleiben für den Block Anpassung.
8. **E2E**: Ich habe `/contenedores` zu `pantallas.spec.ts` hinzugefügt, aber Playwright auf diesem Rechner nicht ausgeführt.

**Entscheidungen für den Projektinhaber.**
- Welche Palette nehmen wir in der Demo als „mexikanischen Standard“? Ich schlage 1200×1000 mm (MX-1200X1000-RACK) vor, solange keine Quelle etwas anderes sagt; wenn du eine mexikanische Norm oder einen Verband kennst, der sie festlegt, zitiere ich sie.
- Werkseinstellungen: Ich habe gewählt, beim Abschließen einer Palette außerhalb der Grenzwerte und beim Schließen eines Kartons mit Übergewicht oder unverträglichen Mischungen zu sperren und bei „schwer nach unten“ nur zu warnen. Gilt das so für alle Branchen?
- Der Katalog nutzt Produkte von US-Marken, weil sie vollständige Logistikdatenblätter veröffentlichen (TI×HI, Gewicht und Kartonmaße). Wenn du Zugang zu öffentlichen mexikanischen Logistikdatenblättern hast (aus dem Einzelhandel oder von Herstellern), ersetze ich sie.
