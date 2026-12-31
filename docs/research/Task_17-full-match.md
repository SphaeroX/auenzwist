# Task_17: Vollständige Partie – Bauplan

Stand: 30.12.2026, vor dem ersten Code. Alle Festlegungen sind **vom Agenten entschieden (Auftrag vom 2026-12-25)**, nicht vom Nutzer abgenommen. Weicht das Gebaute ab, steht das später in einem eigenen Abschnitt am Ende.

Kennzeichnung: **[P]** Projektcode gelesen. **[T]** gemessen, mit Wegwerfcode in Kopien des Projekts. **[F]** Festlegung. **[U]** ungeprüft.

Einheiten: 1 Takt = 0,1 s, 600 Takte = 1 Minute.

## 1. Entscheidungen in Kürze

1. **Marktrecht:** Wer 45 s allein am Markt steht, hält es. Es bleibt ohne Wache, bis das andere Haus dasselbe schafft.
2. **Sieg:** alle drei Rechte insgesamt zehn Minuten halten. Geht eines verloren, ruht die Frist, sie beginnt nicht neu.
3. **Computer:** Auf jeder Stufe greift er ein, wenn der Gegner alle drei hält. Auf "mittel" und "schwer" strebt er selbst nach Rechten, auf "leicht" nicht.
4. **Speichern:** eigene Stände derselben Fassung laden direkt. Stände anderer Fassungen und alle Dateien rechnet das Spiel nach und nimmt sie nur an, wenn dabei genau derselbe Zustand herauskommt.
5. **Musik:** im Browser berechnete Einzeltöne, nach Noten gespielt, gerechnet in einem Worker. Derselbe Worker übernimmt die Kampfgeräusche und beseitigt damit einen belegten Ruckler.
6. **Grafik:** Wahl "Selbsttätig", "Einfach", "Mittel", "Hoch", gültig ab der nächsten Partie.

**Nicht gebaut:** Marktkreuz als Gebäude, Kauf von Rechten, neue Befehle, eigene Namen für Spielstände, Auslieferung alter Fassungen, Musik auf der Startseite, Umschalten der Grafik in der laufenden Partie, Standbild der Eroberung, neue Laufzeit-Abhängigkeiten.

## 2. Marktrechte

### 2.1 Regel [F]

| Größe | Wert |
|---|---|
| Gilt in | Partien mit Häusern auf Ländern mit drei Märkten |
| Beginn | der Fehdebrief ist da **und** es ist kein Friede (`letter().is_some() && !is_truce()`) |
| Anwesend ist ein Haus | mit einem Trupp ab 4 Mann, der nicht flieht und dessen Mitte (`anchor`) weniger als 5 Felder vom Markt entfernt ist. `Point::within` schließt die Grenze ein [P], also `within(markt, 5 * UNIT - 1)` |
| Einnehmen | 450 Takte allein anwesend |
| Frist | 6000 Takte mit allen drei Rechten, je Haus gezählt |

Ohne die Bedingung zum Brief könnten Rechte schon vor dem Frieden fallen, denn `is_truce()` ist vor der Ankunft des Briefs falsch [P].

**Ablauf am Ende jedes Takts,** nach `remove_lost` und nur ohne `winner`:

1. **Zählen:** Hält ein Haus zu Beginn dieses Schritts alle drei Rechte, steigt sein `held` um 1. Bei 6000 gewinnt es, der Rest entfällt.
2. **Einnehmen,** je Markt:
   - Beide Häuser anwesend: Der Fortschritt ruht.
   - Genau ein Haus anwesend, und es hält das Recht nicht: Fortschritt +1. War vorher das andere Haus dabei, beginnt es bei 1. Bei 450 wechselt das Recht, der Fortschritt ist gelöscht.
   - Sonst (niemand oder nur der Inhaber): Fortschritt gelöscht.

**Vorrang:** Fällt im selben Takt eine Burg, zählt die Burg, auch beim Verfall. `held` erreicht 6000 nur, wenn das Marktrecht entschieden hat. Die Anzeige liest daran den Siegweg ab.

**Bauverbot:** Auf den 7 x 7 Feldern eines Markts darf niemand Gebäude oder Mauern setzen, Ablehnung `Blocked` ("Hier steht schon etwas im Weg."). Wege bleiben erlaubt. Das gilt nur in Partien mit Häusern, damit alte Tests ohne Häuser unberührt sind.

### 2.2 Warum so [T]

- **Ohne Wache:** Verfiel das Recht ohne eigenen Trupp nach 60 s, gewann der Aufbauer auf leicht, mittel und schwer nur 7, 1 und 1 von 12 Partien, ohne Regel 12, 8 und 7. Drei Wachen binden zu viel.
- **Ruhende Frist:** Bei "Spieler stürmt nie, mittel" endeten 24 Partien im Median nach 42 statt 60 Minuten, 9 davon gewann er, alle durch Marktrecht. Bei neu beginnender Frist waren es 51 Minuten und 1 Sieg.
- **Lage:** In 1060 geprüften Ländern liegt jedem Haus mindestens ein Markt näher und keinem alle drei. Wer drei will, muss ins Vorfeld des Gegners. Märsche dauern auf 128 Feldern je nach Truppe und Land 9 bis 102 s, die Frist lässt also mehrere Gegenzüge zu.
- **Grenze:** Die Regel begrenzt festgefahrene Partien, verkürzt normale aber kaum. Das Ziel von 30 bis 45 Minuten erreicht sie allein nicht. Auf 256 Feldern sind keine Partien gemessen.
- **Nicht ausnutzbar gefunden:** Ein Spieler, der nur Märkte besetzt und nie stürmt, gewann im Prototyp mit 3 Trupps daheim 9, 3 und 4 von 12 Partien (leicht, mittel, schwer), alle durch Marktrecht, ohne Regel 2, 0 und 0. Der früheste Sieg fiel in Minute 26. Auf "leicht" ist das der bequemste Weg, dauert im Median aber 40 Minuten; der stürmende Aufbauer braucht dort rund 20.

### 2.3 Zustand und Spielstand

Neue Datei `crates/sim/src/rights.rs`, eingetragen in `rules.rs`:

```rust
struct Right { owner: Option<usize>, claimant: Option<usize>, progress: i32 }
struct Rights { rights: [Right; 3], held: [i32; 2] }
```

- **Ort:** hinter `players` im Teil "players". Im Teil "core" ginge es nicht: `Mail::read` erkennt den Brief an der Restlänge, und ein Test rechnet mit festen Abständen vom Ende.
- **Ohne Geschehen keine Wörter,** wie bei `Mail`. Partien ohne Häuser behalten Aufbau und Prüfsumme dieses Teils. Ausgeschriebene Anfangswerte sind beim Lesen `Damaged`, sonst gäbe es zwei Schreibweisen für denselben Zustand.
- `differences` nennt Rechte als Eintrag hinter den Spielern.
- **`is_rights_sound`:** Anfangszustand immer gültig. Sonst nötig: Häuser, drei Märkte, Brief da, kein Friede. Besitzer und Anwärter 0 oder 1 und verschieden. Fortschritt 1 bis 449 mit Anwärter, sonst 0. `held` 0 bis 6000, die Summe höchstens der Takt. 6000 nur beim Sieger.

### 2.4 Schnittstelle

`sim_market_rights()` mit `sim_market_rights_len()`, 15 Wörter:

| Wort | Inhalt |
|---|---|
| 0 | 1, sobald Rechte zu gewinnen sind |
| 1 bis 12 | je Markt (Brücke, West, Furt): Besitzer oder -1, Anwärter oder -1, Fortschritt in Takten, 1 wenn beide dort stehen |
| 13, 14 | `held` je Haus |

In TypeScript `RightsAccess` in `engine.ts` und das wahlfreie Feld `Snapshot.rights`. **Keine neue Ereignisart:** `EVERY_EVENT` ist durch Tests festgelegt. Meldungen entstehen aus dem Vergleich zweier Zustände.

### 2.5 Testorakel, `tests/sim/rights.rs`

