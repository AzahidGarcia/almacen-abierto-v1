<!-- fuente: docs/procesos/carga.md f3d0c08f64ef -->
# Lkw-Beladung und Versand

[Español](../../procesos/carga.md) · [English](../../en/procesos/carga.md) · [简体中文](../../zh-CN/procesos/carga.md) · [日本語](../../ja/procesos/carga.md) · [Português](../../pt-BR/procesos/carga.md) · **Deutsch**

Block: Ladeplanung (Load Building), physische Beladung per Scan, Abschluss mit Plombe, Abfahrt, Dokumente und Versandavis.

Dieses Dokument ist aus der Erfahrung mit WMS-Implementierungen in der Lagerhalle geschrieben: was die Leute am Tor tun, was schiefgeht und was das System sagen muss, wenn es passiert. Die öffentlichen Quellen am Ende dienten nur dazu, den Prozess abzugleichen; kein Text, keine Seite und kein Code stammt von einem Anbieter.

## 1. Wo es im System liegt

- Modul `apps/server/src/modules/loads.ts` (Befehle `load.*` und Abfragen `view.loads`, `view.load`, `view.load_documents`).
- Druckbare Dokumente in `apps/server/src/modules/load-documents.ts`.
- 856 der vollständigen Beladung in `apps/server/src/integrations/x12-load.ts`, angebunden an die vorhandenen X12-856-Abonnements.
- Migration `050_loads.sql`: Tabellen `load`, `load_stop`, `load_order`, `load_container`.
- Seite `apps/web/src/pages/Cargas.tsx` (Menü Betrieb → Beladungen) und RF-Ablauf „Lkw beladen“ in `ui.ts`.
- Tests: `apps/server/test/loads.test.ts`.

Wichtige Designentscheidung: **Beladen bewegt keinen Bestand**. Das Gepackte bleibt auf seinem Bereitstellungsplatz, bis `load.ship` `shipment.ship` aufruft, das den Bestand ausbucht. So hinterlässt das Abbrechen oder Wiederöffnen einer Beladung keine Bewegungen, die rückgängig gemacht werden müssten, und das Journal geht weiter auf.

Zweite Entscheidung: **Ein Auftrag fährt vollständig in einer einzigen Beladung und an einem einzigen Stopp**. Die Zuweisung erfolgt pro Auftrag (auch wenn sie durch Scannen eines seiner Kartons angefordert wird), weil `shipment.ship` alles Kommissionierte des Auftrags versendet; einen Auftrag auf zwei Lkw aufzuteilen, würde den Bestand verfälschen. Siehe offene Punkte.

## 2. Prozesskatalog

### 2.1 Ladeplanung (Load Building)

Wer: Transportplanung oder Versandschichtleitung.

Was erfasst wird:
- Nummer der Beladung (automatisch `CAR-000001` oder die aus dem Transportsystem).
- Spediteur, Fahrer.
- Fahrzeugart: Kofferaufbau, Kühlkoffer, Pritsche oder Transporter, mit Gewichtskapazität (kg), Volumen (m³) und Palettenstellplätzen. Wird ein Grenzwert nicht erfasst, wird er nicht geprüft.
- Anhängernummer und Kennzeichen als Text. Ein freies Feld `trailer_id` bleibt, um es später mit der Hofsteuerung zu verknüpfen.
- Tor (Versand- oder Bereitstellungsplatz).
- Abfahrtsfenster (ab / spätestens).
- Stopps mit ihrer Lieferreihenfolge (1 wird zuerst beliefert). Stopps lassen sich hinzufügen und umsortieren.

Varianten:
- Verteiltour mit mehreren Stopps (Nachbarschaftsladen, Apotheke, Autoteile).
- Komplettladung an ein einziges Ziel (Distributionszentrum eines Kunden, 3PL).
- Transporter für die letzte Meile ohne Plombe (die Plombe wird per Einstellung optional).
- Planen vor dem Kommissionieren: Offene Aufträge werden zugewiesen, und das Gewicht wird aus dem Artikelgewicht geschätzt; sobald gepackt ist, zählt das tatsächliche Gewicht der Kartons.

