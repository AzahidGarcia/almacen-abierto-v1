<!-- fuente: docs/procesos/entradas.md 11d0ae567a04 -->
# Wareneingang: Annahme, Qualität und Einlagerung

[Español](../../procesos/entradas.md) · [English](../../en/procesos/entradas.md) · [简体中文](../../zh-CN/procesos/entradas.md) · [日本語](../../ja/procesos/entradas.md) · [Português](../../pt-BR/procesos/entradas.md) · **Deutsch**

Prozessdokument zum Block Wareneingang von almacen-abierto. Es ist so geschrieben,
wie es eine Implementierungsberaterin oder ein Implementierungsberater hinterlassen würde, nachdem der Prozess
in der Lagerhalle aufgenommen wurde: was an einem echten Tor passiert, was schiefgeht, wer es löst und was
konfiguriert wird. Am Ende stehen die Lückenmatrix gegen den Code und was noch
offen ist.

Das ganze Design ist eigene Arbeit. Die öffentlichen Quellen aus Abschnitt 6 dienten nur
dazu, den Katalog der Prozesse und Ausnahmen abzugleichen.

---

## 1. Rollen

| Rolle | Was sie im Wareneingang tut | Typische Berechtigungen in almacen-abierto |
|---|---|---|
| Warenannahme / Torpersonal | Eröffnet die Annahme, scannt, erfasst Charge, MHD, Seriennummer, Temperatur und Schäden; weist am Tor ab; nimmt Unbekanntes an | `receipt.receive_line`, `receipt.open`, `receipt.close` (Rolle `operator`) |
| Staplerfahrer / Einlagerung | Bringt Angenommenes auf seinen Lagerplatz; meldet, wenn er voll ist; unterbricht | `putaway.confirm` (Rolle `operator`) |
| Leitung Wareneingang | Schließt mit Fehlmenge ab, gibt Ausnahmen frei, klärt Abweichungen und Untersuchungen, prüft die Einlagerung und gibt sie frei | `asn.*`, `receipt.*`, `approval.decide` (Rolle `supervisor`) |
| Qualität (QS) | Entscheidet über Gesperrtes: freigeben, ablehnen oder teilweise; schickt zur Rücksendung | `receipt.inspection_decide`, `receipt.return_to_vendor` (heute in `receipt.*`; kann einer eigenen Qualitätsrolle gegeben werden) |
| Einkauf / Stammdaten | Legt Bestellungen und Artikel an; kümmert sich um Fehlmengen und unbekannte Artikel | `asn.create`, `item.create` |
| Externe Systeme (ERP, EDI) | Schicken Lieferavise, Bestellungen und Umlagerungen | Rolle `integration` (`asn.create`) |

Vier-Augen-Prinzip: Was eine Richtlinie überschreitet (Übermenge annehmen, nicht
erwarteter Artikel, kurze Restlaufzeit, Entladen ohne Zeitfenster, Erfassung einer anderen Person korrigieren),
gibt jemand anderes frei als die Person, die es beantragt hat.

---

## 2. Katalog der Prozesse und Varianten

### 2.1 Erwartete Dokumente

| Prozess | Variante | Wie es läuft | Befehl |
|---|---|---|---|
| Lieferavis (ASN) | Vom Lieferanten, per EDI/API/Import; mit Positionen nach Charge und MHD und wahlweise mit dem Etikett jeder Palette (LPN/SSCC) | Erfasst wird, was kommt | `asn.create` (`docKind: asn`) |
| Bestellung ohne Lieferavis | Lieferant, der kein Avis schickt (üblich bei Läden, Autoteilen, kleinen Lieferanten) | Angenommen wird gegen die Bestellung | `asn.create` (`docKind: purchase_order`) und `receipt.open` mit `poNumber` |
| Umlagerung zwischen Lagern | Das Quelllager versendet, das Ziellager nimmt an | Andockpunkt: Der Umlagerungsblock ruft `asn.expect_transfer` auf; beim Abschluss wird `transfer.received` mit den Differenzen ausgelöst | `asn.expect_transfer`, `receipt.open` mit `transferNumber` |
| Blindannahme | Ohne Dokument (Convenience-Shops, Direktlieferungen, Rückläufer von Touren) | Die Annahme wird ohne Nummer eröffnet | `receipt.open` ohne Dokument |
| Stornierung | Das Dokument kommt nicht mehr | Nur, wenn noch nicht mit der Annahme begonnen wurde | `asn.cancel` |

