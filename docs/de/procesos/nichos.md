<!-- fuente: docs/procesos/nichos.md 9f09d1496dd1 -->
# Branchen: wie jede Art von Lager arbeitet und was almacen-abierto abdeckt

[Español](../../procesos/nichos.md) · [English](../../en/procesos/nichos.md) · [简体中文](../../zh-CN/procesos/nichos.md) · [日本語](../../ja/procesos/nichos.md) · [Português](../../pt-BR/procesos/nichos.md) · **Deutsch**

Dieses Dokument erweitert die Prozessrecherche (Lagerplätze, Wareneingang, Kommissionierung, Beladung, Hof, Personalleistung, Bestand, Retouren/VAS und Betriebsgrößen) um den Blick auf das Lager nach **Betriebsart**. Dasselbe WMS wird für eine Apotheke ganz anders konfiguriert als für ein Kühlhaus oder ein Möbelhaus: Zonen, Mengeneinheiten, Verbrauchsfolge, was am Tor abgewiesen wird und was nie gemischt werden darf, ändern sich. Hier steht für jede Branche, wie ihr Lager arbeitet, ihre Prozesse und Ausnahmen, die Vorschriften, die sie betreffen, ihre Lagerregeln, ihre Kennzahlen und was davon almacen-abierto heute abdeckt, mit Nachweis.

Das ist keine Rechtsberatung: Die Normen werden zitiert, um zu verstehen, was der Betrieb verlangt und was das System erfassen können muss. Jedes Unternehmen klärt mit seinen Verantwortlichen für Gesundheit, Sicherheit oder Recht, was für es gilt.

Legende zur Abdeckung: **erfüllt** (es gibt Befehl oder Regel und Test), **teilweise** (geht mit dem Vorhandenen, aber mit Handarbeit oder ohne vollständige Kontrolle), **fehlt** (gibt es nicht).

Geprüfte Basis: Branch `fase-9` (Commit 28560e6) plus das, was dieser Branch ergänzt (`ola2-nichos`).

---

## 1. Was alle Branchen gemeinsam haben

### 1.1 Echte Maße, mit denen gearbeitet wird

- **Amerikanische Palette (GMA oder „ISO“)**: 48 x 40 in = 121,9 x 101,6 cm; dynamische Last von 900 bis 1.270 kg und statische von 1.100 bis 2.100 kg (Mecalux). Wegen des Handels mit den USA ist sie in Mexiko am häufigsten.
- **Europalette**: 120 x 80 cm (Mecalux). In Mexiko ist zwischen Herstellern und Händlern auch die 120 x 100 cm verbreitet (lokale Palettenhersteller fertigen sie nach Maß); bestätige sie mit jedem Kunden, bevor du Regalpositionen konfigurierst.
- Die Demo legt die ersten beiden im Katalog für Kartons und Paletten an (`carton.type_set`, Codes `TAR-GMA` und `TAR-EUR`). Die dort erfasste **maximale Ladehöhe** (150 cm) und das **Höchstgewicht** (900 kg) sind Richtlinie der Demo: Jedes Lager setzt, was die lichte Höhe seines Regals durchlässt und was seine Palette trägt.
- **Mengeneinheiten**: Fast jede Branche führt mindestens Stück, Karton und Palette; manche haben mehr (Betonstahl wird pro 12-m-Stab, pro Meter oder pro Tonne verkauft; frisches Hähnchen pro Kilo; Wasser pro Flasche und pro 6er-Pack). In almacen-abierto lebt die Hierarchie in `item.uom_set` / `item.create` (`uoms` mit Ebene, Faktor, Maßen und Code pro Ebene), und Mengen nehmen Dezimalstellen für Gewichtseinheiten an.
- **Barcodes**: Die echten Produkte haben die GTIN des Herstellers. Die Demo nutzt sie **nicht** als eigene: Sie erzeugt EAN-13 mit GS1-Präfix **29** (für interne Nutzung reserviert) und korrekter Prüfziffer (`codigoInterno` in `src/demo/nichos/productos.ts`).

### 1.2 Regeln zu Verbrauchsfolge und Mischung

| Regel | Wo sie genutzt wird | Wie sie heute konfiguriert wird |
|---|---|---|
| FIFO (first in, first out) | Autoteile, Baustoffe, Lebensmittel ohne kurzes MHD | `outbound.allocation_strategy` = FIFO (pro Lager, Klasse, Artikel, Mandant) |
| FEFO (first expired, first out) | Apotheke, Lebensmittel, Kosmetik, Getränke, Agrar | `outbound.allocation_strategy` = FEFO |
| Mindestrestlaufzeit für den Kunden | Lebensmittel, Apotheke | `outbound.min_remaining_shelf_life_days` pro Klasse oder Kunde |
| Mindestrestlaufzeit für die Annahme | Apotheke, Lebensmittel | `inbound.min_shelf_life_days` + `inbound.short_shelf_life_action` (abweisen, sperren oder freigeben) |
| Ein Artikel pro Fach | Apotheke (ähnliche Darreichungsformen), Mode (Größen), Kleinteile | Lagerplatzattribut `allowMixedItems: false` |
| Eine Charge pro Position | Kühlhaus, Apotheke mit hohem Volumen | `allowMixedLots: false` |
| Ein MHD pro Position | Lebensmittel | `allowMixedExpiry: false` |
| Ein Mandant pro Lagerplatz | 3PL, Einkaufszentrum | `allowMixedOwners: false` und `inventory.location_owner_codes` pro Zone |
| Temperatur | Kühlung, Apotheke, Kosmetik | `temperatureClass` bei Artikel und Lagerplatz + `location.enforce_temperature_class` |
| Kontrollpflichtiges | Apotheke, Krankenhaus | `controlled` bei Artikel und Lagerplatz |
| Gefahrgut | Chemie, Agrar, Autoteile, Elektronik | `hazardClass` + `hazmatApproved` + Tabelle `hazard.incompatibility_set` (selber Lagerplatz oder selbe Zone) |
| Gruppen, die sich nicht mischen (feucht mit trocken, Lebensmittel mit Chemikalie) | Lebensmittelgroßhandel, Tierbedarf, Agrar, gemischter Laden | **fehlt** als allgemeine Regel: heute nur über Einlagerungszonen pro Klasse (`inbound.putaway_zone_codes`) und über die Gefahrenklasse. Daran arbeitet der Block „reglas“ derselben Welle |

### 1.3 Wie jedes Datenblatt zu lesen ist

Jede Branche hat: wie sie arbeitet, besondere Prozesse, typische Ausnahmen (was in der Halle schiefgeht), Vorschriften, Lagerregeln, Kennzahlen (KPI), Abdeckung durch almacen-abierto und welche Einstellungen oder Regeln sich anbieten, sobald die Blöcke „lpn“, „reglas“, „motor“ und „admin“ dieser Welle integriert sind.

---

## 2. Zusammenfassung pro Branche

| Branche | Was sie besonders macht | Abdeckung heute | Szenario `seed:nicho` |
|---|---|---|---|
| Lebensmittel und Konsumgüter | Hohes Kartonvolumen, Mischpalette, weiches FEFO, Trennung von Reinigungschemikalien | teilweise | nein (siehe Laden in `seed:escala`) |
| Gekühlt und tiefgekühlt | Temperatur in jedem Schritt, Abweisung am Tor, FEFO, variables Gewicht | weitgehend | **frio** |
| Getränke | Schwer, Lagen und Mischpaletten, Mehrwegverpackung | teilweise | nein |
| Apotheke und Medizinprodukte | Quarantäne mit fachlicher Freigabe, Kühlkette, Kontrollpflichtiges, Chargenrückruf | weitgehend | **farmacia** |
| Krankenhaus | Sollbestände pro Station, Konsignation, Einzeldosen | teilweise | nein |
| Chemie und Industrie | Trennung nach Klasse, Sicherheitsdatenblätter, Leckagen | teilweise | nein |
| Autoteile | Viele kleine SKU, Reifen, Batterien, Altteile, Äquivalenzen | weitgehend | **refacciones** |
| Elektronik und Hochwertiges | Seriennummer pro Stück, Käfig, Lithiumbatterien | teilweise | nein |
| Mode und Schuhe | Matrix Modell-Farbe-Größe, Saison, viele Retouren | weitgehend | **moda** |
| E-Commerce mit Einzelstücken | Aufträge mit 1–2 Stück, Annahmeschluss, Packen pro Stück | weitgehend | **moda** |
| 3PL mit mehreren Kunden | Getrennte Mandanten, Abrechnung pro Ereignis, Regeln pro Kunde | weitgehend | nein (siehe Einkaufszentrum in `seed:escala`) |
| Convenience-Shop | Kleiner Lagerraum, Nachschub auf die Fläche, Schwund | erfüllt (Betriebsgröße) | `seed:escala tienda` |
| Einkaufszentrum mit Mietern | Gemeinsame Rampe, getrennte Mieter, Abrechnung | erfüllt (Betriebsgröße) | `seed:escala plaza` |
| Möbel und Sperrgut | Ein Stück = mehrere Kartons, Boden, zwei Personen | das Zentrale fehlt | nein |
| Baustoffe | Hof unter freiem Himmel, Gewicht, seltene Einheiten (Tonne, Meter) | teilweise | nein |
| Kosmetik | Charge und MHD, entzündbare Aerosole, Muster | teilweise | nein |
| Bücher und Schreibwaren | Konsignation, Rücksendungen an Verlage, ISBN | teilweise | nein |
| Agrar (Dünger, Saatgut, Agrochemie) | Oxidationsmittel, isolierte Pflanzenschutzmittel, Saison | teilweise | nein |
| Tierbedarf | Schwere Säcke, Futter und Tierarzneimittel | teilweise | nein |

---

## 3. Datenblätter pro Branche

### 3.1 Lebensmittel und Konsumgüter (Distributionszentrum eines Großhändlers oder einer Kette)

**Wie es arbeitet.** Nimmt ganze Paletten von Herstellern an (viele mit Lieferavis und SSCC), lagert im Palettenregal oder doppeltief und kommissioniert für Läden pro Karton und für kleine Läden pro Stück. Der Auftrag des Ladens kommt als Welle pro Liefertour; es wird eine Mischpalette aufgebaut (Schweres unten, Zerbrechliches oben) und in umgekehrter Reihenfolge der Stopps geladen.

**Besondere Prozesse.** Annahme ganzer Paletten; Cross-Docking von Aktionsware; Kommissionierung pro Karton und pro Lage; Nachschub für Kommissionierplätze; Aufbau der Mischpalette pro Tour; Retouren aus den Läden (abgelaufen, beschädigt); Abgleich von Vergütungen mit dem Hersteller.

**Typische Ausnahmen.** Gestoßener oder feuchter Karton auf der Palette (der Karton wird aussortiert, nicht die Palette abgewiesen); das Lieferavis bringt eine andere Charge; Reinigungsmittel neben Lebensmitteln; schlecht aufgebaute Palette, die im Lkw umfällt; der Laden gibt abgelaufene Ware zurück, die das Distributionszentrum mit kurzer Restlaufzeit verkauft hat.

**Vorschriften.** NOM-251-SSA1-2009 (mexikanische Hygienenorm): nach Art lagern und gekennzeichnet, damit FIFO angewendet werden kann (5.6.9), auf Paletten oder Regalen und nicht auf dem Boden (5.4.3), Waschmittel und Giftstoffe in einem getrennten, abgegrenzten Bereich (5.4.2), Pflanzenschutzmittel in einem isolierten Bereich mit Zugangsbeschränkung (5.10.10).

**Lagerregeln.** Reinigungschemikalien in eigener Zone; lose Lebensmittel getrennt von verpackten; Schweres unten; FEFO bei Verderblichem und FIFO beim Rest; Regalkapazität nach Gewicht.

**KPI.** Servicegrad pro Position und pro Karton (Fill Rate), Bestandsgenauigkeit (IRA), kommissionierte Kartons pro Stunde, Schwund durch Ablauf, Retouren aus Läden.

**Abdeckung.**
- Annahme pro Palette mit LPN: erfüllt (`receipt.receive_lpn`, Test „recepción ciega y tarima completa (LPN)“).
- Kommissionierung pro Karton oder pro Stück: erfüllt (`outbound.pick_by_uom`).
- FEFO / FIFO pro Klasse: erfüllt (`outbound.allocation_strategy`, Test „asigna FEFO, surte por ola“).
- Nachschub für Kommissionierplätze: erfüllt (`replenish.generate`, `seed:escala tienda`).
- Mischpalette pro Tour mit Regel „Schweres unten“: **teilweise** (es gibt `pack.nest` und Beladungen mit Stopps, aber keine Reihenfolgeregel nach Gewicht oder Zerbrechlichkeit).
- Chemikalien von Lebensmitteln trennen: **teilweise** (Einlagerungszonen pro Klasse; es gibt keine Regel „unverträgliche Gruppen“ außerhalb der Gefahrenklassen).
- Kommissionierung pro Lage: **fehlt**.

