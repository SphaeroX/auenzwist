# Task_10: Warenketten, Markt und Flöße – Theorie und Umsetzungsplan

Stand: 26.12.2026, vor dem ersten Code. Alle Festlegungen sind vom Agenten vorgeschlagen (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.

Kennzeichnung: **[G]** Quelle gelesen, über ein Abrufwerkzeug mit Zusammenfassung, nicht im Wortlaut. **[S]** nur Suchtreffer. **[P]** Projektcode gelesen. **[T]** selbst gemessen oder gerechnet. **[R]** eigene Herleitung. **[F]** eigene Festlegung. **[U]** ungeprüfte Annahme. Links stehen in Abschnitt 10.

## 1. Antworten auf die Fragen

1. **Welche Mengen und Zeiten?** Drei kurze Ketten mit 4 bis 7 Leuten je Block, die erste Ware nach 1 bis 3 Minuten, bezahlt nach rund 5 bis 18 Minuten (Abschnitt 3). Wer sie in Minute 10 bis 15 baut, hat in einer Partie von 30 bis 45 Minuten etwas davon.
2. **Wie bleibt der Führende einholbar?** Die Wirtschaft wächst schon heute gleichmäßig und nicht im Verhältnis zur Größe, weil der Zuzug je Zeit begrenzt ist. Die Ketten ändern das nicht, solange jede Leute bindet und der Markt mit der Menge schlechter zahlt (Abschnitt 4).
3. **Welche Preisformel?** Getrennte Bänder: Der höchste Verkaufspreis liegt immer unter dem niedrigsten Kaufpreis. Damit ist jeder Handelskreis verlustreich, auch mit zwei Spielern, Rundung, mehreren Waren und beliebig langem Warten (Abschnitt 5).
4. **Wann lohnt das Wasser?** Als Transport zur eigenen Burg fast nie: Auf neuen Ländern hätten höchstens 4 von 120 Burgen einen Nutzen. Die Flöße bringen deshalb **Handelsware flussabwärts zu fremden Märkten** (Abschnitt 6). Das ist die wichtigste Abweichung vom Plan.

## 2. Ausgangslage, gemessen

### 2.1 Leistung heute

Ein Arbeiter arbeitet, trägt zum nächsten Lager und geht zurück: Umlauf `Z = Arbeit + 2 · Weg` in Takten (1 Takt = 0,1 s), Leistung `600 · Last / Z` je Arbeiter und Minute [P]. Die Bautafel rechnet mit 64 Takten Weg. In Wirklichkeit sind es mehr [T: 60 Länder, Startwerte 2000 bis 2059, 10 Minuten nach 2 Minuten Anlauf, Bauplatz aus `find_place`]:

| Betrieb      | Leute | Tafel je Gebäude | echt je Arbeiter und Minute, 128 / 256 Felder (Median) | daraus Weg |
| ------------ | ----- | ---------------- | ------------------------------------------------------ | ---------- |
| Holzfäller   | 3     | 27               | 7,8 / 8,0                                              | 92         |
| Steinbruch   | 3     | 16               | 4,5 / 4,5                                              | 100        |
| Eisengrube   | 3     | 15               | 3,9 / 3,9                                              | 121        |
| Fischer      | 2     | 20               | 7,75 / 7,5                                             | 114        |
| Gemüsegarten | 2     | 11               | 4,8 / 4,8                                              | 98         |
| Käserei      | 3     | 21               | 6,3 / 6,3                                              | 92         |

Für die Ketten gelten deshalb als **echte Wege 95 Takte** (nahe der Burg) und **117 Takte** (am Ufer) [R].

### 2.2 Verlauf einer Partie

Spielprogramm "Aufbauer" gegen "mittel", 128 Felder, 60 Startwerte, Mittelwerte [T]:

| Minute | Bewohner | Holz, Stein, Eisen, Nahrung, Münzen bisher eingenommen | Holz im Lager | dasselbe beim Computer  |
| ------ | -------- | ------------------------------------------------------ | ------------- | ----------------------- |
| 5      | 38       | 221, 53, 0, 155, 97                                    | 46            | 206, 44, 0, 130, 79     |
| 10     | 40       | 473, 118, 8, 366, 209                                  | 45            | 490, 113, 32, 373, 216  |
| 15     | 47       | 765, 194, 57, 706, 338                                 | 159           | 791, 187, 92, 663, 326  |
| 20     | 50       | 1024, 266, 97, 954, 445                                | 317           | 875, 258, 138, 907, 404 |

Ab Minute 20 zählen nur noch die Partien, die nicht entschieden sind. Daraus folgt:

- **Leute sind knapp, nicht Holz.** Aus Einkommen und Leistung folgt, dass von 47 Bewohnern in Minute 10 bis 15 rund 25 Waren schaffen [R]. Ab Minute 20 liegt das Holzlager fast voll (Grenze 350).
- **Rund 26 Münzen je Minute** kommen zwischen Minute 10 und 15 aus Abgaben. **Münzen sind dabei nicht knapp:** In Minute 18 liegen beim Aufbauer im Median 272, von Minute 12 bis 18 nie unter 40 [T, 60 Länder]. Knapp ist Eisen (Median 25).
- Gegessen werden 0,6 Nahrung je Bewohner und Minute, bei 50 Bewohnern also 30.

### 2.3 Zwänge aus bestehenden Tests

- `Goods` ist in vielen Tests ein `[i32; 5]`, `larder` ein `[i32; 3]` [P]. Beide dürfen **nicht wachsen**. Neue Waren brauchen ein eigenes Feld, etwa `wares: [i32; 6]` mit eigenen Büchern `wares_received` und `wares_spent`, Brot ein eigenes `bread`. Der Kommentar in `data.rs`, Brot brauche nur eine Zeile in `Dish`, stimmt deshalb nicht.
- `Care` wird in Tests vollständig aufgebaut und darf kein Pflichtfeld dazubekommen [P]. `VARIETY[4] = 24` steht schon bereit.
- Preise bestehender Gebäude und Trupps bleiben. Waffen und Werkzeug können deshalb nur **zusätzlich** wirken, nie Voraussetzung sein. Das deckt sich mit dem Wunsch, dass der Anfang ohne Ketten spielbar bleibt.
- Die Schleifen über `Kind::ALL` in `building.rs`, `castle.rs`, `land.rs` und `land_size.rs` erfassen jedes neue Gebäude. Es muss auf jedem Land der Tests einen Platz finden, auch auf 96 Feldern, wo `flow` leer ist.
- `definition_words` beschreibt nur die ersten 11 Gebäude. Neue Angaben kommen wie beim Volk in einen eigenen Block.

## 3. Die Ketten

### 3.1 Elf Waren

Holz, Stein, Eisen, Nahrung (Fisch, Gemüse, Käse, Brot), Korn, Mehl, Flachs, Tuch, Werkzeug, Waffen, Münzen. Speisen zählen als Nahrung, nicht als eigene Ware. Eine Ware bleibt frei.

### 3.2 Modell: Vorprodukt aus dem gemeinsamen Lager

Der Arbeiter nimmt das Vorprodukt am Lager mit, verarbeitet es im Gebäude und trägt die fertige Ware zurück. Er geht nie leer.

- `Z = Arbeit + 2 · Weg` gilt unverändert, Bautafel und Anzeige rechnen mit derselben Formel.
- Es braucht **kein Ein- und Ausgangslager je Gebäude**. Unterwegs ist nur, was jemand auf dem Rücken hat (`load`, `good`). Wird er abgezogen, trägt er das Vorprodukt zurück, wie heute jede Last.
- Fehlt das Vorprodukt, wartet er am Lager. Das Gebäude meldet "kein Korn" (neuer Stillstand), seine Leute zählen wie bei vollem Lager als frei und kommen bei der Verteilung zuletzt.

| Variante              | Vorteil                                                                                        | Nachteil                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Gemeinsames Lager** | wenig neuer Zustand, nichts bleibt in Gebäuden liegen, jede Ware ist in der Übersicht sichtbar | Entfernung zwischen Mühle und Backhaus spielt keine Rolle, nur die zum Lager |
| Lager je Gebäude      | Nachbarschaft der Betriebe zählt                                                               | neue Träger, Rückgabe bei Abriss, Stau an vier Stellen, schwerer zu erklären |

### 3.3 Startwerte [F]

| Gebäude      | Größe            | Kosten            | Leute | Rezept je Gang                          | Arbeit | Tafel je Minute             |
| ------------ | ---------------- | ----------------- | ----- | --------------------------------------- | ------ | --------------------------- |
| Kornfeld     | 3 x 3            | 20 Holz           | 2     | 3 Korn                                  | 272    | 9 Korn                      |
| Wassermühle  | 3 x 3, am Wasser | 80 Holz, 40 Stein | 3     | 4 Korn zu 4 Mehl                        | 672    | 9 Mehl, mit 2 Leuten 6      |
| Backhaus     | 2 x 2            | 40 Holz, 20 Stein | 2     | 3 Mehl zu 18 Brot                       | 272    | 54 Brot aus 9 Mehl          |
| Flachsfeld   | 3 x 3            | 20 Holz           | 2     | 3 Flachs                                | 272    | 9 Flachs                    |
| Weberei      | 2 x 2            | 40 Holz, 20 Stein | 2     | 4 Flachs zu 2 Tuch                      | 352    | 5 Tuch, ein Feld speist 4,5 |
| Schmiede     | 2 x 2            | 40 Holz, 30 Stein | 2     | 2 Eisen zu 2 Werkzeug **oder** 2 Waffen | 272    | 6                           |
| Markt        | 3 x 3            | 30 Holz, 20 Stein | 0     | Kauf und Verkauf                        | –      | –                           |
| Anlegestelle | 2 x 2, am Wasser | 30 Holz, 10 Stein | 1     | ein Floß                                | –      | höchstens 10 Waren          |

Die Mühle trifft genau die gezeichneten Werte (`CONTROLS.md` 4.3: 80 Holz, 40 Stein, 6 mit 2 und 9 mit 3 Leuten).

**Verhältnis 1 : 1 : 1** bei Korn, **1 : 1** bei Flachs. Einfacher lässt es sich nicht merken. Andere Aufbauspiele nutzen für Brot meist 1 bis 3 Felder je Mühle [S].

### 3.4 Durchsatz von Hand

Echte Wege (95, Mühle 117). Umläufe: Feld 462, Mühle 906, Backhaus 462, Weberei 542, Schmiede 462 Takte.

| Kette            | Rechnung                              | je Minute | Simulation, 60 Minuten nach 5 Minuten Anlauf [T] | erste Ware |
| ---------------- | ------------------------------------- | --------- | ------------------------------------------------ | ---------- |
| Korn             | 600 · 3 · 2 / 462                     | 7,8       | 7,8                                              | 46 s       |
| Mehl             | min(7,8; 600 · 4 · 3 / 906 = 7,9)     | 7,8       | 7,8                                              | 137 s      |
| Brot             | 7,8 · 6                               | 46,8      | 46,8                                             | 183 s      |
| Tuch             | min(7,8 / 2; 600 · 2 · 2 / 542 = 4,4) | 3,9       | 3,9                                              | 100 s      |
| Werkzeug, Waffen | 600 · 2 · 2 / 462                     | 5,2       | 5,2                                              | 46 s       |

Mit dem Tafelweg 64 sind es 9 Korn, 9 Mehl, 54 Brot, 4,5 Tuch und 6 Werkzeug [T].

### 3.5 Zweck und Amortisation

Als gemeinsames Maß dient die Arbeit: 1 Arbeitsminute = 6 Münzen [F]. Daraus folgen die Marktwerte (5.3).

| Kette                                                  | Nutzen                                                                                       | Rechnung                                                                                                                  | bezahlt nach                                         |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Brot** (7 Leute, 140 Holz, 60 Stein)                 | 6,7 Nahrung je Arbeiter statt 4,8 im Garten, dazu vierte Speise (+4 Stimmung)                | dieselben 47 Nahrung brauchten 9,8 Gärtner, also 2,8 Leute gespart = 17 Münzen je Minute gegen 190 Münzen Baukosten       | 7 min statt neuer Gärten, 11 min zusätzlich zu ihnen |
| **Tuch** (4 Leute, 60 Holz, 20 Stein, Markt 30 und 20) | Münzen: 3,9 · 6,4 = 25 je Minute, fast so viel wie alle Abgaben                              | dieselben 4 Leute brächten mit Holz höchstens rund 18; Vorteil rund 7, wo Holz ohnehin übrig ist, bis 25                  | 5 bis 18 min                                         |
| **Werkzeug** (rund 1 Mann, 40 Holz, 30 Stein)          | Holzfäller, Steinbruch und Eisengrube arbeiten mit Werkzeug ein Viertel kürzer: +14 % Ertrag | bei 5 Betrieben und 15 Leuten +13 Münzen je Minute, Verbrauch 1,25 Werkzeuge im Wert von 5 Münzen (1 je Betrieb in 4 min) | 9 min                                                |
| **Waffen**                                             | je Mann 1 Waffe, der Trupp schlägt härter zu                                                 | 12 Waffen = 12 Eisen und rund 2,3 min der Schmiede                                                                        | Kampf, siehe 7                                       |

**Nachgerechnet gegen Käserei und Fischer** [T: Nahrung je Kopf und Minute, ohne / mit Lagerhaus daneben]. Der Vergleich allein mit dem Garten war zu günstig:

| Betriebe             | gebracht  | sättigt wie |
| -------------------- | --------- | ----------- |
| 3 Gärten             | 4,8 / 6,8 | 4,8 / 6,8   |
| 2 Käsereien          | 6,4 / 8,8 | 6,4 / 8,8   |
| 2 Fischer            | 7,9 / 9,2 | 7,9 / 9,2   |
| Brotkette (7 Leute)  | 5,5 / 7,0 | 8,3 / 10,5  |

Deshalb macht Brot seit dem 27.12.2026 länger satt: zwei Brote wie drei andere Speisen (vom Agenten entschieden, Auftrag vom 2026-12-25). Die Mengen 3 Mehl zu 18 Brot bleiben, weil Tafel und Tests sie nennen. Bei Festen zählt Brot wie jede Speise. Die Rechnung "bezahlt nach" oben stammt von vorher und ist damit für Brot zu vorsichtig.

**Einschränkung bei Tuch:** Die Rechnung gilt nur, wenn Münzen etwas kaufen, das fehlt. Heute liegen sie ungenutzt (2.2). Tuch lohnt sich also erst, wenn der Markt die vorhandenen Münzen aufgezehrt hat, oder ab Task_18 für die Forschung (60 bis 420 Münzen je Stufe).

- **Werkzeug** nimmt sich ein Betrieb selbst aus dem Lager, sobald das alte verbraucht ist (`tools_until` je Gebäude). Fehlt es, arbeitet er wie heute. Es gilt nur für die drei Rohstoffbetriebe, damit die Regel in einen Satz passt.
- **Waffen** nimmt jeder neue Mann beim Ausbilden und Auffüllen aus dem Lager, solange welche da sind (`armed` je Soldat). Beim Entlassen ist die Waffe verbraucht.
- **Tuch** bleibt reine Handelsware. Ein zweiter Zweck (Kleidung für die Stimmung) würde die Stimmungsrechnung mit fester Spanne 0 bis 100 sprengen.
- **Schmiede:** ein Gebäude mit zwei Knöpfen, wie in der Forschung geplant ("Schmiedekunst"). Sie hört auf, wenn 20 Werkzeuge oder 24 Waffen liegen. Ohne diese Grenze verschluckte sie alles Eisen, das Ritter brauchen.
- **Ein Brotblock ernährt 78 Leute.** Ein Ort mit 50 braucht ihn nur, wenn er dafür keine weiteren Gärten baut. Der Rat im Spiel muss das berücksichtigen.
- **Ohne Ufer:** Mehl und Tuch lassen sich kaufen. Auf den 240 gemessenen Burgen gab es aber überall mindestens 14 Plätze für eine Mühle, im Median 48 (128 Felder) und 38 (256) [T].

## 4. Der Führende bleibt einholbar

Quellen: Wirtschaft mit Hürden, die der Spieler selbst nimmt, hält das Tempo besser im Zaum als harte Strafen [G, Wayward]. Dauerhaft wachsende Produktion verstärkt Vorsprünge, mehrere unabhängige Siegwege und zurückgewinnbare Werte dämpfen sie [G, Game Developer]. Gegen Lawinen helfen Gegengewichte und Obergrenzen; zu starke Gegengewichte führen zu Patt [G, Adams].

Eigene Herleitung am Bestand:

- **Zuzug ist linear.** Ein neuer Bewohner kommt alle `140 − Stimmung` Takte, egal wie groß der Ort ist: bei Stimmung 62 sind es 7,7 je Minute, bei 84 10,7. Ein doppelt so großer Ort wächst also nicht doppelt so schnell. Verluste halbieren den Zuzug für 2 Minuten, ab Minute 30 viertelt er sich.
- **Verlust ist ersetzbar.** 12 Gefallene sind nach Verlusten bei Stimmung 62 in 156 s ersetzt.
- **Jede Kette bindet Leute**, die sonst Soldaten wären. Es gibt keine Ware ohne laufende Arbeit, also keinen Zinseszins.
- **Der Markt zahlt mit der Menge schlechter** (5.4). Mehr als rund 10 Stück je Ware und Minute senken den Preis.
- **Kein Bonus für den Zurückliegenden.** Er wäre eine Strafe für gutes Spiel und lüde zum Taktieren ein.

Regel für jede spätere Änderung: Ein Vorteil darf nicht in Prozent der ganzen Wirtschaft wachsen. Werkzeug ist mit +14 % auf drei Betriebsarten die einzige Ausnahme und durch die Zahl der Leute begrenzt.

## 5. Marktpreise

### 5.1 Verglichene Formeln

Gehandelt wird in Losen zu 10 Stück. Vollständige Suche über alle Zustände, Werte 1 bis 80 Münzen je Los, bis 24 Schritte allein und 14 Schritte zu zweit, mit und ohne Erholung um eine Stufe je Schritt [T]. Die Suche beweist nur etwas innerhalb dieser Länge:

| Formel                                                           | allein                                                        | zwei Spieler am selben Preis: Gewinn für einen | Urteil                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| Prozentpreis mit Spanne 10 %, Schritt klein (Vorbild 0 A.D. [G]) | kein Gewinn                                                   | in der Suche keiner, mit größerem Schritt 36   | hängt an der Abstimmung von Schritt und Spanne |
| dieselbe, ganzer Auftrag zum Preis davor                         | **Gewinn 200**                                                | –                                              | Fehler vieler einfacher Märkte                 |
| Konstantes Produkt `x · y = k`                                   | kein Gewinn, wenn zugunsten des Markts gerundet, sonst **28** | **264**                                        | braucht große Zahlen und Vorsicht beim Runden  |
| Stufenleiter, 6 % je Stufe, Kauf und Verkauf über dieselbe Stufe | kein Gewinn                                                   | **91**                                         | sauber, aber ohne Spanne                       |
| **Getrennte Bänder**                                             | kein Gewinn                                                   | kein Gewinn                                    | **gewählt**                                    |

Konstantes Produkt und Stufenleiter sind bis auf das Runden wegunabhängig: Kehrt der Markt zum Ausgangspunkt zurück, haben beide Spieler zusammen nichts gewonnen. Das ist die bekannte Eigenschaft von Märkten mit einer festen Potentialfunktion [G, arXiv 2302.00196]. Sie schützt aber nicht davor, dass einer **am anderen** verdient: A kauft, B treibt den Preis, A verkauft. Bei dauerhaftem Preiseinfluss sind nur lineare Preisfunktionen frei von solchen Gewinnfolgen [G, Huberman und Stanzl]; auch das hilft nur ohne Rundung und Klammer.

### 5.2 Formel

Je Ware ein ganzzahliger Stand `p` von −10 bis +10, gemeinsam für beide Spieler, Ruhe bei 0. `m` ist der Wert eines Loses in Münzen.

```text
Kaufpreis(p)    = aufgerundet( m · (120 + 8 · max(p, 0)) / 100 )     danach p = min(p + 1,  10)
Verkaufspreis(p) = abgerundet( m · ( 80 + 4 · min(p, 0)) / 100 )     danach p = max(p − 1, −10)
Floßpreis        = abgerundet( m · 110 / 100 )                       p bleibt
Erholung         : alle 60 s   p := p − Vorzeichen(p) · aufgerundet( |p| / 4 )
```

Kauf 120 bis 200 %, Verkauf 80 bis 40 % des Werts. Größere Aufträge laufen Los für Los, die Anzeige nennt vorher die Summe.

**Beweis.** Für jede Ware sei `μ = 1,15 · m`. Für jeden Stand gilt: Verkauf ≤ 0,8 m < μ, Floß ≤ 1,1 m < μ und Kauf ≥ 1,2 m > μ. Man betrachte `Φ = Münzen + Summe über alle Waren (μ · Lose im Besitz)`. Jeder Kauf ändert Φ um `μ − Kauf < 0`, jeder Verkauf um `Erlös − μ < 0`. Erholung und Handel des anderen ändern Φ nicht. Kehrt ein Spieler zu seinem Warenbestand zurück, hat er also weniger Münzen als vorher. Benutzt wird weder die Reihenfolge noch der Stand `p`, deshalb gilt es für Teilmengen, zwei Spieler, mehrere Waren, Runden und jede Wartezeit. ∎

Geprüft für alle Werte von 1 bis 2.000: größter Verkaufspreis < kleinster Kaufpreis und Floßpreis ≤ kleinster Kaufpreis [T]. Zusätzlich 20.000 zufällige Folgen aus je 60 Schritten zweier Spieler mit zehn Waren, Floß und der gewählten Erholung: bei gleichem Warenbestand nie ein Gewinn [T]. Bei Werten unter 10 kann das Runden Verkauf und Kauf nur weiter auseinanderschieben.

**Erholung über die Zeit** lässt damit **keinen** Spekulationsgewinn zu. Legitim verdient nur, wer herstellt. Wer wartet, bekommt höchstens wieder 80 statt 40 %. Bei den übrigen Formeln könnte man nach einem Ausverkauf des Gegners billig kaufen und nach der Erholung teurer verkaufen, beim Prozentpreis ab 11 Losen Ausverkauf (Kauf 88 %, später Verkauf 90 %).

**Nachteil:** Ein Überangebot macht das Kaufen nicht billiger als 120 %. Der Preis schwankt also je Richtung nur auf einer Seite. Das ist der Preis für einen Beweis in fünf Zeilen.

**Gemeinsamer oder eigener Stand je Spieler?** Gemeinsam: Wer viel verkauft, drückt den Preis auch für den anderen, Angebot und Nachfrage sind echt. Ausnutzen lässt es sich nicht. Befehle im selben Takt wirken nach Spielernummer; der Unterschied ist höchstens eine Stufe.

### 5.3 Werte je Los von 10

Aus der Arbeit mit echten Wegen: `m = 6 Münzen · 10 / Leistung je Arbeitsminute`, gerundet; Tuch mit Aufschlag, damit Verarbeiten lohnt.

| Ware                   | Arbeitswert | m   | Kauf Ruhe, +5, +10 | Verkauf Ruhe, −5, −10 | Floß | 5 Lose am Stück: Erlös, Preis |
| ---------------------- | ----------- | --- | ------------------ | --------------------- | ---- | ----------------------------- |
| Holz                   | 7,7         | 8   | 10, 13, 16         | 6, 4, 3               | 8    | 27, 57                        |
| Nahrung                | 8 bis 12    | 10  | 12, 16, 20         | 8, 6, 4               | 11   | 34, 70                        |
| Stein                  | 13,3        | 13  | 16, 21, 26         | 10, 7, 5              | 14   | 44, 90                        |
| Korn, Flachs           | 15,4        | 15  | 18, 24, 30         | 12, 9, 6              | 16   | 52, 104                       |
| Eisen (angehoben)      | 15,4        | 30  | 36, 48, 60         | 24, 18, 12            | 33   | 106, 206                      |
| Mehl, Werkzeug, Waffen | 38          | 38  | 46, 61, 76         | 30, 22, 15            | 41   | 134, 260                      |
| Tuch                   | 61,5        | 80  | 96, 128, 160       | 64, 48, 32            | 88   | 286, 546                      |

**Eisen steht seit der Umsetzung auf 30 statt 15** (vom Agenten entschieden, Auftrag vom 2026-12-25), wie in 11.2 für einen zu starken Markt vorgesehen: Im Prototyp gewann der Aufbauer mit Markt gegen "schwer" mit 15 noch 96 von 120 Partien, mit 30 nur 82. In der fertigen Umsetzung sind es auch mit 30 wieder 97 (Messung in `docs/demo.md`). Über 38 darf der Wert nicht steigen, sonst bringt die Schmiede nichts mehr. Die Absätze darunter rechnen noch mit 15.

**Veredeln mit gekauftem Vorprodukt** ist erlaubt, braucht aber Arbeiter und bringt je Arbeiter und Minute 3,1 (Schmiede), 6,2 (Weberei), 3,2 (Mühle) und 0,8 Münzen (Backhaus) [R], also nicht mehr als eigenes Tuch.

**Früher Markt:** 40 Eisen kosten am Stück 18 + 20 + 21 + 22 = 81 Münzen, ein Trupp Ritter damit 121. Bis Minute 10 kommen im Mittel 209 Münzen ein. Ein Trupp Ritter ohne Eisengrube ist also möglich, zwei nicht.

### 5.4 Dauerverkauf

Mittelwerte nach Einschwingen [T]:

| Lose je Minute         | 0,5 | 1   | 1,5 | 2   | 3   | 4   |
| ---------------------- | --- | --- | --- | --- | --- | --- |
| Holz, Münzen je Minute | 3   | 6   | 7,5 | 10  | 11  | 13  |
| Tuch, Münzen je Minute | 32  | 64  | 80  | 105 | 123 | 146 |

Bis 1 Los je Minute bleibt der Ruhepreis. Eine **feste** Erholung um 1 Stufe je Zeitraum wäre schlechter: Knapp darüber fiele der Preis bis zum Boden und bliebe dort, sodass 2 Lose je Minute weniger brächten als 1,5 (4,8 statt 6,0 Münzen bei Wert 6 [T]). Von −10 führt die gewählte Erholung über −7, −5, −3, −2, −1 in 6 Minuten auf 0.

## 6. Flöße

### 6.1 Wann Wasser gegen Träger gewinnt

Ein Träger bringt 5 Holz mit 8 Takten je Feld und geht leer zurück: 3,2 Takte je Stück und Feld, auf einem Weg 1,6. Ein Floß mit 20 Waren, 4 Takten je Feld flussabwärts und einem Mann, der zu Fuß heimgeht, braucht (4 + 8) / 20 = 0,6. Dazu kommen Laden und Löschen, angesetzt mit je 200 Takten, also 20 je Stück, und der Weg `a` von der Arbeit zur Anlegestelle:

```text
Gewinn ohne Weg, wenn  d > (20 + 3,2 · a) / 2,6     →  d > 7,7 + 1,2 · a Felder
Gewinn gegen Weg, wenn d > (20 + 1,6 · a) / 1,0     →  d > 20  + 1,6 · a Felder
```

Historisch war Fracht auf dem Wasser deutlich billiger als auf der Straße; genannt wird für das England des 14. Jahrhunderts im Mittel die Hälfte [S, der Aufsatz von Masschaele selbst war nicht zugänglich]. Rheinflöße trieben mit der Strömung und fuhren nur flussabwärts [S].

### 6.2 Warum das hier nicht reicht

- Ein **Lagerhaus** (40 Holz, 20 Stein) neben dem Betrieb macht den Weg überall kurz und erhöht die Lagergrenze. Es schlägt jedes Floß, weil Waren im Lager sofort überall zählen [P].
- Auf neuen Ländern liegen Wald, Stein und Eisen im Median nur 11 bis 17 Felder vom Burgtor [T].
- Im Baubereich gibt es fast nie eine Anlegestelle oberhalb einer zweiten. Mindestens 6 Felder Trageweg spart ein Floß nur hier [T: je Größe 60 Länder, 120 Burgen]:

|            | Holz   | Stein | Eisen | Länder, auf denen beide Seiten etwas davon haben |
| ---------- | ------ | ----- | ----- | ------------------------------------------------ |
| 128 Felder | 1 Burg | 3     | 4     | 0                                                |
| 256 Felder | 1      | 2     | 4     | 0                                                |

- Auch **Außenposten** stromauf helfen nicht fair. Ufer oberhalb haben beide Seiten auf 39 von 60 kleinen und 33 von 60 großen Ländern, Stein oder Eisen in der Nähe beide zugleich nur auf höchstens 3 von 60 [T].

### 6.3 Gewählt: Handelsflöße

Die Anlegestelle schickt Überschuss flussabwärts zu fremden Märkten. Das passt zu den schon gezeichneten Regeln: "Waren lagern an der Anlegestelle und fahren mit dem nächsten Floß", "Fremde Flöße … zahlen dir Münzen", "Flusslotsen: früher Handel" (`SCREENS.md`).

| Punkt   | Regel [F]                                                                                                                                       |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Ware    | im Fenster gewählt, voreingestellt Tuch; eine Ware je Fahrt. Bleiben soll immer ein Rest, voreingestellt die Hälfte der Lagergrenze, bei Tuch 0 |
| Abfahrt | sobald mindestens 10 über dem Rest liegen und das Floß bereit ist, höchstens 20                                                                 |
| Fahrt   | 4 Takte je Feld entlang `flow`, höchstens 32 Felder oder bis zum Ende des Wassers. Dort macht es fest                                           |
| Erlös   | genau 300 Takte nach der Abfahrt, Floßpreis, ohne den Marktstand zu drücken                                                                     |
| Rückweg | Das Floß wird mit verkauft, der Flößer geht zu Fuß. 1200 Takte nach der Abfahrt liegt ein neues bereit. Es fährt also nie eines flussaufwärts   |

**Fair für beide Seiten:** Vom nächsten Anlegeplatz sind es flussabwärts bis zum Ende zwischen 1 und 179 Feldern (Median 75, 128 Felder), der Unterschied beider Burgen beträgt im Median 40 % [T]. Deshalb hängen Erlös und Takt **nicht** von der Strecke ab. Einen Anlegeplatz hat jede der 240 Burgen (mindestens 6, Median 41 und 35).

32 gerade Felder dauern 128 Takte, 32 schräge 181 bis 182. Beides liegt unter 300.

**Wann es lohnt:** Das Floß zahlt 110 statt 80 %. Der Flößer kostet rund 4,6 Münzen je Minute an anderer Arbeit.

| Ware  | Mehrerlös je Stück | lohnt ab                                                         |
| ----- | ------------------ | ---------------------------------------------------------------- |
| Tuch  | 2,4                | 1,9 je Minute, also ab einer halben Weberei                      |
| Eisen | 0,4                | 11,5 je Minute, mehr als ein Floß fasst                          |
| Holz  | 0,2                | nie, außer das Lager ist voll: dann 8 Münzen je Los statt nichts |

Mit einer Weberei (3,9 Tuch) bleiben 4,8 Münzen je Minute übrig, die Anlegestelle ist nach rund 8 Minuten bezahlt, mit zwei Webereien nach 3. Satz für das Spiel: "Lohnt sich für Tuch und für volle Lager."

Mehrere Anlegestellen sind erlaubt. Sie laufen nicht davon, weil jede einen Mann und Ware braucht: Holz über das Floß bringt je Beteiligtem weniger als Tuch.

### 6.4 Land mit 96 Feldern

`flow` ist dort leer. Eine Anlegestelle wird mit Grund abgelehnt oder ihr Floß wartet; die Mühle nimmt dort jedes Wasser. Welche der beiden Fassungen die bestehenden Schleifen über `Kind::ALL` zulassen, zeigt der erste Testlauf [U].

## 7. Wirkung auf die Siegquoten

Vorabmessung mit einer Kopie der Simulation: Dem Spieler wird ab Minute 12 nur die **Wirkung** geschenkt, ohne Leute, Bau und Eisen. Das ist also eine Obergrenze. Startwerte 2000 bis 2119, drei Spielweisen, je Stufe 360 Partien [T]:

| Geschenkte Wirkung                                 | mittel | schwer | mittlere Dauer beim Aufbauer, mittel / schwer |
| -------------------------------------------------- | ------ | ------ | --------------------------------------------- |
| keine (heutiger Stand)                             | 77 %   | 39 %   | 24 / 34 min                                   |
| Waffen, +10 % Schaden                              | 83 %   | 46 %   | 23 / 37                                       |
| Waffen, +15 %                                      | 86 %   | 53 %   | 22 / 31                                       |
| Waffen, +25 %                                      | 90 %   | 61 %   | 22 / 32                                       |
| Werkzeug, Arbeit × 3/4                             | 82 %   | 41 %   | 23 / 33                                       |
| Tuch, +20 Münzen je Minute, ohne Markt             | 77 %   | 39 %   | 24 / 34, alle Ergebnisse wie ohne             |
| **Markt allein**, je Minute 10 Eisen für 15 Münzen | 84 %   | 51 %   | 21 / 27                                       |
| Markt und Tuch                                     | 85 %   | 59 %   | 21 / 27                                       |
| alles, Waffen +10 %                                | 87 %   | 64 %   | 20 / 24                                       |
| alles, Waffen +15 %                                | 92 %   | 73 %   | 20 / 24                                       |

Die Unsicherheit beträgt rund ±5 Punkte (95 %, 360 Partien) [R]. Die Startwerte sind in jeder Zeile gleich, der Computer nutzt nichts davon.

- **Der Markt ist der größte Eingriff**, noch vor den Waffen, weil er ungenutzte Münzen in Eisen und damit in Ritter verwandelt. Gemessen wurde mit 15 Münzen je Los und ohne steigenden Preis. Die Formel verlangt 18 und mehr; bei 1 Los je Minute sind es dauerhaft 18.
- **Waffen: +10 % Schaden** als Startwert, nicht 25. Nach Lanchesters Quadratgesetz entspricht das rund 5 % mehr Männern.
- **Der Computer muss den Markt von Anfang an nutzen**, wenigstens Eisen gegen übrige Münzen. Sonst sinkt "schwer" für geübte Spieler deutlich. Die volle Wirtschaft bleibt Task_15.
- **Umgesetzt:** Er handelt nur auf "schwer" und nur als Antwort auf einen Markt des Spielers; immer zu handeln machte ihn für Spieler ohne Markt zu stark (`docs/demo.md`).
- **Die Partien werden kürzer**, nicht länger. Der Aufbauer gewinnt gegen "mittel" nach 20 statt 24 Minuten. Beides ist nach der Umsetzung neu zu messen.

## 8. Testorakel

Kein Wert stammt aus der zu prüfenden Implementierung.

| Orakel                     | Wert                                                                                                                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leistung eines Betriebs    | in `T` Takten liefert ein Arbeiter `abgerundet((T − t0) / Z)` Lasten, `Z` = Arbeit + Hin- und Rückweg, am ersten Umlauf von außen gemessen; Abweichung höchstens eine Last je Arbeiter |
| Bautafel, Weg 64           | Korn 9, Mehl 9 und 6 mit zwei Leuten, Brot 54, Flachs 9, Tuch 5, Werkzeug 6                                                                                                            |
| Kette je Minute            | kleinster Wert der Stufen; mit Tafelweg 54 Brot, 4,5 Tuch; mit Wegen 95 und 117: 46,8 und 3,9. Auf echten Ländern Wege messen und einsetzen, nicht die Zahl erwarten                   |
| Verhältnis                 | 6 Brot je Mehl, 1 Mehl je Korn, 1 Tuch je 2 Flachs, 1 Werkzeug oder Waffe je Eisen                                                                                                     |
| Erhaltung je Ware und Takt | Anfang + eingegangen − ausgegangen = Bestand; Korn gewonnen = Lager + auf dem Rücken + vermahlen                                                                                       |
| Abzug mitten im Gang       | jedes Vorprodukt ist danach im Lager oder verarbeitet, nie beides, nie keines                                                                                                          |
| Preisgrenzen               | Kauf in [1,2 m; 2 m + 1), Verkauf in (0,4 m − 1; 0,8 m]; die Tabelle in 5.3 Wert für Wert                                                                                              |
| Kein Gewinn                | für alle Waren und alle 21 Stände: Verkauf und Floß ≤ kleinster Kauf; dazu zufällige Folgen zweier Spieler über alle Waren mit Wartezeiten: bei gleichem Bestand nie mehr Münzen       |
| Erholung                   | −10, −7, −5, −3, −2, −1, 0 nach je 60 s, spiegelbildlich ab +10                                                                                                                        |
| Floß                       | verschifft = verkauft + an Bord; Erlös = Lose · Floßpreis, genau 300 Takte nach der Abfahrt; jedes Feld folgt aus `flow` des vorigen; Ladung nie auf dem Rückweg                       |
| Fairness                   | zwei Anlegestellen mit 1 und mit 100 Feldern Fluss bringen in 10 Minuten gleich viel                                                                                                   |
| Werkzeug                   | Umlauf mit Werkzeug = Z − Arbeit / 4; ein Betrieb verbraucht in 20 Minuten 5 Stück                                                                                                     |
| Zuzug                      | ein Bewohner je `140 − Stimmung` Takte, unabhängig von der Größe                                                                                                                       |

**Grenzfälle:** Kauf ohne Platz im Lager oder ohne Münzen ändert nichts; 9 Stück lassen sich nicht verkaufen; Verkauf bei `p = −10` zahlt weiter 40 % und lässt `p` stehen; Abriss der Anlegestelle mit Floß unterwegs: der Erlös kommt trotzdem; Abriss der Mühle mit Korn auf dem Weg; Vorprodukt genau 1 unter dem Bedarf; volles Lager der Endware; Partieende während einer Fahrt; Laden eines Spielstands mitten in Fahrt und Gang.

**Engpass:** Vom stillstehenden Betrieb aus die Kette rückwärts gehen und die erste Ursache nennen: kein Gebäude, keine Leute, kein Weg, Lager voll, sonst "liefert zu wenig" mit Bedarf und Lieferung je Minute. Orakel: Backhaus ohne Mühle nennt die Mühle, mit Mühle ohne Feld das Kornfeld, mit unbesetztem Feld die Leute.

**Bauweisen nach 15 Minuten (Akzeptanzkriterium):** Stärke = Münzen + Marktwert der Vorräte + Baukosten + Truppkosten, alles in Marktwerten `m` ohne Spanne. Rechnerisch bringen Brot 6,7, Tuch 7,8 und Schmiede rund 6 Münzen je Arbeiter und Minute bei rund 150 für den ganzen Ort. Das spricht dafür, dass 20 % erreichbar sind [R], gemessen ist es nicht. Weil Münzen ungenutzt liegen können, zusätzlich die Truppenstärke allein ausweisen.

## 9. Fallstricke

- **Runden immer gegen den Spieler:** Kauf auf, Verkauf und Floß ab. Umgekehrt entsteht schon durch das Runden Gewinn (5.1).
- **Nie einen ganzen Auftrag zum Preis davor abrechnen**, immer Los für Los.
- **Neue Preisänderungen** (Forschung, Markttag, Häuser) müssen Verkauf und Floß ≤ kleinster Kauf einhalten. Der Test über alle Stände muss mit allen Zuschlägen laufen. Spielraum ist wenig: Der Verkauf verträgt höchstens +50 %, der Floßpreis nur +9 %, ein Nachlass beim Kauf nur −8 %.
- **Negative Zahlen:** `/` rundet in Rust zur Null. Die Formeln teilen nur nichtnegative Werte, bei der Erholung `|p|` nehmen.
- **Abriss mit Erstattung** ist kein Handelskreis: Die Hälfte kommt zurück, eine Baustelle ganz. Beides liegt nie über dem Einkauf.
- **Schmiede ohne Obergrenze** nimmt den Rittern das Eisen.
- **Zwei Betriebe am selben Vorprodukt:** Vergabe nach Reihenfolge der Arbeiter, nie nach Zufall oder `HashMap`.
- **Wartende am Lager** dürfen nicht jeden Takt einen Weg suchen, sonst kostet eine leere Kette Rechenzeit.
- **`flow`** Schritt für Schritt verfolgen und den Ort des Floßes speichern oder aus der Abfahrt berechnen, nicht beides.
- **Neue Zustandsfelder:** Waren und ihre Bücher, Brot, Marktstand je Ware, Flöße, `tools_until`, Wahl der Schmiede und der Anlegestelle, `armed`. Alle in die Feldliste.

## 10. Quellen

- Tempogrenzen in Wirtschaften [G]: https://waywardstrategy.com/2021/10/04/the-importance-and-challenge-of-speed-bumps-in-rts-economies/
- Vorsprung und Gleichgewicht [G]: https://www.gamedeveloper.com/design/the-balance-of-power-progression-and-equilibrium-in-real-time-strategy-games
- Positive Rückkopplung begrenzen [G]: https://gamedeveloper.com/design/designer-s-notebook-positive-feedback; Lawinen als Mittel gegen lange Enden [G]: https://gamedeveloper.com/design/second-looks-at-snowballing
- Tauschpreise mit Spanne, Schritt und Erholung [G]: https://docs.wildfiregames.com/javascript/simulation/Barter.js.html
- Ganzzahlen beim konstanten Produkt, Rundung zugunsten des Markts [G]: https://raw.githubusercontent.com/Uniswap/v2-periphery/master/contracts/libraries/UniswapV2Library.sol
- Wegunabhängigkeit und Potentialfunktion [G, erste Hälfte]: https://ar5iv.labs.arxiv.org/html/2302.00196; Rundungsgrenzen, nur Zusammenfassung [G]: https://arxiv.org/abs/2512.06203
- Preiseinfluss ohne Gewinnfolgen, nur Zusammenfassung [G]: https://ideas.repec.org/a/ecm/emetrp/v72y2004i4p1247-1275.html
- Frachtkosten im Mittelalter [S]: https://ideas.repec.org/a/bla/ehsrev/v46y1993i2p266-279.html (Volltext gesperrt); Straße gegen Wasser in Brabant, in Auszügen gelesen [G]: https://repository.uantwerpen.be/docman/irua/c0831b/152247.pdf
- Flößerei [G]: https://www.planet-wissen.de/technik/schifffahrt/geschichte_der_schifffahrt/pwiegeschichtederflossschiffahrt100.html (nennt keine Geschwindigkeiten); Rheinflöße [S]: https://www.kuladig.de/Objektansicht/SWB-300113
- **Messaufbau [T]:** Kopie der Simulation und kleine Skripte im Arbeitsordner der Sitzung (`task10/research`), nicht dauerhaft.

## 11. Abweichungen vom Plan und offene Punkte

### 11.1 Abweichungen vom Taskplan

1. **Flöße** tragen Handelsware zu fremden Märkten statt Rohstoffe zur eigenen Burg (6.2).
2. **Schritt 3, Ein- und Ausgangslager:** ein gemeinsames Lager statt eigener Lager je Gebäude (3.2).
3. **Schritt 5, Preise aus Angebot und Nachfrage:** Der Kauf wird durch ein Überangebot nicht billiger, der Verkauf durch Nachfrage nicht teurer als in Ruhe (5.2).
4. **Waffen und Werkzeug** sind Zugaben, keine Voraussetzung. Ritter kosten weiter Eisen.

### 11.2 Offen

- Der Verkaufspreis liegt in Ruhe bei zwei Dritteln des Kaufpreises. Ob sich das fair anfühlt, zeigt erst das Spielen.
- Ob das Floß auch Nahrung verschiffen darf, ohne dass ein Ort sich versehentlich aushungert: Vorschlag nein.
- Bedienung der Schmiede und der Anlegestelle braucht zwei neue Befehle und eine Tafel.
- Die Leistung der Mühle hängt vom Weg ab. Liegt das Ufer weit weg, bremst sie die Kette; ein Lagerhaus daneben hilft.
- Ob der Markt schon für sich zu stark ist. Falls ja, zuerst den Wert von Eisen anheben, das gefährdet den Beweis nicht.
- Alle Startwerte sind gerechnet, nicht gespielt. Die ganze Kette mit Leuten, Bau und Eisen ist erst nach der Umsetzung messbar.