### 2.2 Annahme am Tor

1. **Ankunft des Lkw.** Das Zeitfenster des Dokuments wird gesucht. Ergebnis: pünktlich,
   zu spät, zu früh oder ohne Zeitfenster. Das Zeitfenster wird auf „angekommen“ gesetzt. Wenn die Richtlinie es verlangt,
   braucht Entladen ohne Zeitfenster eine Freigabe.
2. **Eröffnung** an einem Tor (Lagerplatz vom Typ Wareneingang).
3. **Erfassung pro Position:** pro Stück, pro Karton (Mengeneinheit oder Barcode
   des Kartons) oder pro ganzer Palette (ein Scan des LPN-Etiketts
   nimmt alle Positionen an, die das Lieferavis für diese Palette ankündigt).
4. **Automatische Prüfung** jeder Position (siehe Ausnahmen).
5. **Zugang zum Bestand** am Tor mit einer unveränderlichen Bewegung; es entsteht die
   Einlagerungsaufgabe mit vorgeschlagenem Lagerplatz und Grund.
6. **Abschluss der Annahme.** Ist alles angekommen, wird das Dokument abgeschlossen. Fehlt
   etwas, bleibt das Dokument „in Annahme“ für eine weitere Lieferung (Teilannahmen
   bei mehreren Anlieferungen) oder bis die Leitung es mit Fehlmenge abschließt.
7. **Abschluss des Dokuments.** Jede Fehl- und Übermenge wird als
   Abweichung erfasst und per Ereignis (`asn.discrepancies`) an Einkauf,
   Lieferanten oder Quelllager gemeldet.

### 2.3 Qualität

- **Sperre zur Prüfung (QA Hold):** Angenommenes geht mit Status
  Quarantäne ein, und es entsteht eine Prüfung (`INS-000001`). Die Richtlinie wird pro
  Artikel, Klasse, Mandant, Lager oder Organisation und pro Lieferant konfiguriert.
- **Stichprobe:** Prozentsatz (aufgerundet, mindestens 1) oder feste Menge.
- **Prüfentscheid:** freigegeben (alles auf verfügbar und zur Einlagerung), abgelehnt (alles auf
  beschädigt oder zur Rücksendung gesperrt) oder teilweise (ein Teil so, ein Teil so).
- **Rücksendung an den Lieferanten:** bringt Abgelehntes mit einer Abgangsbewegung
  mit dem Grund `return_to_vendor` aus dem Lager.
- **Sperren wegen Ausnahmen:** Temperatur außerhalb des Bereichs oder kurze Restlaufzeit
  legen, wenn das Lager es so konfiguriert, ebenfalls eine Prüfung mit ihrem Grund an.

### 2.4 Gesteuerte Einlagerung

Reihenfolge, in der der Lagerplatz gesucht wird:

1. **Nach Status:** Beschädigtes oder Gesperrtes geht zu Retouren oder Quarantäne; Quarantäne
   geht in die Quarantäne. Nie in die Reserve.
2. **Gleiche Palette bleibt zusammen:** Was in derselben LPN kommt, geht an dasselbe Ziel.
3. **ABC-Umschlag:** Zonen pro Klasse A, B oder C (Attribut `abc_class` oder
   kommissionierte Einheiten in 90 Tagen).
