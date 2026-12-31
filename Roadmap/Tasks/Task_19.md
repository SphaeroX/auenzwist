# Task_19: Jahreszeiten und Ereignisse

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_19.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Partien verlaufen unterschiedlich, ohne dass der Zufall sie entscheidet.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_17 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: Ereignisse nutzen die Muster aus `DeskLetter`, `PhoneLetter` und der Meldung in `DeskMain`. Beginn im Frühling, Startwert 6 Tage je Jahreszeit: `docs/design/screens/CONTROLS.md`, Abschnitt 4.2.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).

## Umfang

**Gehört dazu:**

- Vier Jahreszeiten zu je etwa 3 Minuten
- Ereignisse: Markttag, Missernte, Nebelwoche, Fieber im Dorf, Turnier, Frühlingshochwasser (Tonregel in der README)
- Markttag auch selbst ausrufen, freigeschaltet durch Handel Stufe 5 (Forschung aus Task_18, `SCREENS.md` 3.1)
- Vorwarnung und mindestens zwei Reaktionen je Ereignis

**Gehört nicht dazu:**

- Physisches Fluten von Gelände (Task_21)

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Aussehen der Welt in den vier Jahreszeiten, Nacht und Wetter, soweit umgesetzt.
2. Jahreszeiten in Ernte, Heizbedarf und Licht einbauen.
3. Ereignisse als Datendateien mit Bedingungen beschreiben.
4. Ziehung aus dem Spielzufall; im Mehrspieler trifft jedes Ereignis alle vergleichbar.
5. Ereignisfenster ohne Zwangspause umsetzen.
6. KI-Reaktionen ergänzen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Gleicher Startwert ergibt dieselbe Ereignisfolge.
- Ein Ereignis wiederholt sich nicht direkt.
- Jede Reaktion bewirkt genau das Angekündigte.
- Einen Markttag ausrufen kann nur, wer die Stufe erforscht hat.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Im Vergleich mit und ohne Ereignisse verschiebt sich die Siegquote gleich starker KI um höchstens 5 Prozentpunkte.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Abschaltbar in den Partieeinstellungen (Annahme).

## Notizen zu diesem Task

- **Aus Task_17 (2026-12-31):**
  - **Abschaltbare Ereignisse** gehören in `Setup` (`crates/sim/src/save.rs`), sonst lassen sich Spielstände nicht nachrechnen; dann `FORMAT` erhöhen. Gleiches gilt für jede neue Einstellung einer Partie.
  - **Startseite:** Bei 1280 x 720 ist mit Kartenwahl und "Partie fortsetzen" kaum Platz für einen weiteren Schalter.
  - **Tage:** Ein Tag dauert 30 s, das steht nur klein im Fehdebrief und war im Probespiel nicht zu verstehen. Mit den Jahreszeiten sichtbar machen.
  - **Grafik:** Auf der Intel UHD bleibt in großen Siedlungen nichts übrig (fern 18 bis 20 ms statt 16,7). Licht und Wetter dort nachmessen (`docs/demo.md`, "Bildrate und Speicher einer gewachsenen Partie").
  - **Musik:** Die Stimmung kommt aus `moodOf` (`src/sound/music-mood.ts`), nur "ruhig" und "angespannt".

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
