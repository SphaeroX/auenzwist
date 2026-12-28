# Task_14: Belagerung – Theorie und Umsetzungsplan

Stand: 28.12.2026, vor dem ersten Code. Alle Festlegungen sind vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen.

Kennzeichnung: **[G]** Quelle gelesen, über ein Abrufwerkzeug oder als PDF-Text. **[S]** nur Suchtreffer. **[P]** Projektcode gelesen. **[T]** selbst gemessen oder nachgerechnet. **[R]** eigene Herleitung. **[F]** eigene Festlegung. **[U]** ungeprüfte Annahme. Links und Messaufbau stehen in Abschnitt 11.

Einheiten: 1 Takt = 0,1 s, 1 Feld = 4 m = 1024 Einheiten, LP = Lebenspunkte. "Münzwert" ist die Preisliste der Tests (Holz 0,8, Stein 1,3, Eisen 3, Nahrung 1, Münze 1).

## 1. Antworten auf die Fragen

1. **Welches Kostenverhältnis?** Gesamt **1 : 1**, davon beim **Heer allein rund 1,4 : 1** für den Angreifer (Startwert, Spanne 1,2 bis 1,5). Der Verteidiger steckt den Rest in Mauer und Vorräte. Gezählt wird nur der umkämpfte Abschnitt (10 Mauerstücke und ein Tor), nicht der ganze Ring.
   **Einschränkung:** Das Verhältnis allein garantiert weder die Dauer noch die 65 %. Gemessen entscheidet die Zusammenstellung der Heere stärker als das Geld, und klare Angriffe enden heute nach 1,5 bis 4 Minuten. 5 bis 8 Minuten sind bisher **nicht belegt** (Abschnitt 3).
2. **Wie vereinfacht man den Einsturz?** Jedes Feld Mauer bleibt ein eigenes Stück mit LP und drei sichtbaren Stufen. Bei 0 LP fällt es im selben Takt, wird begehbarer Schutt und reißt die Männer darauf mit. Keine Statik, keine Kettenreaktion; Kippen, Staub und Brocken sind reine Anzeige (Abschnitt 6). Das Spiel kann das im Kern schon.

## 2. Was die Quellen hergeben

| Mittel     | Beleg                                                                                                                                                     | Gegenmittel laut Quelle                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Leiter     | Schützen räumen die Brustwehr, dann wird angelegt (Vegetius IV, 6 und 21) [G]; Erfolg hängt an Zahl, Tempo und Mauerhöhe [G: Escalade]                    | Stangen zum Umstoßen [G: English Heritage]; mehr Männer darauf machen das Umstoßen schwerer [G: Escalade] |
| Ramme      | hängt unter einem Dach aus Balken und Häuten (IV, 14) [G]                                                                                                 | schwere Steine und Säulen, Schlingen, Feuer, Ausfall (IV, 18, 22, 23, 28) [G]                             |
| Schleuder  | Zugschleuder: 7 Mann, 2 bis 4 kg, rund 80 m, etwa 20 s je Wurf, Streuung rund 5 m [G: EXARC]. Gegengewicht: 15 kg, 168 m, etwa 10 min je Wurf [G: Hansen] | Ausfall, der die Geräte verbrennt (IV, 18, 28) [G]                                                        |
| Schutzdach | rund 2,4 x 2,1 x 4,7 m, rohe Häute gegen Feuer (IV, 15) [G]                                                                                               | Steine und Feuer (IV, 8, 18) [G]                                                                          |
| Pechkrug   | Pech, Schwefel, Öl als Vorrat (IV, 8) [G]; Feuertöpfe als Geschoss [G: Saimre]                                                                            | Wasser über dem Tor (IV, 4) [G]; Essig kaum besser als Wasser [G: Brandschutz]                            |
| Bienenkorb | Chester, frühes 10. Jh.: Körbe auf Angreifer unter Häuten, sie geben auf [G: FA 429]; Bienen und Wespen auch bei Appian und Aineias [G]                   | keines belegt                                                                                             |
| Nebentor   | Ausfallpforte [G: Postern]; Ausfall lohnt, wenn Belagerer sorglos sind (IV, 28) [G]                                                                       | Graben und Palisade der Belagerer (IV, 28) [G]                                                            |

