# Task_05: Deterministischer Simulationskern – Theorie und Umsetzungsplan

Stand: 25.12.2026, vor dem ersten Code. Rust 1.99.1, Node 26.13.0, Chrome 159, Laptop mit Intel i9-13900HX.

Kennzeichnung: **[G]** Quelle gelesen, über ein Abrufwerkzeug mit Zusammenfassung, nicht im Wortlaut. **[S]** nur Suchtreffer. **[P]** Projektcode gelesen. **[T]** selbst gemessen oder ausprobiert. **[R]** eigene Rechnung oder Herleitung. **[F]** eigene Festlegung. **[U]** ungeprüfte Annahme. Links stehen in Abschnitt 9. **[N]** in einer unabhängigen Gegenprüfung mit eigenem Code nachgemessen oder nachgerechnet.

## 1. Antworten auf die drei Fragen

1. **Wie gelangen Zustandsdaten mit wenig Kopieraufwand zur Anzeige?** So wie heute: Rust schreibt einen `Int32Array`-Puffer, `engine.ts` kopiert ihn einmal, der Worker übergibt ihn als Transferable. Bei 800 Soldaten kostet das zusammen rund 0,08 ms je Takt, der Takt selbst rund 9,9 ms [T, Chrome]. Ein Umbau lohnt nicht.
2. **Welches Zahlenformat, welche sicheren Bereiche?** `i32` in 1/1024 Feld, Produkte zweier Längen in `i64`. Das reicht für 256 x 256 Felder ohne Änderung [R, T].
3. **Welche Prüfsumme ist schnell genug für jeden zweiten Takt?** Schon die heutige: 34 µs bei 800 Soldaten, 0,17 % der Rechenzeit [T, Chrome]. Gewechselt wird trotzdem, aber nicht wegen des Tempos: Die neue rechnet über dieselben Wörter, die auch gespeichert werden (Abschnitt 4.2).

## 2. Modell und Wertebereiche

| Größe | Einheit, Darstellung |
| --- | --- |
| Länge, Ort | 1/1024 Feld, `i32`; 1 Feld = 4 m, 1 Einheit rund 4 mm |
| Winkel | 1024 Einheiten je Umdrehung, 0 = Süden (+y), 256 = Osten (+x) |
| Zeit | Takt = 1/10 s, `i32`, reicht rund 6,8 Jahre |
| Sinus, Kosinus | Ganzzahl, 1024 = 1,0 |

Bei 256 Feldern Kantenlänge [R]:

| Rechnung | Größter Wert | Typ | Grenze |
| --- | --- | --- | --- |
| Koordinate, Differenz | 2^18 = 262.144 | `i32` | 2^31 |
| Quadrierter Abstand | 2^37 = 137.438.953.472 | `i64` | – |
| Abstand | 370.727 | `i32` | – |
| `towards`: Delta mal Länge | unter 2^36 | `i64` | – |
| `offset`: Sinus mal Länge | 1024 · Länge | `i32` | Länge unter 2.048 Felder |
| `walkable_line`: Delta mal Schritt | 486.014.976 (23 % von `i32`) | `i32` | rund 538 Felder Kantenlänge |
| Quadrat in `i32` | nur bis 46.340 Einheiten (45 Felder) | – | heute nur für Körperabstände bis 320 genutzt |

**Regel:** Produkt zweier Längen immer in `i64`. Länge mal Faktor bis 1024 darf `i32` bleiben, solange die Länge unter 2.048 Feldern liegt.

Eine Probe mit 256er-Karte (3 Partien) und 408.576 Befehle mit Extremwerten ergaben keinen Überlauf [T]. Das ist kein Beweis für lange Partien.

**Reihenfolge eines Takts** (`Sim::tick`):

1. Ist die Partie entschieden, geschieht nichts.
2. Fällige Befehle ausführen, geordnet nach (Zieltakt, Spieler, Nummer). *Neu.*
3. Ist die Partie dadurch entschieden (Aufgabe), endet der Aufruf hier, **ohne** den Takt zu erhöhen. *Neu, siehe Fallstricke.*
4. `tick += 1`, Computergegner, Wirtschaft, Ausbildung, Auffüllen, Kampf, Verfall, Verluste. *Unverändert.*

**Zieltakt `T`** heißt: Der Befehl wirkt, wenn `T` Schritte gerechnet sind, vor Schritt `T + 1`. Genau so wirkt heute ein Befehl zwischen zwei Takten.

## 3. Varianten

### 3.1 Datenweg

| Variante (800 Soldaten, 41.348 Byte) | Kopieren und Senden, Median [T] | Urteil |
| --- | --- | --- |
| Transferable, heute | 0,020 ms | **bleibt** |
| Klonen | 0,035 ms | langsamer |
| Pufferpool | 0,005 ms | spart 0,015 ms, braucht aber eine Rückgabe; die Anzeige hält Verweise auf den Puffer |
| SharedArrayBuffer | 0,005 ms | braucht COOP und COEP, die GitHub Pages nicht setzen lässt [G] |
| Nur Änderungen senden | Vergleich allein 0,05 bis 0,07 ms | teurer als alles andere |

### 3.2 Prüfsumme

Zeiten für den ganzen Zustand, normale Partie (28 Soldaten) / 800 Soldaten [T]:

| Variante | Chrome, µs | Bewertung |
| --- | --- | --- |
| FNV-1a über `derive(Hash)`, heute | 8 / 34 | Rust sagt die Bytes von `Hash` weder über Plattformen noch über Compilerversionen zu [G]. Für gespeicherte Summen ungeeignet |
| Feste Bytes schreiben, dann XXH64 | 7 / 26 | **gewählt**; gegen fremde Referenzwerte prüfbar |
| XXH64-Runde je Wort über `derive(Hash)` | 3 / 15 | schnell und ohne gefundene Kollision, aber ohne Referenzwerte und mit derselben `Hash`-Lücke |
| Fx, rotmul | 2 bis 3 / 10 bis 13 | je 1 Kollision unter 48.000 Einzelbit-Änderungen, sonst wie oben |
| Wyhash-artig | 14 / 66 | 128-Bit-Produkt ist in wasm ein Bibliotheksaufruf [G] |

