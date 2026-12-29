# Namenskonventionen und Best Practices

> Wann lesen: bei Benennung, Dateiorganisation, Commits und beim Anlegen neuer Komponenten.

## Namenskonventionen

- Code, Dateinamen und Bezeichner englisch; Dokumentation deutsch
- Ausnahme: Die `README.md` im Hauptordner ist englisch, weil sie sich an Besucher auf GitHub richtet. Ändert sich, was das Spiel kann oder wie man es startet, dort nachziehen
- TypeScript-Dateien `kebab-case.ts`, Rust-Dateien `snake_case.rs`
- Sprachschlüssel nach Bereich, z. B. `building.watermill.name`
- Tests: siehe `docs/testing.md`

## Sprachen

Das Spiel ist mehrsprachig vorbereitet, vorerst gibt es nur deutsche Sprachdateien (`de`). Eine weitere Sprache darf keine Codeänderung erfordern.

## Struktur

- Nach Spielbereich ordnen (z. B. `economy`, `combat`), nicht nach technischer Art.
- Neue Spielinhalte zuerst als Datendatei, Code nur für neue Regeln.

## Projektregeln

- **Eigenständigkeit:** Namen, Figuren, Grafik, Texte, Karten und Musik entstehen für Auenzwist neu. Nichts aus bestehenden Spielen übernehmen oder leicht abwandeln.
- Fremde Dateien nur mit geeigneter Lizenz und Eintrag (Quelle, Urheber, Lizenz) in `docs/assets.md`.
- Zugangsdaten nie ins Repository; lokal in `.dev.vars`, sonst als GitHub-Secret durch den Nutzer.

## Git

- Conventional Commits auf Englisch, z. B. `feat(economy): add water mill`

---

Pflege: Bei neuen Konventionen oder Komponenten diese Datei sofort aktualisieren.
