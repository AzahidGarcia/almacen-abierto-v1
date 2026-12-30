<!-- fuente: docs/procesos/reglas-propias.md dbd20e097089 -->
# Custom rules: research, gaps and status

[Español](../../procesos/reglas-propias.md) · **English** · [简体中文](../../zh-CN/procesos/reglas-propias.md) · [日本語](../../ja/procesos/reglas-propias.md) · [Português](../../pt-BR/procesos/reglas-propias.md) · [Deutsch](../../de/procesos/reglas-propias.md)

Block: custom rules engine. The project owner asked that, on top of
the predefined rules, the system "adapt and be flexible for custom
rules", explained in the manuals. The owner's original complaint about commercial
WMSs: customizations to screens and commands broke the flows.
That's why the design aims for rules that are **powerful but unable to break the
system**: a declarative language with a closed catalog, simulation enforced by
the lifecycle, versions you can roll back in one step, and protections a
rule can't turn off.

Branch: `ola2-motor`. Tests: `apps/server/test/reglas-propias.test.ts` (28).
Engine: `apps/server/src/core/custom-rules.ts`; language and catalog:
`core/custom-rules-schema.ts`; templates: `core/custom-rule-templates.ts`;
commands: `modules/rules.ts`; screen: `apps/web/src/pages/Reglas.tsx`;
manual: `docs/manual-reglas-propias.md`.

This document doesn't repeat the locations, receiving or picking research; it
builds on it (core rules in `location-rules.ts`, putaway in
`putaway.ts`/`putaway-rules.ts`, allocation in `outbound-core.ts`).

---

## 1. Process catalog

### 1.1 Defining a custom rule

**What it is.** A warehouse policy the system doesn't ship with and that combines
data: about the product (class and its parents, family, groups, custom attributes,
temperature, hazard, controlled, weight), the lot (expiration date, days remaining),
the location (zone, usage, physical type, aisle, level, contents, what's
above and below in the same rack), the owner, the customer, the order, the
quantity, the time and the day, and who's doing the work.

**Who.** The warehouse or quality manager requests it; system administration
(or the implementer) configures it; supervisors look it up.

**Variants you see on the floor** (grouped by the point in the flow where
they need to bite, because a rule in the wrong place either isn't enforced or
gets in the way):
- *Segregation and compatibility on storing*: chemicals never above
  food or next to it (health regulations on storing toxic materials);
  wet and dry goods kept apart; allergens kept apart; fragile items off the floor;
  owners that don't share a slot; a maximum of distinct SKUs on one picking
  face.
- *Directed putaway*: heavy items low (ergonomics), fast movers close to the dock,
  exclude high levels for a certain item, prefer a zone for an owner.
- *Rotation and allocation*: FEFO with minimum shelf life on delivery for a certain
  customer (a contractual requirement from retail chains: the lot must arrive with N days left),
  prefer picking over reserve, exclude a zone.
- *Process validations*: required temperature when receiving refrigerated goods,
  double check of controlled substances when picking, large or after-hours adjustments
  with approval, a required field when packing for a customer.
- *Task assignment*: priority for an urgent customer, controlled substance
  tasks only for one role, tasks sent to a work zone.

**What's configured.** Hook point, conditions (all / any /
not, nestable), actions from a closed catalog per point, scope
(organization, warehouse, owner, zone), priority and behavior if the rule
fails (ignore or stop).

**Exceptions.**
- A field that doesn't exist, is misspelled or doesn't exist at that point; an operator that
  doesn't apply to the type; a value in the wrong shape (date, list, number);
  an action from another point; a message with a field that doesn't exist: refused on
  save with the list of problems in Spanish.
- A huge rule or one with deep nesting (by mistake or abuse): limits of 16
  KB, 6 levels, 60 conditions and 10 actions.
- Trying to sneak in code or regular expressions (`regex`, functions):
  they don't exist in the language; the strict schema refuses them.
- A scope beyond your own (someone with a single warehouse wanting a rule for
  the whole organization): refused.

### 1.2 Test and simulate before turning it on

**What it is.** Knowing who the rule would affect before it bites on the floor.

**Who.** Whoever configures it and whoever approves it.

**Variants.** A case written by hand (field values); a real sample depending on
the point: latest movements into locations, latest commands for the process,
recent receipts (putaway suggestion with and without the rule), open
orders (allocation with and without the rule) and open tasks (the priority, role or
zone it would give them). There's also the *in testing* status: the rule runs in
real operations but only reports what it would have done and leaves it in its log.

