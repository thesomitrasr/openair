// The TheOpenAir desktop shell: shows one app's own web files in its own window, on Windows, Linux and Mac.
// It opens nothing from the internet. Own work of Timidlly.
import { app, BrowserWindow, ipcMain, shell, Menu, session } from 'electron';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { randomBytes } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { mcp, localHost, readBody } from './mcp-server.mjs';
import { aiInfo, aiRun } from './hub-ai.mjs';
import { books } from './books-files.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, 'dist');
const about = JSON.parse(fs.readFileSync(path.join(root, 'openair.app.json'), 'utf8'));
const shared = process.env.OPENAIR_HOME || path.join(os.homedir(), 'TheOpenAir');
const key = randomBytes(24).toString('hex');                      // this run only, so other programs' pages can't talk to this window's helpers
app.setName(about.name); app.setPath('userData', process.env.OPENAIR_DATA || path.join(app.getPath('appData'), 'openair-' + about.slug));
app.commandLine.appendSwitch('lang', 'en-GB'); // dates as day, month, year
app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
// Chromium's own downloads stay off. An app marked offline reaches nothing but this computer.
if (about.offline) app.commandLine.appendSwitch('no-proxy-server'); // or a proxy would look names up itself
app.commandLine.appendSwitch('host-resolver-rules', about.offline ? 'MAP * ~NOTFOUND, EXCLUDE 127.0.0.1' : 'MAP *.gvt1.com ~NOTFOUND');
if (!app.requestSingleInstanceLock()) app.quit();

// ---------- the assistant's key: made once, readable by this user only
function agentKey() {
  const f = path.join(app.getPath('userData'), 'agent-key'); fs.mkdirSync(path.dirname(f), { recursive: true });
  try { const k = fs.readFileSync(f, 'utf8').trim(); if (k.length >= 32) return k; } catch {}
  const k = randomBytes(32).toString('hex'); fs.writeFileSync(f, k, { mode: 0o600 }); return k;
}
const CONTROL = [
  ['look', 'What is on the screen of this app, by number.', {}, [], true],
  ['tap', 'Tap an element by its number from look.', { element: { type: 'number' } }, ['element']],
  ['type_text', 'Type into a field by its number from look.', { element: { type: 'number' }, text: { type: 'string' }, add: { type: 'boolean' }, enter: { type: 'boolean' } }, ['element', 'text']],
  ['choose', 'Pick an option in a choice.', { element: { type: 'number' }, option: { type: 'string' } }, ['element', 'option']],
  ['scroll', 'Scroll up or down.', { direction: { type: 'string', enum: ['up', 'down'] } }, ['direction']],
  ['press_key', 'Press a key, such as Escape or Ctrl+S.', { key: { type: 'string' } }, ['key']]
].map(([name, description, properties, required, ro]) => ({ name, description, inputSchema: { type: 'object', properties, required }, annotations: { readOnlyHint: !!ro, destructiveHint: false }, control: true }));

// ---------- the bridge between the assistant and the page (same messages as the Hub)
const pages = new Set(), calls = new Map(); let callId = 0;
function ask(tool, args, control, title) {
  if (!pages.size) throw new Error(about.name + ' has no open window.');
  return new Promise((ok, no) => {
    const id = String(++callId), t = setTimeout(() => { calls.delete(id); no(new Error('The app did not answer in time.')); }, 120000);
    calls.set(id, { ok, no, t, taken: false });
    for (const p of pages) p.write(`event: call\ndata: ${JSON.stringify({ id, tool, args, control, title })}\n\n`);
  });
}
const tools = () => [...about.tools.map(t => ({ ...t, run: a => ask(t.name, a, false, t.name.replace(/_/g, ' ')) })), ...CONTROL.map(({ control, ...t }) => ({ ...t, run: a => ask(t.name, a, true) })),
  { name: 'screenshot', description: 'A picture of the app\'s window.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true, destructiveHint: false }, run: async () => ({ text: 'The window now.', image: { data: (await win.webContents.capturePage()).resize({ width: 1024 }).toPNG().toString('base64'), mimeType: 'image/png' } }) }];

const inside = (dir, name) => { const f = path.join(dir, path.basename(String(name || ''))); if (!path.basename(String(name || '')) || /^\./.test(path.basename(f))) throw new Error('That is not a file name.'); return f; };
function freeName(dir, name) { const e = path.extname(name), b = path.basename(name, e); let n = name, i = 2; while (fs.existsSync(path.join(dir, n))) n = `${b} ${i++}${e}`; return n; }
function save(name, bytes) { fs.mkdirSync(shared, { recursive: true }); const n = freeName(shared, path.basename(inside(shared, name))); fs.writeFileSync(path.join(shared, n), bytes, { flag: 'wx' }); return n; }

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', avif: 'image/avif', webp: 'image/webp', ico: 'image/x-icon', woff2: 'font/woff2', wasm: 'application/wasm', txt: 'text/plain; charset=utf-8', pdf: 'application/pdf' };
const type = f => TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream';
function sendFile(req, res, f, extra = {}) {
  let st; try { st = fs.statSync(f); } catch { res.writeHead(404); return res.end('Not here.'); }
  if (!st.isFile()) { res.writeHead(404); return res.end(); }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''), h = { 'Content-Type': type(f), 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff', ...extra };
  let a = 0, b = st.size - 1, code = 200;
  if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, st.size - m[2]); if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); } code = 206; h['Content-Range'] = `bytes ${a}-${b}/${st.size}`; }
  h['Content-Length'] = st.size ? b - a + 1 : 0; res.writeHead(code, h); if (req.method === 'HEAD' || !st.size) return res.end();
  const s = fs.createReadStream(f, { start: a, end: b }); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res);
}

