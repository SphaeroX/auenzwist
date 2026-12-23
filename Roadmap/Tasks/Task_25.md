# Task_25: Eroberungskarte

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_25.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Einzelne Partien ergeben zusammen ein wachsendes Reich und einen Grund, weiterzuspielen.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_18, Task_20 und Task_21 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Fortschritt ergänzt das Kernspiel und ersetzt es nicht. Boni gelten nur im Einzelspieler, damit Online-Partien fair bleiben.

## Umfang

**Gehört dazu:**

- Zufällig erzeugtes Flussland mit etwa 15 Gebieten
- Gebiete mit eigenen Regeln, etwa Moor, Brückenstadt oder Käsetal
- Auswahl aus drei Boni nach jedem Sieg
- Familien reagieren zwischen den Partien
- Abschluss und Neustart mit neuer Variante

**Gehört nicht dazu:**

- Online-Eroberung
- Käufe, tägliche Pflichtaufgaben

## Umsetzungsschritte

1. Reich aus einem Startwert erzeugen.
2. Gebiete in Partieeinstellungen übersetzen.
3. Boni so gestalten, dass sie Spielweisen öffnen statt nur Werte zu erhöhen.
4. Verlorene Partien mit Folgen, aber ohne Sackgasse behandeln.
5. Speicherstand und Kartenansicht umsetzen.
6. Kompletten Durchlauf mit dem Nutzer probespielen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Jede erzeugte Eroberungskarte ist gewinnbar.
- Boni wirken nie in Online-Partien.
- Speicherstand übersteht Neuladen, Export und Import.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- 200 simulierte Eroberungen enden ohne Sackgasse.
- Mindestens zehn Gebietsarten unterscheiden sich durch eine eigene Regel.
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Annahme: ein Durchlauf umfasst 6 bis 8 Partien.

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