Chester belegt eine ganze Kette von Zug und Gegenzug: Dach, Felsbrocken, Stützen, siedendes Bier, Häute, Bienen [G]. Genau dieses Muster soll das Spiel tragen.

**Nicht belegt:** Wirkung von Würfen auf Mauern (Saimre nennt Versuche dazu ausdrücklich als Lücke [G]), Dauer der Bienenwirkung, Brenndauer von Pechkrügen. Echte Belagerungen dauerten Wochen bis Monate [G: Rochester, Kenilworth, Stirling]. Alle Schadens- und Dauerwerte unten sind deshalb Spielwerte **[F]**, keine Geschichte. Auch der Bienenkorb gegen Schützen **auf** der Mauer ist eine Umkehrung des Belegs, die der Task vorgibt.

## 3. Kostenverhältnis

### 3.1 Theorie

Quadratgesetz von Lanchester: `b (B0² − B²) = r (R0² − R²)`, mit Kopfzahlen B (Verteidiger), R (Angreifer) und Wirkung b, r in Ausfällen je Mann und Sekunde [G].

Eine Mauer lässt nur einen Teil μ der Angreifer zugleich kämpfen, der Rest rückt nach. Eigene Herleitung [R], gleiche Wirkung je Mann:

- Phase 1, solange Reserve da ist: μ·R0 kämpfen, `(1 − μ) R0` fallen. `B0² − B1² = 2 μ (1 − μ) R0²`.
- Phase 2, die letzten μ·R0: `B1² = μ² R0²`.
- Summe: `B0² = (2μ − μ²) R0²`, also Gleichstand bei **`R0 / B0 = 1 / √(2μ − μ²)`**.

| μ                | 1    | 1/2  | 1/3  | 1/4  |
| ---------------- | ---- | ---- | ---- | ---- |
| nötige Übermacht | 1,00 | 1,15 | 1,34 | 1,51 |

Leiter, Ramme und Bresche heben μ, die Mauer senkt es. Atkinson, Kress und MacKay behandeln denselben Fall mit Verlustgrenze und schlechtem Zielen und kommen im Beispiel μ = 1/3 auf rund das Doppelte an Männern [G]; sie verbinden das mit der "3 : 1"-Faustregel, die in der Statistik nur grob trägt [S].

### 3.2 Messung mit den heutigen Regeln [T]

Je Zelle 24 Belagerungen. Heer des Angreifers in % des Verteidigerheers, Angabe **Siege des Angreifers / Median der Dauer**. "Bresche" heißt: Der Angreifer wartet außer Reichweite, nach 120 s fällt ein Mauerstück ohne sein Zutun. Das steht für ein Gerät, das seine Arbeit getan hat. **Echte Geräte sind nicht simuliert.** Steine vom Mauerkranz sind nachgebildet (Abschnitt 5.4).

| Verteidiger, Münzwert | Angreifer      | 100 %       | 120 %       | 140 %       | 160 %       | 200 %       |
| --------------------- | -------------- | ----------- | ----------- | ----------- | ----------- | ----------- |
| Bogen + Spieß, 900    | gemischt       | 0 / 188 s   | 0 / 232 s   | 50 / 239 s  | 100 / 213 s | 100 / 194 s |
| Bogen + Spieß, 900    | Bogen + Spieß  | 0 / 239 s   | 25 / 385 s  | 100 / 240 s | 100 / 203 s | 100 / 192 s |
| Bogen + Spieß, 900    | Spieß + Schild | 0 / 173 s   | 0 / 189 s   | 0 / 202 s   | 0 / 208 s   | 4 / 230 s   |
| nur Bogen, 900        | gemischt       | 0 / 192 s   | 0 / 203 s   | 0 / 205 s   | 4 / 214 s   | 100 / 182 s |
| nur Bogen, 900        | Bogen + Spieß  | 0 / 207 s   | 4 / 330 s   | 37 / 335 s  | 100 / 214 s | 100 / 189 s |
| gemischt, 900         | gemischt       | 0 / 209 s   | 83 / 219 s  | 100 / 198 s | 100 / 197 s | 100 / 192 s |
| gemischt, 900         | Bogen + Spieß  | 100 / 271 s | 100 / 197 s | 100 / 192 s | 100 / 189 s | 100 / 188 s |
| Bogen + Spieß, 1500   | gemischt       | 0 / 204 s   | 0 / 223 s   | 0 / 240 s   | 33 / 340 s  | 100 / 212 s |
| Bogen + Spieß, 1500   | Bogen + Spieß  | 0 / 341 s   | 12 / 361 s  | 95 / 226 s  | 100 / 218 s | 100 / 205 s |
| gemischt, 1500        | gemischt       | 8 / 254 s   | 95 / 226 s  | 100 / 206 s | 100 / 204 s | 100 / 206 s |
| gemischt, 1500        | Bogen + Spieß  | 37 / 423 s  | 100 / 218 s | 100 / 205 s | 100 / 202 s | 100 / 205 s |

