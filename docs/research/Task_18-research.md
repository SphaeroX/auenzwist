# Task_18: Forschungswege – Bauplan

Stand: 31.12.2026, vor dem ersten Code, einmal gegengeprüft (Berichtigungen: Abschnitt 16). Alle Festlegungen sind **vom Agenten entschieden (Auftrag vom 2026-12-25)**, nicht vom Nutzer abgenommen. Weicht das Gebaute ab, steht das später in einem eigenen Abschnitt am Ende.

Kennzeichnung: **[P]** Projektcode gelesen. **[T]** in einer Kopie gemessen (vier Erkundungen vom 31.12.2026). **[F]** Festlegung. **[U]** ungeprüft, Startwert oder nur gerechnet. Zahlen in Regeln sind immer [F] und als Balancewert [U].

Einheiten: 10 Takte = 1 s, 1 Feld = `UNIT` = 1024 = 4 m. Kürzel: H = Handel, F = Festungsbau, K = Kriegskunst, dahinter die Stufe, a = "entweder", b = "oder".

## 1. Entscheidungen in Kürze

1. **Forschung gilt je Partie.** Eine Marke in `Setup` schaltet sie ein, die Startseite setzt sie immer. Ohne Marke (alte Spielstände, bestehende Tests) bleibt alles wie heute, auch die freie Schmiede. So bleibt jeder bestehende Test unverändert.
2. **Namen und Texte aus `SCREENS.md` 3.1 bleiben wörtlich.** Eine zweite, kleinere Zeile "So geht es" sagt, was der Spieler tut (Abschnitt 8.3). Wo das Spiel die beschriebene Wirkung schon gratis kann, kommt etwas dazu, das zum Text passt. Weggenommen wird nur die Schmiede. Diese Präzisierungen stehen als Fragen an den Nutzer in Abschnitt 13.
3. **Kosten 40/70/110/150/200 Münzen, Dauern 1:00/1:30/2:00/2:30/3:00.** Die Startwerte des Entwurfs (1100 Münzen je Weg) übersteigen das Einkommen einer üblichen Partie (Abschnitt 3).
4. **Vorteile werden nie aufaddiert.** Jede Regel fragt an genau einer Stelle `has(player, Advance)`. Laden, Nachrechnen und doppelte Befehle können so nichts zweimal zählen.
5. **Der Computer forscht nur, was er nutzen kann.** Schmiedekunst zuerst (ab "mittel"), dann den Weg seines Hauses. Was er auslässt und warum, steht in Abschnitt 7.
6. **Hochgeladen wird erst, wenn alle 21 Möglichkeiten gehen.** Jede Regeländerung kann Spielstände unladbar machen, und eine Stufe ohne Wirkung wäre bezahlt und leer.

**Nicht gebaut:** Abbrechen einer Forschung, mehrere Forschungen zugleich, Anzeige der gegnerischen Forschung während der Partie, Söldnerritter, Burggraben unter Zugbrücken, sichtbar laufende Handwerker der Bauhütte, Steinmauern des Computers, neue Laufzeit-Abhängigkeiten.

## 2. Schreibstube

| Größe | Wert |
|---|---|
| Art | `Kind::Scriptorium` (Kennung 22), hinter `Landing` angehängt |
| Kosten | 40 Holz, 30 Stein, keine Münzen (die braucht die Forschung) |
| Bauzeit, Grundfläche, Lebenspunkte | 20 s, 2 x 2 Felder, 450 |
| Leute | 2 |
| Nur in | Partien mit Forschung, sonst `UnknownTarget` |

**Regeln**

- `RESEARCH` braucht eine fertige eigene Schreibstube. Die Münzen gehen beim Beginn weg, einen Abbruch gibt es nicht.
- Der Rest zählt in Schreibertakten: Dauer x 2. Je Takt sinkt er um die Zahl der Schreiber, die dort arbeiten, höchstens 2. Mit einem Schreiber dauert es also doppelt so lang, ohne Schreiber ruht es. Nichts geht verloren.
- **Während einer Forschung** steht die Schreibstube in `assign_workers` direkt hinter den Baustellen, noch vor den Gebäuden mit "Vorrang". Sonst bekäme sie als junges Gebäude nie Leute: Ab Minute 10 bis 15 hat kaum jemand freie Bewohner [T], und die Reihenfolge endet mit dem Alter [P].
- **Ohne Forschung** gilt sie als `works_in_vain`: Ihre Plätze werden zuletzt besetzt und ihre Leute sind für Trupps abrufbar.
- Fällt sie oder wird sie abgerissen, bleibt der Rest stehen. Eine neue setzt fort. Mehrere Schreibstuben sind erlaubt, bringen aber nichts: Es zählt die älteste fertige, jede weitere gilt als `works_in_vain`. Eine Schreibstube ohne Aufgabe meldet keinen Mangel an Leuten.
- Bereits Erforschtes gilt auch ohne Schreibstube.

**Orakel:** H1 mit zwei Schreibern vor Ort ist nach genau 600 Takten Arbeit fertig, mit einem nach 1200. Nach 300 Takten Arbeit, Verlust der Schreibstube und Neubau fehlen genau 300 Takte. Münzen: genau 40 weniger, bei jeder Ablehnung 0 weniger.

## 3. Kosten und Dauern

| Stufe | Münzen | Dauer | Summe Münzen | Entwurf |
|---|---|---|---|---|
| 1 | 40 | 1:00 | 40 | 60, 1:00 |
| 2 | 70 | 1:30 | 110 | 120, 2:00 |
| 3 | 110 | 2:00 | 220 | 200, 3:00 |
| 4 | 150 | 2:30 | 370 | 300, 4:00 |
| 5 | 200 | 3:00 | 570 | 420, 5:00 |

- Verdient werden im Median 208 bis 239 Münzen bis Minute 10, 360 bis 491 bis Minute 20, 585 bis 788 bis Minute 30 [T]. Mit Markt sind es 1245 bis Minute 30 [T]. Trupps kosten davon 15 bis 50 Münzen.
- Mit den alten Preisen erreichte ein sparender Spieler mit Markt Stufe 5 nur in 50 bis 59 von 120 Partien, im Median bei 37 bis 39 Minuten. Partien dauern im Median 30 bis 37 Minuten [T].
- Mit den neuen Preisen ist ein ganzer Weg ohne Markt rechnerisch um Minute 25 bis 30 bezahlt, mit Markt sind zwei Wege möglich [U]. Das entspricht dem Ziel in `SCREENS.md` ("etwa zwei Wege, nicht alle").
- Endgültig sind die Werte erst nach Abschnitt 11. Gedreht wird zuerst an ihnen, dann an den Wirkungen.

## 4. Datendatei und Zustand

### 4.1 Tabelle `crates/sim/src/research.rs`

`Way { Trade, Fortress, War }` und `Advance` mit 21 Einträgen. Kennung = Weg x 7 + Platz; Plätze: 0 = Stufe 1, 1 = Stufe 2, 2 = 3a, 3 = 3b, 4 = Stufe 4, 5 = 5a, 6 = 5b.

| Kennung | Handel | Kennung | Festungsbau | Kennung | Kriegskunst |
|---|---|---|---|---|---|
| 0 | `MarketOrder` | 7 | `MasonsLodge` | 14 | `Smithcraft` |
| 1 | `Staple` | 8 | `Portcullis` | 15 | `MarchOrder` |
| 2 | `TollRight` | 9 | `Moat` | 16 | `LanceCharge` |
| 3 | `EscortRight` | 10 | `Outwall` | 17 | `SpearWall` |
| 4 | `Exchange` | 11 | `Hoardings` | 18 | `FieldCamp` |
| 5 | `HiredTroops` | 12 | `Keep` | 19 | `MasterArmourer` |
| 6 | `MarketDay` | 13 | `Outwork` | 20 | `Encirclement` |

Je Eintrag: Weg, Stufe, Alternative (`Option<Advance>`), Münzen, Takte. Voraussetzung ist immer eine der Möglichkeiten der Stufe davor im selben Weg; sie wird aus der Tabelle abgeleitet, nicht einzeln eingetragen.

### 4.2 Reihenfolge der Ablehnungen

`UnknownTarget` (keine Forschung in dieser Partie, falsche Kennung), `AlreadyKnown`, `Excluded` (Alternative erforscht **oder in Arbeit**), `EarlierStep`, `NeedsScriptorium`, `ResearchRunning`, `NotEnoughGoods`. Dieselbe Funktion `check_research` speist Befehl und Fenster.

### 4.3 Zustand

`Sim` bekommt ein Feld `research: Option<Box<Research>>`-artig (Name frei): `None` ohne Marke. Inhalt:

- je Haus: Bits des Erforschten, laufende Stufe mit Rest;
- Zustände der Stufen: Vormerke, Stapel, Kaufleute, Karren, Söldner, Markttag, Schalter der Wechselstube, Ruhezeiten der Fallgatter, Gräben, Hurden, Besatzungen, Vorwerke, Anritte, Beginn der Einschließung;
- Ruhezeit des Computers für die Schreibstube (`desk_rests`, Abschnitt 6.2).

`has(player, advance)` ist die einzige Abfrage. Die Regeln der Stufen stehen in drei weiteren Dateien: `trade_rights.rs` (H), `strongholds.rs` (F), `field_craft.rs` (K). Die Wahl des Computers steht in `scholar.rs`. Alle fünf gehören in die Liste in `rules.rs` (`tests/sim/numbers.rs` prüft das).

## 5. Die 21 Möglichkeiten

"Vorher" ist immer: Der Befehl wird mit `NotResearched` abgelehnt und ändert nichts. Diese Prüfung gehört zu jeder Stufe mit Befehl und steht unten nicht jedes Mal. Befehle: Abschnitt 6.1.

### 5.1 Handel

**Gemeinsame Grenze:** Verkauf, Floß, Karren und Markttag liegen für jede Ware und jeden Preisstand unter dem kleinsten Kaufpreis (120 %), Wechselstube nie darunter. Nachgerechnet für alle zehn Handelswaren [T].

**H1 Marktordnung.** *Neue Spielweise: Der Überschuss verkauft sich, der Mangel kauft sich, ohne Klicken.*
- Je Ware höchstens ein Vormerk: kaufen, wenn der Preisstand höchstens p ist und der Vorrat unter dem Zielbestand liegt; verkaufen, wenn er mindestens p ist und mindestens ein Los über dem Rest liegt. Kaufen kennt p von 0 bis 10, Verkaufen von -10 bis 0, sonst `UnknownTarget`: Unter 0 wird Kaufen nicht billiger, über 0 bringt Verkaufen nicht mehr (`buy_price`, `sell_price` [T]).
- Mehrere Stände haben denselben Münzpreis (Holz bringt bei 0 und -1 je 6 Münzen [T]). Die Bedienung bietet nur verschiedene Münzpreise an und sendet dazu den großzügigsten Stand, bei "ab 6" also -1.
- Je Sekunde höchstens ein Los je Ware, über die vorhandenen `buy` und `sell`. Fehlt Markt, Platz oder Geld, wartet der Vormerk still. In geraden Sekunden kommt Haus 0 zuerst, in ungeraden Haus 1.
- Orakel: Holz 125, verkaufen ab Stand 0, Rest 100, Preis in Ruhe. Erstes Los bringt 6 Münzen, der Stand fällt auf -1. Nach der nächsten Erholung zur vollen Minute folgt das zweite. Dann liegen 105 Holz, es bleibt dabei: genau 12 Münzen. Mit "ab 6" (Stand -1) folgt das zweite Los schon eine Sekunde später, ebenfalls 12 Münzen.

**H2 Stapelplatz.** *Zwei Waren je Anlegestelle, und ein volles Lager läuft zum Fluss ab.*
- Die Anlegestelle bekommt eine zweite Ware mit eigenem Rest und einen Stapel für 60 Stück, bei zwei Waren je 30. Je Sekunde wandern 10 Stück je Ware aus dem Lager, soweit sie über dem Rest liegen. Der Stapel zählt nicht zum Lager.
- Beim Ablegen fahren bis zu zwei Flöße mit gleichem `due`, je 10 oder 20 Stück; bei nur einer Ware dürfen beide dieselbe tragen. `Raft` und `LARGEST_RAFT` bleiben unverändert.
- Abriss gibt den Stapel zurück, Zerstörung verliert ihn (zählt in `Stores::lost`).
- Orakel: Holz 100, Rest 0, eine Ware: im selben Takt legen zwei Flöße mit je 20 ab, nach 300 Takten kommen 32 Münzen, ohne die Stufe 16. Lager + Stapel + an Bord + verkauft bleibt gleich.

