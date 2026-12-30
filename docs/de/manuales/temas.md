<!-- fuente: docs/manuales/temas.md 24a1f8d55cc5 -->
# Das Erscheinungsbild ändern, ohne etwas kaputt zu machen (Themen und Themenpakete)

[Español](../../manuales/temas.md) · [English](../../en/manuales/temas.md) · [简体中文](../../zh-CN/manuales/temas.md) · [日本語](../../ja/manuales/temas.md) · [Português](../../pt-BR/manuales/temas.md) · **Deutsch**

Für alle, die nicht programmieren (Abschnitt 2), und für alle, die
programmieren oder die Änderung bei einer KI in Auftrag geben (Abschnitte 3
bis 7). Wenn du nur die kurze Antwort willst, lies Abschnitt 1. Auf den Seiten
der App heißt ein Thema „Design“.

## 1. Wirkt sich ein anderes Erscheinungsbild auf das System aus?

Das hängt davon ab, **wie** es geändert wird:

| Wie es geändert wird | Wirkt es sich auf Abläufe, Barrierefreiheit oder Tests aus? | Warum |
|---|---|---|
| Anpassen → Erscheinungsbild (Farben, Schrift, Logo, Rundung, Dichte) | Nein | Ändert nur CSS-Variablen. Der Server lehnt Farben ab, die nicht lesbar sind (`ui.theme`, Kontrast 4.5:1). |
| Ein **Themenpaket** (.json), von einer Designerin, einem Designer oder einer KI erstellt und auf derselben Seite geladen | Nein, wenn es die Prüfung besteht | Das Paket kann nur Variablen und begrenztes CSS ändern. Der Validator (`lib/themePackage.ts`, derselbe in Server, App und `pnpm tema:validar`) lehnt ab, was Kontrast, Fokus, Größen am Handscanner oder Hinweise kaputt macht. |
| Jemand aus der Entwicklung oder eine KI **bearbeitet den Code** der App (Komponenten, `styles.css`) | Kann sich auswirken | Kann Beschriftungen oder Rollen entfernen, Buttons verkleinern, Hinweise verstecken oder Farben ohne Kontrast setzen. Das Sicherheitsnetz sind die Tests (Abschnitt 7); ein Themenpaket ist vorzuziehen. |

Die goldene Regel: **Ein Thema ändert, wie die App aussieht, nie, was sie
tut.** Die Abläufe (was jede Seite abfragt, welcher Befehl läuft, was geprüft
wird) leben im Server und in der Logik des Handscanners; ein Thema fasst sie
nicht an.

Belege (Welle 6):

- **Was an Styles gekoppelt war und korrigiert wurde.** Die Tests suchten
  CSS-Klassen (`.tiles .tile`, `.prompt`, `.rf-head h1`, `.rf .actions`): Ein
  Redesign, das Klassen umbenannte, ließ sie scheitern, ohne dass wirklich
  etwas kaputt war. Jetzt suchen sie Rollen und Namen: Das Menü der Halle ist
  eine Gruppe „Flujos de piso“, der aktuelle Schritt am Handscanner ist eine
  Überschrift, und die Buttons des Schritts sind die Gruppe „Acciones del
  paso“ (`apps/e2e/tests/helpers.ts`). Dasselbe gilt für den
  Screenshot-Rundgang.
- **Feste Farben, die entfernt wurden.** Ladeeinheiten nutzte eine Variable,
  die es nicht gab (`--line`, fiel auf ein festes Grau zurück), und von Hand
  geschriebenes Grün und Rot; die Zeichnung der Palette, die
  Dokumentvorschau unter Beladungen, die gewählte Zeile unter Befehle sowie
  die Hinweise und Statusetiketten in `styles.css` hatten lose Farben. Jetzt
  kommt alles aus Variablen (`styles.css`, Block `:root`).
