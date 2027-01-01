# Tafeln Auenzwist: Aufbau, Texte und Beispielstand (Task 02)

**Stand: Gesamtentwurf vom Nutzer abgenommen am 2026-12-23.** Entschieden und offen: Abschnitt 12.

Grundlage für alle Tafeln. Bedienung und Spielstand der laufenden Partie stehen in `CONTROLS.md`; dieses Dokument wiederholt sie nicht, sondern ergänzt sie. Bei Widerspruch gilt für Zahlen der Partie `CONTROLS.md` Abschnitt 4.

**[Annahme]** heißt: stand in keiner Vorgabe, wurde vom Entwurf gesetzt. Die Kennzeichnung bleibt, damit die Herkunft sichtbar ist. Mit dem Gesamtentwurf sind diese Punkte abgenommen, aber nicht einzeln besprochen, außer den in Abschnitt 12.1 genannten. Zahlen wie Kosten und Dauern gelten als Startwerte. Steht es in einer Überschrift, gilt es für den ganzen Abschnitt. Texte in Anführungszeichen „…“ wörtlich übernehmen. Alles andere ist Anweisung und gehört nicht auf die Tafel.

Quellen: README der Roadmap, Tasks 12, 13, 16 bis 18, 20, 22 bis 25, dazu 07, 09, 10, 14, 19, 21 für vorhandene Regeln.

## 0. Gemeinsamer Beispielstand

Es gibt drei getrennte Augenblicke. Innerhalb eines Augenblicks darf keine Zahl abweichen.

| Augenblick | Tafeln | Stand |
|---|---|---|
| **P: laufende Partie** | Main, alle Spieltafeln, DeskMap, PhoneMap, DeskResearch, PhoneResearch, „Partie fortsetzen“ auf der Startseite | `CONTROLS.md` Abschnitt 4: Sommer, 16:20, Binsenfurt gegen Sturmhut (Computer) |
| **S: Sieg** / **N: Niederlage** | DeskEnd, PhoneEnd / DeskDefeat, PhoneDefeat | zwei mögliche Ausgänge derselben Partie, siehe 4 |
| **E: Eroberung** | DeskConquest, PhoneConquest, DeskBoon | 2 Partien gewonnen, 3 von 15 Gebieten, siehe 7 |
| **O: Online** | DeskLobby, PhoneLobby, DeskLobbies, PhoneLobbies | siehe 6 |

- Du bist immer Haus **Binsenfurt**. Online heißt du „Fährmann vom Ried“.
- Schwierigkeit des Computers: „leicht“, „mittel“, „schwer“ (drei Grade laut Task 16, „mittel“ ist **[Annahme]**). In der Partie P steht Sturmhut auf „mittel“ **[Annahme]**.
- Schreibweisen: Zeiten „16:20“, Tausender mit schmalem geschütztem Leerzeichen „1 860“, Prozent „68 %“, Kosten „200 Münzen“.
- Spielernamen setzt das Spiel aus zwei Wortlisten zusammen, Muster Beruf + „vom/von der“ + Ort **[Annahme]**. Es gibt kein Namensfeld, nur „Anderer Name“.
- Listen, Gegner und Codes sind Beispieldaten. Das steht im Titel der Tafel auf der Arbeitsfläche („… (Beispieldaten)“), nicht in der Spieloberfläche.

## 1. Spiel auf dem Desktop

Gleiche Teile wie auf dem Handy, Bausteine aus `lib.cjs`. Kopfzeile 57 px, Nachrichten hängen links darunter, Knöpfe unten mit 24 px Rand. Knöpfe tragen Zeichen, Wort und Taste. In Ruhe bleiben mindestens 70 % der Welt frei.

| Tafel | Aufbau | Texte |
|---|---|---|
| **DeskMain** | `deskHead`, `deskNews` (Lasche und offene Meldung), `deskRest` | wie `CONTROLS.md` 4.5 |
| **DeskBuild** | Bauleiste unten in voller Form mit Kategorien „Alle“, „Versorgung“, „Handwerk“, „Handel“, „Verteidigung“; Wassermühle gewählt. Vorschau in der Welt. Darüber oder rechts daneben die Bauzeile | „Wassermühle“, „80 Holz, 40 Stein“, „Guter Platz, die Strömung reicht.“, „Drehen“ R, „Abbrechen“ Esc, „Mühle bauen“ Eingabe. Hilfszeile: „Linksklick auf den Bauplatz baut.“ |
| **DeskBuilding** | Tafel unten links oder als Band, nur so breit wie nötig | alle Felder aus `CONTROLS.md` 3.3: „Mahlt Korn zu Mehl“, „6 Mehl je Minute“, „bei voller Besetzung 9“, „2 von 3“, „1 Arbeiter fehlt“, „Vorrang“ O, „Abreißen“ Entf, Kreuz Esc |
| **DeskTroops** | wie DeskBuilding | Felder aus `CONTROLS.md` 3.4. Formation F, „Halten“ H, „Rückzug“ X, „Mehrere“ V, „Gruppe“. Hilfszeile: „Rechtsklick auf den Boden: bewegen. Angreifen erst nach Ende der Frist.“ |
| **DeskLetter** | Brief offen unter der Kopfzeile links, keine zweite Meldung, `deskRest` bleibt | wie `CONTROLS.md` 4.5, im Spiel mit Spruch und Hinweis, siehe 21 |

**Menü:** DeskMenu, PhoneMenu und die Fassungen für online stehen mit allen Texten in `CONTROLS.md` 4.6. **Schreibstube gewählt:** PhoneScribe und für den Computer DeskScribe (Abschnitt 23), siehe `CONTROLS.md` 3.3.

Auf dem Desktop dürfen Tafel und Hilfszeile zusammen stehen. Nie gleichzeitig offen: Bauen, Gebäude, Trupp.

## 2. Karte im Spiel (DeskMap, PhoneMap)

Augenblick P, nichts gewählt. Auflage rechts, die Partie läuft weiter, keine Abdunklung.

**Aufbau:** Kopf „Karte“ mit Kreuz (`aria-label` „Karte schließen“). Kartenbild: Fluss, Ufer, Wald, Wege, Burgen beider Häuser mit Wappen, drei Marktorte, Rahmen des sichtbaren Ausschnitts, eigene Trupps mit „1“ und „2“. Orts- und Gewässernamen in `place`. Daneben die Knöpfe, darunter die Marktrechte.

| Element | Text | Taste |
|---|---|---|
| Zoomen | „Näher“, „Weiter weg“ | T, G |
| Drehen | „Links drehen“, „Rechts drehen“ | Q, E |
| Springen | „Burg“ | C |
| Gruppe 1 | „1“, `aria-label` „Gruppe 1, Ritter zu Fuß“ | 1 |
| Gruppe 2 | „2“, `aria-label` „Gruppe 2, Bogenschützen“ | 2 |
| Gruppe 3 | „3“, gesperrt. Grund: „Gruppe 3 ist noch nicht gemerkt.“ | 3 |

**Marktrechte:** Überschrift „Marktrechte“. Drei Zeilen, immer mit Wappen oder dem Wort „frei“:

| Marktort **[Annahme]** | Stand |
|---|---|
| „Brückenmarkt“ | „Binsenfurt“ |
| „Westmarkt“ | „Sturmhut“ |
| „Furtmarkt“ | „frei“ |

Darunter: „Wer alle drei Marktrechte zehn Minuten lang hält, gewinnt. Oder du eroberst die gegnerische Marktburg.“ Damit ist auch der zweite Siegweg genannt.
Hält jemand alle drei: „Sturmhut hält alle drei. Noch 7:40.“

**Abweichung mit Task_17, vom Agenten entschieden (Auftrag vom 2026-12-25):** Es heißt „insgesamt zehn Minuten“ statt „zehn Minuten lang“, denn nach einem Verlust ruht die Frist und beginnt nicht neu. Tafeln und Sätze: 22.2.

**Handy:** Auflage höchstens 400 px breit, von unter der Vorratsleiste bis 10 px über den Rand. Bild links, Knöpfe in zwei Spalten rechts, Marktrechte als drei Wappen in einer Zeile, jedes mit Name und Herr oder „frei“. Im kleinen Bild stehen an den Märkten die Ziffern I, II und III, dieselben in der Zeile; römisch, damit sie nicht wie Gruppen aussehen. Die Drehknöpfe heißen kurz „Links“ und „Rechts“ (`aria-label` „Links drehen“, „Rechts drehen“). Bei 300 px stehen „Burg“ und die Gruppen in einer Reihe. Der Siegsatz darf auf dem Handy entfallen, wenn der Platz bei 300 px nicht reicht; er steht dann in der Erklärung der Marktrechte (Name antippen).

## 3. Forschung (DeskResearch, PhoneResearch)

Augenblick P. Fenster über der Welt, die Partie läuft weiter **[Annahme]**. Vorgabe aus Task 18: drei Wege, je fünf Stufen, auf Stufe 3 und 5 schließen sich zwei Möglichkeiten aus, jede Stufe ändert eine Spielweise und nicht nur einen Prozentwert. Zuständig ist die Schreibstube, sie forscht an einer Sache zugleich **[Annahme]**.

### 3.1 Stufen [Annahme]

Entschieden ist der Aufbau: drei Zweige mit je fünf Stufen, Wahl auf Stufe 3 und 5. Namen, Wirkungen, Kosten und Dauern sind nur mit dem Gesamtentwurf abgenommen, nicht einzeln besprochen. Kosten und Dauern sind Startwerte, seit Task_18 niedriger (vom Agenten entschieden (Auftrag vom 2026-12-25)). `DeskResearch` und `PhoneResearch` zeigen noch die abgenommenen alten Zahlen (60, 120, 200, 300, 420 Münzen); es gelten die Zahlen hier und auf den Tafeln aus Abschnitt 23. Die Zeile „So geht es“ je Stufe steht in `ResearchMarks`.

| Stufe | Kosten | Dauer | Handel | Festungsbau | Kriegskunst |
|---|---|---|---|---|---|
| 1 | 40 Münzen | 1:00 | **Marktordnung.** „Merke Preise vor. Der Markt kauft oder verkauft, sobald sie erreicht sind.“ | **Bauhütte.** „Arbeiter bessern beschädigte Mauern und Tore von selbst aus.“ | **Schmiedekunst.** „Du kannst die Schmiede bauen. Sie macht aus Eisen Werkzeug und Waffen.“ |
| 2 | 70 Münzen | 1:30 | **Stapelplatz.** „Waren lagern an der Anlegestelle und fahren mit dem nächsten Floß.“ | **Fallgatter.** „Du kannst ein Tor sofort schließen, auch wenn Feinde darin stehen.“ | **Marschordnung.** „Mehrere Trupps gehen gleich schnell und kommen gemeinsam an.“ |
| 3, entweder | 110 Münzen | 2:00 | **Zollrecht.** „Fremde Flöße und Karren zahlen dir Münzen, wenn sie an deiner Anlegestelle vorbeikommen.“ | **Wassergraben.** „Du kannst Gräben ziehen. Leitern und Rammen kommen nicht hinüber.“ | **Lanzenangriff.** „Ritter zu Pferd durchbrechen im Keil eine Linie.“ |
| 3, oder | 110 Münzen | 2:00 | **Geleitrecht.** „Deine Flöße und Karren fahren auch während einer Fehde unbehelligt.“ | **Zwinger.** „Vor der Mauer darf eine zweite, niedrige stehen. Schützen schießen über sie hinweg.“ | **Spießwall.** „Spießknechte setzen die Spieße ein und halten Reiter auf.“ |
| 4 | 150 Münzen | 2:30 | **Wechselstube.** „Fehlt dir beim Bauen eine Ware, kannst du sie mit Münzen bezahlen.“ | **Hurden.** „Hölzerne Vorbauten auf der Mauer. Schützen treffen Feinde direkt am Mauerfuß.“ | **Feldlager.** „Trupps sammeln sich im Lager und müssen nicht zur Burg zurück.“ |
| 5, entweder | 200 Münzen | 3:00 | **Soldverträge.** „Du wirbst Trupps für Münzen an statt aus deinem Volk.“ | **Bergfried.** „Eine Besatzung im Bergfried hält die Marktburg, auch wenn das Tor gefallen ist.“ | **Rüstmeister.** „Pioniere bauen Belagerungsgerät auch mitten im Gefecht.“ |
| 5, oder | 200 Münzen | 3:00 | **Markttag.** „Du kannst an deinem Markt selbst einen Markttag ausrufen.“ (Händler und Gäste nennt der Text erst mit Task_19) | **Vorwerk.** „Du kannst einen befestigten Turm fern der Burg bauen und besetzen.“ | **Einschließung.** „Umstellst du eine Burg, kommen keine Waren mehr hinein.“ |

Ein ganzer Weg kostet 570 Münzen und 10 Minuten. In einer Partie von 30 bis 45 Minuten schafft man also etwa zwei Wege, nicht alle.

### 3.2 Stand in P

- Erforscht: Marktordnung, Stapelplatz, Bauhütte (auf den abgenommenen Tafeln zusammen 240 Münzen und 4:00 Minuten, mit den neuen Zahlen 150 Münzen und 3:30; vor 16:20 schon bezahlt).
- Als Nächstes möglich: Handel 3 (Zollrecht oder Geleitrecht), Festungsbau 2 (Fallgatter), Kriegskunst 1 (Schmiedekunst). Deshalb ist die Schmiede in der Bauleiste „Noch nicht erforscht“.
- Alles andere ist gesperrt. Es läuft gerade keine Forschung.
- Angesehen wird **Zollrecht**.

### 3.3 Texte

| Ort | Text |
|---|---|
| Titel, Zeile darunter | „Forschung“, „Die Schreibstube ist frei.“ |
| Wege | „Handel“, „Festungsbau“, „Kriegskunst“, dazu „2 von 5“, „1 von 5“, „0 von 5“ |
| Zwischen den Alternativen | „oder“ |
| Zustände | „Erforscht“ (mit Haken), „Möglich“, „Gesperrt“ (mit Schloss), „Ausgeschlossen“ (durchgestrichener Name), „Läuft, noch 1:40“ |
| Vorschau: Kopf | „Zollrecht“, „Handel, Stufe 3“ |
| Vorschau: Wirkung | „Fremde Flöße und Karren zahlen dir Münzen, wenn sie an deiner Anlegestelle vorbeikommen.“ |
| Vorschau: Preis | „110 Münzen“, „2:00 Minuten“, „Danach bleiben dir 402 Münzen.“ (`DeskResearch` noch mit 200, 3:00 und 312) |
| Vorschau: Wahl, mit Warnzeichen | „Damit verzichtest du in dieser Partie auf das Geleitrecht.“ |
| Hauptknopf | „Zollrecht erforschen“ |
| Kreuz | `aria-label` „Forschung schließen“, Taste N oder Esc |
| Gründe für gesperrt | „Erforsche zuerst Stufe 3.“ / „Ausgeschlossen, du hast das Zollrecht gewählt.“ / „Es fehlen 88 Münzen.“ / „Die Schreibstube arbeitet noch an der Bauhütte.“ / „Du brauchst eine Schreibstube.“ |

