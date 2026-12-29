# Task_16: Krieg des Computers, vier Häuser und Fehdebrief – Theorie und Umsetzungsplan

Stand: 29.12.2026, vor dem ersten Code. Alle Festlegungen sind **vom Agenten entschieden (Auftrag vom 2026-12-25)**, nicht vom Nutzer abgenommen. Weicht das Gebaute später ab, gilt ein eigener Abschnitt am Ende.

Kennzeichnung: **[G]** Quelle gelesen, meist als ausgelesener Text. **[S]** nur Suchtreffer. **[P]** Projektcode gelesen. **[T]** gemessen, in Kopien des Projekts mit Wegwerfcode, nativ. **[R]** eigene Herleitung. **[F]** Festlegung. **[U]** ungeprüft. Links stehen in Abschnitt 13.

Einheiten: 1 Takt = 0,1 s, 600 Takte = 1 Minute, 1 Tag = 300 Takte. Trefferpunkte = TP. Raten in **Tausendstel TP je Takt**.

## 1. Antworten auf die Fragen

1. **Wie erkennt der Computer lohnende Angriffspunkte einer Burg?** Er schätzt je Mauerstück den erwarteten Verlust: **Beschuss vor dem Stück mal Zeit bis zur Bresche**. Verglichen werden nur Stücke in der Nähe seines Anmarschwegs. "Unbesetzt" allein ist kein gutes Maß: Der lange Marsch auf die leere Seite war in der einzigen gemessenen Szene nie besser und oft klar schlechter [T].
2. **Wie wirken Schwierigkeitsgrade ohne Rohstoffboni fair und spürbar?** Spürbar macht sie die **geplante Größe von Siedlung und Heer**, die schon heute je Stufe verschieden ist. Reaktionszeit und Fehler ändern die Siegquote kaum [T]. Fair wirken sie, weil alle Stufen dieselben Regeln, Waren und dieselbe Sicht haben und die Startseite das sagt.

**Abweichung vom Plan des Tasks:** Umsetzungsschritt 5 nennt Reaktionszeit und Planungstiefe als Steuerung. Beide bleiben und geben den Stufen ihr Verhalten, die Stärke kommt aus den Planzielen. Eine Einflusskarte über das ganze Land entfällt (Abschnitt 4.4).

## 2. Ausgangslage, gemessen

### 2.1 Computer gegen Computer

Je 100 Partien, 128 Felder, Startwerte 16000 bis 16099, heutiger Code mit einem zweiten Computer [T]:

| Spieler 0 : Spieler 1 | Siege | Median | vor Minute 40 zu Ende |
| --- | --- | --- | --- |
| schwer : leicht | 100 : 0 | 27 min | rund 95 % |
| leicht : schwer | 0 : 100 | 26 min | rund 95 % |
| schwer : mittel | 89 : 11 | 28 min | nicht ausgewertet |
| mittel : leicht | 92 : 8 | 32 min | nicht ausgewertet |
| schwer : schwer | 48 : 52 | 36 min | rund 62 % |
| mittel : mittel | 51 : 49 | 34 min | 77 % |
| leicht : leicht | 43 : 57 | 52 min | 10 % |

- Die Seiten sind fair, und wer zuerst denkt, ist egal.
- **"Schwer schlägt Leicht" ist schon heute erfüllt.** Der Test ist eine Untergrenze, kein Beleg für Fortschritt.
- **Keine Partie dauert über 60 Minuten**, das erzwingt aber der Verfall ab Minute 40. Aussagekräftig ist erst der Anteil, der vorher endet. Er wird zusätzlich berichtet.

### 2.2 Welche Hebel etwas bewirken

Änderungen am schweren Computer, Siege des Spielers [T, je 180 Partien, ±7 Punkte]:

| Änderung | ohne Zusätze | mit Sorge um das Volk und Markt |
| --- | --- | --- |
| heute | 42 % | 62 % |
| marschiert nie unterlegen | 41 % | 58 % |
| zieht früher ab | 41 % | 59 % |
| größere Wellen | 54 % | 72 % |
| wartet bei Unterzahl an der Burg | 37 % | 60 % |
| ruft sein Heer heim, wenn die Burg bedroht ist | 38 % | 60 % |
| **die letzten beiden zusammen** | **33 %** | **52 %** |

Die letzte Zeile ist die beste von acht auf einer einzigen Reihe, also wohl etwas geschönt. Auf "mittel" änderte sie nichts Messbares.

Eine zweite Messreihe auf "schwer" (unverändert 40 %) [T]: Denktakt 5 statt 1 s 49 %, Fehlerrate 50 % 45 %, Verteidigung 10 s später 32 %, 52 statt 60 Bewohner 53 %, 44 Bewohner 69 %.

**Folgerung [R]:** Schwellen drehen bringt wenig. Geschlossen verteidigen bringt viel. Die Bewohnerzahl ist die wirksamste Stellschraube.

## 3. Was der Computer weiß

Im Spiel gibt es **keinen Nebel**. Beide Seiten sehen fertige und entstehende Gebäude, Trupps mit Art, Ort und Mannstärke, Mauern mit Zustand, Gerät und das am Markt gekaufte Eisen [P].

| Variante | Für | Gegen | Urteil |
| --- | --- | --- | --- |
| **A Wissen wie heute, neu bei jedem Denken** | keine neue Regel, kein Zustand, für beide Seiten gleich | überblickt alles zugleich | **gewählt** |
| B zusätzlich veraltetes Lagebild | menschlicher | mehr Zustand, Wirkung auf Siege nicht messbar | verworfen |
| C Sichtweite und Gedächtnis je Trupp | echte Kundschafter | Regeländerung für den Spieler oder ungleiche Sicht | verworfen |

Festgelegt [F]:

- **Reaktionszeit = `think_ticks`:** leicht 5 s, mittel 2,5 s, schwer 1 s, wie heute. Kein zweiter Verzögerungsmechanismus, keine Fehlerrate.
- **Aufklärung ist Auswertung**, kein Entdecken: Stärke, Weg, Mauer und Beschuss.
- **Mauern** liest er über einen neuen Typ `SeenWall { id, part, tile, stage }` in `sight.rs`, also mit Zustand in drei Stufen statt genauer TP. `SeenBuilding` bleibt unverändert: Trefferpunkte feindlicher Gebäude sind tabu.
- Neue Dateien sind im heutigen Quelltexttest nicht erfasst. Ein **zusätzlicher** Test prüft sie mit denselben Verboten.

## 4. Modell

### 4.1 Kampfstärke

Das Quadratgesetz von Lanchester besagt: Bei `dA/dt = -β·B` und `dB/dt = -α·A` bleibt `α·A² - β·B²` gleich [G1]. Für gemischte Truppen lässt sich der Schaden über die TP des Gegners mitteln [G2]. Für diesen Code [R]:

```text
nah:     d[i][j] = 10 · close_damage_i · against_i[j] / cooldown_i
Schütze: d[i][j] = 10 · damage_i · arrow_harm_j · 3 / (2 · cooldown_i)

TP_B = Summe der hp aller Männer von B
D(A) = Σ_i Männer_i · Σ_j TP_Bj · d[i][j] / TP_B
S(A) = D(A) · TP_A
Quote(A, B) = 100 · S(A) / max(S(B), 1)
```

`i` und `j` sind Truppenarten, `d` ist ganzzahlig abgerundet. Der Faktor 3/2 steht für freie Schüsse vor dem Nahkampf. Die Burg zählt wie heute als ein voller Trupp Spießknechte: 12 Mann, 720 TP.

Über 1200 zufällige Feldschlachten sagte diese Schätzung den Sieger zu 91 bis 92 % richtig voraus, das heutige `power()` zu 84 bis 87 % [T].

| Quote | unter 50 | 50–65 | 65–80 | 80–100 | 100–125 | 125–154 | 154–200 | darüber |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Siege | 0 % | 1 % | 8 % | 22 % | 68 % | 87 % | 94 % | 100 % |

**Die Quote ist ein Quadratmaß:** Doppelt so viele gleiche Männer geben 400. Die heutigen Schwellen werden deshalb quadriert. Bei gleichen Truppenarten entscheidet der Computer dann wie bisher, und nur die Truppenart kommt neu dazu:

