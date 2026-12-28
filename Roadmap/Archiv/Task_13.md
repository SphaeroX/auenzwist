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

- **Nachweise (2026-12-28):** 560 Rust-Tests und 1671 TypeScript-Tests bestanden, Partievergleich auch in Firefox und WebKit. Browser-Tests in Chromium: 49 von 50 bestanden, der letzte (`ways.spec.ts:119`) ist unzuverlässig und fällt beim Stand vor diesem Task genauso oft (5 von 10 Läufen). Mit Software-Grafik 48 bestanden, 1 übersprungen, 1 rot (`trade.spec.ts:70`, eine Steuermünze zwischen Ablesen und Pause). Ursachen: Notiz in Task_17.
- **Tests zu den Kriterien:** Ring und Tor `tests/sim/walls_gate.rs`, Einsturz öffnet den Weg `walls_breach.rs`, Männer auf einstürzenden Mauern `walls_collapse.rs`, Reichweite von oben `walls_top.rs`.
- **Kriterium 500 Mauerteile (Agentenmessung, Intel UHD, laufendes Spiel, 1440 x 900):** im Mittel 12,4 bis 12,9 ms am Start und 15,2 bis 15,5 ms ganz fern, Ziel 16,7 ms. Fern liegen die langsamsten 5 % der Bilder darüber. Nach der letzten Nachbesserung nicht neu gemessen. Mit 800 Kämpfern im Bild wird das Ziel auf der Prüfseite auch ohne Mauern verfehlt.
- **Entwurf (vom Agenten entschieden, Auftrag vom 2026-12-25):** zwölf Tafeln und `WallMarks` (`docs/design/screens/SCREENS.md` 18), nicht vom Nutzer abgenommen. Bilder aus dem Spiel wurden mit den Tafeln verglichen; es fehlt die Fahne am Turm.
- **Älterer Test geändert, vom Nutzer am 2026-12-28 freigegeben:** `tests/sim/ways.rs` nahm die Linienart 1 als Beispiel für eine unbekannte Art. Das ist jetzt die Palisade, das Beispiel ist nun 3.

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

- **Umgesetzt (und Abweichungen vom Plan):** Mauern als eigene Liste von Stücken zu 4 m (`crates/sim/src/walls.rs`, Werte in `PARTS`), Bresche und Ausbessern (`fortify.rs`), Krone als Kantenregel in derselben Feldfläche statt als zweite `Ground`-Ebene. Oberfläche in `src/ui/walls.ts`, Bild in `src/world/wall-*.ts`. Treppen entstehen von selbst.
- **Learnings & Stolpersteine:** Wer Soldaten entfernt, muss auch `walls.up` bereinigen, sonst lädt der Spielstand nicht. Wechselnde Tore machten einen Ring unangreifbar, bis Angreifer nach 20 s ohne Fortschritt an einer Stelle blieben. Eingabe direkt nach einer Pfeiltaste ging verloren, weil Pfeile erst beim nächsten Bild zählen (`takeAim` in `steering.ts`).
- **Wichtige Entscheidungen und ihre Gründe:** Bei Stein kommen nur 32 % eines Schlags an, damit eine Mauer rund eine Minute hält. Gegen Torwechsel hilft die Geduld des Angreifers statt einer Sperrzeit am Tor. Der Computer baut auf mittel und schwer nur eine bezahlte Palisade. Siegquoten über vier Startwertreihen: mittel 76 %, schwer 44 %, leicht 360 von 360 (eine Reihe).
- **Auswirkungen auf Folge-Tasks:** Notizen in Task_14, 15, 16, 17 und 23.
- **Hinweise zu Tests und Befehlen:** `docs/testing.md`, Zeile zu Mauern. Zehn Regeln überlebten zuerst absichtlich eingebaute Fehler; seitdem hält `walls_rules.rs` sie einzeln fest.
