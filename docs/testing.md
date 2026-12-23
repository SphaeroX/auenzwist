# Testing-Strategie

> Wann lesen: bevor du Tests schreibst oder die Test-Konfiguration änderst.

## Testing-Suite

- **Vitest** für TypeScript-Logik; nutzt dieselbe Umgebung wie Vite.
- **Playwright** für echte Browser: Chromium, Firefox, WebKit und ein Handyprofil.
- **cargo test** für die Simulation.

## TDD-Ablauf (verbindlich)

1. Red: Test schreiben, ausführen, Fehlschlag prüfen.
2. Green: minimalen Code schreiben, bis der Test besteht.
3. Refactor: aufräumen, Tests bleiben grün.

## Befehle

```bash
npm test                                   # alle Vitest-Tests
npx vitest run tests/unit/<name>.test.ts   # eine Datei
npx vitest run -t "<Testname>"             # ein Test
npm run test:e2e                           # alle Browser-Tests
npx playwright test --project=chromium     # ein Browser
npm run test:sim                           # alle Rust-Tests
cargo test <testname>                      # ein Rust-Test
```

Vor dem ersten Browser-Test einmal `npx playwright install` ausführen. Solange es weder Tests noch `crates/sim` gibt, melden die Befehle "keine Tests" oder einen leeren Workspace; das ist bis Task_03 bzw. Task_04 erwartet.

## Welche Tests wann ausführen

- Änderung in `src/` oder `server/`: passende Tests in `tests/unit/`
- Änderung an Oberfläche oder Grafik: zusätzlich passende Tests in `tests/e2e/`
- Änderung in `crates/sim/`: `npm run test:sim` und ab Task_05 der browserübergreifende Prüfsummen-Test
- Änderung am Nachrichtenformat zwischen Rust, Anzeige und Server: komplette Suite

## Fertig-Kriterien

1. Tests des betroffenen Bereichs laufen grün.
2. `npm run typecheck` und `npm run lint` laufen ohne Fehler, bei Rust auch `npm run lint:sim`.
3. Kein bestehender Test wurde geändert, gelöscht oder abgeschwächt (außer ausdrücklich beauftragt).

## Harte Regeln

- Bei fehlschlagendem Test wird die Implementierung korrigiert, nicht der Test.
- Höchstens 3 Reparaturversuche pro fehlschlagendem Test; danach anhalten und berichten.
- Muss ein bestehender Test geändert werden: Grund nennen und Freigabe abwarten.

## Teststruktur

- `tests/unit/<name>.test.ts` für Vitest, `tests/e2e/<name>.spec.ts` für Playwright
- `tests/sim/<name>.rs` für Rust; jede Datei in `crates/sim/Cargo.toml` als `[[test]]` mit `path = "../../tests/sim/<name>.rs"` eintragen, weil Cargo sie dort nicht selbst findet
- Zufall in Tests immer mit festem Startwert
- Balance- und Messläufe getrennt von schnellen Tests halten

---

Pflege: Bei Änderungen an Testing-Suite oder -Strategie diese Datei sofort aktualisieren.