Die Aufteilung in 7 Teilsysteme kostet nichts Messbares (34 gegen 34 µs, 15 gegen 15 µs).

### 3.3 Spielstand

| Variante | Vorteil | Nachteil |
| --- | --- | --- |
| **Vollstand** | lädt in rund 3 ms, davon rund 2 ms für die Karte [T] | rund 10 bis 50 KB |
| Startwert und Befehlsliste | 3 bis 8 KB gemessen, bei sehr eifrigem Spiel rund 50 KB [R] | muss nachrechnen: 1,6 bis 2,4 s für 45 min [T], mit dauernd 800 Soldaten hochgerechnet rund 268 s; nach jeder Regeländerung wertlos |

Beides wird gebraucht: der Vollstand zum Laden, die Liste für Wiederholung und Fehlersuche. Der Spielstand enthält deshalb beide.

### 3.4 Winkel

| Variante | Größter Fehler Sinus / `heading` [T] | Folge |
| --- | --- | --- |
| **Heutige Näherung** | 5,28 von 1024 (0,52 %) / 2,65 Einheiten (0,93 Grad) | keine |
| Dieselbe Formel, richtig gerundet | 2,13 | 153 von 200 Karten ändern sich, 1 vorhandener Test fällt |
| Tabellen | 0,50 / 0,51 Einheiten | 165 von 200 Karten ändern sich, 1 vorhandener Test fällt |

Alle drei rechnen nur mit Ganzzahlen und sind gleich deterministisch.

### 3.5 Zufall

SplitMix64 mit Modulo bleibt. Die Mischung entspricht dem Original von Vigna [G], nur der Startzustand ist verknüpft (`seed XOR 0x9e3779b97f4a7c15`), was unschädlich ist. Die Modulo-Verzerrung liegt bei den genutzten Spannen (höchstens 2.049) unter 2,4e-7 relativ [R]. Ein Wechsel zu xoshiro oder zum Verfahren von Lemire änderte jede Partie ohne spürbaren Nutzen.

## 4. Gewählter Ansatz

### 4.1 Was bleibt

Zahlenformat, `sin`, `cos`, `heading`, Zufallsgenerator, Taktgeber (`clock.ts`), Tempostufen (`SPEED_FACTORS`: Langsam 0,5, Normal 1, Schnell 2), Aufbau des Schnappschusses, `PROTOCOL_VERSION` 1. Karten, Regeln und Balance ändern sich nicht.

### 4.2 Ein Schreiber für drei Zwecke

Jedes Zustandsfeld wird genau einmal in einer Feldliste genannt. Daraus entstehen Schreiben, Lesen und die Eingabe der Prüfsumme. Vergisst jemand ein Feld, übersetzt das Programm nicht: Das Muster beim Schreiben und der Aufbau beim Lesen verlangen alle Felder (mit einem Probe-Makro bestätigt [T]).

Geschrieben werden **ganze 32-Bit-Wörter** (`Vec<i32>`), auch für Wahrheitswerte und Aufzählungen. Damit passt der Spielstand in den bestehenden Weg `Int32Array`. Preis: 48 statt 42 Byte je Soldat. Selbst gemessen in dieser Form, nativ, normale Partie / 800 Soldaten [T]:

| | Heute | Wörter und XXH64 |
| --- | --- | --- |
| Prüfsumme | 10,1 / 37,3 µs | 5,0 / 26,5 µs |
| Größe ohne Meldungen | – | 10.468 / rund 49.800 Byte |

Der Messversuch schrieb die Bytes direkt. Die Gegenprüfung mit `Vec<i32>`, Umwandlung in Bytes und XXH64 ergab bei 791 Soldaten (54.960 Byte) nativ 41,0 gegen 18,0 µs und als wasm in Node 29,8 gegen 13,8 µs, jeweils heute gegen neu [N]. Die Aufteilung auf Abschnitte und die Befehlsliste fehlen auch darin.

**Nachgemessen nach der Umsetzung** [T, 25.12.2026], fertiger Code mit allen Abschnitten und Befehlsliste. Die Partien der beiden Spalten nativ und wasm sind bei "Gedränge" nicht dieselben:

| | nativ, normal (7.920 Byte) | nativ, 741 Soldaten (45.092 Byte) | wasm in Node, normal | wasm in Node, 802 Soldaten (50.288 Byte) |
| --- | --- | --- | --- | --- |
| `checksums` | 5,0 µs | 19,0 µs | 3,7 µs | 21,2 µs |
| `save` | 6,2 µs | 23,6 µs | 4,8 µs | 24,2 µs |
| `load`, fast nur Karte | 1,8 ms | 1,8 ms | 2,2 ms | 2,2 ms |

Im selben Lauf brauchte die alte FNV-Summe 4,5 µs, die neue 3,1 µs (Startwert 42, schwer, Takt 6.000, wasm in Node). `sim.wasm` wuchs von 131.375 auf 153.181 Byte gzip. Wiederholen: `cargo test --release --test save -- --ignored --nocapture times`.

**Unveränderte Spiellogik** [T]: 30 Partien (6 Startwerte; leicht, mittel, schwer, ohne Computergegner, untätiger Spieler) mit bis zu 14.000 Takten, zusammen rund 323.600 Takte, dazu wilde Befehle. Alle Zustandsfelder, Meldungen, die Wegkarte und Schnappschüsse stimmen in jedem Takt mit dem Stand vor der Umsetzung überein, ebenso 2.000 Karten.

### 4.3 Befehle

