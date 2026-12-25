# WorldFigures

Die Formvorlage legt Körperbau, Ausrüstung und Erkennbarkeit von Rittern und Truppen fest.

**Einsatz:** Beim Modellieren von Figuren, bei Entfernungsstufen und beim Einfärben nach Haus. Licht und Material regelt WorldStyle.

**Was der Verwender liefert:** Truppe und Haus. Das Haus setzt Tuchfarbe, Schild, Fahne und Zeichen gemeinsam.

## Körperbau
Ein Mann ist 1,79 m groß und misst 7,3 Kopfhöhen (Kopf 24,5 cm). Gesichter ruhig, ohne Miene.

## Umriss
| Truppe | Erkennbar an |
| --- | --- |
| Pionier | Schaufel am Boden, Axt |
| Spießknecht | senkrechter Spieß, 2,7 m |
| Ritter zu Pferd | Pferd mit Decke, schräge Lanze |
| Schildknecht | breite Hutkrempe, Schild vor dem Körper |
| Ritter zu Fuß | spitzer Helm, Schwert, Schild an der Seite |
| Bogenschütze | gespannter Bogen quer |

## Hausfarben
| Haus | Oberfläche | Tuch im Modell |
| --- | --- | --- |
| Garbenau | `house-garbenau` | `#3A442A` |
| Sturmhut | `house-sturmhut` | `#5E211B` |
| Binsenfurt | `house-binsenfurt` | `#263A50` |
| Quendelstein | `house-quendelstein` | `#9D9788` |

Haus nie nur über die Farbe zeigen, immer mit Zeichen. Der Widder blickt auf Pferdedecken in Laufrichtung.

## Detailbudget
| Dreiecke | Nah | Mittel | Fern |
| --- | --- | --- | --- |
| Mann zu Fuß | 6.000 | 1.500 | 300 |
| Reiter mit Pferd | 12.000 | 3.000 | 600 |
| Gleichzeitig sichtbar | 40 | 160 | 600 |

Gemessen in Task_03 (24.12.2026) mit Babylon.js, WebGL2, Intel UHD. 800 Männer zu Fuß in dieser Aufteilung, dazu 300 Gebäude und Gelände:

| Einstellung | GPU-Zeit je Bild |
| --- | --- |
| 1600 x 900, Schattenkarte 2048, nahe und mittlere Figuren werfen Schatten | 18,27 ms |
| 1200 x 675, Schattenkarte 1024, nur nahe Figuren werfen Schatten | 14,67 ms |
| 1200 x 675, ohne Schattenkarte | 9,87 ms |

- Das Budget für Männer zu Fuß hält das Ziel von 16,7 ms mit der zweiten Einstellung. Sie ist der Standard für einfache Grafik (`docs/architecture.md`).
- 600 zusätzliche ferne Figuren kosteten rund 1,9 ms (1600 x 900). Bei Knappheit zuerst Schatten und Pixel sparen, nicht ferne Figuren.
- Reiter mit Pferd sind nicht gemessen, ihre Werte bleiben Startwerte. Die Messfiguren hatten einfaches Licht und keine Texturen.

Die Figuren der Standbilder haben 0,7 bis 1,5 Millionen Dreiecke und sind keine Spielmodelle.

## Zustände
Gezeigt sind Ruhehaltung, Umriss und drei kleine Größen. Auswahl, Verwundung und Bewegung sind noch nicht festgelegt.

## Handyregeln
- Bei 32 px und weniger ähneln sich Schildknecht und Ritter zu Fuß. Dort trägt jede Truppe eine Fahne und ein Truppenzeichen.
- Antippfläche einer Truppe mindestens 44 px, auch wenn die Figur kleiner ist.
