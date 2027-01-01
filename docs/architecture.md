# Tech-Stack und Architektur

> Wann lesen: vor Strukturänderungen, neuen Komponenten, neuen Abhängigkeiten.

## Tech-Stack

- Anzeige, Oberfläche, Lobby-Dienst: TypeScript, gebaut mit Vite
- Simulation: Rust, gebaut nach WebAssembly. Gewählt für mehr Rechenreserven bei vielen Einheiten; der Preis sind zwei Sprachen und ein aufwendigerer Build.
- 3D-Engine: Babylon.js 9.40.0 (`@babylonjs/core`), siehe "3D-Engine"
- Grafik: WebGPU mit WebGL2 als Pflicht-Rückfallebene; auf einfacher Grafik WebGL2 zuerst
- Veröffentlichung: GitHub Pages für das Spiel, Cloudflare Workers mit Durable Objects für Lobbys und Befehlsweiterleitung
- Versionen stehen in `package.json` und `rust-toolchain.toml`

## Architektur

- Die Simulation läuft in einem Web Worker und kennt weder Grafik noch Netzwerk. So ruckelt das Bild nicht mit, und Hintergrund-Tabs bremsen sie weniger.
- Spieler, KI und Netzwerk verändern den Spielstand ausschließlich über Befehle. Gleicher Startwert und gleiche Befehle ergeben denselben Spielstand; darauf beruhen Online-Partien, Speichern und Wiederholungen.
- Die Anzeige bekommt Zustände vom Worker und interpoliert dazwischen. Kein SharedArrayBuffer voraussetzen, weil GitHub Pages die nötigen HTTP-Header nach bisherigem Stand nicht setzt.
- Inhalte (Gebäude, Truppen, Waren, Forschung, Ereignisse, Texte) stehen in Datendateien.
- Der Einzelspieler funktioniert ohne den Lobby-Dienst.

## 3D-Engine

Gewählt am 24.12.2026 nach der Messung in Task_03. Einzelheiten und Grenzen: [research/Task_03-engine-measurement.md](research/Task_03-engine-measurement.md), Abschnitt 11.

- **Babylon.js statt Three.js,** weil es auf der Intel UHD weniger GPU-Zeit braucht. Preis: das größere Paket, 509.622 gegen 240.317 Byte gzip.

  | Intel UHD, GPU-Zeit je Bild | Three.js 0.188.0 | Babylon.js 9.40.0 |
  | --- | --- | --- |
  | WebGL2, 800 Figuren | 20,98 ms | 18,27 ms |
  | WebGL2, 2.000 Figuren | 23,72 ms | 21,31 ms |
  | WebGPU, 800 Figuren | 28,98 ms (nur verworfene Läufe) | 21,12 ms |

- **Der Vorsprung ist knapp.** Der entscheidende Wert liegt mit 10,19 % kaum über der Schwelle von 10 %. Streng nach Messplan fehlen gültige WebGPU-Läufe von Three.js; die Wahl ist eine begründete Abweichung davon.
- **WebGL2 war auf der Intel UHD schneller als WebGPU** (18,27 gegen 21,12 ms). Auf einfacher Grafik deshalb WebGL2 nehmen, auch wenn WebGPU verfügbar ist.
- **Standard-Grafikstufe für einfache Grafik:** WebGL2, 1200 x 675 Pixel, Schattenkarte 1024, nur nahe Figuren werfen Schatten, kein MSAA. Damit braucht die Messszene mit 800 Figuren 14,67 ms GPU-Zeit (Ziel 16,7 ms, ein Lauf). Gezeigt wurden rund 51 Bilder/s. Reicht das nicht, zuerst die Schattenkarte abschalten (9,87 ms).
- **Figuren:** Instanzen mit vorberechneten Knochenmatrizen in einer Textur, gelesen im Vertex-Shader. Kein Compute-Culling.

## Brücke zwischen Rust und TypeScript

Seit der Demo (Task_04) ohne `wasm-bindgen`: Die Schnittstelle besteht nur aus Ganzzahlen, dafür lohnt kein weiteres Werkzeug.

- **Vertrag:** `src/sim/protocol.ts` nennt alle Exporte (`sim_new`, `sim_command`, `sim_tick`, `sim_snapshot` ...) und die Aufteilung der Puffer. `crates/sim/src/ffi.rs` ist die dünne Gegenseite. Beide immer zusammen ändern; `tests/sim/layout.rs` und `tests/unit/sim-decode.test.ts` prüfen je eine Seite.
- **Puffer:** Rust gibt Zeiger und Länge zurück, `src/sim/engine.ts` kopiert die Daten als `Int32Array`. Zuerst `sim_snapshot()`, dann `sim_snapshot_len()` aufrufen und die Speicheransicht jedes Mal neu anlegen, weil der Speicher wachsen kann.
- **Bau:** `scripts/build-sim.mjs` ruft `cargo build` für `wasm32-unknown-unknown` auf und legt `src/sim/generated/sim.wasm` ab (nicht versioniert). `npm run dev` und `npm run build` erledigen das mit. Wer Vite direkt startet, ruft nach Änderungen in `crates/sim/` zuerst `npm run build:sim` auf, sonst läuft eine alte Simulation.
- **Weg der Daten:** `src/ui/match.ts` → `src/sim/client.ts` → Nachricht → `src/sim/worker.ts` mit `host.ts` und `clock.ts` → `engine.ts` → wasm. Zurück kommt höchstens ein Schnappschuss je Weckruf (25 ms), den `decode.ts` übersetzt und die 3D-Welt interpoliert.

- **Auffüllen im Schnappschuss:** Hinter den Listen steht je Trupp, der gerade auffüllt, ein Eintrag `REFILL` (Aufbau in `protocol.ts`).

## Simulation: Speichern, Prüfsummen, Wiederholung

Herleitung und Dateiformat: [research/Task_05-deterministic-core.md](research/Task_05-deterministic-core.md), Abschnitt 7.

- **Eine Feldliste für alles:** `stored!` (`store.rs`) nennt jedes Zustandsfeld einmal. Daraus entstehen Speichern, Laden und Prüfsumme. Ein neues Feld gehört in die Liste seiner Struktur, sonst übersetzt das Programm nicht. Ein neues Feld in `Sim` selbst zusätzlich in `save.rs` aufnehmen (`Core` oder `parts`); das prüft der Compiler nur beim Laden. Ändert sich der Aufbau, `FORMAT` erhöhen. Ausnahme: Die Felder für das Land kamen ohne neue Nummer dazu, weil der Regel-Fingerabdruck alte Stände ohnehin ablehnt und die Tests Nummer 1 festhalten.
- **`save.rs`:** `save`, `load`, `checksums` (Karte und 7 Teilsysteme, XXH64) und `differences` für die Fehlersuche. `load` lehnt beliebige Daten ohne Absturz ab. Nur eine gefälschte Datei mit richtigen Summen kann eine Partie später noch abbrechen. Deshalb gehen Dateien nie durch `load`, sondern durch `prove`.
- **Nachrechnen, `Sim::prove`** (vom Agenten entschieden, Auftrag vom 2026-12-25; Herleitung: [research/Task_17-full-match.md](research/Task_17-full-match.md), Abschnitt 5.1): spielt die Partie aus Startwert, Aufstellung und Befehlsliste noch einmal und nimmt sie nur an, wenn dabei wortgleich derselbe Zustand herauskommt. Es gilt die nachgerechnete Partie, der Zustand aus dem Spielstand läuft nie. Damit laden auch Stände einer anderen Fassung, solange deren Regeln die Partie nicht berührt haben; sonst heißt der Grund `OtherRules`, bei heutiger Regelsumme `Damaged`. Vor dem Nachrechnen abgelehnt: mehr als 262 144 Wörter (`NotASave`), Takt über 100 000, wartende Befehle, Befehle des Computers, Partien ohne Häuser oder Stufe, mit zweitem Computer oder auf 96 Feldern.
- **`prove` liest auch Stände anderer Fassungen.** Deshalb bei Änderungen an Kopf, `Setup`, Befehlsliste oder dem Takt als erstem Wort von `Core` `FORMAT` erhöhen. Ausnahme: Was nur bedingt geschrieben wird und alte Stände wortgleich lässt, braucht keine neue Nummer, so die Marke der Forschung. Ein neues Feld in einem anderen Teil macht alte Stände nur zu `OtherRules`.
- **`orders.rs`:** `command` wirkt sofort und wird aufgezeichnet. `schedule` lässt einen Befehl auf seinen Zieltakt warten (für Online-Partien, Task_23); nach dem Ende der Partie antwortet es `MatchOver`. `replay` rechnet eine Partie aus Startwert und Befehlsliste nach, `replay_with` mit einer beliebigen Aufstellung. Der Computergegner nutzt `execute`, damit seine Befehle nicht aufgezeichnet werden.
- **`rules.rs`:** Ein Spielstand gilt nur für den Rust-Quelltext, mit dem er entstand; nach jeder Änderung daran, auch an Kommentaren, lehnt `load` alte Stände mit `OtherRules` ab, dann hilft nur `prove`. Neue Dateien in `crates/sim/src/` dort eintragen, ein Test erinnert daran.
- **Exporte:** `sim_save`, `sim_load_buffer`, `sim_load`, `sim_prove` (selber Puffer und selbe Antworten wie `sim_load`), `sim_match_setup` (Startwert, Stufe, Größe, Sitze, Häuser), `sim_checksums`, `sim_schedule`. `sim_load_buffer` gibt bei mehr als 16 MiB 0 zurück, dann nichts in den Speicher schreiben.
- **Anzeige und Worker:** `createSimClient` liefert einen `SavingSimClient` mit `save()` und `load()`; einen abgelehnten Stand meldet `load()` als `SaveRefused` mit Grund (`SAVE_PROBLEMS`), die laufende Partie geht weiter. Nach dem Laden kommen wie beim Start Karte, Festwerte und Schnappschuss, das Tempo bleibt wie zuletzt eingestellt, in einem neuen Worker also Pause. `save()` ohne begonnene Partie wird abgelehnt. Die Bedienung steht unter "Ablage im Browser".
- **Nachrechnen in der Anzeige:** `createSimClient` liefert einen `ProvingSimClient`; `prove()` antwortet wie `load()`. Der Worker rechnet dabei in einem Stück und beantwortet solange nichts. Wer abbrechen will, ruft `dispose()` auf, deshalb immer in einem neuen Worker laden. Bricht die Simulation ab, kommt ein anderer Fehler als `SaveRefused`; dann war der Stand beschädigt. `start`, `load` und `prove` nennen in Partien mit Häusern unter `setup` (`MatchSetup`), wie die Partie aufgestellt wurde.
- **Reihenfolge nach einem Befehl:** Wird er ausgeführt, schickt der Worker zuerst den Schnappschuss und dann die Antwort (`host.ts`). Wer auf die Antwort hin zeichnet, zeigt so schon die neuen Vorräte. Eine Ablehnung ändert nichts, sie kommt vor dem Schnappschuss.
- **Ausfall des Workers:** Offene und spätere Aufrufe von `start`, `save` und `load` werden abgelehnt, `onFailure` meldet den Grund, nur ein neuer Worker hilft. Antworten auf `command` und `canPlace` bleiben dann absichtlich aus: Die App ersetzt die Partie durch die Fehlermeldung.
- **`EngineMissing`:** So heißt der Fehler, wenn der Worker seine Simulation nie bekam (`isMissing` in `failed`, etwa ohne Verbindung). Ein Spielstand gilt dann nicht als beschädigt.
- **Ablage im Browser, `src/saves/`** (vom Agenten entschieden, Auftrag vom 2026-12-25; Herleitung: [research/Task_17-full-match.md](research/Task_17-full-match.md), Abschnitt 5):
  - `store.ts`: IndexedDB `auenzwist`, Version 1, Ablage `saves`. Jeder Eintrag wird beim Lesen geprüft, fremde bleiben draußen. Alles wird abgelehnt, wenn der Browser nichts aufhebt. Es gibt keine Grenze und keine Platzanzeige.
  - `view.ts`: was nur die Seite weiß (Trupp-Gruppen, Verlauf, Einführung). Ergibt es keinen Sinn, gilt es als fehlend, die Partie lädt trotzdem.
  - `file.ts`: die Wörter von `save()`, niedrigstes Byte zuerst, höchstens 1 MiB, ohne `view`.
  - `load.ts`: Aus dem Browser zuerst `load`, bei `otherRules` danach `prove`; eine Datei immer `prove`. Immer in einem neuen Worker.
  - `keeper.ts`: eine Instanz je Partie. Sie sichert unter der festen Nummer `auto` jede Spielminute, beim Verbergen der Seite und bei "Speichern und verlassen". Am Partieende löscht sie diesen Stand, aber nur, wenn dort noch der eigene liegt (`isSameSave`, verglichen und gelöscht in einem Zug). Änderungen daran laufen nacheinander.
  - **Seite geht** (neu laden, andere Adresse, Tab schließen): Der Worker antwortet dann nicht mehr. Deshalb holt `prepare()` alle 2 s die Wörter auf Vorrat, wenn sich etwas geändert hat, und `go()` schreibt sie bei `pagehide` sofort. Verloren gehen höchstens etwa 2 s, in der ersten Spielminute einer neuen Partie aber alles, weil sie noch keinen eigenen Stand hat.
  - `list.ts`: was das Fenster zeigt. Zeichen wie "Beschädigt" gelten bis zum Neuladen der Seite und nur für genau den Stand, der scheiterte. `latest()` liest vor dem Laden neu, weil ein anderer Tab weitergespielt haben kann.
  - Eine geladene Partie beginnt angehalten. `app.ts` führt neue und geladene Partien durch dieselbe Funktion `begin`.
- **`divergence.ts`:** `firstDivergence` vergleicht zwei Listen aus `sim_checksums` und nennt den ersten gemeinsamen Takt mit einem Unterschied und die Teilsysteme (`PARTS`). Der Worker verschickt noch keine Summen (Task_23).

## Simulation: Aufstellung und Häuser

Vom Agenten entschieden (Auftrag vom 2026-12-25). Herleitung: [research/Task_16-opponent-war.md](research/Task_16-opponent-war.md), Abschnitt 5.

