# Task_17: Vollständige Partie gegen die KI

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_17.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Neue Spieler können ohne Erklärung von außen eine ganze Partie spielen.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_16 archiviert. Meilenstein: erste rundum spielbare Version.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Tafeln in `docs/design/screens/project/`: `DeskStart`, `PhoneStart`, `DeskEnd`, `PhoneEnd`, `DeskDefeat`, `PhoneDefeat`, `DeskMap`, `PhoneMap` (Marktrechte), `DeskMenu`, `PhoneMenu`. Inhalte: `docs/design/screens/SCREENS.md`, Abschnitte 2, 4 und 5; Tastaturweg am Partieende: `CONTROLS.md` 2.6.
  - Pflicht ist nur die Computeransicht. `Phone*`-Tafeln sind Vorlage; Handy und Tablet laufen mit, wenn es ohne Extraaufwand geht (`Roadmap/README.md`, "Geräte").
  - Erst mit späteren Tasks sichtbar: "Erforschte Stufen" (Task_18), Jahreszeit (Task_19), "Online spielen" (Task_22), "Eroberung" (Task_25).
  - Sieg: gegnerische Marktburg erobern oder drei Marktrechte zehn Minuten lang halten. Der zweite Weg gibt langen Partien einen klaren Endpunkt.

## Umfang

**Gehört dazu:**

- Partie einrichten, Sieg und Niederlage, Auswertung
- Speichern im Browser, Export als Datei
- Kurze Einführung
- Eigene ruhige und angespannte Musik
- Grafikstufen und Leistungsautomatik
- Erste Veröffentlichung auf GitHub Pages (aus Task_04 übernommen)

**Gehört nicht dazu:**

- Forschung, Ereignisse, Online

## Umsetzungsschritte

1. Fehlende Ansichten für den Computer im Artefakt der Kern-Screens ergänzen und vom Nutzer abnehmen lassen, bevor sie umgesetzt werden (`Roadmap/AGENTS.md`, Abschnitt 6): Rückfrage bei "Partie verlassen", Siegbild für die Burgeroberung, Partie einrichten, Spielstand laden, Einführung (mit den abgenommenen Mustern), Ton und Grafik in den Einstellungen.
2. Siegbedingungen umsetzen und jederzeit sichtbar machen.
3. KI Marktrechte anstreben und verteidigen lassen, sobald die offene Frage dazu geklärt ist.
4. Spielstände mit Versionsnummer in IndexedDB speichern.
5. Einführung aus echten Spielzielen aufbauen, überspringbar.
6. Musikwechsel nach Lage, Lautstärke getrennt regelbar.
7. Grafikstufen automatisch wählen. Unterste Stufen und Messwerte: `docs/architecture.md`, "3D-Engine". Auf einfacher Grafik auch den Weg wählen: WebGL2 war auf der Intel UHD schneller als WebGPU.
8. Den Nutzer eine Partie probespielen lassen und Rückmeldungen festhalten.
9. Nach `docs/deployment.md` veröffentlichen, sobald der Nutzer Repository-Name, Sichtbarkeit und Lizenz genannt und Impressum, Datenschutz und Namensprüfung geklärt hat. Gibt er das früher frei, wird es vorgezogen. Ohne Freigabe nichts hochladen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Beide Siegwege und die Niederlage beenden die Partie richtig.
- KI greift ein, wenn ein Gegner alle drei Marktrechte hält.
- Spielstand einer unbekannten Version wird verständlich abgelehnt.
- Einführung lässt sich mit Touch und Maus abschließen.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Eine Partie ist am Computer vom Start bis zur Auswertung spielbar.
- Die veröffentlichte Adresse lädt ohne Konsolenfehler (aus Task_04).
- Die Zielbildrate aus der README ist am Laptop im echten Spiel gemessen, auch auf der Intel UHD. Task_03 maß nur eine einfache Szene ohne Texturen, Wasser und Effekte.
- Screenshots in Desktopgröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Werte für Marktrechte nach dem Probespiel anpassen.
- Mit dem Nutzer klären: Wodurch gewinnt und verliert ein Haus ein Marktrecht? Der Entwurf zeigt nur die Besitzer und die Siegregel.
- Mit dem Nutzer klären: Der Siegstand soll jederzeit sichtbar sein, der abgenommene Entwurf zeigt ihn nur in der Karte. Vorschlag aus `CONTROLS.md`, Abschnitt 5: Lasche, sobald jemand alle drei Marktrechte hält.

## Notizen zu diesem Task

- **Aus Task_06 (2026-12-25):** Das Fenster "Einstellungen" zeigt nur die Tastenbelegung. Ton und Grafik kommen als Reiter rechts neben dem Titel dazu (`SCREENS.md` 13).
- **Aus Task_04 (2026-12-25):** Partie einrichten, Einführung, Auswertung, Grafikstufen und automatische Wahl des Grafikwegs laufen in der Demo. Vom Nutzer hier abzunehmen: Partie einrichten, Einführung, Meldungen und Ende durch Verfall sowie die Abweichungen bei "Laden" und "Browser zu alt" (`docs/demo.md`). Die Veröffentlichung ist nach `docs/deployment.md` vorbereitet; der Workflow lief noch nie auf GitHub.

