<!-- fuente: docs/adr/0004-seguridad-como-eje.md 5216f68fecd1 -->
# ADR 0004: Sicherheit als Grundprinzip, nicht als Phase

[Español](../../adr/0004-seguridad-como-eje.md) · [English](../../en/adr/0004-seguridad-como-eje.md) · [简体中文](../../zh-CN/adr/0004-seguridad-como-eje.md) · [日本語](../../ja/adr/0004-seguridad-como-eje.md) · [Português](../../pt-BR/adr/0004-seguridad-como-eje.md) · **Deutsch**

Datum: 2026-12-19 · Status: angenommen

## Entscheidung
- Die Datenbank verhindert das Löschen, selbst mit den Zugangsdaten der App.
- Destruktive oder Massenaktionen: Freigabe durch zwei Personen.
- Audit-Log als versiegelte, überprüfbare Kette.
- CI mit Abhängigkeitsprüfung, Secret-Scan und statischer Analyse; ein hoher oder kritischer Befund blockiert.

Details in [docs/seguridad.md](../seguridad.md).
