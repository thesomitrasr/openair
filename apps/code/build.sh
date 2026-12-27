#!/bin/sh
# Builds TheOpenAir Code from VS Code's own source. Needs Linux, git, Node 24, pnpm, Python 3, a C++ compiler and about 12 GB of disk.
# sh build.sh <empty work folder>
set -e
here=$(cd "$(dirname "$0")" && pwd); mkdir -p "${1:?Give a work folder}"; cd "$1"
if [ ! -d vscode ]; then git clone --depth 1 --branch 1.151.1 https://github.com/microsoft/vscode vscode; (cd vscode && test "$(git rev-parse HEAD)" = 5333c1dd678257d8b3d71cbd683e0923ad2d3d0d && pnpm install); fi
cd vscode; git checkout -q -- .; node "$here/apply.mjs" .
pnpm run gulp vscode-reh-web-linux-x64-min; node "$here/pack.mjs" ../vscode-reh-web-linux-x64 .
pnpm run gulp vscode-web-min; node "$here/pack-web.mjs" ../vscode-web .
echo "Done: vscode-reh-web-linux-x64 (with the terminal; desktop/pack.mjs puts it in a window for Windows and Linux) and vscode-web (the page edition; android/tools/site.mjs takes it to Android)"
