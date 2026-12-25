# Task_03: Engine-Messung – Theorie und Messplan

Stand: 24.12.2026, Ergebnis in Abschnitt 11. Versionen: `three` 0.188.0, `@babylonjs/core` 9.40.0, Chrome und Edge 159.

Kennzeichnung: **[G]** Quelle gelesen, **[S]** nur Suchtreffer, **[T]** selbst auf dem Laptop getestet, **[R]** eigene Rechnung oder Festlegung, **[U]** ungeprüfte Annahme. Links stehen in Abschnitt 9.

**Änderung am 23.12.2026, vor der ersten Vergleichsmessung:** Gemessen wird nur noch am Laptop. Grund ist die Entscheidung des Nutzers, das Spiel für den Computer zu bauen und das Handy wegzulassen (`Roadmap/README.md`, "Geräte"). Messplan (6) und Kriterien (7) sind angepasst. Aussagen zum Handy in den Abschnitten 1 bis 5 und 9 sind nur noch Hintergrund.

## 1. Antworten auf die drei Fragen

1. **Welche Engine zeichnet viele animierte Figuren am günstigsten?** Aus Quellen nicht entscheidbar. Es gibt keinen gefundenen Vergleich mit 800 Figuren samt Schatten auf Adreno 650 oder Intel UHD. Beide Engines können den nötigen Weg auf WebGPU und WebGL2: Instanzen plus Knochentextur im Vertex-Shader. Die Messung entscheidet (Abschnitte 6 und 7).
2. **Welche Animationsmethode braucht am wenigsten Speicher?** Vorberechnete Knochendaten. Bei 180 Bildern und 24 Knochen sind es 0,07 bis 0,28 MiB je Truppentyp, bei einer Vertex-Animation-Textur rund 14,4 MiB [R]. Alle Entfernungsstufen teilen sich dieselbe Knochentextur.
3. **Lohnt Compute-Culling bei 800 Figuren?** Voraussichtlich nicht. CPU-Culling samt Stufenwahl und Kopieren dauerte auf dem Laptop 0,012 ms je Bild [T], für das Handy sind rund 0,1 ms geschätzt [U]. Mehr CPU-Zeit kann Compute-Culling nicht sparen, und WebGL2 bräuchte einen zweiten Codeweg. Neu prüfen, wenn das Culling bei 2.000 Figuren über 0,5 ms liegt.

## 2. Modell und Formeln

| Größe | Formel | Einheit |
| --- | --- | --- |
| Bildzeit | `dt_i = t_i − t_(i−1)`, `t` ist der Zeitstempel von `requestAnimationFrame` | ms |
| Mittlere Bildrate | `1000 · N / Σ dt_i` | Bilder/s |
| 1-%-Tiefstwert | `k = max(1, ceil(N/100))`, `1000 · k / Σ` der `k` längsten `dt` | Bilder/s |
| Engpasszeit | `t_B = max(t_CPU, t_GPU)`, jeweils Median | ms |
| Erwartete Bildzeit bei fester Bildwiederholung `T0` | `dt_soll = ceil(t_B/T0) · T0`, ohne gepufferte Bilder | ms |
| Knochentextur | `B_tex · F · b` | Byte |
| Vertex-Animation-Textur | `V · F · b` | Byte |
| Dreiecke je Bild | `Σ_Stufe n · D`, Haupt- und Schattendurchgang addiert | Dreiecke |
| Texelzugriffe je Durchgang | `Σ_Stufe n · V · E · 4` (4x4-Matrix) | Zugriffe |

`N` Zahl der Bildzeiten, `F` Summe aller Clipbilder, `B_tex` Matrizen je Zeile, `b` Byte je Eintrag, `V` Vertices, `E` Knocheneinflüsse, `n` Figuren, `D` Dreiecke.

- `t_B` nimmt an, dass CPU und GPU überlappend arbeiten. Arbeit im GPU-Prozess des Browsers fehlt darin; die Gegenprobe in 7.2 fängt das ab.
- Bildzeiten rasten auf Vielfache von `T0` ein. Beispiel: 12 ms Arbeit ergeben bei 100 Hz 20 ms, bei 240 Hz 12,5 ms. Puffert der Browser Bilder, mischen sich benachbarte Vielfache, und der Mittelwert liegt darunter. Deshalb zählt am Laptop `t_B` und nicht die Bildrate.
- Der Median von `dt` springt in Stufen von `T0`. Bei Bildzeiten zählt darum der Mittelwert `Σ dt / N`, der Median wird nur berichtet.

## 3. Varianten

| Variante | Vorteil | Nachteil | Rolle |
| --- | --- | --- | --- |
| **4x4-Matrix, float32, Bild abgerundet** (Babylons eingebauter Weg) | in Babylon mit Schatten für GLSL und WGSL vorhanden [G]; in Three.js einfach nachzubauen | 4 Zugriffe je Einfluss, keine Zwischenbilder | **Hauptvergleich** |
| Quaternion + Verschiebung, float16, zwei Bilder gemischt | 1/4 des Speichers, flüssiger | in beiden Engines eigener Shader; in Babylon auch für den Schatten | später, nur in der gewählten Engine |
| Vertex-Animation-Textur | 1 bis 2 Zugriffe je Vertex | rund 50-facher Speicher, eigene Textur je Stufe, bei 4.000 Vertices breiter als die garantierten 2.048 Texel in WebGL2 [G] | verworfen |
| `AnimationMixer` bzw. Skelett je Figur | bequem | 1.024 Figuren im Meshlet-Beispiel von PR 35693, Stand ohne den PR (M4, 1280 x 720, Schatten an): 10,9 bis 11,0 Bilder/s mit je einem Mixer, 23,2 bis 24,3 mit 48 geteilten Posen [G]. Rund die Hälfte der Bildzeit entfällt also auf die Einzelanimation, der Rest auf das Zeichnen | verworfen |
| Compute-Skinning | Schatten nutzt dasselbe Ergebnis | nur WebGPU; rund 38 MB bei 800 x 1.500 Vertices | verworfen |
| Compute-Culling, Indirect Draw | spart CPU bei sehr vielen Objekten | nur WebGPU, zweiter Codeweg | verworfen für Task_03 |

**Wege von Three.js:** `WebGPURenderer` mit WebGPU und mit `forceWebGL: true`. Der klassische `WebGLRenderer` braucht eigenes GLSL und ein eigenes Tiefenmaterial. Er wäre ein zweiter Shaderweg neben TSL. In der Wahl zählt für Three.js deshalb nur `WebGPURenderer`; der klassische Renderer wird nicht gemessen.

**Babylon Lite** scheidet aus: kein WebGL2 [G].

## 4. Gewählter Ansatz

Beide Engines bekommen **dieselbe Knochentextur und dieselbe Shader-Rechnung**. Babylon nutzt seinen eingebauten Weg, Three.js bildet ihn in TSL nach. So werden Engines verglichen, nicht Animationsverfahren. Babylons Weg ist das gemeinsame Maß, weil er dort ohne eigenen Schattenshader läuft.

Im Quelltext von Babylon 9.40.0 nachgelesen [G], für die Umsetzung entscheidend:

- **Platzhalter-Skelett nötig.** Mehr als ein Einfluss wirkt nur, wenn das Mesh ein `skeleton` hat. Ohne Skelett ist `NUM_BONE_INFLUENCERS` 0, und der Shader rechnet nur mit dem ersten Einfluss. Das Bild wäre falsch und zu billig. `numBoneInfluencers` je Stufe setzen.
- **Schleifenregel.** Nach dem ersten Durchlauf springt Babylon auf Bild 1 statt 0. Umgehung: `manager.time = 0` lassen und die fertige Bildnummer je Figur als Versatz übergeben. Die Bildwahl liegt damit im gemeinsamen Code.
- **Schattenkarte.** Babylon legt neben der Tiefentextur immer eine Farbtextur an. Das gehört zu den Kosten der Engine und wird beim Speicher ausgewiesen.