Zuweisung: Aufträge an einen Stopp, per Nummer oder durch Scannen einer ihrer Ladeeinheiten. Bei der Zuweisung werden Gewicht, Volumen und Stellplätze neu berechnet und mit dem Fahrzeug verglichen.

Konfigurierbar (mehrstufig, `setting.set`):
- `load.capacity_rule`: `block` (Standard) oder `warn`, wenn das Fahrzeug überschritten wird.
- `load.allow_partial_orders`: ob ein nur teilweise kommissionierter Auftrag aufgeladen werden darf (pro Lager oder pro Mandant).

Ausnahmen bei der Planung:
| Ausnahme | Was das System tut |
|---|---|
| Abfahrtsfenster vertauscht | Lehnt ab: „Das Abfahrtsfenster endet, bevor es beginnt.“ |
| Tor, das kein Versandtor ist | Lehnt ab. |
| Stopp mit doppelter Reihenfolgenummer | Lehnt ab. |
| Auftrag schon in dieser oder einer anderen Beladung | Lehnt ab und nennt Beladung und Stopp. |
| Auftrag storniert oder schon versendet | Lehnt ab. |
| Auftrag mit derselben Nummer bei zwei Mandanten (3PL) | Verlangt die Zuweisung durch Scannen eines Kartons. |
| Gewicht, Volumen oder Stellplätze überschritten | Sperrt oder warnt je nach `load.capacity_rule`, mit der genauen Angabe („wiegt 20 kg, und der Kofferaufbau trägt 15 kg“). |
| Routenänderung (Reihenfolge der Stopps) | `load.stop_resequence` mit Grund; nur wenn noch nichts auf dem Lkw ist. |
| Einen Auftrag entfernen | `load.unassign` mit Grund; sind Kartons auf dem Lkw, müssen sie zuerst abgeladen werden. |

### 2.2 Physische Beladung (Scan)

Wer: Staplerfahrer oder Verlader mit dem Handscanner; die Schichtleitung kümmert sich um Ausnahmen.

RF-Ablauf „Lkw beladen“: die Beladung scannen, das Tor scannen und dann jeden Karton und jede Palette, die aufgeladen wird. Die gedruckte Ladeliste sagt, in welcher Reihenfolge aufgeladen wird und wo jede Ladeeinheit steht.

Goldene Regel: Die letzte Lieferung kommt ganz nach hinten in den Lkw (wird zuerst aufgeladen); die erste Lieferung bleibt an den Türen.

Ausnahmen in der Lagerhalle:
| Ausnahme | Was das System tut |
|---|---|
| Falsches Tor beim Start | Lehnt ab und nennt das Tor der Beladung. |
| Anderes Tor beim Scannen | Lehnt ab. |
| Ladeeinheit einer anderen Beladung | Lehnt ab: „gehört zur Beladung X (Stopp N): Lade sie nicht auf diesen Lkw.“ |
| Ladeeinheit auf einem anderen Lkw | Lehnt ab und nennt die Beladung. |
| Ladeeinheit ohne zugewiesene Beladung | Lehnt ab und verlangt, dass die Schichtleitung ihren Auftrag zuweist. |
| Ladeeinheit existiert nicht | Lehnt ab. |
| Offener Karton, Auftrag nicht vollständig gepackt, Auftrag nur teilweise kommissioniert oder storniert | Lehnt mit dem konkreten Grund ab. Teilweise ist nur mit `load.allow_partial_orders` erlaubt. |
| Doppelter Scan | Lehnt ab und sagt, um welche Uhrzeit und von wem es aufgeladen wurde. |
| Vertauschte Reihenfolge | Je nach `load.stop_sequence_rule`: `off`, `warn` (Standard, die Warnung wird im Scan gespeichert) oder `block`. |
| Etwas wurde versehentlich aufgeladen | `load.unload_container` mit Grund (Teilentladung); gespeichert werden wer, wann und warum. Mit `removeOrder` wird auch der Auftrag aus der Beladung genommen. |
| Der Lkw wechselt das Tor | `load.change_dock` mit Grund; das Geladene bleibt auf dem Lkw. |
| Das Fahrzeug wechselt mitten im Laden (Panne) | `load.change_vehicle` mit Grund; prüft die Kapazität gegen das neue Fahrzeug und markiert alles, was auf dem Lkw war, zum erneuten Scannen beim Umladen. |