**Aufbau Desktop:** Fenster in der Mitte, drei Reihen (Wege) mit je fünf Spalten, Stufe 3 und 5 als zwei Felder übereinander mit „oder“. Vorschau rechts, etwa 340 px. Kopfzeile des Spiels bleibt sichtbar.
**Aufbau Handy:** ganze Fläche. Links drei Reiter für die Wege, in der Mitte die fünf Stufen des gewählten Weges waagerecht, rechts oder unten die Vorschau mit festem Hauptknopf. Im Kopf „Pause“ (48 px) vor dem Kreuz. Die Warnung zum Verzicht steht vor der Wirkung und ist auch bei 300 px ganz zu sehen, ebenso „Danach bleiben dir 312 Münzen.“ Längere Wirkungen scrollen innen, der Hauptknopf nie.
**Nicht zeigen:** Fortschrittsprozente, Wege-Bilder mit Fabelwesen, Verbindungslinien, die sich kreuzen.

## 4. Partieende (DeskEnd, PhoneEnd, DeskDefeat, PhoneDefeat)

In Partien mit Forschung steht „Erforschte Stufen“ an der Stelle von „Gebäude am Ende“ (`DeskEndResearch`, Abschnitt 23, vom Agenten entschieden (Auftrag vom 2026-12-25)).

Festes Fenster mit Abdunklung (`veil`). Task 17: beide Siegwege und die Niederlage enden richtig. Knapp und ehrlich heißt: ein Satz zum Grund, fünf Zahlen für beide Häuser, drei Zeitpunkte, ein Satz zu dem, was schlecht lief. Keine Sterne, Ränge, Punkte, Erfahrungswerte, kein Lob ohne Grund, keine Aufforderung zum Teilen.

| Feld | Sieg (S) | Niederlage (N) |
|---|---|---|
| Titel, mit Wappen des Siegers | „Binsenfurt hat gesiegt.“ | „Deine Marktburg ist gefallen.“ |
| Grund | „Du hast alle drei Marktrechte zehn Minuten lang gehalten.“ | „Sturmhut hat das Westtor gebrochen und die Burg genommen.“ |
| Zeit | „Frühling, 38:10“ | „Herbst, 31:40“ |
| Spalten | „Binsenfurt“, „Sturmhut“ | ebenso |
| „Marktrechte am Ende“ | 3, 0 | 1, 2 |
| „Bewohner am Ende“ | 71, 44 | 38, 66 |
| „Gefallene“ | 29, 47 | 52, 33 |
| „Eingenommene Münzen“ | 1 860, 1 120 | 1 010, 1 690 |
| „Erforschte Stufen“ | 9, 5 | 6, 7 |
| Überschrift „Verlauf“ | „17:50 Die Fehde beginnt.“ / „23:40 Im zweiten Winter geht dir das Brot aus.“ / „28:10 Du hältst alle drei Marktrechte.“ | „17:50 Die Fehde beginnt.“ / „26:20 Sturmhut hält das zweite Marktrecht.“ / „29:30 Das Westtor bricht.“ |
| Überschrift „Was schlecht lief“ | „Ohne Brot sank die Stimmung auf 41 %, und neun Bewohner zogen fort.“ | „Am Westtor stand kein Trupp, als der Angriff begann.“ |
| Knöpfe | „Noch eine Partie“ (Hauptknopf), „Zur Startseite“ | ebenso |

- Alle Zahlen hier sind Beispielwerte **[Annahme]**. Geprüft ist nur, dass Zeiten zur Jahreszeit und Münzen zu den Forschungskosten passen (S: 1 240 und 740 Münzen, N: 620 und 1 280 Münzen für Forschung). Das gilt für die ersten Kosten; mit denen aus 3.1 (Task_18) wären es bei S 700 und 410, bei N 370 und 680 Münzen.
- „Was schlecht lief“ kommt aus gezählten Ereignissen (leeres Lager, unbesetztes Tor, verlorene Trupps), nicht aus freier Bewertung. Gibt es nichts, entfällt der Abschnitt **[Annahme]**.
- „Noch eine Partie“ nimmt dieselben Einstellungen und eine neue Karte **[Annahme]**.
- Anderer Siegweg (nicht gezeigt): „Du hast die Marktburg von Sturmhut erobert.“
- In der Eroberung heißt der Hauptknopf bei Sieg „Bonus wählen“, bei Niederlage „Zur Eroberungskarte“ **[Annahme]**.
- Niederlage im gleichen ruhigen Ton und Aufbau, kein rotes Fenster. Der Unterschied steht im Titel und Wappen.
- **Handy:** Titel und Grund oben, links die Zahlen, rechts Verlauf und „Was schlecht lief“, Knöpfe fest unten rechts. Bei 300 px scrollt der Inhalt innen, Verlauf und Pfeil am unteren Rand zeigen das.
- **Bild:** Sieg durch Marktrechte zeigt den Markt mit dem Banner von Binsenfurt, Wachen und Händlern, keine eroberte Burg. Der andere Siegweg braucht später ein eigenes Bild.

**Task_17, vom Agenten entschieden (Auftrag vom 2026-12-25):** Tafeln für beide Siegwege und die Niederlage durch Marktrechte in 22.3, das Bild der Eroberung ist gezeichnet. Im Spiel fährt die Kamera, statt ein Standbild zu zeigen. Statt „Erforschte Stufen“ zeigt die Tabelle Soldaten und Gebäude.

## 5. Startseite (DeskStart, PhoneStart)

Weltbild über die ganze Fläche, daneben oder davor eine Pergamenttafel. Der Schriftzug steht nur auf dem Pergament.

| Rang | Element | Text | Zeile darunter |
|---|---|---|---|
| 1 | Schriftzug `wordmark.svg` | – | „Baue eine Burg am Fluss, versorge dein Volk und halte die Märkte.“ |
| 2 | Hauptknopf | „Schnellstart“ | „Gegen Sturmhut, leicht, kleine Karte“ **[Annahme]** |
| 3 | Knopf, nur mit Spielstand | „Partie fortsetzen“ | „Binsenfurt, Sommer, 16:20“ |
| 4 | Knopf | „Online spielen“ | „Bis zu vier Spieler, mit Link oder offener Liste“ |
| 5 | Knopf | „Eroberung“ | „3 von 15 Gebieten“, beim ersten Mal „Neues Flussland beginnen“ |
| 6 | kleine Knöpfe | „Einführung“, „Einstellungen“, „Spielstand laden“ | – |
| 7 | Fußzeile | „Kostenlos. Ohne Konto, ohne Käufe, ohne Werbung.“ und „Datenschutz“ | – |

- Gibt es einen Spielstand, bleibt „Schnellstart“ der Hauptknopf und überschreibt ihn nicht **[Annahme]**.
- Nicht zeigen: Spielerzahlen, Bewertungen, Neuigkeiten, Abzeichen, Bezug zu anderen Spielen.
- **Handy:** Tafel links etwa 380 px, Knöpfe in zwei Spalten, Fußzeile einzeilig. Bei 300 px müssen Rang 2 bis 5 ohne Scrollen sichtbar sein.

**Task_17, vom Agenten entschieden (Auftrag vom 2026-12-25):** „Partie fortsetzen“, „Spielstand laden“ und die Wahl der Karte zeigt 22.4.

## 6. Online

### 6.1 Eigene Lobby (DeskLobby, PhoneLobby)

Vier Plätze, Augenblick O. Du bist Gastgeber.

| Platz | Name | Haus | Stand | Knopf für den Gastgeber |
|---|---|---|---|---|
| 1 | „Fährmann vom Ried“, dazu „du, Gastgeber“ | Binsenfurt | „Bereit“ | „Haus wechseln“, „Anderer Name“ |
| 2 | „Müllerin vom Eichberg“ | Garbenau | „Noch nicht bereit“ | – |
| 3 | „Computer, mittel“ | Sturmhut | „Bereit“ | „Stufe ändern“, „Entfernen“ |
| 4 | „Freier Platz“ | – | „Warte auf Mitspieler“ | „Computer hinzufügen“ |

| Bereich | Texte |
|---|---|
| Kopf | „Deine Lobby“, „3 von 4 Plätzen besetzt“ |
| Einladung | „Einladungslink“, Beispiel „…/auenzwist/#ried-4k7m“, Knopf „Link kopieren“, danach „Kopiert“. Darunter: „Wer den Link öffnet, sitzt sofort in dieser Lobby.“ |
| Sichtbarkeit | Schalter „In der öffentlichen Liste zeigen“, aus |
| Karte | „Karte“, Wahl „Klein“ / „Groß“ (Groß gewählt), Vorschaubild, „Startwert 48213“, Knopf „Andere Karte“ |
| Spielart | „Jeder gegen jeden“ (gewählt) / „Zwei Teams“ |
| Bereitschaft | Schalter „Ich bin bereit“, an |
| Hauptknopf, gesperrt | „Partie starten“, Grund darunter: „Müllerin vom Eichberg ist noch nicht bereit.“ |
| Verlassen | „Lobby verlassen“. Verlässt der Gastgeber sie, übernimmt der nächste Spieler |

**Startbereit (DeskLobbyReady, PhoneLobbyReady):** Die Müllerin ist „Bereit“, statt des Grundes steht „Alle sind bereit.“, „Partie starten“ ist frei.

**Als Gast (DeskLobbyGuest, PhoneLobbyGuest):** Du bist der Lobby der Müllerin aus 6.2 beigetreten, darum 3 statt 2 von 4 Plätzen. Kopf „Lobby der Müllerin vom Eichberg“. Karte, Startwert und Spielart nur zum Lesen, kein Schalter für die Liste, Knöpfe nur am eigenen Platz. Hauptknopf „Ich bin bereit“, davor „Der Gastgeber startet die Partie.“ Einladungslink „…/auenzwist/#eich-7t2n“, kopieren darf auch der Gast **[Annahme]**.

- Jedes Haus nur einmal je Lobby **[Annahme]**. Grund beim Wechseln: „Garbenau ist schon vergeben.“
- Der freie Platz blockiert den Start nicht, er bleibt leer **[Annahme]**.
- Den Domainnamen gibt es noch nicht, darum die Auslassungspunkte.
- Nicht zeigen: Chat, Namensfeld, Freundesliste, Rang, Verbindungsqualität.
- **Handy:** Plätze links als vier Zeilen, rechts Einladung, Karte und Spielart scrollbar, Hauptknopf fest unten rechts.

### 6.2 Öffentliche Liste (DeskLobbies, PhoneLobbies)

Kopf: „Offene Lobbys“, Knöpfe „Lobby erstellen“ (Hauptknopf) und „Neu laden“, Schalter „Nur mit freien Plätzen“ (aus).

| Gastgeber | Karte | Spielart | Plätze | Knopf |
|---|---|---|---|---|
| „Müllerin vom Eichberg“ | „Groß“ | „Jeder gegen jeden“ | „2 von 4“ | „Beitreten“ |
| „Zimmermann von der Furt“ | „Klein“ | „Jeder gegen jeden“ | „1 von 2“ | „Beitreten“ |
| „Schäferin vom Westufer“ | „Groß“ | „Zwei Teams“ | „3 von 4“ | „Beitreten“ |
| „Köhler vom Tannwald“ | „Groß“ | „Zwei Teams“ | „4 von 4“ | gesperrt: „Voll“ |
| „Flößerin von der Brücke“ | „Klein“ | „Jeder gegen jeden“ | „1 von 2“ | gesperrt: „Andere Spielversion“ |

Diese Liste ist ein anderer Moment als 6.1; dass die Müllerin hier selbst Gastgeberin ist, ist kein Widerspruch. Gesperrte Zeilen stehen unten. Handy: eine Zeile je Lobby, mindestens 52 px hoch, Liste scrollt innen, Kopf bleibt stehen. Bei 300 px zeigen Verlauf und Pfeil, dass es weitergeht.

### 6.3 Online-Dienst nicht erreichbar

Erscheint in DeskLobbies und PhoneLobbies an Stelle der Liste und als Karte in `States`. „Lobby erstellen“ und „Beitreten“ sind dann gesperrt.

- Titel: „Online-Spiel gerade nicht erreichbar.“
- Text: „Versuch es später noch einmal. Allein gegen den Computer kannst du sofort spielen.“
- Knöpfe: „Gegen den Computer spielen“ (Hauptknopf), „Zur Startseite“.
- Kein Grund, kein Tageslimit, kein Kontingent (Vorgabe des Nutzers, 2026-12-23: das Spiel ist immer kostenlos).

DeskLobbies und PhoneLobbies zeigen als Hauptfall die Liste.

## 7. Eroberungskarte (DeskConquest, PhoneConquest)

Task 25: zufällig erzeugtes Flussland mit etwa 15 Gebieten, eigene Regeln, Bonuswahl nach jedem Sieg, Häuser reagieren, nur im Einzelspieler. Die Karte hier ist **ein** Beispiel eines erzeugten Reichs. Alle Namen, Regeln, Besitzer und Lagen sind **[Annahme]**, außer dass es Moor, Brückenstadt und Klosterland gibt.

### 7.1 Gebiete

Lage auf einer Fläche von 1000 x 620, Punkt = Ort des Namens. Grenzen frei und unregelmäßig zeichnen, aber genau diese Nachbarschaften erhalten. Vier Gebiete dürfen sich nie in einem Punkt treffen, sonst sind schräge Nachbarn unklar.