- **Beweis, dass ein radikales Thema nichts kaputt macht.**
  `accesibilidad.spec.ts` › „tema radical“ lädt `docs/temas/radical.json`
  (dunkel, Schreibmaschinenschrift, eckige Ecken, gepunktete Rahmen und
  eigenes CSS) und lässt axe auf den 14 Administrationsseiten, dem Menü der
  Halle und dem vollständigen Ablauf Umlagern laufen, dazu die Messung von
  44 × 44 px am Handscanner. Das klappt, weil die Tests weder von Klassen noch
  von Farben abhängen.
- **Validator mit Tests.** `apps/server/test/temas.test.ts` (8 Tests) und
  `apps/web/src/lib/themes.test.ts`: Die 11 fertigen Themen und die Beispiele
  bestehen; was Warnungen versteckt, den Fokus entfernt, den Handscanner
  verkleinert oder Dateien von anderen Seiten lädt, wird mit dem Grund auf
  Spanisch abgelehnt.

Was sich mit einem anderen Thema **schon** ändert: Die Screenshots der
Handbücher wurden mit den Themen der jeweiligen Branche aufgenommen und sehen
deshalb anders aus als dein Bildschirm. Und wenn jemand aus der Entwicklung in
der eigenen Kopie Komponenten ändert, kann jedes Update des Projekts beim
Zusammenführen des Codes Konflikte bringen: Bei einem Themenpaket gibt es
nichts zusammenzuführen.

## 2. Für alle, die nicht programmieren

### Farben und Logo ändern

1. Melde dich als Administrator an und öffne **Anpassen** (Menü Administration).
2. Wähle unter **Anwenden auf** die ganze Organisation oder nur das aktuelle Lager.
3. Wähle unter **Fertige Designs** eins als Ausgangspunkt (Grafito, Bosque,
   Océano, Arena, Noche und die der Branchen).
4. Stell **Farben** und **Schrift und Form** ein und lade dein **Logo** hoch
   (PNG, JPEG oder WebP, unter 150 KB). Alles ist sofort sichtbar, nur auf
   deinem Bildschirm.
5. Ist eine Farbe nicht lesbar, erscheint in Rot „Kontrast … nötig sind
   mindestens 4.5:1“, und der Button **Erscheinungsbild speichern** wird
   deaktiviert. Ändere diese Farbe.
6. **Erscheinungsbild speichern**: Ab diesem Moment sieht es das ganze Team.
   **Änderungen rückgängig** kehrt zum gespeicherten Stand zurück.

### Ein Themenpaket nutzen, das dir jemand geschickt hat

1. Scroll unter **Anpassen** nach unten zu **Design-Paket (Datei)**.
2. Wähle unter **Paketdatei (.json)** die Datei.
3. Das System prüft sie sofort:
   - „hat die Prüfung der Barrierefreiheit bestanden“: lässt sich nutzen;
   - „Dieses Paket lässt sich nicht nutzen“ und eine Liste: Jeder Punkt sagt,
     was zu beheben ist (schick sie der Person, die es gemacht hat);
   - „Prüfe auch“: Hinweise, die die Nutzung nicht verhindern.
4. **Nur auf diesem Gerät testen**: Nur du siehst es, sonst niemand. Oben auf
   jeder Seite erscheint „Du siehst das Test-Design …“ mit dem Button
   **Test-Design entfernen**.
5. Wenn es dir gefällt: **Paket für alle speichern**. Zum Zurücksetzen:
   **Paket für alle entfernen**.
6. **Aktuelles Design als Paket herunterladen** gibt dir eine Datei mit deinen
   Farben, die du einer Designerin, einem Designer oder einer KI als
   Ausgangspunkt geben kannst.

Hat jemand **hohen Kontrast** eingeschaltet (Mein Profil → Barrierefreiheit),
sieht diese Person hohen Kontrast, auch wenn es ein Paket gibt: Das Bedürfnis
einer Person geht der Marke vor.

