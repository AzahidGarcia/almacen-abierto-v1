<!-- fuente: docs/infraestructura.md be94be6cbc86 -->
# Infrastructure and budget: three tiers for the same system

[Español](../infraestructura.md) · **English** · [简体中文](../zh-CN/infraestructura.md) · [日本語](../ja/infraestructura.md) · [Português](../pt-BR/infraestructura.md) · [Deutsch](../de/infraestructura.md)

## At a glance

- **What it is:** an infrastructure budget for running almacen-abierto at three tiers (low, medium and high): server, network, floor equipment, backups, monitoring, security and support, with upfront and monthly cost.
- **The essentials:** the system charges no license fee; between tiers what changes is size, availability and support, not the application. Each tier starts with the cheapest option that works.
- **Go straight to:** [3. The three tiers](#3-the-three-tiers-in-one-table) · [7. Upfront and monthly cost](#7-upfront-and-monthly-cost-per-tier) · [8. How to save](#8-how-to-save) · [9. What hasn't been tested](#9-what-hasnt-been-tested-honestly)

almacen-abierto charges no license fee (Apache-2.0). What costs money is **what
surrounds it**: the server it runs on, the warehouse network, the RF scanners and the
printers, the backups, the people who install it and look after it. This document
puts that budget together in three tiers (low, medium and high), says what each
one includes and why it costs differently when the application is exactly the same.

The focus is **keeping costs low**: each tier starts with the cheapest
option that works and says when it's worth paying more. At the end there's a
section on [how to save](#8-how-to-save).

> **How to read the figures.** They're all **estimates**. Each price comes with its
> public source (the provider's official pricing page or a store) and was checked
> on **December 23, 2026**; the table of sources is in
> [section 10](#10-sources-and-date-checked). Prices change: check them
> before buying. Where there's no reliable public source (consulting
> hours, cabling, a second internet line), the figure says **assumption** and is
> a range for planning, not a quote. Prices from US stores
> don't include shipping, import duties or Mexico's VAT (IVA, 16 %).
>
> **Conversion.** 1 USD ≈ 20 MXN (Banxico's FIX exchange rate: 19.96 pesos per
> dollar as of December 22, 2026) and 1 EUR ≈ 21.36 MXN ≈ 1.07 USD (Banxico,
> same date). Peso amounts are rounded.

Contents:

1. [Why it costs differently if it's the same application](#1-why-it-costs-differently-if-its-the-same-application)
2. [Where the sizes come from (what was actually measured)](#2-where-the-sizes-come-from-what-was-actually-measured)
3. [The three tiers in one table](#3-the-three-tiers-in-one-table)
4. [Low tier: a store or small warehouse](#4-low-tier-a-store-or-small-warehouse)
5. [Medium tier: a distribution center with one to three warehouses](#5-medium-tier-a-distribution-center-with-one-to-three-warehouses)
6. [High tier: several distribution centers, 24/7, audits](#6-high-tier-several-distribution-centers-247-audits)
7. [Upfront and monthly cost per tier](#7-upfront-and-monthly-cost-per-tier)
8. [How to save](#8-how-to-save)
9. [What hasn't been tested (honestly)](#9-what-hasnt-been-tested-honestly)
10. [Sources and date checked](#10-sources-and-date-checked)

---

## 1. Why it costs differently if it's the same application

The code, the screens and the rules are the same in a corner store and
in a three-shift distribution center. What changes is **how much it costs when it goes down** and
**how many people and how much equipment surround it**:

| What changes | Low | Medium | High | Why the cost goes up |
|---|---|---|---|---|
| **Availability** | One server. If it fails, it's restored from backup (hours) | A strong server plus a standby copy or recovery to the minute (PITR) | Two or more app servers and a database with a replica in another zone; failover in minutes | Each hot copy is another machine to pay for, and someone to watch it |
| **Volume** | Tens to hundreds of orders a day | Thousands of lines a day, dozens of operators at once | Tens of thousands of lines, a hundred or more operators | With 50 operators at once the CPU is the limit ([section 2](#2-where-the-sizes-come-from-what-was-actually-measured)): app and database have to be separated |
| **Hours** | One shift; you can stop to back up or upgrade | Two shifts; change windows at night | 24/7; there's no "dead" hour | With no free window you have to upgrade without stopping and have on-call staff |
| **Audits and compliance** | The owner's own | 3PL clients who ask for evidence | Pharma (COFEPRIS, Mexico's health regulator), food, customs, external auditors | Long backup retention, historical archive, separation of duties, reports |
| **Amount of equipment** | 2 to 8 phones, 1 printer | 15 to 50 RF scanners, several printers and scales | 60 to 200 RF scanners, RFID, conveyors, robots | Floor equipment is, by far, the most expensive line item |
| **Support** | Someone at the company with the manuals | A bank of hours with a technician | On-call with a committed response time | A 1-hour response time at 3 a.m. has to be paid for |
| **Environments** | Production and, if anything, testing on the same machine | Separate production and testing | Production, testing, development and historical archive (see [environments](manuales/ambientes.md)) | Each environment is a full installation with its own server and database |

```mermaid
flowchart LR
    A(["Same application:<br/>same code and same rules"]) --> B["Low<br/>1 server, off-site backup"]
    A --> C["Medium<br/>separate app and database,<br/>PITR, separate testing"]
    A --> D["High<br/>high availability,<br/>4 environments, 24/7 on-call"]
    B --> E(["You pay for:<br/>availability, volume,<br/>hours, equipment and support"])
    C --> E
    D --> E
```

## 2. Where the sizes come from (what was actually measured)

The server sizes for each tier come from the project's own performance tests,
not from a generic table. They were all run on **a single
development machine**: 4 CPUs (Intel Xeon at 2.1 GHz), 15 to 16 GB of RAM,
Linux, Postgres 16 on the same machine as the app, shared with other
processes (details in the [technical manual, 15.1](manuales/tecnico/estandar.md#151-performance-rf-scanner-speed)
and in [scales, section 6](procesos/escalas.md#6-actual-results-on-this-machine)).

| Scenario measured | Result on that machine | What it tells us about size |
|---|---|---|
| Store: 4,000 items, 1,000 pick faces, a day with two people | 1,266 commands in 7 s; command p95 28 ms | A store uses a tiny fraction of 4 CPUs: 2 vCPUs and 4 GB are more than enough |
| Shopping center: 50 tenants, 102 users, 20 at once | 1,950 commands in 3.7 s; p95 85 ms; 0 rows crossed between tenants | 20 users at once fit comfortably on a 4-CPU machine |
| Distribution center: 50,000 items, 20,000 locations | A wave of 1,000 orders and 5,000 lines planned in 29.5 s; 50 operators pick 317 tasks per second, median 144 ms, p95 233 ms | With 50 at once the 4-CPU machine reaches its limit |
| RF scanner, 14 commands with 50 operators at once | Idle, all ≤ 21 ms median; with 50 at once Node uses a full core and picking ends up at 124 ms (budget 100 ms) | For 50 or more operators: database on another machine or two app instances |

How that translates:

- **Low (up to about 10 users at once):** 2 vCPUs and 4 GB with app and database
  together. It's an extrapolation downward from what was measured; it hasn't been measured on
  a 2-vCPU machine. Before going live, run
  `pnpm bench -- --escenario tienda` on your server.
- **Medium (20 to 60 at once):** the database on its own machine (4 vCPUs,
  16 GB or more) and the app on another (2 to 4 vCPUs), or a dedicated 8-core
  server that gives Postgres and two app instances their own CPU. The
  app is already ready for several instances: migrations have a lock and
  the worker claims jobs with `FOR UPDATE SKIP LOCKED`, so two workers don't
  collide. That last part is in the code, but **two instances at once haven't been
  measured** yet.
- **High (a hundred or more at once, several warehouses):** two or more app
  instances behind the proxy, Postgres with a replica and one machine per environment.
  Nothing at this tier has been measured: it's an architecture recommendation that
  has to be validated with `pnpm bench -- --escenario almacen` on the real hardware.

Round trips to the database matter when the database is on another machine:
each one costs whatever the network takes (0.5 to 2 ms on a local network). That's why app and
database must be **in the same data center or on the same local network**, never
one on-site and the other in the cloud.

## 3. The three tiers in one table

| | Low | Medium | High |
|---|---|---|---|
| **Example** | Store, auto parts store, neighborhood pharmacy, single-building warehouse | Regional distribution center, small 3PL, shopping center | Network of distribution centers, 3PL with many clients, pharma or food with audits |
| **Warehouses** | 1 | 1 to 3 | 3 or more |
| **Users** | 3 to 15 (up to about 10 at once) | 20 to 80 (20 to 60 at once) | 100 or more |
| **RF scanners or phones** | 2 to 8 | 15 to 50 | 60 to 200 |
| **Orders or lines per day** | Up to about 500 orders (about 2,000 lines) | 1,000 to 5,000 orders (5,000 to 20,000 lines) | More than 5,000 orders (more than 20,000 lines) |
| **Hours** | 1 shift | 2 shifts | 24/7 |
| **Server** | One, cloud or on-site | Separate app and database, or a strong dedicated server | Several machines, replica, another zone |
| **Environments** | Production (testing optional) | Production and testing | Production, testing, development and archive |
| **Support** | In-house, with the manuals | Bank of hours | On-call with a response time |

The order ranges are a guide to get your bearings, not a limit of the system: what
decides the tier is how many people operate **at the same time** and how much
an hour without the system costs.

## 4. Low tier: a store or small warehouse

```mermaid
flowchart LR
    subgraph Piso["Warehouse or store"]
      C1["Phones with the PWA<br/>(camera or scanner)"]
      P1["Label printer"]
      AP["1 to 2 Wi-Fi access points"]
      R["Router with firewall<br/>and UPS"]
    end
    subgraph Nube["Cloud (or an on-site PC)"]
      S["1 server: app + Postgres<br/>Docker Compose"]
    end
    B[("Encrypted backup<br/>with Object Lock<br/>at another provider")]
    C1 --- AP --- R -->|HTTPS| S
    P1 --- AP
    S -->|daily + PITR| B
```

**Server.** The cheapest thing that works:

| Option | What it is | Estimated cost | When to choose it |
|---|---|---|---|
| Free-tier cloud | Oracle Cloud Always Free (2 OCPUs, 12 GB), see the [README](../../README.en.md#where-to-host-it-and-what-it-costs) | 0 USD a month | To get started or for a store; the instance can be reclaimed if it's barely used, so the off-site backup is mandatory |
| Budget cloud | Hetzner Cloud CX23 (2 vCPUs, 4 GB, 40 GB) | 5.99 EUR a month before VAT (about 6.40 USD, 128 MXN), if available | The cheapest paid option |
| Budget cloud with disk backups | DigitalOcean Basic 4 GiB / 2 vCPUs | 24 USD a month + 20 % for weekly backups = 28.80 USD (about 576 MXN) | If you want a provider with a simple console and disk backups included |
| On-site | A PC or mini PC you already have, with 4 GB or more and an SSD | 0 USD if it already exists | If the site's internet is bad; it needs a UPS and an off-site backup |

- **Database:** Postgres 16 on the same server (that's what
  `docker-compose.yml` ships). No replicas.
- **Network:** one or two office access points are enough for a store or a
  small building without tall racks. Reference: Ubiquiti U7 Pro at 4,680 MXN each
  (official store in Mexico), a Cloud Gateway Ultra firewall gateway at
  2,588 MXN and an 8-port PoE switch at 109 USD (about 2,180 MXN).
  Cabling: **assumption** of 100 to 300 USD (2,000 to 6,000 MXN) for a few
  drops. **Backup internet:** a second line from another provider or a
  cellular modem; **assumption** of 300 to 700 MXN a month (check current rates
  in the IFT public registry, Mexico's telecom regulator, [tarifas.ift.org.mx](https://tarifas.ift.org.mx)).
  With the cloud, without internet you can't operate online; the PWA keeps capturing while
  offline and syncs when it comes back ([technical manual, 13.3](manuales/tecnico/estandar.md#133-offline-queue)).
- **Floor equipment:** ordinary Android phones with the PWA and the camera as a
  scanner, or a rugged phone like the Samsung Galaxy XCover7 Pro (599.99 USD,
  official US store). A label printer: a refurbished Zebra ZD420
  with a one-year warranty at 311.99 USD, or a new ZD421 at
  789.96 USD. A scale only if you weigh when receiving or packing.
- **Backups:** the daily `backup` profile plus the encrypted off-site backup with
  Object Lock ([OPERACION.md, 1.4](OPERACION.md#14-encrypted-undeletable-off-site-backup-recommended))
  and, if you can, PITR ([OPERACION.md, 2.2](OPERACION.md#22-point-in-time-recovery-pitr)).
  On Backblaze B2 it costs 6.95 USD per TB a month: a small database with its
  WAL segments fits in under 100 GB, that is, **less than 1 USD a month**.
- **Monitoring and logs:** `GET /api/health` watched by a free monitor
  you install yourself (for example Uptime Kuma) or by Grafana Cloud's free tier
  (10,000 metric series, 50 GB of logs and 50 GB of traces a month, 14 days
  of retention). The app's logs go to standard output
  ([OPERACION.md, 3.4](OPERACION.md#34-logs)).
- **Security:** HTTPS with Caddy and Let's Encrypt (free), the gateway's
  firewall, MFA with an authenticator app (already required for `admin`,
  see [seguridad.md](seguridad.md)). Optional: a hardware key for whoever
  administers it (YubiKey 5 NFC, 68.78 USD).
- **Power:** a line-interactive UPS for the router, the access
  point and, if it's on-site, the server: APC Back-UPS Pro 1000 VA at 257 USD.
  It gives a few minutes to shut down in order, not to operate for hours.
- **Domain and email:** a domain costs what the registry charges (Cloudflare
  sells them at wholesale price); **estimate** 10 to 15 USD a year for a
  `.com`. The system **doesn't send emails** today; a transactional email
  service is only needed for monitoring alerts (Amazon SES:
  0.10 USD per thousand emails, no minimum).
- **Screenshots and photos:** the manuals' screenshots live on GitHub's
  `capturas` branch, at no cost. The system stores references (report,
  photo or certificate numbers), not files, so no extra
  storage is needed for photos.
- **Implementation:** with the manuals, someone at the company can
  install and configure it in days ([administration manual](manuales/administracion/estandar.md)).
  If you hire someone: **assumption** of 20 to 60 hours at 25 to 80 USD an hour
  (500 to 4,800 USD), including a day of training.

## 5. Medium tier: a distribution center with one to three warehouses

```mermaid
flowchart LR
    subgraph Piso["Distribution center"]
      G["Rugged RF scanners<br/>or phones"]
      I["Printers, scales,<br/>optional RFID"]
      W["Wi-Fi with several access<br/>points (site survey)"]
      GW["Equipment gateway<br/>apps/gateway"]
    end
    subgraph Prod["Production"]
      APP["App (1 or 2 instances)"]
      DB[("Postgres on its own<br/>machine, PITR")]
    end
    T["Testing: separate small server"]
    B[("Immutable off-site backup")]
    G --- W --> APP
    I --- GW --> APP
    APP --- DB
    DB -->|WAL every 5 min + daily base| B
    Prod -.->|anonymized copy| T
```

**Server.** The database moves off the app's machine (that's what the
measurement with 50 operators called for). Three ways, from lowest to highest monthly cost:

| Option | What it is | Estimated monthly cost | Comment |
|---|---|---|---|
| One strong dedicated server | Hetzner AX42: 8 cores, 64 GB ECC, 2 × 512 GB NVMe | 99 EUR before VAT (about 106 USD, 2,115 MXN) + 49 EUR setup fee | Postgres and two app instances have CPU to spare; the disk is mirrored. Data centers in Europe: measure the latency from your warehouse |
| Two cloud machines | Hetzner Cloud CCX23 (4 dedicated vCPUs, 16 GB) for the database + CCX13 (2 vCPUs, 8 GB) for the app, in Ashburn, USA | 87.99 + 43.99 = 131.98 EUR (about 141 USD, 2,820 MXN) | Dedicated CPU, closer to Mexico |
| Two cloud machines, provider with disk backups | DigitalOcean General Purpose 16 GiB / 4 vCPUs (database, 126 USD) + Basic 8 GiB / 4 vCPUs (app, 48 USD), + 20 % for weekly backups | about 209 USD (4,180 MXN) | Simple console; alternative: their managed Postgres (with a standby node) |
| On-site | Dell PowerEdge T160 tower server (from 3,499 USD; 6-core Xeon E-2436, 16 GB ECC; add more RAM) | 0 in rent; one-time purchase | Keeps operating even if the internet goes down; it needs a UPS, cooling and an off-site backup. You maintain it yourself |

- **Database:** Postgres 16 with PITR (`docker-compose.pitr.yml`). A standby
  replica is optional: with PITR you recover to the exact minute on a new
  machine, which is usually enough for two shifts. If an hour without the system costs more
  than a second machine per month, add the replica.
- **Testing:** a separate small server (for example DigitalOcean Basic
  4 GiB at 24 USD) with an anonymized copy of production
  ([environments, 14](manuales/ambientes.md#14-copying-production-to-test-anonymized)).
- **Network:** here the network decides whether the RF scanner responds quickly. With tall racks,
  cold rooms or sheet-metal buildings, **ask for a site survey** before
  buying: the number of access points is decided by measurement, not by a
  catalog. Planning reference: 4 to 10 access points (U7 Pro,
  4,680 MXN each: 18,720 to 46,800 MXN, about 936 to 2,340 USD), one or two
  PoE switches and a firewall gateway. Cabling and conduit:
  **assumption** of 1,000 to 3,000 USD. Outdoor or cold-room access points
  cost more; get a quote along with the survey. Internet: two lines from
  different providers (**assumption** 600 to 1,600 MXN a month for both).
- **Floor equipment:**
  - RF scanner: Zebra TC22 (Android, built-in 2D scanner, IP68) at 1,529.24 USD
    without a service contract (the 3-year one costs 372 to 647 USD more).
  - Cheaper alternative: a rugged phone (XCover7 Pro, 599.99 USD) with
    the camera as a scanner or with a Bluetooth scanner in keyboard mode.
  - Printers: 3 to 6 Zebra ZD421 (789.96 USD) or refurbished ones (311.99 USD).
  - Scales: Ohaus Defender 3000 bench scale with RS-232 at 1,099 USD, connected
    through the equipment gateway ([connecting a device](manuales/equipos/conectar-un-equipo.md)).
  - RFID, if it applies: Zebra FX9600 4-port fixed reader at 1,479.97 USD per
    portal, plus antennas and cables.
- **Power:** APC Smart-UPS 1500 VA (sine wave, optional network card)
  at 732.99 USD for the network cabinet and, if it's on-site, the server.
- **Backups:** off-site with Object Lock and PITR. 500 GB to 1 TB on B2:
  3.50 to 6.95 USD a month. Monthly backup verification
  ([OPERACION.md, 2.3](OPERACION.md#23-verifying-the-off-site-backup-every-month)).
- **Monitoring and logs:** the same as the low tier, or Grafana Cloud Pro from
  19 USD a month plus usage, if you want more retention.
- **Security:** MFA for supervisors and administrators, hardware keys for
  whoever administers it (5 × 68.78 USD), the gateway's firewall, API keys per
  integration with rotation ([OPERACION.md, 5](OPERACION.md#5-keys-passwords-and-secrets)).
- **Implementation:** **assumption** of 120 to 300 hours at 25 to 80 USD
  (3,000 to 24,000 USD): process discovery, loading locations and
  items with [migration](migracion.md), rules, ERP integration,
  testing in the test environment and training per shift (2 to 5 days).
- **Support:** a bank of 10 to 20 hours a month (**assumption** 250 to 1,600 USD).

## 6. High tier: several distribution centers, 24/7, audits

```mermaid
flowchart TB
    subgraph ZA["Zone A"]
      LB["Proxy with HTTPS"]
      A1["App 1"]
      A2["App 2"]
      P[("Primary Postgres")]
    end
    subgraph ZB["Zone B"]
      S[("Standby Postgres")]
      A3["Standby app"]
    end
    subgraph Otros["Separate environments"]
      T["Testing"]
      D["Development"]
      H["Historical archive<br/>(read-only)"]
    end
    B[("Immutable off-site backup<br/>in another region and provider")]
    LB --> A1 & A2
    A1 & A2 --- P
    P -->|replica| S
    P -->|WAL + daily base| B
```

- **Servers:** two or more app instances behind a proxy, a primary
  Postgres with a replica in another zone and managed failover (a managed
  Postgres with high availability, or a tool like Patroni run
  by your team). Examples for sizing:
  - Cloud: 2 × Hetzner CCX33 (8 vCPUs, 32 GB; 141.49 EUR each in
    Ashburn) for primary and replica + 2 × CCX13 for the app (43.99 EUR
    each) = 370.96 EUR a month (about 397 USD, 7,930 MXN).
  - Dedicated: 3 × Hetzner AX42 (99 EUR each) = 297 EUR a month (about
    318 USD) plus 147 EUR in setup fees.
  - Managed Postgres with a standby node (DigitalOcean): each standby
    node costs the same as the primary; the page lists the high
    availability plan from 30 USD for a 2 GiB node, and this volume
    needs much larger nodes (get a quote in their calculator).
  - Testing, development and historical archive on separate, smaller machines:
    **estimate** 70 to 150 USD a month for all three.
  - Monthly server range: **about 400 to 1,200 USD** (8,000 to 24,000 MXN).
- **Network:** a site survey per warehouse; 20 to 60 access points (U7 Pro at
  4,680 MXN: 93,600 to 280,800 MXN, about 4,680 to 14,040 USD) or industrial
  equipment where there's cold, dust or height; a redundant gateway; structured
  cabling (**assumption** 5,000 to 20,000 USD per site). Two internet
  providers per site.
- **Floor equipment:** 60 to 200 Zebra TC22 RF scanners (1,529.24 USD:
  91,750 to 305,850 USD) with a service contract; 10 to 30 printers;
  RFID portals (FX9600, 1,479.97 USD each); conveyors, lights or robots with the
  gateway ([automation](manuales/equipos/automatizacion.md)).
- **Power:** a Smart-UPS per cabinet and, at the server's site if there is one,
  a backup generator (local quote, no figure here).
- **Backups:** immutable off-site in another region and with another provider, PITR,
  retention according to the audit (for example 35 days of PITR and monthly
  backups for years in the archive). 2 to 5 TB on B2: 13.90 to 34.75 USD a
  month.
- **Monitoring and logs:** Grafana Cloud Pro (from 19 USD a month plus usage;
  **estimate** 50 to 300 USD a month at this volume) or your own stack;
  alerts to on-call; the system's security alerts sent off the
  server.
- **Security:** hardware keys for all staff with administration
  permissions, quarterly access reviews, annual penetration tests
  (separate quote), separation of duties with approvals.
- **Environments:** all four, with the [environments](manuales/ambientes.md) flow
  and the CI/CD suggested there (section 16).
- **Implementation:** **assumption** of 400 to 1,200 hours (10,000 to 96,000 USD)
  in waves of warehouses, with a pilot and an accompanied go-live on the floor.
- **24/7 support with a response time:** your own or contracted on-call staff;
  **assumption** 2,000 to 8,000 USD a month depending on the response time.

## 7. Upfront and monthly cost per tier

Everything in USD, with its approximate MXN equivalent (× 20). "Assumption" marks
the rows with no public source; the rest come from
[section 10](#10-sources-and-date-checked). At the high tier, network and
cabling are for **one site**: add them for each warehouse.

**Upfront cost (one-time purchase):**

| Item | Low | Medium | High |
|---|---|---|---|
| On-site server (optional; in the cloud it's 0) | 0 | 0 to 3,499 | 0 to 10,500 (3 towers) |
| Network: access points, gateway, switch | 470 to 710 | 1,300 to 3,000 | 6,000 to 18,000 |
| Cabling (assumption) | 100 to 300 | 1,000 to 3,000 | 5,000 to 20,000 |
| RF scanners or phones | 300 to 4,800 | 9,000 to 76,500 | 91,750 to 305,850 |
| Label printers | 312 to 790 | 940 to 4,740 | 7,900 to 23,700 |
| Scales | 0 to 1,099 | 1,099 to 3,300 | 3,300 to 11,000 |
| RFID (if it applies) | 0 | 0 to 3,000 | 5,900 to 14,800 + antennas |
| UPS | 257 | 733 to 2,200 | 2,200 to 7,300 |
| Hardware keys for administration | 0 to 140 | 345 | 690 to 1,400 |
| Implementation and training (assumption) | 0 to 4,800 | 3,000 to 24,000 | 10,000 to 96,000 |
| **Estimated upfront total** | **about 1,400 to 12,900 USD** (28,000 to 258,000 MXN) | **about 17,400 to 123,600 USD** (348,000 to 2.5 million MXN) | **about 132,700 to 508,600 USD** (2.7 to 10.2 million MXN) |

**Monthly cost:**

| Item | Low | Medium | High |
|---|---|---|---|
| Production servers | 0 to 29 | 106 to 209 | 318 to 1,050 |
| Testing, development and archive servers | 0 | 24 to 29 | 70 to 150 |
| Off-site backup with Object Lock | less than 1 | 4 to 7 | 14 to 35 |
| Backup internet (assumption) | 15 to 35 | 30 to 80 | 100 to 300 per site |
| Monitoring and logs | 0 | 0 to 50 | 50 to 300 |
| Domain and alert email | 1 to 2 | 1 to 2 | 2 to 5 |
| Support (assumption) | 0 (in-house) | 250 to 1,600 | 2,000 to 8,000 |
| **Estimated monthly total** | **about 16 to 67 USD** (320 to 1,340 MXN) | **about 415 to 1,980 USD** (8,300 to 39,600 MXN) | **about 2,550 to 9,840 USD** (51,000 to 197,000 MXN) |

WMS license at all three tiers: **0**. Service contracts for the
RF scanners (for example 372 to 647 USD per device over 3 years for the TC22) aren't
in the monthly table: add them if you buy them.

```mermaid
flowchart LR
    Q1{"How many people<br/>operate at once?"} -->|up to 10| B["Low tier"]
    Q1 -->|10 to 60| Q2{"Does it run 24/7 or<br/>have external audits?"}
    Q1 -->|more than 60| A["High tier"]
    Q2 -->|no| M["Medium tier"]
    Q2 -->|yes| Q3{"How much does an hour<br/>without the system cost?"}
    Q3 -->|less than one extra<br/>machine per month| M
    Q3 -->|more| A
```

## 8. How to save

In order of how much they save:

1. **Phones with the PWA instead of RF scanners.** The RF scanner is the most
   expensive line item. The PWA works on any Android or iPhone with the camera as a
   scanner; a rugged phone costs less than half of an RF scanner
   (599.99 versus 1,529.24 USD in this document's sources). Buy
   RF scanners only for people who scan hundreds of times per shift, where the
   dedicated scanner does save time, and use phones for supervisors,
   counts and receiving. Try it on the floor first: the screens have buttons
   of 44 px or more and work with thin gloves
   ([accessibility](manuales/accesibilidad.md)).
2. **Refurbished printers with a warranty.** A refurbished ZD420 with
   a one-year warranty costs 311.99 USD versus 789.96 USD for a new ZD421.
   Buy from someone who gives a written warranty; avoid untested used equipment.
3. **A budget cloud server or on-site, depending on your case.** For a
   small warehouse with good internet, a 6 to 29 USD a month machine is
   cheaper than buying and maintaining a server. For a distribution center with bad internet
   or with many years ahead, an on-site server (one-time purchase) plus an
   off-site backup at a few dollars a month can come out cheaper over 3 years;
   do the math including electricity, the UPS and who looks after it.
4. **Don't pay for high availability before you need it.** PITR with an off-site
   backup recovers to the minute on a new machine. Pay for the replica when an
   hour without the system costs more than the extra machine.
5. **A single test server for everything.** Testing and development can
   live on the same small machine while the team is small; the historical
   archive can be a copy that's only turned on when there's an audit.
6. **Free monitoring and certificates.** Caddy with Let's Encrypt, Uptime Kuma
   or Grafana Cloud's free tier are enough for the low and medium
   tiers.
7. **A site survey before buying Wi-Fi.** Buying too many access points
   or the wrong kind is expensive; one badly placed makes the
   RF scanner slow even if the server is fast.
8. **Implementation with the manuals and the demo.** The administration
   manuals and the per-industry demo (`pnpm seed:nicho`) let
   someone at the company do much of the configuration; hire hours
   for the hard parts (ERP integration, rules, go-live on the floor).
9. **Migrate with templates, not by hand.** [Migration](migracion.md) with a dry run
   avoids hours of data entry and mistakes that later cost inventory.

## 9. What hasn't been tested (honestly)

- None of these configurations was measured at the provider cited. The
  measurements come from a 4-CPU development machine
  ([section 2](#2-where-the-sizes-come-from-what-was-actually-measured)).
- Two app instances at once and the database on another machine are
  provided for in the code (migration lock, worker with
  `SKIP LOCKED`), but **they haven't been measured**.
- Postgres high availability (a replica with failover) doesn't come with the
  project: it comes from the provider or a separate tool, and it hasn't been
  tested with this system.
- All the floor equipment (RF scanners, printers, scales, RFID) was tested with
  simulators ([equipment](manuales/equipos/README.md)).
- Consulting hours, cabling, backup internet and support
  are assumptions with no public source: get at least three quotes.

## 10. Sources and date checked

All checked on **December 23, 2026**. Prices before VAT unless the
source says otherwise.

| Item | Price used | Source |
|---|---|---|
| USD exchange rate | 19.9640 MXN per USD (FIX, Dec 22, 2026) | [banxico.org.mx, FIX exchange rate](https://www.banxico.org.mx/tipcamb/tipCamMIAction.do?idioma=sp) |
| EUR exchange rate | 21.3585 MXN per EUR (Dec 22, 2026) | [banxico.org.mx, other currencies](https://www.banxico.org.mx/tipcamb/otrasDivAction.do?idioma=sp) |
| DigitalOcean Droplets | Basic 4 GiB/2 vCPUs 24 USD; Basic 8 GiB/4 vCPUs 48 USD; General Purpose 16 GiB/4 vCPUs 126 USD; backups +20 % weekly or +30 % daily | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| DigitalOcean managed Postgres | Single node from 15 USD; high availability from 30 USD for a 2 GiB node; each standby node costs the same as the primary | [docs.digitalocean.com, PostgreSQL pricing](https://docs.digitalocean.com/products/databases/postgresql/details/pricing/) |
| Hetzner Cloud CCX | CCX13 43.99 EUR, CCX23 87.99 EUR, CCX33 141.49 EUR (Ashburn) | [hetzner.com/cloud/general-purpose](https://www.hetzner.com/cloud/general-purpose) |
| Hetzner Cloud CX23 | 5.99 EUR (checked for the README, Dec 19, 2026) | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Hetzner AX42 (dedicated) | 99 EUR a month + 49 EUR setup fee | [hetzner.com/dedicated-rootserver/ax42](https://hetzner.com/dedicated-rootserver/ax42) |
| Dell PowerEdge T160 | From 3,499 USD | [dell.com, PowerEdge T160](https://www.dell.com/en-us/shop/ipovw/poweredge-t160) |
| Backblaze B2 | 6.95 USD per TB a month; free egress up to 3 times what's stored | [backblaze.com/cloud-storage/pricing](https://www.backblaze.com/cloud-storage/pricing) |
| Ubiquiti U7 Pro (Mexico) | 4,680 MXN (5,157 with the RFC surcharge; RFC is Mexico's taxpayer ID) | [mx.store.ui.com, U7 Pro](https://mx.store.ui.com/mx/en/products/u7-pro) |
| Ubiquiti Cloud Gateway Ultra (Mexico) | 2,588 MXN (2,851 with the RFC surcharge) | [mx.store.ui.com, UCG Ultra](https://mx.store.ui.com/mx/en/products/ucg-ultra) |
| Ubiquiti USW Lite 8 PoE | 109 USD | [store.ui.com, Lite 8 PoE](https://store.ui.com/products/usw-lite-8-poe) |
| Samsung Galaxy XCover7 Pro | 599.99 USD, unlocked, 128 GB | [samsung.com/us, XCover7 Pro](https://www.samsung.com/us/business/smartphones/galaxy-xcover7-pro/buy) |
| Zebra TC22 | 1,529.24 USD; 3-year service 372.13 to 647.13 USD | [barcodesinc.com, TC22](https://www.barcodesinc.com/zebra/part-wlmt0-t22b6cbc2-na.htm) |
| Zebra ZD421 (new, 203 dpi) | 789.96 USD | [barcodesinc.com, ZD421](https://www.barcodesinc.com/zebra/part-zd4a042-301x01ez.htm) |
| Refurbished Zebra ZD420 | 311.99 USD, one-year warranty | [pcliquidations.com, ZD420](https://www.pcliquidations.com/p112478-zebra-zd420-usb-wifi) |
| Ohaus Defender 3000 scale | 1,099 USD, RS-232 included | [globalindustrial.com, Defender 3000](https://www.globalindustrial.com/p/defender153-3000-ntep-bench-scale-150-lb-x-002-lb) |
| Zebra FX9600 RFID reader (4 ports) | 1,479.97 USD | [barcodesinc.com, FX9600](https://www.barcodesinc.com/zebra/part-fx9600-42325a56-wr.htm) |
| APC Back-UPS Pro 1000 VA UPS | 257 USD | [dell.com, Back-UPS Pro 1000](https://dell.com/en-us/shop/apc-back-ups-pro-br-ups-ac-120-v-600-watt-1000-va-usb-serial-output-connectors-10-black/apd/aa041414/power-cooling-data-center-infrastructure) |
| APC Smart-UPS 1500 VA UPS | 732.99 USD | [cdw.com, SMT1500C](https://www.cdw.com/product/APC-Smart-UPS-1500VA-LCD-UPS/1934415) |
| YubiKey 5 NFC key | 68.78 USD | [staples.com, YubiKey 5 NFC](https://www.staples.com/yubico-yubikey-5-nfc-security-key-usb-a-nfc-black-100870/product_IM1910J38) |
| Grafana Cloud | Free: 10,000 series, 50 GB of logs and 50 GB of traces, 14 days; Pro from 19 USD a month | [grafana.com, pricing](https://grafana.com/products/cloud/pricing/) |
| Amazon SES | 0.10 USD per thousand emails (no plan, no minimum) | [aws.amazon.com/ses/pricing](https://aws.amazon.com/ses/pricing/) |
| Domain | The registry's wholesale price, no renewal markup | [cloudflare.com, .com domains](https://www.cloudflare.com/application-services/products/registrar/buy-com-domains) |
| Internet rates in Mexico | Public registry of rates | [tarifas.ift.org.mx](https://tarifas.ift.org.mx) |

The provider and model names are examples with a public price so the
math can be done; this project doesn't recommend and has no relationship with
any of them. Use the equivalent you can get with a warranty in your city.
