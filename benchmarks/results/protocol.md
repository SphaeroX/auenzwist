# Messprotokoll Engine-Vergleich

Erzeugt aus den Ergebnisdateien mit `npm run bench:report`. Versionen: Three.js 0.188.0, Babylon.js 9.40.0.

## Entscheidung

Keine Entscheidung. Es fehlen Messungen oder die Paketgröße.

Voraussetzung ist der Standbildvergleich nach 6.7. Dieses Protokoll prüft ihn nicht.

| Zelle | Ergebnis | Kennwert | Figuren | Three.js in ms | Babylon.js in ms | Ziel 16,7 ms: Three.js | Ziel: Babylon.js |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Intel UHD, WebGPU | unvollständig | nicht gemessen | 800 | nicht gemessen | nicht gemessen | nicht gemessen | nicht gemessen |
| Intel UHD, WebGL2 | unentschieden | mittlere Bildzeit | 800 | 26,51 (26,44 bis 26,53) | 23,90 (23,88 bis 23,90) | nein | nein |

2.000 Figuren mit WebGL2 (Engpasszeit t_B): Three.js 23,72 (23,72 bis 23,73) ms, Babylon.js 21,31 (21,30 bis 21,31) ms.

Paketgröße (minifiziert, gzip): Three.js 240.317 Byte, Babylon.js 509.622 Byte.

## Geräte

| Gerät | Weg | GPU | Browser | System | Auflösung | WebGPU-Stufe |
| --- | --- | --- | --- | --- | --- | --- |
| Laptop, Intel UHD (gewertet) | WebGL2 | ANGLE (Intel, Intel(R) UHD Graphics (0x0000A788) Direct3D11 vs_5_0 ps_5_0, D3D11) | Chrome/159.0.8154.113 | Microsoft Windows NT 10.0.26300.0 | 1600 x 900 | entfällt |
| Laptop, RTX 4080 (nur berichtet) | WebGL2 | ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Laptop GPU (0x000027E0) Direct3D11 vs_5_0 ps_5_0, D3D11) | Chrome/159.0.8154.113 | Microsoft Windows NT 10.0.26300.0 | 1600 x 900 | entfällt |
| Laptop, RTX 4080 (nur berichtet) | WebGPU | nvidia lovelace 0x27e0 NVIDIA GeForce RTX 4080 Laptop GPU | Chrome/159.0.8154.113 | Microsoft Windows NT 10.0.26300.0 | 1600 x 900 | core |
| Laptop, Intel UHD (gewertet) | WebGPU | intel gen-12lp 0xa788 Intel(R) UHD Graphics | Chrome/159.0.8154.113 | Microsoft Windows NT 10.0.26300.0 | 1600 x 900 | core |
| Laptop, Intel UHD (gewertet) | WebGL2 | ANGLE (Intel, Intel(R) UHD Graphics (0x0000A788) Direct3D11 vs_5_0 ps_5_0, D3D11) | Chrome/159.0.8154.113 | Microsoft Windows NT 10.0.26300.0 | 1200 x 675 | entfällt |
| Laptop, Intel UHD (gewertet) | WebGPU | intel gen-12lp 0xa788 Intel(R) UHD Graphics | Chrome/159.0.8154.113 | Microsoft Windows NT 10.0.26300.0 | 1200 x 675 | core |

Intel(R) UHD Graphics: Monitor 3440 x 1440, 100 Hz. Der Monitor hängt an der anderen GPU (NVIDIA GeForce RTX 4080 Laptop GPU). In der Bildzeit steckt deshalb ein Kopierschritt, in t_B nicht.

NVIDIA GeForce RTX 4080 Laptop GPU: Monitor 3440 x 1440, 100 Hz.

## Messwerte

Median der Läufe, in Klammern Minimum und Maximum. Zeiten in ms. Ein Einzellauf ist nur ein Hinweis. H Hauptvergleich, G mit GPU-Sonde, E Einzelgebäude, L lineare Ausgabe, M Kantenglättung, S Sparstufe (G am Ende: mit Sonde), T leere Szene, R Referenz, W wiederholter Start.

### Laptop, Intel UHD (gewertet)

