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
  - Echtzeitprobe aus Task_01 mit Three.js 0.188 (WebGL2, 1600 x 900, stehendes Bild): 1,58 Mio. Dreiecke und 240 Zeichenaufrufe im Bild, mit Schatten 2,57 Mio. und 473. RTX 4080 Laptop 2,7 ms, Intel UHD 148 ms je Bild. Ohne starke Vereinfachung ist die Szene auf einfacher Grafik nicht spielbar.
  - Startwerte für Entfernungsstufen und Dreiecke: `docs/design/auenzwist-design-system/components/WorldFigures/README.md`. Gemessene Werte dort und im Artefakt nachtragen.
  - Three.js: Nutzer berichten, WebGPURenderer brauche bei vielen Einzelobjekten etwa die doppelte CPU-Zeit von WebGLRenderer (r183): https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904. Instanzierung verringert Zeichenaufrufe und muss deshalb getrennt gemessen werden.
  - Three.js WebGPURenderer kann auf WebGL2 zurückfallen; Shader in TSL gelten für beide Wege. Für Babylon.js Compute-Funktionen ist das Rückfallverhalten nicht geklärt.
  - luma.gl bietet instanzierte animierte Figuren mit vorberechneten Clips für WebGPU und WebGL2: https://github.com/visgl/luma.gl/blob/master/docs/packages/engine/gltf/gltf-crowd-usage.md (alter Link führte auf 404)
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

- **Zu klärende Fragen:** Welche Engine zeichnet viele instanzierte, animierte Figuren auf WebGPU und WebGL2 am günstigsten? Welche Animationsmethode braucht am wenigsten Speicher? Lohnt Compute-Culling bei 800 Figuren?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_03-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** [docs/research/Task_03-engine-measurement.md](../../docs/research/Task_03-engine-measurement.md)

## Umsetzungsschritte

Einzelheiten und Zahlen stehen in der Aufarbeitung, Abschnitte 6 bis 8.

1. Auswertung und engine-neutrale Szenenbeschreibung unter `benchmarks/` bauen, zuerst die Tests nach Abschnitt 8.
2. Je einen Adapter für Three.js und Babylon.js bauen. Animation über dieselbe vorberechnete Knochentextur im Vertex-Shader; keine Vertex-Texturen, kein Compute-Culling.
3. Standbilder aller vier Kombinationen vergleichen, erst dann messen.
4. CPU-Zeit und Bildzeit in der sRGB-Ausgabe des Spiels, in getrennten Läufen GPU-Zeit, dazu 1-%-Tiefstwert, Ladezeit, Paketgröße und Speicher aufzeichnen.
5. Am Laptop auf Intel UHD (gewertet) und RTX 4080 (nur berichtet) nach Messplan messen.
6. Engine nach den vorab festgelegten Kriterien (Abschnitt 7) wählen. Wird das Ziel verfehlt, die Sparleiter messen und den Nutzer fragen, bevor die Einheitenobergrenze sinkt.
7. Entscheidung mit Zahlen in `docs/architecture.md` festhalten, gemessene Werte im WorldFigures-README und im Artefakt nachtragen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Messszene startet in beiden Engines mit WebGPU und mit erzwungenem WebGL2 ohne Konsolenfehler.
- Auswertung berechnet Mittelwert und 1-%-Tiefstwert aus bekannten Beispieldaten richtig (Fälle A bis E der Aufarbeitung).
- Pose zu festen Bildern, Speicherformeln, Dreieckszahlen, Zufallsfolge und Sichtbarkeit stimmen mit den Testorakeln überein.
- Ein falscher Grafikweg oder eine falsche GPU macht den Lauf ungültig.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Messprotokoll enthält Gerät, GPU, Browser, Auflösung und Werte für jede Kombination. Nicht messbare Werte sind als solche gekennzeichnet.
- Die Engine ist nach den vor der Messung festgelegten Kriterien gewählt.
- Die gewählte Lösung schafft 800 Figuren mit 60 Bildern pro Sekunde auf dem Laptop, oder die Einheitenobergrenze ist mit dem Nutzer neu festgelegt. Als Laptop zählt die Intel UHD; die RTX 4080 wird zusätzlich berichtet. Maßstab am Laptop ist die Engpasszeit aus CPU und GPU von höchstens 16,7 ms (Aufarbeitung 7.3), weil die gezeigte Bildrate vom Monitor abhängt.

