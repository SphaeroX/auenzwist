# Spielbare Demo (Task_04)

> Wann lesen: vor Arbeiten an Simulation, Anzeige oder Oberfläche der Demo.

Auftrag des Nutzers vom 24.12.2026: selbständig weiterarbeiten, bis es eine erste brauchbare Demo zum Spielen gibt. Die Demo ist eine kleine, vollständige Partie gegen einen Computergegner. Sie nimmt vereinfachte Teile der Tasks 05 bis 17 vorweg; diese Tasks ersetzen oder vertiefen sie später. Alle Zahlen sind Startwerte.

## Partie

- Karte: Neue Partien beginnen auf einem kleinen Land mit 128 x 128 Feldern (1 Feld = 4 m), aus einem Startwert erzeugt, siehe `docs/architecture.md`, "Simulation: Länder". Der Startwert steht auf der Startseite und lässt sich dort kopieren und eintragen. `?seed=7&size=256&seats=4` öffnet ein großes Land; es ist nur über die Adresse zu erreichen.
- Das Land der ersten Demo hat 96 x 96 Felder und dient nur noch Tests und Messungen. Ein Fluss trennt beide Seiten, eine Brücke und zwei Furten führen hinüber. Beide Burgen haben Wald, Stein, Eisen und Ufer in ähnlicher Entfernung (Abweichung der Laufwege höchstens 25 %). Alle Übergänge sind von beiden Burgen aus erreichbar.
- Du bist Binsenfurt, der Computer Sturmhut.
- Sieg: Marktburg des Gegners zerstört. Niederlage: eigene Marktburg zerstört oder aufgegeben.
- Ziel-Länge: 12 bis 25 Minuten auf "leicht", 18 bis 30 auf "mittel", 20 bis 35 auf "schwer". Gemessen mit einfachen Spielprogrammen. Eine Fehde-Ankündigung geht jedem Angriff 60 Sekunden voraus.

  Auf dem kleinen Land mit 128 Feldern, auf dem neue Partien spielen (je 120 Partien, Startwerte 2000 bis 2119):

  | Stufe | Spielweise | Siege / Niederlagen / offen | Minuten: kürzeste, unteres Viertel, Median, oberes Viertel, längste |
  |---|---|---|---|
  | leicht | Aufbauer | 120 / 0 / 0 | 16, 18, 19, 20, 26 |
  | leicht | Aufbauer, füllt Trupps auf | 120 / 0 / 0 | 16, 18, 19, 20, 30 |
  | leicht | Anfänger ohne Ritter | 120 / 0 / 0 | 17, 19, 21, 25, 46 |
  | leicht | Verteidiger, greift nie an | 2 / 118 / 0 | 56, 60, 60, 60, 60 |
  | mittel | Aufbauer | 99 / 21 / 0 | 14, 21, 24, 28, 50 |
  | mittel | Aufbauer, füllt Trupps auf | 96 / 24 / 0 | 14, 21, 24, 28, 55 |
  | mittel | Anfänger ohne Ritter | 82 / 38 / 0 | 14, 25, 28, 36, 60 |
  | mittel | Verteidiger, greift nie an | 1 / 119 / 0 | 14, 55, 59, 60, 60 |
  | schwer | Aufbauer | 61 / 59 / 0 | 11, 24, 33, 43, 58 |
  | schwer | Aufbauer, füllt Trupps auf | 60 / 60 / 0 | 11, 25, 31, 46, 59 |
  | schwer | Anfänger ohne Ritter | 31 / 89 / 0 | 11, 28, 36, 47, 59 |
  | schwer | Verteidiger, greift nie an | 0 / 120 / 0 | 11, 43, 51, 55, 60 |

  | Stufe | Frühester erster Schaden | Wer nichts tut (Median) |
  |---|---|---|
  | leicht | 9:31 | verliert, 19 min |
  | mittel | 7:52 | verliert, 13 min |
  | schwer | 7:07 | verliert, 12 min |

  Vom Agenten entschieden (Auftrag vom 2026-12-25): Auf neuen Ländern hat der Computer auf "mittel" 54 statt 66 Bewohner als Ziel und auf "schwer" weniger Ritter (`Difficulty::data_on`). Mit den alten Werten gewann der Aufbauer auf "mittel" 180 von 240 Partien, der Anfänger nur 117; mit den neuen sind es 201 und 162, wer auffüllt 195 (Startwerte 2000 bis 2119 und 3000 bis 3119). Über die drei Spielweisen sind das 78 % Siege, auf dem Land mit 96 Feldern 74 %. Eine Gegenprobe mit anderen Startwerten (5000 bis 5119) ergab 105, 102 und 85 Siege von 120, also 81 %.

  Auf dem Land mit 96 Feldern, das nur noch Tests nutzen (je 120 Partien, Startwerte 2000 bis 2119):

  | Stufe | Spielweise | Siege / Niederlagen / offen | Minuten: kürzeste, unteres Viertel, Median, oberes Viertel, längste |
  |---|---|---|---|
  | leicht | Aufbauer | 120 / 0 / 0 | 15, 17, 19, 22, 29 |
  | leicht | Aufbauer, füllt Trupps auf | 120 / 0 / 0 | 15, 17, 19, 23, 31 |
  | leicht | Anfänger ohne Ritter | 120 / 0 / 0 | 16, 19, 24, 27, 45 |
  | leicht | Verteidiger, greift nie an | 0 / 120 / 0 | 58, 60, 60, 60, 60 |
  | mittel | Aufbauer | 96 / 24 / 0 | 12, 20, 24, 29, 54 |
  | mittel | Aufbauer, füllt Trupps auf | 87 / 33 / 0 | 12, 21, 25, 34, 59 |
  | mittel | Anfänger ohne Ritter | 84 / 36 / 0 | 12, 25, 31, 42, 57 |
  | mittel | Verteidiger, greift nie an | 0 / 120 / 0 | 12, 46, 53, 59, 60 |
  | schwer | Aufbauer | 53 / 67 / 0 | 17, 26, 33, 43, 58 |
  | schwer | Aufbauer, füllt Trupps auf | 52 / 68 / 0 | 15, 25, 34, 44, 59 |
  | schwer | Anfänger ohne Ritter | 25 / 95 / 0 | 15, 27, 33, 42, 59 |
  | schwer | Verteidiger, greift nie an | 0 / 120 / 0 | 15, 40, 49, 56, 60 |

  "Offen" hieße: nach 90 Minuten abgebrochen. In dieser Messung kam das nicht vor, die längste Partie dauerte 60 Minuten. Auf "schwer" dauert mehr als ein Viertel der Partien länger als 35 Minuten.

  Bei 120 Partien schwankt die Siegquote um etwa 9 Prozentpunkte nach oben und unten. Kleinere Unterschiede zwischen zwei Messungen sagen nichts aus. Auf "schwer" ergeben 240 weitere Partien (Startwerte 5000 bis 5239) 115 Siege für den Aufbauer und 95 für den, der auffüllt. Vor der Behebung des Pendelns (siehe unten) waren es 133 und 115; über alle 360 Partien gewinnt der Aufbauer auf "schwer" jetzt 47 % statt 54 %, wer auffüllt 41 % statt 48 %. "schwer" ist damit wohl etwas schwerer geworden.

  | Stufe | Frühester erster Schaden | Wer nichts tut (Median) |
  |---|---|---|
  | leicht | 9:28 | verliert, 17 min |
  | mittel | 7:39 | verliert, 12 min |
  | schwer | 7:03 | verliert, 11 min |

