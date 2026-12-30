<!-- fuente: docs/procesos/contenedores.md 79b38cb634a1 -->
# Containers: nested LPNs, units of measure, cartons and pallet building

[Español](../../procesos/contenedores.md) · **English** · [简体中文](../../zh-CN/procesos/contenedores.md) · [日本語](../../ja/procesos/contenedores.md) · [Português](../../pt-BR/procesos/contenedores.md) · [Deutsch](../../de/procesos/contenedores.md)

## At a glance

- **What it is:** research and status of the containers block: units of measure and packaging hierarchy, carton and pallet types, nested LPNs, cartonization, pallet building and labels.
- **Go straight to:** [1. Where it lives in the system](#1-where-it-lives-in-the-system) · [3. Process catalog](#3-process-catalog) · [4. Exceptions](#4-exceptions-what-goes-wrong-on-the-floor) · [8. Gap matrix](#8-gap-matrix) · [10. Pending](#10-pending-stated-honestly-and-open-decisions)

Block: everything to do with "what the goods come in". The piece comes in an inner, the inner in a case, the case on a pallet and the pallet, sometimes, in a container. Each of those levels is counted, weighed, measured, labeled and moved. If the WMS only knows about "pieces in a location", the warehouse runs on paper for everything else: how many cases fit per layer, whether the pallet clears the rack or truck height, which case goes on top of which, what's inside a stretch-wrapped pallet without opening it.

Branch: `ola2-lpn` (base `fase-9`, 28560e6). Block tests: `apps/server/test/contenedores.test.ts` (27 tests). Seed command: `pnpm seed:productos`.

---

## 1. Where it lives in the system

| Piece | File | What it does |
|---|---|---|
| LPN rules | `apps/server/src/core/lpn.ts` | LPN status, a single location, mixing (items, lots, owners), SSCC and label registration. `applyMovement` calls it when a movement puts goods into an LPN. |
| Pallet calculations | `apps/server/src/core/pallet.ts` | Pure functions: cases per layer (TI), layers (HI), pattern trimmed by height, weight and stacking, mixed pallet plan, validation against limits. |
| LPN commands | `apps/server/src/modules/containers.ts` | `lpn.create`, `lpn.nest`, `lpn.unnest`, `lpn.move`, `lpn.build`, `lpn.close`, `lpn.reopen`, `lpn.dismantle`, `lpn.empty`, `lpn.print`, `item.handling_set`; queries `view.lpn`, `view.lpns`, `view.lpn_label`, `view.pallet_pattern`. |
| LPN utilities (inventory block, extended) | `apps/server/src/modules/inventory-control.ts` | `inventory.lpn_split`, `inventory.lpn_merge`, `inventory.lpn_relabel` now respect status, used labels, SSCC and sub-LPNs, and leave a history. |
| Packing and outbound pallets | `apps/server/src/modules/packing.ts` | Container type catalog (`carton.type_set`), pallet rules per customer or carrier (`pallet.rule_set`), cartons on pallets (`pack.nest`, `pack.open` with a pallet), check on close (`pack.close`), rule-based cartonization (`pack.suggest`), pallet plan (`view.pallet_plan`). |
| Packaging hierarchy | `apps/server/src/modules/locations.ts` (`item.uom_set`) | Now also TI, HI, stacking (`stackLimit`) and "this side up". |
| Labels | `apps/server/src/labels/code128.ts`, `zpl.ts` | GS1-128 (Code 128 set C with FNC1) for the SSCC; the validator and the preview understand `^BC…,D`. |
| Real data | `apps/server/src/demo/productos-reales.ts`, `src/cli/seed-productos.ts` | 18 products and 4 pallets with their sources. |
| Screen | `apps/web/src/pages/Contenedores.tsx` (`/contenedores`) | LPN tree, history, actions and a pallet calculator with a height and weight view. |
| RF | `apps/server/src/modules/ui.ts` | Flows "Build pallet", "Case to pallet", "Move full pallet", "Close pallet", "Break down pallet". |
| Database | `apps/server/src/db/migrations/100_contenedores.sql` | New columns on `lpn`, `carton_type`, `item_uom`, `item`, `container`; tables `lpn_event` and `pallet_rule`; deferred "one LPN, one location" trigger. |

**Design decision: the LPN detail isn't another table.** Commercial WMSs usually have three record levels: the LPN (the label), the sub-LPN (another label inside) and the "detail" (which item, lot and quantity it holds). Here the LPN and the sub-LPN are rows of `wms.lpn` with `parent_lpn_id`, and the detail is the balances in `wms.inventory_balance` with that `lpn_id`. That way there's no second ledger that can get out of balance: the detail is always what the movements say. `view.lpn` shows the three levels together.

**Decision: a single catalog of container types.** `wms.carton_type` already existed for packing cartons; now it's the catalog of everything that holds something: carton, tote, cage, pallet and container, with dimensions, tare, maximum weight, maximum loaded height, nesting rank and the source of its dimensions. Both inventory LPNs and outbound cartons and pallets use it.

---

## 2. Roles

| Role | What they do in this block |
|---|---|
| Receiver and forklift driver | Builds pallets from what's received, labels them, puts cases on pallets, moves full pallets. |
| Pallet builder (shipping) | Puts the orders' cartons on the pallet, closes it, weighs it and measures it. |
| Packer | Chooses a carton (or follows the suggestion), packs, closes with a weight. |
| Supervisor | Reopens, breaks down, merges and splits LPNs, corrects labels, reviews an LPN's history. |
| Engineering or implementer | Sets up pallet and carton types, the packaging hierarchy with TI×HI, stacking and orientation, and each customer's or carrier's pallet rules. |
| Quality (pharma, food) | Decides whether an LPN can carry several lots and what doesn't mix in a carton (temperatures, hazard classes). |

---

## 3. Process catalog

### 3.1 Units of measure and packaging hierarchy

**What it is.** Each item has a base unit (the piece that gets counted) and packaging units with their factor: inner (a pack of 6 or 8), case (master), pallet. Each level has dimensions, gross weight and its own barcode (the case's GTIN-14 isn't the piece's EAN). For the case it also stores how many cases it can hold on top (stacking; 0 = "do not stack") and whether it's "this side up". For the pallet it stores the pattern: cases per layer (TI) and layers (HI).

**Rules.**
- The factors grow and each level is an exact multiple of the previous one (this already existed).
- TI × HI × pieces per case = the pallet factor. If it doesn't match, it's refused with the math: "10 cases per layer × 4 layers × 8 pieces = 320, not 328".
- Scanning a case's barcode converts to pieces in receiving, picking, counting, **adjustments, status changes and owner changes** (these last three didn't do it).

**Variants by industry.** Beverages: inner of 6 or 8 cans, case of 24, 10×10 pallets. Groceries: heavy cases (116 oz cans, 22.6 kg per case) versus light, bulky cases (snacks, 2.3 kg). Pharma: the "piece" is the box of 100 tablets and the shipping case holds 48. Apparel: the case changes by size (72 in S–2XL, 36 in 3XL, 12 in 4XL–5XL), which is why each size is its own SKU. Spare parts: pieces sold in their own box (a 91 cm mechanic's creeper).

**Exceptions.**
- TI×HI that doesn't match the factor (refused).
- TI or HI without the other (refused).
- TI×HI entered on a unit that isn't a pallet (refused).
- The supplier's spec sheet doesn't add up (real example: 100 × 0.44 oz isn't 11.684 lb). It's loaded as is, and the weight check when the carton is closed makes it visible.
- The same model with different packaging per market (real example: a charger with a case of 30 on one sheet and 24 on another). It's solved with the master per owner (3PL) or with the rule that the case GTIN wins.
- Missing dimensions or weights: the calculations say so ("Case CAJA of AQF-20-24 has no dimensions.") and don't make anything up.

### 3.2 Container types (catalog)

`carton.type_set` with `kind` carton, tote, cage, pallet or container; inner dimensions (for pallets: deck length and width and empty pallet height), empty weight, maximum weight, maximum loaded height, how much the load may overhang, nesting rank and `standard` (where the dimensions come from). It can be imported.

Real pallets loaded by `pnpm seed:productos` (section 6.2).

### 3.3 LPN: life cycle

| Process | Command | What it does | Exceptions |
|---|---|---|---|
| Create and label | `lpn.create` | Empty LPN in a location, with a type; scanned label, generated SSCC or a sequential `LPN-…`. It can be created inside another one. | Repeated label; label already used (LPN shipped or voided); invalid SSCC with the expected digit; SSCC with no GS1 prefix configured. |
| Nest | `lpn.nest` | Case inside a pallet, pallet inside a container. | Inside itself; inside something it contains (a loop); of equal or higher rank (pallet inside a case); destination closed or inside something closed; in another location; different owners; different item if the pallet is single-item; already nested there. |
| Unnest | `lpn.unnest` | The case comes off the pallet and stays loose in the same location. | It isn't nested; the outer one is closed. |
| Move whole | `lpn.move` | One scan moves the tree: it updates the location of every node and leaves **one inventory movement per balance**, so the ledger balances. | It's inside another one (move the outer one or take it out first); part is reserved for an order (says which orders); shipped or voided; already there. |
| Build (palletize) | `lpn.build` | Puts loose inventory from a location into a new or existing LPN, FEFO, in the scanned unit; checks the pattern and limits. | Not enough free loose stock; exceeds height, weight, TI×HI or stacking; LPN closed; mixing not allowed. |
| Split | `inventory.lpn_split` | Moves a quantity to another LPN (new or existing). | Source closed or voided; destination in another location; destination closed. |
| Merge | `inventory.lpn_merge` | All the contents of one go into another; its sub-LPNs go too; the first one's label is voided. | Closed; one inside the other; sub-LPN in another location; reserved. |
| Relabel | `inventory.lpn_relabel` | Changes the label; leaves a history. | Shipped or voided; repeated or already used label; invalid SSCC. |
| Close | `lpn.close` | Stretch-wrapped: nothing goes in or comes out, but it moves as a whole. Validates height (measured or calculated by layers), weight (scale or calculated), TI×HI and stacking. | Empty; already closed; out of limits (blocks or warns depending on `pallet.limit_check`). |
| Reopen | `lpn.reopen` | To correct contents, with a reason. | It isn't closed; shipped or voided. |
| Break down | `lpn.dismantle` | The cases inside are left loose (or inside the outer one), its own inventory is left loose in the location and the label is voided. | Reserved; the outer one is closed. |
| Empty | `lpn.empty` | The inventory is left loose (same or another location); the tote is left empty for reuse or retired. | Holds LPNs inside (break down first); closed; reserved; already empty. |
| Look up | `view.lpn`, `view.lpns` | Tree (what it's part of, what each level holds with lot, expiration date, serial number, owner, quantity and cases + loose pieces), dimensions, structure history (`lpn_event`) and movements. | — |
| Print | `lpn.print`, `view.lpn_label` | ZPL label with contents, location and code (GS1-128 with `(00)` if it's an SSCC). | Printer not registered; invalid label. |

**One LPN, one location.** It's guarded in two layers:
1. On the spot (`core/lpn.ts` from `applyMovement`): if a movement puts goods into an LPN that has inventory somewhere else, it's refused with "LPN TAR-100 is in B-01-01-01: it can't also be in A-01-02-02".
2. As a backstop in the database: a deferred trigger on the balances checks, when the transaction ends, that all the inventory of the LPN (and of what it holds, and of what holds it) is in a single place. Even if a future process gets it wrong, the database won't let it be saved. Deferred was chosen because moving a full pallet is several movements, and halfway through it really is "in two places".

**What the scanner reads.** A GS1-128 pallet label reads as `(00)356…` or `00356…` (20 digits). Every command accepts those forms and looks up the 18-digit SSCC.

### 3.4 Building inventory pallets

For one item on one pallet, `view.pallet_pattern` gives the pattern:
- If the master has TI and HI (what the supplier agreed to), those are used; if not, it's calculated: the case is tried upright and, if it doesn't say "this side up", on its side, in both orientations on the pallet, and the arrangement that gives the most cases per pallet wins.
- It's trimmed by the maximum height (the strictest of the pallet type's, the warehouse's or owner's and the customer's), by the maximum weight and by the case's stacking (stacking N ⇒ N + 1 layers; "do not stack" ⇒ one layer).
- Real example: Van Camp's 8 oz, the supplier says 9×15 = 135 cases; on a GMA with a 907 kg dynamic load (the published minimum), with 6.739 kg cases, 14 layers fit = 126 cases, 125.2 cm and 867.6 kg. `lpn.build` with 136 cases is refused for both reasons: weight and pattern.

### 3.5 Creating cartons (cartonization)

`pack.suggest` suggests cartons from the catalog for what's been picked for an order:
1. It splits into groups what can travel together: same temperature (ambient, refrigerated, frozen) and no incompatible hazard classes (the `hazard_incompatibility` table from the locations block). Whatever "ships in its own carton" goes one piece per carton.
2. It fills each group from the bulkiest piece to the smallest; it chooses the smallest carton that fits everything left; it checks that each piece fits by dimensions (longest side against longest side) and doesn't exceed the maximum weight; it only uses the configured fill percentage.
3. For each carton it gives the packing order: heavy at the bottom, fragile on top.

On close (`pack.close`), depending on `pack.box_capacity_check`: weight (scale or calculated) against the carton type's maximum, volume of the contents against the interior, an item that ships alone mixed with others, mixed temperatures and incompatible hazard classes. It blocks, warns or doesn't check.

### 3.6 Building outbound pallets

- **What gets combined** (`pallet.mix_scope`): only cartons from the same order; or orders from the same customer and the same address (pallet per stop); or anything. Never two customers except with "anything".
- **Which layer the carton goes on**: by surface. If the carton's base no longer fits on the top layer (with the configured layer fill, 90% by default), it goes up to the next one. The layer can be set by hand.
- **Stacking**: a carton holding something "do not stack" has nothing on top; one that holds N cases has no more than N layers on top. It's refused when the carton is placed.
- **Heavy at the bottom, fragile on top** (`pallet.heavy_bottom`): warns or blocks if a carton goes on top of a lighter one or one with fragile items.
- **When the pallet is closed**: measured or calculated height (empty pallet + the tallest carton in each layer) and scale or calculated weight against the limits of the pallet type, the warehouse or owner, and each customer and carrier of what's on it; the pallet type the customer requires; whether the customer accepts mixed pallets.
- **Plan** (`view.pallet_plan`): for one or several orders, first full single-item pallets with their TI×HI and then mixed ones with heavy at the bottom and fragile or "do not stack" on top; pieces that don't make a full case are listed separately.

### 3.7 Labels

- LPN: warehouse, type, contents (one item: SKU, description, quantity, lot and expiration date; mixed: the first lines), location and barcode.
- Format `lpn.label_format`: free-form or SSCC. SSCC = extension digit + GS1 company prefix + serial reference + check digit (modulo 10 with weights 3 and 1), 18 digits. It's printed as GS1-128: Code 128 set C with FNC1 at the start and application identifier (00).

---

## 4. Exceptions (what goes wrong on the floor)

Test names are translated here; in the code they are in Spanish.

| # | Exception | What the system does | Who | Test |
|---|---|---|---|---|
| X1 | Nesting an LPN inside itself | Refuses | Builder | "exceptions when nesting…" |
| X2 | Nesting inside something it contains (a loop) | Refuses and says who is inside whom | Builder | same |
| X3 | Pallet inside a case | Refuses by rank (case < cage < pallet < container; adjustable per type) | Builder | same |
| X4 | LPN in two locations | Refuses on the spot; the database refuses it when the transaction ends even if written directly | Anyone | "an LPN doesn't end up in two locations…" |
| X5 | Putting into or taking out of a closed LPN | Refuses; reopening with a reason allows it; a closed one does move as a whole | Builder, supervisor | "closed, shipped and voided…" |
| X6 | LPN shipped or voided | Takes no goods, doesn't move, isn't relabeled | — | same, "repeated label…" |
| X7 | Mixing owners | Never in the same tree (unless a setting allows it) | — | "mixing…" |
| X8 | Mixing lots | Depending on `lpn.allow_mixed_lots` (by item, class, owner, warehouse) | Quality | same |
| X9 | Mixing items | Depending on `lpn.allow_mixed_items` (single-item pallet) | — | same |
| X10 | Moving, breaking down or emptying with part reserved | Refuses and names the orders | Supervisor | "doesn't move, break down or empty…" |
| X11 | Duplicate or already used label | Refuses ("already exists" / "already used: it isn't reused") | Receiver | "repeated label…" |
| X12 | SSCC entered wrong | Refuses with the expected check digit | Receiver | "with SSCC format…" |
| X13 | Pallet over height | Blocks or warns (`pallet.limit_check`) and says whose limit it is | Builder | "pallet close…", "cartons on a pallet…" |
| X14 | Pallet over weight | Same, with scale or calculated weight | Builder | "builds a single-item pallet…" |
| X15 | Pallet with more cases than its TI×HI | Blocks or warns | Builder | same |
| X16 | A case that can't be stacked on another | Refuses when the carton is placed; when closing an LPN, warns that it doesn't fit on a single pallet | Builder | "cartons on a pallet…", "a pallet with cases that can't be stacked…" |
| X17 | Heavy on top of light or fragile | Warns or blocks (`pallet.heavy_bottom`) | Builder | "heavy at the bottom…" |
| X18 | Mixing customers on a pallet | Refuses; per stop, only the same customer and address | Builder | "mixing customers…" |
| X19 | Pallet type different from what the customer requires | Refuses on close | Builder | "cartons on a pallet…" |
| X20 | Carton over weight or volume, an item that ships alone, mixed temperatures or hazards | Blocks, warns or doesn't check (`pack.box_capacity_check`) | Packer | "carton close…" |
| X21 | TI×HI that doesn't match the factor | Refuses with the math | Implementer | "TI×HI must match…" |
| X22 | Scanning the case in an adjustment | Converts to pieces (it used to count cases as pieces) | Inventory control | "the adjustment by case barcode…" |
| X23 | Missing dimensions or weights in the master | Says so; doesn't calculate with made-up data | Implementer | "pallet pattern…" |
| X24 | Breaking down or emptying by mistake | The goods are left loose with movements; they're rebuilt with `lpn.build`; nothing is deleted | Supervisor | "breaking down leaves the cases loose…" |

---

## 5. Configuration (multi-level) and custom rules

| Setting | What it decides | Levels | Default |
|---|---|---|---|
| `lpn.allow_mixed_items` | Pallet or case with several items | org, warehouse, owner, class, item | yes |
| `lpn.allow_mixed_lots` | Several lots of the same item in an LPN | org, warehouse, owner, class, item | yes |
| `lpn.allow_mixed_owners` | Two owners in one LPN tree | org, warehouse | no |
| `lpn.label_format` | Free-form or SSCC label | org, warehouse | free-form |
| `lpn.sscc_company_prefix` | The company's GS1 prefix | org, warehouse | empty |
| `lpn.sscc_extension_digit` | SSCC extension digit | org, warehouse | 0 |
| `pallet.max_height_cm` | Own maximum loaded height | org, warehouse, owner | no limit |
| `pallet.max_weight_kg` | Own maximum loaded weight | org, warehouse, owner | no limit |
| `pallet.limit_check` | Pallet out of limits: warn or block | org, warehouse, owner | block |
| `pallet.mix_scope` | What gets combined on an outbound pallet | org, warehouse, owner | by order |
| `pallet.heavy_bottom` | Heavy at the bottom, fragile on top | org, warehouse, owner | warn |
| `pallet.layer_fill_pct` | Usable surface per layer | org, warehouse | 90 % |
| `pack.box_capacity_check` | Carton check on close | org, warehouse, owner | block |

**Custom rules without coding.**
- Per customer or carrier: `pallet.rule_set` (required pallet type, maximum height and weight including the pallet, whether it accepts mixed pallets). The strictest limit among the pallet type, the warehouse and the customer wins, and the message says whose it is.
- Per item: `item.uom_set` (TI, HI, stacking, this side up) and `item.handling_set` (fragile, ships in its own carton). Both can be imported through bulk migration.
- Per container type: `carton.type_set` with `nestRank` to change what goes inside what (for example, a rank 2 cage that does go on a pallet).

How it looks per industry:
- **Food and groceries**: `lpn.allow_mixed_lots = false` per perishables class; `pallet.heavy_bottom = block`; heavy cans at the bottom and snacks (fragile) on top in the plan.
- **Pharma**: `lpn.allow_mixed_lots = false` at the organization level, SSCC required, carton check set to block (temperature).
- **E-commerce / 3PL**: `lpn.allow_mixed_owners = false` (already the case), `pallet.mix_scope = customer` for pallets per stop, a pallet rule for each retail customer.
- **Spare parts**: stacking and "ships in its own carton" for large pieces; reusable totes with `lpn.empty`.
- **Convenience store**: hardly uses LPNs; it does use the packaging hierarchy (receive and adjust by case) and delivery totes.

---

## 6. Real data used

Rule: the data is stored as the source publishes it (with its unit) and converted with functions for display (`inToCm`, `lbToKg`). What the source doesn't publish is left empty and listed. The system's weight per piece is **derived** (the case's gross weight divided by pieces). The Conagra sheets don't state units; it was verified that they're inches, pounds and cubic feet because the published volume adds up (16.125 × 10.938 × 3.125 in = 0.319 ft³) and so does the net weight (24 × 8 oz = 12 lb).

### 6.1 Products (18, seven types)

| Demo SKU | Industry | Product | Inner | Case | Case dimensions | Case kg | Piece kg (derived) | Pallet | What the source doesn't publish |
|---|---|---|---|---|---|---|---|---|---|
| VC-PB-8 | groceries | Van Camp's Pork and Beans 8 oz | — | 24 | 40.96×27.78×7.94 cm | 6.739 | 0.281 | 9×15 (3,240 pcs) | can dimensions; GTIN |
| LC-NOOD-12 | groceries | La Choy Chow Mein Noodles 12 oz | — | 12 | 50.48×29.53×22.86 cm | 4.567 | 0.381 | 8×5 (480) | bag dimensions; GTIN |
| SJ-044 | groceries | Slim Jim Original 0.44 oz | — | 100 | 35.72×21.59×24.61 cm | 6.303 | 0.063 | 14×4 (5,600) | GTIN; actual pieces per case (the sheet doesn't add up) |
| AC-HOT-8 | groceries | Andy Capp's Hot Fries 8 oz | — | 8 | 39.05×31.12×26.99 cm | 2.252 | 0.282 | 10×4 (320) | GTIN |
| DH-LEMON-116 | groceries | Duncan Hines lemon filling 116 oz | — | 6 | 47.63×31.75×18.1 cm | 22.589 | 3.765 | 8×7 (336) | SKU; GTIN |
| JONES-BL-24 | beverages | Jones Soda Berry Lemonade 12 oz (3×8) | 8 | 24 | 38.79×26.34×12.29 cm | 9.525 | 0.397 | 10×10 (2,400) | dimensions of the 8-pack; shelf life |
| JONES-DC-24 | beverages | Jones Soda Diet Cola 12 oz (3×8) | 8 | 24 | 38.79×26.34×12.29 cm | 9.525 | 0.397 | 10×10 (2,400) | same |
| AQF-20-24 | beverages | Aquafina 20 fl oz | — | 24 | no data | no data | no data | — | case dimensions and weight; TI×HI |
| PF5-500 | disposables | Frost-Flex PF5 5 oz cup (20 sleeves of 25) | 25 | 500 | 32.39×26.04×26.04 cm | 4.082 | 0.008 | 14×4 (28,000) | GTIN; sleeve dimensions |
| PH-DLP2620 | electronics | Philips DLP2620/05 charger | 5 | 30 | 52×33.6×22.5 cm | 4.54 | 0.083 (sheet) | — | TI×HI |
| PH-DLP2407 | electronics | Philips DLP2407/37 charger | 2 | 8 | 34.8×21.34×13.46 cm | 0.85 | 0.06 (sheet) | — | TI×HI |
| PH-DLP1352 | electronics | Philips DLP1352NB/94 charger | 6 | 36 | no data | no data | no data | — | weight; inner and case dimensions; TI×HI |
| TYL-500-100 | pharma | Tylenol Extra Strength 500 mg, 100 capsules | — | 48 | no data | no data | no data | — | dimensions and weights; TI×HI |
| GLV-NIT-M | pharma | Nitrile gloves size M, box of 100 | — | 10 | no data | no data | no data | — | dimensions and weights; TI×HI; GTIN |
| GILDAN-5000-M | apparel | Gildan 5000 T-shirt size M | — | 72 | no data | no data | no data | — | case dimensions and weight |
| TRU-GAV3 | spare parts | Truper #3 stackable bin | 6 | 48 | no data | no data | no data | 384 pcs | weight; master case dimensions; TI×HI |
| TRU-CATA36 | spare parts | Truper 36" mechanic's creeper | — | 1 | no data | no data | no data | 26 pcs | weight; case dimensions; TI×HI |
| FRAM-PH3593A | spare parts | Fram PH3593A oil filter (3.02 in × 3.39 in) | — | — | — | — | no data | — | weight; pieces per case; case dimensions; TI×HI |

Patterns that `pnpm seed:productos` calculates on a GMA with a 160 cm maximum (actual output of this branch): Van Camp's 9×14 (trimmed by weight), La Choy 8×5, Duncan Hines 8×4 (by weight: 22.6 kg cases), Jones 10×9 (by weight: 100 cases would exceed 907 kg), DLP2620 charger 6×6 calculated (149 cm).

### 6.2 Pallets

| Code | Size | Height | Tare | Load used | Source and notes |
|---|---|---|---|---|---|
| GMA-48X40 | 48×40 in (1219×1016 mm) | 14 cm (5.5–6 in) | 18.5 kg (midpoint of 15–22 kg) | 907 kg (minimum of the 2,000–2,800 lb dynamic range) | Interlake Mecalux, "GMA pallet" |
| EUR-1200X800 | 1200×800 mm (EN 13698-1) | 14 cm | 5.4 kg | 1,000 kg dynamic | EUR/EPAL size per Mecalux; plastic model TAEXP-03 from the Alveo 2026 catalog |
| ISO-1200X1000 | 1200×1000 mm (ISO 6780) | 14 cm | 9 kg | 1,250 kg dynamic (800 in rack) | Alveo 2026 catalog, perforated model TAR-01 |
| MX-1200X1000-RACK | 1.20×1.00 m | 15 cm | 21 kg | 1,000 kg in rack (1,200 dynamic) | Alveo 2026 catalog, STD1011 |

On "the most common Mexican pallet": **I didn't find a public source that says so**. In the Mexican catalog consulted, 1200×1000 mm is the size with the most rack models, and the catalog itself describes the STD1011 (1200×1000) as the "American size"; the strict GMA is 1219×1016. I'm leaving it as an open decision (section 10).

### 6.3 Real customer rule (example)

A manufacturer asks its suppliers for: GMA 48×40 or 1200×1000, a load under 48 in not counting the pallet, under 1,000 lb (455 kg), no overhang, heavy at the bottom, no mixed destinations, and a mixed-load label. `pnpm seed:productos` loads it as the rule for customer `CLI-48IN` (135.9 cm with a 14 cm pallet, 455 kg, GMA) and the tests use it.

---

## 7. Public sources consulted

1. Interlake Mecalux, "GMA pallet" (dimensions, height, tare, loads): https://www.interlakemecalux.com/blog/gma-pallet
2. Mecalux, "Euro pallet vs US pallet" (EUR 1200×800, EN 13698-1, ISO 6780, 1200×1000): https://www.mecalux.com/blog/euro-pallet-vs-us-pallet
3. Alveo, 2026 plastic pallet catalog (Mexican models 1200×800, 1200×1000; static, dynamic and rack loads): https://alveo.mx/wp-content/uploads/2025/11/Catalogo-Tarimas-de-Plastico-2026.pdf
4. Snap-on, Standard for Pallet and Unit Loads (height, weight, no overhang, heavy at the bottom, mixed loads): https://Snapon.com/Snap-on-Files/Suppliers/Packaging-and-Labeling-Guidelines/StandardforPalletandUnitLoads.pdf
5. GS1 Australia, SSCC (structure, AI 00): https://www.gs1au.org/standards/id-keys/sscc ; GS1 Sweden, "Create SSCC": https://gs1.se/en/guides/how-to-guides/create-sscc/
6. SSCC validation guide with the modulo 10 algorithm and the example 356012345000000012: https://birth1mark.github.io/sscc-check/guide.html
7. Product spec sheets (packaging data): Conagra Foodservice (Van Camp's, La Choy, Slim Jim, Andy Capp's, Duncan Hines), Jones Soda foodservice guide, Frost-Flex PF5 spec sheet (WebstaurantStore), Philips product sheets (DLP2620/05, DLP2407/37, DLP1352NB/94), McKesson (Tylenol 500 mg), Imperial Brady (Aquafina, MND202 gloves), Gildan 5000 sheet, Truper data sheets (GAV-3, CATA-36X), Plumbers Stock (Fram PH3593A). Each URL is in its record in `apps/server/src/demo/productos-reales.ts`.
8. Liverpool (a Mexican department store chain), supplier manual on volumetrics (how cases are measured, orientation symbols, stacking and stacking limit, 2.60 m maximum height at a distribution center): https://portal-servicios.liverpool.com.mx/irj/go/km/docs/documents/Anonymous/Est%c3%a1ndares%20de%20Entrega/Volumetria/Manual%20de%20proveedor%20-%20Volumetr%23a%20Soft%20Line%2c%20Hard%20Line%20y%20Big%20Ticket%20V5.2%2020190129.pdf

They were used only to understand processes and take measurements; no text, screens or code from any WMS vendor was copied.

---

## 8. Gap matrix

"Before" status against the base branch `fase-9` (28560e6).

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Nested LPN (pallet > case) | Missing (flat LPN) | Meets | `lpn.nest`; test "builds cases, nests them…" |
| LPN detail by item, lot, expiration date, serial number, owner | Partial (balances with no view) | Meets | `view.lpn` (nodes with lines and cases + loose) |
| Container types with dimensions and tare | Partial (only packing cartons and pallet) | Meets | `carton.type_set` with cage, container, maximum height, rank, source |
| Move the tree with one scan, one movement per balance | Partial (`putaway.confirm_lpn` only for putaway tasks, no sub-LPN) | Meets | `lpn.move`; the test counts movements and the ledger |
| Create, unnest, split, merge, relabel, break down, empty | Partial (split, merge and relabel flat) | Meets | commands in 3.3; block tests |
| LPN history | Missing | Meets | `wms.lpn_event` + movements in `view.lpn` |
| X1–X3 nesting (itself, loop, pallet in a case) | Missing | Meets | "exceptions when nesting…" |
| X4 LPN in two locations | Partial (only at receiving) | Meets (on the spot and backstop in the database) | "an LPN doesn't end up in two locations…" |
| X5–X6 closed, shipped, voided | Missing | Meets | "closed, shipped and voided…" |
| X7–X9 mixing in an LPN | Missing | Meets (configurable) | "mixing…" |
| X10 moving with part reserved | Partial (only on merge) | Meets, names the orders | "doesn't move, break down or empty…" |
| X11–X12 duplicate label, used label, SSCC | Partial (duplicate on relabel) | Meets | "repeated label…", "with SSCC format…" |
| Hierarchy with TI, HI, stacking, this side up | Partial (factor, dimensions, weight) | Meets | `item.uom_set`; "TI×HI must match…" |
| Conversion by factor in adjustments, status and owner | Missing (counted cases as pieces) | Meets | "the adjustment by case barcode…" |
| Pallet pattern (TI×HI) calculated and trimmed | Missing | Meets | `view.pallet_pattern`; pattern tests |
| Inventory pallet building with validation | Missing | Meets | `lpn.build`; "builds a single-item pallet…" |
| Pallet close with height and weight | Missing | Meets | `lpn.close`, `pack.close`; X13–X15 |
| Limits per customer or carrier | Missing | Meets | `pallet.rule_set`; "cartons on a pallet…" |
| Mixed pallet by order or stop, mixing customers | Missing (same order only) | Meets | `pallet.mix_scope`; "mixing customers…" |
| Layers, stacking, heavy at the bottom on outbound pallets | Missing | Meets | `pack.nest`/`pack.open`; X16–X17 |
| Pallet plan for an order or stop | Missing | Meets | `view.pallet_plan`; "pallet plan…" |
| Cartonization with incompatibles, ships alone, packing order | Partial (volume and weight) | Meets | `pack.suggest`; "cartonization…" |
| Carton validation on close (weight, volume, mixing) | Partial (weight against expected) | Meets | "carton close…" |
| LPN label and GS1-128 SSCC | Missing | Meets | `view.lpn_label`, `lpn.print`; "with SSCC format…" |
| Real products and pallets with sources | Missing | Meets (18 products, 4 pallets, 1 rule) | `productos-reales.ts`, `pnpm seed:productos` |
| Containers screen | Missing | Meets | `/contenedores` |
| RF build, nest, move, close, break down | Partial (receive and put away pallet) | Meets | `ui.ts`; existing RF flow test |

---

## 9. Changes to shared files

- `core/inventory.ts` (`applyMovement`): 4 lines that call `assertLpnAccepts` when a movement puts goods into an LPN from outside it.
- `core/errors.ts`: the database code `WM409` (rules with their own message, such as "an LPN in two locations") is translated into a conflict with its message.
- `modules/inventory.ts`: `inventory.adjust` and `inventory.change_status` multiply by the factor of the scanned unit; `inventory-control.ts`: the same in `inventory.owner_change`, and the three LPN utilities.
- `modules/outbound.ts`: `pack.open` with a pallet goes through `placeOnPallet`; `pack.close` accepts `heightCm` and calls `checkContainerOnClose`.
- `modules/locations.ts`: `item.uom_set` with TI, HI, stacking and orientation; `view.item_packaging` shows them.
- `modules/security.ts`: `lpn.*` and `pallet.*` permissions for supervisors and the floor ones for operations (the migration adds them to existing organizations).
- `labels/code128.ts`, `labels/zpl.ts`: GS1-128.
- `test/inventario.test.ts`: one line. Relabeling with the code of an LPN that was merged (and therefore voided) now says "already used" instead of "already exists".

---

## 10. Pending (stated honestly) and open decisions

1. **Loading an outbound pallet onto the truck doesn't load its cartons.** `load.scan` (loading block) records only the scanned container; if the cartons are on a pallet, today they're scanned one by one. The natural thing is for scanning the pallet to load its cartons (and unloading it to unload them). I didn't change it because it belongs to the loading block and touches its "expected" count; it's a small change.
2. **Outbound pallets mixed per stop still hang off one order.** `wms.container.order_id` is required; a pallet per stop belongs to the order it was opened with and carries cartons from other orders of the same customer. The other orders' packing lists show their cartons with "on pallet X". A pallet with no order would require touching loads and shipping.
3. **Inventory LPNs and outbound cartons are two separate worlds.** When picking, the goods leave the LPN and go to the staging area without an LPN; packing records its cartons in `wms.container`. Picking a full pallet (LPN) straight to shipping without breaking it down is pending (the picking block already noted it as pending item 7).
4. **Inventory counts inside an LPN.** `count.submit` still counts only what isn't in an LPN (pending from the inventory block); counting "by LPN" (I scan the label and confirm the contents without opening it) is next.
5. **Placing cartons on the layer.** The layer calculation is by surface with a fill percentage, not an exact geometric arrangement (it doesn't draw where each carton goes or interlocked patterns). That's the honest approach for a proposal to the builder; a 3D optimizer would be another pass.
6. **Stacking on outbound pallets** uses the stacking of the case unit of the items the packing carton holds; a packing carton with a "do not stack" item inherits that restriction.
7. **Label**: a single LPN template (4×6 in). Per-customer templates (a pallet label with customer data, as retail requires) are left for the customization block.
8. **E2E**: I added `/contenedores` to `pantallas.spec.ts`, but didn't run Playwright on this machine.

**Decisions for the project owner.**
- Which pallet do we take as the "Mexican standard" in the demo? I propose 1200×1000 mm (MX-1200X1000-RACK) until there's a source that says otherwise; if you know of a Mexican standard or association that sets it, I'll cite it.
- Defaults: I chose to block when closing an out-of-limit pallet and when closing an overweight carton or one with incompatible mixes, and to only warn for "heavy at the bottom". Is that right for every industry?
- The catalog uses products from US brands because they're the ones that publish full logistics spec sheets (TI×HI, case weight and dimensions). If you have access to public Mexican logistics spec sheets (from supermarket chains or manufacturers), I'll swap them in.
