<!-- fuente: docs/manuales/administracion/frio.md 37cffc928ae7 -->
# Administrationshandbuch: Kühlkette (Kühl- und Tiefkühlware)

[Español](../../../manuales/administracion/frio.md) · [English](../../../en/manuales/administracion/frio.md) · [简体中文](../../../zh-CN/manuales/administracion/frio.md) · [日本語](../../../ja/manuales/administracion/frio.md) · [Português](../../../pt-BR/manuales/administracion/frio.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** Branchenvariante des Administrationshandbuchs für ein Lebensmittel-Kühlhaus: was konfiguriert wird, mit welchen Werten und warum (zwei Kühlräume, Warengruppen, Einstellungen pro Warengruppe, Qualität, eigene Regeln, Felder und Thema).
- **Direkt zu:** [0. Das Beispiel laden](#0-das-beispiel-laden) · [3. Einstellungen pro Warengruppe](#3-einstellungen-pro-warengruppe) · [5. Eigene Regeln für die Kühlkette](#5-eigene-regeln-für-die-kühlkette) · [9. Was noch nicht abgedeckt ist](#9-was-noch-nicht-abgedeckt-ist-ehrlich-gesagt)

Branchenvariante des [Standardhandbuchs](estandar.md). Sie sagt, **was in einem
Lebensmittel-Kühlhaus konfiguriert wird, mit welchen Werten und warum**; die
allgemeinen Schritte jeder Seite stehen im Standardhandbuch.

Beispiellager: **Kühlhaus der erfundenen Marke „Cumbre Fría“** (Code `CFR`,
Thema **Glaciar**), das einen Laden und eine Großküche beliefert. Echte
Produkte: Milch Lala 1 L, Joghurt Yoplait 1 kg, Oaxaca-Käse Lala 400 g,
Tiefkühlgemüse La Huerta 500 g, Nuggets und Hähnchenbrust von Bachoco (Quellen
in `docs/procesos/nichos.md` §4.3).

![Bestand von Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true)

---

## 0. Das Beispiel laden

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["Organisation und Benutzer<br/>der Branche"]
  B --> C["Lager CFR: Kühlräume, Warengruppen,<br/>Artikel und Einstellungen pro Warengruppe"]
  C --> D["Ein Tag mit Temperatur außerhalb des Bereichs,<br/>angetauter Tiefkühlware und Schwund"]
  D --> E(["Screenshots und Handbuch; was als deins<br/>markiert ist, ergänzt du danach"])
```

```bash
pnpm seed:nicho frio                # Organisation NICHO-FRIO, Benutzer admin_frio
pnpm seed:nicho frio -- --completo
```

Jeder Block sagt, ob er **im Szenario enthalten ist** oder ob **du ihn
ergänzt**. Die Screenshots stammen aus dem Szenario.

**Was sich gegenüber einem Standardlager ändert**

| Thema | Standard | Kühlkette |
|---|---|---|
| Lagerplätze | Mischung erlaubt | **Ein Artikel und eine Charge pro Palette**, damit FEFO exakt ist |
| Temperatur | Umgebung | Zwei Kühlräume: **0 bis 4 °C** und **-18 °C oder kälter**; Tiefkühlware kommt nie in die Kühlung und umgekehrt |
| Wareneingang | Ohne Temperatur | **Temperatur pro Position**: Zu warme Kühlware wird abgelehnt; zu warme Tiefkühlware kommt **gesperrt** herein, und die Qualität entscheidet |
| Verbrauchsfolge | FIFO | **FEFO** mit unterschiedlicher Mindestrestlaufzeit pro Warengruppe (Molkereiprodukte 5 Tage, Fleisch 3, Tiefkühlware 30) |
| Einheit | Stück | Frisches Hähnchen **nach Kilo**, mit Dezimalstellen |
| Schwund | Gelegentlich | Täglich, wegen Ablauf, mit Grund |

Rechtsgrundlage (Zusammenfassung von `docs/procesos/nichos.md` §3.2):
NOM-251-SSA1-2009 (mexikanische Hygienenorm für Lebensmittel), Kühlung bei
höchstens 7 °C (5.5.2), Tiefkühlung, die das Produkt gefroren hält (5.5.3),
sichtbares Thermometer oder sichtbarer Datenlogger (5.2.5),
Temperaturaufzeichnung (6.6.1), Ablehnungskriterium beim Wareneingang:
Kühlware über 4 °C und Tiefkühlware mit Anzeichen von Antauen (5.6.7 und
Tabelle 1), und verarbeitete von unverarbeiteter Ware trennen (5.5.5).

---

## 1. Layout: zwei Kühlräume

![Lagerplätze von CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

*Im Szenario enthalten.*

| Zone | kind | Lagerplätze | Eigenschaften |
|---|---|---|---|
| `REF` Kühlraum 0 bis 4 °C | cold | Gänge `F1`, `F2`, 2 Ebenen × 2 Fächer | `pallet_single`, `refrigerated`, `allowMixedItems: false`, `allowMixedLots: false` |
| `CON` Tiefkühlraum -18 °C | cold | Gang `C1`, 2 Ebenen × 2 Fächer | `pallet_single`, `frozen`, ohne Mischungen |
| `CON` | | `C-CUA` Quarantäne tiefgekühlt; `C-MERMA` Schwund tiefgekühlt | `frozen` |

```json
{ "warehouseCode": "CFR", "zoneCode": "REF", "role": "storage", "aisles": ["F1", "F2"],
  "racks": 8, "levels": 2, "positions": 2, "kind": "pallet_single",
  "temperatureClass": "refrigerated", "allowMixedItems": false, "allowMixedLots": false }
```

Auch Quarantäne und Schwund sind tiefgekühlt: Gesperrte Tiefkühlware bleibt
Tiefkühlware, während die Qualität entscheidet.

Mit eingeschaltetem `location.enforce_temperature_class` (Standardwert) zeigt
das Szenario den typischen Fehler: Der Staplerfahrer will das Tiefkühlgemüse
auf `F2-01-01-01` abstellen, „weil es näher am Tor war“, und das System lehnt
ab („FRI-LAHUERTA-COMB-500 ist tiefgekühlt, und der Lagerplatz F2-01-01-01 ist
gekühlt“).

---

## 2. Warengruppen, Gruppen und Artikel

![Lagerregeln von CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas.png?raw=true)

### 2.1 Klassen (im Szenario enthalten)

| Klasse | Übergeordnet | Artikel |
|---|---|---|
| `CFR-REFRIG` Kühlware | — | — |
| `CFR-LACTEO` Molkereiprodukte | `CFR-REFRIG` | Milch Lala, Yoplait, Oaxaca-Käse |
| `CFR-CARNE` Frischfleisch | `CFR-REFRIG` | Brust und Filet von Bachoco nach Kilo |
| `CFR-CONG` Tiefkühlware | — | Gemüse La Huerta, Nuggets Bachoco, tiefgekühlte Brust |

### 2.2 Artikel nach Kilo

Die frische Brust wird in Kilo gelagert und gezählt (Basiseinheit `KG`) und mit
Dezimalstellen kommissioniert (ein Auftrag über 10.5 kg):

```json
{ "sku": "FRI-BACHOCO-PECHUGA-KG", "description": "Bachoco Pechuga de pollo fresca (Por kilo)",
  "itemClassCode": "CFR-CARNE", "baseUom": "KG", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

Wenn du sie lieber stückweise mit tatsächlichem Gewicht führst, nutze
`catchWeight: true` mit ihrem Nenngewicht und der Toleranz
`item.catch_weight_tolerance_pct` (Standard §3.6).

### 2.3 Rohes immer unter Verzehrfertigem (ergänzt du)

Im Kühlraum stehen rohes Hähnchen und verzehrfertige Molkereiprodukte
nebeneinander. Der Food Code der FDA verlangt, rohe Ware tierischer Herkunft
von Verzehrfertigem zu trennen, mit dem Rohen unten, damit es nicht darauf tropft.

1. **Gruppen → Neue Gruppe**:
   ```json
   { "code": "CFR-G-CRUDO", "name": "Crudo de origen animal", "category": "food_safety" }
   { "code": "CFR-G-LISTO", "name": "Listo para comer", "category": "food_safety" }
   ```
2. **Zuweisen**: `CFR-G-CRUDO` an die Klasse `CFR-CARNE`; `CFR-G-LISTO` an die
   Klasse `CFR-LACTEO`.
3. **Verträglichkeit → Regel festlegen**, nur für die Zone `REF`:
   ```json
   { "groupA": "CFR-G-CRUDO", "groupB": "CFR-G-LISTO", "separation": "below",
     "warehouseCode": "CFR", "zoneCode": "REF", "note": "Crudo abajo de listo para comer (Food Code); NOM-251 5.5.5" }
   ```
4. Beim Speichern warnt die Seite, wenn heute Hähnchen über einem
   Molkereiprodukt liegt; der Bereich **Nicht regelkonformer Bestand** listet es
   zum Umlagern auf.

Ergebnis: Brust auf Ebene 2 einer Säule einzulagern, auf deren Ebene 1 Joghurt
steht, wird abgelehnt; auf Ebene 1 geht es durch.

---

## 3. Einstellungen pro Warengruppe

![Einstellungen von CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true)

Der Schlüssel dieser Branche: **Jede Warengruppe bestimmt ihren Bereich, ihre
Aktion und ihre Mindestrestlaufzeit**. Gib unter **Einstellungen**
`FRI-BACHOCO-NUGGETS-500` ein und danach `FRI-LALA-ENTERA-1L`: Die Spalte
**Quelle** wechselt zwischen `CFR-CONG` und `CFR-LACTEO`.

| Einstellung | Ebene | Wert | Warum | Herkunft |
|---|---|---|---|---|
| `outbound.allocation_strategy` | Lager `CFR` | `"FEFO"` | Was zuerst abläuft, geht zuerst hinaus | Szenario |
| `inbound.putaway_strategy` | Lager `CFR` | `["empty_location"]` | Eine Charge pro Palette: immer auf ein leeres Fach | Szenario |
| `inbound.putaway_zone_codes` | Klasse `CFR-REFRIG` | `["REF"]` | Kühlware in ihren Kühlraum (erben Molkereiprodukte und Fleisch) | Szenario |
| `inbound.putaway_zone_codes` | Klasse `CFR-CONG` | `["CON"]` | Tiefkühlware in ihren | Szenario |
| `inbound.temperature_range_c` | Klasse `CFR-REFRIG` | `{"min":0,"max":4}` | Ablehnungskriterium der NOM-251 | Szenario |
| `inbound.temperature_out_of_range_action` | Klasse `CFR-REFRIG` | `"reject"` | Zu warme Molkereiprodukte oder zu warmes Hähnchen kommen nicht herein | Szenario |
| `inbound.temperature_range_c` | Klasse `CFR-CONG` | `{"min":-30,"max":-15}` | Tiefkühlware | Szenario |
| `inbound.temperature_out_of_range_action` | Klasse `CFR-CONG` | `"quarantine"` | Zu warme Tiefkühlware kommt **gesperrt** herein; die Qualität prüft auf Eiskristalle | Szenario |
| `outbound.min_remaining_shelf_life_days` | Klasse `CFR-LACTEO` | `5` | Mindestrestlaufzeit beim Kunden | Szenario |
| `outbound.min_remaining_shelf_life_days` | Klasse `CFR-CARNE` | `3` | | Szenario |
| `outbound.min_remaining_shelf_life_days` | Klasse `CFR-CONG` | `30` | | Szenario |
| `ui.theme` | Lager `CFR` | Thema Glaciar | Abschnitt 7 | Szenario |
| `inbound.require_temperature` | Klassen `CFR-REFRIG` und `CFR-CONG` | `true` | Damit nichts ohne Messung angenommen wird | ergänzt du |
| `lpn.allow_mixed_lots` | Lager `CFR` | `false` | Palette mit einer Charge | ergänzt du |
| `outbound.over_pick_tolerance_pct` | Klasse `CFR-CARNE` | `3` | Nach Kilo geht es nie genau auf: bis zu 3% mehr werden akzeptiert | ergänzt du |
| `inventory.require_reason_catalog` | Lager `CFR` | `true` | Jeder Schwund mit einem Grund aus dem Katalog | ergänzt du |

Lege für die letzte den Schwundgrund „Ablauf“ an, bevor du sie einschaltest:

```json
{ "code": "CADUCIDAD", "category": "shrinkage", "direction": "out", "requiresApproval": false, "warehouseCode": "CFR" }
```

---

## 4. Qualität und Freigaben

```mermaid
flowchart TD
  A(["Zu warme Tiefkühlware"]) --> B["quarantine in CFR-CONG:<br/>kommt gesperrt nach C-CUA"]
  B --> C["receipt.inspection_decide<br/>durch jemanden, der nicht angenommen hat"]
  C --> D{"Prüfentscheid"}
  D -->|abgelehnt| E(["Beschädigt: Vernichtung<br/>mit Freigabe"])
  D -->|freigegeben| F(["Einlagerung in den Kühlraum"])
  G(["Charge ohne ausreichende Restlaufzeit"]) --> H["Wird nicht zugeteilt"]
  H --> I["inventory.adjust shrinkage, CADUCIDAD"]
  I -->|überschreitet den Schwellenwert| J(["Freigabe"])
  K(["Ausfall eines Kühlraums"]) --> L(["inventory.hold_place pro Lagerplatz"])
```

![Freigaben von CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/aprobaciones.png?raw=true)

Im Szenario nutzt die Qualitätsverantwortliche die Rolle Schichtleitung. Was sie
tut und wo es konfiguriert wird:

| Moment | Befehl | Konfiguration |
|---|---|---|
| Nuggets kommen mit -12 °C an | Kommen gesperrt nach `C-CUA`, mit offener Prüfung | `temperature_out_of_range_action = quarantine` in `CFR-CONG` |
| Die Qualität sieht Eiskristalle | `receipt.inspection_decide` abgelehnt, Verwendung beschädigt | Vier Augen: Wer angenommen hat, entscheidet nicht |
| Milch, die in 3 Tagen abläuft (verlangt sind 5) | Wird nicht zugeteilt; geht als Schwund `inventory.adjust` Kategorie `shrinkage`, Grund `CADUCIDAD` hinaus | Mindestrestlaufzeit von `CFR-LACTEO`; Freigabeschwelle für Korrekturen |
| Ausfall eines Kühlraums | Bestand jedes Lagerplatzes mit `inventory.hold_place` sperren | (eine ganze Zone auf einmal sperren fehlt noch; siehe Abschnitt 9) |

Wenn du eine eigene Rolle willst, kopiere **Schichtleitung** als „Qualität“ und
behalte `receipt.inspection_decide`, `inventory.hold_place`, `inventory.hold_release`,
`lot.hold`, `lot.release`, `disposal.create` und die Abfragen.

---

## 5. Eigene Regeln für die Kühlkette

Jede Regel folgt dem Zyklus des Standards: [Entwurf, simulieren, Im Test und aktivieren](estandar.md#93-eine-regel-schritt-für-schritt-anlegen). Wo jede greift:

```mermaid
flowchart LR
  A["Annehmen"] --> B["Aufgaben"] --> C["Zuteilung"]
  R1["5.1 Temperatur Pflicht"] -.-> A
  R2["5.2 Warnung am Grenzwert"] -.-> A
  R3["5.3 Kühlware zuerst einlagern"] -.-> B
  R4["5.4 Großküche: 7 Tage"] -.-> C
```

![Eigene Regeln von CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas-propias.png?raw=true)

*Ergänzt du.* Der Zyklus ist der des Standards (Abschnitt 9): Entwurf →
simulieren → Im Test → aktivieren.

### 5.1 Temperatur beim Annehmen Pflicht

```mermaid
flowchart LR
  A(["Kühl- oder Tiefkühlware annehmen"]) --> B{"Ist eine Temperatur dabei?"}
  B -->|ja| C(["Weiter zur Bereichsprüfung"])
  B -->|nein| D{"Status der Regel"}
  D -->|Im Test| E(["Warnt nur: hätte die Angabe verlangt"])
  D -->|aktiv| F["Der Handscanner verlangt die Temperatur"]
  F --> C
```

Vorlage **Temperatur Pflicht bei gekühlter Ware** (Kühl- und Tiefkühlware), Code
`CFR-TEMP`, gilt für das Lager `CFR`:

```json
{ "template": "temperatura_al_recibir", "code": "CFR-TEMP", "scope": { "kind": "warehouse", "code": "CFR" } }
```

Sie tut dasselbe wie `inbound.require_temperature`, aber als Regel: So kannst du
es ein paar Tage testen (im Test warnt sie nur), bevor es Pflicht wird.

### 5.2 Warnung, wenn die Temperatur am Grenzwert liegt

```mermaid
flowchart LR
  A(["Kühlware annehmen"]) --> B{"3.5 °C oder mehr?"}
  B -->|nein| C(["Ohne Warnung"])
  B -->|ja| D(["Wird mit Warnung angenommen:<br/>Datenlogger prüfen"])
```

Ein Molkereiprodukt mit 3.8 °C kommt herein (der Bereich ist 0 bis 4), aber es
lohnt sich, den Datenlogger des Lkw zu prüfen. Neue Regel:

1. **Neue Regel**, Code `CFR-LIMITE`, **Wann geprüft wird**: *Beim Annehmen*.
2. **Wenn…** (alle): `item.classes` enthält `CFR-REFRIG`; `input.temperatureC`
   größer oder gleich `3.5`.
3. **Dann…**: *Nur warnen*.
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "CFR-REFRIG" },
                        { "field": "input.temperatureC", "op": "gte", "value": 3.5 } ] },
     "then": [ { "action": "warn", "message": "{item.sku} llegó en el límite de temperatura: revisa el registrador del camión." } ] }
   ```
4. **Simulieren** mit den letzten **Wareneingängen**: Es zeigt, bei wie vielen
   Positionen gewarnt worden wäre. Da sie nur warnt, verlangt die Aktivierung
   keine Freigabe.

### 5.3 Kühlware wird zuerst eingelagert

```mermaid
flowchart LR
  A(["Eine Aufgabe entsteht"]) --> B{"Einlagerung von Kühl-<br/>oder Tiefkühlware?"}
  B -->|ja| C(["Priorität 1"])
  B -->|nein| D(["Ihre normale Priorität"])
