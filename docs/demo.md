# Spielbare Demo (Task_04)

> Wann lesen: vor Arbeiten an Simulation, Anzeige oder Oberfläche der Demo.

Auftrag des Nutzers vom 24.12.2026: selbständig weiterarbeiten, bis es eine erste brauchbare Demo zum Spielen gibt. Die Demo ist eine kleine, vollständige Partie gegen einen Computergegner. Sie nimmt vereinfachte Teile der Tasks 05 bis 17 vorweg; diese Tasks ersetzen oder vertiefen sie später. Alle Zahlen sind Startwerte.

## Partie

- Karte: Neue Partien beginnen auf einem kleinen Land mit 128 x 128 Feldern (1 Feld = 4 m), aus einem Startwert erzeugt, siehe `docs/architecture.md`, "Simulation: Länder". Der Startwert steht auf der Startseite und lässt sich dort kopieren und eintragen. "kleine Karte" und "große Karte" (256 x 256 Felder) stehen auf der Startseite zur Wahl, die letzte bleibt gemerkt. `?seed=7&size=256&seats=4` geht vor; vier Sitze sind nur über die Adresse zu erreichen.
- Das Land der ersten Demo hat 96 x 96 Felder und dient nur noch Tests und Messungen. Ein Fluss trennt beide Seiten, eine Brücke und zwei Furten führen hinüber. Beide Burgen haben Wald, Stein, Eisen und Ufer in ähnlicher Entfernung (Abweichung der Laufwege höchstens 25 %). Alle Übergänge sind von beiden Burgen aus erreichbar.
- Du wählst auf der Startseite dein Haus und das deines Gegners; Vorgabe sind Binsenfurt und Sturmhut. "Zugelost" lost den Gegner bei jedem Start neu. Der Browser merkt sich die Wahl. Dein Haus ändert nur Name, Wappen und Farbe.
- Sieg: Marktburg des Gegners zerstört oder alle drei Marktrechte insgesamt zehn Minuten gehalten. Niederlage: Der Gegner schafft eines davon, oder du gibst auf.
- Marktrechte (vom Agenten entschieden, Auftrag vom 2026-12-25): Nach dem Frieden gewinnt ein Marktrecht, wer 45 Sekunden allein an einem Markt steht, mit einem Trupp ab 4 Mann, der nicht flieht und weniger als 5 Felder entfernt ist. Es bleibt ohne Wache, bis das andere Haus dasselbe schafft. Geht eines von dreien verloren, ruht die Frist. Auf einem Markt darf niemand Gebäude oder Mauern bauen, Wege schon. Lasche, Karte und Meldungen zeigen den Stand, die Auswertung nennt den Siegweg.
- Computer und Marktrechte (vom Agenten entschieden, Auftrag vom 2026-12-25): Hältst du alle drei Rechte, schickt er auf jeder Stufe bis zu zwei Trupps zum nächsten Markt, auch wenn seine Burg bedroht ist. Einen eingezäunten Markt lässt er aus, solange ein anderer offen ist. Sind alle versperrt, geht er gegen den nächsten Zaun vor, und seine nächste Fehde kommt früher. Auf "mittel" und "schwer" greift er auch von selbst nach Rechten, aber nur, solange vier bereite Trupps daheim bleiben, auf "leicht" nie.

  Nachweis (30.12.2026, `house_balance.rs` und `rights_balance.rs`). Vorher ist Commit 7856ab9 ohne Marktrechte. 36 Partien je Zeile auf 128 Feldern ab Startwert 1 700 000, Median in Minuten:

  | Partie | Stufe | vorher | 3 daheim | 4 daheim (gewählt) |
  |---|---|---|---|---|
  | Computer gegen Computer | leicht | 51 | 51 | 51 |
  | | mittel | 35 | 39 | 33 |
  | | schwer | 40 | 40 | 39 |
  | Aufbauer gegen Computer (Siege) | leicht | 17 (36) | 17 (36) | 17 (36) |
  | | mittel | 23 (29) | 23 (29) | 23 (29) |
  | | schwer | 37 (25) | 40 (24) | 36 (24) |
  | Wer auffüllt (Siege) | mittel | 26 (29) | 26 (30) | 26 (28) |
  | | schwer | 33 (15) | 33 (18) | 32 (16) |
  | Anfänger (Siege) | mittel | 29 (21) | 30 (26) | 29 (18) |
  | | schwer | 41 (7) | 37 (7) | 34 (6) |
  | Spieler besetzt nur Märkte, stürmt nie (Siege) | leicht | 60 (0) | 47 (26) | 47 (26) |
  | | mittel | 56 (0) | 57 (5) | 53 (11) |
  | | schwer | 47 (0) | 56 (6) | 51 (11) |

  Mit 3 daheim dauerten die Duelle auf "mittel" 4 Minuten länger, erlaubt sind 3. Deshalb gilt der Rückfallwert 4. Gegenprobe mit je 240 Duellen (1 700 010 bis 1 700 029): mittel 33, 36, 34 und schwer 35, 38, 36 Minuten (vorher, 3, 4 daheim). Die Marktrechte verkürzen Duelle also nicht. Mit 4 daheim wechselt ein Markt in diesen Duellen 1,2 mal je Partie auf "mittel" und 2,7 mal auf "schwer", und keines endete durch Marktrecht. Wer nur Märkte besetzt, gewinnt ausschließlich durch Marktrecht.

  Zäune um Märkte (30.12.2026, `fencers` in `rights_balance.rs`): derselbe Spieler, der nur Märkte besetzt, zieht um jeden gewonnenen Markt eine Palisade im Abstand 4. Er zahlt das Holz, sie steht aber sofort und braucht kein Lagerhaus. Je 36 Partien wie oben, Siege des Spielers, alle durch Marktrecht, in Klammern der Median in Minuten. "Vorher" blieb der Computer vor dem Zaun stehen:

  | Stufe | ohne Zaun | mit Zaun, vorher | mit Zaun, jetzt |
  |---|---|---|---|
  | leicht | 26 (47) | 34 (29) | 29 (41) |
  | mittel | 11 (53) | 31 (32) | 17 (47) |
  | schwer | 10 (51) | 27 (31) | 13 (42) |

  Ein Zaun kostet den Gegner also Zeit und hilft, ist aber kein sicherer Sieg mehr. "Ohne Zaun" ist mit dem heutigen Stand gemessen, auf "schwer" waren es vorher 11.

  Auf 256 Feldern endeten alle 30 Duelle, 10 je Stufe (Median leicht 53, mittel 50, schwer 41 Minuten, vorher 53, 44, 42). Bei 10 Partien sagen Unterschiede von einigen Minuten nichts. Keines endete durch Marktrecht.

  **Partielängen mit Marktrechten auf beiden Landgrößen** (31.12.2026, neue Startwerte ab 1 800 000, Stand 83ec096, nativ gerechnet, 4 daheim). 128 Felder: 36 Partien je Zelle, nur zur Absicherung der Zahlen oben. 256 Felder: 120 Partien je Zelle; Duelle auf 10 Ländern mit allen zwölf Paarungen, Spielprogramme auf 30 Ländern gegen jedes Haus. Zuerst die Siege des Spielers, dann in Minuten Median (unteres bis oberes Viertel):

  | Partie | Stufe | 128 Felder | 256 Felder | 256: vor Minute 40 |
  |---|---|---|---|---|
  | Computer gegen Computer | leicht | 50 (42 bis 55) | 57 (49 bis 60) | 13 |
  | | mittel | 31 (26 bis 36) | 42 (37 bis 50) | 42 |
  | | schwer | 35 (32 bis 40) | 46 (41 bis 56) | 26 |
  | Aufbauer | leicht | 36 von 36; 18 (17 bis 23) | 120 von 120; 20 (18 bis 23) | 116 |
  | | mittel | 27; 27 (21 bis 34) | 110; 28 (23 bis 36) | 94 |
  | | schwer | 20; 35 (26 bis 43) | 85; 38 (29 bis 47) | 63 |
  | Wer auffüllt | leicht | 36; 18 (17 bis 22) | 120; 19 (18 bis 23) | 119 |
  | | mittel | 29; 29 (21 bis 42) | 116; 30 (23 bis 40) | 88 |
  | | schwer | 18; 32 (21 bis 45) | 81; 41 (31 bis 48) | 53 |
  | Anfänger | leicht | 34; 27 (17 bis 42) | 118; 24 (19 bis 30) | 105 |
  | | mittel | 15; 34 (29 bis 45) | 88; 40 (28 bis 49) | 60 |
  | | schwer | 7; 33 (28 bis 47) | 34; 42 (34 bis 52) | 50 |
  | Spieler besetzt nur Märkte, stürmt nie | leicht | 25; 44 (41 bis 60) | 68; 57 (48 bis 60) | 12 |
  | | mittel | 7; 51 (45 bis 57) | 25; 59 (55 bis 60) | 4 |
  | | schwer | 5; 49 (40 bis 56) | 12; 59 (52 bis 60) | 8 |

  - Jede der 540 kleinen und 1800 großen Partien endete, spätestens in Minute 60.
  - Das kleine Land bestätigt die Zahlen oben: Abweichungen bis 5 Minuten und einige Siege sind bei 36 Partien Zufall.
  - Auf dem großen Land dauern Duelle im Median 7 bis 11 Minuten länger. Der Aufbauer braucht 1 bis 3 Minuten mehr, auf "schwer" liegen alle drei Spielweisen, die stürmen, mit 38 bis 42 Minuten über der Ziel-Länge von 20 bis 35.
  - **Siegweg:** Kein Duell endete durch Marktrecht, auf keiner Größe. Auf 256 Feldern gewann der Computer so 11 von 360 Partien gegen Aufbauer, Auffüller und Anfänger auf "schwer" (3, 5, 3), auf "leicht" und "mittel" keine. Wer nur Märkte besetzt, gewann dort alle seine 105 Siege durch Marktrecht, den frühesten in Minute 34.
  - Wechsel eines Markts je Duell auf 256 Feldern: leicht 0, mittel 1,5, schwer 4,5. Alle drei Rechte hatte ein Computer dort in höchstens 11 von 120 Duellen auf "mittel" und 54 auf "schwer", aber nie zehn Minuten lang.
  - **Das große Land ist für den Spieler leichter.** Siege auf 256 Feldern gegen die je 800 Partien auf 128 Feldern weiter unten ("Vier Häuser"): "mittel" Aufbauer 92 statt 86 %, wer auffüllt 97 statt 83 %, Anfänger 73 statt 54 %; "schwer" 71 statt 57, 68 statt 54 und 28 statt 16 %. Im Mittel der drei also 87 % auf "mittel" (Ziel 70 bis 85) und 56 % auf "schwer" (Ziel 33 bis 50). Keine Werte geändert.

  Rechenzeit je Schritt, zwei Computer auf "schwer", nativ auf einem Kern, je zwei Läufe: auf 128 Feldern im Mittel 94 bis 95 µs (vorher 94 bis 98), auf 256 Feldern 186 bis 192 µs (186 bis 190), schlechtester Schritt 10,4 und 27,5 ms (10,8 und 26,8).