| Reihe | Figuren | Weg | Engine | Läufe | Bildzeit | Bilder/s | 1-%-Tiefstwert | CPU | GPU | Vorarbeit | Aufrufe | Start gesamt | Erstes Bild | GPU-Speicher in MiB | JS-Speicher in MiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E | 800 | WebGL2 | Babylon.js | 1 | 22,20 | 45,0 | 32,0 | 1,39 | nicht gemessen | 0,07 | 469 | 369 | 5 | 60,7 | nicht gemessen |
| E | 800 | WebGL2 | Three.js | 1 | 24,99 | 40,0 | 32,5 | 1,23 | nicht gemessen | 0,05 | 469 | 235 | 4 | 45,2 | nicht gemessen |
| G | 200 | WebGL2 | Babylon.js | 1 | 22,03 | 45,4 | 32,7 | 0,40 | 16,40 | 0,03 | 17 | 352 | 1 | 60,7 | nicht gemessen |
| G | 200 | WebGL2 | Three.js | 1 | 24,86 | 40,2 | 32,5 | 0,38 | 19,24 | 0,02 | 18 | 226 | 1 | 45,1 | nicht gemessen |
| G | 200 | WebGPU | Babylon.js | 1 | 26,02 | 38,4 | 20,5 | 0,54 | 18,38 | 0,02 | 17 | 884 | 2 | 60,7 | nicht gemessen |
| G | 200 | WebGPU | Three.js | 1 | 28,33 | 35,3 | 19,9 | 0,71 | 26,42 | 0,04 | 18 | 712 | 5 | 45,1 | nicht gemessen |
| G | 800 | WebGL2 | Babylon.js | 3 | 23,92 (23,90 bis 23,94) | 41,8 (41,8 bis 41,8) | 32,9 (32,7 bis 32,9) | 0,50 (0,44 bis 0,57) | 18,27 (18,27 bis 18,29) | 0,09 (0,08 bis 0,11) | 18 | 344 (335 bis 345) | 1 (1 bis 2) | 60,7 | nicht gemessen |
| G | 800 | WebGL2 | Three.js | 3 | 26,59 (26,59 bis 26,61) | 37,6 (37,6 bis 37,6) | 32,1 (30,8 bis 32,4) | 0,47 (0,47 bis 0,51) | 20,98 (20,98 bis 20,99) | 0,08 (0,07 bis 0,08) | 19 | 233 (219 bis 242) | 2 (1 bis 2) | 45,2 | nicht gemessen |
| G | 800 | WebGPU | Babylon.js | 3 | 28,92 (28,88 bis 28,94) | 34,6 (34,6 bis 34,6) | 20,4 (20,2 bis 20,4) | 0,81 (0,70 bis 0,92) | 21,11 (21,10 bis 21,12) | 0,11 (0,09 bis 0,12) | 18 | 1.449 (1.425 bis 1.456) | 2 (2 bis 3) | 60,7 | nicht gemessen |
| G | 2.000 | WebGL2 | Babylon.js | 3 | 26,99 (26,97 bis 27,01) | 37,1 (37,0 bis 37,1) | 32,5 (30,2 bis 32,9) | 0,60 (0,51 bis 0,73) | 21,31 (21,30 bis 21,31) | 0,19 (0,15 bis 0,25) | 18 | 344 (335 bis 351) | 1 (1 bis 1) | 60,8 | nicht gemessen |
| G | 2.000 | WebGL2 | Three.js | 3 | 29,29 (29,27 bis 29,29) | 34,1 (34,1 bis 34,2) | 24,9 (24,7 bis 25,0) | 0,67 (0,61 bis 0,79) | 23,72 (23,72 bis 23,73) | 0,21 (0,18 bis 0,26) | 19 | 225 (218 bis 227) | 1 (1 bis 1) | 45,3 | nicht gemessen |
| G | 2.000 | WebGPU | Babylon.js | 3 | 33,64 (33,64 bis 33,69) | 29,7 (29,7 bis 29,7) | 16,9 (16,9 bis 17,0) | 1,10 (0,97 bis 1,13) | 25,56 (25,55 bis 25,56) | 0,26 (0,22 bis 0,27) | 18 | 1.452 (962 bis 1.476) | 2 (2 bis 5) | 60,9 | nicht gemessen |
| G | 2.000 | WebGPU | Three.js | 3 | 35,03 (34,97 bis 35,03) | 28,5 (28,5 bis 28,6) | 14,7 (14,5 bis 15,9) | 0,95 (0,84 bis 0,95) | 33,53 (33,52 bis 33,54) | 0,26 (0,21 bis 0,26) | 19 | 726 (717 bis 740) | 7 (2 bis 8) | 45,3 | nicht gemessen |
| H | 200 | WebGL2 | Babylon.js | 1 | 22,00 | 45,5 | 32,7 | 0,39 | nicht gemessen | 0,03 | 17 | 344 | 1 | 60,7 | 21,5 |
| H | 200 | WebGL2 | Three.js | 1 | 24,83 | 40,3 | 32,7 | 0,51 | nicht gemessen | 0,03 | 18 | 217 | 2 | 45,1 | 19,2 |
| H | 800 | WebGL2 | Babylon.js | 3 | 23,90 (23,88 bis 23,90) | 41,8 (41,8 bis 41,9) | 32,6 (32,3 bis 32,9) | 0,48 (0,44 bis 0,56) | nicht gemessen | 0,09 (0,07 bis 0,10) | 18 | 350 (349 bis 354) | 1 (1 bis 1) | 60,7 | 21,8 |
| H | 800 | WebGL2 | Three.js | 3 | 26,51 (26,44 bis 26,53) | 37,7 (37,7 bis 37,8) | 32,7 (32,4 bis 33,0) | 0,51 (0,42 bis 0,54) | nicht gemessen | 0,08 (0,06 bis 0,09) | 19 | 219 (217 bis 248) | 2 (1 bis 2) | 45,2 | 19,4 |
| H | 800 | WebGPU | Babylon.js | 1 | 28,53 | 35,1 | 19,7 | 0,88 | nicht gemessen | 0,12 | 18 | 1.465 | 3 | 60,7 | 17,2 |
| H | 2.000 | WebGL2 | Babylon.js | 3 | 26,93 (26,91 bis 26,93) | 37,1 (37,1 bis 37,2) | 32,3 (30,2 bis 32,4) | 0,61 (0,48 bis 0,68) | nicht gemessen | 0,19 (0,13 bis 0,23) | 18 | 339 (338 bis 357) | 1 (1 bis 2) | 60,8 | 22,0 |
| H | 2.000 | WebGL2 | Three.js | 3 | 29,22 (29,20 bis 29,24) | 34,2 (34,2 bis 34,2) | 28,9 (24,8 bis 30,7) | 0,61 (0,58 bis 0,63) | nicht gemessen | 0,18 (0,16 bis 0,18) | 19 | 229 (225 bis 238) | 1 (1 bis 1) | 45,3 | 19,6 |
| H | 2.000 | WebGPU | Babylon.js | 3 | 32,99 (32,92 bis 33,01) | 30,3 (30,3 bis 30,4) | 16,1 (16,1 bis 16,3) | 0,93 (0,92 bis 0,99) | nicht gemessen | 0,22 (0,22 bis 0,23) | 18 | 952 (943 bis 1.502) | 2 (2 bis 3) | 60,9 | 22,9 |
| L | 800 | WebGL2 | Three.js | 1 | 23,61 | 42,3 | 32,6 | 0,44 | nicht gemessen | 0,08 | 18 | 213 | 2 | 28,7 | nicht gemessen |
| M | 800 | WebGL2 | Babylon.js | 1 | 28,66 | 34,9 | 30,7 | 0,59 | nicht gemessen | 0,10 | 18 | 358 | 1 | 99,2 | nicht gemessen |
| M | 800 | WebGL2 | Three.js | 1 | 42,37 | 23,6 | 19,6 | 0,68 | nicht gemessen | 0,11 | 19 | 226 | 1 | 105,6 | nicht gemessen |
| M | 800 | WebGPU | Babylon.js | 1 | 36,71 | 27,2 | 14,1 | 0,74 | nicht gemessen | 0,09 | 18 | 1.456 | 2 | 99,2 | nicht gemessen |
| R | 800 | WebGL2 | Three.js | 8 | 26,51 (26,45 bis 26,57) | 37,7 (37,6 bis 37,8) | 32,4 (31,9 bis 33,0) | 0,49 (0,38 bis 0,59) | nicht gemessen | 0,08 (0,05 bis 0,10) | 19 | 222 (214 bis 569) | 1 (1 bis 1) | 45,2 | nicht gemessen |
| S1 | 800 | WebGL2 | Babylon.js | 1 | 22,51 | 44,4 | 32,3 | 0,38 | nicht gemessen | 0,06 | 17 | 349 | 2 | 24,7 | nicht gemessen |
| S1 | 800 | WebGPU | Babylon.js | 1 | 26,51 | 37,7 | 19,9 | 0,50 | nicht gemessen | 0,06 | 17 | 1.465 | 2 | 24,7 | nicht gemessen |
| S1G | 800 | WebGL2 | Babylon.js | 1 | 22,57 | 44,3 | 32,9 | 0,38 | 16,92 | 0,06 | 17 | 340 | 2 | 24,7 | nicht gemessen |
| S1G | 800 | WebGPU | Babylon.js | 1 | 27,13 | 36,9 | 20,4 | 0,78 | 19,32 | 0,10 | 17 | 961 | 2 | 24,7 | nicht gemessen |
| S2 | 800 | WebGL2 | Babylon.js | 1 | 19,69 | 50,8 | 33,0 | 0,37 | nicht gemessen | 0,07 | 17 | 345 | 1 | 19,9 | nicht gemessen |
| S2G | 800 | WebGL2 | Babylon.js | 1 | 19,72 | 50,7 | 32,9 | 0,32 | 14,67 | 0,05 | 17 | 344 | 2 | 19,9 | nicht gemessen |
| S2G | 800 | WebGPU | Babylon.js | 1 | 23,78 | 42,0 | 25,5 | 0,76 | 16,79 | 0,10 | 17 | 927 | 2 | 19,9 | nicht gemessen |
| S3 | 800 | WebGL2 | Babylon.js | 1 | 14,86 | 67,3 | 49,0 | 0,31 | nicht gemessen | 0,09 | 10 | 241 | 1 | 7,9 | nicht gemessen |
| S3 | 800 | WebGPU | Babylon.js | 1 | 17,29 | 57,8 | 32,9 | 0,52 | nicht gemessen | 0,10 | 10 | 832 | 2 | 7,9 | nicht gemessen |
| S3G | 800 | WebGL2 | Babylon.js | 1 | 14,90 | 67,1 | 48,2 | 0,24 | 9,87 | 0,06 | 10 | 222 | 1 | 7,9 | nicht gemessen |
| S3G | 800 | WebGPU | Babylon.js | 1 | 17,79 | 56,2 | 35,3 | 0,41 | 10,91 | 0,06 | 10 | 857 | 1 | 7,9 | nicht gemessen |
| T | 800 | WebGL2 | Three.js | 4 | 10,08 (10,08 bis 10,10) | 99,0 (99,0 bis 99,2) | 50,9 (50,3 bis 54,0) | 0,10 (0,10 bis 0,11) | nicht gemessen | 0,00 | 1 | 108 (108 bis 527) | 1 (1 bis 1) | 27,5 | nicht gemessen |
| W | 800 | WebGL2 | Babylon.js | 1 | 23,83 | 42,0 | 24,6 | 0,65 | nicht gemessen | 0,12 | 18 | 324 | 4 | 60,7 | nicht gemessen |
| W | 800 | WebGL2 | Three.js | 1 | 26,50 | 37,7 | 22,7 | 0,61 | nicht gemessen | 0,10 | 19 | 146 | 2 | 45,2 | nicht gemessen |
| W | 800 | WebGPU | Babylon.js | 1 | 28,30 | 35,3 | 19,7 | 0,61 | nicht gemessen | 0,07 | 18 | 347 | 3 | 60,7 | nicht gemessen |