Three.js: normales `Mesh` mit `count` und eigenen Instanzattributen. Die Verformung kommt in `positionNode`, der Schattendurchgang übernimmt sie [G]. Normalen müssen mitgedreht werden.

## 5. Gültigkeitsgrenzen und Fallstricke

**Was die Messung nicht belegt**

- Kosten echter Modelle: UV-Nähte erhöhen die Vertexzahl, dazu kommen Texturen und PBR-Material.
- Reiter (doppelte Dreieckszahl), Wasser, Partikel, Oberfläche, Simulation, Netzwerk.
- Handys, Tablets und andere Geräte, Firefox, Safari, iPhone, Mali-GPUs, spätere Engine-Versionen.
- Szenen mit vielen verschiedenen Einzelobjekten. Dazu gibt nur die Reihe mit 300 einzelnen Gebäuden einen Hinweis.
- Entwicklungsaufwand und Langzeitpflege.
- Kosten des klassischen `WebGLRenderer` von Three.js.
- Kleine Unterschiede: unter 10 % oder bei überlappenden Spannen gilt "kein Unterschied".

**Fallstricke**

- **Stiller Rückfall.** Beide Engines können ohne Abbruch auf WebGL2 wechseln. Den aktiven Weg prüfen und bei Abweichung abbrechen. Babylon direkt über `WebGPUEngine` bzw. `Engine` erzeugen, nicht über `EngineFactory`.
- **Zusatzdurchgang in Three.js.** Bei sRGB-Ausgabe zeichnet `WebGPURenderer` erst in ein Zwischenbild (Voreinstellung float16) [G]. Es entsteht bei jeder Farbraumwandlung, mit MSAA wird es mehrfach abgetastet. Das Spiel braucht sRGB, also zählt dieser Weg in der Wahl. Babylons `StandardMaterial` rechnet im Gammaraum und schreibt direkt ins Bild [G]. Die lineare Ausgabe von Three.js läuft nur als erklärende Reihe L. Tonemapping ist überall aus.
- **Löschdurchgang in Babylon.** Auf WebGPU löscht Babylon Farbe und Tiefe der Zeichenfläche zuerst in einem eigenen Durchgang ohne Zeichenaufruf, zeichnet dann den Schatten und öffnet das Hauptbild mit `load` erneut [T]. Three.js löscht direkt im Hauptdurchgang. Die GPU-Sonde zählt den leeren Durchgang mit. Auf WebGL2 löscht Babylon ebenfalls vor dem Schatten, dort ohne eigenen Durchgang. Das ist normales Verhalten der Engine und zählt wie der Zusatzdurchgang von Three.js zu ihren Kosten.
- **Voreinstellungen von Babylon.** Linkshändig (`useRightHandedSystem = true` setzen), CSS-Pixel statt Gerätepixel, MSAA 4x auf WebGPU. `doNotSyncBoundingInfo = true` und `alwaysSelectAsActiveMesh = true` setzen.
- **Schattenfilter sind verschieden.** Deshalb überall eine Probe: `BasicShadowMap` und `FILTER_PCF` mit `QUALITY_LOW`. Three.js setzt dabei `NearestFilter`, Babylon legt die Tiefentextur bilinear an und mischt 2x2 Texel [G]. Angleichen: in Babylon `getShadowMap().createDepthStencilTexture(...)` mit gleicher Vergleichsfunktion und `bilinearFiltering = false` erneut aufrufen [U, nicht ausgeführt]. Gelingt das nicht, weichere Kanten in Babylon zulassen und nennen.
- **Vergleich im Shader auf Android.** Three.js schaltet den Hardware-Texturvergleich nur im WebGPU-Weg auf Android ab und vergleicht dort per `step()`; WebGL2 ist nicht betroffen [G].
- **Seite und Bias im Schatten.** Three.js zeichnet einseitige Materialien ohne `shadowSide` mit der Rückseite in die Schattenkarte, Babylon ohne `forceBackFacesOnly` mit der Vorderseite [G]. Festlegung: Vorderseite, also `shadowSide = FrontSide`. Der Bias hat in beiden Engines umgekehrtes Vorzeichen; gleiche Wirkung einstellen und am Standbild prüfen.
- **Glanz in Babylon.** Ein schwarzes `specularColor` am Material genügt nicht: `SPECULARTERM` wird aktiv, sobald ein Licht `specular` ungleich Schwarz hat [G]. `light.specular` bei beiden Lichtern auf Schwarz setzen und prüfen, dass `SPECULARTERM` in den Shader-Defines fehlt.
- **WebGPU-Funktionsstufe.** Three.js fragt den Adapter mit `featureLevel: 'compatibility'` an, Babylon reicht nur die eigenen Optionen durch [G]. In Babylon denselben Wert setzen, sonst kann nur eine Engine starten. Aktive Stufe speichern. In der Stufe `compatibility` schaltet Three.js MSAA ab [G]; Reihe M entfällt dort.
- **Vertexpuffer.** WebGPU garantiert 8. Matrix, Bildnummer und Farbe je Figur sparsam bündeln.
- **GPU-Wahl.** `powerPreference` wirkt unter Windows bei WebGPU nicht. Der Startschalter `--use-adapter-luid=0,<LUID>` stellte WebGL2 und WebGPU gemeinsam um [T, nur headless]. Ohne Schalter lief Chrome hier auf der RTX 4080 [T], obwohl die Chrome-Doku für Laptops meist die integrierte GPU nennt [G].
- **Monitor und GPU.** Laut Windows treibt die Intel UHD eine Anzeige mit 2560 x 1440 bei 240 Hz, die RTX 4080 eine mit 3440 x 1440 bei 100 Hz [T, 23.12.2026]. Zeichnet eine GPU für den Monitor der anderen, kommt ein Kopierschritt dazu, der in `dt` steckt, aber nicht in `t_B`.
- **GPU-Zeit ist je Engine anders definiert.** Three.js: Beginn des ersten bis Ende des letzten Durchgangs. Babylon: Zeitstempel um das ganze Bild, dazu jeder Durchgang. Deshalb eine eigene Sonde (Abschnitt 6.5).
- **Rundung.** Chrome rundet WebGPU-Zeitstempel ohne Entwicklerschalter; gemessen wurden Vielfache von 65.536 ns [T], die Doku nennt 100 µs [G].
- **WebGL2 am Handy.** GPU-Zeit ist ohne Browser-Flag nicht verfügbar [G]. Als `null` speichern, nicht als 0.
- **`performance.now()`** löst nur mit Cross-Origin-Isolation 5 µs auf, sonst 100 µs [G]. Der Messserver sendet COOP und COEP.
- **float16** hat bei Werten von 1 bis 2 m eine Schrittweite von 0,98 mm. Weltpositionen nie in float16.
- **Kachel-GPU.** Auf Adreno läuft der Positionsteil des Vertex-Shaders in der Regel zweimal [G]. Weniger Pixel senken diese Last nicht.

## 6. Messplan

### 6.1 Gemeinsame Szene (engine-neutral, Einheit Meter, rechtshändig, y oben)

Ein Modul ohne Engine-Import liefert nur Zahlenfelder. Die Adapter für Three.js und Babylon.js laden sie hoch und rechnen nichts selbst. Alle Werte sind Festlegungen [R].

