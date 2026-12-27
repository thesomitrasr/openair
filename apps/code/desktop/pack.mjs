// Puts the finished editor into Electron, as a program for Windows or Linux. Made on Linux.
// node desktop/pack.mjs <win32|linux> <built vscode-reh-web-linux-x64 folder> <electron zip> <work folder with the npm files> <new empty folder>
// The editor's own code is the same on every system. Only the small native parts differ, and their makers publish those on npm.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [os, built, zip, parts, out] = process.argv.slice(2).map((p, i) => i ? path.resolve(p) : p), here = import.meta.dirname, NAME = 'TheOpenAir Code', win = os === 'win32';
if (!['win32', 'linux'].includes(os)) throw new Error('win32 or linux'); if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('Give a new, empty folder: ' + out);
fs.mkdirSync(out, { recursive: true }); execFileSync('unzip', ['-q', zip, '-d', out]);
const app = path.join(out, 'resources/app'), server = path.join(app, 'server'), at = p => path.join(server, 'node_modules', p); fs.rmSync(path.join(out, 'resources/default_app.asar'));
fs.mkdirSync(app, { recursive: true }); for (const f of ['main.cjs', 'preload.cjs', 'package.json']) fs.copyFileSync(path.join(here, f), path.join(app, f)); fs.copyFileSync(path.join(here, '../brand/openair-icon-512.png'), path.join(app, 'icon.png'));
const skip = new Set(['node', 'bin', 'openair-code', 'openair-code.mjs'].map(f => path.join(built, f))); fs.cpSync(built, server, { recursive: true, filter: f => !skip.has(f) });
// Search: only this system's program
for (const d of fs.readdirSync(at('@vscode/ripgrep-universal/bin'))) if (d !== `${os}-x64`) fs.rmSync(at('@vscode/ripgrep-universal/bin/' + d), { recursive: true });
fs.rmSync(at('@vscode/sandbox-runtime/vendor'), { recursive: true, force: true });
if (win) {
  fs.mkdirSync(at('@vscode/ripgrep-universal/bin/win32-x64')); fs.copyFileSync(path.join(parts, 'rg-win32-x64.exe'), at('@vscode/ripgrep-universal/bin/win32-x64/rg.exe'));
  const from = n => { const d = fs.mkdtempSync(path.join(parts, 'x-')); execFileSync('tar', ['xzf', path.join(parts, n), '-C', d]); return path.join(d, 'package'); }, find = r => fs.readdirSync(parts).find(f => r.test(f));
  const pty = from(find(/^node-pty-.*\.tgz$/)); fs.rmSync(at('node-pty/build'), { recursive: true }); fs.cpSync(path.join(pty, 'prebuilds/win32-x64'), at('node-pty/prebuilds/win32-x64'), { recursive: true });
  fs.rmSync(at('@parcel/watcher/build'), { recursive: true }); fs.cpSync(from(find(/^parcel-watcher-win32-x64-.*\.tgz$/)), at('@parcel/watcher-win32-x64'), { recursive: true });
  // Parts with no published Windows build. The editor asks for them when needed and goes on without: a log format, a device number that we don't want, a crash guard.
  for (const d of ['spdlog', 'deviceid', 'native-watchdog', 'sqlite3']) fs.rmSync(at('@vscode/' + d), { recursive: true, force: true });
  // Two that only give extra details, such as a program's name on its terminal tab. Ours say "not known".
  const own = (n, code) => { fs.rmSync(at(n), { recursive: true, force: true }); fs.mkdirSync(at(n), { recursive: true }); fs.writeFileSync(at(n + '/package.json'), JSON.stringify({ name: n, version: '0.0.0', main: 'index.js', license: 'MIT', description: 'Stand-in by Timidlly' })); fs.writeFileSync(at(n + '/index.js'), code); };
  own('@vscode/windows-process-tree', 'exports.ProcessDataFlag = { None: 0, Memory: 1, CommandLine: 2 };\nexports.getProcessTree = exports.getProcessList = (pid, done) => done(undefined);\nexports.getProcessCpuUsage = (list, done) => done(list);\nexports.getAllProcesses = done => done([]);\n');
  own('@vscode/windows-registry', 'exports.GetStringRegKey = exports.GetDWORDRegKey = () => undefined;\n');
}
const left = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (f !== path.join(server, 'out')) walk(f); } else if (/\.(node|dll|exe|so)$/.test(e.name)) { const h = fs.readFileSync(f).subarray(0, 4), pe = h.toString('latin1', 0, 2) === 'MZ'; if (pe !== win) left.push(path.relative(server, f)); } } })(server);
if (!fs.existsSync(at(`@vscode/ripgrep-universal/bin/${os}-x64/rg${win ? '.exe' : ''}`))) throw new Error('The search program is missing');
if (left.length) throw new Error('These are for another system: ' + left.join(', '));
const exe = path.join(out, win ? NAME + '.exe' : 'theopenair-code'); fs.renameSync(path.join(out, win ? 'electron.exe' : 'electron'), exe);
if (win) { // name, version and the original OpenAir icon on the program
  const R = await import(pathToFileURL(path.join(parts, 'node_modules/resedit/dist/index.js'))), pe = R.NtExecutable.from(fs.readFileSync(exe)), res = R.NtExecutableResource.from(pe), v = R.Resource.VersionInfo.fromEntries(res.entries)[0], ico = R.Data.IconFile.from(fs.readFileSync(path.join(here, '../brand/openair.ico')));
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, R.Resource.IconGroupEntry.fromEntries(res.entries)[0].id, 1033, ico.icons.map(i => i.data));
  v.setFileVersion(0, 1, 0, 0, 1033); v.setProductVersion(0, 1, 0, 0, 1033); v.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: NAME, FileDescription: NAME, CompanyName: 'Timidlly', LegalCopyright: 'Copyright 2026 Timidlly. Parts copyright Microsoft and others, see the licenses inside.', OriginalFilename: NAME + '.exe', InternalName: NAME }); v.outputToResourceEntries(res.entries); res.outputResource(pe); fs.writeFileSync(exe, Buffer.from(pe.generate()));
} else fs.writeFileSync(path.join(out, 'theopenair-code.desktop'), `[Desktop Entry]\nType=Application\nName=${NAME}\nComment=A code editor by Timidlly\nExec=theopenair-code %F\nIcon=theopenair-code\nCategories=Development;TextEditor;\nMimeType=text/plain;inode/directory;\nStartupWMClass=theopenair-code\n`);
fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt')); console.log('Ready:', out);