4. **Normale Strategie** (gab es schon): Festplatz des Artikels, mit demselben
   Artikel/derselben Charge zusammenlegen, erster leerer Platz in der Wegreihenfolge (der
   nächstgelegene), jeder mit Kapazität; mit bevorzugten Zonen pro Artikel oder Klasse.
5. **Überlauf:** Gibt es keinen Platz, auf den Überlaufplatz des Lagers, mit Meldung.
   Gibt es auch keinen Überlauf, bleibt die Aufgabe ohne Ziel, mit Meldung.

Varianten: Einlagerung in einem Schritt; in zwei Schritten (Zwischenzone, dann Endplatz);
Einlagerung einer ganzen Palette mit einem Scan; sofortige oder manuelle Freigabe
(die Leitung prüft die Vorschau, ändert Ziele und gibt frei).

### 2.5 Cross-Docking bei der Annahme

Wird etwas Verfügbares angenommen, auf das ein offener Auftrag wartet, liefert die Antwort die
in Frage kommenden Aufträge (`crossdock`). Leitung oder Lagerpersonal schickt es mit `crossdock.direct` direkt in die
Bereitstellung (Hof-Block). Lässt sich pro Ebene ausschalten.

---

## 3. Ausnahmen (was in der Lagerhalle schiefgeht) und wie sie behandelt werden

