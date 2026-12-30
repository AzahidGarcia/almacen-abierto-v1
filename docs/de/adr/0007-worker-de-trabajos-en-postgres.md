<!-- fuente: docs/adr/0007-worker-de-trabajos-en-postgres.md cdb2f2dc1f0c -->
# ADR 0007: Job-Queue und Outbox in Postgres, mit dem Worker im selben Prozess

[Español](../../adr/0007-worker-de-trabajos-en-postgres.md) · [English](../../en/adr/0007-worker-de-trabajos-en-postgres.md) · [简体中文](../../zh-CN/adr/0007-worker-de-trabajos-en-postgres.md) · [日本語](../../ja/adr/0007-worker-de-trabajos-en-postgres.md) · [Português](../../pt-BR/adr/0007-worker-de-trabajos-en-postgres.md) · **Deutsch**

Datum: 2026-12-19 · Status: angenommen

## Kontext
Manche Arbeit darf nicht innerhalb der Anfrage passieren: Webhooks mit
Wiederholungen zustellen, Migrationspakete mit Zehntausenden Zeilen prüfen und übernehmen,
Integrationsnachrichten erneut verarbeiten, das Audit-Log versiegeln, Lagerbelegungs-Snapshots
für die 3PL-Abrechnung erstellen und den EDI-Ordner lesen. Und ein Ereignis („Auftrag
versendet“) darf nie für etwas rausgehen, das nicht gespeichert wurde, und nie verloren gehen, wenn es
gespeichert wurde.

Betrachtete Optionen: Redis mit einer Queue-Bibliothek, ein Broker (RabbitMQ,
Kafka) oder Tabellen im selben Postgres.

## Entscheidung
- **Outbox**: `ctx.emit` schreibt innerhalb der
  Transaktion des Befehls in `wms.outbox_event`. Das Ereignis existiert genau dann, wenn die Änderung existiert.
- **Queue**: `wms.job` mit Status, Versuchen, `run_at` und letztem Fehler. Jobs werden mit
  `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1)` geholt; mehrere
  Worker kommen sich nicht in die Quere. Wiederholung mit wachsender Wartezeit (bis zu 1 Stunde) und Status
  `failed`, wenn die Versuche aufgebraucht sind.
- **Worker im selben Prozess** (`worker.ts`), der Einfachheit halber; mit
  `WORKER_ONLY=true` wird er abgetrennt, mit `WORKER=false` in einem Prozess abgeschaltet.
- Periodische Aufgaben mit `registerPeriodic` und Abonnenten mit `onEvents`.

## Konsequenzen
- Ein einziger Infrastrukturbaustein, den man sichern, überwachen und absichern muss.
- Aus einem Befehl etwas einzureihen ist ein `INSERT` mit `ctx.tx`: Wird der Befehl
  zurückgerollt, existiert der Job nicht.
- Die Zustellung ist „mindestens einmal“: Empfänger müssen
  `X-Almacen-Event-Id` nutzen, um Wiederholungen zu ignorieren (in den Integrationen dokumentiert).
- Die Leistung reicht für die gemessenen Mengen (siehe `pnpm bench`); falls
  eines Tages Tausende Ereignisse pro Sekunde nötig sind, erlaubt die Outbox schon,
  einen Broker anzubinden, ohne die Befehle zu ändern.
