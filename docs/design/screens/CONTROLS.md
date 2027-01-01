# Bedienkonzept Auenzwist (Task 02)

**Stand: mit dem Gesamtentwurf vom Nutzer abgenommen am 2026-12-23.** Entschieden und offen: `SCREENS.md` Abschnitt 12, dazu Abschnitt 5 hier.

Grundlage für `Controls.dc.html` und alle Handytafeln. Werte in Abschnitt 4 gelten für jede Tafel. Was **[Annahme]** bedeutet, steht am Anfang von `SCREENS.md`.

## 0. Sieben Grundregeln

1. **Eine Aktion, ein Befehl.** Maus, Tastatur und Touch lösen denselben Spielbefehl aus.
2. **Touch:** Antippen wählt oder befiehlt, ein Finger schiebt, zwei Finger zoomen und drehen, langes Drücken erklärt.
3. **Maus:** links wählt, rechts befiehlt, mittlere Taste bewegt die Kamera.
4. **Tastatur:** Ein Zielkreuz ersetzt den Zeiger. Pfeiltasten bewegen es, Eingabe wirkt dort. Damit ist alles ohne Maus spielbar.
5. **Anfassen zieht, daneben schiebt.** Nur Bauvorschau und Mauerenden lassen sich ziehen. Jeder andere Punkt der Karte schiebt die Karte.
6. **Abbrechen** schließt immer genau das Oberste und nimmt nie etwas Bezahltes zurück.
7. **Kein Doppeltippen, kein Doppelklick, kein Randscrollen**, keine Tastenkombination mit Strg, Alt oder Windows/Cmd.

## 1. Bedientabelle

Tasten sind so genannt, wie sie auf der deutschen Tastatur beschriftet sind. „Knopf“ heißt: sichtbarer Knopf, mit Maus und Touch gleich.

| Aktion | Maus | Tastatur | Touch |
|---|---|---|---|
| Karte verschieben | Mittlere Taste ziehen, oder in die Übersichtskarte klicken | W A S D halten | Ein Finger zieht |
| Zoomen | Mausrad, oder Karte > „Näher“ / „Weiter weg“ | T näher, G weiter weg | Zwei Finger spreizen oder zusammenziehen, oder Karte > „Näher“ / „Weiter weg“ |
| Drehen | Umschalt + mittlere Taste ziehen, oder Karte > „Links drehen“ / „Rechts drehen“ | Q links, E rechts | Zwei Finger drehen, oder Karte > „Links drehen“ / „Rechts drehen“ |
| Einzelauswahl (steht der gewählte Trupp vor einem eigenen Gebäude, wählt der nächste Klick an derselben Stelle das Gebäude; vom Agenten entschieden, Auftrag vom 2026-12-25) | Linksklick | Die Pfeiltasten bewegen ein Zielkreuz über die Karte. Eingabe wählt, was darunter liegt | Antippen |
| Rahmenauswahl | Links ziehen | Umschalt + Pfeiltasten, Loslassen wählt | Knopf „Mehrere“, dann ein Finger zieht |
| Zur Auswahl hinzufügen oder entfernen | Umschalt + Linksklick auf den Trupp | Umschalt + Eingabe auf dem Trupp, oder V („Mehrere“) und Eingabe | Knopf „Mehrere“, dann Trupps antippen |
| Gruppe merken | Knopf „Gruppe“, Platz 1 bis 3 | Umschalt + 1, 2 oder 3 | Knopf „Gruppe“, Platz 1 bis 3 |
| Gruppe abrufen (wählt und zeigt sie) | Knopf 1, 2 oder 3, bei offener Zone in der Karte | 1, 2 oder 3 | Knopf 1, 2 oder 3, bei offener Zone in der Karte |
| Bewegen | Rechtsklick auf den Boden | Pfeiltasten zum Ziel, Eingabe | Boden antippen |
| Angreifen | Rechtsklick auf den Gegner | Pfeiltasten zum Gegner, Eingabe | Gegner antippen |
| Formation wechseln | Knopf „Linie“, „Keil“ oder „Schildwall“ | F schaltet weiter | Knopf „Linie“, „Keil“ oder „Schildwall“ |
| Halten (an/aus) | Knopf „Halten“ | H | Knopf „Halten“ |
| Zurückziehen (zur eigenen Burg) | Knopf „Rückzug“ | X | Knopf „Rückzug“ |
| Auffüllen (an/aus) | Knopf „Auffüllen“ | U | nur am Computer gezeichnet |
| Zusammenlegen | Knopf „Zusammenlegen“ | J | nur am Computer gezeichnet |
| Trupp entlassen | Knopf „Entlassen“, dann Rückfrage | Entf, dann Rückfrage | nur am Computer gezeichnet |
| Trupp ausrüsten | Waffenhaus wählen, Art anklicken | Tab zur Art, Eingabe | nur am Computer gezeichnet |
| Ausbessern oder mitbauen (Pioniere) | Rechtsklick auf das eigene Gebäude | Pfeiltasten zum Gebäude, Eingabe | nur am Computer gezeichnet |
| Bauen öffnen | Knopf „Bauen“ | B | Knopf „Bauen“ |
| Gebäude platzieren | Kachel klicken, Vorschau folgt dem Zeiger | Kachel mit Tab und Eingabe, dann Pfeiltasten | Kachel antippen, Vorschau ziehen oder Bauplatz antippen |
| Vorschau drehen (90 Grad) | Knopf „Drehen“ | R | Knopf „Drehen“ |
| Bestätigen | Linksklick auf den Bauplatz | Eingabe | Knopf „Bauen“ mit dem Namen des Gebäudes, etwa „Mühle bauen“ |
| Mauer ziehen | Kachel klicken, Mauerende ziehen, Knopf „Mauer bauen“ | Pfeiltasten bewegen das Ende, R wechselt das Ende, Eingabe baut | Kachel antippen, Mauerende ziehen oder Endpunkt antippen, Knopf „Mauer bauen“ |
| Tor oder Mauerturm setzen (Task_13) | Kachel klicken, Vorschau rastet auf dem Mauerstück unter dem Zeiger ein, Linksklick setzt | Pfeiltasten wandern von Stück zu Stück, Eingabe setzt | nur am Computer gezeichnet |
| Torstellung wechseln (Task_13) | Tor wählen, Knopf „Selbsttätig“, „Offen“ oder „Zu“ | R schaltet weiter | nur am Computer gezeichnet |
| Trupp auf die Mauer schicken | Rechtsklick auf die eigene Mauer | Pfeiltasten zur Mauer, Eingabe | Eigene Mauer antippen |
| Mauer ausbessern (Pioniere, Task_13) | Rechtsklick auf die beschädigte Mauer | Pfeiltasten zur Mauer, Eingabe | nur am Computer gezeichnet |
| Belagerung öffnen (Task_14) | Trupp wählen, Knopf „Belagerung“ | R, das erste Tab danach führt auf die erste Kachel | nur am Computer gezeichnet |
| Gerät bauen (Pioniere, Task_14) | Kachel klicken, Vorschau folgt dem Zeiger, Linksklick baut | R, Tab und Eingabe wählen die Kachel, Pfeiltasten bewegen die Vorschau, R schaltet zum nächsten Gerät, Eingabe baut | nur am Computer gezeichnet |
| Gerät übernehmen, einsetzen, angreifen (Task_14) | Rechtsklick auf Gerät, Mauer oder Tor | Pfeiltasten zum Ziel, Eingabe | nur am Computer gezeichnet |
| Pech oder Bienen werfen (Task_14) | Kachel klicken, Linksklick auf das Ziel | Pfeiltasten zielen, R wechselt den Wurf, Eingabe wirft | nur am Computer gezeichnet |
| Löschen (Task_14) | Rechtsklick auf Feuer oder Knopf „Löschen“ | Pfeiltasten zum Feuer, Eingabe | nur am Computer gezeichnet |
| Steine werfen (Task_14) | Schalter „Steine“ in der Tafel „Belagerung“ | Tab und Leertaste oder Eingabe | nur am Computer gezeichnet |
| Abbrechen, Auswahl aufheben | Knopf mit Kreuz, bei Vorschau „Abbrechen“, bei Mauern „Fertig“ | Esc oder Rücktaste | wie Maus |
| Abriss | Knopf „Abreißen“, dann Rückfrage | Entf, dann Rückfrage | Knopf „Abreißen“, dann Rückfrage |
| Vorrang ändern (an/aus) | Knopf „Vorrang“ | O | Knopf „Vorrang“ |
| Erklärung zeigen | Zeiger darauf halten | I erklärt, was unter dem Zielkreuz liegt. Knöpfe erklären sich, sobald sie mit Tab erreicht sind | Lange drücken oder unten auf den Namen tippen |
| Zur Burg springen | Knopf „Burg“, bei offener Zone Karte > „Burg“ | C | Knopf „Burg“, bei offener Zone Karte > „Burg“ |
| Übersichtskarte (auf/zu) | Knopf „Karte“ | K | Knopf „Karte“ |
| Pause (nur Einzelspieler) | Knopf „Pause“ | P | Knopf „Pause“ |
| Tempo (nur Einzelspieler) | Menü > „Langsam“, „Normal“, „Schnell“ | Komma langsamer, Punkt schneller | Menü > „Langsam“, „Normal“, „Schnell“ |
| Brief öffnen | Lasche anklicken | L | Lasche antippen |
| Siegstand ansehen (Task_17) | Lasche der Marktrechte anklicken, sie öffnet die Karte | K | nur am Computer gezeichnet |
| Menü | Knopf „Menü“ | M, schließen mit Esc | Knopf „Menü“ |
| Partie speichern oder verlassen (Task_17) | Menü > „Speichern“ oder „Partie verlassen“ | M, dann Tab und Eingabe | nur am Computer gezeichnet |
| Spielstand laden, sichern, löschen (Task_17) | Startseite > „Spielstand laden“, dann Knöpfe je Zeile | Tab und Eingabe, Esc schließt | nur am Computer gezeichnet |
| Karte bedienen | In das Bild klicken springt dorthin, Knöpfe daneben | Tab bis zum Kartenbild, dann Pfeiltasten und Eingabe. T, G, Q, E, C und 1 bis 3 gelten wie sonst | In das Bild tippen springt dorthin, Knöpfe daneben |
| Forschung öffnen und schließen | Knopf „Forschung“, oder Schreibstube wählen > „Forschung“ | N | Menü > „Forschung“, oder Schreibstube wählen > „Forschung“ |
| Forschung ansehen | Stufe anklicken | Pfeiltasten: links und rechts zur Stufe, auf und ab zum Weg oder zur Alternative | Stufe antippen |
| Forschung beginnen | Knopf mit dem Namen, etwa „Zollrecht erforschen“ | Eingabe auf der Stufe springt zu diesem Knopf, Eingabe dort beginnt | Knopf mit dem Namen, etwa „Zollrecht erforschen“ |
| Partieende | Knopf „Noch eine Partie“ oder „Zur Startseite“ | Tab zum Knopf, dann Eingabe. Esc verlässt die Auswertung nicht | Knopf „Noch eine Partie“ oder „Zur Startseite“ |

### Feinheiten, die sonst falsch gebaut werden