- Ziel-Länge: 12 bis 25 Minuten auf "leicht", 18 bis 30 auf "mittel", 20 bis 35 auf "schwer". Gemessen mit einfachen Spielprogrammen. Eine Fehde-Ankündigung geht jedem Angriff 60 Sekunden voraus.

  Auf dem kleinen Land mit 128 Feldern, auf dem neue Partien spielen (je 120 Partien, Startwerte 2000 bis 2119):

  | Stufe | Spielweise | Siege / Niederlagen / offen | Minuten: kürzeste, unteres Viertel, Median, oberes Viertel, längste |
  |---|---|---|---|
  | leicht | Aufbauer | 120 / 0 / 0 | 15, 17, 18, 19, 31 |
  | leicht | Aufbauer, füllt Trupps auf | 120 / 0 / 0 | 16, 17, 18, 19, 30 |
  | leicht | Anfänger ohne Ritter | 120 / 0 / 0 | 16, 18, 20, 25, 47 |
  | leicht | Verteidiger, greift nie an | 2 / 118 / 0 | 58, 60, 60, 60, 60 |
  | mittel | Aufbauer | 104 / 16 / 0 | 13, 20, 24, 30, 56 |
  | mittel | Aufbauer, füllt Trupps auf | 99 / 21 / 0 | 13, 21, 24, 35, 57 |
  | mittel | Anfänger ohne Ritter | 79 / 41 / 0 | 13, 24, 32, 42, 59 |
  | mittel | Verteidiger, greift nie an | 3 / 117 / 0 | 13, 57, 59, 60, 60 |
  | schwer | Aufbauer | 61 / 59 / 0 | 13, 28, 33, 44, 56 |
  | schwer | Aufbauer, füllt Trupps auf | 52 / 68 / 0 | 13, 30, 36, 47, 60 |
  | schwer | Anfänger ohne Ritter | 21 / 99 / 0 | 13, 30, 35, 47, 59 |
  | schwer | Verteidiger, greift nie an | 0 / 120 / 0 | 13, 51, 56, 59, 60 |

  | Stufe | Frühester erster Schaden | Wer nichts tut (Median) |
  |---|---|---|
  | leicht | 9:30 | verliert, 18 min |
  | mittel | 7:50 | verliert, 13 min |
  | schwer | 6:57 | verliert, 12 min |

  Vom Agenten entschieden (Auftrag vom 2026-12-25): Auf neuen Ländern hat der Computer auf "mittel" 54 statt 66 Bewohner als Ziel und auf "schwer" weniger Ritter (`Difficulty::data_on`). Mit den alten Werten gewann der Aufbauer auf "mittel" 180 von 240 Partien, der Anfänger nur 117; mit den neuen sind es 201 und 162, wer auffüllt 195 (Startwerte 2000 bis 2119 und 3000 bis 3119). Über die drei Spielweisen sind das 78 % Siege, auf dem Land mit 96 Feldern 74 %. Eine Gegenprobe mit anderen Startwerten (5000 bis 5119) ergab 105, 102 und 85 Siege von 120, also 81 %.

  Beide Tabellen sind nach Task_16, A5 neu gemessen, ohne Häuser (30.12.2026), die Zahlen im Absatz darüber stammen von davor. Über drei Reihen (Startwerte 2000 bis 2119, 7000 bis 7119 und 9000 bis 9119) und die ersten drei Spielweisen, je Stufe also 1080 Partien, gewinnt der Spieler:

  | Stufe | vor den Wegen | mit Wegen | mit Volk und Speisen |
  |---|---|---|---|
  | mittel | 868 (80 %) | 855 (79 %) | 814 (75 %) |
  | schwer | 450 (42 %) | 422 (39 %) | 455 (42 %) |

  Diese Spielprogramme bauen weder Wege noch Brunnen, Käserei oder Festwiese. Bauen sie diese drei aus dem Überschuss, gewinnen sie in denselben drei Reihen öfter (`tests/sim/folk_styles.rs`, je 360 Partien, ohne und mit den drei Gebäuden):

  | Spielweise | mittel | schwer |
  |---|---|---|
  | Aufbauer | 300, 318 | 204, 251 |
  | wer auffüllt | 290, 310 | 159, 217 |
  | Anfänger | 224, 267 | 92, 144 |
  | zusammen | 75 %, 83 % | 42 %, 57 % |

  Bekannte Abweichung: Wer für sein Volk sorgt, liegt damit auf "schwer" über dem Ziel von rund 40 %. Zwei Versuche mit den Startwerten 2000 bis 2119 halfen nicht. Baut der Computer ab 60 Bewohnern Brunnen und Festwiese, gewinnt der Spieler ohne die drei Gebäude nur noch 74 statt 141 von 360 Partien, mit ihnen 123 statt 187. Baut er nur den Brunnen, sind es 124 und 184.

  Mit Ketten und Markt (27.12.2026, `trade_styles.rs` und `trade_mix.rs`, Startwerte 5000 bis 5119, mit denen nichts eingestellt wurde; Siege von je 120: Aufbauer, wer auffüllt, Anfänger; in Klammern die mittlere Dauer beim Aufbauer):

  | Zusätzlich gebaut | mittel | schwer |
  |---|---|---|
  | nichts | 106, 103, 82 = 81 % (24 min) | 72, 49, 25 = 41 % (33 min) |
  | Markt | 108, 104, 69 = 78 % (22 min) | 82, 68, 32 = 51 % (27 min) |
  | Markt, Schmiede | 107, 102, 51 = 72 % (*) | 66, 58, 24 = 41 % (28 min) |
  | Markt, Tuch, Anlegestelle | 95, 95, 52 = 67 % (*) | 75, 65, 27 = 46 % (27 min) |
  | Brot von Anfang an | 92, 83, 51 = 63 % (28 min) | 52, 34, 12 = 27 % (31 min) |
  | Brot aus dem Überschuss | nicht gemessen | 78, 61, 27 = 46 % (32 min) |
  | zwei Käsereien aus dem Überschuss | nicht gemessen | 69, 60, 27 = 43 % (31 min) |
  | alles | 72, 70, 25 = 46 % (24 min) | 52, 46, 16 = 32 % (26 min) |
  | Sorge um das Volk | nicht gemessen | 82, 67, 46 = 54 % (31 min) |
  | Sorge um das Volk und Markt | nicht gemessen | 83, 79, 44 = 57 % (26 min) |

  (*) gemessen vor der letzten Änderung an Floß und Computer. Der Computer handelt auf "mittel" nicht. Auf "leicht" gewinnt der Spieler mit Markt alle 360 Partien, mit allem 357.

  Nach der Wegfindung aus Task_11 ist die Zeile "nichts" noch einmal gemessen, mit denselben Siegen.

  Vom Agenten entschieden (Auftrag vom 2026-12-25): Nur auf "schwer" antwortet der Computer auf einen Markt mit einem eigenen. Mehr Ritter bildet er erst aus, wenn der Spieler Eisen gekauft hat: ab 40 und ab 120 Stück je ein Trupp mehr unter vieren. Stehen beim Spieler Markt und Festwiese, baut auch er ab 60 Bewohnern eine Festwiese; ohne das gewänne der Spieler mit beidem 72 %.

  Mit den sechs Truppenarten, Höhe, Flucht und Pionieren (28.12.2026, Siege von je 120: Aufbauer, wer auffüllt, Anfänger; diese drei nutzen nur die ersten drei Arten). Eingestellt ist mit 5000 und 11000, die beiden anderen Reihen sind die Gegenprobe:

  | Startwerte | mittel, vorher | mittel, jetzt | schwer, vorher | schwer, jetzt |
  |---|---|---|---|---|
  | 5000 bis 5119 | 107, 98, 68 = 76 % | 113, 104, 78 = 82 % | 73, 68, 24 = 46 % | 74, 62, 15 = 42 % |
  | 7000 bis 7119 | 96, 100, 58 = 71 % | 104, 104, 67 = 76 % | 69, 63, 17 = 41 % | 60, 66, 21 = 41 % |
  | 11000 bis 11119 | 112, 108, 75 = 82 % | 110, 104, 71 = 79 % | 72, 65, 21 = 44 % | 73, 61, 24 = 44 % |
  | 13000 bis 13119 | 105, 100, 62 = 74 % | 108, 105, 71 = 79 % | 74, 62, 24 = 44 % | 58, 60, 21 = 39 % |
  | 91000 bis 91119 | nicht gemessen | 112, 104, 71 = 80 % | nicht gemessen | 62, 60, 16 = 38 % |

  Über die vier üblichen Reihen sind das 79 % auf "mittel" (vorher 76) und 41 % auf "schwer" (vorher 44), in der neuen allein 80 und 38 %. Auf "leicht" gewinnt der Spieler alle 360 Partien (5000 bis 5119) und 358 von 360 (91000 bis 91119). Keine Partie blieb offen. Median beim Aufbauer: "mittel" 21 bis 22 Minuten (vorher 24 bis 25), "schwer" 32 bis 41 (29 bis 31), "leicht" 17 bis 18 (18).

  **Früher Überfall** (`town_raid.rs`, 600000 bis 600119, Siege des Spielers von 120, gemessen nach Task_16, A5 ohne Häuser, in Klammern vor Task_16). Die Spielprogramme oben greifen erst mit fünf Trupps an und zeigen deshalb nicht, ob der Computer am Anfang wehrlos ist:

  | Angreifer | leicht | mittel | schwer |
  |---|---|---|---|
  | zwei Trupps Speerträger ab Minute 4,5 auf die Burg | 7 (8) | 1 (3) | 0 (0) |
  | jeder Trupp auf die Holzfäller, ab fünf auf die Burg | 110 (110) | 43 (55) | 20 (29) |
  | dasselbe ohne Ritter | 96 (94) | 12 (19) | 2 (4) |

  In beiden Messungen fiel keine Burg vor Minute 8, vor Task_16 in einer Gegenprobe (8200000 bis 8200059) eine von 540, auf "leicht". Der erste Trupp des Computers steht im Median nach 5:44 (leicht), 3:32 (mittel) und 3:34 (schwer).

  Zwischenstand nach der geschlossenen Verteidigung (Task_16, A3), andere Startwerte (2000 bis 2119), in Klammern direkt davor: zwei Trupps 13 (10), 4 (9), 1 (0); Räuber 99 (109), 27 (50), 9 (28); ohne Ritter 90 (91), 10 (18), 2 (3). Nach der Nachbesserung von A1 bis A4 auf denselben Startwerten: zwei Trupps 11, 0, 0; Räuber 105, 30, 18; ohne Ritter 95, 9, 2. Mit der Entscheidung ab Minute 25 (A5): zwei Trupps 12, 0, 0, davon eine Burg vor Minute 8; Räuber 113, 33, 17; ohne Ritter 98, 11, 2.

  Mit Volk und Markt (`trade_mix.rs`, 5000 bis 5119, Aufbauer, wer auffüllt, Anfänger):

  | Zusätzlich gebaut | mittel, vorher | mittel, jetzt | schwer, vorher | schwer, jetzt |
  |---|---|---|---|---|
  | Markt | 113, 111, 54 = 77 % | 117, 113, 67 = 82 % | 89, 77, 26 = 53 % | 69, 82, 13 = 45 % |
  | Sorge um das Volk | 109, 113, 83 = 84 % | 116, 113, 94 = 89 % | 90, 82, 40 = 58 % | 86, 81, 38 = 56 % |
  | beides | 116, 114, 82 = 86 % | 119, 119, 99 = 93 % | 96, 96, 41 = 64 % | 93, 101, 31 = 62 % |

  Vom Agenten entschieden (Auftrag vom 2026-12-25): Auf neuen Ländern hat der Computer auf "mittel" 52 Bewohner und auf "schwer" 60 als Ziel und von sich aus höchstens einen Trupp Ritter unter vieren. Ab Minute 15 wachsen beide um 4 Bewohner je Minute, "leicht" um 2, aber nur, solange weniger als 12 Leute ohne Arbeit und Waffen sind. Auf "leicht" gräbt er ab Minute 12 einen Brunnen. Auf allen Stufen legt er aus übrigem Holz Wege zu seinen Betrieben. Holzfäller und Nahrung ersetzt er, bevor er weitere Trupps aufstellt.

  **Steht seine Siedlung?** Maßstab und Grenzwerte stehen seit vor dem ersten Code in `docs/research/Task_15-opponent-economy.md`, Abschnitt 9. Bestanden von 100 Karten, die beim Einstellen niemand angesehen hat (970000 bis 970099, ein einziger Lauf von `town_goal.rs`):

  | Land | leicht | mittel | schwer |
  |---|---|---|---|
  | 96 Felder | nicht gemessen | 98 | 97 |
  | 128 Felder | 100 | 100 | 100 |
  | 256 Felder | nicht gemessen | 99 | 99 |

  Was fehlt, sind auf 96 Feldern unbesetzte Betriebe (3 Karten) und die Nahrungsbilanz (3), auf 256 Feldern eine einzige Karte (970098) mit zu schlechter Stimmung, auf "schwer" dort auch zu wenig Nahrung und Leute. Kein Gebäude steht ohne Weg: Er baut keinen Ring und kein Gebäude, das ein eigenes abschneidet, und hält die Straße vor dem Burgtor frei.

  Die Rechenzeit eines ganzen Schritts in Chrome, je sechs Partien von 12 Minuten, alt und neu nacheinander auf demselben, zu der Zeit gedrosselten Laptop (rund viermal langsamer als sonst): im Mittel 0,06 bis 0,08 ms auf 128 und 0,12 bis 0,16 ms auf 256 Feldern (vorher 0,06 und 0,10 bis 0,11). Der schlechteste einzelne Schritt dauerte 16,3 und 17,4 ms (vorher 7,3 und 14,8).

  Bekannte Abweichungen:
  - Mit Markt oder Sorge um das Volk gewinnt der Spieler auf "schwer" weiter mehr als die angestrebten rund 40 %.
  - Partien auf "leicht" und die des Aufbauers auf "mittel" sind im Median kürzer als die angestrebten 25 Minuten, auf "mittel" etwa zwei Minuten kürzer als vorher.
  - Der Anfänger gewinnt auf "schwer" nur 17 % (vorher 18).
  - Mauern helfen auf "mittel" weiter nicht (`walls_balance.rs`, 31000 bis 31047, Siege von 48: ohne 46, Palisade 45, Stein 43, Stein mit vier Steinbrüchen 42), auf "schwer" nur die Palisade und der Stein mit vier Steinbrüchen (29, 35, 21, 32).
  - Auf "leicht" baut er nach Minute 12 nur noch Brunnen, einzelne Häuser und Wege. Der Plan der Siedlung gleicht sich auf allen Karten, nur Orte und Wege unterscheiden sich.

  Bekannte Abweichungen aus den Messungen mit Ketten und Markt (27.12.2026):
  - Das Ziel auf "schwer" sind rund 40 %. Der Markt allein liegt darüber, Sorge um das Volk mit Markt deutlich, und diese Partien dauern 26 statt 33 Minuten. Mit den Startwerten 2000 bis 2119, auf die der Computer eingestellt ist, sind es 40 und 54 %, mit 7000 bis 7119 41 und 51 %.
  - Der Anfänger ohne Ritter verliert auf "mittel" durch den Markt, obwohl der Computer dort nicht antwortet: Steinbruch und Markt kosten ihn früh Holz und Leute. Auf "schwer" schadet ihm der Markt nicht mehr.
  - Wer nach festem Plan alles oder früh Brot baut, dem fehlen Leute für das Heer.

  Nach 15 Minuten ohne Kampf liegen alle sechs Bauweisen im Gesamtwert höchstens 5 % auseinander (1809 bis 1902 Münzen). Das sagt wenig über die Stärke im Kampf: Der Wert der Truppen allein reicht von 190 bis 314 Münzen. Nach 35 friedlichen Minuten liegt vorn, wer handelt: alles 5512, Tuch 5396, Schmiede 4936, Markt 4909, Brot 4572, nichts davon 4514; die Truppen allein 1765 (Brot) bis 2704 (alles).

  Vom Agenten entschieden (Auftrag vom 2026-12-25): Der Computer baut eine Käserei erst ab 60 Bewohnern, also nur auf "schwer". Ab 36 Bewohnern gewann der Anfänger auf "mittel" nur 55 von 120 Partien statt 75.

  Auf dem Land mit 96 Feldern, das nur noch Tests nutzen (je 120 Partien, Startwerte 2000 bis 2119):

  | Stufe | Spielweise | Siege / Niederlagen / offen | Minuten: kürzeste, unteres Viertel, Median, oberes Viertel, längste |
  |---|---|---|---|
  | leicht | Aufbauer | 120 / 0 / 0 | 16, 17, 19, 22, 43 |
  | leicht | Aufbauer, füllt Trupps auf | 120 / 0 / 0 | 16, 17, 19, 23, 31 |
  | leicht | Anfänger ohne Ritter | 120 / 0 / 0 | 16, 18, 24, 28, 53 |
  | leicht | Verteidiger, greift nie an | 0 / 120 / 0 | 57, 60, 60, 60, 60 |
  | mittel | Aufbauer | 94 / 26 / 0 | 12, 20, 26, 33, 57 |
  | mittel | Aufbauer, füllt Trupps auf | 83 / 37 / 0 | 12, 21, 26, 32, 59 |
  | mittel | Anfänger ohne Ritter | 64 / 56 / 0 | 12, 27, 34, 43, 59 |
  | mittel | Verteidiger, greift nie an | 0 / 120 / 0 | 12, 44, 53, 59, 60 |
  | schwer | Aufbauer | 69 / 51 / 0 | 12, 22, 31, 38, 58 |
  | schwer | Aufbauer, füllt Trupps auf | 49 / 71 / 0 | 12, 24, 32, 41, 59 |
  | schwer | Anfänger ohne Ritter | 11 / 109 / 0 | 12, 26, 32, 44, 58 |
  | schwer | Verteidiger, greift nie an | 0 / 120 / 0 | 12, 40, 52, 58, 60 |

  "Offen" hieße: nach 90 Minuten abgebrochen. In dieser Messung kam das nicht vor, die längste Partie dauerte 60 Minuten. Auf "schwer" dauert mehr als ein Viertel der Partien länger als 35 Minuten.

  Bei 120 Partien schwankt die Siegquote um etwa 9 Prozentpunkte nach oben und unten. Kleinere Unterschiede zwischen zwei Messungen sagen nichts aus. Der Rest dieses Absatzes stammt von vor Volk und Speisen. Auf "schwer" ergeben 240 weitere Partien (Startwerte 5000 bis 5239) 115 Siege für den Aufbauer und 95 für den, der auffüllt. Vor der Behebung des Pendelns (siehe unten) waren es 133 und 115; über alle 360 Partien gewinnt der Aufbauer auf "schwer" jetzt 47 % statt 54 %, wer auffüllt 41 % statt 48 %. "schwer" ist damit wohl etwas schwerer geworden.

  | Stufe | Frühester erster Schaden | Wer nichts tut (Median) |
  |---|---|---|
  | leicht | 9:28 | verliert, 17 min |
  | mittel | 7:38 | verliert, 12 min |
  | schwer | 7:03 | verliert, 11 min |

