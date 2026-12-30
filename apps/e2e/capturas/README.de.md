<!-- fuente: apps/e2e/capturas/README.md 70239f41d719 -->
# Screenshots für das README und die Handbücher

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

Diese Tests gehen mit Demodaten durch die App und speichern ein Bild pro Bildschirm. Sie testen keine Funktionen (das machen die `tests/`), schlagen aber fehl, wenn ein Bildschirm einen Fehler zeigt oder leer bleibt, obwohl er Daten zeigen sollte, damit ein Handbuch nie einen leeren Bildschirm zeigt.

Erstellt werden sie vom Workflow `.github/workflows/capturas.yml`, wenn eine Änderung an der App oder an der Demo auf `main` landet (oder von Hand mit „Run workflow“), und sie landen im Branch `capturas` des Repositorys (nie in `main`). Wer das Projekt betreut, kopiert sie mit einem normalen Commit nach `docs/img/`.

## Wie sie benannt werden

```
docs/img/<variante>/<tamaño>/<nombre>.png
```

| Variante | Was es ist | Lager | Design | Befüllt mit |
|---|---|---|---|---|
| `estandar` | Allgemeine Demo, Lebensmittellager mit MHD | ALI | Grafito | `pnpm db:seed` + `pnpm simulate` |
| `farmacia` | Pharma-Distributionszentrum „Botica Alameda“ | FAR | Botica | `pnpm seed:nicho farmacia` |
| `frio` | Kühlhaus „Cumbre Fría“ | CFR | Glaciar | `pnpm seed:nicho frio` |
| `moda` | Mode-E-Commerce „Paso Firme“ | MOD | Pasarela | `pnpm seed:nicho moda` |
| `refacciones` | Autoteilehändler „El Pistón“ | REF | Taller | `pnpm seed:nicho refacciones` |

Die Marken sind erfunden. Jede Branche liegt in einer eigenen Organisation in derselben Datenbank, also sehen ihre Benutzer nur ihr eigenes Lager.

Größen: `escritorio` (1366 x 860), `tableta` (iPad Mini) und `celular` (Pixel 7). Alles mit Chromium.

Namen:

- `login`: Anmeldung. Vor dem Anmelden ist das Lager nicht bekannt, deshalb erscheint sie in allen Varianten mit dem Standarddesign.
- `rf-menu`, `rf-recibir`, `rf-surtir`, `rf-contar`, `rf-mover` und `rf-mover-paso` (eine halb erfasste Umlagerung): Bildschirme des Bediener-Terminals.
- `menu-celular`: das geöffnete Menü, nur auf dem Handy.
- `apariencia`: Anpassen als ganze Seite, nur Desktop und Tablet.
- `tema-bosque`, `tema-oceano`, `tema-arena`, `tema-noche`: Vorschau dieser Designs auf Kennzahlen, nur in der Variante `estandar`, auf Desktop und Tablet.
- Eines pro Bildschirm, benannt nach seiner Route ohne Schrägstrich: `inventario`, `tareas`, `pedidos`, `empaque`, `recepcion`, `control`, `olas`, `andenes`, `cargas`, `patio`, `labor`, `devoluciones`, `trabajo-vas`, `aprobaciones`, `indicadores`, `cobro`, `asistente`, `migracion`, `integraciones`, `ubicaciones`, `reglas`, `reglas-propias`, `contenedores` (mit geöffnetem Baum der Palette `TAR-<almacén>-001`), `reportes`, `roles`, `campos`, `ajustes`, `personalizar`, `disenador`, `auditoria`, `seguridad`, `comandos`, `pendientes`, `perfil`.

Auf Desktop und Tablet gibt es alle. Auf dem Handy nur die für die Lagerhalle: `login`, `menu-celular`, `rf-*`, `inventario`, `tareas`, `pedidos`, `recepcion`, `control`, `cargas`, `patio`, `aprobaciones`, `indicadores` und `contenedores`.

Sicherheitsnormen pro Lagerplatz, nur in der Variante `estandar` (die Demo hat sie eingeschaltet und enthält einen 50-kg-Sack, `ALI-AZUCAR-50K`; siehe `pesado` in `variantes.ts`):

- `normas-seguridad-rechazo`, in allen drei Größen: Der Handscanner lehnt ab, einen Sack auf Ebene 3 (`S-01-03-01`) zu heben, und schlägt einen Lagerplatz weiter unten vor. Er bewegt nichts.
- `reglas-seguridad-ubicacion`, auf Desktop und Tablet: Regeln › Sicherheit pro Lagerplatz › „Passt es hier hinein?“ mit demselben Sack und demselben Lagerplatz.

