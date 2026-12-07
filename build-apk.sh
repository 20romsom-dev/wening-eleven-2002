#!/bin/bash
set -e
export JAVA_HOME=${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}
export PATH=$JAVA_HOME/bin:$PATH
SDK=${ANDROID_SDK_ROOT:-/opt/android-sdk}
BT=$SDK/build-tools/34.0.0
PLAT=$SDK/platforms/android-34/android.jar
KS=${KEYSTORE_PATH:-/tmp/striker98.keystore}
cd "$(dirname "$0")"
node build-www.mjs
rm -rf build && mkdir -p build/gen build/classes build/dex
echo "== aapt2 compile"
$BT/aapt2 compile --dir android/res -o build/res.zip
echo "== aapt2 link"
$BT/aapt2 link -o build/base.apk -I $PLAT --manifest android/AndroidManifest.xml -R build/res.zip --auto-add-overlay -A dist \
  --java build/gen --min-sdk-version 21 --target-sdk-version 34 --version-code 2 --version-name 2.0
echo "== javac"
javac -nowarn -source 8 -target 8 -bootclasspath $PLAT -classpath $PLAT -d build/classes $(find android/java build/gen -name '*.java') 2>&1 | grep -v 'bootstrap class path' || true
echo "== d8"
$BT/d8 --lib $PLAT --min-api 21 --output build/dex $(find build/classes -name '*.class')
echo "== package"
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
$BT/zipalign -f -p 4 build/unsigned.apk build/aligned.apk
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -alias striker -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass striker98 -keypass striker98 -dname "CN=Striker98, O=Instinct, C=EG" >/dev/null 2>&1
fi
$BT/apksigner sign --ks "$KS" --ks-pass pass:striker98 --key-pass pass:striker98 --out STRIKER98.apk build/aligned.apk
$BT/apksigner verify --print-certs STRIKER98.apk | head -4
ls -lh STRIKER98.apk
