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
2. Tokens aus `docs/design.md` übernehmen.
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
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- GitHub-Konto, Repository-Name, Sichtbarkeit und Lizenz sind offen. Nichts ohne Zustimmung des Nutzers hochladen.

## Notizen zu diesem Task

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [ ] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [ ] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [ ] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [ ] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [ ] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

<!-- ERKENNTNISSE-OFFEN: Vor der Archivierung ausfüllen und diese Zeile löschen. -->

Vor der Archivierung vom Agenten auszufüllen. Schreibe so, dass ein Agent, der diesen Task nie gesehen hat, davon bei späteren Tasks profitiert:

- **Umgesetzt (und Abweichungen vom Plan):**
- **Learnings & Stolpersteine:**
- **Wichtige Entscheidungen und ihre Gründe:**
- **Auswirkungen auf Folge-Tasks:**
- **Hinweise zu Tests und Befehlen:**
