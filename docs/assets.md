# Fremde und eigene Dateien im Spiel

Hier steht für jede Bild-, Schrift- und Tondatei, die mit dem Spiel ausgeliefert wird, woher sie kommt. Eine neue Datei kommt erst dazu, wenn sie hier eingetragen ist.

## Schriften

| Schrift | Verwendung | Quelle | Lizenz |
|---|---|---|---|
| Alegreya (700, 800) | Titel und Namen | npm-Paket `@fontsource/alegreya` 5.3.1 | SIL Open Font License 1.1, `public/licenses/Alegreya-OFL.txt` |
| Alegreya Sans (500, 700, 800) | Lesetext, Bedienung, Zahlen | npm-Paket `@fontsource/alegreya-sans` 5.3.1 | SIL Open Font License 1.1, `public/licenses/AlegreyaSans-OFL.txt` |

Die Schriften liegen im Paket und werden nie von einem fremden Server geladen. Die Lizenztexte werden mit dem Spiel ausgeliefert.

## Programmteile

| Teil | Verwendung | Quelle | Lizenz |
|---|---|---|---|
| Babylon.js 9.40.0 | 3D-Welt | npm-Paket `@babylonjs/core` | Apache License 2.0, `public/licenses/BabylonJS-LICENSE.txt` und `BabylonJS-NOTICE.txt` |

Beide Texte sind Kopien aus dem Paket. Nach einem Wechsel der Version neu kopieren; `tests/unit/build-check.test.ts` meldet Abweichungen, `npm run check:build` fehlende Lizenztexte.

## Bilder

Alle Bilder sind für Auenzwist selbst gemacht. Es sind keine fremden Vorlagen, Texturen oder Modelle enthalten.

| Ordner | Inhalt | Herkunft |
|---|---|---|
| `public/images/icons/` | Zeichen, Wappen, Schriftzug | Kopien aus `docs/design/`, eigene SVG-Zeichnungen; `crest-drawn.svg`, `folk-*.svg`, `fish.svg`, `cheese.svg`, `game-zeit.svg`, `trade-*.svg`, `grain.svg`, `flour.svg`, `flax.svg`, `cloth.svg` `weapons.svg`, `war-*.svg`, `sound-*.svg`, `welt-pionier.svg`, `welt-schild.svg`, `welt-ritter.svg`, `welt-reiter.svg` `welt-schloss.svg`, `research.svg`, `trade.svg` und die Zeichen der Forschung (`game-*.svg`, `research-*.svg`) stammen aus `docs/design/screens/` |
| `public/images/buildings/` | je ein Bild pro Gebäude, 480 x 360, auf Pergament | gerendert aus eigenen Modellen in `docs/design/render-source/world3`, `way.jpg` in `docs/design/screens/render-source/wege`, `dairy.jpg`, `well.jpg` und `green.jpg` in `docs/design/screens/render-source/folk`, `grainField`, `flaxField`, `bakery`, `weaver`, `smithy` (dort `forge.jpg`), `market` und `landing` in `docs/design/screens/render-source/trade`, `scriptorium` und `moat` in `docs/design/screens/render-source/research`, `camp.jpg` ist die Kopie von `docs/design/screens/project/assets/Ritterkarte/fieldCamp.jpg`, `outwall.jpg` und `outwork.jpg` ebenso aus eigenen Entwürfen in diesem Ordner |
| `menu-load.svg`, `menu-wait.svg` in `public/images/icons/` | Truhe und Sanduhr der Spielstände | Kopien aus `docs/design/screens/project/assets/screens/icons/`, eigene Zeichnungen |
| `public/images/scenes/start.jpg` | Hintergrund der Startseite | gerendert aus derselben Quelle |
| `public/images/menu-paper.svg` | Papier der Starttafel | Kopie aus `docs/design/screens/` |

Holzfäller, Fischer, Schenke, Mühle und Waffenhaus stammen aus den abgenommenen Entwürfen; das Waffenhaus nutzt das Bild der Schmiede. Burg, Wohnhaus, Steinbruch, Eisengrube, Garten, Lagerhaus und Wachturm wurden mit denselben Modellen und demselben Licht neu gerendert. Ihre Einstellungen für Ausschnitt und Größe liegen noch nicht in `render-source`.

Tondateien gibt es keine: Die Kampfgeräusche rechnet `src/sound/voices.ts` nach der ersten Eingabe in einem Worker aus Rauschen und Schwingungen. Die Musik ist für Auenzwist komponiert (`src/sound/pieces.ts`), keine überlieferten Melodien; ihre Töne rechnet `src/sound/tones.ts` ebenso.

Die Spielwelt braucht keine Bilddateien: Modelle und Oberflächen entstehen beim Laden im Code (`src/world/`).

## Teaser für die README

`docs/media/teaser.mp4` (22,5 s, mit Ton) und `docs/media/teaser.webp` (Vorschau ohne Ton, läuft in der `README.md` mit) gehören nicht zum ausgelieferten Spiel. Alle Szenen sind im laufenden Spiel aufgenommen (Stand Task_15). Schrift: Alegreya und Alegreya Sans. Die Musik ist eigens dafür komponiert und vollständig berechnet, ohne fremde Aufnahmen. GitHub spielt mp4-Dateien aus dem Repository nicht ab, deshalb verlinkt die README das Video als Download (`?raw=true`).

## Gestaltung der Oberfläche

`src/ui/styles/tokens.css` und `src/ui/styles/design.css` sind aus `docs/design/screens/project/assets/ds/` übernommen, `design.css` gekürzt auf die Klassen, die das Spiel benutzt. `settings.css` ist ebenso aus der gleichnamigen Datei übernommen. Was das Spiel zusätzlich braucht, steht in `src/ui/styles/app.css`.