- **Mauer:** Nach der Kachel liegt sofort ein 20 m langes Stück mit zwei Griffen auf der Karte. Nach dem Bauen setzt das nächste Stück am letzten Ende an. „Fertig“ beendet. Palisade und Weg funktionieren genauso. Es gibt keinen eigenen Zeichenmodus.
- **Vorschau am Handy:** Sie behält den Abstand zum Finger und springt beim Anfassen nicht. Die Greiffläche ist mindestens 44 x 44 px. Liegt sie außerhalb des Bildes, holt Antippen eines Bauplatzes sie zurück. Antippen baut nie; bezahlt wird nur mit dem Knopf.
- **„Mehrere“ endet** nach einem Rahmen mit mindestens einem Trupp, durch erneutes Drücken oder mit dem Kreuz. Ein leerer Rahmen beendet nichts.
- **Eigene Mauer bei gewähltem Trupp (Touch):** Antippen schickt den Trupp hinauf. Wer die Mauer selbst wählen will, hebt zuerst die Truppauswahl auf. Andere eigene Gebäude werden gewählt; sind Pioniere dabei und ist das Gebäude beschädigt oder im Bau, arbeiten sie dort. Eingabe am Zielkreuz tut dasselbe: Eine eigene Mauer wählst du mit Esc, dann Eingabe.
- **Befehle in der Pause** sind erlaubt und wirken beim Fortsetzen. Das hilft auf dem Handy.
- **Menü** hält die Partie im Einzelspieler an und stellt danach den vorherigen Zustand her. Online läuft sie weiter; das Menü sagt das. „Pause“, Tempo und „Speichern“ fehlen online ganz. Aufbau und Texte: 4.6.
- **Hochformat:** Einzelspieler hält an, online läuft die Partie weiter. Drei Fassungen des Satzes: 4.5.
- **Karte, Forschung, Partieende:** Tab-Reihenfolge und Fokus stehen in 2.6.

## 2. Beleg: keine Doppelbelegung

### 2.1 Zustände

Es gilt immer genau **ein** Zustand.

| Kürzel | Zustand | Untere Zone |
|---|---|---|
| Z0 | Ruhe, nichts gewählt | zu |
| Z1 | Bauauswahl, Kacheln offen | Bauen |
| Z2 | Bauvorschau eines Gebäudes | Bauen |
| Z3 | Mauer, Palisade oder Weg ziehen | Bauen |
| Z4 | Gebäude gewählt | Gebäude |
| Z5 | Trupp gewählt | Trupp |
| Z6 | „Mehrere“ eingeschaltet | bleibt, wie sie war (zu oder Trupp) |
| Z7 | Festes Fenster: Menü oder Rückfrage | verdeckt, nicht bedienbar |
| Z8 | Forschung offen, die Partie läuft weiter **[Annahme]** | verdeckt, nicht bedienbar |
| Z9 | Partieende, Auswertung offen, die Partie steht | verdeckt, nicht bedienbar |

**Auflagen** (Karte, Brief, aufgeklappte Meldung, Gruppenwahl, Erklärung) sind keine Zustände. Höchstens eine ist offen, eine neue ersetzt die alte. Berührungen auf einer Auflage gehören nur ihr, daneben gilt der Zustand unverändert. Ausnahme ist Abbrechen, siehe 2.4.

**Fokus** ist die zweite Achse: *Welt* oder *Oberfläche*. Nur Eingabe, Leertaste und Pfeiltasten hängen davon ab. Kachel wählen setzt den Fokus in die Welt. Tab wechselt zwischen Welt und Knöpfen, die Welt ist ein einzelner Halt.

**Erstes Tab nach dem Öffnen einer Zone** (vom Agenten entschieden, Auftrag vom 2026-12-25): Es führt aus der Welt direkt in die Zone, beim Bauen auf die zuletzt gewählte Kachel, sonst auf das erste Gebäude („Weg“ davor erreicht Umschalt + Tab), bei Gebäude und Trupp auf den ersten Knopf der Tafel, in der Tafel „Belagerung“ auf die erste Kachel (Leiter oder Steine). Das gilt auch nach jedem Bau. Danach gilt wieder die übliche Reihenfolge ab der Kopfzeile.

**Fokus im Brief:** L oder die Lasche öffnet den Brief und setzt den Fokus auf seine Überschrift; danach folgen Kreuz, „Fehde annehmen“, „Weiden abtreten“. Der Brief steht in der Reihenfolge vor den unteren Knöpfen. Schließen gibt den Fokus an die Lasche zurück, wenn er von dort kam, sonst an die Welt. Öffnet sich der Brief beim Eintreffen von selbst, bleibt der Fokus, wo er ist, und ein Vorleseprogramm sagt ihn an (vom Agenten entschieden (Auftrag vom 2026-12-25)).

### 2.2 Tasten (Fokus Welt)

Belegung über die **physische Taste** (`KeyboardEvent.code`), nicht über das Zeichen. „–“ heißt: ohne Wirkung.

<!-- KEYS -->
| Taste | code | Z0 | Z1 | Z2 | Z3 | Z4 | Z5 | Z6 | Z7 | Z8 | Z9 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| W A S D | KeyW KeyA KeyS KeyD | Karte schieben | Karte schieben | Karte schieben | Karte schieben | Karte schieben | Karte schieben | Karte schieben | – | – | – |
| Q | KeyQ | links drehen | links drehen | links drehen | links drehen | links drehen | links drehen | links drehen | – | – | – |
| E | KeyE | rechts drehen | rechts drehen | rechts drehen | rechts drehen | rechts drehen | rechts drehen | rechts drehen | – | – | – |
| T | KeyT | näher | näher | näher | näher | näher | näher | näher | – | – | – |
| G | KeyG | weiter weg | weiter weg | weiter weg | weiter weg | weiter weg | weiter weg | weiter weg | – | – | – |
| Pfeile | ArrowUp ArrowDown ArrowLeft ArrowRight | Zielkreuz bewegen | Zielkreuz bewegen | Vorschau bewegen | Mauerende bewegen | Zielkreuz bewegen | Zielkreuz bewegen | Zielkreuz bewegen | – | – | – |
| Umschalt + Pfeile | Shift+Arrow | Rahmen wählen | Rahmen wählen | – | – | Rahmen wählen | Rahmen wählen | Rahmen hinzufügen | – | – | – |
| Eingabe | Enter | am Zielkreuz wählen | am Zielkreuz wählen | Gebäude bauen | Mauer bauen | am Zielkreuz wählen | wie Antippen am Zielkreuz | Trupp dazu oder weg | – | – | – |
| Umschalt + Eingabe | Shift+Enter | – | – | – | – | – | Trupp dazu oder weg | – | – | – | – |
| 1 2 3 | Digit1 Digit2 Digit3 | Gruppe abrufen | Gruppe abrufen | – | – | Gruppe abrufen | Gruppe abrufen | Gruppe abrufen | – | – | – |
| Umschalt + 1 2 3 | Shift+Digit1 Shift+Digit2 Shift+Digit3 | – | – | – | – | – | Gruppe merken | Gruppe merken | – | – | – |
| B | KeyB | Bauen öffnen | Bauen schließen | – | – | Bauen öffnen | Bauen öffnen | Bauen öffnen | – | – | – |
| R | KeyR | – | – | Vorschau drehen | Mauerende wechseln | Torstellung wechseln (nur Tor) | Belagerung auf und zu, in der Vorschau weiterschalten | wie Z5, nur mit gewähltem Trupp | – | – | – |
| F | KeyF | – | – | – | – | – | nächste Formation | nächste Formation | – | – | – |
| H | KeyH | – | – | – | – | – | Halten an/aus | Halten an/aus | – | – | – |
| X | KeyX | – | – | – | – | – | Rückzug | Rückzug | – | – | – |
| U | KeyU | – | – | – | – | – | Auffüllen an/aus | Auffüllen an/aus | – | – | – |
| J | KeyJ | – | – | – | – | – | Zusammenlegen | Zusammenlegen | – | – | – |
| O | KeyO | – | – | – | – | Vorrang an/aus | – | – | – | – | – |
| Entf | Delete | – | – | – | – | Abriss anfragen | Entlassen anfragen | Entlassen anfragen | – | – | – |
| V | KeyV | Mehrere an | – | – | – | – | Mehrere an | Mehrere aus | – | – | – |
| I | KeyI | Erklärung | Erklärung | Erklärung | Erklärung | Erklärung | Erklärung | Erklärung | – | – | – |
| C | KeyC | zur Burg | zur Burg | zur Burg | zur Burg | zur Burg | zur Burg | zur Burg | – | – | – |
| K | KeyK | Karte auf/zu | Karte auf/zu | Karte auf/zu | Karte auf/zu | Karte auf/zu | Karte auf/zu | Karte auf/zu | – | – | – |
| L | KeyL | Brief auf/zu | Brief auf/zu | Brief auf/zu | Brief auf/zu | Brief auf/zu | Brief auf/zu | Brief auf/zu | – | – | – |
| N | KeyN | Forschung öffnen | Forschung öffnen | – | – | Forschung öffnen | Forschung öffnen | Forschung öffnen | – | Forschung schließen | – |
| M | KeyM | Menü öffnen | Menü öffnen | Menü öffnen | Menü öffnen | Menü öffnen | Menü öffnen | Menü öffnen | – | Menü öffnen | – |
| P | KeyP | Pause an/aus | Pause an/aus | Pause an/aus | Pause an/aus | Pause an/aus | Pause an/aus | Pause an/aus | – | Pause an/aus | – |
| Komma | Comma | langsamer | langsamer | langsamer | langsamer | langsamer | langsamer | langsamer | – | langsamer | – |
| Punkt | Period | schneller | schneller | schneller | schneller | schneller | schneller | schneller | – | schneller | – |
| Esc, Rücktaste | Escape Backspace | – | Bauen schließen | zur Bauauswahl | zur Bauauswahl | Auswahl aufheben | Auswahl aufheben | Mehrere aus | Fenster schließen | Forschung schließen | – |
<!-- /KEYS -->

Beleg: Jeder `code` steht in genau einer Zeile, je Zelle steht eine Wirkung. `KeyN` war vorher frei. Umschalttasten bilden nur bei Pfeilen, Eingabe und Ziffern eine eigene Belegung; sonst wird Umschalt ignoriert. „An/aus“ ist ein Schalter, dessen Stand sichtbar ist.

**R am Tor** (vom Agenten entschieden, Auftrag vom 2026-12-25): In Z4 war R frei. Es wirkt nur bei gewähltem Tor, sonst geschieht nichts. Es gehört zur änderbaren Aktion „Drehen“, eine neue Zeile in den Einstellungen gibt es nicht. Beim Setzen von Tor und Turm (Z2) hat R keine Wirkung, das Mauerstück gibt die Richtung vor.

**R beim Trupp** (vom Agenten entschieden (Auftrag vom 2026-12-25)): In Z5 und Z6 war R frei. Es öffnet und schließt die Tafel „Belagerung“ und schaltet in der Vorschau zum nächsten Gerät oder Wurf. Auch das gehört zur änderbaren Aktion „Drehen“, es gibt keine neue Zeile in den Einstellungen. Reiter haben den Knopf nicht, R tut dort nichts.

„Wie Antippen am Zielkreuz“ (Z5) folgt der Zielregel in 2.3.

**Z8 und Z9:** Beide haben keinen Fokus Welt. Die Pfeiltasten, Eingabe, Leertaste und Tab gehören dort dem Fenster und sind in 2.6 beschrieben, darum steht in der Tabelle „–“. N öffnet die Forschung und hebt eine Auswahl von Trupp oder Gebäude nicht auf; nach dem Schließen gilt wieder der Zustand davor. „Mehrere“ und Bauauswahl enden dabei. In Z2 und Z3 bleibt N ohne Wirkung und der Knopf nennt den Grund: „Beende zuerst den Bau.“ Ohne Schreibstube öffnet N die Übersicht trotzdem, das Erforschen ist dann gesperrt.