Assistent und Ablauf-Designer, ein Screenshot pro Funktion, nur in der Variante `estandar` (`asistente-disenador.capturas.ts`; die Liste steht in `recorrido.ts`):

- Assistent (Chatbot), in allen drei Größen: `chatbot-panel`, `chatbot-pregunta`, `chatbot-propuesta` (mit geöffneter exakter Eingabe des Befehls), `chatbot-confirmar` (CONFIRMAR eingetippt), `chatbot-ejecutado`, `chatbot-error-traza`, `chatbot-escenarios-descripcion`, `chatbot-escenarios-matriz` und `chatbot-escenarios-produccion` (der blockierte Plan). Sie entstehen im Lager `REF` der Demo, das Artikel ohne Charge hat, damit sich die vorgeschlagene Umlagerung als Probelauf durchspielen lässt.
- Ablauf-Designer, auf Desktop und Tablet. Tab Handscanner (RF): `disenador-rf-flujos`, `disenador-rf-diagrama`, `disenador-rf-agregar-paso`, `disenador-rf-mover-pasos`, `disenador-rf-revision`, `disenador-rf-borrador`, `disenador-rf-publicar`, `disenador-rf-versiones`, `disenador-rf-regresar`, `disenador-macros` und `disenador-textos`. Tab Systemprozesse: `disenador-procesos-lista`, `disenador-procesos-recepcion`, `disenador-procesos-agregar`, `disenador-procesos-revision` und `disenador-procesos-publicar`.

Was diese Tests veröffentlichen, wird wieder in den alten Zustand versetzt: Der veröffentlichte Ablauf und die Texte werden auf den Werkszustand zurückgesetzt, und jede Größe nutzt einen anderen Ablauf, einen anderen Befehl und einen anderen Prozess, damit sie sich nicht in die Quere kommen, wenn sie gleichzeitig laufen. Die Umlagerung, die der Assistent ausführt, betrifft ein Stück in `REF`, das in keinem anderen Screenshot vorkommt.

### Server für den Assistenten

Der Assistent verhält sich je nach Umgebung anders: In Produktion verlangt das Ausführen, CONFIRMAR einzutippen, und Szenariotests werden abgelehnt; in der Testumgebung laufen sie. Deshalb startet `playwright.capturas.config.ts` neben dem Hauptserver zwei weitere Server auf derselben Datenbank (`DATABASE_URL`), ohne Migrationen und ohne Worker: `APP_ENV=pruebas` auf Port 8093 und `APP_ENV=produccion` auf 8094 (`SERVIDORES_ASISTENTE` in `variantes.ts`). Die gespeicherte Sitzung gilt für alle drei, weil das Cookie von `localhost` nicht vom Port abhängt. Laufen sie bei dir schon, werden sie wiederverwendet; für andere setzt du `CAPTURAS_PRUEBAS_URL` und `CAPTURAS_PRODUCCION_URL`. Die Vorbereitung der Standardvariante schaltet den Assistenten (`ai.enabled`) mit dem simulierten Anbieter ein.

Die Liste steht in `recorrido.ts`: Um einen Bildschirm hinzuzufügen, ergänze dort seine Zeile (mit dem, was erscheinen muss, damit er nicht leer ist, und der Abfrage, die ihn speist). Um eine Variante hinzuzufügen, trag sie in `variantes.ts` ein und befülle sie im Workflow.

## Woher die Daten kommen

Das Befüllen jeder Variante hinterlässt ein Lager mit seinem Tagesbetrieb. Danach ergänzt `pnpm demo:pantallas` dieses Lager, damit jeder Bildschirm etwas Echtes zu zeigen hat, und nutzt dafür nur Befehle des Systems (`apps/server/src/demo/pantallas.ts`): einen halb angenommenen Wareneingang und ein noch ausstehendes ASN, einen offenen Inventurplan, eine Wellenvorlage, einen kommissionierten Auftrag, der auf einen Karton wartet, einen Auftrag mit Etikettierung (VAS) in einer Ladung mit zwei Stopps, den Hof mit zwei Toren, einem Zeitfenster und zwei Anhängern, Leistungsstandards und eine indirekte Zeit, eine RMA, die zur Prüfung angenommen wurde, eine Industriepalette mit zwei gepackten Kartons, einen wegen Wartung gesperrten Lagerplatz, eine große Bestandskorrektur, die auf Freigabe wartet, Tarife und die Abrechnung des Monats, einen Eingangspunkt des ERP, zwei benutzerdefinierte Felder, einen gespeicherten Bericht, Lagerfamilien und -gruppen und zwei eigene Regeln (eine im Test und eine als Entwurf).

