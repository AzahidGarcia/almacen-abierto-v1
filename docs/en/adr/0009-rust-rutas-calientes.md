<!-- fuente: docs/adr/0009-rust-rutas-calientes.md 6de321e18f2e -->
# ADR 0009: Rust on the hot paths and a desktop app

[Español](../../adr/0009-rust-rutas-calientes.md) · **English** · [简体中文](../../zh-CN/adr/0009-rust-rutas-calientes.md) · [日本語](../../ja/adr/0009-rust-rutas-calientes.md) · [Português](../../pt-BR/adr/0009-rust-rutas-calientes.md) · [Deutsch](../../de/adr/0009-rust-rutas-calientes.md)

## At a glance

- **What it is:** the decision not to port the "move" core or pick allocation to Rust (it was measured; the fast SQL path for move is already wired in) and to offer an optional desktop app with Tauri 2.
- **Go straight to:** [Part 1: Rust](#part-1-port-move-and-pick-allocation-to-rust) · [Update: SQL move function](#update-wave-6-the-sql-move-function-was-wired-in) · [Part 2: Tauri](#part-2-desktop-app-with-tauri-2)

Date: 2026-12-23 · Status: accepted (part 1: don't port to Rust; the fast SQL path for move is already wired in, see [Update](#update-wave-6-the-sql-move-function-was-wired-in); part 2: Tauri as an optional wrapper)

Prototype, tests and measurement scripts: [native/](../../../native/README.md).
Desktop app: [apps/desktop/](../../../apps/desktop/README.en.md).

## Part 1: port "move" and pick allocation to Rust?

### Context

In warehouses, what matters most is that every RF scanner read responds
instantly. `inventory.move` is the most used command on the floor and it was already optimized from
28 to 12 round trips to the database (migration 140). With 50 operators at once,
Node gets close to 100% CPU and a good part of that is writing to the socket; Postgres
spends about 3.4 ms of CPU per movement and Node about 1.7 ms. The owner's
question: is it worth using something more modern and fast, like Rust, where it pays off, without
rewriting everything (there are 426 tests passing)?

Options measured, all with the same data and movements as the server's
bench (1,000 locations, 200 items, 1-piece movements):

- **bus**: the current command in TypeScript.
- **TS client, 2 trips**: the common-case logic in TypeScript, but
  requesting everything in one trip (reads and locking the balance) and writing in
  another. It's the control: it separates "fewer trips" from "another language".
- **Rust client, 2 trips**: exactly the same, in Rust with tokio-postgres
  (a separate binary, `native/rust`).
- **PL/pgSQL function**: the whole command in a single call to the database
  (`wms_proto.mover`), called from Node and from Rust.

The fast variants only handle the common case; if the movement has a
lot, serial number, block, custom rules, physical limits, forbidden mixing,
insufficient balance, etc., it rolls back and the usual bus runs. The
parity test (`native/bench/paridad.ts`) runs 309 cases (300 common ones and 9 that must
go to the normal path) and confirms that all four variants leave the database
**identical** to the bus: balances, movement ledger, command log, events, failures and
audit, as well as the same results and error messages. The test
checks itself: a copy with one piece of difference comes out "different".

### Numbers

Machine: 4 CPUs, 15 GB, Postgres 16 on the same machine, shared with four other
agents running tests at the same time (which is why ranges are given).
5,000 movements measured per run, 3 interleaved runs, median. CPU in
milliseconds per movement; "client" is the Node or Rust process.

**50 operators at once** (the plan's target is a median under 100 ms):

| Variant | Trips | Movements/s (range) | Median ms (range) | p95 ms | Client CPU | Postgres CPU | Total CPU |
|---|---|---|---|---|---|---|---|
| bus (current) | 12 | 532 (478 to 540) | 90 (89 to 102) | 136 | 1.41 | 3.02 | 4.43 |
| TS client, 2 trips | 2* | 914 (808 to 991) | 52 (49 to 56) | 94 | 0.60 | 2.38 | 2.98 |
| PL/pgSQL function from Node | 1 | 1,554 (1,161 to 1,724) | 26 (26 to 34) | 67 | 0.10 | 1.88 | 1.98 |
| Rust client, 2 trips | 2 | 1,457 (1,334 to 1,820) | 31 (25 to 34) | 65 | 0.10 | 2.10 | 2.20 |
| PL/pgSQL function from Rust | 1 | 1,705 (1,523 to 1,997) | 24 (22 to 25) | 68 | 0.04 | 1.79 | 1.82 |

**A single operator** (latency without contention):

| Variant | Median ms | p95 ms | Client CPU | Postgres CPU |
|---|---|---|---|---|
| bus (current) | 3.2 | 6.3 | 2.12 | 1.95 |
| TS client, 2 trips | 2.3 | 5.4 | 0.93 | 1.54 |
| PL/pgSQL function from Node | 1.8 | 3.1 | 0.25 | 1.37 |
| Rust client, 2 trips | 1.9 | 3.2 | 0.24 | 1.58 |
| PL/pgSQL function from Rust | 1.5 | 2.3 | 0.08 | 1.21 |

\* The trip counter shows 3 for the TS client: postgres.js sends anything
over 1 KB immediately and the rest a moment later, without waiting for a
response. It waits twice, just like the Rust one.

**Pick allocation** (`allocateOrder`, not ported; `wave.release` of 400
orders with 5 lines, a single connection):

| Measure | Total | Per line |
|---|---|---|
| Time | 7.7 s | 3.8 ms |
| Trips to the database | 45,653 | 22.8 |
| Node CPU | 3.6 s | 1.80 ms |
| Postgres CPU | 4.3 s | 2.17 ms |

### What the numbers say

1. **What weighs is the trips, not the language.** Going from 12 trips to 1
   triples the movements per second and lowers the median from 90 to 26 ms with 50
   at once, from Node, without Rust. It also lowers Postgres CPU from 3.0 to
   1.9 ms per movement: each trip is one more query Postgres has to
   receive, plan and answer.
2. **Rust only wins when the logic stays in the client.** With the same
   logic and 2 trips, Rust delivers 1.6 times more movements per second than
   TypeScript (1,457 versus 914) because it spends 0.10 ms of CPU instead of 0.60.
   But if the work is done in the database, the client spends almost nothing (0.10 ms in
   Node, 0.04 in Rust) and the difference falls within the noise (1,554 versus
   1,705, with overlapping ranges).
3. **With a single trip, the limit is Postgres.** At 1.8 to 1.9 ms of CPU per
   movement, 4 CPUs give a ceiling of about 2,000 movements per second, which is
   what was measured. No client, in any language, gets past that ceiling.
4. **Allocation is limited by round trips.** 22.8 trips per line:
   each line resolves 4 multi-level settings (strategy, minimum shelf life,
   pick from storage, pick by unit) and each one makes 4 queries in a row
   (`buildCandidates` in `core/config.ts`: item-warehouse, classes, families and
   the setting). Node and Postgres take turns (total CPU ≈ time). Rust would cut
   Node's half, making it twice as fast at most; resolving those settings once
   per item inside the command would remove about 14 of the 22.8 trips and
   most of the CPU on both sides, in TypeScript (estimated, not measured).

What the Rust prototype doesn't include, and would have to do in production:
HTTP, session, input validation (here Node does it with zod), permissions,
local layers and rules in code. A real Rust service would spend more than what was
measured and would add a network hop between Node and Rust. An add-on inside
Node (napi-rs) doesn't avoid that: it can't use the postgres.js transaction, so
it would have to take over the whole bus (command log, idempotency, audit,
events) for the command to remain a single transaction.

### Decision

- **Don't port** `inventory.move` or `allocateOrder` to Rust. Rust's advantage
  over TypeScript disappears once the trips to the database are removed, and the
  cost is high: a second language and its build toolchain in CI and in
  the Docker image, business rules duplicated in two languages, and a
  project the owner asked to keep simple and commented so that others can
  maintain it.
- **For move, the next step is a fast path in a single call to
  the database**, decided by the owner and done on its own branch (not this one,
  so as not to collide with the TypeScript optimization work running in
  parallel). Done in wave 6, see the update below:
  1. Turn `native/sql/mover_rapido.sql` into a migration (`wms.mover_rapido`).
  2. Have the `inventory.move` handler call it first and, if it answers
     "normal path", continue with `applyMovement` as today.
  3. Move the parity test to `apps/server/test` so it runs in CI.
  4. Add a test that fails if `core/inventory.ts`,
     `core/location-rules.ts`, `core/custom-rules.ts` or `core/owner-scope.ts` change
     without reviewing the list of cases in `wms_proto.motivo_camino_normal`. That's the
     main risk: a new rule in TypeScript that the fast path doesn't know about
     would be skipped silently.
  Expected gain with 50 at once: from about 530 to about 1,500 movements per
  second, median from 90 to about 26 ms and a third less CPU in Postgres.
- **If you'd rather not have rules in SQL**, the 2-trip TS client gives almost
  double today's throughput (914/s, 52 ms) without leaving TypeScript; it's the
  lowest-risk option.
- **For allocation**, resolve the multi-level settings once per item
  and command (a memo inside the transaction, like `core/lookup-memo.ts`), in
  TypeScript. Measure afterwards with `native/bench/medir.ts` (part 3).
- **When to revisit this decision:** if, with a single trip per movement, Node's CPU
  becomes the limit again (for example, because of HTTP and JSON with hundreds of
  RF scanners), or if a heavy in-memory calculation appears (picking route
  optimization, putaway with many constraints, 3D cartonization). There Rust does
  pay off, as a pure function without a database, with napi-rs.

### Consequences

- The prototype stays in `native/` as evidence and as the basis for the next
  step. It isn't built in CI and doesn't go into the image.
- The Rust toolchain was already installed on the work machine (cargo
  1.97); it didn't have to be installed. Crates used in the prototype, from crates.io:
  tokio, tokio-postgres, serde, serde_json and uuid.
- The numbers come from a shared machine with a local Postgres. With the database
  on another machine, each trip costs more (0.2 to 1 ms on the same network), so
  going from 12 trips to 1 matters even more than here, and the client's language
  even less.

### Update (wave 6): the SQL move function was wired in

Date: 2026-12-23. The owner approved wiring in the function, on one condition:
that a test compare TypeScript and SQL on every rule, so that no new
rule is left unreviewed in SQL. This is how it ended up:

- **Migration 200** (`apps/server/src/db/migrations/200_mover_rapido.sql`),
  `wms` schema, commented in Spanish:
  - `wms.mover_rapido_hechos()`: one query with everything that has to be checked
    (item by SKU, source, destination, blocks, destination contents,
    compartments, slots, the organization's rules).
  - `wms.mover_rapido_motivo()`: `NULL` if it's the common case, or the reason to
    go to the normal path (lot, serial number, hazardous, block, temperature,
    physical capacity, mixing, custom rules, groups, owners per location…).
  - `wms.mover_rapido()`: if the case is common, it writes balances, movement and
    event; if not, it returns `{"normal": motivo}` **without having written anything**.
- **Where it's called:** inside the `inventory.move` handler
  (`modules/inventory.ts` → `core/mover-rapido.ts`), in the bus's
  transaction. The bus keeps doing what it always does (validate with zod, permissions,
  warehouse, frozen user, idempotency, command log, rules at the end,
  events after the commit). If the function says "normal path", the
  handler continues with `applyMovement` in the same transaction and returns the usual result
  or error message. Before calling it, TypeScript checks, without
  another trip, what the function can't see: dry run, scanned lot/serial/owner,
  destination rules registered in code and custom rules for the
  `location.validate` hook (from the database, in code or from a simulation).
- **Switch** `inventory.move_fast_path` (multi-level setting,
  organization and warehouse, on by default). It's resolved with
  `core/config.ts` using the settings the bus already read, so when it's off it costs
  the same as before (26 queries, 12 round trips).
- **Parity as a repo test** (`apps/server/test/mover-paridad.test.ts`):
  two identical copies of the database, one with the fast path off and the other
  on; the same 360 steps: 310 common movements and 50 cases (one or
  more for each normal-path reason, dry run, idempotency, damaged status,
  note, per-owner scope, rules in code, per-warehouse switch and
  organization-wide rules). It requires the same result or error at each step, the same expected
  path and an identical database at the end (balances, ledger, command log, events,
  failures and audit). It was checked by hand that it fails if a check is removed from the
  SQL.
- **Rules guard** (`apps/server/test/mover-guardia.test.ts`, no database):
  `core/mover-rapido-reglas.ts` lists every move validation and how the
  fast path handles it (`sql`, `camino_normal`, `bus`, `base` or
  `no_aplica`, with its reason or its why) and stores a fingerprint of the code of
  each function that validates when moving (`applyMovement`, `location-rules`,
  `owner-scope`, `custom-rules`, `storage-groups`, the handler's lookups…).
  The test fails, with instructions in Spanish, if one of those
  functions changes, if a new call with a validation name appears, if there's an
  undeclared rule code (`rule: '...'`), or if the reasons on the list
  aren't exactly the ones the SQL returns.
- **A finding while measuring:** written as a `LANGUAGE sql` function, Postgres 16
  re-planned the facts query on every call (about 3 ms of planning
  versus 0.5 ms of execution). As PL/pgSQL with `plan_cache_mode =
  force_generic_plan`, the plan is kept per connection from the first call
  (the whole function drops to 1.2 ms).

**Numbers**, same machine (4 CPUs, shared with other agents), the full `pnpm bench`
twice in a row: with `BENCH_CAMINO_RAPIDO=0` (off, the same as
before) and on.

| Measure | Off (before) | On | Change |
|---|---|---|---|
| 10,000 movements with 50 at once | 615 per second | 925 per second | +50% |
| Median / p95 of `inventory.move` with 50 at once | 78 / 111 ms | 51 / 77 ms | −35% |
| bench-rf `inventory.move`: queries / round trips | 26 / 12 | 10 / 6 | |
| bench-rf with 50 at once p50 / p95 | 85 / 109 ms | 55 / 73 ms | −35% |
| bench-rf Node CPU with 50 at once | 121% | 73% | |
| bench-rf idle p50 / p95 | 7 / 10 ms | 9 / 12 ms | see note |

Note on "idle": postgres.js's pool of 60 connections uses them in
turn, so the 45 idle samples each land on a connection where
the function hadn't run yet, and they pay once for compiling and
planning it (about 5 to 9 ms). Once warm, one after another, a move takes 3.5 to 4 ms
versus 6 to 8 ms on the normal path (measured separately, interleaving off and
on). In production that happens once per connection at startup.

Why not the prototype's 26 ms? The prototype also did the bus's work
inside the function (1 trip). Here the bus stays the same, so as not to duplicate
permissions, idempotency, command log or rules: 6 round trips remain (BEGIN;
organization, user, command log and rules; scope warehouse; the function;
closing the command log; COMMIT). If more were needed, the next step would be to merge
the warehouse lookup with the bus's first round trip and send the
command log close together with the COMMIT; neither of the two has been measured.

What stays the same: the prototype in `native/` remains as evidence and the server
doesn't use it; Rust is still ruled out for move and for allocation.

## Part 2: desktop app with Tauri 2

### Context

The PWA already installs from the browser on Windows, macOS, Linux, Android and
iOS. The question is whether a native desktop app is worth it for
office and dock computers.

### Advantages over the installed PWA

- **Local printers:** network printers (ZPL, port 9100) are already
  handled by the server (`printer.register`). What the PWA generally can't do
  is send raw ZPL to a USB printer connected to that computer (it depends
  on the browser and the driver); the native app can, with its own command.
- **Serial-port scanners:** readers in keyboard mode already work in
  the PWA. Serial-port ones (or scales) can only be read in Chrome and Edge with
  Web Serial (not in Firefox or Safari), and the person has to grant permission to the
  port; in the native app they're read with the `serialport` crate on all three
  platforms.
- **Start with the system:** the app opens by itself at login (it's already
  in the minimal configuration, autostart plugin). With the PWA it can be done in Chrome
  and Edge, setting it up by hand on each machine or by administrator
  policy; not in Safari or Firefox.
- **A single window**, its own icon in the taskbar and no browser bar.
- Small size: Tauri uses the system's browser engine (WebView2, WKWebView,
  WebKitGTK), so the installer is a few MB; Electron bundles its own
  Chromium and is dozens of times larger.

### Costs

- **Code signing.** Unsigned, Windows shows SmartScreen and macOS blocks
  the app. Apple Developer Program: 99 USD a year (signing and notarization).
  Windows: a code-signing certificate from an authority (hundreds of USD a
  year) or Microsoft's signing service on Azure (low monthly fee;
  check current price and requirements). Linux doesn't require it.
  The keys go in as CI secrets, never in the repository.
- **Updates.** The interface updates itself because it comes from the server.
  Only the native shell needs updating, and hardly ever; if the
  Tauri updater is added, it requires its own signing key and a place to
  publish the versions (it fits with `UPDATE_CHECK_URL`).
- **Building per platform.** Each installer is built on its own system (three
  CI machines); macOS can't be built from Linux.
- **Browser differences.** WebKitGTK on Linux and WKWebView on macOS aren't
  Chrome: the PWA has to be tested on them (Playwright already tests WebKit).
- **Security.** A server page with access to native features widens
  what an XSS can do. That's why the minimal configuration gives no
  native permission to the server's pages; the bridges (USB printer,
  serial port) would be added as their own commands, one per feature, with
  permission only for the configured server address and with a list of
  printers and ports chosen on the computer itself, never by the page.

### Decision

- Offer the desktop app as **optional**, for fixed stations (office,
  dock, packing). The PWA remains the main path and the only one on
  phones and RF scanners.
- The wrapper loads the PWA from each installation's server (no copy is
  bundled), so that interface and server always have the same
  version and the session (`SameSite=Strict` cookie) works without changes.
- Minimal configuration in `apps/desktop` (no `package.json`, so as not to touch the
  pnpm lockfile). It wasn't built here: the machine doesn't have GTK or WebKitGTK;
  `cargo check` stops at `gdk-sys` looking for `gdk-3.0`. The steps to
  build it are in `apps/desktop/README.md`.
- Before distributing it: change the placeholder identifier to one from your own
  domain, get Windows and macOS signing, and add a CI job
  per platform.
- The USB printer and serial port bridges remain as the next step, when
  a real pilot asks for them.