| Nr. | Gebiet | Art | Lage | Herr | Regel (Text zum Übernehmen) | Nachbarn |
|---|---|---|---|---|---|---|
| A1 | Falkenhöh | Hochland | 120, 110 | Quendelstein | Steile Hänge, nur zwei Auffahrten. Wer oben steht, trifft weiter. Flöße gibt es nicht. | Eichgrund, Binsenried |
| A2 | Eichgrund | Wald | 315, 85 | Quendelstein | Kaum freies Bauland. Du musst erst roden, bevor du bauen kannst. | Falkenhöh, Grauwand, Weidengrund |
| A3 | Grauwand | Steinbruch | 520, 115 | Quendelstein | Stein gibt es reichlich, Holz nur vom Markt. | Eichgrund, Quellberg, Zollbruck |
| A4 | Quellberg | Quelle | 715, 90 | ohne Herrn | Der Fluss ist schmal. Ein Wehr hier bestimmt den Wasserstand für beide Burgen. | Grauwand, Eisenrain, Abtsfeld |
| A5 | Eisenrain | Erzland | 890, 135 | Sturmhut | Eisen liegt nur in der Mitte, zwischen beiden Burgen. | Quellberg, Sturmegg |
| B1 | Binsenried | Aue (Heimat) | 105, 310 | Binsenfurt | Keine besondere Regel. Hier hat deine Eroberung begonnen. | Falkenhöh, Weidengrund, Schilfmoor |
| B2 | Weidengrund | Weideland | 300, 280 | Binsenfurt | Felder wachsen hier nicht. Fisch, Käse und der Markt ernähren dein Volk. | Eichgrund, Binsenried, Zollbruck, Kornbreite |
| B3 | Zollbruck | Brückenstadt | 505, 320 | ohne Herrn | Nur eine Brücke führt über den Fluss. Wer sie hält, nimmt Zoll von jedem Karren. | Grauwand, Weidengrund, Abtsfeld, Auwerder |
| B4 | Abtsfeld | Klosterland | 700, 295 | ohne Herrn | Am Kloster wird nicht gekämpft. Wer ihm Brot liefert, hebt die Stimmung im eigenen Volk. | Quellberg, Zollbruck, Sturmegg, Krämerfurt |
| B5 | Sturmegg | Stammburg | 895, 335 | Sturmhut | Sturmhut verteidigt seine Stammburg. Marktrechte zählen hier nicht, du musst die Marktburg nehmen. | Eisenrain, Abtsfeld, Dornwall |
| C1 | Schilfmoor | Moor | 125, 510 | Binsenfurt | Reiter kommen nur auf Wegen voran. Mauern brauchen Pfähle und kosten auch Holz. | Binsenried, Kornbreite |
| C2 | Kornbreite | Kornland | 320, 500 | Garbenau | Das Korn reift nur im Herbst. Ohne Vorrat wird der Winter hart. | Weidengrund, Schilfmoor, Auwerder |
| C3 | Auwerder | Flussinsel | 505, 535 | Garbenau | Jedes Frühjahr steigt das Wasser. Tief gelegene Häuser stehen dann still. | Zollbruck, Kornbreite, Krämerfurt |
| C4 | Krämerfurt | Marktflecken | 705, 505 | Garbenau | Alle drei Marktrechte liegen dicht beieinander an einer Furt. | Abtsfeld, Auwerder, Dornwall |
| C5 | Dornwall | Grenzfeste | 885, 525 | Sturmhut | Beide Häuser beginnen mit fertigen Mauern, aber fast ohne Vorrat. | Sturmegg, Krämerfurt |

**Flüsse:** Der Hauptfluss „Aue“ entspringt in Quellberg, läuft zwischen Grauwand und Abtsfeld nach Zollbruck, weiter durch Weidengrund und Binsenried und verlässt im Schilfmoor den Westrand. Ein Zulauf kommt aus Dornwall, bildet in Krämerfurt die Furt, umfließt Auwerder als Insel und mündet in Zollbruck.

### 7.2 Stand E

- Zwei Partien gewonnen (erst Schilfmoor, dann Weidengrund), die dritte steht an.
- Dir gehören Binsenried, Weidengrund, Schilfmoor.
- Angreifbar, weil Nachbar: Falkenhöh, Eichgrund, Zollbruck, Kornbreite. **Gewählt: Zollbruck.**
- Ziel **[Annahme]**: acht Gebiete halten. Vom Heimatgebiet aus sind das sieben Siege, passend zu den 6 bis 8 Partien aus Task 25.
- Boni bisher: Vorratskeller, Flusslotsen.

### 7.3 Texte

| Ort | Text |
|---|---|
| Kopf | „Eroberung“, „3 von 15 Gebieten“, „Ziel: 8 Gebiete“ |
| Boni | „Deine Boni“: „Vorratskeller“, „Flusslotsen“ |
| Nachricht der Häuser | „Sturmhut hat nach deinem Sieg Dornwall befestigt.“ |
| Gewähltes Gebiet | „Zollbruck“, „Brückenstadt, ohne Herrn“ |
| Regel | „Nur eine Brücke führt über den Fluss. Wer sie hält, nimmt Zoll von jedem Karren.“ |
| Gegner | „Sturmhut beansprucht die Stadt ebenfalls.“, „Computer, mittel“ |
| Lohn | „Bei Sieg: das Gebiet und einer von drei Boni.“ |
| Niederlage **[Annahme]** | „Bei Niederlage: Zollbruck fällt an Sturmhut. Du kannst es später erneut angreifen.“ |
| Hauptknopf | „Um Zollbruck kämpfen“ |
| Nebenknöpfe | „Neu beginnen“ (mit Rückfrage), „Zur Startseite“ |
| Gesperrtes Gebiet | „Kein Nachbar deiner Gebiete.“ |
| Eigenes Gebiet | „Gehört dir.“ |
| Legende | vier Wappen mit Hausnamen, „ohne Herrn“, „angreifbar“ |

- Besitz nie nur mit Farbe: jedes Gebiet trägt das Wappen seines Herrn, freie Gebiete tragen keins. Angreifbar heißt zusätzlich gestrichelte Grenze, gewählt die blaue Doppellinie.
- Anmutung: gezeichnete Flusskarte auf Pergament. Keine Seeungeheuer, keine Fantasiegebirge.
- Tastatur: Die Karte ist ein einzelner Tab-Halt, Pfeiltasten gehen zum Nachbargebiet in dieser Richtung, Eingabe wählt, Tab führt zum Hauptknopf **[Annahme]**.
- **Desktop:** Karte links groß, rechts die Tafel des Gebiets. **Handy:** Karte füllt die Höhe, Tafel rechts etwa 270 px, Antippziele 44 x 44 px um Namen und Wappen; Legende hinter „Legende“.

### 7.4 Drei Boni zur Wahl (DeskBoon, PhoneBoon)

Moment unmittelbar vor 7.2: Weidengrund ist gewonnen, der zweite Bonus wird gewählt. Kopf: „Weidengrund gehört dir.“, darunter „Wähle einen Bonus für die weiteren Partien.“ Drei gleich große Felder, Reihenfolge ohne Wertung:

| Bonus **[Annahme]** | Text | Öffnet |
|---|---|---|
| „Flusslotsen“ (gewählt) | „Du beginnst jede Partie mit einer Anlegestelle und einem Floß.“ | früher Handel |
| „Wandernde Bauhütte“ | „Einmal je Partie kannst du ein Gebäude versetzen, statt es abzureißen.“ | Umbau |
| „Alte Waffenbrüder“ | „Du beginnst mit einem Trupp Spießknechte. Dafür hast du zwölf Bewohner weniger.“ | früher Kampf |

Hauptknopf: „Flusslotsen wählen“. Zeile darunter: „Gilt in dieser Eroberung, nicht in Online-Partien. Die anderen beiden können später wiederkommen.“ Kein Überspringen, keine Seltenheitsstufen, keine Kartenrücken, kein Zufallseffekt beim Aufdecken. Schon gewählt vor diesem Moment: „Vorratskeller“ („Du beginnst mit genug Brot für den ersten Winter.“).

**Handy:** drei Felder nebeneinander mit kleinem Bild, Hauptknopf fest unten rechts, daneben „Gilt in dieser Eroberung, nicht in Online-Partien. Schon gewählt: Vorratskeller.“ Der Satz zum Wiederkommen entfällt aus Platzgründen. Spießknechte tragen keine Schilde, das Hauszeichen steht auf dem Banner.

## 8. Zustände (States)

Eine Übersicht mit sechs Karten, jede in der Form, in der sie im Spiel erscheint. Überschriften der Übersicht: „Laden“, „Leere Liste“, „Verbindung verloren“, „Link ungültig“, „Kein Online-Spiel“, „Browser zu alt“.

| Zustand | Titel | Text | Knöpfe |
|---|---|---|---|
| Laden | „Das Flussland wird geladen.“ | „12 von 24 MB. Danach startet das Spiel ohne neues Laden.“ mit Flusslauf als Balken | „Abbrechen“ |
| Leere Lobbyliste | „Gerade ist keine Lobby offen.“ | „Erstelle eine und schick deinen Freunden den Link.“ | „Lobby erstellen“, „Neu laden“ |
| Verbindung verloren (Partie) | „Verbindung unterbrochen.“ | „Wir verbinden dich neu. Nach 90 Sekunden führt der Computer dein Haus weiter, bis du zurück bist.“ dazu „noch 72 Sekunden“ | „Partie verlassen“ |
| Einladungslink ungültig | „Diese Lobby gibt es nicht mehr.“ | „Vielleicht hat die Partie begonnen oder alle sind gegangen. Bitte um einen neuen Link.“ | „Offene Lobbys ansehen“, „Zur Startseite“ |
| Online-Dienst nicht erreichbar | siehe 6.3 | siehe 6.3 | siehe 6.3 |
| Browser ohne nötige Grafik | „Dein Browser kann das Flussland nicht zeichnen.“ | „Auenzwist braucht WebGL 2. Aktualisiere den Browser oder schalte die Grafikbeschleunigung in seinen Einstellungen ein.“ | „Erneut prüfen“ |

- 24 MB liegt unter der Vorgabe von 25 MB, „ohne neues Laden“ setzt einen Zwischenspeicher voraus **[Annahme]**. 90 Sekunden ist die Annahme aus Task 24.
- Weitere Texte ohne eigene Karte: volle Lobby „Diese Lobby ist voll.“, andere Version „Diese Lobby spielt mit einer anderen Version. Lade die Seite neu.“, Spielstand „Dieser Spielstand stammt aus einer unbekannten Version und lässt sich nicht öffnen.“

## 9. Darstellung in der Welt (WorldMarks)

Übersicht, Beschriftungen in `label`, Beispiele auf Weltbild oder Bodenfläche. Zeichen müssen bei 32 px und in Graustufen unterscheidbar sein.

| Gruppe | Zeigen | Beschriftung |
|---|---|---|
| Auswahl | Bodenlinie wie `CONTROLS.md` 3.0, für Trupp und Gebäude | „Gewählt“, „Zeiger darüber“ |
| Bauplatz | Fläche plus Zeichen (Haken oder Kreuz), nie nur Farbe | „Bauplatz frei“, „Hier geht es nicht“ mit „Die Mühle braucht fließendes Wasser.“ (Vorschau auf trockenem Land). Frei trägt den grünen Schild mit Haken wie auf den Bautafeln |
| Schaden | vier Stufen am selben Mauerstück | „Unversehrt“, „Beschädigt“, „Brüchig“, „Eingestürzt“ (Zahl der Stufen **[Annahme]**) |
| Brand | Rauch und Flammen am Dach, dazu ein Zeichen für fern. Gelöscht: verkohltes Dach, dünner Rauch, Eimerzeichen | „Brennt“, „Gelöscht“ |
| Verwundung | ohne Blut: Haltung, Verband, gesenkter Schild; am Trupp zählt die Mannzahl | „Verwundet“, „8 von 12 Mann“ |
| Truppenzeichen | sechs, an Fahne und Knopf gleich | „Pionier“, „Spießknecht“, „Schildknecht“, „Bogenschütze“, „Ritter zu Fuß“, „Ritter zu Pferd“ |

## 10. Neue Gestaltungswerte (Tokens)

Zeigt die Werte aus `project/assets/ds/tokens-new.css`, jeder mit Name, Muster, Wert und gemessenem Kontrast.

| Gruppe | Tokens |
|---|---|
| „Gefahrknopf“ | `--madder-700` (Hover), `--madder-800` (gedrückt), `--madder-900` (Rand) |
| „Fokusring“ | `--focus-color`, `--focus-gap-color`, `--focus-width`, `--focus-offset`, `--focus-offset-inset` |
| „Abdunklung“ | `--dialog-dim` |
| „Kompakte Schrift“ | `--compact-title`, `--compact-name`, `--compact-body`, `--compact-label`, `--compact-min` |
| „Übergänge“ | `--duration-state`, `--duration-panel`, `--ease-panel` |
| „Icongrößen“ | `--icon-sm`, `--icon-md`, `--icon-tool`, `--icon-lg` |

## 11. Hinweise für die Bereiche

**Bauen:** `const L=require('./lib.cjs')` in `part-<bereich>.cjs`, dazu `part-<bereich>.src.css`. Aufruf: `BEREICH=<bereich> bash panels/run.sh DeskX PhoneX`, weitere Desktopgrößen als `1280x720` anhängen.

| Baustein | Zweck |
|---|---|
| `deskPage(titel, inhalt, klasse)` | Desktoptafel 1440 x 900. Für Tafeln außerhalb der Partie `klasse` leer lassen (`''`) |
| `stage({img, alt, pos, marks, veil})` | Weltbild über die ganze Fläche, `veil: true` dunkelt ab. Fenster darüber brauchen `z-index` ab 9 |
| `deskHead({paused, online, season, time})` | Kopfzeile. `online` lässt Pause weg |
| `deskNews({letter, msg})`, `deskMsg(text, ton)` | Lasche oder Brief, höchstens eine Meldung |
| `deskRest({map, research})` | Knöpfe in Ruhe, `true` zeigt den Knopf als offen |
| `deskBtn({icon, word, key, kind, attrs, cls})`, `kbd(taste)` | Knopf mit Tastenzeichen |
| `buildBar({shut})` | Bauleiste aus dem Design-System |
| `page(titel, 800, 360, inhalt)`, `TOP`, `REST`, `TAB`, `MAP`, `tool`, `close` | Handy, unverändert |

Eigene Teile, die Welt verdecken, mit `data-ui` kennzeichnen, sonst zählt `shot.cjs` sie als freie Welt.

## 12. Entschieden und weiter offen

### 12.1 Vom Nutzer ausdrücklich entschieden (2026-12-23)

Diese Punkte standen im Abnahmetext, auf den der Nutzer mit „Ja“ geantwortet hat.

1. Die Eroberung gewinnt, wer 8 von 15 Gebieten hält (7.2).
2. Ein verlorenes Gebiet fällt an den Gegner und kann später erneut angegriffen werden (7.3).
3. Forschung: drei Zweige mit je fünf Stufen, auf Stufe 3 und 5 eine von zwei Möglichkeiten. Die Partie läuft dabei weiter (3).
4. Online gibt es jedes Haus nur einmal (6.1) und kein Speichern (`CONTROLS.md` 4.6).
5. Auf dem Handy dürfen offene Karte und offener Fehdebrief kurz mehr Welt verdecken als geplant. Die Karte lässt etwa ein Drittel frei (`CONTROLS.md` 3.0).

