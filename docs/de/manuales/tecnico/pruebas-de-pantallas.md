<!-- fuente: docs/manuales/tecnico/pruebas-de-pantallas.md 188320ad74a4 -->
# Oberflächentests (Playwright): Details

[Español](../../../manuales/tecnico/pruebas-de-pantallas.md) · [English](../../../en/manuales/tecnico/pruebas-de-pantallas.md) · [简体中文](../../../zh-CN/manuales/tecnico/pruebas-de-pantallas.md) · [日本語](../../../ja/manuales/tecnico/pruebas-de-pantallas.md) · [Português](../../../pt-BR/manuales/tecnico/pruebas-de-pantallas.md) · **Deutsch**

> Klingt hier etwas schief? Dann eröffne bitte ein Issue mit deinem
> Korrekturvorschlag.

Details zu [apps/e2e](../../../../apps/e2e/README.de.md). Pfade wie `tests/…`,
`scripts/…` und `capturas/…` sind relativ zum Ordner `apps/e2e/`.

Die Tests öffnen almacen-abierto in echten Browsern und benutzen es so, wie es eine
Person tun würde: Sie installieren, melden sich mit zweitem Faktor an, lagern Bestand am RF-Terminal
um, scannen mit Handscanner und Kamera, verlieren mitten in der Kommissionierung das Netz und
gehen alle Seiten durch. Außerdem erstellt dasselbe Paket die Screenshots
der Handbücher.

## Was getestet wird

| Datei | Was sie macht |
|---|---|
| `tests/seed.setup.ts` | Installiert von Grund auf mit `SETUP_TOKEN`: Organisation `E2E`, Administrator mit MFA (TOTP), Bedienperson, Lager `CDMX` und `ESC` und Anfangsbestand. Speichert die Sitzungen in `.auth/` |
| `tests/app.spec.ts` | Die Bedienperson lagert auf der RF-Seite Bestand um; eine falsche Angabe zeigt den Fehler des Servers und bewegt nichts; der Administrator meldet sich mit zweitem Faktor an und sieht Audit-Log und Anpassungen |
| `tests/escaner.spec.ts` | Simulierter Scanner: Der Handscanner wird akzeptiert, und Tippen von Hand wird abgelehnt, wo Scannen Pflicht ist; die Kamera liest einen Barcode |
| `tests/sin-red.spec.ts` | Das Netz bricht mitten in der Kommissionierung ab, es wird weitergescannt, und wenn es zurückkommt, wird ohne Duplikate synchronisiert; was eine andere Person schon übernommen hat, erscheint als klarer Konflikt |
| `tests/accesibilidad.spec.ts` | WCAG 2.2 AA mit axe (`@axe-core/playwright`): schlägt bei ernsten oder kritischen Verstößen auf der Anmeldeseite, 14 Seiten, dem Handscanner, dem Sitzungshinweis und den beiden Modi mit hohem Kontrast fehl (axe nur in Chromium). Außerdem: 44 px am Handscanner, Schrift auf 200 % ohne horizontales Scrollen, Handscanner nur mit Tastatur und „Angemeldet bleiben“. Siehe `docs/manuales/accesibilidad.md` |
| `tests/pantallas.spec.ts` | Jede Seite aus der Liste `RUTAS` öffnet ohne JavaScript-Fehler, zeigt ihren Titel und läuft nicht in die Breite über; das Menü auf dem Handy; das Erscheinungsbild ändert sich sofort und warnt, wenn eine Farbe nicht lesbar ist; jeder RF-Ablauf öffnet und kehrt zurück; der simulierte Assistent antwortet |

Jeder Test läuft in fünf Kombinationen (`playwright.config.ts`):

| Projekt | Browser | Bildschirm |
|---|---|---|
| `desktop-chromium` | Chromium | Desktop, mit Fake-Kamera |
| `desktop-firefox` | Firefox | Desktop |
| `tablet-webkit` | WebKit (Engine von Safari) | iPad (7. Gen.) |
| `mobile-chromium` | Chromium | Pixel 7, mit Fake-Kamera |
| `mobile-webkit` | WebKit | iPhone 14 |

In der CI laufen sie im Job `e2e` von `.github/workflows/ci.yml`; schlägt etwas
fehl, wird der HTML-Bericht für 7 Tage als Artefakt hochgeladen.

## Auf deinem Rechner ausführen

Du brauchst Node 22, pnpm 10 und ein lokales Postgres 16, in dem der Benutzer von
`TEST_ADMIN_DATABASE_URL` Datenbanken anlegen darf.

```bash
pnpm install
pnpm build                                   # Server und Web kompiliert (die Tests nutzen dist/)
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e               # alle fünf Kombinationen
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # nur Android-Handy
pnpm --filter @almacen/e2e exec playwright show-report                                      # Bericht ansehen
```

`scripts/start-server.mjs` startet den Server für dich: Es **löscht und legt** die Datenbank
`almacen_e2e` **neu an** (mit `TEST_ADMIN_DATABASE_URL`, standardmäßig
`postgres://postgres:postgres@localhost:5432/postgres`), lauscht auf Port
8091, erzeugt pro Lauf ein `SETUP_TOKEN`, hebt die Anfragelimits an (die
Tests melden sich oft von derselben IP an) und nutzt `AI_PROVIDER=simulado`,
damit der Assistent ohne Schlüssel und ohne Netz antwortet. Richte es nie auf eine Datenbank
mit echten Daten.

Die Tests teilen sich die Datenbank und laufen nacheinander (`workers: 1`); jeder Test
legt seine eigenen Daten mit einem Suffix pro Projekt an, damit es keine Kollisionen gibt.

