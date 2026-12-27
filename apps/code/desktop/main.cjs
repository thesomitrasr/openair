// TheOpenAir Code as a program of its own for Windows and Linux: starts the editor on this computer and shows it in a window. Own work of Timidlly.
const { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, session, shell } = require('electron');
const { spawn } = require('node:child_process'), { randomBytes } = require('node:crypto'), fs = require('node:fs'), net = require('node:net'), os = require('node:os'), path = require('node:path');
const NAME = 'TheOpenAir Code', SERVER = path.join(__dirname, 'server'), DATA = process.env.OPENAIR_CODE_DATA || path.join(os.homedir(), '.openair-code'), WIN = process.platform === 'win32';
app.setName(NAME); app.setAppUserModelId('com.timidlly.openair.code'); app.setPath('userData', path.join(DATA, 'window'));
app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking'); // the window itself asks nobody on the internet for anything
let server, port, key, quitting = false;
const file = n => path.join(DATA, n), saved = n => { if (!fs.existsSync(file(n))) fs.writeFileSync(file(n), randomBytes(32).toString('base64url'), { mode: 0o600 }); return fs.readFileSync(file(n), 'utf8').trim(); };
const last = { get: () => { try { const p = JSON.parse(fs.readFileSync(file('last.json'), 'utf8')).folder; return fs.statSync(p).isDirectory() ? p : ''; } catch { return ''; } }, set: folder => fs.writeFileSync(file('last.json'), JSON.stringify({ folder })) };
const free = p => new Promise(r => { const s = net.createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))).listen(p, '127.0.0.1'); });
const slash = p => (WIN ? '/' + p.replace(/\\/g, '/') : p), home = () => `http://127.0.0.1:${port}`;
function address(target) { // a folder, or a file in its folder
  const u = new URL(home()); u.searchParams.set('tkn', key); if (!target) { u.searchParams.set('ew', 'true'); return u.href; }
  const dir = fs.statSync(target).isDirectory(), folder = dir ? target : path.dirname(target); last.set(folder); u.searchParams.set('folder', slash(folder));
  if (!dir) u.searchParams.set('payload', JSON.stringify([['openFile', `vscode-remote://127.0.0.1:${port}${encodeURI(slash(target))}`]])); return u.href;
}
const asked = (args, cwd) => { const a = args.slice(app.isPackaged ? 1 : 2).find(x => !x.startsWith('-')); if (!a) return ''; const p = path.resolve(cwd || process.cwd(), a); return fs.existsSync(p) ? p : ''; };
async function start() {
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 }); key = saved('window.key'); const assistant = saved('assistant.key');
  for (port = 8780; port < 8800 && !(await free(port) && await free(port + 15)); port++);
  const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', OPENAIR_CODE_MCP_KEY: assistant, OPENAIR_CODE_MCP_PORT: String(port + 15) };
  server = spawn(process.execPath, [path.join(SERVER, 'out/server-main.js'), '--host', '127.0.0.1', '--port', String(port), '--connection-token-file', file('window.key'), '--accept-server-license-terms', '--server-data-dir', DATA, '--telemetry-level', 'off'], { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = ''; const log = fs.createWriteStream(file('last-start.log')); for (const s of [server.stdout, server.stderr]) s.on('data', d => { said = (said + d).slice(-4000); log.write(d); });
  let gone = false; server.on('exit', c => { gone = true; if (!quitting) { dialog.showErrorBox(NAME, 'The editor stopped (' + c + '). Open it again. What happened is in ' + file('last-start.log')); app.quit(); } });
  for (let i = 0; i < 240 && !gone; i++) { if (await fetch(home() + '/version').then(r => r.ok, () => false)) return; await new Promise(r => setTimeout(r, 250)); }
  if (!gone) throw new Error('The editor did not start. ' + said.slice(-500));
}
/** Shows this app in TheOpenAir Hub, as every TheOpenAir app does when it starts. */
function joinHub() {
  if (!app.isPackaged || process.env.OPENAIR_APPS) return; try {
    const d = path.join(process.env.OPENAIR_CONFIG || path.join(os.homedir(), '.config', 'openair-hub'), 'apps', 'code'); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); fs.copyFileSync(path.join(__dirname, 'icon.png'), path.join(d, 'icon.png'));
    fs.writeFileSync(path.join(d, 'openair.app.json'), JSON.stringify({ slug: 'code', name: NAME, about: 'Write code, run it in the terminal and see what changed.', version: app.getVersion(), category: 'Work', icon: 'icon.png', run: [process.execPath], opens: ['.js', '.ts', '.json', '.html', '.css', '.md', '.py', '.txt'], mcp: { url: `http://127.0.0.1:${port + 15}/mcp`, tokenFile: file('assistant.key') }, basedOn: { name: 'Code - OSS (VS Code)', url: 'https://github.com/microsoft/vscode', license: 'MIT' } }, null, 1));
  } catch (e) { console.error('The Hub was not told: ' + e.message); }
}
function open(target) {
  const dark = nativeTheme.shouldUseDarkColors, w = new BrowserWindow({ width: 1360, height: 860, minWidth: 420, minHeight: 320, title: NAME, icon: path.join(__dirname, 'icon.png'), backgroundColor: dark ? '#071814' : '#F4F6F5', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  if (process.platform !== 'darwin') w.removeMenu();
  const ours = u => { try { return new URL(u).origin === home(); } catch { return false; } };
  w.webContents.setWindowOpenHandler(({ url }) => { if (ours(url)) { open(); BrowserWindow.getAllWindows().at(-1).loadURL(url); } else if (/^(https?|mailto):/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (!ours(url)) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  w.webContents.on('will-prevent-unload', e => { if (dialog.showMessageBoxSync(w, { type: 'question', buttons: ['Close', 'Stay'], defaultId: 1, cancelId: 1, message: 'Close this window?', detail: 'Something in it may not be saved yet.' }) === 0) e.preventDefault(); });
  if (target !== undefined) w.loadURL(address(target)); return w;
}
ipcMain.handle('pick-folder', async e => {
  if (!e.senderFrame || e.senderFrame.parent || new URL(e.senderFrame.url).origin !== home()) return;
  const w = BrowserWindow.fromWebContents(e.sender), r = await dialog.showOpenDialog(w, { title: 'Open a folder', defaultPath: last.get() || os.homedir(), properties: ['openDirectory', 'createDirectory'] }); if (!r.canceled) w.loadURL(address(r.filePaths[0]));
});
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_, args, cwd) => { const t = asked(args, cwd), w = BrowserWindow.getAllWindows()[0]; if (!port) return; if (t || !w) open(t); else { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    const may = (c, what, from) => /^(clipboard-read|clipboard-sanitized-write|fullscreen|pointerLock)$/.test(what) && String(from || c?.getURL() || '').startsWith(home());
    session.defaultSession.setSpellCheckerEnabled(false); // else it fetches word lists from Google
    session.defaultSession.setPermissionRequestHandler((c, what, yes, d) => yes(may(c, what, d.requestingUrl))); session.defaultSession.setPermissionCheckHandler((c, what, from) => may(c, what, from));
    try { await start(); joinHub(); if (!quitting) open(asked(process.argv) || last.get()); } catch (e) { dialog.showErrorBox(NAME, e.message); app.quit(); }
  });
  app.on('activate', () => { if (port && !BrowserWindow.getAllWindows().length) open(last.get()); });
  app.on('window-all-closed', () => app.quit()); app.on('will-quit', () => { quitting = true; server?.kill(); });
}