- **Einzelspieler:** `Sim::command` bleibt der direkte Weg. Der Befehl wirkt sofort, auch in der Pause, und die Antwort kommt sofort. Gleichwertig zu "am Anfang des nächsten Takts", solange nur ein Mensch befiehlt.
- **Mit Zieltakt:** `Sim::schedule` legt Befehle in eine `BTreeMap` mit dem Schlüssel (Takt, Spieler, Nummer). Die Ankunft spielt keine Rolle. Vorbilder: Age of Empires, 0 A.D., OpenTTD [G].
- **Computergegner:** Er denkt weiter innerhalb des Takts. Seine Befehle kommen nicht in die Liste, sonst wirkten sie beim Nachrechnen doppelt.
- **Aufzeichnung:** Jeder angenommene Befehl von außen kommt in der Reihenfolge der Ausführung in die Liste. Abgelehnte ändern nichts am Zustand; das Nachrechnen nur der angenommenen ergab in zwei Partien 90 von 90 gleiche Summen [T]. In der Gegenprüfung änderte keiner von 5.276 abgelehnten Befehlen ein Zustandsfeld [N].

### 4.4 Abweichungen finden

Je Teilsystem eine Summe. Der Vergleich zweier Summenlisten nennt den ersten Takt mit einem Unterschied und die betroffenen Teilsysteme. Für die genaue Stelle vergleicht eine zweite Funktion zwei Spielstände Eintrag für Eintrag.

## 5. Gültigkeitsgrenzen

- **Gleiche Regeln vorausgesetzt.** Summen und Befehlslisten gelten nur für denselben Regelstand. Deshalb trägt jeder Spielstand einen Fingerabdruck des Rust-Quelltexts.
- **Firefox und WebKit sind nicht gemessen.** Gemessen wurden nativ, Node und Chrome [T]. Dafür spricht: `sim.wasm` enthält keinen Gleitkomma-, SIMD- oder Threadbefehl und keine Importe [T]; Ganzzahlbefehle haben in WebAssembly genau ein Ergebnis [G]. Den Beleg liefert erst der Browser-Test.
- **Speichermangel** (`memory.grow` scheitert) führt zum Abbruch, nicht zu falschen Werten [U].
- **Prüfsummen** schützen vor Zufallsfehlern, nicht vor Absicht. Eine gefälschte Datei kann die Partie abbrechen, aber nicht aus der WebAssembly-Umgebung ausbrechen. In der Gegenprüfung mit 18.590 gefälschten Ständen (ein Wort geändert, Summen richtig) stürzte kein Laden ab; 9.281 wurden angenommen, davon brachen 520 binnen 150 Takten durch Überlauf ab [N]. Der Worker meldet das als `failed`.
- **Ladezeit** gilt für 96 x 96 Felder. Mit 256 x 256 wachsen Karte und Wegefelder.

## 6. Fallstricke

- **Aufgabe und Takt.** Eine direkte Aufgabe setzt den Sieger bei Takt `T`, danach steht der Zähler. Wird sie aus der Warteschlange ausgeführt, muss `tick()` vor `tick += 1` erneut auf den Sieger prüfen. Sonst weicht die Wiederholung um einen Takt ab [R].
- **`overflow-checks = true`** in `Cargo.toml` nie entfernen: Ohne die Zeile rechnet Release still weiter [T]. `as` schneidet immer still ab; an neuen Grenzen `try_from` nehmen. Aus demselben Grund `assert!` statt `debug_assert!`, damit sich beide Bauarten gleich verhalten.
- **`usize`** im Zustand als `u32` schreiben, nie in fester Maschinenbreite.
- **Listenreihenfolge ist Zustand.** `buildings` und `squads` bleiben nach `id` sortiert (Binärsuche), `soldiers` nach Trupp. Mehrere Auswahlen nehmen bei Gleichstand den ersten Eintrag. Nie beim Speichern umsortieren.
- **Kein Zwischenspeicher:** `Worker.route` und `step` (auf einer älteren Wegkarte berechnet), `Soldier.slot`, `blocked`, `cooldown`, `Squad.anchor`, `waited`, `chase_tile`, der ganze Computergegner, Zufallszustand und `next_id` gehören in den Stand.
- **Zwischenspeicher:** `walk`, `fields`, `output` nicht speichern. `walk` entsteht über `ways_changed()`. Mit Leeren nach jedem Takt blieben 30 von 30 Summen gleich [T]. Mit genau den Feldern aus 7.4 gespeichert und geladen: 360 Ladevorgänge in 28 Läufen (14 Karten, mit und ohne Computergegner, zufällige Befehle nach dem Laden weiter gegeben), keine Abweichung; `walk` glich in jedem Takt der neu berechneten Karte [N].
- **Meldungen (`events`)** stehen weder im Stand noch in der Summe. Der Worker schickt sie vor dem Speichern mit einem Schnappschuss an die Anzeige.
- **Wartende Befehle** nicht in die Prüfsumme nehmen. Sie treffen bei jedem Rechner zu anderer Zeit ein, die Summen schlügen falsch an [R]. In den Stand gehören sie.
- **Zu späte Befehle** darf nicht jeder Rechner für sich verwerfen. Wer als einziger verwirft, weicht ab. `schedule` meldet das deshalb als Fehler; harmlos ist nur die Wiederholung desselben Eintrags [R]. Grenze: Bekannt sind nur **wartende** Einträge. Nach der Ausführung ist die Nummer vergessen, eine Wiederholung ergibt dann 2 (zu spät) statt 1. Task_23 muss deshalb je Spieler die höchste angenommene Nummer führen, bevor es 2 als Abweichung wertet.
- **Wiederholung nach dem Sieg:** `tick()` erhöht den Zähler dann nicht mehr. Jede Schleife "rechnen bis Takt" muss auch beim Sieg enden, sonst läuft `replay` endlos.
- **Fingerabdruck:** Die Dateien stehen in fester Folge in `rules.rs`; `numbers.rs` meldet eine fehlende. Wagenrücklauf wird übersprungen, damit Windows und Linux gleich rechnen.
- **Lint-Lücke:** `float_arithmetic` meldet nur Rechenzeichen. `(a as f64).sqrt()` bleibt unbemerkt. Mit `f32` und `f64` in `disallowed-types` wird es gemeldet; `2.5_f64.sqrt()` rutscht weiter durch [T]. `f32` und `f64` sind seit der Umsetzung gesperrt.
- **`corner_distances`** (`map.rs`) liefert ohne Quelle `i32::MAX`. Eine Karte ganz ohne Wasser oder ohne Land liefe danach über. Heute nicht erreichbar, wichtig für Task_07.
- **Neuer Zufallsverbraucher** (Wetter, Ereignisse): eigener Strom je Teilsystem, Startzustand `mix(mix(seed) + Kennzahl)`. Schmuck und Anzeige ziehen nie aus Spielströmen. Heute zieht nur `combat.rs`, ein Strom genügt.
- **Absturz im wasm:** JavaScript sieht nur `unreachable`, die Instanz ist danach unbrauchbar [T]. Jede neue Partie startet einen eigenen Worker (`app.ts`), daher ist hier nichts zu tun.

