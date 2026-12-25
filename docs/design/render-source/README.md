# Quellen der Design-Bilder

Prozedurale Three.js-Szenen, aus denen die Weltbilder des Design-Systems entstanden sind. Referenz und Werkzeug für neue Entwürfe, kein Anwendungscode und keine Spielmodelle.

- `world3/`: Burg, Dorf, Belagerung, Baumenü-Bilder und die Echtzeitprobe
- `figures/`: Nahaufnahmen von Rittern und Truppen

## Weltbilder erzeugen

In Git Bash, von `world3/` aus. Three.js wird nur in diesem Ordner installiert, Playwright kommt aus dem Hauptprojekt, Google Chrome muss installiert sein.

```bash
npm ci
mkdir -p data out
cd figlib && export HK=3
for i in 0 1 2; do HV=$i node build.mjs horse$i horse; done
node all.mjs
cd ..
node render.cjs game out/game.jpg
```

`data/`, `out/` und `node_modules/` nicht committen. Für `figures/` ist der Ablauf nicht erneut getestet: Modelle baut `build.mjs`, Bilder macht `shot.cjs`.
