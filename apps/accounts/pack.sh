#!/bin/sh
# Puts the finished web app and the desktop shell in one folder that Electron runs:  sh pack.sh <out>
set -eu; out=$1; rm -rf "$out"; mkdir -p "$out"; node build.mjs
cp shell/main.mjs shell/preload.cjs shell/hub-ai.mjs shell/books-files.mjs openair/connect/mcp-server.mjs "$out/"; cp -R dist "$out/dist"
node -e 'const a=JSON.parse(require("fs").readFileSync("dist/openair.app.json"));console.log(JSON.stringify({name:"openair-"+a.slug,productName:a.name,version:a.version,description:a.about,author:"Timidlly",main:"main.mjs",type:"module",private:true},null,1))' > "$out/package.json"