- **`houses.rs`:** `House` nennt die vier Häuser, `Houses` ein Paar aus zwei verschiedenen (Spieler 0, Spieler 1), `Lineup` die ganze Aufstellung: Stufe des Computers, Stufe eines zweiten Computers, Häuser. `HOUSES[haus][stufe]` hält die Gewichte eines Hauses (`Weights`), abgefragt mit `Lineup::weights(player)`; ohne Häuser gilt `PLAIN`, das nichts ändert. `Opponent::data` rechnet sie auf die Werte der Stufe an. Ausgeglichen wird zuerst über `residents`. Nur der Computer bekommt Gewichte, das Haus des Spielers ist Name und Farbe. Nur mit Häusern gibt es den Fehdebrief, siehe "Simulation: Fehdebrief und Friede".
- **Partie beginnen:** `Sim::new` und `Sim::on` kennen keine Häuser. `Sim::with_houses` stellt die Partie Mensch gegen Computer mit Häusern auf, `Sim::with_lineup` jede andere. Von außen: `sim_new_houses`, in TypeScript `start({ …, land, houses })`. Häuser gibt es nur auf neuen Ländern. Die Startseite gibt immer beide an. Oberfläche und Welt nehmen sie aus der Antwort auf `start` oder `load`, nicht aus der Wahl: Ein geladener Spielstand bringt seine eigenen mit. Fehlen sie dort, gilt `STANDARD_HOUSES` (Binsenfurt gegen Sturmhut).
- **Zweiter Computer:** `Sim::rival` spielt für Spieler 0 und ist nur für Messungen da, von außen nicht erreichbar. Er denkt immer vor dem Computer von Spieler 1.
- **Spielstand:** Stufe des zweiten Computers und Häuser stehen in `Setup` vor der Kartensumme, sein Zustand in `Core` vor der nächsten Nummer, wie beim Land ohne neue `FORMAT`-Nummer. Eine Abweichung bei ihm meldet die Prüfsumme deshalb als `core`. Beim Laden müssen Aufstellung und Zustand sich einig sein, ob es ihn gibt. `Opponent::is_sound` lehnt Zeiten und Zähler ab, die keine Partie erreicht.

## Simulation: Wegfindung

Vom Agenten entschieden (Auftrag vom 2026-12-25). Herleitung, verglichene Verfahren und Messwerte: [research/Task_11-pathfinding.md](research/Task_11-pathfinding.md).

- **`field.rs`:** Je Ziel ein Entfernungsfeld, das vom Ziel aus nur so weit wächst, wie jemand fragt. Ein fertiger Wert ist endgültig. Wie weit ein Feld gerechnet ist, ändert deshalb nur die Kosten, nie das Ergebnis, und steht weder im Spielstand noch in der Prüfsumme. Werte nur über `way`, `way_within` und `next` lesen, denn sie rechnen bei Bedarf weiter.
- **Bau und Abriss** verwerfen kein Feld: `mend` rechnet nur nach, was über geänderte Felder führte. Ein Feld fällt weg, wenn 50 Takte lang niemand fragte; mehr als 256 gibt es nie.
- **`ground.rs`:** Laufkosten mit gesperrtem Rand und einer Inselnummer je Feld. Ob ein Weg hinführt, ist ein Vergleich zweier Nummern. Ein Ort ist Ebene und Feld; `add_layer` und `link` tragen die Mauerkronen und ihre Treppen (siehe "Mauern"); ohne Mauern gibt es nur Ebene 0.
- **Kein Weg:** Märsche und Angriffe dorthin lehnt die Simulation mit `Unreachable` ab. Schließt sich der Weg unterwegs, nimmt der Trupp einen Umweg; gibt es keinen, sucht er sich einen freien Platz, bleibt stehen, und `EventKind::NoWay` meldet es dem Spieler. Wird nur das Ziel selbst zugebaut, geht er bis an dessen Rand weiter, wie bei einem neuen Befehl.
- **Mehrere Trupps:** Jeder bekommt einen Platz neben dem angeklickten Punkt. `move` nennt dazu als `d` das gemeinte Feld (`tileOperand`, 0 = keines). Führt dorthin kein Weg, bleiben alle stehen.
- **Keine Obergrenze je Takt:** Sie müsste in den Spielstand und ließe Trupps warten. Der Preis sind Spitzen auf dem großen Land. Nie nach der Uhr begrenzen, sonst laufen Partien auseinander.
- **Anzeige für die Fehlersuche:** `?wayfield=1` zeichnet das Feld des ersten gewählten Trupps (`src/world/way-field.ts`), sonst wird nichts davon berechnet oder verschickt. Sie liest nur und lässt kein Feld wachsen.
- **Zeit je Takt** mit 800 Mann, 200 Takte, i9-13900HX, Chrome 159, Mittel / 99 % / Höchstwert in ms, Startwert 7:

  | Land, Szene | vorher, Chrome | jetzt, Chrome | jetzt, nativ |
  | --- | --- | --- | --- |
  | 128, Gedränge | 5,0 / 60 / 72 | 3,2 / 12 / 31 | 2,1 / 8 / 22 |
  | 128, Marsch | 45,1 / 81 / 113 | 3,0 / 14 / 26 | 2,1 / 11 / 20 |
  | 128, Gedränge und Hausbau | 8,3 / 82 / 82 | 3,3 / 15 / 30 | 2,3 / 8 / 23 |
  | 256, Gedränge | 52,7 / 101 / 295 | 4,2 / 14 / 78 | 2,9 / 9 / 61 |
  | 256, Marsch | 194,1 / 258 / 390 | 4,2 / 31 / 86 | 3,0 / 22 / 63 |
  | 256, Gedränge und Hausbau | 66,6 / 359 / 362 | 4,9 / 77 / 86 | 3,5 / 59 / 61 |

  Startwert 7 ist auf dem großen Land der günstigere Fall. Mit anderen Startwerten, 256 Felder:

  | Startwert, Szene | jetzt, Chrome | jetzt, nativ |
  | --- | --- | --- |
  | 8, Gedränge | 4,5 / 26 / 125 | 3,3 / 20 / 95 |
  | 8, Marsch | 4,4 / 60 / 132 | 3,4 / 45 / 100 |
  | 8, Gedränge und Hausbau | 4,8 / 27 / 125 | 3,5 / 20 / 95 |
  | 21, Gedränge | 4,0 / 23 / 127 | 3,1 / 18 / 94 |
  | 21, Marsch | 4,0 / 34 / 83 | 3,0 / 23 / 66 |
  | 21, Gedränge und Hausbau | 4,5 / 45 / 124 | 3,4 / 17 / 98 |

  Offen: Ziehen alle Trupps zugleich los, dauert der erste Takt in Chrome je nach Karte und Lauf 75 bis 151 ms (am Endstand höchstens 132). Ein Takt hat 100 ms, das Spiel stockt dann einmal kurz. Beim Gedränge mit Startwert 21 sind Mittel und Höchstwert besser als vor dem Umbau (5,2 und 238 ms), der 99-%-Wert ist schlechter (vorher 15 ms).

## Simulation: Länder

Vom Agenten entschieden (Auftrag vom 2026-12-25): Größen, Zahl der Sitze, Lage der Märkte und alle Grenzwerte.

- **Zwei Generatoren:** `Land::FIRST` (96 x 96, `map.rs`) bleibt Bit für Bit, wie es war, und gilt, wenn eine Partie kein Land nennt. Neue Länder (`Land::new`, 128 oder 256 Felder, 2 bis 4 Sitze) zeichnet `land.rs`. Startwert, Größe und Sitze ergeben immer dieselbe Karte; mehr muss man nicht teilen.
- **Ablauf in `land.rs`:** `river_net.rs` (Fluss, Zuflüsse, See, Brücke, Furten), dann drehen und spiegeln, `places.rs` (Burgen, Vorkommen, Wälder, Märkte), `relief.rs` (Höhen), zuletzt prüft `is_good` das fertige Land. Wege und Bauland werden schon vor Märkten und Höhen geprüft, damit ein schlechter Entwurf wenig kostet. Fällt er durch, folgt der nächste mit eigenem Zufall, höchstens 200. Bei 5760 Ländern wurden höchstens 8 verworfen, bei 5000 großen für vier Spieler höchstens 9; ein handgemachtes Ersatzland gibt es deshalb nicht.
- **Geprüft wird:** alles Land hängt zusammen; Laufwege zu Holz, Stein, Eisen und Ufer weichen höchstens 10 % ab; Bauland um die Burgen höchstens 30 %; jede Burg hat mindestens 6 Bauplätze je für Holzfäller, Steinbruch, Eisengrube und Fischer; Burgen liegen mindestens 450 (klein) oder 800 (groß) Wegkosten auseinander (10 = ein Feld Gras).
- **Gemessen wird wie im Spiel:** `Map::ways_from_gates` beginnt vor dem Burgtor, das immer nach Süden zeigt, und alle Burgen stehen im Weg. `resource_ways` misst ab der Mauer und gilt nur noch für das Land mit 96 Feldern.
- **Märkte** (`Map::markets`): Brückenmarkt, Westmarkt, Furtmarkt, je 7 x 7 freie Felder. Die Summe der drei Wege weicht bei 2 Sitzen höchstens 10 % ab, bei 3 und 4 Sitzen bis 40 %. Pfade führen zu jedem Markt; um ihr Recht geht es in "Simulation: Marktrechte".
- **Holz und Stein in Sicht:** Das erste Holz und der erste Stein jeder Burg liegen bevorzugt dort, wo sie beim Start im Bild sind (neben oder über der Burg), sonst irgendwo in gleicher Entfernung. Die Einführung verlangt gleich einen Holzfäller, danach einen Steinbruch. `land_sight.rs` verlangt beides für 90 % der Burgen.
- **Wasser:** Die Oberfläche liegt überall auf Höhe 0. Wohin es fließt, sagt allein `Map::flow` je Feld (`COURSE` in `river_net.rs`, `FLOW` in `protocol.ts`); jeder Lauf endet am Rand oder im See.
- **Sitze:** Eine Partie hat weiterhin zwei Häuser, sie nehmen die ersten beiden. Alle Sitze stehen in `Map::starts`.
- **Größe:** Nie `map::SIZE` für eine Partie verwenden, sondern `sim.map.size` oder `sim.walk.size()`.
- **Schnittstelle:** `start({ …, land })` beginnt auf einem neuen Land, `preview({ seed, land })` zeichnet es ohne Partie (`LandSimClient`). Nur bei neuen Ländern hat `GameMap` zusätzlich `seed`, `starts`, `markets` und `flow`. `isLand` prüft Werte von außen.
- **Dauer** als WebAssembly in Node auf dem Entwicklungsrechner: klein unter 0,1 s, groß 0,25 bis 0,35 s, mit 9 verworfenen Entwürfen 1,4 s. `land_tempo.rs` misst die langsamsten bekannten Startwerte mit. Auf einem Laptop noch nicht gemessen (Ziel unter 3 s).
- **Schrittzeit:** siehe "Simulation: Wegfindung".
- **Computergegner:** `Difficulty::data_on` gibt ihm auf neuen Ländern eigene Werte (weniger Bewohner und Ritter), weil er dort sonst zu oft gewinnt. Messung in `docs/demo.md`.

### Anzeige neuer Länder

Vom Agenten entschieden (Auftrag vom 2026-12-25). Alles gilt nur, wenn `GameMap` die Felder der neuen Länder hat; das Land mit 96 Feldern nutzt den alten Weg.

- **Lauf des Wassers:** `river-net.ts` glättet die Richtungen aus `map.flow` und passt daraus die Wellenrichtung ein (kleinste Quadrate). Seen bewegen sich in eine Richtung.
- **Nur Sichtbares:** Boden und Wasser liegen in Kacheln und werden einzeln weggelassen. `Scatter` sucht ab 1500 Einträgen über ein Gitter mit 32 m Weite (`scatter-grid.ts`). Wer Einträge verschiebt, ruft `scatter.moved()` auf.
- **Bodenbild:** 2048 Pixel bis 128 Felder, darüber `largeGround` je Grafikstufe (2560 oder 3200). Es ist der größte Teil der Ladezeit; in der Schleife je Pixel keine Objekte anlegen.
- **Märkte:** `markets.ts` legt Marktkreuz und fünf Stände auf festgetretenen Boden, `ways.ts` führt Wege von den Burgen dorthin. Stände versinken, wenn dort gebaut wird; das geht nur noch in Partien ohne Häuser.
- **Rand:** Wald an der Kartengrenze geht `WOOD_BEYOND` Felder weiter, Bäume und Waldboden gemeinsam.
- **Kartenbild:** `planPicture` (`src/ui/land-picture.ts`, ohne DOM) ordnet Ufer, Wege, Wald, Äcker, Übergänge und Märkte an, `paintSteps` (`land-paint.ts`) zeichnet sie, `drawMap` (`minimap.ts`) legt Namen, Wappen, Trupps und Bildausschnitt darüber. Für die Lobby: `preview({ seed, land })`, dann `paintLand(map, map.starts)`. Alle Vorkommen bekommen ein Zeichen; was eine gezeichnete Burg verdecken würde, rückt an ihren Rand (`moveAside`), verdeckte Wälder als kleine Baumgruppe (`groves`). Farben haben nur die ersten zwei Sitze, die übrigen Fahnen sind grau.
- **Vorbereitung:** Das Kartenbild entsteht am Ende des Ladens in kurzen Schritten (`landSteps` in `hud.ts`), nicht erst beim Öffnen der Karte.
- **Speicher:** Babylon merkt sich die zuletzt gezeichnete Szene. `dispose` in `create-view.ts` löst sie, sonst bliebe die ganze Welt der letzten Partie liegen (32 MB klein). Die Funktion dafür steht außerhalb von `createWorldView`, weil sie sonst selbst die Welt festhielte.

### Ältere Browser

V8 13.6 (Chrome 136, Node 24) stürzte beim Optimieren einer Schleife ab, in der Rust `feld / breite` in einen Rückwärtszähler verwandelt hatte. Alle Felder deshalb mit zwei Schleifen für Zeile und Spalte durchlaufen und den Index mitzählen. `tests/unit/build-wasm-optimizer.test.ts` prüft das, aussagekräftig nur mit Node 24.

## Simulation: Volk, Nahrung und Stimmung

Vom Agenten entschieden (Auftrag vom 2026-12-25). Regeln und Werte: `docs/demo.md`, "Regeln".

