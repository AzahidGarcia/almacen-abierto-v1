<!-- fuente: docs/procesos/patio.md 1ef8551fad82 -->
# Yard and dock doors (yard management)

[Español](../../procesos/patio.md) · **English** · [简体中文](../../zh-CN/procesos/patio.md) · [日本語](../../ja/procesos/patio.md) · [Português](../../pt-BR/procesos/patio.md) · [Deutsch](../../de/procesos/patio.md)

Block: yard, dock doors and labor · Branch: `bloque-patio` · Code: `apps/server/src/modules/patio.ts`, `yard.ts` · Tests: `apps/server/test/patio.test.ts`

## Why it matters

In almost every implementation the yard is the blind spot: the WMS knows what's inside the warehouse, but the trailer waiting outside lives in a notebook at the gatehouse. The costs you don't see are real: detention charged by the carrier, doors taken up by trailers that were already unloaded, drivers waiting because nobody knows where the trailer ended up, and refrigerated product sitting in a slot with no power. A well-run yard answers four questions at any moment: what equipment is on site, where it is, how long it's been there and what it still needs before it can leave.

## Roles

| Role | What they do | In almacen-abierto |
|---|---|---|
| Gatehouse (guard) | Records check-in and check-out, reads the seal, license plate and driver, validates the appointment | `yard` role: `yard.check_in`, `yard.check_out`, `yard.seal_record` |
| Yard driver (spotter, jockey) | Moves trailers between slots and doors with a yard tractor | `yard` role: `yard.move_claim`, `yard.move_confirm`, `yard.correct_location` |
| Yard / traffic supervisor | Schedules appointments, decides doors, releases held equipment, blocks doors, watches detention | `supervisor` role: `yard.*`, `dock.*` |
| Receiving / shipping | Unloads and loads at the door; reports when the trailer is empty or the load is closed | `yard.set_load_state`, `yard.load_update` (called by the loads module) |

## Process catalog

### 1. Yard setup
- **Areas**: entry/waiting, exit, loaded parking, empties, washout. Each area has slots with their own code.
- **Slots**: one piece of equipment per slot; some with a power outlet for the refrigeration unit (reefer).
- **Dock doors**: these are the warehouse's dock locations with yard attributes: direction (inbound, outbound, both), refrigerated, blocked with a reason.
- Variants: yards with no slots (doors only), a yard shared between warehouses (pending), doors that change direction by shift (adjusted with `yard.door_set`).
- Exceptions: a slot code that clashes with a location (the scan would be ambiguous), archiving a slot with equipment in it or reserved, blocking a door with moves on the way or equipment in it.
- Configure: areas, slots, doors, all the `yard.*` settings.

### 2. Dock appointments
- Appointment per door and time, with no clashes; expected carrier, reference (ASN or shipment), equipment and seal.
- Statuses: scheduled → arrived (active) → completed; or canceled / no-show.
- Exceptions: schedule clash, didn't arrive (no-show), arrived with different equipment, appointment completed while the equipment is still at the door, equipment at a door other than its appointment's, wrong equipment at the door of an active appointment.

### 3. Gatehouse check-in
- With an appointment: it's looked up by id, by reference or automatically by carrier + equipment for the day; the appointment becomes active.
- Without an appointment (walk-in): depending on the setting, it comes in normally, goes to waiting or isn't let in.
- What's recorded: equipment type (trailer, container, tractor, truck), carrier and number, loaded or empty, refrigerated, driver, license plate, arrival seal.
- A slot is assigned: the one the gatehouse indicates or the suggested one (held and waiting equipment to entry; empties to empties; loaded to parking; refrigerated to a slot with power).
- Exceptions:
  - Equipment already in the yard (same carrier and number): it's refused, saying where it is and since when.
  - Appointment for another day, or early or late beyond the grace period: allow, wait or reject depending on the setting.
  - Canceled appointment, already used or marked as no-show: can't be used to enter.
  - Equipment different from the appointment's or from another carrier: goes to waiting.
  - Seal different from the expected one: on hold. Loaded with no seal: on hold (adjustable).
  - No free slot: it stays at the gatehouse and shows up in alerts.

### 4. Yard moves
- Task for the yard driver: from slot to door, from door to slot or between slots. The destination stays reserved while the task is open.
- Suggested door: free, not blocked, not reserved, in the right direction (per the appointment; without one, loaded = unload, empty = load), refrigerated if the equipment carries refrigerated goods, and preferably the door of its appointment.
- The yard driver takes the task (their clock starts) and confirms by scanning the equipment, source and destination.
- Moves without a task are allowed or not depending on the setting; they're recorded either way.
- Exceptions:
  - Door occupied, reserved for other equipment or blocked.
  - Door in the other direction (inbound vs outbound).
  - Equipment on hold or waiting: doesn't go to a door (it can move between slots).
  - The equipment isn't where the system says: refused with its recorded location; it's corrected with `yard.correct_location` and a reason (nothing is deleted).
  - Wrong door or slot: without a reason it's refused; with a reason it's recorded as an exception and the actual destination is validated just the same.
  - Task taken by someone else.
  - Door blocked with moves on the way: they're canceled with a reason.