### 12.2 Mit dem Gesamtentwurf abgenommen, nicht einzeln besprochen

Alles Übrige in diesem Dokument und in `CONTROLS.md`, sofern es nicht unter 12.3 steht. Zahlen sind Startwerte. Dazu gehören:

- Namen, Wirkungen, Kosten und Dauern der Forschung (3.1)
- Gebiete, ihre Regeln und die Boni (7.1, 7.4)
- „Forschung“ liegt auf dem Handy im Menü und an der Schreibstube, ein eigener Knopf würde Welt kosten.
- M öffnet das Menü auch über der Forschung (`CONTROLS.md` 2.2).

### 12.3 Weiter offen

- **Rechtliches:** ob die Startseite ein Impressum braucht, und die Prüfung der Namen. Beides ist nicht geprüft.
- **Nicht gezeichnet:** Rückfrage „Neu beginnen“, Abschluss der gewonnenen Eroberung, Hochformat außerhalb einer Partie. „Partie verlassen“, Burgeroberung, „Einführung“ und „Spielstand laden“ sind mit Task_17 für den Computer gezeichnet (Abschnitt 22). Weitere fehlende Ansichten nennt Schritt 1 des jeweiligen Tasks. Alle zuerst im Artefakt ergänzen und vom Nutzer abnehmen lassen, dann umsetzen.
- **Nicht geprüft:** Die Tafeln haben keine Logik und liefen nicht auf einem echten Handy. Die Weltbilder sind Standbilder.
- **Spielregeln und weitere Ansichten:** `CONTROLS.md` Abschnitt 5.

## 13. Einstellungen und Gruppenwahl

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** Entstanden in Task_06, nur für den Computer. Verhalten: `CONTROLS.md` 2.7 und 3.4. Quelle: `panels/part-settings.cjs`.

| Tafel | Zeigt |
|---|---|
| `DeskSettings` | aus dem Menü, alles auf Standard |
| `DeskSettingsStart` | von der Startseite, drei Tasten geändert |
| `DeskSettingsKey` | Aufnahme läuft |
| `DeskSettingsTaken` | Taste schon belegt |
| `DeskSettingsOff` | „Tastenkürzel aus“, Zeilen gesperrt |
| `DeskGroups`, `DeskGroupsEmpty` | Gruppenwahl mit Inhalt und leer |
| `SettingsStates` | Übersicht aller Zustände von Zeile, Fußzeile und Gruppenplatz |

### 13.1 Aufbau

- Fenster höchstens 1120 px breit, drei Spalten. Bei 1280 x 720 passt alles ohne Scrollen; wird es höher, scrollen nur die Spalten, Kopf und Fußzeile bleiben stehen.
- Die ganze Zeile ist der Knopf, mindestens 44 px hoch, rechts die Taste. Rechts daneben sind 44 px für das Zurücksetzen frei, damit beim Ändern nichts springt.
- Hinweis und Ablehnung nutzen den Baustein Tooltip direkt unter der Zeile, bei den untersten Zeilen darüber.
- **Platz für Task_17:** Kommen Ton und Grafik dazu, stehen rechts neben „Einstellungen“ Reiter („Tasten“, „Ton“, „Grafik“) und darunter jeweils ein Bereich. Vorher gibt es keine Reiter. Gezeichnet in 22.8.

### 13.2 Texte

| Ort | Text |
|---|---|
| Kopf | „Einstellungen“, „Tastenbelegung“, „Wähle eine Aktion und drück dann die neue Taste.“ |
| Schalter | „Tastenkürzel aus“, „Hilft bei Vorlese- und Spracheingabe.“ |
| Spalte 1 | „Karte“: Nach oben, Nach links, Nach unten, Nach rechts, Links drehen, Rechts drehen, Näher, Weiter weg, Zur Burg, Übersichtskarte |
| Spalte 2 | „Bauen“: Bauen öffnen, Vorschau drehen, Vorrang, Abreißen. „Partie“: Pause, Langsamer, Schneller, Fehdebrief, Erklärung, Menü |
| Spalte 3 | „Trupp“: Formation wechseln, Halten, Rückzug, Auffüllen, Zusammenlegen, Entlassen, Mehrere. „Gruppen“ („Mit Umschalt merkst du sie.“): Gruppe 1, 2, 3 |
| Geändert | „Standard: H“; Zurücksetzen `aria-label` „Halten auf H zurücksetzen“ |
| Aufnahme | „Taste drücken“, „Drück die neue Taste für „Halten“. Esc bricht ab.“ |
| Schon belegt | „F ist schon mit „Formation wechseln“ belegt. Drück eine andere Taste.“ |
| Fest, nicht möglich | „Eingabe ist fest belegt. Drück eine andere Taste.“ / „F5 gehört dem Browser. Drück eine andere Taste.“ / „Diese Taste lässt sich nicht belegen. Drück eine andere Taste.“ |
| Standard nicht frei | „H gehört jetzt zu „Rückzug“. Ändere zuerst diese Taste.“ |
| Ohne Taste | „Keine“ |
| Fußzeile | „Alle Tasten stehen auf Standard.“ / „1 Taste geändert.“ / „3 Tasten geändert.“ / „Alle Tasten stehen wieder auf Standard.“ / „Die Tastenkürzel sind aus.“, darunter „Fest belegt: Pfeiltasten, Eingabe, Rücktaste, Esc und Tab.“ |
| Knöpfe | „Alle zurücksetzen“ (gesperrt, wenn nichts geändert ist oder die Tastenkürzel aus sind), danach „Zurücksetzen widerrufen“; „Fertig“ |
| Kürzel aus | statt der Anleitung „Schalte die Tastenkürzel ein, um Tasten zu ändern.“; „Mit Umschalt merkst du sie.“ entfällt |
| Gruppenwahl | „Merken als“, „Eine belegte Gruppe wird ersetzt.“, ganz leer „Mit der Ziffer rufst du sie später ab.“, „Noch frei“, „gerade gewählt“, Kreuz `aria-label` „Gruppenwahl schließen“ |

„Auffüllen“ (U), „Zusammenlegen“ (J) und „Entlassen“ (Entf) stehen seit Task_12 in der Tabelle `CONTROLS.md` 2.2.

## 14. Weg, Palisade und Mauer ziehen

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** Entstanden in Task_08, nur für den Computer. Verhalten: `CONTROLS.md` 3.2. Quelle: `panels/part-line.cjs`. Im Spiel gibt es zuerst nur den Weg; Palisade und Mauer folgen in Task_13 und erscheinen bis dahin nicht, auch nicht gesperrt.

| Tafel | Zeigt |
|---|---|
| `DeskWay` | 20 m, frei |
| `DeskWayBlocked` | 28 m, die letzten zwei Felder liegen in einem Haus |
| `DeskWayNext` | erstes Stück im Bau, das nächste schließt an |
| `DeskWaySelected` | fertiges Stück gewählt |
| `DeskWayDemolish` | Rückfrage vor dem Abreißen |
| `LineMarks` | Griffe, Strecke in der Welt und Band in allen Zuständen |

Zahlen sind Beispiele: 1 Holz je Feld von 4 m, höchstens 24 Felder auf einmal. Der Preis der Palisade war hier offen, 40 Holz auf `LineMarks` ist nur ein Platzhalter. Es gelten 20 Holz je 20 m (Abschnitt 18).

| Ort | Text |
|---|---|
| Kachel | „Weg“, „5 Holz je 20 m“ |
| Hinweis | „Linksklick oder Pfeiltasten setzen das Ende.“; nach dem Bauen „Der Weg ist im Bau. Zieh weiter oder drück „Fertig“.“ |
| Band | „Weg“, „20 m, 5 Holz“, „Ende wechseln“ (R), „Fertig“ (Esc), „Weg bauen“ (Eingabe) |
| Frei | „Freie Strecke, Träger und Trupps gehen hier schneller.“; zum Teil gebaut „12 m liegen schon und kosten nichts.“; Palisade und Mauer „Freie Strecke.“ |
| Haus auf einem Weg | erlaubt, das Band sagt vorher „Guter Platz, verbaut aber einen Weg.“ |
| Gesperrt, Gelände | „Der Weg kreuzt ein Gebäude.“ / „Hier liegt Fels im Weg.“ / „Hier liegt Erz im Weg.“ / „Über Wasser führt der Weg nur an Brücke und Furt.“ / „Der Boden ist zu steil.“ / „Hier endet die Karte.“ |
| Gesperrt, sonst | „Zu weit weg von deiner Burg und deinen Lagerhäusern.“ / „Höchstens 96 m auf einmal.“ / „Hier liegt schon ein Weg.“ / „Es fehlen 3 Holz.“ |
| Gewählt | „Weg“, „Hier geht es schneller voran“ (im Bau „Noch im Bau, erst fertig geht es hier schneller voran“, verbaut „Unterbrochen, ein Gebäude steht darauf“), „20 m lang“, „Vorrang“ gesperrt mit „Hier arbeitet niemand.“, „Abreißen“ |
| Rückfrage | „Weg abreißen?“, „Träger und Trupps gehen hier dann wieder langsamer. Du erhältst 2 Holz zurück.“, „Weg abreißen“, „Weg behalten“ |

Treffen mehrere Gründe zu, steht nur einer da: zuerst Gelände, dann Reichweite und Länge, zuletzt fehlende Ware.

## 15. Volk, Nahrung und Stimmung

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** Entstanden in Task_09, nur für den Computer. Verhalten: `CONTROLS.md` 3.2, 3.3 und 3.6. Quelle: `panels/part-folk.cjs`.

| Tafel | Zeigt |
|---|---|
| `DeskMood` | 92 % = 50 + Speisen 20 + Schenke 8 + Vorräte 6 + Übriges 8 (Fest 6, Wasser 2) |
| `DeskMoodMedium` | 51 % = 50 + Schenke 8 − Gefallene 5 − ohne Bett 4 + Übriges 2 (Wasser) |
| `DeskMoodBad` | 27 % = 50 − Hunger 27 + Schenke 8 − ohne Bett 6 + Übriges 2 (Wasser), sinkt auf 19 %, weil der Hunger noch auf 35 wächst |
| `DeskFolkTiles` | alle 14 Kacheln |
| `DeskFolkBuild` | Brunnen setzen, mit Reichweite und versorgten Häusern |
| `DeskDairy`, `DeskWell`, `DeskGreen`, `DeskHouse` | Gebäude gewählt |
| `FolkMarks` | alle Texte und Zustände |

Die Tafeln haben einen eigenen Beispielstand und folgen der Kopfzeile des Spiels (Nahrung statt Brot, dazu Volk). 48 von 54 Bewohnern: 14 Plätze in der Burg, fünf Häuser mit je 8.

### 15.1 Gründe

| Grund | Text |
|---|---|
| Hunger | „Es fehlt an Nahrung“ |
| Speisen | eine: „Immer dasselbe Essen“ (0); zwei: „Fisch und Gemüse“; drei: „Fisch, Gemüse und Käse“, immer nur die, die auf dem Tisch stehen |
| Vorrat | „Volle Vorräte“ |
| Betten | „4 Leute ohne Bett“, „1 Mensch ohne Bett“ |
| Verluste | „Trauer um Gefallene“ |
| Wasser | „Wasser für dein Volk“ |
| Schenke | „Die Schenke ist offen“ |
| Fest | „Das Fest wirkt nach“ |

Bei gleichem Betrag gilt die Reihenfolge der Tabelle. Gründe mit 0 fallen weg, außer „Immer dasselbe Essen“: Das steht als letzter Grund mit 0 da, solange weniger als drei andere Gründe gelten und niemand hungert. „Übriges“ nennt seine Gründe kurz: „Übriges: Fest und Wasser“. Bleibt nur einer übrig, steht er trotzdem unter „Übriges“; bleibt keiner, fällt die Zeile weg.

Urteil: „Dein Volk ist zufrieden.“ (ab 60 %) / „Dein Volk ist unentschlossen.“ (ab 40 %) / „Dein Volk ist unzufrieden.“ Weicht das Ziel ab, folgt „Die Stimmung sinkt auf 19 %.“ oder „Die Stimmung steigt auf 80 %.“

### 15.2 Zuzug und Wegzug

Es steht immer genau ein Satz da, der erste zutreffende:

1. Unter 35 %: „Nur die Treuesten bleiben.“ (noch 6 Bewohner ohne Waffen), „Bewohner wollen fortziehen.“ (die ersten 20 Sekunden), danach „Bewohner ziehen fort.“
2. Mehr Bewohner als Betten: „Wer kein Bett hat, zieht bald fort.“
3. 35 bis 44 %: „Niemand zieht zu. Ab 45 % kommen wieder Leute.“
4. „Niemand zieht zu, solange dein Volk hungert.“
5. „Niemand zieht zu, solange Feinde im Land sind.“
6. „Niemand zieht zu, alle Betten sind belegt.“
7. „Neue Bewohner ziehen zu. 6 Betten sind frei.“ (bei einem: „1 Bett ist frei.“)

### 15.3 Bedürfnisse

| Bedürfnis | gut | mäßig | schlecht |
|---|---|---|---|
| Essen | „3 Speisen“, ab zwei | „nur Fisch“ | „Hunger“ |
| Geborgenheit | „Bett und Wasser“ | „Wasser fehlt“ | „4 ohne Bett“ |
| Geselligkeit | „Schenke, Fest“ | „nur Schenke“ oder „nur Fest“ | „kein Treffpunkt“ |

### 15.4 Was hilft

Ein Satz, der erste zutreffende. So steht das Dringendste immer vorn:

1. Hunger: „Stille zuerst den Hunger. Baue einen Fischer oder einen Garten.“; fehlen dort nur Arbeiter: „Stille zuerst den Hunger. Gib Fischer und Garten Vorrang.“ Ist etwas dagegen schon getan, der erste zutreffende Satz:
   - „Der Garten wird gebaut. Bald gibt es Gemüse.“ (ebenso Fischer und Fisch, Käserei und Käse)
   - „Neue Nahrung ist unterwegs. Der Hunger lässt bald nach.“ (die Betriebe bringen so viel, wie das Volk verbraucht)
   - „Führe einen Trupp zur Burg und entlasse ihn. Soldaten essen mit.“ (mehr als die Hälfte steht unter Waffen)
   - „Es reicht noch nicht für alle. Baue dazu eine Käserei.“ (die Art, die fehlt; gibt es alle: „Baue noch einen Garten.“)