| Nr. | Lage | Ergebnis |
|---|---|---|
| R1 | 449 Takte allein, dann 1 weiterer | erst kein Recht, dann das Recht |
| R2 | 449 Takte, 1 Takt weg, zurück | Fortschritt beginnt bei 1 |
| R3 | beide dort, dann geht der Gegner | Fortschritt ruht, dann zählt er weiter |
| R4 | 3 Mann, fliehender Trupp, genau 5 Felder entfernt | nicht anwesend |
| R5 | Markt verlassen | Recht bleibt |
| R6 | vor dem Brief, im Frieden, ohne Häuser, 96 Felder | nichts, keine zusätzlichen Wörter im Spielstand |
| R7 | drittes Recht in Takt T | Sieg in Takt T + 6000, für beide Häuser |
| R8 | zwei Rechte | auch nach 6001 Takten kein Sieg dadurch |
| R9 | Verlust bei `held` 5990, später Rückgewinn | Sieg 10 Takte nach dem Rückgewinn |
| R10 | Burg fällt im Takt des Fristendes | Burg entscheidet, `held` bleibt 5999 |
| R11 | Fristende nach Minute 40 auf einem Vielfachen von 100 Takten | Sieg durch Marktrecht, nicht Verfall |
| R12 | Speichern und Laden mitten in Fortschritt und Frist | gleiche Prüfsummen bis zum Sieg |
| R13 | gefälschte Werte je Regel aus 2.3 | `Damaged` |
| R14 | Gebäude und Mauer auf dem Markt, auch vom Computer; daneben; Weg | abgelehnt; erlaubt; erlaubt |

**Testfalle:** Untätige Trupps greifen ab 7 Feldern an. Gegner weiter weg aufstellen, sonst misst der Test ein Gefecht.

Gleicher Verlauf in WebAssembly: neue Aufzeichnung `rights_recording.rs`, verglichen wie bei `houses_recording.rs` in Node und im Browser. Die bestehende Aufzeichnung bleibt unverändert.

## 3. Computer und Marktrechte

### 3.1 Verhalten [F]

Neue Datei `crates/sim/src/claims.rs`. Er handelt nur über `MOVE`, ausgelöst in `think` nach `defend`.

| | leicht | mittel | schwer |
|---|---|---|---|
| Gegner hält alle drei | bis 2 Trupps | bis 2 Trupps | bis 2 Trupps |
| strebt selbst nach Rechten | nein | ja | ja |
| Trupps, die dafür daheim bleiben | – | 3 | 3 |

- **Eingreifen:** beim nächsten Denkschritt zum nächsten erreichbaren Markt, auch wenn die Burg bedroht ist und niemand daheim bleibt. Ohne bereiten Trupp rüstet er wie sonst und schickt den ersten, der fertig ist.
- **Streben und Verteidigen:** höchstens ein Trupp je Denkschritt, nur ohne Eindringlinge an der Burg. Ziele sind Märkte, die er nicht hält, und eigene, an denen gerade der Gegner einnimmt. Der nächste zuerst.
- **Geeignet** sind Trupps aus `ready_squads`, die `is_fit` bestehen.
- **Merkliste `posts`** (Trupp, Markt) in `Opponent`. `squads_at_home` nimmt sie aus, sonst holt `return_home` sie sofort zurück. Ein Eintrag endet, wenn das Recht gewonnen und unbestritten ist oder der Trupp flieht, sich zurückzieht oder unter 4 Mann fällt. Steht einer untätig mehr als 4 Felder vom Markt, bekommt er den Befehl erneut.
- **Kein Weg zu einem Markt:** Er nimmt den nächsten. Sind alle versperrt, zieht er die nächste Fehde vor (`next_feud` auf jetzt). Sonst wäre Zumauern ein sicherer Sieg.
- **Sicht:** Rechte sind öffentlich, der Spieler sieht sie auch. Fremde Gebäude liest er weiter nur über `sight.rs`.

### 3.2 Warum "leicht" nicht strebt [T]

Der bestehende Test `an_idle_castle_does_not_fall_sooner_to_sturmhut` spielt gegen einen untätigen Spieler. Die Burg fällt dort im Median um Minute 19, mit Sturmhut meist nur wenige Sekunden später als ohne Haus. Ein Marktsieg wäre dort ab etwa Minute 20 bis 22 möglich (hergeleitet: Friede bis Minute 9, Märsche, Einnehmen, Frist). Er würde späte Burgfälle ersetzen und vorziehen und könnte den Vergleich kippen. `end-panel.spec.ts` erwartet auf "leicht" außerdem einen Burgfall. Ohne Streben ändert sich gegen Untätige nichts. Das hält auch das Versprechen der Stufe: Zeit zum Aufbauen.

### 3.3 Messung und Rückfall

Gemessen im Prototyp [T] (128 Felder, je 24 Partien, Eingreifen mit bis zu 2 Trupps, Regel nur alle 10 Takte geprüft), Median in Minuten:

| Partie | Stufe | ohne Regel | 3 daheim | 4 daheim |
|---|---|---|---|---|
| Computer gegen Computer | mittel | 34 | 36 | 32 |
| | schwer | 35 | 36 | 36 |
| Aufbauer gegen Computer (Siege) | mittel | 22 (22) | 27 (19) | 29 (21) |
| | schwer | 41 (11) | 44 (8) | 39 (7) |

Wechsel je Partie Computer gegen Computer: 2,5 und 4,8 bei 3 daheim, 0,4 und 1,0 bei 4. Bei 2 daheim wurden die Duelle in einer früheren Messung 6 bis 9 Minuten länger. Es bleibt bei 3: Der Markt wechselt öfter, und die Grenzen unten sind eingehalten. Das ersetzt nicht die Messung mit dem fertigen Code.

Nach dem Einbau vorher und nachher messen: `house_balance.rs` (`pairs`, `players`) und neu `rights_balance.rs` (`#[ignore]`, Spieler, der nie stürmt), je 30 bis 36 Partien, 128 Felder. **Auf 4 zurückgehen,** wenn eines zutrifft:

- Median Computer gegen Computer auf "mittel" oder "schwer" mehr als 3 Minuten länger als vorher
- der Aufbauer gewinnt mindestens 9 von 36 Partien weniger
- ein bestehender Test wird rot, etwa `no_house_wins_more_than_three_quarters`

Unterschiede von einigen Siegen sind bei dieser Zahl Zufall. Zusätzlich 10 Partien auf 256 Feldern: Jede muss enden.

### 3.4 Tests, `tests/sim/rights_opponent.rs`

| Nr. | Prüfung |
|---|---|
| C1 | Je Stufe: Gegner hält alle drei, zwei Trupps daheim. Spätestens nach zwei Denkschritten marschiert einer, und er kommt an |
| C2 | Er nimmt das Recht ein, die Frist des Gegners ruht |
| C3 | `return_home` und `defend` rufen ihn nicht ab |
| C4 | kein Trupp, ein Trupp, kein Weg: kein Absturz; ohne Weg folgt eine Fehde |
| C5 | "leicht" strebt nie von selbst; "mittel" und "schwer" ja, aber nur mit genug Trupps daheim |
| C6 | Im Frieden und ohne Häuser gibt es keinen Marsch zum Markt |
| C7 | `claims.rs` enthält nichts, was `town.rs` in `opponent.rs` verbietet |
| C8 | gefälschte `posts` (Markt 3, unbekannter Trupp) werden abgelehnt oder schaden nicht |

## 4. Sichtbarer Siegstand

Logik in `src/ui/rights.ts`, reine Funktionen ohne DOM.

**Lasche** neben dem Fehdebrief (`parts/rights-tab.ts`), sichtbar ab Beginn der Regel bis zum Ende. Ein Klick öffnet die Karte. Der erste zutreffende Text gilt. Die Zeilen "in Gefahr" und "du nimmst ein" gelten nur, solange nicht beide dort stehen, denn dann ruht der Fortschritt. Trifft eine Zeile auf mehrere Märkte zu, zählt der mit der kürzesten Restzeit, bei Gleichstand die Reihenfolge Brücke, West, Furt.

| Lage | Text |
|---|---|
| Gegner hält alle drei (Warnfarbe) | "Sturmhut hält alle Märkte: noch 7:40" |
| du hältst alle drei | "Du hältst alle Märkte: noch 7:40" |
| Gegner nimmt dein Recht ein (Warnfarbe) | "Westmarkt in Gefahr: noch 0:32" |
| du nimmst ein Recht ein | "Westmarkt: noch 0:32" |
| beide stehen an einem Markt | "Westmarkt umkämpft" |
| sonst | "Märkte: du 1, Sturmhut 1" |

**Karte** (`parts/map-panel.ts`), Überschrift "Marktrechte", drei Zeilen mit Wappen und Haus oder "frei". Darunter:

- Vor Beginn: "Marktrechte gibt es erst nach dem Frieden."
- Immer: "Stehst du 45 Sekunden allein an einem Markt, gehört dir sein Marktrecht."
- Immer: "Du gewinnst, wenn die Marktburg von {house} fällt oder du alle drei Marktrechte insgesamt zehn Minuten hältst."
- Mit Frist: "Sturmhut hält alle drei. Noch 7:40." oder nach einem Verlust "Deine Frist ruht bei 7:40." / "Die Frist von Sturmhut ruht bei 7:40."

Der abgenommene Satz lautet "zehn Minuten lang". "Insgesamt" sagt, dass die Frist ruht; die Abweichung in `SCREENS.md` 2 vermerken.

**Meldungen,** je einmal beim Wechsel:

| Anlass | Text |
|---|---|
| Regel beginnt | "Die Märkte sind frei. Wer 45 Sekunden allein an einem steht, hält sein Marktrecht." |
| gewonnen | "Das Marktrecht am Westmarkt gehört dir." |
| verloren | "Sturmhut hat dir das Marktrecht am Westmarkt genommen." |
| Gegner nimmt ein freies | "Sturmhut hält nun das Marktrecht am Westmarkt." |
| Gegner hält alle drei | "Sturmhut hält alle drei Marktrechte. Nimm ihm eines, sonst gewinnt er in 10:00." mit der echten Restzeit |

**Auswertung** (`parts/end-panel.ts`, `chronicle.ts`):

| Feld | Text |
|---|---|
| Sieg, Grund | "Du hast alle drei Marktrechte insgesamt zehn Minuten gehalten." |
| Niederlage, Titel | "Sturmhut hat gesiegt." |
| Niederlage, Grund | "Sturmhut hat alle drei Marktrechte insgesamt zehn Minuten gehalten." |
| Tabelle, letzte Zeile | "Marktrechte am Ende", nur wenn `rights` vorhanden |
| Verlauf | "Du hältst alle drei Marktrechte." / "Sturmhut hält alle drei Marktrechte." |

- `Match.isDecayed` prüft zuerst das Marktrecht, sonst gilt jeder Sieg nach Minute 40 auf einem Vielfachen von 100 als Verfall.
- Kein Spruch des Hauses beim Marktsieg, denn die Sprüche reden von einer gefallenen Burg.
- Hat der Verlauf mehr als 5 Zeilen, entfallen zuerst "Dein erster Trupp", dann "Nahrung", dann "greift zum ersten Mal an". Mehr passt bei 1280 x 720 nicht.
- **Bild:** Bei Eroberung bleibt die Fahrt zur gefallenen Burg, beim Marktsieg fährt die Kamera zum zuletzt gewonnenen Markt, in geladenen Partien zum Brückenmarkt. Kein Standbild; Abweichung von `SCREENS.md` 4 vermerken.

## 5. Speichern

### 5.1 Nachrechnen

`Sim::prove(words) -> Result<Sim, SaveProblem>` und Export `sim_prove()`, der denselben Puffer wie `sim_load()` nutzt:

1. Kennung, Format, Abschnitte und Summen prüfen wie `load`, die Regelsumme übergehen.
2. Grenzen: höchstens 262 144 Wörter (1 MiB; gemessen bis zum Ende in Minute 60 höchstens 9 745 und 10 088 Wörter auf 128 und 256 Feldern [T]), Takt höchstens 100 000, keine wartenden Befehle. Einzelspieler hat nie welche.
3. Land zeichnen und Kartensumme vergleichen, sonst `OtherMap`.
4. `replay_with` mit Startwert, Aufstellung und Befehlsliste bis zum gespeicherten Takt.
5. Neu speichern und alle Abschnitte wortweise vergleichen, bis auf die Regelsumme. Gleich: die **nachgerechnete** Partie gilt. Sonst `OtherRules` bei anderer Regelsumme, `Damaged` bei gleicher.
6. `events` leeren. Nach dem Nachrechnen stehen dort bis zu 256 alte Ereignisse (gemessen 256 und 209 nach 20 Minuten [T]), nach `load` keine. Sonst kämen sie beim ersten Zustand als Meldungen und als falsche Zeilen im Verlauf. Der Vergleich der Abschnitte bemerkt das nicht.

**Nur spielbare Aufstellungen:** `prove` nimmt nur Partien mit Häusern, Stufe, ohne zweiten Computer (`rival`) und auf Ländern an, die auch die Startseite oder die Adresse anbietet. Alles andere ist `Damaged`, geprüft vor dem Nachrechnen. Eine Datei könnte sonst den Computer für den Spieler handeln lassen oder eine Partie ohne Namen öffnen.

**Warum:** Die Regelsumme läuft über den ganzen Rust-Quelltext, auch über Kommentare. Heute wäre jeder Stand nach jeder Rust-Änderung verloren. Den Zustand trotzdem zu laden ist kein Ausweg: 10 von 28 Ständen des vorigen Commits galten dann fälschlich als beschädigt [T]. Beim Nachrechnen stimmten 14 von 28 genau überein, alle auf Stufen, deren Regeln gleich geblieben waren [T].

**Sicherheit:** Die Summen kann jeder nachrechnen. Ein geändertes Wort mit richtiger Summe führte in Stichproben zu 312 Abbrüchen [T]. Beim Nachrechnen läuft nie der Zustand aus der Datei. Bricht der Worker beim Laden ab, heißt das "beschädigt".

**Grenze:** Ändert eine neue Fassung Regeln, die die Partie schon berührt haben, ist der Stand verloren. Tasks 18 bis 21 werden das voraussichtlich tun. Abhilfe wäre nur, alte Fassungen mit auszuliefern; das lohnt erst bei ruhigeren Regeln.

**Dauer [T]:** 40 Spielminuten in Chrome 1,3 bis 2,0 s, bei vierfach gebremstem Prozessor 7 bis 14 s. Deshalb Text und "Abbrechen".

### 5.2 Wann was gilt

| Quelle | Weg |
|---|---|
| Browser, gleiche Fassung | `load` |
| Browser, `otherRules` | danach `prove` |
| Datei | immer `prove` |

- Geladen wird **immer in einem neuen Worker**, wie heute beim Start. Eine laufende Partie bleibt so unberührt.
- Geladene Partien beginnen angehalten (`match.paused = true`).
- `sim_match_setup()` liefert Startwert, Stufe, Größe, Sitze und Häuser für "Noch eine Partie" und die Liste.
- `FORMAT` bleibt 1: Der Aufbau von Kopf, `Setup` und Befehlsliste ändert sich nicht. Wer ihn ändert, erhöht die Zahl.

### 5.3 Ablage

IndexedDB `auenzwist`, Version 1, Speicher `saves` (`src/saves/store.ts`), ohne Bibliothek:

```ts
{ id, at, kind: "auto" | "own", tick, houses, difficulty, land, seed,
  data: Int32Array, view: { groups, chronicle, guide } }
```

- **Selbsttätig:** ein Stand mit fester Kennung `auto`, jede Spielminute, beim Verdecken des Tabs und beim Verlassen. Nach dem Partieende gelöscht. Eine neue Partie ersetzt ihn erst nach ihrer ersten Spielminute, "Speichern und verlassen" ersetzt ihn sofort.
- **Eigene Stände:** "Speichern" im Menü legt jedes Mal einen neuen an. Keine Obergrenze und keine Anzeige von Platz.
- **`view`** enthält, was nicht im Spielstand steht: Gruppen, Zähler der `Chronicle`, erreichte Ziele der Einführung. Beim Lesen geprüft, bei Unsinn verworfen. Kamera, Tempo und Fenster werden nicht gespeichert.
- **Fehler** (kein Speicher, privates Fenster, voll): Meldung mit dem Rat, die Datei zu sichern. Die Partie läuft weiter. Selbsttätiges Speichern meldet einen Fehler nur einmal je Partie.
- Bei `onversionchange` schließen, damit ein alter Tab nichts blockiert.
- Alle Projekte unter `sphaerox.github.io` teilen sich den Speicher, daher der eigene Name.

**Datei** (`src/saves/file.ts`): Wörter aus `save()`, niedrigstes Byte zuerst, Endung `.auenzwist`, Name `auenzwist-binsenfurt-38-10.auenzwist`. Keine persönlichen Angaben. Vor dem Lesen: höchstens 1 MiB, Länge durch 4 teilbar, nicht leer.

Aus einer Datei fehlt `view`. Die Auswertung zeigt dann "Aus einer Datei geladen. Der Verlauf davor fehlt." und behauptet keine Schwächen.

### 5.4 Texte

