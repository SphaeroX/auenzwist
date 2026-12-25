# Wordmark

Der Schriftzug Auenzwist und sein Kurzzeichen, das A über dem Fluss, kennzeichnen das Spiel.

**Einsatz:** Schriftzug auf Startbildschirm, Ladebild und Webseite. Kurzzeichen als App-Symbol, im Browser-Tab und überall, wo der Schriftzug unter seine Mindestgröße fiele. Pro Ansicht nur einmal.

**Was der Verwender liefert:** Fassung und Breite. Die Höhe folgt aus dem Seitenverhältnis 922:226. Alle Buchstaben sind Pfade, eine Schrift wird nicht gebraucht. Das SVG bekommt `role="img"` und `aria-label="Auenzwist"`.

| Fassung | Quelle | Untergrund |
| --- | --- | --- |
| Voll | `assets/Ritterkarte/wordmark.svg` oder Symbol `wm` | `parchment-100`, `parchment-300` |
| Einfarbig in Tinte | Symbol `wm`, Klasse `mono` | `parchment-100`, `parchment-300` |
| Hell | Symbol `wm`, Klasse `light` | `woad-600` und dunkler |
| Kurzzeichen ab 64 px | Symbol `app-512` | beliebig |
| Kurzzeichen 40 bis 63 px | Symbol `app-48` | beliebig |
| Kurzzeichen 24 bis 39 px | Symbol `app-32` | beliebig |
| Kurzzeichen 16 bis 23 px | Symbol `app-16` | beliebig |

Die Symbole stehen in `preview.html`. Beim Herauslösen den Pfad `wm-a` mitnehmen. Die Farben des Schriftzugs steuern `--wm-ink`, `--wm-initial` und `--wm-river`.

**Zustände:** Der Schriftzug selbst hat keine. Führt er als Link zur Startseite, zeigt der Link Normal, Hover, Fokussiert und Gedrückt.

**Regeln:**
- Schutzraum rundum eine u-Höhe, das sind 11 % der Breite.
- Mindestbreite: voll 160 px, einfarbig 120 px.
- Nicht umfärben, drehen, verzerren oder mit Schatten versehen. Nicht direkt auf Spielbilder setzen, sondern auf eine Pergamentfläche.

**Handy:** Im Hochformat höchstens 80 % der Breite. Im Querformat mit wenig Höhe das Kurzzeichen nehmen. Als Link mindestens 44 px hoch.
