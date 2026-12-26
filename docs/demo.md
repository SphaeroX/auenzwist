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
  | leicht | Aufbauer | 120 / 0 / 0 | 15, 17, 18, 19, 33 |
  | leicht | Aufbauer, füllt Trupps auf | 120 / 0 / 0 | 15, 17, 18, 19, 31 |
  | leicht | Anfänger ohne Ritter | 120 / 0 / 0 | 15, 17, 21, 24, 44 |
  | leicht | Verteidiger, greift nie an | 6 / 114 / 0 | 57, 60, 60, 60, 60 |
  | mittel | Aufbauer | 103 / 17 / 0 | 14, 21, 24, 29, 59 |
  | mittel | Aufbauer, füllt Trupps auf | 102 / 18 / 0 | 14, 21, 24, 30, 59 |
  | mittel | Anfänger ohne Ritter | 75 / 45 / 0 | 14, 26, 31, 44, 58 |
  | mittel | Verteidiger, greift nie an | 2 / 118 / 0 | 14, 55, 59, 60, 60 |
  | schwer | Aufbauer | 61 / 59 / 0 | 12, 27, 34, 44, 56 |
  | schwer | Aufbauer, füllt Trupps auf | 50 / 70 / 0 | 12, 29, 35, 46, 60 |
  | schwer | Anfänger ohne Ritter | 30 / 90 / 0 | 12, 27, 34, 47, 59 |
  | schwer | Verteidiger, greift nie an | 0 / 120 / 0 | 12, 41, 52, 57, 60 |

  | Stufe | Frühester erster Schaden | Wer nichts tut (Median) |
  |---|---|---|
  | leicht | 9:28 | verliert, 18 min |
  | mittel | 7:48 | verliert, 12 min |
  | schwer | 7:03 | verliert, 12 min |

  Vom Agenten entschieden (Auftrag vom 2026-12-25): Auf neuen Ländern hat der Computer auf "mittel" 54 statt 66 Bewohner als Ziel und auf "schwer" weniger Ritter (`Difficulty::data_on`). Mit den alten Werten gewann der Aufbauer auf "mittel" 180 von 240 Partien, der Anfänger nur 117; mit den neuen sind es 201 und 162, wer auffüllt 195 (Startwerte 2000 bis 2119 und 3000 bis 3119). Über die drei Spielweisen sind das 78 % Siege, auf dem Land mit 96 Feldern 74 %. Eine Gegenprobe mit anderen Startwerten (5000 bis 5119) ergab 105, 102 und 85 Siege von 120, also 81 %.

  Beide Tabellen sind mit Volk und Speisen neu gemessen (26.12.2026), die Zahlen im Absatz darüber stammen von davor. Über drei Reihen (Startwerte 2000 bis 2119, 7000 bis 7119 und 9000 bis 9119) und die ersten drei Spielweisen, je Stufe also 1080 Partien, gewinnt der Spieler:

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

  Bekannte Abweichung: Wer für sein Volk sorgt, liegt damit auf "schwer" über dem Ziel von rund 40 %. Vom Agenten entschieden (Auftrag vom 2026-12-25): Das bleibt bis zur Wirtschaft des Computers in Task_15. Zwei Versuche mit den Startwerten 2000 bis 2119 halfen nicht. Baut der Computer ab 60 Bewohnern Brunnen und Festwiese, gewinnt der Spieler ohne die drei Gebäude nur noch 74 statt 141 von 360 Partien, mit ihnen 123 statt 187. Baut er nur den Brunnen, sind es 124 und 184.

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
- **Wege** (vom Agenten entschieden, Auftrag vom 2026-12-25): Eine Strecke geht von Punkt zu Punkt, höchstens 24 Felder (96 m) auf einmal, und kostet 1 Holz und 1 Sekunde Bauzeit je neuem Feld. Sie wirkt, sobald sie fertig ist. Träger gehen darauf doppelt so schnell, Trupps vier Zehntel schneller. Das gilt für beide Seiten, auch auf Wegen des Gegners. Trupps wählen einen Weg, wenn sie damit mindestens ein Zehntel der Zeit sparen. Auf neuen Ländern wirken die ausgetretenen Pfade von den Burgen zu Märkten und Übergängen von Anfang an genauso. Jeder sichtbare Weg wirkt, auch der kahle Platz vor dem Burgtor (6 x 2 Felder, auf neuen Ländern). Pfade von Haus zu Haus gibt es deshalb nicht mehr, und das Land mit 96 Feldern zeigt keine. Der schmale kahle Streifen rund um Gebäude ist kein Weg. Ein Haus darf auf einem Weg stehen und unterbricht ihn dann; das Band sagt es vor dem Bauen, das Fenster des Wegs danach. Ist das Haus fort, ist der Weg wieder da. Fahrspuren hat nur ein fertiger gebauter Weg, Pflöcke und Schnur stehen an einem, der noch nicht wirkt. Der Computer baut selbst keine Wege, nutzt aber alle.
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
- **Zuzug und Wegzug:** Ab Stimmung 45 ziehen Leute zu, wenn Betten frei sind. Von 35 bis 44 kommt und geht niemand. Unter 35 zieht nach 20 Sekunden der erste fort, dann alle 15 Sekunden einer, aber nie einer der letzten 6, die nicht Soldat sind. Steigt die Stimmung vorher auf 35, beginnt die Frist neu. Leben 2 Minuten lang mehr Leute im Ort, als Betten da sind, zieht auch bei guter Stimmung alle 15 Sekunden einer fort, bis jeder ein Bett hat. Auch dann bleiben die letzten 6, und Soldaten gehen nie.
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
- **Abriss** erstattet 50 %, eine Baustelle 100 %, auch bei Wegen (abgerundet). An der eigenen Burg erholen sich auch die Trefferpunkte der Trupps.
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

