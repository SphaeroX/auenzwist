# Task_06: Kamera und Steuerung für Maus, Tastatur und Touch

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_06.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Das Spiel lässt sich am Computer sicher bedienen. Tablet und Handy laufen mit, wenn es ohne Extraaufwand geht.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_02 und Task_05 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Verbindlich ist `docs/design/screens/CONTROLS.md`: Bedientabelle (1), Zustände und Tasten (2.1, 2.2), Gesten (2.3), Abbrechen (2.4), Browser und Tastatur (2.5), Tastaturweg der Karte (2.6), feste Teile (3.0, 3.1, 3.5), Menü (4.6).
  - Tafeln in `docs/design/screens/project/`: `Controls`, `Main`, `DeskMain`, `DeskMap`, `PhoneMap`, `DeskMenu`, `PhoneMenu`, `PhonePortrait`.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Vom Nutzer so abgenommen: Am Handy verdeckt die offene Karte kurz mehr Welt als sonst erlaubt, etwa ein Drittel bleibt frei.

## Umfang

**Gehört dazu:**

- Verschieben, Drehen, Zoomen
- Einzel- und Rahmenauswahl, Gruppen
- Bewegen, Bauen, Abbrechen
- Tastenbelegung ändern, Schalter "Tastenkürzel aus"
- Karte als Auflage mit Knöpfen für Zoomen, Drehen und "Burg"; Menü mit Tempo und "Einstellungen"; Hinweis im Hochformat während der Partie nur, wenn er ohne Extraaufwand mitläuft. Die Auflage zeigt zunächst ein einfaches Bild der festen Karte, das erzeugte Kartenbild folgt in Task_07

**Gehört nicht dazu:**

- Kampfbefehle (Task_12), Marktrechte in der Karte, "Speichern" und "Partie verlassen" (Task_17), Forschung (Task_18)

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): das Fenster "Einstellungen" mit der Tastenbelegung und die Gruppenwahl "Merken als 1, 2, 3" (`CONTROLS.md` 3.4).
2. Eingaben über Pointer Events in gemeinsame Spielaktionen übersetzen.
3. Kamera mit Grenzen und Trägheit bauen.
4. Touch-Gesten klar trennen: ein Finger, zwei Finger, langes Drücken. Schwellen aus `CONTROLS.md` 2.3 sind Startwerte; eine Prüfung am Gerät ist nicht nötig.
5. Tastaturbedienung und sichtbaren Fokus der Oberfläche sicherstellen. Android-Zurück als Abbrechen nur, wenn es ohne Extraaufwand geht.
6. Einstellungen lokal speichern.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Maus und Touch erzeugen für dieselbe Absicht denselben Befehl.
- Zwei-Finger-Zoom löst keine Auswahl aus.
- Kamera verlässt die Karte nicht.
- Geänderte Tasten bleiben nach Neuladen erhalten.
- Eine im selben Zustand schon belegte Taste wird abgelehnt und die belegende Aktion genannt.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Browser-Tests laufen im Desktopprofil.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Keine.

## Notizen zu diesem Task

- **Aus Task_04 (2026-12-25):** Kamera, Einzel- und Rahmenauswahl, Bewegen, Bauen, Abbrechen, Kartenauflage und Menü mit Tempo laufen in der Demo (`src/input/`, `src/ui/`). Prüfen und vertiefen statt neu bauen. Es fehlen Tastenbelegung, Gruppen und Einstellungen.

- **Entwurf (2026-12-25):** acht Tafeln für Einstellungen und Gruppenwahl, vom Agenten entschieden (Auftrag vom 2026-12-25), nicht vom Nutzer abgenommen. Sie liegen im Artefakt (Version `1798215698-673b`) und in `docs/design/screens/project/`.
- **Nachweise (2026-12-25):** 1031 Unit-Tests, 16 Browser-Tests im Desktopprofil und der Partievergleich in Firefox und WebKit bestanden. Aufnahmen aus dem Spiel in 1440 x 900 mit den Tafeln verglichen.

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

- **Umgesetzt (und Abweichungen vom Plan):** Fenster "Einstellungen" mit 30 änderbaren Tasten und "Tastenkürzel aus", Gruppen 1 bis 3, Kameragrenzen mit An- und Auslauf, getrennte Touch-Gesten, Tastaturweg durch alle Fenster. Weggelassen, weil das Ziel der Computer ist: Hinweis im Hochformat und Android-Zurück.
- **Learnings & Stolpersteine:** Der Auslauf der Kamera darf eine laufende Fahrt nicht abbrechen (`CameraPose.isTravelling`). Bei mehreren Maustasten zählt `event.buttons`, nicht nur das Loslassen. Öffnet sich ein Fenster, müssen begonnene Gesten verfallen und die Leinwand `inert` sein.
- **Wichtige Entscheidungen und ihre Gründe:** Eine belegte Taste wird abgelehnt, nie getauscht, damit keine Aktion unbemerkt ihre Taste verliert. Pfeile, Eingabe, Rücktaste, Esc, Tab und Umschalt bleiben fest, weil sie den Weg ohne Maus tragen. Regeln: `CONTROLS.md` 2.7 und 3.4.
- **Auswirkungen auf Folge-Tasks:** Neue Aktionen mit Taste in `src/input/keys.ts` eintragen; Anzeige, Einstellungen und Konfliktprüfung folgen daraus. Neue Fenster über den vorhandenen Weg in `src/ui/parts/dialogs.ts` öffnen. Notiz in Task_17.
- **Hinweise zu Tests und Befehlen:** Eingaben als echte Ereignisse über `tests/support/input-page.ts` prüfen, nicht nur die Methoden von `Match`. `npm test` nicht neben den Browser-Tests laufen lassen, sonst reißen Zeitgrenzen. Ungeprüft: echte Touchgeräte und Vorleseprogramme.
