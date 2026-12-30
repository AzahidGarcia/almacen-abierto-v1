<!-- fuente: docs/procesos/surtido.md 68641c33087b -->
# Kommissionierung und Packen

[Español](../../procesos/surtido.md) · [English](../../en/procesos/surtido.md) · [简体中文](../../zh-CN/procesos/surtido.md) · [日本語](../../ja/procesos/surtido.md) · [Português](../../pt-BR/procesos/surtido.md) · **Deutsch**

Block des Warenausgangs von almacen-abierto, der von „der Auftrag ist zugeteilt“ bis „der Karton ist geschlossen und geprüft“ reicht. Er umfasst Zuteilung nach Mengeneinheit, Wellen, Kommissioniermethoden, Ausnahmen in der Lagerhalle, Entscheidung bei Fehlmenge und Packen. Versand und Lkw-Beladung gehören zu einem anderen Block, der `shipment.ship` aufruft, ohne ihn zu ändern.

Es ist so geschrieben, wie es eine Implementierungsberaterin oder ein Implementierungsberater beim Abschluss des Designs hinterlassen würde: welche Prozesse es gibt, welche Varianten und Ausnahmen jeder hat, wer sie ausführt, was konfiguriert wird, was das System heute erfüllt und was fehlt.

## 1. Rollen

| Rolle | Was sie in diesem Block tut |
|---|---|
| Planung oder Leitung Warenausgang | Stellt Wellen zusammen und prüft sie, entscheidet, was freigegeben wird, löst Fehlmengen, legt Vorlagen, Ersatzartikel und Richtlinien pro Kunde fest. Bricht Wellen ab. |
| Kommissionierer (Lagerpersonal) | Kommissioniert mit dem Handterminal. Meldet Ausnahmen: Fehlmenge, leerer Lagerplatz, beschädigt, Ausweichplatz, andere Charge, Überkommissionierung und Ersatzartikel. Macht eigene Fehler rückgängig. |
| Nachschub | Bringt Ware aus der Reserve vor oder während der Welle auf den Kommissionierplatz. |
| Packer | Scannt Stück für Stück, wählt den Karton, wiegt, schließt, baut Paletten auf und druckt Packliste und Etiketten. |
| Qualität | Entscheidet, was mit Ware passiert, die auf dem Lagerplatz als beschädigt markiert wurde. |
| Administration | Pflegt den Kartonkatalog und die Einstellungen pro Lager, Mandant, Klasse oder Artikel. |

## 2. Prozesskatalog

### 2.1 Zuteilung (Bestandsreservierung)

Was sie tut: Für jede Position sucht sie verfügbaren Bestand und reserviert ihn, ohne ihn zu bewegen.

- Strategien: FIFO, FEFO oder LIFO, Mindestrestlaufzeit, gesperrte Chargen ausgeschlossen und vom Kunden gewünschte Charge. Kommissionierplätze kommen zuerst und, wenn erlaubt, danach die Reserveplätze.
- **Nach Mengeneinheit.** Eine Position über 500 Stück mit 480 pro Palette und 12 pro Karton wird in 1 Palette, 1 Karton und 8 Stück geteilt. Ganze Einheiten werden zuerst in der Reserve gesucht (Palette oder geschlossener Karton), lose Stücke auf dem Kommissionierplatz. Gibt es keine ganze Palette, geht diese Menge in Kartons über, und was keinen Karton füllt, in Stücke. Jede Aufgabe sagt „nimm 1 TARIMA“.
- Ausnahmen:
  - Es reicht nicht: Die Position wird teilweise zugeteilt. Gelöst wird das mit der Entscheidung bei Fehlmenge (2.5).
  - Lagerplatz mit offener Zählung: Von dort wird nicht zugeteilt, bis gezählt ist.
  - Ein anderer Prozess hat den Bestand gleichzeitig genommen: Es geht zum nächsten Kandidaten.

Konfiguration: `outbound.allocation_strategy`, `outbound.min_remaining_shelf_life_days`, `outbound.allow_pick_from_storage` und `outbound.pick_by_uom`. Alle lassen sich pro Organisation, Lager, Mandant, Klasse oder Artikel einstellen.

### 2.2 Wellen