Was daraus folgt:

1. **Der Umschlag liegt meist zwischen 1,2 und 1,6**, passend zu μ zwischen 1/4 und 1/2. Daher der Startwert 1,4.
2. **Er ist fast ein Schalter.** 20 Prozentpunkte mehr Geld kippen oft fast 0 % auf über 80 %. 65 % lassen sich deshalb nicht über den Preis einstellen, sondern nur über mehrere Wege, die einander kontern, und über gestreute Startlagen.
3. **Spannend lang wird es nur nahe am Umschlag** (rund 240 bis 420 s). Sonst ist der Kampf 60 bis 100 s nach der Bresche vorbei.
4. **Bogenschützen des Angreifers sind heute zu stark.** Bogen + Spieß nimmt eine Steinmauer sogar **ohne Gerät** in rund 90 bis 150 s: gegen Bogen + Spieß und gegen gemischte Heere ab 120 %, gegen 900 in reinen Schützen ab 160 %, weil die Schützen aus 7 Feldern den Mauerkranz räumen und kein Stein sie erreicht. Spieß + Schild scheitert ohne Gerät immer und mit Bresche meist. Das ist das größte Risiko für die 65 %.
5. Versuche dazu: Deckung 25 statt 50 % verschiebt den Umschlag, kehrt ihn aber nicht um, und `walls_top.rs` legt 50 % fest. Steinschaden 22 statt 32 % verzögert die Bresche nur um 5 bis 15 s; ob `walls_strength.rs` das zuließe, ist nicht geprüft. Beides wird **nicht** empfohlen. Ausreitende Ritter halfen im groben Versuch auch nicht.

### 3.3 Festlegung "gleiche Kosten" [F]

- **Angreifer:** Heer + Gerät + Wurfgut.
- **Verteidiger:** Heer + 10 Stücke Steinmauer (364) + Tor (64) + Vorrat an Steinen, Wasser und Wurfgut (rund 90) = Heer + 518.

Beispiel: Verteidigerheer 1000, Summe 1518. Angreifer mit Gerät für 118 hat ein Heer von 1400, also 1,40 : 1. Bei 1500 sind es (1500 + 518 − 118) / 1500 = 1,27, bei 900 sind es 1,44.

**Warum nicht der ganze Ring?** 68 Stücke kosten rund 2475. Damit stünde ein Heer von 1000 gegen 3400, und jede Burg fiele. Der Angreifer wählt ohnehin nur einen Abschnitt.

### 3.4 Zeitplan für 5 bis 8 Minuten [U]

| Abschnitt                                | Dauer         |
| ---------------------------------------- | ------------- |
| Anmarsch, Lager außer Reichweite         | 40 bis 60 s   |
| Gerät bauen                              | 45 bis 60 s   |
| Mauer beschießen oder Gerät heranbringen | 60 bis 130 s  |
| Bresche oder Sturm über Leitern          | 25 bis 60 s   |
| Kampf im Hof bis zur Burg                | 60 bis 150 s  |
| Summe                                    | 230 bis 460 s |

Ein abgewehrtes erstes Gerät kostet weitere 60 bis 120 s. Erst die Balancemessung mit echten Geräten zeigt, ob der Median in 300 bis 480 s liegt. Stellschrauben in dieser Reihenfolge: Bauzeit, Tempo der Geräte, Wirkung der Steine, zuletzt LP der Mauer.

## 4. Gerät und Gegenmittel

Startwerte, alle als Daten an einer Stelle [F]. Nur Holz, weil die Pioniere es mitbringen; abgezogen beim Befehl.

