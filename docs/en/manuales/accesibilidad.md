<!-- fuente: docs/manuales/accesibilidad.md 6471291243f7 -->
# Accessibility manual

[Español](../../manuales/accesibilidad.md) · **English** · [简体中文](../../zh-CN/manuales/accesibilidad.md) · [日本語](../../ja/manuales/accesibilidad.md) · [Português](../../pt-BR/manuales/accesibilidad.md) · [Deutsch](../../de/manuales/accesibilidad.md)

The goal of almacen-abierto is to meet **WCAG 2.2 level AA** on the web and on the
RF scanner. This manual covers which aids exist, how to turn them on, how they're
tested and what still has to be checked on real devices.

Who it's for: floor operations, supervisors and whoever runs the
installation. The technical part (files and tests) is at the end.

## 1. Where each aid is turned on

```mermaid
flowchart LR
  A(["My profile → Accessibility"]) --> B["Contrast, font, animations,<br/>beep, vibration, voice, session warning"]
  B --> C["Takes effect instantly"]
  C --> D{"Network available?"}
  D -->|yes| E(["Saved for the person:<br/>follows them to any device"])
  D -->|no| F["Saved on the device"]
  F --> E
```

Almost everything is in **My profile → Accessibility** (menu *You → My profile*, or the
"Accessibility aids" link at the bottom of the Floor menu). Each change takes effect
instantly and is saved for the person: it follows them to any scanner, phone or
computer they sign in on. With no network, it's saved on the device and
uploaded later.

| Aid | What it's for | Default | How to turn it on |
|---|---|---|---|
| Contrast | Light high contrast (black on white) or dark (white and yellow on black), on top of the organization's themes. Thick borders, underlined links, very visible focus. | Same as the operating system: if the phone or computer asks for more contrast, it turns on by itself | My profile → Accessibility → Contrast |
| Font size | Enlarges all text and buttons up to double, on top of the size the organization set. It also respects the phone's or browser's font size. | 100 % | My profile → Accessibility → Font size |
| Remove animations | No transitions or motion | Same as the operating system | My profile → Accessibility |
| Beep on scan | High and short = good scan. Two low tones = error. You can tell them apart without looking at the screen. | On | My profile → Accessibility → Scanner: sound and vibration (with volume and test buttons) |
| Vibration | A short vibration on a good scan and three on a failed one | On | Same place. Safari on iPhone doesn't let web pages vibrate: there it only beeps |
| Voice: read the instruction | Each scanner step is read aloud ("Scan location A 01 02") | Off | My profile → Accessibility → Scanner: voice. With adjustable speed and a "Test voice" button |
| Voice: confirm by speaking | Say the location's check digit, the last 4 of the item, the quantity or "ready" instead of scanning | Off. Only shows up if the browser can listen | Same place |
| Session warning | Warns before the session ends and lets you stay signed in with a button | Whatever the organization set (5 minutes) | My profile → Accessibility → Session time |

Whoever administers sets, for the whole organization, in **Settings**:

| Setting | What it does | Default value |
|---|---|---|
| `security.session_hours` | Hours a session lasts from sign-in or from when it's extended (1 to 24) | 12 (or the `SESSION_HOURS` variable) |
| `security.session_warning_minutes` | Minutes before expiry when the warning appears (1 to 120). Each person can ask for a different value | 5 |

A session never lasts more than 7 days from sign-in, even if it's extended
many times. Extending is recorded in the audit log (`auth.session_extend`).

## 2. RF scanner

- **One thing at a time.** Each step asks for a single piece of data. The input field
  gets focus by itself, so the scanner (which works as a keyboard) types there
  without touching the screen.
- **Large buttons.** Everything you tap on the scanner measures at least
  44 × 44 px (WCAG asks for 24; 44 is our target for gloves). An
  automated test measures it.
- **No required gestures.** There's no swiping, pinching or press-and-hold.
  Everything is done with a tap, the keyboard or a switch.
- **The result is announced.** "Done.", notices and errors are read by
  the screen reader as soon as they appear (errors interrupt). The
  field's name includes the instruction: "Enter: Scan location A-01".
- **Progress.** The progress bar tells the screen reader "Step 2 of 4".
- **Connected devices.** At the top of the scanner screen you can see, in text and not just in
  color, which scanner or scale is connected (*Scale: 1.250 kg (stable)*).
  Connecting and disconnecting are announced; the weight isn't (it changes many times per
  second and you wouldn't hear anything else). Whatever a USB or ring scanner reads
  goes into the same field, with the same beep. See
  [Connect a device](equipos/conectar-un-equipo.md).

### Voice picking

```mermaid
flowchart TD
  A(["Scanner step"]) --> B["Read aloud"]
  B --> C{"Confirm by speaking on and<br/>the flow doesn't require a scan?"}
  C -->|no| S["Scan as usual"]
  C -->|yes| D["Listens: check digit, last 4,<br/>quantity, ready or option"]
  D --> E{"Does it match?"}
  E -->|yes| F(["Same command as with a scanner;<br/>the server validates it the same way"])
  E -->|no| G["Error tone and the reason"]
  G --> D
  G -.-> S
  S --> F
  A -.->|Alt+R| B
```