**Exceptions.**
- The simulation must not write anything even if allocation reserves
  inventory: everything runs inside a *savepoint* that's rolled back (just like
  `wave.preview`); tested by counting allocations and events before and after.
- Sample data with the *current* contents of the locations (not the
  historical ones): this is stated in the result's note.
- A rule in testing that would block doesn't stop the work: it only warns.

### 1.3 Turn on, pause, archive

**What it is.** Lifecycle: draft → in testing → active → paused →
archived (and from archived back to draft).

**Who.** Administration; turning on a rule that blocks, requires
approval or asks for data is approved by someone else (adjustable with
`rules.activation_requires_approval`).

**Exceptions.**
- Invalid transition (archived → active): refused with a message.
- Whoever turns it on can't approve their own request.
- Emergency: `rules.enabled = false` turns off all of the organization's custom rules
  without touching each one.

### 1.4 Operating with rules on the floor

**What it is.** What the person sees when a rule applies.

**Variants and exceptions.**
- *Block*: a clear message with the rule code ("… (rule SEG-QUIM)");
  stable error code `rule_blocked` for integrations.
- *Warning*: the work continues; the command result includes `ruleWarnings` and the
  screen shows it as a warning.
- *Ask for data* (`rule_needs_data`): the RF terminal asks for the data and resends;
  through the API it's resent with `ruleData`. Data that doesn't match (wrong second
  scan): it's blocked, asking to scan again.
- *Require approval* (`rule_needs_approval`): a request for the full command
  is created in Approvals; when approved it runs as requested (with the
  extra data). In a *dry run* no request is created: it just warns.
- *Counts, corrections and voids*: no custom rule blocks them
  (recording reality and undoing human errors must always be
  possible).
- *Putaway suggestion with no place* because the rules excluded everything: no
  location that breaks the rule is suggested; the core's overflow applies.

### 1.5 Changing a rule and going back to a version

**What it is.** Each change saves a new immutable version with a note and author;
"go back to this one" creates a new version identical to the chosen one.

**Exceptions.** Editing an active rule that blocks requires the same approval
as turning it on; versions can't be edited or deleted (the
database prevents it).

### 1.6 A rule that fails

**What it is.** An error while evaluating (a code rule with a bug, timeout,
an invalid action returned by code).

**Exceptions.** It's recorded in the rule's log with the reason; depending on
its setting it's ignored (the work continues) or stopped with "couldn't be evaluated…
ask for it to be reviewed". Maximum time per point: `rules.eval_budget_ms`.

### 1.7 Code rules (programmers)

**What it is.** For what the language can't do (counting, adding up, comparing
fields). They're registered in the local layer with `registerCodeRule` and use the
same points, actions and protections. A real example: at most two distinct SKUs
per picking location (`src/local/ejemplo-regla.ts`).

---

## 2. Public sources consulted

Only to understand processes and risks; nothing was copied.

1. Oracle Warehouse Management, *Rules Engine* (public implementation guide): rule types (putaway, picking, task type, label), restrictions, sort criteria, strategies, weight or priority, and the recommendation to test with real volumes. https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210921.htm
2. Washington Administrative Code 246-215-07200 (food code): toxic materials are kept apart from food and **not stored above** it. Basis for the "chemicals above food" template. https://lawfilesext.leg.wa.gov/law/WAC/WAC%20246%20%20TITLE/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-07200.htm
3. Racklify, *How to check minimum remaining shelf life at retail delivery*: minimum shelf life on delivery as a buyer requirement (example "90 days on receipt") and choosing lots with margin. Basis for "customer with FEFO and minimum days". https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
4. Minnesota Board of Pharmacy, guidance on barcode scanning when stocking and restocking medications (scanning at two or more points, independent double check for high-risk items). Basis for "controlled substances with double scan". https://mn.gov/boards/assets/Guidance%20Concerning%20the%20Use%20of%20Medication%20Bar%20Code%20Scanning%20During%20Stocking%20of%20Automated%20Drug%20Distribution%20Systems%20in%20Hospitals_tcm21-308316.pdf
5. *A JSON DSL doesn't make your rules no-code* (DEV Community): a JSON rules language needs a schema, field validation against a catalog, an evaluator with closed operators (never `eval`), versions, permissions and tested rollback. It guided the validation on save. https://dev.to/snehasishkonger/a-json-dsl-doesnt-make-your-rules-no-code-it-just-moves-the-code-into-json-1fb5
6. json-logic-engine (GitHub): reference for logical rules in JSON with closed operators; the idea was taken, not the format. https://github.com/json-logic/json-logic-engine
7. SCMR, *Can AI help simplify put-away rule configuration in WMS?*: configuring putaway rules is one of the most expensive parts of an implementation. https://www.scmr.com/article/can-ai-help-simplify-put-away-rule-configuration-in-wms/Artificial_Intelligence