2. Ohne Bett: „Baue ein Wohnhaus. 4 Leute haben kein Bett.“
3. Eine Speise: „Baue einen Garten. Er bringt eine zweite Speise.“ (oder „einen Fischer“)
4. „Baue eine Schenke.“
5. Häuser ohne Wasser: „Baue noch einen Brunnen. 3 Häuser haben kein Wasser.“ (beim ersten: „Baue einen Brunnen.“)
6. Zwei Speisen: „Baue eine Käserei. Sie bringt eine dritte Speise.“
7. „Baue eine Festwiese.“; steht sie schon und reicht die Nahrung nicht: „Lege mehr Nahrung zurück, dann gibt es ein Fest.“
8. Alle Betten belegt und kein Haus im Bau: „Baue ein Wohnhaus, dann ziehen neue Bewohner zu.“
9. Sonst: „Für dein Volk ist gesorgt.“

### 15.5 Gebäude und Band

| Ort | Text |
|---|---|
| Kacheln | „Käserei“ 40 Holz, 15 Stein; „Brunnen“ 10 Holz, 20 Stein; „Festwiese“ 30 Holz, 10 Münzen |
| Band | „Guter Platz.“; Brunnen „Guter Platz, Wasser für 2 Häuser.“ oder mit Warnzeichen „Guter Platz, aber kein Haus in der Nähe.“ und „Hier ist schon für Wasser gesorgt.“, gezählt werden nur Häuser ohne Wasser, auf einem Weg „Wasser für 2 Häuser, verbaut aber einen Weg.“; zweite Festwiese „Guter Platz. Eine Festwiese genügt für den Ort.“, auf einem Weg „Verbaut einen Weg. Eine Festwiese genügt für den Ort.“ |
| Käserei | „Macht Käse aus Milch“; „Steht still: Lager voll“ |
| Brunnen | „Wasser für Häuser in der Nähe“; „3 Häuser ohne Wasser“ / „alle Häuser haben Wasser“ / „kein Haus in der Nähe“ |
| Festwiese | „Hier feiert dein Volk“; „+6 Stimmung“, „wirkt noch 3:10“, beim Anstieg „steigt nach dem Fest auf +6“; „Kein Fest“ mit „es fehlen 18 Nahrung“ oder „Feinde sind im Land“ |
| Wohnhaus | „Hier wohnt dein Volk“; „5 von 8 Bewohnern“, „3 Betten sind frei“ / „voll belegt“; „Wasser“, „aus dem Brunnen“ / „Kein Wasser“, „Brunnen fehlt“ |
| Hinweis „Nahrung“ | Vorrat je Speise (Fisch, Gemüse, Käse, Burgvorrat), „Dein Volk verbraucht 32 je Minute.“, „Verschiedene Speisen heben die Stimmung.“ |
| Hinweis „Volk“ | bisheriger Text, dazu „3 Arbeiter fehlen im Ort.“ |

## 16. Waren, Markt und Flöße

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** Entstanden in Task_10, nur für den Computer. Verhalten: `CONTROLS.md` 3.2, 3.3, 3.7 und 3.8. Quelle: `panels/part-trade.cjs`.

| Tafel | Zeigt |
|---|---|
| `DeskMarket` | Markt gewählt, Marktfenster offen; Eisen teuer, Nahrung und Tuch gedrückt, vier Knöpfe gesperrt |
| `DeskGoods` | Warenübersicht, Brot stockt |
| `DeskTradeTiles` | alle 22 Kacheln |
| `DeskTradeBuild` | Rubrik „Handel“, Anlegestelle setzen, Winkel zeigen die Fahrtrichtung |
| `DeskMill` | Wassermühle steht still |
| `DeskSmithy` | Schmiede macht Werkzeug |
| `DeskLanding` | Anlegestelle mit beladenem Floß |
| `TradeMarks` | Texte, Zustände, Kachelbilder und Zeichen |

Kopfzeile wie in Abschnitt 15, dazu „Waren“. Preise folgen der Formel des Plans; `part-trade.cjs` rechnet sie nach. Mengen in Eingang und Ausgang sind Beispiele.

### 16.1 Engpass

Es steht genau ein Satz da: die erste Ursache, wenn man vom stillstehenden Betrieb die Kette zurückgeht. Stocken mehrere Ketten, gilt Brot vor Tuch vor Schmiede.

- „Brot stockt: Es fehlt ein Kornfeld.“ / „Es fehlt eine Mühle.“
- „Brot stockt: Im Kornfeld fehlen Leute.“
- „Tuch stockt: Die Weberei hat keinen Weg zum Lager.“
- „Tuch stockt: Das Lager ist voll.“
- „Die Schmiede stockt: Es kommt zu wenig Eisen.“
- Sonst: „Alle Ketten laufen.“

Zustand je Kette: „läuft“, „stockt“, „noch nicht gebaut“. Eine Kette ohne eigenes Gebäude gilt nie als Engpass.

### 16.2 Markt

| Stelle | Text |
|---|---|
| Unter der Überschrift | „Kaufen macht teurer, Verkaufen drückt den Preis. Beides legt sich.“ |
| Preis | „üblich“, „hoch, fällt“, „niedrig, steigt“ |
| Kaufen gesperrt | „Lager voll“, „zu wenig Münzen“ |
| Verkaufen gesperrt | „nichts da“, „nur 4 da“ |
| `aria-label` | „10 Tuch kaufen, kostet 840 Münzen, gesperrt: zu wenig Münzen“ |

### 16.3 Gebäude

- Stillstand: „Steht still: kein Korn“ (Mehl, Flachs, Eisen), „Lager voll“, „keine Leute“, „kein Weg zum Lager“, „genug Waffen“ (Werkzeug)
- Aufgabe: „Mahlt 4 Korn zu 4 Mehl“, „Macht aus 2 Eisen 2 Werkzeug oder Waffen“, „Schickt Waren flussabwärts zum Verkauf“, „Kauft und verkauft Waren“
- Floß: „16 von 20 an Bord“ mit „fährt in 1:20“ oder „fährt ab 10“; „Floß unterwegs“, „nächstes in 1:45“; „kein Tuch über 10“ (nichts über der Reserve). Erlös: „+952 Münzen“, „30 Sekunden nach der Abfahrt“
- Bauplatz: „Guter Platz, der Fluss trägt ein Floß.“, „Hier trägt das Wasser kein Floß.“, „Die Mühle braucht fließendes Wasser.“, „Guter Platz. Ein Markt genügt.“
- Meldungen: „Dein Floß ist abgefahren.“, „Das Floß brachte 1.190 Münzen.“

### 16.4 Bilder und Zeichen

- Kacheln: `grainField`, `flaxField`, `bakery`, `weaver`, `forge`, `market`, `landing`. Die Mühle behält `mill.jpg`. Die Schmiede heißt `forge.jpg`, weil `smithy.jpg` dasselbe Bild wie das Waffenhaus ist.
- Die sechs Warenzeichen (Korn, Mehl, Flachs, Tuch, Werkzeug, Waffen) lagen schon in `assets/Icons/`. Neu sind `trade-goods`, `trade-market` und `trade-raft`.
- Alle Bilder sind selbst gerendert, die Zeichen selbst gezeichnet.
- Für den Spielbau: Das Mühlrad ragt im Bild über den Sockel; im Spiel muss es in den 3 x 3 Feldern bleiben.

## 17. Truppen und Kampf

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** Entstanden in Task_12, nur für den Computer. Verhalten: `CONTROLS.md` 2.2, 3.3 und 3.4. Quelle: `panels/part-war.cjs`.

| Tafel | Zeigt |
|---|---|
| `DeskTraining` | Waffenhaus gewählt, sechs Arten, Schildknechte berührt, Ritter zu Fuß ohne genug Eisen |
| `DeskTrainingLocked` | Schmiede und Kornfeld fehlen, kein Auftrag |
| `DeskTroopsForm` | Schildwall gewählt, Erklärung der Formation offen |
| `DeskTroopsHeight` | Trupp steht höher und ist bewaffnet |
| `DeskTroopsFlee` | Trupp flieht, Moral 17 % |
| `DeskTroopsRefill` | nach dem Sammeln, wird aufgefüllt |
| `DeskTroopsMerge` | zwei geschwächte Trupps gewählt |
| `DeskTroopsDismiss` | Rückfrage beim Entlassen |
| `DeskSapper` | Pioniere bessern ein Gebäude aus |
| `DeskSettingsSound` | Einstellungen mit dem Schalter „Kampfgeräusche“; der Regler daneben kam beim Bauen dazu |
| `WarMarks` | alle Arten, Formationen, Sperrgründe, Hinweise, Meldungen und Zeichen |

Eigener Augenblick, 19:40: Vorräte wie in Abschnitt 16, Volk 86 von 92, 14 frei, Stimmung 74 %. Der Beispielstand aus Abschnitt 0 (Friede, Ritter mit 12 Mann) gilt hier nicht.

### 17.1 Arten

| Art | Mann | Holz | Eisen | Nahrung | Münzen | Dauer | Braucht | Stark gegen | Schwach gegen |
|---|---|---|---|---|---|---|---|---|---|
| Spießknechte | 12 | 30 | – | 20 | 15 | 25 s | – | Ritter zu Fuß, Ritter zu Pferd | Schildknechte |
| Bogenschützen | 10 | 35 | – | 20 | 20 | 28 s | – | Ritter zu Fuß, Pioniere | Ritter zu Pferd, Schildknechte |
| Pioniere | 10 | 40 | – | 20 | 15 | 25 s | – | Gebäude | Bogenschützen, Ritter zu Pferd |
| Schildknechte | 10 | 15 | 10 | 20 | 15 | 30 s | Schmiede | Spießknechte, Bogenschützen | Ritter zu Fuß, Ritter zu Pferd |
| Ritter zu Fuß | 8 | – | 40 | 30 | 40 | 40 s | – | Schildknechte | Spießknechte, Bogenschützen |
| Ritter zu Pferd | 6 | 10 | 35 | 40 | 50 | 50 s | Schmiede, Kornfeld | Bogenschützen, Schildknechte, Pioniere | Spießknechte |

Kein Preis enthält Stein. `part-war.cjs` bricht ab, wenn sich „stark“ und „schwach“ widersprechen. Die Aussagen müssen zur Simulation passen; ändert deren Prüfung einen Wert, ändert sich auch diese Tabelle.

### 17.2 Formationen

| Formation | Tempo | Angriff | Schaden an euch, Nahkampf | Schaden an euch, Pfeile |
|---|---|---|---|---|
| Linie | wie sonst | wie sonst | wie sonst | wie sonst |
| Keil | +15 % | +30 % | +25 % | +30 % |
| Schildwall | −35 % | −14 % | −12 % | −75 % |

Trifft ein Keil auf einen Schildwall, sinkt sein Angriff zusätzlich um 22 %. Sätze: „Ausgewogen. Umgeht den Schildwall, weicht aber dem Keil.“ / „Bricht die Linie. Am Schildwall läuft er sich fest.“ / „Hält den Keil auf. Die Linie umgeht ihn.“

### 17.3 Texte

| Stelle | Text |
|---|---|
| Aufgaben | „Halten Ritter und Pferde auf.“, „Treffen aus der Ferne, schwach im Nahkampf.“, „Bauen und bessern aus, reißen Gebäude ein. Schwach im Gefecht.“, „Halten Pfeile und Spieße aus.“, „Teuer und zäh, brechen Schildknechte.“, „Schnell, reiten Schützen und Schildknechte nieder.“ |
| Hinweise | „Ihr steht höher: 20 % mehr Schaden.“, „Der Gegner steht höher: 20 % mehr Schaden.“, „Bewaffnet: 10 % mehr Schaden“, „Der Trupp flieht und hört keine Befehle.“, bei mehreren gewählten „2 von 5 Trupps fliehen.“ |
| Flucht | „Ab 40 % an der Burg sammelt er sich.“, „Sammelt sich an der Burg.“, unterwegs dazu „Weg versperrt? Kommt er 30 Sekunden nicht näher, verlässt er das Feld.“, an der Burg stattdessen „Ab 40 % Moral hört er wieder auf dich.“ |
| Mannstärke | „Vollzählig“, „Es fehlt 1 Mann“, „Es fehlen 4 Mann“, „Nächster Mann zu 60 % gerüstet“, „Wartet: Dafür fehlen Bewohner.“, „Bezahlt wird erst beim Auffüllen, je Mann.“ |
| Pioniere | „Rechtsklick auf ein eigenes Gebäude: ausbessern oder mitbauen.“, „Bessert das Waffenhaus aus“, „1 Holz je 40 Trefferpunkte“, „Baut mit: Wachturm“ |
| Entlassen | „Spießknechte entlassen?“, „Die Männer legen die Waffen nieder und sind wieder Bewohner. Waren bekommst du nicht zurück.“, „Entlassen“, „Behalten“ |
| Meldungen | „Deine Spießknechte fliehen zur Burg.“, „… haben sich gesammelt.“, „… haben das Feld verlassen.“, „Deine Pioniere warten auf Holz.“ |

Der Preis der fehlenden Männer folgt `src/sim/refill.ts`: vier von zwölf Spießknechten kosten 10 Holz, 7 Nahrung und 5 Münzen.

### 17.4 Bilder und Zeichen

- Sieben Weltbilder `war-*.jpg`, selbst gerendert (`render-source/war/`). Figuren und Häuser stammen aus „gefecht“; neu sind Waffenhaus mit Auswahlring, Hügel, Gerüst und die Stellungen der Trupps.
- Drei Zeichen `war-height`, `war-flee`, `war-rally`, selbst gezeichnet, geprüft bei 24 und 48 px. Alles Übrige sind vorhandene Zeichen und Bausteine.
- Das Zeichen `folk-house` steht für „Gebäude“.

## 18. Mauer, Tor und Turm

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** Entstanden in Task_13, nur für den Computer. Verhalten: `CONTROLS.md` 2.2, 3.2, 3.3 und 3.4. Quelle: `panels/part-wall.cjs`.

| Tafel | Zeigt |
|---|---|
| `DeskWallTiles` | Rubrik „Verteidigung“ mit Palisade, Mauer, Tor, Mauerturm |
| `DeskWall` | Mauer ziehen, 20 m, frei |
| `DeskWallBlocked` | Palisade, 28 m, die letzten zwei Felder liegen in einem Haus |
| `DeskWallRing` | letzte Lücke von 12 m, Warnung vor dem Einsperren, Bauen erlaubt |
| `DeskWallGate` | Tor auf ein Mauerstück setzen |
| `DeskWallTower` | Mauerturm auf die Ecke setzen |
| `DeskWallSelected` | Mauerstück gewählt |
| `DeskGate` | Tor gewählt, drei Stellungen, selbsttätig |
| `DeskTower` | Mauerturm mit vier Bogenschützen |
| `DeskWallTop` | Bogenschützen auf der Mauer, Formationen gesperrt |
| `DeskWallMend` | Pioniere bessern eine brüchige Mauer aus |
| `DeskWallFall` | Einsturz mit Meldung und Zeichen |
| `WallMarks` | Werte, Schadensstufen, Torstellungen, Sperrgründe, Meldungen, Rückfragen und Zeichen |

