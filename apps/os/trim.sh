#!/bin/bash
# Makes the image small enough to pass on as one file. $1 is the new system's folder.
# Every package that loses something is named in /usr/share/theopenair/trimmed, and comes back whole when a program the person installs needs it.
# Needs: binutils-mingw-w64-x86-64 binutils-mingw-w64-i686 gcc
set -eu
R=${1:?}; test -d "$R/etc/theopenair"; T=$R/usr/share/theopenair/trimmed; : > "$T"; L=$R/usr/lib/x86_64-linux-gnu; L3=$R/usr/lib/i386-linux-gnu
owner() { local f=${1#"$R"}; { chroot "$R" dpkg -S "$f" 2>/dev/null || chroot "$R" dpkg -S "${f#/usr}" 2>/dev/null || true; } | sed 's/: .*//' | tr -d ' ' | tr ',' '\n'; }
note() { for f in "$@"; do owner "$f"; done >> "$T"; }
gone() { for f in "$@"; do [ -e "$f" ] || [ -L "$f" ] || continue; note "$f"; rm -rf -- "$f"; done; }
# Wine: only the data for people who debug Wine itself goes
find "$L/wine/x86_64-windows" -type f -print0 | xargs -0 -P4 -n40 x86_64-w64-mingw32-strip --strip-debug 2>/dev/null || true
find "$L3/wine/i386-windows" -type f -print0 | xargs -0 -P4 -n40 i686-w64-mingw32-strip --strip-debug 2>/dev/null || true
# cameras and Wayland for 32 bit Windows programs, with the libraries only they use
rm -f "$L3/wine/i386-unix/gphoto2.so" "$L3/wine/i386-unix/winewayland.so"
gone "$L3"/libicu{data,i18n,uc,io,tu,test}.so.* "$L3"/libxml2.so.* "$L3"/libaom.so.* "$L3"/libheif.so.* "$L3"/libheif "$L3"/libgd.so.* "$L3"/libgphoto2* "$L3"/libxkbregistry.so.*
# speech synthesis, speech recognition and video encoders that the video player links to and never calls: an empty library with the same names
W=$(mktemp -d); for f in "$L"/libflite*.so.* "$L"/libcodec2.so.* "$L"/libSvtAv1Enc.so.* "$L"/libx265.so.* "$L"/librav1e.so.* "$L"/libpocketsphinx.so.* "$L"/libsphinxbase.so.*; do
  [ -f "$f" ] && [ ! -L "$f" ] || continue; s=$(objdump -p "$f" | awk '/SONAME/{print $2}'); { echo '.text'; nm -D --defined-only "$f" | awk '$2 ~ /[TWi]/{sub(/@.*/,"",$3); print ".globl " $3 "\n.type " $3 ",@function\n" $3 ": xorl %eax,%eax\n ret"}' ; echo '.bss'; nm -D --defined-only "$f" | awk '$2 ~ /[BDRV]/{sub(/@.*/,"",$3); print ".globl " $3 "\n.type " $3 ",@object\n.size " $3 ",64\n" $3 ": .skip 64"}'; echo '.section .note.GNU-stack,"",@progbits'; } > "$W/s.S"
  gcc -shared -nostdlib -Wl,-soname,"$s" -o "$W/s.so" "$W/s.S"; note "$f"; cp "$W/s.so" "$f"; done; rm -r "$W"
gone "$R"/usr/lib/x86_64-linux-gnu/lapack "$R"/usr/lib/x86_64-linux-gnu/blas "$L"/libgfortran.so.*
# printing languages, the C compiler, console fonts, language sources, old scripts
gone "$R"/usr/libexec/gcc/x86_64-linux-gnu/*/cc1 "$L"/libgs.so.* "$R"/usr/share/ghostscript "$R"/usr/share/poppler "$R"/usr/share/fonts/type1 "$R"/usr/share/fonts/opentype/urw-base35 "$R"/usr/share/fonts/X11/Type1 "$R"/usr/share/consolefonts "$R"/usr/share/i18n/locales "$R"/usr/lib/udev/hwdb.d "$R"/usr/share/yudit/data "$R"/usr/share/yudit/fonts/yudit.hex
note "$R"/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf
for s in Adlam AnatolianHieroglyphs Avestan Bamum BassaVah Bhaiksuki Brahmi Buginese Buhid Carian CaucasianAlbanian Chakma Coptic Cuneiform Cypriot CyproMinoan Deseret Duployan EgyptianHieroglyphs Elbasan Elymaic Glagolitic Gothic Grantha GunjalaGondi Hanunoo Hatran ImperialAramaic IndicSiyaqNumbers InscriptionalPahlavi InscriptionalParthian Kaithi Kharoshthi Khojki Khudawadi LinearA LinearB Lycian Lydian Mahajani Manichaean Marchen MasaramGondi MayanNumerals MedefaidrinEN Medefaidrin MendeKikakui Meroitic Modi Multani Nabataean Nushu Ogham OldHungarian OldItalic OldNorthArabian OldPermic OldPersian OldSogdian OldSouthArabian OldTurkic Osage Osmanya PahawhHmong Palmyrene PauCinHau PhagsPa Phoenician PsalterPahlavi Rejang Runic Samaritan Sharada Shavian Siddham SignWriting Sogdian SoraSompeng Soyombo Tagalog Tagbanwa Takri Tangut Tirhuta Ugaritic Vithkuqi Wancho WarangCiti Yezidi ZanabazarSquare Dogra Tangsa Toto OttomanSiyaq OldUyghur Chorasmian Nandinagari; do rm -f "$R"/usr/share/fonts/truetype/noto/Noto{Sans,Serif}$s-*.ttf; done
# network cards that only servers have
gone "$R"/usr/lib/modules/*/kernel/drivers/net/ethernet/{mellanox,netronome,broadcom,qlogic,chelsio,cavium,cisco,emulex,brocade,sfc,sun,pensando,marvell,microchip,neterion,stmicro,ti,wangxun,fungible,huawei} "$R"/usr/lib/modules/*/kernel/drivers/infiniband; for k in "$R"/usr/lib/modules/*; do chroot "$R" depmod "$(basename "$k")"; done
# papers: the licences stay, the lists of changes go
find "$R/usr/share/doc" \( -type f -o -type l \) ! -name copyright ! -iname '*licen*' ! -iname 'notice*' -delete; find "$R/usr/share/doc" -type d -empty -delete; rm -rf "$R"/usr/share/lintian "$R"/usr/share/info/* "$R"/var/cache/debconf/*-old "$R"/var/lib/dpkg/*-old "$R"/var/cache/fontconfig/*
sort -u -o "$T" "$T"; echo "trimmed $(wc -l < "$T") packages"
# nothing may be left without a library it had
bad=$(for f in $(find "$R"/usr/bin "$R"/usr/lib/x86_64-linux-gnu "$R"/usr/lib/i386-linux-gnu/wine -type f \( -perm -100 -o -name '*.so*' \) -size +4k 2>/dev/null | sed "s,^$R,,"); do chroot "$R" ldd "$f" 2>/dev/null | awk -v f="$f" '/not found/ && !/ntdll.so|win32u.so|libxfce4panel|libgs.so|libsystemd-shared|libGLU|libglut/{print f ": " $1}'; done | sort -u); [ -z "$bad" ] || { echo "$bad" | head -40; echo "($(echo "$bad" | wc -l) missing)"; }
