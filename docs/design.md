# Design

> Wann lesen: vor jeder Arbeit an Oberfläche, Grafik, Figuren, Bauten oder sichtbaren Texten.

**Stand:** Design-System (Task_01) und Gesamtentwurf der Kern-Screens (Task_02) am 2026-12-23 vom Nutzer abgenommen.

## Quellen

### Design-System

- Lokaler Stand: [design/auenzwist-design-system/](design/auenzwist-design-system/README.md). Dessen README ist das Markenbuch.
- Artefakt (privat, nur für den Nutzer): https://claude.ai/artifact/Dvb1QBEi7eWwdAqTBYbVMJ
- Werte: `tokens.json`, dazu gleichlautend `tokens.css`. Bei einer Änderung beide anpassen. Werte dort nachschlagen, hier stehen keine Kopien.
- Bedienelemente: `components/bundle.css`. ResourceBar und BuildBar haben ihr CSS in der eigenen `preview.html`. Das Artefakt lädt `tokens.css` und `bundle.css` vor jeder Vorschau; lokal geöffnet fehlen sie.
- Erzeugung der 3D-Bilder: [design/render-source/](design/render-source/README.md)

### Kern-Screens

- Artefakt (privat, nur für den Nutzer): https://claude.ai/artifact/1kF9pTKcNfsiSbEyTEqSGh, abgenommene Version `1798041773-db48`
- Lokaler Stand: [design/screens/](design/screens/README.md), 45 abgenommene Tafeln in `project/`, dazu acht aus Task_06 für Einstellungen und Gruppenwahl und sechs aus Task_08 für das Ziehen von Weg, Palisade und Mauer, zehn aus Task_09 für Volk und Stimmung, acht aus Task_10 für Waren, Markt und Flöße, elf aus Task_12 für Truppen und Kampf, dreizehn aus Task_13 für Mauer, Tor und Turm, sechzehn aus Task_14 für die Belagerung, zwei aus Task_16 für die Hauswahl (umgesetzt, noch nicht im Artefakt), 21 aus Task_18 für die Forschung (Schreibstube, Fenster, Bauten und Bedienung der Stufen, Auswertung; umgesetzt sind Fenster, Schreibstube, gesperrte Schmiede und Auswertung, der Rest ist gezeichnet; nicht im Artefakt) und 24 aus Task_17 für Marktrechte, Partieende, Spielstände, Verlassen, Einführung, Ton und Grafik (nicht im Artefakt; umgesetzt sind Marktrechte, Partieende, der Rat dazu, Spielstände, Menü und Verlassen, der Rest ist gezeichnet), alle vom Agenten entschieden (Auftrag vom 2026-12-25)
- Inhalte, Texte und Regeln je Ansicht: [SCREENS.md](design/screens/SCREENS.md). Abschnitt 12 trennt einzeln Entschiedenes, nur im Ganzen Abgenommenes und Offenes, Abschnitt 13 beschreibt Einstellungen und Gruppenwahl. Im Spiel umgesetzt, dort erscheint die Erklärung eines Gebäudes oder Trupps als Tooltip an seiner Stelle (vom Agenten entschieden, Auftrag vom 2026-12-25).
- Bedienung, Tasten, Gesten, Zonen und Menü: [CONTROLS.md](design/screens/CONTROLS.md)

Bei beiden müssen Artefakt und lokaler Stand gleich bleiben. Wer eines ändert, zieht das andere im selben Schritt nach.

## Verbindlich

