# Task_01: Design-System festlegen (Abnahme)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt, insbesondere den Abschnitt "Design-Abnahme".
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_01.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendetwas erstellt** wird.

**Typ: Design-Abnahme** – Dieser Task schreibt keinen Anwendungscode. Er ist erst fertig, wenn der Nutzer das Design ausdrücklich abgenommen hat.

## Ziel

Auenzwist bekommt eine eigene, wiedererkennbare Gestaltung für Bedienoberfläche und 3D-Welt, an die sich alle späteren Tasks halten.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Keine.
- **Vorgaben aus dem Interview:** Eigene Welt "Flussland der Märkte": helle Auen, Mühlen, Brücken, streitlustige Handelsfamilien, heiterer Ton. Stilisiertes 3D mit klaren Formen. Heller, sonniger Stil mit gut lesbaren Kontrasten (Annahme, siehe unten). Desktop, Tablet und Handy. Es gibt kein vorhandenes Logo und keine Markenfarben. Nichts darf an Namen, Logo, Figuren, Oberfläche oder Grafik eines bestehenden Spiels angelehnt sein.

## Umfang

**Gehört dazu:**

- Farben, Schriften (freie Lizenz, selbst gehostet), Abstände, Radien, Schatten, eigene Icons
- Knöpfe, Bauleiste, Ressourcenanzeige, Dialog, Meldung, Schieberegler, Tooltip samt Zuständen hover, focus, gedrückt, deaktiviert, Fehler
- 3D-Stilblatt: Farbpalette, Proportionen, Detailgrad, Licht, vier Familienfarben samt Wappenformen
- Schriftzug für den Arbeitstitel Auenzwist

**Gehört nicht dazu:**

- Anwendungscode jeder Art, auch keine Theme- oder Token-Datei im Code (das übernimmt der erste Code-Task).

- Ganze Screens (Task_02)
- Fertige 3D-Modelle

## Umsetzungsschritte

1. Das Design als Claude-Design-Artefakt anlegen: Artifact-Tool mit `action: "quickstart"` aufrufen (intent: "other") und den dort genannten Typ verwenden. Ohne Artifact-Tool eine eigenständige HTML-Datei unter `docs/design/` anlegen.
2. Zwei bis drei kurze Stilrichtungen innerhalb der Vorgaben zeigen und den Nutzer wählen lassen.
3. Die gewählte Richtung zum Design-System ausarbeiten.
4. Teamfarben zusätzlich über Wappenform unterscheidbar machen, damit Farbfehlsichtige Freund und Feind erkennen.
5. Touch-Ziele mit mindestens 44 px Kantenlänge anlegen.
- Dem Nutzer den Link nennen, die wichtigsten Entscheidungen kurz erklären und ausdrücklich um Abnahme oder Änderungswünsche bitten.
- Änderungswünsche am selben Artefakt umsetzen und erneut vorlegen, bis der Nutzer ausdrücklich zustimmt.
- Abnahme unten im Abschnitt "Abnahme" dokumentieren, Link und Stand in `Roadmap/README.md` unter "Design-Referenz" eintragen, die abgenommenen Werte in `docs/design.md` festhalten.

## Abnahme

Ersetzt bei diesem Task die automatisierten Tests. Erst ausfüllen, wenn der Nutzer ausdrücklich zugestimmt hat; der Agent erklärt das Design nie selbst für abgenommen.

<!-- ABNAHME-OFFEN: Nach der ausdrücklichen Zustimmung des Nutzers ausfüllen und diese Zeile löschen. -->

- **Abgenommen am:**
- **Artefakt (Link/Pfad, Stand):**
- **Zustimmung des Nutzers (wörtlich):**
- **Änderungen gegenüber dem ersten Entwurf:**

## Akzeptanzkriterien

- Alle unter "Umfang" genannten Bausteine sind im Artefakt mit ihren Zuständen sichtbar.
- Text erreicht Kontrast nach WCAG AA (4,5:1, großer Text 3:1); die Werte sind notiert.
- Der Nutzer hat das Design ausdrücklich abgenommen; der Abschnitt "Abnahme" ist vollständig ausgefüllt.
- `Roadmap/README.md` (Abschnitt "Design-Referenz") und `docs/design.md` enthalten den abgenommenen Stand.

## Offene Fragen / Annahmen

- Annahme: Die Oberfläche hat nur einen hellen Modus. Bei der Abnahme bestätigen lassen.
- Auenzwist ist ein Arbeitstitel. Eine Websuche fand am 23.12.2026 keine Treffer, eine Markenprüfung fehlt.

## Notizen zu diesem Task

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitte "Design-Abnahme" und "Abschluss- und Archivierungs-Workflow".

- [ ] Design vom Nutzer ausdrücklich abgenommen, Abschnitt "Abnahme" ausgefüllt
- [ ] `Roadmap/README.md` (Design-Referenz) und `docs/design.md` aktualisiert
- [ ] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [ ] Folge-Tasks geprüft: UI-Tasks verweisen auf das abgenommene Design
- [ ] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

<!-- ERKENNTNISSE-OFFEN: Vor der Archivierung ausfüllen und diese Zeile löschen. -->

Vor der Archivierung vom Agenten auszufüllen. Schreibe so, dass ein Agent, der diesen Task nie gesehen hat, davon bei späteren Tasks profitiert:

- **Umgesetzt (und Abweichungen vom Plan):**
- **Wichtige Design-Entscheidungen und ihre Gründe:**
- **Was der Nutzer ausdrücklich wollte oder abgelehnt hat:**
- **Auswirkungen auf Folge-Tasks (Tokens, Komponenten, Screens):**
