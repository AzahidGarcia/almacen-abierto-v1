# Berechtigungen und Standardrollen

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`DEFAULT_ROLES` in `apps/server/src/modules/security.ts` und im Befehlsregister) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

Eine Berechtigung ist der Name eines Befehls oder einer Abfrage (`inventory.move`, `view.inventory`). Eine Rolle ist eine Liste von Berechtigungen, die Platzhalter erlaubt: `*` (alles) und `modulo.*` (alles, was mit `modulo.` beginnt). Neben der Berechtigung hat jeder Benutzer einen Freigabebereich (welche Lager und welche Mandanten er bearbeiten darf).
Die Rollen unten sind die, die eine neue Organisation mitbringt; sie lassen sich unter Administration → Rollen kopieren und bearbeiten (siehe [Administrationshandbuch](../manuales/administracion/estandar.md)).

## Standardrollen

| Rolle | Name | Erlaubte Befehle | Erlaubte Abfragen | Berechtigungen (Muster) |
|---|---|---|---|---|
| `admin` | Administration | 310 von 310 | 158 von 158 | `*` |
| `supervisor` | Schichtleitung | 203 von 310 | 152 von 158 | `me.*` `view.*` `asn.*` `receipt.*` `putaway.*` `inventory.*` `movement.*` `lot.*` `count.*` `order.*` `wave.*` `pick.*` `pack.*` `shipment.*` `return.*` `task.*` `approval.decide` `dock.*` `crossdock.*` `load.*` `replenish.*` `import.*` `report.*` `integration.reprocess` `billing.run` `ai.ask` `ai.propose` `yard.*` `labor.*` `rma.*` `rtv.*` `kit.*` `vas.*` `disposal.*` `lpn.*` `pallet.*` `safety_exception.*` `custom_field.set_values` `device.view` `device.resolve` |
| `operator` | Lagerpersonal | 72 von 310 | 48 von 158 | `me.*` `view.inventory` `view.items` `view.locations` `view.tasks` `view.my_tasks` `view.receipts` `view.asns` `view.orders` `view.order` `view.label` `view.warehouses` `view.lookup` `view.packing_list` `receipt.receive_line` `receipt.open` `receipt.close` `putaway.confirm` `putaway.suggest` `inventory.move` `movement.correct` `pick.confirm` `pick.short` `pick.substitute` `pick.location_empty` `pick.damaged` `pick.from_alternate` `pick.undo` `pack.*` `count.submit` `replenish.confirm` `replenish.short` `task.claim` `task.release` `return.receive` `inventory.transfer_receipt_start` `inventory.transfer_receive` `load.start` `load.scan` `load.unload_container` `view.loads` `view.load` `view.load_documents` `labor.indirect_start` `labor.indirect_stop` `rma.receive_open` `rma.receive_line` `rma.receive_close` `rma.inspect` `view.rmas` `view.rma` `view.return_pending` `rtv.pick` `view.rtvs` `kit.stage` `kit.unstage` `kit.build` `kit.unbuild` `view.work_orders` `view.work_order` `vas.task_start` `vas.task_complete` `view.vas_tasks` `lpn.create` `lpn.nest` `lpn.unnest` `lpn.move` `lpn.build` `lpn.close` `lpn.reopen` `lpn.dismantle` `lpn.empty` `lpn.print` `view.lpn` `view.lpns` `view.lpn_label` `view.pallet_pattern` `view.station_weight` |
| `yard` | Hof (Pforte und Rangierfahrer) | 15 von 310 | 17 von 158 | `me.*` `view.yard` `view.yard_equipment` `view.yard_moves` `view.yard_alerts` `view.yard_history` `view.dock_schedule` `yard.check_in` `yard.check_out` `yard.move_claim` `yard.move_confirm` `yard.seal_record` `yard.correct_location` `labor.indirect_start` `labor.indirect_stop` |
| `auditor` | Audit (nur Lesezugriff) | 9 von 310 | 139 von 158 | `me.*` `view.*` `audit.verify` `report.*` `ai.ask` |
| `support` | Technischer Support | 8 von 310 | 14 von 158 | `me.*` `support.*` `view.audit` `view.warehouses` |
| `integration` | Integration (externe Systeme) | 6 von 310 | 5 von 158 | `order.create` `order.cancel` `asn.create` `asn.cancel` `item.create` `view.inventory` `view.orders` `view.order` `view.asns` `view.warehouses` |

## Alle Berechtigungen

Rollenspalten: `admin`, `supervisor`, `operator`, `yard`, `auditor`, `support`, `integration` („ja“ = die Standardrolle hat es).

### Eingänge: Zeitfenster, Annahme, Qualität und Einlagerung

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `asn.cancel` | Befehl | Bricht ein erwartetes Dokument ab, dessen Annahme noch nicht begonnen hat. | ja | ja |  |  |  |  | ja |
| `asn.close_short` | Befehl | Schließt ein Dokument ab, auch wenn Ware fehlt (der Lieferant schickt sie nicht mehr). Erfasst jede Fehlmenge und meldet sie per Ereignis. | ja | ja |  |  |  |  |  |
| `asn.create` | Befehl | Erfasst, was angenommen werden soll: Lieferavis (ASN) des Lieferanten oder Bestellung beim Lieferanten ohne ASN (docKind purchase_order). | ja | ja |  |  |  |  | ja |
| `asn.expect_transfer` | Befehl | Erfasst eine Umlagerung aus einem anderen Lager, um sie hier anzunehmen. Wird beim Versand vom Umlagerungsprozess aufgerufen. | ja | ja |  |  |  |  |  |
| `crossdock.direct` | Befehl | Bringt das Angenommene direkt in die Bereitstellung für einen Auftrag: Es ist dann zugeteilt und kommissioniert, bereit zum Packen oder Versenden. (deckt ab: `crossdock.direct`, `view.crossdock_opportunities`) | ja | ja |  |  |  |  |  |
| `putaway.confirm` | Befehl | Bestätigt die Einlagerung durch Scannen des Ziel-Lagerplatzes. Ist es nicht der vorgeschlagene, wird ein Grund verlangt und geprüft, ob er passt. (deckt ab: `putaway.confirm`, `putaway.confirm_lpn`, `putaway.pause`, `putaway.report_full`) | ja | ja | ja |  |  |  |  |
| `receipt.close` | Befehl | Schließt die Annahme ab und meldet Differenzen gegenüber dem Dokument. Ist alles angekommen, wird das Dokument geschlossen; fehlt etwas, bleibt es offen für eine weitere Lieferung oder um es mit Fehlmenge abzuschließen (asn.close_short). | ja | ja | ja |  |  |  |  |
| `receipt.inspection_decide` | Befehl | Prüfentscheid der Qualität über Gesperrtes: freigegeben, abgelehnt oder teilweise. Abgelehntes geht auf beschädigt oder in die Rücksendung an den Lieferanten. | ja | ja |  |  |  |  |  |
| `receipt.open` | Befehl | Öffnet einen Wareneingang an einem Tor: gegen Lieferavis, Bestellung, Umlagerung oder blind. Prüft das Zeitfenster (zu spät, zu früh, ohne Zeitfenster). | ja | ja | ja |  |  |  |  |
| `receipt.receive_line` | Befehl | Korrigiert eine falsch angenommene Position (Menge, Artikel, Charge, MHD, Seriennummer): macht das Angenommene rückgängig und nimmt, falls angegeben, das Richtige an. Gilt als menschlicher Fehler und steht im Audit-Log; nichts wird gelöscht. (deckt ab: `receipt.correct_line`, `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse`) | ja | ja | ja |  |  |  |  |
| `receipt.release_putaway` | Befehl | Die Schichtleitung prüft die Vorschau der Einlagerung, ändert bei Bedarf Ziele und gibt sie zur Bearbeitung frei. | ja | ja |  |  |  |  |  |
| `receipt.resolve_discrepancy` | Befehl | Markiert eine Wareneingangsabweichung als erledigt, mit dem, was getan wurde (Reklamation beim Lieferanten, Neuetikettierung usw.). | ja | ja |  |  |  |  |  |
| `receipt.resolve_unknown` | Befehl | Schließt die Klärung eines unbekannten Artikels ab: identifiziert ihn (schon angelegt) und schickt ihn zur Einlagerung oder sendet ihn an den Lieferanten zurück. | ja | ja |  |  |  |  |  |
| `receipt.return_to_vendor` | Befehl | Bringt das von der Qualität Abgelehnte aus dem Lager, um es an den Lieferanten zurückzuschicken. | ja | ja |  |  |  |  |  |
| `receipt.void` | Befehl | Storniert einen irrtümlich erfassten Wareneingang: macht das Angenommene rückgängig (wenn es noch am Tor steht) und bricht seine Einlagerungen ab. Braucht eine Freigabe. | ja | ja |  |  |  |  |  |

