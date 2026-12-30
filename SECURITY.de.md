<!-- fuente: SECURITY.md 50efaf0fcedb -->
# Sicherheitsrichtlinie

[Español](SECURITY.md) · [English](SECURITY.en.md) · [简体中文](SECURITY.zh-CN.md) · [日本語](SECURITY.ja.md) · [Português](SECURITY.pt-BR.md) · **Deutsch**

## Eine Schwachstelle melden

Eröffne kein öffentliches Issue. Schreib der Person, die das Projekt betreut, über einen
privaten Kanal (Tab Security auf GitHub → „Report a vulnerability“) und nenne:

- was du gefunden hast und in welcher Version,
- die Schritte, um es nachzustellen,
- welche Auswirkungen es deiner Meinung nach hat.

Wir antworten innerhalb von höchstens 5 Werktagen und vereinbaren mit dir einen Termin für die
Veröffentlichung, sobald es eine Korrektur gibt.

## Was das Projekt garantiert

- Die Anwendung kann keine operativen Daten löschen: Ihre Datenbankrolle hat
  weder `DELETE` noch `TRUNCATE`, und zusätzlich verhindern Trigger auf jeder Tabelle das Löschen.
- Jeder Schreibvorgang läuft über den Befehlsbus, der Berechtigung und Geltungsbereich prüft.
- Destruktive oder Massenaktionen brauchen die Freigabe einer zweiten Person.
- Das Audit-Log ist mit SHA-256 verkettet und lässt sich jederzeit überprüfen.
- Kein Geheimnis liegt im Repository; die CI durchsucht jeden Push nach Geheimnissen.

Das vollständige Bedrohungsmodell und der Härtungsleitfaden stehen in
[docs/seguridad.md](docs/de/seguridad.md).
