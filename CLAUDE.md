# La Mesa Camilla — guía para sesiones de desarrollo

Lee primero `docs/ENCARGO.md`: es el encargo completo y manda sobre cualquier otra suposición. Cómo está hecha la app: `docs/ESPECIFICACION.md`. El diseño original del creativo está en `docs/diseno-creativo.pdf`.

Reglas que no se negocian:
- Nunca subas la clave de firma ni su contraseña.
- Respeta los límites de la tele (sección 2): reposo con menos de 50 fotogramas en 10 s, sin animaciones infinitas ni filtros en vivo, y solo `transform` y `opacity`.
- Todo se maneja con flechas, OK y Atrás, y también con el ratón.
- Los juegos son **coloridos, con ambiente y con efectos divertidos** (sección 4.1 del encargo): colores vivos, una escena con su sonido de ambiente en cada juego y festejos cortos en los grandes momentos. Todo dentro de los límites de la tele: el ambiente se hornea en imágenes y sonido, y los festejos duran como mucho 1,5 s y se miden en la caja.
- Donde el PDF del creativo pida «calma, no feria», colores mates o «nada de confeti», manda la sección 4.1 del encargo.
- Habla con Javi en español sencillo.
- Los rivales de la máquina usan algoritmos clásicos (heurísticas, minimax). Nada de IA generativa ni de red.

## Comandos

```bash
npm ci                 # instalar
npm run dev            # probar en el navegador (http://localhost:5173)
npm test               # pruebas de reglas, máquina contra máquina, guardado y canal
npm run build          # comprobar tipos y compilar la web en dist/
npx cap sync android   # copiar la web a android/
cd android && ./gradlew assembleRelease   # APK sin firmar (necesita JDK 21)
scripts/sign-apk.sh LaMesaCamilla-vX.Y.Z-unsigned.apk   # firmar → LaMesaCamilla-vX.Y.Z.apk (clave fuera del repo)
adb -s 192.168.0.12:5555 install -r LaMesaCamilla-vX.Y.Z.apk    # instalar en la tele
java scripts/Iconos.java android/app/src/main/res               # rehacer icono y banner
```

En el navegador, `window.__mesa` es la app (útil para probar pantallas sin recorrer menús).

## Recetas

### Añade una variante

1. En `src/games/meta.ts`, añade la entrada a `variants` del juego: `key`, `label`, `help` (una frase), `options`, `def` y, si solo vale con ciertos asientos, `when`.
2. Lee `cfg.variants.<key>` en `src/games/<juego>/rules.ts` (o en `ai.ts`). La regla por defecto debe seguir siendo la de siempre.
3. Añade una prueba en `tests/` con un caso del encargo.
4. `npm test && npm run build`. La pantalla de reglas la muestra sola.

### Añade un juego

1. `src/games/<juego>/rules.ts` (funciones puras), `ai.ts` (3 niveles) e `index.ts` (vista que hereda de `GameScreen` y exporta un `GameDef`).
2. Regístralo en `src/games/registry.ts`, `meta.ts` (`GAMES`), `GameId` en `types.ts` y la lista `GAMES` de `src/core/save.ts`.
3. Escena en `src/ui/scenes.ts` y portada en `src/ui/cards.ts`.

### Los juegos de conducir

Van aparte (`src/games/conducir.ts`): traen su sala, no se guardan y no están en `REGISTRY` ni en `GAMES`. Mira `docs/ESPANA-SIN-FRENOS.md`, `docs/CARRERA.md` y `docs/AVION.md`. La conducción, con la ayuda en «Poca», se queda como está: a Javi le gusta así.

### Publica una versión

Detalle en `docs/PUBLICAR.md`. En resumen:

1. Sube la versión en `package.json` (una sola fuente; `versionCode` = mayor × 10000 + menor × 100 + parche).
2. Escribe las novedades en `docs/notas/X.Y.Z.txt`, en español sencillo.
3. `npm test && npm run build && npx cap sync android && (cd android && ./gradlew assembleRelease)`.
4. Copia `android/app/build/outputs/apk/release/app-release-unsigned.apk` como `LaMesaCamilla-vX.Y.Z-unsigned.apk` y fírmala: `scripts/sign-apk.sh LaMesaCamilla-vX.Y.Z-unsigned.apk` (deja `LaMesaCamilla-vX.Y.Z.apk`).
5. Instala en la tele, prueba y mide el reposo (`dumpsys gfxinfo`).
6. Publica: `scripts/publish.sh X.Y.Z LaMesaCamilla-vX.Y.Z.apk`. El canal crea el lanzamiento y reescribe `latest.json`; las teles lo ven en Ajustes al día siguiente (o al pulsar «Buscar actualizaciones»).

## Firma

- Clave propia de La Mesa Camilla (PKCS12, alias `mesacamilla`), **fuera del repositorio**: `%USERPROFILE%\AndroidSigning\mesacamilla-release.p12` y su contraseña en `mesacamilla-release.password` (o `MESA_KEYDIR`).
- `scripts/sign-apk.sh` firma con `apksig` (v2) y comprueba la huella SHA-256 del certificado.
- Si se pierde la clave, las teles no podrán actualizar encima: habría que desinstalar (y se pierden las partidas guardadas).