Eigener Augenblick, 22:00: Holz 320 (+6), Stein 340 (+8), alles Übrige wie in Abschnitt 17.

### 18.1 Werte

Ein Stück ist ein Feld von 4 m, höchstens 24 Stück auf einmal.

| Teil | Preis | Trefferpunkte | Bauzeit | Höhe | Begehbar |
|---|---|---|---|---|---|
| Palisade, je Stück | 4 Holz (20 je 20 m) | 600 | 2 s | 3 m | nein |
| Palisadentor | 12 Holz | 450 | 5 s | 3 m | nein |
| Mauer, je Stück | 28 Stein (140 je 20 m) | 2400 | 6 s | 5 m | ja |
| Tor (Steinmauer) | 15 Holz, 40 Stein | 1600 | 10 s | 5 m | ja |
| Mauerturm | 10 Holz, 60 Stein | 3200 | 12 s | 8 m | ja |

| Stufe | Trefferpunkte | Bild Mauer | Bild Palisade |
|---|---|---|---|
| Unversehrt | über zwei Drittel | ganze Krone | alle Stämme stehen |
| Beschädigt | höchstens zwei Drittel | Zinnen fehlen, erste Risse | Spitzen abgeschlagen |
| Brüchig | höchstens ein Drittel | Krone bricht aus, Schutt am Fuß | Stämme wanken, Riegel gebrochen |
| Eingestürzt | 0 | Bresche, Schutt begehbar | Stämme liegen, Weg frei |

Oben: 34 m statt 28 m Reichweite, halber Schaden durch Pfeile von unten, 20 % mehr Schaden durch die Höhe, 4 Mann je Stück. Ausbessern: 1 Stein, bei Holz 1 Holz, je 40 Trefferpunkte. Abriss: die Hälfte zurück, abgerundet. `part-wall.cjs` rechnet die Summen aus den Stückpreisen und bricht ab, wenn sie nicht zum Plan passen.

### 18.2 Texte

| Stelle | Text |
|---|---|
| Rat | „Zieh Mauern erst, wenn deine Wirtschaft läuft.“ |
| Hinweis beim Setzen | „Linksklick setzt das Tor. Pfeiltasten wandern von Stück zu Stück.“ (Turm: „setzt den Turm“) |
| Frei | „Freie Strecke.“, „Gerades Stück, das Tor passt.“, „Auf der Ecke der Mauer.“ |
| Gesperrt | „Die Mauer kreuzt ein Gebäude.“ (Palisade: „Die Palisade …“), „Hier braucht es ein Wassertor.“, „Es fehlen 22 Stein.“, „Ein Tor braucht ein gerades Stück Mauer.“, „Hier steht schon ein Tor.“, „Setz den Turm auf eine Steinmauer.“ |
| Warnung | „Von hier führt kein Weg hinaus. Setz ein Tor.“ |
| Torstellung | „Selbsttätig: Deine Leute gehen durch, Feinde nie.“, „Offen: Jeder kann hindurch, auch Feinde.“, „Zu: Niemand kann hindurch, auch deine Leute nicht.“ |
| Auf der Mauer | „Ihr steht höher: 20 % mehr Schaden.“, „Zinnen: halber Schaden durch Pfeile von unten.“, „Reichweite 34 m statt 28 m“, „4 Mann je 4 m Mauer“, „Auf der Mauer ist kein Platz dafür.“ |
| Befehl geht nicht | „Reiter kommen nicht auf die Mauer.“, „Auf eine Palisade kann niemand steigen.“, „Diese Mauer ist unversehrt.“, „Hier oben ist kein Platz mehr.“ |
| Pioniere | „Rechtsklick auf eine beschädigte Mauer: ausbessern.“, „Bessert die Mauer aus“, „1 Stein je 40 Trefferpunkte“ |
| Meldungen | „Deine Mauer ist eingestürzt. Hier kommen Feinde durch.“, „Dein Tor ist eingestürzt. …“, „3 Mann sind mit der Mauer gestürzt.“, „Deine Mauer wird angegriffen.“, „Deine Pioniere warten auf Stein.“, „Die Mauer ist ausgebessert.“ |
| Rückfrage | „Mauer abreißen?“, „Hier steht dann nichts mehr im Weg. Du erhältst 70 Stein zurück.“; Tor und Turm: „In der Mauer bleibt eine Lücke. Du erhältst 7 Holz und 20 Stein zurück.“ |

„Mauerturm“ heißt so, damit er sich vom „Wachturm“ unterscheidet.

### 18.3 Bilder und Zeichen

- 16 Weltbilder `wall-*.jpg` und vier Kacheln `palisade`, `palisadeGate`, `gate`, `wallTower`, selbst gerendert (`render-source/wall/`). Die Kachel der Mauer ist das vorhandene `wall.jpg`.
- Aufgänge, Ecken und der Anschluss an Tor und Turm entstehen von selbst. Am Hang folgen Fuß und Krone dem Boden.
- Zwei Zinnen je Stück, Brustwehr außen, Holzgeländer innen.
- Sechs Zeichen `wall-gate-auto`, `wall-gate-open`, `wall-gate-shut`, `wall-mend`, `wall-fall`, `wall-cover`, selbst gezeichnet, geprüft bei 24 und 48 px.

## 19. Belagerung

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen, noch nicht im Artefakt.** Entstanden in Task_14, nur für den Computer. Verhalten: `CONTROLS.md` 2.2 und 3.4. Quelle: `panels/part-siege.cjs`.

| Tafel | Zeigt |
|---|---|
| `DeskSiegeTiles` | Pioniere, Tafel „Belagerung“, Ramme gesperrt mit Hinweis |
| `DeskSiegeBuild` | Vorschau der Ramme, frei |
| `DeskSiegeBlocked` | Vorschau der Schleuder, zu nah an der Mauer |
| `DeskSiegeLadder` | Leiter gewählt, zwei Mann sind oben |
| `DeskSiegeRam` | Ramme gewählt, schlägt gegen das Tor |
| `DeskSiegeSling` | Schleuder gewählt, Schuss und kürzeste Weite |
| `DeskSiegeRoof` | Schutzdach gewählt, unter Pfeilen |
| `DeskSiegePitch` | Pechkrug zielen, fünf Felder, Bogen der Weite |
| `DeskSiegeFire` | eigene Ramme brennt, Restzeit und Meldung |
| `DeskSiegeBees` | Bienen auf der feindlichen Mauer, Restzeit |
| `DeskSiegePush` | eigener Trupp stößt eine Leiter um |
| `DeskSiegeDefend` | Schalter „Steine“ an, Schutzdach auf der eigenen Mauer |
| `DeskSiegeDouse` | Eimerkette löscht die eigene Palisade |
| `DeskSiegePostern` | Nebentor im Bauband setzen |
| `DeskSiegeSally` | Ausfall durch das Nebentor auf eine Schleuder |
| `SiegeMarks` | Werte, Zeiten, Tafel je Trupp, Sperrgründe, Gerätezustände, Meldungen, Zeichen |

Augenblick 22:40 bis 23:18: Vorräte wie in Abschnitt 18, nur Holz wechselt (85, 130, 120, 100, 40), nach dem Bienenkorb 152 Nahrung.

### 19.1 Werte

| Gerät | Preis | Bauzeit, 10 Mann | Trefferpunkte | Wirkung | Dagegen |
|---|---|---|---|---|---|
| Leiter | 10 Holz | 15 s | 100 | steht nach 3 s, 1 Mann je Sekunde | Umstoßen |
| Ramme | 90 Holz | 45 s | 600 | 200 je Schlag, mit 8 Mann alle 3 s | Steine und Pech zusammen, Ausfall |
| Schleuder | 80 Holz | 60 s | 300 | 300 je Schuss, alle 20 s, 20 bis 48 m | Ausfall, Reiter |
| Schutzdach | 30 Holz | 25 s | 400 | am Boden kaum ein Pfeil, auf der eigenen Mauer jeder vierte | Pech, Steine, Schleuder |

Bedienen: mindestens 4 Mann, gezählt höchstens 8, keine Reiter. Ohne Mannschaft zerfällt Gerät nach 60 s. Schläge der Ramme: Palisade 3, Tor 8, Mauer 12, Mauerturm 16.

| Mittel | Preis | Wirkung |
|---|---|---|
| Pechkrug | 5 Holz, 4 Münzen | 20 m weit (von der Mauer 26 m), fünf Felder brennen 15 s, danach 10 s nicht entzündbar |
| Bienenkorb | 12 Nahrung | gleiche Weite, 12 s im Umkreis von 6 m, danach 20 s Ruhe, tötet nie |
| Steine | frei | ab 3 Mann je Mauerstück, alle 6 s, 40 am Gerät oder an bis zu 3 Mann |
| Löschwasser | frei | 3 s vor Ort, Umkreis 6 m |
| Leiter umstoßen | von selbst | leere Leiter: 24, 12, 8, 6 s bei 1, 2, 3, 4 Mann; wer darauf steht, fällt und verliert die Hälfte |
| Nebentor | 10 Holz, 20 Stein | 10 s Bauzeit, nur für eigene Leute |

Brennendes Gerät verliert 20 Trefferpunkte je Sekunde, 20 s lang. `part-siege.cjs` bricht ab, wenn abgeleitete Zahlen vom Plan abweichen.

### 19.2 Texte

| Stelle | Text |
|---|---|
| Hinweise | „Pioniere bauen Gerät im Lager, dann wird es getragen.“, „Linksklick oder Eingabe baut. Pfeiltasten bewegen die Vorschau.“, „Linksklick oder Eingabe wirft. Pfeiltasten verschieben das Ziel.“, „Rechtsklick auf Mauer, Turm oder Gerät: beschießen.“, „Rechtsklick auf Feuer: löschen.“, „Lass sie hier, bis das Gerät steht.“ (im Bau), „Schick sie an Tor oder Mauer.“ (bereit, auch wenn das Ziel gefallen ist), „Rechtsklick auf feindliches Gerät: angreifen.“ |
| Aufgabe | „Bringt Fußtrupps auf eine Steinmauer.“, „Bricht Tor, Mauer und Palisade.“, „Trifft Mauern und Gerät aus der Ferne.“, „Hält Pfeile von den Leuten darunter ab.“ |
| Frei | „Freier Platz.“, „Ziel in Reichweite.“, „Nur deine Leute gehen hindurch.“ |
| Gesperrt | „Nur Pioniere bauen Gerät.“, „Es fehlen 5 Holz.“, „Hier ist kein Platz.“, „Zu nah an der Mauer.“, „Leitern brauchen eine Steinmauer.“, „Zu weit weg.“, „Du brauchst 4 Mann.“, „Hier hat es eben gebrannt.“, „Die Bienen sind noch hier.“, „Hier brennt nichts.“ (auf der Kachel kurz „Kein Feuer“), „Auf dem Stück stehen zu wenige.“, „Reiter bedienen kein Gerät.“, „Hier steht schon ein Tor.“ |
| Gerät | „Im Bau, noch 0:18“, „Bau ruht, Bienen“, „Wird getragen“, „Wird aufgestellt“, „2 Mann sind oben“, „Rammt das Tor“, „noch 5 Schläge, alle 3 s einer“, „Nächster Schuss in 0:12“, „Rückt vor“, „Steht, 3 Mann“, „Zerfällt in 0:42“, „Brennt noch 0:14“, „Niemand bedient“ |
| Rat und Wirkung | „Vier Verteidiger stoßen eine leere Leiter in 6 s um.“, „Steine und Pech treffen die Ramme hart. Treib die Mauer vorher leer.“, „Innerhalb der Linie trifft sie nicht.“, „Unter dem Dach trifft euch kaum ein Pfeil.“, „Von der Mauer 26 m statt 20 m weit.“, „Brennt 15 s, auch unter deinen Leuten“, „Brennendes Gerät verliert 20 Trefferpunkte je Sekunde.“, „Unter Bienen schießt, schlägt und bedient niemand.“, „Trupps auf der Mauer stoßen Leitern von selbst um.“, „Steine: 40 Schaden am Gerät, alle 6 s.“, „Schutzdach oben: nur jeder vierte Pfeil kommt durch.“, „Dein Tor fängt Feuer.“ und „Deine Palisade fängt Feuer.“ (Vorschau Pech, wenn eines der fünf Felder eigenes Holz trifft) |
| Meldungen | „Deine Ramme brennt. Lösch sie.“, „Deine Palisade brennt.“, „Dein Tor brennt.“, „Leitern an deiner Mauer.“, „Eine Ramme schlägt gegen dein Tor.“ oder „… deine Mauer.“, „Eine Schleuder beschießt deine Mauer.“, „Deine Leiter ist gefallen.“, „Deine Schleuder ist zerstört.“, „Niemand bedient deine Ramme. Sie zerfällt.“, „Deine Ramme ist fertig.“, „Deine Leute sind auf der Mauer.“, „Das Feuer ist gelöscht.“ |

### 19.3 Bilder und Zeichen

- 15 Weltbilder `siege-*.jpg` (1800 x 1125) und fünf Kacheln `ladder`, `ram`, `sling`, `shelter`, `postern`, selbst gerendert (`render-source/siege/`), zusammen unter 5 MB.
- Gerät aus Balken, Bohlen und Seilen, von sichtbaren Leuten bedient. Die Ramme hängt offen im Bock, das Schutzdach ist ein eigenes Gerät. Die Schleuder hat Arm, Gegengewicht und Schlinge.
- Feuer mit Rauch und Glut, Bienen als kleiner Schwarm, der Einschlag als Staub an der Mauer.
- Zehn Zeichen `siege-ladder`, `-ram`, `-sling`, `-roof`, `-pitch`, `-bees`, `-stones`, `-push`, `-postern`, `-sally`, selbst gezeichnet, geprüft bei 24 und 48 px. Brennt und Löschen nutzen `welt-brand` und `welt-geloescht`.
- Bei 1280 x 720 verdecken die Tafeln unten einen Teil von Ramme und Schleuder; der Spieler schiebt die Karte.
- Im Spiel: Bis 1500 px Breite sind acht Kacheln schmaler und ohne das Wort „schwach“, die Zeichen bleiben. „Löschen“ in der Tafel wählt zuerst eigenes Gerät und eigene Mauern, dann Feuer am Boden, nie das selbst geworfene Pech. Die Erklärung der ersten Kachel ist nach rechts gerückt, damit sie im Bild bleibt.

