#!/bin/sh
# sh test/pair.sh <out.png> <page> <files...> : our page beside LibreOffice's page
out=$1; pg=$2; shift 2; d=$(mktemp -d); node test/shot.mjs $d/a "$@"; soffice --headless --convert-to pdf --outdir $d/b "$@" >/dev/null 2>&1
l=""; for f in "$@"; do n=$(basename "$f"); n=${n%.*}; echo "$n ours $(pdfinfo "$d/a/$n.pdf" 2>/dev/null | awk '/^Pages/{print $2}') libre $(pdfinfo "$d/b/$n.pdf" 2>/dev/null| awk '/^Pages/{print $2}')"; for s in a b; do pdftoppm -r 60 -f $pg -l $pg -singlefile -png "$d/$s/$n.pdf" "$d/$s-$n" 2>/dev/null && l="$l $d/$s-$n.png"; done; done; montage $l -tile x2 -geometry +6+6 -background '#888' $out 2>/dev/null || montage $l -geometry +6+6 $out
