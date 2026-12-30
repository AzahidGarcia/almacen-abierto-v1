<!-- fuente: docs/manuales/administracion/moda.md df62da2c04e7 -->
# Administrationshandbuch: Mode, Schuhe und E-Commerce

[Español](../../../manuales/administracion/moda.md) · [English](../../../en/manuales/administracion/moda.md) · [简体中文](../../../zh-CN/manuales/administracion/moda.md) · [日本語](../../../ja/manuales/administracion/moda.md) · [Português](../../../pt-BR/manuales/administracion/moda.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** Branchenvariante des Administrationshandbuchs für ein E-Commerce-Zentrum für Mode und Schuhe: was konfiguriert wird, mit welchen Werten und warum (Layout, Größenmatrix, Einstellungen, Retouren, eigene Regeln, Felder und Thema).
- **Direkt zu:** [0. Das Beispiel laden](#0-das-beispiel-laden) · [2. Größenmatrix](#2-artikel-die-größenmatrix) · [5. Eigene Regeln für Mode](#5-eigene-regeln-für-mode) · [9. Was noch nicht abgedeckt ist](#9-was-noch-nicht-abgedeckt-ist-ehrlich-gesagt)

Branchenvariante des [Standardhandbuchs](estandar.md). Sie sagt, **was in einem
E-Commerce-Zentrum für Mode konfiguriert wird, mit welchen Werten und warum**;
die allgemeinen Schritte jeder Seite stehen im Standardhandbuch.

Beispiellager: **E-Commerce-Zentrum der erfundenen Marke „Paso Firme“**
(Code `MOD`, Thema **Pasarela**), das Onlinebestellungen mit einem oder zwei
Teilen ausliefert. Echte Produkte: Schuhe von Flexi (das Modell 415306 in Braun
in 11 Größen von 25 bis 30 mit halben Nummern, die Stiefelette 419409 und
weitere Modelle), ein Schuh von Quirelli und Hosen Levi's 501 (Quellen in
`docs/procesos/nichos.md` §4.4).

![Bestand von Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 0. Das Beispiel laden

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["Organisation und Benutzer<br/>der Branche"]
  B --> C["Lager MOD: Fächer, Reserve,<br/>Größenmatrix und Versandkartons"]
  C --> D["Ein Tag mit Webaufträgen, leerem Fach,<br/>Packen Stück für Stück und einer Retoure"]
  D --> E(["Screenshots und Handbuch; was als deins<br/>markiert ist, ergänzt du danach"])
```

```bash
pnpm seed:nicho moda                # Organisation NICHO-MODA, Benutzer admin_moda
pnpm seed:nicho moda -- --completo  # 200 Aufträge
```

Jeder Block sagt, ob er **im Szenario enthalten ist** oder ob **du ihn
ergänzt**. Die Screenshots stammen aus dem Szenario.

**Was sich gegenüber einem Standardlager ändert**

| Thema | Standard | Mode und E-Commerce |
|---|---|---|
| Artikel | Eine SKU pro Produkt | **Eine SKU pro Modell + Farbe + Größe** (die Matrix): Das Modell 415306 in Braun sind 11 SKUs |
| Kommissionierplatz | Mischung erlaubt | **Eine SKU pro Fach**, damit keine Größen verwechselt werden; Laufweg in **Schlangenlinie** |
| Aufträge | Wenige und große | Viele, mit **einem oder zwei Teilen**, mit Annahmeschluss |
| Packen | Optional, nach Menge | **Pflicht** und **Stück für Stück** (jedes Paar wird gescannt), im passenden Versandkarton |
| Retouren | Wenige | Hoch (24.4% bei Onlinekleidung laut NetSuite): RMA, Prüfung und zurück ins Fach |
| Charge und MHD | Je nach Produkt | Gelten nicht; **Saison** und Modell reisen als Daten des Artikels mit |

---

## 1. Layout: Kommissionierfächer und Reserve

![Lagerplätze von MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ubicaciones.png?raw=true)

*Im Szenario enthalten.*

| Zone | kind | Lagerplätze | Eigenschaften | Warum |
|---|---|---|---|---|
| `PICK` Kommissionierung Stück für Stück | pick | Gänge `P1`, `P2`, 4 Ebenen × 3 Fächer, Fachbodenregal | `allowMixedItems: false`, Laufweg `serpentine` | Eine SKU (eine Größe) pro Fach; der Kommissionierer geht einen Gang hinauf und den nächsten hinunter |
| `RES` Reserve (Umkartons) | storage | Gang `R1`, 3 Ebenen × 2 Fächer | Typ `case` | Die angenommene Saisonware wartet im Karton |

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 10, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

Nutze die **Vorschau** unter **Nach Bereichen anlegen**, um zu sehen, dass die
Reihenfolge im Gang `P2` umgekehrt zu der in `P1` läuft.

**Feste Plätze und Nachschub (ergänzt du).** Die meistverkauften Größen (26 bis
28) bekommen ein festes Fach mit Minimum und Maximum, und der Nachschub kommt aus
der Reserve:

```json
{ "warehouseCode": "MOD", "locationCode": "P1-01-02-02", "sku": "MOD-FX-415306-CAF-27", "minQty": 2, "maxQty": 6 }
```

(Im Szenario liegt Größe 27 in `P1-01-02-02`; prüfe das vorher unter
**Bestand**, denn ein fester Platz lässt sich nicht in einem Fach festlegen, das
einen anderen Artikel enthält.)

---

## 2. Artikel: die Größenmatrix

![Lagerregeln von MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas.png?raw=true)

### 2.1 Klassen (im Szenario enthalten)

`MOD-CALZADO` und `MOD-ROPA`. In der Mode lohnt sich zusätzlich eine
kaufmännische **Warengruppe** (Schuhe > Herren > Freizeit) für
Einkaufsberichte; die Klassen bleiben für das Verhalten.

### 2.2 Eine SKU pro Größe

Jede Größe ist eine eigene SKU mit ihren Angaben zu Modell, Farbe, Größe und
Saison. So legt das Szenario sie an:

```json
{ "sku": "MOD-FX-415306-CAF-27", "description": "Flexi Sneaker casual hombre estilo 415306 café talla 27 (Par en caja individual)",
  "itemClassCode": "MOD-CALZADO", "baseUom": "PZA",
  "attributes": { "estilo": "415306", "color": "Café", "talla": "27", "ancho": "EEE", "corte": "sintético", "temporada": "Permanente" } }
```

Die `attributes` sind frei und werden nicht geprüft. Wenn sie **geprüft werden
und als Spalten in Berichten erscheinen** sollen, mach eigene Felder daraus
(Abschnitt 6).

### 2.3 Katalog der Versandkartons (im Szenario enthalten)

| Code | Verwendung | Innenmaße | Höchstgewicht | Tara |
|---|---|---|---|---|
| `ECO-ZAP` | Ein Paar | 36 × 24 × 14 cm | 5 kg | 0.25 kg |
| `ECO-MED` | Zwei Teile | 40 × 30 × 25 cm | 10 kg | 0.4 kg |

Die Maße sind eine Vorgabe der Demo (`carton.type_set`). `pack.suggest`
schlägt den Karton nach Volumen, Maßen und Gewicht vor.

### 2.4 Gruppen (ergänzt du, wenn du sie brauchst)

Kleidung und Lederschuhe nehmen Gerüche und Feuchtigkeit auf. Wenn du
Schuhreiniger als Aerosol oder Schuhcreme dazunimmst:

1. Gruppen `MOD-G-ABSORBE` (Kategorie `odor`), zugewiesen an `MOD-ROPA` und
   `MOD-CALZADO`, und `MOD-G-OLOR` (Kategorie `odor`), zugewiesen an die
   Reiniger.
2. Regel `MOD-G-OLOR` ↔ `MOD-G-ABSORBE` = `adjacent` im Lager.
3. Ist der Reiniger ein entzündbares Aerosol (Klasse 2.1), zusätzlich seine
   Gefahrklasse und ein zugelassener Lagerplatz (Standard §3.7).

---

## 3. Einstellungen

![Einstellungen von MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ajustes.png?raw=true)

| Einstellung | Ebene | Wert | Warum | Herkunft |
|---|---|---|---|---|
| `outbound.require_packing` | Lager `MOD` | `true` | Nichts wird versendet, ohne durch das Packen zu gehen | Szenario |
| `outbound.pack_scan_each` | Lager `MOD` | `true` | Jedes Paar wird gescannt; Mengen werden nicht getippt | Szenario |
| `inbound.putaway_zone_codes` | Lager `MOD` | `["RES"]` | Das Angenommene kommt in die Reserve; das Fach wird per Nachschub gefüllt | Szenario |
| `returns.window_days` | Lager `MOD` | `30` | Rückgabefrist | Szenario |
| `ui.theme` | Lager `MOD` | Thema Pasarela | Abschnitt 7 | Szenario |
| `returns.require_original_order` | Lager `MOD` | `true` (Standard) | Jede RMA stammt aus einem echten Auftrag | ergänzt du (prüfen) |
| `returns.restock_opened` | Klasse `MOD-CALZADO` | `true` | Ein zu Hause anprobiertes Paar mit vollständigem Karton kommt zurück ins Fach | ergänzt du |
| `returns.restock_opened` | Klasse `MOD-ROPA` | `false` | Ein geöffnetes Kleidungsstück geht in die Prüfung, nicht direkt ins Fach | ergänzt du |
| `outbound.pack_weight_check` | Lager `MOD` | `"warn"` | Viele Kartons mit einem Teil: warnen, ohne die Linie anzuhalten | ergänzt du |
| `count.event_triggers` | Lager `MOD` | `["empty_on_pick","pick_variance"]` | Das Fach zählen, wenn der Kommissionierer es leer vorfindet | ergänzt du |

**Wellenvorlage mit Annahmeschluss (ergänzt du)**: Aufträge, die vor 14:00
eingehen, gehen am selben Tag hinaus, auf einem Wagen mit 6 Aufträgen.

```json
{ "warehouseCode": "MOD", "code": "WEB-CORTE", "name": "Tienda en línea, corte 14:00", "pickMethod": "cluster",
  "stagingLocationCode": "PREP-01", "customerCode": "MOD-TIENDA", "cutoffTime": "14:00", "clusterSize": 6, "maxOrders": 300 }
```

---

## 4. Retouren

Ablaufdiagramm des Betriebs: [Retouren im Benutzerhandbuch Mode](../usuario/moda.md#9-retouren-und-größentausch). Welche Einstellung jeden Schritt entscheidet:

```mermaid
flowchart LR
  A(["Paket des Kunden"]) --> B{"Hat es eine RMA?"}
  B -->|nein| C{"returns.allow_without_rma"}
  C -->|aus| X(["Wird nicht angenommen"])
  C -->|an| D
  B -->|ja| E{"Innerhalb von returns.window_days?"}
  E -->|nein| F["Freigabe"]
  E -->|ja| D["In DEV-01 annehmen"]
  F --> D
  D --> G{"returns.inspection_required"}
  G -->|ja| H["Prüfen"]
  G -->|nein| I(["Wieder einlagern"])
  H -->|geöffnet und returns.restock_opened<br/>in seiner Klasse aus| J(["Geht nicht zurück in den Verkauf"])
  H -->|guter Zustand| I
```

![Retouren von MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

Das Szenario spielt eine vollständige Retoure durch: Der Kunde wollte eine
andere Größe, die RMA wird angelegt (`rma.create` mit Grund `TALLA`), das Paar
kommt in gutem Zustand in `DEV-01` an und wird mit der Verwendung **wieder
einlagern** in sein Fach geprüft. Was du konfigurierst, damit das funktioniert:

| Was | Wo |
|---|---|
| Frist und Gültigkeit der RMA | `returns.window_days`, `returns.rma_valid_days` |
| Ob vor dem Wiedereinlagern geprüft wird | `returns.inspection_required` |
| Ob ein geöffnetes Teil zurück in den Verkauf geht | `returns.restock_opened` pro Klasse |
| Ohne RMA annehmen (Paket ohne Ankündigung) | `returns.allow_without_rma` (aus: empfohlen) |
| Retourenplatz | Zone `DEV`, Lagerplatz `DEV-01` mit Nutzung `returns` |

---

## 5. Eigene Regeln für Mode

Jede Regel folgt dem Zyklus des Standards: [Entwurf, simulieren, Im Test und aktivieren](estandar.md#93-eine-regel-schritt-für-schritt-anlegen). Wo jede greift:

```mermaid
flowchart LR
  A["Bewegung"] --> B["Aufgaben"] --> C["Zuteilung"] --> D["Versenden"]
  R1["5.1 Kleidung nicht auf Bodenebene"] -.-> A
  R3["5.3 Express zuerst"] -.-> B
  R4["5.4 Ausverkauf nicht für den Shop"] -.-> C
  R2["5.2 Ohne Sendungsnummer geht nichts raus"] -.-> D
```

![Eigene Regeln von MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas-propias.png?raw=true)

*Ergänzt du.* Zyklus des Standards (Abschnitt 9): Entwurf → simulieren → Im
Test → aktivieren.

### 5.1 Kleidung wird nicht auf Bodenebene gelagert

```mermaid
flowchart LR
  A(["Kleidung umlagern oder einlagern"]) --> B{"Ebene 1 oder darunter?"}
  B -->|ja| C(["Mit Meldung blockiert"])
  B -->|nein| D(["Wird ausgeführt"])
```

Textilien nehmen Staub und Feuchtigkeit vom Boden auf.

1. **Neue Regel**, Code `MOD-ROPA-PISO`, *Bewegung auf einen Lagerplatz*.
2. **Wenn…** (alle): `item.classes` enthält `MOD-ROPA`; `location.level_num`
   kleiner oder gleich `1`.
3. **Dann…**: *Blockieren* mit Meldung.
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "MOD-ROPA" },
                        { "field": "location.level_num", "op": "lte", "value": 1 } ] },
     "then": [ { "action": "block", "message": "{item.sku} es ropa y {location.code} está a nivel de piso: súbela al nivel 2 o más." } ] }
   ```
4. **Simulieren** mit den letzten **Bewegungen**: Es zeigt, wie viele
   Einlagerungen der Levi's 501 sie aufgehalten hätte und in welchen Fächern.
   Lass sie eine Woche **im Test** und dann **Aktivieren** (verlangt eine
   Freigabe, weil sie blockiert).

### 5.2 Kein Auftrag des Onlineshops geht ohne Sendungsnummer hinaus

```mermaid
flowchart LR
  A(["Auftrag von MOD-TIENDA versenden"]) --> B{"Hat er eine Sendungsnummer?"}
  B -->|ja| C(["Versendet"])
  B -->|nein| D["Verlangt die Sendungsnummer"]
  D --> C
```

*Beim Versenden* die Sendungsnummer verlangen, wenn der Befehl keine mitbringt:

```json
{ "code": "MOD-GUIA", "name": "Pedido web sin guía no sale", "hook": "ship.validate", "priority": 20,
  "scope": { "kind": "warehouse", "code": "MOD" },
  "definition": {
    "when": { "all": [ { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
                       { "field": "input.trackingNumber", "op": "not_exists" } ] },
    "then": [ { "action": "require_field", "field": "input.trackingNumber", "label": "Número de guía de la paquetería" } ] } }
```

Werden mehrere Aufträge zusammen versendet, schaut die Regel auf den ersten der
Liste: Im E-Commerce versendet man besser Auftrag für Auftrag, jeden mit seiner
Sendungsnummer (so macht es das Szenario).

### 5.3 Expressaufträge zuerst

```mermaid
flowchart LR
  A(["Kommissionieraufgabe"]) --> B{"Auftrag mit Priorität 1 oder 2?"}
  B -->|ja| C(["Priorität 1"])
  B -->|nein| D(["Ihre normale Priorität"])
```

Aufträge mit Priorität 1 oder 2 (Expressversand) werden zuerst kommissioniert:

```json
{ "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "pick" },
                     { "field": "order.priority", "op": "lte", "value": 2 } ] },
  "then": [ { "action": "set_priority", "value": 1 } ] }
```

Punkt *Aufgabenverteilung*. Simuliere mit **offenen Aufgaben**.

### 5.4 Ware für den Ausverkauf wird nicht zum vollen Preis verkauft

```mermaid
flowchart LR
  A(["Auftrag zuteilen"]) --> B{"Kunde MOD-TIENDA?"}
  B -->|ja| C["Schließt die Zone LIQ aus"]
  B -->|nein| D["Alle Zonen"]
  C --> E(["Charge und Lagerplatz zugeteilt"])
  D --> E
```

Zum Saisonende wird die Zone `LIQ` angelegt und dorthin umgelagert, was in den
Outlet geht. Diese Regel verhindert, dass der Onlineshop es nimmt:

```json
{ "when": { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
  "then": [ { "action": "exclude_locations", "where": { "zones": ["LIQ"] } } ] }
```

Punkt *Reihenfolge der Zuteilung beim Kommissionieren*. Die Simulation mit
**offenen Aufträgen** zeigt, welche Positionen ein Paar aus `LIQ` genommen
hätten und woher es mit der Regel käme.

---

## 6. Felder und Berichte

![Felder von MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/campos.png?raw=true)

*Ergänzt du.*

| Entität | Code | Typ | Wofür |
|---|---|---|---|
| Artikel | `estilo` | Text, Pflicht | Die Größen eines Modells zusammenfassen |
| Artikel | `talla` | Text | Mexikanische Größe (25, 25.5 …) oder Konfektionsgröße |
| Artikel | `temporada` | Liste: Permanente, Otoño-Invierno 2026, Primavera-Verano 2027 | Ausverkauf und Berichte |
| Auftrag | `canal` | Liste: Eigener Shop, Marktplatz | Retouren pro Kanal messen |
| Auftrag | `regalo` | ja/nein | Verpackung ohne Preis |

```json
{ "entity": "item", "code": "temporada", "label": "Temporada", "dataType": "list",
  "options": ["Permanente", "Otoño-Invierno 2026", "Primavera-Verano 2027"] }
```

Um die `attributes`, die die Artikel schon haben, in geprüfte Felder zu
übernehmen: **Werte eines Datensatzes erfassen oder korrigieren** einzeln, oder
per Migration mit der Spalte `customFields.estilo`.

![Berichte von MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reportes.png?raw=true)

**„Bestand nach Modell und Größe“**: Quelle *Bestand*; Spalten `estilo`,
`talla`, SKU, Lagerplatz, Verfügbar; gruppieren nach `estilo` und `talla` mit
Summe von Verfügbar. Zeigt auf einen Blick den unvollständigen Größenlauf
(Größen mit null).

**„Retouren des Monats“**: Quelle *Bewegungen*; Filter *Art* gleich
`return`; gruppieren nach SKU mit Summe der Menge.

---

## 7. Thema Pasarela

![Erscheinungsbild Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/apariencia.png?raw=true)

*Im Szenario enthalten.* Pflaume und Koralle auf Elfenbein, geometrische Schrift
und stark abgerundete Ecken:

```json
{ "preset": "pasarela", "brandName": "Paso Firme", "primary": "#6d2851", "accent": "#d9485f",
  "background": "#faf6f3", "surface": "#ffffff", "text": "#24141d", "nav": "#3f1430",
  "font": "geometrica", "radius": 14, "density": "comfortable", "fontScale": 1 }
```

Das Packen Stück für Stück läuft auf dem Tablet am Packtisch:

![Packen bei Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/tableta/empaque.png?raw=true)

**RF-Seite für Kommissionieren nur per Scan (ergänzt du)**: unter
**Anpassen → RF-Seiten**, für das Lager `MOD`:

```json
[ { "flow": "pick", "title": "Surtir pieza", "requireScan": true,
    "steps": [ { "field": "locationCode" }, { "field": "sku" } ] } ]
```

---

## 8. Was das System am Beispieltag aufhält

| Ausnahme | Was das System tut | Konfiguration, die es auslöst |
|---|---|---|
| Der Kommissionierer kommt zum Fach der Größe 27, und es ist leer | `pick.location_empty`: fordert eine Zählung des Fachs an und teilt aus der Reserve neu zu | Zählung nach Ereignis; Zuteilung aus der Lagerung |
| Eine Größe 30 wird gescannt, die nicht zum Auftrag gehört | Lehnt das Teil beim Packen ab | Packen Stück für Stück |
| Kunde schickt wegen der Größe zurück | RMA, Prüfung und zurück in sein Fach | Einstellungen für Retouren |

## 9. Was noch nicht abgedeckt ist (ehrlich gesagt)

- Das Modell als übergeordnete Entität: den Größenlauf auf einmal anlegen und
  den Bestand pro Modell ohne eigenen Bericht sehen.
- Hängeware (Hängeplatz und Umwandlung hängend/liegend).
- Ausverkauf pro Saison in einem einzigen Schritt (alles einer Saison
  markieren und umlagern).
- Die eigenen Regeln lesen die eigenen Felder des Auftrags (`canal`, `regalo`)
  noch nicht: Sie dienen der Erfassung und den Berichten.