- **`folk.rs`** enthält nur reine Funktionen: `wanted` (Lage zu Zielwerten), `step` (ein Schritt dorthin), `mood_of`, `movement` (kommt oder geht jemand, und warum nicht), `feast_need` (Vorrat, ab dem gefeiert wird), `households`, `eat` und `fit` für die Vorräte. `economy.rs` sammelt die Lage (`Sim::care`) und wendet das Ergebnis an.
- **Stimmung:** `Player::mood` ist immer `folk::BASE` plus die Summe von `mood_parts`. Nur `update_mood` ändert beides. Die Oberfläche rechnet nichts nach, sondern zeigt die Teile.
- **Speisen:** `Player::larder` teilt `goods[FOOD]` nach `Dish` auf, der Rest ist der Vorrat der Burg. Wer Nahrung einlagert, nimmt `store_load`; jeder Träger merkt sich seine Speise, auch wenn sein Betrieb abgerissen ist. Brot ist die vierte Speise, steht aber nicht in `Dish`, sondern in `Stores::bread` (nächster Abschnitt), damit die Layouts `FOLK` und `FOLK_DEFINITIONS` gleich bleiben. Dort zählt es zum Vorrat der Burg.
- **Schnittstelle:** `sim_definitions` nennt weiter die ersten elf Gebäude (`FIRST_KINDS`), spätere stehen in `sim_folk_definitions`. `engine.ts` hängt beide aneinander, `decodeDefinitions` macht daraus eine Liste. `sim_folk` reist mit jedem Schnappschuss und steht dort als `Snapshot.folk`: Gründe, Ziele, Speisen, fehlende Arbeiter, Wasser je Haus, Zuzug oder Wegzug mit Grund, Fest.
- **Fristen:** `unrest_since` und `homeless_since` in `Player` merken sich, seit wann die Stimmung zu schlecht ist oder Betten fehlen. `step` räumt zuerst Gründe weg, die nicht mehr gelten, in beide Richtungen; die Stimmung ändert sich je Schritt trotzdem nur um einen Punkt.
- **Spielstand:** `is_consistent` lehnt Stände ab, deren Gründe nicht zur Stimmung passen oder in denen ein Haus während der Partie keine oder zwei Burgen hat.
- **Computergegner:** baut ab 60 Bewohnern eine Käserei, wenn ihm Nahrung fehlt, also meist nur auf "schwer", aber keinen Brunnen, und eine Festwiese nur als Antwort (nächster Abschnitt). Messung dazu in `docs/demo.md`.
- **Oberfläche:** `src/ui/folk.ts` macht aus `Snapshot.folk` Zeilen, Bewertung und Rat des Stimmungsfensters (`parts/mood-panel.ts`). Angezeigt werden nur Teile aus der Simulation, "Übriges" fasst die kleineren zusammen.
- **Anzeige in der Welt:** `water-reach.ts` nennt die Häuser in Reichweite eines Brunnens, `housesToServe` für einen geplanten auch die ohne Wasser; Karte und Band am Bauplatz nutzen dieselbe Funktion. Gemessen wird wie in der Simulation von Mitte zu Mitte. `visitors` in `bystanders.ts` stellt Leute an Brunnen und Festwiese. `WARM_BUILDINGS` in `warm-up.ts` nennt die Gebäude, mit denen keine Partie beginnt: Ihre Modelle entstehen beim Laden, neue gehören dort hinein.

## Simulation: Warenketten, Markt und Flöße

Vom Agenten entschieden (Auftrag vom 2026-12-25). Herleitung und Preise: `docs/research/Task_10-economy.md`; Regeln und Werte: `docs/demo.md`.

- **Waren:** `Ware` umfasst die fünf `Goods` und sieben weitere. Alle liegen im gemeinsamen Lager; `Goods` bleibt für Kosten, der Rest steht in `Sim::trade.stores`. Zugriff nur über `stock`, `put_in`, `take_out` und `room`. Dort führen `made`, `used`, `shipped`, `given`, `lost` und `bought` Buch, die Tests rechnen dagegen. Aus `bought` liest der Computer, wie viel Eisen der Spieler am Markt gekauft hat.
- **Brot:** Eine Mahlzeit aus Brot zieht die Hälfte mehr von `meal_fund` ab als jede andere (`BREAD_LASTS`). `food_use` rechnet mit dem, was gerade reihum auf den Tisch kommt.
- **`workshops.rs`:** Betriebe haben statt `trade` ein `recipe`. Der Arbeiter nimmt das Vorprodukt aus dem Lager mit und trägt das Erzeugnis zurück. Im Gebäude liegen höchstens drei Gänge Vorprodukt (`supply`) und Fertiges, für das im Lager kein Platz war (`ready`). Verbraucht wird erst am Ende eines Gangs, wer vorher abgezogen wird, lässt also nichts verschwinden. `Task::Working` mit negativer Zahl heißt: wartet im Betrieb, sieht jede Sekunde nach.
- **`trade.rs`:** Preise je Los von 10, gerundet immer gegen den Spieler, Los für Los abgerechnet. Wer Preise ändert, hält Verkauf und Floß unter dem kleinsten Kauf (Beweis in Abschnitt 5.2 der Theorie, Test in `trade_market.rs`).
- **Flöße:** Ein Floß folgt Feld für Feld `Map::flow`. Bezahlt wird 300 Takte nach der Abfahrt, unabhängig vom Lauf, das hält beide Seiten gleich. An einem See liegt es still und wird genauso bezahlt. Auf dem Land mit 96 Feldern ohne `flow` legt keines ab.
- **`shortage.rs`:** `Sim::lacks` geht vom stillstehenden Betrieb die Kette rückwärts bis zur ersten Ursache.
- **Schnittstelle:** `sim_trade_definitions` hängt als dritter Teil an den Definitionen (`Definitions.works`, mit allen Preisen als Leiter, die Oberfläche rechnet keine nach), `sim_trade` reist mit jedem Schnappschuss (`Snapshot.trade`). Die acht neuen Gebäude heißen in `protocol.ts` `WORKS`, ihre Nummern folgen auf `BUILDINGS`. `ALL_BUILDINGS` nennt alle.
- **Oberfläche:** `src/ui/trade.ts` macht aus `Snapshot.trade` Ketten, Engpass-Satz, Preisstand und Auskunft über das Floß, ohne etwas nachzurechnen. Darauf bauen `parts/goods-panel.ts`, `parts/market-panel.ts` und `parts/work-panel.ts` (zweite Zeile im Gebäudefenster). `lack-memory.ts` beruhigt "zu wenig", bevor irgendetwas davon den Schnappschuss sieht: `Match.receive` reicht nur die Engpässe weiter, die eine Meldung wert sind. `trade-news.ts` meldet Engpässe, Abfahrt und Erlös.
- **Anzeige in der Welt:** `work-models.ts` enthält die acht Gebäude (`WORK_ARCHITECTS`), das Mühlrad ist ein eigenes Teil (`wheel`), das `structures.ts` dreht. `raft-course.ts` rechnet den Weg des Floßes wie `mooring` in `trade.rs`, für Vorschau und Band; wer eines ändert, ändert beide. `rafts.ts` zeichnet Floß und Ladung zwischen zwei Schnappschüssen und sagt mit `isInFairway`, welche Zierboote weichen. `facing` in `building-look.ts` wendet Fischer, Mühle und Anlegestelle zum offenen Wasser.
- **Computergegner:** baut keine Ketten. Nur auf "schwer" (`OpponentData::trades`) antwortet er auf einen fertigen Markt des Spielers mit einem eigenen, verkauft Holz und Stein über 200 und kauft Eisen. Mehr Ritter bildet er erst aus, wenn der Spieler selbst Eisen gekauft hat (`IRON_ANSWERS`: ab 40 und ab 120 Stück je ein Trupp mehr unter vieren), und nur dann legt er mehr als 40 Eisen auf Vorrat. Hat der Spieler Markt und Festwiese, baut auch der Computer eine Festwiese. Ohne Markt des Spielers ändert sich nichts; handelte er immer, gewänne der Spieler ohne Markt auf "schwer" nur 26 statt 39 % (Messung in `docs/demo.md`). Ausnahme ist das Haus Garbenau (`Weights::market`): Es baut nach seiner ersten Fehde immer einen Markt, auf "leicht" verkauft es dort nur. In Partien mit Forschung baut jeder ab "mittel" einen Markt, sobald eine Handelsstufe an der Reihe ist. Was er sonst baut: "Simulation: Wirtschaft des Computers".

## Simulation: Truppen und Gefecht

Vom Agenten entschieden (Auftrag vom 2026-12-25). Regeln und Werte: `docs/demo.md`, "Regeln".

- **`troops.rs`:** alle Werte der sechs Arten (`TROOPS`), der Formationen (`FORMATIONS`) und des Gefechts als Tabellen. `Troop::ALL` sind die ersten drei, `EVERY` alle. Wer hier etwas ändert, misst Konter und Siegquoten neu.
- **`combat.rs`** rechnet Schaden in Hundertsteln und rundet erst in `hurt`, sonst gingen 20 % Höhe bei kleinen Werten verloren.
- **`war.rs`:** Höhe, Flugbogen, Flucht und Pioniere. `Squad::stand` ist die Bodenhöhe, gemessen bis zum Beginn des Kampfs. `arc` folgt aus Boden und Entfernung und steht nicht im Spielstand. `step_flight` beendet jede Flucht: Der kürzeste Weg zur Burg (`flight_way`) kann nur kleiner werden; ohne Fortschritt verlässt der Trupp nach `LOST_AFTER` das Feld.
- **Ausbilden (`muster` in `movement.rs`):** Ein neuer Trupp steht immer vollzählig auf zusammenhängendem Boden. Reicht der Platz vor der Tür nicht, etwa weil eine geschlossene Palisade nur ein Feld lässt, sammelt er sich auf dem nächsten offenen Boden mit genug Platz, auch außerhalb der Palisade. Früher kamen die übrigen Männer nicht heraus, und der nächste Trupp war leer.
- **Ruhe:** Liegen die Plätze zweier Trupps aufeinander, bleibt ein Mann stehen, statt endlos zu drängen (`settles` in `movement.rs`).
- **Computergegner:** `Opponent::answer` wählt den Konter zum Heer, das er sieht; `answers` in `OpponentData` sagt, jeder wievielte Trupp das ist.
- **Schnittstelle:** `sim_war_definitions` hängt als vierter Teil an den Definitionen und nennt alle Arten, Formationen und Regeln (`Definitions.war`), `sim_definitions` weiter nur die ersten drei. `sim_war` reist mit jedem Schnappschuss (`Snapshot.war`): Flucht, Höhe, Arbeit, Waffen und Boden je Trupp, Bogen je Pfeil in der Reihenfolge der Geschosse. `ALL_TROOPS` in `protocol.ts` nennt alle Arten, `TROOPS` die ersten drei.
- **Oberfläche:** `src/ui/troops.ts` nennt Reihenfolge, Stärken, fehlende Gebäude und Wirkung der Formationen, `war-news.ts` macht aus zwei Schnappschüssen Meldungen, `parts/training-panel.ts` und `parts/squad-panel.ts` zeichnen. Fliehende Trupps überspringt `Match` bei jedem Befehl.
- **Figuren:** Alle Männer und Pferde teilen sich eine Knochentextur (`joinTextures` in `skeleton.ts`). `horse-skeleton.ts` rechnet Schritt, Trab und Galopp mit gebeugten Beinen, damit Hufe nicht gleiten, `horse-model.ts` baut das Pferd. `figure-tracker.ts` wählt die Gangart nach dem Tempo. Neue Arten brauchen eine Kleidung in `figure-models.ts` und eine Zeile in `figure-look.ts`. `createCrowd` legt alle Stapel beim Laden an, darum wärmt `drawHidden` sie mit vor.
- **Männer im Wald** sind um den Faktor `IN_FOREST` (`crowd.ts`) heller, sonst gingen sie im Schatten der Bäume unter.
- **Zeichen und Pfeile:** Der Atlas (`sprite-atlas.ts`) misst 2048 x 1024 und hält je Haus sechs Artzeichen, dazu Höhe und Flucht. `arrow-path.ts` rechnet die Flughöhe aus Boden und Bogen der Simulation.
- **Ton:** `src/sound/` gehört nur zur Anzeige. `battle-ear.ts` entscheidet aus den Schnappschüssen, was am Ort der Kamera zu hören ist, `battle-sound.ts` spielt es. `voices.ts` rechnet die Wellen und läuft nur im Worker (`render-worker.ts`), nie im Hauptfaden, denn dort stockte das Bild. `renderer.ts` startet ihn (`once-worker.ts`), sammelt die Wellen, die ohne Kopie ankommen, und beendet ihn nach der letzten. Bis eine Welle da ist, bleibt ihr Geräusch still; fällt der Worker aus, bleibt alles still und die Partie läuft weiter. `audio-room.ts` hält den einen `AudioContext` der Partie und öffnet ihn mit der ersten Eingabe, sobald Kampfgeräusche oder Musik eingeschaltet sind (vorher erlaubt der Browser nichts). Wer darin klingt, bringt seinen eigenen Zweig zum Lautsprecher mit, die Kampfgeräusche ihren Begrenzer. `sound-settings.ts` merkt Schalter und Lautstärke für beides getrennt (`localStorage`, `auenzwist.sound`: `on`, `volume`, `music`, `musicVolume`). Fehlt `music` in einem alten Eintrag, gilt `on` auch für die Musik.
- **Musik:** Zwei eigene Stücke, "ruhig" (D dorisch) und "angespannt" (D äolisch), als Noten in `pieces.ts`. `score.ts` macht daraus mit einem Startwert (dem der Karte) endlos Takte, als reine Funktion `barOf`. `tones.ts` rechnet 42 Einzeltöne (8,5 MB), nur im zweiten Worker `tone-render-worker.ts`; `tone-renderer.ts` nimmt sie an. Gespielt wird erst, wenn alle da sind. `music-mood.ts` entscheidet aus dem Zustand der Partie die Stimmung (`moodOf`), `music-plan.ts` legt Takte 1,5 s im Voraus auf die Zeitachse und wechselt nur am Taktende mit 3 s Überblendung. Beide Takte dauern deshalb gleich lang (2,5 s); wer Takt oder Tempo ändert, muss das erhalten. `music.ts` spielt den Plan in einem eigenen Zweig neben dem Begrenzer der Kampfgeräusche. Bei Pause halb so laut (`Match.isHalted`), im verdeckten Tab still. Ob der Gegner alle Marktrechte hält, setzt `app.ts` mit jedem Schnappschuss in `Music.foeHoldsAllRights`.

## Simulation: Wege und andere Linien

Vom Agenten entschieden (Auftrag vom 2026-12-25). Regeln und Preise: `docs/demo.md`, "Regeln".

