<!-- fuente: docs/manuales/administracion/farmacia.md cd07889f962c -->
# Administration manual: pharma and medical devices

[Español](../../../manuales/administracion/farmacia.md) · **English** · [简体中文](../../../zh-CN/manuales/administracion/farmacia.md) · [日本語](../../../ja/manuales/administracion/farmacia.md) · [Português](../../../pt-BR/manuales/administracion/farmacia.md) · [Deutsch](../../../de/manuales/administracion/farmacia.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** the industry variant of the administration manual for a pharmaceutical distribution center: what's configured, with what values and why (zones with quarantine, classes, settings, responsible person (*responsable sanitario*), custom rules, fields and theme).
- **Go straight to:** [0. Load the example](#0-load-the-example) · [4. Responsible person](#4-roles-the-responsible-person) · [5. Pharma custom rules](#5-pharma-custom-rules) · [9. What it doesn't cover yet](#9-what-it-doesnt-cover-yet-honestly)

Industry variant of the [standard manual](estandar.md). It doesn't repeat how
each screen works: it says **what's configured in a pharmaceutical distribution center,
with what values and why**, and how it looks. The general steps (how to set a
setting, how to simulate a rule) are in the standard manual; here they're linked.

Example warehouse: **pharmaceutical distribution center of the fictional brand "Botica
Alameda"** (code `FAR`, **Drugstore** theme), which supplies two pharmacies. The
products are real (Tempra, Amoxil, Rivotril, Humulin N, Electrolit, BD
Plastipak…), with their source in `docs/procesos/nichos.md` §4.2.

![Botica Alameda inventory](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true)

---

## 0. Load the example

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["NICHO-FARMACIA organization<br/>and admin_farmacia user"]
  B --> C["FAR warehouse with zones, classes,<br/>items and settings: commands only"]
  C --> D["A day of operation with<br/>its exceptions"]
  D --> E(["What's included: screenshots and manual.<br/>What you add: marked sections"])
```

```bash
pnpm seed:nicho farmacia            # NICHO-FARMACIA organization, admin_farmacia user
pnpm seed:nicho farmacia -- --completo
```

The scenario builds the warehouse **with commands only** and runs a day of
operation with its exceptions. In this manual, each block says whether it **comes in
the scenario** or whether **you add it** by following the steps. The screenshots come
from the scenario: what you add shows up on your screens once you configure it.

**What changes compared to a standard warehouse**

| Topic | Standard | Pharma |
|---|---|---|
| Receiving | Available on receipt | Everything to **quarantine**; it's released by the responsible person, who isn't whoever received it |
| Temperature | Ambient | **Cold chain 2 to 8 °C** with cold quarantine; out of range is rejected at the dock |
| Controlled substances | — | Only in the **cage**, including their quarantine; double scan; handled by one role |
| Rotation | FIFO | Strict **FEFO**; nothing received with less than 180 days or picked with less than 90 |
| Location | Mixing allowed | **One product per slot** (avoids confusing similar presentations) |
| Lot recall | Occasional | Within hours: `lot.hold` and the lot stops being allocated |

Regulatory basis (summary of `docs/procesos/nichos.md` §3.4): Mexico's General Health
Law (Ley General de Salud), the Health Supplies Regulation (Reglamento de Insumos para la Salud), the Supplement of the Mexican Pharmacopoeia (FEUM) for
establishments, and COFEPRIS's (Mexico's health regulator) Senior Health Directive for distributors
(record lot and expiration date in every transaction, keep records for 3 years,
separate suspect product, traceability for recalls). The WHO guide
(TRS 1025, annex 7) calls for separate areas for quarantine, rejected and
controlled goods, or an electronic system with equivalent security.

---

## 1. Layout: zones with their own quarantine

![FAR locations](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

*Comes in the scenario.* The key idea: **quarantine is also a
storage location**, so cold goods need cold quarantine and controlled
goods, controlled quarantine.

| Zone | kind | Locations | Attributes | Why |
|---|---|---|---|---|
| `AND`, `SAL`, `DEV` | dock, staging, storage | `REC-01`, `PREP-01`, `EMB-01`, `DEV-01` | — | Common to every warehouse |
| `CUA` Quarantine (ambient) | quarantine | `CUA-01`, `CUA-02` | use and type `quarantine` | Received goods wait for a decision |
| `GEN` General 15 to 25 °C | storage | `A`/`B`-rack-level-position, 3 levels × 2 positions, shelving | `allowMixedItems: false`, `allowMixedLots: true` | One product per slot; lots of the same product are fine |
| `RED` Cold chain 2 to 8 °C | cold | `R-01-01-01`… and `R-CUA` | `temperatureClass: refrigerated`, one product per slot | Insulins; `R-CUA` is the cold quarantine |
| `CTRL` Controlled substances cage | controlled | `K-01-01-01`… and `K-CUA` | `controlled: true` | Psychotropics; `K-CUA` is the controlled quarantine |

Command that generates the general storage (section 2.5 of the standard manual):

```json
{ "warehouseCode": "FAR", "zoneCode": "GEN", "role": "storage", "aisles": ["A", "B"],
  "racks": 6, "levels": 3, "positions": 2, "kind": "shelf",
  "allowMixedItems": false, "allowMixedLots": true }
```

And the cold quarantine, a single location with the chamber's temperature:

```json
{ "warehouseCode": "FAR", "zoneCode": "RED", "code": "R-CUA", "role": "quarantine",
  "kind": "quarantine", "temperatureClass": "refrigerated" }
```

---

## 2. Classes, groups and items

![FAR storage rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas.png?raw=true)

### 2.1 Classes (they come in the scenario)

| Class | Parent | Items |
|---|---|---|
| `FAR-MED` Medicines | — | Tempra, Aspirin, Amoxil, Omeprazole, Metformin, Electrolit |
| `FAR-REDFRIA` Cold chain (2 to 8 °C) | `FAR-MED` | Humulin N vial and KwikPen |
| `FAR-CTRL` Controlled substances | `FAR-MED` | Rivotril (clonazepam 2 mg) |
| `FAR-DISP` Medical devices | — | BD Plastipak 3 ml syringe |

The subclasses inherit what's set on `FAR-MED` (FEFO, minimum shelf life) and only set
their own (zone, temperature).

### 2.2 Items

Real example: Humulin N insulin is kept at 2 to 8 °C and must not be frozen
(prescribing information). It's created with lot, expiration date and
temperature:

```json
{ "sku": "FAR-HUMULIN-N-10ML", "description": "Humulin N (Lilly) Insulina humana isófana 100 UI/ml (Frasco ámpula de 10 ml)",
  "itemClassCode": "FAR-REDFRIA", "baseUom": "PZA", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

And clonazepam as a controlled substance: `"controlled": true`, class `FAR-CTRL`.

### 2.3 Groups and restrictions (you add them)

The classes already send each product to its zone; the groups make **the zone
accept nothing else**, so nobody fills the cold room with ambient product
"because there was room".

1. **Storage rules → Groups → New group**:
   ```json
   { "code": "FAR-G-FRIO", "name": "Red fría", "category": "temperature", "preferredZoneCodes": ["RED"] }
   { "code": "FAR-G-CTRL", "name": "Controlado", "category": "pharma", "preferredZoneCodes": ["CTRL"] }
   ```
2. **Assign or remove a group**: `FAR-G-FRIO` to the class `FAR-REDFRIA`;
   `FAR-G-CTRL` to the class `FAR-CTRL`.
3. **Compatibility → Restrictions by zone**: zone `RED` **only accepts**
   `FAR-G-FRIO`; zone `CTRL` **only accepts** `FAR-G-CTRL`.
   ```json
   { "warehouseCode": "FAR", "zoneCode": "RED", "groupCode": "FAR-G-FRIO", "mode": "only" }
   ```
4. **By item** tab with `FAR-HUMULIN-N-PEN`: it should say it has
   `FAR-G-FRIO` inherited from the class `FAR-REDFRIA` and preferred zone `RED`.

The core already prevents a controlled substance from leaving the cage: in the scenario,
moving Rivotril to `A-01-01-01` is rejected with "FAR-RIVOTRIL-2-30 is a
controlled item: it's only stored in controlled locations…".

---

## 3. Settings

![FAR settings](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ajustes.png?raw=true)

In **Settings**, type `FAR-HUMULIN-N-PEN` in "View for item": the
**source** column shows what comes from the warehouse and what from the class.

| Setting | Level | Value | Why | Source |
|---|---|---|---|---|
| `outbound.allocation_strategy` | warehouse `FAR` | `"FEFO"` | What expires first goes out first | scenario |
| `outbound.min_remaining_shelf_life_days` | warehouse `FAR` | `90` | The client pharmacies' policy | scenario |
| `inbound.receive_to_quarantine` | warehouse `FAR` | `true` | Everything waits for health release | scenario |
| `inbound.min_shelf_life_days` | warehouse `FAR` | `180` | A lot with less than 180 days isn't received | scenario |
| `inbound.putaway_zone_codes` | warehouse `FAR` | `["GEN","CUA"]` | Default putaway zones | scenario |
| `inbound.putaway_zone_codes` | class `FAR-REDFRIA` | `["RED"]` | Cold goods to the cold room | scenario |
| `inbound.putaway_zone_codes` | class `FAR-CTRL` | `["CTRL"]` | Controlled goods to the cage | scenario |
| `inbound.temperature_range_c` | class `FAR-REDFRIA` | `{"min":2,"max":8}` | Cold chain range | scenario |
| `inbound.temperature_out_of_range_action` | class `FAR-REDFRIA` | `"reject"` | Out of range doesn't come in | scenario |
| `ui.theme` | warehouse `FAR` | Drugstore theme | See section 7 | scenario |
| `inbound.require_temperature` | class `FAR-REDFRIA` | `true` | So nobody receives insulin without entering the temperature | you add it |
| `inbound.allow_keyed_entry` | class `FAR-CTRL` | `false` | Controlled substances are scanned, not typed | you add it |
| `lpn.allow_mixed_lots` | warehouse `FAR` | `false` | One pallet or case, one lot: the recall is exact | you add it |
| `location.pick_forbid_mixed_expiry` | warehouse `FAR` | `true` | In picking, a single expiration date per slot | you add it |
| `security.mfa_required_roles` | organization | `["admin","supervisor","responsable_sanitario"]` | Whoever releases and holds, with a second factor | you add it |

Result on the floor (scenario): a second delivery of insulin at **11 °C** is
rejected at the dock and recorded with `receipt.refuse` reason `temperature`;
an Amoxil that expires in **60 days** is rejected for short shelf life.

---

## 4. Roles: the responsible person

```mermaid
flowchart LR
  A(["Copy Supervisors as<br/>responsable_sanitario"]) --> B["Leave view, inspect,<br/>hold and release"]
  B --> C["user.set_roles with scope<br/>for the FAR warehouse only"]
  C --> D(["Releases quarantines"])
  D -.->|that same person received it| X["Can't release it"]
```

![FAR roles](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/roles.png?raw=true)

*You add it.* In the scenario the quality lead uses the
Supervisor role; in a real pharma operation it's best to have a role of its own, with just what's needed. The
responsible person (*responsable sanitario*) is the legal role in Mexico that answers to the health authority:

1. **Roles and permissions → New role** (or **Copy as…** from Supervisors and
   remove what's not needed).
2. Code `responsable_sanitario`, name "Responsable sanitario".
3. Permissions:
   ```json
   { "code": "responsable_sanitario", "name": "Responsable sanitario",
     "permissions": ["me.*", "view.*", "report.run", "approval.decide",
       "receipt.inspection_decide", "lot.hold", "lot.release",
       "inventory.hold_place", "inventory.hold_release", "inventory.change_status",
       "disposal.create", "count.plan_create", "count.submit"] }
   ```
4. Assign it to the person (`user.set_roles`) with scope for the `FAR` warehouse only.

Four-eyes checks the system already has and this operation needs: whoever
received can't release the quarantine; releasing a held lot is done by another
person (`inventory.release_requires_other_person`); destruction
(`disposal.create`) always requires approval and records method, witness and certificate number.

---

## 5. Pharma custom rules

Each rule follows the cycle from the standard manual: [draft, simulate, in testing and turn on](estandar.md#93-create-a-rule-step-by-step). Where each one acts:

```mermaid
flowchart LR
  A["Allocation"] --> B["Tasks"] --> C["Pick"] --> D["Adjust"]
  R3["5.3 Farmacia Centro: 120 days"] -.-> A
  R2["5.2 Controlled only to the responsible person"] -.-> B
  R1["5.1 Double scan of controlled items"] -.-> C
  R4["5.4 Controlled adjustment with approval"] -.-> D
```

![FAR custom rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true)

*You add them.* Four rules, through the full cycle: create, simulate, test and
turn on (section 9 of the standard manual).

### 5.1 Double scan of controlled substances when picking

```mermaid
flowchart LR
  A(["Pick"]) --> B{"Controlled item?"}
  B -->|no| Z(["Continues as normal"])
  B -->|yes| C["The scanner asks for a second scan"]
  C --> D{"Does it match the SKU or<br/>one of the item's codes?"}
  D -->|yes| Z
  D -->|no| C
  B -.->|the rule fails| X["Stop for safety"]
```

1. **Custom rules → Templates → Double scan when picking controlled substances**.
2. Code `FAR-CTRL-2ESC`, **Applies to**: warehouse `FAR`.
   ```json
   { "template": "controlado_doble_escaneo", "code": "FAR-CTRL-2ESC", "scope": { "kind": "warehouse", "code": "FAR" } }
   ```
   The template already comes with *stop for safety* if the rule fails.
3. **Simulate** with a hand-written case: `item.controlled = true`. The result
   should say the rule would ask for the second scan.
4. **Test** for two days; in **History → What it has done** you'll see each pick
   of Rivotril that would have triggered it.
5. **Turn on**. Since it asks for data, another person approves turning it on in
   **Approvals**. From then on, when picking a controlled item the scanner asks for a
   second scan that must match the SKU or one of the item's
   barcodes.

### 5.2 Controlled substances are only handled by the responsible person

```mermaid
flowchart LR
  A(["A task is created"]) --> B{"Controlled item?"}
  B -->|yes| C(["Reserved for the<br/>responsable_sanitario role"])
  B -->|no| D(["For any operator"])
```

Template **Controlled substances handled by one role only**:

```json
{ "template": "controlado_solo_rol", "code": "FAR-CTRL-ROL", "params": { "role": "responsable_sanitario" },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

Simulate with the **open tasks** source: it lists which tasks would change hands.
Watch out when turning it on: the operator will no longer see the Rivotril tasks in
"next task", so the responsible person must be on shift.

### 5.3 Farmacia Centro asks for 120 days of shelf life

```mermaid
flowchart LR
  A(["Allocate an order"]) --> B{"Customer Farmacia Centro?"}
  B -->|yes| C["Minimum shelf life 120 days"]
  B -->|no| D["Minimum shelf life 90 days"]
  C --> E["The strictest wins"]
  D --> E
  E --> F{"Is there a lot that qualifies?"}
  F -->|yes| G(["FEFO lot that qualifies"])
  F -->|no| H(["The line is left without inventory"])
```

The general policy is 90 days; a customer can ask for more:

```json
{ "template": "cliente_fefo_dias", "code": "FAR-CENTRO-120", "params": { "customerCode": "FAR-FARMACIACENTRO", "minDays": 120 },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

Simulate with **open orders**: the screen shows, per line, which lot
was going out before and which one would go out with the rule, and which lines would be left without
inventory. Another way, without a rule: `customer.rotation_set` with
`minShelfLifeDays: 120` (the strictest minimum shelf life wins).

### 5.4 An adjustment on controlled items is always approved by another person

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"Controlled item?"}
  B -->|no| C(["Normal thresholds"])
  B -->|yes| D(["Pending: approved by<br/>the responsible person"])
  E(["count.submit or movement.correct"]) --> F(["Never blocked"])
```

A difference in controlled substances gets investigated, not just adjusted. A new rule
(not a template):

1. **New rule**, code `FAR-CTRL-AJUSTE`, **When it's checked**: *On
   adjusting*.
2. **If…**: `item.controlled` equal to `true`.
3. **Then…**: *Require someone else's approval* with the message
   `Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario.`
   ```json
   { "when": { "field": "item.controlled", "op": "eq", "value": true },
     "then": [ { "action": "require_approval", "message": "Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario." } ] }
   ```
4. **Simulate** with the case `item.controlled = true`, `command.name =
   inventory.adjust`. Turn on with approval.

Counting (`count.submit`) and error correction (`movement.correct`)
are never blocked: what's there can always be recorded.

---

## 6. Fields and reports

![FAR custom fields](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/campos.png?raw=true)

*You add them.*

| Entity | Code | Type | What it's for |
|---|---|---|---|
| Item | `registro_sanitario` | text, required | Registration number with COFEPRIS |
| Item | `tipo_controlado` | list: Psychotropic, Narcotic, Not applicable | Classifying the controlled substances log |
| Partner (customer) | `licencia_sanitaria` | text | The client pharmacy's health license or notice |
| Receipt | `certificado_analisis` | text | Number of the certificate the responsible person reviews |

```json
{ "entity": "item", "code": "registro_sanitario", "label": "Registro sanitario", "dataType": "text", "required": true, "maxLength": 40 }
```

A new required field is enforced on items created from that
moment on; existing ones are completed with **Enter or correct a record's values**.

![FAR reports](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reportes.png?raw=true)

**"Controlled substances log" report**: source *Inventory movements*;
columns Date and time, Type, SKU, Lot, From, To, Quantity, User;
filter *Item class* equal to `FAR-CTRL`; sorted by date. Share it with
`responsable_sanitario` and download it to Excel every month.

**"Expirations within 180 days" report**: source *Inventory*; filter *Days to
expiration* less than or equal to 180; columns Location, SKU, Lot, Expiration date,
Available.

---

## 7. Drugstore theme

![Drugstore appearance](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/apariencia.png?raw=true)

*Comes in the scenario* (`ui.theme` at the `FAR` warehouse level), so only
whoever signs in to `FAR` sees it:

```json
{ "preset": "botica", "brandName": "Botica Alameda", "primary": "#0f5c4d", "accent": "#c2410c",
  "background": "#f3f7f6", "surface": "#ffffff", "text": "#10201c", "nav": "#0b3d34",
  "font": "humanista", "radius": 8, "density": "comfortable", "fontScale": 1 }
```

Pharmacy green with a terracotta accent and a humanist typeface. To change it:
**Customize → Apply to: Only warehouse FAR → Ready-made themes → Drugstore**, and
adjust color by color. This is how it looks on the terminal:

![RF in Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true)

---

## 8. What the system stops in the example day

| Exception | What the system does | Configuration that causes it |
|---|---|---|
| Insulin at 11 °C | Rejects the line; it's recorded as a discrepancy | range and action for `FAR-REDFRIA` |
| Amoxil with 60 days of shelf life | Rejects the line | `inbound.min_shelf_life_days = 180` |
| Clonazepam to a general shelf | Rejects the movement | `controlled` location |
| Health alert for an Electrolit lot (real case: lot M24J477, reported stolen) | `lot.hold`; the lot isn't allocated to any order | lot hold |
| Whoever received tries to release | Can't: the responsible person releases | quarantine with a decision |

## 9. What it doesn't cover yet (honestly)

- Forward traceability of a lot (which customers it went to) in a single
  query: today it's rebuilt from movements and orders.
- Validating the customer's prescription or license before picking a controlled substance (the
  `licencia_sanitaria` field stores it, but no rule can compare its
  validity yet).
- Continuous temperature monitoring of cold rooms.
- The controlled substances log in the official format (the report builder gives the
  data, not the format).