| Schwelle | heute | Quote |
| --- | --- | --- |
| Rückzug im Feld | 50 % | 25 |
| aussichtslos | 65 % | 42 |
| überlegen | 140 % | 196 |
| Heimkehr des Heers, Warten an der Burg | neu | 100 |

`choose_formations` vergleicht weiter zwei einzelne Trupps mit `power()`.

### 4.2 Bruchzeit

```text
s_Holz  = 1000 · floor(damage · siege / 100) / cooldown            je Mann
s_Stein = 1000 · damage · siege · 32 / (100 · 100 · cooldown)      je Mann
T = 1000 · tp / (min(Männer, 27) · s)                              in Takten
```

An einem Stück finden rund 27 Männer Platz, zurückgerechnet aus den 61 s, die drei Trupps für Stein brauchen (`docs/demo.md`) [R]. Bei gemischten Trupps gilt der Mittelwert von `s`. `tp` folgt aus der sichtbaren Stufe: ganz, zwei Drittel, ein Drittel wie in `search_breaches`. Eine offene Lücke hat `T = 0`.

### 4.3 Preis eines Mauerstücks

```text
F = Σ Schützen, Türme und Burg, die das Feld vor dem Stück erreichen     Tausendstel TP je Takt
    ein Schütze: 1000 · 14 / 17 = 823, auf der Krone 6 m weiter
    Turm rund 1900, Burg rund 1400
V = (F + 440) · T / 1000      erwarteter Verlust in TP; 440 ist der Preis der Zeit
Preis = V + 4 · Umweg         Umweg in Feldern gegenüber dem nächsten Stück
Ziel  = kleinstes (Preis, id)
```

- **Preis der Zeit:** Ein Feld Weg dauert 1024 / 112 = 9,14 Takte und kostet 4, ein Takt also 0,44 [R]. Ohne diesen Anteil wäre jedes unbeschossene Stück gleich teuer, eine leere Steinmauer so gut wie eine Palisade daneben.
- **Kandidaten:** Stücke mit begehbarem, erreichbarem Feld auf der Angreiferseite und **höchstens 12 Feldern Umweg**. Diese Grenze ist die Lehre aus der Messung: Neun Trupps gewannen am besetzten Palisadentor 16 von 16, auf der leeren Rückseite 1 von 16; sieben Trupps gegen Stein 16 von 16 am Tor und 0 von 16 hinten, sobald die Schützen folgten [T, eine Szene, Ursache nicht untersucht].
- **Befehle:** Nahkämpfer `ATTACK_WALL` auf das Ziel. Schützen `ATTACK_SQUAD` auf einen feindlichen Trupp auf der Krone in Reichweite des Ziels, sonst ebenfalls `ATTACK_WALL`. Ist die Bresche offen, wie heute `ATTACK_BUILDING`.
- **Festhalten:** Das laufende Ziel steht im Befehl der Trupps und braucht kein eigenes Feld. Gewechselt wird nur, wenn `100 · neu ≤ 75 · alt` und `neu < alt`; sonst wechselte er zwischen zwei offenen Lücken (Preis 0) hin und her.

### 4.4 Varianten der Bewertung

| Variante | Für | Gegen | Urteil |
| --- | --- | --- | --- |
| Heutiger Wegpreis allein (`breach_ways`) | erprobt, billig | kennt weder Beschuss noch Steinabzug | bleibt für den Weg und auf "leicht" |
| **Direkte Summe je Mauerstück** | genau, kein Zustand, 68 Stücke gegen 20 Trupps 16 µs [T] | hilft nicht beim Anmarsch | **gewählt** |
| Einflusskarte mit Schablonen [G3] | gut für Sammelplätze, rund 40 µs [T] | zweiter Weg im Code, Nutzen nicht gemessen | weggelassen |
| Ausbreitung mit Gedächtnis [S1] | weiche Übergänge | 1 bis 4 ms, gehört in den Spielstand | verworfen |

Der Sammelplatz liegt heute 22 Schritte vor der Burg oder 10 Felder vor der Mauer, also außerhalb jeder Reichweite. Eine Karte dafür löst kein beobachtetes Problem. `breach_ways` bleibt unberührt, weil auch die Trupps des Spielers danach gehen.

### 4.5 Gerät

Gerät ist kein Siegbringer: Ohne Gerät gewinnen Angreifer 64 bis 73 %, mit Ramme 59 bis 71, mit Schleuder 59 bis 71, mit Leitern 26 bis 38 (`docs/demo.md`). Deshalb gibt es nur **eine** Regel:

```text
T_Ramme = 450 (Bau) + 11 · Felder bis zum Ziel + 30 · ceil(tp / 200)
Ramme, wenn 100 · T_Hand > Vorliebe · T_Ramme
```

- Nur gegen Stein, nur mit einem Trupp Pioniere im Feldzug und 90 Holz. Sonst von Hand.
- **Vorliebe** 60 bei Quendelstein auf "mittel" und "schwer". Nur er bildet dafür Pioniere aus: einen Trupp, sobald der Gegner ein fertiges Stück Stein hat. Die übrigen Häuser stellen keine auf, denn drei Trupps von Hand sind schneller.
- Leiter, Schleuder, Schutzdach, Pech und Bienen setzt der Computer nicht ein. Bestehende Abwehr gegen fremdes Gerät bleibt.

### 4.6 Angriff, Abbruch, Auswertung

1. **Sammeln:** wie heute, aber je Denkschritt wird nur **ein** Trupp losgeschickt. Auf 256 Feldern kostete der gemeinsame Abmarsch bis 151 ms in einem Takt (Task_11). Ein Trupp gilt als noch nicht geschickt, wenn `squad.ordered` vor dem Beginn des Sammelns liegt (`until − LONGEST_WAIT`) und er nicht angreift; das braucht kein neues Feld. **Angekommen ist nur, wer geschickt wurde.** Die heutige Prüfung (`order != Move`) hielte wartende Trupps für angekommen und stürmte sofort. "Steht und ist nicht am Sammelplatz" wäre auch falsch: Ein hängender Trupp bekäme den Befehl ewig neu und hielte alle hinter ihm auf. Der Sturm beginnt weiter gemeinsam.
2. **Prüfung am Sammelplatz:** Ist die Quote gegen alle Feinde samt Burg unter 42, wird aus dem Sturm ein **Überfall**: Ziel ist das nächste andere Gebäude statt der Burg. Steht keines mehr, bleibt es bei der Burg (wie heute in `next_target`). Der Angriff fällt also nie ganz aus, und Partien enden weiter.
3. **Abbruch:** wie heute im Umkreis von 12 Feldern um den ersten kämpfenden Trupp, jetzt mit Quote unter 25. Alle Trupps ziehen gemeinsam ab.
4. **Auswertung:** Nur für Stürme auf die Burg, denn ein Überfall richtet auch bei Erfolg selten 1000 Schaden an. Beim nächsten Aufbruch vergleicht er den eigenen Zähler `harm_done` mit dem Stand beim letzten. Unter 1000 (ein Fünftel einer Burg) gilt der Angriff als gescheitert: `lesson` steigt um 1, höchstens 3. Sonst fällt sie auf 0. Für die nächste Ansage verlangt er `42 + 20 · lesson` statt 42; diese Quote rechnet wie heute **ohne** die Burg. "leicht" lernt nicht. Nach Ablauf von `patience` zieht er trotzdem los.

### 4.7 Verteidigung

Sei `q` die Quote der Trupps daheim gegen alle Eindringlinge [F, gemessen in 2.2]:

- `q < 100` und ein Feldzug läuft: Das Heer kehrt mit `RETREAT` heim.
- `q < 100` und der nächste Eindringling steht mehr als 9 Felder vor der Burgmitte: Die Trupps daheim ziehen sich in diesen Umkreis zurück, statt einzeln hinauszulaufen.
- Sonst greifen sie an wie heute.
- **Die Burg zählt in `q` nicht mit.** Gegengeprüft [T, je 120 Partien, 128 Felder, Prototyp aus A2, A3 und Überfall ohne Mauerziel]: Dass ein einzelner Trupp an einer Hütte das ganze Heer heimrufen kann, klingt ausnutzbar, schadet aber gerade dem ständigen Räuber. Zählt die Burg mit, wirkt der Heimruf gar nicht mehr.

