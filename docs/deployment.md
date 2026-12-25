# Veröffentlichung auf GitHub Pages

> Wann lesen: vor dem ersten Hochladen, bei Änderungen am Workflow oder an der Auslieferung.

Stand 25.12.2026: Das Spiel ist nicht veröffentlicht. Der Quelltext liegt seit dem 25.12.2026 öffentlich unter https://github.com/SphaeroX/auenzwist (Freigabe des Nutzers). Die Spielseite ist nicht freigegeben.

## Was der Workflow tut

`.github/workflows/check-and-publish.yml`:

- **Job `check`** bei jedem Push und Pull Request: Pakete und Rust installieren, Lint, Bau, Größe und Lizenztexte, Typen, TypeScript-Tests, Rust-Tests, Browser-Tests in Chromium, Prüfsummen-Vergleich zusätzlich in Firefox und WebKit.
- **Job `publish`** stellt den geprüften Bau auf GitHub Pages. Er läuft nur bei einem Push auf `main`, nur nach bestandener Prüfung und nur, wenn die Repository-Variable `PAGES_FREIGEGEBEN` den Wert `ja` hat. Ohne diese Variable macht kein Push das Spiel öffentlich.

Die Rechner von GitHub haben keine GPU. Chromium zeichnet dort WebGL2 in Software; der WebGPU-Test wird übersprungen.

Offenes Risiko: Der Ablauf lief noch nie unter Linux. Private Repositorys bekommen 2 Prozessoren, öffentliche 4. Auf dem Laptop mit 2 Threads brauchte der Demo-Test 2 von erlaubten 4 Minuten; langsamere Kerne bei GitHub können die Reserve aufzehren.

## Entscheidungen des Nutzers

Vor dem ersten Hochladen:

- [x] Name des Repositorys: `auenzwist` (Arbeitstitel, vom Agenten gewählt). Er steht in der Adresse: `https://<konto>.github.io/<name>/`
- [x] Sichtbarkeit: öffentlich (Nutzer, 25.12.2026). Mit GitHub Free gibt es Pages nur für öffentliche Repositorys; dann ist auch der gesamte Quelltext samt Entwürfen und Roadmap lesbar.
- [ ] Lizenz für den eigenen Code und die eigenen Bilder. Ohne Lizenzdatei bleiben alle Rechte vorbehalten.

Vor der Freigabe der Seite:

- [ ] Impressum und Datenschutzhinweis: ob nötig und mit welchem Inhalt. Rechtlich nicht geprüft. Das Spiel lädt nichts von fremden Servern und speichert nur Schwierigkeit und Einführung im Browser. GitHub als Betreiber der Seite verarbeitet beim Abruf IP-Adressen.
- [ ] Name "Auenzwist", Häusernamen und Wappen auf fremde Rechte prüfen.
- [ ] Vorläufige Ansichten abnehmen (`docs/demo.md`).

## Schritte

1. Auf GitHub ein leeres Repository anlegen, ohne README und ohne Lizenz.
2. Lokalen Stand committen und nach `main` hochladen.
3. Unter "Actions" abwarten, bis `check` grün ist. `publish` steht dort als übersprungen.
4. Unter "Settings" → "Pages" bei "Source" den Eintrag "GitHub Actions" wählen.
5. Zur Freigabe unter "Settings" → "Secrets and variables" → "Actions" → "Variables" die Variable `PAGES_FREIGEGEBEN` mit dem Wert `ja` anlegen.
6. Den letzten Lauf für `main` neu starten ("Re-run all jobs"). Bleibt `publish` dabei übersprungen, wirkt die Variable erst beim nächsten Push. Die Adresse steht danach im Job `publish`.
7. Die Adresse öffnen, eine Partie beginnen und die Konsole auf Fehler prüfen. Das Akzeptanzkriterium dazu liegt in Task_17.

## Zurücknehmen

- Keine weiteren Veröffentlichungen: Variable `PAGES_FREIGEGEBEN` löschen. Die zuletzt veröffentlichte Seite bleibt online.
- Seite abschalten: "Settings" → "Pages", im Menü neben "Your site is live at" den Eintrag "Unpublish site" wählen.

## Vorher lokal prüfen

```bash
npm run build && npm run check:build
npx playwright test pages graphics --project=chromium   # E2E_CHANNEL=chrome nimmt das installierte Chrome
```

---

Pflege: Bei Änderungen am Workflow oder nach der ersten Veröffentlichung diese Datei sofort aktualisieren.