- **`lines.rs`:** `plan_line` prüft eine Strecke und nennt Verlauf, Preis und Grund, ohne etwas zu ändern. Der Befehl `BUILD_LINE` ruft dieselbe Funktion auf, die Vorschau verspricht also nie etwas anderes. Eine gebaute Strecke ist ein `Stretch` in `sim.stretches`, kein Gebäude. Palisade und Mauer sind weitere `LineKind`, stehen aber Feld für Feld als `Piece` in `sim.walls`.
- **`trails.rs`:** ausgetretene Pfade neuer Länder, von beiden Burgtoren zu den Märkten und den je drei nächsten Übergängen. Dahinter steht zeilenweise der Platz vor jedem Tor, den `wear.ts` kahl zeichnet; `tests/unit/world-forecourt.test.ts` hält beides zusammen. Alles folgt allein aus der Karte und wird nicht gespeichert. Das Land mit 96 Feldern hat keine.
- **Wirkung:** nur `Sim::ways_changed` trägt Wege in `sim.walk` ein (7 statt 10 je Feld). Träger gewinnen darüber hinaus `CARRIER_ON_WAY` und brauchen so 4 statt 8 Schritte je Feld. Sie halten auf jedem Feld kurz an, ein Rest kostet deshalb einen ganzen Schritt; mit 140 statt 141 waren es 5. Das Wegefeld selbst kennt nur die 7. `Map::walk()` kennt sie absichtlich nicht, weil der Generator damit Länder prüft.
- **`path::next_tile`** nimmt das Nachbarfeld mit der günstigsten Fortsetzung, nicht das mit dem kleinsten Wert. Sonst gingen Träger neben einem Weg her.
- **Spielstand:** Strecken stehen hinter den Gebäuden im selben Abschnitt und zählen zur Prüfsumme `buildings`.
- **Schnittstelle:** `planLine` und `onWays` (`WaySimClient`). Die Wege reisen im ersten Schnappschuss mit und danach nur, wenn eine Strecke dazukommt oder verschwindet (`sim_ways_revision`). Ob eine Strecke fertig ist, ergibt sich aus `begunTick + buildTicks` und dem Takt.
- **Ziehen:** `src/ui/line-work.ts` führt Enden, Griffe, Auskunft und Anschlussstück für jede `ShownLine`; Palisade und Mauer kommen mit Texten, Kachel und Aussehen dazu; `src/ui/walls.ts` leitet ab, was Fenster und Vorschau über Mauern wissen. `Match` kennt dafür die Zonen `line` (Z3) und `stretch` (Z4). Bis die Simulation zu neuen Enden geantwortet hat (`isCurrent`), zeigt das Band "…" statt Länge und Preis und sperrt den Knopf. `Match.onLineMoved` lässt `Hud` dafür sofort zeichnen, statt auf den nächsten Durchgang (alle 50 ms) zu warten.
- **Anzeige:** `adoptTrails` (`src/world/ways.ts`) übernimmt die Pfade der Simulation, bevor Boden, Felder, Pflanzen, Karren und Kartenbild nach ihnen fragen. `course.ts` macht aus Feldern einen glatten Verlauf, `built-ways.ts` malt die Erde und verbindet benachbarte Wege, `line-view.ts` zeichnet Vorschau, Griffe, Pflöcke, Schnur, Fahrspuren und Umriss.
- **Vorwärmen:** `warm-up.ts` zeichnet beim Laden einmal alles, was gerade nicht im Bild ist, samt Schatten. Sonst bereitet die Grafikkarte ein Modell erst beim ersten Anblick vor; das hielt das Bild etwa 230 ms an, zum Beispiel wenn die Kamera nach einem Wegbau zum nächsten Stück weiterrückte.
- **Bodenbild:** `land.ts` hält den Boden ohne gebaute Wege getrennt. Ein Wegbau malt und lädt nur das Rechteck um die geänderten Felder, etwa 5 ms.

## Simulation: Mauern

Vom Agenten entschieden (Auftrag vom 2026-12-25). Regeln und Preise: `docs/demo.md`, "Regeln". Bild und Bedienung: "Mauern im Bild" und "Ziehen".

- **`walls.rs`:** jedes Feld ist ein `Piece` mit Teil, Haltung, Stufe und, bei Toren, Wunsch (`mode`) und Geltung (`state`). Alle Werte stehen in `PARTS`, die Regelwerte als Konstanten daneben. `data.rs` nennt nur die Nummern.
- **Zwei Ansichten:** Jede Seite hat ihre eigenen Laufkosten und Felder (`Sim::look`), weil eigene Tore offen und Kronen nur für die eigene Seite da sind. Ohne Mauern und Trümmer teilen sich beide eine. `ways_changed` bessert die Felder beider Ansichten aus; `walls_fields.rs` vergleicht sie nach jeder Änderung mit der vollen Rechnung und einer zweiten, langsamen Suche.
- **Bresche und Täuschung:** `breach_for` sucht den leichtesten Durchbruch und merkt ihn sich in `breaches`. Trupps, die einen Weg durch feindliche Mauern brauchen, stehen in `walls.sieges` (gespeichert): Kommt einer 20 Sekunden lang seinem Ziel nicht näher, traut er fremden Toren nicht mehr (`Trust::Shut`), wählt ein Stück und bleibt dabei, bis es fällt. Der Anteil eines Schlags, der ankommt, steht als `harm` in `PARTS`.
- **Krone:** eigene Ebene im Wegefeld. Treppen liegen an jedem sechsten Stück und an Türmen, auf der Seite, die der Ring schützt; Tore dienen der eigenen Seite als Aufgang. Wer oben steht, steht in `walls.up`, nicht im Soldaten.
- **Bresche:** Führt kein Weg zum Ziel, sucht `breach_route` den billigsten Durchbruch; der Preis eines Stücks folgt aus seiner Stufe. Wer flieht und eingeschlossen ist, stellt sich, statt zu verschwinden (`war.rs`).
- **`fortify.rs`:** Palisadenring des Computers, nur über Befehle und bezahlt. `OpponentData::fortifies` schaltet ihn. Kein Ring und kein Bauplatz schneidet ein eigenes Gebäude ab, etwa zwischen Palisade und Fluss: `shuts_out` rechnet Stücke im Bau schon als geschlossen. Passt kein solcher Ring, baut er keinen oder lässt dort eine Lücke. Die Prüfung `leaves_ways_open` gilt beim Bauen für beide Seiten.
- **Schnittstelle:** `sim_walls` nach dem Muster von `sim_ways`: im ersten Schnappschuss und danach nur, wenn sich `sim_walls_revision` ändert. `WallSimClient` bietet `onWalls` und `planPart`, `planLine` nennt zusätzlich `locksIn`. Neue Gründe stehen in `WALL_REASONS` hinter `REASONS`, zusammen `ALL_REASONS`. Der Schnappschuss selbst wuchs nicht.
- **Spielstand:** Mauern haben eigene Felder in `store.rs`; Ansichten und Kronenebenen entstehen beim Laden neu.

## Simulation: Belagerung

Vom Agenten entschieden (Auftrag vom 2026-12-25). Regeln, Preise und Messwerte: `docs/demo.md`, "Regeln". Bild und Bedienung: "Belagerung im Bild".

- **`siege.rs`:** Gerät, Feuer, Bienen, Steine und Löschen stehen in `Walls::craft` (gespeichert, nur geschrieben, wenn etwas da ist). Werte je Gerät in `GEAR`, Regelwerte als Konstanten daneben. Feuer und Bienen kennen die Seite, die sie geworfen hat: Den Abstand zum nächsten Wurf hält jede Seite nur zu den eigenen, sonst schützte eigenes Pech die Ramme. `step_siege` läuft einmal je Schritt.
- **Wege:** Eine stehende Leiter verbindet Boden und fremde Krone in der Ansicht des Angreifers, Feuer sperrt Felder in beiden. Beides geht durch `ways_changed`; `siege_fields.rs` vergleicht die ausgebesserten Felder mit der vollen Rechnung.
- **Niemand hängt fest:** Wer am Fuß der Leiter ansteht, wartet, solange die Krone sein Ziel ist. `tend_gear` führt Vertriebene jede Sekunde zu ihrem Gerät zurück; ein neuer Marschbefehl löst sie davon.
- **Computer:** `answer_siege` in `opponent.rs` greift Gerät an, löscht und lässt Steine werfen.
- **Schnittstelle:** `sim_siege` nach dem Muster von `sim_walls`: im ersten Schnappschuss und danach nur, wenn sich `sim_siege_revision` ändert. Die Regelwerte stehen hinter den anderen in `definitions`, gelesen als `Definitions.siege`. `SiegeSimClient` bietet `onSiege` und `planSiege`, das jede Antwort eines Belagerungsbefehls vorab nennt. Neue Gründe (`SIEGE_REASONS`) und Ereignisse (`SIEGE_EVENTS`) stehen hinter den alten, zusammen `ANSWERS` und `ALL_EVENTS`.

## Simulation: Wirtschaft des Computers

Vom Agenten entschieden (Auftrag vom 2026-12-25). Herleitung: [research/Task_15-opponent-economy.md](research/Task_15-opponent-economy.md), gebaut ist Abschnitt 14. Messwerte: `docs/demo.md`.

- **`steward.rs` wählt:** Aus einer `View` (eigene Waren, Leute, Betten, Gebäude, geplanter Zufluss) macht `needs` eine Liste von Bedürfnissen mit Stufe, Gebäude und Grund. Die Datei kennt `Sim` nicht. Es gibt keine feste Bauliste mehr: Die Reihenfolge folgt daraus, was fehlt. Gerechnet wird mit der vollen Besetzung, nicht mit der augenblicklichen, sonst schwankt die Wahl.
- **`town.rs` handelt:** füllt die `View`, sucht den Bauplatz (`find_site`: Garten, Käserei und Kornfeld nach dem Weg zum Lager; ein Feld näher am Gegner als die eigene Burg zählt wie ein halbes Feld mehr Weg, `DANGER_PART`; die Straße vor dem Burgtor bleibt vier Felder breit und sieben lang frei, `GATE_ROAD`) und gibt den Befehl. `opponent.rs` führt Heer und Fehde wie bisher.
- **Not vor Heer:** Fehlt jeder Holzfäller oder reicht die Nahrung nicht (`Need::is_emergency`, Stufe unter 20), wird das vor Ausbildung und Auffüllen gebaut. Alles andere wartet, solange das Heer hinter seinem Plan liegt. Über sein Zielbild hinaus baut er Häuser nur, solange weniger als 12 Leute ohne Arbeit und Waffen sind.
- **`roads.rs` legt Wege:** alle 20 Sekunden ein gerades Stück auf dem längsten Weg zwischen Betrieb und Lager, aus dem Holz, das über 60 und das nächste Ziel hinaus da ist.
- **Kein Hin und Her:** `Memory` merkt sich das Ziel. Es weicht nur einem Bedarf, dessen Stufe um einen Zehner dringender ist. Was keinen Platz fand, ruht 30 Sekunden. `Memory` steht in Prüfsumme und Spielstand. Der Bauplatz wird erst beim Befehl gesucht und nicht gemerkt.
- **Was er wissen darf:** Vom Spieler liest er nur, was auch der Spieler von ihm sieht: fertige Gebäude, Truppen, Mauern und das Eisen, das jemand am Markt gekauft hat. Letzteres zeigt der Markt beiden Seiten (`sim_bought_iron`, `Snapshot.boughtIron`). Waren, Stimmung, Bewohner, Vorrang und Ausbildung der anderen Seite bleiben ihm verborgen. Gebäude liest er nur über `sight.rs`; ein feindliches hat dort nur Nummer, Art, Ort und ob es fertig ist. `tests/sim/town.rs` prüft das am Verhalten und am Quelltext.
- **Was er tun darf:** nur `order`, also dieselben Befehle mit denselben Prüfungen und Preisen.
- **Fehlersuche:** `sim_town_plan` nennt Ziel, Stufe, Grund, Bauplatz, fehlende Waren und alle Bedürfnisse, ohne die Partie zu ändern. `client.watchTown(true)` legt es als `Snapshot.townPlan` jedem Schnappschuss bei, Muster ist `watchWay`. `?steward=1` schaltet die Anzeige ein (`src/ui/parts/town-plan-panel.ts`): links Ziel, Stufe, Grund, Bauplatz mit Sprung dorthin, was fehlt und die fünf dringendsten Bedürfnisse. Ohne den Zusatz wird nichts davon berechnet oder verschickt.

## Simulation: Krieg des Computers

Vom Agenten entschieden (Auftrag vom 2026-12-25). Herleitung: [research/Task_16-opponent-war.md](research/Task_16-opponent-war.md), Abschnitt 4. Gebaut sind Quote, Verteidigung, Sturm und Häuser (A2 bis A5).

- **`assault.rs` schätzt:** reine Funktionen ohne `Sim`. `Host` zählt Männer und Trefferpunkte je Truppenart, `odds` gibt die Quote zweier Heere, 100 ist ausgeglichen. Sie ist ein Quadratmaß: doppelt so viele gleiche Männer geben 400. Die Burg zählt auf Wunsch als ein voller Trupp Spießknechte.
- **Schwellen in `opponent.rs`:** Rückzug im Feld unter 25, keine neue Ansage unter 42, günstige Gelegenheit ab 196, Verteidigung im Feld ab 100. Nur die Formation wählt er noch mit `power()`.
- **Verteidigung (`defend`):** Verglichen werden die Trupps daheim ohne Burg mit allen Eindringlingen (`is_outnumbered`). Wer noch auf dem Heimweg ist, zählt nicht, ebenso wenig fliehende Feinde und ein Rest von weniger als 4 Mann. Unter 100 kehrt ein laufender Feldzug heim, außer er stürmt schon die feindliche Burg und ist dort mindestens gleich stark (`is_taking_castle`). Alle daheim gehen an ihren Platz vor der Burg und bekommen den Befehl "Halten" (`close_ranks`), außer ein Feind steht schon auf 5 Felder vor ihnen; wer dort beschossen wird, geht hinter die Burg. Das endet, sobald der Feind selbst auf 9 Felder heran ist oder die Quote wieder reicht.
- **Entscheidung suchen (`LAST_STAND`, ab Minute 25):** Von da an wartet auch der Schwächere nicht mehr vor seiner Burg und ruft kein Heer heim, und ein Feldzug zieht sich erst unter der Quote 10 statt 25 zurück. Sonst stehen sich zwei geschlossene Verteidigungen bis zum Verfall ab Minute 40 gegenüber. Gilt mit und ohne Häuser.
- **Abmarsch (`lead_campaign`):** je Denkschritt geht nur ein Trupp zum Sammelplatz, weil ein weiter Weg Rechenzeit kostet. `Opponent::unsent` nennt, wer noch nicht geschickt wurde. Gestürmt wird gemeinsam, wenn alle da sind, spätestens nach 2 Minuten. Auf einen Trupp ohne Weg dorthin wartet niemand, auf einen, der noch daheim kämpft, schon.
- **Angesagte Fehde (`start_feud`):** Wäre die Burg nach dem Aufbruch zu schwach bewacht oder ist niemand bereit, wartet der Aufbruch bis zu 2 Minuten. Danach entfällt er, ohne als Angriff zu zählen, und wird später neu angesagt. Bei Unterzahl daheim sagt er keine Fehde an.
- **Mauerziel (`storm.rs`):** Auf "mittel" und "schwer" (`seeks_weak_spot`) sucht er das Stück, das ihn am wenigsten kostet: Bruchzeit mal Beschuss durch Schützen auf der Krone, Türme und Burg, dazu der Umweg, höchstens 12 Felder. Alle Trupps gehen an dasselbe Stück; welches es ist, steht nur in ihrem Befehl. "schwer" rechnet alle 5 s neu (`thinks_again`) und wechselt nur, wenn ein anderes Stück höchstens drei Viertel kostet. "leicht" nimmt wie bisher die nächste Bresche. Die Rechnung selbst steht in `assault.rs`.
- **Ausfall:** Wer an der Mauer arbeitet, wendet sich gegen einen feindlichen Trupp, der auf 4 Felder herankommt. Schützen schießen auf jeden in Reichweite.
- **Überfall (`raids`, nur "schwer"):** Liegt die Quote samt Burg unter 42, geht der Feldzug auf das nächste andere Gebäude. Ein begonnener Sturm (`Opponent::storms`) wird nicht mehr zum Überfall, auch nicht durch die nächste Fehde. Erst wenn kein Feldzug mehr draußen ist, wird neu entschieden.
- **Ramme (`Opponent::ram`):** die Vorliebe in Prozent, `None` heißt nie. **Derzeit hat kein Haus eine**, weil die Ramme gegen Steinmauern mehr schadete als nutzte (`docs/research/Task_16-opponent-war.md`, Abschnitt 15). Feld und Regel bleiben, weil sie im Spielstand stehen; nur Tests setzen sie. Mit Vorliebe hielte er einen Trupp Pioniere, sobald der Gegner Stein hat, und die übrigen warten bis zu 2 Minuten auf die Ramme.
- **Was er von Mauern sieht:** `SeenWall` in `sight.rs` mit Art, Feld und sichtbarer Stufe, nie die Trefferpunkte. `tests/sim/storm.rs` prüft das am Quelltext.