let answer;
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname), json = (o, c = 200) => { res.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  try {
    if (!localHost(req.headers.host)) { res.writeHead(403); return res.end(); }
    if (p === '/mcp') return await answer(req, res);
    if (p.startsWith('/__openair/')) {
      const site = req.headers['sec-fetch-site']; if (site && site !== 'same-origin' || !new RegExp('(^|; )oakey=' + key).test(req.headers.cookie || '')) { res.writeHead(403); return res.end('Only this app\'s own window.'); }
      const what = p.slice(11);
      if (what === 'hello') return json({ app: about.slug, shell: true });
      if (what === 'events') { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }); res.write(': hello\n\n'); pages.add(res); req.on('close', () => pages.delete(res)); return; }
      if (what === 'apps') return json([]);
      if (what === 'files' && req.method === 'GET') { fs.mkdirSync(shared, { recursive: true }); return json(fs.readdirSync(shared, { withFileTypes: true }).filter(f => f.isFile() && !f.name.startsWith('.')).map(f => ({ name: f.name, size: fs.statSync(path.join(shared, f.name)).size }))); }
      if (what.startsWith('files/')) { const n = what.slice(6); if (req.method === 'POST') return json({ name: save(n, await readBody(req, 8 * 2 ** 30)) }); return sendFile(req, res, inside(shared, n)); }
      if (req.method === 'POST') {
        const b = JSON.parse((await readBody(req, 64 << 20)).toString() || '{}'), c = calls.get(b.id);
        if (what === 'take') { const yours = !!c && !c.taken; if (c) c.taken = true; return json({ yours }); }
        if (what === 'answer') { if (c) { calls.delete(b.id); clearTimeout(c.t); b.error ? c.no(new Error(b.error)) : c.ok(b.result); } return json({}); }
        if (what === 'stop') { for (const [id, c] of calls) { calls.delete(id); clearTimeout(c.t); c.no(new Error('The person pressed Stop. Stop working and tell them you have stopped.')); } return json({}); }
      }
      return json({ error: 'Not here.' }, 404);
    }
    const f = path.normalize(path.join(root, p === '/' ? 'index.html' : p)); if (!f.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
    const file = fs.existsSync(f) && fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : !path.extname(f) && fs.existsSync(f + '.html') ? f + '.html' : f;
    sendFile(req, res, file, { 'Cache-Control': 'no-cache', ...(about.isolated && { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }) });
  } catch (e) { if (!res.headersSent) json({ error: e.message }, 400); else res.destroy(); }
});

