# Task_15: KI-Wirtschaft (Research)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_15.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Ein Computergegner baut ohne geschenkte Rohstoffe eine funktionierende Siedlung.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_10 archiviert; in der Reihenfolge nach Task_14.
- **Relevantes Vorwissen:** 
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Ziele als Abhängigkeitsnetz, Nutzen fließt zu Voraussetzungen zurück: https://www.cse.unr.edu/~quiroz/inc/docs/cig2007.pdf
  - Arbeit zu einer RTS-KI ohne geschenkte Rohstoffe: https://ntnuopen.ntnu.no/ntnu-xmlui/bitstream/handle/11250/251139/348419_FULLTEXT01.pdf?sequence=1

## Umfang

**Gehört dazu:**

- Bauplanung, Standortwahl, Arbeitskräfte, Handel
- Reaktion auf Engpässe
- Fehlersuch-Anzeige der KI-Gründe

**Gehört nicht dazu:**

- Angriff und Persönlichkeiten (Task_16)

## Research vorab

Vom Nutzer für diesen Task gewählt. Vor dem ersten Code (aber nach der `RUN_`-Umbenennung) wird die Theorie aufgearbeitet. Erst wenn die Aufarbeitung steht, beginnen die Umsetzungsschritte.

- **Zu klärende Fragen:** Bewertungsverfahren, feste Baupläne oder Mischung? Wie plant die KI Vorprodukte vorausschauend? Wie vermeidet sie Hin-und-her-Entscheidungen?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_15-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** [docs/research/Task_15-opponent-economy.md](../../docs/research/Task_15-opponent-economy.md)

## Umsetzungsschritte

1. KI erhält nur Informationen, die ein Spieler hätte, und handelt nur über Spielbefehle.
2. Bedarf bewerten und das wichtigste Ziel wählen.
3. Standorte nach Laufweg, Fluss und Schutz bewerten.
4. Rechenzeit über Takte verteilen.
5. Automatische Läufe auf vielen Karten auswerten.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- KI nutzt keine Befehle, die Spielern verwehrt sind.
- Nach Verlust der Käserei stellt sie die Versorgung wieder her.
- Gleicher Startwert führt zu gleichen Entscheidungen.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Auf 95 von 100 Zufallskarten hat die KI nach 15 Minuten eine wachsende, versorgte Siedlung.
- KI braucht im Mittel höchstens 2 ms je Takt und Gegner auf dem Laptop.

## Offene Fragen / Annahmen

- Annahme: Budget von 2 ms.

## Notizen zu diesem Task

- **Aus Task_04 (2026-12-25):** Ein einfacher Computergegner ohne geschenkte Waren besteht (`crates/sim/src/opponent.rs`); Messwerte in `docs/demo.md`.

- **Aus Task_08 (2026-12-26):** Der Computergegner baut keine Wege. Ein Spielprogramm mit eigenen Wegen gewann kaum öfter, der Nutzen zeigt sich vor allem in der Ausbeute der Träger.

- **Aus Task_09 (2026-12-26):** Der Computergegner baut nur die Käserei, weder Brunnen noch Festwiese. Wer für sein Volk sorgt, gewinnt deshalb auf "schwer" 57 % (als Aufbauer 70 %) statt rund 40 %. Beides einfach zuzuschalten machte "schwer" zu hart; seine Volkspflege muss zusammen mit der Wirtschaft abgestimmt werden (`docs/demo.md`).

- **Aus Task_10 (2026-12-27):** Der Computer baut keine Ketten und handelt nur auf "schwer" als Antwort auf den Spieler. Siegquoten "schwer" (Startwerte 5000 bis 5119): ohne Zusatz 41 %, Markt 51 %, Volkssorge 54 %, beides 57 %; Ziel rund 40 %. Anfänger verlieren auf "mittel" durch den Markt (69 statt 82 von 120). Einfaches Verkaufen von Überschuss machte den Computer im Versuch schwächer. Auf 256 Feldern nicht neu gemessen. Tabelle: `docs/demo.md`.

- **Aus Task_12 (2026-12-28):** Die neuen Arten helfen einem einfachen Spieler über ganze Partien kaum (schwer 301 statt 288, mittel 392 statt 427 von 480 Siegen). Der Anfänger ohne Ritter gewinnt auf schwer nur 15 %. Beim Abstimmen mitmessen.

