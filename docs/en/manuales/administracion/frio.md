<!-- fuente: docs/manuales/administracion/frio.md 37cffc928ae7 -->
# Administration manual: cold chain (refrigerated and frozen)

[Español](../../../manuales/administracion/frio.md) · **English** · [简体中文](../../../zh-CN/manuales/administracion/frio.md) · [日本語](../../../ja/manuales/administracion/frio.md) · [Português](../../../pt-BR/manuales/administracion/frio.md) · [Deutsch](../../../de/manuales/administracion/frio.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** the industry variant of the administration manual for a food cold storage warehouse: what's configured, with what values and why (two chambers, families, settings per family, quality, custom rules, fields and theme).
- **Go straight to:** [0. Load the example](#0-load-the-example) · [3. Settings per family](#3-settings-per-family) · [5. Cold chain custom rules](#5-cold-chain-custom-rules) · [9. What it doesn't cover yet](#9-what-it-doesnt-cover-yet-honestly)

Industry variant of the [standard manual](estandar.md). It says **what's configured
in a food cold storage warehouse, with what values and why**; the general
steps for each screen are in the standard manual.

Example warehouse: **cold storage of the fictional brand "Cumbre Fría"** (code
`CFR`, **Glacier** theme), which supplies a store and an industrial kitchen.
Real products: Lala 1 L milk, Yoplait 1 kg yogurt, Lala 400 g Oaxaca
cheese, La Huerta 500 g frozen vegetables, Bachoco nuggets and chicken
breast (sources in `docs/procesos/nichos.md` §4.3).

![Cumbre Fría inventory](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true)

---

## 0. Load the example

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["The industry's organization<br/>and user"]
  B --> C["CFR warehouse: chambers, families,<br/>items and settings per family"]
  C --> D["A day with out-of-range temperature,<br/>warm frozen goods and shrinkage"]
  D --> E(["Screenshots and manual; what's marked<br/>as yours you add later"])
```

```bash
pnpm seed:nicho frio                # NICHO-FRIO organization, admin_frio user
pnpm seed:nicho frio -- --completo
```

Each block says whether it **comes in the scenario** or whether **you add it**. The
screenshots come from the scenario.

**What changes compared to a standard warehouse**

| Topic | Standard | Cold chain |
|---|---|---|
| Locations | Mixing allowed | **One item and one lot per pallet**, so FEFO is exact |
| Temperature | Ambient | Two chambers: **0 to 4 °C** and **-18 °C or below**; a frozen item never goes to refrigeration or the other way around |
| Receiving | No temperature | **Temperature per line**: warm refrigerated goods are rejected; warm frozen goods come in **on hold** and quality decides |
| Rotation | FIFO | **FEFO** with a different minimum shelf life per family (dairy 5 days, meat 3, frozen 30) |
| Unit | Each | Fresh chicken **by the kilo**, with decimals |
| Shrinkage | Occasional | Daily, from expiration, with a reason |

Regulatory basis (summary of `docs/procesos/nichos.md` §3.2): NOM-251-SSA1-2009 (Mexico's food hygiene standard),
refrigeration at 7 °C at most (5.5.2), freezing that keeps the
product frozen (5.5.3), a visible thermometer or recorder (5.2.5), temperature
records (6.6.1), rejection criteria at receiving: refrigerated goods above
4 °C and frozen goods with signs of thawing (5.6.7 and table 1), and
keeping processed product separate from unprocessed (5.5.5).

---

## 1. Layout: two chambers

![CFR locations](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

*Comes in the scenario.*

| Zone | kind | Locations | Attributes |
|---|---|---|---|
| `REF` Refrigeration chamber 0 to 4 °C | cold | aisles `F1`, `F2`, 2 levels × 2 positions | `pallet_single`, `refrigerated`, `allowMixedItems: false`, `allowMixedLots: false` |
| `CON` Freezer chamber -18 °C | cold | aisle `C1`, 2 levels × 2 positions | `pallet_single`, `frozen`, no mixing |
| `CON` | | `C-CUA` frozen quarantine; `C-MERMA` frozen shrinkage | `frozen` |

```json
{ "warehouseCode": "CFR", "zoneCode": "REF", "role": "storage", "aisles": ["F1", "F2"],
  "racks": 8, "levels": 2, "positions": 2, "kind": "pallet_single",
  "temperatureClass": "refrigerated", "allowMixedItems": false, "allowMixedLots": false }
```

Quarantine and shrinkage are frozen too: a frozen item on hold is still
a frozen item while quality decides.

With `location.enforce_temperature_class` turned on (the default value), the
scenario shows the typical error: the forklift driver wants to leave the
frozen vegetables in `F2-01-01-01` "because it was closer to the dock" and the
system rejects it ("FRI-LAHUERTA-COMB-500 is frozen and location
F2-01-01-01 is refrigerated").

---

## 2. Families, groups and items

![CFR storage rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas.png?raw=true)

### 2.1 Classes (they come in the scenario)

| Class | Parent | Items |
|---|---|---|
| `CFR-REFRIG` Refrigerated | — | — |
| `CFR-LACTEO` Dairy | `CFR-REFRIG` | Lala milk, Yoplait, Oaxaca cheese |
| `CFR-CARNE` Fresh meat | `CFR-REFRIG` | Bachoco breast and fillet by the kilo |
| `CFR-CONG` Frozen | — | La Huerta vegetables, Bachoco nuggets, frozen breast |

### 2.2 Item by the kilo

Fresh chicken breast is stored and counted in kilos (base unit `KG`), and
picked with decimals (an order of 10.5 kg):

```json
{ "sku": "FRI-BACHOCO-PECHUGA-KG", "description": "Bachoco Pechuga de pollo fresca (Por kilo)",
  "itemClassCode": "CFR-CARNE", "baseUom": "KG", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

If you'd rather handle it by the piece with actual weight, use `catchWeight: true` with its
nominal weight and the tolerance `item.catch_weight_tolerance_pct` (standard §3.6).

### 2.3 Raw always below ready-to-eat (you add it)

In the refrigeration chamber, raw chicken and ready-to-eat dairy
share space. The FDA Food Code calls for separating raw animal products from
ready-to-eat food, with the raw product below so it doesn't drip onto it.

1. **Groups → New group**:
   ```json
   { "code": "CFR-G-CRUDO", "name": "Crudo de origen animal", "category": "food_safety" }
   { "code": "CFR-G-LISTO", "name": "Listo para comer", "category": "food_safety" }
   ```
2. **Assign**: `CFR-G-CRUDO` to the class `CFR-CARNE`; `CFR-G-LISTO` to the class
   `CFR-LACTEO`.
3. **Compatibility → Set a rule**, only for the `REF` zone:
   ```json
   { "groupA": "CFR-G-CRUDO", "groupB": "CFR-G-LISTO", "separation": "below",
     "warehouseCode": "CFR", "zoneCode": "REF", "note": "Crudo abajo de listo para comer (Food Code); NOM-251 5.5.5" }
   ```
4. When you save, the screen warns if there's chicken above any dairy today; the
   **Inventory out of rule** section lists it so you can move it.

Result: putting chicken breast away on level 2 of a column that has yogurt on
level 1 is rejected; on level 1 it goes through.

---

## 3. Settings per family

![CFR settings](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true)

The key to this industry is that **each family decides its range, its action and its
minimum shelf life**. In **Settings**, type `FRI-BACHOCO-NUGGETS-500` and then
`FRI-LALA-ENTERA-1L`: the **source** column switches between `CFR-CONG` and
`CFR-LACTEO`.

| Setting | Level | Value | Why | Source |
|---|---|---|---|---|
| `outbound.allocation_strategy` | warehouse `CFR` | `"FEFO"` | What expires first goes out first | scenario |
| `inbound.putaway_strategy` | warehouse `CFR` | `["empty_location"]` | One lot per pallet: always to an empty position | scenario |
| `inbound.putaway_zone_codes` | class `CFR-REFRIG` | `["REF"]` | Refrigerated goods to their chamber (Dairy and Meat inherit it) | scenario |
| `inbound.putaway_zone_codes` | class `CFR-CONG` | `["CON"]` | Frozen goods to theirs | scenario |
| `inbound.temperature_range_c` | class `CFR-REFRIG` | `{"min":0,"max":4}` | NOM-251 rejection criterion | scenario |
| `inbound.temperature_out_of_range_action` | class `CFR-REFRIG` | `"reject"` | Warm dairy or chicken doesn't come in | scenario |
| `inbound.temperature_range_c` | class `CFR-CONG` | `{"min":-30,"max":-15}` | Frozen | scenario |
| `inbound.temperature_out_of_range_action` | class `CFR-CONG` | `"quarantine"` | Warm frozen goods come in **on hold**; quality checks for ice crystals | scenario |
| `outbound.min_remaining_shelf_life_days` | class `CFR-LACTEO` | `5` | Minimum shelf life for the customer | scenario |
| `outbound.min_remaining_shelf_life_days` | class `CFR-CARNE` | `3` | | scenario |
| `outbound.min_remaining_shelf_life_days` | class `CFR-CONG` | `30` | | scenario |
| `ui.theme` | warehouse `CFR` | Glacier theme | Section 7 | scenario |
| `inbound.require_temperature` | classes `CFR-REFRIG` and `CFR-CONG` | `true` | So nothing is received without measuring | you add it |
| `lpn.allow_mixed_lots` | warehouse `CFR` | `false` | Single-lot pallet | you add it |
| `outbound.over_pick_tolerance_pct` | class `CFR-CARNE` | `3` | By the kilo it's never exact: up to 3% over is accepted | you add it |
| `inventory.require_reason_catalog` | warehouse `CFR` | `true` | All shrinkage with a reason from the catalog | you add it |

For the last one, create the expiration shrinkage reason before
turning it on:

```json
{ "code": "CADUCIDAD", "category": "shrinkage", "direction": "out", "requiresApproval": false, "warehouseCode": "CFR" }
```

---

## 4. Quality and approvals

```mermaid
flowchart TD
  A(["Warm frozen goods"]) --> B["quarantine in CFR-CONG:<br/>comes in on hold to C-CUA"]
  B --> C["receipt.inspection_decide<br/>by someone who didn't receive it"]
  C --> D{"Decision"}
  D -->|rejected| E(["Damaged: destruction<br/>with approval"])
  D -->|approved| F(["Putaway to the chamber"])
  G(["Lot without enough shelf life"]) --> H["Not allocated"]
  H --> I["inventory.adjust shrinkage, CADUCIDAD"]
  I -->|over the threshold| J(["Approval"])
  K(["A chamber fails"]) --> L(["inventory.hold_place by location"])
```

![CFR approvals](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/aprobaciones.png?raw=true)

In the scenario, the quality lead uses the Supervisor role. What they do
and where it's configured:

| Moment | Command | Configuration |
|---|---|---|
| Nuggets arrive at -12 °C | They come in on hold to `C-CUA` with a pending inspection | `temperature_out_of_range_action = quarantine` on `CFR-CONG` |
| Quality sees ice crystals | `receipt.inspection_decide` rejected, disposition damaged | four-eyes: whoever received doesn't decide |
| Milk that expires in 3 days (5 required) | Not allocated; goes out as shrinkage `inventory.adjust` category `shrinkage`, reason `CADUCIDAD` | minimum shelf life of `CFR-LACTEO`; adjustment approval threshold |
| A chamber fails | Hold what's in each location with `inventory.hold_place` | (holding a whole zone in one go is missing; see section 9) |

If you want a role of its own, copy **Supervisors** as "Quality" and keep
`receipt.inspection_decide`, `inventory.hold_place`, `inventory.hold_release`,
`lot.hold`, `lot.release`, `disposal.create` and the queries.

---

## 5. Cold chain custom rules

Each rule follows the cycle from the standard manual: [draft, simulate, in testing and turn on](estandar.md#93-create-a-rule-step-by-step). Where each one acts:

```mermaid
flowchart LR
  A["Receive"] --> B["Tasks"] --> C["Allocation"]
  R1["5.1 Required temperature"] -.-> A
  R2["5.2 Warning at the limit"] -.-> A
  R3["5.3 Cold putaway first"] -.-> B
  R4["5.4 Industrial kitchen: 7 days"] -.-> C
```

![CFR custom rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas-propias.png?raw=true)

*You add them.* The cycle is the standard manual's (section 9): draft →
simulate → in testing → turn on.

### 5.1 Required temperature at receiving

```mermaid
flowchart LR
  A(["Receive refrigerated or frozen"]) --> B{"Does it have a temperature?"}
  B -->|yes| C(["On to the range check"])
  B -->|no| D{"Rule status"}
  D -->|in testing| E(["Only warns: it would have asked for the data"])
  D -->|active| F["The scanner asks for the temperature"]
  F --> C
```

Template **Required temperature for refrigerated goods** (refrigerated and
frozen), code `CFR-TEMP`, applies to the `CFR` warehouse:

```json
{ "template": "temperatura_al_recibir", "code": "CFR-TEMP", "scope": { "kind": "warehouse", "code": "CFR" } }
```

It does the same as `inbound.require_temperature`, but as a rule: that lets you
test it for a few days (in testing it only warns) before making it required.

### 5.2 Warning when the temperature is at the limit

```mermaid
flowchart LR
  A(["Receive refrigerated"]) --> B{"3.5 °C or more?"}
  B -->|no| C(["No warning"])
  B -->|yes| D(["Received with a warning:<br/>check the recorder"])
```

A dairy product at 3.8 °C comes in (the range is 0 to 4), but it's worth checking the
truck's recorder. A new rule:

1. **New rule**, code `CFR-LIMITE`, **When it's checked**: *On receiving*.
2. **If…** (all): `item.classes` contains `CFR-REFRIG`; `input.temperatureC`
   greater than or equal to `3.5`.
3. **Then…**: *Only warn*.
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "CFR-REFRIG" },
                        { "field": "input.temperatureC", "op": "gte", "value": 3.5 } ] },
     "then": [ { "action": "warn", "message": "{item.sku} llegó en el límite de temperatura: revisa el registrador del camión." } ] }
   ```
4. **Simulate** with recent **receipts**: it says how many lines would have
   warned. Since it only warns, turning it on doesn't require approval.

### 5.3 Cold putaway goes first

```mermaid
flowchart LR
  A(["A task is created"]) --> B{"Putaway of refrigerated<br/>or frozen goods?"}
  B -->|yes| C(["Priority 1"])
  B -->|no| D(["Its normal priority"])