## Regeln

- 10 Schritte pro Sekunde, nur Ganzzahlen, eigener Zufallsgenerator, Prüfsumme. Gleicher Startwert und gleiche Befehle ergeben denselben Stand.
- **Waren:** Holz, Stein, Eisen, Nahrung, Münzen. Waren zählen erst, wenn ein Träger sie zur Burg oder in ein Lager gebracht hat. Das Lager begrenzt jede Ware außer Münzen. Ist es voll, ruht der Abbau. Was ein Träger schon trägt, geht nicht verloren: Verlässt er vor vollem Lager die Arbeit, wird es über die Grenze hinaus eingelagert. Bis wieder Platz ist, tritt dort niemand neu an; sonst ließe sich die Grenze durch Anordnen und Abbrechen der Ausbildung beliebig umgehen.
- **Wege** (vom Agenten entschieden, Auftrag vom 2026-12-25): Eine Strecke geht von Punkt zu Punkt, höchstens 24 Felder (96 m) auf einmal, und kostet 1 Holz und 1 Sekunde Bauzeit je neuem Feld. Sie wirkt, sobald sie fertig ist. Träger gehen darauf doppelt so schnell, Trupps vier Zehntel schneller. Das gilt für beide Seiten, auch auf Wegen des Gegners. Trupps wählen einen Weg, wenn sie damit mindestens ein Zehntel der Zeit sparen. Auf neuen Ländern wirken die ausgetretenen Pfade von den Burgen zu Märkten und Übergängen von Anfang an genauso. Jeder sichtbare Weg wirkt, auch der kahle Platz vor dem Burgtor (6 x 2 Felder, auf neuen Ländern). Pfade von Haus zu Haus gibt es deshalb nicht mehr, und das Land mit 96 Feldern zeigt keine. Der schmale kahle Streifen rund um Gebäude ist kein Weg. Ein Haus darf auf einem Weg stehen und unterbricht ihn dann; das Band sagt es vor dem Bauen, das Fenster des Wegs danach. Ist das Haus fort, ist der Weg wieder da. Fahrspuren hat nur ein fertiger gebauter Weg, Pflöcke und Schnur stehen an einem, der noch nicht wirkt. Der Computer legt seit der eigenen Wirtschaft (29.12.2026) selbst Wege zu seinen Betrieben und nutzt alle.
- **Volk:** Bewohner brauchen Wohnraum und essen. Freie Bewohner besetzen Arbeitsplätze von selbst, Gebäude mit Vorrang zuerst, Arbeitsplätze mit vollem Lager zuletzt. Wer vor einem vollen Lager steht (ab 95 %), zählt als frei und kann zu den Waffen gerufen werden. Reicht die Nahrung keine Minute mehr, bekommen nach dem Vorrang die Nahrungsbetriebe ihre Leute zuerst, bis Vorrat für 2 Minuten da ist. Bewohner zahlen Münzen, bei guter Stimmung mehr. Soldaten essen mit und arbeiten nicht; ohne diese Grenze verhungerte ein großes Heer, ohne dass noch jemand Nahrung holen konnte.
- **Stimmung** (vom Agenten entschieden, Auftrag vom 2026-12-25): 50 plus acht benannte Gründe, zusammen immer 0 bis 100. Alle 2 Sekunden geht sie höchstens einen Punkt auf ihr Ziel zu, und die Gründe ergeben in jedem Schritt genau den angezeigten Wert.

  | Bedürfnis | Grund | Wirkung |
  |---|---|---|
  | Essen | Hunger | -35 |
  | Essen | Speisen auf dem Tisch: 1, 2, 3 Arten (4 mit Brot) | 0, +14, +20 (+24), bei Hunger 0 |
  | Essen | Vorrat für 2 Minuten | +6, bei Hunger 0 |
  | Geborgenheit | ohne Bett | -1 je Bewohner, höchstens -10 |
  | Geborgenheit | Verluste in den letzten 2 Minuten | -5 |
  | Geborgenheit | Wasser | bis +6, nach Anteil der Bewohner mit Brunnen |
  | Geselligkeit | besetzte Schenke | +8 |
  | Geselligkeit | Fest in den letzten 5 Minuten | +6 |

- **Speisen:** Fisch, Gemüse und Käse liegen getrennt im Lager und zählen zusammen als Nahrung. Gegessen wird zuerst der Vorrat der Burg, der keine Speise ist, dann reihum. Auf dem Tisch steht, was im Lager liegt oder in den letzten 2 Minuten gebracht wurde.
- **Käserei** (3 x 3 Felder, 40 Holz, 15 Stein, 3 Leute) bringt Käse und braucht weder Ufer noch Wald. **Brunnen** (2 x 2, 10 Holz, 20 Stein) versorgt Wohnhäuser bis 9 Felder von Mitte zu Mitte; die Burg hat eigenes Wasser. **Festwiese** (4 x 4, 30 Holz, 10 Münzen): höchstens alle 4 Minuten feiert das Volk von selbst, wenn nach dem Fest (1 Nahrung je 4 Bewohner) noch Vorrat für 2 Minuten bleibt, mindestens aber 40 Nahrung, und kein Feind nahe ist.
- **Warenketten, Markt und Flöße** (vom Agenten entschieden, Auftrag vom 2026-12-25). Alles ist eine Zugabe, die ersten Minuten kommen ohne aus. Mengen je Gang, Holz und Stein als Baukosten:

  | Betrieb | Kosten, Leute | Gang | Zweck |
  |---|---|---|---|
  | Kornfeld, Flachsfeld (3 x 3) | 20 / 0, je 2 | 3 Korn oder 3 Flachs, 27 s | Vorprodukt |
  | Mühle (3 x 3, nur am Ufer) | 80 / 40, 3 | 4 Korn zu 4 Mehl, 67 s | Vorprodukt |
  | Backhaus | 40 / 20, 2 | 3 Mehl zu 18 Brot, 27 s | Nahrung und vierte Speise |
  | Weberei | 40 / 20, 2 | 4 Flachs zu 2 Tuch, 35 s | Handelsware |
  | Schmiede | 40 / 30, 2 | 2 Eisen zu 2 Werkzeug oder 2 Waffen, 27 s | siehe unten |
  | Markt (3 x 3) | 30 / 20, 0 | | kaufen und verkaufen |
  | Anlegestelle (Ufer) | 30 / 10, 1 | alle 2 Minuten ein Floß mit 10 oder 20 Stück | verkaufen ohne Preisverfall |

  Ein Werkzeug verkürzt die Arbeit bei Holzfäller, Steinbruch oder Eisengrube 4 Minuten lang um ein Viertel. Waffen bekommt jeder neue Mann, solange welche da sind: 10 % mehr Schaden gegen Soldaten. Die Schmiede hört bei 20 Werkzeugen oder 24 Waffen auf. Brot macht länger satt: Zwei Brote reichen wie drei andere Speisen, nur bei Festen zählt es wie jede.
- **Marktpreise** gelten für beide Seiten gemeinsam, je Los von 10. Jeder Kauf verteuert das nächste Los, jeder Verkauf verbilligt es, höchstens 10 Stufen weit; jede Minute erholt sich der Preis um ein Viertel des Abstands. Kaufen und gleich verkaufen bringt immer Verlust. Eisen kostet in Ruhe 36 Münzen und bringt 24, Tuch 96 und 64, auf dem Floß 88.
- **Flöße** fahren nur beladen und nur mit der Strömung. Nach jedem Wechsel der Ware dauert das Beladen mindestens 15 Sekunden. Der Erlös kommt 30 Sekunden nach der Abfahrt, auch wenn die Anlegestelle inzwischen fort ist. Nahrung verlädt niemand. **Wann es lohnt:** Das Floß zahlt 110 % des Grundwerts, der Markt höchstens 80 %, und der Marktpreis bleibt. Das trägt den Mann an der Anlegestelle bei Tuch und wenn das Lager voll ist; die Erklärung der Anlegestelle sagt es so.
- **Zuzug und Wegzug:** Ab Stimmung 45 ziehen Leute zu, wenn Betten frei sind. Von 35 bis 44 kommt und geht niemand. Unter 35 zieht nach 20 Sekunden der erste fort, dann alle 15 Sekunden einer, aber nie einer der letzten 6, die nicht Soldat sind. Steigt die Stimmung vorher auf 35, beginnt die Frist neu. Leben 2 Minuten lang mehr Leute im Ort, als Betten da sind, zieht auch bei guter Stimmung alle 15 Sekunden einer fort, bis jeder ein Bett hat. Auch dann bleiben die letzten 6, und Soldaten gehen nie.
- **Burgtor:** Die Marktburg ist nur durch das Tor in der Südmauer erreichbar. Träger gehen hinein, laden im Torgang ab und kommen wieder heraus; neue Arbeiter kommen aus dem Hof. Der Computer lässt den Platz davor (6 x 4 Felder) frei, solange er anderswo bauen kann. Ist das Tor verbaut, zählt jedes freie Feld an der Burg, damit keine Ware liegen bleibt.
- **Rohstoffe** versiegen in der Demo nicht.
- **Trupps** entstehen im Waffenhaus aus Bewohnern und Waren. Sechs Arten, jede mit einer Aufgabe und mindestens einem Konter (vom Agenten entschieden, Auftrag vom 2026-12-25):

  | Art | Mann | Kosten | Konter | Aufgabe | Braucht |
  |---|---|---|---|---|---|
  | Spießknechte | 12 | 30 Holz, 20 Nahrung, 15 Münzen | Schildknechte | 250 % gegen Ritter zu Fuß, 170 % gegen Reiter | |
  | Bogenschützen | 10 | 35 Holz, 20 Nahrung, 20 Münzen | Ritter zu Pferd | schießen 7 Felder weit | |
  | Ritter zu Fuß | 8 | 40 Eisen, 30 Nahrung, 40 Münzen | Spießknechte | 165 % gegen Schildknechte, halber Pfeilschaden | |
  | Pioniere | 10 | 40 Holz, 20 Nahrung, 15 Münzen | Bogenschützen | bauen, ausbessern, 220 % gegen Gebäude | |
  | Schildknechte | 10 | 15 Holz, 10 Eisen, 20 Nahrung, 15 Münzen | Ritter zu Fuß | 38 % Pfeilschaden, 150 % gegen Spießknechte | Schmiede |
  | Ritter zu Pferd | 6 | 10 Holz, 35 Eisen, 40 Nahrung, 50 Münzen | Spießknechte | schnell, 290 % gegen Bogenschützen, Schildknechte treffen sie nur mit 26 % | Schmiede, Kornfeld |

  Ein neuer Trupp kommt immer vollzählig heraus und bleibt beisammen. Ist vor dem Waffenhaus kein Platz für alle, etwa hinter einer eng gezogenen Palisade, tritt er auf dem nächsten freien Boden an, auch außerhalb davon (vom Agenten entschieden, Auftrag vom 2026-12-25).

  Siege in Prozent bei fast gleichen Kosten (Zeile gegen Spalte, 400 bis 900 Münzen Warenwert, höchstens 5 % Unterschied, meist unter 2; bei Ritter zu Fuß gegen Pferd sind es 6 %; je 80 Gefechte in Linie, Seiten vertauscht, `war_mixed.rs`):

  | | Spieß | Bogen | Fuß | Pionier | Schild | Pferd |
  |---|---|---|---|---|---|---|
  | Spießknechte | 48 | 41 | 100 | 100 | 0 | 100 |
  | Bogenschützen | 57 | 57 | 100 | 100 | 1 | 0 |
  | Ritter zu Fuß | 0 | 0 | 57 | 100 | 100 | 31 |
  | Pioniere | 0 | 0 | 0 | 56 | 0 | 0 |
  | Schildknechte | 100 | 96 | 0 | 100 | 47 | 0 |
  | Ritter zu Pferd | 0 | 100 | 57 | 100 | 100 | 47 |

  Gemischte Heere (61 Heere aus ein oder zwei Arten zu rund 820 Münzen, in Linie, ohne Pioniere): Heere mit Rittern zu Pferd gewinnen im Mittel 33 %, das beste steht mit 49 % auf Rang 35. Vorher waren es 24 % und Rang 36. Stark sind sie gegen reine Schützen und reine Schildknechte, gegen beide zusammen verlieren sie, weil Pfeile sie treffen. Mit 250 statt 170 Lebenspunkten und 180 % gegen Schildknechte kämen sie auf 45 % und Rang 19; zwei Tests legen die Werte aber fest, das braucht eine Freigabe. Ritter zu Fuß sind mit 26 % die schwächste Beigabe; sie lohnen gegen Schildknechte. Alle Werte stehen in `troops.rs`. Befehligt werden Trupps, nie Einzelne. Trupps greifen Feinde in der Nähe selbst an, außer beim Rückzug.
