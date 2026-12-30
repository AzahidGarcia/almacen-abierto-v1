# Generierte Referenz

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Dieser ganze Ordner wird aus dem Code erzeugt** mit `pnpm docs:generate`. Bearbeite hier nichts von Hand: In den Branches wird er bei jedem Push automatisch neu geschrieben (Workflow `.github/workflows/docs.yml`), und auf `main` schlägt die CI fehl, wenn er veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

| Seite | Inhalt |
|---|---|
| [comandos/](comandos/README.md) | Die 310 Befehle und 158 Abfragen, eine Seite pro Modul: Eingabe mit Typen und Beispiel, Berechtigung, Freigabe, ob destruktiv, und bekannte Fehler |
| [ajustes.md](ajustes.md) | Die 153 Einstellungen der mehrstufigen Konfiguration: Schlüssel, erlaubte Ebenen, Standardwert und Beschreibung |
| [permisos.md](permisos.md) | Berechtigungen und Standardrollen, mit der Rolle, die jede Berechtigung hat |
| [base-de-datos.md](base-de-datos.md) | Tabellen und Spalten der migrierten Datenbank, mit Entity-Relationship-Diagrammen pro Bereich |
| [eventos.md](eventos.md) | Ereignisse der Outbox, die an die Webhooks gehen, und der Vertrag für externe Geräte |
| [flujos-rf.md](flujos-rf.md) | Standardabläufe des Handscanners: Seiten, Bedingungen und Diagramm, erzeugt mit derselben Engine, die auf dem Handscanner läuft |
| [procesos.md](procesos.md) | Systemprozesse ab Werk (Wareneingang, Einlagerung, Inventur, Kommissionierung und Versand …): Etappen, Auslöser, Ereignisse, was echte Wirkung hat, und Diagramm |

Ebenfalls generiert, außerhalb dieses Ordners: [../MAPA.md](../../MAPA.md), [../openapi.json](../../openapi.json), [../CAMBIOS.md](../CAMBIOS.md) und die Schritttabelle des Handscanners im [Benutzerhandbuch](../manuales/usuario/estandar.md).
