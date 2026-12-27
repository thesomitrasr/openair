// Runs before each build: puts the family's icon, letters and control file in the pages,
// and writes the licenses of everything that ends up in them.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), web = join(here, '../src/frontend');
const put = (from, to) => { mkdirSync(dirname(join(web, to)), { recursive: true }); copyFileSync(join(here, from), join(web, to)); };
put('connect/openair-app.js', 'public/openair-app.js');
// The original OpenAir icon, unaltered: the owner wants it on every app.
put('brand/openair-icon.svg', 'public/assets/logo-tile.svg');
put('brand/png/openair-icon.ico', 'public/favicon.ico');
put('brand/png/openair-icon-16.png', 'public/favicon-16x16.png');
put('brand/png/openair-icon-32.png', 'public/favicon-32x32.png');
put('brand/png/openair-icon-180.png', 'public/apple-touch-icon.png');
put('brand/png/openair-icon-512.png', 'public/icon.png');
put('brand/png/openair-icon-192.png', 'public/android-chrome-192x192.png');
put('brand/png/openair-icon-512.png', 'public/android-chrome-512x512.png');
for (const f of ['inter-latin-wght-normal.woff2', 'space-grotesk-latin-wght-normal.woff2']) put('ui/fonts/' + f, 'src/assets/fonts/' + f);
const read = f => readFileSync(f, 'utf8');
const lock = JSON.parse(read(join(web, 'package-lock.json'))).packages;
// Strong copyleft in a page that others open would oblige us to publish our source: stop the build instead.
const REFUSED = /^(A?GPL|SSPL|CC-BY-NC)/i;
const seen = new Set(), out = [];
const visit = (name, from) => {
  for (let at = from; ; at = at.slice(0, Math.max(0, at.lastIndexOf('/node_modules/')))) {
    const path = (at ? at + '/' : '') + 'node_modules/' + name;
    if (lock[path]) { if (!seen.has(path)) { seen.add(path); add(path, name); } return; }
    if (!at) return;
  }
};
function add(path, name) {
  const dir = join(web, path); if (!existsSync(dir)) return;
  const pkg = JSON.parse(read(join(dir, 'package.json'))), license = typeof pkg.license === 'object' ? pkg.license.type : pkg.license || lock[path].license || 'see below';
  if (license.split(/ OR /i).every(l => REFUSED.test(l.replace(/^\(/, '')))) { console.error(`${name} is under ${license}. Take it out: it would oblige us to publish this app's source.`); process.exit(1); }
  const texts = readdirSync(dir).filter(f => /^(licen[cs]e|notice|copying|ofl)/i.test(f) && !/\.(js|ts)$/.test(f)).map(f => read(join(dir, f)).trim());
  out.push(`${name} ${pkg.version}\nLicense: ${license}\n\n${texts.join('\n\n') || 'By ' + (pkg.author?.name || pkg.author || 'its authors') + '. ' + (pkg.homepage || '')}`);
  for (const d of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) visit(d, path);
}
const own = JSON.parse(read(join(web, 'package.json')));
for (const d of Object.keys(own.dependencies)) visit(d, '');
const line = '\n\n' + '-'.repeat(72) + '\n\n';
writeFileSync(join(web, 'public/third-party-licenses.txt'), 'The parts of these pages made by others, with their licenses.' + line + 'Inter and Space Grotesk\nLicense: SIL Open Font License 1.1, https://openfontlicense.org\nCopyright The Inter Project Authors, https://github.com/rsms/inter\nCopyright The Space Grotesk Project Authors, https://github.com/floriankarsten/space-grotesk' + line + out.sort().join(line) + '\n');
console.log(`${out.length} licenses written.`);
