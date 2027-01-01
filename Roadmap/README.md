# Auenzwist – Roadmap

Projektübergreifendes Gedächtnis. Agenten lesen diese Datei vor jedem Task und aktualisieren sie, wenn sich etwas ergibt, das über einen einzelnen Task hinausgeht. Regeln für die Arbeit: [AGENTS.md](AGENTS.md).

## Projektziel

Auenzwist ist ein eigenständiges, kostenloses 3D-Aufbau- und Strategiespiel im Browser. In einem mittelalterlichen Flussland streiten Adelshäuser um Märkte, Mühlen und Burgen. Es soll zugänglich bleiben und trotzdem über viele Partien hinweg Neues bieten.

**Was die Software tut:** Spieler errichten eine Burg, versorgen ihr Volk, bauen Rohstoffe ab, handeln, forschen und führen Belagerungen. Sie spielen gegen Computergegner oder online mit bis zu vier Personen. Zufallskarten, Jahreszeiten, Gerüchte, Fluten und eine Eroberungskarte sorgen für Abwechslung.

**Zielgruppe:** Alle, die Aufbau- und Strategiespiele mögen, am Computer, ohne Konto und Installation. Tablet und Handy laufen mit, wenn es ohne Extraaufwand geht.

**Nicht-Ziele:** Käufe, Werbung, Kontozwang, Ranglisten, Karteneditor, freier Chat, Nachbildung eines bestehenden Spiels.

## Aktueller Status

Stand: 2027-01-01 – Task_01 bis Task_18 erledigt, die Demo zeigt den Stand von Task_18. Danach ist auf Wunsch des Nutzers Pause ("nach dem task machen wir pause"); Task_19 erst auf Zuruf beginnen. Offen ist das Probespiel des Nutzers. Der Quelltext liegt öffentlich unter https://github.com/SphaeroX/auenzwist. Die Spielseite hat der Nutzer am 2026-12-30 als Demo freigegeben ("nach Part 16 erstmal spielbare demo auf github bauen"); Impressum und Datenschutz folgen später von ihm (`docs/deployment.md`). Design-System und Kern-Screens sind abgenommen, die Engine ist Babylon.js. Eine vollständige kleine Partie gegen den Computer läuft lokal (`npm run dev`, Regeln in `docs/demo.md`). Task_04 wurde auf Wunsch des Nutzers ("und 4 abschließen") ohne Veröffentlichung abgeschlossen: Sie ist vorbereitet (`docs/deployment.md`) und liegt jetzt in Task_17, die Abnahme der vorläufigen Ansichten in Task_08, 09, 12 und 17.

**Auftrag des Nutzers vom 2026-12-24, im Wortlaut:** "Fahre selbständig immer weiter fort bis ich stop sage oder die erste brauche Demo zum spielen gibt" (mit "brauche" ist vermutlich "brauchbare" gemeint). Die Grenzen aus der Root-`AGENTS.md` gelten weiter, auch für Veröffentlichung und neue Laufzeit-Abhängigkeiten.

**Auftrag des Nutzers vom 2026-12-25, im Wortlaut:** "Alles abarbeiten, dass die ganzen Tasks irgendwann erledigt sind und das Spiel fertig wird. Ich überlasse dir die kompletten Entscheidungen und alles."

- Der Agent entscheidet damit auch über Entwürfe und offene Spielfragen, wo ein Task die Abnahme oder Antwort des Nutzers verlangt. Solche Punkte als "vom Agenten entschieden (Auftrag vom 2026-12-25)" kennzeichnen, nie als "vom Nutzer abgenommen". Der Entwurf entsteht weiterhin vor dem Code.
- Weiter beim Nutzer liegen: Konten, Kosten, persönliche Angaben (Impressum), Downloads. Die Spielseite ist seit dem 2026-12-30 freigegeben.