```

At the dock the product warms up: cold putaway tasks get the
highest priority.

```json
{ "code": "CFR-ACOMODO-1", "name": "Acomodo de frío primero", "hook": "task.assign", "priority": 10,
  "scope": { "kind": "warehouse", "code": "CFR" },
  "definition": {
    "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "putaway" },
                       { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] } ] },
    "then": [ { "action": "set_priority", "value": 1 } ] } }
```

Simulate with **open tasks**: it shows which tasks would move up in priority.

### 5.4 The industrial kitchen asks for 7 days of shelf life

```mermaid
flowchart LR
  A(["Allocate the kitchen's order"]) --> B["Minimum shelf life: the strictest<br/>between family and customer"]
  B -->|dairy| C(["7 days: the customer wins"])
  B -->|frozen| D(["30 days: the family wins"])
```

```json
{ "template": "cliente_fefo_dias", "code": "CFR-COCINA-7", "params": { "customerCode": "CFR-COCINAINDUSTRIALSUR", "minDays": 7 },
  "scope": { "kind": "warehouse", "code": "CFR" } }
```

The strictest minimum shelf life wins: for that customer's dairy, 7
days apply (more than the family's 5); for frozen goods it stays at 30.

---

## 6. Fields and reports

![CFR fields](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/campos.png?raw=true)

*You add them.*

| Entity | Code | Type | What it's for |
|---|---|---|---|
| Receipt | `registrador_en_rango` | yes/no, required | The truck's recorder didn't log any excursions |
| Receipt | `placas` | text | License plates of the refrigerated trailer |
| Receipt | `temp_caja_c` | number, -30 to 30 | Temperature of the truck's trailer when opened |
| Item | `vida_util_dias` | number | Manufacturer's shelf life, to calculate the % of shelf life |

```json
{ "entity": "receipt", "code": "registrador_en_rango", "label": "Registrador del camión en rango", "dataType": "boolean", "required": true }
```

![CFR reports](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reportes.png?raw=true)

**"Temperatures by receipt"**: source *Receipts*; columns Receipt,
Supplier, SKU, Lot, Temperature °C, Received and the
`registrador_en_rango` field; sorted by date. It's the record NOM-251
requires (6.6.1).

**"Shrinkage from expiration"**: source *Movements*; filter *Reason* equal to
`CADUCIDAD`; group by SKU with the sum of Quantity; by month.

---

## 7. Glacier theme

![Glacier appearance](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/apariencia.png?raw=true)

*Comes in the scenario.* Ice blue with cyan, a geometric typeface and rounded
corners:

```json
{ "preset": "glaciar", "brandName": "Cumbre Fría", "primary": "#155e8a", "accent": "#0e7490",
  "background": "#eef5fa", "surface": "#ffffff", "text": "#0c1d2b", "nav": "#0b2a40",
  "font": "geometrica", "radius": 12, "density": "comfortable", "fontScale": 1 }