| # | Ausnahme | Was das System tut | Wer sie löst | Einstellung |
|---|---|---|---|---|
| E1 | Übermenge annehmen | Innerhalb der Toleranz wird angenommen; beim Abschluss bleibt es als „Übermenge“. Über der Toleranz: verlangt Freigabe oder wird abgewiesen | Leitung gibt frei | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` |
| E2 | Mindermenge annehmen | Das Dokument bleibt in Annahme; die Leitung schließt es mit Fehlmenge ab; jede Fehlmenge wird erfasst und `asn.discrepancies` ausgelöst | Leitung, Einkauf | — |
| E3 | Artikel, der nicht im Dokument steht | Wird abgewiesen (Standard), verlangt Freigabe oder wird mit offener Abweichung angenommen | Leitung | `inbound.unexpected_item_action` |
| E4 | Unbekannter Artikel (nicht angelegt) | `receipt.receive_unknown`: bleibt gesperrt auf dem Lagerplatz für Offenes, mit einem Platzhalterartikel `DESCONOCIDO`, und eine Untersuchung wird eröffnet. Sie wird abgeschlossen, indem er identifiziert (umgebucht auf den echten Artikel, mit eigener Einlagerung) oder zurückgeschickt wird | Leitung, Stammdaten | `inbound.unknown_item_location` |
| E5 | Barcode lässt sich nicht lesen | Die SKU wird getippt (`keyed`); es bleibt eine offene Abweichung, um neu zu etikettieren oder zu reklamieren. Lässt sich pro Artikel verbieten. Im RF wird es nur markiert, wenn die SKU nicht gescannt wurde | Warenannahme, Leitung | `inbound.allow_keyed_entry` |
| E6 | Charge oder MHD fehlt | Wird erst angenommen, wenn beides erfasst ist | Warenannahme | Kontrollen des Artikels |
| E7 | Abgelaufene Ware | Wird nicht angenommen; wird als Abweisung am Tor erfasst | Warenannahme | — |
| E8 | Restlaufzeit unter dem Minimum | Wird abgewiesen, für die Qualität gesperrt oder verlangt Freigabe | Leitung/Qualität | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` |
| E9 | Andere Charge als angekündigt | Wird angenommen, mit offener Abweichung zur Klärung mit dem Lieferanten | Leitung | — |
| E10 | Seriennummer doppelt, fehlend oder mehr als ein Stück pro Seriennummer | Wird nicht angenommen, mit einer Meldung, wo die doppelte Seriennummer ist | Warenannahme | Seriennummernpflicht des Artikels |
| E11 | Beschädigte Ware | Die beschädigte Menge wird mit Grund getrennt, geht mit Status beschädigt ein, kommt zu Retouren und zählt im Dokument (angenommen und beschädigt) | Warenannahme, Leitung | — |
| E12 | Temperatur fehlt oder außerhalb des Bereichs | Ohne Temperatur wird nicht angenommen; außerhalb des Bereichs wird abgewiesen oder für die Qualität gesperrt | Warenannahme, Qualität | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` |
| E13 | Abweisung am Tor | `receipt.refuse`: geht nicht in den Bestand, bleibt als Abweichung mit Grund und zählt im Dokument als abgewiesen | Warenannahme | — |
| E14 | Ankunft zu spät, zu früh oder ohne Zeitfenster | Wird erfasst und `receipt.arrival_exception` ausgelöst; ohne Zeitfenster kann eine Freigabe verlangt werden | Leitung | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` |
| E15 | Position falsch angenommen (Menge, Artikel, Charge, MHD, Seriennummer) | `receipt.correct_line`: Umkehrung mit einer Bewegung wegen menschlichen Fehlers, die Position wird mit Grund storniert und die richtige angenommen; das Dokument wird angepasst. Außerhalb des Zeitfensters oder bei Erfassungen einer anderen Person wird eine Freigabe verlangt. Bereits Eingelagertes wird hier nicht korrigiert | Warenannahme / Leitung | `inventory.correction_window_hours`, `inventory.adjust_approval_threshold_units` |
| E16 | Ganze Annahme irrtümlich erfasst | `receipt.void` (gab es schon) mit Freigabe; storniert jetzt auch Prüfungen und schließt Untersuchungen | Leitung | — |
| E17 | Palette mit doppeltem Etikett | Eine LPN mit Bestand an einem anderen Ort lässt sich nicht wiederverwenden | Warenannahme | — |
| E18 | Vorgeschlagener Lagerplatz voll oder belegt | `putaway.report_full` schlägt einen anderen vor und erfasst es; das Lagerpersonal kann auch einen anderen mit Grund scannen, und das System prüft, ob der Lagerplatztyp für diesen Status taugt | Einlagerung | — |
| E19 | Kein Lagerplatz verfügbar | Geht in den Überlauf, mit Meldung (`putaway.overflow`); ohne Überlauf Aufgabe ohne Ziel, mit Meldung (`putaway.no_location`) | Leitung | `inbound.putaway_overflow_location` |
| E20 | Lagerpersonal unterbricht die Aufgabe | `putaway.pause` mit Grund: Erledigtes bleibt, der Rest wird für eine andere Person frei | Einlagerung | — |
| E21 | Einlagerung von Gesperrtem, aufgeteilt auf zwei Orte | Wird verhindert: Gesperrtes geht vollständig auf einen Lagerplatz, damit die Qualität es findet | Einlagerung | — |
| E22 | Prüfentscheid bei halb erledigter Einlagerung | Wird verhindert, bis die Einlagerung abgeschlossen ist | Qualität | — |

---

## 4. Konfiguration (mehrstufig)

Alle werden mit `setting.set` auf der passenden Ebene eingestellt (Artikel, Klasse,
Mandant, Lager oder Organisation) und erscheinen unter Einstellungen.

