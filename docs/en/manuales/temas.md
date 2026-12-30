<!-- fuente: docs/manuales/temas.md e05f99157811 -->
# Changing the appearance without breaking anything (themes and theme packages)

[Español](../../manuales/temas.md) · **English** · [简体中文](../../zh-CN/manuales/temas.md) · [日本語](../../ja/manuales/temas.md) · [Português](../../pt-BR/manuales/temas.md) · [Deutsch](../../de/manuales/temas.md)

For non-developers (section 2) and for developers or anyone asking an AI
to make the change (sections 3 to 7). If you only want the short answer, read section 1.

## 1. Does changing the appearance affect the system?

It depends on **how** it's changed:

| How it's changed | Does it affect flows, accessibility or tests? | Why |
|---|---|---|
| Customize → Appearance (colors, font, logo, rounding, density) | No | It only changes CSS variables. The server rejects unreadable colors (`ui.theme`, 4.5:1 contrast). |
| A **theme package** (.json) made by a designer or an AI, loaded on the same screen | No, if it passes the check | The package can only change variables and limited CSS. The validator (`lib/themePackage.ts`, the same one in the server, the app and `pnpm tema:validar`) rejects anything that breaks contrast, focus, scanner sizes or notices. |
| A developer or an AI **edits the app's code** (components, `styles.css`) | It can | They can remove labels or roles, shrink buttons, hide notices or use colors without enough contrast. The safety net is the tests (section 6); a theme package is the better choice. |

The golden rule: **a theme changes how the app looks, never what it does**. The
flows (what each screen asks for, which command runs, what gets validated) live in the
server and in the scanner engine; a theme doesn't touch them.

Evidence (wave 6):

- **What was coupled to styles and got fixed.** The tests looked for
  CSS classes (`.tiles .tile`, `.prompt`, `.rf-head h1`, `.rf .actions`): a
  redesign that renamed classes broke them even though nothing had really failed.
  Now they look for roles and names: the floor menu is a group “Floor flows”,
  the scanner's current step is a heading and the step's buttons are the
  group “Step actions” (`apps/e2e/tests/helpers.ts`). The same goes for the
  screenshot walkthrough.
- **Hard-coded colors that were removed.** Containers used a variable that didn't
  exist (`--line`, which fell back to a fixed gray) plus hand-written green and red; the
  pallet drawing, the document preview in Loads, the selected row in
  Commands and the notices and status labels in `styles.css` had
  stray colors. Now everything comes from variables (`styles.css`, `:root` block).
- **Proof that a radical theme breaks nothing.** `accesibilidad.spec.ts` ›
  “tema radical” loads `docs/temas/radical.json` (dark, typewriter
  font, square corners, dotted borders and custom CSS) and runs axe on the
  14 administration screens, the floor menu and the full Move flow,
  plus the scanner's 44 × 44 px measurement. It passes because the tests don't
  depend on classes or colors.
- **Validator with tests.** `apps/server/test/temas.test.ts` (8 tests) and
  `apps/web/src/lib/themes.test.ts`: the 11 ready-made themes and the examples pass;
  anything that hides alerts, removes focus, shrinks the scanner or loads files from
  other sites is rejected, with the reason in Spanish.

What **does** change with another theme: the manual screenshots were taken with
each industry's theme, so they'll look different from your screen. And if a
developer modifies components in their copy, every project
update can bring conflicts when merging the code: with a theme package there's
nothing to merge.

## 2. For non-developers

### Change colors and logo

1. Sign in as an administrator and open **Customize** (Administration menu).
2. In **Apply to**, choose the whole organization or just the current warehouse.
3. In **Ready-made themes**, pick one as a starting point (Graphite, Forest,
   Ocean, Sand, Night and the industry ones).
4. Adjust **Colors**, **Font and shape** and upload your **Logo** (PNG, JPEG or WebP,
   under 150 KB). Everything shows instantly, only on your screen.
5. If a color isn't readable, a red message appears, “contrast … at least
   4.5:1 is needed”, and the **Save appearance** button is disabled. Change that color.
6. **Save appearance**: from then on the whole team sees it.
   **Undo changes** goes back to what was saved.

### Use a theme package someone sent you

1. In **Customize**, scroll down to **Theme package (file)**.
2. In **Package file (.json)**, choose the file.
3. The system checks it right away:
   - “passed the accessibility check”: it can be used;
   - “This package can't be used” and a list: each item says what to fix
     (send it to whoever made it);
   - “Also check”: warnings that don't prevent using it.
4. **Try on this device only**: only you see it, nobody else. At the top of every
   screen, “You're viewing the trial theme…” appears with the
   **Remove trial theme** button.
5. If you like it, **Save package for everyone**. To go back, **Remove the
   package for everyone**.
6. **Download the current theme as a package** gives you a file with your colors
   to hand to a designer or an AI as a starting point.