- **Genauer in Schritt 5, vom Agenten entschieden (Auftrag vom 2026-12-25):** Zwei Waren haben je ein Floß, eine Ware hat beide. Wählt man die erste ab, rückt die zweite mit ihrem Stapel nach. Was über 30 Stück liegt, wenn eine zweite Ware dazukommt, geht zurück ins Lager. Eine neue zweite Ware löst die gewöhnliche Ladepause aus. Flöße warten, solange der Stapel noch wächst.

**H3a Zollrecht.** *Eine Anlegestelle verdient ohne Ware, muss aber besetzt und frei von Feinden sein.*
- Alle 45 s kommt ein fremder Kaufmann zur ältesten fertigen, besetzten Anlegestelle und zahlt beim Vorbeikommen **8 Münzen**. Er kommt abwechselnd mit dem Floß (bis 16 Felder oberhalb, treibt weiter) und mit dem Karren (vom nächsten Markt der Karte auf dem kürzesten Weg). Fehlt Strömung oder Weg, kommt immer die andere Art, fehlt beides, niemand. Er gehört keinem Haus und lässt sich nicht angreifen.
- Er kommt nicht, solange ein feindlicher Trupp ab 4 Mann höchstens 5 Felder entfernt steht oder niemand dort arbeitet. Je Haus zählt nur eine Anlegestelle.
- Kommt ein Floß des Gegners auf höchstens 3 Felder heran, gehen 10 % seines Erlöses (abgerundet) an den Inhaber, einmal je Floß. Sie gehen **vom Erlös des Gegners ab**. Mit Geleitrecht ist er frei.
- Grund für fremde Kaufleute: Flöße des Gegners kämen bei vorgeschlagenen Plätzen in 0 von 120 Burgen je Kartengröße vorbei [T].
- Orakel: Die ersten beiden Kaufleute kommen im Abstand von 450 Takten und bringen genau 16 Münzen, gleich viel bei 1 und 30 Feldern Fluss. Mit Feind, ohne Mann oder an der zweiten Anlegestelle 0. Zoll und Resterlös des Gegners ergeben zusammen den vollen Floßpreis.
- **Genauer in Schritt 8, vom Agenten entschieden (Auftrag vom 2026-12-25):** Die Uhr beginnt, sobald die Anlegestelle besetzt und frei ist, und läuft danach im Takt von 450 weiter; wer wegen Feind oder leerem Steg ausbleibt, wird nicht nachgeholt. Es zählt die älteste besetzte Anlegestelle, an anderen steht "Kein Zoll, nur an einem Steg". Der Karren kommt höchstens 40 Felder vorher in Sicht und fährt denselben Weg zurück. Ein See hat keine Strömung, dort kommt immer der Karren. Flöße des Gegners zahlen beim Vorbeifahren, der Inhaber bekommt seinen Teil sofort, dem Gegner fehlt er bei der Ankunft.

**H3b Geleitrecht.** *Ausfuhr über Land, auch ohne Ufer und bei Belagerung.*
- Jeder eigene Markt schickt alle 120 s einen Karren mit 10 oder 20 Stück einer gewählten Ware zum nächsten Markt der Karte, zum Floßpreis. Erlös 600 Takte nach der Abfahrt. Der Karren zieht je 10 Takte ein Feld und bleibt am Ziel stehen, bis er bezahlt ist. Ist der Markt weiter als 60 Felder entfernt (große Karte), wird er unterwegs bezahlt und verschwindet dann; der Erlös hängt nie am Weg. Nahrung fährt nicht mit.
- Eigene Flöße und Karren sind frei von Zoll und fahren trotz Einschließung (K5b). Niemand kann sie angreifen.
- Ohne Weg zum Markt wartet der Karren mit der Ware im Lager.
- Orakel: 20 Holz bringen 16 Münzen nach genau 600 Takten, auch während der Fehde und bei Einschließung. Ein Gegner ohne Geleitrecht schickt bei Einschließung nichts ab.
- **Genauer in Schritt 8, vom Agenten entschieden (Auftrag vom 2026-12-25):** Eine neu gewählte Ware lädt 15 s. Abwählen verkürzt die Pause von 120 s nicht. Der Weg steht bei der Abfahrt fest. Die Ausnahme von der Einschließung ist seit Schritt 9 gebaut und geprüft.

**H4 Wechselstube.** *Bauen, was das Lager nicht hergibt oder nie fassen könnte.*
- Schalter "Fehlendes mit Münzen bezahlen", Vorgabe aus. Ist er an, wird beim Bauen das Fehlende an Holz und Stein bezahlt (Eisen kostet heute kein Bau): aufgerundet `Menge x Wert x 140 / 1000`, je Ware einzeln. Kein Einfluss auf den Marktpreis, kein Markt nötig.
- Gilt für Gebäude, Linien, Tor, Turm, Ausfallpforte und die neuen Bauten. Nicht für Trupps, Gerät und Ausbessern. Vorschau (`can_place`, `plan_line`) und Befehl nutzen dieselbe Rechnung. Der eigene Münzpreis eines Baus kommt dazu, beides zusammen muss da sein.
- **Abbrechen gibt zurück, womit bezahlt wurde:** Je Baustelle und Mauerstück im Bau merkt der Forschungsblock den Münzanteil, bis sie fertig sind. Sonst machte Bauen und Abbrechen aus Münzen beliebig viel Holz und Stein zum festen Preis, ohne Markt, über die Lagergrenze und für Trupps.
- Orakel: 24 Felder Mauer kosten 672 Stein; mit 300 Stein im Lager kosten die fehlenden 372 genau 678 Münzen, mit 677 heißt es `NotEnoughGoods` und nichts ändert sich. Bauen und sofort abbrechen stellt Waren und Münzen genau wieder her.

**H5a Soldverträge.** *Ein Heer ohne Bewohner, Betten und Brot.*
- Ein fertiges Waffenhaus stellt für **120 Münzen** sofort Spießknechte oder Bogenschützen, danach 40 s Ruhe je Haus. Keine Ritter, sonst ersetzt Gold die Eisenwirtschaft.
- Söldner stehen in einer Liste von Soldaten-Ids. Sie sind **keine Bewohner**: An jeder Stelle, die Soldaten von `residents` abzieht oder Gefallene dort bucht, zählen sie nicht. Stellen [P]: `economy.rs` 51 und 758, `construction.rs` 517, `town.rs` 104, `combat.rs` 1409, `war.rs` 192, dazu Entlassen in `reinforce.rs`, `snapshot.rs` 99 (Soldaten in der Anzeige) und der minütliche Bestand von `trade.armed`. Alle fragen dieselben zwei Funktionen: "Soldaten aus dem Volk" (mit Besatzung aus F5a, ohne Söldner) und "alle Soldaten" (Anzeige, Auswertung). Gefallene Söldner zählen bei "Gefallene", drücken aber die Stimmung nicht (`last_loss`). Beim Entlassen gehen sie ohne Erstattung.
- Auffüllen ist gesperrt, sobald ein Söldner im Trupp steht, auch nach dem Zusammenlegen. Zusammenlegen ist erlaubt, gezählt wird je Mann.
- Orakel: Bewohnerzahl und Nahrungsverbrauch bleiben bei Anwerben, Tod, Flucht und Entlassen gleich. Messung bei 120 Münzen: 113 statt 111 (mittel) und 92 statt 86 (schwer) von 120 Siegen, nicht belegt [T].
- **Genauer in Schritt 8, vom Agenten entschieden (Auftrag vom 2026-12-25):** Nur die 120 Münzen, keine Waffen und keine Nahrung. Die Söldner stehen sofort vor dem Haus. Auffüllen antwortet mit dem neuen Grund `HiredMen`. Die Warteschlange des Hauses läuft daneben weiter.

**H5b Markttag.** *Ein selbst gewählter Zeitpunkt für Verkauf und Fest.*
- Kosten 40 Münzen und 20 Nahrung, Dauer 60 s, danach 8 Minuten Ruhe. Braucht einen eigenen fertigen Markt, nicht bei einem Feind näher als 14 Felder.
- Der eigene Verkauf bringt 110 statt 80 %, Preisstufen wirken weiter. Er zählt als Fest (`last_feast`, vorhandene Ursache).
- Das ist der Stand bis Task_19. Dort kommen Händler und Gäste als Ereignis dazu, die Vorschau sagt bis dahin nur, was gilt.
- Orakel: Holz in Ruhe bringt 8 statt 6 Münzen je Los, ab Takt 600 wieder nach der alten Regel. Zweiter Aufruf vor Ablauf der Ruhe: `NotReady`.
- **Genauer in Schritt 8, vom Agenten entschieden (Auftrag vom 2026-12-25):** Ein Markt ohne Feind in der Nähe genügt. Gründe in dieser Folge: `NeedsMarket`, `NotReady`, `EnemyNear`, `NotEnoughGoods`. Er zählt auch ohne Anger als Fest und verschiebt das nächste dort.

### 5.2 Festungsbau

**F1 Bauhütte.** *Mauern heilen in Ruhepausen; der Angreifer muss nachsetzen.*
- Alle 10 s bessert ein Haus an **bis zu drei** Stücken je 40 Lebenspunkte für je 1 Holz oder Stein, über die vorhandene Rechnung von `mend_wall`. Zuerst die Stücke mit dem kleinsten Anteil, dann die kleinste Id. Mit nur einem Stück bräuchten fünf halb zerstörte Mauern rund 25 Minuten, die Stufe wäre kaum zu merken.
- Nicht, wenn ein Feind höchstens 14 Felder vom Stück entfernt ist, danach weniger als 20 der Ware im Lager blieben oder das Stück gefallen ist. Keine Meldung bei Mangel. Freie Bewohner sind **keine** Bedingung, denn die gibt es ab Minute 15 kaum [T].
- Pioniere sind rund viermal so schnell (1600 Punkte in 97 s [T]) und bleiben im Gefecht nötig.
- **Gebaut, vom Agenten entschieden (Auftrag vom 2026-12-25):** Der Hinweis über der Mauertafel sagt, ob die Bauhütte an der gewählten Strecke arbeitet oder warum sie ruht (Feinde zu nahe, Vorrat zu knapp).
- Orakel: Mauer mit 1600 fehlenden Punkten ist nach 40 Schritten (400 s) ganz und hat 40 Stein gekostet. Vier gleich beschädigte: Je Schritt steigen genau drei.

**F2 Fallgatter.** *Das Tor als Falle: hereinlassen, abschneiden.*
- Eigener Befehl, `SET_GATE` bleibt unverändert (`walls_gate.rs:112`). Gilt für jedes eigene fertige Tor, auch das der Palisade, nicht für Ausfallpforten.
- Das Tor steht im selben Takt auf "zu". Wer darunter steht: Eigene rücken auf das nächste freie Feld zur Burgseite, Feinde auf das nächste freie Feld nach außen (Abstand zur Burgmitte, höchstens 3 Felder). Feinde verlieren dabei 50 % ihrer vollen Lebenspunkte (`FALL_PERCENT`). Träger behalten ihre Last. Ist für jemanden kein Feld frei: `Blocked`, nichts geschieht.
- Danach ruht es 20 s. Öffnen geht jederzeit mit dem gewöhnlichen Schalter.
- **Burgfrieden:** Steht ein Feind darunter, gilt `needs_war`, der Befehl wird mit `Truce` abgelehnt. Ohne Feind darunter ist er erlaubt.
- **Gebaut, vom Agenten entschieden (Auftrag vom 2026-12-25):** Ist das Tor schon zu, antwortet der Befehl `UnknownTarget`; in der Ruhezeit mit dem neuen Grund `NotReady`. Feindliche Arbeiter rücken unverletzt hinaus. Die Zahl der hinausgedrängten Feinde bleibt für die 20 s Ruhe im Stand und steht über der Tafel. Auch das Tor der Palisade schlägt sofort zu; ein sichtbares Gatter hat nur das Steintor.
- **Falle:** In der Probe standen eigene Leute nach dem Schließen auf der Krone [T]. Erst versetzen, dann schließen.
- Orakel: 36 Spießknechte ziehen durch ein offenes Tor, drei stehen darunter. Zu im selben Takt, die drei stehen draußen mit 30 von 60 Punkten, keiner ist auf der Krone. Heute dauert es 4,2 s und alle 36 sind drin [T].

