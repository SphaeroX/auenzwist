# Veröffentlichung auf GitHub Pages

> Wann lesen: vor dem ersten Hochladen, bei Änderungen am Workflow oder an der Auslieferung.

Stand 30.12.2026: Der Nutzer hat die Spielseite am 30.12.2026 als Demo freigegeben. Adresse: https://sphaerox.github.io/auenzwist/. Jeder grüne Push auf `main` aktualisiert sie. Der Quelltext liegt seit dem 25.12.2026 öffentlich unter https://github.com/SphaeroX/auenzwist (Freigabe des Nutzers).

## Was der Workflow tut

`.github/workflows/check-and-publish.yml`:

- **Job `check`** bei jedem Push und Pull Request: Pakete und Rust installieren, Lint, Bau, Größe und Lizenztexte, Typen, TypeScript-Tests, Rust-Tests, Browser-Tests in Chromium, Prüfsummen-Vergleich zusätzlich in Firefox und WebKit.
- **Job `publish`** stellt den geprüften Bau auf GitHub Pages. Er läuft nur bei einem Push auf `main`, nur nach bestandener Prüfung und nur, wenn die Repository-Variable `PAGES_FREIGEGEBEN` den Wert `ja` hat. Ohne diese Variable macht kein Push das Spiel öffentlich.

Die Rechner von GitHub haben keine GPU. Chromium zeichnet dort WebGL2 in Software; der WebGPU-Test wird übersprungen.

Der Lauf dauert dort 25 bis 40 Minuten (Stand 29.12.2026), abgebrochen wird er nach 90. Node bleibt auf Fassung 24, siehe `tests/unit/build-wasm-optimizer.test.ts`.

## Entscheidungen des Nutzers

Vor dem ersten Hochladen:

- [x] Name des Repositorys: `auenzwist` (Arbeitstitel, vom Agenten gewählt). Er steht in der Adresse: `https://<konto>.github.io/<name>/`
- [x] Sichtbarkeit: öffentlich (Nutzer, 25.12.2026). Mit GitHub Free gibt es Pages nur für öffentliche Repositorys; dann ist auch der gesamte Quelltext samt Entwürfen und Roadmap lesbar.
- [ ] Lizenz für den eigenen Code und die eigenen Bilder. Ohne Lizenzdatei bleiben alle Rechte vorbehalten.

Zur Seite:

- [ ] Impressum und Datenschutzhinweis: folgen später vom Nutzer (30.12.2026), die Demo geht vorher online. Rechtlich nicht geprüft. Das Spiel lädt nichts von fremden Servern und speichert im Browser des Spielers nur, was er selbst einstellt (Schwierigkeit, Häuser, Karte, Einführung, Tasten, Ton, Grafik), und seine Spielstände. Nichts davon wird übertragen. GitHub als Betreiber der Seite verarbeitet beim Abruf IP-Adressen.
- [x] Name "Auenzwist": Laut Nutzer (30.12.2026) gibt es ihn noch nicht. Eine Prüfung auf fremde Rechte an Name, Häusernamen und Wappen gab es nicht.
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
