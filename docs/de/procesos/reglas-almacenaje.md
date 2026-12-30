<!-- fuente: docs/procesos/reglas-almacenaje.md d1c866644951 -->
# Lagerregeln: Warengruppen, Trennung, Unterteilung von Lagerplätzen, Einlagerung und Verbrauchsfolge

[Español](../../procesos/reglas-almacenaje.md) · [English](../../en/procesos/reglas-almacenaje.md) · [简体中文](../../zh-CN/procesos/reglas-almacenaje.md) · [日本語](../../ja/procesos/reglas-almacenaje.md) · [Português](../../pt-BR/procesos/reglas-almacenaje.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** Recherche und Stand der Lagerregeln: Warengruppen und Lagergruppen, Trennung, Fächer, Maße, Einlagerungsregeln, Verbrauchsfolge und Sicherheitsnormen pro Lagerplatz.
- **Das Wesentliche:** Die Regeln werden für Warenarten geschrieben, nicht für Artikel. Sie greifen bei jeder Bewegung über `apps/server/src/core/location-rules.ts`; die Normen zu Gewicht, Maßen und Höhe leben in `apps/server/src/core/location-safety.ts`.
- **Direkt zu:** [0. Wie ein echtes Lager denkt](#0-wie-ein-echtes-lager-denkt-das-umgesetzte-modell) · [1.2 Trennung](#12-trennung-nach-warenart-was-wovon-getrennt-wird) · [1.9 Sicherheitsnormen pro Lagerplatz](#19-sicherheitsnormen-pro-lagerplatz-welle-8) · [3. Lückenmatrix](#3-lückenmatrix)

Block der zweiten Welle. Er erweitert `docs/procesos/ubicaciones.md` (das schon physische Hierarchie, Kapazitäten, Temperatur, Kontrollpflichtiges, Gefahrgut nach UN-Klasse mit Unverträglichkeitstabelle, Mischungen, feste Plätze und Sperren abdeckte) um das, was fehlte, damit das System entscheidet, **was neben was gelagert werden darf**, **in welchem Teil eines Lagerplatzes**, **mit welchem Abstand**, **in welcher Reihenfolge eingelagert wird** und **in welcher Reihenfolge es hinausgeht**.

Branch: `ola2-reglas`. Tests: `apps/server/test/reglas.test.ts` (33 Tests). Migration: `110_reglas_almacenaje.sql`. Code: `src/core/storage-groups.ts` (neu), `src/core/location-rules.ts`, `src/core/putaway.ts`, `src/core/putaway-rules.ts`, `src/modules/outbound-core.ts`, `src/modules/reglas.ts` (neu). Seite: `apps/web/src/pages/Reglas.tsx`, Route `/reglas`.

---

## 0. Wie ein echtes Lager denkt (das umgesetzte Modell)

In der Lagerhalle sagt niemand „diese SKU darf nicht zu jener SKU“. Man sagt „Feuchtes nicht zu Trockenem“, „Chlor nicht über Lebensmittel“, „Rohes immer unten“, „Lithiumbatterien in ihren Käfig“, „Schweres nach unten, und was am meisten rausgeht, auf Hüfthöhe“. Die Regeln werden also für **Warenarten** geschrieben, nicht für Artikel. Deshalb hat das Modell drei Schichten:

1. **Klassifizierung des Artikels.**
   - *Kaufmännische Warengruppe* (Abteilung > Warengruppe > Untergruppe): wie Einkauf und Vertrieb sie sehen. „Lebensmittel > Getreide > Reis“.
   - *Klasse* (gab es schon): wie der Betrieb sie sieht, mit eigener Hierarchie.
   - *Lagergruppen*: Kennzeichnungen für Risiko oder Pflege („Trocken“, „Feucht“, „Allergen: Erdnuss“, „Reinigungschemikalie“, „Aerosol“, „Lithiumbatterie“, „Hochwertig“, „Roh“, „Verzehrfertig“). Ein Artikel kann mehrere haben. Er erbt sie von seiner Warengruppe und seiner Klasse, und beim Artikel lässt sich eine geerbte **entfernen** (die Tomate steht unter Lebensmittel, das „Trocken“ ist, aber die Tomate ist „Feucht“).
2. **Regeln zwischen Gruppen** (die Verträglichkeitsmatrix), mit der **Trennungsstufe**, die die echte Regel verlangt:
   - `location`: nicht auf demselben Lagerplatz (jedes Fach zählt für sich).
   - `adjacent`: auch nicht auf benachbarten Lagerplätzen: dieselbe Regalsäule (oben und unten, wegen Tropfen), die Nachbarfelder auf derselben Ebene und die Geschwisterfächer.
   - `aisle`: nicht im selben Gang.
   - `zone`: nicht in derselben Zone (Raum, Kammer, Halle).
   - `below`: A immer unter B in derselben Säule (Rohes unter Verzehrfertigem; Flüssiges unter Festem).
   - `none`: erlaubt. Damit kann eine Zone oder ein Lager eine allgemeine Regel **aufheben**.
   Die Regel kann der Organisation, einem Lager oder einer Zone gehören; die spezifischste gewinnt.
3. **Einschränkungen des Ortes**: Eine Zone, ein Lagerplatz oder ein Fach „nimmt nur“ bestimmte Gruppen an (trockene Seite des Fachbodens: nur „Trocken“) oder „nimmt nicht“ andere an (Lebensmittelzone: nimmt keine „Chemikalie“ an).

Alles wird in `applyMovement` geprüft, gilt also gleichermaßen für Annehmen, Einlagern, Umlagern, Kommissionieren, Nachschub, Zählen, Retouren oder Importieren, und der Einlagerungsvorschlag nutzt dieselben Funktionen, um nichts vorzuschlagen, was danach abgewiesen würde.

---

## 1. Prozesskatalog

### 1.1 Warengruppen und Lagergruppen von Artikeln

**Was es ist.** Den Katalog so klassifizieren, dass Regeln einmal pro Art und nicht pro SKU geschrieben werden. In einem gemischten Einzelhandel mit 20.000 SKU konfiguriert niemand Artikel für Artikel.

**Wer.** Stammdaten (Artikelanlage), mit Qualität / Lebensmittelsicherheit oder Arbeitssicherheit für die Risikogruppen. Die Lagerleitung prüft die bevorzugten Zonen.

**Varianten.**
- Kaufmännische Warengruppe mit 3 Ebenen (Abteilung > Warengruppe > Untergruppe), am häufigsten im Einzelhandel und in Supermärkten.
- Betriebliche Klasse mit freier Hierarchie (gab es schon) für Verhalten: FEFO, Quarantäne bei der Annahme, Temperaturerfassung.
- Gruppen aus dem Katalog des Lieferanten (auf dem Etikett deklarierte Allergene, UN-Klasse aus dem Sicherheitsdatenblatt).
- Ausnahmen auf Artikelebene: das Produkt, das nicht seiner Warengruppe folgt.

**Was konfiguriert wird.** `item_family.create` (mit Ebene und übergeordneter Gruppe), `item.family_assign`, `storage_group.create` (Kategorie und bevorzugte Zonen), `storage_group.assign` mit `mode: include | exclude` für Artikel, Klasse oder Warengruppe. Jede mehrstufige Einstellung, die pro Klasse gilt, gilt auch pro Warengruppe (Ebene `item_family`), mit der Vererbungsreihenfolge: Artikel → Klasse → Warengruppe → Lagerplatz → Zone → Mandant → Lager → Organisation.

**Ausnahmen.**
- Warengruppe mit der falschen übergeordneten Ebene (Untergruppe direkt unter einer Abteilung): wird abgewiesen.
- Abteilung mit übergeordneter Gruppe oder Warengruppe ohne Abteilung: wird abgewiesen.
- Eine Warengruppe mit Untergruppen oder Artikeln archivieren: wird abgewiesen, erst muss neu zugeordnet werden.
- Einer archivierten Warengruppe zuordnen: wird abgewiesen.
- Artikel, der eine Gruppe nicht erben soll (Tomate unter Lebensmittel): `mode: exclude`; wird der Ausschluss entfernt, erbt er wieder.
- Archivierte Gruppe: gilt nicht mehr in Vererbung, Regeln und Einschränkungen, und der Befehl meldet, wie viele Regeln und Einschränkungen nicht mehr gelten.

### 1.2 Trennung nach Warenart (was wovon getrennt wird)

Diese Tabelle ist die Grundlage, um die Matrix zu konfigurieren. Die Spalte „Stufe“ nutzt die Stufen des Systems. Wo die Quelle keinen Abstand nennt, steht das dabei; die vorgeschlagene Stufe ist ein Implementierungskriterium und muss vom Betrieb anhand seiner Vorschrift und seiner Sicherheitsdatenblätter bestätigt werden.

| Ware | Wird getrennt von | Vorgeschlagene Stufe | Warum / Quelle |
|---|---|---|---|
| Lebensmittel (alle) | Waschmittel, Reinigungsmittel, Chemikalien, Giftstoffe | `zone` (getrennter, abgegrenzter Ort); mindestens `adjacent` | NOM-251-SSA1-2009 (mexikanische Hygienenorm), 5.4.2: an einem getrennten, von den Bereichen für Rohstoffe und Lebensmittel abgegrenzten Ort lagern. Logistics Cluster: „always store food separately from chemicals“. |
| Lebensmittel | Pflanzenschutzmittel | `zone` + Zoneneinschränkung „nur Pflanzenschutzmittel“ und Zugangsbeschränkung | NOM-251, 5.10.10: isolierter Bereich, Behälter oder Schrank mit Zugangsbeschränkung. |
| Lebensmittel und Arzneimittel | Kraftstoffe | `zone` (außerhalb des Gebäudes, 10 m oder mehr) | Logistics Cluster: Kraftstoff außerhalb des Hauptgebäudes, mindestens 10 m. |
| Lebensmittel | Arzneimittel und medizinischer Bedarf | `zone` | Logistics Cluster: medizinischer Bedarf getrennt von Chemikalien, Lebensmitteln und Gefahrgut. |
| Rohes tierischen Ursprungs | Verzehrfertiges (gegart, gewaschenes Obst und Gemüse) | `below` (Rohes immer unten) oder `adjacent` | Lebensmittelrecht (WAC 246-215-03306, auf Basis des Food Code der FDA): Rohes und Verzehrfertiges bei der Lagerung trennen; Ausnahme: verarbeitete und verpackte Tiefkühlware. |
| Rind, Geflügel, Fisch, Schwein untereinander | Untereinander | `location` | Dieselbe Quelle: Arten roher Proteine trennen, außer sie werden als Zutaten kombiniert. |
| Verarbeitetes Produkt | Unverarbeitetes (auch bei gleicher Temperatur) | `location` | NOM-251, 5.5.5. |
| Trocken (Getreide, Mehl, Kekse) | Feucht (Obst, Gemüse, Frischkäse, süßes Gebäck) | `location` oder Fächer | Praxis der Lebensmittelsicherheit: Feuchtigkeit und Schimmel gehen auf Trockenes über; NOM-251 5.4.4 verlangt Luftzirkulation und 5.4.1 Bedingungen passend zur Produktart. Das Beispiel des Projektinhabers. |
| Flüssiges Allergen (Flüssigei, Milch) | Produkte ohne dieses Allergen | `below` (unter allem) | GCCA, Allergen-Bulletin: flüssige Allergene auf die unterste Regalebene, damit sie nicht tropfen. |
| Allergen in nicht dichter Verpackung (Säcke, lose Ware) | Produkte ohne dieses Allergen | `zone` oder bestimmter Lagerplatz mit Einschränkung „nur dieses Allergen“ | GCCA: bestimmte Plätze für Allergene in nicht dichter Verpackung (Risiko durch Luftzug). |
| Allergen in dichter Verpackung | — | keine Regel oder `location` | GCCA: Das Hauptrisiko ist offene Verpackung; festhalten, was dicht ist. |
| Oxidationsmittel (5.1) | Entzündbares (3, 2.1, 4.x) | `zone` oder 5 m | Safe Work Australia: immer unverträglich; trennen. |
| Säuren | Basen (Laugen) | `location` mit 3 m; nie gemeinsame Auffangwanne | Safe Work Australia: Säuren und Basen unverträglich; allgemeiner Mindestabstand von 3 m ab Rand der Auffangwanne; weder Wanne noch Abfluss teilen. |
| Gefährliche Flüssigkeiten | Feststoffe | `below` (Flüssigkeiten unten) | Safe Work Australia: Flüssigkeiten werden nicht über Feststoffen gelagert. |
| Organische Peroxide und selbstzersetzliche Stoffe (5.2, 4.1) | Alles | Zoneneinschränkung „nur 5.2“ (isolieren) | Safe Work Australia: in eigenem Lager oder Schrank isolieren. |
| Druckgase | Entzündbares und Hitze | `zone` (außen, überdacht, gesichert) | Safe Work Australia und Logistics Cluster: fern von Hitze, gesichert oder liegend. |
| Aerosole Stufe 2 und 3 | Übrige Ware; entzündbare Flüssigkeiten | Zoneneinschränkung „nur Aerosole“ (Käfig) | Brandschutzcode (NYC FC Kap. 28): getrennte Lagerung in reinen Aerosolbereichen, Stahlgitter vom Boden bis zur Decke, Ware mit hohem Risiko 8 Fuß (2,4 m) vom Gitter entfernt, Gewichtsgrenzen pro Bereich ohne Trennung. |
| Lithiumbatterien hoher Kapazität | Übriges; beschädigte | Zoneneinschränkung „nur Batterien“ (getrennter Block); beschädigte in eine Quarantänezone außen | IUMI (2026): getrennte Blöcke für hohe Kapazität, Ladung 30 % oder weniger, beschädigte oder zurückgegebene Batterien außerhalb des Gebäudes. FM Global veröffentlicht ein eigenes Datenblatt. |
| Arzneimittel in Quarantäne, abgelehnt, zurückgerufen, gefälscht, abgelaufen | Verkaufsfähiger Bestand | Status + Quarantänezone; Einschränkung „nur Quarantäne“ | WHO TRS 1025 Anhang 7, 9.2, 10.5, 12.18, 12.26, 20.3: getrennte, beschränkte Bereiche oder ein elektronisches System mit gleichwertiger Sicherheit. COFEPRIS (mexikanische Gesundheitsbehörde, Prüfformular) verlangt dasselbe von Distributoren. |
| Betäubungsmittel und Hochrisiko (radioaktiv, entzündbar) | Alles | kontrollierter Lagerplatz (gab es schon) + Gruppe | WHO TRS 1025, 12.28 und 12.31: eigener Bereich mit zusätzlichen Sicherheitsmaßnahmen. |
| Pharmazeutische Kühlkette | Umgebungstemperatur | Temperaturklasse (gab es schon) | WHO TRS 1025, Anlage 1: kontrollierte Umgebung 15–25 °C, gekühlt 5 ± 3 °C, tiefgekühlt −20 ± 5 °C, ultratiefgekühlt −70 ± 10 °C, trocken ≤ 60 % rF. |
| Elektrostatisch gefährdete Elektronik (ESDS) | Kunststoffe und sich aufladende Materialien; außerhalb des geschützten Bereichs | Zoneneinschränkung „nur ESD“ (geschützter Bereich) | NASA-HDBK-8739.21, 8.1.1: nur in geschützten Bereichen handhaben; außerhalb in abschirmender Verpackung in einem Schutzbehälter; 30–70 % rF im Bereich. |
| Textilien, Papier, Karton | Feuchte Zonen; riechende Chemikalien | `zone` oder `adjacent` | Branchenpraxis: nehmen Feuchtigkeit und Gerüche auf. Keine Norm zitiert. |
| Lebensmittel (für Menschen) | Tierfutter, Futtermittel, Dünger | `adjacent` (Tierfutter) / `zone` (Dünger) | Dünger: Logistics Cluster (Chemikalien). Tierfutter: Praxis im Einzelhandel, um Etikettverwechslungen und Schädlinge zu vermeiden; keine Norm zitiert. |
| Stark riechende Produkte (Waschmittel, parfümierte Seifen, Insektizide, Kaffee, Gewürze) | Geruchsempfindliche Produkte (Mehl, Kekse, Reis, Textilien) | `adjacent` oder `aisle` | NOM-251 5.4.2 für Reinigungsmittel; Rest: Praxis (Geruchsübertragung). |
| Hochwertiges (Handys, Parfüm, Spirituosen) | Übriges | kontrollierter Lagerplatz + Einschränkung „nur hochwertig“ (Käfig) | 21 CFR 1301.72 beschreibt Käfig/Tresor für kontrollierte Substanzen; wird für Hochwertiges genauso genutzt. |
| Schweres (≥ 23 kg pro Stück) | Hohe Ebenen | Regel für maximale Höhe per Einstellung | Ergonomie (Cisco-Eagle): schwere Langsamdreher auf Kniehöhe oder darunter. Die Schwelle von 23 kg ist der meistzitierte empfohlene Lastgrenzwert in der Ergonomie; einstellbar. |
| Sperriges | Palettenregale | Vorzug Boden | Cisco-Eagle: große, leichte Langsamdreher oben; sperrige Schnelldreher in die goldene Zone oder auf den Boden. |
| Zerbrechliches | Schweres darauf | `below` (Zerbrechliches nie unter Schwerem, konfiguriert als „Schweres unter Zerbrechlichem“) | Stapelpraxis; Logistics Cluster begrenzt Stapelhöhen (Zement, 15 Säcke). |
| Abgelaufene oder befallene Ware | Alles Verkaufsfähige | Status `hold`/`damaged` (gab es schon) + Zone | Logistics Cluster: befallene Lebensmittel sofort in Quarantäne; Abgelaufenes getrennt bis zur Entsorgung. NOM-251 6.1.1: Bereiche für Abgelehntes, Retouren und Abgelaufenes. |

### 1.3 Pro Branche: wie es konfiguriert wird

| Branche | Typische Gruppen | Typische Regeln | Verbrauchsfolge |
|---|---|---|---|
| Convenience-Shop (Lagerraum) | Trocken, Feucht, Gekühlt, Tiefgekühlt, Chemikalie, Hochwertig (Zigaretten, Karten) | Chemikalie `adjacent` Lebensmittel; Trocken `location` Feucht; Zigaretten auf kontrolliertem Lagerplatz | FEFO bei Verderblichem, FIFO beim Rest |
| Einkaufszentrum (Rampe, die sich die Mieter teilen) | Nach Branche des Mieters: Lebensmittel, Chemikalie, Aerosol | Einschränkungen pro Zone der Rampe; Mandant pro Ladenlokal (gab es schon) | Pro Mandant |
| Supermarkt / gemischter Einzelhandel | Warengruppen mit 3 Ebenen; Allergen: Erdnuss, Gluten, Milch; Roh; Verzehrfertig; Stark riechend | Roh `below` Verzehrfertig; Chemikalie `zone` Lebensmittel; Stark riechend `aisle` Geruchsempfindlich | FEFO pro Kunde mit Mindestrestlaufzeit in % |
| Lebensmittel-Distributionszentrum | Trocken, Feucht, Roh, Verzehrfertig, Allergene (nicht dicht), Tierfutter | Nicht dichtes Allergen mit Zone „nur dieses Allergen“; flüssiges Allergen `below` alles | FEFO, FMFO für Eigenproduktion |
| Apotheke / Großhandel | Quarantäne, Abgelehnt, Abgelaufen, Kontrollpflichtig, Kühlkette, Gefälscht | Einschränkung „nur Quarantäne“; Kontrollpflichtiges im Käfig; Abgelaufenes in eigener Zone | FEFO Pflicht; dokumentierte Ausnahme (außerhalb der Verbrauchsfolge mit Grund) |
| Autoteile | Schwer, Sperrig, Blei-Säure-Batterie (8), Öle, Aerosole, Reifen | Säure `location` Base; Aerosole im Käfig; Reifen auf den Boden | FIFO; bei Batterien nach Charge (Ladedatum) |
| Baumarkt und Baustoffe | Zement (nicht mehr als 15 stapeln), Farben (3), Lösungsmittel, Dünger, Werkzeug | Entzündbar `zone` Oxidationsmittel; Zement fern von Wänden und Feuchtem | FIFO |
| E-Commerce / 3PL | Hochwertig, Zerbrechlich, Lithiumbatterie, Aerosol, Pro Mandant | Lithium im Block; Aerosole getrennt; Zerbrechliches nie unter Schwerem | Pro Kunde (FIFO, FEFO oder Charge) |
| Elektronik | ESD, Lithium, Hochwertig | Einschränkung „nur ESD“ im geschützten Bereich | FIFO / nach Seriennummer |
| Textil und Schuhe | Textil, Geruchsempfindlich | Textil `adjacent` Chemikalie und Stark riechend; trockene Zone | FIFO / Saison |
| Kosmetik und Parfümerie | Entzündbar (Parfüm), Aerosol, Hochwertig | Aerosol im Käfig; Parfüm auf kontrolliertem Lagerplatz | FEFO (PAO / MHD) |
| Agrar (Saatgut, Dünger, Pflanzenschutzmittel) | Saatgut, oxidierender Dünger (5.1), Pflanzenschutzmittel | Pflanzenschutzmittel in isolierter Zone; Oxidationsmittel `zone` Entzündbar; Saatgut `zone` Pflanzenschutzmittel | FEFO (Keimfähigkeit) |
| Getränke und Spirituosen | Glas (zerbrechlich), Hochwertig, Entzündbar (hochprozentig) | Zerbrechlich `below` (Schweres unten); Spirituosen kontrolliert | FEFO bei Bier und Milchprodukten |
| Tierbedarf | Tierfutter, Tierarzneimittel | Tierfutter `adjacent` Lebensmittel für Menschen; Tierarzneimittel wie Apotheke | FEFO |

### 1.4 Unterteilung von Lagerplätzen (Fächer)

**Was es ist.** Ein physischer Lagerplatz wird in Fächer geteilt, die das System wie Lagerplätze behandelt: ein Fachboden mit trockener und feuchter Seite, ein Bodenplatz mit zwei Palettenpositionen, ein Regalboden mit Trennern, ein Käfig mit Schalen.

**Wer.** Lagerplanung oder Lagerleitung; Lebensmittelsicherheit, wenn nach Risiko geteilt wird.

**Wie es umgesetzt ist.** `location.subdivide` legt untergeordnete Lagerplätze an (`R-01-S`, `R-01-H`), die Zone, Nutzung, Gang, Regalfeld, Ebene, Temperatur, Kontrollkennzeichen, Regal und Höhe über dem Boden erben; jeder mit eigenen Maßen und den Gruppen, die er annimmt oder ablehnt. Der übergeordnete Lagerplatz nimmt keinen Bestand mehr an („La ubicación R-01 está dividida en compartimentos: guarda en R-01-H, R-01-S“). Die Belegung zählt pro Fach. `location.merge_compartments` macht die Teilung rückgängig.

**Ausnahmen.** Teilen mit Bestand (wird abgewiesen: Der Bestand muss in einem Fach liegen); ein Fach teilen (keine Verschachtelung); erneut teilen (erst zusammenführen); Maße der Fächer, die zusammen mehr als der Lagerplatz ergeben; doppelte Suffixe; Fächer mit Bestand zusammenführen; offene Aufgaben mit dem geteilten Lagerplatz als Ziel (es wird gewarnt).

### 1.5 Maße des Lagers

**Was es ist.** Das physische Modell: Halle (Länge, Breite, lichte Höhe, Nutzfläche, Bodentragfähigkeit), Gänge (lichte Breite, Länge, fahrendes Gerät, Richtung) und Regale (Typ, Höhe, Front, Tiefe, Ebenen, Positionen pro Ebene, Last pro Ebene und pro Feld, Höhe jeder Ebene), mit den Lagerplätzen verknüpft.

**Echte Beispiele.**
- Mexikanische Palette mit 1,20 × 1,00 m und amerikanische GMA-Palette mit 48 × 40 Zoll (1,22 × 1,02 m). Der Branchenblock enthält die Details zu Verpackungen.
- Palettenregal: Traverse von 96" für zwei Paletten mit 40" Front oder von 108" für zwei mit 48"; Spiel von 3" bis 6" zwischen Paletten und von 4" bis 6" zwischen Last und Traverse (Leitfaden für Palettenregale von Interlake Mecalux). Im Handel gibt es Sets mit 108 × 42 × 96 Zoll (Uline): Rahmen von 42" für Paletten mit 48" Tiefe.
- Gänge: Die echte Breite ergibt sich aus dem Datenblatt des Geräts (Wenderadius + Länge der Last + Spiel von 200 mm, Toyota). Faustregel: Einbahngang mindestens 600 mm breiter als das größte Fahrzeug oder die größte Last, Gegenverkehr 900 mm, und 500 mm Freiraum über der maximalen Hubhöhe (Mecalux, spanische Norm NTP 852 und EN 15620). Als **Warnung** nutzt das System typische Richtwerte pro Gerät (Gegengewichtsstapler 3,5 m, Schubmaststapler 2,7 m, VNA 1,6 m, Hochhubwagen 2,4 m, Hubwagen 1,8 m, zu Fuß 0,9 m); es blockiert nicht, weil der richtige Wert der aus dem technischen Datenblatt ist.

**Was konfiguriert wird.** `warehouse.dimensions_set`, `aisle.set`, `rack.create` (erzeugt die Lagerplätze `pasillo-bahía-nivel-posición` mit nutzbarer Höhe, Front, Tiefe, Höhe über dem Boden und Höchstgewicht pro Position; die Bodenebene bekommt den Typ „Boden“), `rack.archive`. Die Höhe über dem Boden lässt sich auch bei jedem Lagerplatz erfassen (`floorHeightCm`).

**Ausnahmen.**
- Nutzfläche größer als Länge × Breite: wird abgewiesen.
- Regal höher als die lichte Höhe der Halle: wird abgewiesen; und die lichte Höhe lässt sich nicht unter ein bestehendes Regal senken.
- Ebenenhöhen ungeordnet oder bis an den Rahmen: wird abgewiesen.
- Last pro Ebene × Ebenen größer als die Last des Feldes: Warnung (nicht alle lassen sich voll beladen).
- Gang schmaler als der Richtwert des Geräts oder länger als die Halle: Warnung.
- Bestehender Lagerplatz mit dem Code, den das Regal erzeugen würde: wird mit dem Regal verknüpft (keine Duplikate); gehört er zu einem anderen Regal, wird abgewiesen.
- **Beim Umlagern**: Die Regalebene hält es nicht aus (Summe aller ihrer Positionen) oder das Feld hält es nicht aus: wird abgewiesen, mit dem Gewicht, das sich ergäbe.
- Ein Regal mit Bestand archivieren: wird abgewiesen.
- Daten vom Typenschild des Herstellers und Sicherheitsnormen pro Lagerplatz: Abschnitt 1.9.

### 1.6 Einlagerungsregeln

**Was es ist.** Wo Angenommenes vorgeschlagen wird. Kommt zu dem hinzu, was es schon gab (Festplatz, zusammenlegen, erster leerer, beliebiger, Zonen pro Artikel oder Klasse, ABC pro Zone, Überlauf, zwei Schritte).

**Neue Regeln (alle pro Ebene einstellbar).**
1. **Bevorzugte Zone pro Gruppe**: Die Gruppe „Trocken“ bevorzugt die Zone SECOS; „Chemikalie“ die Zone QUIM. Es ist ein Vorzug: Passt es nicht, wird woanders gesucht, immer unter Beachtung der Matrix.
2. **Ergonomie** (`inbound.putaway_ergonomics`):
   - Schweres (Stück ≥ `location.heavy_item_kg`, standardmäßig 23 kg) auf den niedrigsten verfügbaren Lagerplatz.
   - Sperriges (Stück ≥ `inbound.putaway_bulky_m3`, 0,5 m³) auf Bodenplätze.
   - Klasse A (Attribut `abc_class` oder nach kommissionierten Einheiten in 90 Tagen) in die **goldene Zone** (`inbound.putaway_golden_zone_cm`, 70–140 cm über dem Boden: von der Hüfte bis zu den Schultern, Cisco-Eagle).
3. **Schweres nie über X cm oder über Ebene N** (`location.heavy_max_floor_height_cm`, `location.heavy_max_level`): harte Regel, nicht nur Vorzug; die Schichtleitung kann mit Grund eine Ausnahme genehmigen (Abschnitt 1.9).
4. **Mit derselben Charge zusammenlegen** (Strategie `consolidate_lot`), anders als mit demselben Artikel zusammenlegen.
5. **Keine MHD-Mischung auf Kommissionierplätzen** (`location.pick_forbid_mixed_expiry`): Auch wenn der Lagerplatz Mischen erlaubt, nimmt das Personal beim Kommissionieren, was zur Hand ist, und FEFO bricht.
6. **Zuerst teilweise gefüllte oder zuerst leere** (`inbound.putaway_fill_preference`).
7. Die Suche über ABC-Zonen (aus der ersten Welle) prüft jetzt **alle** Zielregeln; vorher nur Einheiten und Mischungen, und sie konnte einen Lagerplatz vorschlagen, der dann wegen Temperatur oder Gruppe abgewiesen wurde.

**Ausnahmen.** Kein verträglicher Lagerplatz: Überlauf oder Aufgabe ohne Ziel (gab es schon). Geteilter Lagerplatz: Der übergeordnete wird nie vorgeschlagen. Matrix durch bereits Gelagertes verletzt: Der Kandidat wird übersprungen.

### 1.7 Verbrauchsfolge

**Was es ist.** Die Reihenfolge, in der der Bestand hinausgeht.
- **FIFO**: nach Annahmedatum der Charge (oder des Bestands, wenn es keine Charge gibt).
- **FEFO**: nach MHD; bei Gleichstand entscheidet die Annahme.
- **LIFO**: die jüngste Annahme (nützlich bei nicht verderblicher loser Ware oder laut WHO für die Fahrzeugbeladung).
- **FMFO** (neu): nach Herstellungsdatum (Eigenproduktion, Weine, Saatgut).
- **LOT** (neu): nach Chargencode aufsteigend (Chargen mit julianischem Datum).
- **Bestimmte Charge**: Die Auftragsposition verlangt eine Charge (gab es schon).
- **Pro Kunde** (neu): `customer.rotation_set` legt die Strategie des Kunden fest, Mindesttage und **Mindestprozentsatz an Restlaufzeit** (typische Regel von Handelsketten: Annahme mit 2/3 oder 3/4 der Laufzeit). Es gilt die höhere Mindestrestlaufzeit aus Einstellung und Kunde.

**Ausnahme: außerhalb der Verbrauchsfolge.** Der europäische Leitfaden für die Gute Vertriebspraxis verlangt, dass Ausnahmen von der Verbrauchsfolge dokumentiert werden (gmp-compliance.org). Umgesetzt ist es so:
- Wird beim Kommissionieren eine Charge gescannt, die die Verbrauchsfolge bricht, weist das System sie ab und sagt, dass eine Schichtleitung es genehmigen kann.
- Mit `rotationOverrideReason` und der Berechtigung `pick.rotation_override` (Schichtleitung hat sie, Lagerpersonal nicht) wird angenommen und im Protokoll `wms.rotation_override` (unveränderlich) sowie im Audit-Log festgehalten.
- Vor dem Kommissionieren teilt `allocation.force_lot` die Position mit Grund einer anderen Charge zu (zum Beispiel, wenn der Kunde für eine Aktion eine kürzere Charge akzeptiert).
- **Nie** übersprungen werden: gesperrte Chargen, Mindestrestlaufzeit, vom Kunden verlangte Charge.
- `view.rotation_overrides` listet auf, wer, wann, welche Charge dran war, welche genommen wurde und warum.

### 1.8 Eigene Regeln (Andockpunkte für die Regel-Engine der Nutzer)

Jeder Entscheidungspunkt hat eine dokumentierte Funktion, damit sich die Regel-Engine der Nutzer mit einer einzigen Zeile andocken kann:
- `registerDestinationRule(fn)` in `core/location-rules.ts`: läuft am Ende von `destinationViolation`; gilt für jede Bewegung und für die Einlagerung.
- `registerPutawayRanker(fn)` in `core/putaway.ts`: sortiert oder filtert Kandidaten, bevor sie geprüft werden (kann die Regeln nicht umgehen).
- `registerAllocationOrder(fn)` in `modules/outbound-core.ts`: sortiert oder filtert den Kandidatenbestand einer Position nach der Sortierung nach Verbrauchsfolge (kann keinen Bestand erfinden).

---

### 1.9 Sicherheitsnormen pro Lagerplatz (Welle 8)

**Was es ist.** Was verhindert, dass etwas sehr Schweres oder sehr Hohes in einem hohen Regal dort landet, wo es nicht hingehört. Die Normen leben in `core/location-safety.ts` und laufen bei jeder Bewegung und beim Einlagerungsvorschlag. Bedienung: Standardhandbuch für die Administration, Abschnitt 2.11; Design: technisches Standardhandbuch, Abschnitt 6.5.

**Wie ein echtes Lager denkt.** Das Typenschild des Regals sagt, wie viel jedes Traversenpaar und jeder Rahmen trägt, und diese Last wird immer eingehalten. Der Stapler hat sein eigenes Typenschild: je höher, desto weniger Gewicht (Resttragfähigkeit). Was von Hand gehoben wird, hat eine Gewichtsgrenze und sollte nicht über Schulterhöhe landen. Eine zu hohe Palette wird instabil, auch wenn sie passt. Und wenn die Angabe fehlt, will die Schichtleitung das wissen, bevor etwas passiert.

**Normen.**

| Norm | Art | Einstellung oder Angabe | Werkseinstellung |
|---|---|---|---|
| Die Einheit muss passen (Stück, Karton oder Palette mit ihrem Palettenboden), auf ihrer Grundfläche gedreht; hinlegen nur, wenn erlaubt | physische Grenze | `location.fit_check`, `location.fit_clearance_cm`, `location.pallet_base_height_cm`, `item.this_side_up`, „diese Seite oben“ auf dem Karton | aktiv; 0 cm; 15 cm; nein |
| Gewicht nach Hubhöhe des Geräts (Resttragfähigkeit) | physische Grenze | `location.max_unit_kg_by_height` (Stufen `upToCm` / `maxKg`) | leer |
| Last pro Traversenpaar jeder Ebene und pro Rahmen | physische Grenze | `rack.set_load_data` (`levelLoadsKg`, `frameLoadKg`) | je nach Regal |
| Schweres nach Höhe und nach Ebene | Richtlinie | `location.heavy_max_floor_height_cm`, `location.heavy_max_level` | 0 (ohne Grenze) |
| Maximale Stapelhöhe | Richtlinie | `location.max_load_height_cm` | 0 (ohne Grenze) |
| Fehlende Angaben (Gewicht, Maße, Typenschild, Ebene) | Richtlinie | `location.safety_missing_data`: `ignore`, `warn`, `block` | `warn` |

**Ausnahmen.**
- Eine abgewiesene physische Grenze: Meldung mit dem Lagerplatz, der passt, und „es ist eine physische Grenze: keine Ausnahme möglich“. Es gibt keinen Weg, sie zu genehmigen, weder per Befehl noch per SQL (`CHECK` der Tabelle).
- Eine abgewiesene Richtlinie: Meldung mit dem vorgeschlagenen Lagerplatz und wie man die Ausnahme beantragt. Eine Schichtleitung genehmigt sie mit `safety_exception.grant` (Grund Pflicht, Stunden und Anzahl Nutzungen); jede Nutzung landet im Audit-Log und ist in `view.safety_exceptions` zu sehen; zurückgenommen wird sie mit `safety_exception.revoke`.
- Der Einlagerungsvorschlag nutzt nie Ausnahmen und zählt, was unterwegs ist (vorgeschlagene, noch nicht bestätigte Einlagerungen), um denselben Platz nicht zweimal anzubieten.
- Zählungen und Korrekturen erfassen, was schon dort liegt: Die Normen warnen nur.
- „Warum passt es hier nicht?“: `view.location_safety` erklärt es, ohne etwas zu bewegen.

## 2. Öffentliche Quellen

Sie dienten nur dazu, die Regeln zu verstehen; Design und Texte sind eigene Arbeit.

1. NOM-251-SSA1-2009, mexikanische Norm zur Hygienepraxis bei der Lebensmittelverarbeitung (getrennte Lagerung von Chemikalien, FIFO, Bereiche für Abgelehntes und Abgelaufenes): https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. WAC 246-215-03306, Lebensmittelrecht des Bundesstaats Washington auf Basis des Food Code der FDA (Rohes und Verzehrfertiges trennen, rohe Proteine untereinander): https://lawfilesext.leg.wa.gov/Law/WACArchive/2024/htm/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-03306.htm
3. Global Cold Chain Alliance, Bulletin zum Umgang mit Allergenen in Kühllagern (flüssige Allergene unten, bestimmte Plätze für nicht dichte Verpackung): https://www.gcca.org/system/files/AllergenBulletin_Final_5_0.pdf
4. Safe Work Australia, „Managing risks of storing chemicals in the workplace“ (Klassen, Abstände von 3 m und 5 m, Oxidationsmittel gegen Entzündbares, Säuren gegen Basen, Flüssigkeiten nicht über Feststoffen, Flaschen): https://www.safeworkaustralia.gov.au/system/files/documents/1902/managing-risks-of-storing-chemicals-in-the-workplace_0.pdf
5. FDNY, Brandschutzcode Kapitel 28, Aerosole (getrennte Lagerung, Gitter, Gänge, Grenzen pro Bereich): https://www.nyc.gov/assets/fdny/downloads/pdf/about/Chapter-28.pdf
6. IUMI, Empfehlungen zur Lagerung von Lithium-Ionen-Batterien (getrennte Blöcke, 30 % Ladung, beschädigte außerhalb des Gebäudes): https://iumi.com/?p=20330
7. WHO, TRS 1025 Anhang 7, Gute Lager- und Vertriebspraxis für medizinische Produkte (Quarantäne, Abgelehntes, Zurückgerufenes, Gefälschtes, FEFO, Temperaturen): https://www.gmp-compliance.org/files/guidemgr/TRS1025_Annex7.pdf
8. GMP-Compliance, „FIFO, FEFO, LIFO: What is the meaning?“ (FEFO bevorzugt, dokumentierte Ausnahmen): https://gmp-compliance.org/gmp-news/fifo-fefo-lifo-what-is-the-meaning
9. Logistics Cluster, allgemeine Lagerrichtlinien (Lebensmittel getrennt von Chemikalien, Kraftstoff mit 10 m, Zement bis 15 Säcke, FEFO und FIFO): https://log.logcluster.org/en/general-storage-guidelines
10. NASA-HDBK-8739.21, Schutz vor elektrostatischen Entladungen (Handhabung nur in geschützten Bereichen, abschirmende Verpackung, Feuchte 30–70 %): https://standards.nasa.gov/sites/default/files/standards/NASA/Baseline/0/nasa-hdbk-873921.pdf
11. Cisco-Eagle, Ergonomie bei der Lagerung und goldene Zone: https://www.cisco-eagle.com/blog/2021/04/15/warehouse-ergonomics
12. Interlake Mecalux, Leitfaden für Palettenregale (Traversen mit 96" und 108", Spielmaße): https://argo.webstaurantstore.com/documents/pdf/buying_guide/interlake_mecalux_-_selective_pallet_rack_guide.pdf
13. Uline, Regalset mit 108 × 42 × 96 Zoll (handelsübliche Maße): https://www.uline.com/product/detail/h-6187/pallet-racks/2-shelf-pallet-rack-starter-unit-108-x-42-x-96
14. Mecalux, Gangbreite und Höhe für Stapler (600 / 900 mm über dem Fahrzeug, 500 mm über der Hubhöhe): https://www.mecalux.com/warehouse-manual/warehouse-design/forklift-aisle-width
15. Toyota Material Handling, Leitfaden zur Gangbreite (Formeln pro Gerätetyp, Spiel von 200 mm): https://baltic.toyota-forklifts.eu/guides/aisle-width-guide/
16. NIOSH, überarbeitete Hebegleichung (Lastkonstante von 23 kg für manuelles Heben): Herkunft der Werkseinstellung von `location.heavy_item_kg`.
17. OSHA 29 CFR 1910.176(b): Gestapeltes muss stabil und in der Höhe begrenzt sein, damit es weder rutscht noch fällt (Norm der maximalen Stapelhöhe).
18. OSHA 29 CFR 1910.178: Typenschild mit der Tragfähigkeit des Staplers, die nicht überschritten wird (Norm des Gewichts nach Hubhöhe).
19. ANSI MH16.1 (Spezifikation für Stahlregale des RMI) und EN 15635 (Betrieb und Wartung von Regalen): sichtbares Lastschild mit der Last pro Ebene und pro Feld (Daten von `rack.set_load_data`).

---

## 3. Lückenmatrix

„Vorher“: Basis-Branch `fase-9` (Commit 28560e6). „Nachher“: dieser Branch, mit Nachweis. Die Tests stammen aus `test/reglas.test.ts`, sofern nicht anders angegeben.

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Abteilung > Warengruppe > Untergruppe | Fehlt (nur Klasse) | Erfüllt | `item_family.create`; Test „jerarquía departamento > familia > subfamilia“ |
| Falsche übergeordnete Ebene, Abteilung mit übergeordneter Gruppe, Warengruppe ohne übergeordnete Gruppe, doppelter Code | Fehlt | Erfüllt | derselbe Test |
| In der Warengruppe konfigurierte Einstellung wird von ihren Artikeln geerbt | Fehlt | Erfüllt (Ebene `item_family` in der mehrstufigen Konfiguration) | Test „un ajuste de la familia lo heredan...“ |
| Einstellung, die pro Klasse nicht konfigurierbar ist, auch nicht pro Warengruppe | n/a | Erfüllt | derselbe Test |
| Warengruppe mit untergeordneten Gruppen oder Artikeln archivieren | n/a | Erfüllt (wird abgewiesen) | Test „no se archiva una familia...“ |
| Mehrere Lagergruppen pro Artikel | Fehlt | Erfüllt | `storage_group.*`; Test „el perfil del artículo...“ |
| Vererbung von Gruppen über Warengruppe und Klasse, mit Ausschluss beim Artikel | Fehlt | Erfüllt | SQL-Funktion `wms.item_storage_groups`; Tests „el perfil...“ und „quitar la exclusión...“ |
| Trocken gegen feucht auf demselben Lagerplatz | Fehlt | Erfüllt | Test „misma ubicación: seco y húmedo...“ |
| Chemikalien gegen Lebensmittel auf benachbarten Plätzen (Säule und Nachbarfeld) | Fehlt | Erfüllt | Test „contiguas: químicos...“ |
| Trennung nach Gang und nach Zone | Teilweise (nur Gefahrgut nach Zone) | Erfüllt | Test „pasillo y zona...“ |
| Regel einer Zone oder eines Lagers hebt die allgemeine auf | Fehlt | Erfüllt | derselbe Test (`none` in der Zone QUIM) |
| Meldung, was schon zusammen liegt, wenn eine Regel verschärft wird | Teilweise (nur Gefahrgut) | Erfüllt | `currentConflicts`; derselbe Test |
| Rohes immer unter Verzehrfertigem | Fehlt | Erfüllt | Test „siempre abajo...“ |
| Einschränkung pro Zone (nimmt nicht an) und pro Lagerplatz (nimmt nur an) | Fehlt | Erfüllt | Tests „restricción por zona...“ und „divide una repisa...“ |
| Bestand, der heute gegen die Regeln verstößt | Fehlt | Erfüllt | `view.storage_conflicts`; Test „restricción por zona...“ |
| Gruppenregel pro Ebene ausschalten | n/a | Erfüllt | Einstellung `location.enforce_storage_groups`; derselbe Test |
| Die Matrix gilt nicht am Tor und in der Bereitstellung | n/a | Erfüllt | Test „misma ubicación...“ (STG-01) |
| Berechtigungen: Lagerpersonal ändert weder Matrix noch Lagergruppen noch Warengruppen | n/a | Erfüllt | Test „permisos...“ |
| Lagerplatz in Fächer mit Gruppen pro Seite teilen | Fehlt | Erfüllt | `location.subdivide`; Test „divide una repisa...“ |
| Geteilter Lagerplatz nimmt keinen Bestand an | n/a | Erfüllt | derselbe Test |
| Teilen mit Bestand, verschachteln, Maße, die nicht passen, doppeltes Suffix, erneut teilen, mit Bestand zusammenführen | n/a | Erfüllt | Test „excepciones: con inventario...“ |
| Hallenmaße mit Prüfung | Fehlt | Erfüllt | `warehouse.dimensions_set`; Test „nave...“ |
| Gänge mit Breite und Gerät, Warnung zur Breite | Fehlt | Erfüllt | `aisle.set`; Test „pasillo...“ |
| Regal mit Ebenen, Positionen, Last; erzeugt Lagerplätze mit Maßen und Höhe | Fehlt (Erzeugung nach Bereichen ohne Maße pro Ebene) | Erfüllt | `rack.create`; Test „rack selectivo...“ |
| Regal höher als die Halle; lichte Höhe unter ein Regal senken | n/a | Erfüllt | derselbe Test |
| Bestehender Lagerplatz wird mit dem Regal verknüpft | n/a | Erfüllt | derselbe Test |
| Last pro Ebene und pro Feld beim Umlagern | Fehlt | Erfüllt | Regel `rack_level_load` / `rack_bay_load`; Test „carga por nivel y por bahía“ |
| Schweres nicht über einer bestimmten Höhe | Fehlt | Erfüllt, einstellbar | Test „pesados no arriba...“ |
| Die physische Einheit passt in lichte Höhe, Breite und Tiefe, auch gedreht (Welle 8) | Teilweise (nur Gesamtvolumen) | Erfüllt | Regel `fit_dimensions`; `normas-seguridad.test.ts` › „que la unidad quepa“ |
| Schweres nach Ebene zusätzlich zu cm; Ebenenhöhe aus dem Regal (Welle 8) | Fehlt | Erfüllt, einstellbar | Regel `heavy_level`; `normas-seguridad.test.ts` › „pesados abajo por nivel“ |
| Maximale Stapelhöhe (Welle 8) | Fehlt (nur beim Palettenaufbau) | Erfüllt, einstellbar | Regel `load_height`; `normas-seguridad.test.ts` › „alto máximo de estiba“ |
| Gewicht nach Hubhöhe des Staplers (Welle 8) | Fehlt | Erfüllt, einstellbar | Regel `unit_weight_height`; derselbe Test |
| Typenschild des Regals pro Ebene und pro Rahmen (Welle 8) | Teilweise (eine Last pro Ebene und eine pro Feld) | Erfüllt | `rack.set_load_data`; Test „carga por nivel de la placa y por marco“ |
| Warnung oder Sperre, wenn Angaben zur Prüfung fehlen (Welle 8) | Fehlt (ohne Gewicht zählte es nicht) | Erfüllt, einstellbar | Regel `safety_data_missing`; Test „sin datos de placa avisa...“ |
| Ausnahme durch die Schichtleitung mit Grund, Nutzungen und Audit-Log; nie bei physischen Grenzen (Welle 8) | Fehlt | Erfüllt | `safety_exception.*`; Test „solo supervisión autoriza...“ |
| Die Einlagerung zählt, was unterwegs ist (Welle 8) | Fehlt (nur Mischung von Artikeln) | Erfüllt | `inTransit`; Test „cuenta lo que ya va en camino...“ |
| Belegung nach Position und nach Volumen (Zone, Gang, Regal) | Teilweise (pro Lagerplatz) | Erfüllt | `view.warehouse_occupancy`; Test „ocupación...“ |
| Regal mit Bestand archivieren | n/a | Erfüllt | Test „no se archiva un rack...“ |
| Einlagerung nach bevorzugter Zone der Gruppe | Fehlt | Erfüllt | Test „zona preferida del grupo...“ |
| Einlagerung beachtet die Matrix | Fehlt | Erfüllt | derselbe Test |
| Schweres unten, Sperriges auf den Boden, Klasse A in die goldene Zone | Fehlt (ABC nur pro Zone) | Erfüllt, einstellbar | Test „pesados abajo...“ |
| Zuerst teilweise gefüllte / zuerst leere | Fehlt | Erfüllt | Test „primero parcialmente llenas...“ |
| Mit derselben Charge zusammenlegen | Teilweise (gleicher Artikel) | Erfüllt | Strategie `consolidate_lot`; Test „consolidar con el mismo lote“ |
| Nie MHD auf Kommissionierplätzen mischen | Teilweise (pro Lagerplatz) | Erfüllt, per Einstellung | Test „nunca mezclar caducidades...“ |
| Suche über ABC-Zonen beachtet alle Regeln | Fehlt (nur Einheiten und Mischungen) | Erfüllt | `putaway-rules.ts` nutzt `destinationViolation` |
| FIFO, FEFO, LIFO | Erfüllt | Erfüllt (Gleichstand nach Annahme) | bestehende Kommissioniertests |
| FMFO und nach Chargencode | Fehlt | Erfüllt | Test „FEFO, FMFO y por código de lote...“ |
| Eigene Verbrauchsfolge des Kunden | Fehlt | Erfüllt | `customer.rotation_set`; derselbe Test |
| Mindestrestlaufzeit des Kunden in Tagen und in % | Fehlt (nur Einstellung in Tagen) | Erfüllt | Test „vida útil mínima del cliente en porcentaje...“ |
| Außerhalb der Verbrauchsfolge kommissionieren, mit Grund und Berechtigung | Fehlt (wurde immer abgewiesen) | Erfüllt | `rotationOverrideReason` in `pick.confirm`; Test „surtir fuera de rotación...“ |
| Charge außerhalb der Verbrauchsfolge vor dem Kommissionieren zuteilen | Fehlt | Erfüllt | `allocation.force_lot`; Test „asignar un lote fuera de rotación...“ |
| Beim Erzwingen einer Charge weder Gesperrtes noch Mindestrestlaufzeit überspringen | n/a | Erfüllt | derselbe Test |
| Protokoll für Abweichungen von der Verbrauchsfolge | Fehlt | Erfüllt | `wms.rotation_override`, `view.rotation_overrides` |
| Andockpunkte für eigene Regeln (Ziel, Einlagerung, Zuteilung) | Fehlt | Erfüllt | Tests „puntos de enganche...“ |
| Administrationsseite | Fehlt | Erfüllt | `apps/web/src/pages/Reglas.tsx`, Route `/reglas` |
| Bewegungsjournal stimmt mit den Beständen überein | Erfüllt | Erfüllt | abschließender Test |

---

## 4. Was offen bleibt (ehrlich gesagt)

- **Standardmatrix.** Werkseitig wird weder eine Regel noch eine Gruppe geladen, genau wie bei der Gefahrguttabelle: Das hängt von der Vorschrift und den Sicherheitsdatenblättern jedes Betriebs ab. Der Branchenblock sollte die Gruppen und Regeln aus Abschnitt 1.3 in die Demodaten säen.
- **Abstände in Metern.** Die Quellen zu Chemikalien verlangen 3 m oder 5 m. Das System misst über Beziehungen (derselbe Lagerplatz, benachbart, Gang, Zone), nicht über Koordinaten. Für 3 m wird je nach Layout `adjacent` oder `aisle` genutzt; echte Abstände zu messen braucht X/Y-Koordinaten pro Lagerplatz (gibt es nicht).
- **Nachbarschaft über die Feldnummer.** Nachbarfelder werden erkannt, wenn der Feldcode numerisch ist; bei Feldern mit Buchstaben zählen nur dieselbe Säule und die Geschwisterfächer. Auch der gegenüberliegende Gang (Rücken an Rücken) wird nicht modelliert.
- **Leistung im großen Maßstab.** Die Regel für Zone und Gang berechnet die Gruppen jedes Bestands der Zone mit einer SQL-Funktion; in Lagern mit Zehntausenden Beständen pro Zone sollten die Gruppen pro Artikel materialisiert werden (Tabelle oder per Trigger gepflegte Spalte).
- **Belegung nach Volumen** hängt davon ab, dass Lagerplätze Maße haben und Artikel (oder ihre Verpackungen) auch; ohne Maße zählt der Lagerplatz in Positionen, aber nicht im Volumen.
- **Aerosole und Lithium nach Gesamtgewicht pro Bereich** (Grenzen des Brandschutzcodes je 50.000 Quadratfuß): nicht modelliert; es wird die Zoneneinschränkung genutzt.
- **RF.** Es wurde kein neuer RF-Ablauf ergänzt: Kommissionieren außerhalb der Verbrauchsfolge wird im selben Kommissionierablauf mit Grund erfasst; es fehlt der optionale Schritt „Grund für Abweichung von der Verbrauchsfolge“ auf der RF-Seite.
- **Handbuch.** Seite und Befehle sind hier beschrieben; es fehlt, sie ins Administrationshandbuch mit Screenshots der vier Branchen aufzunehmen (das koordiniert der Handbuchblock).
- **Playwright.** Die Route `/reglas` wurde in `apps/e2e/tests/pantallas.spec.ts` aufgenommen, aber in dieser Umgebung nicht ausgeführt.