### Laptop, RTX 4080 (nur berichtet)

| Reihe | Figuren | Weg | Engine | Läufe | Bildzeit | Bilder/s | 1-%-Tiefstwert | CPU | GPU | Vorarbeit | Aufrufe | Start gesamt | Erstes Bild | GPU-Speicher in MiB | JS-Speicher in MiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G | 800 | WebGL2 | Babylon.js | 1 | 10,00 | 100,0 | 94,6 | 0,37 | 9,36 | 0,08 | 18 | 357 | 2 | 60,7 | nicht gemessen |
| G | 800 | WebGL2 | Three.js | 1 | 10,00 | 100,0 | 95,7 | 0,44 | 3,51 | 0,08 | 19 | 249 | 1 | 45,2 | nicht gemessen |
| G | 800 | WebGPU | Babylon.js | 1 | 10,00 | 100,0 | 95,7 | 0,59 | 1,59 | 0,07 | 18 | 937 | 2 | 60,7 | nicht gemessen |
| G | 800 | WebGPU | Three.js | 1 | 10,00 | 100,0 | 94,8 | 0,52 | 1,48 | 0,06 | 19 | 721 | 2 | 45,2 | nicht gemessen |
| H | 200 | WebGL2 | Babylon.js | 1 | 10,00 | 100,0 | 95,8 | 0,44 | nicht gemessen | 0,03 | 17 | 335 | 1 | 60,7 | 21,6 |
| H | 200 | WebGL2 | Three.js | 1 | 10,00 | 100,0 | 94,1 | 0,48 | nicht gemessen | 0,03 | 18 | 238 | 1 | 45,1 | 19,3 |
| H | 200 | WebGPU | Babylon.js | 1 | 10,00 | 100,0 | 95,3 | 0,48 | nicht gemessen | 0,02 | 17 | 869 | 2 | 60,7 | 17,0 |
| H | 200 | WebGPU | Three.js | 1 | 10,00 | 100,0 | 95,4 | 0,35 | nicht gemessen | 0,02 | 18 | 710 | 1 | 45,1 | 13,6 |
| H | 800 | WebGL2 | Babylon.js | 3 | 10,00 (10,00 bis 10,00) | 100,0 (100,0 bis 100,0) | 95,6 (95,1 bis 96,3) | 0,51 (0,50 bis 0,53) | nicht gemessen | 0,10 (0,09 bis 0,10) | 18 | 345 (341 bis 352) | 1 (1 bis 1) | 60,7 | 22,0 |
| H | 800 | WebGL2 | Three.js | 3 | 10,00 (10,00 bis 10,00) | 100,0 (100,0 bis 100,0) | 94,6 (94,5 bis 95,0) | 0,40 (0,40 bis 0,53) | nicht gemessen | 0,07 (0,07 bis 0,08) | 19 | 228 (224 bis 240) | 2 (1 bis 2) | 45,2 | 19,4 |
| H | 800 | WebGPU | Babylon.js | 3 | 10,00 (10,00 bis 10,00) | 100,0 (100,0 bis 100,0) | 95,4 (95,2 bis 95,6) | 0,63 (0,55 bis 0,68) | nicht gemessen | 0,07 (0,06 bis 0,08) | 18 | 914 (902 bis 956) | 2 (2 bis 2) | 60,7 | 17,5 |
| H | 800 | WebGPU | Three.js | 3 | 10,00 (10,00 bis 10,00) | 100,0 (100,0 bis 100,0) | 95,7 (95,1 bis 95,9) | 0,47 (0,45 bis 0,59) | nicht gemessen | 0,07 (0,07 bis 0,08) | 19 | 736 (721 bis 744) | 1 (1 bis 2) | 45,2 | 13,8 |
| H | 2.000 | WebGL2 | Babylon.js | 1 | 10,00 | 100,0 | 94,7 | 0,62 | nicht gemessen | 0,21 | 18 | 357 | 2 | 60,8 | 22,2 |
| H | 2.000 | WebGL2 | Three.js | 1 | 10,00 | 100,0 | 95,7 | 0,64 | nicht gemessen | 0,19 | 19 | 239 | 1 | 45,3 | 19,7 |
| H | 2.000 | WebGPU | Babylon.js | 1 | 10,00 | 100,0 | 95,5 | 0,72 | nicht gemessen | 0,14 | 18 | 959 | 2 | 60,9 | 17,7 |
| H | 2.000 | WebGPU | Three.js | 1 | 10,00 | 100,0 | 96,1 | 0,55 | nicht gemessen | 0,14 | 19 | 718 | 1 | 45,3 | 14,0 |
| R | 800 | WebGL2 | Three.js | 6 | 10,00 (10,00 bis 10,00) | 100,0 (100,0 bis 100,0) | 94,5 (93,8 bis 95,2) | 0,40 (0,34 bis 0,57) | nicht gemessen | 0,07 (0,05 bis 0,09) | 19 | 232 (229 bis 237) | 1 (1 bis 1) | 45,2 | nicht gemessen |
| T | 800 | WebGL2 | Three.js | 3 | 10,00 (10,00 bis 10,00) | 100,0 (100,0 bis 100,0) | 94,0 (93,8 bis 95,3) | 0,14 (0,13 bis 0,17) | nicht gemessen | 0,00 | 1 | 113 (111 bis 128) | 1 (1 bis 1) | 27,5 | nicht gemessen |
| W | 800 | WebGL2 | Babylon.js | 1 | 10,00 | 100,0 | 90,6 | 0,45 | nicht gemessen | 0,07 | 18 | 300 | 3 | 60,7 | nicht gemessen |
| W | 800 | WebGL2 | Three.js | 1 | 10,00 | 100,0 | 95,7 | 0,48 | nicht gemessen | 0,07 | 19 | 129 | 1 | 45,2 | nicht gemessen |
| W | 800 | WebGPU | Babylon.js | 1 | 10,00 | 100,0 | 95,8 | 0,79 | nicht gemessen | 0,09 | 18 | 285 | 2 | 60,7 | nicht gemessen |
| W | 800 | WebGPU | Three.js | 1 | 10,00 | 100,0 | 93,0 | 0,45 | nicht gemessen | 0,07 | 19 | 166 | 3 | 45,2 | nicht gemessen |