## Regeln

- 10 Schritte pro Sekunde, nur Ganzzahlen, eigener Zufallsgenerator, Prüfsumme. Gleicher Startwert und gleiche Befehle ergeben denselben Stand.
- **Waren:** Holz, Stein, Eisen, Nahrung, Münzen. Waren zählen erst, wenn ein Träger sie zur Burg oder in ein Lager gebracht hat. Das Lager begrenzt jede Ware außer Münzen.
- **Volk:** Bewohner brauchen Wohnraum und essen. Freie Bewohner besetzen Arbeitsplätze von selbst, Gebäude mit Vorrang zuerst, Arbeitsplätze mit vollem Lager zuletzt. Wer vor einem vollen Lager steht (ab 95 %), zählt als frei und kann zu den Waffen gerufen werden. Die Stimmung (0 bis 100) folgt langsam aus Nahrung, Vielfalt (Fisch und Gemüse), Schenke, Enge und Verlusten. Gute Stimmung und freier Wohnraum bringen Zuzug, schlechte Wegzug. Bewohner zahlen Münzen, bei guter Stimmung mehr. Unter Stimmung 25 zieht alle 15 Sekunden jemand fort, aber nie einer der letzten 6, die nicht Soldat sind. Soldaten essen mit und arbeiten nicht; ohne diese Grenze verhungerte ein großes Heer, ohne dass noch jemand Nahrung holen konnte.
- **Burgtor:** Die Marktburg ist nur durch das Tor in der Südmauer erreichbar. Träger gehen hinein, laden im Torgang ab und kommen wieder heraus; neue Arbeiter kommen aus dem Hof. Der Computer lässt den Platz davor (6 x 4 Felder) frei, solange er anderswo bauen kann. Ist das Tor verbaut, zählt jedes freie Feld an der Burg, damit keine Ware liegen bleibt.
- **Rohstoffe** versiegen in der Demo nicht.
- **Trupps** entstehen im Waffenhaus aus Bewohnern und Waren: Spießknechte (billig, stark gegen Ritter), Bogenschützen (Fernkampf, schwach im Nahkampf), Ritter zu Fuß (teuer, stark). Befehligt werden Trupps, nie Einzelne. Trupps greifen Feinde in der Nähe selbst an, außer beim Rückzug.
- **Verteidigung:** Untätige Trupps, die höchstens 16 Felder von der Mitte der eigenen Marktburg stehen (12 vor der Mauer), greifen jeden Feind in diesem Umkreis selbst an und kehren danach zurück. "Halten" verhindert das. Ein befohlener Angriff auf einen Trupp endet, wenn der Feind 6 Felder weiter weg ist als beim Befehl; der Trupp kehrt dann an seinen Platz zurück.
- **Zersprengte Trupps:** Als Ort eines Trupps gilt seine größte Gruppe. Gegner achten auf den nächsten Mann, nicht auf die Mitte. Im Gedränge tauschen eigene Trupps die Plätze, damit niemand eine Brücke versperrt. Getauscht wird nur mit jemandem, der näher am nächsten Wegziel steht und es in gerader Linie erreicht; sonst tauschten zwei an einer Hausecke endlos hin und her. Wer etwa 4 Sekunden eingeschlossen ist, kommt auch an kämpfenden Kameraden vorbei.
- **Im Kampf bleiben:** Wer kämpft, geht auf den nächsten Feind los, auch wenn der auf einer anderen Seite steht als das befohlene Ziel. Er lässt erst ab, wenn 5,5 Felder weit kein Feind mehr steht. Vorher lief ein Trupp zwischen zwei Feinden unter Beschuss hin und her.
- **Abstand im Kampf:** Zwei Männer stehen nie näher als 0,6 m beieinander. Im Kampf rücken sie auf etwa 1,2 m auseinander, solange sie den Gegner noch erreichen.
- **Moral** sinkt durch Verluste; unter 20 zieht sich der Trupp zurück und erholt sich an der Burg.
- **Formation:** Der Keil ist schneller und bricht die Linie, ist aber verwundbarer. Am Schildwall läuft er sich fest. Der Schildwall ist langsamer und schützt vor Pfeilen, außer beim Sturm auf eine Mauer; die Linie umgeht ihn. Keine Formation ist gegen alle die beste. Bogenschützen kennen nur Linie.
- **Gemeinsamer Marsch:** Trupps, die zusammen einen Befehl erhalten, gehen im Schritt des langsamsten und kommen zusammen an.
- **Auffüllen (U), Zusammenlegen (J), Entlassen (Entf):** Geschwächte Trupps nehmen höchstens 7 Felder von der Burg oder einem Waffenhaus einzeln neue Männer auf und bezahlen je Mann. Sind mehrere Trupps ausgewählt, füllen sich alle zugleich auf, jeder im eigenen Takt. Das ist gewollt: Es kostet je Mann dasselbe, und die Burg genügt dafür, ein Waffenhaus ist nicht nötig. Zwei Trupps derselben Art lassen sich bis 6 Felder Abstand zusammenlegen. Entlassene Soldaten werden wieder Bewohner; das geht nur nahe der eigenen Burg und nicht im Kampf. Die Oberfläche sagt das, bevor sie nachfragt. Nur ein Kampf, der vor weniger als 8 Sekunden endete, ist ihr unbekannt; dann lehnt erst die Simulation ab. Das Bild zeigt für sie keine Gefallenen.
- **Wachturm** schießt auf Feinde bis 7 Felder vor seiner Mauer. Auch die Marktburg (5000 Trefferpunkte) wehrt sich mit 2 Pfeilen zu je 11 Schaden, bis 5 Felder vor ihrer Mauer. Gemessen wird ab der Außenmauer, damit keine Ecke im toten Winkel liegt.
- **Sturm auf die Burg:** Bis 8 Mann richten nur halben Schaden an der Burg an, jeder weitere bringt 15 Prozentpunkte, höchstens 100 %. Ein einzelner Trupp nimmt sie deshalb kaum. Jeder Mann sucht sich ein freies Stück der Mauer, so verteilt sich ein Heer an den Mauern, statt sich an einer Ecke zu drängen. Wer etwa 3 Sekunden lang keines erreicht, schlägt zu, wo er steht, notfalls über einen Kameraden hinweg (0,75 Felder weit).
- **Niemand sitzt fest:** Die Marktburg bringt immer ein wenig Holz und Nahrung ein. Startwaren reichen für Holzfäller, Fischer, Garten und ein Haus.
- **Gefahr:** Solange Feinde nahe der Burg oder eigenen Gebäuden stehen, zieht niemand zu. In den 2 Minuten nach Verlusten kommt Zuzug zweimal langsamer.
- **Lange Fehden:** Ab Minute 22 nehmen Gebäude je Minute 20 % mehr Schaden, höchstens das Doppelte (ab Minute 27). Eine Meldung kündigt das in Minute 22 an. Ab Minute 30 kommt Zuzug viermal langsamer. So entscheidet ein Sieg im Feld die Partie.
- **Verfall:** Ab Minute 40 verlieren beide Marktburgen alle 10 Sekunden 42 Trefferpunkte, andere Gebäude nicht. Die stärker beschädigte Burg fällt zuerst, eine unversehrte in Minute 60. Fallen beide im selben Augenblick, gewinnt die Burg mit mehr Trefferpunkten, dann die Seite, die mehr Schaden an feindlichen Gebäuden angerichtet hat, dann die mit weniger Gefallenen. Ist auch das gleich, gewinnt der erste Spieler; das ist nur in gestellten Lagen zu erwarten. Meldungen kommen in Minute 35 und in Minute 40. Danach zeigt ein Hinweis dauernd den Zustand beider Burgen, und das Ende nennt den Verfall als Grund.
- **Meldungen**, die nur einmal kommen (Fehdebrief, mürbe Mauern, Verfall), warten bis zu 60 Sekunden, wenn gerade eine andere Meldung zu sehen ist.
- **Steiler Boden:** Beim Platzieren sind Felder im Umkreis, die zu steil sind, rötlich getönt. Fluss, Furt und Brücke bleiben ohne Tönung, dort baut ohnehin niemand.
- **Abriss** erstattet 50 %, eine Baustelle 100 %. An der eigenen Burg erholen sich auch die Trefferpunkte der Trupps.
- **Computergegner:** handelt nur über dieselben Befehle, ohne geschenkte Waren. Schwierigkeit ändert Reaktionszeit, Angriffszeitpunkt, Truppstärke und Anteil der Ritter (`knights`, auf "schwer" höchstens zwei von vier neuen Trupps), nicht die Regeln. Ein Angriff ist nie größer als `first_wave` plus bisherige Angriffe, höchstens `largest_wave`. Nach `patience` ohne Angriff zieht er auch mit einem kleineren Heer los. Einen laufenden Sturm bricht er nicht ab, um neu zu sammeln.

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

