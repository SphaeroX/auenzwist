# Task_20: Gerüchte und Adelshäuser

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_20.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Stimmung wird zu einem eigenen Spielfeld neben Wirtschaft und Krieg.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_19 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: Bitten der Häuser nutzen das Muster aus `DeskLetter` und `PhoneLetter`.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Gerüchte klingen glaubwürdig mittelalterlich, etwa "Der Vogt hält Korn zurück" (Tonregel in der README). Keine Beleidigungen, keine freie Texteingabe; damit ist keine Moderation nötig.

## Umfang

**Gehört dazu:**

- Gerüchte entstehen an Schenken und reisen mit Händlern
- Streuen, widerlegen oder umdrehen
- Eigene Adelshäuser stellen Bitten und feiern Feste

**Gehört nicht dazu:**

- Freier Chat

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Gerüchte streuen, widerlegen und umdrehen.
2. Ausbreitung über Handelswege als einfaches Modell umsetzen.
3. Wirkung begrenzen und in den Stimmungsgründen anzeigen.
4. Bitten der Häuser mit Belohnung und Folgen beschreiben.
5. Mindestens 40 Gerüchte auf Deutsch in der Sprachdatei schreiben.
6. KI-Haus Quendelstein darauf spezialisieren.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Ohne Handelsverbindung erreicht ein Gerücht keinen Gegner.
- Die Gesamtwirkung überschreitet die Obergrenze nie.
- Widerlegen entfernt die Wirkung vollständig.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Gerüchte allein können eine gut versorgte Siedlung nicht entvölkern; ein Simulationstest belegt das.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Höhe der Obergrenze durch Balancelauf bestimmen.

## Notizen zu diesem Task

- **Aus Task_16 (2026-12-30):** Häuser unterscheiden sich über Gewichte in `crates/sim/src/houses.rs`. Garbenaus Markt bringt dem Haus bisher keinen Vorteil, eine Ausgabe für Münzen fehlt. Quendelsteins Kundschafter gehören hierher. Nach neuen Fähigkeiten mit `house_balance.rs` neu ausgleichen.

- **Aus Task_17 (2026-12-31):** Im Stimmungsfenster stehen "Wasser für dein Volk +5" und "Wasser fehlt" zugleich, wenn nur manche Häuser trocken sind. Zwei Tests legen "Wasser fehlt" fest, Änderung nur mit Freigabe des Nutzers. Neue Gründe wie Gerüchte so benennen, dass sie den Bewertungen darunter nicht widersprechen. Meldungen konkurrieren jetzt mit denen der Marktrechte (`src/ui/rights.ts`).

- **Aus Task_18 (2027-01-01), Forschung:** Jedes Haus erforscht einen eigenen Weg (`crates/sim/src/scholar.rs`), nutzt ihn über `practice.rs`. Mit Forschung liegen die Häuser weit auseinander: Garbenau auf "mittel" 34 %, Binsenfurt 60 und 62 %. Nach neuen Fähigkeiten mit und ohne Forschung messen (`research_ways.rs`, `docs/demo.md`). Die Reihenfolge je Haus steht in `research_practice.rs`, Änderung nur mit Freigabe des Nutzers.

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
