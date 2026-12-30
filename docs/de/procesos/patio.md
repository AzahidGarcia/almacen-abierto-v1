<!-- fuente: docs/procesos/patio.md 1ef8551fad82 -->
# Hof und Tore (Yard-Management)

[Español](../../procesos/patio.md) · [English](../../en/procesos/patio.md) · [简体中文](../../zh-CN/procesos/patio.md) · [日本語](../../ja/procesos/patio.md) · [Português](../../pt-BR/procesos/patio.md) · **Deutsch**

Block: Hof, Tore und Personalleistung · Branch: `bloque-patio` · Code: `apps/server/src/modules/patio.ts`, `yard.ts` · Tests: `apps/server/test/patio.test.ts`

## Warum das wichtig ist

In fast allen Implementierungen ist der Hof der blinde Fleck: Das WMS weiß, was im Lager ist, aber der Anhänger, der draußen wartet, lebt in einem Notizbuch an der Pforte. Die unsichtbaren Kosten sind echt: Standgeld, das der Spediteur berechnet, Tore, die von bereits entladenen Anhängern belegt sind, Fahrer, die warten, weil niemand weiß, wo der Anhänger steht, und Kühlware auf einem Stellplatz ohne Strom. Ein gut geführter Hof beantwortet jederzeit vier Fragen: welche Fahrzeuge drin sind, wo sie stehen, wie lange schon und was ihnen zur Ausfahrt noch fehlt.

## Rollen

| Rolle | Was sie tut | In almacen-abierto |
|---|---|---|
| Pforte (Wachdienst) | Erfasst Ein- und Ausfahrt, liest Plombe, Kennzeichen und Fahrer, prüft das Zeitfenster | Rolle `yard`: `yard.check_in`, `yard.check_out`, `yard.seal_record` |
| Rangierfahrer (Spotter, Jockey) | Setzt Anhänger mit der Hofzugmaschine zwischen Stellplätzen und Toren um | Rolle `yard`: `yard.move_claim`, `yard.move_confirm`, `yard.correct_location` |
| Hof- / Verkehrsleitung | Bucht Zeitfenster, vergibt Tore, gibt gesperrte Fahrzeuge frei, sperrt Tore, überwacht Standzeiten | Rolle `supervisor`: `yard.*`, `dock.*` |
| Wareneingang / Versand | Entlädt und belädt am Tor; meldet, wenn der Anhänger leer ist oder die Beladung abgeschlossen wird | `yard.set_load_state`, `yard.load_update` (vom Beladungsmodul aufgerufen) |

## Prozesskatalog

### 1. Hof konfigurieren
- **Bereiche**: Einfahrt/Warten, Ausfahrt, Abstellplatz für beladene Fahrzeuge, Leerfahrzeuge, Waschplatz. Jeder Bereich hat Stellplätze mit eigenem Code.
- **Stellplätze**: ein Fahrzeug pro Stellplatz; manche mit Stromanschluss für das Kühlaggregat (Reefer).
- **Tore**: Das sind Tor-Lagerplätze des Lagers mit Hof-Attributen: Richtung (Eingang, Ausgang, beides), gekühlt, gesperrt mit Grund.
- Varianten: Höfe ohne Stellplätze (nur Tore), Hof, den sich mehrere Lager teilen (offen), Tore, die je Schicht die Richtung wechseln (wird mit `yard.door_set` eingestellt).
- Ausnahmen: Stellplatzcode, der mit einem Lagerplatz kollidiert (der Scan wäre mehrdeutig), einen Stellplatz mit Fahrzeug oder Reservierung archivieren, ein Tor sperren, zu dem Fahrten unterwegs sind oder an dem ein Fahrzeug steht.
- Konfiguriert: Bereiche, Stellplätze, Tore, alle Einstellungen `yard.*`.

### 2. Zeitfenster an den Toren
- Zeitfenster pro Tor und Uhrzeit, ohne Überschneidungen; Spediteur, Referenz (Lieferavis oder Versand), erwartetes Fahrzeug und erwartete Plombe.
- Status: gebucht → angekommen (aktiv) → beendet; oder storniert / nicht erschienen.
- Ausnahmen: Zeitüberschneidung, nicht angekommen (No-Show), mit anderem Fahrzeug angekommen, Zeitfenster beendet, während das Fahrzeug noch am Tor steht, Fahrzeug an einem anderen Tor als dem seines Zeitfensters, falsches Fahrzeug am Tor eines aktiven Zeitfensters.

