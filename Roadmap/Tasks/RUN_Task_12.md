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
  - Tafeln in `docs/design/screens/project/`: `DeskTroops`, `PhoneTroops`, `WorldMarks` (Auswahl, Verwundung, Truppenzeichen).
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Felder, Sperrgründe und Moralstufen: `docs/design/screens/CONTROLS.md`, Abschnitt 3.4; Tasten F, H, X: 2.2. Moralstufen sind Startwerte, nicht einzeln besprochen.
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Truppen nach dem abgenommenen Design (`WorldFigures`): Pionier, Spießknecht, Schildknecht, Bogenschütze, Ritter zu Fuß, Ritter zu Pferd. Befehligt werden Trupps, nicht Einzelfiguren; das hilft auf dem Handy.

## Umfang

**Gehört dazu:**

- Ausbildung aus Bewohnern und Waren
- Formationen Linie, Keil, Schildwall
- Nah- und Fernkampf, Moral, Rückzug
- Höhenvorteil

**Gehört nicht dazu:**

- Mauern und Belagerungsgerät (Task_13, Task_14)

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): die Ausbildung (Vorschlag in `CONTROLS.md`, Abschnitt 5: in der Zone "Gebäude").
2. Werte und Stärken/Schwächen als Datendateien anlegen.
3. Truppbefehle und Formationen umsetzen.
4. Geschosse mit Ganzzahlflugbahn berechnen.
5. Moral und geordneten Rückzug einbauen.
6. Trupps mit der Technik aus Task_03 darstellen: Babylon.js, Instanzen mit vorberechneter Knochentextur (`docs/architecture.md`, "3D-Engine"; Vorlage `benchmarks/babylon/`). Reiter mit Pferd sind noch nicht gemessen.
7. Truppfenster und eigene Kampfgeräusche ergänzen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Jede Truppenart hat mindestens einen Konter bei gleichen Kosten.
- Höhenvorteil wirkt genau wie angegeben.
- Flüchtende Trupps sammeln sich wieder oder verlassen das Feld.
- Ein Gefecht mit 400 Einheiten bleibt deterministisch.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- 400 gegen 400 Einheiten halten die Zielbildrate auf dem Laptop. Maßstab ist die Intel UHD mit der Standard-Grafikstufe für einfache Grafik (`docs/architecture.md`).
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Die sechs Truppenarten sind mit Design-System und Weltzeichen abgenommen; Änderungen brauchen eine neue Abnahme.

## Notizen zu diesem Task

- **Aus Task_04 (2026-12-25):** Drei Truppenarten, Formationen, Moral, Auffüllen, Zusammenlegen und Entlassen laufen in der Demo. Vom Nutzer hier abzunehmen: Ausbildung im Waffenhaus, Mannstärke und Rückfragen; danach U, J und Entf in `CONTROLS.md` und im Artefakt ergänzen. Männer im dichten Wald sind noch dunkel.

- **Aus Task_10 (2026-12-27):** Waffen aus der Schmiede geben neuen Männern 10 % mehr Schaden gegen Soldaten, nicht gegen Gebäude. Beim Abstimmen der Truppenarten mitrechnen.

- **Aus Task_11 (2026-12-27):** Ruhende Trupps, deren Plätze sich überdecken, treten endlos auf der Stelle (78 von 900 Zufallspartien); "schwer" 1090 hängt aus demselben Grund. Die wirksame Regel (ein ruhender Mann gibt einen unerreichbaren Platz auf und drängt niemanden weg) senkt das auf 4 von 900, kippt aber `the_hard_computer_answers_a_market_and_buys_iron` in `tests/sim/trade_opponent.rs`: Der Test hängt an dem einen Startwert 2003 (über 60 Startwerte kauft der Computer in 33 statt 32 Partien). Den Test nur mit Freigabe des Nutzers ändern. Ein Trupp kann zwischen zwei gleich langen Wegen pendeln.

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