| Prozess | Varianten und Details |
|---|---|
| Wellenvorlage | Wird pro Lager gespeichert, mit Mandant, Kunde, Spediteur, Höchstpriorität, Tagen bis zum Versanddatum, Annahmeschluss, Methode, Bereitstellungsplatz, Aufträgen pro Wagen und ob vorher Nachschub verlangt wird. Die Vorlage liefert die Werte, und was bei der Planung erfasst wird, ersetzt sie. |
| Planen | Nach Kriterien oder nach Vorlage. Aufträge, die nach dem heutigen Annahmeschluss (in der Uhrzeit des Lagers) eingegangen sind, bleiben für die nächste Welle. Ohne Welle freigegebene Aufträge kommen nicht hinein. |
| Vorschau | Zeigt vor der Freigabe Aufträge, Positionen, Einheiten, erwartete Fehlmengen pro Auftrag und Artikel, Aufgaben und Einheiten pro Zone und Wagen. Sie simuliert Planung und Freigabe vollständig innerhalb eines Savepoints und macht sie danach rückgängig. Das Ergebnis ist exakt, aber nichts bleibt gespeichert. |
| Nachschub vorab | Wenn die Welle es verlangt, läuft zuerst der Nachschub nach Mindestbeständen (`replenish.generate`, unverändert) und danach werden an die Welle gebundene Nachschubaufgaben angelegt, für jeden Artikel, dessen Platz den Bedarf nicht deckt. Jede Aufgabe bringt, was fehlt, oder füllt bis zum Maximum des Platzes auf, je nachdem, was größer ist. Die Welle steht auf „Nachschub läuft“ und wird erst freigegeben, wenn diese Aufgaben fertig sind. Die Leitung kann sie freigeben, ohne zu warten. |
| Freigeben | Teilt zu und legt die Aufgaben in Wegreihenfolge nach der Methode an. Liefert die Zusammenfassung: Fehlmengen und Aufgaben pro Zone. |
| Verfolgen | Details der Welle mit Aufträgen, Aufgaben pro Zone, Fehlmengen und Kommissionierausnahmen (Fehlmengen, Überkommissionierungen, Wechsel von Charge oder Lagerplatz, Ersatzartikel). |
| Abbrechen oder auflösen | Gibt die Reservierungen frei und storniert nicht begonnene Aufgaben. Bereits Kommissioniertes kommt mit Wiedereinlagerungsaufgaben auf seinen Lagerplatz zurück, und Kartons oder Behälter werden storniert. Die Aufträge bleiben offen und frei für eine andere Welle. Eine nur geplante Welle gibt lediglich ihre Aufträge frei. |
| Ohne Welle (laufend) | `order.release` nimmt die offenen Aufträge nach Priorität und Datum und legt ihre Aufgaben sofort an. Das passt für E-Commerce oder Läden, wo Aufträge den ganzen Tag eingehen; es kann alle paar Minuten aufgerufen werden. |

### 2.3 Kommissioniermethoden

| Methode | Wie sie hier funktioniert |
|---|---|
| Einzelauftrag | Eine Aufgabe pro Zuteilung, in Wegreihenfolge. |
| Sammelkommissionierung (Batch) | Eine Aufgabe pro Lagerplatz, Artikel, Charge und Einheit, mit mehreren Aufträgen. Die Verteilung auf die Aufträge erfolgt beim Bestätigen. |
| Pro Zone | Aufgaben nach Zone sortiert: Jede Zone kommissioniert ihren Teil, zusammengeführt wird in der Bereitstellung. |
| Staffel nach Zonen (Pick-and-Pass) | Jeder Auftrag hat einen Behälter, der in der Reihenfolge der Zonencodes von Zone zu Zone wandert. Eine Zone kann erst kommissionieren, wenn die vorherigen fertig sind („der Behälter ist noch in der Zone FRI“). Am Ende sagt das Terminal, an welche Zone er weitergeht oder dass er zum Packen geht. |
| Cluster (Pick-to-Cart) | Bis zu N Aufträge pro Wagen, mit einem Behälter pro Auftrag und einer Position auf dem Wagen. Die Aufgaben laufen nach Wagen und Lagerplatz. Das Terminal sagt, in welchen Behälter jedes Stück gehört, und weist den falschen Behälter ab. Das Kommissionierte gilt in diesem Behälter als gepackt. |
| Ganze Palette oder ganzer Karton gegen Stück | Über die Aufteilung nach Mengeneinheit aus 2.1. |

### 2.4 Ausführung der Kommissionierung und ihre Ausnahmen