### 3. Einfahrt an der Pforte (Check-in)
- Mit Zeitfenster: Gesucht wird per ID, per Referenz oder automatisch über Spediteur + Fahrzeug des Tages; das Zeitfenster wird aktiv.
- Ohne Zeitfenster (Walk-in): Je nach Einstellung fährt das Fahrzeug normal ein, kommt in den Wartestatus oder darf nicht einfahren.
- Erfasst werden: Fahrzeugart (Anhänger, Container, Zugmaschine, Lkw), Spediteur und Nummer, beladen oder leer, gekühlt, Fahrer, Kennzeichen, Plombe bei Ankunft.
- Ein Stellplatz wird zugewiesen: der, den die Pforte angibt, oder der vorgeschlagene (gesperrte und wartende in den Einfahrtsbereich; leere zu den Leerfahrzeugen; beladene auf den Abstellplatz; gekühlte auf einen Stellplatz mit Strom).
- Ausnahmen:
  - Fahrzeug ist schon im Hof (gleicher Spediteur und gleiche Nummer): wird abgewiesen, mit Angabe, wo es steht und seit wann.
  - Zeitfenster eines anderen Tages, zu früh oder zu spät außerhalb der Toleranz: erlauben, warten oder abweisen je nach Einstellung.
  - Zeitfenster storniert, schon genutzt oder als nicht erschienen markiert: taugt nicht zur Einfahrt.
  - Anderes Fahrzeug als im Zeitfenster oder anderer Spediteur: kommt in den Wartestatus.
  - Andere Plombe als erwartet: gesperrt. Beladen ohne Plombe: gesperrt (einstellbar).
  - Kein Stellplatz frei: bleibt an der Pforte und erscheint in den Warnungen.

### 4. Fahrten im Hof
- Aufgabe für den Rangierfahrer: vom Stellplatz zum Tor, vom Tor zum Stellplatz oder zwischen Stellplätzen. Das Ziel bleibt reserviert, solange die Aufgabe offen ist.
- Vorgeschlagenes Tor: frei, nicht gesperrt, nicht reserviert, mit der richtigen Richtung (laut Zeitfenster; ohne Zeitfenster: beladen = entladen, leer = beladen), gekühlt, wenn das Fahrzeug Kühlware bringt, und bevorzugt das Tor seines Zeitfensters.
- Der Rangierfahrer übernimmt die Aufgabe (seine Zeit startet) und bestätigt, indem er Fahrzeug, Quelle und Ziel scannt.
- Fahrten ohne Aufgabe sind je nach Einstellung erlaubt oder nicht; protokolliert werden sie trotzdem.
- Ausnahmen:
  - Tor belegt, für ein anderes Fahrzeug reserviert oder gesperrt.
  - Tor mit anderer Richtung (Eingang oder Ausgang).
  - Gesperrtes oder wartendes Fahrzeug: kommt nicht ans Tor (zwischen Stellplätzen darf es umgesetzt werden).
  - Das Fahrzeug steht nicht dort, wo das System sagt: wird mit dem erfassten Standort abgewiesen; korrigiert wird mit `yard.correct_location` und Grund (nichts wird gelöscht).
  - Falsches Tor oder falscher Stellplatz: ohne Grund wird abgewiesen; mit Grund wird es als Ausnahme erfasst und das tatsächliche Ziel trotzdem geprüft.
  - Aufgabe von einer anderen Person übernommen.
  - Tor sperren, während Fahrten unterwegs sind: Sie werden mit Grund storniert.

### 5. Plomben
- Prüfen (gelesene mit erfasster vergleichen; stimmt sie nicht, wird gesperrt), beim Abschluss der Beladung eine neue Plombe anbringen, beim Entladen entfernen, gebrochene Plombe melden (sperrt).
- Ausnahmen: andere Plombe, gebrochen, fehlt bei beladener Ausfahrt.