Speichern, Online, Forschung, Jahreszeiten, Mauern, Belagerungsgerät, Marktrechte, Warenketten, Ton. Nicht zeigen, auch nicht gesperrt.

## Vorläufige Ansichten

Diese Teile sind in den abgenommenen Kern-Screens nicht gezeichnet:

- Ausbildung im Waffenhaus, Stimmung, Partie einrichten
- Einführung mit dem Rat für die Fehde
- Auffüllen, Zusammenlegen und Entlassen samt Mannstärke und Rückfrage
- Tönung für steilen Boden beim Platzieren
- Meldungen über mürbe Mauern in Minute 22 und über den Verfall in Minute 35 und 40, der dauernde Hinweis auf den Verfall und das Ende durch Verfall

Abweichungen von abgenommenen Tafeln, vom Nutzer zu bestätigen:

- "Laden": kein Ladestand in MB, sondern "Das dauert nur einen Augenblick." Das Spiel lädt nur rund 5 MB, die übrige Zeit malt es die Landschaft.
- "Browser zu alt": Die Karte liegt auf dem Startbild, der Text nennt auch WebGPU.
- Bauleiste: Preise als Zahl mit Bild statt "20 Holz", fehlende Ware als rote Zahl statt "Es fehlen 22 Stein", Knopf "Hier bauen" ohne Hammer statt "Mühle bauen", schmalere Kacheln ohne Blätterpfeil.

