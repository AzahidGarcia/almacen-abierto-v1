<!-- fuente: docs/manuales/administracion/estandar.md 0e8f484189df -->
# Handbuch für Administration und Konfiguration: Standardprodukt

[Español](../../../manuales/administracion/estandar.md) · [English](../../../en/manuales/administracion/estandar.md) · [简体中文](../../../zh-CN/manuales/administracion/estandar.md) · [日本語](../../../ja/manuales/administracion/estandar.md) · [Português](../../../pt-BR/manuales/administracion/estandar.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** wie du ein Lager startklar machst, von der Installation bis zu den eigenen Regeln: Lager und Layout, Artikel, Benutzer und Berechtigungen, Freigaben, mehrstufige Einstellungen, Regeln, Felder, Berichte, Erscheinungsbild, Integrationen, 3PL-Abrechnung, Hof und Sicherheit.
- **Für wen:** für alle, die konfigurieren; Programmieren ist nicht nötig. Was keinen Button hat, erledigst du unter **Administration → Befehle**.
- **Direkt zu:** [1. Erstinstallation](#1-erstinstallation-und-organisation) · [2. Lager und Layout](#2-lager-und-ihr-layout) · [5. Benutzer und Berechtigungen](#5-benutzer-rollen-und-berechtigungen) · [7. Mehrstufige Einstellungen](#7-mehrstufige-einstellungen) · [9. Eigene Regeln](#9-eigene-regeln) · [19. Checkliste für den Start](#19-checkliste-für-den-start)

Dieses Handbuch erklärt, wie du ein Lager in almacen-abierto startklar machst,
von der Installation bis zu den eigenen Regeln, mit nummerierten Schritten und
Screenshots. Es ist die **Standardversion**: Sie nutzt die allgemeine Demo
(`pnpm db:seed`, Thema Grafito). Dieselben Seiten sehen in jeder Art von Lager
anders aus und werden anders konfiguriert; dafür gibt es vier
Branchenhandbücher, die auf diesem aufbauen:

| Handbuch | Beispiellager | Thema | Was es zeigt |
|---|---|---|---|
| **Standard** (dieses) | Allgemeine Demo: Autoteile, Lebensmittel, 3PL, gemischter Laden und Apotheke | Grafito | Alle Seiten und Befehle der Administration |
| [Apotheke](farmacia.md) | Pharma-Distributionszentrum „Botica Alameda“ (`FAR`) | Botica | Quarantäne mit fachlicher Freigabe, Kühlkette, kontrollpflichtige Arzneimittel, FEFO mit Mindestrestlaufzeit |
| [Kühlkette](frio.md) | Kühlhaus „Cumbre Fría“ (`CFR`) | Glaciar | Zwei Kühlräume, Temperatur pro Position, Rohware unter verzehrfertiger Ware, Mindestrestlaufzeit pro Warengruppe |
| [Mode und E-Commerce](moda.md) | E-Commerce-Zentrum „Paso Firme“ (`MOD`) | Pasarela | Größenmatrix, eine SKU pro Fach, Packen Stück für Stück, Retouren |
| [Autoteile](refacciones.md) | Großhändler „El Pistón“ (`REF`) | Taller | Gefahrgut Klasse 8, Reifen, FIFO nach Herstellungsdatum, Altteile |

Die Marken der Branchen sind erfunden. Die Produkte in den Beispielen sind
echt, ihre Quellen stehen in `docs/procesos/nichos.md` und
`docs/procesos/contenedores.md`.

**So liest du dieses Handbuch.**
- Eine *Seite* ist, was du im Menü siehst (zum Beispiel **Administration →
  Lagerplätze**). Ein *Befehl* ist der genaue Name der Aktion (`location.generate`).
  Alles, was eine Seite tut, ist ein Befehl. Was keinen Button hat, erledigst du
  deshalb unter **Administration → Befehle**: Dort wird das Formular des Befehls
  aufgebaut, und es gibt den Button **Probelauf** (führt alles aus, ohne etwas
  zu speichern).
- Werte, die als JSON eingegeben werden (Einstellungen, Regeln), stehen in den
  Beispielen genau so, wie sie eingegeben werden: Du kannst sie kopieren.
- Die vollständige Liste der Befehle und Abfragen mit ihrer Berechtigung steht in
  [`docs/MAPA.md`](../../../MAPA.md).
- Die Screenshots liegen im Branch `capturas` des Repositorys
  (`<variante>/<tamaño>/<pantalla>.png`) und sind auf GitHub zu sehen; um sie
  offline anzuschauen, führe `pnpm capturas:bajar` aus ([docs/README.md](../../README.md#wo-die-screenshots-liegen)).
  Dieses Handbuch nutzt die Variante `estandar`; die Branchenhandbücher nutzen ihre eigene.
- Jeder Prozess hat sein **Ablaufdiagramm**: den normalen Weg und, mit
  beschrifteten Pfeilen, die wichtigsten Ausnahmen.

---

## Inhalt

1. [Erstinstallation und Organisation](#1-erstinstallation-und-organisation)
2. [Lager und ihr Layout](#2-lager-und-ihr-layout)
3. [Artikel](#3-artikel)
4. [Mandanten und Partner](#4-mandanten-und-partner)
5. [Benutzer, Rollen und Berechtigungen](#5-benutzer-rollen-und-berechtigungen)
6. [Freigaben und Vier-Augen-Prinzip](#6-freigaben-und-vier-augen-prinzip)
7. [Mehrstufige Einstellungen](#7-mehrstufige-einstellungen)
8. [Lagerregeln](#8-lagerregeln)
9. [Eigene Regeln](#9-eigene-regeln)
10. [Eigene Felder](#10-eigene-felder)
11. [Eigene Berichte](#11-eigene-berichte)
12. [Erscheinungsbild, Themen und RF-Seiten](#12-erscheinungsbild-themen-und-rf-seiten)
13. [Integrationen, Migration und externe Geräte](#13-integrationen-und-migration)
14. [3PL-Abrechnung](#14-3pl-abrechnung)
15. [Hof und Tore](#15-hof-und-tore)
16. [Personalleistung](#16-personalleistung)
17. [Sicherheit, Audit-Log und Backups](#17-sicherheit-audit-log-und-backups)
18. [So lässt du eine KI dein Lager konfigurieren](#18-so-lässt-du-eine-ki-dein-lager-konfigurieren)
19. [Checkliste für den Start](#19-checkliste-für-den-start)

---

## 1. Erstinstallation und Organisation

![Anmeldeseite](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true)

### 1.1 Mit Docker installieren

```mermaid
flowchart TD
  A([".env.example nach .env kopieren"]) --> B["Alle Passwörter ändern"]
  B --> C["docker compose up -d"]
  C --> D{"Laufen Datenbank und App?"}
  D -->|nein| D1["Variablen und Logs prüfen:<br/>technisches Handbuch, 16"]
  D1 --> C
  D -->|ja| E["create-org: Organisation und<br/>erster Administrator"]
  E --> F["Mit diesem Benutzer anmelden"]
  F --> G["Zweiten Faktor aktivieren: 5.4"]
  G --> H{"Sagt die Diagnose, dass die App<br/>nicht löschen kann?"}
  H -->|nein| H1["App als wms_app verbinden,<br/>nicht als Eigentümer des Schemas"]
  H1 --> H
  H -->|ja| I(["Bereit zum Konfigurieren: 1.3"])
```

1. Kopiere die Datei mit den Variablen und ändere **alle** Passwörter:
   ```bash
   cp .env.example .env
   ```
2. Starte Datenbank und App:
   ```bash
   docker compose up -d
   ```
3. Lege deine Organisation und ihren ersten Administrator an:
   ```bash
   docker compose exec -it app node dist/cli/create-org.js --org MIEMPRESA --name "Mi empresa" --admin admin
   ```
   Der Befehl fragt das Passwort des Administrators im Terminal ab (es landet
   nicht in der Shell-Historie). Ohne Docker ist das Gegenstück `pnpm org:create`.
4. Melde dich mit diesem Benutzer an. Die Rolle `admin` verlangt einen zweiten
   Faktor: Die App schickt dich zu **Profil**, damit du ihn mit einer
   Authenticator-App aktivierst, bevor du weitermachen kannst (siehe [5.4](#54-zweiter-faktor-mfa)).

Die Datenbank läuft mit zwei Benutzern: dem Eigentümer des Schemas (nur für
Migrationen) und `wms_app`, mit dem die App läuft und der **keine Tabellen
löschen oder leeren kann**. In der Cloud reicht jedes verwaltete Postgres 16:
`MIGRATION_DATABASE_URL` mit dem Eigentümer und `DATABASE_URL` mit dem Benutzer
ohne DELETE (`docker/postgres-init/01-app-role.sh`).
Die Anleitung zur Härtung steht in [`docs/seguridad.md`](../../seguridad.md).

### 1.2 Mit Daten testen, bevor du deine eigenen konfigurierst

```mermaid
flowchart LR
  A(["Testdatenbank"]) --> B["pnpm db:seed:<br/>Demo mit fünf Lagern"]
  B --> C["pnpm simulate:<br/>Tage mit menschlichen Fehlern"]
  A --> D["pnpm seed:nicho:<br/>ein Lager pro Branche"]
  C --> E(["Abläufe und Regeln testen,<br/>bevor du deine Daten lädst"])
  D --> E
```

| Befehl | Was er lädt |
|---|---|
| `pnpm db:seed` | Organisation DEMO mit fünf Lagern (Autoteile, Lebensmittel mit MHD, E-Commerce 3PL, gemischter Laden und Apotheke), Benutzern pro Rolle und Bestand. Das ist die Variante `estandar` der Screenshots. |
| `pnpm simulate -- --rounds 5` | Spielt Betriebstage mit menschlichen Fehlern auf der Demo durch. |
| `pnpm seed:productos` | 18 echte Produkte und 4 echte Paletten, mit der Quelle jeder Angabe. |
| `pnpm seed:nicho farmacia \| frio \| moda \| refacciones \| todos` | Ein Lager pro Branche mit seinen Regeln, seinem Thema und einem Betriebstag mit Ausnahmen. Das nutzen die Branchenhandbücher. |

### 1.3 Empfohlene Reihenfolge beim Konfigurieren

```mermaid
flowchart TD
  A(["Lager und Halle"]) --> B["Zonen, Gänge, Regale<br/>und Lagerplätze"]
  B --> C["Mandanten und Partner"]
  C --> D["Klassen, Warengruppen und Gruppen"]
  D --> E["Artikel, Verpackungseinheiten<br/>und Barcodes"]
  E --> F["Lagerregeln und Einstellungen"]
  F --> G["Benutzer, Rollen und Reichweite"]
  G --> H["Anfangsbestand:<br/>Migration mit Freigabe"]
  H --> I(["Eigene Regeln, Felder,<br/>Berichte und Erscheinungsbild"])
  B -.->|Zone fehlt| X["Wird abgelehnt: Jeder Schritt<br/>nutzt den vorigen"]
```

Die Reihenfolge ist wichtig, weil jeder Schritt auf dem vorigen aufbaut (ein
Lagerplatz braucht seine Zone, ein Artikel seine Klasse):

1. Lager und Halle → Zonen → Gänge und Regale → Lagerplätze.
2. Mandanten und Partner (Lieferanten, Kunden, Spediteure).
3. Klassen, Warengruppen und Lagergruppen.
4. Artikel mit Verpackungseinheiten und Barcodes.
5. Lagerregeln und Einstellungen.
6. Benutzer, Rollen und Reichweite.
7. Anfangsbestand (per Migration, mit Freigabe).
8. Eigene Regeln, Felder, Berichte und Erscheinungsbild.

Dieselbe Reihenfolge nutzt die Seite **Migration**, wenn du alles per Datei
lädst (Abschnitt [13](#13-integrationen-und-migration)).

---

## 2. Lager und ihr Layout

![Lagerplätze: Hierarchie](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

Ein Lager wird vom Großen zum Kleinen modelliert: **Lager → Halle → Zone →
Gang → Regal (Feld) → Ebene → Fach**, und bei Bedarf wird ein Fach in
**Fächer** unterteilt. Jeder Lagerplatz kennt seine Nutzung (Lagerung,
Kommissionierung, Tor …), seinen physischen Typ, seine Maße und Kapazitäten und
was er aufnimmt.

### 2.1 Das Lager anlegen und die Halle vermessen

```mermaid
flowchart LR
  A(["warehouse.create:<br/>Code, Name, Zeitzone"]) --> B["Halle vermessen"]
  B --> C["Zonen: 2.2"]
  C --> D["Gänge: 2.3"]
  D --> E["Regale: 2.4"]
  E --> F(["Lagerplätze: 2.5"])
```

1. **Befehle → `warehouse.create`**: Code, Name und Zeitzone
   (standardmäßig `America/Mexico_City`). Die Zeitzone ist wichtig: Regeln
   nach Uhrzeit und die Schichten der Personalleistung nutzen sie.
2. **Administration → Lagerregeln → Reiter Maße und Belegung →
   Halle**: Länge, Breite, lichte Höhe, Nutzfläche und Tragfähigkeit des Bodens
   (`warehouse.dimensions_set`).

Das System lehnt eine Nutzfläche ab, die größer ist als Länge × Breite, und
lässt die lichte Höhe nicht unter die Höhe eines bereits angelegten Regals sinken.

### 2.2 Zonen

**Befehle → `zone.create`** mit `kind`:

| kind | Wofür |
|---|---|
| `storage` | Lagerung (Reserve) |
| `pick` | Kommissionierung |
| `bulk` | Boden- oder Schüttgutlager |
| `dock` | Tore |
| `staging` | Bereitstellung und Versand |
| `returns` | Retouren |
| `quarantine` | Quarantäne |
| `cold` | Kühlräume |
| `controlled` | Käfig oder Sperrbereich |

Jedes Lager braucht mindestens ein Wareneingangstor, Bereitstellung, Versand
und Retouren. Beispiel aus der Branchen-Demo (jedes Szenario legt sie an):

```json
{ "warehouseCode": "FAR", "code": "AND", "name": "Andenes", "kind": "dock" }
```

### 2.3 Gänge

**Lagerregeln → Maße und Belegung → Gänge** (`aisle.set`):
lichte Breite, Länge, das größte Gerät, das dort fährt, und ob es eine Einbahn ist.

Geräte: `manual`, `pallet_jack` (Hubwagen), `walkie_stacker` (Deichselstapler),
`counterbalance` (Gegengewichtsstapler), `reach_truck` (Schubmaststapler),
`order_picker`, `vna_turret` (Schmalgang), `other`.

Das System **warnt** (blockiert aber nicht), wenn der Gang schmaler ist als der
typische Richtwert für das Gerät (Gegengewichtsstapler 3.5 m, Schubmaststapler
2.7 m, Schmalgang 1.6 m, Deichselstapler 2.4 m, Hubwagen 1.8 m, zu Fuß 0.9 m):
Maßgeblich ist das Datenblatt des Geräts. Allgemeine Planungsregel: Ein
Einbahngang ist mindestens 600 mm breiter als das größte Fahrzeug oder die
größte Last (Mecalux, NTP 852).

### 2.4 Regale

```mermaid
flowchart LR
  A(["Regal mit Ebenen,<br/>Höhen und Lasten"]) --> B{"Passt es in die Halle, und sind<br/>die Ebenen in Reihenfolge?"}
  B -->|nein| C["Wird mit Grund abgelehnt"]
  B -->|ja| D(["Regal angelegt"])
  D -.->|beim Umlagern von Bestand| E["Abgelehnt wird, was die Last<br/>der Ebene oder des Felds überschreitet"]
```

**Lagerregeln → Maße und Belegung → Regale** (`rack.create`):

1. Zone, Gang und Code des Regalfelds.
2. Typ: `selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`,
   `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block`.
3. Höhe, Breite und Tiefe in cm; Ebenen; Fächer pro Ebene; kg pro Ebene und
   pro Feld; Höhe jeder Ebene (optional) und Freiraum (standardmäßig 15 cm).
   Vom Typenschild des Herstellers außerdem: kg jeder Ebene (`levelLoadsKg`), kg
   pro Rahmen, Marke und Nummer (lassen sich später mit
   `rack.set_load_data` erfassen, Abschnitt 2.11).
4. Ist „Lagerplätze anlegen“ eingeschaltet, entsteht `pasillo-bahía-nivel-posición`
   mit nutzbarer Höhe, Maßen, Höhe über dem Boden und Höchstgewicht; die
   Bodenebene wird als Typ `floor` angelegt.

Echtes Beispiel: Palettenregal mit 108"-Traverse für zwei Paletten mit 48"
Breite und 42"-Rahmen in der Tiefe (Set 108 × 42 × 96 in von Uline), mit 3"
bis 6" Freiraum zwischen den Paletten (Leitfaden von Interlake Mecalux).

Abgelehnt wird ein Regal, das höher ist als die Halle oder ungeordnete Ebenen
hat; beim Umlagern von Bestand wird abgelehnt, was die Last der Ebene, des
Felds oder des Rahmens überschreiten würde, mit dem Gewicht, das sich ergäbe.
Ein Regal ohne Typenschilddaten erzeugt bei jeder Bewegung eine Warnung, bis
sie erfasst sind. Die übrigen Sicherheitsnormen (dass es passt, Schweres nach
unten, Stapelung, Gerät) stehen in Abschnitt 2.11.

### 2.5 Lagerplätze nach Bereichen (Maske und Schlangenlinie)

```mermaid
flowchart TD
  A(["Lagerplätze → Nach Bereichen anlegen"]) --> B["Zone, Nutzung und physischer Typ"]
  B --> C["Gänge, Regale, Ebenen, Fächer"]
  C --> D["Maske für den Code und Laufweg:<br/>gleiche Richtung oder Schlangenlinie"]
  D --> E["Gemeinsame Eigenschaften"]
  E --> F["Vorschau: Codes und Reihenfolge"]
  F --> G{"Sieht es gut aus?"}
  G -->|nein| C
  G -->|ja| H["Erzeugen"]
  H --> I{"Gibt es schon einige?"}
  I -->|ja| J["Werden übersprungen"]
  I -->|nein| K(["Lagerplätze angelegt"])
  J --> K
  H -.->|mehr als 20,000| X["Wird abgelehnt: teile es auf"]
```

![Nach Bereichen anlegen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/tableta/ubicaciones.png?raw=true)

So legst du Hunderte Lagerplätze auf einmal an:

1. **Administration → Lagerplätze → Reiter Nach Bereichen anlegen**.
2. Wähle Zone, Nutzung (`storage`, `pick`, `receiving`, `staging`, `shipping`,
   `returns`, `quarantine`, `virtual`) und physischen Typ (`pallet_single`,
   `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`,
   `quarantine`, `returns`, `virtual`).
3. Gib die Gänge ein (`A, B, C`) und wie viele Regale, Ebenen und Fächer.
4. **Maske** für den Code. Platzhalter: `{aisle}`, `{bay}`, `{level}`, `{position}`;
   `:2` füllt mit Nullen auf 2 Stellen auf, `:L` nutzt Buchstaben (1 = A, 2 = B).
   Ohne Maske entsteht `{aisle}-{bay:2}-{level:2}-{position:2}` →
   `A-01-01-01`. Beispiel mit Ebenen als Buchstaben: `{aisle}{bay:3}{level:L}{position}`
   → `A001A1`.
5. **Laufweg**: `same_direction` (alle Gänge in dieselbe Richtung) oder `serpentine`
   (ein Gang hin, der nächste zurück). Das legt die Reihenfolge für
   Kommissionierung und Einlagerung fest.
6. Die Eigenschaften, die du angibst (Maße, Kapazität, Temperatur, kontrolliert,
   für Gefahrgut zugelassen, Mischungen), gelten für alle.
7. **Vorschau** (`view.location_generate_preview`) zeigt die Codes und die
   Reihenfolge, bevor etwas angelegt wird. Danach **Erzeugen**.

Bereits vorhandene werden übersprungen; die Obergrenze liegt bei 20,000 pro
Vorgang. Beispiel aus dem Mode-Szenario (Kommissionierfächer mit einer SKU, in
Schlangenlinie):

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 3, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

### 2.6 Eigenschaften, Maße und Kapazitäten eines Lagerplatzes

Öffne unter **Lagerplätze → Hierarchie** einen Lagerplatz und ändere seine Daten
(`location.update`; mehrere auf einmal per Liste, Zone oder Gang mit
`location.update_many`):

| Eigenschaft | Wofür |
|---|---|
| `heightCm`, `widthCm`, `depthCm`, `maxVolumeM3`, `maxWeightKg` | Physische Kapazität; der Kern lehnt ab, was nicht passt |
| `maxUnits`, `capacityUom` + `capacityUomQty` | Kapazität in Stück oder Kartons („8 Reifen“, „4 Kartons“) |
| `temperatureClass` | `ambient`, `refrigerated`, `frozen` |
| `controlled` | Käfig: lagert nur kontrollpflichtige Artikel |
| `hazmatApproved` | Für Gefahrgut zugelassen |
| `allowMixedItems`, `allowMixedLots`, `allowMixedOwners`, `allowMixedExpiry` | Was gemischt werden darf |
| `floorHeightCm` | Höhe über dem Boden: genutzt von der Goldenen Zone und den Normen für schwere Ware und Gewicht nach Höhe (fehlt sie, gilt die Höhe der Ebene im Regal) |
| `kind` | Physischer Typ: Bei `pallet_single` und `pallet_double` kommt alles auf eine Palette (Abschnitt 2.11) |
| `pickSequence`, `putawaySequence` | Laufreihenfolge |

Typische Meldung des Kerns: „Der Lagerplatz X hat keine Kapazität: belegt 40 von 50.“

### 2.7 Fächer (einen Lagerplatz unterteilen)

```mermaid
flowchart LR
  A(["Lagerplatz"]) --> B["In Fächer teilen"]
  B --> C(["Jedes Fach zählt für sich"])
  C --> D["Fächer zusammenlegen"]
  D --> E{"Sind sie leer?"}
  E -->|nein| X["Wird abgelehnt: erst leeren"]
  E -->|ja| A
  C -.->|erneut teilen ohne Zusammenlegen| Y["Wird abgelehnt"]
```

Ein Regalboden mit trockener und feuchter Seite, ein Bodenplatz mit zwei
Stellplätzen oder ein Käfig mit Schalen:

1. **Lagerregeln → Reiter Verträglichkeit → Lagerplatz in Fächer teilen**
   (`location.subdivide`).
2. Gib den Lagerplatz ein (er muss leer sein) und die Fächer: Suffix, Maße,
   Höchstgewicht oder Höchststückzahl und welche Gruppen es aufnimmt oder
   ablehnt. Kurzform auf der Seite: `S:SECO, H:HUMEDO`.
3. Es entstehen `R-01-S` und `R-01-H`, die Zone, Ebene, Temperatur und
   Kennzeichen erben. Der übergeordnete Lagerplatz nimmt keinen Bestand mehr an
   („Der Lagerplatz R-01 ist in Fächer geteilt: Lagere in R-01-H, R-01-S ein“).

Zum Rückgängigmachen: `location.merge_compartments` (die Fächer müssen leer
sein). Ein Fach wird nicht weiter geteilt, und es wird nicht erneut geteilt,
ohne vorher zusammenzulegen.

### 2.8 Feste Plätze und Nachschub

```mermaid
flowchart LR
  A(["location.slot_set:<br/>Artikel, Minimum und Maximum"]) --> B{"Hast du Minimum und Maximum angegeben?"}
  B -->|ja| C["Legt auch die Nachschubregel an"]
  B -->|nein| D["Widmet nur den Lagerplatz"]
  C --> E(["Unter dem Minimum<br/>entsteht eine Nachschubaufgabe"])
```

**Lagerplätze → Lagerplatz öffnen → Feste Plätze** (`location.slot_set`): widmet
den Lagerplatz einem Artikel mit Minimum und Maximum. Gibst du beides an, wird
auch die Nachschubregel angelegt (`replenish.rule_set`, das zusätzlich die Menge
pro Karton annimmt). `location.slot_clear` entfernt sie.

### 2.9 Sperren

```mermaid
flowchart LR
  A(["location.lock:<br/>Richtung und Grund"]) --> B{"Richtung"}
  B -->|inbound| C["Nichts kommt hinein"]
  B -->|outbound| D["Nichts geht hinaus"]
  B -->|both| E["Weder hinein noch hinaus"]
  B -->|frozen| F["Niemand bewegt etwas"]
  C --> G["location.unlock mit Notiz"]
  D --> G
  E --> G
  F --> G
  G --> H(["Frei"])
```

![Sperren](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

**Lagerplätze → Reiter Sperren** (`location.lock` / `location.unlock`):

- Richtung: `inbound` (nichts kommt hinein), `outbound` (nichts geht hinaus), `both`, `frozen`
  (eingefroren: niemand bewegt etwas, wie bei einer Stichtagsinventur).
- Grund: `damaged`, `count`, `maintenance`, `quality`, `security`, `other`.
- Freigeben verlangt eine Notiz (mindestens 5 Buchstaben); gibst du den Grund
  an, werden nur die Sperren mit diesem Grund freigegeben.

### 2.10 Lagerplatztypen

`location_type.create` (zum Beispiel „Palettenregal“, „Boden“, „Kühlraum“). Damit
legst du Einstellungen pro Lagerplatztyp fest (Ebene `location_type` in Einstellungen).

### 2.11 Sicherheitsnormen pro Lagerplatz (hohe Regale, Gewicht und Maße)

Die Frage: Was verhindert in einem Lager mit riesigen Regalen, dass etwas sehr
Schweres oder sehr Hohes ganz oben landet? Kurze Antwort: Jede Bewegung
(direkte Annahme auf einen Lagerplatz, Einlagern, Umlagern, Nachschub, Import,
Korrektur) durchläuft dieselben Zielregeln, und die vorgeschlagene Einlagerung
nutzt genau diese Regeln. Es gibt zwei Arten von Normen:

- **Physische Grenzen**: werden nie überschritten und haben keine Ausnahme.
  Gewicht, Volumen und Stückzahl des Lagerplatzes; Last pro Traversenpaar
  (Ebene) und pro Feld oder Rahmen laut Typenschild des Herstellers; dass die
  Einheit in das Fach passt; und was der Stapler in dieser Höhe trägt.
- **Betriebsnormen**: Schweres nach unten (nach Höhe in cm oder nach Ebene),
  maximale Stapelhöhe und fehlende Daten im Modus Blockieren. Eine
  Schichtleitung kann eine Ausnahme mit Grund freigeben, für einige Stunden und
  eine Anzahl von Nutzungen; jede Nutzung steht im Audit-Log.

```mermaid
flowchart TD
  A(["Etwas soll auf einen Lagerplatz"]) --> B{"Passt die Kapazität: Gewicht, Volumen,<br/>Stück und Paletten des Lagerplatzes?"}
  B -->|nein| X["Wird abgelehnt: physische Grenze.<br/>Die Meldung nennt einen passenden Lagerplatz"]
  B -->|ja| C{"Passt die Regallast:<br/>Ebene, Feld und Rahmen laut Typenschild?"}
  C -->|nein| X
  C -->|ja| D{"Passt die Einheit, wenn man sie dreht,<br/>und trägt das Gerät diese Höhe?"}
  D -->|nein| X
  D -->|ja| E{"Gilt Schweres nach unten<br/>und maximale Stapelhöhe?"}
  E -->|nein| F{"Gibt es eine gültige, von einer<br/>Schichtleitung freigegebene Ausnahme?"}
  F -->|nein| Y["Wird abgelehnt, mit vorgeschlagenem Lagerplatz<br/>und wie man die Ausnahme beantragt"]
  F -->|ja| G["Ausnahme wird genutzt:<br/>eine Nutzung weniger, steht im Audit-Log"]
  E -->|ja| H{"Fehlen Daten für die Prüfung?<br/>Gewicht, Maße, Typenschild oder Ebene"}
  G --> H
  H -->|nein| OK(["Kommt hinein"])
  H -->|ja, Modus Warnen| W(["Kommt hinein, mit Warnung in der Antwort"])
  H -->|ja, Modus Blockieren| F
```

Was jede Norm prüft, woher sie die Angabe nimmt und ihr Werkswert:

| Norm (Code) | Art | Genutzte Angabe | Einstellung und Werkswert |
|---|---|---|---|
| Gewicht des Lagerplatzes (`capacity_weight`) | physisch | `maxWeightKg` des Lagerplatzes; `rack.create` berechnet es als Last der Ebene geteilt durch die Fächer | Immer aktiv |
| Last der Ebene (`rack_level_load`) | physisch | Last pro Traversenpaar: die dieser Ebene laut Typenschild (`levelLoadsKg`) oder die allgemeine (`levelLoadKg`) | Immer aktiv, wenn das Regal die Angabe hat |
| Last von Feld oder Rahmen (`rack_bay_load`) | physisch | Der kleinere Wert von `bayLoadKg` und `frameLoadKg` | Immer aktiv, wenn das Regal die Angabe hat |
| Dass es passt (`fit_dimensions`) | physisch | Lichte Höhe, Breite und Tiefe des Lagerplatzes gegen die einkommende Einheit (Stück, Karton oder Palette, mit der Palettenhöhe) | `location.fit_check` = ja; `location.fit_clearance_cm` = 0; `location.pallet_base_height_cm` = 15 |
| Gewicht nach Höhe des Geräts (`unit_weight_height`) | physisch | Gewicht dessen, was auf einmal angehoben wird (höchstens eine Palette), gegen das Tragfähigkeitsschild des Staplers | `location.max_unit_kg_by_height` = leer (prüft nicht) |
| Schweres nach Höhe (`heavy_height`) | Betrieb | Stück ab `location.heavy_item_kg` (23 kg); Unterkante des Lagerplatzes oder seiner Ebene im Regal | `location.heavy_max_floor_height_cm` = 0 (ohne Grenze) |
| Schweres nach Ebene (`heavy_level`) | Betrieb | Ebene des Lagerplatzes: `01` = 1, `A` = 1 | `location.heavy_max_level` = 0 (ohne Grenze) |
| Stapelhöhe (`load_height`) | Betrieb | Höhe der beladenen Palette einschließlich Leerpalette | `location.max_load_height_cm` = 0 (ohne Grenze) |
| Fehlende Daten (`safety_data_missing`) | Betrieb | Artikel ohne Gewicht oder Maße, Regal ohne Typenschild, Lagerplatz ohne Höhe und ohne Ebene | `location.safety_missing_data` = `warn` (warnt und lässt durch) |

Alle Einstellungen sind mehrstufig (Abschnitt 7): Organisation, Lager, Zone,
Lagerplatztyp und Lagerplatz; die für Schweres und Stapelhöhe auch nach Klasse,
Warengruppe und Artikel. Die des Regals (Typenschild) stehen im Regal selbst.

**Warum diese Werkswerte.** „Dass es passt“ ist ab Werk aktiv, weil es nur
prüft, wenn Lagerplatz und Artikel Maße haben: Fehlen sie, lehnt es nichts ab,
sondern warnt nur. „Fehlende Daten“ steht ab Werk auf Warnen, damit du siehst,
was fehlt, ohne den Betrieb am ersten Tag anzuhalten. Die Normen für Schweres,
Stapelhöhe und Gerät sind ab Werk aus, weil sie von deinem Regal, deinem
Stapler und deiner Arbeitsweise abhängen: Ebene 3 eines Fachbodenregals kann
auf 90 cm liegen, die eines Palettenregals auf 4 m. Ab Werk eingeschaltet
würden sie gültige Einlagerungen ablehnen.

**So aktivierst du eine vorsichtige Norm** (empfohlen zum Start):

1. Erfasse das Typenschild jedes Regals (siehe unten). Ohne es weiß das System
   nicht, was es trägt, und warnt dich bei jeder Bewegung.
2. Schweres von Hand: `location.heavy_max_level` = 2 oder
   `location.heavy_max_floor_height_cm` = 150 im Lager, mit
   `location.heavy_item_kg` = 23 (die Lastkonstante der Hebegleichung von
   NIOSH). Pass die Zahl an die echte Höhe deiner Ebenen an: Was von Hand
   gehoben wird, soll nicht über Schulterhöhe landen.
3. Stapler: Übernimm das Resttragfähigkeitsschild des Geräts, das in der Zone
   arbeitet, zum Beispiel für einen Schubmaststapler:

   ```json
   { "key": "location.max_unit_kg_by_height", "scopeKind": "zone", "scopeCode": "RACK", "warehouseCode": "CDMX1",
     "value": [ { "upToCm": 450, "maxKg": 1600 }, { "upToCm": 800, "maxKg": 1200 }, { "upToCm": 1050, "maxKg": 900 } ] }
   ```

   Oberhalb des letzten Abschnitts gilt der letzte. Lass Spielraum: Das System
   rechnet mit dem Gewicht des Produkts, nicht mit dem der Leerpalette.
4. Stapelhöhe: `location.max_load_height_cm` mit dem Wert deiner Palette und
   deines Transports (zum Beispiel 180).
5. Wenn alles Daten hat, stelle `location.safety_missing_data` in den Zonen mit
   hohen Regalen auf `block`.

**Die Demo hat sie eingeschaltet; ab Werk bleiben sie aus.** Eine neue
Installation startet mit ausgeschalteten Normen für Schweres, Stapelhöhe und
Gerät (Tabelle oben). Die Demo (`pnpm db:seed`) schaltet sie mit den Werten
dieser Liste ein, mit `setting.set` und `rack.create`, wie es eine
Administratorin tun würde:

| Was | Wert in der Demo | Wo |
|---|---|---|
| `location.heavy_item_kg` | 23 | Organisation `DEMO` |
| `location.heavy_max_level` | 2 (in den Regalen der Demo beginnt Ebene 2 bei 150 cm, die andere Art, es auszudrücken) | Organisation `DEMO` |
| `location.max_load_height_cm` | 180 | Organisation `DEMO` |
| `location.max_unit_kg_by_height` | das Schild des Schubmaststaplers aus Schritt 3: 1,600 kg bis 450 cm, 1,200 bis 800 und 900 bis 1,050 | Regalzonen: `STO` von `REF` und `SECO` von `ALI` |
| Typenschild jedes Regals (`rack.create`) | Feld von 270 x 110 cm und 450 cm Höhe, 3 Ebenen mit Unterkante bei 0, 150 und 300 cm; `levelLoadsKg` 2,000 / 2,000 / 1,500 und `frameLoadKg` 5,500 | die 10 Felder dieser Zonen |
| `location.safety_missing_data` | `warn` (der Werkswert) | |

Verwendet wird die Ebene und nicht die 150 cm, weil die Fachbodenregale der Demo
keine erfasste Höhe haben: Mit der Höhe würde jede Bewegung in ein
Fachbodenregal warnen, dass die Angabe fehlt. Alle Artikel der Demo haben
Gewicht und Maße pro Stück, und zwei sind absichtlich schwer: `ALI-AZUCAR-50K`
(Sack mit 50 kg) und `REF-TAMBOR-CAM` (Bremstrommel mit 45 kg). Der
Anfangsbestand legt sie auf Ebene 1 und 2 des Regals, weil auch die Erstbefüllung
die Normen durchläuft. Die Branchenszenarien (`pnpm seed:nicho`) schalten
dieselben drei Normen pro Lager ein, ohne Staplerschild, weil ihre
Fachbodenregale keine Höhe haben; dort hinterlässt die Bewegung auf eine hohe
Ebene bei einem Artikel, dessen öffentliches Datenblatt kein Gewicht nennt, die
Warnung über fehlende Daten. Die Skalierungsszenarien (`pnpm seed:escala`)
bleiben im Werkszustand: An ihnen wird die Leistung gemessen.

So sieht es aus. Ein Mitarbeiter will einen Sack auf Ebene 3 heben, und der
Handscanner lehnt ab und nennt den Lagerplatz, der passt, weiter unten; es ist
derselbe, den die vorgeschlagene Einlagerung liefern würde:

![Handscanner: Der 50-kg-Sack passt nicht auf Ebene 3, vorgeschlagen wird eine untere Ebene](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/normas-seguridad-rechazo.png?raw=true)

Der vollständige Text der Ablehnung lautet: „ALI-AZUCAR-50K ist schwer (50 kg
pro Stück), und S-01-03-01 ist Ebene 3; Schweres gehört auf Ebene 2 oder
darunter. Vorschlag: S-04-01-01 nimmt es an. Wenn es wirklich nötig ist, kann
eine Schichtleitung eine Ausnahme mit Grund freigeben (safety_exception.grant).“
Der vorgeschlagene Lagerplatz hängt davon ab, wo der Sack an dem Tag liegt; er
ist immer auf Ebene 2 oder darunter.

Dieselbe Prüfung, ohne etwas zu bewegen, unter Regeln › Sicherheit pro
Lagerplatz › „Passt es hier hinein?“:

![Regeln: Sicherheit pro Lagerplatz, passt es hier hinein?](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-seguridad-ubicacion.png?raw=true)

**Typenschild des Regalherstellers** (`rack.set_load_data`, auch in `rack.create`):

```json
{ "warehouseCode": "CDMX1", "aisleCode": "P", "code": "01",
  "levelLoadsKg": [2000, 2000, 1500, 1200], "bayLoadKg": 6000, "frameLoadKg": 5500,
  "manufacturer": "Marca del rack", "plateReference": "Folio de la placa" }
```

`levelLoadsKg` geht von unten nach oben; fehlt eine Ebene, gilt
`levelLoadKg`. Ein Rahmen trägt die Hälfte jedes Felds, das er berührt; deshalb
übersteigt ein Feld nie, was ein Rahmen trägt, und so wird kein Rahmen
überlastet. Lagerplätze des Regals ohne Höchstgewicht übernehmen die Last ihrer
Ebene geteilt durch ihre Fächer. Die Änderung steht mit dem vorherigen Wert im
Audit-Log.

**Dass die Einheit passt.** Geprüft wird die größte vollständige Einheit, die
in der Menge steckt: Eine Palette mit 400 Stück umlagern prüft die Palette; 40
Stück mit Kartons zu 20 prüfen den Karton; 5 Stück das Stück. Auf einem
Palettenplatz steht, was keine Palette ist, auf einer (ihre Höhe wird
addiert und, mit dem Muster TI × HI, die Lagen, die die Kartons belegen).
Gedreht wird auf der Grundfläche immer; gekippt nur, wenn der Artikel es
erlaubt (`item.this_side_up` für das Stück, „diese Seite oben“ für den Karton;
eine Palette wird nie gekippt). Ist ein Maß falsch, verlangt die Meldung eine
Korrektur der Stammdaten: Für etwas, das physisch nicht passt, gibt es keine
Ausnahme.

**Ausnahmen** (Schichtleitung; Berechtigung `safety_exception.*`):

```json
{ "warehouseCode": "CDMX1", "locationCode": "P-01-03-02", "rule": "heavy_level", "sku": "MANCUERNA-25",
  "reason": "Se sube con montacargas y canastilla certificada", "hours": 8, "maxUses": 1 }
```

- `rule` akzeptiert nur `heavy_height`, `heavy_level`, `load_height` und
  `safety_data_missing`. Wer eine für eine physische Grenze beantragt, bekommt
  „das ist eine physische Grenze: wird nie überschritten und hat keine Ausnahme“.
- Ohne `sku` gilt sie für jeden Artikel auf diesem Lagerplatz.
- Der Grund ist Pflicht (10 Buchstaben oder mehr); sie läuft nach den
  angegebenen Stunden ab (standardmäßig 8, höchstens 72) oder wenn ihre
  Nutzungen aufgebraucht sind.
- `view.safety_exceptions` zeigt, wer sie gegeben hat, warum, wie oft sie
  genutzt wurde und ob sie noch gilt; `safety_exception.revoke` zieht sie mit
  Grund zurück.
- Die vorgeschlagene Einlagerung nutzt nie Ausnahmen: Sie schlägt nur vor, was
  ohne sie durchgeht.

**„Warum passt es hier nicht hinein?“** `view.location_safety` prüft, ohne
etwas zu bewegen, eine Menge eines Artikels gegen einen Lagerplatz: welche
Einheit hineinkommt und ihre Maße, Höhe und Ebene des Lagerplatzes, die Regel,
die ablehnt, ob sie eine Ausnahme zulässt, und die Warnungen über fehlende Daten.

Zählungen und Fehlerkorrekturen erfassen, was schon da ist: Diese Normen halten
sie nicht auf, sie hinterlassen nur die Warnung, damit umgelagert wird.

---

## 3. Artikel

### 3.1 Klasse, Warengruppe und Gruppe: was ist was

In der Lagerhalle sagt niemand „diese SKU darf nicht zu jener“; man sagt
„Feuchtes kommt nicht zu Trockenem“. Deshalb wird ein Artikel auf drei Arten
eingeordnet:

| | Was es ist | Beispiel | Befehl |
|---|---|---|---|
| **Klasse** | Sicht des Betriebs; freie Hierarchie. Legt Verhalten fest (FEFO, Quarantäne, Temperatur). | Arzneimittel > Kühlkette | `item_class.create` (mit `parentCode`) |
| **Warengruppe** | Sicht von Einkauf und Verkauf: Abteilung > Warengruppe > Untergruppe. | Lebensmittel > Getreide > Reis | `item_family.create`, `item.family_assign` |
| **Lagergruppe** | Kennzeichen für Pflege oder Risiko; ein Artikel kann mehrere haben. Die Trennungsregeln werden zwischen Gruppen formuliert. | Trocken, Feucht, Chemisch, Allergen: Erdnuss | `storage_group.create`, `storage_group.assign` |

Ein Artikel erbt die Einstellungen seiner Klasse und seiner Warengruppe und die
Gruppen seiner Klasse und seiner Warengruppe. Eine geerbte Gruppe lässt sich
**entfernen** (`storage_group.assign` mit `mode: "exclude"`): Die Tomate gehört
zu Lebensmitteln, die „Trocken“ sind, aber die Tomate ist „Feucht“.

![Lagerregeln: Warengruppen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

**Schritt für Schritt (Seite Lagerregeln):**
1. Reiter **Warengruppen** → **Neu**: Stufe (Abteilung, Warengruppe oder
   Untergruppe), Code, Name und übergeordnetes Element der direkt höheren
   Stufe. Eine Untergruppe, die direkt an einer Abteilung hängt, wird abgelehnt.
2. **Artikel zuweisen**: Liste der SKUs und die Warengruppe.
3. Reiter **Gruppen** → **Neue Gruppe**: Code, Name, Kategorie
   (`temperature`, `moisture`, `food_safety`, `allergen`, `chemical`,
   `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`,
   `other`) und bevorzugte Zonen für die Einlagerung.
4. **Gruppe zuweisen oder entfernen** für einen Artikel, eine Klasse oder eine Warengruppe.
5. Reiter **Pro Artikel**: Gib eine SKU ein, und die Seite zeigt, welche Gruppen
   er hat, woher er sie erbt und seine Einlagerungsvorlieben („Warum kommt
   dieser Artikel dorthin?“).

### 3.2 Einen Artikel anlegen

```mermaid
flowchart TD
  A(["item.create oder Migration, Schritt 40"]) --> B["SKU, Beschreibung, Mandant und Klasse"]
  B --> C["Basiseinheit, Kontrollen:<br/>Charge, MHD, Seriennummer"]
  C --> D["Maße, Gewicht, Temperatur,<br/>Gefahrgut, kontrollpflichtig"]
  D --> E["Verpackungseinheiten und Barcodes"]
  E --> F["Probelauf"]
  F --> G{"Gültig?"}
  G -->|MHD ohne Charge, variables Gewicht<br/>ohne Nenngewicht, fehlendes<br/>Pflichtfeld| H["Wird mit Grund abgelehnt"]
  H --> B
  G -->|ja| I(["Ausführen: Artikel angelegt"])
```

**Befehle → `item.create`** (oder per Datei unter Migration, Schritt 40):

| Feld | Wofür |
|---|---|
| `sku`, `description` | Identität |
| `ownerCode` | Mandant (in einem 3PL der Kunde); ohne Angabe der Standardmandant |
| `itemClassCode` | Klasse |
| `baseUom` | Einheit, in der gezählt wird (`PZA`, `KG` …) |
| `lotControlled`, `expiryControlled`, `serialControlled` | Kontrollen; MHD verlangt eine Charge |
| `weightKg`, `lengthCm`, `widthCm`, `heightCm` | Maße der Basiseinheit |
| `temperatureClass` | `ambient`, `refrigerated`, `frozen` |
| `hazardClass` | UN-Klasse („3“, „5.1“, „8“) |
| `controlled` | Kontrollpflichtig (Psychopharmaka, hochwertige Ware im Käfig) |
| `catchWeight` | Variables Gewicht (braucht ein Nenngewicht in `weightKg`) |
| `barcodes` | Codes des Stücks; per Datei mit `\|` getrennt |
| `uoms` | Verpackungseinheiten (Abschnitt 3.3) |
| `attributes` | Freie Angaben (`{"talla": "27", "temporada": "Permanente"}`) |
| `customFields` | Geprüfte eigene Felder (Abschnitt 10) |

Spätere Änderungen: `item.update`. Archivieren (ohne Bestand): `item.archive`.

### 3.3 Verpackungseinheiten: Stück, Inner, Karton und Palette mit TI × HI

```mermaid
flowchart LR
  A(["Stück"]) --> B["Inner: N Stück"]
  B --> C["Karton: N Inner"]
  C --> D["Palette: TI Kartons pro Lage<br/>× HI Lagen"]
  D --> E{"Passen TI × HI, Höhe und Gewicht<br/>zur Palette?"}
  E -->|nein| F["Wird beim Aufbau abgelehnt oder gewarnt"]
  E -->|ja| G(["Bereit zum Annehmen und Aufbauen"])
```

**Befehle → `item.uom_set`** (oder beim Anlegen in `uoms`). Jede Stufe hat
einen Faktor (enthaltene Stück), Maße, Bruttogewicht und einen eigenen Barcode
(die GTIN-14 des Kartons ist nicht die EAN des Stücks).

- **Karton**: `stackLimit` (wie viele Kartons er obendrauf trägt; 0 = nicht
  stapeln) und `thisSideUp` („diese Seite oben“).
- **Palette**: `ti` (Kartons pro Lage) und `hi` (Lagen). Das System verlangt
  TI × HI × Stück pro Karton = Faktor der Palette, und wenn es nicht aufgeht,
  rechnet es vor: „10 Kartons pro Lage × 4 Lagen × 8 Stück = 320, nicht 328“.
- Die Faktoren steigen, und jede Stufe ist ein genaues Vielfaches der vorigen.

Echtes Beispiel (Van Camp's Pork and Beans 8 oz, Herstellerdatenblatt in
`docs/procesos/contenedores.md`): Karton mit 24 Dosen, 40.96 × 27.78 × 7.94 cm
und 6.739 kg; Palette mit 9 × 15 Kartons = 3,240 Dosen.

```json
{ "sku": "VC-PB-8", "uom": "CJA", "factor": 24, "level": "case",
  "lengthCm": 40.96, "widthCm": 27.78, "heightCm": 7.94, "weightKg": 6.739 }
{ "sku": "VC-PB-8", "uom": "TAR", "factor": 3240, "level": "pallet", "ti": 9, "hi": 15 }
```

Das Scannen des Kartoncodes rechnet in Stück um, bei Wareneingang,
Kommissionierung, Zählung, Korrekturen, Status- und Mandantenwechsel. Die
Ansicht `view.item_packaging` zeigt die Hierarchie; **Ladeeinheiten → Palette
aufbauen: Muster TI × HI** berechnet das Muster gegen Höchsthöhe und Höchstgewicht.

### 3.4 Barcodes

`item.barcode_add`: fügt einen Code hinzu, der an eine Einheit gebunden ist
(Stück, Karton, Palette). Ein Code kann nicht zu zwei Artikeln gehören. Wenn
der Scan nicht klappt, entscheidet die Einstellung `inbound.allow_keyed_entry`,
ob man ihn eintippen darf (standardmäßig ja; schalte es für kontrollpflichtige
Artikel pro Klasse aus).

### 3.5 Charge, Seriennummer und MHD

- **Charge**: wird beim Wareneingang erfasst; die Einstellungen zur
  Verbrauchsfolge entscheiden, welche herausgeht.
- **MHD**: verlangt eine Charge. Mindestrestlaufzeit für die Annahme
  (`inbound.min_shelf_life_days`) und für die Kommissionierung
  (`outbound.min_remaining_shelf_life_days`), und was zu tun ist, wenn sie zu
  kurz ankommt (`inbound.short_shelf_life_action`).
- **Seriennummer**: ein Stück pro Seriennummer; der Kern lehnt doppelte oder
  fehlende Seriennummern ab. Bei Retouren entscheidet
  `returns.unknown_serial_action`, was mit einer Seriennummer geschieht, die
  nicht aus diesem Lager kam.
- Ein falsch erfasstes MHD korrigieren: `inventory.lot_update` (Vorher und
  Nachher stehen im Audit-Log).

### 3.6 Variables Gewicht

Hähnchen, Käse oder Fleisch nach Kilo: `catchWeight: true` mit Nenngewicht. Beim
Kommissionieren wird das tatsächliche Gewicht erfasst (`item.catch_weight_capture`:
standardmäßig `required`) und mit der Toleranz `item.catch_weight_tolerance_pct`
(10%) verglichen. Eine andere Möglichkeit, die des Kühlketten-Szenarios:
Basiseinheit `KG` und Mengen mit Dezimalstellen.

### 3.7 Gefahrgut

1. Trage die UN-Klasse im Artikel ein (`hazardClass`).
2. Kennzeichne die zugelassenen Lagerplätze (`hazmatApproved`).
3. Schalte `location.hazmat_requires_approved_location` (standardmäßig aus)
   für Lager, Zone, Klasse oder Artikel ein.
4. Lege die Unverträglichkeiten zwischen Klassen mit
   `hazard.incompatibility_set` fest (`separation`: `location` oder `zone`).
   Beim Speichern warnt es vor dem, was schon zusammensteht und dagegen verstößt.

Meldung des Kerns (Autoteile-Szenario): „REF-LTH-24F-710 ist Gefahrgut
(Klasse 8), und der Lagerplatz A-01-01-01 ist nicht als zugelassen gekennzeichnet“.

### 3.8 Temperatur

Artikel und Lagerplatz haben eine Temperaturklasse; mit
`location.enforce_temperature_class` (eingeschaltet) kommt Tiefkühlware nicht
auf einen gekühlten Lagerplatz. Beim Wareneingang: `inbound.require_temperature`,
`inbound.temperature_range_c` (`{"min": 2, "max": 8}`) und
`inbound.temperature_out_of_range_action` (`reject` oder `quarantine`).

### 3.9 Kontrollpflichtige Artikel

Ein Artikel mit `controlled: true` wird nur auf Lagerplätzen `controlled`
gelagert (auch seine Quarantäne). Kombiniere das mit den eigenen Regeln für
doppelten Scan und „nur eine Rolle“ (Abschnitt [9.8](#98-mitgelieferte-vorlagen)).

### 3.10 Physische Handhabung und Behälter

- `item.handling_set`: zerbrechlich (kommt nach oben, nie unter etwas Schweres)
  und „im eigenen Karton versenden“.
- Behälterkatalog (`carton.type_set`): Kartons, Kisten, Gitterboxen, Paletten
  und Container mit Innenmaßen, Tara, Höchstgewicht, maximaler Ladehöhe, wie
  weit etwas überstehen darf und woher die Maße stammen (`standard`).
  `nestRank` entscheidet, was in was kommt.
- Echte Paletten aus dem Katalog: GMA 48 × 40 in (1219 × 1016 mm),
  Europalette 1200 × 800 mm (EN 13698-1) und ISO 1200 × 1000 mm (`pnpm seed:productos`).
- Einstellungen für LPN und Palette: `lpn.allow_mixed_items`, `lpn.allow_mixed_lots`,
  `lpn.allow_mixed_owners`, `lpn.label_format` (`free` oder SSCC) mit
  `lpn.sscc_company_prefix` und `lpn.sscc_extension_digit`,
  `pallet.max_height_cm`, `pallet.max_weight_kg`, `pallet.limit_check`
  (blockieren oder warnen), `pallet.mix_scope`, `pallet.heavy_bottom`,
  `pallet.layer_fill_pct`, `pack.box_capacity_check`,
  `outbound.carton_fill_pct`.

Die LPN (Palette oder Karton mit Etikett) kann weitere LPNs enthalten: eine
Palette mit ihren Kartons (Sub-LPN), jeder mit seinen Details nach Artikel und
Charge. Das läuft unter **Ladeeinheiten** und ist in
`docs/procesos/contenedores.md` erklärt.

---

## 4. Mandanten und Partner

### 4.1 Bestandsmandanten (3PL und Mieter)

```mermaid
flowchart LR
  A(["owner.create"]) --> B["Benutzer mit Reichweite auf diesen Mandanten"]
  B --> C(["Jeder sieht nur das Eigene:<br/>Trennung in der Datenbank"])
  A -.->|Mandant wechseln oder archivieren| D["Verlangt immer eine Freigabe"]
```

Ein **Mandant** ist, wem der Bestand gehört: das eigene Unternehmen, jeder Kunde
eines Logistikdienstleisters (3PL) oder jedes Geschäft in einem Einkaufszentrum,
das sich Rampe und Lager teilt.

1. **Befehle → `owner.create`**: Code und Name.
2. Lege die Artikel mit ihrem `ownerCode` an. Jeder Artikel gehört genau einem
   Mandanten, deshalb ist die Ebene „Artikel“ der Einstellungen bereits
   „Artikel-Mandant“.
3. Damit ein Geschäft im Einkaufszentrum nur in seinen Käfigen lagert:
   Einstellung `inventory.location_owner_codes` am Lagerplatz oder an der Zone,
   mit der Liste der erlaubten Mandanten.
4. Lagerplätze mischen Mandanten nur mit `allowMixedOwners`; LPNs nur mit
   `lpn.allow_mixed_owners`.
5. Bestand von einem Mandanten auf einen anderen übertragen, ohne ihn zu
   bewegen: `inventory.owner_change` (immer mit Freigabe).
6. Einen Mandanten archivieren (ohne Bestand): `owner.archive`, immer mit
   Freigabe.

### 4.2 Partner: Lieferanten, Kunden und Spediteure

`partner.create` mit `kind` `supplier`, `customer` oder `carrier`. Was jeder
Kunde verlangt, wird separat konfiguriert:

| Anforderung | Befehl |
|---|---|
| Eigene Verbrauchsfolge, Mindesttage Restlaufzeit und Mindestprozentsatz der verbleibenden Laufzeit (zum Beispiel 75 = muss mit 3/4 seiner Laufzeit ankommen) | `customer.rotation_set` |
| Akzeptierter Prozentsatz an Überlieferung, Entscheidung bei Fehlmenge (`ship_partial`, `backorder`, `cancel_line`) und ob Ersatzartikel akzeptiert werden | `order.customer_policy_set` |
| Erlaubte Ersatzartikel für einen Artikel (für alle oder einen Kunden) | `order.substitute_set` |
| Palettentyp, Höchsthöhe und Höchstgewicht und ob Mischpaletten akzeptiert werden (auch pro Spediteur) | `pallet.rule_set` |

Echtes Beispiel einer Palettenregel eines Herstellers an seine Lieferanten:
GMA 48 × 40 oder 1200 × 1000, Ladung unter 48 in ohne Palette, unter 1,000 lb
(455 kg), ohne Überstand und Schweres unten. So wird sie geladen:

```json
{ "partnerKind": "customer", "partnerCode": "CLI-48IN", "palletTypeCode": "GMA-48X40",
  "maxHeightCm": 135.9, "maxWeightKg": 455, "allowMixedItems": true }
```

---

## 5. Benutzer, Rollen und Berechtigungen

![Rollen und Berechtigungen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/roles.png?raw=true)

### 5.1 Rollen

```mermaid
flowchart TD
  A(["Rollen und Berechtigungen"]) --> B{"Neu oder Kopie?"}
  B -->|Neue Rolle| C["Berechtigungen pro Prozess markieren"]
  B -->|Kopieren als…| C
  C --> D["Rolle speichern"]
  D --> E{"Schutzregeln?"}
  E -->|ändert die Rolle admin oder nutzt * ohne admin zu sein| X1["Wird abgelehnt"]
  E -->|ließe keinen aktiven Administrator übrig| X2["Wird abgelehnt"]
  E -->|in Ordnung| F(["Rolle gespeichert"])
  F -.->|archivieren mit Benutzern| X3["Wird abgelehnt: entferne die Benutzer"]
```

Basisrollen: `admin` (alles), `supervisor`, `operator`, `yard` (Pforte und
Rangierfahrer), `auditor` (sieht alles, ändert nichts) und `integration`
(externe Systeme).

**Administration → Rollen und Berechtigungen:**
1. **Neue Rolle** oder **Kopieren als…** auf Basis einer bestehenden
   („Schichtleitung Nachtschicht“ auf Basis von „Schichtleitung“).
2. Markiere Berechtigungen, gruppiert nach Prozess (Wareneingang, Bestand,
   Warenausgang, Hof, Retouren …). „Ganzer Prozess“ speichert den Platzhalter
   (`pick.*`) und schließt ein, was später dazukommt.
3. **Rolle speichern** (`role.upsert`). Die Seite listet, wer welche Rolle hat.

Schutzregeln: Die Organisation kann nicht ohne aktiven Administrator bleiben,
eine Rolle mit Benutzern wird nicht archiviert (`role.archive`), und nur ein
Administrator ändert die Rolle `admin` oder legt Rollen mit `*` an. Der
Berechtigungskatalog kommt aus `view.permission_catalog`.

### 5.2 Benutzer

```mermaid
flowchart LR
  A(["user.create: Benutzer, Name,<br/>vorläufiges Passwort, Rollen"]) --> B["Reichweite: 5.3"]
  B --> C["Erste Anmeldung: Passwort ändern"]
  C --> D{"Verlangt die Rolle einen zweiten Faktor?"}
  D -->|ja| E["Wird im Profil aktiviert"]
  D -->|nein| F(["Arbeitet"])
  E --> F
  F -.->|Passwort vergessen| G["user.reset_password"]
  F -.->|aus Sicherheitsgründen eingefroren| H["user.unfreeze"]
  F -.->|verlässt das Unternehmen| I["user.archive"]
```

`user.create`: Benutzername (Kleinbuchstaben, Ziffern, Punkt, Bindestrich, @),
Name, Passwort mit mindestens 10 Zeichen, Rollen und Reichweite. Standardmäßig
ist das Passwort vorläufig und muss bei der Anmeldung geändert werden. Weitere
Befehle: `user.set_roles`, `user.reset_password`, `user.archive`, `user.unfreeze`.

### 5.3 Reichweite pro Lager und pro Mandant

```mermaid
flowchart LR
  A(["user.set_scope"]) --> B{"Alle Lager?"}
  B -->|nein| C["Liste der Lager"]
  B -->|ja| D
  C --> D{"Alle Mandanten?"}
  D -->|nein| E["Liste der Mandanten"]
  D -->|ja| F
  E --> F(["Sieht und bearbeitet nur seine Reichweite:<br/>Bestand, Aufträge, Berichte, Abrechnung"])
```

Beim Anlegen oder mit `user.set_scope`:
- `warehouseCodes` + `allWarehouses`: welche Lager jemand sieht und bearbeitet.
- `ownerCodes` + `allOwners`: welche Mandanten (3PL-Kunden) jemand sieht und bearbeitet.

Ein Benutzer mit eingeschränkter Reichweite sieht weder Bestand noch Aufträge,
Berichte oder Abrechnung anderer Mandanten und legt eigene Regeln nur für sein
Lager oder seinen Mandanten an.

```json
{ "username": "ana.cliente1", "warehouseCodes": ["3PL"], "ownerCodes": ["CLIENTE1"], "allOwners": false }
```

### 5.4 Zweiter Faktor (MFA)

```mermaid
flowchart TD
  A(["Anmelden"]) --> B{"Rolle in security.mfa_required_roles?"}
  B -->|ja und ohne MFA| C["Profil: vor dem Weitermachen aktivieren"]
  B -->|nein| D(["Arbeitet"])
  C --> D
  A -.->|5 Fehlversuche| E["15 Minuten gesperrt<br/>und Warnung unter Sicherheit"]
  D -.->|zweiten Faktor ändern| F["Verlangt den aktuellen Code"]
  D -.->|etwas Destruktives freigeben| G{"Mit MFA angemeldet?"}
  G -->|nein| H["Kann nicht freigeben"]
  G -->|ja| I(["Gibt frei"])
```

- Pflicht für die Rollen in `security.mfa_required_roles` (standardmäßig
  `["admin", "*"]`; `"*"` ist jede Rolle mit allen Berechtigungen, auch wenn du
  sie anders benannt hast). Empfehlung: Füge `supervisor` hinzu.
- Um einen funktionierenden zweiten Faktor zu ändern, muss der aktuelle Code
  eingegeben werden: Eine gestohlene Sitzung kann ihn nicht ersetzen.
- Alle aktivieren ihn selbst unter **Profil** (`me.mfa_begin` und `me.mfa_confirm`).
  Ein Code wird nicht zweimal akzeptiert.
- Fünf Fehlversuche sperren den Benutzer für 15 Minuten und lösen eine Warnung aus.

### 5.4.1 Warnungen bei ungewöhnlicher Aktivität

```mermaid
flowchart LR
  A(["Jede Minute"]) --> B["Zählt die letzten 15 Min.:<br/>Korrekturen, Archivierungen, Berechtigungen,<br/>Exporte, fehlgeschlagene Anmeldungen"]
  B --> C{"Wird der Schwellenwert überschritten?"}
  C -->|nein| A
  C -->|ja| D["Warnung unter Sicherheit und<br/>Ereignis security.anomaly"]
  D --> E["Webhook an E-Mail oder Chat<br/>außerhalb des Servers"]
  D --> F(["Prüfen und mit Notiz erledigen"])
```

Jede Minute zählt das System, wie viele Korrekturen, Archivierungen,
Berechtigungsänderungen, Berichtsexporte und fehlgeschlagene Anmeldeversuche es
in den letzten 15 Minuten in der Organisation gab. Überschreitet etwas seinen
Schwellenwert, erscheint unter **Sicherheit** eine Warnung, die sagt, wie viele
es waren und wer die meisten verursacht hat, und das Ereignis
`security.anomaly` geht an die abonnierten Webhooks (am besten an eine E-Mail
oder einen Chat außerhalb des Servers). Pass die Schwellenwerte an deinen
Betrieb an: Ein Jahresinventurabschluss erzeugt viele legitime Korrekturen;
erhöhe den Wert an diesem Tag oder erledige die Warnung mit einer Notiz. Die
Abfrage `view.security_activity` zeigt die aktuellen Zählungen gegenüber ihren
Schwellenwerten.

**Sitzungsdauer.** `security.session_hours` (1 bis 24 Stunden, standardmäßig 12)
legt fest, wie lange eine Sitzung ab Anmeldung oder Verlängerung dauert, und
`security.session_warning_minutes` (standardmäßig 5), wie viele Minuten vorher
der Hinweis mit „Angemeldet bleiben“ erscheint. Jede Person kann unter Mein
Profil → Barrierefreiheit einen früheren Hinweis einstellen. Keine Sitzung
dauert länger als 7 Tage, auch wenn sie verlängert wird. Details im
[Handbuch zur Barrierefreiheit](../accesibilidad.md).

### 5.5 API-Schlüssel

```mermaid
flowchart LR
  A(["apikey.create: minimale Berechtigungen,<br/>Lager und Ablaufdatum"]) --> B["Wird nur ein einziges Mal angezeigt"]
  B --> C(["Das externe System nutzt ihn"])
  C -.->|geplanter Wechsel| D["apikey.rotate: der alte<br/>gilt noch einige Stunden"]
  D --> C
  C -.->|durchgesickert| E(["apikey.revoke: sofort gesperrt"])
```

Für externe Systeme: `apikey.create` mit minimalen Berechtigungen (akzeptiert
kein `*` für Nicht-Administratoren), optionalem Lager und Ablaufdatum
(standardmäßig 365 Tage). Der Schlüssel wird **nur ein einziges Mal**
angezeigt. `apikey.rotate` erzeugt einen neuen und lässt den alten noch einige
Stunden gelten; `apikey.revoke` sperrt ihn sofort.

### 5.6 Tabellenansichten pro Rolle

```mermaid
flowchart LR
  A(["Tabelle einrichten"]) --> B["Speichern als … → Für: die ganze Rolle"]
  B --> C{"Hast du view_pref.role_default?"}
  C -->|nein| X["Wird abgelehnt: Berechtigung anfordern"]
  C -->|ja| D["Markieren: als Startansicht<br/>der Rolle festlegen"]
  D --> E(["Öffnet sich für die ganze Rolle;<br/>jede Person kann ihre eigene haben"])
```

Jede Person kann Ansichten der Tabellen in der App speichern (sichtbare Spalten
und ihre Reihenfolge, Filter, Suche und Sortierung; siehe Benutzerhandbuch,
Abschnitt 4.1). Die Administration kann außerdem Ansichten **für eine Rolle**
vorbereiten und eine als die markieren, die sich beim Öffnen zeigt:

1. Öffne die Tabelle (zum Beispiel **Aufträge**) und richte sie ein: **Spalten**,
   **Filter**, Klick auf die Überschrift zum Sortieren.
2. **Speichern als …** → Name → **Für: Die ganze Rolle …** → markiere *Für die
   Rolle als Startansicht festlegen* → **Ansicht speichern**.
3. Alle Personen mit dieser Rolle sehen sie unter **Ansicht → Von der Rolle**,
   und sie öffnet sich beim Aufrufen. Jede Person kann sie **für sich**
   überschreiben (indem sie eine eigene als Start speichert); die der Rolle
   ändert sich nicht.

Reihenfolge beim Öffnen einer Tabelle: die Startansicht der Person → die
Startansicht einer ihrer Rollen (die erste nach Code) → die Tabelle im Standard.

| Befehl / Abfrage | Wofür | Berechtigung |
|---|---|---|
| `view_pref.save` | Speichert oder ändert eine Ansicht. Mit `roleCode` gehört sie der Rolle; mit `isDefault` ist sie die Startansicht. | `me.view_pref` (alle Rollen mit `me.*`); für `roleCode` zusätzlich `view_pref.role_default` |
| `view_pref.archive` | Archiviert eine Ansicht (wird nicht gelöscht). Die der Rolle archiviert nur, wer `view_pref.role_default` hat. | `me.view_pref` |
| `view.view_prefs` | Die Ansichten der Person und ihrer Rollen und welche sich pro Tabelle öffnet. | `me.view` |

Die Berechtigung `view_pref.role_default` hat `admin` (über `*`). Damit eine
Schichtleitung Ansichten für ihr Team vorbereiten kann, füge sie ihrer Rolle
unter **Rollen und Berechtigungen** hinzu. Jedes Speichern und Archivieren steht
im Audit-Log; jede Tabelle erlaubt bis zu 30 Ansichten pro Person oder Rolle.

```json
{ "viewKey": "pedidos", "name": "Urgentes del día", "roleCode": "supervisor", "isDefault": true,
  "config": { "order": ["order_number", "status", "lines"], "hidden": ["created_at"],
              "filters": { "status": "released" }, "search": "", "sort": { "col": "priority", "dir": 1 } } }
```

### 5.7 Sprache der Plattform und jeder Person

```mermaid
flowchart TD
  A(["In welcher Sprache erscheint der Bildschirm?"]) --> B{"Hat die Person eine<br/>Sprache im Konto?"}
  B -->|ja| Z(["Die gilt"])
  B -->|nein| C{"Hat die Organisation die<br/>Einstellung ui.language?"}
  C -->|ja| Z
  C -->|nein| D{"Gibt die Installation<br/>eine Sprache vor?"}
  D -->|ja| Z
  D -->|nein| E(["Spanisch aus Mexiko"])
  B -.->|von der Administration gesperrt| X["Die Person kann sie nicht ändern"]
```

Die App gibt es in sechs Sprachen mit neun Varianten: `es-MX` (Spanisch aus
Mexiko), `es-419` (Spanisch aus Lateinamerika), `en`, `en-GB`, `zh-CN`, `ja`,
`pt-BR`, `pt-PT` und `de`. Es gilt die genaueste Sprache, in dieser Reihenfolge:

1. **Die der Person.** Sie wählt sie auf dem Anmeldebildschirm, in der Auswahl ganz
   unten im Menü oder unter **Mein Profil → Sprache**; am Handscanner über SSH mit F7
   (oder Strg-G). Die Sprache wird in ihrem Konto gespeichert und begleitet sie auf
   jedes Gerät: einen anderen Browser, ein anderes Handy oder einen geteilten
   Handscanner. Der übernimmt bei der Anmeldung die Sprache der Person, die sich
   anmeldet, und nicht die der Person davor. Was sie vor der Anmeldung auf dem
   Anmeldebildschirm gewählt hat, wird bei der Anmeldung in ihrem Konto gespeichert.
2. **Die der Plattform**, die die Administration für alle festlegt, die noch keine
   Sprache gewählt haben.
3. **Die der Installation**: `VITE_IDIOMA` beim Bauen der Web-App,
   `TERMINAL_IDIOMA` an Handscannern über SSH und `IDIOMA_POR_DEFECTO` auf dem
   Server.
4. **Spanisch aus Mexiko**, wenn nichts davon gesetzt ist.

Vor der Anmeldung gibt es noch kein Konto: Dann zählt, was auf diesem Gerät gewählt
wurde, und danach die Sprache der Installation. Die App errät die Sprache nicht
anhand des Browsers.

**Sprache der Plattform.** Unter **Administration → Einstellungen** steht der Block
**Sprache** ganz oben auf der Seite. Wähle die Standardsprache: Sie wird als
Einstellung `ui.language` auf Ebene der Organisation gespeichert (dieselbe, die du
auch mit `setting.set` setzen kannst). Um zur Sprache der Installation
zurückzukehren, entferne sie mit `setting.clear`. Du brauchst die Berechtigung
`setting.set`. Sie gilt nur für Personen, die keine Sprache gewählt haben.

**Sprache einer Person.** Im selben Block unter **Sprache einer Person**:

1. Wähle die Person und die Sprache. **Der Plattform folgen** entfernt die Sprache,
   die für sie festgelegt war.
2. Wenn sie die Sprache nicht ändern soll, setze den Haken bei **Ändern nicht
   erlauben**. Die Person sieht dann die Sprachauswahl deaktiviert, mit dem Hinweis,
   dass die Administration ihre Sprache festgelegt hat, und der Handscanner weist sie
   darauf hin, wenn sie F7 drückt.
3. Speichere. Ohne Sperre kann die Person ihre Sprache später ändern.

Dasselbe per Befehl, mit `user.set_language` (`null` in `idioma` = der Plattform
folgen):

```json
{ "username": "ana.cliente1", "idioma": "en", "bloquear": true }
```

| Befehl | Wofür | Berechtigung |
|---|---|---|
| `me.set_language` | Die Person speichert ihre Sprache in ihrem Konto. Wird abgelehnt, wenn die Administration sie gesperrt hat. | `me.set_language` (in `me.*` enthalten) |
| `user.set_language` | Legt die Sprache einer Person fest und sperrt sie auf Wunsch. | `user.set_language`: Die Werksrolle `admin` hat sie, `supervisor` nicht |
| `setting.set` und `setting.clear` mit `ui.language` | Setzt oder entfernt die Standardsprache der Plattform. | `setting.set` |

Damit eine Schichtleitung die Sprache ihres Teams festlegen kann, füge
`user.set_language` ihrer Rolle unter **Rollen und Berechtigungen** hinzu. Jede
Sprachänderung landet im Audit-Log. Was gespeichert wird (Audit-Log, Ereignisse),
bleibt auf Spanisch, und der feste Text auf ZPL-Etiketten erscheint in der Sprache
der Installation, nicht in der der Person.

---

## 6. Freigaben und Vier-Augen-Prinzip

```mermaid
flowchart TD
  A(["Befehl, der eine Freigabe verlangt"]) --> B["Anfrage unter Freigaben;<br/>wird noch nicht ausgeführt"]
  B --> C{"Wer entscheidet?"}
  C -->|wer sie gestellt hat| X1["Nicht erlaubt"]
  C -->|eine andere Person mit Berechtigung| D{"Ist es destruktiv oder Stufe 2?"}
  D -->|ja, ohne MFA oder ohne<br/>approval.high_value| X2["Kann nicht freigeben"]
  D -->|nein, oder erfüllt| E{"Entscheidung"}
  E -->|Freigeben| F(["Wird genau wie beantragt ausgeführt"])
  E -->|Ablehnen mit Grund| G(["Nichts passiert; steht im Audit-Log"])
```

![Freigaben](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true)

Große oder heikle Aktionen werden nicht beim Anfordern ausgeführt: Sie erzeugen
eine Anfrage unter **Betrieb → Freigaben**. Wenn eine andere Person sie freigibt
(`approval.decide`), wird der Befehl in diesem Moment ausgeführt, genau wie
beantragt. **Niemand gibt seine eigene Anfrage frei.**

| Was eine Freigabe verlangt | Wann | Einstellbar mit |
|---|---|---|
| Bestandskorrektur | Über dem Schwellenwert in Stück oder Wert | `inventory.adjust_approval_threshold_units` (50), `..._value` (10,000) |
| Große Korrektur (Stufe 2) | Über dem zweiten Schwellenwert: freigeben muss jemand mit `approval.high_value` | `inventory.high_approval_threshold_units` (500), `..._value` (100,000) |
| Korrektur eines Erfassungsfehlers | Außerhalb des Zeitfensters | `inventory.correction_window_hours` (12) |
| Zähldifferenzen | Nach Menge oder Wert | dieselben Schwellenwerte |
| Viele Datensätze archivieren | Ab N auf einmal | `security.bulk_archive_threshold` (20) |
| Mandantenwechsel, Vernichtung, Mandant archivieren | Immer | — |
| Laden des Anfangsbestands und Rücknahme einer Migration | Immer | — |
| Teilabschluss oder Wiederöffnen einer Beladung; Abbruch einer Beladung mit Ware an Bord | Immer | — |
| Aktivieren einer eigenen Regel, die blockiert, eine Freigabe oder eine Angabe verlangt | Standardmäßig | `rules.activation_requires_approval` |
| Eigene Regel mit der Aktion „Freigabe verlangen“ | Wenn die Regel zutrifft | die Regel |
| Korrekturgrund mit Kennzeichen „verlangt Freigabe“ | Immer, wenn dieser Grund genutzt wird | `inventory.reason_set` |

Weitere Vier-Augen-Regeln, die nicht über Freigaben laufen, aber eine andere
Person verlangen: eine Sperre oder eine Charge freigeben
(`inventory.release_requires_other_person`), aus der Quarantäne durch die
Qualität freigeben, auf verfügbar zurücksetzen, was jemand gesperrt hat, und
die Nachzählung (`count.recount_by_other_person`).

---

## 7. Mehrstufige Einstellungen

```mermaid
flowchart TD
  A(["Welchen Wert nutzt diese Einstellung?"]) --> B{"Artikel in diesem Lager"}
  B -->|hat einen Wert| Z(["Der gewinnt"])
  B -->|nein| C{"Artikel"}
  C -->|hat einen Wert| Z
  C -->|nein| D{"Klasse und ihre übergeordneten"}
  D -->|hat einen Wert| Z
  D -->|nein| E{"Warengruppe"}
  E -->|hat einen Wert| Z
  E -->|nein| F{"Lagerplatz, Lagerplatz-<br/>typ, Zone"}
  F -->|hat einen Wert| Z
  F -->|nein| G{"Mandant, Lager,<br/>Organisation"}
  G -->|hat einen Wert| Z
  G -->|nein| H(["Standardwert"])
```

![Einstellungen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ajustes.png?raw=true)

Jede einstellbare Regel des Systems ist eine **Einstellung** mit einem
Standardwert, der sich auf mehreren Ebenen festlegen lässt. Bei der Entscheidung
gewinnt **die spezifischste Ebene, die einen Wert hat**, in dieser Reihenfolge:

1. **Artikel in diesem Lager** (`item_warehouse`)
2. **Artikel** (`item`), was zugleich Artikel-Mandant ist
3. **Klasse** des Artikels und danach ihre übergeordneten Klassen (`item_class`)
4. **Warengruppe**: Untergruppe → Warengruppe → Abteilung (`item_family`)
5. **Lagerplatz** (`location`)
6. **Lagerplatztyp** (`location_type`)
7. **Zone** (`zone`)
8. **Mandant** (`owner`)
9. **Lager** (`warehouse`)
10. **Organisation** (`org`)
11. Standardwert

Nicht jede Einstellung erlaubt alle Ebenen: Jede nennt ihre eigenen (die
Warengruppe gilt dort, wo die Klasse gilt; Artikel-Lager dort, wo Artikel und
Lager gelten).

### 7.1 Sehen, woher ein Wert kommt

1. **Administration → Einstellungen**. Oben wählst du das Lager.
2. Gib unter „Anzeigen für den Artikel“ eine SKU ein und, wenn du willst, unter
   „und den Lagerplatz“ einen Lagerplatz.
3. Die Tabelle zeigt jede Einstellung mit ihrem geltenden Wert und der Spalte
   **Quelle** (von welcher Ebene er kommt: `item_class`, `warehouse`, `default` …).

### 7.2 Einen Wert ändern

```mermaid
flowchart LR
  A(["Einstellungen → Ändern"]) --> B["Ebene und Code"]
  B --> C["Wert als JSON"]
  C --> D["Probelauf"]
  D --> E{"Gültig?"}
  E -->|ungültiger Wert oder Ebene,<br/>die nicht erlaubt ist| F["Wird mit Grund abgelehnt"]
  F --> B
  E -->|ja| G(["Speichern: steht im Audit-Log"])
  G -.->|entfernen| H["setting.clear: erbt wieder, 7.3"]
  G -.->|rückgängig machen| I["setting.revert, 7.4"]
```

1. In der Zeile der Einstellung **Ändern**.
2. Wähle die **Ebene** und den **Code** der Ebene (Code der Klasse, der Zone, SKU …).
   Für Zone und Lagerplatz gilt das oben gewählte Lager.
3. Gib den Wert als JSON ein: eine Zahl (`90`), Text in Anführungszeichen
   (`"FEFO"`), `true`/`false`, eine Liste (`["GEN","CUA"]`) oder ein Objekt
   (`{"min": 2, "max": 8}`).
4. **Probelauf (speichert nicht)** prüft ihn, ohne zu speichern; **Speichern**
   übernimmt ihn (`setting.set`). Ein ungültiger Wert wird mit Grund abgelehnt,
   ebenso eine Ebene, die die Einstellung nicht erlaubt („wird nicht auf Ebene
   zone konfiguriert“).

Beispiel aus der Demo: Der gemischte Laden nutzt FIFO, aber seine Klasse
„Verderbliches“ nutzt FEFO mit einer Mindestrestlaufzeit von 3 Tagen:

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "value": "FIFO" }
{ "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": "FEFO" }
{ "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": 3 }
```

(In der Demo trägt der Code jeder Klasse vorne den des Lagers:
`MIX-PEREC`.)

Beispiel für Artikel-Lager: Dieselbe SKU geht im Distributionszentrum, das
Filialen beliefert, nach FEFO hinaus und im Autoteilelager nach FIFO. Ebene
`item_warehouse`, Code = die SKU (das Lager ist das, was du gewählt hast).

### 7.3 Einen Wert entfernen, damit wieder geerbt wird

`setting.clear` mit Schlüssel, Ebene und Code: Die Ebene hat dann keinen Wert
mehr und erbt von der darüberliegenden.

### 7.4 Verlauf und Rückkehr zu einem früheren Wert

```mermaid
flowchart LR
  A(["view.setting_history"]) --> B["Änderung über ihre Nummer wählen"]
  B --> C["setting.revert"]
  C --> D{"Wurde vorher geerbt?"}
  D -->|ja| E(["Erbt wieder"])
  D -->|nein| F(["Früherer Wert ist zurück"])
```

Jede Änderung steht mit dem Wert davor und danach im Audit-Log.

1. **Befehle → `view.setting_history`** mit `key`, `scopeKind` und
   `scopeCode`: listet wer, wann, alten und neuen Wert, mit ihrer Nummer
   (`id`).
2. **Befehle → `setting.revert`** mit denselben Angaben und `auditId` = der
   Nummer der Änderung, die du rückgängig machen willst. Es stellt den Wert
   wieder her, der vor dieser Änderung galt; wurde vorher geerbt, wird wieder
   geerbt. Auch die Rücknahme steht im Audit-Log.

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "auditId": 1842 }
```

### 7.5 Häufig genutzte Einstellungen, nach Prozess

Die vollständige Liste (mit Beschreibung und Ebenen) steht auf der Seite.
Diese prüft fast jedes Lager zum Start:

| Prozess | Einstellung | Standard |
|---|---|---|
| Wareneingang | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` | 0, `approve` |
| | `inbound.unexpected_item_action`, `inbound.unknown_item_location` | `reject`, — |
| | `inbound.receive_to_quarantine`, `inbound.qa_inspection` | nein, ohne Prüfung |
| | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` | 0, `reject` |
| | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` | nein, —, `reject` |
| | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` | `warn`, 30 |
| Einlagerung | `inbound.putaway_strategy` | `["fixed_location","consolidate","empty_location"]` |
| | `inbound.putaway_zone_codes`, `inbound.putaway_abc_zones` | — |
| | `inbound.putaway_ergonomics`, `inbound.putaway_golden_zone_cm`, `inbound.putaway_bulky_m3` | ja, 70–140 cm, 0.5 m³ |
| | `inbound.putaway_fill_preference`, `inbound.putaway_two_step`, `inbound.putaway_overflow_location` | `sequence`, nein, — |
| Lagerplätze | `location.heavy_item_kg`, `location.heavy_max_floor_height_cm` | 23 kg, 0 (ohne Obergrenze) |
| | `location.pick_forbid_mixed_expiry`, `location.enforce_storage_groups`, `location.enforce_temperature_class` | nein, ja, ja |
| Kommissionierung | `outbound.allocation_strategy` (`FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT`) | `FIFO` |
| | `outbound.min_remaining_shelf_life_days`, `outbound.allow_lot_swap` | 0, ja |
| | `outbound.over_pick_tolerance_pct`, `outbound.shortage_action`, `outbound.allow_substitution` | 0, `ship_partial`, nein |
| Packen | `outbound.require_packing`, `outbound.pack_scan_each`, `outbound.pack_weight_check`, `outbound.pack_weight_tolerance_pct` | nein, nein, `block`, 5% |
| Bestand | `count.recount_tolerance_units`, `count.recount_by_other_person`, `count.event_triggers` | 0, ja, die vier Ereignisse |
| | `inventory.require_reason_catalog`, `inventory.unit_cost` | nein, 0 |
| Retouren | `returns.window_days`, `returns.rma_valid_days`, `returns.inspection_required`, `returns.restock_opened` | 30, 30, ja, ja |
| Beladung | `load.require_seal`, `load.seal_pattern`, `load.capacity_rule`, `load.stop_sequence_rule` | ja, `^[A-Z0-9-]{4,20}$`, `block`, `warn` |
| Sicherheit | `security.mfa_required_roles`, `security.bulk_archive_threshold` | `["admin", "*"]`, 20 |
| Warnungen bei ungewöhnlicher Aktivität | `security.anomaly_window_minutes`, `security.anomaly_max_adjustments`, `security.anomaly_max_archives`, `security.anomaly_max_permission_changes`, `security.anomaly_max_exports`, `security.anomaly_max_failed_logins` | 15 Min., 40, 20, 10, 15, 20 (0 schaltet jede einzeln aus) |
| Eigene Regeln | `rules.enabled`, `rules.activation_requires_approval`, `rules.eval_budget_ms` | ja, ja, 300 ms |
| RF-Handscanner | `ui.rf_speed` (Abkürzungen: welche Schritte von selbst übersprungen werden; siehe 12.3) | alle an außer `skipPrefilledQty` (nur bei Einlagern) |

---

## 8. Lagerregeln

![Verträglichkeitsmatrix](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

Die Lagerregeln entscheiden, **was zusammen gelagert werden darf**, **in
welchem Teil eines Lagerplatzes**, **mit welchem Abstand**, **in welcher
Reihenfolge eingelagert wird** und **in welcher Reihenfolge es hinausgeht**.
Sie werden bei jeder Bewegung geprüft (Annahme, Einlagerung, Umlagerung,
Kommissionierung, Nachschub, Retoure, Import), und der Einlagerungsvorschlag
nutzt dieselben Funktionen, schlägt also nichts vor, was er danach ablehnen würde.

### 8.1 Trennung: die Verträglichkeitsmatrix

```mermaid
flowchart TD
  A(["Regel zwischen zwei Gruppen festlegen"]) --> B["Trennung: gleicher Lagerplatz,<br/>benachbart, Gang, Zone oder darunter"]
  B --> C["Geltungsbereich: Organisation,<br/>Lager oder Zone"]
  C --> D["Speichern"]
  D --> E{"Gibt es schon Bestand,<br/>der dagegen verstößt?"}
  E -->|ja| F["Warnung und Nicht regelkonformer<br/>Bestand zum Trennen"]
  E -->|nein| G
  F --> G(["Jede Bewegung wird mit der<br/>spezifischsten Regel geprüft"])
```

**Lagerregeln → Reiter Verträglichkeit → Regel festlegen**
(`storage_group.rule_set`). Für jedes Gruppenpaar wählst du:

| Trennung | Bedeutet |
|---|---|
| `none` | Erlaubt (damit eine Zone oder ein Lager eine allgemeine Regel aufheben kann) |
| `location` | Nicht auf demselben Lagerplatz (jedes Fach zählt für sich) |
| `adjacent` | Auch nicht benachbart: dieselbe Regalsäule (oben und unten, wegen Tropfen), Nachbarfelder auf derselben Ebene und Geschwisterfächer |
| `aisle` | Nicht im selben Gang |
| `zone` | Nicht in derselben Zone (Raum, Kühlraum, Halle) |
| `below` | A immer unter B in derselben Säule |

Die Regel kann für die ganze Organisation gelten, für ein Lager (`warehouseCode`)
oder für eine Zone (`zoneCode`); die spezifischste gewinnt. Beim Speichern warnt
die Seite vor dem, was **bereits eingelagert ist** und gegen die Regel verstößt;
der Bereich **Nicht regelkonformer Bestand** (`view.storage_conflicts`) listet
es zum Trennen auf.

Entscheidungsgrundlage (Details und Quellen in `docs/procesos/reglas-almacenaje.md`):

| Ware | Getrennt von | Empfohlene Stufe | Quelle |
|---|---|---|---|
| Lebensmittel | Reinigungsmittel und Chemikalien | `zone`, mindestens `adjacent` | NOM-251-SSA1-2009, 5.4.2 |
| Rohware tierischer Herkunft | Verzehrfertiges | `below` | Food Code (FDA) |
| Trocken | Feucht | `location` oder Fächer | NOM-251 5.4.1 und 5.4.4; Praxis der Lebensmittelsicherheit |
| Flüssiges Allergen | Was dieses Allergen nicht enthält | `below` | GCCA |
| Oxidationsmittel (5.1) | Entzündbares | `zone` | Safe Work Australia |
| Säuren | Laugen | `location` | Safe Work Australia |
| Aerosole Stufe 2 und 3 | Übriges | Zone „nur Aerosole“ | NYC Fire Code Kap. 28 |
| Arzneimittel in Quarantäne oder abgelehnt | Verkaufsfähiges | Status + Zone „nur Quarantäne“ | WHO TRS 1025 Anhang 7 |

### 8.2 Einschränkungen des Orts

Im selben Reiter (`storage_group.restrict`): Eine Zone oder ein Lagerplatz
„nimmt nur“ (`only`) bestimmte Gruppen an oder „nimmt nicht“ (`deny`) andere an.
Beispiele: Die trockene Seite des Regalbodens nimmt nur „Trocken“ an; die
Lebensmittelzone nimmt kein „Chemisch“ an. `storage_group.unrestrict` hebt das auf.

### 8.3 Einlagerung

```mermaid
flowchart TD
  A(["Angenommene Position"]) --> B["Strategien in Reihenfolge: fester Platz,<br/>zusammenlegen, Charge, leer, beliebig"]
  B --> C["Bevorzugte Zonen, ABC<br/>und Ergonomie"]
  C --> D["Eigene Einlagerungsregeln"]
  D --> E{"Gibt es einen Lagerplatz, der<br/>alle harten Regeln erfüllt?"}
  E -->|ja| F(["Einlagerungsaufgabe mit<br/>dem vorgeschlagenen Lagerplatz"])
  E -->|nein| G{"Ist ein Überlaufplatz konfiguriert?"}
  G -->|ja| H(["Schlägt den Überlauf vor und öffnet<br/>eine Warnung für die Schichtleitung"])
  G -->|nein| I(["Aufgabe ohne Ziel und Warnung<br/>an die Schichtleitung"])
  F -.->|zweistufig| J["Erst in die Bereitstellung,<br/>dann an den Platz"]
```

Einstellungen (Abschnitt 7), die entscheiden, wohin das Angenommene gebracht
werden soll:

1. **Strategien in Reihenfolge** (`inbound.putaway_strategy`): `fixed_location`
   (sein fester Platz), `consolidate` (wo schon derselbe Artikel liegt),
   `consolidate_lot` (wo schon dieselbe Charge liegt), `empty_location`,
   `any_location`.
2. **Bevorzugte Zonen** pro Artikel, Klasse oder Mandant (`inbound.putaway_zone_codes`)
   und pro Gruppe (bevorzugte Zonen der Gruppe).
3. **ABC pro Zone** (`inbound.putaway_abc_zones`).
4. **Ergonomie** (`inbound.putaway_ergonomics`): Schweres (≥
   `location.heavy_item_kg`, 23 kg) ganz nach unten; Sperriges (≥ 0.5 m³) auf
   den Boden; Klasse A in die Goldene Zone (70 bis 140 cm über dem Boden, von
   der Hüfte bis zu den Schultern).
5. **Schweres nie über X cm oder über Ebene N**
   (`location.heavy_max_floor_height_cm`, `location.heavy_max_level`) und die
   übrigen Sicherheitsnormen (Abschnitt 2.11): Die Einlagerung schlägt nie einen
   Lagerplatz vor, der sie verletzt, und rechnet mit, was schon zu jedem
   Lagerplatz unterwegs ist (vorgeschlagene, noch nicht bestätigte Einlagerungen).
6. **Befüllung** (`inbound.putaway_fill_preference`): zuerst teilweise
   belegte oder zuerst leere.
7. **Überlauf und zweistufig**: `inbound.putaway_overflow_location`,
   `inbound.putaway_two_step` mit `inbound.putaway_staging_location`.

Um zu sehen, was das System vorschlagen würde, ohne etwas zu bewegen:
`view.putaway_preview`.

### 8.4 Verbrauchsfolge

```mermaid
flowchart TD
  A(["Einen Auftrag zuteilen"]) --> B["Strategie: FIFO, FEFO,<br/>LIFO, FMFO oder LOT"]
  B --> C["Mindestrestlaufzeit: die strengste<br/>von Einstellung und Kunde"]
  C --> D["Gesperrte Chargen und die, die<br/>nicht genügen, werden übersprungen"]
  D --> E(["Charge zugeteilt"])
  E -.->|andere Charge kommissionieren| F{"Hat pick.rotation_override?"}
  F -->|nein| G["Wird abgelehnt"]
  F -->|ja| H(["Akzeptiert mit Grund,<br/>steht im Protokoll"])
```

`outbound.allocation_strategy`: **FIFO** (Eingangsdatum), **FEFO**
(MHD), **LIFO** (jüngster Eingang), **FMFO** (Herstellungsdatum)
und **LOT** (Chargencode aufsteigend). Pro Kunde:
`customer.rotation_set` (Strategie, Tage und Mindestprozentsatz der Laufzeit;
es gewinnt die strengste Mindestrestlaufzeit von Einstellung und Kunde).

Kommissionieren außerhalb der Verbrauchsfolge: Das System lehnt es ab; eine
Schichtleitung mit der Berechtigung `pick.rotation_override` akzeptiert es mit
Grund, oder teilt vorher mit `allocation.force_lot` neu zu. Nie übersprungen
werden gesperrte Chargen, die Mindestrestlaufzeit und die Charge, die der Kunde
verlangt hat. Das Protokoll `view.rotation_overrides` sagt wer, wann, welche
Charge an der Reihe war und welche genommen wurde.

### 8.5 Vollständiges Beispiel: gemischter Laden mit verderblicher und haltbarer Ware

Ein Nachbarschaftsladen oder das Lager eines Einkaufszentrums lagert im selben
Regal Lebensmittel, Molkereiprodukte und Reinigungsmittel.

1. Gruppen: `SECO` (moisture), `HUMEDO` (moisture), `QUIMICO` (chemical),
   `ALIMENTO` (food_safety).
2. Zuweisen: `ALIMENTO` an die Warengruppe Lebensmittel und an die Klasse
   Molkereiprodukte; `SECO` an die Warengruppe Lebensmittel; `HUMEDO` an
   Molkereiprodukte; `QUIMICO` an die Warengruppe Reinigung. Der Tomate (in
   Lebensmitteln) wird `SECO` entfernt und `HUMEDO` zugewiesen.
3. Regeln: `QUIMICO` ↔ `ALIMENTO` = `adjacent` im Lager (auch nicht in
   derselben Säule, wegen Tropfen); `SECO` ↔ `HUMEDO` = `location`.
4. Der Regalboden R-01 wird in `S:SECO, H:HUMEDO` geteilt.
5. Verbrauchsfolge: FIFO im Lager, FEFO mit mindestens 3 Tagen in der Klasse
   für Verderbliches (Abschnitt 7.2).

Ergebnis in der Lagerhalle: Das Umlagern des Chlorreinigers auf einen
Regalboden über dem Reis wird mit dem Namen der Regel abgelehnt; in einem
anderen Regal ohne Lebensmittel geht es durch.

---

## 9. Eigene Regeln

![Eigene Regeln](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true)

Jedes Lager hat Regeln, die kein System ab Werk mitbringt: „Der Chlorreiniger
nie über dem Reis“, „an die Kette X schicken wir nur Chargen mit 60 Tagen
Restlaufzeit“, „Kontrollpflichtiges wird zweimal gescannt“. Mit
almacen-abierto **fügst du sie ohne Programmieren hinzu**, testest sie vor dem
Aktivieren gegen deine Daten und kannst zu einer früheren Version zurückkehren.

Was eine eigene Regel **nicht** kann, selbst wenn sie falsch konfiguriert ist:
die Regeln des Kerns umgehen, eine andere Organisation oder einen anderen
Mandanten sehen oder ändern, Daten löschen, eine Zählung oder die Korrektur
eines menschlichen Fehlers verhindern oder das System lahmlegen (es gibt weder
Code noch Ausdrücke; es gibt Grenzen für Größe und Laufzeit).

### 9.1 Eigene Regel, Einstellung oder Regel des Kerns?

| Ich brauche … | Nutze |
|---|---|
| Einen vorhandenen Wert ändern (FEFO statt FIFO, Toleranz, Tage Restlaufzeit) für einen Artikel, eine Klasse, einen Mandanten oder ein Lager | **Einstellungen** (Abschnitt 7) |
| Eine physische Standardeinschränkung (Temperatur, Gefahrgut, Kapazität, Mischungen, fester Platz, Sperren) | **Lagerplätze** und Artikelstammdaten: Der Kern prüft sie |
| Was zusammen gelagert wird | **Lagerregeln** (Abschnitt 8) |
| Etwas Eigenes, das Daten kombiniert („Kunde X nur FEFO mit 60 Tagen“, „Korrekturen über 20 Stück mit Freigabe“, „zweiter Scan bei Kontrollpflichtigem“) | **Eigene Regeln** (dieser Abschnitt) |
| Etwas, das die Regelsprache nicht abdeckt (zählen, summieren, zwei Felder vergleichen) | **Regel im Code** (9.11) |

### 9.2 Die Bausteine einer Regel

**Wann geprüft wird (Andockpunkt):**

| Punkt | Code | Wird geprüft … | Was er tun kann |
|---|---|---|---|
| Bewegung auf einen Lagerplatz | `location.validate` | bei jeder Bewegung, die auf einen Lagerplatz geht | blockieren, Freigabe verlangen, Angabe verlangen, warnen, erlauben |
| Einlagerungsvorschlag | `putaway.suggest` | beim Vorschlagen, wohin das Angenommene kommt | Zonen, Ebenen, Typen, Nutzungen, Gänge oder Lagerplätze bevorzugen oder ausschließen |
| Zuteilungsreihenfolge beim Kommissionieren | `allocation.order` | beim Zuteilen von Bestand zu einem Auftrag | Verbrauchsfolge (FIFO, FEFO, LIFO), Mindesttage, Lagerplätze bevorzugen oder ausschließen |
| Beim Annehmen | `receive.validate` | Wareneingang, Retouren, Umlagerungen | blockieren, Freigabe, Angabe, warnen, erlauben |
| Beim Kommissionieren | `pick.validate` | beim Bestätigen einer Entnahme | dasselbe |
| Beim Packen | `pack.validate` | beim Befüllen, Schließen oder Abschließen von Kartons | dasselbe |
| Beim Versenden | `ship.validate` | beim Abschließen oder Versenden von Beladungen und Aufträgen | dasselbe |
| Beim Korrigieren | `adjust.validate` | Korrekturen, Status- oder Mandantenwechsel | dasselbe |
| Aufgabenverteilung | `task.assign` | wenn eine Aufgabe entsteht | Priorität, einer Rolle vorbehalten, einer Zone zuweisen |

**Bedingungen („Wenn…“)**: Jede vergleicht ein Feld mit einem Wert; du
verlangst, dass *alle* oder *mindestens eine* zutreffen. Ohne Bedingungen gilt
die Regel immer. Verfügbare Felder (je nach Punkt):
- Artikel: `item.sku`, `item.description`, `item.class`, `item.classes`
  (Klasse und ihre übergeordneten), `item.family`, `item.groups`,
  `item.temperature_class`, `item.hazard_class`, `item.controlled`,
  `item.lot_controlled`, `item.serial_controlled`, `item.weight_kg`,
  `item.volume_m3`, `item.base_uom`, `item.barcodes`, `item.codes` und jede
  eigene Eigenschaft `item.attr.<nombre>`.
- Charge: `lot.code`, `lot.expiry_date`, `lot.days_left`, `lot.on_hold`.
- Lagerplatz: `location.code`, `.zone`, `.zone_kind`, `.role`, `.kind`,
  `.aisle`, `.level`, `.level_num`, `.temperature_class`, `.controlled`,
  `.hazmat_approved`, `.units`, `location.contents.skus`, `.classes`,
  `.owners`, `.hazard_classes`, und **was darunter und darüber liegt** im selben
  Gang und Regal: `location.below.classes`, `location.above.classes`.
- Quelle (`from_location.code`, `.zone`, `.role`), `movement.type`,
  `movement.status`.
- Auftrag (`order.number`, `.priority`, `.customer`, `.carrier`,
  `.ship_date`), Aufgabe (`task.kind`, `task.priority`), `owner.code`,
  `warehouse.code`, `qty`, `time.hour`, `time.weekday` (1 Montag … 7 Sonntag),
  `time.date`, `actor.roles`, `actor.kind`, `command.name`, Daten des Befehls
  (`input.<campo>`) und zusätzliche Angaben, die eine Regel verlangt (`data.<nombre>`).

**Operatoren**: gleich / ungleich (`eq`, `neq`), einer von / keiner von (`in`,
`not_in`), größer / kleiner / zwischen (`gt`, `gte`, `lt`, `lte`, `between`),
enthält / enthält nicht, beginnt / endet mit, hat einen von / keinen von
(`intersects`, `not_intersects` für Listen), hat einen Wert / hat keinen
(`exists`, `not_exists`), leer / nicht leer. Texte werden ohne Rücksicht auf
Groß- und Kleinschreibung verglichen. Gibt es eine Angabe nicht, ergeben
„positive“ Vergleiche falsch und „negative“ wahr.

**Aktionen („Dann…“)**: `block`, `require_approval`, `warn`,
`require_field` (mit optionalem `mustMatch`), `allow`, `exclude_locations`,
`prefer_locations`, `rotation`, `min_days_left`, `set_priority`,
`assign_role`, `assign_zone`. Jeder Punkt akzeptiert nur seine eigenen. Die
Meldungen können Felder in geschweiften Klammern enthalten: `No cabe {item.sku} en {location.code}`.

**Gilt für**: die ganze Organisation, ein Lager, einen Mandanten (3PL-Kunde
oder Mieter) oder eine Zone. **Priorität**: 1 wird zuerst geprüft. **Wenn die
Regel bei der Prüfung ausfällt**: *Ignorieren und weiter* (wird im Verlauf
festgehalten) oder *Sicherheitshalber stoppen*.

### 9.3 Eine Regel Schritt für Schritt anlegen

Vollständiger Lebenszyklus einer eigenen Regel (9.3 bis 9.6):

```mermaid
flowchart TD
  A(["Neue Regel oder Vorlage"]) --> B["Andockpunkt, Wenn… und Dann…"]
  B --> C["Als Entwurf speichern:<br/>bewirkt nichts"]
  C --> D{"Felder, Operatoren<br/>und Aktionen gültig?"}
  D -->|nein| B
  D -->|ja| E["Gegen deine Daten simulieren: 9.4"]
  E --> F{"Trifft sie, was du erwartet hast?"}
  F -->|nein| B
  F -->|ja| G["Im Test: warnt nur, 9.5"]
  G --> H{"Ein paar Tage ohne Überraschungen?"}
  H -->|nein| B
  H -->|ja| I["Aktivieren"]
  I --> J{"Blockiert sie, verlangt sie eine Freigabe<br/>oder eine Angabe?"}
  J -->|ja| K["Eine andere Person gibt die Aktivierung frei"]
  J -->|nein| L(["Aktiv"])
  K --> L
  L -.->|Bearbeiten| M["Neue Version mit Notiz"]
  L -.->|Zu einer Version zurück| N["rule.revert"]
  L -.->|Pausieren oder archivieren| O["Wird abgeschaltet, ohne verloren zu gehen"]
```

1. **Administration → Eigene Regeln → Neue Regel**, oder wähle eine der
   **Fertigen Vorlagen**.
2. Gib Code und Namen ein und wähle **Wann geprüft wird**.
3. Füge unter **Wenn…** Bedingungen hinzu, unter **Dann…** Aktionen. „JSON
   ansehen“ zeigt genau, was gespeichert wird.
4. **Als Entwurf speichern** (`rule.create`). Ein Entwurf bewirkt nichts.

### 9.4 Simulieren

1. In der Regel **Simulieren** (`rule.simulate`). Du kannst auch simulieren,
   was du im Editor hast, ohne es zu speichern.
2. Wähle, wogegen: letzte Bewegungen, Befehle, Wareneingänge, offene Aufträge
   oder offene Aufgaben (bis zu 500), und optional einen **von Hand
   geschriebenen Fall** (`item.classes = QUIM`, `location.below.classes = ALIM`).
3. Die Seite zeigt, wie viele Datensätze geprüft wurden, wie viele betroffen
   wären, welche Artikel und Lagerplätze, und bei der Zuteilung, welche Charge
   vorher hinausging und welche mit der Regel hinausginge. **Es wird nichts
   gespeichert**: Am Ende wird alles zurückgenommen.

```json
POST /api/commands/rule.simulate
{ "input": { "code": "CADENA-FEFO", "sample": { "source": "open_orders", "limit": 200 } } }
```

### 9.5 Im echten Betrieb testen

**Testen** (Status *Im Test*): Die Regel läuft in der Lagerhalle, warnt aber nur:
„Im Test hätte die Regel X blockiert: …“. Prüfe ein paar Tage lang den
**Verlauf → Was sie bewirkt hat**. Eine Regel im Test hält nie etwas auf.

### 9.6 Aktivieren, ändern, zurückkehren, pausieren

1. **Aktivieren**. Blockiert die Regel, verlangt sie eine Freigabe oder eine
   Angabe, muss eine andere Person die Aktivierung freigeben (Einstellung
   `rules.activation_requires_approval`): Sie erscheint unter **Freigaben**.
2. Zum Ändern: **Bearbeiten** → neue Version mit Notiz (`rule.update`).
3. Zum Zurückkehren: **Verlauf → Versionen → Zu dieser zurück** (`rule.revert`).
   Nichts wird gelöscht: Jede Version bleibt gespeichert.
4. **Pausieren** schaltet sie ab, ohne dass sie verloren geht; **Archivieren**
   nimmt sie heraus; **Auf Entwurf setzen** holt sie zurück, um sie in Ruhe zu
   bearbeiten (`rule.set_status`).
5. Notfall: `rules.enabled = false` in der Organisation schaltet alle eigenen
   Regeln ab.

Erweiterter Modus: „Erweiterter Modus (JSON)“ erlaubt verschachtelte Gruppen
(`{"all": [...]}`, `{"any": [...]}`, `{"not": {...}}`). Der Server lehnt beim
Speichern ab: ein nicht vorhandenes Feld, einen Operator, der für dieses Feld
nicht taugt, eine Aktion, die an diesem Punkt nicht gilt, eine Meldung mit
einem Feld, das es nicht gibt, mehr als 6 Ebenen, mehr als 60 Bedingungen oder
mehr als 16 KB, und er sagt, was zu korrigieren ist.

### 9.7 Wie mehrere Regeln zusammenwirken

```mermaid
flowchart TD
  A(["Ein Befehl erreicht einen Punkt"]) --> B["Zuerst der Kern:<br/>seine Regeln werden nicht umgangen"]
  B --> C["Eigene Regeln nach Priorität"]
  C --> D{"Sagt eine Erlauben?"}
  D -->|ja| E(["Die folgenden werden nicht mehr geprüft"])
  D -->|nein| F{"Das Strengste gewinnt"}
  F -->|blockieren| G(["Wird nicht ausgeführt"])
  F -->|Freigabe verlangen| H(["Offen unter Freigaben"])
  F -->|Angabe verlangen| I["Seite mit der Angabe oder 422<br/>rule_needs_data per API"]
  I --> A
  F -->|warnen| J(["Wird mit Warnung ausgeführt"])
  C -.->|die Regel schlägt fehl oder dauert<br/>länger als 300 ms| K["Wird ignoriert oder stoppt,<br/>je nach onError"]
```

- Sie werden nach Priorität geprüft (1 zuerst; bei gleicher Priorität nach Code).
- Bei Prüfungen gewinnt das Strengste: **blockieren** > **Freigabe verlangen** >
  **Angabe verlangen** > **warnen**, mit der Meldung der ersten Regel mit dieser
  Strenge.
- **Erlauben** hält die folgenden an: Das dient für Ausnahmen (Priorität 10
  „MUESTRAS-01 erlaubt alles“, Priorität 20 „Zerbrechliches nicht auf den Boden“).
- Bei Einlagerung und Zuteilung addieren sich die Ausschlüsse, die Vorlieben
  werden der Reihe nach angewandt, die Verbrauchsfolge legt die erste Regel
  fest, die eine nennt, und bei den Mindesttagen gewinnt der strengste Wert.
- Bei Aufgaben gewinnt die erste Regel, die Priorität, Rolle oder Zone festlegt.

**Eine zusätzliche Angabe verlangen**: `require_field` hält den Befehl an, bis
`data.<nombre>` oder ein Feld des Befehls (`input.temperatureC`) erfasst ist.
Am RF-Terminal erscheint eine Seite mit dem, was verlangt wird; per API ist die
Antwort `422` mit `error.code = "rule_needs_data"`, und man sendet erneut mit
`"ruleData": {"segundo_escaneo": "..."}`. Mit **Muss übereinstimmen mit**
`item.codes` entsteht der doppelte Scan.

**Sicherheit der Regel-Engine**: geschlossener Katalog (weder Code noch reguläre
Ausdrücke der Benutzer); 16 KB, 6 Ebenen, 60 Bedingungen, 10 Aktionen und 2,000
Schritte pro Regel; Höchstzeit pro Punkt `rules.eval_budget_ms` (300 ms);
sie laufen nach dem Kern; Zählungen, Korrekturen und Stornierungen werden nie
blockiert. Berechtigungen: `rule.create`, `rule.update`, `rule.set_status`,
`rule.revert`, `rule.simulate` (Administration); `view.rules`, `view.rule`,
`view.rule_events`, `view.rule_catalog` (Schichtleitung).

### 9.8 Mitgelieferte Vorlagen

Werden auf der Seite oder mit `rule.create_from_template` angelegt (bleiben als
Entwurf):

| Vorlage (`template`) | Punkt | Parameter | Branche |
|---|---|---|---|
| `quimicos_sobre_alimentos` | Bewegung | `chemicalClass`, `foodClass` | Gemischter Laden, Lebensmittelhandel |
| `no_mezclar_clases` | Bewegung | `classA`, `classB` | Lebensmittel, Einkaufszentrum |
| `fragil_no_en_piso` | Bewegung | `attribute`, `floorLevel` | E-Commerce, Glas |
| `cliente_fefo_dias` | Zuteilung | `customerCode`, `minDays` | Lebensmittel, Apotheke |
| `ajuste_mayor_supervisor` | Beim Korrigieren | `units` | Alle |
| `ajustes_fuera_de_horario` | Beim Korrigieren | `fromHour`, `toHour` | Alle |
| `controlado_doble_escaneo` | Beim Kommissionieren | — | Apotheke |
| `temperatura_al_recibir` | Beim Annehmen | — | Lebensmittel, Apotheke |
| `pesado_niveles_bajos` | Einlagerung | `weightKg`, `lowLevels`, `highLevels` | Autoteile, Getränke |
| `cliente_urgente` | Aufgaben | `customerCode`, `priority` | E-Commerce 3PL |
| `controlado_solo_rol` | Aufgaben | `role` | Apotheke |

```json
{ "template": "cliente_fefo_dias", "code": "CADENA-FEFO",
  "params": { "customerCode": "CADENA1", "minDays": 60 },
  "scope": { "kind": "warehouse", "code": "ALI" } }
```

### 9.9 Beispiel: gemischter Laden (Chemikalien nie über Lebensmitteln)

Klassen `ALIM` (übergeordnet) mit `ALIM-SEC` und `ALIM-HUM`; `QUIM` (Bleichmittel
mit Chlor zu 1 L, Fettlöser). Vorlage **Keine Chemikalien über Lebensmitteln**:

```json
{
  "when": { "any": [
    { "all": [ { "field": "item.classes", "op": "contains", "value": "QUIM" },
               { "any": [ { "field": "location.below.classes", "op": "intersects", "value": ["ALIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["ALIM"] } ] } ] },
    { "all": [ { "field": "item.classes", "op": "contains", "value": "ALIM" },
               { "any": [ { "field": "location.above.classes", "op": "intersects", "value": ["QUIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["QUIM"] } ] } ] }
  ] },
  "then": [ { "action": "block", "message": "Químicos y alimentos no van juntos ni con químicos arriba de alimentos: {item.sku} no puede ir a {location.code}." } ]
}
```

Das Umlagern des Chlorreinigers nach A-01-02-01 (Ebene 2), während auf A-01-01-01
Reis liegt, wird abgelehnt; da `ALIM-SEC` eine Unterklasse von `ALIM` ist, deckt
die Regel alle Unterklassen ab.

### 9.10 Beispiel: E-Commerce 3PL (Regeln für einen einzelnen Kunden)

1. **Zerbrechliches nicht auf Bodenebene** mit der Eigenschaft `fragil` des
   Artikels:
   ```json
   { "when": { "all": [ { "field": "item.attr.fragil", "op": "eq", "value": true },
                        { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                        { "any": [ { "field": "location.level_num", "op": "lte", "value": 1 },
                                   { "field": "location.kind", "op": "eq", "value": "floor" } ] } ] },
     "then": [ { "action": "block", "message": "{item.sku} es frágil y {location.code} está a nivel de piso. Súbelo a un nivel más alto." } ] }
   ```
2. **Aufgaben eines dringenden Kunden zuerst** (Priorität 5).
3. Regel mit **Gilt für: einen Mandanten**: „Die Kartons des Shops X bekommen
   eine Geschenkkarte“ → Punkt *Beim Packen*, Bedingung
   `command.name eq pack.close`, Aktion `require_field` `data.tarjeta_regalo`.
   Betrifft nur diesen Mandanten.

Die Beispiele für Apotheke, Kühlkette, Mode und Autoteile stehen in ihren
Handbüchern.

### 9.11 Regeln im Code (für Programmierer)

Reicht die Regelsprache nicht, wird die Regel in TypeScript in der lokalen
Schicht geschrieben, mit demselben Andockpunkt, denselben Aktionen und
denselben Schutzmechanismen (was sie zurückgibt, wird geprüft; wirft sie einen
Fehler, gilt ihr `onError`; sie läuft nach dem Kern).

```ts
// apps/server/src/local/ejemplo-regla.ts (Auszug)
registerCodeRule({
  code: 'local.max_skus_surtido',
  name: 'Máximo 2 artículos distintos por ubicación de surtido',
  hook: 'location.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get }) {
    if ((await get('location.role')) !== 'pick') return null;
    const sku = (await get('item.sku')) as string;
    const skus = (await get('location.contents.skus')) as string[];
    if (skus.includes(sku) || skus.length < 2) return null;
    return [{ action: 'block', message: `La ubicación ya tiene ${skus.length} artículos distintos.` }];
  },
});
```

1. Kopiere `src/local/ejemplo-regla.ts` und pass sie an.
2. Füge sie in `loadLocalModules()` in `src/local/index.ts` hinzu.
3. Teste sie wie in `test/reglas-propias.test.ts` („regla en código“).
4. Sie erscheint auf der Seite als Regel „Im Code“ (nur Lesezugriff).

Für Lagerregeln gibt es außerdem `registerDestinationRule`,
`registerPutawayRanker` und `registerAllocationOrder` (siehe
`docs/procesos/reglas-almacenaje.md` und [`docs/manual-tecnico.md`](../../manual-tecnico.md)).

---

## 10. Eigene Felder

```mermaid
flowchart LR
  A(["Ein Feld definieren:<br/>Entität, Code, Typ"]) --> B["Probelauf"]
  B --> C["Feld speichern"]
  C --> D["Erscheint in Formularen,<br/>Migration und Berichten"]
  D --> E{"Gültiger Wert?"}
  E -->|Pflichtfeld leer oder<br/>nicht in der Liste| F["Wird abgelehnt"]
  E -->|ja| G(["Gespeichert"])
  C -.->|hat schon Werte| H["Typ wird nicht geändert;<br/>Archivieren blendet es aus"]
```

![Eigene Felder](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/campos.png?raw=true)

Angaben, die dein Betrieb braucht und das System nicht mitbringt, geprüft wie
jede andere Angabe.

1. **Administration → Eigene Felder → Feld definieren**
   (`custom_field.define`).
2. Wähle die Entität: Artikel, Lagerplatz, Mandant, Partner, Auftrag,
   Auftragsposition, Lieferavis (ASN) oder Bestellung, Wareneingang oder LPN.
3. Code (Kleinbuchstaben, Ziffern und Unterstrich, beginnt mit einem
   Buchstaben), Beschriftung, Typ (`text` mit Höchstlänge, `number` mit Minimum
   und Maximum, `date`, `list` mit ihren Werten, `boolean`), ob es Pflicht ist,
   und ein Hilfetext.
4. **Probelauf** und danach **Feld speichern**.

So werden sie genutzt:
- Sie erscheinen von selbst in den Formularen (`item.create`, `location.update`,
  `order.create` …). Per API: `customFields: {"registro_sanitario": "123M2009 SSA"}`.
  Ein fehlendes Pflichtfeld oder ein Wert außerhalb der Liste wird abgelehnt.
- Datensätze ohne eigene Seite (eine LPN, eine Auftragsposition): **Werte eines
  Datensatzes erfassen oder korrigieren** (`custom_field.set_values`).
- Migration: eine Spalte pro Feld, `customFields.<codigo>` (bei Aufträgen und
  Lieferavis `lines.customFields.<codigo>`).
- Eigene Berichte: Jedes Feld ist eine Spalte mit eigenem Filter.
- Regeln im Code: `wms.custom_values('item', item_id)` in SQL oder
  `getCustomValues()` im Server.

Zu beachten: Ein neues Pflichtfeld gilt für alles, was ab diesem Moment angelegt
wird; der Typ eines Felds mit Werten wird nicht geändert, und ein genutzter
Listenwert wird nicht entfernt; Archivieren (`custom_field.archive`) blendet
das Feld aus und behält seine Werte. Definieren gehört zur Administration;
Werte erfassen zur Schichtleitung.

| Branche | Entität | Feld | Typ |
|---|---|---|---|
| Apotheke | Artikel | `registro_sanitario` | Text, Pflicht |
| Lebensmittel | Lagerplatz | `humedad` (trocken / feucht / gekühlt) | Liste |
| Autoteile | Artikel | `numero_parte_fabricante` | Text |
| Gemischter Laden | Artikel | `temporada` (Ganzjährig / Weihnachten / Schulanfang) | Liste |
| 3PL E-Commerce | Auftrag | `centro_costos` | Text, Pflicht |
| Beliebig | Wareneingang | `placas` (Kennzeichen des Lkw) | Text |
| Beliebig | LPN | `tipo_tarima` (Amerikanisch 48 × 40 / Europalette 1.20 × 0.80) | Liste |

---

## 11. Eigene Berichte

```mermaid
flowchart LR
  A(["Neuer Bericht"]) --> B["Quelle"]
  B --> C["Spalten, Filter, Gruppieren und Sortierung"]
  C --> D["Vorschau"]
  D --> E{"Mehr als 50,000 Zeilen<br/>oder mehr als 15 s?"}
  E -->|ja| F["Filter hinzufügen"]
  F --> C
  E -->|nein| G["Speichern und mit Rollen teilen"]
  G --> H(["Excel oder CSV laden"])
```

![Eigene Berichte](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

1. **Administration → Eigene Berichte → Neuer Bericht**.
2. Quelle: Bestand, Bewegungen, Aufträge, Auftragspositionen, Aufgaben,
   Wareneingänge, Zählungen oder 3PL-Abrechnung.
3. Spalten (einschließlich deiner eigenen Felder), **Filter** (gleich,
   enthält, beginnt mit, größer/kleiner, zwischen, ist einer von, leer),
   **Gruppieren und summieren** (Anzahl, Summe, Durchschnitt, Minimum, Maximum)
   und Sortierung.
4. **Vorschau**, dann **Speichern und teilen** mit Name und Rollen
   (`report.save`).
5. **Excel laden** (Blatt „Daten“ und Blatt „Bericht“ mit den verwendeten
   Filtern) oder **CSV laden**.

Beispiel (Lebensmittel): Quelle Bestand; Spalten Lagerplatz, SKU, Charge, MHD,
Tage bis Ablauf, Menge; Filter „Tage bis Ablauf kleiner oder gleich 30“;
Sortierung nach MHD. Speichern als „Bald ablaufende Ware“ und mit
Schichtleitung teilen.

Sicherheit: Es wird kein SQL geschrieben; jede Person sieht nur ihre Lager und
Mandanten; Obergrenze für Zeilen `report.max_rows` (50,000) und für die Zeit
`report.timeout_seconds` (15 s); die CSV ist gegen Formeln geschützt. Zum
Erstellen braucht man `report.save`; zum Ausführen der geteilten `report.run`.

---

## 12. Erscheinungsbild, Themen und RF-Seiten

![Erscheinungsbild](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

### 12.1 Visuelles Thema

```mermaid
flowchart LR
  A(["Anpassen"]) --> B["Anwenden auf: Organisation<br/>oder ein Lager"]
  B --> C["Fertiges Thema, Marke, Farben,<br/>Schrift und Dichte"]
  C --> D["Sofortige Vorschau"]
  D --> E{"Kontrast von 4.5:1 oder mehr?"}
  E -->|nein| F["Speichern deaktiviert:<br/>nennt die Farbe"]
  F --> C
  E -->|ja| G(["Erscheinungsbild speichern"])
  C -.->|Logo als SVG oder über 150 KB| X["Wird abgelehnt"]
```

1. **Administration → Anpassen**. Wähle unter **Anwenden auf** „Ganze
   Organisation“ oder „Nur das Lager X“ (jedes Lager kann anders aussehen).
2. **Fertige Designs**: Grafito, Bosque, Océano, Arena, Noche und die
   Branchenthemen Botica, Glaciar, Pasarela, Taller, Obra und Mercado.
3. **Marke**: angezeigter Name und Logo (PNG, JPEG oder WebP bis 150 KB;
   SVG wird nicht akzeptiert, weil es Code enthalten kann).
4. **Farben** (Haupt-, Akzentfarbe, Seitenmenü, Hintergrund, Karten, Text),
   **Schrift und Form** (Schriftart, Schriftgröße 0.85× bis 1.6×, Eckenrundung)
   und **Dichte** (bequem für Touchscreens und Handschuhe, oder kompakt).
5. Die **Vorschau** ändert sich sofort. **Erscheinungsbild speichern** speichert
   die Einstellung `ui.theme`; ist eine Farbe nicht lesbar (Kontrast unter
   4.5:1, WCAG AA), wird der Button deaktiviert und nennt die Farbe.

Die Branchenthemen sind in ihren Handbüchern zu sehen: [Apotheke](farmacia.md),
[Kühlkette](frio.md), [Mode](moda.md) und [Autoteile](refacciones.md).

**Themenpaket (Datei .json):** Auf derselben Seite lädt **Design-Paket** eine
Datei, die eine Designerin oder eine KI erstellt hat, prüft sie (Kontrast,
Fokus, Größen am Handscanner, Warnungen) und bietet **Nur auf diesem Gerät
testen** oder **Paket für alle speichern** (Einstellung `ui.theme_package`).
Wie man es baut und was sich ändern lässt: [Handbuch zu Themen](../temas.md).

### 12.2 RF-Seiten, ohne den Ablauf zu brechen

```mermaid
flowchart LR
  A(["RF-Seiten"]) --> B["Umsortieren, Texte, Standardwerte,<br/>ausblenden, Mehr Angaben"]
  B --> C["Überprüfen"]
  C --> D{"Blendet sie eine Pflichtangabe ohne<br/>Wert aus oder erfindet ein Feld?"}
  D -->|ja| E["Wird mit Grund abgelehnt"]
  E --> B
  D -->|nein| F(["Speichern: der Handscanner nutzt sie"])
```

Auf derselben Seite, **RF-Seiten** (`ui.rf_variants`, pro Organisation oder
Lager): Schritte umsortieren, Texte ändern, Standardwerte setzen, optionale
Schritte ausblenden und Scannen erzwingen. **Überprüfen** vor **Speichern**.
Abgelehnt wird eine Variante, die eine Pflichtangabe ohne Standardwert
ausblendet oder ein Feld erfindet.

```json
[ { "flow": "pick", "title": "Surtir (solo escaneo)", "requireScan": true,
    "steps": [ { "field": "sku" }, { "field": "locationCode" }, { "field": "lotCode", "hidden": true } ] } ]
```

Eine Variante kann außerdem einen optionalen Schritt hinter **Mehr Angaben**
legen (`"extra": true`) oder ihn in den normalen Weg holen (`"extra": false`)
und die Meldung ändern, die der Handscanner am Ende zeigt (`"done"`, mit
`{campo}` aus dem Erfassten, `{task.campo}` aus der Aufgabe und
`{result.campo}` aus der Antwort des Servers; was zwischen `[ ]` steht, entfällt,
wenn eine Angabe fehlt). Eine Pflichtangabe darf nicht hinter **Mehr Angaben**
liegen.

```json
[ { "flow": "move", "done": "Listo: {qty} de {sku} a {toLocationCode}.",
    "steps": [ { "field": "lotCode", "extra": true } ] } ]
```

### 12.3 Abkürzungen am Handscanner (weniger Seiten und Tastendrücke)

```mermaid
flowchart LR
  A(["Schritt im Ablauf"]) --> B{"Überspringt ihn eine Abkürzung?"}
  B -->|gilt nicht für den Artikel, Menge 1,<br/>nur eine Option, GS1| C["Wird von selbst beantwortet"]
  B -->|nein| D["Wird abgefragt"]
  C --> E(["Der Server prüft trotzdem"])
  D --> E
  A -.->|ohne Netz| F["Alle Schritte werden abgefragt"]
```

`ui.rf_speed` (pro Organisation oder Lager und pro Ablauf) entscheidet, welche
Schritte von selbst übersprungen werden. Keine Abkürzung entfernt Prüfungen:
Der Server prüft alles wie sonst. Die Tabelle mit Seiten und Tastendrücken
jedes Ablaufs, ohne und mit Abkürzungen, steht im Benutzerhandbuch
(Abschnitt 6.3).

| Abkürzung | Was sie tut | Ab Werk |
|---|---|---|
| `skipIrrelevant` | Charge, MHD, Seriennummer, tatsächliches Gewicht und Temperatur nur, wenn der Artikel sie führt; beim Kommissionieren die Charge nur, wenn die Aufgabe eine vorgibt; den Grund für einen anderen Lagerplatz nur, wenn ein anderer gescannt wurde; bei der Prüfung die Mengen nur, wenn der Prüfentscheid teilweise ist. | ja |
| `extrasOnDemand` | Ausnahmeangaben (Schaden, Einheit, LPN beim Wareneingang, Notizen, Status) hinter dem Button **Mehr Angaben**. | ja |
| `gs1` | Ein GS1-128-Etikett füllt Artikel, Charge, MHD, Seriennummer und Menge (und die SSCC als LPN) mit einem Scan. | ja |
| `qtyOneAuto` | Verlangt die Aufgabe 1 Stück, reicht der Scan des Artikels. | ja |
| `skipPrefilledQty` | Übernimmt die Menge der Aufgabe ohne eigene Seite; eine Teilmenge geht über **Mehr Angaben**. | nein; ja bei Einlagern |
| `autoSingleChoice` | Eine Auswahl mit nur einer Option wird von selbst beantwortet (Bestätigungen nie). | ja |
| `chainNextTask` | Nach dem Abschluss einer Aufgabe ist die nächste der Route schon übernommen. | ja |

```json
{ "chainNextTask": true,
  "flows": { "pick": { "qtyOneAuto": false }, "putaway": { "skipPrefilledQty": false } } }
```

Beispiele: In der Apotheke, wo jedes Stück bestätigt wird, schalte `qtyOneAuto`
für Kommissionieren aus; wenn bei dir die Leute die Reihenfolge ihrer Aufgaben
selbst wählen, schalte `chainNextTask` aus. Ohne Netz kann der Handscanner nicht
abfragen, was der Artikel führt, und fragt deshalb alle Schritte ab.

### 12.4 Terminal ohne Netz

```mermaid
flowchart LR
  A(["Das Signal bricht ab"]) --> B["Lokale Kopie von Abläufen und Aufgaben"]
  B --> C["Das Erfasste bleibt in der Warteschlange<br/>mit seinem Idempotenzschlüssel"]
  C --> D["Netz ist zurück: wird von selbst gesendet"]
  D --> E{"Hat jemand anderes die Aufgabe übernommen?"}
  E -->|nein| F(["Genau einmal übernommen"])
  E -->|ja| G(["Konflikt: mit der Schichtleitung klären"])
```

Das Terminal (PWA) speichert eine Kopie der Abläufe und der zugewiesenen
Aufgaben. Bricht das Signal ab, arbeitet der Mitarbeiter weiter: Was er erfasst,
bleibt in der Warteschlange des Geräts (**Du → Nicht gesendet**) mit seinem
Idempotenzschlüssel und wird von selbst gesendet, sobald das Netz zurück ist,
ohne doppelt zu buchen. Hat eine andere Person dieselbe Aufgabe übernommen,
erscheint „Konflikt beim Synchronisieren“, es wird kein Bestand bewegt, und der
Eintrag bleibt unter Nicht gesendet, um ihn mit der Schichtleitung zu klären.

### 12.5 Ablauf-Designer: die Abläufe des Handscanners ansehen und ändern

Im Menü **Ablauf-Designer** (Berechtigung `view.flows` zum Ansehen, `flow.edit`
zum Speichern von Entwürfen und `flow.publish` zum Veröffentlichen) wird jeder
Ablauf des Handscanners als Diagramm gezeigt: von oben nach unten der Start,
jede Seite, der Befehl, der gesendet wird, und die grüne Erfolgsmeldung. Unter
jeder Seite steht, ob sie übersprungen werden kann, ob sie nur unter einer
Bedingung erscheint, ob sie hinter **Mehr Angaben** liegt oder ob sie mit der
Aufgabe verglichen wird. Das Diagramm kommt aus derselben Engine, die den
Handscanner steuert: Was du siehst, passiert auch in der Lagerhalle.

```mermaid
flowchart TD
  A(["Ablauf-Designer"]) --> B["Ablauf und Ebene wählen:<br/>Organisation oder Lager"]
  B --> C["Schritte hinzufügen, entfernen, verschieben oder einrichten"]
  C --> D["Wird beim Bearbeiten laufend geprüft<br/>(flow.validate)"]
  D --> E{"Gibt es Fehler?"}
  E -->|ja| F["Werden am Schritt<br/>mit Grund markiert"]
  F --> C
  E -->|nein| G["Probelauf mit Testdaten<br/>(speichert nichts)"]
  G --> H["Entwurf speichern<br/>(der Handscanner ändert sich nicht)"]
  H --> I{"Gibt es Warnungen?"}
  I -->|ja| J["Warnungen geprüft"]
  I -->|nein| K
  J --> K{"Verlangt die Einstellung eine Freigabe?"}
  K -->|ja| L["Eine andere Person gibt<br/>unter Freigaben frei"]
  K -->|nein| M
  L --> M(["Veröffentlicht: der Handscanner nutzt ihn,<br/>seine Dokumentation wird neu erzeugt"])
  M -.->|etwas ging schief| N(["Versionen → Zu dieser zurück<br/>oder zurück zum Standard ab Werk"])
```

Was du an jedem Schritt im Diagramm tun kannst:

- **+ Schritt hinzufügen** zwischen zwei Schritten: Du wählst das Feld des
  Befehls (die Liste zeigt schon, welche Pflicht sind), den Text, den die
  Person sieht, und die Art (scannen, Zahl, Text, Datum oder auswählen).
- **Nach oben** und **Nach unten** verschieben den Schritt (Ziehen geht auch).
  Mit Tastatur: Tab bis zum Button und Enter; der Screenreader sagt die neue
  Position an.
- **Einrichten**: ob er übersprungen werden kann, vorgeschlagener Wert, wann er
  abgefragt wird (zum Beispiel „wenn der Artikel Chargen führt“ oder „wenn die
  beschädigte Menge größer als null ist“), mit der Aufgabe vergleichen oder aus
  ihr vorschlagen, hinter **Mehr Angaben**, doppelt erfassen und eine
  **Prüfung am Handscanner** (Format mit einem regulären Ausdruck, Minimum,
  Maximum, Höchstlänge und die Meldung, wenn es nicht passt).
- **Entfernen**.
- Oben: der Name am Handscanner, das Symbol, **der Befehl, der am Ende
  aufgerufen wird** (aus den registrierten, die vom Handscanner aus nutzbar
  sind), die Abschlussmeldung, Scannen erzwingen, den Ablauf ausblenden und die
  **eigenen Regeln**, die dieser Ablauf nutzt.

Was vor dem Speichern geprüft wird (jedes Problem nennt den Schritt):

| Prüfung | Beispiel für das, was anhält | Stufe |
|---|---|---|
| Jedes Feld, das der Befehl verlangt, wird erfasst oder hat einen Wert | „Scanne den Ziel-Lagerplatz“ aus Umlagern entfernen | Fehler |
| Der Befehl kennt jedes Feld | Ein Schritt „Wagen“ in Umlagern | Fehler |
| Typen und Werte, wie der Befehl sie prüft | Menge als Text; eine Option „halb“, wo nur beladen oder leer erlaubt ist; ein ungültiger vorgeschlagener Wert | Fehler |
| Keine unerreichbaren Schritte und keine Schleifen ohne Ausgang | Ein Schritt, der von „beschädigt > 0“ abhängt, steht vor der Erfassung der beschädigten Menge | Fehler |
| Scans, die eine physische Prüfung sind | Einen Standardwert für „Scanne den Lagerplatz“ beim Kommissionieren setzen | Fehler, außer du markierst es unter **Entfernte Scans** mit Grund |
| Anzahl der Schritte | Ein zusätzlicher Pflichtschritt in Umlagern erhöht von 4 auf 5 Seiten | Warnung |
| Eingebundene eigene Regeln | Eine Regel „Beim Kommissionieren“ im Ablauf Umlagern; eine pausierte Regel | Fehler oder Warnung |
| Konflikte | Ein anderer Ablauf mit demselben Namen im Lager; jemand hat eine andere Version gespeichert, während du bearbeitet hast; eine Variante unter Anpassen für denselben Ablauf; Lager mit eigenem Design | Fehler oder Warnung |

**Probelauf**: Gib ein, was die Person erfassen würde, und tippe auf
**Probelauf**. Du siehst die Seiten, die erscheinen würden (welche sich von
selbst beantworten und welche übersprungen werden), und was der Server beim
Senden des Befehls antworten würde, ohne etwas zu speichern (`flow.rehearse`
nutzt den Probelauf `dryRun` des Busses). Für Abläufe mit Aufgabe gib die ID
einer Testaufgabe an; für die Annahme die ID des offenen Wareneingangs.

**Versionen**: Jedes Speichern ist eine neue Version; nichts wird gelöscht.
Veröffentlichen zieht die vorige Version zurück. **Zu dieser zurück**
veröffentlicht eine alte Version erneut (als neue Version, damit sich der
Verlauf der Reihe nach liest), und **Zurück zum Standard ab Werk** zieht die
veröffentlichte zurück. Was für ein Lager veröffentlicht ist, hat Vorrang vor
dem der Organisation, und das wiederum vor dem ab Werk. Hatte der Ablauf eine
Variante unter Anpassen (12.2), gilt sie nicht mehr, solange ein Design
veröffentlicht ist.

Wenn eine andere Person das Veröffentlichen oder Zurückkehren freigeben soll,
aktiviere die Einstellung `flows.publish_requires_approval` (Abschnitt 6).

**Assistent Schritt für Schritt**: für Leute ohne technischen Hintergrund. Vier
Schritte mit einfachen Fragen (welcher Ablauf, was du tun willst, die Details
und prüfen). Was er zusammenstellt, wird als Entwurf gespeichert;
veröffentlicht wird im Editor.

**Dokumentation**: Der Reiter **Dokumentation** liefert die Seite des Ablaufs,
der heute aktiv ist (Seiten, Notizen und Mermaid-Diagramm). Sie entsteht beim
Veröffentlichen von selbst; kopiere sie in dein internes Handbuch. Die Abläufe
ab Werk stehen in der [Referenz der Abläufe](../../../referencia/flujos-rf.md),
erzeugt mit derselben Engine.

Ein neuer Ablauf (zum Beispiel „In Quarantäne umlagern“) wird mit dem
Assistenten angelegt („Einen neuen Ablauf auf dieser Basis anlegen“): Seine ID
beginnt mit `x_`, und er übernimmt Aufgabe und vorherigen Schritt des Ablaufs,
auf dem er basiert.

Leitfaden mit einem Screenshot jeder Funktion (Liste, Diagramm, hinzufügen,
verschieben, Prüfung, Entwurf, veröffentlichen, Versionen und zurückkehren,
Makros, Texte und die Prozesse des Systems), wer was darf, und bewährte
Praktiken: [Handbuch zum Designer](../disenador.md).

### 12.6 Befehle über die Oberfläche: Makros und Texte

Im selben Designer:

- **Zusammengesetzte Befehle (Makros)**: verketten vorhandene Befehle in
  Reihenfolge und in einem einzigen Vorgang (schlägt ein Schritt fehl, bleibt
  nichts halb erledigt). Jede Angabe eines Schritts ist ein fester Wert, eine
  Angabe, die beim Ausführen abgefragt wird, oder etwas, das ein vorheriger
  Schritt zurückgegeben hat. Sie werden geprüft, gespeichert, veröffentlicht und
  zurückgenommen wie die Abläufe (`macro.validate`, `macro.save_draft`,
  `macro.publish`, `macro.rollback`) und mit `macro.run` ausgeführt (mit
  Probelauf). Nicht zugelassen sind Befehle, die löschen, archivieren oder
  korrigieren, solche, die eine Freigabe verlangen (in einem Makro würde diese
  Freigabe übersprungen), und solche der Administration oder Sicherheit. Wer das
  Makro ausführt, braucht die Berechtigung für jeden Befehl, den es aufruft.
- **Texte der Befehle**: ändert die Beschriftung, die Beschreibung und einen
  Hilfetext, die in der App zu sehen sind (nur Text, ohne HTML und ohne Links),
  mit `command_text.publish`; zurück geht es mit `command_text.rollback`. Was der
  Befehl tut, ändert sich nicht.
- **Berechtigungen jedes Befehls pro Rolle**: werden bereits unter **Rollen
  und Berechtigungen** geändert (Abschnitt 5.1).

```mermaid
flowchart LR
  A(["Makro"]) --> B["Schritt 1: vorhandener Befehl<br/>mit festen oder abgefragten Angaben"]
  B --> C["Schritt 2: nutzt, was Schritt 1 zurückgab"]
  C --> D{"Schlägt ein Schritt fehl?"}
  D -->|ja| E(["Nichts bleibt halb erledigt"])
  D -->|nein| F(["Erledigt, im Audit-Log"])
```

### 12.7 Was sich über die Oberfläche ändern lässt und was nur per Datei

| Was | Über die Oberfläche | Nur per Datei (Code) |
|---|---|---|
| Schritte, Reihenfolge, Texte, vorgeschlagene Werte, Bedingungen und Prüfung der Abläufe am Handscanner | Ablauf-Designer (und die Varianten unter Anpassen) | — |
| Befehl, den ein Ablauf aufruft | Designer, aus den registrierten | Ein neuer Befehl |
| Abkürzungen am Handscanner | Einstellungen (`ui.rf_speed`) | — |
| Geschäftsregeln ohne Code | Eigene Regeln | Regeln, die eigene Berechnungen brauchen (Abschnitt 9.11) |
| Spalten, Filter und Sortierung der Tabellen | Gespeicherte Ansichten (persönlich und pro Rolle) | — |
| Eigene Felder | Eigene Felder | — |
| Sichtbare Beschriftung und Beschreibung eines Befehls | Designer → Texte der Befehle | — |
| Vorhandene Befehle verketten | Designer → Zusammengesetzte Befehle | Neue Logik, Berechnungen, Bedingungen oder Schleifen |
| Berechtigungen pro Rolle | Rollen und Berechtigungen | — |
| Thema und Erscheinungsbild | Anpassen → Erscheinungsbild und Themenpaket | Neue Komponenten |
| Logik eines Befehls (was er prüft, was er bewegt) | — | Schicht `local` (`apps/server/src/local/`) oder ein neues Modul; siehe technisches Handbuch 3.3 und 17 |

Über die Oberfläche wird nie Code ausgeführt: Alles, was gespeichert wird, sind
Daten, die der Server gegen die vorhandenen Befehle prüft.

### 12.8 Bewährte Praktiken für Änderungen

```mermaid
flowchart LR
  A(["Änderung"]) --> B["In test oder dev:<br/>Entwurf und Probelauf"]
  B --> C["In einem Pilotlager veröffentlichen"]
  C --> D["Eine Schicht in der Lagerhalle"]
  D --> E{"Hat es funktioniert?"}
  E -->|nein| F["Zurückkehren"]
  E -->|ja| G["Für die Organisation veröffentlichen<br/>oder das Paket in Produktion bringen"]
```

- **Teste zuerst außerhalb der Produktion.** Entwirf und probiere in der
  Testumgebung; die veröffentlichten Designs reisen im Konfigurationspaket mit
  (Abschnitt `disenos`, siehe [Handbuch zu den Umgebungen](../ambientes.md)).
- **Eine Änderung nach der anderen**, mit einer Notiz, die sagt warum (erscheint
  unter Versionen).
- **Fang mit einem Lager an** und veröffentliche für die ganze Organisation,
  wenn es in der Lagerhalle funktioniert hat.
- **Entferne keine physischen Scans**, außer du hast eine andere Möglichkeit,
  das Richtige zu prüfen; tust du es doch, steht der Grund im Audit-Log.
- **Achte auf die Anzahl der Schritte**: Jede zusätzliche Seite bezahlst du bei
  jeder Aufgabe. Leg seltene Angaben lieber hinter **Mehr Angaben**.
- **Namen**: neue Abläufe `x_` + was sie tun, kleingeschrieben
  (`x_recibir_frio`, `x_mover_a_cuarentena`); Makros mit Verb und Objekt
  (`recibir_y_acomodar`); Texte der Befehle mit dem Verb vorne („Stück
  umlagern“, „Fehlmenge melden“). Ein neuer Name verwendet nie den eines
  bestehenden Ablaufs. Befehle im Code folgen `modulo.accion` auf Englisch
  (technisches Handbuch 17.1).
- **Aktiviere die Freigabe** (`flows.publish_requires_approval`), wenn mehrere
  Personen Abläufe gestalten.

---

## 13. Integrationen und Migration

![Migration](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/migracion.png?raw=true)

### 13.1 Migration per Datei

```mermaid
flowchart TD
  A(["Migration: Schritt wählen"]) --> B["Vorlage herunterladen"]
  B --> C["Datei hochladen"]
  C --> D{"Bekannte Spalten?"}
  D -->|nein| E["Wird abgelehnt, oder eine Spalten-<br/>zuordnung wird gespeichert"]
  E --> C
  D -->|ja| F["Paket anlegen und prüfen:<br/>jede Zeile im Probelauf"]
  F --> G{"Zeilen mit Fehler?"}
  G -->|ja| H["Datei korrigieren"]
  H --> C
  G -->|nein| I["Übernehmen"]
  I --> J{"Ist es Anfangsbestand?"}
  J -->|ja| K["Eine andere Person gibt frei"]
  J -->|nein| L(["Übernommen"])
  K --> L
  L -.->|Zurücksetzen, mit Freigabe| M(["Gegenbewegungen; archiviert<br/>und storniert das Geladene"])
```

**Daten → Migration**. Reihenfolge: Lager → Mandanten → Partner → Klassen → Zonen →
Lagerplätze → Artikel → Nachschubregeln → Anfangsbestand → Lieferavis →
Aufträge (`view.import_plan`).

1. Lade die Excel- oder CSV-Vorlage des Schritts herunter (sie stammt aus
   demselben Schema, das den Befehl prüft: Sie läuft nicht auseinander).
2. Lade die Datei hoch; unbekannte Spalten werden abgelehnt. Hat deine Datei
   andere Überschriften, speichere die Zuordnung mit `import.column_map_save`,
   um sie wiederzuverwenden.
3. **Paket anlegen und prüfen** (`import.create`): Jede Zeile läuft im Probelauf.
4. **Übernehmen** (`import.apply`); den Anfangsbestand gibt eine andere Person frei.
5. **Zurücksetzen** (`import.revert`, mit Freigabe): bucht den Bestand mit
   Gegenbewegungen zurück, archiviert Artikel und Lagerplätze und storniert
   Aufträge.

Details: [`docs/migracion.md`](../../migracion.md).

### 13.2 Externe Systeme

```mermaid
flowchart TD
  A(["endpoint.create: Signatur und Name<br/>der Variablen mit dem Geheimnis"]) --> B["mapping.publish und mapping.test"]
  B --> C["webhook.subscribe"]
  C --> D(["Nachrichten kommen an"])
  D --> E{"Gültige Signatur und neue Nachricht?"}
  E -->|nein| F["Abgelehnt, oder es kommt<br/>das ursprüngliche Ergebnis zurück"]
  E -->|ja| G{"Gibt es Zuordnung und Stammdaten?"}
  G -->|nein| H["Braucht Prüfung"]
  H --> I["Zuordnung korrigieren oder anlegen<br/>und erneut verarbeiten"]
  I --> G
  G -->|ja| J(["Führt einen Befehl aus"])
```

![Integrationen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/integraciones.png?raw=true)

1. `endpoint.create`: Code, Name, ob eine Signatur verlangt wird, und der
   **Name der Umgebungsvariablen**, in der das Geheimnis liegt (`secretEnv`; das
   Geheimnis steht nie in der Datenbank oder im Repo), API-Schlüssel und, für
   EDI, die X12-IDs.
2. `mapping.publish`: wie jeder Nachrichtentyp in einen Befehl übersetzt wird
   (versioniert); `mapping.test` testet ihn mit einem Beispiel. EDI fertig:
   `mapping.install_x12_defaults` (940 Auftrag, 943 Lieferavis).
3. `webhook.subscribe`: wohin jedes Ereignis gemeldet wird, als JSON oder X12
   (944, 945, 856, 846).
4. **Daten → Integrationen** zeigt jede Nachricht mit ihrem Status und dem
   erzeugten Befehl; eine fehlgeschlagene wird nach Korrektur der Zuordnung oder
   Anlage des Artikels erneut verarbeitet (`integration.reprocess`).

Details: [`docs/integraciones.md`](../../integraciones.md).

### 13.3 Externe Geräte: registrieren, testen und den Token erneuern

```mermaid
flowchart TD
  A(["device.register: Lager, Code,<br/>Typ und Protokoll"]) --> B{"Enthält die Konfiguration<br/>Passwörter oder Schlüssel?"}
  B -->|ja| X["Wird abgelehnt: die gehören ins Gateway"]
  B -->|nein| C["Token aad_ nur ein einziges Mal:<br/>ins Gateway oder Gerät kopieren"]
  C --> D["Testen: bis zu 10 s"]
  D --> E{"Ergebnis"}
  E -->|hat geantwortet| F(["Verbunden"])
  E -->|nicht abgeholt| G["Prüfen, ob das Gateway läuft<br/>und der Token stimmt"]
  E -->|Grund vom Gerät| H["Beheben: zum Beispiel<br/>keine Etiketten"]
  G --> D
  H --> D
  F -.->|Token gesehen oder Gateway-Wechsel| I["Token erneuern, mit oder ohne Übergangszeit"]
  F -.->|Sorter, Roboter oder Bestätigung zu spät| J["Ausnahme: beheben und abschließen"]
  F -.->|außer Betrieb| K(["Archivieren: Token ungültig,<br/>Aufträge storniert"])
```

Ein **Gerät** ist alles, was sich von außerhalb der App mit dem WMS verbindet:
stationärer Scanner oder Ringscanner, Etikettendrucker, Waage, RFID-Leser,
Förderband oder Sorter, Sprachsystem, Lichtmodul (Pick-to-Light) oder
Roboterflotte. Registrieren gehört zur Administration (Berechtigung
`device.manage`); die Schichtleitung kann sie ansehen und ihre Ausnahmen
bearbeiten (`device.view`, `device.resolve`).

**Ein Gerät registrieren** (`device.register`):

1. Wähle das **Lager**, einen kurzen **Code** (zum Beispiel `BAS-EMP-01`) und
   einen Namen, den die Leute in der Halle wiedererkennen („Waage Packtisch 1“).
2. Wähle den **Typ** (Scanner, Drucker, Waage, RFID, Förderband, Sorter,
   Sprache, Lichter, Roboter oder anderes) und **wie es sich verbindet**
   (Protokoll: TCP, seriell, MQTT, OPC UA, Modbus TCP, HTTP, VDA 5050 …). Wenn
   du das Protokoll nicht kennst, sagen es dir der Lieferant des Geräts oder die
   Technik, die das Gateway betreut.
3. Konfiguration: nur Verbindungsdaten, die nicht geheim sind (IP, Port,
   Spur, Modus). Trag **nie** Passwörter oder Schlüssel ein: Das System lehnt
   sie ab; sie gehören in die Umgebungsvariablen des Gateways.
4. Optional: **zugewiesener Mitarbeiter** (ein Ringscanner oder die Waage an
   seinem Tisch schicken, was sie lesen, an den Handscanner dieser Person),
   **Station** (der Lagerplatz, an dem es steht, zum Beispiel `PACK-01`) und
   **Gateway** (wenn ein Gateway mehrere Geräte mit einem einzigen Token anbindet).
5. Beim Speichern erscheint der **Token** des Geräts (beginnt mit `aad_`). **Er
   wird nur ein einziges Mal angezeigt**: Kopiere ihn sofort ins Gateway oder
   ins Gerät. Geht er verloren, lässt er sich nicht wiederherstellen: Erneuere ihn.

**Testen.** Der Button **Testen** auf der Seite Geräte (und Schritt 5 des
Assistenten) schickt einen Testauftrag (`device.test`) und wartet bis zu 10
Sekunden auf die Antwort: „Das Gerät hat geantwortet: Es ist verbunden“, oder es
sagt dir, ob er nicht abgeholt wurde (prüfe, ob das Gateway läuft und den
richtigen Token hat), ob er empfangen, aber nicht beantwortet wurde, oder
welchen Grund das Gerät gemeldet hat (zum Beispiel ein Drucker „keine
Etiketten“). Der Test eines Druckers fragt seinen Status ab; er druckt nicht.

**Den Token erneuern** (`device.rotate_token`): wenn du das Gateway wechselst,
jemand den Token gesehen hat, oder nach Kalender (empfohlen: alle 6 Monate). Mit
`graceMinutes: 0` ist der alte Token sofort ungültig; mit zum Beispiel
`graceMinutes: 30` gilt der alte noch eine halbe Stunde, damit du ihn
austauschen kannst, ohne den Betrieb anzuhalten. Auch der neue wird nur ein
einziges Mal angezeigt.

**Welches Gerät jeder Ort nutzt** (mehrstufige Einstellungen, Abschnitt 7):

| Einstellung | Wofür | Wo sie gesetzt wird |
|---|---|---|
| `devices.print_on_pack_close` und `devices.label_printer` | Das Etikett beim Schließen des Kartons drucken, und auf welchem Drucker | Lager, Zone, Station (Lagerplatz) oder Mandant |
| `devices.sorter` und `devices.sorter_lanes` | Ausgangssorter und Spur pro Spediteur (`{"DHL": "3", "*": "9"}`; ohne Spur geht es nach `EXC`) | Lager oder Zone |
| `devices.light_module` | Lichter, die beim Freigeben der Kommissionierung angehen | Zone oder Lagerplatz |
| `devices.robot_fleet` | Roboter, die Nachschub, Einlagerung und Bewegungen aus dieser Zone erledigen | Lager oder Zone |
| `devices.ack_timeout_seconds` | Wie lange gewartet wird, bis ein Gerät einen Auftrag bestätigt (standardmäßig 120 s) | Organisation oder Lager |

**Ausnahmen.** Wenn der Sorter einen Karton nicht ausschleusen konnte, ein
Roboter einen Fehler meldet oder ein Gerät einen Auftrag nicht rechtzeitig
bestätigt hat, erscheint eine Ausnahme in `view.device_exceptions` (und das
Ereignis `device.alert`, um per Webhook zu benachrichtigen). Bearbeite sie und
schließe sie mit dem, was getan wurde (`device.exception_resolve`).

**Aktivität.** `view.device_activity` zeigt jedes empfangene Ereignis und jeden
Auftrag (in der Warteschlange, gesendet, bestätigt, abgelaufen) mit seinem
Ergebnis. Es wird nur angehängt: Niemand kann etwas ändern oder löschen.

**Außer Betrieb nehmen** (`device.archive`, mit Grund): Der Token ist sofort
ungültig, und offene Aufträge werden storniert. Gelöscht wird nichts.

**RFID-Etiketten für Paletten.** Damit ein RFID-Gate eine ganze Palette
erkennt, schreib ihren EPC mit `lpn.epc_set` in die LPN. Artikel mit
SGTIN-96-Etikett werden über ihre GTIN von selbst erkannt (derselbe Barcode wie
beim Artikel).

### 13.4 Externe Geräte über die Oberfläche (Scanner, Drucker, Waagen, RFID, Förderbänder, Sprache, Lichter, Roboter)

```mermaid
flowchart LR
  A(["Daten → Geräte → Verbinden"]) --> B{"Wie verbindet es sich?"}
  B -->|Tastatur, USB oder Ring| C["Im Browser des Handscanners,<br/>ohne etwas zu installieren"]
  B -->|Drucker, Netzwerkwaage,<br/>RFID, Förderband, Sprache, Roboter| D["Assistent: registrieren und<br/>gateway.yaml fertig"]
  B -->|System eines anderen Herstellers| E["Geräte-API mit seinem Token"]
  D --> F["Testen"]
  E --> F
  F --> G(["Status: verbunden,<br/>kein Signal oder archiviert"])
```

**Daten → Geräte** (Abfrage `view.devices`). Was jede Aktion tut, steht in
13.3; hier, wo sie auf der Seite zu finden ist.

- **Gerät verbinden** öffnet einen Assistenten mit fünf Schritten für Leute
  ohne technischen Hintergrund: was es ist, wie es sich verbindet (einfache
  Fragen, die das Protokoll auswählen), Mindestangaben, registrieren (der Token
  wird nur ein einziges Mal angezeigt und, wenn das Gerät ein Gateway nutzt, der
  Block für `gateway.yaml` zum Kopieren) und testen. Die vollständige
  Anleitung, mit dem, was zu prüfen ist, wenn etwas nicht klappt, steht unter
  [Ein Gerät verbinden](../equipos/conectar-un-equipo.md). Scanner als
  Tastatur, per USB (WebHID) oder als Ring (Web Bluetooth) und USB-Waagen
  (WebSerial) werden im Browser des Handscanners oder des Computers verbunden,
  ohne etwas zu installieren; die übrigen laufen über das Gateway
  ([Handbuch zu den Geräten](../equipos/README.md)) oder, bei Systemen anderer
  Hersteller, über die Geräte-API mit ihrem Token.
- Die Liste zeigt den **Status** jedes Geräts (*Verbunden*, wenn es in den
  letzten 2 Minuten ein Signal geschickt hat, *Kein Signal*, *Im Browser*,
  *Archiviert*) und sein letztes Signal. **Ansehen** öffnet die Details mit
  **Testen**, **Token erneuern**, **Archivieren** und der **Letzten Aktivität**
  (`view.device_activity`): was das Gerät geschickt hat und welche Aufträge es
  bekommen hat, mit Ergebnis.

Berechtigungen: `device.view`, um die Seite und die Aktivität zu sehen (hat die
Rolle Schichtleitung); `device.manage`, um zu verbinden, zu testen, den Token zu
erneuern und zu archivieren (Administration). Testen ohne Erneuern und
Archivieren ist keine eigene Berechtigung: Soll eine Schichtleitung Geräte
testen, bitte die Administration darum oder gib ihr `device.manage` im Wissen,
dass sie dann auch erneuern und archivieren kann.

### 13.5 Terminalmodus: Handscanner mit VT100/VT220-Emulator (SSH oder Telnet)

Viele robuste oder ältere Handscanner haben keinen Browser: Sie bringen einen
**Terminalemulator** mit (VT100/VT220, über Telnet oder SSH), mit Bildschirmen
von 20×16, 16×8, 40×8 oder 80×24 Zeichen und physischer Tastatur. Für sie gibt
es den **Terminalmodus**: einen eigenen Dienst, der wie jeder andere Client mit
dem WMS spricht und ihnen **dieselben Abläufe** zeigt wie der Handscanner im
Browser. Du musst dich nicht entscheiden: Beide Wege laufen nebeneinander, und
jeder Handscanner nutzt den, den er kann.

- **Dieselben Abläufe.** Das Terminal liest die Abläufe aus `view.rf_flows`
  (die ab Werk, mit deinen Änderungen unter **Anpassen → RF-Seiten** und denen,
  die du im **Ablauf-Designer** veröffentlichst) und entscheidet jeden Schritt
  mit derselben Engine wie der Handscanner im Browser. Ein neuer Ablauf
  erscheint, sobald man ins Menü zurückkehrt.
- **Dieselben Prüfungen.** Jeder Befehl läuft über den Server, mit
  Berechtigungen, eigenen Regeln (auch denen, die eine zusätzliche Angabe
  verlangen), Audit-Log und Freigaben. Abkürzungen gibt es keine: Das Terminal
  ist nur ein weiterer Client.
- **Ohne Doppelbuchung.** Jeder Befehl trägt seinen Idempotenzschlüssel. Bricht
  das Signal mitten in einer Aufgabe ab, wird die Sitzung gespeichert, und die
  Person setzt sie bei der nächsten Anmeldung fort; ein Befehl ohne Antwort wird
  mit demselben Schlüssel erneut versucht.

```mermaid
flowchart LR
  P1["Handscanner mit Emulator<br/>VT100/VT220"] -->|"SSH verschlüsselt, Port 2222"| T["Terminaldienst<br/>(Docker-Profil terminal)"]
  P2["Alter Handscanner ohne SSH<br/>(nur isoliertes Netz)"] -.->|"Telnet unverschlüsselt, ab Werk aus"| T
  T -->|"HTTP-API: Anmeldung, Abfragen<br/>und Befehle mit Idempotenz"| W["WMS-Server"]
  B["Handscanner mit Browser (PWA)"] -->|"HTTPS"| W
  W --> DB[("Datenbank")]
```

**1. Den Dienst starten.** Mit Docker Compose:

```bash
docker compose --profile terminal up -d
docker compose logs terminal   # zeigt den Fingerabdruck des Host-Schlüssels
```

Ohne das Profil `terminal` startet nichts, und es wird keine Variable verlangt.
Beim ersten Mal wird der **SSH-Host-Schlüssel** im Volume `terminal-llaves`
erzeugt. Notiere den **Fingerabdruck** aus dem Log (`SHA256:…`): Wenn sich ein
Handscanner zum ersten Mal verbindet, zeigt sein Emulator diesen Fingerabdruck,
damit du ihn akzeptierst. Meldet ein Handscanner eines Tages, dass sich der
Fingerabdruck geändert hat, und niemand hat den Schlüssel geändert, mach nicht
weiter: Es könnte ein Gerät sein, das sich als Server ausgibt.

Ohne Docker: `pnpm --filter @almacen/terminal start` mit den Variablen unten
(`TERMINAL_API_URL` zeigt auf das WMS).

**2. Den Handscanner konfigurieren.** Im Terminalemulator des Handscanners:

| Angabe | Wert |
|---|---|
| Protokoll | **SSH** (SSH2). Telnet nur, wenn der Handscanner kein SSH hat (siehe unten). |
| Host | Die Adresse des Servers, auf dem der Terminaldienst läuft |
| Port | `2222` (oder der in `TERMINAL_SSH_PUERTO` gesetzte) |
| SSH-Benutzer | Beliebig; oder das **Bildschirmprofil**: `20x16`, `16x8`, `40x8` oder `80x24` |
| SSH-Passwort | Leer, außer du legst `TERMINAL_SSH_CLAVE` fest (ein gemeinsames Passwort der Geräte) |
| Terminaltyp | VT100 oder VT220 |
| Zeichensatz | ASCII (oder UTF-8, wenn du Akzente eingeschaltet hast) |
| Scanner | Tastaturmodus mit Enter-Suffix (CR). Das GS-Trennzeichen von GS1-128 bleibt erhalten. |

Danach meldet sich die Person **mit ihrem WMS-Benutzer und -Passwort** auf dem
Bildschirm des Terminals an, genau wie im Browser. Die SSH-Schicht
verschlüsselt nur; wenn du eine zusätzliche Hürde willst, damit niemand Fremdes
bis zu diesem Bildschirm kommt, lege `TERMINAL_SSH_CLAVE` fest. Ein Benutzer mit
zweitem Faktor (MFA) gibt seinen 6-stelligen Code am Terminal ein; die
verpflichtende Passwortänderung erfolgt einmal im Browser.

**3. Bildschirmgröße.** Mit `TERMINAL_PERFIL=auto` (ab Werk) wird die Größe
genutzt, die der Handscanner meldet (SSH schickt sie beim Verbinden, Telnet mit
NAWS), und wenn er keine meldet, 80×24. Meldet ein Handscanner seine Größe
falsch, leg sie über den SSH-Benutzer fest (`20x16`, `16x8`, `40x8`, `80x24`)
oder für alle mit `TERMINAL_PERFIL`. Der Bildschirm überträgt nur, was sich
ändert: Ein Tastendruck sind etwa 15 Byte, ein Schrittwechsel etwa 80 bis 120,
nützlich bei langsamen Verbindungen.

**4. Tasten.** Ab Werk: F1 Hilfe, F2 überspringen, F3 zurück, F4 beenden, F5
mehr Angaben, F6 Ausnahmen, F7 Sprache, F9 Zählung beenden oder Wareneingang
abschließen, Ctrl-X abbrechen und Ctrl-L neu zeichnen, mit Ctrl-Kürzeln für
Handscanner ohne Funktionstasten (Tabelle
im [Benutzerhandbuch, 6.4](../usuario/estandar.md#64-handscanner-mit-terminalbildschirm-textmodus)).
Akzeptiert werden die Funktionstasten von VT100 (`ESC O P`), VT220 (`ESC [ 11 ~`) und
der Linux-Konsole. Zum Ändern:

```bash
TERMINAL_TECLAS="salir=F10,Ctrl-E;ayuda=F1"
```

Was du nicht nennst, bleibt gleich. Der Dienst startet nicht, wenn eine Taste
doppelt belegt ist, wenn sie vom Terminal genutzt wird (Enter, Tab, Löschen,
Ctrl-S und Ctrl-Q für Pause) oder wenn `salir` ohne Taste bleibt.

**5. Telnet (nicht empfohlen).** Telnet überträgt alles **unverschlüsselt**,
Passwörter eingeschlossen. Es ist **ausgeschaltet**. Schalte es nur für
Handscanner ohne SSH ein und nur in einem isolierten Netz (ein VLAN für
Handscanner ohne Zugang zu anderen Netzen):

```bash
TERMINAL_TELNET=true
TERMINAL_TELNET_PUBLICAR=0.0.0.0:2323   # ab Werk lauscht es nur auf diesem Computer
```

Beim Start mit eingeschaltetem Telnet warnt das Log mit *ATENCION: telnet esta
ENCENDIDO*. Plane, diese Handscanner durch Geräte mit SSH zu ersetzen.

**6. Grenzen und Zeiten.** Alle Handscanner im Terminalmodus erreichen das WMS
von der Adresse des Terminaldienstes aus, deshalb sieht das WMS sie als einen
einzigen:

- Erhöhe `RATE_LIMIT_PER_MINUTE` (ab Werk 600 pro Minute und Adresse): etwa
  30 pro aktivem Handscanner. Bei 40 Handscannern 1200.
- Erhöhe `LOGIN_RATE_LIMIT` (ab Werk 20 Anmeldungen alle 15 Minuten pro
  Adresse): Beim Schichtwechsel melden sich viele Leute gleichzeitig an. Bei 40
  Personen 60.
- Der Schutz gegen das Erraten von Passwörtern geht nicht verloren: Der
  Terminaldienst begrenzt die Fehlversuche **pro Handscanner**
  (`TERMINAL_INTENTOS_MAX`, 10 alle 15 Minuten), trennt eine Verbindung nach 5
  Fehlversuchen, und das WMS sperrt das Konto weiterhin nach mehreren Versuchen.

| Variable | Ab Werk | Was sie tut |
|---|---|---|
| `TERMINAL_SSH_PUERTO` | 2222 | SSH-Port |
| `TERMINAL_PERFIL` | auto | `auto`, `20x16`, `16x8`, `40x8` oder `80x24` |
| `TERMINAL_ACENTOS` | false | `true` überträgt Akzente und ñ (UTF-8); ab Werk nur ASCII |
| `TERMINAL_IDIOMA` | es-MX | Sprache, mit der der Handscanner startet, bevor sich jemand anmeldet: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT` oder `de`. Bei der Anmeldung übernimmt er die Sprache aus dem Konto der Person (oder die der Plattform, siehe [5.7](#57-sprache-der-plattform-und-jeder-person)). Jede Person ändert sie mit F7, und sie wird in ihrem Konto gespeichert. Auf Chinesisch und Japanisch wird der Bildschirm in UTF-8 übertragen, auch wenn `TERMINAL_ACENTOS` aus ist |
| `TERMINAL_SONIDO` | true | Piepton (BEL) bei Fehlern und Warnungen |
| `TERMINAL_INACTIVIDAD_MIN` | 10 | Minuten ohne Tastendruck, bevor die Verbindung getrennt wird (0 = nie) |
| `TERMINAL_RETOMA_MIN` | 30 | Minuten, die die laufende Aufgabe gespeichert bleibt, wenn das Signal abbricht; danach wird die Aufgabe freigegeben und die Sitzung beendet |
| `TERMINAL_INTENTOS_MAX` | 10 | Fehlgeschlagene Anmeldeversuche pro Handscanner alle 15 Minuten |
| `TERMINAL_TECLAS` | (leer) | Tastenänderungen |
| `TERMINAL_SSH_CLAVE` | (leer) | Gemeinsames SSH-Passwort der Geräte (optional) |
| `TERMINAL_SSH_LLAVE` oder `TERMINAL_SSH_LLAVE_ARCHIVO` | Datei im Volume | Host-Schlüssel: als Text (Secret-Manager) oder als Datei außerhalb des Repositorys |
| `TERMINAL_TELNET` | false | Schaltet Telnet ein (unverschlüsselt) |
| `TERMINAL_TELNET_PUBLICAR` | 127.0.0.1:2323 | Wo Docker den Telnet-Port veröffentlicht |

**Vor dem Einsatz.** Der Terminalmodus wurde **nur mit Simulatoren getestet**:
einem SSH-Testclient, der Bildschirme mit 20×16 und 80×24 anfordert, und einem
Telnet-Client mit 16×8 und NAWS, gegen den echten Server. Bevor du ihn in der
Lagerhalle einsetzt, teste mit jedem Handscannermodell: dass es den
Fingerabdruck des Schlüssels akzeptiert, dass der Bildschirm vollständig zu
sehen ist, dass die Tasten F1, F3 und F4 (oder ihre Ctrl-Kürzel) funktionieren,
dass der Scanner am Ende Enter schickt und dass ein GS1-128-Etikett Charge und
MHD füllt. Notiere im Änderungsprotokoll, welches Profil und welche Tasten
jedes Modell nutzt.

---

## 14. 3PL-Abrechnung

```mermaid
flowchart LR
  A(["billing.rate_set: Tarife pro Kunde<br/>mit Startdatum"]) --> B["Kunde, Lager und Zeitraum wählen"]
  B --> C["billing.run"]
  C --> D["Kommt aus dem Bewegungsjournal<br/>und dem täglichen Bestandsabbild"]
  D --> E(["Abrechnung"])
  E -.->|noch einmal ausführen| F["Bereits Abgerechnetes wird nicht wiederholt"]
  E -.->|neuer Tarif| G["Ändert bereits Abgerechnetes nicht"]
```

![3PL-Abrechnung](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cobro.png?raw=true)

1. Tarife pro Kunde (Mandant) mit `billing.rate_set`: Ereignis, Tarif,
   Währung (standardmäßig MXN) und Datum, ab dem er gilt. Ereignisse:
   `receive_unit`, `receive_case`, `receive_pallet`, `putaway_unit`,
   `pick_unit`, `pick_line`, `pack_container`, `ship_order`,
   `storage_unit_day`, `return_unit`, `rma_received`, `rtv_order`,
   `vas_task`, `vas_unit`, `kit_unit`, `disposal_unit`.
2. **Auswertung → 3PL-Abrechnung**: Wähle Kunde, Lager und Zeitraum und führe
   die Abrechnung aus (`billing.run`). Das geht mehrmals: Bereits Abgerechnetes
   wird nicht wiederholt, und ein neuer Tarif ändert das Abgerechnete nicht.
3. Die Abrechnung kommt aus dem Bewegungsjournal; die tägliche Lagerung nutzt
   das Bestandsabbild jedes Tages. Jeder Benutzer rechnet nur mit den Mandanten
   in seiner Reichweite ab. Zum Exportieren: eigener Bericht mit der Quelle
   „3PL-Abrechnung“.

---

## 15. Hof und Tore

```mermaid
flowchart LR
  A(["Bereiche, Stellplätze und Tore"]) --> B["Einstellungen zur Ankunft: ohne Zeitfenster,<br/>außerhalb der Zeit, Plombe, Verweildauer"]
  B --> C["Zeitfenster an den Toren"]
  C --> D{"Überschneidet es sich mit einem anderen<br/>Zeitfenster am selben Tor?"}
  D -->|ja| E["Wird abgelehnt"]
  D -->|nein| F(["Gebucht: die Pforte<br/>prüft es bei der Ankunft"])
```

![Hof](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

**Hof** (Pforte und Rangierfahrer):
1. Bereiche mit `yard.area_create` (`entry`, `exit`, `parking`, `empty`,
   `wash`) und Stellplätze mit `yard.slot_create` (gekühlt, wenn nötig).
2. Tore mit `yard.door_set` (Einfahrt, Ausfahrt oder beides; gekühlt).
3. Einstellungen: Ankunft ohne Zeitfenster (`yard.walk_in_action`), außerhalb
   der Zeit (`yard.off_window_action`), Toleranzen für zu früh und zu spät
   (`yard.appointment_early_minutes` 60, `yard.appointment_late_minutes` 30),
   Plombe Pflicht für beladen Ankommendes, Warnung bei langer Verweildauer
   (48 h), freie Zeit vor Beginn der Standzeit (2 h; auch pro Spediteur).

**Tore** (**Betrieb → Tore**): Zeitfenster mit `dock.schedule` (Tor, Eingang
oder Ausgang, Uhrzeit, Minuten, Spediteur, erwartetes Fahrzeug und erwartete
Plombe). Überschneidungen am selben Tor werden abgelehnt. Die Regel für
Ankünfte ohne Zeitfenster im Wareneingang ist `inbound.appointment_policy`.

---

## 16. Personalleistung

```mermaid
flowchart LR
  A(["Schichten und Gründe<br/>für indirekte Zeit"]) --> B["Zeitvorgaben pro Aufgabenart"]
  B --> C["Aufgaben und indirekte Zeit,<br/>die die Halle erfasst"]
  C --> D(["Leistung pro Person<br/>und Schicht gegen die Vorgabe"])
  C -.->|falsch erfasst| E["Mit Grund stornieren"]
```

![Personalleistung](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

1. Schichten (`labor.shifts`) und Gründe für indirekte Zeit
   (`labor.indirect_reasons`) unter Einstellungen.
2. **Auswertung → Personalleistung → Zeitvorgaben**: pro Lager und Aufgabenart
   (`pick`, `putaway`, `count`, `replenish`, `yard_move` …), feste Sekunden,
   pro Stück und pro besuchtem Lagerplatz (`labor.standard_set`). Die vorherige
   bleibt für den Verlauf erhalten.
3. Die Seite zeigt die Leistung pro Person und Schicht gegen die Vorgabe und
   die indirekte Zeit (Besprechungen, Reinigung, Warten), die die Schichtleitung
   erfassen oder mit Grund stornieren kann.

---

## 17. Sicherheit, Audit-Log und Backups

![Sicherheit](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/seguridad.png?raw=true)

### 17.1 Sicherheit

```mermaid
flowchart LR
  A(["Destruktive Aktionen kurz hintereinander"]) --> B{"Wird SECURITY_DESTRUCTIVE_MAX<br/>im Zeitfenster überschritten?"}
  B -->|nein| C(["Geht weiter"])
  B -->|ja| D["Benutzer eingefroren und Warnung"]
  D --> E["Unter Sicherheit prüfen"]
  E --> F{"Legitim?"}
  F -->|ja| G(["user.unfreeze"])
  F -->|nein| H(["Zugangsdaten erneuern und prüfen:<br/>OPERACION.md"])
```

- **Administration → Sicherheit**: Warnungen bei ungewöhnlicher Aktivität,
  eingefrorene Sitzungen und API-Schlüssel. Eine Warnung wird mit
  `security_alert.resolve` erledigt.
- Führt jemand zu viele destruktive Aktionen kurz hintereinander aus
  (`SECURITY_DESTRUCTIVE_MAX` in `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`), wird
  sein Benutzer eingefroren, und es gibt eine Warnung; aufgetaut wird er mit
  `user.unfreeze`.
- Die App kann nicht löschen: Prüfe unter **Sicherheit → Diagnose**
  (`GET /api/doctor`), dass das bestätigt wird.
- Bedrohungsmodell und Anleitung zur Härtung:
  [`docs/seguridad.md`](../../seguridad.md) und `SECURITY.md`.

### 17.2 Audit-Log

![Audit-Log](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

Jede Änderung steht im Protokoll mit wer, wann, vorher und nachher, als Kette
versiegelt (jeder Eintrag trägt die Prüfsumme des vorigen). Unter
**Administration → Audit-Log → Kette verifizieren** wird jede Veränderung
entdeckt, die direkt in der Datenbank gemacht wurde. Die Rolle `auditor` sieht
alles und kann nichts ändern.

### 17.3 Backups

```mermaid
flowchart LR
  A(["Tägliches pg_dump"]) --> B["Kopie außerhalb des Servers"]
  B --> C["Jeden Monat: in einer<br/>Testdatenbank wiederherstellen"]
  C --> D["pnpm check"]
  D --> E{"Kette, Salden und Berechtigungen in Ordnung?"}
  E -->|ja| F(["Backup getestet"])
  E -->|nein| G(["Untersuchen, bevor man<br/>diesem Backup vertraut"])
```

`docker compose --profile backup up -d` führt täglich `pg_dump` aus. Teste die
Wiederherstellung mindestens einmal im Monat:

```bash
createdb almacen_prueba && pg_restore -d almacen_prueba respaldo.dump
DATABASE_URL=postgres://wms_app:...@host/almacen_prueba pnpm --filter @almacen/server check
```

`check` prüft die Kette des Audit-Logs, ob die Salden zu den Bewegungen passen
und ob die App nicht löschen kann. Es sagt auch, wie viele ungeklärte Fehler es
auf der Seite Fehler gibt.

### 17.4 Einen Fehler über den Fehlercode finden

Wenn etwas schiefgeht, zeigt die Seite (oder der Handscanner) unter der Meldung
einen **Fehlercode**, zum Beispiel `4f3a9c1e`. Dieser Code verknüpft alles, was
bei dieser Aktion passiert ist: den Befehl, wer ihn ausgeführt hat, wie lange
jeder Schritt gedauert hat, die ausgelösten Ereignisse und Jobs und den
technischen Fehler.

```mermaid
flowchart TD
  A(["Die Person sieht einen Fehler<br/>mit ihrem Fehlercode"]) --> B["Sie diktiert dir die 8 Zeichen<br/>oder tippt auf den Code, um ihn zu kopieren"]
  B --> C["Administration → Fehler:<br/>Code eingeben und Suchen"]
  C --> D{"Gefunden?"}
  D -->|mehrere beginnen gleich| E["Den vollständigen<br/>aus der Liste wählen"]
  E --> F
  D -->|ja| F["Störungen und Technischen Fehler lesen:<br/>welcher Befehl, wer und warum"]
  D -->|nein| G(["Prüfen, dass er aus dieser<br/>Organisation und den letzten Tagen ist"])
  F --> H{"Ist es eine fachliche Ablehnung?<br/>(kein Bestand, keine Berechtigung)"}
  H -->|ja| I(["Der Person erklären oder<br/>Regel bzw. Berechtigung anpassen"])
  H -->|nein, es ist eine Störung| J["In der Tabelle sehen, ob er sich wiederholt<br/>(Anzahl, erstes und letztes Mal)"]
  J --> K["Den Code an die Leute geben,<br/>die das System betreuen"]
  K --> L(["Behoben: Klären,<br/>mit einer Notiz"])
```

Schritt für Schritt:

1. Bitte die Person um den **Fehlercode**, der mit dem Fehler kam. Im Web steht
   er klein unter der Meldung; ein Tippen darauf kopiert ihn vollständig. Am
   Handscanner steht er unter dem roten Fehler. Die ersten 8 Zeichen reichen.
2. Öffne **Administration → Fehler** (sichtbar für alle mit der Berechtigung
   `support.view`: Administration und die Rolle **Technischer Support**).
3. Gib den Code unter **Fehlercode** ein und drücke **Suchen**. Du kannst auch
   direkt `/errores?rastreo=4f3a9c1e` öffnen.
4. Lies die Details:
   - **Störungen**: der abgelehnte Befehl und die Meldung, die die Person gesehen hat.
   - **Technischer Fehler**: die Meldung des Systems, wenn es eine Störung war
     (keine fachliche Ablehnung).
   - **Befehle**: was ausgeführt wurde, von wem und wie lange es gedauert hat.
   - **Schritte und Zeiten**: wie lange jeder Teil gedauert hat (vorbereiten,
     Regel des Befehls, speichern). Hilft, wenn die Beschwerde „es ist langsam“
     lautet. Die Schritte bleiben einige Stunden im Speicher des Servers; sind
     sie weg, kann die Person, die installiert hat, sie mit OpenTelemetry länger
     aufbewahren ([technisches Handbuch, 16.2](../tecnico/estandar.md#162-observability)).
   - **Ereignisse** und **Jobs**: was danach an andere Systeme hinausging.
5. In der Tabelle **Gruppierte Fehler** ist derselbe Fehler an derselben Stelle
   eine einzige Zeile mit der Anzahl, wie oft er auftrat. Filtere nach
   **Ebene**: *Störungen* (was nicht hätte passieren dürfen) oder *Fachliche
   Ablehnungen* (das System hat absichtlich Nein gesagt: Wiederholt sich eine
   oft, braucht es vielleicht Schulung oder eine angepasste Regel). Filtere nach
   **Quelle**: Server, Worker, Web, Handscanner oder Geräte-Gateway (ein
   Scanner oder Drucker, der nicht reagiert).
6. Ist es behoben, drück **Klären** und schreib, was getan wurde. Tritt der
   Fehler erneut auf, kommt die Zeile von selbst zurück.

Was **nicht** gespeichert wird: was die Person eingegeben hat, Passwörter,
Tokens, E-Mail-Adressen oder Telefonnummern. Log und Fehler werden vor dem
Speichern bereinigt.

---

## 18. So lässt du eine KI dein Lager konfigurieren

Ein Lager zu konfigurieren heißt im Grunde, eine Liste von Befehlen mit ihren
Daten zu schreiben. Eine KI macht das gut, wenn du ihr drei Dinge gibst: **was
du hast** (dein Layout und deine Produkte), **welche Regeln du willst** und
**den genauen Katalog** der Befehle, die sie nutzen darf. Du behältst die
Kontrolle, weil alles vor dem Speichern im Probelauf läuft und Großes die
Freigabe einer anderen Person verlangt.

### 18.1 Zwei Wege

| Weg | Wofür | Wie |
|---|---|---|
| **Eingebauter Assistent** (Auswertung → Assistent → „Aktion vorschlagen“) | Eine Aktion nach der anderen („lege die gekühlte Zone FRIO in TDA an“) | Schlägt **einen** Befehl vor, führt ihn im **Probelauf** aus und zeigt dir das Ergebnis; speichert nichts. Ausführen tust du ihn unter Befehle. Destruktive Befehle und solche zu Benutzern, Rollen oder Schlüsseln werden ihm nie angeboten. Wird mit `ai.enabled` und den Berechtigungen `ai.ask` / `ai.propose` eingeschaltet (siehe [`docs/ia.md`](../../ia.md)). |
| **Chat des Assistenten** (Button **Assistent** in der Leiste, auf jeder Seite) | Fragen stellen, dich anhand der Handbücher führen lassen, Fehler verfolgen, Aktionen und Abläufe vorschlagen, Szenarien in der Testumgebung durchspielen | Jede Aktion ist eine Karte mit einem Button; in Produktion verlangt sie, CONFIRMAR einzutippen, oder die Freigabe einer anderen Person (`ai.prod_confirmation`). Anbieter, Datenschutz und Grenzen unter **Einstellungen → KI-Assistent**. Alles im [Handbuch zum Chatbot](../chatbot.md), mit [Screenshots jeder Funktion](../chatbot.md#anleitung-mit-screenshots-jede-funktion-schritt-für-schritt). |
| **Externe KI** (Claude, ChatGPT, ein lokales Modell) | Die gesamte Erstkonfiguration eines Lagers | Du lässt dir die Liste der Befehle als JSON oder die ausgefüllten Migrationsvorlagen geben; du führst sie im Probelauf aus und übernimmst sie. |

### 18.2 Echtes Beispiel: das Lager hinter einem Nachbarschaftsladen

**Was du der KI gibst**: `docs/MAPA.md` (Befehle und Berechtigungen), die Liste
der Einstellungen aus diesem Handbuch (Abschnitt 7.5) und die Tabelle der
Regelvorlagen (Abschnitt 9.8). Wenn sie Dateien lesen kann, auch
`docs/openapi.json` (das genaue Schema jedes Befehls).

**Die Nachricht** (kopiere sie und ändere deine Daten):

```text
Du bist Berater für WMS-Einführungen. Du konfigurierst almacen-abierto
und nutzt NUR die Befehle aus MAPA.md mit den genauen Feldern aus openapi.json.
Erfinde keine Befehle, Felder oder Enum-Werte. Fehlt dir eine Angabe, frag nach.

Mein Lager: Lager hinter einem Nachbarschaftsladen, Code TDA, Name
"Trastienda Sucursal Centro", Mexiko-Stadt.
- Regal für Trockenware: 1 Gang (A), 3 Regale, 4 Ebenen, 2 Fächer pro Ebene.
- Kühlschrank für Molkereiprodukte und Aufschnitt: 1 Gang (F), 1 Regal, 3 Ebenen, 2 Fächer.
- Regal für Reinigungsmittel: 1 Gang (Q), 1 Regal, 3 Ebenen, 2 Fächer.
- Wareneingangstor REC-01, Bereitstellung PREP-01, Retouren DEV-01.
Regeln:
- Reinigungschemikalien nie in derselben Zone wie Lebensmittel.
- Trockenes und Feuchtes teilen sich keinen Lagerplatz.
- Verderbliches (Klasse PEREC) geht nach FEFO hinaus und wird nicht mit weniger
  als 3 Tagen Restlaufzeit kommissioniert; alles andere nach FIFO.
- Gekühltes wird mit einer Temperatur von 0 bis 4 °C angenommen; außerhalb wird abgelehnt.

Gib mir eine JSON-Liste von { "command": ..., "input": ... } in der Reihenfolge,
in der sie ausgeführt werden müssen, und am Ende eine Tabelle, welche Regel jeder Befehl abdeckt.
```

**Was zurückkommen sollte** (Antwort gegen die Schemas geprüft; so sieht eine
gute Antwort aus):

```json
[
  { "command": "warehouse.create", "input": { "code": "TDA", "name": "Trastienda Sucursal Centro", "timezone": "America/Mexico_City" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "AND", "name": "Andén", "kind": "dock" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "AND", "code": "REC-01", "role": "receiving" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SAL", "name": "Preparación", "kind": "staging" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "SAL", "code": "PREP-01", "role": "staging" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "DEV", "name": "Devoluciones", "kind": "returns" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "DEV", "code": "DEV-01", "role": "returns" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SECOS", "name": "Anaquel de secos", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "SECOS", "role": "storage", "aisles": ["A"], "racks": 3, "levels": 4, "positions": 2, "kind": "shelf" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "FRIO", "name": "Refrigerador 0 a 4 °C", "kind": "cold" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "FRIO", "role": "storage", "aisles": ["F"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf", "temperatureClass": "refrigerated" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "QUIM", "name": "Limpieza", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "role": "storage", "aisles": ["Q"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf" } },
  { "command": "item_class.create", "input": { "code": "PEREC", "name": "Perecederos" } },
  { "command": "storage_group.create", "input": { "code": "ALIMENTO", "name": "Alimento", "category": "food_safety", "preferredZoneCodes": ["SECOS", "FRIO"] } },
  { "command": "storage_group.create", "input": { "code": "QUIMICO", "name": "Químico de limpieza", "category": "chemical", "preferredZoneCodes": ["QUIM"] } },
  { "command": "storage_group.create", "input": { "code": "SECO", "name": "Seco", "category": "moisture" } },
  { "command": "storage_group.create", "input": { "code": "HUMEDO", "name": "Húmedo", "category": "moisture" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "QUIMICO", "groupB": "ALIMENTO", "separation": "zone", "warehouseCode": "TDA", "note": "NOM-251-SSA1-2009 5.4.2" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "SECO", "groupB": "HUMEDO", "separation": "location", "warehouseCode": "TDA" } },
  { "command": "storage_group.restrict", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "groupCode": "QUIMICO", "mode": "only" } },
  { "command": "storage_group.assign", "input": { "groupCode": "HUMEDO", "targetKind": "item_class", "targetCode": "PEREC" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "TDA", "value": "FIFO" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "FEFO" } },
  { "command": "setting.set", "input": { "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "PEREC", "value": 3 } },
  { "command": "setting.set", "input": { "key": "inbound.require_temperature", "scopeKind": "item_class", "scopeCode": "PEREC", "value": true } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_range_c", "scopeKind": "item_class", "scopeCode": "PEREC", "value": { "min": 0, "max": 4 } } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_out_of_range_action", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "reject" } }
]
```

Achte auf drei Dinge, die eine gute Antwort tut und eine schlechte nicht: Sie
nutzt die genauen Enum-Werte (`cold`, `refrigerated`, `food_safety`), hält die
Reihenfolge ein (die Zone vor ihren Lagerplätzen, die Klasse vor ihren
Einstellungen) und erklärt, woher jede Regel kommt. Absichtlich fehlen die
Artikel und ihre Gruppen `SECO`, `ALIMENTO` und `QUIMICO`: Sie werden
zugewiesen, sobald ihre Klassen oder Warengruppen existieren, und die KI soll
das sagen, statt sie zu erfinden.

### 18.3 Den Vorschlag der KI im Probelauf prüfen und übernehmen

```mermaid
flowchart TD
  A(["Vorschlag der KI"]) --> B{"Wie viel ist es?"}
  B -->|ein paar Befehle| C["Befehle: Probelauf"]
  B -->|mehrere per API| D["Minimaler Schlüssel und dryRun"]
  B -->|Hunderte| E["Migrationsvorlagen"]
  C --> F{"Besteht es den Probelauf?"}
  D --> F
  E --> F
  F -->|nein| G["Korrigieren oder die KI<br/>bitten, es zu reparieren"]
  G --> F
  F -->|ja| H(["Ausführen"])
  A -.->|eigene Regeln| I["Entwurf, simulieren und Im Test:<br/>9.3"]
```

1. **Einzeln, auf der Oberfläche**: **Administration → Befehle**, such den
   Befehl und füll sein Formular mit den Werten aus `input` aus (Listen und
   Objekte werden als JSON eingegeben, wie im Beispiel). Drück **Probelauf
   (speichert nicht)**; wenn er besteht, **Ausführen**.
2. **Alles auf einmal, per API**, mit einem API-Schlüssel mit minimalen
   Berechtigungen und kurzer Laufzeit (`apikey.create`; gib weder der KI noch
   einem Skript jemals einen Schlüssel mit `*`). Zuerst im Probelauf:
   ```bash
   curl -s -X POST "$WMS_URL/api/commands/zone.create" \
     -H "Authorization: Bearer $WMS_LLAVE" -H "Content-Type: application/json" \
     -d '{"input":{"warehouseCode":"TDA","code":"FRIO","name":"Refrigerador 0 a 4 °C","kind":"cold"},"dryRun":true}'
   ```
   und wenn alle bestehen, noch einmal ohne `"dryRun": true`.
3. **Per Datei**, für große Mengen (Hunderte Artikel oder Lagerplätze): Lass die
   KI die **Migrationsvorlagen** aus deiner Tabelle ausfüllen. Die Prüfung des
   Pakets führt jede Zeile im Probelauf aus, und das Paket lässt sich
   zurücksetzen.
4. Eigene Regeln, die sie dir vorschlägt, legst du als **Entwurf** an,
   **simulierst** sie (Abschnitt 9.4) und lässt sie ein paar Tage **im Test**,
   bevor du sie aktivierst.

### 18.4 Wenn du den Code ändern willst, nicht die Konfiguration

Ist das, was du willst, keine Konfiguration mehr, sondern eine neue Funktion,
erklärt `AGENTS.md` im Wurzelverzeichnis des Repos jedem Code-Assistenten die
Regeln, die nicht gebrochen werden (alles ist ein Befehl, Bestand wird bewegt
und nicht bearbeitet, nichts wird gelöscht), und bittet ihn, in der Schicht
`local` zu arbeiten, um den Kern nicht anzufassen.

---

## 19. Checkliste für den Start

Vor dem ersten Betriebstag:

- [ ] Passwörter in `.env` geändert; App als `wms_app` verbunden; die Diagnose sagt, dass sie nicht löschen kann.
- [ ] MFA aktiv für die Administration (und empfohlen für die Schichtleitung).
- [ ] Lager mit Halle, Zonen, Gängen, Regalen und Lagerplätzen; Vorschau der Erzeugung geprüft.
- [ ] Wareneingangstor, Bereitstellung, Versand, Retouren und Quarantäne angelegt.
- [ ] Mandanten, Lieferanten, Kunden und Spediteure.
- [ ] Klassen, Warengruppen und Gruppen; Verträglichkeitsmatrix und Einschränkungen.
- [ ] Artikel mit Maßen, Gewicht, Verpackungseinheiten (TI × HI, das aufgeht) und Barcodes.
- [ ] Einstellungen für Wareneingang, Einlagerung, Verbrauchsfolge, Packen und Freigaben unter **Einstellungen** mit einer Test-SKU geprüft.
- [ ] Benutzer mit minimalen Rollen und minimaler Reichweite.
- [ ] Anfangsbestand per Migration geladen und von einer anderen Person freigegeben; Startzählung.
- [ ] Eigene Regeln simuliert und im Test; die blockierenden mit Freigabe aktiviert.
- [ ] Thema und RF-Seiten des Lagers.
- [ ] Tägliches Backup aktiv und eine Test-Wiederherstellung durchgeführt.