**Sobald die anderen Blöcke integriert sind.** Mit „reglas“: Warengruppen Lebensmittel, Reinigung und Lose Ware mit Trennung nach Zone. Mit „lpn“: Mischpalette mit ihrem Inhalt pro Karton (Sub-LPN). Mit „motor“: eigene Regel „Karton mit weniger als N Tagen Restlaufzeit geht nicht an Laden X“.

### 3.2 Gekühlte und tiefgekühlte Lebensmittel (Kühlkette)

**Wie es arbeitet.** Kühlräume (0 bis 4 °C für Molkerei- und Fleischprodukte) und Tiefkühlräume (-18 °C oder kälter), Tore mit Torabdichtung und Schleuse; jede Position wird mit ihrer Temperatur angenommen; es wird schnell eingelagert, um die Kette nicht zu unterbrechen; strenges FEFO mit Mindestrestlaufzeit pro Kunde; viel Ware mit variablem Gewicht.

**Besondere Prozesse.** Temperaturmessung im Wareneingang; Prüfung von Tiefkühlware (Eiskristalle = angetaut); vorrangige Einlagerung; Kommissionierung in der Kühlkammer mit Personalwechsel wegen der Kälte; tatsächliches Gewicht pro Karton (Hähnchen, Käse, Fleisch); Schwund durch Ablauf; Chargenrückruf.

**Typische Ausnahmen.** Der Lkw kommt zu warm an; Tiefkühlware mit Anzeichen von Antauen; der Staplerfahrer stellt Tiefkühlware in die Kühlung, „weil es näher war“; Charge mit zu wenig Restlaufzeit für den Kunden; Karton mit Gewicht außerhalb der Toleranz; Ausfall der Kühlanlage (der ganze Bestand einer Kammer wird fraglich).

**Vorschriften.** NOM-251-SSA1-2009: Kühlung höchstens 7 °C (5.5.2) und Tiefkühlung, die das Produkt gefroren hält (5.5.3); sichtbares Thermometer oder sichtbarer Datenlogger (5.2.5); Temperaturprotokoll mit Datum, Uhrzeit und Gerät (6.6.1); Abweisungskriterien bei der Annahme: Gekühltes über 4 °C und Tiefgekühltes mit Anzeichen von Antauen (5.6.7 und Tabelle 1); Abgewiesenes wird gekennzeichnet und getrennt (7.4.3).

**Lagerregeln.** Tiefkühlware nie in die Kühlung und umgekehrt; eine Charge pro Position, damit FEFO exakt ist; Rohes getrennt von Gegartem (5.5.5); nichts auf dem Boden.

**KPI.** Temperaturabweichungen, Zeit vom Tor bis in die Kammer, Schwund durch Ablauf, Genauigkeit nach Gewicht, Einhaltung der Mindestrestlaufzeit pro Kunde.

**Abdeckung.**
- Temperatur Pflicht bei der Annahme, Bereich pro Klasse und Aktion (abweisen oder sperren): erfüllt (`inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action`; Szenario **frio**, Test „un día: temperatura al recibir, congelado tibio retenido y rechazado...“).
- Temperaturklasse bei Lagerplatz und Artikel, mit Sperre: erfüllt (Szenario **frio**, Ausnahme „VEGETALES es congelado y la ubicación F2-01-01-01 es refrigerado“).
- Qualitäts-Prüfentscheid über Gesperrtes: erfüllt (`receipt.inspection_decide`).
- FEFO mit Mindestrestlaufzeit pro Warengruppe: erfüllt (die Milchcharge, die in 3 Tagen abläuft, wird nicht zugeteilt; die Warengruppe verlangt 5).
- Variables Gewicht: erfüllt (`catchWeight` + `actualWeightKg`, Tests in `ubicaciones.test.ts`). In der Demo wird frisches Hähnchen pro Kilo geführt (Mengen mit Dezimalstellen).
- Schwund durch Ablauf mit Grund: erfüllt (`inventory.adjust` Kategorie shrinkage).
- Laufende Temperaturerfassung der Kammern (Sensoren) und Warnung: **fehlt**.
- Höchstzeit außerhalb der Kühlung zwischen Tor und Kammer: **fehlt**.
- GS1-128 lesen (Charge, MHD und Gewicht im Code des Kartons): **teilweise** (`parseGs1` am Handscanner füllt Artikel, Charge, MHD, Seriennummer, Menge und SSCC mit einem Scan; es fehlt das Gewicht, AI 310n).
- Ausfall einer Kammer: alles einer Zone auf einen Schlag sperren: **teilweise** (`inventory.hold_place` pro Lagerplatz; nicht pro Zone in einem Schritt).

**Sobald die anderen Blöcke integriert sind.** „reglas“: Warengruppen Molkerei, Fleisch und Tiefkühl mit Trennung roh/gegart. „motor“: Regel „wenn die Temperatur des Lkw länger als Y Minuten über X lag, alles in Quarantäne“. „admin“: Temperaturbericht pro Wareneingang.

### 3.3 Getränke

**Wie es arbeitet.** Schwere Ware mit hohem Umschlag (Limonaden, Wasser, Bier, Säfte); wird als ganze Palette vom Werk angenommen; kommissioniert wird pro Lage oder pro Karton; die Tour beliefert Läden und holt leeres Mehrweggut ab.

**Besondere Prozesse.** Kommissionierung pro Lage; Mischpalette; Kontrolle des Mehrwegguts als Betriebsmittel, das voll hinausgeht und leer zurückkommt; Prüfung und Sortierung des Leerguts; FEFO nach Mindesthaltbarkeitsdatum.

**Typische Ausnahmen.** Palette, die zusammenbricht (Glasbruch); Leergut kommt schmutzig oder angeschlagen zurück; der Kunde gibt weniger Leergut zurück, als er mitgenommen hat; Charge mit kurzem Datum, die die Kette nicht annimmt.

**Vorschriften.** NOM-251-SSA1-2009 für die Hygiene; alkoholische Getränke mit Verkaufsbeschränkung (das ist eine Regel des Kunden oder Ladens, nicht des Lagers).

**Lagerregeln.** Glas wird nicht wie PET gestapelt; Höchstgewicht pro Position (eine Palette Wasser wiegt fast eine Tonne); Leergut in eigener Zone (kein verkaufsfähiger Bestand).

**KPI.** Kartons pro Stunde, Bruch, Leergutrücklauf, Einhaltung des Lieferfensters.

**Abdeckung.**
- FEFO, ganze Palette, Beladung nach Stopps: erfüllt.
- Kapazität des Lagerplatzes nach Gewicht: erfüllt (Test „mover a ubicación llena por peso se rechaza“).
- Mehrweggut als Betriebsmittel pro Kunde (Ausgabe und Rückgabe mit Saldo pro Kunde): **fehlt**. Annähern lässt es sich mit einem Artikel „Leergut“ und Retouren, aber ohne Saldo pro Kunde.
- Kommissionierung pro Lage: **fehlt**.

### 3.4 Apotheke und Medizinprodukte (Großhändler oder Distributionszentrum einer Kette)

**Wie es arbeitet.** Alles geht in Quarantäne, bis die fachlich verantwortliche Person Dokumente und Zertifikat prüft und freigibt; getrennte Bereiche für Wareneingang, Quarantäne, Freigegebenes, Abgelehntes, Retouren und Kontrollpflichtiges; Kühlkette von 2 bis 8 °C für Insuline und Impfstoffe; strenges FEFO; Rückverfolgbarkeit pro Charge bis zum Kunden; Chargenrückruf innerhalb von Stunden.

**Besondere Prozesse.** Fachliche Freigabe durch eine andere Person; Annahme mit Temperatur für die Kühlkette; Verwahrung kontrollpflichtiger Arzneimittel (Betäubungsmittel und Psychotropika) im Käfig mit Zugangsbeschränkung; FEFO-Kommissionierung mit Mindestrestlaufzeit pro Kunde; Chargenrückruf (wegen Gesundheitswarnung, Fälschung oder Diebstahl); Retouren aus Apotheken mit Prüfung; Vernichtung mit Nachweis.

**Typische Ausnahmen.** Insulin kommt außerhalb des Bereichs an; Charge mit kurzer Restlaufzeit; Produkt aus einer Charge mit Warnung; Kontrollpflichtiges außerhalb des Käfigs eingelagert; Zähldifferenz bei Kontrollpflichtigem (wird untersucht, nicht einfach korrigiert). Echter Fall: die Warnung 368-2024 der Invima (Kolumbien) zur Charge M24J477 von Electrolit, 12.000 gestohlene Stück: Händler müssen den Vertrieb unterlassen.

**Vorschriften.** Ley General de Salud, Reglamento de Insumos para la Salud, Ergänzung der FEUM für Betriebe, NOM-059 und NOM-241 (mexikanisches Gesundheits- und Arzneimittelrecht; zitiert in der Alta Directiva Sanitaria der COFEPRIS von 2022 für Distributoren, die außerdem verlangt, Charge und MHD bei jeder Transaktion zu erfassen, die Aufzeichnungen 3 Jahre aufzubewahren, ein Retourenverfahren, verdächtige Ware zu trennen und Rückverfolgbarkeit für Rückrufe). Das Prüfformular der COFEPRIS für Distributionslager prüft beschränkte Bereiche, Quarantäne, getrennt gelagertes Abgelehntes und Temperaturkontrolle. Das Insulin Humulin N wird bei 2 bis 8 °C gelagert und nicht eingefroren (Fachinformation).

**Lagerregeln.** Gekühlte Quarantäne für Gekühltes und kontrollierte Quarantäne für Kontrollpflichtiges (auch die Quarantäne ist ein Lagerplatz); ein Produkt pro Fach, um Verwechslungen zwischen Darreichungsformen zu vermeiden; FEFO; Abgelehntes und Retouren getrennt.

**KPI.** Genauigkeit pro Charge, Zeit bis zur Freigabe aus der Quarantäne, Temperaturabweichungen, Reaktionszeit bei einem Rückruf, vollständige und pünktliche Lieferungen, Schwund durch Ablauf.

**Abdeckung.**
- Annahme in Quarantäne und Freigabe durch eine andere Person mit Prüfentscheid: erfüllt (`inbound.receive_to_quarantine`, `receipt.inspection_decide`; Szenario **farmacia**: 11 von 11 Positionen in Quarantäne und von der Qualitätsverantwortlichen freigegeben).
- Abweisung am Tor wegen Temperatur und kurzer Restlaufzeit, als Abweichung: erfüllt (Szenario **farmacia**).
- Kontrollpflichtiges nur auf kontrolliertem Lagerplatz: erfüllt (Ausnahme „FAR-RIVOTRIL-2-30 es un artículo controlado: solo se guarda en ubicaciones controladas...“).
- Chargensperre, die nicht mehr zugeteilt wird: erfüllt (`lot.hold`; der Test prüft, dass die gesperrte Charge keinem Auftrag zugeteilt wurde).
- FEFO mit Mindestrestlaufzeit: erfüllt.
- Vernichtung mit Nachweis und Freigabe: erfüllt (`disposal.create`).
- Kontrollbuch für Kontrollpflichtiges (Zugänge, Abgänge und Bestände pro Rezept oder Rechnung) als Bericht: **teilweise** (die Bewegungen sind da; der Bericht im Format fehlt).
- Vorwärts-Rückverfolgung einer Charge (an welche Kunden sie ging) in einer Abfrage: **fehlt**. Heute wird sie mit `view.movements` und den Aufträgen rekonstruiert.
- Rezept oder Erlaubnis des Kunden für den Verkauf von Kontrollpflichtigem prüfen: **fehlt**.
- Temperaturüberwachung der Kammern: **fehlt**.

**Sobald die anderen Blöcke integriert sind.** „reglas“: Warengruppen Arzneimittel, Kühlkette, Kontrollpflichtig, Medizinprodukte (in der Demo schon Klassen mit übergeordneter Klasse). „admin“: Rolle „Fachlich verantwortliche Person“ mit Berechtigung zum Freigeben und Sperren; Bericht zum Kontrollbuch; Feld „Zulassungsnummer“ beim Artikel. „motor“: Regel „Kontrollpflichtiges wird nur an Kunden mit gültiger Lizenz kommissioniert“.

### 3.5 Krankenhaus

**Wie es arbeitet.** Zentrallager und Unterlager auf den Stationen; die Stationen bestellen nach Sollbestand (Zielmenge pro Lagerplatz); Einzeldosen in der Krankenhausapotheke; Implantate und Osteosynthesematerial in Konsignation des Lieferanten (bezahlt wird bei Verwendung).

