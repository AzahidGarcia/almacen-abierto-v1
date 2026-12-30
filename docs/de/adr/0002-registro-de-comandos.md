<!-- fuente: docs/adr/0002-registro-de-comandos.md 11ff4e21f754 -->
# ADR 0002: Zentrales Befehlsregister mit Schichten

[Español](../../adr/0002-registro-de-comandos.md) · [English](../../en/adr/0002-registro-de-comandos.md) · [简体中文](../../zh-CN/adr/0002-registro-de-comandos.md) · [日本語](../../ja/adr/0002-registro-de-comandos.md) · [Português](../../pt-BR/adr/0002-registro-de-comandos.md) · **Deutsch**

Datum: 2026-12-19 · Status: angenommen

## Kontext
In Enterprise-WMS liegen die Aktionen in einem Befehls-Repository; sie werden
beim Namen aufgerufen und lassen sich ebenenweise überschreiben. Das ermöglicht
Anpassungen ohne Neuschreiben, ist aber auch die Quelle vieler kaputter Abläufe, wenn
eine Anpassung Prüfungen überspringt.

## Entscheidung
- Jeder Schreibvorgang ist ein registrierter Befehl (`modulo.accion`) mit Schema, Berechtigung und Handler.
- UI, API, Import, Konnektoren und KI rufen denselben Bus auf.
- Schichten `core` → `plugin` → `local`: Hooks davor/danach oder Ersetzen des Handlers.
- Die Invarianten (Schema, Berechtigungen, Geltungsbereich, nicht negative Salden, Audit-Log) liegen außerhalb
  des Handlers, und keine Schicht kann sie abschalten.
- Idempotenz per Schlüssel in `command_log`.

## Konsequenzen
Ein einziger Schreibweg: vollständige Nachverfolgbarkeit und eine einzige Sicherheitsoberfläche.
