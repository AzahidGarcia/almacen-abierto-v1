<!-- fuente: docs/diagramas.md 27769bab9016 -->
# Diagramme von almacen-abierto

[Español](../diagramas.md) · [English](../en/diagramas.md) · [简体中文](../zh-CN/diagramas.md) · [日本語](../ja/diagramas.md) · [Português](../pt-BR/diagramas.md) · **Deutsch**

Diagramme in Mermaid (GitHub zeichnet sie selbst). Sie beschreiben, wie das
System heute gebaut ist; änderst du den Ablauf, änderst du auch das Diagramm.

## 1. Ein einziger Weg zum Schreiben

Alles, was Daten ändert, egal woher es kommt, ist ein benannter Befehl, der
in einer einzigen Transaktion läuft.

```mermaid
flowchart LR
  P[Web-Bildschirme] --> BUS
  RF[RF-Terminal / Handy<br/>mit Warteschlange ohne Netz] --> BUS
  API[REST-API + Schlüssel] --> BUS
  IMP[Migration<br/>Vorlage + Probelauf] --> BUS
  INT[Posteingang der Integrationen<br/>JSON und EDI X12] --> BUS
  IA[KI-Assistent<br/>schlägt nur mit Probelauf vor] -.-> BUS
  BUS{{Befehlsbus<br/>Schema, Berechtigung, Geltungsbereich,<br/>Idempotenz, Freigabe}}
  BUS --> TX
  subgraph TX[Eine Postgres-Transaktion]
    C[Änderung in Tabellen]
    M[Unveränderliche Bewegung<br/>applyMovement]
    A[Audit-Log]
    O[Ereignis in der Outbox]
  end
  TX --> W[Worker: versiegelt das Audit-Log,<br/>veröffentlicht Ereignisse, arbeitet die Queue ab]
  W --> WH[Signierte Webhooks<br/>mit Wiederholungen]
```

Die Schichten `plugin` und `local` hängen sich vor, nach oder anstelle des
Handlers ein, aber Schema, Berechtigungen, Freigabe und Bestandsregeln
gelten trotzdem (Test: `test/cumplimiento.test.ts`, „capas de
comandos“).

## 2. Eine externe Anweisung

```mermaid
flowchart TD
  E[Nachricht mit Umschlag:<br/>ID, Typ@Version, Signatur] --> F{Signatur gültig<br/>und rechtzeitig?}
  F -- nein --> R1[Wird an der Tür abgelehnt]
  F -- ja --> D{Kam diese ID schon?}
  D -- gleicher Inhalt --> R2[Liefert das ursprüngliche Ergebnis]
  D -- anderer Inhalt --> R3[Konflikt: wird nicht verarbeitet]
  D -- neu --> G[Wird unverändert gespeichert: empfangen]
  G --> MP{Gibt es eine aktive Zuordnung<br/>für diesen Typ?}
  MP -- nein --> NR[Muss geprüft werden]
  MP -- ja --> V{Ist die Eingabe gültig<br/>für SEINEN Befehl?}
  V -- nein --> NR
  V -- ja --> X[Führt genau einen Befehl aus<br/>mit der ID als Schlüssel]
  X -- ok --> EX[Ausgeführt: jede Bewegung<br/>speichert die ID der Nachricht]
  X -- Geschäftsregel --> RJ[Abgelehnt mit klarer Begründung]
  X -- verlangt Freigabe --> PA[Wartet auf Freigabe]
  NR --> RP[Zuordnung oder Stammdaten korrigieren<br/>und erneut verarbeiten]
  RJ --> RP
  RP --> MP
```

## 3. Der Weg der Ware

```mermaid
flowchart LR
  ASN[ASN / Bestellung beim Lieferanten<br/>oder Blindannahme] --> REC[Annahme am Tor<br/>Charge, MHD, Seriennummer,<br/>Temperatur, LPN]
  REC -->|Qualität| QC[Prüfung /<br/>Quarantäne]
  QC --> PUT
  REC -->|Auftrag wartet| XD[Cross-Docking]
  REC --> PUT[Gesteuerte Einlagerung<br/>Regeln und Vorschau]
  PUT --> ALM[(Lagerung)]
  ALM --> REA[Nachschub Min/Max<br/>oder dringend]
  REA --> PICKLOC[(Kommissionierplatz)]
  ALM --> OLA
  PICKLOC --> OLA[Wellen / ohne Welle<br/>Zuweisung FIFO-FEFO]
  OLA --> SUR[RF-Kommissionierung<br/>einzeln, Batch, Cluster, Zone]
  SUR --> EMP[Packen und Kartons<br/>Etiketten ZPL / GS1-128]
  XD --> EMP
  EMP --> CAR[Lkw-Beladung<br/>Plombe und Hof]
  CAR --> EMB[Versand<br/>945 / 856]
  ALM -.-> CON[Permanente Inventur,<br/>ABC und Stichtag]
  EMB -.-> DEV[Retouren RMA,<br/>RTV und Vernichtung]
  DEV -.-> ALM
```

## 4. Bestandskorrektur oder Korrektur eines menschlichen Fehlers

```mermaid
flowchart TD
  Q{Gibt es die Abweichung<br/>physisch?}
  Q -- ja: Schwund, Schaden, Diebstahl --> AJ[inventory.adjust<br/>mit Grund aus dem Katalog]
  AJ --> AP1{Überschreitet sie die Schwelle<br/>für Menge oder Wert?}
  AP1 -- ja --> APR[Eine andere Person gibt frei<br/>mit zweitem Faktor]
  AP1 -- nein --> OK1[Gebucht: zählt in die Genauigkeit]
  Q -- nein: vertippt,<br/>Artikel oder Lagerplatz falsch --> CO[movement.correct<br/>verweist auf die ursprüngliche Bewegung]
  CO --> AP2{Eigene Bewegung, innerhalb des<br/>Fensters und unter der Schwelle?}
  AP2 -- ja --> OK2[Gegenbuchung + richtige Bewegung,<br/>verknüpft; zählt als Erfassungsfehler]
  AP2 -- nein --> APR
  CO --> CH[Wurde der Bestand schon verwendet:<br/>zeigt die Kette der Bewegungen]
```

## 5. Lebenszyklus einer eigenen Regel

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: testen (warnt nur)
  testing --> active: aktivieren (blockiert sie, gibt eine andere Person frei)
  active --> paused
  paused --> active
  testing --> draft
  active --> testing
  draft --> archived
  testing --> archived
  active --> archived
  paused --> archived
  archived --> draft
  note right of testing
    rule.simulate spielt einen Fall von Hand
    oder die letzten Bewegungen durch, ohne zu schreiben
  end note
```

Details zu jedem Ablauf: [Betriebshandbuch](manual-operacion.md),
[Administrationshandbuch](manual-administracion.md),
[eigene Regeln](manual-reglas-propias.md), [Integrationen](integraciones.md)
und die [Abdeckungsmatrix des Plans](cumplimiento.md).
