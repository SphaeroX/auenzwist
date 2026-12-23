# Task_06: Kamera und Steuerung für Maus, Tastatur und Touch

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_06.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Das Spiel lässt sich auf Desktop, Tablet und Handy sicher bedienen.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_02 und Task_05 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Bedientabelle aus Task_02 ist verbindlich.

## Umfang

**Gehört dazu:**

- Verschieben, Drehen, Zoomen
- Einzel- und Rahmenauswahl, Gruppen
- Bewegen, Bauen, Abbrechen
- Tastenbelegung ändern

**Gehört nicht dazu:**

- Kampfbefehle (Task_12)

## Umsetzungsschritte

1. Eingaben über Pointer Events in gemeinsame Spielaktionen übersetzen.
2. Kamera mit Grenzen und Trägheit bauen.
3. Touch-Gesten klar trennen: ein Finger, zwei Finger, langes Drücken.
4. Tastaturbedienung und sichtbaren Fokus der Oberfläche sicherstellen.
5. Einstellungen lokal speichern.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Maus und Touch erzeugen für dieselbe Absicht denselben Befehl.
- Zwei-Finger-Zoom löst keine Auswahl aus.
- Kamera verlässt die Karte nicht.
- Geänderte Tasten bleiben nach Neuladen erhalten.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Browser-Tests laufen in Desktop- und Handyprofil.
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Keine.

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