| Anlass | Text |
|---|---|
| `notASave`, falsche Größe oder Länge | "Diese Datei ist kein Spielstand von Auenzwist." |
| `otherFormat`, `otherRules`, `otherMap` | "Dieser Spielstand stammt aus einer anderen Fassung des Spiels. Seitdem haben sich die Regeln geändert, die Partie lässt sich nicht fortsetzen." |
| `damaged`, Abbruch beim Laden | "Dieser Spielstand ist beschädigt und lässt sich nicht laden." |
| Nachrechnen | "Die Partie wird nachgerechnet." / "Das kann einige Sekunden dauern." |
| gespeichert | "Die Partie ist gespeichert." |
| Speicher versagt | "Dein Browser speichert hier nichts. Sichere die Partie als Datei." |

Ob ein Stand lesbar ist, zeigt erst der Versuch, denn auch `otherRules` geht zuerst an `prove`. Deshalb trägt eine Zeile vorher kein Kennzeichen. Nach einem gescheiterten Versuch steht dort "Aus einer anderen Fassung" oder "Beschädigt", und "Laden" ist gesperrt. Das gilt bis zum Neuladen der Seite und wird nicht gespeichert, weil eine spätere Fassung den Stand wieder annehmen könnte. Gelöscht wird nur auf Wunsch des Spielers.

### 5.5 Tests

**Rust, `tests/sim/save_prove.rs`**

- P1: Nachgerechnet gleicht gespeichert: beide Größen, alle Stufen, mit Brief, Mauern, Flößen, Marktrechten.
- P2: Andere Regelsumme, sonst gleich: `load` sagt `OtherRules`, `prove` nimmt an, neuer Stand trägt die heutige Summe.
- P3: je Abschnitt Wörter ändern, Summe berichtigen: `prove` lehnt ab oder liefert genau die ungefälschte Partie.
- P4: Befehl entfernt, geändert, angefügt: abgelehnt, wenn der Zustand nicht passt.
- P5: Takt 100 001, zu viele Wörter, wartender Befehl, 20 000 zusätzliche Soldaten: abgelehnt, die ersten drei ohne Nachrechnen.
- P6: Weiterspielen nach `prove` ergibt dieselben Prüfsummen wie ohne Unterbrechung.
- P7: Nach `prove` ist `events` leer, auch wenn die Partie viele Ereignisse hatte.
- P8: Aufstellung mit `rival`, ohne Häuser, ohne Stufe oder auf 96 Feldern: abgelehnt, ohne Nachrechnen.

**Vitest**

- `saves-file.test.ts`: hin und zurück gleich; leer, abgeschnitten, zu groß, Länge nicht durch 4 teilbar.
- `saves-store.test.ts` mit kleiner Nachbildung in `tests/support/`: anlegen, ersetzen, löschen, nicht verfügbar, voll, fremder Datensatz.
- `saves-view.test.ts`: `view` übersteht Hin- und Rückweg, Unsinn wird verworfen.
- `ui-saves.test.ts`: Liste, Kennzeichen, Texte zu jedem Eintrag aus `SAVE_PROBLEMS` außer `ok`; Reihenfolge `load`, dann `prove`; Datei nur `prove`.

**Playwright, `saves.spec.ts`**

- Speichern, Seite neu laden, "Partie fortsetzen": Takt, Häuser, Vorräte gleich, angehalten.
- Datei sichern, Ablage leeren, Datei laden, weiterspielen.
- Fremde Datei und Stand mit `FORMAT` 2: Text sichtbar, Startseite bedienbar, keine Konsolenfehler.
- Nachrechnen abbrechen führt zur Startseite.

## 6. Bedienung

### 6.1 Startseite

- **Land:** zwei Knöpfe "kleine Karte" und "große Karte" rechts unter "Gegner". Gemerkt in `auenzwist.start`, die Adresse hat Vorrang und überschreibt nichts. Immer zwei Sitze; vier bleiben der Adresse vorbehalten.
- **"Partie fortsetzen"** unter dem Hauptknopf, nur wenn der selbsttätige Stand da ist. Zeile darunter: "Binsenfurt gegen Sturmhut, 16:20".
- **"Spielstand laden"** bei den kleinen Knöpfen, öffnet das Fenster mit der Liste. Je Zeile Häuser, Stufe, Karte, Spielzeit und Datum, dazu "Laden", "Als Datei sichern", "Löschen" mit Rückfrage. Unten "Datei laden". Leer: "Noch keine Spielstände."
- **Platz bei 1280 x 720:** Frei sind nur 46 px [T]. Reicht das nicht, entfällt zuerst der Satz unter dem Startwert.

### 6.2 Menü

Neu: "Speichern" und "Partie verlassen". "Partie aufgeben" bleibt.

Rückfrage "Partie verlassen?": "Du kannst sie später auf der Startseite fortsetzen." Knöpfe "Speichern und verlassen" und "Weiterspielen". Scheitert das Speichern, bleibt die Rückfrage offen mit "Die Partie lässt sich hier nicht speichern. Ohne Datei ist sie verloren." und den Knöpfen "Als Datei sichern", "Trotzdem verlassen", "Weiterspielen". Verlassen führt zur Startseite, ohne Auswertung und ohne Aufgabe.

### 6.3 Einführung

Die sechs Ziele bleiben, sie sind aus echten Zuständen und überspringbar. Neu ist nur ein Rat beim Beginn der Marktrechte, solange die Einführung läuft: "Es gibt noch einen Weg zum Sieg: Halte alle drei Märkte. Wo sie liegen, zeigt die Karte{map}."

Test `guide.spec.ts`: vom ersten bis zum letzten Ziel einmal mit der Maus und einmal mit `hasTouch`, beide im Projekt `chromium`. Das Projekt `mobile` überspringt Demo-Tests.

### 6.4 Einstellungen

Reiter "Tasten", "Ton", "Grafik" rechts neben dem Titel, wie in `SCREENS.md` 13.1.

- **Alle drei Bereiche stehen im Baum,** nicht gewählte tragen `hidden`. Im Stylesheet absichern, weil `display: grid` das Attribut sonst aufhebt.
- Rollen `tablist`, `tab`, `tabpanel`, Pfeiltasten wechseln. Eine laufende Tastenaufnahme endet beim Wechsel.
- Ton: erst "Kampfgeräusche" mit Regler, dann "Musik" mit "Lautstärke der Musik". Die Kampfgeräusche ziehen aus dem Kopf hierher.
- Grafik: "Selbsttätig", "Einfach", "Mittel", "Hoch". Darunter "Gilt ab der nächsten Partie." und "Selbsttätig wählt nach deiner Grafikkarte und senkt die Stufe, wenn das Bild stockt."

## 7. Ton und Musik

### 7.1 Berechnung im Worker

Neu `src/sound/render-worker.ts` und `src/sound/renderer.ts`. Er rechnet nacheinander die 14 Stimmen mit je 4 Varianten, dann die Töne der Musik, und übergibt die Wellen ohne Kopie.

**Grund [T]:** `battle-sound.ts` rechnet heute nach dem ersten Klick im Hauptfaden. Das kostete bei der ersten Hausvorschau Bilder von 67 ms statt 13 ms ohne Ton. Der alte Ruckler von 0,2 bis 0,4 s aus Task_08 ließ sich nicht nachstellen.

Bis eine Welle da ist, bleibt ihr Geräusch still. Fällt der Worker aus, bleibt das Spiel stumm, aber spielbar.

Ein `AudioContext` je Partie (`src/sound/audio-room.ts`) für beides. Zwei getrennte Zweige: Der Begrenzer der Kampfgeräusche darf die Musik nicht wegdrücken.

### 7.2 Stücke [F]

Einzelne Töne, 22 050 Hz, mono, zusammen rund 8 MB [T]: 25 Zupftöne (Laute), 12 Bläsertöne (Schalmei), 3 Trommeln, dazu ein Bordun. Fertige Schleifen kämen auf je rund 14 MB und wiederholten sich hörbar.

| | ruhig | angespannt |
|---|---|---|
| Tonart | D dorisch | D äolisch, Bordun mit Quinte |
| Takt, Tempo | 3/4, 72 | 4/4, 96 |
| Besetzung | Laute, Bordun, Schalmei in jedem zweiten Abschnitt | Trommel, tiefe Laute, kurze Schalmeirufe |
| Aufbau | 4 Abschnitte zu 8 Takten, Reihenfolge und Verzierungen aus einem Startwert | 2 Abschnitte zu 8 Takten |

Eigene Melodien, keine überlieferten und keine aus Spielen. `src/sound/score.ts` erzeugt Noten als reine Funktion, `music.ts` plant sie 1,5 s im Voraus.

### 7.3 Wechsel