### 6. Ausfahrt an der Pforte (Check-out)
- Leer: fährt ohne Plombe aus.
- Beladen: nur mit abgeschlossener Beladung, erfasster Plombe und gelesener Plombe gleich der erfassten.
- Beladen mit derselben Ware, mit der es kam (Abweisung oder Rücksendung ohne Entladen): verlangt einen Grund.
- Das Zeitfenster muss abgeschlossen sein oder wird bei der Ausfahrt abgeschlossen, wenn die Einstellung es erlaubt.
- Offene Aufgaben des Fahrzeugs werden bei der Ausfahrt storniert; Stellplatz oder Tor werden frei.
- Ausnahmen: gesperrt, ohne Plombe, andere Plombe, Beladung offen, Zeitfenster aktiv.

### 7. Zeiten und Warnungen
- Verweildauer (Dwell): von der Ankunft bis jetzt oder bis zur Ausfahrt.
- Standzeit: freie Zeit des Spediteurs (allgemein oder pro Spediteur); läuft ab der Ankunft oder ab der Uhrzeit des Zeitfensters, wenn das Fahrzeug früher kam.
- Warnungen: lange Verweildauer, laufende Standzeit, Zeitfenster ohne Ankunft, gesperrte, wartende, ohne Stellplatz, falsches Fahrzeug am Tor, Fahrzeug an einem anderen Tor als dem seines Zeitfensters, Zeitfenster beendet mit Fahrzeug am Tor, gesperrtes Tor mit Fahrzeug.
- No-Shows gesammelt markieren (`yard.mark_no_shows`), zum Ausführen am Schichtende oder als geplanter Job.

## Einstellungen (mehrstufig: Organisation → Lager)

| Einstellung | Standard | Wofür |
|---|---|---|
| `yard.appointment_early_minutes` | 60 | Toleranz für zu frühe Ankunft |
| `yard.appointment_late_minutes` | 30 | Toleranz für späte Ankunft und Schwelle für No-Show |
| `yard.off_window_action` | wait | Außerhalb des Zeitfensters oder anderer Tag: allow / wait / reject |
| `yard.walk_in_action` | wait | Ohne Zeitfenster: allow / wait / reject |
| `yard.require_seal_when_loaded` | true | Beladen ohne Plombe wird gesperrt |
| `yard.allow_unplanned_moves` | true | Fahrten ohne Aufgabe |
| `yard.close_appointment_on_checkout` | false | Die Ausfahrt schließt das Zeitfenster ab oder verlangt es abgeschlossen |
| `yard.dwell_alert_hours` | 48 | Warnung bei langer Verweildauer |
| `yard.detention_free_hours` | 2 | Freie Zeit vor der Standzeit |
| `yard.detention_free_hours_by_carrier` | {} | Freie Zeit pro Spediteurcode |

## Verbindung zur Lkw-Beladung

Das Beladungsmodul (ein anderer Block) hängt nicht von diesem ab und umgekehrt auch nicht. Der Vertrag läuft über die Anhängernummer und Text:

- `yard.load_update { warehouseCode, number, carrierCode?, loadReference, status: loading | closed | none }`.
- Beim Abschluss (`closed`) gilt das Fahrzeug als beladen; die Ausfahrt verlangt eine erfasste Plombe, und die gelesene muss übereinstimmen.
- Solange `loading` gilt, wird die Ausfahrt wegen offener Beladung abgewiesen.

Bei der Integration sollte der Abschluss der Beladung `ctx.call('yard.load_update', ...)` innerhalb seiner Transaktion aufrufen.

## Öffentliche Quellen

1. Oracle E-Business Suite, Yard Management (Begriffe: Bereiche, Spots, Fahrzeug über SCAC + Nummer, Gate-in/-out, Moves, Plomben, Standzeit, Ausnahmen): https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm
2. Infor Yard Management, Gate Management (an der Pforte erfasste Daten, Zielzuweisung, gesteuerte Aufgabe für den Fahrer): https://docs.infor.com/yms/2021.x/en-us/ymsug/bci1586444674849.html
3. Inbound Logistics, „YMS Update: Turning Yards Into Strategic Ground“ (Transparenz, Verweildauer, Standzeit, Torplanung, Aufgaben des Jockeys): https://www.inboundlogistics.com/articles/yms-update-turning-yards-into-strategic-ground/
4. FarEye, „What is detention time in trucking“ (typische freie Zeit von 1 bis 2 Stunden, Ursachen): https://fareye.com/resources/blogs/what-is-detention-trucking-time
5. DHL, „Demurrage, detention and storage charges“ (Unterschied zwischen Demurrage und Detention sowie freie Zeit bei Containern): https://www.dhl.com/gb-en/home/global-forwarding/freight-forwarding-education-center/demurrage-detention-and-storage-charges.html

