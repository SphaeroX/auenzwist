# Kern-Screens (Task 02)

**Stand: Gesamtentwurf vom Nutzer abgenommen am 2026-12-23**, Artefaktversion `1798041773-db48`. Was dabei einzeln entschieden wurde und was offen ist, steht in `SCREENS.md` Abschnitt 12.

- Artefakt: https://claude.ai/artifact/1kF9pTKcNfsiSbEyTEqSGh (enthält alle Tafeln und die davon genutzten Dateien aus `project/`)
- `SCREENS.md`: Inhalte und Regeln je Ansicht, Annahmen, Entscheidungen und offene Punkte (Abschnitt 12)
- `CONTROLS.md`: Bedienkonzept, Zustände, Beispielspielstand
- `panels/`: Quelle der 45 Tafeln. `bash panels/run.sh` baut `project/*.dc.html` neu, nimmt alle auf (`shots/`, nicht versioniert) und misst sie. `bash panels/run.sh DeskMap 1440x900` nimmt nur eine Tafel auf. Tafeln nicht direkt ändern. Sie sind abgenommen: Änderungen und fehlende Ansichten zuerst im Artefakt zeigen und vom Nutzer abnehmen lassen.
- `project/assets/ds/`: Stand des Design-Systems, mit dem die Tafeln abgenommen wurden, dazu `tokens-new.css`. Für den Code gilt das Design-System in `../auenzwist-design-system/`, das diese Werte enthält. Zwei Unterschiede: Die Variablen `--compact-*` gibt es dort nicht, nur die gleichnamigen Klassen `.compact-*`. Diese Klassen setzen dort kein `lining-nums`; Versalziffern muss die Anwendung zentral setzen (Regel im Markenbuch). Der Kopfkommentar in `tokens-new.css` („noch nicht abgenommen“) stammt aus der Zeit vor der Abnahme und bleibt, damit die Datei dem Artefakt gleicht.
- Grenzen: Die Tafeln haben keine Logik und wurden nicht auf einem echten Handy getestet.
- Weltbilder unter `project/assets/screens/` sind Standbilder, keine Aufnahmen aus dem Spiel.
- `render-source/{siedlung,gefecht}/`: geänderte Quellen der Weltbilder. Sie gehören jeweils über eine eigene Kopie von `docs/design/render-source/world3` (Bauweg siehe dort). In den Skripten `<Projekt>` durch den Projektpfad ersetzen. Dieser Weg wurde nach dem Kopieren nicht erneut getestet; `siedlung/final.sh` ist nur auf Syntax geprüft.
- Kurze Dateinamen verwenden: Unter Windows laden Bilder ab 260 Zeichen Gesamtpfad nicht.