**M in der Forschung (Z8):** Das Menü legt sich über die Forschung. Schließen führt in die Forschung zurück.

**Z6:** F, H, X, U, J und Entf wirken wie die sichtbaren Knöpfe in Z5 und nur, wenn ein Trupp gewählt ist; ohne Trupp geschieht nichts. „Mehrere“ bleibt dabei an. B öffnet Bauen und beendet „Mehrere“.

**Fokus Oberfläche:** Tab, Umschalt + Tab, Eingabe, Leertaste und Pfeile gehören dem fokussierten Bedienelement. Buchstaben, Ziffern, Entf und Abbrechen wirken wie in der Tabelle. In Textfeldern sind alle Spielkürzel aus. In Z7, Z8 und Z9 bleibt der Fokus im Fenster. Die Leertaste hat in der Welt keine Funktion, damit sie nicht zugleich „Pause“ und „Knopf drücken“ bedeutet.

### 2.3 Gesten und Maus in der Spielwelt

Eine Geste ist bestimmt durch Zustand, Bewegung und **das, worauf sie beginnt**.

| Eingabe | beginnt auf | Z0, Z1, Z4 | Z2 | Z3 | Z5 | Z6 |
|---|---|---|---|---|---|---|
| Touch: antippen | Boden | Z0, Z1: nichts; Z4: Auswahl aufheben | Vorschau dorthin setzen | aktives Ende dorthin setzen | dorthin bewegen | nichts |
| Touch: antippen | eigener Trupp | wählen | wie Boden | wie Boden | diesen statt des bisherigen wählen | dazu oder weg |
| Touch: antippen | eigenes Gebäude | wählen | wie Boden | wie Boden | wählen | nichts |
| Touch: antippen | eigene Mauer, Turm | wählen | wie Boden | wie Boden | hinaufgehen | nichts |
| Touch: antippen | Gegner | Erklärung | wie Boden | wie Boden | angreifen | nichts |
| Touch: ein Finger zieht | Vorschau, Mauergriff | gibt es nicht | Vorschau ziehen | Ende ziehen | gibt es nicht | gibt es nicht |
| Touch: ein Finger zieht | alles andere | Karte schieben | Karte schieben | Karte schieben | Karte schieben | Rahmen ziehen |
| Touch: zwei Finger | überall | Kamera | Kamera | Kamera | Kamera | Kamera |
| Touch: lange drücken | überall | Erklärung | Erklärung | Erklärung | Erklärung | Erklärung |
| Maus: Linksklick | Trupp, Gebäude, Mauer | wählen | bauen | Ende setzen | wählen | dazu oder weg (nur Trupps) |
| Maus: Linksklick | Boden | Z0, Z1: nichts; Z4: Auswahl aufheben | bauen | Ende setzen | Auswahl aufheben | nichts |
| Maus: Linksklick | Gegner | Erklärung | bauen | Ende setzen | Erklärung | nichts |
| Maus: Umschalt + Linksklick | eigener Trupp | wählen | bauen | Ende setzen | dazu oder weg | dazu oder weg |
| Maus: links ziehen | Mauergriff | gibt es nicht | gibt es nicht | Ende ziehen | gibt es nicht | gibt es nicht |
| Maus: links ziehen | alles andere | Rahmen wählen | nichts | nichts | Rahmen wählen | Rahmen hinzufügen |
| Maus: Rechtsklick | Boden, eigene Mauer | nichts | nichts | nichts | bewegen | nichts |
| Maus: Rechtsklick | Gegner | nichts | nichts | nichts | angreifen | nichts |
| Maus: mittlere Taste ziehen | überall | Karte schieben | Karte schieben | Karte schieben | Karte schieben | Karte schieben |
| Maus: Umschalt + mittlere Taste ziehen | überall | drehen | drehen | drehen | drehen | drehen |
| Maus: Zeiger ruht | überall | Erklärung | nichts | nichts | Erklärung | Erklärung |
| Maus: Rad | überall | zoomen | zoomen | zoomen | zoomen | zoomen |

Z7, Z8 und Z9: Die Welt nimmt keine Eingaben an.

**Ehrliche Einschränkung:** In Z2 und Z3 hat „ein Finger zieht“ zwei Wirkungen, je nachdem, ob der Finger auf der Vorschau beginnt. Das verlangt der Auftrag so (Vorschau mit dem Finger schieben). Eindeutig wird es durch den sichtbaren Griff, und Antippen ist der Weg ohne Ziehen.

**Bewegungen sauber trennen** (Startwerte, am Gerät zu prüfen):

- Antippen: unter 500 ms und unter 12 px Weg (Maus 6 px). Ziehen: ab 12 px. Lange drücken: ab 500 ms ohne Ziehen; Loslassen löst danach nichts aus.
- Kommt ein zweiter Finger dazu, endet die Ein-Finger-Geste ohne Befehl. Ein angefangener Rahmen verfällt, eine Vorschau bleibt, wo sie ist. Erst wenn alle Finger weg sind, zählt die nächste Berührung.
- Zwei Finger: Zoom sofort, Drehen erst ab 15 Grad, damit Zoomen nicht verdreht. Die Mitte beider Finger nimmt die Karte mit.
- Beginnt eine Berührung auf Leiste, Zone oder Auflage, erreicht sie die Welt nie. Seitliches Wischen in den Kacheln schiebt also nur Kacheln.
- Stift zählt als Touch. Entscheidend ist `pointerType` je Eingabe, nicht das Gerät.

### 2.4 Abbrechen, immer das Oberste

Esc und Rücktaste folgen dieser Reihenfolge, je Druck ein Schritt: 1. Erklärung, 2. offene Auflage (Brief wird zur Lasche, das heißt „Später antworten“), 3. Wirkung des Zustands aus 2.2. In Ruhe passiert nichts. Beim Partieende (Z9) auch nicht, damit ein Druck aus dem Gefecht die Auswertung nicht wegwirft. Das Kreuz sitzt an dem Teil, den es schließt.

### 2.5 Browser und deutsche Tastatur

- **Strg, Alt, Cmd:** Ist eine davon gedrückt, reagiert das Spiel nicht und lässt dem Browser alles. Strg + W, T, N und oft Strg + 1 bis 8 kann eine Seite nicht zuverlässig abfangen; deshalb merkt Umschalt + Ziffer die Gruppe. Alt + D, Alt + Pfeil bleiben ebenfalls frei.
- **Funktionstasten** bleiben unbenutzt (F1, F3, F5, F6, F10, F11, F12). **Schrägstrich und Apostroph** auch, sie öffnen in Firefox die Schnellsuche.
- **Unterschied QWERTZ/QWERTY:** Y und Z sind vertauscht, Umlaute, ß, Plus und Minus liegen anders. Keine dieser Tasten ist belegt. Alle verwendeten Buchstaben, Ziffern, Komma und Punkt liegen auf beiden gleich, die Beschriftung stimmt also ohne Umrechnung.
- **Warum `code`:** Umschalt + 2 liefert deutsch ein Anführungszeichen, `code` bleibt `Digit2`. Auf anderen Belegungen (etwa AZERTY) stimmen dann die Orte, aber nicht die Beschriftung; dort Tasten in den Einstellungen anzeigen und änderbar machen (Task 06).
- **Vollbild:** Esc verlässt zuerst das Vollbild, das lässt sich nicht überall verhindern. Darum ist die Rücktaste gleichwertig.
- **Laptop ohne mittlere Taste:** W A S D, Q und E oder die Übersichtskarte. Spreizen auf dem Touchpad kommt als Strg + Rad an und soll in der Welt zoomen, das ist die einzige Ausnahme von der Strg-Regel.
- **In der Welt unterdrücken:** Kontextmenü, Auto-Scrollen der mittleren Taste, Scrollen durch Pfeile und Leertaste, Browser-Zoom per Finger (`touch-action: none`).
- **Android-Zurück** soll wie Abbrechen wirken und die Partie nie ohne Rückfrage verlassen. Machbarkeit prüft Task 06. Die 24 px am Rand halten Abstand zur Systemgeste.
- **Umbelegen (Task 06):** Die Einstellung lehnt eine Taste ab, die im selben Zustand schon belegt ist, und nennt die Aktion. Ein Schalter „Tastenkürzel aus“ hilft bei Vorlese- und Spracheingabe. Regeln: 2.7.
- **Wiederholung beim Halten** gilt nur für W A S D, Q, E, T, G und Pfeile.

### 2.6 Tastaturwege für Karte, Forschung und Partieende

**Karte (Auflage, Zustand bleibt):**

- K oder der Knopf öffnet sie und setzt den Fokus auf die Überschrift. Reihenfolge: Kartenbild, „Näher“, „Weiter weg“, „Links drehen“, „Rechts drehen“, „Burg“, „1“, „2“, „3“, Kreuz.
- Das Kartenbild ist ein einzelner Halt. Pfeiltasten bewegen darin eine Marke, Eingabe springt dorthin, die Karte bleibt offen. Umschalt + Pfeil und Umschalt + Eingabe haben im Kartenbild keine Wirkung.
- W A S D, T, G, Q, E, C, 1 bis 3 wirken weiter wie in 2.2, weil sie dieselben Befehle auslösen wie die Knöpfe. In Z2 und Z3 sind die Gruppen gesperrt.
- K, Esc oder das Kreuz schließen. Der Fokus geht an den Knopf „Karte“ zurück, wenn er von dort kam, sonst an die Welt.

**Forschung (Z8):**

- N, der Knopf „Forschung“ oder der gleichnamige Knopf der Schreibstube öffnet sie. Der Fokus steht auf der Stufe, die als Nächstes ansteht: auf der laufenden, sonst mit Einführung auf der Schmiedekunst, zu der sie führt (vom Agenten entschieden, Auftrag vom 2026-12-25), sonst auf der ersten möglichen.
- Die drei Wege sind zusammen ein einzelner Tab-Halt. Links und rechts gehen eine Stufe weiter, auf und ab zum nächsten Eintrag in derselben Stufe, also erst zur Alternative, dann zum nächsten Weg. Der Fokus zeigt sofort die Vorschau.
- Eingabe auf einer Stufe beginnt nichts, sie springt nur zum Knopf der Vorschau. Erst Eingabe auf diesem Knopf gibt Münzen aus. So kostet kein einzelner Tastendruck etwas. Eine gehaltene Eingabetaste zählt als ein Druck.
- Tab-Reihenfolge am Desktop: Wege, Knopf der Vorschau, Kreuz, danach die Kopfzeile mit Vorräten, „Pause“ und „Menü“, dann wieder die Wege. Auf dem Handy: Reiter der Wege (ein Halt), Stufen (ein Halt), Erklärung (scrollt), Knopf, „Pause“, Kreuz. Gesperrte Stufen bleiben erreichbar und nennen den Grund.
- P, M, Komma und Punkt wirken weiter, damit du beim Lesen anhalten kannst. Auf dem Handy steht dafür „Pause“ im Kopf des Fensters. N, Esc, Rücktaste oder das Kreuz schließen.
- **Seit Task_18, vom Agenten entschieden (Auftrag vom 2026-12-25):** Läuft eine Forschung, hat die Vorschau keinen Knopf; Eingabe auf einer Stufe lässt den Fokus dann dort. Gesperrte Knöpfe bleiben mit Tab erreichbar (`aria-disabled`) und nennen den Grund. Sind Partieende (Z9) oder ein Fenster (Z7) offen, öffnet N nichts. Tafeln `DeskResearch*`.
- **Fehdebrief über der Forschung, vom Agenten entschieden (Auftrag vom 2026-12-25):** Er öffnet sich nicht von selbst. Rechts neben dem Titel erscheint seine Lasche mit der Frist, dazu einmal die Meldung „Ein Fehdebrief von Sturmhut ist da.“ Klick oder Eingabe auf der Lasche schließt die Forschung und öffnet den Brief. L wirkt in Z8 nicht, darum nennt die Lasche hier keine Taste. In der Tab-Reihenfolge stehen Lasche und Meldung vor den Wegen.

