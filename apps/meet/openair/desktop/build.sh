#!/usr/bin/env bash
# Makes the Windows app of TheOpenAir Meet and its setup file, on Linux. Everything it needs is inside: no Docker.
# Needs: Node, uv, rsync, Python with Pillow, nsis (makensis), and the family's installer folder in INSTALLER.
#   INSTALLER=/path/to/shared/installer openair/desktop/build.sh [work folder]
set -euo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"; work="$(realpath -m "${1:-$HOME/openair-meet-windows}")"; mkdir -p "$work"/{dl,wheels,runtime}; cd "$work"
version="$(node -p "require('$repo/openair.app.json').version")"
PY=3.14.6 LIVEKIT=1.14.1 PG=16.16.0-beta.19 ELECTRON=45.8.2

# 1. Windows programs, each from its own project
[ -d runtime/py ] || { uv python install --no-bin -i pyw "cpython-$PY-windows-x86_64-none"; mv "pyw/cpython-$PY-windows-x86_64-none" runtime/py; rm -rf runtime/py/Lib/{test,idlelib,ensurepip,tkinter,turtledemo} runtime/py/{tcl,include,libs}; }
[ -d runtime/livekit ] || { curl -fsSLo dl/livekit.zip "https://github.com/livekit/livekit/releases/download/v$LIVEKIT/livekit_${LIVEKIT}_windows_amd64.zip"; mkdir -p runtime/livekit; python3 -m zipfile -e dl/livekit.zip runtime/livekit; }
[ -d runtime/pg ] || { (cd dl && npm pack --silent "@embedded-postgres/windows-x64@$PG" >/dev/null); mkdir -p runtime/pg; tar xzf dl/embedded-postgres-windows-x64-*.tgz -C runtime/pg --strip-components=2 package/native; rm -f runtime/pg/bin/{wx*,testplug.dll,libcurl.dll}; }

# 2. The Python packages of the server and of the captions helper, at the versions in their lock files
[ -d v ] || uv venv -q -p 3.14 v --seed
site() { # <project> <folder> <more packages>
  [ -d "runtime/$2" ] && return; local list="$2.txt" out missing
  (cd "$repo/src/$1" && uv export --locked --no-dev --no-emit-project --no-hashes 2>/dev/null) | grep -E '^[a-z]' > "$list"; printf '%s\n' "${@:3}" >> "$list"
  while ! out="$(uv pip install -q --python-platform x86_64-pc-windows-msvc --python-version 3.14 --only-binary :all: --find-links wheels --target "runtime/$2" -r "$list" 2>&1)"; do
    missing="$(grep -oE '[A-Za-z0-9_.-]+==[0-9a-z.]+ has no usable' <<<"$out" | head -1 | cut -d' ' -f1)"; [ -n "$missing" ] || { echo "$out"; exit 1; }
    v/bin/pip wheel -q --no-deps -w wheels "$missing" # some have only their source, which is plain Python
  done
}
site backend py-site waitress==3.0.2
site agents agents-site
# PyAV brings x264 and x265, which are GPL. Captions never decode files, so an empty stand-in is enough.
rm -rf runtime/agents-site/{av,av.libs,av-*.dist-info}; cp "$repo/openair/desktop/no_av.py" runtime/agents-site/av.py
rm -rf runtime/py-site/{magic,faker}; cp "$repo/openair/desktop/no_magic.py" runtime/py-site/magic.py; cp "$repo/openair/desktop/sitecustomize.py" runtime/py-site/
rm -rf runtime/*-site/bin; find runtime/*-site/botocore/data -mindepth 1 -maxdepth 1 -type d ! -name s3 -exec rm -rf {} +
rm -rf runtime/py-site/phonenumbers/{geodata,carrierdata,tzdata}; find runtime/*-site -type d -name tests -prune -exec rm -rf {} +; find runtime/py-site/django -path '*/locale/*' -mindepth 1 -type d -regextype posix-extended ! -regex '.*/locale/(en|hi)(/.*)?' -path '*/LC_MESSAGES' -exec rm -rf {} +