**Bewertung am 2026-12-24:**

- **Messprotokoll: erfüllt.** `benchmarks/results/protocol.md`. Verworfene Kombinationen sind dort als ungültig aufgeführt.
- **Wahl nach den Kriterien: nur mit Abweichung erfüllt.** Der Zelle WebGPU mit 800 Figuren fehlen gültige Läufe von Three.js, formal gibt es deshalb keine Entscheidung. Babylon.js gewinnt aber auf jedem nach 7.2 zulässigen Weg. Begründung: Aufarbeitung, Abschnitt 11.
- **800 Figuren auf der Intel UHD: nach dem Maßstab aus 7.3 erfüllt,** mit Sparstufe 2 auf WebGL2 (14,67 ms, ein Lauf). Gezeigt wurden rund 51 Bilder/s, nicht 60. Ohne Sparstufe wird das Ziel verfehlt (GPU-Zeit 18,27 ms; wegen der Gegenprobe zählt dort die Bildzeit, 23,90 ms). WebGPU schafft es erst ohne Schattenkarte.

## Offene Fragen / Annahmen

- Annahme: 800 Einheiten insgesamt pro Partie. Sie bleibt nach der Messung bestehen.

## Notizen zu diesem Task

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

- **Leistungsmodus (Nutzer, 2026-12-23):** "Laptop nicht auf Vollgas sondern Unterhaltungsmodus". Gemessen wird im Unterhaltungsmodus des Schenker KEY 17 Pro (i9-13900HX), Windows-Energieschema "Ausbalanciert", am Netzteil. Den Modus stellt der Nutzer ein; er ist nicht auslesbar und muss im Messprotokoll stehen.
- **Messung 1 (2026-12-24, Rohdaten in `benchmarks/results/`): Intel-Teil mit vielen verworfenen Läufen.** Der Laptopdeckel war zu, die Intel UHD gab über den externen Monitor an der RTX aus (`--allow-foreign-monitor`, Entscheidung des Agenten). Unterhaltungsmodus: Der Nutzer hat am 2026-12-24 nach der Messung bestätigt, dass er an ist; für die Dauer der Messung selbst ist er nicht belegt.
  - WebGPU: 60 Versuche (mit der Sparleiter 65) fielen durch die Taktregel (6.4), alle auf der Intel UHD. Alle Versuche von Three.js mit 800 Figuren sind darunter. Die Bildwiederholung war laut Windows vor und nach jedem Lauf gleich (10 ms), und die Werte der verworfenen Läufe streuen kaum. Vermutete Ursache: Bildausgabe über die zweite GPU.
  - WebGL2, 800 Figuren: GPU-Zeit Three.js 20,98 ms, Babylon.js 18,27 ms (13 % weniger). Die Bildzeit liegt mehr als 15 % über `dt_soll`, deshalb zählt nach 7.2 die Bildzeit: 26,51 gegen 23,90 ms (9,86 %), also unentschieden. Der Kopierschritt kann diesen Ausgang verursacht haben.
  - WebGPU, 800 Figuren (Three.js nur aus verworfenen Läufen): GPU-Spanne 28,98 gegen 21,12 ms, Summe der Durchgänge aber 22,48 gegen 20,82 ms. Bei Three.js liegen rund 6,5 ms Lücke zwischen den Durchgängen. Ob das Warten auf die Ausgabe ist, ist ungeklärt.
  - **Richtigstellung:** Hier stand "Je nach Kennwert gewinnt eine andere Engine". Das war falsch. Je nach Kennwert ist die WebGPU-Zelle ein Sieg für Babylon.js oder unentschieden, nie ein Sieg für Three.js. Nach den Regeln aus 7.2 gewinnt Babylon.js über Stichfolge 2 oder 3.
  - Die geplante Wiederholung am eingebauten Display entfällt. Der Nutzer hat sie am 2026-12-24 übersprungen ("Überspringe und fahre Fort").
  - RTX 4080: alle Läufe gültig, beide Engines am Deckel von 100 Bildern/s.
  - Beide Engines verfehlen auf der Intel UHD das Ziel von 16,7 ms bei 800 Figuren. Die Sparleiter ist gemessen: Mit Stufe 2 auf WebGL2 reicht es (14,67 ms).

