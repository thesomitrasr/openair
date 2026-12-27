#!/usr/bin/env bash
# Makes the Windows app of TheOpenAir Voice and its setup file, on Linux. The voice engine itself is not inside: the app gets it when asked.
# Needs: Node, Python with Pillow, nsis, and the family's installer folder:  INSTALLER=/path/to/shared/installer desktop/build.sh [work folder]
set -euo pipefail
repo="$(cd "$(dirname "$0")/.." && pwd)"; work="$(realpath -m "${1:-$HOME/openair-voice-windows}")"; mkdir -p "$work"; cd "$work"
version="$(node -p "require('$repo/openair.app.json').version")"; rm -rf app out; mkdir app
cp -r "$repo"/{server,engine,store,consent,wav}.mjs "$repo"/{engine,web,openair,desktop,openair.app.json,LICENSES.txt} app/
rm -rf app/desktop/build.sh app/engine/chatterbox/{*.wav,example*,gradio*,multilingual_app.py,*.png,*.jpg,tests}
echo "{ \"name\": \"openair-voice\", \"productName\": \"TheOpenAir Voice\", \"version\": \"$version\", \"description\": \"TheOpenAir Voice\", \"author\": \"Timidlly\", \"type\": \"module\", \"main\": \"desktop/main.mjs\" }" > app/package.json
python3 -c "from PIL import Image; import sys; Image.open(sys.argv[1]).convert('RGBA').save('icon.ico', sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])" "$repo/openair/brand/png/openair-icon-512.png"
[ -d node_modules/electron-builder ] || { echo '{"private":true}' > package.json; npm i --silent --no-fund --no-audit -D "electron-builder@26.18.0"; }
echo "{ \"appId\": \"com.timidlly.openair.voice\", \"productName\": \"TheOpenAir Voice\", \"electronVersion\": \"45.8.2\", \"asar\": false, \"npmRebuild\": false, \"directories\": { \"app\": \"app\", \"output\": \"out\" }, \"files\": [\"**/*\"], \"electronLanguages\": [\"en-US\", \"hi\"], \"win\": { \"target\": \"dir\", \"icon\": \"$work/icon.ico\" } }" > electron-builder.json
env -i HOME="$HOME" PATH="$PATH" ${HTTPS_PROXY:+HTTPS_PROXY="$HTTPS_PROXY"} ${NODE_EXTRA_CA_CERTS:+NODE_EXTRA_CA_CERTS="$NODE_EXTRA_CA_CERTS"} npx electron-builder --win dir --x64 -c electron-builder.json
[ "${ONLY:-}" = folder ] && exit
NAME="TheOpenAir Voice" SLUG=voice VERSION="$version" FOLDER=out/win-unpacked EXE="TheOpenAir Voice.exe" PNG="$repo/openair/brand/png/openair-icon-512.png" OUT="out/TheOpenAir-Voice-$version-windows-setup.exe" bash "$INSTALLER/build-windows.sh"
