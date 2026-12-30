<!-- fuente: apps/device-contract/README.md 9bb45a1ee12c -->
# Gerätevertrag (apps/device-contract)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

Gemeinsame zod-Schemas für Server, Gateway und SDK: welche Ereignisse ein Gerät an das WMS schickt und welche Aufträge es empfängt, jeweils mit eindeutiger ID, damit nichts doppelt verarbeitet wird.

## So startest du es

Es läuft nicht eigenständig: Es ist eine Bibliothek, die `apps/server`, `apps/gateway` und `apps/device-sdk` importieren (`@almacen/device-contract`).

```bash
pnpm --filter @almacen/device-contract build   # kompiliert nach dist/ (das Docker-Image nutzt es)
```

## Einstiegsdateien

| Datei | Was sie macht |
|---|---|
| `src/index.ts` | Gerätetypen, Ereignisse (Scan, Gewicht, RFID, Ausschleusung, Licht, Sprache, Roboter …), Aufträge, Ack und Routen der Geräte-API |

Eine Änderung hier ändert die Leitung zu allen Geräten: Spiel sie zusammen mit Server, Gateway und SDK ein und erzeuge die Referenz neu (`pnpm docs:generate` schreibt `docs/referencia/eventos.md`).

## Tests

Es hat keine eigenen Tests: Der Vertrag wird dort getestet, wo er verwendet wird (`apps/server/test/equipos.test.ts`, `apps/server/test/equipos-cable.test.ts`, `apps/gateway/test/` und `apps/device-sdk/test/`).

```bash
pnpm --filter @almacen/device-contract typecheck
```

## Weiterlesen

- [Referenz der Ereignisse und des Gerätevertrags](../../docs/referencia/eventos.md) (generiert).
- [ADR 0010 Externe Geräte](../../docs/de/adr/0010-equipos-externos.md): warum ein Vertrag und ein Gateway.
