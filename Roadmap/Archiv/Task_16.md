# Task_16: KI-Kriegsführung und vier Häuser (Research)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_16.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Vier erkennbare Gegner fordern Spieler auf unterschiedliche Weise und schummeln nicht.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_14 und Task_15 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskLetter`, `PhoneLetter`, `PhoneLetterTroops` (Fehdebrief). Texte: `docs/design/screens/CONTROLS.md`, Abschnitt 4.5; Fokus: 2.1. Schwierigkeitsgrade heißen "leicht", "mittel", "schwer".
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Vom Nutzer so abgenommen: Am Handy verdeckt der offene Fehdebrief kurz mehr Welt als sonst erlaubt.
  - Persönlichkeiten und faire Schwierigkeitsgrade in einem bekannten RTS: https://gamedeveloper.com/design/atriox-s-commander-ai-in-halo-wars-2
  - Einflusskarten bewerten Gefahr und Schwachstellen je Feld.
  - Eigene Häuser: Garbenau (reiche Händler), Sturmhut (angriffslustige Ritter), Binsenfurt (Herren des Flusses), Quendelstein (Festungsbauer mit Kundschaftern). Namen und Wappen sind abgenommen (`docs/design.md`).

## Umfang

**Gehört dazu:**

- Aufklärung, Angriff, Verteidigung, Rückzug
- Vier Häuser mit eigenem Stil, Wappen und kurzen Sprüchen
- Drei Schwierigkeitsgrade
- Fehdebrief mit Frist, einklappbar zur Lasche

**Gehört nicht dazu:**

- Sprachaufnahmen
- Fluten und Gerüchte; Binsenfurt und Quendelstein werden in Task_20 und Task_21 erweitert

## Research vorab

Vom Nutzer für diesen Task gewählt. Vor dem ersten Code (aber nach der `RUN_`-Umbenennung) wird die Theorie aufgearbeitet. Erst wenn die Aufarbeitung steht, beginnen die Umsetzungsschritte.

- **Zu klärende Fragen:** Wie erkennt die KI lohnende Angriffspunkte einer Burg? Wie wirken Schwierigkeitsgrade ohne Rohstoffboni fair und spürbar?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_16-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. **Aufarbeitung:** [docs/research/Task_16-opponent-war.md](../../docs/research/Task_16-opponent-war.md) (29.12.2026)

## Umsetzungsschritte

Geschärft nach der Aufarbeitung; Einzelheiten, Dateien und Tests je Abschnitt stehen dort in Abschnitt 12.

1. **A1** Partie mit Häusern und zweitem Computer aufstellen, speichern, wiederholen. Ohne Hausangabe bleibt alles wie heute.
2. **A2** Kampfstärke nach Truppenart schätzen und die Schwellen umrechnen.
3. **A3** Geschlossen verteidigen, das Heer bei Gefahr heimrufen, Trupps nacheinander losschicken.
4. **A4** Mauerstücke nach Beschuss mal Bruchzeit bewerten (statt einer Einflusskarte über das Land), aussichtslose Stürme in Überfälle verwandeln, Angriffe auswerten, Ramme nach einer einzigen Regel.
5. **A5** Häuser nur über Gewichte unterscheiden und über die Bewohnerzahl ausgleichen. Schwierigkeit über Planziele, dazu Reaktionszeit und Planungstiefe, nie über Boni.
6. **A6** Fehdebrief, Friede und Antworten in der Simulation.
7. **A7** Tafel für die Startseite, dann Hauswahl, Wappen, Namen, Brief, Lasche und Sprüche.
8. **A8** Ausgleich nach A6 wiederholen, Nachweis auf frischen Startwerten, Bildvergleich, Dokumentation.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- KI greift eine schwache Mauerstelle statt der stärksten an.
- Aussichtslose Angriffe werden abgebrochen.
- Schwer gewinnt gegen Leicht in mindestens 85 von 100 Läufen.
- Vor Fristende ist kein Angriff möglich. Die Frist beginnt mit dem Brief; davor ist Angreifen erlaubt und kostet die Frist.
- Ohne Antwort beginnt die Fehde genau zum Fristende.
- Abtreten verlängert die Frist einmal um zwei Tage und nimmt der Burg die Nahrung.
- Speichern, Laden und Wiederholen mit Häusern, mitten in Frist und Feldzug.
- Die vier Häuser sind an Heer und Bauten zu unterscheiden.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Kein Haus gewinnt im Vergleich aller Paarungen mehr als 60 %. Gemeint ist je Stufe ein Haus gegen die drei anderen zusammen, 400 Partien je Paar; einzelne Paare werden berichtet.
- Eine Partie endet im Simulationslauf in 90 % der Fälle innerhalb von 60 Minuten. Das sichert schon der Verfall; zusätzlich wird der Anteil vor Minute 40 berichtet.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Annahme: Grenzwerte für Siegquoten.
- Geklärt, vom Agenten entschieden (Auftrag vom 2026-12-25): Bis zum Ende der Frist herrscht Friede für beide Seiten, ohne Antwort beginnt die Fehde. Ein Spieltag dauert 30 Sekunden.
- Geklärt, vom Agenten entschieden (Auftrag vom 2026-12-25): "Weiden abtreten" verlängert den Frieden einmal um zwei Tage, dafür bringt die eigene Burg für den Rest der Partie keine Nahrung mehr.

