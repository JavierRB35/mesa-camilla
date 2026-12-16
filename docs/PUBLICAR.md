# Publicar una versión

Las teles se actualizan solas desde el canal público
[JavierRB35/mesa-camilla-updates](https://github.com/JavierRB35/mesa-camilla-updates), igual que Enigma:
la app lee `latest.json` una vez al día y, si hay versión nueva, enciende un punto en **Ajustes**.
Desde allí se instala con un OK. Nunca interrumpe una partida.

## Pasos

1. **Versión:** sube `version` en `package.json` (por ejemplo `1.0.1`). El `versionCode` sale solo: 1.0.1 → 10001.
2. **Novedades:** escribe `docs/notas/1.0.1.txt` (dos o tres frases en español sencillo).
3. **Comprobar:** `npm test && npm run build`.
4. **APK sin firmar** (dos caminos):
   - En el PC: `npx cap sync android` y `cd android && ./gradlew assembleRelease` con JDK 21
     (`JAVA_HOME` = `%USERPROFILE%\.jdks\jbr-21.0.11`).
     Sale en `android/app/build/outputs/apk/release/app-release-unsigned.apk`.
   - O en GitHub: al subir a `main` una versión mayor que la publicada, el CI deja la APK sin firmar
     en el prelanzamiento `build-v1.0.1` del repositorio.
5. **Firmar** (solo en el PC de Javi; la clave nunca sale de allí):
   copia la APK como `LaMesaCamilla-v1.0.1-unsigned.apk` y ejecuta
   `scripts/sign-apk.sh LaMesaCamilla-v1.0.1-unsigned.apk`. Comprueba la huella del certificado:
   `53:B8:AB:C0:B1:A0:85:AB:61:D3:E7:8F:42:EF:D9:4B:62:E8:A2:F1:D5:F6:CB:1F:BB:52:B3:31:75:53:55:52`.
6. **Probar en la tele:** `adb -s 192.168.0.12:5555 install -r LaMesaCamilla-v1.0.1.apk`.
7. **Publicar:** `scripts/publish.sh 1.0.1 LaMesaCamilla-v1.0.1.apk`.
   Sube la APK y `entrada/publicar.json` al canal; su flujo «Publicar versión» comprueba el SHA-256,
   crea el lanzamiento `v1.0.1` y reescribe `latest.json`.

## Si algo falla

- *«La versión no supera la publicada»*: sube el número en `package.json`.
- *«Certificado inesperado»*: no es la clave de La Mesa Camilla. No publiques: las teles no podrían instalarla encima.
- La tele no ve la versión: en Ajustes, «Buscar actualizaciones» fuerza la consulta.
