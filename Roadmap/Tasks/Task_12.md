# Task_12: Truppen und Kampf

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_12.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Spieler bilden Trupps aus und gewinnen Gefechte durch Aufstellung und Gelände statt nur durch Masse.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_10 und Task_11 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Eigene Truppen des Flusslands: Spießwache, Bogenleute, Schildträger, Flussreiter, Pioniere. Befehligt werden Trupps, nicht Einzelfiguren; das hilft auf dem Handy.

## Umfang

**Gehört dazu:**

- Ausbildung aus Bewohnern und Waren
- Formationen Linie, Keil, Schildwall
- Nah- und Fernkampf, Moral, Rückzug
- Höhenvorteil

**Gehört nicht dazu:**

- Mauern und Belagerungsgerät (Task_13, Task_14)

## Umsetzungsschritte

1. Werte und Stärken/Schwächen als Datendateien anlegen.
2. Truppbefehle und Formationen umsetzen.
3. Geschosse mit Ganzzahlflugbahn berechnen.
4. Moral und geordneten Rückzug einbauen.
5. Trupps mit der Technik aus Task_03 darstellen.
6. Truppfenster und eigene Kampfgeräusche ergänzen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Jede Truppenart hat mindestens einen Konter bei gleichen Kosten.
- Höhenvorteil wirkt genau wie angegeben.
- Flüchtende Trupps sammeln sich wieder oder verlassen das Feld.
- Ein Gefecht mit 400 Einheiten bleibt deterministisch.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- 400 gegen 400 Einheiten halten die Zielbildrate auf dem Laptop.
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Truppenliste ist ein Vorschlag; Änderungen hier vermerken.

## Notizen zu diesem Task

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