---

## 3. Gap matrix

"Before" status against the base branch (`fase-9`, 28560e6). Evidence: a test in
`test/reglas-propias.test.ts` unless stated otherwise.

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Rules without programming (closed-catalog JSON) | missing | done | `rule.create`; "refuses fields that don't exist…" |
| Validation on save with messages in Spanish | missing | done | "the rule.create command explains the problems…" |
| No user code or regex; size and nesting limits | missing | done | "refuses code, expressions and rules that are too large" |
| Point: movement into a location (block / warn / approve / data) | missing | done | "blocks chemicals above food…", "priority and conflicts" |
| Location contents and levels above/below as a condition | missing | done | `location.contents.*`, `location.below/above.classes` |
| Parent classes count (ALIM-SEC within ALIM) | missing | done | "wet and dry goods don't share a location" |
| Point: putaway suggestion (prefer / exclude) | missing (only zone and ABC settings) | done | "heavy items are suggested low…" |
| Putaway avoids what a movement rule would block | missing | done | same test (NO-ESA) |
| No place because of rules: doesn't suggest something that breaks the rule | missing | done | same test (`toBeNull`) |
| Point: allocation order (rotation, minimum days, prefer/exclude) per customer | partial (setting per owner/item, not per customer) | done | "customer with FEFO and 60 minimum days" |
| Point: validations on receiving | missing | done | "requires the temperature when receiving refrigerated goods" |
| Point: validations on adjusting (approval) | partial (fixed core threshold) | done | "the custom rule requires approval even if the core doesn't" |
| Point: picking (double scan), packing (data when closing a box), shipping (block per customer) | missing | done | "double scan when picking, data when closing a box and block when shipping" |
| Ask for extra data / second scan; data that doesn't match | missing | done | "asks for extra data (second scan)…", "the API says which data is missing" |
| Approval required by a rule and execution on approval | missing | done | "the custom rule requires approval…" |
| Point: task assignment (priority, role, zone) | missing | done | "changes the priority and reserves for a role" |
| task.next / task.claim respect the reserved role | missing | done | same test |
| Simulation with a hand-written case | missing | done | "a hand-written case and the latest movements" |
| Simulation against real data (movements, commands, receipts, orders, tasks) without writing | missing | done | same test and "customer with FEFO…" (counts allocations) |
| In-testing status (only warns and records) | missing | done | "in testing it only warns…" |
| Immutable versions and one-step rollback | missing | done | "each change is a version…" |
| Turning on a blocking rule requires approval (adjustable) | missing | done | "turning on a rule that blocks requires approval…" |
| Invalid transitions | missing | done | "archived can't go to active" |
| Explicit priority, "allow" as an exception, the most severe wins | missing | done | "the lowest number goes first…" |
| A rule that fails: ignore or stop | missing | done | "a code rule that fails…" |
| Maximum evaluation time | missing | done | "respects the maximum evaluation time" |
| Invalid actions returned by code are refused | missing | done | "what a code rule returns goes through the catalog" |
| Counts and corrections never blocked | n/a | done | `movement.correct` in the segregation test |
| Isolation per organization and creator's scope | partial (core) | done | "permissions, scope and isolation per organization" |
| Scope per warehouse (and owner, zone) | missing | done | "a rule scoped to a warehouse doesn't touch another warehouse" |
| Master switch | missing | done | "the master switch turns off all rules" |
| Nothing is deleted (rules, versions, log) | n/a | done | `protect_table` + triggers; DELETE/UPDATE test |
| TypeScript rules in the local layer, with an example and a test | partial (only command `extend`) | done | "example: at most 2 distinct items…" |
| Common templates | missing | done (11) | "every template produces valid rules" |
| Screen: list, guided editor, advanced JSON, simulation, history, turn on/pause | missing | done | `apps/web/src/pages/Reglas.tsx`, route `/reglas` |
| RF: ask for the rule's data and resend | missing | done (no e2e test) | `apps/web/src/rf/RfRunner.tsx` |
| Manual with examples per industry | missing | done (text; screenshots pending) | `docs/manual-reglas-propias.md` |

Test names are written in Spanish in the code; they are quoted here in English.

---

## 4. Design, in brief

