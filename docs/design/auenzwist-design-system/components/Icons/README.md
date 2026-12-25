# Icons

Der Icon-Satz zeigt Waren, Siedlung, Bedienung und Meldungen als feine Tintenzeichnung in einem Raster von 32 px.

**Einsatz:** Warenleiste, Baumenü, Knöpfe und Meldungen. Ein Icon ersetzt keinen Text, außer bei bekannten Bedienknöpfen mit `aria-label`.

**Was der Verwender liefert:** Dateiname und Größe: `icon-lg` (32 px, allein stehend), `icon-tool` (26 px, über dem Wort in Handyknöpfen), `icon-md` (24 px, neben `label`) oder `icon-sm` (20 px, neben `caption`). Die Dateien liegen in `assets/Icons/<name>.svg` und haben feste Farben. Steht ein Text daneben, bekommt das Bild `alt=""`, sonst den deutschen Namen.

| Gruppe | Dateien |
| --- | --- |
| Waren | wood, stone, iron, grain, flour, bread, fish, cheese, flax, cloth, tools, weapons, coins |
| Siedlung | mood-good, mood-medium, mood-bad, population, build, troops, research, map, trade |
| Bedienung | settings, pause, speed, close, back, collapse, expand, sound-on, sound-off |
| Meldungen | info, success, warning, error |

**Kleine Größen:** Als `<img>` passen sich die Zeichnungen selbst an. Bis 26 px wird die Linie kräftiger, bis 22 px entfällt die Schraffur. Direkt ins HTML eingesetzt gilt das nicht, dort bleibt die volle Zeichnung.

**Farbe:** Zeichnungen stehen auf `parchment-100`, `parchment-300`, `woad-100` oder `disabled-surface`. Bedienicons auf dunklem Grund direkt ins HTML setzen und `#2A211B` durch `currentColor` ersetzen.

**Zustände:** Icons selbst haben keine. Der Knopf darum zeigt Normal, Hover, Fokussiert, Gedrückt und Deaktiviert. Ton an und Ton aus zeigen den aktuellen Zustand, das `aria-label` nennt die Handlung.

**Stimmung:** Die Glocke läutet (gut), hängt still (mittel) oder ist gesprungen (schlecht). Der Prozentwert steht immer daneben.

**Handy:** Knöpfe mindestens 44 px, darin das Icon mit `icon-md`, über dem Wort mit `icon-tool`. Waren in der Leiste nicht kleiner als 20 px.
