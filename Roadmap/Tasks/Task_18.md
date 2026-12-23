# Task_18: Forschungswege

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_18.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Spieler prägen jede Partie durch wenige, spürbare Entscheidungen.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_17 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).

## Umfang

**Gehört dazu:**

- Drei Wege: Handel, Festungsbau, Kriegskunst, mit je fünf Stufen
- Auf Stufe 3 und 5 schließen sich Möglichkeiten aus
- KI wählt passend zur Familie

**Gehört nicht dazu:**

- Dauerhafte Boni (Task_25)

## Umsetzungsschritte

1. Forschung als Datendatei mit Voraussetzungen anlegen.
2. Schreibstube und Forschungsdauer umsetzen.
3. Vorteile zentral auf Spielwerte anwenden.
4. Forschungsfenster mit klarer Vorschau bauen.
5. KI-Auswahl ergänzen.
6. Balanceläufe erweitern.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Ausgeschlossene Forschung lässt sich nicht starten, auch nicht per direktem Befehl.
- Vorteile wirken genau einmal.
- Speichern und Laden erhält den Forschungsstand.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Kein Weg gewinnt im KI-Vergleich mehr als 60 %.
- Jede Stufe verändert eine Spielweise und nicht nur einen Prozentwert.
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Konkrete Stufen vor der Umsetzung kurz mit dem Nutzer abstimmen.

## Notizen zu diesem Task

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
