# Task_23: Online 1 gegen 1 (Research)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_23.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Zwei Spieler erleben dieselbe Partie synchron und merken von der Technik nichts.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_22 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskMenuOnline`, `PhoneMenuOnline`, `PhonePortraitOnline`, `States` (Verbindung verloren). Texte: `docs/design/screens/CONTROLS.md`, Abschnitte 4.5 und 4.6.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Online gibt es weder Pause-Knopf noch Tempo noch "Speichern"; Menü und Hochformat halten die Partie nicht an (Speichern: Nutzer, 2026-12-23).
  - Gleichtaktverfahren: nur Befehle übertragen. Klassisches Vorbild nutzt 200 ms lange Runden und führt Befehle zwei Runden später aus: https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond
  - Suche nach Abweichungen ist der größte Aufwand des Verfahrens: https://beyond-all-reason.github.io/spring/articles/netcode-overview
  - Browser bremsen Tabs im Hintergrund; die Simulation läuft deshalb im Worker.
  - Alle Rechner kennen den vollen Spielstand. Verborgene Informationen sind so nicht gegen Manipulation geschützt.

## Umfang

**Gehört dazu:**

- Rundenvergabe über das Lobby-Objekt
- Anpassbare Verzögerung
- Prüfsummenvergleich und Fehlerbericht
- Automatisches Warten bei Aussetzern mit der Karte "Verbindung verloren"; der Satz zur Übernahme nach 90 Sekunden kommt erst mit Task_24

**Gehört nicht dazu:**

- Mehr als zwei Spieler und Wiedereinstieg (Task_24)
- Schutz gegen Manipulation

## Research vorab

Vom Nutzer für diesen Task gewählt. Vor dem ersten Code (aber nach der `RUN_`-Umbenennung) wird die Theorie aufgearbeitet. Erst wenn die Aufarbeitung steht, beginnen die Umsetzungsschritte.

<!-- RESEARCH-OFFEN: Nach Abschluss der Aufarbeitung Link eintragen und diese Zeile löschen. -->

- **Zu klärende Fragen:** Welche Rundenlänge und Verzögerung passen zu WebSocket über TCP? Wie lassen sich Nachrichten sparen, ohne dass Runden stocken? Welche Prüfsummenhäufigkeit ist auf dem Laptop bezahlbar?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_23-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** `docs/research/…`

## Umsetzungsschritte

1. Runden zu je zwei Takten einführen.
2. Befehle ordnen, bestätigen und verteilen.
3. Sofortige Anzeige-Rückmeldung geben, bevor der Befehl wirkt.
4. Verzögerung an die Verbindung anpassen.
5. Prüfsummen regelmäßig vergleichen; bei Abweichung anhalten und Bericht speichern.
6. Netztest mit künstlicher Verzögerung und Ausfällen bauen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Partie von 30 Minuten bleibt bei 150 ms Verzögerung und Schwankungen synchron.
- Chromium gegen WebKit und Firefox bleibt synchron.
- Künstliche Abweichung wird innerhalb von 2 Sekunden erkannt.
- Doppelte oder verspätete Befehle ändern nichts.
- Pause-, Tempo- und Speicherbefehle werden online abgelehnt.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Gemessene Anfragen pro Partie passen zur Rechnung aus Task_22.
- Befehle geben unter 100 ms sichtbare Rückmeldung.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Annahme: Manipulation wird bei einem kostenlosen Spiel ohne Rangliste zunächst hingenommen.

## Notizen zu diesem Task

- **Aus Task_05 (2026-12-25):** `schedule` nimmt Befehle mit Zieltakt an und `firstDivergence` nennt Takt und Teilsystem. Es fehlen die Worker-Nachrichten für beides. Die Zahl wartender Befehle je Spieler begrenzen, bisher ist nur der Vorlauf auf 3.000 Takte begrenzt. Prüfsummen kosten rund 0,02 ms bei 800 Soldaten (Agentenmessung).

- **Aus Task_12 (2026-12-28):** Die Formation lässt sich ohne Wartezeit in jedem Takt wechseln; ein Skript hat davon einen klaren Vorteil. Vor dem Spiel gegen Menschen eine Umstellzeit von 2 bis 3 Sekunden einbauen (neues Zustandsfeld, Anzeige).

- **Aus Task_13 (2026-12-28):** Torstellungen wirken sofort und ohne Sperrzeit. Gegen den Computer ist das entschärft, gegen Menschen prüfen.

- **Aus Task_14 (2026-12-28):** Steine, Werfen und Löschen wirken sofort beim Befehl; im Bild fliegt der Krug noch. Gegen Menschen prüfen, ob das unfair wirkt.

- **Aus Task_17 (2026-12-31):**
  - **Kein `SaveKeeper` in Online-Partien** (`app.ts`, `begin`): kein Sichern je Minute, beim Verbergen und beim Verlassen. Auch "Speichern", "Als Datei sichern" und "Partie fortsetzen" fehlen dort.
  - **`Sim::prove` ist nur für Einzelpartien:** Es lehnt wartende Befehle, Partien ohne Computer und Befehle des Computers ab.
  - **Marktrechte brauchen den Fehdebrief,** den der Computer schreibt (`are_rights_open`). Zwischen zwei Menschen gäbe es sie heute nie; festlegen, wann sie dort beginnen.

- **Aus Task_18 (2027-01-01), Forschung:** Alle Wirkungen der Forschung laufen über Befehle und sind deterministisch geprüft, auch in Firefox und WebKit. Fallgatter und Lanzenangriff wirken sofort; gegen Menschen prüfen, ob das fair ist. `Sim::prove` lehnt Partien mit zwei Computern ab. Einige Stufen (Einschließung, Spießwall, Rüstmeister) sind nie gegen einen Gegner gemessen, der sie klug nutzt.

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