| Einstellung | Standard | Wofür |
|---|---|---|
| `inbound.over_receipt_tolerance_pct` | 0 | Toleranz für Übermengen |
| `inbound.over_receipt_action` | approve | Über der Toleranz: freigeben oder abweisen |
| `inbound.unexpected_item_action` | reject | Artikel, der nicht im Dokument steht |
| `inbound.min_shelf_life_days` | 0 | Mindestrestlaufzeit für die Annahme |
| `inbound.short_shelf_life_action` | reject | Abweisen, sperren oder freigeben |
| `inbound.require_temperature` | false | Temperatur verlangen |
| `inbound.temperature_range_c` | (leer) | Zulässiger Bereich |
| `inbound.temperature_out_of_range_action` | reject | Abweisen oder sperren |
| `inbound.allow_keyed_entry` | true | Tippen erlauben, wenn der Scan nicht liest |
| `inbound.appointment_policy` | warn | Ankünfte ohne Zeitfenster |
| `inbound.arrival_tolerance_minutes` | 30 | Zeitfenster für „pünktlich“ |
| `inbound.receive_to_quarantine` | false | Alles geht gesperrt ein (gab es schon; legt jetzt eine Prüfung an) |
| `inbound.qa_inspection` | nicht verlangt | Prüfung pro Artikel, Klasse, Mandant, Lager |
| `inbound.qa_inspection_by_supplier` | [] | Prüfung und Stichprobe pro Lieferant |
| `inbound.unknown_item_location` | (Tor) | Wo Unbekanntes abgestellt wird |
| `inbound.crossdock_mode` | suggest | Cross-Docking anbieten |
| `inbound.putaway_strategy`, `inbound.putaway_zone_codes` | — | Normale Strategie (gab es schon) |
| `inbound.putaway_abc_zones` | {} | Zonen nach Umschlag |
| `inbound.putaway_overflow_location` | (leer) | Überlauf |
| `inbound.putaway_two_step`, `inbound.putaway_staging_location` | false | Einlagerung in zwei Schritten |
| `inbound.putaway_release` | immediate | Manuelle Freigabe durch die Leitung |

### Wie es für jede Betriebsart aussieht

- **Convenience-Shop / Einkaufszentrum (Annahme im Laden):** Fast alles
  kommt ohne Lieferavis. Blindannahme oder Bestellung; `appointment_policy: none`;
  `putaway_release: immediate`; Einlagerung direkt ins Regal mit Festplatz;
  Temperaturbereich für Molkereiprodukte und Tiefkühlware; Mindestrestlaufzeit pro Klasse.
- **Distributionslager:** Lieferavis per EDI mit LPN pro Palette; Zeitfenster mit
  `appointment_policy: warn` oder `approve`; Toleranz pro Klasse; Einlagerung nach
  ABC, zwei Schritte in großen Hallen, Überlauf konfiguriert.
- **3PL:** alles oben Genannte pro Mandant (Kunde). Prüfung pro Lieferant,
  manuelle Freigabe der Einlagerung bei sensiblen Kunden.
- **Apotheke / Lebensmittel:** Pflichtprüfung pro Klasse mit prozentualer
  Stichprobe, Mindestrestlaufzeit mit Sperre, Temperaturbereich mit
  Sperre für die Qualität, Rücksendung an den Lieferanten.

Nachweis, dass diese Szenarien funktionieren: `apps/server/test/entradas.test.ts`
(29 Fälle) und der Demo-Simulator der fünf Branchen (`test/demo.test.ts`).

---

## 5. Ausgelöste Ereignisse

`asn.created`, `receipt.arrival_exception`, `receipt.discrepancy` (jede
Erfassung), `receipt.refused`, `receipt.unknown_item`, `receipt.line_corrected`,
`receipt.closed` (jetzt mit `documentStatus`), `asn.discrepancies`,
`transfer.received`, `inspection.created`, `inspection.decided`,
`inbound.returned_to_vendor`, `putaway.overflow`, `putaway.no_location`,
`putaway.released`.

---

## 6. Öffentliche Quellen

Nur, um den Katalog abzugleichen; weder Text noch Seiten wurden kopiert.

