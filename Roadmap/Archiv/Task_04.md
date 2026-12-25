# Task_04: Durchstich: Spielbare Karte auf GitHub Pages

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_04.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Jeder kann eine Adresse öffnen, eine kleine Flusskarte sehen und ein Gebäude setzen. Damit sind alle Schichten einmal verbunden.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_02 und Task_03 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskBuild`, `PhoneBuild` (Bauvorschau), `States` (Karten "Laden" und "Browser zu alt"), `Tokens`. Texte: `docs/design/screens/SCREENS.md`, Abschnitte 1, 8 und 10.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - GitHub Pages: 100 GB Datenverkehr pro Monat (weiche Grenze), veröffentlichte Seite höchstens 1 GB, Deployment höchstens 10 Minuten: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
  - Eigene HTTP-Header sind auf Pages nach bisherigem Stand nicht möglich. SharedArrayBuffer deshalb nicht voraussetzen; Daten per Transferable zwischen Worker und Anzeige übergeben.

## Umfang

**Gehört dazu:**

- Design-Tokens zentral im Code
- Simulation in Rust als WebAssembly in einem Web Worker, Anzeige in TypeScript im Hauptthread
- Kleine feste Karte, Gebäude setzen
- Mehrsprachigkeit über Sprachdateien vorbereiten, vorerst nur Deutsch ausliefern
- Automatisches Testen und Veröffentlichen per GitHub Actions
- Verständliche Meldung, falls weder WebGPU noch WebGL2 läuft

**Gehört nicht dazu:**

- Kartengenerator, Wirtschaft, Einheiten

## Umsetzungsschritte

1. Projektgerüst mit dem in `docs/architecture.md` vermerkten Befehl anlegen.
2. Tokens aus `docs/design/auenzwist-design-system/tokens.json` übernehmen, einschließlich der Werte aus Task_02 (Gefahrknopf, Fokusring, Abdunklung, kompakte Schrift, Übergänge, Icongrößen). Die Schriften Alegreya und Alegreya Sans mit dem Spiel ausliefern, nicht von fremden Servern laden; Lizenz prüfen und in `docs/assets.md` eintragen.
3. Rust-Crate `crates/sim` anlegen, nach WebAssembly bauen und im Worker laden.
4. Nachrichtenformat Worker/Anzeige typisiert festlegen.
5. Karte und Bauvorschau darstellen, Setzen als Befehl an den Worker schicken.
6. Alle Texte über Sprachschlüssel laden; Umschalter erst zeigen, wenn eine zweite Sprachdatei existiert.
7. Workflow für Prüfung und Pages anlegen, Basis-Pfad der Projektseite beachten.
8. Vor dem ersten Veröffentlichen beim Nutzer Repository-Namen, Sichtbarkeit und Lizenz erfragen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Tokens im Code stimmen mit den abgenommenen Werten überein.
- Setzen auf freiem Feld gelingt, auf Wasser und belegtem Feld nicht.
- Browser-Test setzt ein Gebäude, je einmal mit WebGPU und WebGL2.
- Jeder im Code verwendete Sprachschlüssel existiert in der deutschen Datei; fehlende Schlüssel lassen den Test scheitern.
- Eine Test-Sprachdatei lässt sich ohne Codeänderung ergänzen.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Die veröffentlichte Adresse lädt ohne Konsolenfehler.
- Der erste Download ist kleiner als 25 MB und wird im Build geprüft.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- GitHub-Konto, Repository-Name, Sichtbarkeit und Lizenz sind offen. Nichts ohne Zustimmung des Nutzers hochladen.
- Vor der ersten Veröffentlichung mit dem Nutzer klären: Impressum und Datenschutzhinweis (rechtlich nicht geprüft), Prüfung des Namens Auenzwist sowie der Häusernamen und Wappen.

## Notizen zu diesem Task

- **Erweitert zur spielbaren Demo (Nutzer, 2026-12-24):** "Fahre selbständig immer weiter fort bis ich stop sage oder die erste brauche Demo zum spielen gibt". Umfang, Regeln und vorläufige Ansichten stehen in `docs/demo.md`. Die Demo nimmt einfache Fassungen aus Task_05 bis Task_17 vorweg; diese Tasks bleiben offen und vertiefen sie.
- **Veröffentlichung zurückgestellt:** GitHub Pages, Repository-Name, Sichtbarkeit und Lizenz brauchen die Zustimmung des Nutzers. Bis dahin läuft die Demo nur lokal (`npm run dev`).
- **Laufzeit-Abhängigkeit:** Babylon.js 9.40.0 nach der Engine-Wahl aus Task_03. Schriften kommen aus `@fontsource/alegreya` und `@fontsource/alegreya-sans` (OFL).

- **Stand 2026-12-24:** Demo lokal spielbar, alle Prüfungen grün (534 TypeScript-Tests, 73 Rust-Tests, Browser-Test `demo`). Offen:
  - "mittel" und "schwer" dauern im Mittel 32 bis 42 statt 12 bis 25 Minuten, "schwer" ist sehr hart (Task_17).
  - Geschrumpfte Trupps lassen sich nicht auffüllen, zusammenlegen oder auflösen (Militär-Task).
  - Die 3D-Welt ist schlichter als die Entwürfe: kleine Burg ohne begehbaren Hof, Torbogen, Wappen über dem Tor, Bäume auf Feldern.
  - Die Rust-Tests entstanden überwiegend nach dem Code (Abweichung von TDD).
  - Vorläufige Ansichten aus `docs/demo.md` braucht der Nutzer noch zur Abnahme.

- **Weiterarbeit an der Demo (Nutzer, 2026-12-24):** Auf die Frage, ob zuerst Burg und 3D-Welt näher an die Entwürfe sollen: "Ja ich bin nicht daheim fahre solange fort". Reihenfolge: Ringburg mit Hof (größere Grundfläche), Dorf und Landschaft, dann Trupps auffüllen und zusammenlegen, dann Partielänge auf "mittel" und "schwer". Maßstab: `ingame.jpg` und Tafel DeskMain. Nicht committen, nicht veröffentlichen, keine neuen Abhängigkeiten.

- **Stand 2026-12-25 nach der Ausbaurunde:** Alle Prüfungen grün (643 TypeScript-Tests, 118 Rust-Tests, 2 Browser-Tests `demo`).
  - Erledigt: Trupps auffüllen (U), zusammenlegen (J), entlassen (Entf); Formationen mit Vor- und Nachteilen; gemeinsamer Marsch im Schritt des Langsamsten; neue Burg, Häuser, Bäume, Felder und Wege; Partien im Median deutlich kürzer (Zahlen in `docs/demo.md`); Baumenü in schmalen Fenstern lesbar.
  - Burggröße: vom Nutzer freigegeben und umgesetzt, siehe nächster Stand.
  - Bekannte Schwächen: Intel UHD je nach Ansicht 8 bis 13 % langsamer als Demo 1 (11 bis 17 ms im Median); "schwer" ist für Anfänger sehr hart; einzelne Partien dauern weit über eine Stunde; wer nur verteidigt, hält die Partie offen; Männer stehen im Gedränge dicht; Karren, Boote und Mühle aus den Entwürfen fehlen.
  - Noch vom Nutzer abzunehmen: Tafel "Mannstärke" und die übrigen vorläufigen Ansichten. Danach U, J und Entf in `docs/design/screens/CONTROLS.md` und im Design-Artefakt ergänzen.

- **Große Burg (Nutzer, 2026-12-25):** "Ja, Tests für die große Burg anpassen und dann fahre for, entscheidungen slebständig treffen". `CASTLE_SIZE` ist jetzt 8 (32 x 32 m).
  - Angepasst: `layout.rs` (Größe 8), Abstände in `building.rs` und `combat.rs` (rechnen mit `CASTLE_SIZE`). Zusätzlich `a_castle_without_a_shore_grows_all_the_same` in `opponent.rs`: Die Karte hatte mit der großen Burg doch ein Ufer, der Test stellt die Lage jetzt selbst her. Dieser fünfte Test war in der Frage an den Nutzer nicht genannt.

- **Stand 2026-12-25 nach der dritten Runde:** Alle Prüfungen grün (757 TypeScript-Tests, 142 Rust-Tests, 2 Browser-Tests `demo`).
  - Erledigt: große Burg mit passender Kamera, Auswahl, Brandstellen und eigener Ruine; Verfall beider Burgen ab Minute 40, keine Partie über 60 Minuten; Burg und Wachturm schießen ab der Außenmauer (vorher toter Winkel an den Ecken); mehr Abstand im Kampf; Boote, Ochsenkarren, Schiffsmühle, Weiden, natürliche Furt; Intel UHD in allen sechs gemessenen Ansichten 5 bis 13 % schneller als Demo 1.
  - Balance: Zahlen und Schwankung in `docs/demo.md`. "schwer" gewinnt der geübte Aufbauer in rund der Hälfte der Partien, mehr als ein Viertel davon dauert über 35 Minuten.
  - Offen: Trupps stehen in Felsen und zwischen Schafen (reine Anzeige); Kämpfe im Wald sind kaum zu sehen; auf 3 von 200 Karten bleibt ein einzelner Mann neben seinem Platz stehen (mittel 77, schwer 143 und 170); am Partieende fährt die Kamera nicht zur gefallenen Burg; Rauch über der beschädigten Burg ist schwach; große Schlacht auf der Intel UHD nicht gemessen; Sieg auf "schwer" nur mit Spielprogrammen belegt.
  - Vom Nutzer abzunehmen: alle Punkte unter "Vorläufige Ansichten" in `docs/demo.md`, neu dabei Verfallshinweis und Ende durch Verfall.

- **Stand 2026-12-25 nach der vierten Runde** ("fahre fort arbetie die task ab"): Alle Prüfungen grün (880 TypeScript-Tests, 149 Rust-Tests, 7 Browser-Tests in Chromium, WebGPU und WebGL2). Kein bestehender Test geändert.
  - Erledigt aus der Liste oben: Felsen und Schafe, Laub vor Trupps, Kamerafahrt zur gefallenen Burg, Rauch, hängende Männer auf 77, 143 und 170, dazu ein Pendeln zwischen zwei Feinden.
  - Veröffentlichung lokal vorbereitet: Workflow mit Freigabeschalter, Größen- und Lizenzprüfung (4,9 MB), Browser-Test im Unterordner, Anleitung in `docs/deployment.md`. Der Workflow lief noch nie auf GitHub.
  - Sprachdateien lassen sich ohne Codeänderung ergänzen.
  - Offen: 2 hängende Ritter auf 1100 Karten (mittel 1061 und 3159); "schwer" wohl etwas schwerer (Aufbauer 47 statt 54 % über 360 Partien); Männer im dichten Wald erkennbar, aber dunkel; Bildzeit mit dem größeren Rauch auf der Intel UHD nicht gemessen; Firefox und WebKit nicht geprüft.
  - Vom Nutzer nötig: Entscheidungen in `docs/deployment.md`; Abnahme der vorläufigen Ansichten und der Abweichungen vom Entwurf in `docs/demo.md`. Erst nach der Veröffentlichung ist das erste Akzeptanzkriterium prüfbar.

- **Abschluss (Nutzer, 2026-12-25):** "und 4 abschließen". Offen war da noch, was nur der Nutzer entscheiden kann. Diese Punkte sind verschoben, nicht erfüllt:
  - Veröffentlichung auf GitHub Pages samt Prüfung der Adresse auf Konsolenfehler: Task_17, oder früher, sobald der Nutzer Name, Sichtbarkeit und Lizenz nennt.
  - Abnahme der vorläufigen Ansichten und der Abweichungen vom Entwurf (`docs/demo.md`): Task_08, 09, 12 und 17, je nach Ansicht. Der Nutzer hat sie mit dem Abschluss nicht abgenommen.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [x] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt (nicht vorgesehen)
- [ ] Alle Akzeptanzkriterien erfüllt: Tests und Größenprüfung sind grün; veröffentlichte Adresse und Bestätigung der Abweichungen fehlen und sind auf Wunsch des Nutzers verschoben (siehe Notizen)
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

- **Umgesetzt (und Abweichungen vom Plan):** Alle Schichten sind verbunden: Rust-Simulation als WebAssembly im Worker, Babylon.js-Welt, Oberfläche, Sprachdateien. Auf Wunsch des Nutzers wurde daraus eine vollständige kleine Partie gegen den Computer (`docs/demo.md`), die einfache Fassungen aus Task_05 bis Task_17 vorwegnimmt. Nicht veröffentlicht; Workflow und Anleitung liegen bereit (`docs/deployment.md`), liefen aber nie auf GitHub.
- **Learnings & Stolpersteine:**
  - Hängende oder pendelnde Männer entstehen fast immer an Übergängen: Gasse zwischen ruhenden Kameraden, Hausecke, Feldgrenze, zwei Feinde auf verschiedenen Seiten. Suche mit dem Messlauf `hanging`. Offen sind 2 Fälle auf 1100 Karten (mittel 1061 und 3159).
  - Jede Änderung an Bewegung oder Kampf verschiebt die Balance. Danach `pacing` neu messen; bei 120 Partien schwankt die Siegquote um etwa 9 Prozentpunkte.
  - Die Reichweite von Burg und Turm muss ab der Außenmauer gemessen werden, sonst haben große Gebäude tote Winkel an den Ecken.
  - Mehrere Vite-Server teilen sich `node_modules/.vite` und stören einander (`docs/testing.md`).
- **Wichtige Entscheidungen und ihre Gründe:** Kein `wasm-bindgen`, weil die Schnittstelle nur Ganzzahlen überträgt. Burg 8 x 8 Felder (vom Nutzer freigegeben). Verfall beider Burgen ab Minute 40, damit jede Partie spätestens nach 60 Minuten endet. Veröffentlicht wird nur mit der Repository-Variable `PAGES_FREIGEGEBEN`, damit kein Push versehentlich öffentlich macht.
- **Auswirkungen auf Folge-Tasks:** Die Tasks 06 bis 17 beginnen nicht bei null; Übersicht in `Roadmap/README.md`, "Was die Demo schon mitbringt". Veröffentlichung und Abnahmen liegen jetzt in Task_08, 09, 12 und 17.
- **Hinweise zu Tests und Befehlen:** Stand beim Abschluss: 880 TypeScript-Tests, 149 Rust-Tests, 7 Browser-Tests in Chromium, alle grün. Firefox, WebKit, Linux und die Bildzeit mit dem stärkeren Rauch auf der Intel UHD sind nicht geprüft. Zuordnung der Tests: `docs/testing.md`.
