# Task_02: Kern-Screens entwerfen (Abnahme)

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt, insbesondere den Abschnitt "Design-Abnahme".
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_02.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendetwas erstellt** wird.

**Typ: Design-Abnahme** – Dieser Task schreibt keinen Anwendungscode. Er ist erst fertig, wenn der Nutzer das Design ausdrücklich abgenommen hat.

## Ziel

Die wichtigsten Ansichten sind entworfen und abgenommen, bevor UI-Code entsteht.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_01 archiviert.
- **Design-System:** abgenommen, Einstieg `docs/design.md`. Bausteine übernehmen, nicht neu entwerfen. Ton: glaubwürdiges Rittermittelalter, nicht comichaft.
- **Bekannt aus Task_01:** Bei 800 x 360 verdecken Dialog, Meldung und Bauleiste viel Spielwelt und müssen einklappbar sein. Unter 600 px Breite ist die offene Bauleiste rund 390 px hoch.
- **Vorgaben aus dem Interview:** Bedienung auf dem Handy ist von Anfang an Pflicht. Eine Partie dauert 30 bis 45 Minuten, alleine gegen die KI oder online mit bis zu 4 Spielern. Kein Konto, keine Käufe, keine Werbung.

## Umfang

**Gehört dazu:**

- Startseite mit Schnellstart, Lobbys und Eroberungskarte
- Spielansicht Desktop
- Spielansicht Handy im Querformat, Hinweis im Hochformat
- Lobby mit Einladungslink und öffentlicher Liste
- Eroberungskarte
- Fensterzustände: Gebäude gewählt, Trupp gewählt, Forschung, Partieende
- Darstellung in der Welt: Auswahl, Bauplatz, Schaden, Brand, Verwundung, Truppenzeichen
- Fehlende Tokens im Design-System ergänzen (Liste in `docs/design.md`, "Noch nicht festgelegt")

**Gehört nicht dazu:**

- Anwendungscode jeder Art, auch keine Theme- oder Token-Datei im Code (das übernimmt der erste Code-Task).

- Einführung und Ereignisdialoge im Detail; sie nutzen die hier abgenommenen Muster

## Umsetzungsschritte

1. Das Design als Claude-Design-Artefakt anlegen: Artifact-Tool mit `action: "quickstart"` aufrufen (intent: "design", auf Basis des abgenommenen Design-Systems aus Task_01) und den dort genannten Typ verwenden. Ohne Artifact-Tool eine eigenständige HTML-Datei unter `docs/design/` anlegen.
2. Zuerst die Spielansicht für das Handy entwerfen, weil dort der Platz am knappsten ist.
3. Desktop und übrige Screens daraus ableiten.
4. Für jede Aktion Maus-, Tastatur- und Touch-Weg notieren: Auswahl, Rahmenauswahl, Bewegen, Bauen, Drehen, Zoomen, Abbrechen.
5. Lade-, Leer- und Fehlerzustände zeigen, etwa "Verbindung verloren". Kein Tageslimit-Hinweis (Nutzer, 2026-12-23).
- Dem Nutzer den Link nennen, die wichtigsten Entscheidungen kurz erklären und ausdrücklich um Abnahme oder Änderungswünsche bitten.
- Änderungswünsche am selben Artefakt umsetzen und erneut vorlegen, bis der Nutzer ausdrücklich zustimmt.
- Abnahme unten im Abschnitt "Abnahme" dokumentieren, Link und Stand in `Roadmap/README.md` unter "Design-Referenz" eintragen, die abgenommenen Werte in `docs/design.md` festhalten.

## Abnahme

Ersetzt bei diesem Task die automatisierten Tests. Erst ausfüllen, wenn der Nutzer ausdrücklich zugestimmt hat; der Agent erklärt das Design nie selbst für abgenommen.

- **Abgenommen am:** 2026-12-23
- **Artefakt (Link/Pfad, Stand):** https://claude.ai/artifact/1kF9pTKcNfsiSbEyTEqSGh, vorgelegte Version `1798041773-db48` (45 Tafeln); lokaler Stand in `docs/design/screens/`.
- **Zustimmung des Nutzers (wörtlich):** "Ja" auf die Frage "Nimmst du den Entwurf der Kern-Screens so ab?". Dabei ausdrücklich genannt: Sieg in der Eroberung mit 8 von 15 Gebieten, ein verlorenes Gebiet fällt an den Gegner und ist später wieder angreifbar, drei Forschungszweige mit je fünf Stufen und einer Wahl auf Stufe 3 und 5, die Partie läuft bei offener Forschung weiter, online jedes Haus nur einmal und kein Speichern, am Handy verdecken Karte und Fehdebrief kurz mehr Welt als geplant. Die übrigen Annahmen aus `SCREENS.md` wurden mit Verweis auf die Datei vorgelegt, aber nicht einzeln besprochen.
- **Änderungen gegenüber dem ersten Entwurf:** Zuerst nur die Handy-Spielansicht (Richtung bestätigt mit "Ja, so weiterbauen"), danach alle übrigen Ansichten. Meldung zum Tageslimit auf Wunsch des Nutzers entfernt und durch "Online-Spiel gerade nicht erreichbar." ersetzt. Bonusbild "Alte Waffenbrüder" vor der Vorlage neu gezeichnet, weil es zu comichaft war.

