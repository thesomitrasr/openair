#!/bin/bash
# Builds TheOpenAir OS as a live image that starts from a USB stick or in a virtual machine.
#   sudo ./build.sh            BASE=noble (test builds) or BASE=trixie (for giving to others, see UPSTREAM.md)
# Needs: mmdebstrap squashfs-tools xorriso grub-common grub-pc-bin grub-efi-amd64-bin mtools gcc binutils-mingw-w64-x86-64 binutils-mingw-w64-i686
set -eu
cd "$(dirname "$0")"; HERE=$PWD; BASE=${BASE:-noble}; VERSION=${VERSION:-0.3}; OUT=${OUT:-$HERE/build}
HUB=${HUB:?folder of the Hub}; BROWSER=${BROWSER:?folder with the unpacked browser}; ELECTRON=${ELECTRON:?folder with electron}; APPS=${APPS:-}
ROOT=$OUT/root-$(date +%s); mkdir -p "$OUT/stage" "$OUT/iso/live" "$OUT/iso/boot/grub"
case $BASE in
  trixie) KERNEL=linux-image-amd64; M=http://deb.debian.org/debian; LINES=("deb $M trixie main non-free-firmware" "deb $M trixie-updates main" "deb http://deb.debian.org/debian-security trixie-security main");;
  *) KERNEL=linux-image-virtual; M=http://archive.ubuntu.com/ubuntu; LINES=("deb $M $BASE main universe" "deb $M $BASE-updates main universe" "deb $M $BASE-security main universe");;
esac
P=$(tr '\n ' ',,' < packages.txt | sed 's/,,*/,/g;s/,$//')
mmdebstrap --mode=root --variant=important --format=directory --architectures=amd64,i386 --aptopt='APT::Install-Recommends "false"' --include="$P,$KERNEL" \
  --customize-hook="HERE='$HERE' HUB='$HUB' BROWSER='$BROWSER' ELECTRON='$ELECTRON' APPS='$APPS' VERSION='$VERSION' BASE='$BASE' '$HERE/customize.sh' \"\$1\"" \
  "$BASE" "$ROOT" "${LINES[@]}"
cp "$(ls "$ROOT"/boot/vmlinuz-* | tail -1)" "$OUT/iso/live/vmlinuz"; cp "$(ls "$ROOT"/boot/initrd.img-* | tail -1)" "$OUT/iso/live/initrd"
mksquashfs "$ROOT" "$OUT/live.new" -noappend -quiet -no-progress ${PACK:--comp xz -Xbcj x86 -b 1M} -e boot/vmlinuz-* boot/initrd.img-* -wildcards; mv "$OUT/live.new" "$OUT/iso/live/filesystem.squashfs"
cp files/grub.cfg "$OUT/iso/boot/grub/grub.cfg"
grub-mkrescue -o "$OUT/TheOpenAir-OS-$VERSION-test.iso" "$OUT/iso" -- -volid THEOPENAIR 2>&1 | tail -2
ls -la "$OUT"/*.iso; echo "$ROOT" > "$OUT/last-root"
