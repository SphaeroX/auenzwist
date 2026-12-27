# Task_11: Wegfindung für große Trupps – Theorie und Umsetzungsplan

Stand: 27.12.2026. Abschnitte 1 bis 11 entstanden vor dem ersten Code, Abschnitt 12 nach der Umsetzung. Alle Festlegungen sind vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.

Kennzeichnung: **[G]** Quelle gelesen, über ein Abrufwerkzeug oder als PDF-Text. **[S]** nur Suchtreffer. **[P]** Projektcode gelesen. **[T]** selbst gemessen. **[R]** eigene Herleitung. **[F]** eigene Festlegung. **[U]** ungeprüfte Annahme. Links und Messaufbau stehen in Abschnitt 10.

## 1. Antworten auf die Fragen

1. **Wo bleibt die Zeit?** Fast ganz im Berechnen der Entfernungsfelder, nicht in Bewegung, Ausweichen oder Kampf. Ursache: Der Zwischenspeicher fasst 48 Felder. 800 Mann sind rund 80 Trupps mit je eigenem Zielfeld, also verdrängen sie sich reihum und jedes Feld entsteht jeden Takt neu (Abschnitt 2).
2. **Welche Abschnittsgröße für 256 mal 256 Felder?** Falls je eine Hierarchie nötig wird: **16 mal 16**. Heute braucht das Spiel keine (Abschnitt 4).
3. **Welches Verfahren?** Die heutigen Felder bleiben, werden aber **nur so weit berechnet, wie jemand fragt**, und nach einer Änderung **repariert statt verworfen**. In Chrome sinkt der Takt mit 800 Mann von 5 bis 196 ms auf 3,1 bis 6,2 ms.
4. **Wie bleibt die Teilberechnung deterministisch?** Ein abgeschlossener Wert ist schon der endgültige. Wie weit ein Feld gerechnet ist, ändert deshalb nur die Kosten, nie das Ergebnis, und muss nicht gespeichert werden (Abschnitt 5).
5. **Kommen Gruppen durch Furten?** Ja, schon heute: 300 Mann kommen auch durch eine Furt von einem Feld Breite alle an (Abschnitt 6).
6. **Was fehlt wirklich?** Wird ein Weg während des Marschs versperrt, zittern rund 85 von 300 Mann ohne Ende. Eine kleine Änderung behebt das (Abschnitt 7).

## 2. Ausgangslage, gemessen

Szenen mit 800 Mann in Trupps zu 10 und rund 45 Arbeitern: **Gedränge** (beide Heere zur Landesmitte), **Marsch** (jedes Heer zur fremden Burg), **Gedränge mit Bau** (alle 20 Takte entsteht oder verschwindet ein Haus). Mittel / 99 % / Höchstwert in ms je Takt [T]:

| Land, Szene  | heute, nativ          | heute, Chrome       | neu, nativ         | neu, Chrome        |
| ------------ | --------------------- | ------------------- | ------------------ | ------------------ |
| 96 Gedränge  | 14,2 / 19,9 / 39,5    | 16,1 / 31,0 / 45,8  | 2,1 / 10,1 / 15,8  | 3,1 / 11,9 / 17,3  |
| 96 Marsch    | 23,5 / 32,9 / 43,9    | 25,7 / 35,1 / 47,9  | 2,2 / 9,1 / 29,5   | 3,2 / 10,6 / 31,3  |
| 96 mit Bau   | 16,2 / 59,2 / 62,0    | 17,5 / 61,0 / 61,8  | 2,4 / 13,7 / 16,0  | 3,2 / 11,6 / 17,0  |
| 128 Gedränge | 4,2 / 55,7 / 72,0     | 5,2 / 61,8 / 71,0   | 2,4 / 12,3 / 25,5  | 3,6 / 13,4 / 27,2  |
| 128 Marsch   | 40,8 / 82,1 / 109,1   | 44,0 / 81,7 / 110,6 | 2,4 / 13,3 / 40,5  | 3,4 / 15,1 / 41,7  |
| 128 mit Bau  | 7,3 / 79,3 / 81,3     | 8,6 / 81,7 / 81,9   | 2,5 / 11,9 / 25,9  | 3,7 / 13,6 / 28,3  |
| 256 Gedränge | 48,9 / 93,6 / 265,6   | 54,9 / – / 282,6    | 3,5 / 13,6 / 62,1  | 4,9 / 15,4 / 69,6  |
| 256 Marsch   | 180,7 / 237,4 / 360,6 | 195,6 / – / 384,1   | 4,1 / 21,3 / 161,7 | 5,4 / 24,1 / 178,7 |
| 256 mit Bau  | 73,6 / 363,8 / 889,3  | 68,3 / – / 353,4    | 4,6 / 62,0 / 132,0 | 6,2 / 70,3 / 165,8 |

