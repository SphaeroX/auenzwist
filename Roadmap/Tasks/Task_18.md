# Task_18: Forschungswege

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_18.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Spieler prägen jede Partie durch wenige, spürbare Entscheidungen.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_17 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskResearch`, `PhoneResearch`, `PhoneScribe` (Schreibstube), `PhoneMenu` ("Forschung" am Handy). Stufen, Texte und Sperrgründe: `docs/design/screens/SCREENS.md`, Abschnitt 3; Bedienung: `CONTROLS.md` 2.2 (Z8), 2.6 und 3.3.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Stufe 1 der Kriegskunst schaltet die Schmiede frei. Bis dahin war sie frei baubar (Task_10); Warenketten, Ausbildung und KI danach prüfen.
  - Handel Stufe 5 "Markttag" löst ein Ereignis aus, das erst Task_19 baut. Bis dahin bleibt die Stufe ohne volle Wirkung; Task_19 schließt sie ab.
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).

## Umfang

**Gehört dazu:**

- Drei Wege: Handel, Festungsbau, Kriegskunst, mit je fünf Stufen
- Auf Stufe 3 und 5 gilt eine von zwei Möglichkeiten
- Die Partie läuft bei offener Forschung weiter
- KI wählt passend zum Haus

**Gehört nicht dazu:**

- Dauerhafte Boni (Task_25)

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Bauten und Bedienung der Stufen aus `SCREENS.md` 3.1, soweit abgenommene Muster sie nicht abdecken, etwa Preise vormerken (Marktordnung), Fallgatter schließen, Wassergraben ziehen, Zwinger, Hurden, Bergfried, Vorwerk, Feldlager, mit Münzen bezahlen (Wechselstube), Trupps anwerben (Soldverträge), Markttag ausrufen.
2. Forschung als Datendatei mit Voraussetzungen anlegen.
3. Schreibstube und Forschungsdauer umsetzen.
4. Vorteile zentral auf Spielwerte anwenden.
5. Neue Bauten, Befehle und Truppenverhalten der Stufen umsetzen, nicht nur Werte ändern.
6. Forschungsfenster mit klarer Vorschau bauen.
7. KI-Auswahl und die Zeile "Erforschte Stufen" in der Auswertung ergänzen.
8. Balanceläufe erweitern.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Ausgeschlossene Forschung lässt sich nicht starten, auch nicht per direktem Befehl.
- Vorteile wirken genau einmal.
- Was eine Stufe freischaltet, ist vorher gesperrt und danach nutzbar.
- Bei offenem Forschungsfenster laufen die Takte weiter.
- Speichern und Laden erhält den Forschungsstand.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Kein Weg gewinnt im KI-Vergleich mehr als 60 %.
- Jede Stufe verändert eine Spielweise und nicht nur einen Prozentwert.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Entschieden (Nutzer, 2026-12-23): drei Wege, je fünf Stufen, Wahl auf Stufe 3 und 5, Partie läuft weiter.
- Namen und Wirkungen der Stufen, eine Forschung zugleich und M über der Forschung sind mit dem Gesamtentwurf abgenommen, aber nicht einzeln besprochen. Kosten und Dauern sind Startwerte. Muss eine Wirkung geändert werden, den Nutzer fragen.

## Notizen zu diesem Task

- **Aus Task_10 (2026-12-27):** Spielraum für Boni am Handel: Floßpreis höchstens +9 %, Kaufnachlass höchstens 8 %. Darüber entsteht Gewinn aus bloßem Handel (`docs/research/Task_10-economy.md`).

- **Aus Task_15 (2026-12-29):** Der Bedarf des Computers steht als Stufenliste in `crates/sim/src/steward.rs` (`needs`). Forschung dort als eigene Stufe einordnen und danach Siegquoten und frühen Überfall neu messen.

- **Aus Task_17 (2026-12-31):**
  - **Spielstand:** Dateien und Stände älterer Fassungen werden nachgerechnet (`Sim::prove`). Alles, was den Verlauf ändert, muss deshalb als Befehl laufen oder in `Setup` stehen (`crates/sim/src/save.rs`). `FORMAT` nur erhöhen, wenn sich Kopf, `Setup` oder Befehlsliste ändern (`docs/architecture.md`).
  - **Auswertung:** Die Zeile "Marktrechte am Ende" ist die letzte der Tabelle, bei 1280 x 720 ist kein Platz mehr übrig. "Erforschte Stufen" braucht also Platz; `end-panel.spec.ts` verlangt, dass alles ohne Rollen passt.
  - **Computer:** Er kämpft jetzt auch um Märkte und behält dafür 4 bereite Trupps daheim (`claims.rs`). Stufen, die Heer oder Mauern stärken, auch mit `rights_balance.rs` messen.
  - **Freie Bewohner sind im Probespiel der Engpass,** nicht Waren. Eine Schreibstube, die Leute bindet, verschärft das.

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
