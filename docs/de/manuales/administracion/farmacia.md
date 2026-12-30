<!-- fuente: docs/manuales/administracion/farmacia.md cd07889f962c -->
# Administrationshandbuch: Apotheke und Medizinprodukte

[Español](../../../manuales/administracion/farmacia.md) · [English](../../../en/manuales/administracion/farmacia.md) · [简体中文](../../../zh-CN/manuales/administracion/farmacia.md) · [日本語](../../../ja/manuales/administracion/farmacia.md) · [Português](../../../pt-BR/manuales/administracion/farmacia.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** Branchenvariante des Administrationshandbuchs für ein Pharma-Distributionszentrum: was konfiguriert wird, mit welchen Werten und warum (Zonen mit Quarantäne, Klassen, Einstellungen, fachlich verantwortliche Person, eigene Regeln, Felder und Thema).
- **Direkt zu:** [0. Das Beispiel laden](#0-das-beispiel-laden) · [4. Fachlich verantwortliche Person](#4-rollen-die-fachlich-verantwortliche-person) · [5. Eigene Regeln für die Apotheke](#5-eigene-regeln-für-die-apotheke) · [9. Was noch nicht abgedeckt ist](#9-was-noch-nicht-abgedeckt-ist-ehrlich-gesagt)

Branchenvariante des [Standardhandbuchs](estandar.md). Hier wird nicht
wiederholt, wie jede Seite funktioniert: Es geht darum, **was in einem
Pharma-Distributionszentrum konfiguriert wird, mit welchen Werten und warum**,
und wie es aussieht. Die allgemeinen Schritte (wie man eine Einstellung setzt,
wie man eine Regel simuliert) stehen im Standardhandbuch; hier wird darauf verlinkt.

Beispiellager: **Pharma-Distributionszentrum der erfundenen Marke „Botica
Alameda“** (Code `FAR`, Thema **Botica**), das zwei Apotheken beliefert. Die
Produkte sind echt (Tempra, Amoxil, Rivotril, Humulin N, Electrolit, BD
Plastipak …), mit ihrer Quelle in `docs/procesos/nichos.md` §4.2.

![Bestand von Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true)

---

## 0. Das Beispiel laden

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["Organisation NICHO-FARMACIA<br/>und Benutzer admin_farmacia"]
  B --> C["Lager FAR mit Zonen, Klassen,<br/>Artikeln und Einstellungen: nur Befehle"]
  C --> D["Ein Betriebstag mit<br/>seinen Ausnahmen"]
  D --> E(["Was mitkommt: Screenshots und Handbuch.<br/>Was du ergänzt: markierte Abschnitte"])
```

```bash
pnpm seed:nicho farmacia            # Organisation NICHO-FARMACIA, Benutzer admin_farmacia
pnpm seed:nicho farmacia -- --completo
```

Das Szenario baut das Lager **nur mit Befehlen** auf und spielt einen
Betriebstag mit seinen Ausnahmen durch. In diesem Handbuch sagt jeder Block, ob
er **im Szenario enthalten ist** oder ob **du ihn ergänzt**, indem du den
Schritten folgst. Die Screenshots stammen aus dem Szenario: Was du ergänzt,
erscheint auf deinen Seiten, sobald du es konfigurierst.

**Was sich gegenüber einem Standardlager ändert**

| Thema | Standard | Apotheke |
|---|---|---|
| Wareneingang | Bei der Annahme verfügbar | Alles in **Quarantäne**; frei gibt die fachlich verantwortliche Person (in Mexiko *responsable sanitario*), die nicht angenommen hat |
| Temperatur | Umgebung | **Kühlkette 2 bis 8 °C** mit gekühlter Quarantäne; außerhalb des Bereichs wird am Tor abgewiesen |
| Kontrollpflichtige Arzneimittel | — | Nur im **Käfig**, auch ihre Quarantäne; doppelter Scan; nur eine Rolle bearbeitet sie |
| Verbrauchsfolge | FIFO | Strenges **FEFO**; keine Annahme mit weniger als 180 Tagen und keine Kommissionierung mit weniger als 90 |
| Lagerplatz | Mischung erlaubt | **Ein Produkt pro Fach** (vermeidet Verwechslung ähnlicher Darreichungsformen) |
| Chargenrückruf | Gelegentlich | Innerhalb von Stunden: `lot.hold`, und die Charge wird nicht mehr zugeteilt |

Rechtsgrundlage (Zusammenfassung von `docs/procesos/nichos.md` §3.4): Ley General
de Salud (mexikanisches Gesundheitsgesetz), Reglamento de Insumos para la Salud,
Ergänzung der FEUM (mexikanisches Arzneibuch) für Betriebe und die Alta
Directiva Sanitaria der COFEPRIS (mexikanische Gesundheitsbehörde) für
Großhändler (Charge und MHD bei jeder Transaktion erfassen, Aufzeichnungen 3
Jahre aufbewahren, verdächtige Ware absondern, Rückverfolgbarkeit für Rückrufe).
Der Leitfaden der WHO (TRS 1025, Anhang 7) verlangt getrennte Bereiche für
Quarantäne, Abgelehntes und kontrollpflichtige Arzneimittel oder ein
elektronisches System mit gleichwertiger Sicherheit.

---

## 1. Layout: Zonen mit eigener Quarantäne

![Lagerplätze von FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

*Im Szenario enthalten.* Der Kerngedanke: **Auch die Quarantäne ist ein
Lagerplatz**, deshalb braucht Gekühltes eine gekühlte Quarantäne und
Kontrollpflichtiges eine kontrollierte Quarantäne.

| Zone | kind | Lagerplätze | Eigenschaften | Warum |
|---|---|---|---|---|
| `AND`, `SAL`, `DEV` | dock, staging, storage | `REC-01`, `PREP-01`, `EMB-01`, `DEV-01` | — | In jedem Lager vorhanden |
| `CUA` Quarantäne (Umgebung) | quarantine | `CUA-01`, `CUA-02` | Nutzung und Typ `quarantine` | Das Angenommene wartet auf den Prüfentscheid |
| `GEN` Allgemein 15 bis 25 °C | storage | `A`/`B`-Regal-Ebene-Fach, 3 Ebenen × 2 Fächer, Fachbodenregal | `allowMixedItems: false`, `allowMixedLots: true` | Ein Produkt pro Fach; Chargen desselben Produkts schon |
| `RED` Kühlkette 2 bis 8 °C | cold | `R-01-01-01` … und `R-CUA` | `temperatureClass: refrigerated`, ein Produkt pro Fach | Insuline; `R-CUA` ist die gekühlte Quarantäne |
| `CTRL` Käfig für kontrollpflichtige Arzneimittel | controlled | `K-01-01-01` … und `K-CUA` | `controlled: true` | Psychopharmaka; `K-CUA` ist die kontrollierte Quarantäne |

Befehl, mit dem das allgemeine Lager erzeugt wird (Abschnitt 2.5 des Standards):

```json
{ "warehouseCode": "FAR", "zoneCode": "GEN", "role": "storage", "aisles": ["A", "B"],
  "racks": 6, "levels": 3, "positions": 2, "kind": "shelf",
  "allowMixedItems": false, "allowMixedLots": true }
```

Und die gekühlte Quarantäne, ein einzelner Lagerplatz mit der Temperatur des Kühlraums:

```json
{ "warehouseCode": "FAR", "zoneCode": "RED", "code": "R-CUA", "role": "quarantine",
  "kind": "quarantine", "temperatureClass": "refrigerated" }
```

---

## 2. Klassen, Gruppen und Artikel

![Lagerregeln von FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas.png?raw=true)

### 2.1 Klassen (im Szenario enthalten)

| Klasse | Übergeordnet | Artikel |
|---|---|---|
| `FAR-MED` Arzneimittel | — | Tempra, Aspirina, Amoxil, Omeprazol, Metformina, Electrolit |
| `FAR-REDFRIA` Kühlkette (2 bis 8 °C) | `FAR-MED` | Humulin N Durchstechflasche und KwikPen |
| `FAR-CTRL` Kontrollpflichtig | `FAR-MED` | Rivotril (Clonazepam 2 mg) |
| `FAR-DISP` Medizinprodukte | — | Spritze BD Plastipak 3 ml |

Die Unterklassen erben, was in `FAR-MED` steht (FEFO, Mindestrestlaufzeit),
und legen nur ihr Eigenes fest (Zone, Temperatur).

### 2.2 Artikel

Echtes Beispiel: Das Insulin Humulin N wird bei 2 bis 8 °C gelagert und darf
nicht gefrieren (Fachinformation). Es wird mit Charge, MHD und Temperatur
angelegt:

```json
{ "sku": "FAR-HUMULIN-N-10ML", "description": "Humulin N (Lilly) Insulina humana isófana 100 UI/ml (Frasco ámpula de 10 ml)",
  "itemClassCode": "FAR-REDFRIA", "baseUom": "PZA", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

Und das Clonazepam als kontrollpflichtig: `"controlled": true`, Klasse `FAR-CTRL`.

### 2.3 Gruppen und Einschränkungen (ergänzt du)

Die Klassen schicken jedes Produkt schon in seine Zone; die Gruppen sorgen
dafür, dass **die Zone nichts anderes annimmt**, damit niemand den Kühlraum mit
Ware für Raumtemperatur füllt, „weil Platz war“.

1. **Lagerregeln → Gruppen → Neue Gruppe**:
   ```json
   { "code": "FAR-G-FRIO", "name": "Red fría", "category": "temperature", "preferredZoneCodes": ["RED"] }
   { "code": "FAR-G-CTRL", "name": "Controlado", "category": "pharma", "preferredZoneCodes": ["CTRL"] }
   ```
2. **Gruppe zuweisen oder entfernen**: `FAR-G-FRIO` an die Klasse `FAR-REDFRIA`;
   `FAR-G-CTRL` an die Klasse `FAR-CTRL`.
3. **Verträglichkeit → Einschränkungen pro Zone**: Zone `RED` **nimmt nur**
   `FAR-G-FRIO` an; Zone `CTRL` **nimmt nur** `FAR-G-CTRL` an.
   ```json
   { "warehouseCode": "FAR", "zoneCode": "RED", "groupCode": "FAR-G-FRIO", "mode": "only" }
   ```
4. Reiter **Pro Artikel** mit `FAR-HUMULIN-N-PEN`: Er muss anzeigen, dass der
   Artikel `FAR-G-FRIO` von der Klasse `FAR-REDFRIA` geerbt hat und die
   bevorzugte Zone `RED` ist.

Der Kern verhindert schon, dass ein kontrollpflichtiger Artikel den Käfig
verlässt: Im Szenario wird das Umlagern des Rivotril nach `A-01-01-01` abgelehnt
mit „FAR-RIVOTRIL-2-30 ist ein kontrollpflichtiger Artikel: Er wird nur auf
kontrollierten Lagerplätzen gelagert …“.

---

## 3. Einstellungen

![Einstellungen von FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ajustes.png?raw=true)

Gib unter **Einstellungen** bei „Anzeigen für den Artikel“ `FAR-HUMULIN-N-PEN`
ein: Die Spalte **Quelle** zeigt, was vom Lager und was von der Klasse kommt.

| Einstellung | Ebene | Wert | Warum | Herkunft |
|---|---|---|---|---|
| `outbound.allocation_strategy` | Lager `FAR` | `"FEFO"` | Was zuerst abläuft, geht zuerst hinaus | Szenario |
| `outbound.min_remaining_shelf_life_days` | Lager `FAR` | `90` | Vorgabe der belieferten Apotheken | Szenario |
| `inbound.receive_to_quarantine` | Lager `FAR` | `true` | Alles wartet auf die fachliche Freigabe | Szenario |
| `inbound.min_shelf_life_days` | Lager `FAR` | `180` | Eine Charge mit weniger als 180 Tagen wird nicht angenommen | Szenario |
| `inbound.putaway_zone_codes` | Lager `FAR` | `["GEN","CUA"]` | Standardzonen für die Einlagerung | Szenario |
| `inbound.putaway_zone_codes` | Klasse `FAR-REDFRIA` | `["RED"]` | Gekühltes in den Kühlraum | Szenario |
| `inbound.putaway_zone_codes` | Klasse `FAR-CTRL` | `["CTRL"]` | Kontrollpflichtiges in den Käfig | Szenario |
| `inbound.temperature_range_c` | Klasse `FAR-REDFRIA` | `{"min":2,"max":8}` | Bereich der Kühlkette | Szenario |
| `inbound.temperature_out_of_range_action` | Klasse `FAR-REDFRIA` | `"reject"` | Außerhalb des Bereichs kommt nichts hinein | Szenario |
| `ui.theme` | Lager `FAR` | Thema Botica | Siehe Abschnitt 7 | Szenario |
| `inbound.require_temperature` | Klasse `FAR-REDFRIA` | `true` | Damit niemand Insulin ohne erfasste Temperatur annimmt | ergänzt du |
| `inbound.allow_keyed_entry` | Klasse `FAR-CTRL` | `false` | Kontrollpflichtiges wird gescannt, nicht getippt | ergänzt du |
| `lpn.allow_mixed_lots` | Lager `FAR` | `false` | Eine Palette oder ein Karton, eine Charge: Der Rückruf ist exakt | ergänzt du |
| `location.pick_forbid_mixed_expiry` | Lager `FAR` | `true` | Beim Kommissionieren ein einziges MHD pro Fach | ergänzt du |
| `security.mfa_required_roles` | Organisation | `["admin","supervisor","responsable_sanitario"]` | Wer freigibt und sperrt, mit zweitem Faktor | ergänzt du |

Ergebnis in der Lagerhalle (Szenario): Eine zweite Insulinlieferung mit **11 °C**
wird am Tor abgewiesen und mit `receipt.refuse` und Grund `temperature` erfasst;
ein Amoxil, das in **60 Tagen** abläuft, wird wegen kurzer Restlaufzeit abgelehnt.

---

## 4. Rollen: die fachlich verantwortliche Person

```mermaid
flowchart LR
  A(["Schichtleitung kopieren als<br/>responsable_sanitario"]) --> B["Ansehen, prüfen,<br/>sperren und freigeben lassen"]
  B --> C["user.set_roles mit Reichweite<br/>nur auf das Lager FAR"]
  C --> D(["Gibt Quarantänen frei"])
  D -.->|dieselbe Person hat angenommen| X["Kann es nicht freigeben"]
```

![Rollen von FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/roles.png?raw=true)

*Ergänzt du.* Im Szenario nutzt die Qualitätsverantwortliche die Rolle
Schichtleitung; in einer echten Apotheke lohnt sich eine eigene Rolle mit genau
dem Nötigen:

1. **Rollen und Berechtigungen → Neue Rolle** (oder **Kopieren als…** von
   Schichtleitung und entfernen, was zu viel ist).
2. Code `responsable_sanitario`, Name „Responsable sanitario“.
3. Berechtigungen:
   ```json
   { "code": "responsable_sanitario", "name": "Responsable sanitario",
     "permissions": ["me.*", "view.*", "report.run", "approval.decide",
       "receipt.inspection_decide", "lot.hold", "lot.release",
       "inventory.hold_place", "inventory.hold_release", "inventory.change_status",
       "disposal.create", "count.plan_create", "count.submit"] }
   ```
4. Weise sie der Person zu (`user.set_roles`), mit Reichweite nur auf das Lager `FAR`.

Vier-Augen-Regeln, die das System schon mitbringt und die dieser Betrieb
braucht: Wer angenommen hat, kann die Quarantäne nicht freigeben; eine gesperrte
Charge gibt eine andere Person frei (`inventory.release_requires_other_person`);
die Vernichtung (`disposal.create`) verlangt immer eine Freigabe und hält
Methode, Zeugen und Protokollnummer fest.

---

## 5. Eigene Regeln für die Apotheke

Jede Regel folgt dem Zyklus des Standards: [Entwurf, simulieren, Im Test und aktivieren](estandar.md#93-eine-regel-schritt-für-schritt-anlegen). Wo jede greift:

```mermaid
flowchart LR
  A["Zuteilung"] --> B["Aufgaben"] --> C["Kommissionieren"] --> D["Korrigieren"]
  R3["5.3 Farmacia Centro: 120 Tage"] -.-> A
  R2["5.2 Kontrollpflichtiges nur für die Verantwortliche"] -.-> B
  R1["5.1 Doppelter Scan bei Kontrollpflichtigem"] -.-> C
  R4["5.4 Korrektur bei Kontrollpflichtigem mit Freigabe"] -.-> D
```

![Eigene Regeln von FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true)

*Ergänzt du.* Vier Regeln, mit dem ganzen Zyklus: anlegen, simulieren, testen
und aktivieren (Abschnitt 9 des Standards).

### 5.1 Doppelter Scan bei kontrollpflichtigen Arzneimitteln beim Kommissionieren

```mermaid
flowchart LR
  A(["Kommissionieren"]) --> B{"Kontrollpflichtiger Artikel?"}
  B -->|nein| Z(["Läuft normal weiter"])
  B -->|ja| C["Der Handscanner verlangt einen zweiten Scan"]
  C --> D{"Stimmt er mit der SKU oder<br/>einem Code des Artikels überein?"}
  D -->|ja| Z
  D -->|nein| C
  B -.->|die Regel schlägt fehl| X["Sicherheitshalber stoppen"]
```

1. **Eigene Regeln → Vorlagen → Kontrollpflichtiges mit doppeltem Scan beim Kommissionieren**.
2. Code `FAR-CTRL-2ESC`, **Gilt für**: Lager `FAR`.
   ```json
   { "template": "controlado_doble_escaneo", "code": "FAR-CTRL-2ESC", "scope": { "kind": "warehouse", "code": "FAR" } }
   ```
   Die Vorlage bringt *Sicherheitshalber stoppen* schon mit, falls die Regel ausfällt.
3. **Simulieren** mit einem Fall von Hand: `item.controlled = true`. Das
   Ergebnis muss sagen, dass die Regel den zweiten Scan verlangen würde.
4. **Testen** für zwei Tage; unter **Verlauf → Was sie bewirkt hat** siehst du
   jede Kommissionierung von Rivotril, die sie ausgelöst hätte.
5. **Aktivieren**. Da sie eine Angabe verlangt, gibt eine andere Person die
   Aktivierung unter **Freigaben** frei. Ab dann verlangt der Handscanner beim
   Kommissionieren eines kontrollpflichtigen Artikels einen zweiten Scan, der
   mit der SKU oder einem Barcode des Artikels übereinstimmen muss.

### 5.2 Kontrollpflichtiges bearbeitet nur die verantwortliche Person

```mermaid
flowchart LR
  A(["Eine Aufgabe entsteht"]) --> B{"Kontrollpflichtiger Artikel?"}
  B -->|ja| C(["Der Rolle<br/>responsable_sanitario vorbehalten"])
  B -->|nein| D(["Für jeden Mitarbeiter"])
```

Vorlage **Kontrollpflichtiges bearbeitet nur eine Rolle**:

```json
{ "template": "controlado_solo_rol", "code": "FAR-CTRL-ROL", "params": { "role": "responsable_sanitario" },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

Simuliere mit der Quelle **offene Aufgaben**: Sie listet, welche Aufgaben den
Bearbeiter wechseln würden. Achtung beim Aktivieren: Mitarbeiter sehen die
Rivotril-Aufgaben nicht mehr unter „nächste Aufgabe“, also muss die
verantwortliche Person in der Schicht sein.

### 5.3 Farmacia Centro verlangt 120 Tage Restlaufzeit

```mermaid
flowchart LR
  A(["Einen Auftrag zuteilen"]) --> B{"Kunde Farmacia Centro?"}
  B -->|ja| C["Mindestrestlaufzeit 120 Tage"]
  B -->|nein| D["Mindestrestlaufzeit 90 Tage"]
  C --> E["Die strengste gewinnt"]
  D --> E
  E --> F{"Gibt es eine Charge, die passt?"}
  F -->|ja| G(["Passende FEFO-Charge"])
  F -->|nein| H(["Die Position bleibt ohne Bestand"])
```

Die allgemeine Vorgabe sind 90 Tage; ein Kunde kann mehr verlangen:

```json
{ "template": "cliente_fefo_dias", "code": "FAR-CENTRO-120", "params": { "customerCode": "FAR-FARMACIACENTRO", "minDays": 120 },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

Simuliere mit **offenen Aufträgen**: Die Seite zeigt pro Position, welche Charge
vorher hinausging und welche mit der Regel hinausginge, und welche Positionen
ohne Bestand blieben. Eine Alternative ohne Regel: `customer.rotation_set` mit
`minShelfLifeDays: 120` (die strengste Mindestrestlaufzeit gewinnt).

### 5.4 Eine Korrektur bei Kontrollpflichtigem gibt immer eine andere Person frei

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"Kontrollpflichtiger Artikel?"}
  B -->|nein| C(["Normale Schwellenwerte"])
  B -->|ja| D(["Offen: freigeben muss<br/>die fachlich verantwortliche Person"])
  E(["count.submit oder movement.correct"]) --> F(["Werden nie blockiert"])
```

Eine Differenz bei Kontrollpflichtigem wird untersucht, nicht einfach korrigiert.
Neue Regel (keine Vorlage):

1. **Neue Regel**, Code `FAR-CTRL-AJUSTE`, **Wann geprüft wird**: *Beim
   Korrigieren*.
2. **Wenn…**: `item.controlled` gleich `true`.
3. **Dann…**: *Freigabe durch eine andere Person verlangen* mit der Meldung
   `Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario.`
   ```json
   { "when": { "field": "item.controlled", "op": "eq", "value": true },
     "then": [ { "action": "require_approval", "message": "Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario." } ] }
   ```
4. **Simulieren** mit dem Fall `item.controlled = true`, `command.name =
   inventory.adjust`. Mit Freigabe aktivieren.

Die Zählung (`count.submit`) und die Fehlerkorrektur (`movement.correct`)
werden nie blockiert: Erfassen, was da ist, geht immer.

---

## 6. Felder und Berichte

![Eigene Felder von FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/campos.png?raw=true)

*Ergänzt du.*

| Entität | Code | Typ | Wofür |
|---|---|---|---|
| Artikel | `registro_sanitario` | Text, Pflicht | Zulassungsnummer bei der COFEPRIS |
| Artikel | `tipo_controlado` | Liste: Psychotrop, Betäubungsmittel, Entfällt | Einordnung im Buch der kontrollpflichtigen Arzneimittel |
| Partner (Kunde) | `licencia_sanitaria` | Text | Lizenz oder Anzeige der belieferten Apotheke |
| Wareneingang | `certificado_analisis` | Text | Nummer des Analysenzertifikats, das die verantwortliche Person prüft |

```json
{ "entity": "item", "code": "registro_sanitario", "label": "Registro sanitario", "dataType": "text", "required": true, "maxLength": 40 }
```

Ein neues Pflichtfeld gilt für Artikel, die ab diesem Moment angelegt werden;
bestehende werden mit **Werte eines Datensatzes erfassen oder korrigieren** ergänzt.

![Berichte von FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reportes.png?raw=true)

**Bericht „Buch der kontrollpflichtigen Arzneimittel“**: Quelle
*Bestandsbewegungen*; Spalten Datum und Uhrzeit, Art, SKU, Charge, Von, Nach,
Menge, Benutzer; Filter *Artikelklasse* gleich `FAR-CTRL`; Sortierung nach
Datum. Mit `responsable_sanitario` teilen und jeden Monat als Excel laden.

**Bericht „Ablauf in 180 Tagen“**: Quelle *Bestand*; Filter *Tage bis Ablauf*
kleiner oder gleich 180; Spalten Lagerplatz, SKU, Charge, MHD, Verfügbar.

---

## 7. Thema Botica

![Erscheinungsbild Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/apariencia.png?raw=true)

*Im Szenario enthalten* (`ui.theme` auf Ebene des Lagers `FAR`), deshalb sieht
es nur, wer `FAR` öffnet:

```json
{ "preset": "botica", "brandName": "Botica Alameda", "primary": "#0f5c4d", "accent": "#c2410c",
  "background": "#f3f7f6", "surface": "#ffffff", "text": "#10201c", "nav": "#0b3d34",
  "font": "humanista", "radius": 8, "density": "comfortable", "fontScale": 1 }
```

Apothekengrün mit Terrakotta-Akzent und humanistischer Schrift. Zum Ändern:
**Anpassen → Anwenden auf: Nur das Lager FAR → Fertige Designs → Botica**, und
pass Farbe für Farbe an. So sieht es am Terminal aus:

![RF bei Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true)

---

## 8. Was das System am Beispieltag aufhält

| Ausnahme | Was das System tut | Konfiguration, die es auslöst |
|---|---|---|
| Insulin mit 11 °C | Lehnt die Position ab; wird als Abweichung erfasst | Bereich und Aktion von `FAR-REDFRIA` |
| Amoxil mit 60 Tagen Restlaufzeit | Lehnt die Position ab | `inbound.min_shelf_life_days = 180` |
| Clonazepam in ein allgemeines Fachbodenregal | Lehnt die Bewegung ab | Lagerplatz `controlled` |
| Behördliche Warnung zu einer Charge Electrolit (echter Fall: Charge M24J477, als gestohlen gemeldet) | `lot.hold`; die Charge wird keinem Auftrag zugeteilt | Chargensperre |
| Wer angenommen hat, will freigeben | Geht nicht: Freigeben muss die verantwortliche Person | Quarantäne mit Prüfentscheid |

## 9. Was noch nicht abgedeckt ist (ehrlich gesagt)

- Vorwärts-Rückverfolgung einer Charge (an welche Kunden sie ging) in einer
  einzigen Abfrage: Heute wird sie aus Bewegungen und Aufträgen rekonstruiert.
- Rezept oder Lizenz des Kunden prüfen, bevor ein kontrollpflichtiges
  Arzneimittel kommissioniert wird (das Feld `licencia_sanitaria` speichert sie,
  aber noch kann keine Regel ihre Gültigkeit vergleichen).
- Laufende Temperaturüberwachung der Kühlräume.
- Das Buch der kontrollpflichtigen Arzneimittel im amtlichen Format (der eigene
  Bericht liefert die Daten, nicht das Format).
