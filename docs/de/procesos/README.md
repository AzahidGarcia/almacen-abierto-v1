<!-- fuente: docs/procesos/README.md 633952877956 -->
# Lagerprozesse: Index der Recherche und Lücken

[Español](../../procesos/README.md) · [English](../../en/procesos/README.md) · [简体中文](../../zh-CN/procesos/README.md) · [日本語](../../ja/procesos/README.md) · [Português](../../pt-BR/procesos/README.md) · **Deutsch**

Hier liegt die Prozessrecherche, die Block für Block gemacht wurde, so wie es
eine Implementierungsberaterin oder ein Implementierungsberater tun würde: Jedes
Dokument beschreibt die Prozesse des Blocks mit ihren Varianten und Ausnahmen in
der Lagerhalle, wer sie ausführt, was konfiguriert wird, die herangezogenen
öffentlichen Quellen und eine Lückenmatrix mit dem Stand vorher und nachher samt
Nachweis (Test, Befehl oder Seite).

Die Matrix gegen den vollständigen Projektplan steht in
[../cumplimiento.md](../cumplimiento.md). Die Diagramme des Systems in
[../diagramas.md](../diagramas.md).

## 1. Index

| Block | Dokument | Was es abdeckt |
|---|---|---|
| Lagerplätze und Artikel | [ubicaciones.md](ubicaciones.md) | Hierarchie Halle-Zone-Gang-Regal-Ebene-Fach, Erzeugung per Maske, Kapazität nach Gewicht, Volumen und Einheiten, Mischungen, Verträglichkeit Produkt-Lagerplatz (Temperatur, kontrollpflichtige Ware, Gefahrgut), Festplatz, Sperren, Artikelstamm und Verpackungen |
| Wareneingang | [entradas.md](entradas.md) | Lieferavis (ASN) und Bestellung beim Lieferanten, Blindannahme und Annahme pro Palette, Qualität und Quarantäne, gesteuerte Einlagerung, Cross-Docking im Wareneingang und 20+ Ausnahmen am Tor |
| Kommissionierung und Packen | [surtido.md](surtido.md) | Zuteilung, Wellen und Vorlagen, Einzelkommissionierung, Sammelkommissionierung, Cluster, Staffelkommissionierung nach Zonen und ohne Welle, Ausnahmen bei der Kommissionierung, Entscheidung bei Fehlmenge, Packen und Kartonauswahl |
| Lkw-Beladung | [carga.md](carga.md) | Zusammenstellen der Beladung, Scannen beim Aufladen, Reihenfolge nach Stopp, Plombe, Dokumente und 856 |
| Hof und Tore | [patio.md](patio.md) | Bereiche und Stellplätze, Pforte, Zeitfenster, Fahrten des Rangierfahrers, Plomben, Ausfahrt und Zeitwarnungen |
| Personalleistung | [labor.md](labor.md) | Zeitvorgaben je Aufgabenart, Ist-Zeit, Schichten, indirekte Zeit und Leistung |
| Bestandskontrolle | [inventario.md](inventario.md) | Stichtags- und permanente Inventur (ABC, ereignisbasiert, blind), Genauigkeit, Korrekturen und ihre Freigabe nach Menge und Wert, Status, Sperren, Umlagerungen, administrative Änderungen und Nachschub |
| Retouren, VAS und 3PL-Abrechnung | [devoluciones-vas.md](devoluciones-vas.md) | RMA, Vernichtung, Rücksendung an Lieferanten, Sets, Mehrwertdienste und Abrechnung pro Ereignis |
| Betriebsgrößen | [escalas.md](escalas.md) | Nachbarschaftsladen, Einkaufszentrum mit Mietern und Distributionszentrum mit 50.000 Artikeln, mit echten Messungen |
| Lagerregeln | [reglas-almacenaje.md](reglas-almacenaje.md) | Warengruppen und Lagergruppen, Trennung (feucht-trocken, Chemie-Lebensmittel, roh-gegart), Fächer, Maße von Halle und Regal, Einlagerungs- und Verbrauchsfolgeregeln (FIFO, FEFO, FMFO, nach Charge) |
| Eigene Regeln | [reglas-propias.md](reglas-propias.md) | Wie ein Unternehmen eigene Regeln ohne Programmieren anlegt, testet, simuliert, aktiviert und versioniert |
| Ladeeinheiten | [contenedores.md](contenedores.md) | Mengeneinheiten und Verpackungshierarchie, verschachtelte LPN (Unter-LPN und Detail), Palettenaufbau, Kartons, SSCC und GS1-128, mit echten Paletten und Produkten |
| Administration ohne Programmieren | [administracion.md](administracion.md) | Eigene Felder, eigene Berichte mit XLSX, bearbeitbare Rollen, Einstellungen je Artikel und Lager und Kommissionierung ohne Netz |
| Branchen | [nichos.md](nichos.md) | 19 Lagertypen (Apotheke, Kühlung, Mode, Autoteile, Baustoffe, Möbel …), ihre Regulierung, Regeln, Kennzahlen und Abdeckung; 85 echte Produkte mit Quelle und vier Demo-Szenarien |

