# Settings catalog (multilevel configuration)

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`defineSetting(...)` in `apps/server/src`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

Settings: 153. Each one has a default value and can be changed at the levels it supports. When resolving, the most specific level with a value wins, in this order: item in the warehouse → item → class → family → location → location type → zone → owner → warehouse → organization → default value. They're changed with the `setting.set` command (Configuration screen) and every change is recorded in the audit log.
How it's used: [administration manual](../manuales/administracion/estandar.md); how to add one: [technical manual, 17.3](../../manuales/tecnico/estandar.md#173-un-ajuste).

## ai

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `ai.allow_user_choice` | Each person can choose their AI provider | yes/no | `false` | organization | If it's on, each person can choose the provider and model in the assistant panel. |
| `ai.api_key_env` | Environment variable with the provider's key | text | `""` | organization | Only the NAME of the variable (for example AI_KEY_MI_EMPRESA), never the key. Empty = ANTHROPIC_API_KEY or AI_API_KEY. |
| `ai.base_url` | OpenAI-compatible provider address | text (up to 300 characters) | `""` | organization | For example http://ollama.interno:11434/v1. It must be in the server's AI_URLS_PERMITIDAS. Empty = AI_BASE_URL. |
| `ai.daily_limit_org` | Assistant messages per organization per day | integer (≥ 0, ≤ 10000000) | `2000` | organization | Cap for the whole organization over 24 hours. |
| `ai.daily_limit_user` | Assistant messages per person per day | integer (≥ 0, ≤ 100000) | `200` | organization | How many messages each person can send in 24 hours. Keeps the provider's cost in check. |
| `ai.enabled` | AI assistant | yes/no | `false` | organization | Allows natural-language questions and command proposals. Requires setting up the provider on the server. |
| `ai.minute_limit_user` | Assistant messages per person per minute | integer (≥ 1, ≤ 1000) | `20` | organization | Burst cap: how many messages (and blocks) each person can send in 60 seconds. |
| `ai.model` | Assistant model | text (up to 120 characters) | `""` | organization | Model name. Empty = the server's (with Anthropic: claude-opus-5-5). |
| `ai.prod_confirmation` | Extra assistant confirmation in production | one of: `escribir`, `aprobacion` | `"escribir"` | organization | "escribir": the person types CONFIRMAR before running it. "aprobacion": a request is created for someone else to approve. |
| `ai.provider` | AI assistant provider | one of: `servidor`, `anthropic`, `openai-compatible`, `simulado` | `"servidor"` | organization | "servidor" uses the one set up by whoever installed it (AI_PROVIDER). Also: anthropic, openai-compatible (OpenAI, Ollama, vLLM, llama.cpp) or simulated. |
| `ai.send_data_external` | I authorize sending data to an external AI provider | yes/no | `false` | organization | If the provider is outside your server or network, the assistant only works with this turned on. With a local model (Ollama on your network) it isn't needed. |

