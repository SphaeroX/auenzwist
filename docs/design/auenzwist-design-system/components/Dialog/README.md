# Dialog

Der Dialog verlangt vom Spieler eine Entscheidung und zeigt, wer sie fordert.

**Einsatz:** Brief eines Hauses mit Wappen, während das Spiel weiterläuft. Bestätigung vor Verlusten. Fehler, die eine Entscheidung brauchen. Reine Nachrichten gehören in Message. Immer nur ein Dialog zur selben Zeit.

**Der Verwender liefert:** Bild, Titel, höchstens drei kurze Sätze, ein bis zwei Knöpfe mit Verb und den Schließen-Knopf mit `aria-label`.
- Brief: `section.az-dialog` mit `role="dialog"` in `.az-dialog-dock`, nicht modal, Wappen als `az-crest`. Schließen heißt „Später antworten“ und klappt zur Lasche ein. Die Lasche nennt Anlass und Frist.
- Bestätigung: `<dialog class="az-dialog">` mit `showModal()`, Gebäudebild als `az-dialog__view`. Der Fokus startet auf dem sicheren Knopf, Schließen und Escape brechen ab. Dahinter liegt `dialog-dim`; der Brief dunkelt nie ab.
- Fehler: `az-dialog--error`, Zeichen in `az-dialog__sign`, das Wort „Fehler“ in `az-dialog__kicker`.

**Zustände:** `data-state` am Dock: `auto`, `open`, `collapsed`. Lasche und Schließen-Knopf haben normal, hover, fokus und gedrückt. Beim Einklappen geht der Fokus auf die Lasche, beim Öffnen auf den Titel.

**Handy:** Bis 480 px Höhe zeigt `auto` nur die 48 px hohe Lasche; Antippen öffnet den kompakten Dialog. Er bleibt immer im Bild und scrollt notfalls innen. In schmalen Dialogen stehen die Knöpfe untereinander, wenn der Platz fehlt.