| Siege des Spielers | heute | Heimruf wie geplant | Burg zählt mit | kein Heimruf |
| --- | --- | --- | --- | --- |
| Räuber, mittel / schwer | 50 / 28 | **20 / 10** | 41 / 29 | 41 / 29 |
| Räuber ohne Eisen | 18 / 3 | **10 / 1** | 18 / 6 | 17 / 6 |
| zwei frühe Trupps | 9 / 0 | **2 / 0** | 6 / 0 | 7 / 0 |

Das gilt für alle Stufen. Der schwere Computer wird dadurch stärker und der Anfänger verliert öfter (15 auf 8 % im Versuch). Ausgeglichen wird über `residents` (Abschnitt 6).

### 4.8 Planungstiefe je Stufe

| | leicht | mittel | schwer |
| --- | --- | --- | --- |
| Denktakt | 5 s | 2,5 s | 1 s |
| Mauerziel | nächste Bresche wie heute | bestes Stück beim Beginn des Sturms | dazu alle 5 s neu bewertet |
| lernt aus Angriffen | nein | ja | ja |
| Größe von Siedlung und Heer | wie heute | wie heute | wie heute |

## 5. Aufstellung einer Partie

- **Ohne Angabe von Häusern** (`Sim::new`, `Sim::on`, `sim_new`, `sim_new_on`) gibt es weder Hausgewichte noch Fehdebrief noch Friede. So behalten alle heutigen Tests und Messreihen ihre Bedeutung. Der Krieg aus Abschnitt 4 gilt immer, denn seine Tests sollen das gespielte Verhalten bewachen.
- **Das Spiel startet immer mit Häusern** über `Sim::with_houses` und den neuen Export `sim_new_houses(seed, difficulty, size, seats, house, foe) -> i32`: 0, 1 für ein unmögliches Land, 2 für unbekannte oder gleiche Häuser. Folge: Balanceläufe für das echte Spiel brauchen das Haus als Eingabe.
- **Zweiter Computer** `rival: Option<Opponent>` für Spieler 0, nur für Messungen. Kriegs- und Siedlungslogik rechnen schon heute mit `self.player` [P]. Beide denken in fester Reihenfolge nacheinander: Spieler 0, dann 1.
- **Spielstand:** `rival`-Stufe und Häuser stehen in `Setup` zwischen `land` und `map_sum` (Tests ändern das letzte Wort und erwarten "andere Karte"). `rival` und der Brief stehen in `Core` vor `next_id`. In `Opponent` bleibt `player` das erste und `town` das letzte Feld. Das Format bleibt 1, die Regelsumme trennt alte Stände ohnehin.
- **Wiederholung:** `Sim::replay_with` nimmt dieselbe Aufstellung. `replay` und `replay_on` behalten ihre Signatur.

## 6. Vier Häuser

### 6.1 Gewichte

Abweichung vom heutigen Wert der Stufe, Reihenfolge leicht / mittel / schwer. Mehr Gewichte gibt es nicht:

| Gewicht | Garbenau | Sturmhut | Binsenfurt | Quendelstein |
| --- | --- | --- | --- | --- |
| erste Fehde (s) | +60 / +60 / +60 | −60 / −30 / −60 | 0 | +60 / +60 / +60 |
| Pause zwischen Fehden (s) | 0 | 0 | 0 | +45 / +45 / +45 |
| Trupps Ritter unter vieren | 0 | 0 / +1 / +1 | 0 | 0 |
| Trupps Schützen unter vieren | 1 | 1 | 2 | 1 |
| Türme | 0 | 0 | 0 | 0 / +1 / +1 |
| Überfälle statt Sturm bis | 2 Trupps | 2 | 3 | 2 |
| eigener Markt nach der ersten Fehde | verkauft nur / ja / ja | nein | nein | nein |
| Ramme (Vorliebe) | nein | nein | nein | nein / 60 / 60 |
| **Bewohner (Ausgleich)** | 0 | 0 / −8 / −8 | 0 | 0 / −8 / −8 |

- **`residents` ist die einzige Schraube zum Ausgleichen.** Betten gibt es nur in Stufen `14 + 8 · Häuser`, deshalb nur Vielfache von 8 verwenden: Auf kleinem Land wollen 52 und 54 Bewohner beide 54 Betten, und −6 und −12 von 60 enden beide bei 54. Alle anderen Gewichte sind Charakter und werden nur geändert, wenn der Ausgleich sonst misslingt; dann hier festhalten.
- Sturmhuts zusätzlicher Trupp Ritter gilt auch, wenn "schwer" sein Eisen spart. Sonst wäre er dort nach vier Trupps nicht mehr zu erkennen.
- Tabelle `HOUSES[haus][stufe]` in der neuen Datei `houses.rs`.
- Der **Spieler** bekommt keine Boni. Sein Haus ist Name, Wappen und Farbe.

Ein Prototyp mit einer größeren Tabelle lag je Haus zwischen 40 und 58 % [T, je 480 Partien]. Das zeigt, dass der Ausgleich erreichbar ist. Die Tabelle oben ist gekürzt und **so nicht gemessen**.

Aus der Einzelmessung [T, je 120, gegen unveränderten Computer]: zwei Türme mehr 71 %, häufigere Antwort auf das Heer 65 %, ein Trupp Ritter mehr 60 %, 8 Bewohner mehr 60 %, zweiter Trupp Schützen 51 %, Überfälle bis 3 Trupps 55 %, eigener Markt 45 %. Türme sind also das gefährlichste Gewicht.

### 6.2 Woran man sie erkennt und womit man sie schlägt

| Haus | Sichtbar | Gegenmittel |
| --- | --- | --- |
| **Garbenau** | Markt, spätere Fehde, gemischtes Heer | früh Druck machen, Betriebe überfallen, Eisen vor ihm kaufen |
| **Sturmhut** | früheste Fehde, viele Ritter zu Fuß | Spießknechte, Palisade, nach der ersten Abwehr zurückschlagen |
| **Binsenfurt** | halbes Heer Schützen, Überfälle auf Höfe und Fischer | Schildknechte oder Reiter, ein Trupp an den Übergängen |
| **Quendelstein** | mehr Türme, seltene Angriffe, Ramme gegen Stein | eigene Wirtschaft wachsen lassen, Schleuder, Ausfall gegen die Ramme |

**Bewusst weggelassen:** eigene Steinmauer und besetzte Kronen. Der kleinste Ring hat 14 x 14 Felder, also 52 Stücke zu 28 Stein: **1456 Stein**, während der Computer nach 15 Minuten rund 30 bis 100 hat. Steinmauern senkten auch die Siege der Spielprogramme (`docs/demo.md`). Palisaden haben keinen Wehrgang. Kundschafter und Gerüchte folgen in Task_20, Fluten und Flöße für Binsenfurt in Task_21.

### 6.3 Ziele des Ausgleichs

| Gemessen | Ziel |
| --- | --- |
| Haus gegen alle anderen, je Stufe | höchstens 60 % (Akzeptanzkriterium, bezogen auf alle Paarungen zusammen) |
| einzelnes Paar | wird berichtet, ohne Schwelle |
| Spieler gegen jedes Haus, Mittel der drei Spielprogramme | leicht mindestens 95 %, mittel 70 bis 85, schwer 33 bis 50 |
| früher Überfall mit zwei Trupps (`town_raid.rs`, mit Haus) | höchstens 10 % Siege je Stufe |

**Stichprobe:** Zum Einstellen 120 Partien je Paar, Seiten halb und halb, also 360 je Haus (±5 Punkte). Zum Nachweis 400 je Paar, also 1200 je Haus (±3). Bei 100 je Paar risse ein echter Gleichstand die Grenze in jeder zehnten Messung.

**Startwerte:** zum Einstellen 1 200 000 bis 1 200 199. Der Nachweis läuft einmal auf **1 300 000 bis 1 300 199**, die vorher niemand ansieht.

