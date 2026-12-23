# Task_24: Online mit bis zu 4 Spielern

> ## ⚠️ PFLICHT – BEVOR DU IRGENDETWAS ANDERES TUST
>
> 1. **Lies als Allererstes die Datei `AGENTS.md` im übergeordneten Ordner `Roadmap/`** (von hier: `../AGENTS.md`) und befolge sie strikt.
> 2. **Deine allererste Aktion** ist, diese Datei in `RUN_Task_24.md` umzubenennen, um den Task als laufend zu markieren. Das passiert **noch bevor irgendein Code geschrieben** wird.

## Ziel

Freunde spielen in Teams oder jeder gegen jeden, auch wenn jemand kurz die Verbindung verliert.

## Kontext & Abhängigkeiten

- **Voraussetzung:** Task_23 archiviert.
- **Relevantes Vorwissen:** 
  - Design: `docs/design.md` und `Roadmap/README.md`, Abschnitt "Design-Referenz".
  - Das langsamste Gerät bremst alle. Die gemeinsame Einheitenobergrenze aus Task_03 gilt deshalb unverändert.

## Umfang

**Gehört dazu:**

- Teams, geteilte Sicht, vorgefertigte Signale
- Wiedereinstieg durch Spielstand und Befehlsliste
- KI übernimmt nach einer Frist
- Gemischte Partien mit KI

**Gehört nicht dazu:**

- Zuschauer
- Freier Chat

## Umsetzungsschritte

1. Rundenlogik auf vier Spieler erweitern.
2. Spielstand komprimiert von einem Mitspieler übertragen und per Prüfsumme bestätigen.
3. KI-Übernahme als regulären Befehl umsetzen, damit alle gleich rechnen.
4. Langsame Geräte erkennen und die Geschwindigkeit gemeinsam anpassen.
5. Signale auf der Karte einbauen.

## Tests

Alle Tests dieses Tasks werden permanent in `tests/` im Hauptverzeichnis des Projekts abgelegt (siehe `AGENTS.md`).

- Wiedereinstieg nach 60 Sekunden führt zur gleichen Prüfsumme.
- KI übernimmt bei allen im selben Takt.
- Ein langsames Gerät führt nicht zum Abbruch.

## Akzeptanzkriterien

Der Task gilt erst als fertig, wenn alle Punkte erfüllt und durch Tests oder einen konkreten Befehl belegt sind:

- Automatisierte Partie mit vier Browsern läuft 30 Minuten synchron.
- Ein Probespiel mit einem echten Handy ist dokumentiert.
- Screenshots in Desktop- und Handygröße wurden mit dem abgenommenen Entwurf verglichen; Abweichungen sind behoben oder vom Nutzer bestätigt.

## Offene Fragen / Annahmen

- Frist bis zur KI-Übernahme: 90 Sekunden (Annahme).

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