- **Aus Task_05 (2026-12-25):** `save()` und `load()` stehen im Client bereit; es fehlen Bedienung, IndexedDB, Datei und Texte zu den Ablehnungsgründen. Vor dem Laden pausieren. **Zu entscheiden:** Heute macht jede Änderung am Rust-Quelltext alte Spielstände unlesbar, also auch jede neue Fassung des Spiels. Sollen fremde Dateien ladbar sein, vorher Wertebereiche in `is_consistent` prüfen: Gefälschte Stände mit richtiger Summe können die Partie abbrechen.

- **Aus Task_07 (2026-12-25):** Jedes Land hat drei benannte Marktorte, erreichbar von allen Burgen. Regeln für Marktrechte, die Liste und der Siegtext aus `DeskMap` fehlen noch. Das große Land ist nur über die Adresse wählbar.

- **Aus Task_08 (2026-12-26):** Bei der ersten Hausvorschau und beim Setzen eines Hauses stockt das Bild 0,2 bis 0,4 s (schon vor Task_08). Vermutlich hilft es, `src/world/warm-up.ts` auf Vorschau und Baugerüst auszudehnen; nicht untersucht.

- **Aus Task_09 (2026-12-26):** Der Rat, bei Hunger einen Trupp zu entlassen, ist nur durch einen Oberflächentest geprüft. In einer echten Partie ansehen.

- **Aus Task_10 (2026-12-27):** Beim Skriptspiel stürzte die Seite einmal ab ("Target crashed", 1280x720, Klick auf die Schmiede nach etwa 8 Minuten), danach in vier Läufen nicht mehr; Ursache unbekannt. Bildzeit mit den neuen Modellen auf einfacher Grafik ungemessen. Der Satz "Die Mühle braucht fließendes Wasser." stimmt nicht ganz, jedes Ufer genügt; ein bestehender Test legt ihn fest, Änderung nur mit Freigabe des Nutzers.

- **Aus Task_11 (2026-12-27):** Auf 256 Feldern stockt das Spiel einmal kurz, wenn alle Trupps zugleich losziehen (75 bis 151 ms). `memory.spec.ts` ist im Gesamtlauf gelegentlich rot (46 bis 53 MB nach der ersten, 16 MB nach der dritten Partie), auch schon vor Task_11; warum die erste Welt manchmal länger bleibt, ist ungeklärt. `trade.spec.ts` war in einem von fünf Läufen rot (190 statt 189 Münzen); vermutlich kommt zwischen Pause-Taste und Ablesen noch eine Münze an. Beide Tests nur mit Freigabe des Nutzers ändern.

- **Aus Task_12 (2026-12-28):** Kampfgeräusche einmal anhören lassen. Bei rund 100 Trupps auf engem Raum verdecken die Truppzeichen aus der Ferne das Gefecht. Bildzeit 400 gegen 400 auf der Intel UHD im laufenden Spiel nachmessen.

- **Aus Task_13 (2026-12-28):** Offen im Bild: Fahne am Mauerturm, Pfeile vom Turm beginnen bei 5 statt 8 m, Bögen ragen durch die Zinnen. Geräusche der Mauern hat niemand angehört. Zwei ältere Browser-Tests sind unzuverlässig, Änderung nur mit Freigabe: `ways.spec.ts:119` liest die Länge, bevor die neue Vorschau berechnet ist, und `trade.spec.ts:70` liest die Münzen, bevor die Pause greift. Besser wäre jeweils, auf den ruhigen Wert zu warten.

- **Aus Task_14 (2026-12-28):** Fernsicht bei einer Belagerung 17,6 bis 17,8 ms auf der Intel UHD, Ziel 16,7. Der Dampf beim Löschen steht im Torbogen kurz als weiße Fläche. Geräusche der Belagerung hat niemand angehört. Ein weiterer älterer Browser-Test ist unter Last unzuverlässig: `war.spec.ts:43` findet das Waffenhaus nicht ("no barracks in the picture"), in zehn Wiederholungen 6 rot, beim Stand vor Task_14 5 rot; im normalen Gesamtlauf war er grün. Änderung nur mit Freigabe.

- **Aus Task_15 (2026-12-29):** Der schlechteste einzelne Rechenschritt des Computers lag bei gedrosseltem Laptop bei 17,4 ms (256 Felder), vorher 14,8; bei voller Leistung nachmessen. Die Siedlung des Computers sieht auf jeder Karte fast gleich aus. `war.spec.ts:43` bleibt unzuverlässig.

- **Aus Task_16 (2026-12-30):** Die Veröffentlichung ist auf Wunsch des Nutzers vorgezogen (Demo direkt nach Task_16). Impressum und Datenschutzhinweis liefert der Nutzer später, dann auf der Startseite einbauen. Prüfen: Partielängen (vor Minute 40 enden weniger Partien als früher), Anfänger auf "schwer" (rund 16 % Siege), Meldung "sagt dir Fehde an" bei späteren Angriffen (ein Test in `ui-letter.test.ts` legt sie fest). `war.spec.ts:43` und der erste Fall von `ways.spec.ts` sind durch sofortiges Zeichnen stabil. Speichern im Menü muss die Häuser mitnehmen; der Spielstand enthält sie schon.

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