Normalfall: Lagerplatz, Artikel, Charge (falls nötig), Menge und bei Cluster oder Staffel den Behälter scannen. Der Bestand geht mit einer unveränderlichen Bewegung vom Lagerplatz in die Bereitstellung, und die Reservierung wird abgebaut.

| Ausnahme | Was in der Lagerhalle passiert | Was das System tut | Befehl |
|---|---|---|---|
| Fehlmenge (weniger gefunden) | Nimmt, was da ist | Bewegt das Gefundene und gibt den Rest frei. Fordert eine Zählung des Lagerplatzes an, der für die Zuteilung gesperrt wird. Teilt von einem anderen Lagerplatz mit derselben Methode der Welle neu zu. Gibt es nichts mehr, greift die Entscheidung bei Fehlmenge des Auftrags. | `pick.short` |
| Lagerplatz bei Ankunft leer | Bestätigt, dass er leer ist | Wie die Fehlmenge mit null. Zusätzlich werden die anderen aktiven Aufgaben desselben Artikels, die auf diesen Lagerplatz zeigten, neu zugeteilt. | `pick.location_empty` |
| Überkommissionierung | Hat zu viel genommen | Ohne Toleranz wird abgewiesen. Innerhalb der Toleranz und mit Bestätigung gegen Vertipper geht der Überschuss auf den Lagerplatz zurück (das System bewegt nur die Menge der Aufgabe und sagt „1 zurück nach P-04“). Steht die Einstellung auf „bleibt, wenn der Kunde zustimmt“ und reicht dessen Prozentsatz, kommt der Überschuss aus freiem Bestand, nie aus für andere Reserviertem, und wird mit dem Auftrag versendet. Außerhalb der Toleranz wird abgewiesen und gesagt, wie viel zurückgehört. | `pick.confirm` |
| Ersatz | Original fehlt oder ist mangelhaft | Nur mit einer erfassten Regel (Artikel, Ersatzartikel und wahlweise Kunde, mit Verhältnis) und wenn die Einstellung von Mandant oder Artikel und die Richtlinie des Kunden es erlauben. Das Original wird „durch Ersatz gedeckt“, und der Ersatzartikel kommt in eine neue, verknüpfte Position, die im selben Schritt kommissioniert wird. | `pick.substitute` |
| Beschädigt auf dem Lagerplatz | Findet kaputte Stücke | Setzt sie auf demselben Lagerplatz auf Status beschädigt (Statusbewegung, Kategorie Schaden), damit die Qualität entscheidet. Gibt diesen Teil der Aufgabe frei und teilt ihn neu zu. | `pick.damaged` |
| Falscher Lagerplatz oder Artikel | Scannt etwas anderes | Wird abgewiesen, mit Angabe, was gescannt wurde und was die Aufgabe verlangt. Der Versuch wird im Fehlerprotokoll festgehalten. | `pick.confirm` |
| Andere Charge als zugeteilt | Nimmt eine andere Charge | Wird angenommen, wenn die Einstellung es erlaubt, die Charge existiert und nicht gesperrt ist, sie die Strategie erfüllt (FEFO: läuft nicht später ab als die zugeteilte; FIFO: ist nicht neuer), die Mindestrestlaufzeit erfüllt und der Kunde keine bestimmte Charge verlangt hat. Die Reservierung geht in einer neuen Aufgabe auf die gescannte Charge über. Wenn nicht, wird mit Grund abgewiesen. | `pick.confirm` |
| Ausweichplatz | Nimmt mit Grund von einem anderen Ort | Die Reservierung geht auf den gescannten Lagerplatz über, sofern er denselben Artikel, Mandanten und dieselbe Charge frei hat und nicht in Zählung ist, und wird im selben Schritt kommissioniert. | `pick.from_alternate` |
| Kommissionierung rückgängig machen | Hat sich geirrt und bringt das Stück zurück | Umkehrbewegung von der Bereitstellung zum ursprünglichen Lagerplatz, Kategorie menschlicher Fehler, Code PICK_UNDO. Das Stück ist wieder für den Auftrag reserviert, und die Aufgabe ist wieder offen. Geht nicht, wenn schon gepackt (erst auspacken) oder versendet (dann ist es eine Retoure). Andere Kommissionierer können fremde Aufgaben nicht rückgängig machen; eine Schichtleitung schon. | `pick.undo` |
| Gibt die Aufgabe halb erledigt ab | Schichtende oder Wechsel | Kommissioniertes ist schon in der Bereitstellung. Die Aufgabe kommt mit dem Rest zurück in die Warteschlange, und jemand anderes schließt sie ab. Solange sie übernommen ist, kann niemand sonst daran arbeiten. | `task.release` |
| Auftrag während der Kommissionierung storniert | Die Stornierung kommt | Gibt den Rest frei (auch den Anteil des Auftrags in Sammelaufgaben). Kommissioniertes kommt mit einer Wiedereinlagerungsaufgabe von der Bereitstellung auf seinen ursprünglichen Lagerplatz zurück, und seine Kartons und Behälter werden storniert. | `order.cancel` |

