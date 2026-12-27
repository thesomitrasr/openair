// The TheOpenAir desktop shell: shows one app's own web files in its own window, on Windows, Linux and Mac.
// It opens nothing from the internet. Own work of Timidlly.
import { app, BrowserWindow, dialog, ipcMain, nativeTheme, powerSaveBlocker, shell, Menu, session } from 'electron';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { randomBytes } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { mcp, localHost, readBody } from './mcp-server.mjs';
import { aiInfo, aiRun, hubPage, startHub } from './hub-ai.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, 'dist');
const about = JSON.parse(fs.readFileSync(path.join(root, 'openair.app.json'), 'utf8'));
const shared = process.env.OPENAIR_HOME || path.join(os.homedir(), 'TheOpenAir');
const key = randomBytes(24).toString('hex');                      // this run only, for the page's own media links
app.setName(about.name); app.setAppUserModelId('com.timidlly.openair.' + about.slug); app.setPath('userData', process.env.OPENAIR_DATA || path.join(app.getPath('appData'), 'openair-' + about.slug));
app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
// Chromium's own downloads stay off. An app marked offline reaches nothing but this computer.
app.commandLine.appendSwitch('host-resolver-rules', about.offline ? 'MAP * ~NOTFOUND, EXCLUDE 127.0.0.1' : 'MAP *.gvt1.com ~NOTFOUND');
if (about.offline) app.commandLine.appendSwitch('no-proxy-server'); // with a proxy, the rule above would not be asked
if (!app.requestSingleInstanceLock()) app.exit(0);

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

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', avif: 'image/avif', webp: 'image/webp', ico: 'image/x-icon', woff2: 'font/woff2', wasm: 'application/wasm', txt: 'text/plain; charset=utf-8', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac' };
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
const [W, H] = (process.env.OPENAIR_SIZE || '1180x820').split('x').map(Number), place = path.join(app.getPath('userData'), 'window.json');
let win, waiting = [], ready = false, lastFolder = '';
const given = new Set(); // files the person opened: by double-click, "Open with", or dropped on the icon. The page can read these and no others.
const filesIn = argv => argv.slice(app.isPackaged ? 1 : 2).filter(a => !a.startsWith('-')).map(a => { try { return a.startsWith('file://') ? fileURLToPath(a) : path.resolve(a); } catch { return ''; } }).filter(a => { try { return fs.statSync(a).isFile(); } catch { return false; } });
function openPaths(list) { if (!list.length) return; list.forEach(f => given.add(f)); lastFolder = path.dirname(list[0]); if (ready) win.webContents.send('open', list); else waiting.push(...list); }
function front() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
app.on('second-instance', (_, argv) => { front(); openPaths(filesIn(argv)); });
app.on('open-file', (e, f) => { e.preventDefault(); front(); openPaths([f]); });
app.on('window-all-closed', () => app.quit());
const ours = (e) => { if (!win || e.sender !== win.webContents || new URL(e.senderFrame.url).origin !== home) throw new Error('Only this app\'s own window.'); };
ipcMain.handle('ready', e => { ours(e); ready = true; const l = waiting.splice(0); if (l.length) win.webContents.send('open', l); });
const FILTERS = { docx: 'Word document', xlsx: 'Excel workbook', pptx: 'PowerPoint slides', pdf: 'PDF', csv: 'Plain table', txt: 'Plain text', html: 'Web page', md: 'Markdown' };
ipcMain.handle('read', (e, f) => { ours(e); if (!given.has(f)) throw new Error('That file was not opened by you.'); if (fs.statSync(f).size > 1.5e9) throw new Error('This file is too big to open here.'); return { name: path.basename(f), path: f, bytes: fs.readFileSync(f), locked: (() => { try { fs.accessSync(f, fs.constants.W_OK); return false; } catch { return true; } })() }; });
ipcMain.handle('dropped', (e, f) => { ours(e); given.add(f); return f; }); // the path comes from a file the person dropped: see preload.cjs
ipcMain.handle('open-dialog', async e => { ours(e); const r = await dialog.showOpenDialog(win, { defaultPath: lastFolder || app.getPath('documents'), properties: ['openFile', 'multiSelections'], filters: [{ name: 'Documents, workbooks and slides', extensions: ['docx', 'docm', 'dotx', 'xlsx', 'xlsm', 'csv', 'tsv', 'pptx', 'ppsx', 'txt', 'md', 'html'] }, { name: 'All files', extensions: ['*'] }] }); if (r.canceled) return []; r.filePaths.forEach(f => given.add(f)); lastFolder = path.dirname(r.filePaths[0]); return r.filePaths; });
// Writes to the side first, so a crash in the middle never leaves half a file. The first time a file is changed, what it held before is kept aside.
const kept = new Set(), aside = () => path.join(app.getPath('userData'), 'before');
function keepBefore(f) { if (kept.has(f) || !fs.existsSync(f)) return; const d = aside(); fs.mkdirSync(d, { recursive: true }); const t = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-'); fs.copyFileSync(f, path.join(d, t + ' ' + path.basename(f))); kept.add(f); const l = fs.readdirSync(d).sort(); for (const x of l.slice(0, Math.max(0, l.length - 60))) fs.rmSync(path.join(d, x), { force: true }); }
function write(f, bytes) { const tmp = f + '.part'; try { fs.writeFileSync(tmp, Buffer.from(bytes)); fs.renameSync(tmp, f); } catch (x) { fs.rmSync(tmp, { force: true }); throw new Error(/EBUSY|EPERM|EACCES/.test(x.code || '') ? 'Windows does not let me change this file now. It may be open in another program, or not yours to change. Use "Save as" to keep your work.' : /ENOSPC/.test(x.code || '') ? 'The disk is full.' : x.message); } }
ipcMain.handle('write', (e, f, bytes) => { ours(e); if (!given.has(f)) throw new Error('That file was not opened by you.'); keepBefore(f); write(f, bytes); return path.basename(f); });
ipcMain.handle('save-as', async (e, name, bytes) => {
  ours(e); const ext = path.extname(name).slice(1), dir = lastFolder && fs.existsSync(lastFolder) ? lastFolder : app.getPath('documents');
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(dir, freeName(dir, path.basename(name))), filters: [{ name: FILTERS[ext] || ext.toUpperCase(), extensions: [ext] }] });
  if (r.canceled || !r.filePath) return null; const f = path.extname(r.filePath).toLowerCase() === '.' + ext ? r.filePath : r.filePath + '.' + ext; if (f !== r.filePath && fs.existsSync(f)) throw new Error('There is already a file called ' + path.basename(f) + '.'); keepBefore(f); write(f, bytes); given.add(f); lastFolder = path.dirname(f); return { path: f, name: path.basename(f) };
});
// Files opened or saved lately, for the start page. Only this list and what the person opens now can be read.
const recentAt = path.join(app.getPath('userData'), 'recent.json'), recent = () => { try { return JSON.parse(fs.readFileSync(recentAt, 'utf8')).filter(r => typeof r.path === 'string'); } catch { return []; } };
ipcMain.handle('recent', e => { ours(e); return recent().filter(r => fs.existsSync(r.path)).slice(0, 24).map(r => { given.add(r.path); return { ...r, name: path.basename(r.path), folder: path.basename(path.dirname(r.path)) }; }); });
ipcMain.handle('remember', (e, f, off) => { ours(e); if (!given.has(f)) return; const l = recent().filter(r => r.path !== f); if (!off) l.unshift({ path: f, when: Date.now() }); fs.writeFileSync(recentAt, JSON.stringify(l.slice(0, 40)), { mode: 0o600 }); });
ipcMain.handle('before-folder', e => { ours(e); fs.mkdirSync(aside(), { recursive: true }); return shell.openPath(aside()); });
ipcMain.handle('pdf', async e => { ours(e); return win.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, margins: { top: 0, bottom: 0, left: 0, right: 0 }, generateDocumentOutline: false }); });
ipcMain.handle('print', e => { ours(e); return new Promise(ok => win.webContents.print({ printBackground: true, margins: { marginType: 'none' } }, (done, why) => ok(done || why))); });
ipcMain.handle('full', (e, on) => { ours(e); win.setFullScreen(!!on); });
ipcMain.handle('awake', (e, on) => { ours(e); if (on && awake === null) awake = powerSaveBlocker.start('prevent-display-sleep'); else if (!on && awake !== null) { powerSaveBlocker.stop(awake); awake = null; } });
let awake = null, unsaved = false, leaving = false; ipcMain.on('unsaved', (e, on) => { ours(e); unsaved = !!on; }); ipcMain.on('leave', e => { ours(e); leaving = true; win.close(); });
ipcMain.handle('agent', e => { ours(e); return { address: home + '/mcp', key: agentKey() }; });

