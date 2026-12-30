<!-- fuente: docs/migracion.md 8905f3850217 -->
# Migrationsleitfaden

[Español](../migracion.md) · [English](../en/migracion.md) · [简体中文](../zh-CN/migracion.md) · [日本語](../ja/migracion.md) · [Português](../pt-BR/migracion.md) · **Deutsch**

## Ladereihenfolge

Der Bildschirm Migration (oder `view.import_plan`) zeigt Reihenfolge und Spalten:
Lager → Mandanten → Lieferanten/Kunden/Spediteure → Artikelklassen
→ Zonen → Lagerplätze → Artikel → Nachschubregeln → Anfangsbestand
→ ASN → Aufträge. Wer in einer anderen Reihenfolge lädt, bekommt eine klare Fehlermeldung
(zum Beispiel „Lagerplatz existiert nicht“).

## Vorlagen

Lade für jeden Schritt die Excel- oder CSV-Vorlage herunter. Sie entstehen aus demselben Schema,
das die Befehle prüft, und können deshalb nicht veralten. Regeln:

- Spalten, die im Formular mit `*` markiert sind, sind Pflicht.
- Einfache Listen (zum Beispiel mehrere Barcodes) werden mit `|` getrennt.
- Objekte schreibst du als `shipTo.city`, `shipTo.name` …
- Aufträge und ASN: eine Zeile pro Position (`lines.sku`, `lines.qty`); Zeilen mit
  demselben Kopf werden zu einem einzigen Auftrag zusammengefasst.
- Datumsangaben `AAAA-MM-DD` (Excel-Datumswerte werden automatisch umgewandelt).
- Höchstens 20 000 Zeilen pro Datei.

## Prüfen, übernehmen und zurücksetzen

1. Lade die Datei hoch: Sie wird eingelesen, und du siehst eine Vorschau. Unbekannte
   Spalten werden abgelehnt (so geht ein Fehler im Spaltenkopf nicht unter).
2. **Paket anlegen und prüfen**: Jede Zeile läuft als Probelauf; nichts wird gespeichert. Du siehst,
   welche Zeilen fehlschlagen und warum, mit ihrer Nummer.
3. **Übernehmen**: führt jede Zeile als ihren normalen Befehl aus, mit ihrem
   Idempotenzschlüssel (ein erneuter Versuch dupliziert nichts). Den Anfangsbestand gibt eine andere
   Person frei.
4. **Zurücksetzen** (mit Freigabe): Der Bestand wird mit Gegenbewegungen zurückgebucht,
   Artikel und Lagerplätze werden archiviert, Aufträge und ASN storniert.
   Nichts wird gelöscht, und alles bleibt im Audit-Log.

Per API: `POST /api/import/parse` `{ command, fileName, contentBase64 }` →
`import.create` → `import.apply` → `import.revert`.
