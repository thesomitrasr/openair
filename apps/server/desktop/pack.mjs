// Puts TheOpenAir Server into Electron, as a program for Windows or Linux. Made on Linux.
// node desktop/pack.mjs <win32|linux> <electron zip> <folder with node_modules/resedit> <the server's own source> <new empty folder>
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url'; 
const NAME = { full: 'TheOpenAir Server', slug: 'server', version: '0.1.0' };
const [os, zip, parts, source, out] = process.argv.slice(2).map((p, i) => i ? path.resolve(p) : p), win = os === 'win32', id = 'theopenair-' + NAME.slug;
if (!['win32', 'linux'].includes(os)) throw new Error('win32 or linux'); if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('Give a new, empty folder: ' + out);
fs.mkdirSync(out, { recursive: true }); execFileSync('unzip', ['-q', zip, '-d', out]); fs.rmSync(path.join(out, 'resources/default_app.asar')); const app = path.join(out, 'resources/app'); fs.mkdirSync(path.join(app, 'desktop'), { recursive: true });
for (const f of ['main.mjs', 'preload.cjs', 'page.html']) fs.copyFileSync(path.join(import.meta.dirname, f), path.join(app, 'desktop', f)); fs.cpSync(source, path.join(app, 'source'), { recursive: true }); fs.copyFileSync(path.join(source, 'apps/dokploy/public/openair/openair-icon-512.png'), path.join(app, 'desktop/icon.png')); if (fs.existsSync(path.join(app, 'source/node_modules')) || !fs.existsSync(path.join(app, 'source/.pnpmfile.cjs'))) throw new Error('Give clean source: git archive HEAD | tar x -C <folder>');
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: id, productName: NAME.full, version: NAME.version, description: 'Your own server, by Timidlly', author: 'Timidlly', license: 'MIT', private: true, type: 'module', main: 'desktop/main.mjs' }));
const exe = path.join(out, win ? NAME.full + '.exe' : id); fs.renameSync(path.join(out, win ? 'electron.exe' : 'electron'), exe); fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt'));
if (win) { // name, version and the original OpenAir icon on the program
  const R = await import(pathToFileURL(path.join(parts, 'node_modules/resedit/dist/index.js'))), pe = R.NtExecutable.from(fs.readFileSync(exe)), res = R.NtExecutableResource.from(pe), v = R.Resource.VersionInfo.fromEntries(res.entries)[0], ico = R.Data.IconFile.from(fs.readFileSync(path.join(import.meta.dirname, 'openair.ico'))), n = NAME.version.split('.').map(Number);
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, R.Resource.IconGroupEntry.fromEntries(res.entries)[0].id, 1033, ico.icons.map(i => i.data)); v.setFileVersion(...n, 0, 1033); v.setProductVersion(...n, 0, 1033);
  v.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: NAME.full, FileDescription: NAME.full, CompanyName: 'Timidlly', LegalCopyright: 'Copyright 2026 Timidlly. Electron and Chromium: see the licenses inside.', OriginalFilename: NAME.full + '.exe', InternalName: id }); v.outputToResourceEntries(res.entries); res.outputResource(pe); fs.writeFileSync(exe, Buffer.from(pe.generate()));
}
console.log('Ready:', out);
