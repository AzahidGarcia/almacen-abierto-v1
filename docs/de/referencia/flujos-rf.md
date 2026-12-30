# Abläufe des Handscanners (erzeugte Referenz)

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

Das sind die Standardabläufe: die, die der Handscanner ausführt, solange kein anderes Design mit dem Ablauf-Designer veröffentlicht wird. Jedes Diagramm stammt aus derselben Engine, die der Handscanner nutzt (`apps/server/src/modules/rf-engine.ts`); was gezeichnet ist, ist also das, was läuft.

So liest du das Diagramm: Die Kästen sind Seiten, die Rauten Bedingungen (der Schritt erscheint nur, wenn sie erfüllt ist), die doppelten Kästen der Befehl, der gesendet wird, und die gestrichelten Linien Ausnahmen (stimmt nicht überein, Server lehnt ab, Buttons wie „Fehlmenge melden“) oder Wiederholungen (nächste Position oder Aufgabe). Die Abkürzungen sind die Standardeinstellungen (Einstellung `ui.rf_speed`).

Wenn eine Organisation ein eigenes Design veröffentlicht, wird seine Dokumentation beim Veröffentlichen erzeugt: Sieh in `view.flow_doc` nach oder nutze den Button „Dokumentation“ im Designer. Siehe das [Administrationshandbuch](../manuales/administracion/estandar.md) und das [technische Handbuch](../manuales/tecnico/estandar.md).