| Task | Titel | Status |
|---|---|---|
| 01 | Design-System festlegen (Abnahme) | erledigt |
| 02 | Kern-Screens entwerfen (Abnahme) | erledigt |
| 03 | Engine-Messung (Research) | erledigt |
| 04 | Durchstich: Spielbare Karte auf GitHub Pages | erledigt, Veröffentlichung in Task_17 |
| 05 | Deterministischer Simulationskern (Research) | erledigt |
| 06 | Kamera und Steuerung für Maus, Tastatur und Touch | erledigt |
| 07 | Flussland-Generator | erledigt |
| 08 | Bauen und Rohstoffe | erledigt |
| 09 | Volk, Nahrung und Stimmung | erledigt |
| 10 | Warenketten, Markt und Flöße (Research) | erledigt |
| 11 | Wegfindung für große Trupps (Research) | erledigt |
| 12 | Truppen und Kampf | erledigt |
| 13 | Mauern, Tore und Türme | erledigt |
| 14 | Belagerung (Research) | erledigt |
| 15 | KI-Wirtschaft (Research) | erledigt |
| 16 | KI-Kriegsführung und vier Häuser (Research) | erledigt |
| 17 | Vollständige Partie gegen die KI | erledigt |
| 18 | Forschungswege | erledigt |
| 19 | Jahreszeiten und Ereignisse | offen |
| 20 | Gerüchte und Adelshäuser | offen |
| 21 | Wehre und Fluten | offen |
| 22 | Online-Lobbys | offen |
| 23 | Online 1 gegen 1 (Research) | offen |
| 24 | Online mit bis zu 4 Spielern | offen |
| 25 | Eroberungskarte | offen |

Status ist `offen`, `läuft` (Datei trägt das Präfix `RUN_`) oder `erledigt` (Datei liegt in `Archiv/`). Die Tabelle wird beim Archivieren eines Tasks aktualisiert.

## Design-Referenz

Verbindlich für alle Oberflächen-Tasks (Regeln: [AGENTS.md](AGENTS.md), Abschnitt "Design-Abnahme"). Die abgenommenen Werte stehen in `docs/design.md`.

- **Design-System:** abgenommen am 2026-12-23 (Task_01). Artefakt: https://claude.ai/artifact/Dvb1QBEi7eWwdAqTBYbVMJ, lokaler Stand: `docs/design/auenzwist-design-system/`.
- **Kern-Screens:** abgenommen am 2026-12-23 (Task_02). Artefakt: https://claude.ai/artifact/1kF9pTKcNfsiSbEyTEqSGh, lokaler Stand: `docs/design/screens/` (Inhalte `SCREENS.md`, Bedienung `CONTROLS.md`).
- **Noch zu zeichnen und abzunehmen:** Liste in `docs/design/screens/SCREENS.md`, Abschnitt 12.3. Pflicht ist nur die Computeransicht. Der jeweils zuständige Task ergänzt sie im Artefakt und holt die Abnahme des Nutzers ein, bevor er sie umsetzt.
- **Offene Entscheidungen des Nutzers:** Was geschieht beim Wechsel auf die kleine Karte, wenn mehr als zwei Plätze belegt sind (Task_22)?

## Taskübergreifende Entwicklungsinfos

Globale Informationen, Architekturentscheidungen und Wissen, das für das gesamte Projekt gilt. Wird laufend ergänzt; jeden Eintrag mit dem Task kennzeichnen, aus dem er stammt.