**Zufall:** `x ← 48271 · x mod 2147483647`, Startwert 20261223, Zahl in [0, 1) = `(x − 1) / 2147483646`. Für Clip, Phase, Haus, Blickrichtung und Gebäudeauswahl je eine eigene Folge mit Startwert + 1, + 2 usw.

**Figur:** 15 geschlossene Teile (Becken, Rumpf, Kopf, 4 Armteile, 4 Beinteile, 2 Füße, Hut, Schild), 1,79 m hoch, nach den Formregeln des Projekts, ohne fremde Modelle. Jedes Teil ist ein verformtes Kugelnetz mit `s` Segmenten und `h` Schichten: `2s(h−1)` Dreiecke, `2 + s(h−1)` Vertices.

| Stufe | s, h | Dreiecke | Vertices | Einflüsse | wirft Schatten | höchstens |
| --- | --- | --- | --- | --- | --- | --- |
| nah | 20, 11 | 6.000 | 3.030 | 2 | ja | 40 |
| mittel | 10, 6 | 1.500 | 780 | 2 | ja | 160 |
| fern | 5, 3 | 300 | 180 | 1 | nein | Rest |

Die Dreiecke entsprechen `docs/design/auenzwist-design-system/components/WorldFigures/README.md`. Die Stufe folgt dem Rang nach Entfernung zur Kamera, bei Gleichstand dem Index. Das hält die Last in allen Läufen gleich.

**Skelett und Clips:** 24 Knochen plus eine Einheitsmatrix, also 25 Matrizen. 6 Clips mit je 24 Bildern (24 Bilder/s). Hüftwinkel `α = A·sin(φ)`, Kniewinkel `β = −0,5·A·(1 − cos φ)`, `φ = 2πk/24`. Zweites Bein und Arme um 12 Bilder versetzt. `A` = 0, 10, 20, 30, 40, 45 Grad für Clip 0 bis 5. Die Endlage `k = 24` wird nicht gespeichert.

**Textur:** RGBA32F, 100 x 144 Texel, eine Zeile je Bild, 4 Texel je Matrix (Spalten), ohne Filterung. Matrixindex 0 bis 23 sind Knochen, 24 ist die Einheitsmatrix.

**Aufstellung:** Kamerafuß bei (0, 0, 100). Reihe `r` liegt im Abstand `d = 18 + 1,5·r` m und reicht über ±28 Grad um die Blickrichtung −z. Sie hat `floor(2 · 0,48869 · d / 1,5) + 1` Plätze. Von vorn auffüllen bis `N`. Jede Figur geht auf der Stelle und pendelt 0,2 m, die Matrizen ändern sich also in jedem Bild.

**Kamera:** (0, 14, 100), Neigung 26 Grad nach unten, senkrechter Bildwinkel 45 Grad, nah 1 m, fern 400 m. Schwenk `4° · sin(2π·i/600)` für Bild `i`. Rechnerisch bleiben alle 2.000 Figuren im Bild, größter Betrag der Bildkoordinate 0,89 [R].

**Gelände:** 256 x 256 m, 128 x 128 Felder, 32.768 Dreiecke, Höhe `1,5·sin(2πx/64)·cos(2πz/96)`.

**Gebäude:** 300 Stück aus 6 Typen zu je 50, jeder Typ aus 50 Quadern (600 Dreiecke). Raster 12 m von −120 bis 120. Frei bleiben Plätze mit weniger als 14 m Abstand zum Kamerafuß sowie der Keil bis 104 m und unter 40 Grad. Es bleiben 385 Plätze; mischen und die ersten 300 nehmen.

**Licht:** ein festes Richtungslicht aus (0,5, 1, 0,3) und ein Himmelslicht. Material ist einfache Lambert-Beleuchtung ohne Glanz, Textur und Umgebungslicht. Farbe = Vertexfarbe mal Hausfarbe.

**Schatten:** eine Karte 2048 x 2048, 32-Bit-Tiefe, fester Bereich um das ganze Gelände, in jedem Bild neu gezeichnet. Kein automatisches Anpassen.

**Pixel:** 1600 x 900. Die Zeichenfläche hat immer genau diese Größe, unabhängig von CSS. MSAA aus, außer in Reihe M. Ob das Spiel MSAA nutzt, ist noch offen.

**Animationszeit:** Bild `i` steht für `i/60` s, nie Echtzeit. Alle Läufe zeigen dieselbe Bildfolge.

| Figuren | nah / mittel / fern | Dreiecke Hauptbild, nur Figuren | Dreiecke je Bild mit Schatten, ganze Szene |
| --- | --- | --- | --- |
| 200 | 40 / 160 / 0 | 480.000 | 1.352.768 |
| 800 | 40 / 160 / 600 | 660.000 | 1.532.768 |
| 2.000 | 40 / 160 / 1.800 | 1.020.000 | 1.892.768 |

Zeichenaufrufe mit gebündelten Gebäuden: bei 800 und 2.000 Figuren 10 im Hauptbild und 8 im Schatten, bei 200 im Hauptbild 9. Gelände wirft keinen Schatten.

### 6.2 Kombinationen

| Reihe | Engine x Weg | Inhalt | Läufe Intel UHD | Läufe RTX 4080 |
| --- | --- | --- | --- | --- |
| H Hauptvergleich | 2 x 2 | ganze Szene, sRGB, 200 / 800 / 2.000 Figuren | 1 / 3 / 3 | 1 / 3 / 1 |
| G GPU-Zeit | 2 x 2 | wie H, Sonde an | 1 / 3 / 3 | 0 / 1 / 0 |
| E Einzelgebäude | 2 x 2 | 800 Figuren, 300 einzelne Gebäude | 1 | 0 |
| L Lineare Ausgabe | Three.js, 2 Wege | 800 Figuren, ohne Zwischenbild | 1 | 0 |
| M Kantenglättung | 2 x 2 | 800 Figuren, MSAA 4x | 1 | 0 |
| S Sparleiter | nur Sieger, 2 Wege | siehe 7.3 | 1 je Stufe, dazu 1 mit Sonde | 0 |

Reihe D (Dauerlauf am Handy) entfällt. E, L und M werden nur berichtet und haben keine Folge für die Wahl. Ein Einzellauf hat keine Spanne und gilt nur als Hinweis.

**Kürzung vor der ersten Messung (23.12.2026):** Der erste Plan hatte 234 Läufe und grob 6 bis 7 Stunden. Das hätte Laptop und Handy des Nutzers unverhältnismäßig lange belegt. Gekürzt sind Laufdauer, Pausen und Läufe außerhalb der Wertung, dazu entfällt Edge. Alle Zellen, die nach 7.2 zählen können (800 und 2.000 Figuren auf Intel UHD), behalten drei Läufe. Erwartet waren damit rund 1,5 Stunden; ohne die danach gestrichenen Handyläufe wird es kürzer.

### 6.3 URL-Parameter

`benchmarks/index.html?engine=three&path=webgpu&n=800`

| Name | Werte | Vorgabe |
| --- | --- | --- |
| `engine` | `three`, `babylon` | Pflicht |
| `path` | `webgpu`, `webgl2` | Pflicht |
| `n` | 200, 800, 2000 | 800 |
| `scene` | `full`, `empty` (Engine läuft und löscht nur das Bild, kein Schattendurchgang) | `full` |
| `buildings` | `instanced`, `single` | `instanced` |
| `shadow` | 0, 1024, 2048 | 2048 |
| `casters` | `near`, `near-mid` | `near-mid` |
| `output` | `srgb`, `linear` (nur Three.js) | `srgb` |
| `msaa` | 1, 4 | 1 |
| `mask` | `figures`, `shadow` (Maskenbild für 6.7) | leer |
| `w`, `h` | Pixel | 1600, 900 |
| `timer` | 0, 1 (GPU-Sonde) | 0 |
| `warm`, `dur` | Sekunden | 5, 12 |
| `freeze` | Bildnummer, hält das Bild für Tests an | leer |
| `gpu` | erwarteter Teil des GPU-Namens | leer |
| `run` | Kennung des Laufs | leer |