## count

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `count.accuracy_tolerance_pct` | Accuracy tolerance (IRA, %) | number (≥ 0, ≤ 100) | `0` | item in the warehouse, item, class, family, warehouse, organization | A counted line counts as exact if its difference doesn't exceed this percentage of what the system said. |
| `count.event_triggers` | Events that trigger a count | list of one of: `empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | `["empty_on_pick","zero_balance","pick_variance","below_min"]` | zone, warehouse, organization | Which events create a location count: empty when picking, zero balance, below minimum or picking discrepancy. |
| `count.recount_by_other_person` | Recount by another person | yes/no | `true` | zone, warehouse, organization | If it's on, the recount of a difference is done by a person other than whoever counted first. |
| `count.recount_tolerance_units` | Difference that triggers a recount | number (≥ 0) | `0` | item in the warehouse, item, class, family, warehouse, organization | If a count differs from the system by more than these units, a second count is requested before adjusting. |
| `count.recount_tolerance_value` | Value difference that triggers a recount | number (≥ 0) | `0` | item in the warehouse, item, class, family, warehouse, organization | If the difference is worth more than this amount, a recount is requested even if it's within the unit tolerance (0 = not used). |

## devices

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `devices.ack_timeout_seconds` | Time for a device to confirm a command (seconds) | integer (≥ 5, ≤ 86400) | `120` | warehouse, organization | If the device doesn't acknowledge (ack) a command within this time, the command is marked expired and an exception is opened to review it. |
| `devices.label_printer` | Label printer (device code) | text (up to 64 characters, pattern `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | location, zone, owner, warehouse, organization | Printer-type device that prints box labels. Blank = none. It can be set by warehouse, zone, station (location) or owner. |
| `devices.light_module` | Light module (pick-to-light) | text (up to 64 characters, pattern `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | location, zone, warehouse, organization | Light device that turns on at the location when picking is released. It's set by zone or by location (station). Blank = no lights. |
| `devices.print_on_pack_close` | Print the label when closing the box | yes/no | `false` | owner, warehouse, organization | When a packing box is closed, its label is sent to the printer set in devices.label_printer. |
| `devices.robot_fleet` | Robot fleet (device code) | text (up to 64 characters, pattern `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | zone, warehouse, organization | Replenishment and move tasks coming out of this zone are sent to the robot fleet instead of a person. Blank = no robots. |
| `devices.sorter` | Outbound sorter (device code) | text (up to 64 characters, pattern `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | zone, warehouse, organization | When a box is closed or read in the conveyor tunnel, this sorter is asked to divert it to its lane. Blank = no sorter. |
| `devices.sorter_lanes` | Sorter lanes by carrier | object | `{}` | warehouse, organization | Each carrier's lane (by its code) on the sorter, for example {"DHL": "3", "*": "9"}. "*" is the lane for everyone else; with no lane, the box goes to the "EXC" exceptions lane. |

## flows

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `flows.publish_requires_approval` | Publishing flows and macros requires approval | yes/no | `false` | organization | If it's on, publishing or rolling back an RF scanner flow or a compound command needs someone else's approval. |

## inbound

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `inbound.allow_keyed_entry` | Allow typing the code if it doesn't scan | yes/no | `true` | item in the warehouse, item, class, family, owner, warehouse, organization | If the barcode doesn't scan, the SKU can be typed. It's recorded so it can be relabeled or claimed with the supplier. |
| `inbound.appointment_policy` | Arrivals without an appointment | one of: `none`, `warn`, `approve` | `"warn"` | owner, warehouse, organization | none = not checked; warn = it's received and recorded; approve = receiving without an appointment needs approval. |
| `inbound.arrival_tolerance_minutes` | Arrival tolerance (minutes) | integer (≥ 0) | `30` | warehouse, organization | Minutes before or after the appointment in which the arrival counts as on time. |
| `inbound.crossdock_mode` | Offer cross-docking on receiving | one of: `off`, `suggest` | `"suggest"` | item in the warehouse, item, class, family, owner, warehouse, organization | suggest = when receiving something an order is waiting for, it offers to send it straight to staging; off = not offered. |
| `inbound.min_remaining_shelf_life_days` | Minimum shelf life on receiving (days) | integer (≥ 0, ≤ 3650) | `0` | item in the warehouse, item, class, family, owner, warehouse, organization | Days of shelf life a lot must have when received. If it expires sooner, the receipt is rejected. |
| `inbound.min_shelf_life_days` | Minimum shelf life to receive (days) | integer (≥ 0) | `0` | item in the warehouse, item, class, family, owner, warehouse, organization | Lots that expire sooner than this many days aren't received as available. 0 = not checked (expired goods are never received). |
| `inbound.over_receipt_action` | What to do when receiving too much | one of: `approve`, `reject` | `"approve"` | item in the warehouse, item, class, family, owner, warehouse, organization | When the over-receipt tolerance is exceeded: approve = requires someone else's approval; reject = it isn't received. |
| `inbound.over_receipt_tolerance_pct` | Over-receipt tolerance (%) | number (≥ 0, ≤ 100) | `0` | item in the warehouse, item, class, family, owner, warehouse, organization | How much can be received above what's expected on the ASN before requiring approval. |
| `inbound.putaway_abc_zones` | Putaway zones by velocity (ABC) | object | `{}` | item in the warehouse, item, class, family, owner, warehouse, organization | Zones searched first according to the item's ABC class (by units picked in 90 days or the abc_class attribute). Example: {"A":["PICK"],"B":["STO"],"C":["ALTO"]}. Empty = not used. |
| `inbound.putaway_bulky_m3` | Volume from which a piece counts as bulky (m³) | number (> 0) | `0.5` | item in the warehouse, item, class, family, warehouse, organization | A piece with this volume or more is put away first in floor locations (bulk). |
| `inbound.putaway_ergonomics` | Ergonomic putaway | yes/no | `true` | item in the warehouse, item, class, family, owner, warehouse, organization | Bulky items to the floor, heavy items on low levels and class A items in the golden zone (requires the locations' height from the floor). |
| `inbound.putaway_fill_preference` | Fill on putaway | one of: `sequence`, `partial_first`, `empty_first` | `"sequence"` | item in the warehouse, item, class, family, owner, warehouse, organization | With the "any with capacity" strategy: sequence = in travel order; partial_first = first the ones that already have something (fills gaps and frees full positions); empty_first = first the empty ones. |
| `inbound.putaway_golden_zone_cm` | Golden zone (cm from the floor) | object | `{"min":70,"max":140}` | zone, warehouse, organization | Heights of the location base that fall between waist and shoulders. The fastest-picking items (class A) are put away there first. |
| `inbound.putaway_overflow_location` | Overflow location | text (up to 64 characters) | `""` | warehouse, organization | Code of the location where received goods go when there's no room in storage. Blank = the task has no destination and a warning is shown. |
| `inbound.putaway_release` | Putaway release | one of: `immediate`, `manual` | `"immediate"` | owner, warehouse, organization | immediate: putaway can be worked as soon as goods are received. manual: the supervisor reviews the preview and releases it. |
| `inbound.putaway_staging_location` | Intermediate putaway location | text (up to 64 characters) | `""` | item in the warehouse, item, class, family, owner, warehouse, organization | Code of the intermediate location for two-step putaway. |
| `inbound.putaway_strategy` | Putaway strategy | list of one of: `fixed_location`, `consolidate_lot`, `consolidate`, `empty_location`, `any_location` (minimum 1) | `["fixed_location","consolidate","empty_location"]` | item in the warehouse, item, class, family, zone, owner, warehouse, organization | Order of preference for suggesting a location: fixed location, consolidate with the same lot, consolidate with the same item, first empty location or any with capacity. |
| `inbound.putaway_two_step` | Two-step putaway | yes/no | `false` | item in the warehouse, item, class, family, owner, warehouse, organization | It's first taken to an intermediate zone (for example, in front of the aisle) and then to its final location. |
| `inbound.putaway_zone_codes` | Preferred putaway zones | list of text | `[]` | item in the warehouse, item, class, family, owner, warehouse, organization | Zone codes where locations are searched for this item or class (blank = any storage zone). |
| `inbound.qa_inspection` | Quality inspection on receipt | object | `{"required":false,"sampleMode":"percent","sampleValue":10}` | item in the warehouse, item, class, family, owner, warehouse, organization | If required is true, received goods are put on hold (quarantine) until quality makes a decision. The sample is a percentage or a fixed quantity. |
| `inbound.qa_inspection_by_supplier` | Quality inspection by supplier | list of objects | `[]` | warehouse, organization | Rules by supplier. They win over owner, warehouse and organization; they lose to a rule set on the item or its class. |
| `inbound.receive_to_quarantine` | Receive into quarantine | yes/no | `false` | item in the warehouse, item, class, family, owner, warehouse, organization | If it's on, received goods enter with quarantine status until quality control releases them. |
| `inbound.require_temperature` | Require temperature on receiving | yes/no | `false` | item in the warehouse, item, class, family, warehouse, organization | The item's or its class's own setting: when receiving, the temperature must be entered (cold chain). |
| `inbound.short_shelf_life_action` | What to do with short shelf life | one of: `reject`, `quarantine`, `approve` | `"reject"` | item in the warehouse, item, class, family, owner, warehouse, organization | reject = not received; quarantine = enters on hold for quality; approve = received with approval. |
| `inbound.temperature_out_of_range_action` | What to do with out-of-range temperature | one of: `reject`, `quarantine` | `"reject"` | item in the warehouse, item, class, family, warehouse, organization | reject = not received (refused at the dock); quarantine = enters on hold so quality can make a decision. |
| `inbound.temperature_range_c` | Temperature range on receiving (°C) | object or empty (null) | `null` | item in the warehouse, item, class, family, warehouse, organization | Acceptable temperature on receiving, for example {"min":0,"max":5} for refrigerated goods. Empty = not checked. |
| `inbound.unexpected_item_action` | Item not on the document | one of: `reject`, `approve`, `accept` | `"reject"` | owner, warehouse, organization | reject = not received; approve = received with approval; accept = received and left as a discrepancy. |
| `inbound.unknown_item_location` | Pending location (unknown item) | text (up to 64 characters) | `""` | warehouse, organization | Code of the location where goods that arrive without being set up in the master data are left. Blank = they stay at the dock door. |

## inventory

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `inventory.adjust_approval_threshold_units` | Adjustment approval threshold (units) | number (≥ 0) | `50` | item in the warehouse, item, class, family, warehouse, organization | Adjustments or corrections above this quantity require someone else's approval. |
| `inventory.adjust_approval_threshold_value` | Adjustment approval threshold (value) | number (≥ 0) | `10000` | item in the warehouse, item, class, family, warehouse, organization | Adjustments or count differences worth more than this amount require someone else's approval (level 1). |
| `inventory.correction_window_hours` | Correction window without approval (hours) | number (≥ 0) | `12` | warehouse, organization | Time during which whoever entered a movement can correct it without someone else's approval. |
| `inventory.high_approval_threshold_units` | Level 2 approval threshold (units) | number (≥ 0) | `500` | item in the warehouse, item, class, family, warehouse, organization | Above this quantity, the approver also needs the approval.high_value permission (for example, management). |
| `inventory.high_approval_threshold_value` | Level 2 approval threshold (value) | number (≥ 0) | `100000` | item in the warehouse, item, class, family, warehouse, organization | Above this amount, the approver also needs the approval.high_value permission. |
| `inventory.location_owner_codes` | Owners that can store in the location | list of text | `[]` | location, zone, warehouse, organization | Owner codes whose inventory can go into this zone or location (for example, a tenant's store). Blank = any owner (for example, the shared dock). |
| `inventory.move_fast_path` | Fast path for moves | yes/no | `true` | warehouse, organization | If it's on, a common move (no lot, serial number, blocks or special rules) is recorded in a single call to the database, much faster on the RF scanner. Special cases still take the normal path with the same validations. Turn it off in a warehouse only if support asks, to look into a problem. |
| `inventory.release_requires_other_person` | Release holds: someone else | yes/no | `true` | warehouse, organization | Whoever places a hold or sends inventory to quarantine, inspection or on hold can't release it; someone else releases it. |
| `inventory.require_reason_catalog` | Require a catalog reason on adjustments | yes/no | `false` | warehouse, organization | If it's on, an adjustment only accepts reasons registered in the catalog (no free text). |
| `inventory.unit_cost` | Unit cost to value differences | number (≥ 0) | `0` | item, class, family, owner, organization | Cost (or price) per base unit used to value adjustments and count differences. It can be set by item, class or owner. |

## item

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `item.catch_weight_capture` | Actual weight capture | one of: `required`, `optional` | `"required"` | item in the warehouse, item, class, family, owner, warehouse, organization | For variable-weight items: whether the actual weight is required when receiving and picking, or the nominal weight is used when it isn't captured. |
| `item.catch_weight_tolerance_pct` | Variable-weight tolerance (%) | number (≥ 0, ≤ 100) | `10` | item in the warehouse, item, class, family, owner, warehouse, organization | How much the actual weight per unit can vary from the item's nominal weight before the entry is rejected. |
| `item.this_side_up` | The piece isn't laid on its side | yes/no | `false` | item in the warehouse, item, class, family, warehouse, organization | If it's on, the piece is only rotated on its base (this side up). Cases use their own marking on the packaging and pallets are never laid on their side. |

## kit

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `kit.allow_create_with_shortage` | Create kit orders with shortages | yes/no | `false` | owner, warehouse, organization | If it's on, an assembly order is created even if there aren't enough components today (with a warning). If not, it's rejected with the list of shortages. |

## labor

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `labor.indirect_reasons` | Indirect time reasons | list of text (1 to 40 characters) (minimum 1, maximum 40) | `["junta","limpieza","espera","capacitacion","mantenimiento","descanso","otro"]` | warehouse, organization | Valid reasons for logging time that isn't task time. |
| `labor.max_gap_minutes` | Cap for estimating the time of tasks with no start (minutes) | number (≥ 1, ≤ 240) | `30` | warehouse, organization | If a task was confirmed without taking it first, its time is estimated from the previous activity, up to this cap. |
| `labor.shifts` | Shifts | list of objects (minimum 1, maximum 10) | `[{"code":"T1","start":"06:00","end":"14:00"},{"code":"T2","start":"14:00","end"…` | warehouse, organization | The warehouse's shifts with start and end time (local time). A shift can cross midnight (22:00 to 06:00). |

## load

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `load.allow_partial_orders` | Load partially picked orders | yes/no | `false` | owner, warehouse, organization | If it's on, an order that wasn't fully picked can be loaded (what's missing stays pending). If not, the order must be fully picked and packed. |
| `load.capacity_rule` | Vehicle capacity exceeded | one of: `warn`, `block` | `"block"` | warehouse, organization | What to do when what's assigned to a load exceeds the vehicle's weight, volume or pallet positions: warn or block. |
| `load.require_seal` | Require a seal when closing the load | yes/no | `true` | warehouse, organization | If it's on, a load only closes with a seal number (delivery vans sometimes don't carry one). |
| `load.seal_pattern` | Seal number format | text (1 to 100 characters) | `"^[A-Z0-9-]{4,20}$"` | warehouse, organization | Regular expression the seal number must match (by default, 4 to 20 uppercase letters, numbers or hyphens). |
| `load.stop_sequence_rule` | Stop sequence when loading | one of: `off`, `warn`, `block` | `"warn"` | warehouse, organization | The last delivery goes all the way into the truck. If something from an earlier stop is loaded while containers from a later one are still missing: don't check, warn or block. |

## location

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `location.capacity_requires_item_data` | Require weight and dimensions to validate capacity | yes/no | `false` | item in the warehouse, item, class, family, location, zone, warehouse, organization | If it's on and the location has a weight, volume or pallet limit, an item without that data in the item master is rejected. If not, the item without data doesn't count toward that limit. |
| `location.enforce_storage_groups` | Respect storage groups | yes/no | `true` | item in the warehouse, item, class, family, location, zone, warehouse, organization | If it's on, group restrictions by zone or location (only / doesn't accept) and the compatibility matrix between groups (dry and wet, allergens, chemicals and food...) are applied. |
| `location.enforce_temperature_class` | Respect temperature class | yes/no | `true` | item in the warehouse, item, class, family, location, zone, warehouse, organization | If it's on, a refrigerated or frozen item is only stored in locations of its same temperature class (and an ambient one doesn't go into a cold room). |
| `location.fit_check` | Check that the unit fits | yes/no | `true` | item in the warehouse, item, class, family, location, location type, zone, warehouse, organization | If it's on, the unit going in (piece, case or pallet) must fit within the location's clear height, width and depth. It's only checked when the location has some dimension and the item or its packaging has its own. |
| `location.fit_clearance_cm` | Clearance above the load (cm) | number (≥ 0, ≤ 100) | `0` | location, location type, zone, warehouse, organization | Clearance that must be left between the top of the load and the beam above. 0 = the location's dimensions are already clear (the ones rack.create generates already subtract the beam and clearance). |
| `location.hazmat_requires_approved_location` | Hazardous goods only in suitable locations | yes/no | `false` | item in the warehouse, item, class, family, zone, warehouse, organization | If it's on, an item with a hazard class is only stored in locations marked as suitable for hazardous goods. |
| `location.heavy_item_kg` | Weight from which an item counts as heavy (kg) | number (> 0, ≤ 5000) | `23` | item in the warehouse, item, class, family, warehouse, organization | A piece (base unit) weighing this much or more counts as heavy: putaway sends it to low levels and, if a maximum height or level is set, it isn't accepted higher up. |
| `location.heavy_max_floor_height_cm` | Maximum height for heavy items (cm) | number (≥ 0, ≤ 5000) | `0` | item in the warehouse, item, class, family, zone, warehouse, organization | A heavy item isn't stored in locations whose base is higher than this height from the floor (the location's own, or that of its rack level). A supervisor can authorize an exception. 0 = no limit. |
| `location.heavy_max_level` | Highest level for heavy items | integer (≥ 0, ≤ 30) | `0` | item in the warehouse, item, class, family, location type, zone, warehouse, organization | A heavy item (see "Weight from which an item counts as heavy") isn't stored above this rack level (1 = the bottom one). Complements the maximum height in cm. 0 = no limit. |
| `location.max_load_height_cm` | Maximum stacking height (cm) | number (≥ 0, ≤ 1000) | `0` | item in the warehouse, item, class, family, location, location type, zone, warehouse, organization | A pallet (empty pallet included) can't be taller than this, even if the location has room. It's a stability standard: a supervisor can authorize an exception. 0 = no limit. |
| `location.max_unit_kg_by_height` | Maximum weight by height (equipment) | list of objects (maximum 20) | `[]` | location, location type, zone, warehouse, organization | What the forklift can carry at each height (its residual capacity plate). List of ranges: up to what height of the location base (upToCm) and how much it can lift at once (maxKg). Above the last range, the last one applies. Empty = not checked. |
| `location.pallet_base_height_cm` | Empty pallet height (cm) | number (≥ 0, ≤ 50) | `15` | location, location type, zone, warehouse, organization | Added to the load height when what goes in is on a pallet (pallet positions, or a built pallet with no height in the item master). If the pallet height in the item master already includes it, it isn't added again. |
| `location.pick_forbid_mixed_expiry` | Don't mix expiration dates when picking | yes/no | `false` | item in the warehouse, item, class, family, location, zone, warehouse, organization | In picking locations, lots of the same item with different expiration dates aren't put together (the picker would take whichever is at hand and FEFO breaks). It applies even if the location allows mixing expiration dates. |
| `location.safety_missing_data` | If data is missing to check safety | one of: `ignore`, `warn`, `block` | `"warn"` | item in the warehouse, item, class, family, location, location type, zone, warehouse, organization | What to do when the location or item lacks the data to check the standards (item weight, dimensions, rack plate data, level): ignore = nothing, warn = warns in the response and lets it through, block = doesn't let it through (a supervisor can authorize an exception). |

## lpn

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `lpn.allow_mixed_items` | LPN with several items | yes/no | `true` | item in the warehouse, item, class, family, owner, warehouse, organization | Allows a single LPN (pallet or carton) to hold different items. Turn it off to require single-item pallets. |
| `lpn.allow_mixed_lots` | LPN with several lots of the same item | yes/no | `true` | item in the warehouse, item, class, family, owner, warehouse, organization | Allows an LPN to hold two lots of the same item. Pharmacy and food usually turn it off to avoid mixing up expiration dates. |
| `lpn.allow_mixed_owners` | LPN with goods from several owners | yes/no | `false` | warehouse, organization | Allows a pallet (with everything inside it) to hold inventory from two owners. A 3PL almost never allows it. |
| `lpn.label_format` | LPN label format | one of: `free`, `sscc` | `"free"` | warehouse, organization | free: the code that's scanned or the internal sequence number; sscc: 18-digit GS1 SSCC with check digit (requires the GS1 company prefix). |
| `lpn.sscc_company_prefix` | GS1 company prefix (for SSCC) | text (pattern `^(\d{6,12})?$`) | `""` | warehouse, organization | The prefix GS1 assigned to the company (6 to 12 digits). Without it, SSCCs can't be generated. |
| `lpn.sscc_extension_digit` | SSCC extension digit | integer (≥ 0, ≤ 9) | `0` | warehouse, organization | First digit of the SSCC (0 to 9). The company chooses it; it can be used, for example, to tell which warehouse generated the label. |

## outbound

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `outbound.allocation_strategy` | Allocation strategy | one of: `FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` | `"FIFO"` | item in the warehouse, item, class, family, owner, warehouse, organization | Which inventory is taken first when allocating orders: the first in (FIFO, by the lot's receipt date), the first to expire (FEFO), the most recent (LIFO), the first manufactured (FMFO) or by ascending lot code (LOT). The customer can have its own rotation. |
| `outbound.allow_lot_swap` | Allow picking another lot | yes/no | `true` | item in the warehouse, item, class, family, owner, warehouse, organization | If the picker scans a lot other than the one allocated, it's accepted when it meets the strategy (FEFO/FIFO) and the minimum shelf life. |
| `outbound.allow_pick_from_storage` | Pick directly from storage | yes/no | `true` | item in the warehouse, item, class, family, owner, warehouse, organization | If it's on, when pick locations fall short, it allocates from storage. |
| `outbound.allow_substitution` | Allow substitutes when picking | yes/no | `false` | item in the warehouse, item, class, family, owner, warehouse, organization | If it's on, the picker can take a registered substitute item when the original is short. The customer can forbid it. |
| `outbound.carton_fill_pct` | Maximum box fill (%) | number (≥ 10, ≤ 100) | `85` | warehouse, organization | Percentage of the carton's inner volume used when suggesting cartons (leaves room for arranging and fill). |
| `outbound.min_remaining_shelf_life_days` | Minimum shelf life to pick (days) | integer (≥ 0) | `0` | item in the warehouse, item, class, family, owner, warehouse, organization | Lots that expire within this many days aren't allocated. |
| `outbound.over_pick_excess` | What happens to overpicked quantity | one of: `return_to_location`, `keep_if_customer_accepts` | `"return_to_location"` | item in the warehouse, item, class, family, owner, warehouse, organization | Within tolerance: the excess goes back to the location, or stays with the order if the customer accepts receiving extra. |
| `outbound.over_pick_tolerance_pct` | Overpick tolerance (%) | number (≥ 0, ≤ 100) | `0` | item in the warehouse, item, class, family, owner, warehouse, organization | How much can be overpicked above what the task asks for. 0 = overpicking isn't accepted. |
| `outbound.pack_scan_each` | Piece-by-piece packing | yes/no | `false` | item in the warehouse, item, class, family, owner, warehouse, organization | When packing, each scan counts a single piece (or a full pack if its code is scanned). Quantities aren't typed in. |
| `outbound.pack_weight_check` | Validate carton weight | one of: `off`, `warn`, `block` | `"block"` | owner, warehouse, organization | Compares the weight entered on close against the expected weight (items + box): don't validate, only warn or block. |
| `outbound.pack_weight_tolerance_pct` | Carton weight tolerance (%) | number (≥ 0, ≤ 100) | `5` | owner, warehouse, organization | Accepted difference between the scale weight and the expected weight. |
| `outbound.pick_by_uom` | Pick by unit of measure | yes/no | `false` | item in the warehouse, item, class, family, owner, warehouse, organization | Splits each line into full pallets and cases (preferably from storage) and loose pieces (from picking locations). |
| `outbound.require_packing` | Require packing before shipping | yes/no | `false` | owner, warehouse, organization | If it's on, an order only ships when everything picked is in closed cartons. |
| `outbound.shortage_action` | Shortage decision | one of: `ship_partial`, `backorder`, `cancel_line` | `"ship_partial"` | owner, warehouse, organization | When a line can't be completed: ship partial, leave what's missing pending (backorder) or cancel the whole line. The customer can have their own rule. |

## pack

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `pack.box_capacity_check` | Check the carton when closing it | one of: `off`, `warn`, `block` | `"block"` | owner, warehouse, organization | When a box is closed: weight against the box type's maximum, volume against its interior, items that must ship alone and incompatible ones (temperature and hazard class). Don't check, warn or block. |

## pallet

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `pallet.heavy_bottom` | Heavy at the bottom, fragile on top | one of: `off`, `warn`, `block` | `"warn"` | owner, warehouse, organization | When placing a box on a higher layer: warn or block if it weighs more than a box below or if there's something fragile below. |
| `pallet.layer_fill_pct` | Layer fill (%) | number (≥ 50, ≤ 100) | `90` | warehouse, organization | What percentage of the pallet's surface counts as usable per layer, because cases of different sizes don't fit together perfectly. |
| `pallet.limit_check` | Pallet over height or weight | one of: `warn`, `block` | `"block"` | owner, warehouse, organization | What to do when closing a pallet that exceeds the maximum height or weight: only warn or not allow it to close. |
| `pallet.max_height_cm` | Maximum pallet height (cm) | number (> 0) or empty (null) | `null` | owner, warehouse, organization | Maximum height of a loaded pallet, pallet included. It adds to the limits of the pallet type and of the customer or carrier: the strictest wins. Blank = no limit of its own. |
| `pallet.max_weight_kg` | Maximum pallet weight (kg) | number (> 0) or empty (null) | `null` | owner, warehouse, organization | Maximum weight of a loaded pallet, pallet included. Empty = no limit of its own. |
| `pallet.mix_scope` | What can go together on an outbound pallet | one of: `order`, `customer`, `any` | `"order"` | owner, warehouse, organization | order: only cartons from the same order; customer: orders from the same customer and the same address (pallet per stop); any: any order in the warehouse. |

## report

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `report.max_rows` | Maximum rows per report | integer (≥ 100, ≤ 200000) | `50000` | organization | Cap on the rows a report builder report returns or exports. Protects the database from huge queries. |
| `report.timeout_seconds` | Maximum report time (seconds) | integer (≥ 1, ≤ 20) | `15` | organization | If the query takes longer, it's cut off with a notice to filter it further. |

## returns

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `returns.allow_without_rma` | Receive returns without an RMA | yes/no | `false` | owner, warehouse, organization | If it's on, a return that arrives without authorization is received by creating a "blind" RMA that's reviewed later. If not, it's rejected. |
| `returns.inspection_required` | Inspect returns | yes/no | `true` | item in the warehouse, item, class, family, owner, warehouse, organization | If it's on, returned goods go into quarantine until inspected. If not, what arrives in good condition goes straight back to available (for example, a store that doesn't inspect). |
| `returns.require_original_order` | The RMA requires the original order | yes/no | `true` | owner, warehouse, organization | If it's on, every RMA must state which shipped order it comes from and can't authorize more than was shipped. |
| `returns.restock_opened` | Restock opened pieces | yes/no | `true` | item in the warehouse, item, class, family, owner, warehouse, organization | If it's on, a returned piece with opened packaging can go back to available. Turn it off for pharmacy or food. |
| `returns.rma_valid_days` | RMA validity (days) | integer (≥ 1) | `30` | owner, warehouse, organization | Days the customer has for the return to reach the warehouse after it's authorized. |
| `returns.unknown_serial_action` | Serial number that didn't leave this warehouse | one of: `reject`, `quarantine` | `"reject"` | item in the warehouse, item, class, family, owner, warehouse, organization | What to do if a serial number arrives that we didn't ship (or that went out on another order): reject it, or receive it into quarantine flagged for investigation. |
| `returns.window_days` | Return window (days) | integer (≥ 0) | `30` | owner, warehouse, organization | Days after shipping during which the customer can return. Outside the window, the RMA needs someone else's approval. 0 = no limit. |

## rules

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `rules.activation_requires_approval` | Turning on blocking rules requires approval | yes/no | `true` | organization | If it's on, turning on (or changing while on) a rule that blocks, requires approval or asks for a value needs someone else's approval. |
| `rules.enabled` | Custom rules turned on | yes/no | `true` | organization | Master switch: if it's turned off, no custom rule (JSON or code) is evaluated in the organization. Meant for emergencies. |
| `rules.eval_budget_ms` | Maximum rule evaluation time (ms) | integer (≥ 10, ≤ 5000) | `300` | organization | Maximum time custom rules can take at a hook point. Anything over it is treated as a rule that failed. |

## security

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `security.anomaly_max_adjustments` | Alert: inventory adjustments in the window | integer (≥ 0) | `40` | organization | More adjustments, corrections or applied count differences than this number within the window trigger an alert (0 = don't check). |
| `security.anomaly_max_archives` | Alert: archives in the window | integer (≥ 0) | `20` | organization | More archive actions (warehouses, items, locations, users...) than this number within the window trigger an alert (0 = don't check). |
| `security.anomaly_max_exports` | Alert: exports in the window | integer (≥ 0) | `15` | organization | More report exports (Excel or CSV) than this number within the window trigger an alert (0 = don't check). |
| `security.anomaly_max_failed_logins` | Alert: failed sign-ins in the window | integer (≥ 0) | `20` | organization | More failed sign-in attempts than this number within the window trigger an alert (0 = don't check). |
| `security.anomaly_max_permission_changes` | Alert: permission changes in the window | integer (≥ 0) | `10` | organization | More changes to users, roles, scope, API keys or security settings than this number within the window trigger an alert (0 = don't check). |
| `security.anomaly_window_minutes` | Window for detecting abnormal activity (minutes) | integer (≥ 1, ≤ 1440) | `15` | organization | Period in which adjustments, archives, permission changes, exports and failed sign-in attempts are counted. |
| `security.bulk_archive_threshold` | Bulk archive that requires approval | integer (≥ 1) | `20` | organization | Archiving more records than this number in a single action requires someone else's approval. |
| `security.mfa_required_roles` | Roles that require MFA | list of text | `["admin","*"]` | organization | Users with these roles must turn on the second factor to operate. "*" = any user with all permissions, whatever their role is called. |
| `security.session_hours` | Session length (hours) | integer (≥ 1, ≤ 24) | `12` | organization | How many hours a session lasts from when the person signs in or extends it. Before it expires, the screen warns and offers to stay signed in with a single button (WCAG 2.2.1). If it isn't configured, the server's SESSION_HOURS variable is used (12 by default). |
| `security.session_warning_minutes` | Warning before the session expires (minutes) | integer (≥ 1, ≤ 120) | `5` | organization | How many minutes before the session ends the warning to extend it appears. Each person can ask for more warning time in My profile → Accessibility (for example if they use a screen reader or a switch). |

## ui

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `ui.language` | Platform default language | one of: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` or empty (null) | `null` | organization | Screen language for anyone who hasn't chosen one in their profile: es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT or de. null = the installation's (VITE_IDIOMA on the web, TERMINAL_IDIOMA on RF guns). Each person can choose their own unless an administrator set it for them. |
| `ui.rf_speed` | RF scanner shortcuts | object | `{"skipIrrelevant":true,"extrasOnDemand":true,"gs1":true,"qtyOneAuto":true,"skip…` | warehouse, organization | Which steps the RF scanner skips on its own: lot, expiration date, serial number, weight and temperature only if the item uses them (skipIrrelevant); exception data behind "More details" (extrasOnDemand); GS1-128 labels that fill several values from one scan (gs1); the task's quantity of 1 without asking (qtyOneAuto); the task's quantity without a screen (skipPrefilledQty); choices with a single option (autoSingleChoice); taking the next task automatically (chainNextTask). It can be changed per flow in "flows". |
| `ui.rf_variants` | RF screen variants | list of objects (maximum 50) | `[]` | warehouse, organization | Changes the order, text, default values and visible steps of RF screens without breaking the flow. |
| `ui.theme` | Visual theme | object | `{"preset":"grafito","brandName":"almacen-abierto","primary":"#1f3a4d","accent":…` | warehouse, organization | The app's colors, name, font size and density. |
| `ui.theme_package` | Theme package | any | `null` | warehouse, organization | Appearance variables and CSS loaded without recompiling (format in docs/manuales/temas.md). To remove it, use setting.clear. |

## vas

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `vas.order_defaults` | VAS for each order | list of objects (maximum 20) | `[]` | owner, warehouse, organization | Services added to all of the customer's orders (for example, price labeling). They're applied with vas.apply_defaults or when packing is closed. |

## yard

| Key | Name | Type | Default | Allowed levels | Description |
|---|---|---|---|---|---|
| `yard.allow_unplanned_moves` | Allow moves without a task | yes/no | `true` | warehouse, organization | If it's on, the yard driver can move a trailer even without a task; it's recorded all the same. |
| `yard.appointment_early_minutes` | Early arrival tolerance (minutes) | integer (≥ 0, ≤ 1440) | `60` | warehouse, organization | How many minutes before its appointment a truck can arrive without counting as off-schedule. |
| `yard.appointment_late_minutes` | Late arrival tolerance (minutes) | integer (≥ 0, ≤ 1440) | `30` | warehouse, organization | How many minutes after its appointment a truck can arrive. After that it counts as late and, if it didn't arrive, as a no-show. |
| `yard.close_appointment_on_checkout` | Close the appointment on departure | yes/no | `false` | warehouse, organization | If it's on, the exit closes the appointment as completed. If not, the appointment must be closed first and the exit is rejected. |
| `yard.detention_free_hours` | Free time before detention (hours) | number (≥ 0) | `2` | warehouse, organization | Hours the carrier gives free of charge; after that, detention starts running. It's counted from arrival, or from the appointment if it arrived early. |
| `yard.detention_free_hours_by_carrier` | Free time by carrier (hours) | object | `{}` | warehouse, organization | Exceptions to the free time by carrier code, for example {"TRANS1": 4}. |
| `yard.dwell_alert_hours` | Long-stay alert (hours) | number (≥ 0) | `48` | warehouse, organization | Equipment that has been in the yard longer than these hours shows up in alerts. |
| `yard.off_window_action` | Off-schedule or wrong-day arrival | one of: `allow`, `wait`, `reject` | `"wait"` | warehouse, organization | What to do if the truck arrives outside its appointment's tolerance: allow = enters normally, wait = enters a holding area until it's released, reject = isn't let in. |
| `yard.require_seal_when_loaded` | Require a seal on equipment that arrives loaded | yes/no | `true` | warehouse, organization | If it's on, a trailer or container that arrives loaded and without a seal is held until it's checked. |
| `yard.walk_in_action` | Arrival without an appointment | one of: `allow`, `wait`, `reject` | `"wait"` | warehouse, organization | What to do with a truck that arrives without an appointment: allow = enters normally, wait = enters a holding area until it's released, reject = isn't let in. |
