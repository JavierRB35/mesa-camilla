#!/usr/bin/env bash
# Firma una APK sin firmar con la clave de La Mesa Camilla y comprueba la huella del certificado.
# Uso: scripts/sign-apk.sh LaMesaCamilla-vX.Y.Z-unsigned.apk  →  LaMesaCamilla-vX.Y.Z.apk
# La clave NUNCA se sube a GitHub: vive fuera del repositorio (por defecto en ~/AndroidSigning).
set -euo pipefail
IN="$1"; OUT="${IN/-unsigned/}"
KEYDIR="${MESA_KEYDIR:-$HOME/AndroidSigning}"
EXPECTED="53:B8:AB:C0:B1:A0:85:AB:61:D3:E7:8F:42:EF:D9:4B:62:E8:A2:F1:D5:F6:CB:1F:BB:52:B3:31:75:53:55:52"
JAR="${HOME}/.cache/mesacamilla/apksig-2.3.0.jar"
mkdir -p "$(dirname "$JAR")"
[ -f "$JAR" ] || curl -fsSL -o "$JAR" https://repo1.maven.org/maven2/com/android/tools/build/apksig/2.3.0/apksig-2.3.0.jar
DIR="$(cd "$(dirname "$0")" && pwd)"
RES="$(java --add-exports java.base/sun.security.x509=ALL-UNNAMED --add-exports java.base/sun.security.pkcs=ALL-UNNAMED -cp "$JAR" "$DIR/Sign.java" "$KEYDIR/mesacamilla-release.p12" "$KEYDIR/mesacamilla-release.password" "$IN" "$OUT" 2>&1 | grep -v "Picked up" || true)"
echo "$RES"
echo "$RES" | grep -qF "$EXPECTED" || { echo "Certificado inesperado"; rm -f "$OUT"; exit 1; }
echo "$OUT"