Unbekannte Namen oder Werte brechen mit Fehlermeldung ab.

### 6.4 Ablauf eines Laufs

1. Seite laden, Engine erzeugen, Weg und GPU prüfen. Abbruch bei falschem Weg, falscher GPU oder `isFallbackAdapter`.
2. Szene aufbauen. Ladezeit ist die Zeit vom Seitenstart (`performance.timeOrigin`) bis nach dem ersten Bild; das erste Bild zusätzlich einzeln. Beide Engines zeichnen schon im Start ein Bild und warten auf die GPU; "erstes Bild" ist deshalb in beiden das erste nach dem fertigen Start.
3. 5 s aufwärmen und verwerfen.
4. Mindestens 12 s **und** 300 Bilder messen. Nach 30 s endet der Lauf in jedem Fall; mit weniger als 300 Bildern bleibt er gültig, der 1-%-Tiefstwert wird dann `null`. Je Bild `dt` und `t_CPU` (gemeinsame Vorarbeit plus Zeichenaufruf der Engine) in vorab angelegte Felder schreiben. Vorarbeit auch getrennt.
5. Abbruch, wenn die Seite verdeckt wurde oder ein Konsolenfehler auftrat.
6. Speicher erfassen, JSON per POST an denselben Ursprung senden.

**Laptop:** Playwright mit `channel: "chrome"`, sichtbares Fenster, neuer Browserstart je Lauf, Netzbetrieb. Das Fenster liegt auf dem Monitor, den die gemessene GPU treibt; Zuordnung vor jeder Serie neu auslesen. LUID vor jeder Serie aus der Registry lesen. GPU-Name in jedem Lauf über WebGL bzw. WebGPU prüfen, dazu alle 5 s die Last je GPU über den Windows-Zähler `\GPU Engine(*)\Utilization Percentage`, dessen Instanznamen die LUID enthalten [T]. Liegt die Last auf der falschen GPU, ist der Lauf ungültig. 5 s Pause zwischen den Läufen. Schalter `--enable-webgpu-developer-features` überall gleich.

**Reihenfolge:** in Runden, jede Runde enthält alle Kombinationen. Three.js und Babylon.js derselben Zelle laufen direkt nacheinander, ihre Reihenfolge wechselt von Runde zu Runde; die Folge der Zellen wird gemischt.

**Drift:** Jede Runde beginnt und endet mit demselben Referenzlauf (`three`, `webgl2`, 800). Weicht die mittlere Bildzeit um mehr als 5 % ab, die Runde einmal wiederholen; bleibt es dabei, im Protokoll nennen. Fehlt ein Referenzlauf, nennt das Protokoll die Runde "nicht geprüft". Ist der letzte Referenzlauf einer Runde fertig, nimmt der Treiber keine weiteren Läufe in diese Runde auf; alle Reihen laufen deshalb in einem Aufruf.

**Bildwiederholung:** `T0` je Runde mit `scene=empty` messen. In jedem Lauf zusätzlich das kleinste häufige `dt` auswerten. Wechselt die Rate, ist der Lauf ungültig. Geprüft wird: Das kleinste Vielfache von `T0` mit mindestens 10 % der Bilder muss im Mittel auf 5 % genau getroffen sein. `T0` kommt hier aus der Windows-Angabe. Einen Wechsel auf ein Vielfaches von `T0`, etwa von 240 auf 120 Hz, erkennt nur der Vergleich der Windows-Angaben vor und nach dem Lauf.

**Ladezeit:** Jeder Lauf startet mit leerem Profil (erster Start); ein zweiter Aufruf im selben Browser ergibt den wiederholten Start.

### 6.5 GPU-Sonde

Eine Sonde für beide Engines, damit derselbe Begriff gemessen wird:

- **WebGPU:** `beginRenderPass` umhüllen und `timestampWrites` ergänzen. Gespeichert werden die Summe der Durchgänge und die Spanne vom ersten Beginn bis zum letzten Ende. Hauptwert ist die Spanne. `timestamp-query` beim Gerät anfordern.
- **WebGL2:** `TIME_ELAPSED_EXT` um den gesamten Zeichenaufruf, Ergebnis in späteren Bildern lesen, bei `GPU_DISJOINT_EXT` verwerfen.
- **Probe auf Glaubwürdigkeit:** 2.000 Figuren müssen mehr GPU-Zeit zeigen als 200. Sonst gilt der Wert als nicht messbar.

Die Sonde ist noch nicht erprobt [U]. Scheitert sie, die Timer der Engines nehmen (`GPUTimer`, `EngineInstrumentation`) und die abweichende Definition im Protokoll nennen.

### 6.6 Ausgabeformat

Eine JSON-Datei je Lauf in `benchmarks/results/`:

```json
{
  "schema": 1,
  "run": "H-uhd-three-webgpu-800-1",
  "time": "2026-12-23T18:00:00Z",
  "params": { "engine": "three", "path": "webgpu", "n": 800 },
  "device": { "name": "laptop-uhd", "browser": "", "os": "", "gpu": "", "refreshMsBefore": 4.17, "refreshMsAfter": 4.17, "gpuLoad": null, "thermalBefore": null, "thermalAfter": null, "battery": null },
  "active": { "engineVersion": "0.188.0", "path": "webgpu", "webgpuFeatureLevel": "core", "output": "srgb", "width": 1600, "height": 900, "msaa": 1, "shadowFilter": "nearest", "shadowSide": "front", "shadowBias": 0, "shaderDefines": null },
  "scene": { "near": 40, "mid": 160, "far": 600, "trianglesExpected": 1532768, "drawCalls": 0 },
  "load": { "start": "first", "firstFrameMs": 0, "totalMs": 0 },
  "memory": { "gpuCalculatedBytes": 0, "jsBytes": null, "pssBytes": null },
  "frames": { "dtMs": [], "cpuMs": [], "prepareMs": [], "gpuSpanMs": null, "gpuSumMs": null },
  "summary": { "frames": 0, "meanFps": 0, "low1Fps": 0, "dtMean": 0, "dtMultiples": {}, "dtP50": 0, "dtP95": 0, "dtP99": 0, "cpuP50": 0, "gpuP50": null },
  "valid": true,
  "errors": []
}
```

Nicht messbar ist immer `null`. `webgpuFeatureLevel` ist `core`, `compatibility` oder bei WebGL2 `null`. `dtMultiples` enthält den Anteil der Bilder je Vielfachem von `T0`. Rohwerte bleiben gespeichert, damit sich andere Definitionen nachrechnen lassen.

**Paketgröße:** je Engine ein eigener Vite-Build der Messszene, Summe der JS-Dateien minifiziert und gzip. Kein Nachladen vom Babylon-CDN.

**Speicher:** Hauptwert ist die berechnete Summe aller Puffer und Texturen. Dazu `measureUserAgentSpecificMemory()`. Die Felder `pssBytes`, `thermalBefore`, `thermalAfter` und `battery` waren für das Handy gedacht und bleiben `null`.

### 6.7 Regeln zur Fairness

