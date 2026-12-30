<!-- fuente: docs/procesos/ubicaciones.md 9ae424c3f0fd -->
# Locations and items: research, gaps and status

[Español](../../procesos/ubicaciones.md) · **English** · [简体中文](../../zh-CN/procesos/ubicaciones.md) · [日本語](../../ja/procesos/ubicaciones.md) · [Português](../../pt-BR/procesos/ubicaciones.md) · [Deutsch](../../de/procesos/ubicaciones.md)

Block: configuration of locations (the physical "map" of the warehouse) and of the item master, plus the rules that decide what can go where. It's the foundation for every other process: if a location doesn't know how much it can hold, what temperature it's at or whether it's blocked, receiving, putaway, picking and counting work blind and the system only works on the happy path.

Branch: `bloque-ubicaciones`. Tests for the block: `apps/server/test/ubicaciones.test.ts` (26 tests). Rules centralized in `apps/server/src/core/location-rules.ts`, called from `applyMovement` (`core/inventory.ts`) and from the putaway suggester (`core/putaway.ts`).

---

## 1. Process catalog

### 1.1 Warehouse modeling (hierarchy)

**What it is.** Describing the building as a tree: warehouse > zone > aisle > rack or bay > level > position. The location code is the "address" printed on the label and scanned on the floor, and it must be readable without the system (A-12-03-02: aisle A, bay 12, level 3, position 2).

**Who.** The implementer or system administrator at go-live; the warehouse manager when a building is rearranged or racks are added.

**Variants you see on the floor.**
- Numbering with leading zeros (A-01-02) or without them; levels with a number or with a letter (A-01-C-02).
- Aisles with an even and an odd side (even on the left, odd on the right) so the route zigzags within the aisle.
- Serpentine route: one aisle is walked going in and the next coming back, so you don't return to the aisle end every time.
- A picking sequence different from the putaway sequence (for example, putaway from back to front and picking from front to back).
- Leaving gaps in the numbering (aisle 10, 20, 30) to grow without renumbering.
- Standalone locations that don't follow the pattern: dock doors, staging, quarantine, returns, virtual ones (in transit, shrinkage under investigation).

**What's configured.** The code mask and its padding, ranges per segment, route direction, starting sequence (to continue a building), usage (storage, picking, receiving, staging, shipping, returns, quarantine, virtual) and physical type.

**Exceptions.**
- The mask produces duplicate codes (a placeholder is missing): it's refused before anything is created.
- Generating over locations that already exist: they're skipped and the count is reported.
- A huge generation by mistake (one zero too many): a cap per operation and a preview with the total.
- Renumbering a building with inventory: a location with a balance isn't deleted and its code isn't changed; it's archived once empty and the new one is created (pending: a "rename" command that moves all its contents).

### 1.2 Location types and physical attributes

**What it is.** Each location has a physical form (single pallet, double-deep, case, shelving, floor or bulk, flow rack, staging, dock door, quarantine, returns, virtual) and usable dimensions (height, width, depth). Its capacities come from that: units, weight, volume and "how many pallets fit".

**Who.** Warehouse engineering or the implementer; supervisors when they fix a location that was set up wrong.

**Exceptions.**
- Moving to a location that's full by units, weight, volume or pallets.
- A partial pallet takes up a full pallet position (1.2 pallets use 2 spots).
- The item has no weight or dimensions in the master: the warehouse decides whether that's refused (strict) or doesn't count toward the limit.
- Lowering the capacity of a location that already holds more than the new value: it's allowed but with a warning, because the physical inventory doesn't disappear.

### 1.3 Content restrictions (mixing)

**What it is.** Rules about what can share the same location: different items, different lots, different expiration dates, different owners (3PL). It's what prevents, for example, a picker from taking the wrong lot, or two 3PL clients' goods from getting mixed up.

**Who.** The implementer, with the client; in a 3PL the contract requires it.

**Exceptions.**
- Mixing owners where it's not allowed.
- Mixing expiration dates of the same item where it's not allowed (the same date on another lot is fine).
- Mixing lots or items where it's not allowed.

### 1.4 Product-location compatibility

**What it is.** The product requires certain conditions from the location.
- **Temperature:** ambient, refrigerated, frozen. A refrigerated product in ambient spoils; an ambient product in a freezer can also get damaged.
- **Controlled substances:** controlled medicines (and high-value goods in general) only in a cage or vault with restricted access. Health regulations require identified, restricted-access and separate areas for quarantine, rejects and expired goods.
- **Hazardous materials:** each item has a hazard class; some classes can't be stored together (for example, oxidizers next to flammables, acids next to bases). For some pairs a separate location is enough; others must be in different zones. On top of that, many warehouses only allow hazardous materials in approved locations (cabinets, cages or storerooms with containment).

