# Task_17: Vollständige Partie gegen die KI

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_17.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Neue Spieler können ohne Erklärung von außen eine ganze Partie spielen.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_16 archiviert. Meilenstein: erste rundum spielbare Version.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskStart`, `PhoneStart`, `DeskEnd`, `PhoneEnd`, `DeskDefeat`, `PhoneDefeat`, `DeskMap`, `PhoneMap` (Marktrechte), `DeskMenu`, `PhoneMenu`. Inhalte: `docs/design/screens/SCREENS.md`, Abschnitte 2, 4 und 5; Tastaturweg am Partieende: `CONTROLS.md` 2.6.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Erst mit späteren Tasks sichtbar: "Erforschte Stufen" (Task_18), Jahreszeit (Task_19), "Online spielen" (Task_22), "Eroberung" (Task_25).
  - Sieg: gegnerische Marktburg erobern oder drei Marktrechte zehn Minuten lang halten. Der zweite Weg gibt langen Partien einen klaren Endpunkt.

## Umfang

**Gehört dazu:**

- Partie einrichten, Sieg und Niederlage, Auswertung
- Speichern im Browser, Export als Datei
- Kurze Einführung
- Eigene ruhige und angespannte Musik
- Grafikstufen und Leistungsautomatik
- Erste Veröffentlichung auf GitHub Pages (aus Task_04 übernommen)

**Gehört nicht dazu:**

- Forschung, Ereignisse, Online

## Umsetzungsschritte

Verbindlicher Bauplan mit Zahlen, Texten, Dateien und Tests: [docs/research/Task_17-full-match.md](../../docs/research/Task_17-full-match.md). Vor jedem Schritt den passenden Abschnitt lesen. Je Schritt: rote Tests, Code, Doku, eigener Commit.

- [x] 0. Fehlende Ansichten für den Computer zeichnen und in `SCREENS.md` und `CONTROLS.md` eintragen (Plan, Abschnitt 9). Der Agent gibt sie frei (Auftrag vom 2026-12-25).
- [x] 1. Marktrechte als Regel in der Simulation, mit Spielstand und Bauverbot auf Märkten (Abschnitt 2).
- [x] 2. Computer greift ein und strebt auf "mittel" und "schwer" selbst nach Rechten. Danach messen und bei Bedarf auf den Rückfallwert gehen (Abschnitt 3).
- [x] 3. Siegstand als Lasche und in der Karte, Meldungen, Auswertung für beide Siegwege, Rat in der Einführung (Abschnitt 4 und 6.3).
- [x] 4. Spielstände nachrechnen: `Sim::prove` und `sim_prove` (Abschnitt 5.1).
- [x] 5. IndexedDB, Datei, "Partie fortsetzen", "Spielstand laden", "Speichern", "Partie verlassen" (Abschnitt 5 und 6).
- [x] 6. Kartengröße auf der Startseite wählen; Einführung mit Maus und Touch durchspielen (Abschnitt 6).
- [x] 7. Kampfgeräusche in einem Worker rechnen, dann ruhige und angespannte Musik (Abschnitt 7).
- [x] 8. Einstellungen mit Reitern: Ton mit getrennten Reglern, Grafikstufen; Automatik auf 60 Bilder ausrichten (Abschnitt 6.4 und 8).
- [x] 9. Bildrate, Speicher und Partielängen messen, ganze Suite, Bilder mit dem Entwurf vergleichen (Abschnitt 11). Danach nach `docs/deployment.md` hochladen und die Adresse auf Konsolenfehler prüfen. Vorher nichts hochladen: Jeder grüne Push auf `main` ändert die öffentliche Demo.
- [ ] 10. Probespiel des Nutzers: Rückmeldungen hier festhalten. Offen beim Archivieren am 31.12.2026: Der Nutzer spielt später auf der Demo-Seite, Rückmeldungen kommen dann in einen eigenen Task.

## Tests

Alle Tests liegen permanent in `tests/` im Hauptverzeichnis des Projekts (siehe `AGENTS.md`). Kein bestehender Test wird geändert; Konflikte und Lösungen stehen im Plan, Abschnitt 10.

- Beide Siegwege und die Niederlage beenden die Partie richtig: `tests/sim/rights.rs`, `rights.spec.ts`, `end-panel.spec.ts` (besteht schon).
- KI greift auf jeder Stufe ein, wenn ein Gegner alle drei Marktrechte hält: `tests/sim/rights_opponent.rs`.
- Spielstand einer unbekannten Version, fremde und gefälschte Dateien werden verständlich abgelehnt: `tests/sim/save_prove.rs`, `ui-saves.test.ts`, `saves.spec.ts`.
- Speichern, Neuladen und Fortsetzen ergibt dieselbe Partie: `save_prove.rs`, `saves.spec.ts`.
- Einführung lässt sich mit Touch und Maus abschließen: `guide.spec.ts`.
- Musikwechsel und Regler: `sound-mood.test.ts`, `sound-music-settings.test.ts`.
- Grafikwahl und Automatik: `world-governor.test.ts`, `ui-graphics-settings.test.ts`.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Eine Partie ist am Computer vom Start bis zur Auswertung spielbar.
- Die veröffentlichte Adresse lädt ohne Konsolenfehler (aus Task_04).
- Die Zielbildrate aus der README ist am Laptop im echten Spiel gemessen, auch auf der Intel UHD. Task_03 maß nur eine einfache Szene ohne Texturen, Wasser und Effekte.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

**Geklärt, vom Agenten entschieden (Auftrag vom 2026-12-25):**

- Gewinn und Verlust eines Marktrechts: 45 s allein am Markt stehen. Es bleibt ohne Wache, bis das andere Haus dasselbe schafft. Bei Verlust ruht die Frist.
- Siegstand jederzeit sichtbar: Lasche neben dem Fehdebrief, sobald Marktrechte zu gewinnen sind.
- Spielstände nach einer neuen Fassung: nachrechnen und nur bei genau gleichem Ergebnis annehmen. Hat die neue Fassung Regeln geändert, die die Partie schon berührt haben, ist der Stand verloren.

**Offen, durch Messung zu klären:**

- Wie viele Trupps der Computer daheim behält, bevor er nach Märkten greift: geklärt, 4 Trupps, nach Messung vom Agenten entschieden (Auftrag vom 2026-12-25; Plan, Abschnitt 13).
- Partielänge: gemessen am 31.12.2026 auf 128 und 256 Feldern (`docs/demo.md`, "Partielängen mit Marktrechten auf beiden Landgrößen"). Jede Partie endet spätestens in Minute 60. Im Median liegen auf "leicht" stürmende Spieler unter 30 Minuten, Duelle auf 256 Feldern auf "schwer" bei 46.
- **Zu entscheiden:** Auf 256 Feldern gewinnt der Spieler auf "mittel" und "schwer" öfter als angestrebt (87 und 56 % im Mittel der drei Spielweisen). Nichts geändert.
- **Erledigt (Freigabe des Nutzers, 31.12.2026):** `walls.spec.ts` wartet auf das neu gezeichnete Band (Plan, Abschnitt 13, "Zu 11, Partielängen und Wackler").
- Bildrate einer gewachsenen Partie auf der Intel UHD: gemessen am 31.12.2026 (`docs/demo.md`, "Bildrate und Speicher einer gewachsenen Partie"). Im Mittel 12,6 ms nah und 15,1 ms fern. Eine sehr große, von Hand vergrößerte Siedlung braucht fern 18 bis 20 ms. **Zu entscheiden:** Stufe ohne Schatten unter "Einfach" (fern 16,5 ms); dafür wäre ein bestehender Test zu ändern.

**Beim Nutzer:** Probespiel und Rückmeldung (Werte der Marktrechte danach anpassen), Kampfgeräusche und Musik anhören, Impressum, Datenschutz, Lizenz.

## Notizen zu diesem Task

- **Erkundung und Plan (2026-12-30):**
  - **Ruckler:** Ein belegter kommt vom Ton: `battle-sound.ts` rechnet die Stimmen nach dem ersten Klick im Hauptfaden (67 statt 13 ms je Bild). Der ältere Ruckler von 0,2 bis 0,4 s (Notiz aus Task_08) ließ sich nicht nachstellen; `warm-up.ts` deshalb nicht auf Verdacht erweitern.
  - **"Target crashed" (Task_10):** nicht nachgestellt, kein Speicherleck gefunden, Ursache unbekannt.
  - **Gefälschte Spielstände (Task_05):** Wertebereiche in `is_consistent` nachzurüsten ist nicht nötig, weil beim Nachrechnen nie der Zustand aus der Datei läuft.
  - **Rechte erst nach dem Brief:** `is_truce()` ist vor der Ankunft des Fehdebriefs falsch, die Regel muss deshalb auch den Brief verlangen.
  - **"leicht" strebt nicht nach Rechten,** sonst droht `houses_easy.rs` rot zu werden. Die Burg eines Untätigen fällt dort um Minute 19, ein Marktsieg wäre kurz danach möglich und zöge späte Burgfälle vor.
  - **Nach dem Nachrechnen Ereignisse leeren:** `replay_with` lässt bis zu 256 alte Ereignisse stehen, `load` keine. Ohne Leeren überschwemmen sie Meldungen und Verlauf (Plan 5.1).
  - **`Point::within` schließt die Grenze ein,** genau 5 Felder wären also anwesend. Deshalb `5 * UNIT - 1` (Plan 2.1).
  - **Browser-Tests lokal:** mit `E2E_CHANNEL=chrome` und `--project=chromium`, die passende Chromium-Fassung fehlt hier vermutlich.

- **Aus Task_06 (2026-12-25):** Das Fenster "Einstellungen" zeigt nur die Tastenbelegung. Ton und Grafik kommen als Reiter rechts neben dem Titel dazu (`SCREENS.md` 13).
- **Aus Task_04 (2026-12-25):** Partie einrichten, Einführung, Auswertung, Grafikstufen und automatische Wahl des Grafikwegs laufen in der Demo. Vom Nutzer hier abzunehmen: Partie einrichten, Einführung, Meldungen und Ende durch Verfall sowie die Abweichungen bei "Laden" und "Browser zu alt" (`docs/demo.md`). Die Veröffentlichung ist nach `docs/deployment.md` vorbereitet; der Workflow lief noch nie auf GitHub.

- **Aus Task_05 (2026-12-25):** `save()` und `load()` stehen im Client bereit; es fehlen Bedienung, IndexedDB, Datei und Texte zu den Ablehnungsgründen. Vor dem Laden pausieren. **Zu entscheiden:** Heute macht jede Änderung am Rust-Quelltext alte Spielstände unlesbar, also auch jede neue Fassung des Spiels. Sollen fremde Dateien ladbar sein, vorher Wertebereiche in `is_consistent` prüfen: Gefälschte Stände mit richtiger Summe können die Partie abbrechen.

- **Aus Task_07 (2026-12-25):** Jedes Land hat drei benannte Marktorte, erreichbar von allen Burgen. Regeln für Marktrechte, die Liste und der Siegtext aus `DeskMap` fehlen noch. Das große Land ist nur über die Adresse wählbar.

- **Aus Task_08 (2026-12-26):** Bei der ersten Hausvorschau und beim Setzen eines Hauses stockt das Bild 0,2 bis 0,4 s (schon vor Task_08). Vermutlich hilft es, `src/world/warm-up.ts` auf Vorschau und Baugerüst auszudehnen; nicht untersucht.

- **Aus Task_09 (2026-12-26):** Der Rat, bei Hunger einen Trupp zu entlassen, ist nur durch einen Oberflächentest geprüft. In einer echten Partie ansehen.

- **Aus Task_10 (2026-12-27):** Beim Skriptspiel stürzte die Seite einmal ab ("Target crashed", 1280x720, Klick auf die Schmiede nach etwa 8 Minuten), danach in vier Läufen nicht mehr; Ursache unbekannt. Bildzeit mit den neuen Modellen auf einfacher Grafik ungemessen. Der Satz "Die Mühle braucht fließendes Wasser." stimmt nicht ganz, jedes Ufer genügt; ein bestehender Test legt ihn fest, Änderung nur mit Freigabe des Nutzers.

- **Aus Task_11 (2026-12-27):** Auf 256 Feldern stockt das Spiel einmal kurz, wenn alle Trupps zugleich losziehen (75 bis 151 ms). `memory.spec.ts` ist im Gesamtlauf gelegentlich rot (46 bis 53 MB nach der ersten, 16 MB nach der dritten Partie), auch schon vor Task_11; warum die erste Welt manchmal länger bleibt, ist ungeklärt. `trade.spec.ts` war in einem von fünf Läufen rot (190 statt 189 Münzen); vermutlich kommt zwischen Pause-Taste und Ablesen noch eine Münze an. Beide Tests nur mit Freigabe des Nutzers ändern.

- **Aus Task_12 (2026-12-28):** Kampfgeräusche einmal anhören lassen. Bei rund 100 Trupps auf engem Raum verdecken die Truppzeichen aus der Ferne das Gefecht. Bildzeit 400 gegen 400 auf der Intel UHD im laufenden Spiel nachmessen.

- **Aus Task_13 (2026-12-28):** Offen im Bild: Fahne am Mauerturm, Pfeile vom Turm beginnen bei 5 statt 8 m, Bögen ragen durch die Zinnen. Geräusche der Mauern hat niemand angehört. Zwei ältere Browser-Tests sind unzuverlässig, Änderung nur mit Freigabe: `ways.spec.ts:119` liest die Länge, bevor die neue Vorschau berechnet ist, und `trade.spec.ts:70` liest die Münzen, bevor die Pause greift. Besser wäre jeweils, auf den ruhigen Wert zu warten.

- **Aus Task_14 (2026-12-28):** Fernsicht bei einer Belagerung 17,6 bis 17,8 ms auf der Intel UHD, Ziel 16,7. Der Dampf beim Löschen steht im Torbogen kurz als weiße Fläche. Geräusche der Belagerung hat niemand angehört. Ein weiterer älterer Browser-Test ist unter Last unzuverlässig: `war.spec.ts:43` findet das Waffenhaus nicht ("no barracks in the picture"), in zehn Wiederholungen 6 rot, beim Stand vor Task_14 5 rot; im normalen Gesamtlauf war er grün. Änderung nur mit Freigabe.

- **Aus Task_15 (2026-12-29):** Der schlechteste einzelne Rechenschritt des Computers lag bei gedrosseltem Laptop bei 17,4 ms (256 Felder), vorher 14,8; bei voller Leistung nachmessen. Die Siedlung des Computers sieht auf jeder Karte fast gleich aus. `war.spec.ts:43` bleibt unzuverlässig.

- **Aus Task_16 (2026-12-30):** Die Veröffentlichung ist auf Wunsch des Nutzers vorgezogen (Demo direkt nach Task_16). Impressum und Datenschutzhinweis liefert der Nutzer später, dann auf der Startseite einbauen. Prüfen: Partielängen (vor Minute 40 enden weniger Partien als früher), Anfänger auf "schwer" (rund 16 % Siege), Meldung "sagt dir Fehde an" bei späteren Angriffen (ein Test in `ui-letter.test.ts` legt sie fest). `war.spec.ts:43` und der erste Fall von `ways.spec.ts` sind durch sofortiges Zeichnen stabil. Speichern im Menü muss die Häuser mitnehmen; der Spielstand enthält sie schon.

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [x] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [x] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

- **Umgesetzt (und Abweichungen vom Plan):** Bauabschnitte 0 bis 8. Zweiter Siegweg über drei Marktrechte (`crates/sim/src/rights.rs`), Computer greift ein und strebt selbst danach (`claims.rs`), Lasche, Karte, Meldungen und Auswertung (`src/ui/rights.ts`). Spielstände in IndexedDB und als Datei (`src/saves/`), geprüft durch Nachrechnen (`Sim::prove`). Kartenwahl, Einstellungen mit Reitern, Musik in zwei Stimmungen, Töne aus eigenen Workern, Grafikstufen mit Automatik. Abweichungen je Abschnitt: Plan, Abschnitt 13. Zum Beispiel bleiben 4 statt 3 Trupps des Computers daheim, und er schlägt Zäune um Märkte ein.
- **Belege (31.12.2026):** Zahlen und Bedingungen in `docs/demo.md`. Bildrate und Speicher auf Intel UHD und RTX, Partielängen auf beiden Landgrößen, zwei ganze Partien durchgespielt und gewonnen, eine je Siegweg, ohne Konsolenfehler.
- **Learnings & Stolpersteine:**
  - Ganze Partien zu spielen fand Fehler, die über 2.000 Tests nicht zeigten: Fertige Trupps verdeckten das Waffenhaus für jeden Klick, und der Rat zu den Märkten verdrängte beim ersten Angriff den zum Heer. Beides ist behoben (Plan, Abschnitt 13, "Nach dem Durchspielen").
  - Beim Verlassen der Seite antwortet der Worker nicht mehr. Was dann gesichert werden soll, muss vorher bereitliegen (`SaveKeeper.prepare`).
  - `MOVE` meldet auch Erfolg, wenn es nur bis vor einen Zaun führt. Wer wissen will, ob ein Ziel erreichbar ist, prüft den vergebenen Platz.
  - `is_truce()` ist schon vor dem Fehdebrief falsch. Regeln "nach dem Frieden" müssen auch den Brief verlangen.
  - Die Oberfläche zeichnet nur alle 50 ms. Browser-Tests, die nach einer Mausbewegung sofort lesen, sehen manchmal den alten Text.
- **Wichtige Entscheidungen und ihre Gründe:**
  - Nachrechnen statt Prüfen von Wertebereichen: So kann eine gefälschte Datei die Partie nie abbrechen, und Stände überleben neue Fassungen, solange die Regeln die Partie nicht berührt haben.
  - "leicht" strebt nicht nach Marktrechten, damit Anfänger nicht daran verlieren.
  - Keine Spielwerte geändert, obwohl das große Land leichter ist als angestrebt. Keine Grafikstufe ohne Schatten.
- **Veröffentlicht (31.12.2026):** GitHub-Lauf 52949217025 grün (131 Browser-Tests, 1 übersprungen, Gleichlauf auch in Firefox und WebKit). Auf der Demo-Seite in Chrome geprüft: Partie starten, Karte mit Marktrechten, speichern, Seite neu laden, Stand laden; Konsole ohne Fehler.
- **Offen:** Probespiel des Nutzers (Schritt 10), die Punkte "Zu entscheiden" oben. Kurze Ruckler auf der Intel UHD (viermal rund 0,5 s in 20 Minuten) sind nicht geklärt.
- **Wünsche aus dem Durchspielen, nicht gebaut:** Zahl der freien Bewohner oben zeigen und in der Einführung erklären; sagen, wie man alle Trupps wählt und zur fremden Burg kommt; Hinweis, wenn eine Datei keine Einführung enthält; "Als Datei sichern" auch im Menü bei funktionierendem Speicher; "Partie fortsetzen" als Hauptknopf; 45 Sekunden, zehn Minuten und mindestens 4 Mann schon im Rat nennen; Tage als Minuten; bei "Hier steht schon etwas im Weg." den Grund nennen (Soldaten, Markt); "Wasser fehlt" genauer.
- **Auswirkungen auf Folge-Tasks:** In Task_18 bis Task_25 unter "Aus Task_17" eingetragen, Übergreifendes in `Roadmap/README.md`.
- **Hinweise zu Tests und Befehlen:** Neue Browser-Tests vor dem Hochladen auch mit `E2E_SOFTWARE=1` laufen lassen. Der Einführungstest war mit Grafikkarte grün und wäre auf GitHub gescheitert, weil die Partie weiterlief, während er langsam klickte. Zuordnung in `docs/testing.md`. Lokal `E2E_CHANNEL=chrome` mit `--project=chromium`, nichts daneben laufen lassen. Verbrauchte Startwerte: 1 700 000 bis 1 700 029 und 1 800 000 bis 1 800 029.
