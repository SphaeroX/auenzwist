# Task_09: Volk, Nahrung und Stimmung

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_09.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Die Bewohner reagieren nachvollziehbar darauf, wie gut für sie gesorgt wird.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_08 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Eigenes Modell: Jeder Haushalt hat drei Bedürfnisse, nämlich Essen, Geborgenheit und Geselligkeit. Die Stimmung ergibt sich daraus und nennt immer ihre Gründe.

## Umfang

**Gehört dazu:**

- Wohnhäuser, Haushalte, Zuzug und Wegzug
- Fischer, Gemüsegarten, Käserei
- Brunnen, Schenke, Festwiese
- Automatische Arbeitsverteilung mit Vorrang je Gebäude

**Gehört nicht dazu:**

- Brot-, Tuch- und Handelsketten (Task_10)
- Gerüchte (Task_20)

## Umsetzungsschritte

1. Bedürfnisse und Stimmungsberechnung als reine Funktionen umsetzen.
2. Vielfalt beim Essen belohnen statt nur Menge.
3. Zu- und Wegzug mit Verzögerung einbauen, damit die Stimmung nicht sprunghaft wirkt.
4. Arbeitskräfte verteilen und fehlende Kräfte anzeigen.
5. Stimmungsfenster mit den drei wichtigsten Gründen bauen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Ohne Nahrung sinkt die Stimmung und Haushalte ziehen nach der Frist weg.
- Zwei Nahrungsarten wirken besser als die gleiche Menge einer Art.
- Arbeitsplätze werden nach Vorrang besetzt.
- Die Summe der angezeigten Gründe entspricht dem Stimmungswert.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Eine versorgte Siedlung wächst, eine vernachlässigte schrumpft; beides ist als Simulationstest belegt.
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Zahlenwerte sind Startwerte bis Task_10.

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