**Partieende (Z9):**

- Öffnet sich von selbst. Der Fokus steht auf der Überschrift, nicht auf einem Knopf. Eingabe und Leertaste aus dem Gefecht lösen also nichts aus, gehaltene Tasten werden verworfen.
- Tab-Reihenfolge: „Noch eine Partie“, „Zur Startseite“. Eingabe oder Leertaste drückt den Knopf.
- Es gibt kein Kreuz und keine Buchstabentaste. Verlassen geht nur über einen beschrifteten Knopf.

**Menü (Z7):**

- Der Fokus steht auf der Überschrift. Tab-Reihenfolge wie auf der Tafel, „Fortsetzen“ zuerst. Esc wirkt wie „Fortsetzen“.

**Hauswahl auf der Startseite, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskStartHouses` und `DeskStartDrawn`, Texte in `SCREENS.md` 20.

- Klick, Leertaste oder Eingabe wählt ein Haus. Tab-Reihenfolge: Hauptknopf, Schwierigkeit, Startwert, "Dein Haus", "Gegner", kleine Knöpfe. Der Fokus steht zuerst auf dem Hauptknopf.
- Wer das Haus seines Gegners nimmt, bekommt einen zugelosten Gegner. Gelost wird erst beim Start, bei "Noch eine Partie" von neuem.
- Der Browser merkt sich beide Häuser zusammen mit Schwierigkeit und Einführung.

**Eine vollständige Partie, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln und Texte in `SCREENS.md` 22.

- **Lasche der Marktrechte:** in der Tab-Reihenfolge nach dem Fehdebrief. Klick, Eingabe oder K öffnet die Karte, der Fokus steht auf deren Überschrift. Beim Schließen kehrt er zur Lasche zurück, wenn er von dort kam. Solange die Karte offen ist, fehlt die Lasche.
- **Startseite:** Tab-Reihenfolge Hauptknopf, „Partie fortsetzen“, Schwierigkeit, Startwert, „Dein Haus“, „Gegner“, „Karte“, kleine Knöpfe.
- **„Spielstände“ (Z7):** Fokus auf der Überschrift, dann je Zeile „Laden“, „Als Datei sichern“, „Löschen“, danach „Datei laden“ und „Fertig“. Gesperrtes „Laden“ bleibt erreichbar. Esc schließt, der Fokus steht wieder auf „Spielstand laden“.
- **Rückfragen:** Der Fokus steht auf dem Knopf, der nichts zerstört: „Behalten“ beim Löschen, „Speichern und verlassen“ beim Verlassen, „Als Datei sichern“, wenn das Speichern versagt. Esc bricht immer ab.
- **Nachrechnen:** Esc oder „Abbrechen“ führt zur Startseite zurück.

### 2.7 Tastenbelegung ändern

**Vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskSettings*` und `SettingsStates`, Texte in `SCREENS.md` 13.

- **Ort:** Menü > „Einstellungen“ und Startseite > „Einstellungen“. Festes Fenster (Z7), gleich aufgebaut. „Fertig“ oder Esc führt dorthin zurück, der Fokus steht wieder auf dem Knopf „Einstellungen“.
- **Änderbar** sind die 30 Aktionen auf der Tafel. **Fest** bleiben Pfeiltasten, Eingabe, Rücktaste, Esc, Tab und Umschalt; auch die Leertaste ist nicht belegbar.
- **Aufnehmen:** Klick oder Eingabe auf einer Zeile, dann die Taste. Gespeichert wird sofort und nach `code`. Esc, Tab, ein Klick daneben oder das Verlassen des Browserfensters brechen ab und lassen die alte Taste stehen; Tab geht dabei wie üblich weiter. Die Taste, mit der die Aufnahme begann, zählt nicht. Wer die bisherige Taste drückt, beendet die Aufnahme ohne Änderung.
- **Abgelehnt** wird eine Taste, die in mindestens einem gemeinsamen Zustand aus 2.2 schon wirkt. Das Fenster nennt die Aktion, die Aufnahme läuft weiter. Es wird nie getauscht oder überschrieben. „Abreißen“ und „Entlassen“ dürfen beide auf Entf liegen, weil Z4 und Z5 nie zugleich gelten.
- **Nicht möglich** sind F1 bis F12 sowie die Tasten `Slash`, `Quote` und `NumpadDivide` (2.5). „Gehört dem Browser“ steht dort nur, wenn die Taste wirklich Schrägstrich oder Apostroph schreibt. Auf der deutschen Tastatur sind es - und Ä, dann heißt es „Diese Taste lässt sich nicht belegen.“ Strg, Alt und Cmd beachtet die Aufnahme nicht und lässt sie dem Browser.
- **Gruppen:** Eine Zeile gilt für Abrufen und, mit Umschalt, für Merken.
- **Zurücksetzen:** Der Knopf neben einer geänderten Taste stellt den Standard her, aber nur, wenn dieser frei ist. „Alle zurücksetzen“ fragt nicht nach, dafür lässt es sich bis zur nächsten Änderung oder bis zum Schließen widerrufen.
- **„Tastenkürzel aus“:** Alle änderbaren Tasten ruhen, die festen wirken weiter. Tastenzeichen und `aria-keyshortcuts` verschwinden überall, außer Esc und Eingabe. Die Zeilen sind gesperrt, eigene Tasten bleiben gespeichert.
- **Beschriftung:** Tastenzeichen, Erklärungen und Hilfstexte zeigen immer die gewählte Taste. Kennt der Browser das Tastaturlayout, zeigt er dessen Zeichen, sonst gilt die deutsche Beschriftung.
- **Neue Aktionen späterer Tasks:** Ist ihre Standardtaste durch eine eigene Wahl belegt, behält die Wahl Vorrang und die neue Aktion steht auf „Keine“. „Forschung öffnen“ (N) steht seit Task_18 unter „Karte“ nach der Übersichtskarte, weil bei 1280 x 720 nur dort eine Zeile Platz hat (vom Agenten entschieden, Auftrag vom 2026-12-25); die übrigen Bedienungen der Stufen haben keine eigene Taste.
- **Tastaturweg:** Fokus zuerst auf der Überschrift, dann Schalter, Zeilen spaltenweise (nach einer geänderten Zeile ihr Zurücksetzen), „Alle zurücksetzen“, „Fertig“. Gesperrte Zeilen bleiben erreichbar. Nach dem Aufnehmen bleibt der Fokus auf der Zeile, nach dem Zurücksetzen ebenso.
- **Reiter (Task_17):** „Tasten“, „Ton“, „Grafik“ sind ein einzelner Tab-Halt nach der Überschrift. Pfeil links und rechts wechseln sofort. Eine laufende Aufnahme endet dabei ohne Änderung. Die Stufen der Grafik sind ebenfalls ein Halt, Pfeiltasten wählen.

## 3. Bildschirm und die vier unteren Zonen

Maße für 800 x 360. Nutzbare Breite 752 px (je 24 px Rand). Knöpfe mindestens 48 px hoch, Abstand 8 px.

### 3.0 Feste Teile

- **Oben links:** ResourceBar. Ihr Rahmen `.az-res-wrap` muss **mindestens 600 px breit** sein, sonst springt sie in zwei Reihen (102 px). Deshalb passt die Zeit nicht in dieselbe Reihe.
- **Oben rechts:** „Pause“ und „Menü“ (Icon-Knöpfe, je 48 x 46 px in der 47 px hohen Leiste, `aria-label`). Angehalten heißt der Knopf „Fortsetzen“.
- **Darunter rechts:** „Sommer, 16:20“ als ruhiger Text, kein Knopf.
- **Darunter links:** Lasche „Fehdebrief: noch 3 Tage“. Daneben höchstens eine Meldung, bei offener Zone nur als Knopf mit Briefzeichen, 48 x 48 px. Aufgeklappt ist die Meldung höchstens 384 px breit und endet vor der Zeit.
- **Karte (Auflage rechts, über der Zone):** Übersichtsbild, „Näher“, „Weiter weg“, „Links drehen“, „Rechts drehen“, „Burg“, die gemerkten Gruppen „1“, „2“, „3“, Kreuz. Darunter der Stand der Marktrechte. Bild antippen springt dorthin. In Z2 und Z3 sind die Gruppen gesperrt: „Beende zuerst den Bau.“
- **Karte bei offener Zone im niedrigen Fenster** (vom Agenten entschieden, Auftrag vom 2026-12-25): Unter 940 px Höhe entfällt der Satz unter dem Bild, und das Bild wird so weit kleiner, dass die Karte über der Tafel endet. In Ruhe bleibt sie wie abgenommen.
- **„Karte“ ist in jedem Zustand erreichbar:** in Ruhe unten rechts, bei offener Zone als Knopf mit Kartenzeichen (48 x 48 px) links neben der Zeit.
- **Offene Auflage:** Solange eine Auflage offen ist, entfällt die Hinweiszeile über der Zone. Verdeckt die Auflage den gewählten Trupp oder das gewählte Gebäude, schiebt die Kamera das Ziel in die freie Fläche daneben und beim Schließen zurück, sofern du die Karte inzwischen nicht selbst bewegt hast. Tafel: `PhoneLetterTroops`.
- **Ausnahme bei der freien Welt (vom Nutzer ausdrücklich abgenommen):** Die Vorgabe 65 % in Ruhe und 55 % bei offener Zone gilt nicht, solange du Karte oder Fehdebrief kurz öffnest. Gemessen bei 360 und 300 px Höhe: Brief 52,6 und 51,1 %, Brief bei gewähltem Trupp 39,1 und 39,1 %, Karte 36,1 und 32,0 %. Jede Auflage schließt mit einem Tipp.
- **Auswahlmarkierung:** für Trupps und Gebäude dieselbe Linie am Boden, heller Kalkton, etwa 3 bis 4 px breit, mit feinem dunklem Rand.
- **Niedriger Bildschirm (bis 340 px Höhe):** Zonen 60 px hoch, die Hinweiszeile entfällt, die Bauauswahl zeigt Name und Preis ohne Bild.

Gesperrte Knöpfe bleiben sichtbar, tragen `aria-disabled="true"` und nennen beim Antippen den Grund.

### 3.1 Zone „zu“ (Z0)

Keine durchgehende Tafel, nur Knöpfe über der Welt.