- **Verteidigung:** Untätige Trupps, die höchstens 16 Felder von der Mitte der eigenen Marktburg stehen (12 vor der Mauer), greifen jeden Feind in diesem Umkreis selbst an und kehren danach zurück. "Halten" verhindert das. Ein befohlener Angriff auf einen Trupp endet, wenn der Feind 6 Felder weiter weg ist als beim Befehl; der Trupp kehrt dann an seinen Platz zurück.
- **Zersprengte Trupps:** Als Ort eines Trupps gilt seine größte Gruppe. Gegner achten auf den nächsten Mann, nicht auf die Mitte. Im Gedränge tauschen eigene Trupps die Plätze, damit niemand eine Brücke versperrt. Getauscht wird nur mit jemandem, der näher am nächsten Wegziel steht und es in gerader Linie erreicht; sonst tauschten zwei an einer Hausecke endlos hin und her. Wer etwa 4 Sekunden eingeschlossen ist, kommt auch an kämpfenden Kameraden vorbei.
- **Im Kampf bleiben:** Wer kämpft, geht auf den nächsten Feind los, auch wenn der auf einer anderen Seite steht als das befohlene Ziel. Er lässt erst ab, wenn 5,5 Felder weit kein Feind mehr steht. Vorher lief ein Trupp zwischen zwei Feinden unter Beschuss hin und her.
- **Abstand im Kampf:** Zwei Männer stehen nie näher als 0,6 m beieinander. Im Kampf rücken sie auf etwa 1,2 m auseinander, solange sie den Gegner noch erreichen.
- **Mauern** (vom Agenten entschieden, Auftrag vom 2026-12-25). Preis je Feld, Tor und Turm zusätzlich zur Mauer, in der sie entstehen:

  | | Kosten | Haltung | Bauzeit | Höhe | Begehbar |
  |---|---|---|---|---|---|
  | Palisade | 4 Holz | 600 | 2 s | 3 m | nein |
  | Tor in der Palisade | 12 Holz | 450 | 5 s | 3 m | nein |
  | Steinmauer | 28 Stein | 2400 | 6 s | 5 m | ja |
  | Tor in der Steinmauer | 15 Holz, 40 Stein | 1600 | 10 s | 5 m | ja |
  | Turm, nur auf Steinmauer | 10 Holz, 60 Stein | 3200 | 12 s | 8 m | ja |

  - **Tor:** Eigene Leute, Träger und Trupps gehen hindurch, Feinde nicht. Offen lässt es alle durch, zu niemanden. Es schließt sich nie auf jemanden, der darin steht. Schließt ein Ring eigene Leute ein oder aus, warnt die Vorschau, verbietet es aber nicht.
  - **Wechselnde Tore:** Wer zwischen auf- und zugehenden Toren hin- und hergeschickt wird und 20 Sekunden lang nicht näher kommt, bricht an einer Stelle durch und bleibt dabei. Ein Haus hinter zwei wechselnden Toren fiel im Test nach 60 bis 92 (Palisade) und 96 bis 138 Sekunden (Stein).
  - **Bauen im Weg:** Untätige eigene Trupps treten von einer Baustelle zurück, außer bei "Halten". Die zwei Felder vor dem Burgtor bleiben frei von Mauern.
  - **Auf der Mauer:** 4 Mann je Feld, nur zu Fuß und nur in Linie. Bogenschützen reichen oben 6 m weiter, von unten treffen sie nur halbe Pfeile, von Krone zu Krone ganze. Der Höhenvorteil gilt auch hier.
  - **Schaden:** unversehrt, beschädigt, brüchig, eingestürzt. Jeder Trupp kann eine Mauer langsam einreißen, Pioniere am schnellsten. Von einem Schlag kommen bei Stein 32 % an. Bis zur Bresche brauchen 1, 3 und 6 Trupps:

    | | Palisade | Stein |
    |---|---|---|
    | Spießknechte | 19, 20, 19 s | 145, 145, 70 s |
    | Ritter zu Fuß | 16 bis 17 s | 118, 118, 57 s |
    | Pioniere | 14 s | 96, 96, 53 s |

    Schlagen drei Trupps Spießknechte alle auf dasselbe Stück, hält Stein 61 Sekunden (`walls_strength.rs`). Trümmer lassen jeden langsam durch. Wer beim Einsturz oben steht, fällt und verliert die Hälfte seiner vollen Lebenspunkte.
  - **Ausbessern:** Pioniere bessern 40 Trefferpunkte je Holz oder Stein aus und gehen dann zum nächsten Stück.
  - **Abriss** nimmt die gezogene Mauer als Ganzes, Tore und Türme einzeln; Erstattung wie bei Gebäuden.
- **Belagerung** (vom Agenten entschieden, Auftrag vom 2026-12-25). Pioniere bauen Gerät vor Ort, mindestens 3 Felder von einer feindlichen Mauer entfernt; das Holz zahlt die Burg. Alle Werte stehen in `siege.rs`.

  | | Kosten | Bauzeit mit 10 Mann | Haltung | Wirkung | Was hilft dagegen |
  |---|---|---|---|---|---|
  | Leiter | 10 Holz | 15 s | 100 | Fußvolk steigt auf eine Steinmauer, 1 Mann je Sekunde | umstoßen, wer daneben auf der Krone steht |
  | Ramme | 90 Holz | 45 s | 600 | 200 je Stoß, 8 Mann stoßen alle 3 s | Steine und Pech zusammen, Ausfall |
  | Schleuder | 80 Holz | 60 s | 300 | 300 je Wurf alle 20 s, 20 bis 48 m weit, 6 von 10 treffen | Ausfall, am besten Reiter |
  | Schutzdach | 30 Holz | 25 s | 400 | hält Pfeile ab, am Boden kommt kaum einer durch, auf der Krone ein Viertel | Brand, Steine, Schleuder |

  - **Mannschaft:** 4 Mann sind nötig, mehr als 8 helfen nicht, Reiter bedienen nichts. Gerät ohne Leute zerfällt nach 60 s. Feinde hauen es um oder schießen auf seine Leute.
  - **Leiter:** steht nach 3 s. Umgestoßen sperrt sie den Weg sofort; wer noch auf ihr ist, stürzt. Wer oben ist, kämpft weiter und kommt hinunter, sobald es einen Weg gibt.
  - **Pechkrug** (5 Holz, 4 Münzen, 20 m weit): brennt 15 s auf fünf Feldern, sperrt sie so lange und setzt Gerät, Palisaden und alle Tore in Brand, auch das Tor in einer Steinmauer. Trifft eines der fünf Felder ein eigenes Tor oder eine eigene Palisade, warnt die Vorschau („Dein Tor fängt Feuer.“), verbietet es aber nicht. Danach brennt es dort 10 s lang nicht wieder; eigenes Pech und eigene Bienen halten nur eigene Würfe fern, nie die des Gegners. Steinmauern brennen nicht.
  - **Bienenkorb** (12 Nahrung): vertreibt 12 s lang alle im Umkreis von 6 m, danach 20 s Ruhe an dieser Stelle. Vertriebene kehren von selbst zu ihrem Gerät zurück.
  - **Löschen:** Ein Trupp braucht 3 s. Der Knopf wählt zuerst eigenes Gerät und eigene Mauern, dann Feuer am Boden, nie das eigene Pech. Pech allein hält eine Ramme deshalb nur auf, wenn niemand löscht.
  - **Steine:** Je Stück Mauer werfen 3 Mann alle 6 s, solange jemand darunter steht. Sie kosten nichts.
  - **Nebentor** (10 Holz, 20 Stein, in der Steinmauer): lässt nur eigene Leute hindurch, für den Ausfall.

  Eine Ramme mit 8 Mann bricht ein Tor, das niemand verteidigt, 34 s nach dem Befehl. Drei Trupps Spießknechte brauchen für Stein 61 s.

  Balance (`siege_balance.rs`, 210 Belagerungen, fünf Vorgehen der Angreifer gegen drei der Verteidiger): Angreifer mit 930 Münzen Warenwert gegen 930 Münzen Heer hinter Mauern für 518 Münzen, die Burg der Verteidiger streut um 15 %. Jedes Gerät hat eine eigene Mannschaft. Vier Startwertreihen:

  | Startwerte ab | gesamt | ohne Gerät | Leitern | Ramme | Schleuder | gemischt | Median |
  |---|---|---|---|---|---|---|---|
  | 0 | 50 % | 66 | 26 | 64 | 59 | 38 | 302 s |
  | 500 | 51 % | 64 | 30 | 64 | 59 | 38 | 305 s |
  | 1000 | 53 % | 66 | 38 | 59 | 69 | 35 | 304 s |
  | 2000 | 59 % | 73 | 28 | 71 | 71 | 50 | 304 s |

  Gegen bloße Schützen gewinnen Angreifer 50 bis 65 %, gegen einen Ausfall 55 bis 67 %, gegen gemischte Verteidiger 38 bis 44 %. Keine Belagerung lief an die Zeitgrenze. 52 % dauern 300 bis 480 s; ein Sturm ohne Gerät ist oft schon nach 110 bis 170 s entschieden. Einzelne Paare aus Vorgehen und Abwehr liegen weiter auseinander, von etwa 2 bis 13 Siegen aus 14.

  Der Computer baut noch kein Gerät. Er greift fremdes an, löscht und wirft Steine. Die Siegquoten auf 128 Feldern blieben dadurch gleich (vier Startwertreihen, Aufbauer, Auffüller und Anfänger, je 120 Partien): leicht 100 % (nur Aufbauer), mittel 76 %, schwer 44 %, im Median 24 bis 25 und 29 bis 31 Minuten beim Aufbauer. Ein Schritt mit 800 Mann und 12 Geräten kostet in Chrome im Mittel 1,1 bis 4,0 ms.

  Bedienung (vom Agenten entschieden, Auftrag vom 2026-12-25), ganz mit der Maus oder ganz mit Tasten:

  - Fußtrupp wählen, "Belagerung" oder R öffnet die Tafel. Gerät, Pech und Bienen zeigen eine Vorschau: Linksklick oder Eingabe führt aus, Pfeiltasten schieben, R schaltet weiter, Esc bricht ab.
  - Gerät, Mauer, Leiter oder Feuer per Rechtsklick, mit Tasten über das Fadenkreuz. Leitern stoßen Trupps auf der Mauer von selbst um, "Steine" ist ein Schalter in der Tafel.
  - Im Bild zündet ein Krug erst beim Aufschlag, die Simulation schon beim Wurf.
- **Moral** sinkt durch Verluste. Unter 20 **flieht** der Trupp zur Burg und hört keine Befehle. Dort sammelt er sich ab 40. Kommt er 30 Sekunden lang nicht näher, verlässt er das Feld: Die Männer sind fort, zählen aber nicht als gefallen. Ist der Weg nur kurz versperrt, läuft er danach weiter.
- **Höhe:** Steht ein Trupp zu Beginn des Kampfs mindestens 1 m höher als sein Gegner, richtet er 20 % mehr Schaden an, auch mit Pfeilen. Das bleibt so bis zum Ende des Kampfs. Waffen aus der Schmiede wirken zusätzlich. Bei großen Heeren von Bogenschützen bringt die Höhe wenig, weil viele auf denselben Mann schießen und der Überschuss verfällt.
- **Pfeile** fliegen im Bogen, von der Schulter des Schützen oder der Turmspitze zur Brust des Ziels; der Scheitel liegt ein Achtel der Strecke über der Geraden, mindestens 60 cm. Wer inzwischen weitergegangen ist, wird nicht getroffen.
- **Pioniere** bessern eigene Gebäude aus (1 Holz je 40 Trefferpunkte, ohne Holz warten sie) und bauen an Baustellen mit. Das ist kein Kampf und löst keinen Alarm aus. Ab Minute 40 lässt sich eine verfallende Burg nicht mehr ausbessern, sonst endete die Partie nie.
- **Formation**, in Prozent:

  | | Tempo | Angriff | Schaden im Nahkampf | Schaden durch Pfeile |
  |---|---|---|---|---|
  | Linie | 100 | 100 | 100 | 100 |
  | Keil | 115 | 130 | 125 | 130 |
  | Schildwall | 65 | 86 | 88 | 25 |

  Ein Keil richtet gegen einen Schildwall nur 78 % an. Pioniere kennen wie Bogenschützen nur die Linie, Ritter zu Pferd keinen Schildwall. Der Keil ist schneller und bricht die Linie, ist aber verwundbarer. Am Schildwall läuft er sich fest. Der Schildwall ist langsamer und schützt vor Pfeilen, außer beim Sturm auf eine Mauer; die Linie umgeht ihn. Keine Formation ist gegen alle die beste. Bogenschützen kennen nur Linie.