**F3a Wassergraben.** *Gerät kommt nur noch über die trockene Torzufahrt.*
- Linie bis 24 Felder, 4 Holz und 2 s je Feld. Höchstens 2 Felder vor einem eigenen Mauerstück jeder Art. Nicht auf Wegen, Wasser, Marktplätzen, bebautem Boden und nicht auf den drei Feldern vor einem Tor oder Burgtor.
- Fußvolk und Reiter kommen hinüber, Laufkosten 22 (Trümmer 20, Krone 14, Tor 10; `BUCKETS` = 64 ließe bis etwa 38 zu [P]). Schirme dürfen hinüber.
- **Leiter und Ramme:** Grabenfelder sind für sie weder Bauplatz noch Standplatz noch Weg. Neuer Grund `MoatStopsGear`. Da Gerät 3 Felder Abstand zu feindlichen Mauern hält (`WALL_GAP` [P]), lässt es sich auch nicht dahinter bauen. Gerät im Bau auf einem neuen Graben: Das Feld bleibt frei.
- Abriss über `DEMOLISH` füllt ihn wieder, die Hälfte des Holzes kommt zurück.
- **Gebaut, vom Agenten entschieden (Auftrag vom 2026-12-25):** Trocken bleiben die drei Felder auf beiden Seiten eines Tors, beim Planen auch vor Toren im Bau; dort und auf Wegen läuft die Linie weiter und kostet nichts. Wird später ein Tor, ein Gebäude oder eine Mauer auf einen fertigen Graben gesetzt, weicht das Wasser dort. `TooFarFromCastle` gilt nicht, die Nähe zur Mauer genügt. Auch Schleuder und Schutzdach lassen sich nicht im Wasser bauen (`NoRoomForGear`). Wer ein Gerät erst holt, darf noch durch das Wasser, mit ihm nicht mehr.
- Orakel: Geschlossener Mauerring mit Graben: Leiter und Ramme werden abgelehnt, ein Spießtrupp kommt an den Mauerfuß. Nur Laufkosten ohne Verbot halten kein Gerät auf [T]. Burg und Märkte bleiben für beide erreichbar.
- Nur geschlossene Ringe prüfen, um offene Reihen fährt das Gerät herum [T].

**F3b Zwinger.** *Eine Vormauer, über die nur die eigenen Leute kommen.*
- Neues Mauerstück "Zwingermauer": 14 Stein, 900 Lebenspunkte, 4 s, 2,5 m hoch, keine Krone. Höchstens 2 Felder vor einem eigenen Steinstück.
- **Eigene Leute steigen hinüber** (Laufkosten 22, wie ein Tor auf "selbsttätig"), Feinde müssen es einreißen. Darin liegt der Unterschied zur Palisade, die heute schon davor stehen darf: Ausfälle sind überall möglich, ohne Tor.
- Leitern brauchen eine Krone, sie taugen also erst nach dem Fall der Vormauer. Pfeile fliegen wie heute über jede Mauer. Feuer schadet ihr nicht. Hieb und Stich wirken wie an Stein (`STONE_HARM`, 32 %).
- Zu ergänzen, weil "Stein" heute "hat Krone" heißt [P]: `is_stone`, `is_plain`, `demolish_wall`, `lets_pass`.
- 900 statt 1200 Punkte, weil mit 1200 kein Verteidiger fiel [T].
- Orakel: Ein eigener Trupp geht geradeaus hinüber, ein feindlicher sucht den Umweg oder bricht durch. Der Computer bricht erst außen, dann innen und steht dazwischen nicht still. Freie Doppelmauern bleiben erlaubt.
- **Gebaut, vom Agenten entschieden (Auftrag vom 2026-12-25):** Im Zwinger gibt es weder Tor noch Turm noch Hurden. Mit hoher Mauer verbindet er sich nicht. In der Anzeige heißt das Stück "Zwinger".

**F4 Hurden.** *Der Mauerfuß wird auch unter dem Schirm tödlich.*
- Aufsatz je eigenes Mauerstück mit Krone, 10 Holz, 8 s. Der Befehl nennt ein Stück und gilt für die ganze gewählte Strecke (`line`): Alles wird sofort bezahlt, gebaut wird ein Stück nach dem anderen, fünf Stücke also 50 Holz und 40 s. Fertige zählen nicht mit. Reicht das Holz nicht für alle: `NotEnoughGoods`. Liste von Stück-Ids wie `craft.posterns`. Er verschwindet mit dem Stück und brennt in Pech nach 20 s ab.
- Wer höchstens 1,5 Felder vor dem Stück steht: Pfeile von dort gehen voll durch Schirm und Schildwall. Steine wirft dort schon 1 Mann statt 3. Steine treffen wie heute zuerst Schirm und Gerät (`drop_load` [P]), Männer erst, wenn keines mehr darunter steht.
- Heute treffen Schützen den Mauerfuß schon ohne Schirm voll (12 von 12 tot in 30 s), unter dem Schirm nur 2 von 12 [T].
- Orakel: Pfeilschaden am Fuß mit und ohne Schirm gleich; 3 Felder entfernt lässt der Schirm weiter 5 % durch.
- **Gebaut, vom Agenten entschieden (Auftrag vom 2026-12-25):** Gebaut wird nur an stehenden Stücken mit Krone, auch an Turm und Tor derselben Strecke. Gründe: `NotFinished` (Baustelle), `NeedsStoneWall` (keine Krone), `NothingToBuild` (alle haben sie). Voll trifft, wer von einem eigenen Stück mit Hurden auf einen Mann höchstens 1,5 Felder vor irgendeinem eigenen Stück mit Hurden schießt. Pech lässt sich auch auf ein Steinstück mit Hurden werfen, Löschen rettet sie. Beim Abreißen kommt das halbe Holz zurück, von noch nicht begonnenen Stücken alles.

**F5a Bergfried.** *Die Burg fällt erst mit ihrer Besatzung; Zeit für Entsatz.*
- Ein Trupp zu Fuß ab 4 Mann, höchstens 3 Felder vom Burgtor, rückt ein. Er verlässt die Karte, gemerkt werden Art, Lebenspunkte, Waffen und Sold. Höchstens eine Besatzung. Sie zählt weiter als Soldaten und Bewohner. Kein Auffüllen, keine Heilung, kein Marktrecht.
- Bei 0 Lebenspunkten bleibt die Burg stehen, weiterer Schaden trifft die Besatzung Mann für Mann, Überschuss geht auf den nächsten über. Mit dem letzten Mann fällt sie. Solange sie bei 0 steht, schießt sie weiter, lagert, liefert und ruft aber niemanden herbei. Ausbessern hebt sie wieder über 0 (nur vor dem Verfall, wie heute).
- Ausrücken geht nur über 0 Lebenspunkten.
- **Verfall** ab Minute 40 trifft auch die Besatzung. Verloren ist, wer 0 Punkte **und** keine Besatzung hat. Diese eine Abfrage ("steht noch") ersetzt die Prüfung auf Lebenspunkte an **allen** Stellen: `sim.rs` 897 und 918, dazu `combat.rs` 473 (`exists`) und 686 (`building_in_sight`). Sonst ließen die Angreifer bei 0 Punkten von der Burg ab, und die Besatzung wäre unbesiegbar. `hurt_building` leitet den Schaden weiter, auch von Pfeilen und Rammen; `harm_done` zählt ihn normal.
- Die Männer verlassen `soldiers`. Jede Rechnung "Bewohner minus Soldaten" muss sie mitzählen (dieselben Stellen wie bei H5a), sonst arbeiten sie nebenher. Marktrechte und Aufgabe beenden die Partie wie bisher.
- Orakel: 12 Spießknechte halten genau 720 weitere Schadenspunkte. Ein angreifender Trupp schlägt nach dem Fall auf 0 ohne neuen Befehl weiter. Freie Bewohner sind vor und nach dem Einrücken gleich viele. Beide Burgen im selben Takt auf 0, eine mit Besatzung: Diese Seite gewinnt. Jede Partie endet durch Verfall spätestens 5 Minuten später als ohne Besatzung (stärkste Besatzung 1040 Punkte, 42 je 10 s).
- **Gebaut, vom Agenten entschieden (Auftrag vom 2026-12-25):** Gemessen wird von der Mitte des Trupps zum Burgtor. Gründe: `SquadBusy` beim Auffüllen, `TooFewMen`, `NotNearCastle`, `OnlyOne`, beim Ausrücken `NotReady` bei 0 Punkten und `NoRoomForFormation`. Der Trupp behält Nummer, Formation, Moral und Männer. In der Welt brennen auf dem Bergfried zwei Wachfeuer; die Fahne weht dort immer.

**F5b Vorwerk.** *Ein eigener Stützpunkt ohne Lagerhaus.*
- Ein eigener Trupp zu Fuß, höchstens 4 Felder entfernt, baut 2 x 2 Mauerstücke mit gemeinsamer Krone als einen Auftrag: 120 Stein, 30 Holz, 25 s. Platz für 16 Mann. Einer je Haus.
- Mindestens 14 Felder zu jedem Markt (sonst hielte es das Marktrecht unangreifbar), 20 zur feindlichen Burg, kein Feind in 10 Feldern. Keine Baureichweite nötig, es gibt auch keine.
- Ausbessern, Pech, Leitern, Rammen wie bei jeder Mauer. Der Ring des Computers (`begun_ring`) überspringt Stücke eines Vorwerks.
- Orakel: Bogenschützen (10) besetzen es; ein Spießtrupp allein scheitert daran [T]. Jeder Markt bleibt für beide Seiten einnehmbar.
- **Gebaut, vom Agenten entschieden (Auftrag vom 2026-12-25):** Gebaut wird nur, solange der eigene Trupp zu Fuß höchstens 4 Felder entfernt ist, nicht flieht und nicht kämpft. Ohne Tore und Türme. Reihenfolge der Gründe: `UnknownTarget` (Reiter), `OnlyOne`, Boden, `TooFarAway`, `TooNearMarket`, `TooNearFoe`, `EnemyNear`, `Unreachable`, `NotEnoughGoods`. Der Abstand zu Märkten gilt auch ohne Häuser. Abreißen gibt die Hälfte des noch stehenden Anteils zurück. Steht jemand auf dem letzten Platz und bleibt ein Stück darum offen, kommt nur dessen Viertel ganz zurück.

### 5.3 Kriegskunst

**K1 Schmiedekunst.** *Eisen in Werkzeug und Waffen, dazu Schildknechte und Reiter.*
- Einzige Sperre im Spiel: `check_place` lehnt die Schmiede mit `NotResearched` ab, vor Boden und Waren. Vorschau und Befehl nennen denselben Grund. `train` bleibt unverändert, dort fehlt die Schmiede von selbst. Stehende Schmieden arbeiten weiter.
- Preis dafür: Wer ganz ohne Schmiede bleibt, verliert gegen eine Seite mit Schmiede 60 % (mittel) bis 67 % (schwer) [T]. Deshalb forscht der Computer sie zuerst.
- Orakel: Schmiede vorher abgelehnt, danach gebaut; ohne Marke immer erlaubt.

**K2 Marschordnung.** *Zangenangriff aus verschiedenen Richtungen mit einem Befehl.*
- Heute gehen Trupps schon im gleichen Schritt, wenn sie höchstens 15 Schritte auseinander starten (`pace_together` [P]). Mit der Stufe entfällt diese Grenze: Trupps mit gemeinsamem Befehl kommen auch von verschiedenen Orten zugleich an, das Tempo folgt dem Verhältnis der Restwege, mindestens ein Fünftel.
- Wer kämpft oder flieht, zählt nicht mit. Beim Addieren von `FAR` (`u32::MAX`) auf Überlauf achten [T].
- Orakel: Reiter und Schildknechte, 25 und 40 Felder versetzt, kommen höchstens 20 Takte auseinander an. Heute sind es 478 und 559 Takte [T].
- **Gebaut in Schritt 6:** 3 und 13 Takte Abstand, ohne die Stufe über 400. Beim Angriff zählt der Weg nur bis zum Beginn des Kampfes (Nahkampf oder Schussweite), sonst kämen Schützen und Fußvolk ungleich an. Zange aus drei Richtungen: Ankunft nach 514, 438 und 507 Takten, ohne die Stufe 495, 123 und 496 (vom Agenten entschieden (Auftrag vom 2026-12-25)).

