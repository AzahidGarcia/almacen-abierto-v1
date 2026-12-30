<!-- fuente: docs/procesos/labor.md 4c12623ede83 -->
# Labor: standards, performance and indirect time

[Español](../../procesos/labor.md) · **English** · [简体中文](../../zh-CN/procesos/labor.md) · [日本語](../../ja/procesos/labor.md) · [Português](../../pt-BR/procesos/labor.md) · [Deutsch](../../de/procesos/labor.md)

Block: yard, dock doors and labor · Branch: `bloque-patio` · Code: `apps/server/src/modules/labor.ts` · Tests: `apps/server/test/labor.test.ts`

## Why it matters

Labor is usually the biggest cost in a distribution center. Counting "tasks per hour" (what `view.productivity` already did) is no good for comparing people: picking 40 pieces from one location isn't the same workload as picking 2 pieces from 5 locations. A labor system compares against a **standard**: how long that particular task should take. That way 100 % means "worked at the expected pace" no matter what they were assigned, and the supervisor can coach or rebalance based on data instead of impressions.

## Roles

| Role | What they do | In almacen-abierto |
|---|---|---|
| Industrial engineering / continuous improvement | Defines and reviews standards per task type | `labor.standard_set`, `labor.standard_archive` (supervisor) |
| Shift supervisor | Reviews performance per person and shift, records group indirect time (meetings), voids entries made by mistake | `view.labor_performance`, `labor.indirect_log`, `labor.indirect_void` |
| Operator / yard driver | Takes tasks (starts their clock), clocks their own indirect time | `task.claim`, `yard.move_claim`, `labor.indirect_start` / `stop` |

## Process catalog