### Bestand: Bewegungen, Chargen, Sperren, Zählungen und Nachschub

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `count.apply_variances` | Befehl | Übernimmt geprüfte Differenzen eines Plans als Zählkorrekturen (alle oder die angegebenen). Verlangt eine Freigabe nach Menge oder Wert; über Stufe 2 gibt jemand mit der Berechtigung approval.high_value frei. | ja | ja |  |  |  |  |  |
| `count.physical_start` | Befehl | Startet eine Stichtagsinventur des ganzen Lagers oder einiger Zonen: legt eine Aufgabe pro Lagerplatz an (auch leere) und FRIERT diese Lagerplätze EIN: Niemand kann dort Bestand bewegen, bis die Inventur abgeschlossen ist. | ja | ja |  |  |  |  |  |
| `count.plan_cancel` | Befehl | Bricht einen Zählplan ab: bricht seine offenen Aufgaben ab, verwirft nicht übernommene Differenzen und hebt das Einfrieren auf. Schon Übernommenes bleibt. | ja | ja |  |  |  |  |  |
| `count.plan_close` | Befehl | Schließt einen Zählplan ab (und hebt das Einfrieren auf, falls es eine Stichtagsinventur war). Es dürfen keine offenen Differenzen mehr zur Entscheidung stehen; nicht gezählte Lagerplätze werden nur abgebrochen, wenn du es bestätigst, und erscheinen im Bericht. | ja | ja |  |  |  |  |  |
| `count.plan_create` | Befehl | Legt einen Plan für die permanente Inventur an (nach Lagerplätzen, Zone, Artikeln oder ABC-Klasse) und eine Aufgabe pro zu zählendem Lagerplatz. | ja | ja |  |  |  |  |  |
| `count.program_generate` | Befehl | Erzeugt die Tageszählungen der aktiven Programme des Lagers: die Artikel, deren Zähldatum laut ihrer ABC-Klasse erreicht ist. Wurde der Tag schon erzeugt, wird nichts doppelt angelegt. | ja | ja |  |  |  |  |  |
| `count.program_set` | Befehl | Legt das ABC-Programm der permanenten Inventur eines Lagers fest: alle wie viele Tage jede Klasse gezählt wird und wie viele Lagerplätze pro Tag höchstens. | ja | ja |  |  |  |  |  |
| `count.reject_variances` | Befehl | Lehnt Differenzen ab (das System bleibt, wie es ist), zum Beispiel weil die Ware woanders gefunden wurde. Optional wird eine weitere Zählung dieser Lagerplätze angefordert. | ja | ja |  |  |  |  |  |
| `count.scan_triggers` | Befehl | Sucht Ereignisse der letzten Stunden, die eine Zählung verlangen: Lagerplätze, die beim Kommissionieren leer wurden oder auf null stehen, Kommissionierplätze unter ihrem Minimum und einzelne Zählungen wegen Fehlmengen beim Kommissionieren. Gedacht, um stündlich zu laufen. | ja | ja |  |  |  |  |  |
| `count.submit` | Befehl | Erfasst das auf einem Lagerplatz Gezählte. Übersteigt die Differenz die Toleranz (Einheiten oder Wert), wird eine Nachzählung durch eine andere Person angefordert. Bei Zählung mit sichtbarer Menge gibt sie den Systembestand zurück. (deckt ab: `count.submit`, `view.count_task`) | ja | ja | ja |  |  |  |  |
| `count.trigger` | Befehl | Fordert die Zählung eines Lagerplatzes bei einem Ereignis an (leer beim Kommissionieren, Saldo null, unter Mindestbestand, Differenz beim Kommissionieren oder auf Anforderung). Läuft dort schon eine Zählung, wird keine doppelt angelegt. | ja | ja |  |  |  |  |  |
| `inventory.adjust` | Befehl | Korrigiert den Bestand wegen einer echten physischen Differenz (Schwund, Schaden, Fund). Der Grund kann aus dem Katalog kommen (der seine Kategorie angibt und ob er eine Freigabe braucht). Für Erfassungsfehler nutze movement.correct. | ja | ja |  |  |  |  |  |
| `inventory.change_status` | Befehl | Ändert den Bestandsstatus an Ort und Stelle (verfügbar, Quarantäne, beschädigt, gesperrt, in Prüfung) mit Grund. Zurück auf verfügbar setzt eine andere Person als die, die gesperrt hat. | ja | ja |  |  |  |  |  |
| `inventory.consolidation_task` | Befehl | Legt eine Umlagerungsaufgabe zum Zusammenlegen an (wird am RF-Gerät wie Nachschub/Umlagerung durch Scannen des Ziels bestätigt). | ja | ja |  |  |  |  |  |
| `inventory.hold_place` | Befehl | Sperrt Bestand nach Charge, Artikel, Mandant oder Lagerplatz (Qualität, behördlicher Rückruf, Streit mit dem Kunden). Gesperrtes wird weder Aufträgen zugeteilt noch für Nachschub genutzt, auch nicht, was später ankommt. | ja | ja |  |  |  |  |  |
| `inventory.hold_release` | Befehl | Hebt eine Sperre auf. Aufheben muss eine andere Person als die, die sie gesetzt hat; im Audit-Log steht, wer und warum. | ja | ja |  |  |  |  |  |
| `inventory.load` | Befehl | Lädt den Anfangsbestand einer Migration (nur innerhalb eines Importstapels). | ja | ja |  |  |  |  |  |
| `inventory.location_lock` | Befehl | Sperrt Lagerplätze für Zugänge, Abgänge oder beides oder friert sie ein, mit Grund (beschädigt, Zählung, Wartung …). | ja | ja |  |  |  |  |  |
| `inventory.location_unlock` | Befehl | Hebt Sperren von Lagerplätzen auf und hält fest, warum. Gibst du einen Grund an, werden nur die mit diesem Grund aufgehoben. | ja | ja |  |  |  |  |  |
| `inventory.lot_update` | Befehl | Korrigiert Eigenschaften einer Charge (falsch erfasstes MHD oder Herstelldatum). Vorher und nachher stehen im Audit-Log. | ja | ja |  |  |  |  |  |
| `inventory.lpn_merge` | Befehl | Führt zwei LPN oder Paletten zusammen: Der ganze Inhalt der ersten geht in die zweite (auf dem Lagerplatz der zweiten), und das Etikett der ersten wird ungültig. Enthält die erste Kartons (Unter-LPN), gehen sie in die zweite; dafür müssen beide auf demselben Lagerplatz sein. | ja | ja |  |  |  |  |  |
| `inventory.lpn_relabel` | Befehl | Ändert das Etikett (Code) einer LPN oder Palette, zum Beispiel wenn das Etikett beschädigt ist. Der Inhalt bewegt sich nicht. Nutzt das Lager SSCC, muss das neue Etikett eine gültige SSCC sein; ein schon benutztes Etikett wird nicht wiederverwendet. | ja | ja |  |  |  |  |  |
| `inventory.lpn_split` | Befehl | Teilt eine LPN: bringt eine Menge eines Artikels in eine andere LPN (neu oder bestehend). Ohne Quell-LPN baut es aus losem Bestand eines Lagerplatzes eine LPN auf (palettieren). Eine abgeschlossene LPN wird nicht geteilt: Öffne sie zuerst wieder. | ja | ja |  |  |  |  |  |
| `inventory.move` | Befehl | Lagert Bestand innerhalb desselben Lagers von einem Lagerplatz auf einen anderen um. | ja | ja | ja |  |  |  |  |
| `inventory.owner_change` | Befehl | Überträgt Bestand von einem Kunden auf einen anderen (zum Beispiel ein Verkauf zwischen Kunden eines 3PL), ohne ihn physisch zu bewegen. Verlangt immer die Freigabe durch eine andere Person. | ja | ja |  |  |  |  |  |
| `inventory.publish_snapshot` | Befehl | Veröffentlicht den verfügbaren Bestand pro Artikel (Ereignis inventory.snapshot; in X12 als 846). | ja | ja |  |  |  |  |  |
| `inventory.reason_set` | Befehl | Legt einen Korrekturgrund an oder ändert ihn: seine Kategorie (Schwund, Schaden, Fund, menschlicher Fehler), Richtung und ob er eine Freigabe braucht. Ohne Lager gilt er für die ganze Organisation; mit Lager ersetzt er ihn nur dort. | ja | ja |  |  |  |  |  |
| `inventory.transfer_cancel` | Befehl | Bricht eine Umlagerung ab, die noch nicht versendet wurde. | ja | ja |  |  |  |  |  |
| `inventory.transfer_close` | Befehl | Schließt eine Umlagerung ab. Was noch unterwegs ist, wird erklärt: unterwegs verloren (als Schwund gebucht) oder an die Quelle zurückgegangen. Eine große Fehlmenge braucht eine Freigabe. Übermengen und Schäden stehen in der Zusammenfassung. | ja | ja |  |  |  |  |  |
| `inventory.transfer_create` | Befehl | Legt einen Umlagerungsauftrag zwischen zwei Lagern der Organisation an. | ja | ja |  |  |  |  |  |
| `inventory.transfer_receipt_start` | Befehl | Beginnt die Annahme einer Umlagerung im Ziellager (RF-Seite: Scanne die Nummer der Umlagerung). | ja | ja | ja |  |  |  |  |
| `inventory.transfer_receive` | Befehl | Nimmt am Ziel gegen die Umlagerung an: Was ankommt, verlässt den Transit und kommt auf den angegebenen Lagerplatz, in gutem oder beschädigtem Zustand. Kommt mehr als verschickt, wird der Überschuss als Übermenge (Fund) gebucht und beim Abschließen erklärt. | ja | ja | ja |  |  |  |  |
| `inventory.transfer_ship` | Befehl | Versendet Positionen einer Umlagerung: Der Bestand verlässt seinen Lagerplatz an der Quelle und ist mit der Nummer der Umlagerung unterwegs. | ja | ja |  |  |  |  |  |
| `lot.hold` | Befehl | Sperrt eine Charge (zum Beispiel bei einem behördlichen Rückruf): Sie wird Aufträgen nicht mehr zugeteilt. Das ist eine Sperre vom Typ Charge. | ja | ja |  |  |  |  |  |
| `lot.release` | Befehl | Gibt eine gesperrte Charge frei (alle ihre aktiven Sperren). Freigeben muss eine andere Person als die, die gesperrt hat. | ja | ja |  |  |  |  |  |
| `lpn.build` | Befehl | Baut eine Palette (oder einen Karton) aus losem Bestand eines Lagerplatzes auf: legt die LPN an oder nimmt eine leere, packt die Menge hinein und prüft das TI×HI-Muster des Artikels, die Höhe und das Gewicht gegen die Grenzen. Die Menge gilt in der gescannten Einheit (scannst du den Karton, sind es Kartons). | ja | ja | ja |  |  |  |  |
| `lpn.close` | Befehl | Schließt eine LPN ab (foliert sie): Es kommt nichts mehr hinein oder heraus, aber sie wird als Ganzes bewegt. Bei Paletten prüft es die Höhe (gemessen oder aus den Lagen berechnet) und das Gewicht (von der Waage oder berechnet) gegen die Palettenart und die Grenzen des Lagers, das TI×HI-Muster und die Stapelung; bei Kartons Gewicht und Volumen. Je nach pallet.limit_check wird blockiert oder nur gewarnt. | ja | ja | ja |  |  |  |  |
| `lpn.create` | Befehl | Legt eine leere LPN (Palette, Karton, Box, Gitterbox oder Container) auf einem Lagerplatz an, mit dem gescannten Etikett oder einem neuen (SSCC, wenn das Lager sie nutzt). Optional steckt es sie in eine andere LPN (einen Karton auf seine Palette). | ja | ja | ja |  |  |  |  |
| `lpn.dismantle` | Befehl | Löst eine LPN auf: Was darin steckt (Kartons oder Unter-LPN), wird zu eigenständigen LPN, ihr eigener Bestand liegt lose auf demselben Lagerplatz, und das Etikett wird storniert. Mit einem für einen Auftrag reservierten Teil wird nicht aufgelöst. | ja | ja | ja |  |  |  |  |
| `lpn.empty` | Befehl | Leert eine LPN: Ihr Bestand liegt dann lose (auf demselben oder einem anderen Lagerplatz), und der Behälter ist leer zur Wiederverwendung (ein Behälter oder eine Gitterbox), oder sein Etikett wird ungültig. Enthält er andere LPN, löse ihn zuerst auf. | ja | ja | ja |  |  |  |  |
| `lpn.epc_set` | Befehl | Schreibt den EPC (RFID-Etikett) einer LPN, um ganze Paletten und Kartons bei einer RFID-Lesung zu erkennen. Leerer EPC = entfernen. | ja | ja |  |  |  |  |  |
| `lpn.move` | Befehl | Lagert eine ganze LPN mit allem, was darin ist, um: Ein Scan bewegt den ganzen Baum, und für jeden Saldo entsteht eine Bestandsbewegung, damit das Journal stimmt. Sie wird nicht bewegt, wenn ein Teil davon für einen Auftrag reserviert ist. Steckt sie in einer anderen, wird die äußere bewegt (oder es wird angezeigt, dass sie herausgenommen werden muss). | ja | ja | ja |  |  |  |  |
| `lpn.nest` | Befehl | Steckt eine LPN in eine andere (einen Karton auf seine Palette, eine Palette in einen Container). Prüft Zirkelbezüge, Größen, Lagerplatz, Status und Mischungen. | ja | ja | ja |  |  |  |  |
| `lpn.print` | Befehl | Druckt das Etikett einer LPN (Barcode; GS1-128 mit der SSCC, falls zutreffend) auf einem registrierten Drucker. | ja | ja | ja |  |  |  |  |
| `lpn.reopen` | Befehl | Öffnet eine abgeschlossene LPN wieder, um ihren Inhalt zu korrigieren. Eine versendete oder stornierte LPN wird nicht wieder geöffnet. | ja | ja | ja |  |  |  |  |
| `lpn.unnest` | Befehl | Nimmt eine LPN aus der, die sie enthält (der Karton kommt von der Palette). Sie bleibt lose auf demselben Lagerplatz. Die äußere darf nicht abgeschlossen sein. | ja | ja | ja |  |  |  |  |
| `movement.correct` | Befehl | Korrigiert einen Erfassungsfehler: macht die ursprüngliche Bewegung rückgängig und bucht, falls angegeben, die richtige. Wird als menschlicher Fehler gemeldet, nicht als Fehlmenge. Außerhalb des Korrekturfensters oder über dem Schwellenwert braucht es eine Freigabe. | ja | ja | ja |  |  |  |  |
| `replenish.confirm` | Befehl | Bestätigt eine Nachschubaufgabe (oder Umlagerungsaufgabe) durch Scannen des Ziels. | ja | ja | ja |  |  |  |  |
| `replenish.generate` | Befehl | Prüft die Kommissionierplätze unter ihrem Mindestbestand und legt Nachschubaufgaben aus der Lagerung an. Leere kommen als dringend. Meldet die, für die es keine Nachschubquelle gibt. | ja | ja |  |  |  |  |  |
| `replenish.rule_set` | Befehl | Legt Minimum, Maximum und (optional) Menge pro Karton eines Artikels auf einem Kommissionierplatz fest. | ja | ja |  |  |  |  |  |
| `replenish.short` | Befehl | Meldet, dass die Nachschubquelle nicht das Erwartete hat: bewegt, was da ist, schließt die Aufgabe, fordert eine Zählung der Quelle an und sucht eine andere Quelle für den Rest. | ja | ja | ja |  |  |  |  |
| `replenish.urgent` | Befehl | Dringender Nachschub für einen Kommissionierplatz (zum Beispiel, weil er beim Kommissionieren leer wurde): füllt bis zum Maximum auf, auch wenn der Mindestbestand nicht unterschritten ist, und die Aufgabe bekommt hohe Priorität. | ja | ja |  |  |  |  |  |

### Aufgaben in der Lagerhalle

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `task.assign` | Befehl | Teilt eine Aufgabe einer Person zu. | ja | ja |  |  |  |  |  |
| `task.cancel` | Befehl | Bricht eine offene Aufgabe ab (bewegt keinen Bestand). | ja | ja |  |  |  |  |  |
| `task.claim` | Befehl | Du übernimmst eine Aufgabe: Sie wird dir zugewiesen. (deckt ab: `task.claim`, `task.next`) | ja | ja | ja |  |  |  |  |
| `task.release` | Befehl | Du gibst eine Aufgabe ab, damit jemand anderes sie übernimmt. | ja | ja | ja |  |  |  |  |