| Nr. | Ort | Element | Art | Gesperrt, Grund |
|---|---|---|---|---|
| 1 | links | „Bauen“ | Hauptknopf mit Icon | nie |
| 2 | links | „1“, „2“, „3“ mit Truppenzeichen | je Gruppe ein Knopf, nur wenn gemerkt; `aria-label` „Gruppe 1, Ritter zu Fuß“ | nie; aufgeriebene Gruppen verschwinden |
| 3 | rechts | „Mehrere“ | Schalter (`aria-pressed`) | „Du hast noch keinen Trupp.“ |
| 4 | rechts | „Karte“ | Icon und Wort | nie |
| 5 | rechts | „Burg“ | Icon und Wort | „Deine Marktburg ist gefallen.“ (nur Zuschauen nach Niederlage) |

Bei „Mehrere“ steht über den Knöpfen: „Rahmen ziehen oder Trupps antippen.“

### 3.2 Zone „Bauen“

**Schritt 1, Auswahl (Z1), 87 px hoch:** BuildBar randlos am unteren Rand, mit Kreuz statt Aufklappknopf. Tafel: `PhoneBuildPick`.

| Nr. | Element | Gesperrt, Grund |
|---|---|---|
| 1 | Auswahlfeld „Alle“, „Versorgung“, „Handwerk“, „Handel“, „Verteidigung“ | nie |
| 2 | „Holzfäller“, 20 Holz | siehe unten |
| 3 | „Fischer“, 30 Holz | |
| 4 | „Wassermühle“, 80 Holz, 40 Stein | |
| 5 | „Schenke“, 70 Holz | |
| 6 | „Schmiede“ | **gesperrt:** „Noch nicht erforscht“ |
| 7 | „Mauer“, 140 Stein | **gesperrt:** „Es fehlen 22 Stein“ |
| 8 | Kreuz, `aria-label` „Bauen schließen“ | nie |

Weitere Gebäude folgen in ihrer Kategorie, etwa die Schreibstube. Ein Pfeil rechts neben den Kacheln (`aria-label` „Weitere Gebäude zeigen“) zeigt, dass es weitergeht, und blättert; die Kategorie führt ohne Wischen hin. Mögliche Gründe: „Es fehlen [Menge] [Ware]“, „Noch nicht erforscht“, „Davon gibt es nur eine“ (Marktburg).

**Forschung am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskScribeBuild`, `DeskMoat`, `DeskWard`. Die Schreibstube steht in „Handwerk“, nur in Partien mit Forschung. Wassergraben und Zwinger stehen nach ihrer Stufe in „Verteidigung“ hinter dem Nebentor und werden gezogen wie die Mauer (Z3). Nach der Wechselstube steht rechts in der Zeile der Rubriken der Schalter „Fehlendes mit Münzen bezahlen“ (`aria-pressed`, anfangs aus); er folgt im Fokus auf die Rubriken. Ist er an, nennt die Vorschau den Aufpreis.

**Schritt 2, Vorschau (Z2):** ersetzt die Kacheln in derselben Zone. Beim Öffnen hält die Kamera die ganze Vorschau samt Grundfläche zwischen Kopfband und Zone, auch bei 300 px Höhe.

| Nr. | Element | Gesperrt, Grund |
|---|---|---|
| 1 | Namensfeld „Wassermühle“, Kosten „80 Holz, 40 Stein“; öffnet die Erklärung | nie |
| 2 | Lagehinweis: „Guter Platz, die Strömung reicht.“ Mit Erfolgs- oder Fehlerzeichen, nie nur Farbe | Anzeige |
| 3 | „Drehen“ | nie |
| 4 | „Abbrechen“ (Nebenknopf, zurück zur Auswahl) | nie |
| 5 | „Mühle bauen“ (Hauptknopf, ganz rechts am Daumen) | siehe Gründe |

Gründe für „bauen“: „Die Mühle braucht fließendes Wasser.“ / „Hier steht schon etwas.“ / „Der Boden ist zu steil.“ / „Kein Weg führt dorthin.“ / „Zu nah am Gegner.“ / „Es fehlen 12 Holz.“ Der Lagehinweis nennt denselben Grund.

**Mauer (Z3):** 1. Namensfeld „Mauer“, 2. „20 m, 140 Stein“ (läuft beim Ziehen mit), 3. „Ende wechseln“, 4. „Fertig“ (statt „Abbrechen“, weil schon Gebautes stehen bleibt), 5. „Mauer bauen“. Zusätzliche Gründe: „Es fehlen 22 Stein.“ / „Die Mauer kreuzt ein Gebäude.“ / „Hier braucht es ein Wassertor.“

**Strecke ziehen am Computer (Z3), vom Agenten entschieden (Auftrag vom 2026-12-25).** Gilt gemeinsam für Weg, Palisade und Mauer. Tafeln `DeskWay*` und `LineMarks`, Texte in `SCREENS.md` 14.

- **Griffe:** Ein Ende ist aktiv (großer blauer Griff mit Pfeilen), das andere ruht (kleiner heller Griff mit Punkt). Trefferfläche mindestens 44 px. Klick oder Ziehen am ruhenden Griff macht ihn aktiv.
- **Maus:** Linksklick auf den Boden setzt das aktive Ende. Ziehen daneben und Rechtsklick tun nichts. Zeiger auf einem Griff: gestrichelter Ring und Hand, beim Ziehen fester Ring.
- **Tasten:** Pfeile bewegen das aktive Ende um ein Feld (4 m), R wechselt das Ende, Eingabe baut, Esc oder Rücktaste beendet.
- **Fokus:** Nach der Wahl der Kachel liegt er auf dem aktiven Ende, nach R auf dem neuen und nach dem Bauen auf dem freien Ende des nächsten Stücks. Nach „Fertig“ kehrt er auf die Kachel zurück. Der rote Fokusring erscheint nur bei Tastaturbedienung.
- **Gesperrt:** Nur die gesperrten Felder sind rot schraffiert, auch durch Gebäude hindurch, dazu das Kreuzschild. Der Grund steht im Band, „bauen“ ist gesperrt. Eingabe baut dann nicht und lässt den Grund erneut vorlesen. Gesperrt ist „bauen“ auch den Augenblick, bis Länge und Preis zur neuen Strecke gehören, und statt der Zahlen steht so lange „…“; eine Eingabe wartet so lange.
- **Nach dem Bauen:** Das fertige Stück steht zwischen Pflöcken und Schnur, das nächste 20 m lange Stück schließt am letzten Ende in gleicher Richtung an. Es kostet nichts, bis du baust.
- **Gewählt:** Linksklick auf ein eigenes Stück öffnet die Tafel mit Länge und „Abreißen“ (Entf). Die Rückfrage hat den Fokus auf „Weg behalten“, Esc behält.

**Bauleiste mit 14 Kacheln am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskFolkTiles` und `DeskFolkBuild`, Texte in `SCREENS.md` 15.

- Reihenfolge: Weg, Wohnhaus, Holzfäller, Fischer, Garten, Käserei, Brunnen (Versorgung), Steinbruch, Eisengrube (Handwerk), Lagerhaus, Schenke, Festwiese (Handel), Waffenhaus, Wachturm (Verteidigung).
- Eine Kachel ist mindestens 92 px breit. Passen nicht alle hinein, rollt die Reihe seitlich; die angeschnittene letzte Kachel zeigt, dass es weitergeht. Die gewählte und die mit Tab erreichte Kachel rollen ganz ins Bild.
- Preise stehen als Zahl mit Warenzeichen, eine dritte Ware in der zweiten Zeile. Der volle Preis steht im `aria-label`.
- **Reichweite des Brunnens:** Beim Setzen und bei gewähltem Brunnen zeigt eine helle Linie am Boden die Reichweite (36 m). Jedes versorgte Haus trägt ein Eimerschild. Das Band nennt die Zahl der Häuser.

**Bauleiste mit 22 Kacheln am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskTradeTiles` und `DeskTradeBuild`, Texte in `SCREENS.md` 16. Kachelbreite, Rollen und Preise wie bei 14 Kacheln.

- Reihenfolge: Weg, Wohnhaus, Holzfäller, Fischer, Garten, Käserei, Kornfeld, Wassermühle, Backhaus, Brunnen (Versorgung), Steinbruch, Eisengrube, Flachsfeld, Weberei, Schmiede (Handwerk), Lagerhaus, Markt, Anlegestelle, Schenke, Festwiese (Handel), Waffenhaus, Wachturm (Verteidigung).
- „Alle“ rollt seitlich. Eine Rubrik zeigt nur ihre Gebäude, linksbündig, je 128 px breit.
- **Anlegestelle:** Beim Setzen zeigen helle Winkel auf dem Wasser, wohin das Floß fährt.

**Palisade, Mauer, Tor und Mauerturm am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskWallTiles`, `DeskWall`, `DeskWallBlocked`, `DeskWallRing`, `DeskWallGate`, `DeskWallTower`, Zustände in `WallMarks`, Zahlen und Texte in `SCREENS.md` 18.

- **Bauleiste mit 26 Kacheln:** „Verteidigung“ beginnt mit Palisade, Mauer, Tor, Mauerturm, dann Waffenhaus und Wachturm. Preis der Strecken „je 20 m“. Das Tor zeigt „ab 12 Holz“, das `aria-label` nennt beide Preise.
- **Ziehen (Z3):** Griffe, Tasten und Fokus wie beim Weg. Über dem Boden steht die Mauer durchscheinend in voller Höhe. Schräge Strecken brauchen mehr Stücke; Vorschau und Preis zeigen das sofort.
- **Tor und Turm setzen (Z2):** eine Kachel „Tor“ für beide Arten, das Stück darunter entscheidet über Stein- oder Palisadentor, Name und Preis im Band folgen. Die Vorschau beginnt auf dem nächsten Mauerstück, das passt, und rastet danach auf dem Stück unter dem Zeiger ein. Nach dem Setzen steht im Band „Das Tor ist im Bau.“, erst beim nächsten Stück kommt die Vorschau zurück. Kein „Drehen“. „Fertig“ (Esc) führt zur Auswahl zurück, nach dem Setzen bleibt die Kachel gewählt.
- **Warnung vor dem Einsperren:** Schließt die Strecke den letzten Weg hinaus, stehen Warnzeichen und Satz in Ocker im Band und das Zeichen über der Lücke. „Mauer bauen“ bleibt frei.
- **Reihenfolge der Gründe:** wie beim Weg, die Warnung erscheint nur, wenn nichts gesperrt ist.

### 3.3 Zone „Gebäude“ (Z4)

| Nr. | Element | Gesperrt, Grund |
|---|---|---|
| 1 | Namensfeld „Wassermühle“, darunter „Mahlt Korn zu Mehl“; öffnet die Erklärung | nie |
| 2 | Leistung „6 Mehl je Minute“, darunter „bei voller Besetzung 9“ | Anzeige |
| 3 | Arbeiter „2 von 3“, darunter „1 Arbeiter fehlt“ mit Warnzeichen | Anzeige |
| 4 | „Vorrang“, Schalter. An heißt: Dieses Gebäude bekommt Arbeiter zuerst | „Hier arbeitet niemand.“ (Mauer, Brunnen) |
| 5 | „Abreißen“ (Gefahr, 16 px Abstand zum Kreuz) | „Die Marktburg bleibt stehen.“ / „Das Gebäude brennt.“ |
| 6 | Kreuz, `aria-label` „Auswahl aufheben“ | nie |

Vorrang hat bewusst nur zwei Stufen. Rückfrage nach „Abreißen“ (Z7): „Wassermühle abreißen? Ohne Mühle wird kein Korn gemahlen. Du erhältst 40 Holz und 20 Stein zurück.“ Knöpfe „Mühle abreißen“ und „Mühle behalten“, Fokus auf „Mühle behalten“. **Achtung:** In Abschnitt 4 gibt es nur eine Mühle, der Satz stimmt also.