**K3a Lanzenangriff.** *Reiter holen die Schützen hinter der Front.*
- Ritter zu Pferd im Keil mit ausdrücklichem Angriff auf einen Trupp, nach 4 Feldern Anlauf und 8 s ohne Kampf: 3 s lang tauschen sie mit feindlichem Fußvolk den Platz und schlagen nur nach dem befohlenen Trupp. Kein Schadensbonus.
- Nicht durch einen Schildwall, nicht durch gesetzte Spieße (K3b), nicht durch Mauern.
- Orakel: 3 Reitertrupps sind bei den Bogenschützen hinter 3 Spießtrupps nach rund 9 s statt 16 s [T]. Niemand steht auf fremdem Platz, in Mauer oder Wasser.
- **Gebaut in Schritt 6:** 83 statt 158 Takte. Der Angriff beginnt, wenn nach dem Anlauf feindliches Fußvolk eines anderen Trupps höchstens 1,5 Felder voraus steht. Vor jedem Platztausch wartet der Reiter einen Takt. Pfeile während des Anlaufs brechen ihn nicht ab, ein eigener Hieb schon. Derselbe Befehl noch einmal verlängert nichts. Durch Reiter geht es nicht (vom Agenten entschieden (Auftrag vom 2026-12-25)).

**K3b Spießwall.** *Stehende Spießknechte sperren Reitern den Weg.*
- Spießknechte auf "Halten" setzen die Spieße. Feindliche Reiter kommen höchstens 1,5 Felder vor ihrer Front (180 Grad) nur mit einem Fünftel Tempo voran, ein Durchbruch endet dort.
- Nicht auf dem Marsch, nicht von hinten.
- Orakel: 3 Reitertrupps, nach 25 s haben die Schützen dahinter noch rund 40 % Leben statt 0 [T, rundum gemessen]. Von hinten kein Unterschied zu heute.
- **Berichtigt in Schritt 6:** Die 40 % hängen von der Aufstellung ab. Schützen 5 Felder hinter den Spießen, 6 Startwerte: Reiter in Linie lassen rund 81 % übrig, im Keil rund 36 %, ohne die Stufe höchstens 10 %. Stehen die Schützen nur 4 Felder dahinter, hauen Reiter im Keil die Front nieder und der Spießwall verzögert nur (0 % nach rund 28 s). Gebremst wird nur, wer sich auf die Spieße zubewegt, nicht im Burgfrieden und nicht von Spießknechten auf Mauern (vom Agenten entschieden (Auftrag vom 2026-12-25)).

**K4 Feldlager.** *Die Front bekommt eine eigene Zuflucht.*
- Ein Trupp zu Fuß schlägt höchstens 4 Felder entfernt ein Lager auf (mit Vorschau wie das Vorwerk, denn auf dem Platz des Trupps selbst wäre der Boden besetzt): 40 Holz, 20 s, 400 Lebenspunkte, 2 x 2 Felder, eines je Haus. Mindestens 18 Felder zur feindlichen Burgmitte, kein Feind in 10 Feldern. `Kind::Camp` (Kennung 23), nicht über `BUILD` baubar. Boden wie bei jedem Gebäude (`check_ground`), nicht auf Marktplätzen (`is_on_market`), Wege bleiben offen (`leaves_ways_open`); so gehen Angriff, Brand, Abriss und Anzeige über vorhandene Wege.
- Rückzug, Flucht, Heilung und Moral nutzen die nähere Zuflucht. Steht ein Feind ab 4 Mann in 7 Feldern um das Lager, gilt die Burg. Fällt das Lager während der Flucht, geht es zur Burg weiter.
- **Kein Auffüllen, keine Ausbildung, keine Baureichweite.**
- Orakel: Der Trupp zieht sich zum Lager zurück und erholt sich dort mit den Werten der Burg. Heute kostet ein Rückzug auf 128 Feldern gut 2 Minuten Weg [T].
- **Genauer in Schritt 9, vom Agenten entschieden (Auftrag vom 2026-12-25):** Der Trupp baut, solange ein Mann höchstens 4 Felder entfernt steht; sonst ruht der Bau. Reiter dürfen es nicht (`UnknownTarget`), der Knopf fehlt ihnen. Gründe in dieser Folge: `OnlyOne`, Boden, `TooFarAway`, `TooNearFoe`, `EnemyNear`, `Unreachable`, `NotEnoughGoods`. Sicher und heilend ist der Umkreis von 6 Feldern. Die Wechselstube gilt auch hier. Die Vorschau beginnt auf dem ersten freien von acht Plätzen neben dem Trupp.

**K5a Rüstmeister.** *Ein bedrängter Bau wird mit dem ganzen Heer fertig.*
- Heute bauen Pioniere im Gefecht weiter, sterben aber dabei [T]. Mit der Stufe zählt jeder eigene Trupp zu Fuß in `HANDS` (2,5 Felder) als Hand mit, auch während er kämpft. Mindestens ein lebender Pionier muss dabei sein. Höchstens 24 Hände.
- Beginnen, tragen und bedienen dürfen weiter nur die, die es heute dürfen.
- Orakel: Ramme (4500 Mann-Takte) mit 10 Pionieren und 12 Spießknechten nach 205 statt 450 Takten. Ohne Pionier kein Fortschritt. Ohne die Stufe zählt der Begleittrupp nicht.
- **Genauer in Schritt 9, vom Agenten entschieden (Auftrag vom 2026-12-25):** Es zählen Männer, nicht Trupps, auch Söldner. Wer flieht oder auf einer Mauer steht, zählt nicht. Die Gerätetafel nennt die Hände am Bauplatz.

**K5b Einschließung.** *Aushungern statt Stürmen.*
- Umstellt ist eine Burg, wenn 5 s lang in allen vier Vierteln (Diagonalen durch die Burgmitte) höchstens 18 Felder entfernt ein nicht fliehender Trupp ab 4 Mann steht. Es endet sofort, wenn ein Viertel frei ist. Nicht im Burgfrieden.
- Dann nimmt kein Lager in diesen 18 Feldern Waren an, die Burg liefert nichts, der Markt verkauft dem Umstellten nichts, Flöße und Karren legen nicht ab (Ausnahme Geleitrecht). Träger behalten ihre Last oder gehen zu einem Lagerhaus außerhalb.
- Orakel: drei Viertel reichen nicht. Warenbuch geht auf. In der Probe (alle Lager gesperrt, 8 Trupps, 3 Minuten) sank der Zugang an Holz von 105 auf 41, an Nahrung von 96 auf 28 [T]. Mit offenen Außenlagern ist die Wirkung kleiner und **nachzumessen**; bleibt sie unter einem Drittel, zählen auch Lagerhäuser außerhalb.
- **Gemessen in Schritt 9** (`research_siege_effect.rs`, 4 Startwerte, Holz und Nahrung in 3 Minuten): ohne Außenlager 2037 auf 0, mit einem 2159 auf 267 (-88 %), mit zweien 2205 auf 346 (-84 %). Das ist weit über einem Drittel, Außenlager bleiben offen. **Berichtigt in Schritt 12:** Die Trupps liefen dabei von ihrer Seite weg und fingen Träger ab. Stehen sie auf "Halten", fehlen nur 30 und 22 %, siehe Abschnitt 18.
- **Genauer in Schritt 9, vom Agenten entschieden (Auftrag vom 2026-12-25):** Der Markt kauft dem Umstellten weiter ab. Träger ohne offenes Lager warten mit ihrer Last und suchen jede Sekunde neu. Vorhandene Waren bleiben nutzbar. Die Einschließung gilt nur, wenn das Haus der Belagerer die Stufe kennt. Karren mit Geleitrecht zahlen auch im Ring nach genau 600 Takten (`a_cart_pays_after_a_minute_through_the_ring`).

## 6. Schnittstelle und Spielstand

### 6.1 Befehle

Letzte Nummer heute ist 34 [P]. Alle laufen durch `execute`, für Spieler und Computer gleich.

| Nr. | Befehl | a, b, c, d |
|---|---|---|
| 35 | `RESEARCH` | Kennung |
| 36 | `PRESET` | Ware, 0 aus / 1 kaufen / 2 verkaufen, Preisstand, Bestand |
| 37 | `STAPLE` | Anlegestelle, zweite Ware oder -1, Rest |
| 38 | `CART` | Markt, Ware oder -1, Rest |
| 39 | `EXCHANGE` | 0 oder 1 |
| 40 | `HIRE` | Waffenhaus, Art |
| 41 | `MARKET_DAY` | – |
| 42 | `DROP_GATE` | Mauerstück |
| 43 | `BUILD_MOAT` | von, bis |
| 44 | `BUILD_OUTWALL` | von, bis |
| 45 | `BUILD_HOARDING` | Mauerstück, gilt für seine Strecke |
| 46 | `GARRISON` | Trupp, 1 ein / 0 aus |
| 47 | `BUILD_OUTWORK` | Trupp, Feld |
| 48 | `BUILD_CAMP` | Trupp, Feld |

Ohne eigenen Befehl wirken F1, K1, K2, K3a, K3b, K5a, K5b und H3a. Befehle mit Schaden oder Angriffscharakter achten den Burgfrieden (`needs_war`): Das betrifft `DROP_GATE`, wenn ein Feind darunter steht. K5b prüft ihn in der Regel.

**Gründe** hinter `Truce`, in TypeScript als `RESEARCH_REASONS`: `NotResearched`, `NeedsScriptorium`, `ResearchRunning`, `EarlierStep`, `Excluded`, `AlreadyKnown`, `NotReady` (Ruhezeit), `EnemyNear`, `NeedsOwnWall`, `MoatStopsGear`, `TooNearMarket`, `TooNearFoe`, `OnlyOne`. Seit Schritt 8 steht `HiredMen` hinter den bis dahin gebauten, seit Schritt 9 `TooNearFoe`, `OnlyOne` und `Encircled`; jeder Schritt hängt seine Gründe hinten an.
**Ereignisse** hinter dem Fehdebrief als `RESEARCH_EVENTS`: `ResearchDone`, `ResearchHalted` (30 s ohne Schreiber), `EncirclementBegins`, `EncirclementEnds`, `KeepHolds`, `MarketDayOver`.

### 6.2 Spielstand

- **Marke:** ein Wort mit dem Wert 1 **vor** `map_sum`, nur mit Forschung geschrieben. Der eigene Leser erkennt sie an der Zahl der übrigen Wörter (`Reader::left`), jeder andere Wert ist beschädigt. `map_sum` bleibt das letzte Wort (`save_prove.rs`), `FORMAT` bleibt 1. `docs/architecture.md` nennt `FORMAT` erhöhen als Regel bei Änderungen an `Setup`; dort die Ausnahme "bedingt angehängt, alte Stände wortgleich" eintragen.
- **Forschungsblock** hinter `Rights` im Abschnitt der Spieler. Er beginnt mit -1, leer schreibt er nichts. `Rights` beginnt immer mit 0 oder 1 [P] und muss beim Lesen "nichts mehr da **oder** nächstes Wort negativ" als leer nehmen.
- **`Lineup` bleibt bei drei Feldern:** `house_balance.rs` baut es ohne `..Default`. Neuer Weg: `Sim::with_research(land, seed, lineup)`. `prove`, `load` und "Noch eine Partie" reichen die Marke weiter, Nachspielen von Hand geht mit `replay_with_research` (`replay_with` bleibt, wie bestehende Tests es aufrufen); `on_map` bekommt sie als Argument.
- **`Memory.rests`** bleibt auf die ersten 22 Arten fest. Sonst sind alle alten Stände mit Computer unlesbar (27 von 27 [T]). Die Ruhezeit der Schreibstube steht im Forschungsblock (`desk_rests`, zwei Wörter am Ende, nur wenn eine Suche scheiterte). Weitere neue Arten baut er nicht über `BUILD`.
- **`Kind::ALL` bleibt bei 22 Arten**, die neuen stehen nur in einer zweiten Liste (Name frei, etwa `EVERY`), die `from_id`, Laden und die Bedarfsliste des Computers (`count`) nutzen. Mit 24 Arten in `Kind::ALL` fallen drei bestehende Tests: `land_size` (`a_place_is_found_whenever_there_is_one`), `town` (`impossible_memories_are_refused`) und `trade_layout` (`definitions`). Mit zwei Listen, bedingter Marke und Block laufen `land_size`, `town`, `trade_layout`, `steward`, `save`, `save_prove`, `save_checks`, `layout` und `determinism` in der Kopie grün [T].
- `setup_words` bleibt bei 6 Wörtern, die Marke bekommt einen eigenen Export.
- `is_consistent` prüft den Block: keine zwei Alternativen, keine Stufe ohne Vorstufe, Rest von 1 bis Dauer x 2, keine Schmiede ohne Schmiedekunst, Ids vorhanden, Ruhezeiten nicht länger als möglich.

### 6.3 Exporte und TypeScript