### Warenausgang: Aufträge, Wellen, Kommissionierung, Packen und Versand

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `label.print` | Befehl | Druckt das Etikett eines Kartons auf einem registrierten Drucker. | ja |  |  |  |  |  |  |
| `order.allocate` | Befehl | Reserviert Bestand für einen Auftrag nach der eingestellten Strategie. | ja | ja |  |  |  |  |  |
| `order.cancel` | Befehl | Bricht einen nicht versendeten Auftrag ab: gibt Reservierungen und Aufgaben frei; schon Kommissioniertes kommt mit Wiedereinlagerungsaufgaben an seinen Lagerplatz zurück. | ja | ja |  |  |  |  | ja |
| `order.create` | Befehl | Verbrauchsfolge und Mindestrestlaufzeit, die ein Kunde verlangt: eigene Strategie (FIFO, FEFO, LIFO, FMFO, LOT), Mindesttage an Restlaufzeit und minimaler Prozentsatz an Restlaufzeit (zum Beispiel 75 = das Produkt muss mit 3/4 seiner Laufzeit ankommen). Leer = es gilt die Einstellung. (deckt ab: `customer.rotation_set`, `order.create`) | ja | ja |  |  |  |  | ja |
| `order.customer_policy_set` | Befehl | Legt fest, was ein Kunde akzeptiert: Prozentsatz der Überkommissionierung, Entscheidung bei Fehlmenge und ob er Ersatzartikel akzeptiert. Leer = die allgemeine Einstellung gilt. | ja | ja |  |  |  |  |  |
| `order.release` | Befehl | Laufende Freigabe ohne Welle: nimmt die offenen Aufträge nach Priorität, teilt Bestand zu und legt sofort ihre Kommissionieraufgaben an. | ja | ja |  |  |  |  |  |
| `order.resolve_shortage` | Befehl | Bearbeitet die Positionen eines Auftrags, für die der Bestand nicht reichte: versucht erneut zuzuteilen und wendet auf den Rest die Entscheidung an (teilweise versenden, Rückstand oder Position stornieren). | ja | ja |  |  |  |  |  |
| `order.substitute_set` | Befehl | Erfasst (oder archiviert) einen zulässigen Ersatzartikel für einen Artikel, optional nur für einen Kunden. | ja | ja |  |  |  |  |  |
| `pack.add` | Befehl | Legt das Gescannte in den Karton; prüft, ob es zum Auftrag gehört und schon kommissioniert ist. Beim stückweisen Packen ist jeder Scan ein Stück. | ja | ja | ja |  |  |  |  |
| `pack.close` | Befehl | Schließt den Karton. Wird das Gewicht erfasst, wird es mit dem erwarteten (Artikel + Karton) innerhalb der konfigurierten Toleranz verglichen. | ja | ja | ja |  |  |  |  |
| `pack.finish` | Befehl | Schließt das Packen eines Auftrags mit Blindprüfung ab: Alles Kommissionierte muss in abgeschlossenen Kartons gescannt sein. Fehlt etwas oder ist etwas zu viel, wird gesagt, was. | ja | ja | ja |  |  |  |  |
| `pack.move` | Befehl | Umpacken: legt Stücke von einem Karton in einen anderen desselben Auftrags (beide offen). | ja | ja | ja |  |  |  |  |
| `pack.nest` | Befehl | Stellt einen Karton auf eine offene Palette (oder lässt ihn lose, wenn keine Palette angegeben ist). Prüft, was auf der Palette zusammen darf (Auftrag, Kunde und Stopp), in welche Lage er kommt, ob das Untere die Stapellast trägt und ob Schweres unten liegt. | ja | ja | ja |  |  |  |  |
| `pack.open` | Befehl | Öffnet einen Karton oder eine Palette, um einen Auftrag zu packen. Ein Karton kann auf einer Palette desselben Auftrags liegen. | ja | ja | ja |  |  |  |  |
| `pack.remove` | Befehl | Nimmt Stücke aus einem offenen Karton (teilweises Auspacken). Die vorherige Position bleibt im Verlauf als storniert. | ja | ja | ja |  |  |  |  |
| `pack.reopen` | Befehl | Öffnet einen abgeschlossenen Karton oder eine abgeschlossene Palette wieder (zum Beispiel, um den Inhalt zu korrigieren). Ein versendeter Karton wird nicht wieder geöffnet. | ja | ja | ja |  |  |  |  |
| `pack.suggest` | Befehl | Schlägt vor, in welche Kartons aus dem Katalog das Kommissionierte eines Auftrags gepackt wird: nach Volumen, Maßen und Gewicht, ohne Temperaturen oder unverträgliche Gefahrklassen zu mischen, mit dem, was allein im eigenen Karton geht, und der Packreihenfolge (Schweres unten, Zerbrechliches oben). Ändert nichts. | ja | ja | ja |  |  |  |  |
| `pack.unpack` | Befehl | Packt einen ganzen Karton aus (offen oder geschlossen): Sein Inhalt gilt wieder als kommissioniert, aber nicht gepackt, und der Karton wird storniert. | ja | ja | ja |  |  |  |  |
| `pick.confirm` | Befehl | Bestätigt das Kommissionierte durch Scannen von Lagerplatz und Artikel; bringt es in die Bereitstellungszone. Akzeptiert eine andere Charge, wenn sie die Strategie erfüllt, und Überkommissionierung innerhalb der Toleranz. | ja | ja | ja |  |  |  |  |
| `pick.damaged` | Befehl | Beschädigter Artikel am Lagerplatz: setzt ihn auf beschädigt (am selben Platz, damit die Qualität entscheidet), gibt diesen Teil frei und teilt ihn aus anderem Bestand neu zu. | ja | ja | ja |  |  |  |  |
| `pick.from_alternate` | Befehl | Kommissioniert von einem anderen als dem zugeteilten Lagerplatz (mit Begründung): verlegt die Reservierung auf diesen Lagerplatz und bestätigt die Kommissionierung. | ja | ja | ja |  |  |  |  |
| `pick.location_empty` | Befehl | Die kommissionierende Person kommt an, und der Lagerplatz ist leer: legt eine Zählung des Lagerplatzes an, teilt diese Aufgabe und die anderen, die dorthin zeigten, von einem anderen Lagerplatz neu zu und wendet, wenn nichts mehr da ist, die Entscheidung bei Fehlmenge an. | ja | ja | ja |  |  |  |  |
| `pick.rotation_override` | Befehl | Teilt einer Auftragsposition eine Charge außerhalb der Verbrauchsfolge zu (zum Beispiel akzeptiert der Kunde eine kürzere Charge, oder eine Charge mit Verpackungsschaden muss raus). Verlangt einen Grund und die Berechtigung pick.rotation_override; wird protokolliert. Übergeht weder Sperren noch die Mindestrestlaufzeit. | ja | ja |  |  |  |  |  |
| `pick.short` | Befehl | Meldet eine Fehlmenge bei der Kommissionierung: nimmt, was da ist, gibt den Rest frei, fordert eine Zählung des Lagerplatzes an, sucht einen anderen Lagerplatz und wendet, wenn es keinen mehr gibt, die Entscheidung bei Fehlmenge an. | ja | ja | ja |  |  |  |  |
| `pick.substitute` | Befehl | Kommissioniert einen erfassten Ersatzartikel, wenn das Original fehlt, sofern Mandant und Kunde es erlauben. Das Original gilt in der Position als gedeckt, und der Ersatzartikel kommt in eine neue, verknüpfte Position. | ja | ja | ja |  |  |  |  |
| `pick.undo` | Befehl | Macht eine Entnahme rückgängig (Fehler der kommissionierenden Person): bringt die Menge aus der Bereitstellung mit einer auditierten Gegenbewegung an ihren Lagerplatz zurück, und die Aufgabe ist wieder offen. | ja | ja | ja |  |  |  |  |
| `printer.register` | Befehl | Erfasst einen Etikettendrucker im Netzwerk (ZPL, Port 9100). | ja |  |  |  |  |  |  |
| `shipment.ship` | Befehl | Versendet kommissionierte Aufträge: bucht den Bestand aus dem Lager aus und meldet es per Ereignis (zum Beispiel EDI 945). | ja | ja |  |  |  |  |  |
| `wave.cancel` | Befehl | Bricht eine Welle ab oder löst sie auf: gibt Reservierungen frei, bricht ihre offenen Aufgaben ab, bringt schon Kommissioniertes mit Wiedereinlagerungsaufgaben zurück und gibt die Aufträge für eine andere Welle frei. | ja | ja |  |  |  |  |  |
| `wave.plan` | Befehl | Fasst offene Aufträge nach Kriterien oder einer Wellenvorlage zu einer Welle zusammen. Um vorher zu sehen, was herauskäme, nutze wave.preview. | ja | ja |  |  |  |  |  |
| `wave.preview` | Befehl | Vorschau einer Welle vor der Freigabe: Aufträge, Positionen, Einheiten, erwartete Fehlmengen und Aufgaben pro Zone. Simuliert Planung und Freigabe und macht alles rückgängig; ändert nichts. | ja | ja |  |  |  |  |  |
| `wave.release` | Befehl | Gibt eine Welle frei: teilt Bestand zu und legt die Kommissionieraufgaben in Laufwegreihenfolge an. Verlangt die Welle vorherigen Nachschub, werden zuerst die Nachschubaufgaben angelegt, und es wird gewartet, bis sie erledigt sind. | ja | ja |  |  |  |  |  |
| `wave.template_set` | Befehl | Legt eine Wellenvorlage an oder aktualisiert sie: gespeicherte Kriterien (Mandant, Kunde, Spediteur, Priorität, Tage, Annahmeschluss), Methode und Bereitstellungsplatz. | ja | ja |  |  |  |  |  |

### Lkw-Beladung

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `load.assign` | Befehl | Weist Aufträge einem Stopp der Beladung zu, per Auftragsnummer oder durch Scannen einer ihrer Ladeeinheiten. Ein Auftrag fährt vollständig in einer einzigen Beladung. Prüft die Kapazität des Fahrzeugs. | ja | ja |  |  |  |  |  |
| `load.cancel` | Befehl | Bricht eine Beladung ab, die noch nicht abgefahren ist. Ihre Aufträge und Ladeeinheiten werden für eine andere Beladung frei (bleiben in der Bereitstellung). War schon etwas an Bord, braucht es eine Freigabe. | ja | ja |  |  |  |  |  |
| `load.change_dock` | Befehl | Ändert das Tor der Beladung (zum Beispiel, wenn der Lkw an ein anderes Tor gefahren ist). Schon Verladenes bleibt an Bord. | ja | ja |  |  |  |  |  |
| `load.change_vehicle` | Befehl | Ändert das Fahrzeug (Art, Kapazität, Anhänger oder Kennzeichen). Waren schon Ladeeinheiten an Bord, müssen sie im neuen Fahrzeug erneut gescannt werden. | ja | ja |  |  |  |  |  |
| `load.close` | Befehl | Schließt die Beladung mit ihrer Plombennummer ab. Fehlen Ladeeinheiten, lässt es sich nicht abschließen, außer als Teilabschluss mit Grund und Freigabe einer anderen Person. | ja | ja |  |  |  |  |  |
| `load.create` | Befehl | Plant eine Beladung: Spediteur, Fahrzeug mit Kapazität, Anhänger oder Kennzeichen, Tor, Abfahrtsfenster und Stopps. | ja | ja |  |  |  |  |  |
| `load.reopen` | Befehl | Öffnet eine abgeschlossene Beladung wieder, die noch nicht abgefahren ist. Die Plombe gilt als gebrochen (bleibt im Verlauf). Verlangt Begründung und Freigabe. | ja | ja |  |  |  |  |  |
| `load.scan` | Befehl | Lädt einen Container (Karton oder Palette) per Scan auf den Lkw. Lehnt Container einer anderen Beladung, nicht bereite oder doppelte ab und prüft die Stoppreihenfolge. | ja | ja | ja |  |  |  |  |
| `load.ship` | Befehl | Versendet eine abgeschlossene Beladung: ruft den Auftragsversand für jeden Stopp und Mandanten auf und meldet die Details pro Stopp (EDI 856). | ja | ja |  |  |  |  |  |
| `load.start` | Befehl | Beginnt am Handscanner, einen Lkw zu beladen: Scanne die Beladung und das Tor, an dem er steht. | ja | ja | ja |  |  |  |  |
| `load.stop_add` | Befehl | Fügt der Beladung einen Stopp (Lieferung) hinzu. Die Reihenfolge ist die Lieferreihenfolge: 1 wird zuerst beliefert. | ja | ja |  |  |  |  |  |
| `load.stop_resequence` | Befehl | Ändert die Lieferreihenfolge der Stopps. Nur bevor Ladeeinheiten aufgeladen werden, weil es ändert, was ganz nach hinten kommt. | ja | ja |  |  |  |  |  |
| `load.unassign` | Befehl | Nimmt einen Auftrag aus der Beladung (mit Begründung). Sind schon Container davon auf dem Lkw, müssen sie zuerst abgeladen werden. | ja | ja |  |  |  |  |  |
| `load.unload_container` | Befehl | Lädt eine schon aufgeladene Ladeeinheit wieder ab (Teilentladung). Es wird festgehalten, wer, wann und warum. | ja | ja | ja |  |  |  |  |
| `load.update` | Befehl | Ändert Spediteur, Fahrer, Abfahrtsfenster oder Notizen einer Beladung, die noch nicht abgefahren ist. | ja | ja |  |  |  |  |  |

