// TheOpenAir Social as a program of its own: the app in a window, and beside the clock while posts are planned. Own work of Timidlly.
import { app, BrowserWindow, dialog, Menu, nativeImage, nativeTheme, Notification, session, shell, Tray } from 'electron';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os';
import { start } from '../server.mjs'; import { NAME } from '../name.mjs';
const HERE = import.meta.dirname, ICON = path.join(HERE, '../openair/icons/openair-icon-512.png'), DATA = process.env.OPENAIR_SOCIAL_DATA || path.join(homedir(), '.openair-social');
app.setName(NAME.full); app.setAppUserModelId(NAME.id); app.setPath('userData', path.join(DATA, 'window')); app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
let social, url, win, tray, leaving = false;
const planned = () => social ? social.store.posts({ state: 'scheduled' }).length : 0;
function show() { if (!win || win.isDestroyed()) return open(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function open() {
  const dark = nativeTheme.shouldUseDarkColors; win = new BrowserWindow({ width: 1240, height: 860, minWidth: 360, minHeight: 480, title: NAME.full, icon: ICON, backgroundColor: dark ? '#071814' : '#F4F6F5', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  if (process.platform !== 'darwin') win.removeMenu();
  const ours = u => { try { return new URL(u).origin === new URL(url).origin; } catch { return false; } }, out = u => { if (/^(https?|mailto):/i.test(u)) shell.openExternal(u); };
  win.webContents.setWindowOpenHandler(({ url: u }) => { if (!ours(u)) out(u); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, u) => { if (!ours(u)) { e.preventDefault(); out(u); } });
  win.on('close', e => { // planned posts only go out while the app runs, so it stays beside the clock then
    if (leaving || process.platform === 'darwin' || !planned()) return; e.preventDefault(); win.hide(); beside();
    const told = path.join(DATA, 'window', 'told-about-tray'); if (!existsSync(told) && Notification.isSupported()) { writeFileSync(told, ''); new Notification({ title: NAME.full, body: 'It stays open beside the clock, so your planned posts go out. To stop it, right-click its icon and choose Quit.', icon: ICON }).show(); }
  });
  win.loadURL(url); return win;
}
function beside() {
  if (tray) return; tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 32, height: 32 })); tray.setToolTip(NAME.full); tray.on('click', show);
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open', click: show }, { label: 'Quit', click: () => { const n = planned(); if (n && dialog.showMessageBoxSync({ type: 'question', buttons: ['Quit', 'Keep it open'], defaultId: 1, cancelId: 1, message: `Quit with ${n} planned ${n === 1 ? 'post' : 'posts'}?`, detail: 'A post is not sent while the app is closed. More than an hour late, it is marked "Missed" and waits for you.' }) !== 0) return; leaving = true; app.quit(); } }]));
}
/** Shows this app in TheOpenAir Hub, as every TheOpenAir app does when it starts. */
function joinHub() {
  if (!app.isPackaged || process.env.OPENAIR_APPS) return; try {
    const d = path.join(process.env.OPENAIR_CONFIG || path.join(homedir(), '.config', 'openair-hub'), 'apps', NAME.slug); mkdirSync(d, { recursive: true, mode: 0o700 }); copyFileSync(ICON, path.join(d, 'icon.png'));
    writeFileSync(path.join(d, 'openair.app.json'), JSON.stringify({ slug: NAME.slug, name: NAME.full, about: 'Write once, share to all your social accounts, now or at a planned time.', version: NAME.version, category: 'Social', icon: 'icon.png', run: [process.execPath], opens: ['.png', '.jpg', '.jpeg', '.webp', '.gif'], mcp: { url: url + 'mcp', tokenFile: path.join(DATA, 'assistant.key') } }, null, 1));
  } catch (e) { console.error('The Hub was not told: ' + e.message); }
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => url && show()); app.on('activate', () => url && show()); app.on('before-quit', () => { leaving = true; }); app.on('window-all-closed', () => app.quit()); app.on('will-quit', () => social?.close());
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null); session.defaultSession.setSpellCheckerEnabled(false);
    const may = (c, what, from) => /^(clipboard-read|clipboard-sanitized-write|fullscreen)$/.test(what) && String(from || c?.getURL() || '').startsWith(url); session.defaultSession.setPermissionRequestHandler((c, what, yes, d) => yes(may(c, what, d.requestingUrl))); session.defaultSession.setPermissionCheckHandler((c, what, from) => may(c, what, from + '/'));
    const port = +process.env.PORT || 8781;
    try { social = await start({ port }); url = social.url; } catch (e) { // it may already run without a window, from start.bat
      const there = e.code === 'EADDRINUSE' && await fetch(`http://127.0.0.1:${port}/api/start`).then(async r => r.status === 401 || (await r.json()).name?.slug === NAME.slug, () => false); if (!there) { dialog.showErrorBox(NAME.full, e.code === 'EADDRINUSE' ? `Another program uses port ${port}. Close it, then open ${NAME.full} again.` : e.message); return app.quit(); } url = `http://127.0.0.1:${port}/`; }
    joinHub(); open();
  });
}