```mermaid
flowchart TD
  A[.json-Datei von Design oder KI] --> B[Anpassen → Design-Paket]
  B --> C{Prüfung bestanden?}
  C -- Nein --> D[Liste dessen, was zu beheben ist] --> A
  C -- Ja --> E[Nur auf diesem Gerät testen]
  E --> F{Gefällt es dir?}
  F -- Nein --> G[Test-Design entfernen]
  F -- Ja --> H[Paket für alle speichern]
  H --> I[Jede Seite bekommt es mit view.theme]
  I --> J{Nutzt die Person hohen Kontrast?}
  J -- Ja --> K[Sieht hohen Kontrast]
  J -- Nein --> L[Sieht das Paket]
```

## 3. Die Ebenen des Erscheinungsbilds (für alle, die programmieren)

Von unten nach oben; jede Ebene hat Vorrang vor der vorherigen:

1. **Tokens** (`apps/web/src/styles.css`, Block `:root`): alle Variablen für
   Farbe, Typografie, Abstände, Radien, Schatten und Mindestgrößen. Die Regeln
   darunter nutzen nur `var(--...)`.
2. **Thema** (Einstellung `ui.theme`, Editor für das Erscheinungsbild,
   `lib/theme.ts`): sechs Grundfarben, Schrift, Rundung, Dichte, Größe und
   Logo. Daraus werden die abgeleiteten Farben berechnet (`--muted` mit
   garantiertem 4.5:1, `--border`, `--soft`, `--on-primary` ...).
3. **Themenpaket** (Einstellung `ui.theme_package` oder eines zum Testen auf
   dem Gerät, `localStorage["tema-prueba"]`): freie Variablen und begrenztes
   CSS.
4. **Einstellungen der Person** (Mein Profil → Barrierefreiheit): Hoher
   Kontrast ersetzt Farben und schaltet das Paket ab; ihre Schriftgröße
   (`--user-scale`) vervielfacht alles.

```mermaid
flowchart LR
  T[styles.css :root<br/>Tokens] --> U[ui.theme<br/>Farben und Schrift]
  U --> P[ui.theme_package<br/>Variablen und CSS]
  P --> R[Einstellungen der Person<br/>hoher Kontrast, Schrift]
  R --> V[Was man sieht]
```

Ohne neu zu kompilieren: Thema und Paket werden als Einstellungen der
Organisation oder des Lagers gespeichert (mit `setting.set`, auditiert), und
die App liest sie beim Öffnen (`view.theme`). Die App muss weder gebaut noch
ausgerollt werden.

## 4. Das Themenpaket

Eine JSON-Datei. Fertige Beispiele in [docs/temas/](../../temas/):
`plantilla.json` (alle Felder mit den Werten ab Werk) und `radical.json` (das
aus dem Test).

| Feld | Pflicht | Was es ist |
|---|---|---|
| `formato` | ja | Immer `1` |
| `nombre` | ja | Bis 60 Zeichen |
| `descripcion` | nein | Bis 300 Zeichen |
| `tema` | nein | Dasselbe wie im Editor: `primary`, `accent`, `background`, `surface`, `text`, `nav` (`#rrggbb`), `brandName`, `font` (`sistema`, `humanista`, `geometrica`, `condensada`, `serif`), `radius` (0 bis 24), `density` (`comfortable` oder `compact`), `fontScale` (0.85 bis 1.6) |
| `variables` | nein | Nur die freien (Tabelle unten) |
| `css` | nein | Deko-CSS, bis 20.000 Zeichen, mit den Regeln aus Abschnitt 4 |

### Was frei geändert werden darf

| Variable | Wert | Wofür |
|---|---|---|
| `--font`, `--mono` | Liste von Schriften (`Georgia, serif`) | Allgemeine Schrift und Schrift für Codes |
| `--shadow` | CSS-Schatten oder `none` | Schatten der Karten |
| `--weight-strong` | 400 bis 900 | Stärke der Überschriften |
| `--ok`, `--err`, `--warn`, `--on-danger` | `#rrggbb` | Statusfarben und Text des Gefahren-Buttons |
| `--ok-soft`/`--ok-ink`, `--err-soft`/`--err-ink`, `--warn-soft`/`--warn-ink` | `#rrggbb` | Hintergrund und Text von Hinweisen und Etiketten |
| `--brand-mark-bg` | `#rrggbb` | Hintergrund hinter dem Logo |