### 2.5 Entscheidung bei Fehlmenge auf Auftragsebene

Wenn eine Position nicht mehr vollständig erfüllt werden kann (beim Kommissionieren oder wenn die Leitung sie mit `order.resolve_shortage` löst):

- **Teillieferung** (Standard): Was fehlt, bleibt als Fehlmenge, und der Auftrag wird mit dem Vorhandenen versendet.
- **Rückstand (Backorder)**: Was fehlt, geht in einen verknüpften offenen Auftrag (`PED-1-BO1`) mit demselben Kunden, Ziel und derselben Priorität, bereit für eine andere Welle.
- **Position stornieren**: Die ganze Position wird storniert, und was davon schon kommissioniert war, kommt auf seinen Lagerplatz zurück.

Konfiguriert wird das mit `outbound.shortage_action` pro Organisation, Lager oder Mandant. Die Richtlinie des Kunden (`order.customer_policy_set`) geht der Einstellung vor, und die Leitung kann beim Lösen eine Aktion erzwingen. Jede Entscheidung hinterlässt einen Audit-Eintrag und das Ereignis `order.line_short`, um das ERP zu informieren.

### 2.6 Packen

| Prozess | Details |
|---|---|
| Karton oder Palette öffnen | Mit einem Kartontyp aus dem Katalog, wahlweise auf einer Palette desselben Auftrags. |
| Prüfung per Scan (blindes Packen) | Jeder Scan wird gegen das Kommissionierte geprüft: Was nicht zum Auftrag gehört, kommt nicht hinein, und nicht mehr als kommissioniert. Mit `outbound.pack_scan_each` ist jeder Scan ein Stück, und Mengen werden nicht getippt (ein Kartoncode zählt den ganzen Karton). |
| Kartonvorschlag (Kartonauswahl) | First Fit Decreasing nach Nutzvolumen (`outbound.carton_fill_pct`), Maßen (längste Seite gegen längste Seite) und Höchstgewicht mit Tara. Sagt, welche Kartons zu nehmen sind und was in jeden kommt, was in keinen passt und welche Artikel keine Maße oder kein Gewicht haben. |
| Gewichtsprüfung | Beim Schließen mit Gewicht wird mit Artikeln plus Tara plus aufliegenden Kartons verglichen (bei einer Palette). Je nach `outbound.pack_weight_check` wird nicht geprüft, nur gewarnt oder blockiert, mit der Toleranz aus `outbound.pack_weight_tolerance_pct`. Fehlt das Gewicht eines Artikels, wird nicht geprüft. |
| Wieder öffnen, herausnehmen, umpacken und auspacken | `pack.reopen`, `pack.remove`, `pack.move` und `pack.unpack`. Nichts wird gelöscht: Kartonpositionen werden mit Datum, Person und Grund storniert, und was bleibt, kommt in eine neue Position. |
| Mehrere Kartons und Paletten pro Auftrag | Kartons auf Paletten (`pack.open` mit Palette oder `pack.nest`). Das Gewicht der Palette enthält das ihrer Kartons. |
| Abschluss des Auftrags | `pack.finish` vergleicht blind Kommissioniertes mit Gepacktem. Fehlt etwas, ist zu viel da oder sind Kartons offen, sagt es genau, was. |
| Packliste | `view.packing_list`: Kopf, Kartons und Paletten mit Inhalt, Chargen und Seriennummern sowie Summen. Wird auf der Seite Packen gedruckt. |

### 2.7 Einstellungen des Blocks

