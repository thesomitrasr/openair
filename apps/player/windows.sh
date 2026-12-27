#!/bin/sh
# Makes the Windows folder and zip from any computer:  sh windows.sh <out folder> [folder with the downloads]
# Unsigned, so Windows shows "unknown publisher" the first time.
set -eu
V=45.8.2; out=$1; dl=${2:-$out/dl}; slug=$(node -p 'require("./web/brand.js").slug'); name=$(node -p 'require("./web/brand.js").name'); ver=$(node -p 'require("./web/brand.js").version')
mkdir -p "$dl" "$out"; dir="$out/$name"; rm -rf "$dir"; mkdir "$dir"
[ -f "$dl/electron-win.zip" ] || curl -fsSL -o "$dl/electron-win.zip" "https://github.com/electron/electron/releases/download/v$V/electron-v$V-win32-x64.zip"
[ -f "$dl/ffmpeg-win.zip" ] || curl -fsSL -o "$dl/ffmpeg-win.zip" https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-lgpl-shared.zip
unzip -q "$dl/electron-win.zip" -d "$dir"; rm -f "$dir/resources/default_app.asar"
find "$dir/locales" -name '*.pak' ! -name 'en-US.pak' ! -name 'hi.pak' -delete
sh pack.sh "$dir/resources/app"
unzip -qj "$dl/ffmpeg-win.zip" '*/bin/*' '*/LICENSE.txt' -d "$dir/resources/ffmpeg"; rm -f "$dir/resources/ffmpeg/ffplay.exe"
mv "$dir/electron.exe" "$dir/$name.exe"; node winicon.mjs "$dir/$name.exe" "$name" "$ver"
[ -n "${NOZIP:-}" ] || (cd "$out" && rm -f "openair-$slug-windows.zip" && zip -qr9 "openair-$slug-windows.zip" "$name")
[ -n "${NOZIP:-}" ] || ls -l "$out/openair-$slug-windows.zip"