| Ablauf | ID | Befehl | Seiten |
|---|---|---|---|
| 📥 [Annehmen](#flujo-receive) | `receive` | `receipt.receive_line` | 11 |
| 🧱 [Palette annehmen](#flujo-receive-pallet) | `receive_pallet` | `receipt.receive_lpn` | 2 |
| ⛔ [Am Tor ablehnen](#flujo-refuse) | `refuse` | `receipt.refuse` | 4 |
| ❓ [Unbekannter Artikel](#flujo-receive-unknown) | `receive_unknown` | `receipt.receive_unknown` | 3 |
| 🏗️ [Palette einlagern](#flujo-putaway-pallet) | `putaway_pallet` | `putaway.confirm_lpn` | 3 |
| 🔬 [Prüfen](#flujo-inspect) | `inspect` | `receipt.inspection_decide` | 6 |
| 📦 [Einlagern](#flujo-putaway) | `putaway` | `putaway.confirm` | 3 |
| 🛒 [Kommissionieren](#flujo-pick) | `pick` | `pick.confirm` | 5 |
| 🛒 [In den Wagen kommissionieren](#flujo-pick-cluster) | `pick_cluster` | `pick.confirm` | 5 |
| ➕ [Zu viel kommissioniert](#flujo-pick-over) | `pick_over` | `pick.confirm` | 5 |
| 🕳️ [Lagerplatz leer](#flujo-pick-empty) | `pick_empty` | `pick.location_empty` | 2 |
| 💥 [Artikel beschädigt](#flujo-pick-damaged) | `pick_damaged` | `pick.damaged` | 4 |
| ↪️ [Von anderem Lagerplatz kommissionieren](#flujo-pick-alternate) | `pick_alternate` | `pick.from_alternate` | 4 |
| 🔄 [Artikel ersetzen](#flujo-pick-substitute) | `pick_substitute` | `pick.substitute` | 5 |
| ↩️ [Entnahme rückgängig machen](#flujo-pick-undo) | `pick_undo` | `pick.undo` | 2 |
| 🔁 [Nachschub machen](#flujo-replenish) | `replenish` | `replenish.confirm` | 1 |
| 🔢 [Zählen](#flujo-count) | `count` | `count.submit` | 3 |
| 🚚 [Umlagerung annehmen](#flujo-transfer-receive) | `transfer_receive` | `inventory.transfer_receive` | 5 |
| 🚚 [Lkw beladen](#flujo-load) | `load` | `load.scan` | 1 |
| 🧱 [Palette aufbauen](#flujo-lpn-build) | `lpn_build` | `lpn.build` | 6 |
| 📦 [Karton auf Palette](#flujo-lpn-nest) | `lpn_nest` | `lpn.nest` | 2 |
| 🚜 [Ganze Palette umlagern](#flujo-lpn-move) | `lpn_move` | `lpn.move` | 2 |
| 🔒 [Palette abschließen](#flujo-lpn-close) | `lpn_close` | `lpn.close` | 3 |
| 🪓 [Palette auflösen](#flujo-lpn-dismantle) | `lpn_dismantle` | `lpn.dismantle` | 2 |
| ↔️ [Umlagern](#flujo-move) | `move` | `inventory.move` | 5 |
| 🚛 [Pforte](#flujo-yard-check-in) | `yard_check_in` | `yard.check_in` | 8 |
| 🚚 [Anhänger umsetzen](#flujo-yard-move) | `yard_move` | `yard.move_confirm` | 4 |
| ↩️ [Retoure annehmen](#flujo-return-receive) | `return_receive` | `rma.receive_line` | 7 |
| 🔍 [Retoure prüfen](#flujo-return-inspect) | `return_inspect` | `rma.inspect` | 8 |
| 🧩 [Komponenten bereitstellen](#flujo-kit-stage) | `kit_stage` | `kit.stage` | 5 |
| 🎁 [Set zusammenbauen](#flujo-kit-build) | `kit_build` | `kit.build` | 3 |

<a id="flujo-receive"></a>

## 📥 Annehmen (`receive`)

Befehl, der am Ende aufgerufen wird: `receipt.receive_line` · Berechtigung `receipt.receive_line` · wiederholt sich, ohne zu verlassen.

Vorher (einmalig): Scanne das Tor → Lieferavis (ASN), falls vorhanden → Bestellung beim Lieferanten, falls kein ASN vorliegt und mit `receipt.open` öffnen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Artikel | `sku` | Scannen | — |
| 2 | Menge | `qty` | Zahl erfassen | schlägt die Angabe des Artikels vor; vorgeschlagen: 1 |
| 3 | Einheit (PZA, CAJA…), falls nicht Stück | `uom` | Tippen | kann übersprungen werden; hinter „Mehr Angaben“ |
| 4 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden; schlägt die Angabe des Artikels vor |
| 5 | MHD | `expiryDate` | Datum erfassen | nur wenn der Artikel ist MHD-geführt; kann übersprungen werden; schlägt die Angabe des Artikels vor |
| 6 | Seriennummer | `serial` | Scannen | nur wenn der Artikel ist seriennummerngeführt; kann übersprungen werden |
| 7 | Palettenetikett (LPN) | `lpnCode` | Scannen | kann übersprungen werden; hinter „Mehr Angaben“ |
| 8 | Temperatur °C | `temperatureC` | Zahl erfassen | nur wenn der Artikel verlangt Temperatur; kann übersprungen werden |
| 9 | Tatsächliches Gewicht (kg), bei variablem Gewicht | `actualWeightKg` | Zahl erfassen | nur wenn der Artikel hat variables Gewicht; kann übersprungen werden |
| 10 | Wie viele sind beschädigt? | `damagedQty` | Zahl erfassen | kann übersprungen werden; hinter „Mehr Angaben“ |
| 11 | Grund der Beschädigung | `damageReason` | Auswählen | nur wenn damagedQty ist größer als null; kann übersprungen werden |

Am Ende steht: *{qty} von {sku}[ Charge {lotCode}][ auf Palette {lpnCode}] angenommen[ ({damagedQty} beschädigt)].*

```mermaid
flowchart TD
  inicio(["Tipp Recibir an"])
  previo0["Scanne das Tor"]
  previo1["Lieferavis (ASN), falls vorhanden (überspringbar)"]
  previo2["Bestellung beim Lieferanten, falls kein ASN vorliegt (überspringbar)"]
  previo_cmd[["Öffnet mit receipt.open (einmal)"]]
  p0["Scannen: Scanne den Artikel"]
  p1["Zahl erfassen: Menge · schlägt die Angabe des Artikels vor · vorgeschlagen: 1"]
  d2{"„Mehr Angaben“ angetippt?"}
  p2["Tippen: Einheit (PZA, CAJA…), falls nicht Stück · kann übersprungen werden · hinter „Mehr Angaben“"]
  d3{"¿der Artikel ist chargengeführt?"}
  p3["Scannen: Charge · kann übersprungen werden · schlägt die Angabe des Artikels vor"]
  d4{"¿der Artikel ist MHD-geführt?"}
  p4["Datum erfassen: MHD · kann übersprungen werden · schlägt die Angabe des Artikels vor"]
  d5{"¿der Artikel ist seriennummerngeführt?"}
  p5["Scannen: Seriennummer · kann übersprungen werden"]
  d6{"„Mehr Angaben“ angetippt?"}
  p6["Scannen: Palettenetikett (LPN) · kann übersprungen werden · hinter „Mehr Angaben“"]
  d7{"¿der Artikel verlangt Temperatur?"}
  p7["Zahl erfassen: Temperatur °C · kann übersprungen werden"]
  d8{"¿der Artikel hat variables Gewicht?"}
  p8["Zahl erfassen: Tatsächliches Gewicht (kg), bei variablem Gewicht · kann übersprungen werden"]
  d9{"„Mehr Angaben“ angetippt?"}
  p9["Zahl erfassen: Wie viele sind beschädigt? · kann übersprungen werden · hinter „Mehr Angaben“"]
  d10{"¿damagedQty ist größer als null?"}
  p10["Auswählen: Grund der Beschädigung · kann übersprungen werden"]
  comando[["Schickt receipt.receive_line"]]
  fin(["Grüne Meldung: «qty» von «sku» Charge «lotCode» auf Palette «lpnCode» angenommen («damagedQty» beschädigt)."])
  salida(["Zum Menü"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"ja"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"ja"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"ja"| p5
  p5 --> d6
  d5 -->|"no"| d6
  d6 -->|"ja"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"ja"| p7
  p7 --> d8
  d7 -->|"no"| d8
  d8 -->|"ja"| p8
  p8 --> d9
  d8 -->|"no"| d9
  d9 -->|"ja"| p9
  p9 --> d10
  d9 -->|"no"| d10
  d10 -->|"ja"| p10
  p10 --> comando
  d10 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p10
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-receive-pallet"></a>

## 🧱 Palette annehmen (`receive_pallet`)

Befehl, der am Ende aufgerufen wird: `receipt.receive_lpn` · Berechtigung `receipt.receive_line` · wiederholt sich, ohne zu verlassen.

Vorher (einmalig): Scanne das Tor → Lieferavis (ASN), falls vorhanden → Bestellung beim Lieferanten, falls kein ASN vorliegt und mit `receipt.open` öffnen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne das Palettenetikett (LPN) | `lpnCode` | Scannen | — |
| 2 | Temperatur °C | `temperatureC` | Zahl erfassen | kann übersprungen werden |

Am Ende steht: *Palette {lpnCode} angenommen.*

```mermaid
flowchart TD
  inicio(["Tipp Recibir tarima an"])
  previo0["Scanne das Tor"]
  previo1["Lieferavis (ASN), falls vorhanden (überspringbar)"]
  previo2["Bestellung beim Lieferanten, falls kein ASN vorliegt (überspringbar)"]
  previo_cmd[["Öffnet mit receipt.open (einmal)"]]
  p0["Scannen: Scanne das Palettenetikett (LPN)"]
  p1["Zahl erfassen: Temperatur °C · kann übersprungen werden"]
  comando[["Schickt receipt.receive_lpn"]]
  fin(["Grüne Meldung: Palette «lpnCode» angenommen."])
  salida(["Zum Menü"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p1
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-refuse"></a>

## ⛔ Am Tor ablehnen (`refuse`)

Befehl, der am Ende aufgerufen wird: `receipt.refuse` · Berechtigung `receipt.receive_line` · wiederholt sich, ohne zu verlassen.

Vorher (einmalig): Scanne das Tor → Lieferavis (ASN), falls vorhanden → Bestellung beim Lieferanten, falls kein ASN vorliegt und mit `receipt.open` öffnen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Artikel | `sku` | Scannen | — |
| 2 | Abgewiesene Menge | `qty` | Zahl erfassen | — |
| 3 | Grund | `reason` | Auswählen | — |
| 4 | Notiz | `note` | Tippen | kann übersprungen werden; hinter „Mehr Angaben“ |

Am Ende steht: *{qty} von {sku} abgelehnt ({reason}).*

```mermaid
flowchart TD
  inicio(["Tipp Rechazar en andén an"])
  previo0["Scanne das Tor"]
  previo1["Lieferavis (ASN), falls vorhanden (überspringbar)"]
  previo2["Bestellung beim Lieferanten, falls kein ASN vorliegt (überspringbar)"]
  previo_cmd[["Öffnet mit receipt.open (einmal)"]]
  p0["Scannen: Scanne den Artikel"]
  p1["Zahl erfassen: Abgewiesene Menge"]
  p2["Auswählen: Grund"]
  d3{"„Mehr Angaben“ angetippt?"}
  p3["Tippen: Notiz · kann übersprungen werden · hinter „Mehr Angaben“"]
  comando[["Schickt receipt.refuse"]]
  fin(["Grüne Meldung: «qty» von «sku» abgelehnt («reason»)."])
  salida(["Zum Menü"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"ja"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p3
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-receive-unknown"></a>

## ❓ Unbekannter Artikel (`receive_unknown`)

Befehl, der am Ende aufgerufen wird: `receipt.receive_unknown` · Berechtigung `receipt.receive_line` · wiederholt sich, ohne zu verlassen.

Vorher (einmalig): Scanne das Tor → Lieferavis (ASN), falls vorhanden → Bestellung beim Lieferanten, falls kein ASN vorliegt und mit `receipt.open` öffnen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne oder tippe, was auf dem Etikett steht | `scannedCode` | Scannen | — |
| 2 | Menge | `qty` | Zahl erfassen | — |
| 3 | Beschreibe die Ware (Farbe, Marke, Verpackung) | `description` | Tippen | — |

Am Ende steht: *{qty} von „{scannedCode}“ als unbekannter Artikel erfasst.*

```mermaid
flowchart TD
  inicio(["Tipp Artículo desconocido an"])
  previo0["Scanne das Tor"]
  previo1["Lieferavis (ASN), falls vorhanden (überspringbar)"]
  previo2["Bestellung beim Lieferanten, falls kein ASN vorliegt (überspringbar)"]
  previo_cmd[["Öffnet mit receipt.open (einmal)"]]
  p0["Scannen: Scanne oder tippe, was auf dem Etikett steht"]
  p1["Zahl erfassen: Menge"]
  p2["Tippen: Beschreibe die Ware (Farbe, Marke, Verpackung)"]
  comando[["Schickt receipt.receive_unknown"]]
  fin(["Grüne Meldung: «qty» von „«scannedCode»“ als unbekannter Artikel erfasst."])
  salida(["Zum Menü"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p2
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-putaway-pallet"></a>

## 🏗️ Palette einlagern (`putaway_pallet`)

Befehl, der am Ende aufgerufen wird: `putaway.confirm_lpn` · Berechtigung `putaway.confirm` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne die Palette (LPN) | `lpnCode` | Scannen | — |
| 2 | Scanne den Ziel-Lagerplatz | `toLocationCode` | Scannen | — |
| 3 | Grund, falls nicht der vorgeschlagene | `overrideReason` | Tippen | kann übersprungen werden |

Am Ende steht: *Palette {lpnCode} auf {toLocationCode} eingelagert.*

```mermaid
flowchart TD
  inicio(["Tipp Acomodar tarima an"])
  p0["Scannen: Scanne die Palette (LPN)"]
  p1["Scannen: Scanne den Ziel-Lagerplatz"]
  p2["Tippen: Grund, falls nicht der vorgeschlagene · kann übersprungen werden"]
  comando[["Schickt putaway.confirm_lpn"]]
  fin(["Grüne Meldung: Palette «lpnCode» auf «toLocationCode» eingelagert."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p2
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-inspect"></a>

## 🔬 Prüfen (`inspect`)

Befehl, der am Ende aufgerufen wird: `receipt.inspection_decide` · Berechtigung `receipt.inspection_decide` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne die Prüfung (INS-…) | `inspectionNumber` | Scannen | — |
| 2 | Prüfentscheid | `result` | Auswählen | — |
| 3 | Freigegebene Menge (falls teilweise) | `acceptedQty` | Zahl erfassen | nur wenn result ist partial; kann übersprungen werden |
| 4 | Abgewiesene Menge (falls teilweise) | `rejectedQty` | Zahl erfassen | nur wenn result ist partial; kann übersprungen werden |
| 5 | Abgelehntes geht nach | `disposition` | Auswählen | nur wenn result ist rejected oder partial; kann übersprungen werden |
| 6 | Grund / Notiz | `note` | Tippen | kann übersprungen werden; hinter „Mehr Angaben“ |

Am Ende steht: *Prüfung {inspectionNumber}: {result}.*

```mermaid
flowchart TD
  inicio(["Tipp Inspeccionar an"])
  p0["Scannen: Scanne die Prüfung (INS-…)"]
  p1["Auswählen: Prüfentscheid"]
  d2{"¿result ist partial?"}
  p2["Zahl erfassen: Freigegebene Menge (falls teilweise) · kann übersprungen werden"]
  d3{"¿result ist partial?"}
  p3["Zahl erfassen: Abgewiesene Menge (falls teilweise) · kann übersprungen werden"]
  d4{"¿result ist rejected oder partial?"}
  p4["Auswählen: Abgelehntes geht nach · kann übersprungen werden"]
  d5{"„Mehr Angaben“ angetippt?"}
  p5["Tippen: Grund / Notiz · kann übersprungen werden · hinter „Mehr Angaben“"]
  comando[["Schickt receipt.inspection_decide"]]
  fin(["Grüne Meldung: Prüfung «inspectionNumber»: «result»."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"ja"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"ja"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"ja"| p5
  p5 --> comando
  d5 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p5
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-putaway"></a>

## 📦 Einlagern (`putaway`)

Befehl, der am Ende aufgerufen wird: `putaway.confirm` · Berechtigung `putaway.confirm` · arbeitet mit Aufgaben vom Typ putaway.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Ziel-Lagerplatz | `toLocationCode` | Scannen | — |
| 2 | Menge | `qty` | Zahl erfassen | kann übersprungen werden; der Wert der Aufgabe wird ohne Nachfrage übernommen |
| 3 | Grund, falls nicht der vorgeschlagene | `overrideReason` | Tippen | nur wenn toLocationCode ist nicht das, was die Aufgabe verlangt hat; kann übersprungen werden |

Am Ende steht: *{qty|task.qty} von {task.sku} auf {toLocationCode} eingelagert.*

```mermaid
flowchart TD
  inicio(["Tipp Acomodar an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Ziel-Lagerplatz"]
  p1["Zahl erfassen: Menge · kann übersprungen werden · der Wert der Aufgabe wird ohne Nachfrage übernommen"]
  d2{"¿toLocationCode ist nicht das, was die Aufgabe verlangt hat?"}
  p2["Tippen: Grund, falls nicht der vorgeschlagene · kann übersprungen werden"]
  comando[["Schickt putaway.confirm"]]
  fin(["Grüne Meldung: «qty oder task.qty» von «task.sku» auf «toLocationCode» eingelagert."])
  salida(["Zum Menü"])
  x0>"Lagerplatz voll (putaway.report_full)"]
  x1>"Unterbrechen (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p2
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
  p0 -.->|"Schaltfläche"| x1
  x1 -.-> salida
```

<a id="flujo-pick"></a>

## 🛒 Kommissionieren (`pick`)

Befehl, der am Ende aufgerufen wird: `pick.confirm` · Berechtigung `pick.confirm` · arbeitet mit Aufgaben vom Typ pick.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Lagerplatz | `locationCode` | Scannen | — |
| 2 | Scanne den Artikel | `sku` | Scannen | — |
| 3 | Charge | `lotCode` | Scannen | nur wenn die Aufgabe hat lot code; kann übersprungen werden |
| 4 | Menge | `qty` | Zahl erfassen | wenn die Aufgabe 1 verlangt, wird nicht gefragt |
| 5 | Tatsächliches Gewicht (kg), bei variablem Gewicht | `actualWeightKg` | Zahl erfassen | nur wenn die Aufgabe hat catch weight; kann übersprungen werden |

Am Ende steht: *{qty} von {sku} von {locationCode} kommissioniert.*

```mermaid
flowchart TD
  inicio(["Tipp Surtir an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Lagerplatz"]
  p1["Scannen: Scanne den Artikel"]
  d2{"¿die Aufgabe hat lot code?"}
  p2["Scannen: Charge · kann übersprungen werden"]
  p3["Zahl erfassen: Menge · wenn die Aufgabe 1 verlangt, wird nicht gefragt"]
  d4{"¿die Aufgabe hat catch weight?"}
  p4["Zahl erfassen: Tatsächliches Gewicht (kg), bei variablem Gewicht · kann übersprungen werden"]
  comando[["Schickt pick.confirm"]]
  fin(["Grüne Meldung: «qty» von «sku» von «locationCode» kommissioniert."])
  salida(["Zum Menü"])
  x0>"Fehlmenge melden (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p0
  p0 --> p1
  p1 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"ja"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p4
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-pick-cluster"></a>

## 🛒 In den Wagen kommissionieren (`pick_cluster`)

Befehl, der am Ende aufgerufen wird: `pick.confirm` · Berechtigung `pick.confirm` · arbeitet mit Aufgaben vom Typ pick.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Lagerplatz | `locationCode` | Scannen | — |
| 2 | Scanne den Artikel | `sku` | Scannen | — |
| 3 | Charge | `lotCode` | Scannen | nur wenn die Aufgabe hat lot code; kann übersprungen werden |
| 4 | Menge | `qty` | Zahl erfassen | wenn die Aufgabe 1 verlangt, wird nicht gefragt |
| 5 | Scanne den Behälter des Auftrags | `containerCode` | Scannen | — |

Am Ende steht: *{qty} von {sku} von {locationCode} in den Behälter {containerCode} kommissioniert.*

```mermaid
flowchart TD
  inicio(["Tipp Surtir a carrito an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Lagerplatz"]
  p1["Scannen: Scanne den Artikel"]
  d2{"¿die Aufgabe hat lot code?"}
  p2["Scannen: Charge · kann übersprungen werden"]
  p3["Zahl erfassen: Menge · wenn die Aufgabe 1 verlangt, wird nicht gefragt"]
  p4["Scannen: Scanne den Behälter des Auftrags"]
  comando[["Schickt pick.confirm"]]
  fin(["Grüne Meldung: «qty» von «sku» von «locationCode» in den Behälter «containerCode» kommissioniert."])
  salida(["Zum Menü"])
  x0>"Fehlmenge melden (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p0
  p0 --> p1
  p1 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p4
  p4 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p4
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-pick-over"></a>

## ➕ Zu viel kommissioniert (`pick_over`)

Befehl, der am Ende aufgerufen wird: `pick.confirm` · Berechtigung `pick.confirm` · arbeitet mit Aufgaben vom Typ pick.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Lagerplatz | `locationCode` | Scannen | — |
| 2 | Scanne den Artikel | `sku` | Scannen | — |
| 3 | Charge | `lotCode` | Scannen | nur wenn die Aufgabe hat lot code; kann übersprungen werden |
| 4 | Entnommene Menge | `qty` | Zahl erfassen | wird zweimal erfasst |
| 5 | Bestätigst du, dass du zu viel genommen hast? | `confirmOverPick` | Auswählen | — |

Am Ende steht: *{qty} von {sku} von {locationCode} kommissioniert (Übermenge, bestätigt).*

```mermaid
flowchart TD
  inicio(["Tipp Surtí de más an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Lagerplatz"]
  p1["Scannen: Scanne den Artikel"]
  d2{"¿die Aufgabe hat lot code?"}
  p2["Scannen: Charge · kann übersprungen werden"]
  p3["Zahl erfassen: Entnommene Menge · wird zweimal erfasst"]
  p4["Auswählen: Bestätigst du, dass du zu viel genommen hast?"]
  comando[["Schickt pick.confirm"]]
  fin(["Grüne Meldung: «qty» von «sku» von «locationCode» kommissioniert (Übermenge, bestätigt)."])
  salida(["Zum Menü"])
  x0>"Fehlmenge melden (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p0
  p0 --> p1
  p1 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p4
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-pick-empty"></a>

## 🕳️ Lagerplatz leer (`pick_empty`)

Befehl, der am Ende aufgerufen wird: `pick.location_empty` · Berechtigung `pick.location_empty` · arbeitet mit Aufgaben vom Typ pick.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den leeren Lagerplatz | `locationCode` | Scannen | — |
| 2 | Kommentar | `reason` | Tippen | kann übersprungen werden; hinter „Mehr Angaben“ |

Am Ende steht: *Lagerplatz {locationCode} als leer gemeldet.*

```mermaid
flowchart TD
  inicio(["Tipp Ubicación vacía an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den leeren Lagerplatz"]
  d1{"„Mehr Angaben“ angetippt?"}
  p1["Tippen: Kommentar · kann übersprungen werden · hinter „Mehr Angaben“"]
  comando[["Schickt pick.location_empty"]]
  fin(["Grüne Meldung: Lagerplatz «locationCode» als leer gemeldet."])
  salida(["Zum Menü"])
  x0>"Fehlmenge melden (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p0
  p0 --> d1
  d1 -->|"ja"| p1
  p1 --> comando
  d1 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p1
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-pick-damaged"></a>

## 💥 Artikel beschädigt (`pick_damaged`)

Befehl, der am Ende aufgerufen wird: `pick.damaged` · Berechtigung `pick.damaged` · arbeitet mit Aufgaben vom Typ pick.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Lagerplatz | `locationCode` | Scannen | — |
| 2 | Scanne den beschädigten Artikel | `sku` | Scannen | — |
| 3 | Beschädigte Stücke | `damagedQty` | Zahl erfassen | — |
| 4 | Welcher Schaden vorliegt | `reason` | Tippen | — |

Am Ende steht: *{damagedQty} von {sku} auf {locationCode} als beschädigt gemeldet.*

```mermaid
flowchart TD
  inicio(["Tipp Artículo dañado an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Lagerplatz"]
  p1["Scannen: Scanne den beschädigten Artikel"]
  p2["Zahl erfassen: Beschädigte Stücke"]
  p3["Tippen: Welcher Schaden vorliegt"]
  comando[["Schickt pick.damaged"]]
  fin(["Grüne Meldung: «damagedQty» von «sku» auf «locationCode» als beschädigt gemeldet."])
  salida(["Zum Menü"])
  x0>"Fehlmenge melden (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p0
  p0 --> p1
  p1 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p3
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-pick-alternate"></a>

## ↪️ Von anderem Lagerplatz kommissionieren (`pick_alternate`)

Befehl, der am Ende aufgerufen wird: `pick.from_alternate` · Berechtigung `pick.from_alternate` · arbeitet mit Aufgaben vom Typ pick.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Lagerplatz, von dem du nimmst | `locationCode` | Scannen | — |
| 2 | Scanne den Artikel | `sku` | Scannen | — |
| 3 | Menge | `qty` | Zahl erfassen | wenn die Aufgabe 1 verlangt, wird nicht gefragt |
| 4 | Grund | `reason` | Tippen | — |

Am Ende steht: *{qty} von {sku} von {locationCode} kommissioniert (Ausweichplatz).*

```mermaid
flowchart TD
  inicio(["Tipp Surtir de otra ubicación an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Lagerplatz, von dem du nimmst"]
  p1["Scannen: Scanne den Artikel"]
  p2["Zahl erfassen: Menge · wenn die Aufgabe 1 verlangt, wird nicht gefragt"]
  p3["Tippen: Grund"]
  comando[["Schickt pick.from_alternate"]]
  fin(["Grüne Meldung: «qty» von «sku» von «locationCode» kommissioniert (Ausweichplatz)."])
  salida(["Zum Menü"])
  x0>"Fehlmenge melden (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p3
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-pick-substitute"></a>

## 🔄 Artikel ersetzen (`pick_substitute`)

Befehl, der am Ende aufgerufen wird: `pick.substitute` · Berechtigung `pick.substitute` · arbeitet mit Aufgaben vom Typ pick.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Lagerplatz des Ersatzartikels | `locationCode` | Scannen | — |
| 2 | Scanne den Ersatzartikel | `sku` | Scannen | — |
| 3 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden |
| 4 | Menge des Ersatzartikels | `qty` | Zahl erfassen | — |
| 5 | Grund | `reason` | Tippen | — |

Am Ende steht: *Ersetzt: {qty} von {sku} von {locationCode}.*

```mermaid
flowchart TD
  inicio(["Tipp Sustituir artículo an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Lagerplatz des Ersatzartikels"]
  p1["Scannen: Scanne den Ersatzartikel"]
  d2{"¿der Artikel ist chargengeführt?"}
  p2["Scannen: Charge · kann übersprungen werden"]
  p3["Zahl erfassen: Menge des Ersatzartikels"]
  p4["Tippen: Grund"]
  comando[["Schickt pick.substitute"]]
  fin(["Grüne Meldung: Ersetzt: «qty» von «sku» von «locationCode»."])
  salida(["Zum Menü"])
  x0>"Fehlmenge melden (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p4
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-pick-undo"></a>

## ↩️ Entnahme rückgängig machen (`pick_undo`)

Befehl, der am Ende aufgerufen wird: `pick.undo` · Berechtigung `pick.undo` · arbeitet mit Aufgaben vom Typ pick.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Menge, die du an den Lagerplatz zurücklegst | `qty` | Zahl erfassen | wird zweimal erfasst |
| 2 | Was passiert ist | `reason` | Tippen | — |

Am Ende steht: *{qty} von {task.sku} auf {task.from_location} zurückgebracht.*

```mermaid
flowchart TD
  inicio(["Tipp Deshacer surtido an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Zahl erfassen: Menge, die du an den Lagerplatz zurücklegst · wird zweimal erfasst"]
  p1["Tippen: Was passiert ist"]
  comando[["Schickt pick.undo"]]
  fin(["Grüne Meldung: «qty» von «task.sku» auf «task.from_location» zurückgebracht."])
  salida(["Zum Menü"])
  x0>"Fehlmenge melden (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p1
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-replenish"></a>

## 🔁 Nachschub machen (`replenish`)

Befehl, der am Ende aufgerufen wird: `replenish.confirm` · Berechtigung `replenish.confirm` · arbeitet mit Aufgaben vom Typ replenish.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Kommissionierplatz | `toLocationCode` | Scannen | — |

Am Ende steht: *{task.sku} auf {toLocationCode} nachgefüllt[: {result.qty|task.qty} Stk.].*

```mermaid
flowchart TD
  inicio(["Tipp Reabastecer an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Kommissionierplatz"]
  comando[["Schickt replenish.confirm"]]
  fin(["Grüne Meldung: «task.sku» auf «toLocationCode» nachgefüllt: «result.qty oder task.qty» Stk.."])
  salida(["Zum Menü"])
  x0>"Quelle ohne Bestand (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p0
  p0 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p0
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
  p0 -.->|"Schaltfläche"| x0
  x0 -.-> salida
```

<a id="flujo-count"></a>

## 🔢 Zählen (`count`)

Befehl, der am Ende aufgerufen wird: `count.submit` · Berechtigung `count.submit` · arbeitet mit Aufgaben vom Typ count.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Artikel | `sku` | Scannen | — |
| 2 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden |
| 3 | Gezählte Menge | `qty` | Zahl erfassen | — |

Am Ende steht: *Zählung von {task.from_location|task.to_location} gesendet: {lineCount} Positionen.*

```mermaid
flowchart TD
  inicio(["Tipp Contar an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Artikel"]
  d1{"¿der Artikel ist chargengeführt?"}
  p1["Scannen: Charge · kann übersprungen werden"]
  p2["Zahl erfassen: Gezählte Menge"]
  comando[["Beenden: schickt count.submit mit allen Positionen"]]
  fin(["Grüne Meldung: Zählung von «task.from_location oder task.to_location» gesendet: «lineCount» Positionen."])
  salida(["Zum Menü"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"ja"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 -.->|"andere Position"| p0
  p2 -->|"Beenden"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p2
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
```

<a id="flujo-transfer-receive"></a>

## 🚚 Umlagerung annehmen (`transfer_receive`)

Befehl, der am Ende aufgerufen wird: `inventory.transfer_receive` · Berechtigung `inventory.transfer_receive` · wiederholt sich, ohne zu verlassen.

Vorher (einmalig): Scanne die Nummer der Umlagerung und mit `inventory.transfer_receipt_start` öffnen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Artikel | `sku` | Scannen | — |
| 2 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden |
| 3 | Menge | `qty` | Zahl erfassen | vorgeschlagen: 1 |
| 4 | Scanne, wo du es ablegst | `toLocationCode` | Scannen | — |
| 5 | Zustand: bueno (gut) oder dañado (beschädigt) | `condition` | Tippen | kann übersprungen werden; hinter „Mehr Angaben“; vorgeschlagen: bueno |

Am Ende steht: *{qty} von {sku}[ Charge {lotCode}] aus der Umlagerung auf {toLocationCode} angenommen.*

```mermaid
flowchart TD
  inicio(["Tipp Recibir traspaso an"])
  previo0["Scanne die Nummer der Umlagerung"]
  previo_cmd[["Öffnet mit inventory.transfer_receipt_start (einmal)"]]
  p0["Scannen: Scanne den Artikel"]
  d1{"¿der Artikel ist chargengeführt?"}
  p1["Scannen: Charge · kann übersprungen werden"]
  p2["Zahl erfassen: Menge · vorgeschlagen: 1"]
  p3["Scannen: Scanne, wo du es ablegst"]
  d4{"„Mehr Angaben“ angetippt?"}
  p4["Tippen: Zustand: bueno (gut) oder dañado (beschädigt) · kann übersprungen werden · hinter „Mehr Angaben“ · vorgeschlagen: bueno"]
  comando[["Schickt inventory.transfer_receive"]]
  fin(["Grüne Meldung: «qty» von «sku» Charge «lotCode» aus der Umlagerung auf «toLocationCode» angenommen."])
  salida(["Zum Menü"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"ja"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"ja"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p4
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-load"></a>

## 🚚 Lkw beladen (`load`)

Befehl, der am Ende aufgerufen wird: `load.scan` · Berechtigung `load.scan` · wiederholt sich, ohne zu verlassen.

Vorher (einmalig): Scanne die Beladung → Scanne das Tor und mit `load.start` öffnen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Karton oder die Palette, die du auflädst | `containerCode` | Scannen | — |

Am Ende steht: *{containerCode} auf die Beladung geladen.*

```mermaid
flowchart TD
  inicio(["Tipp Cargar camión an"])
  previo0["Scanne die Beladung"]
  previo1["Scanne das Tor"]
  previo_cmd[["Öffnet mit load.start (einmal)"]]
  p0["Scannen: Scanne den Karton oder die Palette, die du auflädst"]
  comando[["Schickt load.scan"]]
  fin(["Grüne Meldung: «containerCode» auf die Beladung geladen."])
  salida(["Zum Menü"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p0
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-lpn-build"></a>

## 🧱 Palette aufbauen (`lpn_build`)

Befehl, der am Ende aufgerufen wird: `lpn.build` · Berechtigung `lpn.build` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Lagerplatz, an dem du aufbaust | `locationCode` | Scannen | — |
| 2 | Scanne das Palettenetikett (leer = neu) | `lpnCode` | Scannen | kann übersprungen werden |
| 3 | Palettentyp (GMA-48X40, EUR-1200X800…) | `typeCode` | Tippen | kann übersprungen werden; hinter „Mehr Angaben“ |
| 4 | Scanne den Artikel oder seinen Karton | `sku` | Scannen | — |
| 5 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden |
| 6 | Menge (in der gescannten Einheit) | `qty` | Zahl erfassen | wird zweimal erfasst |

Am Ende steht: *{qty} von {sku} zur Palette {lpnCode|result.lpnCode|result.code} hinzugefügt.*

```mermaid
flowchart TD
  inicio(["Tipp Armar tarima an"])
  p0["Scannen: Scanne den Lagerplatz, an dem du aufbaust"]
  p1["Scannen: Scanne das Palettenetikett (leer = neu) · kann übersprungen werden"]
  d2{"„Mehr Angaben“ angetippt?"}
  p2["Tippen: Palettentyp (GMA-48X40, EUR-1200X800…) · kann übersprungen werden · hinter „Mehr Angaben“"]
  p3["Scannen: Scanne den Artikel oder seinen Karton"]
  d4{"¿der Artikel ist chargengeführt?"}
  p4["Scannen: Charge · kann übersprungen werden"]
  p5["Zahl erfassen: Menge (in der gescannten Einheit) · wird zweimal erfasst"]
  comando[["Schickt lpn.build"]]
  fin(["Grüne Meldung: «qty» von «sku» zur Palette «lpnCode oder result.lpnCode oder result.code» hinzugefügt."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"ja"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p5
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-lpn-nest"></a>

## 📦 Karton auf Palette (`lpn_nest`)

Befehl, der am Ende aufgerufen wird: `lpn.nest` · Berechtigung `lpn.nest` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne die Palette | `parentLpnCode` | Scannen | — |
| 2 | Scanne den Karton, den du auflädst | `lpnCode` | Scannen | — |

Am Ende steht: *Karton {lpnCode} auf Palette {parentLpnCode} gestellt.*

```mermaid
flowchart TD
  inicio(["Tipp Caja a tarima an"])
  p0["Scannen: Scanne die Palette"]
  p1["Scannen: Scanne den Karton, den du auflädst"]
  comando[["Schickt lpn.nest"]]
  fin(["Grüne Meldung: Karton «lpnCode» auf Palette «parentLpnCode» gestellt."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p1
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-lpn-move"></a>

## 🚜 Ganze Palette umlagern (`lpn_move`)

Befehl, der am Ende aufgerufen wird: `lpn.move` · Berechtigung `lpn.move` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne die Palette (LPN) | `lpnCode` | Scannen | — |
| 2 | Scanne den Ziel-Lagerplatz | `toLocationCode` | Scannen | — |

Am Ende steht: *Palette {lpnCode} nach {toLocationCode} umgelagert.*

```mermaid
flowchart TD
  inicio(["Tipp Mover tarima completa an"])
  p0["Scannen: Scanne die Palette (LPN)"]
  p1["Scannen: Scanne den Ziel-Lagerplatz"]
  comando[["Schickt lpn.move"]]
  fin(["Grüne Meldung: Palette «lpnCode» nach «toLocationCode» umgelagert."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p1
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-lpn-close"></a>

## 🔒 Palette abschließen (`lpn_close`)

Befehl, der am Ende aufgerufen wird: `lpn.close` · Berechtigung `lpn.close` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne die Palette | `lpnCode` | Scannen | — |
| 2 | Gemessene Höhe (cm), falls du sie gemessen hast | `heightCm` | Zahl erfassen | kann übersprungen werden; hinter „Mehr Angaben“ |
| 3 | Waagengewicht (kg), falls gewogen | `weightKg` | Zahl erfassen | kann übersprungen werden; hinter „Mehr Angaben“ |

Am Ende steht: *Palette {lpnCode} abgeschlossen.*

```mermaid
flowchart TD
  inicio(["Tipp Cerrar tarima an"])
  p0["Scannen: Scanne die Palette"]
  d1{"„Mehr Angaben“ angetippt?"}
  p1["Zahl erfassen: Gemessene Höhe (cm), falls du sie gemessen hast · kann übersprungen werden · hinter „Mehr Angaben“"]
  d2{"„Mehr Angaben“ angetippt?"}
  p2["Zahl erfassen: Waagengewicht (kg), falls gewogen · kann übersprungen werden · hinter „Mehr Angaben“"]
  comando[["Schickt lpn.close"]]
  fin(["Grüne Meldung: Palette «lpnCode» abgeschlossen."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> d1
  d1 -->|"ja"| p1
  p1 --> d2
  d1 -->|"no"| d2
  d2 -->|"ja"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p2
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-lpn-dismantle"></a>

## 🪓 Palette auflösen (`lpn_dismantle`)

Befehl, der am Ende aufgerufen wird: `lpn.dismantle` · Berechtigung `lpn.dismantle` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne die Palette, die du auflöst | `lpnCode` | Scannen | — |
| 2 | Grund | `reason` | Tippen | — |

Am Ende steht: *Palette {lpnCode} aufgelöst.*

```mermaid
flowchart TD
  inicio(["Tipp Desarmar tarima an"])
  p0["Scannen: Scanne die Palette, die du auflöst"]
  p1["Tippen: Grund"]
  comando[["Schickt lpn.dismantle"]]
  fin(["Grüne Meldung: Palette «lpnCode» aufgelöst."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p1
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-move"></a>

## ↔️ Umlagern (`move`)

Befehl, der am Ende aufgerufen wird: `inventory.move` · Berechtigung `inventory.move` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Quell-Lagerplatz | `fromLocationCode` | Scannen | — |
| 2 | Scanne den Artikel | `sku` | Scannen | — |
| 3 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden |
| 4 | Menge | `qty` | Zahl erfassen | — |
| 5 | Scanne den Ziel-Lagerplatz | `toLocationCode` | Scannen | — |

Am Ende steht: *{result.qty|qty} Stk. von {sku}[ Charge {lotCode}] von {fromLocationCode} nach {toLocationCode} umgelagert.*

```mermaid
flowchart TD
  inicio(["Tipp Mover an"])
  p0["Scannen: Scanne den Quell-Lagerplatz"]
  p1["Scannen: Scanne den Artikel"]
  d2{"¿der Artikel ist chargengeführt?"}
  p2["Scannen: Charge · kann übersprungen werden"]
  p3["Zahl erfassen: Menge"]
  p4["Scannen: Scanne den Ziel-Lagerplatz"]
  comando[["Schickt inventory.move"]]
  fin(["Grüne Meldung: «result.qty oder qty» Stk. von «sku» Charge «lotCode» von «fromLocationCode» nach «toLocationCode» umgelagert."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p4
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-yard-check-in"></a>

## 🚛 Pforte (`yard_check_in`)

Befehl, der am Ende aufgerufen wird: `yard.check_in` · Berechtigung `yard.check_in` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne oder tippe die Nummer des Anhängers | `number` | Scannen | — |
| 2 | Spediteur | `carrierCode` | Scannen | kann übersprungen werden |
| 3 | Kommt es beladen oder leer? | `loadState` | Auswählen | — |
| 4 | Scanne die Plombe | `sealNumber` | Scannen | kann übersprungen werden |
| 5 | Referenz des Zeitfensters (ASN oder Sendung), falls vorhanden | `appointmentReference` | Scannen | kann übersprungen werden |
| 6 | Kennzeichen | `plate` | Tippen | kann übersprungen werden |
| 7 | Name des Mitarbeiters | `driverName` | Tippen | kann übersprungen werden |
| 8 | Geräteart | `kind` | Auswählen | vorgeschlagen: trailer |

Am Ende steht: *Einfahrt erfasst: {number} ({loadState}).*

```mermaid
flowchart TD
  inicio(["Tipp Caseta an"])
  p0["Scannen: Scanne oder tippe die Nummer des Anhängers"]
  p1["Scannen: Spediteur · kann übersprungen werden"]
  p2["Auswählen: Kommt es beladen oder leer?"]
  p3["Scannen: Scanne die Plombe · kann übersprungen werden"]
  p4["Scannen: Referenz des Zeitfensters (ASN oder Sendung), falls vorhanden · kann übersprungen werden"]
  p5["Tippen: Kennzeichen · kann übersprungen werden"]
  p6["Tippen: Name des Mitarbeiters · kann übersprungen werden"]
  p7["Auswählen: Geräteart · vorgeschlagen: trailer"]
  comando[["Schickt yard.check_in"]]
  fin(["Grüne Meldung: Einfahrt erfasst: «number» («loadState»)."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p7
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-yard-move"></a>

## 🚚 Anhänger umsetzen (`yard_move`)

Befehl, der am Ende aufgerufen wird: `yard.move_confirm` · Berechtigung `yard.move_confirm` · arbeitet mit Aufgaben vom Typ yard_move.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Anhänger | `number` | Scannen | — |
| 2 | Scanne, wo er steht (Stellplatz oder Tor) | `fromCode` | Scannen | — |
| 3 | Scanne, wo du ihn abgestellt hast | `toCode` | Scannen | — |
| 4 | Grund, falls nicht das Ziel der Aufgabe | `overrideReason` | Tippen | nur wenn toCode ist nicht das, was die Aufgabe verlangt hat; kann übersprungen werden |

Am Ende steht: *Anhänger {number} nach {toCode} umgesetzt.*

```mermaid
flowchart TD
  inicio(["Tipp Mover remolque an"])
  tarea["Nimm die Aufgabe aus der Liste (oder sie kommt von selbst, wenn die vorige fertig ist)"]
  p0["Scannen: Scanne den Anhänger"]
  p1["Scannen: Scanne, wo er steht (Stellplatz oder Tor)"]
  p2["Scannen: Scanne, wo du ihn abgestellt hast"]
  d3{"¿toCode ist nicht das, was die Aufgabe verlangt hat?"}
  p3["Tippen: Grund, falls nicht das Ziel der Aufgabe · kann übersprungen werden"]
  comando[["Schickt yard.move_confirm"]]
  fin(["Grüne Meldung: Anhänger «number» nach «toCode» umgesetzt."])
  salida(["Zum Menü"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p0
  p0 --> p1
  p1 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p1
  p1 --> p2
  p2 -.->|"stimmt nicht überein: Hinweis und erneut scannen"| p2
  p2 --> d3
  d3 -->|"ja"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p3
  comando --> fin
  fin -.->|"nächste Aufgabe"| tarea
  fin --> salida
```

<a id="flujo-return-receive"></a>

## ↩️ Retoure annehmen (`return_receive`)

Befehl, der am Ende aufgerufen wird: `rma.receive_line` · Berechtigung `rma.receive_line` · wiederholt sich, ohne zu verlassen.

Vorher (einmalig): Scanne den Retourentisch → Scanne die RMA und mit `rma.receive_open` öffnen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Artikel | `sku` | Scannen | — |
| 2 | Menge | `qty` | Zahl erfassen | vorgeschlagen: 1 |
| 3 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden |
| 4 | MHD | `expiryDate` | Datum erfassen | nur wenn der Artikel ist MHD-geführt; kann übersprungen werden |
| 5 | Seriennummer | `serial` | Scannen | nur wenn der Artikel ist seriennummerngeführt; kann übersprungen werden |
| 6 | Wie ist es angekommen? | `condition` | Auswählen | vorgeschlagen: good |
| 7 | Notiz | `note` | Tippen | kann übersprungen werden; hinter „Mehr Angaben“ |

Am Ende steht: *{qty} von {sku} in der Retoure angenommen ({condition}).*

```mermaid
flowchart TD
  inicio(["Tipp Recibir devolución an"])
  previo0["Scanne den Retourentisch"]
  previo1["Scanne die RMA (überspringbar)"]
  previo_cmd[["Öffnet mit rma.receive_open (einmal)"]]
  p0["Scannen: Scanne den Artikel"]
  p1["Zahl erfassen: Menge · vorgeschlagen: 1"]
  d2{"¿der Artikel ist chargengeführt?"}
  p2["Scannen: Charge · kann übersprungen werden"]
  d3{"¿der Artikel ist MHD-geführt?"}
  p3["Datum erfassen: MHD · kann übersprungen werden"]
  d4{"¿der Artikel ist seriennummerngeführt?"}
  p4["Scannen: Seriennummer · kann übersprungen werden"]
  p5["Auswählen: Wie ist es angekommen? · vorgeschlagen: good"]
  d6{"„Mehr Angaben“ angetippt?"}
  p6["Tippen: Notiz · kann übersprungen werden · hinter „Mehr Angaben“"]
  comando[["Schickt rma.receive_line"]]
  fin(["Grüne Meldung: «qty» von «sku» in der Retoure angenommen («condition»)."])
  salida(["Zum Menü"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"ja"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"ja"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> d6
  d6 -->|"ja"| p6
  p6 --> comando
  d6 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p6
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-return-inspect"></a>

## 🔍 Retoure prüfen (`return_inspect`)

Befehl, der am Ende aufgerufen wird: `rma.inspect` · Berechtigung `rma.inspect` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne die RMA | `rmaNumber` | Scannen | — |
| 2 | Scanne den Artikel | `sku` | Scannen | — |
| 3 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden |
| 4 | Seriennummer | `serial` | Scannen | nur wenn der Artikel ist seriennummerngeführt; kann übersprungen werden |
| 5 | Menge | `qty` | Zahl erfassen | vorgeschlagen: 1 |
| 6 | Verwendung | `disposition` | Auswählen | — |
| 7 | Ziellagerplatz (falls wieder verfügbar) | `toLocationCode` | Scannen | nur wenn disposition ist restock; kann übersprungen werden |
| 8 | Grund | `reason` | Tippen | kann übersprungen werden; hinter „Mehr Angaben“ |

Am Ende steht: *Retoure {rmaNumber}: {qty} von {sku} nach {disposition}.*

```mermaid
flowchart TD
  inicio(["Tipp Inspeccionar devolución an"])
  p0["Scannen: Scanne die RMA"]
  p1["Scannen: Scanne den Artikel"]
  d2{"¿der Artikel ist chargengeführt?"}
  p2["Scannen: Charge · kann übersprungen werden"]
  d3{"¿der Artikel ist seriennummerngeführt?"}
  p3["Scannen: Seriennummer · kann übersprungen werden"]
  p4["Zahl erfassen: Menge · vorgeschlagen: 1"]
  p5["Auswählen: Verwendung"]
  d6{"¿disposition ist restock?"}
  p6["Scannen: Ziellagerplatz (falls wieder verfügbar) · kann übersprungen werden"]
  d7{"„Mehr Angaben“ angetippt?"}
  p7["Tippen: Grund · kann übersprungen werden · hinter „Mehr Angaben“"]
  comando[["Schickt rma.inspect"]]
  fin(["Grüne Meldung: Retoure «rmaNumber»: «qty» von «sku» nach «disposition»."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"ja"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"ja"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"ja"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"ja"| p7
  p7 --> comando
  d7 -->|"no"| comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p7
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-kit-stage"></a>

## 🧩 Komponenten bereitstellen (`kit_stage`)

Befehl, der am Ende aufgerufen wird: `kit.stage` · Berechtigung `kit.stage` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Montageauftrag | `woNumber` | Scannen | — |
| 2 | Scanne den Quell-Lagerplatz | `fromLocationCode` | Scannen | — |
| 3 | Scanne die Komponente | `sku` | Scannen | — |
| 4 | Charge | `lotCode` | Scannen | nur wenn der Artikel ist chargengeführt; kann übersprungen werden |
| 5 | Menge | `qty` | Zahl erfassen | — |

Am Ende steht: *{qty} von {sku} zum Auftrag {woNumber} gebracht.*

```mermaid
flowchart TD
  inicio(["Tipp Llevar componentes an"])
  p0["Scannen: Scanne den Montageauftrag"]
  p1["Scannen: Scanne den Quell-Lagerplatz"]
  p2["Scannen: Scanne die Komponente"]
  d3{"¿der Artikel ist chargengeführt?"}
  p3["Scannen: Charge · kann übersprungen werden"]
  p4["Zahl erfassen: Menge"]
  comando[["Schickt kit.stage"]]
  fin(["Grüne Meldung: «qty» von «sku» zum Auftrag «woNumber» gebracht."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"ja"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p4
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

<a id="flujo-kit-build"></a>

## 🎁 Set zusammenbauen (`kit_build`)

Befehl, der am Ende aufgerufen wird: `kit.build` · Berechtigung `kit.build` · wiederholt sich, ohne zu verlassen.

| # | Seite | Feld | Art | Notizen |
|---|---|---|---|---|
| 1 | Scanne den Montageauftrag | `woNumber` | Scannen | — |
| 2 | Fertige Sets | `qty` | Zahl erfassen | vorgeschlagen: 1 |
| 3 | Charge des Sets | `kitLotCode` | Scannen | kann übersprungen werden |

Am Ende steht: *{qty} Sets aus Auftrag {woNumber} zusammengebaut.*

```mermaid
flowchart TD
  inicio(["Tipp Armar kit an"])
  p0["Scannen: Scanne den Montageauftrag"]
  p1["Zahl erfassen: Fertige Sets · vorgeschlagen: 1"]
  p2["Scannen: Charge des Sets · kann übersprungen werden"]
  comando[["Schickt kit.build"]]
  fin(["Grüne Meldung: «qty» Sets aus Auftrag «woNumber» zusammengebaut."])
  salida(["Zum Menü"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"der Server lehnt ab: rote Meldung, und korrigieren"| p2
  comando --> fin
  fin -.->|"weiter"| p0
  fin --> salida
```