`moodOf` in `src/sound/music-mood.ts`, reine Funktion:

- **Angespannt,** wenn `feudOf` "march" meldet, der Spieler `underAttack` oder `wallAttacked` erhält oder der Gegner alle drei Marktrechte hält.
- **Haltezeit:** noch 30 s echte Zeit nach dem letzten Anlass, damit nichts flattert.
- **Sonst ruhig,** auch nach dem Partieende.
- Überblendung 3 s, Beginn am nächsten Taktende.
- Angehalten: halbe Lautstärke. Verdeckter Tab: still.

### 7.4 Regler

Gemerkt in `auenzwist.sound` als zusätzliche Felder `music` und `musicVolume`. Anfangs an, 40. Alte Einträge behalten Schalter und Lautstärke der Kampfgeräusche. Fehlt `music`, gilt ihr `on` auch für die Musik: Wer den Ton ausgeschaltet hatte, hört nicht plötzlich Musik.

### 7.5 Tests

- `sound-renderer.test.ts`: `hear` ruft im Hauptfaden nie `renderVoice` auf; vor Ankunft der Wellen und nach Ausfall des Workers still und fehlerfrei.
- `sound-score.test.ts`: gleicher Startwert, gleiche Noten; nur Töne der Tonart; jeder Takt gefüllt; Wellen endlich, höchstens 1, Anfang und Ende bei 0.
- `sound-mood.test.ts`: ruhig am Anfang, jeder Anlass, Haltezeit 29,9 und 30 s, kein Wechsel im Takt.
- `sound-music-settings.test.ts`: gemerkt, alte Einträge, Unsinn, gesperrter Speicher.
- `sound.spec.ts`: Im gebauten Spiel mit Ton läuft im Hauptfaden keine Berechnung einer Stimme. Gezählt werden die Aufrufe, nicht Bildabstände, sonst wäre der Test unter Last unzuverlässig.

**Offen:** Klang von Kampf und Musik muss ein Mensch anhören.

## 8. Grafik

- **Wahl** gemerkt unter `auenzwist.graphics`, übergeben als `quality` in `app.ts`. Eine feste Stufe sinkt nie von selbst. Einige Teile stehen seit dem Laden fest (Kantenglättung, Schattenkarte, Bodenbild), deshalb erst ab der nächsten Partie.
- **Schwelle:** `SLOW_MS` von 30 auf 22 ms. Heute gelten 36 Bilder pro Sekunde als gut, das Ziel sind 60.
- **Begrenzung auf 30 Bilder:** Bei 33 ms ± 1,5 ms ist nicht zu erkennen, ob die Grafikkarte zu langsam ist oder etwas auf 30 begrenzt. Mit Bildsynchronisation zeigt auch eine Karte, die 17 bis 33 ms braucht, oft genau 33 ms [U, hergeleitet]. Er senkt deshalb wie sonst Stufe um Stufe bis "Einfach". Bleiben dort drei weitere Gruppen bei 33 ms, hilft es nicht: Er kehrt einmal zur Anfangsstufe zurück und nimmt 33 ms danach hin. Wird es dort langsamer als 34,5 ms, senkt er wieder und kehrt nicht noch einmal zurück.
- **Gefundene Stufe** gilt für weitere Partien bis zum Neuladen der Seite. Nicht dauerhaft gemerkt, sonst bliebe eine kurze Last für immer.
- **Startwahl und Grafikweg** bleiben: WebGL2 und "Einfach" auf Intel, durch Tests festgelegt.
- **Keine Stufe unter "Einfach",** außer die Messung in Abschnitt 11 verlangt sie. Dann ohne Schatten: 9,87 statt 14,67 ms GPU-Zeit (Task_03).

Tests `world-governor.test.ts`: 28 ms senkt; 20 ms nicht; dauerhaft 33,3 ms senkt bis "Einfach" und kehrt genau einmal zurück; 33,3 ms auf "Hoch" und "Mittel", 16,7 ms auf "Einfach" bleibt auf "Einfach"; nach der Rückkehr 45 ms senkt endgültig; feste Wahl sinkt nie. `ui-graphics-settings.test.ts`: gemerkt, übergeben, Unsinn, gesperrter Speicher.

`warm-up.ts` bleibt, wie es ist: Die Messung zeigt dort keinen Ruckler.

## 9. Bauabschnitte

Jeder Abschnitt beginnt mit den roten Tests, endet grün mit passender Doku und einem eigenen Commit. Hochgeladen wird erst nach Abschnitt 9, denn jeder grüne Push auf `main` ändert die öffentliche Demo.

| Nr. | Inhalt | Dateien | Neue Tests |
|---|---|---|---|
| 0 | 24 Tafeln für den Computer, Liste in `SCREENS.md` 22 | `docs/design/screens/`, `SCREENS.md`, `CONTROLS.md` | – |
| 1 | Regel, Spielstand, Bauverbot | `rights.rs`, `sim.rs`, `save.rs`, `rules.rs`, `construction.rs`, `walls.rs`, `Cargo.toml` | `rights.rs` |
| 2 | Computer, Messung | `claims.rs`, `opponent.rs`, `rules.rs` | `rights_opponent.rs`, `rights_balance.rs` |
| 3 | Schnittstelle, Siegstand, Auswertung, Rat | `ffi.rs`, `protocol.ts`, `engine.ts`, `host.ts`, `client.ts`, `decode.ts`, `rights.ts`, `rights-tab.ts`, `map-panel.ts`, `match.ts`, `chronicle.ts`, `end-panel.ts`, `hud.ts`, `de.json` | `rights_recording.rs`, `sim-rights.test.ts`, `ui-rights.test.ts`, `ui-end-rights.test.ts`, `rights.spec.ts`, `rights-determinism.spec.ts` |
| 4 | Nachrechnen | `save.rs`, `ffi.rs`, `protocol.ts`, `engine.ts`, `host.ts`, `client.ts` | `save_prove.rs`, `sim-prove.test.ts` |
| 5 | Ablage, Datei, Laden, Verlassen | `src/saves/*`, `app.ts`, `match.ts`, `chronicle.ts`, `guide.ts`, `dialogs.ts`, `parts/saves-window.ts`, `screens.ts` | siehe 5.5, `ui-leave.test.ts` |
| 6 | Landwahl, Einführung mit Maus und Touch | `screens.ts`, `start-settings.ts`, `app.ts` | `ui-land-choice.test.ts`, `guide.spec.ts` |
| 7 | Ton-Worker, dann Musik | `src/sound/*` | siehe 7.5 |
| 8 | Reiter, Regler, Grafik | `settings-window.ts`, `settings.css`, `quality.ts`, `create-view.ts`, `app.ts` | `ui-settings-tabs.test.ts`, `settings-tabs.spec.ts`, siehe 8 |
| 9 | Messen, ganze Suite, Bildvergleich, Doku, Veröffentlichung | `docs/`, `Roadmap/` | – |

**`rights.spec.ts`** belegt beide Siegwege und die Niederlage im fertigen Bau: Ein vorbereiteter Stand kurz vor dem Fristende (wie in `end-panel.spec.ts` mit `goOnFrom`) endet einmal mit Sieg und einmal mit Niederlage. Die Eroberung prüft weiter `end-panel.spec.ts`, der Sieg durch Eroberung kommt hier dazu. Alles ohne Scrollen bei 1280 x 720.

**Doku im selben Schritt:** `docs/architecture.md` (Rechte, Nachrechnen, Ablage, Ton-Worker, Schwelle), `docs/testing.md` (Zuordnung), `docs/demo.md` ("Noch nicht enthalten"), `docs/deployment.md:28` (das Spiel speichert dann auch Partien, Ton und Grafik im Browser; das muss der spätere Datenschutzhinweis des Nutzers nennen).

## 10. Bestehende Tests

Kein bestehender Test wird geändert.