## Simulation: Fehdebrief und Friede

Vom Agenten entschieden (Auftrag vom 2026-12-25). Herleitung: [research/Task_16-opponent-war.md](research/Task_16-opponent-war.md), Abschnitt 7. Alles steht in `truce.rs`; ohne Häuser gibt es weder Brief noch Frieden.

- **Brief (`Letter`):** höchstens einer je Partie, 30 s vor der ersten möglichen Ansage (`first_feud`). `Sim::truce_end` rechnet das Ende aus Aufstellung und Antwort, es steht nicht im Zustand. Wann die erste Fehde möglich ist, sagt `Lineup::first_feud` samt Gewicht des Hauses, für Brief und `Opponent::new` gleich.
- **Ohne Frist** kommt der Brief, wenn vorher jemand gefallen ist, ein Gebäude beschädigt wurde, ein Angriff läuft, Geschosse, Feuer, Bienen oder Steine unterwegs sind, Gerät ein feindliches Ziel hat, oder wenn ein Trupp höchstens 16 Felder vor der Mitte der fremden Burg steht oder dorthin geht.
- **Befehle im Frieden:** `needs_war` lehnt Angriffe ab, `may_go_to` Marschziele nahe der fremden Burg, beide mit `Truce`. Geprüft wird der Platz, den der Trupp wirklich bekommt, nicht der Klick. Wer dort marschiert, darf weder "Halten" noch "Nichts tun", und wessen Arbeit wegfällt, geht heim (`choose_foe`). Jeder neue Befehl, der schadet oder Trupps schickt, braucht einen der beiden Aufrufe. Erst danach darf er den Zustand ändern.
- **Von selbst:** Trupps sehen keine Feinde (`enemy_in_sight`, `enemies_near`, `choose_foe`), Burg und Türme schießen nicht, Ramme, Schleuder, Leiter, Steine und Hiebe auf Gerät ruhen. `intruders` ist leer, deshalb beendet der Computer sein "Halten", und Zuzug und Feste gehen weiter.
- **Antwort (`ANSWER_FEUD`):** annehmen oder Weiden abtreten, einmal, nur vom Empfänger und nur im Frieden. Abtreten kostet 40 Münzen und die Nahrung der eigenen Burg für den Rest der Partie, dafür dauert der Friede eine Minute länger. Der Befehl steht wie jeder andere in der Liste für die Wiederholung.
- **Computer:** `Opponent::departure` ist der spätere Zeitpunkt aus Ansage und Ende des Friedens. Danach richten sich Aufbruch, Wartezeit von 2 Minuten, Schnappschuss (`feudTick`) und die Sekunden im Ereignis `Feud`. Computer antworten nie; bei zweien zählt der frühere Brief.
- **Spielstand:** Der Brief steht in `Core` vor der nächsten Nummer und belegt ohne Brief kein Wort, damit Partien ohne Häuser ihre Prüfsummen behalten. Laden lehnt ab: falscher Absender oder Zeitpunkt, fehlender Brief, Antwort ohne passenden Befehl in der Liste, Friede trotz Kampf.
- **Schnittstelle:** `sim_feud_letter` gibt in jedem Schnappschuss acht Werte (`FEUD_LETTER`), gelesen als `Snapshot.letter`. `sim_houses` nennt die Häuser der laufenden oder geladenen Partie; `start` und `load` liefern sie als `houses`. Neuer Grund `truce` und neues Ereignis `feudLetter` stehen in `TRUCE_REASONS` und `TRUCE_EVENTS` hinter den alten, zusammen `EVERY_ANSWER` und `EVERY_EVENT`. `news.ts` übergeht das Ereignis, denn der Brief selbst ist die Meldung.

### Marktrechte

Vom Agenten entschieden (Auftrag vom 2026-12-25). Regel, Zahlen und Begründung: [research/Task_17-full-match.md](research/Task_17-full-match.md), Abschnitt 2. Alles steht in `rights.rs`.

- **Wann:** nur mit Häusern, auf Ländern mit drei Märkten, sobald der Brief da und der Friede vorbei ist (`are_rights_open`). Vor dem Brief ist `is_truce` falsch, deshalb zählen beide Bedingungen.
- **Ablauf:** `step_rights` läuft als Letztes im Takt und nur ohne Sieger, eine gefallene Burg geht also vor. Erst zählt `held` für das Haus mit allen drei Rechten, dann rückt jeder Markt weiter (`Right::step`). `held` erreicht `TERM` nur bei einem Sieg durch Marktrecht; daran lässt sich der Siegweg ablesen.
- **Bauverbot:** `is_on_market` sperrt die 7 x 7 Felder für Gebäude (`check_ground`) und Mauern (`look_at`), nicht für Wege. Ohne Häuser gilt es nicht. Der Computer sucht Plätze über dieselbe Prüfung.
- **Spielstand:** `Sim::rights` steht hinter den Spielern im Teil `players` und belegt im Anfangszustand kein Wort. Ausgeschriebene Anfangswerte lehnt das Laden ab, damit es für jeden Zustand nur eine Schreibweise gibt. `differences` nennt Rechte als Eintrag 2 der Spieler. `is_rights_sound` prüft die Werte.
- **Computer (`claims.rs`):** `claim_markets` läuft in `think` nach `defend` und handelt nur über `MOVE` und, gegen Zäune, über `break_way` in `storm.rs` (`ATTACK_WALL`), höchstens ein neuer Trupp je Denkschritt.
  - **Eingreifen:** Hält der Gegner alle drei Rechte, gehen auf jeder Stufe bis zu 2 bereite Trupps zum nächsten Markt (Luftlinie), auch wenn die Burg bedroht ist. "Erreichbar" heißt: Der Platz, den `free_target` vergibt, liegt innerhalb der Grenze der Regel (`NEAR` in `rights.rs`). Dass `MOVE` annimmt, genügt nicht, denn es führt auch vor einen Zaun. Kommt keiner zu irgendeinem Markt, zieht `hurry_feud` die nächste Fehde vor, und die Trupps schlagen die erste feindliche Mauer auf dem Weg zum nächsten Markt ein (`breach_towards` in `walls.rs`). Wer sie dort angreift, dem stellen sie sich (`tend_breach`).
  - **Streben:** nur mit `claims_markets` in `OpponentData` ("mittel", "schwer"), ohne Eindringlinge und nur, wenn 4 bereite Trupps daheim bleiben (`KEPT_AT_HOME`). Zäune greift er dafür nicht an.
  - **`Opponent::posts`** merkt sich Trupp und Markt. `squads_at_home` lässt diese Trupps aus, sonst riefe `return_home` sie zurück. Ein Eintrag endet, wenn das Recht gewonnen und unbestritten ist, der Trupp nicht mehr kann oder sein Markt versperrt wird und er keinen Zaun einschlagen soll.
  - **Spielstand:** ohne Einträge kein Wort, sonst die Anzahl als negative Zahl und je Eintrag zwei Wörter. Danach steht `ram`, das nie negativ beginnt. Wer dort ein Feld einfügt, muss das erhalten.
- **Schnittstelle:** `sim_market_rights` gibt je Schnappschuss 15 Werte (`RIGHT` in `protocol.ts`): offen oder nicht, je Markt Besitzer, Anwärter, Fortschritt und "umkämpft", dazu die gehaltene Zeit beider Seiten. Gelesen als `Snapshot.rights`; in Partien ohne Häuser fehlt es. Kein neues Ereignis.
- **Anzeige:** `src/ui/rights.ts` rechnet daraus Stand, Frist und Meldungen, als reine Funktionen. Meldungen entstehen aus dem Vergleich zweier Schnappschüsse. `parts/rights-tab.ts` zeichnet Lasche und Liste in der Karte, `minimap.ts` die Wappen an gehaltenen Märkten. Lasche und Knopf unten tragen beide `data-opens="map"`; `hud.ts` merkt sich, wer von beiden den Fokus zurückbekommt.
- **Auswertung:** `Match.isWonByRights` liest den Siegweg an `held` ab. `chronicle.ts` trägt ein, wann ein Haus alle drei hielt, gerechnet als Takt minus `held`, damit es auch nach dem Laden stimmt. Der Verlauf zeigt höchstens 5 Zeilen.

### Anzeige von Brief und Sprüchen

- **`src/ui/feud.ts`:** `feudOf(snapshot)` macht aus `letter` und `feudTick` genau einen von vier Ständen: `open` (Brief wartet auf Antwort), `peace` (beantwortet), `late` (Brief ohne Frist), `march` (Aufbruch angesagt). Nach dem einen Brief der Partie zeigt `march` eigene Worte statt eines weiteren Briefs. Im Frieden geht der Brief vor `feudTick`. Lasche, Brief und Taste L lesen nur `Match.feud`. Weil alles aus dem Schnappschuss folgt, stimmt es auch nach dem Laden und in der Pause.
- **`Match`:** `followLetter` öffnet den Brief beim Ereignis `feudLetter`, außer wenn der Spieler beschäftigt ist (offene Auflage, Rückfrage, feste Erklärung, Platzieren, Strecke), und schließt ihn, wenn sich der Stand ändert. `hasLetterCome` sagt `Hud.followOverlay`, dass der Fokus bleibt, wo er ist. `answerFeud` schickt den Befehl. Ereignisse `feud` im Frieden erreichen `News` nicht, das Ende des Friedens meldet `tellPeace`.
- **`src/ui/sayings.ts`:** `Sayings` erkennt an zwei Schnappschüssen Aufbruch, Abzug und Bresche und hält die Abstände ein. Gezeigt wird über `News.say`, das nur spricht, wenn nichts zu sehen ist und nichts wartet; jede andere Meldung verdrängt den Spruch. Die Simulation kennt Sprüche nicht.
- **Sofort gezeichnet:** Die Oberfläche zeichnet sich alle 50 ms, zusätzlich sofort nach einem Klick in die Welt (`Match.onChosen`) wenn sich ein Streckenende bewegt (`onLineMoved`) und wenn die Partie anhält (`onHalted`). Nach dem Anhalten zeichnet auch jeder Zustand sofort, der noch unterwegs war. Sonst stünden im Menü Waren von kurz vor dem gespeicherten Stand.
- **Häuser beim Zeichnen:** `houses` ist in `WorldOptions`, in jeder Funktion der 3D-Welt mit Hausfarben und in `paintSteps` Pflicht. Fehlte die Weitergabe, erschienen sonst still Binsenfurt und Sturmhut. `world-houses.test.ts` hält das für `npm run typecheck` fest.
- **Einstellungen:** `KeySettings` (`settings.ts`) hält den offenen Reiter und die Wahl für Tasten, Ton und Grafik. `parts/settings-window.ts` zeichnet immer alle drei Bereiche, die anderen tragen `hidden`; `settings.css` sichert das gegen `display: flex` ab.
- **Gemerkte Wahl:** `chosenStart` (`start-settings.ts`) trennt die gemerkten Häuser von den gezeigten, die aus der Adresse stammen können. Für die Karte gilt dasselbe: `size` und `seats` der Adresse gehen vor und überschreiben nichts. Gemerkt wird nur die Größe (`land` in `auenzwist.start`), und erst nach einer Wahl; gewählt sind es immer zwei Sitze.

## Simulation: Forschung

Regeln, Zahlen und Texte: [research/Task_18-research.md](research/Task_18-research.md). Gebaut sind der Kern (`research.rs`), der Computer (`scholar.rs`, `practice.rs`) und die Oberfläche; dazu die Wirkungen von Schmiedekunst, Marktordnung, Wechselstube, Stapelplatz, Marschordnung, Lanzenangriff, Spießwall, Bauhütte, Fallgatter, Wassergraben, Zollrecht, Geleitrecht, Soldverträge, Markttag, Einschließung, Rüstmeister, Feldlager, Zwinger, Hurden, Bergfried und Vorwerk. Alle Stufen wirken damit in der Simulation. In `BUILT_ADVANCES` fehlen noch Fallgatter und Zollrecht, siehe `RUN_Task_18.md`. Jede neue Partie der Startseite beginnt mit Forschung.

