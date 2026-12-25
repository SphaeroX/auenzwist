# BuildBar

Die Bauleiste wählt das Gebäude aus, das als Nächstes auf die Karte gesetzt wird.

## Einsatz
Am unteren Bildrand während der Partie. Nicht für Truppen oder Forschung.

## Was der Verwender liefert
- Je Gebäude: Name, Bild, Kategorie, Kosten und Zustand; bei "zu teuer" die fehlende Menge.
- Kosten doppelt: `.az-build-lang` als Text, `.az-build-kurz` mit Vorratsbildern für die kompakte Form.
- Bildausschnitt am `.az-build-art`: `--az-t` ist der obere Rand des Gebäudes im Bild, `--az-s` seine Höhe, beide als Anteil von 0 bis 1. Damit füllt das Gebäude auch die kleine Kachel.
- `aria-label` mit Name, Kosten und Hindernis in Worten.
- Zuordnung: Versorgung (Holzfäller, Fischer), Handwerk (Wassermühle, Schmiede), Handel (Schenke), Verteidigung (Mauer). "Alle" zeigt jede Kategorie.

## Zustände
- **Normal, Hover, Fokus, gedrückt**: über die echten Zustände; `is-*` dient nur der Vorschau.
- **Kategorie, Schalter, Auswahlfeld**: Hover, Fokus und gedrückt wie die Kachel; die gewählte Kategorie trägt `aria-pressed="true"` und den blauen Balken.
- **Gewählt**: `aria-pressed="true"`, blauer Rand und Balken. Höchstens eine Kachel, erneutes Antippen hebt die Wahl auf.
- **Zu teuer**: `data-state="poor"` und `aria-disabled="true"`, blasses Bild, rote Zeile mit der fehlenden Menge.
- **Noch nicht erforscht**: `data-state="locked"` und `aria-disabled="true"`, graues Bild, gestrichelter Rand, Schloss.

Gesperrte Kacheln bleiben fokussierbar; Antippen meldet den Grund im Statusbereich für Screenreader. `disabled` nicht verwenden.

## Handyregeln
- Bis 960 px Breite ist die Leiste einklappbar. `data-open` am `.az-build` und `aria-expanded` am Schalter gemeinsam ändern.
- Von 600 bis 960 px: offen 86 px hoch, die Kategorie steckt in einem Auswahlfeld.
- Geschlossen: 48 px hoch, nennt das gewählte Gebäude.
- Kacheln werden dort nie schmaler als 96 px. Reicht der Platz nicht (unter etwa 780 px Breite), wischt man nur die Kachelreihe seitlich. Beim Fokus per Tastatur die Kachel mit `scrollIntoView` ganz ins Bild holen.
- Unter 600 px: drei Kacheln je Reihe, Auswahlfeld über die volle Breite. Dort gilt die Grenze von 88 px nicht; geschlossen starten.