## 2. Konsolidierte Lückenmatrix

Anzahl der Zeilen in der Matrix jedes Dokuments, in der Spalte „nachher“.
„Erfüllt“ schließt Zeilen ein, die das erwartete Verhalten beschreiben
(„abgelehnt, außer mit Bestätigung“, „in der Datenbank gesperrt“). Die Zeilen
„geschrieben, hier nicht ausgeführt“ sind Playwright-Tests, die die CI ausführt.

| Block | Zeilen | Erfüllt | Teilweise | Fehlt | Was nicht vollständig ist |
|---|---|---|---|---|---|
| [Lagerplätze](ubicaciones.md) | 49 | 49 | 0 | 0 | — |
| [Wareneingang](entradas.md) | 43 | 42 | 1 | 0 | „Nächster Lagerplatz“ ist die Laufreihenfolge, ohne Koordinaten |
| [Kommissionierung und Packen](surtido.md) | 35 | 35 | 0 | 0 | — |
| [Beladung](carga.md) | 36 | 34 | 2 | 0 | Anhänger mit dem Hof verknüpft (später durch die Integration geschlossen: `integracion.test.ts` › "el remolque registrado en caseta queda ligado a la carga…"); Warnung bei verspäteter Beladung (wird nur beim Versand gemeldet) |
| [Hof](patio.md) | 42 | 42 | 0 | 0 | — |
| [Personalleistung](labor.md) | 20 | 20 | 0 | 0 | — |
| [Bestandskontrolle](inventario.md) | 50 | 50 | 0 | 0 | — |
| [Retouren und VAS](devoluciones-vas.md) | 32 | 32 | 0 | 0 | — |
| [Betriebsgrößen](escalas.md) | 29 | 28 | 1 | 0 | Der Verkauf an der Kasse kommt als Auftrag herein, nicht als direkter Verbrauch |
| [Lagerregeln](reglas-almacenaje.md) | 48 | 48 | 0 | 0 | — |
| [Eigene Regeln](reglas-propias.md) | 37 | 37 | 0 | 0 | — |
| [Ladeeinheiten](contenedores.md) | 27 | 27 | 0 | 0 | — |
| [Administration](administracion.md) | 26 | 25 | 0 | 0 | E2E-Test ohne Netz: Die CI führt ihn aus, auf dem Rechner des Blocks lief er nicht |
| [Branchen](nichos.md) | 10 | 9 | 0 | 1 | Szenarien für Baustoffe, Möbel, Getränke, Lebensmittel, 3PL und Chemikalien |
| **Gesamt** | **484** | **478** | **4** | **1** | plus 1 E2E-Test, der nur in der CI läuft |