## 7. Umsetzung

### 7.1 Rust

```rust
// store.rs – Schreiben und Lesen in 32-Bit-Wörtern
pub(crate) trait Stored: Sized {
    fn write(&self, out: &mut Vec<i32>);
    fn read(input: &mut Reader) -> Result<Self, Damaged>;
}
stored!(Soldier { id, squad, owner, kind, pos, heading, hp, activity, slot, cooldown, blocked });

// checksum.rs
pub fn xxh64(bytes: &[u8], seed: u64) -> u64;
pub fn fold(sum: u64) -> u32; // (sum ^ (sum >> 32)) as u32

// save.rs
impl Sim {
    pub fn save(&self) -> Vec<i32>;
    pub fn load(words: &[i32]) -> Result<Sim, SaveProblem>;
    pub fn checksums(&self) -> Checksums;   // Takt, Karte, 7 Teilsysteme
    pub fn checksum(&self) -> u32;          // bleibt: gefaltete XXH64 über die 7 Teilsummen
}
pub fn differences(a: &Sim, b: &Sim) -> Vec<Difference>; // je Teilsystem der erste ungleiche Eintrag, beide Fassungen als Text

// orders.rs
// Nicht `Order` nennen: So heißt schon die Aufzählung der Truppbefehle in data.rs.
pub struct TimedCommand { pub tick: i32, pub player: i32, pub kind: i32, pub operands: [i32; 4] }
impl Sim {
    pub fn without_opponent(seed: u32) -> Sim; // zwei Menschen, für Tests und Task_23
    pub fn schedule(&mut self, command: TimedCommand, number: i32) -> Receipt;
    pub fn log(&self) -> &[TimedCommand];
    pub fn replay(seed: u32, difficulty: Option<Difficulty>, log: &[TimedCommand], until: i32) -> Sim; // None: ohne Computergegner
}
```

- `Sim` bekommt `seed`, `difficulty` (Option, Stand beim **Start**; aus `opponent` nicht ableitbar, sobald Task_24 die KI mitten in der Partie übernehmen lässt), `map_sum`, `pending` und `log`. `command` führt aus und zeichnet auf; der Computergegner ruft stattdessen das innere `execute` (eine Zeile in `opponent.rs`).
- `replay` geht die Liste durch: rechnen, bis der Takt des Befehls erreicht ist, dann `command`; am Ende bis `until` oder bis zum Sieg weiterrechnen. Das stimmt auch für Befehle, die in der Pause nach dem letzten Takt kamen.
- `Receipt`: 0 angenommen, 1 wartet schon, 2 zu spät, 3 gleicher Schlüssel mit anderem Inhalt, 4 mehr als 3.000 Takte voraus [F, nur gegen unbegrenzten Speicher], 5 unbekannter Spieler oder negative Nummer, 6 Partie ist entschieden. Ohne 6 warteten Befehle auf einen Takt, der nie kommt, und blieben im Spielstand. Was beim Sieg schon wartete, bleibt darin stehen; es wird nie ausgeführt und zählt in keiner Prüfsumme.
- `SaveProblem`: 1 kein Spielstand, 2 andere Formatversion, 3 andere Regeln, 4 andere Karte, 5 beschädigt. 0 heißt geladen.
- `Rng::range` prüft `low <= high` mit `assert!`. Der Kommentar an `sin` nennt künftig 0,52 %.
- `derive(Hash)` und die FNV-Fassung entfallen. `Debug` bleibt, `differences` nutzt es.
- `crates/sim/src/rules.rs` bildet den Fingerabdruck (FNV-1a) beim Übersetzen über `src/*.rs`. Der Quelltext selbst landet nicht in der wasm-Datei. Das geplante `build.rs` entfiel: Sein Pfad überschritt im tiefen Projektordner die 260 Zeichen von Windows, der Linker brach ab (LNK1104) [T].
- `Rng::next` heißt jetzt `draw`, weil Clippy `next` an einem öffentlichen Typ ablehnt.

### 7.2 wasm-Exporte (zusätzlich)

| Export | Bedeutung |
| --- | --- |
| `sim_save() -> ptr`, `sim_save_len() -> u32` | Spielstand als Wörter |
| `sim_load_buffer(len: u32) -> ptr` | Platz für `len` Wörter, JavaScript füllt ihn. **0 bei mehr als 4.194.304 Wörtern (16 MiB): dann nichts schreiben**, sonst überschreibt JavaScript fremden Speicher; als `SaveProblem` 1 behandeln |
| `sim_load() -> i32` | liest den Puffer, Ergebnis `SaveProblem`. Bei einem Fehler bleibt die laufende Partie unverändert. Bei Erfolg wie `sim_new` auch die Puffer für Karte und Festwerte neu füllen, sonst liefert `sim_map` die alte Karte |
| `sim_checksums() -> ptr`, `sim_checksums_len() -> u32` | 9 Wörter: Takt, Karte, Kern, Spieler, Gebäude, Arbeiter, Trupps, Geschosse, Computergegner |
| `sim_schedule(tick, player, number, kind, a, b, c, d) -> i32` | Ergebnis `Receipt` |

