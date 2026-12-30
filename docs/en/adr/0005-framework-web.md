<!-- fuente: docs/adr/0005-framework-web.md 97d08d6afeda -->
# ADR 0005: Hono on the server and React with Vite as a PWA on the client

[Español](../../adr/0005-framework-web.md) · **English** · [简体中文](../../zh-CN/adr/0005-framework-web.md) · [日本語](../../ja/adr/0005-framework-web.md) · [Português](../../pt-BR/adr/0005-framework-web.md) · [Deutsch](../../de/adr/0005-framework-web.md)

Date: 2026-12-19 · Status: accepted

## Context
The system is used on the floor with Android RF scanners, cheap phones and tablets,
with Wi-Fi that drops between metal racks and in cold rooms, and
on desktop for supervisors. SMBs install it on their own server, sometimes
on a mini PC. Screens almost always call a command and show its
result; the logic lives on the server.

Options considered:
- A server framework with server-rendered pages (Next.js, Remix).
- A native app per platform (Android, iOS, Windows).
- A small API + an installable web app (PWA) that works offline.

## Decision
- **Server: Hono** on `@hono/node-server`. It's small, with no heavy
  dependencies, and simple middleware for security headers, limits and
  sessions. The API is generic (`/api/commands/:nombre`, `/api/queries/:nombre`)
  because commands describe themselves; there's no need for hundreds of routes.
- **Validation: zod 4**, which provides the schema, the messages in Spanish and the JSON
  Schema used to generate forms, OpenAPI, migration templates and
  the AI's catalog.
- **Client: React 19 + Vite 6 + vite-plugin-pwa**, served by the same
  process. It installs as an app on Android, iOS, Windows, macOS and Linux without
  app stores, updates itself and keeps a command queue in IndexedDB.
- **RF screens as data** (`BASE_FLOWS`), drawn by a single engine
  (`RfRunner`), so a company can create variants without coding.

## Consequences
- A single deployment and a single language (TypeScript) end to end.
- The PWA works in any modern browser, including Zebra
  and Honeywell RF scanners running Android (the scanner types like a keyboard).
- There's no server-side rendering: the first load depends on JavaScript. That's
  acceptable for a work tool behind a sign-in; it isn't a public website.
- No access to hardware the browser doesn't expose (direct USB printing,
  Bluetooth readers in non-keyboard mode). Printers are used over the network
  (ZPL to port 9100) and readers in keyboard mode.