## Runden und Drift

| Gerät | Runde | T0 in ms | Referenz davor | Referenz danach | Drift über 5 % | wiederholt |
| --- | --- | --- | --- | --- | --- | --- |
| Laptop, Intel UHD (gewertet) | 1 | 9,90 | 26,45 | 26,51 | nein | nein |
| Laptop, Intel UHD (gewertet) | 2 | 9,80 | 26,51 | 26,53 | nein | nein |
| Laptop, Intel UHD (gewertet) | 3 | 9,90 | 26,57 | 26,56 | nein | nein |
| Laptop, Intel UHD (gewertet) | 4 | 9,60 | 26,50 | 26,48 | nein | nein |
| Laptop, RTX 4080 (nur berichtet) | 1 | 10,00 | 10,00 | 10,00 | nein | nein |
| Laptop, RTX 4080 (nur berichtet) | 2 | 10,00 | 10,00 | 10,00 | nein | nein |
| Laptop, RTX 4080 (nur berichtet) | 3 | 9,70 | 10,00 | 10,00 | nein | nein |

## Ungültige Versuche

65 Versuche waren ungültig.

| Lauf | Grund | gültig wiederholt |
| --- | --- | --- |
| E-uhd-babylon-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| E-uhd-babylon-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| E-uhd-babylon-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| E-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| E-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| E-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-2000-2 | The frame times do not fit the refresh interval of 10.00 ms | ja |
| G-uhd-three-webgpu-2000-2 | The frame times do not fit the refresh interval of 10.00 ms | ja |
| G-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| G-uhd-three-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-200-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-200-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-200-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-2000-1 | The frame times do not fit the refresh interval of 10.00 ms | ja |
| H-uhd-babylon-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | ja |
| H-uhd-babylon-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-babylon-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-200-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-200-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-200-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-2000-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-2 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| H-uhd-three-webgpu-800-3 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| L-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| L-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| L-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| M-uhd-babylon-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | ja |
| M-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| M-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| M-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| S1-uhd-babylon-webgpu-800-4 | The frame times do not fit the refresh interval of 10.00 ms | ja |
| S1-uhd-babylon-webgpu-800-4 | The frame times do not fit the refresh interval of 10.00 ms | ja |
| S2-uhd-babylon-webgpu-800-4 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| S2-uhd-babylon-webgpu-800-4 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| S2-uhd-babylon-webgpu-800-4 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| W-uhd-babylon-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | ja |
| W-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| W-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
| W-uhd-three-webgpu-800-1 | The frame times do not fit the refresh interval of 10.00 ms | nein |