## Notizen zu diesem Task

- **Aus Task_04 (2026-12-25):** Fehde-Ankündigung und drei Schwierigkeitsgrade bestehen vereinfacht. "schwer" gewinnt gegen den geübten Aufbauer in rund der Hälfte der Partien; Messwerte in `docs/demo.md`.

- **Aus Task_07 (2026-12-25):** Länder bieten bis zu 4 Startplätze, es spielen aber nur zwei Häuser. Häuser 3 und 4 haben auf der Karte graue Fahnen, Wege führen nur zu den ersten zwei Burgen.

- **Aus Task_11 (2026-12-27):** Zieht ein Heer auf 256 Feldern im selben Takt los, dauert dieser Takt bis 151 ms. Der Computer sollte seine Trupps nacheinander losschicken.

- **Aus Task_12 (2026-12-28):** Ritter zu Pferd bleiben in gemischten Heeren schwach (bestes Heer mit ihnen Rang 35 von 61). 250 Trefferpunkte und 180 % gegen Schildknechte brächten Rang 19; die festen Werte in `war_layout.rs` und `sim-war.test.ts` müssten dann mit. Der Computer sollte ihr Tempo nutzen.

- **Aus Task_13 (2026-12-28):** Angreifer wählen den billigsten Weg, feindliche Stücke zählen darin nach ihren Trefferpunkten; Lücken werden also schon genutzt. Der Computer besetzt eigene Mauern noch nicht mit Schützen und baut keine Steinmauer.

- **Aus Task_14 (2026-12-28):** Der Computer greift feindliches Gerät an, baut aber keines, wirft nichts und schaltet keine Steine ein. Am stärksten sind gemischte Verteidiger, bloße Leitern am schwächsten (26 bis 38 % Siege). Stürme ohne Gerät mit Schützen und Spießen gewinnen 64 bis 73 % und sind schnell vorbei.

- **Aus Task_15 (2026-12-29):** Offene Schieflagen (Agentenmessung): Auf "schwer" gewinnt der Spieler mit Sorge um das Volk 56 %, dazu mit Markt 62 % statt rund 40; auf "mittel" 89 und 93 % statt 75 bis 80. Der Anfänger gewinnt auf "schwer" nur 17 %. Mauern helfen auf "mittel" nicht. Partien sind im Median kurz: "leicht" 17 bis 19, Aufbauer auf "mittel" 21 bis 22 Minuten statt mindestens 25. Wer ständig Holzfäller überfällt und keine Ritter baut, gewinnt auf "leicht" 94 statt 23 von 120, auf "schwer" 4 statt 22. Einen frühen Überfall mit zwei Trupps immer mitmessen (`tests/sim/town_raid.rs`).

