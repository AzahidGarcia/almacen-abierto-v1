<!-- fuente: docs/procesos/devoluciones-vas.md d00f342acdf8 -->
# Retouren, Mehrwertdienste (VAS), Sets und 3PL-Abrechnung

[Español](../../procesos/devoluciones-vas.md) · [English](../../en/procesos/devoluciones-vas.md) · [简体中文](../../zh-CN/procesos/devoluciones-vas.md) · [日本語](../../ja/procesos/devoluciones-vas.md) · [Português](../../pt-BR/procesos/devoluciones-vas.md) · **Deutsch**

Block „vas“ von almacen-abierto. Dieses Dokument beschreibt die Prozesse so, wie
sie in der Lagerhalle gelebt werden, mit ihren Ausnahmen, wer sie ausführt und
was konfiguriert wird; danach, was das System vor dieser Arbeit hatte, was es
jetzt hat und was fehlt.

Von Grund auf geschrieben, aus Implementierungserfahrung und den am Ende
aufgeführten öffentlichen Quellen. Kein Text, keine Seite und kein Code eines
Anbieters wurde kopiert.

---

## 1. Prozesskatalog

### 1.1 Kundenretoure (RMA)

Eine Retoure hat drei Momente, die fast immer an verschiedenen Tagen und durch
verschiedene Personen stattfinden: Jemand **genehmigt**, jemand **nimmt an** und
jemand **prüft und entscheidet**. Ein WMS, das die drei in einer einzigen
Erfassung zusammenlegt (wie es vorher war), zwingt die Person, die den Karton
öffnet, über das finanzielle Schicksal des Stücks zu entscheiden, und hinterlässt
keine Spur davon, was genehmigt wurde und was tatsächlich ankam.