| Gerät      | Preis (Münzwert) | Bau  | LP  | Mannschaft | Aufgabe                                     | Wirksames Gegenmittel   |
| ---------- | ---------------- | ---- | --- | ---------- | ------------------------------------------- | ----------------------- |
| Leiter     | 10 Holz (8)      | 15 s | –   | –          | Verbindung vom Boden auf ein Kronenstück    | umstoßen                |
| Ramme      | 90 Holz (72)     | 45 s | 600 | 4 bis 8    | Tore und Mauern aus der Nähe                | Steine, Feuer, Ausfall  |
| Schleuder  | 80 Holz (64)     | 60 s | 300 | 4 bis 8    | weit und langsam gegen Mauern und Gruppen   | Ausfall, Reiter         |
| Schutzdach | 30 Holz (24)     | 25 s | 400 | 4          | deckt Männer auf 1 Feld Umkreis vor Pfeilen | Feuer, Steine           |
| Pechkrug   | 8 je Wurf        | –    | –   | Trupp      | sperrt ein Feld, zündet Gerät an            | Löschwasser, abwarten   |
| Bienenkorb | 12 je Wurf       | –    | –   | Trupp      | vertreibt Männer von einem Kronenstück      | abwarten, andere Stücke |

- **Ramme und Schutzdach bleiben getrennt**, obwohl die Ramme historisch unter dem Dach hing. Der Task nennt beide, und getrennt hat jedes eine Rolle. Die Ramme hat selbst **keine** Deckung für ihre Mannschaft, erst das Dach daneben gibt sie.
- **Palisaden haben keinen Kranz.** Dort gibt es weder Leitern noch Steinwurf; Gegenmittel sind Feuer und Ausfall.
- **Rüstmeister:** Ohne diese Forschung baut ein Trupp kein Gerät, solange er kämpft (`SCREENS.md`).

## 5. Modelle

### 5.1 Ramme

Arbeit in Mann-Takten: je Takt `+ Mannschaft` (höchstens 8), ab 240 ein Schlag mit 200 rohen LP, Rest bleibt stehen. Mit 8 Mann ein Schlag je 3 s, mit 4 Mann je 6 s. Zum Vergleich ein Pendel von 2,2 m: `T = 2π √(l/g)` = 3,0 s [R, Formel allgemein bekannt].

Schläge wirken roh über `hurt_wall`, ohne Steinabzug und ohne Würfeln. **Reihenfolge im Takt:** erst Schlag, dann Schaden am Gerät.

### 5.2 Schleuder

- Wurf alle 200 Takte. Reichweite 5 bis 12 Felder (20 bis 48 m). Damit steht sie außerhalb der Bogen auf der Mauer (7 Felder), aber ein Reiter ist in rund 7 s da.
- Flugzeit bei 45°: `T = √(2R/g)`, Scheitel `H = R/4` [R aus G: Projectile motion]. Ganzzahlig: `takte = isqrt(200 · cm / 981)`.
- Treffer wird **beim Abwurf** ausgewürfelt: 60 % Zielfeld, je 20 % das Feld links oder rechts entlang der Mauer. Dort 300 rohe LP.
- Flächenwirkung auf Männer am Boden: bis 768 Einheiten 40 LP, bis 1536 Einheiten 20 LP, über `dist²`, eigene Männer eingeschlossen.
- 8 Treffer für ein Mauerstück, im Mittel 8 / 0,6 = 13,3 Würfe, Streuung `√(8 · 0,4) / 0,6` = 3,0 Würfe [R]. Eine Schleuder braucht rund 267 s, zwei rund 133 s. Treffer daneben schwächen die Nachbarn.
- Eine echte Zugschleuder bricht keine Mauer [G: EXARC]. Das ist die bewusste Verdichtung des Spiels.

### 5.3 Leiter

- Verbindet genau ein Bodenfeld mit einem Kronenstück, **nur für die Seite des Angreifers**. Natürlicher Ort ist die Tür in `crowns()` / `show_walls`.
- Alle 20 Takte steigt ein Mann auf, das Klettern dauert 40 Takte. Es stehen also höchstens 2 Mann darauf.
- Umstoßen: Jeder Verteidiger auf dem Stück gibt je Takt 1 Punkt. Die Leiter fällt bei `120 + 80 · Männer darauf`.
- Begründung [R]: Die Kraft am oberen Ende gegen eine Leiter im Winkel θ ist `F = g · cot θ · (m_L/2 + Σ m_i x_i/L)`. Bei 75°, 40 kg und 80 kg je Mann: leer 53 N, zwei Mann 263 N. Sie wächst also linear mit den Männern. Die Zahlen 120 und 80 sind gemildert [F].
- Fällt die Leiter, schließt der Weg **im selben Takt**. Männer darauf verlieren 50 % der vollen LP wie beim Einsturz.