## So lässt du sie auf deinem Rechner laufen

Du brauchst Postgres und das Chromium von Playwright (`pnpm --filter @almacen/e2e exec playwright install chromium`).

1. Kompiliere und befülle eine neue Datenbank. Jedes Befüllen legt die temporären Passwörter in einer Datei ab, die nur du lesen kannst (Rechte 600), und gibt sie nicht aus:

   ```sh
   pnpm build
   export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_capturas
   export CAPTURAS_CLAVES=$PWD/apps/e2e/.claves
   createdb -h localhost -U postgres almacen_capturas
   mkdir -p "$CAPTURAS_CLAVES" && chmod 700 "$CAPTURAS_CLAVES"

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/estandar.json" pnpm db:seed
   pnpm simulate -- --rounds 4 --seed 7
   pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/farmacia.json" pnpm seed:nicho farmacia
   pnpm demo:pantallas -- --almacen FAR --admin admin_farmacia --supervisor far_supervisor --operador far_operador
   # genauso für frio (CFR, cfr_*), moda (MOD, mod_*) und refacciones (REF, ref_*)
   ```

2. Starte den Server mit der kompilierten App:

   ```sh
   PORT=8092 WEB_DIST=$PWD/apps/web/dist SETUP_TOKEN=$(openssl rand -hex 16) \
     RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js
   ```

3. Erstelle in einem anderen Terminal die Screenshots (mit derselben `DATABASE_URL` und der kompilierten App: Playwright startet die beiden Assistenten-Server selbst, siehe „Server für den Assistenten“):

   ```sh
   cd apps/e2e
   CAPTURAS_CLAVES=$PWD/.claves npx playwright test -c playwright.capturas.config.ts
   ```

   Um schneller zu sein, kannst du Varianten und Größen auswählen: `CAPTURAS_VARIANTES=estandar,farmacia CAPTURAS_TAMANOS=escritorio`. Befülle nur die Varianten, die du aufnehmen willst. Weitere Optionen: `WEB_URL` (ein anderer Server) und `CAPTURAS_WORKERS` (parallele Browser, standardmäßig 2).

Die temporären Passwörter gelten nur ein einziges Mal: Die Vorbereitung meldet sich damit an, ersetzt sie durch zufällige und speichert die Sitzung in `.auth/`. Um die Vorbereitung erneut laufen zu lassen, befülle wieder eine neue Datenbank. Willst du nur die Screenshots mit den schon gespeicherten Sitzungen wiederholen, hänge `--no-deps` an.

## Was geprüft wird und was bei einem Fehler gemeldet wird

- Die Vorbereitung jeder Variante (`sesiones.setup.ts`, ohne Browser) prüft über die API, ob das Lager sein Design hat und ob jeder Bildschirm, der Daten haben muss, auch welche hat. Fehlt etwas, schlägt sie mit der Liste fehl: `Variante frio (almacén CFR): estas pantallas quedarían vacías o con error: /cargas: view.loads no regresó datos`.
- Jeder Bildschirm ist ein Test (`[farmacia-tableta] › pantalla /patio`). Er schlägt fehl, wenn die API mit einem Fehler geantwortet hat oder beim Öffnen ein JavaScript-Fehler auftrat, wenn nicht erschienen ist, was er zeigen muss (`la pantalla quedó vacía (no apareció "main tbody tr")`), oder wenn das Design des Lagers nicht angewendet wurde. Der Screenshot wird auch bei einem Fehler gespeichert, damit du siehst, was passiert ist.
- Bildschirme, die leer sein dürfen, ohne dass es ein Fehler ist (Formulare oder Listen, die vom Tag abhängen): `cobro`, `asistente`, `migracion`, `personalizar`, `seguridad`, `comandos`, `pendientes`, `perfil`.

Bleibt ein Bildschirm leer, fehlt meist ein Schritt in `apps/server/src/demo/pantallas.ts`, oder das Szenario der Branche hat sich geändert; führe `pnpm demo:pantallas` von Hand gegen deine Datenbank aus und lies seine Meldung, die das Lager und den fehlgeschlagenen Befehl nennt.