| Schritt | Rolle | Was passiert | Befehl |
|---|---|---|---|
| Genehmigen | Kundenservice oder Schichtleitung | Die RMA wird mit dem ursprünglichen Auftrag, Artikeln, Mengen, Grund und Gültigkeit angelegt. Es wird nicht mehr genehmigt als versendet wurde (abzüglich dessen, was schon in anderen RMA genehmigt ist). Eine genehmigte Seriennummer muss in diesem Auftrag hinausgegangen sein. | `rma.create` |
| Verlängern | Schichtleitung | Verspätet sich der Kunde, wird die Gültigkeit mit Grund verlängert (bleibt im Audit-Log). | `rma.extend` |
| Annehmen | Retourenbearbeitung (RF) | Scannt den Tisch und die RMA, dann jedes Stück: Artikel, Menge, Charge, MHD, Seriennummer und Zustand bei Ankunft (guter Zustand, offen, beschädigt). Geht bis zur Prüfung in Quarantäne. | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` |
| Prüfen und entscheiden | Qualitätsprüfung (RF oder Desktop) | Pro Stück oder Menge: wieder einlagern (verfügbar), aufbereiten (legt VAS-Arbeit an), an den Lieferanten zurück, vernichten oder in Quarantäne lassen. | `rma.inspect` |
| Abschließen | Automatisch oder Schichtleitung | Schließt sich selbst, wenn alles Genehmigte angekommen und geprüft ist; von Hand, wenn der Kunde nicht alles geschickt hat. Mit ungeprüften Stücken wird nicht abgeschlossen. Löst `rma.closed` mit dem Ergebnis pro Artikel aus. | `rma.close`, `rma.cancel` |
| Erstattung | Außerhalb des WMS | Vertrieb oder ERP erstattet, ersetzt oder lehnt ab, ausgelöst durch das Ereignis `rma.closed`. Das WMS verwaltet kein Kundengeld. | Ereignis |

**Varianten**

- *Mit Prüfung* (Apotheke, Elektronik, 3PL): Alles geht in Quarantäne.
- *Ohne Prüfung* (Nachbarschaftsladen, Basiskleidung): Was in gutem Zustand
  ankommt, geht direkt zurück in den verfügbaren Bestand, und die Einlagerung
  wird angelegt; Beschädigtes, Abgelaufenes oder mit unbekannter Seriennummer
  geht weiter in die Prüfung, auch wenn der Laden nicht prüft.
- *Ohne RMA* (Paket, das ohne Papiere ankommt): wird abgelehnt oder, wenn das
  Lager es erlaubt, als „blinde“ RMA angelegt, die sich nicht selbst schließt
  und die eine Schichtleitung prüft.
- *Ohne ursprünglichen Auftrag* (Thekenretouren, Kommission): nur, wenn die
  Einstellung es erlaubt.

**Ausnahmen in der Lagerhalle und was das System tut**

| Ausnahme | Verhalten | Test |
|---|---|---|
| Kommt ohne RMA an | Wird mit klarer Meldung abgelehnt; mit `returns.allow_without_rma` wird eine blinde RMA mit Position `SIN_RMA` angelegt. | `returns.test.ts` › sin RMA se rechaza… |
| Artikel, der nicht in der RMA steht | Wird abgelehnt: „leg es beiseite und lass die RMA korrigieren“. | › recibe lo autorizado… |
| Menge größer als genehmigt | Wird abgelehnt, mit der Angabe, wie viele noch anzunehmen sind. | › recibe lo autorizado… |
| Mehr genehmigen als versendet oder einen Artikel, der nicht im Auftrag war | Wird beim Anlegen der RMA abgelehnt. | › se autoriza contra el pedido original… |
| Auftrag nicht versendet | Es wird keine Retoure genehmigt. | › no autoriza devolver un pedido que no se ha embarcado |
| Außerhalb der Rückgabefrist | Die RMA verlangt die Freigabe einer anderen Person (wird nicht abgelehnt: Garantien und Schlüsselkunden sind geschäftliche Entscheidungen). | › fuera de plazo necesita la aprobación… |
| RMA abgelaufen (die Ware kam zu spät) | Die Annahme wird abgelehnt; eine Schichtleitung verlängert sie mit `rma.extend`. | › una RMA cerrada o vencida no recibe más |
| RMA abgeschlossen oder storniert | Die Annahme wird abgelehnt. | › una RMA cerrada o vencida… |
| Seriennummer, die nicht aus diesem Lager kam, in einem anderen Auftrag hinausging oder schon zurückgekommen war | Wird abgelehnt oder geht mit `returns.unknown_serial_action = quarantine` markiert hinein und kann nicht zurück in den verfügbaren Bestand. | › una serie que no salió de este almacén… |
| Abgelaufene Charge | Geht mit Markierung `expired` hinein; kann nicht wieder eingelagert werden; geht an den Lieferanten oder in die Vernichtung. | › un lote vencido entra marcado… |
| Gesperrte Charge (Rückruf) | Geht markiert hinein; kann nicht wieder eingelagert werden, solange sie gesperrt ist. | (Regel in `rma.inspect`) |
| Beschädigtes Stück | Geht als `damaged` hinein; wird nicht wieder eingelagert; wird aufbereitet, zurückgeschickt oder vernichtet. | › reacomodar regresa a disponible… una pieza dañada no |
| Geöffnete Verpackung | Wird je nach `returns.restock_opened` wieder eingelagert oder nicht (bei Apotheke und Lebensmitteln deaktivieren). | (Regel in `rma.inspect`) |
| Mehr prüfen als offen ist | Wird abgelehnt. | › reacomodar… Solo quedan 1 |
| Mit ungeprüften Stücken abschließen | Wird abgelehnt. | › no se cierra una RMA con piezas sin inspeccionar… |
| Eine RMA mit angenommener Ware stornieren | Wird abgelehnt: Sie wird abgeschlossen, nicht storniert. | › una RMA con mercancía recibida no se cancela |
| Erfassungsfehler bei Annahme oder Prüfung | Wird mit `movement.correct` korrigiert (Gegenbewegung, Kategorie menschlicher Fehler). Nichts wird gelöscht. | (vorhandener Befehl) |

### 1.2 Vernichtung (Scrap)

Bestand durch Vernichtung auszubuchen ist ein buchhalterischer Verlust und bei
Apotheke und Lebensmitteln ein regulierter Vorgang. Deshalb: **immer** Freigabe
durch eine andere Person, **immer** ein Nachweis (Methode, Zeuge und
Protokollnummer, Foto oder Zertifikat des Entsorgers) und nie aus „verfügbar“
(zuerst wird als beschädigt markiert, damit das Journal erklärt, warum es
hinausging).

| Schritt | Rolle | Befehl |
|---|---|---|
| Ein retourniertes Stück vernichten | Prüfung beantragt, Schichtleitung gibt frei | `rma.inspect` mit `disposition: destroy` |
| Beschädigten, in Quarantäne befindlichen oder gesperrten Bestand beliebiger Herkunft vernichten | Schichtleitung beantragt, eine andere Person gibt frei | `disposal.create` |
| Abfragen | Audit | `view.disposals` |

Getestete Ausnahmen: Ohne Nachweis wird nicht ausgeführt, auch wenn freigegeben
ist; wer beantragt, gibt nicht frei; aus „verfügbar“ wird abgelehnt; das
Lagerpersonal hat die Berechtigung nicht; die Nachweiszeile ist unveränderlich
(`returns.test.ts` › destruir…).

### 1.3 Rücksendung an Lieferanten (RTV)

| Schritt | Rolle | Was passiert | Befehl |
|---|---|---|---|
| Anlegen | Einkauf oder Schichtleitung | Lieferant, Genehmigungsnummer des Lieferanten, Grund und Positionen. Warnt (sperrt nicht), wenn heute nicht genug in Quarantäne/beschädigt/gesperrt ist. | `rtv.create` |
| Kommissionieren | Lagerpersonal | Von Lagerplätzen in Quarantäne, beschädigt oder gesperrt zum Versandtisch. **Behält den Status**: wird nie verfügbar und nie mit Verkaufsfähigem vermischt. | `rtv.pick` |
| Kommissionierung korrigieren | Schichtleitung | Bringt das Kommissionierte auf einen Lagerplatz mit demselben Status zurück. | `rtv.unpick` |
| Versenden | Versand | Verlässt das Lager (Bewegung `rtv`) und löst `rtv.shipped` aus, damit der Einkauf die Gutschrift einfordert. | `rtv.ship` |
| Stornieren | Schichtleitung | Wurde schon kommissioniert, wird verlangt, wohin es zurückgeht. | `rtv.cancel` |

Getestete Ausnahmen (`returns.test.ts` › devolución a proveedor): Kommissionieren
aus „verfügbar“ wird abgelehnt; Versenden ohne Kommissioniertes;
Teilversand ohne Genehmigung; Korrektur der Kommissionierung; eine versendete
RTV erneut versenden; Stornieren mittendrin bringt mit demselben Status zurück.

### 1.4 Sets: Zusammenbauen und Zerlegen

| Schritt | Rolle | Was passiert | Befehl |
|---|---|---|---|
| Stückliste | Produktentwicklung oder 3PL | Komponenten und Menge pro Set. Jede Änderung erzeugt eine Version; bereits angelegte Aufträge behalten ihre. Lehnt ab, dass ein Set sich selbst enthält, doppelte Komponenten und Zyklen. | `kit.bom_set` |
| Auftrag zum Zusammenbauen oder Zerlegen | Schichtleitung | Set, Menge und Station. Beim Zusammenbauen wird die Verfügbarkeit geprüft (ohne gesperrte Chargen), und Fehlmengen werden aufgelistet. | `kit.order_create` |
| Komponenten bereitstellen | Lagerpersonal (RF) | Von ihrem Lagerplatz zur Station; dort bleiben sie **gesperrt**, damit kein Auftrag sie nimmt. Lehnt gesperrte Chargen, fremde Komponenten und zu viel ab. | `kit.stage` |
| Korrigieren | Lagerpersonal | Bringt Komponenten von der Station zurück in den verfügbaren Bestand. | `kit.unstage` |
| Zusammenbauen | Lagerpersonal (RF) | Prüft zuerst, dass alles reicht (verbraucht nicht teilweise); dann eine Bewegung `kit_consume` pro Komponente/Charge und eine `kit_produce` für das Set. | `kit.build` |
| Zerlegen | Lagerpersonal | Verbraucht das Set und erzeugt die Komponenten (fragt bei chargengeführten Komponenten die Charge ab). | `kit.unbuild` |
| Mittendrin abbrechen | Schichtleitung | Das Zusammengebaute bleibt; was an der Station liegt, geht zurück in den verfügbaren Bestand. | `kit.order_cancel` |

Getestete Ausnahmen (`vas.test.ts` › armado de kits): Fehlmenge beim Anlegen (mit
Liste), gesperrte Charge beim Bereitstellen, fremde Komponente, zu viel,
Fehlmenge an der Station beim Zusammenbauen (ohne etwas zu verbrauchen), Charge,
die nach dem Bereitstellen an der Station gesperrt wird, Abbruch mittendrin,
abgeschlossener Auftrag nimmt nichts mehr an, Zerlegen ohne Charge.

### 1.5 VAS in Aufträgen

Etikettieren, neu etikettieren, als Geschenk verpacken, leichte Montage.
Geschieht **zwischen Kommissionierung und Packen**. Das typische Risiko ist, dass
der Auftrag gepackt wird und ohne den Dienst hinausgeht, den der Kunde bezahlt hat.

| Schritt | Rolle | Befehl |
|---|---|---|
| Anweisung zu einem Auftrag oder einer Position hinzufügen | Kundenservice / Schichtleitung | `vas.instruction_add` |
| Dienste, die der Kunde immer verlangt | Konfiguration pro Mandant (`vas.order_defaults`) | `vas.apply_defaults` (und automatisch beim Schließen des Kartons) |
| Die Arbeit erledigen | VAS-Personal | `vas.task_start`, `vas.task_complete` |
| Stornieren (der Kunde hat es gestrichen) | Schichtleitung | `vas.task_cancel` |
| Retouren aufbereiten | VAS-Personal; entscheidet Wiedereinlagerung (in Ordnung) oder Scrap (beschädigt) | `vas.task_complete` mit `outcome` |

Getestete Ausnahmen (`vas.test.ts` › VAS en pedidos): VAS für nicht
Kommissioniertes wird abgelehnt; der Karton schließt nicht mit offenem VAS (nennt
welchen und seinen Fortschritt); die Standard-VAS des Kunden werden von selbst
hinzugefügt und sperren; Stornieren braucht die Berechtigung der
Schichtleitung; zu einem gepackten oder versendeten Auftrag wird kein VAS
hinzugefügt; eine Aufbereitung wird nicht storniert (sie wird mit ihrem Ergebnis
abgeschlossen, damit das Stück nicht gesperrt bleibt).

### 1.6 3PL-Abrechnung pro Ereignis

Zusätzlich zu dem, was es schon gab (Einheit angenommen, eingelagert,
kommissioniert, Auftrag versendet, Karton gepackt, Einheit-Tag Lagerung, Einheit
retourniert):

| Position | Wie gezählt wird |
|---|---|
| `receive_pallet` | Jede angenommene Palette (LPN). |
| `receive_case` | Angenommene Einheiten ÷ Faktor des kleinsten Kartons des Artikels (aufgerundet). Hat der Artikel keinen Karton, gilt es nicht. |
| `pick_line` | Jede kommissionierte Auftragsposition aus versendeten Aufträgen. |
| `vas_task` / `vas_unit` | Jede abgeschlossene VAS-Aufgabe / jedes bearbeitete Stück. |
| `kit_unit` | Jedes zusammengebaute Set (Zerlegen zählt nicht als Zusammenbauen). |
| `rma_received` | Jede RMA mit angenommener Ware (Retourenbearbeitung). |
| `rtv_order` | Jede versendete Rücksendung an Lieferanten. |
| `disposal_unit` | Jedes vernichtete Stück. |

Tarife pro Mandant und mit Gültigkeit (`billing.rate_set`); dieselbe Tätigkeit
wird nie zweimal abgerechnet. Test: `vas.test.ts` › cobro 3PL por evento.

---

## 2. Konfiguration (mehrstufig)

| Einstellung | Standard | Ebenen | Wofür |
|---|---|---|---|
| `returns.allow_without_rma` | nein | Org, Lager, Mandant | Ohne Genehmigung als blinde RMA annehmen. |
| `returns.require_original_order` | ja | Org, Lager, Mandant | Versendeten Auftrag in der RMA verlangen. |
| `returns.window_days` | 30 (0 = ohne Grenze) | Org, Lager, Mandant | Außerhalb der Frist wird eine Freigabe verlangt. |
| `returns.rma_valid_days` | 30 | Org, Lager, Mandant | Gültigkeit der RMA, bis die Ware ankommt. |
| `returns.unknown_serial_action` | reject | Org … Artikel | Fremde Seriennummer: ablehnen oder markierte Quarantäne. |
| `returns.inspection_required` | ja | Org … Artikel | Laden, der nicht prüft. |
| `returns.restock_opened` | ja | Org … Artikel | Apotheke/Lebensmittel: Geöffnetes nicht wieder einlagern. |
| `kit.allow_create_with_shortage` | nein | Org, Lager, Mandant | Aufträge zum Zusammenbauen mit Fehlmengen anlegen (warnt). |
| `vas.order_defaults` | leer | Org, Lager, Mandant | VAS, die der Kunde in all seinen Aufträgen verlangt. |

Neue Berechtigungen: Die Schichtleitung hat `rma.*`, `rtv.*`, `kit.*`, `vas.*`,
`disposal.*`; das Lagerpersonal darf Retouren annehmen und prüfen, RTV
kommissionieren, Komponenten bereitstellen/zurückbringen, Sets zusammenbauen und
zerlegen und an VAS-Aufgaben arbeiten. Vernichtung, das Anlegen von
RMA/RTV/Aufträgen und Stornierungen gehören der Schichtleitung.

## 3. Herangezogene öffentliche Quellen

1. Microsoft Learn, Prozess für Kundenretouren (Genehmigung, Gründe, Verwendungsentscheid, Eingang, Quarantäne): https://learn.microsoft.com/en-us/training/modules/configure-manage-order-cash-dyn365-supply-chain-mgmt/7-customer-returns
2. Infios, Glossar zur Retourenbearbeitung im WMS: https://www.infios.com/en/knowledge-center/glossary/wms-returns-processing
3. Infios, Glossar zu Mehrwertdiensten: https://www.infios.com/en/knowledge-center/glossary/wms-value-added-services
4. Red Stag Fulfillment, Prozess der Rücksendung an Lieferanten (RTV): https://redstagfulfillment.com/return-to-vendor/
5. Oracle WMS Cloud, Konfiguration des Kitting-Prozesses (Montagestation, Arbeitsaufträge): https://docs.oracle.com/en/cloud/saas/warehouse-management/25d/owmol/configure-kitting-process.html
6. Racklify, Positionen der 3PL-Abrechnung (Annahme pro Palette/Karton, Kommissionierung pro Position, Kitting, Lagerung): https://racklify.com/encyclopedia/what-is-3pl-pricing-fee-types-how-theyre-calculated-and-common-line-items/

Sie dienten nur dazu, den Katalog der Prozesse und Ausnahmen abzugleichen;
Design, Namen und Text sind eigene.

## 4. Lückenmatrix

Stand „vorher“ gegen den Basis-Branch (`4703d90`); „nachher“ gegen diesen Branch.

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Retourengenehmigung (RMA) | Fehlt | Erfüllt | `rma.create`; Test "se autoriza contra el pedido original" |
| Prüfung gegen ursprünglichen Auftrag und versendete Menge | Fehlt (die Auftragsnummer war optional und wurde nicht geprüft) | Erfüllt | ebenso |
| Retoure außerhalb der Frist | Fehlt | Erfüllt (Freigabe) | Test "fuera de plazo…" |
| Annahme gegen RMA | Teilweise (`return.receive` ohne RMA, eine Position pro Befehl) | Erfüllt | `rma.receive_open/line/close`; RF-Ablauf „Retoure annehmen“ |
| Retoure ohne RMA (erlauben/ablehnen) | Fehlt (wurde immer angenommen) | Erfüllt | Test "sin RMA se rechaza…" |
| Artikel oder Menge passt nicht | Fehlt | Erfüllt | Test "recibe lo autorizado…" |
| Seriennummer, die nicht aus diesem Lager kam | Fehlt | Erfüllt (Ablehnung oder Quarantäne) | Test "una serie que no salió…" |
| Abgelaufene Charge | Fehlt | Erfüllt | Test "un lote vencido…" |
| Beschädigtes Stück | Teilweise (Status beschädigt) | Erfüllt (wird nicht wieder eingelagert) | Test "reacomodar… una pieza dañada no" |
| RMA abgeschlossen / abgelaufen | Fehlt | Erfüllt | Test "una RMA cerrada o vencida…" |
| Prüfung mit Verwendungsentscheid pro Stück | Fehlt (wurde bei der Annahme entschieden) | Erfüllt | `rma.inspect`; Seite Retouren; RF-Ablauf „Retoure prüfen“ |
| Wieder einlagern | Teilweise | Erfüllt | Test "reacomodar regresa a disponible…" |
| Aufbereiten (erzeugt VAS) | Fehlt | Erfüllt | Test "reacondicionar retiene la pieza…" |
| Vernichten mit Freigabe und Nachweis | Fehlt | Erfüllt | `disposal.create`, `rma.inspect`; Vernichtungstests |
| Quarantäne | Teilweise | Erfüllt | `rma.inspect` |
| Ergebnisereignis für die Erstattung | Teilweise (`return.received` pro Stück) | Erfüllt (`rma.closed` pro Artikel und Verwendungsentscheid) | Test "un lote vencido…" und "no se cierra una RMA…" |
| Rücksendung an Lieferanten (RTV) | Fehlt | Erfüllt | `rtv.*`; RTV-Tests |
| RTV-Kommissionierung ohne Vermischung mit Verfügbarem | Fehlt | Erfüllt | Test "surte desde retenido o dañado…" |
| Korrektur der RTV-Kommissionierung / Stornieren mittendrin | Fehlt | Erfüllt | RTV-Tests |
| Stückliste mit Versionen | Fehlt | Erfüllt | `kit.bom_set`; Test "lista de materiales" |
| Auftrag zum Zusammenbauen mit Fehlmengen | Fehlt | Erfüllt | Test "lista los componentes faltantes…" |
| Unveränderlicher Verbrauch und unveränderliche Erzeugung | Fehlt | Erfüllt | Test "arma: consume componentes…" |
| Komponente in gesperrter Charge | Fehlt | Erfüllt | Tests "lleva componentes…" und "un lote que se retiene después…" |
| Mittendrin abbrechen und Komponenten zurückgeben | Fehlt | Erfüllt | Test "cancelar a medias…" |
| Zerlegen (Dekit) | Fehlt | Erfüllt | Test "desarma un kit…" |
| VAS-Anweisungen in Aufträgen | Fehlt | Erfüllt | `vas.instruction_add`; Seite VAS-Arbeiten |
| VAS sperrt das Packen | Fehlt | Erfüllt mit angeschlossenem Haken (siehe §5) | Test "bloquea el cierre de la caja…" |
| Standard-VAS des Kunden | Fehlt | Erfüllt | Test "el VAS que el cliente pide siempre…" |
| Abrechnung pro Palette, Karton, Position, VAS, Set, RMA, RTV, Vernichtung | Fehlt | Erfüllt | Test "cobra tarimas y cajas recibidas…" |
| Abrechnung pro retournierter Einheit, Lagerung | Erfüllt | Erfüllt | (vorhanden) |
| Seiten für die Schichtleitung | Fehlt | Erfüllt | `/devoluciones`, `/trabajo-vas` (zu `pantallas.spec.ts` hinzugefügt) |
| RF-Abläufe | Fehlt | Erfüllt | `return_receive`, `return_inspect`, `kit_stage`, `kit_build`; Test "cada paso de los flujos nuevos existe…" |

## 5. Offen für eine weitere Runde (ehrlich gesagt)

1. **Die Packsperre in `pack.close` anschließen.** `outbound.ts` gehört zu einem
   anderen Block. Heute funktioniert die Sperre, indem `vasPackCloseGuard` als
   Schicht registriert wird (die Tests tun das). Um es fest zu verdrahten: am
   Anfang des Handlers von `pack.close`
   `await assertVasDoneForContainer(ctx, i.containerId)`, oder in
   `modules/index.ts` nach dem Registrieren von `vas` `r.extend('pack.close', vasPackCloseGuard)`.
   Nur eine der beiden Varianten verwenden.
2. **Standard-VAS werden spät angewendet.** Sie werden mit `vas.apply_defaults`
   oder beim Versuch, den Karton zu schließen, hinzugefügt. Ideal wäre beim
   Anlegen des Auftrags oder bei der Freigabe der Welle (Haken in
   `order.create`/`wave.release`, aus einem anderen Block).
3. **VAS-Aufgaben liegen in einer eigenen Tabelle** (`wms.vas_task`), nicht in
   der allgemeinen Warteschlange `wms.task`. Das funktioniert und sperrt, aber
   sie erscheinen nicht unter „Aufgaben“ und nicht in der Kennzahl für die
   Produktivität pro Person. Zum Vereinheitlichen müssen `task.kind` und
   `view.tasks` erweitert werden (aus einem anderen Block).
4. **Sets:** Beim Anlegen des Auftrags werden keine Komponenten reserviert (es
   wird nur die Verfügbarkeit geprüft); es werden keine Kommissionieraufgaben zur
   Station erzeugt (sie werden mit `kit.stage` gebracht); zwei Aufträge an
   derselben Station teilen sich den gesperrten Bestand einer Komponente;
   seriennummerngeführte Sets werden nicht unterstützt; Charge und MHD des Sets
   werden von Hand erfasst (richtig wäre, das nächstliegende MHD seiner
   Komponenten zu übernehmen); es gibt keine Chargengenealogie Komponente→Set.
5. **Retouren:** Es gibt keinen Grundkatalog (Freitext), keine Einstufung A/B/C,
   keinen Verwendungsentscheid „an den Kunden zurück“ (abgelehnte Garantie) und
   keine Erzeugung eines Ersatzauftrags (bleibt mit dem Ereignis dem ERP
   überlassen). Die Vernichtung lässt sich nicht aus dem RF beantragen (braucht
   einen Nachweis). Eine RTV stellt sich nicht von selbst aus dem als „rtv“
   Geprüften zusammen; sie wird mit `rtv.create` angelegt. Der frühere Befehl
   `return.receive` existiert weiter (gehört zu einem anderen Block): Er sollte
   durch den RMA-Ablauf ersetzt oder nur als „schnelle Retoure“ behalten werden.
6. **Abrechnung:** `receive_case` ist eine Näherung (es wird nicht gespeichert,
   mit welcher Verpackung gescannt wurde); es gibt keine monatlichen Minima,
   keine Tarife je VAS-Art und keine manuellen Positionen.
7. **E2E:** Playwright lief nicht lokal (es nutzt feste Ports und Datenbank, die
   sich die anderen gleichzeitig laufenden Blöcke teilen); die neuen Routen
   stehen schon in `pantallas.spec.ts`.
