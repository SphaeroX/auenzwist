# Task_20: Gerüchte und Handelsfamilien

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_20.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Stimmung wird zu einem eigenen, witzigen Spielfeld neben Wirtschaft und Krieg.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_19 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Gerüchte sind harmlos und albern, etwa "Der Burgherr schläft mit Socken". Keine Beleidigungen, keine freie Texteingabe; damit ist keine Moderation nötig.

## Umfang

**Gehört dazu:**

- Gerüchte entstehen an Schenken und reisen mit Händlern
- Streuen, widerlegen oder umdrehen
- Eigene Handelsfamilien stellen Bitten und feiern Feste

**Gehört nicht dazu:**

- Freier Chat

## Umsetzungsschritte

1. Ausbreitung über Handelswege als einfaches Modell umsetzen.
2. Wirkung begrenzen und in den Stimmungsgründen anzeigen.
3. Bitten der Familien mit Belohnung und Folgen beschreiben.
4. Mindestens 40 Gerüchte auf Deutsch in der Sprachdatei schreiben.
5. KI-Familie Quendel darauf spezialisieren.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Ohne Handelsverbindung erreicht ein Gerücht keinen Gegner.
- Die Gesamtwirkung überschreitet die Obergrenze nie.
- Widerlegen entfernt die Wirkung vollständig.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Gerüchte allein können eine gut versorgte Siedlung nicht entvölkern; ein Simulationstest belegt das.
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Höhe der Obergrenze durch Balancelauf bestimmen.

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