### 5.4 Steine vom Kranz

- Ab 3 Mann auf dem Stück alle 60 Takte ein Wurf auf Feinde oder Gerät in höchstens 1,5 Feldern. Gerät −60 LP, Männer −40 LP, höchstens 3 dicht beieinander.
- Fallzeit `isqrt(200 · cm / 981)`: 3 m 7, 5 m 10, 8 m 12 Takte.
- Gemessen treffen sie fast nur Nahkämpfer: gegen Spieß + Schild 45 bis 250 Treffer, gegen Bogen + Spieß 0 bis 21 [T]. Gegen Schützen braucht es Ausfall oder eigene Schleuder.

### 5.5 Feuer, Löschen, Bienen

Jede Wirkung speichert ihren **End-Takt**, nicht die Restdauer.

- **Feuer am Boden:** 150 Takte, Feld für **beide** Seiten gesperrt, wer darauf steht, darf hinaus und verliert 2 LP je Takt. Danach 100 Takte nicht entzündbar. Kürzer als `PATIENCE` (200 Takte), sonst hält die Geduldregel eine brennende Lücke für eine geschlossene Mauer.
- **Feuer am Gerät:** 2 LP je Takt, 200 Takte, zusammen 400.
- **Löschen:** Ein Trupp in 1,5 Feldern braucht 30 Takte, danach ist das Feuer aus und das Feld sofort frei.
- **Bienen:** 120 Takte. Männer verlassen das Kronenstück, niemand betritt es oder schießt von dort. Danach ist das Stück 200 Takte unempfindlich. Höchster Anteil 120 / 320 = 37,5 %, Dauerwurf lohnt also nicht. Bienen töten nicht.
- Ein zweiter Wurf auf dieselbe Stelle verlängert nichts und wird mit Grund abgelehnt.

### 5.6 Ausfall durch das Nebentor

Ein schmales Tor im Stein, für Feinde immer zu. Drinnen gesammelte Trupps kommen heraus, ohne das Haupttor zu öffnen. 8 Spießknechte richten 40 LP je 12 Takte an (5 je Mann) und zerstören eine unbewachte Schleuder in 9,6 s, eine Ramme in 18 s [R].

## 6. Einsturz

| Variante                                   | Glaubwürdig  | Kosten                  | Deterministisch            | Urteil                                                 |
| ------------------------------------------ | ------------ | ----------------------- | -------------------------- | ------------------------------------------------------ |
| **LP je Stück, fällt bei 0** [P]           | gut          | nur beim Einsturz       | ja                         | **gewählt**                                            |
| zusätzlich Risse bei den Nachbarn          | etwas besser | klein                   | ja, wenn nie bis 0         | zurückgestellt; die Streuung der Schleuder leistet das |
| Füllsuche ab Ankern, lose Teile fallen [S] | gut          | je Einsturz ganze Mauer | ja, bei fester Folge       | sinnlos: Jedes Stück steht selbst am Boden             |
| Lasten verteilen                           | mittel       | mehrere Durchläufe      | nur mit fester Reihenfolge | Kettenreaktionen, die niemand vorhersieht              |
| Starrkörper                                | sehr gut     | hoch, Gleitkomma        | nein                       | höchstens als Anzeige                                  |

Ablauf im Takt, in dieser Folge [F]:

1. Schaden aller Quellen in fester Reihenfolge (Gerät nach Kennung, dann Männer nach Kennung).
2. Stücke mit LP ≤ 0 nach Feldnummer sammeln, entfernen, Schutt eintragen, Leitern daran löschen.
3. Männer darauf: −50 % der vollen LP, aus `walls.up` streichen.
4. **Ein** Aufruf von `ways_changed()` für alle Stücke zusammen.

Die Anzeige lässt das Stück danach 10 Takte lang zusammensinken (Fallzeit aus 5 m), mit Staub in Fallrichtung. Die Simulation wartet nicht darauf.