- **Gemeinsamer Marsch:** Trupps, die zusammen einen Befehl erhalten, gehen im Schritt des langsamsten und kommen zusammen an.
- **Auffüllen (U), Zusammenlegen (J), Entlassen (Entf):** Geschwächte Trupps nehmen höchstens 7 Felder von der Burg oder einem Waffenhaus einzeln neue Männer auf und bezahlen je Mann. Sind mehrere Trupps ausgewählt, füllen sich alle zugleich auf, jeder im eigenen Takt. Das ist gewollt: Es kostet je Mann dasselbe, und die Burg genügt dafür, ein Waffenhaus ist nicht nötig. Zwei Trupps derselben Art lassen sich bis 6 Felder Abstand zusammenlegen. Entlassene Soldaten werden wieder Bewohner; das geht nur nahe der eigenen Burg und nicht im Kampf. Die Oberfläche sagt das, bevor sie nachfragt. Nur ein Kampf, der vor weniger als 8 Sekunden endete, ist ihr unbekannt; dann lehnt erst die Simulation ab. Das Bild zeigt für sie keine Gefallenen.
- **Wachturm** schießt auf Feinde bis 7 Felder vor seiner Mauer. Auch die Marktburg (5000 Trefferpunkte) wehrt sich mit 2 Pfeilen zu je 11 Schaden, bis 5 Felder vor ihrer Mauer. Gemessen wird ab der Außenmauer, damit keine Ecke im toten Winkel liegt.
- **Sturm auf die Burg:** Bis 8 Mann richten nur halben Schaden an der Burg an, jeder weitere bringt 15 Prozentpunkte, höchstens 100 %. Ein einzelner Trupp nimmt sie deshalb kaum. Jeder Mann sucht sich ein freies Stück der Mauer, so verteilt sich ein Heer an den Mauern, statt sich an einer Ecke zu drängen. Wer etwa 3 Sekunden lang keines erreicht, schlägt zu, wo er steht, notfalls über einen Kameraden hinweg (0,75 Felder weit).
- **Niemand sitzt fest:** Die Marktburg bringt immer ein wenig Holz und Nahrung ein. Startwaren reichen für Holzfäller, Fischer, Garten und ein Haus.
- **Gefahr:** Solange Feinde nahe der Burg oder eigenen Gebäuden stehen, zieht niemand zu. In den 2 Minuten nach Verlusten kommt Zuzug zweimal langsamer.
- **Lange Fehden:** Ab Minute 22 nehmen Gebäude je Minute 20 % mehr Schaden, höchstens das Doppelte (ab Minute 27). Eine Meldung kündigt das in Minute 22 an. Ab Minute 30 kommt Zuzug viermal langsamer. So entscheidet ein Sieg im Feld die Partie.
- **Verfall:** Ab Minute 40 verlieren beide Marktburgen alle 10 Sekunden 42 Trefferpunkte, andere Gebäude nicht. Die stärker beschädigte Burg fällt zuerst, eine unversehrte in Minute 60. Fallen beide im selben Augenblick, gewinnt die Burg mit mehr Trefferpunkten, dann die Seite, die mehr Schaden an feindlichen Gebäuden angerichtet hat, dann die mit weniger Gefallenen. Ist auch das gleich, gewinnt der erste Spieler; das ist nur in gestellten Lagen zu erwarten. Meldungen kommen in Minute 35 und in Minute 40. Danach zeigt ein Hinweis dauernd den Zustand beider Burgen, und das Ende nennt den Verfall als Grund.
- **Vier Häuser** (auf der Startseite wählbar; vom Agenten entschieden, Auftrag vom 2026-12-25): Garbenau handelt nach seiner ersten Fehde auf einem eigenen Markt, Sturmhut kommt auf "mittel" und "schwer" früher und immer mit mehr Rittern, Binsenfurt stellt mehr Schützen und überfällt lieber, Quendelstein baut einen Turm mehr, greift seltener an und hat auf "mittel" weniger Ritter. Auf "leicht" hat nur Sturmhut überhaupt Ritter, und Garbenau verkauft auf seinem Markt nur, was übrig ist; das hilft ihm nicht, man erkennt es aber daran. Die Gewichte stehen in `docs/research/Task_16-opponent-war.md`, Abschnitt 6.1. Das Haus des Spielers ändert nichts an seinen Werten.

  Nachweis (30.12.2026, `house_balance.rs`, 128 Felder, "mittel" und "schwer" mit den Startwerten 1 500 000 bis 1 500 199, "leicht" nach neuem Ausgleich mit 1 600 000 bis 1 600 199, mit denen nichts eingestellt wurde). Zwei Computer gegeneinander, 400 Partien je Paar, Seiten halb und halb. Siege des Hauses in der Zeile:

  | Stufe | Haus | gegen Garbenau | Sturmhut | Binsenfurt | Quendelstein | zusammen (Ziel höchstens 60 %) |
  |---|---|---|---|---|---|---|
  | leicht | Garbenau | – | 210 | 146 | 199 | 46,2 % |
  | leicht | Sturmhut | 190 | – | 216 | 261 | 55,5 % |
  | leicht | Binsenfurt | 254 | 184 | – | 205 | 53,5 % |
  | leicht | Quendelstein | 201 | 139 | 195 | – | 44,5 % |
  | mittel | Garbenau | – | 202 | 153 | 158 | 42,8 % |
  | mittel | Sturmhut | 198 | – | 175 | 161 | 44,5 % |
  | mittel | Binsenfurt | 247 | 225 | – | 197 | 55,8 % |
  | mittel | Quendelstein | 242 | 239 | 203 | – | 57,0 % |
  | schwer | Garbenau | – | 199 | 208 | 208 | 51,2 % |
  | schwer | Sturmhut | 201 | – | 234 | 225 | 55,0 % |
  | schwer | Binsenfurt | 192 | 166 | – | 178 | 44,7 % |
  | schwer | Quendelstein | 192 | 175 | 222 | – | 49,1 % |

  Dauer dieser Duelle: Median 52, 35 und rund 38 Minuten (leicht, mittel, schwer), längste 60, keine offen. Vor dem Verfall ab Minute 40 enden 370, 1574 und 1302 von je 2400, also 15, 66 und 54 %.

  Spielprogramme gegen jedes Haus, Siege von je 200 (Aufbauer, wer auffüllt, Anfänger) und Mittel. Ziel: leicht mindestens 95 %, mittel 70 bis 85, schwer 33 bis 50:

  | Haus des Computers | leicht | mittel | schwer |
  |---|---|---|---|
  | Garbenau | 200, 200, 200 = 100 % | 176, 169, 118 = 77 % | 111, 103, 38 = 42 % |
  | Sturmhut | 199, 199, 197 = 99 % | 167, 165, 109 = 74 % | 102, 123, 34 = 43 % |
  | Binsenfurt | 199, 199, 193 = 99 % | 171, 160, 102 = 72 % | 114, 93, 24 = 38 % |
  | Quendelstein | 200, 200, 200 = 100 % | 174, 170, 101 = 74 % | 125, 110, 30 = 44 % |
  | Median in Minuten ("mittel" und "schwer": beide Hälften) | 18, 18, 23 | 25, 26, 34 | 35, 36, 34 |
  | vor Minute 40, von je 800 | 772, 776, 608 | 652, 616, 473 | 460, 437, 477 |

  Der Anfänger gewinnt auf "schwer" nur 16 %, das Mittel verdeckt das.

  Früher Überfall mit zwei Trupps, Siege des Spielers von je 200 (Garbenau, Sturmhut, Binsenfurt, Quendelstein, Ziel höchstens 10 %): leicht 20, 8, 9, 13 = 6,2 %; mittel 2, 5, 4, 0 = 1,4 %; schwer 0.

  "leicht" verspricht Zeit zum Aufbauen. Wer dort gar nichts tut, verliert seine Burg gegen Sturmhut im Mittel nach 19:09, gegen den Computer ohne Haus nach 18:46, gegen Garbenau nach 19:40, Quendelstein 22:58 und Binsenfurt 18:19 (je 200 Startwerte zum Einstellen, 1 200 000 bis 1 200 199). Kein Haus greift dort früher an als der Computer ohne Haus (`houses_easy.rs`).

  Antwort auf den Fehdebrief, Siege des Spielers von je 800, annehmen / abtreten (Ziel höchstens 5 Punkte Unterschied): mittel 532 / 559 (+3,4 Punkte), schwer 336 / 340 (+0,5).
- **Fehdebrief** (in Partien mit Häusern, also in jeder Partie der Startseite; ohne Antwort läuft die Frist einfach ab; vom Agenten entschieden, Auftrag vom 2026-12-25): Der Computer schickt ihn 30 Sekunden vor seiner ersten möglichen Fehde. Wann, hängt vom Haus ab (leicht / mittel / schwer): Sturmhut 7:30 / 5:00 / 4:00, Binsenfurt 7:30 / 5:30 / 5:00, Garbenau 8:30 / 6:00 / 6:00, Quendelstein 8:30 / 6:30 / 6:00. 90 Sekunden lang herrscht Friede: Niemand greift an, und niemand geht näher als 16 Felder an die fremde Burg oder hält dort an. Bauen, Ausbilden und Handeln gehen weiter. Wer die Weiden abtritt, zahlt 40 Münzen und bekommt 60 Sekunden mehr, dafür bringt seine Burg nie wieder Nahrung. Wer schon vorher angegriffen hat oder vor der fremden Burg steht, bekommt keine Frist.
- **Anzeige des Briefs** (vom Agenten entschieden (Auftrag vom 2026-12-25)): Er öffnet sich beim Eintreffen, ohne den Fokus zu nehmen, und nicht über einer offenen Auflage oder beim Platzieren; dann erscheint nur die Lasche. Unter den Knöpfen steht immer, was Abtreten bringt und kostet. Ohne 40 Münzen ist "Weiden abtreten" gesperrt und nennt, was fehlt. Kreuz, Esc und L heißen "Später antworten". Endet der Friede, schließt der Brief und eine Meldung sagt es.
- **Partien mit Forschung, Zwischenstand** (überholt durch "Forschungswege im Vergleich" darunter; 31.12.2026, Task_18 Schritt 3, `research_balance.rs`, 128 Felder). Seit Schritt 4 beginnt jede Partie der Startseite mit Forschung, wirksam sind Schmiedekunst, Marktordnung, Wechselstube, Stapelplatz, Marschordnung, Lanzenangriff, Spießwall, Bauhütte und Wassergraben (Stand Schritt 7); die übrigen 12 Möglichkeiten stehen auf "Kommt noch", darunter das fertige, aber noch nicht freigeschaltete Fallgatter, ohne das auch der Wassergraben nicht zu erforschen ist. Dieser Stand wird nicht hochgeladen. Der Computer baute bei dieser Messung auf "mittel" und "schwer" eine Schreibstube und erforschte nur die Schmiedekunst (seit Schritt 11 den Weg seines Hauses, grobe Messung im Bauplan, Abschnitt 17); auf "leicht" braucht er keine Schmiede und forscht nicht. Verglichen wurden dieselben Länder ohne und mit Forschung.

  Zwei Computer, 480 Partien je Zelle, Startwerte 1 806 000 bis 1 806 039 (nach dem Einstellen gezogen), jede Hauspaarung in beiden Rollen:

  | Stufe | Median ohne → mit | Unterschied je Land im Mittel | vor Minute 40 | Schmiedekunst, Median | erste Schmiede, Median | Garbenau, Sturmhut, Binsenfurt, Quendelstein mit Forschung |
  |---|---|---|---|---|---|---|
  | mittel | 34:55 → 36:10 | +1,3 ± 0,6 min | 66 → 64 % | 8:53 | 15:24 → 15:46 | 40, 45, 58, 57 % |
  | schwer | 38:48 → 36:34 | -1,0 ± 0,6 min | 53 → 59 % | 8:52 | 14:40 → 15:15 | 56, 51, 48, 45 % |

  "leicht" läuft mit und ohne Forschung gleich ab (24 Partien, 1 800 000 und 1 800 001, Median 46:00).

  Spielprogramme, 120 Partien je Zelle, Siege des Spielers. Aufbauer und Anfänger forschen nicht (1 807 000 bis 1 807 029), der Schmied baut nach der Eisenmine eine Schreibstube und erforscht die Schmiedekunst (1 808 000 bis 1 808 029):

  | Stufe | Aufbauer ohne → mit | Anfänger | Schmied |
  |---|---|---|---|
  | leicht | 100 → 100 % | 98 → 98 % | 100 → 100 % |
  | mittel | 91 → 90 % | 53 → 61 % | 88 → 93 % |
  | schwer | 58 → 58 % | 10 → 12 % | 72 → 61 % |

  Der Zufallsfehler dieser Unterschiede liegt auf "mittel" bei 3 bis 5, auf "schwer" bei 4 bis 6 Punkten. Der Rückstand des Schmieds auf "schwer" ist damit nicht gesichert: Auf den Ländern 1 805 000 bis 1 805 029 lag er 3 Punkte vorn. In Schritt 12 mit mehr Ländern nachgemessen: kein Rückstand, siehe unten.

  Eine zu frühe Schreibstube schadet: Baute der Schmied sie schon nach der Schenke, hatte er in Minute 10 auf "mittel" nur 22 statt 41 Leute und gewann auf "schwer" 40 statt 68 % (1 807 000 bis 1 807 029).

  Was die Forschung den Computer kostet, Waren ohne Münzen bis Minute 12: 32 von 1265 (mittel) und 54 von 1529 (schwer); bis Minute 20 39 und 53. Die Schreibstube selbst kostet 70. Zum Vergleich der Schreiber siehe `docs/research/Task_18-research.md`, Abschnitt 17.