1. Gleiche Zahlenfelder, gleiche Texturbytes, gleicher Code für Culling, Stufenwahl und Bildnummer.
2. Keine Sonderwege im Hauptvergleich: kein Snapshot Rendering, keine Render-Bundles (Babylons Schalter `WebGPUEngine.compatibilityMode` bleibt `true`), kein Compute.
3. Vor der Messung das Standbild `freeze=6` je Kombination vergleichen, mit je einem Maskenbild für Figuren und Schatten. Abweichende Pixel geteilt durch die Vereinigung beider Masken: Figuren höchstens 2 %, Schatten höchstens 5 % [R]. Die Schwellen dürfen nur am Probebild und vor der ersten Messung angepasst werden. Die mittlere Farbabweichung wird als Zahl berichtet, ohne Schwelle, weil Babylon das Licht im Gammaraum rechnet. Vergleichsbilder ablegen.
4. Zeichenaufrufe und Dreiecke je Kombination ausgeben und gegen die Tabelle prüfen. Abweichungen erklären. Für Figuren ist das Culling der Engine in beiden aus (`frustumCulled = false`, `alwaysSelectAsActiveMesh = true`). In Reihe E cullt jede Engine die Gebäude selbst; statische Matrizen sind in beiden eingefroren (`matrixAutoUpdate = false`, `freezeWorldMatrix()`), die Zahl der Zeichenaufrufe wird je Schwenkbild verglichen.
5. Gleiche Zeichenreihenfolge in Schatten- und Hauptdurchgang: Gebäude nach Typ, Figuren nah, mittel, fern, Gelände zuletzt. So verwirft der Tiefentest in beiden Engines verdeckten Boden. Die Zeichenfläche ist auf WebGPU in beiden undurchsichtig (`alphaMode: "opaque"`).
6. Versionen exakt festlegen und während der Messung nicht ändern.
7. Wird eine Engine nachgebessert, bekommt die andere gleich viel Aufmerksamkeit, und alle Zellen werden neu gemessen.
8. Ungültige Läufe wiederholen, nicht weglassen; Zahl der Wiederholungen nennen.
9. Angegeben werden Median der Läufe, Minimum und Maximum.

## 7. Entscheidungskriterien (vor der Messung festgelegt)

### 7.1 Muss

Die Engine startet am Laptop auf WebGPU und WebGL2 ohne Konsolenfehler, das Standbild hält die Schwellen aus 6.7 ein, und Schatten bewegen sich mit. Wer das nach drei Reparaturversuchen nicht schafft, scheidet aus. Scheiden beide aus, anhalten und den Nutzer fragen.

### 7.2 Wahl der Engine

Gewertet werden zwei Zellen mit 800 Figuren: Intel UHD mit WebGPU und Intel UHD mit WebGL2. Die RTX 4080 wird berichtet, zählt aber nicht.

- **Kennwert:** `t_B` (CPU aus Reihe H, GPU aus Reihe G).
- **Gegenprobe:** Liegt die mittlere Bildzeit einer Engine mehr als 15 % über `dt_soll`, ist der Engpass nicht erfasst. Dann zählt in dieser Zelle für beide Engines die mittlere Bildzeit. Dasselbe gilt, wenn die GPU-Sonde nichts Glaubwürdiges liefert.
- **Eine Zelle gewinnt**, wer mindestens 10 % niedriger liegt **und** dessen Spannen sich nicht überlappen. Sonst unentschieden. Es gilt die Spanne der Größe, die `t_B` bestimmt.
- **Rasterregel:** Wo die mittlere Bildzeit zählt, sagt sie nichts aus, wenn beide Engines am Deckel liegen (`≤ 1,05 · T0`) oder wenn bei beiden mindestens 90 % der Bilder auf je einem Vielfachen von `T0` liegen und diese Vielfachen benachbart sind. Dann zählt die Zelle mit 2.000 Figuren; gilt es auch dort, ist die Zelle unentschieden. Ab zwei Stufen Abstand liegt der Unterschied der Arbeit sicher über `T0` [R].
- **WebGPU-Stufe:** Der Compatibility-Modus ist zulässig, wenn beide Engines ihn nutzen. Bei ungleicher Stufe bricht die Auswertung ab.
- **Sieger** ist, wer beide Zellen gewinnt.

Sonst entscheidet der erste Punkt mit klarem Ergebnis:

1. mehr erreichte Ziele in den gewerteten Zellen (nach 7.3)
2. mehr gewonnene Zellen
3. niedrigere Engpasszeit auf Intel UHD mit WebGL2 bei 2.000 Figuren, mindestens 10 %
4. kleineres Paket, mindestens 100 kB gzip Unterschied
5. Three.js, weil die Echtzeitprobe aus Task_01 schon damit läuft

### 7.3 Ziel des Tasks

- `t_B ≤ 16,7 ms` bei 800 Figuren auf Intel UHD. Die Bildrate wird nur berichtet, weil sie vom Monitor abhängt. Schlägt die Gegenprobe aus 7.2 an, gilt stattdessen mittlere Bildzeit ≤ 16,7 ms.
- Es genügt der bessere Weg. Das Protokoll nennt das Ergebnis trotzdem für beide Wege. Verfehlt WebGL2 das Ziel, steht dort auch die Sparstufe, mit der es reicht, denn WebGL2 ist Pflicht-Rückfall.
- Der 1-%-Tiefstwert wird berichtet, ist aber kein Abnahmewert.

**Sparleiter**, falls ein Weg das Ziel verfehlt. Stufen bauen aufeinander auf, die erste ausreichende gewinnt:

1. Schattenkarte 1024, nur nahe Figuren werfen Schatten
2. Pixelzahl auf 56 % (1200 x 675)
3. ohne Schattenkarte
4. weniger Figuren: 600, dann 400 (dafür `n` erweitern)

Stufe 4 ändert die Einheitenobergrenze, wenn auch der bessere Weg sie braucht, und verlangt dann die Entscheidung des Nutzers. Dasselbe gilt für ein Ziel, das nur auf der RTX 4080 erreicht wird.

**Warnung vorab:** Die Probe aus Task_01 brauchte auf der Intel UHD 148 ms bei 2,57 Mio. Dreiecken. Rein linear umgerechnet wären es für 1,53 Mio. noch rund 88 ms [R]. Material und Bildaufbau sind hier einfacher, die Schätzung ist also grob. 60 Bilder/s auf der Intel UHD sind trotzdem unsicher.

## 8. Testorakel

### 8.1 Mittelwert und 1-%-Tiefstwert

Definition aus Abschnitt 2. Leere Liste, `NaN`, unendliche, negative Werte und 0 sind Fehler. Perzentile nach nächstem Rang: sortiert, Stelle `ceil(p·N/100)`, ab 1 gezählt.

| Fall | Bildzeiten in ms | Σ | Mittel in Bilder/s | k | 1-%-Tiefstwert |
| --- | --- | --- | --- | --- | --- |
| A | 990x10, 5x20, 3x40, 2x50 | 10.220 | 97,8474 | 10 | 10.000/320 = 31,25 |
| B | 4x10, 1x60 | 100 | 50 | 1 | 16,6667 |
| C | 1x25 | 25 | 40 | 1 | 40 |
| D | 150x16, 1x40 | 2.440 | 61,8852 | 2 | 2.000/56 = 35,7143 |
| E | 100x20 | 2.000 | 50 | 1 | 50 |

Falsche Definitionen fallen bei A auf: das 99. Perzentil der Bildzeit ergäbe 100 Bilder/s. Die Reihenfolge der Werte darf nichts ändern.

