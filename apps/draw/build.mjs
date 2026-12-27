// node build.mjs  ->  dist/ : the finished web app, ready for the Hub, a website or the desktop shell.
// Needs frontend/wrapper/pkg (sh engine.sh makes it) and frontend/node_modules (npm ci --ignore-scripts in frontend/).
import { execSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os';
const B = Object.fromEntries([...fs.readFileSync('frontend/src/openair/brand.ts', 'utf8').matchAll(/^\t(\w+): "([^"]*)"/gm)].map(m => [m[1], m[2]])), o = 'openair/', pub = 'frontend/public/';
fs.mkdirSync(pub + 'fonts/oa', { recursive: true }); for (const f of fs.readdirSync(o + 'ui/fonts')) fs.cpSync(o + 'ui/fonts/' + f, pub + 'fonts/oa/' + f);
fs.cpSync(o + 'connect/openair-app.js', pub + 'openair-app.js');
fs.cpSync(`${o}icons/${B.slug}.svg`, pub + 'icon.svg'); for (const s of [192, 512]) fs.cpSync(`${o}icons/png/${B.slug}-${s}.png`, `${pub}icon-${s}.png`);
if (!fs.existsSync(pub + 'licenses.txt') || process.argv.includes('--licenses')) fs.writeFileSync(pub + 'licenses.txt', licenses());
fs.writeFileSync(pub + 'manifest.json', JSON.stringify({ name: B.name, short_name: B.app, start_url: './', display: 'standalone', background_color: '#0a1512', theme_color: '#019961', icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }));
execSync('npx vite build --logLevel warn', { cwd: 'frontend', stdio: 'inherit' });
fs.rmSync('dist', { recursive: true, force: true }); fs.cpSync('frontend/dist', 'dist', { recursive: true });
const tools = JSON.parse(fs.readFileSync('frontend/src/openair/tools.json', 'utf8')).map(t => ({ name: t.name, description: t.description, inputSchema: { type: 'object', properties: t.p || {}, required: t.r || [] }, annotations: { readOnlyHint: !!t.ro, destructiveHint: false } }));
fs.writeFileSync('dist/openair.app.json', JSON.stringify({ slug: B.slug, name: B.name, about: 'Draw logos, posters and pictures on your own device.', version: B.version, icon: 'icon.svg', category: 'Photo, video and design', web: '.', port: 8777, isolated: false, offline: true,
  opens: ['.gdd', '.graphite', '.svg', '.png', '.jpg', '.jpeg', '.webp'], basedOn: { name: 'Graphite', url: 'https://github.com/GraphiteEditor/Graphite', commit: '51449e5', license: 'MIT OR Apache-2.0' }, tools }, null, 1));
console.log('dist/ is ready:', B.name, '-', tools.length, 'actions for the assistant');

/** The license text of everything that ends up in the app: the Rust parts, the page's parts, the icons and the fonts. */
function licenses() {
  const meta = JSON.parse(execSync('cargo metadata --format-version 1 --filter-platform wasm32-unknown-unknown --offline', { maxBuffer: 1 << 28 })), by = new Map(meta.packages.map(p => [p.id, p])), nodes = new Map(meta.resolve.nodes.map(n => [n.id, n])), seen = new Set();
  const walk = id => { if (seen.has(id)) return; seen.add(id); for (const d of nodes.get(id).deps) if (d.dep_kinds.some(k => k.kind === null)) walk(d.pkg); };
  walk(meta.packages.find(p => p.name === 'graphite-wasm-wrapper').id);
  const texts = new Map(), add = (name, l, dir) => { const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^(licen[sc]e|copying|notice|unlicense)/i.test(f) && fs.statSync(dir + '/' + f).isFile()) : []; const t = files.map(f => fs.readFileSync(dir + '/' + f, 'utf8').trim()).join('\n\n') || `License: ${l}`; texts.set(t, [...(texts.get(t) || []), `${name} (${l})`]); };
  let n = 0; for (const id of seen) { const p = by.get(id); if (!p.source) continue; n++; add(`${p.name} ${p.version}`, p.license || 'see text', p.manifest_path.replace(/\/Cargo.toml$/, '')); }
  for (const d of ['source-code-pro', 'source-sans-pro', '@fontsource/stix-two-math', 'svelte']) { const dir = 'frontend/node_modules/' + d, p = JSON.parse(fs.readFileSync(dir + '/package.json')); add(`${p.name} ${p.version}`, p.license || 'OFL-1.1', dir); }
  console.log(n, 'Rust packages in the license list');
  return `TheOpenAir Draw by Timidlly is based on Graphite, copyright (c) Graphite contributors, used under the Apache License 2.0. It was changed by Timidlly. It is not made or endorsed by the Graphite project.\n\n==== Graphite\n${fs.readFileSync('LICENSE-APACHE', 'utf8').trim()}\n\n==== Lucide icons (ISC)\n${fs.readFileSync('branding/LUCIDE-LICENSE.txt', 'utf8').trim()}\n\n==== Fonts\n${fs.readFileSync(pub + 'fonts/LICENSE.txt', 'utf8').trim()}\n\n` + [...texts].map(([t, names]) => `==== ${names.join(', ')}\n${t}`).join('\n\n');
}