Nativ 150 Takte, in Chrome 200, für "heute" auf 256 Feldern nur 60 (deshalb ohne 99 %). "Neu, Chrome" stammt aus einer Vorstufe mit fester Grenze von 160 Feldern statt der Regel aus 3.3.

Aufteilung in Chrome, ms je Takt [T]:

| Teil                          | 128 Marsch heute | 128 Marsch neu | 256 Marsch heute | 256 Marsch neu |
| ----------------------------- | ---------------- | -------------- | ---------------- | -------------- |
| Felder der Trupps und Kämpfer | 40,3             | 0,3            | 188,7            | 1,1            |
| Felder der Arbeiter           | 0,6              | < 0,1          | 2,4              | < 0,1          |
| Schritte und Ausweichen       | 1,5              | 1,5            | 1,8              | 2,0            |
| Marsch der Trupps             | 0,9              | 1,0            | 1,0              | 1,6            |
| Gegnerwahl                    | 0,2              | 0,2            | 0,2              | 0,2            |

Ein ganzes Feld kostet nativ im Mittel 0,9 / 1,5 / 5,7 ms (96 / 128 / 256 Felder).

Gewöhnliche Partien (Computer "schwer" gegen "mittel", je 5 Länder, nativ) [T]:

| Land | heute: Mittel / 99,9 % / Höchstwert | neu                  |
| ---- | ----------------------------------- | -------------------- |
| 96   | 0,17 / 5,7 / 14,5 ms                | 0,07 / 1,8 / 6,4 ms  |
| 128  | 0,25 / 9,5 / 17,6 ms                | 0,08 / 2,7 / 7,2 ms  |
| 256  | 1,06 / 43,9 / 109,4 ms              | 0,18 / 6,6 / 46,7 ms |

## 3. Gewählter Ansatz

### 3.1 Feld, das auf Nachfrage wächst

Das Feld ist wie heute ein Dijkstra vom Ziel aus mit 32 Fächern (Dial) [G, P]. Neu: Es hält an, sobald das gefragte Feld abgeschlossen ist, und rechnet bei der nächsten Frage dort weiter. Abgeschlossen ist ein Wert `d < now`, `now` ist das Fach in Arbeit. `next_tile` liest nur Nachbarn, die näher am Ziel liegen, also schon abgeschlossen sind.

**Ausnahme, an der der Prototyp zuerst scheiterte:** Steht jemand selbst auf gesperrtem Boden, ist sein Wert `FAR`, und jeder Nachbar kann der nächste sein. Dann müssen alle Nachbarn zu Ende gerechnet werden.

### 3.2 Reparieren statt verwerfen

`ways_changed` vergleicht alte und neue Laufkosten und merkt sich nur die geänderten Felder. Ein Entfernungsfeld holt die Änderungen nach, wenn es wieder gebraucht wird [G: Ramalingam und Reps; R]:

1. Werte, die nur über geänderte Felder zustande kamen, in aufsteigender Reihenfolge löschen.
2. Vom Rand der Lücke und von den geänderten Feldern aus weiterrechnen.
3. Wird zu viel gelöscht (Prototyp: mehr als ein Sechstel der fertigen Felder plus 1000), das Feld neu beginnen.

Das geht auch mit halbfertigen Feldern. Ändern sich die Quellen (Lager), beginnt das Feld neu.

### 3.3 Zwischenspeicher nach Alter

Felder fallen weg, wenn 50 Takte lang niemand fragte; Obergrenze 256 [F]. Eine feste Zahl ist schlecht: 48 reicht nicht für 80 Trupps, und 160 machte 16 gleichzeitige Partien langsamer als heute (60 statt 40 s). Mit 50 Takten sind es 19 s [T]. Ein Feld belegt auf 256 Feldern rund 266 KB, 80 Trupps also rund 21 MB.