Und in `css`: Rahmen, Schatten, Abstände von Karten und Überschriften,
Unterstreichungen, Großschreibung von Etiketten, Hintergründe mit
`var(--...)` ... alles, was Dekoration ist.

### Was nicht geändert werden darf (der Validator lehnt es ab)

- **Mindestgrößen**: `--target-min`, `--target-touch` (44 px), `--rf-target`,
  `--rf-input`, `--check-size`; auch nicht `height`, `width`, `min-*`,
  `max-*`, `padding`, `font-size` oder `line-height` bei Buttons, Feldern,
  Links, Kacheln oder dem Handscanner (`.rf`). Die Schrift änderst du mit
  `tema.fontScale`.
- **Fokus**: `--focus-*`, auch nicht `outline: none` oder `box-shadow: none`
  bei `:focus`.
- **Hinweise, Warnungen und Status**: Sie lassen sich nicht verstecken
  (`display: none`, `visibility: hidden`, `opacity: 0`, `clip` ...):
  `[role=alert]`, `[role=status]`, `aria-live`, `.notice`, `.badge`,
  `.sr-only`, der Link „Zum Inhalt springen“ und der Sitzungshinweis. Etwas
  anderes zu verstecken führt nur zu einem Hinweis.
- **Grund- und abgeleitete Farben per Variable** (`--primary`, `--text`,
  `--muted` ...): gehören in `tema`, wo ihr Kontrast gemessen wird.
- **Grundschrift**: `font-size` bei `html` oder `:root` (macht die Schrift
  jeder Person kaputt).
- **Nichts von außen, kein Code**: `@import`, `url(...)`, `@font-face`,
  `expression(`, `javascript:`, das Zeichen `<`, Escape-Sequenzen mit `\`.
  Das Logo wird unter Erscheinungsbild hochgeladen; eine Schrift, die auf dem
  Gerät nicht installiert ist, wird durch die nächste aus der Liste ersetzt.
- **Kontrast**: Text auf Hintergrund und Karten, Buttons, Menü, Akzent, Links
  und Statusfarben mit 4.5:1 (WCAG 1.4.3). Hat eine CSS-Regel `color` und
  `background` als `#rrggbb`, wird das ebenfalls gemessen. Ein Akzent auf den
  Karten unter 3:1 führt nur zu einem Hinweis (WCAG 1.4.11).

## 5. Validieren, testen und laden

Eine Datei validieren (endet mit Code 1, wenn sie abgelehnt wird):

```bash
pnpm tema:validar docs/temas/radical.json mi-tema.json
# OK    docs/temas/radical.json („Radical (ejemplo de prueba)“)
# FEHLER mi-tema.json („Mi tema“)
#   Fehler: CSS: „.rf button“ ändert die Größe von etwas, das angetippt wird („min-height: 30px“)...
#   Hinweis: CSS: Es gibt von Hand geschriebene Farben...
```

Laden:

- **Seite**: Anpassen → Design-Paket (Abschnitt 2).
- **API** (dasselbe, was die Seite tut): Farben und Schrift mit
  `setting.set` `{ "key": "ui.theme", "scopeKind": "org", "value": { ...tema, "preset": "personalizado" } }`
  und den Rest (ohne `tema`) mit
  `setting.set` `{ "key": "ui.theme_package", "scopeKind": "org", "value": { "formato": 1, "nombre": "...", "variables": {...}, "css": "..." } }`.
  Zum Entfernen `setting.clear` mit demselben Schlüssel. Auch pro Lager
  (`"scopeKind": "warehouse", "scopeCode": "MX1"`).
- Beim Speichern prüft der Server das Paket; beim Ausliefern (`view.theme`)
  misst er es erneut mit dem geltenden Thema des Lagers. Ist es damit nicht
  mehr gut lesbar, liefert er es nicht aus, und die App erscheint nur mit dem
  Thema.

## 6. Eine KI (oder jemanden aus der Entwicklung) damit beauftragen