**Schreibstube (Tafel `PhoneScribe`):** An Stelle von Feld 2 steht der Hauptknopf „Forschung“. Unter dem Namen steht „Keine Forschung läuft“. Arbeiter „2 von 2“, „voll besetzt“ **[Annahme]**; der eine fehlende Arbeiter bleibt der in der Mühle.

**Schreibstube und Stufen am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln und Texte in `SCREENS.md` 23.

- **Schreibstube (`DeskScribe`):** oben Name, Schreiber, „Vorrang“, „Abreißen“, Kreuz; unten der Stand mit Balken und der Hauptknopf „Forschung“ (N).
- **Handlung einer Stufe:** Knopf, darunter Preis oder Grund. Gesperrt bleibt er mit Tab erreichbar (`aria-disabled`), der Grund steht auch im `aria-label`.
- **Tor (`DeskPortcullis`):** zweite Zeile mit Torstellung und „Fallgatter“. Es wirkt sofort und ohne Rückfrage und stellt das Tor auf „Zu“. Im Burgfrieden ist es gesperrt, solange Feinde darunter stehen.
- **Mauer (`DeskHoard`):** „Hurden bauen“ gilt für die ganze gewählte Strecke, Preis und Dauer sind die Summe der noch fehlenden Stücke.
- **Marktburg (`DeskKeep`):** Besatzung und „Ausrücken“; kein „Abreißen“, kein „Vorrang“.
- **Feldlager (`DeskCamp`):** Zustand, Verwundete, „Abreißen“. Rückzug (X) führt in das nähere von Lager und Burg.
- **Anlegestelle (`DeskStaple`):** Mit dem Stapelplatz sind bis zu zwei Waren gewählt; eine dritte ersetzt die zuerst gewählte. Jede hat ihren eigenen Rest. „Karte“ und „Burg“ stehen über der breiten Tafel.
- **Markt (`DeskCart`):** Ist das Marktfenster geschlossen, zeigt die Tafel „Handeln“, „Markttag ausrufen“ und den Karren.
- **Waffenhaus (`DeskHire`):** „Aus deinem Volk“ und „Für Sold anwerben“ wechseln die Auswahl. Ein Klick wirbt sofort an.

Zustände von Feld 2: „Im Bau, noch 0:40“ / „Steht still: kein Korn“ / „Steht still: Lager voll“ / „Beschädigt“.

**Käserei, Brunnen, Festwiese und Wohnhaus, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskDairy`, `DeskWell`, `DeskGreen`, `DeskHouse`, weitere Zustände in `FolkMarks`. Aufbau, Tasten und Fokus wie oben, nur die Felder 2 und 3 ändern sich:

| Gebäude | Feld 2 | Feld 3 | „Vorrang“ |
|---|---|---|---|
| Käserei | „14 Käse je Minute“, „bei voller Besetzung 21“ | Arbeiter „2 von 3“ | frei |
| Brunnen | „2 Häuser versorgt“, darunter Häuser ohne Wasser | entfällt | „Hier arbeitet niemand.“ |
| Festwiese | „+6 Stimmung“, „wirkt noch 3:10“ | „Nächstes Fest in 2:10“, „kostet 12 Nahrung“ | „Hier arbeitet niemand.“ |
| Wohnhaus | „8 von 8 Bewohnern“, „voll belegt“ | „Wasser“, „aus dem Brunnen“ | „Hier arbeitet niemand.“ |

Feste beginnen von selbst, es gibt keinen Knopf dafür.

**Kettenbetriebe, Markt und Anlegestelle am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskMill`, `DeskSmithy`, `DeskLanding`, `DeskMarket`, weitere Zustände in `TradeMarks`. Das Fenster hat zwei Zeilen:

- **Oben:** Name und Aufgabe, Arbeiter, „Vorrang“, „Abreißen“, Kreuz. Steht der Betrieb still, ersetzt der Grund „voll besetzt“.
- **Unten:** Eingang, Pfeil, Ausgang, je mit „4 von 12 Mehl“. Fehlt das Vorprodukt, nennt der Eingang die Ursache („Es fehlt ein Kornfeld“). Der Ausgang nennt die Leistung je Minute. Felder haben keinen Eingang und behalten die eine Zeile der Käserei.
- **Schmiede:** zwei verbundene Knöpfe „Werkzeug“ und „Waffen“, genau einer gewählt. Der Wechsel gilt ab dem nächsten Stück. Am Ziel (20 Werkzeug, 24 Waffen im Lager) steht sie still: „genug Waffen“.
- **Anlegestelle:** neun Warenknöpfe (Nahrung fährt nicht mit), der Name der gewählten steht darüber. „Bleibt im Lager“ ändert sich in Zehnerschritten. Daneben Ladung mit Abfahrt und der Erlös.
- **Markt:** Ein Klick auf das Gebäude wählt es und öffnet das Marktfenster (3.8). Es hat keine Arbeiter und keinen „Vorrang“.
- **Fokus:** Name, „Vorrang“, „Abreißen“, Kreuz, dann die untere Zeile von links nach rechts. Verbundene Knöpfe sind einzeln mit Tab erreichbar und tragen `aria-pressed`. Neue Tasten gibt es nicht.

**Waffenhaus am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskTraining`, `DeskTrainingLocked`, weitere Zustände in `WarMarks`, Zahlen in `SCREENS.md` 17.

- **Über der Gebäudetafel** steht „Trupp ausrüsten“: sechs Knöpfe in zwei Reihen (Spießknechte, Bogenschützen, Pioniere / Schildknechte, Ritter zu Fuß, Ritter zu Pferd). Jeder zeigt Zeichen, Name, Mannzahl, Preis und die Zeichen für „stark“ und „schwach“ (gegen welche Arten).
- **Rechts daneben** steht dieselbe Angabe in Worten samt Aufgabe und Dauer, immer für die Art unter dem Zeiger oder mit Fokus, sonst für die zuletzt berührte. Der Platz bleibt gleich groß, nichts springt.
- **Klick** stellt sofort einen Auftrag in die Reihe, ohne Rückfrage. Der Knopf bleibt fokussiert.
- **Gesperrt** (`aria-disabled`, mit Tab erreichbar): An Stelle der Stärken steht der Grund. Reihenfolge: Gebäude („Schmiede fehlt“, „Kornfeld fehlt“, „Schmiede und Kornfeld fehlen“), Waren („Es fehlen 4 Eisen“, die Zahl im Preis ist rot), Bewohner („Es fehlen 3 freie Bewohner“). Rechts steht der ganze Satz: „Dafür brauchst du eine fertige Schmiede.“
- **Gebäudetafel:** Feld 2 zeigt den laufenden Auftrag mit Balken, die Zahl in der Reihe und ein Kreuz („Letzten Auftrag streichen“); leer: „Kein Auftrag“. Feld 3 zeigt die freien Bewohner. „Vorrang“ entfällt.
- **Fokus:** die sechs Arten zeilenweise, dann Name, Kreuz des Auftrags, „Abreißen“, Kreuz.

**Mauer, Tor und Mauerturm gewählt, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskWallSelected`, `DeskGate`, `DeskTower`, Zustände in `WallMarks`.

| Teil | Feld 2 | Feld 3 | „Vorrang“ |
|---|---|---|---|
| Mauer, Palisade | Stufe, Balken, „2400 von 2400 am schwächsten Stück“ | „20 m lang“, „5 Stück“ | „Hier arbeitet niemand.“ |
| Tor | Stufe, Balken, Trefferpunkte | drei verbundene Knöpfe „Selbsttätig“, „Offen“, „Zu“, dahinter R | entfällt |
| Mauerturm | Stufe, Balken, Trefferpunkte | Besatzung „4 von 4 Mann“ mit Art, dann „34 m weit“, „6 m mehr als am Boden“; leer „0 von 4 Mann“, „niemand oben“ | entfällt |

- **Auswahl:** Linksklick wählt die ganze gezogene Strecke, bei Tor und Turm nur diesen. Eine helle Linie umfasst die Strecke am Fuß und unter der Brustwehr.
- **Torstellung:** wirkt sofort, genau ein Knopf ist gewählt (`aria-pressed`). Der Satz darüber erklärt die Stellung und meldet sich beim Wechsel (`role="status"`). „Zu“ schließt erst, wenn das Torfeld leer ist.
- **Abreißen:** Rückfrage wie beim Weg, Fokus auf „behalten“.
- **Fokus:** Name, Torstellungen, „Vorrang“, „Abreißen“, Kreuz.

### 3.4 Zone „Trupp“ (Z5)

Die Zone passt auf der Tafel ohne Überlauf in 752 px. Kreuz 48 x 48 px, Abstände 8 px. Knöpfe zeigen Icon über Wort.

| Nr. | Element | Gesperrt, Grund |
|---|---|---|
| 1 | Namensfeld mit Wappen: „Ritter zu Fuß“, „12 von 12 Mann“, „Moral 82 %, standhaft“; öffnet die Erklärung | nie |
| 2 | Formation, drei verbundene Knöpfe: „Linie“, „Keil“, „Schildwall“ (genau einer gewählt) | Keil und Schildwall: „Bogenschützen stehen nur in Linie.“, „Pioniere stehen nur in Linie.“ Schildwall: „Zu Pferd gibt es keinen Schildwall.“ Alle drei: „Auf der Mauer ist kein Platz dafür.“ (Gründe seit Task_12 vom Agenten entschieden, Auftrag vom 2026-12-25; vorher war der Schildwall auch für Spießknechte gesperrt) |
| 3 | „Halten“, Schalter. Der Trupp bleibt stehen und kämpft nur in Reichweite | siehe unten |
| 4 | „Rückzug“ | „Der Trupp steht schon an der Burg.“ / „Der Weg zur Burg ist versperrt.“ |
| 5 | „Mehrere“, Schalter | nie |
| 6 | „Gruppe“, öffnet „Merken als 1, 2, 3“ mit bisherigem Inhalt; überschreibt ohne Rückfrage | nie |
| 7 | Kreuz, `aria-label` „Auswahl aufheben“ | nie |

Flieht der Trupp, sind 2 bis 4 gesperrt: „Der Trupp flieht und hört keine Befehle.“ Bei mehreren Trupps heißt Feld 1 „3 Trupps, 32 Mann“ und zeigt die niedrigste Moral; Formation gilt für alle, die sie können.

Bewegen und Angreifen haben keinen Knopf, weil Antippen der Grundbefehl ist. Bis zum ersten Befehl steht über der Zone, solange Friede herrscht: „Boden antippen: bewegen. Angreifen erst nach Ende der Frist.“ Danach: „Boden antippen: bewegen. Gegner antippen: angreifen.“ Unerreichbares Ziel: „Dorthin führt kein Weg.“, der Trupp bleibt stehen.

