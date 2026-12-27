#!/usr/bin/env bash
# Builds TheOpenAir Code for Android with Google's SDK tools and Java only: no Gradle, no other downloads.
#   ANDROID_HOME=<sdk> tools/build.sh <finished site folder or .zip> testing|production [version code]
# The site comes from tools/site.mjs. Both come out unsigned, unless these are set: OPENAIR_KEYSTORE, OPENAIR_KEY_ALIAS and OPENAIR_KEY_PASSWORD.
set -euo pipefail
site=$(realpath "${1:?the finished site}"); stage=${2:?testing or production}; code=${3:-1}; name=0.1.0; cd "$(dirname "$0")/.."
bt=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9]* | tail -1); lib=$(ls -d "$ANDROID_HOME"/platforms/android-3[4-9]*/android.jar | tail -1); id=com.timidlly.openair.code; label="TheOpenAir Code"
case $stage in testing) id=$id.test; label="$label test";; production) ;; *) echo "testing or production"; exit 2;; esac
mkdir -p build; out=$(mktemp -d "build/$stage-XXXXXX"); mkdir -p "$out"/{res,gen,classes,dex,assets/site}
if [ -d "$site" ]; then cp -r "$site/." "$out/assets/site/"; else unzip -q "$site" -d "$out/assets/site"; fi; test -f "$out/assets/site/index.html"
"$bt/aapt2" compile --dir app/src/main/res -o "$out/res/main.zip"
sed "s|@string/name|$label|" app/src/main/AndroidManifest.xml > "$out/AndroidManifest.xml"
"$bt/aapt2" link -o "$out/base.apk" -I "$lib" --manifest "$out/AndroidManifest.xml" --java "$out/gen" -A "$out/assets" --auto-add-overlay --rename-manifest-package "$id" --min-sdk-version 26 --target-sdk-version 34 --version-code "$code" --version-name "$name" "$out/res/main.zip"
find app/src/main/java "$out/gen" -name '*.java' > "$out/sources"; javac --release 11 -encoding UTF-8 -cp "$lib" -d "$out/classes" "@$out/sources"; (cd "$out/classes" && jar cf ../classes.jar .)
"$bt/d8" --release --min-api 26 --lib "$lib" --output "$out/dex" "$out/classes.jar"; (cd "$out/dex" && zip -q -0 ../base.apk classes*.dex)
apk=build/TheOpenAir-Code-$name-android-$stage-unsigned.apk; "$bt/zipalign" -f 4 "$out/base.apk" "$apk"
if [ -n "${OPENAIR_KEYSTORE:-}" ]; then signed=${apk/-unsigned/}; "$bt/apksigner" sign --ks "$OPENAIR_KEYSTORE" --ks-key-alias "$OPENAIR_KEY_ALIAS" --ks-pass env:OPENAIR_KEY_PASSWORD --out "$signed" "$apk"; apk=$signed; fi
ls -la "$apk"