If someone has **high contrast** on (My profile → Accessibility), they'll see
high contrast even if there's a package: a person's needs come before
the brand.

```mermaid
flowchart TD
  A[.json file from the designer or the AI] --> B[Customize → Theme package]
  B --> C{Passed the check?}
  C -- No --> D[List of what needs fixing] --> A
  C -- Yes --> E[Try on this device only]
  E --> F{Do you like it?}
  F -- No --> G[Remove trial theme]
  F -- Yes --> H[Save package for everyone]
  H --> I[Each screen gets it with view.theme]
  I --> J{Does the person use high contrast?}
  J -- Yes --> K[Sees high contrast]
  J -- No --> L[Sees the package]
```

## 3. The appearance layers (for developers)

From bottom to top; each layer wins over the previous one:

1. **Tokens** (`apps/web/src/styles.css`, `:root` block): every variable
   for color, typography, spacing, radii, shadows and minimum sizes. The
   rules below only use `var(--...)`.
2. **Theme** (setting `ui.theme`, Appearance editor, `lib/theme.ts`): six
   base colors, font, rounding, density, size and logo. The derived colors are
   calculated from them (`--muted` with guaranteed 4.5:1, `--border`,
   `--soft`, `--on-primary`...).
3. **Theme package** (setting `ui.theme_package`, or a trial one on the
   device, `localStorage["tema-prueba"]`): free variables and limited CSS.
4. **The person's preferences** (My profile → Accessibility): high contrast
   replaces colors and turns off the package; their font size (`--user-scale`)
   multiplies everything.

```mermaid
flowchart LR
  T[styles.css :root<br/>tokens] --> U[ui.theme<br/>colors and font]
  U --> P[ui.theme_package<br/>variables and CSS]
  P --> R[The person's preferences<br/>high contrast, font]
  R --> V[What you see]
```

No recompiling: the theme and the package are saved as organization or
warehouse settings (with `setting.set`, audited) and the app reads them at
sign-in (`view.theme`). There's no need to build or deploy the app.

## 4. The theme package

A JSON file. Ready-made examples in [docs/temas/](../../temas/):
`plantilla.json` (every field with the factory values) and
`radical.json` (the one used in the test).

| Field | Required | What it is |
|---|---|---|
| `formato` | yes | Always `1` |
| `nombre` | yes | Up to 60 characters |
| `descripcion` | no | Up to 300 characters |
| `tema` | no | The same as the editor: `primary`, `accent`, `background`, `surface`, `text`, `nav` (`#rrggbb`), `brandName`, `font` (`sistema`, `humanista`, `geometrica`, `condensada`, `serif`), `radius` (0 to 24), `density` (`comfortable` or `compact`), `fontScale` (0.85 to 1.6) |
| `variables` | no | Only the free ones (table below) |
| `css` | no | Decoration CSS, up to 20,000 characters, following the rules in section 5 |

### What can be changed freely

| Variable | Value | What for |
|---|---|---|
| `--font`, `--mono` | font list (`Georgia, serif`) | General and code typography |
| `--shadow` | CSS shadow or `none` | Card shadow |
| `--weight-strong` | 400 to 900 | Heading weight |
| `--ok`, `--err`, `--warn`, `--on-danger` | `#rrggbb` | Status colors and danger button text |
| `--ok-soft`/`--ok-ink`, `--err-soft`/`--err-ink`, `--warn-soft`/`--warn-ink` | `#rrggbb` | Background and text of notices and labels |
| `--brand-mark-bg` | `#rrggbb` | Background behind the logo |

And in `css`: borders, shadows, card and heading spacing, underlines,
label capitalization, backgrounds with `var(--...)`... anything that's decoration.

### What can't be changed (the validator rejects it)

- **Minimum sizes**: `--target-min`, `--target-touch` (44 px), `--rf-target`,
  `--rf-input`, `--check-size`; nor `height`, `width`, `min-*`, `max-*`,
  `padding`, `font-size` or `line-height` on buttons, fields, links, tiles
  or the scanner (`.rf`). Font size is changed with `tema.fontScale`.
- **Focus**: `--focus-*`, nor `outline: none` or `box-shadow: none` on `:focus`.
- **Notices, alerts and status**: you can't hide (`display: none`,
  `visibility: hidden`, `opacity: 0`, `clip`...) `[role=alert]`,
  `[role=status]`, `aria-live`, `.notice`, `.badge`, `.sr-only`, the
  “Skip to content” link or the session warning. Hiding anything else only warns.
- **Base and derived colors via variables** (`--primary`, `--text`,
  `--muted`...): they go in `tema`, where their contrast is measured.