Bestehende Exporte bleiben. Nach `sim_load_buffer` und `sim_save` die Speicheransicht neu anlegen, weil der Speicher wachsen kann.

### 7.3 TypeScript und Nachrichten

- An den Worker: `{ type: "save", request }` und `{ type: "load", data, tempo? }`.
- Vom Worker: `{ type: "saved", request, data }` (Transferable), `{ type: "notSaved", request }` ohne begonnene Partie und `{ type: "refused", problem }`. Nach erfolgreichem Laden kommen wie beim Start `started` und ein Schnappschuss.
- `src/sim/divergence.ts`: `firstDivergence(own, other)` bekommt zwei Listen aus `sim_checksums` und liefert `{ tick, parts }` des ersten gemeinsamen Takts mit einem Unterschied, sonst `null`. `parts` sind feste englische Kennungen: `map`, `core`, `players`, `buildings`, `workers`, `squads`, `projectiles`, `opponent`. Sichtbare Texte dazu macht Task_23.
- **Bestehende Tests erzwingen die Form:** `sim-host.test.ts` baut ein vollständiges `Engine`, `fakes.ts` ein vollständiges `SimClient`. Beide Schnittstellen dürfen deshalb keine neuen Pflichtteile bekommen. Neu sind `StateAccess` (`save`, `load`, `checksums`, `schedule`), das `SimHost` als dritten, freiwilligen Parameter nimmt, und `SavingSimClient extends SimClient` mit `save()` und `load()`.
- Nach `failed` lehnt der Client offene und spätere `start`, `save` und `load` ab, ohne den Worker zu fragen. `command` und `canPlace` bleiben offen wie vor dem Task: `onFailure` beendet die Partie, eine Ablehnung ergäbe in `match.ts` nur unbehandelte Fehler.
- Der Worker verschickt noch keine Prüfsummen; das beginnt mit Task_23.

### 7.4 Format des Spielstands, Version 1

Alles 32-Bit-Wörter, im Speicher Little Endian. Wort 0 ist die Kennung `1313166657` (Bytes "AUEN"), Wort 1 die Formatversion. Danach die Abschnitte in fester Folge, jeder als `[Länge in Wörtern, Summe, Inhalt]`. Die Summe ist die gefaltete XXH64 (Startwert 0) über die Bytes des Inhalts. Nach dem letzten Abschnitt darf nichts folgen.

Bausteine: Option = 0 oder 1 und Wert. Liste = Anzahl und Einträge. Aufzählung = Kennzahl. Wahrheitswert = 0 oder 1. Punkt = x, y. `u64` = unteres, oberes Wort. Ziel (`Foe`, `Mark`) = Art 0 oder 1 und `id`.

| Abschnitt | Felder in dieser Folge | Wörter | In der Prüfsumme |
| --- | --- | --- | --- |
| setup | Regel-Fingerabdruck, Startwert, Schwierigkeit? (0 = ohne Computergegner begonnen), Summe der Karte | 4 bis 5 | nein, Karte eigens |
| core | `tick`, `winner?`, Zufallszustand (`u64`), `next_id` | 5 bis 6 | ja |
| players | 2 x: `goods`[5], `residents`, `mood`, `mood_flags`, `fallen`, `coins_earned`, `harm_done`, `received`[5], `spent`[5], `meal_fund`, `coin_fund`, `next_arrival`, `next_leaving`, `last_fish?`, `last_vegetables?`, `last_loss?`, `last_alert?`, `last_home_alert?`, `is_hungry` | je 31 bis 36 | ja |
| buildings | Liste: `id`, `kind`, `owner`, `x`, `y`, `rotation`, `hp`, `built`, `priority`, `queue` (Liste), `training_ticks`, `stall`, `cooldown` | je 13 + Aufträge | ja |
| workers | Liste: `id`, `owner`, `building`, `pos`, `heading`, `task` (0 geht, 1 arbeitet und Restzeit, 2 trägt), `load`, `good`, `leaving`, `waits`, `trips`, `route` (Liste), `step` | je 14 bis 15 + Weg | ja |
| squads | Liste: `id`, `owner`, `kind`, `order`, `formation`, `morale`, `anchor`, `facing`, `target`, `goal?`, `foe?`, `refill?` (`ticks`, `waits_for`), `post`, `pursuit`, `no_fight_before`, `ordered`, `last_fight`, `shot_by?`, `chase_tile`, `waited`, `is_engaged` | je 24 bis 31 | ja |
| | danach Liste der Soldaten: `id`, `squad`, `owner`, `kind`, `pos`, `heading`, `hp`, `activity`, `slot`, `cooldown`, `blocked` | je 12 | ja |
| projectiles | Liste: `id`, `owner`, `from`, `to`, `flown`, `duration`, `damage`, `mark`, `squad` | je 12 | ja |
| opponent | Option: `player`, `difficulty`, `waves`, `feud?`, `next_feud`, `campaign` (Liste), `rally?` (Punkt, Takt), `trained` | 1 oder 9 bis 13 + Trupps | ja |
| orders | Liste der wartenden Befehle: `tick`, `player`, `number`, `kind`, a, b, c, d | je 8 | nein |
| | danach Liste der ausgeführten: `tick`, `player`, `kind`, a, b, c, d | je 7 | nein |

**Karte:** nicht gespeichert, sondern aus dem Startwert erzeugt und über ihre Summe geprüft (`terrain`, `heights`, `castles`). Die Summe entsteht einmal beim Start und erscheint in jeder Prüfsummenliste.

**Laden prüft in dieser Reihenfolge:** Kennung, Formatversion, Längen und Summen, Regeln, Karte, Kennzahlen, Verweise. Zu den Verweisen gehören: Besitzer 0 oder 1; Ware unter 5; Orte, Grundrisse und Feldnummern auf der Karte; `step` höchstens Länge des Wegs; `id` unter `next_id`, aufsteigend bei Gebäuden, Arbeitern, Trupps und Geschossen; Soldaten nach Trupp sortiert, ihr Trupp vorhanden; `tick` nicht negativ.

