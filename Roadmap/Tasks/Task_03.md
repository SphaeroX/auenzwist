# Task_03: Engine-Messung (Research)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_03.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Die 3D-Engine wird anhand eigener Messwerte gewählt, bevor das ganze Spiel darauf aufbaut.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_01 und Task_02 archiviert (Reihenfolge); inhaltlich unabhängig.
- **Relevantes Vorwissen:** 
  - Three.js: Nutzer berichten, WebGPURenderer brauche bei vielen Einzelobjekten etwa die doppelte CPU-Zeit von WebGLRenderer (r183): https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904. Instanzierung verringert Zeichenaufrufe und muss deshalb getrennt gemessen werden.
  - Three.js WebGPURenderer kann auf WebGL2 zurückfallen; Shader in TSL gelten für beide Wege. Für Babylon.js Compute-Funktionen ist das Rückfallverhalten nicht geklärt.
  - luma.gl bietet instanzierte animierte Figuren mit vorberechneten Clips für WebGPU und WebGL2: https://luma.gl/docs/api-reference/gltf/gltf-animated-crowd
  - Compute-Culling und Indirect Draw: https://developer.chrome.com/docs/modern-web-guidance/guides/performance/large-scene-rendering
  - WebGPU-Stand je Browser: https://github.com/gpuweb/gpuweb/wiki/Implementation-Status. Firefox auf Android fehlte zuletzt noch, daher ist WebGL2 Pflicht.

## Umfang

**Gehört dazu:**

- Messszene mit 200, 800 und 2.000 animierten Figuren, Gelände, Schatten und 300 Gebäuden
- Vergleich Three.js und Babylon.js, jeweils WebGPU und WebGL2
- Entscheidung samt Messprotokoll

**Gehört nicht dazu:**

- Spiellogik und Oberfläche
- Endgültige 3D-Modelle

## Research vorab

Vom Nutzer für diesen Task gewählt. Vor dem ersten Code (aber nach der `RUN_`-Umbenennung) wird die Theorie aufgearbeitet. Erst wenn die Aufarbeitung steht, beginnen die Umsetzungsschritte.

<!-- RESEARCH-OFFEN: Nach Abschluss der Aufarbeitung Link eintragen und diese Zeile löschen. -->

- **Zu klärende Fragen:** Welche Engine zeichnet viele instanzierte, animierte Figuren auf WebGPU und WebGL2 am günstigsten? Welche Animationsmethode braucht am wenigsten Speicher? Lohnt Compute-Culling bei 800 Figuren?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_03-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** `docs/research/…`

## Umsetzungsschritte

1. Gleiche Messszene für beide Engines unter `benchmarks/` bauen.
2. Animation über Vertex-Texturen oder vorberechnete Knochenmatrizen im Vertex-Shader umsetzen.
3. CPU- und GPU-Zeit pro Bild, 1-%-Tiefstwerte, Ladezeit, Paketgröße und Speicher aufzeichnen.
4. Auf Laptop und einem echten Mittelklasse-Handy messen; den Nutzer um das Handy-Ergebnis bitten.
5. Entscheidung mit Zahlen in `docs/architecture.md` festhalten.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Messszene startet in beiden Engines mit WebGPU und mit erzwungenem WebGL2 ohne Konsolenfehler.
- Auswertung berechnet Mittelwert und 1-%-Tiefstwert aus bekannten Beispieldaten richtig.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Messprotokoll enthält Gerät, Browser, Auflösung und Werte für jede Kombination.
- Die gewählte Lösung schafft 800 Figuren mit 60 Bildern pro Sekunde auf dem Laptop und 30 auf dem Handy, oder die Einheitenobergrenze ist mit dem Nutzer neu festgelegt.

## Offene Fragen / Annahmen

- Welches Handy als Mittelklasse-Referenz dient, beim Nutzer erfragen.
- Annahme: 800 Einheiten insgesamt pro Partie.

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
