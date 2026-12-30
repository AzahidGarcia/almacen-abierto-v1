<!-- fuente: apps/terminal/README.md b8f420f74dae -->
# Terminalmodus (apps/terminal)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

Dieselben RF-Abläufe wie auf dem Handscanner, per SSH (oder Telnet, standardmäßig aus) für alte Handscanner mit VT100/VT220-Emulator, ohne Browser; nutzt dieselbe Engine und dieselben Befehle wie der Web-Scanner.

## So startest du es

Der WMS-Server muss laufen. Alles wird über Umgebungsvariablen konfiguriert (vollständige Liste in `src/config.ts`); im Repository liegen keine Geheimnisse.

```bash
TERMINAL_API_URL=http://localhost:8080 pnpm --filter @almacen/terminal start   # SSH auf Port 2222
ssh -p 2222 20x16@localhost    # der SSH-Benutzer wählt das Bildschirmprofil; die Person meldet sich mit ihrem WMS-Benutzer an
```

Mit Docker Compose: Profil `terminal` (`docker/terminal/Dockerfile`). Telnet nur mit `TERMINAL_TELNET=true` und in einem isolierten Netz: Es überträgt unverschlüsselt.

## Einstiegsdateien

| Datei | Was sie macht |
|---|---|
| `src/cli.ts` | Startet den Server mit der Konfiguration aus der Umgebung |
| `src/servidor.ts` | Lauscht auf SSH (`servidor-ssh.ts`) und, falls eingeschaltet, auf Telnet (`servidor-telnet.ts`) |
| `src/sesion.ts` | Eine Person am Handscanner: anmelden, Ablauf wählen, jeden Schritt erfassen und den Befehl schicken (Engine `apps/server/src/modules/rf-engine.ts`) |
| `src/pantalla.ts` | Zeichnet den Bildschirm in den Profilen 20x16, 16x8, 40x8 und 80x24 |
| `src/textos.ts`, `src/idiomas/` | Sprache jedes Handscanners (F7) und ihre Kataloge; doppelte Zeichenbreite für Chinesisch und Japanisch in `src/pantalla.ts` |
| `src/teclas.ts` | Tastenbelegung (F1 Hilfe, F3 zurück …), änderbar mit `TERMINAL_TECLAS` |
| `src/registro.ts` | Setzt die laufende Aufgabe fort, wenn der Handscanner das Signal verliert |
| `src/api.ts` | WMS-Client mit Idempotenzschlüssel pro Befehl |

## Tests

```bash
pnpm --filter @almacen/terminal test    # Bildschirme, Tasten, Abläufe, Fortsetzen und Telnet (vitest)
pnpm --filter @almacen/terminal bench   # wie viel es pro Bildschirm gegenüber dem Web-Scanner hinzufügt
```

`test/flujos.test.ts` nutzt ein lokales Postgres mit den Hilfsfunktionen des Servers (`TEST_DATABASE_NAME`); der Benchmark nutzt `BENCH_DATABASE_NAME`.

## Weiterlesen

- [Technisches Handbuch 13.10 Terminalmodus](../../docs/de/manuales/tecnico/estandar.md#1310-terminalmodus-vt100vt220-handscanner-ohne-browser): Design, Sicherheit und Messung.
- [Administrationshandbuch 13.5](../../docs/de/manuales/administracion/estandar.md#135-terminalmodus-handscanner-mit-vt100vt220-emulator-ssh-oder-telnet): die Handscanner konfigurieren.