### 3.4 Inseln für "Dorthin führt kein Weg."

Jedes offene Feld bekommt die Nummer seines zusammenhängenden Gebiets. Vier Nachbarn genügen, weil ein Schritt über Eck beide geraden Nachbarn offen verlangt [R, P]. Erreichbarkeit ist dann ein Vergleich statt eines ganzen Feldes je Befehl. Die Bauprüfung flutet einmal mit den gesperrten Feldern, statt ein Entfernungsfeld zu rechnen.

### 3.5 Vorbereitete Ebenen (Task_13)

Nur eine Schnittstelle: Ein Ort ist `(Ebene, Feld)`, heute immer Ebene 0. Nachbarn liefert eine Funktion, die zusätzliche **Übergänge** (Treppe, Tor) aus einer leeren Liste liest. Test: Mit einer künstlichen zweiten Ebene und einem Übergang stimmt der von Hand gerechnete Weg; mit leerer Liste bleiben alle Prüfsummen gleich. Nicht als Prototyp gebaut [U].

### 3.6 Anzeige für die Fehlersuche

Über die Adresse einschaltbar, ohne Text für Spieler: Werte eines Feldes, Grenze `now`, Inseln. Sie liest nur und darf kein Feld weiterrechnen, sonst verfälscht sie die Zeitmessung (das Ergebnis nicht).

## 4. Verglichene Varianten

72 Zielpaare auf je 6 Ländern, µs im Mittel, 96 / 128 / 256 Felder, nativ [T]:

| Variante                      | Kosten                                          | Wege wie heute? | Urteil                        |
| ----------------------------- | ----------------------------------------------- | --------------- | ----------------------------- |
| A Ganzes Feld (heute)         | 869 / 1466 / 5748                               | ja              | zu teuer                      |
| B Feld auf Nachfrage          | 378 / 692 / 2739 beim ersten Mal, danach fast 0 | ja              | **gewählt**                   |
| B1 Reparatur je Änderung      | 49 / 112 / 197, Höchstwert 14 600               | ja              | **gewählt**                   |
| B2 Zurückspulen und neu       | 395 / 730 / 2704                                | ja              | einfacher, aber viel teurer   |
| C A\* je Trupp                | 304 / 495 / 1554 je Weg                         | ja              | nützt nur einem Fragenden     |
| D Hierarchie, 16er-Abschnitte | Suche 330 µs, Aufbau 74 ms (256)                | **nein**        | verändert Wege und Siegquoten |

Zur Hierarchie auf 256 Feldern [T]:

| Abschnitt | Aufbau | Knoten | Suche   | Umweg über Übergänge, Mittel / 95 % | bester Weg in den Abschnitten, Mittel / 95 % |
| --------- | ------ | ------ | ------- | ----------------------------------- | -------------------------------------------- |
| 8         | 92 ms  | 7569   | 1034 µs | 9,2 / 21 %                          | 2,0 / 7,4 %                                  |
| **16**    | 74 ms  | 1928   | 330 µs  | 9,9 / 19 %                          | 2,3 / 8,5 %                                  |
| 32        | 65 ms  | 496    | 368 µs  | 11,8 / 27 %                         | 2,6 / 11,6 %                                 |

16 ist der beste Kompromiss: kleinere Abschnitte suchen dreimal so lange, größere machen mehr Umweg und müssen mehr Felder füllen (6955 statt 3138). Das passt zur Literatur: Bei ungleichen Laufkosten ist die Hierarchie deutlich ungenauer als in Labyrinthen [G: Horsch]. Flussfelder mit Abschnitten von 10 mal 10 [G: Emerson] lohnen sich, wenn die Karte viel größer ist oder viele Einheiten **ein** Ziel teilen. Hier hat jeder Trupp sein eigenes, und das Land passt ganz in ein Feld.

**Begründung [F]:** B erfüllt das Zeitziel, ändert keinen einzigen Weg und damit weder Ausbeute noch Siegquoten. Die Hierarchie brächte Umwege, neue Prüfsummen und mehr Code ohne messbaren Vorteil.

## 5. Determinismus und verteilte Arbeit