## 20. Hauswahl auf der Startseite (Task_16)

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** Tafeln `DeskStartHouses` (Vorgabe) und `DeskStartDrawn` (Gegner zugelost), nur Computer. Sie zeigen die Startseite, wie das Spiel sie hat: ohne die Knöpfe aus Abschnitt 5, die es noch nicht gibt.

- Ein breiteres Pergament (823 px) mit zwei Spalten: links Schriftzug, Hauptknopf, Schwierigkeit und Startwert, rechts "Dein Haus" und "Gegner". In einer Spalte passte die Seite nicht mehr in 720 px Höhe.
- Je Haus ein Knopf mit Schild (32 px) und Namen, zwei je Reihe, mindestens 54 px hoch. Gewählt ist er blau unterlegt mit dickem Rand unten, wie bei der Schwierigkeit. Nie nur Farbe.
- "Gegner" zeigt die drei anderen Häuser und "Zugelost". Dessen Zeichen `crest-drawn.svg` ist ein gevierter Schild in den Feldfarben der vier Häuser, selbst gezeichnet und kein fünftes Wappen.
- Unter jeder Wahl stehen immer zwei Zeilen Platz, damit beim Wechsel nichts springt.
- Unter 880 px Breite stehen die Spalten untereinander. Dort und unter 660 px Höhe rollt die Seite.

| Stelle | Text |
|---|---|
| Satz unter dem Schriftzug | „Baue am Fluss, versorge dein Volk und nimm die Marktburg deines Gegners.“ |
| Hauptknopf | „Gegen Sturmhut, leicht, kleine Karte“ oder „Gegner zugelost, leicht, kleine Karte“ (die längere Fassung brach auf zwei Zeilen um) |
| Schwierigkeit | wie bisher mit „Der Gegner …“, dazu „Er hat dieselben Waren und sieht dasselbe wie du.“ |
| Dein Haus | Art des Hauses, dazu „Das ändert nur Name, Wappen und Farbe.“ |
| Garbenau | „Reiche Händler. Sie treiben Handel und sagen dir spät Fehde an.“ |
| Sturmhut | „Angriffslustige Ritter. Ab „mittel“ kommen sie früher, immer mit mehr Rittern.“ |
| Binsenfurt | „Herren des Flusses. Viele Schützen, kleine Heere überfallen deine Höfe.“ |
| Quendelstein | „Festungsbauer. Sie bauen mehr Türme und greifen seltener an.“ |
| Zugelost | „Das Los bestimmt deinen Gegner. Sein Wappen verrät ihn.“ |

## 21. Fehdebrief im Spiel

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** Grundlage ist `DeskLetter`. Verglichen bei 1280 x 720 und 1920 x 1080: Platz, Breite, Kopf, Wappen, Kreuz und Knöpfe stimmen überein. Dazu kommen der Spruch unter dem Text und der Hinweis unter den Knöpfen, deshalb ist der Brief höher als auf der Tafel.

| Stelle | Text |
|---|---|
| Brief | „Ein Bote überbringt einen gesiegelten Brief. Sturmhut fordert die Weiden am Fluss und sagt dir Fehde an. In drei Tagen endet der Friede. Bis dahin greift niemand an.“ Am letzten Tag „In 0:29 endet der Friede.“ |
| Hinweis | „Annehmen ändert die Frist nicht. Abtreten kostet 40 Münzen: Der Friede hält zwei Tage länger, das ist 1 Minute, und deine Burg bringt bis zum Ende der Partie keine Nahrung mehr.“ Fehlen Münzen, steht „Es fehlen 12 Münzen“ darüber |
| Lasche | „Fehdebrief: noch 3 Tage“, „Fehdebrief: noch 0:29“, „Friede noch 1:10“, „Fehdebrief: keine Frist“, „Sturmhut rückt an: noch 0:45“ |
| Spätere Ansage (L) | „Sturmhut rückt an“ / „Die Fehde mit Sturmhut dauert an. In 0:45 rücken seine Trupps aus.“ / „Sammle deine Trupps an der Burg und an den Übergängen.“ Es gibt nur einen Brief je Partie |
| Ohne Frist | „Du hast ohne Absage zu den Waffen gegriffen. Sturmhut gewährt dir keine Frist.“ |
| Ende des Friedens | „Der Friede ist vorbei. Nun gilt die Fehde mit Sturmhut.“ |
| Sprüche als Meldung | Wappen, „Sturmhut rückt aus.“, „Sturmhut zieht ab.“ oder „Sturmhut an der Bresche.“, danach der Spruch in Anführungszeichen |
| Spruch in der Auswertung | eine Zeile über die ganze Breite unter dem Kopf, nicht nach dem Aufgeben. Bis 800 px Höhe sind Tabelle und Knöpfe (48 px) niedriger, damit „Was schlecht lief“ ohne Rollen zu sehen ist |

## 22. Eine vollständige Partie (Task_17)

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** 24 Tafeln, nur Computer, geprüft bei 1280 x 720 und 1440 x 900. Texte und Regeln stammen aus `docs/research/Task_17-full-match.md`. Alle Zahlen, Häuser und Daten auf den Tafeln sind Beispiele.

| Bereich | Tafeln |
|---|---|
| Lasche und Karte | `DeskRightsTab`, `DeskRightsWarn`, `DeskMapRights`, `DeskMapRest`, `DeskMapPeace` |
| Partieende | `DeskEndCastle`, `DeskEndRights`, `DeskDefeatRights` |
| Startseite | `DeskStartLand`, `DeskStartResume` |
| Spielstände | `DeskSaves`, `DeskSavesEmpty`, `DeskSavesError`, `DeskSavesDelete`, `DeskSavesProve` |
| Menü und Verlassen | `DeskMenuSave`, `DeskLeave`, `DeskLeaveUnsaved` |
| Einführung | `DeskGuide`, `DeskGuideRights` |
| Einstellungen | `DeskSettingsTabs`, `DeskSettingsTone`, `DeskSettingsGraphics` |
| Zustände und Meldungen | `MatchStates` |

### 22.1 Lasche der Marktrechte

- Sie steht rechts neben dem Fehdebrief, sobald Marktrechte zu gewinnen sind, und bleibt bis zum Ende. Klick oder K öffnet die Karte. Solange die Karte offen ist, fehlt die Lasche, denn die Karte sagt dasselbe.
- Hält ein Haus alle drei, trägt sie sein Wappen, sonst das Marktzeichen. In Gefahr wird sie rot mit einem dicken Rand unten; der Text sagt es immer mit.
- „in Gefahr“ und „noch 0:32“ gelten nur, solange nicht beide dort stehen. Bei mehreren Märkten zählt der mit der kürzesten Restzeit.
- Eine lange Meldung daneben bricht um. Sie läuft weder über den Rand noch unter die Einführung.

Der erste zutreffende Text gilt:

| Lage | Text |
|---|---|
| Gegner hält alle drei (rot) | „Sturmhut hält alle Märkte: noch 7:40“ |
| Du hältst alle drei | „Du hältst alle Märkte: noch 7:40“ |
| Gegner nimmt dir einen Markt (rot) | „Westmarkt in Gefahr: noch 0:32“ |
| Du nimmst einen Markt | „Westmarkt: noch 0:32“ |
| Beide stehen dort | „Westmarkt umkämpft“ |
| Sonst | „Märkte: du 1, Sturmhut 1“ |

Meldungen, je einmal beim Wechsel:

| Anlass | Art | Text |
|---|---|---|
| Regel beginnt | Hinweis | „Die Märkte sind frei. Wer 45 Sekunden allein an einem steht, hält sein Marktrecht.“ |
| Gewonnen | Gelungen | „Das Marktrecht am Westmarkt gehört dir.“ |
| Verloren | Warnung | „Sturmhut hat dir das Marktrecht am Westmarkt genommen.“ |
| Gegner nimmt ein freies | Hinweis | „Sturmhut hält nun das Marktrecht am Westmarkt.“ |
| Gegner hält alle drei | Warnung | „Sturmhut hält alle drei Marktrechte. Nimm ihm eines, sonst gewinnt er in 10:00.“ mit der echten Restzeit |

### 22.2 Karte

- Größe und Knöpfe wie in Abschnitt 2. Neben der Überschrift „Marktrechte“ steht rechts der Stand der Frist, damit die Karte nicht höher wird. Im Kartenbild trägt jeder gehaltene Markt das Wappen seines Hauses.
- Stand der Frist: „Sturmhut hält alle drei. Noch 7:40.“ (rot, mit Warnzeichen), „Du hältst alle drei. Noch 7:40.“, „Deine Frist ruht bei 7:40.“, „Die Frist von Sturmhut ruht bei 7:40.“, vor dem Ende des Friedens „Marktrechte gibt es erst nach dem Frieden.“
- Darunter immer: „Stehst du 45 Sekunden allein an einem Markt, gehört dir sein Marktrecht. Du gewinnst, wenn die Marktburg von Sturmhut fällt oder du alle drei Marktrechte insgesamt zehn Minuten hältst.“

### 22.3 Partieende

- Zeilen der Tabelle: Bewohner, Soldaten, Gefallene, Eingenommene Münzen, Gebäude und Marktrechte, wo sinnvoll mit „am Ende“. Die Zeit heißt „Nach 38:10 Minuten“.
- Bei 1280 x 720 sind die Zeilen 30 px und der Kopf 36 px hoch. So passen fünf Zeilen Verlauf, Schwäche und Spruch ohne Rollen.
- Der Spruch des Hauses mit kleinem Wappen steht nur beim Sieg durch Eroberung. Er redet von einer gefallenen Burg.

| Ausgang | Titel | Grund |
|---|---|---|
| Eroberung | „Binsenfurt hat gesiegt.“ | „Du hast die Marktburg von Sturmhut erobert.“ |
| Marktrechte | „Binsenfurt hat gesiegt.“ | „Du hast alle drei Marktrechte insgesamt zehn Minuten gehalten.“ |
| Niederlage durch Marktrechte | „Sturmhut hat gesiegt.“ | „Sturmhut hat alle drei Marktrechte insgesamt zehn Minuten gehalten.“ |

- **Bild der Eroberung:** `end-castle.jpg`, selbst gerendert: der Hof von Sturmhut, das Tuch von Binsenfurt am Bergfried, ein Trupp mit Banner, die Besatzung zieht ohne Schilde ab. Kein Blut.
- **Im Spiel** fährt statt der Standbilder die Kamera zur gefallenen Burg oder zum zuletzt gewonnenen Markt. Die Bilder der Tafeln zeigen Stimmung und Platz.

### 22.4 Startseite

- Grundlage ist `DeskStartHouses` (Abschnitt 20). Neu ist rechts unter „Gegner“ das Feld „Karte“ mit den verbundenen Knöpfen „kleine Karte“ und „große Karte“. Der Hauptknopf nennt die Wahl. Dafür entfällt der Satz unter dem Startwert.
- „Partie fortsetzen“ mit Wappen und „Binsenfurt gegen Sturmhut, 16:20“ steht unter dem Hauptknopf, nur wenn eine selbsttätig gesicherte Partie da ist.
- Der kleine Knopf „Spielstand laden“ öffnet das Fenster „Spielstände“.

### 22.5 Spielstände

- Fenster 1040 px breit, eine Zeile je Stand: Wappen beider Häuser, „Binsenfurt gegen Sturmhut“, „leicht, kleine Karte, heute, 18:42“, Spielzeit, dann „Laden“, „Als Datei sichern“ und „Löschen“. Nur das oberste „Laden“ ist ein Hauptknopf. Unten „Datei laden“ und „Fertig“. Lange Listen rollen innen.
- Unter der Zeit: „Selbsttätig gesichert“, „Minuten gespielt“, „Aus einer anderen Fassung“ oder „Beschädigt“. Die letzten beiden erscheinen erst nach einem gescheiterten Versuch und gelten bis zum Neuladen der Seite; „Laden“ ist dann gesperrt. Vorher sieht die Zeile aus wie jede andere.
- Keine Obergrenze und keine Anzeige von Platz.

| Stelle | Text |
|---|---|
| Leer | „Noch keine Spielstände.“ / „Sichere eine Partie im Menü mit „Speichern“ oder lade eine Datei.“ |
| Fremde Datei | „Diese Datei ist kein Spielstand von Auenzwist.“ |
| Andere Fassung | „Dieser Spielstand stammt aus einer anderen Fassung des Spiels. Seitdem haben sich die Regeln geändert, die Partie lässt sich nicht fortsetzen.“ |
| Beschädigt | „Dieser Spielstand ist beschädigt und lässt sich nicht laden.“ |
| Löschen | „Spielstand löschen?“ / „Quendelstein gegen Garbenau, 38:10. Gelöschte Spielstände kommen nicht zurück.“ mit „Löschen“ und „Behalten“ |
| Nachrechnen | „Die Partie wird nachgerechnet.“ / „Das kann einige Sekunden dauern.“ mit „Abbrechen“ |
| Gespeichert | „Die Partie ist gespeichert.“ |
| Speicher versagt | „Dein Browser speichert hier nichts. Sichere die Partie als Datei.“ |

### 22.6 Menü und „Partie verlassen“

- Reihenfolge: „Fortsetzen“, Tempo, „Speichern“, „Tasten und Maus“ und „Einstellungen“, „Einführung zeigen“, dann abgesetzt „Partie verlassen“ und „Partie aufgeben“.
- „Partie verlassen?“ / „Du kannst sie später auf der Startseite fortsetzen.“ mit „Speichern und verlassen“ und „Weiterspielen“.
- Scheitert das Speichern, bleibt die Frage offen: „Die Partie lässt sich hier nicht speichern. Ohne Datei ist sie verloren.“ mit „Als Datei sichern“, „Trotzdem verlassen“ und „Weiterspielen“.

### 22.7 Einführung

- Tafel oben rechts wie im Spiel, mit „Überspringen“. Erster Schritt: „Erste Schritte, 1 von 6“, „Baue einen Holzfäller“, „Öffne „Bauen“ (B) und setze ihn nahe an den Wald. Arbeiter kommen von selbst.“
- Neu ist der Rat beim Beginn der Marktrechte: „Rat für die Fehde“, „Halte die drei Märkte“, „Es gibt noch einen Weg zum Sieg: Halte alle drei Märkte. Wo sie liegen, zeigt die Karte (K).“ Die Überschrift ergänzt den Bauplan. Hungert das Volk oder fehlt nach dem ersten Trupp noch ein Heer, geht der Rat dazu vor, und dieser wartet (vom Agenten entschieden, Auftrag vom 2026-12-25).

### 22.8 Einstellungen

