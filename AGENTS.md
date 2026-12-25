# Auenzwist

Eigenständiges, kostenloses 3D-Aufbau- und Strategiespiel im Browser, das in einem mittelalterlichen Flussland spielt. TypeScript und Vite für Anzeige und Lobby-Dienst, Rust als WebAssembly für die Simulation.

## Oberste Regeln

1. **Test-Driven Development ist Pflicht.** Immer zuerst einen fehlschlagenden Test schreiben (Vitest, Playwright oder cargo test), dann den minimalen Code, dann refaktorieren (Red, Green, Refactor). Kein Produktivcode ohne vorher fehlschlagenden Test. Bugfixes beginnen mit einem Test, der den Fehler reproduziert.
   - Bestehende Tests nie ändern, löschen oder abschwächen, um Grün zu erreichen. Schlägt ein Test fehl, wird die Implementierung korrigiert. Ist der Test selbst falsch, begründen und Freigabe einholen.
   - Reparaturbudget: höchstens 3 Versuche pro fehlschlagendem Test, danach anhalten und berichten (welche Tests, was versucht, Vermutung zur Ursache).
   - Führe zuerst die Tests aus, die zur Änderung gehören (Zuordnung in `docs/testing.md`); die komplette Suite nur bei gemeinsam genutztem Code.
2. **Dokumentation aktuell halten.** Ändert sich Tech-Stack, Architektur, Konventionen, Code-Style oder Testing, aktualisiere sofort im selben Arbeitsschritt die passende Datei in `docs/`. Eine Aufgabe ist erst erledigt, wenn `docs/` stimmt.
3. **Umgebung.** Nutze ausschließlich `npm` und die Rust-Version aus `rust-toolchain.toml`. Werkzeuge nie global installieren, sondern über `npx` oder die npm-Skripte aufrufen.
4. **Komplexe Aufgaben laufen über die Roadmap.** Prüfe vor jeder neuen Aufgabe, wie groß sie ist.
   - **Komplex** (neues Feature, Änderung über mehrere Module, Architektur- oder Schnittstellenänderung, mehrere Arbeitsschritte, unklare Anforderungen): Nicht direkt umsetzen. Zuerst einen Task in `Roadmap/Tasks/` anlegen, nach den Regeln in `Roadmap/AGENTS.md`, und erst dann abarbeiten.
   - **Einfach** (Bugfix an einer Stelle, kleine Anpassung, Tippfehler, Doku-Korrektur): Direkt umsetzen, ohne Task. TDD und Doku-Pflege gelten trotzdem.
   - Im Zweifel kurz beim Nutzer nachfragen, ob ein Task angelegt werden soll.

## Arbeit an Roadmap-Tasks

Arbeit an Roadmap-Tasks richtet sich nach [Roadmap/AGENTS.md](Roadmap/AGENTS.md). Aktuelle Task-Dateien liegen in `Roadmap/Tasks/`; der nächste Task ist der mit der kleinsten Nummer.

## Befehle

```bash
npm ci                                     # installieren
npm test                                   # TypeScript-Tests
npx vitest run tests/unit/<name>.test.ts   # einzelne Testdatei
npm run test:e2e                           # Browser-Tests
npm run test:sim                           # Rust-Tests
npm run typecheck
npm run lint && npm run lint:sim
npm run format && npm run format:sim
```

## Dokumentation (bei Bedarf laden)

Lies nur die Dateien, die für deine aktuelle Aufgabe relevant sind:

- [docs/architecture.md](docs/architecture.md) – Lies das vor Strukturänderungen, neuen Komponenten oder Abhängigkeiten.
- [docs/testing.md](docs/testing.md) – Lies das, bevor du Tests schreibst oder die Test-Konfiguration änderst.
- [docs/code-style.md](docs/code-style.md) – Lies das vor dem Schreiben oder Formatieren von Code.
- [docs/conventions.md](docs/conventions.md) – Lies das bei Benennung, Dateiorganisation, fremden Dateien oder Commits.
- [docs/project-brief.md](docs/project-brief.md) – Lies das, wenn Ziel, Umfang oder Nicht-Ziele unklar sind.
- [docs/design.md](docs/design.md) – Lies das, bevor du an Oberfläche, Grafik oder sichtbaren Texten arbeitest.
- [docs/deployment.md](docs/deployment.md) – Lies das vor dem Veröffentlichen oder bei Änderungen am Workflow.

## Grenzen

- Auenzwist ist ein eigenständiges Werk: keine Namen, Figuren, Grafiken, Texte, Karten oder Musik aus bestehenden Spielen übernehmen oder abwandeln.
- Die Simulation muss deterministisch bleiben; Lint-Regeln dazu nicht umgehen.
- Nichts veröffentlichen, hochladen oder kostenpflichtig einrichten ohne Zustimmung des Nutzers.
- Keine Zugangsdaten committen. Neue Laufzeit-Abhängigkeiten nur nach Rückfrage.