### 6.4 Sprüche

| Anlass | Garbenau | Sturmhut |
| --- | --- | --- |
| Fehdebrief | Wir haben gerechnet. Die Weiden sind uns eine Fehde wert. | Sturmhut sagt dir ab. In drei Tagen sprechen die Schwerter. |
| Aufbruch | Unsere Söldner sind bezahlt und auf dem Weg zu dir. | Die Banner sind erhoben. Stell dich uns im Feld. |
| Rückzug | Dieser Tag kostet mehr, als er bringt. Wir rücken ab. | Wir weichen heute. Unsere Toten vergessen wir nicht. |
| Mauer gebrochen | Deine Mauer ist offen. Was dahinter liegt, ist nicht mehr sicher. | Die Bresche ist offen. Ritter, zu mir! |
| Sieg | Deine Burg ist gefallen. Dein Volk steht nun unter unserem Schutz. | Du hast dich ehrenhaft gewehrt. Die Burg ist unser. |
| Niederlage | Die Kassen sind leer, die Tore offen. Garbenau streckt die Waffen. | Der Widder ist gefallen. Sturmhut beugt das Knie. |

| Anlass | Binsenfurt | Quendelstein |
| --- | --- | --- |
| Fehdebrief | Wer am Fluss lebt, lebt mit uns oder gegen uns. Wir sagen dir ab. | Unsere Kundschafter kennen deine Mauern. Wir sagen dir Fehde an. |
| Aufbruch | Unsere Schützen stehen an der Furt. Hüte deine Ufer. | Wir haben gewartet, bis wir genug waren. Jetzt kommen wir. |
| Rückzug | Wir gehen über den Fluss zurück. Er trägt uns wieder her. | Zurück hinter die Mauern. Dort hat uns noch keiner bezwungen. |
| Mauer gebrochen | Deine Mauer gab nach wie ein Damm im Frühjahr. | Der Mörtel war zu jung. Deine Mauer liegt am Boden. |
| Sieg | Furt, Brücke und Burg sind in unserer Hand. Die Fehde ist aus. | Jede Burg hat eine schwache Stelle. Deine haben wir gefunden. |
| Niederlage | Der Fluss gehört nun dir. Binsenfurt legt die Bogen nieder. | Auch dieser Stein ist gebrochen. Quendelstein übergibt die Schlüssel. |

Der erste steht im Brief, Sieg und Niederlage in der Auswertung, die übrigen als Meldung mit Wappen: höchstens eine je Minute, jeder Anlass höchstens alle 5 Minuten. Ein Spruch ersetzt nie die sachliche Meldung. Er entsteht in der Oberfläche aus Ereignissen, die Simulation kennt ihn nicht.

## 7. Fehdebrief

### 7.1 Grundlage

Die Goldene Bulle (Kapitel XVII) verbietet Fehde ohne förmliche Absage. Die Frist von mindestens drei vollen Tagen geht auf den Reichslandfrieden von 1186 zurück [G4]. Der Entwurf mit "noch 3 Tage" ist also glaubwürdig.

### 7.2 Regeln

`F` ist die erste Fehde des Computers samt Hausgewicht, in Takten.

1. **Ein Brief je Partie**, nur in Partien mit Häusern. Er kommt im ersten Takt ab `F − 300`, die Frist endet immer bei `F + 600`: 900 Takte, drei Tage. `F + 600` ist der heute früheste Aufbruch, der Computer kommt also nicht später als bisher.
2. **Bis zum Ende herrscht Friede, für beide Seiten.** Abgelehnt mit dem neuen Grund `Truce` ("Bis zum Ende der Frist herrscht Friede.") werden:
   - Angriff auf Trupp, Gebäude, Mauer und Gerät des anderen, Werfen, Einsatz von Gerät,
   - Marschziele, die höchstens 16 Felder von der Mitte der fremden Burg liegen. Sonst stünde ein Heer beim Fristende schon am Tor. Geprüft wird das **aufgelöste** Ziel, denn `free_target` kann den Klick um mehrere Felder verschieben. Es gilt für jeden Befehl, der Trupps dorthin schickt, auch Gerät aufstellen, besetzen und mitbringen.

   Trupps, Burg und Türme greifen auch von selbst niemanden an. Bauen, Ausbilden, Handeln und jeder andere Marsch bleiben frei.
3. **Vor dem Brief gibt es keinen Frieden.** Ist beim Eintreffen auf einer Seite schon jemand gefallen, Schaden angerichtet (`harm_done`, zählt auch Mauern) ein Angriff im Gang oder steht ein fremder Trupp in den 16 Feldern um die Burg oder marschiert dorthin, kommt der Brief ohne Frist: "Du hast ohne Absage zu den Waffen gegriffen. {Haus} gewährt dir keine Frist." Er hat dann keine Antwortknöpfe. Früh angreifen bleibt also möglich.
4. **Ohne Antwort beginnt die Fehde genau zum Fristende.** Ab diesem Takt sind Angriffe beider Seiten erlaubt.
5. **Spätere Angriffe** kündigt wie heute `Feud` 60 s vorher an. Das ist keine Frist, es gibt weder Friede noch Antwort. Fällt die erste Ankündigung in die Frist, zeigt die Oberfläche nur den Brief.
6. Schicken zwei Computer einander Briefe (nur in Messungen), zählt der erste. Computer antworten nicht.

Alternative war, nur den Computer zu binden. Verworfen: Der abgenommene Entwurf lässt den Klick auf den Gegner mit "herrscht Friede" antworten. Im Prototyp mit Friede für alle Partien liefen 30 von 31 Testdateien; `save` scheiterte vermutlich an nicht gespeicherten Feldern des Prototyps [T]. Weil Partien ohne Häuser hier gar keinen Frieden kennen, ist das Risiko noch kleiner.

### 7.3 Antworten

Ein neuer Befehl `ANSWER_FEUD` mit einem Wert, einmalig, nur während der Frist, nicht umkehrbar:

| Knopf | Wert | Wirkung |
| --- | --- | --- |
| **Fehde annehmen** | 0 | Der Brief schließt, "Weiden abtreten" entfällt. Die Frist bleibt, die Lasche zählt sie weiter. |
| **Weiden abtreten** | 1 | Die Frist endet 600 Takte (zwei Tage) später. Dafür bringt die eigene Burg für den Rest der Partie **keine Nahrung** mehr (sonst 4 je Minute). |
| Kreuz, Esc, L: "Später antworten" | kein Befehl | Der Brief wird zur Lasche. Antworten geht bis zum Ende. |

- Der Gegner bekommt nichts gutgeschrieben, damit "keine Rohstoffboni" ohne Ausnahme gilt.
- Beim Abtreten verschiebt sich auch ein schon angekündigter erster Aufbruch auf das neue Ende: Aufbruch frühestens bei `max(feud, Ende)`.
- **Warum 60 s:** Mit 120 s und demselben Preis stiegen die Siege des Spielers auf "schwer" von 38 auf 52 % [T, je 240]. Das wäre immer richtig und keine Entscheidung. 60 s sind nicht gemessen.
- **Bedingung:** Abtreten hebt die Siegquote auf "mittel" und "schwer" um höchstens 5 Punkte. Sonst kostet es zusätzlich 40 Münzen und wird ohne sie abgelehnt.

Hinweis am Knopf: "Der Friede hält zwei Tage länger. Deine Burg bringt dann keine Nahrung mehr."

### 7.4 Oberfläche

- Text: "Ein Bote überbringt einen gesiegelten Brief. {Haus} fordert die Weiden am Fluss und sagt dir Fehde an. In drei Tagen endet der Friede." Dazu der Spruch. "Am Fluss" statt "am Westufer", weil Karten zufällig sind.
- Lasche: "Fehdebrief: noch 3 Tage", am letzten Tag in Sekunden. Nach der Antwort "Friede noch 1:10". Bei späteren Angriffen "Sturmhut rückt an: noch 0:45".
- Der Brief öffnet beim Eintreffen nicht von selbst über einer offenen Auflage; dann erscheint nur die Lasche.
- Fokus laut `CONTROLS.md` 2.1: Überschrift, Kreuz, "Fehde annehmen", "Weiden abtreten". L öffnet weiterhin auch bei `feudTick`; der heutige Text mit Rat und "Zur Burg" bleibt für diese Ankündigungen.
- Vorlage ist `DeskLetter`.