## Simulierter Scanner

- **RF-Handscanner** (Zebra mit DataWedge, Honeywell oder jeder Leser im
  Tastaturmodus): Der Test schreibt den Code mit 5 ms zwischen den Tasten und sendet Enter,
  wie es ein echter Handscanner tut.
- **Eine Person, die tippt**: 120 ms zwischen den Tasten. In einem Lager, in dem der Ablauf
  Scannen verlangt (`ESC`), antwortet die Seite „Hier musst du scannen, nicht
  tippen.“ Die Schwelle steht in `apps/web/src/rf/ScanField.tsx` (ein Handscanner
  braucht weniger als etwa 35 ms pro Taste).

## Fake-Kamera

`scripts/camara-falsa.mjs` erzeugt `.camara/codigo.y4m`: ein Video mit 640×480
und einem Code-128-Barcode mit dem Inhalt `A-01`, gezeichnet mit demselben Encoder wie
die Etiketten des Servers (`apps/server/dist/labels/code128.js`). Chromium bekommt es,
als wäre es die Kamera des Telefons:

```
--use-fake-ui-for-media-stream --use-fake-device-for-media-stream
--use-file-for-fake-video-capture=.camara/codigo.y4m
```

Der Test öffnet „Umlagern“, tippt auf **Kamera** und wartet, bis der Ablauf von selbst zum
nächsten Schritt weitergeht. Er läuft nur in Chromium: Firefox und WebKit akzeptieren kein Video
als simulierte Kamera (dort wird der Test mit einer Begründung übersprungen). Auf einem echten
Telefon nutzt Chrome unter Android `BarcodeDetector` und Safari ZXing.

## Ohne Netz

`tests/sin-red.spec.ts` nutzt `context.setOffline(true)`, um das Netz des
Browsers mitten in der Kommissionierung zu kappen, wie es zwischen Metallregalen oder in Kühlräumen
passiert. Es prüft, dass:

1. Mit Netz das Terminal seine Aufgaben speichert.
2. Wenn die Antwort des Servers verloren geht, der Befehl mit **demselben
   Idempotenzschlüssel** in der Warteschlange bleibt und beim erneuten Senden nicht dupliziert wird (eine einzige
   Kommissionierbewegung).
3. Ohne Netz die gespeicherten Aufgaben weiter sichtbar sind und Bestätigtes
   in der Warteschlange bleibt.
4. Wenn inzwischen eine andere Person dieselbe Aufgabe übernommen hat, der Befehl nach
   Rückkehr des Netzes als klarer Konflikt unter **Nicht gesendet** erscheint und nicht verloren geht.

## Eine Seite zu den Tests hinzufügen

Wenn du eine Route in `apps/web/src/App.tsx` anlegst, ergänze sie in `RUTAS` in
`tests/pantallas.spec.ts` mit einem Ausdruck, der ihren Titel findet:

```ts
['/mi-pantalla', /mi pantalla/i],
```

Damit ist sie in allen fünf Kombinationen getestet.

## Screenshots für die Handbücher

`playwright.capturas.config.ts` testet nichts: Es durchläuft die gesäte App und
speichert Bilder. Größen: `escritorio` (1366×860), `tableta` (iPad Mini) und
`celular` (Pixel 7). Konvention der Handbücher:

```
docs/img/<variante>/<tamaño>/<nombre>.png
  variante: estandar | farmacia | frio | moda | refacciones
```

`estandar` kommt aus der allgemeinen Demo (`pnpm db:seed` und `pnpm simulate`) und jede
Branche aus `pnpm seed:nicho <nombre>`, mit ihrem visuellen Thema. Erstellt werden sie vom Workflow
`.github/workflows/capturas.yml`, der sie im Branch `capturas` ablegt, nie in
`main`. Von Hand:

```bash
createdb almacen_demo
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_demo
export DEMO_SEED_OUTPUT=$PWD/apps/e2e/.demo-passwords.json
pnpm build
pnpm db:seed && pnpm simulate -- --rounds 4 --seed 7
PORT=8092 WEB_DIST=$PWD/apps/web/dist RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js &
pnpm --filter @almacen/e2e exec playwright install chromium webkit
pnpm --filter @almacen/e2e exec playwright test -c playwright.capturas.config.ts
```

Die Screenshots jeder Funktion des Assistenten und des Designers
(`capturas/asistente-disenador.capturas.ts`, nur in `estandar`) brauchen
zwei weitere Server auf derselben Datenbank, einen im Testmodus und einen in Produktion:
Die Konfiguration startet sie selbst auf den Ports 8093 und 8094 (Details und
Liste der Namen in [capturas/README.md](../../../../apps/e2e/capturas/README.de.md)).

`capturas/sesiones.setup.ts` meldet sich mit den vorläufigen Passwörtern der Demo an
(es liest sie aus `DEMO_SEED_OUTPUT`), ersetzt sie durch zufällige und speichert die
Sitzungen. Die Daten sind erfunden; prüf die Bilder, bevor du sie veröffentlichst.

Dateien, die `.gitignore` aus dem Repository heraushält: `.auth/`, `.camara/`,
`.claves/`, `.demo-passwords.json`, `.e2e-secrets.json`, `playwright-report/` und
`test-results/`. Trotzdem enthalten `.demo-passwords.json` und `.claves/` temporäre
Passwörter: lösch sie am Ende oder speichere sie außerhalb des Repository-Ordners
(`DEMO_SEED_OUTPUT=/tmp/...`).