Jede Ablehnung landet im Fehlerprotokoll (`command_failure`) mit der Person, die es versucht hat.

### 2.3 Abschluss mit Plombe

Wer: Versandschichtleitung (prüft und bringt die Plombe im Beisein eines Zeugen an).

- `load.close` prüft, dass alle Ladeeinheiten der zugewiesenen Aufträge auf dem Lkw sind und jeder Auftrag fertig ist.
- Die Plombe ist je nach `load.require_seal` Pflicht, muss `load.seal_pattern` erfüllen (regulärer Ausdruck, Standard `^[A-Z0-9-]{4,20}$`), wird in Großbuchstaben mit wer und wann gespeichert und darf weder in einer anderen Beladung wiederholt noch nach dem Brechen wiederverwendet werden.
- Beim Abschließen wird `load.closed` mit den Details pro Stopp ausgelöst.

Ausnahmen beim Abschluss:
| Ausnahme | Was das System tut |
|---|---|
| Nichts auf dem Lkw | Lehnt ab. |
| Ladeeinheiten fehlen oder ein Auftrag ist nicht fertig | Lehnt ab und listet auf, was fehlt. |
| Vereinbarter Teilabschluss | Mit `partialReason` wird die Freigabe einer anderen Person verlangt; nach der Freigabe werden die nicht aufgeladenen Aufträge aus der Beladung genommen. |
| Auftrag mit einigen Kartons auf und anderen neben dem Lkw beim Teilabschluss | Lehnt ab (ein geteilter Auftrag wird nicht versendet). |
| Auftrag nach der Zuweisung storniert, nichts auf dem Lkw | Wird beim Abschließen automatisch entfernt. |
| Plombe nicht erfasst, mit ungültigem Format, doppelt oder schon einmal gebrochen | Lehnt mit dem Grund ab. |
| Tatsächliches Gewicht übersteigt das Fahrzeug | Sperrt oder warnt je nach `load.capacity_rule`. |

### 2.4 Wiederöffnen, Abbrechen und Abfahrt

- `load.reopen`: nur abgeschlossene Beladungen, die noch nicht abgefahren sind; Grund und Freigabe durch eine andere Person. Die Plombe bleibt in der Historie als gebrochen (`voided_seals`).
- `load.cancel`: mit Grund; war schon etwas auf dem Lkw oder war sie abgeschlossen, wird eine Freigabe verlangt. Gibt die Aufträge für eine andere Beladung frei und liefert die Liste der Ladeeinheiten, die abgeladen und zur Bereitstellung zurückgebracht werden müssen (der Bestand wurde nie bewegt).
- `load.ship`: nur abgeschlossene Beladungen. Prüft, dass sich seit dem Abschluss nichts geändert hat (zum Beispiel ein neuer Karton für einen Auftrag der Beladung), und ruft `shipment.ship` mit `ctx.call` einmal pro Stopp und Mandant auf (jeder 3PL-Kunde bekommt seine Sendung, sein Avis und seine Abrechnung). Speichert die Sendungsnummern pro Stopp, markiert alles als versendet, berechnet die Verspätung in Minuten gegen das Fenster und löst `load.shipped` aus.

### 2.5 Dokumente

`view.load_documents` liefert HTML zum Drucken (oder zum Speichern als PDF aus dem Browser) und Klartext:
- Lademanifest: Kopf (Fahrzeug, Anhänger, Kennzeichen, Fahrer, Tor, Fenster, Plombe und wer verplombt hat), Ladeeinheiten pro Stopp mit Inhalt, Stückzahl, Gewicht und ob schon aufgeladen; Summen und leere Unterschriftsfelder.
- Carta Porte (mexikanischer Frachtbrief) / Bill of Lading: Absender, Empfänger und Adresse pro Stopp, Aufträge, Packstücke, Stückzahl, Gewicht, Beschreibung, Unterschriften von Absender, Spediteur und Empfänger. Mit dem Hinweis, dass es kein steuerlicher Beleg ist.
- Ladeliste für den Staplerfahrer: in umgekehrter Reihenfolge der Stopps, mit dem Bereitstellungsplatz jeder Ladeeinheit und einem Kästchen zum Abhaken.