**Gültige Stände, die die Prüfung nicht ablehnen darf** (alle in echten Läufen beobachtet [N], außer dem letzten Punkt):

- `last_fight` ist bei neuen Trupps -80.
- Soldaten sind innerhalb der Liste nicht nach `id` geordnet (nach Auffüllen und Vereinigen).
- `foe`, `goal`, `shot_by`, `mark` und `Projectile.squad` zeigen auf schon Gefallenes oder Zerstörtes.
- `step` ist gleich der Länge des Wegs.
- Ein gehender Arbeiter mit letzter Last kann auf ein abgerissenes Gebäude zeigen [P].

Listenlängen vor dem Anlegen gegen die restlichen Wörter prüfen.

**Andere Regeln = ablehnen** [F]. Das ist die einfache, sichere Fassung. Jede Änderung am Rust-Quelltext macht damit alte Spielstände unbrauchbar, auch eine reine Kommentaränderung. Ob das Spielern zumutbar ist, entscheidet Task_17; technisch ließe sich ein Vollstand bei gleicher Formatversion und Karte weiterspielen, eine Wiederholung nicht.

### 7.5 Dateien

| Datei | Änderung |
| --- | --- |
| `crates/sim/src/store.rs`, `save.rs`, `orders.rs`, `rules.rs` | neu |
| `crates/sim/src/checksum.rs` | XXH64 statt FNV |
| `sim.rs`, `reinforce.rs`, `opponent.rs`, `rng.rs`, `math.rs`, `data.rs` | Feldlisten, `execute`, Befehle im Takt, Kommentar, `derive(Hash)` weg |
| `lib.rs`, `ffi.rs`, `Cargo.toml` | Module, Exporte, neue Testdateien. `checksum` und `rng` werden für Tests öffentlich |
| `clippy.toml` | `f32` und `f64` sperren |
| `playwright.config.ts` | `determinism.spec.ts` auch in `firefox` und `webkit`, nicht in `mobile` |
| `src/sim/protocol.ts`, `engine.ts`, `host.ts`, `worker.ts`, `client.ts` | nach 7.2 und 7.3 |
| `src/sim/divergence.ts` | neu |
| `.github/workflows/check-and-publish.yml` | Firefox und WebKit installieren, `npx playwright test determinism --project=firefox --project=webkit` mit `E2E_DIST: dist`. Die Zeile für Chromium bleibt wörtlich, ein Test verlangt sie |
| `docs/architecture.md`, `testing.md`, `code-style.md` | im selben Schritt nachziehen |

### 7.6 Tests

Bestehende Tests bleiben unverändert und müssen grün bleiben.

| Datei | Beweist |
| --- | --- |
| `tests/sim/numbers.rs` | Referenzwerte für XXH64 und SplitMix64; Sinus und `heading` in ihren Fehlergrenzen; Abstände bei 256 Feldern; Überlauf bricht ab |
| `tests/sim/orders.rs` | jede Umordnung und Verdopplung derselben Befehle vor ihrem Zieltakt ergibt dieselbe Summe; eine Wiederholung nach der Ausführung ändert nichts; zu später Befehl wird gemeldet und ändert nichts; Zieltakt wirkt wie direkter Befehl; Aufgabe über die Warteschlange endet im selben Takt |
| `tests/sim/save.rs` | Laden und erneut Speichern ergibt dieselben Wörter; Speichern und Laden mitten im Lauf ändert keine spätere Summe, auch bei Bau, Ausbildung, Auffüllen, Pfeilen, angekündigter Fehde, wartenden Befehlen und nach dem Sieg; jeder Fehler aus `SaveProblem` wird erkannt; gekürzte und in einem Wort veränderte Dateien führen nie zum Absturz |
| `tests/sim/replay.rs` | 10.000 Takte aus Startwert und Befehlsliste ergeben an jedem Prüfpunkt dieselben Teilsummen, auch nach Laden, ohne Computergegner und mit `until` hinter dem Sieg (muss enden) |
| `tests/sim/divergence.rs` | ein geändertes Feld je Teilsystem verändert genau diese Teilsumme; `differences` nennt den Eintrag |
| `tests/unit/sim-divergence.test.ts` | Meldung nennt ersten Takt und Teilsysteme, auch bei verschieden langen Listen |
| `tests/unit/sim-save.test.ts` | Nachrichten für Speichern, Laden und Ablehnen in Worker und Client; Laden mit Fehler lässt die Partie weiterlaufen |
| `tests/unit/sim-native.test.ts` | sim.wasm in Node ergibt dieselbe Summe wie der vorhandene Lauf `print_checksum` (Startwert 42, schwer, 6.000 Takte); dafür `cargo` im Test starten und die Zeitgrenze anheben. **Eingebaute Abweichung am Stück:** zwei Instanzen, eine bekommt in Takt N einen Befehl mehr; `firstDivergence` nennt über `sim_checksums` den ersten verglichenen Takt danach und das Teilsystem |
| `tests/unit/build-lint.test.ts` | Clippy lehnt in einem Wegwerf-Crate mit den echten Regeln Gleitkomma und `HashMap` ab; `overflow-checks = true` steht im Release-Profil |
| `tests/unit/sim-exports.test.ts` | die Exporte aus 7.2 an der gebauten wasm-Datei: Laden in eine frische Instanz samt Karte, Ablehnen lässt die Partie unverändert, Obergrenze des Puffers, Zieltakt, keine Importe |
| `tests/e2e/determinism.spec.ts` | die ausgelieferte `sim.wasm` spielt 10.000 Takte mit Befehlen in Chromium, Firefox und WebKit; alle Teilsummen und der Spielstand gleichen dem nativen Lauf; der auf halbem Weg gespeicherte Stand läuft in einer frischen Instanz desselben Browsers gleich weiter (10.1, Punkt 7); keine Importe |
| `tests/sim/recording.rs`, `tests/support/native-match.ts` | kein eigener Beweis: rechnen den nativen Vergleichslauf für Node und Browser frisch |
| `tests/unit/build-browsers.test.ts` | der Workflow installiert und nutzt alle drei Browser; außerhalb von Chromium läuft nur der Determinismus-Test |
| `tests/sim/save_checks.rs` | jede Prüfung beim Laden schlägt für sich allein an; die Kartensumme umfasst Boden, Höhen und Burgen |
| `tests/sim/orders_after_end.rs` | nach dem Ende wartet kein neuer Befehl mehr; Spielstand und Wiederholung sind wortgleich |
| `tests/unit/sim-failure.test.ts` | nach einem Ausfall des Workers wird jedes `start`, `save` und `load` abgelehnt; Speichern ohne Partie wird abgelehnt und stört nichts |