- **Base font size**: `font-size` on `html` or `:root` (it breaks each
  person's font size).
- **Nothing external and no code**: `@import`, `url(...)`, `@font-face`,
  `expression(`, `javascript:`, the `<` sign, escape sequences with `\`.
  The logo is uploaded in Appearance; a font that isn't installed on the device
  is shown with the next one in the list.
- **Contrast**: text on background and cards, buttons, menu, accent, links and
  status colors at 4.5:1 (WCAG 1.4.3). If a CSS rule has `color` and
  `background` in `#rrggbb`, it's measured too. Accent on cards
  below 3:1 only warns (WCAG 1.4.11).

## 5. Validate, test and load

Validate a file (exits with code 1 if it's rejected):

```bash
pnpm tema:validar docs/temas/radical.json mi-tema.json
# OK    docs/temas/radical.json («Radical (ejemplo de prueba)»)
# FALLA mi-tema.json («Mi tema»)
#   error: CSS: «.rf button» cambia el tamaño de algo que se toca («min-height: 30px»)...
#   aviso: CSS: hay colores escritos a mano...
# (The validator prints in Spanish: FALLA = rejected, aviso = warning. Here the error says
#  “.rf button” changes the size of something people tap, and the warning says there are hard-coded colors.)
```

Load:

- **Screen**: Customize → Theme package (section 2).
- **API** (the same thing the screen does): colors and font with
  `setting.set` `{ "key": "ui.theme", "scopeKind": "org", "value": { ...tema, "preset": "personalizado" } }`
  and the rest (without `tema`) with
  `setting.set` `{ "key": "ui.theme_package", "scopeKind": "org", "value": { "formato": 1, "nombre": "...", "variables": {...}, "css": "..." } }`.
  To remove it, `setting.clear` with the same key. Also per warehouse
  (`"scopeKind": "warehouse", "scopeCode": "MX1"`).
- On save, the server checks the package; when serving it (`view.theme`) it
  measures it again against that warehouse's current theme. If it no longer reads well with
  it, it isn't served and the app shows the theme alone.

## 6. Asking an AI (or a developer)

Suggested prompt (copy it and fill in what's in brackets):

```text
Make me a theme package for almacen-abierto (a web WMS). I want it to look
[describe the style: brand colors, serious/friendly, light/dark...].

Rules (if they're not met, the system rejects it):
- Deliver ONLY a JSON file with this shape: docs/temas/plantilla.json
  (formato 1, nombre, descripcion, tema, variables, css). Full guide:
  docs/manuales/temas.md, sections 4 and 5.
- Base colors in "tema" as #rrggbb; minimum contrast of 4.5:1 for text on
  background and cards, for buttons, the menu, the accent and links
  (in dark themes, links use the accent).
- In "variables" only: --font, --mono, --shadow, --weight-strong, --ok, --err,
  --warn, --on-danger, --ok-soft, --ok-ink, --err-soft, --err-ink, --warn-soft,
  --warn-ink, --brand-mark-bg.
- In "css" only decoration, and always var(--...) for colors. Forbidden:
  changing the size of buttons, fields, links or the scanner (.rf), removing
  focus, hiding notices/alerts/status, font-size on html, @import, url(),
  @font-face, the < sign and escapes with \.
- Don't change the HTML or the components: only the package.
At the end, tell me what you changed and why, and remind me to validate it with
`pnpm tema:validar archivo.json`.
```

If instead of a package you're going to **change the code** (components or
`styles.css`), also ask to:

- use only `var(--...)` (no fixed colors or `style={{ color: ... }}`);
- keep roles, labels and text (`aria-label`, headings, `role="group"`
  “Floor flows” and “Step actions”, `role="alert"` and
  `role="status"` regions), because the screen reader and the tests depend on them;
- not touch the protected tokens (`--target-*`, `--rf-*`, `--check-size`,
  `--focus-*`);
- run the tests in section 7 before delivering.

## 7. Which tests to run

| What | Command | When |
|---|---|---|
| Validate the package | `pnpm tema:validar archivo.json` | Always |
| Validator and ready-made themes | `pnpm --filter @almacen/web test` and, with Postgres, `cd apps/server && pnpm exec vitest run test/temas.test.ts` | If you change the validator or the themes |
| Flows and axe with **your** package | `TEMA_ARCHIVO=../../mi-tema.json pnpm --filter @almacen/e2e e2e accesibilidad --project=desktop-chromium` (the path is from `apps/e2e`) | Before saving it for everyone, if you can run Playwright |
| Everything (flows, screens, accessibility) | `pnpm --filter @almacen/e2e e2e` | If you changed app code |

The CI's “tema radical” test does the same with `docs/temas/radical.json`:
it loads the package only in that browser, runs axe on 14 screens and on the
scanner, goes through the full Move flow and checks that everything you tap on the
scanner still measures at least 44 × 44 px.

Code: `apps/web/src/lib/themePackage.ts` (exact copy of
`apps/server/src/core/theme-package.ts`; `temas.test.ts` checks that they're
identical), `apps/web/src/lib/theme.ts` (applies theme and package),
`apps/web/src/pages/Appearance.tsx` (screen), setting `ui.theme_package` in
`apps/server/src/modules/ui.ts`.
