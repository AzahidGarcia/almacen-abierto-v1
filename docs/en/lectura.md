<!-- fuente: docs/lectura.md 0f0fd9ef204f -->
# Quick reading: understanding the project by reading as little as possible

[Español](../lectura.md) · **English** · [简体中文](../zh-CN/lectura.md) · [日本語](../ja/lectura.md) · [Português](../pt-BR/lectura.md) · [Deutsch](../de/lectura.md)

This document explains how almacen-abierto is organized so that a new person
or an AI assistant knows what it does, where each thing lives and how to
change it without wasting time or tokens reading too much; how the cost of that
reading is measured; and what CI checks so it doesn't drift.

## What to read first

| File | Who it's for | What's in it |
|---|---|---|
| [AGENTS.md](../../AGENTS.md) | Whoever codes and every AI agent (Codex, Cursor, Copilot…) | Rules that aren't broken, key commands and which file to go to depending on the change. Short on purpose: it's read on every task |
| [CLAUDE.md](../../CLAUDE.md) | Claude Code | It only imports AGENTS.md (`@AGENTS.md`); Claude Code loads it automatically |
| [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | Everyone | One screen: where to start depending on the task, packages and server folders. **Generated** |
| [llms.txt](../../llms.txt) | AI assistants | Index of all the documentation in [llmstxt.org](https://llmstxt.org/) format: one line per document. **Generated** |
| `apps/*/README.md` | Whoever touches a package | One screen each, always with the same sections: what it does, How to run it, Entry files, Tests, Read more |
| "At a glance" | Whoever opens a long document | Every document over 300 lines starts with a summary: what it is and which section to go straight to |

The server's key files start with a 3- to 6-line comment
that says what the file does and who calls it, so you don't have to read it
all or search for its uses.

## How it's measured

`pnpm docs:costo` (script `apps/server/src/cli/costo-lectura.ts`) counts
how much has to be read, following the repository's own pointers, to
answer six typical questions:

| Question | Where the answer is |
|---|---|
| How does a command run? | `apps/server/src/core/bus.ts` |
| Where is a location validated? | `apps/server/src/core/location-rules.ts` or `location-safety.ts` |
| How do I add an RF flow? | `apps/server/src/modules/ui.ts` (`BASE_FLOWS`) or recipe 17.2 in the technical manual |
| How do I connect a device? | `docs/manuales/equipos/conectar-un-equipo.md` |
| How do I run the tests? | Any document that says which variable selects the test database (`TEST_ADMIN_DATABASE_URL` or `TEST_DATABASE_NAME`) |
| What does terminal mode do? | `apps/terminal/README.md` or a section devoted to terminal mode in any document |

Method:

1. **Pointer graph.** Each text file in the repository (`.md`,
   `.txt`, `.ts`, `.tsx`, `.yml` and `package.json`) points to another one when it
   links to it (`[texto](ruta)`) or names its path (`core/bus.ts`).
2. **Two readers.** The *agent* always pays the automatic load
   (`CLAUDE.md` and what it imports, in full, on every task) and follows
   pointers from there. The *person* opens `README.md` and reads from top to bottom.
3. **Two ways of reading.** *Up to the pointer*: each file is read from top
   to bottom only up to the line that leads to the next one (a link with an anchor
   starts at that heading). *Whole files*: each file on the path is
   read in full, as when a tool returns the whole file.
4. **The cheapest path.** For each question, the lowest-cost path is searched for
   (Dijkstra). It's a lower bound: it assumes the reader always picks the
   right link. A real reader who doesn't know which way to go reads more.
5. **Tokens ≈ characters / 4.** It's an approximation; each model counts
   differently. Lines and files are exact.
6. **Getting there is enough.** When the answer is a code file, reaching it
   ends the search (reading it is the work, not the search). When it's a
   passage inside a document, it's counted up to the line that answers.

The questions and their answers are fixed in the script: they aren't changed to
improve a number, because that changes the measure, not the documentation.

## Results

Measured with the same script on the same repository: **before** is the base
of this branch (commit `42e1d65`, the wave 8 merge, with the script copied
on top); **after** is this branch. To repeat it: `pnpm docs:costo` (with
`--ruta` it shows each question's path and with `--json` the output for
comparing).

The agent's automatic load: before, `CLAUDE.md` (87 lines, about 939 tokens);
after, `CLAUDE.md` + `AGENTS.md` (54 long lines, about 1,318 tokens). It's
included in every agent number, which is why the agent counts 2 files.

### Reading up to the pointer (lower bound)

| Question | Agent before | Agent after | Person before | Person after |
|---|---|---|---|---|
| How does a command run? | 1 file · 87 lines · 939 tok. | 2 files · 54 lines · 1,318 tok. | 5 files · 125 lines · 1,549 tok. | 2 files · 20 lines · 352 tok. |
| Where is a location validated? | 4 files · 127 lines · 1,560 tok. | 2 files · 54 lines · 1,318 tok. | 7 files · 126 lines · 1,611 tok. | 2 files · 30 lines · 515 tok. |
| How do I add an RF flow? | 6 files · 153 lines · 2,366 tok. | 2 files · 54 lines · 1,318 tok. | 6 files · 127 lines · 1,651 tok. | 2 files · 31 lines · 552 tok. |
| How do I connect a device? | 5 files · 135 lines · 1,750 tok. | 2 files · 54 lines · 1,318 tok. | 2 files · 90 lines · 1,773 tok. | 2 files · 32 lines · 590 tok. |
| How do I run the tests? | 1 file · 87 lines · 939 tok. | 2 files · 54 lines · 1,318 tok. | 2 files · 49 lines · 816 tok. | 3 files · 40 lines · 680 tok. |
| What does terminal mode do? | 6 files · 192 lines · 2,161 tok. | 2 files · 54 lines · 1,318 tok. | 8 files · 207 lines · 2,476 tok. | 2 files · 34 lines · 645 tok. |
| **Total tokens** | 9,715 | 7,908 (−19 %) | 9,876 | 3,334 (−66 %) |

### Reading whole files

| Question | Agent before | Agent after | Person before | Person after |
|---|---|---|---|---|
| How does a command run? | 1 file · 87 lines · 939 tok. | 2 files · 54 lines · 1,318 tok. | 1 file · 520 lines · 8,981 tok. | 1 file · 524 lines · 9,072 tok. |
| Where is a location validated? | 2 files · 342 lines · 4,406 tok. | 2 files · 54 lines · 1,318 tok. | 2 files · 786 lines · 12,435 tok. | 3 files · 607 lines · 10,121 tok. |
| How do I add an RF flow? | 4 files · 702 lines · 9,207 tok. | 2 files · 54 lines · 1,318 tok. | 1 file · 520 lines · 8,981 tok. | 1 file · 524 lines · 9,072 tok. |
| How do I connect a device? | 6 files · 857 lines · 12,238 tok. | 2 files · 54 lines · 1,318 tok. | 2 files · 697 lines · 12,291 tok. | 2 files · 574 lines · 10,315 tok. |
| How do I run the tests? | 1 file · 87 lines · 939 tok. | 2 files · 54 lines · 1,318 tok. | 2 files · 607 lines · 9,920 tok. | 3 files · 607 lines · 10,121 tok. |
| What does terminal mode do? | 4 files · 2,852 lines · 35,495 tok. | 2 files · 54 lines · 1,318 tok. | 2 files · 1,375 lines · 37,999 tok. | 2 files · 574 lines · 10,315 tok. |
| **Total tokens** | 63,224 | 7,908 (−87 %) | 90,607 | 59,016 (−35 %) |

How to read it:

- **Agent.** Before, except for the two questions `CLAUDE.md` already answered,
  the path went through the command map, the old technical manual and one or
  two manuals thousands of lines long (terminal mode: about 35,000 tokens
  reading whole files). Now `AGENTS.md` leads straight to the file for
  all six questions. The cost: the automatic load grew by about 380 tokens,
  so the questions that were already cheap cost a bit more.
- **Person.** The README now opens with "At a glance" and leads to
  `AGENTS.md` and `MAPA-DEL-REPO.md` in its first lines. Reading whole files,
  the floor is the README itself (about 520 lines, about 9,000 tokens):
  whoever reads it all pays that anyway.
- **Lower bound.** Before, the cheapest path was sometimes one nobody
  would follow (for example README → the technical manual's CI section →
  `ci.yml` → reference → `bus.ts`); the "before" lower bound is optimistic.

## What CI checks

`pnpm docs:lectura` (script `apps/server/src/cli/lectura-docs.ts`, rules in
`apps/server/src/docs/lectura.ts`) runs in the tests job of
`.github/workflows/ci.yml`, on every branch, and fails if:

- a package in `apps/` has no `README.md`, is longer than 80 lines or is missing
  any of its sections (Cómo correrlo, Archivos de entrada, Pruebas, Leer
  más: How to run it, Entry files, Tests, Read more), or names a path that doesn't exist;
- `AGENTS.md` is missing, is longer than 90 lines or names a path that doesn't exist;
  `CLAUDE.md` doesn't import `AGENTS.md`;
- `MAPA-DEL-REPO.md` or `llms.txt` aren't identical to what
  `pnpm docs:generate` produces, or link to a file that doesn't exist;
- a new folder in `apps/server/src/` or `docs/` doesn't have its line in
  the map;
- a document in `docs/` (or the `README.md`) over 300 lines doesn't have
  `## En una pantalla` (or `## Resumen`) in its first 60 lines. The
  generated reference doesn't count.

In addition, `pnpm docs:enlaces` checks the files and anchors of the links in
`AGENTS.md`, `CLAUDE.md`, `MAPA-DEL-REPO.md`, `llms.txt` and each package
README, and `pnpm docs:check` (on `main`) requires the generated files to be up to date.

## How to maintain it

- **New package in `apps/`:** its one-screen `README.md` with the four
  sections. The first paragraph is the line that appears in the map and in
  `llms.txt`.
- **New folder in `apps/server/src/` or `docs/`:** its line in
  `CARPETAS_SERVIDOR` or `CARPETAS_DOCS` in `apps/server/src/docs/lectura.ts`.
- **Document that goes over 300 lines:** its `## En una pantalla` right below
  the title, with `- **Qué es:**` (that sentence is its line in `llms.txt`) and
  `- **Ve directo a:**` with links to its sections.
- **New project rule:** in `AGENTS.md`, on one line. If it doesn't fit, it goes
  in the technical manual and AGENTS.md links to it.
- Afterwards: `pnpm docs:generate` (rebuilds the map and `llms.txt`),
  `pnpm docs:lectura` and, if you want to see the effect, `pnpm docs:costo`.