Was diese Tabelle **nicht** sagt: Jeder Block hat gegen das gemessen, was er
selbst recherchiert hat. Die Lücken, die jedes Dokument in seinem Abschnitt
„Offen“ gelassen hat, haben nicht immer eine Zeile in seiner Matrix; sie sind
unten zusammengefasst.

### 2.1 Abdeckung nach Branche

Aus [nichos.md](nichos.md), Abschnitt 2, gegen den aktuellen Code geprüft:

| Abdeckung | Branchen |
|---|---|
| erfüllt (mit Größenszenario) | Nachbarschaftsladen (`seed:escala tienda`), Einkaufszentrum (`seed:escala plaza`) |
| weitgehend (mit Szenario `seed:nicho`) | Kühl- und Tiefkühlware (`frio`), Apotheke und Medizinprodukte (`farmacia`), Autoteile (`refacciones`), Mode und Schuhe und E-Commerce mit Einzelstücken (`moda`), 3PL mit mehreren Mandanten (mit dem Einkaufszentrum) |
| teilweise | Lebensmittel, Getränke, Krankenhaus, Chemikalien, Elektronik, Baustoffe, Kosmetik, Bücher, Landwirtschaft, Heimtierbedarf |
| das Wesentliche fehlt | Möbel und Sperrgut (es fehlt das Stück aus mehreren Kartons) |