**Besondere Prozesse.** Nachschub nach Sollbestand oder Zwei-Behälter-System; Kommissionierung für Stationen per Wagen; Konsignation mit Verbrauchsmeldung an den Lieferanten; Kontrollpflichtiges mit doppelter Unterschrift; MHD von Sterilgut.

**Typische Ausnahmen.** Station, die Material hortet (Überbestand); Fehlmenge bei etwas, das auf einer anderen Station vorhanden ist; abgelaufenes Material versteckt in einer Schublade; verwendetes Implantat, das nicht gemeldet wurde.

**Vorschriften.** Dieselben wie bei der Apotheke für Arzneimittel und Kontrollpflichtiges; interne Regeln des Krankenhauses für Konsignation.

**Nützliche öffentliche Daten.** Ein Artikel von Canon BPO zu Sollbeständen berichtet von schlecht verwalteten Lagerplätzen mit bis zu 30 % Produkten über sechs Monatsverbräuchen (Ablaufrisiko) und 20 bis 30 % mehr Aufwand beim Zählen, Kommissionieren und Ausliefern.

**KPI.** Fehlmengen pro Station, Bestandsreichweite in Tagen, Abgelaufenes, abgeglichener Konsignationsverbrauch.

**Abdeckung.**
- Sollbestand pro Lagerplatz: erfüllt als Minimum und Maximum (`replenish.rule_set`, `location.slot_set`).
- Unterlager als Lager oder Zonen mit Umlagerungen: erfüllt (`inventory.transfer_*`).
- Konsignation (Mandant = Lieferant, Abrechnung bei Verbrauch): **teilweise** (Mandant pro Bestand und `inventory.owner_change` mit Freigabe; der Verbrauchsbericht an den Lieferanten fehlt).
- Einzeldosen (Karton in Stück zerlegen, mit Charge): **teilweise** (Sets und Zerlegen, `kit.unbuild`).

### 3.6 Chemie und Industrie

**Wie es arbeitet.** Fässer, Eimer, Kanister und IBC; jeder Stoff mit seinem Sicherheitsdatenblatt; Trennung nach Gefahrenklasse; Bereiche mit Lüftung und Auffangvorrichtung für Leckagen; Höchstmengen pro Bereich.

**Besondere Prozesse.** Annahme mit Prüfung von Etikett und Sicherheitsdatenblatt; Einlagerung nach Trennungstabelle; Kommissionierung als ganzes Gebinde oder abgefüllt (Umfüllen); Leckagekontrolle.

**Typische Ausnahmen.** Gestoßenes oder undichtes Gebinde; unleserliches Etikett; zwei unverträgliche Klassen auf derselben Position; Menge in einem Bereich über dem Maximum der Risikostudie.

**Vorschriften.** NOM-005-STPS-1998 (mexikanische Arbeitsschutznorm): bestimmte Zonen zur Lagerung gefährlicher Stoffe (9.6), gekennzeichnete (9.7) und geschlossene (9.8) Behälter, maximale Füllung von 90 % (9.2), Auffangvorrichtung für Leckagen (5.10), Höchstmengen pro Bereich laut Risikostudie (8 c) und Sicherheitsdatenblätter für alles Gelagerte (8 a). NOM-018-STPS-2015: Kennzeichnung und Kommunikation von Gefahren nach dem Global Harmonisierten System (GHS).

**Lagerregeln.** Trennungstabelle nach Klasse (zum Beispiel Oxidationsmittel fern von Entzündbarem, Ätzendes fern von Entzündbarem); Gefahrgut nur auf geeigneten Lagerplätzen; kein Gefahrgut über Augenhöhe, wenn es eine ätzende Flüssigkeit ist (übliche Praxis).

**KPI.** Vorfälle und Leckagen, Einhaltung der Trennung im Audit, Bestand gegen zulässiges Maximum.

**Abdeckung.**
- Gefahrenklasse, geeigneter Lagerplatz und Unverträglichkeitstabelle pro Lagerplatz oder Zone: erfüllt (Tests „peligrosos incompatibles juntos se rechazan...“ und „peligrosos solo en ubicaciones aptas“).
- Sehen, was eine gerade erklärte Unverträglichkeit schon verletzt: erfüllt (`hazard.incompatibility_set` liefert die aktuellen Konflikte).
- Höchstmenge pro Zone oder Bereich (pro Klasse): **fehlt**.
- Sicherheitsdatenblatt mit Artikel und Wareneingang verknüpft: **teilweise** (lässt sich als Attribut speichern; wird nicht verlangt).
- Undichtes Gebinde bei der Annahme: erfüllt als beschädigt (`damagedQty`).

### 3.7 Autoteile

**Wie es arbeitet.** Zehntausende SKU, die meisten klein und mit geringem Umschlag; Reifen in ihrem Regal; Batterien in einer Zone für Ätzendes; Theke und Werkstätten, die wenig und eilig bestellen; Äquivalenzen zwischen Teilenummern; Altteile (Kerne), die gegen Gutschrift zurückgehen.

**Besondere Prozesse.** Einlagerung nach Größe (Schublade, Fachboden, Kragarmregal für Auspuffe, Reifenregal); Slotting nach Umschlag (A in der „goldenen Zone“ von Hüfte bis Schulter); Service-Sets (Bremsen); Äquivalenzen und Ersatzartikel; Rücksendung von Altteilen an den Hersteller; Zählung von A jede Woche, B jeden Monat und C jedes Quartal (Cleverence).

**Typische Ausnahmen.** Nicht im Fach (falsch eingelagert); Teilenummer durch eine andere ersetzt; Werkstatt gibt ein Teil zurück, das nicht gepasst hat; Batterie aus Altersgründen entladen; Reifen mit mehreren Jahren seit der Herstellung.

**Vorschriften.** Blei-Säure-Batterien: am Ende ihrer Lebensdauer gefährlicher Abfall (das Altteil geht an den Hersteller oder an einen zugelassenen Verwerter zurück). Beim Transport kann eine „auslaufsichere“ Batterie ausgenommen sein, wenn sie die entsprechende Prüfung besteht: Bestätige das mit dem Datenblatt des Herstellers.

**Lagerregeln.** Batterien unten und in verstärkten, für Ätzendes geeigneten Fachböden; Öle und Aerosole im Schrank; Schweres unten; Warengruppen zusammen (Bremsbeläge, Scheiben und Zubehör in derselben Zone).

**KPI.** Verfügbarkeit beim ersten Versuch (Fill Rate an der Theke), Genauigkeit pro Fach, Umschlag, Retouren von Werkstätten.

**Abdeckung.**
- Gefahrgut nur auf geeignetem Lagerplatz: erfüllt (Szenario **refacciones**, Ausnahme „REF-LTH-24F-710 es material peligroso (clase 8) y la ubicación A-01-01-01 no está marcada como apta“).
- FIFO nach Herstellungsdatum (Charge): erfüllt.
- Fehlmenge beim Kommissionieren, Zählung des Fachs und Teillieferung: erfüllt (`pick.short`, Szenario **refacciones**).
- Altteile: Blindannahme, eigene Zone und Rücksendung an den Hersteller: erfüllt (`rtv.create`/`rtv.pick`/`rtv.ship` im Szenario).
- Ersatzartikel: erfüllt (`order.substitute_set`, `pick.substitute`).
- Service-Sets: erfüllt (`kit.*`).
- Slotting nach Umschlag: **teilweise** (`view.slotting` schlägt vor; lagert nicht selbst um).
- Äquivalenzen von Teilenummern (Supersession: die alte Nummer wird zur neuen): **fehlt** als Stammdatenbeziehung; heute nur als Ersatzartikel.
- Fahrzeugverwendung (Baujahr, Marke, Modell): **fehlt** (gehört zum Vertriebssystem, nicht zum WMS, wird aber verlangt).

### 3.8 Elektronik und Hochwertiges

**Wie es arbeitet.** Seriennummer pro Stück (IMEI bei Telefonen), Käfig für Hochwertiges mit Zugangsbeschränkung, häufige Zählungen, Packen mit Siegel und Gewicht, Lithiumbatterien.

**Besondere Prozesse.** Erfassung der Seriennummer bei Annahme, Kommissionierung und Packen; Käfig; Gewichtsprüfung des Kartons; Retoure mit Prüfung der Seriennummer; Lithium-Ionen-Batterien im Gerät (UN 3481, Klasse 9).

**Typische Ausnahmen.** Doppelte Seriennummer oder eine, die nicht aus diesem Lager stammt (betrügerische Retoure); Karton wiegt weniger als erwartet; beschädigtes Stück im Käfig.

**Vorschriften.** Transport von Lithiumbatterien: UN 3480 (lose), 3481 (im Gerät oder mit dem Gerät), 3090 und 3091 (Lithium-Metall), alle Klasse 9 (DSV).

**KPI.** Genauigkeit pro Seriennummer, Schwund (Diebstahl), Zeit im Käfig, Retouren mit ungültiger Seriennummer.

**Abdeckung.**
- Seriennummer pro Stück, ohne Duplikate bei der Annahme: erfüllt (Test „serie duplicada o faltante“).
- Retoure mit unbekannter Seriennummer: erfüllt (Test „una serie que no salió de este almacén se rechaza...“).
- Gewichtsprüfung des Kartons: erfüllt (`outbound.pack_weight_check`).
- Käfig als Lagerplatz mit Zugangsbeschränkung pro Person: **teilweise** (kontrollierter Lagerplatz und Sperren; es gibt keine Berechtigung pro Lagerplatz).
- Lithium-Klasse 9 in der Trennung: erfüllt als Gefahrenklasse.

### 3.9 Mode und Schuhe

**Wie es arbeitet.** Eine SKU pro Modell, Farbe und Größe (die Matrix); Saisons, die kommen und gehen; liegende und hängende Ware; viele Retouren (24,4 % bei Online-Bekleidung laut NetSuite); Etikettier- und Preisauszeichnungsdienste.

**Besondere Prozesse.** Anlage des Größenlaufs; Annahme der Saisonware per Masterkarton; Einlagerung mit einer SKU pro Fach; Kommissionierung pro Stück; Packen mit Scan pro Stück; Retoure mit Prüfung (neu, geöffnet, beschädigt); Abverkauf am Saisonende; VAS zum Etikettieren.

**Typische Ausnahmen.** Falsche Größe im Fach; Kunde schickt eine andere Größe oder Getragenes zurück; Masterkarton mit anderem Größenlauf als angekündigt; Lagerplatz beim Kommissionieren leer.

**Vorschriften.** Handelskennzeichnung von Textilien und Schuhen (macht der Lieferant; das Lager prüft, dass sie vorhanden ist).

**KPI.** Genauigkeit pro Größe, Bearbeitungszeit für Retouren, Anteil wieder eingelagerter Ware, pünktliche Aufträge.

**Abdeckung.**
- Größenmatrix als SKU mit Attributen (Modell, Farbe, Größe, Saison): erfüllt (Szenario **moda**: 11 SKU des Modells 415306).
- Eine SKU pro Fach, Packen Stück für Stück, falscher Scan abgewiesen: erfüllt (Szenario **moda**).
- Lagerplatz beim Kommissionieren leer, mit Zählung und Neuzuteilung: erfüllt (`pick.location_empty`).
- Retoure mit RMA und Wiedereinlagerung: erfüllt (Szenario **moda**).
- VAS zum Etikettieren, das den Kartonabschluss blockiert: erfüllt (Test „bloquea el cierre de la caja hasta terminar el VAS“).
- Modell als übergeordnete Einheit (den Größenlauf auf einen Schlag anlegen, Bestand pro Modell sehen): **fehlt** (heute werden die SKU einzeln mit Attributen erzeugt).
- Hängeware (Hänge-Lagerplatz und Umstellung hängend/liegend): **fehlt**.
- Abverkauf nach Saison (alles einer Saison markieren und bewegen): **teilweise** (per Attribut und manuellen Bewegungen).

### 3.10 E-Commerce mit Einzelstücken

**Wie es arbeitet.** Tausende Aufträge mit einem oder zwei Stück pro Tag, mit Annahmeschluss pro Paketdienst; Sammelkommissionierung (Batch) oder pro Welle; Packen mit vorgeschlagenem Karton; Sendungsnummer des Paketdienstes; Retouren.

**Besondere Prozesse.** Annahmeschluss; Wellen pro Paketdienst; Sammelkommissionierung mit Wagen; Packen mit nach Volumen vorgeschlagenem Karton; Drucken des Versandetiketts; Retouren.

**Typische Ausnahmen.** Auftrag nach der Kommissionierung storniert; ungültige Adresse; vorgeschlagener Karton reicht nicht; Produkt ohne Maße in den Stammdaten.

**KPI.** Vor dem Annahmeschluss versendete Aufträge, Aufträge pro Stunde, Packgenauigkeit, Kartonkosten pro Auftrag.

