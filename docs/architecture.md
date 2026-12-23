# Tech-Stack und Architektur

> Wann lesen: vor Strukturänderungen, neuen Komponenten, neuen Abhängigkeiten.

## Tech-Stack

- Anzeige, Oberfläche, Lobby-Dienst: TypeScript, gebaut mit Vite
- Simulation: Rust, gebaut nach WebAssembly. Gewählt für mehr Rechenreserven bei vielen Einheiten; der Preis sind zwei Sprachen und ein aufwendigerer Build.
- Grafik: WebGPU mit WebGL2 als Pflicht-Rückfallebene
- Veröffentlichung: GitHub Pages für das Spiel, Cloudflare Workers mit Durable Objects für Lobbys und Befehlsweiterleitung
- Versionen stehen in `package.json` und `rust-toolchain.toml`

## Architektur

- Die Simulation läuft in einem Web Worker und kennt weder Grafik noch Netzwerk. So ruckelt das Bild nicht mit, und Hintergrund-Tabs bremsen sie weniger.
- Spieler, KI und Netzwerk verändern den Spielstand ausschließlich über Befehle. Gleicher Startwert und gleiche Befehle ergeben denselben Spielstand; darauf beruhen Online-Partien, Speichern und Wiederholungen.
- Die Anzeige bekommt Zustände vom Worker und interpoliert dazwischen. Kein SharedArrayBuffer voraussetzen, weil GitHub Pages die nötigen HTTP-Header nach bisherigem Stand nicht setzt.
- Inhalte (Gebäude, Truppen, Waren, Forschung, Ereignisse, Texte) stehen in Datendateien.
- Der Einzelspieler funktioniert ohne den Lobby-Dienst.

## Ordner

- `src/` Anzeige und Oberfläche, `crates/sim/` Simulation, `server/` Lobby-Dienst, `benchmarks/` Messszenen, `tests/` alle Tests. Ordner entstehen erst mit ihrem ersten Task.

## Erster Implementierungsschritt

Kein Generator nötig: Vite ist installiert, `index.html` und `src/` entstehen in den ersten Code-Tasks. Das Crate mit `cargo new --lib crates/sim` anlegen und in `Cargo.toml` unter `members` prüfen. Nicht ausgeführt.

## Offene Entscheidungen

- 3D-Engine: Three.js oder Babylon.js, Entscheidung nach Messung in Task_03
- Brücke zwischen Rust und TypeScript (z. B. `wasm-bindgen`): Task_04, vertieft in Task_05
- Lizenz, Repository-Name und Sichtbarkeit: Nutzer entscheidet vor der ersten Veröffentlichung in Task_04

---

Pflege: Bei Änderungen an Stack oder Architektur diese Datei sofort aktualisieren.
