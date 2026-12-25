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
- **Vorgaben aus dem Interview:** Eigene Welt "Flussland der Märkte": helle Auen, Mühlen, Brücken, rivalisierende Adelshäuser. **Vom Nutzer am 2026-12-23 geändert:** glaubwürdiges Rittermittelalter statt heiterem Comic-Ton, keine Fabelwesen. 3D mit natürlichen Proportionen und Materialien. Heller, sonniger Stil mit gut lesbaren Kontrasten (Annahme, siehe unten). Desktop, Tablet und Handy. Es gibt kein vorhandenes Logo und keine Markenfarben. Nichts darf an Namen, Logo, Figuren, Oberfläche oder Grafik eines bestehenden Spiels angelehnt sein.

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

- **Abgenommen am:** 2026-12-23
- **Artefakt (Link/Pfad, Stand):** https://claude.ai/artifact/Dvb1QBEi7eWwdAqTBYbVMJ, vorgelegte Version `1798032916-5506`; lokaler Stand in `docs/design/auenzwist-design-system/`. Danach wurde nur der Vermerk zur Abnahme im Markenbuch geändert.
- **Zustimmung des Nutzers (wörtlich):** "Ja, abgenommen" auf die Frage "Nimmst du das Design-System so ab, oder soll ich noch etwas ändern?". Dabei genannt: nur helle Oberfläche und die vier Hausnamen.
- **Änderungen gegenüber dem ersten Entwurf:** Richtung Flusskarte gewählt, danach Welt, Figuren, Wappen, Schriftzug und Texte vom comichaften Stil auf glaubwürdiges Rittermittelalter umgestellt; Goldähr in Garbenau umbenannt; Zahlen in Alegreya Sans.

## Akzeptanzkriterien

- Alle unter "Umfang" genannten Bausteine sind im Artefakt mit ihren Zuständen sichtbar.
- Text erreicht Kontrast nach WCAG AA (4,5:1, großer Text 3:1); die Werte sind notiert.
- Der Nutzer hat das Design ausdrücklich abgenommen; der Abschnitt "Abnahme" ist vollständig ausgefüllt.
- `Roadmap/README.md` (Abschnitt "Design-Referenz") und `docs/design.md` enthalten den abgenommenen Stand.

## Offene Fragen / Annahmen

- Geklärt: Die Oberfläche hat nur einen hellen Modus (mit der Abnahme bestätigt).
- Auenzwist ist ein Arbeitstitel. Eine Websuche fand am 23.12.2026 keine Treffer, eine Markenprüfung fehlt.

## Notizen zu diesem Task

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