**Gruppenwahl, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskGroups`, `DeskGroupsEmpty`, `SettingsStates`.

- Auflage über der Trupptafel, rechtsbündig mit ihr. Sie ersetzt die Hinweiszeile (3.0).
- Drei gleich große Knöpfe mit Ziffer und bisherigem Inhalt: Zeichen, Name und Mannzahl, bei mehreren „2 Trupps“, „20 Mann“. Leer: „Noch frei“. Entspricht der Inhalt genau der Auswahl, steht „gerade gewählt“ dabei.
- Ein Klick merkt, schließt die Auflage und meldet „Gruppe 3 gemerkt: Ritter zu Fuß.“ Ein Trupp darf in mehreren Gruppen stehen. Aufgeriebene Gruppen sind wieder frei.
- Öffnen setzt den Fokus auf „1“, danach 2, 3, Kreuz. Esc, das Kreuz oder „Gruppe“ schließen, der Fokus geht an „Gruppe“ zurück.
- 1, 2 und 3 rufen auch bei offener Auflage ab (2.2), nur mit Umschalt merken sie. Darum zeigt der Kopf „Umschalt + 1 2 3“ mit den gewählten Tasten; bei „Tastenkürzel aus“ entfällt das.

**Mannstärke, Formation, Flucht und Höhe am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskTroopsForm`, `DeskTroopsHeight`, `DeskTroopsFlee`, `DeskTroopsRefill`, `DeskTroopsMerge`, `DeskTroopsDismiss`, `DeskSapper`, Zustände in `WarMarks`, Texte in `SCREENS.md` 17.

- **Über der Trupptafel** liegt die Tafel „Mannstärke“ mit drei Teilen: „Entlassen“ Entf, „Auffüllen“ U (Schalter), „Zusammenlegen“ J; dann Stärke, Preis der fehlenden Männer und Balken für den nächsten Mann; dann der Nutzen und Preis der gewählten Formation. Bei arbeitenden Pionieren steht im dritten Teil die Arbeit, auf der Flucht der Hinweis auf den versperrten Weg.
- **Formation:** Jeder Knopf erklärt sich beim Überfahren und bei Fokus mit allen Werten. Die Erklärung darf die Mannstärke kurz verdecken; Esc schließt sie. Grün und Rot stehen nie allein, das Vorzeichen steht immer dabei.
- **Hinweiszeile:** Höhe, „Bewaffnet“ und Flucht ersetzen den Bedienhinweis und stehen nebeneinander. Höhe erscheint nur im Gefecht und nur bei mindestens 1 m Unterschied. Der Höhenhinweis und die Flucht stehen auch als Zeichen über dem Trupp.
- **Flucht:** beginnt unter 20 Moral. Felder 2 bis 4 und die drei Knöpfe der Mannstärke sind gesperrt, „Mehrere“, „Gruppe“ und Kreuz bleiben frei. Der Balken hat einen Strich bei 40: Ab da sammelt sich der Trupp an der Burg und gehorcht wieder. Kommt er 30 Sekunden nicht näher, verlässt er das Feld. Ein selbst befohlener Rückzug ist keine Flucht.
- **Zusammenlegen:** Vorher steht das Ergebnis da („Zusammenlegen ergibt 1 Trupp mit 11 von 12 Mann.“), darum gibt es keine Rückfrage.
- **Entlassen (Z7):** Rückfrage wie beim Abreißen, Fokus auf „Behalten“, Esc behält. Entf bestätigt nicht.
- **Fokus:** erst die Trupptafel wie oben, dann die drei Knöpfe der Mannstärke.
- **Vorlesen:** Höhe, Flucht und „gesammelt“ melden sich von selbst (`role="status"`), Prozentwerte nicht.

**Trupp auf der Mauer, Ausbessern und Einsturz am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskWallTop`, `DeskWallMend`, `DeskWallFall`, Zustände in `WallMarks`, Texte in `SCREENS.md` 18.

- **Rechtsklick auf die eigene Mauer:** der Trupp geht über den nächsten Aufgang hinauf. Pioniere bessern eine beschädigte Mauer aus, auf eine unversehrte steigen sie. Feindliche Mauer: angreifen. Geht der Befehl nicht, ersetzt der Grund die Hinweiszeile.

**Belagerung am Computer, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskSiege*`, Zustände in `SiegeMarks`, Werte und Texte in `SCREENS.md` 19.

- **Eine Tafel „Belagerung“** am Platz der Mannstärke. Zu ist sie der Knopf „Belagerung“ neben „Zusammenlegen“. Sie bleibt beim Wechsel des Trupps offen, bis R, Kreuz oder Esc sie schließt.
- **Inhalt je Trupp:** Pioniere sehen Leiter, Ramme, Schleuder, Schutzdach. Jeder Fußtrupp sieht Pech, Bienen, Löschen. Auf der eigenen Mauer kommt der Schalter „Steine“ dazu, anfangs aus.
- **Kachel:** Zeichen, Name, Preis, darunter „schwach“ mit den Zeichen der Gegenmittel. Gesperrt stehen dort Schloss und Grund. Aufgabe, Bedienung, Bauzeit und Gegenmittel stehen im Hinweis bei Zeiger oder Fokus.
- **Vorschau:** ersetzt die Tafel und zeigt Bild, Preis, Satz mit Häkchen oder Kreuz, Dauer, „Anderes Gerät R“, „Abbrechen Esc“ und den Hauptknopf mit Eingabe. Frei ist das Feld blau, gesperrt rot schraffiert mit Zeichen. Beim Werfen zeigt ein Bogen die Weite, Pech markiert fünf Felder.
- **Rechtsklick mit gewähltem Fußtrupp:** eigenes Gerät übernehmen; feindliches Gerät angreifen; mit Leiter auf die feindliche Mauer anlegen; mit Ramme Tor oder Mauer rammen; mit Schleuder Mauer, Turm oder Gerät beschießen; Feuer löschen.
- **Gewähltes Gerät:** Klick auf bedientes Gerät wählt den Trupp dazu. Seine Tafel steht am Platz der Mannstärke: Name, Stufe mit Trefferpunkten, laufende Arbeit mit Balken, „Verlassen“, bei Brand „Löschen“. Ohne Mannschaft steht dort „Zerfällt in 0:42“.
- **Leitern umstoßen** Trupps auf der Mauer von selbst. Die Mannstärke zeigt Restzeit und Mannzahl am Stück.
- **Restzeit in der Welt:** Schild mit Zeichen und Uhr über Feuer und Bienen, nie nur Farbe.
- **Nebentor:** Kachel in „Verteidigung“ zwischen Tor und Mauerturm, gesetzt wie das Tor (Z2). Es öffnet sich von selbst, nur für eigene Leute, und hat keine Torstellung.
- **Esc-Reihenfolge:** Vorschau, dann Tafel „Belagerung“, dann Auswahl.
- **Im Spiel anders als auf den Tafeln** (vom Agenten entschieden (Auftrag vom 2026-12-25)): Die Tafel des Geräts hat zusätzlich den Knopf „Belagerung“. Nach dem Bau schließt die Tafel, nach einem Wurf bleibt sie offen. Ein Klick löscht Feuer bis 1 Feld daneben. Nach einem Kartensprung beginnt das Fadenkreuz in der Bildmitte.
- **Oben:** Hinweise zu Höhe und Zinnen ersetzen die Hinweiszeile; der Höhenhinweis steht hier auch ohne Gefecht. Im dritten Teil der Mannstärke stehen Reichweite und Platz. Alle drei Formationen sind gesperrt, die Linie bleibt als gewählt sichtbar.
- **Ausbessern:** wie bei Gebäuden (`DeskSapper`), der Balken zeigt das Stück, an dem gearbeitet wird.
- **Einsturz:** Meldung als Warnung (`role="status"`) und Zeichen über der Bresche. Kamera und Auswahl bleiben, wo sie sind.

**Kampfgeräusche, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafel `DeskSettingsSound`: ein Schalter im Kopf der Einstellungen, an ist Standard, daneben ein Regler für die Lautstärke (0 bis 100 in Fünferschritten, zuerst 50, gesperrt bei ausgeschaltetem Ton), keine Taste. Sonst gleicht das Fenster `DeskSettings`.

