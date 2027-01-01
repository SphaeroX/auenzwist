# Task_19: Jahreszeiten und Ereignisse

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_19.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Partien verlaufen unterschiedlich, ohne dass der Zufall sie entscheidet.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_17 und Task_18 archiviert.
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

- **Aus Task_18 (2027-01-01), Markttag:**
  - **Schon gebaut:** der selbst ausgerufene Markttag (Handel Stufe 5, H5b). Befehl `MARKET_DAY` (41), Regeln in `crates/sim/src/commerce.rs`: 40 Münzen und 20 Nahrung, 60 s lang 110 % beim Verkauf, zählt als Fest, danach 8 min Ruhe. Abgelehnt ohne Forschung, ohne fertigen Markt, in der Ruhezeit (`NotReady`) und mit Feinden im Umkreis von 14 Feldern um den Markt. Der Test "ausrufen kann nur, wer die Stufe erforscht hat" steht in `research_market_day.rs`.
  - **Fehlt noch:** Händler und Gäste, in Welt und Text. Die Vorschau der Stufe verspricht sie bewusst nicht (`research.marketDay.does` und `.how`, `SCREENS.md` 3.1). Kommen sie, beide Texte ergänzen.
  - **Entscheiden:** Was gilt, wenn das Ereignis "Markttag" auf einen ausgerufenen Tag oder in dessen Ruhezeit fällt? Es gibt je Spieler nur eine Zahl (`days`), aus der Ruhezeit, Preis und die Meldung `MarketDayOver` folgen. Ein zweiter Markttag darf sie nicht überschreiben, sonst verliert der Spieler bezahlte Zeit.
  - **Preis:** 110 % ist gegen Gewinn durch Kaufen und Verkaufen geprüft (`research_profit.rs`). Ein Ereignis, das Preise ändert, muss denselben Test bestehen, auch zusammen mit dem ausgerufenen Tag.
  - **Computer:** ruft ihn fast nie aus (`hold_market_day` in `practice.rs`, braucht ein volles Lager).
- **Aus Task_18, Forschung:**
  - **Partien mit und ohne Forschung:** Jede neue Partie im Spiel hat Forschung, ältere Spielstände und viele Tests nicht. Ohne Marke muss alles Wort für Wort gleich laufen. Jahreszeiten und Ereignisse brauchen deshalb einen eigenen Schalter in `Setup`, nicht den der Forschung.
  - **Neue Arten, Gründe und Linien:** Die festen Listen für Partien ohne Forschung dürfen nicht wachsen. Vorbild sind `RESEARCH_REASONS` und `EVERY_LINE` (`docs/architecture.md`, "Simulation: Forschung"). Auch die Längen bestehender Puffer stehen in Tests: Neues bekommt einen eigenen Puffer.
  - **Spielstand:** Der nächste freie Teilblock der Forschung beginnt mit -8.
  - **Frühlingshochwasser:** Gräben ändern das Gelände nicht, sie stehen nur im Zustand der Forschung (`moats` in `strongholds.rs`). Anlegestellen tragen jetzt Stapel und Zoll. Wird eine Furt gesperrt, betrifft das auch die Wege der Kaufleute und Karren und die Viertel einer Einschließung. Nach jeder Änderung `ways_changed` aufrufen.
  - **Missernte und Fieber** treffen den Kriegsweg am stärksten: Leute sind dort der Engpass, und er gewinnt auf "schwer" schon 58,6 ± 1,6 %. Nach dem Einbau die Siegquoten der Wege neu messen (`docs/demo.md`, "Forschungswege im Vergleich").
  - **Messen:** nur mit neuen Startwerten ab 1814000, benutzte im Bauplan von Task_18, Abschnitt 18, nachtragen. 5 Prozentpunkte sicher zu erkennen braucht je Seite etwa 1600 Partien (Zufallsfehler der Differenz 1,8 Punkte).
  - **Bildzeit:** Zahlen mit Gräben, Lagern, Karren und Stapeln stehen in `docs/demo.md`, "Bildrate einer großen Partie mit Forschung".
  - **Freigaben des Nutzers:** Solange Fallgatter und Zollrecht auf "Kommt noch" stehen (`RUN_Task_18.md`), ist der Markttag im Spiel nur über das Geleitrecht zu erreichen.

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