- **Ton (Nutzer, Task_01, 2026-12-23):** Glaubwürdiges Rittermittelalter, nicht comichaft. Keine Fabelwesen, Karikaturen oder albernen Texte. Gilt für Grafik, Figuren, Wappen, Ereignisse, Gerüchte und Mechaniken.
- **Häuser (Task_01):** Garbenau, Sturmhut, Binsenfurt, Quendelstein. Namen und Wappen sind abgenommen, aber nicht rechtlich geprüft. Zum Namen des Spiels sagt der Nutzer (2026-12-30), "Auenzwist" gebe es noch nicht.
- **Eigenständigkeit (Interview):** Auenzwist hat eigenen Namen, eigene Welt, Figuren, Grafik, Karten, Regeltexte und Musik. Keine Inhalte, Namen oder Oberflächen bestehender Spiele übernehmen, auch nicht abgewandelt. In öffentlichen Texten keinen Bezug zu anderen Spielen herstellen.
- **Trennung (Interview):** Simulation in Rust als WebAssembly im Web Worker, Anzeige und Oberfläche in TypeScript im Hauptthread. Die Simulation kennt keine Grafik. Spieler, KI und Netzwerk ändern den Spielstand nur über Befehle.
- **Determinismus (Recherche):** In der Simulation nur Ganzzahlen und eigener Zufallsgenerator; keine Gleitkommazahlen, keine Systemzeit, keine `HashMap`-Reihenfolge. `Math.sin` und `Math.cos` weichen zwischen Browsern ab. Grund: Online werden nur Befehle übertragen.
- **Grafik (Recherche, Task_03):** Engine ist Babylon.js 9.40.0. WebGL2 bleibt Pflicht-Rückfallebene. Auf einfacher Grafik WebGL2 bevorzugen, dort war es schneller als WebGPU. Viele gleiche Objekte immer instanziert zeichnen. Zahlen und Grafikstufe: `docs/architecture.md`, "3D-Engine".
- **Grafikbudget (Task_03):** Auf der Intel UHD begrenzt die GPU, nicht die CPU. Mit der Standardstufe für einfache Grafik bleiben bei 800 Figuren rund 2 ms je Bild für Texturen, Wasser und Effekte. Wer davon etwas hinzufügt, misst nach.
- **Immer kostenlos (Nutzer, 2026-12-23):** Das Spiel ist und bleibt kostenlos. Die Oberfläche zeigt nie ein Tageslimit oder Kontingent; Grenzen des Dienstes werden technisch vermieden (Task_22).
- **Spielregeln aus den Kern-Screens (Nutzer, Task_02, 2026-12-23):** Eroberung gewinnt, wer 8 von 15 Gebieten hält; ein verlorenes Gebiet fällt an den Gegner und ist später wieder angreifbar. Forschung hat drei Zweige mit je fünf Stufen, auf Stufe 3 und 5 gilt eine von zwei Möglichkeiten, die Partie läuft dabei weiter. Online gibt es jedes Haus nur einmal und kein Speichern. Kosten und Dauern in `SCREENS.md` sind Startwerte.
- **Hosting (Interview):** Spiel auf GitHub Pages, Lobbys und Befehlsweiterleitung über Cloudflare im Gratis-Tarif. Einzelspieler muss ohne diesen Dienst funktionieren.
- **Geräte (Nutzer, Task_03, 2026-12-23):** Entwickelt, gemessen und abgenommen wird für den Computer. Wortlaut: "Wir machen es einfacher lassen das Handy weg und steigen um auf Computer und für tablet und and machen wir es einfach mal mit, wenn es geht dann geht es wenn nicht dann nicht" (mit "and" ist vermutlich das Handy gemeint).
  - Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht. Prüfungen am echten Gerät, Zielwerte und eigene Ansichten dafür sind keine Akzeptanzkriterien.
  - Neue Ansichten sind nur für den Computer Pflicht. Die abgenommenen Handytafeln bleiben als Vorlage gültig.
  - WebGL2 bleibt Pflicht-Rückfall.