**Raster:** `T0 = 25/3` ms, 90 Bilder zu 25 ms und 10 zu 100/3 ms ergeben im Mittel 25,8333 ms, Median 25 ms, Anteile 0,9 beim Dreifachen und 0,1 beim Vierfachen. Gegen einen Lauf mit 100 Bildern zu 100/3 ms greift die Rasterregel, gegen 100 Bilder zu 125/3 ms nicht.

### 8.2 Speicher

| Fall | Rechnung | Byte |
| --- | --- | --- |
| Messtextur | 25 · 144 · 64 | 230.400 |
| dieselbe in float16 | 25 · 144 · 32 | 115.200 |
| Quaternion + Verschiebung, float16 | 24 · 144 · 16 | 55.296 |
| 24 Knochen, 180 Bilder, Babylon-Format | 25 · 180 · 64 | 288.000 |
| 40 Knochen, 180 Bilder, Babylon-Format | 41 · 180 · 64 | 472.320 |
| Vertex-Textur, 4.000 Vertices, 180 Bilder, 16 Byte | 4.000 · 180 · 16 | 11.520.000 |
| dieselbe für 4.000 + 1.000 + 240 Vertices | 5.240 · 180 · 16 | 15.091.200 |
| Schattentiefe | 2048² · 4 | 16.777.216 |
| Three.js-Zwischenbild, 1600 x 900, float16 RGBA | 1600 · 900 · 8 | 11.520.000 |

### 8.3 Animation

Rechtshändige Drehung um x. Ruhelage: Hüfte (0,1, 0,95, 0), Knie (0,1, 0,5, 0), Fußpunkt (0,1, 0,05, 0). Clip 3 (`A = 30°`), erstes Bein:

| Bild k | α | β | Knie (x, y, z) | Fußpunkt (x, y, z) |
| --- | --- | --- | --- | --- |
| 0 | 0° | 0° | 0,1 / 0,5 / 0 | 0,1 / 0,05 / 0 |
| 2 | 15° | −2,0096° | 0,1 / 0,515333 / −0,116469 | 0,1 / 0,076850 / −0,217623 |
| 6 | 30° | −15° | 0,1 / 0,560289 / −0,225 | 0,1 / 0,125622 / −0,341469 |
| 12 | 0° | −30° | 0,1 / 0,5 / 0 | 0,1 / 0,110289 / 0,225 |
| 18 | −30° | −15° | 0,1 / 0,560289 / 0,225 | 0,1 / 0,242091 / 0,543198 |

Von Hand für k = 6: Knie `y = 0,95 − 0,45·cos 30°`, `z = −0,45·sin 30°`. Fuß `y = Knie − 0,45·cos 15°`, `z = Knie − 0,45·sin 15°`.

- **Mit Instanz:** 90 Grad um y gedreht, dann um (10, 0, 5) verschoben, liegt der Fußpunkt bei k = 6 auf (9,658531, 0,125622, 4,9).
- **Toleranz:** float32 1e-5 m, float16 2 mm.
- **Zwei Einflüsse:** Punkt (0, −1, 0), je halbes Gewicht auf 0 und 90 Grad, ergibt (0, −0,5, −0,5), Länge 0,7071.
- **Bildwahl:** Phase `p`, Bild `i`: `k = (p + floor(24·i/60)) mod 24`, Zeile = `24·Clip + k`. Clip 3, p = 20, i = 15 ergibt k = 2, Zeile 74. Als Versatz `k + 0,5` übergeben, damit `floor` stabil bleibt.
- **Ruheclip:** Clip 0 liefert in jedem Bild die Ruhelage.

### 8.4 Szene

- **Zufall:** Startwert 1 ergibt nach 10.000 Schritten 399.268.537 (Prüfwert von `minstd_rand`, nachgerechnet; Herkunft aus Vorwissen). Startwert 20261223 beginnt mit 924436048, 889771995, 511030645.
- **Netz:** Dreiecke und Vertices nach 6.1; für jedes geschlossene Teil gilt `D = 2V − 4`.
- **Summen:** 1.352.768, 1.532.768 und 1.892.768 Dreiecke je Bild.
- **Sichtbarkeit:** in allen 600 Schwenkschritten sind alle Figuren im Bild, geprüft gegen eine einfache Referenzprüfung ohne Optimierung.
- **Wiederholbarkeit:** zweimal erzeugen ergibt bytegleiche Felder.

## 9. Quellen

**Gelesen, direkt am Quelltext für diese Aufarbeitung**

