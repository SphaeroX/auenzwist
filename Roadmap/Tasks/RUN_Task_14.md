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

<!-- RESEARCH-OFFEN: Nach Abschluss der Aufarbeitung Link eintragen und diese Zeile löschen. -->

- **Zu klärende Fragen:** Welches Verhältnis von Angriffs- zu Verteidigungskosten ergibt spannende Belagerungen von etwa 5 bis 8 Minuten? Wie lässt sich ein Einsturz glaubwürdig, billig und deterministisch vereinfachen?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_14-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** `docs/research/…`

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

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [ ] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [ ] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [ ] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [ ] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [ ] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

<!-- ERKENNTNISSE-OFFEN: Vor der Archivierung ausfüllen und diese Zeile löschen. -->

Vor der Archivierung vom Agenten auszufüllen. Schreibe so, dass ein Agent, der diesen Task nie gesehen hat, davon bei späteren Tasks profitiert:

- **Umgesetzt (und Abweichungen vom Plan):**
- **Learnings & Stolpersteine:**
- **Wichtige Entscheidungen und ihre Gründe:**
- **Auswirkungen auf Folge-Tasks:**
- **Hinweise zu Tests und Befehlen:**