| Test | Verlangt | Lösung |
|---|---|---|
| `houses_easy.rs` | untätige Burg fällt nicht früher an Sturmhut | "leicht" strebt nicht (3.2) |
| `end-panel.spec.ts` | Niederlage auf "leicht" durch Burgfall; 5 Zeilen Verlauf und 3 Schwächen ohne Scrollen | wie oben; Tabellenzeile als letzte. Reicht der Platz nicht, Abstände im Stylesheet senken |
| `house_balance.rs` | kein Haus gewinnt über 45 von 60 | Rückfall auf 4 Trupps daheim |
| `truce.rs`, `save.rs` | feste Abstände in "core" | Rechte im Teil "players" |
| `sim-truce.test.ts`, `sim-siege.test.ts` | genaue Ereignisliste | eigene Ausgabe statt Ereignis |
| `numbers.rs` | jede Quelldatei in `rules.rs` | beide neuen eintragen |
| `town.rs` | Computer nur über Befehle | `claims.rs` nur mit `MOVE` |
| `sim-exports.test.ts` | Kopf mit Format 1, `sim_load` wie heute | `sim_prove` kommt dazu |
| `ui-houses.test.ts`, `houses.spec.ts` | Karte nennt "Marktburg von {house}"; Startwahl ohne weitere Felder | Satz in 4; `land` nur zurückgeben, wenn es gewählt wurde |
| `ui-guide.test.ts` | genau 6 Ziele | Marktrechte nur als Meldung |
| `ui-chronicle.test.ts` | erste Tabellenzeile Bewohner, Verlauf unverändert | neue Zeile hinten; Kürzen erst in `end-panel.ts` |
| `demo.spec.ts`, `memory.spec.ts` | "Partie aufgeben" samt Folgeweg | Knopf bleibt |
| `sound-battle.test.ts`, `ui-settings.test.ts` | "Kampfgeräusche" als erster Regler **und** "Tastenbelegung" in derselben Ansicht | alle Bereiche im Baum, nicht gewählte `hidden` |
| `settings.spec.ts`, `houses.spec.ts` | Fenster und Startseite ganz im Bild | Höhe nach jedem Schritt prüfen |
| `world-quality.test.ts` | 12 ms bleibt, 45 ms senkt bis "low" | neue Schwelle erfüllt beides |

Wird trotzdem ein bestehender Test rot und ist er selbst falsch: anhalten und die Freigabe des Nutzers einholen.

## 11. Messungen zum Schluss

- **Bildrate** im echten Spiel auf Intel UHD und RTX: gewachsene Partie, 1920 x 1080, nah und fern, je 60 s. Ziel 16,7 ms. Bisher nur leere Startpartie: 14,3 ms auf der Intel UHD [T].
- **Speicher:** Skriptspiel mit Bauen und Klicken über 20 Minuten, Prozessspeicher mitschreiben. Der alte Absturz ("Target crashed") ließ sich nicht nachstellen, ein Leck war nicht zu finden [T]. Das selbsttätige Speichern begrenzt den Schaden.
- **Partielängen** nach 3.3, Ergebnis in `docs/demo.md`.
- **Browser:** Playwright sucht hier Chromium 1260, installiert ist höchstens 1259. Lokal `E2E_CHANNEL=chrome` mit `--project=chromium`, nichts herunterladen. Firefox und WebKit prüft nur der Lauf auf GitHub.

## 12. Beim Nutzer

- Probespiel auf der Demo-Seite und Rückmeldung
- Kampfgeräusche und Musik anhören
- Impressum, Datenschutz, Lizenz

## 13. Abweichungen beim Bauen

Vom Agenten entschieden (Auftrag vom 2026-12-25).

**Zu 2, Marktrechte:**

- Baut der Computer heute auf Märkten? In 48 Partien zu höchstens 30 Minuten (36 auf 128, 12 auf 256 Feldern, alle Stufen, zwei Computer mit Häusern) kein einziges Mal, weder Gebäude noch Mauer. Steht aber ein Lagerhaus neben einem Markt, setzte er vor dem Verbot Gebäude darauf. R14 prüft deshalb genau diese Lage.
- Das Bauverbot für Mauern steht in `look_at` (`lines.rs`), nicht in `walls.rs`: Dort läuft jede gezogene Linie durch, auch die Palisade des Computers. Tor und Turm entstehen nur in stehenden Mauern.
- "Fehdebrief da" heißt auch: Eine Partie mit Häusern, aber ohne Computer kennt keine Marktrechte, weil dort niemand den Brief schreibt.
- `sim_market_rights` (2.4) und `rights_recording.rs` folgen wie in Abschnitt 9 vorgesehen mit Bauabschnitt 3.

**Zu 3, Computer und Marktrechte:**

- **4 statt 3 Trupps bleiben daheim.** Die Grenze aus 3.3 war mit 3 überschritten: Duelle auf "mittel" 39 statt 35 Minuten (36 Partien). Mit 4 sind alle drei Bedingungen eingehalten. Zahlen in `docs/demo.md`.
- **Gezählt werden bereite Trupps,** also `ready_squads` mit `is_fit`, nicht alle daheim.
- **"Der nächste Markt" ist der nächste in Luftlinie.** Das spart je Trupp drei Wegsuchen.
- **Auch beim Eingreifen geht nur ein Trupp je Denkschritt los,** der zweite einen Denkschritt später.
- **Eine Fehde wird nur vorgezogen, wenn der Gegner alle drei Rechte hält,** nicht beim eigenen Streben. Nur dann droht der Sieg durch Zumauern.
- **"leicht" bricht ab, sobald der Gegner nicht mehr alle drei hält.** Sonst nähme der zweite Trupp noch ein weiteres Recht, das wäre Streben.
- **Schalter `claims_markets` in `data.rs`,** weil dort alle Unterschiede der Stufen stehen.
- **`posts` belegt ohne Einträge kein Wort.** Partien ohne Häuser verlaufen genau wie vor den Marktrechten: in 9 Partien (3 Landgrößen, 3 Stufen, bis Minute 25) alle Prüfsummen gleich.

**Zu 3, nach der Gegenprüfung (Zäune um Märkte):**

- **Fehler behoben:** Mauern sind ab 4 Feldern Abstand erlaubt, und `MOVE` führt dann vor den Zaun und meldet Erfolg. Der Computer blieb dort stehen, und ein Zaun um den nächsten Markt genügte für den Sieg. Jetzt zählt ein Markt nur als erreichbar, wenn der Platz des Trupps innerhalb der 5 Felder der Regel liegt.
- **Er schlägt Zäune ein,** wenn der Gegner alle drei Rechte hält und kein Markt offen ist. Die vorgezogene Fehde aus 3.1 allein genügte nicht, denn sie gilt der Burg: Mit Zäunen um alle drei Märkte siegte der Spieler trotzdem. Das ist eine Abweichung von "nur über `MOVE`" in 3.1. Beim eigenen Streben lässt er Zäune in Ruhe.
- **Aufgehalten** ist, wer untätig 5 statt 4 Felder oder weiter vom Markt steht, dieselbe Grenze wie in der Regel.
- **Dicht am Zaun zählt als am Markt:** Wer einen Zaun im Abstand 4 angreift, steht näher als 5 Felder und nimmt das Recht schon dabei ein. Das folgt aus der Regel und gilt für beide Seiten.
- **Zahlen** in `docs/demo.md`, Tests in `tests/sim/rights_fence.rs`.

**Zu 2.4, 4 und 6.3, Schnittstelle und Anzeige:**

- **Partien ohne Häuser** haben kein `Snapshot.rights`. Dort bleibt der alte Satz in der Karte.
- **Aufzeichnung:** Partien mit Startwert 21 auf dem kleinen Land, Sieg des Spielers bei Takt 18423, des Computers bei 22018. Gleich in Node, Chrome und WebKit. Firefox startet auf dem Laptop zurzeit nicht (`spawn UNKNOWN`), dort ungeprüft.
- **Hält der Gegner alle drei,** kommt nur diese eine Warnung; sie schließt den letzten Verlust ein.
- **Meldungen über einen Markt** tragen seinen Ort und den Knopf "Hinsehen". Die Meldung zum Beginn wartet, bis "Der Friede ist vorbei" gelesen ist. Es bleibt bei den vorhandenen Meldungswörtern.
- **Rat in der Einführung:** 2 Minuten ab Beginn oder bis zum ersten eigenen Recht. Er zählt nicht zu den sechs Zielen.
- **Ruhen beide Fristen,** steht in der Karte die kürzere.
- **Karte:** Das Bild bleibt quadratisch statt 6:5 und schrumpft in niedrigen Fenstern (352 px bei 720 px Höhe). Über der offenen Bauleiste fehlt unter 800 px Höhe die Liste der Märkte; Überschrift, Frist und Wappen im Bild bleiben.
- **Lange Meldungen** brechen neben den Laschen um, solange 400 px frei sind, sonst rücken sie darunter.
- **Auswertung:** Bei der Eroberung steht der Spruch unter dem Kopf und ohne kleines Wappen, weil `ui-houses.test.ts` genau drei Wappen verlangt. Bei 720 px Höhe sind die Tabellenzeilen 28 statt 30 px hoch. Die Kamera fährt zum zuletzt gewonnenen Markt, statt ein Standbild zu zeigen.
- **`Music.foeHoldsAllRights`** setzt `app.ts`.