## Akzeptanzkriterien

- Alle Screens aus dem Umfang liegen in Desktop- und Handygröße vor.
- Die Bedientabelle Maus/Tastatur/Touch ist vollständig und ohne Doppelbelegung.
- Der Nutzer hat das Design ausdrücklich abgenommen; der Abschnitt "Abnahme" ist vollständig ausgefüllt.
- `Roadmap/README.md` (Abschnitt "Design-Referenz") und `docs/design.md` enthalten den abgenommenen Stand.

## Offene Fragen / Annahmen

- Keine.

## Notizen zu diesem Task

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

- **2026-12-23, Zwischenstand:** Handy-Spielansicht vorgelegt, Artefakt https://claude.ai/artifact/1kF9pTKcNfsiSbEyTEqSGh, lokal `docs/design/screens/`. Der Nutzer hat die Richtung bestätigt ("Ja, so weiterbauen"). Das ist **keine** Abnahme; sie folgt erst für alle Screens zusammen.
- **2026-12-23, Gesamtentwurf:** Alle 45 Tafeln (Handy, Desktop, Start, Lobbys, Eroberung, Zustände, Weltzeichen, Tokens, Bedienung) im selben Artefakt, Version `1798041773-db48`, lokal gesichert. Zur Abnahme vorgelegt und abgenommen. Offene Punkte: `docs/design/screens/SCREENS.md` Abschnitt 12.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitte "Design-Abnahme" und "Abschluss- und Archivierungs-Workflow".

- [x] Design vom Nutzer ausdrücklich abgenommen, Abschnitt "Abnahme" ausgefüllt
- [x] `Roadmap/README.md` (Design-Referenz) und `docs/design.md` aktualisiert
- [x] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [x] Folge-Tasks geprüft: UI-Tasks verweisen auf das abgenommene Design
- [x] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

- **Umgesetzt (und Abweichungen vom Plan):** 45 Tafeln für Handy (800 x 360, geprüft auch bei 300 px Höhe) und Desktop (1440 x 900, Spielansichten auch 1280 x 720), dazu Zustände, Weltzeichen, neue Tokens und Bedientabelle. Einstieg: `docs/design.md`, Inhalte in `docs/design/screens/SCREENS.md`, Bedienung in `CONTROLS.md`. Abweichung: Die Zustände (Laden, Fehler) gibt es nur in einer Desktopform.
- **Wichtige Design-Entscheidungen und ihre Gründe:** Zuerst das Handy, weil dort der Platz fehlt. Meldung und Fehdebrief sind einklappbar. Tafeln liegen am Rand, damit die Welt sichtbar bleibt. Zustände in der Welt haben immer Form und Zeichen, nie nur Farbe. Auf dem Handy liegt die Forschung im Menü und an der Schreibstube, ein eigener Knopf hätte Welt gekostet.
- **Was der Nutzer ausdrücklich wollte oder abgelehnt hat:** Abgelehnt: jeder Hinweis auf ein Tageslimit ("so ein Quatsch"); das Spiel ist immer kostenlos. Weiter gültig: richtige Ritter, nichts Comichaftes.
- **Auswirkungen auf Folge-Tasks (Tokens, Komponenten, Screens):** Neue Tokens stehen im Design-System. Vor der Umsetzung noch zu zeichnen und abnehmen zu lassen: alles in `SCREENS.md`, Abschnitt 12.3, unter anderem Einstellungen, Einführung, Spielstand laden, Mauer ziehen, Rückfrage bei "Partie verlassen", Siegbild für die Burgeroberung und Hochformat außerhalb einer Partie. Die Tafeln haben keine Logik; Tastaturwege, Hover, Vorlesehilfe und echtes Handy sind ungeprüft und gehören in die umsetzenden Tasks. Die Weltbilder sind Standbilder und kein Maßstab für die Bildrate.
- **Stolpersteine:** Unter Windows lädt Chrome Bilder ab 260 Zeichen Gesamtpfad nicht, daher kurze Dateinamen. Beim Aktualisieren des Artefakts die Dateiliste mit `list_files` abgleichen, nicht mit der lokalen Kopie: Sonst fehlen Bilder, die nur lokal liegen.
