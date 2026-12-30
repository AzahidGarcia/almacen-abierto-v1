<!-- fuente: docs/adr/0001-monolito-modular-postgres.md 593b26972b11 -->
# ADR 0001: Modularer Monolith auf Postgres

[Español](../../adr/0001-monolito-modular-postgres.md) · [English](../../en/adr/0001-monolito-modular-postgres.md) · [简体中文](../../zh-CN/adr/0001-monolito-modular-postgres.md) · [日本語](../../ja/adr/0001-monolito-modular-postgres.md) · [Português](../../pt-BR/adr/0001-monolito-modular-postgres.md) · **Deutsch**

Datum: 2026-12-19 · Status: angenommen

## Kontext
Große kommerzielle WMS setzen auf Microservices, um auf Tausende SaaS-Kunden zu skalieren.
almacen-abierto richtet sich an KMU und kleine bis mittlere 3PL, die ihre eigene Instanz installieren.

## Entscheidung
Ein einziges Deployment (API + Worker + Web-App) mit Modulen, die nach Ordnern getrennt sind, und
Postgres als einzigem Pflichtbaustein der Infrastruktur: Daten, Job-Queue und Outbox.

## Konsequenzen
- Installation in einem Container mit einer Datenbank; läuft im kostenlosen Tarif oder auf einem Mini-PC.
- Transaktionen sind lokal: Ein Befehl schreibt Änderung, Bewegung, Audit-Log und Ereignis zusammen.
- Falls eines Tages Skalierung nötig ist, sind die Module schon getrennt, und die Ereignisse gehen schon über die Outbox raus.