Die vorläufigen Ansichten nutzen nur abgenommene Bausteine und Tokens und gelten als vorläufig, bis der Nutzer sie abnimmt.

## Große Marktburg

Die Marktburg steht auf 8 x 8 Feldern (32 x 32 m), vom Nutzer am 25.12.2026 freigegeben. Für die Anzeige heißt das:

- Spielstart und Taste C zeigen die ganze Burg und den Platz vor dem Tor. Wer näher dran ist, rückt dafür zurück; wer weiter weg ist, behält seinen Abstand (`castleZoom` in `src/ui/camera.ts`). Ist ein Trupp gewählt, rückt die Burg 3 Felder nach oben, damit die Befehle den Platz vor dem Tor nicht verdecken.
- Truppzeichen liegen über Mauern und Türmen und lassen sich anklicken. So bleiben Trupps hinter der Burg wählbar und angreifbar. Ein Rechtsklick geht durch eigene Trupps und ihre Zeichen hindurch.
- Angeklickt wird die Burg als mehrere Körper (`castleSolids`), nicht als ein Kasten. Was zwischen den Türmen hindurch zu sehen ist, bleibt erreichbar.
- Jedes Gebäudemodell nennt mindestens drei feste Brandstellen (`fires`). Ab halben Trefferpunkten rauchen die ersten zwei deutlich sichtbar, ab einem Viertel brennen alle; bei der Burg sind das Palas, Stall und Torhaus.
- Eine gefallene Burg bleibt als Ruine mit Mauerresten, Turmstümpfen und verkohlten Balken bis zum Ende liegen, ebenso die Trümmer daneben. Trümmer anderer Gebäude versinken nach einer Minute.
- Tasten lassen sich im Menü und auf der Startseite unter "Einstellungen" ändern oder ganz abschalten.
- Aus der Nähe steigt die Kamera über Dächer und Mauern, statt in ihnen zu stehen.
- Der Lebensbalken eines Gebäudes bleibt im Bild, solange sein Fuß zu sehen ist.

Trupps und Träger, die hängen bleiben, sucht auf 200 Karten: `PACING_SEEDS=0-200 cargo test --release --test balance -- --ignored --nocapture hanging`. Stand 25.12.2026: 2 Fälle auf 1100 Karten (Startwerte 0 bis 199, 1000 bis 1099, 3000 bis 3199 und je 150 ab 4000, 6000, 7000 und 8000, je auf "mittel" und "schwer"). Beide sind offen und nicht untersucht: "mittel" mit 1061 und 3159, je ein Mann eines Trupps Ritter beim Sturm auf die Burg. Behoben sind das Pendeln zwischen zwei Feinden (4142 und 6024, `tests/sim/between_foes.rs`) und das Hin und Her eines Nachzüglers an einer Feldgrenze (7049, `tests/sim/to_and_fro.rs`). Die nachgestellten Engstellen prüft `tests/sim/passing.rs`, den Platztausch am Ziel `tests/sim/at_the_goal.rs`. Einzelne Spielweisen misst `PACING_ONLY="Hard builder,Hard beginner"` zusammen mit `pacing`.