| Schlüssel | Was er steuert | Ebenen |
|---|---|---|
| `outbound.pick_by_uom` | Teilt in Palette, Karton und Stück | Org, Lager, Mandant, Klasse, Artikel |
| `outbound.over_pick_tolerance_pct` | Toleranz für Überkommissionierung | Org, Lager, Mandant, Klasse, Artikel |
| `outbound.over_pick_excess` | Geht zurück oder bleibt, wenn der Kunde zustimmt | Org, Lager, Mandant, Klasse, Artikel |
| `outbound.allow_lot_swap` | Nimmt eine andere Charge an, wenn sie die Strategie erfüllt | Org, Lager, Mandant, Klasse, Artikel |
| `outbound.allow_substitution` | Erlaubt Ersatzartikel | Org, Lager, Mandant, Klasse, Artikel |
| `outbound.shortage_action` | Entscheidung bei Fehlmenge | Org, Lager, Mandant (und der Kunde per Richtlinie) |
| `outbound.pack_scan_each` | Packen Stück für Stück | Org, Lager, Mandant, Klasse, Artikel |
| `outbound.pack_weight_check` und `outbound.pack_weight_tolerance_pct` | Gewichtsprüfung | Org, Lager, Mandant |
| `outbound.carton_fill_pct` | Nutzbare Füllung des Kartons | Org, Lager |

Pro Kunde (`wms.customer_outbound_policy`): akzeptierte Überkommissionierung (%), Entscheidung bei Fehlmenge und ob Ersatzartikel akzeptiert werden. Pro Artikel und Kunde: erlaubte Ersatzartikel (`wms.item_substitute`).

## 3. Öffentliche Quellen

Sie dienten nur dazu, die Prozesse zu verstehen. Weder Text noch Seiten noch Code wurden kopiert.

1. Kardex, „An In-Depth Guide to Warehouse Picking Methods“: Einzelauftrag, Batch, Cluster, Pick-and-Pass, pro Zone und pro Welle. https://kardex.com/en-us/blog/warehouse-picking-methods
2. NetSuite, „Wave picking“: Gruppierungskriterien, Annahmeschlüsse, Zeiten der Spediteure und Nachschub vor der Welle. https://www.netsuite.com/portal/resource/articles/inventory-management/wave-picking.shtml
3. Wikipedia, „Waveless order fulfillment“: laufende Freigabe gegenüber Wellen. https://en.wikipedia.org/wiki/Waveless_order_fulfillment
4. Microsoft Learn, „Set up short picking item reallocation“: automatische oder manuelle Neuzuteilung bei Fehlmenge, automatische Zählung des Lagerplatzes und Reduzierung des Versands. https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/tasks/set-up-short-picking-item-reallocation
5. IBM Docs, „Pick Exceptions“: Fehlmenge mit Ausweichplatz und nicht gefundenem Bestand. https://www.ibm.com/docs/SS73R8_9.4.0/com.ibm.help.wms.implement.doc/Pick_Exceptions.html
6. Oracle, Dokumentation zur Kartonauswahl: Behälter mit Gewichts- und Volumenkapazität, Wahl des kleinsten passenden Kartons, Mindestfüllung und mehrstufiges Packen (Kartons auf Paletten). https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210726.htm
7. Modern Materials Handling, „The catch in going waveless“: was beim Abschied von Wellen zu bedenken ist. https://www.mmh.com/article/the_catch_in_going_waveless

## 4. Lückenmatrix

Stand **vorher** gegen den Basis-Branch (`4703d90`) und **nachher** in `bloque-surtido`. Die Tests stehen in `apps/server/test/surtido.test.ts`, außer wo angegeben.

