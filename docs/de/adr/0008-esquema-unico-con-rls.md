<!-- fuente: docs/adr/0008-esquema-unico-con-rls.md 4c49e1b8f164 -->
# ADR 0008: Ein einziges Schema mit RLS pro Organisation und pro Mandant

[Español](../../adr/0008-esquema-unico-con-rls.md) · [English](../../en/adr/0008-esquema-unico-con-rls.md) · [简体中文](../../zh-CN/adr/0008-esquema-unico-con-rls.md) · [日本語](../../ja/adr/0008-esquema-unico-con-rls.md) · [Português](../../pt-BR/adr/0008-esquema-unico-con-rls.md) · **Deutsch**

Datum: 2026-12-19 · Status: angenommen

## Kontext
Eine Installation kann mehrere Organisationen haben (Demos, Unternehmen einer
Gruppe, ein Anbieter, der mehrere Kunden hostet) und innerhalb einer
Organisation mehrere Mandanten, die sich ein Lager teilen: die Kunden
eines 3PL oder die Mieter eines Einkaufszentrums mit gemeinsamer Rampe.

Betrachtete Optionen:
- Eine Datenbank pro Organisation: starke Isolation, aber vervielfachte Migrationen, Backups und
  Verbindungen.
- Ein Schema pro Organisation: dasselbe in kleinerem Maßstab, plus Abfragen über mehrere
  Schemas hinweg.
- Ein Schema mit `org_id` in jeder Tabelle und Filterung nur im Code: einfach,
  aber ein vergessenes `WHERE` gibt Daten eines anderen Unternehmens preis.

## Entscheidung
- **Ein Schema `wms`**, `org_id` in jeder Tabelle und **Row Level Security** auf
  allen (`007_rls.sql`, Policy `org_isolation`). Der Bus setzt
  `wms.org_id` in jeder Transaktion; die Datenbank liefert nur Zeilen dieser
  Organisation, selbst wenn der Code das Filtern vergisst.
- **Pro Mandant** gibt es RESTRICTIVE-Policies nur für Lesezugriffe (`090_owner_rls.sql`),
  die greifen, wenn der Benutzer auf bestimmte Mandanten beschränkt ist (`wms.owner_ids`).
- Die Befehle filtern in der Datenbank nicht nach Mandant, weil sie den physischen Bestand
  anderer Mandanten sehen müssen, um Kapazität und Vermischung auf einem geteilten Lagerplatz zu prüfen; der
  Geltungsbereich pro Mandant wird im Code geprüft (`core/owner-scope.ts`, aus
  `applyMovement`).
- Jede neue Tabelle übernimmt das Muster von `011_import_column_maps.sql`.

## Konsequenzen
- Mehrschichtige Verteidigung: Code und Datenbank filtern.
- Eine einzige Migration, ein einziges Backup und ein einziger Verbindungspool.
- Untergeordnete Tabellen (Auftragspositionen, Zuweisungen) ohne `owner_id` werden nur
  über ihr übergeordnetes Dokument erreicht, das sehr wohl gefiltert ist; eine künftige Abfrage, die sie
  direkt liest, muss filtern (vermerkt in docs/procesos/escalas.md).
- Auch die Befehle nach Mandant zu trennen, bleibt eine offene Entscheidung
  (docs/DECISIONES.md).