## 8. Hauswahl

- Zwei Felder auf der Startseite im Muster der Schwierigkeit: **"Dein Haus"** (vier Wappen, Vorgabe Binsenfurt) und **"Gegner"** (die drei anderen und "Zugelost", Vorgabe **Sturmhut**). Jedes Haus gibt es nur einmal. Wählst du das Haus des Gegners, springt dieser auf "Zugelost".
- Die Wahl wird im Browser gemerkt. `?house=` und `?foe=` legen sie für Tests fest und erscheinen in den Optionen nur, wenn sie angegeben sind.
- Eine Zeile unter der Wahl: "Reiche Händler. Rüsten spät, aber gut." / "Angriffslustige Ritter. Kommen früh und oft." / "Herren des Flusses. Viele Schützen, überfallen deine Höfe." / "Festungsbauer. Warten, beobachten, schlagen selten und hart zu."
- "Zugelost" lost die Oberfläche vor dem Start. Auf dem Knopf steht dann "Gegen ein zugelostes Haus, …"; Wappen und Farbe an der Burg verraten es.
- Unter der Schwierigkeit: "Der Computer hat dieselben Waren und sieht dasselbe wie du."
- Texte bekommen `{house}`. Ohne Angabe bleiben Binsenfurt und Sturmhut, weil bestehende Tests diese Namen wörtlich prüfen.
- Die Wappen von Garbenau und Quendelstein liegen im eigenen Design-System und werden ins Spiel übernommen, die Farben stehen in `tokens.css`. Quendelsteins helles `#e3ded2` auf Karte und Fahnen auf Lesbarkeit prüfen.
- Vor dem Code entsteht eine Tafel für die Startseite; der Agent gibt sie frei (`Roadmap/AGENTS.md`, Ausnahme seit 2026-12-25).

## 9. Testorakel

Alle Zahlen von Hand gerechnet, Teilungen abgerundet.

| Nr. | Eingabe | Erwartung |
| --- | --- | --- |
| O1 | gleiche Heere / doppelt so viele gleiche Männer | Quote 100 / 400 |
| O2 | `d` Spieß→Spieß, Spieß→Ritter zu Fuß, Ritter zu Fuß→Spieß, Bogen→Spieß | 750, 1875, 1416, 1235 |
| O3 | 12 Spieß gegen 8 Ritter zu Fuß | 22500 · 720 gegen 11328 · 1040: **137**, Spieß gewinnt. `power()` sagte 69 % |
| O4 | 2 Trupps Spieß gegen 6 Trupps Ritter zu Fuß | 45000 · 1440 gegen 67968 · 6240: **15**, Rückzug |
| O5 | 3 Trupps Spieß gegen 12 Trupps Ritter zu Fuß | 67500 · 2160 gegen 135936 · 12480: **8**, aussichtslos |
| O6 | 27 Spießknechte: Palisade ganz / zwei Drittel | T = 600000 / 11232 = **53** Takte / **35** |
| O7 | 27 Spießknechte: Stein ganz, Steintor, Stein ein Drittel | T = **617**, **411**, **205** Takte |
| O8 | ein voller Trupp Bogen (F = 8230) vor Palisade, Stein, Steintor | V = 8670 · T / 1000 = **459**, **5349**, **3563** TP |
| O8b | ohne Beschuss: Stein am Weg, Palisade mit 12 Feldern Umweg | 271 gegen 23 + 48 = **71**: die Palisade |
| O9 | zwei gleiche Stücke gleich weit, eines beschossen | das andere |
| O10 | Steinmauer und Steintor, gleich weit, gleicher Beschuss | das Tor |
| O11 | unbeschossenes Stück 13 Felder Umweg / 12 Felder | scheidet aus / Kandidat |
| O12 | offene Lücke ohne Beschuss | gewinnt gegen jedes beschossene Stück gleich weit |
| O13 | laufendes Ziel Preis 400, neues 301 / 300 | bleibt / wechselt |
| O14 | Ramme, Stein, 7 Felder: 450 + 77 + 360 = 887 Takte. 27 Mann von Hand 617 | Vorliebe 100: Hand. Vorliebe 60: 61700 > 53220, Ramme |
| O15 | dasselbe am Steintor: 767 Takte, von Hand 411 | Vorliebe 60: 41100 < 46020, Hand |
| O16 | drei gescheiterte Angriffe, dann einer mit 1000 Schaden | verlangte Quote 62, 82, 102, dann 42 |
| O17 | gespiegelte Lage | gespiegeltes Ziel, außer bei Gleichstand (kleinere Nummer) |

Friede, "mittel" mit `F` = 3600 (Haus ohne Abweichung):

| Fall | Erwartung |
| --- | --- |
| Brief | Takt 3300, Ende 4200 |
| Angriffsbefehl beider Seiten in Takt 4199 / 4200 | `Truce` / `Ok` |
| Marsch auf 16 / 17 Felder an die fremde Burg | `Truce` / `Ok` |
| zwei Trupps stehen sich in der Frist gegenüber, einer im Bereich von Turm und Burg | niemand verliert TP |
| keine Antwort | kein Aufbruch vor 4200 |
| Abtreten | Ende 4800, danach in 600 Takten 4 Holz und 0 Nahrung aus der Burg, zweite Antwort abgelehnt |
| Annehmen | Ende bleibt 4200, Abtreten danach abgelehnt |
| Angriff vor Takt 3300 | Brief ohne Frist, Angriff läuft weiter |
| Trupp steht in Takt 3300 schon 10 Felder vor der fremden Burg | Brief ohne Frist |
| Aufbruch für 4000 angekündigt, dann abgetreten | kein Aufbruch vor 4800 |
| `tick` springt auf 3600 | Brief sofort, Ende trotzdem 4200 |
| Laden mitten in der Frist | gleiche Prüfsummen danach |
| Partie ohne Häuser | nie ein Brief, nie `Truce` |

Eigenschaften: gleiche Aufstellung und gleicher Startwert ergeben gleiche Summen. Speichern mitten im Feldzug ändert nichts. Die Schätzung sagt mindestens 88 % von 1200 Zufallsschlachten richtig voraus (gemessen 91 bis 92).

**Erkennbarkeit** ("mittel", 40 Startwerte, Mittel je Haus): Sturmhut hat den höchsten Anteil Ritter, Binsenfurt den höchsten Anteil Schützen, Quendelstein die meisten Türme, nur Garbenau einen Markt ohne Anlass.

## 10. Fallstricke und Grenzen

- **Zahlenbereich:** `S` in `i64`. Schon O5 erreicht 1,7 · 10⁹. Heere ohne Männer vor dem Teilen abfangen. Quadrate von Abständen (1024 Einheiten je Feld) ebenfalls in `i64`.
- **Reihenfolge:** Gleichstand immer nach Nummer. Kein Zufall im Computer.
- **`patience` bleibt** und schlägt jede Vorsicht, sonst enden Partien erst durch den Verfall.
- **`foe.is_some()`** in `withdraw` gilt auch für Mauern und Gerät.
- **Hängende Trupps** sind das größte Zufallsrisiko: Jede Änderung würfelt die Partien in `balance.rs` und `stuck.rs` neu. Nach jedem Abschnitt laufen lassen. Ein Fund ist ein Fehler der Wegfindung oder der neuen Regel und wird dort behoben, nicht am Test.
- **Neue Gründe, Ereignisse und Befehle** nur am Ende der Aufzählungen, in `protocol.ts` ebenso.
- **Neue Dateien** in `rules.rs` eintragen (`numbers.rs` wacht darüber).
- **Gültigkeit:** Die Quote gilt für ebene Feldschlachten. Höhe, Formation, Engstellen und Mauern stecken nicht darin. `F` nimmt an, dass Schützen stehen bleiben, die 27 Mann je Stück sind zurückgerechnet.
- **Rechenzeit:** Die Bewertung läuft nur beim Beginn eines Sturms und auf "schwer" alle 5 s. Grenze bleibt 2 ms im Mittel je Schritt im Browser (`town-determinism.spec.ts`). Zeiten in Chrome sind nicht gemessen.

