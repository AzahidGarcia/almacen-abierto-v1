<!-- fuente: docs/procesos/escalas.md 3c130311c5e4 -->
# Betriebsgrößen: Laden, Einkaufszentrum und Lager

[Español](../../procesos/escalas.md) · [English](../../en/procesos/escalas.md) · [简体中文](../../zh-CN/procesos/escalas.md) · [日本語](../../ja/procesos/escalas.md) · [Português](../../pt-BR/procesos/escalas.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** was getestet wurde, um das System in einem Convenience-Shop, in einem Einkaufszentrum mit mehreren Mietern und in einem großen Lager zu nutzen, wie getestet wird und welche Zahlen herauskamen.
- **Direkt zu:** [2. Wie die drei Fälle arbeiten](#2-wie-die-drei-fälle-arbeiten) · [3. Wie jede Größe modelliert wurde](#3-wie-jede-größe-in-almacen-abierto-modelliert-wurde) · [6. Echte Ergebnisse](#6-echte-ergebnisse-auf-dieser-maschine) · [7. Was offen bleibt](#7-was-offen-bleibt-ehrlich-gesagt)

Frage des Projektinhabers: „Ist es getestet, um für einen Convenience-Shop,
für ein Einkaufszentrum und auch für ein Lager genutzt zu werden?“
Dieses Dokument antwortet mit dem, was wirklich getestet wurde, wie jetzt getestet wird und
welche Zahlen auf dieser Maschine herauskamen.

## 1. Was vor dieser Arbeit wirklich getestet war

Prüfung durch Lesen von `apps/server/src/demo/`, `apps/server/src/cli/bench.ts`
und `apps/server/test/` im Basis-Branch (Commit `4703d90`), ohne Code zu ändern.

**Demo mit fünf Branchen (`src/demo/niches.ts`, `seed.ts`, `simulate.ts`).**
Baut eine Organisation mit fünf Lagern auf (Autoteile, Lebensmittel mit
MHD, E-Commerce-3PL, gemischter Laden und Apotheke), alles mit Befehlen. Jedes
Lager ist winzig: 3 bis 5 Artikel und 30 bis 60 Lagerplätze. Der
Simulator spielt „Tage“ mit menschlichen Fehlern durch (falsch erfasste Menge, Einlagerung
an einem anderen Ort, Fehlmenge beim Kommissionieren, Zähldifferenzen), und `test/demo.test.ts`
prüft, dass es keine internen Fehler gibt und das Journal mit den Beständen übereinstimmt.
Was es zeigt: dass die Befehle reichen, um fünf Arten von Lagern aufzubauen und zu betreiben,
und dass menschliche Fehler ohne Löschen korrigiert werden. Was es nicht
zeigt: nichts zu Volumen, nichts zu Nebenläufigkeit, nichts zur Trennung zwischen
Mandanten.

- „Gemischter Laden“ (MIX) ähnelt einem Laden, wurde aber als Lager modelliert,
  das Aufträge an „Sucursal 1“ und „Sucursal 2“ kommissioniert, nicht als Laden, der
  von einem Distributionszentrum beliefert wird, seine Verkaufsfläche nachfüllt und verkauft. Es gibt keinen Verkauf,
  keinen Nachschub auf die Fläche, keine einzelne Person, die mit dem Handy alles erledigt.
- Die Branche E-Commerce-3PL hat zwei Mandanten (MARCA1 und MARCA2), aber alle
  Benutzer der Demo sehen alle Mandanten. Niemand hat getestet, dass ein Benutzer von
  MARCA2 nicht sieht, was MARCA1 gehört.
- Nichts ähnelt einem Einkaufszentrum (Mieter, die sich eine
  Rampe teilen, und Abrechnung pro Mieter).

**Performancetest (`src/cli/bench.ts`, `pnpm bench`).** Ein einziges Lager
mit 1.000 Lagerplätzen und 200 Artikeln, ein einziger Admin-Benutzer. Er misst:
10.000 Bewegungen mit 50 gleichzeitig (Bestände stimmen, Median der Antwortzeit), eine
Welle mit 2.000 Positionen, Prüfung von 50.000 Artikeln im Probelauf (werden nicht geschrieben) und
Prüfung von 100.000 Bestandszeilen im Probelauf. Was er zeigt: dass der Kern der
Bewegungen Nebenläufigkeit verkraftet, ohne aus dem Gleichgewicht zu geraten, und dass der Import
viel Volumen prüft. Was er nicht zeigt:

- 200 Artikel sind kein großes Lager: Die Abfragen der Seiten wurden nie mit
  Zehntausenden wirklich gespeicherter Artikel oder Lagerplätze gemessen
  (die 50.000 Artikel werden im Probelauf geprüft und bleiben nicht in der Datenbank).
- Er misst keine Seite (Abfragen `view.*`), nur einen Befehl.
- Die 50 „Lagerkräfte“ sind derselbe Admin; es gibt keine Aufgaben, die von
  verschiedenen Personen übernommen werden, und keine Kollisionen um dieselbe Aufgabe.
- Er hat keinen Szenarioparameter: Es gibt weder Laden noch Einkaufszentrum.

**Automatische Tests (`apps/server/test/`, 92 Fälle).** Sie decken Regeln pro
Modul mit minimalen Daten ab (ein Testlager mit 8 Lagerplätzen). Zum
Berechtigungsbereich gibt es nur zwei Fälle: Lagerpersonal, das auf WH1 beschränkt ist, bewegt in keinem anderen
Lager, und die Trennung zwischen Organisationen per RLS. Kein Test legt einen
auf Mandanten beschränkten Benutzer an (`ownerCodes`), obwohl `user.create` und
`user.set_scope` es erlauben.

**Was beim Lesen des Codes auffiel (vor dem Testen):**

- Der Bereich pro Mandant wird gespeichert (`wms.user_scope.owner_id`) und in den
  Akteur geladen, aber geprüft wird er nur von den Befehlen, deren `scope()` eine `ownerId` liefert
  (Lieferavis, Wareneingang, Aufträge, Bewegungskorrektur), und von zwei Abfragen
  (`view.inventory`, `view.orders`). `inventory.move`, `inventory.adjust`,
  `inventory.change_status`, die Zählungen, der Nachschub und die Abrechnung prüfen nur
  das Lager. Abfragen wie `view.movements`, `view.lookup`, `view.items`,
  `view.tasks`, `view.asns`, `view.receipts`, `view.count_results`,
  `view.billing` und die Kennzahlen filtern nicht nach Mandant.
- Fazit: Vor dieser Arbeit konnte in einem Einkaufszentrum mit Mietern im selben
  Lager ein Benutzer eines Mieters den Bestand eines anderen sehen und bewegen.
  Es funktionierte für ein Lager mit einem einzigen Mandanten oder für einen 3PL, bei dem das ganze
  Personal zum Logistikdienstleister gehört, nicht für Mieter mit eigenen Benutzern.

Kurze Antwort auf die Frage: Vor dieser Arbeit **nein**. Getestet waren
ein kleines Lager pro Branche und der Kern der Bewegungen mit
Nebenläufigkeit; weder Convenience-Shop noch Einkaufszentrum waren getestet, und das
große Lager nur im Kern, nicht auf den Seiten.

## 2. Wie die drei Fälle arbeiten

Zusammenfassung aus öffentlichen Quellen (Abschnitt 9) und aus dem, was man in
WMS-Implementierungen in der Halle sieht. Kein Text, keine Seite und keine Angabe stammt von einem
Softwareanbieter; die Größenangaben sind typische Bereiche, nicht die eines
bestimmten Unternehmens.

### 2.1 Convenience-Shop

Format unter 500 m² (die Branchendefinition spricht von weniger als
5.000 ft² und mindestens 500 SKU; ein typischer Laden führt 1.500 bis 4.000),
lange oder rund um die Uhr geöffnet, mit kleinem Lagerraum und Verkaufsfläche mit
Gondeln, Kühlschränken und Theke. Pro Schicht arbeiten eine oder zwei Personen,
mit einem Handy oder einem Handterminal.

| Prozess | Varianten | Ausnahmen in der Halle | Wer | Was konfiguriert wird |
|---|---|---|---|---|
| Annahme vom Distributionszentrum | Mit Avis (ASN) und Lieferung pro Behälter oder Karton; festes Lieferfenster | Fehl- oder Übermenge gegenüber dem Avis; beschädigter Karton; nicht erwarteter Artikel; der Fahrer hat es eilig, und es wird nicht alles gezählt | Filialleitung oder Aushilfe | Annahmetoleranz; in Quarantäne annehmen oder nicht |
| Annahme direkt vom Lieferanten (Brot, Milch, Limonaden, Snacks) | Ohne Avis (Blindannahme) mit dem Lieferschein des Fahrers; manchmal räumt der Lieferant ein | Kurzes oder abgelaufenes MHD (wird abgewiesen); Menge weicht vom Lieferschein ab; nicht zugelassenes Produkt; der Lieferant will Schwund mitnehmen | Filialleitung (wer annimmt, sollte zur Kontrolle nicht einlagern) | Charge und MHD pro Artikelklasse verlangen; Mindestrestlaufzeit zur Annahme |
| Einlagerung | Direkt an die Front der Gondel (Verderbliches) oder in den Lagerraum (Trockensortiment im Karton) | Passt nicht an die Front; falscher Lagerplatz; bleibt im Gang stehen | Aushilfe | Festplatz pro Artikel; bevorzugte Zonen pro Klasse |
| Nachschub auf die Fläche | Nach Minimum und Maximum der Front; per Rundgang pro Schicht | Im Lagerraum ist nichts da (echte Fehlmenge); ist da, wird aber nicht gefunden; zu viel nach vorn gebracht | Aushilfe | Minimum und Maximum pro Artikel und Front |
| Verkauf | Läuft über die Kasse; das WMS bekommt den Verkauf der Schicht zum Abbuchen | Verkauf von etwas, das laut System nicht auf der Fläche ist (Differenz); Rückgabe an der Kasse | Kassierer (außerhalb des WMS) | Verkauf nur von der Fläche, nicht aus dem Lagerraum |
| Zählungen | Tägliche permanente Inventur weniger Artikel; nach Kategorie; monatliche Gesamtzählung | Differenz; Nachzählung; Erfassungsfehler beim Zählen | Aushilfe zählt, Filialleitung gibt frei | Toleranz für Nachzählung; blinde Zählung |
| MHD und Schwund | Tägliche Prüfung dessen, was abläuft; Ausbuchung als Schwund oder Rücksendung an den Lieferanten | Von der Gesundheitsbehörde zurückgerufene Charge; beschädigtes oder gestohlenes Produkt | Filialleitung | FEFO; Mindestrestlaufzeit in Tagen pro Klasse |

### 2.2 Einkaufszentrum

Mehrere Läden (Mieter) in einer Immobilie. Lkw fahren über
kontrollierte Zufahrten und eine gemeinsame Rampe oder einen gemeinsamen Rangierhof ein, mit beschränkten Lieferfenstern,
die die Verwaltung festlegt; die Lagerräume der Ladenlokale sind klein und nicht dafür gebaut,
Ware zu lagern. Manche Einkaufszentren betreiben ein gemeinsames Lager oder Konsolidierungszentrum,
das für alle annimmt und an die Ladenlokale verteilt.

| Prozess | Varianten | Ausnahmen | Wer | Was konfiguriert wird |
|---|---|---|---|---|
| Zeitfenster und Annahme an der gemeinsamen Rampe | Zeitfenster pro Lieferfenster; Annahme durch Personal des Einkaufszentrums im Namen des Mieters; oder der Mieter nimmt an der Rampe an | Kommt ohne Zeitfenster; kommt für ein Ladenlokal, das nicht da ist; die Ware zweier Mieter landet an der Rampe zusammen | Rampenpersonal (des Einkaufszentrums) | Rampen und Zeiten; wer im Namen von wem annehmen darf |
| Lieferung ans Ladenlokal | Der Mieter holt an der Rampe ab und räumt in sein Ladenlokal ein; oder das Einkaufszentrum verteilt | Wird im Ladenlokal eines anderen eingeräumt; bleibt tagelang an der Rampe (Lagergebühr) | Personal des Mieters | Dass das Ladenlokal eines Mieters nur das Eigene annimmt |
| Betrieb des Ladenlokals | Wie im Laden: Nachschub, Verkauf, Zählung, Schwund | Wie im Laden | Personal des Mieters | Dasselbe wie im Laden, pro Mieter |
| Vertraulichkeit | Jeder Mieter sieht nur seinen Bestand, seine Wareneingänge und seine Abrechnung | Ein Benutzer eines Ladenlokals sieht, bewegt oder zählt das eines anderen; eine Filialleitung gibt das eines anderen frei | Verwaltung des Einkaufszentrums | Bereich jedes Benutzers pro Mandant |
| Abrechnung an Mieter | Für Annahme, Lagerung (Tage an der Rampe oder im gemeinsamen Lager), Bewegungen | Abrechnung über Kreuz; doppelte Abrechnung | Verwaltung | Tarife pro Mieter und Leistung |

### 2.3 Lager oder Distributionszentrum

Zehntausende Artikel und Lagerplätze; die Erstmigration kommt aus
Dateien; Warenausgänge werden in Wellen (oder im laufenden Fluss) gebündelt und von
Dutzenden Personen gleichzeitig aus derselben Aufgabenwarteschlange kommissioniert. Die Faustregel des
Handwerks: Die Kommissionierung macht mehr als die Hälfte der Betriebskosten aus, und den größten
Teil seiner Zeit läuft der Kommissionierer, deshalb zählen die Wegreihenfolge
und die Einlagerung nach Umschlag.

| Prozess | Varianten | Ausnahmen | Wer | Was konfiguriert wird |
|---|---|---|---|---|
| Migration | Artikel, Lagerplätze, Bestände und Regeln per Datei, im Probelauf geprüft | Fehlerhafte Zeilen; halb fertiger Import; zurücksetzen | Implementierung | Ladereihenfolge; Freigabe der Bestände |
| Annahme in großen Mengen | Mehrere Lieferavise an mehreren Toren gleichzeitig | Wie oben, in großem Volumen | Warenannahme | Toleranzen; Tore |
| Wellen | Einzelauftrag, Batch, pro Zone; Welle pro Spediteur oder pro Annahmeschluss | Fehlmenge in einer Zone hält die Welle an; die Welle schließt nicht; zwei Personen übernehmen dieselbe Aufgabe | Schichtleitung plant; Kommissionierer führen aus | Wellengröße; Kommissioniermethode |
| Gleichzeitige Kommissionierung | 20 bis 100 Personen auf derselben Warteschlange | Kollision um dieselbe Aufgabe; Fehlmenge; leerer Lagerplatz | Kommissionierer | Wer was übernehmen darf |
| Nachschub | Nach Minimum und Maximum nach der Welle | Quelle ohne Bestand | Staplerfahrer | Regeln pro Front |
| Seiten | Bestand, Aufgaben, Aufträge, Kennzahlen bei großem Volumen | Langsame oder riesige Seiten | Alle | Paginierung und Filter |

## 3. Wie jede Größe in almacen-abierto modelliert wurde

Code: `apps/server/src/demo/escalas.ts`. Alles wird mit Befehlen aufgebaut und
betrieben (Katalog, Anfangsbestände und Nachschubregeln per Migrationsstapel,
wie in einer echten Implementierung).

- **Laden** (Lager `TDA`): `REC-01` (Annahmetür), `MERMA-01`,
  `CAJA-01` (Abgang durch Verkauf), Lagerraum `T-…` (64 bis 256 Lagerplätze) und
  Verkaufsfläche als Kommissionierplätze nach Gondel, Abschnitt, Ebene und
  Front (1.000 bis volle Größe). Jeder Artikel hat seine feste Front, ein
  Minimum und ein Maximum. Einstellungen: Verkauft wird nur von der Fläche
  (`outbound.allow_pick_from_storage = false` im Lager); Trockensortiment wird
  im Lagerraum zusammengelegt eingelagert und Verderbliches (Klasse mit FEFO und
  Mindestrestlaufzeit) direkt an seine Front. Zwei Benutzer: Filialleitung (Schichtleitung)
  und Aushilfe (Lagerpersonal). Der Verkauf der Schicht kommt als Auftrag herein, der über die
  Kasse hinausgeht; so würde ihn die Kasse per Integration schicken.
- **Einkaufszentrum** (Lager `PLZ`): gemeinsame Rampe (`MUE-01…`), gemeinsamer Ausgang und ein
  Ladenlokal pro Mieter (Zone `L01…` mit Lagerraum und Fläche). Jeder Mieter ist
  ein Mandant des Bestands (`owner`). Sein Ladenlokal nimmt nur das Eigene an
  (`inventory.location_owner_codes` in der Zone), und das Eigene wird in seinem
  Ladenlokal eingelagert (`inbound.putaway_zone_codes` beim Mandanten). Benutzer: Verwaltung
  des Einkaufszentrums (Schichtleitung, alle Mandanten), Rampenpersonal (Lagerpersonal,
  alle Mandanten) und pro Mieter eine Lagerkraft und eine Filialleitung, beschränkt auf
  ihren Mandanten mit `ownerCodes`. Tarife pro Mieter für Annahme und Lagerung.
- **Lager** (Lager `CDA`): Tore, Versand, Palettenregal `S…` (16.000
  Lagerplätze) und Stückkommissionierung `P…` (4.000), 50.000 Artikel, Bestände und
  4.000 Nachschubregeln per Migration geladen, eine Schichtleitung und 50
  Lagerkräfte.

So wird es ausgeführt:

```
pnpm seed:escala tienda|plaza|almacen            # Demo in eigener Organisation
pnpm seed:escala tienda -- --ci --dia            # klein und mit einem Betriebstag
pnpm bench -- --escenario tienda|plaza|almacen   # Performance in voller Größe
BENCH_SCALE=0.1 pnpm bench -- --escenario plaza  # kurze Version für die CI
```

## 4. Was im System geändert wurde, damit die drei Größen funktionieren

Die Tests des Einkaufszentrums schlugen gegen den Basis-Branch fehl (7 von 8 Tests des
Einkaufszentrums; während des „Tages“ konnten Mieter Aufgaben anderer übernehmen und
abschließen). Die Änderungen, alle klein und kommentiert:

1. **Abfragen in der Datenbank nach Mandant getrennt**
   (`db/migrations/090_owner_rls.sql`, `core/queries.ts`). Hat der Benutzer nicht
   alle Mandanten, setzt jede Abfrage `wms.owner_ids`, und einschränkende
   RLS-Policies nur zum Lesen filtern Artikel, Bestände,
   Bewegungen, Aufgaben, Lieferavise, Wareneingänge, Aufträge, Zählergebnisse,
   Tarife, Belastungen, Lagerbestands-Snapshots und den Mandantenkatalog. So kann keine
   heutige oder künftige Seite den Filter vergessen; auch die Kennzahlen
   (`view.kpis`) gelten pro Mieter. Die Befehle nutzen diese Regel absichtlich
   nicht: Sie müssen das Physische anderer sehen (Kapazität und Mischung auf einem
   gemeinsam genutzten Lagerplatz).
2. **Bewegungen mit Bereich pro Mandant** (`core/owner-scope.ts`, aufgerufen von
   `applyMovement`). Jede Bewegung prüft, dass der Mandant im Bereich der
   ausführenden Person liegt, sodass kein Befehl (heutiger oder neuer) Bestand eines anderen bewegt, korrigiert, einlagert,
   kommissioniert, nachfüllt oder zählt. Neue Einstellung
   `inventory.location_owner_codes` (Organisation, Lager, Zone, Lagerplatz):
   Das Ladenlokal eines Mieters nimmt keinen Bestand eines anderen an; leer = ohne
   Einschränkung (die Rampe).
3. **Gezielte Lücken im Bereich geschlossen**: Aufgaben (`task.claim/release/assign/cancel`
   prüfen den Mandanten der Aufgabe), `count.submit` (vergleicht nur mit dem
   Bestand der Mandanten der zählenden Person und nimmt keine Artikel anderer an; vorher erzeugte ein
   Mieter, der die Rampe zählte, „Fehlmengen“ beim Nachbarn),
   `replenish.generate` (nur Regeln seiner Mandanten), `receipt.open` (ohne angegebenen
   Mandanten wird der einzige Mandant des Benutzers genutzt; prüft den Bereich) und `receipt.close`,
   `wave.plan` (nur Aufträge seiner Mandanten), `shipment.ship` (prüft jeden
   Auftrag, nicht nur den ersten), `billing.run` und `billing.rate_set` (pro Mandant)
   und `approval.decide` (eine auf bestimmte Mandanten beschränkte freigebende Person gibt nichts
   für jemanden frei, der andere berühren kann).
4. **Nebenläufigkeitsfehler bei Wellen** (`modules/outbound.ts`): Bestätigten zwei
   Lagerkräfte gleichzeitig die letzten beiden Aufgaben, sah jede die
   der anderen als offen, und die Welle blieb für immer „freigegeben“. Gefunden hat es
   der Lagertest mit mehreren Lagerkräften (schlug in 1 von 3 Läufen fehl).
   Jetzt wird die Welle gesperrt, bevor geprüft wird, ob sie fertig ist.
5. **Bestand auf dem Handy** (`apps/web/src/pages/Operations.tsx`): Mit 4.000
   Artikeln lud die Bestandsseite 500 Bestände (164 KB). Auf
   schmalen Bildschirmen lädt sie jetzt 100; für den Rest gibt es die Suche.

## 5. Lückenmatrix

Stand „vorher“ gegen den Basis-Branch (`4703d90`); „nachher“ mit Nachweis.
Tests in `apps/server/test/escalas.test.ts` (reduzierte Größe, läuft in der CI).

| Prozess oder Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Laden: Annahme vom Distributionszentrum mit Lieferavis | erfüllt (im Laden nicht getestet) | erfüllt | `diaTienda` Schritt 1; Test „un día completo…“ |
| Laden: Direktlieferant ohne Avis, mit Charge und MHD | erfüllt (im Laden nicht getestet) | erfüllt | `diaTienda` Schritt 2 |
| Laden: Verderbliches direkt an die Front, Trockensortiment in den Lagerraum | teilweise (man musste Einstellungen zu kombinieren wissen) | erfüllt, pro Klasse konfiguriert | `seedTienda` (`inbound.putaway_strategy`/`putaway_zone_codes` pro Klasse) |
| Laden: Nachschub auf die Fläche nach Minimum und Maximum | erfüllt (im Laden nicht getestet) | erfüllt | `reabastecido > 0` im Test |
| Laden: Verkauft wird nur von der Fläche | teilweise (Einstellung existierte, nicht getestet) | erfüllt | Test: kein `pick` von einem Lagerplatz, der nicht zur Fläche gehört |
| Laden: Verkauf über die Kasse | fehlt (es gibt keinen Befehl „Verkauf“) | teilweise: Der Verkauf der Schicht kommt als Auftrag herein und geht über die Kasse hinaus | `diaTienda` Schritt 4; siehe offene Punkte |
| Laden: Zählung mit Differenz, Nachzählung und Zählkorrektur | erfüllt | erfüllt | `reconteo = 1`, `count_variance = 1` |
| Laden: Schwund wegen MHD | erfüllt | erfüllt | `shrinkage = 1` |
| Laden: Erfassungsfehler ohne Fehlmenge korrigiert | erfüllt | erfüllt | `human_error ≥ 2` |
| Laden: Seiten auf dem Handy mit 4.000 Artikeln | nicht gemessen | erfüllt: alle p95 < 300 ms | Abschnitt 6.1 |
| Einkaufszentrum: Mieter als Mandant mit beschränkten Benutzern | teilweise (ließ sich konfigurieren, nichts beachtete es) | erfüllt | Test „se monta con un dueño…“ |
| Einkaufszentrum: Ein Mieter sieht in keiner Abfrage, was einem anderen gehört | fehlt | erfüllt (RLS pro Mandant) | Test „ninguna consulta…“ (10 Abfragen, Lagerkraft und Filialleitung) und „por la API HTTP…“ |
| Einkaufszentrum: sieht an der gemeinsamen Rampe nur das Eigene | fehlt | erfüllt | Test „comparten muelle…“ (`view.inventory` und `view.lookup` von `MUE-01`) |
| Einkaufszentrum: bewegt, korrigiert und ändert keinen Status bei Fremdem | fehlt | erfüllt | Test „un inquilino no mueve…“ |
| Einkaufszentrum: übernimmt und bestätigt keine Aufgaben anderer | fehlt | erfüllt | derselbe Test (`task.claim`, `putaway.confirm`) |
| Einkaufszentrum: nimmt nicht im Namen anderer an und schließt deren Annahme nicht ab | fehlt | erfüllt | derselbe Test (`receipt.open`, `receipt.close`) |
| Einkaufszentrum: Blindannahme ohne Mandant läuft auf den Mieter | fehlt (lief auf den Standardmandanten) | erfüllt | derselbe Test |
| Einkaufszentrum: zählt nicht, was anderen gehört, und erzeugt dort keine Differenzen | fehlt | erfüllt | derselbe Test (`count.submit`) |
| Einkaufszentrum: Welle und Versand nehmen nur die eigenen Aufträge | fehlt | erfüllt | derselbe Test (`wave.plan`, `shipment.ship`) |
| Einkaufszentrum: sein Bestand kommt nicht ins Ladenlokal eines anderen | fehlt | erfüllt (`inventory.location_owner_codes`) | derselbe Test |
| Einkaufszentrum: Eine Filialleitung gibt nichts für einen anderen Mieter frei | fehlt | erfüllt | Test „el encargado de un inquilino no aprueba…“ |
| Einkaufszentrum: Abrechnung getrennt pro Mieter, und niemand startet die eines anderen | teilweise (Abrechnung pro Mandant existierte; ohne Bereich) | erfüllt | Test „el cobro sale separado…“ |
| Einkaufszentrum: 50 Mieter, 20 Personen gleichzeitig | nicht gemessen | erfüllt (p95 85 ms) | Abschnitt 6.2 |
| Lager: Migration von 50.000 Artikeln und Beständen | teilweise (nur Probelauf mit 50.000) | erfüllt, wirklich geschrieben | Abschnitt 6.3 |
| Lager: mehrere Lagerkräfte auf derselben Warteschlange ohne Kollisionen | fehlt (es gab keine „nächste Aufgabe“) | erfüllt mit `task.next` (0 Kollisionen bei 50 gleichzeitig) | Test „recibe ASN, libera una ola…“; Abschnitt 6.3 |
| Lager: Die Welle wird bei gleichzeitiger Kommissionierung abgeschlossen | Fehler (Race Condition) | erfüllt | derselbe Test; `outbound.ts` `maybeCompleteWave` |
| Lager: Seiten mit 50.000 Artikeln und 20.000 Lagerplätzen | nicht gemessen | erfüllt (p95 ≤ 240 ms) | Abschnitt 6.3 |
| Lager: 50 Lagerkräfte kommissionieren gleichzeitig | nicht gemessen | erfüllt nach den Anpassungen aus Abschnitt 6.4 | Abschnitt 6.3 und 6.4 |
| Laden: Bestand auf dem Handy mit 4.000 Artikeln | 500 Bestände, 164 KB | 100 Bestände auf schmalem Bildschirm | `apps/web/src/pages/Operations.tsx` |

## 6. Echte Ergebnisse auf dieser Maschine

Maschine: 4 Kerne, 15 GB RAM, Postgres 16 auf derselben Maschine wie die
App; gleichzeitig liefen andere Agenten mit ihren Tests (die Last erreichte
33 während des ersten Laufs für das Lager), daher sind die Zeiten
konservativ und schwanken zwischen den Läufen. Ausgeführt wurde mit
`pnpm bench -- --escenario tienda|plaza|almacen` am 19.12.2026, schon mit den
Änderungen aus Abschnitt 4 und denen zur Performance (Indizes und RLS, Abschnitt 6.4).

### 6.1 Convenience-Shop (4.000 Artikel, 1.000 Fronten, 1 Handy)

| Test | Ergebnis | Ziel | Erfüllt |
|---|---|---|---|
| Den Laden per Migration aufbauen (Katalog, 8.000 Bestände, 4.000 Nachschubregeln) | 54 s | < 5 min | ja |
| Ein Tag mit zwei Personen | 7 s, 1.266 Befehle: 300 Positionen vom Distributionszentrum, 30 vom Direktlieferanten, 330 Einlagerungen, 250 Kommissionierungen für den Verkauf, 220 Nachschübe, 121 gezählte Lagerplätze (mit Nachzählung), 1 Schwund wegen MHD, 1 Korrektur | ohne Fehler | ja |
| Befehle des Tages | Median 3 ms, p95 28 ms, Maximum 558 ms | p95 < 300 ms | ja |
| Seiten auf dem Handy (21 Abfragen, je 20-mal) | die langsamste: Bewegungen, p95 46 ms; vollständiger Bestand p95 33 ms, aber 164 KB | alle p95 < 300 ms | ja |

### 6.2 Einkaufszentrum (50 Mieter, 4.000 Artikel, 102 Benutzer, 20 gleichzeitig)

| Test | Ergebnis | Ziel | Erfüllt |
|---|---|---|---|
| Das Einkaufszentrum aufbauen (50 Ladenlokale, Tarife, Benutzer, Katalog, Bestände und Regeln) | 62 s | < 5 min | ja |
| Tag der 50 Mieter, 20 arbeiten gleichzeitig an der gemeinsamen Rampe | 3,7 s, 1.950 Befehle; Median 24 ms, p95 85 ms, Maximum 232 ms | p95 < 500 ms | ja |
| Trennung: 5 Seiten pro Mieter, 27.700 Zeilen geprüft | 0 Zeilen eines anderen Mieters; p95 41 ms | 0 fremde Zeilen | ja |
| Abrechnung der 50 Mieter | 0,6 s; 0 Belastungen mit falschem Mandanten | jede Belastung an ihren Mieter | ja |

### 6.3 Lager (50.000 Artikel, 20.000 Lagerplätze, 50 Lagerkräfte)

| Test | Ergebnis | Ziel | Erfüllt |
|---|---|---|---|
| Das Distributionszentrum per Migration aufbauen (50.000 Artikel, 54.000 Bestände, 4.000 Regeln, geprüft und übernommen) | 501 s (Artikel 149 s) | < 30 min | ja |
| 20 Lieferavise mit 50 Positionen annehmen und einlagern, 20 Lagerkräfte gleichzeitig | 3,8 s; Median 32 ms, p95 66 ms | p95 < 500 ms | ja |
| Welle mit 1.000 Aufträgen und 5.000 Positionen | planen und freigeben 29,5 s (14,4 s im ersten Lauf, bei anderer Last); 0 Fehlmengen | < 60 s | ja |
| 50 Lagerkräfte kommissionieren die Welle gleichzeitig | 5.000 Aufgaben in 15,8 s (317 pro Sekunde), 0 Kollisionen; Median 144 ms, p95 233 ms | Median < 150 ms | ja, knapp |
| „Meine Aufgaben“ während der Kommissionierung | Median 58 ms, p95 121 ms | p95 < 1 s | ja |
| Die Welle wird abgeschlossen | completed | completed | ja |
| Seiten bei vollem Lager (17 Abfragen) | die langsamste: Bewegungen, p95 240 ms; vollständiger Bestand p95 211 ms | p95 < 1 s | ja |

### 6.4 Der erste Lauf für das Lager hat die Ziele nicht erreicht (und was geändert wurde)

Vor den Performance-Anpassungen, mit denselben Daten:

| Test | Erster Lauf | Danach |
|---|---|---|
| 50 Lagerkräfte kommissionieren | 16 Aufgaben pro Sekunde, 6.718 Kollisionen, Median 527 ms, p95 935 ms: **NEIN** | 317 pro Sekunde, 0 Kollisionen, Median 144 ms |
| „Meine Aufgaben“ während der Kommissionierung | Median 1.028 ms, p95 1.967 ms: **NEIN** | Median 58 ms, p95 121 ms |
| Seiten | Bewegungen 481 ms, Artikel 408 ms, Bestand 388 ms | 240, 41 und 211 ms |

Durch Messen gefundene Ursachen (Log langsamer Anweisungen in Postgres und ein
Experiment ohne Kollisionen):

1. Es gab keinen Weg, „meine nächste Aufgabe“ anzufordern: 50 Personen sahen dieselbe
   Liste und übernahmen dieselben Aufgaben. Neuer Befehl `task.next` (nimmt die
   nächste freie mit `FOR UPDATE SKIP LOCKED`, beachtet den Bereich pro
   Mandant und gibt die zurück, die du schon hast, falls du eine hast). Er nutzt die Berechtigung
   `task.claim`, die bestehenden Rollen ändern sich also nicht.
2. Die Korrektur an der Welle (Abschnitt 4, Punkt 4) sperrte die Welle bei jeder
   Bestätigung und stellte die 50 in eine Schlange. Jetzt wird nur gesperrt, wenn
   weniger als 500 offene Aufgaben übrig sind.
3. Die RLS-Policies werteten `wms.current_org()` in jeder Zeile aus. Sie in
   `(SELECT …)` einzuschließen bewirkt, dass sie einmal pro Abfrage berechnet wird, mit derselben
   Bedeutung (`091_escala_rendimiento.sql`); ein Lesevorgang über 63.000
   Bewegungen ging von 145 ms auf 20 ms zurück. Die Policies pro Mandant entstanden gleich so.
4. Fehlende Indizes: offene Aufgaben pro Welle oder Plan, nächste Aufgabe,
   Barcodes pro Artikel, Aufträge pro Welle und Journal pro Lager.

Befund, der nicht behoben wurde: `view.abc` liefert die 50.000 Artikel in einer
Antwort von 4,4 MB (141 ms auf dem Server). Für die Auswertungsseite am
Desktop ist das vertretbar, aber Paginierung oder eine Zusammenfassung wären sinnvoll.

### 6.5 Später korrigiert: Freigabeanfragen (24.12.2026)

`view.approvals` zeigte einer auf einen Mandanten beschränkten Filialleitung die Anfragen aller Mandanten des Lagers,
obwohl sie sie nicht mehr freigeben konnte. Jetzt zeigt es nur, worüber sie
entscheiden kann: Anfragen von Leuten, die mit denselben Mandanten und
Lagern arbeiten, plus die, die sie selbst beantragt hat. Test: `escalas.test.ts` › „el encargado de
un inquilino no ve ni aprueba solicitudes de otro“.

## 7. Was offen bleibt (ehrlich gesagt)

- **Verkauf über die Kasse.** Es gibt keinen Befehl „Verkauf“, der pro
  Bon von der Front abbucht; der Verkauf der Schicht wird als Auftrag modelliert, der
  über die Kasse hinausgeht. Das funktioniert und ist nachvollziehbar, aber ein echter Laden würde eine
  Integration mit seiner Kasse wollen, die den Verkauf alle paar Minuten schickt, und
  einen Befehl für direkten Verbrauch (ohne Welle und ohne Kommissionieraufgabe). Das ist Arbeit für den
  Block Warenausgang oder Integrationen.
- **Gleicher Barcode bei zwei Mietern.** `wms.item_barcode` ist eindeutig
  pro Organisation: Zwei Ladenlokale im Einkaufszentrum, die dieselbe Limonade verkaufen,
  können nicht dieselbe EAN erfassen. Im Szenario wurde das mit unterschiedlichen
  Codes umgangen. Sie pro Mandant eindeutig zu machen ist eine Designentscheidung (siehe
  Abschnitt 8).
- **Gleiche SKU bei zwei Mietern.** Ist erlaubt (eindeutig pro Mandant), aber die
  Befehle, die nur `sku` bekommen (Kommissionierung, Zählung, Bewegungen), verlangen „gib
  den Mandanten an“, wenn es zwei gibt. Bei auf einen Mandanten beschränkten Benutzern wäre es sinnvoll,
  die SKU innerhalb ihres Bereichs aufzulösen. Im Szenario nutzt jeder Mieter
  sein eigenes Präfix.
- **Zählaufgaben ohne Mandant.** Sie gelten pro Lagerplatz: Ein Mieter sieht unter „Meine
  Aufgaben“ die Zählungen anderer Ladenlokale (nur den Lagerplatz, keinen Bestand), und
  mit `task.next` könnte er eine übernehmen. Sie zu zählen zeigt ihm nichts vom Nachbarn
  und ändert dort nichts (die Zählung vergleicht nur mit dem Eigenen), aber sie bleibt übernommen.
  Es fehlt, den Zählplan an den Mandanten oder die erlaubten Mandanten der Zone zu binden.
- **Untertabellen ohne Regel pro Mandant** (Positionen von Lieferavis, Wareneingang und Auftrag,
  Zuteilungen, Chargen). Man erreicht sie nur über das übergeordnete Dokument, das
  gefiltert ist (`view.receipt` und `view.order` eines anderen Mieters sagen „nicht
  gefunden“). Liest eine künftige Abfrage sie direkt, muss sie filtern.
- **Handterminal.** `task.next` existiert und wird von Tests und Bench genutzt,
  aber die RF-Abläufe in `ui.ts` zeigen weiter die Liste und übernehmen die Aufgabe;
  den Button „nächste Aufgabe“ anzuschließen bleibt Aufgabe des RF-Blocks.
- **Abfragen mit optionalen Filtern.** Mehrere Abfragen nutzen das Muster
  `(${x}::text IS NULL OR col = ${x})`; mit Prepared Statements baut die Datenbank
  einen generischen Plan, der keine Indizes nutzt (zum Beispiel braucht Bestand nach
  SKU ~230 ms bei 50.000 Artikeln, während die Suche allein 2 ms braucht).
  Das Ziel wird erreicht, aber es ist die nächste Optimierung, wenn es weiter wächst.
- **Test auf einem echten Gerät.** Die Ziele fürs Handy wurden auf dem
  Server gemessen (Abfragezeit und Antwortgröße). Die Seitentests
  in drei Größen (`apps/e2e`) laufen weiter mit der kleinen Demo; sie wurden
  nicht mit dem Laden mit 4.000 Artikeln auf einem echten Telefon ausgeführt.

## 8. Entscheidungen für den Projektinhaber

1. Soll der Barcode pro Mandant (Einkaufszentrum, 3PL) statt pro
   Organisation eindeutig sein? Dafür braucht es eine Migration, und die Suche per Code muss den
   Bereich des Benutzers nutzen.
2. Soll der Verkauf über die Kasse bei Läden als eigener Verbrauchsbefehl
   (ohne Welle) hereinkommen? Heute kommt er als Auftrag.
3. Die RLS-Policies pro Mandant gelten nur für Abfragen; die Befehle werden
   im Code geschützt (`applyMovement` und Bereiche). Das wurde so gewählt, weil die
   Befehle das Physische anderer sehen müssen, um Kapazität und Mischung zu prüfen.
   Will man es auch bei Befehlen, müssten diese Prüfungen in
   Funktionen mit eigenen Rechten ausgelagert werden.

## 9. Öffentliche Quellen

Nur, um die Prozesse zu verstehen; weder Text noch Seiten noch Code wurden kopiert.

- NACS, „What Is a Convenience Store?“ (Größe, Mindestzahl an SKU, Öffnungszeiten): https://www.convenience.org/stay-current/convenience-store-fast-facts-and-stats/what-is-a-convenience-store
- NACS, „Transforming Store Operations: From Backroom to Storefront“ (Annahme mit wenig Personal, MHD): https://www.convenience.org/stay-current/news/2026/july/17/transforming-store-operations-from-backroom-to-storefront
- „Best practices for checking in vendor deliveries at the back door“ (Annahme vom Direktlieferanten, Differenzen, Funktionstrennung): https://fintech.com/blog/best-practices-for-checking-in-vendor-deliveries-at-the-back-door
- Total Retail, „The Mall Supply Chain: Why Retail's Most Visible Channel is the Most Operationally Fragile“ (gemeinsame Rampe und Zufahrten, Lieferfenster, kleine Lagerräume): https://www.mytotalretail.com/article/the-mall-supply-chain-why-retails-most-visible-channel-is-the-most-operationally-fragile
- Mobiledock, „Retail Mall Deliveries“ (Stau und Sicherheit an Rampen von Einkaufszentren): https://www.mobiledock.com/blog/retail-mall-deliveries-revenue-congestion-wait-time-security-and-safety
- DC Velocity, „Smoothing the waves“ (Wellen, Wellenabschluss, laufender Fluss): https://dcvelocity.com/articles/23504-smoothing-the-waves
- NetSuite, „Warehouse order picking tips“ (Kommissioniermethoden, Anteil der Kommissionierung an den Kosten, Wegzeit): https://www.netsuite.com/portal/resource/articles/ecommerce/warehouse-order-picking-tips.shtml
