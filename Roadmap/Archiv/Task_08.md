# Task_08: Bauen und Rohstoffe

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_08.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Spieler errichten eine Siedlung und sehen, wie Holz, Stein und Eisen abgebaut und getragen werden.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_06 und Task_07 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskBuild`, `PhoneBuildPick`, `PhoneBuild`, `DeskBuilding`, `PhoneBuilding`, `WorldMarks` (Auswahl, Bauplatz).
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Felder, Texte, Sperrgründe und die Rückfrage beim Abreißen: `docs/design/screens/CONTROLS.md`, Abschnitte 3.2 und 3.3. Wege werden wie Mauern gezogen (Abschnitt 1, Feinheiten).
  - Startwerte aus dem Entwurf (nicht einzeln besprochen): Kosten in `CONTROLS.md` 3.2, Lagergrenze 400 je Ware, Abriss erstattet die Hälfte.
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Transport ist sichtbar: Waren zählen erst, wenn sie im Lager ankommen.

## Umfang

**Gehört dazu:**

- Marktburg als Hauptgebäude, Lager, Holzfäller, Steinbruch, Eisengrube, Wege
- Baukosten, Bauzeit, Abriss mit Teilerstattung
- Träger mit Waren

**Gehört nicht dazu:**

- Nahrung und Stimmung (Task_09)
- Mauern (Task_13)

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): das Ziehen mit zwei Griffen, gemeinsam für Weg, Palisade und Mauer (`CONTROLS.md` 3.2, Zustand Z3). Umgesetzt wird hier nur der Weg, der Rest in Task_13.
2. Gebäude als Datendateien statt fest im Code beschreiben.
3. Bauregeln und verständliche Ablehnungsgründe umsetzen.
4. Abbau, Trageweg und Einlagerung simulieren.
5. Einfache Wegsuche für einzelne Träger bauen; sie wird in Task_11 ersetzt.
6. Bauleiste und Gebäudefenster nach Entwurf umsetzen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Bauen zieht Kosten genau einmal ab.
- Volles Lager stoppt den Abbau, ohne Waren zu verlieren.
- Abriss gibt den festgelegten Anteil zurück.
- Warenbilanz bleibt über 5.000 Takte ausgeglichen.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Eine Siedlung mit allen Gebäuden dieses Tasks lässt sich im Browser aufbauen.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Startwerte für Kosten sind vorläufig und werden in Task_10 abgestimmt.

## Notizen zu diesem Task

- **Aus Task_04 (2026-12-25):** Bauen, Abbau, Träger und Abriss laufen in der Demo; Wege gibt es noch nicht als Bauwerk. Vom Nutzer hier abzunehmen: Tönung für steilen Boden und die Abweichungen der Bauleiste (`docs/demo.md`, "Vorläufige Ansichten").

- **Nachweise (2026-12-26):** Rust-Tests, 1210 TypeScript-Tests und 23 Browser-Tests in Chromium bestanden, Partievergleich auch in Firefox und WebKit. `tests/e2e/ways.spec.ts` baut Weg, Holzfäller, Steinbruch, Eisengrube und Lagerhaus, bis Holz, Stein und Eisen steigen. Die Warenbilanz über 5.000 Takte prüft `tests/sim/goods.rs`.
- **Entwurf (2026-12-26):** Sechs Tafeln `DeskWay*` und `LineMarks` (`SCREENS.md` 14), vom Agenten entschieden (Auftrag vom 2026-12-25). Das Spiel wurde damit verglichen; Abweichungen der Bauleiste und des Gebäudefensters stehen begründet in `docs/demo.md`.
- **Lagergrenze:** Der Entwurf nennt 400 je Ware. Es bleibt bei 200 plus 150 je Lagerhaus, damit sich ein Lagerhaus lohnt; vom Agenten entschieden (Auftrag vom 2026-12-25).

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [x] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [x] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

Vor der Archivierung vom Agenten auszufüllen. Schreibe so, dass ein Agent, der diesen Task nie gesehen hat, davon bei späteren Tasks profitiert:

- **Umgesetzt (und Abweichungen vom Plan):** Wege als Bauwerk mit zwei Griffen, wirksame Pfade und Burgplätze auf neuen Ländern, Gebäude- und Linientabellen in `crates/sim/src/buildings.rs`, Bauleiste und Gebäudefenster nach Entwurf. Die Tabellen bleiben Rust-Code statt eigener Datendateien, damit die Simulation ohne Einlesen auskommt.
- **Learnings & Stolpersteine:** Träger halten auf jedem Feld kurz an, deshalb wirkt ein Tempozuschlag nur in ganzen Schritten; Werte immer am Lauf messen (`tests/sim/ways_rules.rs`). Ein abgezogener Träger verlor früher seine Last, jetzt liegt sie über der Lagergrenze, und der Arbeitsplatz stellt so lange niemanden neu ein (`is_piled`). Modelle, die erst im Spiel auftauchen, ließen das Bild stocken; `src/world/warm-up.ts` zeichnet sie beim Laden einmal.
- **Wichtige Entscheidungen und ihre Gründe:** Jeder sichtbare Weg wirkt, für beide Seiten und auch auf fremdem Land, damit niemand raten muss. Träger gehen darauf doppelt so schnell, Trupps vier Zehntel schneller. Häuser dürfen auf Wegen stehen, mit Warnung statt Sperre. Der Computergegner baut keine Wege, nutzt aber alle.
- **Auswirkungen auf Folge-Tasks:** Notizen in Task_10, 11, 13, 15 und 17.
- **Hinweise zu Tests und Befehlen:** `tests/e2e/ways-determinism.spec.ts` vergleicht Partien mit Wegbefehlen und läuft nur in Chromium. Während einer Balance-Messung kann `sim-land` an der Zeitgrenze scheitern; nicht gleichzeitig laufen lassen. Einige Tests entstanden erst nach dem Code (`ui-building-panel`, Teile von `goods.rs`); die Wegregeln sind durch eingebaute Verfälschungen gegengeprüft.