Vorgeschlagener Prompt (kopieren und das in eckigen Klammern ergänzen):

```text
Erstelle mir ein Themenpaket für almacen-abierto (ein webbasiertes WMS). Es soll
[beschreib den Stil: Markenfarben, seriös/freundlich, hell/dunkel ...] aussehen.

Regeln (werden sie nicht eingehalten, lehnt das System es ab):
- Liefere NUR eine JSON-Datei in dieser Form: docs/temas/plantilla.json
  (formato 1, nombre, descripcion, tema, variables, css). Vollständige Anleitung:
  docs/manuales/temas.md, Abschnitte 4 und 5.
- Grundfarben in "tema" als #rrggbb; Mindestkontrast 4.5:1 für Text auf
  Hintergrund und Karten, für Buttons, Menü, Akzent und Links
  (in dunklen Themen nutzen Links den Akzent).
- In "variables" nur: --font, --mono, --shadow, --weight-strong, --ok, --err,
  --warn, --on-danger, --ok-soft, --ok-ink, --err-soft, --err-ink, --warn-soft,
  --warn-ink, --brand-mark-bg.
- In "css" nur Dekoration und für Farben immer var(--...). Verboten:
  Größen von Buttons, Feldern, Links oder dem Handscanner (.rf) ändern, den
  Fokus entfernen, Hinweise/Warnungen/Status verstecken, font-size bei html, @import, url(),
  @font-face, das Zeichen < und Escapes mit \.
- Ändere weder das HTML noch die Komponenten: nur das Paket.
Sag mir am Ende, was du geändert hast und warum, und erinnere mich daran, es mit
`pnpm tema:validar archivo.json` zu validieren.
```

Wenn du statt eines Pakets **den Code änderst** (Komponenten oder
`styles.css`), verlange zusätzlich:

- nur `var(--...)` verwenden (keine festen Farben und kein `style={{ color: ... }}`);
- Rollen, Beschriftungen und Texte beibehalten (`aria-label`, Überschriften,
  `role="group"` „Flujos de piso“ und „Acciones del paso“, Regionen
  `role="alert"` und `role="status"`), denn davon hängen der Screenreader und
  die Tests ab;
- die geschützten Tokens nicht anfassen (`--target-*`, `--rf-*`,
  `--check-size`, `--focus-*`);
- vor der Abgabe die Tests aus Abschnitt 7 laufen lassen.

## 7. Welche Tests laufen sollten

| Was | Befehl | Wann |
|---|---|---|
| Paket validieren | `pnpm tema:validar archivo.json` | Immer |
| Validator und fertige Themen | `pnpm --filter @almacen/web test` und, mit Postgres, `cd apps/server && pnpm exec vitest run test/temas.test.ts` | Wenn du den Validator oder die Themen änderst |
| Abläufe und axe mit **deinem** Paket | `TEMA_ARCHIVO=../../mi-tema.json pnpm --filter @almacen/e2e e2e accesibilidad --project=desktop-chromium` (der Pfad ist relativ zu `apps/e2e`) | Bevor du es für alle speicherst, wenn du Playwright ausführen kannst |
| Alles (Abläufe, Seiten, Barrierefreiheit) | `pnpm --filter @almacen/e2e e2e` | Wenn du Code der App geändert hast |

Der Test „tema radical“ in der CI macht dasselbe mit
`docs/temas/radical.json`: Er lädt das Paket nur in diesem Browser, lässt axe
auf 14 Seiten und am Handscanner laufen, geht den vollständigen Ablauf
Umlagern durch und misst, ob alles, was man am Handscanner antippt, weiterhin
mindestens 44 × 44 px groß ist.

Code: `apps/web/src/lib/themePackage.ts` (exakte Kopie von
`apps/server/src/core/theme-package.ts`; `temas.test.ts` prüft, dass sie
gleich sind), `apps/web/src/lib/theme.ts` (wendet Thema und Paket an),
`apps/web/src/pages/Appearance.tsx` (Seite), Einstellung `ui.theme_package` in
`apps/server/src/modules/ui.ts`.