```

In the chamber people work with gloves: leave the density at **comfortable** and raise the
font size to 1.15× if the terminals are small. This is how receiving
with temperature looks on the terminal:

![Receive at Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true)

---

## 8. What the system stops in the example day

| Exception | What the system does | Configuration that causes it |
|---|---|---|
| Yogurt at 9 °C | Rejects the line; `receipt.refuse` reason `temperature` | range and action for `CFR-REFRIG` |
| Nuggets at -12 °C | They come in on hold; quality decides they're damaged | `quarantine` action for `CFR-CONG` |
| Frozen goods to the refrigeration chamber | Rejects the putaway | location and item temperature |
| Milk with 3 days of shelf life (5 required) | Not picked; goes out as shrinkage with a reason | minimum shelf life of `CFR-LACTEO` |

## 9. What it doesn't cover yet (honestly)

- Continuous temperature logging of the chambers (sensors) and alerts.
- Maximum time out of the cold between the dock and the chamber.
- Reading the weight from the case's GS1-128 barcode (lot and expiration date are already read).
- Holding everything in a chamber in one go if the equipment fails: today it's by
  location (`inventory.hold_place`).
- The `vida_util_dias` field in this manual is informational: no rule
  uses it yet. To require a percentage of shelf life for a customer, use
  `customer.rotation_set` with `minShelfLifePct`.