**Who.** The quality or health and safety lead defines the segregation table based on the safety data sheets and the applicable regulations; the implementer loads it.

**Exceptions.**
- Refrigerated or frozen in an ambient location (and the other way around).
- A controlled substance outside a controlled location.
- Incompatible hazardous materials in the same location or the same zone.
- A hazardous material in a location that isn't approved.
- Cold chain product passing through the receiving dock or staging: those are pass-through locations and aren't validated by temperature; the rule applies in storage, picking, quarantine and returns.
- A new incompatibility is declared when product is already stored together: the system shows where, so it can be separated.

### 1.5 Fixed slot (dedicated location)

**What it is.** A picking location assigned to an item, with a minimum and maximum. It's replenished from reserve when it drops below the minimum. It's typical in retail, pharmacy and high-turnover e-commerce.

**Who.** Warehouse engineering (slotting) and supervisors.

**Exceptions.**
- Putting another item in one item's slot: refused.
- Dedicating a location that still holds other items: refused until it's emptied.
- Two items competing for the same exclusive slot: refused.
- Removing a slot: it also stops being replenished (or the rule is kept if requested).

### 1.6 Location locks

**What it is.** Taking a location out of operation temporarily, with a reason: damaged (bent beam, broken floor), counting, maintenance, quality, safety. It can block inbound, outbound, both, or freeze it.

**Who.** Supervisors lock; supervisors or quality unlock with a note. Floor operations report but don't lock.

**Exceptions.**
- Moving into a location locked for inbound, or out of one locked for outbound.
- There are open tasks in that location when it's locked: it warns how many, because they'll fail when confirmed.
- A data entry error ended up in a location that was later locked: the correction (reversal) does go through, so a human error doesn't turn into a shortage.
- Location frozen for counting: nothing moves, not even status changes, but the count adjustment is recorded.
- Unlocking without an explanation: not allowed; the note stays in the audit log.
- Locking the same thing twice: no duplicate.

### 1.7 Item master

**What it is.** What the warehouse needs to know about the item to move it: base unit and packaging hierarchy (each, inner, case, pallet) with factors, dimensions and weight per level; barcodes per level; lot, serial number and expiration control; minimum shelf life on receiving and on picking; temperature class, hazard class, controlled; variable weight.

**Variable weight (catch weight).** It's handled in pieces but each piece weighs something different (hams, cheeses, cuts of meat). A nominal weight per piece and a tolerance are defined; the actual weight is captured on receiving and on picking, and anything outside the tolerance is refused (probably a data entry or scale error).

