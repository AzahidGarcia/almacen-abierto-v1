<!-- fuente: docs/diagramas.md 27769bab9016 -->
# almacen-abierto diagrams

[Español](../diagramas.md) · **English** · [简体中文](../zh-CN/diagramas.md) · [日本語](../ja/diagramas.md) · [Português](../pt-BR/diagramas.md) · [Deutsch](../de/diagramas.md)

Diagrams in Mermaid (GitHub draws them by itself). They describe how the
system is built today; if you change the flow, change the diagram too.

## 1. A single path for writing

Everything that changes data, wherever it comes from, is a named command that
runs in a single transaction.

```mermaid
flowchart LR
  P[Web screens] --> BUS
  RF[RF terminal / phone<br/>with a queue for no signal] --> BUS
  API[REST API + keys] --> BUS
  IMP[Migration<br/>template + dry run] --> BUS
  INT[Integrations inbox<br/>JSON and EDI X12] --> BUS
  IA[AI assistant<br/>only proposes, with a dry run] -.-> BUS
  BUS{{Command bus<br/>schema, permission, scope,<br/>idempotency, approval}}
  BUS --> TX
  subgraph TX[One Postgres transaction]
    C[Change in tables]
    M[Immutable movement<br/>applyMovement]
    A[Audit]
    O[Event in outbox]
  end
  TX --> W[Worker: seals the audit log,<br/>publishes events, runs the queue]
  W --> WH[Signed webhooks<br/>with retries]
```

The `plugin` and `local` layers hook in before, after or instead of the
handler, but the schema, permissions, approval and inventory rules
still apply (test: `test/cumplimiento.test.ts`, "capas de
comandos").

## 2. An external instruction

```mermaid
flowchart TD
  E[Message with envelope:<br/>id, type@version, signature] --> F{Valid signature<br/>and on time?}
  F -- no --> R1[Rejected at the door]
  F -- yes --> D{Has that id arrived before?}
  D -- same content --> R2[Returns the original result]
  D -- different content --> R3[Conflict: not processed]
  D -- new --> G[Stored as is: received]
  G --> MP{Is there an active mapping<br/>for that type?}
  MP -- no --> NR[Needs review]
  MP -- yes --> V{Is the input valid<br/>for ITS command?}
  V -- no --> NR
  V -- yes --> X[Runs a single command<br/>with the id as key]
  X -- ok --> EX[Executed: each movement<br/>stores the message id]
  X -- business rule --> RJ[Rejected with a clear reason]
  X -- requires approval --> PA[Pending approval]
  NR --> RP[Fix the mapping or master data<br/>and reprocess]
  RJ --> RP
  RP --> MP
```

## 3. The path of the goods

```mermaid
flowchart LR
  ASN[ASN / purchase order<br/>or blind receiving] --> REC[Receiving at the dock door<br/>lot, expiration date, serial,<br/>temperature, LPN]
  REC -->|quality| QC[Inspection /<br/>quarantine]
  QC --> PUT
  REC -->|order waiting| XD[Cross-docking]
  REC --> PUT[Directed putaway<br/>rules and preview]
  PUT --> ALM[(Storage)]
  ALM --> REA[Min/max<br/>or urgent replenishment]
  REA --> PICKLOC[(Picking location)]
  ALM --> OLA
  PICKLOC --> OLA[Waves / no wave<br/>FIFO-FEFO allocation]
  OLA --> SUR[RF picking<br/>discrete, batch, cluster, zone]
  SUR --> EMP[Packing and boxes<br/>ZPL / GS1-128 labels]
  XD --> EMP
  EMP --> CAR[Truck loading<br/>seal and yard]
  CAR --> EMB[Shipping<br/>945 / 856]
  ALM -.-> CON[Cycle counts,<br/>ABC and physical]
  EMB -.-> DEV[RMA returns,<br/>RTV and destruction]
  DEV -.-> ALM
```

## 4. Adjustment versus correcting a human error

```mermaid
flowchart TD
  Q{Does the difference exist<br/>physically?}
  Q -- yes: shrinkage, damage, theft --> AJ[inventory.adjust<br/>with a reason from the catalog]
  AJ --> AP1{Over the threshold<br/>in units or value?}
  AP1 -- yes --> APR[Another person approves<br/>with a second factor]
  AP1 -- no --> OK1[Applied: counts toward accuracy]
  Q -- no: wrong key,<br/>wrong item or location --> CO[movement.correct<br/>points to the original movement]
  CO --> AP2{Is it theirs, within the<br/>window and under the threshold?}
  AP2 -- yes --> OK2[Reverse + correct movement,<br/>linked; counts as an entry error]
  AP2 -- no --> APR
  CO --> CH[If the inventory was already used:<br/>shows the chain of movements]
```

## 5. Lifecycle of a custom rule

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: test (only warns)
  testing --> active: turn on (if it blocks, another person approves)
  active --> paused
  paused --> active
  testing --> draft
  active --> testing
  draft --> archived
  testing --> archived
  active --> archived
  paused --> archived
  archived --> draft
  note right of testing
    rule.simulate runs a case by hand
    or the latest movements, without writing
  end note
```

Details of each flow: [operations manual](manual-operacion.md),
[administration manual](manual-administracion.md),
[custom rules](manual-reglas-propias.md), [integrations](integraciones.md)
and the [plan's compliance matrix](cumplimiento.md).
