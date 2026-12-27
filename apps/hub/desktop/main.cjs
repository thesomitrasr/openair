// TheOpenAir Hub as a program with its own window: runs hub.mjs beside it, and opens the family's web apps in windows of their own. Own work of Timidlly.
const { app, BrowserWindow, Tray, Menu, shell, dialog, nativeImage } = require('electron'); const { spawn } = require('node:child_process'); const path = require('node:path'), http = require('node:http'), fs = require('node:fs'), { homedir } = require('node:os');
const PORT = +(process.env.OPENAIR_PORT || 8770), HUB = `http://127.0.0.1:${PORT}/`, ROOT = fs.existsSync(path.join(__dirname, '../hub.mjs')) ? path.join(__dirname, '..') : path.join(process.resourcesPath, 'hub'), ICON = path.join(ROOT, 'public/hub-512.png'), CONF = process.env.OPENAIR_CONFIG || path.join(homedir(), '.config', 'openair-hub');
app.setName('TheOpenAir Hub'); app.setAppUserModelId('com.timidlly.openair.hub'); app.setPath('userData', process.env.OA_DATA || path.join(app.getPath('appData'), 'theopenair-hub'));
if (!app.requestSingleInstanceLock()) app.exit(0);
app.on('session-created', s => { s.setSpellCheckerEnabled(false); s.setSpellCheckerDictionaryDownloadURL('http://127.0.0.1:9/'); s.setPermissionRequestHandler((w, _p, yes) => yes(local(w.getURL()))); });
let home, tray, hub, leaving = false; const apps = new Map();
const local = u => { try { return /^(127\.0\.0\.1|localhost)$/.test(new URL(u).hostname); } catch { return false; } };
const web = { sandbox: true, contextIsolation: true, spellcheck: false };
function guard(w) { // our own apps stay in our windows, and the rest of the web goes to the person's browser
  w.webContents.setWindowOpenHandler(({ url, frameName }) => { if (local(url)) openApp(url, frameName); else if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (local(url)) return; e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); });
}
function openApp(url, name) {
  name ||= new URL(url).port; const old = apps.get(name); if (old && !old.isDestroyed()) { old.loadURL(url); if (old.isMinimized()) old.restore(); old.show(); old.focus(); return; }
  const w = new BrowserWindow({ width: 1180, height: 800, autoHideMenuBar: true, icon: ICON, backgroundColor: '#F4F6F5', webPreferences: web }); apps.set(name, w); w.on('closed', () => apps.delete(name)); guard(w); w.loadURL(url);
}
const up = () => new Promise(r => http.get(HUB + 'hub.js', x => { x.resume(); r(x.statusCode === 200); }).on('error', () => r(false)));
async function start() {
  if (await up()) return true; // it already runs, for example from a terminal
  fs.mkdirSync(CONF, { recursive: true, mode: 0o700 }); const log = fs.openSync(path.join(CONF, 'hub.log'), 'w');
  hub = spawn(process.execPath, [path.join(ROOT, 'hub.mjs')], { stdio: ['ignore', log, log], windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', OPENAIR_OPEN: JSON.stringify([process.execPath, ...(app.isPackaged ? [] : [app.getAppPath()])]) } });
  for (let i = 0; i < 60; i++) { if (await up()) return true; await new Promise(r => setTimeout(r, 250)); } return false;
}
function show() { if (!home || home.isDestroyed()) { home = new BrowserWindow({ width: 1080, height: 780, autoHideMenuBar: true, icon: ICON, title: 'TheOpenAir Hub', backgroundColor: '#F4F6F5', webPreferences: web }); guard(home); home.on('close', e => { if (!leaving && tray) { e.preventDefault(); home.hide(); } }); home.loadURL(HUB); } if (home.isMinimized()) home.restore(); home.show(); home.focus(); }
const asked = argv => argv.slice(1).find(a => /^http:\/\//.test(a) && local(a));
app.on('second-instance', (_e, argv) => { const u = asked(argv); if (u) openApp(u); else show(); }); app.on('activate', show); app.on('window-all-closed', () => { if (!tray) app.quit(); }); app.on('before-quit', () => { leaving = true; }); app.on('quit', () => hub?.kill());
app.whenReady().then(async () => {
  if (!await start()) { dialog.showErrorBox('TheOpenAir Hub can\'t start', `Another program may be using its place (port ${PORT}). Restart the computer and try again.`); return app.quit(); }
  try { tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 32, height: 32 })); const menu = () => tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open the Hub', click: show }, { label: 'Stop my AI', click: () => http.request(HUB + 'api/stop', { method: 'POST' }).end() }, { type: 'separator' }, ...(process.platform === 'linux' ? [] : [{ label: 'Start with the computer', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: i => app.setLoginItemSettings({ openAtLogin: i.checked, args: ['--quiet'] }) }]), { label: 'Quit', click: () => app.quit() }])); tray.setToolTip('TheOpenAir Hub'); menu(); tray.on('click', show); } catch { tray = null; }
  const u = asked(process.argv); if (!process.argv.includes('--quiet')) show(); if (u) openApp(u);
});
