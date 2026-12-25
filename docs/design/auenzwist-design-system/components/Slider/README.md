# Slider

Der Schieberegler stellt eine Menge oder einen Anteil ein, etwa Brotration oder Brückenzoll.

**Einsatz:** für Werte, bei denen die Größenordnung zählt. Für genaue Zahlen oder zwei Möglichkeiten andere Felder nehmen.

**Der Verwender liefert:** Beschriftung mit Vorratsbild, echtes `<input type="range">` mit `min`, `max`, `step` und `aria-valuetext` samt Einheit, den Wert im `<output>` und die beiden Enden in Worten. Bei jeder Eingabe setzt er `--az-pos` (0 bis 100) an `.az-slider__rail` sowie Wert und `aria-valuetext` neu.

**Zustände:** normal, hover, fokus, gedrückt, deaktiviert (`az-slider--disabled` plus `disabled`), Fehler (`az-slider--error` plus `aria-invalid`). Deaktiviert und Fehler nennen den Grund in `.az-slider__note`, verbunden über `aria-describedby`. Links vom Daumen führt der Flusslauf Wasser, rechts ist das Bett leer.

**Handy:** Der Regler füllt die Breite, der Daumen hat 44 x 48 px Trefferfläche. Senkrechtes Wischen scrollt weiter die Seite.