Jede Angabe wird maskiert, bevor sie ins HTML kommt; die Vorschau auf der Seite wird in einem iframe ohne Skripte angezeigt.

### 2.6 Ereignisse und EDI

- `load.planned`, `load.container_unloaded`, `load.closed`, `load.reopened`, `load.shipped`, `load.cancelled`.
- `load.closed` und `load.shipped` enthalten die Details pro Stopp: Aufträge, Sendungsnummer, Ladeeinheiten mit Gewicht und Artikel mit Charge.
- Ein X12-856-Abonnement, das diese Ereignisse empfängt, schickt ein 856 der vollständigen Beladung (Hierarchie Sendung → Auftrag → Ladeeinheit → Artikel, mit TD1 für Packstücke und Gewicht, TD5 für den Spediteur, TD3 mit Anhänger und Plombe). Die Ereignisse `order.shipped` jedes Auftrags gehen weiter wie bisher hinaus (945 oder 856 pro Auftrag).

### 2.7 Berechtigungen

- Schichtleitung: `load.*`.
- Lagerpersonal: `load.start`, `load.scan`, `load.unload_container` (immer mit Grund) und die Abfragen zu Beladungen und Dokumenten.
- Migration 050 fügt diese Berechtigungen den Grundrollen bereits bestehender Organisationen hinzu.

## 3. Lückenmatrix

Stand vorher: gegen den Basis-Branch (`4703d90`). Stand nachher: dieser Branch.

