// Makes dist/ (the web app). node build.mjs [--watch-free]. Nothing is fetched from the internet.
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
import { APP, BY, SLUG, VERSION, FAMILY } from './src/name.js'; import { TOOLS } from './src/tools.js';
const out = path.resolve('dist'), nm = 'node_modules/'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out + '/fonts', { recursive: true });
const r = await build({ entryPoints: ['src/app/main.js'], bundle: true, format: 'esm', minify: true, outfile: out + '/app.js', target: ['chrome111', 'safari16.4', 'firefox115'], legalComments: 'none', metafile: true, external: ['module', 'fs', 'url', 'path', 'canvas', '@napi-rs/canvas'] });
await build({ entryPoints: [nm + 'pdfjs-dist/legacy/build/pdf.worker.mjs'], minify: true, format: 'esm', outfile: out + '/pdf.worker.mjs', target: ['chrome111', 'safari16.4', 'firefox115'], legalComments: 'none' });
for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) fs.cpSync(nm + 'pdfjs-dist/' + d, out + '/' + d, { recursive: true });
const face = (name, file, w = '') => `@font-face{font-family:"${name}";src:url(fonts/${file}) format("woff2")${w};font-display:swap}\n`;
for (const [p, f] of [['dancing-script', 'dancing-script-latin-600-normal.woff2'], ['caveat', 'caveat-latin-600-normal.woff2']]) fs.copyFileSync(`${nm}@fontsource/${p}/files/${f}`, `${out}/fonts/${f}`);
fs.cpSync('openair/ui/fonts', out + '/fonts', { recursive: true });
fs.copyFileSync('openair/ui/openair.css', out + '/openair.css'); fs.copyFileSync('openair/ui/openair-ui.js', out + '/openair-ui.js'); fs.copyFileSync('openair/connect/openair-app.js', out + '/openair-app.js');
fs.copyFileSync('brand/icon.svg', out + '/icon.svg'); for (const s of [192, 512]) fs.copyFileSync(`brand/icon-${s}.png`, `${out}/icon-${s}.png`);
fs.writeFileSync(out + '/app.css', face('Dancing Script', 'dancing-script-latin-600-normal.woff2') + face('Caveat', 'caveat-latin-600-normal.woff2') + fs.readFileSync('src/app.css', 'utf8'));
fs.writeFileSync(out + '/index.html', fs.readFileSync('src/index.html', 'utf8').replaceAll('%APP%', APP).replaceAll('%BY%', BY));
fs.writeFileSync(out + '/manifest.webmanifest', JSON.stringify({ name: APP, short_name: APP, description: 'Open, change and sign PDFs on your own device.', start_url: './', display: 'standalone', background_color: '#F4F6F5', theme_color: '#019961', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }], file_handlers: [{ action: './', accept: { 'application/pdf': ['.pdf'] } }] }, null, 1));
// license texts of everything that ended up in the app
const pk = new Set(Object.keys(r.metafile.inputs).map((f) => /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(f)?.[1]).filter(Boolean)); ['@fontsource/dancing-script', '@fontsource/caveat'].forEach((p) => pk.add(p));
const find = (d) => fs.readdirSync(d).find((f) => /^licen[sc]e/i.test(f)); let lic = '';
for (const p of [...pk].sort()) { const j = JSON.parse(fs.readFileSync(nm + p + '/package.json')), f = find(nm + p); lic += `==== ${j.name} ${j.version} (${j.license}) ====\n${f ? fs.readFileSync(nm + p + '/' + f, 'utf8').trim() : 'License: ' + j.license + (j.author ? '. Author: ' + (j.author.name || j.author) : '')}\n\n`; }
for (const d of ['standard_fonts', 'wasm', 'iccs', 'cmaps']) for (const f of fs.readdirSync(nm + 'pdfjs-dist/' + d).filter((f) => /licen/i.test(f))) lic += `==== pdf.js, ${d}: ${f} ====\n${fs.readFileSync(`${nm}pdfjs-dist/${d}/${f}`, 'utf8').trim()}\n\n`;
lic += `==== Inter and Space Grotesk ====\n${fs.readFileSync('openair/ui/fonts/LICENSE.txt', 'utf8').trim()}\n`;
fs.writeFileSync(out + '/licenses.txt', lic);
const files = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(d + '/' + e.name) : files.push(path.relative(out, d + '/' + e.name)); })(out);
fs.writeFileSync(out + '/sw.js', `const V=${JSON.stringify(SLUG + '-' + VERSION + '-' + Date.now())},F=${JSON.stringify(['./', ...files.filter((f) => !/^(cmaps|iccs)\//.test(f))])};addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>skipWaiting())));addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x.startsWith('${SLUG}-')).map(x=>caches.delete(x)))).then(()=>clients.claim())));addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/__openair'))return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});`);
fs.copyFileSync('brand/icon.svg', 'icon.svg');
fs.writeFileSync('openair.app.json', JSON.stringify({ slug: SLUG, name: APP, about: 'Open, change, fill in and sign PDF files on your own device.', version: VERSION, icon: 'icon.svg', category: 'Documents', web: 'dist', port: 8771, isolated: false, offline: true, opens: ['.pdf', '.png', '.jpg', '.jpeg', '.webp'], basedOn: { name: 'pdf.js and pdf-lib', url: 'https://github.com/mozilla/pdf.js', license: 'Apache-2.0 and MIT' }, tools: TOOLS }, null, 2) + '\n');
console.log(APP, files.length, 'files,', (files.reduce((n, f) => n + fs.statSync(out + '/' + f).size, 0) / 1e6).toFixed(1), 'MB; app.js', (fs.statSync(out + '/app.js').size / 1e6).toFixed(2), 'MB; packages:', [...pk].join(', '));