```

Am Tor erwärmt sich die Ware: Einlagerungsaufgaben für Kühlware bekommen die
höchste Priorität.

```json
{ "code": "CFR-ACOMODO-1", "name": "Acomodo de frío primero", "hook": "task.assign", "priority": 10,
  "scope": { "kind": "warehouse", "code": "CFR" },
  "definition": {
    "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "putaway" },
                       { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] } ] },
    "then": [ { "action": "set_priority", "value": 1 } ] } }
```

Simuliere mit **offenen Aufgaben**: Es zeigt, welche Aufgaben in der Priorität
steigen würden.

### 5.4 Die Großküche verlangt 7 Tage Restlaufzeit

```mermaid
flowchart LR
  A(["Auftrag der Küche zuteilen"]) --> B["Mindestrestlaufzeit: die strengste<br/>von Warengruppe und Kunde"]
  B -->|Molkereiprodukte| C(["7 Tage: der Kunde gewinnt"])
  B -->|Tiefkühlware| D(["30 Tage: die Warengruppe gewinnt"])
```

```json
{ "template": "cliente_fefo_dias", "code": "CFR-COCINA-7", "params": { "customerCode": "CFR-COCINAINDUSTRIALSUR", "minDays": 7 },
  "scope": { "kind": "warehouse", "code": "CFR" } }
