<!-- fuente: apps/device-sdk/README.md c048f94bb34f -->
# Geräte-SDK (apps/device-sdk)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

Kleiner Client, um ein eigenes Gerät oder Programm ohne das Gateway an das WMS anzubinden: schickt Ereignisse, empfängt Aufträge per Long Polling und bestätigt sie.

## So startest du es

Es ist eine Bibliothek. Die Beispiele laufen mit dem Token, das das WMS beim Registrieren des Geräts ausgibt (es wird nur ein einziges Mal angezeigt; es kommt über eine Umgebungsvariable):

```bash
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/escuchar-ordenes.ts
```

## Einstiegsdateien

| Datei | Was sie macht |
|---|---|
| `src/index.ts` | `connectDevice()`: `send`, `onCommand` und Wiederholungen; der Dateikopf erklärt das Format auf der Leitung |
| `src/testing.ts` | Fake-Server, um ein Gerät ohne das WMS zu testen |
| `examples/` | Messwerte schicken und auf Aufträge hören |

Wiederholungen hält es im Speicher; brauchst du ohne Netz eine Warteschlange auf der Festplatte, nimm [apps/gateway](../gateway/README.de.md).

## Tests

```bash
pnpm --filter @almacen/device-sdk test   # test/sdk.test.ts (vitest)
```

## Weiterlesen

- [Gerätehandbuch 9. SDK](../../docs/de/manuales/equipos/README.md#9-sdk-dein-eigenes-gerät-verbinden) und [10. Format auf der Leitung](../../docs/de/manuales/equipos/README.md#10-format-auf-der-leitung).
- Vertrag für Ereignisse und Aufträge: [apps/device-contract](../device-contract/README.de.md).