| Prozess oder Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Einzelauftragskommissionierung | erfüllt | erfüllt | `outbound.test.ts` (vollständiger Zyklus) |
| Sammelkommissionierung | erfüllt | erfüllt | Test „plantilla por cliente…“ (ein Besuch, zwei Aufträge) |
| Kommissionierung pro Zone | teilweise (sortiert nur nach Zone) | erfüllt | `zone` unverändert; Staffel siehe unten |
| Staffel nach Zonen (Pick-and-Pass) | fehlt | erfüllt | „zona en relevo: el contenedor pasa de zona en zona…“ |
| Cluster / Pick-to-Cart | fehlt | erfüllt | „cluster: varios pedidos en un carrito…“ |
| Pro Welle | teilweise (einfache Planung und Freigabe) | erfüllt | „plantilla por cliente, vista previa…“ |
| Ohne Welle (laufende Freigabe nach Priorität) | fehlt | erfüllt | „sin ola: liberación continua por prioridad“ |
| Ganze Palette oder ganzer Karton gegen Stück | fehlt | erfüllt | „por unidad de medida…“ |
| Wellenvorlagen pro Ebene | fehlt | erfüllt | `wave.template_set`, Wellentest |
| Annahmeschluss | fehlt | erfüllt | Vorlage mit `cutoffTime` im Wellentest |
| Vorschau (Aufträge, Positionen, Einheiten, Fehlmengen und Aufgaben pro Zone) | teilweise (Probelauf von `wave.plan`: nur Aufträge) | erfüllt, ohne Änderungen zu hinterlassen | Wellentest (vergleicht Zählungen vorher und nachher) |
| Nachschub vor der Welle | fehlt | erfüllt | Wellentest (`replenishing`, Aufgabe über 8, Warten) |
| Welle abbrechen oder auflösen und alles zurückgeben | fehlt | erfüllt | Wellentest (`wave.cancel` und Wiedereinlagerung) |
| Fehlmenge (Short Pick) | erfüllt (Zählung und Neuzuteilung) | erfüllt, mit Entscheidung bei Fehlmenge und derselben Methode der Welle | `outbound.test.ts` und „un faltante al surtir aplica la decisión del cliente…“ |
| Überkommissionierung mit Toleranz und Ziel des Überschusses | fehlt (feste Abweisung) | erfüllt | „sobre-surtido: …“ |
| Ersatz (Tabelle pro Artikel und Kunde, Regel) | fehlt | erfüllt | „sustitución: …“ |
| Leerer Lagerplatz (Zählung und Neuzuteilung) | teilweise (über Fehlmenge mit 0; andere Aufgaben zeigten weiter dorthin) | erfüllt | „ubicación vacía: …“ |
| Beschädigter Artikel auf dem Lagerplatz | fehlt | erfüllt | „artículo dañado en la ubicación…“ |
| Falscher Lagerplatz oder Artikel | erfüllt (Abweisung) | erfüllt, die Meldung sagt, was erwartet wurde | „escanear el artículo equivocado…“ und `outbound.test.ts` |
| Andere Charge als zugeteilt | teilweise (feste Abweisung) | erfüllt (nimmt an, wenn FEFO/FIFO, Restlaufzeit und Kundencharge passen; sonst Abweisung) | „lote distinto al asignado…“ |
| Ausweichplatz mit Grund | fehlt | erfüllt | „surtir de una ubicación alterna con motivo“ |
| Kommissionierung mit protokollierter Umkehrung rückgängig machen | fehlt (nur `movement.correct`, das weder Reservierung noch Auftrag korrigiert) | erfüllt | „deshacer un surtido…“ |
| Lagerpersonal gibt die Aufgabe halb erledigt ab | erfüllt (`task.release`) | erfüllt, getestet | „el operador suelta la tarea a medias…“ |
| Auftrag während der Kommissionierung storniert | fehlt (wurde abgewiesen) | erfüllt | „pedido cancelado mientras se surte…“ |
| Entscheidung bei Fehlmenge: Teillieferung, Backorder oder Position stornieren, pro Mandant oder Kunde | fehlt | erfüllt | drei Tests „decisión ante faltante“ |
| Per Scan geprüftes Packen | teilweise (prüft gegen Kommissioniertes) | erfüllt (Stück für Stück und blinder Abschluss) | Packtest |
| Kartonvorschlag (Kartonauswahl) | fehlt | erfüllt (einfach) | Packtest und „cartonización: lo que no cabe…“ |
| Gewichtsprüfung mit Toleranz | fehlt (wurde nur erfasst) | erfüllt | Packtest (weist 9 kg gegen 6,5 erwartete ab) |
| Umpacken und Auspacken eines geschlossenen Kartons | fehlt | erfüllt | Packtest (`pack.reopen`, `remove`, `move` und `unpack`) |
| Mehrere Paletten und Kartons pro Auftrag | teilweise (mehrere Kartons, ohne Paletten) | erfüllt | Packtest (2 Kartons auf 1 Palette) |
| Druckbare Packliste | fehlt | erfüllt | `view.packing_list` und Seite Packen |
| Berechtigungen (Lagerpersonal ändert weder Vorlagen noch Richtlinien) | — | erfüllt | „el operador no puede cambiar plantillas…“ |
| Bewegungsjournal stimmt | erfüllt | erfüllt | „el libro de movimientos cuadra con los saldos“ |
| Wellenseite | teilweise (Planen und Freigeben unter Aufträge) | erfüllt | `apps/web/src/pages/Olas.tsx`, Route `/olas` |
| RF-Abläufe (Wagen, Überkommissionierung, Ersatz, leer, beschädigt, Ausweichplatz und rückgängig machen) | fehlt | erfüllt | `ui.ts`; der Cluster-Test prüft die Abläufe und den erwarteten Behälter |

