<!-- fuente: docs/manuales/disenador.md 2f3eae2d3eef -->
# Flow and process designer

[Español](../../manuales/disenador.md) · **English** · [简体中文](../../zh-CN/manuales/disenador.md) · [日本語](../../ja/manuales/disenador.md) · [Português](../../pt-BR/manuales/disenador.md) · [Deutsch](../../de/manuales/disenador.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** the manual for the Designer (`/disenador`): change the RF scanner flows and the system processes without coding, check them, save them as drafts, publish them and roll back to a version, with a screenshot for each feature.
- **Go straight to:** [1. Who can do what](#1-who-can-do-what) · [2. Scanner (RF)](#2-scanner-rf-feature-by-feature) · [3. Compound commands and texts](#3-compound-commands-and-texts) · [4. System processes](#4-system-processes) · [7. For technical staff](#7-for-technical-staff)

The **Designer** (menu **Flow designer**, route `/disenador`) lets you see and
change, without coding, how the system works:

- **Scanner (RF)**: each flow on the operator's terminal (Receive, Pick,
  Move, Close pallet…) drawn as a diagram, plus **compound
  commands** (macros) and **command texts**.
- **System processes**: the warehouse's complete processes (Receiving,
  Putaway, Cycle count, Picking and shipping, Replenishment, Returns,
  Transfers, Integrations and events) with their stages.

Every change is **checked before it's saved**: if something would break the flow, the
check flags it on the step with the reason and won't let you save. What's saved is
a **draft** that changes nothing until it's **published**, and every published
version can be **rolled back**. Nothing on screen ever runs code: what
gets saved is data that the server validates against the commands that already
exist.