| Prozess oder Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Beladung mit Spediteur, Fahrzeug, Kapazität, Anhänger/Kennzeichen, Tor, Fenster und Stopps anlegen | fehlt | erfüllt | `load.create`; Test "crea la carga con paradas…" |
| Anhänger mit dem Hof verknüpfbar | fehlt | teilweise | Text + `trailer_id` ohne Schlüssel; die Verknüpfung macht der Hof-Block |
| Stopps hinzufügen und umsortieren | fehlt | erfüllt | `load.stop_add`, `load.stop_resequence`; Planungstests |
| Aufträge per Nummer oder per Ladeeinheit zuweisen | fehlt | erfüllt | `load.assign`; Test "asigna pedidos por número o por contenedor…" |
| Planen vor dem Kommissionieren (geschätztes Gewicht) | fehlt | erfüllt | Derselbe Test (PL-3) |
| Auftrag in zwei Beladungen | fehlt | erfüllt | Eindeutiger Index + Meldung; derselbe Test |
| Kapazität nach Gewicht, Volumen und Stellplätzen (Warnung oder Sperre) | fehlt | erfüllt | `load.capacity_rule`; Test "valida la capacidad…" |
| Auftrag mit Grund entfernen | fehlt | erfüllt | `load.unassign`; Zuweisungstest |
| Stornierter Auftrag bei der Zuweisung | fehlt | erfüllt | Test "no asigna pedidos cancelados…" |
| Scan der physischen Beladung mit Fortschritt | fehlt | erfüllt | `load.start`, `load.scan`; Test "carga en orden inverso…" |
| Falsches Tor | fehlt | erfüllt | Derselbe Test und "cambia andén y unidad…" |
| Ladeeinheit einer anderen Beladung / nicht zugewiesen / nicht vorhanden | fehlt | erfüllt | Test "rechaza contenedores de otra carga…" |
| Ladeeinheit nicht fertig (offen, nicht gepackt, teilweise) | fehlt | erfüllt | Derselbe Test |
| Doppelter Scan | fehlt | erfüllt | Test "carga en orden inverso…" |
| Vertauschte Stoppreihenfolge (Warnung oder Sperre) | fehlt | erfüllt | `load.stop_sequence_rule`; derselbe Test |
| Auditierte Teilentladung | fehlt | erfüllt | `load.unload_container`; derselbe Test (Audit und Zeile mit Grund) |
| Fehlende Ladeeinheiten beim Abschluss | fehlt | erfüllt | Test "no deja cerrar con faltantes…" |
| Teilabschluss mit Grund und Freigabe durch eine andere Person | fehlt | erfüllt | Derselbe Test (Freigabe ausstehend, Selbstfreigabe abgelehnt) |
| Geteilter Auftrag beim Teilabschluss | fehlt | erfüllt (sperrt) | Derselbe Test |
| Torwechsel mitten im Laden | fehlt | erfüllt | `load.change_dock`; Test "cambia andén y unidad…" |
| Fahrzeugwechsel mitten im Laden | fehlt | erfüllt | `load.change_vehicle`; derselbe Test |
| Plombe als Pflicht, Format, wer und wann | fehlt | erfüllt | `load.close`; Test "carga en orden inverso…" |
| Plombe doppelt oder wiederverwendet | fehlt | erfüllt | Tests zu Abschluss und Wiederöffnen |
| Abgeschlossene Beladung mit Grund und Freigabe wieder öffnen | fehlt | erfüllt | `load.reopen`; Test "reabre una carga cerrada…" |
| Beladung abbrechen und Ladeeinheiten freigeben | fehlt | erfüllt | `load.cancel`; Test "cancela una carga…" |
| Auftrag nach der Zuweisung storniert | fehlt | erfüllt | Test "un pedido cancelado sin nada arriba…" |
| Versand mit Aufruf von `shipment.ship` pro Stopp und Mandant | teilweise (nur Versand pro Auftrag, ohne Beladung) | erfüllt | `load.ship`; Test "carga en orden inverso…" (Journal geht auf) |
| Änderungen nach dem Abschluss beim Versand erkannt | fehlt | erfüllt | `load.ship` prüft erneut; Test "al embarcar detecta lo que cambió…" |
| Verspätung gegenüber dem Abfahrtsfenster | fehlt | teilweise | `lateMinutes` im Ergebnis und im Ereignis; es gibt keine Warnung |
| Manifest, Carta Porte / BOL, Ladeliste in umgekehrter Reihenfolge | fehlt | erfüllt | `view.load_documents`; Test "genera manifiesto…" (einschließlich HTML-Maskierung) |
| Ereignis für abgeschlossene und versendete Beladung mit Details pro Stopp | fehlt | erfüllt | `load.closed`, `load.shipped`; Tests |
| EDI 856 der Beladung | teilweise (856 pro Auftrag) | erfüllt | `build856Load`; Test mit dem echten Ereignis |
| Seite für Beladungen | fehlt | erfüllt | `Cargas.tsx`, Route `/cargas`, in `pantallas.spec.ts` |
| RF-Ablauf Lkw beladen | fehlt | erfüllt | `ui.ts`; Test "el operador escanea…" |
| Berechtigungen je Rolle | fehlt | erfüllt | Derselbe Test (Lagerpersonal legt nicht an, schließt nicht ab, versendet nicht) |
| Zugriffsbereich nach Lager in Abfragen | fehlt | erfüllt | Derselbe Test (Benutzer eines anderen Lagers) |

## 4. Offen für eine weitere Runde (ehrlich)

