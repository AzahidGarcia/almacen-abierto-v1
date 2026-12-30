<!-- fuente: docs/manual-operacion.md bee095bba8f4 -->
# Betriebshandbuch (Lagerhalle und Schichtleitung)

[Español](../manual-operacion.md) · [English](../en/manual-operacion.md) · [简体中文](../zh-CN/manual-operacion.md) · [日本語](../ja/manual-operacion.md) · [Português](../pt-BR/manual-operacion.md) · **Deutsch**

Dieses Handbuch ist für alle, die annehmen, einlagern, kommissionieren, packen, zählen und versenden.
Die App funktioniert gleich auf einem RF-Handscanner mit Android, einem Handy, einem Tablet oder
einem Computer. Sie öffnet sich im Browser und lässt sich als App installieren
(Browsermenü → „Installieren“ oder „Zum Startbildschirm hinzufügen“).

## Bevor du anfängst

- Melde dich mit deinem Benutzer an. Beim ersten Mal musst du das temporäre Passwort ändern.
- Oben (am Computer links) wählst du das Lager.
- Der grüne Punkt zeigt, dass du Netz hast. Wird er rot, kannst du weiter
  erfassen: Was du machst, bleibt auf dem Gerät gespeichert und wird automatisch gesendet, sobald
  das Netz zurück ist. Du siehst es unter „Nicht gesendet“.
- Zum Erfassen scannst du mit dem Handscanner (er tippt selbst und drückt Enter), tippst, oder
  tippst auf 📷, um die Kamera zu nutzen.

## Lagerhalle (RF)

Jede Kachel ist ein Ablauf. Du siehst nur die, die deine Rolle erlaubt. Dein Unternehmen kann
die Reihenfolge der Schritte oder die Texte ändern; was nicht geht, ist eine
Pflichtangabe zu überspringen.

### Annehmen
1. Scanne das Tor und, falls vorhanden, das Lieferavis (ASN).
2. Für jeden Artikel: scannen, Menge erfassen und, wenn verlangt, Charge,
   MHD, Seriennummer oder Temperatur.
3. Zum Schluss tippst du auf **Wareneingang abschließen**. Das System vergleicht mit dem ASN und meldet
   Abweichungen.

Nimmst du mehr an, als im ASN steht (über die Toleranz hinaus), wartet die Position
auf die Freigabe durch die Schichtleitung. Verlangt der Artikel eine
Temperatur und du erfasst keine, lässt das System die Annahme nicht zu.

### Einlagern
Wähle eine Aufgabe: Sie sagt, was auf welchen Lagerplatz kommt. Scanne den Ziellagerplatz.
Ist der vorgeschlagene Lagerplatz voll, kannst du die Ware auf einem anderen abstellen, musst aber
einen Grund angeben, und er wird gespeichert.

### Kommissionieren
Wähle die nächste Aufgabe oder übernimm sie (sie kommen in Laufwegreihenfolge). Scanne den
Lagerplatz, den Artikel und, falls nötig, die Charge; bestätige die Menge.
Scannst du einen anderen Lagerplatz, lässt dich das System nicht weitermachen. Ist nicht
da, was die Aufgabe sagt, tippst du auf **Fehlmenge melden** und gibst an, wie viele du gefunden hast: Es
wird genommen, was da ist, das Nichtgefundene wird freigegeben, auf einem anderen Lagerplatz gesucht und
eine Zählung dieses Lagerplatzes angelegt.

### Zählen
Zählungen sind blind: Du siehst nicht, wie viel laut System da sein soll. Scanne jeden Artikel und
erfasse, was da ist; tippe auf **Zählung beenden**. Ist die Abweichung groß, wirst du
um eine Nachzählung gebeten.

### Umlagern
Quelle, Artikel, Charge, Menge und Ziel. Hast du dich bei der Menge vertan,
ist das kein Problem: Deine Schichtleitung oder du (innerhalb des Korrekturfensters) nutzt
**Befehle → movement.correct** mit der Bewegungsnummer und der richtigen
Menge; das zählt als Erfassungsfehler, nicht als Fehlmenge.

