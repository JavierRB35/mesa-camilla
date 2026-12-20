#!/usr/bin/env bash
# Publica una APK firmada en el canal público de actualizaciones (como en Enigma).
# Uso: scripts/publish.sh 1.0.0 LaMesaCamilla-v1.0.0.apk
# Sube la APK y entrada/publicar.json a JavierRB35/mesa-camilla-updates; su flujo «Publicar versión»
# crea el lanzamiento vX.Y.Z y reescribe latest.json, que es lo que lee la app una vez al día.
set -euo pipefail
VER="$1"; APK="$(realpath "$2")"; CH="JavierRB35/mesa-camilla-updates"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
NOTES="$(tr -d '\r' < "$DIR/docs/notas/$VER.txt" | tr '\n' ' ' | sed 's/  */ /g;s/ $//')"
IFS=. read -r A B C <<< "$VER"; CODE=$((A * 10000 + B * 100 + C))
SHA=$(sha256sum "$APK" | cut -d' ' -f1); FILE="LaMesaCamilla-v$VER.apk"
# Sin latest.json (canal aún vacío) curl falla: se trata como versión 0, sin duplicar la salida.
PREV=$({ curl -fsSL "https://raw.githubusercontent.com/$CH/main/latest.json" 2>/dev/null || true; } | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).versionCode||0)}catch{console.log(0)}})')
[ "$CODE" -gt "$PREV" ] || { echo "La versión $VER ($CODE) no supera la publicada ($PREV)"; exit 1; }
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
git clone -q --depth 1 "https://github.com/$CH.git" "$WORK/canal"
mkdir -p "$WORK/canal/entrada"; cp "$APK" "$WORK/canal/entrada/$FILE"
node -e 'const [v,c,s,n]=process.argv.slice(1);console.log(JSON.stringify({versionName:v,versionCode:Number(c),apkSha256:s,notes:n},null,2))' \
  "$VER" "$CODE" "$SHA" "$NOTES" > "$WORK/canal/entrada/publicar.json"
git -C "$WORK/canal" add entrada
git -C "$WORK/canal" commit -qm "Publicar La Mesa Camilla $VER"
git -C "$WORK/canal" push -q origin HEAD:main
echo "Enviada. En un minuto: https://github.com/$CH/releases/tag/v$VER"
