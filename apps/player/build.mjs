// node build.mjs  ->  dist/ : the finished web app, ready for the Hub, a website or the desktop shell.
import fs from 'node:fs'; import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('./web/brand.js'), tools = createRequire(import.meta.url)('./web/actions.js'), o = 'openair/';
fs.rmSync('dist', { recursive: true, force: true }); fs.cpSync('web', 'dist', { recursive: true }); fs.rmSync('dist/package.json');
fs.cpSync(o + 'ui/openair.css', 'dist/openair.css'); fs.cpSync(o + 'ui/fonts', 'dist/fonts', { recursive: true }); fs.cpSync(o + 'connect/openair-app.js', 'dist/openair-app.js'); fs.cpSync(o + 'ui/openair-ui.js', 'dist/openair-ui.js');
fs.cpSync(`${o}icons/${B.slug}.svg`, 'dist/icon.svg'); for (const s of [192, 512]) fs.cpSync(`${o}icons/png/${B.slug}-${s}.png`, `dist/icon-${s}.png`);
for (const f of ['index.html', 'manifest.json']) fs.writeFileSync('dist/' + f, fs.readFileSync('dist/' + f, 'utf8').replaceAll('%NAME%', B.name).replaceAll('%APP%', B.app).replaceAll('%BY%', B.by));
fs.writeFileSync('dist/sw.js', fs.readFileSync('dist/sw.js', 'utf8').replaceAll('%V%', B.version));
fs.writeFileSync('dist/openair.app.json', JSON.stringify({ slug: B.slug, name: B.name, about: 'Plays the videos and music on your own device, with subtitles.', version: B.version, icon: 'icon.svg', category: 'Video and music', web: '.', port: 8773, isolated: false, offline: true,
  opens: ['.mp4', '.m4v', '.mkv', '.webm', '.mov', '.mp3', '.m4a', '.flac', '.ogg', '.opus', '.wav'], tools }, null, 1));
console.log('dist/ is ready:', B.name, B.version, '-', tools.length, 'actions for the assistant');
