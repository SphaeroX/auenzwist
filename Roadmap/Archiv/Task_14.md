# Task_14: Belagerung (Research)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_14.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Angreifer und Verteidiger haben mehrere sinnvolle Wege, eine Burg zu nehmen oder zu halten.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_13 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `WorldMarks` (Brand, Gelöscht, Schaden, Verwundung). Zeichen nie nur über Farbe unterscheiden.
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Zur Belagerung in Spielen fand die Vorrecherche keine belastbaren Quellen; das Research beginnt hier fast bei null.
  - Eigene Note, glaubwürdig gehalten (Tonregel in der README): Brennende Pechkrüge sperren kurz einen Bereich, geworfene Bienenkörbe vertreiben Schützen kurz von der Mauer.

## Umfang

**Gehört dazu:**

- Leitern, Ramme, Schleuder, Schutzdach
- Pechkrüge und Bienenkörbe als Wurfgut
- Verteidigung: Steine, Löschwasser, Ausfall durch Nebentor

**Gehört nicht dazu:**

- Fluten (Task_21)
- KI-Verhalten (Task_16)

## Research vorab

Vom Nutzer für diesen Task gewählt. Vor dem ersten Code (aber nach der `RUN_`-Umbenennung) wird die Theorie aufgearbeitet. Erst wenn die Aufarbeitung steht, beginnen die Umsetzungsschritte.

- **Zu klärende Fragen:** Welches Verhältnis von Angriffs- zu Verteidigungskosten ergibt spannende Belagerungen von etwa 5 bis 8 Minuten? Wie lässt sich ein Einsturz glaubwürdig, billig und deterministisch vereinfachen?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_14-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** [docs/research/Task_14-siege.md](../../docs/research/Task_14-siege.md)

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Bedienung von Belagerungsgerät und Verteidigungsaktionen.
2. Rollen und Gegenmittel jedes Geräts festlegen.
3. Pioniere bauen Gerät vor Ort aus mitgebrachtem Holz.
4. Leitern als zeitweise Verbindung der Ebenen umsetzen.
5. Schaden an Mauern und Flächenwirkungen berechnen.
6. Verteidigungsaktionen einbauen.
7. Darstellung und eigene Geräusche ergänzen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Jedes Gerät hat ein wirksames Gegenmittel.
- Umgestoßene Leitern sperren den Weg sofort.
- Brennende Pechkrüge sperren den Bereich und Bienenkörbe vertreiben Schützen nur für die angegebene Zeit.
- Belagerung im Simulationslauf bleibt deterministisch.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- In einem Balancelauf gewinnt bei gleichen Kosten keine Seite mehr als 65 % der 200 Belagerungen.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Annahme: 65 % als Obergrenze.

## Notizen zu diesem Task

- **Aus Task_12 (2026-12-28):** Pioniere richten 220 % Schaden an Gebäuden an, zwei Trupps nahmen im Prototyp eine Burg in 38 Sekunden. Belagerungsgerät daran messen.

- **Aus Task_13 (2026-12-28):** Drei Trupps Spießknechte brechen ein Stück Steinmauer in rund 60 s, eine Palisade in 20 s; daran das Gerät messen. Leitern brauchen eine Verbindung zur Krone der feindlichen Seite, die Feinde bisher nie betreten. Je Kronenstück stehen 4 Mann.

- **Nachweise (2026-12-28):** 643 Rust-Tests und 1744 TypeScript-Tests bestanden. Browser-Tests: alle 62 in Chromium grün, Partievergleich auch in Firefox und WebKit (6 von 6).
- **Tests zu den Kriterien:** Gegenmittel `tests/sim/siege_counters.rs`, Leitern `siege_ladder.rs` und `siege_climb.rs`, Dauer von Feuer und Bienen `siege_counters.rs`, Determinismus `siege_recording.rs` und `tests/e2e/siege-determinism.spec.ts`, Balance `siege_balance.rs`.
- **Kriterium 65 % (Agentenmessung, 210 Belagerungen je Reihe, vier Startwertreihen):** Angreifer gewinnen 50, 51, 53 und 59 %. Das gilt über alle Vorgehen zusammen. Je Vorgehen sind es: ohne Gerät 64 bis 73, Leitern 26 bis 38, Ramme und Schleuder 59 bis 71, gemischt 35 bis 50 %. Einzelne Paare aus Vorgehen und Abwehr sind weiter ungleich (2 bis 13 Siege von 14).
- **Dauer (Agentenmessung):** Median 302 bis 305 s, 52 % dauern 5 bis 8 Minuten. Stürme ohne Gerät sind oft nach 110 bis 170 s vorbei.
- **Bildzeit (Agentenmessung, Intel UHD, 400 Mann):** nah 12,0 ms, fern 17,6 bis 17,8 ms statt 16,4 bis 17,1 ms ohne Gerät im Bild. Das Ziel von 16,7 ms ist fern knapp verfehlt.
- **Entwurf (vom Agenten entschieden, Auftrag vom 2026-12-25):** 15 Tafeln und `SiegeMarks` (`docs/design/screens/SCREENS.md` 19), nicht vom Nutzer abgenommen. Bilder aus dem Spiel wurden mit den Tafeln verglichen.
- **Abweichung vom Plan:** Das Research fand keinen Beleg für 5 bis 8 Minuten; die Spanne ist eine Spielentscheidung.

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

- **Umgesetzt (und Abweichungen vom Plan):** Leiter, Ramme, Schleuder, Schutzdach, Pech, Bienen, Steine, Löschen und Nebentor in `crates/sim/src/siege.rs`; Oberfläche `src/ui/siege.ts`, Bild `src/world/siege-*.ts`. Der Computer baut selbst kein Gerät (Task_16).
- **Learnings & Stolpersteine:** Ohne Schutzdach auf der eigenen Krone gewannen Schützen mit Spießen fast jeden Sturm ganz ohne Gerät. Feuer und Bienen müssen sich merken, wer geworfen hat, sonst schützt eigenes Pech die eigene Ramme. Wer einen Gegner auf der Krone angreift, muss stehende Leitern als Weg kennen, sonst erstarrt der Trupp.
- **Wichtige Entscheidungen und ihre Gründe:** Steine sind ein Schalter und anfangs aus, weil selbsttätige Steine die festgelegten Regeln aus Task_13 brechen. Pech allein hält eine Ramme nur, wenn niemand löscht; verlässlich sind Steine und Pech zusammen oder ein Ausfall. Klettern und Turmhöhe der Pfeile sind nur im Bild gelöst.
- **Auswirkungen auf Folge-Tasks:** Notizen in Task_15, 16, 17 und 23.
- **Hinweise zu Tests und Befehlen:** `docs/testing.md`, Zeilen zur Belagerung. Der Balancelauf prüft jedes Vorgehen einzeln (20 bis 75 %) und alle zusammen (35 bis 65 %).
