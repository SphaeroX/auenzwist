# Task_21: Wehre und Fluten

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_21.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Der Fluss wird zum taktischen Werkzeug für Wirtschaft und Belagerung.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_14 und Task_19 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskBuild`, `PhoneBuild` (Lagehinweis zur Strömung). Vorwarnungen nutzen die Meldung aus `DeskMain`.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Simulation nur mit Ganzzahlen und eigenem Zufallsgenerator (README, Architekturregeln).
  - Kein echtes Strömungsmodell nötig: Fluss in Abschnitte mit ganzzahligem Wasserstand teilen und Mengen zwischen Abschnitten weitergeben.

## Umfang

**Gehört dazu:**

- Wehr bauen, öffnen, zerstören
- Wasserstand wirkt auf Mühlen, Flöße, Furten und Auen
- Überflutung mit Vorwarnung

**Gehört nicht dazu:**

- Freie Flüssigkeitssimulation

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Bedienung des Wehrs, Wasserstand und überflutetes Gelände.
2. Abschnittsmodell mit Zufluss und Abfluss umsetzen.
3. Überflutete Felder an Wegfindung und Gebäude melden.
4. Mühlenleistung und Floßverkehr koppeln.
5. Vorwarnung und Gegenmaßnahmen einbauen.
6. Wasser für WebGPU und WebGL2 darstellen.
7. KI-Haus Binsenfurt darauf spezialisieren.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Wassermenge bleibt erhalten, abgesehen von Zu- und Abfluss.
- Hoher Stand schließt Furten, niedriger bremst Mühlen.
- Einheiten in steigendem Wasser weichen aus.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Fluten zerstört nie ohne mindestens 20 Sekunden Vorwarnung.
- Prüfsummen stimmen in allen Browsern überein.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Annahme: 20 Sekunden Vorwarnung.

## Notizen zu diesem Task

- **Aus Task_07 (2026-12-25):** Wasser liegt überall auf Höhe 0. Die Fließrichtung je Feld führt ohne Kreis zum Rand oder in einen See (`crates/sim/src/river_net.rs`).

- **Aus Task_10 (2026-12-27):** Mühle und Anlegestelle stehen am Ufer (`workshops.rs`, `trade.rs`). Die Wirkung des Wasserstands auf beide fehlt. Manche Burgen haben nur einen See ohne Strömung; dort bleibt das Floß liegen und wird gleich bezahlt.

- **Aus Task_16 (2026-12-30):** Binsenfurt ist bisher nur an Schützen und Überfällen zu erkennen; Fluten und Flöße sollen es ergänzen. Danach mit `house_balance.rs` neu ausgleichen.

- **Aus Task_17 (2026-12-31):** Ein Marktrecht gewinnt, wer weniger als 5 Felder entfernt steht (`NEAR` in `crates/sim/src/rights.rs`). Überflutete Märkte oder geschlossene Furten dürfen keinen Markt für eine Seite unerreichbar machen, sonst ist der Sieg durch Marktrecht sicher. Der Computer hält einen Markt nur für erreichbar, wenn sein Platz innerhalb dieser Grenze liegt (`claims.rs`); mit `rights_fence.rs` und `rights_balance.rs` nachprüfen. Wasserdarstellung auf der Intel UHD nachmessen, dort ist kaum Luft.

- **Aus Task_18 (2027-01-01), Forschung:** Wassergräben sind kein Gelände, sie stehen nur im Zustand der Forschung (`moats` in `strongholds.rs`). Überflutete Felder mit Graben, Zwinger, Vorwerk oder Feldlager brauchen eine Regel. Anlegestellen tragen Stapel und Zoll, Kaufleute und Karren nutzen Wege und Furten. Nach jeder Änderung am Boden `ways_changed` aufrufen.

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
