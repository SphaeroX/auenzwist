# Tooltip

Der Tooltip erklärt ein Bedienelement oder nennt den Grund, warum es gesperrt ist.

**Einsatz:** Gebäude und Icon-Knöpfe: Name, Wirkung, Kosten. Bei gesperrten Knöpfen `az-tooltip--error` mit dem Grund („Es fehlen 22 Stein.“). Höchstens zwei Sätze, keine Knöpfe oder Links darin.

**Der Verwender liefert:** `.az-tooltip-host` mit dem Auslöser als erstem Kind und `.az-tooltip` mit `role="tooltip"` und `id`, verbunden über `aria-describedby`. Titel in `name`, Text in `caption`. `az-tooltip--below` öffnet nach unten. Das Skript aus `preview.html` übernimmt langes Drücken, Escape und das Einrücken am Bildschirmrand (`--az-shift`).

**Zustände:** geschlossen, offen durch Maus, Tastaturfokus oder langes Drücken; dieselben mit Fehlergrund. Gesperrte Auslöser tragen `aria-disabled="true"`, nicht `disabled`. Escape schließt.

**Handy:** 500 ms Drücken öffnet und löst den Knopf nicht aus. Ein gesperrter Knopf zeigt den Grund schon beim Antippen. Antippen daneben schließt.