- 2026-12-23: Artefakt (privat): https://claude.ai/artifact/Dvb1QBEi7eWwdAqTBYbVMJ. Es enthält drei Stilrichtungen zur Auswahl: Marktplane, Flusskarte, Holzspiel. Noch keine Abnahme.
- 2026-12-23: Der Nutzer wählt die Richtung **Flusskarte** (wörtlich: "Flusskarte"). Das ist die Stilwahl, nicht die Abnahme des Design-Systems.
- 2026-12-23: Änderungswunsch des Nutzers (wörtlich): "Also die Ereignisse und Dinge ist zu comichaft. Es soll schon wie Ritter wirken und so. Also nicht irgendwelche Fabelwesen, sondern wie richtige Ritter und Mittelalter." Der erste Ausbau wurde gestoppt; Welt, Figuren, Wappen, Schriftzug und Texte werden neu entworfen.
- 2026-12-23: Neuer Entwurf "Ritterkarte" im selben Artefakt vorgelegt, noch keine Zustimmung. Vorgeschlagene Häuser: Goldähr, Sturmhut, Binsenfurt, Quendelstein. Goldähr liegt nah an der Handelsmarke "Goldähren" und braucht vor der Veröffentlichung einen anderen Namen. Die Bilder sind Standbilder mit 0,6 bis 1,6 Millionen Dreiecken je Figur; für das Spiel sind stark vereinfachte Modelle nötig (Task_03).
- 2026-12-23: Der Nutzer stimmt der Richtung "Ritterkarte" zu (wörtlich: "Ja, so ausarbeiten"). Das gilt der Ausarbeitung, nicht der Abnahme des fertigen Design-Systems.
- 2026-12-23: Vollständiges Design-System im Artefakt zur Abnahme vorgelegt. Häuser: Garbenau (statt Goldähr), Sturmhut, Binsenfurt, Quendelstein.
- Kontraste: 29 Farbpaare berechnet, alle erfüllt. Kleinster im Browser gemessener Textkontrast 5,15:1 (deaktivierte Elemente), kleinster Rand 3,72:1. Ziele mindestens 44 px. Bei 800 x 360: Vorratsleiste 47 px, Bauleiste offen 86 px, geschlossen 48 px. Nur in Chrome geprüft.
- Echtzeitprobe einer stehenden Burgszene (1600 x 900, 1,58 Mio. Dreiecke und 240 Zeichenaufrufe im Bild, mit Schatten 2,57 Mio. und 473): RTX 4080 Laptop 2,7 ms, Intel UHD 148 ms (nicht spielbar). Mittelklasse und Handy nicht gemessen. Wichtig für Task_03: Entfernungsstufen, Weglassen unsichtbarer Teile, weniger Zeichenaufrufe.
- Bekannte Grenzen: Gesichter zu glatt für Nahaufnahmen; Hochformat unter 600 px braucht in Task_02 ein eigenes Konzept; Gefahrknopf bei hover, Fokusring und kompakte Schriftgrößen haben noch keine eigenen Tokens.
- Bekannte Punkte: Bei 800 x 360 verdecken Dialog, Meldung und Bauleiste viel Spielwelt; sie müssen dort einklappbar sein (Task_02). Eigenständigkeit bisher nur nach Augenschein geprüft.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitte "Design-Abnahme" und "Abschluss- und Archivierungs-Workflow".

- [x] Design vom Nutzer ausdrücklich abgenommen, Abschnitt "Abnahme" ausgefüllt
- [x] `Roadmap/README.md` (Design-Referenz) und `docs/design.md` aktualisiert
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks geprüft: UI-Tasks verweisen auf das abgenommene Design
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

- **Umgesetzt (und Abweichungen vom Plan):** Design-System mit Tokens, 7 Bedienbausteinen, Schriftzug, 34 Icons, 4 Wappen und Stilblättern für Welt, Bauten und Figuren. Zusätzlich liegt der abgenommene Stand im Projekt, weil das Artefakt privat ist. Einstieg: `docs/design.md`.
- **Wichtige Design-Entscheidungen und ihre Gründe:** Oberfläche wie eine gezeichnete Flusskarte, Welt wie um 1300. Kräftige Farbe nur am Wappentuch, damit Häuser erkennbar bleiben. Zahlen in Alegreya Sans, weil "118" in Alegreya wie "II8" aussieht. Stimmung als Glocke statt als Gesicht, passend zum ernsten Ton.
- **Was der Nutzer ausdrücklich wollte oder abgelehnt hat:** Abgelehnt: comichafte Ereignisse und Dinge, Fabelwesen. Gewollt: richtige Ritter und Mittelalter. Früh Bilder zeigen; der Tonfehler fiel erst am Ausbau auf.
- **Auswirkungen auf Folge-Tasks (Tokens, Komponenten, Screens):** Task_02 ergänzt fehlende Tokens, Hochformat und Darstellungen in der Welt. Task_03 muss die Szene stark vereinfachen: Intel UHD schafft sie nur mit rund 7 Bildern pro Sekunde. Task_04 übernimmt `tokens.json` und liefert die Schriften selbst aus. Task_12 nutzt die Truppen aus `WorldFigures`, Task_16 die abgenommenen Häuser.