// ---------- the window
const [W, H] = (process.env.OPENAIR_SIZE || '1180x760').split('x').map(Number);
let win, port, waiting = [];
const filesIn = argv => argv.slice(app.isPackaged ? 1 : 2).filter(a => !a.startsWith('-') && fs.existsSync(a) && fs.statSync(a).isFile()).map(a => path.resolve(a));
function openPaths(list) { if (!list.length) return; list.forEach(f => given.add(f)); if (win && !win.webContents.isLoading()) win.webContents.send('open', list); else waiting.push(...list); }
app.on('second-instance', (_, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } openPaths(filesIn(argv)); });
app.on('open-file', (e, f) => { e.preventDefault(); openPaths([f]); });
app.on('window-all-closed', () => app.quit());
ipcMain.handle('save', (_, n, bytes) => save(n, Buffer.from(bytes)));
// ---------- the books: files in Documents, and the page may reach no other file
const kept = books(process.env.OPENAIR_BOOKS || path.join(app.getPath('documents'), about.name));
for (const [name, run] of Object.entries(kept)) ipcMain.handle('books-' + name, (_, ...a) => run(...a));
ipcMain.handle('books-folder', () => { fs.mkdirSync(kept.dir(), { recursive: true }); return shell.openPath(kept.dir()); });
const given = new Set(); ipcMain.handle('read-file', (_, f) => { if (!given.has(f)) throw new Error('That file was not opened with this app.'); return fs.readFileSync(f, 'utf8'); });
ipcMain.handle('pdf', async (_, name, wide) => save(name, await win.webContents.printToPDF({ printBackground: true, landscape: !!wide, pageSize: 'A4', preferCSSPageSize: false, margins: { top: .45, bottom: .45, left: .45, right: .45 } })));
ipcMain.handle('ai-info', () => aiInfo(about.slug)); ipcMain.handle('ai-run', (_, system, prompt) => aiRun(about.slug, { system, prompt }, () => {}, AbortSignal.timeout(180000)));

app.whenReady().then(async () => { // not awaited: Electron is ready only after this file has loaded
answer = mcp({ name: 'openair-' + about.slug, title: about.name, version: about.version, token: agentKey(), tools, instructions: about.about });
const listen = p => new Promise((ok, no) => { server.once('error', no); server.listen(p, '127.0.0.1', () => { server.off('error', no); ok(server.address().port); }); });
port = await listen(about.port + 100).catch(() => listen(0));
const home = `http://127.0.0.1:${port}`;
fs.writeFileSync(path.join(app.getPath('userData'), 'address'), home + '/mcp');   // so the Hub finds it
if (app.isPackaged || process.env.OPENAIR_JOIN) try { // the Hub lists the app, opens it and passes the assistant's work on to it
  const d = path.join(process.env.OPENAIR_CONFIG || path.join(os.homedir(), '.config', 'openair-hub'), 'apps', about.slug); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); fs.copyFileSync(path.join(root, 'icon-192.png'), path.join(d, 'icon.png'));
  const { slug, name, about: text, version, category, opens } = about; fs.writeFileSync(path.join(d, 'openair.app.json'), JSON.stringify({ slug, name, about: text, version, category, opens, icon: 'icon.png', run: [process.env.APPIMAGE || process.execPath, ...(app.isPackaged ? [] : [app.getAppPath()])], mcp: { url: home + '/mcp', tokenFile: path.join(app.getPath('userData'), 'agent-key') } }, null, 1));
} catch (e) { console.error('The Hub was not told: ' + e.message); }
await session.defaultSession.cookies.set({ url: home, name: 'oakey', value: key, httpOnly: true, sameSite: 'strict' });
session.defaultSession.setSpellCheckerEnabled(false); if (process.platform !== 'darwin') { session.defaultSession.setSpellCheckerLanguages([]); session.defaultSession.setSpellCheckerDictionaryDownloadURL(home + '/none/'); }
session.defaultSession.setPermissionRequestHandler((_, perm, ok) => ok(perm === 'clipboard-sanitized-write'));
Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
waiting.push(...filesIn(process.argv));
win = new BrowserWindow({ width: W, height: H, minWidth: 360, minHeight: 420, title: about.name, icon: path.join(root, 'icon-512.png'), backgroundColor: '#ffffff', show: false, autoHideMenuBar: true, webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, spellcheck: false, nodeIntegration: false } });
win.once('ready-to-show', () => win.show()); // the window's own color also fills the edges of printed paper, so it is white
win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== home) e.preventDefault(); });
win.webContents.on('did-finish-load', () => { if (waiting.length) win.webContents.send('open', waiting.splice(0)); });
win.webContents.session.on('will-download', (_, item) => { fs.mkdirSync(shared, { recursive: true }); item.setSavePath(path.join(shared, freeName(shared, path.basename(item.getFilename())))); });
await win.loadURL(home + '/');
}).catch(e => { console.error(e); app.exit(1); });
