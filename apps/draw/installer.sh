#!/bin/sh
# Makes the Windows installer on Linux:  sh installer.sh <out folder> [folder with the downloads]
# Needs: nsis (makensis) and what windows.sh needs. Unsigned, so Windows shows "unknown publisher" the first time.
set -eu
out=$(mkdir -p "$1" && cd "$1" && pwd); NOZIP=1 sh windows.sh "$out" ${2:-}
get() { node -p "require('./dist/openair.app.json').$1"; }
name=$(get name); slug=$(get slug); ver=$(get version); t=$(mktemp -d)
node -e 'const a=require("./dist/openair.app.json"),fs=require("fs"),[,t,dir]=process.argv;fs.writeFileSync(t+"/types.nsh",a.opens.map(e=>`WriteRegStr HKCU "Software\\Classes\\Applications\\${a.name}.exe\\SupportedTypes" "${e}" ""\n`).join(""));fs.writeFileSync(t+"/remove.nsh",fs.readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()).map(f=>`Delete "$INSTDIR\\${f.name}"\n`).join(""))' "$t" "$out/$name"
node -e '// a Windows icon from our PNGs: Windows reads PNG pictures inside .ico files
const fs=require("fs"),[,o]=process.argv,p=[16,32,48,64,128,256].map(s=>[s,fs.readFileSync(`brand/openair-icon-${s}.png`)]);let at=6+16*p.length;const h=Buffer.alloc(at);h.writeUInt16LE(1,2);h.writeUInt16LE(p.length,4);p.forEach(([s,b],i)=>{const q=6+16*i;h[q]=h[q+1]=s%256;h.writeUInt16LE(1,q+4);h.writeUInt16LE(32,q+6);h.writeUInt32LE(b.length,q+8);h.writeUInt32LE(at,q+12);at+=b.length});fs.writeFileSync(o,Buffer.concat([h,...p.map(x=>x[1])]))' "$t/app.ico"
file="$out/$(echo "$name" | tr ' ' '-')-Setup-$ver.exe"
makensis -V2 -DNAME="$name" -DSLUG="$slug" -DVERSION="$ver" -DABOUT="$(get about)" -DICON="$t/app.ico" -DFOLDER="$out/$name" -DTYPES="$t/types.nsh" -DREMOVE="$t/remove.nsh" -DOUT="$file.part" windows.nsi
mv "$file.part" "$file"   # so a build that was cut off never looks finished
rm -r "$t"; ls -l "$file"