- **Nur mit Marke:** `Sim::with_research` und `sim_new_research` beginnen eine Partie mit Forschung, dann ist `Sim::research` belegt. Ohne Marke läuft alles wortgleich wie früher: Schmiede frei, keine Schreibstube, `RESEARCH` und die Befehle 36 bis 48 antworten `UnknownTarget`.
- **Tabelle:** `Advance` hat 21 Einträge, Kennung = Weg x 7 + Platz (Stufe 1, 2, 3a, 3b, 4, 5a, 5b). Die Vorstufe folgt daraus: irgendeine Möglichkeit der Stufe davor im selben Weg.
- **Eine Abfrage:** Regeln fragen nur `Sim::has(player, advance)` und rechnen nie Werte auf. So wirkt nach Laden oder doppeltem Befehl nichts zweimal.
- **Beginn:** `check_research` prüft für Befehl und Anzeige gleich, in dieser Reihenfolge: `UnknownTarget`, `AlreadyKnown`, `Excluded` (auch wenn die Alternative erst läuft), `EarlierStep`, `NeedsScriptorium`, `ResearchRunning`, `NotEnoughGoods`. Die Münzen gehen sofort weg, abbrechen geht nicht.
- **Schreiber:** `step_research` läuft nach der Wirtschaft und zählt je Takt die Arbeitenden der ältesten fertigen Schreibstube ab. Während einer Forschung kommt sie in `assign_workers` gleich hinter den Baustellen. Sonst gilt sie als `works_in_vain`, ihre Leute sind dann für Trupps abrufbar, und eine leere Stube meldet keinen Mangel. Das gilt auch für jede weitere Schreibstube. `ResearchHalted` kommt einmal nach 30 s ohne Schreiber.
- **Sperren:** `allows_kind` (Schmiede, vor Boden und Waren geprüft) und `allows_order` (Befehle 36 bis 48, Liste `ORDERS`). Ein Befehl einer noch nicht gebauten Stufe antwortet mit ihr `UnknownTarget`.
- **Neue Gebäudearten:** `Kind::ALL` bleibt bei 22, weil Länge von Spielstand (`Memory::rests`) und Puffern daran hängt. Spätere Arten stehen in `ids!` hinter `later` und damit nur in `Kind::EVERY`.
- **Spielstand:** Die Marke ist ein Wort mit dem Wert 1 vor der Kartensumme und fehlt ohne Forschung. Der Block steht hinter den Marktrechten, beginnt mit -1 (Rechte beginnen nie negativ) und fehlt im Anfangszustand. `is_research_sound` lehnt Widersprüche ab, auch eine Schmiede ohne Schmiedekunst, `differences` nennt Forschung als Eintrag 3 der Spieler.
- **Handelsrechte (`trade_rights.rs`):** Vormerke, Schalter der Wechselstube, Stapel und Münzanteile liegen in `Research::trade`. Der Teilblock beginnt mit -2, steht vor `desk_rests` und fehlt, solange nichts bestellt ist. Den Teilblock -3 belegen die laufenden Lanzenangriffe, -4 die Festung, -5 der Handel von Stufe 3 und 5, -6 die Einschließung, -7 die Festung von Stufe 3 bis 5, weitere nehmen -8 und tiefer.
- **Marktordnung:** `trade_by_preset` handelt je Sekunde über `buy` und `sell`, in geraden Sekunden kommt Haus 0 zuerst. Befehl `PRESET` 36 (Ware, 0 aus / 1 kaufen / 2 verkaufen, Stand, Bestand).
- **Wechselstube:** `bill` ist die einzige Stelle, die sie kennt, für Vorschau und Befehl. `settle` zahlt und merkt je Baustelle und Mauerstück den Münzanteil (`shares`), `refund_of` gibt ihn beim Abbrechen zurück. Wer neue Bauten einführt, muss über diese drei gehen. Befehl `EXCHANGE` 39. Anteile von Hurden und Vorwerk hängen an der Id ihres Baus, die die Anzeige nicht kennt: `trade_rights_words` nennt sie deshalb unter der Id eines Mauerstücks (`shown_share` in `bastions.rs`), beim Vorwerk nur für die noch offenen Stücke. Der Zustand selbst bleibt unverändert.
- **Stapelplatz:** Eine Ware steht wie bisher in der Anlegestelle, die zweite mit ihrem Rest in `staples`. Zwei Waren haben je ein Floß und Platz für 30, eine hat beide Flöße und 60. Fällt die erste weg, rückt die zweite mit ihrem Stapel nach. Befehl `STAPLE` 37 (Anlegestelle, zweite Ware oder -1, Rest).
- **Marschordnung (`field_craft.rs`):** `pace_together` fragt zuerst `common_pace`. Es setzt das Tempo nach dem Verhältnis der Restwege aller Trupps mit demselben Befehl, mindestens ein Fünftel. Beim Angriff endet der Weg dort, wo der Kampf beginnt. Wer kämpft, flieht oder keinen Weg hat, zählt nicht mit.
- **Lanzenangriff:** `Research::craft` merkt je Trupp Ziel, Anlauf und Ende (`Charge`). `run_up` zählt den Weg, `step_charges` beginnt und beendet, `rides_through` tauscht mit feindlichem Fußvolk den Platz, nachdem der Reiter einen Takt gewartet hat. Schildwall und gesetzte Spieße beenden ihn. Wer Trupps auflöst, zusammenlegt oder Plätze neu vergibt, ruft `forget_charges`. Der Teilblock beginnt mit -3 und fehlt ohne Eintrag.
- **Spießwall:** Hat keinen eigenen Zustand. `has_set_spears` folgt aus Truppe und "Halten", nicht auf der Flucht und nicht auf einer Mauer, `pace_before_spears` bremst Reiter vor der Front.
- **Festung (`strongholds.rs`):** `Research::strongholds` merkt ruhende Fallgatter (`GateRest`) und Gräben (`Moat`), Teilblock -4, fehlt ohne Eintrag. `step_masons` bessert alle 10 s über `mend_wall` aus. Befehl `DROP_GATE` 42 (Mauerstück): `plan_drop` rechnet alles aus, bevor sich etwas ändert, und versetzt zuerst die Leute, dann schließt es. Befehl `BUILD_MOAT` 43 (von, bis). `ways_changed` zählt die Mauern (`Walls::count`), bevor es aufräumt: Die Zufahrt eines Tors hängt von seinen Nachbarn ab, und mit dem alten Verzeichnis ginge beim Laden Graben verloren. Neue Gründe `NotReady`, `EnemyNear`, `NeedsOwnWall`, `MoatStopsGear`.
- **Graben als Linie:** Er geht über `plan_course` wie Weg und Mauer, hat aber die eigene Nummer `MOAT_LINE` 3 und steht nicht in `LineKind::ALL`, damit Partien ohne Forschung unverändert bleiben. Liegt ein fertiger Graben, legt `show_moats` für Leiter und Ramme je Seite eine zweite Sicht an, in der Wasser ein Hindernis ist. Wer Wege für einen Trupp oder ein Gerät sucht, ruft vorher `look_as` oder `look_with`. `tidy_strongholds` muss vor jedem Speichern schon fertig sein, denn Laden ruft es erneut.
- **Handel, Stufe 3 und 5 (`commerce.rs`):** `Research::commerce`, Teilblock -5, fehlt ohne Eintrag. Er hält Zolluhr und Kaufleute, zollpflichtige Flöße, Karrenwege und fahrende Karren, Söldner (Ids der Soldaten), Ruhezeiten der Waffenhäuser und die Markttage. Befehle `CART` 38, `HIRE` 40, `MARKET_DAY` 41, neuer Grund `HiredMen`, neues Ereignis `MarketDayOver`.
- **Söldner sind keine Bewohner:** Wer Soldaten von den Bewohnern abzieht oder Gefallene dort bucht, fragt `commerce.rs` und zählt nie selbst die Liste der Soldaten. Sonst stimmt die Bewohnerzahl nach Tod, Flucht oder Entlassen nicht mehr.
- **Kaufleute und Karren** stehen mit ganzem Weg im Zustand, ihr Ort folgt aus dem Takt. Sie kämpfen nicht und versperren nichts. Der Erlös hängt nie am Weg.
- **Export `sim_commerce`:** Aufbau an `commerce_words`, in TypeScript `COMMERCE`; ohne Forschung leer.
- **Einschließung (`blockade.rs`):** `Research::blockade` merkt je Burg, seit wann alle vier Seiten besetzt sind, Teilblock -6, fehlt ohne Eintrag. `is_encircled` ist die einzige Abfrage. Träger finden ihr Lager über `blockade.rs`, Flöße fragen `may_cast_off`; Karren fragen nichts und fahren immer. Ereignisse `EncirclementBegins` und `EncirclementEnds`.
- **Rüstmeister (`siege.rs`):** `workforce` zählt die Hände am Bauplatz. Tragen und Bedienen bleibt bei `hands`.
- **Feldlager (`camp.rs`):** Befehl `BUILD_CAMP` 48 (Trupp, Feld). `camp_for` prüft für Vorschau und Befehl gleich. `Kind::Camp` steht nur in der zweiten Liste der Arten, `BUILD` lehnt es ab. Bewohner bauen nie daran. Wer eine Zuflucht sucht, fragt `camp.rs` und nicht die Burg.
- **Export `sim_campaign`:** Aufbau an `campaign_words`, in TypeScript `CAMPAIGN`; ohne Forschung leer. Er enthält auch die Werte des Feldlagers.
- **Festung, Stufe 3 bis 5 (`bastions.rs`):** `Research::bastions`, Teilblock -7, fehlt ohne Eintrag. Er hält Stücke der Zwingermauer, Hurden (Stück, fertig ab, Brand), Vorwerke und Besatzungen mit jedem Mann. Befehle `BUILD_OUTWALL` 44, `BUILD_HOARDING` 45, `GARRISON` 46 (1 hinein, 0 hinaus), `BUILD_OUTWORK` 47.
- **Zwingermauer:** In der Simulation ein Mauerstück (`WallPart::Wall`), dessen Id im Block steht. Wer nach Krone, Höhe, Preis oder Durchlass fragt, fragt das Stück und nicht nur seine Art.
- **Besatzung:** Die Männer stehen nicht in `soldiers`. Wer Soldaten oder Bewohner zählt, zählt sie mit. Ob eine Burg noch steht, sagt eine gemeinsame Abfrage, nicht `hp > 0`.
- **Export `sim_bastions`:** Aufbau in TypeScript `BASTIONS`; ohne Forschung leer.
- **Was der Computer erforscht (`scholar.rs`):** `studies` nennt auf "mittel" und "schwer" je Haus eine feste Reihenfolge, ohne Haus nur die Schmiedekunst, auf "leicht" nichts. Handelsstufen überspringt er, solange kein eigener Markt steht, Festungsstufen ohne eigenes Tor oder wenn vor seinem Ring weniger als 10 Felder für einen Graben frei sind (`is_of_use`, `lacks_room`, `Sim::room_for_moat`), denn Bauhütte und Fallgatter allein nützen ihm nichts. Einzelne Felder gräbt er nicht (`SHORTEST_DITCH`). Ist als Nächstes eine Handelsstufe dran, will er einen Markt (`studies_trade_next`), auch auf "mittel"; Eisen kauft und Feste feiert er deshalb nicht. Solange etwas offen ist und keine Schreibstube da ist, setzt `wants_desk` in `steward.rs` das Bedürfnis Stufe 43 (`Why::Study`). `study` läuft einmal je Denkschritt, nie in einer Notlage, und nur wenn danach 40 Münzen bleiben. `Sim::trials` gibt einer Seite für Messungen und Tests eine eigene Liste; im Spiel ist es immer leer und steht nicht im Spielstand.
- **Was er damit tut (`practice.rs`, Graben in `fortify.rs`):** nur über `order`, für jede Stufe mit `has` abgefragt. Er merkt sich dabei nichts, alles folgt aus dem Zustand der Partie, `Opponent` hat also kein neues Feld und Stände ohne Forschung bleiben gleich. Vermerke und Ladung setzt er nur, wenn sie anders stehen. Die Wechselstube schaltet `advance_town` für genau ein Bauwerk ein und im selben Denkschritt wieder aus. Ein Lager schlägt `lead_campaign` am Sammelpunkt auf und wartet höchstens bis zur gewohnten Frist; wer darin gesund ist, zieht mit `MOVE` heim, denn `RETREAT` führt zur nächsten Zuflucht, also wieder ins Lager. Aus der Balance stammen drei Regeln: Reiter nur als jeder achte Trupp (`RIDERS_EVERY`), Söldner nur bei höchstens einem verbliebenen Trupp (`LAST_SQUADS`), mit Geleitrecht auf "mittel" ein Rittertrupp mehr (`knights_by_carts`).
- **Was er gegen fremde Stufen tut:** Zwinger, Hurden, Graben, Besatzung und Vorwerk brauchen keinen Sonderweg, `storm.rs` findet die Bresche. Nur gegen eine Einschließung gibt es `breaks_out`: Alle Trupps daheim greifen die schwächste Seite an, zu der einer von ihnen einen Weg hat (`Sim::holders`), denn `intruders` sieht nur 14 Felder weit, der Ring steht bei bis zu 18. Ging keiner, läuft die gewohnte Abwehr. **Die Burg geht vor:** `is_stormed` heißt, dass ein Feind an Burg, Gebäude oder Mauer schlägt oder näher als 9 Felder steht (Pioniere 14, `Sim::stormers` in `sight.rs`) oder Gerät näher als 24 Felder ist. Dann fällt niemand aus, und `call_guard_back` holt zurück, wer am Ring kämpft oder Fliehenden nachläuft. Geprüft in `research_foes.rs` und `research_sally.rs`.
- **Nie für Verbotenes sparen:** `Opponent::answer` gibt keine Truppe zurück, für die ein noch gesperrtes Gebäude fehlt (`allows_kind`). Damit entfallen zugleich das Ziel Schmiede, das Vorziehen im Heeresmangel und das Zurückhalten von Eisen (`saves_iron`).
- **Ruhezeit und Leute:** Findet er keinen Platz für die Schreibstube, ruht sie 30 s in `Research::desk_rests`, nicht in `Memory::rests`. Die zwei Wörter stehen hinter dem Block und nur, wenn schon einmal eine Suche scheiterte. Eine Schreibstube ohne Forschung zählt in seiner Planung keine Arbeitsplätze (`places` in `town.rs`).
- **Exporte:** `sim_new_research` (Werte und Antworten wie `sim_new_houses`), `sim_has_research`, `sim_research_definitions` (Tabelle und Festwerte der neuen Gebäude, Aufbau an `research_definition_words`), `sim_research` (Stand des Spielers und je Möglichkeit die Antwort auf einen Befehl, Aufbau an `research_words`). `sim_trade_rights` (Aufbau an `trade_rights_words`, ohne Forschung leer) nennt nur, was dem Spieler gehört. `sim_field_craft` (`field_craft_words`) hat je Trupp drei Wörter: Kennung, Zustand (1 Spieße gesetzt, 2 Anlauf, 3 Lanzenangriff), Wert (fehlender Weg in 1/1024 Feld oder Takte bis zum Ende). Anläufe nennt es nur von eigenen Trupps, das andere von beiden Seiten, weil man es sieht. `sim_strongholds` (`stronghold_words`, in TypeScript `STRONGHOLDS`) nennt die eigenen Tore mit Fallgatter und die eigenen beschädigten Stücke, beides mit der Antwort der Simulation, dazu die Gräben beider Seiten und ganz hinten die ruhenden Fallgatter des Gegners; diese Liste fehlt, solange keines ruht (`hostileRests`). Was der Gegner weiß, steht in `sim_research` erst nach dem Ende. `sim_match_setup` behält 6 Wörter.