- **Language.** `{ when?, then[] }`; leaves `{ field, op, value }`; groups
  `all` / `any` / `not`. Fields from a catalog with a type and the points where
  they exist; dynamic ones only with a known prefix and a simple name
  (`item.attr.x`, `location.attr.x`, `input.x`, `data.x`). Closed
  operators; evaluation is a comparison, never code.
- **Lazy facts.** Each field is looked up only if a rule uses it, once
  per evaluation. Live rules are read once per transaction.
- **Combination.** Ascending priority; severity block > approve > data
  > warn; `allow` cuts off the ones after it; in testing it only warns.
- **Simulation.** `AsyncLocalStorage` adds or removes the candidate rule only
  inside the call (for putaway and allocation) and a savepoint rolls
  everything back; the log isn't written during simulation or in read-only
  transactions.
- **Approvals.** A rule that requires approval throws `RuleApprovalNeeded`;
  the bus creates the request in a new transaction and `approval.decide`
  runs it with `approvalId` (the rule lets it through) and the `ruleData`.

### Lines added to shared files (for integration)

- `core/inventory.ts` (`applyMovement`), after `assertDestinationAllows`:
  `await applyLocationRules(ctx, { type, itemId, ownerId, lotId, qty, toLocationId, fromLocationId, status, warehouseId });` + its import.
- `core/putaway.ts` (`suggestPutaway`, first line of `firstAllowed`):
  `rows = await rankPutawayCandidates(db, orgId, { warehouseId, itemId, ownerId, lotId, qty, status }, rows);` + import.
- `core/putaway-rules.ts` (`searchZones`): `const list = [...rows];` became
  `const list = await rankPutawayCandidates(db, null, { warehouseId, itemId, lotId, qty }, [...rows]);` + import.
- `modules/outbound-core.ts` (`allocateOrder`), before `const portions = …`:
  `candidates.splice(0, candidates.length, ...(await applyAllocationRules(ctx, { orderId, warehouseId, ownerId, itemId, qty }, candidates)));` + import.
- `core/bus.ts`: `ExecuteOptions.ruleData`; `ctx.ruleData`; after `runLayers`,
  `applyTaskAssignRules(ctx)` and `ruleWarnings` in the result; in `execute`,
  `RuleApprovalNeeded` → `requestRuleApproval` (new private method).
- `core/types.ts`: `CommandContext.ruleData?`.
- `http/app.ts`: the body of `/api/commands/:name` accepts `ruleData`
  (cleaned with `sanitizeRuleData`).
- `modules/security.ts` (`approval.decide`): reads `impact` and passes
  `ruleData` when running what was approved.
- `modules/tasks.ts` (`task.next`): optional `workZone` input and filter by
  `payload.requiredRole` / `payload.workZone`.
- `modules/index.ts`: `registerRules` at the end of `coreModules`.
- Web: `App.tsx` (route `/reglas` and menu entry), `lib/api.ts`
  (`ruleData`), `components/ui.tsx` (`ruleWarnings` as a warning),
  `rf/RfRunner.tsx` (screen for the requested data), e2e `pantallas.spec.ts`.
- Migration `120_reglas_propias.sql` (tables `custom_rule`,
  `custom_rule_version`, `custom_rule_event`; index `task_created`).

---

## 5. Pending for another pass (honestly)

- **Families and groups.** This wave's "rules" block is modeling them;
  here `item.family` and `item.groups` read the item's `family`/`groups`
  attributes. When integrating, they should read the tables that block creates (a
  change in `Facts.get`).
- **Manual screenshots** per industry: the text and the JSON are there; the
  images are missing (generate them with `apps/e2e` once the demo ships with example rules).
  Playwright wasn't run here (no browsers are installed, and the e2e database and
  port are shared).
- **Historical facts in the simulation**: the current contents of the
  locations are used, not those at the date of the movement.
- **More fields**: free-form location dimensions, total weight per level,
  dock appointment window, carrier on receiving, LPN and container
  type. They're added in the catalog and in `Facts.get`.
- **Guided editor** with a single level ("all" or "any"); nested conditions are
  written in advanced mode.
- **Hooks per process**: the packing and shipping validations use the
  generic hook (command input); the container's own fields (closed weight, box type)
  and the load's (license plate, seal) still need to be exposed.
- **Task role on assignment**: `task.assign` checks the role; `task.next`
  filters by it; the reservation still needs to show up on the Tasks and Labor screens.
- **Log**: the events of a blocked operation are rolled back with it
  (the command's failure record remains, with the message and the rule
  code); if you want to count blocks per rule, they need to be written
  outside the transaction.