**Zu 5.1, Nachrechnen:**

- **Auch Befehle im Namen des Computers werden abgelehnt,** ohne Nachrechnen. Sonst könnte eine Datei ihn aufgeben lassen und als echter Sieg gelten. Der Computer zeichnet seine Befehle nie auf.
- **Zu viele Wörter** heißen `NotASave`, wie "falsche Größe" in 5.4. Alle anderen Grenzen heißen `Damaged`.
- **Zwei Fälschungen bleiben unbemerkt und harmlos:** ein anderes Haus des Spielers, denn es ist nur Name und Farbe, und ein Befehl zu einem Takt, an dem er dasselbe bewirkt. Beides ergibt eine ehrliche Partie mit genau dem gespeicherten Zustand.
- **Der Takt muss das erste Wort von `Core` bleiben,** sonst `FORMAT` erhöhen.
- **In TypeScript:** `prove()` neben `load()` (`ProvingSimClient`), nicht als Schalter von `load`. `setup` steht in der Antwort auf `start`, `load` und `prove`, nur in Partien mit Häusern.
- **Dauer in Chrome:** 40 Spielminuten auf "schwer" 3,3 s (128 Felder) und 7,3 s (256 Felder), mehr als die 1,3 bis 2,0 s aus 5.1. Auf den schnellen Kernen mit hohem Vorrang 2,3 bis 2,5 und 5,6 bis 5,7 s, dort vierfach gebremst 13 und 30 s. Der Laptop taktet stark schwankend, die Zahlen gelten nur ungefähr. Fast die ganze Zeit ist die Simulation selbst. Auf einem langsamen Rechner dauert das große Land also eine halbe Minute; "Abbrechen" ist dort nötig, "einige Sekunden" untertreibt.

**Zu 5.2 bis 5.5, 6.1 und 6.2, Spielstände, Menü und Verlassen:**

- **"Das kann bis zu einer halben Minute dauern."** statt "einige Sekunden", nach den Messungen oben.
- **Fehlt die Simulation selbst,** etwa ohne Verbindung, kommt die gewohnte Fehlerseite, und der Stand gilt nicht als beschädigt.
- **`notASave` bei einem Stand aus dem Browser** heißt "beschädigt", denn das Spiel hat ihn selbst geschrieben.
- **Der selbsttätige Stand gehört einer Partie.** Beim Verbergen der Seite wird er nur ersetzt, wenn er schon dieser Partie gehört, also nach ihrer ersten Minute oder wenn sie daraus fortgesetzt wurde. Am Ende löscht eine Partie nur ihren eigenen, auch bei zwei Tabs. "Trotzdem verlassen" lässt einen älteren liegen. Zwei Tabs teilen sich diesen einen Stand, der zuletzt gesicherte gilt: Sichert der andere danach und endet, ist auch für diesen keiner mehr da, bis er wieder sichert.
- **Schlägt "Partie fortsetzen" fehl,** öffnet sich das Fenster "Spielstände" mit dem Grund, und der Knopf fehlt bis zum Neuladen.
- **Ein gesperrtes "Laden"** nennt beim Drücken noch einmal den Grund.
- **"Die Partie ist gespeichert."** steht im Menü an der Stelle von "Die Partie ist angehalten.", weil die Meldungszeile hinter dem Schleier liegt. Speichert der Browser nichts, steht dort der Rat zur Datei, dazu der Knopf "Als Datei sichern". Ohne ihn gäbe es im Menü keinen Weg zur Datei außer über das Verlassen.
- **"Der Spielstand ließ sich nicht löschen."** ist ein zusätzlicher Text.
- **Unvollständiger Verlauf:** Das Zeichen dafür wird mitgesichert. Eine Partie aus einer Datei behält den Satz in der Auswertung auch, wenn sie danach im Browser gesichert wurde. Dasselbe gilt für ein verworfenes `view`.
- **"Noch eine Partie" nach einer geladenen Partie** behält deren Häuser, Stufe und Größe mit neuem Startwert. Die gemerkte Wahl der Startseite ändert sich nicht.
- **Die Zahl "steigt um 10 je Minute"** bei Holz, Münzen und anderen Waren errechnet die Seite aus dem, was sie beobachtet. Nach dem Laden fehlt sie, bis wieder genug beobachtet ist. Die Mengen selbst stimmen.
- **Hinter den Fenstern der Startseite** liegt wie auf den Tafeln nur das Bild, nicht die Starttafel.
- **"Dieselbe Zahl ergibt dieselbe Karte."** ist wie auf `DeskStartResume` entfallen.
- **Fremde Fassung im Test:** `saves.spec.ts` erhöht die Nummer des Formats in einem echten Stand.

**Zu 7.1, Ton-Worker:**

- Der Worker startet mit der ersten Eingabe bei eingeschaltetem Ton, nicht schon mit der Partie. Wer den Ton ausschaltet, rechnet nichts. Nach der letzten Welle wird er beendet.
- Er rechnet bisher nur die 56 Wellen der Kampfgeräusche. Die Töne der Musik kommen mit 7.2 dazu (`FromRenderer` in `renderer.ts` um eine Art erweitern, vor `done` senden).
- `createBattleSound` legt den Raum der Partie selbst an, wenn keiner übergeben wird, `app.ts` blieb deshalb unverändert. Für die Musik den Raum in `app.ts` anlegen und beiden geben. `isWanted` muss dann auch die Musik berücksichtigen.
- `sound.spec.ts` prüft zusätzlich die Partie ohne Worker: still, aber spielbar.

**Zu 7.2 bis 7.5, Musik:**

- **Eigener Worker für die Töne** (`tone-render-worker.ts`) statt desselben. `sound-renderer.test.ts` verlangt vom ersten Worker genau 56 Wellen und danach das Ende. Außerdem rechnet so niemand, was er ausgeschaltet hat.
- **42 statt 41 Töne:** Der Bordun braucht zwei Wellen, eine auf D und eine mit Quinte. Zusammen 8,5 MB, auf dem Laptop in Node in 1,1 s gerechnet.
- **Musik beginnt erst mit allen Tönen,** sonst klänge sie löchrig. `take` gibt jeden Ton nur einmal her, damit er nicht doppelt im Speicher liegt.
- **Notenplan je Takt:** Ein ganzer Takt wird vergeben, sobald sein Anfang weniger als 1,5 s entfernt ist. Den Wechsel hört man deshalb höchstens 4 s nach dem Anlass, kurz nach einem anderen Wechsel höchstens 6,5 s.
- **Nach dem Partieende** ist es sofort ruhig, ohne die 30 s. Jedes Stück setzt nach einer Pause am Anfang eines Abschnitts wieder ein.
- **Beide Takte dauern 2,5 s** (3/4 bei 72, 4/4 bei 96), daher passt jeder Wechsel auf das Taktende.
- **Schnittstelle für Abschnitt 8:** `SoundSettings` mit `isMusicOn`, `musicVolume`, `toggleMusic()` und `setMusicVolume()`. Für Abschnitt 3: `Music.foeHoldsAllRights` setzen, sobald `sim_market_rights` da ist.
- **Gemessen** an je 60 s, ohne Lautstärkeregler: ruhig -20,7 LUFS, angespannt -19,4 LUFS, Spitze -2,8 und -2,3 dBFS, nichts übersteuert, keine Stille, jeder Ton beginnt und endet bei 0. Über 10 Startwerte zu je 170 s liegt die Spitze bei voller Lautstärke bei 0,71 (gemessen mit Faktor 0,9 und vor der Änderung der zweiten Stimme, siehe unten).

**Zu 7, nach der Gegenprüfung:**

- **Volle Lautstärke der Musik ist 0,75 statt 0,9.** Beide Regler auf 100 kamen zusammen in 2 von 24 Läufen auf 1,01 (je 30 s in Chrome gerechnet, Kampf nachgestellt), mit 0,75 höchstens auf 0,95. Bei der Vorgabe 40 ist die Musik damit 1,6 dB leiser.
- **Zweite Stimme des ruhigen Stücks neu gesetzt,** wo sie unter der Laute, auf demselben Ton oder einen Halbton daneben lag oder in Quinten mitging (Abschnitte 1, 2 und 4). Verzierungen der Laute dürfen sie kurz berühren.
- **Ein Stück setzt auch nach einem kurzen Wechsel** und nach einer Bildlücke mitten im Wechsel mit dem nächsten Abschnitt fort. Vorher begann es dann von vorn.
- **Das angespannte Stück wiederholt sich alle 40 s.** So geplant (2 Abschnitte), deshalb unverändert. Bei langer Belagerung könnte es eintönig werden; das muss ein Mensch hören.
- **Entschieden:** Einträge aus der Zeit vor der Musik übernehmen `on` auch für sie (7.4). Der eine Fall in `sound-music-settings.test.ts`, der in diesem Task entstanden war, wurde dafür umgestellt. Zwei Fälle in `sound-music.spec.ts` schalten die Musik seitdem ausdrücklich ein (`music: true`), ihre Erwartungen sind gleich geblieben. Der Nutzer hat die Entscheidung über alle drei Fälle am 31.12.2026 dem Agenten überlassen ("Entscheide du").