- `sim_new_research(seed, level, size, seats, house, foe)` neben `sim_new_houses`; `sim_research_definitions()` und `sim_research()` (Stand des Spielers, Gründe je Stufe, Zustände der Stufen). Keine neuen Spalten in vorhandenen Puffern (`layout.rs`, `trade_layout.rs` legen die Länge fest); Definitionen der neuen Gebäude stehen im eigenen Puffer (`sim_research_definitions`), nicht in `works_definition_words`; die Zahl der Arten steht im Kopf, das Feldlager kommt erst mit K4 dazu. `sim_has_research()` nennt die Marke.
- **Berichtigt in Schritt 5:** Vormerke, Schalter, Stapel und Münzanteile stehen im eigenen Puffer `sim_trade_rights`, nicht in `sim_research`, dessen Länge Tests festlegen. Im Zustand ist es das Feld `tradeRights` neben `research`.
- **Ergänzt in Schritt 6:** Gesetzte Spieße, Anlauf und Lanzenangriff stehen im Puffer `sim_field_craft`, im Zustand als `fieldCraft`. Laufende Angriffe liegen im Teilblock -3 des Forschungsblocks.
- **Ergänzt in Schritt 8:** Zoll, Karren, Söldner und Markttag stehen im Puffer `sim_commerce`, im Zustand als `commerce`, im Spielstand im Teilblock -5.
- **Ergänzt in Schritt 9:** Ring, Lager und Hände am Bauplatz stehen im Puffer `sim_campaign`, im Zustand als `campaign`; der Beginn der Einschließung liegt im Teilblock -6. **Abweichung:** Die Werte des Feldlagers stehen ebenfalls dort und nicht in `sim_research_definitions`, denn committete Tests legen die Zahl der Arten dort auf eine fest.
- `client.start({ ..., research?: boolean })`, Vorgabe aus. Nur die Startseite schaltet ein.
- Zustand mit optionalem Feld `research` wie `rights`. Die Stufen des Gegners stehen erst nach dem Ende darin.
- Neue Gebäude, Linien und Mauerteile in eigene Listen (`RESEARCH_BUILDINGS`, `RESEARCH_LINES`, `RESEARCH_WALL_PARTS`) hinter den alten.

## 7. Computer

**Regel:** Je Denkschritt höchstens ein Forschungsbefehl. Nur ohne Notlage und nur, wenn nach dem Kauf 40 Münzen bleiben. Die Reihenfolge steht fest je Haus und Stufe, ohne Zug aus dem Zufall. Er kennt die Forschung des Spielers nicht.

**Gebaut in Schritt 11** (vom Agenten entschieden, Auftrag vom 2026-12-25). Die Spalte "leicht" ist **nicht** gebaut: `the_easy_one_studies_nothing_and_builds_no_desk` in `research_opponent.rs` verlangt, dass "leicht" nichts erforscht. Sie braucht eine Freigabe; K3b entfällt bis dahin.

| Haus | mittel und schwer | leicht (offen) |
|---|---|---|
| Garbenau | K1, H1, H2, H3b, H4, H5b | H1, H2, H3b |
| Binsenfurt | K1, H1, H2, H3a, H4, H5a | H1, H2, H3a |
| Quendelstein | K1, F1, F2, F3a, H1, H2, H3b | F1, F2, F3a |
| Sturmhut | K1, K2, K3a, K4, H1, H2, H3a | K1, K2, K3b |

- **Nur Brauchbares:** Handelsstufen überspringt er ohne eigenen Markt, Festungsstufen ohne eigenes Tor, und nimmt so lange die nächste brauchbare. Ohne diese Regel zahlte er für Stufen, die bei ihm nichts bewirken. Ist als Nächstes eine Handelsstufe dran, baut er einen Markt. Ohne das erreichte Binsenfurt auf "mittel" in 0 von 8 Partien eine Handelsstufe, danach in 12 von 12.
- **Berichtigt beim Bau:** Mit Markttag und einem Lager ab 260 Plätzen sind alle Reste 250 statt 150, sonst käme nie genug für einen Markttag zusammen. Söldner nur als Schützen oder Spießknechte und nur, wenn 40 Münzen bleiben. Der Graben entsteht in Stücken zu höchstens 5 Feldern. Sein Tor ist aus Holz, darum hat die Welt dafür ein eigenes Gatter. Das Fallgatter fällt bei ihm selten: Selbsttätige Tore lassen Feinde nicht ein, und er stellt seines nie auf "Offen". In den 48 Partien der Zählung unten fiel es nie.
- **Gezählt** (1809000 bis 1809005, je Haus 12 Partien, mittel / schwer): Karren Garbenau 61 / 116, Quendelstein 38 / 60; Anlegestellen in allen Häusern; Söldnertrupps Binsenfurt 29 / 14; Lanzenangriffe Sturmhut 2 / 13; Feldlager Sturmhut 0 / 2; Grabenfelder Quendelstein 220 / 222; Markttage Garbenau 1 / 1. Lager und Markttag kommen also spät und selten. Die Reihenfolge ist durch `research_opponent.rs` festgeschrieben und blieb in Schritt 12 unverändert. **Nachgezählt nach dem Einstellen** (1813000 bis 1813005, schwer): Söldnertrupps Binsenfurt 7, Lanzenangriffe Sturmhut 4, Feldlager erforscht in 4 von 12 Partien, aufgeschlagen in keiner.
- **Schreibstube:** `needs` Stufe 43 (nach Schenke, Waffenhaus, Markt und erster Eisenmine), neuer Zweck `Why::Study`. Geplant war 41, Grund der Änderung: Abschnitt 17. Auf "mittel" soll K1 im Median vor Minute 11 fertig sein. Heute beginnt die Schmiede dort bei 14:15, auf "schwer" bei 12:48 [T].
- **Gesperrte Schmiede:** `answer` nennt vor K1 keine Truppe, die eine Schmiede braucht; `for_answer` und `missing_for_answer` folgen daraus, ebenso das Zurückhalten von Eisen. Sonst spart er auf ein verbotenes Bauwerk und rüstet nicht.
- **Was er mit den Stufen tut:**
  - H1: merkt Holz und Stein zum Verkauf vor statt der Regel ab 210. H2, H3a: baut eine Anlegestelle (Stufe 47), lädt Holz und Stein mit Rest 150.
  - H3b: Karren mit derselben Regel, Markt nötig. Auf "mittel" will er dann einen Rittertrupp mehr (Schritt 12, Abschnitt 18).
  - H4: schaltet nur ein, wenn genau das nächste Ziel bezahlt wird und 60 Münzen bleiben, danach wieder aus.
  - H5a: wirbt an, wenn er höchstens noch einen Trupp hat und kein Söldnertrupp steht (berichtigt in Schritt 12, vorher sobald ihm nach Plan Trupps, aber Leute fehlten). H5b: ruft aus, wenn 100 Holz **und** 100 Stein über dem Rest liegen oder 30 Tuch, und verkauft sie in dieser Minute. Mit 100 Holz allein bringt der Markttag 23, mit 100 Stein 40 Münzen mehr, er kostet aber 40 Münzen und 20 Nahrung [T, gerechnet].
  - F1 wirkt von selbst. F2: lässt fallen, wenn ein Feind im offenen Tor steht. F3a: zieht den Graben ein Feld vor seinem Palisadenring, Tor frei, erst wenn der Ring steht, mit 60 Holz Rücklage, keine einzelnen Felder. Ohne 10 freie Felder in Reihen ab 3 lernt er den ganzen Weg nicht (Abschnitt 19).
  - K2 wirkt über `gather_campaign`. K3a: Sturmhut bildet mit Schmiede und Kornfeld jeden achten Trupp zu Pferd (berichtigt in Schritt 12, vorher jeden vierten) und befiehlt sie im Keil auf Schützen. K3b war nur für "leicht" geplant (Spießknechte daheim halten, wenn Reiter näher als 8 Felder sind) und ist **nicht gebaut**, siehe oben. K4: schlägt das Lager am Sammelpunkt auf.
- **Nicht für ihn:** K3b (nur mit "leicht"), F3b, F4 (er baut nie Stein, 0 von 288 Partien [T]), F5a und F5b (setzen F4 voraus), K5a (baut kein Gerät), K5b (hat selten vier Trupps übrig). Sie bleiben dem Spieler. Als **Gegner** muss er mit allen zurechtkommen: Zwinger und Vorwerk (Bresche suchen, nicht stehen bleiben), Besatzung (weiter auf die Burg schlagen), Einschließung (schwächstes erreichbares Viertel angreifen, aber nur, solange niemand die Burg bestürmt, Abschnitt 19).
- Fremde Gräben, Hurden und Lager liest er nur über `sight.rs`.

## 8. Bedienung und Texte

### 8.1 Fenster (Z8, Tafel `DeskResearch`)

Aufbau, Tastatur und Zustände wie `SCREENS.md` 3.3 und `CONTROLS.md` 2.2 und 2.6. Eigenes Feld im `Match`, **nicht** `dialog`: Das ergäbe Z7 und hielte die Zeit an [T]. Rangfolge Z9, Z7, Z8, übrige. Die Prüfungen auf `Z7 || Z9` in `app.ts` und `world-input.ts` um Z8 ergänzen.

- Knopf "Forschung" unten links neben "Bauen", nur in Partien mit Forschung. In Z2 und Z3 gesperrt: "Beende zuerst den Bau."
- Die Vorschau zeigt den Text aus 3.1, darunter "So geht es" (8.3), Preis, Dauer, "Danach bleiben dir … Münzen", bei 3 und 5 die Warnung zum Verzicht.
- Läuft eine Forschung: "Läuft, noch 1:40". Mit einem Schreiber die doppelte Restzeit und "Es fehlt ein Schreiber.", ohne "Ruht: Niemand schreibt."

**Taste N ohne Änderung an `KEY_IDS`:** Der Test verlangt 30 Aktionen und genau so viele Zeilen (`ui-settings.test.ts:131`). Deshalb eine zweite Liste `RESEARCH_KEY_IDS = ["research"]`, die `bindings.ts`, `keys.ts` und `settings-window.ts` nur bekommen, wenn `app.ts` sie anbietet. Hat der Spieler N schon vergeben, steht "Forschung" auf "Keine". Die Zeile steht unter "Karte" nach der Übersichtskarte: In "Partie" ragte sie bei 1280 x 720 und 1440 x 900 aus dem Fenster (`settings-tabs.spec.ts`).

**Berichtigt nach der Gegenprüfung vom 31.12.2026** (vom Agenten entschieden, Auftrag vom 2026-12-25): Der Fehdebrief öffnet sich nicht über der Forschung, seine Lasche mit der Frist steht neben dem Titel, dazu eine Meldung. Gehaltene Eingabe zählt als ein Druck. Die Zeile „Forschung“ steht immer in den Einstellungen, weil diese für alle Partien gelten. Passen drei Gruppen und „Forschung“ nicht nebeneinander, bricht die untere Leiste um.

**Noch nicht gebaute Stufen** (seit Schritt 4): `BUILT_ADVANCES` in `ui/research.ts`. Was dort fehlt, steht auf "Kommt noch" und lässt sich nicht beginnen. Jeder Schritt 5 bis 10 trägt seine Stufen ein. Seit dem 2027-01-01 sind alle 21 eingetragen.

### 8.2 Bedienung der Stufen

| Stufe | Ort |
|---|---|
| H1 | Marktfenster, Spalte "Vormerken": Kaufen, Verkaufen, Aus; Preis in Münzen, Bestand |
| H2 | Tafel der Anlegestelle, zweite Ware mit Rest, "Im Stapel: 20 Holz, 10 Tuch" |
| H3a | Tafel der Anlegestelle: "Zoll: 8 Münzen je Kaufmann" oder der Grund, warum keiner kommt |
| H3b | Tafel des Markts: Karren, Ware und Rest wie bei der Anlegestelle |
| H4 | Schalter in der Bauleiste, Summe in der Vorschau: "dazu 30 Münzen für 16 Stein" |
| H5a | Tafel des Waffenhauses, "Für Sold anwerben" |
| H5b | Tafel des Markts, "Markttag ausrufen" |
| F2 | Tafel des Tors, "Fallgatter", daneben Ruhezeit |
| F3a, F3b | Kacheln "Wassergraben" und "Zwinger" unter "Verteidigung", ziehen wie eine Mauer |
| F4 | Tafel des Mauerstücks, "Hurden bauen" |
| F5a | Trupptafel, "In den Bergfried", nahe der Burg; Burgtafel, "Ausrücken" |
| F5b, K4 | Trupptafel, "Vorwerk bauen" und "Lager aufschlagen", beide mit Vorschau |
| K1 | Kachel "Schmiede", vorher gesperrt: "Noch nicht erforscht" |

Gesperrt sichtbar ist nur die Schmiede, alle anderen Bedienteile erscheinen mit der Stufe. Die Schreibstube steht nur in Partien mit Forschung in der Bauleiste, weil `ui-works-bar.test.ts` 22 Kacheln verlangt. Keine neuen Tasten außer N.

