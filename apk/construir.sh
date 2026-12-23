#!/bin/bash
# Construye el APK de prueba desde cero. No usa gradle ni Android Studio.
# Necesita: java (JRE basta), curl, unzip, zip. El compilador es ecj (un solo jar).
#
#   ./construir.sh
#
# Deja el APK firmado en ./prueba-walmart.apk y su sha256 al lado.
set -eu

BASE=/workspace/android
BT="$BASE/bt/android-14"
AJ="$BASE/android-34/android.jar"
LLAVE=/workspace/.llaves/prueba-walmart.keystore   # fuera del repositorio, como manda la regla

mkdir -p "$BASE"

# 1. Herramientas (una sola vez)
if [ ! -x "$BT/aapt2" ]; then
  echo "Bajando build-tools y platform…"
  curl -sL -o "$BASE/build-tools-34.zip" https://dl.google.com/android/repository/build-tools_r34-linux.zip
  curl -sL -o "$BASE/platform-34.zip" https://dl.google.com/android/repository/platform-34-ext7_r02.zip
  (cd "$BASE" && unzip -q -o build-tools-34.zip && unzip -q -o platform-34.zip)
  mv "$BASE/android-14" "$BASE/bt" 2>/dev/null || true
fi
[ -f "$BASE/ecj.jar" ] || curl -sL -o "$BASE/ecj.jar" https://repo1.maven.org/maven2/org/eclipse/jdt/ecj/3.33.0/ecj-3.33.0.jar

# 2. Compilar
rm -rf out && mkdir -p out/classes out/dex
java -jar "$BASE/ecj.jar" -source 8 -target 8 -bootclasspath "$AJ" -classpath "$AJ" \
  -d out/classes $(find src -name '*.java')

# 3. Dex
"$BT/d8" --lib "$AJ" --min-api 24 --output out/dex $(find out/classes -name '*.class')

# 4. Empaquetar
"$BT/aapt2" link -o out/base.apk --manifest AndroidManifest.xml -I "$AJ"
cp out/dex/classes.dex out/classes.dex
cp out/base.apk out/sin-firmar.apk
(cd out && zip -q sin-firmar.apk classes.dex)
"$BT/zipalign" -p -f 4 out/sin-firmar.apk out/alineado.apk

# 5. Firmar (una sola llave por app, guardada fuera del repositorio)
if [ ! -f "$LLAVE" ]; then
  mkdir -p "$(dirname "$LLAVE")"
  keytool -genkeypair -keystore "$LLAVE" -alias pruebawalmart -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass pruebawalmart -keypass pruebawalmart \
    -dname "CN=Prueba Walmart, O=Me conviene, C=MX" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$LLAVE" --ks-pass pass:pruebawalmart --key-pass pass:pruebawalmart \
  --out prueba-walmart.apk out/alineado.apk

# 6. Revisar
./revisar-apk.sh "$PWD/prueba-walmart.apk"
