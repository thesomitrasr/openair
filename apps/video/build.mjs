// bun build.mjs  ->  dist/ : the finished web app, ready for the Hub, a website or the desktop shell.
import { execSync } from 'node:child_process'; import fs from 'node:fs';
const web = 'apps/web/', B = Object.fromEntries([...fs.readFileSync(web + 'src/brand.ts', 'utf8').matchAll(/^\t(\w+): "([^"]*)"/gm)].map(m => [m[1], m[2]])), o = 'openair/';
fs.mkdirSync(web + 'public/fonts/oa', { recursive: true }); for (const f of fs.readdirSync(o + 'ui/fonts')) fs.cpSync(o + 'ui/fonts/' + f, web + 'public/fonts/oa/' + f);
fs.cpSync(o + 'connect/openair-app.js', web + 'public/openair-app.js'); fs.cpSync(o + 'ui/openair-ui.js', web + 'public/openair-ui.js');
fs.cpSync(`${o}icons/${B.slug}.svg`, web + 'public/icon.svg'); for (const s of [192, 512]) fs.cpSync(`${o}icons/png/${B.slug}-${s}.png`, `${web}public/icon-${s}.png`);
fs.writeFileSync(web + 'public/licenses.txt', licenses());
fs.writeFileSync(web + 'public/manifest.json', JSON.stringify({ name: B.name, short_name: 'Video', start_url: './', display: 'standalone', background_color: '#071814', theme_color: '#019961', icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }));
execSync('npx vite build --logLevel warn', { cwd: web, stdio: 'inherit' });
fs.rmSync('dist', { recursive: true, force: true }); fs.cpSync(web + 'dist', 'dist', { recursive: true });
const tools = JSON.parse(fs.readFileSync(web + 'src/openair/tools.json', 'utf8')).map(t => ({ name: t.name, description: t.description, inputSchema: { type: 'object', properties: t.p || {}, required: t.r || [] }, annotations: { readOnlyHint: !!t.ro, destructiveHint: false } }));
fs.writeFileSync('dist/openair.app.json', JSON.stringify({ slug: B.slug, name: B.name, about: 'Cut, join and export videos on your own device.', version: B.version, icon: 'icon.svg', category: 'Photo, video and design', web: '.', port: 8774, isolated: true,
  opens: ['.mp4', '.mov', '.webm', '.mkv', '.png', '.jpg', '.jpeg', '.webp', '.mp3', '.wav', '.m4a'], basedOn: { name: 'OpenCut Classic', url: 'https://github.com/OpenCut-app/opencut-classic', commit: 'cf5e79e', license: 'MIT' }, tools }, null, 1));
console.log('dist/ is ready:', B.name, '-', tools.length, 'actions for the assistant');

/** The license text of everything that ends up in the app. */
function licenses() {
  const seen = new Map(), root = 'node_modules/.bun';
  const add = d => { let p; try { p = JSON.parse(fs.readFileSync(d + '/package.json', 'utf8')); } catch { return; } if (seen.has(p.name) || p.name?.startsWith('@types/')) return; const f = fs.readdirSync(d).find(x => /^(licen[sc]e|copying|notice)/i.test(x) && fs.statSync(d + '/' + x).isFile()); seen.set(p.name, { l: typeof p.license === 'string' ? p.license : p.license?.type || '?', t: f ? fs.readFileSync(d + '/' + f, 'utf8').trim() : '' }); };
  const walk = (name, from) => { const d = [from + '/node_modules/' + name, 'node_modules/' + name, web + 'node_modules/' + name].find(x => fs.existsSync(x + '/package.json')); if (!d || walk.done.has(name)) return; walk.done.add(name); const real = fs.realpathSync(d); add(real); const p = JSON.parse(fs.readFileSync(real + '/package.json', 'utf8')); for (const k of Object.keys(p.dependencies || {})) walk(k, real.slice(0, real.lastIndexOf('/node_modules/')) ); };
  walk.done = new Set(); for (const k of Object.keys(JSON.parse(fs.readFileSync(web + 'package.json', 'utf8')).dependencies)) walk(k, '.');
  const kinds = {}; for (const { l } of seen.values()) kinds[l] = (kinds[l] || 0) + 1; console.log(seen.size, 'packages:', kinds);
  return `TheOpenAir Video by Timidlly is based on OpenCut Classic. It is not made or endorsed by the OpenCut project.\n\nOpenCut\n${fs.readFileSync('LICENSE', 'utf8').trim()}\n\nInter and Space Grotesk: SIL Open Font License 1.1.\n\n` + [...seen].sort().map(([n, { l, t }]) => `==== ${n} (${l})\n${t}`).join('\n\n');
}