- **Zielwerte (Interview, Geräte geändert am 2026-12-23):** 60 Bilder pro Sekunde auf einem normalen Laptop, für Handy und Tablet kein Zielwert; etwa 800 Einheiten insgesamt (in Task_03 mit reduzierter Grafik bestätigt, gemessen als GPU-Zeit je Bild; gezeigt wurden rund 51 Bilder pro Sekunde; in Task_17 im echten Spiel gemessen: eine gewachsene Partie hält 16,7 ms im Mittel auch auf der Intel UHD, eine sehr große Siedlung aus der Ferne nicht, 18 bis 20 ms); erster Download unter 25 MB; Partie 30 bis 45 Minuten.
- **Komplexitätsgrenze (Interview):** Höchstens zwölf Waren, drei Stufen je Warenkette, drei Forschungswege. Neue Mechaniken ersetzen eher etwas, als dass sie nur dazukommen.
- **Daten statt Code:** Gebäude, Truppen, Waren, Forschung und Ereignisse stehen in Datendateien, damit Balance und Ausbau einfach bleiben.
- **Sprachen:** Das Spiel ist von Anfang an mehrsprachig vorbereitet; vorerst gibt es nur deutsche Sprachdateien. Kein sichtbarer Text steht fest im Code. Dokumentation auf Deutsch, Code und Dateinamen auf Englisch.
- **Was die Demo schon mitbringt (Task_04):** einfache Fassungen von Kamera und Steuerung, Karte, Bauen, Volk, Trupps, Kampf, Computergegner und Auswertung. Die Tasks 06 bis 17 vertiefen oder ersetzen sie; je Task steht der Stand unter "Notizen". Bestehende Tests gelten weiter.
- **Spielstand und Prüfsumme (Task_05):** Jedes Zustandsfeld steht einmal in einer Feldliste (`crates/sim/src/store.rs`); daraus entstehen Speichern, Laden und Prüfsumme. Aufbau und Format: `docs/research/Task_05-deterministic-core.md`.
- **Tasten und Fenster (Task_06):** Jede Aktion mit Taste steht in `src/input/keys.ts`; sichtbare Tasten immer aus der Belegung lesen, nie fest in Texte schreiben. Aufbau: `docs/architecture.md`, Regeln: `CONTROLS.md` 2.7.
- **Wirtschaft des Computers (Task_15):** Er handelt nur über Spielerbefehle und liest fremde Gebäude nur über `crates/sim/src/sight.rs`; Tests wachen darüber. Was er als Nächstes baut, entscheiden feste Stufen in `steward.rs`. `?steward=1` zeigt seine Gründe.
- **Belagerung (Task_14):** Regeln und Werte stehen in `crates/sim/src/siege.rs`, Herleitung in `docs/research/Task_14-siege.md`. Leitern verbinden Boden und feindliche Krone nur, solange sie stehen. Feuer und Bienen gehören der Seite, die geworfen hat.
- **Mauern (Task_13):** Alle Werte stehen in `PARTS` (`crates/sim/src/walls.rs`). Mauern sind keine Gebäude. Jede Seite hat eine eigene Wegsicht (`walks`), weil Tore nur eigene Leute durchlassen; ohne Mauern teilen sich beide eine. Wer Soldaten entfernt, bereinigt auch `walls.up`.
- **Truppen (Task_12):** Alle Werte und Konter stehen in `crates/sim/src/troops.rs`. Wer eine Art ändert, misst Paare mit fast gleichen Kosten (`war_mixed.rs`) und die Siegquoten neu. Neue Arten stehen in `ALL_TROOPS`, `TROOPS` bleibt bei den ersten drei.
- **Wegfindung (Task_11):** Ein Entfernungsfeld je Ziel rechnet nur so weit wie nötig und wird nach Änderungen am Boden repariert (`crates/sim/src/field.rs`, `ground.rs`). Wer Boden sperrt oder öffnet, meldet das über `ways_changed`; das Ergebnis muss immer der vollen Berechnung gleichen (`docs/research/Task_11-pathfinding.md`).
- **Handel (Task_10):** Preise kommen fertig aus der Simulation, je Los von 10. Der höchste Verkaufspreis liegt immer unter dem niedrigsten Kaufpreis; jeder spätere Bonus muss das einhalten (`docs/research/Task_10-economy.md`). Neue Betriebe stehen in `WORKS`, nicht in `BUILDINGS`.
- **Stimmung (Task_09):** Immer 50 plus die Summe benannter Gründe, geliefert von der Simulation (`crates/sim/src/folk.rs`). Ein neuer Einfluss auf das Volk wird ein eigener Grund; die Oberfläche rechnet nichts nach. Die Spanne 0 bis 100 muss ohne Begrenzen aufgehen.
- **Wege (Task_08):** Jeder gezeichnete Weg wirkt auch. Wer neue Pfade malt, nimmt sie aus der Simulation (`crates/sim/src/lines.rs`, `trails.rs`). Neue Weltmodelle in `src/world/warm-up.ts` eintragen, sonst stockt das Bild beim ersten Anblick. Regeln: `docs/demo.md`.
- **Länder (Task_07):** Die Kartengröße ist veränderlich (96, 128, 256). Nie eine feste Breite einsetzen, immer die der Karte lesen; neue Regeln auf 128 und 256 Feldern prüfen. Aufbau: `docs/architecture.md`, "Simulation: Länder". Balance zählt auf dem kleinen Land mit 128 Feldern.
- **Ältere Browser (Task_05):** V8 13.6 (um Chrome 136, auch Node 24) stürzte beim Optimieren von `sim.wasm` ab, weil Rust aus `zelle / breite` in einer Schleife ein Rückwärtszählen machte. Zeilen und Spalten daher mit zwei Schleifen durchlaufen. `build-wasm-optimizer.test.ts` fängt das ab, aber nur mit Node 24 auf GitHub; deshalb dort nicht hochsetzen und nach Rust-Änderungen den Lauf ansehen.
- **Veröffentlichen (Task_04, freigegeben am 2026-12-30):** Jeder grüne Push auf `main` aktualisiert die öffentliche Demo. Nur Spielbares nach `main` hochladen (`docs/deployment.md`).
- **Forschung (Task_18):** 21 Möglichkeiten auf drei Wegen, nur in Partien mit Marke (`Sim::with_research`); die Startseite schaltet sie ein. Regeln fragen allein `Sim::has`. Bauplan: `docs/research/Task_18-research.md`. Wer Kampf, Handel oder Mauern ändert, misst die Siegquoten der Wege neu (`research_ways.rs`); Krieg liegt auf "schwer" mit 57,7 % knapp unter der Grenze von 60 %.
- **Marktrechte (Task_17):** Zweiter Siegweg, Regel in `crates/sim/src/rights.rs`, Computer in `claims.rs`. Neue Regeln dürfen keinen Markt für eine Seite unerreichbar machen. Wer Heer oder Märkte ändert, misst auch mit `rights_balance.rs`.
- **Spielstände (Task_17):** Dateien und Stände älterer Fassungen gelten nur, wenn das Nachrechnen genau denselben Zustand ergibt (`Sim::prove`). Was eine Partie beeinflusst, ist deshalb immer ein Befehl oder steht in `Setup`. Jede Regeländerung kann laufende Partien der Spieler unladbar machen, also auch jeder Push auf `main`.
- **Platz bei 1280 x 720 (Task_17):** Startseite und Auswertung sind dort voll. Wer etwas ergänzt, prüft die Höhe zuerst.
- **Krieg und Häuser (Task_16):** Das Spiel startet immer mit zwei Häusern; ohne Häuser laufen nur alte Tests und Messungen. Neue Angriffsarten müssen den Frieden achten (`crates/sim/src/truce.rs`). Wer Kampf, Wirtschaft oder Häuser ändert, misst mit `house_balance.rs` nach.
- **Freie Modelle:** CC0-Pakete, z. B. https://www.kenney.nl/assets/castle-kit, höchstens als Platzhalter. Jede fremde Datei mit Quelle und Lizenz in `docs/assets.md` eintragen; Lizenz auf der Seite des Urhebers prüfen.