### Hof und Tore

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `dock.schedule` | Befehl | Bucht ein Zeitfenster an einem Tor. Lehnt Überschneidungen am selben Tor ab. | ja | ja |  |  |  |  |  |
| `dock.update` | Befehl | Markiert ein Zeitfenster als angekommen, abgeschlossen, storniert oder nicht erschienen. | ja | ja |  |  |  |  |  |
| `yard.area_create` | Befehl | Legt einen Hofbereich an: Einfahrt, Ausfahrt, Parkplatz, Leergut oder Waschplatz. | ja | ja |  |  |  |  |  |
| `yard.check_in` | Befehl | Einfahrt über die Pforte: erfasst Fahrzeug, Fahrer, Kennzeichen und Plombe, verknüpft es mit seinem Zeitfenster (das aktiv wird) und weist ihm einen Stellplatz zu. Passt etwas nicht (ohne Zeitfenster, außerhalb der Zeit, andere Plombe), wartet es oder wird je nach Einstellungen gesperrt. | ja | ja |  | ja |  |  |  |
| `yard.check_out` | Befehl | Ausfahrt über die Pforte. Ein beladenes Fahrzeug fährt nur mit abgeschlossener Beladung und erfasster Plombe ab (die gelesene muss übereinstimmen); ein leeres fährt ohne Plombe ab. Es fährt nicht ab, wenn es festgehalten ist oder sein Zeitfenster noch aktiv ist. | ja | ja |  | ja |  |  |  |
| `yard.correct_location` | Befehl | Korrigiert, wo ein Fahrzeug steht, wenn das System es woanders führt (Erfassungsfehler oder nicht erfasste Fahrt). Wird mit Grund protokolliert. | ja | ja |  | ja |  |  |  |
| `yard.door_block` | Befehl | Sperrt ein Tor (Rampe beschädigt, Reinigung, Wartung). Bricht die Fahrten ab, die dorthin gingen. | ja | ja |  |  |  |  |  |
| `yard.door_set` | Befehl | Legt ein Tor an oder ändert es: Richtung (Eingang, Ausgang oder beides) und ob es gekühlt ist. Das Tor ist ein bestehender Tor-Lagerplatz. | ja | ja |  |  |  |  |  |
| `yard.door_unblock` | Befehl | Gibt ein gesperrtes Tor frei. | ja | ja |  |  |  |  |  |
| `yard.hold` | Befehl | Hält ein Fahrzeug fest (Prüfung, Papiere, zweifelhafte Plombe): Es fährt weder ans Tor noch vom Hof, bis es freigegeben wird. | ja | ja |  |  |  |  |  |
| `yard.load_update` | Befehl | Verknüpfung mit der Lkw-Beladung: Das Beladungsmodul meldet die Beladungsnummer und ob sie offen (loading) oder abgeschlossen (closed) ist. Beim Abschluss gilt das Fahrzeug als beladen. | ja | ja |  |  |  |  |  |
| `yard.mark_no_shows` | Befehl | Markiert offene Zeitfenster als „nicht erschienen“, deren Uhrzeit plus Toleranz schon vorbei ist (zum Ausführen am Ende jeder Schicht oder als geplanter Job). | ja | ja |  |  |  |  |  |
| `yard.move_cancel` | Befehl | Bricht eine offene Fahrt ab und gibt das reservierte Ziel frei. | ja | ja |  |  |  |  |  |
| `yard.move_claim` | Befehl | Der Rangierfahrer übernimmt eine Fahrt: Sie wird ihm zugeteilt, und seine Zeit beginnt zu laufen. | ja | ja |  | ja |  |  |  |
| `yard.move_confirm` | Befehl | Der Rangierfahrer bestätigt eine Fahrt, indem er das Fahrzeug scannt, wo er es abgeholt und wo er es abgestellt hat. Lehnt belegte oder gesperrte Tore ab; ist das Ziel nicht das der Aufgabe, wird ein Grund verlangt. (deckt ab: `yard.move_confirm`, `view.yard_my_moves`) | ja | ja |  | ja |  |  |  |
| `yard.move_release` | Befehl | Der Rangierfahrer gibt eine Fahrt frei, damit jemand anderes sie übernimmt. | ja | ja |  |  |  |  |  |
| `yard.move_request` | Befehl | Legt eine Aufgabe für den Rangierfahrer an: ein Fahrzeug an ein Tor oder auf einen Stellplatz bringen. Mit toDoorCode="auto" schlägt es das passende freie Tor vor (Richtung, gekühlt, das seines Zeitfensters). | ja | ja |  |  |  |  |  |
| `yard.release` | Befehl | Gibt ein wartendes oder gesperrtes Fahrzeug frei (zum Beispiel nach Prüfung der Plombe), damit es an ein Tor fahren kann. | ja | ja |  |  |  |  |  |
| `yard.seal_record` | Befehl | Erfasst die Plombe: verify = vergleicht die gelesene mit der erfassten (stimmen sie nicht überein, wird gesperrt); apply = neue Plombe nach dem Beladen; remove = zum Entladen durchtrennt; broken = kam gebrochen an (wird gesperrt). | ja | ja |  | ja |  |  |  |
| `yard.set_load_state` | Befehl | Ändert, ob das Fahrzeug beladen oder leer ist (zum Beispiel nach dem Entladen). | ja | ja |  |  |  |  |  |
| `yard.slot_archive` | Befehl | Archiviert einen Stellplatz im Hof. Nicht möglich, wenn dort ein Fahrzeug steht oder eine Fahrt dorthin unterwegs ist. | ja | ja |  |  |  |  |  |
| `yard.slot_create` | Befehl | Legt Stellplätze in einem Hofbereich an (einen oder mehrere Codes). Ein Stellplatz darf nicht wie ein Lagerplatz des Lagers heißen. | ja | ja |  |  |  |  |  |

### Retouren, VAS und Sets

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `disposal.create` | Befehl | Vernichtet beschädigten, in Quarantäne liegenden oder gesperrten Bestand. Braucht immer die Freigabe einer anderen Person und hinterlässt einen Nachweis (Methode, Zeuge und Protokollnummer). | ja | ja |  |  |  |  |  |
| `kit.bom_set` | Befehl | Legt die Stückliste eines Sets fest. Gab es schon eine, wird sie archiviert, und diese wird zur neuen Version. | ja | ja |  |  |  |  |  |
| `kit.build` | Befehl | Baut Sets zusammen: verbraucht an der Station die Komponenten der Stückliste und erzeugt das Set. Jeder Verbrauch und jede Erzeugung ist eine unveränderliche Bewegung. | ja | ja | ja |  |  |  |  |
| `kit.order_cancel` | Befehl | Bricht einen Montageauftrag ab, auch wenn er halb fertig ist: Das Zusammengebaute bleibt, und die Komponenten, die an der Station liegen, werden wieder verfügbar. | ja | ja |  |  |  |  |  |
| `kit.order_create` | Befehl | Legt an einer Station einen Montageauftrag (Set) oder Demontageauftrag (Dekit) an. Beim Zusammenbauen prüft es, ob die Komponenten reichen, und listet die Fehlmengen auf. | ja | ja |  |  |  |  |  |
| `kit.stage` | Befehl | Bringt eine Komponente zur Montagestation. Sie bleibt gesperrt (wird keinen Aufträgen zugeteilt). Nimmt keine von der Qualität gesperrten Chargen an. | ja | ja | ja |  |  |  |  |
| `kit.unbuild` | Befehl | Zerlegt Sets: verbraucht das Set an seinem Lagerplatz und erzeugt seine Komponenten verfügbar an der Station. | ja | ja | ja |  |  |  |  |
| `kit.unstage` | Befehl | Bringt eine Komponente von der Station auf einen Lagerplatz zurück, wieder verfügbar (korrigiert eine falsche oder überzählige Komponente). | ja | ja | ja |  |  |  |  |
| `return.receive` | Befehl | Nimmt eine Kundenretoure an und entscheidet über ihr Ziel: wieder einlagern, Quarantäne oder beschädigt. | ja | ja | ja |  |  |  |  |
| `rma.cancel` | Befehl | Bricht eine RMA ab, von der noch nichts angenommen wurde. | ja | ja |  |  |  |  |  |
| `rma.close` | Befehl | Schließt eine RMA ab, auch wenn noch Ware fehlt. Mit ungeprüften Stücken lässt sie sich nicht abschließen. Gibt das Ergebnis für die Erstattung aus. | ja | ja |  |  |  |  |  |
| `rma.create` | Befehl | Genehmigt eine Kundenretoure (RMA) gegen ihren ursprünglichen Auftrag: Artikel, Mengen und Grund. Außerhalb der Rückgabefrist braucht es eine Freigabe. | ja | ja |  |  |  |  |  |
| `rma.extend` | Befehl | Verlängert die Gültigkeit einer abgelaufenen oder bald ablaufenden RMA (im Audit-Log steht, wer und warum). | ja | ja |  |  |  |  |  |
| `rma.inspect` | Befehl | Entscheidet über die Verwendung zurückgegebener Stücke: wieder einlagern (verfügbar), aufbereiten (legt VAS-Arbeit an), an den Lieferanten zurück, vernichten (mit Nachweis und Freigabe einer anderen Person) oder in Quarantäne lassen. | ja | ja | ja |  |  |  |  |
| `rma.receive_close` | Befehl | Schließt den Eingang einer Retoure ab (die RMA bleibt offen, wenn Ware oder Prüfung fehlt). | ja | ja | ja |  |  |  |  |
| `rma.receive_line` | Befehl | Nimmt ein zurückgegebenes Stück oder eine Menge gegen die RMA an. Prüft Artikel, Menge, Seriennummer und MHD; bleibt bis zur Prüfung in Quarantäne. | ja | ja | ja |  |  |  |  |
| `rma.receive_open` | Befehl | Öffnet die Annahme einer Retoure am Retourentisch oder -tor, indem die RMA gescannt wird. Ohne RMA nur, wenn das Lager es erlaubt. | ja | ja | ja |  |  |  |  |
| `rtv.cancel` | Befehl | Bricht eine Rücksendung an den Lieferanten ab; wurde schon etwas kommissioniert, kommt es mit demselben Status an den angegebenen Lagerplatz zurück. | ja | ja |  |  |  |  |  |
| `rtv.create` | Befehl | Legt einen Auftrag zur Rücksendung an den Lieferanten an mit dem, was zurückgeht (standardmäßig aus Quarantäne, beschädigt oder gesperrt). | ja | ja |  |  |  |  |  |
| `rtv.pick` | Befehl | Kommissioniert, was an den Lieferanten zurückgeht, von seinem Lagerplatz (Quarantäne, beschädigt oder gesperrt) auf den Versandtisch. Der Status bleibt erhalten: Es wird nie mit verfügbarem Bestand gemischt. | ja | ja | ja |  |  |  |  |
| `rtv.ship` | Befehl | Versendet die Rücksendung an den Lieferanten: bucht das Kommissionierte aus dem Lager aus und gibt „rtv.shipped“ aus, damit der Einkauf die Gutschrift einfordert. | ja | ja |  |  |  |  |  |
| `rtv.unpick` | Befehl | Korrigiert eine falsche RTV-Kommissionierung: bringt, was am Versandtisch liegt, mit demselben Status an einen Lagerplatz zurück. | ja | ja |  |  |  |  |  |
| `vas.apply_defaults` | Befehl | Fügt einem Auftrag die Mehrwertdienste hinzu, die sein Kunde immer verlangt (Einstellung vas.order_defaults). | ja | ja |  |  |  |  |  |
| `vas.instruction_add` | Befehl | Fügt einem Auftrag oder einer seiner Positionen einen Mehrwertdienst hinzu (etikettieren, neu etikettieren, als Geschenk verpacken, leichte Montage). Sperrt das Packen, bis er erledigt ist. | ja | ja |  |  |  |  |  |
| `vas.task_cancel` | Befehl | Bricht eine VAS-Aufgabe ab (zum Beispiel, wenn der Kunde sie nicht mehr will). Eine Aufbereitung wird nicht abgebrochen: Sie wird mit ihrem Ergebnis beendet. | ja | ja |  |  |  |  |  |
| `vas.task_complete` | Befehl | Erfasst das Erledigte einer VAS-Aufgabe. In einem Auftrag darf VAS nur auf bereits Kommissioniertes angewendet werden. Beim Aufbereiten gib an, ob es verwendbar ist (restock) oder nicht (scrap). | ja | ja | ja |  |  |  |  |
| `vas.task_start` | Befehl | Du übernimmst eine VAS-Aufgabe: Sie wird dir zugewiesen und ist in Bearbeitung. | ja | ja | ja |  |  |  |  |

