# Message

Die Meldung berichtet, was geschehen ist, ohne eine Entscheidung zu verlangen.

**Einsatz:** Hinweis (`az-message--info`), Erfolg (`--success`), Warnung (`--warning`), Fehler (`--error`). Art immer als Icon und Wort, nie nur als Farbe. Braucht es eine Antwort, Dialog verwenden.

**Der Verwender liefert:** Icon, Wort, ein bis zwei kurze Sätze und den Schließen-Knopf mit `aria-label`. `role="status"`, bei Fehlern `role="alert"`. Der Bereich für Meldungen steht schon beim Laden im Dokument. Warnungen und Fehler bleiben stehen, bis der Spieler sie schließt. Nach dem Schließen den Fokus auf die nächste Meldung oder zurück ins Spiel setzen, er darf nicht verloren gehen.

**Zustände:** offen, eingeklappt, aufgeklappt, geschlossen. Die eingeklappte Form und der Schließen-Knopf haben normal, hover, fokus und gedrückt.

**Handy:** `details.az-message.az-message--fold` zeigt nur Icon und Wort (50 px hoch). Antippen klappt den Text auf. Höchstens zwei Meldungen gleichzeitig zeigen.
