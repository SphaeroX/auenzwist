# Auenzwist – Roadmap

Projektübergreifendes Gedächtnis. Agenten lesen diese Datei vor jedem Task und aktualisieren sie, wenn sich etwas ergibt, das über einen einzelnen Task hinausgeht. Regeln für die Arbeit: [AGENTS.md](AGENTS.md).

## Projektziel

Auenzwist ist ein eigenständiges, kostenloses 3D-Aufbau- und Strategiespiel im Browser. In einem mittelalterlichen Flussland streiten Handelsfamilien um Märkte, Mühlen und Burgen. Es soll zugänglich bleiben und trotzdem über viele Partien hinweg Neues bieten.

**Was die Software tut:** Spieler errichten eine Burg, versorgen ihr Volk, bauen Rohstoffe ab, handeln, forschen und führen Belagerungen. Sie spielen gegen Computergegner oder online mit bis zu vier Personen. Zufallskarten, Jahreszeiten, Gerüchte, Fluten und eine Eroberungskarte sorgen für Abwechslung.

**Zielgruppe:** Alle, die Aufbau- und Strategiespiele mögen, auf Desktop, Tablet und Handy, ohne Konto und Installation.

**Nicht-Ziele:** Käufe, Werbung, Kontozwang, Ranglisten, Karteneditor, freier Chat, Nachbildung eines bestehenden Spiels.

## Aktueller Status

Stand: 2026-12-23 – Roadmap angelegt, noch kein Task begonnen.

| Task | Titel | Status |
|---|---|---|
| 01 | Design-System festlegen (Abnahme) | offen |
| 02 | Kern-Screens entwerfen (Abnahme) | offen |
| 03 | Engine-Messung (Research) | offen |
| 04 | Durchstich: Spielbare Karte auf GitHub Pages | offen |
| 05 | Deterministischer Simulationskern (Research) | offen |
| 06 | Kamera und Steuerung für Maus, Tastatur und Touch | offen |
| 07 | Flussland-Generator | offen |
| 08 | Bauen und Rohstoffe | offen |
| 09 | Volk, Nahrung und Stimmung | offen |
| 10 | Warenketten, Markt und Flöße (Research) | offen |
| 11 | Wegfindung für große Trupps (Research) | offen |
| 12 | Truppen und Kampf | offen |
| 13 | Mauern, Tore und Türme | offen |
| 14 | Belagerung (Research) | offen |
| 15 | KI-Wirtschaft (Research) | offen |
| 16 | KI-Kriegsführung und vier Familien (Research) | offen |
| 17 | Vollständige Partie gegen die KI | offen |
| 18 | Forschungswege | offen |
| 19 | Jahreszeiten und Ereignisse | offen |
| 20 | Gerüchte und Handelsfamilien | offen |
| 21 | Wehre und Fluten | offen |
| 22 | Online-Lobbys | offen |
| 23 | Online 1 gegen 1 (Research) | offen |
| 24 | Online mit bis zu 4 Spielern | offen |
| 25 | Eroberungskarte | offen |

Status ist `offen`, `läuft` (Datei trägt das Präfix `RUN_`) oder `erledigt` (Datei liegt in `Archiv/`). Die Tabelle wird beim Archivieren eines Tasks aktualisiert.

## Design-Referenz

Verbindlich für alle Oberflächen-Tasks (Regeln: [AGENTS.md](AGENTS.md), Abschnitt "Design-Abnahme"). Die abgenommenen Werte stehen in `docs/design.md`.

- **Design-System:** noch nicht abgenommen – entsteht in Task_01.
- **Kern-Screens:** noch nicht abgenommen – entstehen in Task_02.

## Taskübergreifende Entwicklungsinfos

Globale Informationen, Architekturentscheidungen und Wissen, das für das gesamte Projekt gilt. Wird laufend ergänzt; jeden Eintrag mit dem Task kennzeichnen, aus dem er stammt.

- **Eigenständigkeit (Interview):** Auenzwist hat eigenen Namen, eigene Welt, Figuren, Grafik, Karten, Regeltexte und Musik. Keine Inhalte, Namen oder Oberflächen bestehender Spiele übernehmen, auch nicht abgewandelt. In öffentlichen Texten keinen Bezug zu anderen Spielen herstellen.
- **Trennung (Interview):** Simulation in Rust als WebAssembly im Web Worker, Anzeige und Oberfläche in TypeScript im Hauptthread. Die Simulation kennt keine Grafik. Spieler, KI und Netzwerk ändern den Spielstand nur über Befehle.
- **Determinismus (Recherche):** In der Simulation nur Ganzzahlen und eigener Zufallsgenerator; keine Gleitkommazahlen, keine Systemzeit, keine `HashMap`-Reihenfolge. `Math.sin` und `Math.cos` weichen zwischen Browsern ab. Grund: Online werden nur Befehle übertragen.
- **Grafik (Recherche):** WebGPU zuerst, WebGL2 als Pflicht-Rückfallebene. Viele gleiche Objekte immer instanziert zeichnen. Engine wird in Task_03 gemessen und gewählt.
- **Hosting (Interview):** Spiel auf GitHub Pages, Lobbys und Befehlsweiterleitung über Cloudflare im Gratis-Tarif. Einzelspieler muss ohne diesen Dienst funktionieren.
- **Zielwerte (Interview):** 60 Bilder pro Sekunde auf einem normalen Laptop, 30 auf einem Mittelklasse-Handy; etwa 800 Einheiten insgesamt; erster Download unter 25 MB; Partie 30 bis 45 Minuten.
- **Komplexitätsgrenze (Interview):** Höchstens zwölf Waren, drei Stufen je Warenkette, drei Forschungswege. Neue Mechaniken ersetzen eher etwas, als dass sie nur dazukommen.
- **Daten statt Code:** Gebäude, Truppen, Waren, Forschung und Ereignisse stehen in Datendateien, damit Balance und Ausbau einfach bleiben.
- **Sprachen:** Das Spiel ist von Anfang an mehrsprachig vorbereitet; vorerst gibt es nur deutsche Sprachdateien. Kein sichtbarer Text steht fest im Code. Dokumentation auf Deutsch, Code und Dateinamen auf Englisch.
- **Freie Modelle:** CC0-Pakete, z. B. https://www.kenney.nl/assets/castle-kit, höchstens als Platzhalter. Jede fremde Datei mit Quelle und Lizenz in `docs/assets.md` eintragen; Lizenz auf der Seite des Urhebers prüfen.

## Auffälligkeiten & Details

Dinge, die global noch zu beachten sind: Besonderheiten, bekannte Einschränkungen, kleinere Details. Wird laufend ergänzt.

- Recherchestand ist der 23.12.2026 und beruht auf Suchergebnissen, nicht auf vollständig gelesenen Quellen. Versionsabhängige Angaben vor der Nutzung prüfen.
- Alle Balancewerte sind Startwerte ohne Praxistest.
- GitHub Pages erlaubt 100 GB Datenverkehr pro Monat; bei 25 MB sind das rund 4.000 Erstbesuche.
- Browser auf dem iPhone nutzen alle WebKit; WebGPU gibt es dort ab iOS 26.
- Der Name Auenzwist ist ein Arbeitstitel ohne Markenprüfung.