## 7. Zustand, Determinismus, Spielstand

- Neue Liste "Gerät" (Kennung, Seite, Art, Ort, LP, Arbeit, Mannschaft, Ziel, End-Takt des Brands) sowie Listen für Leitern, Feuer, Bienen und Würfe. Alles in die Feldliste von `store.rs`.
- **Ohne Gerät wird nichts geschrieben**, wie bei den Mauern. Alte Spielstände und Aufzeichnungen behalten ihre Wörter.
- Der Zufall kommt nur aus dem eigenen Generator und wird nur beim Abwurf gezogen.
- Neue Kennungen hinten anhängen: Befehle ab 26. Vorhandene Tests lesen 99 und 9999 als unbekannt, die nächsten freien Nummern stören dort nicht. `WallPart` und die Gebäude vor dem Nebentor gesondert prüfen: `save.rs` erwartet Gebäudeart 11 als unbekannt, und Tests in `tests/unit` und `tests/pages` verwenden Listen der Mauerteile.
- `are_walls_sound` verlangt heute, dass Männer in `walls.up` auf einem **eigenen** Stück stehen. Das muss für Männer gelockert werden, die über eine Leiter kamen, sonst wird jeder Spielstand mit laufendem Sturm abgelehnt.

## 8. Testorakel, von Hand gerechnet

**Ramme mit 8 Mann**, Schlag bei Takt 30, 60, 90 und so fort. Steine treffen bei Takt 60, 120 und so fort, −60 je Stück mit Steinwurf.

| Ziel (LP)          | Schläge | fällt bei Takt | mit 4 Mann | Rest der Ramme bei 1 / 2 / 3 Steinstücken                 |
| ------------------ | ------- | -------------- | ---------- | --------------------------------------------------------- |
| Palisade (600)     | 3       | 90             | 180        | 540 / 480 / 420                                           |
| Palisadentor (450) | 3       | 90             | 180        | 540 / 480 / 420                                           |
| Tor (1600)         | 8       | 240            | 480        | 360 / 120 / beide fallen im selben Takt                   |
| Mauer (2400)       | 12      | 360            | 720        | 240 / Ramme fällt bei 300, Mauer 400 / bei 240, Mauer 800 |
| Turm (3200)        | 16      | 480            | 960        | 120 / Ramme fällt bei 300, Turm 1200 / bei 240, Turm 1600 |

Bei Palisaden gelten die Steinwerte nur rechnerisch, sie haben keinen Kranz. Feuer allein lässt die Ramme mit 200 LP stehen, die Mauer fällt. Feuer ab Takt 1 **und** ein Steinstück: 400 + 4 · 60 = 640, die Ramme fällt bei Takt 240, die Mauer hat noch 800. Ein Gegenmittel bremst, zwei schlagen die Ramme.

**Leiter**, Stoßende ab Takt 0, Takte ab 0 gezählt, immer 2 Mann darauf, Schwelle 280:

| Stoßende        | 1   | 2   | 3   | 4   |
| --------------- | --- | --- | --- | --- |
| fällt im Takt   | 279 | 139 | 93  | 69  |
| oben angekommen | 12  | 5   | 3   | 2   |

Ohne Stoßende sind bis Takt 399 genau 18 Mann oben. Leere Leiter (Schwelle 120), 4 Stoßende: Takt 29.

**Flug** (`isqrt(200 · cm / 981)`): 5, 7, 10, 12 Felder ergeben 20, 23, 28, 31 Takte und Scheitel von 500, 700, 1000, 1200 cm. Bei halber Flugzeit steht der Stein im Scheitel, am Ende auf Höhe des Ziels.

**Schleuder:** Trifft jeder Wurf das Zielfeld, fällt die Mauer beim 8. Einschlag: letzter Abwurf bei Takt 1400 (erster bei 0), dazu die Flugzeit. Über 1000 Würfe liegen 554 bis 646 im Zielfeld (600 ± 3 · 15,5).

**Dauern:** Feuer ab Takt t sperrt bis t + 149, frei ab t + 150. Bienen bis t + 119, frei ab t + 120, neuer Wurf wirkt erst ab t + 320.

**Übermacht:** 1 / √(2μ − μ²) mit μ = 1/3 ist 1,342. Nur als Richtwert für die Balance, nicht als Test des Kampfs.