```

Die strengste Mindestrestlaufzeit gewinnt: Für die Molkereiprodukte dieses
Kunden gelten 7 Tage (mehr als die 5 der Warengruppe); für die Tiefkühlware
bleiben es 30.

---

## 6. Felder und Berichte

![Felder von CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/campos.png?raw=true)

*Ergänzt du.*

| Entität | Code | Typ | Wofür |
|---|---|---|---|
| Wareneingang | `registrador_en_rango` | ja/nein, Pflicht | Der Datenlogger des Lkw hat keine Abweichungen gemeldet |
| Wareneingang | `placas` | Text | Kennzeichen des Kühlkoffers |
| Wareneingang | `temp_caja_c` | Zahl, -30 bis 30 | Temperatur im Laderaum des Lkw beim Öffnen |
| Artikel | `vida_util_dias` | Zahl | Haltbarkeit ab Werk, um den Prozentsatz der Restlaufzeit zu berechnen |

```json
{ "entity": "receipt", "code": "registrador_en_rango", "label": "Registrador del camión en rango", "dataType": "boolean", "required": true }
```

![Berichte von CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reportes.png?raw=true)

**„Temperaturen pro Wareneingang“**: Quelle *Wareneingänge*; Spalten Beleg,
Lieferant, SKU, Charge, Temperatur °C, Angenommen und das Feld
`registrador_en_rango`; Sortierung nach Datum. Das ist die Aufzeichnung, die die
NOM-251 verlangt (6.6.1).

**„Schwund wegen Ablauf“**: Quelle *Bewegungen*; Filter *Grund* gleich
`CADUCIDAD`; gruppieren nach SKU mit Summe der Menge; pro Monat.

---

## 7. Thema Glaciar

![Erscheinungsbild Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/apariencia.png?raw=true)

*Im Szenario enthalten.* Eisblau mit Cyan, geometrische Schrift und
abgerundete Ecken:

```json
{ "preset": "glaciar", "brandName": "Cumbre Fría", "primary": "#155e8a", "accent": "#0e7490",
  "background": "#eef5fa", "surface": "#ffffff", "text": "#0c1d2b", "nav": "#0b2a40",
  "font": "geometrica", "radius": 12, "density": "comfortable", "fontScale": 1 }