## 5. Offen für eine nächste Runde

Ehrlich gesagt, nach Wirkung sortiert:

1. **Wiedereinlagerung von Artikeln mit Seriennummer.** Die Wiedereinlagerungsaufgaben (aus storniertem Auftrag, abgebrochener Welle oder stornierter Position) werden mit `replenish.confirm` bestätigt, das die Seriennummer nicht mitschickt. Bei serialisierten Artikeln schlägt das fehl. Es braucht einen Befehl zum Bestätigen der Wiedereinlagerung, der die Seriennummer nimmt, oder eine Anpassung von `replenish.confirm`, das zu einem anderen Modul gehört.
2. **Fehlmenge bei der Wellenfreigabe.** Reicht der Bestand bei der Freigabe nicht, wird die Position teilweise zugeteilt, und die Entscheidung bei Fehlmenge greift, wenn die Leitung `order.resolve_shortage` ausführt, oder von selbst, wenn die Fehlmenge beim Kommissionieren auftritt. Es fehlt eine Option in der Vorlage, sie gleich bei der Freigabe anzuwenden.
3. **Cluster mit einem Besuch pro Lagerplatz.** Heute gibt es eine Aufgabe pro Auftrag. Brauchen zwei Aufträge auf dem Wagen dasselbe vom selben Lagerplatz, sind es zwei aufeinanderfolgende Aufgaben an diesem Lagerplatz, nicht eine mit „2 auf Position 1 und 3 auf Position 4“. Put-Wall oder Lichter gibt es auch nicht.
4. **Route der Staffel nach Zonen.** Die Reihenfolge ist alphabetisch nach Zonencode. Es fehlt eine konfigurierbare Zonenfolge.
5. **Rückgängig machen am Terminal.** Der RF-Ablauf sieht nur aktive Aufgaben. Eine abgeschlossene Aufgabe wird unter Befehle rückgängig gemacht (Schichtleitung). Es fehlt eine Suche nach Lagerplatz und Artikel.
6. **3D-Kartonauswahl.** Sie arbeitet nach Volumen, längster Seite gegen längste Seite und Gewicht und verteilt schon auf getrennte Kartons, was nicht zusammen darf (Temperatur oder unverträgliche Gefahrklassen) und was im eigenen Karton versendet wird. Sie ordnet Stücke nicht im Raum an und weist Kartontypen nicht pro Artikelgruppe zu. Die Maße des Artikels kommen aus seinen Spalten (`length_cm`, `width_cm`, `height_cm`); `item.attributes` (`lengthCm`, `widthCm`, `heightCm`) dient nur als Ersatz. Hat der Artikel `volumeL` in seinen Attributen, wird dieses Volumen vor dem aus den Spalten genommen.
7. **Ganze Palette per LPN.** Die Aufteilung nach Mengeneinheit nutzt die Rolle des Lagerplatzes (Reserve für ganze Einheiten). Es gibt keine Rolle „Kartonkommissionierung“, und eine ganze LPN wird nicht per Scan ihres Codes kommissioniert.
8. **Überkommissionierung in Sammelaufgaben.** Mit mehreren Aufträgen in der Aufgabe geht der Überschuss immer zurück, weil es niemanden gibt, dem er zugeteilt werden könnte.
9. **Ersatz in Sammelaufgaben.** Ersetzt wird nur in Aufgaben mit einem Auftrag.
10. **Vorschau.** Sie verbraucht eine Wellennummer aus der Sequenz (in der Nummerierung entsteht eine Lücke); alles andere wird rückgängig gemacht.
11. **Beschädigt.** Bleibt beschädigt auf demselben Lagerplatz. Es fehlt eine automatische Aufgabe, damit die Qualität es in ihre Zone bringt.
12. **Seitentests.** Die Route `/olas` steht in `pantallas.spec.ts`, aber in dieser Umgebung gibt es keine Playwright-Browser: Die E2E-Tests wurden hier nicht ausgeführt.