Sie dienten nur dazu, die Prozesse zu verstehen. Design, Namen und Code sind eigene Arbeit.

## Lückenmatrix

Basis: Commit `4703d90` (Ausgangspunkt des Branches `bloque-patio`), in dem `yard.ts` nur `dock.schedule`, `dock.update`, `view.dock_schedule` und Cross-Docking hatte.

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Hofbereiche (Einfahrt, Ausfahrt, Abstellplatz, Leerfahrzeuge, Waschplatz) | fehlt | erfüllt | `yard.area_create`; Test „crea áreas, cajones y puertas…“ |
| Stellplätze mit Code, gekühlt | fehlt | erfüllt | `yard.slot_create`; derselbe Test |
| Stellplatzcode kollidiert mit Lagerplatz / doppelt | fehlt | erfüllt | derselbe Test (`Ya hay ubicaciones`, `repetidos`) |
| Belegten / reservierten Stellplatz archivieren | fehlt | erfüllt | `yard.slot_archive`; Test „un cajón con equipo no se archiva“ |
| Tore mit Richtung und gekühlt | teilweise (Tor = Lagerplatz) | erfüllt | `yard.door_set`; Konfigurationstest |
| Tor gesperrt / freigegeben | fehlt | erfüllt | `yard.door_block`, `yard.door_unblock`; Tests „bloquear una puerta…“ |
| Sperre storniert laufende Fahrten | fehlt | erfüllt | Test „bloquear una puerta cancela lo que iba hacia ella“ |
| Zeitfenster mit erwartetem Fahrzeug und erwarteter Plombe | teilweise (ohne Erwartung) | erfüllt | `dock.schedule` + Migration 060 |
| Einfahrt mit Zeitfenster, Zeitfenster wird aktiv | teilweise (manuell mit dock.update) | erfüllt | `yard.check_in`; Test „con cita a tiempo“ |
| Fahrzeug ist schon im Hof | fehlt | erfüllt | eindeutiger Index + Test „el mismo equipo no entra dos veces“ |
| Gleiche Nummer, anderer Spediteur | fehlt | erfüllt | derselbe Test |
| Ohne Zeitfenster: erlauben / warten / abweisen | fehlt | erfüllt | Test „sin cita: según el ajuste…“ |
| Zeitfenster spät / früh / anderer Tag mit Toleranz | fehlt | erfüllt | Test „cita tarde, temprano o de otro día…“ |
| Zeitfenster storniert oder schon genutzt | fehlt | erfüllt | Test „una cita ya usada, cancelada…“ |
| Anderes Fahrzeug als im Zeitfenster | fehlt | erfüllt | Test „llega un equipo distinto al de la cita“ |
| Andere Plombe als erwartet / beladen ohne Plombe | fehlt | erfüllt | Test „sello distinto al esperado…“ |
| Gekühlt auf Stellplatz mit Strom | fehlt | erfüllt | Test „refrigerado prefiere cajón con corriente“ |
| Kein Stellplatz frei | fehlt | erfüllt (bleibt an der Pforte + Warnung `no_slot`) | `view.yard_alerts`; durch Code abgedeckt, ohne eigenen Test |
| Aufgabe für den Rangierfahrer mit vorgeschlagenem Tor und Reservierung | fehlt | erfüllt | `yard.move_request` auto; Test „sugiere la puerta de la cita…“ |
| Aufgabe übernehmen / Aufgabe einer anderen Person | fehlt | erfüllt | `yard.move_claim`; derselbe Test |
| Tor belegt / gesperrt / andere Richtung | fehlt | erfüllt | Test „puerta ocupada, bloqueada o de otra dirección“ |
| Gesperrte oder wartende Fahrzeuge kommen nicht ans Tor | fehlt | erfüllt | derselbe Test |
| Fahrzeug steht nicht, wo das System sagt + Korrektur | fehlt | erfüllt | Test „equipo que no está donde dice…“ |
| Falsches Tor (mit und ohne Grund) | fehlt | erfüllt | Test „puerta equivocada…“ |
| Fahrt ohne Aufgabe (erlaubt oder nicht) | fehlt | erfüllt | Test „movimiento sin tarea…“ |
| Falsches Fahrzeug am Tor eines aktiven Zeitfensters | fehlt | erfüllt | derselbe Test (Warnung `wrong_equipment_at_door`) |
| Fahrzeug an einem anderen Tor als dem seines Zeitfensters | fehlt | erfüllt | derselbe Test (Warnung `appointment_door_mismatch`) |
| Plomben: prüfen, anbringen, entfernen, gebrochen | fehlt | erfüllt (gebrochen ohne eigenen Test) | `yard.seal_record`; Ausfahrtstests |
| Wechsel beladen/leer | fehlt | erfüllt | `yard.set_load_state` |
| Verbindung zur Beladung über die Anhängernummer | fehlt | erfüllt (Vertrag über Text) | `yard.load_update`; Test „carga de salida…“ |
| Ausfahrt gesperrt | fehlt | erfüllt | Test „retenido no sale…“ |
| Ausfahrt beladen mit der mitgebrachten Ware | fehlt | erfüllt | derselbe Test |
| Ausfahrt mit aktivem Zeitfenster / automatischer Abschluss | fehlt | erfüllt | Ausfahrtstests |
| Ausfahrt mit offener Beladung / ohne Plombe / andere Plombe | fehlt | erfüllt | Test „carga de salida…“ |
| Zeitfenster beendet mit Fahrzeug am Tor | fehlt | erfüllt | Test „retenido no sale…“ (Warnung) |
| Verweildauer und Standzeit pro Spediteur | fehlt | erfüllt | `view.yard_equipment`; Test „estancia larga y detención…“ |
| No-Show: Warnung und Markierung | teilweise (manuell) | erfüllt | `yard.mark_no_shows`; Test „cita que no llegó…“ |
| Unveränderliches Hofprotokoll | fehlt | erfüllt | Test „la bitácora del patio no se puede borrar…“ |
| Trennung nach Organisation | n/a | erfüllt | Test „otra organización no ve el patio“ |
| Berechtigungen: Pforte vs. Schichtleitung vs. Lagerpersonal | fehlt | erfüllt | Test „un patiero no puede cambiar la configuración“ |
| Hofseite (Plan, Warnungen, Aktionen) | fehlt | erfüllt | `apps/web/src/pages/Patio.tsx`, Route `/patio`, E2E `pantallas.spec.ts` |
| RF-Seiten Pforte und Anhänger umsetzen | fehlt | erfüllt | `ui.ts` (`yard_check_in`, `yard_move`); Test „pantallas RF del patio“ |

