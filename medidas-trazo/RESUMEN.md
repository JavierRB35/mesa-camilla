# Banco del trazo de «A ciegas» en la tele (Xiaomi), 28-12-2026

APK 9f067f3, `scripts/medir-trazo.sh 192.168.0.30:5555` con 10 s por caso. La cuenta del banco está fija en 30.

| Caso | Forma | Fotogramas en 10 s | Lentos | p50 / p90 / p99 (ms) | GPU p50 / p90 / p99 (ms) |
|---|---|---|---|---|---|
| 0 | Quieto | 0 | 0 % | — | — |
| 1 | Lienzo 2D, 40 ms (como ahora) | 245 | 60,0 % | 20 / 23 / 28 | 12 / 13 / 14 |
| 2 | Lienzo 2D, cada refresco | 581 | 0,86 % | 21 / 21 / 25 | 10 / 12 / 14 |
| 3 | WebGL, 40 ms | 241 | 42,3 % | 18 / 21 / 24 | 10 / 13 / 13 |
| 4 | WebGL, cada refresco | 578 | 1,04 % | 17 / 21 / 23 | 6 / 11 / 13 |
| 5 | Solo mover un punto, 40 ms | 256 | 18,4 % | 16 / 20 / 22 | 9 / 12 / 13 |
| 6 | Solo mover un punto, cada refresco | 615 | 0 % | 22 / 22 / 25 | 12 / 13 / 17 |
| 7 | Lienzo 2D, 40 ms, sin nada más | 244 | 0 % | 11 / 13 / 16 | 5 / 6 / 10 |
| 8 | WebGL, cada refresco, sin nada más | 583 | 0,34 % | 12 / 15 / 18 | 4 / 5 / 7 |

Los casos de 40 ms dibujan unas 25 veces por segundo. Su porcentaje de «lentos» sale alto con el resto de la pantalla
delante (1, 3 y 5), y en 0 % sin nada más (7). Capturas: un `.jpg` por caso; salida entera de gfxinfo: un `.txt` por caso.