**Einführung:** Der Rat nach dem ersten Trupp führt in Partien mit Forschung zu "Baue eine Schreibstube" und dann zu "Erforsche die Schmiedekunst", statt gleich zur Schmiede. Beides ist Rat, kein gezählter Schritt; der Rat zur Schmiede kommt nach der Schmiedekunst.

### 8.3 Zeile "So geht es"

| Stufe | Text |
|---|---|
| H1 | „Lege im Marktfenster je Ware Preis und Bestand fest.“ |
| H2 | „Wähle an der Anlegestelle zwei Waren. Zwei Flöße legen zugleich ab.“ |
| H3a | „Fremde Kaufleute ziehen vorbei, solange dort jemand arbeitet und kein Feind in der Nähe steht.“ |
| H3b | „Dein Markt schickt nun auch Karren über Land. Zoll und Einschließung halten sie nicht auf.“ |
| H4 | „Schalte es beim Bauen ein. Die Vorschau nennt den Preis.“ |
| H5a | „Söldner wohnen und essen nicht bei dir. Auffüllen lassen sie sich nicht.“ |
| H5b | „Eine Minute lang bringt dein Verkauf mehr, und dein Volk feiert.“ |
| F1 | „Das kostet Holz oder Stein und ruht, solange Feinde nahe sind.“ |
| F2 | „Wähle das Tor. Feinde darunter werden verletzt und hinausgedrängt.“ |
| F3a | „Ziehe ihn dicht vor deine Mauer. Die Zufahrt zum Tor bleibt trocken.“ |
| F3b | „Deine Leute steigen hinüber, Feinde müssen sie einreißen.“ |
| F4 | „Dort schützen weder Schirm noch Schildwall, und ein Mann genügt für die Steine.“ |
| F5a | „Schicke einen Trupp zu Fuß hinein. Die Burg fällt erst mit seinem letzten Mann.“ |
| F5b | „Ein Trupp vor Ort baut ihn. Halte Abstand zu Märkten und Burgen.“ |
| K1 | „Mit Schmiede bildest du auch Schildknechte aus, mit Kornfeld dazu Ritter zu Pferd.“ |
| K2 | „Das gilt nun auch, wenn sie von verschiedenen Orten aufbrechen.“ |
| K3a | „Sie brauchen Anlauf und einen Angriffsbefehl. Schildwälle halten stand.“ |
| K3b | „Befiehl „Halten“. Von hinten bleiben sie verwundbar.“ |
| K4 | „Ein Trupp zu Fuß schlägt es auf. Hier heilen Verwundete, neue Männer kommen nicht.“ |
| K5a | „Jeder Trupp zu Fuß in der Nähe packt mit an.“ |
| K5b | „Stelle auf allen vier Seiten einen Trupp auf. Ein freies Viertel hebt sie auf. Lager außerhalb nehmen weiter Waren an.“ (letzter Satz ergänzt in Schritt 12, weil mit Außenlagern noch 18 bis 78 % ankommen; vom Agenten entschieden, Auftrag vom 2026-12-25) |

**Meldungen:** „Das Zollrecht ist erforscht.“ / „In der Schreibstube schreibt niemand.“ / „Sturmhut hat deine Burg eingeschlossen.“ / „Der Weg zu deiner Burg ist wieder frei.“ / „Die Besatzung hält den Bergfried.“ / „Der Markttag ist vorbei.“
**Neue Gründe:** „Noch nicht erforscht.“ / „Noch 12 Sekunden.“ / „Feinde sind zu nahe.“ / „Nur dicht vor deiner Mauer.“ / „Gerät kommt nicht über den Graben.“ / „Zu nah an einem Markt.“ / „Zu nah an der feindlichen Burg.“ / „Davon gibt es nur eines.“ Die übrigen stehen in `SCREENS.md` 3.3.

## 9. Auswertung

Bei 1280 x 720 sind noch 12,8 px frei, eine Zeile braucht 28 [T]. In Partien mit Forschung ersetzt **„Erforschte Stufen“** die Zeile „Gebäude am Ende“, an derselben Stelle vor „Marktrechte am Ende“. Es bleiben sechs Zeilen und 0 px verdeckt. Ohne Forschung bleibt die Tabelle, wie sie ist (`end-panel.spec.ts`, `ui-end-rights.test.ts:132`). Ein neuer Browser-Test prüft den Platz **mit** Forschung.

## 10. Darstellung in der Welt

| Bau | Umsetzung |
|---|---|
| Schreibstube | eigenes Modell: steinernes Erdgeschoss, Fachwerk, Pultfenster, Schild mit Federkiel; mindestens 3 Brandstellen und eigener Umriss, wie `world-works.test.ts` es für andere verlangt |
| Kaufleute, Karren | Floß- und Ochsenkarrenmodell sind da (`raft-models.ts`, `scenery-models.ts`), graue Plane statt Hausfarbe |
| Zwei Flöße | zweites mit einer Floßlänge Abstand gezeichnet, Simulation bleibt gleich |
| Stapel, Markttag | Kisten und Ballen am Steg; vier Stangen mit Tüchern, Wimpelschnüre zum Kreuz und ein weiterer Stand am Markt, in Hausfarbe |
| Bauhütte | vorhandenes Gerüst, es erscheint bei steigenden Punkten schon |
| Fallgatter | vorhandenes Gatter, schnelle Fallbewegung (0,3 s) und Staub, nur am eigenen Tor; ein fremdes springt auf "zu" |
| Graben | flaches Wasserband zwischen niedrigen Erdrändern, Gelände bleibt; Schilf am Rand; im Bau Pflöcke, Schnur und Erde wie beim Weg |
| Zwingermauer, Hurden | aus Bausteinen in `wall-models.ts` (`course`, `battlement`; `railing`) |
| Bergfried | Fahne oben (weht immer), mit Besatzung zwei Wachfeuer auf den Zinnen, Burg mit 0 Punkten beschädigt mit stehendem Turm |
| Vorwerk | Krone über 2 x 2 gibt es (`floor`), dazu Turmecken und Fahne |
| Feldlager | drei Zelte mit Band in Hausfarbe, Feuerstelle mit Kessel und Rauch, Banner; kein Gerüst |
| Einschließung, Rüstmeister | keine eigenen Modelle: Die Trupps vor der Burg und am Gerät sind das Bild, Hinweise und Tafeln nennen den Stand |

Alle neuen Modelle in `warm-up.ts`. Fabelwesen und Schmuck ohne Zweck kommen nicht vor. Nach dem Bau die Bildzeit in einer gewachsenen Partie messen, auf der Intel UHD ist kein Spielraum.

## 11. Messplan

Kriterium: Kein Weg gewinnt im KI-Vergleich mehr als 60 %.

1. **Wege gegeneinander**, `tests/sim/research_balance.rs`, `#[ignore]`-Bericht `ways`. Ein nur für Messungen gedachter Eingang legt je Seite den Weg fest: "Handel" = K1, H1 bis H5; "Festungsbau" = K1, F1 bis F3a; "Kriegskunst" = K1 bis K4. Danach forscht die Seite nichts mehr, damit sich die Wege nicht mischen.
   - Computer gegen Computer, 128 Felder, "mittel" und "schwer", 3 Paarungen x 12 geordnete Hauspaare x 2 Zuordnungen x 10 Länder = 720 Partien je Stufe, 480 je Weg.
   - Zufallsfehler je Weg rund 2,3 Punkte. **Bestanden** bis 56 %. Von 56 bis 60 % mit neuen Ländern verdoppeln und gemeinsam auswerten, dann gilt 60 %. Darüber nachbessern: erst Kosten, dann Wirkung.
   - Einstellen und Abnehmen nie mit denselben Ländern.
2. **Jede Möglichkeit für sich:** Partien mit geschenkter Stufe ab Minute 10 gegen dieselben ohne. Zeigt, ob eine Stufe nichts bewirkt oder alles entscheidet.
3. **Was der Computer nicht nutzt** (K3b, F3b, F4, F5a, F5b, K5a, K5b): feste Szenen in der Art von `siege_balance.rs` mit und ohne Stufe, 24 Startwerte. Ziel: Wirkung klar, Ausgang nicht sicher. **Grenze:** Das 60-%-Ergebnis sagt über diese Stufen nichts, sie sind nur in Szenen geprüft. So auch berichten.
4. **Spielprogramm mit Forschung:** `Builder` je Weg gegen den Computer, Siegquote und Minute jeder Stufe. Achtung: Er baut die Schmiede per Befehl und kann an der Sperre hängen bleiben; eigene Fassung mit Schreibstube schreiben, `common/builder.rs` nicht ändern.
5. **Bestehendes mit Forschung:** Häuser (Grenze wie heute 45 von 60), Marktrechte, früher Überfall (`town_raid`), Dauer. Median "schwer" höchstens 40 Minuten; heute 37, ganz ohne Schmiede 49 [T].
6. **Rechenzeit** je Takt mit Kaufleuten, Gräben und Einschließung gegen heute.

Läufe in Teile von rund einer Minute schneiden (Startwerte über Umgebungsvariable), höchstens 6 Kerne.

## 12. Bauabschnitte

Jeder Abschnitt endet grün, mit aktueller Doku, und lässt sich in einem eigenen Durchgang bauen. Je Stufe: erst der fehlschlagende Test, dann Simulation, Schnittstelle, Bedienung, Bild. Neue Rust-Tests brauchen `[[test]]` in `crates/sim/Cargo.toml`.

| Nr. | Inhalt | Dateien | Neue Tests |
|---|---|---|---|
| 1 | **Tafeln:** Bedienung aus 8.2 und Bauten aus 10, soweit Muster fehlen; `SCREENS.md` 3 (Kosten, "So geht es"), `CONTROLS.md` | `docs/design/screens/` | – |
| 2 | **Kern:** Marke, Block, Tabelle, Schreibstube, `RESEARCH`, K1 | `research.rs`, `save.rs`, `sim.rs`, `rights.rs`, `steward.rs` (`rests`), `buildings.rs`, `data.rs`, `construction.rs`, `economy.rs`, `ffi.rs`, `rules.rs` | `research_rules.rs`, `research_save.rs`, `research_scribes.rs` |
| 3 | **Computer, Grundform:** Schreibstube, K1, keine gesperrte Schmiede; Dauer und Siegquoten messen | `scholar.rs`, `steward.rs`, `town.rs`, `opponent.rs`, `research.rs` | `research_opponent.rs`, `research_balance.rs`, `sim-research-plan.test.ts` |
| 4 | **Oberfläche:** Startweg, Zustand, Fenster Z8, N, Bauleiste, Schreibstube, Einführung, Auswertung, Modell | `protocol.ts`, `decode.ts`, `engine.ts`, `client.ts`, `match.ts`, `app.ts`, `world-input.ts`, `keys.ts`, `bindings.ts`, `build-bar.ts`, `end-panel.ts`, neu `ui/research.ts`, `ui/parts/research-window.ts`, `styles/research.css`, `de.json`, `world/scriptorium-model.ts` | `sim-research-client.test.ts`, `world-scriptorium.test.ts`, `research_recording.rs`, `ui-research.test.ts`, `ui-research-keys.test.ts`, `ui-end-research.test.ts`, `research.spec.ts`, `research-determinism.spec.ts` |
| 5 | **Handel I:** H1, H4, H2 | `trade_rights.rs`, `trade.rs`, `construction.rs`, `lines.rs`, `walls.rs`, `market-panel.ts`, `work-panel.ts` | `research_market.rs`, `research_exchange.rs`, `research_staple.rs` |
| 6 | **Krieg I:** K2, dann K3a und K3b als Paar | `field_craft.rs`, `movement.rs`, `combat.rs`, `squad-panel.ts`, `skeleton.ts`, `figure-look.ts`, `crowd.ts` | `research_march.rs`, `research_riders.rs`, `research_field.rs`, `research-war.spec.ts`, `research-war-determinism.spec.ts` |
| 7 | **Festung I:** F1, F2, F3a | `strongholds.rs`, `walls.rs`, `siege.rs`, `lines.rs`, `wall-panel.ts`, `line-view.ts`, `wall-view.ts` | `research_mending.rs`, `research_portcullis.rs`, `research_moat.rs` |
| 8 | **Handel II:** H5a, H3a, H3b, H5b | `commerce.rs`, `economy.rs`, `reinforce.rs`, `traders.ts`, `commerce-panel.ts`, `training-panel.ts` | `research_hired.rs`, `research_toll.rs`, `research_carts.rs`, `research_market_day.rs`, `research_profit.rs`, `research_commerce.rs`, `research-commerce.spec.ts`, `research-commerce-determinism.spec.ts` |
| 9 | **Krieg II:** K5b, K5a, K4 | `blockade.rs`, `camp.rs`, `economy.rs`, `trade.rs`, `siege.rs`, `combat.rs`, `war.rs`, `ui/camp.ts`, `ui/campaign.ts`, `camp-panel.ts`, `squad-panel.ts`, `camp-model.ts` | `research_encirclement.rs`, `research_armourer.rs`, `research_camp.rs`, `research_siege_effect.rs`, `research_campaign.rs`, `research-campaign.spec.ts`, `research-campaign-determinism.spec.ts` |
| 10 | **Festung II:** F4, F3b, F5b, F5a | `bastions.rs`, `walls.rs`, `fortify.rs`, `siege.rs`, `combat.rs`, `sim.rs`, `squad-work.ts`, `bastions.ts`, `bastion-panel.ts`, `wall-models.ts`, `wall-view.ts`, `structures.ts` | `research_hoardings.rs`, `research_outwall.rs`, `research_outwork.rs`, `research_keep.rs`, `research_bastions.rs` |
| 11 | **Computer, Wege:** Abschnitt 7 ganz, auch als Gegner der Stufen, die er nicht nutzt | `scholar.rs`, `opponent.rs`, `storm.rs`, `sight.rs`, `fortify.rs` | `research_opponent.rs` erweitert, `research_foes.rs` |
| 12 | **Balance und Abschluss:** Messplan, Werte, Screenshots gegen Tafeln, ganze Suite, Doku, Task_19 anpassen | – | `research_balance.rs` |