- **Forschungswege im Vergleich** (2027-01-01, Task_18 Schritt 12, 128 Felder, Abnahme auf Ländern, die beim Einstellen nicht vorkamen). Regeln, Bewertung und Startwerte: `docs/research/Task_18-research.md`, Abschnitt 18. "±" ist der Zufallsfehler.

  **Wege gegeneinander**, zwei Computer, 1440 Partien je Stufe, 960 je Weg, ± 1,6 Punkte. Verdoppelt, weil die erste Hälfte zwischen 56 und 60 % lag:

  | Stufe | Handel | Festungsbau | Kriegskunst | Median | mittlere Hälfte | vor Minute 40 |
  |---|---|---|---|---|---|---|
  | mittel | 47,7 % | 45,3 % | 57,0 % | 36,1 min | 30,1 bis 43,2 | 65 % |
  | schwer | 45,5 % | 45,8 % | **58,6 %** | 36,5 min | 29,9 bis 44,7 | 61 % |

  Die Grenze von 60 % hält, auf "schwer" aber knapp. Die Gegenprüfung maß denselben Stand auf 1 890 000 bis 1 890 039 (1920 je Weg, ± 1,1): mittel 50,3, 44,9, 54,8 %, schwer 46,1, 44,7, **59,2 %**.

  **Nach der Gegenprüfung** baut und forscht der Computer anders (kein Graben ohne Platz, siehe Bauplan, Abschnitt 19). Neu gemessen auf 1 814 020 bis 1 814 059, 2880 Partien je Stufe, 1920 je Weg, ± 1,1 (nach Ländern gruppiert 1,1 bis 1,4). **Diese Werte gelten:**

  | Stufe | Handel | Festungsbau | Kriegskunst | Median | mittlere Hälfte | vor Minute 40 |
  |---|---|---|---|---|---|---|
  | mittel | 48,8 % | 45,9 % | 55,3 % | 35,8 min | 29,9 bis 43,5 | 65 % |
  | schwer | 46,6 % | 45,7 % | **57,7 %** | 37,4 min | 30,7 bis 46,4 | 58 % |

  Die letzte Stufe seines Wegs erreicht er im Handel in 58 % der Partien (Median 31:25 und 30:25), im Festungsbau (F3a) in 53 und 49 % (22:25 und 20:20), im Krieg (K4) in 50 und 68 % (27:55 und 24:40).

  **Der Handel ist kein einheitlicher Weg.** Oben spielen Garbenau und Quendelstein Geleitrecht mit Markttag, die beiden anderen Zollrecht mit Soldverträgen. Beide Fassungen für alle Häuser, 1 814 060 bis 1 814 071, 1728 Partien je Stufe, 864 je Weg, ± 1,7:

  | Stufe | Zollrecht und Sold | Geleitrecht und Markttag | Festungsbau | Kriegskunst |
  |---|---|---|---|---|
  | mittel | **56,0 %** | 44,1 % | 44,4 % | 55,4 % |
  | schwer | 51,9 % | 43,2 % | 47,2 % | **57,8 %** |

  Auf "mittel" ist der Weg zu den Söldnern so stark wie der Krieg. Keiner gewinnt über 60 %. **Ungünstig:** Zählt nur Geleitrecht und Markttag als Handel, kommt der Krieg auf beiden Stufen auf 59,0 ± 2,1 % (576 Partien), gegen Geleitrecht allein auf "schwer" auf 62 ± 2,9 % (288).

  **Jede Stufe geschenkt**, ab Minute 10 einer Seite, samt den Stufen davor, ohne Wirkung wären es 50 %. Nach der Gegenprüfung neu gemessen, 1 814 080 bis 1 814 089, 240 Partien je Zelle, ± 3,2 Punkte (die erste Messung mit 96 Partien trug Einzelwerte kaum):

  | | Markt | H1 | H2 | H3a | H3b | H4 | H5a | H5b | F1 | F2 | F3a | K2 | K3a | K4 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
  | mittel | 53 | 47 | 45 | 41 | 53 | 41 | **85** | 46 | 51 | 51 | 49 | 49 | 58 | 55 |
  | schwer | 47 | 53 | 48 | 54 | 50 | 58 | **86** | 57 | 50 | 50 | 46 | 47 | 60 | 64 |

  "Markt" schenkt nur den Markt, den die Handelsstufen brauchen. **Ziel verfehlt:** Die Soldverträge (H5a) sind auch nach dem Einstellen mit Abstand die stärkste Stufe (vorher 96 und 94 %); für sich, gegen H4, bringen sie +44 ± 4 und +29 ± 3 Punkte. Bauhütte und Fallgatter bewirken beim Computer nichts: Das Fallgatter ändert gegenüber der Bauhütte kein einziges Ergebnis. Auch der Graben hilft ihm nicht messbar (-2 ± 3 und -4 ± 4).

  **Was der Computer nicht nutzt**, feste Szenen, 24 Startwerte je Größe, gehaltene Szenen ohne → mit:

  | Stufe | Ergebnis |
  |---|---|
  | F3b Zwinger | gegen 3, 4, 5 Trupps 20 → 24, 2 → 24, 0 → 7, ab 6 keine Hilfe |
  | F4 Hurden | gegen 3, 4, 5 Trupps mit Ramme 7 → 24, 4 → 11, 1 → 4, ab 6 keine Hilfe |
  | F5a Bergfried | im Verfall bis 450 Punkte Rückstand 0 oder 1 → 24, bei 600 0 → 12. **Ungünstig:** beim Warten auf Entsatz gegen 3 und 4 Trupps 19 → 12 und 22 → 8 |
  | F5b Vorwerk | gegen einen Spießtrupp 0 → 24, mit Schützen dabei 0 → 0 |
  | K5a Rüstmeister | Ramme wird unter Pfeilen von 1 bis 3 Schützentrupps fertig 12 → 24, bei 4 Trupps 12 → 20; Bauzeit 57 → 35 s |
  | K3b Spießwall | zwei Schützentrupps, davor zwei Trupps Spießknechte auf "Halten": gegen 2 Reitertrupps in Linie 16 → 24, im Keil 24 → 24; gegen 1 keine Hilfe nötig, ab 3 in beiden Formen 0 → 0, nur 3 bis 4 s Aufschub |
  | K5b Einschließung | Holz und Nahrung, die noch ankommen: ohne Außenlager 0 %, mit einem 18 % (Trupps frei) oder 70 % (auf "Halten"), mit zweien 28 oder 78 % |

  Das Ergebnis der Wege sagt über diese sieben Stufen nichts. K3b fehlte hier bis zur Gegenprüfung. Der Rüstmeister gelang ohne die Stufe bei jeder Größe genau in der Hälfte der Fälle, auch auf anderen Startwerten: Das kommt vermutlich vom Aufbau der Szene und ist keine Wahrscheinlichkeit.

  **Spielprogramm mit eigener Forschung**, Schreibstube nach der Eisengrube, 120 Partien je Zelle, ± 4,6 Punkte. "Nebenbei" kauft weiter Eisen und Ritter, "zuerst" spart bis zur letzten Stufe:

  | Weg | mittel, nebenbei | mittel, zuerst | schwer, nebenbei | schwer, zuerst | letzte Stufe, zuerst (mittel / schwer) |
  |---|---|---|---|---|---|
  | ohne Forschung und Schmiede | 95 % | | 80 % | | |
  | nur Schmiedekunst | 93 % | 93 % | 68 % | 68 % | 14:10 / 14:20 |
  | Handel bis Soldverträge | 93 % | 90 % | 68 % | 73 % | 26:10 / 26:35 |
  | Handel bis Markttag | 89 % | 80 % | 65 % | 41 % | 26:20 / 26:35 |
  | Festungsbau bis Bergfried | 94 % | 77 % | 72 % | 38 % | 27:00 / 27:55 |
  | Kriegskunst | 86 % | 77 % | 65 % | 34 % | 26:20 / 26:55 |

  Nebenbei bleibt das Programm meist nach der zweiten (Krieg) oder dritten Forschung stehen: Die letzte erreicht es nur in 5 bis 15 % der Partien. Wer alles auf die Forschung setzt, zahlt auf "schwer" dafür bis zu 46 Punkte, außer mit Söldnern. Das Programm setzt Lanzen, Spieße, Gräben und Ring nicht ein; die Zahlen zeigen also die Kosten eines Wegs, nicht seinen vollen Nutzen.

  **Schmied auf "schwer"** (`players_report`, 480 Partien je Zelle): ohne → mit Forschung 70,8 → 69,6 %, Unterschied je Land -1,2 ± 2,5. Der frühere Rückstand (72 → 61 %) war Zufall. Aufbauer 56,0 → 62,1 (+6,0 ± 2,8), Anfänger 18,8 → 17,7 (-1,0 ± 2,3); beide forschen selbst nicht.

  **Anfänger und Schreibstube**, 240 Partien je Zelle, ± 3,2 Punkte:

  | Stufe | ohne Schreibstube | nach der Eisengrube | nach dem ersten Trupp | Leute in Minute 10 (Eisengrube / Trupp) |
  |---|---|---|---|---|
  | leicht | 99 % | 98 % | 94 % | 54 / 40 |
  | mittel | 63 % | 56 % | **43 %** | 42 / 23 |

  Der frühe Bau wirft Anfänger zurück. Die Einführung sagt deshalb jetzt "Baue eine Schreibstube nach der Eisengrube" und rät im Text, zuerst die Eisengrube zu bauen.

  **Häuser**, zwei Computer, 240 Partien je Zelle, ± 4,6 Punkte, ohne → mit Forschung:

  | Stufe | Garbenau | Sturmhut | Binsenfurt | Quendelstein | Median |
  |---|---|---|---|---|---|
  | mittel | 45 → 44 % | 38 → 52 % | 62 → 59 % | 55 → 45 % | 34,6 → 35,7 min |
  | schwer | 53 → 51 % | 56 → 54 % | 39 → 57 % | 53 → 38 % | 37,6 → 37,9 min |

  Alle liegen unter der Grenze von 75 %. Die Gegenprüfung maß Quendelstein auf "schwer" nach (1 890 080 bis 1 890 111): 49,5 → 34,9 %, die Forschung benachteiligte es also deutlich.

  Nach der Gegenprüfung auf 1 814 100 bis 1 814 131, 384 Partien je Zelle, 192 je Haus, ± 3,6 Punkte, ohne → mit Forschung:

  | Stufe | Garbenau | Sturmhut | Binsenfurt | Quendelstein | Median |
  |---|---|---|---|---|---|
  | mittel | 44 → 34 % | 47 → 57 % | 54 → 60 % | 55 → 48 % | 35,6 → 36,1 min |
  | schwer | 52 → 49 % | 52 → 45 % | 43 → 62 % | 54 → 44 % | 38,3 → 37,8 min |

  **Ungünstig:** Garbenau auf "mittel" (34 %) und Binsenfurt (60 und 62 %) liegen wieder weit auseinander, Quendelstein verliert mit Forschung weiter rund 7 bis 10 Punkte. Die neue Grabenregel ändert daran nichts Gesichertes: Auf denselben Ländern hatte Quendelstein vorher 44,8 und 46,9 % (Unterschied +3,6 ± 4,2 und -3,1 ± 4,3).

  **Marktrechte** (`rights_balance`): Ein Spieler, der nur Märkte hält, gewinnt ohne → mit Forschung 9 → 9 von 40 (mittel) und 5 → 6 von 40 (schwer). Zwischen zwei Computern (je 120 Partien) entschieden sie höchstens eine Partie, Median 36 → 37 min. **Früher Überfall** (`town_raid`, je 60 Partien, mittel / schwer): zwei Trupps mit Aufbau danach 19 → 21 / 8 → 10 Siege, einfacher Überfall 7 → 11 / 0 → 1, reiner Ansturm 0 → 0 / 0 → 1, keiner vor Minute 8. Alle Unterschiede liegen im Zufall.

  **Rechenzeit** je Takt, nativ, je 4 Partien mit anderen Läufen nebenher, ohne Forschung → mit Forschung → beide Seiten kennen alles: 128 Felder im Mittel 0,057 → 0,051 → 0,051 ms, 256 Felder 0,080 → 0,077 → 0,087 ms. 99 % aller Takte liegen auf 256 Feldern unter 0,9 → 0,9 → 1,7 ms, der schlechteste bei 7,6 → 10,3 → 14,0 ms. Ein Takt dauert 100 ms.
- **Rechenzeit mit Häusern** (30.12.2026, `houses-determinism.spec.ts`, vier Partien von 15 Minuten mit Brief, Antwort und Speichern, ungedrosselter Laptop): Ein Schritt dauert in Chrome im Mittel 0,02 bis 0,03 ms auf 128 und 0,04 ms auf 256 Feldern, in Firefox und WebKit höchstens 0,05 ms. Grenze sind 2 ms im Mittel. Der schlechteste einzelne Schritt lag in Chrome bei 4,4 ms, in WebKit bei 5 ms.
- **Sprüche der Häuser** (vom Agenten entschieden (Auftrag vom 2026-12-25)): im Brief am ersten Tag, in der Auswertung (nicht nach dem Aufgeben) und als Meldung mit Wappen bei Aufbruch, Abzug und Bresche in Mauer, Tor oder Turm. Höchstens einer je Minute, jeder Anlass höchstens alle 5 Minuten, gezählt in echter Zeit ab dem Anzeigen. Ein Spruch wartet höchstens 20 Sekunden auf einen freien Platz und weicht jeder anderen Meldung.
- **Meldungen**, die nur einmal kommen (Fehdebrief, mürbe Mauern, Verfall), warten bis zu 60 Sekunden, wenn gerade eine andere Meldung zu sehen ist.
- **Steiler Boden:** Beim Platzieren sind Felder im Umkreis, die zu steil sind, rötlich getönt. Fluss, Furt und Brücke bleiben ohne Tönung, dort baut ohnehin niemand.
- **Abriss** erstattet 50 %, eine Baustelle 100 %, auch bei Wegen (abgerundet). An der eigenen Burg erholen sich auch die Trefferpunkte der Trupps.
- **Computergegner:** handelt nur über dieselben Befehle, ohne geschenkte Waren. Von dir sieht er nur, was du auch von ihm siehst: fertige Gebäude, Truppen, Mauern und das am Markt gekaufte Eisen, das der Markt beiden Seiten nennt. Was er baut, folgt aus dem, was seiner Siedlung gerade fehlt: zuerst Nahrung, dann Holz, Betten und Stein, danach Heer und Eisen. Verliert er Betriebe, ersetzt er sie, Holzfäller und Nahrung noch vor neuen Trupps. Schwierigkeit ändert Reaktionszeit, Angriffszeitpunkt, Truppstärke und Anteil der Ritter (`knights`, auf "schwer" höchstens zwei von vier neuen Trupps), nicht die Regeln. Ab dem fünften Trupp antwortet er auf das Heer, das er sieht (vom Agenten entschieden, Auftrag vom 2026-12-25): auf "mittel" ist jeder vierte, auf "schwer" jeder dritte Trupp der Konter der stärksten oder zweitstärksten Art. Schmiede und Kornfeld baut er nur, wenn der Konter sie braucht, dann aber auch vor weiteren Trupps, sonst blieb das Eisen liegen. Auf "leicht" bleibt er bei den ersten drei Arten. Ein Angriff ist nie größer als `first_wave` plus bisherige Angriffe, höchstens `largest_wave`. Nach `patience` ohne Angriff zieht er auch mit einem kleineren Heer los. Einen laufenden Sturm bricht er nicht ab, um neu zu sammeln. Ob ein Kampf lohnt, schätzt er aus Zahl, Trefferpunkten und Art der Trupps beider Seiten (vom Agenten entschieden, Auftrag vom 2026-12-25). Sind Eindringlinge stärker als seine Trupps daheim, ruft er das Heer aus dem Feld zurück und sammelt alle an der Burg, statt einzeln hinauszulaufen. Mauern greift er auf "mittel" und "schwer" dort an, wo es ihn am wenigsten kostet, statt an der nächsten Stelle, und wehrt sich dabei gegen Ausfälle. Auf "schwer" überfällt er ein anderes Gebäude, wenn ein Sturm auf die Burg aussichtslos ist.

## Bildrate und Speicher einer gewachsenen Partie

Gemessen am 31.12.2026 (Task_17, Bauplan Abschnitt 11) am fertigen Bau mit laufender Simulation: Laptop mit i9-13900HX, Netzbetrieb, Energieplan "Ausbalanciert", Chrome ohne sichtbares Fenster, 1920 x 1080, je 60 s, Ton nicht geprüft. Welche Karte zeichnet, belegen Name im Browser und Last je Grafikkarte in Windows: Intel UHD über WebGL2 auf "Einfach" (1200 x 675), RTX 4080 über WebGPU auf "Hoch".

Drei Spielstände, in denen zwei Computer auf "schwer" weiterspielen:

- **gewachsen:** 128 Felder, Minute 25, wie von selbst entstanden: 51 Gebäude, 69 Mauerteile, 57 Soldaten, 99 Bewohner.
- **sehr groß, klein und groß:** 128 Felder ab Minute 25 und 256 Felder ab Minute 30, von Hand vergrößert: rund 80 Gebäude, 370 Mauerteile, 250 Soldaten, 400 Bewohner. Größer als alles, was die Computer selbst bauen.

Ohne Bildratengrenze, also was ein Bild wirklich kostet, in ms (Ziel 16,7). Zwei Werte sind zwei Läufe:

| Karte, Spielstand | Blick | Mittel | Median | 95 % unter | 99 % unter | schlechtestes |
| --- | --- | --- | --- | --- | --- | --- |
| Intel, gewachsen | nah | 12,6 | 12,3 | 22,2 | 31,9 | 136 |
| | fern | 15,1 | 14,8 | 20,9 | 34,3 | 61 |
| Intel, sehr groß, 128 Felder | nah | 16,3 / 16,3 | 15,7 / 15,7 | 32,7 / 32,9 | 46,3 / 42,2 | 89 / 92 |
| | fern | **18,5 / 18,3** | 17,9 / 17,8 | 35,3 / 35,2 | 45,9 / 46,9 | 82 / 72 |
| Intel, sehr groß, 256 Felder | nah | 16,4 / 16,2 | 15,6 / 15,6 | 32,4 / 32,1 | 49,4 / 48,7 | 123 / 123 |
| | fern | **20,2 / 20,4** | 20,0 / 20,2 | 37,1 / 37,4 | 43,4 / 49,5 | 99 / 99 |
| RTX, sehr groß, 128 Felder | nah / fern | 7,2 / 7,1 | 6,9 / 6,8 | 9,2 / 9,1 | 11,5 / 11,0 | 79 / 95 |
| RTX, sehr groß, 256 Felder | nah / fern | 6,8 / 7,0 | 6,5 / 6,8 | 9,0 / 9,2 | 11,1 / 10,9 | 110 / 25 |

Mit Bildratengrenze. Der Browser zeigte hier alle 10,8 ms ein Bild, deshalb springen die Werte zwischen 10,8 und 21,6. Auf einem Bildschirm mit 60 Hz ist nicht gemessen:

| Karte, Spielstand | Blick | Mittel | Median | 95 % unter | 99 % unter | schlechtestes |
| --- | --- | --- | --- | --- | --- | --- |
| Intel, gewachsen | nah / fern | 15,3 / 17,9 | 11,2 / 21,2 | 22,3 / 22,5 | 23,3 / 24,5 | 133 / 34 |
| Intel, sehr groß, 128 Felder | nah / fern | 18,8 / 21,0 | 21,4 / 21,6 | 22,6 / 32,1 | 33,0 / 33,2 | 87 / 65 |
| Intel, sehr groß, 256 Felder | nah / fern | 19,0 / 23,1 | 21,4 / 21,8 | 22,9 / 32,8 | 33,0 / 33,6 | 141 / 67 |
| RTX, sehr groß, 128 Felder | nah / fern | 10,8 / 10,8 | 10,8 / 10,8 | 11,4 / 11,3 | 11,9 / 11,9 | 66 / 87 |
| RTX, sehr groß, 256 Felder | nah / fern | 10,8 / 10,8 | 10,8 / 10,8 | 11,4 / 11,4 | 12,0 / 11,9 | 119 / 23 |

- **Ergebnis:** Die RTX hält das Ziel weit. Die Intel UHD hält es in einer gewachsenen Partie im Mittel; in der sehr großen Siedlung nah gerade noch, fern liegt sie 10 bis 22 % darüber. Einzelne Bilder sind auf der Intel UHD überall länger als 16,7 ms.
- **Was hülfe:** Dieselbe Szene (256 Felder, je 15 s, zwei Durchgänge, Mittel nah / fern): wie jetzt 16,1 / 21,0; Schattenkarte nur jedes vierte Bild 15,6 / 19,9; 1008 x 567 Bildpunkte 13,9 / 18,8 (ein Durchgang ausgewertet); ganz ohne Schatten 13,0 / 16,5. Nur ohne Schatten hält also auch der weiteste Blick das Ziel.
- **Offen:** Das wäre eine Stufe unter "Einfach" (Bauplan, Abschnitt 8). Sie ist nicht gebaut, denn sie berührt Einstellungen und Automatik, und `world-governor.test.ts` hält "Einfach" als niedrigste Stufe fest.
- **Automatik:** Intel blieb auf "Einfach", RTX auf "Hoch", beides richtig. Gegenprobe: Der Intel UHD wurde der Name einer schnellen Karte vorgetäuscht. Die Partie begann auf "Hoch" und war in zwei Läufen 21 s nach dem Start auf "Einfach". Der Wechsel kostete ein Bild von 0,12 s. In derselben Partie blieb sie trotzdem langsam (Median 26 bis 31 ms), weil Kantenglättung und Schattenkarte seit dem Laden feststehen; erst die nächste Partie wird schnell.

### Bildrate einer großen Partie mit Forschung

Gemessen am 01.01.2027 (Task_18, Schritt 12) auf demselben Laptop, Netzbetrieb, fertiger Bau, laufende Simulation, 1920 x 1080, ohne Bildratengrenze, je 30 s, zwei Durchgänge, sonst lief nichts. Ausgangspunkt ist die sehr große Siedlung auf 128 Feldern von oben. Drei Fälle:

- **vorher:** Bau vor Task_18 (`aa11c7a`).
- **jetzt ohne Forschung:** derselbe Spielstand im heutigen Bau.
- **jetzt mit allem:** dazu vier Schreibstuben, vier Anlegestellen mit Stapeln, Zoll beim Spieler und Karren beim Gegner, 211 Felder Wassergraben, 120 Hurden, zwei Feldlager und 16 weitere Trupps (zusammen 91 Gebäude, 370 Mauerteile, 265 Soldaten).

| Karte | Blick | Wert in ms | vorher | jetzt ohne Forschung | jetzt mit allem |
| --- | --- | --- | --- | --- | --- |
| Intel UHD, "Einfach" | nah | Mittel | 13,0 / 13,0 | 12,9 / 13,0 | 12,5 / 12,5 |
| | | 95 % unter | 18,8 / 18,8 | 18,9 / 19,0 | 18,7 / 19,1 |
| | fern | Mittel | 15,3 / 15,4 | 15,3 / 15,3 | **15,9 / 16,0** |
| | | 95 % unter | 23,9 / 29,5 | 20,5 / 30,0 | 31,4 / 31,5 |
| RTX 4080, "Hoch" | nah | Mittel | 1,2 / 1,2 | 1,6 / 1,5 | 1,8 / 1,8 |
| | fern | Mittel | 1,3 / 1,3 | 1,8 / 1,7 | 1,9 / 1,9 |
| | nah und fern | schlechtestes | 18 bis 20 | 19 bis 37 | 55 bis 73 |

| Rechenzeit je Takt (WebAssembly, 3000 Takte, drei Durchgänge) | vorher | jetzt ohne Forschung | jetzt mit allem |
| --- | --- | --- | --- |
| Mittel | 0,22 bis 0,23 ms | 0,22 bis 0,23 ms | 0,24 bis 0,25 ms |
| schlechtester Takt | 10 bis 12 ms | 12 bis 13 ms | 15 ms |

- **Ergebnis:** Auf der Intel UHD kosten die neuen Dinge fern rund 0,6 ms, nah nichts Messbares. Das Mittel bleibt unter 16,7 ms. Die Simulation braucht rund 10 % mehr je Takt, bei 100 ms Platz ohne Folgen.
- **Ungünstig:** Auf der RTX kostet jedes Bild 0,3 bis 0,5 ms mehr als vor Task_18, auch ohne Forschung. Mit allem dauerten dort in jedem Durchgang ein bis drei Bilder 55 bis 73 ms, auf der Intel UHD nicht. Die Ursache ist nicht untersucht; ähnlich lange Einzelbilder gab es schon am 31.12. (25 bis 110 ms).
- **Nicht vergleichbar** mit der Tabelle darüber: Dort waren alle Werte höher, auch im Bau vor Task_18. Vergleiche gelten nur innerhalb eines Messtags.

**Speicher über 20 echte Minuten,** ein Skript baut, klickt, öffnet Fenster und bewegt Trupps, 1280 x 720, Tempo 1. Alle Prozesse des Browsers zusammen, eigener Speicher in MB, dahinter nur der Prozess der Seite:

| Partie | Minute 1 | Minute 5 | Minute 10 | Minute 15 | Minute 20 |
| --- | --- | --- | --- | --- | --- |
| neu, Startwert 7, Intel UHD, 37 Gebäude gesetzt | 814 / 280 | 902 / 329 | 868 / 355 | 909 / 386 | 950 / 414 |
| sehr groß, 256 Felder, RTX, 25 Gebäude gesetzt | 1523 / 435 | 1578 / 478 | 1599 / 499 | 1612 / 526 | 1628 / 532 |

- Kein Absturz, keine Fehler in der Konsole. "Target crashed" trat wieder nicht auf.
- Die Seite wächst langsam. Der Speicher von JavaScript wächst nicht mit: nach dem Aufräumen 25 MB am Anfang und 31 am Ende (neu), 38 und 44 (sehr groß). In der neuen Partie gab der Browser unter vorgetäuschter Speichernot 97 MB wieder her, davon 71 bei der Seite. Ob der Rest nach Stunden zum Problem wird, ist nicht gemessen.
- **Selbsttätiges Sichern** lief in jeder Spielminute, der Stand war nie älter als rund eine Minute. Nach dem Neuladen ging die neue Partie bei 19:00 statt 19:01 weiter, nach 8 s Laden. Beim Sichern stockte nichts Auffälliges.
- **Offen:** Auf der Intel UHD stand das Bild in 40 Minuten viermal für rund 0,5 s, das erste Mal beide Male um Spielminute 8. In 19 Spielminuten ohne Eingabe und in 9 Minuten mit Skript und Messfühlern kam es nicht wieder, Ursache unbekannt. Auf der RTX waren in der sehr großen Partie einzelne Bilder 110 bis 185 ms lang, etwa zwei je Minute.

## Bilder

Vom 25.12.2026, Grafikstufe "high": [Start](demo/1-start.jpg), [Siedlung](demo/2-siedlung.jpg), [Angriff](demo/3-angriff-auf-sturmhut.jpg), [Sieg](demo/4-sieg.jpg), [Burg nah](demo/5-burg-nah.jpg). Alle zeigen die große Marktburg. Die ersten vier stammen aus einer Partie auf "leicht" mit Startwert 11, gewonnen mit fünf Trupps, das letzte aus einer auf "mittel" mit Startwert 23 bei 7:47. Für den Angriff wurde die Kamera eigens ausgerichtet. Das Siegbild entstand später in einer zweiten Partie mit demselben Startwert (15:31) und zeigt, wohin die Kamera am Ende selbst fährt (nicht nach einer Aufgabe, dann fällt keine Burg). Bilder nicht mit hohem `tempo` von Schafen aufnehmen: Soldaten sind dann schneller als sie. Bedient mit Maus und Tasten über ein Skript, das zum Planen den Spielstand las.

## Aufbau

| Teil | Ort |
|---|---|
| Vertrag Simulation, Worker, Anzeige | `src/sim/protocol.ts` |
| Vertrag Oberfläche, 3D-Welt | `src/world/view.ts` |
| Simulation (Rust, WebAssembly) | `crates/sim/`, Tests in `tests/sim/` |
| Worker und Übersetzung | `src/sim/` |
| 3D-Welt (Babylon.js) | `src/world/` |
| Oberfläche, Eingaben, Ablauf | `src/ui/`, `src/input/`, `src/main.ts` |
| Texte | `src/i18n/de.json` |

## Noch nicht enthalten

Online, Forschung, Jahreszeiten. Nicht zeigen, auch nicht gesperrt.

## Vorläufige Ansichten

Diese Teile sind in den abgenommenen Kern-Screens nicht gezeichnet. Sie nutzen nur abgenommene Bausteine und Tokens und gelten als vorläufig, bis der Nutzer sie abnimmt:

- Ausbildung im Waffenhaus, Partie einrichten
- Einführung mit dem Rat für die Fehde
- Auffüllen, Zusammenlegen und Entlassen samt Mannstärke und Rückfrage
- Meldungen über mürbe Mauern in Minute 22 und über den Verfall in Minute 35 und 40, der dauernde Hinweis auf den Verfall und das Ende durch Verfall

Abweichungen von abgenommenen Tafeln, vom Agenten entschieden (Auftrag vom 2026-12-25), vom Nutzer noch nicht abgenommen:

- "Laden": kein Ladestand in MB, sondern "Das dauert nur einen Augenblick." Das Spiel lädt nur rund 5 MB, die übrige Zeit malt es die Landschaft.
- "Browser zu alt": Die Karte liegt auf dem Startbild, der Text nennt auch WebGPU.

Spielstände (Tafeln `DeskSaves` bis `DeskSavesProve`, `DeskMenuSave`, `DeskLeave`, `DeskLeaveUnsaved`, `DeskStartResume`): wie die Tafeln. Anders ist der Satz beim Nachrechnen ("bis zu einer halben Minute" statt "einige Sekunden"). Dazu kommt im Menü "Als Datei sichern", wenn der Browser nichts speichert.

Karte und Einstellungen (Tafeln `DeskStartLand`, `DeskSettingsTabs`, `DeskSettingsTone`, `DeskSettingsGraphics`): wie die Tafeln. Der Schalter "Einführung" ist etwas kleiner.

Bauleiste (Tafeln `DeskBuild`, `DeskWay`, `DeskFolkTiles`, `DeskFolkBuild`):

| Punkt | Stand |
|---|---|
| Hauptknopf | wie die Tafel: Hammer und "Holzfäller bauen", gesperrt pergamentgrau |
| Kachel "Weg", Band mit Länge, Preis, Grund, "Ende wechseln", "Fertig" | wie die Tafel |
| Preise als Zahl mit Bild statt "20 Holz", fehlende Ware als rote Zahl | bleibt. Bei 22 Kacheln nebeneinander hat "35 Holz, 20 Stein, 20 Münzen" keinen Platz; die Beschriftung für Vorleseprogramme nennt alles in Worten |
| schmalere Kacheln, kein Blätterpfeil | bleibt. Unter "Alle" und neben dem Band für den Bauplatz läuft die Reihe seitlich; die gewählte Kachel rückt von selbst ins Bild |
| Tönung für steilen Boden | bleibt, bei Gebäuden wie bisher. Sie zeigt vorher, wo es nicht geht; ein Weg färbt stattdessen nur seine eigenen gesperrten Felder |
| Band 344 statt 372 Pixel breit | bleibt. Neben den Kacheln ist bei 1440 Pixel nicht mehr Platz, alle Texte und Knöpfe passen hinein |
| Gründe "Zu nah am Gegner." und "Das Gebäude brennt." | fehlen, weil die Simulation diese Regeln nicht hat |

Gebäudefenster (Tafel `DeskBuilding`): Namensfeld mit Erklärung, "Im Bau, noch 0:40", "Vorrang" und "Abreißen" stehen wie auf der Tafel, gesperrt mit Grund, wo sie nichts bewirken. Zwei Zusätze: Baut gerade niemand, steht der Baustand in Prozent da, denn eine Restzeit gibt es dann nicht. Die Rückfrage nennt neben der Erstattung auch, was danach fehlt.

