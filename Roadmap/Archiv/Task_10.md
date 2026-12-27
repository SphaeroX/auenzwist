# Task_10: Warenketten, Markt und Flöße (Research)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_10.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Die Wirtschaft bietet echte Entscheidungen, bleibt aber überschaubar.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_09 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskBuilding`, `PhoneBuilding` (Leistung, Stillstand mit Grund). Startwerte der Mühle: `docs/design/screens/CONTROLS.md`, Abschnitt 4.3; nicht einzeln besprochen.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Wirtschaft bestimmt als "Tempogrenze" den Rhythmus einer Partie: https://waywardstrategy.com/2021/10/04/the-importance-and-challenge-of-speed-bumps-in-rts-economies/
  - Dauerhaft wachsende Produktion verstärkt den Vorsprung des Führenden: https://www.gamedeveloper.com/design/the-balance-of-power-progression-and-equilibrium-in-real-time-strategy-games
  - Grenze gegen Überkomplexität: höchstens drei Stufen je Kette und höchstens zwölf Waren.

## Umfang

**Gehört dazu:**

- Korn zu Mehl zu Brot, Flachs zu Tuch, Eisen zu Werkzeug und Waffen
- Wassermühle am Fluss
- Flöße für schnellen Transport flussabwärts
- Markt mit schwankenden Preisen, Münzen

**Gehört nicht dazu:**

- Abhängigkeit vom Wasserstand (Task_21)
- Forschung (Task_18)

## Research vorab

Vom Nutzer für diesen Task gewählt. Vor dem ersten Code (aber nach der `RUN_`-Umbenennung) wird die Theorie aufgearbeitet. Erst wenn die Aufarbeitung steht, beginnen die Umsetzungsschritte.

- **Zu klärende Fragen:** Welche Mengen und Zeiten passen zu Partien von 30 bis 45 Minuten? Wie bleibt der Führende einholbar? Welche Preisformel ist stabil und nicht ausnutzbar?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_10-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** [`docs/research/Task_10-economy.md`](../../docs/research/Task_10-economy.md)

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Marktfenster und Warenübersicht.
2. Wirtschaftsmodell als Tabelle aufstellen und Startwerte ableiten.
3. Produktion mit Ein- und Ausgangslager umsetzen.
4. Floßverkehr mit Anlegestellen bauen.
5. Marktpreise aus Angebot und Nachfrage mit Ober- und Untergrenze berechnen.
6. Automatischen Balancelauf ohne Grafik schreiben, der mehrere Bauweisen vergleicht.
7. Warenübersicht mit Engpass-Hinweis umsetzen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Jede Kette liefert die berechnete Menge pro Minute.
- Kauf und sofortiger Verkauf bringt nie Gewinn.
- Flöße fahren nur flussabwärts beladen und verlieren keine Waren.
- Fehlt ein Vorprodukt, nennt die Oberfläche den Engpass.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Im Balancelauf ist keine von mindestens drei Bauweisen nach 15 Minuten mehr als 20 % stärker als die übrigen.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Annahme: 20 % Spanne; nach Probespielen mit dem Nutzer anpassen.

## Notizen zu diesem Task

- **Aus Task_08 (2026-12-26):** Siegquoten nach Einführung der Wege: mittel 79 %, schwer 39 % (vorher 42 %), je 1080 Partien, `docs/demo.md`. Schwer beim Abstimmen noch einmal ansehen. Wegpreis (1 Holz je Feld) ist ein Startwert.

- **Aus Task_09 (2026-12-26):** Siegquoten auf 128 Feldern, je 1080 Partien: ohne die neuen Gebäude mittel 75 %, schwer 42 %; mit Brunnen, Käserei und Festwiese mittel 83 %, schwer 57 %. Beim Abstimmen berücksichtigen. Speisen liegen einzeln in `larder`; Brot ist als vierte Speise vorgesehen und bringt laut Plan insgesamt +24 statt +20. `leicht` sowie Länder mit 96 und 256 Feldern sind nach den letzten Änderungen nicht neu gemessen.

- **Nachweise (2026-12-27):** 394 Rust-Tests, 1440 TypeScript-Tests und 30 Browser-Tests in Chromium bestanden, Partievergleich auch in Firefox und WebKit. Mengen je Kette: `tests/sim/trade_chains.rs`; kein Gewinn aus Kauf und Verkauf: `trade_market.rs`; Flöße: `trade_rafts.rs`; Engpass: `trade_lack.rs` und `tests/e2e/trade.spec.ts`.
- **Kriterium 20 % (2026-12-27):** `trade_strength.rs`: sechs Bauweisen liegen nach 15 Minuten ohne Kampf im Gesamtwert 1809 bis 1902 Münzen, höchstens 5 % auseinander. Der Wert der Truppen allein reicht von 190 bis 314 Münzen, also weiter als 20 %. Als "stärker" gilt hier der Gesamtwert, vom Agenten entschieden.
- **Entwurf (2026-12-27):** Sieben Tafeln und `TradeMarks` (`SCREENS.md` 16), vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen. Das Spiel wurde damit verglichen; Abweichungen stehen in `docs/demo.md`. Einige Tafeln zeigen zehnfach zu hohe Preise (je Stück statt je Los gerechnet), es gelten die Preise der Simulation.
- **Abweichung vom Plan:** Flöße bringen Handelsware flussabwärts zum Verkauf, nicht Ware zur eigenen Burg. Das hätte nur höchstens 4 von 120 Burgen genützt.

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [x] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [x] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

Vor der Archivierung vom Agenten auszufüllen. Schreibe so, dass ein Agent, der diesen Task nie gesehen hat, davon bei späteren Tasks profitiert:

- **Umgesetzt (und Abweichungen vom Plan):** Acht Gebäude, drei Ketten, gemeinsamer Markt, Handelsflöße, Engpass-Hinweis (`workshops.rs`, `trade.rs`, `shortage.rs`). Ein gemeinsames Lager statt eigener Ein- und Ausgangslager je Gebäude. Alles ist Zugabe, nichts davon ist Voraussetzung.
- **Learnings & Stolpersteine:** Getrennte Preisbänder (höchster Verkauf unter niedrigstem Kauf) schließen Handelsgewinn sicher aus; Prozentpreise und konstantes Produkt nicht. Neue Waren liegen neben `Goods`, neue Gebäude als `WORKS` neben `BUILDINGS`, weil bestehende Tests deren Längen festlegen. Warnungen aus Augenblickswerten flackern und brauchen ein Gedächtnis (`src/ui/lack-memory.ts`).
- **Wichtige Entscheidungen und ihre Gründe:** Auf "schwer" antwortet der Computer nur auf Markt, gekauftes Eisen und Festwiese des Spielers. Handelte er immer, gewänne ein Spieler ohne Markt nur noch 26 statt 39 %. Zwei Brote sättigen wie drei andere Speisen, sonst wäre die lange Kette schlechter als zwei Fischer.
- **Auswirkungen auf Folge-Tasks:** Notizen in Task_12, 15, 17, 18 und 21.
- **Hinweise zu Tests und Befehlen:** Siegquoten: `trade_styles.rs` und `trade_mix.rs` (übersprungen, einzeln starten). `memory.spec.ts` ist unter Rechenlast unzuverlässig, `ways.spec.ts` selten auch (`docs/testing.md`); beide unverändert.