**Ohne Obergrenze je Takt (Vorschlag):** Die Arbeit verteilt sich von selbst, weil Felder nur bei Bedarf wachsen. Kein neues Zustandsfeld, kein Bezug zur Uhr, nichts zu speichern.

Belege [T]:

- 8 Startwerte je Größe, je 400 zufällige Bau-, Weg- und Abrissschritte, 6 halbfertige Felder: 350 Millionen Vergleiche mit voller Berechnung, **0 Abweichungen**.
- 9 Szenen mit 800 Mann: gleiche Prüfsumme wie heute.
- 120 ganze Partien (je 40 auf 96, 128, 256 Feldern) mit gleicher Prüfsummenkette und gleichem Sieger wie heute (feste Grenze 160). Mit der Altersregel 63 Partien, ebenfalls gleich.
- Chrome, Firefox und WebKit: gleiche Prüfsummen in drei Szenen.

**Mit Obergrenze (nur falls Spitzen stören):** Höchstens `B` Felder je Takt; wer nichts mehr bekommt, wartet. Bekommen 82 Trupps im selben Takt einen Marschbefehl über das große Land:

| B      | Höchstwert nativ / Chrome | letzter Trupp wartet bis |
| ------ | ------------------------- | ------------------------ |
| ohne   | 80 / 179 ms               | –                        |
| 80 000 | 16 / 30 ms                | 3,7 s                    |
| 40 000 | 11 / 23 ms                | 5,6 s                    |
| 20 000 | 8 ms / nicht gemessen     | 11,2 s                   |

Auf 96 und 128 Feldern griff die Grenze in 10 Partien nie. Auf 256 griff sie auch in gewöhnlichen Partien und änderte die Prüfsummen. Dann ist der Fortschritt **Spielzustand**: Je Feld müssten Schlüssel, `now` und letzte Nutzung in Feldliste und Spielstand, denn auch das Vergessen nach Alter ändert dann das Ergebnis. Gegen Spitzen beim Bau half diese Grenze nicht (156 ms), weil Reparaturen nicht mitzählten.

**Entscheidung [F]:** zunächst keine Obergrenze. Das Zeitziel gilt dem Mittel, und die große Spitze entsteht nur, wenn alle Trupps im selben Takt ihren Befehl bekommen.

## 6. Furten und Ausweichen

300 Mann von 12 Feldern vor bis 11 Feldern hinter einer Furt von 3 Reihen, Land 128 [T]:

| Breite (Felder) | alle drüben (Takt) | alle am Ziel | Durchsatz, Mann je s | Gegenverkehr: alle am Ziel |
| --------------- | ------------------ | ------------ | -------------------- | -------------------------- |
| 1               | 548                | 692          | 9,9                  | 572                        |
| 2               | 467                | 652          | 13,0                 | 509                        |
| 3               | 372                | 599          | 20,9                 | 458                        |
| 4               | 313                | 567          | 34,3                 | 449                        |
| 6               | 282                | 556          | 49,0                 | 449                        |
| 12              | 309                | 608          | 43,7                 | 450                        |

Durchsatz ist die mittlere Rate zwischen dem 10. und 90. Hundertstel. Bis 6 Felder steigt er mit der Breite; darüber begrenzt der Zug selbst, nicht die Furt. Das entspricht Versuchen mit Fußgängern, bei denen der Durchsatz mit der Breite wächst [G: Seyfried]. Auf 96 und 256 Feldern dauert es 720 und 735 Takte (Breite 1), 605 und 589 (Breite 3).

**Folgerung [F]:** Ausweichen und Platztausch bleiben unverändert. Beide rechnen schon in Ganzzahlen, kosten 1,5 bis 2 ms und lassen niemanden zurück. Ein neues Verfahren würde Kampf und Siegquoten verschieben, ohne ein gemessenes Problem zu lösen.

## 7. Versperrter Weg

- **Von Anfang an versperrt:** Der Befehl wird mit "Dorthin führt kein Weg." abgelehnt, der Trupp bleibt stehen [T]. Das gilt schon heute.
- **Unterwegs versperrt, Umweg offen:** Alle 300 kommen über eine zweite Furt an (Takt 1291 bis 1325) [T].
- **Unterwegs versperrt, kein Umweg:** Heute gelten alle Trupps am Ufer als angekommen. 400 Takte später bewegen sich immer noch rund 85 von 300 Mann. Grund: Mehrere Trupps halten am selben Punkt, ihre Plätze überlappen [R].

