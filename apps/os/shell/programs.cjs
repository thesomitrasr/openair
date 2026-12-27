// Programs that don't come from the family: what is installed, what a file is before it runs, and how it is started.
// Windows programs run with Wine, which is a separate program from the base system. No Electron in here, so it can be tested anywhere.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { spawn, execFile } = require('node:child_process'), { createHash } = require('node:crypto');
const HOME = os.homedir(), DATA = path.join(HOME, '.local/share'), CONF = path.join(HOME, '.config/theopenair-os'), ALLOWED = path.join(CONF, 'allowed.json'), PREFIX = path.join(HOME, '.wine');
const PLACES = [path.join(DATA, 'applications'), '/usr/local/share/applications', '/usr/share/applications'];
const run = (c, a = [], o = {}) => new Promise((y, n) => execFile(c, a, { timeout: 15000, maxBuffer: 8e6, ...o, env: { ...process.env, LC_ALL: 'C.UTF-8', ...o.env } }, (e, out, err) => e ? n(Object.assign(new Error((err || e.message).trim()), { out })) : y(out)));

/* ---- what is installed ---- */
const RENAME = { 'debian-xterm.desktop': 'Terminal', 'mpv.desktop': 'Video player', 'thunar-bulk-rename.desktop': 'Rename files' };
const PICTURE = { 'debian-xterm.desktop': 'terminal', 'mpv.desktop': 'video', 'thunar-bulk-rename.desktop': 'rename', 'theopenair-remove-windows.desktop': 'remove' };
const LEAVE = /^(debian-uxterm|vim|thunar|thunar-settings|thunar-volman-settings|feh|wine|theopenair-(open|browser)|gcr-.*|gnome-keyring.*|nm-.*|python3?.*|picom|compton|xfce4-.*|org\.gnome\.gcr.*)\.desktop$/;
function entry(file, id) {
  let t; try { t = fs.readFileSync(file, 'utf8'); } catch { return null; } const m = /^\[Desktop Entry\]\s*$([\s\S]*?)(?=^\[|$(?![\s\S]))/m.exec(t); if (!m) return null;
  const v = {}; for (const l of m[1].split('\n')) { const x = /^([\w-]+)\s*=\s*(.*)$/.exec(l.trim()); if (x) v[x[1]] = x[2]; }
  return { id, file, name: RENAME[id] || v.Name || id, exec: v.Exec || '', icon: PICTURE[id] ? path.join(__dirname, 'ui/icons', PICTURE[id] + '.svg') : v.Icon || '', about: v.Comment || '', terminal: v.Terminal === 'true', wm: v.StartupWMClass || '', dir: v.Path || '', hidden: v.NoDisplay === 'true' || v.Hidden === 'true' || (v.Type || 'Application') !== 'Application' || (v.OnlyShowIn && !/TheOpenAir/.test(v.OnlyShowIn)), windows: /\bwine\b|WINEPREFIX/.test(v.Exec || '') };
}
let kept = { at: 0, list: [] };
function list(fresh) {
  if (!fresh && Date.now() - kept.at < 4000) return kept.list; const seen = new Map();
  for (const root of PLACES) { const walk = (d, n = 0) => { let l; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of l) { const f = path.join(d, e.name); if (e.isDirectory() && n < 6) walk(f, n + 1); else if (e.name.endsWith('.desktop')) { const id = path.relative(root, f).replace(/\//g, '-'); if (!seen.has(id)) seen.set(id, entry(f, id)); } } }; walk(root); }
  const l = [...seen.values()].filter(p => p && !p.hidden && p.exec && !LEAVE.test(p.id) && !(p.windows && /^(uninstall|remove|readme|help|license|website|visit)\b|\b(help|release notes|uninstall)$|\b(uninstall|on the web|website)\b/i.test(p.name)));
  kept = { at: Date.now(), list: l.sort((a, b) => a.name.localeCompare(b.name)) }; return kept.list;
}
const get = id => list().find(p => p.id === id) || list(true).find(p => p.id === id);
/** An icon's file, the one nearest to 64 pixels. */
const icons = new Map(); function icon(name) {
  if (!name) return ''; if (icons.has(name)) return icons.get(name); let best = ''; if (name.startsWith('/')) best = fs.existsSync(name) ? name : '';
  else { const roots = [path.join(DATA, 'icons'), path.join(HOME, '.icons'), '/usr/share/icons'], themes = ['hicolor', 'Adwaita'], sizes = ['scalable', '64x64', '96x96', '128x128', '48x48', '256x256', '512x512', '32x32', '24x24', '16x16']; out: for (const r of roots) for (const t of themes) for (const s of sizes) for (const k of ['apps', 'legacy', 'mimetypes', 'devices']) for (const e of ['svg', 'png']) { const f = path.join(r, t, s, k, name + '.' + e); if (fs.existsSync(f)) { best = f; break out; } } if (!best) for (const e of ['png', 'svg', 'xpm']) { const f = `/usr/share/pixmaps/${name}.${e}`; if (fs.existsSync(f)) { best = f; break; } } }
  if (best) icons.set(name, best); return best;
}

/* ---- starting ---- */
/** Splits a command line of a menu entry as its rules say: quotes, backslashes, and %-codes. */
function words(exec, files = []) {
  const s = exec.replace(/\\\\/g, '\\'), out = []; let w = null, q = false;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') q = false; else if (c === '\\' && /["`$\\]/.test(s[i + 1] || '')) w += s[++i]; else w += c; } else if (c === '"') { q = true; w ??= ''; } else if (c === '\\' && i + 1 < s.length) { w = (w ?? '') + s[++i]; } else if (/\s/.test(c)) { if (w !== null) out.push(w); w = null; } else w = (w ?? '') + c; }
  if (w !== null) out.push(w); return out.flatMap(x => /^%[fFuU]$/.test(x) ? files : /^%[ickdDnNvm]$/.test(x) ? [] : [x.replace(/%%/g, '%')]);
}
/** Programs from outside run in a room of their own: they can't become administrator, and can't see the keys of the person's AI, browser and passwords. Their files they can see. */
function room(cmd) {
  const hide = ['.config/openair-hub', '.config/theopenair-os', '.config/theopenair-browser', '.config/theopenair-shell', '.local/share/keyrings', '.gnupg', '.ssh'].map(x => path.join(HOME, x)).filter(x => fs.existsSync(x)), fixed = ['.bash_profile', '.bashrc', '.profile', '.xinitrc', '.config/autostart'].map(x => path.join(HOME, x)).filter(x => fs.existsSync(x));
  return ['bwrap', '--dev-bind', '/', '/', ...hide.flatMap(x => ['--tmpfs', x]), ...fixed.flatMap(x => ['--ro-bind', x, x]), '--', ...cmd];
}
const WINE = { WINEDEBUG: 'fixme-all', WINEDLLOVERRIDES: 'mscoree,mshtml=', WINEPREFIX: PREFIX };
function begin(cmd, { cwd, env = {}, terminal, apart = true, name } = {}) {
  let c = apart ? room(cmd) : cmd; if (terminal) c = ['xterm', '-T', name || path.basename(cmd.at(-1)), '-hold', '-e', ...c]; let said = ''; const e = { ...process.env, ...env }; for (const k of ['ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS']) delete e[k];
  const p = spawn(c[0], c.slice(1), { cwd: cwd && fs.existsSync(cwd) ? cwd : HOME, env: e, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }); for (const s of [p.stdout, p.stderr]) s.on('data', d => { said = (said + d).slice(-6000); }); p.unref();
  return { p, done: new Promise(y => { p.on('error', x => y({ code: -1, said: x.message })); p.on('exit', code => y({ code, said })); }) };
}
const start = async (p, files = []) => { if (p.windows) await ready(); let c = words(p.exec, files), env = {}; if (c[0] === 'env') { c = c.slice(1); while (/^\w+=/.test(c[0] || '')) { const [k, ...v] = c.shift().split('='); env[k] = v.join('='); } } return begin(c, { cwd: p.dir, env: p.windows ? { ...WINE, ...env } : env, terminal: p.terminal, apart: p.windows || p.exec.includes(HOME) }); };
/** The first Windows program needs a drive C: and the rest of what it expects. Files that are the same as Wine's own are linked, not copied: a start without a disk keeps them in memory. */
let making = null; const isReady = () => fs.existsSync(path.join(PREFIX, 'system.reg')) && fs.existsSync(path.join(PREFIX, '.theopenair'));
function ready(tell = () => {}) {
  if (isReady()) return Promise.resolve(); if (making) return making; tell('Getting ready for Windows programs. This happens once and takes a minute.');
  return making = (async () => {
    const env = { ...WINE, WINEDEBUG: '-all', DISPLAY: '' }; await run('wineboot', ['-i'], { env, timeout: 600000 }); await run('wineserver', ['-w'], { env, timeout: 120000 }).catch(() => {});
    for (const [d, from] of [['system32', '/usr/lib/x86_64-linux-gnu/wine/x86_64-windows'], ['syswow64', '/usr/lib/i386-linux-gnu/wine/i386-windows']]) { const at = path.join(PREFIX, 'drive_c/windows', d); let l = []; try { l = fs.readdirSync(at); } catch { continue; } for (const f of l) { const a = path.join(at, f), b = path.join(from, f); try { const x = fs.lstatSync(a), y = fs.statSync(b); if (x.isFile() && x.size > 20000 && x.size === y.size && fs.readFileSync(a).equals(fs.readFileSync(b))) { fs.unlinkSync(a); fs.symlinkSync(b, a); } } catch { /* its own file */ } } }
    const u = path.join(PREFIX, 'drive_c/users', os.userInfo().username); for (const [k, to] of [['Desktop', 'Desktop'], ['Downloads', 'Downloads'], ['Documents', 'TheOpenAir']]) { const a = path.join(u, k), b = path.join(HOME, to); fs.mkdirSync(b, { recursive: true }); try { const s = fs.lstatSync(a); if (s.isDirectory() && !fs.readdirSync(a).length) fs.rmdirSync(a); if (s.isSymbolicLink()) fs.unlinkSync(a); } catch { /* not there */ } if (!fs.existsSync(a)) fs.symlinkSync(b, a); }
    fs.writeFileSync(path.join(PREFIX, '.theopenair'), '1');
  })().finally(() => { making = null; });
}

/* ---- what a file is, read from the file itself and never from its name alone ---- */
const u16 = s => Buffer.from(s, 'utf16le');
function part(fd, at, n) { const b = Buffer.alloc(Math.max(0, Math.min(n, 64e6))); const k = fs.readSync(fd, b, 0, b.length, at); return b.subarray(0, k); }
function windowsFile(fd, size) {
  const h = part(fd, 0, 4096), at = h.length > 64 ? h.readUInt32LE(60) : 0, p = at && at < size - 300 ? part(fd, at, 4096) : Buffer.alloc(0), sig = p.toString('latin1', 0, 4); if (sig !== 'PE\0\0') return { cant: 'This is a very old kind of program, from before Windows 95. It can\'t run here.' };
  const cpu = p.readUInt16LE(4), n = p.readUInt16LE(6), flags = p.readUInt16LE(22), opt = p.readUInt16LE(20), o = 24, wide = p.readUInt16LE(o) === 0x20b, sub = p.readUInt16LE(o + 68), dir = i => { const x = o + (wide ? 112 : 96) + i * 8; return [p.readUInt32LE(x), p.readUInt32LE(x + 4)]; }, r = { bits: wide ? 64 : 32, console: sub === 3, net: dir(14)[1] > 0, signed: dir(4)[1] > 0 };
  if (flags & 0x2000) r.cant = 'This file is a part of a program, not a program. Open the program it belongs to.'; else if (sub === 1) r.cant = 'This is a driver: a part of Windows itself. It can\'t run here.'; else if (![0x14c, 0x8664].includes(cpu)) r.cant = 'This program is made for another kind of processor (ARM). Look for the x64 version.';
  let end = 0; for (let i = 0; i < n && i < 40; i++) { const s = o + opt + i * 40; if (s + 40 > p.length) break; const len = p.readUInt32LE(s + 16), pos = p.readUInt32LE(s + 20); end = Math.max(end, pos + len); if (p.toString('latin1', s, s + 5) === '.rsrc') { const b = part(fd, pos, len), v = k => { const w = u16(k + '\0'), i = b.indexOf(w); if (i < 0) return ''; let j = i + w.length; while (j < b.length - 1 && !b.readUInt16LE(j)) j += 2; let e = j; while (e < b.length - 1 && b.readUInt16LE(e)) e += 2; return b.toString('utf16le', j, Math.min(e, j + 240)).replace(/[\u0000-\u001f]/g, ' ').trim(); }; Object.assign(r, { title: v('ProductName') || v('FileDescription'), what: v('FileDescription'), maker: v('CompanyName'), version: v('ProductVersion') || v('FileVersion') }); } }
  const some = Buffer.concat([part(fd, 0, 1.5e6), end < size ? part(fd, end, 65536) : Buffer.alloc(0)]), kit = some.includes('NullsoftInst') ? 'nsis' : some.includes('Inno Setup') ? 'inno' : some.includes('InstallShield') ? 'installshield' : ''; r.setup = !!kit; r.kit = kit; return r;
}
const KIND = { exe: 'Windows program', msi: 'Windows installer', deb: 'Linux program (.deb)', appimage: 'Linux program (AppImage)', elf: 'Linux program', script: 'Script', bat: 'Windows script', archive: 'Packed files' };
const tidy = (s, n = 200) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
/** -> { file, name, kind, title, maker, version, size, does: run | install | unpack, cant, notes } */
async function about(file) {
  file = path.resolve(file); const st = fs.statSync(file); if (!st.isFile()) throw new Error('That is a folder.'); const name = path.basename(file), ext = path.extname(name).toLowerCase(), fd = fs.openSync(file, 'r'), r = { file, name: tidy(name), size: st.size, notes: [], does: 'run' };
  try {
    const h = part(fd, 0, 1024), hex = h.toString('hex', 0, 8), txt = h.toString('latin1'), tail = part(fd, Math.max(0, st.size - 512), 4).toString('latin1');
    if (txt.startsWith('MZ')) { Object.assign(r, { kind: 'exe' }, windowsFile(fd, st.size)); if (r.setup || /(^|[^a-z])(setup|install(er)?)([^a-z]|$)/i.test([name, r.what, r.title].join(' '))) r.does = 'install'; if (r.net && !r.cant && !fs.existsSync(path.join(PREFIX, 'drive_c/windows/mono'))) r.cant = 'This program needs Microsoft\'s .NET, which TheOpenAir OS doesn\'t have yet.'; }
    else if (hex === 'd0cf11e0a1b11ae1' && ext === '.msi') { r.kind = 'msi'; r.does = 'install'; const t = await run('file', ['-b', '--', file]).catch(() => ''); r.title = /Subject: ([^,]+)/.exec(t)?.[1]; r.maker = /Author: ([^,]+)/.exec(t)?.[1]; }
    else if (txt.startsWith('!<arch>\ndebian-binary')) {
      r.kind = 'deb'; r.does = 'install'; const f = Object.fromEntries((await run('dpkg-deb', ['-f', file, 'Package', 'Version', 'Maintainer', 'Architecture', 'Description', 'Installed-Size'])).split('\n').map(l => /^([\w-]+): (.*)$/.exec(l)).filter(Boolean).map(m => [m[1], m[2]])); Object.assign(r, { pack: f.Package, title: f.Package, version: f.Version, maker: (f.Maintainer || '').replace(/\s*<[^>]*>/, ''), what: f.Description });
      if (!/^(all|amd64|i386)$/.test(f.Architecture || '')) r.cant = `This program is made for another kind of processor (${tidy(f.Architecture, 20)}). Look for the amd64 version.`; r.notes.push('Installing gives it the rights of an administrator while it installs, so only take programs from makers you trust.', 'If it needs other parts, they come from the internet.');
    }
    else if (hex.startsWith('7f454c46')) { const cpu = h.readUInt16LE(18), type = h.readUInt16LE(16), app = h[8] === 0x41 && h[9] === 0x49; r.kind = app ? 'appimage' : 'elf'; r.bits = h[4] === 2 ? 64 : 32; if (![3, 0x3e].includes(cpu)) r.cant = 'This program is made for another kind of processor (ARM). Look for the x86_64 version.'; else if (![2, 3].includes(type)) r.cant = 'This file is a part of a program, not a program.'; else if (!app) { const b = part(fd, 0, 24e6); if (type === 3 && !/\/ld-linux|\/ld-musl/.test(b.toString('latin1', 0, 8192))) r.cant = 'This file is a part of a program, not a program. Open the program it belongs to.'; r.console = !/libX11|libgtk|libQt|libwayland|libSDL|libGL\.|libxcb|libglfw/i.test(b.toString('latin1')); } }
    else if (txt.startsWith('#!')) { r.kind = 'script'; r.console = true; r.text = part(fd, 0, 20000).toString('utf8'); }
    else if (['.bat', '.cmd'].includes(ext)) { r.kind = 'bat'; r.console = true; r.text = part(fd, 0, 20000).toString('utf8'); }
    else if (hex.startsWith('edabeedb')) r.cant = 'This is made for another family of Linux (.rpm). Look for the .deb or the AppImage of the same program.';
    else if (hex.startsWith('68737173') || ext === '.snap') r.cant = 'This is a Snap file, which only its own store can open. Look for the .deb or the AppImage of the same program.'; else if (ext === '.flatpakref' || ext === '.flatpak') r.cant = 'This is a Flatpak file, which TheOpenAir OS can\'t open yet. Look for the .deb or the AppImage of the same program.';
    else if (txt.startsWith('xar!') || tail === 'koly' || ext === '.dmg' || ext === '.pkg') r.cant = 'This is made for a Mac, and it can\'t run here. Look for the Windows or Linux version of the same program.'; else if (ext === '.apk' || ext === '.aab') r.cant = 'This is an Android app. It runs on a phone, not here.';
    else if (/^(504b0304|504b0506|377abcaf271c|526172211a07|1f8b|fd377a585a|425a68|28b52ffd)/.test(hex) || h.toString('latin1', 257, 262) === 'ustar') { r.kind = 'archive'; r.does = 'unpack'; const l = (await run('bsdtar', ['-tf', file], { timeout: 60000 }).catch(e => { throw new Error(/passphrase|encrypt/i.test(e.message) ? 'These files are locked with a password, which TheOpenAir OS can\'t open yet.' : 'This file is damaged, or packed in a way I can\'t open.'); })).split('\n').filter(Boolean); r.count = l.filter(x => !x.endsWith('/')).length; r.inside = l.filter(x => !x.endsWith('/')).slice(0, 8).map(x => tidy(x, 120)); }
    else r.cant = 'I don\'t know this kind of file, so I leave it closed.';
  } finally { fs.closeSync(fd); }
  if (!r.kind) r.kind = 'other'; r.label = (KIND[r.kind] || 'File') + (r.bits ? `, ${r.bits} bit` : ''); if (['exe', 'msi', 'bat', 'elf', 'appimage', 'script'].includes(r.kind) && !r.cant) r.notes.push('It can open and change your own files, like any program. It can\'t become administrator or read your saved keys.'); if (r.kind === 'exe' && r.bits === 32 && !r.cant) r.notes.push('It is a 32 bit program, and those have no 3D graphics here.');
  for (const k of ['title', 'maker', 'version', 'what']) r[k] = tidy(r[k]); r.known = r.does === 'run' && !r.cant && Object.keys(allowed()).length > 0 && allowed()[await sum(file)] === true; return r;
}
const sum = f => new Promise((y, n) => { const h = createHash('sha256'); fs.createReadStream(f).on('data', d => h.update(d)).on('end', () => y(h.digest('hex'))).on('error', n); }), allowed = () => { try { return JSON.parse(fs.readFileSync(ALLOWED, 'utf8')); } catch { return {}; } };
async function allow(file) { const a = allowed(); a[await sum(file)] = true; fs.mkdirSync(CONF, { recursive: true, mode: 0o700 }); fs.writeFileSync(ALLOWED, JSON.stringify(a), { mode: 0o600 }); }

/* ---- after the person said yes ---- */
const wait = ms => new Promise(r => setTimeout(r, ms)); const why = said => /mscoree|\.NET/i.test(said) ? 'It needs Microsoft\'s .NET, which TheOpenAir OS doesn\'t have yet.' : /error while loading shared libraries: (\S+?):/.exec(said) ? `A part it needs is missing: ${/error while loading shared libraries: (\S+?):/.exec(said)[1]}.` : /Library (\S+) .*not found/i.exec(said) ? `A part it needs is missing: ${/Library (\S+)/i.exec(said)[1]}.` : /GLIBC_[\d.]+' not found/.test(said) ? 'It is made for a newer Linux than this one.' : '';
/** Runs or installs what about() described. tell(text) gets each step. -> { says, open: a program to open next, folder } */
async function go(a, tell = () => {}) {
  if (a.cant) throw new Error(a.cant); const cwd = path.dirname(a.file), before = new Set(list(true).map(p => p.id)), fresh = () => list(true).filter(p => !before.has(p.id));
  if (a.kind === 'archive') return unpack(a, tell); if (a.kind === 'deb') return deb(a, tell);
  let j; if (['exe', 'msi', 'bat'].includes(a.kind)) { await ready(tell); tell(a.does === 'install' ? 'The installer is open. Follow its steps.' : 'Opening.'); j = begin(a.kind === 'msi' ? ['wine', 'msiexec', '/i', a.file] : a.kind === 'bat' ? ['wine', 'cmd', '/c', a.file] : ['wine', a.file], { cwd, env: WINE, terminal: a.console }); }
  else { whole(a.file); if (a.kind !== 'script') fs.chmodSync(a.file, fs.statSync(a.file).mode | 0o100); tell('Opening.'); j = begin(a.kind === 'script' ? ['bash', a.file] : [a.file], { cwd, env: a.kind === 'appimage' ? { APPIMAGE_EXTRACT_AND_RUN: '1' } : {}, terminal: a.console }); }
  if (a.does === 'install') { const r = await j.done; if (!r.code || r.code > 1) for (let i = 0; i < 12 && !fresh().length; i++) await wait(500); const n = fresh(); return n.length ? { says: `Done. ${n.length === 1 ? n[0].name + ' is' : n.map(x => x.name).slice(0, 4).join(', ') + ' are'} with your programs now.`, open: n[0].id } : { says: r.code ? 'The installer stopped before it was done. ' + why(r.said) : 'The installer has closed.', more: r.said }; }
  const r = await Promise.race([j.done, wait(12000)]); if (r && r.code) return { says: `It stopped right away. ${why(r.said) || 'This program doesn\'t work here.'}`, more: r.said }; return { says: 'Open.', close: true };
}
/** Unpacks next to the file, in a folder of its own. Nothing in it can run until the person says yes to it. */
async function unpack(a, tell) {
  tell('Unpacking.'); const base = path.join(path.dirname(a.file), path.basename(a.file).replace(/\.(zip|7z|rar|tgz|txz|tbz2?|tar(\.\w+)?|gz|xz|bz2|zst)$/i, '') || 'files'); let to = base; for (let i = 2; fs.existsSync(to); i++) to = `${base} ${i}`; fs.mkdirSync(to);
  try { await run('bsdtar', ['-xf', a.file, '-C', to, '--no-same-owner', '--no-same-permissions'], { timeout: 900000 }); } catch (e) { throw new Error('Not everything could be unpacked: ' + tidy(e.message.split('\n')[0], 160)); }
  const marks = [], walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.isFile()) { const m = fs.statSync(f).mode; if (m & 0o111) { marks.push(path.relative(to, f)); fs.chmodSync(f, m & ~0o111); } } } }; walk(to); if (marks.length) fs.writeFileSync(path.join(to, '.programs.json'), JSON.stringify(marks));
  const top = fs.readdirSync(to).filter(x => x !== '.programs.json'); return { says: `Unpacked ${a.count} ${a.count === 1 ? 'file' : 'files'}.`, folder: top.length === 1 && fs.statSync(path.join(to, top[0])).isDirectory() ? path.join(to, top[0]) : to };
}
/** A program that came unpacked needs its other parts to run too: yes to the program is yes to its folder. */
function whole(file) { for (let d = path.dirname(file); d.startsWith(HOME) && d !== HOME; d = path.dirname(d)) { const f = path.join(d, '.programs.json'); if (!fs.existsSync(f)) continue; for (const x of JSON.parse(fs.readFileSync(f, 'utf8'))) { const p = path.resolve(d, x); if (p.startsWith(d + path.sep)) try { fs.chmodSync(p, fs.statSync(p).mode | 0o100); } catch { /* gone */ } } return; } }
async function deb(a, tell) {
  const before = new Set(list(true).map(p => p.id)), step = (args, t) => run('sudo', ['-n', '/opt/theopenair/install-deb', ...args], { timeout: t }); tell('Installing. This can take a few minutes.');
  try { await step(['install', a.file], 1800000); } catch (e) { const s = (e.out || '') + e.message; throw new Error(/Could not resolve|Failed to fetch|Temporary failure|Unable to fetch/i.test(s) ? 'It needs parts from the internet, and I couldn\'t get them. Check the internet and try again.' : /unmet dependencies|not installable|Depends:/i.test(s) ? 'It needs parts that this system doesn\'t have, so it was not installed.' : 'It was not installed: ' + tidy(s.split('\n').filter(x => /^E:|error/i.test(x)).pop() || s.split('\n').pop(), 200)); }
  const n = list(true).filter(p => !before.has(p.id)); return n.length ? { says: `Done. ${n[0].name} is with your programs now.`, open: n[0].id } : { says: `Done. ${a.title} is installed. It has no window of its own: use it in the terminal.` };
}
/** Takes away a program the person installed. */
async function remove(id) {
  const p = get(id); if (!p) throw new Error('That program is not here.'); if (p.windows) { await ready(); begin(['wine', 'uninstaller'], { env: WINE }); return 'Choose the program in the list and press Remove.'; }
  if (p.file.startsWith(HOME)) { fs.unlinkSync(p.file); list(true); return `${p.name} is off the list.`; } const k = (await run('dpkg', ['-S', p.file]).catch(() => '')).split(':')[0]; if (!k) throw new Error('This program is part of the system.'); await run('sudo', ['-n', '/opt/theopenair/install-deb', 'remove', k], { timeout: 600000 }).catch(e => { throw new Error(/part of the system/.test(e.message) ? 'This program is part of the system.' : 'It could not be removed.'); }); list(true); return `${p.name} is removed.`;
}
module.exports = { list, get, icon, words, about, go, start, allow, remove, ready, isReady, begin, room, entry, WINE };