Der Browser-Test lädt die wasm-Datei aus `dist/assets/` auf eine leere Seite. Er braucht keine GPU. In `playwright.config.ts` bekamen `firefox` und `webkit` die Adresse des Baus, `mobile` lässt den Test aus (dieselbe Engine wie Chromium). Er muss prüfen, dass wirklich gebaut und gekämpft wurde, sonst vergleicht er nur leere Partien.

**Reihenfolge:** Referenzwerte und Schreiber, Prüfsummen, Speichern, Befehle und Wiederholung, Exporte und Worker, Browser-Test, Lint und Workflow.

## 8. Testorakel

Kein Wert stammt aus der zu prüfenden Implementierung, außer wo es dabeisteht.

| Orakel | Werte | Herkunft |
| --- | --- | --- |
| XXH64, Startwert 0 | `""` = ef46db3751d8e999, `"a"` = d24ec4f1a98c6e5b, `"asdf"` = 415872f599cea71e, `"Call me Ishmael. Some years ago--never mind how long precisely-"` = 02a2e85470d6fd96 (63 Byte, nutzt auch die vier Spuren) | Tests von cespare/xxhash [G], nachgerechnet [T, N] |
| XXH64, weitere | `"as"` = 1c330fb2d66be179, `"asd"` = 631c37ce72a97393, `""` mit Startwert 123 = e0db84de91f3e198 | dieselbe Quelle [G], nachgerechnet [N] |
| SplitMix64, Startwert 1234567 | 6457827717110365317, 3203168211198807973, 9817491932198370423, 4593380528125082431, 16408922859458223821 | Rosetta Code [G], mit `mix` nachgerechnet [T] |
| Projekt-`Rng` | `Rng::new(1234567 XOR 0x9e3779b97f4a7c15)`: 1503580183, 745795716, 2285812965 | obere 32 Bit der ersten drei Werte darüber [R] |
| Sinus, genau | 0, 1024, 0, −1024 bei 0, 256, 512, 768; `sin(−a) = −sin(a)`; `sin(512 − a) = sin(a)` | Geometrie [R] |
| Sinus, Grenze | alle 1.024 Winkel höchstens 5,29 neben dem wahren Wert. Stützwerte, gerundet: 510 bei 85, 724 bei 128, 888 bei 171 (Bestand: 508, 720, 884, also mit Toleranz prüfen) | wahre Funktion [R], Grenze des Bestands [T] |
| `heading`, genau | (0,1) = 0, (1,1) = 128, (1,0) = 256, (1,−1) = 384, (0,−1) = 512, (−1,−1) = 640, (−1,0) = 768, (−1,1) = 896 | Geometrie [R] |
| `heading`, Grenze | höchstens 3 Einheiten daneben; wahr und gerundet: (1,2) = 76, (2,1) = 180, (1,3) = 52 | Geometrie [R], Grenze des Bestands [T] |
| Abstand | (0,0) bis (262144, 262144): Quadrat 2^37, Abstand 370.727; (3072, 4096) ergibt 5.120 | Pythagoras [R] |
| Erhaltung | speichern(laden(x)) = x; Lauf mit = Lauf ohne Speichern; Lauf mit geleerten Zwischenspeichern = Lauf ohne | folgt aus der Definition [R] |
| Befehle | Summe hängt nur von der Menge (Takt, Spieler, Nummer, Befehl) ab; Pause ändert nichts | Definition [R] |
| Abweichung | genau das geänderte Teilsystem, verglichen **vor** dem nächsten Takt, danach breitet sie sich aus | Definition [R] |
| Plattform | nativ = Node = Chromium = Firefox = WebKit | Ziel des Tasks |

Sinusgrenzen im Rust-Test ohne Gleitkomma prüfen: wahre Werte an Stützstellen als Ganzzahlen eintragen, weil `f64` künftig auch in den Tests des Crates gesperrt ist. Alle 1.024 Winkel vergleicht man, falls gewünscht, über eine eingecheckte Liste ganzer Zahlen.

**Keine festen Prüfsummen von Partien in Tests eintragen.** Sie ändern sich mit jeder Regel. Heutige FNV-Werte (Startwert 42, schwer, 6.000 Takte: 2879180807) gelten nach dem Wechsel nicht mehr.

## 9. Quellen

Alle [G], sofern nicht anders vermerkt. Vor einem wörtlichen Zitat am Original prüfen.

