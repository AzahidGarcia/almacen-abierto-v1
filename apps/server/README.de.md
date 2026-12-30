<!-- fuente: apps/server/README.md 72b9fe4fe00a -->
# Server (apps/server)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

API, Befehlsbus, Worker und Skripte des WMS: Alles, was in die Datenbank schreibt, läuft hier durch, als registrierter Befehl, der in einer einzigen Transaktion ausgeführt wird.

## So startest du es

Du brauchst Postgres 16 und die Variablen aus `.env.example` (`DATABASE_URL`, `MIGRATION_DATABASE_URL`, `PORT`).

```bash
pnpm db:migrate                      # spielt die Migrationen ein
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm --filter @almacen/server dev    # API auf :8080 (lädt automatisch neu)
pnpm db:seed                         # Demo mit fünf Lagern (optional)
```

## Einstiegsdateien

| Datei | Was sie macht |
|---|---|
| `src/index.ts` | Start: migriert, startet die API, liefert die kompilierte Web-App aus und startet den Worker |
| `src/core/bus.ts` | Die einzige Tür zum Schreiben: validiert, prüft Berechtigungen, Transaktion, Idempotenz, Freigaben und Audit-Log |
| `src/core/registry.ts` | Register der Befehle und Abfragen, mit den Schichten `core`, `plugin` und `local` |
| `src/modules/index.ts` | Baut das Register aus allen Modulen (`src/modules/*.ts`, eines pro Bereich) |
| `src/core/inventory.ts` | `applyMovement()`: der einzige Weg, den Bestand zu ändern |
| `src/core/location-rules.ts` | Was auf einen Lagerplatz darf oder ihn verlassen darf (aufgerufen von `applyMovement`) |
| `src/http/app.ts` | HTTP-Routen: `POST /api/commands/:nombre` und `POST /api/queries/:nombre` |
| `src/local/index.ts` | Anpassungen der installierenden Seite, ohne den Kern anzufassen |
| `src/db/migrations/` | Nummeriertes SQL; eine veröffentlichte Migration wird nie bearbeitet |

Was in welchem Ordner liegt: [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md#dentro-de-appsserversrc). Liste der Befehle: [docs/MAPA.md](../../docs/MAPA.md).

## Tests

Gegen ein echtes Postgres (legt eine eigene Datenbank an und migriert sie). Nimm einen eigenen Datenbanknamen, wenn mehrere Kopien gleichzeitig laufen.

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run                  # alle (nacheinander)
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run test/core.test.ts # eine
```

`TEST_ADMIN_DATABASE_URL` (standardmäßig `postgres://postgres:postgres@localhost:5432/postgres`) muss Datenbanken anlegen dürfen. Hilfsfunktionen in `test/helpers.ts`: `createTestEnv`, `run`, `query`, `basicWarehouse`, `makeUser`. Jeder neue Befehl bekommt seinen Test, und wenn er heikel ist, zusätzlich einen Negativtest für die Berechtigungen.

Skripte für Dokumentation und Messung: `pnpm docs:generate`, `pnpm docs:check`, `pnpm docs:enlaces`, `pnpm docs:diagramas`, `pnpm docs:lectura`, `pnpm docs:costo`, `pnpm bench`.

## Weiterlesen

- [Technisches Handbuch](../../docs/de/manuales/tecnico/estandar.md): Architektur, Bus, Daten, Rezepte zum Ergänzen.
- [AGENTS.md](../../AGENTS.md): Regeln, die nicht gebrochen werden, und welche Datei je nach Änderung die richtige ist.
- [Generierte Referenz](../../docs/referencia/README.md): Befehle, Einstellungen, Berechtigungen, Ereignisse und Tabellen.
