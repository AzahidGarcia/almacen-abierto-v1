<!-- fuente: docs/procesos/reglas-almacenaje.md d1c866644951 -->
# Storage rules: families, segregation, location subdivision, putaway and rotation

[Español](../../procesos/reglas-almacenaje.md) · **English** · [简体中文](../../zh-CN/procesos/reglas-almacenaje.md) · [日本語](../../ja/procesos/reglas-almacenaje.md) · [Português](../../pt-BR/procesos/reglas-almacenaje.md) · [Deutsch](../../de/procesos/reglas-almacenaje.md)

## At a glance

- **What it is:** research and status of the storage rules: merchandise families and groups, segregation, compartments, dimensions, putaway rules, rotation and safety limits per location.
- **The essentials:** rules are written about types of merchandise, not about items. They're applied on every movement from `apps/server/src/core/location-rules.ts`; the weight, dimension and height limits live in `apps/server/src/core/location-safety.ts`.
- **Go straight to:** [0. How a real warehouse thinks](#0-how-a-real-warehouse-thinks-the-model-that-was-implemented) · [1.2 Segregation](#12-segregation-by-type-of-merchandise-whats-kept-apart-from-what) · [1.9 Safety limits per location](#19-safety-limits-per-location-wave-8) · [3. Gap matrix](#3-gap-matrix)

A second-wave block. It extends `docs/procesos/ubicaciones.md` (which already covered the physical hierarchy, capacities, temperature, controlled substances, hazardous materials by UN class with an incompatibility table, mixing, slots and locks) with what was missing for the system to decide **what can be stored next to what**, **in which part of a location**, **how far apart**, **in what order things are put away** and **in what order they go out**.

Branch: `ola2-reglas`. Tests: `apps/server/test/reglas.test.ts` (33 tests). Migration: `110_reglas_almacenaje.sql`. Code: `src/core/storage-groups.ts` (new), `src/core/location-rules.ts`, `src/core/putaway.ts`, `src/core/putaway-rules.ts`, `src/modules/outbound-core.ts`, `src/modules/reglas.ts` (new). Screen: `apps/web/src/pages/Reglas.tsx`, route `/reglas`.

---

## 0. How a real warehouse thinks (the model that was implemented)

On the floor nobody says "this SKU doesn't go with that SKU". They say "wet goods don't go with dry goods", "bleach doesn't go above food", "raw goods always go at the bottom", "lithium batteries in their cage", "heavy items low and fast movers at waist height". In other words, rules are written about **types of merchandise**, not about items. That's why the model has three layers:

1. **Item classification.**
   - *Merchandise family* (department > family > subfamily): the way purchasing and sales see it. "Groceries > Grains > Rice".
   - *Class* (already existed): the way operations sees it, with its own hierarchy.
   - *Storage groups*: risk or handling tags ("Dry", "Wet", "Allergen: peanut", "Cleaning chemical", "Aerosol", "Lithium battery", "High value", "Raw", "Ready to eat"). An item can have several. It inherits them from its family and its class, and the item can **drop** an inherited one (tomatoes are in Groceries, which is "Dry", but tomatoes are "Wet").
2. **Rules between groups** (the compatibility matrix), with the **separation level** the real-world rule requires:
   - `location`: not in the same location (each compartment counts separately).
   - `adjacent`: not even in neighboring locations: the same rack column (above and below, because of drips), the neighboring bays on the same level and sibling compartments.
   - `aisle`: not in the same aisle.
   - `zone`: not in the same zone (room, chamber, building).
   - `below`: A always below B in the same column (raw below ready to eat; liquids below solids).
   - `none`: allowed. It lets a zone or warehouse **override** a general rule.
   The rule can belong to the organization, a warehouse or a zone; the most specific one wins.
3. **Restrictions of the place**: a zone, location or compartment "accepts only" certain groups (the dry side of the shelf: only "Dry") or "doesn't accept" others (food zone: doesn't accept "Chemical").

Everything is validated in `applyMovement`, so it applies the same way to receiving, putaway, moving, picking, replenishing, counting, returning or importing, and the putaway suggester uses the same functions so it doesn't suggest what would later be refused.

---

## 1. Process catalog

### 1.1 Item families and groups

**What it is.** Classifying the catalog so rules are written once per type and not per SKU. In a mixed retailer with 20,000 SKUs, nobody configures item by item.

**Who.** Master data (item setup), with quality / food safety or health and safety for the risk groups. The warehouse manager reviews the preferred zones.

**Variants.**
- A 3-level merchandise family (department > family > subfamily), the most common in retail and supermarkets.
- An operational class with a free-form hierarchy (already existed) for behaviors: FEFO, quarantine on receiving, temperature capture.
- Groups that come from the supplier's catalog (allergens declared on the label, UN class from the safety data sheet).
- Item-level exceptions: the product that doesn't follow its family.

**What's configured.** `item_family.create` (with level and parent), `item.family_assign`, `storage_group.create` (category and preferred zones), `storage_group.assign` with `mode: include | exclude` on an item, class or family. Any multi-level setting that applies per class also applies per family (level `item_family`), with this inheritance order: item → class → family → location → zone → owner → warehouse → organization.

**Exceptions.**
- A family with the wrong parent level (a subfamily hanging from a department): refused.
- A department with a parent, or a family without a department: refused.
- Archiving a family with subfamilies or items: refused, they have to be reassigned first.
- Assigning to an archived family: refused.
- An item that shouldn't inherit a group (tomatoes in Groceries): `mode: exclude`; removing the exclusion makes it inherit again.
- Archived group: it stops applying in inheritance, rules and restrictions, and the command warns how many rules and restrictions stop applying.

### 1.2 Segregation by type of merchandise (what's kept apart from what)

This table is the basis for configuring the matrix. The "level" column uses the system's levels. Where the source doesn't give a distance, that's stated; the suggested level is an implementation judgment call and must be validated by whoever runs the warehouse against their regulations and safety data sheets.

| Merchandise | Kept apart from | Suggested level | Why / source |
|---|---|---|---|
| Food (all) | Detergents, cleaning agents, chemicals, toxic substances | `zone` (a separate, marked-off place); at least `adjacent` | NOM-251-SSA1-2009 (Mexico's food hygiene standard), 5.4.2: store in a separate, marked-off place away from raw material and food areas. Logistics Cluster: "always store food separately from chemicals". |
| Food | Pesticides | `zone` + "pesticides only" zone restriction and restricted access | NOM-251, 5.10.10: an isolated area, container or cabinet with restricted access. |
| Food and medicines | Fuels | `zone` (outside the building, 10 m or more away) | Logistics Cluster: fuel outside the main building, at least 10 m away. |
| Food | Medicines and medical supplies | `zone` | Logistics Cluster: medical supplies kept apart from chemicals, food and hazardous materials. |
| Raw animal products | Ready to eat (cooked, washed fruits and vegetables) | `below` (raw always below) or `adjacent` | Food code (WAC 246-215-03306, based on the FDA Food Code): separate raw from ready-to-eat in storage; exception: processed, packaged frozen goods. |
| Beef, chicken, fish, pork among themselves | Among themselves | `location` | Same source: separate types of raw protein unless they're combined as ingredients. |
| Processed product | Unprocessed (even if they require the same temperature) | `location` | NOM-251, 5.5.5. |
| Dry (grains, flours, cookies) | Wet (fruits, vegetables, fresh cheeses, pastries) | `location` or compartments | Food safety practice: moisture and mold transfer to dry goods; NOM-251 5.4.4 requires air circulation and 5.4.1 conditions suited to the type of product. The project owner's example. |
| Liquid allergen (liquid egg, milk) | Products without that allergen | `below` (below everything) | GCCA, allergen bulletin: liquid allergens on the lowest rack level so they don't drip. |
| Allergen in non-sealed packaging (sacks, bulk) | Products without that allergen | `zone` or a designated location with a "that allergen only" restriction | GCCA: designated sites for allergens in non-sealed packaging (risk from air currents). |
| Allergen in sealed packaging | — | no rule or `location` | GCCA: the main risk is open packaging; keep a record of which is sealed. |
| Oxidizers (5.1) | Flammables (3, 2.1, 4.x) | `zone` or 5 m | Safe Work Australia: always incompatible; separate. |
| Acids | Bases (alkalis) | `location` 3 m apart; never share containment | Safe Work Australia: acids and bases are incompatible; general minimum distance of 3 m from the edge of the bund; don't share a bund or drain. |
| Hazardous liquids | Solids | `below` (liquids below) | Safe Work Australia: liquids aren't stored above solids. |
| Organic peroxides and self-reactive substances (5.2, 4.1) | Everything | "5.2 only" zone restriction (isolate) | Safe Work Australia: isolate in dedicated storage or a cabinet. |
| Compressed gases | Flammables and heat | `zone` (covered outdoor area, secured) | Safe Work Australia and Logistics Cluster: away from heat, secured or lying down. |
| Level 2 and 3 aerosols | The rest of the merchandise; flammable liquids | "aerosols only" zone restriction (cage) | Fire code (NYC FC ch. 28): segregated storage in aerosol-only areas, floor-to-ceiling steel mesh, high-hazard merchandise 8 feet (2.4 m) from the mesh, weight limits per area if not segregated. |
| High-capacity lithium batteries | The rest; damaged ones | "batteries only" zone restriction (separate block); damaged ones in an outdoor quarantine zone | IUMI (2026): separate blocks for high capacity, charge of 30% or less, damaged or returned batteries outside the building. FM Global publishes its own data sheet. |
| Medicine in quarantine, rejected, recalled, falsified, expired | Saleable stock | status + quarantine zone; "quarantine only" restriction | WHO TRS 1025 annex 7, 9.2, 10.5, 12.18, 12.26, 20.3: separate, restricted areas or an electronic system with equivalent security. COFEPRIS (Mexico's health regulator, in its inspection form) requires the same for distributors. |
| Narcotics and high risk (radioactive, flammable) | Everything | controlled location (already existed) + group | WHO TRS 1025, 12.28 and 12.31: a dedicated area with additional security measures. |
| Pharmaceutical cold chain | Ambient | temperature class (already existed) | WHO TRS 1025, appendix 1: controlled ambient 15–25 °C, refrigerated 5 ± 3 °C, frozen −20 ± 5 °C, ultra-frozen −70 ± 10 °C, dry ≤ 60% RH. |
| Electrostatic discharge sensitive electronics (ESDS) | Plastics and materials that build up charge; outside the protected area | "ESD only" zone restriction (protected area) | NASA-HDBK-8739.21, 8.1.1: handle only in protected areas; outside them, in shielding packaging inside a protective container; 30–70% RH in the area. |
| Textiles, paper, cardboard | Damp zones; chemicals with odors | `zone` or `adjacent` | Industry practice: they absorb moisture and odors. No regulation cited. |
| Food (for people) | Pet food, fodder, fertilizer | `adjacent` (pet food) / `zone` (fertilizer) | Fertilizer: Logistics Cluster (chemicals). Pet food: retail practice to avoid label mix-ups and pests; no regulation cited. |
| Strong-smelling products (detergents, scented soaps, insecticides, coffee, spices) | Products that absorb odors (flours, cookies, rice, textiles) | `adjacent` or `aisle` | NOM-251 5.4.2 for cleaning products; the rest: practice (odor transfer). |
| High value (phones, perfumes, liquor) | The rest | controlled location + "high value only" restriction (cage) | 21 CFR 1301.72 describes a cage/vault for controlled substances; it's used the same way for high value. |
| Heavy (≥ 23 kg per piece) | High levels | maximum height rule via a setting | Ergonomics (Cisco-Eagle): slow-moving heavy items at knee height or below. The 23 kg threshold is the most widely cited recommended load limit in ergonomics; it's adjustable. |
| Bulky | Pallet racks | preference for the floor | Cisco-Eagle: large, light, slow movers up high; bulky fast movers in the golden zone or on the floor. |
| Fragile | Heavy items on top | `below` (fragile never below heavy, configured as "heavy below fragile") | Stacking practice; Logistics Cluster limits stacking heights (cement, 15 bags). |
| Expired or infested product | Everything saleable | `hold`/`damaged` status (already existed) + zone | Logistics Cluster: immediate quarantine of infested food; expired goods kept apart until disposal. NOM-251 6.1.1: areas for rejects, returns and expired goods. |

### 1.3 By industry: how it's configured

| Industry | Typical groups | Typical rules | Rotation |
|---|---|---|---|
| Convenience store (backroom) | Dry, Wet, Refrigerated, Frozen, Chemical, High value (cigarettes, gift cards) | Chemical `adjacent` Food; Dry `location` Wet; cigarettes in a controlled location | FEFO for perishables, FIFO for the rest |
| Shopping center (dock shared by tenants) | By the tenant's line of business: Food, Chemical, Aerosol | Restrictions per dock zone; owner per store (already existed) | Per owner |
| Supermarket / mixed retail | 3-level families; Allergen: peanut, gluten, milk; Raw; Ready to eat; Strong odor | Raw `below` Ready to eat; Chemical `zone` Food; Strong odor `aisle` Absorbs odor | FEFO per customer with minimum life in % |
| Food distribution center | Dry, Wet, Raw, Ready to eat, Allergens (non-sealed), Pet food | Non-sealed allergen with a "that allergen only" zone; liquid allergen `below` everything | FEFO, FMFO for in-house production |
| Pharmacy / distributor | Quarantine, Rejected, Expired, Controlled, Cold chain, Falsified | "Quarantine only" restriction; controlled substances in a cage; expired goods in a separate zone | Mandatory FEFO; documented exception (out of rotation with a reason) |
| Auto spare parts | Heavy, Bulky, Lead-acid battery (8), Oils, Aerosols, Tires | Acid `location` Base; aerosols in a cage; tires on the floor | FIFO; by lot for batteries (charge date) |
| Hardware and construction | Cement (don't stack more than 15), Paints (3), Solvents, Fertilizer, Tools | Flammable `zone` Oxidizer; cement away from walls and damp areas | FIFO |
| E-commerce / 3PL | High value, Fragile, Lithium battery, Aerosol, Per owner | Lithium in a block; aerosols segregated; fragile never below heavy | Per customer (FIFO, FEFO or lot) |
| Electronics | ESD, Lithium, High value | "ESD only" restriction in a protected area | FIFO / by serial number |
| Apparel and footwear | Textile, Absorbs odor | Textile `adjacent` Chemical and Strong odor; dry zone | FIFO / season |
| Cosmetics and perfume | Flammable (perfumes), Aerosol, High value | Aerosol in a cage; perfumes in a controlled location | FEFO (PAO / expiration date) |
| Agriculture (seeds, fertilizers, pesticides) | Seed, Oxidizing fertilizer (5.1), Pesticide | Pesticide in an isolated zone; Oxidizer `zone` Flammable; seed `zone` Pesticide | FEFO (germination) |
| Beverages and liquor | Glass (fragile), High value, Flammable (high proof) | Fragile `below` (heavy below); liquor in a controlled location | FEFO for beer and dairy |
| Pet supplies | Pet food, Veterinary medicine | Pet food `adjacent` Human food; veterinary medicine like a pharmacy | FEFO |

### 1.4 Location subdivision (compartments)

**What it is.** A physical location is split into compartments that the system treats as locations: a shelf with a dry side and a wet side, a floor space with two pallet positions, a shelf with dividers, a cage with trays.

**Who.** Warehouse engineering or the warehouse manager; food safety when the split is because of risk.

**How it ended up.** `location.subdivide` creates child locations (`R-01-S`, `R-01-H`) that inherit zone, usage, aisle, bay, level, temperature, control flags, rack and height from the floor; each with its own dimensions and the groups it accepts or refuses. The parent location stops receiving inventory ("Location R-01 is split into compartments: store in R-01-H, R-01-S"). Occupancy counts per compartment. `location.merge_compartments` undoes the split.

**Exceptions.** Splitting with inventory (refused: the inventory must end up in a compartment); splitting a compartment (no nesting); splitting again (merge first); compartment dimensions that add up to more than the location; repeated suffixes; merging compartments with inventory; open tasks headed to the split location (it warns).

### 1.5 Warehouse dimensions

**What it is.** The physical model: building (length, width, clear height, usable area, floor load capacity), aisles (clear width, length, equipment that uses them, direction) and racks (type, height, face width, depth, levels, positions per level, load per level and per bay, height of each level), linked to the locations.

**Real examples.**
- Mexican 1.20 × 1.00 m pallet and American GMA 48 × 40 inch pallet (1.22 × 1.02 m). The industries block has the packaging details.
- Selective rack: a 96" beam for two pallets with a 40" face, or 108" for two of 48"; 3" to 6" clearance between pallets and 4" to 6" between the load and the beam (Interlake Mecalux selective rack guide). Kits of 108 × 42 × 96 inches are sold on the market (Uline): a 42" frame for a pallet 48" deep.
- Aisles: the real width comes from the equipment spec sheet (turning radius + load length + 200 mm clearance, Toyota). General rule: a one-way aisle at least 600 mm wider than the largest vehicle or load, two-way 900 mm, and 500 mm of clearance above the maximum lift height (Mecalux, Spanish standard NTP 852 and EN 15620). As a **warning** the system uses typical references per equipment type (counterbalance 3.5 m, reach truck 2.7 m, VNA 1.6 m, stacker 2.4 m, pallet jack 1.8 m, on foot 0.9 m); it doesn't block because the right figure is the one on the spec sheet.

**What's configured.** `warehouse.dimensions_set`, `aisle.set`, `rack.create` (generates the locations `pasillo-bahía-nivel-posición` with usable height, face width, depth, height from the floor and maximum weight per position; the floor level is set as type "floor"), `rack.archive`. Height from the floor can also be entered on any location (`floorHeightCm`).

**Exceptions.**
- Usable area larger than length × width: refused.
- A rack taller than the building's clear height: refused; and the clear height can't be lowered below an existing rack.
- Level heights out of order or touching the frame: refused.
- Load per level × levels greater than the bay load: warning (not all of them can be filled to the maximum).
- An aisle narrower than the equipment reference, or longer than the building: warning.
- A location that already exists with the code the rack would generate: it's linked to the rack (no duplicate); if it belongs to another rack, refused.
- **When moving**: the rack level can't hold it (sum of all its positions) or the bay can't hold it: refused, showing the weight it would end up with.
- Archiving a rack with inventory: refused.
- Manufacturer's load plate data and safety limits per location: section 1.9.

### 1.6 Putaway rules

**What it is.** Where to suggest putting what was received. It adds to what already existed (fixed location, consolidate, first empty, any, zones per item or class, ABC per zone, overflow, two steps).

**New rules (all adjustable per level).**
1. **Preferred zone per group**: the "Dry" group prefers the SECOS zone; "Chemical", the QUIM zone. It's a preference: if it doesn't fit, it looks elsewhere, always respecting the matrix.
2. **Ergonomics** (`inbound.putaway_ergonomics`):
   - Heavy items (piece ≥ `location.heavy_item_kg`, 23 kg by default) to the lowest available location.
   - Bulky items (piece ≥ `inbound.putaway_bulky_m3`, 0.5 m³) to floor locations.
   - Class A (`abc_class` attribute or by units picked in 90 days) to the **golden zone** (`inbound.putaway_golden_zone_cm`, 70–140 cm from the floor: from waist to shoulders, Cisco-Eagle).
3. **Heavy items never above X cm or level N** (`location.heavy_max_floor_height_cm`, `location.heavy_max_level`): a hard rule, not just a preference; a supervisor can authorize an exception with a reason (section 1.9).
4. **Consolidate with the same lot** (`consolidate_lot` strategy), different from consolidating with the same item.
5. **Don't mix expiration dates in picking locations** (`location.pick_forbid_mixed_expiry`): even if the location allows mixing, in picking the operator takes whatever is at hand and FEFO breaks.
6. **Partially filled first or empty first** (`inbound.putaway_fill_preference`).
7. The search by ABC zones (from the first wave) now checks **all** the destination rules; before, it only checked units and mixing, and could suggest a location that was later refused because of temperature or group.

**Exceptions.** No compatible location: overflow or a task with no destination (already existed). Split location: the parent is never suggested. Matrix violated by what's already there: the candidate is skipped.

### 1.7 Rotation

**What it is.** The order in which inventory goes out.
- **FIFO**: by the lot's receipt date (or the balance's, if there's no lot).
- **FEFO**: by expiration date; receipt date breaks ties.
- **LIFO**: the most recent receipt (useful for non-perishable bulk goods, or for vehicle loading according to the WHO).
- **FMFO** (new): by manufacturing date (in-house production, wines, seeds).
- **LOT** (new): by ascending lot code (lots with a Julian date).
- **Specific lot**: the order line asks for a lot (already existed).
- **Per customer** (new): `customer.rotation_set` sets the customer's strategy, minimum days of shelf life and **minimum percentage of remaining life** (a typical retail chain rule: receive with 2/3 or 3/4 of the life left). The minimum life that applies is the greater of the setting's and the customer's.

**Exception: out of rotation.** The European good distribution practice guidelines require exceptions to rotation to be documented (gmp-compliance.org). This is how it ended up:
- When picking, if a lot that breaks rotation is scanned, the system refuses it and says that a supervisor can authorize it.
- With `rotationOverrideReason` and the `pick.rotation_override` permission (supervisors have it; operations doesn't), it's accepted and recorded in the `wms.rotation_override` log (immutable) and in the audit log.
- Before picking, `allocation.force_lot` reallocates the line to another lot with a reason (for example, the customer accepts a shorter-dated lot for a promotion).
- These are **never** skipped: held lots, minimum shelf life, a lot requested by the customer.
- `view.rotation_overrides` lists who, when, which lot was due, which one was taken and why.

### 1.8 Custom rules (hooks for the user's rules engine)

Each decision point has a documented function so the user's rules engine can hook in with a single line:
- `registerDestinationRule(fn)` in `core/location-rules.ts`: runs at the end of `destinationViolation`; applies to every movement and to putaway.
- `registerPutawayRanker(fn)` in `core/putaway.ts`: reorders or filters candidates before validating them (it can't skip the rules).
- `registerAllocationOrder(fn)` in `modules/outbound-core.ts`: reorders or filters a line's candidate inventory after the rotation order (it can't invent balances).

---

### 1.9 Safety limits per location (wave 8)

**What it is.** What keeps something very heavy or very tall from ending up where it shouldn't on a high rack. The limits live in `core/location-safety.ts` and run on every movement and in the suggested putaway. Usage guide: standard administration manual, section 2.11; design: standard technical manual, section 6.5.

**How a real warehouse thinks.** The rack's load plate says how much each pair of beams and each frame can hold, and that load is always respected. The forklift has its own plate: the higher it goes, the less weight it can lift (residual capacity). What's lifted by hand has a weight limit and shouldn't end up above shoulder height. A pallet that's too tall becomes unstable even if it fits. And if the data doesn't exist, the supervisor wants to know before something happens.

**Limits.**

| Limit | Type | Setting or data | Factory default |
|---|---|---|---|
| The unit fits (piece, case or pallet including the pallet itself), rotating it on its base; laying it down only if allowed | physical limit | `location.fit_check`, `location.fit_clearance_cm`, `location.pallet_base_height_cm`, `item.this_side_up`, "this side up" on the case | on; 0 cm; 15 cm; no |
| Weight by equipment height (residual capacity) | physical limit | `location.max_unit_kg_by_height` (bands `upToCm` / `maxKg`) | empty |
| Load per pair of beams on each level and per frame | physical limit | `rack.set_load_data` (`levelLoadsKg`, `frameLoadKg`) | per the rack |
| Heavy items by height and by level | policy | `location.heavy_max_floor_height_cm`, `location.heavy_max_level` | 0 (no limit) |
| Maximum stacking height | policy | `location.max_load_height_cm` | 0 (no limit) |
| Missing data (weight, dimensions, plate, level) | policy | `location.safety_missing_data`: `ignore`, `warn`, `block` | `warn` |

**Exceptions.**
- A physical limit refused: a message with the location that does work and "this is a physical limit: there's no exception". There's no way to authorize it, neither by command nor by SQL (the table's `CHECK`).
- A policy limit refused: a message with the suggested location and how to request an exception. A supervisor authorizes it with `safety_exception.grant` (reason required, hours and number of uses); each use is recorded in the audit log and shown in `view.safety_exceptions`; it's withdrawn with `safety_exception.revoke`.
- The suggested putaway never uses exceptions and counts what's on the way (suggested putaways not yet confirmed), so it doesn't offer the same spot twice.
- Counts and corrections record what's already there: the limits only warn.
- "Why doesn't it fit here?": `view.location_safety` explains it without moving anything.

## 2. Public sources consulted

They were used only to understand the rules; the design and the texts are our own.

1. NOM-251-SSA1-2009, hygiene practices for food processing (storage separate from chemicals, FIFO, areas for rejects and expired goods): https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. WAC 246-215-03306, Washington State food code based on the FDA Food Code (separate raw from ready to eat, raw proteins from each other): https://lawfilesext.leg.wa.gov/Law/WACArchive/2024/htm/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-03306.htm
3. Global Cold Chain Alliance, bulletin on allergen handling in refrigerated warehouses (liquid allergens at the bottom, designated sites for non-sealed packaging): https://www.gcca.org/system/files/AllergenBulletin_Final_5_0.pdf
4. Safe Work Australia, "Managing risks of storing chemicals in the workplace" (classes, 3 m and 5 m separation, oxidizers vs flammables, acids vs bases, liquids not above solids, cylinders): https://www.safeworkaustralia.gov.au/system/files/documents/1902/managing-risks-of-storing-chemicals-in-the-workplace_0.pdf
5. FDNY, Fire Code chapter 28, aerosols (segregated storage, mesh, aisles, limits per area): https://www.nyc.gov/assets/fdny/downloads/pdf/about/Chapter-28.pdf
6. IUMI, recommendations for storing lithium-ion batteries (separate blocks, 30% charge, damaged ones outside the building): https://iumi.com/?p=20330
7. WHO, TRS 1025 annex 7, good storage and distribution practices for medical products (quarantine, rejected, recalled, falsified, FEFO, temperatures): https://www.gmp-compliance.org/files/guidemgr/TRS1025_Annex7.pdf
8. GMP-Compliance, "FIFO, FEFO, LIFO: What is the meaning?" (FEFO preferred, documented exceptions): https://gmp-compliance.org/gmp-news/fifo-fefo-lifo-what-is-the-meaning
9. Logistics Cluster, general storage guidelines (food separate from chemicals, fuel 10 m away, cement up to 15 bags, FEFO and FIFO): https://log.logcluster.org/en/general-storage-guidelines
10. NASA-HDBK-8739.21, electrostatic discharge control (handling only in protected areas, shielding packaging, 30–70% humidity): https://standards.nasa.gov/sites/default/files/standards/NASA/Baseline/0/nasa-hdbk-873921.pdf
11. Cisco-Eagle, storage ergonomics and the golden zone: https://www.cisco-eagle.com/blog/2021/04/15/warehouse-ergonomics
12. Interlake Mecalux, selective rack guide (96" and 108" beams, clearances): https://argo.webstaurantstore.com/documents/pdf/buying_guide/interlake_mecalux_-_selective_pallet_rack_guide.pdf
13. Uline, 108 × 42 × 96 inch rack kit (commercial dimensions): https://www.uline.com/product/detail/h-6187/pallet-racks/2-shelf-pallet-rack-starter-unit-108-x-42-x-96
14. Mecalux, aisle width and height for forklifts (600 / 900 mm over the vehicle, 500 mm over the lift height): https://www.mecalux.com/warehouse-manual/warehouse-design/forklift-aisle-width
15. Toyota Material Handling, aisle width guide (formulas per equipment type, 200 mm clearance): https://baltic.toyota-forklifts.eu/guides/aisle-width-guide/
16. NIOSH, revised lifting equation (23 kg load constant for manual lifting): the origin of the factory default for `location.heavy_item_kg`.
17. OSHA 29 CFR 1910.176(b): stacked materials must be stable and limited in height so they don't slide or collapse (maximum stacking height limit).
18. OSHA 29 CFR 1910.178: the forklift capacity plate, which isn't exceeded (weight by equipment height limit).
19. ANSI MH16.1 (RMI steel rack specification) and EN 15635 (use and maintenance of racks): a visible load plate with the load per level and per bay (`rack.set_load_data` data).

---

## 3. Gap matrix

"Before": base branch `fase-9` (commit 28560e6). "After": this branch, with the evidence. The tests are in `test/reglas.test.ts` unless stated otherwise.

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Family department > family > subfamily | Missing (class only) | Done | `item_family.create`; test "department > family > subfamily hierarchy" |
| Wrong parent level, department with a parent, family without a parent, repeated code | Missing | Done | same test |
| A setting configured on the family is inherited by its items | Missing | Done (`item_family` level in the multi-level configuration) | test "a family's setting is inherited..." |
| A setting that can't be configured per class can't be per family either | n/a | Done | same test |
| Archiving a family with children or items | n/a | Done (refused) | test "a family isn't archived..." |
| Multiple storage groups per item | Missing | Done | `storage_group.*`; test "the item's profile..." |
| Group inheritance by family and class, with exclusion on the item | Missing | Done | SQL function `wms.item_storage_groups`; tests "the profile..." and "removing the exclusion..." |
| Dry vs wet in the same location | Missing | Done | test "same location: dry and wet..." |
| Chemicals vs food in neighboring locations (column and neighboring bay) | Missing | Done | test "neighboring: chemicals..." |
| Separation by aisle and by zone | Partial (only hazardous materials by zone) | Done | test "aisle and zone..." |
| A zone or warehouse rule that overrides the general one | Missing | Done | same test (`none` in the QUIM zone) |
| Warning about what's already together when tightening a rule | Partial (hazardous materials only) | Done | `currentConflicts`; same test |
| Raw always below ready to eat | Missing | Done | test "always below..." |
| Restriction by zone (doesn't accept) and by location (accepts only) | Missing | Done | tests "restriction by zone..." and "splits a shelf..." |
| Inventory that currently violates the rules | Missing | Done | `view.storage_conflicts`; test "restriction by zone..." |
| Turning off the groups rule per level | n/a | Done | setting `location.enforce_storage_groups`; same test |
| The matrix doesn't apply at the dock or in staging | n/a | Done | test "same location..." (STG-01) |
| Permissions: operations doesn't change the matrix, groups or families | n/a | Done | test "permissions..." |
| Split a location into compartments with groups per side | Missing | Done | `location.subdivide`; test "splits a shelf..." |
| A split location doesn't receive inventory | n/a | Done | same test |
| Splitting with inventory, nesting, dimensions that don't fit, repeated suffix, splitting again, merging with inventory | n/a | Done | test "exceptions: with inventory..." |
| Building dimensions with validation | Missing | Done | `warehouse.dimensions_set`; test "building..." |
| Aisles with width and equipment, width warning | Missing | Done | `aisle.set`; test "aisle..." |
| Rack with levels, positions, load; generates locations with dimensions and height | Missing (generation by ranges without dimensions per level) | Done | `rack.create`; test "selective rack..." |
| A rack taller than the building; lowering the clear height below a rack | n/a | Done | same test |
| An existing location is linked to the rack | n/a | Done | same test |
| Load per level and per bay when moving | Missing | Done | rules `rack_level_load` / `rack_bay_load`; test "load per level and per bay" |
| Heavy items not above a certain height | Missing | Done, adjustable | test "heavy items not above..." |
| The physical unit fits in clear height, width and depth, rotating it (wave 8) | Partial (total volume only) | Done | rule `fit_dimensions`; `normas-seguridad.test.ts` › "the unit fits" |
| Heavy items by level as well as by cm; level height taken from the rack (wave 8) | Missing | Done, adjustable | rule `heavy_level`; `normas-seguridad.test.ts` › "heavy items low by level" |
| Maximum stacking height (wave 8) | Missing (only when building pallets) | Done, adjustable | rule `load_height`; `normas-seguridad.test.ts` › "maximum stacking height" |
| Weight by forklift height (wave 8) | Missing | Done, adjustable | rule `unit_weight_height`; same test |
| Rack load plate per level and per frame (wave 8) | Partial (one load per level and one per bay) | Done | `rack.set_load_data`; test "load per level from the plate and per frame" |
| Warning or block if data to check is missing (wave 8) | Missing (with no weight, it didn't count) | Done, adjustable | rule `safety_data_missing`; test "without plate data it warns..." |
| Supervisor exception with reason, uses and audit; never on physical limits (wave 8) | Missing | Done | `safety_exception.*`; test "only supervisors authorize..." |
| Putaway counts what's on the way (wave 8) | Missing (only item mixing) | Done | `inTransit`; test "counts what's already on the way..." |
| Occupancy by position and by volume (zone, aisle, rack) | Partial (per location) | Done | `view.warehouse_occupancy`; test "occupancy..." |
| Archiving a rack with inventory | n/a | Done | test "a rack isn't archived..." |
| Putaway by the group's preferred zone | Missing | Done | test "the group's preferred zone..." |
| Putaway respects the matrix | Missing | Done | same test |
| Heavy items low, bulky items on the floor, class A in the golden zone | Missing (ABC by zone only) | Done, adjustable | test "heavy items low..." |
| Partially filled first / empty first | Missing | Done | test "partially filled first..." |
| Consolidate with the same lot | Partial (same item) | Done | `consolidate_lot` strategy; test "consolidate with the same lot" |
| Never mix expiration dates in picking locations | Partial (per location) | Done, via a setting | test "never mix expiration dates..." |
| Search by ABC zones respects all the rules | Missing (only units and mixing) | Done | `putaway-rules.ts` uses `destinationViolation` |
| FIFO, FEFO, LIFO | Done | Done (receipt date breaks ties) | existing picking tests |
| FMFO and by lot code | Missing | Done | test "FEFO, FMFO and by lot code..." |
| Customer's own rotation | Missing | Done | `customer.rotation_set`; same test |
| Customer's minimum shelf life in days and in % | Missing (only a setting in days) | Done | test "customer's minimum shelf life as a percentage..." |
| Picking out of rotation with a reason and permission | Missing (it was always refused) | Done | `rotationOverrideReason` in `pick.confirm`; test "picking out of rotation..." |
| Allocating a lot out of rotation before picking | Missing | Done | `allocation.force_lot`; test "allocating a lot out of rotation..." |
| Held lots and shelf life aren't skipped when forcing a lot | n/a | Done | same test |
| Out-of-rotation log | Missing | Done | `wms.rotation_override`, `view.rotation_overrides` |
| Hooks for custom rules (destination, putaway, allocation) | Missing | Done | tests "hook points..." |
| Administration screen | Missing | Done | `apps/web/src/pages/Reglas.tsx`, route `/reglas` |
| Movement ledger matches balances | Done | Done | final test |

Test names are written in Spanish in the code; they are quoted here in English.

---

## 4. What's still pending (honestly)

- **Default matrix.** No rule or group is loaded out of the box, same as the hazardous materials table: it depends on each operation's regulations and safety data sheets. The industries block should seed the groups and rules from section 1.3 into the demo data.
- **Distances in meters.** The chemical sources ask for 3 m or 5 m. The system measures by relationship (same location, neighboring, aisle, zone), not by coordinates. For 3 m, `adjacent` or `aisle` is used depending on the layout; measuring real distances requires X/Y coordinates per location (they don't exist).
- **Neighbors by bay number.** Neighboring bays are detected when the bay code is numeric; with lettered bays, only the same column and sibling compartments count. The aisle across (back to back) isn't modeled either.
- **Performance at scale.** The zone and aisle rule computes the groups of every balance in the zone with a SQL function; in warehouses with tens of thousands of balances per zone, the groups per item should be materialized (a table or column maintained by a trigger).
- **Occupancy by volume** depends on locations having dimensions and on items (or their packaging) having them too; without dimensions, the location counts in positions but not in volume.
- **Aerosols and lithium by total weight of the area** (fire code limits per 50,000 ft²): not modeled; the zone restriction is used.
- **RF.** No new RF flow was added: picking out of rotation is entered in the same picking flow with the reason; the optional "out-of-rotation reason" step on the RF screen is missing.
- **Manual.** The screen and commands are described here; they still need to be added to the administration manual with screenshots from the four industries (coordinated by the manuals block).
- **Playwright.** The `/reglas` route was added to `apps/e2e/tests/pantallas.spec.ts`, but it wasn't run in this environment.