- Die Reiter „Tasten“, „Ton“ und „Grafik“ stehen rechts neben dem Titel. Alle Bereiche sind gleich hoch, damit beim Wechsel nichts springt.
- **Ton:** je Schalter, Satz und Regler. „Kampfgeräusche“: „Waffen, Pfeile und Mauern, je näher, desto lauter.“ „Musik“: „Ruhig im Frieden, angespannt im Kampf.“ Ist der Schalter aus, ist der Regler gesperrt und behält seinen Wert. Die Kampfgeräusche ziehen aus dem Kopf des Fensters (`DeskSettingsSound`) hierher.
- **Grafik:** „Darstellung“ mit vier Stufen, unten „Gilt ab der nächsten Partie.“

| Stufe | Text |
|---|---|
| „Selbsttätig“ | „Wählt nach deiner Grafikkarte und senkt die Stufe, wenn das Bild stockt.“ |
| „Einfach“ | „Für schwache Grafikkarten. Weniger Bildpunkte und Einzelheiten.“ |
| „Mittel“ | „Alle Einzelheiten und ein schärferes Bild.“ |
| „Hoch“ | „Weiche Schatten und das schärfste Bild. Für starke Grafikkarten.“ |

## 23. Forschung im Spiel (Task_18)

**Vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.** 21 Tafeln, nur Computer, geprüft bei 1280 x 720 und 1440 x 900 (`ResearchMarks` nur in 1440 breit). Umgesetzt sind Forschungsfenster (`DeskResearch*`), Marktordnung (`DeskPreset`), Stapelplatz (`DeskStaple`), Wechselstube (`DeskWard`), Schreibstube (`DeskScribe`), Bauleiste (`DeskScribeBuild`) und Auswertung (`DeskEndResearch`); Bedienung und Bauten der übrigen Stufen sind gezeichnet. Regeln und Zahlen stammen aus `docs/research/Task_18-research.md`; ändert die Balance sie, gilt der Bauplan. Vorräte und Uhrzeiten auf den Tafeln sind Beispiele.

| Bereich | Tafeln |
|---|---|
| Schreibstube | `DeskScribe` (gewählt, Forschung läuft), `DeskScribeBuild` (Kachel und Bauplatz, Schmiede gesperrt) |
| Forschungsfenster | `DeskResearchRun` (läuft), `DeskResearchLocked` (gesperrt), `DeskResearchShut` (ausgeschlossen), `DeskResearchPoor` (zu wenig Münzen), `DeskResearchNone` (keine Schreibstube) |
| Handel | `DeskPreset` (Marktordnung), `DeskCart` (Geleitrecht und Markttag), `DeskStaple` (Stapelplatz und Zollrecht), `DeskWard` (Wechselstube), `DeskHire` (Soldverträge) |
| Festungsbau | `DeskPortcullis`, `DeskMoat`, `DeskWard`, `DeskHoard` und `DeskHoardDone` (Hurden), `DeskKeep` (Bergfried), `DeskFort` (Vorwerk) |
| Kriegskunst | `DeskCamp` (Feldlager) |
| Auswertung | `DeskEndResearch` |
| Texte und Zustände | `ResearchMarks` |

Manche Tafeln fassen zwei Stufen zusammen. `DeskCart`, `DeskStaple` und `DeskWard` (Wechselstube und Zwinger) zeigen dabei Stufen, die sich nicht ausschließen. Bauhütte, Marschordnung, Lanzenangriff, Spießwall, Rüstmeister und Einschließung haben keine eigene Bedienung und deshalb nur ihren Text. Den Stand zeigt ein Hinweis über der Trupptafel: „Spieße gesetzt: Von vorn kommen Reiter kaum voran.“, „Anlauf: noch 12 m bis zum Lanzenangriff“, „Anlauf genommen: Der Angriff bricht durch Fußvolk.“, „Lanzenangriff: noch 2 s“. Nach der Forschung erklären „Halten“ (Spießknechte) und „Keil“ (Ritter zu Pferd) die neue Wirkung. In der Welt knien Spießknechte mit schräg gestellten Spießen, Reiter legen die Lanze ein (vom Agenten entschieden (Auftrag vom 2026-12-25)).

### 23.1 Forschungsfenster

- Aufbau wie `DeskResearch`. Neu sind die Zeile „So geht es“ unter der Wirkung und die Preise aus 3.1.
- **Läuft:** Das Feld ist blau hinterlegt und trägt „Läuft, noch 1:40“ mit Balken. Die Alternative ist sofort „Ausgeschlossen“. In der Vorschau stehen Balken und Schreiber statt des Knopfs. Abbrechen gibt es nicht. Zeile unter dem Titel: „Die Schreibstube arbeitet am Zollrecht, noch 1:40.“
- **Abgelehnt:** Der Knopf bleibt sichtbar und gesperrt, darüber steht genau ein Grund. Reihenfolge: schon erforscht, ausgeschlossen, frühere Stufe fehlt, keine Schreibstube, Schreibstube arbeitet, Münzen fehlen.
- **Ohne Schreibstube:** „Du hast noch keine Schreibstube.“ unter dem Titel, dazu „Du brauchst eine Schreibstube.“ und „Sie kostet 40 Holz und 30 Stein.“ Die ersten Stufen bleiben „Möglich“.

- **Im Spiel anders** (vom Agenten entschieden, Auftrag vom 2026-12-25): Die Vorschau zeigt das Bild eines passenden Gebäudes statt eines Ausschnitts der Szene. Solange eine Stufe noch nicht gebaut ist, steht sie auf „Kommt noch“, ohne „So geht es“, der Knopf nennt „Diese Kunst ist noch nicht im Spiel.“ Steht die Schreibstube noch im Bau, ist das der Grund am Knopf. Meldungen und die Lasche des Fehdebriefs bleiben über dem Fenster sichtbar, rechts neben Titel und Zeile darunter.

### 23.2 Bedienung der Stufen

| Stufe | Ort | Text |
|---|---|---|
| Marktordnung | Marktfenster, Spalte „Vormerken“ | „Verkaufen“ mit „ab 6, über 100“, „Kaufen“ mit „bis 36, unter 60“, „Aus“. Daneben „Holz vormerken“: „Kaufen“, „Verkaufen“, „Aus“, „Münzen je 10, ab“ oder „bis“, „Im Lager bleiben“ oder „Im Lager bis“ |
| Stapelplatz | Anlegestelle | „Waren: Holz und Tuch“, je Ware „Holz bleibt“, „Im Stapel: 20 Holz, 10 Tuch“, „Platz für je 30“, „Zwei Flöße“ |
| Zollrecht | Anlegestelle | „Zoll: 8 Münzen“, „je Kaufmann“; sonst „Kein Zoll“ mit „niemand am Steg“, „Feinde sind zu nahe“ oder „kein Weg führt vorbei“ |
| Geleitrecht | Tafel des Markts | „Karren: Tuch“, „Bleibt im Lager“, „fährt in 0:35“, „60 s nach Abfahrt“; „Karren unterwegs“, „Karren wartet“ |
| Wechselstube | Bauleiste, Zeile der Rubriken | Schalter „Fehlendes mit Münzen bezahlen“, in der Vorschau „dazu 30 Münzen für 16 Stein“ |
| Soldverträge | Waffenhaus | „Aus deinem Volk“ und „Für Sold anwerben“, 120 Münzen je Trupp, „Sofort bereit, danach 40 s Ruhe“, „Noch 28 Sekunden“ |
| Markttag | Tafel des Markts | „Markttag ausrufen“ mit „40 Münzen, 20 Nahrung, 60 s“ (Münzen als Zeichen); „Markttag läuft“, „Noch 6:10 Minuten“, „Feinde sind zu nahe“ |
| Fallgatter | Tafel des Tors | „Fallgatter“, „Schließt sofort“, „Noch 12 Sekunden“, „Darunter ist kein Platz“, „Das Tor ist schon zu“, „Bis zum Ende der Frist herrscht Friede.“ |
| Wassergraben, Zwinger | Bauleiste „Verteidigung“ | Ziehen wie die Mauer, Preis je 20 m, „Dicht vor deiner Mauer.“ oder „Nur dicht vor deiner Mauer.“ |
| Hurden | Tafel der Mauer | „Hurden bauen“, „50 Holz, 40 s“ für die ganze Strecke, „Hurden im Bau“, „Hurden stehen“ |
| Bergfried | Trupp und Marktburg | „In den Bergfried“, „nahe am Burgtor“; „Besatzung im Bergfried“, „Ausrücken“, „Erst die Burg ausbessern“ |
| Vorwerk, Feldlager | Trupp, zweite Hälfte der Mannstärke | „Vorwerk bauen“, „Lager aufschlagen“, darunter Preis oder Grund; beim Setzen ersetzt die Vorschau die Mannstärke |

**Im Spiel anders** (vom Agenten entschieden, Auftrag vom 2026-12-25): Die Tafel „Holz vormerken“ steht 108 px unter der Kopfzeile, damit zwei Zeilen Meldungen frei bleiben. Ist nichts vorgemerkt, steht dort „Der Markt handelt mit Holz nur auf dein Wort.“ Die Anlegestelle nennt außerdem „Der Stapel ist leer“, „Platz für 60“ (eine Ware), „Ein Floß“, „Flöße unterwegs“ mit „nächste in 1:48“ und „Kein Floß“ mit „nichts über dem Rest“.

Die Schmiede ist die einzige gesperrt gezeigte Kachel. Alle anderen Kacheln und Knöpfe erscheinen erst mit ihrer Stufe.

**Schritt 8, vom Agenten entschieden (Auftrag vom 2026-12-25):** Der Knopf am Markt heißt weiter „Handeln“, wie in Partien ohne Forschung. Das Waffenhaus zeigt beim Anwerben seine Warteschlange weiter. Eine zweite Anlegestelle sagt „Kein Zoll“, „nur an einem Steg“. Mit Zoll bricht der Satz unter „Anlegestelle“ um, damit die Zeile bei 1280 x 720 passt. Das Marktfenster nennt am Markttag „Markttag: Verkaufen bringt mehr, noch 0:45.“; bei 1280 x 720 verdeckt es „Abreißen“, der Knopf fehlt dann.

**Schritt 9, vom Agenten entschieden (Auftrag vom 2026-12-25):** „Lager aufschlagen“ steht mit Preis oder Grund in einer eigenen Reihe unter der Mannstärke, denn neben „Belagerung“ reicht der Platz bei 1280 x 720 nicht. Während der Vorschau ist die Mannstärke ersetzt. Die Einschließung meldet sich am Trupp („Zur Einschließung fehlt noch der Westen.“, „Die Burg ist eingeschlossen.“), als Meldung und an der eigenen Marktburg („Burg eingeschlossen“, „Keine Waren kommen mehr hinein.“). Mit dem Rüstmeister nennt die Gerätetafel die Hände am Bauplatz.
**Schritt 10, vom Agenten entschieden (Auftrag vom 2026-12-25):** „In den Bergfried“ und „Vorwerk bauen“ stehen wie das Lager in der Reihe unter der Mannstärke. Nach dem Einrücken zeigt das Spiel die Tafel der Marktburg mit Besatzung und „Ausrücken“, danach wieder den Trupp. Ist die Burg zugleich umstellt, steht die Besatzung in einer zweiten Zeile, sonst ragt die Tafel unter „Karte“ und „Burg“. Lässt sich an einer Mauer „Hurden bauen“, fällt dort die Höhe im Untertitel weg, sonst verdeckt die Tafel bei 1280 x 720 die Knöpfe „Karte“ und „Burg“. Das Vorwerk nennt „Platz für 16 Mann“ im Untertitel. Auf einem besetzten Bergfried brennen zwei Wachfeuer.

### 23.3 Schreibstube, Einführung, Auswertung

- **Schreibstube:** „Erforscht neue Künste“, zwei Schreiber, „Zollrecht, noch 1:40“, „2 Schreiber, volles Tempo“. Mit einem Schreiber doppelte Restzeit und „Es fehlt ein Schreiber.“, ohne „Ruht: Niemand schreibt.“, sonst „Keine Forschung läuft“ oder „Alles erforscht“.
- **Einführung:** nach dem ersten Trupp „Baue eine Schreibstube nach der Eisengrube“ (steht oder entsteht schon eine, nur „Baue eine Schreibstube“), dann „Erforsche die Schmiedekunst“. Ist der Friede vorbei und steht noch kein Heer, kommt stattdessen der Rat für die Fehde (vom Agenten entschieden, Auftrag vom 2026-12-25). Der Text rät zuerst zur Eisengrube, weil eine frühe Schreibstube Anfänger messbar zurückwirft (`docs/demo.md`, vom Agenten entschieden, Auftrag vom 2026-12-25).
- **Auswertung:** „Erforschte Stufen“ ersetzt „Gebäude am Ende“. Es bleiben sechs Zeilen, ohne Rollen bei 1280 x 720.
- **Meldungen:** „Das Zollrecht ist erforscht.“, „In der Schreibstube schreibt niemand.“, „Sturmhut hat deine Burg eingeschlossen.“, „Der Weg zu deiner Burg ist wieder frei.“, „Die Besatzung hält den Bergfried.“, „Der Markttag ist vorbei.“

### 23.4 Vergleich mit dem Spiel (2027-01-01)

Alle Forschungsansichten wurden bei 1280 x 720 und 1440 x 900 im Spiel aufgenommen und neben die Tafeln gelegt, in 1440 x 900 eine Auswahl (Fenster, Vormerken, Söldner, Zoll, Hurden, Bergfried, Vorwerk, Lager). Dazu gehören zu wenig Münzen, ausgeschlossen, gesperrt, ohne Schreibstube und die Auswertung mit „Erforschte Stufen“. Aufbau, Texte und Zustände stimmen überein. Behoben: Bei 1440 x 900 brach die Zeile unter „Marktburg“ mit Besatzung auf drei Zeilen um, jetzt auf zwei (`research-keep-name.spec.ts`). Es bleiben, außer dem oben Genannten (vom Agenten entschieden, Auftrag vom 2026-12-25):

- Der Blick in die Welt ist das Spielbild von oben, nicht die nahe Szene der Tafel.
- „Vorrang“ steht gesperrt auch an fertigen Mauern und an der Marktburg, wie in allen Tafeln des Spiels.
- Den Schaden der besetzten Marktburg nennt der Untertitel in Prozent statt eines Balkens, wie bei jedem Gebäude.
- Preise nennen zuerst Holz, dann Stein („30 Holz und 120 Stein“). Das Nebentor kostet 10 Holz und 20 Stein, die Tafeln zeigen noch 8 und 25.
- Der rote Rahmen um ein Feld ist der Tastaturfokus.
