#!/bin/bash
# One setup file for Windows, made on Linux. Needs: apt install nsis, python3 with Pillow.
#   NAME="TheOpenAir PDF" SLUG=pdf VERSION=0.1.0 FOLDER=dist/win-unpacked EXE="TheOpenAir PDF.exe" OUT=dist/TheOpenAir-PDF-0.1.0-windows-setup.exe ./build-windows.sh
# FOLDER is the finished app, such as what `electron-builder --win dir` leaves. EXTRA=file.nsh adds steps (macros EXTRA_INSTALL and EXTRA_REMOVE).
set -eu
HERE=$(cd "$(dirname "$0")" && pwd); FOLDER=$(realpath "$FOLDER"); OUT=$(realpath -m "$OUT"); test -f "$FOLDER/$EXE"; T=$(mktemp -d)
python3 -c "from PIL import Image; import sys; Image.open(sys.argv[1]).convert('RGBA').save(sys.argv[2], sizes=[(s,s) for s in (16,24,32,48,64,128,256)])" "${PNG:-$HERE/../icons/png/$SLUG-512.png}" "$T/icon.ico"
makensis -V2 -INPUTCHARSET UTF8 "-DNAME=$NAME" "-DSLUG=$SLUG" "-DVERSION=$VERSION" "-DFOLDER=$FOLDER" "-DEXE=$EXE" "-DOUT=$OUT" "-DID=com.timidlly.openair.$SLUG" "-DICON=$T/icon.ico" "-DSIZE=$(du -sk "$FOLDER" | cut -f1)" ${EXTRA:+"-DEXTRA=$(realpath "$EXTRA")"} "$HERE/windows.nsi"
ls -la "$OUT"
