# Task_11: Wegfindung für große Trupps (Research)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_11.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Hunderte Einheiten finden flüssig ihren Weg, auch wenn sich Gebäude und Mauern ändern.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_08 archiviert; in der Reihenfolge nach Task_10.
- **Relevantes Vorwissen:** 
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Bewährte Mischung aus Flussfeldern, hierarchischem A* und Ausweichverhalten: https://gdcvault.com/play/1028036/Pathing-in-Age-of-Empires
  - Neuberechnung bei Bau und Zerstörung, auch teilweise: https://github.com/Warzone2100/warzone2100/pull/3078
  - Bekannte Schwächen: lokale Sackgassen und Vorberechnungszeit.

## Umfang

**Gehört dazu:**

- Grobe Abschnitte mit Übergängen, feine Flussfelder je Ziel
- Teilweise Neuberechnung bei Änderungen
- Ausweichen zwischen Einheiten
- Ebenen für Boden und spätere Mauerkronen

**Gehört nicht dazu:**

- Kampfverhalten (Task_12)
- Leitern (Task_14)

## Research vorab

Vom Nutzer für diesen Task gewählt. Vor dem ersten Code (aber nach der `RUN_`-Umbenennung) wird die Theorie aufgearbeitet. Erst wenn die Aufarbeitung steht, beginnen die Umsetzungsschritte.

<!-- RESEARCH-OFFEN: Nach Abschluss der Aufarbeitung Link eintragen und diese Zeile löschen. -->

- **Zu klärende Fragen:** Welche Abschnittsgröße passt zu 256 mal 256 Feldern? Wie bleiben Teilberechnungen deterministisch? Wie bewegen sich Gruppen durch Tore und Furten ohne Stau?
- **Vorgegebene Quellen / Normen / Referenzwerte:** keine vom Nutzer vorgegeben; Ausgangspunkt sind die Links unter "Relevantes Vorwissen"
- **Freigabe durch den Nutzer vor der Umsetzung:** nein – nur informieren, wenn das Ergebnis vom Plan dieses Tasks abweicht

Vorgehen:

1. Recherchieren (Websuche, Fachliteratur, Dokumentation, Papers). Quellen mit Link notieren; keine Formel ohne Quelle oder eigene Herleitung übernehmen.
2. Die Theorie in `docs/research/Task_11-<thema>.md` aufarbeiten: Modell und Formeln mit Einheiten, betrachtete Varianten mit Vor- und Nachteilen, gewählter Ansatz mit Begründung, Gültigkeitsgrenzen und Annahmen, numerische Fallstricke.
3. **Testorakel ableiten:** Referenzwerte, analytische Lösungen, Grenzfälle oder Erhaltungsgrößen festhalten, gegen die die Tests in `tests/` prüfen. Die Tests prüfen gegen diese Werte, nicht gegen die eigene Implementierung.
4. Weicht das Ergebnis vom Plan dieses Tasks ab, Umsetzungsschritte und Akzeptanzkriterien anpassen und den Nutzer informieren, bevor Code entsteht. Ist oben eine Freigabe verlangt, die Aufarbeitung dem Nutzer vorlegen und erst nach seiner ausdrücklichen Zustimmung mit der Umsetzung beginnen.
5. Link auf die Aufarbeitung hier eintragen: **Aufarbeitung:** `docs/research/…`

## Umsetzungsschritte

1. Abschnitte und Übergänge aufbauen.
2. Flussfelder zwischenspeichern und gemeinsam nutzen.
3. Nur betroffene Abschnitte neu berechnen und die Arbeit auf mehrere Takte verteilen, aber deterministisch.
4. Ausweichen mit Ganzzahlen umsetzen.
5. Einfache Wegsuche aus Task_08 ersetzen.
6. Anzeige der Felder für die Fehlersuche ergänzen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- 300 Einheiten durchqueren eine Furt und kommen alle an.
- Ein versperrter Weg führt zu Umweg oder klarer Meldung ("Dorthin führt kein Weg.", der Trupp bleibt stehen), nie zu endlosem Zittern.
- Ergebnis der Teilberechnung entspricht der vollen Berechnung.
- Prüfsummen bleiben in allen Browsern gleich.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- 800 Einheiten brauchen im Mittel höchstens 8 ms je Takt auf dem Laptop.

## Offene Fragen / Annahmen

- Annahme: 8 ms Budget im Worker. Task_03 spricht nicht dagegen: Die Anzeige braucht auf der CPU im Median höchstens rund 1 ms je Bild (mit 300 einzeln gezeichneten Gebäuden bis rund 2 ms). Simulation und Anzeige zusammen sind noch nicht gemessen.

## Notizen zu diesem Task

- **Aus Task_04 (2026-12-25):** Entfernungsfelder je Ziel, Platztausch und Ausweichen bestehen (`path.rs`, `movement.rs`). Bekannt offen: je ein hängender Ritter beim Sturm auf "mittel" 1061 und 3159. Die Tests `passing`, `to_and_fro`, `at_the_goal` und `crowd` müssen auch mit neuer Wegfindung bestehen.

- **Aus Task_05 (2026-12-25):** 800 Soldaten im Gedränge brauchten rund 9,9 ms je Takt in Chrome (Agentenmessung), mehr als die geplanten 8 ms. Neue Zustandsfelder in die Feldlisten aufnehmen (`store.rs`).

- **Aus Task_07 (2026-12-25):** Auf dem großen Land dauern einzelne Schritte nativ bis 58 ms, wenn viele Trupps zugleich neue Wege brauchen. Neue Wegfindung auch auf 256 Feldern messen (`tests/sim/land_tempo.rs`).

- **Aus Task_08 (2026-12-26):** `ways_changed` verwirft bei jedem Fertigwerden und Abreißen eines Hauses oder Wegs alle Wegefelder; im künstlichen Fall dauerte ein Schritt dadurch bis 236 ms. Felder haben ungleiche Laufkosten (Weg 7, Gras 10), das muss die neue Wegfindung übernehmen.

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
