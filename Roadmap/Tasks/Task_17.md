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
  - Sieg: gegnerische Marktburg erobern oder drei Marktrechte zehn Minuten lang halten. Der zweite Weg gibt langen Partien einen klaren Endpunkt.

## Umfang

**Gehört dazu:**

- Partie einrichten, Sieg und Niederlage, Auswertung
- Speichern im Browser, Export als Datei
- Kurze Einführung
- Eigene ruhige und angespannte Musik
- Grafikstufen und Leistungsautomatik

**Gehört nicht dazu:**

- Forschung, Ereignisse, Online

## Umsetzungsschritte

1. Siegbedingungen umsetzen und jederzeit sichtbar machen.
2. Spielstände mit Versionsnummer in IndexedDB speichern.
3. Einführung aus echten Spielzielen aufbauen, überspringbar.
4. Musikwechsel nach Lage, Lautstärke getrennt regelbar.
5. Grafikstufen automatisch wählen.
6. Den Nutzer eine Partie probespielen lassen und Rückmeldungen festhalten.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Beide Siegwege und die Niederlage beenden die Partie richtig.
- Spielstand einer unbekannten Version wird verständlich abgelehnt.
- Einführung lässt sich mit Touch und Maus abschließen.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Eine Partie ist auf Desktop und Handy vom Start bis zur Auswertung spielbar.
- Zielbildraten aus der README sind auf den Referenzgeräten gemessen.
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Werte für Marktrechte nach dem Probespiel anpassen.

## Notizen zu diesem Task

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