**Erhaltung und Gleichheit**

- Reparierte Wegefelder sind nach jeder Leiter, jedem Brand und jedem Einsturz gleich der vollen Berechnung.
- Jeder Mann in `walls.up` steht auf einem stehenden Stück, keine Leiter hängt an einem fehlenden.
- Speichern und Laden mitten in Sturm, Brand und Flug ergibt dieselbe Prüfsumme wie Weiterspielen.
- Mit gesperrtem Gerät ist jede alte Aufzeichnung wortgleich.

## 9. Balancelauf

- 200 Belagerungen bei gleichen Kosten nach 3.3, gespiegelte Seiten, Heergröße und Startlage gestreut.
- **Matrix statt Mittelwert:** Angreifer (Leitersturm, Ramme mit Dach, Schleuder, gemischt) gegen Verteidiger (Schützen und Steine, Ausfall, gemischt). Ein Mittel von 50 % kann aus lauter 0 und 100 % bestehen. Vorbild ist das "restricted play" von Jaffe [G, Kurzfassung], die Zählung nicht dominierter Aufstellungen aus arXiv 2408.17180 [G, teilweise].
- Bestanden, wenn insgesamt keine Seite über 65 % liegt. Zusätzlich [F]: Kein Weg gewinnt gegen alle, keiner verliert gegen alle, Median 300 bis 480 s, keine Belagerung läuft in die Grenze von 15 min.
- 24 Läufe je Zelle streuen bei 50 % um ± 10 Punkte (`√(0,25/24)`), 200 Läufe um ± 3,5.

## 10. Fallstricke

- **Geschlossene Wege durch Feuer:** Truppen dürfen deshalb nicht dauerhaft anhalten und nicht sofort die Mauer angreifen.
- **Umschalten:** Umstoßen, Löschen, Laden behalten ihre Arbeit nur, solange dieselben Männer am selben Ort bleiben. Tor und Nebentor unterliegen weiter der Geduldregel.
- **Gerät ohne Mannschaft** bleibt stehen, arbeitet nicht und verfällt nach 60 s [F], sonst sammeln sich Reste.
- **Männer auf fremder Krone**, deren Leiter fällt, brauchen immer einen Weg: Treppe der Mauer hinab oder kämpfen. Sonst stehen sie ewig fest.
- **Überlauf:** `200 · cm` und `dist²` bleiben weit unter 2³¹, wenn vorher auf 14 Felder begrenzt wird; `dist²` über die ganze Karte in i64 rechnen.
- **Zerstörtes Ziel im Flug:** Der Stein landet trotzdem auf dem Feld, trifft dann nur Männer.
- **Rundung:** Erst alle Prozente multiplizieren, einmal teilen.

## 11. Quellen und Messaufbau

- Vegetius, De re militari IV (lateinisch): <https://www.thelatinlibrary.com/vegetius4.html> [G]
- Fragmentary Annals of Ireland, FA 429: <https://celt.ucc.ie/published/T100017.html> [G]
- Bienen in der Antike: <https://laudatortemporisacti.blogspot.com/2008/01/beeological-warfare.html> [G]
- P. V. Hansen, Nachbau mit Gegengewicht: <https://linnamuuseum.ee/JaanMarss/juhendid/Mehaanilised_kaugrelvad_keskajal/andmebaas/Middelaldercentret/Peter%20Vemming%20Hansen/acta.html> [G]
- EXARC, Traction Trebuchet: <https://exarc.net/sites/default/files/2026-02/Traction%20Trebuchet%20_%20The%20EXARC%20Journal.pdf> [G]
- Saimre 2006: <https://kirj.ee/wp-content/plugins/kirj/pub/arch-2006-1-3_20210108123408.pdf> [G]
- English Heritage, Siege Warfare: <https://www.english-heritage.org.uk/learn/story-of-england/medieval/siege-warfare/> [G]
- Escalade: <https://en.wikipedia.org/wiki/Escalade>, Postern: <https://en.wikipedia.org/wiki/Postern> [G]
- Brandschutz im Mittelalter: <https://www.medievalists.net/2014/01/fireproofing-of-war-machines-ships-and-garments/> [G]
- Lanchester: <https://en.wikipedia.org/wiki/Lanchester%27s_laws> [G]
- Atkinson, Kress, MacKay 2021: <https://eprints.whiterose.ac.uk/162499/1/Atkinson_Kress_MacKay.pdf> [G]
- Projectile motion: <https://en.wikipedia.org/wiki/Projectile_motion> [G]
- Jaffe, Understanding Game Balance with Quantitative Methods: <https://digital.lib.washington.edu/researchworks/handle/1773/22797> [G, Kurzfassung]
- Nicht dominierte Aufstellungen: <https://arxiv.org/html/2408.17180v1> [G, teilweise]
- Einsturz über Füllsuche: <https://alexhunter3115.github.io/files/Advanced_Tech_Report_on_Mesh_Destruction.pdf> [S]

