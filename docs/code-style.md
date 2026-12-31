# Code-Styling und Formatierung

> Wann lesen: vor dem Schreiben, Ändern oder Formatieren von Code.

## Werkzeuge

- TypeScript, JSON, CSS: Biome – `npm run format`, prüfen mit `npm run lint`, Regeln in `biome.json`. Ausgenommen sind `docs/design/` (Referenzmaterial, kein Anwendungscode) und `benchmarks/results/` (Rohdaten der Messung, bleiben unverändert).
- Rust: rustfmt und Clippy – `npm run format:sim` (`scripts/format-sim.mjs`, weil `cargo fmt` unter Windows an der Länge der Befehlszeile scheitert), prüfen mit `npm run lint:sim`, Regeln in `Cargo.toml` und `clippy.toml`

## Verbindlich

- In `crates/sim` und `tests/sim` keine Gleitkommazahlen (auch die Typen `f32` und `f64` sind gesperrt), keine Systemzeit, keine `HashMap`. Das Crate übernimmt die Regeln mit `[lints] workspace = true`.
- Lint-Regeln nicht per `allow` oder `biome-ignore` umgehen, ohne den Grund danebenzuschreiben.
- Gestaltungswerte nur aus den zentralen Design-Tokens.
- Sichtbare Texte nur über Sprachschlüssel.

---

Pflege: Bei Änderungen an Stil- oder Tool-Regeln diese Datei sofort aktualisieren.
