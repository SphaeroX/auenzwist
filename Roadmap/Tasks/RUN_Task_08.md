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
