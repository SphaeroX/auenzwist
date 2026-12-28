# Task_13: Mauern, Tore und Türme

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_13.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Spieler bauen eine eigene Burg, die sie wirklich verteidigen können.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_12 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `WorldMarks` (Schaden in vier Stufen: unversehrt, beschädigt, brüchig, eingestürzt), `DeskBuild`, `PhoneBuildPick`.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Mauer ziehen: `docs/design/screens/CONTROLS.md`, Abschnitt 1 (Feinheiten) und 3.2 (Zustand Z3). Startwerte, nicht einzeln besprochen: erstes Stück 20 m, 7 Stein je Meter.
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Wegfindungsebenen aus Task_11 nutzen.

## Umfang

**Gehört dazu:**

- Palisade und Steinmauer, frei ziehbar
- Tore, Türme, Treppen, begehbare Mauerkronen
- Schaden, Einsturz, Reparatur

**Gehört nicht dazu:**

- Belagerungsgerät (Task_14)

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): das Ausbessern (Vorschlag in `CONTROLS.md`, Abschnitt 5) und was Mauern über das Ziehen mit zwei Griffen hinaus brauchen. Das Ziehen selbst wird in Task_08 gezeichnet und abgenommen.
2. Mauerzug mit Kostenvorschau per Maus und Touch umsetzen.
3. Mauerkronen als eigene Ebene in die Wegfindung einbinden.
4. Tore mit Freund-Feind-Regel bauen.
5. Schadensstufen und Einsturz simulieren, Wege danach aktualisieren.
6. Modulare Mauerteile instanziert darstellen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Geschlossener Mauerring hält Feinde auf, eigene Trupps nutzen das Tor.
- Einsturz öffnet den Weg innerhalb weniger Takte.
- Einheiten auf einstürzenden Mauern werden regelgerecht behandelt.
- Schützen auf Türmen haben die festgelegte Reichweite.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Eine Burg mit 500 Mauerteilen hält die Zielbildrate.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Keine.

## Notizen zu diesem Task

- **Aus Task_08 (2026-12-26):** Die Bedienung mit zwei Griffen ist für jede Linienart gebaut (`src/ui/line-work.ts`, `crates/sim/src/lines.rs`), gezeigt wird nur der Weg. Tafel `LineMarks` enthält Palisade und Mauer; der Palisadenpreis dort ist ein Platzhalter. Die Wirkung als Hindernis fehlt.

- **Aus Task_11 (2026-12-27):** Ebenen für Mauerkronen sind im Research-Dokument nur entworfen. Einstürze und Tore über `ways_changed` melden, dann reparieren sich die Felder selbst. Der Zug durch ein Tor ist nur mit dem Test `gate` geprüft, nicht mit 300 Mann.

- **Aus Task_12 (2026-12-28):** Pioniere bauen und bessern aus (1 Holz je 40 Trefferpunkte); Mauern müssen dort einbezogen werden. Höhenvorteil ab 1 m Unterschied (20 % mehr Schaden) gilt nur für den Boden, nicht für Mauerkronen.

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