### 5. Seals
- Verify (compare the one read with the one recorded; if they don't match, it goes on hold), apply a new seal when closing the load, remove it when unloading, report a broken seal (goes on hold).
- Exceptions: different seal, broken, missing when leaving loaded.

### 6. Gatehouse check-out
- Empty: leaves without a seal.
- Loaded: only with its load closed, the seal recorded and the seal read matching the one recorded.
- Loaded with the same goods it brought (refusal or return without unloading): requires a reason.
- The appointment must be closed, or it's closed on check-out if the setting allows it.
- The equipment's pending tasks are canceled when it leaves; it frees its slot or door.
- Exceptions: on hold, no seal, different seal, open load, active appointment.

### 7. Times and alerts
- Stay (dwell): from arrival until now or until departure.
- Detention: carrier free time (general or per carrier); it runs from arrival, or from the appointment time if it arrived early.
- Alerts: long stay, detention running, no-show appointment, on hold, waiting, no slot, wrong equipment at the door, equipment at a door other than its appointment's, appointment completed with equipment at the door, door blocked with equipment in it.
- Batch no-show marking (`yard.mark_no_shows`) to run at the end of the shift or as a scheduled job.

## Settings (multi-level: organization → warehouse)

| Setting | Default | What it's for |
|---|---|---|
| `yard.appointment_early_minutes` | 60 | Grace period for arriving early |
| `yard.appointment_late_minutes` | 30 | Grace period for arriving late and no-show threshold |
| `yard.off_window_action` | wait | Outside the window or another day: allow / wait / reject |
| `yard.walk_in_action` | wait | No appointment: allow / wait / reject |
| `yard.require_seal_when_loaded` | true | Loaded with no seal goes on hold |
| `yard.allow_unplanned_moves` | true | Moves without a task |
| `yard.close_appointment_on_checkout` | false | Check-out closes the appointment or requires it to be closed |
| `yard.dwell_alert_hours` | 48 | Long-stay alert |
| `yard.detention_free_hours` | 2 | Free time before detention |
| `yard.detention_free_hours_by_carrier` | {} | Free time per carrier code |

## Link with truck loading

The loads module (another block) doesn't depend on this one, nor the other way around. The contract is by trailer number and text:

- `yard.load_update { warehouseCode, number, carrierCode?, loadReference, status: loading | closed | none }`.
- On close (`closed`) the equipment is marked loaded; check-out requires a recorded seal and that the one read matches.
- While it's `loading`, check-out is refused because the load is open.

When integrating, closing a load should call `ctx.call('yard.load_update', ...)` inside its transaction.

## Public sources consulted

1. Oracle E-Business Suite, Yard Management (concepts: areas, spots, equipment by SCAC + number, gate in/out, moves, seals, detention, exceptions): https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm
2. Infor Yard Management, Gate management (data captured at the gatehouse, destination assignment, task directed to the driver): https://docs.infor.com/yms/2021.x/en-us/ymsug/bci1586444674849.html
3. Inbound Logistics, "YMS Update: Turning Yards Into Strategic Ground" (visibility, dwell, detention, door scheduling, jockey tasks): https://www.inboundlogistics.com/articles/yms-update-turning-yards-into-strategic-ground/
4. FarEye, "What is detention time in trucking" (typical free time of 1 to 2 hours, causes): https://fareye.com/resources/blogs/what-is-detention-trucking-time
5. DHL, "Demurrage, detention and storage charges" (difference between demurrage and detention, and free time for containers): https://www.dhl.com/gb-en/home/global-forwarding/freight-forwarding-education-center/demurrage-detention-and-storage-charges.html

They were used only to understand the processes. The design, the names and the code are our own.

## Gap matrix

Baseline: commit `4703d90` (starting point of the `bloque-patio` branch), where `yard.ts` had only `dock.schedule`, `dock.update`, `view.dock_schedule` and cross-dock.

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Yard areas (entry, exit, parking, empties, washout) | missing | done | `yard.area_create`; test "creates areas, slots and doors…" |
| Slots with a code, refrigerated | missing | done | `yard.slot_create`; same test |
| Slot code that clashes with a location / duplicated | missing | done | same test (`Ya hay ubicaciones`, `repetidos`) |
| Archive an occupied / reserved slot | missing | done | `yard.slot_archive`; test "a slot with equipment isn't archived" |
| Doors with direction and refrigerated | partial (dock door = location) | done | `yard.door_set`; setup test |
| Door blocked / released | missing | done | `yard.door_block`, `yard.door_unblock`; tests "blocking a door…" |
| Blocking cancels moves on the way | missing | done | test "blocking a door cancels what was headed to it" |
| Appointment with expected equipment and seal | partial (nothing expected) | done | `dock.schedule` + migration 060 |
| Check-in with an appointment, appointment becomes active | partial (manual with dock.update) | done | `yard.check_in`; test "with an on-time appointment" |
| Equipment already in the yard | missing | done | unique index + test "the same equipment doesn't come in twice" |
| Same number from another carrier | missing | done | same test |
| No appointment: allow / wait / reject | missing | done | test "no appointment: depending on the setting…" |
| Late / early / other-day appointment with grace period | missing | done | test "late, early or other-day appointment…" |
| Canceled or already used appointment | missing | done | test "an appointment already used, canceled…" |
| Equipment different from the appointment's | missing | done | test "equipment different from the appointment's arrives" |
| Seal different from the expected one / loaded with no seal | missing | done | test "seal different from the expected one…" |
| Refrigerated to a slot with power | missing | done | test "refrigerated prefers a slot with power" |
| No free slot | missing | done (stays at the gatehouse + `no_slot` alert) | `view.yard_alerts`; covered by code, no dedicated test |
| Yard driver task with suggested door and reservation | missing | done | `yard.move_request` auto; test "suggests the appointment's door…" |
| Take a task / someone else's task | missing | done | `yard.move_claim`; same test |
| Door occupied / blocked / in the other direction | missing | done | test "door occupied, blocked or in the other direction" |
| On hold or waiting doesn't go to a door | missing | done | same test |
| Equipment that isn't where it says + correction | missing | done | test "equipment that isn't where it says…" |
| Wrong door (with and without a reason) | missing | done | test "wrong door…" |
| Move without a task (allowed or not) | missing | done | test "move without a task…" |
| Wrong equipment at the door of an active appointment | missing | done | same test (`wrong_equipment_at_door` alert) |
| Equipment at a door other than its appointment's | missing | done | same test (`appointment_door_mismatch` alert) |
| Seals: verify, apply, remove, broken | missing | done (broken without a dedicated test) | `yard.seal_record`; check-out tests |
| Loaded/empty change | missing | done | `yard.set_load_state` |
| Link with loads by trailer number | missing | done (contract by text) | `yard.load_update`; test "outbound load…" |
| Check-out on hold | missing | done | test "on hold doesn't leave…" |
| Check-out loaded with what it brought | missing | done | same test |
| Check-out with an active appointment / automatic close | missing | done | check-out tests |
| Check-out with an open load / no seal / different seal | missing | done | test "outbound load…" |
| Appointment completed with equipment at the door | missing | done | test "on hold doesn't leave…" (alert) |
| Stay and detention per carrier | missing | done | `view.yard_equipment`; test "long stay and detention…" |
| No-show: alert and marking | partial (manual) | done | `yard.mark_no_shows`; test "appointment that didn't arrive…" |
| Immutable yard log | missing | done | test "the yard log can't be deleted…" |
| Isolation per organization | n/a | done | test "another organization doesn't see the yard" |
| Permissions: gatehouse vs supervisor vs operator | missing | done | test "a yard driver can't change the setup" |
| Yard screen (map, alerts, actions) | missing | done | `apps/web/src/pages/Patio.tsx`, route `/patio`, e2e `pantallas.spec.ts` |
| RF Gatehouse and Move trailer | missing | done | `ui.ts` (`yard_check_in`, `yard_move`); test "yard RF screens" |

Test names are written in Spanish in the code; they are quoted here in English.

## Pending (honestly)

- **Tractor and trailer in tandem / drop and hook**: today each unit is recorded separately; there's no "this tractor brought this trailer" link and no "bobtail" tractor check-out tied to the check-in.
- **Check-in inspection** (unit checklist: tires, floor, odor, reefer temperature) with photos: doesn't exist; you can only put equipment on hold with a reason.
- **Washout**: the area exists, but there's no washout task and no "washed / pending wash" status for the equipment.
- **Detention billing**: it's calculated, but it doesn't create a charge in the 3PL billing module or invoice the carrier.
- **Graphical map** with coordinates: the screen is a list by area and door, as requested.
- **Yard shared between warehouses** and transfers between yards.
- **Bulk import** of areas, slots and doors: left out so it wouldn't clash with the migration's load order; today they're created by command (the slots one accepts a list).
- **Reserving doors by appointment with a schedule** (the appointment validates clashes; the door suggestion doesn't look at that door's future appointments, only whether it's free now).
- **Real integration with the loads module**: closing a load still has to call `yard.load_update`.
- **Demo data** for the yard in `demo/seed.ts`.
