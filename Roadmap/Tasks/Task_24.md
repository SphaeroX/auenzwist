# Task_24: Online mit bis zu 4 Spielern

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_24.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Freunde spielen in Teams oder jeder gegen jeden, auch wenn jemand kurz die Verbindung verliert.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_23 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `States` (Verbindung verloren, mit Restzeit bis zur KI-Übernahme), `DeskEnd`, `PhoneEnd`. Texte: `docs/design/screens/SCREENS.md`, Abschnitte 4 und 8.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Der Spielstand für den Wiedereinstieg wird nur übertragen. Online gibt es kein Speichern (Nutzer, 2026-12-23).
  - Das langsamste Gerät bremst alle. Die gemeinsame Einheitenobergrenze aus Task_03 gilt deshalb unverändert.

## Umfang

**Gehört dazu:**

- Teams, geteilte Sicht, vorgefertigte Signale
- Wiedereinstieg durch Spielstand und Befehlsliste
- KI übernimmt nach einer Frist
- Gemischte Partien mit KI

**Gehört nicht dazu:**

- Zuschauer
- Freier Chat

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Signale, Teams und geteilte Sicht sowie die Auswertung mit drei oder vier Häusern (gezeichnet sind nur zwei).
2. Rundenlogik auf vier Spieler erweitern.
3. Spielstand komprimiert von einem Mitspieler übertragen und per Prüfsumme bestätigen.
4. KI-Übernahme als regulären Befehl umsetzen, damit alle gleich rechnen.
5. Langsame Geräte erkennen und die Geschwindigkeit gemeinsam anpassen.
6. Signale auf der Karte einbauen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Wiedereinstieg nach 60 Sekunden führt zur gleichen Prüfsumme.
- KI übernimmt bei allen im selben Takt.
- Ein langsames Gerät führt nicht zum Abbruch.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Automatisierte Partie mit vier Browsern läuft 30 Minuten synchron.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Frist bis zur KI-Übernahme: 90 Sekunden (Annahme).

## Notizen zu diesem Task

- **Aus Task_07 (2026-12-25):** Der Generator kann 3 und 4 Startplätze, die Partie bisher nur zwei Häuser. Rohstoffwege weichen auch dort höchstens 10 % ab, Marktwege bis 40 %.

- **Aus Task_16 (2026-12-30):** `Houses` kennt genau zwei Häuser (`crates/sim/src/houses.rs`), der Gegner ist überall `1 - self.player`, und Brief und Friede gelten zwischen zwei Seiten (`truce.rs`).

- **Aus Task_17 (2026-12-31):**
  - **Marktrechte zählen für genau zwei Seiten** (`held` in `crates/sim/src/rights.rs`, `RIGHT` in `protocol.ts`, Anzeige in `src/ui/rights.ts`). Für Teams und 3 oder 4 Häuser Regel, Schnittstelle, Lasche und Karte erweitern.
  - **Wiedereinstieg:** Nachrechnen dauert in Chrome für 40 Spielminuten 3,3 s (128 Felder) und 7,3 s (256), auf langsamen Rechnern bis zu einer halben Minute, und der Worker antwortet so lange nicht. Der Stand eines Mitspielers samt Prüfsumme ist schneller; `load` allein schützt aber nicht vor gefälschten Daten.

- **Aus Task_18 (2027-01-01), Forschung:** Zoll und Karren rechnen mit genau zwei Seiten (`1 - owner` in `crates/sim/src/commerce.rs`), die Einschließung (`campaign.rs`) ist nur mit zweien geprüft. Für 3 und 4 Häuser festlegen, wer wem Zoll zahlt und wessen Trupps einen Ring schließen.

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