### 1. Standards per task type
- Standard = fixed seconds per task + seconds per unit + seconds per location visited, per warehouse and task type (`putaway`, `pick`, `count`, `replenish`, `move`, `yard_move` and whatever other modules add).
- A change doesn't rewrite history: the previous standard is archived and the new one applies from that moment on. Each task is measured against the standard in effect when it finished.
- Real-world variants still pending: standard per zone, per equipment type (forklift vs pallet jack), per quantity range, and travel times by distance.
- Exceptions: a task type with no standard (the task counts, but doesn't add to the percentage and is reported as "no standard"); removing a standard that doesn't exist.

### 2. Actual task time
- Start = when the person takes the task (`task.claim`, `yard.move_claim`). End = when it's finished.
- Exceptions:
  - Task confirmed without taking it first (no start): its time is estimated from the same person's previous activity in the same shift, with a cap (`labor.max_gap_minutes`). It's reported as "estimated".
  - No previous activity: the task is left "without time" and doesn't count toward the percentage, so it doesn't inflate it.
  - Task released without progress: its start is cleared so it isn't charged to whoever takes it next.

### 3. Shifts
- Shifts per warehouse with a local start and end time (`labor.shifts`); a shift can cross midnight and counts toward the day it started.
- Exception: activity outside every shift is grouped as "no shift".

### 4. Indirect time
- Paid time that produces no tasks: meeting, cleaning, waiting, training, maintenance, break, other (adjustable list `labor.indirect_reasons`).
- The person opens and closes it; the supervisor can record it afterwards with a start and end.
- Exceptions: a reason that doesn't exist, two open at the same time, records that overlap, an end before the start or in the future, an entry for the wrong person (it's voided with a reason; it isn't deleted).

### 5. Performance per person and shift (supervisor view)
- Per person, shift date and shift: tasks, units, locations, minutes earned, actual minutes, indirect minutes by reason, unrecorded minutes (from the first to the last record, whatever isn't a task or indirect time) and **performance % = earned ÷ actual** for tasks that have a standard and a time.
- Breakdown by task type with its own percentage.
- `Labor` screen (`/labor`): metrics for the period, a table per person and shift, standards with quick add, indirect time with voiding, and buttons to clock your own indirect time.

## How it relates to what already existed

`view.productivity` (analytics.ts) averages minutes per task and tasks per hour using `finished_at - started_at`. Reviewing it showed that most tasks stored `started_at` at the same instant as `finished_at` (it was set on confirmation), so the average came out as zero. Now `task.claim` sets the start, which also fixes that report. `view.productivity` was left as is; `view.labor_performance` is the new view against standard.

## Settings

| Setting | Default | Levels |
|---|---|---|
| `labor.shifts` | T1 06–14, T2 14–22, T3 22–06 | organization, warehouse |
| `labor.indirect_reasons` | meeting, cleaning, waiting, training, maintenance, break, other (stored as junta, limpieza, espera, capacitacion, mantenimiento, descanso, otro) | organization, warehouse |
| `labor.max_gap_minutes` | 30 | organization, warehouse |

## Public sources consulted

1. Infios (glossary), "Engineered labor standards" (standards from time studies, breakdown into motions and allowances): https://www.infios.com/en/knowledge-center/glossary/wms-engineered-labor-standards
2. Oracle E-Business Suite, Labor Management (standards with transaction, travel and idle time; transactions without a standard excluded from the score; actual vs expected comparison): https://docs.oracle.com/cd/E26401_01/doc.122/e48830/T211976T457707.htm
3. Umbrex, "Labor Management and Productivity Optimization" (performance against standard, separating worker causes from structural ones, start-, mid- and end-of-shift routines): https://umbrex.com/resources/warehouse-management-system-playbook/labor-management-and-productivity-optimization/
4. SAP Help, Labor Management in the warehouse monitor (planned vs executed work, direct and indirect labor, indirect tasks, each person sees only their own data and the supervisor sees their group's): https://help.sap.com/saphelp_ewm2007/helpdata/en/46/24f405795d4255e10000000a1553f6/content.htm
5. Oracle E-Business Suite, Yard Management (yard moves are also measured as work): https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm

They were used only to understand the process; the formulas and the design are our own and are explained in the code.

## Gap matrix

Baseline: commit `4703d90` (starting point of the `bloque-patio` branch).

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Standard per task type and warehouse (fixed + unit + location) | missing | done | `labor.standard_set`; test "a standard change keeps the previous one…" |
| Standards history (each task with the one in effect when it finished) | missing | done | same test + calculation with two picking standards |
| Task type and permission validation | missing | done | test "validates the task type and permissions" |
| Task start when it's taken | partial (start = end) | done | `task.claim`; test "taking a task sets the start…" |
| Releasing without progress clears the start | missing | done | same test |
| Task with no start: estimated with a cap | missing | done | test "calculates earned vs actual…" (2 estimated) |
| Task with no start and no previous activity doesn't inflate | missing | done | test "a task with no start and no previous activity…" |
| Task with no standard is reported separately | missing | done | test "calculates earned vs actual…" |
| Configurable shifts, night shift | missing | done | `shiftOf` tests and "shifts are configured per warehouse" |
| Performance per person and shift (%) | missing (tasks/hour only) | done | `view.labor_performance`; test with simulated times |
| Breakdown by task type | partial | done | same test (`byKind`) |
| Unrecorded time | missing | done | same test (10 min) |
| Indirect time with a reason (open / close) | missing | done | test "opens and closes with a valid reason…" |
| Invalid reason / two open | missing | done | same test |
| Supervisor record without overlapping | missing | done | test "the supervisor records past time…" |
| Void an entry made by mistake (without deleting) | missing | done | same test |
| Yard driver moves count as labor | missing | done | `yard_move` in `view.labor_performance` (covered by code; the labor tests use floor tasks) |
| The operator doesn't see others' performance | n/a | done | test "the operator doesn't see the performance…" |
| Each person sees only their own performance | missing | done | `view.my_labor`; test "the operator doesn't see others' performance, only their own" |
| Supervisor view | missing | done | `apps/web/src/pages/Labor.tsx`, route `/labor`, e2e `pantallas.spec.ts` |

Test names are written in Spanish in the code; they are quoted here in English.

## Pending (honestly)

- **Clock-in and clock-out (time clock)**: "unrecorded time" is measured between the first and the last record in the shift, not against paid time. With clock-in/out, real utilization could be measured (direct time ÷ paid time).
- **Finer standards**: per zone, per equipment, per quantity range, per distance traveled (requires location coordinates) and explicit allowances (PF&D).
- **Ratings and incentive board**: there are no tiers (excellent, standard, slow) and no pay for performance; that's each company's decision and has labor-law implications.
- **Indirect time overlapping with tasks**: if someone confirms a task while they have indirect time open, both count; it should warn or close it automatically.
- **Workforce planning** (how many people I need tomorrow based on pending work and the standards).
- **Performance test** of the calculation with months of history: today it's calculated in memory per period; for long periods a daily summary table would be better.