Diese Teile sind in den abgenommenen Kern-Screens nicht gezeichnet. Sie nutzen nur abgenommene Bausteine und Tokens und gelten als vorläufig, bis der Nutzer sie abnimmt:

- Ausbildung im Waffenhaus, Partie einrichten
- Einführung mit dem Rat für die Fehde
- Auffüllen, Zusammenlegen und Entlassen samt Mannstärke und Rückfrage
- Meldungen über mürbe Mauern in Minute 22 und über den Verfall in Minute 35 und 40, der dauernde Hinweis auf den Verfall und das Ende durch Verfall

Abweichungen von abgenommenen Tafeln, vom Agenten entschieden (Auftrag vom 2026-12-25), vom Nutzer noch nicht abgenommen:

- "Laden": kein Ladestand in MB, sondern "Das dauert nur einen Augenblick." Das Spiel lädt nur rund 5 MB, die übrige Zeit malt es die Landschaft.
- "Browser zu alt": Die Karte liegt auf dem Startbild, der Text nennt auch WebGPU.

Bauleiste (Tafeln `DeskBuild`, `DeskWay`, `DeskFolkTiles`, `DeskFolkBuild`):

| Punkt | Stand |
|---|---|
| Hauptknopf | wie die Tafel: Hammer und "Holzfäller bauen", gesperrt pergamentgrau |
| Kachel "Weg", Band mit Länge, Preis, Grund, "Ende wechseln", "Fertig" | wie die Tafel |
| Preise als Zahl mit Bild statt "20 Holz", fehlende Ware als rote Zahl | bleibt. Bei vierzehn Kacheln nebeneinander hat "35 Holz, 20 Stein, 20 Münzen" keinen Platz; die Beschriftung für Vorleseprogramme nennt alles in Worten |
| schmalere Kacheln, kein Blätterpfeil | bleibt. Ab 1440 Pixel sind alle auf einen Blick zu sehen; darunter und neben dem Band für den Bauplatz läuft die Reihe seitlich; die gewählte Kachel rückt von selbst ins Bild |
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