This manual goes feature by feature with a screenshot of each one. The detail of
what each rule checks is in the
[administration manual, 12.5](administracion/estandar.md#125-flow-designer-see-and-change-the-scanner-flows)
and the habits for making changes without breaking operations are in
[best practices](buenas-practicas.md).

> The screenshots are from the standard demo (warehouse ALI, made-up data) on
> desktop; they also exist for tablet (change `escritorio` to `tableta` in
> the image address). CI takes them on every change
> (`apps/e2e/capturas/asistente-disenador.capturas.ts`).

**Contents:** [1. Who can do what](#1-who-can-do-what) ·
[2. Scanner (RF), feature by feature](#2-scanner-rf-feature-by-feature) ·
[3. Compound commands and texts](#3-compound-commands-and-texts) ·
[4. System processes](#4-system-processes) ·
[5. With the assistant](#5-with-the-assistant) ·
[6. Best practices](#6-best-practices) ·
[7. For technical staff](#7-for-technical-staff)

---

## 1. Who can do what

Permissions come from the role (**Roles and permissions** screen). With the built-in
roles:

| Role | What they can do | What they can NOT do |
|---|---|---|
| **Administration** (`*`) | View, check, save drafts, publish and roll back flows and processes; create macros and command texts | Publish something with errors; remove a physical scan without writing the reason (it's recorded in the audit log); put commands that delete, archive, adjust or request approval into a macro; write code |
| **Supervisor** and **Audit** (`view.*`) | View the diagrams, the versions and each flow's documentation | Check, save, publish or roll back: the screen opens **read-only** for them, with a notice saying which permission to ask for |
| **Floor operations**, **Yard**, **Technical support** | Nothing in the Designer (it doesn't appear in their menu) | They use the published flows on the scanner |

Scanner permissions: `view.flows` (view), `flow.validate` (check),
`flow.edit` (save draft), `flow.publish` (publish and roll back). Macros:
`macro.edit`, `macro.publish`, `macro.run`. Texts: `command_text.publish`.
System processes use their own `process.*` commands with the same
rules as the scanner ones (full list in the
[permissions reference](../../referencia/permisos.md)).

If several people design, turn on the setting
`flows.publish_requires_approval`: publishing and rolling back become a request
that someone else approves in **Approvals**.

## 2. Scanner (RF), feature by feature

```mermaid
flowchart TD
  A(["Designer → Scanner (RF)"]) --> B["Choose a flow from the list"]
  B --> C["Diagram: start, screens,<br/>command and green notice"]
  C --> D["Add, move, configure or remove steps"]
  D --> E["Automatic check<br/>(flow.validate)"]
  E --> F{"Any errors?"}
  F -->|yes| G["Flagged on the step<br/>and saving is blocked"]
  G --> D
  F -->|no| H["Save draft<br/>(the scanner doesn't change)"]
  H --> I["Publish<br/>(the scanner uses it)"]
  I --> J["Versions"]
  J -.->|something went wrong| K(["Go back to this version<br/>or to the built-in one"])
```

### 2.1 Flow list

When you open the Designer, the **Scanner (RF)** tab shows the
**Flows** list on the left: each flow with its icon, where it comes from (**built-in**,
**from the organization** or **from the warehouse**) and its published version or its
draft. At the top you choose whether the change is for **the whole organization** or
**only for the selected warehouse** (the warehouse's version overrides the
organization's, and the organization's overrides the built-in one).

![Scanner flow list](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-flujos.png?raw=true)

### 2.2 The diagram

Tap a flow (in the screenshot, **Move**) to see its diagram: from top
to bottom, the start, each screen with what it asks for (scan, number, text,
date or choose), the command sent at the end and the green notice. Below
each screen you can see whether it can be skipped, whether it only appears under a condition or whether
it sits behind **More details**. Above the diagram you get **No problems: the flow
is well built** or the list of what needs fixing. The diagram comes from the
same engine that runs the scanner: what you see is what happens on the floor.

![Move flow diagram](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-diagrama.png?raw=true)

### 2.3 Add a step

Between two steps there's a **+ Add step** button. The new step appears with its
**Set up step** form open: you choose the **command field** (the
list says which ones are required), the **text the person sees**, the type,
whether it can be skipped, the suggested value, when it's asked and its validation on the
scanner. As long as the field doesn't exist in the command, the check marks it as an
error.

![New step with its form](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-agregar-paso.png?raw=true)

### 2.4 Move steps

**↑ Move up** and **↓ Move down** change the order (you can also drag the
step). With the keyboard: Tab to the button and Enter; focus stays on the step and
the screen reader announces its new position. In the screenshot, "Scan the
source location" moved down to step 2.

![Step moved with Move down](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-mover-pasos.png?raw=true)

### 2.5 The check flags conflicts

Every change is checked automatically, against the server, while you edit. In the screenshot,
**Scan the destination location** was removed from the Move flow: the check says that
`inventory.move` requires `toLocationCode` and no step captures it, that this
scan was a physical validation, and it leaves **Save draft** disabled. Each
problem comes with **Go to step**. **Discard changes** leaves everything as it was.

![Check with a conflict](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true)

What it checks, with examples (required fields, types, unreachable steps,
physical scans, step count, custom rules and conflicts with other
versions or with Customize), is in the table in the
[administration manual, 12.5](administracion/estandar.md#125-flow-designer-see-and-change-the-scanner-flows).

### 2.6 Save draft

With a clean check, **Save draft** saves a new version **without
changing the scanner**. In the screenshot, only the text of the first step
of **Close pallet** was changed; the notice says **Done.**, the list marks the draft and
**Publish draft v…** becomes available. If someone saved another version while you were
editing, the check flags it so the two don't overwrite each other.

![Draft saved](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-borrador.png?raw=true)

### 2.7 Publish

**Publish draft v…** makes the scanner use that version and regenerates its
documentation (**Documentation** tab). If the check left warnings, you first
check **I reviewed the warnings and I agree**. The title shows **version …
published** and the flow becomes **from the organization** (or from the warehouse).

![Published flow](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-publicar.png?raw=true)

### 2.8 Versions and rolling back

The **Versions** tab lists each version with its status, note, warnings and
date; nothing is deleted. Write the **reason for going back** (it's recorded in the
audit log) and use **Go back to this one** on an old version or **Go back to the
built-in one (or the organization's)** to withdraw the published one.

![Versions with the reason written](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-versiones.png?raw=true)

After rolling back, the published version is withdrawn and the scanner goes back to
using the built-in one:

![Flow rolled back to the built-in one](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-regresar.png?raw=true)

Other flow tabs: **Dry run** (you type what the person would enter and
see which screens would come up and what the server would answer, without saving anything) and
**Documentation** (the page for the flow that runs today, with its Mermaid
diagram, to copy into your manual). For non-technical users there's the
**Step-by-step wizard** (which flow, what you want to do, the details and
check).

## 3. Compound commands and texts

```mermaid
flowchart LR
  A(["Designer → Scanner (RF)"]) --> B{"What do you want?"}
  B -->|"Chain commands"| C["Compound commands"]
  C --> D["Code, name, data it asks for<br/>and steps with their fields"]
  D --> E["Check (macro.validate)"]
  E --> F["Save draft → Publish → Run<br/>(with dry run)"]
  B -->|"Change what a command is called"| G["Command texts"]
  G --> H["Label, description and help"]
  H --> I["Publish texts"]
  I -.->|"if you didn't like it"| J(["Go back to the built-in ones"])
```

### 3.1 Compound commands (macros)

A macro chains commands that already exist, in order and in a single operation:
if a step fails, nothing is left half done. Each field in a step comes from a
**fixed value**, from **data asked for when it runs** or from **what an earlier step
returned**. **Check** says what's missing and which permissions whoever
runs it needs. In the screenshot: `cerrar_tarima_medida`, an `lpn.close` step with the
warehouse fixed and the pallet as data; the check comes back **No problems.** and
warns that whoever runs it needs `lpn.close`.

![Checked macro](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-macros.png?raw=true)

It doesn't accept commands that delete, archive, adjust or request approval, or
administration commands. New logic (calculations, conditions, loops) requires
coding: see the [technical manual](tecnico/estandar.md).

### 3.2 Command texts

Changes what a command is called and how it's explained in the app (**label**,
**description** and **help**; text only, no HTML or links). What the
command does doesn't change. **Publish texts** applies them and **Go back to the
built-in ones** removes them.

![Published texts for a command](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-textos.png?raw=true)

## 4. System processes

> [!NOTE]
> **New in wave 8.** This part describes the **System
> processes** tab according to its screen contract (list names, regions and
> buttons). The exact rules each process checks are in the generated
> reference for the commands `process.validate`, `process.save_draft`,
> `process.publish` and `process.rollback` and the queries `view.processes` and
> `view.process_versions` ([reference](../../referencia/README.md)). If the
> screen changes, this section and its screenshots are updated together.

The **System processes** tab (or the address `/disenador?vista=procesos`)
draws the warehouse's complete processes, not just what happens on the scanner.
It works the same as the scanner: it's checked, saved as a draft, published
and rolled back, with the same rules and the same version history.

```mermaid
flowchart TD
  A(["Designer → System processes"]) --> B["Processes list:<br/>Receiving, Putaway, Cycle count,<br/>Picking and shipping, Replenishment, Returns,<br/>Transfers, Integrations and events"]
  B --> C["Process diagram"]
  C --> D["Process steps:<br/>Add step, Move up, Move down, Remove"]
  D --> E["Check"]
  E --> F{"Does the Review show problems?"}
  F -->|yes| D
  F -->|no| G["Save draft"]
  G --> H["Publish"]
  H -.->|something went wrong| I(["Roll back to a version"])
```

### 4.1 Process list

On the left is the **Processes** list. Choose one to see its diagram.

![System process list](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-lista.png?raw=true)

### 4.2 A process diagram

The **Process diagram** region draws the stages in order. In the screenshot,
**Receiving**.

![Receiving process diagram](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true)

### 4.3 Add a stage

In the **Process steps** panel, **Add step** adds a new stage;
**↑ Move up** and **↓ Move down** arrange it and **Remove** deletes it from the draft.

![New stage in the process](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-agregar.png?raw=true)

### 4.4 Review

**Check** sends the process to the server and the problems show up in the
**Review** region. In the screenshot, an incomplete stage was added and
**Check** was tapped: what needs fixing shows up there. As long as there are errors, it can't
be published.

![Review of a process with a problem](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-revision.png?raw=true)

### 4.5 Save, publish and roll back

**Save draft** saves a new version without changing anything in
operations; **Publish** puts it into effect; **Roll back to a version** goes back to
an earlier one. In the screenshot, **Returns** was published as it was.

![Published process](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-publicar.png?raw=true)

## 5. With the assistant

The [assistant (chatbot)](chatbot.md) also designs scanner flows: in
**Design a flow** mode you ask it for the change ("change the move flow so that…"),
it checks it with the same `flow.validate` and, if there are no errors, offers to
**save it as a draft** with a button. **It never publishes or rolls back**: that's
done here, in Versions. With **Test scenarios** mode you check, in
test or development, that a new flow or rule behaves as you expect
before publishing it ([guide with screenshots](chatbot.md#guide-with-screenshots-each-feature-step-by-step)).

## 6. Best practices

- **Test environment first.** Design, dry-run and publish in the test environment;
  published designs travel to production in the configuration package
  ([environments](ambientes.md)).
- **One change at a time**, with a note saying why.
- **Start with one warehouse** and publish for the organization once it has
  worked for a shift on the floor.
- **Don't remove physical scans** unless you have another way to confirm it's
  right.
- **Watch the step count**: every extra screen is paid for on every task.
- **Names**: new flows `x_` + what they do (`x_mover_a_cuarentena`),
  macros with verb and object (`cerrar_tarima_medida`), texts starting with a verb
  ("Close pallet").
- **Tell the floor** before publishing a change they'll see on the scanner.

The full path (development → test → production, who approves,
change windows and the checklist) is in
[best practices for making changes](buenas-practicas.md).

## 7. For technical staff

- Screen: `apps/web/src/pages/Disenador.tsx` (and `DisenadorComandos.tsx`
  for macros and texts).
- Server: `apps/server/src/modules/flow-design.ts` (check),
  `flows.ts` (commands `flow.validate`, `flow.save_draft`, `flow.publish`,
  `flow.rollback`, `flow.rehearse`; queries `view.flows`,
  `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`),
  `command-designs.ts` (macros and texts). System processes use
  `process.*`, `view.processes` and `view.process_versions`.
- Versions: table `wms.design_version` (migration 260), one row per version;
  `kind` says what it is: `flow`, `macro` or `command_text`, and since wave 8
  `process` for system processes. A version's definition
  never changes (only its status); publishing withdraws the previous one.
- The scanner runs what's published with the same pure engine (`rf-engine.ts`)
  that draws the diagram.
- Screenshots for this manual: `apps/e2e/capturas/asistente-disenador.capturas.ts`
  (list of names in `recorrido.ts`, `CAPTURAS_DISENADOR`). Each size
  publishes a different flow and rolls it back to the built-in one when it finishes.
