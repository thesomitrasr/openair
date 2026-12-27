#!/bin/sh
# The Windows setup file, from release/win-unpacked, with the family's recipe (openair/installer). Needs nsis, and python3 with Pillow.
set -eu; cd "$(dirname "$0")/.."; V=$(node -p "require('./package.json').version")
NAME="TheOpenAir PDF" SLUG=pdf VERSION=$V FOLDER=release/win-unpacked EXE="TheOpenAir PDF.exe" PNG=brand/icon-512.png EXTRA=desktop/installer.nsh OUT="release/TheOpenAir-PDF-$V-windows-setup.exe" bash openair/installer/build-windows.sh
