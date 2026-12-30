<!-- fuente: docs/procesos/nichos.md 9f09d1496dd1 -->
# Industries: how each type of warehouse operates and what almacen-abierto covers

[Español](../../procesos/nichos.md) · **English** · [简体中文](../../zh-CN/procesos/nichos.md) · [日本語](../../ja/procesos/nichos.md) · [Português](../../pt-BR/procesos/nichos.md) · [Deutsch](../../de/procesos/nichos.md)

This document extends the process research (locations, inbound, picking, loading, yard, labor, inventory, returns/VAS and scales) by looking at the warehouse by **type of operation**. The same WMS is configured very differently for a pharmacy than for a cold storage facility or a furniture store: the zones, the units of measure, the rotation, what's refused at the dock and what can never be mixed all change. Here, for each industry, is how its warehouse operates, its processes and exceptions, the regulations that apply, its storage rules, its metrics and what in almacen-abierto covers it today, with evidence.

This isn't legal advice: regulations are cited to understand what the operation requires and what the system has to be able to record. Each company confirms with its health, safety or legal lead what applies to it.

Coverage legend: **done** (there's a command or rule and a test), **partial** (it can be done with what's there, but with manual work or without the full control), **missing** (doesn't exist).

Base reviewed: branch `fase-9` (commit 28560e6) plus what this branch adds (`ola2-nichos`).

Test names are written in Spanish in the code; they are quoted here in English.

---

## 1. What all industries share

### 1.1 Real dimensions you work with

- **American pallet (GMA or "ISO")**: 48 x 40 in = 121.9 x 101.6 cm; dynamic load of 900 to 1,270 kg and static load of 1,100 to 2,100 kg (Mecalux). It's the most common in Mexico because of trade with the United States.
- **European pallet**: 120 x 80 cm (Mecalux). In Mexico, the 120 x 100 cm pallet also circulates among manufacturers and distributors (local pallet makers build it to order); confirm it with each client before configuring rack positions.
- The demo sets up the first two in the box and pallet catalog (`carton.type_set`, codes `TAR-GMA` and `TAR-EUR`). The **maximum load height** (150 cm) and **maximum weight** (900 kg) entered there are demo policy: each warehouse sets what its rack clearance allows and what its pallet can hold.
- **Units of measure**: almost every industry handles at least piece, case and pallet; some have more (rebar is sold by 12 m piece, by meter or by ton; fresh chicken by the kilo; water by the bottle and by the 6-pack). In almacen-abierto the hierarchy lives in `item.uom_set` / `item.create` (`uoms` with level, factor, dimensions and code per level) and quantities accept decimals for weight units.
- **Barcodes**: real products carry the manufacturer's GTIN. The demo does **not** use them as its own: it generates EAN-13 codes with GS1 prefix **29** (reserved for internal use) and a correct check digit (`codigoInterno` in `src/demo/nichos/productos.ts`).

### 1.2 Rotation and mixing rules

| Rule | Where it's used | How it's configured today |
|---|---|---|
| FIFO (first in, first out) | Spare parts, construction, groceries without a short shelf life | `outbound.allocation_strategy` = FIFO (per warehouse, class, item, owner) |
| FEFO (first expired, first out) | Pharmacy, food, cosmetics, beverages, agriculture | `outbound.allocation_strategy` = FEFO |
| Minimum shelf life for the customer | Food, pharmacy | `outbound.min_remaining_shelf_life_days` per class or customer |
| Minimum shelf life to receive | Pharmacy, food | `inbound.min_shelf_life_days` + `inbound.short_shelf_life_action` (reject, hold or approve) |
| One item per slot | Pharmacy (similar-looking presentations), apparel (sizes), small parts | location attribute `allowMixedItems: false` |
| One lot per position | Cold storage, high-volume pharmacy | `allowMixedLots: false` |
| One expiration date per position | Food | `allowMixedExpiry: false` |
| One owner per location | 3PL, shopping center | `allowMixedOwners: false` and `inventory.location_owner_codes` per zone |
| Temperature | Cold chain, pharmacy, cosmetics | `temperatureClass` on item and location + `location.enforce_temperature_class` |
| Controlled substances | Pharmacy, hospital | `controlled` on item and location |
| Hazardous materials | Chemicals, agriculture, spare parts, electronics | `hazardClass` + `hazmatApproved` + table `hazard.incompatibility_set` (same location or same zone) |
| Families that don't mix (wet with dry, food with chemicals) | Groceries, pet supplies, agriculture, mixed store | **missing** as a general rule: today only through putaway zones per class (`inbound.putaway_zone_codes`) and by hazard class. The "rules" block of this same wave is working on it |

### 1.3 How to read each profile

Each industry has: how it operates, particular processes, typical exceptions (what goes wrong on the floor), regulations, storage rules, metrics (KPIs), almacen-abierto coverage and which settings or rules it will make sense to configure once this wave's "lpn", "rules", "engine" and "admin" blocks are integrated.

---

## 2. Summary by industry

| Industry | What makes it different | Coverage today | `seed:nicho` scenario |
|---|---|---|---|
| Groceries and consumer goods | High case volume, mixed pallets, soft FEFO, keeping cleaning chemicals apart | partial | no (see store in `seed:escala`) |
| Refrigerated and frozen | Temperature at every step, refusal at the dock, FEFO, variable weight | high partial | **frio** |
| Beverages | Heavy, layers and mixed pallets, returnable containers | partial | no |
| Pharmacy and medical devices | Quarantine with health release, cold chain, controlled substances, lot recall | high partial | **farmacia** |
| Hospital | Par levels per floor, consignment, unit dose | partial | no |
| Chemicals and industrial | Segregation by class, safety data sheets, spills | partial | no |
| Auto spare parts | Many small SKUs, tires, batteries, cores, interchangeable parts | high partial | **refacciones** |
| Electronics and high value | Serial number per piece, cage, lithium batteries | partial | no |
| Apparel and footwear | Style-color-size matrix, seasons, high returns | high partial | **moda** |
| Each-pick e-commerce | Orders of 1-2 pieces, cutoff time, packing per piece | high partial | **moda** |
| Multi-client 3PL | Isolated owners, billing per event, rules per client | high partial | no (see shopping center in `seed:escala`) |
| Convenience store | Small backroom, floor replenishment, shrinkage | done (scale) | `seed:escala tienda` |
| Shopping center with tenants | Shared dock, isolated tenants, billing | done (scale) | `seed:escala plaza` |
| Furniture and bulky goods | One piece = several boxes, floor storage, two-person handling | the core is missing | no |
| Construction materials | Outdoor yard, weight, unusual units (ton, meter) | partial | no |
| Cosmetics | Lot and expiration date, flammable aerosols, samples | partial | no |
| Books and stationery | Consignment, returns to publishers, ISBN | partial | no |
| Agriculture (fertilizers, seeds and agrochemicals) | Oxidizers, isolated pesticides, seasons | partial | no |
| Pet supplies | Heavy sacks, pet food and veterinary medicine | partial | no |

---

## 3. Industry profiles

### 3.1 Groceries and consumer goods (distributor or chain distribution center)

**How it operates.** It receives full pallets from manufacturers (many with ASN and SSCC), stores them in selective or double-deep racks and picks for stores by case and, for small stores, by piece. The store's order comes in a wave per delivery route; a mixed pallet is built (heavy at the bottom, fragile on top) and loaded in reverse stop order.

**Particular processes.** Full-pallet receiving; cross-docking of promotions; case and layer picking; replenishment of picking slots; building mixed pallets per route; store returns (expired, damaged); reconciling allowances with the manufacturer.

**Typical exceptions.** A crushed or wet case on the pallet (the case is separated, the pallet isn't refused); the ASN has a different lot; cleaning products next to food; a badly built pallet that topples in the truck; the store returns expired product that the distribution center sold with little shelf life left.

**Regulations.** NOM-251-SSA1-2009 (Mexico's hygiene practices standard): store by type of product and labeled to apply FIFO (5.6.9), on pallets or shelving and not on the floor (5.4.3), detergents and toxic substances in a separate, marked-off area (5.4.2), pesticides in an isolated, restricted-access area (5.10.10).

**Storage rules.** Cleaning chemicals in their own zone; bulk food separated from packaged; heavy at the bottom; FEFO for perishables and FIFO for the rest; rack capacity by weight.

**KPIs.** Service level per line and per case (fill rate), inventory record accuracy (IRA), cases picked per hour, shrinkage from expiration, store returns.

**Coverage.**
- Pallet receiving with LPN: done (`receipt.receive_lpn`, test "blind receiving and full pallet (LPN)").
- Case or piece picking: done (`outbound.pick_by_uom`).
- FEFO / FIFO per class: done (`outbound.allocation_strategy`, test "allocates FEFO, picks by wave").
- Slot replenishment: done (`replenish.generate`, `seed:escala tienda`).
- Mixed pallet per route with a heavy-at-the-bottom rule: **partial** (there's `pack.nest` and loads with stops, but no sequencing rule by weight or fragility).
- Keeping chemicals apart from food: **partial** (putaway zones per class; there's no "incompatible families" rule outside hazard classes).
- Layer picking: **missing**.

**Once the other blocks are integrated.** With "rules": Food, Cleaning and Bulk families with segregation by zone. With "lpn": a mixed pallet with its contents per case (sub-LPN). With "engine": a custom rule "a case with less than N days of life doesn't go to store X".

### 3.2 Refrigerated and frozen food (cold chain)

**How it operates.** Refrigeration chambers (0 to 4 °C for dairy and meat) and freezers (-18 °C or below), sealed dock doors with dock shelters; each line is received with its temperature; it's put away quickly so the chain isn't broken; strict FEFO with minimum shelf life per customer; a lot of variable-weight product.

**Particular processes.** Temperature measurement at receiving; inspection of frozen goods (ice crystals = thawed); priority putaway; picking inside the chamber with staff rotation because of the cold; actual weight per case (chicken, cheese, meat); shrinkage from expiration; lot recall.

**Typical exceptions.** The truck arrives warm; frozen goods with signs of thawing; the forklift driver leaves a frozen product in refrigeration "because it was closer"; a lot with too little shelf life for the customer; a case with a weight outside tolerance; refrigeration equipment failure (all the inventory in a chamber is in doubt).

**Regulations.** NOM-251-SSA1-2009: refrigeration at 7 °C maximum (5.5.2) and freezing that keeps the product frozen (5.5.3); a visible thermometer or recorder (5.2.5); temperature log with date, time and equipment (6.6.1); rejection criteria on receipt: refrigerated goods above 4 °C and frozen goods with signs of thawing (5.6.7 and table 1); rejected goods are marked and separated (7.4.3).

**Storage rules.** Frozen goods never in refrigeration or the other way around; one lot per position so FEFO is exact; raw separated from cooked (5.5.5); nothing on the floor.

**KPIs.** Temperature excursions, dock-to-chamber time, shrinkage from expiration, accuracy by weight, compliance with minimum shelf life per customer.

**Coverage.**
- Required temperature on receiving, range per class and action (reject or hold): done (`inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action`; **frio** scenario, test "one day: temperature on receiving, warm frozen goods held and refused...").
- Temperature class on location and item, with a block: done (**frio** scenario, exception "VEGETALES is frozen and location F2-01-01-01 is refrigerated").
- Quality decision on held goods: done (`receipt.inspection_decide`).
- FEFO with minimum shelf life per family: done (the milk lot that expires in 3 days isn't allocated; the family requires 5).
- Variable weight: done (`catchWeight` + `actualWeightKg`, tests in `ubicaciones.test.ts`). In the demo, fresh chicken is handled by the kilo (quantities with decimals).
- Shrinkage from expiration with a reason: done (`inventory.adjust` category shrinkage).
- Continuous chamber temperature logging (sensors) and alerts: **missing**.
- Maximum time out of refrigeration between the dock and the chamber: **missing**.
- Reading GS1-128 (lot, expiration date and weight in the case barcode): **partial** (`parseGs1` on the RF scanner fills item, lot, expiration date, serial number, quantity and SSCC from one scan; weight, AI 310n, is still missing).
- Chamber failure: hold everything in a zone at once: **partial** (`inventory.hold_place` per location; not per zone in a single step).

**Once the other blocks are integrated.** "rules": Dairy, Meat and Frozen families with raw/cooked segregation. "engine": a rule "if the truck's temperature went above X for more than Y minutes, everything to quarantine". "admin": temperature report per receipt.

### 3.3 Beverages

**How it operates.** Heavy, high-turnover product (soft drinks, water, beer, juices); received by full pallet from the plant; picked by layer or by case; the route delivers to stores and picks up empty returnable containers.

**Particular processes.** Layer picking; mixed pallets; tracking returnable containers as an asset that goes out full and comes back empty; inspecting and sorting containers; FEFO by best-before date.

**Typical exceptions.** A pallet that collapses (broken glass); a container that comes back dirty or chipped; the customer returns fewer containers than they took; a short-dated lot the chain won't accept.

**Regulations.** NOM-251-SSA1-2009 for hygiene; alcoholic beverages with sales restrictions (that's a customer or store rule, not a warehouse one).

**Storage rules.** Glass isn't stacked like PET; maximum weight per position (a pallet of water weighs close to a ton); empty containers in their own zone (they aren't saleable inventory).

**KPIs.** Cases per hour, breakage, container recovery, delivery window compliance.

**Coverage.**
- FEFO, full pallet, loading by stops: done.
- Location capacity by weight: done (test "moving to a location full by weight is refused").
- Returnable containers as an asset per customer (loan and return with a balance per customer): **missing**. It can be approximated with an "empty container" item and returns, but without a balance per customer.
- Layer picking: **missing**.

### 3.4 Pharmacy and medical devices (distributor or chain distribution center)

**How it operates.** Everything goes into quarantine until the responsible person reviews the documents and certificate and releases it; separate areas for receiving, quarantine, approved, rejected, returns and controlled substances; a 2 to 8 °C cold chain for insulins and vaccines; strict FEFO; lot traceability down to the customer; lot recalls within hours.

**Particular processes.** Health release by someone else; receiving with temperature for the cold chain; safekeeping of controlled substances (narcotics and psychotropics) in a cage with restricted access; FEFO picking with minimum shelf life per customer; lot recall (because of a health alert, counterfeiting or theft); pharmacy returns with inspection; destruction with evidence.

**Typical exceptions.** Insulin that arrives out of range; a lot with a short shelf life; product from a lot under an alert; a controlled substance put away outside the cage; a count difference in controlled substances (it's investigated, not simply adjusted). A real case: Invima's alert 368-2024 (Colombia) about lot M24J477 of Electrolit, 12,000 pieces stolen: distributors must refrain from distributing it.

**Regulations.** Mexico's General Health Law, the Health Supplies Regulation, the FEUM (Mexican Pharmacopoeia) Supplement for establishments, NOM-059 and NOM-241 (cited by COFEPRIS's 2022 Health Directive for distributors, which also requires recording lot and expiration date on every transaction, keeping records for 3 years, a returns procedure, separating suspect product and traceability for recalls). COFEPRIS's inspection form for distribution warehouses checks restricted areas, quarantine, separate rejects and temperature control. Humulin N insulin is stored at 2 to 8 °C and isn't frozen (prescribing information).

**Storage rules.** Cold quarantine for cold goods and controlled quarantine for controlled goods (quarantine is also a storage location); one product per slot to avoid mix-ups between presentations; FEFO; rejects and returns separated.

**KPIs.** Accuracy by lot, quarantine release time, temperature excursions, response time to a recall, on-time in-full deliveries, shrinkage from expiration.

**Coverage.**
- Receiving into quarantine and release by someone else with a decision: done (`inbound.receive_to_quarantine`, `receipt.inspection_decide`; **farmacia** scenario: 11 of 11 lines to quarantine and released by the quality lead).
- Refusal at the dock for temperature and short shelf life, as a discrepancy: done (**farmacia** scenario).
- Controlled substances only in a controlled location: done (exception "FAR-RIVOTRIL-2-30 is a controlled item: it's only stored in controlled locations...").
- A lot on hold stops being allocated: done (`lot.hold`; the test checks that the held lot wasn't allocated to any order).
- FEFO with minimum shelf life: done.
- Destruction with evidence and approval: done (`disposal.create`).
- Controlled substances log (receipts, issues and stock per prescription or invoice) as a report: **partial** (the movements are there; the report in the required format is missing).
- Forward traceability of a lot (which customers it went to) in a single query: **missing**. Today it's rebuilt with `view.movements` and the orders.
- Validating the customer's prescription or license to sell controlled substances: **missing**.
- Chamber temperature monitoring: **missing**.

**Once the other blocks are integrated.** "rules": Medicines, Cold chain, Controlled, Devices families (in the demo they're already classes with a parent class). "admin": a "Responsible person" role with permission to release and hold; a controlled substances log report; a "health registration" field on the item. "engine": a rule "a controlled substance is only picked for customers with a current license".

### 3.5 Hospital

**How it operates.** A central warehouse and sub-warehouses on the floors; departments order by par level (target quantity per location); unit dose in the hospital pharmacy; implants and osteosynthesis material on consignment from the supplier (paid for when used).

**Particular processes.** Replenishment by par level or two-bin; picking for departments by cart; consignment with a consumption report to the supplier; controlled substances with a double signature; expiration of sterile material.

**Typical exceptions.** A department that hoards material (overstock); a shortage of something that's actually on another floor; expired material hidden in a drawer; a used implant that wasn't reported.

**Regulations.** The same as pharmacy for medicines and controlled substances; the hospital's internal rules for consignment.

**Useful public data.** A Canon BPO article on par levels reports poorly managed locations with up to 30% of products above six months of consumption (expiration risk) and 20 to 30% more effort to count, pick and deliver.

**KPIs.** Shortages per department, days of inventory, expired items, reconciled consignment consumption.

**Coverage.**
- Par level per location: done as min and max (`replenish.rule_set`, `location.slot_set`).
- Sub-warehouses as warehouses or zones with transfers: done (`inventory.transfer_*`).
- Consignment (owner = supplier, billed on consumption): **partial** (owner per inventory and `inventory.owner_change` with approval; the consumption report to the supplier is missing).
- Unit dose (breaking a box into pieces with their lot): **partial** (kits and breakdown, `kit.unbuild`).

### 3.6 Chemicals and industrial

**How it operates.** Drums, pails, jugs and IBCs; each substance with its safety data sheet; segregation by hazard class; areas with ventilation and spill containment; maximum quantities per area.

**Particular processes.** Receiving with a check of the label and safety data sheet; putaway according to the segregation table; picking by full container or decanted (transfer into another container); spill control.

**Typical exceptions.** A dented or leaking container; an illegible label; two incompatible classes in the same position; a quantity in an area that exceeds the maximum in the risk study.

**Regulations.** NOM-005-STPS-1998 (Mexico): specific zones for storing hazardous substances (9.6), identified (9.7) and closed (9.8) containers, maximum fill of 90% (9.2), spill containment (5.10), maximum quantities per area according to the risk study (8 c) and safety data sheets for everything stored (8 a). NOM-018-STPS-2015: hazard identification and communication with the Globally Harmonized System (GHS).

**Storage rules.** Segregation table by class (for example, oxidizers away from flammables, corrosives away from flammables); hazardous materials only in approved locations; no hazardous materials above eye level if it's a corrosive liquid (common practice).

**KPIs.** Incidents and spills, segregation compliance in audits, inventory against the maximum allowed.

**Coverage.**
- Hazard class, approved location and incompatibility table by location or zone: done (tests "incompatible hazardous materials together are refused..." and "hazardous materials only in approved locations").
- Seeing what already violates a newly declared incompatibility: done (`hazard.incompatibility_set` returns the current conflicts).
- Maximum quantity per zone or area (per class): **missing**.
- Safety data sheet linked to the item and to the receipt: **partial** (it can be stored as an attribute; it isn't required).
- Leaking container on receipt: done as damaged (`damagedQty`).

### 3.7 Auto spare parts

**How it operates.** Tens of thousands of SKUs, most of them small and slow-moving; tires on their own rack; batteries in a zone for corrosives; a counter and repair shops that order little and urgently; interchangeable part numbers; cores that come back for credit.

**Particular processes.** Putaway by size (bin, shelving, cantilever for exhaust pipes, tire rack); slotting by turnover (A items in the "golden zone" from waist to shoulder); service kits (brakes); interchangeable parts and substitutes; core returns to the manufacturer; counting A items every week, B every month and C every quarter (Cleverence).

**Typical exceptions.** It isn't in the slot (put away wrong); a part number superseded by another; a repair shop returns a part that didn't fit; a battery discharged from age; a tire that's several years past its manufacture date.

**Regulations.** Lead-acid batteries: hazardous waste at the end of their life (the core is returned to the manufacturer or to an authorized recycler). In transport, a "non-spillable" battery may be exempt if it passes the corresponding test: confirm it with the manufacturer's sheet.

**Storage rules.** Batteries low and on reinforced shelving suitable for corrosives; oils and aerosols in a cabinet; heavy items low; families together (brake pads, rotors and hardware in the same zone).

**KPIs.** First-attempt availability (counter fill rate), accuracy per slot, turnover, returns from repair shops.

**Coverage.**
- Hazardous materials only in an approved location: done (**refacciones** scenario, exception "REF-LTH-24F-710 is hazardous material (class 8) and location A-01-01-01 isn't marked as suitable").
- FIFO by manufacturing date (lot): done.
- Shortage when picking, slot count and partial shipment: done (`pick.short`, **refacciones** scenario).
- Cores: blind receiving, their own zone and return to the manufacturer: done (`rtv.create`/`rtv.pick`/`rtv.ship` in the scenario).
- Substitutes: done (`order.substitute_set`, `pick.substitute`).
- Service kits: done (`kit.*`).
- Slotting by turnover: **partial** (`view.slotting` suggests; it doesn't move anything on its own).
- Part number interchangeability (supersession: the old number turns into the new one): **missing** as a master data relationship; today only as a substitute.
- Vehicle compatibility (year, make, model): **missing** (it belongs to the sales system, not the WMS, but it gets requested).

### 3.8 Electronics and high value

**How it operates.** Serial number per piece (IMEI on phones), a high-value cage with restricted access, frequent counts, packing with a seal and weight check, lithium batteries.

**Particular processes.** Serial number capture on receiving, picking and packing; cage; box weight verification; returns with serial number validation; lithium-ion batteries inside the device (UN 3481, class 9).

**Typical exceptions.** A serial number that's repeated or didn't leave this warehouse (fraudulent return); a box that weighs less than expected; a damaged piece in the cage.

**Regulations.** Transport of lithium batteries: UN 3480 (on their own), 3481 (in or with the equipment), 3090 and 3091 (lithium metal), all class 9 (DSV).

**KPIs.** Accuracy by serial number, shrinkage (theft), time in the cage, returns with an invalid serial number.

**Coverage.**
- Serial number per piece, no duplicates on receiving: done (test "duplicate or missing serial number").
- Return with an unknown serial number: done (test "a serial number that didn't leave this warehouse is refused...").
- Box weight verification: done (`outbound.pack_weight_check`).
- Cage as a location with access restricted by person: **partial** (controlled location and locks; there's no per-location permission).
- Lithium class 9 in segregation: done as a hazard class.

### 3.9 Apparel and footwear

**How it operates.** One SKU per style, color and size (the matrix); seasons that come in and go out; folded and hanging garments; high returns (24.4% for online apparel according to NetSuite); labeling and price ticketing services.

**Particular processes.** Setting up the size run; seasonal receiving by master carton; putaway with one SKU per slot; piece picking; packing with a scan per piece; returns with inspection (new, opened, damaged); end-of-season clearance; labeling VAS.

**Typical exceptions.** The wrong size in the slot; the customer returns a different size or something worn; a master carton with a size run different from the one announced; an empty location when picking.

**Regulations.** Commercial labeling of textiles and footwear (done by the supplier; the warehouse checks that it's there).

**KPIs.** Accuracy by size, return processing time, percentage restocked, on-time orders.

**Coverage.**
- Size matrix as SKUs with attributes (style, color, size, season): done (**moda** scenario: 11 SKUs of style 415306).
- One SKU per slot, piece-by-piece packing, wrong scan refused: done (**moda** scenario).
- Empty location when picking with count and reallocation: done (`pick.location_empty`).
- Return with RMA and restock: done (**moda** scenario).
- Labeling VAS that blocks closing the box: done (test "blocks closing the box until the VAS is finished").
- Style as a parent entity (set up the size run in one go, see stock by style): **missing** (today the SKUs are generated one by one with attributes).
- Hanging garments (hanging location and hanging/folded conversion): **missing**.
- Clearance by season (flag and move everything from a season): **partial** (by attribute and manual movements).

### 3.10 Each-pick e-commerce

**How it operates.** Thousands of orders of one or two pieces a day with a cutoff time per parcel carrier; picking by batch of orders or by wave; packing with a suggested box; parcel carrier tracking label; returns.

**Particular processes.** Cutoff time; waves per parcel carrier; batch picking with a cart; packing with a box suggested by volume; printing the shipping label; returns.

**Typical exceptions.** An order canceled after picking; an invalid address; the suggested box isn't big enough; a product with no dimensions in the item master.

**KPIs.** Orders shipped before the cutoff, orders per hour, packing accuracy, box cost per order.

**Coverage.**
- Waves with templates and criteria (parcel carrier, cutoff time): done (`wave.template_set`).
- Box suggestion by volume and weight: done (`pack.suggest`).
- Cancellation with restock of what was picked: done (`order.cancel`).
- Tracking number on shipping: done (`shipment.ship` with `trackingNumber`).
- Generating the label with the parcel carrier (integration): **missing**.

### 3.11 Multi-client 3PL

**How it operates.** Several owners in one warehouse; each client with its own rules (FEFO or FIFO, minimum shelf life, VAS), its own catalog and its own billing (storage per pallet or position, inbound, outbound per order or line, VAS, monthly minimums).

**Particular processes.** Client setup; rules per owner; staff scoped per client; billing per event and per period; reports per client.

**Typical exceptions.** One client's inventory in another's location; a user who sees another client's goods; a charge that's repeated; a rate that changes mid-month.

**Public data.** Extensiv describes per-transaction models (per pallet, order, unit), fixed monthly, hybrid with a minimum (an example of 2,000 dollars that covers storage and the first 200 orders) and accessorial charges (kitting, returns, special packing).

**Coverage.**
- Owners, scope per owner and isolation: done (`seed:escala plaza`, test "a tenant's store manager neither sees nor approves another's requests").
- Settings per owner (strategy, minimum shelf life, default VAS): done (`owner` level in the configuration).
- Billing per event without repeats and per period: done (test "bills pallets and cases received, lines picked, VAS and kits, without repeats").
- Monthly minimum and tiered rates: **missing**.
- Client portal (so the client sees their own goods): **partial** (a user with owner scope and a read-only role).

### 3.12 Convenience store

Already researched and tested in `docs/procesos/escalas.md` (section 2.1) and in `pnpm seed:escala tienda`: backroom, sales floor with fixed facings, receiving from the distribution center with ASN and blind receiving from direct suppliers, floor replenishment, sales as an exit through the register, cycle counting, shrinkage from expiration and error correction. Coverage: **done** for an operation run by one or two people. Pending for this industry: integration with the point of sale and a suggested order to the distribution center (`view.forecast` exists but doesn't generate the order).

### 3.13 Shopping center with tenants

Researched in `docs/procesos/escalas.md` (section 2.2) and tested with `pnpm seed:escala plaza`: shared dock, each tenant as an owner with their store, staff scoped per tenant and billing for receiving and storage. Coverage: **done**. Pending: dock appointments per tenant within the center's hours (there are dock appointments; the hours rule per tenant is missing).

### 3.14 Furniture and bulky goods

**How it operates.** One sales unit arrives in several boxes (IKEA's 200 x 28 x 237 cm BILLY bookcase is 6 packages; the 147 x 147 cm KALLAX, 2 packages of 17.5 and 19.36 kg); it's stored on the floor or in long-span racks; it's handled by two people or with equipment; it's delivered by dedicated freight and sometimes assembled.

**Particular processes.** Receiving and putting away all the boxes of one piece; reserving and picking the complete set; checking that all of them go out; delivery by appointment; assembly as a service.

**Typical exceptions.** One box out of six arrives; one damaged box makes the piece unusable; the customer returns only one box; the piece doesn't fit through the customer's door.

**Public data.** UPS and FedEx accept packages up to 150 lb and 9 feet long; anything larger goes as consolidated freight (Flexport).

**KPIs.** Complete sets on shipping, damage, on-time deliveries, square meters per piece.

**Coverage.**
- Dimensions and weight per package as packaging levels: **partial** (the packaging hierarchy is about quantities, not about "different parts of one piece").
- Kits as a set of boxes: **partial** (a kit can have the boxes as components, but putaway and picking don't force them to go out together).
- Floor locations by square meter or by pallets: done (`capacityUom`, `maxVolumeM3`).
- A "multi-box piece" that's received, stored, picked and shipped as a complete set: **missing**. It's the core of this industry.

### 3.15 Construction materials

**How it operates.** 25 and 50 kg sacks (cement, mortar, gravel), rebar by the ton, boards, 19 L pails; a lot of outdoor yard space; sold in unusual units (ton, meter, m²); own fleet.

**Particular processes.** Unit conversion (3/8" rebar in 12 m lengths weighs 0.560 kg/m, 6.72 kg per piece and is sold by the ton at about 149 pieces, according to Home Depot Mexico); dispatch by truck scale; FIFO for cement (it hardens with moisture); a yard with bays.

**Typical exceptions.** A torn or wet sack; a weight difference on the scale; a ton that doesn't come out to the expected number of pieces (it varies); frozen waterproofing.

**KPIs.** Accuracy by weight, shrinkage from moisture, dispatches per hour.

**Coverage.**
- Units with a factor and quantities with decimals: done.
- Weight per location: done.
- Variable factor (a ton isn't always 149 pieces): **partial** (variable weight per unit yes, a variable factor between units no).
- Yard as warehouse locations: done (floor locations; the truck yard is another module).
- Dispatch by truck scale (gross weight and truck tare): **missing**.

### 3.16 Cosmetics

**How it operates.** Visible lot and expiration date; products similar to medicines but with their own regulations; flammable aerosols; samples and testers; a lot of VAS (gift kits, seasonal).

**Regulations.** NOM-141-SSA1/SCFI-2012 (cosmetics labeling), NOM-259-SSA1-2022 (good manufacturing practices for cosmetics). The Puebla state inspection guide for selling and distributing cosmetics requires physical separation between product families, the lot visible on the packaging and records of issues by lot and destination.

**Rules.** Aerosols (class 2.1) kept apart from oxidizers and heat; FEFO; testers outside saleable inventory.

**Coverage.** Lot, expiration date, FEFO, kits and VAS: done. Aerosols in segregation: done as a hazard class. Record of issues by lot and destination: **partial** (movements; the forward traceability query is missing, same as in pharmacy).

### 3.17 Books and stationery

**How it operates.** ISBN as the code; consignment sales to bookstores; high returns (an industry standard of 30% according to Publishers Weekly) that start about six months after publication and can continue for more than a year; damaged copies ("hurts") aren't resold.

**Coverage.** Barcode per item: done. Returns with inspection and disposition: done. Consignment at the customer (inventory that has already left but hasn't been sold): **missing** (the WMS knows what left, not what the customer sold). Back-to-school stationery: same as apparel.

### 3.18 Agriculture (fertilizers, seeds and agrochemicals)

**How it operates.** Very marked seasons; 25 to 50 kg sacks; oxidizing fertilizers (ammonium nitrate is class 5.1); pesticides in an isolated area; seeds with lot, germination and treatment.

**Regulations.** NOM-232-SSA1-2009 (containers, packaging and labeling of pesticides); the Puebla state health guide for establishments that sell pesticides and plant nutrients requires separate, identified areas, protective equipment, that the product stays in its original container and labels with health registration, expiration date and lot. NOM-251 requires pesticides in an isolated, restricted-access area (5.10.10).

**Rules.** Oxidizers away from flammables and combustibles; pesticides away from food and seed; FEFO for agrochemicals.

**Coverage.** Hazard classes, segregation, lot and expiration date: done. Seed with germination percentage and test date: **partial** (a lot attribute doesn't exist; only an item attribute). Empty agrochemical containers (triple rinse and collection): **missing**.

### 3.19 Pet supplies

**How it operates.** Heavy sacks of food (up to 20 kg or more), high turnover in subscription e-commerce, veterinary medicine with a prescription, accessories in many sizes.

**Rules.** Food kept apart from flea treatments and chemicals; veterinary medicine like a pharmacy (lot, expiration date, sometimes cold chain); heavy items low.

**Coverage.** Same as groceries and pharmacy. Recurring subscription orders: **missing** (that belongs to the sales system; the WMS only receives the order).

---

## 4. Real products by industry

Full catalog in `apps/server/src/demo/nichos/productos.ts`, with the source for each figure. Checked in December 2026. Rule: if the source doesn't publish a dimension or a weight, the cell is left empty and the note says so; no dimension was made up. Where the source gives the net content (400 g), it's used as the weight and noted as net. In two cases the figure was calculated from what's published, and the note explains it (the tire's diameter from its nominal size; a filter from inches to centimeters).

Honest status: spare parts, pharmacy, cold chain, apparel, construction, furniture and beverages have 10 or more products; **electronics has 6** (manufacturers' public spec sheets give the device's dimensions, not the box's; accessories and TVs are missing). Mexican online stores almost never publish box dimensions or pieces per case: in a real implementation that data is gathered on receiving (with a scale and a measuring device) and loaded with `item.uom_set`.

### 4.1 Auto spare parts (10)

| Demo SKU | Brand and product | Presentation | Weight kg | L x W x H cm | Lot / exp. / serial | Temp. / hazard / control | Source |
|---|---|---|---|---|---|---|---|
| REF-LTH-24F-710 | LTH: L-24F-710 AGM battery 12 V 70 Ah | Piece (BCI group 24F) | 16.77 | 27.8 x 17.4 x 21.9 | lot | class 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/24f-agm) |
| REF-LTH-47-660 | LTH: L-47(LN2)-660 AGM battery 12 V 60 Ah | Piece (group 47 / LN2) | 17.35 | 24.1 x 17.4 x 18.9 | lot | class 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/47-agm) |
| REF-LTH-24R-530 | LTH: L-24R-530 battery | Piece (BCI group 24R) | 17.373 | 27.8 x 17.4 x 22 | lot | class 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/baterias-lth/24r) |
| REF-NGK-BKR6E11 | NGK: BKR6E-11 spark plug | Piece | 0.046 |  |  |  | [partsouq.com](https://partsouq.com/es/shop/product/BKR6E11-ngk-spark-plug/12876439) |
| REF-NGK-IZFR6B | NGK: IZFR6B iridium spark plug | Piece | 0.049 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/IZFR6B-ngk-spark-plug/16588551) |
| REF-NGK-BPR6E02 | NGK: BPR6E/02 spark plug (stock number 6464) | As listed |  |  |  |  | [partsouq.com](https://partsouq.com/shop/product/6464-ngk-spark-plug-bpr6e-02/17892876) |
| REF-NIS-410602581R | Nissan (OEM): 410602581R front brake pads | Set | 1.255 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/410602581R-nissan-padlined-fr-brake/16180107) |
| REF-NIS-41060ZC025 | Nissan (OEM): 41060ZC025 disc brake pad kit | Set | 2.224 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/41060ZC025-nissan-pad-kit-disc-brake/18226571) |
| REF-FRAM-PH3593A | FRAM: Extra Guard PH3593A oil filter (20 x 1.5 mm thread) | Piece |  | 7.67 x 7.67 x 8.61 |  |  | [plumbersstock.com](https://www.plumbersstock.com/3rd_10887466_ph3593aframoilfilter.html) |
| REF-MICH-2055516-P4 | Michelin: Primacy 4 205/55 R16 91W tire | Piece |  | 63.2 x 63.2 x 20.5 |  |  | [muchoneumatico.com](https://www.muchoneumatico.com/neumaticos/58091-20555r16-91w-primacy-4.html) |

Notes (what the source doesn't give or how the figure was obtained):

- REF-LTH-24F-710: Weight with electrolyte. Class 8 (corrosive) for the demo's segregation; a "non-spillable" AGM battery may be exempt in transport if it passes the corresponding test: confirm it with the manufacturer's sheet. The lot is the manufacturing date (FIFO rotation so it isn't sold discharged).
- REF-LTH-24R-530: The source doesn't publish the Ah.
- REF-NGK-BKR6E11: The source doesn't give the packaging dimensions.
- REF-NGK-IZFR6B: No dimensions in the source.
- REF-NGK-BPR6E02: The listing says 2.083 kg, which doesn't match a single spark plug (probably a multipack). It isn't used until the packaging is confirmed.
- REF-FRAM-PH3593A: The source gives 3.02 in diameter by 3.39 in length; here in cm and as the box that encloses it. No weight in the source.
- REF-MICH-2055516-P4: The source gives a 205 mm width, 16" rim and load index 91 (615 kg). The overall diameter (632 mm) is calculated from the size: 406.4 mm rim + 2 x 112.75 mm sidewall (55% of 205). No weight in the source. The DOT code carries the week and year of manufacture: it's handled as the lot.

### 4.2 Pharmacy and medical devices (10)

| Demo SKU | Brand and product | Presentation | Weight kg | L x W x H cm | Lot / exp. / serial | Temp. / hazard / control | Source |
|---|---|---|---|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra: Paracetamol (acetaminophen) 500 mg | Box of 20 tablets |  |  | lot, exp. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/tempra-500mg-con-20-tabletas-paracetamol) |
| FAR-ASPIRINA-500-40 | Aspirina: Acetylsalicylic acid 500 mg | Box of 40 tablets |  |  | lot, exp. |  | [wecarepharma.mx](https://wecarepharma.mx/products/aspirina-500mg-con-40-tabletas-acido-acetilsalicilico) |
| FAR-AMOXIL-500-12 | Amoxil: Amoxicillin 500 mg (antibiotic) | Box of 12 capsules |  |  | lot, exp. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/amoxil-500mg-con-12-capsulas-amoxicilina) |
| FAR-OMEPRAZOL-20-14 | Avivia: Omeprazole 20 mg | Box of 14 capsules |  |  | lot, exp. |  | [wecarepharma.mx](https://wecarepharma.mx/products/omeprazol-20mg-con-14-avivia-capsulas) |
| FAR-METFORMINA-850-30 | Alpharma: Metformin 850 mg | Box of 30 tablets |  |  | lot, exp. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/metformina-850mg-con-30-alpharma-tabletas) |
| FAR-RIVOTRIL-2-30 | Rivotril (Roche): Clonazepam 2 mg | Box of 30 tablets |  |  | lot, exp. | controlled | [wecarepharma.mx](https://wecarepharma.mx/collections/vendors/products/rivotril-clonazepam-tabletas-2mg-con-30) |
| FAR-HUMULIN-N-10ML | Humulin N (Lilly): Isophane human insulin 100 IU/ml | 10 ml vial (1,000 IU), box of 1 |  |  | lot, exp. | Refrigerated | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen (Lilly): Isophane human insulin 100 IU/ml, 3 ml prefilled pen | Box of 5 pens |  |  | lot, exp. | Refrigerated | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-ELECTROLIT-MAR-625 | Electrolit (Pisa): Passion fruit oral electrolytes | 625 ml bottle |  |  | lot, exp. |  | [app.invima.gov.co](https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf) |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak: 3 ml syringe with 22G x 32 mm needle (medical device) | Pack of 5 |  |  | lot, exp. |  | [wecarepharma.mx](https://wecarepharma.mx/products/jeringa-plastipak-3ml-22gx32mm-con-5) |

Notes (what the source doesn't give or how the figure was obtained):

- FAR-TEMPRA-500-20: No dimensions or weight in the source.
- FAR-RIVOTRIL-2-30: The source says "subject to special health control" and sold by prescription only. It's stored in a controlled cage.
- FAR-HUMULIN-N-10ML: Store at 2 to 8 °C, don't freeze (the source). Cold chain from the dock.
- FAR-ELECTROLIT-MAR-625: Invima's alert 368-2024 (Colombia) reports the theft of 12,000 pieces of lot M24J477: the demo uses it as a lot hold.
- FAR-JER-PLASTIPAK-3ML: Sterile: lot and expiration date of the sterilization.

### 4.3 Refrigerated and frozen food (10)

| Demo SKU | Brand and product | Presentation | Weight kg | L x W x H cm | Lot / exp. / serial | Temp. / hazard / control | Source |
|---|---|---|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala: Fresh whole milk | 1 L carton |  |  | lot, exp. | Refrigerated | [chedraui.com.mx](https://www.chedraui.com.mx/leche-entera-lala-fresca-carton-1l-3012008/p) |
| FRI-YOPLAIT-NAT-1KG | Yoplait: Plain stirred yogurt | 1 kg | 1 |  | lot, exp. | Refrigerated | [chedraui.com.mx](https://www.chedraui.com.mx/Yoghurt-Yoplait-Batido-Natural-1Kg-3098934/p) |
| FRI-LALA-OAXACA-400 | Lala: Oaxaca cheese | 400 g | 0.4 |  | lot, exp. | Refrigerated | [soriana.com](https://www.soriana.com/queso-lala-oaxaca--400-g/1108679.html) |
| FRI-LALA-OAXACA-L-400 | Lala: Light Oaxaca cheese | 400 g | 0.4 |  | lot, exp. | Refrigerated | [soriana.com](https://www.soriana.com/queso-lala-oaxaca-light--400-g/1421544.html) |
| FRI-FUD-OAXACA | Fud: Oaxaca cheese | Not given in the source |  |  | lot, exp. | Refrigerated | [lacomer.com.mx](https://www.lacomer.com.mx/lacomer/?_ga=2.268532983.721467646.1681939181-350860328.1649281591#!/detarticulo/7501040083747/0/34/1///34) |
| FRI-LAHUERTA-COMB-500 | La Huerta: Frozen mixed vegetables | 500 g bag | 0.5 |  | lot, exp. | Frozen | [chedraui.com.mx](https://www.chedraui.com.mx/Combinado-de-Vegetales-La-Huerta-500g-3101048/p) |
| FRI-BACHOCO-NUGGETS-500 | Bachoco: Chicken breast nuggets | 500 g | 0.5 |  | lot, exp. | Frozen | [walmart.com.mx](https://www.walmart.com.mx/opiniones/productos/00750110154633) |
| FRI-BACHOCO-PECHUGA-KG | Bachoco: Fresh chicken breast | By the kilo |  |  | lot, exp. | Refrigerated | [soriana.com](https://www.soriana.com/pechuga-de-pollo-bachoco-kg/304869.html) |
| FRI-BACHOCO-FILETE-KG | Bachoco: Chicken breast fillet | By the kilo |  |  | lot, exp. | Refrigerated | [soriana.com](https://www.soriana.com/filete-de-pechuga-de-pollo-bachoco-kg/304871.html) |
| FRI-PECHUGA-CONG-KG | No brand in the source: Frozen boneless chicken breast | By the kilo |  |  | lot, exp. | Frozen | [chedraui.com.mx](https://www.chedraui.com.mx/pechuga-de-pollo-sin-hueso-congelado-por-kg-3109878/p) |

Notes (what the source doesn't give or how the figure was obtained):

- FRI-LALA-ENTERA-1L: The source doesn't give dimensions, gross weight or pieces per case.
- FRI-YOPLAIT-NAT-1KG: Net weight.
- FRI-FUD-OAXACA: The source only gives the name; the presentation is missing.
- FRI-BACHOCO-PECHUGA-KG: Sold by the kilo: the base unit is KG and the quantity has decimals.

### 4.4 Apparel and footwear (19)

| Demo SKU | Brand and product | Presentation | Weight kg | L x W x H cm | Lot / exp. / serial | Temp. / hazard / control | Source |
|---|---|---|---|---|---|---|---|
| MOD-FX-415306-CAF-25 | Flexi: Men's casual sneaker style 415306 brown size 25 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-25.5 | Flexi: Men's casual sneaker style 415306 brown size 25.5 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26 | Flexi: Men's casual sneaker style 415306 brown size 26 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26.5 | Flexi: Men's casual sneaker style 415306 brown size 26.5 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27 | Flexi: Men's casual sneaker style 415306 brown size 27 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27.5 | Flexi: Men's casual sneaker style 415306 brown size 27.5 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28 | Flexi: Men's casual sneaker style 415306 brown size 28 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28.5 | Flexi: Men's casual sneaker style 415306 brown size 28.5 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29 | Flexi: Men's casual sneaker style 415306 brown size 29 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29.5 | Flexi: Men's casual sneaker style 415306 brown size 29.5 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-30 | Flexi: Men's casual sneaker style 415306 brown size 30 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415307-CAF-27 | Flexi: Casual slip-on sneaker style 415307 brown size 27 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421929711-sneaker-casual-slip-on-flexi-para-hombre-estilo-415307-cafe) |
| MOD-FX-419801-NEG-27 | Flexi: Casual sneaker style 419801 black size 27 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421866023-sneaker-casual-flexi-para-hombre-estilo-419801-negro) |
| MOD-FX-421503-NEG-27 | Flexi: Leather smart-casual slip-on shoe style 421503 black size 27 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421954553-calzado-slip-on-semivestir-flexi-para-hombre-con-100%25-piel-estilo-421503-negro) |
| MOD-FX-419409-CAF-27 | Flexi: Casual leather ankle boot style 419409 brown size 27 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500277126142-botin-casual-de-piel-flexi-para-hombre-estilo-419409-cafe) |
| MOD-FX-420903-CAF-27 | Flexi: Chunky sneaker style 420903 brown size 27 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421979662-sneaker-chunky-casual-flexi-para-hombre-estilo-420903-cafe) |
| MOD-QUI-88701-NEG-27 | Quirelli: Casual office shoe style 88701 black size 27 | Pair in individual box |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7506212670121-zapato-casual-para-oficina-quirelli-con-plantilla-hexafoam--para-hombre---estilo-88701-negro) |
| MOD-LEV-501-0193-3232 | Levi's: 501 Original jeans 00501-0193 blue 32x32 | Folded piece |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |
| MOD-LEV-501-0193-3832 | Levi's: 501 Original jeans 00501-0193 blue 38x32 | Folded piece |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |

Notes (what the source doesn't give or how the figure was obtained):

- MOD-FX-415306-CAF-25: Sizes 25 to 30 including half sizes according to the source (Mexican sizes, in cm). No weight or box dimensions.
- MOD-FX-415307-CAF-27: Size 27 is an example within the brand's range; this style's size run wasn't verified.
- MOD-FX-419409-CAF-27: The season is an example (the source doesn't give it).
- MOD-LEV-501-0193-3232: The source shows 32x32 (model) and 38x32; it doesn't publish the full size run or the weight.

### 4.5 Construction materials (10)

| Demo SKU | Brand and product | Presentation | Weight kg | L x W x H cm | Lot / exp. / serial | Temp. / hazard / control | Source |
|---|---|---|---|---|---|---|---|
| CON-CEMEX-EXTRA-50 | Cemex: Extra gray cement CPC 30R RS | 50 kg sack | 50 |  | lot |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-de-50-kg-cpc-30r-rs-754373) |
| CON-CEMEX-EXTRA-25 | Cemex: Extra gray cement CPC 30R RS | 25 kg sack | 25 |  | lot |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-cemex-25-kg-cpc-30r-rs-457420) |
| CON-CEMEX-IMPERCEM-50 | Cemex: Impercem gray cement | 50 kg sack | 50 |  | lot |  | [pro.homedepot.com.mx](https://pro.homedepot.com.mx/pro/materiales-de-construccion/basicos-de-construccion/cemento/impercem-50kg-257693) |
| CON-CEMEX-MORTERO-50 | Cemex: High-bond masonry mortar | 50 kg sack | 50 |  | lot |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-de-albanileria-de-alta-adherencia-50-kg-981862) |
| CON-CEMEX-OPTIMO-25 | Cemex: Óptimo mortar | 25 kg sack | 25 |  | lot |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-optimo-cemex-25kg-534833) |
| CON-GRAVA-VOLC-50 | No brand in the source: Gray volcanic gravel | 50 kg sack | 50 |  |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/grava-volcanica-gris-50-kg-380620-380620) |
| CON-VARILLA-38-12M | No brand in the source: Straight deformed rebar R-42 3/8" (9.5 mm), 12 m | Sold by the ton (~149 pieces) | 6.72 | 1200 x 0.95 x 0.95 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/varilla-corrugada-recta-r-42-3-8-12-metros-1-tonelada-r42-177788) |
| CON-USG-DUROCK-1244 | USG Durock Forte: 12.7 mm cement board DKNG13244 | 1.22 x 2.44 m board | 38.99 | 244 x 122 x 1.27 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/tablero-de-cemento-usg-durock-forte-122-x-244-m-dkng13244-400783) |
| CON-FESTER-IMPERF4-19 | Fester: Imperfácil Total 4-year white waterproofing | 19 L pail |  |  | lot, exp. |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-impermeabilizante-imperfacil-total-4-anos-blanco-19-l-101110) |
| CON-FESTERBOND-19 | Fester: Festerbond (bonding agent) | 19 L pail |  |  | lot, exp. |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-festerbond-cubeta-19-lts-festerbond-458756) |

Notes (what the source doesn't give or how the figure was obtained):

- CON-CEMEX-EXTRA-50: No sack dimensions in the source. The lot (packing date) is used for FIFO rotation: cement hardens with moisture.
- CON-VARILLA-38-12M: Three units of measure for the same item: 12 m piece (6.72 kg), meter (0.560 kg) and ton (~149 pieces, it varies). Stored on a cantilever rack or on the floor with spacers.
- CON-USG-DUROCK-1244: The spec sheet also shows a 127 cm width, which doesn't match the title; the title's dimensions are used (1.22 x 2.44 m).
- CON-FESTER-IMPERF4-19: No pail weight or dimensions in the source. Protect from freezing.

### 4.6 Furniture and bulky goods (10)

| Demo SKU | Brand and product | Presentation | Weight kg | L x W x H cm | Lot / exp. / serial | Temp. / hazard / control | Source |
|---|---|---|---|---|---|---|---|
| MUE-IKEA-BILLY-59581515 | IKEA: BILLY bookcase 200 x 28 x 237 cm (595.815.15) | 6 packages |  | 200 x 28 x 237 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/billy-librero-s59581515/) |
| | ↳ package: 2 x BILLY bookcase 205.220.46 | | 39.95 | 207 x 30 x 13 | | | |
| | ↳ package: 1 x BILLY bookcase 505.220.40 | | 25.28 | 206 x 39 x 7 | | | |
| | ↳ package: 1 x BILLY height extension unit 405.252.75 | | 4.96 | 38 x 38 x 8 | | | |
| | ↳ package: 2 x BILLY height extension unit 805.252.78 | | 7.65 | 78 x 38 x 6 | | | |
| MUE-IKEA-KALLAX-30275861 | IKEA: KALLAX shelving unit white 147 x 39 x 146.5 cm (302.758.61) | 2 packages |  | 147 x 39 x 146.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/kallax-estante-blanco-30275861/) |
| | ↳ package: 1 x Package 1 | | 17.5 | 151 x 41 x 17 | | | |
| | ↳ package: 1 x Package 2 | | 19.36 | 144 x 40 x 11 | | | |
| MUE-IKEA-MALM-C2-80214549 | IKEA: MALM 2-drawer chest white (802.145.49) | Flat-pack furniture |  | 40 x 48 x 55 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C3-90473151 | IKEA: MALM 3-drawer chest white (904.731.51) | Flat-pack furniture |  | 80 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C4-30473154 | IKEA: MALM 4-drawer chest white (304.731.54) | Flat-pack furniture |  | 80 x 48 x 100 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C6-60360476 | IKEA: MALM 6-drawer chest white (603.604.76) | Flat-pack furniture |  | 80 x 48 x 123 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-D6-30360468 | IKEA: MALM 6-drawer double dresser white (303.604.68) | Flat-pack furniture |  | 160 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-TOC-10203610 | IKEA: MALM dressing table white (102.036.10) | Flat-pack furniture |  | 120 x 41 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-ESC-60214159 | IKEA: MALM desk white (602.141.59) | Flat-pack furniture |  | 140 x 65 x 72 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-CAJA-00252719 | IKEA: MALM bed storage box white (002.527.19) | Flat-pack furniture |  | 95 x 62 x 20.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |

Notes (what the source doesn't give or how the figure was obtained):

- MUE-IKEA-BILLY-59581515: Dimensions of the assembled furniture; the packages are what's stored and shipped together.
- MUE-IKEA-MALM-C2-80214549: Dimensions of the assembled furniture (width x depth x height). The guide doesn't publish packages or weights: they're captured on receiving.

### 4.7 Beverages (10)

| Demo SKU | Brand and product | Presentation | Weight kg | L x W x H cm | Lot / exp. / serial | Temp. / hazard / control | Source |
|---|---|---|---|---|---|---|---|
| BEB-COCA-600 | Coca-Cola: Coca-Cola soft drink | 600 ml bottle |  |  | lot, exp. |  | [walmart.com.mx](https://www.walmart.com.mx/ip/refresco-coca-cola-600-ml/00000007500761) |
| BEB-COCA-2500 | Coca-Cola: Original Coca-Cola soft drink | 2.5 L bottle |  |  | lot, exp. |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/refresco-coca-cola-original-2-5-l/00750105530524) |
| BEB-SPRITE-600 | Sprite: Lemon-lime soft drink | 600 ml bottle |  |  | lot, exp. |  | [chedraui.com.mx](https://www.chedraui.com.mx/refresco-sprite-lima-limon-600ml-3101721/p) |
| BEB-CIEL-1L-6 | Ciel: Purified still water | Pack of 6 1 L bottles |  |  | lot, exp. |  | [chedraui.com.mx](https://www.chedraui.com.mx/Agua-Natural-Purificada-Ciel-6-Botellas-de-1L-cu-3277687/p?ta=1736854543) |
| BEB-CIEL-600 | Ciel: Purified still water | 600 ml bottle |  |  | lot, exp. |  | [chedraui.com.mx](https://www.chedraui.com.mx/agua-natural-purificada-ciel-600ml-3041390/p) |
| BEB-TOPOCHICO-355-4 | Topo Chico: Mineral water (glass) | 4-pack of 355 ml |  |  | lot, exp. |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/agua-mineral-topo-chico-4-pack-de-355-ml-c-u/00002113602037) |
| BEB-CORONA-LATA-12 | Corona Extra: Lager beer | 12 cans of 355 ml |  |  | lot, exp. |  | [soriana.com](https://www.soriana.com/cerveza-corona-extra-12-pack-355-ml-lata/11060645.html) |
| BEB-CORONA-BOT-12 | Corona Extra: Lager beer, non-returnable | 12 bottles of 355 ml |  |  | lot, exp. |  | [walmart.com.mx](https://www.walmart.com.mx/ip/cerveza-clara-corona-extra-no-retornable-12-pack-botellas-355-ml-c-u/00750106410132) |
| BEB-ENVASE-PET-RET | Coca-Cola: Returnable PET bottle (empty) | Piece |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |
| BEB-ENVASE-VID-RET | Coca-Cola: Returnable glass bottle (empty) | Piece |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |

Notes (what the source doesn't give or how the figure was obtained):

- BEB-CIEL-1L-6: Piece = bottle, pack = 6: two units of measure.
- BEB-TOPOCHICO-355-4: Glass: fragile, isn't stacked like PET.
- BEB-CORONA-LATA-12: Alcoholic beverage: sales restricted by age and hours (customer rules, not warehouse rules).
- BEB-ENVASE-PET-RET: Reused 20 to 25 times according to the source. It's an asset that comes back: it's counted and reconciled with the customer.
- BEB-ENVASE-VID-RET: Reused 35 to 50 times according to the source.

### 4.8 Electronics and high value (6)

| Demo SKU | Brand and product | Presentation | Weight kg | L x W x H cm | Lot / exp. / serial | Temp. / hazard / control | Source |
|---|---|---|---|---|---|---|---|
| ELE-LEN-E14G6-INTEL | Lenovo: ThinkPad E14 Gen 6 (Intel) 21M7 | Boxed piece | 1.44 | 31.3 x 21.93 x 1.8 | serial | class 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_Intel/ThinkPad_E14_Gen_6_Intel_Spec.pdf) |
| ELE-LEN-E14G6-AMD | Lenovo: ThinkPad E14 Gen 6 (AMD) | Boxed piece | 1.44 | 31.3 x 21.93 x 1.8 | serial | class 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_AMD/ThinkPad_E14_Gen_6_AMD_Spec.pdf) |
| ELE-LEN-SLIM3-15IAN8 | Lenovo: IdeaPad Slim 3 15IAN8 | Boxed piece | 1.55 | 35.93 x 23.5 x 1.79 | serial | class 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/IdeaPad/IdeaPad_Slim_3_15IAN8/IdeaPad_Slim_3_15IAN8_Spec.pdf) |
| ELE-SAM-A16-128-NEG | Samsung: Galaxy A16 SM-A165M 128 GB black | Boxed piece | 0.2 | 16.44 x 7.79 x 0.79 | serial | class 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-VCL | Samsung: Galaxy A16 SM-A165M 128 GB light green | Boxed piece | 0.2 | 16.44 x 7.79 x 0.79 | serial | class 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-GRI | Samsung: Galaxy A16 SM-A165M 128 GB gray | Boxed piece | 0.2 | 16.44 x 7.79 x 0.79 | serial | class 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |

Notes (what the source doesn't give or how the figure was obtained):

- ELE-LEN-E14G6-INTEL: Dimensions and weight of the device, not the box (PSREF doesn't give those). A 47 or 57 Wh lithium-ion battery inside the device: UN 3481, class 9.
- ELE-LEN-SLIM3-15IAN8: 47 Wh battery.
- ELE-SAM-A16-128-NEG: Dimensions of the phone, not the box. The serial number is the IMEI.

---

## 5. Demo scenarios (`pnpm seed:nicho`)

```
pnpm seed:nicho farmacia | frio | moda | refacciones   # one industry in its own organization
pnpm seed:nicho todos                                  # all four in one organization
pnpm seed:nicho moda -- --completo                     # large size (200 orders in moda)
```

Each scenario sets up the warehouse (zones, locations with their attributes, families, the industry's settings, visual theme, partners), registers the catalog's real products and runs a day of operations with its exceptions, **using only commands** (the same thing people would do on the floor). When it finishes it prints how many times each step happened and the message the system stopped each exception with. Code in `apps/server/src/demo/nichos/`; tests in `apps/server/test/nichos.test.ts` (reduced size). With `--completo`, the four industries load in about 12 seconds on the development machine.

| Industry | Warehouse | Setup | Day of operations | Exceptions the system stops or resolves |
|---|---|---|---|---|
| farmacia | FAR | Ambient, cold and controlled quarantines; general storage with one product per slot; 2-8 °C cold chain; controlled substances cage; classes with a parent class; FEFO, minimum shelf life of 180 days to receive and 90 to pick | Lab ASN with lots, everything to quarantine, release by the responsible person, putaway, orders from two pharmacies, FEFO wave, packing, shipping, controlled substances count | Insulin at 11 °C refused at the dock; antibiotic with 60 days of life refused; clonazepam outside the cage blocked; lot under an alert (stolen) held and not allocated |
| frio | CFR | Refrigeration and freezer chambers (one lot per pallet), frozen quarantine and shrinkage locations; Dairy and Meat families (children of Refrigerated) and Frozen with their own range, action and minimum shelf life; a milk lot about to expire loaded by migration | Receiving with temperature per line, putaway, quality decision, orders with chicken by the kilo, FEFO wave, shipping, shrinkage, frozen goods count | Yogurt at 9 °C refused; nuggets at -12 °C held and ruled a loss; frozen goods to the refrigeration chamber blocked; milk with 3 days left isn't picked (5 required) and goes out as shrinkage |
| moda | MOD | Single-SKU picking slots in a serpentine and reserve; 19 SKUs (11 sizes of one style); mandatory piece-by-piece packing; shipping boxes from the catalog; opening inventory by migration | Seasonal arrival to reserve, online orders of 1-2 pieces, wave, packing by scanning each pair, shipping with tracking number, return with RMA and restock, size count | Empty location when picking (count and reallocation to reserve); a size that isn't on the order refused when packing |
| refacciones | REF | Small parts shelving (one SKU per slot), tire rack (8 per position), battery shelving suitable for class 8 with 300 kg per shelf; segregation table 8-3 and 8-2.1; FIFO by manufacturing date | Receiving from the wholesaler, putaway, orders from three repair shops, wave, partial shipment, cores received blind and returned to the manufacturer, high-value count | Battery to regular shelving blocked; brake pads that aren't in the slot (shortage, count and partial shipment) |

What the scenario does **not** make up: product dimensions and weights (they come from the catalog, with a source). What does belong to the demo, and the code says so: inner dimensions of the shipping boxes, maximum pallet height and weight, shelf capacity, customer and supplier names, quantities, lots and dates.

### 5.1 What the scenarios uncovered (and was fixed)

Running the four days revealed a real gap in directed putaway: the suggestion didn't take into account putaways that were already on the way. With single-item locations (pharmacy, apparel, spare parts, cold storage), two lines received one after the other got the same empty slot and the second one collided on confirmation ("Location A-01-01-01 doesn't allow mixing items"). It was fixed in `src/core/putaway.ts`: a slot that doesn't allow mixing and is waiting for one item's pallet is no longer suggested for another. Test: "putaway: a slot waiting for its pallet isn't suggested for another item" in `test/nichos.test.ts`.

---

## 6. Visual theme per industry (for the manuals)

The industry manuals come out with their warehouse's look: each scenario sets the theme with `setting.set` (`ui.theme` at the warehouse level), so the FAR screenshots come out green and the MOD ones plum without touching anything else. The presets were added to `apps/web/src/lib/themes.ts` and to the schema in `src/modules/ui.ts`, which validates WCAG AA contrast (4.5:1) of text on the background and on cards, buttons and the menu. The brands are fictional and generic; before using them outside the demo, they should be checked in the trademark registry (IMPI, Mexico's trademark office).

| Preset | Industry | Fictional brand | Primary / accent / menu | Background | Typeface | Suggested logo (description) |
|---|---|---|---|---|---|---|
| botica | Pharmacy | Botica Alameda | #0f5c4d / #c2410c / #0b3d34 | #f3f7f6 | humanist, radius 8 | A poplar leaf inside a mortar, a simple single-line drawing |
| glaciar | Cold chain | Cumbre Fría | #155e8a / #0e7490 / #0b2a40 | #eef5fa | geometric, radius 12 | A mountain peak with a snowflake on top |
| pasarela | Apparel and e-commerce | Paso Firme | #6d2851 / #d9485f / #3f1430 | #faf6f3 | geometric, radius 14 | A stylized shoe print forming a "P" |
| taller | Spare parts | El Pistón | #334155 / #ca8a04 / #1f2937 | #f1f2f4 | condensed, compact, radius 4 | A piston in profile with a crossed wrench |
| obra | Construction | La Cimbra | #7c2d12 / #ea580c / #292524 | #f5f3f0 | condensed, radius 2 | Three blocks stacked in steps |
| mercado | Groceries and stores | La Milpa | #3f6212 / #b45309 / #26330f | #f7f7ef | humanist, radius 10 | An ear of corn inside a basket |

The `obra` and `mercado` themes don't have a scenario yet: they're ready for the construction and groceries/store manuals (the store in `seed:escala` can use `mercado`).

---

## 7. What's missing per industry (all industries, prioritized)

Priority 1 is whatever prevents running the industry or leaves it without a mandatory control; 2, what's done by hand with risk; 3, improvements.

| Prio | What's missing | Industries | Why it matters |
|---|---|---|---|
| 1 | **Forward lot traceability** (which customers, orders and shipments a lot went to) in one query and exportable | pharmacy, hospital, food, cosmetics, beverages, agriculture | A recall is answered in hours; today it's rebuilt from movements and orders |
| 1 | **Multi-box piece** (a set that's received, stored, picked and shipped complete) | furniture, appliances, large spare parts | Without this, incomplete sets get shipped |
| 1 | **Families that don't mix** outside hazard classes (wet with dry, food with chemicals, raw with cooked) | groceries, cold chain, pet supplies, agriculture, mixed store | NOM-251 requires it; today it's only achieved by separating putaway zones ("rules" block) |
| 2 | **Weight inside the GS1-128 label** (AI 310n; lot, expiration date, serial number, quantity and SSCC are already read) | cold chain, food, 3PL | Without this, the actual weight of each variable-weight case is typed in |
| 2 | Controlled substances log (report in the required format) and customer validation to sell controlled substances | pharmacy, hospital | Special health control |
| 2 | Continuous chamber temperature logging and time out of refrigeration | cold chain, pharmacy | Today it's only measured on receiving |
| 2 | Returnable containers with a balance per customer | beverages, gas, drummed chemicals | It's money being lost |
| 2 | Maximum quantity per zone and per hazard class | chemicals, agriculture | NOM-005-STPS requires maximums per area |
| 2 | Style as the parent of the size matrix (set up a size run in one go, stock by style) and hanging garments | apparel | Setting up and looking up thousands of SKUs |
| 2 | Part number supersession (the old one becomes the new one) | spare parts | Today only as a per-order substitute |
| 2 | Dispatch by truck scale and a variable factor between units (ton to pieces) | construction, grains | It's sold by weight |
| 2 | Monthly minimum and tiered rates in billing | 3PL | Real contracts |
| 3 | Layer picking | beverages, groceries | Productivity |
| 3 | Per-location permission (high-value cage) | electronics, pharmacy | Today by zone and lock |
| 3 | Consignment at the customer (what the customer sold) | books, hospital | It belongs to the sales system; the WMS could receive the report |
| 3 | Lot attributes (germination, test results) | agriculture, chemicals | Today there are only item attributes |
| 3 | `seed:nicho` scenarios for construction, furniture, beverages, groceries, 3PL and chemicals | all | The products are already in the catalog; their day still needs to be set up |

---

## 8. Settings and rules for when this wave's other blocks are integrated

The scenarios only use what exists in the base branch. When integrating:

- **"rules" (families, groups and segregation).** Turn the demo's classes into families with segregation: pharmacy (Medicines > Cold chain, Controlled; Devices), cold chain (Refrigerated > Dairy, Meat; Frozen; segregate raw from cooked), spare parts (Small parts, Tires, Batteries, Cores; Batteries incompatible with Additives and Aerosols), apparel (Footwear, Clothing). Add Food / Cleaning / Pesticide segregation to groceries and pet supplies.
- **"lpn" (containers and packaging).** Receive by pallet with its LPN and a sub-LPN per case in cold chain and pharmacy; mixed pallet per route in groceries and beverages; in furniture, the boxes of one piece as sub-LPNs of the set. Check that its sample product catalog doesn't duplicate these (the ones here are per industry, with SKUs that start with the industry prefix).
- **"engine" (custom rules).** Sample rules per industry for the manuals: "a controlled substance is only picked for customers with a current license" (pharmacy); "if the truck arrived above 4 °C, the whole receipt goes to quarantine" (cold chain); "a one-piece order goes in an ECO-ZAP box" (apparel); "a battery manufactured more than 6 months ago isn't sold without recharging" (spare parts).
- **"admin" (reports, roles and fields).** A "Responsible person" role (release quarantine, hold and release lots); master data fields "health registration", "manufacturer part number", "style", "season", "UN"; lot traceability and controlled substances reports.

---

## 9. Gap matrix for this block (before and after this branch)

| Process or exception | Before | After | Evidence |
|---|---|---|---|
| Knowledge base per industry (19 industries) | missing | done | this document |
| Real products with a source (8 industries, 85 products) | missing (the demo used made-up products) | done | `src/demo/nichos/productos.ts`; test "every product cites its source..." |
| Pharmacy scenario with quarantine, cold chain, controlled substances and recall | partial (FAR demo with no exceptions) | done | `seed:nicho farmacia`; test "pharmacy > one day..." |
| Cold chain scenario with temperature, quality decision and minimum shelf life per family | partial | done | `seed:nicho frio`; test "cold chain > one day..." |
| Apparel/e-commerce scenario with size matrix, piece packing and RMA | partial | done | `seed:nicho moda`; test "apparel and e-commerce > one day..." |
| Spare parts scenario with hazardous materials, shortage and cores | partial | done | `seed:nicho refacciones`; test "spare parts > one day..." |
| Putaway: two lines don't collide in the same single-item slot | missing (it failed on confirmation) | done | `src/core/putaway.ts`; test "putaway: a slot waiting for its pallet..." |
| Real pallets in the box catalog (GMA and European) | missing | done | `catalogoTarimas` in `src/demo/nichos/comun.ts` |
| Visual theme per industry with a fictional brand | missing | done | presets botica, glaciar, pasarela, taller, obra, mercado; contrast test |
| Construction, furniture, beverages, groceries, 3PL, chemicals scenarios | missing | missing | see section 7 |

---

## 10. Pending (said honestly)

- Electronics has 6 products, not 10: manufacturers' spec sheets (Lenovo PSREF, Samsung) give the device's dimensions and not the box's, and no public source with packaging dimensions for accessories was found in the time available.
- Almost no grocery, pharmacy or apparel product has case dimensions or gross weight in Mexican public sources. Instead of making them up, they were left empty: the scenarios work because those locations don't limit by volume. For manual screenshots with full dimensions, furniture (IKEA publishes every package), batteries, construction and electronics work best.
- The regulations were summarized from official public sources and inspection guides; not every standard was reviewed in full text (for example NOM-059, NOM-241 and the FEUM Supplement aren't freely available in full). No statement is legal advice.
- The hospital, chemicals, books, agriculture, pet supplies and cosmetics profiles are based on fewer sources than the four industries with a scenario; they're marked that way in the coverage ("partial" where it wasn't tested).
- The scenarios run for one day. There's no multi-week scenario yet (seasons, expiration dates that arrive on their own, ABC counts by calendar).

## 11. Decisions for the project owner

1. Should real brands be kept in the demo products and the manuals (brand and presentation are public; the barcodes aren't the real ones)? Alternative: the same profile with a generic brand ("24F AGM battery 12 V 70 Ah").
2. Do the themes' fictional brands (Botica Alameda, Cumbre Fría, Paso Firme, El Pistón, La Cimbra, La Milpa) stay as they are? They're generic; they should be checked with IMPI before publishing.
3. Order for the next scenarios: proposal groceries/mixed store (uses `mercado`), furniture (once "multi-box piece" exists) and construction.
4. Priority of the gaps in section 7: proposal lot traceability first (it affects six industries), then multi-box piece. GS1-128 reading already exists; only weight is missing.

---

## 12. Public sources consulted

Only to understand the processes and take product data; the design and the texts are our own.

Regulations and official guides
1. NOM-251-SSA1-2009, hygiene practices for food processing (temperatures, FIFO, rejection on receipt, chemicals kept apart): https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. COFEPRIS, Health Directive for establishments that distribute and sell health supplies (2022): https://www.gob.mx/cms/uploads/attachment/file/856687/Alta_Directiva_Sanitaria_para_establecimientos_dedicados_a_distribucion_y_comercializacion_de_insumos_para_salud.pdf
3. COFEPRIS, inspection form for medicine distribution warehouses: https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf
4. NOM-005-STPS-1998, handling, transport and storage of hazardous chemical substances: https://www.gob.mx/cms/uploads/attachment/file/680152/NOM-005-STPS-1998.pdf
5. NOM-018-STPS-2015 (entry in the standards catalog): https://platiica.economia.gob.mx/normalizacion/nom-018-stps-2015/
6. Puebla State Health Department, guide for establishments that sell pesticides, plant nutrients and toxic substances: https://ss.puebla.gob.mx/images/areas/dpris/Guias/BSYP/002%20Establecimientos%20que%20Comercializan%20Plaguicidas%2C%20Nutrientes%20Vegetales%20y%20Sustancias%20T%C3%B3xicas.pdf
7. Puebla State Health Department, guide for establishments that sell and distribute cosmetics: https://ss.puebla.gob.mx/images/areas/dpris/Guias/Bienesyservicios/012%20Para%20Establecimientos%20de%20Venta%20y%20Distribuci%C3%B3n%20de%20Cosm%C3%A9ticos.pdf
8. Invima, health alert 368-2024, Electrolit passion fruit lot M24J477: https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf

Processes per industry
9. Mecalux, the American pallet (dimensions and capacity) and the European pallet: https://www.mecalux.com/blog/american-pallet
10. Infios, cold chain management in a WMS: https://www.infios.com/en/knowledge-center/glossary/wms-cold-chain-management
11. NetSuite, apparel warehousing (variant matrix, hanging and folded, 24.4% returns): https://www.netsuite.com/portal/resource/articles/inventory-management/apparel-warehousing.shtml
12. Cleverence, auto parts storage (bins, cantilever, cores, A/B/C counts): https://www.cleverence.com/articles/business-blogs/auto-parts-storage-3761/
13. Extensiv, 3PL billing (charge types and models): https://www.extensiv.com/blog/warehouse-billing-complete-guide-to-3pl-invoicing-and-cost-management
14. DSV, class 9 lithium batteries (UN 3480, 3481, 3090, 3091): https://www.dsv.com/en-gb/our-solutions/modes-of-transport/value-added-services/transporting-dangerous-goods/9-classes-of-dangerous-goods/class-9a-lithium-batteries
15. Flexport, challenges for furniture and home goods: https://www.flexport.com/blog/unique-fulfillment-challenges-for-home-goods-brands/
16. Swisslog, beverage warehouses: https://www.swisslog.com/en-us/blog/2025/10/smart-technologies-beverage-warehousing
17. Coca-Cola Mexico, the returnable bottle (reuse of PET and glass): https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella
18. Publishers Weekly, how book returns work: https://www.publishersweekly.com/pw/by-topic/authors/pw-select/article/71886-returns-101-what-new-authors-need-to-know.html
19. Canon BPO, par level management in hospitals: https://cbps.canon.com/blog/poor-par-level-management

Product data: each product's source is in its row in section 4 (manufacturers such as IKEA, Lenovo PSREF, Samsung and Flexi; distributor spec sheets; online stores such as Home Depot Mexico, Chedraui, Soriana, Walmart Mexico and WeCare Pharma; PLM prescribing information).
