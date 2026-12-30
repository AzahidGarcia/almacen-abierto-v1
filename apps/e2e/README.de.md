<!-- fuente: apps/e2e/README.md 2734e1c791e9 -->
# Bildschirmtests (apps/e2e)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

Playwright bedient almacen-abierto in echten Browsern so, wie es ein Mensch tun würde (RF-Scanner, Scanner, ohne Netz, Barrierefreiheit, jeder Bildschirm), und erstellt die Screenshots für die Handbücher.

## So startest du es

Du brauchst Node 22, pnpm 10 und ein Postgres 16, in dem der Benutzer aus `TEST_ADMIN_DATABASE_URL` Datenbanken anlegen darf. Den Testserver startet `scripts/start-server.mjs` auf der Datenbank `almacen_e2e`, die er bei jedem Lauf **löscht und neu anlegt**: Richte ihn nie auf eine Datenbank mit echten Daten.

```bash
pnpm build                                                    # die Tests nutzen die dist/ von Server und Web-App
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e                                # alle fünf Kombinationen
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # nur Android-Handy
```

## Einstiegsdateien

| Datei | Was sie macht |
|---|---|
| `playwright.config.ts` | Fünf Kombinationen: Desktop Chromium und Firefox, iPad WebKit, Pixel 7 Chromium, iPhone 14 WebKit |
| `tests/seed.setup.ts` | Installiert von Grund auf: Organisation `E2E`, Administrator mit zweitem Faktor, Bediener und Bestand |
| `tests/pantallas.spec.ts` | Jede Route aus `RUTAS` öffnet ohne Fehler; **trag dort jeden neuen Bildschirm ein** |
| `tests/*.spec.ts` | RF-Scanner, Kamera-/Handscanner, ohne Netz, Barrierefreiheit, Chatbot, Ablauf-Designer und Geräte |
| `scripts/start-server.mjs` | Testserver auf Port 8091 mit simulierter KI |
| `playwright.capturas.config.ts` | Testet nichts: erstellt die Screenshots der Handbücher (`capturas/`) |

## Tests

In der CI laufen sie im Job `e2e` von `.github/workflows/ci.yml`; schlägt etwas fehl, bleibt der HTML-Bericht 7 Tage als Artefakt liegen. Lokal: `pnpm --filter @almacen/e2e exec playwright show-report`. Die Screenshots veröffentlicht `.github/workflows/capturas.yml` im Branch `capturas`.

## Weiterlesen

- [Details: simulierter Scanner, Fake-Kamera, ohne Netz, einen Bildschirm hinzufügen und Screenshots von Hand](../../docs/de/manuales/tecnico/pruebas-de-pantallas.md).
- [Screenshots von Assistent und Ablauf-Designer](capturas/README.de.md).
- [Technisches Handbuch 14. Tests](../../docs/de/manuales/tecnico/estandar.md#14-tests) und [18. Screenshots](../../docs/de/manuales/tecnico/estandar.md#18-screenshots-für-die-handbücher).