- **Entscheidungen nach der Aufarbeitung (2026-12-29), vom Agenten entschieden (Auftrag vom 2026-12-25):**
  - **Wissen:** Kein Nebel, beide Seiten sehen dasselbe. Reaktionszeit ist der Denktakt (5 / 2,5 / 1 s). Keine Fehlerrate, kein veraltetes Lagebild. Trefferpunkte feindlicher Gebäude bleiben tabu, Mauern sieht er in drei Stufen.
  - **Abweichungen vom Plan:** keine Einflusskarte; die Stufen unterscheidet vor allem die Größe von Siedlung und Heer, weil Reaktionszeit und Fehler die Siegquote kaum ändern. Als Gerät baut nur Quendelstein eine Ramme. Keine eigene Steinmauer: Der kleinste Ring kostet 1456 Stein.
  - **Fehdebrief:** Er kommt einmal, 30 s vor der ersten Fehde, die Frist dauert 90 s und endet beim heute frühesten Aufbruch. In der Frist sind Angriffe und Marschziele bis 16 Felder an der fremden Burg gesperrt. Wer vorher angegriffen hat oder schon dort steht, bekommt keine Frist. Spätere Angriffe werden wie heute 60 s vorher angekündigt.
  - **Abtreten:** Hebt es die Siegquote um mehr als 5 Punkte, kostet es zusätzlich 40 Münzen.
  - **Hauswahl:** eigenes Haus (Vorgabe Binsenfurt) und Gegner (Vorgabe Sturmhut, sonst wählbar oder zugelost). Häuser geben dem Spieler keine Boni.
  - **Bestehende Tests:** Keiner muss nach heutigem Wissen geändert werden. `it_does_not_turn_the_priority_on_and_off` in `town.rs` schlägt mit dem neuen Kriegsverhalten aber fehl, bis der Computer den Vorrang der Nahrung ruhiger schaltet (`CLEARLY` 4 auf 6 in `crates/sim/src/town.rs`, Aufarbeitung Abschnitt 11). Brief, Friede und Hausgewichte gelten nur in Partien mit Häusern; das Spiel startet immer so, alte Tests nicht.
  - **Gegenprüfung (2026-12-29):** Mauerstücke kosten auch ohne Beschuss Zeit; gestaffelter Abmarsch erkennt nicht geschickte Trupps an `squad.ordered`; Bewohner nur in Schritten von 8; `lesson` zählt nur Stürme. Der Heimruf des Heers bleibt wie geplant: Ständige Räuber gewinnen damit auf "mittel" 20 statt 50 von 120, beim Ausgleich beachten.
  - **Startwerte:** einstellen mit 1 200 000 bis 1 200 199, Nachweis einmalig mit 1 300 000 bis 1 300 199.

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

- **Umgesetzt (und Abweichungen vom Plan):** Computer wählt schwache Mauerstellen, verteidigt geschlossen, bricht aussichtslose Angriffe ab und überfällt auf "schwer" statt zu stürmen (`opponent.rs`, `assault.rs`, `storm.rs`). Vier Häuser über Gewichte (`houses.rs`), Fehdebrief mit Friede (`truce.rs`), Hauswahl, Wappen, Brief, Lasche und Sprüche in der Oberfläche. Anders als geplant: keine Einflusskarte, kein Lernen aus Angriffen, keine Ramme (gegen Stein 131 statt 216 Siege von 800), Abtreten kostet 40 Münzen, ab Minute 25 geht der Computer mehr Risiko ein. Auf "leicht" kommt Sturmhut nicht früher. Alle Abweichungen: Aufarbeitung, Abschnitt 15.
- **Belege:** Kein Haus über 60 % (höchstens 57,0 %; "leicht" zuletzt 55,5 %), keine Partie über 60 Minuten, alle Zahlen in `docs/demo.md`. Bildvergleich mit `DeskLetter` und `DeskStart` in 1280x720 und 1920x1080 durch Agenten; vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.
- **Learnings & Stolpersteine:** Die Bewohnerzahl gleicht Häuser am wirksamsten aus. Der Computer erkennt "angekommen" nicht am Befehl, dafür gibt es `Opponent::unsent`. Jede Regel, die Marschziele sperrt, muss auch Halten und Nichtstun prüfen. Die Oberfläche zeichnet nach Klicks sofort; das machte mehrere wackelige Browser-Tests stabil.
- **Wichtige Entscheidungen und ihre Gründe:** Häuser, Brief und Friede gelten nur in Partien mit Häusern, damit alte Tests ihre Bedeutung behalten; das Spiel startet immer mit Häusern. Der Spieler bekommt keine Boni.
- **Freigaben des Nutzers:** Am 2026-12-30 in `tests/sim/houses.rs` den Wert für Sturmhut auf "leicht" von -60 auf 0 Sekunden ("Ja, ändern").
- **Offen:** Partien enden seltener vor Minute 40 als vor diesem Task. Der Anfänger gewinnt auf "schwer" nur rund 16 %. Garbenaus Markt bringt keinen Vorteil. Ein eigenes Waffenhaus nahe der fremden Burg bildet auch im Frieden Trupps aus. Bei späteren Angriffen meldet das Spiel weiter "sagt dir Fehde an".
- **Auswirkungen auf Folge-Tasks:** In Task_17, 20, 21, 22 und 24 eingetragen.
- **Hinweise zu Tests und Befehlen:** Ausgleich messen mit `house_balance.rs` (`HOUSE_SEEDS`, `HOUSE_LEVELS`), Abtreten mit `truce.rs` (`CEDE_SEEDS`). Verbrauchte Startwerte: 1 200 000 bis 1 200 999, 1 300 000, 1 400 000, 1 500 000 und 1 600 000 (je bis +199). `ways.spec.ts:119` findet den Weg selten nicht (3 von 71 Läufen, Ursache unbekannt).
