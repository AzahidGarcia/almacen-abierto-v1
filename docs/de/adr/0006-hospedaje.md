<!-- fuente: docs/adr/0006-hospedaje.md bf8b0d882859 -->
# ADR 0006: Eigenes Hosting mit Docker Compose, ohne Anbieterbindung

[Español](../../adr/0006-hospedaje.md) · [English](../../en/adr/0006-hospedaje.md) · [简体中文](../../zh-CN/adr/0006-hospedaje.md) · [日本語](../../ja/adr/0006-hospedaje.md) · [Português](../../pt-BR/adr/0006-hospedaje.md) · **Deutsch**

Datum: 2026-12-19 · Status: angenommen

## Kontext
Wer installiert, kann ein Laden mit einem alten Laptop sein, ein Einkaufszentrum
mit einem Server vor Ort oder ein 3PL mit einer Cloud. Das System verwahrt den Bestand
eines Unternehmens: ihn zu verlieren oder an einen Anbieter gebunden zu sein, ist ein Geschäftsrisiko.
Ein WMS hat außerdem laufende Arbeit (Audit-Log versiegeln, Ereignisse veröffentlichen, den
EDI-Ordner lesen) und passt deshalb nicht zu Tarifen, die den Prozess ohne Besucher schlafen legen.

## Entscheidung
- Referenz-Installationsweg: **Docker Compose** mit zwei Diensten
  (`db` Postgres 16 und `app` mit API + Web + Worker) und einem optionalen Profil
  `backup` mit täglichem `pg_dump`. Genau das testet die CI von Grund auf
  (`scripts/probar-instalacion.sh`).
- Das Image läuft als Benutzer ohne Privilegien und hat `HEALTHCHECK` auf
  `/api/health`.
- Es funktioniert gleich auf einem eigenen Server, einer virtuellen Maschine in jeder Cloud
  oder mit einem verwalteten Postgres (mit `DATABASE_URL` und `MIGRATION_DATABASE_URL`).
- Proprietäre Cloud-Dienste (Queues, Objektspeicher,
  Functions) werden nicht genutzt. Postgres ist die einzige Abhängigkeit.
- Das README dokumentiert kostenlose und günstige Optionen mit ihren
  echten Grenzen und dem Abrufdatum; die Entscheidung, wo gehostet wird, liegt bei
  denen, die das System betreiben.

## Konsequenzen
- Das System von einem Hosting zum anderen umzuziehen heißt `pg_dump` und `pg_restore`.
- Wer installiert, ist verantwortlich für HTTPS (Proxy), Backups außerhalb des Servers
  und Updates (siehe docs/OPERACION.md).
- Kostenlose Tarife, die den Prozess schlafen legen oder die Datenbank nach 30 Tagen löschen,
  taugen nicht für den Produktivbetrieb; das README sagt das ausdrücklich.