### Personalleistung (Zeiten und Produktivität)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `labor.indirect_log` | Befehl | Die Schichtleitung erfasst indirekte Zeit einer Person mit Beginn und Ende (zum Beispiel eine Schichtbesprechung, die niemand gestempelt hat). Sie darf sich nicht mit einem anderen Eintrag derselben Person überschneiden. | ja | ja |  |  |  |  |  |
| `labor.indirect_start` | Befehl | Du beginnst indirekte Zeit (Besprechung, Reinigung, Warten …) mit ihrem Grund. Sie bleibt offen, bis du sie beendest. | ja | ja | ja | ja |  |  |  |
| `labor.indirect_stop` | Befehl | Du beendest deine offene indirekte Zeit. | ja | ja | ja | ja |  |  |  |
| `labor.indirect_void` | Befehl | Storniert einen irrtümlich erfassten Eintrag indirekter Zeit (wird nicht gelöscht: bleibt mit Grund storniert). | ja | ja |  |  |  |  |  |
| `labor.standard_archive` | Befehl | Entfernt die gültige Vorgabe einer Aufgabenart (ihre Aufgaben gelten dann als „ohne Vorgabe“). | ja | ja |  |  |  |  |  |
| `labor.standard_set` | Befehl | Legt die Zeitvorgabe eines Aufgabentyps in einem Lager fest: feste Sekunden pro Aufgabe, pro Einheit und pro besuchtem Lagerplatz. Die vorige bleibt für den Verlauf erhalten. | ja | ja |  |  |  |  |  |

### Kataloge: Lager, Lagerplätze, Artikel, Mandanten und Partner

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `hazard.incompatibility_set` | Befehl | Entfernt eine Unverträglichkeit zwischen zwei Gefahrklassen. (deckt ab: `hazard.incompatibility_clear`, `hazard.incompatibility_set`) | ja |  |  |  |  |  |  |
| `item.archive` | Befehl | Archiviert Artikel ohne Bestand. Viele auf einmal brauchen eine Freigabe. | ja |  |  |  |  |  |  |
| `item.barcode_add` | Befehl | Fügt einem Artikel einen Barcode hinzu, verknüpft mit einer Einheit (Stück, Karton, Palette). | ja |  |  |  |  |  |  |
| `item.create` | Befehl | Legt einen Artikel mit seinen Kontrollen (Charge, Seriennummer, MHD), Einheiten und Barcodes an. | ja |  |  |  |  |  | ja |
| `item.family_assign` | Befehl | Ordnet einem oder mehreren Artikeln eine Warengruppe zu (Abteilung, Warengruppe oder Untergruppe). Ihre Regeln und Gruppen werden vererbt. | ja |  |  |  |  |  |  |
| `item.handling_set` | Befehl | Physische Handhabung eines Artikels: zerbrechlich (kommt nach oben, nie unter etwas Schweres) und „im eigenen Karton versenden“ (wird mit nichts gemischt). Stapelung, Ausrichtung und TI×HI stehen in den Verpackungseinheiten (item.uom_set). | ja |  |  |  |  |  |  |
| `item.uom_set` | Befehl | Legt eine Verpackungseinheit des Artikels an oder ändert sie (Inner, Karton, Palette) mit Faktor, Maßen, Gewicht und Barcode. Beim Karton: wie viele Kartons er obendrauf trägt (0 = nicht stapeln) und „diese Seite oben“. Bei der Palette: Kartons pro Lage (TI) und Lagen (HI). | ja |  |  |  |  |  |  |
| `item.update` | Befehl | Ändert Beschreibung, Klasse, Gewicht, Maße, Temperatur, Gefahrklasse, Kontrollpflicht, variables Gewicht oder Eigenschaften eines Artikels. | ja |  |  |  |  |  |  |
| `item_class.create` | Befehl | Legt eine Artikelklasse an; sie kann an einer anderen Klasse hängen (Hierarchie). | ja |  |  |  |  |  |  |
| `location.archive` | Befehl | Archiviert leere Lagerplätze. Viele auf einmal brauchen eine Freigabe. (deckt ab: `location.archive`, `rack.archive`) | ja |  |  |  |  |  |  |
| `location.create` | Befehl | Legt einen Lagerplatz mit seiner Hierarchie (Gang, Regal, Ebene, Fach), physischem Typ, Maßen, Kapazitäten und Einschränkungen an. | ja |  |  |  |  |  |  |
| `location.generate` | Befehl | Erzeugt Lagerplätze in Serie nach Bereichen (Gänge × Regale × Ebenen × Fächer) mit konfigurierbarer Namensmaske, optionaler Laufwegreihenfolge in Schlangenlinie und denselben Eigenschaften für alle. Bereits vorhandene werden übersprungen. (deckt ab: `location.generate`, `rack.create`, `view.location_generate_preview`) | ja |  |  |  |  |  |  |
| `location.slot_set` | Befehl | Entfernt den festen Platz eines Artikels auf einem Lagerplatz (und seine Nachschubregel, falls vorhanden). (deckt ab: `location.slot_clear`, `location.slot_set`) | ja |  |  |  |  |  |  |
| `location.update` | Befehl | Legt einen Gang an oder ändert ihn: freie Breite, Länge und das größte Fahrzeug, das darin fährt. Warnt, wenn die Breite unter dem Referenzwert des Fahrzeugs liegt. (deckt ab: `aisle.set`, `location.merge_compartments`, `location.subdivide`, `location.update`) | ja |  |  |  |  |  |  |
| `location.update_many` | Befehl | Ändert dieselben Eigenschaften an mehreren Lagerplätzen: per Codeliste, Zone oder Gang. | ja |  |  |  |  |  |  |
| `location_type.create` | Befehl | Legt einen Lagerplatztyp an (zum Beispiel Palettenregal, Boden, gekühlt). | ja |  |  |  |  |  |  |
| `owner.archive` | Befehl | Archiviert einen Mandanten ohne Bestand. Braucht immer eine Freigabe. | ja |  |  |  |  |  |  |
| `owner.create` | Befehl | Legt einen Bestandsmandanten an (Kunde bei einem 3PL oder das eigene Unternehmen). | ja |  |  |  |  |  |  |
| `partner.create` | Befehl | Legt einen Lieferanten, Kunden oder Spediteur an. | ja |  |  |  |  |  |  |
| `warehouse.archive` | Befehl | Archiviert ein leeres Lager. Braucht immer die Freigabe einer anderen Person. | ja |  |  |  |  |  |  |
| `warehouse.create` | Befehl | Legt ein Lager an. | ja |  |  |  |  |  |  |
| `warehouse.update` | Befehl | Erfasst die Maße der Halle: Länge, Breite, lichte Höhe, Nutzfläche und Bodentragfähigkeit. (deckt ab: `warehouse.dimensions_set`, `warehouse.update`) | ja |  |  |  |  |  |  |
| `zone.create` | Befehl | Legt eine Zone innerhalb eines Lagers an. | ja |  |  |  |  |  |  |

### Administration und Sicherheit

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `apikey.create` | Befehl | Legt einen API-Schlüssel mit minimalen Berechtigungen an. Der Schlüssel wird nur ein einziges Mal angezeigt. | ja |  |  |  |  |  |  |
| `apikey.revoke` | Befehl | Widerruft einen API-Schlüssel sofort. | ja |  |  |  |  |  |  |
| `apikey.rotate` | Befehl | Rotiert einen API-Schlüssel: legt einen neuen mit denselben Berechtigungen an und lässt den alten nur noch ein paar Stunden gültig, damit du ohne Unterbrechung wechseln kannst. | ja |  |  |  |  |  |  |
| `approval.decide` | Befehl | Gibt eine Anfrage einer anderen Person frei oder lehnt sie ab. Bei der Freigabe wird der Befehl in diesem Moment ausgeführt. | ja | ja |  |  |  |  |  |
| `audit.verify` | Spezial | Das prüft der Code in `http/app.ts`. | ja |  |  |  | ja |  |  |
| `custom_field.archive` | Befehl | Archiviert ein eigenes Feld: Es wird nicht mehr abgefragt und nicht mehr angezeigt. Seine Werte bleiben erhalten und kommen zurück, wenn es neu definiert wird. | ja |  |  |  |  |  |  |
| `custom_field.define` | Befehl | Legt ein eigenes Feld einer Entität an oder ändert es (Artikel, Lagerplatz, Auftrag …): Typ, ob es Pflicht ist, und erlaubte Werte. | ja |  |  |  |  |  |  |
| `custom_field.set_values` | Befehl | Erfasst oder korrigiert eigene Felder eines bestehenden Datensatzes (zum Beispiel einer LPN oder einer Auftragsposition). Ein leerer Wert entfernt es, außer es ist Pflicht. | ja | ja |  |  |  |  |  |
| `me.device_input` | Abfrage | Was deine Geräte (Ringscanner, Waage, RFID-Leser) in den letzten Minuten an deinen Handscanner gesendet haben, nach der letzten ID, die du schon gesehen hast. | ja | ja | ja | ja | ja | ja |  |
| `me.labor` | Abfrage | Deine eigene Leistung pro Schicht (jede Person sieht nur ihre eigene). | ja | ja | ja | ja | ja | ja |  |
| `me.mfa_begin` | Befehl | Erzeugt ein TOTP-Geheimnis, um den zweiten Faktor mit einer Authenticator-App zu aktivieren. War er schon aktiv, wird der aktuelle Code verlangt. | ja | ja | ja | ja | ja | ja |  |
| `me.mfa_confirm` | Befehl | Bestätigt den zweiten Faktor mit dem Code aus der App. | ja | ja | ja | ja | ja | ja |  |
| `me.set_accessibility` | Befehl | Speichert deine Barrierefreiheits-Einstellungen (Kontrast, Schrift, Ton, Vibration, Sprachausgabe und Sitzungshinweis). Ändert nur, wie deine Seite aussieht und klingt. | ja | ja | ja | ja | ja | ja |  |
| `me.set_ai_provider` | Befehl | Wähle deinen KI-Anbieter und dein Modell für den Assistenten (nur wenn deine Organisation es erlaubt). Leer = das der Organisation. | ja | ja | ja | ja | ja | ja |  |
| `me.set_language` | Befehl | Speichert deine Sprache in deinem Konto: Sie begleitet dich auf jedes Gerät, Web oder Handscanner. null = die der Plattform verwenden. Nicht möglich, wenn die Administration sie für dich festgelegt hat. | ja | ja | ja | ja | ja | ja |  |
| `me.view` | Abfrage | Dein Benutzer, deine Berechtigungen und dein Freigabebereich. (deckt ab: `view.me`, `view.view_prefs`, `view.rf_speed`, `view.theme`, `view.rf_flows`, `view.command_texts`, `view.my_accessibility`, `view.my_command_failures`) | ja | ja | ja | ja | ja | ja |  |
| `me.view_pref` | Befehl | Archiviert eine gespeicherte Ansicht (erscheint nicht mehr; wird nicht gelöscht). Die einer Rolle archiviert nur die Administration. (deckt ab: `view_pref.archive`, `view_pref.save`) | ja | ja | ja | ja | ja | ja |  |
| `role.upsert` | Befehl | Archiviert eine Rolle, die niemand mehr nutzt. Nicht möglich, solange sie noch Benutzer hat. (deckt ab: `role.archive`, `role.copy`, `role.upsert`) | ja |  |  |  |  |  |  |
| `security_alert.resolve` | Befehl | Markiert eine Sicherheitswarnung als geprüft. | ja |  |  |  |  |  |  |
| `setting.clear` | Befehl | Entfernt eine Einstellung auf einer Ebene, damit sie wieder von der übergeordneten Ebene geerbt wird. | ja |  |  |  |  |  |  |
| `setting.set` | Befehl | Setzt eine Einstellung auf den Wert vor einer Änderung aus dem Verlauf zurück. Auch das Zurücksetzen wird im Audit-Log erfasst. (deckt ab: `setting.revert`, `setting.set`) | ja |  |  |  |  |  |  |
| `user.archive` | Befehl | Deaktiviert einen Benutzer und beendet seine Sitzungen. Braucht eine Freigabe. | ja |  |  |  |  |  |  |
| `user.create` | Befehl | Legt einen Benutzer mit seinen Rollen und seiner Reichweite an (Lager und Mandanten). | ja |  |  |  |  |  |  |
| `user.reset_password` | Befehl | Vergibt ein vorläufiges Passwort; der Benutzer muss es bei der Anmeldung ändern. | ja |  |  |  |  |  |  |
| `user.set_language` | Befehl | Legt die Sprache einer Person fest (null = der Plattform folgen). Mit bloquear = true kann sie sie nicht mehr ändern. | ja |  |  |  |  |  |  |
| `user.set_roles` | Befehl | Ersetzt die Rollen eines Benutzers. | ja |  |  |  |  |  |  |
| `user.set_scope` | Befehl | Legt fest, auf welche Lager und Mandanten ein Benutzer Zugriff hat. | ja |  |  |  |  |  |  |
| `user.unfreeze` | Befehl | Gibt einen aus Sicherheitsgründen eingefrorenen Benutzer frei, nachdem die Warnung geprüft wurde. | ja |  |  |  |  |  |  |

