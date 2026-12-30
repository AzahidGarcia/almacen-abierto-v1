# Systemprozesse (generierte Referenz)

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

Das sind die Standardprozesse: die, die gelten, solange eine Organisation keine andere Version mit dem Designer veröffentlicht (Reiter „Systemprozesse“). Jede Etappe nutzt bestehende Befehle; im Designer wird keine Logik programmiert.

So liest du das Diagramm: Die Kästen sind Etappen in Reihenfolge (gestrichelt die optionalen, grau die ausgeschalteten), die Sechsecke sind automatische Auslöser und die Parallelogramme die Ereignisse, die an andere Systeme gehen.

Die Spalte **Wirkung** sagt, was sich beim Veröffentlichen wirklich ändert und was nur dokumentiert wird. Mit echter Wirkung heute:

- Wareneingang: Etappe „Qualitätsprüfung“ (wird gelesen in `modules/inbound-core.ts, qaPolicyFor`).
- Wareneingang: Auslöser „Einlagerung schon beim Annehmen bereit“ (wird gelesen in `modules/inbound-core.ts, createPutawayTask`).
- Einlagerung: Etappe „In die Zwischenzone bringen (zwei Schritte)“ (wird gelesen in `modules/inbound-core.ts, createPutawayTask`).
- Permanente Inventur: Auslöser „Lagerplatz beim Kommissionieren leer“ (wird gelesen in `modules/counts.ts, triggerCount`).
- Permanente Inventur: Auslöser „Saldo null“ (wird gelesen in `modules/counts.ts, triggerCount`).
- Permanente Inventur: Auslöser „Differenz beim Kommissionieren oder Nachschub“ (wird gelesen in `modules/counts.ts, triggerCount`).
- Permanente Inventur: Auslöser „Saldo unter Mindestbestand“ (wird gelesen in `modules/counts.ts, triggerCount`).
- Kommissionierung und Versand: Etappe „Plombe beim Abschließen der Beladung“ (wird gelesen in `modules/loads.ts, load.close`).
- Kommissionierung und Versand: Auslöser „Etikett beim Schließen des Kartons“ (wird gelesen in `modules/devices-core.ts, printOnPackClose`).
- Retouren: Etappe „Prüfen“ (wird gelesen in `modules/returns.ts, rma.receive_line`).

Siehe das [technische Handbuch](../manuales/tecnico/estandar.md) (Abschnitt zum Designer) und [Compliance](../cumplimiento.md).