**Who.** Master data (purchasing or the 3PL's client); quality for shelf life and temperature.

**Exceptions.**
- Inconsistent packaging hierarchy: a pallet that isn't a multiple of the case, a case with fewer pieces than the inner, two units on the same level.
- A barcode repeated across items or across units.
- Scanning the case code: it must count as the pieces in the case.
- A lot that arrives with less shelf life than the agreed minimum: refused at receiving.
- Variable weight with no actual weight entered, or outside tolerance.
- A variable-weight item without a nominal weight: it can't be set up.

---

## 2. Public sources consulted

They were used only to understand the processes; the design and the texts are our own.

1. Microsoft Learn, "Warehouse configuration overview" (location profiles, types, stacking limits, zones): https://learn.microsoft.com/en-nz/dynamics365/supply-chain/warehousing/warehouse-configuration
2. Microsoft Learn, "Configure locations in a WMS-enabled warehouse" (segment-based formats, generation by ranges, stacking limits, fixed locations): https://learn.microsoft.com/en-in/dynamics365/supply-chain/warehousing/tasks/configure-locations-wms-enabled-warehouse
3. Microsoft Learn, "Catch weight processing" (nominal weight, minimum and maximum tolerance, capture on receiving, picking and counting): https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing
4. Cleverence, "Warehouse aisle numbering best practices" (aisle-bay-level-position code, even and odd, serpentine, zero padding, gaps to grow): https://www.cleverence.com/articles/for-business/warehouse-aisle-numbering-4827/
5. UC Berkeley EH&S, "Segregate incompatibles" (hazard classes and pairs that must be kept apart): https://ehs.berkeley.edu/node/1663
6. 21 CFR 1301.72 (Cornell LII), physical storage requirements for controlled substances (vault, cage, restricted access): https://www.law.cornell.edu/cfr/text/21/1301.72
7. COFEPRIS (Mexico's health regulator), inspection form for medicine distribution warehouses (restricted areas, quarantine, separate rejects, temperature control): https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf

---

## 3. Gap matrix

"Before" status against the base branch (commit 4703d90). "After" with the evidence. The tests are in `test/ubicaciones.test.ts` unless stated otherwise.

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Aisle/bay/level/position hierarchy stored per location | Missing (only the text code) | Done | columns `aisle, bay, level, position`; `view.location_tree`; test "preview with mask…" |
| Bulk generation by ranges | Partial (fixed pattern A-01-02-03, no attributes) | Done | `location.generate` with `rackStart`, `positionStart`, `sequenceStart` and common attributes |
| Configurable name mask (zeros, letters) | Missing | Done | `mask: '{aisle}{bay:3}-{level:L}'`; mask test |
| Preview before generating | Missing | Done | `view.location_generate_preview`; Locations screen → Generate |
| Mask that repeats codes or unknown placeholder | Missing | Done | test "refuses masks…" |
| Generating over existing ones | Done (skipped them) | Done, and reports the first and last | generation test (`skipped: 1`) |
| Serpentine picking sequence | Missing (always the same direction) | Done | `pickPath: 'serpentine'`; the test compares the order C001…D001 |
| Putaway sequence separate from the picking one | Missing | Done | `putaway_sequence`; `putaway.ts` sorts by it |
| Physical location type | Missing (`location_type` table with a name only) | Done | `kind` column (11 types) |
| Dimensions and capacity by volume | Missing | Done | `height_cm/width_cm/depth_cm/max_volume_m3`; test "full by volume" |
| Capacity by weight | Partial (`max_weight_kg` column not validated) | Done | test "full by weight" |
| Capacity by units | Done | Done (clearer message) | `capacity_units` rule |
| Capacity by unit of measure (max. 2 pallets) | Missing | Done | `capacity_uom/capacity_uom_qty`; test "maximum 2 pallets" |
| Item without weight/dimensions vs location with a limit | Missing | Done, adjustable | setting `location.capacity_requires_item_data`; test "no weight in the master" |
| Lowering capacity below what's stored | Missing | Done (warning) | `location.update` returns `warnings`; test |
| Mixing items / lots | Done | Done | rules `mixed_items`, `mixed_lots` |
| Mixing owners (3PL) | Missing | Done | `allow_mixed_owners`; test "mixing owners" |
| Mixing expiration dates | Missing | Done | `allow_mixed_expiry`; test "mixing expiration dates" |
| Product vs location temperature | Missing (`cold` zone had no effect) | Done, adjustable by level | tests "frozen in ambient" and "refrigerated in ambient"; setting `location.enforce_temperature_class` |
| Cold chain passes through the dock | n/a | Done (dock and staging don't validate temperature) | same test |
| Controlled substances only in a controlled location | Missing (`controlled` zone had no effect) | Done | test "controlled outside…" |
| Hazmat segregation by location | Missing | Done | `hazard.incompatibility_set`; test "incompatible hazardous materials" |
| Hazmat segregation by zone | Missing | Done | `separation: 'zone'`; same test |
| Warning about what's already together when declaring an incompatibility | Missing | Done | `currentConflicts`; same test |
| Hazardous materials only in approved locations | Missing | Done, adjustable | `hazmat_approved` + setting `location.hazmat_requires_approved_location`; test |
| Fixed slot with minimum and maximum | Partial (`fixed_location` attribute for suggesting, not exclusive) | Done | `location.slot_set`; test "fixed slot" |
| Fixed slot with another item | Missing | Done | same test |
| Slot integrates with replenishment | Partial (separate rule) | Done | `slot_set` with min/max creates `replenish_rule`; `slot_clear` archives it |
| Inbound / outbound / both lock with a reason | Missing | Done | `location.lock`; test "inbound and outbound lock" |
| Audited unlock with a note | Missing | Done | `location.unlock` (note required, audit log); same test |
| Permission: operations don't lock | Missing | Done | permissions `inventory.location_lock` / `inventory.location_unlock` (supervisors have them through `inventory.*`); same test |
| Warning about open tasks when locking | Missing | Done | `openTasks` in the result |
| Correcting a human error in a locked location | n/a | Done | test "a human error can be corrected…" |
| Frozen location | Missing | Done (only the count adjustment goes through) | test "frozen location" with `count.apply_variances` |
| Putaway respects capacity, temperature, locks and slots | Partial (units only) | Done | tests "the suggested putaway…" (weight, frozen, slot, lock) |
| Packaging hierarchy with factors, dimensions and weight | Partial (factor only) | Done | `item.uom_set`, `level/length/width/height/weight` in `item_uom`; test "packaging hierarchy" |
| Inconsistent packaging (not a multiple, smaller) | Missing | Done | same test |
| Barcodes per level | Partial (on creation) | Done | `item.barcode_add`; scanning the case moves 24 pieces |
| Duplicate barcode | Partial (database error) | Done (clear message) | same test |
| Lot / serial number / expiration date | Done | Done | no change |
| Minimum shelf life on picking | Done (`outbound.min_remaining_shelf_life_days`) | Done | no change |
| Minimum shelf life on receiving | Missing | Done, adjustable per item | setting `inbound.min_remaining_shelf_life_days`; test "minimum shelf life on receiving" |
| Variable weight: actual weight on receiving | Missing | Done | `actualWeightKg` in `receipt.receive_line`; test "captures the actual weight on receiving" |
| Variable weight: actual weight on picking | Missing | Done | `actualWeightKg` in `pick.confirm` and `pick.short`; test "on picking too…" |
| Variable weight outside tolerance | Missing | Done, adjustable tolerance | setting `item.catch_weight_tolerance_pct` |
| Variable weight not captured | Missing | Done (required or optional by level) | setting `item.catch_weight_capture` |
| RF asks for the actual weight | Missing | Done (optional step in Receive and Pick) | `ui.ts`; test "the RF screens…" |
| Location administration screen | Missing (only the generic Commands) | Done | `apps/web/src/pages/Ubicaciones.tsx`, route `/ubicaciones` |
| Bulk attribute editing | Missing | Done | `location.update_many` (by codes, zone or aisle) |

Test names are written in Spanish in the code; they are quoted here in English.

---

## 4. Design, in brief

- **One place for the rules.** `core/location-rules.ts` has `assertLocksAllow`, `destinationViolation`, `assertCatchWeight` and `assertInboundShelfLife`. `applyMovement` always calls them, so they apply to receiving, putaway, moving, picking, replenishing, counting, importing and correcting without those modules doing anything.
- **The same rules for suggesting.** `suggestPutaway` filters the cheap things in SQL (locks, temperature, controlled substances, other items' slots) and checks each candidate with `destinationViolation`, so it doesn't suggest what would later be refused.
- **Multi-level settings** (all with `defineSetting` in `location-rules.ts`): `location.enforce_temperature_class`, `location.hazmat_requires_approved_location`, `location.capacity_requires_item_data`, `item.catch_weight_tolerance_pct`, `item.catch_weight_capture`, `inbound.min_remaining_shelf_life_days`.
- **What each lock exempts.** Inbound, outbound or both lock: count adjustments and corrections (`correct`, `void`) go through. Frozen: only the count adjustment goes through. A status change in the same location isn't a physical inbound or outbound movement, but a frozen location refuses it.
- **Nothing is deleted.** Locks are released (`released_at`), slots and incompatibilities are archived. The three new tables have delete protection and RLS per organization.

---

## 5. Pending for another pass (honestly)

- **Balance in weight for variable weight.** Today the actual weight is stored on each movement (`actual_weight_kg`), but the balance is still only in pieces. Still missing: the accumulated weight per balance, adjusting weight differences in counts and the on-hand weight report.
- **Attributes per location type.** The `location_type` table is still just a name. The natural thing would be for the type to provide defaults (dimensions, capacity, pallets) and for locations to inherit them; today generation with common attributes and bulk editing are used instead.
- **Even and odd side within the aisle** and a zigzag route by side: not modeled; the serpentine is between aisles.
- **Renaming or restructuring a building with inventory** (changing codes while moving all the contents): doesn't exist; today it's archived once empty and the new one is created.
- **Capacity by physical LPN/pallet** (counting pallets by LPN instead of by packaging factor): the unit of measure factor is used.
- **Warnings when changing the item master** (for example, making it frozen when there's stock in ambient): `location.update` warns, `item.update` doesn't yet.
- **Default segregation matrix.** None is loaded: whoever operates the warehouse has to define it with the safety data sheets and the regulations that apply to them. A default one could be wrong and dangerous.
- **`inventory.adjust` doesn't multiply by the barcode factor** (if a case is scanned in an adjustment it counts 1 piece). It belongs to the inventory block; it was documented here because it was noticed while testing codes per level.
- **Demo and manuals.** The demo's five industries don't use temperature, controlled substances, slots or locks yet; and the administration manual doesn't describe the new screen.
- **Screen test on phone, tablet and desktop.** The `/ubicaciones` route was added to `apps/e2e/tests/pantallas.spec.ts`, but Playwright wasn't run in this environment.
