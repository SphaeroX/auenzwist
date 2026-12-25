# Engine-Messung

Messszene und Treiber für den Vergleich von Three.js und Babylon.js. Regeln, Szene und Kriterien stehen in [docs/research/Task_03-engine-measurement.md](../docs/research/Task_03-engine-measurement.md). **Entscheidung: Babylon.js,** begründet in Abschnitt 11 derselben Datei. `results/protocol.md` meldet trotzdem "Keine Entscheidung": Die Taktregel hat alle WebGPU-Läufe von Three.js mit 800 Figuren verworfen, und die Auswertung ersetzt fehlende Läufe nicht.

Gemessen wird nur am Laptop. Gewertet werden Intel UHD mit WebGPU und mit WebGL2, die RTX 4080 wird berichtet.

## Aufbau

| Ort | Inhalt |
| --- | --- |
| `shared/` | Szene, Parameter, Statistik; ohne Engine |
| `three/`, `babylon/` | je ein Adapter nach `shared/adapter.ts` |
| `index.html`, `main.ts` | Messseite, lädt genau einen Adapter |
| `run/` | Treiber, Messserver, GPU-Sonde, Planer, Auswertung |
| `results/` | eine JSON-Datei je Lauf, `session.json`, `package-size.json`, `protocol.md` |
| `results/stills/` | verkleinerte Vergleichsbilder `<GPU>-<Engine>-<Weg>-<Bild>.jpg` aus dem Browser-Test |

## Befehle

```bash
npm run bench -- --dry-run     # Plan mit offenen und fertigen Läufen, misst nichts
npm run bench                  # Reihen H, G, E, L, M auf beiden GPUs, rund eine Stunde
npm run bench -- --device uhd  # nur Intel UHD (gewertet), rund 40 Minuten
npm run bench -- --device rtx  # nur RTX 4080 (berichtet), rund 20 Minuten
npm run bench:size             # Paketgröße je Engine
npm run bench:report           # Auswertung und Protokoll
npm run bench:page             # Seite von Hand öffnen, z. B. /index.html?engine=three&path=webgl2
```

| Schalter | Wirkung |
| --- | --- |
| `--device uhd,rtx` | nur diese GPUs |
| `--series H,G,E,L,M` | nur diese Reihen, siehe "Reihen zusammen messen" |
| `--series S --device uhd --ladder-engine babylon` | Sparstufen 1 bis 3 der gewählten Engine |
| `--out <Ordner>` | anderer Ergebnisordner, auch für `bench:size` und `bench:report` |
| `--allow-foreign-monitor` | erlaubt einen Monitor an der anderen GPU; das Protokoll nennt es |
| `--fake --out <Ordner>` | Probelauf mit einer Attrappe statt der Engines; die Auswertung lehnt solche Dateien ab |

## Vor der Messung

- Netzteil anschließen, andere Programme schließen.
- Für die Intel UHD muss das eingebaute Display an sein (Deckel offen, Desktop erweitert). Sonst bricht der Treiber ab.
- Der Monitor muss wach sein und mit fester Rate laufen. Weicht die leere Szene mehr als 5 % von der Windows-Angabe ab, zählt der Lauf nicht. Nach drei Versuchen hält der Treiber an.
- Das Messfenster liegt immer im Vordergrund. Es nicht minimieren oder schließen.

## Verhalten

- Jeder Lauf bekommt ein frisches Chrome mit eigenem Wegwerfprofil. Das Chrome des Nutzers bleibt unberührt.
- **Abbruch:** Jederzeit mit Strg+C. Der Treiber schließt sein Chrome und löscht das Wegwerfprofil; der unterbrochene Lauf zählt nicht als Versuch. Ein zweites Strg+C beendet sofort, dann kann ein Ordner `auenzwist-bench-*` in `%TEMP%` liegen bleiben. Der nächste Aufruf mit denselben Schaltern macht beim ersten offenen Lauf weiter. Haben sich Seite, GPU, Auflösung oder Bildrate geändert, lehnt er den Ordner ab.
- **Ungültige Läufe** bleiben als `<Lauf>.try1.json` bis `.try3.json` liegen, danach gilt der Lauf als gescheitert. Zum erneuten Versuch diese Dateien löschen. Ist die Runde schon abgeschlossen, alle Dateien dieser Runde und GPU löschen, damit sie wieder Referenzläufe an beiden Enden bekommt.
- **Drift:** Weichen die Referenzläufe einer Runde um mehr als 5 % ab, wird die Runde einmal wiederholt. Die alten Dateien heißen dann `<Lauf>.drift.json`.
- **Reihen zusammen messen:** H und G müssen im selben Aufruf laufen, denn `t_B` verbindet beide. Ist der letzte Referenzlauf einer Runde fertig, lehnt der Treiber weitere Reihen in diesem Ordner ab. Nachträgliche Reihen brauchen mit `--out` einen eigenen Ordner. Die Sparstufen (S) haben eine eigene Runde und sind davon nicht betroffen.
- **Name eines Laufs:** `<Reihe>-<GPU>-<Engine>-<Weg>-<Figuren>-<Runde>`, z. B. `H-uhd-three-webgpu-800-1`. `T` ist die leere Szene, `R` die Referenz (`a` am Anfang, `b` am Ende), `W` der wiederholte Start, `S1` bis `S3` die Sparstufen (`S1G` mit Sonde).
- Der Messserver lauscht nur auf `127.0.0.1`, liefert nur die gebaute Seite und nimmt nur den gerade erwarteten Lauf an. Die Seite kann nichts von fremden Servern laden.

## Standbildvergleich

`npx playwright test --project=benchmark-uhd --project=benchmark-rtx` prüft vor der Messung Start, Weg, GPU, Zeichenaufrufe, Dreiecke und die Standbilder nach Abschnitt 6.7. Vorhandene Vergleichsbilder werden nur mit `--update-snapshots` ersetzt.

## Festlegungen des Treibers

- Weichen Zeichenaufrufe oder Dreiecke des letzten Bildes von der Tabelle in 6.1 ab, ist der Lauf ungültig. Der Ausgabedurchgang von Three.js (ein Aufruf, ein Dreieck) ist erlaubt. Maskenbilder sind ausgenommen, weil Three.js bei der Figurenmaske den Schattendurchgang weglässt.
- Nach dem Aufwärmen beginnt die Bildfolge wieder bei 0. Eintrag `i` enthält die Arbeit von Bild `i` und die Zeit bis zum nächsten Bild.
- `refreshMsBefore` und `refreshMsAfter` stammen aus Windows. Die Auswertung nimmt `T0` aus den Läufen `T`: die kleinste Bildzeit, die mindestens 10 % der Bilder auf 10 % genau teilen.
- Jeder Lauf muss zum Bildtakt des Monitors passen (Abschnitt 6.4), sonst ist er ungültig.
- `gpuP50` braucht Werte für mindestens 75 % der Bilder, sonst ist es `null`.
- `gpuLoad` ist die mittlere 3D-Last des eigenen GPU-Prozesses je LUID.
- Der JS-Speicher wird nur in Runde 1 der Reihe H gemessen, weil die Abfrage lange dauern kann.
- Eine Engine gilt nur dann als "startet nicht", wenn alle Versuche schon beim Start der Engine scheitern.
- Bei Stichfolge 3 gelten Gegenprobe und Rasterregel wie in den gewerteten Zellen.
