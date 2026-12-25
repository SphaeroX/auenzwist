# ResourceBar

Die Vorratsleiste zeigt Holz, Stein, Eisen, Brot, Münzen und Stimmung dauerhaft am oberen Bildrand.

## Einsatz
Einmal pro Partie, über die volle Breite. Nicht für Baukosten oder Handelsangebote.

## Was der Verwender liefert
- Je Vorrat: Wert, Änderung je Minute, Zustand und eine Erklärung in ein bis zwei Sätzen.
- `aria-label` mit allem in Worten, etwa "Eisen: 9, knapp, fällt um 2 je Minute".
- `data-state="low|empty|full"` am `.az-res-item`, `data-dir="up|down"` am `.az-res-trend`.
- Die Schwellen für knapp und voll kommen aus der Spiellogik.
- Der äußere Rahmen `.az-res-wrap` ist nötig: Die Leiste richtet sich nach seiner Breite.
- Öffnen und Schließen der Erklärung über `data-open="true"`; das Skript in der Vorschau zeigt den Ablauf.

## Zustände
- **Normal**: Wert und Name. Ohne Änderung kein Pfeil.
- **Steigend, fallend**: Pfeil plus Zahl mit Vorzeichen, nie nur Farbe.
- **Knapp**: Warndreieck, Wort "knapp", ockerbraune Leiste am unteren Rand. Bei der Stimmung heißt es "gedrückt".
- **Leer**: rötliche Fläche, graues Bild, Wort "leer".
- **Lager voll**: Fasszeichen, Wort "Lager voll", kompakt "voll".
- **Hover, Fokus, Antippen**: öffnen die Erklärung. Escape oder Antippen daneben schließt sie.

`is-hover`, `is-focus`, `is-active` und `.az-res--einzeln` dienen nur der Vorschau.

## Handyregeln
- Bis 960 px Breite: eine Reihe, 47 px hoch. Die ganze Höhe ist antippbar.
- Von 600 bis 720 px entfallen die Bilder, Name und Wert bleiben.
- Unter 600 px: zwei Dreierreihen, etwa 102 px hoch, mit Zustandswörtern bis 134 px.