1. Hopstack, *Warehouse Receiving Process: Steps, Best Practices & Optimization Guide* — Arten der Annahme und Ausnahmen am Tor (OS&D, Codes, Seriennummern, Temperatur). https://www.hopstack.io/blog/improve-the-warehouse-receiving-process
2. SPS Commerce, *HEAR Framework: How Warehouse Receiving Actually Works* — Abhängigkeit vom Lieferavis und Fehler in Dokumenten. https://www.spscommerce.com/community/articles/hear-framework-how-warehouse-receiving-actually-works
3. Racklify, *Warehouse Putaway: Choose Locations, Confirm Moves and Handle Exceptions* — gesteuerte, feste und flexible Einlagerung; voller Lagerplatz, Überlauf, unlesbares Etikett. https://racklify.com/encyclopedia/warehouse-putaway-choose-locations-confirm-moves-and-handle-exceptions/
4. Extensiv, *Understanding Directed Putaway Logic* — Reihenfolge der Regeln, Mischung von Artikeln/Chargen, was ohne Lagerplatz passiert. https://help.extensiv.com/en_US/3pl-warehouse-manager-inventory-management/understanding-directed-putaway-logic
5. Microsoft Learn, *Quality acceptance sampling* — Stichprobe nach Menge oder Prozentsatz, Qualitätsaufträge. https://learn.microsoft.com/en-us/dynamics365/supply-chain/inventory/quality-acceptance-sampling
6. iFactory, *Incoming Inspection Process with AI Sampling and Skip Lots* — Stichprobenpläne, Regeln pro Lieferant, Prüfentscheide und Rücksendung. https://ifactoryapp.com/quality-control-management/incoming-inspection-process-ai-sampling-skip-lots
7. Racklify, *How to Check Minimum Remaining Shelf Life at Retail Delivery* — Mindestrestlaufzeit bei der Annahme. https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
8. Regierung von Victoria (Australien), *Receiving food deliveries* — Temperatur bei der Annahme und Abweisung unsicherer Lieferungen. https://dofoodsafely.health.vic.gov.au/index.php/en/component/topics/section/receiving-food-deliveries

---

## 7. Lückenmatrix