## 11. Bestehende Tests

**Kein Test muss nach heutigem Wissen geändert werden, einer verlangt aber eine Anpassung der Implementierung.** Ein Prototyp (Quote, Verteidigung, gestaffelter Abmarsch, Überfall, `lesson`; ohne Mauerziel, Häuser und Brief) bestand `opponent`, `tactics`, `match_flow`, `walls_opponent`, `war_opponent`, `siege_opponent`, `save`, `balance`, `stuck`, `siege_stuck`, `land_balance`, `folk_balance`, `long_feud`, `steward`, `trade_*` und alle `town_*` [T].

**Einzige Ausnahme:** `town.rs`, `it_does_not_turn_the_priority_on_and_off`. Er erlaubt 2 hastige Wechsel in 24 Partien, heute sind es 1, mit neuem Kriegsverhalten 4. Der Grund ist Zufall, keine Kriegsregel: Auf acht Startbereichen gab es heute 0 bis 2, mit dem Prototyp 0 bis 4. Abhilfe in `town.rs`, `prefer_food`: `CLEARLY` von 4 auf 6. Damit sind es 1, und alle genannten Tests bleiben grün. Auf anderen Startwerten kommen auch damit bis 3 vor; besser ist eine Mindestdauer von 10 s, sie braucht aber ein Feld im Spielstand.

Wo es sonst eng wird und wie der Plan ausweicht:

| Test | Verlangt | Lösung |
| --- | --- | --- |
| `match_flow.rs` | Ankündigung genau 60 s, `words[9] == tick + 600` | `FEUD_NOTICE` bleibt, der Brief hat eigenes Ereignis und eigenen Export |
| `match_flow.rs` | im ersten Takt mit `Order::Attack` ziehen genau `first_wave` Trupps | gestaffelt wird nur der Marsch zum Sammelplatz |
| `tactics.rs`, `a_new_feud_does_not_call_an_attack_off` | Stürme laufen bei neuer Ankündigung weiter | Friede nur für den einen Brief und nur mit Häusern |
| `tactics.rs`, `the_easy_computer_does_not_hide_for_long` | "leicht" sagt mindestens alle 6 Minuten Fehde an | "leicht" lernt nicht; aussichtslose Stürme werden Überfälle statt auszufallen |
| `opponent.rs` | unterlegene Schar kehrt um; Mittel wartet nach der ersten Niederlage | O4 und O5 |
| `walls_opponent.rs` | "mittel" baut nur Palisade; "schwer" bricht einen geschlossenen Ring und siegt vor Minute 40 | keine Steinmauer; Überfall nur, solange die Lage aussichtslos ist |
| `town.rs`, `SeenBuilding` und Quelltextprüfung | genau vier Felder, ein `.execute(`, eigene Bücher | `SeenWall` als eigener Typ, reine Bewertung in neuer Datei, Befehle weiter über `order` |
| `save.rs`, `town.rs` | feste Stellen im Spielstand | Reihenfolge der Felder aus Abschnitt 5 |
| `trade_answer.rs`, `trade_opponent.rs` | Handel nur auf "schwer" und als Antwort | Markt nur über das Hausgewicht von Garbenau |
| `i18n-difficulty.test.ts` | liest die ersten drei `first_feud:` nach `const OPPONENTS` | Haustabelle in eigener Datei |
| `ui-match.test.ts`, `ui-land-options.test.ts`, `steward.spec.ts` | Taste L bei `feudTick`; Sturmhut als Gegner | beides bleibt Vorgabe |
| `land_balance.rs`, `folk_balance.rs`, `balance.rs` | Siegbereiche ohne Haus | die Verteidigung änderte auf "mittel" nichts Messbares; zuerst laufen lassen |

Widerspricht trotzdem ein Test einer Regel, wird **die Regel** eingeschränkt, zuerst auf Partien mit Häusern. Nur wenn auch das nicht geht: anhalten und den Nutzer fragen.

## 12. Umsetzungsplan

Jeder Abschnitt beginnt mit den fehlschlagenden Tests und endet mit `balance`, `stuck`, `land_balance`, `folk_balance`, `tactics`, `match_flow`, `opponent`, `walls_opponent` und `town_raid`. Langsame Läufe in unabhängigen Teilen, höchstens 8 Kerne.

| Nr. | Inhalt | Dateien | Neue Tests |
| --- | --- | --- | --- |
| **A1** | Aufstellung mit Häusern, zweiter Computer, Spielstand, Wiederholung, Export. Noch ohne Gewichte | `houses.rs` (neu), `sim.rs`, `save.rs`, `orders.rs`, `ffi.rs`, `rules.rs`, `src/sim/protocol.ts`, `engine.ts`, `host.ts`, `client.ts` | `tests/sim/duel.rs`: schwer gegen leicht mindestens 85 von 100, Laden, Wiederholen, gefälschter `rival` wird abgelehnt (`is_consistent` prüft ihn wie `opponent`, ab A6 auch den Brief); `tests/unit/sim-houses.test.ts` |
| **A2** | Quote statt Verhältnis, quadrierte Schwellen | `assault.rs` (neu, reine Funktionen), `opponent.rs` | `tests/sim/assault.rs`: O1 bis O5, 1200 Schlachten |
| **A3** | geschlossene Verteidigung, Heimkehr, gestaffelter Abmarsch, ruhigerer Vorrang der Nahrung (Abschnitt 11) | `opponent.rs`, `town.rs` | `tests/sim/defence.rs`: wartet bei Unterzahl, ruft das Heer heim, höchstens ein Marschbefehl je Denkschritt, kein Sturm vor dem Abmarsch aller, ein hängender Trupp hält die anderen nicht auf |
| **A4** | Mauerziel, Überfall statt aussichtslosem Sturm, Auswertung, Ramme | `sight.rs`, `assault.rs`, `opponent.rs` | O6 bis O17; schwache Stelle statt der stärksten; Abbruch; Quelltextprüfung der neuen Dateien |
| **A5** | Hausgewichte und Ausgleich | `houses.rs`, `opponent.rs`, `town.rs`, `steward.rs` | `tests/sim/houses.rs`: Erkennbarkeit; `tests/sim/house_balance.rs`: kleiner Dauertest (kein Haus über 75 % bei 60 Partien) und `#[ignore]`-Bericht für alle Paare, Spielprogramme und Dauer |
| **A6** | Brief, Friede, Antworten | `truce.rs` (neu), `sim.rs`, `combat.rs`, `siege.rs`, `movement.rs`, `economy.rs`, `data.rs`, `opponent.rs`, `ffi.rs` | `tests/sim/truce.rs`: Tabelle in Abschnitt 9; Bericht zum Abtreten |
| **A7** | Tafel Startseite, Hauswahl, Wappen, Farben, Namen, Brief, Lasche, Sprüche | `src/ui/screens.ts`, `page-options.ts`, `match.ts`, `news.ts`, `parts/news.ts`, `parts/common.ts`, `hud.ts`, `minimap.ts`, `land-paint.ts`, `chronicle.ts`, `src/world/houses.ts`, `flags.ts`, `sprite-atlas.ts`, `de.json` | `ui-houses.test.ts`, `ui-letter.test.ts`, `ui-sayings.test.ts`, `tests/e2e/letter.spec.ts` |
| **A8** | Nachweis auf frischen Startwerten, Rechenzeit in Chrome, Bildvergleich mit `DeskLetter`, Doku | `docs/demo.md`, `architecture.md`, `testing.md`, `design.md`, `CONTROLS.md` | ganze Suite, `houses-determinism.spec.ts` |

