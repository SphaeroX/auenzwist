# Kern-Screens (Task 02)

**Stand: Gesamtentwurf vom Nutzer abgenommen am 2026-12-23**, Artefaktversion `1798041773-db48`. Was dabei einzeln entschieden wurde und was offen ist, steht in `SCREENS.md` Abschnitt 12.

- Artefakt: https://claude.ai/artifact/1kF9pTKcNfsiSbEyTEqSGh (enthält alle Tafeln und die davon genutzten Dateien aus `project/`)
- `SCREENS.md`: Inhalte und Regeln je Ansicht, Annahmen, Entscheidungen und offene Punkte (Abschnitt 12)
- `CONTROLS.md`: Bedienkonzept, Zustände, Beispielspielstand
- **Nachtrag Task_06, vom Agenten entschieden (Auftrag vom 2026-12-25):** acht Tafeln `DeskSettings*`, `DeskGroups*` und `SettingsStates` (`SCREENS.md` 13). Sie liegen auch im Artefakt (Version `1798215698-673b`) und sind nicht vom Nutzer abgenommen. Ihr Stylesheet ist `assets/ds/settings.css`, damit die abgenommenen Tafeln unverändert bleiben. Nur diese bauen: `BEREICH=settings bash panels/run.sh DeskSettings DeskGroups 1440x900 1280x720`.
- **Nachtrag Task_08, vom Agenten entschieden (Auftrag vom 2026-12-25):** sechs Tafeln `DeskWay*` und `LineMarks` zum Ziehen von Weg, Palisade und Mauer (`SCREENS.md` 14). Sie liegen auch im Artefakt (Version `1798268892-3e33`) und sind nicht vom Nutzer abgenommen. Stylesheet: `assets/ds/line.css`. Nur diese bauen: `BEREICH=line bash panels/run.sh DeskWay LineMarks 1440x900 1280x720`.
- **Nachtrag Task_09, vom Agenten entschieden (Auftrag vom 2026-12-25):** neun Tafeln (`DeskMood`, `DeskMoodMedium`, `DeskMoodBad`, `DeskFolkTiles`, `DeskFolkBuild`, `DeskDairy`, `DeskWell`, `DeskGreen`, `DeskHouse`) und `FolkMarks` zu Volk, Nahrung und Stimmung (`SCREENS.md` 15). Sie liegen auch im Artefakt (Version `1798300521-5958`) und sind nicht vom Nutzer abgenommen. Stylesheet: `assets/ds/folk.css`. Nur diese bauen: `BEREICH=folk bash panels/run.sh DeskMood DeskMoodMedium DeskMoodBad DeskFolkTiles DeskFolkBuild DeskDairy DeskWell DeskGreen DeskHouse FolkMarks 1440x900 1280x720`. Der Lauf schreibt auch `assets/ds/screens.css` neu; diese Änderung nicht übernehmen.
- **Nachtrag Task_10, vom Agenten entschieden (Auftrag vom 2026-12-25):** sieben Tafeln (`DeskMarket`, `DeskGoods`, `DeskTradeTiles`, `DeskTradeBuild`, `DeskMill`, `DeskSmithy`, `DeskLanding`) und `TradeMarks` zu Waren, Markt und Flößen (`SCREENS.md` 16). Sie liegen auch im Artefakt (Version `1798350246-0f88`) und sind nicht vom Nutzer abgenommen. Stylesheet: `assets/ds/trade.css`, dazu `folk.css`. Nur diese bauen: `BEREICH=trade bash panels/run.sh DeskMarket DeskGoods DeskTradeTiles DeskTradeBuild DeskMill DeskSmithy DeskLanding TradeMarks 1440x900 1280x720`.
- **Nachtrag Task_12, vom Agenten entschieden (Auftrag vom 2026-12-25):** zehn Tafeln (`DeskTraining`, `DeskTrainingLocked`, `DeskTroopsForm`, `DeskTroopsHeight`, `DeskTroopsFlee`, `DeskTroopsRefill`, `DeskTroopsMerge`, `DeskTroopsDismiss`, `DeskSapper`, `DeskSettingsSound`) und `WarMarks` zu Truppen und Kampf (`SCREENS.md` 17). Sie liegen auch im Artefakt (Version `1798430210-28e4`) und sind nicht vom Nutzer abgenommen. Stylesheet: `assets/ds/war.css`, dazu `folk.css` und `trade.css`. Nur diese bauen: `BEREICH=war bash panels/run.sh DeskTraining DeskTrainingLocked DeskTroopsForm DeskTroopsHeight DeskTroopsFlee DeskTroopsRefill DeskTroopsMerge DeskTroopsDismiss DeskSapper DeskSettingsSound WarMarks 1440x900 1280x720`. `DeskSettingsSound` entsteht aus dem fertigen `DeskSettings`; dieses vorher bauen, wenn es sich ändert.
- **Nachtrag Task_13, vom Agenten entschieden (Auftrag vom 2026-12-25):** zwölf Tafeln (`DeskWallTiles`, `DeskWall`, `DeskWallBlocked`, `DeskWallRing`, `DeskWallGate`, `DeskWallTower`, `DeskWallSelected`, `DeskGate`, `DeskTower`, `DeskWallTop`, `DeskWallMend`, `DeskWallFall`) und `WallMarks` zu Mauer, Tor und Turm (`SCREENS.md` 18). Sie liegen auch im Artefakt (Version `1798464593-79b6`) und sind nicht vom Nutzer abgenommen. Stylesheet: `assets/ds/wall.css`, dazu `folk.css`, `trade.css`, `war.css` und `line.css`. Griffe und Zeichen in der Welt: `panels/wall-points.json`, aus der Kamera berechnet; nach einem neuen Bild anpassen. Nur diese bauen: `BEREICH=wall bash panels/run.sh DeskWallTiles DeskWall DeskWallBlocked DeskWallRing DeskWallGate DeskWallTower DeskWallSelected DeskGate DeskTower DeskWallTop DeskWallMend DeskWallFall WallMarks 1440x900 1280x720`.
- **Nachtrag Task_14, vom Agenten entschieden (Auftrag vom 2026-12-25):** fünfzehn Tafeln (`DeskSiegeTiles`, `DeskSiegeBuild`, `DeskSiegeBlocked`, `DeskSiegeLadder`, `DeskSiegeRam`, `DeskSiegeSling`, `DeskSiegeRoof`, `DeskSiegePitch`, `DeskSiegeFire`, `DeskSiegeBees`, `DeskSiegePush`, `DeskSiegeDefend`, `DeskSiegeDouse`, `DeskSiegePostern`, `DeskSiegeSally`) und `SiegeMarks` zur Belagerung (`SCREENS.md` 19). Sie liegen auch im Artefakt (Version `1798494839-f483`) und sind nicht vom Nutzer abgenommen. Stylesheet: `assets/ds/siege.css`, dazu `folk.css`, `trade.css`, `war.css`, `line.css` und `wall.css`. Zeichen in der Welt und Ausschnitte: `panels/siege-points.json`; nach einem neuen Bild anpassen. Nur diese bauen: `BEREICH=siege bash panels/run.sh DeskSiegeTiles DeskSiegeBuild DeskSiegeBlocked DeskSiegeLadder DeskSiegeRam DeskSiegeSling DeskSiegeRoof DeskSiegePitch DeskSiegeFire DeskSiegeBees DeskSiegePush DeskSiegeDefend DeskSiegeDouse DeskSiegePostern DeskSiegeSally SiegeMarks 1440x900 1280x720`. Der Bau schreibt `project/assets/ds/screens.css` um; diese Änderung danach verwerfen.
- **Nachtrag Task_16, vom Agenten entschieden (Auftrag vom 2026-12-25):** zwei Tafeln (`DeskStartHouses`, `DeskStartDrawn`) zur Hauswahl auf der Startseite (`SCREENS.md` 20). Sie liegen nur hier, nicht im Artefakt und nicht in `project/canvas.json`, und sind nicht vom Nutzer abgenommen. Die abgenommene Tafel `DeskStart` ist unverändert. Stylesheet: `assets/ds/houses.css`. Nur diese bauen: `BEREICH=houses bash panels/run.sh DeskStartHouses DeskStartDrawn 1440x900 1280x720`. Der gemeldete Überlauf der Bühne ist gewollt, das Weltbild ist größer als das Fenster. Der Bau schreibt `project/assets/ds/screens.css` um; diese Änderung danach verwerfen.
- **Nachtrag Task_17, vom Agenten entschieden (Auftrag vom 2026-12-25):** 23 Tafeln und `MatchStates` für eine vollständige Partie (`SCREENS.md` 22, dort die Liste). Sie liegen nur hier, nicht im Artefakt und nicht in `project/canvas.json`, und sind nicht vom Nutzer abgenommen. Abgenommene Tafeln sind unverändert. Stylesheet: `assets/ds/match.css`, dazu `houses.css` und `settings.css`. Nur diese bauen: `BEREICH=match bash panels/run.sh DeskRightsTab DeskRightsWarn DeskMapRights DeskMapRest DeskMapPeace DeskEndCastle DeskEndRights DeskDefeatRights DeskStartLand DeskStartResume DeskSaves DeskSavesEmpty DeskSavesError DeskSavesDelete DeskSavesProve DeskMenuSave DeskLeave DeskLeaveUnsaved DeskGuide DeskGuideRights DeskSettingsTabs DeskSettingsTone DeskSettingsGraphics MatchStates 1440x900 1280x720`. `DeskStartLand` und `DeskStartResume` entstehen aus dem fertigen `DeskStartHouses`, `DeskSettingsTabs` aus `DeskSettings`; diese vorher bauen, wenn sie sich ändern. Meldet die Messung „Fonts false“, kam die Webschrift nicht aus dem Netz; dann neu aufnehmen.
- Jeder Baulauf schreibt `assets/ds/screens.css` neu und übernimmt dabei jüngere, wertgleiche Schreibweisen aus dem Design-System (`var(--duration-state)` statt `.14s`). Diese Änderung nicht mit einchecken.
- `panels/`: Quelle der 143 Tafeln, davon 45 abgenommen. `bash panels/run.sh` baut `project/*.dc.html` neu, nimmt alle auf (`shots/`, nicht versioniert) und misst sie. `bash panels/run.sh DeskMap 1440x900` nimmt nur eine Tafel auf. Tafeln nicht direkt ändern. Die 45 sind abgenommen: Änderungen und fehlende Ansichten zuerst im Artefakt zeigen und vom Nutzer abnehmen lassen.
- `project/assets/ds/`: Stand des Design-Systems, mit dem die Tafeln abgenommen wurden, dazu `tokens-new.css`. Für den Code gilt das Design-System in `../auenzwist-design-system/`, das diese Werte enthält. Zwei Unterschiede: Die Variablen `--compact-*` gibt es dort nicht, nur die gleichnamigen Klassen `.compact-*`. Diese Klassen setzen dort kein `lining-nums`; Versalziffern muss die Anwendung zentral setzen (Regel im Markenbuch). Der Kopfkommentar in `tokens-new.css` („noch nicht abgenommen“) stammt aus der Zeit vor der Abnahme und bleibt, damit die Datei dem Artefakt gleicht.
- Grenzen: Die Tafeln haben keine Logik und wurden nicht auf einem echten Handy getestet.
- Weltbilder unter `project/assets/screens/` sind Standbilder, keine Aufnahmen aus dem Spiel.
- `render-source/{siedlung,gefecht}/`: geänderte Quellen der Weltbilder. Sie gehören jeweils über eine eigene Kopie von `docs/design/render-source/world3` (Bauweg siehe dort). In den Skripten `<Projekt>` durch den Projektpfad ersetzen. Dieser Weg wurde nach dem Kopieren nicht erneut getestet; `siedlung/final.sh` ist nur auf Syntax geprüft.
- `render-source/wege/`: Zusatz zu `siedlung` für die Wegbilder `way-*.jpg` und `Ritterkarte/way.jpg`. In der Arbeitskopie `main.js` in `main.siedlung.js` umbenennen, beide Dateien dazulegen, `python wege.py` ausführen und dann `node render.cjs calm <bild>.jpg 48 1.5 2160 1350 700 "&d=1&c=58_52_92_25_2.2_14_30.5&way=<frei|gesperrt|weiter|gewaehlt>"`, für das Kachelbild `node render.cjs b_way way.jpg 32 1.5 480 360 45 ""`.
- `render-source/folk/`: Zusatz zu `wege` für `folk-*.jpg` und die Kacheln `Ritterkarte/dairy.jpg`, `well.jpg`, `green.jpg`. In derselben Arbeitskopie nach `python wege.py` noch `python folk.py` ausführen, dann `node render.cjs calm <bild>.jpg 48 1.5 2160 1350 700 "&d=1&c=58_52_92_25_2.2_14_30.5&folk=<none|plan|dairy|well|green|house>"` (`none` ergibt `folk-calm.jpg`), für die Kacheln `node render.cjs b_dairy,b_well,b_green dairy.jpg,well.jpg,green.jpg 32 1.5 480 360 45 ""`.
- `render-source/trade/`: Zusatz zu `folk` für `trade-*.jpg` und die Kacheln `grainField`, `flaxField`, `bakery`, `weaver`, `forge`, `market`, `landing`. Nach `python folk.py` noch `python trade.py` ausführen, dann `node render.cjs calm <bild>.jpg 48 1.5 2160 1350 700 "&d=1&c=<Kamera>&trade=<calm|market|forge|landing|plan|mill>"`. Kamera für `calm`, `market`, `forge`: `58_52_92_25_2.2_14_30.5`; für `landing`, `plan`, `mill`: `57_52_101_24_2.2_23_30.5`, damit der Fluss über dem Fenster liegt. Kacheln: `node render.cjs b_market market.jpg 32 1.5 480 360 45 ""`.
- `render-source/war/`: Zusatz zu `gefecht` für `war-*.jpg`. In einer Arbeitskopie von `gefecht` das fertige `main.js` als `main.gefecht.js` und `land.js` als `land.gefecht.js` ablegen, beide Dateien dazulegen, `python war.py` ausführen, dann `node render.cjs troops <bild>.jpg 48 1.5 2160 1350 650 "&war=<barracks|form|flee|height|sapper|refill|merge>&c=<Kamera>"`. Kamera: `39.3_16.5_-94_39.8_.7_-61.5_31`; für `height` `39.3_18_-98_39.8_3.4_-64_33`, für `barracks` `39.3_16.5_-98_39.8_.7_-65.5_33`.
- `render-source/wall/`: Zusatz zu `war` für `wall-*.jpg` und vier Kacheln. Nach `python war.py` noch `python wall.py` ausführen, dann `node render.cjs troops <bild>.jpg 48 1.5 2160 1350 600 "&war=wall&wall=<Szene>&c=<Kamera>"`. `&pts=<u>~<v>~<Höhe>!…` gibt Bildpunkte für `wall-points.json` aus (Ursprung am Tor, u nach rechts, v nach außen). Laufen mehrere Bilder zugleich, die Wartezeit in `render.cjs` (170 s) erhöhen.
- `render-source/siege/`: Zusatz zu `wall` für `siege-*.jpg` und fünf Kacheln. Nach `python wall.py` noch `python siege.py` ausführen, dann `node render.cjs troops <bild>.jpg 48 1.5 1800 1125 285 "&war=wall&wall=s_<Szene>&c=<Kamera>"`, für die Kacheln `node render.cjs b_<sladder|sram|ssling|sroof|spostern> <bild>.jpg 48 1.5 480 360 45 ""`. Kameras:

  | Szene | Kamera |
  |---|---|
  | `camp` | `43_17_-122_41_0_-86_30` |
  | `plan` | `43_17_-122_43_0_-86_30` |
  | `near` | `45_21_-108_41_0_-80_33` |
  | `ladder` | `53_13_-90_38_3.8_-69_38` |
  | `ram` | `56_13_-90_40_1_-71.5_36` |
  | `sling` | `61_22_-125_42_0_-91.5_39` |
  | `roof` | `59_13_-98_42.5_.5_-78_34` |
  | `bees` | `37_19_-97_36.2_3.9_-70_38` |
  | `fire` | `27_13_-90_42_.8_-72_36` |
  | `push` | `32_14.5_-92_49_2.8_-70_38` |
  | `pitch` | `57_25_-39_47_1_-74_38` |
  | `defend` | `24_14_-89_40.5_2.3_-69_41` |
  | `douse` | `49_14_-45_40_0_-65_36` |
  | `postern` | `50_17_-101_49_2.6_-68_33` |
  | `sally` | `55_21_-110_42_-1_-83_36` |


  | Bild | Szene | Kamera |
  |---|---|---|
  | `calm` | `calm` | `43_38_-116_41_0_-61_32` |
  | `free` | `free` | `46_34_-108_38_0_-63_31` |
  | `blocked` | `pale` | `38_33_-108_33_0_-63_31` |
  | `ring` | `ring` | `44_50_-112_41_0_-57_35` |
  | `gate` | `setgate` | `44_33_-108_41_0_-62_31` |
  | `tower` | `tower` | `32_34_-110_27_4_-62_32` |
  | `selected` | `chosen` | `35_34_-108_33_0_-62_31` |
  | `gate-auto`, `gate-open`, `gate-shut` | `gate`, dazu `&gm=auto`, `open` oder `shut` | `46_15_-93_41_2.5_-66_32` |
  | `crew` | `crew` | `56_18_-97_59_5.5_-66_35` |
  | `top` | `top` | `57_21_-41_47_2_-73_38` |
  | `mend` | `mend` | `50_20_-41_52_-.5_-68_40` |
  | `fall` | `fall` | `36_18_-97_35_1.5_-66_35` |
  | `stages` | `stages` | `41_26_-122_41_1_-73_26.5` |
  | `slope` | `slope` | `46_24_-112_38_2_-70_33` |

  `gate-open`, `gate-shut` und `slope` nur in 1080 x 675 mit 200 KB. Kacheln: `node render.cjs b_pale palisade.jpg 48 1.5 480 360 45 ""`, ebenso `b_pgate` (`palisadeGate`), `b_gate` (`gate`), `b_wtower` (`wallTower`).
- `render-source/sieg/`: Zusatz zu `siege` für `end-castle.jpg`. Nach `python siege.py` noch `python sieg.py` ausführen, dann `node render.cjs take end-castle.jpg 48 1.5 2160 1350 760`. Kamera und Belichtung stehen im Skript.
- Kurze Dateinamen verwenden: Unter Windows laden Bilder ab 260 Zeichen Gesamtpfad nicht.
