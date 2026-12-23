# Task_05: Deterministischer Simulationskern (Research)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_05.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Gleicher Startwert und gleiche Befehle ergeben in jedem Browser exakt denselben Spielstand. Darauf beruhen Multiplayer, Wiederholungen und Speichern.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_04 archiviert.
- **Relevantes Vorwissen:** 
  - Grundrechenarten sind nach IEEE 754 festgelegt, `Math.sin` und `Math.cos` weichen je nach Engine-Version ab: https://codeberg.org/perplexdotgg/bounce/issues/8 und https://macwright.com/2020/02/14/math-keeps-changing
  - Fixkomma statt Gleitkomma empfiehlt auch ein GDC-Vortrag von 2024: https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Pollard_Bradley_CrossPlatformDeterminism+2024-03-26+09.34.19.pdf
  - Vorschlag: Positionen als Ganzzahl in 1/1024 Feld. Bei 256 Feldern Kantenlänge passen quadrierte Abstände sicher in `i64`.
  - Der Kern entsteht in Rust (Entscheidung des Nutzers). Produkte zweier `i32` in `i64` rechnen; Überlauf muss in Debug und Release gleich behandelt werden.
  - `HashMap` hat in Rust eine zufällige Reihenfolge; für alles Spielrelevante `Vec` oder `BTreeMap` nutzen.

## Umfang

**Gehört dazu:**

- Fester Takt von 10 Schritten pro Sekunde, Anzeige interpoliert
- Befehlswarteschlange, Zufallsgenerator mit Startwert, Prüfsumme
- Speichern, Laden und Wiederholung aus Befehlen

**Gehört nicht dazu:**

- Netzwerk (Task_23)
- Spielinhalte

## Research vorab

Vom Nutzer für diesen Task gewählt. Vor dem ersten Code (aber nach der `RUN_`-Umbenennung) wird die Theorie aufgearbeitet. Erst wenn die Aufarbeitung steht, beginnen die Umsetzungsschritte.

<!-- RESEARCH-OFFEN: Nach Abschluss der Aufarbeitung Link eintragen und diese Zeile löschen. -->

- **Zu klärende Fragen:** Wie gelangen Zustandsdaten mit wenig Kopieraufwand aus WebAssembly zur Anzeige? Welches Zahlenformat und welche sicheren Wertebereiche? Welche Prüfsumme ist schnell genug für jeden zweiten Takt auf dem Handy?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_05-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** `docs/research/…`

## Umsetzungsschritte

1. Datenhaltung und Zahlenformat nach dem Research festlegen.
2. Taktgeber mit Pause und Geschwindigkeit 1x, 2x, 4x bauen.
3. Befehle mit Zieltakt und stabiler Sortierung verarbeiten.
4. Zufallsgenerator und Winkeltabellen aus Ganzzahlen umsetzen.
5. Prüfsumme je Teilsystem und Zustandsvergleich für die Fehlersuche ergänzen.
6. Clippy-Regel `float_arithmetic` aus der Workspace-Konfiguration für `crates/sim` aktivieren und `HashMap` über `disallowed-types` sperren.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Zwei Läufe mit 10.000 Takten liefern dieselbe Prüfsumme.
- Speichern und Laden mitten im Lauf ändert das Ergebnis nicht.
- Derselbe Lauf ergibt in Chromium, Firefox und WebKit dieselbe Prüfsumme.
- Eine absichtlich eingebaute Abweichung wird mit Takt und Teilsystem gemeldet.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Browserübergreifender Prüfsummen-Test läuft automatisch in GitHub Actions.
- Die Lint-Regel schlägt bei einem Verstoß an.

## Offene Fragen / Annahmen

- Annahme: 10 Takte pro Sekunde reichen für ein flüssiges Bild mit Interpolation.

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