## Offen (ehrlich gesagt)

- **Zugmaschine und Anhänger im Tandem / Drop-and-Hook**: Heute wird jede Einheit getrennt erfasst; es gibt keine Verknüpfung „diese Zugmaschine hat diesen Anhänger gebracht“ und keine an die Einfahrt gekoppelte Solo-Ausfahrt (Bobtail) der Zugmaschine.
- **Eingangsinspektion** (Checkliste für das Fahrzeug: Reifen, Ladeboden, Geruch, Temperatur des Reefers) mit Fotos: gibt es nicht; man kann nur mit Grund sperren.
- **Waschen**: Der Bereich existiert, aber es gibt weder eine Waschaufgabe noch einen Status „gewaschen/muss gewaschen werden“ für das Fahrzeug.
- **Standgeld abrechnen**: Es wird berechnet, erzeugt aber weder eine Position im 3PL-Abrechnungsmodul noch eine Rechnung an den Spediteur.
- **Grafischer Plan** mit Koordinaten: Die Seite ist eine Liste nach Bereich und Tor, wie gewünscht.
- **Hof, den sich mehrere Lager teilen**, und Umlagerungen zwischen Höfen.
- **Massenimport** von Bereichen, Stellplätzen und Toren: wurde weggelassen, um nicht mit der Ladereihenfolge der Migration zu kollidieren; heute werden sie per Befehl angelegt (der für Stellplätze nimmt eine Liste an).
- **Tore pro Zeitfenster mit Uhrzeit reservieren** (das Zeitfenster prüft Überschneidungen; der Torvorschlag berücksichtigt keine künftigen Zeitfenster dieses Tores, nur ob es jetzt frei ist).
- **Echte Integration mit dem Beladungsmodul**: Noch ruft der Abschluss der Beladung `yard.load_update` nicht auf.
- **Demodaten** für den Hof in `demo/seed.ts`.