### Integrationen und Migration

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `import.apply` | Befehl | Übernimmt einen schon validierten Stapel. Das Laden von Bestand gibt eine andere Person frei. | ja | ja |  |  |  |  |  |
| `import.create` | Befehl | Speichert eine Spaltenzuordnung (Spalte der Vorlage → Spalte der Datei) zur Wiederverwendung. Jede Änderung ist eine neue Version. (deckt ab: `import.column_map_save`, `import.create`, `view.import_plan`, `view.import_column_maps`, `view.import_reconciliation`, `view.import_batches`, `view.import_rows`) | ja | ja |  |  |  |  |  |
| `import.revert` | Befehl | Nimmt einen übernommenen Lauf zurück, ohne etwas zu löschen: bucht Bestand zurück, archiviert Artikel oder Lagerplätze und storniert Aufträge. | ja | ja |  |  |  |  |  |
| `integration.reprocess` | Befehl | Verarbeitet eine fehlgeschlagene Nachricht mit der gültigen Zuordnung neu (zum Beispiel nachdem die Zuordnung korrigiert oder der Artikel angelegt wurde). | ja | ja |  |  |  |  |  |
| `mapping.install_x12_defaults` | Befehl | Installiert fertige Zuordnungen für EDI 940 (Ausgangsauftrag) und 943 (Lieferavis). | ja |  |  |  |  |  |  |
| `mapping.publish` | Befehl | Veröffentlicht eine neue Version der Zuordnung eines Nachrichtentyps zu einem Befehl. Die früheren Versionen bleiben erhalten. (deckt ab: `mapping.publish`, `mapping.test`) | ja |  |  |  |  |  |  |
| `webhook.deactivate` | Befehl | Hört auf, die Benachrichtigungen eines Abonnements zu senden. | ja |  |  |  |  |  |  |
| `webhook.subscribe` | Befehl | Benachrichtigt ein externes System, wenn etwas passiert (zum Beispiel order.shipped). Die Benachrichtigungen sind signiert. | ja |  |  |  |  |  |  |

### Berichte, 3PL-Abrechnung und KI

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `ai.propose` | Befehl | Macht aus einem Vorschlag des Assistenten eine Freigabeanfrage für eine andere Person (Produktion mit ai.prod_confirmation = „aprobacion“). | ja | ja |  |  |  |  |  |
| `billing.rate_set` | Befehl | Legt einen Tarif für einen 3PL-Kunden ab einem Datum fest. Frühere Tarife ändern schon Abgerechnetes nicht. | ja |  |  |  |  |  |  |
| `billing.run` | Befehl | Berechnet die Gebühren eines Zeitraums für einen Kunden. Kann mehrmals laufen: Schon Abgerechnetes wird nicht wiederholt. (deckt ab: `billing.run`, `view.billing`) | ja | ja |  |  |  |  |  |
| `report.anomalies` | Abfrage | Zeigt ungewöhnliche Korrekturen pro Person und Lagerplatz an (mehr als 3 Standardabweichungen vom Durchschnitt). | ja | ja |  |  | ja |  |  |
| `report.archive` | Befehl | Archiviert einen gespeicherten Bericht (erscheint nicht mehr; wird nicht gelöscht). | ja | ja |  |  | ja |  |  |
| `report.forecast` | Abfrage | Prognose der täglichen Nachfrage pro Artikel (exponentielle Glättung) und vorgeschlagener Meldebestand. | ja | ja |  |  | ja |  |  |
| `report.kpis` | Abfrage | Kennzahlen des Lagers: Erfüllung, Pünktlichkeit, Bestandsgenauigkeit, Zeit vom Tor zum Lagerplatz und Schwund. | ja | ja |  |  | ja |  |  |
| `report.labor` | Abfrage | Leistung pro Person und Schicht: erarbeitete Vorgabezeit gegenüber tatsächlich gearbeiteter Zeit (%), indirekte Zeit nach Grund und nicht erfasste Zeit. | ja | ja |  |  | ja |  |  |
| `report.productivity` | Abfrage | Produktivität pro Person: Aufgaben, Einheiten und durchschnittliche Minuten pro Aufgabe. | ja | ja |  |  | ja |  |  |
| `report.run` | Abfrage | Quellen der eigenen Berichte mit ihren Spalten (einschließlich der eigenen Felder), Filteroperatoren und Summen. (deckt ab: `view.report_sources`, `report.run`, `view.reports`) | ja | ja |  |  | ja |  |  |
| `report.save` | Befehl | Speichert (oder aktualisiert) einen eigenen Bericht mit Namen und teilt ihn mit Rollen. Vor dem Speichern wird er gegen die erlaubte Liste geprüft. | ja | ja |  |  | ja |  |  |
| `report.slotting` | Abfrage | Schlägt vor, welche Artikel näher rücken sollen: Was am häufigsten kommissioniert wird, gehört auf die nächstgelegenen Lagerplätze. | ja | ja |  |  | ja |  |  |

