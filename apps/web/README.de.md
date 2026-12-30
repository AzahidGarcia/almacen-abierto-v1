<!-- fuente: apps/web/README.md 75e0a0179049 -->
# Web-App (apps/web)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

PWA mit React 19 + Vite: die Desktop-Bildschirme, der RF-Scanner im Browser des Handys, die Offline-Warteschlange und der Scanner (Handscanner oder Kamera).

## So startest du es

```bash
pnpm --filter @almacen/server dev   # die API auf :8080
pnpm --filter @almacen/web dev      # die Web-App auf :5173 (leitet /api an :8080 weiter)
pnpm --filter @almacen/web build    # kompiliert nach dist/, das der Server ausliefert
```

## Einstiegsdateien

| Datei | Was sie macht |
|---|---|
| `src/main.tsx` | Start von React und des Service Workers |
| `src/App.tsx` | Menü und Routen: Jeder Bildschirm ist eine Route (`/rf`, `/inventario`, `/disenador` …) |
| `src/pages/` | Ein Bildschirm pro Datei (`Disenador.tsx`, `Chatbot.tsx`, `ConectarEquipo.tsx` …) |
| `src/rf/RfRunner.tsx` | Der RF-Scanner: führt die Abläufe aus, die `view.rf_flows` liefert |
| `src/rf/engine.ts` | Engine für die RF-Schritte. **Exakte Kopie** von `apps/server/src/modules/rf-engine.ts`: Änderst du die eine, kopiere sie in die andere |
| `src/lib/api.ts` | Aufrufe von Befehlen und Abfragen des Servers |
| `src/lib/offline.ts` | Offline-Warteschlange mit Idempotenzschlüssel |
| `src/lib/themes.ts` | Designs und Farben |

## Tests

```bash
pnpm --filter @almacen/web test        # Hilfsfunktionen in src/lib/*.test.ts (vitest)
pnpm --filter @almacen/web typecheck
```

Die vollständigen Bildschirme werden in echten Browsern in [apps/e2e](../e2e/README.de.md) getestet. Fügst du eine Route hinzu, ergänze sie in `RUTAS` in `apps/e2e/tests/pantallas.spec.ts`.

## Weiterlesen

- [Technisches Handbuch 13. Web-App](../../docs/de/manuales/tecnico/estandar.md#13-web-app-pwa) und [17.6 Ein Bildschirm](../../docs/de/manuales/tecnico/estandar.md#176-eine-seite).
- [Designs](../../docs/de/manuales/temas.md) und [Barrierefreiheit](../../docs/de/manuales/accesibilidad.md).