| Prozess | ID | Etappen | Auslöser | Ereignisse |
|---|---|---|---|---|
| [Wareneingang](#proceso-recepcion) | `recepcion` | 8 | 2 | 7 |
| [Einlagerung](#proceso-acomodo) | `acomodo` | 4 | 1 | 3 |
| [Permanente Inventur](#proceso-conteo-ciclico) | `conteo_ciclico` | 5 | 4 | 2 |
| [Kommissionierung und Versand](#proceso-surtido-embarque) | `surtido_embarque` | 9 | 2 | 7 |
| [Nachschub](#proceso-reabasto) | `reabasto` | 5 | 1 | 2 |
| [Retouren](#proceso-devoluciones) | `devoluciones` | 5 | 0 | 6 |
| [Umlagerungen](#proceso-traspasos) | `traspasos` | 4 | 1 | 3 |
| [Integrationen und Ereignisse](#proceso-integraciones) | `integraciones` | 5 | 1 | 4 |

<a id="proceso-recepcion"></a>

## Wareneingang (`recepcion`)

Vom Zeitfenster des Lkw bis zum Abschluss der Annahme (modules/inbound.ts, inbound-core.ts und inbound-quality.ts). Version ab Werk.

| # | Etappe | Befehle | Art | Status | Rolle | Bedingung | Wirkung |
|---|---|---|---|---|---|---|---|
| 1 | Zeitfenster am Tor | `dock.schedule` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 2 | Lieferavis (ASN oder Bestellung) | `asn.create` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 3 | Wareneingang am Tor öffnen | `receipt.open` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 4 | Positionen annehmen | `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 5 | Palette etikettieren (LPN) | `lpn.create`, `lpn.print` | optional | aktiv | operator |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 6 | Qualitätsprüfung | `receipt.inspection_decide`, `receipt.return_to_vendor` | optional | aktiv | supervisor |  | Echte Wirkung: aktiv, die Einstellung inbound.qa_inspection bestimmt die Details. |
| 7 | Annahme abschließen | `receipt.close` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 8 | Differenzen klären | `receipt.resolve_discrepancy`, `asn.close_short` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |

| Auslöser | Etappe | Was er anlegt | Status | Wirkung |
|---|---|---|---|---|
| Einlagerung schon beim Annehmen bereit | Positionen annehmen | Einlagerungsaufgaben, die sofort nach dem Annehmen bereitstehen | eingeschaltet | Echte Wirkung: eingeschaltet, die Einstellung inbound.putaway_release bestimmt die Details. |
| Cross-Docking anbieten | Positionen annehmen | Wartet ein Auftrag auf das Angenommene, wird angeboten, es direkt in die Bereitstellung zu schicken | eingeschaltet | Nur zur Dokumentation. Entscheidet die Einstellung inbound.crossdock_mode. |

| Ereignis | Etappe | Wer es liest |
|---|---|---|
| `asn.created` | Lieferavis (ASN oder Bestellung) | abonnierte Webhooks (falls vorhanden) |
| `receipt.arrival_exception` | Wareneingang am Tor öffnen | abonnierte Webhooks (falls vorhanden) |
| `receipt.discrepancy` | Positionen annehmen | abonnierte Webhooks (falls vorhanden) |
| `inspection.created` | Positionen annehmen | abonnierte Webhooks (falls vorhanden) |
| `inspection.decided` | Qualitätsprüfung | abonnierte Webhooks (falls vorhanden) |
| `receipt.closed` | Annahme abschließen | abonnierte Webhooks (falls vorhanden) |
| `asn.discrepancies` | Annahme abschließen | abonnierte Webhooks (falls vorhanden) |

```mermaid
flowchart TD
  inicio(["Start: Wareneingang"])
  e0["1. Zeitfenster am Tor<br/>dock.schedule<br/>optional, Rolle supervisor"]
  e1["2. Lieferavis (ASN oder Bestellung)<br/>asn.create<br/>optional, Rolle supervisor"]
  e2["3. Wareneingang am Tor öffnen<br/>receipt.open<br/>Pflicht, Rolle operator"]
  e3["4. Positionen annehmen<br/>receipt.receive_line, receipt.receive_lpn, receipt.receive_unknown, receipt.refuse<br/>Pflicht, Rolle operator"]
  e4["5. Palette etikettieren (LPN)<br/>lpn.create, lpn.print<br/>optional, Rolle operator"]
  e5["6. Qualitätsprüfung<br/>receipt.inspection_decide, receipt.return_to_vendor<br/>optional, Rolle supervisor"]
  e6["7. Annahme abschließen<br/>receipt.close<br/>Pflicht, Rolle operator"]
  e7["8. Differenzen klären<br/>receipt.resolve_discrepancy, asn.close_short<br/>optional, Rolle supervisor"]
  fin(["Ende"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> fin
  d0{{"Einlagerung schon beim Annehmen bereit<br/>Einlagerungsaufgaben, die sofort nach dem Annehmen bereitstehen"}}
  e3 -.->|löst aus| d0
  d1{{"Cross-Docking anbieten<br/>Wartet ein Auftrag auf das Angenommene, wird angeboten, es direkt in die Bereitstellung zu schicken"}}
  e3 -.->|löst aus| d1
  v0[/"asn.created"/]
  e1 -.->|Ereignis| v0
  v1[/"receipt.arrival_exception"/]
  e2 -.->|Ereignis| v1
  v2[/"receipt.discrepancy"/]
  e3 -.->|Ereignis| v2
  v3[/"inspection.created"/]
  e3 -.->|Ereignis| v3
  v4[/"inspection.decided"/]
  e5 -.->|Ereignis| v4
  v5[/"receipt.closed"/]
  e6 -.->|Ereignis| v5
  v6[/"asn.discrepancies"/]
  e6 -.->|Ereignis| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4,e5,e7 opcional
```

<a id="proceso-acomodo"></a>

## Einlagerung (`acomodo`)

Von der Annahmezone zum Lagerplatz (modules/inbound-putaway.ts und core/putaway-rules.ts). Version ab Werk.

| # | Etappe | Befehle | Art | Status | Rolle | Bedingung | Wirkung |
|---|---|---|---|---|---|---|---|
| 1 | Vorschau und Freigabe | `receipt.release_putaway` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 2 | In die Zwischenzone bringen (zwei Schritte) | `putaway.confirm` | optional | aktiv | operator |  | Echte Wirkung: aktiv, die Einstellung inbound.putaway_two_step bestimmt die Details. |
| 3 | Am Lagerplatz bestätigen | `putaway.confirm`, `putaway.confirm_lpn` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 4 | Lagerplatz voll oder Pause | `putaway.report_full`, `putaway.pause` | optional | aktiv | operator |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |

| Auslöser | Etappe | Was er anlegt | Status | Wirkung |
|---|---|---|---|---|
| Aufgabe zum endgültigen Ziel | In die Zwischenzone bringen (zwei Schritte) | Beim Abstellen in der Zwischenzone entsteht die Aufgabe zum endgültigen Lagerplatz | eingeschaltet | Nur zur Dokumentation. Gehört zur Einlagerung in zwei Schritten: wird zusammen mit dieser Etappe ausgeschaltet. |

| Ereignis | Etappe | Wer es liest |
|---|---|---|
| `putaway.released` | Vorschau und Freigabe | abonnierte Webhooks (falls vorhanden) |
| `putaway.overflow` | Am Lagerplatz bestätigen | abonnierte Webhooks (falls vorhanden) |
| `putaway.no_location` | Lagerplatz voll oder Pause | abonnierte Webhooks (falls vorhanden) |

```mermaid
flowchart TD
  inicio(["Start: Einlagerung"])
  e0["1. Vorschau und Freigabe<br/>receipt.release_putaway<br/>optional, Rolle supervisor"]
  e1["2. In die Zwischenzone bringen (zwei Schritte)<br/>putaway.confirm<br/>optional, Rolle operator"]
  e2["3. Am Lagerplatz bestätigen<br/>putaway.confirm, putaway.confirm_lpn<br/>Pflicht, Rolle operator"]
  e3["4. Lagerplatz voll oder Pause<br/>putaway.report_full, putaway.pause<br/>optional, Rolle operator"]
  fin(["Ende"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"Aufgabe zum endgültigen Ziel<br/>Beim Abstellen in der Zwischenzone entsteht die Aufgabe zum endgültigen Lagerplatz"}}
  e1 -.->|löst aus| d0
  v0[/"putaway.released"/]
  e0 -.->|Ereignis| v0
  v1[/"putaway.overflow"/]
  e2 -.->|Ereignis| v1
  v2[/"putaway.no_location"/]
  e3 -.->|Ereignis| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e3 opcional
```

<a id="proceso-conteo-ciclico"></a>

## Permanente Inventur (`conteo_ciclico`)

Geplante Zählungen (ABC, nach Zone oder Artikel) und durch Ereignisse ausgelöste, mit Prüfung der Differenzen (modules/counts.ts). Version ab Werk.

| # | Etappe | Befehle | Art | Status | Rolle | Bedingung | Wirkung |
|---|---|---|---|---|---|---|---|
| 1 | Zählungen planen | `count.program_set`, `count.program_generate`, `count.plan_create` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 2 | Ereignisgesteuerte Zählungen | `count.trigger`, `count.scan_triggers` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 3 | Zählen | `count.submit` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 4 | Differenzen prüfen und übernehmen | `count.apply_variances`, `count.reject_variances` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |
| 5 | Den Plan abschließen | `count.plan_close` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |

| Auslöser | Etappe | Was er anlegt | Status | Wirkung |
|---|---|---|---|---|
| Lagerplatz beim Kommissionieren leer | Ereignisgesteuerte Zählungen | Conteo de la ubicación (empty_on_pick) | eingeschaltet | Echte Wirkung: eingeschaltet, die Einstellung count.event_triggers bestimmt die Details. |
| Saldo null | Ereignisgesteuerte Zählungen | Conteo de la ubicación (zero_balance) | eingeschaltet | Echte Wirkung: eingeschaltet, die Einstellung count.event_triggers bestimmt die Details. |
| Differenz beim Kommissionieren oder Nachschub | Ereignisgesteuerte Zählungen | Conteo de la ubicación (pick_variance) | eingeschaltet | Echte Wirkung: eingeschaltet, die Einstellung count.event_triggers bestimmt die Details. |
| Saldo unter Mindestbestand | Ereignisgesteuerte Zählungen | Conteo de la ubicación (below_min) | eingeschaltet | Echte Wirkung: eingeschaltet, die Einstellung count.event_triggers bestimmt die Details. |

| Ereignis | Etappe | Wer es liest |
|---|---|---|
| `count.triggered` | Ereignisgesteuerte Zählungen | abonnierte Webhooks (falls vorhanden) |
| `inventory.moved` | Differenzen prüfen und übernehmen | abonnierte Webhooks (falls vorhanden) |

```mermaid
flowchart TD
  inicio(["Start: Permanente Inventur"])
  e0["1. Zählungen planen<br/>count.program_set, count.program_generate, count.plan_create<br/>optional, Rolle supervisor"]
  e1["2. Ereignisgesteuerte Zählungen<br/>count.trigger, count.scan_triggers<br/>optional, Rolle supervisor"]
  e2["3. Zählen<br/>count.submit<br/>Pflicht, Rolle operator"]
  e3["4. Differenzen prüfen und übernehmen<br/>count.apply_variances, count.reject_variances<br/>Pflicht, Rolle supervisor"]
  e4["5. Den Plan abschließen<br/>count.plan_close<br/>optional, Rolle supervisor"]
  fin(["Ende"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Lagerplatz beim Kommissionieren leer<br/>Conteo de la ubicación (empty_on_pick)"}}
  e1 -.->|löst aus| d0
  d1{{"Saldo null<br/>Conteo de la ubicación (zero_balance)"}}
  e1 -.->|löst aus| d1
  d2{{"Differenz beim Kommissionieren oder Nachschub<br/>Conteo de la ubicación (pick_variance)"}}
  e1 -.->|löst aus| d2
  d3{{"Saldo unter Mindestbestand<br/>Conteo de la ubicación (below_min)"}}
  e1 -.->|löst aus| d3
  v0[/"count.triggered"/]
  e1 -.->|Ereignis| v0
  v1[/"inventory.moved"/]
  e3 -.->|Ereignis| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4 opcional
```

<a id="proceso-surtido-embarque"></a>

## Kommissionierung und Versand (`surtido_embarque`)

Vom Auftrag bis zum Lkw: Zuteilung, Welle, Kommissionierung, Packen, Verladen und Versand (modules/outbound*.ts, picking.ts, packing.ts und loads.ts). Version ab Werk.

| # | Etappe | Befehle | Art | Status | Rolle | Bedingung | Wirkung |
|---|---|---|---|---|---|---|---|
| 1 | Auftrag empfangen | `order.create` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |
| 2 | Bestand zuteilen | `order.allocate` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |
| 3 | Beladung planen | `load.create`, `load.assign` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 4 | Freigeben (pro Welle oder pro Auftrag) | `wave.plan`, `wave.release`, `order.release` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |
| 5 | Kommissionieren | `pick.confirm`, `pick.short`, `pick.location_empty`, `pick.substitute` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 6 | Packen | `pack.open`, `pack.add`, `pack.close`, `pack.finish` | optional | aktiv | operator |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 7 | Den Lkw beladen | `load.start`, `load.scan` | optional | aktiv | operator |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 8 | Plombe beim Abschließen der Beladung | `load.close` | optional | aktiv | supervisor |  | Echte Wirkung: aktiv, die Einstellung load.require_seal bestimmt die Details. |
| 9 | Versenden | `shipment.ship`, `load.ship` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |

| Auslöser | Etappe | Was er anlegt | Status | Wirkung |
|---|---|---|---|---|
| Etikett beim Schließen des Kartons | Packen | Schickt das Kartonetikett an den eingestellten Drucker | eingeschaltet | Echte Wirkung: eingeschaltet, die Einstellung devices.print_on_pack_close bestimmt die Details. |
| Nachschub vor dem Kommissionieren | Freigeben (pro Welle oder pro Auftrag) | Nachschubaufgaben für das, was die Welle braucht | eingeschaltet | Nur zur Dokumentation. Entscheidet die Wellenvorlage (Option „zuerst Nachschub“). |

| Ereignis | Etappe | Wer es liest |
|---|---|---|
| `order.created` | Auftrag empfangen | abonnierte Webhooks (falls vorhanden) |
| `wave.released` | Freigeben (pro Welle oder pro Auftrag) | abonnierte Webhooks (falls vorhanden) |
| `pick.short` | Kommissionieren | abonnierte Webhooks (falls vorhanden) |
| `order.line_short` | Kommissionieren | abonnierte Webhooks (falls vorhanden) |
| `load.closed` | Plombe beim Abschließen der Beladung | abonnierte Webhooks (falls vorhanden) |
| `load.shipped` | Versenden | abonnierte Webhooks (falls vorhanden) |
| `order.shipped` | Versenden | abonnierte Webhooks (falls vorhanden) |

```mermaid
flowchart TD
  inicio(["Start: Kommissionierung und Versand"])
  e0["1. Auftrag empfangen<br/>order.create<br/>Pflicht, Rolle supervisor"]
  e1["2. Bestand zuteilen<br/>order.allocate<br/>Pflicht, Rolle supervisor"]
  e2["3. Beladung planen<br/>load.create, load.assign<br/>optional, Rolle supervisor"]
  e3["4. Freigeben (pro Welle oder pro Auftrag)<br/>wave.plan, wave.release, order.release<br/>Pflicht, Rolle supervisor"]
  e4["5. Kommissionieren<br/>pick.confirm, pick.short, pick.location_empty, pick.substitute<br/>Pflicht, Rolle operator"]
  e5["6. Packen<br/>pack.open, pack.add, pack.close, pack.finish<br/>optional, Rolle operator"]
  e6["7. Den Lkw beladen<br/>load.start, load.scan<br/>optional, Rolle operator"]
  e7["8. Plombe beim Abschließen der Beladung<br/>load.close<br/>optional, Rolle supervisor"]
  e8["9. Versenden<br/>shipment.ship, load.ship<br/>Pflicht, Rolle supervisor"]
  fin(["Ende"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> e8
  e8 --> fin
  d0{{"Etikett beim Schließen des Kartons<br/>Schickt das Kartonetikett an den eingestellten Drucker"}}
  e5 -.->|löst aus| d0
  d1{{"Nachschub vor dem Kommissionieren<br/>Nachschubaufgaben für das, was die Welle braucht"}}
  e3 -.->|löst aus| d1
  v0[/"order.created"/]
  e0 -.->|Ereignis| v0
  v1[/"wave.released"/]
  e3 -.->|Ereignis| v1
  v2[/"pick.short"/]
  e4 -.->|Ereignis| v2
  v3[/"order.line_short"/]
  e4 -.->|Ereignis| v3
  v4[/"load.closed"/]
  e7 -.->|Ereignis| v4
  v5[/"load.shipped"/]
  e8 -.->|Ereignis| v5
  v6[/"order.shipped"/]
  e8 -.->|Ereignis| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e5,e6,e7 opcional
```

<a id="proceso-reabasto"></a>

## Nachschub (`reabasto`)

Kommissionierplätze aus dem Lagerbereich füllen: Minimum und Maximum, dringend und Fehlmenge an der Quelle (modules/replenish.ts). Version ab Werk.

| # | Etappe | Befehle | Art | Status | Rolle | Bedingung | Wirkung |
|---|---|---|---|---|---|---|---|
| 1 | Mindest- und Höchstbestandsregeln | `replenish.rule_set` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |
| 2 | Aufgaben erzeugen | `replenish.generate` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |
| 3 | Dringender Nachschub | `replenish.urgent` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 4 | Nachschub bestätigen | `replenish.confirm` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 5 | Fehlmenge an der Quelle | `replenish.short` | optional | aktiv | operator |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |

| Auslöser | Etappe | Was er anlegt | Status | Wirkung |
|---|---|---|---|---|
| Zählung der Quelle | Fehlmenge an der Quelle | Zählung des Quell-Lagerplatzes | eingeschaltet | Nur zur Dokumentation. Gesteuert durch den Auslöser „Differenz beim Kommissionieren oder Nachschub“ des Prozesses Permanente Inventur. |

| Ereignis | Etappe | Wer es liest |
|---|---|---|
| `replenish.no_source` | Aufgaben erzeugen | abonnierte Webhooks (falls vorhanden) |
| `count.triggered` | Fehlmenge an der Quelle | abonnierte Webhooks (falls vorhanden) |

```mermaid
flowchart TD
  inicio(["Start: Nachschub"])
  e0["1. Mindest- und Höchstbestandsregeln<br/>replenish.rule_set<br/>Pflicht, Rolle supervisor"]
  e1["2. Aufgaben erzeugen<br/>replenish.generate<br/>Pflicht, Rolle supervisor"]
  e2["3. Dringender Nachschub<br/>replenish.urgent<br/>optional, Rolle supervisor"]
  e3["4. Nachschub bestätigen<br/>replenish.confirm<br/>Pflicht, Rolle operator"]
  e4["5. Fehlmenge an der Quelle<br/>replenish.short<br/>optional, Rolle operator"]
  fin(["Ende"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Zählung der Quelle<br/>Zählung des Quell-Lagerplatzes"}}
  e4 -.->|löst aus| d0
  v0[/"replenish.no_source"/]
  e1 -.->|Ereignis| v0
  v1[/"count.triggered"/]
  e4 -.->|Ereignis| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e4 opcional
```

<a id="proceso-devoluciones"></a>

## Retouren (`devoluciones`)

Kundenretouren (RMA), Prüfung Stück für Stück, Vernichtung und Rücksendung an den Lieferanten (modules/returns.ts). Version ab Werk.

| # | Etappe | Befehle | Art | Status | Rolle | Bedingung | Wirkung |
|---|---|---|---|---|---|---|---|
| 1 | Retoure genehmigen (RMA) | `rma.create` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 2 | Am Retourentisch annehmen | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 3 | Prüfen | `rma.inspect` | optional | aktiv | operator |  | Echte Wirkung: aktiv, die Einstellung returns.inspection_required bestimmt die Details. |
| 4 | Vernichten oder an den Lieferanten zurück | `disposal.create`, `rtv.create`, `rtv.pick`, `rtv.ship` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 5 | Die Retoure abschließen | `rma.close` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |

| Ereignis | Etappe | Wer es liest |
|---|---|---|
| `rma.created` | Retoure genehmigen (RMA) | abonnierte Webhooks (falls vorhanden) |
| `rma.line_received` | Am Retourentisch annehmen | abonnierte Webhooks (falls vorhanden) |
| `rma.inspected` | Prüfen | abonnierte Webhooks (falls vorhanden) |
| `inventory.disposed` | Vernichten oder an den Lieferanten zurück | abonnierte Webhooks (falls vorhanden) |
| `rtv.shipped` | Vernichten oder an den Lieferanten zurück | abonnierte Webhooks (falls vorhanden) |
| `rma.closed` | Die Retoure abschließen | abonnierte Webhooks (falls vorhanden) |

```mermaid
flowchart TD
  inicio(["Start: Retouren"])
  e0["1. Retoure genehmigen (RMA)<br/>rma.create<br/>optional, Rolle supervisor"]
  e1["2. Am Retourentisch annehmen<br/>rma.receive_open, rma.receive_line, rma.receive_close<br/>Pflicht, Rolle operator"]
  e2["3. Prüfen<br/>rma.inspect<br/>optional, Rolle operator"]
  e3["4. Vernichten oder an den Lieferanten zurück<br/>disposal.create, rtv.create, rtv.pick, rtv.ship<br/>optional, Rolle supervisor"]
  e4["5. Die Retoure abschließen<br/>rma.close<br/>Pflicht, Rolle supervisor"]
  fin(["Ende"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  v0[/"rma.created"/]
  e0 -.->|Ereignis| v0
  v1[/"rma.line_received"/]
  e1 -.->|Ereignis| v1
  v2[/"rma.inspected"/]
  e2 -.->|Ereignis| v2
  v3[/"inventory.disposed"/]
  e3 -.->|Ereignis| v3
  v4[/"rtv.shipped"/]
  e3 -.->|Ereignis| v4
  v5[/"rma.closed"/]
  e4 -.->|Ereignis| v5
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e2,e3 opcional
```

<a id="proceso-traspasos"></a>

## Umlagerungen (`traspasos`)

Zwischen Lagern derselben Organisation, mit sichtbarem Bestand unterwegs (modules/transfers.ts). Version ab Werk.

| # | Etappe | Befehle | Art | Status | Rolle | Bedingung | Wirkung |
|---|---|---|---|---|---|---|---|
| 1 | Die Umlagerung anlegen | `inventory.transfer_create` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |
| 2 | Senden | `inventory.transfer_ship` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |
| 3 | Am Ziel annehmen | `inventory.transfer_receipt_start`, `inventory.transfer_receive` | Pflicht | aktiv | operator |  | Passiert immer: gehört zum System. |
| 4 | Abschließen und Differenzen erklären | `inventory.transfer_close` | Pflicht | aktiv | supervisor |  | Passiert immer: gehört zum System. |

| Auslöser | Etappe | Was er anlegt | Status | Wirkung |
|---|---|---|---|---|
| Zählung wegen Übermenge | Am Ziel annehmen | Zählung des Quell-Lagerplatzes bei Übermenge | eingeschaltet | Nur zur Dokumentation. Wird immer verlangt: Eine Übermenge ist fast immer ein Erfassungsfehler an der Quelle. |

| Ereignis | Etappe | Wer es liest |
|---|---|---|
| `transfer.shipped` | Senden | abonnierte Webhooks (falls vorhanden) |
| `transfer.received` | Am Ziel annehmen | abonnierte Webhooks (falls vorhanden) |
| `transfer.closed` | Abschließen und Differenzen erklären | abonnierte Webhooks (falls vorhanden) |

```mermaid
flowchart TD
  inicio(["Start: Umlagerungen"])
  e0["1. Die Umlagerung anlegen<br/>inventory.transfer_create<br/>Pflicht, Rolle supervisor"]
  e1["2. Senden<br/>inventory.transfer_ship<br/>Pflicht, Rolle supervisor"]
  e2["3. Am Ziel annehmen<br/>inventory.transfer_receipt_start, inventory.transfer_receive<br/>Pflicht, Rolle operator"]
  e3["4. Abschließen und Differenzen erklären<br/>inventory.transfer_close<br/>Pflicht, Rolle supervisor"]
  fin(["Ende"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"Zählung wegen Übermenge<br/>Zählung des Quell-Lagerplatzes bei Übermenge"}}
  e2 -.->|löst aus| d0
  v0[/"transfer.shipped"/]
  e1 -.->|Ereignis| v0
  v1[/"transfer.received"/]
  e2 -.->|Ereignis| v1
  v2[/"transfer.closed"/]
  e3 -.->|Ereignis| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
```

<a id="proceso-integraciones"></a>

## Integrationen und Ereignisse (`integraciones`)

Was über den Eingangskorb hereinkommt (jede Nachricht wird über ihre Zuordnung zu einem Befehl) und was über Webhooks aus der Outbox hinausgeht (modules/integrations.ts). Version ab Werk.

| # | Etappe | Befehle | Art | Status | Rolle | Bedingung | Wirkung |
|---|---|---|---|---|---|---|---|
| 1 | Nachrichtenzuordnung veröffentlichen | `mapping.publish` | Pflicht | aktiv | admin |  | Passiert immer: gehört zum System. |
| 2 | Nachricht im Eingangskorb empfangen | `order.create`, `asn.create`, `item.create` | Pflicht | aktiv | integration |  | Passiert immer: gehört zum System. |
| 3 | Fehlerhafte neu verarbeiten | `integration.reprocess` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 4 | Webhooks abonnieren | `webhook.subscribe` | optional | aktiv | admin |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |
| 5 | Bestandsabbild veröffentlichen | `inventory.publish_snapshot` | optional | aktiv | supervisor |  | Nur zur Dokumentation: Ausschalten, Rolle oder Bedingung ändern ändert nichts an dem, was das System tut. |

| Auslöser | Etappe | Was er anlegt | Status | Wirkung |
|---|---|---|---|---|
| Zustellung an Webhooks | Webhooks abonnieren | Jedes Ereignis der Outbox wird an die abonnierten Webhooks gesendet, mit Wiederholungen | eingeschaltet | Nur zur Dokumentation. Immer aktiv: wird über die Abonnements gesteuert (webhook.subscribe und webhook.deactivate). |

| Ereignis | Etappe | Wer es liest |
|---|---|---|
| `order.created` | Nachricht im Eingangskorb empfangen | abonnierte Webhooks (falls vorhanden) |
| `asn.created` | Nachricht im Eingangskorb empfangen | abonnierte Webhooks (falls vorhanden) |
| `item.created` | Nachricht im Eingangskorb empfangen | abonnierte Webhooks (falls vorhanden) |
| `inventory.snapshot` | Bestandsabbild veröffentlichen | abonnierte Webhooks (falls vorhanden) |

```mermaid
flowchart TD
  inicio(["Start: Integrationen und Ereignisse"])
  e0["1. Nachrichtenzuordnung veröffentlichen<br/>mapping.publish<br/>Pflicht, Rolle admin"]
  e1["2. Nachricht im Eingangskorb empfangen<br/>order.create, asn.create, item.create<br/>Pflicht, Rolle integration"]
  e2["3. Fehlerhafte neu verarbeiten<br/>integration.reprocess<br/>optional, Rolle supervisor"]
  e3["4. Webhooks abonnieren<br/>webhook.subscribe<br/>optional, Rolle admin"]
  e4["5. Bestandsabbild veröffentlichen<br/>inventory.publish_snapshot<br/>optional, Rolle supervisor"]
  fin(["Ende"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Zustellung an Webhooks<br/>Jedes Ereignis der Outbox wird an die abonnierten Webhooks gesendet, mit Wiederholungen"}}
  e3 -.->|löst aus| d0
  v0[/"order.created"/]
  e1 -.->|Ereignis| v0
  v1[/"asn.created"/]
  e1 -.->|Ereignis| v1
  v2[/"item.created"/]
  e1 -.->|Ereignis| v2
  v3[/"inventory.snapshot"/]
  e4 -.->|Ereignis| v3
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e3,e4 opcional
```

