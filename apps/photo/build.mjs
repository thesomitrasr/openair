// node build.mjs  ->  dist/ : the finished web app, ready for the Hub, a website or the desktop shell. Nothing to install.
import fs from 'node:fs'; import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), B = need('./web/brand.js'), tools = need('./web/actions.js'), o = 'openair/', icons = fs.readFileSync('web/icons.html', 'utf8');
fs.rmSync('dist', { recursive: true, force: true }); fs.cpSync('web', 'dist', { recursive: true }); fs.rmSync('dist/package.json'); fs.rmSync('dist/icons.html');
fs.cpSync(o + 'ui/openair.css', 'dist/openair.css'); fs.cpSync(o + 'ui/fonts', 'dist/fonts', { recursive: true }); fs.cpSync(o + 'connect/openair-app.js', 'dist/openair-app.js'); fs.cpSync(o + 'ui/openair-ui.js', 'dist/openair-ui.js');
fs.cpSync(`${o}icons/${B.slug}.svg`, 'dist/icon.svg'); for (const s of [192, 512]) fs.cpSync(`${o}icons/png/${B.slug}-${s}.png`, `dist/icon-${s}.png`);
const icon = n => { const m = icons.split('\n').find(l => l.includes(`data-i="${n}"`)); if (!m) throw new Error('no icon ' + n); return m; };
for (const f of ['index.html', 'manifest.json']) fs.writeFileSync('dist/' + f, fs.readFileSync('dist/' + f, 'utf8').replaceAll('%NAME%', B.name).replaceAll('%APP%', B.app).replaceAll('%BY%', B.by).replace(/%I:([a-z0-9-]+)%/g, (_, n) => icon(n)).replace('%ICONS%', () => icons));
fs.writeFileSync('dist/sw.js', fs.readFileSync('dist/sw.js', 'utf8').replaceAll('%V%', B.version));
fs.writeFileSync('dist/openair.app.json', JSON.stringify({ slug: B.slug, name: B.name, about: 'Makes your photos better on your own device: light, colors, crop, words, retouching and layers.', version: B.version, icon: 'icon.svg', category: 'Photo, video and design', web: '.', port: 8778, isolated: false, offline: true,
  opens: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif', '.svg', '.oaphoto'], tools }, null, 1));
console.log('dist/ is ready:', B.name, B.version, '-', tools.length, 'actions for the assistant');