- Glaubwürdiges Rittermittelalter um 1300. Keine Fabelwesen, Karikaturen, Comic-Konturen oder albernen Texte.
- Farben, Abstände, Radien und Schriften nur aus den Tokens. Einzige Ausnahme sind die Materialfarben der 3D-Welt in `WorldStyle`.
- Nur ein heller Modus.
- Titel und Namen in Alegreya. Lesetext, Bedienung und Zahlen in Alegreya Sans, weil die 1 in Alegreya wie ein I aussieht.
- Die Häuser heißen Garbenau, Sturmhut, Binsenfurt und Quendelstein. Ein Haus immer mit Wappen oder Namen zeigen, nie nur mit Farbe. Quendelstein ist hell und bekommt immer einen dunklen Rand (`houseColors` in `src/ui/houses.ts`). Startseite mit Hauswahl: `SCREENS.md` 20, vom Agenten entschieden (Auftrag vom 2026-12-25).
- Text mindestens 4,5:1 Kontrast, Ränder und Zeichen mit Bedeutung 3:1, Ziele mindestens 44 px.
- Maßstab für die Grafik ist `ingame.jpg`. Die übrigen Weltbilder sind aufwendige Standbilder und dürfen nicht als Spielgrafik gezeigt werden.
- Pflicht sind nur die Computeransichten. Die abgenommenen Handytafeln bleiben als Vorlage gültig (`Roadmap/README.md`, "Geräte").
- Was hier fehlt, zuerst im Artefakt ergänzen und vom Nutzer abnehmen lassen, dann umsetzen.

### Aus den Kern-Screens

- Jede Aktion geht mit Maus, Tastatur und Touch und löst denselben Befehl aus (`CONTROLS.md` 1 und 2).
- Im Spiel ist höchstens eine Zone (Bauen, Gebäude, Trupp) und höchstens eine Auflage (Karte, Brief, Meldung) offen (`CONTROLS.md` 2.1 und 3).
- Freie Welt auf dem Handy: 65 % in Ruhe, 55 % bei offener Zone. Ausgenommen sind kurz geöffnete Karte und Brief (`CONTROLS.md` 3.0). Am Desktop in Ruhe 70 % (`SCREENS.md` 1).
- Abgedunkelt wird nur hinter festen Fenstern, nie hinter Karte, Brief oder Meldung.
- Gesperrtes bleibt sichtbar und nennt den Grund.
- Auswahl in der Welt: heller Kalkton als Linie am Boden, für Trupps und Gebäude gleich (`CONTROLS.md` 3.0). Bauplatz, Schaden, Brand und Verwundung immer mit Form oder Zeichen, nie nur mit Farbe, ohne Blut (`SCREENS.md` 9).
- Hochformat in einer Partie: nur der Hinweis zum Drehen. Allein hält die Partie an, online läuft sie weiter (`CONTROLS.md` 4.5).
- Das Spiel ist immer kostenlos. Nirgends ein Tageslimit oder Kontingent erwähnen.

## Bausteine

Regeln, Zustände und Handyverhalten stehen in `components/<Name>/README.md`.

| Bereich | Bausteine |
|---|---|
| Bedienung | Button, Slider, Tooltip, Dialog, Message, ResourceBar, BuildBar |
| Marke | Wordmark, Icons, HouseCrests |
| 3D-Welt | WorldStyle (Licht, Material), WorldBuildings (Maße), WorldFigures (Körperbau, Truppen, Detailbudget) |
| Gesamteindruck | StilRitterkarte |

Klassen `az-is-*`, `is-*` und `.az-res--einzeln` dienen nur den Vorschauen und gehören nicht in die Anwendung.

## Noch nicht festgelegt

- Nicht gezeichnete Ansichten: Liste in `SCREENS.md` 12.3. Vor der Umsetzung im Artefakt ergänzen und abnehmen lassen, Pflicht nur für den Computer. Das Hochformat außerhalb einer Partie ist damit keine Pflicht mehr.
- Nicht geprüft und nicht mehr vorgesehen: Verhalten auf einem echten Handy. Die Tafeln haben keine Logik, ihre Weltbilder sind Standbilder.
- Kosten, Dauern und andere Zahlen der Screens sind Startwerte.
- Rechtliches: Impressum und Prüfung der Namen
- Offene Spielregeln und Ansichten: `CONTROLS.md` Abschnitt 5
- Nacht, Wetter und Jahreszeiten (Task_19)

---

Pflege: Bei jeder abgenommenen Design-Änderung diese Datei sofort aktualisieren.