**Abdeckung.**
- Wellen mit Vorlagen und Kriterien (Paketdienst, Annahmeschluss): erfüllt (`wave.template_set`).
- Kartonvorschlag nach Volumen und Gewicht: erfüllt (`pack.suggest`).
- Stornierung mit Wiedereinlagerung des Kommissionierten: erfüllt (`order.cancel`).
- Sendungsnummer beim Versand: erfüllt (`shipment.ship` mit `trackingNumber`).
- Versandetikett beim Paketdienst erzeugen (Integration): **fehlt**.

### 3.11 3PL mit mehreren Kunden

**Wie es arbeitet.** Mehrere Mandanten in einem Lager; jeder Kunde mit seinen Regeln (FEFO oder FIFO, Mindestrestlaufzeit, VAS), seinem Katalog und seiner Abrechnung (Lagerung pro Palette oder Position, Wareneingänge, Warenausgänge pro Auftrag oder Position, VAS, monatliche Mindestbeträge).

**Besondere Prozesse.** Kundenanlage; Regeln pro Mandant; Personal mit Bereich pro Kunde; Abrechnung pro Ereignis und pro Zeitraum; Berichte pro Kunde.

**Typische Ausnahmen.** Bestand eines Kunden auf dem Lagerplatz eines anderen; Benutzer sieht, was einem anderen Kunden gehört; doppelte Abrechnung; Tarif ändert sich mitten im Monat.

**Öffentliche Daten.** Extensiv beschreibt Modelle pro Transaktion (pro Palette, Auftrag, Einheit), fest pro Monat, hybrid mit Mindestbetrag (Beispiel: 2.000 Dollar, die Lagerung und die ersten 200 Aufträge abdecken) und Nebenleistungen (Kitting, Retouren, Sonderverpackung).

**Abdeckung.**
- Mandanten, Bereich pro Mandant und Trennung: erfüllt (`seed:escala plaza`, Test „el encargado de un inquilino no ve ni aprueba solicitudes de otro“).
- Einstellungen pro Mandant (Strategie, Mindestrestlaufzeit, Standard-VAS): erfüllt (Ebene `owner` der Konfiguration).
- Abrechnung pro Ereignis ohne Doppelungen und pro Zeitraum: erfüllt (Test „cobra tarimas y cajas recibidas, líneas surtidas, VAS y kits, sin repetir“).
- Monatlicher Mindestbetrag und Staffeltarife: **fehlt**.
- Kundenportal (der Kunde sieht das Eigene): **teilweise** (Benutzer mit Mandantenbereich und Nur-Lese-Rolle).

### 3.12 Convenience-Shop

Bereits recherchiert und getestet in `docs/procesos/escalas.md` (Abschnitt 2.1) und mit `pnpm seed:escala tienda`: Lagerraum, Verkaufsfläche mit festen Fronten, Annahme vom Distributionszentrum mit Lieferavis und blind vom Direktlieferanten, Nachschub auf die Fläche, Verkauf als Abgang über die Kasse, permanente Inventur, Schwund durch Ablauf und Fehlerkorrektur. Abdeckung: **erfüllt** für den Betrieb mit einer oder zwei Personen. Offen für die Branche: Integration mit der Kasse und Bestellvorschlag an das Distributionszentrum (`view.forecast` existiert, erzeugt aber keine Bestellung).

### 3.13 Einkaufszentrum mit Mietern

Recherchiert in `docs/procesos/escalas.md` (Abschnitt 2.2) und getestet mit `pnpm seed:escala plaza`: gemeinsame Rampe, jeder Mieter als Mandant mit seinem Ladenlokal, Personal mit Bereich pro Mieter und Abrechnung für Annahme und Lagerung. Abdeckung: **erfüllt**. Offen: Rampen-Zeitfenster pro Mieter mit den Zeiten des Einkaufszentrums (Zeitfenster an Toren gibt es; die Zeitregel pro Mieter fehlt).

### 3.14 Möbel und Sperrgut

**Wie es arbeitet.** Ein Verkaufsstück kommt in mehreren Kartons (das Regal BILLY mit 200 x 28 x 237 cm von IKEA sind 6 Pakete; das KALLAX mit 147 x 147 cm 2 Pakete mit 17,5 und 19,36 kg); gelagert wird auf dem Boden oder im Langgutregal; gehandhabt wird zu zweit oder mit Gerät; geliefert wird mit eigenem Transport und manchmal montiert.

**Besondere Prozesse.** Alle Kartons eines Stücks annehmen und einlagern; das vollständige Set reservieren und kommissionieren; prüfen, dass alle hinausgehen; Lieferung mit Termin; Montage als Dienstleistung.

**Typische Ausnahmen.** Von sechs Kartons kommt einer; ein gestoßener Karton macht das Stück unbrauchbar; der Kunde schickt nur einen Karton zurück; das Stück passt nicht durch die Tür des Kunden.

**Öffentliche Daten.** UPS und FedEx nehmen Pakete bis 150 lb und 9 Fuß Länge an; was darüber liegt, geht als Sammelgut (Flexport).

**KPI.** Vollständige Sets beim Versand, Schäden, pünktliche Lieferungen, Quadratmeter pro Stück.

**Abdeckung.**
- Maße und Gewicht pro Paket als Verpackungsebenen: **teilweise** (die Verpackungshierarchie beschreibt Mengen, nicht „verschiedene Teile eines Stücks“).
- Sets als Satz von Kartons: **teilweise** (ein Set kann die Kartons als Komponenten haben, aber Einlagerung und Kommissionierung erzwingen nicht, dass sie zusammen hinausgehen).
- Bodenplätze nach Quadratmeter oder nach Paletten: erfüllt (`capacityUom`, `maxVolumeM3`).
- „Stück aus mehreren Kartons“, das als vollständiges Set angenommen, gelagert, kommissioniert und versendet wird: **fehlt**. Das ist das Zentrale der Branche.

### 3.15 Baustoffe

**Wie es arbeitet.** Säcke mit 25 und 50 kg (Zement, Mörtel, Kies), Betonstahl pro Tonne, Platten, Eimer mit 19 L; viel Hoffläche unter freiem Himmel; Verkauf in seltenen Einheiten (Tonne, Meter, m²); eigener Transport.