**Behebung [T]:** Endet ein Marsch, ohne dass das Ziel erreicht ist, bekommt der Trupp über `free_target` einen eigenen Platz in der Nähe. Danach stehen alle nach spätestens 200 Takten still, auf allen drei Größen, und die Prüfsummen von 63 ganzen Partien bleiben gleich. Zusätzlich soll der Spieler hier dieselbe Meldung bekommen [F]; sie fehlt im Prototyp.

**Hängende Ritter:** "mittel" 1061 und 3159 hängen nicht mehr, auch nicht im heutigen Stand; seit der Messung haben sich Länder und Regeln geändert. Auf 500 Karten (0 bis 199, 1000 bis 1099, 3000 bis 3199, je "mittel" und "schwer") blieb **ein** Fall: "schwer" 1090, Takt 13220, ein ruhender Trupp vor einer Hausecke. Die Ursache ist nicht geklärt.

## 8. Testorakel

Laufkosten beim Betreten: Gras 10, Weg 7, Furt 20; über Eck `Kosten · 14 / 10`, abgerundet, also 14, 9 und 28 [P].

**Von Hand gerechnete Wege [R]:**

| Aufgabe                                                        | Kosten                              |
| -------------------------------------------------------------- | ----------------------------------- |
| 5 Felder geradeaus über Gras                                   | 50                                  |
| 3 nach rechts, 2 nach unten über Gras                          | 2 · 14 + 10 = 38                    |
| 4 Felder geradeaus, daneben ein durchgehender Weg              | 9 + 2 · 7 + 14 = 37 statt 40        |
| 3 Felder geradeaus, daneben ein Weg                            | 9 + 7 + 14 = 30, Gleichstand        |
| gerade durch eine Furt von 3 Reihen, vom Ufer aufs andere Ufer | 3 · 20 + 10 = 70                    |
| 2 Felder geradeaus, das mittlere gesperrt, sonst Gras          | 4 · 10 = 40 (nie über die Hausecke) |

**Gleichheit mit voller Berechnung:** Nach jeder zufälligen Änderung gilt für jedes abgeschlossene Feld `d = d_voll`, für jedes andere `d_voll ≥ now`. `next_tile` stimmt für jedes gefragte Feld überein, auch von gesperrtem Boden aus. 96, 128 und 256 Felder; die volle Berechnung im Test ist ein eigener, einfacher Dijkstra.

**Inseln:** Zwei Felder haben dieselbe Nummer genau dann, wenn die volle Berechnung zwischen ihnen endlich ist.

**Unabhängig vom Zwischenspeicher:** Dieselbe Partie mit Altersgrenze 0, 50 und unbegrenzt ergibt dieselben Prüfsummen; ebenso nach Speichern und Laden mitten im Marsch.

**Furt:** 300 von 300 kommen an, für Breite 1 und 3 auf allen drei Größen. Grenzen mit Luft: Breite 1 in 1000 Takten, Breite 3 in 850. Der Durchsatz bei Breite 4 ist mindestens doppelt so hoch wie bei Breite 1.

**Versperrt:** Ablehnung mit `Unreachable`, Auftrag und Ort unverändert. Unterwegs gesperrt: 300 Takte später bewegt sich in 50 Takten niemand mehr. Mit zweiter Furt kommen alle an.

**Zeit:** 800 Mann im Mittel höchstens 8 ms in Chrome, dazu Höchstwerte nennen. Im Test besser die **Zahl der berechneten Felder** begrenzen, sie schwankt nicht mit der Maschine.

## 9. Fallstricke

