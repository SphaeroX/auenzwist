# Markenbuch Auenzwist

**Stand: vom Nutzer abgenommen am 2026-12-23**, ergänzt um die am selben Tag mit den Kern-Screens abgenommenen Werte. Verbindliche Richtung ist die Ritterkarte (`components/StilRitterkarte`): glaubwürdiges Rittermittelalter um 1300 an einem Fluss, dazu eine Oberfläche wie eine gezeichnete Flusskarte auf Pergament.

Lies vor jeder Arbeit dieses Buch und die README des betroffenen Bausteins. Werte stehen in `tokens.json` und `tokens.css`. Bei Widerspruch gelten die Tokens.

## Ton
- Schreibe ernsthaft, knapp und in klarem heutigem Deutsch. Sprich den Spieler mit „du“ an.
- Nenne in Ereignissen, wer etwas will, was er fordert und welche Folge droht.
- Beschrifte Knöpfe mit der Handlung: „Fehde annehmen“, nicht „OK“.
- Lass weg: Witze, Emojis, Ausrufe, altertümelnde Sprache, Fachwörter ohne Erklärung.

## Farben
- Setze Text in `ink` oder `iron-600` auf `parchment-100` oder `parchment-300`.
- Nutze `woad-600` für Hauptknopf, Auswahl und Fluss, `madder-600` für Gefahr und Fehler. Der Gefahrknopf nimmt `madder-700` (Hover), `madder-800` (gedrückt) und `madder-900` (Rand).
- Nutze `ochre-800` für Warnung, `green-600` für Gelingen. Setze `ochre-500` und `limestone-400` nie für Text ein.
- Schreibe in Oberflächen nur `var(--name)`. Melde fehlende Werte, statt Farben zu erfinden.
- Halte dich an den hellen Modus. Ein dunkler Modus ist nicht vorgesehen.

## Schrift
- Setze Titel und Namen in Alegreya, Lesetext, Bedienung und Zahlen in Alegreya Sans. In Alegreya sieht die 1 wie ein I aus.
- Verwende die Typklassen `title-xl` bis `caption`. Kleinste Größe ist 14 px.
- Nimm die Klassen `compact-*` nur für das Handy quer und dichte Listen. `compact-min` (14 px) nur für Kosten, Zählwerte und Tastenzeichen.
- Setze Zahlen immer mit Versalziffern (`lining-nums`).
- Verwende Kursiv (`place`) nur für Orte und Gewässer auf der Karte.

## Flächen und Zustände
- Baue Tafeln aus `parchment-100`, 1 px Rand in `edge` und kleinen Radien. Schatten nur über der Spielwelt.
- Zeige jeden Zustand: normal, hover, fokus, gedrückt, deaktiviert, Fehler.
- Baue den Fokusring aus `focus-width`, `focus-color` und `focus-gap-color`. Abstand `focus-offset`, am Rand oder in einer Leiste `focus-offset-inset`.
- Dunkle nur hinter festen Fenstern ab, mit `dialog-dim`. Nie hinter Karte, Brief oder Meldung.
- Nutze `duration-state` für Hover und Schalter, `duration-panel` mit `ease-panel` für Tafel, Brief und Karte.
- Zeige gewählte Kacheln mit `woad-100` und blauem Balken.
- Nenne bei gesperrten Elementen den Grund, zum Beispiel „Es fehlen 22 Stein“.
- Übernimm Bedienelemente aus `components/bundle.css` (Klassen `az-*`), statt sie neu zu bauen.

## Icons
- Nimm die Dateien aus `assets/Icons`: feine Tintenzeichnung im 32er-Raster, in den Größen `icon-lg`, `icon-tool`, `icon-md` oder `icon-sm`.
- Stelle ein Wort daneben. Nur bekannte Bedienknöpfe dürfen allein mit `aria-label` stehen.
- Zeichne neue Icons nach echten Gegenständen, ohne Gesichter und ohne dicke Konturen.

## Häuser
| Haus | Art | Wappen |
| --- | --- | --- |
| Garbenau | reiche Kaufherren | goldene Garbe auf Grün |
| Sturmhut | streitbare Ritter | silberner Widderkopf mit goldenem Horn auf Rot |
| Binsenfurt | Herren des Flusses | silberne Rohrkolben über Wellenbalken auf Blau |
| Quendelstein | Festungsbauer | schwarzer Zinnenturm auf Silber |

- Nimm die Wappen unverändert aus `assets/Ritterkarte/crest-<haus>.svg`. Der Widder dort ist die einzige gültige Fassung.
- Zeige ein Haus immer mit Zeichen oder Namen, nie nur mit Farbe.

## Spielwelt
- Baue aus Bruchstein, Kalkputz, Eiche, Schindel, Reet, Ziegel, Wolle, Kette und Eisen (`WorldStyle`).
- Halte die Maße in Metern aus `WorldBuildings` und den Körperbau aus `WorldFigures` ein.
- Rüste Figuren wie um 1300: Kettenhemd, Waffenrock, Topfhelm, Dreieckschild.
- Lass weg: Plattenharnische des 15. Jahrhunderts, Fantasiewaffen, Fabelwesen, Karikaturen, Comic-Konturen, Bonbonfarben.
- Miss die Umsetzung an `ingame.jpg`. Kennzeichne aufwendige Standbilder immer als solche.
- Halte das gemessene Detailbudget aus `WorldFigures` ein. Werte für Reiter sind noch Startwerte.

## Barrierefreiheit
- Halte bei Text mindestens 4,5:1 ein, bei Rändern und Icons mit Bedeutung 3:1.
- Mache Ziele mindestens 44 × 44 px groß. Mache alles mit der Tastatur bedienbar.
- Vermeide seitliches Scrollen bei 1200, 720, 800 × 360 und 400 px.
- Beachte `prefers-reduced-motion`. `bundle.css` setzt dann beide Dauern auf 0; wer nur `tokens.css` lädt, muss das selbst tun.
- Verwende semantisches HTML und beschrifte Bilder.

## Eigenständigkeit
- Übernimm nichts aus Spielen, Filmen, Marken oder echten Adelswappen, auch nicht abgewandelt.
- Verwende keine fremden Modelle, Texturen, Bilder oder Texte. Erzeuge alles selbst.
- Verwende die abgenommenen Hausnamen. Sie sind nicht rechtlich geprüft.
