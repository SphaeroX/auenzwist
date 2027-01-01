# Task_25: Eroberungskarte

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_25.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Einzelne Partien ergeben zusammen ein wachsendes Reich und einen Grund, weiterzuspielen.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_18, Task_20 und Task_21 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskConquest`, `PhoneConquest`, `DeskBoon`, `PhoneBoon`, `DeskStart`, `PhoneStart` ("Eroberung"). Gebiete, Regeln, Boni und Texte: `docs/design/screens/SCREENS.md`, Abschnitt 7; Knöpfe am Partieende: Abschnitt 4.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Fortschritt ergänzt das Kernspiel und ersetzt es nicht. Boni gelten nur im Einzelspieler, damit Online-Partien fair bleiben.

## Umfang

**Gehört dazu:**

- Zufällig erzeugtes Flussland mit 15 Gebieten; gewonnen hat, wer 8 davon hält
- Bei Niederlage fällt das umkämpfte Gebiet an den Gegner und lässt sich später erneut angreifen
- Gebiete mit eigenen Regeln, etwa Moor, Brückenstadt oder Klosterland
- Auswahl aus drei Boni nach jedem Sieg; dafür den Vorrat von vier auf mindestens acht Boni erweitern
- Häuser reagieren zwischen den Partien
- Abschluss und Neustart mit neuer Variante

**Gehört nicht dazu:**

- Online-Eroberung
- Käufe, tägliche Pflichtaufgaben

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Abschluss der gewonnenen Eroberung und Rückfrage bei "Neu beginnen".
2. Reich aus einem Startwert erzeugen.
3. Gebiete in Partieeinstellungen übersetzen.
4. Boni so gestalten, dass sie Spielweisen öffnen statt nur Werte zu erhöhen. Neue Boni vom Nutzer abnehmen lassen.
5. Verlorene Partien mit Folgen, aber ohne Sackgasse behandeln.
6. Speicherstand und Kartenansicht umsetzen.
7. Kompletten Durchlauf mit dem Nutzer probespielen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Jede erzeugte Eroberungskarte ist gewinnbar.
- Mit dem achten Gebiet endet die Eroberung, mit sieben nicht.
- Ein verlorenes Gebiet gehört dem Gegner und ist wieder angreifbar.
- Boni wirken nie in Online-Partien.
- Nach jedem Sieg vor dem Abschluss stehen drei verschiedene, noch nicht gewählte Boni zur Wahl.
- Speicherstand übersteht Neuladen, Export und Import.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- 200 simulierte Eroberungen enden ohne Sackgasse.
- Mindestens zehn Gebietsarten unterscheiden sich durch eine eigene Regel.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Ein Durchlauf braucht vom Heimatgebiet aus mindestens sieben Siege, jede Niederlage verlängert ihn. Ziel bleiben höchstens etwa 8 Partien (Annahme).
- Acht Boni reichen für sieben Siege: sechs Wahlen vor dem letzten Sieg, ohne Wiederholung schon gewählter Boni (Annahme). Sind mehr Siege nötig, braucht es mehr Boni oder eine Regel für Wiederholungen.
- Gebietsnamen, Regeln der Gebiete und Boni sind mit dem Gesamtentwurf abgenommen, aber nicht einzeln besprochen. Die gezeichnete Karte ist ein Beispiel eines erzeugten Reichs.

## Notizen zu diesem Task

- **Aus Task_17 (2026-12-31):**
  - **Ablage:** IndexedDB `auenzwist`, Version 1, nur die Ablage `saves` (`src/saves/store.ts`). Der Fortschritt der Eroberung braucht eine eigene Ablage, also Version 2, und `onupgradeneeded` muss dann vorhandene Stände behalten.
  - **Es gibt nur einen selbsttätigen Stand** (`auto`). Eine Partie der Eroberung und eine freie Partie würden sich darin gegenseitig ersetzen.
  - **Regeln der Gebiete und Boni** gehören in `Setup` (`crates/sim/src/save.rs`), sonst scheitert das Nachrechnen von Dateien; dann `FORMAT` erhöhen.
  - **Siege** gibt es auf zwei Wegen, `Match.isWonByRights` unterscheidet sie. Auf 256 Feldern ist das Spiel leichter als auf 128 (`docs/demo.md`), das ist bei der Größe der Gebiete zu bedenken.

- **Aus Task_18 (2027-01-01), Forschung:** Forschung beginnt in jeder Partie neu. Soll die Eroberung Stufen mitbringen, gehören sie in `Setup`, sonst scheitert das Nachrechnen von Spielständen.

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [ ] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [ ] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [ ] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [ ] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [ ] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

<!-- ERKENNTNISSE-OFFEN: Vor der Archivierung ausfüllen und diese Zeile löschen. -->

Vor der Archivierung vom Agenten auszufüllen. Schreibe so, dass ein Agent, der diesen Task nie gesehen hat, davon bei späteren Tasks profitiert:

- **Umgesetzt (und Abweichungen vom Plan):**
- **Learnings & Stolpersteine:**
- **Wichtige Entscheidungen und ihre Gründe:**
- **Auswirkungen auf Folge-Tasks:**
- **Hinweise zu Tests und Befehlen:**
