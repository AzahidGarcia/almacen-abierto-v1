<!-- fuente: docs/manuales/administracion/moda.md df62da2c04e7 -->
# Administration manual: fashion, footwear and e-commerce

[Español](../../../manuales/administracion/moda.md) · **English** · [简体中文](../../../zh-CN/manuales/administracion/moda.md) · [日本語](../../../ja/manuales/administracion/moda.md) · [Português](../../../pt-BR/manuales/administracion/moda.md) · [Deutsch](../../../de/manuales/administracion/moda.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** the industry variant of the administration manual for a fashion and footwear e-commerce center: what's configured, with what values and why (layout, size matrix, settings, returns, custom rules, fields and theme).
- **Go straight to:** [0. Load the example](#0-load-the-example) · [2. Size matrix](#2-items-the-size-matrix) · [5. Fashion custom rules](#5-fashion-custom-rules) · [9. What it doesn't cover yet](#9-what-it-doesnt-cover-yet-honestly)

Industry variant of the [standard manual](estandar.md). It says **what's configured
in a fashion e-commerce center, with what values and why**; the general
steps for each screen are in the standard manual.

Example warehouse: **e-commerce center of the fictional brand "Paso Firme"**
(code `MOD`, **Runway** theme), which fulfills online orders of one or two
pieces. Real products: Flexi footwear (style 415306 in brown in 11 sizes
from 25 to 30 including half sizes, the 419409 ankle boot and other styles), a
Quirelli shoe and Levi's 501 jeans (sources in `docs/procesos/nichos.md` §4.4).

![Paso Firme inventory](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 0. Load the example

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["The industry's organization<br/>and user"]
  B --> C["MOD warehouse: slots, reserve,<br/>size matrix and shipping boxes"]
  C --> D["A day of web orders, an empty slot,<br/>piece-by-piece packing and a return"]
  D --> E(["Screenshots and manual; what's marked<br/>as yours you add later"])
```

```bash
pnpm seed:nicho moda                # NICHO-MODA organization, admin_moda user
pnpm seed:nicho moda -- --completo  # 200 orders
```

Each block says whether it **comes in the scenario** or whether **you add it**. The
screenshots come from the scenario.

**What changes compared to a standard warehouse**

| Topic | Standard | Fashion and e-commerce |
|---|---|---|
| Item | One SKU per product | **One SKU per style + color + size** (the matrix): style 415306 in brown is 11 SKUs |
| Picking location | Mixing allowed | **One SKU per slot**, so sizes don't get mixed up; **serpentine** path |
| Orders | Few and large | Many, of **one or two pieces**, with a cutoff time |
| Packing | Optional, by quantity | **Required** and **piece by piece** (each pair is scanned), in the right shipping box |
| Returns | Few | High (24.4% for online apparel according to NetSuite): RMA, inspection and back to the slot |
| Lot and expiration | Depends on the product | They don't apply; the **season** and the style travel as item data |

---

## 1. Layout: picking slots and reserve

![MOD locations](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ubicaciones.png?raw=true)

*Comes in the scenario.*

| Zone | kind | Locations | Attributes | Why |
|---|---|---|---|---|
| `PICK` Piece-by-piece picking | pick | aisles `P1`, `P2`, 4 levels × 3 positions, shelving | `allowMixedItems: false`, `serpentine` path | One SKU (one size) per slot; the picker goes up one aisle and down the next |
| `RES` Reserve (master cases) | storage | aisle `R1`, 3 levels × 2 positions | type `case` | Received seasonal goods wait in their cases |

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 10, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

Use **Preview** in **Generate by ranges** to see that the sequence of aisle
`P2` runs the opposite way from `P1`.

**Slots and replenishment (you add them).** The best-selling sizes (26 to 28)
are dedicated to their slot with a minimum and maximum, and replenishment comes from the reserve:

```json
{ "warehouseCode": "MOD", "locationCode": "P1-01-02-02", "sku": "MOD-FX-415306-CAF-27", "minQty": 2, "maxQty": 6 }
```

(In the scenario, size 27 ends up in `P1-01-02-02`; confirm it in
**Inventory** first, because a slot can't be set on a location holding another
item.)

---

## 2. Items: the size matrix

![MOD storage rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas.png?raw=true)

### 2.1 Classes (they come in the scenario)

`MOD-CALZADO` and `MOD-ROPA`. In fashion it's also worth having a commercial **family**
(Footwear > Men's > Casual) for purchasing reports; classes are kept
for behaviors.

### 2.2 One SKU per size

Each size is its own SKU with its style, color, size and season data.
This is how the scenario creates it:

```json
{ "sku": "MOD-FX-415306-CAF-27", "description": "Flexi Sneaker casual hombre estilo 415306 café talla 27 (Par en caja individual)",
  "itemClassCode": "MOD-CALZADO", "baseUom": "PZA",
  "attributes": { "estilo": "415306", "color": "Café", "talla": "27", "ancho": "EEE", "corte": "sintético", "temporada": "Permanente" } }
```

The `attributes` are free-form and aren't validated. If you want them **validated and
shown as columns in reports**, turn them into custom fields
(section 6).

### 2.3 Shipping box catalog (comes in the scenario)

| Code | Use | Inside dimensions | Maximum weight | Tare |
|---|---|---|---|---|
| `ECO-ZAP` | One pair | 36 × 24 × 14 cm | 5 kg | 0.25 kg |
| `ECO-MED` | Two pieces | 40 × 30 × 25 cm | 10 kg | 0.4 kg |

The dimensions are demo policy (`carton.type_set`). `pack.suggest`
proposes the box by volume, dimensions and weight.

### 2.4 Groups (you add them, when you need them)

Clothing and leather footwear absorb odors and moisture. If you add aerosol
shoe cleaner or shoe polish:

1. Groups `MOD-G-ABSORBE` (category `odor`) assigned to `MOD-ROPA` and
   `MOD-CALZADO`, and `MOD-G-OLOR` (category `odor`) assigned to the
   cleaners.
2. Rule `MOD-G-OLOR` ↔ `MOD-G-ABSORBE` = `adjacent` in the warehouse.
3. If the cleaner is a flammable aerosol (class 2.1), also its hazard
   class and its approved location (standard §3.7).

---

## 3. Settings

![MOD settings](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ajustes.png?raw=true)

| Setting | Level | Value | Why | Source |
|---|---|---|---|---|
| `outbound.require_packing` | warehouse `MOD` | `true` | Nothing ships without going through packing | scenario |
| `outbound.pack_scan_each` | warehouse `MOD` | `true` | Each pair is scanned; quantities aren't typed | scenario |
| `inbound.putaway_zone_codes` | warehouse `MOD` | `["RES"]` | Received goods go to the reserve; the slot is filled by replenishment | scenario |
| `returns.window_days` | warehouse `MOD` | `30` | Return window | scenario |
| `ui.theme` | warehouse `MOD` | Runway theme | Section 7 | scenario |
| `returns.require_original_order` | warehouse `MOD` | `true` (by default) | Every RMA comes from a real order | you add it (review) |
| `returns.restock_opened` | class `MOD-CALZADO` | `true` | A pair tried on at home with its complete box goes back to the slot | you add it |
| `returns.restock_opened` | class `MOD-ROPA` | `false` | An opened garment goes to inspection, not straight to the slot | you add it |
| `outbound.pack_weight_check` | warehouse `MOD` | `"warn"` | Many single-piece boxes: warn without stopping the line | you add it |
| `count.event_triggers` | warehouse `MOD` | `["empty_on_pick","pick_variance"]` | Count the slot when the picker finds it empty | you add it |

**Wave template with a cutoff time (you add it)**: orders that come in
before 14:00 go out the same day, on a cart of 6 orders.

```json
{ "warehouseCode": "MOD", "code": "WEB-CORTE", "name": "Tienda en línea, corte 14:00", "pickMethod": "cluster",
  "stagingLocationCode": "PREP-01", "customerCode": "MOD-TIENDA", "cutoffTime": "14:00", "clusterSize": 6, "maxOrders": 300 }
```

---

## 4. Returns

Operations diagram: [returns in the fashion user manual](../usuario/moda.md#9-returns-and-size-exchanges). Which setting decides each step:

```mermaid
flowchart LR
  A(["Customer's package"]) --> B{"Does it have an RMA?"}
  B -->|no| C{"returns.allow_without_rma"}
  C -->|off| X(["Not received"])
  C -->|on| D
  B -->|yes| E{"Within returns.window_days?"}
  E -->|no| F["Approval"]
  E -->|yes| D["Receive at DEV-01"]
  F --> D
  D --> G{"returns.inspection_required"}
  G -->|yes| H["Inspect"]
  G -->|no| I(["Restock"])
  H -->|opened and returns.restock_opened<br/>off for its class| J(["Doesn't go back on sale"])
  H -->|good condition| I
```

![MOD returns](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

The scenario runs a complete return: the customer asked for another size, the
RMA is created (`rma.create` with reason `TALLA`), the pair arrives at `DEV-01` in good
condition and is inspected with the **restock** disposition, back to its slot. What
you configure for that to work:

| What | Where |
|---|---|
| RMA window and validity | `returns.window_days`, `returns.rma_valid_days` |
| Whether it's inspected before restocking | `returns.inspection_required` |
| Whether an opened piece goes back on sale | `returns.restock_opened` by class |
| Receiving without an RMA (package with no notice) | `returns.allow_without_rma` (off: recommended) |
| Returns location | zone `DEV`, location `DEV-01` with use `returns` |

---

## 5. Fashion custom rules

Each rule follows the cycle from the standard manual: [draft, simulate, in testing and turn on](estandar.md#93-create-a-rule-step-by-step). Where each one acts:

```mermaid
flowchart LR
  A["Movement"] --> B["Tasks"] --> C["Allocation"] --> D["Ship"]
  R1["5.1 Clothing not on the floor level"] -.-> A
  R3["5.3 Express first"] -.-> B
  R4["5.4 Clearance kept from the store"] -.-> C
  R2["5.2 No tracking number, no shipment"] -.-> D
```

![MOD custom rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas-propias.png?raw=true)

*You add them.* The standard manual's cycle (section 9): draft → simulate → in
testing → turn on.

### 5.1 Clothing isn't stored on the floor level

```mermaid
flowchart LR
  A(["Move or put away clothing"]) --> B{"Level 1 or lower?"}
  B -->|yes| C(["Blocked with a message"])
  B -->|no| D(["It goes through"])
```

Textiles absorb dust and moisture from the floor.

1. **New rule**, code `MOD-ROPA-PISO`, *Movement into a location*.
2. **If…** (all): `item.classes` contains `MOD-ROPA`; `location.level_num`
   less than or equal to `1`.
3. **Then…**: *Block* with a message.
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "MOD-ROPA" },
                        { "field": "location.level_num", "op": "lte", "value": 1 } ] },
     "then": [ { "action": "block", "message": "{item.sku} es ropa y {location.code} está a nivel de piso: súbela al nivel 2 o más." } ] }
   ```
4. **Simulate** with recent **movements**: it says how many putaways of the
   Levi's 501 it would have stopped and in which slots. Leave it **in testing** for a
   week and then **Turn on** (it requires approval because it blocks).

### 5.2 No online store order ships without a tracking number

```mermaid
flowchart LR
  A(["Ship a MOD-TIENDA order"]) --> B{"Does it have a tracking number?"}
  B -->|yes| C(["Shipped"])
  B -->|no| D["Asks for the tracking number"]
  D --> C
```

*On shipping*, ask for the tracking number if the command doesn't include it:

```json
{ "code": "MOD-GUIA", "name": "Pedido web sin guía no sale", "hook": "ship.validate", "priority": 20,
  "scope": { "kind": "warehouse", "code": "MOD" },
  "definition": {
    "when": { "all": [ { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
                       { "field": "input.trackingNumber", "op": "not_exists" } ] },
    "then": [ { "action": "require_field", "field": "input.trackingNumber", "label": "Número de guía de la paquetería" } ] } }
```

When several orders are shipped together, the rule looks at the first one on the list: in
e-commerce it's best to ship order by order, each with its own tracking number (that's
how the scenario does it).

### 5.3 Express orders first

```mermaid
flowchart LR
  A(["Picking task"]) --> B{"Order with priority 1 or 2?"}
  B -->|yes| C(["Priority 1"])
  B -->|no| D(["Its normal priority"])
```

Orders with priority 1 or 2 (express shipping) are picked first:

```json
{ "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "pick" },
                     { "field": "order.priority", "op": "lte", "value": 2 } ] },
  "then": [ { "action": "set_priority", "value": 1 } ] }
```

Point *Task assignment*. Simulate with **open tasks**.

### 5.4 What's set aside for clearance isn't sold at full price

```mermaid
flowchart LR
  A(["Allocate an order"]) --> B{"Customer MOD-TIENDA?"}
  B -->|yes| C["Excludes the LIQ zone"]
  B -->|no| D["All zones"]
  C --> E(["Lot and location allocated"])
  D --> E
```

At the end of the season, the `LIQ` zone is created and whatever is going to the
outlet is moved there. This rule keeps the online store from taking it:

```json
{ "when": { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
  "then": [ { "action": "exclude_locations", "where": { "zones": ["LIQ"] } } ] }
```

Point *Allocation order when picking*. The simulation with **open orders**
shows which lines were taking a pair from `LIQ` and where they'd come from with the rule.

---

## 6. Fields and reports

![MOD fields](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/campos.png?raw=true)

*You add them.*

| Entity | Code | Type | What it's for |
|---|---|---|---|
| Item | `estilo` | text, required | Group the sizes of a style |
| Item | `talla` | text | Mexican shoe size (25, 25.5…) or garment size |
| Item | `temporada` | list: Year-round, Fall-Winter 2026, Spring-Summer 2027 | Clearance and reports |
| Order | `canal` | list: Own store, Marketplace | Measure returns by channel |
| Order | `regalo` | yes/no | Packing without the price |

```json
{ "entity": "item", "code": "temporada", "label": "Temporada", "dataType": "list",
  "options": ["Permanente", "Otoño-Invierno 2026", "Primavera-Verano 2027"] }
```

To move the `attributes` the items already have into validated fields:
**Enter or correct a record's values** one by one, or through Migration with the column
`customFields.estilo`.

![MOD reports](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reportes.png?raw=true)

**"Stock by style and size"**: source *Inventory*; columns `estilo`,
`talla`, SKU, Location, Available; group by `estilo` and `talla` with the sum
of Available. It shows at a glance a broken size run (sizes at zero).

**"Returns this month"**: source *Movements*; filter *Type* equal to
`return`; group by SKU with the sum of Quantity.

---

## 7. Runway theme

![Runway appearance](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/apariencia.png?raw=true)

*Comes in the scenario.* Plum and coral on ivory, a geometric typeface and
very rounded corners:

```json
{ "preset": "pasarela", "brandName": "Paso Firme", "primary": "#6d2851", "accent": "#d9485f",
  "background": "#faf6f3", "surface": "#ffffff", "text": "#24141d", "nav": "#3f1430",
  "font": "geometrica", "radius": 14, "density": "comfortable", "fontScale": 1 }
```

Piece-by-piece packing is done on a tablet, at the packing table:

![Packing at Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/tableta/empaque.png?raw=true)

**Scan-only picking RF screen (you add it)**: in
**Customize → RF screens**, for the `MOD` warehouse:

```json
[ { "flow": "pick", "title": "Surtir pieza", "requireScan": true,
    "steps": [ { "field": "locationCode" }, { "field": "sku" } ] } ]
```

---

## 8. What the system stops in the example day

| Exception | What the system does | Configuration that causes it |
|---|---|---|
| The picker reaches the size 27 slot and it's empty | `pick.location_empty`: asks for a count of the slot and reallocates from the reserve | event-based count; allocation from storage |
| A size 30 that isn't on the order is scanned | Rejects the piece at packing | piece-by-piece packing |
| Customer returns because of size | RMA, inspection and back to its slot | returns settings |

## 9. What it doesn't cover yet (honestly)

- The style as a parent entity: creating a style's size run in one go
  and seeing stock by style without a built report.
- Hanging garments (hanging location and hanging/folded conversion).
- Season clearance in a single step (mark and move everything from a
  season).
- Custom rules can't read the order's custom fields yet
  (`canal`, `regalo`): they're for data entry and reports.
