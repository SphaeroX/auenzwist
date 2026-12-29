# Task_15: Wirtschaft des Computergegners – Theorie und Umsetzungsplan

Stand: 28.12.2026, vor dem ersten Code. **Gebaut wurde ein einfacheres Verfahren: Abschnitt 14 (29.12.2026) gilt, wo er den Abschnitten 1 und 4 bis 7 widerspricht.** Alle Festlegungen sind vom Agenten vorgeschlagen (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.

Kennzeichnung: **[G]** Quelle gelesen, meist als ausgelesener Text. **[S]** nur Suchtreffer oder Zusammenfassung. **[P]** Projektcode gelesen. **[T]** selbst gemessen oder gerechnet. **[R]** eigene Herleitung. **[F]** eigene Festlegung. **[U]** ungeprüfte Annahme. Links stehen in Abschnitt 12.

Einheiten: 1 Takt = 0,1 s, 600 Takte = 1 Minute. Mengen je Minute in **Zehnteln**, Werte in **Zehntelmünzen**. `Z = Arbeit + 2 · Weg` ist ein Umlauf in Takten.

## 1. Antworten auf die Fragen

1. **Bewertung, feste Baupläne oder Mischung?** Eine Mischung. Ein **Zielbild** je Schwierigkeit sagt, was am Ende stehen soll (Größe, Heer, Fähigkeiten). **Stufen** sagen, welche Art Bedarf vorgeht, und eine **Bewertung** wählt innerhalb der Stufe. Die Reihenfolge steht nirgends, sie folgt aus dem Bedarf. Eine Suche nach dem besten Bauplan ist nicht nötig (Abschnitt 4).
2. **Wie plant die KI Vorprodukte vorausschauend?** Sie rechnet vom Ziel rückwärts: Bedarf minus Lager minus Zufluss bis zum Termin. Fehlt etwas, prüft sie eine einzige Frage: Ist das Ziel **früher** erreicht, wenn vorher ein Erzeuger gebaut wird? Das ersetzt eigene Regeln je Ware (Abschnitt 5).
3. **Wie vermeidet sie Hin und Her?** Vier Mittel: ein gemerktes Ziel mit festem Bauplatz, ein Wechsel nur bei höherer Stufe oder 25 % Vorsprung, eine Sperre nach einer Ablehnung und Rechnung mit **geplanter** statt augenblicklicher Besetzung (Abschnitt 6).

## 2. Ausgangslage, gemessen

### 2.1 Die Siedlung des heutigen Computers

100 Karten, Startwerte 60000 bis 60099, 128 Felder. Der Spieler baut nach Plan und bildet Trupps aus, greift aber nie an. Median [T]:

| Stufe  | Minute | Bewohner | Soldaten | Betten | Holz | Stein | Nahrung | Münzen | Stimmung | Überschuss Nahrung je Minute |
| ------ | ------ | -------- | -------- | ------ | ---- | ----- | ------- | ------ | -------- | ---------------------------- |
| mittel | 3      | 22       | 0        | 22     | 47   | 8     | 95      | 81     | 73       | +15                          |
| mittel | 5      | 38       | 12       | 38     | 15   | 12    | 103     | 85     | 77       | +13                          |
| mittel | 8      | 54       | 22       | 54     | 12   | 22    | 119     | 144    | 79       | +20                          |
| mittel | 15     | 38       | 12       | 54     | 291  | 94    | 233     | 244    | 75       | +30                          |
| schwer | 8      | 54       | 22       | 62     | 17   | 45    | 110     | 130    | 75       | +19                          |
| schwer | 15     | 57       | 24       | 70     | 99   | 32    | 222     | 246    | 79       | +30                          |
| leicht | 15     | 38       | 22       | 38     | 350  | 68    | 240     | 210    | 75       | +18                          |

Daraus folgen vier Schwächen [R]:

- **Betten halten ihn auf.** In Minute 2 und 3 sind alle 22 Betten belegt, während 47 bis 63 Holz liegen. Der gebaute Spieler hat zur selben Zeit 25 und 30 Bewohner. Ursache: Das zweite Haus kommt erst nach Steinbruch und Kaserne.
- **Zwischen Minute 5 und 8 fehlt Holz** (Median 12 bis 15), der dritte Holzfäller steht aber an vorletzter Stelle der Liste.
- **Nahrung wird zu viel erzeugt.** Die Liste rechnet mit 11 je Platz. Ein Fischer bringt echt 15,5.
- **Ab Minute 12 liegt alles ungenutzt herum.**

### 2.2 Wer heute schon gut versorgt ist

Gegen den Maßstab aus Abschnitt 9 besteht der **heutige** Computer schon [T, je 100 Karten]: mittel 97, leicht 99, schwer 96 auf 128 Feldern, mittel 89 auf 96 und 94 auf 256 Feldern. Das Kriterium "95 von 100" beweist also allein **keine** Verbesserung. Es ist eine Untergrenze. Der Gewinn muss sich an Wachstum, Vorrat ohne Nutzen und Erholung nach Verlusten zeigen.

### 2.3 Rechenzeit

`find_place` für einen Platz, nativ [T]: 0,24 bis 0,40 ms auf 128, 0,56 bis 0,69 ms auf 256 Feldern, schlechtester Einzelwert 0,91 ms. Ohne Platz am Ufer sucht `next_building` heute bei jedem Gedanken neu, auf "schwer" also zehnmal je zehn Sekunden. Der Faktor zum Browser ist nicht gemessen [U].

## 3. Was eine gute Siedlung ausmacht

### 3.1 Wert und Rückzahlung je Arbeitsplatz

Werte je Stück aus `trade.rs` (Holz 0,8, Stein 1,3, Eisen 3, Nahrung 1). Leistung je Arbeiter aus `Task_10-economy.md`, Abschnitt 2.1 [T]. Rückzahlung = Baukosten durch Wert je Minute plus Bauzeit [R]:

| Betrieb      | Kosten in Münzen | Stück je Minute | Wert je Minute | Wert je Kopf | bezahlt nach |
| ------------ | ---------------- | --------------- | -------------- | ------------ | ------------ |
| Holzfäller   | 12               | 23,4            | 18,7           | 6,2          | 50 s         |
| Fischer      | 16               | 15,5            | 15,5           | 7,8          | 74 s         |
| Steinbruch   | 20               | 13,5            | 17,6           | 5,9          | 83 s         |
| Eisengrube   | 43,5             | 11,7            | 35,1           | 11,7         | 94 s         |
| Gemüsegarten | 16               | 9,6             | 9,6            | 4,8          | 112 s        |
| Käserei      | 51,5             | 18,9            | 18,9           | 6,3          | 181 s        |

Das gilt nur, solange jemand das Stück **braucht**. Ohne Bedarf ist der Wert null, denn verkaufen darf der Computer nur auf "schwer" als Antwort auf einen Markt.

**Haus:** Ein arbeitender Bewohner bringt 6,24 (Holz) + 0,83 (Münzen bei Stimmung 73) − 0,6 (Essen) = 6,47 je Minute. Acht bringen 51,7, das Haus kostet 20: **23 s**, dazu 15 s Bau und 54 s Zuzug (`8 · (140 − 73)` Takte). Kein anderer Bau zahlt sich so schnell aus, sofern Arbeit oder Waffen auf die Leute warten.

**Sorge um das Volk:** Schenke 74 Münzen für 8 Punkte Stimmung, bei 30 Leuten ohne Waffen 2,7 Münzen je Minute, also 27 Minuten. Der Zuzug wird von 67 auf 59 Takte schneller, was nur zählt, solange Betten frei sind. Brunnen und Schenke lohnen sich deshalb als Stimmung, nicht als Geschäft, und stehen in einer späten Stufe.

### 3.2 Leute je Bewohnerzahl

Bedarf an Nahrung `0,6 · N`, die Burg gibt 4. Mit 10 % Reserve und abwechselnd Fischer und Garten [R]:

| Bewohner | Bedarf je Minute | Plätze            | Ertrag mit Burg | Leute für Nahrung | Münzen je Minute, alle ohne Waffen |
| -------- | ---------------- | ----------------- | --------------- | ----------------- | ---------------------------------- |
| 22       | 13,2             | 1 Fischer         | 19,5            | 2 (9 %)           | 18                                 |
| 38       | 22,8             | Fischer, Garten   | 29,1            | 4 (11 %)          | 31                                 |
| 54       | 32,4             | 2 Fischer, Garten | 44,6            | 6 (11 %)          | 45                                 |
| 78       | 46,8             | 2 und 2           | 54,2            | 8 (10 %)          | 64                                 |

**Faustregel: Jeder Neunte sorgt für Nahrung.** Trotzdem entstehen Fischer und Garten beide früh, denn zwei Gerichte geben 14 Punkte Stimmung.

**Holz und Stein** für "mittel" von Minute 3 bis 13: vier Häuser 100, Kaserne 50, Steinbruch 25, Eisengrube 30, Schenke 35, Speicher 40, Garten 20, Holzfäller 15, fünf Trupps Speerträger 150, zusammen 465 Holz. Das sind 46 je Minute, zwei Holzfäller und die Burg bringen 50,8. Im Mittel reicht das, aber der Bedarf ballt sich zwischen Minute 4 und 8. Darum gehört die Frage nach dem dritten Holzfäller an den **Bedarf** und nicht an das Ende einer Liste.

Verteilung für 54 Bewohner: 6 Nahrung, 6 bis 9 Holz, 3 Stein, 3 Eisen, 1 Schenke, also 19 bis 22 Arbeiter, dazu 22 bis 30 Soldaten und 2 bis 6 Freie für Baustellen.

### 3.3 Reihenfolge der Engpässe

1. **Betten** (Minute 0 bis 4): Zuzug alle 7 s, das Haus ist nach 54 s voll.
2. **Holz** (Minute 3 bis 8).
3. **Stein** einmalig für die Kaserne (40, am Anfang liegen 30). Ohne Steinbruch wartet sie ewig.
4. **Leute** (ab Minute 5): Trupps nehmen 8 bis 12 auf einmal.
5. **Eisen**, nur für Ritter und Schildträger.
6. **Ab Minute 12 nichts mehr außer Leuten.** Überschuss gehört in Wege, Speicher und Palisade.

## 4. Verfahren im Vergleich

| Verfahren                                | Für                                                           | Gegen                                                              | Urteil                  |
| ---------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------- |
| A Feste Liste mit Bedingungen (heute)    | billig, erprobt                                               | sieht Engpässe nicht, jede neue Lage braucht eine neue Zeile       | nur als Vergleich       |
| B Eine einzige Nutzenzahl für alles      | eine Regel                                                    | Hunger, Rüstung und Stimmung haben keine gemeinsame Einheit        | verworfen               |
| C Suche nach dem schnellsten Bauplan     | nahe am Besten, begründbar                                    | braucht ein festes Ziel und ein Rechenmodell der ganzen Wirtschaft | verworfen               |
| D Bedarfsgraph mit rückfließendem Nutzen | plant Vorprodukte, erklärbar                                  | volle Verrechnung über viele Ziele ist schwer einzustellen         | Grundgedanke übernommen |
| **E Zielbild, Stufen, Bedarfsrechnung**  | **wenige Zahlen, jede in Sekunden oder Münzen, erklärt sich** | **Stufen sind gesetzt, nicht gelernt**                             | **gewählt**             |

Begründung:

- Miles und Kollegen lassen den Nutzen eines Ziels auf seine Voraussetzungen zurückfließen und verteilen Mittel gierig nach Nutzen je Kosten. Eine Formel für den Rückfluss nennt die Arbeit nicht [G1]. Hier ist jede Kette höchstens vier Glieder lang. Es genügt, dass **das Vorprodukt Stufe und Wert seines Ziels erbt** [R].
- Die Diplomarbeit von Stene setzt auf Rechnen und Vorhersagen statt Lernen und meldet, dass reine Regeln im Kampf unübersichtlich wurden [G2, nur die Zusammenfassung].
- Churchill und Buro suchen Baupläne mit Tiefensuche. Zwei ihrer Einsichten gelten auch ohne Suche: Ein Bauplan ist am schnellsten, wenn alles so früh wie möglich beginnt, und die Summe der Kosten sowie die Kette der Voraussetzungen geben untere Schranken für die Zeit [G3]. Die Schranke wird hier zur Wartezeit `T` aus Abschnitt 5.
- Zweistufiges Wählen, erst die Klasse und dann das Gewicht, ist ein bekanntes Muster [G4, G5]. Der zufällige Teil daraus entfällt: Der Computer soll nachvollziehbar sein.

**Die einfachste Fassung zuerst.** Verglichen wird mit A auf frischen Startwerten. Misst E gleich gut, bleibt das Teil weg, das nichts bringt (Reihenfolge der Kürzung: Standortwert Schutz, Speicherplatz, Trampelpfade zu Wegen).

## 5. Modell

### 5.1 Lage

Eine reine Funktion bildet aus eigenen Zahlen die `Lage`: Lager, Zufluss, Bewohner, Betten, freie Leute, Bauten und Baustellen. Vom Gegner enthält sie nur, was ein Spieler sieht (Abschnitt 8).

- **Zufluss** `E_w` = Burg (40 Zehntel Holz, 40 Nahrung) + Summe von `10 · output(id)` über fertige und im Bau befindliche Betriebe, **bei voller Besetzung**. Baustellen zählen mit, sonst baut er doppelt.
- **Verbrauch** Nahrung `V = 6 · N'` Zehntel mit `N' = min(Betten mit Baustellen, Ziel)`.

### 5.2 Stufen und Ziele

| Stufe     | Ziel                    | Bedingung                                                                          |
| --------- | ----------------------- | ---------------------------------------------------------------------------------- |
| 1 Not     | Nahrungsplatz           | `E_Nahrung · 10 < 11 · V`                                                          |
| 2 Heim    | Haus                    | Betten unter dem Ziel und freie Betten ≤ Zuzug während der Vorlaufzeit             |
| 3 Wehr    | Kaserne, Antwort, Eisen | Kaserne fällig (5.4), oder `missing_for_answer`                                    |
| 4 Werk    | Speicher, Wege, Markt   | Rückzahlung unter der Grenze (7.2), Markt und Festwiese nur wie heute auf "schwer" |
| 5 Behagen | Schenke, Turm           | Zielbild noch nicht erreicht                                                       |

Innerhalb einer Stufe zählt `Wert = 1000 · Nutzen je Minute / Kosten`, bei Gleichstand die kleinere Nummer der Art. Stufe 2 verlangt außerdem Arbeit oder Rekrutenbedarf für die neuen Leute. **Ist Stufe 3 fällig, geht sie vor Stufe 2.**

### 5.3 Vorprodukte: lohnt ein Erzeuger?

Für ein Ziel mit Kosten `K_w`, Lager `S_w` und Zufluss `E_w`:

```text
T   = größtes w von  ceil((K_w − S_w) · 6000 / E_w)      0, wenn genug da ist; unerreichbar, wenn E_w = 0
t1  = Wartezeit, bis der Erzeuger p der knappsten Ware bezahlt ist
L   = Bauzeit(p) + Arbeit(p) + 2 · Weg(p)
S'  = S + (t1 + L) · E / 6000 − K_p
T'  = t1 + L + ceil(max(0, K − S') · 6000 / (E + P_p))
```

**Baue p zuerst, wenn `100 · T' ≤ 80 · T`** und genug Leute frei sind oder während `L` zuziehen. Die 20 % Abstand sind [F]. Das ist die Nettorechnung mit Vorlaufzeit aus der Materialplanung [G6], angewandt auf Bauvorhaben [R].

`K` ist nicht nur das nächste Ziel, sondern das **Bündel** aller Ziele, die im Planungszeitraum `H` fällig werden, samt nächstem Trupp. `H`: leicht 1, mittel 2, schwer 3 Minuten [F]. Das ist der Kern der Schwierigkeit: Wer weiter schaut, sieht den Engpass früher.

Braucht der Erzeuger selbst etwas, wiederholt sich die Rechnung mit ihm als Ziel, höchstens vier Glieder tief. Für Ketten gilt dasselbe in Stück: `netto = max(0, brutto − Lager)`, Schübe = `ceil(netto / Ausbeute)`, Einsatz = Schübe · Einsatz je Schub.

### 5.4 Rückwärts vom Termin

Die Kaserne ist fällig ab `erste Fehde − Trupps · Ausbildung − Bauzeit − 600 Takte Sparen`. Auf "mittel": 3600 − 2 · 250 − 250 − 600 = **2250** (Minute 3:45).

### 5.5 Rücklage

Was für das gemerkte Ziel fehlt, ist gebunden. Trupps, Wege und Palisade dürfen nur ausgeben, was darüber hinaus liegt. Sonst wird immer nur das Billigste gebaut [S1]. Ausnahme wie heute: Bei einem Rückstand des Heeres geht die Ausbildung vor.

## 6. Gegen das Hin und Her

Kinny und Georgeff verglichen Festhalten und Umplanen. Festhalten war besser, solange die Welt sich langsam ändert oder Denken etwas kostet. Am besten war Festhalten **mit Reaktion auf wenige wichtige Ereignisse**; auf jede neue Gelegenheit zu reagieren war meist schlechter als stures Festhalten [G7]. Trägheit, Sperrzeit und Warten bis zum Abschluss nennt auch die Einführung in Nutzenverfahren [G4]. Daraus [F]:

1. **Gemerktes Ziel** `{Art, Grund, seit, Platz}`. Es bleibt bis zum Bau.
2. **Wechsel nur**, wenn eine höhere Stufe Bedarf meldet, das Ziel unmöglich oder überflüssig wird, oder in derselben Stufe `100 · neu ≥ 125 · alt`.
3. **Sperre** von 300 Takten je Art nach einer Ablehnung oder ergebnislosen Suche. Behebt auch die ständige Ufersuche.
4. **Getrennte Schwellen**, wo es Schalter gibt: Vorrang für Nahrung an unter 1 Minute Vorrat, aus ab 2 Minuten (wie `is_food_short`).
5. **Geplante Besetzung** in jeder Rate. Wer mit der augenblicklichen rechnet, sieht nach jeder Ausbildung einen Nahrungsmangel, der keiner ist.
6. **Er reißt nichts ab**, um umzubauen.

## 7. Standorte

### 7.1 Wert eines Platzes

`Punkte = Weg + Gefahr / 4`, der kleinste Wert gewinnt, bei Gleichstand wie heute die Ordnung `(Punkte, x, y)`.

- **Weg** in Takten zum nächsten Lager aus dem vorhandenen Feld. Er geht unmittelbar in die Leistung ein: Holzfäller 27 je Minute bei Weg 64, 22 bei 96.
- **Gefahr** = `max(0, Gehweg Feind–Burg − Gehweg Feind–Platz)`. Wer vor der eigenen Burg baut, zahlt. Der Fluss steckt darin, denn der Gehweg führt über Furten und nicht durch die Luft. Gehwege statt Luftlinie empfiehlt auch Mark, sobald Hindernisse da sind [G8]. Der Teiler 4 ist [F].
- **Ufer** bleibt Bedingung der Betriebe, die es brauchen. Die Anlegestelle behält ihren Wert für Strömung.

Eine volle Einflusskarte ist hier nicht nötig: In der Wirtschaft gibt es eine einzige bekannte Gefahrenquelle, die Burg. Karten aus sichtbaren Trupps gehören zu Task_16. `find_place` bleibt unverändert, weil auch die Testspieler damit bauen.

### 7.2 Speicher und Wege

Heute steht der Speicher nahe der Burg und verkürzt kaum einen Weg. Richtig steht er dort, wo er die Summe `P(neuer Weg) − P(alter Weg)` der eigenen Betriebe am stärksten hebt. Rechnung für drei Gärten bei 98 Takten Weg, danach 30: 9,5 auf 15,0 je Garten, zusammen 16,5 je Minute. Der Speicher kostet 58 Münzen, bezahlt nach 3,5 Minuten.

Ein Weg halbiert die Gehzeit und kostet 1 Holz je Feld. Holzfäller bei 92 Takten, 11 Felder: 23,4 auf 30,8 je Minute, das sind 5,9 Münzen für 8,8, bezahlt nach 1,5 Minuten. **Grenze [F]: Wege unter 2 Minuten, Speicher unter 5 Minuten Rückzahlung.** Frühere Messungen zeigen, dass Wege kaum Siege bringen (`docs/demo.md`). Sie sind also Zierde mit kleinem Nutzen und dürfen nie Holz binden, das ein Ziel braucht.

## 8. Was der Computer wissen darf

Es gibt keinen Nebel. Was die Oberfläche vom Gegner zeigt [P]:

| Sichtbar                                                                     | Nicht sichtbar                                                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Bauten mit Art, Ort und Baufortschritt, Mauern mit Zustand, Belagerungsgerät | Waren, Münzen, Stimmung, Bewohner (Bewohner und verdiente Münzen erst im Rückblick am Ende) |
| Trupps mit Art, Ort und Mannstärke                                           | Ausbildung in der Kaserne, Leistung und Besetzung der Betriebe                              |
| Preise am gemeinsamen Markt                                                  | wer was gekauft hat                                                                         |

Der Zustand für die Anzeige enthält zwar alle Zahlen beider Seiten, gezeigt werden sie nicht. Maßgeblich ist die Anzeige.

**Befund:** `Opponent::hostile_iron` liest `trade.stores[Spieler].bought[EISEN]`. Das kann ein Spieler nicht sehen. Zwei Prüfungen in `trade_answer.rs` (Zeilen 55 und 61) halten das Verhalten fest, und sie setzen den Preis danach auf null, sodass sich der Kauf auch nicht aus dem Preis ableiten lässt. Vorschlag: Das Eisen gehört zum Heer und bleibt unverändert, aber die Marktansicht nennt künftig beiden Seiten, wie viel Eisen die andere gekauft hat. Dann ist es offenes Wissen. Bis dahin ist es die einzige benannte Ausnahme.

**Sicherung durch Bauweise:** Das neue Modul entscheidet nur aus `Lage`. Ein Test verändert beim Spieler alles Unsichtbare (Waren, Münzen, Stimmung, Speisen, Schlangen der Kaserne) und verlangt dieselbe Entscheidung. Ein zweiter vergleicht jeden Befehl mit der Antwort, die ein Spieler in derselben Lage bekäme.

## 9. Maßstab "wachsend und versorgt"

Festgelegt **vor** dem Bau, danach nicht mehr zu lockern. Eine Karte besteht nur, wenn **alle** Punkte gelten. Gemessen wird bis Minute 15 oder bis zum Ende der Partie (dann zählen nur die erreichten Minuten), gegen den friedlichen Bauspieler aus `tests/sim/common/builder.rs` (`peace: true`).

| Nr. | Bedingung                                                                                    | Grund                                                                                                                            |
| --- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| W1  | Bewohner **plus Gefallene** mindestens 30, 50, 56 in Minute 5, 10, 15 ("leicht": 22, 34, 34) | Zwei volle Häuser; 90 % von 54 Betten; volle Stadt und Ersatz. Gefallene zählen, damit Krieg nicht als schlechte Wirtschaft gilt |
| V1  | Kein einziger Takt Hunger                                                                    | Hunger kostet 35 Punkte Stimmung und stoppt den Zuzug                                                                            |
| V2  | Ab Minute 3 zu jeder vollen Minute: Zufluss an Nahrung ≥ Verbrauch und Vorrat ≥ 1 Minute     | ohne Zehren vom Anfangsvorrat                                                                                                    |
| V3  | Ab Minute 3 Stimmung ≥ 60                                                                    | 15 über der Schwelle für Zuzug, also auch nach Verlusten sicher                                                                  |
| V4  | Minute 5 bis 15: im Mittel ≥ 85 % der Arbeitsplätze besetzt                                  | Betriebe ohne Leute sind Fehlplanung                                                                                             |
| V5  | Keine Baustelle älter als 3 Minuten, kein Betrieb länger als 2 Minuten ohne Weg              | nichts bleibt hängen                                                                                                             |
| V6  | Minute 10: Holzfäller, Steinbruch, Haus, Kaserne, Schenke und zwei Arten Nahrung stehen      | Siedlung ist vollständig                                                                                                         |

**Verlangt:** mindestens 95 von 100 auf 128 Feldern, "mittel". Dazu berichten: "leicht" und "schwer", 96 und 256 Felder. Die Startwerte 60000 bis 60099 sind verbraucht. Der Nachweis läuft einmalig auf **910000 bis 910099**, die beim Einstellen niemand ansieht.

**Vergleichswert heute** (2.2): 97, 99, 96, 89, 94. Fehler heute: Nahrungsbilanz, Stimmung nach Verlusten, auf 96 Feldern fehlende Bauten [T]. W1 kam erst nach der Zählung dazu; die kleinsten gemessenen Werte liegen überall darauf oder darüber, die Zahlen ändern sich also nicht. Zusätzlich zu messen, ohne Schwelle: Bewohner in Minute 3 (heute 22), Holz und Münzen in Minute 15 (heute 291 und 244).

## 10. Testorakel

Alle Zahlen von Hand nachgerechnet, Wege 64 Takte, wenn nichts anderes steht. **O1 bis O11 gehören zum Entwurf; welche hinfällig sind, steht in Abschnitt 14.3.**

| Nr. | Eingabe                                                                  | Erwartung                                                                                         |
| --- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| O1  | Zufluss Nahrung 40 + 155 + 96 = 291 Zehntel, `N'` = 44                   | `2910 ≥ 11 · 264 = 2904`: kein Nahrungsplatz                                                      |
| O2  | dasselbe, `N'` = 46                                                      | `2910 < 11 · 276 = 3036`: Nahrungsplatz                                                           |
| O3  | Kaserne, Holz genug, Stein 30 von 40, kein Zufluss an Stein              | `T` unerreichbar, Steinbruch `L` = 150 + 328 = 478, `T'` = 478 + 375 = **853**: Steinbruch zuerst |
| O4  | Holz 10, Zufluss 580, Bündel 250, Holzfäller 15 Holz, +270               | `T` 2483, `t1` 52, `L` 448, `S'` 43, `T'` **1962** ≤ 1986: Holzfäller zuerst                      |
| O5  | dasselbe, Bündel 220                                                     | `T` 2173, `T'` 1750 > 1738: sparen                                                                |
| O6  | dasselbe, Bündel 100                                                     | `T` 932, `T'` 903 > 745: sparen                                                                   |
| O7  | 22 Betten, Stimmung 73, Haus bezahlbar: Vorlauf 150 Takte, Zuzug alle 67 | 3 Zuzüge. Bei 20 Bewohnern (2 frei) bauen, bei 18 (4 frei) nicht                                  |
| O8  | Kaserne auf "mittel"                                                     | fällig ab Takt 2250                                                                               |
| O9  | Ziel mit Wert 100, daneben 124, dann 125                                 | bleibt, wechselt                                                                                  |
| O10 | Zwei Werte tauschen jeden Gedanken zwischen 100 und 110                  | in 1000 Gedanken kein Wechsel                                                                     |
| O11 | Platz A: Weg 60, 40 Takte vor der Burg. Platz B: Weg 66, dahinter        | 70 gegen 66: B                                                                                    |
| O12 | Garten, Weg 98 / 49 / 30                                                 | 95 / 129 / 150 Zehntel je Minute                                                                  |
| O13 | Holzfäller, Weg 92 / 46                                                  | 234 / 308 Zehntel je Minute                                                                       |
| O14 | 36 Brot gewünscht, Lager 6 Brot, 1 Mehl, 3 Korn                          | 2 Schübe Brot, 6 Mehl, netto 5, 2 Schübe Mehl, 8 Korn, netto 5                                    |
| O15 | Einziger Nahrungsplatz neben dem Fischer brennt ab, `N'` = 46            | nächstes Ziel ist Stufe 1, vor allem anderen                                                      |
| O16 | Waren, Münzen, Stimmung und Kasernenschlange des Spielers verändert      | gleiche Entscheidung                                                                              |

Dazu Eigenschaften über viele Karten: gleicher Startwert ergibt gleiche Befehle, Laden und Weiterspielen ergibt dieselbe Prüfsumme, jeder Befehl des Computers ist für einen Spieler erlaubt.

## 11. Fallstricke und bestehende Prüfungen

### 11.1 Zahlen

- **Erst malnehmen, dann teilen.** Größter Zwischenwert `K · 6000`: bei 10 000 Stück 6 · 10⁷, passt in `i32`. `1000 · Nutzen` ebenso. Vergleiche über Kreuz statt über Quotienten.
- **Teilen durch null:** `E_w = 0` ist ein eigener Fall, keine große Zahl. Baufläche ohne Weg (`FAR`) vor dem Rechnen aussondern.
- `output()` rundet ab. Bei kleinen Raten in Zehnteln rechnen, also `load · 10` vor dem Teilen.
- **Keine Reihenfolge aus Zufall:** Gleichstand immer nach Nummer.
- Zuzug nur zählen, wenn die Stimmung mindestens 45 ist. `140 − Stimmung` ist dann nie unter 40.

### 11.2 Zeit

Höchstens **eine** Platzsuche je Schritt, das Ergebnis wird im Ziel gemerkt und beim Bau erneut geprüft. Das hält die Spitze nativ unter 1 ms (2.3). Scheiben über mehrere Schritte, bei denen die Antwort mit der Zahl der Scheiben später kommt [G9], erst einführen, wenn der schlechteste Schritt im Browser 2 ms übersteigt. Dann gehören Zeile und bester Fund in den Zustand.

### 11.3 Prüfungen, die das heutige Verhalten festhalten

| Datei und Zeile                                     | Was gilt                                                                 | Folge für den Entwurf                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------- |
| `land_balance.rs:297`                               | "mittel", 128 Felder: Betten bis Minute 15 **genau 54**                  | Ziel 52 Bewohner und Hausregel bleiben                    |
| `land_balance.rs:305`, `folk_balance.rs:233`        | 15 bis 23 von 24 Siegen, mit Sorge mindestens 15                         | Tempo nur in kleinen Schritten heben, **größtes Risiko**  |
| `folk_balance.rs:241`                               | "schwer": Käse in mindestens 4 von 12 Partien                            | Käserei ab 60 Bewohnern als nächster Nahrungsplatz        |
| `trade_opponent.rs:33`, `:40`                       | Handel nur auf "schwer" als Antwort                                      | keine eigene Marktplanung                                 |
| `trade_answer.rs:55` bis `:101`                     | Ritter nach Eisen, Verkauf ab 210, Festwiese nur bei Markt **und** Wiese | unverändert übernehmen                                    |
| `war_opponent.rs:69` bis `:117`                     | Schmiede nur als Antwort, nie auf "leicht"                               | kein Werkzeug als eigenes Ziel                            |
| `opponent.rs:201`, `:226`                           | Burg ohne Ufer wächst; drei Truppenarten in 10 Minuten                   | Garten als Ersatz                                         |
| `walls_opponent.rs:31`, `:76`, `walls_rules.rs:235` | Ring auf "mittel" bis Minute 22, erst das Tor                            | Holz für die Palisade nicht dauerhaft binden              |
| `balance.rs:233` bis `:516`                         | Siege, Dauer, erster Angriff, kein Trupp hängt (Startwerte 19 bis 26)    | jede Änderung der Bauplätze kann neue Engstellen erzeugen |
| `land_match.rs:54` bis `:70`, `stuck.rs:50`         | erobert schlafende Burgen, mindestens 6 Bauten                           | mitlaufen lassen                                          |
| `numbers.rs:39`                                     | jede Quelldatei steht in `rules.rs`                                      | neues Modul dort eintragen                                |

Ungefährlich, weil sie nur Regeln oder das Heer prüfen: `tactics.rs`, `war_rules.rs`, `match_flow.rs`, `ways.rs:507`, `reinforce.rs:373`, `folk.rs:170`, `field_state.rs`. Aufzeichnungen (`*_recording.rs`) rechnen ihre Vergleichswerte neu.

Spielstände: Der Fingerabdruck der Regeln ändert sich, alte Stände passen dann nicht mehr. Das ist heute bei jeder Regeländerung so.

### 11.4 Grenzen des Modells

- Raten sind Mittelwerte. Trägerstau, Brand und volle Lager kommen nicht vor.
- Die Stufen sind gesetzt. Ob "Wehr vor Heim" zur Fälligkeit richtig ist, zeigt nur die Messung [U].
- Ein stärkerer Aufbau hebt die Siege des Computers. Gegensteuern über `H`, Bewohnerziel und Trupptempo, nicht über Verbote.

## 12. Quellen

- [G1] Miles, Quiroz, Leigh, Louis, Co-Evolving Influence Map Tree Based Strategy Game Players, 2007: <https://www.cse.unr.edu/~quiroz/inc/docs/cig2007.pdf>
- [G2] Stene, Masterarbeit, NTNU 2006: <https://hdl.handle.net/11250/251139>. Nur Zusammenfassung und Angaben gelesen. Der Volltext (20,6 MB) wäre ein Download und wurde nicht geöffnet.
- [G3] Churchill, Buro, Arbeit zur Optimierung von Bauplänen, AIIDE 2011: <https://cdn.aaai.org/ojs/12435/12435-52-15963-1-2-20201228.pdf>
- [G4] Graham, An Introduction to Utility Theory, Game AI Pro, Kapitel 9: <https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf>
- [G5] Dill, Dual-Utility Reasoning, Game AI Pro 2, Kapitel 3: <https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter03_Dual-Utility_Reasoning.pdf>
- [G6] Materials Requirements Planning: <https://en.wikiversity.org/wiki/Materials_Requirements_Planning>
- [G7] Kinny, Georgeff, Commitment and Effectiveness of Situated Agents, IJCAI 1991: <https://ijcai.org/proceedings/1991/13>
- [G8] Mark, Modular Tactical Influence Maps, Game AI Pro 2, Kapitel 30: <https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter30_Modular_Tactical_Influence_Maps.pdf>
- [G9] Time Slicing: <https://allenchou.net/2021/05/time-slicing>
- [S1] Diskussion über Sparen auf Bauziele: <https://gamedev.net/forums/topic/587983-question-resource-production-in-rts-games/4734949/>

## 13. Abweichungen vom Plan und offene Punkte

1. **Kein Bedarfsgraph mit verrechnetem Nutzen**, sondern Vererbung von Stufe und Wert (Abschnitt 4).
2. **Keine Einflusskarte** in der Wirtschaft, nur Gehwege. Die Karte kommt mit Task_16.
3. **Keine Suche in Scheiben**, solange eine Suche je Schritt reicht.
4. **"95 von 100" ist heute fast erreicht.** Es taugt als Untergrenze, nicht als Beleg für Fortschritt.
5. **Handel bleibt Antwort.** Freies Kaufen und Verkaufen verbieten die bestehenden Prüfungen und frühere Messungen.
6. **Verstecktes Wissen** beim gekauften Eisen (Abschnitt 8): Entscheidung nötig.
7. Offen: Rechenzeit im Browser, der Wert der 20 % und 25 %, der Teiler der Gefahr, die Länge von `H`. Vorgehen: mit Startwerten unter 60000 einstellen, mit frischen prüfen.

## 14. Was gebaut wurde und warum einfacher

Vom Agenten entschieden (Auftrag vom 2026-12-25). Code: `steward.rs` (Wahl), `town.rs` (Ausführung), `roads.rs` (Wege), `sight.rs` (was er vom Gegner sieht).

### 14.1 Verfahren

Aus dem Zielbild folgt eine Liste offener Bedürfnisse. Jedes hat eine feste **Stufe**, die kleinste gewinnt. Es gibt keinen Wert je Kosten, keinen Zeitvergleich `T` gegen `T'` und keine Vorausschau `H`: Dass der Erzeuger vor dem Verbraucher kommt, steht in den Stufen, und der Bedarf an Holz und Stein wird über das ganze Zielbild gerechnet.

| Stufe | Bedürfnis | Bedingung |
| ----- | --------- | --------- |
| 5 | Holzfäller | keiner da |
| 10 | Nahrungsplatz | Zufluss unter `6 · Bewohner` (Zehntel je Minute) |
| 11 | Nahrungsplatz | ab Minute 5: Vorrat unter 0,9 je Bewohner und Zufluss unter dem Doppelten des Verbrauchs |
| 20, 22 | zweiter, dritter Holzfäller | `(geplantes Holz − Lager) · 10 > 10 · Zufluss`, also mehr als 10 Minuten Arbeit, und genug Leute |
| 24 | Garten, Schenke ab 40 Bewohnern | keiner da |
| 25 | Haus | Betten unter dem Ziel und fast voll |
| 28 | Steinbruch | geplanter Stein liegt nicht im Lager |
| 30 | Nahrungsplatz | Zufluss unter 120 % dessen, was bei vollen Betten gegessen wird |
| 32 | Kaserne | keine da |
| 40 bis 53 | Schenke, Markt, Eisen, Antwort, Speicher, Festwiese, Turm, weitere | siehe `needs` |
| 60 | Brunnen | nur "leicht", ab Minute 12 |

- **Not geht vor Heer:** Stufe 5, 10 und 11 kommen vor Ausbildung und Auffüllen, alles andere wartet, solange das Heer hinter seinem Plan liegt.
- **Wechsel** nur zu einer Stufe mit kleinerem Zehner. **Ruhe** von 300 Takten nach vergeblicher Suche. Der Bauplatz wird erst beim Befehl gesucht.
- **Vorrang für Nahrung:** an unter 40 Vorrat, aus ab 80; an, wenn Leute fehlen, aus ab vier Leuten Überschuss.
- **Über das Zielbild hinaus** wächst die Stadt nur, solange weniger als 12 Leute (ein Trupp) ohne Arbeit und Waffen sind.
- **Kaserne ohne Termin.** Der Rückwärtsschritt aus 5.4 (Takt 2250) rechnete nur mit der eigenen Fehde. Gebaut standen die ersten Männer dadurch auf "mittel" erst nach rund 7 Minuten, und zwei frühe Trupps nahmen in 34 von 60 Partien die Burg. Ohne Termin steht der erste Trupp nach dreieinhalb Minuten, und keine fällt.

### 14.2 Weggelassen

- **Zeitvergleich, Wert je Kosten, Vorausschau, 25 % Abstand:** Die einfachere Fassung erfüllt den Maßstab aus Abschnitt 9 auf 98 bis 100 von 100 Karten je Fall (97 auf 96 Feldern "schwer"). Ein direkter Vergleich beider Fassungen wurde nicht gemessen.
- **Standort des Speichers (7.2) und Rückzahlungsgrenzen:** nicht gebaut und nicht gemessen. Der Speicher steht nahe der Burg.
- **Gehweg statt Luftlinie bei der Gefahr (7.1):** Gerechnet wird mit der Luftlinie, der Fluss geht nur über den Weg zum Lager ein.

Gebaut und gemessen (je zwei Reihen, Startwerte 2000 bis 2119 und 2200 bis 2319, Siege des Spielers in Prozent; das übrige Verhalten jeweils gleich):

| | mittel | schwer |
| - | ------ | ------ |
| ohne Wege, ohne Schutz | 71, 78 | 36, 38 |
| mit Wegen | 67, 72 | 35, 37 |
| mit Wegen und Schutz (Teiler 4) | 64, 64 | 28, 34 |

Beides macht den Computer also stärker und blieb. Den Vorsprung gleichen weniger Ritter ("mittel") und weniger Bewohner ("schwer") aus. Der Teiler ist jetzt 2, damit die Siedlung sichtbar hinter der Burg liegt.

### 14.3 Orakel

- **Hinfällig**, weil es die Rechnung nicht gibt: O3 bis O6 (`T`, `T'`), O8 (Termin der Kaserne), O9 (25 %), O14 (Ketten). O1 und O2 galten für 10 % Reserve.
- **Weiter gültig:** O10 (kein Wechsel in 1000 Gedanken), O12, O13, O15, O16. O7 gilt dem Sinn nach, die Schwelle sind `spare_beds` freie Betten. O11 ebenso: Ein Feld näher am Gegner zählt wie ein halbes Feld mehr Weg.
- **An ihre Stelle treten** diese Handrechnungen, geprüft in `tests/sim/steward.rs`:
  - 44 Betten essen 26,4 je Minute, ein Fünftel mehr sind 31,68: Bei 316 Zehnteln fehlt ein Nahrungsplatz, bei 317 nicht. 20 statt 10 %, weil Träger auf vollen Wegen weniger bringen als gerechnet.
  - 22 Bewohner essen 13,2: 131 Zehntel sind Hunger, 132 nicht.
  - 40 Bewohner brauchen 36 Vorrat (90 Sekunden).
  - Zielbild "mittel" ab 22 Betten: vier Häuser 100, Kaserne 50, Steinbruch 25, Eisengrube 30, Schenke 35, Speicher 40, fünf Trupps 150, zusammen 430 Holz. 38 je Minute bringen in 10 Minuten 380: Der dritte Holzfäller fehlt unter 50 Holz im Lager. 10 Minuten, weil bis Minute 13 alles stehen soll (3.2).
  - Stein für Kaserne 40, Schenke 20, Speicher 20, Eisengrube 15, zusammen 95.
