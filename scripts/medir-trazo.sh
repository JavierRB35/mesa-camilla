#!/usr/bin/env bash
# Mide en la tele cada forma de pintar del banco de «A ciegas» (rama claude/prueba-trazo, no se publica).
#   scripts/medir-trazo.sh 192.168.0.12:5555 [segundos]
# Deja las salidas enteras de gfxinfo en medidas-trazo/ y enseña un resumen.
set -euo pipefail
TELE=${1:?Falta la dirección de la tele}
SEG=${2:-10}
APP=app.mesacamilla.tv.trazo
a() { MSYS_NO_PATHCONV=1 adb -s "$TELE" "$@" < /dev/null; }
mkdir -p medidas-trazo
a shell am force-stop $APP
a shell am start -n $APP/app.mesacamilla.tv.MainActivity > /dev/null
sleep 12
for i in 0 1 2 3 4 5 6 7 8; do
  [ "$i" = 0 ] || a shell input keyevent 23
  sleep 3
  a shell dumpsys gfxinfo $APP reset > /dev/null
  sleep "$SEG"
  a shell dumpsys gfxinfo $APP > "medidas-trazo/$i.txt"
  a exec-out screencap -p > "medidas-trazo/$i.png"
  echo "== caso $i"
  grep -E "Total frames|Janky frames:|(50|90|99)th percentile:|Number " "medidas-trazo/$i.txt" | tr -d '\r' | sed 's/^ */   /'
done
a shell am force-stop $APP
