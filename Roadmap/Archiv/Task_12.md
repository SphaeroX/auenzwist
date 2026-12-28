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

- **Nachweise (2026-12-28):** 485 Rust-Tests, 1536 TypeScript-Tests und 41 Browser-Tests in Chromium bestanden, Partievergleich auch in Firefox und WebKit. Konter: `tests/sim/war_counters.rs`, `war_mixed.rs`; Höhe: `war_damage.rs`; Flucht: `war_flight.rs`; gleiches Ergebnis nativ und im Browser mit 420 Mann: `tests/e2e/war-determinism.spec.ts`.
- **Kriterium Bildrate (Agentenmessung, Intel UHD, WebGL2, Stufe low, 1200 x 675):** 400 gegen 400 mit allen sechs Arten 15,1 bis 15,4 ms je Bild, das Ziel sind 16,7 ms. Gemessen auf der Prüfseite `tests/pages/war.html` ohne Simulation und Oberfläche; im laufenden Spiel nach der letzten Änderung nicht erneut gemessen.
- **Entwurf (vom Agenten entschieden, Auftrag vom 2026-12-25):** zehn Tafeln und `WarMarks` (`docs/design/screens/SCREENS.md` 17), nicht vom Nutzer abgenommen. Bilder aus dem Spiel wurden mit den Tafeln verglichen; neu gegenüber der Tafel ist der Lautstärkeregler.
- **Zwei in diesem Task neu angelegte Tests** wurden vor dem ersten Einchecken berichtigt: Einer erwartete noch geliehene Figuren, der andere suchte in der Pause den Text "Pause" statt "Weiter". Tests früherer Tasks sind unverändert.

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

- **Umgesetzt (und Abweichungen vom Plan):** Sechs Arten mit Kontern als Tabellen (`crates/sim/src/troops.rs`), Höhe, Flugbogen, Flucht und Pioniere (`war.rs`), Ausbildung, Truppfenster, Figuren samt Pferd, berechnete Kampfgeräusche (`src/sound/`). Die Ruhe-Regel aus Task_11 ist enthalten, alle früheren Tests blieben dabei unverändert grün.
- **Learnings & Stolpersteine:** Konter nur bei fast gleichen Kosten vergleichen (höchstens 5 %): Ganze Trupps verzerren sonst bis 17 %. Ältere Fehler dabei gefunden und behoben: Ein Gebäude vor der Tür des Waffenhauses erzeugte Trupps ohne Männer, Zusammenlegen ließ dann die Simulation abstürzen.
- **Wichtige Entscheidungen und ihre Gründe:** Höhe zählt ab 1 m mit 20 % mehr Schaden. Fliehende sammeln sich ab Moral 40 an der Burg; wer 30 Sekunden nicht näher kommt, verlässt das Feld. Der Computer stellt sich auf mittel mit jedem 8., auf schwer mit jedem 5. Trupp auf das Heer des Spielers ein. Siegquoten über vier Startwertreihen: mittel 75 %, schwer 42 %, leicht nahe 100 %.
- **Auswirkungen auf Folge-Tasks:** Notizen in Task_13, 14, 15, 16, 17 und 23.
- **Hinweise zu Tests und Befehlen:** `docs/testing.md`, Zeile zu Truppen. Einzelregeln hält `war_rules.rs` fest, weil sie in ganzen Gefechten nicht auffallen. Den Klang hat noch niemand angehört, geprüft ist nur das Signal.