### Nachschub holen
Bring aus der Reserve auf den Kommissionierplatz, was die Aufgabe sagt.

### Packen (Bildschirm Packen)
Wähle einen kommissionierten Auftrag, öffne einen Karton, scanne Artikel und Mengen, schließe den
Karton und drucke das Etikett (registrierter Zebra-Drucker oder ZPL herunterladen).

### Paletten und Kartons (LPN)
Jede Palette, jeder Karton und jede Kiste mit Etikett ist eine **LPN** (Ladeeinheit). Eine Palette kann
Kartons mit eigenem Etikett enthalten.
- **Palette aufbauen**: Scanne den Lagerplatz, das Etikett (oder lass es leer für eine
  neue), den Artikel oder seinen Karton und die Menge. Scannst du den Karton, wird die
  Menge in Kartons gezählt. Das System prüft, dass du Kartons pro Lage ×
  Lagen (TI×HI), Höhe und Gewicht nicht überschreitest.
- **Karton auf Palette**: Scanne die Palette und dann jeden Karton, den du draufstellst. Du kannst
  keine Palette in einen Karton stecken, keinen Karton eines anderen Mandanten verwenden und nichts
  auf eine abgeschlossene Palette stellen.
- **Ganze Palette umlagern**: Ein Scan bewegt die Palette mit allem, was darauf ist.
  Ist etwas für einen Auftrag reserviert, sagt es dir, für welchen, und bewegt sie nicht.
- **Palette abschließen**: wenn sie fertig gestretcht ist. Erfasse Höhe und Gewicht, falls
  du sie gemessen hast; wird ein Grenzwert überschritten (des Lagers, des Palettentyps oder des
  Kunden), sagt es dir, welcher und von wem er stammt.
- **Palette auflösen**: Die Kartons sind wieder lose, die Ware bleibt auf dem
  Lagerplatz, und das Etikett wird nicht mehr verwendet.
Der Bildschirm **Ladeeinheiten** zeigt den Baum einer LPN, ihre Historie und den
Palettenrechner. Beim Aufbau von Versandpaletten unter **Packen** setzt das System
jeden Karton in seine Lage und warnt, wenn ein schwerer Karton auf einem leichten oder
zerbrechlichen steht oder wenn unten etwas liegt, das nicht stapelbar ist.

## Schichtleitung (Desktop)

- **Aufträge**: Bestand zuweisen, Wellen planen (pro Auftrag, im Batch oder pro Zone)
  und freigeben, damit die Kommissionieraufgaben entstehen. Kommissioniertes versenden.
- **Aufgaben**: was offen ist und wer es hat; du kannst stornieren.
- **Freigaben**: Was löschen, archivieren oder viel Bestand bewegen kann,
  braucht die Freigabe einer anderen Person. Niemand gibt seine eigenen Vorgänge frei.
- **Tore**: Zeitfenster pro Tor planen; das System lässt keine zwei Lkw zur
  selben Zeit am selben Tor zu.
- **Kennzahlen**: Pünktlichkeit, Erfüllungsquote, fehlerfreie Positionen, Bestandsgenauigkeit,
  Zeit vom Tor bis zum Lagerplatz, Produktivität, Vorschläge zur
  Umplatzierung (was am häufigsten kommissioniert wird, näher heran), Bedarfsprognose und
  ungewöhnliche Bestandskorrekturen.

## Häufige Fehler und was zu tun ist

| Das ist passiert | Das tust du |
| --- | --- |
| Ich habe eine falsche Menge erfasst | movement.correct (wird zurückgebucht und die richtige Menge erfasst) |
| Ich habe es auf einem anderen Lagerplatz abgestellt | Umlagern, oder mit Grund einlagern |
| Ich finde das Produkt beim Kommissionieren nicht | Fehlmenge melden: wird neu zugewiesen, und eine Zählung wird angefordert |
| Ich hatte kein Netz mehr | Mach weiter; prüfe „Nicht gesendet“, wenn das Netz zurück ist |
| Etwas „wartet auf Freigabe“ | Bitte deine Schichtleitung, es unter Freigaben zu prüfen |