- **Gesperrter Boden unter den Füßen:** siehe 3.1. Der Fehler zeigte sich erst nach 17 800 Takten einer ganzen Partie, nicht in kurzen Szenen. Deshalb ganze Partien vergleichen.
- **Inseln vom gesperrten Feld aus:** Alle Inseln der vier Nachbarn zählen, nicht nur die eigene Nummer 0.
- **Reihenfolge der Richtungen** in `next_tile` nicht ändern: Sie entscheidet bei Gleichstand und damit über jede Prüfsumme.
- **Fremder Zugriff auf rohe Werte:** Wer `field[tile]` direkt liest, bekommt bei halbfertigen Feldern falsche Zahlen. Nur über eine Funktion lesen, die bei Bedarf weiterrechnet (`pace_together`, `saves_time`, Reichweite der Arbeiter).
- **Rand:** Ein gesperrter Rahmen um das Land spart die Randprüfung. Umrechnung nur mit zwei Schleifen über Zeilen und Spalten, nie `zelle / breite` in einer Schleife.
- **`u16` für Entfernungen** reicht nicht sicher: In verwinkeltem Land sind mehr als 6553 Grasfelder Weg möglich.
- **Neue Quelldateien** gehören in die Liste in `rules.rs`, sonst schlägt `fingerprint_covers_every_source_file` fehl.
- **Zeitmessung:** Reste früherer Läufe im Hintergrund und viele gleichzeitige Partien verfälschen sie stark.

## 10. Quellen

- Flussfelder mit Abschnitten, Inselnummern, Ebenen [G]: http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter23_Crowd_Pathfinding_and_Steering_Using_Flow_Field_Tiles.pdf (verteilt Arbeit nach Millisekunden, für uns nicht deterministisch)
- Mischung aus Flussfeldern und hierarchischem A\*, nur Kurzbeschreibung [G]: https://gdcvault.com/play/1028036/Pathing-in-Age-of-Empires
- Neuberechnung bei Bau, nicht übernommener Vorschlag [G]: https://github.com/Warzone2100/warzone2100/pull/3078
- Hierarchische Suche, Nachprüfung mit ungleichen Laufkosten [G]: https://www.cs.usask.ca/ftp/pub/horsch/hpa.pdf; die ursprüngliche Arbeit war nicht abrufbar [S]
- Reparatur kürzester Wege, Überblick [G]: https://arxiv.org/abs/2102.11169; Ramalingam und Reps, nur Zusammenfassung [G]: https://research.cs.wisc.edu/wpis/abstracts/jalg96.abs.html
- Fächer nach Dial [G]: https://en.wikipedia.org/wiki/Dijkstra%27s_algorithm
- Durchsatz an Engstellen [G]: https://ar5iv.labs.arxiv.org/html/physics/0702004
- **Messaufbau [T]:** instrumentierte Kopien der Simulation im Arbeitsordner der Sitzung (`task11/research`), nicht dauerhaft. Laptop mit 32 Rechenkernen (logisch), Chrome 159, Firefox 162, WebKit 27.2.
- **Projekttests in der Kopie:** Mit Feldern auf Nachfrage und fester Grenze lief die ganze Rust-Suite durch, bis auf `fingerprint_covers_every_source_file` (erwartet, die Messdateien stehen nicht in `rules.rs`). Mit Altersregel und Behebung aus Abschnitt 7 liefen nur `passing`, `to_and_fro`, `at_the_goal`, `crowd`, `gate`, `castle`, `performance` und `land_tempo`: alle bestanden.

## 11. Abweichungen vom Plan und offene Punkte

### 11.1 Abweichungen vom Taskplan

1. **Schritte 1 und 2:** keine Abschnitte, Übergänge und Flussfelder, sondern Felder auf Nachfrage und Inseln (3, 4).
2. **Schritt 3:** Repariert werden betroffene Felder statt Abschnitte. Keine feste Menge je Takt (5).
3. **Schritt 4:** Ausweichen bleibt, dazu nur ein eigener Platz für Trupps vor einem versperrten Weg (6, 7).
4. **Schritt 5:** Die Wegsuche wird umgebaut, nicht ersetzt.

Reihenfolge der Umsetzung: Test gegen volle Berechnung, Feld auf Nachfrage, Inseln, Reparatur, Altersregel, versperrter Weg mit Meldung, Schnittstelle für Ebenen, Anzeige.

### 11.2 Offen