### Abfragen (nur Lesezugriff)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `view.abc` | Abfrage | ABC-Klassifizierung der Artikel nach kommissionierten Einheiten. | ja | ja |  |  | ja |  |  |
| `view.adjust_reasons` | Abfrage | Katalog der Korrekturgründe (die des Lagers ersetzen die der Organisation). | ja | ja |  |  | ja |  |  |
| `view.adjustments` | Abfrage | Korrekturen und Zähldifferenzen mit Grund, Kategorie und Wert. Irrtümlich gebuchte und rückgängig gemachte Korrekturen werden markiert und zählen nicht zum Saldo. | ja | ja |  |  | ja |  |  |
| `view.ai_chat_log` | Abfrage | Protokoll des Assistenten: Fragen, genutzte Werkzeuge, Vorschläge, Bestätigungen, Ergebnisse und Blockaden (was der Server gestoppt hat). Ohne Audit-Berechtigung siehst du nur deins. | ja | ja |  |  | ja |  |  |
| `view.api_keys` | Abfrage | API-Schlüssel (ohne das Geheimnis). | ja | ja |  |  | ja |  |  |
| `view.approvals` | Abfrage | Freigabeanträge in deinem Freigabebereich (Lager und Mandanten) und die, die du gestellt hast. | ja | ja |  |  | ja |  |  |
| `view.asn` | Abfrage | Details eines erwarteten Dokuments. | ja | ja |  |  | ja |  |  |
| `view.asns` | Abfrage | Erwartete Dokumente (Lieferavise, Bestellungen, Umlagerungen) mit Annahmefortschritt. | ja | ja | ja |  | ja |  | ja |
| `view.audit` | Abfrage | Audit-Log. | ja | ja |  |  | ja | ja |  |
| `view.carton_types` | Abfrage | Katalog der Behälterarten: Kartons, Boxen, Gitterboxen, Paletten und Container, mit Maßen, Gewichten und Herkunft. | ja | ja |  |  | ja |  |  |
| `view.consolidation` | Abfrage | Schlägt Zusammenlegungen vor: derselbe Artikel mit derselben Charge und demselben Mandanten, verteilt auf mehrere Lagerplätze zur Lagerung mit wenig Bestand. Schlägt vor, den kleineren in den größeren umzulagern, wenn er passt. | ja | ja |  |  | ja |  |  |
| `view.count_accuracy` | Abfrage | Bestandsgenauigkeit (IRA): exakt gezählte Zeilen im Verhältnis zu gezählten Zeilen, Genauigkeit in Einheiten und im Wert, pro Lager, Zone oder zählender Person. | ja | ja |  |  | ja |  |  |
| `view.count_calendar` | Abfrage | Kalender des Zählprogramms: ABC-Klasse jedes Artikels, letzte Zählung, nächstes Datum und ob sie fällig ist. | ja | ja |  |  | ja |  |  |
| `view.count_plans` | Abfrage | Inventurpläne mit Fortschritt, Differenzen und ob sie Lagerplätze sperren. | ja | ja |  |  | ja |  |  |
| `view.count_results` | Abfrage | Ergebnisse eines Inventurplans. | ja | ja |  |  | ja |  |  |
| `view.count_review` | Abfrage | Freizugebende Zähldifferenzen im Lager, mit ihrem Wert. | ja | ja |  |  | ja |  |  |
| `view.custom_fields` | Abfrage | Definierte eigene Felder pro Entität, mit der Anzahl der Datensätze, die einen Wert haben. (deckt ab: `view.custom_fields`, `view.custom_values`, `view.custom_field_check`) | ja | ja |  |  | ja |  |  |
| `view.disposals` | Abfrage | Bestandsvernichtungen mit Nachweis und Freigabe. | ja | ja |  |  | ja |  |  |
| `view.dock_schedule` | Abfrage | Torbelegung eines Tages. | ja | ja |  | ja | ja |  |  |
| `view.endpoints` | Abfrage | Erfasste externe Systeme. | ja | ja |  |  | ja |  |  |
| `view.flows` | Abfrage | Abläufe des Handscanners für den Designer: woher jeder stammt (Standard, Organisation oder Lager), seine veröffentlichte Version, ob es einen neueren Entwurf gibt, und seine bearbeitbare Definition. (deckt ab: `view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`, `view.macros`, `view.macro_versions`) | ja | ja |  |  | ja |  |  |
| `view.holds` | Abfrage | Aktive (oder alle) Sperren mit dem, was sie sperren, und wer sie gesetzt oder aufgehoben hat. | ja | ja |  |  | ja |  |  |
| `view.inbox` | Abfrage | Empfangene Nachrichten mit Status, zum Prüfen und erneuten Verarbeiten. | ja | ja |  |  | ja |  |  |
| `view.inbox_message` | Abfrage | Details einer Nachricht: Originalinhalt, übersetzte Eingabe und Ergebnis. | ja | ja |  |  | ja |  |  |
| `view.inspections` | Abfrage | Qualitätsprüfungen im Wareneingang. | ja | ja |  |  | ja |  |  |
| `view.inventory` | Abfrage | Bestandssalden mit Filtern. | ja | ja | ja |  | ja |  | ja |
| `view.item_classes` | Abfrage | Artikelklassen mit ihrer übergeordneten Klasse. | ja | ja |  |  | ja |  |  |
| `view.item_families` | Abfrage | Abteilungen, Warengruppen und Untergruppen mit ihrer übergeordneten Gruppe und der Anzahl ihrer Artikel. | ja | ja |  |  | ja |  |  |
| `view.items` | Abfrage | Artikelkatalog. (deckt ab: `view.items`, `view.hazard_incompatibilities`, `view.item_packaging`, `view.item_storage_profile`) | ja | ja | ja |  | ja |  |  |
| `view.kit_boms` | Abfrage | Geltende Stücklisten der Sets. | ja | ja |  |  | ja |  |  |
| `view.label` | Abfrage | Etikett eines Kartons in ZPL (Zebra-Drucker) oder Daten zum Drucken als PDF aus dem Browser. | ja | ja | ja |  | ja |  |  |
| `view.labor_indirect` | Abfrage | Einträge zur indirekten Zeit eines Zeitraums, mit Grund und Minuten. | ja | ja |  |  | ja |  |  |
| `view.labor_standards` | Abfrage | Geltende Zeitvorgaben eines Lagers (oder auch die früheren). | ja | ja |  |  | ja |  |  |
| `view.load` | Abfrage | Details einer Beladung: Stopps, Aufträge, Ladeeinheiten (verladen oder offen), Gewicht und Kapazität. | ja | ja | ja |  | ja |  |  |
| `view.load_documents` | Abfrage | Dokumente der Beladung zum Drucken: Manifest, Frachtbrief (Carta Porte) / Bill of Lading und Ladeliste für den Staplerfahrer (HTML und Text). | ja | ja | ja |  | ja |  |  |
| `view.loads` | Abfrage | Beladungen eines Lagers mit ihrem Ladefortschritt. | ja | ja | ja |  | ja |  |  |
| `view.location_safety` | Abfrage | Prüft, ohne etwas zu bewegen, ob eine Menge eines Artikels mit allen Regeln auf einen Lagerplatz darf (Kapazität, Regallast und Sicherheitsnormen). Zeigt, welche physische Einheit hineinkommt (Stück, Karton oder Palette und ihre Maße), Höhe und Ebene des Lagerplatzes, die Regel, die ablehnt (falls vorhanden), ob eine Ausnahme möglich ist, und die Hinweise auf fehlende Daten. | ja | ja |  |  | ja |  |  |
| `view.locations` | Abfrage | Lagerplätze eines Lagers mit Belegung, Attributen und Sperren. (deckt ab: `view.locations`, `view.location_tree`, `view.location_detail`, `view.location_locks`, `view.warehouse_layout`, `view.warehouse_occupancy`) | ja | ja | ja |  | ja |  |  |
| `view.lookup` | Abfrage | Sagt, was ein gescannter Code ist: Lagerplatz, Artikel, Charge oder LPN. (deckt ab: `view.lookup`, `view.rf_scan`) | ja | ja | ja |  | ja |  |  |
| `view.lpn` | Abfrage | Baum einer LPN: zu welcher LPN sie gehört, was sie enthält (jede Ebene mit Details nach Artikel, Charge, MHD, Seriennummer, Mandant und Menge), Maße und Gewicht und ihr Verlauf (Struktur und Bestandsbewegungen). | ja | ja | ja |  | ja |  |  |
| `view.lpn_label` | Abfrage | Etikett einer LPN in ZPL und seine Vorschau (SVG) zum Drucken aus dem Browser. | ja | ja | ja |  | ja |  |  |
| `view.lpns` | Abfrage | Liste der LPN eines Lagers: nach Lagerplatz, Status, Typ oder Teil des Codes, mit der Anzahl der Stücke und LPN, die jede enthält. | ja | ja | ja |  | ja |  |  |
| `view.mapping_diff` | Abfrage | Unterschiede zwischen zwei Versionen einer Zuordnung: welche Felder hinzugefügt, entfernt oder geändert wurden. | ja | ja |  |  | ja |  |  |
| `view.mappings` | Abfrage | Veröffentlichte Zuordnungen pro Endpunkt und Nachrichtentyp. | ja | ja |  |  | ja |  |  |
| `view.movements` | Abfrage | Bewegungsjournal, mit den Korrekturen an ihr Original geknüpft. | ja | ja |  |  | ja |  |  |
| `view.my_tasks` | Abfrage | Aufgaben, die dir zugewiesen sind oder die du übernehmen kannst, in Wegreihenfolge. | ja | ja | ja |  | ja |  |  |
| `view.order` | Abfrage | Details eines Auftrags mit Positionen, Zuteilungen und Kartons. | ja | ja | ja |  | ja |  | ja |
| `view.orders` | Abfrage | Ausgangsaufträge mit ihrem Fortschritt. | ja | ja | ja |  | ja |  | ja |
| `view.owners` | Abfrage | Bestandsmandanten. | ja | ja |  |  | ja |  |  |
| `view.packing_list` | Abfrage | Packliste eines Auftrags (zum Drucken): Kartons, Paletten und ihr Inhalt mit Chargen und Seriennummern. | ja | ja | ja |  | ja |  |  |
| `view.pallet_pattern` | Abfrage | Palettenschema eines Artikels auf einem Palettentyp: Kartons pro Lage (TI), Lagen (HI), Stück pro voller Palette, Höhe und Gewicht, begrenzt durch maximale Höhe und maximales Gewicht und durch das, was der Karton an Auflast trägt. | ja | ja | ja |  | ja |  |  |
| `view.pallet_plan` | Abfrage | Vorschlag zum Aufbau von Ausgangspaletten für einen oder mehrere Aufträge (ein Stopp): volle Paletten pro Artikel mit ihrem TI×HI und Mischpaletten mit Schwerem unten und Zerbrechlichem oben, geprüft gegen die Grenzen des Palettentyps, des Lagers und des Kunden. | ja | ja |  |  | ja |  |  |
| `view.partners` | Abfrage | Lieferanten, Kunden und Spediteure. | ja | ja |  |  | ja |  |  |
| `view.processes` | Abfrage | Systemprozesse für den Designer: woher jeder stammt (ab Werk, Organisation oder Lager), seine veröffentlichte Version, ob es einen neueren Entwurf gibt, seine bearbeitbare Definition, der Katalog ab Werk (was Pflicht ist, die Mindestreihenfolge und was echte Wirkung hat) und die Dokumentation mit Diagramm. (deckt ab: `view.processes`, `view.process_versions`) | ja | ja |  |  | ja |  |  |
| `view.putaway_preview` | Abfrage | Vorschau der Einlagerung: wohin jedes Teil eines Wareneingangs (oder eines Dokuments vor dem Annehmen) gehen würde und warum. | ja | ja |  |  | ja |  |  |
| `view.putaway_suggestion` | Abfrage | Schlägt einen Lagerplatz zum Einlagern eines Artikels vor und erklärt, warum. | ja | ja |  |  | ja |  |  |
| `view.receipt` | Abfrage | Details eines Wareneingangs mit Positionen, Prüfungen und Einlagerungsaufgaben. | ja | ja |  |  | ja |  |  |
| `view.receipt_discrepancies` | Abfrage | Abweichungen und Klärungen beim Wareneingang (Fehlmengen, Übermengen, Abweisungen, Unbekanntes, Beschädigtes, Ankünfte). | ja | ja |  |  | ja |  |  |
| `view.receipts` | Abfrage | Wareneingänge des Lagers. | ja | ja | ja |  | ja |  |  |
| `view.receiving_board` | Abfrage | Übersicht der Schichtleitung im Wareneingang: offene Wareneingänge, offene Dokumente, Abweichungen, Prüfungen und Einlagerung. | ja | ja |  |  | ja |  |  |
| `view.replenish_rules` | Abfrage | Nachschubregeln mit aktuellem Saldo, Offenem in Aufgaben und ob der Mindestbestand unterschritten ist. | ja | ja |  |  | ja |  |  |
| `view.return_pending` | Abfrage | Zurückgegebene Stücke, die auf die Prüfung warten, mit ihren Kennzeichen (abgelaufen, beschädigt, unbekannte Seriennummer). | ja | ja | ja |  | ja |  |  |
| `view.rma` | Abfrage | Details einer RMA: genehmigte Positionen, Angenommenes, Prüfungen und Ergebnis. | ja | ja | ja |  | ja |  |  |
| `view.rmas` | Abfrage | Kundenretouren (RMA) mit ihrem Fortschritt bei Annahme und Prüfung. | ja | ja | ja |  | ja |  |  |
| `view.roles` | Abfrage | Rollen und Berechtigungen. (deckt ab: `view.roles`, `view.permission_catalog`, `view.role_users`) | ja | ja |  |  | ja |  |  |
| `view.rotation_overrides` | Abfrage | Protokoll der Chargen, die außerhalb der konfigurierten Verbrauchsfolge kommissioniert oder zugeteilt wurden, mit Grund und wer es genehmigt hat. | ja | ja |  |  | ja |  |  |
| `view.rtvs` | Abfrage | Lieferantenrücksendungen mit Fortschritt. | ja | ja | ja |  | ja |  |  |
| `view.rule` | Abfrage | Details einer eigenen Regel: geltende Definition, Versionen und was sie zuletzt getan hat. | ja | ja |  |  | ja |  |  |
| `view.rule_catalog` | Abfrage | Katalog der Regelsprache: Andockpunkte, Felder mit ihren Operatoren, Aktionen und Vorlagen. Der geführte Editor nutzt ihn. | ja | ja |  |  | ja |  |  |
| `view.rule_events` | Abfrage | Protokoll der eigenen Regeln: Hinweise, Blockaden, was eine Regel im Test getan hätte, Fehler bei der Auswertung und erfasste Angaben. | ja | ja |  |  | ja |  |  |
| `view.rules` | Abfrage | Eigene Regeln mit Status, Version, Geltungsbereich und was sie in den letzten 7 Tagen getan haben. Enthält die in Code geschriebenen Regeln (nur Lesezugriff). | ja | ja |  |  | ja |  |  |
| `view.safety_exceptions` | Abfrage | Sicherheitsausnahmen eines Lagers: wer sie genehmigt hat, warum, wie oft sie genutzt wurden und ob sie noch gelten. | ja | ja |  |  | ja |  |  |
| `view.security_activity` | Abfrage | Sensible Aktivität der letzten Minuten im Vergleich zu ihren Warnschwellen (Einstellungen, Archivierungen, Berechtigungen, Exporte, fehlgeschlagene Anmeldungen). | ja | ja |  |  | ja |  |  |
| `view.security_alerts` | Abfrage | Sicherheitswarnungen. | ja | ja |  |  | ja |  |  |
| `view.settings` | Abfrage | Änderungsverlauf einer Einstellung auf einer Ebene: wer, wann, alter und neuer Wert. (deckt ab: `view.setting_history`, `view.settings`) | ja | ja |  |  | ja |  |  |
| `view.station_weight` | Abfrage | Letztes Gewicht einer Waage (zum Beispiel am Packtisch oder beim Wareneingang nach Gewicht), in kg, und ob es stabil war. | ja | ja | ja |  | ja |  |  |
| `view.storage_groups` | Abfrage | Lagergruppen mit ihrer Kategorie, bevorzugten Zonen und wie vielen Artikeln, Klassen und Warengruppen sie zugewiesen sind. (deckt ab: `view.storage_groups`, `view.storage_group_members`, `view.storage_group_matrix`, `view.storage_group_restrictions`, `view.storage_conflicts`) | ja | ja |  |  | ja |  |  |
| `view.substitutes` | Abfrage | Zulässige Ersatzartikel pro Artikel (und Kunde). | ja | ja |  |  | ja |  |  |
| `view.tasks` | Abfrage | Aufgaben eines Lagers. | ja | ja | ja |  | ja |  |  |
| `view.transfer` | Abfrage | Details einer Umlagerung pro Position. | ja | ja |  |  | ja |  |  |
| `view.transfers` | Abfrage | Umlagerungen, bei denen das Lager Quelle oder Ziel ist, mit versendeten, angenommenen und im Transit befindlichen Einheiten. | ja | ja |  |  | ja |  |  |
| `view.users` | Abfrage | Benutzer, Rollen und Sicherheitsstatus. | ja | ja |  |  | ja |  |  |
| `view.vas_tasks` | Abfrage | Aufgaben für Mehrwertdienste (VAS) mit Auftrag und Fortschritt. | ja | ja | ja |  | ja |  |  |
| `view.warehouses` | Abfrage | Für dich freigegebene Lager. | ja | ja | ja |  | ja | ja | ja |
| `view.wave_detail` | Abfrage | Details einer Welle: Aufträge, Fehlmengen, Aufgaben pro Zone und Ausnahmen bei der Kommissionierung. | ja | ja |  |  | ja |  |  |
| `view.wave_templates` | Abfrage | Wellenvorlagen eines Lagers. | ja | ja |  |  | ja |  |  |
| `view.waves` | Abfrage | Kommissionierwellen mit Fortschritt. | ja | ja |  |  | ja |  |  |
| `view.webhooks` | Abfrage | Benachrichtigungsabonnements und ihre letzten Zustellungen. | ja | ja |  |  | ja |  |  |
| `view.work_order` | Abfrage | Details eines Montageauftrags: benötigte, an der Station liegende, verbrauchte und zurückgegebene Komponenten. | ja | ja | ja |  | ja |  |  |
| `view.work_orders` | Abfrage | Montage- und Demontageaufträge für Sets mit Fortschritt. | ja | ja | ja |  | ja |  |  |
| `view.yard` | Abfrage | Hofplan: Bereiche mit ihren Stellplätzen, Tore mit ihrem Status (frei, belegt, reserviert, gesperrt) und was an der Pforte steht. | ja | ja |  | ja | ja |  |  |
| `view.yard_alerts` | Abfrage | Warnungen im Hof: langer Aufenthalt, laufende Standzeit, nicht erschienene Zeitfenster, gesperrt und wartend, falsches Fahrzeug am Tor, Fahrzeug an einem anderen Tor als dem seines Zeitfensters, beendetes Zeitfenster mit dem Fahrzeug noch am Tor und gesperrte Tore mit Fahrzeug. | ja | ja |  | ja | ja |  |  |
| `view.yard_equipment` | Abfrage | Fahrzeuge im Hof (oder auch bereits ausgefahrene) mit Aufenthalt, freier Zeit und Standzeitminuten. | ja | ja |  | ja | ja |  |  |
| `view.yard_history` | Abfrage | Hofprotokoll: Ankunft, Fahrten, Plomben, Sperren und Ausfahrt eines Fahrzeugs (oder des ganzen Hofs). | ja | ja |  | ja | ja |  |  |
| `view.yard_moves` | Abfrage | Hofbewegungen: offene (nach Priorität) oder kürzlich abgeschlossene. | ja | ja |  | ja | ja |  |  |
| `view.zones` | Abfrage | Zonen eines Lagers. | ja | ja |  |  | ja |  |  |