Volk und Stimmung (Tafeln `DeskMood`, `DeskMoodMedium`, `DeskMoodBad`, `DeskDairy`, `DeskWell`, `DeskGreen`, `DeskHouse`), vom Agenten entschieden (Auftrag vom 2026-12-25), vom Nutzer noch nicht abgenommen:

| Punkt | Stand |
|---|---|
| Stimmungsfenster | wie die Tafeln: Grundwert, die drei stärksten Gründe, "Übriges" und die Summe, darunter Essen, Geborgenheit, Geselligkeit und ein Rat. Öffnet über "Stimmung" in der Kopfleiste, schließt mit Esc, Kreuz oder demselben Knopf. Keine eigene Taste: Mit Tab und Eingabe ist es erreichbar |
| Kurzer Hinweis beim Zeigen auf "Stimmung" | bleibt, solange das Fenster zu ist, und nennt dieselben Gründe wie das Fenster |
| Zeile "Immer dasselbe Essen 0" | steht in der Rechnung, obwohl Gründe mit 0 sonst wegfallen: Sie erklärt, warum das Essen nichts bringt. Nur wenn weniger als drei Gründe da sind |
| Stimmungsfenster über Bauleiste oder Auswahl | in Fenstern bis 860 px Höhe ohne Bedürfnisse, bis 719 px auch ohne Rechnung, damit es nichts verdeckt |
| Erklärung des Wohnhauses | "Wohnraum für 8 Bewohner" statt "Hier wohnt dein Volk", weil die Kachel die Zahl braucht |
| Meldungen zu Weg- und Zuzug | jede höchstens einmal je Minute. Zuzug wird nur gemeldet, wenn vorher niemand kommen wollte, nicht bei jedem freien Bett |
| Zeichen über dem Bauplatz | Schild mit Haken oder Kreuz wie auf der Tafel, jetzt bei jedem Gebäude |
| Umriss des Bauplatzes | bleibt weiß statt blau, wie bei allen Gebäuden |
| Reichweite des Brunnens | Kreis am Boden und Eimer: beim gewählten Brunnen über jedem versorgten Haus, beim Bauen nur über denen, die noch kein Wasser haben |
| Leute an Brunnen und Festwiese | Je zwei stehen immer dort, nach einem Fest sieben auf der Wiese. Reine Anzeige, sie zählen nicht als Bewohner |
| Festwiese | Bänder in Hausfarbe, Ocker, Leinen und Grün, ohne Rot: Rot ist die Farbe von Sturmhut |

Waren, Markt und Flöße (Tafeln `DeskGoods`, `DeskMarket`, `DeskMill`, `DeskSmithy`, `DeskLanding`, `DeskTradeBuild`, `DeskTradeTiles`, `TradeMarks`), vom Agenten entschieden (Auftrag vom 2026-12-25), vom Nutzer noch nicht abgenommen:

| Punkt | Stand |
|---|---|
| "Waren" in der Kopfleiste | wie die Tafel. Ein Warnzeichen am Knopf heißt: Eine Kette stockt. Keine eigene Taste, mit Tab und Eingabe erreichbar |
| Warenübersicht | je Kette Vorrat, Änderung je Minute und Zustand, oben die erste Ursache ("Brot stockt: Im Kornfeld fehlen Leute."). Zusätzlich gibt es "unvollständig" mit dem Satz, welcher Betrieb noch fehlt, und "Noch arbeitet keine Kette.", beides ohne Warnzeichen. Unter der Ursache steht, was hilft ("Baue noch ein Flachsfeld oder kaufe am Markt.") |
| Warnung "zu wenig" | erscheint sofort, wenn weniger als 60 % des Bedarfs kommen, sonst erst nach 3 Minuten Warten, und bleibt 90 Sekunden nach dem letzten schlechten Augenblick. Darum kann sie kurz auch bei fast genug Nachschub stehen |
| Wozu eine Ware dient | steht in der Erklärung der Betriebe, an der Kachel, an der Ware in der Übersicht und unter der Wahl der Schmiede |
| Marktfenster | wie die Tafel. Es öffnet beim Anklicken des Marktes. Zusatz: "Handeln" im Gebäudefenster öffnet es wieder; "Vorrang" fehlt dort, weil am Markt niemand arbeitet |
| Betriebe | Eingang, Ausgang und Menge je Minute wie auf den Tafeln, die Schmiede mit der Wahl Werkzeug oder Waffen |
| Anlegestelle | Ware, was im Lager bleibt, Ladung, Abfahrt und Erlös. Unter 10 Stück steht "4 von 20 bereit" statt "an Bord", weil nur ganze Zehner fahren. Ist nichts da, steht dort "kein Tuch im Lager", ohne Warnzeichen |
| Bauplatz der Anlegestelle | Winkel auf dem Wasser zeigen den Weg des Floßes. Wo es kaum fährt, sagt das Band es vorher, gebaut werden darf trotzdem |
| Kacheln | 22 unter "Alle", die Reihe läuft seitlich: mit Mausrad, Pfeilknöpfen oder Tab, am Rand läuft sie weich aus. Das Gebäude der Einführung ist umrandet und rückt ins Bild. Auf einen Blick stehen sie in "Versorgung", "Handwerk" und "Handel" |
| Rat zur Schmiede | einmal nach dem ersten Trupp, kein gezählter Schritt der Einführung |
| Mühle und Anlegestelle | drehen sich selbst zum Wasser. Das Mühlrad steht, wenn niemand mahlt oder der Spieler weniger Bewegung wünscht |
| Boote im Weg der Flöße | Lastkahn, Ruderboote, Schiffsmühle und Fischer verschwinden, sobald eine Anlegestelle steht, deren Flöße dort vorbeikommen |
| Leute am Markt, Felder ohne ausgetretenen Rand | reine Anzeige |

Truppen und Kampf (Tafeln `DeskTraining*`, `DeskTroops*`, `DeskSapper`, `DeskSettingsSound`, `WarMarks`), vom Agenten entschieden (Auftrag vom 2026-12-25), vom Nutzer noch nicht abgenommen:

| Punkt | Stand |
|---|---|
| Ausbildung | wie die Tafel: sechs Arten mit Preis, "stark" und "schwach" mit allen Arten, gegen die das gilt, rechts die berührte Art, gesperrt mit Grund. "Vorrang" fehlt am Waffenhaus, weil dort niemand arbeitet |
| "stark gegen" | nach den gemessenen Gefechten: Bogenschützen gegen Ritter zu Fuß statt umgekehrt, wie die Tafel es zeigt |
| Truppfenster | Mannstärke, Wirkung der Formation, Höhe, Bewaffnung, Arbeit der Pioniere und Flucht wie auf den Tafeln. Der Baubeitrag heißt "So wächst der Bau viel schneller.", weil der Faktor von der Zahl der Leute abhängt |
| Flucht bei mehreren Trupps | "2 von 5 Trupps fliehen." Moral und Befehle gelten den übrigen, erst wenn alle fliehen, ist das Fenster gesperrt |
| Meldungen | Flucht, Sammeln, verlassenes Feld und fehlendes Holz der Pioniere, jede einmal je Ereignis |
| Einführung | ein Satz mehr beim letzten Schritt: Pioniere reißen Mauern am schnellsten ein |
| Zeichen am Trupp | eigenes Zeichen je Art, dazu Pfeile nach oben bei Höhe und rote Fahne bei Flucht |
| Kampfgeräusche | im Spiel berechnet, keine Dateien: Klinge, Schild, Bogen, Pfeil, Hufe, Mauer. Höchstens 12 in der Sekunde und 8 zugleich, leiser mit Abstand und Höhe der Kamera, still bei Pause. Schalter und, zusätzlich zur Tafel, Lautstärke in den Einstellungen; auch voll aufgedreht bleiben sie leise |
| Musik (Task_17) | zwei eigene Stücke, im Spiel berechnet: ruhig mit Laute, Bordun und Schalmei, angespannt mit Trommel und tiefer Laute, sobald die Fehde angesagt ist oder du angegriffen wirst, bis 30 s danach. Anfangs an. Schalter und Regler in den Einstellungen folgen, bis dahin lässt sie sich im Spiel nicht abstellen |
| Kopfleiste | Zahlen laufen nie ineinander; bei 1280 Pixel Breite sind die Bilder voller Waren dafür kleiner |

Mauer, Tor und Turm (Tafeln `DeskWall*`, `DeskGate`, `DeskTower`, `WallMarks`), vom Agenten entschieden (Auftrag vom 2026-12-25), vom Nutzer noch nicht abgenommen:

| Punkt | Stand |
|---|---|
| Bauen | vier Kacheln unter "Verteidigung": Palisade und Mauer ziehst du wie einen Weg, Tor und Mauerturm setzt du auf ein fertiges Stück; ein Tor passt nicht in eine schräge Strecke. Unter dem Tor entscheidet die Mauer, welches es wird. Alles geht auch mit Pfeiltasten und Eingabe |
| Vorschau | Länge, Preis, Grund. Die geplante Mauer steht blau und durchscheinend da. Ein Ring ohne Tor zeigt ein Warndreieck, gebaut werden darf trotzdem |
| Tor | Selbsttätig, Offen, Zu, im Fenster oder mit der Taste für Drehen; ein Satz darüber sagt, wer hindurchkommt |
| Trupps | Rechtsklick auf die eigene Mauer schickt sie hinauf, auf eine feindliche zum Einreißen, Pioniere auf eine beschädigte eigene zum Ausbessern. Mit Pfeiltasten und Eingabe geht dasselbe. Oben nennt das Fenster Reichweite und Deckung |
| Meldungen | Angriff (höchstens einmal je Minute), Einsturz, gefallene Leute, ausgebessert. Das Zeichen über der Bresche bleibt 20 Sekunden |
| Aussehen | Stein wie an der Burg, Treppen innen, Pfeiler an Ecken. Wo vier Felder ein Quadrat bilden, ist die Krone eine freie Fläche. Schräge Strecken laufen gerade statt in Stufen. Eine Palisade stößt an eine Steinmauer an, ohne deren Zinnen zu unterbrechen. Bäume auf dem Mauerfeld verschwinden |
| Einfache Grafik | Mauern ohne Geländer und ohne Schatten |
| Geräusche | Bauen, Schlag auf Stein oder Holz, Einsturz; im Spiel berechnet |
| Einführung | kein eigener Schritt; unter "Verteidigung" steht der Rat, Mauern erst bei laufender Wirtschaft zu ziehen |
| Abweichung | Schützen stehen auf dem Turm in 8 m Höhe, ihre Pfeile beginnen bei 5 m |

## Große Marktburg

Die Marktburg steht auf 8 x 8 Feldern (32 x 32 m), vom Nutzer am 25.12.2026 freigegeben. Für die Anzeige heißt das:

- Spielstart und Taste C zeigen die ganze Burg und den Platz vor dem Tor. Wer näher dran ist, rückt dafür zurück; wer weiter weg ist, behält seinen Abstand (`castleZoom` in `src/ui/camera.ts`). Ist ein Trupp gewählt, rückt die Burg 3 Felder nach oben, damit die Befehle den Platz vor dem Tor nicht verdecken.
- Truppzeichen liegen über Mauern und Türmen und lassen sich anklicken. So bleiben Trupps hinter der Burg wählbar und angreifbar. Ein Rechtsklick geht durch eigene Trupps und ihre Zeichen hindurch.
- Angeklickt wird die Burg als mehrere Körper (`castleSolids`), nicht als ein Kasten. Was zwischen den Türmen hindurch zu sehen ist, bleibt erreichbar.
- Jedes Gebäudemodell nennt mindestens drei feste Brandstellen (`fires`). Ab halben Trefferpunkten rauchen die ersten zwei deutlich sichtbar, ab einem Viertel brennen alle; bei der Burg sind das Palas, Stall und Torhaus.
- Eine gefallene Burg bleibt als Ruine mit Mauerresten, Turmstümpfen und verkohlten Balken bis zum Ende liegen, ebenso die Trümmer daneben. Trümmer anderer Gebäude versinken nach einer Minute.
- Tasten lassen sich im Menü und auf der Startseite unter "Einstellungen" ändern oder ganz abschalten.
- Aus der Nähe steigt die Kamera über Dächer und Mauern, statt in ihnen zu stehen.
- **Kein Weg** (vom Agenten entschieden, Auftrag vom 2026-12-25): Führt kein Weg zum Ziel, wird der Befehl mit "Dorthin führt kein Weg." abgelehnt, auch ein Angriff; Bogenschützen dürfen angreifen, wenn sie das Ziel vom Fleck aus treffen. Schließt sich der Weg unterwegs, nehmen Trupps einen Umweg. Gibt es keinen, bleiben sie stehen und dieselbe Meldung erscheint, bei vielen Trupps nur einmal. Wird das Ziel zugebaut, gehen sie bis an seinen Rand. Mehrere Trupps bleiben zusammen: Führt zum angeklickten Punkt kein Weg, zieht keiner los.
- Der Lebensbalken eines Gebäudes bleibt im Bild, solange sein Fuß zu sehen ist.

Trupps und Träger, die hängen bleiben, sucht auf 200 Karten: `PACING_SEEDS=0-200 cargo test --release --test balance -- --ignored --nocapture hanging`. Stand 25.12.2026: 2 Fälle auf 1100 Karten (Startwerte 0 bis 199, 1000 bis 1099, 3000 bis 3199 und je 150 ab 4000, 6000, 7000 und 8000, je auf "mittel" und "schwer"). Es waren "mittel" mit 1061 und 3159, je ein Mann eines Trupps Ritter beim Sturm auf die Burg. Beide hängen seit späteren Änderungen an Ländern und Regeln nicht mehr (`tests/sim/stuck.rs`). Offen ist "schwer" mit 1090: ein ruhender Trupp vor einer Hausecke, dessen Mann seinen Platz nicht aufgibt (Stand 27.12.2026, siehe `docs/research/Task_11-pathfinding.md`, Abschnitt 12). Behoben sind das Pendeln zwischen zwei Feinden (4142 und 6024, `tests/sim/between_foes.rs`) und das Hin und Her eines Nachzüglers an einer Feldgrenze (7049, `tests/sim/to_and_fro.rs`). Die nachgestellten Engstellen prüft `tests/sim/passing.rs`, den Platztausch am Ziel `tests/sim/at_the_goal.rs`. Einzelne Spielweisen misst `PACING_ONLY="Hard builder,Hard beginner"` zusammen mit `pacing`.