// The person's AI model lives in TheOpenAir Hub on this computer. This program asks the Hub, the page itself still reaches nothing outside.
const thinking = new Map();
ipcMain.handle('ai-info', e => { ours(e); return aiInfo(about.slug); });
ipcMain.handle('ai', async (e, id, o) => { ours(e); const c = new AbortController(); thinking.set(id, c); try { return { text: await aiRun(about.slug, o, t => { if (!e.sender.isDestroyed()) e.sender.send('ai-piece', id, t); }, c.signal) }; } finally { thinking.delete(id); } });
ipcMain.on('ai-stop', (e, id) => { ours(e); thinking.get(id)?.abort(); });
ipcMain.handle('open-hub', async e => { ours(e); if (startHub()) return true; if (await hubPage()) { await shell.openExternal(await hubPage()); return true; } return false; });

let home = '';
app.whenReady().then(async () => { // not awaited: Electron is ready only after this file has loaded
answer = mcp({ name: 'openair-' + about.slug, title: about.name, version: about.version, token: agentKey(), tools, instructions: about.about });
const listen = p => new Promise((ok, no) => { server.once('error', no); server.listen(p, '127.0.0.1', () => { server.off('error', no); ok(server.address().port); }); });
// 100 above the Hub's port for this app, so both can run. The same number each time, because the browser keeps your saved things by address.
const port = await listen(+process.env.OPENAIR_PORT || about.port + 100).catch(() => listen(0));
home = `http://127.0.0.1:${port}`;
fs.writeFileSync(path.join(app.getPath('userData'), 'address'), home + '/mcp');   // so the Hub finds it
await session.defaultSession.cookies.set({ url: home, name: 'oakey', value: key, httpOnly: true, sameSite: 'strict' });
if (about.offline) session.defaultSession.webRequest.onBeforeRequest((d, ok) => ok({ cancel: !/^(blob|data|devtools|chrome-extension):/.test(d.url) && new URL(d.url).origin !== home }));
// Windows and Mac check spelling themselves. On Linux a word list would have to be downloaded, so it stays off there.
const spell = process.platform !== 'linux'; session.defaultSession.setSpellCheckerEnabled(spell); if (process.platform === 'win32') { const l = session.defaultSession.availableSpellCheckerLanguages, want = [...new Set([...app.getPreferredSystemLanguages(), 'en-GB', 'en-US'])].filter(x => l.includes(x)).slice(0, 3); session.defaultSession.setSpellCheckerLanguages(want); } else if (!spell) { session.defaultSession.setSpellCheckerLanguages([]); } if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerDictionaryDownloadURL(home + '/none/');
session.defaultSession.setPermissionRequestHandler((wc, perm, ok) => ok(wc === win?.webContents && ['fullscreen', 'clipboard-sanitized-write', 'clipboard-read'].includes(perm)));
Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
openPaths(filesIn(process.argv));
let at = {}; try { at = JSON.parse(fs.readFileSync(place, 'utf8')); } catch {}
win = new BrowserWindow({ width: at.width || W, height: at.height || H, minWidth: 360, minHeight: 420, title: about.name, icon: path.join(root, 'icon-512.png'), backgroundColor: nativeTheme.shouldUseDarkColors ? '#071814' : '#F4F6F5', autoHideMenuBar: true, webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, spellcheck: spell, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required' } });
win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== home) e.preventDefault(); });
win.on('close', e => { if (unsaved && !leaving) { e.preventDefault(); win.webContents.send('closing'); return; } try { const [width, height] = win.getNormalBounds ? [win.getNormalBounds().width, win.getNormalBounds().height] : win.getSize(); fs.writeFileSync(place, JSON.stringify({ width, height, max: win.isMaximized() })); } catch {} });
win.on('enter-full-screen', () => win.webContents.send('full', true)); win.on('leave-full-screen', () => win.webContents.send('full', false));
win.webContents.on('context-menu', (_, p) => { if (!p.misspelledWord) return; const m = [...p.dictionarySuggestions.slice(0, 6).map(w => ({ label: w, click: () => win.webContents.replaceMisspelling(w) })), ...(p.dictionarySuggestions.length ? [] : [{ label: 'No suggestions', enabled: false }]), { type: 'separator' }, { label: 'Add to my words', click: () => session.defaultSession.addWordToSpellCheckerDictionary(p.misspelledWord) }]; Menu.buildFromTemplate(m).popup({ window: win }); });
win.webContents.on('did-start-loading', () => { ready = false; }); if (at.max) win.maximize();
await win.loadURL(home + '/');
}).catch(e => { console.error(e); app.exit(1); });