Seit dieses Datenblatt geschrieben wurde, hat die Integration eine seiner Lücken
mit Priorität 1 geschlossen: **Warengruppen, die nicht gemischt werden** (feucht
mit trocken, Lebensmittel mit Chemie, roh mit gegart), gibt es jetzt
(`reglas.test.ts` › "misma ubicación: seco y húmedo no se juntan…", "siempre
abajo: lo crudo nunca encima de lo listo para comer…"). Das GS1-128-Etikett wird
schon erzeugt und auch gelesen: Beim Scannen füllt `parseGs1` Artikel, Charge,
MHD, Seriennummer, Menge und SSCC; es fehlt nur das Gewicht im Code (AI 310n),
das jetzt Priorität 2 hat.

### 2.2 Offene Punkte der Blöcke, nach Thema gruppiert

Zusammenfassung der Abschnitte „Offen“ jedes Dokuments. Priorität 1 verhindert
den Betrieb einer Branche oder lässt eine Pflichtkontrolle in Handarbeit; 2 wird
mit Risiko von Hand erledigt; 3 ist eine Verbesserung. Wo etwas später
geschlossen wurde, steht es dabei.

| Prio | Thema | Was fehlt | Dokument |
|---|---|---|---|
| 1 | Rückverfolgbarkeit | Charge vorwärts: an welche Kunden, Aufträge und Sendungen eine Charge ging, in einer exportierbaren Abfrage (Produktrückruf) | [nichos](nichos.md) |
| 1 | Sperrgut | Stück aus mehreren Kartons (Satz, der vollständig angenommen, gelagert, kommissioniert und versendet wird) | [nichos](nichos.md) |
| 2 | Code-Lesen | Beim Scannen das Gewicht im GS1-128-Etikett lesen (AI 310n); Charge, MHD, Seriennummer, Menge und SSCC werden schon gelesen | [nichos](nichos.md) |
| 2 | Variables Gewicht | Bestandssaldo in Gewicht zusätzlich zu Stück, Gewichtsdifferenzen bei der Zählung, Annahme nach Gewicht | [ubicaciones](ubicaciones.md), [entradas](entradas.md) |
| 2 | Ladeeinheiten und Kommissionierung | Eine ganze LPN kommissionieren, ohne sie aufzulösen; innerhalb einer LPN zählen; das Aufladen einer Palette lädt ihre Kartons mit; Mischpalette ohne einzelnen Auftrag | [contenedores](contenedores.md), [surtido](surtido.md), [inventario](inventario.md) |
| 2 | Automatische Auslöser | Ereignisbasierte Zählung und dringender Nachschub, die `pick.confirm` von selbst aufruft; Nachschub nach Wellenbedarf | [inventario](inventario.md) |
| 2 | Beladung | Auftrag auf mehrere Lkw aufgeteilt, tatsächliches Volumen des Gepackten, Plombe pro Stopp, Vorkühlung, Verspätungswarnung | [carga](carga.md) |
| 2 | Qualität im Wareneingang | AQL-Stichproben, Fotos als Nachweis, Lieferantenkennzahlen | [entradas](entradas.md) |
| 2 | 3PL-Abrechnung | Monatliches Minimum, Staffeltarife und Tarife je VAS-Art, manuelle Positionen; Abrechnung der Standzeit im Hof | [devoluciones-vas](devoluciones-vas.md), [patio](patio.md), [nichos](nichos.md) |
| 2 | Retouren und Sets | Grundkatalog und Einstufung A/B/C, Reservierung von Set-Komponenten, Chargengenealogie Komponente→Set | [devoluciones-vas](devoluciones-vas.md) |
| 2 | Laden | Verkauf an der Kasse als direkter Verbrauch; derselbe Barcode bei zwei Mietern | [escalas](escalas.md) |
| 2 | Regulierung je Branche | Buch für kontrollpflichtige Arzneimittel, fortlaufende Temperaturaufzeichnung der Kühlräume, Mehrweggebinde je Kunde, Höchstmenge je Zone und Gefahrenklasse | [nichos](nichos.md) |
| 3 | Physischer Raum | X/Y-Koordinaten (Entfernungen in Metern, echter „nächster“ Platz), gerade und ungerade Seite, Halle mit Bestand umbenennen | [ubicaciones](ubicaciones.md), [reglas-almacenaje](reglas-almacenaje.md) |
| 3 | Hof | Zugmaschine und Anhänger im Gespann, Eingangsprüfung mit Checkliste, Waschen, grafische Karte | [patio](patio.md) |
| 3 | Personalleistung | Stempeluhr, Zeitvorgaben nach Zone oder Entfernung, Personalplanung | [labor](labor.md) |
| 3 | RF-Terminal | Knopf „nächste Aufgabe“ in den Abläufen, Erfassung eigener Felder in der Lagerhalle, Grund für Abweichung von der Verbrauchsfolge, Rückgängig per Suche | [escalas](escalas.md), [administracion](administracion.md), [reglas-almacenaje](reglas-almacenaje.md), [surtido](surtido.md) |
| 3 | Berichte | Geplante Berichte per E-Mail | [administracion](administracion.md) |
| — | Später geschlossen | VAS-Sperre beim Schließen des Kartons (`integracion.test.ts` › "la caja no cierra mientras el pedido tenga VAS pendiente"); Anhänger aus dem Hof mit der Beladung verknüpft; Waren- und Lagergruppen in eigenen Regeln aus dem Stamm gelesen | [devoluciones-vas](devoluciones-vas.md), [carga](carga.md), [reglas-propias](reglas-propias.md) |

In allen Blöcken wurden die Playwright-Seitentests in
`apps/e2e/tests/pantallas.spec.ts` ergänzt, liefen aber nicht auf dem Rechner
des Blocks (dort gibt es keine Browser): Die CI führt sie aus.

## 3. Offene Entscheidungen des Projektinhabers

Nach Thema gruppiert. In Klammern das Dokument, aus dem sie stammt.

### Daten und Marken der Demo

1. Bleiben echte Marken in den Produkten der Demo und in den Handbüchern, oder
   werden sie durch generische Marken ersetzt? Die Barcodes sind schon nicht
   mehr die echten. ([nichos](nichos.md))
2. Bleiben die erfundenen Marken der Themen (Botica Alameda, Cumbre Fría,
   Paso Firme, El Pistón, La Cimbra, La Milpa)? Vor der Veröffentlichung sollte
   man sie beim IMPI (mexikanisches Marken- und Patentamt) suchen. ([nichos](nichos.md))
3. Welche Palette ist die „mexikanische Standardpalette“ der Demo? Vorschlag:
   1200×1000 mm, solange keine Norm etwas anderes sagt. ([contenedores](contenedores.md))
4. Der Katalog nutzt Logistikdatenblätter von US-Marken, weil diese Kartonmaße
   und TI×HI veröffentlichen. Gibt es öffentliche mexikanische Datenblätter, die
   sie ersetzen könnten? ([contenedores](contenedores.md))

### Prioritäten

5. Reihenfolge der nächsten Branchenszenarien. Vorschlag: Lebensmittel und
   gemischter Laden, dann Möbel (sobald es das Stück aus mehreren Kartons gibt),
   dann Baustoffe. ([nichos](nichos.md))
6. Reihenfolge der großen Lücken. Vorschlag: zuerst Chargenrückverfolgung
   (betrifft sechs Branchen), dann das Stück aus mehreren Kartons. GS1-128 lesen
   gibt es schon; es fehlt nur das Gewicht. ([nichos](nichos.md))

### Systemdesign

7. Soll der Barcode pro Eigentümer (Einkaufszentrum, 3PL) eindeutig sein und
   nicht pro Organisation? Das braucht eine Migration, und die Suche muss den
   Zugriffsbereich des Benutzers verwenden. ([escalas](escalas.md))
8. Kommt der Verkauf an der Kasse als eigener Verbrauchsbefehl herein, ohne
   Welle und ohne Aufgabe? Heute kommt er als Auftrag herein. ([escalas](escalas.md))
9. Die Sicherheit pro Eigentümer in der Datenbank (RLS) gilt für Abfragen; die
   Befehle werden im Code abgesichert, weil sie das Physische anderer sehen
   müssen, um Kapazität und Mischung zu prüfen. Bleibt das so? ([escalas](escalas.md))

### Werkseinstellungen, die bestätigt werden sollten

10. Beim Abschließen einer Palette außerhalb der Grenzwerte und eines Kartons
    mit Übergewicht oder unverträglichen Mischungen wird gesperrt; bei „schwer
    nach unten“ gibt es nur eine Warnung. Gilt das so für alle Branchen? ([contenedores](contenedores.md))
11. Standardmäßig wird keine Trennmatrix und keine Gefahrguttabelle geladen,
    weil sie von der Norm und den Sicherheitsdatenblättern jedes Betriebs
    abhängen. Wird das bestätigt? ([reglas-almacenaje](reglas-almacenaje.md), [ubicaciones](ubicaciones.md))
12. Die Berechtigung, Korrekturen der Stufe 2 freizugeben (`approval.high_value`),
    hat nur die Administration. Welche Grundrolle soll sie bekommen? ([inventario](inventario.md))
13. Leistungsanreize: Personen wurden nicht bewertet (ausgezeichnet, Standard,
    langsam), weil das arbeitsrechtliche Folgen hat. Bleibt das draußen? ([labor](labor.md))
14. Die Carta Porte (mexikanischer Frachtbrief als CFDI, also elektronische
    Rechnung, mit Ergänzung) wird nicht ausgestellt; das Dokument ist ein
    Versanddokument. Bleibt sie außerhalb des WMS? ([carga](carga.md))

### Aus dem Plan, auf Projektebene

15. Wann das Repository öffentlich wird.
16. Ob eine Adresse für den Hinweis auf eine neue Version veröffentlicht wird
    (`UPDATE_CHECK_URL`), zum Beispiel das „neueste Release“ auf GitHub, wenn das
    Repo öffentlich ist. Standardmäßig ist es ausgeschaltet. ([../cumplimiento.md](../cumplimiento.md))