**Zu 6.1, 6.3, 6.4 und 8, Karte, Einführung, Einstellungen, Grafik:**

- **Gemerkt wird die Karte erst nach einer Wahl** und nur ihre Größe. Wer im Feld "Karte" wählt, bekommt immer zwei Sitze, auch wenn die Adresse vier nennt.
- **Kampfgeräusche und Musik bleiben Knöpfe mit `aria-pressed`** statt `role="switch"` wie auf der Tafel, weil `sound-battle.test.ts` und `keyboard-way.spec.ts` das verlangen.
- **Schritt der Regler ist 5,** wie bisher.
- **Der Hinweis zu "Selbsttätig"** steht wie auf der Tafel bei der Stufe, nicht unter allen.
- **Das Fenster öffnet immer mit "Tasten".**
- **Beginnt die Automatik schon auf "Einfach",** gibt es keine Rückkehr. Halb gefüllte Gruppen verfallen beim Start der nächsten Partie.
- **Startseite in niedrigen Fenstern enger,** wie auf der Tafel. Mit "Partie fortsetzen" war sie 667 px hoch und bei 660 px Fensterhöhe oben und unten abgeschnitten, denn gescrollt wird erst darunter.
- **Einführungstest:** `guide.spec.ts` spielt mit sechsfachem Tempo ohne eine einzige Taste; mit dem Finger wählt "Mehrere" und ein Rahmen den Trupp. Für das sechste Ziel wartet der Trupp im Frieden seitlich vor der gegnerischen Burg und rückt danach vor. Geklickt wird in die Bildmitte, wohin die Karte gesprungen ist. Dann wird angehalten, weil eine Schlacht bei diesem Tempo so oft warnt, dass der Schlusssatz sonst verfällt. Seit dem 31.12.2026 (Freigabe des Nutzers) steht die Partie beim Bauen und Schicken still: Mit langsamer Grafik wie auf GitHub fiel sonst die Burg vor dem ersten Trupp.

**Nach der Gegenprüfung aller Abschnitte:**

- **Neu laden, Wegnavigieren und Schließen sichern jetzt.** Vorher ging bis zu eine Spielminute verloren, weil der Worker beim Verlassen nicht mehr antwortet. Die Seite hält die Wörter deshalb alle 2 s bereit und schreibt sie bei `pagehide`. In der ersten Spielminute gibt es weiterhin keinen Stand (5.3).
- **Auch Befehle in der Pause** zählen als Änderung und werden beim Verbergen gesichert.
- **"Aus einer anderen Fassung" und "Beschädigt"** hängen am einzelnen Stand, nicht mehr an der Kennung `auto`.
- **"Partie fortsetzen" liest vorher neu,** ebenso die Startseite, wenn ihr Tab wieder sichtbar wird. Ist der Stand inzwischen weg, verschwindet der Knopf.
- **Scheitert das Sichern im Verborgenen,** kommt die Warnung erst bei der Rückkehr.
- **Verlauf einer Partie aus einer Datei:** Trupp, Angriff, Hunger und Fehde stehen dort nur, wenn sie sicher bekannt sind. "Hält alle drei Marktrechte" fehlt, wenn das Halten schon vor dem Laden begann.
- **`view.lastMarket`** merkt sich den zuletzt gewonnenen Markt für die Kamerafahrt am Ende. Aus einer Datei bleibt es beim ersten Markt.
- **"Die ersten Schritte sind getan."** wartet, bis eine Warnung gelesen ist, höchstens 60 s.
- **Karte über der Bauleiste unter 800 px Höhe:** Ohne Frist entfällt auch die Überschrift "Marktrechte", weil nichts darunter stünde.
- **Bleibt so:** "Weiterspielen" in "Partie verlassen?" führt ins Menü zurück, wie bei "Partie aufgeben".

**Nach dem Durchspielen (31.12.2026):**

- **Fertige Trupps verdeckten das Waffenhaus.** Sie sammeln sich davor, und Zeichen und Männer fingen jeden Klick ab. Steht der gewählte Trupp allein in der Auswahl vor einem eigenen Gebäude, wählt der nächste Klick (oder Fingertipp) das Gebäude, der übernächste wieder den Trupp (`Match.pickNext`, `ui-behind-squad.test.ts`). Der Sammelplatz blieb, weil er zu den Spielregeln gehört. Mit Umschalt oder "Mehrere" ändert sich nichts.
- **Der Rat zu den Märkten verdrängte "Sammle ein Heer"** genau dann, wenn nach dem Frieden der erste Angriff kommt. Beim letzten Schritt wartet er jetzt, bis ein Heer steht und niemand hungert, und hat dann seine zwei Minuten (`Guide.isInDanger`, `ui-guide-rights.test.ts`). In den Schritten davor kommt er wie bisher sofort. Wer lädt, während er noch wartet, bekommt ihn nicht mehr.
- **Nicht geändert, weil so entworfen:** Ziffer 1 bis 3 zeigt die Gruppe auch, ein Klick in die Karte springt nur, das Tempo steht nicht im Spielstand, eine Datei enthält die Einführung nicht.
- **Nicht geändert, weil Tests den Text festlegen:** "Wasser fehlt" neben "Wasser für dein Volk +5", wenn nur manche Häuser trocken sind (`ui-folk.test.ts`, `ui-mood-panel.test.ts`).

**Zu 11, Bildrate und Speicher:**

- **Zahlen** in `docs/demo.md`, "Bildrate und Speicher einer gewachsenen Partie".
- **Keine Stufe ohne Schatten gebaut.** Die gewachsene Partie hält 16,7 ms im Mittel auch auf der Intel UHD; nur eine von Hand vergrößerte Siedlung liegt fern 10 bis 22 % darüber. Die Stufe würde das beheben, `world-governor.test.ts` hält aber "Einfach" als niedrigste fest.
- **Gemessen ohne sichtbares Fenster,** um den Bildschirm des Nutzers nicht zu belegen. Ein Bildschirm mit 60 Hz ist deshalb nicht geprüft.

**Zu 11, Partielängen und Wackler:**

- **Partielängen** in `docs/demo.md`, "Partielängen mit Marktrechten auf beiden Landgrößen". Statt 10 Partien auf 256 Feldern je Stufe 120 Duelle und 480 Partien mit Spielprogrammen. Alle enden.
- **`walls.spec.ts:55` wackelt wegen des Tests, nicht wegen des Spiels.** Nach der Wahl von "Mauerturm" sitzt die Vorschau auf einem fertigen Stück, das Band lobt es. Der Test bewegt die Maus und liest sofort. Das Band wird aber nur alle 50 ms gezeichnet (`REDRAW_MS` in `hud.ts`), er liest also manchmal noch das alte Lob und klickt auf ein Stück im Bau. Das Spiel lehnt richtig ab ("Dieses Stück ist noch im Bau."), und der Stein sinkt nie. Behoben am 31.12.2026 mit Freigabe des Nutzers.
- **Belegt am 31.12.2026** mit Abschriften des Tests in Chrome: unverändert 7 von 7 grün; wartet die Abschrift vor der Mausbewegung auf das Lob der Startstelle, 3 von 3 rot; dieselbe Abschrift mit der Wartezeile unten 3 von 3 grün, der Test mit nur dieser Zeile ebenso.
- **Vorschlag, braucht Freigabe:** nach `await page.mouse.move(x + right, y);` die Zeile `await redrawn(page);` und vor dem Test:

```ts
/** Waits for a band that knows of the last move: it is drawn at most every 50 ms. */
const redrawn = (page: Page) =>
	page.evaluate(
		() =>
			new Promise<void>((done) => {
				const start = performance.now();
				const wait = () =>
					requestAnimationFrame(
						performance.now() - start > 50 ? () => done() : wait,
					);
				wait();
			}),
	);
```