Die Abschnitte 5 bis 10 sind untereinander tauschbar, wenn die vier davor stehen. Nur 8 (H3b) und 9 (K5b) greifen ineinander: Wer als Zweiter gebaut wird, ergänzt die Ausnahme beim Geleitrecht samt Test.

**In jedem Abschnitt zu prüfen**

- Ohne Marke: Spielstand und Prüfsummen einer aufgezeichneten Partie wortgleich wie vorher.
- Mit Marke: Speichern und Laden **mitten in** der Wirkung (Vormerk, Stapel, Karrenfahrt, Anritt, Einschließung, Besatzung) läuft gleich weiter, `prove` nimmt den Stand an, nativ und WebAssembly stimmen überein.
- Vorteil genau einmal: gleicher Wert nach Laden, nach doppeltem Befehl und nach `prove`.
- Gefälscht: beide Alternativen, fehlende Vorstufe, Rest 0 oder zu groß, unbekannter Block: abgelehnt ohne Absturz.
- Ausgeschlossenes und Gesperrtes per direktem Befehl abgelehnt. Bei offenem Fenster steigt der Takt.

**Dauerhaft nachlaufen lassen:** `trade_*`, `walls_*`, `siege_*`, `war_*`, `rights*`, `save*`, `houses*`, `steward`, `town*`, `castle`, `layout`, `numbers` nach der Zuordnung in `docs/testing.md`.

## 13. Fragen an den Nutzer

Der Bau wartet nicht darauf (Auftrag vom 2026-12-25), im Abschlussbericht stehen sie ausdrücklich. Kein Text aus 3.1 wird falsch, aber hier kommt etwas dazu oder wird genauer:

1. **Zollrecht:** "Fremde Flöße und Karren" sind neutrale Kaufleute. Der Gegner fährt fast nie vorbei.
2. **Geleitrecht:** Karren gibt es bisher nicht. Die Stufe führt sie ein.
3. **Marschordnung, Rüstmeister, Hurden:** Den beschriebenen Kern kann das Spiel schon gratis. Die Stufen gehen darüber hinaus (5.2, 5.3). Einverstanden, oder soll die freie Wirkung stattdessen gesperrt werden? Das bräche bestehende Tests.
4. **Zwinger:** Eine zweite Mauer ist schon erlaubt. Neu ist, dass nur die eigenen Leute hinüberkommen.
5. **Bergfried:** Ein Burgtor, das fallen könnte, gibt es nicht. "Gefallenes Tor" heißt: Burg bei 0 Lebenspunkten.
6. **Schmiedekunst:** sperrt mit der Schmiede auch Schildknechte und Ritter zu Pferd. Die Zeile "So geht es" sagt es.
7. **Kosten und Dauern** rund halb so hoch wie im Entwurf.
8. **Markttag** ist erst mit Task_19 vollständig.

## 14. Konflikte mit bestehenden Tests

**Ohne Teständerung gelöst**

| Fester Test | Lösung |
|---|---|
| Freie Schmiede: 8 Tests in `land_size`, `trade_save`, `war_opponent`, `war_rules`, `war_training` | Forschung nur mit Marke |
| `EVERY_ANSWER`, `EVERY_EVENT`, `COMMANDS.answerFeud` 34 (`sim-truce.test.ts`), `WALL_PARTS`, `LINES`, `ALL_REASONS` (`sim-walls.test.ts`), Gebäudelisten (`sim-trade.test.ts`) | eigene Listen dahinter |
| `Record<BuildingKind>` in `tests/support/state.ts` | eigener Typ für die neuen Arten, `BuildingKind` bleibt |
| `works_definition_words` (`trade_layout.rs`), Spalten (`layout.rs`) | eigener Puffer |
| `Kind::ALL` (`land_size.rs`, `town.rs`, `trade_layout.rs`) | zweite Liste, Abschnitt 6.2 |
| 22 Kacheln (`ui-works-bar.test.ts`) | Schreibstube nur mit Forschung |
| `KEY_IDS` 30 (`ui-settings.test.ts`) | zweite Liste |
| `research-trade.spec.ts` ("a landing takes two wares"), Zeile 185 | **erledigt, Freigabe des Nutzers am 2027-01-01:** Der Test wählt den geladenen Stein jetzt zuerst ab. Vor dem Mauerbau wählt er ihn noch einmal ab, sonst räumen die Träger ohne GPU das Lager leer, bevor die Mauer bezahlt ist. Die aufgezeichnete Partie erforscht das Zollrecht. Seit es wirkt, ist sie durch den Zoll 25 s früher am Speicherpunkt (Takt 14181 statt 14430) und hat Stein statt Holz geladen; der Test wählt Stein dann ab statt an |
| `research-trade.spec.ts`, Zeile 255 ("Zollrecht … Kommt noch") | **erledigt, Freigabe des Nutzers am 2027-01-01:** Zollrecht und Fallgatter stehen in `BUILT_ADVANCES`, ebenso angepasst sind `research.spec.ts` Zeile 108 und `ui-commerce.test.ts` ("can be studied now") |
| `FORMAT` 1, letztes Wort `map_sum` (`save.rs`, `save_prove.rs`, `sim-save.test.ts`) | bedingte Marke davor |
| `a_gate_never_shuts_on_somebody` (`walls_gate.rs`) | eigener Befehl |
| Marsch ohne Forschung (`tactics.rs`), freier Gerätebau (`siege_gear.rs`) | nichts weggenommen |
| `WARM_WALLS` gleich `WALL_MODELS` (`world-siege.test.ts:51`) | neue Mauermodelle in beide Listen |
| Platz und letzte Zeile der Auswertung | Zeile ersetzt, nur mit Forschung |

**Nur mit Freigabe des Nutzers, nicht nötig**

- Forschung in **jeder** Partie. Preis des jetzigen Wegs: Die alten Tests prüfen Partien ohne Forschung, gespielt wird mit. Darum brauchen Balance, Dauer, Spielstand und Gleichlauf eigene Tests mit Forschung.
- `KEY_IDS` auf 31 und eine Zeile in `tests/support/state.ts`: ersparen je einen Umweg.

## 15. Risiken

- **Freie Leute:** Befürchtet war, dass zwei Schreiber mit Vorrang spürbar Erträge kosten. Gemessen in Schritt 3: nein, solange nur K1 erforscht wird (Abschnitt 17). Mit langen Forschungen in Schritt 12 erneut messen.
- **Computer auf "schwer":** kommt K1 zu spät, werden Partien länger (49 statt 37 Minuten [T]).
- **Handel zu stark:** Er bezahlt sich selbst. Zuerst Zoll (8) und Sold (120) anfassen. Der Zoll allein bringt rund 11 Münzen je Minute, also gut ein Drittel des üblichen Einkommens, und hat seinen Preis nach etwa 10 Minuten eingespielt.
- **Umfang:** 21 Regeln mit Bedienung und Bild. Teuerste Stücke sind F5a, K4 und die Karren. Gekürzt wird bei der Darstellung, nicht bei den Regeln.
- **Nicht gemessen:** Zoll, Karren, Stapel, Wechselstube, Markttag, Zwinger mit eigenem Durchgang, Hurden, Bergfried, ein forschender Computer.

## 16. Gegenprüfung vom 31.12.2026

Am Code gelesen und in einer Kopie versucht (Marke, Block, zwei neue Arten, gesperrte Schmiede; ganze Rust-Suite). Alle Entscheidungen vom Agenten (Auftrag vom 2026-12-25). Die Änderungen stehen oben an ihrem Platz.

**War falsch:** Grenze der Laufkosten (F3a). Preisstände ohne Sinn (H1). "Eine Abfrage ersetzt alles" beim Bergfried: Bei 0 Punkten hätte niemand mehr angegriffen. "Kein Befehl schadet selbst": Das Fallgatter tut es. Markttag-Regel des Computers machte Verlust. Hurden und Feldlager wichen von Tafel und `CONTROLS.md` ab.

**Fehlte:** `Kind::ALL` darf nicht wachsen. Bauen und Abbrechen als Umweg um die Wechselstube. Besatzung und Söldner in allen Zählungen. Boden- und Wegregeln des Lagers. Schadenswert der Zwingermauer.

**Bestätigt [T]:** Mit bedingter Marke und Block laden Stände ohne Marke und werden von `prove` angenommen, Stände mit Marke laden wortgleich (0 oder 3 Wörter mehr plus Marke; Dateien der veröffentlichten Fassung wurden nicht probiert); ein von Hand veränderter Block fällt bei `prove` durch. Verkauf und Floß liegen bei allen zehn Waren unter dem kleinsten Kaufpreis, die Wechselstube nie darunter. Eine überall gesperrte Schmiede bricht 8 bestehende Tests, die Marke ist also nötig.

**Weiter ungeprüft:** Wirkung und Rechenzeit der Stufen selbst, vor allem Zoll. Der Durchbruch der Reiter ist seit Schritt 6 geprüft.

## 17. Messung nach Schritt 3 (31.12.2026)

Alle Entscheidungen vom Agenten entschieden (Auftrag vom 2026-12-25). Ergebnisse der Partien: `docs/demo.md`, "Partien mit Forschung".

**Schreiber.** Zwei Computer, 240 Partien je Zelle, 1804000 bis 1804019, Schreibstube noch auf Stufe 41. Unterschied zu denselben Ländern ohne Forschung, Waren ohne Münzen bis Minute 12 und 20:

| Fassung | mittel | schwer |
|---|---|---|
| 2 Schreiber mit Vorrang (gebaut) | -46, -47 | -97, -101 |
| 1 Schreiber, gleiche Dauer | -47, -46 | -94, -84 |
| 2 Schreiber ohne Vorrang | -46, -47 | -93, -93 |
| Forschung ganz ohne Leute | -47, -44 | -92, -89 |

Der Verlust kommt also vom Bau (70 Waren und die Zeit dafür), kaum von den Schreibern. Es bleibt bei zwei Schreibern mit Vorrang.

**Zeitpunkt.** Mit Stufe 43 statt 41 sinkt der Verlust bis Minute 12 auf denselben Ländern von 46 auf 28 ("mittel") und von 97 auf 57 ("schwer"). K1 kommt gut eine Minute später (8:06 → 9:00 und 7:32 → 8:49), die Schmiede 20 bis 30 Sekunden. Siegquoten und Dauer unterscheiden sich nicht gesichert. Deshalb 43. Auch der Spieler sollte erst nach der Eisenmine forschen; die Einführung (Schritt 4) kann das sagen.

**Startwerte.** Zum Einstellen: 1800000 bis 1800039, 1802000 bis 1802039, 1803000 bis 1803029, 1804000 bis 1804019, 1805000 bis 1805029, 1807000 bis 1807029 (nur Schmied). Zur Abnahme: 1806000 bis 1806039, 1807000 bis 1807029 (Aufbauer, Anfänger), 1808000 bis 1808029 (Schmied). In festen Tests: 1800900 bis 1800950, 1801000 bis 1801009, 1809900, 1809901, 1809910 bis 1809913. In Schritt 11 zum Einstellen und Zählen: 1809000 bis 1809007, zur Abnahme: 1809100 bis 1809119 (zwei Computer), 1809200 bis 1809209 (Spielprogramme). Neue Messungen ab 1810000.