**Messung zu 3.2:** Wegwerf-Kopie der Simulation, ebenes Land 128 x 128, Steinring aus 68 Stücken mit einem Tor in 5 Feldern Abstand, Saat 0 bis 23, Grenze 15 min. Verteidiger stehen hinter der angegriffenen Seite, Schützen auf dem Kranz. Angreifer starten 16 Felder davor, alle mit Befehl auf die Burg. Beide Seiten spielen danach ohne Führung. Das unterschätzt kluge Spieler auf beiden Seiten.

## 12. Abweichungen vom Plan und offene Punkte

- **Dauer 5 bis 8 min ist Ziel, nicht Ergebnis.** Erst mit echtem Gerät messbar.
- **Bogen + Spieß ohne Gerät** gewinnt heute zu leicht gegen Stein. Vor dem Abstimmen der Geräte prüfen: Wehren sich Schützen auf der Mauer gegen Schützen davor, und kommt ein Ausfall an sie heran? Gelingt das nicht, wird das Akzeptanzkriterium von 65 % verfehlt.
- **Schaden der Schleuder an Mauern** und alle Dauern sind Spielwerte ohne Beleg.
- **Nebentor** kommt als neues Mauerteil hinzu, im Task nur als "Ausfall durch Nebentor" genannt.
- **Computer:** Es genügt, Gerät als Ziel mit Vorrang vor Männern zu behandeln und brennende Felder zu meiden. Wirkung auf die Siegquoten ist ungemessen.
- **Rechenzeit** mit Leitern und Feuer bei 800 Mann ist ungemessen.

## 13. Nachtrag: endgültige Werte

Beim Bauen und Abstimmen geändert (vom Agenten entschieden, Auftrag vom 2026-12-25). Es gelten die Konstanten in `siege.rs`; die Abschnitte 5 und 8 zeigen den Entwurf.

| Wert | Entwurf | jetzt |
| --- | --- | --- |
| Schwelle der leeren Leiter (`TOPPLE`) | 120 | 240 |
| Steine am Gerät (`STONES_HARM`) | 60 | 40, wie an Männern |
| Feuer an Männern (`FIRE_HARM`) | 2 LP je Takt | 1 LP je Takt |
| Pfeile unter dem Schutzdach am Boden (`SHELTER_GROUND`) | 0 % | 5 %, wenigstens 1 LP je Treffer |

Brennendes Gerät verliert weiter 2 LP je Takt (`BURN_HARM`), zusammen 400.

**Ramme mit 8 Mann**, neu gerechnet mit 40 je Stück mit Steinwurf (alle 60 Takte):

| Ziel (LP) | fällt bei Takt | Rest der Ramme bei 1 / 2 / 3 Steinstücken |
| --- | --- | --- |
| Tor (1600) | 240 | 440 / 280 / 120 |
| Mauer (2400) | 360 | 360 / 120 / Ramme fällt bei 300, Mauer 400 |
| Turm (3200) | 480 | 280 / beide fallen im selben Takt / Ramme fällt bei 300, Turm 1200 |

Feuer ab Takt 1 und ein Steinstück: 400 + 5 · 40 = 600, die Ramme fällt bei Takt 300, die Mauer hat noch 400.

**Leiter**, immer 2 Mann darauf, Schwelle 240 + 2 · 80 = 400: 1, 2, 3, 4 Stoßende brauchen 400, 200, 134, 100 Takte. Leere Leiter: 240, 120, 80, 60 Takte.

**Balance:** Schranken und Ergebnis stehen in `docs/testing.md` und `docs/demo.md`.