# PostgreSQL and the captions helper need Microsoft's C++ runtime, which a new Windows may not have. Python and NumPy bring it.
cp runtime/py/vcruntime140*.dll runtime/pg/bin/; for d in runtime/pg/bin runtime/py; do cp runtime/agents-site/numpy.libs/msvcp140-*.dll "$d/msvcp140.dll"; done

# 3. Our own code
app="$work/app"; rm -rf "$app"; mkdir -p "$app/src/frontend"
[ -e "$repo/src/frontend/dist/index.html" ] || (cd "$repo/src/frontend" && npm ci && npm run build)
cp -r "$repo/src/frontend/dist" "$app/src/frontend/"; cp -r "$repo"/{openair.app.json,LICENSE.md,openair/desktop/LICENSES-windows.txt} "$app/"
rsync -a --exclude tests --exclude .venv --exclude __pycache__ --exclude data --exclude node_modules "$repo/src/backend" "$repo/src/agents" "$app/src/"
rsync -a --exclude .env --exclude data --exclude 'test-*' --exclude desktop "$repo/openair" "$app/"; mkdir -p "$app/openair/desktop"; cp "$repo"/openair/desktop/{*.mjs,*.cjs,*.html,settings.js,serve.py,certificate.py} "$app/openair/desktop/"
# The server is written for Python 3.15. The one thing 3.14 lacks is "lazy", which only saves time at the start.
grep -rlE '^lazy (from|import) ' "$app/src/backend" --include='*.py' | xargs -r sed -i -E 's/^lazy (from|import) /\1 /'
v/bin/python -m compileall -q --invalidation-mode unchecked-hash "$app/src/backend" "$app/src/agents" "$app/openair/desktop" runtime/py-site runtime/agents-site > compile.log || { grep Error compile.log | head; }
[ "${ONLY:-}" = parts ] && exit

# 4. The window around it
python3 -c "from PIL import Image; import sys; Image.open(sys.argv[1]).convert('RGBA').save('icon.ico', sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])" "$repo/openair/brand/png/openair-icon-512.png"
cat > "$app/package.json" <<EOF
{ "name": "openair-meet", "productName": "TheOpenAir Meet", "version": "$version", "description": "TheOpenAir Meet", "author": "Timidlly", "type": "module", "main": "openair/desktop/main.mjs" }
EOF
[ -d node_modules/electron-builder ] || { echo '{"private":true}' > package.json; npm i --silent --no-fund --no-audit -D "electron-builder@26.18.0"; }
cat > electron-builder.json <<EOF
{ "appId": "com.timidlly.openair.meet", "productName": "TheOpenAir Meet", "electronVersion": "$ELECTRON", "asar": false, "npmRebuild": false,
  "directories": { "app": "app", "output": "out" }, "files": ["**/*"], "extraResources": [{ "from": "runtime", "to": "runtime" }],
  "electronLanguages": ["en-US", "hi"], "win": { "target": "dir", "icon": "$work/icon.ico", "signAndEditExecutable": true } }
EOF
env -i HOME="$HOME" PATH="$PATH" ${HTTPS_PROXY:+HTTPS_PROXY="$HTTPS_PROXY"} ${NODE_EXTRA_CA_CERTS:+NODE_EXTRA_CA_CERTS="$NODE_EXTRA_CA_CERTS"} npx electron-builder --win dir --x64 -c electron-builder.json
[ "${ONLY:-}" = folder ] && exit
NAME="TheOpenAir Meet" SLUG=meet VERSION="$version" FOLDER=out/win-unpacked EXE="TheOpenAir Meet.exe" PNG="$repo/openair/brand/png/openair-icon-512.png" OUT="out/TheOpenAir-Meet-$version-windows-setup.exe" bash "$INSTALLER/build-windows.sh"