Stand **vorher** = Basis-Branch (ursprüngliches `inbound.ts`). Stand **nachher** = dieser
Branch. Nachweis: Test in `apps/server/test/entradas.test.ts` (sofern nicht anders
angegeben), Befehl oder Seite.

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Annahme gegen Lieferavis | Erfüllt | Erfüllt | `inbound.test.ts` „recibe, sugiere acomodo...“ |
| Annahme gegen Bestellung ohne Lieferavis | Fehlt | Erfüllt | „orden de compra sin ASN, recibida por caja“ |
| Blindannahme | Erfüllt | Erfüllt | „recepción ciega y tarima completa“ |
| Annahme einer Umlagerung (Andockpunkt) | Fehlt | Erfüllt (Andockpunkt) | „traspaso entre almacenes“; `asn.expect_transfer`, Ereignis `transfer.received` |
| Pro Stück / Karton (ausdrückliche Mengeneinheit) | Teilweise (nur per Kartoncode) | Erfüllt | „orden de compra sin ASN...“ (ME CAJA und Kartoncode; nicht existierende Einheit abgewiesen) |
| Ganze Palette mit LPN in einem Scan | Fehlt | Erfüllt | `receipt.receive_lpn`; „recepción ciega y tarima completa“ |
| Teilannahmen bei mehreren Anlieferungen | Fehlt (das Lieferavis wurde mit der ersten Annahme geschlossen) | Erfüllt | „un ASN se recibe en varias entregas parciales“ |
| E1 Übermenge mit Toleranz und Freigabe | Erfüllt (nur freigeben) | Erfüllt (freigeben oder abweisen; Übermenge erfasst) | „sobre-recepción...“ |
| E2 Mindermenge und Abschluss mit Fehlmenge + Meldung | Teilweise (Differenzen im Ereignis, ohne Erfassung oder kontrollierten Abschluss) | Erfüllt | „cierre con faltante...“; `asn.close_short` |
| E3 Artikel nicht im Lieferavis | Teilweise (nur Abweisung) | Erfüllt | „artículo que no viene en el ASN...“ |
| E4 Unbekannter Artikel + Untersuchung | Fehlt | Erfüllt | „artículo desconocido...“; `receipt.receive_unknown`, `receipt.resolve_unknown` |
| E5 Unlesbarer Code | Fehlt | Erfüllt | „código que no lee...“; RF markiert Getipptes |
| E6 Charge oder MHD fehlt | Erfüllt | Erfüllt | „lote o caducidad faltante...“ |
| E7 Abgelaufen | Fehlt | Erfüllt | ebenda |
| E8 Restlaufzeit unter dem Minimum | Fehlt | Erfüllt (abweisen, sperren oder freigeben) | ebenda |
| E9 Andere Charge als angekündigt | Fehlt | Erfüllt | „lote distinto al que anuncia el ASN“ |
| E10 Doppelte Seriennummer | Teilweise (allgemeiner Fehler nach der Bewegung) | Erfüllt | „serie duplicada o faltante“ |
| E11 Beschädigt mit Grund | Fehlt | Erfüllt | „mercancía dañada...“ |
| E12 Temperatur außerhalb des Bereichs | Teilweise (nur Erfassung verlangt) | Erfüllt | „temperatura fuera de rango...“ |
| E13 Abweisung am Tor | Fehlt | Erfüllt | „rechazo en andén...“; `receipt.refuse` |
| E14 Ankunft zu spät oder ohne Zeitfenster | Fehlt | Erfüllt | „llegada tarde, sin cita...“ |
| E15 Positionskorrektur mit protokollierter Umkehrung | Teilweise (nur alles stornieren oder `movement.correct`, ohne Dokument oder Position anzupassen) | Erfüllt | „corregir una línea mal recibida...“ |
| E16 Annahme stornieren | Erfüllt | Erfüllt (plus Aufräumen von Prüfungen und Untersuchungen) | `inbound.test.ts` „anular una recepción...“ |
| E17 Doppelte LPN | Fehlt | Erfüllt | „recepción ciega y tarima completa“ |
| Sperre zur Prüfung (QA Hold) | Teilweise (Quarantäne ohne Prüfdatensatz) | Erfüllt | „retención por política de la clase...“ |
| Stichprobe pro Artikel oder Klasse (Prozentsatz) | Fehlt | Erfüllt | ebenda |
| Stichprobe pro Lieferant (feste Menge) | Fehlt | Erfüllt | „muestreo por proveedor...“ |
| Prüfentscheid freigegeben / abgelehnt / teilweise | Fehlt (manueller Statuswechsel) | Erfüllt | ebenda |
| Freigabe, Wechsel auf beschädigt, Rücksendung an den Lieferanten | Teilweise (`inventory.change_status` manuell) | Erfüllt | ebenda; `receipt.return_to_vendor` |
| Einlagerungsregeln pro Ebene bearbeitbar | Teilweise (Festplatz, zusammenlegen, leer, Zonen) | Erfüllt | `core/putaway-rules.ts` |
| Bevorzugte Zone pro Klasse | Erfüllt | Erfüllt | `inbound.putaway_zone_codes` (bestehend) |
| Nächstgelegener leerer Lagerplatz | Teilweise (Wegreihenfolge) | Teilweise (unverändert: Wegreihenfolge, ohne Koordinaten) | `core/putaway.ts` |
| Nach ABC-Umschlag | Fehlt | Erfüllt | „velocidad ABC...“ |
| Nach Status (Beschädigtes zu Retouren) | Fehlt | Erfüllt | „mercancía dañada...“ (schlägt DEV-01 vor und weist die Reserve ab) |
| Vorschau vor der Freigabe | Teilweise (Vorschlag pro Artikel) | Erfüllt | „vista previa y liberación manual...“; Seite Wareneingang |
| Einlagerung in zwei Schritten | Fehlt | Erfüllt | „acomodo en dos pasos...“ |
| Einlagerung einer ganzen LPN | Fehlt | Erfüllt | `putaway.confirm_lpn`; „recepción ciega y tarima completa“ |
| E18 Vorgeschlagener Lagerplatz voll / anderer Lagerplatz geprüft | Teilweise (freier Grund, Typ nicht geprüft) | Erfüllt | „ubicación sugerida llena...“ |
| E19 Kein Lagerplatz: Überlauf und Meldung | Teilweise (Aufgabe ohne Ziel, ohne Meldung) | Erfüllt | „sin ubicación disponible...“ |
| E20 Unterbrochene Aufgabe | Teilweise (`task.release` ohne Grund) | Erfüllt | „el operador deja la tarea a medias...“ |
| Cross-Docking bei der Annahme angeboten | Teilweise (nur gesonderte Abfrage) | Erfüllt | „al recibir algo que un pedido espera...“ |
| Seite für die Leitung | Fehlt | Erfüllt | `apps/web/src/pages/Recepcion.tsx`, Route `/recepcion`; „el tablero del supervisor...“ |
| RF-Abläufe (annehmen, Palette, Abweisung, Unbekanntes, Paletteneinlagerung, Prüfung) | Teilweise (annehmen und einlagern) | Erfüllt | `modules/ui.ts`; „cada paso de cada flujo RF es un campo real...“ |