- **Spitzen auf dem großen Land** bleiben: in Chrome bis 179 ms, wenn 82 Trupps im selben Takt losziehen, bis 166 ms bei Bau mit 800 Mann. In gewöhnlichen Partien nativ höchstens 47 ms. Stört das, zuerst Reparaturen mitzählen und dann die Obergrenze aus Abschnitt 5 mit gespeichertem Zustand bauen.
- **Schließt sich der Boden unter stehenden Männern** (im Spiel heute nicht beobachtet, nur künstlich erzeugt), zittern einige weiter. Zwei Versuche halfen nicht und änderten Prüfsummen. Stand danach: Abschnitt 12.
- "schwer" 1090: Ursache des hängenden Ritters.
- Altersregel und Behebung aus Abschnitt 7 sind nicht in Chrome gemessen.
- Siegquoten auf 5000 bis 5119 und Ausbeuten: am Endstand gemessen, siehe Abschnitt 12.
- Tore wurden nur über den Test `gate` geprüft, nicht mit 300 Mann.

## 12. Nach der Umsetzung

- **Gebaut wie geplant** in `field.rs` und `ground.rs`, auch die Schnittstelle für Ebenen (3.5) mit Test. Neu gegenüber dem Plan: Ein Feld wächst **gerichtet** auf den ersten Frager zu und erreicht ihn so mit weniger Arbeit. Auch Angriffe ohne Weg werden abgelehnt oder enden mit der Meldung.
- **Zeiten am Endstand** stehen in `docs/architecture.md`, Abschnitt "Simulation: Wegfindung". In Chrome im Mittel 2,6 bis 4,9 ms mit 800 Mann (Startwerte 7, 8 und 21), höchster einzelner Takt 132 ms auf 256 Feldern, in einer früheren Messung 151 ms [T]. Die Tabelle in Abschnitt 2 zeigt den Prototyp.
- **Gleiches Ergebnis wie vorher** [T]: neun Szenen mit 800 Mann nativ, sechs davon auch in Chrome, mit gleicher Prüfsumme; 48 ganze Partien gleich. Die Ausbeute je Betrieb und Minute war in 24 Partien auf 96, 128 und 256 Feldern gleich.
- **Im gebauten Spiel angesehen** (Land 128): 300 Mann durch eine Furt, 300 vor dem Burgtor vorbei, 200 durch eine Gasse zwischen Häusern, 100 vor einem zugebauten Ziel. Alle kommen an oder stehen still.
- **Hängende Ritter:** 1061 und 3159 hingen schon vor dem Umbau nicht mehr. `stuck.rs` sichert das nur ab.
- **Nachbesserungen nach der Prüfung** (vom Agenten entschieden, Auftrag vom 2026-12-25): Ein zugebautes Ziel beendet den Marsch an seinem Rand. Ein Bogenschütze außer Reichweite verdeckt kein nahes Gebäude mehr; vorher wechselte ein ruhender Trupp endlos zwischen Angriff und Ruhe.
- **Siegquoten und Ausbeute danach** [T]: Startwerte 5000 bis 5119, "mittel" 81 %, "schwer" 41 %, Sieg für Sieg gleich viele wie vorher (`docs/demo.md`). Auch die Ausbeuten sind gleich.
- **Offen, Zittern in ruhenden Trupps:** Überdecken sich die Plätze zweier Trupps, treten Männer endlos auf der Stelle. Das war schon vor dem Umbau so. In 78 von 900 zufälligen Partien mit gestreuten Befehlen kam Zittern vor, meist auf diese Art [T]. Erprobt ist eine Regel, nach der ruhende Männer einen unerreichbaren Platz aufgeben und niemanden wegdrängen: 4 statt 78 Fälle, Siegquoten gleich (81 % und 41 %). Sie ist nicht eingebaut, denn sie ändert jede Partie, und `trade_opponent.rs` prüft den Eisenkauf des Computers an nur einem Startwert (2003), der dabei kippt. Über 60 Startwerte kauft er gleich oft (32 statt 33). Die Regel braucht also erst eine Freigabe für diesen Test. Drei engere Fassungen ließen Männer weiter zittern, zwei davon kippten auch den Startwert 2003.
- **Verworfen:** eine Wache, die einen Marschschritt auf ein Feld mit längerem Weg verhindert. Sie heilt einen Trupp, der zwischen zwei gleich langen Wegen pendelt (128 Felder, Startwert 5), verschiebt aber die Siegquoten ("mittel" 74 %, "schwer" 47 %, zusammen mit der Regel oben gemessen).
- **Offen** bleiben auch die Spitzen auf dem großen Land und "schwer" 1090. Dieser Fall verschwindet mit der erprobten Regel.