- **Aus Task_13 (2026-12-28):** Auf mittel bringen Mauern dem Spieler keinen messbaren Vorteil (42 ohne, 41 mit Palisade oder Stein von 48 Siegen), auf schwer schon (22, 34 und 31). Ein Steinring kostet rund 1500 Stein und schließt sich nur mit mehreren Steinbrüchen. Der Anfänger gewinnt auf schwer nur 14 bis 20 %.

- **Aus Task_14 (2026-12-28):** Siegquoten unverändert: mittel 76, schwer 44, leicht 100 %. Der Computer baut weder Gerät noch Nebentor, das Holz dafür (10 bis 90 je Gerät) ist in seiner Wirtschaft nicht eingeplant.

- **Nachweise (2026-12-29):** 692 Rust-Tests und 1761 TypeScript-Tests bestanden, dazu 67 Browser-Tests in Chromium und 6 in Firefox und WebKit. Kein bestehender Test geändert.
- **Eigene Nachmessung:** Frische Karten 8123400 bis 8123499: 98 bis 100 von 100 in allen sieben Fällen. Siegquoten (8300000 bis 8300119, je 360 Partien): mittel 75, schwer 38, leicht 100 %. Früher Überfall (8200000 bis 8200059, 540 Partien): Eine Burg fiel vor Minute 8, auf "leicht"; die Agentenmessung hatte keine.
- **Kriterium 95 von 100 (Agentenmessung, Karten 970000 bis 970099, friedlicher Gegenspieler):** 128 Felder leicht, mittel und schwer je 100; 96 Felder mittel 98, schwer 97; 256 Felder mittel und schwer 99. Maßstab: Research, Abschnitt 9; Test `tests/sim/town_goal.rs`. Der alte Computer bestand auf 128 Feldern nach demselben Maßstab bereits 96 bis 99 (andere Karten), das Kriterium allein zeigt also keinen Fortschritt.
- **Kriterium 2 ms (Agentenmessung, Chrome, gedrosselter Laptop):** im Mittel höchstens 0,16 ms je Schritt. Schlechtester einzelner Schritt 17,4 ms, vorher 14,8.
- **Tests zum Task:** nur Spielerbefehle und nur sichtbares Wissen `tests/sim/town.rs`; Käserei und andere Verluste `town_recovery.rs`; früher Überfall `town_raid.rs`; gleiche Entscheidungen `town.rs` und `tests/e2e/town-determinism.spec.ts`.
- **Siegquoten des Spielers (Agentenmessung, je 360 Partien, fünf Reihen):** mittel 76 bis 82, schwer 38 bis 44, leicht 99 bis 100 %.
- **Vom Agenten entschieden (Auftrag vom 2026-12-25):** Der Markt zeigt beiden Seiten, wie viel Eisen der Gegner gekauft hat, damit der Computer nichts Verborgenes weiß.

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [x] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [x] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

Vor der Archivierung vom Agenten auszufüllen. Schreibe so, dass ein Agent, der diesen Task nie gesehen hat, davon bei späteren Tasks profitiert:

- **Umgesetzt (und Abweichungen vom Plan):** Bedarf nach festen Stufen in `crates/sim/src/steward.rs`, Ausführung `town.rs`, Wege `roads.rs`, Sicht auf den Gegner `sight.rs`; Fehlersuch-Anzeige mit `?steward=1`. Einfacher als im Research geplant, Unterschiede dort in Abschnitt 14.
- **Learnings & Stolpersteine:** Ein fester später Termin für die Kaserne sah in den Siegquoten gut aus, ließ aber zwei frühe Trupps die Burg nehmen: Die Messspieler greifen erst mit fünf Trupps an. Frühe Überfälle deshalb immer eigens messen. Notbedarf muss vor dem Heer kommen, sonst bleibt die Siedlung ohne Holzfäller hängen.
- **Wichtige Entscheidungen und ihre Gründe:** Wege und geschützte Plätze machten den Computer stärker; dafür hat "mittel" weniger Ritter und "schwer" 60 statt 74 Bewohner als Ziel. Den Brunnen gräbt nur "leicht". Handel bleibt eine Antwort auf "schwer", weil bestehende Tests das festlegen.
- **Auswirkungen auf Folge-Tasks:** Notizen in Task_16, 17 und 18.
- **Hinweise zu Tests und Befehlen:** `docs/testing.md`, Zeilen zur Siedlung. Zum Einstellen und zum Nachweis verschiedene Startwerte nehmen; 910000 bis 910099, 940000 bis 940099 und 970000 bis 970099 sind verbraucht.