**Nur noch Laptop (Nutzer, 23.12.2026):** Handymessung und Dauerlauf entfallen, siehe `Roadmap/README.md`, "Geräte". Gewertet werden zwei Zellen: Intel UHD mit WebGPU und mit WebGL2, je 800 Figuren. Messplan und Kriterien sind in der Aufarbeitung (6 und 7) vor der ersten Vergleichsmessung angepasst.

**Abweichungen durch die Research (23.12.2026), dem Nutzer vor dem Code mitteilen:**

- Die Animation ist auf vorberechnete Knochenmatrizen festgelegt. Vertex-Texturen brauchen rund den 50-fachen Speicher.
- Als normaler Laptop zählt die Intel UHD. Nach grober Umrechnung der Echtzeitprobe sind 60 Bilder pro Sekunde dort unsicher.
- Neu sind Reihen mit 300 einzelnen Gebäuden, mit linearer Ausgabe und mit Kantenglättung sowie eine Sparleiter.
- Die Engine-Wahl nutzt die sRGB-Ausgabe, die das Spiel bekommt. Der klassische `WebGLRenderer` von Three.js zählt nicht.
- Am Laptop gilt 60 Bilder pro Sekunde als erreicht, wenn CPU und GPU je Bild höchstens 16,7 ms brauchen.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [x] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [x] Alle Akzeptanzkriterien erfüllt (die Engine-Wahl mit benannter Abweichung, siehe dort), Tests liegen permanent in `tests/` und laufen grün
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

- **Umgesetzt (und Abweichungen vom Plan):** Messszene, je ein Adapter für Three.js und Babylon.js, Treiber und Auswertung unter `benchmarks/`. Gewählt ist Babylon.js 9.40.0. Abweichungen: Ausgabe der Intel UHD über den fremden Monitor, 65 von der Taktregel verworfene WebGPU-Versuche, Wiederholung vom Nutzer übersprungen. Die gemessenen Werte stehen lokal im WorldFigures-README, im Design-Artefakt fehlen sie noch, weil dieser Abschluss ohne Hochladen lief.
- **Learnings & Stolpersteine:**
  - Die Intel UHD ist der Engpass, nicht die CPU: Der Hauptthread braucht bei 800 Figuren und gebündelten Gebäuden im Median höchstens rund 1 ms je Bild (300 einzelne Gebäude: 1,2 bis 2,1 ms), die GPU 18 bis 29 ms.
  - WebGL2 war auf der Intel UHD schneller als WebGPU. "WebGPU zuerst" gilt dort nicht.
  - Läuft die Bildausgabe über eine andere GPU als die gemessene, passen WebGPU-Bildzeiten oft nicht zum Raster des Monitors. Für künftige Messungen das eingebaute Display nutzen.
  - Schatten und Pixel kosten am meisten, ferne Figuren wenig.
- **Wichtige Entscheidungen und ihre Gründe:** Babylon.js, weil es auf der Intel UHD weniger GPU-Zeit braucht; der Vorsprung ist knapp und kostet rund 270 kB mehr Paket. Standard für einfache Grafik: WebGL2, 1200 x 675, Schattenkarte 1024 nur für nahe Figuren. 800 Einheiten bleiben. Zahlen: `docs/architecture.md`, "3D-Engine".
- **Auswirkungen auf Folge-Tasks:** Task_11 (CPU-Budget), Task_12 (Darstellung der Trupps, Reiter ungemessen) und Task_17 (Grafikstufen, Messung im echten Spiel) sind angepasst. Für Texturen, Wasser und Effekte bleiben auf einfacher Grafik nur rund 2 ms GPU-Zeit.
- **Hinweise zu Tests und Befehlen:** `npx vitest run benchmark-` prüft Szene, Statistik und Entscheidungsregeln. Die Playwright-Projekte `benchmark-uhd` und `benchmark-rtx` brauchen die echten GPUs und liefen beim Abschluss nicht erneut. `npm run bench:report` erzeugt nur das Protokoll neu und misst nichts; es meldet weiter "Keine Entscheidung".