**Besondere Prozesse.** Umrechnung von Einheiten (Betonstahl 3/8" mit 12 m wiegt 0,560 kg/m, 6,72 kg pro Stab und wird pro Tonne mit etwa 149 Stäben verkauft, laut Home Depot México); Ausgabe über die Waage; FIFO bei Zement (wird durch Feuchtigkeit hart); Hof mit Stellplätzen.

**Typische Ausnahmen.** Gerissener oder feuchter Sack; Gewichtsdifferenz an der Waage; eine Tonne ergibt nicht die erwartete Stabzahl (schwankt); gefrorene Dichtungsmasse.

**KPI.** Genauigkeit nach Gewicht, Schwund durch Feuchtigkeit, Ausgaben pro Stunde.

**Abdeckung.**
- Einheiten mit Faktor und Mengen mit Dezimalstellen: erfüllt.
- Gewicht pro Lagerplatz: erfüllt.
- Variabler Faktor (eine Tonne sind nicht immer 149 Stäbe): **teilweise** (variables Gewicht pro Einheit ja, variabler Faktor zwischen Einheiten nein).
- Hof als Lagerplätze des Lagers: erfüllt (Bodenplätze; der Lkw-Hof ist ein anderes Modul).
- Ausgabe über die Waage (Brutto- und Leergewicht des Lkw): **fehlt**.

### 3.16 Kosmetik

**Wie es arbeitet.** Charge und MHD sichtbar; Produkte ähnlich wie Arzneimittel, aber mit eigenen Vorschriften; entzündbare Aerosole; Muster und Tester; viel VAS (Geschenksets, Saison).

**Vorschriften.** NOM-141-SSA1/SCFI-2012 (Kennzeichnung von Kosmetik), NOM-259-SSA1-2022 (gute Herstellungspraxis für Kosmetik). Der Prüfleitfaden des Bundesstaats Puebla für Verkauf und Vertrieb von Kosmetik verlangt physische Trennung zwischen Produktgruppen, sichtbare Charge auf der Verpackung und Aufzeichnungen der Abgänge nach Charge und Ziel.

**Regeln.** Aerosole (Klasse 2.1) getrennt von Oxidationsmitteln und von Hitze; FEFO; Tester außerhalb des verkaufsfähigen Bestands.

**Abdeckung.** Charge, MHD, FEFO, Sets und VAS: erfüllt. Aerosole in der Trennung: erfüllt als Gefahrenklasse. Aufzeichnung der Abgänge nach Charge und Ziel: **teilweise** (Bewegungen; die Abfrage zur Vorwärts-Rückverfolgung fehlt, wie bei der Apotheke).

### 3.17 Bücher und Schreibwaren

**Wie es arbeitet.** ISBN als Code; Verkauf in Konsignation an Buchhandlungen; viele Retouren (Branchenstandard 30 % laut Publishers Weekly), die etwa sechs Monate nach Erscheinen beginnen und über ein Jahr andauern können; Beschädigtes („hurts“) wird nicht wieder verkauft.

**Abdeckung.** Barcode pro Artikel: erfüllt. Retouren mit Prüfung und Verwendung: erfüllt. Konsignation beim Kunden (Bestand, der schon hinausging, aber noch nicht verkauft ist): **fehlt** (das WMS weiß, was hinausging, nicht was der Kunde verkauft hat). Schreibwaren zur Schulsaison: wie Mode.

### 3.18 Agrar (Dünger, Saatgut und Agrochemie)

**Wie es arbeitet.** Sehr ausgeprägte Saison; Säcke mit 25 bis 50 kg; oxidierende Dünger (Ammoniumnitrat ist Klasse 5.1); Pflanzenschutzmittel in isoliertem Bereich; Saatgut mit Charge, Keimfähigkeit und Behandlung.

**Vorschriften.** NOM-232-SSA1-2009 (Verpackung und Kennzeichnung von Pflanzenschutzmitteln); der Gesundheitsleitfaden des Bundesstaats Puebla für Betriebe, die Pflanzenschutzmittel und Pflanzennährstoffe vertreiben, verlangt getrennte, gekennzeichnete Bereiche, Schutzausrüstung, dass das Produkt in seiner Originalverpackung bleibt, und Etiketten mit Zulassungsnummer, MHD und Charge. NOM-251 verlangt Pflanzenschutzmittel in einem isolierten Bereich mit Zugangsbeschränkung (5.10.10).

**Regeln.** Oxidationsmittel fern von Entzündbarem und Brennbarem; Pflanzenschutzmittel fern von Lebensmitteln und Saatgut; FEFO bei Agrochemie.

**Abdeckung.** Gefahrenklassen, Trennung, Charge und MHD: erfüllt. Saatgut mit Keimfähigkeit in Prozent und Analysedatum: **teilweise** (ein Chargenattribut gibt es nicht; nur beim Artikel). Leere Agrochemie-Gebinde (Dreifachspülung und Sammlung): **fehlt**.

### 3.19 Tierbedarf

**Wie es arbeitet.** Schwere Futtersäcke (bis 20 kg oder mehr), hoher Umschlag im E-Commerce mit Abo, Tierarzneimittel auf Rezept, Zubehör in vielen Größen.

**Regeln.** Futter getrennt von Flohmitteln und Chemikalien; Tierarzneimittel wie Apotheke (Charge, MHD, manchmal Kühlkette); Schweres unten.

**Abdeckung.** Wie Lebensmittelgroßhandel und Apotheke. Wiederkehrender Auftrag per Abo: **fehlt** (gehört zum Vertriebssystem; das WMS bekommt nur den Auftrag).

---

## 4. Echte Produkte pro Branche

Vollständiger Katalog in `apps/server/src/demo/nichos/productos.ts`, mit der Quelle jeder Angabe. Abgerufen im Dezember 2026. Regel: Veröffentlicht die Quelle kein Maß und kein Gewicht, bleibt die Zelle leer, und die Notiz sagt es; kein Maß wurde erfunden. Wo die Quelle den Nettoinhalt angibt (400 g), wird er als Gewicht genutzt und als netto gekennzeichnet. In zwei Fällen wurde die Angabe aus dem Veröffentlichten berechnet und in der Notiz erklärt (Reifendurchmesser aus der Nenngröße; Filter von Zoll in Zentimeter).

Ehrlicher Stand: Autoteile, Apotheke, Kühlung, Mode, Baustoffe, Möbel und Getränke haben 10 oder mehr Produkte; **Elektronik hat 6** (die öffentlichen Datenblätter der Hersteller nennen Maße des Geräts, nicht des Kartons; Zubehör und Fernseher fehlen). Mexikanische Onlineshops veröffentlichen fast nie Kartonmaße oder Stück pro Karton: In einer echten Implementierung werden diese Daten bei der Annahme erhoben (mit Waage und Messgerät) und mit `item.uom_set` geladen.

### 4.1 Autoteile (10)

| Demo-SKU | Marke und Produkt | Gebinde | Gewicht kg | L x B x H cm | Charge / MHD / Seriennr. | Temp. / Gefahr / Kontrolle | Quelle |
|---|---|---|---|---|---|---|---|
| REF-LTH-24F-710 | LTH: Batterie L-24F-710 AGM 12 V 70 Ah | Stück (BCI-Gruppe 24F) | 16.77 | 27.8 x 17.4 x 21.9 | Charge | Klasse 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/24f-agm) |
| REF-LTH-47-660 | LTH: Batterie L-47(LN2)-660 AGM 12 V 60 Ah | Stück (Gruppe 47 / LN2) | 17.35 | 24.1 x 17.4 x 18.9 | Charge | Klasse 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/47-agm) |
| REF-LTH-24R-530 | LTH: Batterie L-24R-530 | Stück (BCI-Gruppe 24R) | 17.373 | 27.8 x 17.4 x 22 | Charge | Klasse 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/baterias-lth/24r) |
| REF-NGK-BKR6E11 | NGK: Zündkerze BKR6E-11 | Stück | 0.046 |  |  |  | [partsouq.com](https://partsouq.com/es/shop/product/BKR6E11-ngk-spark-plug/12876439) |
| REF-NGK-IZFR6B | NGK: Iridium-Zündkerze IZFR6B | Stück | 0.049 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/IZFR6B-ngk-spark-plug/16588551) |
| REF-NGK-BPR6E02 | NGK: Zündkerze BPR6E/02 (Bestandsnummer 6464) | Laut Angebot |  |  |  |  | [partsouq.com](https://partsouq.com/shop/product/6464-ngk-spark-plug-bpr6e-02/17892876) |
| REF-NIS-410602581R | Nissan (Original): Bremsbeläge vorn 410602581R | Satz | 1.255 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/410602581R-nissan-padlined-fr-brake/16180107) |
| REF-NIS-41060ZC025 | Nissan (Original): Scheibenbremsbelagsatz 41060ZC025 | Satz | 2.224 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/41060ZC025-nissan-pad-kit-disc-brake/18226571) |
| REF-FRAM-PH3593A | FRAM: Ölfilter Extra Guard PH3593A (Gewinde 20 x 1.5 mm) | Stück |  | 7.67 x 7.67 x 8.61 |  |  | [plumbersstock.com](https://www.plumbersstock.com/3rd_10887466_ph3593aframoilfilter.html) |
| REF-MICH-2055516-P4 | Michelin: Reifen Primacy 4 205/55 R16 91W | Stück |  | 63.2 x 63.2 x 20.5 |  |  | [muchoneumatico.com](https://www.muchoneumatico.com/neumaticos/58091-20555r16-91w-primacy-4.html) |

Notizen (was die Quelle nicht angibt oder wie die Angabe ermittelt wurde):

- REF-LTH-24F-710: Gewicht mit Elektrolyt. Klasse 8 (ätzend) für die Trennung in der Demo; eine „auslaufsichere“ AGM-Batterie kann beim Transport ausgenommen sein, wenn sie die entsprechende Prüfung besteht: Bestätige das mit dem Datenblatt des Herstellers. Die Charge ist das Herstellungsdatum (FIFO, damit sie nicht entladen verkauft wird).
- REF-LTH-24R-530: Die Quelle veröffentlicht die Ah nicht.
- REF-NGK-BKR6E11: Die Quelle nennt keine Maße der Verpackung.
- REF-NGK-IZFR6B: Keine Maße in der Quelle.
- REF-NGK-BPR6E02: Das Angebot nennt 2.083 kg, was nicht zu einer einzelnen Zündkerze passt (vermutlich eine Mehrfachverpackung). Wird erst genutzt, wenn die Verpackung bestätigt ist.
- REF-FRAM-PH3593A: Die Quelle nennt 3.02 in Durchmesser und 3.39 in Länge; hier in cm und als umhüllender Karton. Kein Gewicht in der Quelle.
- REF-MICH-2055516-P4: Die Quelle nennt Breite 205 mm, Felge 16" und Tragfähigkeitsindex 91 (615 kg). Der Gesamtdurchmesser (632 mm) wird aus der Größe berechnet: 406.4 mm Felge + 2 x 112.75 mm Flanke (55 % von 205). Kein Gewicht in der Quelle. Die DOT-Nummer enthält Woche und Jahr der Herstellung: wird als Charge geführt.

### 4.2 Apotheke und Medizinprodukte (10)

| Demo-SKU | Marke und Produkt | Gebinde | Gewicht kg | L x B x H cm | Charge / MHD / Seriennr. | Temp. / Gefahr / Kontrolle | Quelle |
|---|---|---|---|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra: Paracetamol 500 mg | Packung mit 20 Tabletten |  |  | Charge, MHD |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/tempra-500mg-con-20-tabletas-paracetamol) |
| FAR-ASPIRINA-500-40 | Aspirina: Acetylsalicylsäure 500 mg | Packung mit 40 Tabletten |  |  | Charge, MHD |  | [wecarepharma.mx](https://wecarepharma.mx/products/aspirina-500mg-con-40-tabletas-acido-acetilsalicilico) |
| FAR-AMOXIL-500-12 | Amoxil: Amoxicillin 500 mg (Antibiotikum) | Packung mit 12 Kapseln |  |  | Charge, MHD |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/amoxil-500mg-con-12-capsulas-amoxicilina) |
| FAR-OMEPRAZOL-20-14 | Avivia: Omeprazol 20 mg | Packung mit 14 Kapseln |  |  | Charge, MHD |  | [wecarepharma.mx](https://wecarepharma.mx/products/omeprazol-20mg-con-14-avivia-capsulas) |
| FAR-METFORMINA-850-30 | Alpharma: Metformin 850 mg | Packung mit 30 Tabletten |  |  | Charge, MHD |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/metformina-850mg-con-30-alpharma-tabletas) |
| FAR-RIVOTRIL-2-30 | Rivotril (Roche): Clonazepam 2 mg | Packung mit 30 Tabletten |  |  | Charge, MHD | kontrollpflichtig | [wecarepharma.mx](https://wecarepharma.mx/collections/vendors/products/rivotril-clonazepam-tabletas-2mg-con-30) |
| FAR-HUMULIN-N-10ML | Humulin N (Lilly): Isophan-Humaninsulin 100 I.E./ml | Durchstechflasche mit 10 ml (1.000 I.E.), Packung mit 1 |  |  | Charge, MHD | Gekühlt | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen (Lilly): Isophan-Humaninsulin 100 I.E./ml, Fertigpen 3 ml | Packung mit 5 Pens |  |  | Charge, MHD | Gekühlt | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-ELECTROLIT-MAR-625 | Electrolit (Pisa): Orale Elektrolytlösung Geschmack Maracuja | Flasche mit 625 ml |  |  | Charge, MHD |  | [app.invima.gov.co](https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf) |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak: Spritze 3 ml mit Kanüle 22G x 32 mm (Medizinprodukt) | Packung mit 5 |  |  | Charge, MHD |  | [wecarepharma.mx](https://wecarepharma.mx/products/jeringa-plastipak-3ml-22gx32mm-con-5) |

Notizen (was die Quelle nicht angibt oder wie die Angabe ermittelt wurde):

- FAR-TEMPRA-500-20: Keine Maße und kein Gewicht in der Quelle.
- FAR-RIVOTRIL-2-30: Die Quelle sagt „unterliegt besonderer Gesundheitskontrolle“ und Verkauf nur auf Rezept. Wird im kontrollierten Käfig gelagert.
- FAR-HUMULIN-N-10ML: Bei 2 bis 8 °C lagern, nicht einfrieren (laut Quelle). Kühlkette ab dem Tor.
- FAR-ELECTROLIT-MAR-625: Die Warnung 368-2024 der Invima (Kolumbien) meldet den Diebstahl von 12.000 Stück der Charge M24J477: Die Demo nutzt sie als Chargensperre.
- FAR-JER-PLASTIPAK-3ML: Steril: Charge und MHD der Sterilisation.

### 4.3 Gekühlte und tiefgekühlte Lebensmittel (10)

| Demo-SKU | Marke und Produkt | Gebinde | Gewicht kg | L x B x H cm | Charge / MHD / Seriennr. | Temp. / Gefahr / Kontrolle | Quelle |
|---|---|---|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala: Frische Vollmilch | Karton mit 1 L |  |  | Charge, MHD | Gekühlt | [chedraui.com.mx](https://www.chedraui.com.mx/leche-entera-lala-fresca-carton-1l-3012008/p) |
| FRI-YOPLAIT-NAT-1KG | Yoplait: Naturjoghurt, gerührt | 1 kg | 1 |  | Charge, MHD | Gekühlt | [chedraui.com.mx](https://www.chedraui.com.mx/Yoghurt-Yoplait-Batido-Natural-1Kg-3098934/p) |
| FRI-LALA-OAXACA-400 | Lala: Oaxaca-Käse | 400 g | 0.4 |  | Charge, MHD | Gekühlt | [soriana.com](https://www.soriana.com/queso-lala-oaxaca--400-g/1108679.html) |
| FRI-LALA-OAXACA-L-400 | Lala: Oaxaca-Käse light | 400 g | 0.4 |  | Charge, MHD | Gekühlt | [soriana.com](https://www.soriana.com/queso-lala-oaxaca-light--400-g/1421544.html) |
| FRI-FUD-OAXACA | Fud: Oaxaca-Käse | In der Quelle nicht angegeben |  |  | Charge, MHD | Gekühlt | [lacomer.com.mx](https://www.lacomer.com.mx/lacomer/?_ga=2.268532983.721467646.1681939181-350860328.1649281591#!/detarticulo/7501040083747/0/34/1///34) |
| FRI-LAHUERTA-COMB-500 | La Huerta: Tiefkühl-Gemüsemischung | Beutel mit 500 g | 0.5 |  | Charge, MHD | Tiefgekühlt | [chedraui.com.mx](https://www.chedraui.com.mx/Combinado-de-Vegetales-La-Huerta-500g-3101048/p) |
| FRI-BACHOCO-NUGGETS-500 | Bachoco: Hähnchenbrust-Nuggets | 500 g | 0.5 |  | Charge, MHD | Tiefgekühlt | [walmart.com.mx](https://www.walmart.com.mx/opiniones/productos/00750110154633) |
| FRI-BACHOCO-PECHUGA-KG | Bachoco: Frische Hähnchenbrust | Pro Kilo |  |  | Charge, MHD | Gekühlt | [soriana.com](https://www.soriana.com/pechuga-de-pollo-bachoco-kg/304869.html) |
| FRI-BACHOCO-FILETE-KG | Bachoco: Hähnchenbrustfilet | Pro Kilo |  |  | Charge, MHD | Gekühlt | [soriana.com](https://www.soriana.com/filete-de-pechuga-de-pollo-bachoco-kg/304871.html) |
| FRI-PECHUGA-CONG-KG | Ohne Marke in der Quelle: Hähnchenbrust ohne Knochen, tiefgekühlt | Pro Kilo |  |  | Charge, MHD | Tiefgekühlt | [chedraui.com.mx](https://www.chedraui.com.mx/pechuga-de-pollo-sin-hueso-congelado-por-kg-3109878/p) |

Notizen (was die Quelle nicht angibt oder wie die Angabe ermittelt wurde):

- FRI-LALA-ENTERA-1L: Die Quelle nennt weder Maße noch Bruttogewicht noch Stück pro Karton.
- FRI-YOPLAIT-NAT-1KG: Nettogewicht.
- FRI-FUD-OAXACA: Die Quelle nennt nur den Namen; das Gebinde fehlt.
- FRI-BACHOCO-PECHUGA-KG: Wird pro Kilo verkauft: Die Basiseinheit ist KG, und die Menge hat Dezimalstellen.

### 4.4 Mode und Schuhe (19)

| Demo-SKU | Marke und Produkt | Gebinde | Gewicht kg | L x B x H cm | Charge / MHD / Seriennr. | Temp. / Gefahr / Kontrolle | Quelle |
|---|---|---|---|---|---|---|---|
| MOD-FX-415306-CAF-25 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 25 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-25.5 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 25.5 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 26 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26.5 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 26.5 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 27 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27.5 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 27.5 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 28 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28.5 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 28.5 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 29 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29.5 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 29.5 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-30 | Flexi: Freizeit-Sneaker Herren Modell 415306 braun Größe 30 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415307-CAF-27 | Flexi: Freizeit-Sneaker Slip-on Modell 415307 braun Größe 27 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421929711-sneaker-casual-slip-on-flexi-para-hombre-estilo-415307-cafe) |
| MOD-FX-419801-NEG-27 | Flexi: Freizeit-Sneaker Modell 419801 schwarz Größe 27 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421866023-sneaker-casual-flexi-para-hombre-estilo-419801-negro) |
| MOD-FX-421503-NEG-27 | Flexi: Slip-on-Halbschuh Leder Modell 421503 schwarz Größe 27 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421954553-calzado-slip-on-semivestir-flexi-para-hombre-con-100%25-piel-estilo-421503-negro) |
| MOD-FX-419409-CAF-27 | Flexi: Freizeit-Stiefelette Leder Modell 419409 braun Größe 27 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500277126142-botin-casual-de-piel-flexi-para-hombre-estilo-419409-cafe) |
| MOD-FX-420903-CAF-27 | Flexi: Chunky-Sneaker Modell 420903 braun Größe 27 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421979662-sneaker-chunky-casual-flexi-para-hombre-estilo-420903-cafe) |
| MOD-QUI-88701-NEG-27 | Quirelli: Bürohalbschuh Modell 88701 schwarz Größe 27 | Paar im Einzelkarton |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7506212670121-zapato-casual-para-oficina-quirelli-con-plantilla-hexafoam--para-hombre---estilo-88701-negro) |
| MOD-LEV-501-0193-3232 | Levi's: Jeans 501 Original 00501-0193 blau 32x32 | Stück, gefaltet |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |
| MOD-LEV-501-0193-3832 | Levi's: Jeans 501 Original 00501-0193 blau 38x32 | Stück, gefaltet |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |

Notizen (was die Quelle nicht angibt oder wie die Angabe ermittelt wurde):

- MOD-FX-415306-CAF-25: Größen 25 bis 30 mit halben Größen laut Quelle. Kein Gewicht und keine Kartonmaße.
- MOD-FX-415307-CAF-27: Größe 27 ist ein Beispiel innerhalb des Größenbereichs der Marke; der Größenlauf dieses Modells wurde nicht geprüft.
- MOD-FX-419409-CAF-27: Die Saison ist ein Beispiel (die Quelle nennt sie nicht).
- MOD-LEV-501-0193-3232: Die Quelle zeigt 32x32 (Modell) und 38x32; sie veröffentlicht weder den vollständigen Größenlauf noch das Gewicht.

### 4.5 Baustoffe (10)

| Demo-SKU | Marke und Produkt | Gebinde | Gewicht kg | L x B x H cm | Charge / MHD / Seriennr. | Temp. / Gefahr / Kontrolle | Quelle |
|---|---|---|---|---|---|---|---|
| CON-CEMEX-EXTRA-50 | Cemex: Zement Extra grau CPC 30R RS | Sack mit 50 kg | 50 |  | Charge |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-de-50-kg-cpc-30r-rs-754373) |
| CON-CEMEX-EXTRA-25 | Cemex: Zement Extra grau CPC 30R RS | Sack mit 25 kg | 25 |  | Charge |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-cemex-25-kg-cpc-30r-rs-457420) |
| CON-CEMEX-IMPERCEM-50 | Cemex: Zement Impercem grau | Sack mit 50 kg | 50 |  | Charge |  | [pro.homedepot.com.mx](https://pro.homedepot.com.mx/pro/materiales-de-construccion/basicos-de-construccion/cemento/impercem-50kg-257693) |
| CON-CEMEX-MORTERO-50 | Cemex: Mauermörtel mit hoher Haftung | Sack mit 50 kg | 50 |  | Charge |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-de-albanileria-de-alta-adherencia-50-kg-981862) |
| CON-CEMEX-OPTIMO-25 | Cemex: Mörtel Óptimo | Sack mit 25 kg | 25 |  | Charge |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-optimo-cemex-25kg-534833) |
| CON-GRAVA-VOLC-50 | Ohne Marke in der Quelle: Vulkankies grau | Sack mit 50 kg | 50 |  |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/grava-volcanica-gris-50-kg-380620-380620) |
| CON-VARILLA-38-12M | Ohne Marke in der Quelle: Gerippter Betonstahl gerade R-42 3/8" (9.5 mm), 12 m | Verkauf pro Tonne (~149 Stäbe) | 6.72 | 1200 x 0.95 x 0.95 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/varilla-corrugada-recta-r-42-3-8-12-metros-1-tonelada-r42-177788) |
| CON-USG-DUROCK-1244 | USG Durock Forte: Zementplatte DKNG13244, 12.7 mm | Platte 1.22 x 2.44 m | 38.99 | 244 x 122 x 1.27 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/tablero-de-cemento-usg-durock-forte-122-x-244-m-dkng13244-400783) |
| CON-FESTER-IMPERF4-19 | Fester: Dachabdichtung Imperfácil Total 4 Jahre weiß | Eimer mit 19 L |  |  | Charge, MHD |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-impermeabilizante-imperfacil-total-4-anos-blanco-19-l-101110) |
| CON-FESTERBOND-19 | Fester: Festerbond (Haftvermittler) | Eimer mit 19 L |  |  | Charge, MHD |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-festerbond-cubeta-19-lts-festerbond-458756) |

