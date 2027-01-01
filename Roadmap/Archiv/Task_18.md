# Task_18: Forschungswege

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_18.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Spieler prägen jede Partie durch wenige, spürbare Entscheidungen.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_17 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskResearch`, `PhoneResearch`, `PhoneScribe` (Schreibstube), `PhoneMenu` ("Forschung" am Handy). Stufen, Texte und Sperrgründe: `docs/design/screens/SCREENS.md`, Abschnitt 3; Bedienung: `CONTROLS.md` 2.2 (Z8), 2.6 und 3.3.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Stufe 1 der Kriegskunst schaltet die Schmiede frei. Bis dahin war sie frei baubar (Task_10); Warenketten, Ausbildung und KI danach prüfen.
  - Handel Stufe 5 "Markttag" löst ein Ereignis aus, das erst Task_19 baut. Bis dahin bleibt die Stufe ohne volle Wirkung; Task_19 schließt sie ab.
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).

## Umfang

**Gehört dazu:**

- Drei Wege: Handel, Festungsbau, Kriegskunst, mit je fünf Stufen
- Auf Stufe 3 und 5 gilt eine von zwei Möglichkeiten
- Die Partie läuft bei offener Forschung weiter
- KI wählt passend zum Haus

**Gehört nicht dazu:**

- Dauerhafte Boni (Task_25)

## Umsetzungsschritte

**Research vorab:** abgeschlossen am 2026-12-31, verbindlicher Bauplan in [docs/research/Task_18-research.md](../../docs/research/Task_18-research.md). Regeln je Stufe in Abschnitt 5, Dateien und neue Tests je Schritt in Abschnitt 12. Jeder Schritt endet grün und mit aktueller Doku. Hochgeladen wird erst, wenn alle Stufen wirken.

- [x] 1. Fehlende Tafeln für den Computer ergänzen (Bedienung der Stufen, neue Bauten), `SCREENS.md` 3 und `CONTROLS.md` anpassen. Freigabe durch den Agenten, so gekennzeichnet.
- [x] 2. Kern: Marke in `Setup`, Forschungsblock im Spielstand, Datentabelle, Schreibstube, Befehl `RESEARCH`, Sperre der Schmiede.
- [x] 3. Computer, Grundform: Schreibstube und Schmiedekunst; Partiedauer und Siegquoten messen.
- [x] 4. Oberfläche: Start mit Forschung, Fenster (Z8), Taste N, Bauleiste, Einführung, "Erforschte Stufen", Modell der Schreibstube.
- [x] 5. Handel I: Marktordnung, Wechselstube, Stapelplatz.
- [x] 6. Krieg I: Marschordnung, Lanzenangriff und Spießwall.
- [x] 7. Festung I: Bauhütte, Fallgatter, Wassergraben.
- [x] 8. Handel II: Soldverträge, Zollrecht, Geleitrecht, Markttag.
- [x] 9. Krieg II: Einschließung, Rüstmeister, Feldlager.
- [x] 10. Festung II: Hurden, Zwinger, Vorwerk, Bergfried. Im Spiel erst zu erforschen, wenn das Fallgatter freigegeben ist.
- [x] 11. Computer wählt und nutzt die Wege seines Hauses und kommt mit allen fremden Stufen zurecht. "leicht" forscht noch nicht: Freigabe offen, siehe Notizen.
- [x] 12. Balance nach Messplan (Abschnitt 11), Werte festlegen, Screenshots vergleichen, ganze Suite, Doku, Task_19 anpassen. Erledigt am 2027-01-01 in zwei Teilen, verfehlte Ziele stehen in den Notizen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Ausgeschlossene Forschung lässt sich nicht starten, auch nicht per direktem Befehl.
- Vorteile wirken genau einmal.
- Was eine Stufe freischaltet, ist vorher gesperrt und danach nutzbar.
- Bei offenem Forschungsfenster laufen die Takte weiter.
- Speichern und Laden erhält den Forschungsstand, auch mitten in einer Forschung und mitten in der Wirkung jeder Stufe. `prove` nimmt den Stand an.
- Partien ohne Forschung und alte Spielstände laufen wortgleich wie vorher.
- Verkauf, Floß, Karren und Markttag bringen immer weniger als der kleinste Kaufpreis, die Wechselstube kostet nie weniger.
- Jeder Markt und jede Burg bleibt trotz Graben, Zwinger und Vorwerk für beide Seiten erreichbar.
- Jede Partie endet, auch mit einer Besatzung im Bergfried. Eine Burg mit 0 Lebenspunkten und Besatzung wird weiter angegriffen.
- Bauen mit Münzen und sofort Abbrechen stellt Waren und Münzen genau wieder her.
- Das Fallgatter verletzt im Burgfrieden niemanden.
- Der Computer spart nie auf eine gesperrte Schmiede.
- Die Auswertung passt bei 1280 x 720 auch mit "Erforschte Stufen" ohne Rollen.
- Nativ und WebAssembly stimmen in einer Partie mit Forschung überein.

Orakel mit Zahlen je Stufe: Bauplan, Abschnitt 5. Bestehende Tests bleiben unverändert (Abschnitt 14).

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Kein Weg gewinnt im KI-Vergleich mehr als 60 %.
- Jede Stufe verändert eine Spielweise und nicht nur einen Prozentwert.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Entschieden (Nutzer, 2026-12-23): drei Wege, je fünf Stufen, Wahl auf Stufe 3 und 5, Partie läuft weiter.
- Namen und Wirkungen der Stufen, eine Forschung zugleich und M über der Forschung sind mit dem Gesamtentwurf abgenommen, aber nicht einzeln besprochen. Kosten und Dauern sind Startwerte. Muss eine Wirkung geändert werden, den Nutzer fragen.
- **Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen:** der ganze Bauplan. Namen und Texte aus `SCREENS.md` 3.1 bleiben wörtlich, eine Zeile "So geht es" ergänzt sie. Kosten 40/70/110/150/200 Münzen, Dauern 1:00 bis 3:00, weil 1100 Münzen je Weg das übliche Einkommen übersteigen.
- **Offen für den Nutzer** (Einzelheiten im Bauplan, Abschnitt 13; der Bau wartet nicht, im Abschlussbericht nennen):
  1. Zollrecht: zahlen neutrale Kaufleute statt fast nur des Gegners?
  2. Geleitrecht: führt es Karren über Land ein?
  3. Marschordnung, Rüstmeister, Hurden: Der Kern ist heute schon frei. Darüber hinausgehen (Plan) oder die freie Wirkung sperren?
  4. Zwinger: Nur eigene Leute steigen hinüber.
  5. Bergfried: "Tor gefallen" heißt Burg bei 0 Lebenspunkten, ein Burgtor zum Einreißen gibt es nicht.
  6. Schmiedekunst sperrt auch Schildknechte und Ritter zu Pferd.
  7. Kosten und Dauern etwa halbiert.
- **Nur mit Freigabe, nicht nötig:** `KEY_IDS` auf 31 Einträge, eine Zeile in `tests/support/state.ts`, Forschung in jeder Partie (8 Rust-Tests).

## Notizen zu diesem Task

- **Aus Task_10 (2026-12-27):** Spielraum für Boni am Handel: Floßpreis höchstens +9 %, Kaufnachlass höchstens 8 %. Darüber entsteht Gewinn aus bloßem Handel (`docs/research/Task_10-economy.md`).

- **Aus Task_15 (2026-12-29):** Der Bedarf des Computers steht als Stufenliste in `crates/sim/src/steward.rs` (`needs`). Forschung dort als eigene Stufe einordnen und danach Siegquoten und frühen Überfall neu messen.

- **Aus Task_17 (2026-12-31):**
  - **Spielstand:** Dateien und Stände älterer Fassungen werden nachgerechnet (`Sim::prove`). Alles, was den Verlauf ändert, muss deshalb als Befehl laufen oder in `Setup` stehen (`crates/sim/src/save.rs`). `FORMAT` nur erhöhen, wenn sich Kopf, `Setup` oder Befehlsliste ändern (`docs/architecture.md`).
  - **Auswertung:** Die Zeile "Marktrechte am Ende" ist die letzte der Tabelle, bei 1280 x 720 ist kein Platz mehr übrig. "Erforschte Stufen" braucht also Platz; `end-panel.spec.ts` verlangt, dass alles ohne Rollen passt.
  - **Computer:** Er kämpft jetzt auch um Märkte und behält dafür 4 bereite Trupps daheim (`claims.rs`). Stufen, die Heer oder Mauern stärken, auch mit `rights_balance.rs` messen.
  - **Freie Bewohner sind im Probespiel der Engpass,** nicht Waren. Eine Schreibstube, die Leute bindet, verschärft das.

- **Aus der Erkundung (2026-12-31):**
  - **Forschung nur mit Marke:** Die Startseite schaltet sie ein, alte Tests und Spielstände laufen ohne. Eigenes Feld in `Sim`, nicht in `Lineup`. `FORMAT` bleibt 1.
  - **Neue Gebäudeart:** `Memory.rests` (`steward.rs`) auf 22 Arten fest lassen, sonst sind alte Spielstände unlesbar.
  - **`Kind::ALL` nicht erweitern:** Neue Arten in eine zweite Liste, sonst fallen `land_size`, `town` und `trade_layout` (in einer Kopie nachgewiesen).
  - **Gegenprüfung des Bauplans:** Was falsch war, steht dort in Abschnitt 16. Vor F2, F4, F5a, H1, H4 und K4 lesen.
  - **Schreiber bekommen während einer Forschung Vorrang,** sonst arbeitet dort nie jemand.
  - **Schmiede:** `for_answer` und `missing_for_answer` anpassen, sonst rüstet der Computer nicht. Ganz ohne Schmiede dauern Partien auf "schwer" im Median 49 statt 37 Minuten.
  - **Grenze des 60-%-Vergleichs:** Der Computer nutzt Zwinger, Hurden, Bergfried, Vorwerk, Rüstmeister und Einschließung nicht. Sie werden in festen Szenen geprüft und so berichtet.
  - **Umgebung:** Playwright findet seinen Browser nicht (1260 gesucht, 1259 da). Ohne Download läuft nur `E2E_CHANNEL=chrome` mit `--project=chromium`. `scripts/build-sim.mjs` scheitert bei gesetztem `CARGO_TARGET_DIR`.
  - `docs/media/social-preview.jpg` gehört einer anderen Sitzung, nicht anfassen.

- **Aus Schritt 2, Kern (2026-12-31):**
  - **Einstieg:** `docs/architecture.md`, "Simulation: Forschung". Wirkungen fragen nur `Sim::has`.
  - **Befehle späterer Stufen** sind schon nummeriert und gesperrt (`ORDERS` in `research.rs`). Wer eine Stufe baut, ergänzt nur den Zweig in `execute` (`sim.rs`).
  - **`Kind::Camp` fehlt noch,** kommt mit K4 hinter `Scriptorium` in `ids!` (`later`). Dann ändert sich `sim_research_definitions` (Zahl der neuen Arten steht im Kopf).
  - **Gründe und Ereignisse** ab `NotReady` und `EncirclementBegins` hängt der Schritt an, der sie braucht, in der Reihenfolge des Bauplans.
  - **Computer:** baut in Partien mit Forschung noch keine Schreibstube und bekommt keine Schmiede. Bis Schritt 3 sind solche Partien nicht ausgewogen.
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Eine unbeschäftigte Schreibstube meldet keinen Mangel an Leuten. Von mehreren zählt die älteste fertige. Der Forschungsstand des Gegners geht erst nach dem Ende an die Anzeige.

- **Aus Schritt 3, Computer (2026-12-31):**
  - **Einstieg:** `scholar.rs`, `docs/architecture.md`, "Simulation: Forschung". Messwerte in `docs/demo.md`, Vergleich der Schreiber und verbrauchte Startwerte im Bauplan, Abschnitt 17. Neue Messungen ab 1809000.
  - **Schreiber:** Zwei mit Vorrang schaden der Wirtschaft nicht messbar, der Bau der Schreibstube kostet. Zu früh gebaut wirft sie auch den Spieler weit zurück. Die Einführung (Schritt 4) sollte sie erst nach der Eisenmine empfehlen.
  - **Offen für Schritt 12:** Der Schmied unter den Spielprogrammen gewinnt auf "schwer" mit Forschung 61 statt 72 % (Fehler 6 Punkte, auf anderen Ländern 3 Punkte besser). Mit mehr Ländern nachmessen.
  - **Offen für Schritt 4:** Der Plan des Computers (`?steward=1`) nennt den Grund `study` schon, Art 22 kennt `decode.ts` noch nicht. Der dauerhafte Vergleich nativ gegen WebAssembly mit Forschung (`research-determinism.spec.ts`) fehlt noch.
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Schreibstube nach der ersten Eisenmine (Stufe 43 statt 41); "leicht" forscht bis Schritt 11 nichts; vor der Schmiedekunst gilt eine Antwort, die eine Schmiede braucht, als keine; Ruhezeit der Schreibstube im Forschungsblock.

- **Aus Schritt 4, Oberfläche (2026-12-31):**
  - **Nicht hochladen.** Partien der Startseite beginnen mit Forschung, aber nur die Schmiedekunst wirkt. Die übrigen 20 Möglichkeiten stehen auf "Kommt noch" und lassen sich nicht beginnen. Es fehlen Schritt 5 bis 12.
  - **Einstieg:** `docs/architecture.md`, "Oberfläche: Forschung". Wer eine Stufe baut, trägt sie in `BUILT_ADVANCES` (`src/ui/research.ts`) ein, sonst bleibt sie gesperrt.
  - **Einstellungen sind voll:** Die Zeile "Forschung" passt bei 1280 x 720 nur noch unter "Karte". Eine weitere Taste braucht ein neues Layout.
  - **Fokus:** Beim Neuzeichnen kann aus dem Knopf mit Fokus ein anderer werden. Merkmale vorher lesen (`hud.ts`).
  - **Offen für Schritt 12:** Die Einführung rät nach dem ersten Trupp zur Schreibstube, wie im Bauplan. Schritt 3 empfiehlt sie erst nach der Eisengrube; der Rat nennt die Eisengrube nicht. Prüfen, ob das Anfänger zurückwirft. Bildzeit mit Schreibstube auf der Intel UHD nicht gemessen.
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** "Kommt noch" für fehlende Stufen; Rat zur Forschung zählt nicht als Schritt; eine andere Auflage aus der Kopfzeile schließt die Forschung; Meldungen bleiben über dem Fenster sichtbar; Bilder der Vorschau sind Gebäudebilder statt Szenen; Taste N steht unter "Karte".

- **Aus der Gegenprüfung nach Schritt 4 (2026-12-31):**
  - **Behoben:** Forschungsfenster nahm keine Mausklicks an; gehaltene Eingabe gab Münzen aus; Fehdebrief kam unter dem Fenster unbemerkt an; "Burg" ragte mit drei Gruppen bei 1280 x 720 aus dem Bild; Meldungen verdeckten den Titel; schnelles Drücken meldete eine Ablehnung; `load` nahm eine Schmiede ohne Schmiedekunst an.
  - **Neue Fenster immer mit echten Mausklicks auf Koordinaten prüfen** (`research-mouse.spec.ts`). Tasten und `focus()` merken fehlende `pointer-events` nicht.
  - **Bewusst gelassen:** Die Simulation nimmt den Befehl auch für noch nicht gebaute Stufen an, bis Schritt 5 bis 10 sie bauen (Tests und Messungen brauchen das, die Oberfläche sperrt). Die Taste "Forschung" steht auch in Partien ohne Forschung in den Einstellungen, weil diese für alle Partien gelten.

- **Aus Schritt 5, Handel I (2026-12-31):**
  - **Einstieg:** `trade_rights.rs`, `docs/architecture.md`, "Simulation: Forschung" und "Oberfläche: Forschung". Noch immer nicht hochladen: 17 Möglichkeiten stehen auf "Kommt noch".
  - **Neue Bauten (Schritt 7, 10):** Preis über `bill`, `settle` und `refund_of`, in der Oberfläche über `Match.costBlock`. Sonst gilt die Wechselstube dort nicht, oder Abbrechen gibt falsche Waren zurück.
  - **Handel II (Schritt 8):** Neuer Teilblock im Spielstand mit -4 (-3 belegt Schritt 6). Zoll steht auf der Tafel der Anlegestelle neben dem Stapel, die Zeile ist bei 1280 x 720 schon fast voll.
  - **`Match` ohne `builtAdvances` kennt nur die Schmiedekunst.** `BUILT_ADVANCES` gibt `app.ts` hinein, weil `ui-research.test.ts` ("say so and cannot be begun") die Marktordnung ohne Angabe als noch nicht gebaut erwartet.
  - **`npm run format:sim`** läuft über `scripts/format-sim.mjs`: `cargo fmt` scheitert unter Windows an der Zahl der Testdateien.
  - **Computer** nutzt die drei Stufen noch nicht (Schritt 11). Bildzeit mit Stapeln auf der Intel UHD nicht gemessen (Schritt 12).
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Zwei Waren je ein Floß, die zweite rückt nach; ein neuer Vermerk beginnt mit Preis in Ruhe und Vorrat von jetzt; die zweite Ware übernimmt den Rest der ersten; eine dritte ersetzt die erste; das Forschungsfenster öffnet mit Einführung weiter auf der Schmiedekunst.

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

- **Aus Schritt 6, Krieg I (2027-01-01):**
  - **Einstieg:** `field_craft.rs`, `docs/architecture.md`, "Simulation: Forschung" und "Oberfläche: Forschung". Noch immer nicht hochladen: 14 Möglichkeiten stehen auf "Kommt noch".
  - **Spielstand:** Der nächste freie Teilblock beginnt mit -4 (seit Schritt 7 mit -5).
  - **Fallgatter (Schritt 7):** `research.spec.ts` erwartet dort "Diese Kunst ist noch nicht im Spiel." Sobald F2 in `BUILT_ADVANCES` steht, wird dieser bestehende Test rot. Vorher Freigabe einholen, ihn auf eine noch fehlende Stufe umzustellen.
  - **Trupps auflösen oder Plätze neu vergeben** (Schritt 8, 9): `forget_charges` aufrufen, sonst bleibt ein Lanzenangriff ohne Trupp stehen und `load` lehnt den Stand ab.
  - **Spießwall:** Hilft klar gegen Reiter in Linie, gegen den Keil nur, wenn die Schützen mindestens 5 Felder dahinter stehen. In Schritt 12 mit messen.
  - **Computer** nutzt die drei Stufen noch nicht (Schritt 11).
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Einzelheiten stehen im Bauplan, Abschnitt 5.3, unter K2, K3a und K3b. Anläufe zeigt das Spiel nur bei eigenen Trupps.

- **Aus Schritt 7, Festung I (2027-01-01):**
  - **Freigabe offen:** `tests/e2e/research.spec.ts` (Zeile 108) erwartet am Fallgatter "Diese Kunst ist noch nicht im Spiel." Ohne Freigabe blieb der Test unverändert und `portcullis` fehlt in `BUILT_ADVANCES`. Der Wassergraben setzt das Fallgatter voraus, im Spiel ist also nur die Bauhütte zu erforschen. Nach der Freigabe: den Test auf eine noch fehlende Stufe umstellen, `"portcullis"` eintragen, fertig.
  - **Einstieg:** `strongholds.rs`, `ui/strongholds.ts`, `world/moat-view.ts`, `docs/architecture.md`. Der nächste freie Teilblock im Spielstand beginnt mit -5.
  - **Weitere Linien (Zwinger, Schritt 10):** `LINES`, `LineKind::ALL`, `WALL_PARTS` und `ALL_REASONS` dürfen nicht wachsen, sonst ändern sich Partien ohne Forschung. Vorbild ist der Graben: eigene Nummer, `plan_course`, `EVERY_LINE`. Neue Gründe für Linien nimmt `lineReason` in `decode.ts` aus `RESEARCH_REASONS`.
  - **Wege suchen:** Wer für Trupps oder Gerät Wege sucht, ruft vorher `look_as` oder `look_with`, sonst fahren Leitern durch das Wasser.
  - **Computer (Schritt 11):** nutzt keine der drei Stufen. Sein Fallgatter hätte in der Welt noch keine Fallbewegung, `sim_strongholds` nennt nur eigene Tore.
  - **Wackliger Test:** `saves-page-end.test.ts` wartet feste 40 ms und fällt in der vollen Suite unter Last gelegentlich um, auch auf dem Stand vor diesem Schritt (`17a2f32`). Mit `npx vitest run --maxWorkers=4` lief alles grün.
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Einzelheiten stehen im Bauplan, Abschnitt 5.2, unter F1, F2 und F3a.

- **Aus Schritt 8, Handel II (2027-01-01):**
  - **Freigabe nötig, sonst bleibt `tests/e2e/research-trade.spec.ts` rot:** Zeile 164 bis 185 ("a landing takes two wares") erwartet, dass in der Partie aus `research_trade.rs` Stein nicht geladen ist. Diese Partie erforscht das Zollrecht; seit es wirkt, erreicht sie ihren Speicherpunkt 25 s früher und hat Stein geladen. Vorschlag: im Test die geladene zweite Ware zuerst abwählen. An der Simulation zu drehen, bis der Zufall wieder passt, wäre keine Lösung.
  - **Freigabe nötig für das Zollrecht im Spiel:** Zeile 255 derselben Datei erwartet dort "Kommt noch". Darum fehlt `tollRight` in `BUILT_ADVANCES`. Mit Freigabe genügt dieser eine Eintrag; die Bedienung ist geprüft (`research-commerce.spec.ts`).
  - **Einstieg:** `commerce.rs`, `ui/commerce.ts`, `world/traders.ts`, `docs/architecture.md`. Der nächste freie Teilblock im Spielstand beginnt mit -6.
  - **Einschließung (Schritt 9):** Karren und Flöße mit Geleitrecht müssen trotz K5b fahren, auch das Orakel dazu fehlt noch.
  - **Söldner (Schritt 9, 10):** Wer Soldaten zählt (Besatzung, Rüstmeister), entscheidet zwischen "aus dem Volk" und "alle". Auffüllen ist für ihre Trupps gesperrt.
  - **Markttag (Task_19):** Händler und Gäste fehlen noch, die Vorschau nennt nur, was gilt.
  - **Computer (Schritt 11):** nutzt keine der vier Stufen.
  - **Der Grund `NotReady`** heißt jetzt "Das ist noch nicht wieder bereit.", weil ihn auch Waffenhaus und Markttag geben.
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Einzelheiten stehen im Bauplan, Abschnitt 5.1, und in `SCREENS.md` 23.2.

- **Aus Schritt 9, Krieg II (2027-01-01):**
  - **Committet** zusammen mit Schritt 8 und 10 (`2b59db4`). Der rote Test aus Schritt 8 (`research-trade.spec.ts`, Zeile 185) braucht weiter Freigabe.
  - **Einstieg:** `blockade.rs`, `camp.rs`, `ui/camp.ts`, `ui/campaign.ts`, `docs/architecture.md`. Der nächste freie Teilblock im Spielstand beginnt mit -7.
  - **Vorwerk (Schritt 10):** kann Vorschau und Auftragsreihe des Lagers mitnutzen (`CampWork`, `.azs-research-orders`, `Match.placing`).
  - **Zuflucht:** Rückzug, Flucht, Heilung und Moral fragen `camp.rs`. Wer dort die Burg direkt abfragt, übergeht das Lager.
  - **Söldner** zählen beim Rüstmeister als Hände mit.
  - **Einschließung gemessen:** -84 bis -88 % Holz und Nahrung mit offenen Außenlagern, siehe Bauplan K5b.
  - **Computer (Schritt 11):** nutzt keine der drei Stufen und wehrt sich noch nicht gezielt gegen einen Ring.
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Einzelheiten stehen im Bauplan, Abschnitt 5.3 und 6.3, und in `SCREENS.md` 23.2.

- **Aus Schritt 10, Festung II (2027-01-01):**
  - **Drei Freigaben offen, sonst stehen zwei Stufen weiter auf "Kommt noch":** `research-trade.spec.ts` Zeile 185 (rot: erwartet 2, erhalten 0) und Zeile 255 (Zollrecht), `research.spec.ts` Zeile 108 (Fallgatter). Danach `"portcullis"` und `"tollRight"` in `BUILT_ADVANCES` eintragen.
  - **Folge im Spiel:** Zwinger, Hurden, Bergfried und Vorwerk setzen das Fallgatter voraus. Bis zur Freigabe sind sie nur in geladenen Partien zu sehen.
  - **Einstieg:** `bastions.rs`, `ui/bastions.ts`, `ui/squad-work.ts`, `world/bastions.ts`, `docs/architecture.md`. Der nächste freie Teilblock im Spielstand beginnt mit -8.
  - **Szenen für Browser-Tests** brauchen einen Computergegner (`difficulty`), sonst speichert die Seite nicht, ohne etwas zu melden.
  - **Computer (Schritt 11):** nutzt keine der vier Stufen und soll es laut Bauplan auch nicht. Als Gegner geprüft bei Zwinger, Bergfried und Vorwerk (Tests `research_outwall`, `research_keep`, `research_outwork`), bei Hurden nicht eigens.
  - **Balance (Schritt 12):** Wirkung der vier Stufen auf Siegquoten nicht gemessen, Bildzeit auf der Intel UHD auch nicht.
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Einzelheiten stehen im Bauplan, Abschnitt 5.2, unter F3b, F4, F5a und F5b, und in `SCREENS.md` 23.2.

- **Aus der Gegenprüfung der Schritte 5 bis 10 (2027-01-01):**
  - **Behoben, je mit Test:** Laden und jede Änderung an Mauern konnten fertigen Graben neben einem Tor löschen (`research_driveways.rs`); ein abgewählter Karren machte Spielstände bis zu 0,9 s lang ungültig (`research_carts.rs`); ein Vorwerk mit einem blockierten Stück gab beim Abriss alles zurück (`research_outwork.rs`); die Tafel der umstellten Marktburg mit Besatzung ragte unter "Karte" und "Burg" (`research-bastions.spec.ts`).
  - **Ebenfalls behoben:** Ein neuer Vermerk, der gleich von Verkaufen auf Kaufen wechselt, rundet die Grenze neu (`ui-preset-turn.test.ts`). Eine selbst gewählte Grenze bleibt, das verlangt ein bestehender Test. Der Text zum Markttag verspricht keine Händler und Gäste mehr, Task_19 ergänzt sie.
  - **Weiter offen:** die drei Freigaben aus Schritt 10. Ohne sie bleibt `research-trade.spec.ts` rot.
  - **Behoben in Schritt 12, wackelte:** `saves.spec.ts` ("goes on after the page was loaded anew") fällt manchmal um eine Münze um. Er liest die Waren sofort nach dem Anhalten, die Anzeige zieht binnen 100 ms nach. Der Spielstand stimmt. Auf `d93ceb6` 12 von 12 grün, mit Schritt 8 bis 10 rund jeder sechste Lauf rot; ob es vorher auch vorkam, ist offen.
  - **Behoben in Schritt 12:** Wird ein Vorwerk oder eine Hurde mit Münzen statt Stein oder Holz bezahlt und im Bau abgerissen, nennt die Rückfrage Waren, zurück kommen richtig die Münzen. Der Anteil hängt an der Id des Baus, die `sim_bastions` nicht liefert.

- **Aus Schritt 11, Computer (2027-01-01):**
  - **Einstieg:** `scholar.rs` (was er erforscht), `practice.rs` (was er damit tut), `breaks_out` gegen einen Ring, `world/grates.ts`; `docs/architecture.md`, "Simulation: Forschung". Der nächste freie Teilblock im Spielstand beginnt weiter mit -8, Schritt 11 brauchte keinen.
  - **Freigabe offen, vierte Stelle:** Die Spalte "leicht" im Bauplan widerspricht `the_easy_one_studies_nothing_and_builds_no_desk` (`research_opponent.rs`). Test unverändert, "leicht" forscht nicht.
  - **Für die Balance (Schritt 12):** Auf "mittel" gewinnt mit Forschung Garbenau nur 33 und Binsenfurt 69 % (je 120 Partien, Zufallsfehler 4,6 Punkte). Feldlager, Markttag und Fallgatter nutzt der Computer fast nie. Zahlen im Bauplan, Abschnitt 7 und 17. Startwerte ab 1810000.
  - **Zählen statt glauben:** `uses_report` in `research_practice.rs` zeigt je Haus, welche Stufen er erreicht und nutzt. Ohne ihn wäre nicht aufgefallen, dass Binsenfurt ohne Markt nie zum Handel kam.
  - **Zwei Computer lassen sich nicht nachrechnen:** `Sim::prove` lehnt Partien mit `rival` ab. Tests dazu brauchen einen `Builder` als Spieler.
  - **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Regeln im Bauplan, Abschnitt 7. Im Holztor des Computers fällt ein eigenes Gatter aus Pfählen und bleibt unten, bis er wieder öffnet.

- **Aus Schritt 12, Teil Balance (2027-01-01):**
  - **Annahmekriterium erfüllt, knapp:** stärkster Weg Krieg auf "schwer" 58,6 ± 1,6 %. Alle Zahlen in `docs/demo.md` ("Forschungswege im Vergleich"), Bewertung im Bauplan, Abschnitt 18.
  - **Verfehlt:** Soldverträge bleiben zu stark (80 %, wenn geschenkt). Kosten und Ruhezeit stehen in committeten Tests; wer sie ändern will, braucht eine Freigabe.
  - **Entscheidung nötig:** Bergfried schadet beim Warten auf Entsatz. Einschließung wirkt auf "Halten" mit Außenlagern unter dem geforderten Drittel, die Abhilfe widerspricht einem bestehenden Test.
  - **Geklärt:** Der Schmied hat auf "schwer" keinen Nachteil (-1,2 ± 2,5). Zwei Schreiber schaden nicht. Die Einführung nennt jetzt die Eisengrube zuerst; ein eigener Schritt dafür bräuchte eine Teständerung.
  - **Weiter offen:** die vier Freigaben von oben.
  - **Unter Last wackelt** `guide.spec.ts` (Finger): mit sechs Messfäden nebenher in die Zeitgrenze gelaufen, allein grün.

- **Aus Schritt 12, Teil Oberfläche (2027-01-01):**
  - **Abriss mit Münzen:** Die Rückfrage nennt jetzt auch bei Hurden und Vorwerk im Bau die Münzen (`shown_share` in `bastions.rs`, Tests `research_shown_refund`, `ui-demolish-coins`).
  - **Ursache des wackligen Tests in `saves.spec.ts`:** Nach dem Anhalten zeigte die Kopfzeile noch einen Stand von vorher, bis das nächste Bild kam. Jetzt zeichnet sie beim Anhalten sofort (`Match.onHalted`, Test `halted-display.spec.ts`). Danach 20 von 20 Läufen grün, der Test ist unverändert.
  - **Bilder:** ein Unterschied behoben (Zeilenumbruch an der besetzten Marktburg bei 1440 x 900), übrige Begründungen in `SCREENS.md` 23.4.
  - **Bildzeit:** Intel UHD fern 15,3 → 15,9 ms im Mittel, `docs/demo.md`. Offen: Auf der RTX dauern mit allen neuen Bauten ein bis drei Bilder je halbe Minute 55 bis 73 ms, die Ursache ist nicht untersucht.
  - **Einführung nach dem Frieden:** `guide.spec.ts` war mit der Maus schon auf `111c307` rot (2 von 2). Der Rat zur Schreibstube stand noch, als Sturmhut die Burg bestürmte; der Rat zur Fehde kam erst bei Hunger. Jetzt geht nach dem Ende des Friedens das Heer vor, bis fünf Trupps stehen (`ui-guide-feud.test.ts`, vom Agenten entschieden, Auftrag vom 2026-12-25). Danach 4 von 4 grün, der Test ist unverändert.
  - **Nach jeder Änderung an `crates/sim/src`, auch durch `format:sim`, neu bauen:** Die Regelsumme entsteht aus dem Quelltext. Sonst lehnt die Seite die Spielstände aus den Rust-Tests ab ("Die Partie wurde unterbrochen.").
  - **Große Stadt messen:** Ein alter Spielstand lädt erst, wenn Regelsumme und Blocksumme angepasst sind (`save.rs`, `rules`), und nur ohne Forschung; die Forschung kommt danach im Programm dazu.

- **Aus der Gegenprüfung nach Schritt 12 (2027-01-01):**
  - **Behoben, je mit Test:** Der eingeschlossene Computer ließ seine Burg einreißen, während alle Trupps am Ring kämpften (`research_sally.rs`); sein Graben bestand meist aus einzelnen Feldern, und er zahlte dafür auch ohne Platz (`research_ditch.rs`); sein Fallgatter blieb unten, solange ein Feind in 14 Feldern stand; der Rat zur Schreibstube verlangte eine Eisengrube, die schon stand (`ui-guide-iron-mine.test.ts`).
  - **Wege neu gemessen**, weil sich das Verhalten des Computers änderte: Krieg auf "schwer" 57,7 ± 1,1 %, das Kriterium hält. Handel hat zwei ungleiche Zweige, mit Söldnern 56 und 52 %, mit Markttag 44 und 43 %. Zahlen in `docs/demo.md`, Bewertung im Bauplan, Abschnitt 19. Neue Startwerte ab 1815000.
  - **Weiter ungünstig:** Garbenau auf "mittel" 34 %, Binsenfurt 60 und 62 %, Quendelstein mit Forschung schwächer als ohne. Mehr ginge nur über die Reihenfolge je Haus, und die steht in `research_practice.rs`: Freigabe nötig.
  - **Freigaben:** unverändert offen (die vier Teststellen, Werte von Soldverträgen und Bergfried, Außenlager bei der Einschließung, eigener Schritt "Eisengrube").

- **Erster Prüflauf auf GitHub (2027-01-01, Lauf 53172415049): 6 von 209 Browser-Tests rot, Demo nicht aktualisiert.**
  - Vier Layout-Fehler: Mauertafel lag bei 1280 x 720 über "Karte" und "Burg", Nachrichten über der Zeile der Schreibstube, weil Texte auf Linux breiter laufen. Behoben in `wall.css` und `research.css`, lokal mit breiteren Buchstaben nachgestellt.
  - Zwei in `guide.spec.ts`: Im Frieden zeigt die Einführung nach dem ersten Trupp gewollt den "Rat für die Forschung" (`ui-guide-feud.test.ts`), der Test wartet aber auf "Rat für die Fehde". Der kommt so erst bei 9:02 statt 5:43, der Trupp marschiert zu spät los und fällt auf langsamen Rechnern vor dem Ziel. Eine Kopie, die beide Räte annimmt, ist ohne GPU 2 von 2 grün. Vom Nutzer freigegeben ("Ja") und geändert.
  - Zweiter Lauf 53186372394: 208 von 209 in Ordnung, rot nur die Einführung mit dem Finger. Echter Fehler im Spiel: Eine Kampfmeldung kurz nach dem Schlusssatz der Einführung verdrängte ihn für immer. `News.advise` bringt ungelesenen Rat jetzt zurück (`ui-news-advice.test.ts`).

- **Freigaben des Nutzers (2027-01-01):** Auf die Frage nach drei Teststellen "Ja, anpassen und danach hochladen", auf die Frage nach `ui-commerce.test.ts` "Ja, anpassen". Damit erledigt: `research-trade.spec.ts` (geladenen Stein zuerst abwählen; vor dem Mauerbau noch einmal abwählen, dafür eigene Freigabe "Ja, ergänzen", weil der Test ohne GPU sonst jedes Mal rot war; Zollrecht wird wie die anderen Handelsstufen geprüft), `research.spec.ts` Zeile 108 (am Fallgatter jetzt "Erforsche zuerst Stufe 1.") und `ui-commerce.test.ts` (Zollrecht ist freigeschaltet). Alle 21 Möglichkeiten stehen in `BUILT_ADVANCES`. Ältere Notizen oben, die diese Freigaben noch als offen nennen, sind damit überholt. **Nicht** freigegeben und unverändert: "leicht" forscht nicht, Werte von Soldverträgen und Bergfried, Außenlager bei der Einschließung, Reihenfolge je Haus, eigener Schritt "Eisengrube".

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [x] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [x] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

- **Umgesetzt (und Abweichungen vom Plan):** Drei Wege mit zusammen 21 Möglichkeiten auf je fünf Stufen, alle im Spiel zu erforschen. Regeln und Werte im Bauplan `docs/research/Task_18-research.md`, Aufbau in `docs/architecture.md` ("Simulation: Forschung", "Oberfläche: Forschung"). Der Computer geht auf "mittel" und "schwer" den Weg seines Hauses, "leicht" forscht nicht, weil ein bestehender Test das verlangt. Partien ohne Forschung laufen wortgleich wie vorher.
- **Belege:** Rust 1233 und Vitest 2431 grün. Stärkster Weg ist Krieg auf "schwer" mit 57,7 ± 1,1 %, die Grenze von 60 % hält. Zahlen in `docs/demo.md` ("Forschungswege im Vergleich").
- **Veröffentlicht:** 2027-01-01, Commit `374f3f5`, Lauf 53193190339 (208 Browser-Tests grün, 1 wie vorgesehen übersprungen, Firefox und WebKit grün). Zwei Läufe davor waren rot und haben die Demo nicht verändert. Danach auf https://sphaerox.github.io/auenzwist/ angespielt (1440 x 900, WebGPU): Schreibstube gebaut, Bauhütte erforscht, Fallgatter begonnen, gespeichert, neu geladen und fortgesetzt, keine Fehler in der Konsole.
- **Learnings & Stolpersteine:**
  - Eine Stufe, die nach außen wirkt, ändert auch aufgezeichnete Partien anderer Tests. Seit das Zollrecht wirkt, hat die Partie aus `research_trade.rs` andere Waren geladen, und ein Browser-Test passte nicht mehr. Nach jeder neuen Wirkung alle Forschungstests laufen lassen.
  - Browser-Tests, in denen Träger oder Händler nebenher Waren bewegen, hängen vom Tempo des Rechners ab. Mit GPU grün sagt nichts über GitHub: immer auch `E2E_SOFTWARE=1`.
  - Gemittelte Siegquoten verdecken schwache Zweige. Handel mit Söldnern gewinnt 56 und 52 %, mit Markttag 44 und 43 %. Zweige getrennt messen.
  - Dass der Computer eine Stufe erforscht, heißt nicht, dass er sie nutzt. `uses_report` in `research_practice.rs` zählt das.
  - Die unabhängigen Gegenprüfungen fanden Fehler, die alle Tests übersahen, zum Beispiel einen eingeschlossenen Computer, der seine Burg einreißen ließ.
  - Texte laufen auf Linux etwas breiter. Was hier auf den Pixel passt, ist auf GitHub zu eng (`docs/testing.md` sagt, wie man es lokal nachstellt).
  - Einen roten Test erst nachspielen und mitschreiben lassen. So fiel auf, dass der Rat zur Forschung den Ablauf der Einführung verschob und dass eine Kampfmeldung den Schlusssatz für immer verdrängte.
  - Nach jeder Änderung an `crates/sim/src` neu bauen, sonst lehnt die Seite die Spielstände aus den Rust-Tests ab.
- **Wichtige Entscheidungen und ihre Gründe:**
  - Forschung hängt an einer Marke der Partie (`Sim::with_research`), damit alte Tests, Aufzeichnungen und Spielstände gültig bleiben.
  - `BUILT_ADVANCES` sperrt, was noch nichts bewirkt. Niemand soll für etwas ohne Wirkung zahlen.
  - Spielentscheidungen hat der Agent getroffen (Auftrag vom 2026-12-25), siehe "Offene Fragen / Annahmen" und Bauplan, Abschnitt 13.
  - Browser-Tests laufen auf GitHub auf vier Rechnern, weil ihre Zahl von 131 auf 209 stieg (`docs/deployment.md`).
- **Offen, nur mit Freigabe des Nutzers zu ändern (Werte oder Reihenfolgen stehen in Tests):** Soldverträge sind zu stark (85 und 86 % Siege, wenn geschenkt). Der Bergfried schadet beim Warten auf Entsatz. Die Einschließung wirkt bei Außenlagern schwächer als geplant. Quendelstein ist mit Forschung schwächer als ohne. "leicht" forscht nicht. Markttag, Fallgatter und Wechselstube nutzt der Computer selten.
- **Offen, nicht untersucht:** Auf der RTX dauern mit allen neuen Bauten ein bis drei Bilder je halbe Minute 55 bis 73 ms. Zwinger, Hurden, Bergfried, Vorwerk, Rüstmeister, Einschließung und Spießwall nutzt der Computer nicht, sie sind nur in Szenen geprüft. In einem schmalen Fenster (rund 700 Pixel) überlappen die Stufen im Forschungsfenster; Ziel ist der Computer. Mit Menschen ist nichts davon erprobt.
- **Auswirkungen auf Folge-Tasks:** In Task_19 bis Task_25 unter "Aus Task_18" eingetragen, Übergreifendes in `Roadmap/README.md`.
- **Hinweise zu Tests und Befehlen:** Zuordnung in `docs/testing.md`. Einen Teil der Browser-Tests spielen: `E2E_SHARD=2/4`. Neue Startwerte ab 1815000, verbrauchte im Bauplan, Abschnitt 17 bis 19. Firefox startet auf dem Laptop nicht, diese Vergleiche prüft nur GitHub.