## Oberfläche: Forschung

- **Start:** `play()` in `app.ts` startet mit `research: true`. Geladene Stände und "Noch eine Partie" behalten, was ihre Partie hatte; Stände ohne Marke zeigen weder Knopf noch Schreibstube, die Schmiede ist frei.
- **Zustand:** `ResearchWork` (`ui/research.ts`) hängt als `Match.research` an der Partie und ist ohne Forschung `null`. Offen ergibt es Z8, kein `dialog`, darum läuft die Zeit weiter. Rang: Z9, Z7, Z8, übrige. Pause, Tempo und Menü wirken in Z8, die Welt nicht (`isBlocked`, Zeichenfläche `inert`).
- **Maus:** `.ui-play` lässt Klicks zur Welt durch. Ein neues Fenster muss in die Liste unter `.ui-layer` in `app.css`, sonst ist es nur mit der Tastatur bedienbar.
- **Münzen nur mit Absicht:** Das Fenster verwirft wiederholte Eingabe (`event.repeat`), `begin` wartet auf die Antwort der Simulation, bevor es wieder fragt.
- **Fehdebrief:** Er öffnet sich nicht über dem Fenster. `messageBar` zeigt seine Lasche, `followLetter` meldet ihn einmal.
- **Fenster:** `parts/research-window.ts` zeichnet, `styles/research.css` gestaltet. Der Zustand jeder Stufe kommt aus `stateOf`, der Grund am Knopf aus `blockOf`, beide aus den Antworten der Simulation.
- **Noch nicht gebaute Stufen:** `BUILT_ADVANCES` (`ui/research.ts`) nennt, was schon wirkt; `app.ts` gibt die Liste an `Match`. Ohne sie gilt dort nur die Schmiedekunst. Alle anderen stehen auf "Kommt noch" und lassen sich nicht beginnen. Wer eine Stufe baut, trägt sie dort ein. Die Simulation selbst nimmt den Befehl weiter an.
- **Handelsrechte:** `Snapshot.tradeRights` fehlt ohne Forschung. `ui/trade-rights.ts` rechnet ohne Zustand: `swapped` (Preis mit Münzen, gleich wie `bill`), Vormerke, Befehle der zwei Waren. Jede Prüfung "reicht das Lager" für Bauten geht über `Match.costBlock` oder `owed`, nie direkt über `goodsBlock`.
- **Kriegskunst:** `Snapshot.fieldCraft` (Kennung des Trupps → Zustand und Wert) fehlt ohne Forschung. `squad-panel.ts` macht daraus die Hinweise über der Trupptafel und ergänzt die Erklärung an "Halten" und "Keil", sobald die Kunst erforscht ist. `create-view.ts` gibt denselben Stand an `crowd.craft`; `clipOf` wählt damit `spearSet` für stehende Spießknechte und den Galopp mit eingelegter Lanze für Reiter im Angriff.
- **Festung:** `Snapshot.strongholds` fehlt ohne Forschung. Gräben sind dort gewöhnliche `Stretch` mit `line: "moat"`; Auswahl, Tafel, Erklärung, Abriss, Pflöcke und Schnur gelten damit ohne Sonderweg. `LINES` bleibt bei drei, `EVERY_LINE` hat den Graben dazu. `ui/strongholds.ts` macht aus den Antworten Texte für Tor und Bauhütte, `Match.dropGate` befiehlt ohne Rückfrage. Der Knopf hat keine eigene Taste, Tab und Eingabe erreichen ihn.
- **Handel, Stufe 3 und 5:** `Snapshot.commerce` fehlt ohne Forschung. `ui/commerce.ts` rechnet ohne Zustand, `parts/commerce-panel.ts` zeigt Zoll, Karren und Markttag, `parts/freight.ts` teilt Warenwahl und Rest mit dem Floß. Die Tafel des Markts zeigt Karren und Markttag nur, solange das Marktfenster zu ist. Das Anwerben steht in `training-panel.ts` (`Match.isHiring`).
- **Kaufleute, Karren, Markttag in der Welt (`world/traders.ts`, `trader-models.ts`):** `wagonPlaces` setzt sie zwischen zwei Zustände (`betweenStates` aus `rafts.ts`), fremde tragen graue Planen, eigene und feindliche die Hausfarbe. `festivePlaces` nennt die geschmückten Märkte. Alle Modelle entstehen beim Laden, damit `warm-up.ts` sie erfasst.
- **Krieg, Stufe 4 und 5:** `Snapshot.campaign` fehlt ohne Forschung. `ui/campaign.ts` rechnet ohne Zustand (Ring daheim und vor dem Feind). `ui/camp.ts` (`CampWork`) hält die Vorschau des Lagers; `Match.placing` ist das, was gerade gesetzt wird, Gerät oder Lager. `parts/camp-panel.ts` zeigt Knopf, Vorschau und Tafel.
- **Feldlager in der Welt (`world/camp-model.ts`):** hängt als Gebäude an `building-models.ts`, ohne Gerüst, mit immer rauchendem Feuer.
- **Festung, Stufe 3 bis 5:** `Snapshot.bastions` fehlt ohne Forschung. Ein Zwingerstück ist in TypeScript `part: "wall"` mit `isOutwall`; `rulesOf` (`sim/protocol.ts`) gibt die passenden Werte. `LAID_LINES` enthält den Zwinger, `EVERY_LINE` nicht, weil bestehende Tests die Liste festhalten. `ui/squad-work.ts` ist die gemeinsame Grundlage der Vorschau von Lager und Vorwerk, `ui/bastions.ts` hält Vorwerk und Bergfried, `parts/bastion-panel.ts` Knöpfe und Tafeln.
- **In der Welt (`world/bastions.ts`, ohne 3D):** wo Hurden hängen, wo die Türme des Vorwerks stehen und auf welchem Bergfried Wachfeuer brennen. Die Modelle stehen in `wall-models.ts`, gezeichnet wird in `wall-view.ts`, die Wachfeuer (`BuildingModel.lights`) in `structures.ts`.
- **Fallgatter noch gesperrt:** Es wirkt, steht aber nicht in `BUILT_ADVANCES`, weil `research.spec.ts` es als fehlend erwartet. Damit ist auch der Wassergraben im Spiel noch nicht zu erforschen. Siehe Notizen in `RUN_Task_18.md`.
- **Graben in der Welt:** `world/moat-mesh.ts` rechnet Wasser, Erdrand und Schilf aus den Feldern, in Stücken von 16 Feldern. `moat-view.ts` baut sie neu, wenn ein Graben fertig wird, schrumpft oder verschwindet, und meldet die Felder an `land.setWalls`, damit dort nichts wächst. Im Bau zeigt ihn `line-view.ts`. Das fallende Gatter beider Seiten zeichnet `wall-view.ts`, sobald die Ruhezeit eines Tors beginnt; `grates.ts` (ohne 3D) sagt, womit: am Steintor `gateBare` und `grate`, am Holztor `palisadeGateOpen` und `palisadeGrate`. Am Holztor bleibt das Gatter unten, bis es jemand öffnet.
- **Vormerken:** `parts/preset-panel.ts` steht neben dem Markt (`Match.openPreset`). Ein Druck rechnet vom zuletzt gesendeten Vermerk weiter (`sentPresets`), nicht vom gezeichneten Bild, sonst geht bei schnellem Drücken einer verloren.
- **Stapel in der Welt:** `world/staple-piles.ts` legt je 10 Stück eine Ladung der Flöße an den Steg, nur an eigenen Anlegestellen. Legen zwei Flöße zugleich ab, zeichnet `raftPlaces` das zweite eine Floßlänge dahinter.
- **Fokus:** `followResearch` in `hud.ts` setzt ihn beim Öffnen auf die nächste Stufe, nach dem Beginnen auf die laufende, nach dem Schließen auf den Knopf, der geöffnet hat. Was dieser Knopf war, muss vor dem Neuzeichnen gelesen werden: `patch` kann dasselbe Element zu etwas anderem machen.
- **Taste N:** `RESEARCH_KEY_IDS` neben `KEY_IDS`; `KeyBindings` bekommt die Liste nur von `app.ts`. Die Einstellungen gelten für alle Partien und zeigen die Zeile immer, auch in Partien ohne Forschung.

## Simulation: Weg in die Burg

`Sim::gate` in `sim.rs` nennt Schwelle und Hof der Burg. Das Wegefeld `FieldKey::Storages` führt nur durch die beiden mittleren Felder der Südmauer, bei verbautem Tor ersatzweise zu jedem Feld der Burg. `economy.rs` lässt Träger durch das Tor gehen.

## 3D-Welt: Aufteilung

- `building-models.ts` baut die Gebäude, `castle-model.ts` mit `castle-parts.ts` die Burg. Ab 24 m Kantenlänge entsteht eine Ringburg, darunter eine gedrungene Burg in echtem Mauermaß. Im Spiel ist die Burg 8 Felder (32 m) groß.
- Modelle nennen in `fires`, wo es brennt; `structures.ts` setzt Flammen und Rauch dorthin. `smoke.ts` rechnet die Rauchsäule (12 Schwaden je Brandstelle, unten dunkel, oben blasser).
- `ruins.ts` weiß, welche Trümmer liegen und wie lange; `castle-ruin.ts` baut die gefallene Burg auf dem Grundriss von `castle-model.ts`. Trümmer halten den Boden kahl und frei von Bewuchs wie Gebäude.
- `CameraRig.obstacles` nennt die Körper, über die das Auge aus der Nähe steigt. `create-view.ts` füllt sie, wenn sich Gebäude ändern.
- `fields.ts` (Streifenfelder) und `bystanders.ts` (Leute am Weg) sind reiner Schmuck. Die Simulation kennt sie nicht, sie lassen sich nicht wählen. Felder liegen nie auf einem Trampelpfad.
- `figure-tracker.ts` erkennt an `players[].fallen`, ob ein verschwundener Soldat gefallen ist oder entlassen wurde.
- `ways.ts`: Trampelpfade. In einer Partie kommen sie aus der Simulation (`adoptTrails`), ohne sie rechnet die Anzeige eigene aus, etwa für das Kartenbild vor der Partie und in Tests. Sie stehen im selben Bild wie der ausgetretene Boden (`wear.ts`) und kosten beim Zeichnen nichts.
- `ground.ts`, `fordShare`: Der Kies einer Furt läuft in verschieden langen Zungen (2 bis 4 Felder) in den tiefen Fluss aus. Die Felder der Furt selbst sind immer ganz bedeckt, das Wasser darüber ist 0,17 bis 0,46 m tief.
- `scenery.ts` (Orte und Wege, ohne Babylon), `scenery-models.ts` und `scenery-view.ts`: Schiffsmühle, Lastkahn, Ruderboote und Ochsenkarren. Reiner Schmuck, nicht wählbar. Boote liegen nur in tiefem Wasser, mit Abstand zu Brücke und Furt, und weichen Gebäuden am Ufer. Ist der Fluss zu schmal, fehlen sie.
- Karren fahren auf dem längsten freien Stück eines Trampelpfads hin und her. Sie halten vor Leuten, verschwinden, solange Soldaten in der Nähe sind, und meiden Gebäude und Baustellen.
- `meadows.ts`: Weiden mit Schafen, Heuhaufen, Feldsteine und Blumen. `nature.ts` pflanzt sie, `clearPlots` räumt sie auf Bauplätzen weg.
- `yield.ts`: Schmuck macht Soldaten Platz, denn die Simulation lässt sie durch Wald und Steinbruch gehen. Bäume und Büsche zwischen Auge und Mann verlieren einen Teil ihrer Blätter (der vierte Wert von `tint` nennt bei Laub den Rest, das Muster steht in `surface-material.ts`); Felsen, Heuhaufen und Zäune sinken in den Boden. Damit nichts flackert, bleibt die Stelle danach 3 bis 7 s frei. Es gibt keinen weiteren Zeichenaufruf; neu geschrieben wird nur die Pflanzenart, bei der sich etwas bewegt.
- `flock.ts`: Schafe laufen vor Soldaten davon, meiden Wasser und Häuser und gehen heim, wenn es ruhig ist. Ist die Weide überbaut oder kommen sie ihr 12 s lang nicht näher, bleiben sie, wo sie sind; das ist dann ihr neuer Platz.
- `CameraRig.lookAt` nimmt eine Fahrt (`Ride`) mit Ziel-Zoom und Dauer an. Schieben, Drehen, Zoomen und ein neues Ziel brechen sie ab, bei `prefers-reduced-motion` springt sie. `Match` fährt so am Ende neben die gefallene Burg; die Endseite ist dabei sofort bedienbar, die Kamera dagegen für den Spieler gesperrt.
- `CameraRig` hält die Bildmitte immer auf der Karte. Weiter draußen als beim Startzoom kommt ein Abstand zum Rand dazu, damit das Bild nicht halb leer ist.
- Auf der Stufe "low" ohne Blumen und rudernden Fischer, nur ein Karren (ein Teil statt vier) und ohne Schatten für diesen Schmuck. `tests/unit/world-life.test.ts` begrenzt die Dreiecke.
- Bei `prefers-reduced-motion` stehen Karren, Boote und Mühlrad still.
- `houses.ts`, `clothOf`: Tuch trägt nah die Farbe des Wappens und wird mit der Entfernung heller, damit man die Häuser unterscheidet. Garbenau wird stattdessen kräftiger, ein helles Grün verschwände auf der Wiese. Quendelstein trägt gebleichtes Tuch: heller als Kettenhemden, kühler als das ungefärbte der Bewohner. Welche Häuser spielen, bekommt `createWorldView` als `houses`; Fahnen, Schilde und Truppzeichen malt `sprite-atlas.ts` daraus.
- `labels.ts`: Zeichen über Trupps rücken auf dem Bildschirm auseinander.
- `steps.ts`: Boden und Oberflächen werden in kurzen Schritten gemalt. Die Seite steht beim Laden nie länger als etwa 0,2 s still (vorher 1,9 s).
- `quality.ts`: `fineDetail` schaltet feine Einzelheiten auf der Stufe "low" ab.
- **Wahl der Stufe** (vom Agenten entschieden, Auftrag vom 2026-12-25): `GraphicsSettings` (`src/ui/graphics-settings.ts`, `localStorage`, `auenzwist.graphics`) merkt "auto", "low", "medium" oder "high". `app.ts` übergibt sie beim Start der Partie, weil Kantenglättung, Schattenkarte und Bodenbild danach feststehen. Eine feste Stufe ändert sich nie von selbst.
- **Selbsttätig:** `QualityGovernor` nimmt den Median aus je 60 Bildern. Liegt er dreimal nacheinander über 22 ms, sinkt die Stufe. Bleibt "low" dreimal bei 33 ms ± 1,5 ms, begrenzt vermutlich etwas auf 30 Bilder: Er kehrt genau einmal zur Anfangsstufe zurück, danach gilt erst mehr als 34,5 ms als langsam. `QualityMemory` gehört der Seite und trägt das Gefundene bis zum Neuladen in die nächste Partie.
- Der Boden liest sein Muster zweimal, verschieden gedreht (`surface-material.ts`), sonst zeigt die Wiese ein Webmuster.

