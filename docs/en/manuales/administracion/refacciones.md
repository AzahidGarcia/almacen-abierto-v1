<!-- fuente: docs/manuales/administracion/refacciones.md 02fd34d81218 -->
# Administration manual: auto parts

[Español](../../../manuales/administracion/refacciones.md) · **English** · [简体中文](../../../zh-CN/manuales/administracion/refacciones.md) · [日本語](../../../ja/manuales/administracion/refacciones.md) · [Português](../../../pt-BR/manuales/administracion/refacciones.md) · [Deutsch](../../../de/manuales/administracion/refacciones.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

Industry variant of the [standard manual](estandar.md). It says **what's configured
at an auto parts distributor, with what values and why**; the general
steps for each screen are in the standard manual.

Example warehouse: **distributor of the fictional brand "El Pistón"** (code
`REF`, **Workshop** theme), which supplies two repair shops and a fleet. Real
products: LTH L-24F-710 batteries (16.77 kg, 27.8 × 17.4 × 21.9 cm, class 8)
and L-47-660, NGK BKR6E-11 and IZFR6B spark plugs, original Nissan brake pads, a
FRAM PH3593A filter and a Michelin Primacy 4 205/55 R16 tire (sources in
`docs/procesos/nichos.md` §4.1).

![El Pistón inventory](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true)

---

## 0. Load the example

```mermaid
flowchart LR
  A(["pnpm seed:nicho refacciones"]) --> B["The industry's organization<br/>and user"]
  B --> C["Warehouse with batteries, tires,<br/>small parts and cores"]
  C --> D["A day with a battery outside its zone,<br/>a shortage with partial shipment, and cores"]
  D --> E(["Screenshots and manual; what's marked<br/>as yours you add later"])
```

```bash
pnpm seed:nicho refacciones          # NICHO-REFACCIONES organization, admin_refacciones user
pnpm seed:nicho refacciones -- --completo
```

Each block says whether it **comes in the scenario** or whether **you add it**.

**What changes compared to a standard warehouse**

| Topic | Standard | Auto parts |
|---|---|---|
| Locations | One type of rack | **Small parts** shelving (one SKU per slot), **tire rack** (8 per position) and **reinforced battery shelving** (approved for corrosives, 300 kg per shelf) |
| Hazmat | — | **Class 8** battery only in an approved location; incompatible with flammables (3) and aerosols (2.1) |
| Rotation | FIFO by receipt | By **manufacturing date** (the lot): an old battery loses charge and a tire ages even if unused |
| Shortages | They stop the order | The order **ships partial**; the slot gets counted |
| Returns | From the customer | **Cores** (used batteries) that the shop returns and that are sent back to the manufacturer for credit |

---

## 1. Layout

![REF locations](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

*Comes in the scenario.*

| Zone | Locations | Attributes |
|---|---|---|
| `CHI` Small parts | aisle `A`, 4 levels × 4 positions, shelving, use `pick` | `allowMixedItems: false` |
| `LLA` Tire rack | aisle `L`, 2 levels × 2 positions | `maxUnits: 8`, no mixing |
| `BAT` Batteries (class 8) | aisle `B`, 2 levels × 2 positions, and floor location `CASCOS-01` | `hazmatApproved: true`, `maxWeightKg: 300` |

```json
{ "warehouseCode": "REF", "zoneCode": "BAT", "role": "storage", "aisles": ["B"], "racks": 1,
  "levels": 2, "positions": 2, "kind": "shelf", "hazmatApproved": true, "maxWeightKg": 300 }
```

The capacity of 8 tires and the 300 kg per shelf are demo policy:
use your rack's spec sheet. With 300 kg, 17 L-24F-710 batteries fit per
shelf by weight; volume becomes the limit first.

---

## 2. Items, classes and hazmat

![REF storage rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas.png?raw=true)

**Classes (scenario)**: `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM` and `REF-CASCOS`.

**Battery** (UN class 8, lot = manufacturing date):

```json
{ "sku": "REF-LTH-24F-710", "description": "LTH Acumulador L-24F-710 AGM 12 V 70 Ah (Pieza, grupo BCI 24F)",
  "itemClassCode": "REF-ACUM", "lotControlled": true, "hazardClass": "8",
  "weightKg": 16.77, "lengthCm": 27.8, "widthCm": 17.4, "heightCm": 21.9,
  "attributes": { "grupo_bci": "24F", "cca": 710 } }
```

A "non-spillable" AGM battery may be exempt in transport if it passes the
corresponding test: confirm it with the manufacturer's sheet. For
storage it's treated as a corrosive.

**Segregation table (scenario)**, ready for when flammable additives
and aerosols come in:

```json
{ "classA": "8", "classB": "3", "separation": "location", "note": "Corrosivos lejos de inflamables" }
{ "classA": "8", "classB": "2.1", "separation": "location", "note": "Corrosivos lejos de aerosoles inflamables" }
```

Plus `location.hazmat_requires_approved_location = true` on the warehouse. In the
scenario, putting the battery away on the small parts shelving is rejected:
"REF-LTH-24F-710 is hazardous material (class 8) and location A-01-01-01 isn't
marked as approved".

**Tires only in their rack (you add it):** group `REF-G-LLANTA` (category
`size`) assigned to the class `REF-LLANTAS`, and zone `LLA` **only accepts**
`REF-G-LLANTA`, so nobody uses the tire rack as a storeroom.

---

## 3. Settings

![REF settings](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ajustes.png?raw=true)

| Setting | Level | Value | Why | Source |
|---|---|---|---|---|
| `outbound.allocation_strategy` | warehouse `REF` | `"FIFO"` | The oldest goes out first | scenario |
| `location.hazmat_requires_approved_location` | warehouse `REF` | `true` | Class 8 only in an approved location | scenario |
| `inbound.putaway_zone_codes` | classes `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM`, `REF-CASCOS` | `["CHI"]`, `["LLA"]`, `["BAT"]`, `["BAT"]` | Each family to its zone | scenario |
| `ui.theme` | warehouse `REF` | Workshop theme | Section 6 | scenario |
| `outbound.allocation_strategy` | class `REF-ACUM` | `"LOT"` | The lot is the manufacturing date `F` + YYYYMMDD, which sorts correctly as text: the oldest from the factory goes out even if it arrived later | you add it |
| `location.heavy_item_kg` | class `REF-ACUM` | `15` | At 16.77 kg the battery doesn't reach the general 23 kg threshold; this way it counts as heavy and ergonomic putaway moves it down | you add it |
| `outbound.allow_substitution` | warehouse `REF` | `true` | With substitutes set up (`order.substitute_set`), the picker can take the equivalent | you add it |
| `outbound.shortage_action` | warehouse `REF` | `"ship_partial"` (by default) | The shop prefers to receive what's available | review |

Careful with tires: the DOT code has week and year (`WWYY`, for example
`0126` = week 1 of 2026), which does **not** sort correctly as text. If you're going to use
`LOT` for tires, enter the lot as year and week (`2601`); otherwise, stick
with FIFO.

**ABC cycle counting (you add it)**: A every week, B every month, C every
quarter (practice cited in `docs/procesos/nichos.md` §3.7):

```json
{ "warehouseCode": "REF", "name": "ABC refacciones", "aDays": 7, "bDays": 30, "cDays": 90, "blind": true }
```

---

## 4. Custom rules

Each rule follows the cycle from the standard manual: [draft, simulate, in testing and turn on](estandar.md#93-create-a-rule-step-by-step). Where each one acts:

```mermaid
flowchart LR
  A["Putaway suggestion"] --> B["Movement"] --> C["Adjust"]
  R1["4.1 Heavy at the bottom"] -.-> A
  R2["4.2 Cores only in CASCOS-01"] -.-> B
  R3["4.3 Adjustment over 10 pieces"] -.-> C
```

![REF custom rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas-propias.png?raw=true)

*You add them.* The standard manual's cycle (section 9).

### 4.1 Heavy items go at the bottom

```mermaid
flowchart LR
  A(["Suggest putaway"]) --> B{"Over 15 kg?"}
  B -->|no| C(["Normal suggestion"])
  B -->|yes| D["Prefers level 1 and<br/>excludes levels 3 and 4"]
  D --> E(["Suggestion at the bottom"])
```

Template **Heavy items go at the bottom** with 15 kg, level 1 preferred and
levels 3 and 4 forbidden (the small parts shelving has 4 levels):

```json
{ "template": "pesado_niveles_bajos", "code": "REF-PESADO-ABAJO",
  "params": { "weightKg": 15, "lowLevels": ["1"], "highLevels": ["3", "4"] },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

**Simulate** with 200 receipts: for each one, the location that was suggested and
the one that would be suggested with the rule. Since it only changes suggestions, turning it on
doesn't require approval.

### 4.2 Cores only in their place

```mermaid
flowchart LR
  A(["Move a core"]) --> B{"Storage or picking destination<br/>other than CASCOS-01?"}
  B -->|yes| C(["Blocked: it goes to CASCOS-01"])
  B -->|no: CASCOS-01, dock<br/>or shipping| D(["It goes through"])
```

Used batteries (cores) are gathered in `CASCOS-01` to return them to the
manufacturer; mixed in with the new ones, someone sells a used one.

```json
{ "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "REF-CASCOS" },
                     { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                     { "field": "location.code", "op": "neq", "value": "CASCOS-01" } ] },
  "then": [ { "action": "block", "message": "{item.sku} es un casco usado: va a CASCOS-01, no a {location.code}." } ] }
```

Point *Movement into a location*. The use condition lets the
dock and shipping through, which is where the core comes in and goes out.

### 4.3 Large adjustments are approved by a supervisor

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"More than 10 pieces?"}
  B -->|yes| C(["Pending approval"])
  B -->|no| D(["Applied"])
```

```json
{ "template": "ajuste_mayor_supervisor", "code": "REF-AJUSTE-10", "params": { "units": 10 },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

Ten spark plugs is not much; ten batteries or tires is a lot of money. If
you want to tell them apart by value, it's better to use `inventory.adjust_approval_threshold_value`
with the unit cost (`inventory.unit_cost`) by class.

---

## 5. Fields and reports

![REF fields](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/campos.png?raw=true)

| Entity | Code | Type | What it's for |
|---|---|---|---|
| Item | `numero_parte_fabricante` | text | The number on the box (410602581R) |
| Item | `requiere_casco` | yes/no | The shop must return the used battery |
| Partner (customer) | `tipo_cliente` | list: Shop, Fleet, Counter | Reports by customer type |

**"Cores to return"**: source *Inventory*; filter *Item class*
equal to `REF-CASCOS`; columns Location, SKU, Quantity.

**"Shortages when picking"**: source *Order lines*; filter *Shortage*
greater than 0; group by SKU with the sum of Shortage. It's the basis for reviewing the
minimum of each slot.

---

## 6. Workshop theme

![Workshop appearance](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/apariencia.png?raw=true)

*Comes in the scenario.* Steel gray and safety yellow, a condensed typeface
for fast reading on the terminal, and **compact** density (more rows on
screen at the counter):

```json
{ "preset": "taller", "brandName": "El Pistón", "primary": "#334155", "accent": "#ca8a04",
  "background": "#f1f2f4", "surface": "#ffffff", "text": "#111827", "nav": "#1f2937",
  "font": "condensada", "radius": 4, "density": "compact", "fontScale": 1 }
```

![Pick at El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true)

---

## 7. What the system stops in the example day

| Exception | What the system does | Configuration that causes it |
|---|---|---|
| Battery to the regular shelving | Rejects the putaway | `hazmat_requires_approved_location` and a location without `hazmatApproved` |
| Brake pads that aren't in the slot | `pick.short`: asks for a count and the order ships partial | `outbound.shortage_action` |
| Core returned by the shop | Blind receiving to `CASCOS-01` and return to the manufacturer (`rtv.create`, `rtv.pick`, `rtv.ship`) | cores zone and class |

## 8. What it doesn't cover yet (honestly)

- Part number supersession (the old number becomes the new one)
  as a master data relationship; today only as a substitute.
- Compatibility by vehicle (year, make, model): it usually lives in the sales
  system.
- Velocity-based slotting that moves things by itself: `view.slotting` suggests, it doesn't move.
- Battery age in months as a rule condition ("not sold if it's more than
  6 months old without recharging"): rules read the lot's expiration date, not its
  manufacturing date.
