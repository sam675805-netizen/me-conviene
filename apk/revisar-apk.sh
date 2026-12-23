#!/bin/bash
# Revisión del APK de prueba. Falla (exit 1) si algo no cuadra.
# Uso: ./revisar-apk.sh /ruta/al/prueba-walmart.apk
set -u
APK="${1:-/downloads/prueba-walmart.apk}"
BT="${BT:-/workspace/android/bt/android-14}"
fallas=0
ok() { echo "  ok  $1"; }
falla() { echo "  FALLA  $1"; fallas=$((fallas+1)); }

echo "REVISIÓN DEL APK: $APK"
[ -f "$APK" ] && ok "el archivo existe ($(wc -c < "$APK") bytes)" || { falla "no existe el archivo"; exit 1; }

BADGING=$("$BT/aapt" dump badging "$APK" 2>/dev/null)
echo "$BADGING" | grep -q "package: name='mx.meconviene.pruebawalmart'" && ok "paquete mx.meconviene.pruebawalmart" || falla "paquete inesperado"
echo "$BADGING" | grep -q "uses-permission: name='android.permission.INTERNET'" && ok "pide INTERNET" || falla "no pide INTERNET"

PERMS=$(echo "$BADGING" | grep -c "uses-permission:")
[ "$PERMS" -eq 1 ] && ok "solo pide un permiso (INTERNET)" || falla "pide $PERMS permisos, debería pedir solo uno"

echo "$BADGING" | grep -q "sdkVersion:'24'" && ok "minSdk 24" || falla "minSdk distinto de 24"
echo "$BADGING" | grep -q "launchable-activity: name='mx.meconviene.pruebawalmart.MainActivity'" && ok "tiene pantalla de arranque" || falla "no hay pantalla de arranque"

if "$BT/apksigner" verify --print-certs "$APK" 2>&1 | grep -q "Signer #1 certificate DN"; then
  ok "firma verificada ($("$BT/apksigner" verify --print-certs "$APK" 2>&1 | grep -m1 'certificate DN'))"
else
  falla "la firma no verifica"
fi

unzip -l "$APK" | grep -q "classes.dex" && ok "trae classes.dex" || falla "no trae classes.dex"
unzip -p "$APK" classes.dex | strings | grep -q "walmart.com.mx" && ok "el código apunta a walmart.com.mx" || falla "el código no menciona walmart.com.mx"

SHA=$(sha256sum "$APK" | awk '{print $1}')
echo "$SHA  $(basename "$APK")" > "$(dirname "$APK")/prueba-walmart.sha256"
ok "sha256 escrito junto al APK: $SHA"

echo
[ "$fallas" -eq 0 ] && echo "APK en regla." || echo "$fallas fallas"
exit $([ "$fallas" -eq 0 ] && echo 0 || echo 1)