- **WebAssembly:** offene Stellen https://raw.githubusercontent.com/WebAssembly/design/main/Nondeterminism.md; deterministisches Profil https://webassembly.github.io/spec/core/appendix/profiles.html; Zahlen (teilweise gelesen) https://webassembly.github.io/spec/core/exec/numerics.html; 128-Bit-Produkte https://raw.githubusercontent.com/WebAssembly/wide-arithmetic/main/proposals/wide-arithmetic/Overview.md
- **Rust:** `Hash`, Abschnitt Portability https://doc.rust-lang.org/std/hash/trait.Hash.html; Profile und `overflow-checks` https://doc.rust-lang.org/cargo/reference/profiles.html; Überlauf und `as` https://doc.rust-lang.org/reference/expressions/operator-expr.html; Ziel wasm32 https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html
- **Prüfsummen:** XXH64 https://raw.githubusercontent.com/Cyan4973/xxHash/dev/doc/xxhash_spec.md; Testwerte https://raw.githubusercontent.com/cespare/xxhash/main/xxhash_test.go; FNV, RFC 9923 https://www.rfc-editor.org/rfc/rfc9923.txt
- **Zufall:** SplitMix64 https://prng.di.unimi.it/splitmix64.c; Übersicht https://prng.di.unimi.it/; Referenzwerte https://rosettacode.org/wiki/Pseudo-random_numbers/Splitmix64; Modulo-Verzerrung https://www.pcg-random.org/posts/bounded-rands.html; Lemire (nur Zusammenfassung) https://arxiv.org/abs/1805.10941
- **Winkel:** Näherung von Bhaskara https://en.wikipedia.org/wiki/Bh%C4%81skara_I%27s_sine_approximation_formula
- **Datenweg:** https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects; https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer; GitHub Pages und COOP/COEP https://github.com/orgs/community/discussions/13309
- **Gleichtakt und Fehlersuche:** Age of Empires https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond; 0 A.D. https://raw.githubusercontent.com/0ad/0ad/master/source/simulation2/system/TurnManager.cpp; OpenTTD https://raw.githubusercontent.com/OpenTTD/OpenTTD/master/docs/desync.md; Factorio https://factorio.com/blog/post/fff-188 und https://factorio.com/blog/post/fff-302
- **Messaufbau [T]:** Kopien des Projekts im Arbeitsordner der Sitzung (`task05/zahlen`, `daten`, `plan`), nicht dauerhaft. Gegenprüfung [N] in `task05/pruefung`, mit eigenem Speichercode; nativ und wasm in Node, kein Browser. Wasm der Demo mit Startwert 42, schwer, 6.000 Takte: 2879180807, wie nativ.

## 10. Abweichungen vom Plan und offene Punkte

### 10.1 Abweichungen vom Taskplan

1. **Schritt 4, Winkeltabellen:** entfallen. Die heutige Näherung ist schon ganzzahlig und deterministisch. Tabellen wären genauer, änderten aber 165 von 200 Karten und ließen einen vorhandenen Test scheitern. Stattdessen Fehlergrenzen als Test und richtiger Kommentar.
2. **Schritt 3, Zieltakt:** Der Einzelspieler nutzt die Warteschlange nicht. Befehle wirken dort sofort, damit Baustellen in der Pause erscheinen und `sim-host.test.ts` gültig bleibt. Die Warteschlange ist fertig und geprüft, genutzt wird sie ab Task_23.
3. **Schritt 5, Prüfsumme:** Zusätzlich wechselt das Verfahren von FNV über `derive(Hash)` zu XXH64 über die gespeicherten Wörter, und die Karte wird mitgeprüft.
4. **Schritte 2 und 6 sind großteils erledigt:** Taktgeber, Tempostufen und beide Clippy-Regeln bestehen seit der Demo. Es fehlt der Nachweis, dass die Regeln anschlagen; dazu kommen `f32` und `f64`.

5. **Test der eingebauten Abweichung:** Reine Listen in TypeScript belegen ihn nicht. Er läuft deshalb zusätzlich mit zwei echten Instanzen (7.6).
6. **Fingerabdruck** ohne `build.rs` (7.1).
7. **Browser-Test:** Verglichen wird direkt mit dem nativen Lauf (`tests/sim/recording.rs`, jedes Mal frisch gerechnet) statt mit Node; Node prüft `sim-native.test.ts` gegen denselben Lauf. Der Browser-Stand wird nicht eigens in Node geladen, weil er dem nativen Wort für Wort gleichen muss. Zusätzlich lädt der ausgelieferte Worker einen nativen Stand.

Schritte 3 bis 5 im Taskplan sind entsprechend angepasst.

### 10.2 Offen

- **Firefox und WebKit** (erledigt am 25.12.2026): Beide liefern dieselben Prüfsummen wie der native Lauf und Chromium. Installiert die Claude-App die Browser, startet Firefox aus dem Standardordner nicht (`spawn UNKNOWN`), weil Windows den umgeleiteten Ordner nicht sieht. Dann `PLAYWRIGHT_BROWSERS_PATH` auf einen Ordner außerhalb der Umleitung setzen.
- **GitHub Actions:** Das Akzeptanzkriterium "läuft automatisch" lässt sich erst nach einem Push belegen, und den gibt nur der Nutzer frei. Bis dahin ist nur der Workflow-Text prüfbar.
- **Andere Regeln beim Laden** ablehnen oder weiterspielen: Task_17 (7.4).

### 10.3 Hinweise für spätere Tasks

- **Task_06:** keine Änderung an Befehlen oder Antworten.
- **Task_07, Task_11:** 256 Felder passen ins Zahlenformat. 800 Soldaten im Gedränge brauchen schon jetzt rund 9,9 ms je Takt in Chrome [T], mehr als die dort geplanten 8 ms.
- **Task_17:** `save()` und `load()` stehen bereit, der Stand ist ein `Int32Array`. Es fehlen Bedienung, IndexedDB, Datei und verständliche Texte zu `SaveProblem`. Sollen fremde Dateien ladbar sein, zusätzlich Wertebereiche in `is_consistent` prüfen (Abschnitt 5).
- **Task_23:** `sim_schedule`, Teilsummen und `firstDivergence` nutzen. Offen sind dort: Ergebnis eines Befehls erst bei der Ausführung melden, erneut gesendete Befehle mit **demselben** Zieltakt schicken, Regelstand beider Seiten vor dem Start vergleichen. Eine Meldung mit Text und Ort eines Absturzes (Panic-Hook) hülfe dem Fehlerbericht.
- **Task_24:** Der Stand enthält wartende Befehle. 60 s Ausfall sind 600 Takte, je nach Partie rund 0,07 bis 6 s Rechenzeit [R].
