# Task_22: Online-Lobbys

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_22.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Spieler finden sich ohne Konto über einen Link oder eine öffentliche Liste.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_05 und Task_17 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskLobby`, `PhoneLobby`, `DeskLobbyReady`, `PhoneLobbyReady`, `DeskLobbyGuest`, `PhoneLobbyGuest`, `DeskLobbies`, `PhoneLobbies`, `States` (leere Liste, Link ungültig, kein Online-Spiel), `DeskStart`, `PhoneStart` ("Online spielen"). Inhalte: `docs/design/screens/SCREENS.md`, Abschnitte 6 und 8.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Dienst: Cloudflare Workers mit SQLite-gestützten Durable Objects, ein Objekt je Lobby. Gratis 100.000 Anfragen pro Tag; eingehende WebSocket-Nachrichten zählen 20:1, ausgehende sind frei: https://developers.cloudflare.com/durable-objects/platform/pricing
  - Ruhende Verbindungen über die WebSocket Hibernation API vermeiden Laufzeitkosten.
  - Rechnung: 4 Spieler, 5 Nachrichten pro Sekunde, 40 Minuten sind 48.000 Nachrichten, also 2.400 Anfragen; grob 40 Partien pro Tag. Das Laufzeitlimit (GB-Sekunden) wurde noch nicht geprüft und kann enger sein.

## Umfang

**Gehört dazu:**

- Erstellen, Beitritt per Link, öffentliche Liste
- Kartenwahl, Spielart, Haus (jedes nur einmal je Lobby, auch bei KI-Plätzen), Bereitschaft, KI-Plätze
- Neutrale Meldung, wenn der Online-Dienst nicht erreichbar ist (Einzelspieler geht weiter). Kein Tageslimit, Kontingent oder Gratis-Hinweis in der Oberfläche (Nutzer, 2026-12-23)

**Gehört nicht dazu:**

- Laufende Partie (Task_23)
- Konten, Ranglisten, Chat

## Umsetzungsschritte

1. Aktuelle Limits des Dienstes prüfen, besonders Laufzeit, und die Rechnung aktualisieren. Das Spiel bleibt immer kostenlos, und Spieler sollen nie an ein Limit stoßen: Dazu prüfen, ob die Befehle direkt zwischen den Spielern laufen können (WebRTC) und der Dienst nur noch vermittelt. Ergebnis dem Nutzer vorlegen, bevor sich die Architektur ändert.
2. Nachrichtenformat mit Version und strenger Prüfung festlegen.
3. Lobby-Objekt und Liste bauen, leere Lobbys löschen.
4. Herkunft, Nachrichtengröße und Häufigkeit begrenzen.
5. Spielernamen aus Wortlisten erzeugen statt frei eingeben zu lassen.
6. Lokale Testumgebung einrichten; vor dem Veröffentlichen das Cloudflare-Konto vom Nutzer anlegen lassen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Fünfter Spieler wird abgelehnt.
- Ein schon vergebenes Haus wird abgelehnt.
- Ungültige, zu große und zu häufige Nachrichten werden verworfen.
- Verlässt der Gastgeber die Lobby, übernimmt der nächste.
- Unterschiedliche Spielversionen können sich nicht verbinden.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Zwei Browser treffen sich lokal über einen Einladungslink.
- Es werden keine personenbezogenen Daten gespeichert; `docs/privacy.md` beschreibt die Verarbeitung.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Cloudflare-Konto des Nutzers nötig.
- Zugangsdaten nie ins Repository; nur als GitHub-Secret durch den Nutzer.
- Mit dem Nutzer klären: Kleine Karten haben in der Beispielliste 2 Plätze, große 4. Der Entwurf regelt nicht, was beim Wechsel auf "Klein" mit mehr als zwei Belegten geschieht.

## Notizen zu diesem Task

- **Aus Task_07 (2026-12-25):** Kartenbild für die Lobby: `preview({ seed, land })` und `paintLand(map, map.starts)` (`src/ui/land-paint.ts`). Es fehlen Farben für Platz 3 und 4.

- **Aus Task_16 (2026-12-30):** `paintLand` wurde entfernt, weil es niemand benutzte; das Kartenbild braucht jetzt immer die Häuser (`src/ui/land-paint.ts`). Wappen und Farben aller vier Häuser sind im Spiel, jedes Haus gibt es nur einmal je Partie (`src/ui/houses.ts`).

- **Aus Task_17 (2026-12-31):**
  - **Karte wählen** gibt es auf der Startseite schon ("kleine Karte", "große Karte", immer zwei Sitze, `src/ui/start-settings.ts`). Die Lobby kann das Muster übernehmen.
  - **"Online spielen"** braucht auf der Startseite Platz; mit "Partie fortsetzen" ist sie bei 1280 x 720 voll. Vorher die Höhe prüfen (`settings-tabs.spec.ts`).
  - **Selbsttätiges Sichern** (`SaveKeeper` in `src/saves/keeper.ts`) darf online nicht laufen, es würde sonst den Stand der Einzelpartie überschreiben.

- **Aus Task_18 (2027-01-01), Forschung:** Ob eine Partie mit Forschung läuft, ist eine Marke beim Start (`sim_new_research`). Die Lobby muss sie an alle gleich weitergeben.

Taskspezifische Informationen während der Arbeit hier festhalten. Taskübergreifendes gehört in `Roadmap/README.md`.

## Abschluss-Checkliste

Reihenfolge und Details stehen in `AGENTS.md`, Abschnitt "Abschluss- und Archivierungs-Workflow".

- [ ] Falls vorhanden: "Research vorab" abgeschlossen und verlinkt
- [ ] Alle Akzeptanzkriterien erfüllt, Tests liegen permanent in `tests/` und laufen grün
- [ ] Abschnitt "Erkenntnisse für Folge-Agenten" unten ausgefüllt
- [ ] Folge-Tasks und `Roadmap/README.md` geprüft und bei Bedarf angepasst
- [ ] Datei ohne `RUN_` nach `Roadmap/Archiv/` verschoben

## Erkenntnisse für Folge-Agenten

<!-- ERKENNTNISSE-OFFEN: Vor der Archivierung ausfüllen und diese Zeile löschen. -->

Vor der Archivierung vom Agenten auszufüllen. Schreibe so, dass ein Agent, der diesen Task nie gesehen hat, davon bei späteren Tasks profitiert:

- **Umgesetzt (und Abweichungen vom Plan):**
- **Learnings & Stolpersteine:**
- **Wichtige Entscheidungen und ihre Gründe:**
- **Auswirkungen auf Folge-Tasks:**
- **Hinweise zu Tests und Befehlen:**
