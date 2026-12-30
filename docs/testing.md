# Testing-Strategie

> Wann lesen: bevor du Tests schreibst oder die Test-Konfiguration änderst.

## Testing-Suite

- **Vitest** für TypeScript-Logik; nutzt dieselbe Umgebung wie Vite.
- **Playwright** für echte Browser: Chromium, Firefox, WebKit und ein Handyprofil.
- **Playwright-Projekte `benchmark-uhd` und `benchmark-rtx`** für die Messszene mit den echten Engines: installiertes Chrome, je eine GPU des Messlaptops. Sie führen nur `tests/e2e/benchmark-*.spec.ts` aus, alle anderen Projekte überspringen diese Dateien. Fehlt die GPU, werden die Tests übersprungen.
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
npm run test:e2e                           # alle Browser-Tests, braucht Chromium, Firefox und WebKit
npx playwright test --project=chromium     # ein Browser
npx playwright test demo --project=chromium   # Demo: eine Partie im fertigen Bau
npx playwright test --project=benchmark-uhd --project=benchmark-rtx   # Messszene auf beiden GPUs
npx playwright test -g "still images" --update-snapshots             # dazu Vergleichsbilder erneuern
npm run bench -- --dry-run                 # Plan der Engine-Messung, misst nichts
npm run test:sim                           # alle Rust-Tests
cargo test <testname>                      # ein Rust-Test
```

Vor dem ersten Browser-Test einmal `npx playwright install` ausführen. Ohne diesen Download nimmt `E2E_CHANNEL=chrome` das installierte Chrome, aber nur für das Projekt `chromium`. Dann immer `--project=chromium` angeben: Seit dem Determinismus-Test scheitern `npm run test:e2e` und Aufrufe ohne `--project`, wenn Firefox oder WebKit fehlt.

Vor den Browser-Tests baut Playwright das Spiel und liefert es auf Port 4179 aus (`webServer` in `playwright.config.ts`). Sind nur `benchmark-*`-Projekte gewählt, entfällt das, damit nichts neben der Messung läuft.

Umgebungsvariablen für das Projekt `chromium`:

| Variable | Wirkung |
|---|---|
| `E2E_CHANNEL=chrome` | installiertes Chrome statt des geladenen Browsers |
| `E2E_DIST=<Ordner>` | prüft diesen fertigen Bau, statt neu zu bauen |
| `E2E_PORT`, `E2E_PAGES_PORT` | andere Ports statt 4179 und 4180 |
| `E2E_SOFTWARE=1` | zeichnet ohne GPU wie auf den Rechnern von GitHub, mit weniger Bildpunkten und ein Test nach dem anderen; nur für Funktion, nicht für Bildvergleiche |

`npm test` nicht neben Browser-Tests oder Bauten laufen lassen: Unter Last überschreiten einzelne Tests ihre 5 s. Bei einer Zeitüberschreitung allein wiederholen. `benchmark-frame.test.ts` braucht allein schon Sekunden und läuft deshalb in `vitest.config.ts` als eigenes Projekt nach allen anderen.

## Auslieferung

- `npm run check:build` prüft den fertigen Bau in `dist/`: alle Dateien zusammen unter 25 MB, Lizenztexte vorhanden (`scripts/check-build.mjs`, Test `build-check`).
- `tests/e2e/pages.spec.ts` spielt den Bau in einem Unterordner wie auf GitHub Pages: keine Konsolenfehler, keine fehlenden Dateien, keine fremden Anfragen, erster Download unter 25 MB.
- `tests/e2e/graphics.spec.ts` setzt ein Gebäude mit WebGL2 und mit WebGPU und prüft die Meldung ohne beides. Ohne WebGPU, mit WebGPU nur in Software oder auf Intel wird der WebGPU-Test übersprungen, weil das Spiel dort WebGL2 nimmt.
- `tests/e2e/loading.spec.ts` bricht das Laden ab, einmal vor der Simulation und einmal beim Malen der Landschaft, und beginnt danach eine Partie.
- `tests/unit/build-workflow.test.ts` sichert die Schutzregeln des Workflows (Freigabe, Rechte, nur offizielle Actions).
- Ohne GPU brauchte der Demo-Test auf dem Laptop, begrenzt auf 4 Prozessor-Threads, 2 Minuten bei einer Grenze von 4. Mit 2 Threads waren es ebenfalls 2,0 Minuten. Auf den Rechnern von GitHub ist er noch nie gelaufen; reicht die Zeit dort nicht, zuerst das melden, nicht den Test kürzen.

## Demo von Hand und im Test

- `tests/e2e/settings.spec.ts` ändert eine Taste, lädt neu und benutzt sie, versucht eine belegte Taste und prüft Fokus und "Tastenkürzel aus", nur in Chromium. Gesten mit Fingern prüfen `tests/unit/input-touch.test.ts` und `ui-same-command.test.ts`.
- `tests/unit/input-world.test.ts` schickt Maus-, Finger-, Stift- und Tastenereignisse durch `WorldInput` bis zum Befehl, ohne Browser; die nachgestellte Seite steht in `tests/support/input-page.ts`, auf Wunsch mit der echten Kamera.
- `tests/unit/input-quick-keys.test.ts` prüft Eingabe, die einer Pfeiltaste noch vor dem nächsten Bild folgt.
- `tests/e2e/ways.spec.ts` baut eine Siedlung aus Weg, Holzfäller, Steinbruch, Eisengrube und Lagerhaus auf, bis Holz, Stein und Eisen ankommen, und reißt einen mit der Maus gewählten Weg ab, nur in Chromium. Bekannte Schwäche: Selten ist er in der Zeile rot, die den Holzvorrat vergleicht (einer von 6 Läufen, 131 statt 127), auch auf dem Stand vor Task_10. Nicht abschwächen, einzeln wiederholen.
- `tests/e2e/folk.spec.ts` öffnet das Stimmungsfenster mit der Tastatur, zählt die Gründe zusammen, baut eine Schenke und prüft, dass sie als Grund erscheint, nur in Chromium. `mood-window.spec.ts` prüft, dass das Fenster die Bauleiste auch in niedrigen Fenstern frei lässt, ebenfalls nur dort.
- `tests/e2e/trade.spec.ts` baut ein Backhaus ohne Korn und liest den Engpass, baut Kornfeld und Mühle, bis Brot im Lager liegt, und verkauft am Markt Stein, bis der Preis fällt; dazu Fokus und Lage der Fenster bei 1280 x 720 und 1440 x 900. Nur in Chromium, rund 2 Minuten.
- `tests/e2e/keyboard-way.spec.ts` prüft den Weg mit Tab (Fenster, Bauen, Fokusring) und dass die Karte die offene Tafel frei lässt, nur in Chromium.
- `tests/e2e/demo.spec.ts` spielt mit echter Simulation und echter 3D-Welt, nur in Chromium: Holzfäller, Dorf, Trupp ausbilden und bewegen, aufgeben. Der Test bedient nur, was auch Spieler sehen.
- `tests/e2e/land.spec.ts` lädt ein großes Land über die Adresse und prüft, dass die Karte gezeichnet ist, nur in Chromium.
- Adressparameter (`src/ui/page-options.ts`): `?seed=7` legt die erste Karte fest, `?size=256&seats=2` Größe und Sitze, `?tempo=12` vervielfacht das Tempo (höchstens 20), `?wayfield=1` zeigt zur Fehlersuche das Entfernungsfeld des gewählten Trupps, `?steward=1`, was der Computer bauen will und warum.
- Oberfläche ohne 3D: `npx vite --config tests/support/flat.config.ts`
- Mehrere Vite-Entwicklungsserver zugleich teilen sich `node_modules/.vite`. Meldet ein laufender Server danach `504 (Outdated Optimize Dep)` und bleibt die Seite leer, den Server neu starten.
- 3D-Welt ohne Simulation: `node tests/pages/shoot-world.mjs <Ordner> near,mid,far webgpu NVIDIA quality=high` fotografiert `tests/pages/world.html`. Die Burg steht dort wie in den Spielregeln auf 8 x 8 Feldern; `"quality=high&castle=4"` zeigt die kleine Bauform. `fallen` und `fallenNear` zeigen die Ruine der Burg, `burning` die brennende Burg, `garden` den Garten am Hang.
- Truppen ohne Simulation: `node tests/pages/shoot-war.mjs <Ordner> "nah:war.html?act=walk&zoom=1" --gpu=Intel --size=1200x675` fotografiert `tests/pages/war.html` und nennt Bildzeit, Zeichenaufrufe und Dreiecke. `battle=800&act=fight` stellt zwei Heere auf, `kinds=3` nur die ersten drei Arten, `--root=<anderer Stand>` misst einen anderen Stand.
- Mauern ohne Simulation: dasselbe Skript mit `"mauer:walls.html?show=course&zoom=0.7"`. `show` kennt `course`, `stages`, `wood`, `plan`, `fall`, `many` und `none`, `men=1` stellt Schützen hinauf, `quality=low&path=webgl2` misst wie auf einfacher Grafik.
- Balancebericht: `cargo test --release --test balance -- --ignored --nocapture report`
- Länge der Partien und Siege je Stufe, rund 4 Minuten: `PACING_SEEDS=2000-2120 cargo test --release --test balance -- --ignored --nocapture pacing`. Nach jeder Änderung an Werten oder Regeln laufen lassen und mit der Tabelle in `docs/demo.md` vergleichen.
- `tests/sim/crowd.rs` prüft Abstand und Gedränge der Männer, `tests/sim/long_feud.rs` das sichere Ende langer Partien, `tests/sim/passing.rs` Engstellen und Platztausch, `at_the_goal.rs` den Platztausch am Ziel, `between_foes.rs` Trupps zwischen zwei Feinden, `to_and_fro.rs` Nachzügler, die auf der Stelle treten. Die Suche nach hängenden Trupps (`hanging`) steht in `docs/demo.md`.
- **Wegfindung:** `tests/sim/fields.rs` vergleicht reparierte Felder und Inseln mit einer eigenen, vollen Berechnung und Wege mit von Hand gerechneten Kosten, `narrows.rs` schickt 300 Mann durch Furten und versperrt Wege, `field_state.rs` belegt, dass Vergessen und Ansehen von Feldern nichts ändert, `stuck.rs` spielt zwei Karten, auf denen früher ein Ritter hing. `goals.rs` baut Ziele während des Marsches zu und prüft das gemeinte Feld einer Gruppe, `at_rest.rs` ein nahes Gebäude neben zu fernen Bogenschützen, `closed_ground.rs` den Platztausch auf überfluteten Feldern, `tests/unit/ui-group-way.test.ts` den Marschbefehl für mehrere Trupps. `tests/e2e/way-field.spec.ts` prüft, dass die Anzeige der Felder nur mit `?wayfield=1` Daten bekommt.

## Gleicher Spielstand überall

- `tests/sim/numbers.rs` prüft Prüfsumme, Zufall und Winkel gegen fremde Referenzwerte, `save.rs` Speichern, Laden und das Ablehnen beschädigter oder gefälschter Daten, `save_checks.rs` jede einzelne Prüfung beim Laden und die Summe der Karte, `orders.rs` Befehle mit Zieltakt, `orders_after_end.rs` Befehle nach dem Ende der Partie, `replay.rs` Wiederholungen über 10.000 Takte, `divergence.rs` das Finden einer Abweichung.
- `tests/sim/common/script.rs` spielt nur nach dem Zustand: gleicher Stand, gleiche Befehle.
- `tests/unit/sim-exports.test.ts` prüft die Exporte der gebauten `sim.wasm`. `tests/unit/build-lint.test.ts` belegt in einem Wegwerf-Crate außerhalb des Projekts, dass die Lint-Regeln anschlagen. `tests/unit/build-wasm-optimizer.test.ts` schickt die ganze `sim.wasm` durch die Optimierung von V8; aussagekräftig ist das nur mit Node 24 auf GitHub.
- **Browserübergreifend:** `tests/e2e/determinism.spec.ts` spielt mit der `sim.wasm` aus `dist/` 10.000 Takte mit Befehlen, speichert auf halbem Weg und lädt in eine frische Instanz. Alle Teilsummen (alle 100 Takte) und der Spielstand müssen dem nativen Lauf gleichen. Braucht keine GPU und dauert rund 5 s. Läuft in `chromium`, `firefox` und `webkit`; alle anderen Browser-Tests nur in `chromium`: `npx playwright test determinism --project=firefox --project=webkit`
- **Eigene Wege:** `tests/e2e/ways-determinism.spec.ts` legt Wege, reißt sie ab und vergleicht wie oben mit `tests/sim/ways_recording.rs`, nur in Chromium.
- Den Vergleichswert rechnet `tests/sim/recording.rs` bei jedem Lauf frisch, gestartet von `tests/support/native-match.ts` (braucht `cargo`). Meldet der Test einen veralteten Bau, zuerst `npm run build` oder `npm run build:sim`.
- **Eigenes Volk:** `tests/e2e/folk-determinism.spec.ts` baut Käserei, Brunnen und Festwiese und vergleicht wie oben mit `tests/sim/folk_recording.rs`, nur in Chromium.
- **Eigene Ketten und Handel:** `tests/e2e/trade-determinism.spec.ts` baut alle acht Betriebe, handelt und verschifft und vergleicht wie oben mit `tests/sim/trade_recording.rs`, nur in Chromium.
- **Große Heere:** `tests/e2e/march-determinism.spec.ts` lässt 800 Mann auf 128 und 256 Feldern marschieren, während Häuser und Wege entstehen und verschwinden, und vergleicht wie oben mit `tests/sim/march_recording.rs`. Läuft im Projekt `chromium` und startet Firefox und WebKit selbst; ist einer nicht installiert, wird sein Test übersprungen.
- **Gefecht:** `tests/e2e/war-determinism.spec.ts` lässt 420 Mann aller Arten auf beiden Landgrößen kämpfen, mit Pfeilen, Pionieren und Flucht, und vergleicht Summen und `sim_war` mit `tests/sim/war_recording.rs`. Läuft wie der Marsch in allen drei Browsern.
- **Belagerung:** `tests/e2e/walls-determinism.spec.ts` lässt eine besetzte Steinmauer mit Tor, Breschen, Ausbessern und Palisadenbau bestürmen und vergleicht Summen und `sim_walls` mit `tests/sim/walls_recording.rs`, ebenfalls in allen drei Browsern.
- **Belagerungsgerät:** `tests/e2e/siege-determinism.spec.ts` lässt Leitern, Ramme, Schleuder, Schutzdach, Feuer, Bienen und Steine wirken und vergleicht Summen und `sim_siege` mit `tests/sim/siege_recording.rs`, in allen drei Browsern. In Chrome misst es zudem die Schrittzeit mit 800 Mann und 12 Geräten.
- **Siedlung des Computers:** `tests/e2e/town-determinism.spec.ts` lässt ihn auf 128 und 256 Feldern bauen, ab Minute 0 und ab Minute 10, und vergleicht Summen, Ziele, Gründe und Bauplätze mit `tests/sim/town_recording.rs`, in allen drei Browsern. In Chrome darf ein Schritt im Mittel höchstens 2 ms dauern.
- **Gefecht im Spiel:** `tests/e2e/war.spec.ts` rüstet im fertigen Spiel jede Art aus, wechselt die Formation und lässt 400 gegen 400 kämpfen, nur in Chromium, rund 3 Minuten. Die beiden Spielstände druckt `tests/sim/war_field.rs`; `tests/support/native-field.ts` schickt sie statt des Startbefehls an den Worker. `war-pause.spec.ts` hält dasselbe Gefecht dreimal an und lässt es weiterlaufen.
- `tests/unit/sim-native.test.ts` macht denselben Vergleich in Node und meldet eine eingebaute Abweichung, `sim-divergence.test.ts` prüft die Meldung selbst, `sim-save.test.ts` Speichern und Laden zwischen Anzeige und Worker, `sim-failure.test.ts` den ausgefallenen Worker und das Speichern ohne Partie. `build-browsers.test.ts` sichert, dass der Workflow alle drei Browser nutzt.
- Keine festen Prüfsummen von Partien in Tests eintragen, sie ändern sich mit jeder Regel.
- Prüfsummen-, Speicher- und Ladezeit: `cargo test --release --test save -- --ignored --nocapture times`

## Neue Länder

- `tests/sim/land.rs` prüft Fairness und Zusammenhang an 500 Ländern aus 500 verschiedenen Startwerten über beide Größen und 2 bis 4 Sitze. Gemessen wird wie im Spiel ab dem Burgtor, alle Burgen stehen im Weg. `land_places.rs` zählt Bauplätze und Bauland nach; die Startwerte in `NEEDS_CHECKS` fallen nur durch, wenn die Prüfung im Generator fehlt. `land_balance.rs` spielt wie `balance.rs`, aber auf dem kleinen Land. Weiter prüfen `rivers.rs` Lauf und Ende des Wassers, `land_size.rs` Wege, Bauen und Kämpfen auf großen Karten, `land_save.rs` Speichern und Laden, `land_match.rs` ganze Partien bis zum Sieg auf dem kleinen Land, `land_tempo.rs` die Dauer (aussagekräftig nur mit `--release`, die Messungen warten aufeinander), `land_sight.rs`, dass mindestens 90 % der Burgen am Anfang Holz und ebenso viele Stein sehen.
- Balance auf dem kleinen Land messen: `PACING_SEEDS=2000-2120 cargo test --release --test land_balance -- --ignored --nocapture pacing` (etwa 10 Minuten), mit `PACING_ONLY="Medium builder"` nur eine Spielweise. Ergebnisse stehen in `docs/demo.md`.
- Das Kartenbild prüfen `ui-land-picture`, `ui-land-castles` (jedes Vorkommen hat ein Zeichen, nichts liegt hinter einer Burg) und `ui-land-steps`. `memory.spec.ts` prüft, dass eine beendete Partie ihren Speicher freigibt. Bekannte Schwäche: Unter voller Rechenlast ist nach der ersten Partie manchmal noch eine Welt da (50 statt 14 MB, 3 von 12 Läufen; vor Task_10 4 von 18), nach der dritten nie (15 bis 16 MB), also kein Leck. Ohne Last waren 21 von 21 Läufen grün. Nicht neben Messungen starten.
- Echte neue Länder für Tests der Anzeige zeichnet `tests/support/new-land.ts` aus der gebauten `sim.wasm`, also vorher `npm run build:sim`.
- `tests/unit/sim-land.test.ts` prüft Exporte, Client und Vorschau und vergleicht 48 Länder und eine Partie mit dem nativen Lauf. Denselben Vergleich macht `determinism.spec.ts` in allen drei Browsern; die Vergleichswerte rechnet `tests/support/native-land.ts` jedes Mal neu.

## Welche Tests wann ausführen

- Änderung in `src/` oder `server/`: passende Tests in `tests/unit/`, nach Bereich benannt: `npx vitest run sim-`, `ui-`, `input-`, `i18n-` oder `world-`
- Änderung an Zeichenreihenfolge, Schatten, Instanzpuffern oder Bodennetz: `npx vitest run world-tempo`, danach die Bildzeit auf der Intel UHD gegen die Tabelle in `docs/architecture.md` prüfen
- Änderung am Zusammenspiel (`src/ui/app.ts`, `src/ui/match.ts`, `src/sim/`, `src/world/create-view.ts`): zusätzlich der Demo-Test
- Änderung an Oberfläche oder Grafik: zusätzlich passende Tests in `tests/e2e/`
- Änderung an Bau, Workflow, Lizenztexten oder Dateipfaden: `npx vitest run build-`, dann `npm run build`, `npm run check:build` und `npx playwright test pages graphics --project=chromium`
- Änderung in `benchmarks/shared/`: `npx vitest run benchmark-`; Referenzwerte stehen in `docs/research/Task_03-engine-measurement.md`, Abschnitt 8
- Änderung in `benchmarks/run/`, `benchmarks/three/`, `benchmarks/babylon/` oder der Messseite: `npx vitest run benchmark-` und die beiden Playwright-Projekte `benchmark-*`. Messbefehle und Bedienung stehen in `benchmarks/README.md`
- Änderung in `crates/sim/`: `npm run test:sim`, dann `npm run build` und `npx vitest run sim-`, danach `npx playwright test determinism --project=chromium` (mit `E2E_CHANNEL=chrome` ohne Download). Sind Firefox und WebKit installiert, zusätzlich `--project=firefox --project=webkit`
- Änderung an Zustand, Spielstand, Prüfsummen oder Befehlen: zuerst `cargo test --test save --test save_checks --test orders --test orders_after_end --test replay --test divergence`
- Änderung an Aufstellung oder Häusern (`houses.rs`): `cargo test --test duel`, dann `npm run build:sim` und `npx vitest run sim-houses`. `duel.rs` lässt zwei Computer gegeneinander spielen (schwer schlägt leicht in mindestens 85 von 100 Partien), lädt, wiederholt und fälscht Partien mit Häusern und zweitem Computer
- Änderung am Generator (`land.rs`, `river_net.rs`, `places.rs`, `relief.rs`): zuerst `cargo test --test land --test rivers --test land_places`, dann `--test land_match` und mit `--release` `--test land_tempo`
- Änderung am Ziehen oder Zeichnen von Wegen: `npx vitest run ui-match-line ui-way-hints input-line ui-building-panel ui-place-signs world-ways world-forecourt world-warm-up`, dann `ways.spec.ts`. Simulation und 3D-Welt mit Wegen stellt `tests/support/way-fakes.ts` nach.
- Änderung an Wegen, Laufkosten oder Warenfluss: zuerst `cargo test --test ways --test ways_rules --test ways_save --test trails --test goods --test full_store`, dann `npm run build:sim` und `npx vitest run sim-ways`. `goods.rs` führt von außen Buch über jede Ware, 5000 Takte auf beiden neuen Ländern. Laufkosten ändern die Siegquoten, also danach die Tabellen in `docs/demo.md` prüfen
- Änderung an Wegfindung oder Bewegung (`field.rs`, `ground.rs`, `path.rs`, `movement.rs`): zuerst `cargo test --release --test fields --test narrows --test field_state --test goals --test at_rest --test closed_ground --test stuck --test passing --test to_and_fro --test at_the_goal --test crowd --test gate`, nach `npm run build` `npx playwright test march-determinism way-field --project=chromium`. Ändert sich ein Weg, danach die Siegquoten messen
- Änderung an Volk, Nahrung oder Stimmung: zuerst `cargo test --test folk --test folk_rules --test folk_save --test economy --test goods`, dann `npm run build:sim` und `npx vitest run sim-folk`, zuletzt `cargo test --release --test folk_balance`. `folk.rs` prüft die Summe der Gründe in jedem Takt langer Partien voller Unglücke, `folk_balance.rs` ob sich die Sorge um das Volk lohnt (alle Zahlen mit `-- --ignored --nocapture`). `folk_styles.rs` prüft nichts, sondern misst dasselbe für alle drei Spielweisen
- Änderung an der Anzeige von Volk und Stimmung: `npx vitest run ui-folk ui-mood world-folk world-well-plan world-models world-fires`, dann `folk.spec.ts` und `mood-window.spec.ts`. Zustände dafür baut `tests/support/folk-state.ts`.
- Änderung an Ketten, Markt oder Flößen: zuerst `cargo test --test trade_chains --test trade_market --test trade_rafts --test trade_lack --test trade_effects --test trade_books --test trade_save --test trade_layout --test trade_opponent --test trade_details --test trade_answer`, dann `npm run build:sim` und `npx vitest run sim-trade`, zuletzt `cargo test --release --test trade_strength -- --nocapture` (keine von sechs Bauweisen ist nach 15 Minuten mehr als 20 % stärker). Die Erwartungen stammen aus `docs/research/Task_10-economy.md`, nie aus dem Code. `trade_books.rs` führt von außen Buch über jede Ware, während gehandelt, abgerissen und zerstört wird. Siegquoten je Bauweise misst `PACING_SEEDS=2000-2120 cargo test --release --test trade_styles -- --ignored --nocapture wins`, die Schrittzeit `steps`. Den Spieler dafür spielt `tests/sim/common/builder.rs`. Markt zusammen mit der Sorge um das Volk, spätes Brot und Käsereien misst `trade_mix.rs` (`MIXES`, `LEVELS`, `PACING_SEEDS`). Beim Einstellen des Computers immer mit anderen Startwerten nachmessen als denen, mit denen eingestellt wurde.
- Änderung an Truppen, Formationen oder Gefecht: zuerst `cargo test --test war_counters --test war_damage --test war_arrows --test war_flight --test war_sapper --test war_training --test war_save --test war_layout --test war_opponent --test war_rules --test war_mixed --test shared_place --test lost_recruits`, dann `npm run build:sim` und `npx vitest run sim-war`, nach `npm run build` `npx playwright test war-determinism --project=chromium`. Die Erwartungen sind von Hand aus den Tabellen in `docs/demo.md` gerechnet. `war_rules.rs` hält je Test eine Einzelregel fest, die in keinem ganzen Gefecht auffällt. Alle Paare mit höchstens 5 % Kostenunterschied druckt `cargo test --release --test war_mixed -- --ignored --nocapture even`, ein Turnier gemischter Heere `... tournament` (mit `MIXED_MONEY=820` nur eine Summe), die Schrittzeit mit 800 Mann `cargo test --release --test war_performance -- --nocapture`. Siegquoten messen `land_balance.rs` und, für einen Spieler mit allen Arten, `war_balance.rs`
- Änderung an Mauern: zuerst `cargo test --release --test walls_line --test walls_gate --test walls_breach --test walls_top --test walls_collapse --test walls_mend --test walls_fields --test walls_save --test walls_siege --test walls_opponent --test walls_leave --test walls_feint --test walls_rules --test walls_strength`, dann `npm run build:sim` und `npx vitest run sim-walls`, nach `npm run build` `npx playwright test walls-determinism --project=chromium`. `walls_performance` misst 800 Mann in einer Belagerung (nur mit `--release`), `walls_balance` einen Spieler, der sich einmauert, auch mit vier Steinbrüchen (`-- --ignored --nocapture`). `walls_strength` hält fest, wie lange ein Stück standhält. Ein Spielstand enthält das Land nicht: Tests zum Laden brauchen ein gezeichnetes Land, kein `level()`
- Änderung an der Belagerung: zuerst `cargo test --release --test siege_gear --test siege_ladder --test siege_fields --test siege_fire --test siege_sling --test siege_counters --test siege_save --test siege_stuck --test siege_bounds --test siege_opponent --test siege_climb --test siege_balance`, dann `npm run build:sim` und `npx vitest run sim-siege`, nach `npm run build` `npx playwright test siege-determinism --project=chromium`. Die Erwartungen stammen aus `docs/research/Task_14-siege.md`. `siege_climb` prüft, dass Trupps mit einem Angriffsbefehl eine stehende Leiter nutzen und nicht erstarren. `siege_balance` spielt 210 Belagerungen mit fünf Vorgehen gegen drei, druckt sie mit `-- --nocapture` und verlangt: insgesamt 35 bis 65 % Siege der Angreifer, je Vorgehen 20 bis 75 %, je Abwehr 30 bis 70 %, Median 240 bis 480 s, keine an der Zeitgrenze (andere Startwerte mit `SIEGE_FROM=1000`), `siege_performance` misst 800 Mann mit 12 Geräten (nur mit `--release`). `siege_recording` druckt die Aufzeichnung für die Browser
- Änderung an der Anzeige von Truppen, Kampf oder Ton: `npx vitest run ui-training ui-troop-weakness ui-squad sound- world-horse world-rider-fall world-figure-levels world-war-figures`, dann `war.spec.ts`; Zustände dafür baut `tests/support/war-state.ts`. Kosten viele Figuren mehr, die Bildzeit mit `shoot-war.mjs` nachmessen
- Änderung an der Anzeige von Mauern: `npx vitest run ui-wall sound-walls world-wall`, nach `npm run build` `npx playwright test walls.spec --project=chromium` (ziehen, Tor und Turm setzen, Trupp durchs Tor, mit der Tastatur hinauf, Einsturz, 500 Teile). Spielstände dafür druckt `tests/sim/walls_play.rs`, Zustände für Unit-Tests baut `tests/support/wall-fakes.ts`. Danach die Bildzeit nachmessen
- Änderung an der Anzeige der Belagerung: `npx vitest run ui-siege ui-jump sound-siege world-siege`, nach `npm run build` `npx playwright test siege.spec --project=chromium` (Ramme bauen und einsetzen, Leiter anlegen, erstes Tab nach R, Erklärungen ganz im Bild bei 1440 und 1280 px, Leiter umstoßen, Pech und Bienen, Steine; mehrere davon nur mit Tasten). Spielstände dafür druckt `tests/sim/siege_play.rs`, Zustände für Unit-Tests baut `tests/support/siege-fakes.ts`. Danach die Bildzeit nachmessen
- Änderung an der Anzeige von Waren, Markt oder Flößen: `npx vitest run ui-works ui-goods-panel ui-market-panel ui-trade-details world-works world-rafts world-warm-up`, dann `trade.spec.ts` und `trade-bar.spec.ts` (Rad, Pfeile und Einführung an der Bauleiste) und `build-bar-focus.spec.ts` (Tastatur: keine Kachel unter den Pfeilen). Zustände dafür baut `tests/support/trade-state.ts`.
- Änderung an der Wirtschaft des Computers (`steward.rs`, `town.rs`, `find_site`): zuerst `cargo test --release --test steward --test town --test town_recovery --test town_ways --test town_raid --test town_goal --test town_recording`, dann `npm run build:sim` und `npx vitest run sim-town-plan ui-town-plan ui-market-iron`, nach `npm run build` `npx playwright test town-determinism steward --project=chromium`. `steward.rs` rechnet Bedürfnisse von Hand nach, `town.rs` prüft Wissen, Befehle, Warenbilanz, Laden und Wankelmut, `town_recovery.rs` zerstört Betriebe, auch in Minute 4 bis 8 und mit leerem Lager, und misst die Erholung, `town_ways.rs` prüft seine Wege, die Lage hinter der Burg, die freie Straße vor dem Tor und dass die eigene Palisade kein Gebäude abschneidet, `town_raid.rs` greift ihn früh an. `steward.spec.ts` sucht im fertigen Spiel, was die Anzeige ankündigt, und prüft, dass sie ohne `?steward=1` fehlt
- Hält der Computer frühen Überfällen stand? `cargo test --release --test town_raid -- --ignored --nocapture` spielt drei Angreifer, die nicht auf fünf Trupps warten. Die Siegquoten aus `land_balance.rs` zeigen einen wehrlosen Anfang nicht. `RAID_SEEDS=2000-2120 RAID_CASES=128M,256H` wählt andere
- Steht die Siedlung nach 15 Minuten? `cargo test --release --test town_goal -- --ignored --nocapture` spielt 700 Partien in rund einer Minute. `TOWN_FROM=71000 TOWN_COUNT=100 TOWN_CASES=256M,128H` wählt andere. Zum Einstellen andere Startwerte nehmen als 910000 bis 910099, 940000 bis 940099 und 970000 bis 970099. Der Maßstab wird nicht aufgeweicht
- Änderung am Krieg des Computers (`assault.rs`, `storm.rs`, Heer in `opponent.rs`): zuerst `cargo test --test assault --test weak_spot --test storm --test defence --test tactics --test opponent --test match_flow --test walls_opponent`. `assault.rs` rechnet die Quote von Hand nach und sagt 1200 zufällige Schlachten voraus (mindestens 88 % richtig), `weak_spot.rs` rechnet Mauerziel und Ramme von Hand nach, `storm.rs` spielt Stürme auf ebenem Land (schwache Stelle, Ausfall, Abbruch, Überfall, Ramme, Laden) und prüft den Quelltext auf unerlaubtes Wissen, `defence.rs` prüft Warten bei Unterzahl, Heimruf, gestaffelten Abmarsch, den Aufschub einer angesagten Fehde und die Suche nach der Entscheidung ab Minute 25. Die Schwellen der Quote sind in beiden Dateien mit Heeren knapp darüber und darunter gesichert. Danach `stuck`, `land_balance`, `folk_balance` und `town` mit `--release`, weil jede Änderung alle Partien neu würfelt
- Änderung an Fehdebrief oder Frieden (`truce.rs`) und an jedem Befehl oder jeder Waffe, die schaden kann: `cargo test --test truce --test duel --test defence`, dann `npm run build:sim` und `npx vitest run sim-truce`. `truce.rs` prüft die Friedenstabelle aus `docs/research/Task_16-opponent-war.md`, Abschnitt 9, jede Schadensquelle in einer eigenen Szene und Tausende zufälliger Befehle im Frieden. Was Abtreten wert ist, misst `CEDE_SEEDS=1200000-1200200 CEDE_LEVELS=hard cargo test --release --test truce -- --ignored --nocapture`; erlaubt sind höchstens 5 Punkte mehr Siege
- Änderung an den Gewichten der Häuser (`houses.rs`): `cargo test --test houses --test truce`, dann `cargo test --release --test house_balance`. `houses.rs` spielt je Stufe 80 Duelle und prüft, dass man jedes Haus an Heer, Türmen und Markt erkennt, dazu jedes Gewicht einzeln. `house_balance.rs` läuft immer klein (je Haus und Stufe 60 Partien, keines über 75 %, rund eine Minute). Die Berichte `pairs` (alle Paare), `players` (Spielprogramme gegen jedes Haus) und `rushes` (früher Überfall mit zwei Trupps) druckt `HOUSE_SEEDS=1200000-1200060 HOUSE_LEVELS=hard cargo test --release --test house_balance -- --ignored --nocapture pairs`. 60 Startwerte sind 120 Partien je Paar. Die Startwerte 1 300 000 bis 1 300 199 und 1 500 000 bis 1 500 199 sind für Nachweise verbraucht, zum Einstellen dienen 1 200 000 bis 1 200 199
- Änderung am Computergegner: `cargo test --test balance --test land_balance --test town_raid`, bei neuen Werten beide Tabellen in `docs/demo.md` neu messen
- Änderung an `math.rs`, `rng.rs` oder `checksum.rs`: zuerst `cargo test --test numbers`
- Änderung an `clippy.toml`, `Cargo.toml` oder `lint:sim`: `npx vitest run build-lint`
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