### Sonstige (carton)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `carton.type_set` | Befehl | Legt einen Behältertyp im Katalog an oder aktualisiert ihn (Karton, Behälter, Gitterbox, Palette oder Container): Innenmaße (bei Paletten Länge und Breite der Deckfläche und Höhe der leeren Palette), maximales Gewicht, Leergewicht, maximale beladene Höhe und woher die Maße stammen. | ja |  |  |  |  |  |  |

### Sonstige (command_text)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `command_text.publish` | Befehl | Ändert die Bezeichnung, die Beschreibung oder die Hilfe, die die Leute in der App zu einem Befehl sehen (nur Text, ohne HTML oder Links). Der Name des Befehls und was er tut, ändern sich nicht. Jede Änderung ist eine neue Version. (deckt ab: `command_text.publish`, `command_text.rollback`) | ja |  |  |  |  |  |  |

### Sonstige (device)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `device.io` | Befehl | Das Gerät bestätigt (ok) oder lehnt (mit Grund) einen Auftrag ab. Nur die Route POST /api/devices/commands/:id/ack nutzt das. (deckt ab: `device.command_ack`, `device.commands_take`, `device.event`, `device.say`) | ja |  |  |  |  |  |  |
| `device.manage` | Befehl | Archiviert ein Gerät: Sein Token wird sofort ungültig, und seine offenen Aufträge werden abgebrochen. Es wird nichts gelöscht. (deckt ab: `device.archive`, `device.dispatch_robots`, `device.expire_commands`, `device.register`, `device.rotate_token`, `device.test`, `device.update`) | ja |  |  |  |  |  |  |
| `device.resolve` | Befehl | Schließt eine Geräteausnahme ab (fehlgeschlagene Ausschleusung, abgelaufener Auftrag, Roboter mit Fehler) mit dem, was getan wurde. | ja | ja |  |  |  |  |  |
| `device.view` | Abfrage | Registrierte Geräte mit Status, letztem Signal, letztem Gewicht, offenen Aufträgen und offenen Ausnahmen. Zeigt nie Tokens. (deckt ab: `view.devices`, `view.device_activity`, `view.device_command`, `view.device_exceptions`) | ja | ja |  |  |  |  |  |

### Sonstige (endpoint)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `endpoint.archive` | Befehl | Deaktiviert ein externes System: Seine Nachrichten werden nicht mehr angenommen. | ja |  |  |  |  |  |  |
| `endpoint.create` | Befehl | Erfasst ein externes System (ERP, Shop, EDI-Partner), das Nachrichten schickt oder empfängt. | ja |  |  |  |  |  |  |

### Sonstige (environment)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `environment.compare` | Abfrage | Vergleicht ein Konfigurationspaket mit dieser Umgebung: neu, geändert (vorher und nachher), nur im Ziel und Konflikte. Ohne Probelauf; die Route POST /api/environment/compare und `pnpm entorno:comparar` testen zusätzlich jede Änderung im Probelauf. | ja |  |  |  |  |  |  |
| `environment.export` | Abfrage | Konfiguration und Stammdaten dieser Umgebung als Paket nach Code (ohne IDs, Tokens oder personenbezogene Daten), um sie in eine andere Umgebung zu übertragen. Abschnitte: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos. | ja |  |  |  |  |  |  |

### Sonstige (flow)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `flow.edit` | Befehl | Speichert einen Ablauf des Handscanners als Entwurf (neue Version). Mit Fehlern wird nicht gespeichert; Hinweise werden notiert, um sie beim Veröffentlichen zu prüfen. | ja |  |  |  |  |  |  |
| `flow.publish` | Befehl | Veröffentlicht eine Version eines Handscanner-Ablaufs: Ab dann nutzt der Handscanner sie in diesem Lager (oder in der ganzen Organisation), und ihre Dokumentation wird neu erzeugt. Gibt es Hinweise, müssen sie bestätigt werden. Kann eine Freigabe verlangen (Einstellung flows.publish_requires_approval). (deckt ab: `flow.publish`, `flow.rollback`) | ja |  |  |  |  |  |  |
| `flow.validate` | Befehl | Probelauf eines Ablaufs: geht ihn mit Testdaten wie der Handscanner durch und testet den Zielbefehl, ohne etwas zu speichern (dryRun). Sagt, welche Seiten erscheinen würden und was der Server antworten würde. (deckt ab: `flow.rehearse`, `flow.validate`) | ja |  |  |  |  |  |  |

### Sonstige (item_family)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `item_family.create` | Befehl | Archiviert eine Warengruppe. Nicht möglich, wenn sie aktive Untergruppen oder zugeordnete Artikel hat: Ordne diese zuerst neu zu. (deckt ab: `item_family.archive`, `item_family.create`, `item_family.update`) | ja |  |  |  |  |  |  |

### Sonstige (macro)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `macro.edit` | Befehl | Speichert einen zusammengesetzten Befehl (Makro) als Entwurf in einer neuen Version. Mit Fehlern wird nicht gespeichert. (deckt ab: `macro.save_draft`, `macro.validate`) | ja |  |  |  |  |  |  |
| `macro.publish` | Befehl | Veröffentlicht eine Version eines zusammengesetzten Befehls (Makro): Ab dann lässt er sich mit macro.run ausführen. Gibt es Hinweise, müssen sie bestätigt werden. Kann eine Freigabe verlangen (flows.publish_requires_approval). (deckt ab: `macro.publish`, `macro.rollback`) | ja |  |  |  |  |  |  |
| `macro.run` | Befehl | Führt einen veröffentlichten zusammengesetzten Befehl (Makro) aus: ruft seine Schritte der Reihe nach in einer einzigen Transaktion auf (schlägt einer fehl, bleibt nichts halb fertig). Jeder Schritt prüft die Berechtigungen der ausführenden Person. Im Probelauf (dryRun) wird nichts gespeichert. | ja |  |  |  |  |  |  |

### Sonstige (pallet)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `pallet.rule_set` | Befehl | Palettenvorgaben eines Kunden oder Spediteurs: Palettentyp, maximale Höhe und maximales Gewicht (inklusive Palette) und ob Mischpaletten erlaubt sind. Sie werden beim Abschließen der Palette geprüft, zusammen mit denen des Palettentyps und des Lagers; die strengste gilt. | ja | ja |  |  |  |  |  |

### Sonstige (process)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `process.edit` | Befehl | Speichert einen Systemprozess als Entwurf (neue Version). Mit Fehlern wird nicht gespeichert; Hinweise werden notiert, um sie beim Veröffentlichen zu prüfen. Ein Entwurf ändert nichts am Betrieb. | ja |  |  |  |  |  |  |
| `process.publish` | Befehl | Veröffentlicht eine Version eines Systemprozesses in einem Lager oder in der ganzen Organisation: Etappen und Auslöser mit echter Wirkung gelten ab dann, und seine Dokumentation wird neu erzeugt. Gibt es Hinweise, müssen sie bestätigt werden. Kann eine Freigabe verlangen (Einstellung flows.publish_requires_approval). (deckt ab: `process.publish`, `process.rollback`) | ja |  |  |  |  |  |  |
| `process.validate` | Befehl | Prüft einen Systemprozess (Wareneingang, Einlagerung, Inventur, Kommissionierung und Versand …) vor dem Speichern: Pflichtetappen, Reihenfolge, Befehle und Rollen, Bedingungen, Freigaben, Auslöser, Ereignisse ohne Abnehmer und Konflikte mit Einstellungen und eigenen Regeln. Gibt Probleme, Diagramm und das zurück, was echte Wirkung hat. Speichert nichts. | ja |  |  |  |  |  |  |

### Sonstige (rack)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rack.set_load_data` | Befehl | Erfasst die Daten vom Typenschild eines Regals: Last pro Traversenpaar (eine für alle oder eine pro Ebene), Feldlast, Last pro Rahmen, Hersteller und Nummer des Schilds. Lagerplätze des Regals ohne Höchstgewicht übernehmen das ihrer Ebene, verteilt auf ihre Positionen. | ja |  |  |  |  |  |  |

### Sonstige (rule)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rule.create` | Befehl | Legt eine eigene Regel an (bleibt als Entwurf). Sie hat Bedingungen und Aktionen aus einem geschlossenen Katalog; geprüft wird beim Speichern. (deckt ab: `rule.create`, `rule.create_from_template`) | ja |  |  |  |  |  |  |
| `rule.revert` | Befehl | Setzt eine Regel in einem Schritt auf eine frühere Version zurück. Löscht nichts: speichert eine neue Version, die der gewählten entspricht. | ja |  |  |  |  |  |  |
| `rule.set_status` | Befehl | Ändert den Status einer Regel: im Test (meldet nur, was sie tun würde), aktiv, pausiert, archiviert oder zurück zum Entwurf. Eine blockierende Regel zu aktivieren kann die Freigabe einer anderen Person brauchen. | ja |  |  |  |  |  |  |
| `rule.simulate` | Befehl | Testet eine Regel, ohne sie zu aktivieren: mit einem von Hand geschriebenen Fall und/oder mit echten Daten (letzte Bewegungen, Befehle, Wareneingänge, offene Aufträge oder offene Aufgaben). Zeigt, wen sie treffen würde und was sich ändern würde. Macht am Ende alles rückgängig; ändert nichts. | ja |  |  |  |  |  |  |
| `rule.update` | Befehl | Ändert eine eigene Regel. Jede Änderung speichert eine neue Version; die vorige bleibt, um zu ihr zurückzukehren. Ist die Regel aktiv und blockiert, kann sie eine Freigabe verlangen. | ja |  |  |  |  |  |  |

### Sonstige (safety_exception)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `safety_exception.grant` | Befehl | Die Schichtleitung genehmigt mit Begründung, dass eine Sicherheitsnorm aus Richtlinien (Schweres oben nach Höhe oder Ebene, Stapelhöhe, fehlende Daten) Bewegungen auf einen Lagerplatz nicht aufhält: für einen Artikel oder für jeden, für einige Stunden und eine Anzahl von Verwendungen. Physische Grenzen (Regallast, Gewicht oder Volumen des Lagerplatzes, passt nicht hinein, Gewicht nach Höhe des Geräts) haben keine Ausnahme. | ja | ja |  |  |  |  |  |
| `safety_exception.revoke` | Befehl | Zieht eine Sicherheitsausnahme zurück, bevor sie abläuft oder genutzt wird. Bleibt mit Begründung im Audit-Log. | ja | ja |  |  |  |  |  |

### Sonstige (storage_group)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `storage_group.assign` | Befehl | Weist einem Artikel, einer Klasse oder einer Warengruppe eine Gruppe zu (die darunter erben sie) oder nimmt sie mit mode=exclude einer Ebene weg, die sie erben würde. (deckt ab: `storage_group.assign`, `storage_group.unassign`) | ja |  |  |  |  |  |  |
| `storage_group.create` | Befehl | Archiviert eine Gruppe: Sie gilt nicht mehr in Regeln, Einschränkungen und Vererbungen (bleiben im Verlauf). (deckt ab: `storage_group.archive`, `storage_group.create`, `storage_group.update`) | ja |  |  |  |  |  |  |
| `storage_group.restrict` | Befehl | Schränkt eine Zone oder einen Lagerplatz nach Gruppe ein: only = nimmt nur Artikel dieser Gruppen an (zum Beispiel die trockene Seite eines Regalbodens), deny = nimmt keine Artikel dieser Gruppe an. Gilt für jede Bewegung und für den Einlagerungsvorschlag. (deckt ab: `storage_group.restrict`, `storage_group.unrestrict`) | ja |  |  |  |  |  |  |
| `storage_group.rule_set` | Befehl | Entfernt eine Verträglichkeitsregel zwischen zwei Gruppen in einem Geltungsbereich; dann gilt wieder die des allgemeineren Geltungsbereichs, falls es eine gibt. (deckt ab: `storage_group.rule_clear`, `storage_group.rule_set`) | ja |  |  |  |  |  |  |

### Sonstige (support)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `support.resolve` | Befehl | Markiert eine Fehlergruppe mit einer Notiz als gelöst. Tritt der Fehler wieder auf, öffnet sich die Gruppe von selbst wieder. | ja |  |  |  |  | ja |  |
| `support.view` | Abfrage | Neueste Fehler, gruppiert nach Fingerabdruck (gleicher Fehler, gleiche Stelle): wie oft, erstes und letztes Mal, Beispiel-Fehlercode, Befehl oder Seite, Benutzer und Meldung. (deckt ab: `view.errors`, `view.trace`) | ja |  |  |  |  | ja |  |

### Sonstige (x)

| Berechtigung | Art | Was sie erlaubt | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `x` | Spezial | Das prüft der Code in `docs/referencia.ts`. | ja |  |  |  |  |  |  |