- **Reihenfolge:** A1 zuerst. A2, A3 und A4 nacheinander, alle ändern `opponent.rs`. A5 nach A4. A6 darf nach A1 neben A2 bis A5 entstehen, muss aber vor dem Nachweis fertig sein. A7 braucht A1 für die Wahl und A6 für den Brief. **Der Ausgleich aus A5 wird nach A6 wiederholt**, weil der Friede Partien verschiebt.
- **Kürzen, was nichts bringt:** Bringt ein Teil von A2 oder A4 keinen Gewinn und schadet er in zwei Messreihen, entfällt er. Zuerst die Neubewertung alle 5 s, dann `lesson`, dann die Ramme. Pflicht bleiben die Wahl der schwachen Stelle und der Abbruch.
- **Spielseite:** Zwei Messungen sind Bedingung: Abtreten höchstens +5 Punkte (7.3), Ziele aus 6.3.

## 13. Quellen

- [G1] Gesetze von Lanchester: <https://en.wikipedia.org/wiki/Lanchester%27s_laws>
- [G2] Uriarte, Ontañón, Kampfmodelle für Strategiespiele, 2016: <https://arxiv.org/pdf/1605.05305>. Sieger dort zu 94,1 % richtig.
- [G3] Mark, Modular Tactical Influence Maps, Game AI Pro 2, Kapitel 30: <https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter30_Modular_Tactical_Influence_Maps.pdf>
- [G4] Zeumer, Die Goldene Bulle, S. 98: <https://de.wikisource.org/wiki/Seite:Zeumer_Die_Goldene_Bulle.pdf/98>
- [G5] Fehdebrief, Frist von drei Tagen: <https://en.wikipedia.org/wiki/Feud_letter>
- [G6] Persönlichkeit über Tabellen, schwache Stufen durch Weglassen von Verhalten (Startlink des Tasks): <https://gamedeveloper.com/design/atriox-s-commander-ai-in-halo-wars-2>
- [G7] West, Intelligent Mistakes: <https://www.gamedeveloper.com/programming/intelligent-mistakes-how-to-incorporate-stupidity-into-your-ai-code>. Fehler sollen plausibel sein; Rauschen wirkt unmenschlich. Hier nicht genutzt, weil ohne messbare Wirkung.
- [G8] Johnson, gefühlte Fairness und Offenheit: <https://www.gamedeveloper.com/game-platforms/analysis-game-ai-our-cheatin-hearts>
- [G9] Persönlichkeit über Parameter mit Vorgaben: <https://gamedeveloper.com/design/personality-parameters-flexibly-and-extensibly-providing-a-variety-of-ai-opponents-behaviors>
- [G10] Angriffsplan eines freien Computergegners (sammeln mit Zeitgrenze, Hindernis als Ziel): <https://docs.wildfiregames.com/javascript/petra/attackPlan.js.html>
- [G11] Tore als schwächste Stelle: <https://en.wikibooks.org/wiki/Castles_of_England/Methods_of_Attack>
- [G12] Verluste im ersten Sturm beendeten Belagerungen: <https://historynet.com/how-to-capture-a-castle-with-siegecraft/>
- [S1] Ausbreitung von Einfluss mit Abklingen: <https://www.gamedev.net/articles/programming/artificial-intelligence/the-core-mechanics-of-influence-mapping-r2799>

## 14. Offen

- Die gekürzte Haustabelle, das Abtreten mit 60 s und das Verbot naher Marschziele sind nicht gemessen, ebenso der Preis der Zeit in 4.3 und die Beschränkung von `lesson` auf Stürme.
- **"mittel" wird deutlich härter gegen Räuber** (42 auf 17 % Siege, Abschnitt 4.7). In 6.3 mitmessen; fallen die Spielprogramme unter ihr Ziel, zuerst `residents` senken, dann den Heimruf auf "schwer" beschränken.
- Ein Heer kann in der Frist knapp außerhalb der 16 Felder warten oder am Rand hindurchziehen. Hingenommen, weil der Verteidiger es sieht.
- Eine Fachquelle zur Wahl der Bresche in Strategiespielen fand sich nicht. Abschnitt 4.3 ist eigene Herleitung, und die Umwegsgrenze beruht auf einer einzigen Szene.
- Der stärkere schwere Computer kann Anfänger zusätzlich entmutigen (heute 17 % Siege). Beim Ausgleich eigens berichten.
- Mauern nützen dem Spieler auf "mittel" bisher nicht. Ob sich das ändert, zeigt `walls_balance.rs` nach A4.
- Ritter zu Pferd bleiben schwach. Andere Werte brauchen die Freigabe des Nutzers, weil zwei Tests sie festlegen.

## 15. Abweichungen beim Bauen

Vom Agenten entschieden (Auftrag vom 2026-12-25).

**A1 (29.12.2026):**

- `Sim::with_houses(land, seed, difficulty, houses)` stellt nur die gespielte Partie auf, Mensch gegen Computer. Alles andere, auch der zweite Computer, läuft über `Sim::with_lineup(land, seed, lineup)`. `Sim::replay_with` nimmt dieselbe `Lineup`.
- Ein Paar gleicher Häuser lässt sich nicht bilden (`Houses::new` gibt `None`), auch nicht aus einem gefälschten Spielstand.
- Beim Laden muss `rival` für Spieler 0 spielen, und die Aufstellung muss ihn nennen. Das ist strenger als beim Computer von Spieler 1, denn sonst wiche eine Wiederholung ab.
- **Prüfsummen:** Der Verlauf ohne Häuser ist unverändert. Die Summe `core` hat aber einen anderen Wert als vor A1, weil dort ein Wort für den fehlenden zweiten Computer dazukam. Verglichen wurden 112 Partien (96, 128 und 256 Felder, alle Stufen und zwei Menschen, bis Minute 30) alle 100 Takte ohne dieses Wort: alles gleich.

**A2 (29.12.2026):**

- Gegen ein Heer ohne Männer ist die Quote nicht `S(A)`, sondern so groß wie möglich. Ohne eigene Männer ist sie 0.
- 1200 Zufallsschlachten (1 bis 6 Trupps je Seite, alle sechs Arten) prüft `tests/sim/assault.rs` bei jedem Lauf.

**A3 (29.12.2026):**

- **`CLEARLY` ist 7 statt 6.** Mit der gebauten Verteidigung gab es bei 6 wieder 4 hastige Wechsel, erlaubt sind 2. Über acht Reihen zu 24 Partien (ab 62420 bis 63120, je 100 weiter) waren es zusammen bei 4: 8, 5: 11, 6: 20, 7: 4, 8: 4, 10: 4, und bei 7 in keiner Reihe mehr als 1. Die Mindestdauer von 10 s aus Abschnitt 11 geht nicht: `the_store_has_to_fill_up_before_food_is_no_longer_first` verlangt einen Wechsel nach 5 s. Der Test hängt weiter am Zufall und kann nach A4 wieder anschlagen.
- **Wer noch auf dem Heimweg ist, zählt in `q` nicht mit**, solange er mehr als 9 Felder von der Burgmitte steht. Sonst liefe die Wache schon hinaus, während das gerufene Heer noch weit weg ist. Auf die Siege der Räuber wirkte sich das nicht messbar aus.
- **Untätige Trupps greifen Eindringlinge weiter von selbst an.** Das ist eine Regel für beide Seiten und blieb unberührt. Bei Unterzahl laufen sie deshalb los und werden beim nächsten Denken zurückgeholt, auf "leicht" also bis zu 5 s später.
- Wer Gerät angreift, löscht oder auf der Mauer steht, wird nicht zurückgeholt.
- **Verweigert ein Trupp den Marsch** zum Sammelplatz, weil es keinen Weg gibt, wartet niemand auf ihn. Er stürmt später mit, falls er kann.
- **Gemessen** (128 Felder, Startwerte 2000 bis 2119, Siege des Spielers von 120, leicht / mittel / schwer): zwei frühe Trupps 10 / 9 / 0 vorher, 13 / 4 / 1 jetzt. Räuber 109 / 50 / 28 vorher, 99 / 27 / 9 jetzt. Räuber ohne Eisen 91 / 18 / 3 vorher, 90 / 10 / 2 jetzt. Das ist etwas schwächer als der Prototyp in 4.7, der zusätzlich Überfälle kannte.
- Spielprogramme (2000 bis 2059, Siege von 60, Aufbauer / Auffüller / Anfänger): mittel 50 / 51 / 36 vorher, 50 / 49 / 32 jetzt; schwer 32 / 29 / 4 vorher, 26 / 27 / 9 jetzt. Bei 60 Partien ist das kaum mehr als Zufall.

