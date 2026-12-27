// The Windows app of TheOpenAir Voice: runs the app's own server and shows it in its own window. Own work of Timidlly.
import { app, BrowserWindow, dialog, Menu, nativeTheme, session, shell } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), about = JSON.parse(fs.readFileSync(path.join(root, 'openair.app.json'), 'utf8'));
const data = process.env.OPENAIR_VOICE_HOME || path.join(os.homedir(), '.openair', 'voice'), home = about.url, icon = path.join(root, 'openair/brand/png/openair-icon-512.png');
app.setName(about.name); app.setAppUserModelId('com.timidlly.openair.voice'); fs.mkdirSync(data, { recursive: true }); app.setPath('userData', path.join(data, 'window'));
app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
if (!app.requestSingleInstanceLock()) app.exit(0);

let win, server, leaving = false, said = '';
/** Shows the Hub this app, so that the assistant can use it. */
function tellHub() {
  const to = path.join(process.env.OPENAIR_CONFIG || path.join(os.homedir(), '.config/openair-hub'), 'apps/voice'); fs.mkdirSync(to, { recursive: true });
  fs.copyFileSync(path.join(root, 'openair/brand/openair-icon.svg'), path.join(to, 'icon.svg')); fs.writeFileSync(path.join(to, 'openair.app.json'), JSON.stringify({ ...about, icon: 'icon.svg' }, null, 2));
}
const ends = () => { leaving = true; server?.stdin.end(); server?.kill(); };
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit()); app.on('will-quit', ends);
const trouble = why => { if (leaving) return; dialog.showErrorBox(about.name + ' can\'t start', why + '\n\nIf it goes on, tell us at github.com/thesomitrasr/openair/issues, with a picture of this window.'); app.quit(); };

app.whenReady().then(async () => {
  const s = session.defaultSession, mine = url => { try { return new URL(url).origin === home; } catch { return false; } }, may = ['media', 'clipboard-sanitized-write'];
  s.setPermissionRequestHandler((_, what, ok, d) => ok(may.includes(what) && mine(d.requestingUrl) && !d.mediaTypes?.includes('video'))); s.setPermissionCheckHandler((_, what, from) => may.includes(what) && mine(from)); s.setSpellCheckerEnabled(false);
  Menu.setApplicationMenu(null);
  server = spawn(process.execPath, [path.join(root, 'server.mjs')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', OPENAIR_VOICE_HOME: data, OPENAIR_VOICE_WITH_WINDOW: '1' }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  await new Promise((yes, no) => { server.stdout.once('data', yes); server.stderr.on('data', d => { said = (said + d).slice(-600); }); server.on('error', no); server.on('exit', () => { no(new Error(said || 'It stopped.')); trouble(said || 'The app stopped.'); }); });
  tellHub();
  win = new BrowserWindow({ width: 760, height: 860, minWidth: 340, minHeight: 480, title: about.name, icon, backgroundColor: nativeTheme.shouldUseDarkColors ? '#071814' : '#F4F6F5', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (mine(url)) win.loadURL(url); else if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!mine(url)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  await win.loadURL(home + '/');
}).catch(e => trouble(e.message));