---

## 8. Offen für eine nächste Runde (ehrlich gesagt)

- **Variables Gewicht (Catch Weight)**: Das tatsächliche Gewicht wird schon bei
  der Annahme erfasst (`actualWeightKg` in `receipt.receive_line`) und gegen das
  Nenngewicht mit seiner Toleranz geprüft. Es fehlt, es aus dem GS1-128-Etikett
  (AI 310n) zu lesen.
- **Kapazität mit dem tatsächlichen Gewicht**: Der Vorschlag prüft schon
  Gewicht und Volumen des Ziels (`core/location-rules.ts`, aufgerufen aus
  `core/putaway.ts`), aber mit Gewicht und Maßen aus den Stammdaten: Ein Artikel
  mit variablem Gewicht zählt mit seinem Nenngewicht, nicht mit dem erfassten.
- **Echtes „nächstgelegen“** nach Entfernung oder Koordinaten: Heute ist es die
  Wegreihenfolge (`pick_sequence`).
- **Statistische Stichproben** (AQL-Tabellen, Prüfniveaus, Skip-Lot
  nach Lieferantenhistorie): Heute ist es ein Prozentsatz oder eine feste Menge.
- **Fotos und Nachweise** von Schäden oder Unbekanntem: Es gibt keine Anhänge.
- **Lieferantenkennzahlen** (Lieferavis-Treue, Fehlmengen, Schäden, Belastungen
  an den Lieferanten): Die Daten liegen schon in `receipt_discrepancy`; der Bericht fehlt.
- **Etikettierung** von LPN bei der Annahme (das Etikett der am Tor aufgebauten Palette
  drucken) und **Aufgabenverschachtelung** (einlagern und kommissionieren auf demselben Weg).
- **Automatisches Cross-Docking** ohne Bestätigung und Cross-Docking von Ware auf
  Paletten: `crossdock.direct` (yard.ts) bewegt ohne LPN, schlägt also heute bei
  mit LPN angenommener Ware fehl. Das muss der Hof-Block anpassen.
- **Positionskorrektur, deren Ersatz eine Freigabe braucht** (zum Beispiel weil
  die Toleranz überschritten wird): Heute wird mit einer klaren Meldung abgewiesen; es fehlt eine
  einzige Freigabe, die beides abdeckt.
- **Zeitfensterrichtlinie bei Blindannahmen:** Heute wird sie nur geprüft, wenn es ein
  Dokument gibt.
- **Der Demo-Simulator** gibt die Quarantäne mit `inventory.change_status` frei,
  lässt also in der Demo offene Prüfungen zurück. Besser wäre
  `receipt.inspection_decide` (Datei des Simulators, außerhalb dieses Blocks).
- **Untersuchungsaufgaben:** leben in `receipt_discrepancy` (mit Status und
  verantwortlicher Person), nicht in der Warteschlange `wms.task`, um den `CHECK` der Aufgabenarten
  nicht anzufassen, den auch andere Blöcke nutzen. Wird die Warteschlange vereinheitlicht, wird migriert.