### Mauern im Bild

- `wall-shape.ts` rechnet ohne 3D aus, wie jedes Stück läuft: gerade, Pfeiler an der Ecke, Tor oder Turm, und wo innen ist (nach den Treppen der Simulation, sonst nach dem Ring, sonst zur Burg). Treppen auf beiden Seiten, wie am Tor, zählen dafür nicht. Bilden vier Mauerfelder ein Quadrat, nennt `bare` die Kanten ohne Brustwehr und Geländer, `floor` die Mitte.
- `wall-models.ts` baut die Teile, `wall-view.ts` setzt sie als Instanzen. Jedes Stück wird von Feldkante zu Feldkante geschert, darum bleibt am Hang keine Lücke. Die Modelle stehen in `warm-up.ts`.
- `crown.ts` hebt Männer auf Treppe, Krone und Turm; `crowd.ts`, `marks.ts` und `picking.ts` fragen dort nach.
- Auf "low" ohne Geländer, feine Modelle und Schatten; sonst feine Modelle bis 150 m.

### Belagerung im Bild

- `siege-models.ts` baut Gerät, Wurfgut und Trümmer, `siege-motion.ts` rechnet ohne 3D Schleuderarm, Flugbahn, Leiter und Fußpunkt. `siege-view.ts` setzt alles als Instanzen, dazu Feuer, Bienen, Steine, Löschwasser, Vorschau und Schilder. Die Modelle stehen in `warm-up.ts` (`WARM_SIEGE`).
- `crown.ts` stellt die Bedienung an ihre Griffe und lässt Männer klettern. Wer auf der Leiter ist, bleibt es, bis er oben ist. Wer von der Krone vor das Tor tritt, kommt innen herab und läuft hindurch (`passes`), so lange zeigt sich das Tor offen. Das ist nur Bild, die Simulation kennt diese Plätze nicht. Pfeile beginnen und enden in der Höhe, die `topAt` nennt, am Turm also oben.
- `siegeView.places()` nennt Gerät und Vorschau, `land.ts` lichtet dort die Bäume.
- `flags.ts` hisst Fahnen für Burg und Mauerturm.
- Oberfläche: `src/ui/siege.ts` (Ablauf und Befehle), `src/ui/parts/siege-panel.ts` (Tafel), `src/ui/styles/siege.css`. Die Vorschau nutzt den Zustand Z2.
- `Match.look` springt mit der Kamera und löscht das Fadenkreuz, sonst zöge die nächste Pfeiltaste zurück.

### Tempo auf einfacher Grafik

Die Bildzeit bestimmt dort die GPU, nicht das Programm. Diese fünf Teile halten sie klein; der Wert ist der Preis, wenn man das Teil weglässt (Intel UHD, WebGL2, "low", 3 Läufe, Start / Fern / Wald):

| Teil | Ohne ihn langsamer um |
| --- | --- |
| `draw-order.ts`: Der Boden wird nach allem gezeichnet, was ihn verdeckt | 11 / 5 / 6 % |
| `lighting.ts`, `ShadowPace`: Die Schattenkarte entsteht auf "low" nur für jedes zweite Bild. Sonne und Karte bewegen sich nur gemeinsam, sonst schwimmen die Schatten; bei Sprüngen der Kamera wird sofort neu gezeichnet | 8 / 9 / 7 % |
| `instance-list.ts`, `takeChange`: Unveränderte Instanzpuffer gehen nicht erneut an die GPU | 7 / 4 / 8 % |
| `light-grid.ts`: Ebener Boden hat auf "low" weniger Dreiecke (47.822 statt 204.800). Der Rand jedes Stücks behält alle Punkte, damit keine Lücken entstehen | 6 / 4 / 7 % |
| `scatter.ts`: Bäume und Kleines werden von nah nach fern gezeichnet | 4 / 3 / 0 % |

Ohne messbaren Nutzen waren: kleinere Schattenkarte und schwächere anisotrope Filterung.

### Messwerte

Schlussmessung vom 25.12.2026, Intel UHD, WebGL2, "low", 1200 x 675, dieselbe gewachsene Partie (40 Gebäude, 83 Figuren), 3 Läufe abwechselnd, mittlere Bildzeit in ms ohne Bildratengrenze:

| Stand | Start | Nah | Mittel | Fern | Wald | Gegner |
| --- | --- | --- | --- | --- | --- | --- |
| Demo 1, kleine Burg | 12,7 | 12,6 | 12,4 | 14,5 | 9,8 | 12,1 |
| Vor der großen Burg | 14,2 | 13,7 | 13,5 | 16,4 | 11,0 | 13,4 |
| Große Burg, ohne die Teile oben | 15,4 | 15,4 | 14,3 | 17,6 | 11,9 | 14,2 |
| Jetzt, kleine Burg | 10,4 | 10,2 | 10,2 | 12,9 | 8,6 | 10,2 |
| **Jetzt, große Burg** | **11,1** | **11,7** | **10,6** | **13,7** | **9,1** | **10,9** |

- Die Aufzeichnung stammt aus einer Partie mit kleiner Burg. Für die große wurde sie umgebaut: Burg in derselben Mitte, 12 Gebäude im Weg versetzt.
- Ohne Bildratengrenze kommen die Bilder jetzt ungleichmäßiger (95 % unter 13 bis 33 ms statt 12 bis 22 ms). Mit normaler Bildausgabe nicht: große Burg 14,5 / 16,1 / 18,4 ms (Start, Nah, Fern), Demo 1 15,7 / 15,9 / 18,7 ms.
- Nachmessung nach den letzten Korrekturen (Ruine, Rauch, Wege), wieder 3 Läufe: 11,1 / 12,0 / 10,4 / 13,9 / 9,5 / 11,1 ms, also 5 bis 13 % schneller als Demo 1 im selben Durchgang.
- RTX, WebGPU, "high", 1600 x 900: 0,8 bis 1,0 ms (Demo 1 0,6 bis 0,7 ms).

Gefecht 400 gegen 400 vom 27.12.2026 (`tests/pages/war.html`, WebGL2, 1200 x 675, 3 Läufe abwechselnd, ohne Bildratengrenze, ohne Simulation), vorher ist der Stand vor Task_12:

| Szene | Intel UHD, "low" | RTX 4080, "high" | Zeichenaufrufe, Dreiecke auf "low" / "high" |
| --- | --- | --- | --- |
| drei alte Arten, vorher | 18,3 ms | 4,0 ms | 37, 462.720 / 45, 1.160.890 |
| drei alte Arten, jetzt | 18,3 ms | 4,2 ms | gleich |
| alle sechs Arten, jetzt | 20,8 ms | 4,4 ms | 45, 536.534 / 61, 1.308.518 |

Seit dem 28.12.2026 zeichnet "low" höchstens 24 Figuren voll und 90 in der mittleren Stufe (`figureLimits` in `quality.ts`), "medium" und "high" wie bisher 60 und 220. Dieselbe Szene auf der Intel UHD, 3 Läufe: 15,1 bis 15,4 ms mit allen sechs Arten (43 Aufrufe, 321.045 Dreiecke), 13,2 bis 13,7 ms mit den drei alten (36, 283.996). Das liegt unter 16,7 ms, aber ohne Simulation und Oberfläche.

500 Mauerteile vom 28.12.2026 (Intel UHD, "low", 1440 x 900, ohne Bildratengrenze, je 2 Läufe, Mittel in ms):

| Szene | ohne Mauern | mit 500 Teilen |
| --- | --- | --- |
| Probeseite, WebGL2, Zoom 0 / 0,35 / 0,7 | 14,5 / 11,8 / 7,4 | 14,4 / 10,8 / 9,5 |
| laufendes Spiel, Start / ganz fern | 12,0 / 14,4 | 12,9 / 15,5 |
| Probeseite mit 800 Kämpfern, Zoom 0,35 | 19,1 | 17,4 |

Belagerung vom 28.12.2026 (Intel UHD, laufendes Spiel mit Simulation, 1440 x 900, ohne Bildratengrenze, Mauer, Gerät und 400 Mann, derselbe Spielstand, fern je 2 Läufe, nah 2 bis 4). "Vorher" ist der Stand ohne Bilder für die Belagerung:

| Blick | vorher, Mittel | jetzt, Mittel | 95 % unter, vorher | 95 % unter, jetzt |
| --- | --- | --- | --- | --- |
| nah | 11,6 bis 11,9 ms | 11,9 bis 12,3 ms | 13 bis 22 ms | 13 bis 22 ms |
| fern | 16,3 bis 17,1 ms | 17,6 bis 17,8 ms | 20 ms | 20 ms |

Fern liegt das Mittel damit knapp über 16,7 ms. Bis zu 35 ms lange Bilder kamen fern vom Schatten der Geräte: Jedes Modell kostet im Schattenbild einen Aufruf. Auf "low" tritt ab 110 m Abstand der Kamera ein dunkler Fleck an seine Stelle (`shadowOf` in `siege-motion.ts`).

Die Mauern halten 16,7 ms, das große Gefecht hält sie bei dieser Bildgröße auch ohne Mauern nicht. Mit Mauern ist es stellenweise schneller, weil sie Boden verdecken und Bäume auf ihren Feldern wegfallen. Fern im laufenden Spiel kamen 95 % der Bilder unter 17 bis 26 ms, mit und ohne Mauern.

## Auslieferung

`vite.config.ts` baut mit relativen Pfaden (`base: "./"`), damit das Spiel in jedem Unterordner läuft. Pfade zu Dateien aus `public/` im Code deshalb immer mit `import.meta.env.BASE_URL` beginnen. Der Workflow `check-and-publish.yml` prüft jeden Push; veröffentlicht wird genau der geprüfte Bau und nur nach Freigabe: [deployment.md](deployment.md).

## Eingabe

- `keys.ts` kennt alle Aktionen mit Standardtaste und den Zuständen, in denen sie wirken. `bindings.ts` legt die eigene Wahl darüber: Gespeichert werden nur Abweichungen (`localStorage`, `auenzwist.keys`), nach `KeyboardEvent.code`. Beim Lesen fällt alles weg, was unbekannt, fest oder doppelt ist.
- Jede Anzeige einer Taste fragt `match.keys.sign(<Aktion>)`. `key-names.ts` benennt sie nach dem Tastaturlayout, soweit der Browser es verrät (nur Chromium), sonst nach der deutschen Tastatur.
- `ui/settings.ts` nimmt neue Tasten auf und hört vor allen anderen Zuhörern (`app.ts`, Phase `capture`).
- `pointer.ts` (Maus) und `touch.ts` (Finger und Stift) erkennen nur Gesten. `world-input.ts` übersetzt beide in dieselben Aufrufe von `Match`, dort entsteht der Befehl.
- `steering.ts`: Anlauf und Auslauf beim Schieben, Drehen und Zoomen mit Tasten, Nachlauf beim Ziehen. Beides entfällt bei `prefers-reduced-motion` und solange die Kamera zu einem Ort fährt (`CameraPose.isTravelling`), sonst bräche der Auslauf die Fahrt ab. Gehaltene Tasten beenden sie weiterhin.
- Öffnet sich ein festes Fenster oder verliert die Seite den Fokus, verfallen laufende Gesten und Rahmen. Bei mehreren Maustasten meldet der Browser nur das letzte Loslassen, darum prüft `pointer.ts` bei jeder Bewegung `buttons`.
- Fokus: Fenster und Auflagen bekommen ihn beim Öffnen (`data-autofocus`, `data-overlay-focus`), danach geht er an den Knopf mit `data-opens` oder an die Welt (`hud.ts`). Hinter festen Fenstern sind Oberfläche und Leinwand `inert`. Das erste Tab nach dem Öffnen einer Zone führt aus der Welt dorthin.

## Ordner

| Ordner | Inhalt |
| --- | --- |
| `crates/sim/` | Simulation; Gebäude und Linien als reine Tabellen in `buildings.rs`, Truppen in `troops.rs`, übrige Werte in `data.rs` |
| `src/sim/` | Vertrag, Worker, Taktung, Übersetzung der Puffer |
| `src/world/` | 3D-Welt mit Babylon.js; Vertrag zur Oberfläche in `view.ts` |
| `src/ui/`, `src/input/` | Oberfläche und Ablauf; Maus, Touch und Tastatur, siehe unten |
| `src/i18n/` | Sprachdateien. Eine neue Datei `<sprache>.json` wirkt ohne Codeänderung, sobald der Browser diese Sprache bevorzugt; fehlende Texte bleiben deutsch. Ein Umschalter braucht erst einen abgenommenen Entwurf |
| `public/` | Bilder, Zeichen, Lizenztexte |
| `scripts/` | Bauhilfen und Prüfung des Baus |
| `.github/workflows/` | Prüfung bei jedem Push, Veröffentlichung nach Freigabe |
| `benchmarks/` | Messszenen; der Spielcode importiert nichts daraus |
| `tests/` | alle Tests, Hilfen in `tests/support/`, Probeseiten in `tests/pages/` |
| `server/` | Lobby-Dienst, entsteht mit seinem ersten Task |

## Offene Entscheidungen

- Lizenz, Repository-Name und Sichtbarkeit: Nutzer entscheidet vor der ersten Veröffentlichung, siehe [deployment.md](deployment.md)

---

Pflege: Bei Änderungen an Stack oder Architektur diese Datei sofort aktualisieren.