Notizen (was die Quelle nicht angibt oder wie die Angabe ermittelt wurde):

- CON-CEMEX-EXTRA-50: Keine Sackmaße in der Quelle. Die Charge (Abfülldatum) dient der FIFO-Verbrauchsfolge: Zement wird durch Feuchtigkeit hart.
- CON-VARILLA-38-12M: Drei Mengeneinheiten für denselben Artikel: Stab mit 12 m (6.72 kg), Meter (0.560 kg) und Tonne (~149 Stäbe, schwankt). Gelagert im Kragarmregal oder auf dem Boden mit Abstandhaltern.
- CON-USG-DUROCK-1244: Das Datenblatt zeigt auch 127 cm Breite, was nicht zum Titel passt; es werden die Maße aus dem Titel verwendet (1.22 x 2.44 m).
- CON-FESTER-IMPERF4-19: Kein Gewicht und keine Eimermaße in der Quelle. Vor Frost schützen.

### 4.6 Möbel und Sperrgut (10)

| Demo-SKU | Marke und Produkt | Gebinde | Gewicht kg | L x B x H cm | Charge / MHD / Seriennr. | Temp. / Gefahr / Kontrolle | Quelle |
|---|---|---|---|---|---|---|---|
| MUE-IKEA-BILLY-59581515 | IKEA: BILLY Bücherregal 200 x 28 x 237 cm (595.815.15) | 6 Pakete |  | 200 x 28 x 237 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/billy-librero-s59581515/) |
| | ↳ Paket: 2 x BILLY Bücherregal 205.220.46 | | 39.95 | 207 x 30 x 13 | | | |
| | ↳ Paket: 1 x BILLY Bücherregal 505.220.40 | | 25.28 | 206 x 39 x 7 | | | |
| | ↳ Paket: 1 x BILLY Aufsatzelement 405.252.75 | | 4.96 | 38 x 38 x 8 | | | |
| | ↳ Paket: 2 x BILLY Aufsatzelement 805.252.78 | | 7.65 | 78 x 38 x 6 | | | |
| MUE-IKEA-KALLAX-30275861 | IKEA: KALLAX Regal weiß 147 x 39 x 146.5 cm (302.758.61) | 2 Pakete |  | 147 x 39 x 146.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/kallax-estante-blanco-30275861/) |
| | ↳ Paket: 1 x Paket 1 | | 17.5 | 151 x 41 x 17 | | | |
| | ↳ Paket: 1 x Paket 2 | | 19.36 | 144 x 40 x 11 | | | |
| MUE-IKEA-MALM-C2-80214549 | IKEA: MALM Kommode 2 Schubladen weiß (802.145.49) | Möbel zum Selbstaufbau |  | 40 x 48 x 55 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C3-90473151 | IKEA: MALM Kommode 3 Schubladen weiß (904.731.51) | Möbel zum Selbstaufbau |  | 80 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C4-30473154 | IKEA: MALM Kommode 4 Schubladen weiß (304.731.54) | Möbel zum Selbstaufbau |  | 80 x 48 x 100 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C6-60360476 | IKEA: MALM Kommode 6 Schubladen weiß (603.604.76) | Möbel zum Selbstaufbau |  | 80 x 48 x 123 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-D6-30360468 | IKEA: MALM Doppelkommode 6 Schubladen weiß (303.604.68) | Möbel zum Selbstaufbau |  | 160 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-TOC-10203610 | IKEA: MALM Frisiertisch weiß (102.036.10) | Möbel zum Selbstaufbau |  | 120 x 41 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-ESC-60214159 | IKEA: MALM Schreibtisch weiß (602.141.59) | Möbel zum Selbstaufbau |  | 140 x 65 x 72 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-CAJA-00252719 | IKEA: MALM Bettkasten weiß (002.527.19) | Möbel zum Selbstaufbau |  | 95 x 62 x 20.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |

Notizen (was die Quelle nicht angibt oder wie die Angabe ermittelt wurde):

- MUE-IKEA-BILLY-59581515: Maße des aufgebauten Möbels; die Pakete sind das, was zusammen gelagert und versendet wird.
- MUE-IKEA-MALM-C2-80214549: Maße des aufgebauten Möbels (Breite x Tiefe x Höhe). Der Leitfaden veröffentlicht weder Pakete noch Gewichte: Sie werden bei der Annahme erfasst.

### 4.7 Getränke (10)

