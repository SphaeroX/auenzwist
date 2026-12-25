# WorldStyle

Das Stilblatt legt Licht, Tageszeit und Materialien der 3D-Welt fest.

**Einsatz:** Vor jedem Modell, Material oder Shader lesen. Bauten stehen in WorldBuildings, Menschen in WorldFigures.

**Was der Verwender liefert:** ein Modell mit getrennten Materialflächen und drei Entfernungsstufen.

## Licht
- Tageszeit: heller Sommernachmittag, immer gleich. Nacht und Wetter sind nicht festgelegt.
- Sonne von links, etwas hinter der Kamera, 37° hoch, `#FFF3E1`. Himmel `#D4E7FF`, Boden `#ADA68E`.
- Keine gezeichneten Konturen. Schatten nie ganz schwarz.

## Materialien (Grundfarben ohne Licht)
| Material | Werte |
| --- | --- |
| Bruchstein | `#BDB094`, `#9D9380`, Fuge `#8F836B` |
| Kalkputz | `#E6DCC4`, `#CDBF9F` |
| Eiche | `#80603F`, `#4F3722` |
| Schindel | `#8D7F6D`, `#5F5245` |
| Reet | `#AB9364`, `#6A583B` |
| Wolle | `#5E211B`, `#574231`, `#474C32`, Hausfarben in WorldFigures |
| Kette | `#8F9396` |
| Eisen, Messing | `#A9ADB1`, `#8F7A50` |

Diese Werte gelten nur für Modelle. Die Oberfläche nutzt ausschließlich Tokens.

## Zustände (Entfernung)
Maßstab ist die Höhe eines stehenden Mannes auf dem Bildschirm.
- **Nah, ab 96 px:** Ringe, Nieten, Falten, einzelne Steine.
- **Mittel, 32 bis 95 px:** Muster statt Einzelheiten, Wappen und Werkzeug lesbar.
- **Fern, unter 32 px:** Umriss, Tuchfarbe, Fahne.

## Standbild und Spiel
Richtwert für die Umsetzung ist `ingame.jpg`. `game.jpg`, `world.jpg` und `siege.jpg` sind aufwendige Standbilder und dürfen nicht als Spielgrafik ausgegeben werden. `ingame.jpg` ist auf einer Intel UHD nicht spielbar (148 ms je Bild); Mittelklasse und Handy sind nicht gemessen.

## Handyregeln
- Stufen nach Bildschirmgröße der Figur wählen, nicht nach Entfernung in Metern.
- Im Zweifel früher auf die einfachere Stufe wechseln. Feine Muster ausblenden, bevor sie flimmern.