1. My profile → Accessibility → Scanner: voice → check "Read each instruction
   aloud". Try it with "Test voice" and adjust the speed.
2. If the browser can listen, "Confirm by speaking" appears. Check it.
3. On the scanner, each step is read by itself. When it finishes reading, it listens. Say:
   - at a location: its **check digit** (two digits printed on the
     rack label) or the full code;
   - for an item, lot or container: its **last 4 characters** or the
     full code;
   - for a quantity: the number ("twelve" or "one two"), or **"ready"** to
     accept the quantity the task suggests;
   - for a choice (reason, condition): the option's name.
4. If it doesn't match, the error sounds and you're told why. You can speak again
   with "Confirm by voice" or just scan.
5. **Alt+R** (or the "Repeat instruction" button) reads the step again.

Rules that don't change with voice:

- It's just another way to enter **the same data**. The command that reaches the
  server is identical and the server validates it as always.
- Where the warehouse requires scanning (variant with `requireScan`), voice reads the
  instruction but does **not** accept spoken confirmations.
- **Check digit.** Two digits calculated from the location's code
  (function `checkDigits` in `apps/web/src/lib/voice.ts`). They show up in
  **Locations** (column `control_voz`) and come out in the CSV so you can print them on
  rack labels. They aren't secret: they only prevent confirming from memory without
  standing in front of the location.
- **Privacy.** In Chrome, Edge and Android, speech recognition usually
  sends the audio to the browser maker's service. If your policy doesn't
  allow it, leave spoken confirmation off (reading aloud happens
  on the device itself).

| Browser | Read aloud | Confirm by speaking |
|---|---|---|
| Chrome / Edge (desktop and Android, including Android RF terminals) | Yes | Yes |
| Safari (iPhone, iPad, Mac) | Yes | Yes in recent versions; if it's not available, the option doesn't appear |
| Firefox | Yes | No: the option doesn't appear and everything stays scan-based |

## 3. Keyboard, switches and focus

```mermaid
flowchart LR
  A(["New screen"]) --> B["Focus on the title"]
  B --> C["First Tab: skip to content"]
  C --> D["Tab between controls in reading order"]
  D --> E["Enter or Space activate"]
  E --> F(["A switch goes through the same as Tab"])
  D -.->|session warning| G["Alt+X: stay signed in"]
```

Everything can be used without a mouse or touchscreen.

| Key | What it does |
|---|---|
| Tab / Shift+Tab | Next / previous control, in the order the screen is read |
| First Tab on each screen | "Skip to content": jumps over the menu |
| Enter | Confirms the entry (the scanner sends it by itself); activates links and buttons |
| Space | Activates the focused button or checkbox |
| Arrows | Move within focused lists, bars and tables (long tables scroll with the arrows) |
| Esc | Closes the phone menu and returns focus to the menu button |
| Alt+R | Scanner: repeat the instruction (voice and screen reader) |
| Alt+X | Stay signed in when the session warning appears |

More details:

- Focus is always visible: a two-tone ring (dark and accent) that
  stands out on light and dark backgrounds. The fixed top bar doesn't cover the
  focused element.
- When you change screens, focus goes to the new screen's title.
- Table headers are buttons: they sort with Enter or Space and the
  reader says whether the order is ascending or descending.
- With the phone menu closed, its links leave the Tab order.
- **Switches.** Switch access systems (iOS Switch
  Control, Android Switch Access) go through the same
  controls as Tab and activate them like Enter, so they work the same.

## 4. Screen readers

| Reader | Platform | Status |
|---|---|---|
| NVDA | Windows, with Chrome or Firefox | Reviewed in theory (roles, names, live regions per WAI-ARIA and axe). **Still needs testing with a real user.** |
| JAWS | Windows | Same as NVDA. **Still needs testing.** |
| VoiceOver | macOS (Safari) and iPhone/iPad | Reviewed in theory. **Still needs testing on a real device**, especially the session warning and repeated "Done.". |
| TalkBack | Android and Android RF terminals | Reviewed in theory. **Still needs testing on a real RF terminal**, with the scanner typing in the field while TalkBack speaks. |
| Narrator | Windows | Not reviewed. |

What's announced:

- The result of each scanner command ("Done.", "No signal: saved
  and…", server errors). Errors: immediately. Everything else: when the
  reader finishes what it was saying.
- "You scanned X, which isn't what was expected", "You need to scan here, not type".
- The session-ending warning, the last minute and "Session extended
  until…".

## 5. Font, zoom and colors

- All sizing comes from `rem`: it respects the phone's or
  browser's font size and zoom up to 200 % without cutting off text or adding horizontal scroll
  (an automated test runs with double-size font on the scanner and in My profile).
- Secondary (gray) text is calculated so it never drops below 4.5:1 against the background
  in any theme. Before, six of the eleven themes were between 4.2 and 4.4:1.
- The Appearance screen (Customize) already warned when a custom theme was
  unreadable, and the server rejects contrast below 4.5:1.
- Windows in the system's "High contrast" mode: the app uses system colors
  for focus and the progress bar.
- If you have personal high contrast on, the preview in
  Customize → Appearance shows your contrast, not the theme you're
  editing. To review a theme, set Contrast to "Normal".

## 6. How it's tested

```mermaid
flowchart LR
  A(["Every CI run"]) --> B["axe WCAG 2.2 A and AA on screens,<br/>scanner, high contrast and wizard"]
  B --> C["44 px, font at 200 %,<br/>keyboard only, session warning"]
  C --> D{"Serious or critical violation?"}
  D -->|yes and not in EXCEPCIONES| X(["CI red"])
  D -->|no| E(["Green"])
  E -.->|axe sees half| F["Testing with people: section 7"]
```

- **Automated (every CI run):** `apps/e2e/tests/accesibilidad.spec.ts` uses
  `@axe-core/playwright` (Deque's axe engine) with the WCAG 2.0, 2.1 and
  2.2 A and AA rules. It fails on any serious or critical violation in:
  sign-in, Floor, Tasks, Inventory, Receiving, Orders, Waves, Locations,
  Settings, Customize, Audit, Reports, Roles, Commands, My profile, the
  scanner (menu, Move flow and an error), the session warning, both
  high contrast modes, the Devices screen and each step of the "Connect a
  device" wizard (cards, question with help, data with errors, token and scale
  test). It also measures the scanner's 44 px, font at 200 %, full
  scanner use with the keyboard only, and the session warning with
  "Stay signed in".
- **With another theme (wave 6):** the same review is repeated with a
  "radical" theme (`docs/temas/radical.json`: dark, typewriter font,
  square corners, custom CSS) on the 14 screens, the scanner and the full Move
  flow, to show that changing the appearance doesn't break flows or
  accessibility. The tests look for roles, labels and text, not CSS classes.
  Theme packages go through a validator that rejects anything that would break
  these rules: [themes manual](temas.md).
- **First CI run (wave 4):** axe found tabs without `role="tab"`
  in Locations (and the same pattern in Rules → Occupancy). They were fixed in
  the app: each tab says which one is open (`aria-selected`). In the same
  review, the Commands list (which scrolls) now receives focus and each
  command is a button, and the Appearance preview has `role="group"`
  so its name is valid.
- **Exceptions:** if a rule can't be met yet, it goes in that test's
  `EXCEPCIONES` list with its reason; it shows up as an annotation in each
  run's report. Today the list is empty.
- **Server:** `apps/server/test/accesibilidad.test.ts` (per-person
  preferences, validation, audit, session length and extension,
  7-day limit). **Web:** `apps/web/src/lib/voice.test.ts` (how what's
  said is interpreted) and `apps/web/src/lib/devices.test.ts` (reading scales and
  HID scanners). The devices wizard is also walked through with the keyboard in
  `apps/e2e/tests/equipos.spec.ts` (focus goes to each step's title and to the
  first field with an error).
- axe finds about half of accessibility problems. The
  rest needs people: see section 7.

## 7. What still has to be checked in the real world

- A person who uses each screen reader in the table in section 4
  going through receiving, picking and counting.
- A real Android RF terminal (Zebra, Honeywell or similar) with gloves, TalkBack and
  the beep in a noisy warehouse. Confirm the volume is loud enough.
- Voice picking with forklift noise and regional accents; measure
  how many spoken confirmations are understood the first time.
- Print the check digit on rack labels (today it shows up on the
  Locations screen and in its CSV; the ZPL template for location
  labels doesn't include it yet).
- Screen readers with the session warning while the scanner is typing.
- Screens that aren't on axe's list (for example Custom rules,
  Integrations, Migration) were only reviewed by hand; they should be added.

## 8. For developers

| Piece | File |
|---|---|
| Preferences (device and server) | `apps/web/src/lib/a11y.ts` |
| Announcements (`aria-live` regions) | `apps/web/src/lib/announce.ts` |
| Voice: read, listen, check digit | `apps/web/src/lib/voice.ts`, `apps/web/src/rf/VoiceAssist.tsx` |
| Session warning | `apps/web/src/components/SessionTimer.tsx` |
| Preferences screen | `apps/web/src/components/AccessibilityPrefs.tsx` |
| High contrast colors and readable secondary text | `apps/web/src/lib/theme.ts`, `apps/web/src/styles.css` ("Accesibilidad" section) |
| Command and query | `me.set_accessibility`, `view.my_accessibility` in `apps/server/src/modules/accessibility.ts` |
| Session | `GET /api/auth/session`, `POST /api/auth/session/extend` in `apps/server/src/http/app.ts` |
| Preferences column | migration `150_accesibilidad.sql` (`wms.app_user.a11y_prefs`) |

Rules for new screens: every field with `<label>` or `aria-label`; icon-only
buttons with `aria-label`; notices with `Notice` (it's already a live region);
no `px` for font size; test with Tab before you finish; and add the
screen to `PANTALLAS_ADMIN` in the accessibility test.
