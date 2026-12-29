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

<!-- RESEARCH-OFFEN: Nach Abschluss der Aufarbeitung Link eintragen und diese Zeile löschen. -->

- **Zu klärende Fragen:** Wie erkennt die KI lohnende Angriffspunkte einer Burg? Wie wirken Schwierigkeitsgrade ohne Rohstoffboni fair und spürbar?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_16-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** `docs/research/…`

## Umsetzungsschritte

1. Einflusskarte aus sichtbaren Einheiten berechnen.
2. Mauerschwächen bewerten und passendes Gerät wählen.
3. Angriffe sammeln, abbrechen und auswerten.
4. Häuser nur über Gewichte und Vorlieben unterscheiden.
5. Schwierigkeit über Reaktionszeit und Planungstiefe steuern, nicht über Boni.
6. Fehdebrief mit Frist, Antworten und Lasche umsetzen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- KI greift eine schwache Mauerstelle statt der stärksten an.
- Aussichtslose Angriffe werden abgebrochen.
- Schwer gewinnt gegen Leicht in mindestens 85 von 100 Läufen.
- Vor Fristende ist kein Angriff möglich.
- Ohne Antwort beginnt die Fehde genau zum Fristende.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Kein Haus gewinnt im Vergleich aller Paarungen mehr als 60 %.
- Eine Partie endet im Simulationslauf in 90 % der Fälle innerhalb von 60 Minuten.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Annahme: Grenzwerte für Siegquoten.
- Annahme aus dem Entwurf (nicht einzeln besprochen): Bis zum Ende der Frist herrscht Friede, ohne Antwort beginnt die Fehde. Ein Spieltag dauert 30 Sekunden.
- Mit dem Nutzer klären: Was bewirkt "Weiden abtreten"? Der Entwurf nennt nur den Knopf.

## Notizen zu diesem Task

- **Aus Task_04 (2026-12-25):** Fehde-Ankündigung und drei Schwierigkeitsgrade bestehen vereinfacht. "schwer" gewinnt gegen den geübten Aufbauer in rund der Hälfte der Partien; Messwerte in `docs/demo.md`.

- **Aus Task_07 (2026-12-25):** Länder bieten bis zu 4 Startplätze, es spielen aber nur zwei Häuser. Häuser 3 und 4 haben auf der Karte graue Fahnen, Wege führen nur zu den ersten zwei Burgen.

- **Aus Task_11 (2026-12-27):** Zieht ein Heer auf 256 Feldern im selben Takt los, dauert dieser Takt bis 151 ms. Der Computer sollte seine Trupps nacheinander losschicken.

- **Aus Task_12 (2026-12-28):** Ritter zu Pferd bleiben in gemischten Heeren schwach (bestes Heer mit ihnen Rang 35 von 61). 250 Trefferpunkte und 180 % gegen Schildknechte brächten Rang 19; die festen Werte in `war_layout.rs` und `sim-war.test.ts` müssten dann mit. Der Computer sollte ihr Tempo nutzen.

- **Aus Task_13 (2026-12-28):** Angreifer wählen den billigsten Weg, feindliche Stücke zählen darin nach ihren Trefferpunkten; Lücken werden also schon genutzt. Der Computer besetzt eigene Mauern noch nicht mit Schützen und baut keine Steinmauer.

- **Aus Task_14 (2026-12-28):** Der Computer greift feindliches Gerät an, baut aber keines, wirft nichts und schaltet keine Steine ein. Am stärksten sind gemischte Verteidiger, bloße Leitern am schwächsten (26 bis 38 % Siege). Stürme ohne Gerät mit Schützen und Spießen gewinnen 64 bis 73 % und sind schnell vorbei.

- **Aus Task_15 (2026-12-29):** Offene Schieflagen (Agentenmessung): Auf "schwer" gewinnt der Spieler mit Sorge um das Volk 56 %, dazu mit Markt 62 % statt rund 40; auf "mittel" 89 und 93 % statt 75 bis 80. Der Anfänger gewinnt auf "schwer" nur 17 %. Mauern helfen auf "mittel" nicht. Partien sind im Median kurz: "leicht" 17 bis 19, Aufbauer auf "mittel" 21 bis 22 Minuten statt mindestens 25. Wer ständig Holzfäller überfällt und keine Ritter baut, gewinnt auf "leicht" 94 statt 23 von 120, auf "schwer" 4 statt 22. Einen frühen Überfall mit zwei Trupps immer mitmessen (`tests/sim/town_raid.rs`).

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
