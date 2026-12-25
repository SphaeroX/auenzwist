# Button

Der Knopf löst genau eine Handlung aus.

**Einsatz:** Hauptknopf (`az-btn`) höchstens einmal je Tafel. Nebenknopf (`az-btn--secondary`) für die Alternative. Gefahr (`az-btn--danger`) nur, wenn etwas verloren geht, und immer mit Rückfrage im Dialog. Icon-Knopf (`az-btn--secondary az-btn--icon`, 48 px) für feste Werkzeuge wie Karte oder Truppen.

**Der Verwender liefert:** ein `<button type="button">` mit Typklasse `label` und Verb im Text („Brücke bauen“). Beim Icon-Knopf zusätzlich `aria-label` oder verborgenen Text (`az-sr-only`) und einen Tooltip. Icons: SVG im 24er-Raster, Klasse `az-icon`, Farbe aus der Schrift, feine Linien mit `az-icon__fine`.

**Zustände:** normal, hover, fokus, gedrückt, deaktiviert, Fehler. Gedrückt wandert die dicke Kante nach oben. Gefahr nutzt `madder-700` bei Hover, `madder-800` gedrückt und `madder-900` als Rand. Der Fokusring kommt aus den Tokens `focus-*`, der Übergang aus `duration-state`. Fehler: `az-btn--error`, darunter `az-note az-note--error` mit Grund, verbunden über `aria-describedby`. Hat ein gesperrter Knopf einen Grund, `aria-disabled="true"` statt `disabled` setzen, damit der Tooltip erreichbar bleibt. `az-is-*` ist nur für Schaubilder.

**Handy:** Mindesthöhe 48 px, 8 px Abstand. `az-btn--block` füllt die Breite. Hover gilt nur bei Geräten mit Maus.