**A4 (29.12.2026):**

- **`lesson` entfällt (Kürzungsregel, Abschnitt 12).** Damit gibt es auch O16 und die Zeile "lernt aus Angriffen" nicht; für eine Ansage gilt immer 42. Gemessen in je zwei Reihen (ab 1 200 000 und ab 1 200 100, je 100 Partien, 128 Felder). Siege von Spieler 0 im Duell zweier Computer, wenn nur ihm der Teil fehlt:

  | ohne | mittel | schwer |
  | --- | --- | --- |
  | nichts | 50 / 57 | 50 / 46 |
  | Neubewertung | 50 / 57 | 49 / 47 |
  | `lesson` | 52 / 58 | 51 / 47 |
  | schwache Stelle | 56 / 61 | 54 / 52 |
  | Überfall | 50 / 57 | 46 / 45 |
  | Antwort auf Ausfälle | 39 / 37 | 40 / 35 |

  Gegen einen Spieler mit Mauern änderte `lesson` höchstens eine Partie. Die Unterschiede sind klein und könnten Zufall sein, ein Gewinn war aber nirgends zu sehen.
- **Die Neubewertung alle 5 s bleibt:** Sie half in der ersten Reihe um eine Partie und schadete in der zweiten um eine, also nicht zweimal.
- **Die schwache Stelle ist gemischt:** Im Duell gewinnt mehr, wer sie nicht sucht (Tabelle). Gegen einen Spieler mit Mauern nützt sie in 7 von 8 Reihen. Siege des Spielers mit / ohne sie: mittel Palisade 84 / 88 und 90 / 91, Stein 84 / 83 und 84 / 87; schwer Palisade 59 / 66 und 59 / 62, Stein 52 / 58 und 62 / 63. Sie ist Pflicht und bleibt.
- **Überfall nur auf "schwer"** (`raids`) statt auf allen Stufen. Auf "mittel" gewann der Aufbauer mit Überfall 24 von 24 Partien, `land_balance.rs` erlaubt höchstens 23. Auf 440 anderen Partien war es 395 gegen 390, also kein Nutzen für den Computer. Der Test liegt mit 23 von 24 weiter **genau an seiner oberen Grenze**, wie schon vor A4.
- **Ein begonnener Sturm wird nicht zum Überfall** (`Opponent::storms`). Sonst wechselte das Heer mitten im Kampf das Ziel, sobald Trupps fielen.
- **Antwort auf Ausfälle, nicht im Plan:** `ATTACK_WALL` lässt Trupps nahe Feinde nicht beachten, sie ließen sich an der Mauer niedermachen. Jetzt greifen sie an, wer auf 4 Felder herankommt, Schützen jeden in Reichweite.
- **Beschuss zählt nur Schützen auf der Krone**, nicht alle in Reichweite. Schützen am Boden folgen dem Heer ohnehin, sie schickten es nur auf Umwege.
- **Ramme:** `Opponent::ram` ist ohne Haus `None`, also nie. Verglichen wird mit der Bruchzeit der übrigen Trupps ohne die Pioniere. Ihr Nutzen ist **nicht gemessen**, nur in Szenen geprüft; das gehört zu A5.
- Der Code steht in der neuen Datei `storm.rs`, weil `opponent.rs` sonst zu groß würde.
- **Spielprogramme** (dieselben Startwerte, je 100, Aufbauer / Auffüller / Anfänger): mittel 87 / 84 / 60 und 90 / 84 / 56, vor und nach A4 gleich; schwer 44 / 40 / 12 und 45 / 40 / 8 vorher, 47 / 36 / 11 und 48 / 39 / 9 jetzt. A4 ändert die Siegquoten also kaum.
- Alle Zahlen stammen von den Startwerten zum Einstellen. Der Nachweis auf frischen steht in A8 aus.

**Nachbesserung nach einer Prüfung von A1 bis A4 (29.12.2026):**

- **Partien enden seltener vor dem Verfall ab Minute 40 als vor Task_16.** Das hätte schon bei A3 hier stehen müssen. Die Prüfung maß im Duell zweier Computer (Startwerte ab 1 200 000, je 200) vor Task_16 118 (schwer) und 168 (mittel) Partien, nach A4 73 und 129. Haupttreiber ist die geschlossene Verteidigung. Nach der Nachbesserung sind es 90 und 128 (ab 16 000: 76 und 117, vorher 67 und 122). Auf "schwer" ist es also etwas besser, auf "mittel" nicht, und der Rückstand bleibt. Er ist der Preis der Verteidigung, die Abschnitt 2.2 verlangt, und gehört in A5 und A8 mitgemessen.
- **Angesagte Fehden fallen nicht mehr im Moment des Aufbruchs aus.** Bei weniger als fünf bereiten Trupps zogen alle mit, die Wache war leer, und schon ein fliehender Mann rief das Heer zurück. Jetzt wartet der Aufbruch, solange die zurückbleibende Wache zu schwach wäre oder niemand bereit ist, höchstens 2 Minuten. Danach entfällt er, zählt nicht als Angriff und wird neu angesagt. Fliehende und ein Rest unter 4 Mann zählen in `q` nicht. Bei Unterzahl daheim gibt es keine neue Ansage. Feldzüge, die spätestens 1 s nach dem Aufbruch leer waren (je 200 Partien ab 1 200 000): Duell schwer 334 vorher, 13 jetzt; Duell mittel 298 und 7; Aufbauer schwer 100 und 4; mittel 82 und 0.
- **Kein Heimruf für einen Sturm, der an der feindlichen Burg steht** (12 Felder um ihre Mitte) und dort mindestens die Quote 100 hat. Abschnitt 4.7 kannte diesen Fall nicht.
- **"Halten" bei Unterzahl.** Untätige Trupps liefen von selbst auf Schützen zu, wurden zurückgeholt und dabei zusammengeschossen. Jetzt gehen alle daheim an ihren Platz 6 Felder vor der Burgmitte und halten dort, außer ein Feind steht schon auf 5 Felder vor ihnen (sonst schlüge `war_rules.rs` an, dessen Reiter an der Burg weiterkämpfen müssen). Wer beim Halten beschossen wird, geht auf die abgewandte Seite der Burg. Sobald der Feind auf 9 Felder heran ist oder die Quote reicht, greifen sie an. Auf "leicht" und "mittel" kann ein Trupp zwischen zwei Denkschritten weiter ein Stück hinauslaufen.
- **Wer beim Aufbruch noch daheim kämpft, sammelt mit.** Die Formel in 4.6 hielt ihn nach dem Kampf für geschickt. Das neue Feld `Opponent::unsent` ersetzt sie, die Aussage "braucht kein neues Feld" gilt also nicht mehr.
- **Die nächste Fehde macht aus einem laufenden Sturm keinen Überfall.** `storms` fällt erst zurück, wenn kein Feldzug mehr draußen ist.
- **Beschuss durch Burg und Türme** rechnet jetzt wie das Spiel vom nächsten Punkt des Gebäudes, nicht vom Mittelpunkt.
- **Laden:** Aufstellung und Zustand müssen sich über den zweiten Computer einig sein, in beide Richtungen. Zeiten und Zähler des Computers werden geprüft; ein gefälschtes Ende der Sammelzeit brachte die Simulation zum Absturz.
- **Siege von Spieler 0, vorher / jetzt** (je 200, ab 1 200 000 und ab 16 000): Aufbauer schwer 95 / 94 und 89 / 88, mittel 177 / 177 und 174 / 167; Anfänger schwer 20 / 28 und 28 / 23. Räuber (2000 bis 2119, von 120, leicht / mittel / schwer): 99 / 27 / 9 vorher, 105 / 30 / 18 jetzt; ohne Eisen 90 / 10 / 2 und 95 / 9 / 2; zwei frühe Trupps 13 / 4 / 1 und 11 / 0 / 0. Der Räuber gewinnt auf "schwer" häufiger. Das kann Zufall sein, bleibt aber unter dem Stand vor Task_16 (28).