| Demo-SKU | Marke und Produkt | Gebinde | Gewicht kg | L x B x H cm | Charge / MHD / Seriennr. | Temp. / Gefahr / Kontrolle | Quelle |
|---|---|---|---|---|---|---|---|
| BEB-COCA-600 | Coca-Cola: Erfrischungsgetränk Coca-Cola | Flasche mit 600 ml |  |  | Charge, MHD |  | [walmart.com.mx](https://www.walmart.com.mx/ip/refresco-coca-cola-600-ml/00000007500761) |
| BEB-COCA-2500 | Coca-Cola: Erfrischungsgetränk Coca-Cola Original | Flasche mit 2.5 L |  |  | Charge, MHD |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/refresco-coca-cola-original-2-5-l/00750105530524) |
| BEB-SPRITE-600 | Sprite: Erfrischungsgetränk Zitrone-Limette | Flasche mit 600 ml |  |  | Charge, MHD |  | [chedraui.com.mx](https://www.chedraui.com.mx/refresco-sprite-lima-limon-600ml-3101721/p) |
| BEB-CIEL-1L-6 | Ciel: Gereinigtes Trinkwasser ohne Kohlensäure | Pack mit 6 Flaschen zu 1 L |  |  | Charge, MHD |  | [chedraui.com.mx](https://www.chedraui.com.mx/Agua-Natural-Purificada-Ciel-6-Botellas-de-1L-cu-3277687/p?ta=1736854543) |
| BEB-CIEL-600 | Ciel: Gereinigtes Trinkwasser ohne Kohlensäure | Flasche mit 600 ml |  |  | Charge, MHD |  | [chedraui.com.mx](https://www.chedraui.com.mx/agua-natural-purificada-ciel-600ml-3041390/p) |
| BEB-TOPOCHICO-355-4 | Topo Chico: Mineralwasser (Glas) | 4er-Pack mit 355 ml |  |  | Charge, MHD |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/agua-mineral-topo-chico-4-pack-de-355-ml-c-u/00002113602037) |
| BEB-CORONA-LATA-12 | Corona Extra: Helles Bier | 12 Dosen mit 355 ml |  |  | Charge, MHD |  | [soriana.com](https://www.soriana.com/cerveza-corona-extra-12-pack-355-ml-lata/11060645.html) |
| BEB-CORONA-BOT-12 | Corona Extra: Helles Bier, Einweg | 12 Flaschen mit 355 ml |  |  | Charge, MHD |  | [walmart.com.mx](https://www.walmart.com.mx/ip/cerveza-clara-corona-extra-no-retornable-12-pack-botellas-355-ml-c-u/00750106410132) |
| BEB-ENVASE-PET-RET | Coca-Cola: PET-Mehrwegflasche (leer) | Stück |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |
| BEB-ENVASE-VID-RET | Coca-Cola: Glas-Mehrwegflasche (leer) | Stück |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |

Notizen (was die Quelle nicht angibt oder wie die Angabe ermittelt wurde):

- BEB-CIEL-1L-6: Stück = Flasche, Pack = 6: zwei Mengeneinheiten.
- BEB-TOPOCHICO-355-4: Glas: zerbrechlich, wird nicht wie PET gestapelt.
- BEB-CORONA-LATA-12: Alkoholisches Getränk: Verkauf nach Alter und Uhrzeit beschränkt (Regeln des Kunden, nicht des Lagers).
- BEB-ENVASE-PET-RET: Wird laut Quelle 20- bis 25-mal wiederverwendet. Ein Betriebsmittel, das zurückkommt: Es wird gezählt und mit dem Kunden abgeglichen.
- BEB-ENVASE-VID-RET: Wird laut Quelle 35- bis 50-mal wiederverwendet.

### 4.8 Elektronik und Hochwertiges (6)

| Demo-SKU | Marke und Produkt | Gebinde | Gewicht kg | L x B x H cm | Charge / MHD / Seriennr. | Temp. / Gefahr / Kontrolle | Quelle |
|---|---|---|---|---|---|---|---|
| ELE-LEN-E14G6-INTEL | Lenovo: ThinkPad E14 Gen 6 (Intel) 21M7 | Stück im Karton | 1.44 | 31.3 x 21.93 x 1.8 | Seriennr. | Klasse 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_Intel/ThinkPad_E14_Gen_6_Intel_Spec.pdf) |
| ELE-LEN-E14G6-AMD | Lenovo: ThinkPad E14 Gen 6 (AMD) | Stück im Karton | 1.44 | 31.3 x 21.93 x 1.8 | Seriennr. | Klasse 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_AMD/ThinkPad_E14_Gen_6_AMD_Spec.pdf) |
| ELE-LEN-SLIM3-15IAN8 | Lenovo: IdeaPad Slim 3 15IAN8 | Stück im Karton | 1.55 | 35.93 x 23.5 x 1.79 | Seriennr. | Klasse 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/IdeaPad/IdeaPad_Slim_3_15IAN8/IdeaPad_Slim_3_15IAN8_Spec.pdf) |
| ELE-SAM-A16-128-NEG | Samsung: Galaxy A16 SM-A165M 128 GB schwarz | Stück im Karton | 0.2 | 16.44 x 7.79 x 0.79 | Seriennr. | Klasse 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-VCL | Samsung: Galaxy A16 SM-A165M 128 GB hellgrün | Stück im Karton | 0.2 | 16.44 x 7.79 x 0.79 | Seriennr. | Klasse 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-GRI | Samsung: Galaxy A16 SM-A165M 128 GB grau | Stück im Karton | 0.2 | 16.44 x 7.79 x 0.79 | Seriennr. | Klasse 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |

Notizen (was die Quelle nicht angibt oder wie die Angabe ermittelt wurde):

- ELE-LEN-E14G6-INTEL: Maße und Gewicht des Geräts, nicht des Kartons (PSREF nennt sie nicht). Lithium-Ionen-Akku mit 47 oder 57 Wh im Gerät: UN 3481, Klasse 9.
- ELE-LEN-SLIM3-15IAN8: Akku mit 47 Wh.
- ELE-SAM-A16-128-NEG: Maße des Telefons, nicht des Kartons. Die Seriennummer ist die IMEI.

---

## 5. Vorführszenarien (`pnpm seed:nicho`)

```
pnpm seed:nicho farmacia | frio | moda | refacciones   # eine Branche in eigener Organisation
pnpm seed:nicho todos                                  # alle vier in einer Organisation
pnpm seed:nicho moda -- --completo                     # große Variante (200 Aufträge bei Mode)
```

Jedes Szenario baut das Lager auf (Zonen, Lagerplätze mit ihren Attributen, Warengruppen, Branchen-Einstellungen, Thema, Partner), legt die echten Produkte aus dem Katalog an und spielt einen Betriebstag mit seinen Ausnahmen durch, **nur mit Befehlen** (genau wie das Personal in der Halle). Am Ende gibt es aus, wie oft jeder Schritt lief und mit welcher Meldung das System jede Ausnahme gestoppt hat. Code in `apps/server/src/demo/nichos/`; Tests in `apps/server/test/nichos.test.ts` (reduzierte Größe). Mit `--completo` laden die vier Branchen auf dem Entwicklungsrechner in etwa 12 Sekunden.

| Branche | Lager | Aufbau | Betriebstag | Ausnahmen, die das System stoppt oder löst |
|---|---|---|---|---|
| farmacia | FAR | Quarantänen für Umgebungstemperatur, Kühlung und Kontrollpflichtiges; allgemeines Lager mit einem Produkt pro Fach; Kühlkette 2-8 °C; Käfig für Kontrollpflichtiges; Klassen mit übergeordneter Klasse; FEFO, Mindestrestlaufzeit von 180 Tagen für die Annahme und 90 für die Kommissionierung | Lieferavis des Labors mit Chargen, alles in Quarantäne, Freigabe durch die fachlich verantwortliche Person, Einlagerung, Aufträge zweier Apotheken, FEFO-Welle, Packen, Versand, Zählung des Kontrollpflichtigen | Insulin mit 11 °C am Tor abgewiesen; Antibiotikum mit 60 Tagen Restlaufzeit abgewiesen; Clonazepam außerhalb des Käfigs blockiert; Charge mit Warnung (gestohlen) gesperrt und nicht zugeteilt |
| frio | CFR | Kühl- und Tiefkühlkammer (eine Charge pro Palette), tiefgekühlte Quarantäne und Schwundplatz; Warengruppen Molkerei und Fleisch (unter Gekühlt) und Tiefkühl mit eigenem Bereich, eigener Aktion und Mindestrestlaufzeit; bald ablaufende Milchcharge per Migration geladen | Annahme mit Temperatur pro Position, Einlagerung, Qualitäts-Prüfentscheid, Aufträge mit Hähnchen pro Kilo, FEFO-Welle, Versand, Schwund, Zählung der Tiefkühlware | Joghurt mit 9 °C abgewiesen; Nuggets mit -12 °C gesperrt und als verloren entschieden; Tiefkühlware in die Kühlkammer blockiert; Milch mit 3 Tagen wird nicht kommissioniert (verlangt 5) und geht als Schwund hinaus |
| moda | MOD | Kommissionierplätze mit einer SKU in Schlangenlinie und Reserve; 19 SKU (11 Größen eines Modells); Packen Stück für Stück Pflicht; Versandkartons aus dem Katalog; Anfangsbestand per Migration | Saisonware kommt in die Reserve, Onlineaufträge mit 1-2 Stück, Welle, Packen mit Scan jedes Paars, Versand mit Sendungsnummer, Retoure mit RMA und Wiedereinlagerung, Zählung der Größen | Lagerplatz beim Kommissionieren leer (Zählung und Neuzuteilung auf die Reserve); Größe, die nicht zum Auftrag gehört, beim Packen abgewiesen |
| refacciones | REF | Fachboden für Kleinteile (eine SKU pro Fach), Reifenregal (8 pro Position), Fachboden für Batterien, geeignet für Klasse 8, mit 300 kg pro Boden; Trennungstabelle 8-3 und 8-2.1; FIFO nach Herstellungsdatum | Annahme vom Großhändler, Einlagerung, Aufträge dreier Werkstätten, Welle, Teillieferung, Altteile blind angenommen und an den Hersteller zurückgeschickt, Zählung hochwertiger Ware | Batterie auf normalen Fachboden blockiert; Bremsbeläge nicht im Fach (Fehlmenge, Zählung und Teillieferung) |

Was das Szenario **nicht** erfindet: Maße und Gewichte der Produkte (stammen aus dem Katalog mit Quelle). Was zur Demo gehört und im Code so gekennzeichnet ist: Innenmaße der Versandkartons, maximale Höhe und Gewicht der Paletten, Kapazität der Fachböden, Namen von Kunden und Lieferanten, Mengen, Chargen und Daten.

### 5.1 Was die Szenarien aufgedeckt haben (und korrigiert wurde)

Beim Durchspielen der vier Tage zeigte sich eine echte Lücke der gesteuerten Einlagerung: Der Vorschlag berücksichtigte keine Einlagerungen, die schon unterwegs waren. Bei Lagerplätzen für nur einen Artikel (Apotheke, Mode, Autoteile, Kühlhaus) bekamen zwei kurz nacheinander angenommene Positionen denselben leeren Platz, und die zweite kollidierte beim Bestätigen („La ubicación A-01-01-01 no admite mezclar artículos“). Korrigiert in `src/core/putaway.ts`: Ein Fach, das kein Mischen zulässt und auf die Palette eines Artikels wartet, wird keinem anderen mehr vorgeschlagen. Test: „acomodo: un hueco que espera su tarima no se sugiere a otro artículo“ in `test/nichos.test.ts`.

---

## 6. Thema pro Branche (für die Handbücher)

Die Branchenhandbücher erscheinen im Look ihres Lagers: Jedes Szenario setzt das Thema mit `setting.set` (`ui.theme` auf Lagerebene), sodass die Screenshots von FAR grün und die von MOD pflaumenfarben werden, ohne sonst etwas anzufassen. Die Presets wurden in `apps/web/src/lib/themes.ts` und im Schema von `src/modules/ui.ts` ergänzt, das den Kontrast nach WCAG AA (4.5:1) von Text auf Hintergrund und Karten, Buttons und Menü prüft. Die Marken sind erfunden und generisch; bevor man sie außerhalb der Demo nutzt, sollte man sie im Markenregister (IMPI, mexikanisches Markenamt) suchen.

| Preset | Branche | Erfundene Marke | Primär / Akzent / Menü | Hintergrund | Schrift | Vorgeschlagenes Logo (Beschreibung) |
|---|---|---|---|---|---|---|
| botica | Apotheke | Botica Alameda | #0f5c4d / #c2410c / #0b3d34 | #f3f7f6 | humanistisch, Radius 8 | Pappelblatt in einem Mörser, einfache durchgehende Linie |
| glaciar | Kühlkette | Cumbre Fría | #155e8a / #0e7490 / #0b2a40 | #eef5fa | geometrisch, Radius 12 | Berggipfel mit einer Schneeflocke an der Spitze |
| pasarela | Mode und E-Commerce | Paso Firme | #6d2851 / #d9485f / #3f1430 | #faf6f3 | geometrisch, Radius 14 | Stilisierter Schuhabdruck, der ein „P“ bildet |
| taller | Autoteile | El Pistón | #334155 / #ca8a04 / #1f2937 | #f1f2f4 | schmal, kompakt, Radius 4 | Kolben im Profil mit gekreuztem Schraubenschlüssel |
| obra | Baustoffe | La Cimbra | #7c2d12 / #ea580c / #292524 | #f5f3f0 | schmal, Radius 2 | Drei treppenartig gestapelte Blöcke |
| mercado | Lebensmittelhandel und Läden | La Milpa | #3f6212 / #b45309 / #26330f | #f7f7ef | humanistisch, Radius 10 | Maiskolben in einem Korb |

Die Themen `obra` und `mercado` haben noch kein Szenario: Sie stehen bereit für die Handbücher zu Baustoffen und Lebensmittelhandel/Laden (der Laden aus `seed:escala` kann `mercado` nutzen).

---

## 7. Was für diese Branche fehlt (alle Branchen, priorisiert)

Priorität 1 ist, was den Betrieb der Branche verhindert oder ihr eine Pflichtkontrolle nimmt; 2, was mit Risiko von Hand erledigt wird; 3, Verbesserung.

| Prio | Was fehlt | Branchen | Warum es wichtig ist |
|---|---|---|---|
| 1 | **Vorwärts-Rückverfolgung von Chargen** (an welche Kunden, Aufträge und Sendungen eine Charge ging) in einer Abfrage und exportierbar | Apotheke, Krankenhaus, Lebensmittel, Kosmetik, Getränke, Agrar | Ein Rückruf wird in Stunden beantwortet; heute wird er aus Bewegungen und Aufträgen rekonstruiert |
| 1 | **Stück aus mehreren Kartons** (Set, das vollständig angenommen, gelagert, kommissioniert und versendet wird) | Möbel, Haushaltsgeräte, große Autoteile | Ohne das gehen unvollständige Sets hinaus |
| 1 | **Gruppen, die sich nicht mischen** außerhalb der Gefahrenklassen (feucht mit trocken, Lebensmittel mit Chemikalie, roh mit gegart) | Lebensmittelgroßhandel, Kühlung, Tierbedarf, Agrar, gemischter Laden | Die NOM-251 verlangt es; heute geht es nur über getrennte Einlagerungszonen (Block „reglas“) |
| 2 | **Gewicht im GS1-128-Etikett** (AI 310n; Charge, MHD, Seriennummer, Menge und SSCC werden schon gelesen) | Kühlung, Lebensmittel, 3PL | Ohne das wird das echte Gewicht jedes Kartons mit variablem Gewicht getippt |
| 2 | Kontrollbuch für Kontrollpflichtiges (Bericht mit Format) und Prüfung des Kunden beim Verkauf von Kontrollpflichtigem | Apotheke, Krankenhaus | Besondere Gesundheitskontrolle |
| 2 | Laufende Temperaturerfassung der Kammern und Zeit außerhalb der Kühlung | Kühlung, Apotheke | Heute wird nur bei der Annahme gemessen |
| 2 | Mehrweggut mit Saldo pro Kunde | Getränke, Gas, Chemie in Fässern | Es ist Geld, das verloren geht |
| 2 | Höchstmenge pro Zone und pro Gefahrenklasse | Chemie, Agrar | NOM-005-STPS verlangt Höchstmengen pro Bereich |
| 2 | Modell als übergeordnete Einheit der Größenmatrix (Größenlauf auf einen Schlag anlegen, Bestand pro Modell) und Hängeware | Mode | Anlage und Abfrage Tausender SKU |
| 2 | Supersession von Teilenummern (die alte wird zur neuen) | Autoteile | Heute nur als Ersatzartikel pro Auftrag |
| 2 | Ausgabe über die Waage und variabler Faktor zwischen Einheiten (Tonne zu Stäben) | Baustoffe, Getreide | Verkauf nach Gewicht |
| 2 | Monatlicher Mindestbetrag und Staffeltarife in der Abrechnung | 3PL | Echte Verträge |
| 3 | Kommissionierung pro Lage | Getränke, Lebensmittelgroßhandel | Produktivität |
| 3 | Berechtigung pro Lagerplatz (Käfig für Hochwertiges) | Elektronik, Apotheke | Heute pro Zone und Sperre |
| 3 | Konsignation beim Kunden (was der Kunde verkauft hat) | Bücher, Krankenhaus | Gehört zum Vertriebssystem; das WMS könnte den Bericht empfangen |
| 3 | Chargenattribute (Keimfähigkeit, Analyse) | Agrar, Chemie | Heute gibt es nur Artikelattribute |
| 3 | Szenarien `seed:nicho` für Baustoffe, Möbel, Getränke, Lebensmittelgroßhandel, 3PL und Chemie | alle | Die Produkte sind schon im Katalog; es fehlt, ihren Tag aufzubauen |

---

## 8. Einstellungen und Regeln für die Integration der anderen Blöcke dieser Welle

Die Szenarien nutzen nur, was im Basis-Branch existiert. Bei der Integration:

- **„reglas“ (Warengruppen, Lagergruppen und Trennung).** Die Klassen der Demo in Warengruppen mit Trennung umwandeln: Apotheke (Arzneimittel > Kühlkette, Kontrollpflichtig; Medizinprodukte), Kühlung (Gekühlt > Molkerei, Fleisch; Tiefkühl; Rohes von Gegartem trennen), Autoteile (Kleinteile, Reifen, Batterien, Altteile; Batterien unverträglich mit Additiven und Aerosolen), Mode (Schuhe, Bekleidung). Für Lebensmittelgroßhandel und Tierbedarf die Trennung Lebensmittel / Reinigung / Pflanzenschutzmittel ergänzen.
- **„lpn“ (Behälter und Verpackungen).** Annahme pro Palette mit ihrer LPN und Sub-LPN pro Karton bei Kühlung und Apotheke; Mischpalette pro Tour bei Lebensmittelgroßhandel und Getränken; bei Möbeln die Kartons eines Stücks als Sub-LPN des Sets. Prüfen, dass der Katalog seiner Beispielprodukte diese nicht dupliziert (die hier sind pro Branche, mit SKU, die mit dem Präfix der Branche beginnen).
- **„motor“ (eigene Regeln).** Beispielregeln pro Branche für die Handbücher: „Kontrollpflichtiges wird nur an Kunden mit gültiger Lizenz kommissioniert“ (Apotheke); „kam der Lkw mit über 4 °C an, geht die ganze Annahme in Quarantäne“ (Kühlung); „Auftrag mit einem Stück kommt in den Karton ECO-ZAP“ (Mode); „Batterie, die vor mehr als 6 Monaten hergestellt wurde, wird nicht ohne Nachladen verkauft“ (Autoteile).
- **„admin“ (Berichte, Rollen und Felder).** Rolle „Fachlich verantwortliche Person“ (Quarantäne freigeben, Chargen sperren und freigeben); Stammdatenfelder „Zulassungsnummer“, „Teilenummer des Herstellers“, „Modell“, „Saison“, „UN“; Berichte zur Chargenrückverfolgung und zum Kontrollpflichtigen.

---

## 9. Lückenmatrix dieses Blocks (vor und nach diesem Branch)

| Prozess oder Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Wissensbasis pro Branche (19 Branchen) | fehlt | erfüllt | dieses Dokument |
| Echte Produkte mit Quelle (8 Branchen, 85 Produkte) | fehlt (die Demo nutzte erfundene Produkte) | erfüllt | `src/demo/nichos/productos.ts`; Test „cada producto cita su fuente...“ |
| Szenario Apotheke mit Quarantäne, Kühlkette, Kontrollpflichtigem und Rückruf | teilweise (Demo FAR ohne Ausnahmen) | erfüllt | `seed:nicho farmacia`; Test „farmacia > un día...“ |
| Szenario Kühlkette mit Temperatur, Prüfentscheid und Mindestrestlaufzeit pro Warengruppe | teilweise | erfüllt | `seed:nicho frio`; Test „cadena fría > un día...“ |
| Szenario Mode/E-Commerce mit Größenmatrix, Packen pro Stück und RMA | teilweise | erfüllt | `seed:nicho moda`; Test „moda y e-commerce > un día...“ |
| Szenario Autoteile mit Gefahrgut, Fehlmenge und Altteilen | teilweise | erfüllt | `seed:nicho refacciones`; Test „refacciones > un día...“ |
| Einlagerung: zwei Positionen kollidieren nicht im selben Fach für nur einen Artikel | fehlt (schlug beim Bestätigen fehl) | erfüllt | `src/core/putaway.ts`; Test „acomodo: un hueco que espera su tarima...“ |
| Echte Paletten im Karton- und Palettenkatalog (GMA und Euro) | fehlt | erfüllt | `catalogoTarimas` in `src/demo/nichos/comun.ts` |
| Thema pro Branche mit erfundener Marke | fehlt | erfüllt | Presets botica, glaciar, pasarela, taller, obra, mercado; Kontrasttest |
| Szenarien für Baustoffe, Möbel, Getränke, Lebensmittelgroßhandel, 3PL, Chemie | fehlt | fehlt | siehe Abschnitt 7 |

---

## 10. Offen (ehrlich gesagt)

- Elektronik hat 6 Produkte, nicht 10: Die Herstellerdatenblätter (Lenovo PSREF, Samsung) nennen Maße des Geräts, nicht des Kartons, und in der verfügbaren Zeit fand sich keine öffentliche Quelle mit Verpackungsmaßen für Zubehör.
- Fast kein Produkt aus Lebensmittelhandel, Apotheke oder Mode hat in öffentlichen mexikanischen Quellen Maße oder Bruttogewicht des Kartons. Statt sie zu erfinden, blieben sie leer: Die Szenarien funktionieren, weil diese Lagerplätze nicht nach Volumen begrenzen. Für Handbuch-Screenshots mit vollständigen Maßen eignen sich Möbel (IKEA veröffentlicht jedes Paket), Batterien, Baustoffe und Elektronik.
- Die Vorschriften wurden aus offiziellen öffentlichen Quellen und Prüfleitfäden zusammengefasst; nicht alle Normen wurden im Volltext gelesen (zum Beispiel sind NOM-059, NOM-241 und die Ergänzung der FEUM nicht vollständig frei zugänglich). Keine Aussage ist Rechtsberatung.
- Die Datenblätter zu Krankenhaus, Chemie, Büchern, Agrar, Tierbedarf und Kosmetik stützen sich auf weniger Quellen als die der vier Branchen mit Szenario; das ist in der Abdeckung so markiert („teilweise“, wo nicht getestet wurde).
- Die Szenarien spielen einen Tag durch. Es gibt noch kein Szenario über Wochen (Saisons, MHD, die von selbst erreicht werden, ABC-Zählungen nach Kalender).

## 11. Entscheidungen für den Projektinhaber

1. Bleiben echte Marken bei den Produkten der Demo und in den Handbüchern (Marke und Gebinde sind öffentlich; die Barcodes sind nicht die echten)? Alternative: dasselbe Datenblatt mit generischer Marke („Batterie 24F AGM 12 V 70 Ah“).
2. Bleiben die erfundenen Marken der Themen (Botica Alameda, Cumbre Fría, Paso Firme, El Pistón, La Cimbra, La Milpa) so? Sie sind generisch; vor der Veröffentlichung sollte man sie beim IMPI suchen.
3. Reihenfolge der nächsten Szenarien: Vorschlag Lebensmittelhandel/gemischter Laden (nutzt `mercado`), Möbel (sobald es „Stück aus mehreren Kartons“ gibt) und Baustoffe.
4. Priorität der Lücken aus Abschnitt 7: Vorschlag zuerst Chargenrückverfolgung (betrifft sechs Branchen), danach Stück aus mehreren Kartons. GS1-128 lesen gibt es schon; es fehlt nur das Gewicht.

---

## 12. Öffentliche Quellen

Nur, um die Prozesse zu verstehen und Produktdaten zu übernehmen; Design und Texte sind eigene Arbeit.

Vorschriften und offizielle Leitfäden
1. NOM-251-SSA1-2009, Hygienepraxis bei der Lebensmittelverarbeitung (Temperaturen, FIFO, Abweisung bei der Annahme, getrennte Chemikalien): https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. COFEPRIS, Alta Directiva Sanitaria für Betriebe des Vertriebs und Handels mit Gesundheitsprodukten (2022): https://www.gob.mx/cms/uploads/attachment/file/856687/Alta_Directiva_Sanitaria_para_establecimientos_dedicados_a_distribucion_y_comercializacion_de_insumos_para_salud.pdf
3. COFEPRIS, Prüfformular für Distributionslager von Arzneimitteln: https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf
4. NOM-005-STPS-1998, Handhabung, Transport und Lagerung gefährlicher chemischer Stoffe: https://www.gob.mx/cms/uploads/attachment/file/680152/NOM-005-STPS-1998.pdf
5. NOM-018-STPS-2015 (Eintrag im Normenkatalog): https://platiica.economia.gob.mx/normalizacion/nom-018-stps-2015/
6. Gesundheitsministerium von Puebla, Leitfaden für Betriebe, die Pflanzenschutzmittel, Pflanzennährstoffe und giftige Stoffe vertreiben: https://ss.puebla.gob.mx/images/areas/dpris/Guias/BSYP/002%20Establecimientos%20que%20Comercializan%20Plaguicidas%2C%20Nutrientes%20Vegetales%20y%20Sustancias%20T%C3%B3xicas.pdf
7. Gesundheitsministerium von Puebla, Leitfaden für Betriebe für Verkauf und Vertrieb von Kosmetik: https://ss.puebla.gob.mx/images/areas/dpris/Guias/Bienesyservicios/012%20Para%20Establecimientos%20de%20Venta%20y%20Distribuci%C3%B3n%20de%20Cosm%C3%A9ticos.pdf
8. Invima, Gesundheitswarnung 368-2024, Electrolit Maracuja Charge M24J477: https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf

Prozesse pro Branche
9. Mecalux, amerikanische Palette (Maße und Tragfähigkeit) und Europalette: https://www.mecalux.com/blog/american-pallet
10. Infios, Kühlkettenmanagement in einem WMS: https://www.infios.com/en/knowledge-center/glossary/wms-cold-chain-management
11. NetSuite, Bekleidungslagerung (Variantenmatrix, hängend und liegend, Retouren von 24,4 %): https://www.netsuite.com/portal/resource/articles/inventory-management/apparel-warehousing.shtml
12. Cleverence, Lagerung von Autoteilen (Schubladen, Kragarmregal, Altteile, Zählung A/B/C): https://www.cleverence.com/articles/business-blogs/auto-parts-storage-3761/
13. Extensiv, Abrechnung eines 3PL (Belastungsarten und Modelle): https://www.extensiv.com/blog/warehouse-billing-complete-guide-to-3pl-invoicing-and-cost-management
14. DSV, Lithiumbatterien Klasse 9 (UN 3480, 3481, 3090, 3091): https://www.dsv.com/en-gb/our-solutions/modes-of-transport/value-added-services/transporting-dangerous-goods/9-classes-of-dangerous-goods/class-9a-lithium-batteries
15. Flexport, Herausforderungen bei Möbeln und Haushaltswaren: https://www.flexport.com/blog/unique-fulfillment-challenges-for-home-goods-brands/
16. Swisslog, Getränkelager: https://www.swisslog.com/en-us/blog/2025/10/smart-technologies-beverage-warehousing
17. Coca-Cola México, Mehrwegflasche (Wiederverwendungen von PET und Glas): https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella
18. Publishers Weekly, wie Buchretouren funktionieren: https://www.publishersweekly.com/pw/by-topic/authors/pw-select/article/71886-returns-101-what-new-authors-need-to-know.html
19. Canon BPO, Verwaltung von Sollbeständen in Krankenhäusern: https://cbps.canon.com/blog/poor-par-level-management

Produktdaten: Die Quelle jedes Produkts steht in seiner Zeile in Abschnitt 4 (Hersteller wie IKEA, Lenovo PSREF, Samsung und Flexi; Datenblätter von Händlern; Onlineshops wie Home Depot México, Chedraui, Soriana, Walmart México und WeCare Pharma; Fachinformationen von PLM).