1. **Auftrag auf mehrere Lkw aufgeteilt.** `shipment.ship` versendet alles Kommissionierte des Auftrags; deshalb lässt sich ein Auftrag weder auf mehrere Beladungen verteilen, noch lassen sich nur die aufgeladenen Kartons versenden. Es braucht einen Versand pro Ladeeinheit in `outbound.ts` (zuständig: Kommissionier-Block).
2. **Tatsächliches Volumen und tatsächliche Stellplätze.** Heute sind es Schätzungen, die die Planung erfasst. Es fehlt, dass das Packen beim Schließen des Kartons die Art der Ladeeinheit (Karton oder Palette) und die Maße erfasst (Block Kommissionierung/Packen); damit würde sich die Kapazität von selbst berechnen.
3. **Plombe pro Stopp** (mehrere Plomben auf einem Lkw mit Lieferungen, die unterwegs geöffnet werden) und Erfassung des Plombenbestands (Protokoll ausgegebener, verwendeter und gebrochener Plomben).
4. **Hof:** `trailer_id` mit der Anhängertabelle verknüpfen, Ein- und Ausfahrt über die Pforte, und die Beladung mit ihrem Zeitfenster am Tor (`dock_appointment`) verbinden. Das macht der Hof-Block; hier bleibt das Feld.
5. **Kühlfahrzeug:** Vorkühltemperatur des Aufbaus vor dem Laden erfassen und sperren, wenn sie nicht im Bereich liegt.
6. **Gewichtsverteilung pro Achse und Ladeplan** (vorne, Mitte, Türen). Heute wird nur die Reihenfolge nach Stopp kontrolliert.
7. **Waage und Nachweis:** Waagengewicht bei der Abfahrt, Fotos des verplombten Fahrzeugs.
8. **Steuerliche Carta Porte (CFDI mit Ergänzung):** Die Carta Porte, in Mexiko ein Frachtbrief in Form einer elektronischen Rechnung (CFDI), wird weder ausgestellt noch gestempelt; das Dokument ist ein Versanddokument. Die Anbindung an die Rechnungsstellung oder an einen PAC (zugelassener Zertifizierungsanbieter für CFDI) bleibt außen vor.
9. **Warnung bei verspäteter Beladung** gegenüber dem Abfahrtsfenster (heute wird sie nur beim Versand gemeldet).
10. **Zustellung des Beladungs-856 von Ende zu Ende:** Das Dokument wird getestet, indem es mit dem echten Ereignis erzeugt wird; die Zustellung per Webhook nutzt denselben Weg, den der Integrations-Block schon testet, aber es gibt keinen eigenen Test.
11. **Scannen ohne Verbindung:** Der Handscanner stellt `load.scan` in die Warteschlange, wenn kein Netz da ist (allgemeines Verhalten der RF-Engine). Wird der Scan beim Synchronisieren abgelehnt, kommt die Warnung zu spät; für die Beladung sollte eine Verbindung verlangt werden.
12. **Seitentests (Playwright)** liefen auf diesem Rechner nicht (es sind keine Browser installiert, und der Port wird geteilt); die Route `/cargas` wurde der Liste hinzugefügt, damit die Integration sie ausführt.

## 5. Herangezogene öffentliche Quellen

1. Supply Chain 24/7, "Plan trailer loading before warehouse picking" (Beladung nach Stopps in umgekehrter Reihenfolge, Bereitstellung pro Stopp, Fehlmengen prüfen, bevor der Lkw halb voll ist): https://www.supplychain247.com/article/plan-trailer-loading-before-warehouse-picking/loading_dock
2. Leitfaden zu Plombenverfahren nach CTPAT (wer die Plombe anbringt, Zeuge, Eintrag im Bill of Lading, Prüfung „ansehen, verifizieren, drehen, ziehen“, gebrochene Plomben und Kontrolle des Plombenbestands): https://www.cummins.com/sites/default/files/2024-07/CTPAT-Job-Aid-Seal-Security-Procedures-October-2021.pdf
3. Kanadische Grenzbehörde (CBSA), Verwendung von Frachtplomben (ISO 17712, Eintrag im Manifest, Abweichungen und Plombenprotokoll): https://cbsa-asfc.gc.ca/services/security-securite/business-affaires/ttp-pndc/pip-pep/seals-scelles-eng.html
4. NMFTA, "Everything you need to know about a bill of lading" (Felder und Funktionen des BOL): https://nmfta.org/everything-you-need-to-know-about-a-bill-of-lading/
5. Öffentlicher RF-Leitfaden eines kommerziellen WMS, Kapitel Versand (Anhänger öffnen, laden, entladen, mit Warnungen zu fehlenden Ladeeinheiten abschließen, Plombe pro Ziel): https://docs.oracle.com/cd/E12456_01/rwms/pdf/141/html/rf_ug/ch9_shipping.htm
6. BBVA México, "Carta Porte 3.1: qué es, quién debe emitirla y cómo cumplir" (Ergänzung des CFDI, Angaben zu Ware, Fahrzeug, Kennzeichen und Fahrer): https://www.bbva.com/es/mx/empresas/carta-porte-3-1-que-es-quien-debe-emitirla-y-como-cumplir-con-sus-requisitos/
7. NOM-012-SCT-2-2017, mexikanische Norm zu höchstzulässigen Gewichten und Abmessungen im Straßengüterverkehr (warum die Fahrzeugkapazität standardmäßig sperren sollte): https://platiica.economia.gob.mx/normalizacion/nom-012-sct-2-2017/
