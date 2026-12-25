# Task_07: Flussland-Generator

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_07.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Jede Partie startet auf einer neuen, fairen Karte mit prägendem Flussnetz.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_05 archiviert.
- **Relevantes Vorwissen:** 
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Unterschiedliche Karten beugen Wiederholung vor, einem häufig genannten Grund für Langeweile in Aufbauspielen: https://forums.crateentertainment.com/t/the-game-lacks-replayability/149851

## Umfang

**Gehört dazu:**

- Fluss mit Zuläufen, Furten, Hügeln, Wald, Stein, Eisen
- Startplätze für 2 bis 4 Spieler
- Drei Marktorte je Karte (Grundlage der Marktrechte in Task_17)
- Kartengrößen klein (128) und groß (256 Felder)
- Startwert zum Teilen

**Gehört nicht dazu:**

- Veränderlicher Wasserstand (Task_21)
- Karteneditor (Nicht-Ziel)

## Umsetzungsschritte

1. Höhen und Flusslauf aus dem Startwert erzeugen, Wasser fließt immer bergab.
2. Startplätze verteilen und Rohstoffe in gleicher Laufentfernung ergänzen.
3. Fairness bewerten, schlechte Karten mit abgeleitetem Startwert neu erzeugen.
4. Kartenbild für Übersichtskarte und Lobby ausgeben und in die Kartenauflage aus Task_06 einsetzen (Tafeln `DeskMap`, `PhoneMap`, `DeskLobby` in `docs/design/screens/project/`; Inhalt: `SCREENS.md`, Abschnitt 2). Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
5. Gelände in Kacheln darstellen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Gleicher Startwert ergibt dieselbe Karte in allen Browsern.
- Über 500 Startwerte sind alle Startplätze über Land verbunden.
- Rohstoffabstand zwischen Spielern weicht höchstens 10 % ab.
- Jeder Fluss endet am Kartenrand oder in einem See.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- 500 Karten bestehen die Fairness-Prüfung.
- Eine große Karte entsteht auf dem Laptop in unter 3 Sekunden.

## Offene Fragen / Annahmen

- Annahme: 10 % Abweichung gelten als fair; nach ersten Partien prüfen.

## Notizen zu diesem Task

- **Aus Task_04 (2026-12-25):** Ein einfacher Generator mit Fluss, zwei Furten, Brücke, Rohstoffen und Ausgleich der Laufwege besteht (`crates/sim/src/map.rs`, 96 x 96 Felder, 2 Spieler).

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