- Babylon 9.40.0: [bakedVertexAnimation.fx](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Shaders/ShadersInclude/bakedVertexAnimation.fx), [Deklaration](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Shaders/ShadersInclude/bakedVertexAnimationDeclaration.fx), [WGSL-Fassung](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/ShadersWGSL/ShadersInclude/bakedVertexAnimation.fx), [shadowMap.vertex.fx](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/ShadersWGSL/shadowMap.vertex.fx), [vertexAnimationBaker.ts](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/BakedVertexAnimation/vertexAnimationBaker.ts), [shadowGenerator.ts](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Lights/Shadows/shadowGenerator.ts) (Auszüge), [Tiefentextur WebGPU](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Engines/WebGPU/Extensions/engine.renderTarget.pure.ts) und [WebGL](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Engines/Extensions/engine.renderTarget.pure.ts) (Auszüge), [Licht-Defines](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Materials/materialHelper.functions.ts) (Auszug), [default.fragment.fx](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Shaders/default.fragment.fx) (Auszug), [webgpuEngine](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Engines/webgpuEngine.pure.ts) (Auszug), [webgpuTimestampQuery.ts](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Engines/WebGPU/webgpuTimestampQuery.ts) (Auszug)
- Three.js r188: [GPUTimer.js](https://github.com/mrdoob/three.js/blob/r188/src/renderers/common/GPUTimer.js), [Renderer.js](https://github.com/mrdoob/three.js/blob/r188/src/renderers/common/Renderer.js) (Auszüge), [ShadowFilterNode.js](https://github.com/mrdoob/three.js/blob/r188/src/nodes/lighting/ShadowFilterNode.js), [ShadowNode.js](https://github.com/mrdoob/three.js/blob/r188/src/nodes/lighting/ShadowNode.js), [TextureNode.js](https://github.com/mrdoob/three.js/blob/r188/src/nodes/accessors/TextureNode.js), [WebGPUBackend.js](https://github.com/mrdoob/three.js/blob/r188/src/renderers/webgpu/WebGPUBackend.js) (Auszüge)
- [Mixer-Kosten, PR 35693](https://github.com/mrdoob/three.js/pull/35693) (offen, nicht übernommen), [Android-Wärmestufen](https://source.android.com/docs/core/power/thermal-mitigation) und [Forum zum 60er-Deckel](https://forum.babylonjs.com/t/mobile-browsers-and-the-60fps-cap/47582) (beide über eine automatische Zusammenfassung)
- Versionen: [three](https://registry.npmjs.org/three), [@babylonjs/core](https://registry.npmjs.org/@babylonjs/core)

**Gelesen in der vorangegangenen Recherche** (Foren- und Chrome-Seiten teils über eine automatische Zusammenfassung)

- Three.js: [WebGPURenderer](https://github.com/mrdoob/three.js/blob/r188/src/renderers/webgpu/WebGPURenderer.js), [CPU-Kosten vieler Objekte](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904), [Issue 30560](https://github.com/mrdoob/three.js/issues/30560), [Compute-Armee, PR 35954](https://github.com/mrdoob/three.js/pull/35954), [Compute-Skinning-Beispiel](https://github.com/mrdoob/three.js/blob/r188/examples/webgpu_skinning_instancing_individual.html)
- Babylon: [EngineFactory](https://github.com/BabylonJS/Babylon.js/blob/9.40.0/packages/dev/core/src/Engines/engineFactory.ts), [Doku zu gebackenen Animationen](https://doc.babylonjs.com/features/featuresDeepDive/animation/baked_texture_animations), [Thin Instances](https://github.com/BabylonJS/Documentation/blob/master/content/features/featuresDeepDive/mesh/copies/thinInstances.md), [Kosten der GPU-Zeitmessung, PR 19330](https://github.com/BabylonJS/Babylon.js/pull/19330), [Babylon Lite](https://forum.babylonjs.com/t/introducing-babylon-lite/63648), [Culling-Messung](https://forum.babylonjs.com/t/64427)
- Chrome und Web: [GPU-Wahl](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips), [Zeitstempel-Rundung](https://developer.chrome.com/blog/new-in-webgpu-121), [Große Szenen](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/large-scene-rendering), [Schalter `use-adapter-luid`](https://raw.githubusercontent.com/chromium/chromium/159.0.8154.113/ui/gl/gl_display.cc), [WebGL-Timer auf Android](https://raw.githubusercontent.com/chromium/chromium/159.0.8154.113/gpu/config/gpu_util.cc), [WebGL-Timer-Erweiterung](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/), [performance.now](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now), [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame), [Speichermessung](https://developer.mozilla.org/en-US/docs/Web/API/Performance/measureUserAgentSpecificMemory), [WebGPU-Spezifikation](https://gpuweb.github.io/gpuweb/), [WebGPU-Zeitmessung](https://webgpufundamentals.org/webgpu/lessons/webgpu-timing.html), [OpenGL ES 3.0](https://registry.khronos.org/OpenGL/specs/es/3.0/es_spec_3.0.pdf)
- Verfahren: [GPU Gems 3, Kapitel 2](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering), [luma.gl](https://github.com/visgl/luma.gl/blob/master/docs/packages/engine/gltf/gltf-crowd-usage.md), [Qualcomm Adreno](https://docs.qualcomm.com/doc/80-78185-2/topic/mobile_best_practices.html), [Definitionen des 1-%-Tiefstwerts](https://www.capframex.com/blog/post/Explanation%20of%20different%20performance%20metrics), [dumpsys](https://developer.android.com/tools/dumpsys), [adb](https://developer.android.com/tools/adb)

**Nur Suchtreffer**

- [Georges u. a., OOPSLA 2007](https://dri.es/files/oopsla07-georges.pdf): mehrere Programmstarts und getrennte Aufwärmphase.

## 10. Offene Punkte vor und während der Messung

**Geklärt am 23.12.2026 mit den echten Adaptern, vor der ersten Vergleichsmessung [T]:**

- **LUID-Schalter im sichtbaren Chrome:** wirkt für WebGPU und WebGL2 und für beide Engines. GPU-Name und Windows-Last je LUID passten auf Intel UHD und RTX 4080.
- **Babylons Schatten mit Thin Instances** bewegen sich auf beiden Wegen mit (Maskenbild 6 gegen 18).
- **`bilinearFiltering = false` greift.** Die Schattenmaske ist hart, und Babylon meldet `nearest`.
- **GPU-Sonde (6.5):** liefert in allen vier Kombinationen auf beiden GPUs für jedes Bild einen Wert, und 2.000 Figuren brauchen mehr als 200. Das waren kurze Probeläufe (1 s Aufwärmen, mindestens 300 Bilder), keine Vergleichswerte.
- **Standbilder `freeze=6`, alle sechs Paare der vier Kombinationen:** Figuren höchstens 0,002 % Abweichung (Schwelle 2 %), Schatten höchstens 0,30 % auf Intel UHD und 0,03 % auf RTX 4080 (Schwelle 5 %). Die Schwellen blieben unverändert. Mittlere Farbabweichung zwischen den Engines rund 14,4 von 255 Stufen, zwischen den Wegen derselben Engine höchstens 0,02. Babylon rechnet das Licht im Gammaraum und begrenzt die Lichtsumme auf 1; besonnter Boden ist dort heller. Bilder: `benchmarks/results/stills/`.
- **Zeichenaufrufe und Dreiecke** stimmen bei 200, 800 und 2.000 Figuren mit 6.1 überein. Three.js braucht einen Aufruf und ein Dreieck mehr für den Ausgabedurchgang. Mit einzelnen Gebäuden stimmt die Zahl in allen 600 Schwenkbildern (je Engine auf WebGL2 geprüft; das Culling läuft auf der CPU).

**Festlegungen, die im Plan fehlten:** Figuren und Gebäude empfangen in beiden Engines Schatten. An senkrechten Wänden bleibt beim gemeinsamen Bias von 0,25 m ein feines Punktmuster; es wird für die Messung hingenommen.

**Änderungen nach der Prüfung am 23.12.2026, vor der ersten Vergleichsmessung:**

- **Zeichenreihenfolge festgelegt (6.7, Regel 5).** Babylon zeichnete das Gelände zuerst, Three.js zufällig zuletzt. Babylon hätte dadurch verdeckten Boden mitgerechnet.
- **Gleicher Start (6.4, Schritt 2).** Vorher zeichnete nur Three.js im Start ein Bild, die Werte für das erste Bild waren nicht vergleichbar.
- **Zeichenfläche auf WebGPU** in Babylon jetzt undurchsichtig, wie in Three.js.
- **Mindestanteil der GPU-Sonde:** `gpuP50` braucht Werte für mindestens 75 % der Bilder, sonst ist es `null`, und in der Zelle zählt die Bildzeit [R].
- **Regeln aus 6.4 und 7.2 werden jetzt geprüft:** Bildtakt in jedem Lauf, fehlende Referenzläufe, nachträgliche Reihen, WebGPU-Stufe. Der Netzbetrieb wird auch nach dem Lauf geprüft.
- **Probe der Taktregel [T]:** eine Engine (Three.js, WebGL2) auf der Intel UHD mit 200, 800 und 2.000 Figuren. Die Bildzeiten lagen im Median höchstens 4 % von `T0` neben dem Raster, alle Läufe blieben gültig.

**Noch offen:**

- **Bildtakt:** Die leere Szene brauchte 10,7 ms je Bild, Windows meldet 100 Hz (10,0 ms). Laut `nvidia-smi` war die Anzeige der RTX 4080 dabei nicht aktiv, vermutlich ist der Monitor aus oder im Ruhezustand [U]. Bei wachem Monitor neu prüfen; der Treiber lehnt solche Läufe ab.
- **Monitor der Intel UHD:** Das eingebaute Display war aus. Die Probeläufe der Intel UHD liefen deshalb auf dem Monitor der RTX 4080, mit Kopierschritt in `dt`.
- Nutzt das Spiel MSAA? Bis dahin ist Reihe M nur eine Information.
- Aufwärmzeit, Laufdauer, Pausen und alle Schwellen (10 %, 15 %, 5 % Drift, Raster, Masken) sind Festlegungen ohne Quelle. Nach den ersten Probeläufen nur anpassen, bevor Vergleichswerte vorliegen, und die Änderung hier notieren.

## 11. Ergebnis (24.12.2026)

**Babylon.js 9.40.0 ist gewählt. Die Grenze von 800 Einheiten bleibt.** Die Wahl enthält eine Abweichung vom Messplan (11.2). Rohdaten: `benchmarks/results/`, unabhängig aus den Einzelbildern nachgerechnet.

### 11.1 Messwerte und Wahl

Intel UHD, Median der Läufe in ms, Three.js / Babylon.js. Die CPU braucht mit gebündelten Gebäuden im Median höchstens rund 1 ms je Bild, `t_B` ist also immer die GPU-Zeit.

| Zelle | GPU-Zeit | Mittlere Bildzeit | Gültige Läufe je Reihe |
| --- | --- | --- | --- |
| WebGL2, 800 | 20,98 / 18,27 | 26,51 / 23,90 | alle |
| WebGPU, 800 | Spanne 28,98 / 21,12, Summe der Durchgänge 22,48 / 20,82 | 30,61 / 28,46 | Three.js 0 von 3 (G und H), Babylon.js G 3 von 3, H 1 von 3 |
| WebGL2, 2.000 | 23,72 / 21,31 | 29,22 / 26,93 | alle |

Bei WebGPU mit 800 Figuren stammen die Werte von Three.js nur aus verworfenen Läufen, die Bildzeit von Babylon.js aus einem gültigen und sieben verworfenen.

- **WebGL2, 800:** Die Gegenprobe greift wegen Babylon.js (23,90 ms gegen die Grenze 23,0 ms). Die Bildzeit zählt: 9,86 % Unterschied, unentschieden.
- **WebGPU, 800:** Mit der GPU-Spanne gewinnt Babylon.js (27 %). Mit der Summe der Durchgänge (7,4 %) oder der Bildzeit (7,0 %) ist die Zelle unentschieden. Nur mit gültigen Läufen ist sie unvollständig. Bei Three.js liegen rund 6,5 ms zwischen den Durchgängen. Ob das Rechenzeit oder Warten auf die Ausgabe ist, ist ungeklärt.
- **Stichfolge 1:** Keine Engine erreicht ohne Sparstufe 16,7 ms.
- **Stichfolge 2:** Babylon.js gewinnt 1:0, wenn die Spanne aus den verworfenen Läufen zählt.
- **Stichfolge 3**, falls die WebGPU-Zelle offen bleibt: Babylon.js liegt bei WebGL2 mit 2.000 Figuren 10,19 % niedriger. Das ist sehr knapp über der Schwelle von 10 % (rund 0,04 ms). Die Läufe streuen aber nur um wenige Tausendstel ms, das ungünstigste Laufpaar ergibt 10,18 %.
- **Paketgröße:** 240.317 gegen 509.622 Byte gzip. Three.js wäre 269.305 Byte kleiner, das zählt aber erst als Stichfolge 4.

Three.js gewänne nur, wenn man in Stichfolge 3 die Bildzeit nähme (7,85 %) und die WebGPU-Zelle als unentschieden wertete. Nach 7.2 ist das nicht zulässig: Dort zählt die Engpasszeit, und die Gegenprobe greift bei 2.000 Figuren nicht.

RTX 4080 (nur berichtet): alle Läufe gültig, beide Engines am Deckel von 100 Bildern/s. Auffällig und ungeklärt: Auf WebGL2 zeigt die Sonde für Babylon.js 9,36 ms GPU-Zeit, für Three.js 3,51 ms (je ein Lauf); auf WebGPU sind es 1,59 und 1,48 ms.

### 11.2 Abweichungen vom Messplan

1. **Fremder Monitor (6.4).** Der Laptopdeckel war zu. Die Intel UHD gab über den externen Monitor (100 Hz) an der RTX 4080 aus, erlaubt mit `--allow-foreign-monitor` (Entscheidung des Agenten, nicht des Nutzers). In jeder Bildzeit steckt deshalb ein Kopierschritt. Er kann die Gegenprobe in der Zelle WebGL2 ausgelöst haben.
2. **Taktregel (6.4).** 65 Versuche sind ungültig, alle auf der Intel UHD mit WebGPU und alle aus demselben Grund: Die Bildzeiten passten nicht zum Raster von 10 ms. Die verworfenen Läufe streuen kaum. Vermutete Ursache ist die Ausgabe über die zweite GPU [U].
3. **Übersprungene Wiederholung.** Geplant war, den Intel-Teil am eingebauten Display zu wiederholen. Der Nutzer hat das am 24.12.2026 übersprungen ("Überspringe und fahre Fort").
4. **Folge:** Streng nach Plan gibt es keine formale Entscheidung, und `protocol.md` meldet deshalb "Keine Entscheidung". Die Wahl wurde trotzdem getroffen, weil Babylon.js auf jedem nach 7.2 zulässigen Weg gewinnt, ob die WebGPU-Zelle aus verworfenen Läufen gefüllt wird oder offen bleibt. Die Regeln selbst sind unverändert.
5. **Leistungsmodus:** Der Nutzer hat den Unterhaltungsmodus erst nach der ersten Messung als "aktuell an" bestätigt. Für die Messdauer ist er nicht belegt.

### 11.3 Sparleiter mit Babylon.js, 800 Figuren, Intel UHD

Die Stufen bauen aufeinander auf. Je Stufe und Reihe nur ein Lauf, also ein Hinweis und keine gesicherte Zahl.

| Stufe | WebGL2: GPU / Bildzeit | Ziel | WebGPU: GPU / Bildzeit | Ziel |
| --- | --- | --- | --- | --- |
| ohne | 18,27 / 23,90 | nein | 21,12 / 28,46 | nein |
| S1: Schattenkarte 1024, nur nahe Figuren werfen Schatten | 16,92 / 22,51 | nein | 19,32 / 26,51 | nein |
| S2: dazu 1200 x 675 | **14,67 / 19,69** | **ja** | 16,79 / 23,23 (Bildzeit nur aus verworfenen Läufen) | nein |
| S3: dazu keine Schattenkarte | 9,87 / 14,86 | ja | 10,91 / 17,29 | ja |

Das Ziel aus 7.3 ist mit S2 auf WebGL2 erreicht. Es genügt der bessere Weg, Stufe 4 (weniger Figuren) entfällt.

**Grenzen dieser Aussage:**

- "Erreicht" heißt `t_B ≤ 16,7 ms`. Gezeigt wurden bei S2 auf WebGL2 im Mittel rund 51 Bilder/s, nicht 60.
- Die Messszene hat einfaches Licht, keine Texturen, kein Wasser und keine Effekte. Mit S2 bleiben rund 2 ms GPU-Zeit dafür. Das Spiel selbst muss erneut gemessen werden (Task_17).
- Am eingebauten 240-Hz-Display ist nichts gemessen.

### 11.4 Weitere Befunde

- **WebGL2 war auf der Intel UHD schneller als WebGPU:** Babylon.js mit 800 Figuren 18,27 gegen 21,12 ms GPU-Zeit.
- **Ferne Figuren sind billig:** Von 200 auf 800 Figuren (600 ferne mehr) steigt die GPU-Zeit mit Babylon.js auf WebGL2 um 1,9 ms, von 800 auf 2.000 um weitere 3,0 ms.
- **MSAA 4x ist teuer:** Babylon.js auf WebGL2 28,66 statt 23,90 ms Bildzeit (ein Lauf).
- **Einzelne statt gebündelte Gebäude:** 22,20 statt 23,90 ms Bildzeit, dafür 1,39 statt 0,48 ms CPU (Babylon.js, WebGL2, ein Lauf). Die Engine lässt dabei Gebäude außerhalb des Bildes weg. Eine Bündelung nach Kartenabschnitten könnte beides verbinden [U].
- **Compute-Culling** bleibt unnötig: Die gesamte Vorarbeit der CPU lag auch bei 2.000 Figuren im Median unter 0,3 ms.
- **Bildtakt** aus Abschnitt 10: Bei wachem Monitor brauchte die leere Szene 10,08 bis 10,10 ms, der Punkt ist erledigt.
