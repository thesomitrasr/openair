// The Windows app of TheOpenAir Meet: starts the server on this computer and shows it in its own window.
// Or it opens a Meet server elsewhere, when its address is in the settings. Own work of Timidlly.
import { app, BrowserWindow, clipboard, desktopCapturer, dialog, ipcMain, Menu, nativeTheme, safeStorage, session, shell } from 'electron';
import { X509Certificate } from 'node:crypto';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { homeAddress, secrets, start } from './services.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..'), about = JSON.parse(fs.readFileSync(path.join(root, 'openair.app.json'), 'utf8'));
const data = process.env.OPENAIR_DATA || path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'TheOpenAir', 'Meet'), icon = path.join(root, 'openair/brand/png/openair-icon-512.png');
app.setName(about.name); app.setAppUserModelId('com.timidlly.openair.meet'); fs.mkdirSync(data, { recursive: true }); app.setPath('userData', path.join(data, 'window'));
app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
if (!app.requestSingleInstanceLock()) app.exit(0);

// ---------- what the person chose. The keys are locked with Windows' own data protection.
const file = path.join(data, 'settings.json'), read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
const lock = t => t ? safeStorage.encryptString(t).toString('base64') : '', open = t => { try { return t ? safeStorage.decryptString(Buffer.from(t, 'base64')) : ''; } catch { return ''; } };
const GROQ = 'https://api.groq.com/openai/v1';
function choices() {
  const s = read(), key = open(s.speechKey);
  const speech = s.captions === 'groq' && key ? { url: GROQ, key, model: 'whisper-large-v3-turbo' } : s.captions === 'other' && s.speechUrl ? { url: s.speechUrl, key, model: s.speechModel } : {};
  return { wifi: !!s.wifi, speech, ai: s.captions === 'groq' && key && s.groqTranslates ? { url: GROQ, key, model: 'openai/gpt-oss-120b' } : {} };
}
const address = t => { const u = new URL(/^https?:\/\//.test(t) ? t : 'https://' + t); if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) throw new Error('The address must start with https://, because browsers allow a camera only there.'); return u.origin; };

let win, options, running, home = '', leaving = false;
const page = name => path.join(here, name), dark = () => nativeTheme.shouldUseDarkColors ? '#071814' : '#F4F6F5';
const goto = p => { if (home) win.loadURL(home + p); };

/** What shows the Hub this app, so that the assistant can use it. The Hub reads the key from the person's own folder. */
function tellHub() {
  const keyFile = path.join(os.homedir(), '.openair/meet/key'), folder = path.join(process.env.OPENAIR_CONFIG || path.join(os.homedir(), '.config/openair-hub'), 'apps/meet');
  for (const f of [path.dirname(keyFile), folder]) fs.mkdirSync(f, { recursive: true });
  fs.writeFileSync(keyFile, secrets(data).token, { mode: 0o600 }); fs.copyFileSync(path.join(root, 'openair/brand/openair-icon.svg'), path.join(folder, 'icon.svg'));
  fs.writeFileSync(path.join(folder, 'openair.app.json'), JSON.stringify({ ...about, icon: 'icon.svg', mcp: { url: about.mcp.url, tokenFile: '~/.openair/meet/key' } }, null, 2));
}
function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Meet', submenu: [
      { label: 'Home', accelerator: 'Alt+Home', click: () => goto('/') }, { label: 'Settings', accelerator: 'Ctrl+,', click: settings },
      { label: 'Open in my browser', enabled: !!home, click: () => shell.openExternal(home) },
      { label: 'Copy the address for phones on this Wi-Fi', visible: !!running?.wifi, click: () => clipboard.writeText(home) },
      { type: 'separator' }, { label: 'Quit', role: 'quit' }] },
    { label: 'Edit', role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] },
  ]));
}
function settings() {
  if (options) return options.focus();
  options = new BrowserWindow({ width: 620, height: 760, parent: win, title: 'Settings', icon, backgroundColor: dark(), autoHideMenuBar: true, webPreferences: { preload: page('preload.cjs'), sandbox: true, contextIsolation: true } });
  options.removeMenu(); options.loadFile(page('settings.html')); options.on('closed', () => { options = null; });
}
const ours = e => { if (!options || e.sender !== options.webContents) throw new Error('Only the settings window.'); };
ipcMain.handle('settings', e => { ours(e); const { speechKey, ...s } = read(); return { ...s, hasKey: !!open(speechKey), address: homeAddress(), version: about.version }; });
ipcMain.handle('save', async (e, n) => {
  ours(e); const old = read(), keep = n.captions === old.captions && old.speechKey;
  const s = { wifi: !!n.wifi, server: n.server?.trim() ? address(n.server.trim()) : '', captions: ['groq', 'other'].includes(n.captions) ? n.captions : '', groqTranslates: !!n.groqTranslates, speechUrl: '', speechModel: '' };
  if (s.captions && (n.key?.trim() || keep) && !safeStorage.isEncryptionAvailable()) throw new Error('Windows can\'t protect the key right now, so it was not saved.');
  s.speechKey = s.captions ? n.key?.trim() ? lock(n.key.trim()) : keep || '' : '';
  if (s.captions === 'other') { const u = new URL(n.speechUrl); if (!/^https?:$/.test(u.protocol)) throw new Error('The address of the speech service must start with https://.'); s.speechUrl = u.href.replace(/\/+$/, ''); s.speechModel = String(n.speechModel || '').trim(); }
  if (s.captions === 'groq' && !s.speechKey) throw new Error('Paste your Groq key first.');
  if (s.captions && process.platform === 'win32' && !fs.existsSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32/msvcp140_1.dll'))) throw new Error('Captions need the free Visual C++ Redistributable (x64) from Microsoft. Get it from learn.microsoft.com, install it, then save again.');
  fs.writeFileSync(file, JSON.stringify(s, null, 2), { mode: 0o600 });
  setTimeout(async () => { leaving = true; await running?.stop(); app.relaunch(); app.exit(0); }, 300);
});
ipcMain.handle('link', (e, name) => { ours(e); const to = { groq: 'https://console.groq.com/keys' }[name]; if (to) shell.openExternal(to); });

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', async e => { if (leaving) return; e.preventDefault(); leaving = true; await running?.stop(); app.exit(0); });

/** Sharing the screen: the person picks what to show from a list. */
async function pickScreen(_, answer) {
  const list = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 48, height: 32 } }); let done = false;
  const pick = s => { if (done) return; done = true; s ? answer({ video: s }) : answer(null); };
  Menu.buildFromTemplate([{ label: 'What do you want to show?', enabled: false }, { type: 'separator' }, ...list.filter(s => s.name !== win.getTitle()).map(s => ({ label: s.name.slice(0, 60), icon: s.thumbnail.isEmpty() ? undefined : s.thumbnail, click: () => pick(s) }))]).popup({ window: win, callback: () => setTimeout(() => { try { pick(null); } catch { /* the page has gone on */ } }, 200) });
}
const ALLOWED = ['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write', 'notifications', 'speaker-selection', 'wake-lock', 'screen-wake-lock', 'keyboardLock'];
app.whenReady().then(async () => {
  const s = session.defaultSession, mine = url => { try { return !!home && new URL(url).origin === home; } catch { return false; } };
  s.setPermissionRequestHandler((_, what, ok, d) => ok(ALLOWED.includes(what) && mine(d.requestingUrl)));
  s.setPermissionCheckHandler((_, what, from) => ALLOWED.includes(what) && mine(from));
  s.setDisplayMediaRequestHandler((q, ok) => mine(q.securityOrigin) ? pickScreen(q, ok) : ok(null)); s.setSpellCheckerEnabled(false);
  menu();
  win = new BrowserWindow({ width: 1180, height: 820, minWidth: 360, minHeight: 480, title: about.name, icon, backgroundColor: dark(), webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (mine(url)) win.loadURL(url); else if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (home && !mine(url)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  const step = text => win.webContents.executeJavaScript(`document.getElementById('step').textContent=${JSON.stringify(text)}`).catch(() => {});
  await win.loadFile(page('start.html'));
  const elsewhere = read().server;
  if (elsewhere) { home = elsewhere; menu(); return win.loadURL(home).catch(() => trouble(`${home} does not answer. Check the internet, or change the address in the settings.`)); }
  try {
    running = await start({ root, runtime: path.join(process.resourcesPath, 'runtime'), data, options: choices(), step });
    if (running.wifi) { // This computer's own certificate, and no other, counts as good here.
      const print = new X509Certificate(running.cert).fingerprint256;
      s.setCertificateVerifyProc((q, ok) => { let same = false; try { same = q.hostname === running.wifi && new X509Certificate(q.certificate.data).fingerprint256 === print; } catch { /* not a certificate */ } ok(same ? 0 : -3); });
    }
    home = new URL(running.url).origin; tellHub(); menu(); await win.loadURL(running.first);
    running.broke.catch(async e => { if (!leaving) { await running.stop(); trouble(e.message); } });
  } catch (e) { if (!leaving) trouble(e.message); }
}).catch(e => trouble(e.message));

async function trouble(why) {
  const { response } = await dialog.showMessageBox({ type: 'error', title: about.name, message: 'TheOpenAir Meet can\'t start.', detail: `${why}\n\nIf it goes on, send a picture of this window and the file log.txt to Claude.`, buttons: ['Try again', 'Settings', 'Show log.txt', 'Quit'], cancelId: 3, noLink: true });
  if (response === 0) { leaving = true; await running?.stop(); app.relaunch(); app.exit(0); } else if (response === 1) settings(); else if (response === 2) { shell.showItemInFolder(path.join(data, 'log.txt')); } else app.quit();
}
