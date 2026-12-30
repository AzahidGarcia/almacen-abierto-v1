<!-- fuente: docs/manuales/administracion/estandar.md 0e8f484189df -->
# Administration and configuration manual: standard product

[Español](../../../manuales/administracion/estandar.md) · **English** · [简体中文](../../../zh-CN/manuales/administracion/estandar.md) · [日本語](../../../ja/manuales/administracion/estandar.md) · [Português](../../../pt-BR/manuales/administracion/estandar.md) · [Deutsch](../../../de/manuales/administracion/estandar.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** how to get a warehouse ready, from installation to your own rules: warehouses and layout, items, users and permissions, approvals, multi-level settings, rules, fields, reports, appearance, integrations, 3PL billing, yard and security.
- **Who it's for:** whoever sets things up; no coding needed. Anything without a button is done in **Administration → Commands**.
- **Go straight to:** [1. First installation](#1-first-installation-and-organization) · [2. Warehouses and layout](#2-warehouses-and-their-layout) · [5. Users and permissions](#5-users-roles-and-permissions) · [7. Multi-level settings](#7-multi-level-settings) · [9. Custom rules](#9-custom-rules) · [19. Go-live checklist](#19-go-live-checklist)

This manual explains how to get a warehouse ready in almacen-abierto, from
installation to your own rules, with numbered steps and screenshots. This is the
**standard** version: it uses the general demo (`pnpm db:seed`, Graphite theme). The
same screens look and are configured differently in each type of warehouse; for
that there are four industry manuals that build on this one:

| Manual | Example warehouse | Theme | What it teaches |
|---|---|---|---|
| **Standard** (this one) | General demo: spare parts, food, 3PL, mixed store and pharma | Graphite | Every administration screen and command |
| [Pharma](farmacia.md) | Pharmaceutical distribution center "Botica Alameda" (`FAR`) | Drugstore | Quarantine with health release, cold chain, controlled substances, FEFO with minimum shelf life |
| [Cold chain](frio.md) | Cold storage "Cumbre Fría" (`CFR`) | Glacier | Two chambers, temperature per line, raw below ready-to-eat, minimum shelf life per family |
| [Fashion and e-commerce](moda.md) | E-commerce center "Paso Firme" (`MOD`) | Runway | Size matrix, one SKU per slot, piece-by-piece packing, returns |
| [Spare parts](refacciones.md) | Distributor "El Pistón" (`REF`) | Workshop | Class 8 hazmat, tires, FIFO by manufacturing date, cores |

The industry brands are fictional. The products in the examples are
real, and their source is in `docs/procesos/nichos.md` and
`docs/procesos/contenedores.md`.

**How to read this manual.**
- A *screen* is what you see in the menu (for example **Administration →
  Locations**). A *command* is the exact name of the action (`location.generate`).
  Everything a screen does is a command, so anything without a button is
  done in **Administration → Commands**, which builds the command's form and
  has the **Dry run** button (runs everything without saving anything).
- Values written in JSON (settings, rules) appear as-is in the
  examples: you can copy them.
- The full list of commands and queries, with their permission, is in
  [`docs/MAPA.md`](../../../MAPA.md).
- The screenshots live in the repository's `capturas` branch
  (`<variante>/<tamaño>/<pantalla>.png`) and can be viewed on GitHub; to view them
  offline, run `pnpm capturas:bajar` ([docs/README.md](../../README.md#where-the-screenshots-are)).
  This manual uses the `estandar` variant; the industry ones use their own.
- Each process comes with its **flowchart**: the normal path and, with labeled
  arrows, the main exceptions.

---

## Contents

1. [First installation and organization](#1-first-installation-and-organization)
2. [Warehouses and their layout](#2-warehouses-and-their-layout)
3. [Items](#3-items)
4. [Owners and partners](#4-owners-and-partners)
5. [Users, roles and permissions](#5-users-roles-and-permissions)
6. [Approvals and four-eyes](#6-approvals-and-four-eyes)
7. [Multi-level settings](#7-multi-level-settings)
8. [Storage rules](#8-storage-rules)
9. [Custom rules](#9-custom-rules)
10. [Custom fields](#10-custom-fields)
11. [Report builder](#11-report-builder)
12. [Appearance, themes and RF screens](#12-appearance-themes-and-rf-screens)
13. [Integrations, migration and external devices](#13-integrations-and-migration)
14. [3PL billing](#14-3pl-billing)
15. [Yard and dock doors](#15-yard-and-dock-doors)
16. [Labor](#16-labor)
17. [Security, auditing and backups](#17-security-auditing-and-backups)
18. [How to ask an AI to set up your warehouse](#18-how-to-ask-an-ai-to-set-up-your-warehouse)
19. [Go-live checklist](#19-go-live-checklist)

---

## 1. First installation and organization

![Sign-in screen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true)

### 1.1 Install with Docker

```mermaid
flowchart TD
  A(["Copy .env.example to .env"]) --> B["Change every password"]
  B --> C["docker compose up -d"]
  C --> D{"Did the database and the app start?"}
  D -->|no| D1["Check variables and logs:<br/>technical manual, 16"]
  D1 --> C
  D -->|yes| E["create-org: organization and<br/>first administrator"]
  E --> F["Sign in with that user"]
  F --> G["Turn on second factor: 5.4"]
  G --> H{"Do the diagnostics say the app<br/>can't delete?"}
  H -->|no| H1["Connect the app as wms_app,<br/>not as the schema owner"]
  H1 --> H
  H -->|yes| I(["Ready to configure: 1.3"])
```

1. Copy the variables file and change **every** password:
   ```bash
   cp .env.example .env
   ```
2. Start the database and the app:
   ```bash
   docker compose up -d
   ```
3. Create your organization and its first administrator:
   ```bash
   docker compose exec -it app node dist/cli/create-org.js --org MIEMPRESA --name "Mi empresa" --admin admin
   ```
   The command asks for the administrator's password in the terminal (it doesn't stay in
   the history). Without Docker, the equivalent is `pnpm org:create`.
4. Sign in with that user. The `admin` role requires a second factor: the app takes you
   to **Profile** to turn it on with an authenticator app before letting you
   continue (see [5.4](#54-second-factor-mfa)).

The database runs with two users: the schema owner (migrations only) and `wms_app`,
which the app runs as and which **can't delete or truncate tables**. In the cloud,
any managed Postgres 16 works: `MIGRATION_DATABASE_URL` with the owner
and `DATABASE_URL` with the user without DELETE (`docker/postgres-init/01-app-role.sh`).
The hardening guide is in [`docs/seguridad.md`](../../seguridad.md).

### 1.2 Try it with data before configuring your own

```mermaid
flowchart LR
  A(["Test database"]) --> B["pnpm db:seed:<br/>five-warehouse demo"]
  B --> C["pnpm simulate:<br/>days with human errors"]
  A --> D["pnpm seed:nicho:<br/>one warehouse per industry"]
  C --> E(["Try flows and rules<br/>before loading your own"])
  D --> E
```

| Command | What it loads |
|---|---|
| `pnpm db:seed` | DEMO organization with five warehouses (spare parts, food with expiration dates, 3PL e-commerce, mixed store and pharma), users per role and inventory. It's the `estandar` variant of the screenshots. |
| `pnpm simulate -- --rounds 5` | Runs days of operation with human errors on the demo. |
| `pnpm seed:productos` | 18 products and 4 real pallets, with the source of each data point. |
| `pnpm seed:nicho farmacia \| frio \| moda \| refacciones \| todos` | One warehouse per industry with its rules, its theme and a day of operation with exceptions. It's what the industry manuals use. |

### 1.3 Recommended configuration order

```mermaid
flowchart TD
  A(["Warehouse and building"]) --> B["Zones, aisles, racks<br/>and locations"]
  B --> C["Owners and partners"]
  C --> D["Classes, families and groups"]
  D --> E["Items, packaging<br/>and barcodes"]
  E --> F["Storage rules and settings"]
  F --> G["Users, roles and scope"]
  G --> H["Opening inventory:<br/>migration with approval"]
  H --> I(["Custom rules, fields,<br/>reports and appearance"])
  B -.->|zone missing| X["Rejected: each step<br/>uses the previous one"]
```

The order matters because each step uses what came before (a location needs its
zone; an item, its class):

1. Warehouse and building → zones → aisles and racks → locations.
2. Owners and partners (suppliers, customers, carriers).
3. Storage classes, families and groups.
4. Items with packaging and barcodes.
5. Storage rules and settings.
6. Users, roles and scope.
7. Opening inventory (by migration, with approval).
8. Custom rules, fields, reports and appearance.

It's the same order the **Migration** screen follows if you load everything from a
file (section [13](#13-integrations-and-migration)).

---

## 2. Warehouses and their layout

![Locations: hierarchy](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

A warehouse is modeled from largest to smallest: **warehouse → building → zone →
aisle → rack (bay) → level → position**, and if needed, a position is
split into **compartments**. Each location knows its use (storage,
picking, dock door...), its physical type, its dimensions and capacities, and what it accepts.

### 2.1 Create the warehouse and measure the building

```mermaid
flowchart LR
  A(["warehouse.create:<br/>code, name, time zone"]) --> B["Measure the building"]
  B --> C["Zones: 2.2"]
  C --> D["Aisles: 2.3"]
  D --> E["Racks: 2.4"]
  E --> F(["Locations: 2.5"])
```

1. **Commands → `warehouse.create`**: code, name and time zone
   (`America/Mexico_City` by default). The time zone matters: time-based rules
   and labor shifts use it.
2. **Administration → Storage rules → Dimensions and occupancy tab →
   Building**: length, width, clear height, usable area and floor load capacity
   (`warehouse.dimensions_set`).

The system rejects a usable area larger than length × width and won't let you lower
the clear height below a rack that's already been created.

### 2.2 Zones

**Commands → `zone.create`** with `kind`:

| kind | What it's for |
|---|---|
| `storage` | Storage (reserve) |
| `pick` | Picking |
| `bulk` | Floor or bulk |
| `dock` | Dock doors |
| `staging` | Staging and shipping |
| `returns` | Returns |
| `quarantine` | Quarantine |
| `cold` | Cold rooms |
| `controlled` | Cage or restricted area |

Every warehouse needs at least a receiving dock, staging, shipping and
returns. Example from the industry demo (each scenario creates it):

```json
{ "warehouseCode": "FAR", "code": "AND", "name": "Andenes", "kind": "dock" }
```

### 2.3 Aisles

**Storage rules → Dimensions and occupancy → Aisles** (`aisle.set`):
clear width, length, the largest equipment that travels it and whether it's one-way.

Equipment: `manual`, `pallet_jack` (pallet jack), `walkie_stacker` (walkie stacker),
`counterbalance` (counterbalance forklift), `reach_truck` (reach truck),
`order_picker`, `vna_turret` (very narrow aisle), `other`.

The system **warns** (doesn't block) if the aisle is narrower than the
typical reference for the equipment (counterbalance 3.5 m, reach truck 2.7 m, VNA 1.6 m,
stacker 2.4 m, pallet jack 1.8 m, on foot 0.9 m): the equipment's spec sheet
is what counts. General design rule: a one-way aisle at least 600 mm wider
than the largest vehicle or load (Mecalux, NTP 852).

### 2.4 Racks

```mermaid
flowchart LR
  A(["Rack with levels,<br/>heights and loads"]) --> B{"Does it fit in the building and are<br/>the levels in order?"}
  B -->|no| C["Rejected with the reason"]
  B -->|yes| D(["Rack created"])
  D -.->|when moving inventory| E["Anything over the level's<br/>or bay's load is rejected"]
```

**Storage rules → Dimensions and occupancy → Racks** (`rack.create`):

1. Zone, aisle and bay code.
2. Type: `selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`,
   `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block`.
3. Height, width and depth in cm; levels; positions per level; kg per level and
   per bay; height of each level (optional) and clearance (15 cm by default).
   Also from the manufacturer's load plate: kg for each level (`levelLoadsKg`), kg
   per frame, brand and serial number (you can enter them later with
   `rack.set_load_data`, section 2.11).
4. With "generate locations" turned on, it creates `pasillo-bahía-nivel-posición`
   with usable height, dimensions, height from the floor and maximum weight; the
   floor level is set as type `floor`.

Real example: selective rack with 108" beams for two pallets 48" wide
and 42"-deep frames (the 108 × 42 × 96 in kit Uline sells),
with 3" to 6" of clearance between pallets (Interlake Mecalux guide).

A rack taller than the building or with levels out of order is rejected; when moving
inventory, anything that would exceed the level's, bay's or
frame's load is rejected, showing the weight it would end up with. A rack without load plate data generates a warning on
every movement until the data is entered. The other safety standards (that it
fits, heavy items at the bottom, stacking, equipment) are in section 2.11.

### 2.5 Locations by ranges (mask and serpentine)

```mermaid
flowchart TD
  A(["Locations → Generate by ranges"]) --> B["Zone, use and physical type"]
  B --> C["Aisles, racks, levels, positions"]
  C --> D["Code mask and path:<br/>same direction or serpentine"]
  D --> E["Common attributes"]
  E --> F["Preview: codes and sequence"]
  F --> G{"Does it look right?"}
  G -->|no| C
  G -->|yes| H["Generate"]
  H --> I{"Do some already exist?"}
  I -->|yes| J["They're skipped"]
  I -->|no| K(["Locations created"])
  J --> K
  H -.->|more than 20,000| X["Rejected: split it up"]
```

![Generate by ranges](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/tableta/ubicaciones.png?raw=true)

To create hundreds of locations in one go:

1. **Administration → Locations → Generate by ranges tab**.
2. Choose the zone, use (`storage`, `pick`, `receiving`, `staging`, `shipping`,
   `returns`, `quarantine`, `virtual`) and physical type (`pallet_single`,
   `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`,
   `quarantine`, `returns`, `virtual`).
3. Type the aisles (`A, B, C`), and how many racks, levels and positions.
4. The code **mask**. Placeholders: `{aisle}`, `{bay}`, `{level}`, `{position}`;
   `:2` pads with zeros to 2 digits and `:L` uses letters (1 = A, 2 = B).
   Without a mask, it builds `{aisle}-{bay:2}-{level:2}-{position:2}` →
   `A-01-01-01`. Example with lettered levels: `{aisle}{bay:3}{level:L}{position}`
   → `A001A1`.
5. **Path**: `same_direction` (every aisle in the same direction) or `serpentine`
   (one aisle out and the next one back). It sets the picking and putaway
   sequence.
6. The attributes you set (dimensions, capacity, temperature, controlled, approved
   for hazmat, mixing) apply to all of them.
7. **Preview** (`view.location_generate_preview`) shows the codes and
   the sequence before creating anything. Then **Generate**.

Locations that already exist are skipped; the limit is 20,000 per operation. Example from the
fashion scenario (single-SKU picking slots in a serpentine path):

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 3, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

### 2.6 A location's attributes, dimensions and capacities

In **Locations → Hierarchy**, open a location and change its data
(`location.update`; several at once by list, zone or aisle with
`location.update_many`):

| Attribute | What it's for |
|---|---|
| `heightCm`, `widthCm`, `depthCm`, `maxVolumeM3`, `maxWeightKg` | Physical capacity; the core rejects whatever doesn't fit |
| `maxUnits`, `capacityUom` + `capacityUomQty` | Capacity in units or in cases ("8 tires", "4 cases") |
| `temperatureClass` | `ambient`, `refrigerated`, `frozen` |
| `controlled` | Cage: only stores controlled items |
| `hazmatApproved` | Approved for hazmat |
| `allowMixedItems`, `allowMixedLots`, `allowMixedOwners`, `allowMixedExpiry` | What can be mixed |
| `floorHeightCm` | Height from the floor: used by the golden zone and the heavy-item and weight-by-height standards (if missing, the level's height in its rack is used) |
| `kind` | Physical type: in `pallet_single` and `pallet_double`, whatever goes in sits on a pallet (section 2.11) |
| `pickSequence`, `putawaySequence` | Travel order |

Typical core message: "Location X has no capacity: it holds 40 of 50."

### 2.7 Compartments (subdividing a location)

```mermaid
flowchart LR
  A(["Location"]) --> B["Split into compartments"]
  B --> C(["Each compartment counts separately"])
  C --> D["Merge compartments"]
  D --> E{"Are they empty?"}
  E -->|no| X["Rejected: empty them first"]
  E -->|yes| A
  C -.->|split again without merging| Y["Rejected"]
```

A shelf with a dry side and a wet side, a floor slot with two positions, or
a cage with trays:

1. **Storage rules → Compatibility tab → Split a location into
   compartments** (`location.subdivide`).
2. Type the location (it must be empty) and the compartments: suffix,
   dimensions, maximum weight or units, and which groups it accepts or rejects. Short
   form on the screen: `S:SECO, H:HUMEDO`.
3. `R-01-S` and `R-01-H` are created, inheriting zone, level, temperature and
   flags. The parent location stops receiving inventory ("Location R-01
   is split into compartments: store in R-01-H, R-01-S").

To undo it: `location.merge_compartments` (the compartments must be
empty). You can't split a compartment, or split again without merging first.

### 2.8 Fixed slots and replenishment

```mermaid
flowchart LR
  A(["location.slot_set:<br/>item, minimum and maximum"]) --> B{"Did you give a minimum and maximum?"}
  B -->|yes| C["It also creates the replenishment rule"]
  B -->|no| D["It only dedicates the location"]
  C --> E(["When it drops below the minimum,<br/>a replenishment task"])
```

**Locations → open the location → Fixed slots** (`location.slot_set`): dedicates
the location to an item with a minimum and maximum. If you give both, it also creates the
replenishment rule (`replenish.rule_set`, which also accepts the quantity per case).
`location.slot_clear` removes it.

### 2.9 Locks

```mermaid
flowchart LR
  A(["location.lock:<br/>direction and reason"]) --> B{"Direction"}
  B -->|inbound| C["Nothing goes in"]
  B -->|outbound| D["Nothing goes out"]
  B -->|both| E["Nothing goes in or out"]
  B -->|frozen| F["No one moves anything"]
  C --> G["location.unlock with a note"]
  D --> G
  E --> G
  F --> G
  G --> H(["Free"])
```

![Locks](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

**Locations → Locks tab** (`location.lock` / `location.unlock`):

- Direction: `inbound` (nothing goes in), `outbound` (nothing goes out), `both`, `frozen`
  (frozen: no one moves anything, as in a physical count).
- Reason: `damaged`, `count`, `maintenance`, `quality`, `security`, `other`.
- Releasing requires a note (at least 5 letters); if you give the reason, it only releases
  the locks with that reason.

### 2.10 Location types

`location_type.create` (for example "Selective rack", "Floor", "Chamber"). It's used
to set settings per location type (`location_type` level in Settings).

### 2.11 Safety standards per location (tall racks, weight and dimensions)

The question: in a warehouse with huge racks, what stops something very heavy or
very tall from ending up at the top? Short answer: every movement (receiving straight
to a location, putting away, moving, replenishing, importing, adjusting) goes through the
same destination rules, and suggested putaway uses those same rules. There are
two kinds of standard:

- **Physical limits**: never exceeded, with no exceptions. The location's weight, volume and
  units; load per beam pair (level) and per bay or
  frame according to the manufacturer's load plate; that the unit fits in the slot; and what
  the forklift can handle at that height.
- **Policy standards**: heavy items at the bottom (by height in cm or by level), maximum
  stacking height and missing data in block mode. A supervisor can
  authorize an exception with a reason, for a few hours and a number of uses; each
  use is recorded in the audit log.

```mermaid
flowchart TD
  A(["Something is about to go into a location"]) --> B{"Does it pass capacity: the location's weight,<br/>volume, units and pallets?"}
  B -->|no| X["Rejected: physical limit.<br/>The message says which location works"]
  B -->|yes| C{"Does it pass the rack load:<br/>level, bay and frame from the plate?"}
  C -->|no| X
  C -->|yes| D{"Does the unit fit when rotated<br/>and can the equipment handle that height?"}
  D -->|no| X
  D -->|yes| E{"Does it meet heavy-at-bottom<br/>and maximum stacking height?"}
  E -->|no| F{"Is there a current exception<br/>authorized by a supervisor?"}
  F -->|no| Y["Rejected with the suggested location<br/>and how to request the exception"]
  F -->|yes| G["The exception is used:<br/>one use fewer, recorded in the audit log"]
  E -->|yes| H{"Is data missing for the check?<br/>weight, dimensions, plate or level"}
  G --> H
  H -->|no| OK(["It goes in"])
  H -->|yes, warn mode| W(["It goes in with a warning in the response"])
  H -->|yes, block mode| F
```

What each standard checks, where it gets the data, and its default value:

| Standard (code) | Type | Data it uses | Setting and default value |
|---|---|---|---|
| Location weight (`capacity_weight`) | physical | The location's `maxWeightKg`; `rack.create` calculates it as the level load divided by positions | Always on |
| Level load (`rack_level_load`) | physical | Load per beam pair: that level's on the plate (`levelLoadsKg`) or the general one (`levelLoadKg`) | Always on if the rack has the data |
| Bay or frame load (`rack_bay_load`) | physical | The lower of `bayLoadKg` and `frameLoadKg` | Always on if the rack has the data |
| Fit (`fit_dimensions`) | physical | The location's clear height, width and depth against the unit going in (piece, case or pallet, including the pallet's height) | `location.fit_check` = yes; `location.fit_clearance_cm` = 0; `location.pallet_base_height_cm` = 15 |
| Weight by equipment height (`unit_weight_height`) | physical | Weight of what's lifted at once (one pallet at most) against the forklift's capacity plate | `location.max_unit_kg_by_height` = empty (no check) |
| Heavy items by height (`heavy_height`) | policy | A piece of `location.heavy_item_kg` (23 kg) or more; base of the location or of its level in the rack | `location.heavy_max_floor_height_cm` = 0 (no limit) |
| Heavy items by level (`heavy_level`) | policy | Location level: `01` = 1, `A` = 1 | `location.heavy_max_level` = 0 (no limit) |
| Stacking height (`load_height`) | policy | Height of the pallet including the empty pallet | `location.max_load_height_cm` = 0 (no limit) |
| Missing data (`safety_data_missing`) | policy | Item with no weight or dimensions, rack with no plate, location with no height or level | `location.safety_missing_data` = `warn` (warns and lets it through) |

All the settings are multi-level (section 7): organization, warehouse, zone, location
type and location; the heavy-item and stacking ones also by class, family and
item. The rack ones (plate) go on the rack itself.

**Why those default values.** "Fit" comes turned on because it only
checks when the location and the item have dimensions: if they don't, it
rejects nothing, it just warns. "Missing data" comes in warn mode so you can see what's
missing without stopping operations on day one. The heavy-item, stacking and
equipment standards come turned off because they depend on your rack, your forklift and the way you
work: a level 3 on shelving can be at 90 cm and on a pallet rack at
4 m. Turning them on by default would reject valid putaways.

**How to turn on a conservative standard** (recommended at go-live):

1. Enter each rack's load plate (below). Without it, the system doesn't know how much it
   can hold and warns you on every movement.
2. Manual heavy items: `location.heavy_max_level` = 2 or
   `location.heavy_max_floor_height_cm` = 150 on the warehouse, with
   `location.heavy_item_kg` = 23 (the load constant of the NIOSH lifting
   equation). Adjust the number to the real height of your levels:
   the idea is that whatever is lifted by hand doesn't end up above shoulder height.
3. Forklift: copy the residual capacity plate of the equipment that works the
   zone, for example for a reach truck:

   ```json
   { "key": "location.max_unit_kg_by_height", "scopeKind": "zone", "scopeCode": "RACK", "warehouseCode": "CDMX1",
     "value": [ { "upToCm": 450, "maxKg": 1600 }, { "upToCm": 800, "maxKg": 1200 }, { "upToCm": 1050, "maxKg": 900 } ] }
   ```

   Above the last band, the last one applies. Leave a margin: the system adds up the
   weight of the product, not of the empty pallet.
4. Stacking height: `location.max_load_height_cm` with the one for your pallet and your
   transport (for example 180).
5. When everything has data, raise `location.safety_missing_data` to `block` in
   the tall-rack zones.

**The demo has them turned on; the defaults are still off.** A new
installation starts with the heavy-item, stacking and equipment standards turned off (table
above). The demo (`pnpm db:seed`) turns them on with the values in this list,
using `setting.set` and `rack.create` as an administrator would:

| What | Value in the demo | Where |
|---|---|---|
| `location.heavy_item_kg` | 23 | organization `DEMO` |
| `location.heavy_max_level` | 2 (in the demo racks, level 2 starts at 150 cm, the other way of saying it) | organization `DEMO` |
| `location.max_load_height_cm` | 180 | organization `DEMO` |
| `location.max_unit_kg_by_height` | the reach truck plate from step 3: 1,600 kg up to 450 cm, 1,200 up to 800 and 900 up to 1,050 | rack zones: `STO` in `REF` and `SECO` in `ALI` |
| Each rack's plate (`rack.create`) | 270 x 110 cm bay, 450 cm tall, 3 levels with bases at 0, 150 and 300 cm; `levelLoadsKg` 2,000 / 2,000 / 1,500 and `frameLoadKg` 5,500 | the 10 bays in those zones |
| `location.safety_missing_data` | `warn` (the default) | |

The level is used instead of 150 cm because the demo's shelves have no
height entered: with height, every movement to a shelf would warn that
the data is missing. Every item in the demo has piece weight and dimensions,
and two are heavy on purpose: `ALI-AZUCAR-50K` (50 kg sack) and
`REF-TAMBOR-CAM` (45 kg brake drum). The opening inventory puts them on
levels 1 and 2 of the rack, because the initial load also goes through the standards.
The industry scenarios (`pnpm seed:nicho`) turn on the same three standards
per warehouse, without a forklift plate because their shelves have no height;
there, for an item whose public spec sheet doesn't give the weight, moving it to a high
level leaves the missing-data warning. The scale scenarios
(`pnpm seed:escala`) are left with the defaults: they're the yardstick for
measuring performance.

Here's how it looks. The operator tries to put a sack on level 3 and the scanner
rejects it with the location that does work, lower down, which is the same one that
suggested putaway would give:

![Scanner: the 50 kg sack doesn't go on level 3 and it suggests a lower one](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/normas-seguridad-rechazo.png?raw=true)

The full text of the rejection is: "ALI-AZUCAR-50K is heavy (50 kg per piece)
and S-01-03-01 is level 3; heavy items go on level 2 or below. Suggestion:
S-04-01-01 accepts it. If it's really necessary, a supervisor can
authorize an exception with a reason (safety_exception.grant)." The suggested
location depends on where the sack is that day; it's always on level 2 or
below.

The same check, without moving anything, in Rules › Safety by location ›
"Does it fit here?":

![Rules: Safety by location, does it fit here?](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-seguridad-ubicacion.png?raw=true)

**Rack manufacturer's load plate** (`rack.set_load_data`, also in `rack.create`):

```json
{ "warehouseCode": "CDMX1", "aisleCode": "P", "code": "01",
  "levelLoadsKg": [2000, 2000, 1500, 1200], "bayLoadKg": 6000, "frameLoadKg": 5500,
  "manufacturer": "Marca del rack", "plateReference": "Folio de la placa" }
```

`levelLoadsKg` goes from the bottom up; if a level is missing,
`levelLoadKg` is used. A frame carries half of each bay it touches; that's why the
bay never exceeds what one frame can hold, and so no frame is overloaded. The
rack's locations without a maximum weight take their level's load divided by their
positions. The change is recorded in the audit log with the previous value.

**That the unit fits.** What goes in is the largest complete unit that fits in the
quantity: moving a pallet of 400 pieces checks the pallet; 40 pieces with a case
of 20 check the case; 5 pieces, the piece. In a pallet position, whatever isn't
a pallet goes on one (its height is added and, with the TI × HI pattern, the layers
the cases take up). It's always rotated on its base; it's laid on its side only if the
item allows it (`item.this_side_up` for the piece, "this side up" for
the case; a pallet is never laid on its side). If a dimension is wrong, the message asks you to
correct the master data: there's no exception for something that physically doesn't fit.

**Exceptions** (supervisors; `safety_exception.*` permission):

```json
{ "warehouseCode": "CDMX1", "locationCode": "P-01-03-02", "rule": "heavy_level", "sku": "MANCUERNA-25",
  "reason": "Se sube con montacargas y canastilla certificada", "hours": 8, "maxUses": 1 }
```

- `rule` only accepts `heavy_height`, `heavy_level`, `load_height` and
  `safety_data_missing`. Asking for one for a physical limit responds "it's a physical
  limit: it's never exceeded and has no exception".
- Without `sku`, it applies to any item in that location.
- The reason is required (10 letters or more); it expires after the given hours (8
  by default, 72 at most) or when its uses run out.
- `view.safety_exceptions` shows who granted it, why, how many times it was used
  and whether it's still in effect; `safety_exception.revoke` withdraws it with a reason.
- Suggested putaway never uses exceptions: it only suggests what passes without them.

**"Why doesn't it fit here?"** `view.location_safety` checks, without moving anything, a
quantity of an item against a location: which unit goes in and its dimensions,
the location's height and level, the rule that rejects it, whether it allows an
exception, and the missing-data warnings.

Counts and error corrections record what's already there: these
standards don't stop them, they just leave the warning so it gets put away again.

---

## 3. Items

### 3.1 Class, family and group: which is which

On the floor nobody says "this SKU doesn't go with that one"; they say "wet goods don't go with
dry goods". That's why an item is classified in three ways:

| | What it is | Example | Command |
|---|---|---|---|
| **Class** | How operations sees it; free hierarchy. Sets behaviors (FEFO, quarantine, temperature). | Medicines > Cold chain | `item_class.create` (with `parentCode`) |
| **Family** | How purchasing and sales see it: department > family > subfamily. | Groceries > Grains > Rice | `item_family.create`, `item.family_assign` |
| **Storage group** | A care or risk tag; an item can have several. Segregation rules are written between groups. | Dry, Wet, Chemical, Allergen: peanut | `storage_group.create`, `storage_group.assign` |

An item inherits the settings of its class and its family, and the groups of its
class and its family. An inherited group can be **removed**
(`storage_group.assign` with `mode: "exclude"`): tomatoes are in Groceries,
which is "Dry", but tomatoes are "Wet".

![Storage rules: families](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

**Step by step (Storage rules screen):**
1. **Families** tab → **New**: level (department, family or
   subfamily), code, name and parent from the level immediately above. A
   subfamily hung directly from a department is rejected.
2. **Assign items**: list of SKUs and the family.
3. **Groups** tab → **New group**: code, name, category
   (`temperature`, `moisture`, `food_safety`, `allergen`, `chemical`,
   `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`,
   `other`) and preferred putaway zones.
4. **Assign or remove a group** for an item, class or family.
5. **By item** tab: type a SKU and the screen tells you which groups it
   has, where it inherits them from, and its putaway preferences ("Why does this
   item go where it goes?").

### 3.2 Creating an item

```mermaid
flowchart TD
  A(["item.create or Migration, step 40"]) --> B["SKU, description, owner and class"]
  B --> C["Base unit, controls:<br/>lot, expiration, serial"]
  C --> D["Dimensions, weight, temperature,<br/>hazmat, controlled"]
  D --> E["Packaging and barcodes"]
  E --> F["Dry run"]
  F --> G{"Valid?"}
  G -->|expiration without lot, variable weight<br/>without nominal weight, required field<br/>missing| H["Rejected with the reason"]
  H --> B
  G -->|yes| I(["Run: item created"])
```

**Commands → `item.create`** (or by file in Migration, step 40):

| Field | What it's for |
|---|---|
| `sku`, `description` | Identity |
| `ownerCode` | Owner (in a 3PL, the client); without it, the default owner |
| `itemClassCode` | Class |
| `baseUom` | Unit it's counted in (`PZA`, `KG`...) |
| `lotControlled`, `expiryControlled`, `serialControlled` | Controls; expiration requires lot |
| `weightKg`, `lengthCm`, `widthCm`, `heightCm` | Dimensions of the base unit |
| `temperatureClass` | `ambient`, `refrigerated`, `frozen` |
| `hazardClass` | UN class ("3", "5.1", "8") |
| `controlled` | Controlled (psychotropics, high value in a cage) |
| `catchWeight` | Variable weight (needs a nominal `weightKg`) |
| `barcodes` | Piece barcodes; by file, separated with `\|` |
| `uoms` | Packaging (section 3.3) |
| `attributes` | Free data (`{"talla": "27", "temporada": "Permanente"}`) |
| `customFields` | Validated custom fields (section 10) |

Changes afterwards: `item.update`. Archive (no inventory): `item.archive`.

### 3.3 Packaging: piece, inner, case and pallet with TI × HI

```mermaid
flowchart LR
  A(["Piece"]) --> B["Inner: N pieces"]
  B --> C["Case: N inners"]
  C --> D["Pallet: TI cases per layer<br/>× HI layers"]
  D --> E{"Do TI × HI, height and weight<br/>add up with the pallet?"}
  E -->|no| F["Rejected, or warns when building"]
  E -->|yes| G(["Ready to receive and build"])
```

**Commands → `item.uom_set`** (or at creation, in `uoms`). Each level has a
factor (pieces it contains), dimensions, gross weight and its own barcode
(the case's GTIN-14 isn't the piece's EAN).

- **Case**: `stackLimit` (how many cases it can bear on top; 0 = don't stack) and
  `thisSideUp` ("this side up").
- **Pallet**: `ti` (cases per layer) and `hi` (layers). The system requires
  TI × HI × pieces per case = the pallet factor, and if it doesn't add up it shows the
  math: "10 cases per layer × 4 layers × 8 pieces = 320, not 328".
- Factors grow, and each level is an exact multiple of the previous one.

Real example (Van Camp's Pork and Beans 8 oz, manufacturer's spec sheet in
`docs/procesos/contenedores.md`): case of 24 cans, 40.96 × 27.78 × 7.94 cm and
6.739 kg; pallet of 9 × 15 cases = 3,240 cans.

```json
{ "sku": "VC-PB-8", "uom": "CJA", "factor": 24, "level": "case",
  "lengthCm": 40.96, "widthCm": 27.78, "heightCm": 7.94, "weightKg": 6.739 }
{ "sku": "VC-PB-8", "uom": "TAR", "factor": 3240, "level": "pallet", "ti": 9, "hi": 15 }
```

Scanning the case barcode converts to pieces in receiving, picking,
counting, adjustments, status changes and owner changes. The
`view.item_packaging` view shows the hierarchy; **Containers → Build pallet:
TI × HI pattern** calculates the pattern against the maximum height and weight.

### 3.4 Barcodes

`item.barcode_add`: adds a barcode tied to a unit (piece, case, pallet).
The same barcode can't belong to two items. If the operator can't
scan it, the `inbound.allow_keyed_entry` setting decides whether they can type it in (yes by
default; turn it off by class for controlled substances).

### 3.5 Lot, serial and expiration

- **Lot**: entered at receiving; the rotation settings decide which one goes out.
- **Expiration**: requires lot. Minimum shelf life to receive
  (`inbound.min_shelf_life_days`) and to pick
  (`outbound.min_remaining_shelf_life_days`), and what to do if it arrives short
  (`inbound.short_shelf_life_action`).
- **Serial**: one piece per serial number; the core rejects duplicate or
  missing serials. In returns, `returns.unknown_serial_action` decides what
  to do with a serial that didn't leave this warehouse.
- Correcting a wrongly entered expiration date: `inventory.lot_update` (the
  before and after stay in the audit log).

### 3.6 Variable weight

Chicken, cheese or meat by the kilo: `catchWeight: true` with its nominal weight. When
picking, the actual weight is entered (`item.catch_weight_capture`: `required` by
default) and compared against the tolerance `item.catch_weight_tolerance_pct`
(10%). Another option, the one in the cold chain scenario: base unit `KG` and
quantities with decimals.

### 3.7 Hazmat

1. Set the UN class on the item (`hazardClass`).
2. Mark the approved locations (`hazmatApproved`).
3. Turn on `location.hazmat_requires_approved_location` (off by
   default) on the warehouse, zone, class or item.
4. Declare the incompatibilities between classes with
   `hazard.incompatibility_set` (`separation`: `location` or `zone`). When
   you save it, it warns about whatever is already together and violates it.

Core message (spare parts scenario): "REF-LTH-24F-710 is hazardous
material (class 8) and location A-01-01-01 isn't marked as approved".

### 3.8 Temperature

Items and locations have a temperature class; with
`location.enforce_temperature_class` (on), a frozen item can't go into a
refrigerated location. At receiving: `inbound.require_temperature`,
`inbound.temperature_range_c` (`{"min": 2, "max": 8}`) and
`inbound.temperature_out_of_range_action` (`reject` or `quarantine`).

### 3.9 Controlled substances

An item with `controlled: true` is only stored in `controlled` locations
(its quarantine too). Combine it with the custom rules for double scan and
"one role only" (section [9.8](#98-included-templates)).

### 3.10 Physical handling and containers

- `item.handling_set`: fragile (goes on top, never under something heavy) and
  "ships in its own box".
- Container catalog (`carton.type_set`): boxes, totes, cages, pallets and
  containers with inside dimensions, tare, maximum weight, maximum loaded
  height, how much can overhang, and where the dimensions come from
  (`standard`). `nestRank` decides what goes inside what.
- Real pallets in the catalog: GMA 48 × 40 in (1219 × 1016 mm), European
  1200 × 800 mm (EN 13698-1) and ISO 1200 × 1000 mm (`pnpm seed:productos`).
- LPN and pallet settings: `lpn.allow_mixed_items`, `lpn.allow_mixed_lots`,
  `lpn.allow_mixed_owners`, `lpn.label_format` (`free` or SSCC) with
  `lpn.sscc_company_prefix` and `lpn.sscc_extension_digit`,
  `pallet.max_height_cm`, `pallet.max_weight_kg`, `pallet.limit_check`
  (block or warn), `pallet.mix_scope`, `pallet.heavy_bottom`,
  `pallet.layer_fill_pct`, `pack.box_capacity_check`,
  `outbound.carton_fill_pct`.

An LPN (a labeled pallet or case) can hold other LPNs inside: a pallet
with its cases (sub-LPNs), each with its own detail by item and lot. That's
operated in **Containers** and explained in `docs/procesos/contenedores.md`.

---

## 4. Owners and partners

### 4.1 Inventory owners (3PL and tenants)

```mermaid
flowchart LR
  A(["owner.create"]) --> B["Users with scope for that owner"]
  B --> C(["Each one sees only their own:<br/>isolation in the database"])
  A -.->|change owner or archive it| D["Always requires approval"]
```

An **owner** is whoever the inventory belongs to: the company itself, each client of
a logistics operator (3PL), or each store in a shopping center that shares
the dock and the storeroom.

1. **Commands → `owner.create`**: code and name.
2. Create the items with their `ownerCode`. Each item belongs to a
   single owner, so the "item" level of the settings is already
   "item-owner".
3. So a store in the shopping center only stores in its own cages: the
   `inventory.location_owner_codes` setting on the location or zone, with the list of
   allowed owners.
4. Locations mix owners only if `allowMixedOwners`; LPNs, only
   with `lpn.allow_mixed_owners`.
5. To move inventory from one owner to another without moving it physically:
   `inventory.owner_change` (always with approval).
6. Archive an owner (no inventory): `owner.archive`, always with
   approval.

### 4.2 Partners: suppliers, customers and carriers

`partner.create` with `kind` `supplier`, `customer` or `carrier`. What each
customer requires is configured separately:

| Requirement | Command |
|---|---|
| Own rotation, minimum days of shelf life and minimum % of remaining shelf life (for example 75 = it must arrive with 3/4 of its shelf life) | `customer.rotation_set` |
| % of over-picking accepted, shortage decision (`ship_partial`, `backorder`, `cancel_line`) and whether it accepts substitutes | `order.customer_policy_set` |
| Allowed substitutes for an item (for everyone or one customer) | `order.substitute_set` |
| Pallet type, maximum height and weight, and whether it accepts mixed pallets (also per carrier) | `pallet.rule_set` |

Real example of a manufacturer's pallet rule for its suppliers: GMA 48 × 40
or 1200 × 1000, load under 48 in without the pallet, under 1,000 lb (455
kg), no overhang and heavy items at the bottom. It's loaded like this:

```json
{ "partnerKind": "customer", "partnerCode": "CLI-48IN", "palletTypeCode": "GMA-48X40",
  "maxHeightCm": 135.9, "maxWeightKg": 455, "allowMixedItems": true }
```

---

## 5. Users, roles and permissions

![Roles and permissions](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/roles.png?raw=true)

### 5.1 Roles

```mermaid
flowchart TD
  A(["Roles and permissions"]) --> B{"New or copy?"}
  B -->|New role| C["Check permissions by process"]
  B -->|Copy as…| C
  C --> D["Save role"]
  D --> E{"Safeguards?"}
  E -->|touches the admin role or uses * without being admin| X1["Rejected"]
  E -->|would leave no active administrator| X2["Rejected"]
  E -->|fine| F(["Role saved"])
  F -.->|archive with users| X3["Rejected: remove its users"]
```

Base roles: `admin` (everything), `supervisor`, `operator`, `yard` (gatehouse and
yard driver), `auditor` (sees everything, changes nothing) and `integration` (external
systems).

**Administration → Roles and permissions:**
1. **New role** or **Copy as…** from an existing one ("Night shift
   supervisors" from "Supervisors").
2. Check permissions grouped by process (inbound, inventory, outbound, yard,
   returns...). "The whole process" saves the wildcard (`pick.*`) and includes
   whatever is added later.
3. **Save role** (`role.upsert`). The screen lists who has each role.

Safeguards: the organization can't be left without an active administrator,
a role with users can't be archived (`role.archive`), and only an administrator
can touch the `admin` role or create roles with `*`. The permission catalog comes from
`view.permission_catalog`.

### 5.2 Users

```mermaid
flowchart LR
  A(["user.create: username, name,<br/>temporary password, roles"]) --> B["Scope: 5.3"]
  B --> C["First sign-in: changes the password"]
  C --> D{"Does their role require a second factor?"}
  D -->|yes| E["Turns it on in Profile"]
  D -->|no| F(["Works"])
  E --> F
  F -.->|forgot the password| G["user.reset_password"]
  F -.->|frozen for security| H["user.unfreeze"]
  F -.->|leaves| I["user.archive"]
```

`user.create`: username (lowercase, numbers, period, hyphen, at sign), name,
password of at least 10 characters, roles and scope. By default the
password is temporary and the user is asked to change it when signing in. Other commands:
`user.set_roles`, `user.reset_password`, `user.archive`, `user.unfreeze`.

### 5.3 Scope by warehouse and by owner

```mermaid
flowchart LR
  A(["user.set_scope"]) --> B{"All warehouses?"}
  B -->|no| C["List of warehouses"]
  B -->|yes| D
  C --> D{"All owners?"}
  D -->|no| E["List of owners"]
  D -->|yes| F
  E --> F(["Only sees and works within their scope:<br/>inventory, orders, reports, billing"])
```

At creation or with `user.set_scope`:
- `warehouseCodes` + `allWarehouses`: which warehouses they see and work in.
- `ownerCodes` + `allOwners`: which owners (3PL clients) they see and work with.

A user with limited scope doesn't see other owners' inventory, orders, reports or billing,
and can only create custom rules for their own warehouse or owner.

```json
{ "username": "ana.cliente1", "warehouseCodes": ["3PL"], "ownerCodes": ["CLIENTE1"], "allOwners": false }
```

### 5.4 Second factor (MFA)

```mermaid
flowchart TD
  A(["Sign in"]) --> B{"Role in security.mfa_required_roles?"}
  B -->|yes and no MFA| C["Profile: turn it on before continuing"]
  B -->|no| D(["Works"])
  C --> D
  A -.->|5 failed attempts| E["Locked for 15 minutes<br/>and an alert in Security"]
  D -.->|change the second factor| F["Asks for the current code"]
  D -.->|approve something destructive| G{"Signed in with MFA?"}
  G -->|no| H["Can't approve"]
  G -->|yes| I(["Approves"])
```

- Required for the roles in `security.mfa_required_roles` (by default
  `["admin", "*"]`; `"*"` is any role with all permissions, even if you
  named it something else). Recommended: add `supervisor`.
- To change a second factor that already works, you have to type the current
  code: a stolen session can't replace it.
- Each person turns it on in **Profile** (`me.mfa_begin` and `me.mfa_confirm`).
  A code isn't accepted twice.
- Five failed attempts lock the user for 15 minutes and generate an alert.

### 5.4.1 Abnormal activity alerts

```mermaid
flowchart LR
  A(["Every minute"]) --> B["Counts the last 15 min:<br/>adjustments, archives, permissions,<br/>exports, failed sign-ins"]
  B --> C{"Over its threshold?"}
  C -->|no| A
  C -->|yes| D["Alert in Security and<br/>security.anomaly event"]
  D --> E["Webhook to email or chat<br/>outside the server"]
  D --> F(["Review and resolve with a note"])
```

Every minute the system counts how many adjustments,
archives, permission changes, report exports and failed sign-in
attempts there were in the organization over the last 15 minutes. If any goes over its threshold,
an alert appears in **Security** saying how many there were and who did the most, and
the `security.anomaly` event goes out to subscribed webhooks (it's best to send it to
an email or chat outside the server). Adjust the thresholds to your operation: an
annual inventory close makes many legitimate adjustments; raise the threshold that day or
resolve the alert with a note. The `view.security_activity` query shows
the current counts against their thresholds.

**Session length.** `security.session_hours` (1 to 24 hours, 12 by
default) sets how long a session lasts from sign-in or extension, and
`security.session_warning_minutes` (5 by default) how many minutes before
the warning with "Stay signed in" appears. Each person can ask for an earlier warning in
My profile → Accessibility. No session lasts more than 7 days, even if extended.
Details in the [accessibility manual](../accesibilidad.md).

### 5.5 API keys

```mermaid
flowchart LR
  A(["apikey.create: minimum permissions,<br/>warehouse and expiration"]) --> B["Shown only once"]
  B --> C(["The external system uses it"])
  C -.->|scheduled change| D["apikey.rotate: the old one<br/>keeps working a few hours"]
  D --> C
  C -.->|leaked| E(["apikey.revoke: cut off instantly"])
```

For external systems: `apikey.create` with minimum permissions (it doesn't accept `*`
for anyone who isn't an admin), optional warehouse and expiration (365 days by
default). The key is shown **only once**. `apikey.rotate` creates a new one
and leaves the old one alive for a few hours; `apikey.revoke` cuts it off immediately.

### 5.6 Table views per role

```mermaid
flowchart LR
  A(["Arrange the table"]) --> B["Save as… → For: the whole role"]
  B --> C{"Do you have view_pref.role_default?"}
  C -->|no| X["Rejected: ask for the permission"]
  C -->|yes| D["Check: make it the one that<br/>opens for the role"]
  D --> E(["It opens for the whole role;<br/>each person can have their own"])
```

Each person can save views of the app's tables (visible columns and
their order, filters, search and sort; see the user manual, section 4.1).
Administrators can also prepare views **for a role** and mark one as
the one that opens on sign-in:

1. Open the table (for example **Orders**) and arrange it: **Columns**,
   **Filters**, click a header to sort.
2. **Save as…** → name → **For: Everyone with the … role** → check *Make it the one that
   opens for the role* → **Save view**.
3. Everyone with that role sees it in **View → From your role** and it opens for them
   on sign-in. Each person can override it **for themselves** (by saving one of
   their own as the default); the role's view doesn't change.

Order when opening a table: the person's default → the default of one of
their roles (the first by code) → the table as it comes.

| Command / query | What it's for | Permission |
|---|---|---|
| `view_pref.save` | Saves or changes a view. With `roleCode` it belongs to the role; with `isDefault` it's the default. | `me.view_pref` (every role with `me.*`); for `roleCode`, also `view_pref.role_default` |
| `view_pref.archive` | Archives a view (it isn't deleted). Role views can only be archived by someone with `view_pref.role_default`. | `me.view_pref` |
| `view.view_prefs` | The person's views and their roles' views, and which one opens per table. | `me.view` |

The `view_pref.role_default` permission is held by `admin` (through `*`). For a
supervisor to prepare views for their team, add it to their role in **Roles and
permissions**. Every save and archive is recorded in the audit log; each table allows
up to 30 views per person or role.

```json
{ "viewKey": "pedidos", "name": "Urgentes del día", "roleCode": "supervisor", "isDefault": true,
  "config": { "order": ["order_number", "status", "lines"], "hidden": ["created_at"],
              "filters": { "status": "released" }, "search": "", "sort": { "col": "priority", "dir": 1 } } }
```

### 5.7 Platform language and each person's language

```mermaid
flowchart TD
  A(["Which language does the screen use?"]) --> B{"Does the person have a<br/>language in their account?"}
  B -->|yes| Z(["That one wins"])
  B -->|no| C{"Does the organization have<br/>the ui.language setting?"}
  C -->|yes| Z
  C -->|no| D{"Does the installation<br/>set a language?"}
  D -->|yes| Z
  D -->|no| E(["Mexican Spanish"])
  B -.->|locked by administration| X["The person can't change it"]
```

The app works in six languages, with nine options: `es-MX` (Mexican Spanish),
`es-419` (Latin American Spanish), `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`
and `de`. The most specific language wins, in this order:

1. **The person's own.** They pick it on the sign-in screen, in the selector at the
   bottom of the menu or in **My profile → Language**; on an SSH scanner, with F7
   (or Ctrl-G). It's saved to their account and follows them to any device: another
   browser, another phone or a shared scanner, which switches to the language of
   whoever signs in instead of keeping the previous person's. What they picked on the
   sign-in screen before signing in is saved to their account when they sign in.
2. **The platform's**, which administration sets for anyone who hasn't picked a
   language.
3. **The installation's**: `VITE_IDIOMA` when building the web app,
   `TERMINAL_IDIOMA` on SSH scanners and `IDIOMA_POR_DEFECTO` on the server.
4. **Mexican Spanish**, if none of the above is set.

Before signing in there's no account yet: what was picked on that device counts
first, then the installation's language. The app doesn't guess the language from the
browser.

**Platform language.** In **Administration → Settings**, the **Language** block is at
the top of the page. Pick the default language: it's saved as the `ui.language`
setting at the organization level (the same one you can set with `setting.set`). To
go back to the installation's language, remove it with `setting.clear`. You need the
`setting.set` permission. It only applies to people who haven't picked a language.

**One person's language.** In the same block, under **One person's language**:

1. Pick the person and the language. **Follow the platform's** removes whatever
   language they had.
2. If you don't want them to change it, tick **Don't let them change it**. The person
   will see the language selector disabled, with a notice that administration set
   their language, and the scanner will tell them when they press F7.
3. Save. Without the lock, the person can change their language later.

The same thing by command, with `user.set_language` (`null` in `idioma` = follow the
platform's):

```json
{ "username": "ana.cliente1", "idioma": "en", "bloquear": true }
```

| Command | What it's for | Permission |
|---|---|---|
| `me.set_language` | The person saves their language to their account. It's rejected if administration locked it. | `me.set_language` (included in `me.*`) |
| `user.set_language` | Sets one person's language and, if you want, locks it. | `user.set_language`: the factory `admin` role has it; `supervisor` doesn't |
| `setting.set` and `setting.clear` with `ui.language` | Sets or removes the platform's default language. | `setting.set` |

For a supervisor to set their team's language, add `user.set_language` to their role
in **Roles and permissions**. Every language change goes into the audit log. What gets
stored (audit log, events) stays in Spanish, and the fixed text on ZPL labels comes
out in the installation's language, not the person's.

---

## 6. Approvals and four-eyes

```mermaid
flowchart TD
  A(["Command that requires approval"]) --> B["Request in Approvals;<br/>not run yet"]
  B --> C{"Who decides?"}
  C -->|whoever requested it| X1["Not allowed"]
  C -->|another person with permission| D{"Is it destructive or level 2?"}
  D -->|yes, without MFA or without<br/>approval.high_value| X2["Can't approve"]
  D -->|no, or meets it| E{"Decision"}
  E -->|Approve| F(["Runs exactly as requested"])
  E -->|Reject with a reason| G(["Nothing happens; it's in the audit log"])
```

![Approvals](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true)

Large or sensitive actions don't run when requested: they create a
request in **Operations → Approvals**. When another person approves it
(`approval.decide`), the command runs at that moment, exactly as requested.
**Nobody approves their own.**

| What requires approval | When | Set with |
|---|---|---|
| Inventory adjustment | Above the threshold in units or value | `inventory.adjust_approval_threshold_units` (50), `..._value` (10,000) |
| Large adjustment (level 2) | Above the second threshold: approved by someone with `approval.high_value` | `inventory.high_approval_threshold_units` (500), `..._value` (100,000) |
| Correction of a data entry error | Outside the window | `inventory.correction_window_hours` (12) |
| Count differences | By quantity or value | same thresholds |
| Archiving many records | From N at once | `security.bulk_archive_threshold` (20) |
| Owner change, destruction, archiving an owner | Always | — |
| Opening inventory load and reversing a migration | Always | — |
| Partial close or reopening of a load; canceling a load with something on board | Always | — |
| Activating a custom rule that blocks, requires approval or asks for data | By default | `rules.activation_requires_approval` |
| Custom rule with the "require approval" action | When the rule is met | the rule |
| Adjustment reason marked "requires approval" | Whenever that reason is used | `inventory.reason_set` |

Other four-eyes rules that don't go through Approvals but require another
person: releasing a hold or a lot (`inventory.release_requires_other_person`),
releasing from quarantine for quality, returning to available what someone
blocked, and the recount (`count.recount_by_other_person`).

---

## 7. Multi-level settings

```mermaid
flowchart TD
  A(["Which value does this setting use?"]) --> B{"Item in this warehouse"}
  B -->|has a value| Z(["That one wins"])
  B -->|no| C{"Item"}
  C -->|has a value| Z
  C -->|no| D{"Class and its parents"}
  D -->|has a value| Z
  D -->|no| E{"Family"}
  E -->|has a value| Z
  E -->|no| F{"Location, location<br/>type, zone"}
  F -->|has a value| Z
  F -->|no| G{"Owner, warehouse,<br/>organization"}
  G -->|has a value| Z
  G -->|no| H(["Default value"])
```

![Settings](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ajustes.png?raw=true)

Each configurable rule in the system is a **setting** with a default value that
can be set at several levels. When deciding, **the most specific level
that has a value** wins, in this order:

1. **Item in this warehouse** (`item_warehouse`)
2. **Item** (`item`), which is also item-owner
3. The item's **class**, then its parent classes (`item_class`)
4. **Family**: subfamily → family → department (`item_family`)
5. **Location** (`location`)
6. **Location type** (`location_type`)
7. **Zone** (`zone`)
8. **Owner** (`owner`)
9. **Warehouse** (`warehouse`)
10. **Organization** (`org`)
11. Default value

Not every setting allows every level: each one lists its own (family
applies wherever class applies; item-warehouse, wherever item and
warehouse apply).

### 7.1 See where a value comes from

1. **Administration → Settings**. Choose the warehouse at the top.
2. Type a SKU and, if you want, a location in "View for item" and "and
   location".
3. The table shows each setting with its current value and the **source** column
   (which level it came from: `item_class`, `warehouse`, `default`...).

### 7.2 Change a value

```mermaid
flowchart LR
  A(["Settings → Change"]) --> B["Level and code"]
  B --> C["Value in JSON"]
  C --> D["Dry run"]
  D --> E{"Valid?"}
  E -->|invalid value or level<br/>not allowed| F["Rejected with the reason"]
  F --> B
  E -->|yes| G(["Save: recorded in the audit log"])
  G -.->|remove it| H["setting.clear: inherits again, 7.3"]
  G -.->|undo| I["setting.revert, 7.4"]
```

1. On the setting's row, **Change**.
2. Choose the **Level** and the level's **code** (class code, zone code, SKU...).
   For zone and location, the warehouse chosen at the top is used.
3. Type the value in JSON: a number (`90`), text in quotes
   (`"FEFO"`), `true`/`false`, a list (`["GEN","CUA"]`) or an object
   (`{"min": 2, "max": 8}`).
4. **Dry run (no save)** validates it without saving; **Save** applies it
   (`setting.set`). An invalid value is rejected with the reason, and so is a level
   the setting doesn't allow ("can't be configured at the zone level").

Example from the demo: the mixed store uses FIFO, but its "Perishables" class uses
FEFO with a minimum shelf life of 3 days:

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "value": "FIFO" }
{ "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": "FEFO" }
{ "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": 3 }
```

(In the demo, each class code starts with the warehouse code:
`MIX-PEREC`.)

Item-warehouse example: the same SKU goes out FEFO in the distribution center that supplies
stores and FIFO in the spare parts storeroom. Level `item_warehouse`, code =
the SKU (the warehouse is the one you have selected).

### 7.3 Remove a value to inherit again

`setting.clear` with the key, the level and the code: the level no longer has a
value and inherits from the one above.

### 7.4 History and going back to a previous value

```mermaid
flowchart LR
  A(["view.setting_history"]) --> B["Choose the change by its number"]
  B --> C["setting.revert"]
  C --> D{"Did it inherit before?"}
  D -->|yes| E(["It inherits again"])
  D -->|no| F(["The previous value comes back"])
```

Each change is recorded in the audit log with the before and after values.

1. **Commands → `view.setting_history`** with `key`, `scopeKind` and
   `scopeCode`: lists who, when, previous and new value, with its number
   (`id`).
2. **Commands → `setting.revert`** with the same data and `auditId` = the number
   of the change you want to undo. It restores the value there was before that
   change; if it inherited before, it inherits again. The revert is also
   audited.

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "auditId": 1842 }
```

### 7.5 Most-used settings, by process

The full list (with descriptions and levels) is on the
screen. These are the ones almost every warehouse reviews at go-live:

| Process | Setting | Default |
|---|---|---|
| Receiving | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` | 0, `approve` |
| | `inbound.unexpected_item_action`, `inbound.unknown_item_location` | `reject`, — |
| | `inbound.receive_to_quarantine`, `inbound.qa_inspection` | no, no inspection |
| | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` | 0, `reject` |
| | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` | no, —, `reject` |
| | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` | `warn`, 30 |
| Putaway | `inbound.putaway_strategy` | `["fixed_location","consolidate","empty_location"]` |
| | `inbound.putaway_zone_codes`, `inbound.putaway_abc_zones` | — |
| | `inbound.putaway_ergonomics`, `inbound.putaway_golden_zone_cm`, `inbound.putaway_bulky_m3` | yes, 70–140 cm, 0.5 m³ |
| | `inbound.putaway_fill_preference`, `inbound.putaway_two_step`, `inbound.putaway_overflow_location` | `sequence`, no, — |
| Locations | `location.heavy_item_kg`, `location.heavy_max_floor_height_cm` | 23 kg, 0 (no cap) |
| | `location.pick_forbid_mixed_expiry`, `location.enforce_storage_groups`, `location.enforce_temperature_class` | no, yes, yes |
| Picking | `outbound.allocation_strategy` (`FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT`) | `FIFO` |
| | `outbound.min_remaining_shelf_life_days`, `outbound.allow_lot_swap` | 0, yes |
| | `outbound.over_pick_tolerance_pct`, `outbound.shortage_action`, `outbound.allow_substitution` | 0, `ship_partial`, no |
| Packing | `outbound.require_packing`, `outbound.pack_scan_each`, `outbound.pack_weight_check`, `outbound.pack_weight_tolerance_pct` | no, no, `block`, 5% |
| Inventory | `count.recount_tolerance_units`, `count.recount_by_other_person`, `count.event_triggers` | 0, yes, all four events |
| | `inventory.require_reason_catalog`, `inventory.unit_cost` | no, 0 |
| Returns | `returns.window_days`, `returns.rma_valid_days`, `returns.inspection_required`, `returns.restock_opened` | 30, 30, yes, yes |
| Loading | `load.require_seal`, `load.seal_pattern`, `load.capacity_rule`, `load.stop_sequence_rule` | yes, `^[A-Z0-9-]{4,20}$`, `block`, `warn` |
| Security | `security.mfa_required_roles`, `security.bulk_archive_threshold` | `["admin", "*"]`, 20 |
| Abnormal activity alerts | `security.anomaly_window_minutes`, `security.anomaly_max_adjustments`, `security.anomaly_max_archives`, `security.anomaly_max_permission_changes`, `security.anomaly_max_exports`, `security.anomaly_max_failed_logins` | 15 min, 40, 20, 10, 15, 20 (0 turns each one off) |
| Custom rules | `rules.enabled`, `rules.activation_requires_approval`, `rules.eval_budget_ms` | yes, yes, 300 ms |
| RF scanner | `ui.rf_speed` (shortcuts: which steps are skipped automatically; see 12.3) | all on except `skipPrefilledQty` (only in Put away) |

---

## 8. Storage rules

![Compatibility matrix](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

Storage rules decide **what can be stored next to what**, **in which
part of a location**, **how far apart**, **in what order things are put away** and
**in what order they go out**. They're validated on every movement (receive, put away,
move, pick, replenish, return, import), and the putaway suggester uses
the same functions, so it doesn't suggest what it would later reject.

### 8.1 Segregation: the compatibility matrix

```mermaid
flowchart TD
  A(["Set a rule between two groups"]) --> B["Separation: same location,<br/>adjacent, aisle, zone or below"]
  B --> C["Scope: organization,<br/>warehouse or zone"]
  C --> D["Save"]
  D --> E{"Is there already inventory<br/>that violates it?"}
  E -->|yes| F["Warning and Inventory out of<br/>rule to separate it"]
  E -->|no| G
  F --> G(["Each movement is validated<br/>with the most specific rule"])
```

**Storage rules → Compatibility tab → Set a rule**
(`storage_group.rule_set`). For each pair of groups you choose:

| Separation | Meaning |
|---|---|
| `none` | Allowed (lets a zone or warehouse override a general rule) |
| `location` | Not in the same location (each compartment counts separately) |
| `adjacent` | Not even in adjacent ones: same rack column (above and below, because of drips), neighboring bays on the same level, and sibling compartments |
| `aisle` | Not in the same aisle |
| `zone` | Not in the same zone (room, chamber, building) |
| `below` | A always below B in the same column |

The rule can apply to the whole organization, a warehouse (`warehouseCode`) or
a zone (`zoneCode`); the most specific one wins. When you save, the screen
warns about what's **already stored** and violates the rule; the **Inventory
out of rule** section (`view.storage_conflicts`) lists it so you can separate it.

Basis for deciding (details and sources in `docs/procesos/reglas-almacenaje.md`):

| Goods | Separated from | Suggested level | Source |
|---|---|---|---|
| Food | Cleaning products and chemicals | `zone`, at least `adjacent` | NOM-251-SSA1-2009, 5.4.2 |
| Raw animal products | Ready-to-eat | `below` | Food Code (FDA) |
| Dry | Wet | `location` or compartments | NOM-251 5.4.1 and 5.4.4; food safety practice |
| Liquid allergen | Whatever doesn't have that allergen | `below` | GCCA |
| Oxidizers (5.1) | Flammables | `zone` | Safe Work Australia |
| Acids | Bases | `location` | Safe Work Australia |
| Level 2 and 3 aerosols | Everything else | "aerosols only" zone | NYC Fire Code ch. 28 |
| Medicine in quarantine or rejected | Saleable | status + "quarantine only" zone | WHO TRS 1025 annex 7 |

### 8.2 Location restrictions

In the same tab (`storage_group.restrict`): a zone or location "only
accepts" (`only`) certain groups or "doesn't accept" (`deny`) others. Examples: the dry
side of the shelf only accepts "Dry"; the food zone doesn't accept
"Chemical". `storage_group.unrestrict` removes it.

### 8.3 Putaway

```mermaid
flowchart TD
  A(["Line received"]) --> B["Strategies in order: fixed slot,<br/>consolidate, lot, empty, any"]
  B --> C["Preferred zones, ABC<br/>and ergonomics"]
  C --> D["Custom putaway rules"]
  D --> E{"Is there a location that passes<br/>all the hard rules?"}
  E -->|yes| F(["Putaway task with<br/>the suggested location"])
  E -->|no| G{"Is overflow configured?"}
  G -->|yes| H(["Suggests the overflow and opens<br/>a notice for the supervisor"])
  G -->|no| I(["Task with no destination and a notice<br/>for the supervisor"])
  F -.->|two steps| J["First to staging,<br/>then to its place"]
```

Settings (section 7) that decide where received goods are suggested to go:

1. **Strategies in order** (`inbound.putaway_strategy`): `fixed_location`
   (its slot), `consolidate` (where there's already some of the same item),
   `consolidate_lot` (where there's already some of the same lot), `empty_location`,
   `any_location`.
2. **Preferred zones** by item, class or owner (`inbound.putaway_zone_codes`)
   and by group (the group's preferred zones).
3. **ABC by zone** (`inbound.putaway_abc_zones`).
4. **Ergonomics** (`inbound.putaway_ergonomics`): heavy items (≥
   `location.heavy_item_kg`, 23 kg) to the lowest spot; bulky ones (≥ 0.5 m³) to the
   floor; class A to the golden zone (70 to 140 cm from the floor, from waist to
   shoulders).
5. **Heavy items never above X cm or level N**
   (`location.heavy_max_floor_height_cm`, `location.heavy_max_level`) and the
   other safety standards (section 2.11): putaway never suggests a
   location that breaks them, and it counts what's already on its way to each location
   (suggested putaways not yet confirmed).
6. **Filling** (`inbound.putaway_fill_preference`): partially full ones
   first, or empty ones first.
7. **Overflow and two steps**: `inbound.putaway_overflow_location`,
   `inbound.putaway_two_step` with `inbound.putaway_staging_location`.

To see what the system would suggest without moving anything: `view.putaway_preview`.

### 8.4 Rotation

```mermaid
flowchart TD
  A(["Allocate an order"]) --> B["Strategy: FIFO, FEFO,<br/>LIFO, FMFO or LOT"]
  B --> C["Minimum shelf life: the strictest<br/>between setting and customer"]
  C --> D["Held lots and those that don't<br/>qualify are skipped"]
  D --> E(["Lot allocated"])
  E -.->|pick another lot| F{"Has pick.rotation_override?"}
  F -->|no| G["Rejected"]
  F -->|yes| H(["Accepts with a reason and<br/>it's recorded in the log"])
```

`outbound.allocation_strategy`: **FIFO** (receipt date), **FEFO**
(expiration), **LIFO** (most recent receipt), **FMFO** (manufacturing
date) and **LOT** (lot code, ascending). Per customer:
`customer.rotation_set` (strategy, days and minimum % of shelf life; the strictest
minimum shelf life between setting and customer wins).

Picking out of rotation: the system rejects it; a supervisor with the
`pick.rotation_override` permission accepts it with a reason, or reallocates beforehand with
`allocation.force_lot`. Held lots, the minimum shelf life and the
lot the customer asked for are never skipped. The `view.rotation_overrides` log says who,
when, which lot was due and which one was taken.

### 8.5 Full example: mixed store with perishables and non-perishables

A convenience store or the storeroom of a shopping center stores groceries, dairy and
cleaning products in the same rack.

1. Groups: `SECO` (moisture), `HUMEDO` (moisture), `QUIMICO` (chemical),
   `ALIMENTO` (food_safety).
2. Assign: `ALIMENTO` to the Groceries family and the Dairy class; `SECO` to
   the Groceries family; `HUMEDO` to Dairy; `QUIMICO` to the Cleaning family.
   Tomatoes (in Groceries) have `SECO` removed and `HUMEDO` added.
3. Rules: `QUIMICO` ↔ `ALIMENTO` = `adjacent` in the warehouse (not even in the same
   column, because of drips); `SECO` ↔ `HUMEDO` = `location`.
4. Shelf R-01 is split into `S:SECO, H:HUMEDO`.
5. Rotation: FIFO in the warehouse, FEFO with a 3-day minimum in the
   perishables class (section 7.2).

Result on the floor: moving bleach to a shelf above the rice is
rejected with the rule's name; in another rack with no food, it goes through.

---

## 9. Custom rules

![Custom rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true)

Every warehouse has rules that no system ships with: "bleach never
above the rice", "chain X only gets lots with 60 days of shelf life left",
"controlled items are scanned twice". almacen-abierto lets you **add them without
coding**, test them against your data before turning them on, and go back to a
previous version.

What a custom rule **can't** do, even if it's misconfigured: skip
the core rules, see or touch another organization or another owner, delete
data, prevent a count or the correction of a human error, or hang the
system (there's no code and no expressions; there are size and time limits).

### 9.1 Custom rule, setting or core rule?

| I need… | Use |
|---|---|
| To change a value that already exists (FEFO instead of FIFO, tolerance, days of shelf life) for an item, class, owner or warehouse | **Settings** (section 7) |
| A standard physical restriction (temperature, hazmat, capacity, mixing, slot, locks) | **Locations** and item master data: the core validates it |
| What's stored next to what | **Storage rules** (section 8) |
| Something of your own that combines data ("customer X only FEFO with 60 days", "adjustments over 20 pieces with approval", "second scan for controlled substances") | **Custom rules** (this section) |
| Something the language can't express (counting, adding up, comparing two fields) | **Rule in code** (9.11) |

### 9.2 The parts of a rule

**When it's checked (hook point):**

| Point | Code | It's checked… | What it can do |
|---|---|---|---|
| Movement into a location | `location.validate` | on every movement into a location | block, require approval, ask for data, warn, allow |
| Putaway suggestion | `putaway.suggest` | when suggesting where to take received goods | prefer or exclude zones, levels, types, uses, aisles or locations |
| Allocation order when picking | `allocation.order` | when allocating inventory to an order | rotation (FIFO, FEFO, LIFO), minimum days, prefer or exclude locations |
| On receiving | `receive.validate` | receiving, returns, transfers | block, approval, data, warn, allow |
| On picking | `pick.validate` | when confirming a pick | same |
| On packing | `pack.validate` | when adding to, closing or finishing boxes | same |
| On shipping | `ship.validate` | when closing or shipping loads and orders | same |
| On adjusting | `adjust.validate` | adjustments, status or owner changes | same |
| Task assignment | `task.assign` | when a task is created | priority, reserve it for a role, send it to a zone |

**Conditions ("If…")**: each one compares a field with a value; you ask for
*all* or *any* of them to be met. With no conditions, the rule always applies.
Available fields (depending on the point):
- Item: `item.sku`, `item.description`, `item.class`, `item.classes`
  (class and its parents), `item.family`, `item.groups`,
  `item.temperature_class`, `item.hazard_class`, `item.controlled`,
  `item.lot_controlled`, `item.serial_controlled`, `item.weight_kg`,
  `item.volume_m3`, `item.base_uom`, `item.barcodes`, `item.codes`, and any
  custom attribute `item.attr.<nombre>`.
- Lot: `lot.code`, `lot.expiry_date`, `lot.days_left`, `lot.on_hold`.
- Location: `location.code`, `.zone`, `.zone_kind`, `.role`, `.kind`,
  `.aisle`, `.level`, `.level_num`, `.temperature_class`, `.controlled`,
  `.hazmat_approved`, `.units`, `location.contents.skus`, `.classes`,
  `.owners`, `.hazard_classes`, and **what's below and above** in the same
  aisle and rack: `location.below.classes`, `location.above.classes`.
- Source (`from_location.code`, `.zone`, `.role`), `movement.type`,
  `movement.status`.
- Order (`order.number`, `.priority`, `.customer`, `.carrier`,
  `.ship_date`), task (`task.kind`, `task.priority`), `owner.code`,
  `warehouse.code`, `qty`, `time.hour`, `time.weekday` (1 Monday … 7 Sunday),
  `time.date`, `actor.roles`, `actor.kind`, `command.name`, command data
  (`input.<campo>`) and extra data asked for by a rule (`data.<nombre>`).

**Operators**: equal / not equal (`eq`, `neq`), any of / none of (`in`,
`not_in`), greater / less / between (`gt`, `gte`, `lt`, `lte`, `between`),
contains / doesn't contain, starts / ends with, has any of / none of
(`intersects`, `not_intersects` for lists), has a value / doesn't have one
(`exists`, `not_exists`), empty / not empty. Text is compared ignoring
case. If a piece of data doesn't exist, "positive" comparisons give
false and "negative" ones true.

**Actions ("Then…")**: `block`, `require_approval`, `warn`,
`require_field` (with optional `mustMatch`), `allow`, `exclude_locations`,
`prefer_locations`, `rotation`, `min_days_left`, `set_priority`,
`assign_role`, `assign_zone`. Each point only accepts its own. Messages
can include fields in braces: `No cabe {item.sku} en {location.code}`.

**Applies to**: the whole organization, a warehouse, an owner (3PL client or
tenant) or a zone. **Priority**: 1 is checked first. **If the rule
fails when checked**: *ignore it and continue* (it's recorded in the history) or *stop
for safety*.

### 9.3 Create a rule step by step

The full life cycle of a custom rule (9.3 to 9.6):

```mermaid
flowchart TD
  A(["New rule or template"]) --> B["Hook point, If… and Then…"]
  B --> C["Save as draft:<br/>it does nothing"]
  C --> D{"Are the fields, operators<br/>and actions valid?"}
  D -->|no| B
  D -->|yes| E["Simulate against your data: 9.4"]
  E --> F{"Does it affect what you expected?"}
  F -->|no| B
  F -->|yes| G["In testing: only warns, 9.5"]
  G --> H{"A few days without surprises?"}
  H -->|no| B
  H -->|yes| I["Turn on"]
  I --> J{"Does it block, require approval<br/>or ask for data?"}
  J -->|yes| K["Another person approves turning it on"]
  J -->|no| L(["Active"])
  K --> L
  L -.->|Edit| M["New version with a note"]
  L -.->|Go back to a version| N["rule.revert"]
  L -.->|Pause or archive| O["Turned off without being lost"]
```

1. **Administration → Custom rules → New rule**, or choose one of the
   **Ready-to-use templates**.
2. Type a code and name, and choose **When it's checked**.
3. In **If…** add conditions; in **Then…**, actions. "View JSON"
   shows exactly what will be saved.
4. **Save as draft** (`rule.create`). A draft does nothing.

### 9.4 Simulate

1. On the rule, **Simulate** (`rule.simulate`). You can also simulate what
   you have in the editor without saving it.
2. Choose what to run it against: latest movements, commands, receipts, open
   orders or open tasks (up to 500), and optionally a **hand-written
   case** (`item.classes = QUIM`, `location.below.classes = ALIM`).
3. The screen tells you how many records it checked, how many it would affect, which
   items and locations, and in allocation which lot was going out before and which one
   would go out with the rule. **It saves nothing**: everything is rolled back when it finishes.

```json
POST /api/commands/rule.simulate
{ "input": { "code": "CADENA-FEFO", "sample": { "source": "open_orders", "limit": 200 } } }
```

### 9.5 Test in real operation

**Test** (*in testing* status): the rule runs on the floor but only warns: "In
testing, rule X would have blocked: …". Check **History →
What it has done** for a few days. A rule in testing never stops anything.

### 9.6 Turn on, change, go back, pause

1. **Turn on**. If the rule blocks, requires approval or asks for data, another
   person must approve turning it on (setting
   `rules.activation_requires_approval`): it appears in **Approvals**.
2. To change it: **Edit** → new version with a note (`rule.update`).
3. To go back: **History → Versions → Go back to this one** (`rule.revert`).
   Nothing is deleted: every version is kept.
4. **Pause** turns it off without losing it; **Archive** retires it; **Back to draft**
   returns it so you can edit it calmly (`rule.set_status`).
5. Emergency: `rules.enabled = false` on the organization turns off all
   custom rules.

Advanced mode: "Advanced mode (JSON)" allows nested groups
(`{"all": [...]}`, `{"any": [...]}`, `{"not": {...}}`). When saving, the server rejects
a field that doesn't exist, an operator that doesn't work for that field, an
action that doesn't apply at that point, a message with a field that doesn't exist, more
than 6 levels, more than 60 conditions or more than 16 KB, and says what to fix.

### 9.7 How several rules combine

```mermaid
flowchart TD
  A(["A command reaches a point"]) --> B["Core first:<br/>its rules aren't skipped"]
  B --> C["Custom rules by priority"]
  C --> D{"Does any say Allow?"}
  D -->|yes| E(["The following ones stop"])
  D -->|no| F{"The most severe wins"}
  F -->|block| G(["It isn't done"])
  F -->|require approval| H(["Pending in Approvals"])
  F -->|ask for data| I["Screen with the data or 422<br/>rule_needs_data via API"]
  I --> A
  F -->|warn| J(["It's done with a warning"])
  C -.->|the rule fails or takes<br/>more than 300 ms| K["Ignored or stopped,<br/>depending on its onError"]
```

- They're checked by priority (1 first; with equal priority, by code).
- In validations, the most severe wins: **block** > **require approval** >
  **ask for data** > **warn**, with the message of the first rule with that
  severity.
- **Allow** stops the following ones: it's useful for exceptions (priority 10
  "MUESTRAS-01 allows everything", priority 20 "fragile items don't go on the floor").
- In putaway and allocation, exclusions add up, preferences are
  applied in order, rotation is set by the first rule that states it, and for
  minimum days the strictest one wins.
- In tasks, the first rule that sets priority, role or zone wins.

**Ask for extra data**: `require_field` stops the command until
`data.<nombre>` or a command field (`input.temperatureC`) is entered. On the
RF terminal a screen appears with what it's asking for; via API the response is
`422` with `error.code = "rule_needs_data"` and it's resent with
`"ruleData": {"segundo_escaneo": "..."}`. With **Must match**
`item.codes`, you get the double scan.

**Engine safety**: closed catalog (no user code or regular
expressions); 16 KB, 6 levels, 60 conditions, 10 actions and 2,000
steps per rule; maximum time per point `rules.eval_budget_ms` (300 ms);
they run after the core; counts, corrections and voids are never
blocked. Permissions: `rule.create`, `rule.update`, `rule.set_status`,
`rule.revert`, `rule.simulate` (administration); `view.rules`, `view.rule`,
`view.rule_events`, `view.rule_catalog` (supervisors).

### 9.8 Included templates

They're created from the screen or with `rule.create_from_template` (they start as
drafts):

| Template (`template`) | Point | Parameters | Industry |
|---|---|---|---|
| `quimicos_sobre_alimentos` | Movement | `chemicalClass`, `foodClass` | Mixed store, groceries |
| `no_mezclar_clases` | Movement | `classA`, `classB` | Food, shopping center |
| `fragil_no_en_piso` | Movement | `attribute`, `floorLevel` | E-commerce, glass |
| `cliente_fefo_dias` | Allocation | `customerCode`, `minDays` | Food, pharma |
| `ajuste_mayor_supervisor` | On adjusting | `units` | All |
| `ajustes_fuera_de_horario` | On adjusting | `fromHour`, `toHour` | All |
| `controlado_doble_escaneo` | On picking | — | Pharma |
| `temperatura_al_recibir` | On receiving | — | Food, pharma |
| `pesado_niveles_bajos` | Putaway | `weightKg`, `lowLevels`, `highLevels` | Spare parts, beverages |
| `cliente_urgente` | Tasks | `customerCode`, `priority` | E-commerce 3PL |
| `controlado_solo_rol` | Tasks | `role` | Pharma |

```json
{ "template": "cliente_fefo_dias", "code": "CADENA-FEFO",
  "params": { "customerCode": "CADENA1", "minDays": 60 },
  "scope": { "kind": "warehouse", "code": "ALI" } }
```

### 9.9 Example: mixed store (chemicals never above food)

Classes `ALIM` (parent) with `ALIM-SEC` and `ALIM-HUM`; `QUIM` (1 L chlorine
bleach, degreaser). Template **No chemicals above food**:

```json
{
  "when": { "any": [
    { "all": [ { "field": "item.classes", "op": "contains", "value": "QUIM" },
               { "any": [ { "field": "location.below.classes", "op": "intersects", "value": ["ALIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["ALIM"] } ] } ] },
    { "all": [ { "field": "item.classes", "op": "contains", "value": "ALIM" },
               { "any": [ { "field": "location.above.classes", "op": "intersects", "value": ["QUIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["QUIM"] } ] } ] }
  ] },
  "then": [ { "action": "block", "message": "Químicos y alimentos no van juntos ni con químicos arriba de alimentos: {item.sku} no puede ir a {location.code}." } ]
}
```

Moving the bleach to A-01-02-01 (level 2) when there's rice in A-01-01-01 is
rejected; since `ALIM-SEC` is a child of `ALIM`, it covers all the subclasses.

### 9.10 Example: 3PL e-commerce (rules for a single client)

1. **Fragile items don't go on the floor level**, using the item's `fragil`
   attribute:
   ```json
   { "when": { "all": [ { "field": "item.attr.fragil", "op": "eq", "value": true },
                        { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                        { "any": [ { "field": "location.level_num", "op": "lte", "value": 1 },
                                   { "field": "location.kind", "op": "eq", "value": "floor" } ] } ] },
     "then": [ { "action": "block", "message": "{item.sku} es frágil y {location.code} está a nivel de piso. Súbelo a un nivel más alto." } ] }
   ```
2. **Urgent customer's tasks first** (priority 5).
3. A rule with **Applies to: an owner**: "store X's boxes include a
   gift card" → point *On packing*, condition
   `command.name eq pack.close`, action `require_field` `data.tarjeta_regalo`.
   It only affects that owner.

The pharma, cold chain, fashion and spare parts examples are in their
manuals.

### 9.11 Rules in code (for programmers)

When the language falls short, the rule is written in TypeScript in the local layer, with
the same hook point, the same actions and the same safeguards (what
it returns is validated; if it throws an error, its `onError` applies; it runs after
the core).

```ts
// apps/server/src/local/ejemplo-regla.ts (summary)
registerCodeRule({
  code: 'local.max_skus_surtido',
  name: 'Máximo 2 artículos distintos por ubicación de surtido',
  hook: 'location.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get }) {
    if ((await get('location.role')) !== 'pick') return null;
    const sku = (await get('item.sku')) as string;
    const skus = (await get('location.contents.skus')) as string[];
    if (skus.includes(sku) || skus.length < 2) return null;
    return [{ action: 'block', message: `La ubicación ya tiene ${skus.length} artículos distintos.` }];
  },
});
```

1. Copy `src/local/ejemplo-regla.ts` and change it.
2. Add it to `loadLocalModules()` in `src/local/index.ts`.
3. Test it as in `test/reglas-propias.test.ts` ("rule in code").
4. It appears on the screen as an "In code" rule (read only).

For storage rules there's also `registerDestinationRule`,
`registerPutawayRanker` and `registerAllocationOrder` (see
`docs/procesos/reglas-almacenaje.md` and [`docs/manual-tecnico.md`](../../manual-tecnico.md)).

---

## 10. Custom fields

```mermaid
flowchart LR
  A(["Define a field:<br/>entity, code, type"]) --> B["Dry run"]
  B --> C["Save field"]
  C --> D["Appears in forms,<br/>migration and reports"]
  D --> E{"Valid value?"}
  E -->|required and empty, or<br/>not on the list| F["Rejected"]
  E -->|yes| G(["Saved"])
  C -.->|already has values| H["The type can't be changed;<br/>archiving hides it"]
```

![Custom fields](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/campos.png?raw=true)

Data your operation needs that the system doesn't include, validated like any
other data.

1. **Administration → Custom fields → Define a field**
   (`custom_field.define`).
2. Choose the entity: item, location, owner, partner, order, order
   line, ASN or purchase order, receipt or LPN.
3. Code (lowercase, numbers and underscore, starting with a letter), label,
   type (`text` with a maximum length, `number` with minimum and maximum, `date`, `list`
   with its values, `boolean`), whether it's required, and a help text.
4. **Dry run** and then **Save field**.

How they're used:
- They appear automatically in forms (`item.create`, `location.update`,
  `order.create`...). Via API: `customFields: {"registro_sanitario": "123M2009 SSA"}`.
  A missing required field or a value not on the list is rejected.
- Records without their own screen (an LPN, an order line): **Enter or
  correct a record's values** (`custom_field.set_values`).
- Migration: one column per field, `customFields.<codigo>` (in orders and ASNs,
  `lines.customFields.<codigo>`).
- Report builder: each field is a column with its own filter.
- Rules in code: `wms.custom_values('item', item_id)` in SQL or
  `getCustomValues()` on the server.

Watch out: a new required field is enforced on whatever is created from that moment on;
you can't change the type of a field with values or remove a list value that's in
use; archiving (`custom_field.archive`) hides the field and keeps its values.
Defining is an administration task; entering values is a supervisor task.

| Industry | Entity | Field | Type |
|---|---|---|---|
| Pharma | Item | `registro_sanitario` | text, required |
| Food | Location | `humedad` (dry / wet / refrigerated) | list |
| Spare parts | Item | `numero_parte_fabricante` | text |
| Mixed store | Item | `temporada` (Year-round / Christmas / Back to school) | list |
| 3PL e-commerce | Order | `centro_costos` | text, required |
| Any | Receipt | truck `placas` | text |
| Any | LPN | `tipo_tarima` (American 48 × 40 / European 1.20 × 0.80) | list |

---

## 11. Report builder

```mermaid
flowchart LR
  A(["New report"]) --> B["Source"]
  B --> C["Columns, filters, grouping and sort"]
  C --> D["Preview"]
  D --> E{"Over 50,000 rows<br/>or 15 s?"}
  E -->|yes| F["Add filters"]
  F --> C
  E -->|no| G["Save and share with roles"]
  G --> H(["Download Excel or CSV"])
```

![Report builder](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

1. **Administration → Report builder → New report**.
2. Source: inventory, movements, orders, order lines, tasks,
   receipts, counts or 3PL billing.
3. Columns (including your custom fields), **Filters** (equals,
   contains, starts with, greater/less than, between, is one of, empty), **Group and
   total** (count, sum, average, minimum, maximum) and sort order.
4. **Preview**, and **Save and share** with a name and roles
   (`report.save`).
5. **Download Excel** ("Data" sheet and "Report" sheet with the filters used) or
   **Download CSV**.

Example (food): Inventory source; columns Location, SKU, Lot,
Expiration date, Days to expiration, Quantity; filter "Days to expiration less than or equal
to 30"; sorted by Expiration date. Save as "Upcoming expirations" and share
with Supervisors.

Security: no SQL is written; each person only sees their own warehouses and owners; a cap
on rows `report.max_rows` (50,000) and on time `report.timeout_seconds` (15
s); the CSV protects against formulas. Building requires `report.save`; running shared
ones, `report.run`.

---

## 12. Appearance, themes and RF screens

![Appearance](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

### 12.1 Visual theme

```mermaid
flowchart LR
  A(["Customize"]) --> B["Apply to: organization<br/>or one warehouse"]
  B --> C["Ready-made theme, brand, colors,<br/>font and density"]
  C --> D["Instant preview"]
  D --> E{"Contrast of 4.5:1 or more?"}
  E -->|no| F["Save disabled:<br/>it says which color"]
  F --> C
  E -->|yes| G(["Save appearance"])
  C -.->|SVG logo or over 150 KB| X["Rejected"]
```

1. **Administration → Customize**. In **Apply to**, choose "The whole
   organization" or "Only warehouse X" (each warehouse can look different).
2. **Ready-made themes**: Graphite, Forest, Ocean, Sand, Night, and the industry ones
   Drugstore, Glacier, Runway, Workshop, Construction and Market.
3. **Brand**: the name shown and the logo (PNG, JPEG or WebP up to 150 KB;
   SVG isn't accepted because it can carry code).
4. **Colors** (primary, accent, side menu, background, cards, text),
   **Font and shape** (typeface, font size 0.85× to 1.6×, corners) and
   **Density** (comfortable for touch screens and gloves, or compact).
5. The **Preview** changes instantly. **Save appearance** saves the
   `ui.theme` setting; if a color can't be read (contrast below 4.5:1, WCAG
   AA), the button is disabled and says which one.

The industry themes are shown in their manuals: [pharma](farmacia.md),
[cold chain](frio.md), [fashion](moda.md) and [spare parts](refacciones.md).

**Theme package (.json file):** on the same page, **Theme package**
loads a file made by a designer or an AI, checks it (contrast, focus,
scanner sizes, notices) and offers **Try on this device only** or
**Save package for everyone** (`ui.theme_package` setting). How to make one and what
can be changed: [themes manual](../temas.md).

### 12.2 RF screens without breaking the flow

```mermaid
flowchart LR
  A(["RF screens"]) --> B["Reorder, texts, default<br/>values, hide, More details"]
  B --> C["Validate"]
  C --> D{"Does it hide required data with no<br/>value, or invent a field?"}
  D -->|yes| E["Rejected with the reason"]
  E --> B
  D -->|no| F(["Save: the scanner uses it"])
```

On the same page, **RF screens** (`ui.rf_variants`, by organization or
warehouse): reorder steps, change texts, set default values, hide
optional steps and require scanning. **Validate** before **Save**. A
variant that hides required data with no default value, or that
invents a field, is rejected.

```json
[ { "flow": "pick", "title": "Surtir (solo escaneo)", "requireScan": true,
    "steps": [ { "field": "sku" }, { "field": "locationCode" }, { "field": "lotCode", "hidden": true } ] } ]
```

A variant can also send an optional step behind **More details**
(`"extra": true`) or bring it into the normal path (`"extra": false`), and change the
message the scanner shows at the end (`"done"`, with `{campo}` for what was
entered, `{task.campo}` for the task and `{result.campo}` for what the
server returned; whatever is inside `[ ]` is left out if a value is missing). Required
data can't go behind **More details**.

```json
[ { "flow": "move", "done": "Listo: {qty} de {sku} a {toLocationCode}.",
    "steps": [ { "field": "lotCode", "extra": true } ] } ]
```

### 12.3 Scanner shortcuts (fewer screens and keystrokes)

```mermaid
flowchart LR
  A(["Flow step"]) --> B{"Does a shortcut skip it?"}
  B -->|doesn't apply to the item, quantity 1,<br/>only one option, GS1| C["Answered automatically"]
  B -->|no| D["It's asked"]
  C --> E(["The server validates it anyway"])
  D --> E
  A -.->|no network| F["Every step is asked"]
```

`ui.rf_speed` (by organization or warehouse, and by flow) decides which steps are
skipped automatically. None of them removes validations: the server checks everything anyway. The
table of screens and keystrokes for each flow, before and with the shortcuts, is in the
user manual (section 6.3).

| Shortcut | What it does | Default |
|---|---|---|
| `skipIrrelevant` | Lot, expiration date, serial, actual weight and temperature only if the item uses them; in picking, the lot only if the task has one; the reason for a location change only if another one was scanned; in inspection, the quantities only if the decision is partial. | yes |
| `extrasOnDemand` | Exception data (damage, unit, LPN at receiving, notes, condition) behind the **More details** button. | yes |
| `gs1` | A GS1-128 label fills item, lot, expiration date, serial and quantity (and the SSCC as LPN) from one scan. | yes |
| `qtyOneAuto` | If the task asks for 1 piece, scanning the item is enough. | yes |
| `skipPrefilledQty` | Accepts the task's quantity with no screen; a partial quantity goes through **More details**. | no; yes in Put away |
| `autoSingleChoice` | A choice with only one option is answered automatically (confirmations never are). | yes |
| `chainNextTask` | When a task is finished, the next one on the route is taken. | yes |

```json
{ "chainNextTask": true,
  "flows": { "pick": { "qtyOneAuto": false }, "putaway": { "skipPrefilledQty": false } } }
```

Examples: in pharma, where every piece is confirmed, turn off `qtyOneAuto` for
Pick; if in your operation people choose the order of their tasks, turn off
`chainNextTask`. Without a network, the scanner can't ask what the item uses,
so it asks every step.

### 12.4 Terminal without a network

```mermaid
flowchart LR
  A(["The signal drops"]) --> B["Local copy of flows and tasks"]
  B --> C["What's entered stays in the queue<br/>with its idempotency key"]
  C --> D["The network returns: it's sent automatically"]
  D --> E{"Did someone else take the task?"}
  E -->|no| F(["Applied exactly once"])
  E -->|yes| G(["Conflict: review with the supervisor"])
```

The terminal (PWA) keeps a copy of the flows and of the assigned tasks. If
the signal drops, the operator keeps going: what they enter stays in the
device's queue (**You → Not sent**) with its idempotency key and is sent automatically
when the network returns, without duplicates. If someone else took the same task,
"Sync conflict" appears, no inventory is moved, and it stays in Not sent to be
reviewed with the supervisor.

### 12.5 Flow designer: see and change the scanner flows

In the **Flow designer** menu (permission `view.flows` to view, `flow.edit`
to save drafts and `flow.publish` to publish), each scanner flow is
shown as a diagram: from top to bottom, the start, each screen, the
command that's sent and the green confirmation. Under each screen you can see whether it
can be skipped, whether it only appears under a condition, whether it's behind **More details**,
or whether it's compared with the task. The diagram comes from the same engine that runs the
scanner: what you see is what happens on the floor.

```mermaid
flowchart TD
  A(["Flow designer"]) --> B["Choose the flow and the level:<br/>organization or warehouse"]
  B --> C["Add, remove, move or set up steps"]
  C --> D["It's checked automatically as you edit<br/>(flow.validate)"]
  D --> E{"Are there errors?"}
  E -->|yes| F["They're flagged on the step<br/>with the reason"]
  F --> C
  E -->|no| G["Dry run with test data<br/>(saves nothing)"]
  G --> H["Save draft<br/>(the scanner doesn't change)"]
  H --> I{"Are there warnings?"}
  I -->|yes| J["I reviewed the warnings"]
  I -->|no| K
  J --> K{"Does the setting require approval?"}
  K -->|yes| L["Another person approves<br/>in Approvals"]
  K -->|no| M
  L --> M(["Published: the scanner uses it<br/>and its documentation is regenerated"])
  M -.->|something went wrong| N(["Versions → Go back to this one<br/>or Go back to the built-in one"])
```

What you can do on each step of the diagram:

- **+ Add step** between two steps: you choose the command field (the list already
  says which ones are required), the text the person sees and the type
  (scan, number, text, date or choice).
- **Move up** and **Move down** move the step (you can also drag it). With the
  keyboard: Tab to the button and Enter; the screen reader announces the new
  position.
- **Set up**: whether it can be skipped, suggested value, when it's asked (for
  example "if the item uses lots" or "if the damaged quantity is greater than
  zero"), compare with or suggest from the task, behind **More details**, enter
  twice, and a **validation on the scanner** (format with a regular
  expression, minimum, maximum, maximum length and the message if it fails).
- **Remove**.
- At the top: the name on the scanner, the icon, **the command it calls at the end**
  (from the registered ones that can be used from the scanner), the message at the
  end, require scanning, hide the flow, and the **custom rules** this flow
  uses.

What it checks before saving (each problem says which step it's on):

| Check | Example of what it stops | Level |
|---|---|---|
| Every field the command asks for is entered or has a value | Removing "Scan the destination location" from Move | error |
| The command knows every field | A "cart" step in Move | error |
| Types and values as the command checks them | Quantity as text; a "half" option where it only accepts loaded or empty; an invalid suggested value | error |
| No unreachable steps and no loops with no way out | A step that depends on "damaged > 0" placed before the damaged quantity is entered | error |
| Scans that are physical validation | Giving a default value to "Scan the location" in Pick | error, unless you mark it in **Removed scans** with the reason |
| Step count | One more required step in Move goes from 4 to 5 screens | warning |
| Hooked custom rules | An "On picking" rule in the Move flow; a paused rule | error or warning |
| Clashes | Another flow with the same name in the warehouse; someone saved another version while you were editing; a Customize variant for the same flow; warehouses with their own design | error or warning |

**Dry run**: type what the person would enter and tap **Dry run**. You see
the screens that would appear (which ones are answered automatically and which are skipped)
and what the server would answer when the command is sent, without saving anything
(`flow.rehearse` uses the bus's `dryRun`). For flows with a task, enter the
id of a test task; for receiving, the id of the open receipt.

**Versions**: each save is a new version; nothing is deleted. Publishing
retires the previous version. **Go back to this one** publishes an old version
again (as a new version, so the history reads in order) and **Go back to
the built-in one** retires the published one. What's published for a warehouse overrides
the organization's, and that overrides the built-in one. If the flow had a
variant in Customize (12.2), it stops applying while there's a published
design.

If you want another person to approve publishing or going back, turn on the
`flows.publish_requires_approval` setting (section 6).

**Step-by-step wizard**: for non-technical people. Four steps with
simple questions (which flow, what you want to do, the details, and review).
What it builds is saved as a draft; it's published from the editor.

**Documentation**: the **Documentation** tab gives the page for the flow that's
running today (screens, notes and Mermaid diagram). It's generated automatically on publishing;
copy it to your internal manual. The built-in flows are in the
[flows reference](../../../referencia/flujos-rf.md), generated with the same
engine.

A new flow (for example "Move to quarantine") is created with the wizard
("Create a new flow from this one"): its id starts with `x_` and it takes the
task and the previous step from the flow it's based on.

A guide with a screenshot of each feature (list, diagram, add, move,
check, draft, publish, versions and going back, macros, texts and the
system processes), who can do what, and good practices:
[Designer manual](../disenador.md).

### 12.6 Commands from the screen: macros and texts

In the same Designer:

- **Compound commands (macros)**: chain commands that already exist, in
  order and in a single operation (if a step fails, nothing is left half done).
  Each piece of data in a step is a fixed value, data asked for when it runs, or something
  a previous step returned. They're checked, saved, published and rolled
  back just like flows (`macro.validate`, `macro.save_draft`,
  `macro.publish`, `macro.rollback`) and run with `macro.run` (with a dry run).
  They don't allow commands that delete, archive or adjust, nor ones that require
  approval (inside a macro that approval would be skipped), nor administration or
  security ones. Whoever runs the macro needs the permission for each
  command it calls.
- **Command texts**: change the label, description and help text
  shown in the app (text only, no HTML or links) with
  `command_text.publish`; roll back with `command_text.rollback`. What the
  command does doesn't change.
- **Permissions for each command by role**: these are already changed from **Roles and
  permissions** (section 5.1).

```mermaid
flowchart LR
  A(["Macro"]) --> B["Step 1: existing command<br/>with fixed or requested data"]
  B --> C["Step 2: uses what step 1 returned"]
  C --> D{"Does any step fail?"}
  D -->|yes| E(["Nothing is left half done"])
  D -->|no| F(["Done, in the audit log"])
```

### 12.7 What's changed from the screen and what only from a file

| What | From the screen | Only from a file (code) |
|---|---|---|
| Steps, order, texts, suggested values, conditions and validation of the scanner flows | Flow designer (and the Customize variants) | — |
| Command a flow calls | Designer, from the registered ones | A new command |
| Scanner shortcuts | Settings (`ui.rf_speed`) | — |
| Business rules without code | Custom rules | Rules that need their own calculations (section 9.11) |
| Table columns, filters and sort order | Saved views (personal and per role) | — |
| Custom fields | Custom fields | — |
| A command's visible label and description | Designer → Command texts | — |
| Chaining existing commands | Designer → Compound commands | New logic, calculations, conditions or loops |
| Permissions by role | Roles and permissions | — |
| Theme and appearance | Customize → Appearance and theme package | New components |
| A command's logic (what it validates, what it moves) | — | The `local` layer (`apps/server/src/local/`) or a new module; see the technical manual 3.3 and 17 |

No code is ever run from the screen: everything that's saved is data that
the server validates against the commands that already exist.

### 12.8 Good practices for rolling out changes

```mermaid
flowchart LR
  A(["Change"]) --> B["In test or dev:<br/>draft and dry run"]
  B --> C["Publish in a pilot warehouse"]
  C --> D["One shift on the floor"]
  D --> E{"Did it work?"}
  E -->|no| F["Go back"]
  E -->|yes| G["Publish for the organization<br/>or take the package to production"]
```

- **Test outside production first.** Design and dry-run in the test
  environment; published designs travel in the configuration package
  (`disenos` section, see the [environments manual](../ambientes.md)).
- **One change at a time**, with a note saying why (it shows up in Versions).
- **Start with one warehouse** and publish for the whole organization once it has
  worked on the floor.
- **Don't remove physical scans** unless you have another way to check that it's
  correct; if you do, the reason is recorded in the audit log.
- **Watch the step count**: each extra screen is paid for on every task.
  Prefer putting rare data behind **More details**.
- **Names**: new flows `x_` + what they do, in lowercase
  (`x_recibir_frio`, `x_mover_a_cuarentena`); macros with a verb and an object
  (`recibir_y_acomodar`); command texts starting with a verb ("Move
  pieces", "Report shortage"). A new name never reuses the name of a
  flow that already exists. Commands in code follow `modulo.accion` in
  English (technical manual 17.1).
- **Turn on approval** (`flows.publish_requires_approval`) when several
  people design.

---

## 13. Integrations and migration

![Migration](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/migracion.png?raw=true)

### 13.1 Migration by file

```mermaid
flowchart TD
  A(["Migration: choose the step"]) --> B["Download the template"]
  B --> C["Upload the file"]
  C --> D{"Known columns?"}
  D -->|no| E["Rejected, or save<br/>a column mapping"]
  E --> C
  D -->|yes| F["Create batch and validate:<br/>each row as a dry run"]
  F --> G{"Rows with errors?"}
  G -->|yes| H["Fix the file"]
  H --> C
  G -->|no| I["Apply"]
  I --> J{"Is it opening inventory?"}
  J -->|yes| K["Another person approves"]
  J -->|no| L(["Applied"])
  K --> L
  L -.->|Revert, with approval| M(["Reverse movements; archives<br/>and cancels what was loaded"])
```

**Data → Migration**. Order: warehouses → owners → partners → classes → zones →
locations → items → replenishment rules → opening inventory → ASNs →
orders (`view.import_plan`).

1. Download the step's Excel or CSV template (it comes from the same schema that validates
   the command, so it never gets out of sync).
2. Upload the file; unknown columns are rejected. If your file has other
   headers, save the mapping with `import.column_map_save` to reuse it.
3. **Create batch and validate** (`import.create`): each row runs as a dry run.
4. **Apply** (`import.apply`); the opening inventory is approved by another person.
5. **Revert** (`import.revert`, with approval): returns inventory with
   reverse movements, archives items and locations, and cancels orders.

Details: [`docs/migracion.md`](../../migracion.md).

### 13.2 External systems

```mermaid
flowchart TD
  A(["endpoint.create: signature and name<br/>of the secret's variable"]) --> B["mapping.publish and mapping.test"]
  B --> C["webhook.subscribe"]
  C --> D(["Messages arrive"])
  D --> E{"Valid signature and new message?"}
  E -->|no| F["Rejected, or returns<br/>the original result"]
  E -->|yes| G{"Is there a mapping and master data?"}
  G -->|no| H["Needs review"]
  H --> I["Fix the mapping or create the record<br/>and reprocess"]
  I --> G
  G -->|yes| J(["Runs a command"])
```

![Integrations](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/integraciones.png?raw=true)

1. `endpoint.create`: code, name, whether it requires a signature, and the **name of the
   environment variable** where the secret lives (`secretEnv`; the secret never
   goes in the database or the repo), API key and, for EDI, the X12 IDs.
2. `mapping.publish`: how each message type is converted into a command
   (versioned); `mapping.test` tries it with an example. Ready-made EDI:
   `mapping.install_x12_defaults` (940 order, 943 advance ship notice).
3. `webhook.subscribe`: where to send each event, in JSON or X12 (944, 945,
   856, 846).
4. **Data → Integrations** shows each message with its status and the command
   it generated; a failed one is reprocessed (`integration.reprocess`) after
   fixing the mapping or creating the item.

Details: [`docs/integraciones.md`](../../integraciones.md).

### 13.3 External devices: register, test and rotate the token

```mermaid
flowchart TD
  A(["device.register: warehouse, code,<br/>type and protocol"]) --> B{"Does the configuration include<br/>passwords or keys?"}
  B -->|yes| X["Rejected: they go in the gateway"]
  B -->|no| C["aad_ token shown once:<br/>copy it to the gateway or device"]
  C --> D["Test: up to 10 s"]
  D --> E{"Result"}
  E -->|responded| F(["Connected"])
  E -->|didn't pick it up| G["Check the gateway is on<br/>and the token is correct"]
  E -->|device's reason| H["Deal with it: for example<br/>no labels"]
  G --> D
  H --> D
  F -.->|token seen or gateway change| I["Rotate token, with or without grace"]
  F -.->|sorter, robot or late confirmation| J["Exception: deal with it and close"]
  F -.->|retired| K(["Archive: token stops working,<br/>orders canceled"])
```

A **device** is anything that connects to the WMS from outside the app: fixed or
ring scanner, label printer, scale, RFID reader, conveyor or sorter,
voice system, light module (pick-to-light) or robot fleet. Registering them
is an administration task (permission `device.manage`); supervisors can see them and
deal with their exceptions (`device.view`, `device.resolve`).

**Register a device** (`device.register`):

1. Choose the **warehouse**, a short **code** (for example `BAS-EMP-01`) and a
   name the floor staff will recognize ("Packing table 1 scale").
2. Choose the **type** (scanner, printer, scale, RFID, conveyor, sorter, voice,
   lights, robots or other) and **how it connects** (protocol: TCP, serial, MQTT,
   OPC UA, Modbus TCP, HTTP, VDA 5050…). If you don't know the protocol, the
   device's vendor or the gateway technician can tell you.
3. Configuration: only connection data that isn't secret (IP, port,
   lane, mode). **Never** put passwords or keys in it: the system
   rejects them; they go in the gateway's environment variables.
4. Optional: **assigned operator** (a ring scanner or the scale at their
   table send what they read to that person's scanner), **station** (the
   location where it is, for example `PACK-01`) and **gateway** (if one gateway
   connects several devices with a single token).
5. When you save, the device's **token** appears (it starts with `aad_`). **It's
   shown only once**: copy it right then to the gateway or the device. If
   it's lost, it can't be recovered: rotate it.

**Test.** The **Test** button on the Devices screen (and step 5 of the
wizard) sends a test order (`device.test`) and waits up to 10
seconds for the response: "The device responded: it's connected", or it tells you if it didn't
pick it up (check that the gateway is on and has the correct token), if it
received it but didn't answer, or the reason the device gave (for example, a
printer "no labels"). A printer test asks for its status; it doesn't
print.

**Rotate the token** (`device.rotate_token`): when you change gateways, someone
saw the token, or on a schedule (recommended: every 6 months). With
`graceMinutes: 0` the old token stops working instantly; with, for
example, `graceMinutes: 30` the old one keeps working for half an hour so you can switch it without
stopping operations. The new one is also shown only once.

**Which device each place uses** (multi-level settings, section 7):

| Setting | What it's for | Where it's set |
|---|---|---|
| `devices.print_on_pack_close` and `devices.label_printer` | Print the label when closing the box, and on which printer | warehouse, zone, station (location) or owner |
| `devices.sorter` and `devices.sorter_lanes` | Outbound sorter and lane per carrier (`{"DHL": "3", "*": "9"}`; with no lane it goes to `EXC`) | warehouse or zone |
| `devices.light_module` | Lights that turn on when picking is released | zone or location |
| `devices.robot_fleet` | Robots that do the replenishment, putaway and movements leaving that zone | warehouse or zone |
| `devices.ack_timeout_seconds` | How long to wait for a device to confirm an order (120 s by default) | organization or warehouse |

**Exceptions.** If the sorter couldn't divert a box, a robot reports an
error, or a device didn't confirm an order in time, an exception appears in
`view.device_exceptions` (and the `device.alert` event, to notify by webhook).
Deal with it and close it with what was done (`device.exception_resolve`).

**Activity.** `view.device_activity` shows each event received and each
order (queued, sent, confirmed, expired) with its result. It's append-only:
nobody can change or delete it.

**Retire a device** (`device.archive`, with a reason): the token stops working
instantly and its pending orders are canceled. Nothing is deleted.

**RFID tags on pallets.** For an RFID portal to recognize a whole pallet,
write its EPC to the LPN with `lpn.epc_set`. Items with an
SGTIN-96 tag are recognized automatically by their GTIN (the same barcode as the
item).

### 13.4 External devices from the screen (scanners, printers, scales, RFID, conveyors, voice, lights, robots)

```mermaid
flowchart LR
  A(["Data → Devices → Connect"]) --> B{"How does it connect?"}
  B -->|keyboard, USB or ring| C["In the scanner's browser,<br/>with nothing installed"]
  B -->|printer, network scale,<br/>RFID, conveyor, voice, robots| D["Wizard: register and<br/>gateway.yaml ready"]
  B -->|another brand's system| E["Devices API with its token"]
  D --> F["Test"]
  E --> F
  F --> G(["Status: connected,<br/>no signal or archived"])
```

**Data → Devices** (query `view.devices`). What each action does is
in 13.3; here, where it is on the screen.

- **Connect a device** opens a five-step wizard designed for
  non-technical people: what it is, how it connects (simple questions that choose
  the protocol), minimum data, register (the token is shown only once and,
  if the device uses a gateway, the `gateway.yaml` block ready to copy) and
  test. The full guide, with what to check when something fails, is in
  [Connect a device](../equipos/conectar-un-equipo.md). Scanners that act as a
  keyboard, USB (WebHID) or ring (Web Bluetooth) scanners and USB scales
  (WebSerial) connect in the browser of the scanner or computer, with nothing
  installed; the rest go through the gateway
  ([devices manual](../equipos/README.md)) or, if they're another
  brand's systems, through the devices API with their token.
- The list shows each device's **status** (*connected* if it sent a signal in
  the last 2 minutes, *no signal*, *in the browser*, *archived*) and its
  last signal. **View** opens the details with **Test**, **Rotate token**,
  **Archive** and the **recent activity** (`view.device_activity`): what
  the device sent and the orders it received, with their result.

Permissions: `device.view` to see the screen and the activity (the
supervisor role has it); `device.manage` to connect, test, rotate the token and archive
(administration). Testing without being able to rotate or archive isn't a separate permission:
if a shift supervisor needs to test devices, ask administration to do
it, or give them `device.manage` knowing they'll also be able to rotate and archive.

### 13.5 Terminal mode: scanners with a VT100/VT220 emulator (SSH or telnet)

Many rugged or older-model scanners don't run a browser:
they come with a **terminal emulator** (VT100/VT220, over telnet or SSH) with
20×16, 16×8, 40×8 or 80×24 character screens and a physical keypad. For
them there's **terminal mode**: a separate service that talks to the WMS like
any other client and shows them **the same flows** as the browser
scanner. You don't have to choose: both ways coexist and each scanner uses the
one it can.

- **The same flows.** The terminal reads the flows from `view.rf_flows` (the
  built-in ones, with your changes from **Customize → RF screens** and the ones you
  publish in the **Flow designer**) and decides each step with the same
  engine as the browser scanner. A new flow appears when you go back to the menu.
- **The same validations.** Every command goes through the server with permissions,
  custom rules (including those that ask for extra data), audit and
  approvals. There are no shortcuts: the terminal is just another client.
- **No duplicates.** Each command carries its idempotency key. If the
  signal drops mid-task, the session is saved and the person picks it up when signing
  back in; a command left without a response is retried with the same key.

```mermaid
flowchart LR
  P1["Scanner with a<br/>VT100/VT220 emulator"] -->|"Encrypted SSH, port 2222"| T["Terminal service<br/>(terminal Docker profile)"]
  P2["Old scanner without SSH<br/>(isolated network only)"] -.->|"Unencrypted telnet, off by default"| T
  T -->|"HTTP API: sign in, queries<br/>and commands with idempotency"| W["WMS server"]
  B["Scanner with a browser (PWA)"] -->|"HTTPS"| W
  W --> DB[("Database")]
```

**1. Turn on the service.** With Docker Compose:

```bash
docker compose --profile terminal up -d
docker compose logs terminal   # shows the host key fingerprint
```

Without the `terminal` profile nothing starts and no variable is required. The
first time, the **SSH host key** is created in the `terminal-llaves` volume.
Write down the **fingerprint** shown in the log (`SHA256:…`): the first time
a scanner connects, its emulator will show that fingerprint for you to accept.
If one day the scanner warns that the fingerprint changed and nobody changed the key, don't
continue: it could be a device impersonating the server.

Without Docker: `pnpm --filter @almacen/terminal start` with the variables below
(`TERMINAL_API_URL` points to the WMS).

**2. Set up the scanner.** In the scanner's terminal emulator:

| Setting | Value |
|---|---|
| Protocol | **SSH** (SSH2). Telnet only if the scanner has no SSH (see below). |
| Host | The address of the server where the terminal service runs |
| Port | `2222` (or whatever you set in `TERMINAL_SSH_PUERTO`) |
| SSH user | Anything; or the **screen profile**: `20x16`, `16x8`, `40x8` or `80x24` |
| SSH password | Empty, unless you define `TERMINAL_SSH_CLAVE` (a password shared by the devices) |
| Terminal type | VT100 or VT220 |
| Character set | ASCII (or UTF-8 if you turned on accents) |
| Scanner | Keyboard mode with an Enter (CR) suffix. The GS-128 GS separator is respected. |

The person then signs in **with their WMS username and password** on the
terminal screen, just like in the browser. The SSH layer only encrypts; if
you want one more barrier so no outsider reaches that screen, define
`TERMINAL_SSH_CLAVE`. A user with a second factor (MFA) types their
6-digit code on the terminal; a mandatory password change is done once
in the browser.

**3. Screen size.** With `TERMINAL_PERFIL=auto` (the default), the size the
scanner reports is used (SSH sends it when connecting; telnet with NAWS) and,
if it doesn't report one, 80×24. If a scanner reports its size wrong, set it with the
SSH user (`20x16`, `16x8`, `40x8`, `80x24`) or for all of them with
`TERMINAL_PERFIL`. The screen only sends what changes: a keystroke is about 15
bytes and a step change about 80 to 120, which helps on slow links.

**4. Keys.** By default: F1 help, F2 skip, F3 back, F4 exit, F5 more
details, F6 exceptions, F7 language, F9 finish count or close receipt, Ctrl-X
cancel and Ctrl-L redraw, with Ctrl shortcuts for scanners without function keys (table
in the [user manual, 6.4](../usuario/estandar.md#64-scanners-with-a-terminal-screen-text-mode)).
VT100 (`ESC O P`), VT220 (`ESC [ 11 ~`) and Linux console function keys
are accepted. To change them:

```bash
TERMINAL_TECLAS="salir=F10,Ctrl-E;ayuda=F1"
```

Whatever you don't mention stays the same. The service won't start if a key is
repeated, if it's one the terminal uses (Enter, Tab, Delete, Ctrl-S and Ctrl-Q
for pause) or if `salir` is left without a key.

**5. Telnet (not recommended).** Telnet sends everything **unencrypted**, passwords
included. It comes **turned off**. Turn it on only for scanners that don't have SSH, and
only on an isolated network (a scanner VLAN with no route to other networks):

```bash
TERMINAL_TELNET=true
TERMINAL_TELNET_PUBLICAR=0.0.0.0:2323   # by default it only listens on this computer
```

When it starts with telnet turned on, the log warns with *ATENCION: telnet esta
ENCENDIDO* ("WARNING: telnet is ON"). Plan to replace those scanners with ones that have SSH.

**6. Limits and timeouts.** All terminal-mode scanners reach the WMS
from the terminal service's address, so the WMS sees them as one:

- Raise `RATE_LIMIT_PER_MINUTE` (600 per minute per address by default): about
  30 per active scanner. With 40 scanners, 1200.
- Raise `LOGIN_RATE_LIMIT` (20 sign-ins every 15 minutes per
  address by default): at shift change, many people sign in at once. With 40 people, 60.
- Protection against password guessing isn't lost: the terminal service
  limits failed attempts **per scanner** (`TERMINAL_INTENTOS_MAX`, 10 every
  15 minutes), drops a connection after 5 failures, and the WMS still locks the
  account after several attempts.

| Variable | Default | What it does |
|---|---|---|
| `TERMINAL_SSH_PUERTO` | 2222 | SSH port |
| `TERMINAL_PERFIL` | auto | `auto`, `20x16`, `16x8`, `40x8` or `80x24` |
| `TERMINAL_ACENTOS` | false | `true` sends accents and ñ (UTF-8); ASCII only by default |
| `TERMINAL_IDIOMA` | es-MX | Language the scanner starts in, before anyone signs in: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT` or `de`. When someone signs in, it switches to the language in their account (or the platform's, see [5.7](#57-platform-language-and-each-persons-language)). Each person changes it with F7, and it's saved to their account. In Chinese and Japanese the screen is sent in UTF-8 even if `TERMINAL_ACENTOS` is off |
| `TERMINAL_SONIDO` | true | Beep (BEL) on errors and warnings |
| `TERMINAL_INACTIVIDAD_MIN` | 10 | Minutes without keystrokes before closing the connection (0 = never) |
| `TERMINAL_RETOMA_MIN` | 30 | Minutes the task in progress is kept if the signal drops; after that the task is released and the session is closed |
| `TERMINAL_INTENTOS_MAX` | 10 | Failed sign-in attempts per scanner every 15 minutes |
| `TERMINAL_TECLAS` | (empty) | Key changes |
| `TERMINAL_SSH_CLAVE` | (empty) | SSH password shared by the devices (optional) |
| `TERMINAL_SSH_LLAVE` or `TERMINAL_SSH_LLAVE_ARCHIVO` | file in the volume | Host key: as text (secrets manager) or a file outside the repository |
| `TERMINAL_TELNET` | false | Turns on telnet (unencrypted) |
| `TERMINAL_TELNET_PUBLICAR` | 127.0.0.1:2323 | Where Docker publishes the telnet port |

**Before going live.** Terminal mode has **only been tested with simulators**: a
test SSH client that asks for 20×16 and 80×24 screens, and a 16×8 telnet client
with NAWS, against the real server. Before using it on the floor, test with
each scanner model: that it accepts the key fingerprint, that the screen size
shows in full, that the F1, F3 and F4 keys (or their Ctrl equivalents) work,
that the scanner sends Enter at the end, and that a GS1-128 label fills lot and
expiration date. Write down in the change log which profile and which keys each
model uses.

---

## 14. 3PL billing

```mermaid
flowchart LR
  A(["billing.rate_set: rates per client<br/>with a start date"]) --> B["Choose client, warehouse and period"]
  B --> C["billing.run"]
  C --> D["Comes from the movement ledger<br/>and the daily inventory snapshot"]
  D --> E(["Billing"])
  E -.->|run it again| F["What's already billed isn't repeated"]
  E -.->|new rate| G["Doesn't change what's already billed"]
```

![3PL billing](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cobro.png?raw=true)

1. Rates per client (owner) with `billing.rate_set`: event, rate,
   currency (MXN by default) and the date it's valid from. Events:
   `receive_unit`, `receive_case`, `receive_pallet`, `putaway_unit`,
   `pick_unit`, `pick_line`, `pack_container`, `ship_order`,
   `storage_unit_day`, `return_unit`, `rma_received`, `rtv_order`,
   `vas_task`, `vas_unit`, `kit_unit`, `disposal_unit`.
2. **Analysis → 3PL billing**: choose the client, warehouse and period and run the
   billing (`billing.run`). It can be run several times: what's already billed isn't
   repeated, and a new rate doesn't change what was billed.
3. Billing comes from the movement ledger; daily storage uses each day's inventory
   snapshot. Each user can only bill the owners within their
   scope. To export it: a report builder report with the "3PL billing" source.

---

## 15. Yard and dock doors

```mermaid
flowchart LR
  A(["Areas, slots and doors"]) --> B["Arrival settings: no appointment,<br/>out of hours, seal, dwell time"]
  B --> C["Dock appointments"]
  C --> D{"Does it clash with another appointment<br/>at the same dock door?"}
  D -->|yes| E["Rejected"]
  D -->|no| F(["Scheduled: the gatehouse<br/>validates it on arrival"])
```

![Yard](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

**Yard** (gatehouse and yard driver):
1. Areas with `yard.area_create` (`entry`, `exit`, `parking`, `empty`,
   `wash`) and slots with `yard.slot_create` (refrigerated if applicable).
2. Dock doors with `yard.door_set` (inbound, outbound or both;
   refrigerated).
3. Settings: arrival without an appointment (`yard.walk_in_action`), out of hours
   (`yard.off_window_action`), early and late tolerances
   (`yard.appointment_early_minutes` 60, `yard.appointment_late_minutes` 30),
   seal required for whatever arrives loaded, long-dwell alert (48 h),
   free time before detention (2 h; also per carrier).

**Dock doors** (**Operations → Dock doors**): appointments with `dock.schedule` (dock door,
inbound or outbound, time, minutes, carrier, expected equipment and seal).
Schedule clashes at the same dock door are rejected. The policy for arrivals without an
appointment at receiving is `inbound.appointment_policy`.

---

## 16. Labor

```mermaid
flowchart LR
  A(["Shifts and indirect<br/>time reasons"]) --> B["Standards by task type"]
  B --> C["Tasks and indirect time<br/>recorded by the floor"]
  C --> D(["Performance by person<br/>and shift against the standard"])
  C -.->|wrong record| E["Void with a reason"]
```

![Labor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

1. Shifts (`labor.shifts`) and indirect time reasons
   (`labor.indirect_reasons`) in Settings.
2. **Analysis → Labor → Standards**: by warehouse and task type
   (`pick`, `putaway`, `count`, `replenish`, `yard_move`…), fixed seconds,
   per unit and per location visited (`labor.standard_set`). The previous one is
   kept for history.
3. The screen shows performance by person and shift against the standard, and
   indirect time (meetings, cleaning, waiting), which the supervisor can
   record or void with a reason.

---

## 17. Security, auditing and backups

![Security](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/seguridad.png?raw=true)

### 17.1 Security

```mermaid
flowchart LR
  A(["Destructive actions in a row"]) --> B{"Over SECURITY_DESTRUCTIVE_MAX<br/>in the window?"}
  B -->|no| C(["Continues"])
  B -->|yes| D["User frozen and alert"]
  D --> E["Review in Security"]
  E --> F{"Legitimate?"}
  F -->|yes| G(["user.unfreeze"])
  F -->|no| H(["Rotate credentials and review:<br/>OPERACION.md"])
```

- **Administration → Security**: unusual activity alerts, frozen
  sessions and API keys. An alert is closed with
  `security_alert.resolve`.
- If someone performs too many destructive actions in a row
  (`SECURITY_DESTRUCTIVE_MAX` in `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`), their
  user is frozen and a notice goes out; it's unfrozen with `user.unfreeze`.
- The app can't delete: check in **Security → Diagnostics**
  (`GET /api/doctor`) that it confirms this.
- Threat model and hardening guide:
  [`docs/seguridad.md`](../../seguridad.md) and `SECURITY.md`.

### 17.2 Auditing

![Audit](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

Every change is recorded in the audit log with who, when, before and after, sealed in
a chain (each record carries the hash of the previous one). In **Administration →
Audit → Verify the chain**, any tampering done directly in the
database is detected. The `auditor` role sees everything and can't change anything.

### 17.3 Backups

```mermaid
flowchart LR
  A(["Daily pg_dump"]) --> B["Copy outside the server"]
  B --> C["Every month: restore into<br/>a test database"]
  C --> D["pnpm check"]
  D --> E{"Chain, balances and permissions OK?"}
  E -->|yes| F(["Tested backup"])
  E -->|no| G(["Investigate before<br/>trusting that backup"])
```

`docker compose --profile backup up -d` runs a daily `pg_dump`. Test
restoring at least once a month:

```bash
createdb almacen_prueba && pg_restore -d almacen_prueba respaldo.dump
DATABASE_URL=postgres://wms_app:...@host/almacen_prueba pnpm --filter @almacen/server check
```

`check` verifies the audit chain, that the balances match the
movements, and that the app can't delete. It also says how many unresolved
errors there are on the Errors screen.

### 17.4 Find an error with the trace code

When something fails, the screen (or the scanner) shows a **Trace code**
below the message, for example `4f3a9c1e`. That code ties together everything
that happened in that action: the command, who did it, how long each step took, the
events and jobs that went out, and the technical error.

```mermaid
flowchart TD
  A(["The person sees an error<br/>with its trace code"]) --> B["They read you the 8 characters<br/>or tap the code to copy it"]
  B --> C["Administration → Errors:<br/>type the code and Search"]
  C --> D{"Did it find it?"}
  D -->|several start the same| E["Choose the full one<br/>from the list"]
  E --> F
  D -->|yes| F["Read Failures and Technical error:<br/>which command, who and why"]
  D -->|no| G(["Check that it's from this<br/>organization and from the last few days"])
  F --> H{"Is it a business rejection?<br/>(no stock, no permission)"}
  H -->|yes| I(["Explain it to the person or<br/>adjust the rule or the permission"])
  H -->|no, it's a failure| J["Check in the table whether it repeats<br/>(count, first and last time)"]
  J --> K["Pass the code to whoever<br/>maintains the system"]
  K --> L(["Once fixed: Resolve,<br/>with a note"])
```

Step by step:

1. Ask the person for the **Trace code** that came with the error. On the
   web it's in small print below the message; tapping it copies the whole code.
   On the scanner it's below the red error. The first 8
   characters are enough.
2. Go to **Administration → Errors** (visible to anyone with the
   `support.view` permission: administration and the **Technical support** role).
3. Type the code in **Trace code** and press **Search**. You can also
   open `/errores?rastreo=4f3a9c1e` directly.
4. Read the details:
   - **Failures**: the command that was rejected and the message the person saw.
   - **Technical error**: the system message when it was a failure (not a
     business rejection).
   - **Commands**: what was run, by whom, and how long it took.
   - **Steps and timing**: how long each part took (prepare, the
     command's rule, save). Useful when the complaint is "it's slow". The steps are
     kept for a few hours in the server's memory; if they're gone, whoever
     installed it can keep them longer with OpenTelemetry
     ([technical manual, 16.2](../tecnico/estandar.md#162-observability)).
   - **Events** and **Jobs**: what went out to other systems afterwards.
5. In the **Grouped errors** table, the same error in the same place is a
   single row with how many times it happened. Filter by **Level**: *Failures* (what
   shouldn't have happened) or *Business rejections* (the system said no on
   purpose: if one repeats a lot, maybe training or a rule
   adjustment is needed). Filter by **Source**: server, worker, web, scanner or device
   gateway (a scanner or printer that won't open).
6. When it's fixed, press **Resolve** and write what was done. If the
   error happens again, the row comes back on its own.

What is **not** saved: what the person typed, passwords, tokens,
emails or phone numbers. The log and the errors are scrubbed before being saved.

---

## 18. How to ask an AI to set up your warehouse

Setting up a warehouse is, at bottom, writing a list of commands with their
data. An AI does it well if you give it three things: **what you have** (your layout and
your products), **what rules you want**, and **the exact catalog** of commands it
can use. You stay in control because everything is dry-run before saving and
anything big requires another person's approval.

### 18.1 Two paths

| Path | What it's for | How |
|---|---|---|
| **Built-in assistant** (Analysis → Assistant → "Propose an action") | One action at a time ("create the refrigerated FRIO zone in TDA") | It proposes **one** command, **dry-runs** it and shows you the result; it saves nothing. You run it in Commands. It's never offered destructive commands or ones for users, roles or keys. It's turned on with `ai.enabled` and the `ai.ask` / `ai.propose` permissions (see [`docs/ia.md`](../../ia.md)). |
| **Assistant chat** (the **Assistant** button on the bar, on any screen) | Asking questions, having it guide you with the manuals, tracing errors, proposing actions and flows, testing scenarios in test environments | Each action is a card with a button; in production it asks you to type CONFIRMAR or another person's approval (`ai.prod_confirmation`). Provider, privacy and limits in **Settings → AI assistant**. Everything is in [the chatbot manual](../chatbot.md), with [screenshots of each feature](../chatbot.md#guide-with-screenshots-each-feature-step-by-step). |
| **External AI** (Claude, ChatGPT, a local model) | The whole initial setup of a warehouse | You ask it for the list of commands in JSON or the Migration templates filled in; you dry-run and apply them. |

### 18.2 Real example: a convenience store's back room

**What you give the AI**: `docs/MAPA.md` (commands and permissions), the list of
settings in this manual (section 7.5) and the table of rule templates
(section 9.8). If it can read files, also `docs/openapi.json` (the exact
schema of each command).

**The message** (copy it and change your data):

```text
You are a WMS implementation consultant. You will set up almacen-abierto
using ONLY the commands in MAPA.md with the exact fields from openapi.json.
Don't invent commands, fields or enum values. If you're missing data, ask.

My warehouse: the back room of a convenience store, code TDA, name
"Trastienda Sucursal Centro", Mexico City.
- Dry goods shelving: 1 aisle (A), 3 racks, 4 levels, 2 positions per level.
- Dairy and cold cuts refrigerator: 1 aisle (F), 1 rack, 3 levels, 2 positions.
- Cleaning products shelving: 1 aisle (Q), 1 rack, 3 levels, 2 positions.
- Receiving dock REC-01, staging PREP-01, returns DEV-01.
Rules:
- Cleaning chemicals never in the same zone as food.
- Dry and wet goods don't share a location.
- Perishables (class PEREC) go out FEFO and aren't picked with less than 3 days of shelf life;
  everything else FIFO.
- Refrigerated goods are received at 0 to 4 °C; out of range is rejected.

Give me a JSON list of { "command": ..., "input": ... } in the order they
must be run, and at the end a table showing which rule each command covers.
```

**What it should return** (an answer checked against the schemas; this is what
a good answer looks like):

```json
[
  { "command": "warehouse.create", "input": { "code": "TDA", "name": "Trastienda Sucursal Centro", "timezone": "America/Mexico_City" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "AND", "name": "Andén", "kind": "dock" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "AND", "code": "REC-01", "role": "receiving" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SAL", "name": "Preparación", "kind": "staging" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "SAL", "code": "PREP-01", "role": "staging" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "DEV", "name": "Devoluciones", "kind": "returns" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "DEV", "code": "DEV-01", "role": "returns" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SECOS", "name": "Anaquel de secos", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "SECOS", "role": "storage", "aisles": ["A"], "racks": 3, "levels": 4, "positions": 2, "kind": "shelf" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "FRIO", "name": "Refrigerador 0 a 4 °C", "kind": "cold" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "FRIO", "role": "storage", "aisles": ["F"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf", "temperatureClass": "refrigerated" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "QUIM", "name": "Limpieza", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "role": "storage", "aisles": ["Q"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf" } },
  { "command": "item_class.create", "input": { "code": "PEREC", "name": "Perecederos" } },
  { "command": "storage_group.create", "input": { "code": "ALIMENTO", "name": "Alimento", "category": "food_safety", "preferredZoneCodes": ["SECOS", "FRIO"] } },
  { "command": "storage_group.create", "input": { "code": "QUIMICO", "name": "Químico de limpieza", "category": "chemical", "preferredZoneCodes": ["QUIM"] } },
  { "command": "storage_group.create", "input": { "code": "SECO", "name": "Seco", "category": "moisture" } },
  { "command": "storage_group.create", "input": { "code": "HUMEDO", "name": "Húmedo", "category": "moisture" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "QUIMICO", "groupB": "ALIMENTO", "separation": "zone", "warehouseCode": "TDA", "note": "NOM-251-SSA1-2009 5.4.2" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "SECO", "groupB": "HUMEDO", "separation": "location", "warehouseCode": "TDA" } },
  { "command": "storage_group.restrict", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "groupCode": "QUIMICO", "mode": "only" } },
  { "command": "storage_group.assign", "input": { "groupCode": "HUMEDO", "targetKind": "item_class", "targetCode": "PEREC" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "TDA", "value": "FIFO" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "FEFO" } },
  { "command": "setting.set", "input": { "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "PEREC", "value": 3 } },
  { "command": "setting.set", "input": { "key": "inbound.require_temperature", "scopeKind": "item_class", "scopeCode": "PEREC", "value": true } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_range_c", "scopeKind": "item_class", "scopeCode": "PEREC", "value": { "min": 0, "max": 4 } } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_out_of_range_action", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "reject" } }
]
```

Notice three things a good answer does and a bad one doesn't: it uses the
exact enum values (`cold`, `refrigerated`, `food_safety`), it respects
the order (the zone before its locations, the class before its settings) and it
explains where each rule comes from. The items and their
`SECO`, `ALIMENTO` and `QUIMICO` groups are left out on purpose: they're assigned once their classes or
families exist, and the AI should say so instead of making them up.

### 18.3 Dry-run and apply what the AI proposed

```mermaid
flowchart TD
  A(["The AI's proposal"]) --> B{"How much is it?"}
  B -->|a few commands| C["Commands: Dry run"]
  B -->|several via API| D["Minimum key and dryRun"]
  B -->|hundreds| E["Migration templates"]
  C --> F{"Does the dry run pass?"}
  D --> F
  E --> F
  F -->|no| G["Fix it or ask the AI<br/>to fix it"]
  G --> F
  F -->|yes| H(["Run"])
  A -.->|custom rules| I["Draft, simulate and in testing:<br/>9.3"]
```

1. **One by one, on screen**: **Administration → Commands**, find the
   command and fill in its form with the values from `input` (lists and
   objects are written in JSON, as in the example). Press **Dry run (no
   save)**; if it passes, **Run**.
2. **All at once, via API**, with an API key with minimum permissions and a short
   expiration (`apikey.create`; never give the AI or a script a
   key with `*`). First as a dry run:
   ```bash
   curl -s -X POST "$WMS_URL/api/commands/zone.create" \
     -H "Authorization: Bearer $WMS_LLAVE" -H "Content-Type: application/json" \
     -d '{"input":{"warehouseCode":"TDA","code":"FRIO","name":"Refrigerador 0 a 4 °C","kind":"cold"},"dryRun":true}'
   ```
   and when they all pass, again without `"dryRun": true`.
3. **By file**, for bulk loads (hundreds of items or locations): ask
   the AI to fill in the **Migration templates** from your
   spreadsheet. The batch validation runs each row as a dry run, and the batch can
   be reverted.
4. Create the custom rules it proposes as a **draft**, **Simulate** them
   (section 9.4) and leave them **in testing** for a few days before turning them on.

### 18.4 To change the code, not the configuration

If what you're asking for is no longer configuration but a new feature, `AGENTS.md` at
the root of the repo explains to any coding assistant the rules that can't
be broken (everything is a command, inventory is moved and not edited, nothing is
deleted) and asks it to work in the `local` layer so it doesn't touch the core.

---

## 19. Go-live checklist

Before operating on day one:

- [ ] Passwords in `.env` changed; app connected as `wms_app`; diagnostics say it can't delete.
- [ ] MFA on for administrators (and supervisors, recommended).
- [ ] Warehouse with building, zones, aisles, racks and locations; the generation preview reviewed.
- [ ] Receiving dock, staging, shipping, returns and quarantine created.
- [ ] Owners, suppliers, customers and carriers.
- [ ] Classes, families and groups; compatibility matrix and restrictions.
- [ ] Items with dimensions, weight, packaging (TI × HI that adds up) and barcodes.
- [ ] Receiving, putaway, rotation, packing and approval settings reviewed in **Settings** with a test SKU.
- [ ] Users with minimum roles and scope.
- [ ] Opening inventory loaded through Migration and approved by another person; go-live count.
- [ ] Custom rules simulated and in testing; the ones that block, turned on with approval.
- [ ] The warehouse's theme and RF screens.
- [ ] Daily backup active and a test restore done.