**Aufträge der Stufen, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskFort`, `ResearchMarks`. Rechts in der Mannstärke stehen bei Trupps zu Fuß „In den Bergfried“, „Vorwerk bauen“ und „Lager aufschlagen“, je nach Forschung, ohne eigene Taste. Vorwerk und Lager öffnen eine Vorschau an Stelle der Mannstärke: Linksklick oder Pfeiltasten setzen, Eingabe baut, Esc bricht ab. „In den Bergfried“ wirkt sofort. Die Aufträge stehen im Spiel in einer eigenen Reihe unter der Mannstärke; die Knöpfe sind auch mit Tab und Eingabe zu erreichen, ebenso „Hurden bauen“ an der Mauer und „Ausrücken“ an der Marktburg.

Moralstufen **[Annahme]**: ab 70 % „standhaft“, 40 bis 69 % „unruhig“, 20 bis 39 % „wankt“, darunter „flieht“.

### 3.5 Desktop

Gleiche Zustände, gleiche Texte, andere Verteilung. Maße für 1440 x 900.

- **Kopfzeile, 57 px:** Vorräte, „Sommer, 16:20“, „Pause“ P, „Menü“ M, alles in einem Band.
- **Darunter links:** Lasche oder Brief (L), daneben höchstens eine Meldung, offen statt gefaltet. Ist der Brief offen, entfällt die Meldung. Ausnahme: die Ablehnung eines Befehls, etwa eines Angriffs im Frieden (vom Agenten entschieden (Auftrag vom 2026-12-25)).
- **In Ruhe unten links:** „Bauen“ B, „Forschung“ N, Gruppen mit Namen und Ziffer. Was neben den rechten Knöpfen keinen Platz hat, bei 1280 x 720 meist die dritte Gruppe, steht in einer zweiten Reihe darüber (vom Agenten entschieden (Auftrag vom 2026-12-25)). **Unten rechts:** „Mehrere“ V, „Karte“ K, „Burg“ C.
- **Tastenzeichen** stehen klein im Knopf und verschwinden auf Geräten, die nur Touch haben.
- Auf dem Handy steht „Forschung“ im Menü und an der Schreibstube, nicht in der Knopfreihe.

### 3.6 Stimmungsfenster am Computer

**Vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafeln `DeskMood`, `DeskMoodMedium`, `DeskMoodBad`, Texte in `SCREENS.md` 15.

- **Öffnen:** Linksklick, Eingabe oder Leertaste auf „Stimmung“ in der Kopfzeile. Eine eigene Taste gibt es nicht. Beim Überfahren erscheint wie bei den anderen Einträgen nur ein kurzer Hinweis, mit denselben Gründen wie im Fenster.
- **Schließen:** derselbe Eintrag, das Kreuz oder Esc. Esc schließt zuerst das Fenster und lässt Auswahl und Bauen stehen (Stelle 2 in 2.4).
- **Fokus:** geht beim Öffnen auf die Überschrift und kehrt beim Schließen auf den Eintrag zurück. Das Fenster hält den Fokus nicht fest, die Partie läuft weiter. Der Eintrag trägt `aria-expanded`.
- **Platz:** rechts oben, 432 px breit. Karte und Stimmungsfenster schließen sich gegenseitig, „Erste Schritte“ ist so lange verdeckt. Die Meldung bricht links daneben um. Ist unten die Bauleiste oder eine Auswahl offen, wird das Fenster in niedrigen Fenstern kürzer: bis 860 px Höhe ohne Bedürfnisse, bis 719 px auch ohne Rechnung.
- **Inhalt von oben:** Wert und Urteil, Zuzug oder Wegzug, Rechnung, drei Bedürfnisse, ein Satz „Was hilft“.
- **Rechnung:** Grundwert 50, die drei Gründe mit dem größten Betrag, dann „Übriges“ als Summe der anderen. Die letzte Zeile ist immer genau der Wert aus der Kopfzeile. Alle Zahlen kommen aus der Simulation, gezeigt wird ihr jetziger Stand, nicht das Ziel.
- **Vorlesen:** nur die Zeile zu Zuzug und Wegzug meldet sich von selbst (`role="status"`), nicht jede Zahl.
- Farbe steht nie allein: Vorzeichen, Zeichen und Wort sagen dasselbe.

### 3.7 Warenübersicht am Computer

**Vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafel `DeskGoods`, Zustände in `TradeMarks`, Texte in `SCREENS.md` 16.

- **Öffnen:** Knopf „Waren“ in der Kopfzeile, zwischen „Stimmung“ und der Zeit. Keine eigene Taste. Bei einem Engpass trägt er ein Warnzeichen, das `aria-label` nennt ihn („Waren, Brot stockt“).
- **Schließen, Fokus und Platz** wie das Stimmungsfenster (3.6), 480 px breit. Karte, Stimmung, Waren und Markt schließen sich gegenseitig.
- **Inhalt von oben:** ein Satz zum Engpass, dann je Kette eine Zeile mit Zeichen, Vorrat und Änderung je Minute, unten „Markt öffnen“. Ohne eigenen Markt steht dort statt des Knopfs „Baue einen Markt, dann kannst du handeln.“
- **Vorlesen:** nur der Satz zum Engpass meldet sich von selbst (`role="status"`).

### 3.8 Marktfenster am Computer

**Vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafel `DeskMarket`, Zustände in `TradeMarks`, Texte in `SCREENS.md` 16.

- **Öffnen:** Klick auf einen eigenen Markt oder „Markt öffnen“ in der Warenübersicht. **Schließen:** Kreuz oder Esc; der Markt bleibt gewählt, ein zweites Esc hebt die Auswahl auf.
- **Platz:** rechts oben, 600 px breit, passt bei 1280 x 720 ohne Rollen über „Karte“ und „Burg“.
- **Zeile:** Ware, Vorrat, Preis, „10 kaufen“, „10 verkaufen“. Der Knopf zeigt, was der Handel kostet oder bringt. Ein Klick handelt sofort, ohne Rückfrage; danach zeigt der Knopf den neuen Preis.
- **Preis und Richtung:** „hoch, fällt“ (nach Käufen), „niedrig, steigt“ (nach Verkäufen), sonst „üblich“. Pfeil und Wort sagen dasselbe, ohne Farbe.
- **Gesperrt:** Der Knopf bleibt mit Tab erreichbar (`aria-disabled`), zeigt den Preis und darunter den Grund. Der Grund steht auch im `aria-label`.
- **Fokus:** Überschrift, dann Zeile für Zeile erst Kaufen, dann Verkaufen, zuletzt das Kreuz. Nach dem Handel bleibt er auf dem Knopf, auch wenn dieser gesperrt wird. Beim Schließen geht er dorthin zurück, wo geöffnet wurde.

**Vormerken, vom Agenten entschieden (Auftrag vom 2026-12-25).** Tafel `DeskPreset`. Mit der Marktordnung wird das Fenster 736 px breit (716 px bei 1280) und bekommt die Spalte „Vormerken“. Ihr Knopf öffnet links daneben die Tafel der Ware (`aria-expanded`): „Kaufen“, „Verkaufen“ oder „Aus“, Preis in Münzen und Bestand in Zehnerschritten. Der Preis springt nur zwischen verschiedenen Münzpreisen, kaufen nie unter und verkaufen nie über dem üblichen. Jede Änderung gilt sofort, je Ware ein Vermerk. Ein neuer Vermerk beginnt mit dem Preis in Ruhe und dem Vorrat von jetzt als Grenze, damit die bloße Wahl nichts handelt; beim Wechsel zwischen Kaufen und Verkaufen bleibt die Grenze. Fokus: nach „10 verkaufen“ kommt „Vormerken“; Öffnen führt in die Tafel, Esc zurück auf den Knopf, ein weiteres Esc schließt das Fenster.

## 4. Gemeinsamer Spielstand für alle Tafeln

**Ein einziger Augenblick:** Einzelspieler, Tempo Normal, nicht angehalten, Partiezeit 16:20. Alle Tafeln zeigen ihn, nur die Auswahl wechselt. Keine Zahl darf abweichen.

### 4.1 Vorräte (Lagergrenze 400 je Ware **[Annahme]**, Münzen ohne Grenze)

| Vorrat | Wert | je Minute | Zustand |
|---|---|---|---|
| Holz | 240 | +6 | normal |
| Stein | 118 | 0, kein Pfeil | normal |
| Eisen | 36 | −2 | normal, fallend |
| Brot | 74 | +3 | normal |
| Münzen | 512 | +12 | normal |
| Stimmung | 68 % | 0, kein Pfeil | normal |

Nicht in der Leiste: Korn 64, Mehl 28, Fisch 22.

Stimmung, Gründe ergeben genau 68: Grundwert 50, Brot und Fisch +14, Schenke +8, enge Häuser −4.

### 4.2 Zeit, Häuser, Sieg

| Feld | Wert |
|---|---|
| Jahreszeit und Zeit | „Sommer, 16:20“. Nachgerechnet: 3 Minuten je Jahreszeit ab Frühling, 15:00 bis 18:00 ist der zweite Sommer |
| Spieltag | 30 Sekunden **[Annahme]**, 6 Tage je Jahreszeit |
| Fehdefrist | „noch 3 Tage“, also 1:30 Minuten, endet 17:50. Ohne Antwort beginnt die Fehde **[Annahme]** |
| Spieler | Haus **Binsenfurt**: silberne Rohrkolben über Wellenbalken auf Blau, `crest-binsenfurt.svg` |
| Gegner | Haus **Sturmhut** (Computer): silberner Widderkopf mit goldenem Horn auf Rot, `crest-sturmhut.svg` |
| Bewohner | 48, davon 31 Arbeiter, 17 Kinder und Alte, niemand frei |
| Arbeitsplätze | 31 von 32 besetzt, der fehlende ist in der Mühle |
| Marktrechte | Binsenfurt 1, Sturmhut 1, frei 1; Sieg mit drei, zehn Minuten gehalten |

### 4.3 Wassermühle

| Feld | Wert |
|---|---|
| Kosten | 80 Holz, 40 Stein; danach blieben 160 Holz, 78 Stein |
| Leistung | 6 Korn werden 6 Mehl je Minute; voll besetzt 9 |
| Arbeiter | 2 von 3, 1 fehlt |
| Vorrang | aus |
| Abriss | 40 Holz, 20 Stein zurück (die Hälfte) |

**Bauen und gewählt im selben Augenblick:** `PhoneBuild` ist der Blick „vor dem Bau“, `PhoneBuilding` zeigt die fertige Mühle. Beide nutzen dieselben Vorräte, damit die Zahlen gleich bleiben; sie sind Beispielansichten, keine Abfolge. `Main`, `PhoneBuildPick`, `PhoneBuild` und `PhoneBuilding` zeigen dieselbe Szene; nur die Mühle, die Leute an der Mühle und der Blickwinkel unterscheiden sich. Wer es streng nimmt, müsste nach dem Bau 160 Holz und 78 Stein zeigen.

### 4.4 Trupps

| Gruppe | Trupp | Mann | Moral | Formation | Halten |
|---|---|---|---|---|---|
| 1 (Tafel `PhoneTroops`) | Ritter zu Fuß | 12 von 12 | 82 %, standhaft | Schildwall | aus |
| 2 | Bogenschützen | 8 von 8 | 75 %, standhaft | Linie | an |
| keine | Spießknechte an der Marktburg | 12 von 12 | 78 %, standhaft | Linie | an |

Gegner im Bild: Vorhut von Sturmhut am Westufer. **Es ist noch kein Schlag gefallen**, der Friede gilt bis 17:50. Darum volle Mannstärke, keine Verwundeten. Antippen des Gegners meldet jetzt: „Bis zum Ende der Frist herrscht Friede.“ **[Annahme]**

### 4.5 Texte zum Übernehmen

- Lasche: „Fehdebrief: noch 3 Tage“
- Brief: „Fehdebrief vom Haus Sturmhut“ / „Ein Bote überbringt einen gesiegelten Brief. Sturmhut fordert die Weiden am Westufer und sagt dir Fehde an. In drei Tagen endet der Friede.“ / „Fehde annehmen“, „Weiden abtreten“, Kreuz „Später antworten“. Das Spiel sagt „am Fluss“, weil Karten zufällig sind; weitere Texte in `SCREENS.md` 21
- Meldung: „Hinweis“ / „Reiter mit dem Wappen von Sturmhut am Westufer gesichtet.“
- Hochformat: „Dreh dein Handy quer.“ / „Auenzwist braucht die Breite.“, danach im Einzelspieler „Deine Partie ist angehalten.“, online „Die Partie läuft weiter.“, außerhalb einer Partie nichts

### 4.6 Menü

Festes Fenster (Z7) mit Abdunklung. Tafeln `PhoneMenu`, `DeskMenu`, `PhoneMenuOnline`, `DeskMenuOnline`.

| Element | Einzelspieler | Online |
|---|---|---|
| Titel und Zeile | „Menü“, „Die Partie ist angehalten.“ | „Menü“, „Die Partie läuft weiter.“ |
| Hauptknopf | „Fortsetzen“ | „Fortsetzen“ |
| „Forschung“ | nur Handy | nur Handy |
| Tempo | „Langsam“, „Normal“ (gewählt), „Schnell“ | fehlt |
| „Speichern“ | ja | fehlt **[Annahme]** |
| „Einstellungen“ | ja | ja |
| „Partie verlassen“, mit Rückfrage | ja | ja |

„Forschung“ schließt das Menü und öffnet die Forschung. Mit Task_17 sind Menü und Rückfrage für den Computer gezeichnet (`DeskMenuSave`, `DeskLeave`, `DeskLeaveUnsaved`, Texte in `SCREENS.md` 22.6).

## 5. Weggelassen und offen

**Bewusst weggelassen:** Doppeltippen, Randscrollen, Wegpunkte, Angriffsbewegung, Patrouille, mehr als drei Gruppen, Vorrangstufen, Rechtsklick in der Übersichtskarte, eigener Zeichenmodus für Mauern.

**Offen, vom Nutzer oder in Folge-Tasks zu klären:**

1. Gilt bis zum Fristende wirklich Friede, und was passiert ohne Antwort? Keine Roadmap-Datei regelt das (Task 16 oder 20).
2. Entschieden vom Agenten (Auftrag vom 2026-12-25): Ausgebildet wird im Waffenhaus in einer eigenen Tafel über der Zone „Gebäude“ (3.3), ausgebessert von Pionieren per Rechtsklick (3.4).
3. Mauerpreis: Die Bauleiste nennt 140 Stein ohne Länge. Hier gedeutet als 20 m, also 7 Stein je Meter, mindestens 20 m **[Annahme]**. Mit Task_13 bestätigt vom Agenten (Auftrag vom 2026-12-25): 28 Stein je Stück von 4 m, ein einzelnes Stück ist erlaubt.
4. Eisen fällt um 2 je Minute, obwohl die Schmiede gesperrt ist. Gedeutet als Ausbesserung der Rüstungen in der Marktburg **[Annahme]**.
5. Siegstand „jederzeit sichtbar“ (Task 17), entschieden vom Agenten (Auftrag vom 2026-12-25): Lasche ab dem Zeitpunkt, an dem Marktrechte zu gewinnen sind, bis zum Ende der Partie. Bei offener Karte fehlt sie (`SCREENS.md` 22.1).
