<!-- fuente: docs/manuales/administracion/refacciones.md 02fd34d81218 -->
# Administrationshandbuch: Kfz-Ersatzteile

[Español](../../../manuales/administracion/refacciones.md) · [English](../../../en/manuales/administracion/refacciones.md) · [简体中文](../../../zh-CN/manuales/administracion/refacciones.md) · [日本語](../../../ja/manuales/administracion/refacciones.md) · [Português](../../../pt-BR/manuales/administracion/refacciones.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

Branchenvariante des [Standardhandbuchs](estandar.md). Sie sagt, **was bei einem
Autoteile-Großhändler konfiguriert wird, mit welchen Werten und warum**; die
allgemeinen Schritte jeder Seite stehen im Standardhandbuch.

Beispiellager: **Großhändler der erfundenen Marke „El Pistón“** (Code `REF`,
Thema **Taller**), der zwei Werkstätten und einen Fuhrpark beliefert. Echte
Produkte: Starterbatterien LTH L-24F-710 (16.77 kg, 27.8 × 17.4 × 21.9 cm,
Klasse 8) und L-47-660, Zündkerzen NGK BKR6E-11 und IZFR6B, originale
Nissan-Bremsbeläge, Filter FRAM PH3593A und der Reifen Michelin Primacy 4
205/55 R16 (Quellen in `docs/procesos/nichos.md` §4.1).

![Bestand von El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true)

---

## 0. Das Beispiel laden

```mermaid
flowchart LR
  A(["pnpm seed:nicho refacciones"]) --> B["Organisation und Benutzer<br/>der Branche"]
  B --> C["Lager mit Batterien, Reifen,<br/>Kleinteilen und Altteilen"]
  C --> D["Ein Tag mit Batterie außerhalb der Zone,<br/>Fehlmenge mit Teillieferung und Altteilen"]
  D --> E(["Screenshots und Handbuch; was als deins<br/>markiert ist, ergänzt du danach"])
```

```bash
pnpm seed:nicho refacciones          # Organisation NICHO-REFACCIONES, Benutzer admin_refacciones
pnpm seed:nicho refacciones -- --completo
```

Jeder Block sagt, ob er **im Szenario enthalten ist** oder ob **du ihn ergänzt**.

**Was sich gegenüber einem Standardlager ändert**

| Thema | Standard | Autoteile |
|---|---|---|
| Lagerplätze | Ein Regaltyp | Fachbodenregal für **Kleinteile** (eine SKU pro Fach), **Reifenregal** (8 pro Fach) und **verstärktes Regal für Batterien** (für Ätzendes zugelassen, 300 kg pro Fachboden) |
| Gefahrgut | — | Batterie **Klasse 8** nur auf zugelassenem Lagerplatz; unverträglich mit Entzündbarem (3) und Aerosolen (2.1) |
| Verbrauchsfolge | FIFO nach Eingang | Nach **Herstellungsdatum** (die Charge): Eine alte Batterie verliert Ladung, und ein Reifen altert, auch wenn er nicht benutzt wird |
| Fehlmengen | Halten an | Der Auftrag **geht teilweise hinaus**; das Fach wird gezählt |
| Retouren | Vom Kunden | **Altteile** (gebrauchte Batterie), die die Werkstatt zurückgibt und die gegen Gutschrift an den Hersteller zurückgehen |

---

## 1. Layout

![Lagerplätze von REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

*Im Szenario enthalten.*

| Zone | Lagerplätze | Eigenschaften |
|---|---|---|
| `CHI` Kleinteile | Gang `A`, 4 Ebenen × 4 Fächer, Fachbodenregal, Nutzung `pick` | `allowMixedItems: false` |
| `LLA` Reifenregal | Gang `L`, 2 Ebenen × 2 Fächer | `maxUnits: 8`, ohne Mischungen |
| `BAT` Batterien (Klasse 8) | Gang `B`, 2 Ebenen × 2 Fächer, und `CASCOS-01` am Boden | `hazmatApproved: true`, `maxWeightKg: 300` |

```json
{ "warehouseCode": "REF", "zoneCode": "BAT", "role": "storage", "aisles": ["B"], "racks": 1,
  "levels": 2, "positions": 2, "kind": "shelf", "hazmatApproved": true, "maxWeightKg": 300 }
```

Die Kapazität von 8 Reifen und die 300 kg pro Fachboden sind Vorgaben der Demo:
Nutze das Datenblatt deines Regals. Mit 300 kg passen vom Gewicht her 17
Batterien L-24F-710 auf einen Fachboden; das Volumen entscheidet vorher.

---

## 2. Artikel, Klassen und Gefahrgut

![Lagerregeln von REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas.png?raw=true)

**Klassen (Szenario)**: `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM` und `REF-CASCOS`.

**Batterie** (UN-Klasse 8, Charge = Herstellungsdatum):

```json
{ "sku": "REF-LTH-24F-710", "description": "LTH Acumulador L-24F-710 AGM 12 V 70 Ah (Pieza, grupo BCI 24F)",
  "itemClassCode": "REF-ACUM", "lotControlled": true, "hazardClass": "8",
  "weightKg": 16.77, "lengthCm": 27.8, "widthCm": 17.4, "heightCm": 21.9,
  "attributes": { "grupo_bci": "24F", "cca": 710 } }
```

Eine „auslaufsichere“ AGM-Batterie kann beim Transport ausgenommen sein, wenn
sie die entsprechende Prüfung besteht: Bestätige das mit dem Datenblatt des
Herstellers. Bei der Lagerung wird sie als ätzend behandelt.

**Trennungstabelle (Szenario)**, bereit für den Fall, dass entzündbare Additive
und Aerosole dazukommen:

```json
{ "classA": "8", "classB": "3", "separation": "location", "note": "Corrosivos lejos de inflamables" }
{ "classA": "8", "classB": "2.1", "separation": "location", "note": "Corrosivos lejos de aerosoles inflamables" }
```

Dazu `location.hazmat_requires_approved_location = true` im Lager. Im Szenario
wird das Einlagern der Batterie im Kleinteileregal abgelehnt:
„REF-LTH-24F-710 ist Gefahrgut (Klasse 8), und der Lagerplatz A-01-01-01 ist
nicht als zugelassen gekennzeichnet“.

**Reifen nur in ihrem Regal (ergänzt du):** Gruppe `REF-G-LLANTA` (Kategorie
`size`), zugewiesen an die Klasse `REF-LLANTAS`, und die Zone `LLA` **nimmt
nur** `REF-G-LLANTA` an, damit niemand das Reifenregal als Abstellraum nutzt.

---

## 3. Einstellungen

![Einstellungen von REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ajustes.png?raw=true)

| Einstellung | Ebene | Wert | Warum | Herkunft |
|---|---|---|---|---|
| `outbound.allocation_strategy` | Lager `REF` | `"FIFO"` | Das Älteste geht zuerst hinaus | Szenario |
| `location.hazmat_requires_approved_location` | Lager `REF` | `true` | Klasse 8 nur auf zugelassenem Lagerplatz | Szenario |
| `inbound.putaway_zone_codes` | Klassen `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM`, `REF-CASCOS` | `["CHI"]`, `["LLA"]`, `["BAT"]`, `["BAT"]` | Jede Warengruppe in ihre Zone | Szenario |
| `ui.theme` | Lager `REF` | Thema Taller | Abschnitt 6 | Szenario |
| `outbound.allocation_strategy` | Klasse `REF-ACUM` | `"LOT"` | Die Charge ist das Herstellungsdatum `F` + JJJJMMTT, das sich als Text richtig sortiert: Die älteste ab Werk geht hinaus, auch wenn sie später angekommen ist | ergänzt du |
| `location.heavy_item_kg` | Klasse `REF-ACUM` | `15` | Mit 16.77 kg erreicht die Batterie den allgemeinen Schwellenwert von 23 kg nicht; so zählt sie als schwer, und die ergonomische Einlagerung bringt sie nach unten | ergänzt du |
| `outbound.allow_substitution` | Lager `REF` | `true` | Mit angelegten Ersatzartikeln (`order.substitute_set`) kann der Kommissionierer das Gleichwertige nehmen | ergänzt du |
| `outbound.shortage_action` | Lager `REF` | `"ship_partial"` (Standard) | Die Werkstatt bekommt lieber, was da ist | prüfen |

Achtung bei Reifen: Der DOT-Code enthält Woche und Jahr (`WWYY`, zum Beispiel
`0126` = Woche 1 von 2026), was sich als Text **nicht** richtig sortiert. Wenn
du `LOT` bei Reifen nutzen willst, erfasse die Charge als Jahr und Woche
(`2601`); andernfalls bleib bei FIFO.

**Permanente Inventur nach ABC (ergänzt du)**: A jede Woche, B jeden Monat, C
jedes Quartal (Praxis aus `docs/procesos/nichos.md` §3.7):

```json
{ "warehouseCode": "REF", "name": "ABC refacciones", "aDays": 7, "bDays": 30, "cDays": 90, "blind": true }
```

---

## 4. Eigene Regeln

Jede Regel folgt dem Zyklus des Standards: [Entwurf, simulieren, Im Test und aktivieren](estandar.md#93-eine-regel-schritt-für-schritt-anlegen). Wo jede greift:

```mermaid
flowchart LR
  A["Einlagerungsvorschlag"] --> B["Bewegung"] --> C["Korrigieren"]
  R1["4.1 Schweres nach unten"] -.-> A
  R2["4.2 Altteile nur in CASCOS-01"] -.-> B
  R3["4.3 Korrektur über 10 Stück"] -.-> C
```

![Eigene Regeln von REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas-propias.png?raw=true)

*Ergänzt du.* Zyklus des Standards (Abschnitt 9).

### 4.1 Schweres kommt nach unten

```mermaid
flowchart LR
  A(["Einlagerung vorschlagen"]) --> B{"Wiegt es mehr als 15 kg?"}
  B -->|nein| C(["Normaler Vorschlag"])
  B -->|ja| D["Bevorzugt Ebene 1 und<br/>schließt Ebenen 3 und 4 aus"]
  D --> E(["Vorschlag unten"])
```

Vorlage **Schweres kommt nach unten** mit 15 kg, bevorzugter Ebene 1 und
verbotenen Ebenen 3 und 4 (das Kleinteileregal hat 4 Ebenen):

```json
{ "template": "pesado_niveles_bajos", "code": "REF-PESADO-ABAJO",
  "params": { "weightKg": 15, "lowLevels": ["1"], "highLevels": ["3", "4"] },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

**Simulieren** mit 200 Wareneingängen: Für jeden der Lagerplatz, der
vorgeschlagen wurde, und der, der mit der Regel vorgeschlagen würde. Da sie nur
Vorschläge ändert, verlangt die Aktivierung keine Freigabe.

### 4.2 Altteile nur an ihrem Platz

```mermaid
flowchart LR
  A(["Ein Altteil umlagern"]) --> B{"Ziel für Lagerung oder Kommissionierung<br/>anders als CASCOS-01?"}
  B -->|ja| C(["Blockiert: gehört nach CASCOS-01"])
  B -->|nein: CASCOS-01, Tor<br/>oder Versand| D(["Wird ausgeführt"])
```

Die gebrauchten Batterien (Altteile) werden in `CASCOS-01` gesammelt, um sie
an den Hersteller zurückzugeben; gemischt mit den neuen verkauft jemand eine
gebrauchte.

```json
{ "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "REF-CASCOS" },
                     { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                     { "field": "location.code", "op": "neq", "value": "CASCOS-01" } ] },
  "then": [ { "action": "block", "message": "{item.sku} es un casco usado: va a CASCOS-01, no a {location.code}." } ] }
```

Punkt *Bewegung auf einen Lagerplatz*. Die Bedingung zur Nutzung lässt Tor und
Versand durch, über die das Altteil herein- und hinausgeht.

### 4.3 Große Korrekturen gibt eine Schichtleitung frei

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"Mehr als 10 Stück?"}
  B -->|ja| C(["Wartet auf Freigabe"])
  B -->|nein| D(["Wird übernommen"])
```

```json
{ "template": "ajuste_mayor_supervisor", "code": "REF-AJUSTE-10", "params": { "units": 10 },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

Zehn Zündkerzen sind wenig; zehn Batterien oder Reifen sind viel Geld. Willst du
nach Wert unterscheiden, nutze besser `inventory.adjust_approval_threshold_value`
mit den Stückkosten (`inventory.unit_cost`) pro Klasse.

---

## 5. Felder und Berichte

![Felder von REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/campos.png?raw=true)

| Entität | Code | Typ | Wofür |
|---|---|---|---|
| Artikel | `numero_parte_fabricante` | Text | Die Nummer auf dem Karton (410602581R) |
| Artikel | `requiere_casco` | ja/nein | Die Werkstatt muss die gebrauchte Batterie zurückgeben |
| Partner (Kunde) | `tipo_cliente` | Liste: Werkstatt, Fuhrpark, Theke | Berichte nach Kundentyp |

**„Zurückzugebende Altteile“**: Quelle *Bestand*; Filter *Artikelklasse*
gleich `REF-CASCOS`; Spalten Lagerplatz, SKU, Menge.

**„Fehlmengen beim Kommissionieren“**: Quelle *Auftragspositionen*; Filter
*Fehlmenge* größer als 0; gruppieren nach SKU mit Summe der Fehlmenge. Das ist
die Grundlage, um das Minimum jedes Fachs zu überprüfen.

---

## 6. Thema Taller

![Erscheinungsbild Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/apariencia.png?raw=true)

*Im Szenario enthalten.* Stahlgrau und Sicherheitsgelb, schmale Schrift, um am
Terminal schnell zu lesen, und Dichte **kompakt** (mehr Zeilen auf dem
Bildschirm an der Theke):

```json
{ "preset": "taller", "brandName": "El Pistón", "primary": "#334155", "accent": "#ca8a04",
  "background": "#f1f2f4", "surface": "#ffffff", "text": "#111827", "nav": "#1f2937",
  "font": "condensada", "radius": 4, "density": "compact", "fontScale": 1 }
```

![Kommissionieren bei El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true)

---

## 7. Was das System am Beispieltag aufhält

| Ausnahme | Was das System tut | Konfiguration, die es auslöst |
|---|---|---|
| Batterie ins normale Fachbodenregal | Lehnt die Einlagerung ab | `hazmat_requires_approved_location` und Lagerplatz ohne `hazmatApproved` |
| Bremsbeläge, die nicht im Fach liegen | `pick.short`: fordert eine Zählung an, und der Auftrag geht teilweise hinaus | `outbound.shortage_action` |
| Altteil, das die Werkstatt zurückgibt | Blindannahme nach `CASCOS-01` und Rücksendung an den Hersteller (`rtv.create`, `rtv.pick`, `rtv.ship`) | Zone und Klasse für Altteile |

## 8. Was noch nicht abgedeckt ist (ehrlich gesagt)

- Ersetzung von Teilenummern (die alte Nummer wird zur neuen) als Beziehung in
  den Stammdaten; heute nur als Ersatzartikel.
- Fahrzeugzuordnung (Jahr, Marke, Modell): liegt meist im Verkaufssystem.
- Slotting nach Umschlag, das von selbst umlagert: `view.slotting` schlägt vor,
  bewegt aber nicht.
- Alter der Batterie in Monaten als Bedingung einer Regel („wird nicht verkauft,
  wenn sie länger als 6 Monate nicht nachgeladen wurde“): Die Regeln lesen das
  MHD der Charge, nicht ihr Herstellungsdatum.