```

Im Kühlraum wird mit Handschuhen gearbeitet: Lass die Dichte auf **bequem** und
erhöhe die Schriftgröße auf 1.15×, wenn die Terminals klein sind. So sieht die
Annahme mit Temperatur am Terminal aus:

![Annehmen bei Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true)

---

## 8. Was das System am Beispieltag aufhält

| Ausnahme | Was das System tut | Konfiguration, die es auslöst |
|---|---|---|
| Joghurt mit 9 °C | Lehnt die Position ab; `receipt.refuse` Grund `temperature` | Bereich und Aktion von `CFR-REFRIG` |
| Nuggets mit -12 °C | Kommen gesperrt herein; die Qualität entscheidet auf beschädigt | Aktion `quarantine` von `CFR-CONG` |
| Tiefkühlware in den Kühlraum | Lehnt die Einlagerung ab | Temperatur von Lagerplatz und Artikel |
| Milch mit 3 Tagen Restlaufzeit (verlangt sind 5) | Wird nicht kommissioniert; geht als Schwund mit Grund hinaus | Mindestrestlaufzeit von `CFR-LACTEO` |

## 9. Was noch nicht abgedeckt ist (ehrlich gesagt)

- Laufende Temperaturaufzeichnung der Kühlräume (Sensoren) und Alarm.
- Höchstzeit außerhalb der Kühlung zwischen Tor und Kühlraum.
- Das Gewicht aus dem GS1-128-Code des Kartons lesen (Charge und MHD werden schon gelesen).
- Alles in einem Kühlraum auf einmal sperren, wenn das Gerät ausfällt: Heute
  geht das pro Lagerplatz (`inventory.hold_place`).
- Das Feld `vida_util_dias` in diesem Handbuch dient nur zur Information: Noch
  nutzt keine Regel es. Um von einem Kunden einen Prozentsatz der Restlaufzeit
  zu verlangen, nutze `customer.rotation_set` mit `minShelfLifePct`.
