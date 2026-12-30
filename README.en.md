<!-- fuente: README.md b19fe9443688 -->
# almacen-abierto

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

> This README, the manuals and the app screens are available in English. For now, the screenshots are still in Spanish. If something reads oddly, open an issue with your correction.

![A warehouse with forklifts and racks, next to the inventory screen with the assistant, which proposes a movement and does a dry run without saving](docs/portada.png)

**A free, open source WMS (warehouse management system) to receive, store, count,
pick and ship from any device**, with full traceability and no way for anyone to
delete your warehouse. Almacén Abierto ("open warehouse") works for a distribution
center, a 3PL with several clients, a shopping center with a shared dock or a
convenience store with a single phone. Through configuration, it adapts to pharma,
cold chain, fashion, spare parts and other industries.

## At a glance

- **Use it:** [user manual](docs/en/manuales/usuario/estandar.md) (floor staff and supervisors) and [administration manual](docs/en/manuales/administracion/estandar.md) (warehouses, rules, users). [Install with Docker Compose](#install-without-coding-docker-compose).
- **Code it, or ask an AI for changes:** [AGENTS.md](AGENTS.md) (rules, commands, which file to open) and [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md) (what lives where). Each package in `apps/` has a one-screen README.
- **All the documentation:** [docs/README.md](docs/en/README.md) for people and [llms.txt](llms.txt) for AI assistants.
- **How it works:** every change is a command with permissions, an audit record and its own transaction; inventory only moves, nothing is deleted ([in one minute](#how-it-works-in-one-minute)).

| Desktop: inventory | Phone: picking with the RF terminal |
|---|---|
| ![Inventory on desktop](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true" width="260" alt="Picking on a phone"> |

[![CI](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml)
[![Apache-2.0 license](https://img.shields.io/badge/licencia-Apache--2.0-blue)](LICENSE)

> [!IMPORTANT]
> **Free software, free to use, with no warranty.** almacen-abierto is published
> under the [Apache-2.0](LICENSE) license: you can use it, copy it, modify it and
> sell it, for your warehouse or for your clients, without paying anything. It is
> provided **"as is"**, without warranty of any kind (section 7 of the license).
> **Before you take it to production, test it in a test environment with your own
> data** (real items, locations, orders and equipment) and with the people who will
> operate it. No result on this page replaces that test.

<a id="pruebas-realizadas"></a>
**Tests performed, in plain sight:**

| What | Where to see it |
|---|---|
| Every change runs type checks, linting, server tests against real Postgres, a build, screen tests in Chromium, Firefox and WebKit (phone, tablet and desktop), a dependency audit, secret scanning, security analysis and a backup restore | [CI runs on GitHub Actions](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml) (the badge above shows whether `main` is green) · [what each job does](docs/en/manuales/tecnico/estandar.md#15-ci) |
| Every point in the plan with its status (met, partial, missing or simulated) and the test that proves it | [docs/cumplimiento.md](docs/en/cumplimiento.md) |
| Measured performance: speed of each RF scanner command, and store, shopping center and distribution center scales | [Technical manual, performance](docs/en/manuales/tecnico/estandar.md#151-performance-rf-scanner-speed) · [scales](docs/en/procesos/escalas.md) · [measured on the development machine](docs/en/cumplimiento.md#9-performance-measured-on-this-machine) |
| What was tested **only with simulators** (scanner, camera, printers, scales, RFID, conveyors, robots, AI) and still needs validation with real equipment | [Simulated and real](#whats-simulated-and-what-needs-real-hardware) · [external equipment](docs/en/manuales/equipos/README.md#13-whats-tested-and-whats-simulated) · [compliance, section 7](docs/en/cumplimiento.md#7-whats-simulated-and-what-requires-real-hardware-or-people) |

> The screenshots are real and use made-up data. The products in the industry
> scenarios are real (public brand and pack size, with their source), with fictional
> barcodes. The screenshots live in the `capturas` branch and display on GitHub; to
> see them offline, run `pnpm capturas:bajar` ([where they are](docs/en/README.md#where-the-screenshots-are)).

**Contents:** [What's new](#whats-new-assistant-and-designer) · [Tests performed](#pruebas-realizadas) · [Who it's for](#who-its-for) · [What's included](#whats-included) ·
[Gallery](#gallery) · [Industries](#one-system-many-industries) ·
[Appearance](#make-it-look-like-yours) · [How it works](#how-it-works-in-one-minute) ·
[Manuals](#manuals) · [Install without coding](#install-without-coding-docker-compose) ·
[For developers](#for-developers) · [Hosting and costs](#where-to-host-it-and-what-it-costs) ·
[Requirements and devices](#requirements-and-devices) · [Simulated and real](#whats-simulated-and-what-needs-real-hardware) ·
[Security](#security) · [With help from an AI](#adapt-it-with-help-from-an-ai) · [License](#license)

---

## What's new: assistant and designer

**Assistant (chatbot).** A chat panel on any screen. It answers with your data,
guides you with the manuals, traces an error from its code, and proposes actions
with a preview and a dry run that saves nothing. Nothing runs until you click the
button, and in production you also have to type CONFIRMAR ("confirm"). It tests
scenarios from a description or a matrix, only in testing or development. It works
with a cloud provider, with your own model inside your network, or simulated.
[Chatbot manual with screenshots](docs/en/manuales/chatbot.md#guide-with-screenshots-each-feature-step-by-step).

**Designer (*Diseñador*) for flows and processes.** Every RF scanner flow and every system process
(receiving, putaway, picking, returns…) is a diagram you can change without coding.
Add, move or remove steps; a check points out conflicts before you save. You can
keep a draft, publish it and go back to any version.
[Designer manual with screenshots](docs/en/manuales/disenador.md).

| Assistant: a proposal with preview and dry run | Assistant: scenarios from a matrix, in testing |
|---|---|
| ![Assistant proposal with its preview](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-propuesta.png?raw=true) | ![Scenarios from a matrix with their report](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-escenarios-matriz.png?raw=true) |
| **Designer: the check points out a conflict on the RF scanner** | **Designer: the Receiving process** |
| ![Check pointing out a conflict in the Move flow](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true) | ![Diagram of the Receiving process](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true) |

---

## Who it's for

| If you run… | Use it for… | Tested with |
|---|---|---|
| A distribution center or warehouse | Receiving with ASN, directed putaway, waves, scan-based picking, packing, truck loading, yard and dock doors, cycle counts, labor | A scenario with 50,000 items, 20,000 locations and 50 operators at once (`pnpm bench -- --escenario almacen`) |
| A 3PL with several clients | Inventory by owner, isolated in the database; billing by activity and storage; EDI with partners | A 3PL e-commerce demo with two brands |
| A shopping center | Shared dock and yard; each tenant sees only what is theirs | 50 tenants, 20 people at once, zero rows from another tenant (`--escenario plaza`) |
| A convenience store or small grocery store | Receiving suppliers at the back door, expiration dates, counts and replenishment from a phone | 4,000 items, two people, every screen under 300 ms (`--escenario tienda`) |
| An industry with its own rules | Pharma (quarantine, refrigerated storage, controlled substances), cold chain (temperature, FEFO by family), fashion (sizes, piece by piece, returns), spare parts (hazardous goods, cores) | One day of operation with its exceptions per industry (`pnpm seed:nicho`) |
| Development or integration projects | A tested base: 270 commands and 130 queries with an OpenAPI API, and layers to customize it without breaking the core | Tests against real Postgres and in 5 browser profiles (Chromium, Firefox and WebKit) |

The details of each scale are in [docs/procesos/escalas.md](docs/en/procesos/escalas.md),
and those of each industry (19 types of warehouse, with regulations and sources) in
[docs/procesos/nichos.md](docs/en/procesos/nichos.md).

---

## What's included

The processes of a warehouse, from the inbound door to the outbound door, and what
supports them:

```mermaid
flowchart LR
  subgraph Entradas["Inbound"]
    A1[Dock appointment and yard] --> A2[Receiving with ASN or blind<br/>lot, expiration, serial, temperature]
    A2 --> A3[Quality and quarantine]
    A3 --> A4[Directed putaway<br/>by rules and families]
  end
  subgraph Almacenaje["Storage"]
    B1[Inventory by location, LPN,<br/>lot and status]
    B2[Cycle and physical counts]
    B3[Min/max and urgent replenishment]
    B4[Holds, transfers, kits and VAS]
  end
  subgraph Salidas["Outbound"]
    C1[Order and allocation<br/>FIFO, FEFO, LIFO] --> C2[Waves and scan-based<br/>picking]
    C2 --> C3[Packing, cartonization<br/>and ZPL/SSCC labels]
    C3 --> C4[Truck loading,<br/>seal and shipping]
  end
  A4 --> B1
  B1 --> C1
  C4 --> D1[Returns with RMA]
  D1 --> B1
```

| Process | What it includes | Exceptions it handles |
|---|---|---|
| **Yard and dock doors** | Conflict-free appointments, gatehouse, yard slots, yard driver moves, detention | Vehicle without an appointment, door occupied, trailer on hold |
| **Inbound** | ASN or purchase order, receiving by line or by pallet (LPN), quarantine and inspection, directed putaway, cross-docking | Shortages and overages with tolerance, unknown item, damaged goods, short shelf life, out of temperature, refusal at the dock |
| **Locations and items** | Zones, aisles, racks, levels and positions; dimensions and capacity in units, volume and weight; units of measure (each, case, pallet); families and groups | Mixed items or lots, hazardous goods, controlled substances, temperature, fragile goods, heavy items at the bottom |
| **Containers** | Nested LPNs (pallet > case > detail), catalog of boxes and pallets with real dimensions, TI×HI pallet building, SSCC labels | Pallet over height or weight, overweight box, mixes that aren't allowed |
| **Inventory** | Immutable movement ledger, statuses (available, quarantine, damaged, on hold), lot holds, transfers | Data entry error corrected as a human error, not as a shortage |
| **Counts and replenishment** | Blind cycle counts with a recount by a different person, ABC, physical count with inventory freeze, min/max | Discrepancies that need approval by quantity or value |
| **Outbound** | Allocation by rotation and minimum shelf life per customer, waves, cart picking, pick-and-pass or batch picking, piece-by-piece packing | Empty location, short pick with the customer's decision, over-pick, substitute, damaged goods, undo |
| **Loading and shipping** | Loading by stop, seal, shipping document, EDI 856 | Missing box, vehicle capacity |
| **Returns and VAS** | RMA with a time limit, inspection and disposition, return to supplier, kits, labeling and services that block packing | Late returns with approval, destruction with evidence |
| **3PL** | Several owners per warehouse, billing by activity and storage | Rates by date, without changing what was already billed |
| **Labor** | Standards by task, performance by person and shift, indirect time | Tasks without a standard or without time |
| **Custom rules** | Rules in JSON or in code at 9 points in the process, with testing, simulation, versions and approval | A rule that fails never leaves the floor halfway through a task |
| **Administration** | Roles and permissions, custom fields, build-your-own reports with Excel export, multilevel settings | The last administrator is protected |
| **Integrations and migration** | Inbox with signatures, versioned mappings, EDI X12, SFTP, webhooks; Excel/CSV templates with a dry run and reversible batches | Repeated message, missing mapping, rows with errors |
| **Metrics and optional AI** | On-time rate, fill rate, accuracy, productivity, forecasting, anomalies; assistant off by default | — |

Each process has its own research, with exceptions, sources and a gap matrix, in
[docs/procesos](docs/en/README.md#warehouse-processes-research-and-status).

---

## Gallery

**Supervisors and office (desktop)**

| Receiving | Waves | Loads |
|---|---|---|
| ![Receiving](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true) | ![Waves](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true) | ![Loads](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) |
| **Custom rules** (*Reglas propias*) | **Metrics** | **Approvals** |
| ![Custom rules](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true) | ![Metrics](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![Approvals](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) |

**Floor (phone or RF terminal)**

| RF menu | Receive | Count | Move, step by step | Phone menu |
|---|---|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="150" alt="RF menu"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true" width="150" alt="Receive"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true" width="150" alt="Count"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="150" alt="Move"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true" width="150" alt="Phone menu"> |

The [user manual](docs/en/manuales/usuario/estandar.md) explains every screen step by
step.

---

## One system, many industries

The same code adapts through configuration: zones, settings by item class, custom
rules and a visual theme. Each industry has a scenario that you load with
`pnpm seed:nicho <nombre>`. It runs one day of operation with the exceptions that
are typical of that industry. The brands are fictional.

| Industry | Theme and brand | Desktop | Phone | What it shows |
|---|---|---|---|---|
| Pharma | drugstore (*botica*) · Botica Alameda | ![Pharma](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="140" alt="Pharma on a phone"> | Quarantine with release by the responsible person for health compliance (*responsable sanitario*, a legal role in Mexico), refrigerated storage at 2 to 8 °C, controlled substance cage, lot recall |
| Cold chain | glacier (*glaciar*) · Cumbre Fría | ![Cold chain](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="140" alt="Cold chain on a phone"> | Temperature by line, warm frozen goods put on hold, FEFO with minimum shelf life by family, shrinkage |
| Fashion and e-commerce | runway (*pasarela*) · Paso Firme | ![Fashion](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="140" alt="Fashion on a phone"> | Size matrix, single-piece orders, piece-by-piece packing, returns |
| Spare parts | workshop (*taller*) · El Pistón | ![Spare parts](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true" width="140" alt="Spare parts on a phone"> | Vehicle batteries in the corrosives zone, tire rack, shortage with partial shipment, cores (used parts returned for credit) |

---

## Make it look like yours

Pick a theme and adjust it to your brand in **Customize** (*Personalizar*), without
coding: six colors, typeface, corners and density, by organization or by warehouse.
The editor shows the result before you save and rejects combinations that are hard to
read (contrast below 4.5:1).

![Appearance editor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| How | What you can change | Where |
|---|---|---|
| Without coding | Theme (graphite, *grafito*; forest, *bosque*; ocean, *océano*; sand, *arena*; night, *noche*; and the industry ones: drugstore, *botica*; glacier, *glaciar*; runway, *pasarela*; workshop, *taller*; construction, *obra*; market, *mercado*), colors, font, corners, density; text and order of the steps on the RF screens | Customize ([administration manual](docs/en/manuales/administracion/estandar.md)) |
| With code | New themes | `apps/web/src/lib/themes.ts` and `themeSchema` in `apps/server/src/modules/ui.ts` ([technical manual, 13.5](docs/en/manuales/tecnico/estandar.md#135-themes)) |

---

## How it works in one minute

```mermaid
flowchart TB
  subgraph Entradas["Who writes"]
    P[Screens and RF terminal]
    API[REST API / OpenAPI]
    INT[Integrations: JSON, EDI X12, CSV, XLSX]
    MIG[File-based migration]
    IA[AI: only proposes]
  end
  BUS["Command bus<br/>validation, permission and scope, idempotency,<br/>approval by another person, one transaction"]
  subgraph Capas["Command layers"]
    CORE[core: what ships with the system]
    PLUG[plugin: optional modules]
    LOC[local: your customizations]
  end
  REGLAS[Custom rules in JSON or code<br/>and multilevel settings]
  INV["applyMovement<br/>immutable movement + balance"]
  DB[(Postgres: RLS by organization and owner,<br/>no DELETE, sealed audit log)]
  OUT[(Event outbox)]
  W[Worker]
  EXT[ERP, online store,<br/>EDI partners, parcel carriers]
  P --> BUS
  API --> BUS
  INT --> BUS
  MIG --> BUS
  IA -->|a person confirms| BUS
  BUS --> CORE --> PLUG --> LOC
  LOC --> REGLAS --> INV --> DB
  BUS --> OUT
  W --> OUT
  W -->|signed webhooks, EDI 945, 856, 944, 846| EXT
```

1. **Every write is a command** with a name (`receipt.receive_line`). It is the same
   one for the screen, the API, the migration, the integrations and the AI.
2. **A command is a transaction**: the change, its movements, its audit record and its
   events are all saved together, or nothing is. Repeating it with the same key doesn't
   duplicate anything, so you can work without a signal and retry integrations.
3. **Inventory is a ledger**: the balance is never edited. It changes through movements
   that can't be deleted, and a mistake is corrected with another movement.
4. **Customizing doesn't break flows**: the `plugin` and `local` layers and your custom
   rules add validations, but none of them can turn off permissions, approvals, auditing
   or the database rules.

Details in the [technical manual](docs/en/manuales/tecnico/estandar.md#1-architecture-on-one-page).

---

## Languages

The app works in six languages, with nine options: Mexican Spanish (`es-MX`) and
Latin American Spanish (`es-419`), English (`en`, `en-GB`), Simplified Chinese
(`zh-CN`), Japanese (`ja`), Portuguese (`pt-BR`, `pt-PT`) and German (`de`). The
language is set at three levels, and the most specific one wins:

1. **Each person** picks their own at sign-in, in the menu, in My profile or with F7
   on the scanner; it's saved to their account and follows them to any device.
2. **Administration** sets the platform's language in Settings → Language, and can
   set one person's language and, if it wants, lock it so they can't change it.
3. **The installation** comes with a default (`VITE_IDIOMA`, `TERMINAL_IDIOMA`,
   `IDIOMA_POR_DEFECTO`); with none of them, Mexican Spanish.

Details and permissions in the [administration manual](docs/en/manuales/administracion/estandar.md#57-platform-language-and-each-persons-language).

---

## Manuals

Every manual has a standard version and four industry versions (the technical one has no
spare parts version) that show how the system adapts, with screenshots of each one.

| Manual | Who it's for | Standard | Pharma | Cold chain | Fashion | Spare parts |
|---|---|---|---|---|---|---|
| User | Floor staff and supervisors: every screen and RF flow | [standard](docs/en/manuales/usuario/estandar.md) | [pharma](docs/en/manuales/usuario/farmacia.md) | [cold chain](docs/en/manuales/usuario/frio.md) | [fashion](docs/en/manuales/usuario/moda.md) | [spare parts](docs/en/manuales/usuario/refacciones.md) |
| Administration | Whoever sets up warehouses, custom rules, roles, fields and reports | [standard](docs/en/manuales/administracion/estandar.md) | [pharma](docs/en/manuales/administracion/farmacia.md) | [cold chain](docs/en/manuales/administracion/frio.md) | [fashion](docs/en/manuales/administracion/moda.md) | [spare parts](docs/en/manuales/administracion/refacciones.md) |
| Technical | Whoever installs, maintains or codes | [standard](docs/en/manuales/tecnico/estandar.md) | [pharma](docs/en/manuales/tecnico/farmacia.md) | [cold chain](docs/en/manuales/tecnico/frio.md) | [fashion](docs/en/manuales/tecnico/moda.md) | — |

Also: [running in production](docs/en/OPERACION.md) ·
[design decisions](docs/en/DECISIONES.md) · [integrations and EDI](docs/en/integraciones.md) ·
[migration](docs/en/migracion.md) · [AI](docs/en/ia.md) · [security](docs/en/seguridad.md) ·
[command map](docs/MAPA.md) · [full index](docs/en/README.md).

**Infrastructure and budget at three levels (low, medium, high), with sources:** [docs/infraestructura.md](docs/en/infraestructura.md)
**Good practices for making changes and naming commands, settings and codes without disrupting operations:** [docs/manuales/buenas-practicas.md](docs/en/manuales/buenas-practicas.md)
**Assistant (chatbot) and flow and process Designer, one screenshot per feature:** [docs/manuales/chatbot.md](docs/en/manuales/chatbot.md) · [docs/manuales/disenador.md](docs/en/manuales/disenador.md)

---

## Install without coding (Docker Compose)

You need a computer or server with **Docker** (Docker Desktop on Windows or macOS;
Docker Engine with the Compose plugin on Linux) and about 2 GB of free memory. CI
repeats these same steps on every change and fails if they take more than 30 minutes
(`scripts/probar-instalacion.sh`).

1. **Download the project** (the *Code → Download ZIP* button or `git clone`) and open
   a terminal in its folder.
2. **Create your configuration file** and change **all** the passwords:

   ```bash
   cp .env.example .env
   # edit .env: POSTGRES_PASSWORD and WMS_APP_PASSWORD, long and different
   ```
3. **Start it**:

   ```bash
   docker compose up -d
   ```

   The first time, it builds the image and creates the database. When
   `http://localhost:8080/api/health` answers `{"ok":true}`, it's ready.
4. **Create your organization and the first administrator** (it asks for the password,
   at least 10 characters):

   ```bash
   docker compose exec app node dist/cli/create-org.js --org MIEMPRESA --name "Mi Empresa"
   ```
5. **Sign in** at `http://localhost:8080` with the user `admin`. The system asks you to
   turn on the second factor (an authenticator app on your phone), because the
   administrator role requires it.
6. **Set up your warehouse** by following the
   [administration manual](docs/en/manuales/administracion/estandar.md): warehouse, zones
   and locations, items, users. Or load what you already have with **Migration**
   (*Migración*, Excel templates).
7. **Turn on daily backups** and copy them off the server
   ([OPERACION.md](docs/en/OPERACION.md)):

   ```bash
   docker compose --profile backup up -d
   ```
8. **To use it outside your network**, put it behind HTTPS (Caddy, Nginx or your
   hosting provider's proxy) and set `TRUST_PROXY=true` in `.env`. Don't expose the
   database port.

Want to see it with data first? See [Try the demo](#try-the-demo).

---

## For developers

Requirements: Node 22, pnpm 10 and Postgres 16.

```bash
pnpm install
cp .env.example .env                      # adjust passwords and URLs
createdb almacen
psql -d almacen -c "CREATE ROLE wms_app LOGIN PASSWORD 'la-de-WMS_APP_PASSWORD'"
set -a && . ./.env && set +a              # the server reads the environment; it doesn't load .env by itself
pnpm db:migrate
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm dev                                  # API on :8080, web on :5173
```

What lives in each folder and package (server, web, terminal mode, device gateway and
SDK, screen tests, desktop): [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md), generated from each
package's README so it doesn't go stale.

Before you change code, read [AGENTS.md](AGENTS.md) (rules that must not be broken, and
commands) and the [technical manual](docs/en/manuales/tecnico/estandar.md#17-recipes-how-to-add-things)
(how to add a command, an RF flow, a setting, a rule, a migration or a screen). Checks
to run before a commit:

```bash
pnpm -r typecheck && pnpm lint && pnpm test && pnpm build
pnpm docs:generate        # if you changed commands: updates docs/MAPA.md and docs/openapi.json
```

### Try the demo

```bash
pnpm db:seed                          # DEMO organization: 5 warehouses and users by role
pnpm simulate -- --rounds 5           # days of operation with human errors
pnpm seed:nicho farmacia              # or frio, moda, refacciones, todos
pnpm seed:escala tienda -- --dia      # or plaza, almacen
```

The five demo warehouses: auto parts, food with expiration dates, 3PL e-commerce with
two brands, a mixed store (perishables and groceries) and a pharmacy with controlled
substances. The passwords are printed once, and you are asked to change them when you
sign in.

---

## Where to host it and what it costs

You decide where it runs: any machine with Docker and about 2 GB of memory, or Node 22
with a Postgres 16 database. The system has ongoing work to do (it seals the audit log,
publishes events and reads the EDI folder), so **it needs a process that doesn't go to
sleep**. This is what the providers say today (checked on **December 19, 2026**; prices
change, so check them before you sign up):

| Option | What its page says | Does it work? | Source |
|---|---|---|---|
| Oracle Cloud Always Free (Ampere A1) | 2 OCPUs and 12 GB of memory in total, 200 GB of disk and 5 volume backups, at no cost. An instance can be reclaimed if, over 7 days, its CPU (95th percentile), network and memory stay below 20% | Yes, to get started or for a store. Be careful: a small warehouse can use less than 20%, and the instance could be reclaimed; keep backups elsewhere | [docs.oracle.com, Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) |
| DigitalOcean Basic Droplet | 1 GiB / 1 vCPU / 25 GiB: USD 6 a month; 2 GiB / 1 vCPU / 50 GiB: USD 12 a month. Automatic backups: +20% (weekly) or +30% (daily) | Yes. We recommend 2 GiB for the app and database on the same machine: about USD 14.40 a month with weekly backups | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| Hetzner Cloud CX23 | 2 vCPU, 4 GB, 40 GB: EUR 5.99 a month excluding VAT. When we checked, the page listed the plans as unavailable for the time being | Yes, if available | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Neon Free (database only) | 1 GB per project, 100 compute hours a month (about 400 h at 0.25 CU), suspends after 5 minutes without use, 6 h restore window, no scheduled backups | Not for production: the worker queries the database every second, so it never suspends, and 400 h don't cover a 730 h month | [neon.com/docs/introduction/free-plan](https://neon.com/docs/introduction/free-plan) |
| Render Free | The web service goes to sleep after 15 minutes without traffic; the free database (1 GB) expires after 30 days; free workers aren't available | Not for production; fine for a demo that lasts a few days | [render.com/docs/free](https://render.com/docs/free) |

**Free tier recipe (USD 0 a month):**

1. Create an Oracle Cloud account and an Ampere A1 instance (for example, 2 OCPUs and
   12 GB) with Ubuntu in your home region.
2. Install Docker and follow [Install without coding](#install-without-coding-docker-compose).
3. Set up HTTPS with Caddy (free, with an automatic Let's Encrypt certificate) if you
   have a domain; you pay for the domain separately.
4. Turn on the `backup` profile and copy the encrypted backups somewhere else (another
   cloud or your computer): the free plan doesn't guarantee your instance.

**Low-cost recipe (about USD 12 to 15 a month):** a 2 GB machine (DigitalOcean at USD 12
+ 20% for weekly backups, or Hetzner CX23 if available), the same steps, and backups
kept outside the provider. For a distribution center with dozens of operators, move the
database to its own machine or to a paid managed Postgres, and measure with
`pnpm bench -- --escenario almacen`.

Creating accounts and accepting each provider's terms is up to whoever runs the system.
This project doesn't recommend any provider in particular.

Full budget (servers, network, scanners, printers, backups, support) by level of operation: [docs/infraestructura.md](docs/en/infraestructura.md).

---

## Requirements and devices

**To use it.** It's an installable web app (PWA): you open it in the browser and can
"install" it on the home screen on Android, iOS and iPadOS, Windows, macOS and Linux,
without app stores. It works without a signal and syncs when the connection returns.

| Device | What you need | Status |
|---|---|---|
| Android phone or tablet | Up-to-date Chrome. The camera reads codes with the browser's detector | Tested in Pixel 7 emulation (Chromium) |
| iPhone or iPad | Up-to-date Safari. The camera reads codes with ZXing | Tested in iPhone 14 and iPad emulation (WebKit) |
| Computer | Up-to-date Chrome, Edge, Firefox or Safari | Tested in desktop Chromium and Firefox |
| RF terminal with scanner (Zebra with DataWedge, Honeywell, others with Android) | Scanner in **keyboard mode** that sends Enter at the end; Chrome on the terminal | Tested with a simulated scanner; not yet tested on a physical terminal |
| USB or Bluetooth desktop scanner | Keyboard mode (HID) | Works as a keyboard; not tested on physical equipment |
| Zebra label printer (or ZPL compatible) | Connected to the network, port 9100, 4×6 in label for LPNs | Tested with the printer simulator; not yet tested on a physical printer |

The app build targets Chrome/Edge 87+, Firefox 78+ and Safari 14+ (the Vite 6 default
target); the tests run with the current version of each engine. We recommend an
up-to-date browser.

With the camera, it reads Code 128, EAN-13, EAN-8, UPC-A, QR, Data Matrix, Code 39 and
ITF. With a scanner, it reads whatever your scanner reads.

**To host it.** Docker with Compose, or Node 22 and Postgres 16, on Linux, macOS or
Windows, x64 or ARM64 (the image is built on `node:22-alpine`).

---

## What's simulated and what needs real hardware

| Component | In the tests and the demo | In production |
|---|---|---|
| RF scanner | Keystrokes 5 ms apart with Enter (Playwright) | Any scanner in keyboard mode; set its suffix to Enter |
| Camera | Video of a Code 128 barcode as Chromium's fake camera | The phone's rear camera |
| Label printer | `pnpm --filter @almacen/server printer:sim` listens on 9100, validates the ZPL and saves each label as `.zpl` and `.svg` | A networked ZPL printer; you register it with `printer.register` |
| Wi-Fi signal | `context.setOffline` cuts the network halfway through picking | The offline queue works the same way |
| EDI partners and ERP | Signed test messages and sample X12 files | API key, signing secret and mapping per partner; SFTP mounted at `EDI_INBOX_DIR` |
| AI assistant | `AI_PROVIDER=simulado`, fixed rules with no network | Anthropic, OpenAI or local Ollama, off by default |
| Cold room temperature sensors | They don't exist yet | Temperature is entered at receiving; continuous monitoring is covered in the [cold chain manual](docs/en/manuales/tecnico/frio.md#31-continuous-chamber-monitoring) |
| Scales | Scale simulated over TCP in the gateway (`ST,GS` format) and weight entered by hand | Real scale over USB-COM or RS-232 through the gateway; not yet tested with real equipment |
| Fixed scanners, RFID, conveyors, lights, voice and robots (device gateway) | Simulators in `apps/gateway/src/simulators/` (scanner, RFID, MQTT, lights, voice, VDA 5050, OPC UA and Modbus) | **All external hardware has only been tested with simulators**; see [what's missing for each device](docs/en/manuales/equipos/README.md#13-whats-tested-and-whats-simulated) and [automation](docs/en/manuales/equipos/automatizacion.md) |
| Parcel carriers | Tracking number entered when shipping | No integration with parcel carriers (done through the ERP or a webhook) |

---

## Security

| Risk | Control | Where |
|---|---|---|
| Someone deletes the warehouse (stolen account, mistake, ransomware) | The database doesn't let the app run `DELETE` or `TRUNCATE`; triggers reject them; backups with restores tested in CI | `db/migrate.ts`, `wms.protect_table`, [OPERACION.md](docs/en/OPERACION.md) |
| An employee "fixes" a shortage | Immutable movements; large adjustments need approval from another person; corrections linked to the original | `core/inventory.ts`, `approval.decide` |
| The history is altered | Audit log sealed in a chain with SHA-256, verifiable | `core/audit.ts`, `check.js` |
| A company sees another company's data, or a tenant sees a neighbor's | RLS by organization and by owner in the database, in addition to the filter in the code | `007_rls.sql`, `090_owner_rls.sql` |
| Privilege escalation | Permission by command and scope by warehouse and owner, checked in the bus | `core/authz.ts`, `core/bus.ts` |
| A burst of destructive actions | It freezes the user or revokes the key, and sends an alert | `core/bus.ts` |
| Guessed passwords | scrypt, lockout after failed attempts, limit by IP, mandatory MFA for admins | `http/app.ts`, `modules/security.ts` |
| False or repeated external instruction | HMAC signature with date, unique id per message, keys with minimum permissions, no destructive commands | [integrations](docs/en/integraciones.md) |
| Injection | SQL is always parameterized, schema validation, strict CSP | `postgres.js`, `zod`, `http/security.ts` |
| Leaked secrets | Environment variables only; gitleaks in CI | `.env.example`, CI |
| Vulnerable dependencies | Exact versions, `pnpm audit` and semgrep in CI | `.github/workflows/ci.yml` |
| The AI writes something | Off by default; it only proposes and does dry runs; a person confirms | [ia.md](docs/en/ia.md) |

Details and hardening guide: [docs/seguridad.md](docs/en/seguridad.md). To report a
vulnerability: [SECURITY.md](SECURITY.en.md).

---

## Adapt it with help from an AI

Any assistant (Claude, ChatGPT, Gemini, Copilot, Cursor) can help you change rules,
screens or integrations if you give it context: what your warehouse is like, what you
want to change and the files listed here. Always give it [AGENTS.md](AGENTS.md), which
explains what must not be broken and which file to open (Claude Code loads it on its own
through `CLAUDE.md`).

| I want… | Files to give it |
|---|---|
| A rule for my warehouse without coding ("no chemicals above food") | `docs/procesos/reglas-propias.md`, `docs/manual-reglas-propias.md` and an example of what you want to block |
| A rule in code | `AGENTS.md`, `apps/server/src/local/ejemplo-regla.ts`, `apps/server/src/core/custom-rules-schema.ts` |
| An extra validation in a process | `AGENTS.md`, `apps/server/src/local/index.ts`, the process module and its test |
| A command or a screen | `AGENTS.md`, `docs/MAPA.md`, the most similar module or page and its test |
| To change the steps on the RF terminal | Without coding: Customize. With code: `apps/server/src/modules/ui.ts` |
| Colors and branding | `apps/web/src/lib/themes.ts` |
| To connect my ERP or online store | `docs/integraciones.md`, a real sample message and the schema of the target command (`/api/meta`) |
| To load my inventory from another system | `docs/migracion.md` and the first rows of your file |

Sample prompts to copy:

- "Read AGENTS.md. In my warehouse, I want inventory adjustments for the CONTROLADOS
  class to require a note. Do it in the local layer without touching the core, and write
  its test."
- "Using docs/manual-reglas-propias.md, write me the JSON for a rule that doesn't allow
  wet and dry food to be put away in the same location, so I can create it on the Reglas
  propias (custom rules) screen and try it in test mode."
- "This is an order from my online store (I'm pasting the JSON). Using
  docs/integraciones.md, build the mapping for the order.create command."

Before you accept what it changed, review the diff, run `pnpm -r typecheck`,
`pnpm lint` and `pnpm test`, and try it on a branch with the demo. Full guide:
[technical manual, 19](docs/en/manuales/tecnico/estandar.md#19-adapting-it-with-help-from-an-ai).

---

## License

Author: **Adrian Azahid García Galicia** ([@AzahidGarcia](https://github.com/AzahidGarcia)),
with AI-assisted development (Claude, by Anthropic). To cite it, see
[CITATION.cff](CITATION.cff).

[Apache-2.0](LICENSE). Designed from scratch, with no proprietary material from any WMS
vendor. See [NOTICE](NOTICE).

This is free software, free to use: you can use it, modify it and redistribute it, also
for commercial purposes, as long as you keep the license notice. It is provided "as is",
without warranties. Whoever installs it is responsible for testing it in a test
environment with their own data before operating with it (see
[Tests performed](#pruebas-realizadas) above).