**Entschieden:** Eine Antwort, die eine gesperrte Schmiede braucht, gilt als keine Antwort. Eine Schreibstube ohne Forschung zählt keine Arbeitsplätze. Eine verlorene baut er nur neu, solange etwas zu erforschen ist.

**Grobe Prüfung nach Schritt 11** (2027-01-01, Computer mit allen Stufen seines Hauses, 128 Felder, nicht die Abnahme der Balance). Zwei Computer, 240 Partien je Zelle auf 1809100 bis 1809119, dieselben Länder ohne und mit Forschung. Zufallsfehler der Quote je Haus 4,6 Punkte:

| Stufe | Median ohne → mit | Unterschied je Land im Mittel | vor Minute 40 | Schmiedekunst, Median | Garbenau, Sturmhut, Binsenfurt, Quendelstein ohne → mit |
|---|---|---|---|---|---|
| mittel | 37:21 → 37:23 | -1,1 ± 0,7 min | 147 → 142 | 8:58 | 51, 44, 50, 55 → 33, 59, 69, 39 % |
| schwer | 40:18 → 37:51 | -1,5 ± 1,3 min | 117 → 131 | 8:41 | 53, 54, 39, 53 → 47, 53, 59, 42 % |

Die Dauer entgleist nicht, keine Partie überschreitet 60 Minuten, auch ohne Forschung nicht. **Ungünstig:** Auf "mittel" liegen die Häuser mit Forschung weit auseinander, Garbenau 33 und Binsenfurt 69 %. Das liegt außerhalb des Zufalls und ist die erste Aufgabe der Balance in Schritt 12.

Spielprogramme, 40 Partien je Zelle auf 1809200 bis 1809209, Siege des Spielers ohne → mit (Zufallsfehler je Zelle bis 8 Punkte): mittel Aufbauer 32 → 38, Anfänger 22 → 27, Schmied 34 → 34; schwer 28 → 23, 9 → 9, 28 → 31. Der Schmied erforscht nur die Schmiedekunst, der Spieler nutzt die übrigen Stufen hier also nicht.

## 18. Balance, Schritt 12 (2027-01-01)

Alle Entscheidungen vom Agenten entschieden (Auftrag vom 2026-12-25). Tabellen: `docs/demo.md`, "Forschungswege im Vergleich".

**Eingestellt** wurde nur das Verhalten des Computers. Kosten und Dauern (Regel "erst Kosten") sind durch committete Tests festgeschrieben; 180 oder 240 statt 120 Münzen für Söldner halfen im Versuch allein auch nicht.

| Regel | vorher | jetzt | Grund |
|---|---|---|---|
| Reiter mit K3a | jeder 4. Trupp | jeder 8. (`RIDERS_EVERY`) | Ein Reitertrupp braucht 6 statt 12 Leute, und Leute sind der Engpass. Krieg gewann 68 % |
| Söldner mit H5a | sobald Leute fehlen | höchstens 1 Trupp übrig, nur ein Söldnertrupp zugleich (`LAST_SQUADS`) | Brachliegende Münzen wurden zu rund 50 % mehr Soldaten |
| Rittertrupps mit H3b auf "mittel" | wie ohne | einer mehr (`knights_by_carts`) | Karrengeld blieb ungenutzt, der Handel lag zurück |

**Stand der Ziele**

| Ziel | Ergebnis |
|---|---|
| Kein Weg über 60 % | **Erreicht, knapp.** Krieg auf "schwer" 58,6 ± 1,6 %, nach der Verdopplungsregel. Der wahre Wert kann über 60 liegen. Neu gemessen in Abschnitt 19: 57,7 ± 1,1 % |
| Median "schwer" höchstens 40 min | Erreicht: 36,5 (Wege), 37,9 (Häuser) |
| Partien 30 bis 45 min | Für die mittlere Hälfte erreicht (30 bis 45), rund die Hälfte liegt außerhalb, längste 60 |
| Keine Stufe allein entscheidend | **Verfehlt bei H5a:** ab Minute 10 geschenkt 80 % auf beiden Stufen (vorher 96 und 94). Im Spiel kommt sie erst als sechste Forschung |
| Keine Stufe wirkungslos | **Verfehlt für den Computer bei F1 und F2** (50 bis 51 %). Für den Spieler wirken beide nachweislich (`research_mending`, `research_portcullis`) |

**Ungünstig oder offen**

- **F5a Bergfried** hilft im Wettlauf gegen den Verfall (bis 450 Punkte Rückstand 0 oder 1 → 24 von 24), schadet aber beim Warten auf Entsatz: gegen 3 und 4 Trupps 19 → 12 und 22 → 8 von 24. Der Trupp vor der Burg kämpft besser als in ihr, denn die Besatzung hält nur 720 Punkte. Nicht geändert, weil die Werte in Tests stehen.
- **F5b Vorwerk** hält reines Fußvolk auf, gegen Gruppen mit Schützen hilft es nicht (0 → 0).
- **K5b Einschließung** wirkt gegen Trupps auf "Halten" mit Außenlagern schwächer als das geforderte Drittel: Es kommen noch 70 % (ein Lager) und 78 % (zwei) an. Die vorgesehene Folge "auch Lager außerhalb zählen" widerspricht `carriers_go_to_a_store_outside_the_ring`; sie braucht eine Freigabe.
- **Grenze:** K3b, F3b, F4, F5a, F5b, K5a und K5b nutzt der Computer nicht. Das 60-%-Ergebnis sagt über sie nichts, sie sind nur in Szenen geprüft.
- **Ein Außenring ohne Lücke**, auch aus Palisaden, lässt Schützen mit Angriffsbefehl stehen, weil kein Weg hinführt. Das war schon vor Task_18 so. Der Spieler muss sie heranführen.
- **Spielprogramme** nutzen Lanzen, Spieße, Gräben und Ring nicht. Ihre Zahlen zeigen, was ein Weg kostet, nicht was er einem geübten Spieler bringt.

**Schreiber:** Ein Schreiber statt zwei bei gleicher Dauer ändert Leute, Waren und Trupps bis Minute 30 um höchstens 3 Leute und 16 Waren, ohne gleichbleibende Richtung. Zwei Schreiber schaden auch bei langen Forschungen nicht, es bleibt dabei.

**Einführung:** Die Schreibstube gleich nach dem ersten Trupp wirft Anfänger zurück (43 statt 56 % Siege auf "mittel"). Titel und Text nennen jetzt die Eisengrube zuerst. Ein eigener Schritt "Eisengrube" davor geht nicht, ohne `ui-research.test.ts` ("leads from the first squad to scriptorium and smithcraft") zu ändern.

**Startwerte.** Einstellen: 1810000 bis 1810101. Abnahme: 1811000 bis 1811019 (Wege), 1811020 bis 1811023 (Geschenke), 1811030 bis 1811049 (Häuser), 1811050 bis 1811169 (Spielprogramme), 1811900 bis 1811923 (Ring), 1812000 bis 1812029 (Spielerwege, verworfen: Das Vergleichsprogramm ohne Schreibstube wartete ewig auf seine Schmiede), 1812040 bis 1812099 (Anfänger), 1812100 bis 1812109 (Schreiber), 1812110 bis 1812119 (Marktrechte), 1812120 bis 1812179 (früher Überfall), 1812180 bis 1812183 (Rechenzeit), 1812200 bis 1812229 (Spielerwege), 1813000 bis 1813005 (Zählung). In festen Tests: 1810900, 1810901, 1810910, 1810911, 1811990. Spätere stehen in Abschnitt 19.

**Teil Oberfläche (2027-01-01)**

- **Bildzeit und Rechenzeit:** gemessen gegen den Bau vor Task_18, `docs/demo.md`, "Bildrate einer großen Partie mit Forschung". Intel UHD fern 15,3 → 15,9 ms, nah unverändert; je Takt 0,22 → 0,25 ms. Keine neuen Startwerte verbraucht, der Spielstand stammt aus Task_17.
- **Texte:** gegen die Werte nach der Balance geprüft. Nur K5b war zu ergänzen: Lager außerhalb nehmen weiter Waren an.
- **Münzen beim Abriss:** Die Rückfrage nennt bei Hurden und Vorwerk jetzt Münzen. Der Puffer der Handelsrechte nennt Anteile unter der Id eines Mauerstücks, `sim_bastions` bleibt unverändert, weil Tests seine Breite festhalten.

## 19. Gegenprüfung nach Schritt 12 (2027-01-01)

Zwei Gegenprüfungen von `0d671de`. Alle Entscheidungen vom Agenten entschieden (Auftrag vom 2026-12-25). Tabellen: `docs/demo.md`, "Forschungswege im Vergleich".

**Behoben**

- **Der eingeschlossene Computer ließ seine Burg einreißen** (schwer). `breaks_out` schickte alle Trupps an den Ring, auch wenn jemand die Burg bestürmte, und wertete eine abgelehnte Order als Erfolg. Jetzt geht die Burg vor, wer draußen ist, kehrt um, und gewählt wird die schwächste erreichbare Seite. Szenen mit und ohne K5b: `research_sally.rs`. Kommt der Sturm, während er schon am Ring kämpft, leidet die Burg weiter etwas mehr (schlechtester Fall 2842 statt 4785 von 5000 Lebenspunkten), fällt aber in keiner der 32 Szenen.
- **Graben aus Einzelfeldern** (mittel). Nachgezählt in 16 Partien: 96 von 114 Stücken kürzer als 3 Felder. Jetzt nur noch Stücke ab 2 Feldern. Ab 3 wäre besser, ließe aber in `a_moat_comes_before_its_ring_once_that_stands` nur 16 statt der verlangten 20 Felder zu. Sind vor seinem Ring weniger als 10 Felder frei, lässt er den Festungsbau ganz und geht zum Handel über, statt 220 Münzen zu zahlen. So lernen auf "mittel" noch 6, auf "schwer" noch 3 von 12 den Graben.
- **Fallgatter** (klein): Es hob sich nicht, solange ein Feind näher als 14 Felder war. Jetzt 9, denn ein selbsttätiges Tor lässt Feinde ohnehin nicht ein. Weniger ginge nicht, ohne `the_gate_of_the_page_rests_and_opens_again` zu brechen.
- **Rat zur Schreibstube** (klein): Steht oder entsteht eine Eisengrube, verlangt er keine mehr.
- **Doku:** Handel nach Zweigen getrennt ausgewiesen, K3b als siebte ungenutzte Stufe mit eigener Szene, geschenkte Stufen mit 240 statt 96 Partien.

**Nicht geändert**

- **Bezahlte, kaum genutzte Stufen.** Die Gegenprüfung zählte in 192 Partien zweier Computer, genutzt von erforscht, mittel / schwer: Markttag 7 von 18 / 2 von 28, Fallgatter 0 von 46 / 0 von 48, Wechselstube 7 von 74 / 30 von 87, Feldlager 1 von 3 / 12 von 27, Soldverträge 13 von 27 / 19 von 29. Die Reihenfolge je Haus steht in `every_house_goes_its_own_way_through_research`; sie zu ändern braucht eine Freigabe. Beim Fallgatter entfällt der Kauf jetzt, wenn kein Platz für einen Graben ist.
- **Quendelstein mit Forschung schwächer als ohne:** bleibt (55 → 48 und 54 → 44 %). Die Grabenregel half nicht gesichert. Auch das hängt an der festen Reihenfolge.
- **Soldverträge zu stark:** bestätigt (85 und 86 %, wenn geschenkt), Werte stehen in Tests.

**Startwerte.** Gegenprüfungen: 1890000 bis 1890051, 1890060 bis 1890069, 1890080 bis 1890111, 1890200 bis 1890223; 1809300 bis 1809723 und 1809910 (nicht zur Balance). Hier: 1814000 bis 1814011 (Graben, zum Einstellen), 1814020 bis 1814059 (Wege), 1814060 bis 1814071 (Zweige), 1814080 bis 1814089 (Geschenke), 1814100 bis 1814131 (Häuser). In festen Tests: 1814900, 1814901, 1814910 bis 1814912. Neue Messungen ab 1815000.

**Einschränkung:** Gemessen wurde mit 6 Feldern beim Fallgatter, eingecheckt sind 9. Nachgespielt mit dem Endstand: 1814020 bis 1814029, alle 1440 Partien der Wege gleich in Sieger und Dauer. Zweige, Geschenke und Häuser wurden nicht nachgespielt.
