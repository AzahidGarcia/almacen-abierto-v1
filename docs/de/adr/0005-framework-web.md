<!-- fuente: docs/adr/0005-framework-web.md 97d08d6afeda -->
# ADR 0005: Hono auf dem Server und React mit Vite als PWA im Client

[Español](../../adr/0005-framework-web.md) · [English](../../en/adr/0005-framework-web.md) · [简体中文](../../zh-CN/adr/0005-framework-web.md) · [日本語](../../ja/adr/0005-framework-web.md) · [Português](../../pt-BR/adr/0005-framework-web.md) · **Deutsch**

Datum: 2026-12-19 · Status: angenommen

## Kontext
Das System wird in der Lagerhalle mit Android-Handscannern, billigen Handys und Tablets genutzt,
mit WLAN, das zwischen Metallregalen und in Kühlräumen abreißt, und
am Schreibtisch von der Schichtleitung. Installiert wird es von KMU auf ihrem eigenen Server, manchmal
auf einem Mini-PC. Die Bildschirme rufen fast immer einen Befehl auf und zeigen sein
Ergebnis; die Logik liegt auf dem Server.

Betrachtete Optionen:
- Server-Framework mit serverseitig erzeugten Seiten (Next.js, Remix).
- Native App pro Plattform (Android, iOS, Windows).
- Kleine API + installierbare Web-App (PWA), die ohne Netz funktioniert.

## Entscheidung
- **Server: Hono** auf `@hono/node-server`. Klein, ohne schwere
  Abhängigkeiten, mit einfacher Middleware für Sicherheits-Header, Limits und
  Sitzung. Die API ist generisch (`/api/commands/:nombre`, `/api/queries/:nombre`),
  weil sich die Befehle selbst beschreiben; Hunderte von Routen sind nicht nötig.
- **Validierung: zod 4**, liefert das Schema, die Meldungen auf Spanisch und das JSON
  Schema, aus dem Formulare, OpenAPI, Migrationsvorlagen und
  der KI-Katalog erzeugt werden.
- **Client: React 19 + Vite 6 + vite-plugin-pwa**, ausgeliefert vom selben
  Prozess. Lässt sich ohne App-Stores als App auf Android, iOS, Windows, macOS und Linux
  installieren, aktualisiert sich selbst und hält eine Befehlswarteschlange in IndexedDB.
- **RF-Bildschirme als Daten** (`BASE_FLOWS`), gezeichnet von einer einzigen Engine
  (`RfRunner`), damit ein Unternehmen Varianten ohne Programmieren anlegen kann.

## Konsequenzen
- Ein einziges Deployment und eine einzige Sprache (TypeScript) von vorn bis hinten.
- Die PWA läuft in jedem modernen Browser, auch auf den Handscannern von Zebra
  und Honeywell mit Android (der Scanner tippt wie eine Tastatur).
- Kein serverseitiges Rendern: Der erste Aufruf hängt von JavaScript ab. Das ist
  für ein Arbeitswerkzeug mit Anmeldung vertretbar; es ist keine öffentliche Website.
- Kein Zugriff auf Hardware, die der Browser nicht freigibt (direkter Druck per USB,
  Bluetooth-Scanner außerhalb des Tastaturmodus). Drucker werden über das Netz angesprochen
  (ZPL an Port 9100), Scanner im Tastaturmodus.