## Auffälligkeiten & Details

Dinge, die global noch zu beachten sind: Besonderheiten, bekannte Einschränkungen, kleinere Details. Wird laufend ergänzt.

- Recherchestand ist der 23.12.2026 und beruht auf Suchergebnissen, nicht auf vollständig gelesenen Quellen. Versionsabhängige Angaben vor der Nutzung prüfen.
- Alle Balancewerte sind Startwerte. Geprüft sind sie nur mit Spielprogrammen und zwei Partien eines Agenten (Task_17), noch nicht mit Menschen. Auf 256 Feldern ist das Spiel leichter als angestrebt.
- Selten rot, ohne dass sich etwas geändert hat (Task_17): `saves-page-end.test.ts:101` (feste Wartezeit, nur unter Last) und `ways.spec.ts:119` (Ursache unbekannt). Einzeln wiederholen; Änderung nur mit Freigabe des Nutzers.
- Echtzeitprobe der Burgszene (Task_01, 1600 x 900): 2,7 ms je Bild auf RTX 4080 Laptop, 148 ms auf Intel UHD. Andere Geräte sind nicht gemessen.
- Die Engine-Messung (Task_03) lief für die Intel UHD über den externen Monitor an der RTX 4080. Viele WebGPU-Läufe wurden verworfen, die Wahl ist knapp und weicht vom Messplan ab: `docs/research/Task_03-engine-measurement.md`, Abschnitt 11. Am eingebauten Display ist nichts gemessen.
- GitHub Pages erlaubt 100 GB Datenverkehr pro Monat; bei 25 MB sind das rund 4.000 Erstbesuche.
- Browser auf dem iPhone nutzen alle WebKit; WebGPU gibt es dort ab iOS 26.
- Der Name Auenzwist ist ein Arbeitstitel ohne Markenprüfung.
- Früheres Referenz-Handy, seit 2026-12-23 nicht mehr geprüft (Nutzer, Task_01): Samsung Galaxy S20 FE, SM-G780G, Adreno 650, 6 GB RAM, Android 13, Chrome 159, 1080 x 2400 bei Dichte 480, im Querformat also höchstens 800 x 360 CSS-Pixel.
