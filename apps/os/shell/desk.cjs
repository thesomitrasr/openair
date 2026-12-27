// What the bar, the menu, the dock and the desktop show: open windows with their names and pictures, programs, and files.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { spawn } = require('node:child_process'), { nativeImage, shell } = require('electron'), P = require('./programs.cjs');
const HOME = os.homedir(), LOGO = path.join(__dirname, 'ui/openair.png'), HERE = { files: path.join(HOME, 'TheOpenAir'), desktop: path.join(HOME, 'Desktop'), downloads: path.join(HOME, 'Downloads') }, HEX = /^0x[0-9a-f]+$/;
let o, own = new Map(), known = () => []; const pictures = new Map();
/** A picture for a page, small, as a data address. */
function picture(file) {
  if (!file) return ''; if (pictures.has(file)) return pictures.get(file); let r = ''; try { if (file.endsWith('.svg')) { if (fs.statSync(file).size < 2e5) r = 'data:image/svg+xml;base64,' + fs.readFileSync(file).toString('base64'); } else { let i = nativeImage.createFromPath(file); if (!i.isEmpty()) { if (i.getSize().width > 128) i = i.resize({ width: 128, quality: 'best' }); r = i.toDataURL(); } } } catch { /* none */ } if (r) pictures.set(file, r); return r;
}
/** The picture a window brings with it, for programs that have no menu entry. */
const winIcons = new Map(); async function windowPicture(id, cls) {
  if (winIcons.has(cls)) return winIcons.get(cls); const t = await o.soft('xprop', ['-id', id, '-len', '262144', '-f', '_NET_WM_ICON', '32x', '_NET_WM_ICON']), v = (t.split('=')[1] || '').match(/0x[0-9a-f]+/g); if (!v) return '';
  let at = 0, best = null; while (at + 2 < v.length) { const w = +v[at], h = +v[at + 1]; if (!w || !h || w > 512 || h > 512 || at + 2 + w * h > v.length) break; if (!best || Math.abs(w - 64) < Math.abs(best.w - 64)) best = { w, h, at: at + 2 }; at += 2 + w * h; } if (!best) return '';
  const b = Buffer.alloc(best.w * best.h * 4); for (let i = 0; i < best.w * best.h; i++) { const x = +v[best.at + i] >>> 0, a = x >>> 24; b[i * 4] = (x & 255) * a / 255; b[i * 4 + 1] = (x >> 8 & 255) * a / 255; b[i * 4 + 2] = (x >> 16 & 255) * a / 255; b[i * 4 + 3] = a; } const r = nativeImage.createFromBitmap(b, { width: best.w, height: best.h }).toDataURL(); winIcons.set(cls, r); return r;
}
const FAMILY = [[/^theopenair-browser/i, 'browser'], [/thunar/i, 'os']], base = x => x.split(/[\\/]/).pop().toLowerCase().replace(/\.(exe|lnk)$/, '');
/** Which program a window belongs to. */
function owner(id, cls, title) {
  const f = own.get(+id) || FAMILY.find(x => x[0].test(cls))?.[1]; if (f) return f; const c = cls.split('.').pop().toLowerCase(), c0 = cls.split('.')[0].toLowerCase(); if (!c && !c0) return '';
  const w = /\.exe\.|\.exe$/i.test(cls), n = base(cls.replace(/\.exe.*/i, '')); const p = P.list().find(p => p.wm && (w ? base(p.wm) === n : [c, c0].includes(p.wm.toLowerCase()))) || P.list().find(p => { const e = P.words(p.exec).filter(x => !/^\w+=/.test(x) && x !== 'env'); return p.windows ? w && (e.some(x => base(x) === n) || p.name.toLowerCase() === n) : [c, c0].includes(base(e[0] || '')); }) || (w && P.list().find(p => p.windows && title.includes(p.name)));
  return p ? 'prog:' + p.id : 'win:' + cls;
}
async function windows() { const l = await o.soft('wmctrl', ['-lx']); return l.split('\n').map(x => /^(\S+)\s+(-?\d+)\s+(\S+)\s+\S+\s?(.*)$/.exec(x)).filter(m => m && m[2] !== '-1' && !/^TheOpenAir (home|bar|dock)$/.test(m[4])).map(m => ({ id: m[1], kind: m[3], title: m[4] || m[3], app: owner(m[1], m[3], m[4]) })); }
const nameOf = k => { if (k.startsWith('prog:')) return P.get(k.slice(5))?.name || k.slice(5).replace(/\.desktop$/, ''); if (k.startsWith('win:')) return k.slice(4).split('.')[0]; if (k === 'open') return 'Open a file'; return known().find(a => a.slug === k)?.name || k[0].toUpperCase() + k.slice(1); };
async function pictureOf(k, win) { if (k.startsWith('prog:')) return picture(P.icon(P.get(k.slice(5))?.icon)) || (win ? windowPicture(win.id, win.kind) : ''); if (k.startsWith('win:')) return win ? windowPicture(win.id, win.kind) : ''; return picture(LOGO); }
/** What stands on the bar or in the dock: the chosen ones first, then what else is open. */
async function items(pins) {
  const w = await windows(), keys = [...pins.filter(p => !p.startsWith('prog:') || P.get(p.slice(5))), ...w.map(x => x.app)].filter((x, i, l) => x && l.indexOf(x) === i), active = +(await o.soft('xdotool', ['getactivewindow']));
  return { active, windows: w, items: await Promise.all(keys.map(async k => { const mine = w.filter(x => x.app === k); return { key: k, name: nameOf(k), icon: await pictureOf(k, mine[0]), pinned: pins.includes(k), windows: mine.map(x => ({ id: x.id, title: x.title })), active: mine.some(x => +x.id === active) }; })) };
}
const programs = () => P.list().map(p => ({ key: 'prog:' + p.id, name: p.name, about: p.about, windows: p.windows, icon: picture(P.icon(p.icon)) }));
/** Files whose name has the words, in the person's own folders, newest first. */
function find(q, max = 8) {
  const want = String(q).toLowerCase().split(/\s+/).filter(Boolean), out = []; let left = 4000; const walk = (d, n) => { let l; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of l) { if (e.name.startsWith('.') || left-- < 0) continue; const f = path.join(d, e.name); if (want.every(x => e.name.toLowerCase().includes(x))) try { out.push({ name: e.name, file: f, folder: e.isDirectory(), at: fs.statSync(f).mtimeMs, where: path.relative(HOME, d) }); } catch { /* gone */ } if (e.isDirectory() && n < 5) walk(f, n + 1); } };
  for (const d of Object.values(HERE)) walk(d, 0); return out.filter(x => want.length || !x.folder).sort((a, b) => b.at - a.at).slice(0, max).map(x => ({ ...x, icon: themed(kindOf(x.name, x.folder)) }));
}
const kindOf = (n, dir) => dir ? 'folder' : /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(n) ? 'image-x-generic' : /\.(zip|7z|rar|tar|t?gz|t?xz|bz2|zst)$/i.test(n) ? 'package-x-generic' : /\.(exe|msi|deb|appimage|sh|run|bat)$/i.test(n) ? 'application-x-executable' : 'text-x-generic', themed = n => picture(path.join(HOME, '.local/share/icons/TheOpenAir/scalable/places', n + '.svg'));
function desktop() {
  pictures.forEach((_v, k) => { if (k.includes('icons/TheOpenAir')) pictures.delete(k); }); fs.mkdirSync(HERE.desktop, { recursive: true }); const full = (() => { try { return fs.readdirSync(path.join(HOME, '.local/share/Trash/files')).length > 0; } catch { return false; } })();
  const own = fs.readdirSync(HERE.desktop, { withFileTypes: true }).filter(e => !e.name.startsWith('.')).slice(0, 60).map(e => { const f = path.join(HERE.desktop, e.name), dir = (() => { try { return fs.statSync(f).isDirectory(); } catch { return false; } })(); if (e.name.endsWith('.desktop')) { const p = P.entry(f, e.name); if (p && p.exec) return { key: f, name: p.name, icon: picture(P.icon(p.icon)) || themed('application-x-executable') }; } if (e.name.endsWith('.lnk') && fs.existsSync(path.join(HERE.desktop, e.name.replace(/\.lnk$/, '.desktop')))) return null; return { key: f, name: e.name, icon: themed(kindOf(e.name, dir)) }; }).filter(Boolean);
  return [{ key: 'home', name: 'My files', icon: themed('user-home') }, { key: 'downloads', name: 'Downloads', icon: themed('folder-download') }, { key: 'hub', name: 'Hub', icon: picture(LOGO) }, ...own, { key: 'trash', name: 'Bin', icon: themed(full ? 'user-trash-full' : 'user-trash') }];
}
async function openFile(f) { f = path.resolve(String(f)); if (!f.startsWith(HOME + path.sep)) throw new Error('Not allowed'); if (f.endsWith('.desktop')) { const p = P.entry(f, path.basename(f)); if (p?.exec) return void await P.start(p); } if (/\.(exe|msi|deb|appimage|sh|run|bat|cmd|rpm|dmg|pkg|apk|snap|flatpakref|zip|7z|rar|tar|t?gz|t?xz|t?bz2|zst)$/i.test(f)) return o.opener(f); const e = await shell.openPath(f); if (e) return o.opener(f); }
const thunar = p => o.run('sh', ['-c', 'thunar "$1" >/dev/null 2>&1 &', 'sh', p]);
module.exports = {
  windows, items, programs, find, desktop, openFile, picture, nameOf, HERE, HEX,
  icon: n => themed(n), folder: d => { fs.mkdirSync(d, { recursive: true }); return thunar(d); }, trash: () => thunar('trash:///'),
  open: async k => { if (k.startsWith('prog:')) { const p = P.get(k.slice(5)); if (!p) throw new Error('That program is not here any more.'); await P.start(p); } else if (!k.startsWith('win:')) return o.openApp(k); },
  mine: (id, slug) => own.set(id, slug), gone: id => own.delete(id), apps: f => { known = f; },
  start(x) {
    o = x; let t; const go = () => { const p = spawn('stdbuf', ['-oL', 'xprop', '-root', '-spy', '_NET_CLIENT_LIST', '_NET_ACTIVE_WINDOW']); p.on('error', () => {}); p.stdout.on('data', () => { clearTimeout(t); t = setTimeout(o.changed, 90); }); p.on('exit', () => setTimeout(go, 2000)); }; go();
    for (const d of [HERE.desktop, HERE.downloads, HERE.files]) fs.mkdirSync(d, { recursive: true }); let u; try { fs.watch(HERE.desktop, () => { clearTimeout(u); u = setTimeout(o.desk, 400); }); } catch { /* no watching */ }
  },
};
